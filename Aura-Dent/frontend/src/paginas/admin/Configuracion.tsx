import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Configuracion, guardarConfiguracion, obtenerConfiguracion } from '../../api/configuracion';
import { sinLetrasTelefonoConfig, validarEmailCampo } from '../../utilidades/validaciones';

interface CampoConfig {
  clave: string;
  etiqueta: string;
  tipo: 'text' | 'number';
}

const CAMPOS_UBICACION: CampoConfig[] = [
  { clave: 'direccion', etiqueta: 'Dirección del establecimiento', tipo: 'text' },
  {
    clave: 'ubicacion_mapa',
    etiqueta: 'URL de Google Maps (enlace "Compartir" o código de incrustación)',
    tipo: 'text'
  }
];

const CAMPOS_GENERALES: CampoConfig[] = [
  { clave: 'nombre_establecimiento', etiqueta: 'Nombre del establecimiento', tipo: 'text' },
  { clave: 'telefono', etiqueta: 'Teléfono', tipo: 'text' },
  { clave: 'email_contacto', etiqueta: 'Email de contacto', tipo: 'text' },
  { clave: 'duracion_cita', etiqueta: 'Duración de cita (minutos)', tipo: 'number' },
  { clave: 'adelanto_reserva', etiqueta: 'Adelanto de reserva (S/)', tipo: 'number' },
  { clave: 'moneda', etiqueta: 'Moneda', tipo: 'text' }
];

export function ConfiguracionAdmin() {
  const [valores, setValores] = useState<Configuracion>({});
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setValores(await obtenerConfiguracion());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  function actualizar(clave: string, valor: string) {
    const limpio = clave === 'telefono' ? sinLetrasTelefonoConfig(valor) : valor;
    setValores((previo) => ({ ...previo, [clave]: limpio }));
  }

  async function manejarEnvio(evento: FormEvent) {
    evento.preventDefault();
    setError(null);
    setMensaje(null);

    if (valores.email_contacto?.trim()) {
      const errorEmail = validarEmailCampo(valores.email_contacto);
      if (errorEmail) {
        setError(errorEmail);
        return;
      }
    }
    if (valores.duracion_cita !== undefined && valores.duracion_cita !== '') {
      const dur = Number(valores.duracion_cita);
      if (!Number.isInteger(dur) || dur < 15 || dur > 180) {
        setError('La duración de cita debe ser un número entero entre 15 y 180 minutos.');
        return;
      }
    }
    if (valores.adelanto_reserva !== undefined && valores.adelanto_reserva !== '') {
      const adelanto = Number(valores.adelanto_reserva);
      if (!Number.isFinite(adelanto) || adelanto < 0) {
        setError('El adelanto de reserva debe ser un monto válido mayor o igual a 0.');
        return;
      }
    }

    setGuardando(true);
    try {
      setValores(await guardarConfiguracion(valores));
      setMensaje('Configuración guardada correctamente.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <section className="panel">
        <h1>Configuración</h1>
        <p className="subtitulo">Cargando...</p>
      </section>
    );
  }

  return (
    <section className="panel">
      <h1>Configuración</h1>
      <p className="subtitulo">Ajusta los datos del establecimiento y los parámetros de reserva.</p>

      {mensaje && <p className="exito">{mensaje}</p>}
      {error && <p className="error">{error}</p>}

      <form className="form-config" onSubmit={manejarEnvio}>
        <fieldset>
          <legend>Ubicación del establecimiento</legend>
          <div className="form-grid">
            {CAMPOS_UBICACION.map((campo) => (
              <label key={campo.clave}>
                {campo.etiqueta}
                <input
                  type={campo.tipo}
                  value={valores[campo.clave] ?? ''}
                  onChange={(e) => actualizar(campo.clave, e.target.value)}
                />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Datos y parámetros de reserva</legend>
          <div className="form-grid">
            {CAMPOS_GENERALES.map((campo) => (
              <label key={campo.clave}>
                {campo.etiqueta}
                <input
                  type={campo.clave === 'telefono' ? 'tel' : campo.tipo}
                  inputMode={campo.clave === 'telefono' ? 'tel' : undefined}
                  min={campo.tipo === 'number' ? 0 : undefined}
                  value={valores[campo.clave] ?? ''}
                  onChange={(e) => actualizar(campo.clave, e.target.value)}
                />
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="btn-primary w-fit" disabled={guardando}>
          {guardando ? 'Guardando...' : 'Guardar configuración'}
        </button>
      </form>
    </section>
  );
}
