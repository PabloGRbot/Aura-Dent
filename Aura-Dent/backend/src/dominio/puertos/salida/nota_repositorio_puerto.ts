import { NotaClinica } from '../../modelos/nota_clinica';

export interface NotaClinicaDetalle extends NotaClinica {
  pacienteId: string;
  pacienteNombre: string;
  pacienteDni: string;
  servicio: string | null;
  fechaCita: Date;
}

export interface PacienteConNotas {
  pacienteId: string;
  pacienteNombre: string;
  pacienteDni: string;
  totalNotas: number;
  ultimaNotaEn: Date;
}

export interface NotaRepositorioPuerto {
  guardar(nota: NotaClinica): Promise<void>;
  buscarPorId(id: string): Promise<NotaClinica | null>;
  actualizar(nota: NotaClinica): Promise<void>;
  eliminar(id: string): Promise<void>;
  listarPorCita(citaId: string): Promise<NotaClinica[]>;
  listarPorOdontologo(odontologoId: string): Promise<NotaClinicaDetalle[]>;
  listarPacientesConNotas(odontologoId: string): Promise<PacienteConNotas[]>;
  listarPorPaciente(odontologoId: string, pacienteId: string): Promise<NotaClinicaDetalle[]>;
}
