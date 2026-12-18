import { ListarNotasPacientePuerto } from '../../../dominio/puertos/entrada/gestion_agenda_puerto';
import {
  NotaClinicaDetalle,
  NotaRepositorioPuerto
} from '../../../dominio/puertos/salida/nota_repositorio_puerto';

export class ListarNotasPacienteCasoUso implements ListarNotasPacientePuerto {
  constructor(private readonly notaRepositorio: NotaRepositorioPuerto) {}

  listar(odontologoId: string, pacienteId: string): Promise<NotaClinicaDetalle[]> {
    return this.notaRepositorio.listarPorPaciente(odontologoId, pacienteId);
  }
}
