import { NotaClinica } from '../../../dominio/modelos/nota_clinica';
import { ActualizarNotaPuerto } from '../../../dominio/puertos/entrada/gestion_agenda_puerto';
import { NotaRepositorioPuerto } from '../../../dominio/puertos/salida/nota_repositorio_puerto';
import { ErrorAplicacion } from '../../../compartido/error_aplicacion';

export class ActualizarNotaCasoUso implements ActualizarNotaPuerto {
  constructor(private readonly notaRepositorio: NotaRepositorioPuerto) {}

  async actualizar(notaId: string, contenido: string, actorId?: string): Promise<NotaClinica> {
    if (!contenido?.trim() || contenido.trim().length > 2000) {
      throw new ErrorAplicacion(
        'El contenido de la nota es obligatorio (máximo 2000 caracteres)',
        'DATOS_INVALIDOS'
      );
    }
    const existente = await this.notaRepositorio.buscarPorId(notaId);
    if (!existente) {
      throw new ErrorAplicacion('Nota clínica no encontrada', 'NOTA_NO_ENCONTRADA');
    }
    if (actorId && existente.odontologoId !== actorId) {
      throw new ErrorAplicacion('No puedes editar la nota clínica de otro odontólogo', 'NO_AUTORIZADO');
    }
    const actualizada = new NotaClinica(
      existente.id,
      existente.citaId,
      existente.odontologoId,
      contenido.trim(),
      existente.creadoEn
    );
    await this.notaRepositorio.actualizar(actualizada);
    return actualizada;
  }
}
