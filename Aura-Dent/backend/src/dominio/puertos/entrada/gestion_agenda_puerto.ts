import { CitaMedica } from '../../modelos/cita_medica';
import { NotaClinica } from '../../modelos/nota_clinica';
import { CitaAgendaItem } from '../salida/cita_repositorio_puerto';
import { NotaClinicaDetalle, PacienteConNotas } from '../salida/nota_repositorio_puerto';

export interface ListarAgendaPuerto {
  listar(odontologoId?: string): Promise<CitaAgendaItem[]>;
}

export interface AsignarCitaPuerto {
  asignar(odontologoId: string, citaId: string): Promise<CitaMedica>;
}

export interface AgregarNotaPuerto {
  agregar(odontologoId: string, citaId: string, contenido: string): Promise<NotaClinica>;
}

export interface ActualizarNotaPuerto {
  actualizar(notaId: string, contenido: string, actorId?: string): Promise<NotaClinica>;
}

export interface EliminarNotaPuerto {
  eliminar(notaId: string, actorId?: string): Promise<void>;
}

export interface ListarNotasCitaPuerto {
  listar(citaId: string): Promise<NotaClinica[]>;
}

export interface ListarNotasOdontologoPuerto {
  listar(odontologoId: string): Promise<NotaClinicaDetalle[]>;
}

export interface ListarPacientesConNotasPuerto {
  listar(odontologoId: string): Promise<PacienteConNotas[]>;
}

export interface ListarNotasPacientePuerto {
  listar(odontologoId: string, pacienteId: string): Promise<NotaClinicaDetalle[]>;
}
