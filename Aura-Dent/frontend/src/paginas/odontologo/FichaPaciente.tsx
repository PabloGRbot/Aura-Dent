import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  Edit3,
  FileText,
  MapPin,
  Phone,
  Stethoscope,
  TriangleAlert
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import {
  actualizarEstadoTratamiento,
  actualizarFiliacionPaciente,
  agregarEstudioPaciente,
  agregarHallazgoOdontograma,
  agregarTratamientoPaciente,
  eliminarEstudioPaciente,
  eliminarHallazgoOdontograma,
  eliminarTratamientoPaciente,
  FichaClinicaPaciente,
  obtenerFichaPaciente,
  registrarAtencionPaciente
} from '../../api/ficha_odontologo';
import { ESTADOS_CIVILES } from '../../tipos';
import { CampoFecha } from '../../componentes/CampoFecha';
import { Selector } from '../../componentes/Selector';
import { FechaFormulario } from '../../componentes/FechaFormulario';
import { OdontogramaFdi } from '../../componentes/odontologo/OdontogramaFdi';
import { TabTratamientos } from '../../componentes/odontologo/TabTratamientos';
import { TabEstudios } from '../../componentes/odontologo/TabEstudios';
import { hoyLima } from '../../api/gestion_citas';
import { formatearSoles } from '../../catalogo_servicios';
import {
  limpiarOpcional,
  soloDigitos,
  validarFechaNacimientoCampo,
  validarTelefonoSoloNumeros
} from '../../utilidades/validaciones';

type PestanaFicha = 'resumen' | 'atencion' | 'tratamientos' | 'estudios';

const OPCIONES_ANTECEDENTES = [
  'Alergias a medicamentos',
  'Hipertensión arterial',
  'Diabetes',
  'Cardiopatías',
  'Trastornos de coagulación',
  'Embarazo / Lactancia',
  'Medicación actual'
];

function calcularEdad(fechaIso: string | null): string {
  if (!fechaIso) return 'Sin registrar';
  const fechaBase = fechaIso.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaBase)) return 'Sin registrar';
  const nacimiento = new Date(`${fechaBase}T12:00:00`);
  if (Number.isNaN(nacimiento.getTime())) return 'Sin registrar';
  const hoy = new Date(`${hoyLima()}T12:00:00`);
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const mes = hoy.getMonth() - nacimiento.getMonth();
  if (mes < 0 || (mes === 0 && hoy.getDate() < nacimiento.getDate())) {
    edad--;
  }
  return edad >= 0 ? `${edad} años` : 'Sin registrar';
}

function parsearAntecedentes(raw: string | null): { seleccionados: string[]; detalle: string } {
  if (!raw) return { seleccionados: [], detalle: '' };
  try {
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.seleccionados)) {
      return {
        seleccionados: parsed.seleccionados,
        detalle: typeof parsed.detalle === 'string' ? parsed.detalle : ''
      };
    }
  } catch {
    // Texto plano heredado
  }
  return { seleccionados: [], detalle: raw };
}

function formatearAntecedentesResumen(raw: string | null): string {
  const { seleccionados, detalle } = parsearAntecedentes(raw);
  if (seleccionados.length === 0 && !detalle.trim()) return 'Todos en No';
  const partes = [...seleccionados];
  if (detalle.trim()) partes.push(detalle.trim());
  return partes.join(', ');
}

