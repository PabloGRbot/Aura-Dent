import { Request, RequestHandler, Response, Router } from 'express';
import { Usuario } from '../../../../dominio/modelos/usuario';
import { ListarPacientesPorOdontologoPuerto } from '../../../../dominio/puertos/entrada/gestion_usuarios_puerto';
import { ErrorAplicacion } from '../../../../compartido/error_aplicacion';
import { autorizar, SolicitudAutenticada } from '../middlewares/autenticacion_middleware';
import { FichaClinicaPostgres } from '../../salida/base_datos_postgres/ficha_clinica_postgres';

const ESTADOS_ERROR: Record<string, number> = {
  DATOS_INVALIDOS: 400,
  PACIENTE_NO_ENCONTRADO: 404,
  NO_ENCONTRADO: 404
};

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function responderError(res: Response, error: unknown): void {
  const e = error as Error;
  const codigo = e instanceof ErrorAplicacion ? e.codigo : 'ERROR';
  res.status(ESTADOS_ERROR[codigo] ?? 400).json({ mensaje: e.message });
}

function aPacienteDto(usuario: Usuario) {
  return {
    id: usuario.id,
    historiaClinica: `HC-${usuario.id.slice(0, 6).toUpperCase()}`,
    nombres: usuario.nombres,
    apellidos: usuario.apellidos,
    email: usuario.email,
    dniCe: usuario.dniCe,
    fechaNacimiento: usuario.fechaNacimiento,
    alergias: usuario.alergias,
    rol: usuario.rol,
    odontologoAsignadoId: usuario.odontologoAsignadoId,
    telefono: usuario.telefono,
    domicilio: usuario.domicilio,
    ocupacion: usuario.ocupacion,
    estadoCivil: usuario.estadoCivil
  };
}

