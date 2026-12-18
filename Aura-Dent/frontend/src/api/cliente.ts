const baseUrl = import.meta.env.VITE_API_URL ?? '';

export const CLAVE_TOKEN = 'auradent_token';

export class ErrorHttp extends Error {
  constructor(mensaje: string, public readonly estado: number) { super(mensaje); }
}

export async function peticion<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem(CLAVE_TOKEN);

  let respuesta: Response;
  try {
    respuesta = await fetch(`${baseUrl}${ruta}`, {
      ...opciones,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...opciones.headers
      }
    });
  } catch {
    throw new Error(
      'No se pudo conectar con el servidor. Verifica que el backend esté en ejecución (npm run dev).'
    );
  }

  if (respuesta.status === 204) {
    return null as T;
  }

  const texto = await respuesta.text();
  let datos: unknown = null;
  let jsonInvalido = false;
  if (texto) {
    try {
      datos = JSON.parse(texto);
    } catch {
      datos = null;
      jsonInvalido = true;
    }
  }

  if (!respuesta.ok) {
    const mensaje =
      (datos as { mensaje?: string } | null)?.mensaje ??
      `Error del servidor (${respuesta.status}). Intenta nuevamente.`;
    throw new ErrorHttp(mensaje, respuesta.status);
  }

  if (jsonInvalido) {
    throw new ErrorHttp(
      'El servidor devolvió una respuesta no válida (posible falta de proxy /api o VITE_API_URL incorrecta).',
      respuesta.status
    );
  }

  return datos as T;
}
