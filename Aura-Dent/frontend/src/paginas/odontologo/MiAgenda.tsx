import { useCallback, useEffect, useState } from 'react';
import { asignarCita, crearNota, obtenerAgenda, obtenerNotasCita } from '../../api/agenda';
import { useAutenticacion } from '../../contexto/ContextoAutenticacion';
import { ETIQUETA_ESTADO, formatearFecha } from '../../formato';
import { CitaAgenda, NotaClinica } from '../../tipos';
import { combinarSinDuplicados, LIMITE_LISTADO, VerMas } from '../../componentes/VerMas';

export function MiAgenda() {
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState('');
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const { usuario } = useAutenticacion();
  const [agenda, setAgenda] = useState<CitaAgenda[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [citaActiva, setCitaActiva] = useState<CitaAgenda | null>(null);
  const [notas, setNotas] = useState<NotaClinica[]>([]);
  const [contenido, setContenido] = useState('');
  const [procesando, setProcesando] = useState(false);

  const cargar = useCallback(async () => {
    if (pagina > 1) setCargandoMas(true);
    try {
      const resultado = await obtenerAgenda(pagina, busqueda, LIMITE_LISTADO);
      setAgenda((prev) => (pagina === 1 ? resultado : combinarSinDuplicados(prev, resultado)));
      setHayMas(resultado.length === LIMITE_LISTADO);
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

  if (!usuario) {
    return null;
  }

  const mias = agenda.filter((cita) => cita.odontologoId === usuario.id);
  const disponibles = agenda.filter((cita) => !cita.odontologoId);

  const recargar = () => {
    if (pagina !== 1) setPagina(1);
    else void cargar();
  };

  async function tomar(cita: CitaAgenda) {
    setError(null);
    setMensaje(null);
    try {
      await asignarCita(cita.id);
      setMensaje(`Tomaste la cita de ${cita.pacienteNombre}.`);
      recargar();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function abrirNota(cita: CitaAgenda) {
    setCitaActiva(cita);
    setContenido('');
    setNotas([]);
    setError(null);
    setMensaje(null);
    try {
      setNotas(await obtenerNotasCita(cita.id));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function guardarNota() {
    if (!citaActiva) {
      return;
    }
    setProcesando(true);
    setError(null);
    try {
      await crearNota(citaActiva.id, contenido);
      setContenido('');
      setNotas(await obtenerNotasCita(citaActiva.id));
      setMensaje('Nota registrada. La cita quedó marcada como atendida.');
      recargar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setProcesando(false);
    }
  }

  return (
    <section className="panel">
      <div className="encabezado-seccion">
        <div>
          <h1>Mi agenda</h1>
          <p className="subtitulo">
            Toma las citas confirmadas y registra la nota clínica al finalizar la atención.
          </p>
        </div>
      </div>

      <label className="campo-busqueda mb-6">
        Buscar en mi agenda
        <input
          type="search"
          value={busqueda}
          onChange={(e) => {
            setPagina(1);
            setBusqueda(e.target.value);
          }}
          placeholder="Paciente, DNI/CE o servicio..."
        />
      </label>

      {mensaje && <p className="exito">{mensaje}</p>}
      {error && !citaActiva && <p className="error">{error}</p>}

      {cargando ? (
        <p className="subtitulo">Cargando agenda...</p>
      ) : (
        <div className="flex flex-col gap-8">
          <section className="agenda-bloque">
            <h3 className="reserva-titulo">
              <span>Citas disponibles para tomar</span>
              <span className="ficha-contador">{disponibles.length}</span>
            </h3>
            {disponibles.length === 0 ? (
              <p className="agenda-vacio">No hay citas confirmadas sin asignar por el momento.</p>
            ) : (
              <div className="tabla-contenedor">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Paciente</th>
                      <th>DNI / CE</th>
                      <th>Fecha</th>
                      <th>Servicio</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {disponibles.map((cita) => (
                      <tr key={cita.id}>
                        <td>{cita.pacienteNombre}</td>
                        <td className="dato-dni">{cita.pacienteDni}</td>
                        <td className="capitalizar">{formatearFecha(cita.fecha)}</td>
                        <td>{cita.servicio ?? 'Consulta general'}</td>
                        <td>
                          <button type="button" className="boton-primario" onClick={() => tomar(cita)}>
                            Tomar cita
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="agenda-bloque">
            <h3 className="reserva-titulo">
              <span>Mis citas asignadas</span>
              <span className="ficha-contador">{mias.length}</span>
            </h3>
            {mias.length === 0 ? (
              <p className="agenda-vacio">
                {busqueda.trim()
                  ? 'No hay citas asignadas que coincidan con la búsqueda.'
                  : 'Aún no tienes citas asignadas.'}
              </p>
            ) : (
              <div className="tabla-contenedor">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Paciente</th>
                      <th>DNI / CE</th>
                      <th>Fecha</th>
                      <th>Servicio</th>
                      <th>Estado</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mias.map((cita) => (
                      <tr key={cita.id}>
                        <td>{cita.pacienteNombre}</td>
                        <td className="dato-dni">{cita.pacienteDni}</td>
                        <td className="capitalizar">{formatearFecha(cita.fecha)}</td>
                        <td>{cita.servicio ?? 'Consulta general'}</td>
                        <td>
                          <span className={`estado ${cita.estado.toLowerCase()}`}>
                            {ETIQUETA_ESTADO[cita.estado]}
                          </span>
                        </td>
                        <td>
                          <button type="button" className="boton-secundario" onClick={() => abrirNota(cita)}>
                            {cita.estado === 'ATENDIDA' ? 'Ver notas' : 'Nota clínica'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {citaActiva && (
        <div className="modal-fondo" onClick={() => { if (!procesando) { setCitaActiva(null); setError(null); } }}>
          <div className="modal modal-form" onClick={(evento) => evento.stopPropagation()}>
            <h3>Nota clínica</h3>
            <p className="subtitulo">
              {citaActiva.pacienteNombre} · {formatearFecha(citaActiva.fecha)}
            </p>
            <p className="dato-secundario">
              Servicio: {citaActiva.servicio ?? 'Consulta general'}
            </p>

            {error && <p className="error">{error}</p>}

            {notas.length > 0 && (
              <div className="lista-notas">
                {notas.map((nota) => (
                  <article key={nota.id} className="nota-item">
                    <p>{nota.contenido}</p>
                    <span className="nota-fecha">{formatearFecha(nota.creadoEn)}</span>
                  </article>
                ))}
              </div>
            )}

            <label className="campo-nota">
              Nueva nota (diagnóstico, procedimiento realizado, indicaciones)
              <textarea
                value={contenido}
                maxLength={2000}
                onChange={(evento) => setContenido(evento.target.value)}
                rows={4}
                placeholder="Escribe la evolución o procedimiento realizado..."
              />
            </label>

            <div className="modal-acciones">
              <button type="button" className="boton-secundario" disabled={procesando} onClick={() => { setCitaActiva(null); setError(null); }}>
                Cerrar
              </button>
              <button
                type="button"
                className="boton-primario"
                onClick={guardarNota}
                disabled={procesando || !contenido.trim()}
              >
                {procesando ? 'Guardando...' : 'Guardar nota y finalizar'}
              </button>
            </div>
          </div>
        </div>
      )}
      <VerMas
        hayMas={hayMas}
        cargando={cargandoMas}
        cantidadMostrada={agenda.length}
        onVerMas={() => setPagina((p) => p + 1)}
      />
    </section>
  );
}
