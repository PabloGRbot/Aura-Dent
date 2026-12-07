import { Request } from 'express';

interface RegistroIntento {
  conteo: number;
  inicioVentana: number;
  bloqueadoHasta: number;
}

/**
 * Controla intentos reiterados por clave (IP, email, etc.) usando ventana deslizante y bloqueo temporal.
 */
export class LimitadorIntentos {
  private readonly registros = new Map<string, RegistroIntento>();

  constructor(
    private readonly maxIntentos: number,
    private readonly ventanaMs: number,
    private readonly bloqueoMs: number
  ) {}

  /** Devuelve los segundos restantes de bloqueo si la clave está bloqueada, o 0 si puede continuar. */
  segundosRestantesBloqueo(clave: string, ahora = Date.now()): number {
    const registro = this.registros.get(clave);
    if (!registro) return 0;

    if (registro.bloqueadoHasta > ahora) {
      return Math.ceil((registro.bloqueadoHasta - ahora) / 1000);
    }

    if (ahora - registro.inicioVentana > this.ventanaMs) {
      this.registros.delete(clave);
    }
    return 0;
  }

  /** Registra un intento (o fallo) y activa el bloqueo si supera maxIntentos en la ventana. */
  registrar(clave: string, ahora = Date.now()): number {
    this.limpiarExpirados(ahora);
    const actual = this.registros.get(clave);

    if (!actual || ahora - actual.inicioVentana > this.ventanaMs) {
      const nuevo: RegistroIntento = {
        conteo: 1,
        inicioVentana: ahora,
        bloqueadoHasta: this.maxIntentos <= 1 ? ahora + this.bloqueoMs : 0
      };
      this.registros.set(clave, nuevo);
      return nuevo.bloqueadoHasta > ahora ? Math.ceil(this.bloqueoMs / 1000) : 0;
    }

    actual.conteo += 1;
    if (actual.conteo >= this.maxIntentos) {
      actual.bloqueadoHasta = ahora + this.bloqueoMs;
      return Math.ceil(this.bloqueoMs / 1000);
    }
    return 0;
  }

  /** Limpia el historial de una clave tras un acceso exitoso. */
  reiniciar(clave: string): void {
    this.registros.delete(clave);
  }

  private limpiarExpirados(ahora: number): void {
    if (this.registros.size < 500) return;
    for (const [k, v] of this.registros) {
      if (v.bloqueadoHasta <= ahora && ahora - v.inicioVentana > this.ventanaMs) {
        this.registros.delete(k);
      }
    }
  }
}

/** Obtiene la IP real del cliente considerando túneles/proxies como Cloudflare. */
export function obtenerIpCliente(req: Request): string {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) {
    return cfIp.trim();
  }
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'desconocida';
}
