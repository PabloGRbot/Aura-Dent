import { FormEvent, useState } from 'react';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { registrar } from '../api/autenticacion';
import { FechaFormulario } from '../componentes/FechaFormulario';
import { LogoAuraDent } from '../componentes/LogoAuraDent';
import { ModalTerminos } from '../componentes/ModalTerminos';
import { PoliticaCitas } from '../componentes/PoliticaCitas';
import { BlobDecorativo } from '../componentes/ui/BlobDecorativo';
import { useAutenticacion } from '../contexto/ContextoAutenticacion';
import { RUTA_INICIO_POR_ROL, RUTA_RESERVA_PACIENTE } from '../navegacion';
import { ESTADOS_CIVILES } from '../tipos';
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

interface FormularioRegistro {
  nombres: string;
  apellidos: string;
  email: string;
  password: string;
  confirmar: string;
  dniCe: string;
  telefono: string;
  domicilio: string;
  ocupacion: string;
  estadoCivil: string;
  fechaNacimiento: string;
  alergias: string;
}

const FORMULARIO_VACIO: FormularioRegistro = {
  nombres: '',
  apellidos: '',
  email: '',
  password: '',
  confirmar: '',
  dniCe: '',
  telefono: '',
  domicilio: '',
  ocupacion: '',
  estadoCivil: '',
  fechaNacimiento: '',
  alergias: ''
};

