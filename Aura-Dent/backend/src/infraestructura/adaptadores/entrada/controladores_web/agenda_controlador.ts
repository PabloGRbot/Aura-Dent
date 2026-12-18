import { Request, RequestHandler, Response, Router } from 'express';
import { NotaClinica } from '../../../../dominio/modelos/nota_clinica';
import { accionesCita } from '../../../../dominio/servicios/politica_citas';
import {
  ActualizarNotaPuerto,
  AgregarNotaPuerto,
  AsignarCitaPuerto,
  EliminarNotaPuerto,
  ListarAgendaPuerto,
  ListarNotasCitaPuerto,
  ListarNotasOdontologoPuerto,
  ListarNotasPacientePuerto,
  ListarPacientesConNotasPuerto
} from '../../../../dominio/puertos/entrada/gestion_agenda_puerto';
import { CitaAgendaItem } from '../../../../dominio/puertos/salida/cita_repositorio_puerto';
import { NotaClinicaDetalle } from '../../../../dominio/puertos/salida/nota_repositorio_puerto';
import { ErrorAplicacion } from '../../../../compartido/error_aplicacion';
import { autorizar, SolicitudAutenticada } from '../middlewares/autenticacion_middleware';

function aAgendaDto(item: CitaAgendaItem) {
  return {
    id: item.cita.id,
    pacienteNombre: item.pacienteNombre,
    pacienteDni: item.pacienteDni,
    odontologoId: item.cita.odontologoId,
    fecha: item.cita.fecha,
    duracionMinutos: item.cita.duracionMinutos,
    servicio: item.cita.servicio,
    estado: accionesCita(item.cita).estadoEfectivo,
    acciones:accionesCita(item.cita)
  };
}

function aNotaDto(nota: NotaClinica) {
  return {
    id: nota.id,
    citaId: nota.citaId,
    odontologoId: nota.odontologoId,
    contenido: nota.contenido,
    creadoEn: nota.creadoEn
  };
}

function aNotaDetalleDto(nota: NotaClinicaDetalle) {
  return {
    ...aNotaDto(nota),
    pacienteId: nota.pacienteId,
    pacienteNombre: nota.pacienteNombre,
    pacienteDni: nota.pacienteDni,
    servicio: nota.servicio,
    fechaCita: nota.fechaCita
  };
}

const ESTADOS_ERROR: Record<string, number> = {
  CITA_NO_ENCONTRADA: 404,
  NOTA_NO_ENCONTRADA: 404,
  NO_AUTORIZADO: 403,
  CITA_ASIGNADA: 409,
  ESTADO_INVALIDO: 409,
  DATOS_INVALIDOS: 400
};

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function responderError(res: Response, error: unknown): void {
  const codigo = error instanceof ErrorAplicacion ? error.codigo : 'ERROR';
  res.status(ESTADOS_ERROR[codigo] ?? 400).json({ mensaje: (error as Error).message });
}

export function crearAgendaControlador(
  listarAgenda: ListarAgendaPuerto,
  asignarCita: AsignarCitaPuerto,
  agregarNota: AgregarNotaPuerto,
  actualizarNota: ActualizarNotaPuerto,
  eliminarNota: EliminarNotaPuerto,
  listarNotasCita: ListarNotasCitaPuerto,
  listarNotasOdontologo: ListarNotasOdontologoPuerto,
  listarPacientesConNotas: ListarPacientesConNotasPuerto,
  listarNotasPaciente: ListarNotasPacientePuerto,
  autenticar: RequestHandler
): Router {
  const router = Router();
  router.use('/citas', autenticar, autorizar('Odontologo', 'Recepcion', 'Administrador'));

  router.get('/citas/agenda', async (req: Request, res: Response) => {
    try {
      const { usuarioId, rol } = req as SolicitudAutenticada;
      const odontologoId = rol === 'Odontologo' ? (usuarioId as string) : undefined;
      const agenda = await listarAgenda.listar(odontologoId);
      res.json(agenda.map(aAgendaDto));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.get('/citas/notas', async (req: Request, res: Response) => {
    try {
      const { usuarioId } = req as SolicitudAutenticada;
      const notas = await listarNotasOdontologo.listar(usuarioId as string);
      res.json(notas.map(aNotaDetalleDto));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.get('/citas/notas/pacientes', async (req: Request, res: Response) => {
    try {
      const { usuarioId } = req as SolicitudAutenticada;
      const pacientes = await listarPacientesConNotas.listar(usuarioId as string);
      res.json(
        pacientes.map((paciente) => ({
          pacienteId: paciente.pacienteId,
          pacienteNombre: paciente.pacienteNombre,
          pacienteDni: paciente.pacienteDni,
          totalNotas: paciente.totalNotas,
          ultimaNotaEn: paciente.ultimaNotaEn
        }))
      );
    } catch (error) {
      responderError(res, error);
    }
  });

  router.get('/citas/notas/paciente/:pacienteId', async (req: Request, res: Response) => {
    if (!ES_UUID.test(req.params.pacienteId)) {
      res.status(400).json({ mensaje: 'Identificador de paciente inválido.' });
      return;
    }
    try {
      const { usuarioId } = req as SolicitudAutenticada;
      const notas = await listarNotasPaciente.listar(usuarioId as string, req.params.pacienteId);
      res.json(notas.map(aNotaDetalleDto));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.post('/citas/:id/asignar', autorizar('Odontologo'), async (req: Request, res: Response) => {
    if (!ES_UUID.test(req.params.id)) {
      res.status(400).json({ mensaje: 'Identificador de cita inválido.' });
      return;
    }
    try {
      const { usuarioId } = req as SolicitudAutenticada;
      const cita = await asignarCita.asignar(usuarioId as string, req.params.id);
      res.json({
        id: cita.id,
        odontologoId: cita.odontologoId,
        estado: cita.estado
      });
    } catch (error) {
      responderError(res, error);
    }
  });

  router.get('/citas/:id/notas', async (req: Request, res: Response) => {
    if (!ES_UUID.test(req.params.id)) {
      res.status(400).json({ mensaje: 'Identificador de cita inválido.' });
      return;
    }
    try {
      const notas = await listarNotasCita.listar(req.params.id);
      res.json(notas.map(aNotaDto));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.post('/citas/:id/notas', autorizar('Odontologo'), async (req: Request, res: Response) => {
    if (!ES_UUID.test(req.params.id)) {
      res.status(400).json({ mensaje: 'Identificador de cita inválido.' });
      return;
    }
    try {
      const { usuarioId } = req as SolicitudAutenticada;
      const nota = await agregarNota.agregar(usuarioId as string, req.params.id, req.body?.contenido);
      res.status(201).json(aNotaDto(nota));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.put('/citas/notas/:id', autorizar('Odontologo'), async (req: Request, res: Response) => {
    if (!ES_UUID.test(req.params.id)) {
      res.status(400).json({ mensaje: 'Identificador de nota inválido.' });
      return;
    }
    try {
      const { usuarioId } = req as SolicitudAutenticada;
      const nota = await actualizarNota.actualizar(req.params.id, req.body?.contenido, usuarioId);
      res.json(aNotaDto(nota));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.delete('/citas/notas/:id', autorizar('Odontologo'), async (req: Request, res: Response) => {
    if (!ES_UUID.test(req.params.id)) {
      res.status(400).json({ mensaje: 'Identificador de nota inválido.' });
      return;
    }
    try {
      const { usuarioId } = req as SolicitudAutenticada;
      await eliminarNota.eliminar(req.params.id, usuarioId);
      res.status(204).send();
    } catch (error) {
      responderError(res, error);
    }
  });

  return router;
}
