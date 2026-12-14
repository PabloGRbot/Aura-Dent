import { FormEvent, useEffect, useState } from 'react';
import { FechaFormulario } from '../componentes/FechaFormulario';
import { Selector } from '../componentes/Selector';
import { actualizarMiPerfil, DatosPerfil } from '../api/autenticacion';
import { useAutenticacion } from '../contexto/ContextoAutenticacion';
import { NOMBRE_ROL } from '../navegacion';
import { ESTADOS_CIVILES, Usuario } from '../tipos';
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
} from '../utilidades/validaciones';

const FORM_VACIO: Omit<DatosPerfil, 'password'> & { password: string } = {
  nombres: '',
  apellidos: '',
  email: '',
  dniCe: '',
  telefono: '',
  domicilio: '',
  ocupacion: '',
  estadoCivil: '',
  fechaNacimiento: null,
  alergias: null,
  password: ''
};

function desdeUsuario(usuario: Usuario) {
  return {
    nombres: usuario.nombres,
    apellidos: usuario.apellidos,
    email: usuario.email,
    dniCe: usuario.dniCe ?? '',
    telefono: usuario.telefono ?? '',
    domicilio: usuario.domicilio ?? '',
    ocupacion: usuario.ocupacion ?? '',
    estadoCivil: usuario.estadoCivil ?? '',
    fechaNacimiento: usuario.fechaNacimiento ? usuario.fechaNacimiento.slice(0, 10) : null,
    alergias: usuario.alergias ?? null,
    password: ''
  };
}

export function MiCuenta() {
  const { usuario, actualizarUsuario } = useAutenticacion();
  const [form, setForm] = useState(FORM_VACIO);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (usuario) {
      setForm(desdeUsuario(usuario));
    }
  }, [usuario]);

  if (!usuario) {
    return null;
  }

  function actualizarCampo(campo: keyof typeof FORM_VACIO, valor: string) {
    let limpio = valor;
    if (campo === 'dniCe' || campo === 'telefono') {
      limpio = soloDigitos(valor);
    } else if (campo === 'nombres' || campo === 'apellidos') {
      limpio = soloLetrasNombre(valor);
    }
    setForm((previo) => ({ ...previo, [campo]: limpio }));
  }

  async function manejarEnvio(evento: FormEvent) {
    evento.preventDefault();
    setError(null);
    setMensaje(null);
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
    const errorDni = validarDniCeSoloNumeros(form.dniCe, usuario?.dniCe);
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
    if (form.password && (form.password.trim().length < 6 || form.password.length > 128)) {
      setError('La nueva contraseña debe tener entre 6 y 128 caracteres válidos.');
      return;
    }
    setGuardando(true);
    try {
      const datos: DatosPerfil = {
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
        password: form.password ? form.password : undefined
      };
      const actualizado = await actualizarMiPerfil(datos);
      actualizarUsuario(actualizado);
      setForm(desdeUsuario(actualizado));
      setMensaje('Cuenta actualizada correctamente.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className="panel space-y-6 animate-aparecer-arriba">
      <header>
        <span className="badge badge-yellow mb-2">Perfil</span>
        <h1 className="font-hedvig text-heading font-bold text-deep-ink">Mi cuenta</h1>
        <p className="subtitulo mt-1">
          Actualiza tus datos personales y de contacto ({NOMBRE_ROL[usuario.rol]}).
        </p>
      </header>

      {mensaje && <p className="exito">{mensaje}</p>}
      {error && <p className="error">{error}</p>}

      <form
        className="modal-form bg-soft-meadow rounded-card p-6 sm:p-8 border border-deep-ink/10"
        onSubmit={manejarEnvio}
      >
        <div className="form-grid">
          <label>
            Nombres *
            <input
              value={form.nombres}
              onChange={(e) => actualizarCampo('nombres', e.target.value)}
              required
            />
          </label>
          <label>
            Apellidos *
            <input
              value={form.apellidos}
              onChange={(e) => actualizarCampo('apellidos', e.target.value)}
              required
            />
          </label>
          <label>
            Email *
            <input
              type="email"
              value={form.email}
              onChange={(e) => actualizarCampo('email', e.target.value)}
              disabled={usuario.email.trim().toLowerCase() === 'admingeneral@auradent.com'}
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
          <label>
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
          <label>
            Alergias
            <input
              value={form.alergias ?? ''}
              onChange={(e) => actualizarCampo('alergias', e.target.value)}
              placeholder="Opcional"
            />
          </label>
          <label className="ancho-completo">
            Nueva contraseña (opcional)
            <input
              type="password"
              value={form.password}
              onChange={(e) => actualizarCampo('password', e.target.value)}
              placeholder="Dejar vacío para no cambiar"
            />
          </label>
        </div>

        <div className="modal-acciones">
          <button type="submit" className="btn-primary" disabled={guardando}>
            {guardando ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </section>
  );
}