export function crearOdontologoControlador(
  listarPacientesPorOdontologo: ListarPacientesPorOdontologoPuerto,
  autenticar: RequestHandler,
  fichaClinica?: FichaClinicaPostgres
): Router {
  const router = Router();
  router.use('/odontologo', autenticar, autorizar('Odontologo'));

  router.get('/odontologo/mis-pacientes', async (req: Request, res: Response) => {
    try {
      const { usuarioId } = req as SolicitudAutenticada;
      const pacientes = await listarPacientesPorOdontologo.listarPorOdontologo(usuarioId as string);
      res.json(pacientes.map(aPacienteDto));
    } catch (error) {
      responderError(res, error);
    }
  });

  if (fichaClinica) {
    router.get('/odontologo/resumen', async (req: Request, res: Response) => {
      try {
        const { usuarioId } = req as SolicitudAutenticada;
        res.json(await fichaClinica.obtenerResumenOdontologo(usuarioId as string));
      } catch (error) {
        responderError(res, error);
      }
    });

    router.get('/odontologo/pacientes/:id/ficha', async (req: Request, res: Response) => {
      if (!ES_UUID.test(req.params.id)) {
        res.status(404).json({ mensaje: 'Paciente no encontrado.' });
        return;
      }
      try {
        res.json(await fichaClinica.obtenerFichaPaciente(req.params.id));
      } catch (error) {
        responderError(res, error);
      }
    });

    router.put('/odontologo/pacientes/:id/filiacion', async (req: Request, res: Response) => {
      if (!ES_UUID.test(req.params.id)) {
        res.status(404).json({ mensaje: 'Paciente no encontrado.' });
        return;
      }
      try {
        await fichaClinica.actualizarFiliacion(req.params.id, req.body);
        res.json(await fichaClinica.obtenerFichaPaciente(req.params.id));
      } catch (error) {
        responderError(res, error);
      }
    });

    router.post('/odontologo/pacientes/:id/atenciones', async (req: Request, res: Response) => {
      if (!ES_UUID.test(req.params.id)) {
        res.status(404).json({ mensaje: 'Paciente no encontrado.' });
        return;
      }
      try {
        const { usuarioId } = req as SolicitudAutenticada;
        const id = await fichaClinica.registrarAtencion(req.params.id, usuarioId as string, req.body);
        res.status(201).json({ id });
      } catch (error) {
        responderError(res, error);
      }
    });

    router.post('/odontologo/pacientes/:id/odontograma', async (req: Request, res: Response) => {
      if (!ES_UUID.test(req.params.id)) {
        res.status(404).json({ mensaje: 'Paciente no encontrado.' });
        return;
      }
      try {
        const { usuarioId } = req as SolicitudAutenticada;
        const id = await fichaClinica.agregarHallazgo(req.params.id, usuarioId as string, req.body);
        res.status(201).json({ id });
      } catch (error) {
        responderError(res, error);
      }
    });

    router.delete('/odontologo/odontograma/:hallazgoId', async (req: Request, res: Response) => {
      if (!ES_UUID.test(req.params.hallazgoId)) {
        res.status(404).json({ mensaje: 'Hallazgo no encontrado.' });
        return;
      }
      try {
        await fichaClinica.eliminarHallazgo(req.params.hallazgoId);
        res.status(204).send();
      } catch (error) {
        responderError(res, error);
      }
    });

    router.post('/odontologo/pacientes/:id/tratamientos', async (req: Request, res: Response) => {
      if (!ES_UUID.test(req.params.id)) {
        res.status(404).json({ mensaje: 'Paciente no encontrado.' });
        return;
      }
      try {
        const { usuarioId } = req as SolicitudAutenticada;
        const id = await fichaClinica.agregarTratamiento(req.params.id, usuarioId as string, req.body);
        res.status(201).json({ id });
      } catch (error) {
        responderError(res, error);
      }
    });

    router.patch('/odontologo/tratamientos/:tratamientoId', async (req: Request, res: Response) => {
      if (!ES_UUID.test(req.params.tratamientoId)) {
        res.status(404).json({ mensaje: 'Tratamiento no encontrado.' });
        return;
      }
      try {
        await fichaClinica.actualizarEstadoTratamiento(req.params.tratamientoId, req.body?.estado);
        res.status(204).send();
      } catch (error) {
        responderError(res, error);
      }
    });

    router.delete('/odontologo/tratamientos/:tratamientoId', async (req: Request, res: Response) => {
      if (!ES_UUID.test(req.params.tratamientoId)) {
        res.status(404).json({ mensaje: 'Tratamiento no encontrado.' });
        return;
      }
      try {
        await fichaClinica.eliminarTratamiento(req.params.tratamientoId);
        res.status(204).send();
      } catch (error) {
        responderError(res, error);
      }
    });

    router.post('/odontologo/pacientes/:id/estudios', async (req: Request, res: Response) => {
      if (!ES_UUID.test(req.params.id)) {
        res.status(404).json({ mensaje: 'Paciente no encontrado.' });
        return;
      }
      try {
        const { usuarioId } = req as SolicitudAutenticada;
        const id = await fichaClinica.agregarEstudio(req.params.id, usuarioId as string, req.body);
        res.status(201).json({ id });
      } catch (error) {
        responderError(res, error);
      }
    });

    router.get('/odontologo/estudios/:estudioId', async (req: Request, res: Response) => {
      if (!ES_UUID.test(req.params.estudioId)) {
        res.status(404).json({ mensaje: 'Documento no encontrado.' });
        return;
      }
      try {
        res.json(await fichaClinica.obtenerEstudio(req.params.estudioId));
      } catch (error) {
        responderError(res, error);
      }
    });

    router.delete('/odontologo/estudios/:estudioId', async (req: Request, res: Response) => {
      if (!ES_UUID.test(req.params.estudioId)) {
        res.status(404).json({ mensaje: 'Documento no encontrado.' });
        return;
      }
      try {
        await fichaClinica.eliminarEstudio(req.params.estudioId);
        res.status(204).send();
      } catch (error) {
        responderError(res, error);
      }
    });
  }

  return router;
}
