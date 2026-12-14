import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Selector } from '../../componentes/Selector';
import { combinarSinDuplicados, LIMITE_LISTADO, VerMas } from '../../componentes/VerMas';
import { FechaFormulario } from '../../componentes/FechaFormulario';
import { useConfirmacion } from '../../componentes/Confirmacion';
import {
  actualizarPacienteRecepcion,
  crearPacienteRecepcion,
  eliminarPacienteRecepcion,
  listarPacientesRecepcion,
  PacienteRecepcion,
  DatosPaciente
} from '../../api/recepcion';
import { listarOdontologos, Odontologo } from '../../api/odontologos';
import { ESTADOS_CIVILES } from '../../tipos';
import {
  limpiarOpcional,
  limpiarTexto,
  soloDigitos,
  soloLetrasNombre,
  validarDniCeSoloNumeros,
  validarEmailCampo,
  validarFechaNacimientoCampo,
  validarNombreCampo,
  validarTelefonoSoloNumeros
} from '../../utilidades/validaciones';

const FORM_VACIO: DatosPaciente = {
  nombres: '',
  apellidos: '',
  email: '',
  dniCe: '',
  telefono: '',
  domicilio: null,
  ocupacion: null,
  estadoCivil: null,
  fechaNacimiento: null,
  alergias: null,
  odontologoAsignadoId: null
};

type ErroresPaciente = Partial<Record<keyof DatosPaciente, string>>;

function hoyLocal(): string {
  const ahora = new Date();
  const desplazado = new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60000);
  return desplazado.toISOString().slice(0, 10);
}

function validarPaciente(datos: DatosPaciente, dniOriginal?: string): ErroresPaciente {
  const errores: ErroresPaciente = {};

  const errorNombres = validarNombreCampo(datos.nombres, 'El nombre del paciente');
  if (errorNombres) errores.nombres = errorNombres;

  const errorApellidos = validarNombreCampo(datos.apellidos, 'Los apellidos del paciente');
  if (errorApellidos) errores.apellidos = errorApellidos;

  const errorEmail = validarEmailCampo(datos.email);
  if (errorEmail) errores.email = errorEmail;

  const errorDni = validarDniCeSoloNumeros(datos.dniCe, dniOriginal);
  if (errorDni) {
    errores.dniCe = errorDni;
  }
  const errorTel = validarTelefonoSoloNumeros(datos.telefono);
  if (errorTel) {
    errores.telefono = errorTel;
  }

  const errorFecha = validarFechaNacimientoCampo(datos.fechaNacimiento);
  if (errorFecha) {
    errores.fechaNacimiento = errorFecha;
  }

  return errores;
}

function iniciales(nombres: string, apellidos: string): string {
  return `${nombres.charAt(0)}${apellidos.charAt(0)}`.toUpperCase();
}

