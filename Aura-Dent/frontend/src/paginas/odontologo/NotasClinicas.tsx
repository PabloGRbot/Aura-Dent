import { useCallback, useEffect, useState } from 'react';
import { useConfirmacion } from '../../componentes/Confirmacion';
import { combinarSinDuplicados, LIMITE_LISTADO, VerMas } from '../../componentes/VerMas';
import { obtenerMisNotas, eliminarNota, actualizarNota } from '../../api/agenda';
import { formatearFecha } from '../../formato';
import { NotaClinicaDetalle } from '../../tipos';

export function NotasClinicas() {
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState('');
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const confirmar = useConfirmacion();
  const [notas, setNotas] = useState<NotaClinicaDetalle[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [textoEdicion, setTextoEdicion] = useState('');
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  const cargar = useCallback(async () => {
    if (pagina > 1) setCargandoMas(true);
    try {
      const data = await obtenerMisNotas(pagina, busqueda, LIMITE_LISTADO);
      setNotas((prev) => (pagina === 1 ? data : combinarSinDuplicados(prev, data)));
      setHayMas(data.length === LIMITE_LISTADO);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
      setCargandoMas(false);
    }
  }, [pagina, busqueda]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const recargar = () => {
    if (pagina !== 1) setPagina(1);
    else void cargar();
  };

  async function manejarBorrar(id: string) {
    confirmar(
      {
        titulo: 'Eliminar nota clínica',
        descripcion:
          '¿Eliminar esta nota de ' +
          (notas.find((n) => n.id === id)?.pacienteNombre ?? 'este paciente') +
          '? Esta acción no se puede deshacer.',
        accion: 'Eliminar nota'
      },
      async () => {
        setError(null);
        setMensaje(null);
        try {
          await eliminarNota(id);
          setMensaje('Nota clínica eliminada.');
          recargar();
        } catch (e) {
          setError((e as Error).message);
        }
      }
    );
  }

  async function manejarGuardarEdicion(id: string) {
    if (!textoEdicion.trim()) {
      setError('El contenido de la nota no puede estar vacío.');
      return;
    }
    setGuardandoEdicion(true);
    setError(null);
    setMensaje(null);
    try {
      await actualizarNota(id, textoEdicion.trim());
      setNotas((prev) =>
        prev.map((n) => (n.id === id ? { ...n, contenido: textoEdicion.trim() } : n))
      );
      setEditandoId(null);
      setMensaje('Nota clínica actualizada.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardandoEdicion(false);
    }
  }

  return (
    <section className="panel">
      <div className="encabezado-seccion">
        <div>
          <h1>Notas clínicas</h1>
          <p className="subtitulo">Historial de las atenciones y procedimientos que has registrado.</p>
        </div>
      </div>

      <label className="campo-busqueda">
        Buscar nota clínica
        <input
          type="search"
          value={busqueda}
          onChange={(e) => {
            setPagina(1);
            setBusqueda(e.target.value);
          }}
          placeholder="Paciente, DNI, servicio o contenido..."
        />
      </label>

      {mensaje && <p className="exito">{mensaje}</p>}
      {error && <p className="error">{error}</p>}

      {cargando ? (
        <p className="subtitulo">Cargando notas...</p>
      ) : notas.length === 0 ? (
        <p className="subtitulo">
          {busqueda.trim()
            ? 'No hay notas clínicas que coincidan con la búsqueda.'
            : 'Todavía no has registrado notas clínicas.'}
        </p>
      ) : (
        <div className="lista-notas lista-notas-ancha">
          {notas.map((nota) => (
            <article key={nota.id} className="nota-item">
              <div className="w-full">
                <div className="nota-encabezado">
                  <strong>{nota.pacienteNombre}</strong>
                  <span className="nota-fecha">{formatearFecha(nota.creadoEn)}</span>
                </div>
                <span className="dato-secundario block mb-2">
                  {nota.servicio ?? 'Consulta general'}
                </span>

                {editandoId === nota.id ? (
                  <div className="edicion-nota">
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={textoEdicion}
                      onChange={(e) => setTextoEdicion(e.target.value)}
                    />
                    <div className="modal-acciones">
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setEditandoId(null);
                        }}
                        className="boton-secundario"
                        disabled={guardandoEdicion}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => void manejarGuardarEdicion(nota.id)}
                        className="boton-primario"
                        disabled={guardandoEdicion || !textoEdicion.trim()}
                      >
                        {guardandoEdicion ? 'Guardando...' : 'Guardar'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p>{nota.contenido}</p>
                    <div className="nota-acciones shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setMensaje(null);
                          setEditandoId(nota.id);
                          setTextoEdicion(nota.contenido);
                        }}
                        className="boton-secundario"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => void manejarBorrar(nota.id)}
                        className="boton-peligro"
                      >
                        Borrar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      <VerMas
        hayMas={hayMas}
        cargando={cargandoMas}
        cantidadMostrada={notas.length}
        onVerMas={() => setPagina((p) => p + 1)}
      />
    </section>
  );
}
