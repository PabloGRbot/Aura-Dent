import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { listarMisPacientes } from '../../api/odontologo';
import { useAutenticacion } from '../../contexto/ContextoAutenticacion';
import { PacienteRecepcion } from '../../api/recepcion';
import { combinarSinDuplicados, LIMITE_LISTADO, VerMas } from '../../componentes/VerMas';

export function PacientesOdontologo() {
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState('');
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const { usuario } = useAutenticacion();
  const [pacientes, setPacientes] = useState<PacienteRecepcion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (pagina > 1) setCargandoMas(true);
    try {
      const resultado = await listarMisPacientes(pagina, busqueda, LIMITE_LISTADO);
      setPacientes((prev) => (pagina === 1 ? resultado : combinarSinDuplicados(prev, resultado)));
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

  return (
    <section className="panel">
      <div className="encabezado-seccion">
        <div>
          <h1>Mis pacientes</h1>
          <p className="subtitulo">
            Pacientes asignados a tu odontología. Abre su ficha clínica para registrar atenciones,
            odontograma y tratamientos.
          </p>
        </div>
      </div>

      <label className="campo-busqueda">
        Buscar paciente
        <input
          type="search"
          value={busqueda}
          onChange={(e) => {
            setPagina(1);
            setBusqueda(e.target.value);
          }}
          placeholder="Nombre, DNI/CE o teléfono..."
        />
      </label>

      {error && <p className="error">{error}</p>}
      {cargando ? (
        <p className="subtitulo">Cargando pacientes...</p>
      ) : pacientes.length === 0 ? (
        <p className="subtitulo">
          {usuario
            ? busqueda.trim()
              ? 'No hay pacientes que coincidan con la búsqueda.'
              : 'No tienes pacientes asignados.'
            : 'No se pudo identificar tu usuario.'}
        </p>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Paciente</th>
                <th>DNI/CE</th>
                <th>Teléfono</th>
                <th>Domicilio</th>
                <th>Alergias</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {pacientes.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="celda-paciente-info">
                      <strong>
                        {p.nombres} {p.apellidos}
                      </strong>
                      <span className="dato-secundario">{p.email}</span>
                    </div>
                  </td>
                  <td className="dato-dni">{p.dniCe}</td>
                  <td>{p.telefono ?? 'Sin registrar'}</td>
                  <td>{p.domicilio ?? '—'}</td>
                  <td>{p.alergias ?? 'Ninguna registrada'}</td>
                  <td>
                    <div className="tabla-acciones">
                      <Link to={`/odontologo/pacientes/${p.id}`} className="boton-primario">
                        <FileText size={15} />
                        <span>Ver ficha clínica</span>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <VerMas
        hayMas={hayMas}
        cargando={cargandoMas}
        cantidadMostrada={pacientes.length}
        onVerMas={() => setPagina((p) => p + 1)}
      />
    </section>
  );
}
