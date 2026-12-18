import { useCallback, useEffect, useState } from 'react';
import { useConfirmacion } from '../../componentes/Confirmacion';
import { LIMITE_LISTADO, VerMas } from '../../componentes/VerMas';
import {
  actualizarNota,
  eliminarNota,
  obtenerNotasPaciente,
  obtenerPacientesConNotas
} from '../../api/agenda';
import { formatearFecha } from '../../formato';
import { NotaClinicaDetalle, PacienteConNotas } from '../../tipos';

function combinarPacientes(prev: PacienteConNotas[], nuevos: PacienteConNotas[]) {
  const vistos = new Set(prev.map((p) => p.pacienteId));
  return [...prev, ...nuevos.filter((p) => !vistos.has(p.pacienteId))];
}

export function NotasClinicas() {
  const confirmar = useConfirmacion();
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState('');
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [pacientes, setPacientes] = useState<PacienteConNotas[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const [pacienteActivo, setPacienteActivo] = useState<PacienteConNotas | null>(null);
  const [notas, setNotas] = useState<NotaClinicaDetalle[]>([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [errorHistorial, setErrorHistorial] = useState<string | null>(null);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [textoEdicion, setTextoEdicion] = useState('');
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  const cargar = useCallback(async () => {
    if (pagina > 1) setCargandoMas(true);
    try {
      const data = await obtenerPacientesConNotas(pagina, busqueda, LIMITE_LISTADO);
      setPacientes((prev) => (pagina === 1 ? data : combinarPacientes(prev, data)));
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

  const recargar = useCallback(() => {
    if (pagina !== 1) setPagina(1);
    else void cargar();
  }, [pagina, cargar]);

  const cargarHistorial = useCallback(async (pacienteId: string) => {
    setCargandoHistorial(true);
    setErrorHistorial(null);
    try {
      setNotas(await obtenerNotasPaciente(pacienteId));
    } catch (e) {
      setErrorHistorial((e as Error).message);
      setNotas([]);
    } finally {
      setCargandoHistorial(false);
    }
  }, []);

  useEffect(() => {
    if (!pacienteActivo) return;
    setEditandoId(null);
    setTextoEdicion('');
    setErrorHistorial(null);
    void cargarHistorial(pacienteActivo.pacienteId);
  }, [pacienteActivo, cargarHistorial]);

  function manejarBorrar(nota: NotaClinicaDetalle) {
    confirmar(
      {
        titulo: 'Eliminar nota clínica',
        descripcion: `¿Eliminar esta nota de ${nota.pacienteNombre}? Esta acción no se puede deshacer.`,
        accion: 'Eliminar nota'
      },
      async () => {
        setError(null);
        setErrorHistorial(null);
        setMensaje(null);
        try {
          await eliminarNota(nota.id);
          setNotas((prev) => prev.filter((n) => n.id !== nota.id));
          setMensaje('Nota clínica eliminada.');
          if (editandoId === nota.id) {
            setEditandoId(null);
            setTextoEdicion('');
          }
          recargar();
        } catch (e) {
          setErrorHistorial((e as Error).message);
        }
      }
    );
  }

  async function manejarGuardarEdicion(id: string) {
    if (!textoEdicion.trim()) {
      setErrorHistorial('El contenido de la nota no puede estar vacío.');
      return;
    }
    setGuardandoEdicion(true);
    setErrorHistorial(null);
    setMensaje(null);
    try {
      await actualizarNota(id, textoEdicion.trim());
      setNotas((prev) =>
        prev.map((n) => (n.id === id ? { ...n, contenido: textoEdicion.trim() } : n))
      );
      setEditandoId(null);
      setTextoEdicion('');
      setMensaje('Nota clínica actualizada.');
    } catch (e) {
      setErrorHistorial((e as Error).message);
    } finally {
      setGuardandoEdicion(false);
    }
  }

  return (
    <section className="panel">
      <div className="encabezado-seccion">
        <div>
          <h1>Notas clínicas</h1>
          <p className="subtitulo">
            Historial de las atenciones y procedimientos que has registrado, agrupado por paciente.
          </p>
        </div>
      </div>

      <label className="campo-busqueda">
        Buscar paciente o nota clínica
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
      ) : pacientes.length === 0 ? (
        <p className="subtitulo">
          {busqueda.trim()
            ? 'No hay pacientes con notas clínicas que coincidan con la búsqueda.'
            : 'Todavía no has registrado notas clínicas.'}
        </p>
      ) : (
        <>
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Paciente</th>
                  <th>DNI / CE</th>
                  <th>Notas</th>
                  <th>Última atención</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {pacientes.map((paciente) => (
                  <tr key={paciente.pacienteId}>
                    <td>{paciente.pacienteNombre}</td>
                    <td className="dato-dni">{paciente.pacienteDni}</td>
                    <td>
                      <span className="ficha-contador">{paciente.totalNotas}</span>
                    </td>
                    <td className="capitalizar">{formatearFecha(paciente.ultimaNotaEn)}</td>
                    <td>
                      <div className="tabla-acciones">
                        <button
                          type="button"
                          className="boton-secundario"
                          onClick={() => {
                            setError(null);
                            setMensaje(null);
                            setPacienteActivo(paciente);
                          }}
                        >
                          Ver historial
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <VerMas
            hayMas={hayMas}
            cargando={cargandoMas}
            cantidadMostrada={pacientes.length}
            onVerMas={() => setPagina((p) => p + 1)}
          />
        </>
      )}

      {pacienteActivo && (
        <div
          className="modal-fondo"
          onClick={() => {
            if (!guardandoEdicion) setPacienteActivo(null);
          }}
        >
          <div
            className="modal modal-form"
            role="dialog"
            aria-modal="true"
            aria-label={`Historial clínico de ${pacienteActivo.pacienteNombre}`}
            onClick={(evento) => evento.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2>Historial clínico</h2>
                <p className="subtitulo">
                  {pacienteActivo.pacienteNombre} · DNI / CE{' '}
                  <span className="dato-dni">{pacienteActivo.pacienteDni}</span>
                </p>
              </div>
              <button
                type="button"
                className="modal-cerrar"
                aria-label="Cerrar historial"
                disabled={guardandoEdicion}
                onClick={() => setPacienteActivo(null)}
              >
                ✕
              </button>
            </div>

            {errorHistorial && <p className="error">{errorHistorial}</p>}

            {cargandoHistorial ? (
              <p className="subtitulo">Cargando historial...</p>
            ) : notas.length === 0 ? (
              <p className="subtitulo">Este paciente no tiene notas clínicas registradas.</p>
            ) : (
              <div className="lista-notas lista-notas-ancha">
                {notas.map((nota) => (
                  <article key={nota.id} className="nota-item">
                    <div className="w-full">
                      <div className="nota-encabezado">
                        <span className="nota-fecha">{formatearFecha(nota.creadoEn)}</span>
                        <span className="dato-dni">{nota.servicio ?? 'Consulta general'}</span>
                      </div>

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
                                setErrorHistorial(null);
                                setEditandoId(null);
                                setTextoEdicion('');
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
                                setErrorHistorial(null);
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
                              onClick={() => void manejarBorrar(nota)}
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

            <div className="modal-acciones">
              <button
                type="button"
                className="boton-secundario"
                disabled={guardandoEdicion}
                onClick={() => setPacienteActivo(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
