import { NotaRepositorioPuerto } from '../../../dominio/puertos/salida/nota_repositorio_puerto';
import { EliminarNotaPuerto } from '../../../dominio/puertos/entrada/gestion_agenda_puerto';
import { ErrorAplicacion } from '../../../compartido/error_aplicacion';

export class EliminarNotaCasoUso implements EliminarNotaPuerto {
  constructor(private readonly notaRepositorio: NotaRepositorioPuerto) {}

  async eliminar(notaId: string, actorId?: string): Promise<void> {
    const existente = await this.notaRepositorio.buscarPorId(notaId);
    if (!existente) {
      throw new ErrorAplicacion('Nota clínica no encontrada', 'NOTA_NO_ENCONTRADA');
    }
    if (actorId && existente.odontologoId !== actorId) {
      throw new ErrorAplicacion('No puedes eliminar la nota clínica de otro odontólogo', 'NO_AUTORIZADO');
    }
    await this.notaRepositorio.eliminar(notaId);
  }
}
