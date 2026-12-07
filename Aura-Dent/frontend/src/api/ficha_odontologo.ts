import { peticion } from './cliente';

export type Denticion = 'PERMANENTE' | 'TEMPORAL';
export type EstadoTratamiento = 'PLANIFICADO' | 'EN_CURSO' | 'COMPLETADO';
export type TipoEstudio = 'RADIOGRAFIA' | 'CONSENTIMIENTO' | 'OTRO';

export interface PacienteFiliacion {
  id: string;
  historiaClinica: string;
  nombres: string;
  apellidos: string;
  email: string;
  dniCe: string;
  fechaNacimiento: string | null;
  alergias: string | null;
  telefono: string | null;
  domicilio: string | null;
  ocupacion: string | null;
  estadoCivil: string | null;
  antecedentes: string | null;
  odontologoAsignadoId: string | null;
}

export interface AtencionClinica {
  id: string;
  pacienteId: string;
  odontologoId: string;
  odontologoNombre: string;
  fechaAtencion: string;
  antecedentes: string | null;
  diagnosticoBucal: string | null;
  pronostico: string | null;
  examenExtraoral: string | null;
  examenIntraoral: string | null;
  laboratorio: string | null;
  observaciones: string | null;
  creadoEn: string;
}

export interface HallazgoOdontograma {
  id: string;
  pacienteId: string;
  odontologoId: string;
  odontologoNombre: string;
  denticion: Denticion;
  pieza: string;
  hallazgo: string;
  creadoEn: string;
}

export interface TratamientoPaciente {
  id: string;
  pacienteId: string;
  odontologoId: string;
  odontologoNombre: string;
  procedimiento: string;
  piezaDental: string | null;
  precio: number;
  descripcionSesiones: string | null;
  estado: EstadoTratamiento;
  creadoEn: string;
}

export interface EstudioDocumento {
  id: string;
  pacienteId: string;
  tratamientoId: string;
  procedimiento: string;
  odontologoId: string;
  odontologoNombre: string;
  tipo: TipoEstudio;
  titulo: string;
  archivoNombre: string;
  archivoMime: string;
  creadoEn: string;
}

export interface EstudioContenido {
  id: string;
  titulo: string;
  archivoNombre: string;
  archivoMime: string;
  archivoContenido: string;
}

export interface FichaClinicaPaciente {
  paciente: PacienteFiliacion;
  atenciones: AtencionClinica[];
  odontograma: HallazgoOdontograma[];
  tratamientos: TratamientoPaciente[];
  estudios: EstudioDocumento[];
}

export interface ResumenOdontologo {
  pacientesAsignados: number;
  citasHoy: number;
  citasConfirmadas: number;
  citasAtendidas: number;
  atencionesRegistradas: number;
  tratamientosActivos: number;
  tratamientosCompletados: number;
  proximasCitas: {
    id: string;
    pacienteId: string;
    pacienteNombre: string;
    pacienteDni: string;
    fecha: string;
    servicio: string | null;
    estado: string;
  }[];
}

export function obtenerResumenOdontologo(): Promise<ResumenOdontologo> {
  return peticion<ResumenOdontologo>('/api/odontologo/resumen');
}

export function obtenerFichaPaciente(pacienteId: string): Promise<FichaClinicaPaciente> {
  return peticion<FichaClinicaPaciente>(`/api/odontologo/pacientes/${pacienteId}/ficha`);
}

export function actualizarFiliacionPaciente(
  pacienteId: string,
  datos: {
    telefono: string;
    domicilio?: string | null;
    ocupacion?: string | null;
    estadoCivil?: string | null;
    fechaNacimiento?: string | null;
    alergias?: string | null;
    antecedentes?: string | null;
  }
): Promise<FichaClinicaPaciente> {
  return peticion<FichaClinicaPaciente>(`/api/odontologo/pacientes/${pacienteId}/filiacion`, {
    method: 'PUT',
    body: JSON.stringify(datos)
  });
}

export function registrarAtencionPaciente(
  pacienteId: string,
  datos: {
    fechaAtencion: string;
    antecedentes?: string | null;
    diagnosticoBucal?: string | null;
    pronostico?: string | null;
    examenExtraoral?: string | null;
    examenIntraoral?: string | null;
    laboratorio?: string | null;
    observaciones?: string | null;
  }
): Promise<{ id: string }> {
  return peticion<{ id: string }>(`/api/odontologo/pacientes/${pacienteId}/atenciones`, {
    method: 'POST',
    body: JSON.stringify(datos)
  });
}

export function agregarHallazgoOdontograma(
  pacienteId: string,
  datos: { denticion: Denticion; pieza: string; hallazgo: string }
): Promise<{ id: string }> {
  return peticion<{ id: string }>(`/api/odontologo/pacientes/${pacienteId}/odontograma`, {
    method: 'POST',
    body: JSON.stringify(datos)
  });
}

export function eliminarHallazgoOdontograma(hallazgoId: string): Promise<void> {
  return peticion<void>(`/api/odontologo/odontograma/${hallazgoId}`, { method: 'DELETE' });
}

export function agregarTratamientoPaciente(
  pacienteId: string,
  datos: {
    procedimiento: string;
    piezaDental?: string | null;
    precio: number;
    descripcionSesiones?: string | null;
  }
): Promise<{ id: string }> {
  return peticion<{ id: string }>(`/api/odontologo/pacientes/${pacienteId}/tratamientos`, {
    method: 'POST',
    body: JSON.stringify(datos)
  });
}

export function actualizarEstadoTratamiento(
  tratamientoId: string,
  estado: EstadoTratamiento
): Promise<void> {
  return peticion<void>(`/api/odontologo/tratamientos/${tratamientoId}`, {
    method: 'PATCH',
    body: JSON.stringify({ estado })
  });
}

export function eliminarTratamientoPaciente(tratamientoId: string): Promise<void> {
  return peticion<void>(`/api/odontologo/tratamientos/${tratamientoId}`, { method: 'DELETE' });
}

export function agregarEstudioPaciente(
  pacienteId: string,
  datos: {
    tratamientoId: string;
    tipo: TipoEstudio;
    titulo: string;
    archivoNombre: string;
    archivoMime: string;
    archivoContenido: string;
  }
): Promise<{ id: string }> {
  return peticion<{ id: string }>(`/api/odontologo/pacientes/${pacienteId}/estudios`, {
    method: 'POST',
    body: JSON.stringify(datos)
  });
}

export function obtenerEstudioContenido(estudioId: string): Promise<EstudioContenido> {
  return peticion<EstudioContenido>(`/api/odontologo/estudios/${estudioId}`);
}

export function eliminarEstudioPaciente(estudioId: string): Promise<void> {
  return peticion<void>(`/api/odontologo/estudios/${estudioId}`, { method: 'DELETE' });
}