export function Registro() {
  const { usuario, iniciarSesion } = useAutenticacion();
  const navegar = useNavigate();
  const [form, setForm] = useState<FormularioRegistro>(FORMULARIO_VACIO);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [aceptaTerminos, setAceptaTerminos] = useState(false);
  const [verTerminos, setVerTerminos] = useState(false);
  const [versionPolitica, setVersionPolitica] = useState('');

  function actualizarCampo(campo: keyof FormularioRegistro, valor: string) {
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
    const errorDni = validarDniCeSoloNumeros(form.dniCe);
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

    if (form.password.trim().length < 6 || form.password.length > 128) {
      setError('La contraseña debe tener entre 6 y 128 caracteres válidos');
      return;
    }
    if (form.password !== form.confirmar) {
      setError('Las contraseñas no coinciden');
      return;
    }
    if (!aceptaTerminos) {
      setError('Debes aceptar los Términos y Condiciones');
      return;
    }

    setEnviando(true);
    try {
      const sesion = await registrar({
        nombres: limpiarTexto(form.nombres),
        apellidos: limpiarTexto(form.apellidos),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        dniCe: form.dniCe.trim(),
        telefono: form.telefono.trim(),
        domicilio: limpiarOpcional(form.domicilio),
        ocupacion: limpiarOpcional(form.ocupacion),
        estadoCivil: limpiarOpcional(form.estadoCivil),
        fechaNacimiento: form.fechaNacimiento || null,
        alergias: limpiarOpcional(form.alergias),
        aceptaTerminos: true,
        versionPolitica
      });
      iniciarSesion(sesion.token, sesion.usuario);
      navegar(RUTA_RESERVA_PACIENTE, { replace: true });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  if (usuario) {
    return <Navigate to={RUTA_INICIO_POR_ROL[usuario.rol]} replace />;
  }

  return (
    <main className="relative min-h-screen bg-canvas flex items-center justify-center p-6 overflow-hidden">
      <BlobDecorativo />

      <form
        className="relative z-10 w-full max-w-2xl bg-soft-meadow rounded-card p-8 sm:p-10 animate-aparecer-arriba"
        onSubmit={manejarEnvio}
      >
        <div className="flex items-center justify-center gap-2.5 mb-2">
          <LogoAuraDent />
          <h1 className="font-hedvig text-heading font-bold text-deep-ink">Aura-Dent</h1>
        </div>
        <p className="font-inter text-body-sm text-slate-text text-center mb-8">
          Crea tu cuenta de paciente
        </p>

        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="input-label">Nombres</label>
              <input
                className="input-pill"
                value={form.nombres}
                onChange={(e) => actualizarCampo('nombres', e.target.value)}
                required
              />
            </div>
            <div>
              <label className="input-label">Apellidos</label>
              <input
                className="input-pill"
                value={form.apellidos}
                onChange={(e) => actualizarCampo('apellidos', e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="input-label">Correo electrónico</label>
            <input
              type="email"
              className="input-pill"
              value={form.email}
              onChange={(e) => actualizarCampo('email', e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="input-label">DNI / CE *</label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                minLength={8}
                maxLength={12}
                className="input-pill"
                value={form.dniCe}
                onChange={(e) => actualizarCampo('dniCe', e.target.value)}
                placeholder="Ej. 45891234"
                required
              />
            </div>
            <div>
              <label className="input-label">Teléfono *</label>
              <input
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                minLength={9}
                maxLength={9}
                className="input-pill"
                value={form.telefono}
                onChange={(e) => actualizarCampo('telefono', e.target.value)}
                placeholder="Ej. 999888777"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="input-label">Fecha de nacimiento (opcional)</label>
              <FechaFormulario
                value={form.fechaNacimiento}
                onChange={(e) => actualizarCampo('fechaNacimiento', e.target.value)}
              />
            </div>
            <div>
              <label className="input-label">Domicilio (opcional)</label>
              <input
                className="input-pill"
                value={form.domicilio}
                onChange={(e) => actualizarCampo('domicilio', e.target.value)}
                placeholder="Ej. Lima"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="input-label">Ocupación (opcional)</label>
              <input
                className="input-pill"
                value={form.ocupacion}
                onChange={(e) => actualizarCampo('ocupacion', e.target.value)}
                placeholder="Opcional"
              />
            </div>
            <div>
              <label className="input-label">Estado civil (opcional)</label>
              <select
                className="input-pill"
                value={form.estadoCivil}
                onChange={(e) => actualizarCampo('estadoCivil', e.target.value)}
              >
                <option value="">Sin especificar</option>
                {ESTADOS_CIVILES.map((ec) => (
                  <option key={ec} value={ec}>
                    {ec}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="input-label">Alergias (opcional)</label>
            <input
              className="input-pill"
              value={form.alergias}
              onChange={(e) => actualizarCampo('alergias', e.target.value)}
              placeholder="Ej. penicilina, látex..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="input-label">Contraseña</label>
              <input
                type="password"
                className="input-pill"
                value={form.password}
                onChange={(e) => actualizarCampo('password', e.target.value)}
                required
              />
            </div>
            <div>
              <label className="input-label">Repetir contraseña</label>
              <input
                type="password"
                className="input-pill"
                value={form.confirmar}
                onChange={(e) => actualizarCampo('confirmar', e.target.value)}
                required
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-inter text-body-sm text-deep-ink">
            <input
              id="acepta-terminos"
              type="checkbox"
              checked={aceptaTerminos}
              onChange={(e) => setAceptaTerminos(e.target.checked)}
              className="w-4 h-4 accent-brand-ink dark:accent-hi-yellow"
            />
            <label htmlFor="acepta-terminos">He leído y acepto los</label>
            <button
              type="button"
              className="font-semibold underline text-deep-ink hover:text-dental-teal"
              onClick={() => setVerTerminos(true)}
            >
              Términos y Condiciones
            </button>
          </div>

          <PoliticaCitas onCargada={setVersionPolitica} />

          {error && (
            <p className="bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-200 dark:border dark:border-red-500/35 font-inter text-body-sm rounded-card-sm px-4 py-3">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={enviando || !versionPolitica}
            className="btn-primary w-full justify-center disabled:opacity-60"
          >
            <UserPlus size={18} />
            <span>{enviando ? 'Creando cuenta...' : 'Registrarme'}</span>
          </button>
        </div>

        <div className="mt-6 pt-6 border-t border-deep-ink/10 flex flex-col items-center gap-3 font-inter text-body-sm">
          <Link className="text-deep-ink font-medium hover:underline" to="/login">
            ¿Ya tienes cuenta? Inicia sesión
          </Link>
          <Link className="inline-flex items-center gap-1.5 text-slate-text hover:text-deep-ink" to="/">
            <ArrowLeft size={15} />
            <span>Volver al inicio</span>
          </Link>
        </div>
      </form>

      <ModalTerminos
        abierto={verTerminos}
        onCerrar={() => setVerTerminos(false)}
        onAceptar={() => {
          setAceptaTerminos(true);
          setVerTerminos(false);
        }}
      />
    </main>
  );
}
