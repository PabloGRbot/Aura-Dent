import { ListarPacientesConNotasPuerto } from '../../../dominio/puertos/entrada/gestion_agenda_puerto';
import {
  NotaRepositorioPuerto,
  PacienteConNotas
} from '../../../dominio/puertos/salida/nota_repositorio_puerto';

export class ListarPacientesConNotasCasoUso implements ListarPacientesConNotasPuerto {
  constructor(private readonly notaRepositorio: NotaRepositorioPuerto) {}

  listar(odontologoId: string): Promise<PacienteConNotas[]> {
    return this.notaRepositorio.listarPacientesConNotas(odontologoId);
  }
}
