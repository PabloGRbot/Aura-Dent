import { CitaAgenda, NotaClinica, NotaClinicaDetalle, PacienteConNotas } from '../tipos';
import { peticion } from './cliente';

export function obtenerAgenda(pagina = 1, q = '', limite = 10): Promise<CitaAgenda[]> {
  return peticion<CitaAgenda[]>(
    `/api/citas/agenda?pagina=${pagina}&limite=${limite}&q=${encodeURIComponent(q)}`
  );
}

export function asignarCita(citaId: string): Promise<void> {
  return peticion<void>(`/api/citas/${citaId}/asignar`, { method: 'POST' });
}

export function obtenerNotasCita(citaId: string): Promise<NotaClinica[]> {
  return peticion<NotaClinica[]>(`/api/citas/${citaId}/notas`);
}

export function crearNota(citaId: string, contenido: string): Promise<NotaClinica> {
  return peticion<NotaClinica>(`/api/citas/${citaId}/notas`, {
    method: 'POST',
    body: JSON.stringify({ contenido })
  });
}

export function obtenerMisNotas(
  pagina = 1,
  q = '',
  limite = 10
): Promise<NotaClinicaDetalle[]> {
  return peticion<NotaClinicaDetalle[]>(
    `/api/citas/notas?pagina=${pagina}&limite=${limite}&q=${encodeURIComponent(q)}`
  );
}

export function obtenerPacientesConNotas(
  pagina = 1,
  q = '',
  limite = 10
): Promise<PacienteConNotas[]> {
  return peticion<PacienteConNotas[]>(
    `/api/citas/notas/pacientes?pagina=${pagina}&limite=${limite}&q=${encodeURIComponent(q)}`
  );
}

export function obtenerNotasPaciente(pacienteId: string): Promise<NotaClinicaDetalle[]> {
  return peticion<NotaClinicaDetalle[]>(`/api/citas/notas/paciente/${pacienteId}`);
}

export function eliminarNota(notaId: string): Promise<void> {
  return peticion<void>(`/api/citas/notas/${notaId}`, { method: 'DELETE' });
}

export function actualizarNota(notaId: string, contenido: string): Promise<void> {
  return peticion<void>(`/api/citas/notas/${notaId}`, {
    method: 'PUT',
    body: JSON.stringify({ contenido })
  });
}
