export type Rol = 'Paciente' | 'Recepcion' | 'Odontologo' | 'Administrador';

export const ESTADOS_CIVILES = [
  'Soltero/a',
  'Casado/a',
  'Conviviente',
  'Divorciado/a',
  'Viudo/a'
] as const;

export interface Usuario {
  id: string;
  nombres: string;
  apellidos: string;
  email: string;
  dniCe?: string;
  fechaNacimiento?: string | null;
  alergias?: string | null;
  telefono?: string | null;
  domicilio?: string | null;
  ocupacion?: string | null;
  estadoCivil?: string | null;
  rol: Rol;
}

export interface SesionAutenticacion {
  token: string;
  usuario: Usuario;
}

export interface ReservaTemporal {
  reservaId: string;
  expiraEn: string;
  monto: number;
}

export type EstadoCita =
  | 'TEMPORAL'
  | 'PENDIENTE_PAGO'
  | 'CONFIRMADA'
  | 'CANCELADA'
  | 'VENCIDA'
  | 'NO_ASISTIO'
  | 'ATENDIDA';

export interface Cita {
  id: string;
  pacienteId: string;
  odontologoId: string | null;
  fecha: string;
  duracionMinutos: number;
  servicio: string | null;
  estado: EstadoCita;
  pagoId: string | null;
  expiraEn: string | null;
  pago: Pago | null;
  fechaOriginal?: string|null;
  primerPagoEn?: string|null;
  acciones?: {puedePagar:boolean;puedeCancelar:boolean;puedeReprogramar:boolean;puedeSolicitarDevolucion:boolean;limiteEdicion:string|null;limiteEdicionSiPagaAhora?:string|null;limiteDevolucion48:string;finGracia:string|null;soloGracia:boolean;motivoEdicion:string|null;motivoDevolucion:string};
}

export interface CitaAgenda {
  acciones?:Cita['acciones'];
  id: string;
  pacienteNombre: string;
  pacienteDni: string;
  odontologoId: string | null;
  fecha: string;
  duracionMinutos: number;
  servicio: string | null;
  estado: EstadoCita;
}

export interface NotaClinica {
  id: string;
  citaId: string;
  odontologoId: string;
  contenido: string;
  creadoEn: string;
}

export interface NotaClinicaDetalle extends NotaClinica {
  pacienteId: string;
  pacienteNombre: string;
  pacienteDni: string;
  servicio: string | null;
  fechaCita: string;
}

export interface PacienteConNotas {
  pacienteId: string;
  pacienteNombre: string;
  pacienteDni: string;
  totalNotas: number;
  ultimaNotaEn: string;
}

export type EstadoPago = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO' | 'ANULADO';
export type MetodoPago = 'EFECTIVO' | 'TARJETA' | 'YAPE' | 'PLIN' | 'QR';
export type TipoPago = 'ADELANTO' | 'SALDO' | 'UNICO';

export interface Pago {
  id: string;
  citaId: string;
  monto: number;
  estado: EstadoPago;
  moneda: string;
  metodo: MetodoPago;
  tipo: TipoPago;
  referenciaQr: string | null;
  pagadoEn: string | null;
}

export interface PagoDetalle extends Pago {
  pacienteNombre: string;
  pacienteDni: string;
  servicio: string | null;
  fechaCita: string;
  estadoCita: EstadoCita;
}

export type TipoComprobante = 'BOLETA' | 'FACTURA';
export type EstadoComprobante = 'EMITIDO' | 'ANULADO';

export interface Comprobante {
  id: string;
  pagoId: string;
  citaId: string;
  tipo: TipoComprobante;
  serie: string;
  correlativo: number;
  rucCliente: string | null;
  razonSocial: string | null;
  subtotal: number;
  igv: number;
  total: number;
  moneda: string;
  estado: EstadoComprobante;
  emitidoEn: string;
  anuladoEn: string | null;
}
