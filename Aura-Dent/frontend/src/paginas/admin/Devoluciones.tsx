import { Devoluciones } from '../../componentes/Devoluciones';

export function DevolucionesAdmin() {
  return (
    <section className="panel">
      <div className="encabezado-seccion">
        <div>
          <h1>Devoluciones</h1>
          <p className="subtitulo">
            Supervisa las solicitudes de devolución en consultorio y registra su entrega.
          </p>
        </div>
      </div>
      <Devoluciones personal />
    </section>
  );
}
