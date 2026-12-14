import { useEffect, useMemo, useState } from 'react';
import { obtenerMisCitas } from '../api/citas';
import { formatearFecha } from '../formato';
import { Cita } from '../tipos';
import { Paginador } from '../componentes/Paginador';

const ETIQUETA_ESTADO: Record<Cita['estado'], string> = {
  TEMPORAL: 'Temporal',
  PENDIENTE_PAGO: 'Pendiente de pago',
  CONFIRMADA: 'Confirmada',
  CANCELADA: 'Cancelada',
  VENCIDA:'Vencida',NO_ASISTIO:'No asistió',
  ATENDIDA: 'Atendida'
};

export function HistorialPaciente() {
  const [pagina,setPagina]=useState(1);
  const [citas, setCitas] = useState<Cita[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(null);
    obtenerMisCitas(pagina, 'atendidas')
      .then((datos) => {
        if (activo) setCitas(datos);
      })
      .catch((e) => {
        if (activo) setError((e as Error).message);
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, [pagina]);

  const historial = useMemo(() => {
    return citas
      .filter(
        (cita) =>
          cita.estado === 'ATENDIDA'
      )
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }, [citas]);

  const ultimaVisita = historial[0];
  const serviciosDistintos = new Set(historial.map((cita) => cita.servicio ?? 'Consulta general'))
    .size;

  return (
    <section className="panel">
      <div className="encabezado-seccion">
        <div>
          <h1>Mi historial</h1>
          <p className="subtitulo">Revisa las atenciones y tratamientos que ya recibiste.</p>
        </div>
      </div>

      {cargando ? (
        <p className="subtitulo">Cargando tu historial...</p>
      ) : error ? (
        <p className="error">{error}</p>
      ) : historial.length === 0 ? (
        <p className="subtitulo">Aún no registras atenciones finalizadas.</p>
      ) : (
        <>
          <div className="tarjetas">
            <article className="tarjeta-accion tarjeta-dato">
              <h3>{historial.length}</h3>
              <p>Atenciones en esta página</p>
            </article>
            <article className="tarjeta-accion tarjeta-dato">
              <h3>{serviciosDistintos}</h3>
              <p>Tratamientos distintos</p>
            </article>
            {ultimaVisita && (
              <article className="tarjeta-accion tarjeta-dato">
                <h3 className="dato-fecha">{formatearFecha(ultimaVisita.fecha)}</h3>
                <p>Última visita</p>
              </article>
            )}
          </div>

          <ol className="linea-tiempo">
            {historial.map((cita) => (
              <li key={cita.id} className="linea-tiempo-item">
                <span className="linea-tiempo-punto" aria-hidden="true" />
                <div className="linea-tiempo-contenido">
                  <div className="linea-tiempo-encabezado">
                    <span className="cita-servicio">
                      {cita.servicio ?? 'Consulta general'}
                    </span>
                    <span className={`estado ${cita.estado.toLowerCase()}`}>
                      {ETIQUETA_ESTADO[cita.estado]}
                    </span>
                  </div>
                  <span className="cita-fecha">{formatearFecha(cita.fecha)}</span>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      <Paginador pagina={pagina} cantidad={citas.length} onCambiar={setPagina}/>
    </section>
  );
}