export function FichaPacienteOdontologo() {
  const { id } = useParams<{ id: string }>();
  const [ficha, setFicha] = useState<FichaClinicaPaciente | null>(null);
  const [pestana, setPestana] = useState<PestanaFicha>('resumen');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  // Edición de filiación
  const [editandoFiliacion, setEditandoFiliacion] = useState(false);
  const [guardandoFiliacion, setGuardandoFiliacion] = useState(false);
  const [formFiliacion, setFormFiliacion] = useState({
    telefono: '',
    domicilio: '',
    ocupacion: '',
    estadoCivil: '',
    fechaNacimiento: '',
    alergias: ''
  });

  // Atención clínica
  const [fechaAtencion, setFechaAtencion] = useState(() => hoyLima());
  const [antecedentesSel, setAntecedentesSel] = useState<string[]>([]);
  const [antecedentesDetalle, setAntecedentesDetalle] = useState('');
  const [atencionForm, setAtencionForm] = useState({
    diagnosticoBucal: '',
    pronostico: '',
    examenExtraoral: '',
    examenIntraoral: '',
    laboratorio: '',
    observaciones: ''
  });
  const [guardandoAtencion, setGuardandoAtencion] = useState(false);

  const cargar = useCallback(async () => {
    if (!id) return;
    try {
      const data = await obtenerFichaPaciente(id);
      setFicha(data);
      const ant = parsearAntecedentes(data.paciente.antecedentes);
      setAntecedentesSel(ant.seleccionados);
      setAntecedentesDetalle(ant.detalle);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }, [id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  function abrirEditarFiliacion() {
    if (!ficha) return;
    setError(null);
    setMensaje(null);
    setFormFiliacion({
      telefono: ficha.paciente.telefono ?? '',
      domicilio: ficha.paciente.domicilio ?? '',
      ocupacion: ficha.paciente.ocupacion ?? '',
      estadoCivil: ficha.paciente.estadoCivil ?? '',
      fechaNacimiento: ficha.paciente.fechaNacimiento
        ? ficha.paciente.fechaNacimiento.slice(0, 10)
        : '',
      alergias: ficha.paciente.alergias ?? ''
    });
    setEditandoFiliacion(true);
  }

  async function guardarFiliacion(e: FormEvent) {
    e.preventDefault();
    if (!id) return;
    setError(null);
    const errorTel = validarTelefonoSoloNumeros(formFiliacion.telefono);
    if (errorTel) {
      setError(errorTel);
      return;
    }
    const errorFecha = validarFechaNacimientoCampo(formFiliacion.fechaNacimiento);
    if (errorFecha) {
      setError(errorFecha);
      return;
    }
    setGuardandoFiliacion(true);
    try {
      const actualizada = await actualizarFiliacionPaciente(id, {
        telefono: formFiliacion.telefono.trim(),
        domicilio: limpiarOpcional(formFiliacion.domicilio),
        ocupacion: limpiarOpcional(formFiliacion.ocupacion),
        estadoCivil: limpiarOpcional(formFiliacion.estadoCivil),
        fechaNacimiento: formFiliacion.fechaNacimiento || null,
        alergias: limpiarOpcional(formFiliacion.alergias)
      });
      setFicha(actualizada);
      setEditandoFiliacion(false);
      setMensaje('Datos del paciente actualizados.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGuardandoFiliacion(false);
    }
  }

  async function guardarAtencion(e: FormEvent) {
    e.preventDefault();
    if (!id) return;
    setGuardandoAtencion(true);
    setError(null);
    setMensaje(null);
    try {
      const antecedentesJson = JSON.stringify({
        seleccionados: antecedentesSel,
        detalle: antecedentesDetalle.trim()
      });
      await registrarAtencionPaciente(id, {
        fechaAtencion,
        antecedentes: antecedentesJson,
        ...atencionForm
      });
      setAtencionForm({
        diagnosticoBucal: '',
        pronostico: '',
        examenExtraoral: '',
        examenIntraoral: '',
        laboratorio: '',
        observaciones: ''
      });
      setMensaje('Atención clínica registrada correctamente.');
      await cargar();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGuardandoAtencion(false);
    }
  }

  function alternarAntecedente(item: string) {
    setAntecedentesSel((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  }

  if (cargando) {
    return (
      <section className="panel">
        <p className="subtitulo">Cargando ficha clínica del paciente...</p>
      </section>
    );
  }

  if (!ficha) {
    return (
      <section className="panel">
        <Link to="/odontologo/pacientes" className="ficha-volver">
          <ArrowLeft size={16} />
          <span>Volver a pacientes</span>
        </Link>
        <p className="error mt-4">{error ?? 'No se pudo cargar la ficha clínica.'}</p>
      </section>
    );
  }

  const { paciente, atenciones, odontograma, tratamientos, estudios } = ficha;
  const inicialesPaciente =
    `${paciente.nombres.trim().charAt(0)}${paciente.apellidos.trim().charAt(0)}`.toUpperCase();
  const procedimientosActivos = tratamientos.filter((t) => t.estado !== 'COMPLETADO').length;
  const resumenAntecedentes =
    antecedentesSel.length === 0 && !antecedentesDetalle.trim()
      ? 'Todos en No'
      : [...antecedentesSel, antecedentesDetalle.trim()].filter(Boolean).join(', ');

  return (
    <section className="panel">
      <Link to="/odontologo/pacientes" className="ficha-volver">
        <ArrowLeft size={16} />
        <span>Volver a pacientes</span>
      </Link>

      <header className="ficha-cabecera">
        <div className="ficha-identidad">
          <div className="ficha-avatar" aria-hidden="true">
            {inicialesPaciente}
          </div>
          <div className="min-w-0">
            <span className="ficha-eyebrow">
              Historia clínica · {paciente.historiaClinica}
            </span>
            <h1>
              {paciente.nombres} {paciente.apellidos}
            </h1>
            <div className="ficha-datos-contacto">
              <span>
                <Phone size={14} />
                {paciente.telefono ?? 'Sin teléfono registrado'}
              </span>
              <span>
                <CalendarDays size={14} />
                {calcularEdad(paciente.fechaNacimiento)}
              </span>
              <span>
                <MapPin size={14} />
                {paciente.domicilio ?? 'Sin domicilio registrado'}
              </span>
            </div>
            <div className="ficha-chips">
              <span className="ficha-chip">DNI / CE {paciente.dniCe}</span>
              <span className="ficha-chip">{paciente.email}</span>
              {paciente.alergias && (
                <span className="ficha-chip alerta">
                  <TriangleAlert size={13} />
                  Alergias: {paciente.alergias}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="boton-secundario" onClick={abrirEditarFiliacion}>
            <Edit3 size={15} />
            <span>Editar datos</span>
          </button>
          <button
            type="button"
            className="boton-primario"
            onClick={() => setPestana('atencion')}
          >
            <Stethoscope size={15} />
            <span>Registrar atención</span>
          </button>
        </div>
      </header>

      <nav className="ficha-pestanas" aria-label="Secciones de la ficha clínica">
        <button
          type="button"
          className={`ficha-pestana ${pestana === 'resumen' ? 'activa' : ''}`}
          onClick={() => setPestana('resumen')}
        >
          Resumen
        </button>
        <button
          type="button"
          className={`ficha-pestana ${pestana === 'atencion' ? 'activa' : ''}`}
          onClick={() => setPestana('atencion')}
        >
          <span>Atención y Odontograma</span>
          <span className="ficha-contador">{atenciones.length}</span>
        </button>
        <button
          type="button"
          className={`ficha-pestana ${pestana === 'tratamientos' ? 'activa' : ''}`}
          onClick={() => setPestana('tratamientos')}
        >
          <span>Tratamientos</span>
          <span className="ficha-contador">{tratamientos.length}</span>
        </button>
        <button
          type="button"
          className={`ficha-pestana ${pestana === 'estudios' ? 'activa' : ''}`}
          onClick={() => setPestana('estudios')}
        >
          <span>Estudios y Documentos</span>
          <span className="ficha-contador">{estudios.length}</span>
        </button>
      </nav>

      {mensaje && <p className="exito mb-4">{mensaje}</p>}
      {error && !editandoFiliacion && <p className="error mb-4">{error}</p>}

      {pestana === 'resumen' && (
        <div className="flex flex-col gap-5">
          <div className="ficha-acciones-rapidas">
            <button
              type="button"
              className="ficha-accion-rapida"
              onClick={() => setPestana('atencion')}
            >
              <span className="ficha-accion-icono">
                <Stethoscope size={18} />
              </span>
              <span>
                Nueva atención
                <small>Registrar evaluación clínica</small>
              </span>
            </button>
            <button
              type="button"
              className="ficha-accion-rapida"
              onClick={() => setPestana('tratamientos')}
            >
              <span className="ficha-accion-icono">
                <ClipboardList size={18} />
              </span>
              <span>
                Plan de tratamiento
                <small>{procedimientosActivos} procedimientos activos</small>
              </span>
            </button>
            <button
              type="button"
              className="ficha-accion-rapida"
              onClick={() => setPestana('estudios')}
            >
              <span className="ficha-accion-icono">
                <FileText size={18} />
              </span>
              <span>
                Estudios y documentos
                <small>{estudios.length} archivos adjuntos</small>
              </span>
            </button>
            <button
              type="button"
              className="ficha-accion-rapida"
              onClick={abrirEditarFiliacion}
            >
              <span className="ficha-accion-icono">
                <Edit3 size={18} />
              </span>
              <span>
                Editar filiación
                <small>Datos de contacto y alergias</small>
              </span>
            </button>
          </div>

          <div className="ficha-tarjeta">
            <div className="ficha-tarjeta-cabecera">
              <div>
                <span className="ficha-eyebrow">FILIACIÓN</span>
                <h2>Datos del paciente</h2>
              </div>
              <button
                type="button"
                className="boton-enlace"
                onClick={() => setPestana('atencion')}
              >
                Ir a atención →
              </button>
            </div>

            <div className="ficha-filiacion-grid">
              <div>
                <span className="ficha-campo-etiqueta">Historia clínica</span>
                <strong className="ficha-campo-valor">{paciente.historiaClinica}</strong>
              </div>
              <div>
                <span className="ficha-campo-etiqueta">Documento</span>
                <strong className="ficha-campo-valor">{paciente.dniCe}</strong>
              </div>
              <div>
                <span className="ficha-campo-etiqueta">Edad</span>
                <strong className="ficha-campo-valor">
                  {calcularEdad(paciente.fechaNacimiento)}
                </strong>
              </div>
              <div>
                <span className="ficha-campo-etiqueta">Teléfono</span>
                <strong className="ficha-campo-valor">
                  {paciente.telefono ?? 'Sin registrar'}
                </strong>
              </div>
              <div>
                <span className="ficha-campo-etiqueta">Correo</span>
                <strong className="ficha-campo-valor">{paciente.email}</strong>
              </div>
              <div>
                <span className="ficha-campo-etiqueta">Domicilio</span>
                <strong className="ficha-campo-valor">
                  {paciente.domicilio ?? 'Sin registrar'}
                </strong>
              </div>
              <div>
                <span className="ficha-campo-etiqueta">Ocupación</span>
                <strong className="ficha-campo-valor">
                  {paciente.ocupacion ?? 'Sin registrar'}
                </strong>
              </div>
              <div>
                <span className="ficha-campo-etiqueta">Estado civil</span>
                <strong className="ficha-campo-valor">
                  {paciente.estadoCivil ?? 'Sin registrar'}
                </strong>
              </div>
              <div>
                <span className="ficha-campo-etiqueta">Alergias</span>
                <strong className="ficha-campo-valor">
                  {paciente.alergias ?? 'Sin registrar'}
                </strong>
              </div>
            </div>
          </div>

          <div className="tarjetas">
            <button
              type="button"
              className="tarjeta-accion tarjeta-dato ficha-estadistica"
              onClick={() => setPestana('atencion')}
            >
              <h3>{atenciones.length}</h3>
              <p>Atenciones registradas</p>
            </button>
            <button
              type="button"
              className="tarjeta-accion tarjeta-dato ficha-estadistica"
              onClick={() => setPestana('atencion')}
            >
              <h3>{odontograma.length}</h3>
              <p>Hallazgos en odontograma</p>
            </button>
            <button
              type="button"
              className="tarjeta-accion tarjeta-dato ficha-estadistica"
              onClick={() => setPestana('tratamientos')}
            >
              <h3>{procedimientosActivos}</h3>
              <p>Procedimientos activos</p>
            </button>
            <button
              type="button"
              className="tarjeta-accion tarjeta-dato ficha-estadistica"
              onClick={() => setPestana('estudios')}
            >
              <h3>{estudios.length}</h3>
              <p>Estudios y consentimientos</p>
            </button>
          </div>

          {tratamientos.length > 0 && (
            <div className="ficha-tarjeta">
              <div className="ficha-tarjeta-cabecera">
                <div>
                  <span className="ficha-eyebrow">PLAN CLÍNICO</span>
                  <h2>Procedimientos recientes</h2>
                </div>
                <button
                  type="button"
                  className="boton-enlace"
                  onClick={() => setPestana('tratamientos')}
                >
                  Ver tratamientos →
                </button>
              </div>
              <ul className="flex flex-col gap-2">
                {tratamientos.slice(0, 3).map((t) => (
                  <li
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-canvas rounded-card-sm px-4 py-2.5 text-body-sm"
                  >
                    <div>
                      <strong>{t.procedimiento}</strong>
                      {t.piezaDental && (
                        <span className="dato-secundario ml-2">Pieza {t.piezaDental}</span>
                      )}
                    </div>
                    <span className="font-semibold text-deep-ink">{formatearSoles(t.precio)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {pestana === 'atencion' && (
        <div className="flex flex-col gap-6">
          <form className="ficha-tarjeta" onSubmit={guardarAtencion}>
            <div className="ficha-tarjeta-cabecera">
              <div>
                <span className="ficha-eyebrow">FICHA CLÍNICA</span>
                <h2>Atenciones y odontograma</h2>
              </div>
              <button type="submit" className="boton-primario" disabled={guardandoAtencion}>
                {guardandoAtencion ? 'Guardando...' : 'Nueva atención'}
              </button>
            </div>

            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
                Fecha de atención
                <CampoFecha
                  value={fechaAtencion}
                  min="1900-01-01"
                  max={hoyLima()}
                  onChange={setFechaAtencion}
                  etiqueta="Fecha de atención"
                />
              </label>

              <details className="antecedentes-acordeon">
                <summary>
                  <strong>Antecedentes del paciente</strong>
                  <span className="dato-secundario ml-2">{resumenAntecedentes}</span>
                </summary>
                <div className="p-4 pt-2 flex flex-col gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {OPCIONES_ANTECEDENTES.map((item) => (
                      <label key={item} className="flex items-center gap-2 text-body-sm">
                        <input
                          type="checkbox"
                          checked={antecedentesSel.includes(item)}
                          onChange={() => alternarAntecedente(item)}
                        />
                        <span>{item}</span>
                      </label>
                    ))}
                  </div>
                  <label className="flex flex-col gap-1 text-body-sm">
                    Otros antecedentes o medicación
                    <input
                      value={antecedentesDetalle}
                      onChange={(e) => setAntecedentesDetalle(e.target.value)}
                      placeholder="Detallar si aplica..."
                    />
                  </label>
                </div>
              </details>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
                  Diagnóstico bucal
                  <textarea
                    rows={2}
                    value={atencionForm.diagnosticoBucal}
                    onChange={(e) =>
                      setAtencionForm((p) => ({ ...p, diagnosticoBucal: e.target.value }))
                    }
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
                  Pronóstico
                  <textarea
                    rows={2}
                    value={atencionForm.pronostico}
                    onChange={(e) =>
                      setAtencionForm((p) => ({ ...p, pronostico: e.target.value }))
                    }
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
                  Examen extraoral (ATM)
                  <textarea
                    rows={2}
                    value={atencionForm.examenExtraoral}
                    onChange={(e) =>
                      setAtencionForm((p) => ({ ...p, examenExtraoral: e.target.value }))
                    }
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
                  Examen intraoral
                  <textarea
                    rows={2}
                    value={atencionForm.examenIntraoral}
                    onChange={(e) =>
                      setAtencionForm((p) => ({ ...p, examenIntraoral: e.target.value }))
                    }
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
                  Laboratorio
                  <textarea
                    rows={2}
                    value={atencionForm.laboratorio}
                    onChange={(e) =>
                      setAtencionForm((p) => ({ ...p, laboratorio: e.target.value }))
                    }
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-body-sm font-medium text-deep-ink">
                  Observaciones
                  <textarea
                    rows={2}
                    value={atencionForm.observaciones}
                    onChange={(e) =>
                      setAtencionForm((p) => ({ ...p, observaciones: e.target.value }))
                    }
                  />
                </label>
              </div>
            </div>
          </form>

          <OdontogramaFdi
            hallazgos={odontograma}
            onAgregar={async (datos) => {
              if (!id) return;
              await agregarHallazgoOdontograma(id, datos);
              await cargar();
            }}
            onEliminar={async (hallazgoId) => {
              await eliminarHallazgoOdontograma(hallazgoId);
              await cargar();
            }}
          />

          <div className="ficha-tarjeta">
            <h2 className="mb-3">Historial de atenciones</h2>
            {atenciones.length === 0 ? (
              <p className="dato-secundario">Aún no hay atenciones clínicas registradas.</p>
            ) : (
              <ul className="ficha-timeline">
                {atenciones.map((a) => (
                  <li key={a.id} className="ficha-timeline-item">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>
                        {new Date(`${String(a.fechaAtencion).slice(0, 10)}T12:00:00`).toLocaleDateString('es-PE', {
                          day: '2-digit',
                          month: 'long',
                          year: 'numeric'
                        })}
                      </strong>
                      <span className="dato-secundario">Atendido por {a.odontologoNombre}</span>
                    </div>
                    <div className="text-body-sm">
                      <span className="ficha-etiqueta block">Antecedentes</span>
                      {formatearAntecedentesResumen(a.antecedentes)}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-body-sm">
                      {a.diagnosticoBucal && (
                        <div>
                          <span className="ficha-etiqueta block">Diagnóstico</span>
                          {a.diagnosticoBucal}
                        </div>
                      )}
                      {a.pronostico && (
                        <div>
                          <span className="ficha-etiqueta block">Pronóstico</span>
                          {a.pronostico}
                        </div>
                      )}
                      {a.examenExtraoral && (
                        <div>
                          <span className="ficha-etiqueta block">Examen extraoral</span>
                          {a.examenExtraoral}
                        </div>
                      )}
                      {a.examenIntraoral && (
                        <div>
                          <span className="ficha-etiqueta block">Examen intraoral</span>
                          {a.examenIntraoral}
                        </div>
                      )}
                      {a.laboratorio && (
                        <div>
                          <span className="ficha-etiqueta block">Laboratorio</span>
                          {a.laboratorio}
                        </div>
                      )}
                      {a.observaciones && (
                        <div>
                          <span className="ficha-etiqueta block">Observaciones</span>
                          {a.observaciones}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {pestana === 'tratamientos' && (
        <TabTratamientos
          tratamientos={tratamientos}
          onAgregar={async (datos) => {
            if (!id) return;
            await agregarTratamientoPaciente(id, datos);
            setMensaje('Procedimiento agregado al plan.');
            await cargar();
          }}
          onCambiarEstado={async (tratamientoId, estado) => {
            await actualizarEstadoTratamiento(tratamientoId, estado);
            await cargar();
          }}
          onEliminar={async (tratamientoId) => {
            await eliminarTratamientoPaciente(tratamientoId);
            await cargar();
          }}
        />
      )}

      {pestana === 'estudios' && (
        <TabEstudios
          tratamientos={tratamientos}
          estudios={estudios}
          onIrATratamientos={() => setPestana('tratamientos')}
          onAgregar={async (datos) => {
            if (!id) return;
            await agregarEstudioPaciente(id, datos);
            setMensaje('Documento adjuntado correctamente.');
            await cargar();
          }}
          onEliminar={async (estudioId) => {
            await eliminarEstudioPaciente(estudioId);
            await cargar();
          }}
        />
      )}

      {/* Modal Editar Datos de Filiación */}
      {editandoFiliacion && (
        <div className="modal-fondo" onClick={() => { if (!guardandoFiliacion) { setEditandoFiliacion(false); setError(null); } }}>
          <form
            className="modal modal-form"
            onClick={(evento) => evento.stopPropagation()}
            onSubmit={guardarFiliacion}
          >
            <h3>Editar datos del paciente</h3>
            {error && <p className="error">{error}</p>}
            <div className="form-grid">
              <label>
                Teléfono *
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  minLength={9}
                  maxLength={9}
                  value={formFiliacion.telefono}
                  onChange={(e) =>
                    setFormFiliacion((p) => ({ ...p, telefono: soloDigitos(e.target.value) }))
                  }
                  placeholder="Ej. 999888777"
                  required
                />
              </label>
              <label>
                Fecha de nacimiento
                <FechaFormulario
                  value={formFiliacion.fechaNacimiento}
                  onChange={(e) =>
                    setFormFiliacion((p) => ({ ...p, fechaNacimiento: e.target.value }))
                  }
                />
              </label>
              <label>
                Domicilio
                <input
                  value={formFiliacion.domicilio}
                  onChange={(e) => setFormFiliacion((p) => ({ ...p, domicilio: e.target.value }))}
                  placeholder="Opcional"
                />
              </label>
              <label>
                Ocupación
                <input
                  value={formFiliacion.ocupacion}
                  onChange={(e) => setFormFiliacion((p) => ({ ...p, ocupacion: e.target.value }))}
                  placeholder="Opcional"
                />
              </label>
              <label>
                Estado civil
                <Selector
                  value={formFiliacion.estadoCivil}
                  onChange={(e) => setFormFiliacion((p) => ({ ...p, estadoCivil: e.target.value }))}
                >
                  <option value="">Sin especificar</option>
                  {ESTADOS_CIVILES.map((ec) => (
                    <option key={ec} value={ec}>
                      {ec}
                    </option>
                  ))}
                </Selector>
              </label>
              <label>
                Alergias
                <input
                  value={formFiliacion.alergias}
                  onChange={(e) => setFormFiliacion((p) => ({ ...p, alergias: e.target.value }))}
                  placeholder="Opcional"
                />
              </label>
            </div>
            <div className="modal-acciones">
              <button
                type="button"
                className="boton-secundario"
                disabled={guardandoFiliacion}
                onClick={() => {
                  setEditandoFiliacion(false);
                  setError(null);
                }}
              >
                Cancelar
              </button>
              <button type="submit" className="boton-primario" disabled={guardandoFiliacion}>
                {guardandoFiliacion ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
