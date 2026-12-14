import { useCallback, useEffect, useState } from 'react';
import { listarDevoluciones, entregarDevolucion, Devolucion, fechaLima } from '../api/gestion_citas';
import { formatearSoles } from '../catalogo_servicios';
import { useConfirmacion } from './Confirmacion';
import { MovimientosCita } from './MovimientosCita';
import { combinarSinDuplicados, LIMITE_LISTADO, VerMas } from './VerMas';

export function Devoluciones({
  personal = false,
  alCambiar
}: {
  personal?: boolean;
  alCambiar?: () => void;
}) {
  const [filas, setFilas] = useState<Devolucion[]>([]);
  const [error, setError] = useState('');
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState('');
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [referencias, setReferencias] = useState<Record<string, string>>({});
  const confirmar = useConfirmacion();

  const cargar = useCallback(async () => {
    if (pagina > 1) setCargandoMas(true);
    try {
      const resultado = await listarDevoluciones(pagina, busqueda, LIMITE_LISTADO);
      setFilas((prev) => (pagina === 1 ? resultado : combinarSinDuplicados(prev, resultado)));
      setHayMas(resultado.length === LIMITE_LISTADO);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargandoMas(false);
    }
  }, [pagina, busqueda]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  function entregar(d: Devolucion) {
    confirmar(
      {
        titulo: 'Registrar entrega en consultorio',
        descripcion: `Confirma que entregaste ${formatearSoles(d.monto)} a ${d.paciente_nombre}. Esta acción se conserva en auditoría.`,
        accion: 'Registrar entrega'
      },
      async () => {
        setError('');
        try {
          await entregarDevolucion(d.id, referencias[d.id]);
          setReferencias((prev) => {
            const copia = { ...prev };
            delete copia[d.id];
            return copia;
          });
          if (pagina !== 1) {
            setPagina(1);
          } else {
            await cargar();
          }
          alCambiar?.();
        } catch (e) {
          setError((e as Error).message);
        }
      }
    );
  }

  return (
    <section className="devoluciones">
      {!personal && (
        <h2 className="font-hedvig text-heading-sm font-bold text-deep-ink">Mis devoluciones</h2>
      )}
      {personal && (
        <label className="campo-busqueda">
          Buscar devolución
          <input
            type="search"
            value={busqueda}
            onChange={(e) => {
              setPagina(1);
              setBusqueda(e.target.value);
            }}
            placeholder="Paciente, DNI o referencia de entrega..."
          />
        </label>
      )}
      {error && <p className="error">{error}</p>}
      {!filas.length ? (
        <p className="ficha-aviso-vacio">
          {personal
            ? 'No hay solicitudes que coincidan con la búsqueda.'
            : 'No tienes solicitudes de devolución registradas.'}
        </p>
      ) : (
        <ul className="lista-citas">
          {filas.map((d) => (
            <li className="cita" key={d.id}>
              <div>
                <strong>
                  {formatearSoles(d.monto)} ·{' '}
                  {d.estado === 'ENTREGADA' ? 'Entregada' : 'Pendiente de recoger'}
                </strong>
                <p>
                  {personal ? `${d.paciente_nombre} · ` : ''}
                  {fechaLima(d.solicitada_en)}
                </p>
                {d.entregada_en && (
                  <small>
                    Entregada: {fechaLima(d.entregada_en)} · {d.referencia}
                  </small>
                )}
              </div>
              {personal && d.estado === 'PENDIENTE_ENTREGA' && (
                <div className="flex flex-wrap items-end gap-2">
                  <label className="flex flex-col gap-1 text-body-sm">
                    <span>Referencia de entrega</span>
                    <input
                      value={referencias[d.id] ?? ''}
                      maxLength={500}
                      placeholder="N° recibo o detalle"
                      onChange={(e) => setReferencias({ ...referencias, [d.id]: e.target.value })}
                    />
                  </label>
                  <button
                    type="button"
                    className="boton-primario"
                    disabled={!referencias[d.id]?.trim()}
                    onClick={() => entregar(d)}
                  >
                    Registrar entrega
                  </button>
                </div>
              )}
              {personal && <MovimientosCita citaId={d.cita_id} />}
            </li>
          ))}
        </ul>
      )}
      <VerMas
        hayMas={hayMas}
        cargando={cargandoMas}
        cantidadMostrada={filas.length}
        onVerMas={() => setPagina((p) => p + 1)}
      />
    </section>
  );
}
