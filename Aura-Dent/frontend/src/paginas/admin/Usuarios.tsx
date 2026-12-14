import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Selector } from '../../componentes/Selector';
import { combinarSinDuplicados, LIMITE_LISTADO, VerMas } from '../../componentes/VerMas';
import { FechaFormulario } from '../../componentes/FechaFormulario';
import { useConfirmacion } from '../../componentes/Confirmacion';
import {
  actualizarUsuario,
  crearUsuario,
  DatosUsuario,
  eliminarUsuario,
  listarUsuarios
} from '../../api/usuarios';
import { NOMBRE_ROL } from '../../navegacion';
import { ESTADOS_CIVILES, Rol, Usuario } from '../../tipos';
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

const ROLES: Rol[] = ['Paciente', 'Odontologo', 'Recepcion', 'Administrador'];
const EMAIL_ADMIN_PRINCIPAL = 'admingeneral@auradent.com';

function esAdminPrincipal(email: string): boolean {
  return email.trim().toLowerCase() === EMAIL_ADMIN_PRINCIPAL;
}

const FORM_VACIO: DatosUsuario = {
  nombres: '',
  apellidos: '',
  email: '',
  password: '',
  dniCe: '',
  telefono: '',
  domicilio: null,
  ocupacion: null,
  estadoCivil: null,
  fechaNacimiento: null,
  alergias: null,
  rol: 'Paciente'
};

