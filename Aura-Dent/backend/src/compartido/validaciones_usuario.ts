import { ErrorAplicacion } from './error_aplicacion';

const SOLO_DIGITOS = /^\d+$/;
const SOLO_LETRAS_NOMBRE = /^[\p{L}\s'-]+$/u;
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TODOS_IGUALES = /^(\d)\1+$/;

export const EMAIL_ADMIN_PRINCIPAL = 'admingeneral@auradent.com';

export function esAdminPrincipal(email: string | null | undefined): boolean {
  return typeof email === 'string' && email.trim().toLowerCase() === EMAIL_ADMIN_PRINCIPAL;
}

const LONGITUD_MIN_DNI_CE = 8;
const LONGITUD_MAX_DNI_CE = 12;
const MIN_DIGITOS_NO_CERO_DNI = 6;

const LONGITUD_MIN_TELEFONO = 9;
const LONGITUD_MAX_TELEFONO = 9;
const MIN_DIGITOS_NO_CERO_TELEFONO = 4;

/** Colapsa espacios repetidos y recorta extremos. */
export function limpiarTexto(valor: string): string {
  return valor.trim().replace(/\s+/g, ' ');
}

/** Valida nombres o apellidos obligatorios sin números ni símbolos extraños. */
export function validarNombrePersona(valor: unknown, campo = 'El nombre'): string {
  const limpio = typeof valor === 'string' ? limpiarTexto(valor) : '';
  if (!limpio) {
    throw new ErrorAplicacion(`${campo} es obligatorio`, 'DATOS_INVALIDOS');
  }
  if (limpio.length < 2 || limpio.length > 100) {
    throw new ErrorAplicacion(
      `${campo} debe tener entre 2 y 100 caracteres`,
      'DATOS_INVALIDOS'
    );
  }
  if (!SOLO_LETRAS_NOMBRE.test(limpio) || (limpio.match(/\p{L}/gu) ?? []).length < 2) {
    throw new ErrorAplicacion(`${campo} solo debe contener letras válidas`, 'DATOS_INVALIDOS');
  }
  return limpio;
}

/** Valida formato y longitud de correo electrónico. */
export function validarEmail(valor: unknown): string {
  const limpio = typeof valor === 'string' ? valor.trim().toLowerCase() : '';
  if (!limpio) {
    throw new ErrorAplicacion('El email es obligatorio', 'DATOS_INVALIDOS');
  }
  if (limpio.length > 150 || !FORMATO_EMAIL.test(limpio)) {
    throw new ErrorAplicacion('El email no tiene un formato válido', 'DATOS_INVALIDOS');
  }
  return limpio;
}

/** Valida DNI (8 dígitos) o Carné de Extranjería (9-12 dígitos), evitando valores falsos como 00000001. */
export function validarDniCe(valor: unknown): string {
  const limpio = typeof valor === 'string' ? valor.trim() : '';
  if (!limpio) {
    throw new ErrorAplicacion('El DNI/CE es obligatorio', 'DATOS_INVALIDOS');
  }
  if (!SOLO_DIGITOS.test(limpio)) {
    throw new ErrorAplicacion('El DNI/CE solo debe contener números', 'DATOS_INVALIDOS');
  }
  if (limpio.length < LONGITUD_MIN_DNI_CE || limpio.length > LONGITUD_MAX_DNI_CE) {
    throw new ErrorAplicacion(
      `El DNI/CE debe tener entre ${LONGITUD_MIN_DNI_CE} y ${LONGITUD_MAX_DNI_CE} dígitos`,
      'DATOS_INVALIDOS'
    );
  }
  if (TODOS_IGUALES.test(limpio) || limpio.replace(/0/g, '').length < MIN_DIGITOS_NO_CERO_DNI) {
    throw new ErrorAplicacion(
      'El DNI/CE no es válido (debe contener al menos 6 dígitos distintos de cero y no repetir el mismo dígito)',
      'DATOS_INVALIDOS'
    );
  }
  return limpio;
}

/** Valida que el teléfono tenga entre 7 y 15 dígitos coherentes. */
export function validarTelefono(valor: unknown): string {
  const limpio = typeof valor === 'string' ? valor.trim() : '';
  if (!limpio) {
    throw new ErrorAplicacion('El teléfono es obligatorio', 'DATOS_INVALIDOS');
  }
  if (!SOLO_DIGITOS.test(limpio)) {
    throw new ErrorAplicacion('El teléfono solo debe contener números', 'DATOS_INVALIDOS');
  }
  if (limpio.length !== LONGITUD_MIN_TELEFONO) {
    throw new ErrorAplicacion(
      `El teléfono debe tener exactamente ${LONGITUD_MAX_TELEFONO} dígitos`,
      'DATOS_INVALIDOS'
    );
  }
  if (TODOS_IGUALES.test(limpio) || limpio.replace(/0/g, '').length < MIN_DIGITOS_NO_CERO_TELEFONO) {
    throw new ErrorAplicacion('Ingresa un número de teléfono válido', 'DATOS_INVALIDOS');
  }
  return limpio;
}

/** Valida que una fecha de nacimiento opcional sea válida, >= 1900 y no futura. */
export function validarFechaNacimiento(valor: unknown): Date | null {
  if (valor === null || valor === undefined || valor === '') {
    return null;
  }
  let fecha: Date;
  if (valor instanceof Date) {
    fecha = valor;
  } else if (typeof valor === 'string') {
    const limpio = valor.trim();
    if (!limpio) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(limpio)) {
      const [anio, mes, dia] = limpio.split('-').map(Number);
      fecha = new Date(anio, mes - 1, dia);
      if (
        fecha.getFullYear() !== anio ||
        fecha.getMonth() !== mes - 1 ||
        fecha.getDate() !== dia
      ) {
        throw new ErrorAplicacion('La fecha de nacimiento no es válida', 'DATOS_INVALIDOS');
      }
    } else {
      fecha = new Date(limpio);
    }
  } else {
    throw new ErrorAplicacion('La fecha de nacimiento no es válida', 'DATOS_INVALIDOS');
  }

  if (Number.isNaN(fecha.getTime())) {
    throw new ErrorAplicacion('La fecha de nacimiento no es válida', 'DATOS_INVALIDOS');
  }
  const hoy = new Date();
  hoy.setHours(23, 59, 59, 999);
  if (fecha > hoy) {
    throw new ErrorAplicacion('La fecha de nacimiento no puede ser futura', 'DATOS_INVALIDOS');
  }
  if (fecha.getFullYear() < 1900) {
    throw new ErrorAplicacion('La fecha de nacimiento no es coherente', 'DATOS_INVALIDOS');
  }
  return fecha;
}

/** Normaliza textos opcionales convirtiendo espacios en blanco en null y validando longitud máxima. */
export function limpiarTextoOpcional(
  valor: unknown,
  maxLongitud: number,
  campo: string
): string | null {
  if (valor === null || valor === undefined) {
    return null;
  }
  if (typeof valor !== 'string') {
    throw new ErrorAplicacion(`${campo} debe ser texto válido`, 'DATOS_INVALIDOS');
  }
  const limpio = limpiarTexto(valor);
  if (!limpio) {
    return null;
  }
  if (limpio.length > maxLongitud) {
    throw new ErrorAplicacion(
      `${campo} no puede exceder ${maxLongitud} caracteres`,
      'DATOS_INVALIDOS'
    );
  }
  return limpio;
}
