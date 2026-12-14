import { useCallback, useEffect, useRef, useState } from 'react';
import { Calendar, CreditCard, Plus } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { obtenerMisCitas } from '../api/citas';
import { ModalPagoCita } from '../componentes/ModalPagoCita';
import { AccionesCita } from '../componentes/AccionesCita';
import { LimitesCita } from '../componentes/PoliticaCitas';
import { Paginador } from '../componentes/Paginador';
import { Devoluciones } from '../componentes/Devoluciones';
import { ETIQUETA_ESTADO, formatearFecha } from '../formato';
import { Cita } from '../tipos';

export function MisCitas() {
  const ubicacion = useLocation();
  const navegar = useNavigate();
  const [citas, setCitas] = useState<Cita[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [citaEnPago, setCitaEnPago] = useState<Cita | null>(null);
  const [pagina, setPagina] = useState(1);
  const [historial, setHistorial] = useState(false);
  const [version, setVersion] = useState(0);
  const recargando = useRef(false);

  const cargar = useCallback(async () => {
    if (recargando.current) return;
    recargando.current = true;
    try {
      setCitas(await obtenerMisCitas(pagina, historial ? 'historial' : 'proximas'));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      recargando.current = false;
      setCargando(false);
    }
  }, [pagina, historial]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    const t = window.setInterval(() => {
      if (
        !recargando.current &&
        !error &&
        citas.some(
          (c) =>
            ['TEMPORAL', 'PENDIENTE_PAGO'].includes(c.estado) &&
            c.expiraEn &&
            new Date(c.expiraEn).getTime() <= Date.now()
        )
      ) {
        setCitaEnPago((prev) =>
          prev &&
          ['TEMPORAL', 'PENDIENTE_PAGO'].includes(prev.estado) &&
          prev.expiraEn &&
          new Date(prev.expiraEn).getTime() <= Date.now()
            ? null
            : prev
        );
        void cargar();
      }
    }, 1000);
    return () => clearInterval(t);
  }, [citas, cargar, error]);

  const pagarCitaId = (ubicacion.state as { pagarCitaId?: string } | null)?.pagarCitaId;
  useEffect(() => {
    const cita = citas.find((c) => c.id === pagarCitaId && c.acciones?.puedePagar);
    if (cita) {
      setCitaEnPago(cita);
      navegar(ubicacion.pathname, { replace: true });
    }
  }, [pagarCitaId, citas, navegar, ubicacion.pathname]);

  const esHistorial = (c: Cita) =>
    ['CANCELADA', 'VENCIDA', 'ATENDIDA', 'NO_ASISTIO'].includes(c.estado) ||
    new Date(c.fecha).getTime() <= Date.now() ||
    (['TEMPORAL', 'PENDIENTE_PAGO'].includes(c.estado) &&
      c.expiraEn !== null &&
      new Date(c.expiraEn).getTime() <= Date.now());
  const visibles = citas.filter((c) => esHistorial(c) === historial);

  function cambiado() {
    void cargar();
    setVersion((v) => v + 1);
  }

  return (
    <section className="panel mis-citas space-y-6 animate-aparecer-arriba">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="badge badge-yellow mb-2">Seguimiento</span>
          <h1 className="font-hedvig text-heading font-bold text-deep-ink">Mis citas</h1>
          <p className="subtitulo mt-1">Revisa tus reservas, sus plazos y tus movimientos.</p>
        </div>
        <Link to="/paciente/registrar-cita" className="btn-primary">
          <Plus size={16} />
          <span>Reservar cita</span>
        </Link>
      </header>

      <div className="ficha-pestanas" role="tablist" aria-label="Filtrar mis citas">
        <button
          type="button"
          role="tab"
          aria-selected={!historial}
          className={`ficha-pestana ${!historial ? 'activa' : ''}`}
          onClick={() => {
            setPagina(1);
            setHistorial(false);
          }}
        >
          Próximas citas
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={historial}
          className={`ficha-pestana ${historial ? 'activa' : ''}`}
          onClick={() => {
            setPagina(1);
            setHistorial(true);
          }}
        >
          Historial de reservas
        </button>
      </div>

      {mensaje && (
        <p className="exito whitespace-pre-line" role="status">
          {mensaje}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {cargando ? (
        <p className="cargando">Cargando tus citas…</p>
      ) : (
        <>
          {visibles.length > 0 ? (
            <ul className="flex flex-col gap-4">
              {visibles.map((cita) => (
                <li
                  key={cita.id}
                  className="bg-soft-meadow rounded-card p-5 sm:p-6 border border-deep-ink/10 flex flex-col gap-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <h2 className="font-hedvig text-heading-sm font-bold text-deep-ink">
                        {cita.servicio ?? 'Consulta general'}
                      </h2>
                      <p className="inline-flex items-center gap-1.5 font-inter text-body-sm text-slate-text capitalizar">
                        <Calendar size={15} className="shrink-0 text-dental-teal" />
                        <span>{formatearFecha(cita.fecha)}</span>
                      </p>
                    </div>

                    <span className={`estado ${cita.estado.toLowerCase()} shrink-0`}>
                      {ETIQUETA_ESTADO[cita.estado]}
                    </span>
                  </div>

                  {cita.estado === 'CONFIRMADA' && cita.acciones && (
                    <div className="bg-canvas/80 rounded-card-sm px-4 py-2.5 border border-deep-ink/10">
                      <LimitesCita acciones={cita.acciones} />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-deep-ink/10">
                    <div className="flex flex-wrap items-center gap-2">
                      {cita.acciones?.puedePagar && (
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() => setCitaEnPago(cita)}
                        >
                          <CreditCard size={15} />
                          <span>Pagar adelanto</span>
                        </button>
                      )}
                      <AccionesCita cita={cita} alCambiar={cambiado} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            !error && (
              <div className="ficha-aviso-vacio flex flex-col items-center gap-3 py-8">
                <Calendar size={28} className="text-slate-text/70" />
                <p>
                  {historial
                    ? 'Aún no tienes reservas en tu historial.'
                    : 'No tienes próximas citas programadas.'}
                </p>
                {!historial && (
                  <Link to="/paciente/registrar-cita" className="btn-primary mt-1">
                    Reservar una cita
                  </Link>
                )}
              </div>
            )
          )}

          <Paginador pagina={pagina} cantidad={citas.length} onCambiar={setPagina} />
        </>
      )}

      <div className="pt-6 border-t border-deep-ink/10">
        <Devoluciones key={version} />
      </div>

      {citaEnPago && (
        <ModalPagoCita
          cita={citaEnPago}
          onCerrar={() => setCitaEnPago(null)}
          onPagado={(texto) => {
            setMensaje(texto);
            setCitaEnPago(null);
            cambiado();
          }}
        />
      )}
    </section>
  );
}