export function PacientesRecepcion() {
  const confirmar = useConfirmacion();
  const [pacientes, setPacientes] = useState<PacienteRecepcion[]>([]);
  const [odontologos, setOdontologos] = useState<Odontologo[]>([]);
  const [odontologosFiltro, setOdontologosFiltro] = useState<Odontologo[]>([]);
  const [odontologosModal, setOdontologosModal] = useState<Odontologo[]>([]);
  const [odontologoSeleccionado, setOdontologoSeleccionado] = useState<string | null>(null);
  const cuerpoModalRef = useRef<HTMLDivElement>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [passwordTemporal, setPasswordTemporal] = useState<string | null>(null);
  const [nombreCreado, setNombreCreado] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [form, setForm] = useState<DatosPaciente | null>(null);
  const [erroresCampo, setErroresCampo] = useState<ErroresPaciente>({});
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [dniOriginal, setDniOriginal] = useState<string | undefined>(undefined);
  const [guardando, setGuardando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [pagina, setPagina] = useState(1);
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);

  const cargar = useCallback(async () => {
    if (pagina > 1) setCargandoMas(true);
    try {
      const resultado = await listarPacientesRecepcion(
        pagina,
        busqueda,
        odontologoSeleccionado ?? '',
        LIMITE_LISTADO
      );
      setPacientes((prev) => (pagina === 1 ? resultado : combinarSinDuplicados(prev, resultado)));
      setHayMas(resultado.length === LIMITE_LISTADO);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
      cuerpoModalRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setCargando(false);
      setCargandoMas(false);
    }
  }, [pagina, busqueda, odontologoSeleccionado]);

  const recargar = useCallback(() => {
    if (pagina !== 1) setPagina(1);
    else void cargar();
  }, [cargar, pagina]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    listarOdontologos()
      .then((lista) => {
        setOdontologos(lista);
        setOdontologosFiltro(lista);
        setOdontologosModal(lista);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!form) return;

    function alPresionarTecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape' && !guardando && !document.querySelector('dialog[open]')) {
        setForm(null);
        setError(null);
        setErroresCampo({});
      }
    }

    window.addEventListener('keydown', alPresionarTecla);
    return () => window.removeEventListener('keydown', alPresionarTecla);
  }, [form, guardando]);

  const filtrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    return pacientes.filter((p) => {
      const coincideTexto =
        p.nombres.toLowerCase().includes(termino) ||
        p.apellidos.toLowerCase().includes(termino) ||
        p.email.toLowerCase().includes(termino) ||
        p.dniCe.includes(termino) ||
        (p.telefono ?? '').includes(termino);
      const coincideOdontologo =
        !odontologoSeleccionado || p.odontologoAsignadoId === odontologoSeleccionado;
      return coincideTexto && coincideOdontologo;
    });
  }, [pacientes, busqueda, odontologoSeleccionado]);

  const hayFiltros = busqueda.trim() !== '' || odontologoSeleccionado !== null;
  const textoConteo = `${filtrados.length} ${
    filtrados.length === 1 ? 'paciente en esta página' : 'pacientes en esta página'
  }`;

  function abrirNuevo() {
    setEditandoId(null);
    setDniOriginal(undefined);
    setOdontologosModal(odontologos);
    setForm({ ...FORM_VACIO });
    setErroresCampo({});
    setError(null);
    setMensaje(null);
    setPasswordTemporal(null);
    setNombreCreado(null);
    setCopiado(false);
  }

  function abrirEditar(paciente: PacienteRecepcion) {
    setEditandoId(paciente.id);
    setDniOriginal(paciente.dniCe);
    setOdontologosModal(odontologos);
    setForm({
      nombres: paciente.nombres,
      apellidos: paciente.apellidos,
      email: paciente.email,
      dniCe: paciente.dniCe,
      telefono: paciente.telefono ?? '',
      domicilio: paciente.domicilio ?? null,
      ocupacion: paciente.ocupacion ?? null,
      estadoCivil: paciente.estadoCivil ?? null,
      fechaNacimiento: paciente.fechaNacimiento ? paciente.fechaNacimiento.slice(0, 10) : null,
      alergias: paciente.alergias ?? null,
      odontologoAsignadoId: paciente.odontologoAsignadoId ?? null
    });
    setErroresCampo({});
    setError(null);
    setMensaje(null);
    setPasswordTemporal(null);
    setNombreCreado(null);
    setCopiado(false);
  }

  function cerrarFormulario() {
    if (guardando) return;
    setForm(null);
    setError(null);
    setErroresCampo({});
  }

  function actualizarCampo(campo: keyof DatosPaciente, valor: string | null) {
    let limpio = valor;
    if (typeof valor === 'string') {
      if (campo === 'dniCe' || campo === 'telefono') {
        limpio = soloDigitos(valor);
      } else if (campo === 'nombres' || campo === 'apellidos') {
        limpio = soloLetrasNombre(valor);
      }
    }
    setForm((previo) => (previo ? { ...previo, [campo]: limpio } : previo));
    setError(null);
    setErroresCampo((previos) => {
      if (!previos[campo]) return previos;
      const siguientes = { ...previos };
      delete siguientes[campo];
      return siguientes;
    });
  }

  function limpiarFiltros() {
    setPagina(1);
    setBusqueda('');
    setOdontologoSeleccionado(null);
  }

  async function manejarEnvio(evento: FormEvent) {
    evento.preventDefault();
    if (!form) return;

    const errores = validarPaciente(form, editandoId ? dniOriginal : undefined);
    setErroresCampo(errores);
    if (Object.keys(errores).length > 0) {
      setError('Revisa los campos marcados antes de continuar.');
      cuerpoModalRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setGuardando(true);
    setError(null);
    setMensaje(null);
    try {
      const datos: DatosPaciente = {
        ...form,
        nombres: limpiarTexto(form.nombres),
        apellidos: limpiarTexto(form.apellidos),
        email: form.email.trim().toLowerCase(),
        dniCe: form.dniCe.trim(),
        telefono: form.telefono.trim(),
        domicilio: limpiarOpcional(form.domicilio),
        ocupacion: limpiarOpcional(form.ocupacion),
        estadoCivil: limpiarOpcional(form.estadoCivil),
        fechaNacimiento: form.fechaNacimiento || null,
        alergias: limpiarOpcional(form.alergias),
        odontologoAsignadoId: form.odontologoAsignadoId ?? null
      };

      if (editandoId) {
        await actualizarPacienteRecepcion(editandoId, datos);
        setMensaje('Paciente actualizado correctamente.');
      } else {
        const creado = await crearPacienteRecepcion(datos);
        setPasswordTemporal(creado.passwordTemporal);
        setNombreCreado(`${datos.nombres} ${datos.apellidos}`);
        setCopiado(false);
      }

      setForm(null);
      setErroresCampo({});
      setEditandoId(null);
      recargar();
    } catch (e) {
      setError((e as Error).message);
      cuerpoModalRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setGuardando(false);
    }
  }

  async function copiarPassword() {
    if (!passwordTemporal) return;
    try {
      await navigator.clipboard.writeText(passwordTemporal);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2200);
    } catch {
      setCopiado(false);
    }
  }

  async function borrar(paciente: PacienteRecepcion) {
    confirmar({ titulo: 'Desactivar paciente', descripcion: 'Se desactivará el acceso de ' + paciente.nombres + ' ' + paciente.apellidos + '. Sus citas e historial se conservarán.', accion: 'Desactivar paciente' }, async () => {
      setError(null);
      setMensaje(null);
      try {
        await eliminarPacienteRecepcion(paciente.id);
        setMensaje('Paciente desactivado. Su historial se conserva.');
        recargar();
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  return (
    <section className="panel">
      <div className="encabezado-seccion">
        <div>
          <h1>Pacientes</h1>
          <p className="subtitulo">
            Registra y gestiona a los pacientes que llegan de forma presencial.
          </p>
          {!cargando && <span className="encabezado-conteo">{textoConteo}</span>}
        </div>
        <button type="button" className="boton-primario" onClick={abrirNuevo}>
          + Nuevo paciente
        </button>
      </div>

      {mensaje && (
        <p className="exito" role="status">
          {mensaje}
        </p>
      )}
      {error && !form && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="filtros-pacientes">
        <label className="campo-busqueda">
          Buscar paciente
          <input
            value={busqueda}
            onChange={(e) => {setPagina(1);setBusqueda(e.target.value);}}
            placeholder="Nombre, email o DNI/CE"
          />
        </label>
        <label className="campo-filtro">
          Filtrar por odontólogo
          <Selector buscable onBuscar={q=>{listarOdontologos(q).then(setOdontologosFiltro).catch(e=>setError(e.message));}}
            value={odontologoSeleccionado ?? ''}
            onChange={(e) => {setPagina(1);setOdontologoSeleccionado(e.target.value || null);}}
          >
            <option value="">Todos los odontólogos</option>
            {odontologosFiltro.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nombres} {o.apellidos}
              </option>
            ))}
          </Selector>
        </label>
        {hayFiltros && (
          <button type="button" className="boton-limpiar" onClick={limpiarFiltros}>
            Limpiar filtros
          </button>
        )}
      </div>

      {cargando ? (
        <p className="subtitulo">Cargando pacientes...</p>
      ) : filtrados.length === 0 ? (
        <div className="estado-vacio">
          <h3>{pacientes.length === 0 ? 'Aún no hay pacientes registrados' : 'Sin resultados'}</h3>
          <p>
            {pacientes.length === 0
              ? 'Registra al primer paciente presencial para comenzar a gestionar su ficha.'
              : 'Prueba con otro nombre, DNI/CE o cambia el filtro de odontólogo.'}
          </p>
          {pacientes.length === 0 ? (
            <button type="button" className="boton-primario" onClick={abrirNuevo}>
              Registrar paciente
            </button>
          ) : (
            <button type="button" className="boton-secundario" onClick={limpiarFiltros}>
              Limpiar filtros
            </button>
          )}
        </div>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Paciente</th>
                <th>DNI / CE</th>
                <th>Teléfono</th>
                <th>Domicilio</th>
                <th>Odontólogo asignado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((paciente) => {
                const odontologo = odontologos.find(
                  (o) => o.id === paciente.odontologoAsignadoId
                );
                return (
                  <tr key={paciente.id}>
                    <td>
                      <div className="celda-paciente">
                        <span className="avatar-paciente" aria-hidden="true">
                          {iniciales(paciente.nombres, paciente.apellidos)}
                        </span>
                        <span className="celda-paciente-info">
                          <strong>
                            {paciente.nombres} {paciente.apellidos}
                          </strong>
                          <span>{paciente.email}</span>
                        </span>
                      </div>
                    </td>
                    <td className="dato-dni">{paciente.dniCe}</td>
                    <td>{paciente.telefono ?? 'Sin registrar'}</td>
                    <td>{paciente.domicilio ?? '—'}</td>
                    <td>
                      {odontologo ? (
                        <span className="badge-odontologo">
                          {odontologo.nombres} {odontologo.apellidos}
                        </span>
                      ) : (
                        <span className="badge-odontologo sin-asignar">Sin asignar</span>
                      )}
                    </td>
                    <td>
                      <div className="tabla-acciones">
                        <button
                          type="button"
                          className="boton-secundario"
                          onClick={() => abrirEditar(paciente)}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          className="boton-peligro"
                          onClick={() => borrar(paciente)}
                        >
                          Desactivar
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <div className="modal-fondo" onClick={cerrarFormulario}>
          <form
            className="modal modal-form modal-paciente"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-modal-paciente"
            noValidate
            onClick={(evento) => evento.stopPropagation()}
            onSubmit={manejarEnvio}
          >
            <header className="modal-paciente-cabecera">
              <span className="modal-paciente-icono" aria-hidden="true">
                {editandoId ? '✎' : '+'}
              </span>
              <div>
                <span className="modal-paciente-eyebrow">
                  {editandoId ? 'Ficha del paciente' : 'Recepción · Nuevo ingreso'}
                </span>
                <h2 id="titulo-modal-paciente">
                  {editandoId ? 'Editar paciente' : 'Registrar paciente presencial'}
                </h2>
                <p>
                  {editandoId
                    ? 'Actualiza los datos de contacto y la información clínica.'
                    : 'Completa la ficha para crear la cuenta del paciente en el sistema.'}
                </p>
              </div>
              <button
                type="button"
                className="modal-cerrar"
                aria-label="Cerrar formulario"
                onClick={cerrarFormulario}
              >
                ×
              </button>
            </header>

            <div className="modal-paciente-cuerpo" ref={cuerpoModalRef}>
              {error && (
                <p className="error error-bloque" role="alert">
                  {error}
                </p>
              )}

              <section className="form-seccion" aria-labelledby="seccion-datos-personales">
                <div className="form-seccion-cabecera">
                  <span className="form-seccion-numero" aria-hidden="true">
                    1
                  </span>
                  <div>
                    <h3 id="seccion-datos-personales">Datos personales</h3>
                    <p>Información básica para identificar y contactar al paciente.</p>
                  </div>
                </div>
                <div className="form-grid form-grid-paciente">
                  <label
                    htmlFor="paciente-nombres"
                    className={erroresCampo.nombres ? 'campo-invalido' : undefined}
                  >
                    <span>
                      Nombres <span className="marca-requerido">*</span>
                    </span>
                    <input
                      id="paciente-nombres"
                      value={form.nombres}
                      onChange={(e) => actualizarCampo('nombres', e.target.value)}
                      placeholder="Ej. María Fernanda"
                      autoComplete="given-name"
                      maxLength={100}
                      autoFocus
                      required
                      aria-invalid={Boolean(erroresCampo.nombres)}
                      aria-describedby={
                        erroresCampo.nombres ? 'error-paciente-nombres' : undefined
                      }
                    />
                    {erroresCampo.nombres && (
                      <span className="mensaje-campo" id="error-paciente-nombres">
                        {erroresCampo.nombres}
                      </span>
                    )}
                  </label>

                  <label
                    htmlFor="paciente-apellidos"
                    className={erroresCampo.apellidos ? 'campo-invalido' : undefined}
                  >
                    <span>
                      Apellidos <span className="marca-requerido">*</span>
                    </span>
                    <input
                      id="paciente-apellidos"
                      value={form.apellidos}
                      onChange={(e) => actualizarCampo('apellidos', e.target.value)}
                      placeholder="Ej. Rojas Paredes"
                      autoComplete="family-name"
                      maxLength={100}
                      required
                      aria-invalid={Boolean(erroresCampo.apellidos)}
                      aria-describedby={
                        erroresCampo.apellidos ? 'error-paciente-apellidos' : undefined
                      }
                    />
                    {erroresCampo.apellidos && (
                      <span className="mensaje-campo" id="error-paciente-apellidos">
                        {erroresCampo.apellidos}
                      </span>
                    )}
                  </label>

                  <label
                    htmlFor="paciente-dni"
                    className={erroresCampo.dniCe ? 'campo-invalido' : undefined}
                  >
                    <span>
                      DNI / CE <span className="marca-requerido">*</span>
                    </span>
                    <input
                      id="paciente-dni"
                      type="text"
                      value={form.dniCe}
                      onChange={(e) => actualizarCampo('dniCe', e.target.value)}
                      placeholder="Ej. 45891234"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      minLength={8}
                      maxLength={12}
                      required
                      aria-invalid={Boolean(erroresCampo.dniCe)}
                      aria-describedby={erroresCampo.dniCe ? 'error-paciente-dni' : undefined}
                    />
                    {erroresCampo.dniCe && (
                      <span className="mensaje-campo" id="error-paciente-dni">
                        {erroresCampo.dniCe}
                      </span>
                    )}
                  </label>

                  <label
                    htmlFor="paciente-nacimiento"
                    className={erroresCampo.fechaNacimiento ? 'campo-invalido' : undefined}
                  >
                    Fecha de nacimiento
                    <FechaFormulario
                      id="paciente-nacimiento"
                      value={form.fechaNacimiento ?? ''}
                      onChange={(e) => actualizarCampo('fechaNacimiento', e.target.value || null)}
                      max={hoyLocal()}
                      aria-invalid={Boolean(erroresCampo.fechaNacimiento)}
                      aria-describedby={
                        erroresCampo.fechaNacimiento ? 'error-paciente-nacimiento' : undefined
                      }
                    />
                    {erroresCampo.fechaNacimiento && (
                      <span className="mensaje-campo" id="error-paciente-nacimiento">
                        {erroresCampo.fechaNacimiento}
                      </span>
                    )}
                  </label>

                  <label
                    htmlFor="paciente-telefono"
                    className={erroresCampo.telefono ? 'campo-invalido' : undefined}
                  >
                    <span>
                      Teléfono <span className="marca-requerido">*</span>
                    </span>
                    <input
                      id="paciente-telefono"
                      type="tel"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={form.telefono}
                      onChange={(e) => actualizarCampo('telefono', e.target.value)}
                      placeholder="Ej. 999888777"
                      minLength={9}
                      maxLength={9}
                      required
                      aria-invalid={Boolean(erroresCampo.telefono)}
                      aria-describedby={erroresCampo.telefono ? 'error-paciente-telefono' : undefined}
                    />
                    {erroresCampo.telefono && (
                      <span className="mensaje-campo" id="error-paciente-telefono">
                        {erroresCampo.telefono}
                      </span>
                    )}
                  </label>

                  <label htmlFor="paciente-domicilio">
                    Domicilio
                    <input
                      id="paciente-domicilio"
                      value={form.domicilio ?? ''}
                      onChange={(e) => actualizarCampo('domicilio', e.target.value || null)}
                      placeholder="Opcional"
                      maxLength={200}
                    />
                  </label>

                  <label htmlFor="paciente-ocupacion">
                    Ocupación
                    <input
                      id="paciente-ocupacion"
                      value={form.ocupacion ?? ''}
                      onChange={(e) => actualizarCampo('ocupacion', e.target.value || null)}
                      placeholder="Opcional"
                      maxLength={100}
                    />
                  </label>

                  <label htmlFor="paciente-estado-civil">
                    Estado civil
                    <Selector
                      id="paciente-estado-civil"
                      value={form.estadoCivil ?? ''}
                      onChange={(e) => actualizarCampo('estadoCivil', e.target.value || null)}
                    >
                      <option value="">Sin especificar</option>
                      {ESTADOS_CIVILES.map((ec) => (
                        <option key={ec} value={ec}>
                          {ec}
                        </option>
                      ))}
                    </Selector>
                  </label>

                  <label
                    htmlFor="paciente-email"
                    className={`ancho-completo ${
                      erroresCampo.email ? 'campo-invalido' : ''
                    }`}
                  >
                    <span>
                      Correo electrónico <span className="marca-requerido">*</span>
                    </span>
                    <input
                      id="paciente-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => actualizarCampo('email', e.target.value)}
                      placeholder="paciente@correo.com"
                      autoComplete="email"
                      maxLength={150}
                      required
                      aria-invalid={Boolean(erroresCampo.email)}
                      aria-describedby={erroresCampo.email ? 'error-paciente-email' : undefined}
                    />
                    {erroresCampo.email && (
                      <span className="mensaje-campo" id="error-paciente-email">
                        {erroresCampo.email}
                      </span>
                    )}
                  </label>
                </div>
              </section>

              <section className="form-seccion" aria-labelledby="seccion-datos-clinicos">
                <div className="form-seccion-cabecera">
                  <span className="form-seccion-numero" aria-hidden="true">
                    2
                  </span>
                  <div>
                    <h3 id="seccion-datos-clinicos">Información clínica</h3>
                    <p>Datos relevantes para una atención odontológica segura.</p>
                  </div>
                </div>
                <div className="form-grid form-grid-paciente">
                  <label htmlFor="paciente-alergias" className="ancho-completo">
                    Alergias conocidas
                    <textarea
                      id="paciente-alergias"
                      value={form.alergias ?? ''}
                      onChange={(e) => actualizarCampo('alergias', e.target.value || null)}
                      placeholder="Ej. penicilina, látex, anestesia local..."
                      rows={3}
                    />
                    <span className="texto-ayuda">
                      Déjalo vacío si el paciente no presenta alergias conocidas.
                    </span>
                  </label>
                </div>
              </section>

              <section className="form-seccion" aria-labelledby="seccion-asignacion">
                <div className="form-seccion-cabecera">
                  <span className="form-seccion-numero" aria-hidden="true">
                    3
                  </span>
                  <div>
                    <h3 id="seccion-asignacion">Asignación</h3>
                    <p>Puedes asignar un odontólogo ahora o dejarlo para más adelante.</p>
                  </div>
                </div>
                <div className="form-grid form-grid-paciente">
                  <label htmlFor="paciente-odontologo" className="ancho-completo">
                    Odontólogo responsable
                    <Selector buscable onBuscar={q=>{listarOdontologos(q).then(setOdontologosModal).catch(e=>setError(e.message));}}
                      id="paciente-odontologo"
                      value={form.odontologoAsignadoId ?? ''}
                      onChange={(e) =>
                        actualizarCampo('odontologoAsignadoId', e.target.value || null)
                      }
                    >
                      <option value="">Sin asignar por ahora</option>
                      {odontologosModal.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.nombres} {o.apellidos}
                        </option>
                      ))}
                    </Selector>
                  </label>
                </div>
              </section>
            </div>

            <footer className="modal-paciente-pie">
              <span className="modal-paciente-nota">Los campos con * son obligatorios.</span>
              <div className="modal-acciones">
                <button
                  type="button"
                  className="boton-secundario"
                  onClick={cerrarFormulario}
                  disabled={guardando}
                >
                  Cancelar
                </button>
                <button type="submit" className="boton-primario" disabled={guardando}>
                  {guardando ? 'Guardando...' : editandoId ? 'Guardar cambios' : 'Registrar paciente'}
                </button>
              </div>
            </footer>
          </form>
        </div>
      )}

      {passwordTemporal && (
        <div className="modal-fondo" onClick={() => setPasswordTemporal(null)}>
          <div
            className="modal modal-exito"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-paciente-creado"
            onClick={(evento) => evento.stopPropagation()}
          >
            <span className="modal-exito-icono" aria-hidden="true">
              ✓
            </span>
            <h3 id="titulo-paciente-creado">Paciente registrado</h3>
            <p className="subtitulo">
              Se creó la cuenta de <strong>{nombreCreado}</strong>.
            </p>
            <div className="credencial">
              <span>Contraseña temporal</span>
              <code>{passwordTemporal}</code>
            </div>
            <p className="aviso">
              Compártela con el paciente. Por seguridad, no se volverá a mostrar.
            </p>
            <div className="modal-acciones">
              <button
                type="button"
                className="boton-secundario"
                onClick={() => setPasswordTemporal(null)}
              >
                Cerrar
              </button>
              <button type="button" className="boton-primario" onClick={copiarPassword}>
                {copiado ? '¡Copiado!' : 'Copiar contraseña'}
              </button>
            </div>
            <button type="button" className="boton-enlace" onClick={abrirNuevo}>
              Registrar otro paciente
            </button>
          </div>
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
