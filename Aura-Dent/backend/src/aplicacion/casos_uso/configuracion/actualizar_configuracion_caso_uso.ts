import {
  ActualizarConfiguracionPuerto,
  ValoresConfiguracion
} from '../../../dominio/puertos/entrada/configuracion_puerto';
import { ConfiguracionRepositorioPuerto } from '../../../dominio/puertos/salida/configuracion_repositorio_puerto';
import { ErrorAplicacion } from '../../../compartido/error_aplicacion';

export class ActualizarConfiguracionCasoUso implements ActualizarConfiguracionPuerto {
  constructor(private readonly configuracionRepositorio: ConfiguracionRepositorioPuerto) {}

  async actualizar(valores: ValoresConfiguracion): Promise<ValoresConfiguracion> {
    const limpios: ValoresConfiguracion = {};
    for (const [clave, valor] of Object.entries(valores ?? {})) {
      if (typeof clave === 'string' && clave.trim().length > 0) {
        const claveLimpia = clave.trim();
        let valorLimpio = valor === null || valor === undefined ? '' : String(valor).trim();
        if (claveLimpia === 'ubicacion_mapa' && valorLimpio) {
          const matchIframe = valorLimpio.match(/src=["']([^"']+)["']/i);
          if (matchIframe) {
            valorLimpio = matchIframe[1].trim();
          }
          if (!/^https:\/\//i.test(valorLimpio)) {
            throw new ErrorAplicacion('La URL del mapa debe iniciar con https://', 'DATOS_INVALIDOS');
          }
        }
        if (claveLimpia === 'telefono' && /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]/.test(valorLimpio)) {
          throw new ErrorAplicacion('El teléfono no debe contener letras', 'DATOS_INVALIDOS');
        }
        if (claveLimpia === 'email_contacto' && valorLimpio && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(valorLimpio)) {
          throw new ErrorAplicacion('El email de contacto no es válido', 'DATOS_INVALIDOS');
        }
        if (claveLimpia === 'duracion_cita') {
          const d = Number(valorLimpio);
          if (!Number.isInteger(d) || d < 15 || d > 180) {
            throw new ErrorAplicacion('La duración de cita debe ser un entero entre 15 y 180 minutos', 'DATOS_INVALIDOS');
          }
        }
        if (claveLimpia === 'adelanto_reserva') {
          const a = Number(valorLimpio);
          if (!Number.isFinite(a) || a < 0) {
            throw new ErrorAplicacion('El adelanto de reserva debe ser un número mayor o igual a 0', 'DATOS_INVALIDOS');
          }
        }
        limpios[claveLimpia] = valorLimpio;
      }
    }
    await this.configuracionRepositorio.guardarVarios(limpios);
    return this.configuracionRepositorio.obtenerTodos();
  }
}