export function UsuariosAdmin() {
  const [pagina, setPagina] = useState(1);
  const [busqueda, setBusqueda] = useState('');
  const [hayMas, setHayMas] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const confirmar = useConfirmacion();
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [form, setForm] = useState<DatosUsuario | null>(null);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [editandoAdminPrincipal, setEditandoAdminPrincipal] = useState(false);
  const [dniOriginal, setDniOriginal] = useState<string | undefined>(undefined);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    if (pagina > 1) setCargandoMas(true);
    try {
      const resultado = await listarUsuarios(pagina, busqueda, LIMITE_LISTADO);
      setUsuarios((prev) => (pagina === 1 ? resultado : combinarSinDuplicados(prev, resultado)));
      setHayMas(resultado.length === LIMITE_LISTADO);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
      setCargandoMas(false);
    }
  }, [pagina, busqueda]);

  const recargar = () => {
    if (pagina !== 1) setPagina(1);
    else void cargar();
  };

  useEffect(() => {
    cargar();
  }, [cargar]);

  function abrirNuevo() {
    setEditandoId(null);
    setEditandoAdminPrincipal(false);
    setDniOriginal(undefined);
    setForm({ ...FORM_VACIO });
    setError(null);
  }

  function abrirEditar(usuario: Usuario) {
    setEditandoId(usuario.id);
    setEditandoAdminPrincipal(esAdminPrincipal(usuario.email));
    setDniOriginal(usuario.dniCe ?? undefined);
    setForm({
      nombres: usuario.nombres,
      apellidos: usuario.apellidos,
      email: usuario.email,
      password: '',
      dniCe: usuario.dniCe ?? '',
      telefono: usuario.telefono ?? '',
      domicilio: usuario.domicilio ?? null,
      ocupacion: usuario.ocupacion ?? null,
      estadoCivil: usuario.estadoCivil ?? null,
      fechaNacimiento: usuario.fechaNacimiento ? usuario.fechaNacimiento.slice(0, 10) : null,
      alergias: usuario.alergias ?? null,
      rol: usuario.rol
    });
    setError(null);
  }

  function actualizarCampo(campo: keyof DatosUsuario, valor: string) {
    let limpio = valor;
    if (campo === 'dniCe' || campo === 'telefono') {
      limpio = soloDigitos(valor);
    } else if (campo === 'nombres' || campo === 'apellidos') {
      limpio = soloLetrasNombre(valor);
    }
    setForm((previo) => (previo ? { ...previo, [campo]: limpio } : previo));
  }

  async function manejarEnvio(evento: FormEvent) {
    evento.preventDefault();
    if (!form) {
      return;
    }
    const errorNombres = validarNombreCampo(form.nombres, 'El nombre');
    if (errorNombres) {
      setError(errorNombres);
      return;
    }
    const errorApellidos = validarNombreCampo(form.apellidos, 'Los apellidos');
    if (errorApellidos) {
      setError(errorApellidos);
      return;
    }
    const errorEmail = validarEmailCampo(form.email);
    if (errorEmail) {
      setError(errorEmail);
      return;
    }
    const errorDni = validarDniCeSoloNumeros(form.dniCe, editandoId ? dniOriginal : undefined);
    if (errorDni) {
      setError(errorDni);
      return;
    }
    const errorTel = validarTelefonoSoloNumeros(form.telefono);
    if (errorTel) {
      setError(errorTel);
      return;
    }
    const errorFecha = validarFechaNacimientoCampo(form.fechaNacimiento);
    if (errorFecha) {
      setError(errorFecha);
      return;
    }
    if ((!editandoId || form.password) && ((form.password?.trim().length ?? 0) < 6 || (form.password?.length ?? 0) > 128)) {
      setError('La contraseña debe tener entre 6 y 128 caracteres válidos.');
      return;
    }
    setGuardando(true);
    setError(null);
    setMensaje(null);
    try {
      const datos: DatosUsuario = {
        ...form,
        nombres: limpiarTexto(form.nombres),
        apellidos: limpiarTexto(form.apellidos),
        email: form.email.trim().toLowerCase(),
        dniCe: form.dniCe.trim(),
        telefono: form.telefono.trim(),
        domicilio: limpiarOpcional(form.domicilio),
        ocupacion: limpiarOpcional(form.ocupacion),
        estadoCivil: limpiarOpcional(form.estadoCivil),
        password: form.password ? form.password : undefined,
        fechaNacimiento: form.fechaNacimiento || null,
        alergias: limpiarOpcional(form.alergias)
      };
      if (editandoId) {
        await actualizarUsuario(editandoId, datos);
        setMensaje('Usuario actualizado correctamente.');
      } else {
        await crearUsuario(datos);
        setMensaje('Usuario creado correctamente.');
      }
      setForm(null);
      setEditandoId(null);
      recargar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  async function borrar(usuario: Usuario) {
    confirmar({ titulo: 'Desactivar usuario', descripcion: 'Se desactivará el acceso de ' + usuario.nombres + ' ' + usuario.apellidos + '. Sus citas y registros se conservarán.', accion: 'Desactivar usuario' }, async () => {
      setError(null);
      setMensaje(null);
      try {
        await eliminarUsuario(usuario.id);
        setMensaje('Usuario desactivado. Su historial se conserva.');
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
          <h1>Usuarios</h1>
          <p className="subtitulo">Crea, edita y desactiva las cuentas del personal y pacientes.</p>
        </div>
        <button type="button" className="boton-primario" onClick={abrirNuevo}>
          Nuevo usuario
        </button>
      </div>

      {mensaje && <p className="exito">{mensaje}</p>}
      {error && !form && <p className="error">{error}</p>}

      <label className="campo-busqueda mb-4">
        Buscar usuario
        <input
          type="search"
          value={busqueda}
          onChange={(e) => {
            setPagina(1);
            setBusqueda(e.target.value);
          }}
          placeholder="Nombre, email, DNI/CE o teléfono..."
        />
      </label>

      {cargando ? (
        <p className="subtitulo">Cargando usuarios...</p>
      ) : usuarios.length === 0 ? (
        <p className="subtitulo">
          {busqueda.trim()
            ? 'No hay usuarios que coincidan con la búsqueda.'
            : 'No hay usuarios registrados.'}
        </p>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Email</th>
                <th>DNI/CE</th>
                <th>Teléfono</th>
                <th>Domicilio</th>
                <th>Rol</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((usuario) => (
                <tr key={usuario.id}>
                  <td>
                    {usuario.nombres} {usuario.apellidos}
                  </td>
                  <td>{usuario.email}</td>
                  <td>{usuario.dniCe ?? '—'}</td>
                  <td>{usuario.telefono ?? 'Sin registrar'}</td>
                  <td>{usuario.domicilio ?? '—'}</td>
                  <td>
                    <span className="badge-rol">{NOMBRE_ROL[usuario.rol]}</span>
                  </td>
                  <td>
                    <div className="tabla-acciones">
                      <button type="button" className="boton-secundario" onClick={() => abrirEditar(usuario)}>
                        Editar
                      </button>
                      {esAdminPrincipal(usuario.email) ? (
                        <span className="badge-rol">Principal</span>
                      ) : (
                        <button type="button" className="boton-peligro" onClick={() => borrar(usuario)}>
                          Desactivar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <div className="modal-fondo" onClick={() => { if (!guardando) { setForm(null); setError(null); } }}>
          <form
            className="modal modal-form"
            onClick={(evento) => evento.stopPropagation()}
            onSubmit={manejarEnvio}
          >
            <h3>{editandoId ? 'Editar usuario' : 'Nuevo usuario'}</h3>

            {error && <p className="error">{error}</p>}

            <div className="form-grid">
              <label>
                Nombres
                <input
                  value={form.nombres}
                  onChange={(e) => actualizarCampo('nombres', e.target.value)}
                  required
                />
              </label>
              <label>
                Apellidos
                <input
                  value={form.apellidos}
                  onChange={(e) => actualizarCampo('apellidos', e.target.value)}
                  required
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => actualizarCampo('email', e.target.value)}
                  disabled={editandoAdminPrincipal}
                  required
                />
              </label>
              <label>
                DNI/CE *
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  minLength={8}
                  maxLength={12}
                  value={form.dniCe}
                  onChange={(e) => actualizarCampo('dniCe', e.target.value)}
                  placeholder="Ej. 45891234"
                  required
                />
              </label>
              <label>
                Teléfono *
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  minLength={9}
                  maxLength={9}
                  value={form.telefono}
                  onChange={(e) => actualizarCampo('telefono', e.target.value)}
                  placeholder="Ej. 999888777"
                  required
                />
              </label>
              <label>
                Rol
                <Selector
                  value={form.rol}
                  disabled={editandoAdminPrincipal}
                  onChange={(e) => actualizarCampo('rol', e.target.value)}
                >
                  {ROLES.map((rol) => (
                    <option key={rol} value={rol}>
                      {NOMBRE_ROL[rol]}
                    </option>
                  ))}
                </Selector>
              </label>
              <label>
                Fecha de nacimiento
                <FechaFormulario
                  value={form.fechaNacimiento ?? ''}
                  onChange={(e) => actualizarCampo('fechaNacimiento', e.target.value)}
                />
              </label>
              <label>
                Domicilio
                <input
                  value={form.domicilio ?? ''}
                  onChange={(e) => actualizarCampo('domicilio', e.target.value)}
                  placeholder="Opcional"
                />
              </label>
              <label>
                Ocupación
                <input
                  value={form.ocupacion ?? ''}
                  onChange={(e) => actualizarCampo('ocupacion', e.target.value)}
                  placeholder="Opcional"
                />
              </label>
              <label className="ancho-completo">
                Estado civil
                <Selector
                  value={form.estadoCivil ?? ''}
                  onChange={(e) => actualizarCampo('estadoCivil', e.target.value)}
                >
                  <option value="">Sin especificar</option>
                  {ESTADOS_CIVILES.map((ec) => (
                    <option key={ec} value={ec}>
                      {ec}
                    </option>
                  ))}
                </Selector>
              </label>
              <label className="ancho-completo">
                Alergias
                <input
                  value={form.alergias ?? ''}
                  onChange={(e) => actualizarCampo('alergias', e.target.value)}
                  placeholder="Opcional"
                />
              </label>
              <label className="ancho-completo">
                {editandoId ? 'Nueva contraseña (opcional)' : 'Contraseña'}
                <input
                  type="password"
                  value={form.password ?? ''}
                  onChange={(e) => actualizarCampo('password', e.target.value)}
                  placeholder={editandoId ? 'Dejar vacío para no cambiar' : 'Mínimo 6 caracteres'}
                  required={!editandoId}
                />
              </label>
            </div>

            <div className="modal-acciones">
              <button type="button" className="boton-secundario" disabled={guardando} onClick={() => { setForm(null); setError(null); }}>
                Cancelar
              </button>
              <button type="submit" className="boton-primario" disabled={guardando}>
                {guardando ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      )}
      <VerMas
        hayMas={hayMas}
        cargando={cargandoMas}
        cantidadMostrada={usuarios.length}
        onVerMas={() => setPagina((p) => p + 1)}
      />
    </section>
  );
}
