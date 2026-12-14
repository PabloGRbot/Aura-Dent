/** Elimina cualquier carácter que no sea dígito (0-9). */
export function soloDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

/** Conserva únicamente letras (con tildes/ñ), espacios, guiones y apóstrofos para nombres propios. */
export function soloLetrasNombre(valor: string): string {
  return valor.replace(/[^\p{L}\s'-]/gu, '');
}

/** Elimina letras del teléfono de configuración conservando dígitos y separadores telefónicos. */
export function sinLetrasTelefonoConfig(valor: string): string {
  return valor.replace(/[^\d\s()+-]/g, '');
}

/** Colapsa espacios consecutivos y recorta extremos. */
export function limpiarTexto(valor: string): string {
  return valor.trim().replace(/\s+/g, ' ');
}

/** Devuelve null si el texto queda vacío tras recortar espacios. */
export function limpiarOpcional(valor: string | null | undefined): string | null {
  if (!valor) return null;
  const limpio = limpiarTexto(valor);
  return limpio || null;
}

const SOLO_DIGITOS = /^\d+$/;
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SOLO_LETRAS_NOMBRE = /^[\p{L}\s'-]+$/u;
const TODOS_IGUALES = /^(\d)\1+$/;

/** Valida nombres o apellidos obligatorios sin números, símbolos ni solo espacios. */
export function validarNombreCampo(valor: string, etiqueta = 'El nombre'): string | null {
  const limpio = limpiarTexto(valor);
  if (!limpio) {
    return `${etiqueta} es obligatorio.`;
  }
  if (limpio.length < 2 || limpio.length > 100) {
    return `${etiqueta} debe tener entre 2 y 100 caracteres.`;
  }
  if (!SOLO_LETRAS_NOMBRE.test(limpio) || (limpio.match(/\p{L}/gu) ?? []).length < 2) {
    return `${etiqueta} solo debe contener letras válidas.`;
  }
  return null;
}

/** Valida que el correo electrónico tenga formato válido. */
export function validarEmailCampo(valor: string): string | null {
  const limpio = valor.trim().toLowerCase();
  if (!limpio) {
    return 'Ingresa el correo electrónico.';
  }
  if (limpio.length > 150 || !FORMATO_EMAIL.test(limpio)) {
    return 'Escribe un correo electrónico válido.';
  }
  return null;
}

/** Valida DNI (8 dígitos) o CE (9-12 dígitos), exigiendo al menos 6 dígitos distintos de cero. */
export function validarDniCeSoloNumeros(valor: string, valorOriginal?: string): string | null {
  const limpio = valor.trim();
  if (!limpio) {
    return 'Ingresa el DNI o carné de extranjería.';
  }
  if (!SOLO_DIGITOS.test(limpio)) {
    return 'El DNI/CE solo debe contener números.';
  }
  if (valorOriginal && limpio === valorOriginal.trim()) {
    return null;
  }
  if (limpio.length < 8 || limpio.length > 12) {
    return 'El DNI/CE debe tener entre 8 y 12 dígitos.';
  }
  if (TODOS_IGUALES.test(limpio) || limpio.replace(/0/g, '').length < 6) {
    return 'Ingresa un DNI/CE válido (al menos 6 dígitos distintos de cero y sin repetir el mismo dígito).';
  }
  return null;
}

/** Valida que el teléfono tenga exactamente 9 dígitos coherentes (formato Perú). */
export function validarTelefonoSoloNumeros(valor: string | null | undefined): string | null {
  const limpio = (valor ?? '').trim();
  if (!limpio) {
    return 'Ingresa el número de teléfono.';
  }
  if (!SOLO_DIGITOS.test(limpio)) {
    return 'El teléfono solo debe contener números.';
  }
  if (limpio.length !== 9) {
    return 'El teléfono debe tener exactamente 9 dígitos.';
  }
  if (TODOS_IGUALES.test(limpio) || limpio.replace(/0/g, '').length < 4) {
    return 'Ingresa un número de teléfono válido.';
  }
  return null;
}

/** Valida una fecha de nacimiento opcional en formato YYYY-MM-DD (>= 1900 y no futura). */
export function validarFechaNacimientoCampo(valor: string | null | undefined): string | null {
  const limpio = (valor ?? '').trim();
  if (!limpio) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(limpio)) {
    return 'Selecciona una fecha de nacimiento válida.';
  }
  const [anio, mes, dia] = limpio.split('-').map(Number);
  const nacimiento = new Date(anio, mes - 1, dia);
  if (
    Number.isNaN(nacimiento.getTime()) ||
    nacimiento.getFullYear() !== anio ||
    nacimiento.getMonth() !== mes - 1 ||
    nacimiento.getDate() !== dia
  ) {
    return 'Selecciona una fecha de nacimiento válida.';
  }
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  if (nacimiento > hoy) {
    return 'La fecha de nacimiento no puede ser futura.';
  }
  if (nacimiento.getFullYear() < 1900) {
    return 'La fecha de nacimiento debe ser posterior a 1900.';
  }
  return null;
}
