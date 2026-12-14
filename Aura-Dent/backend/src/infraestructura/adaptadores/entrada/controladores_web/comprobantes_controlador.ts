import { Request, RequestHandler, Response, Router } from 'express';
import { Comprobante } from '../../../../dominio/modelos/comprobante';
import {
  AnularComprobantePuerto,
  EmitirComprobantePuerto,
  ListarComprobantesPacientePuerto,
  ListarComprobantesPuerto,
  ObtenerComprobantePuerto,
  SolicitudEmitirComprobante
} from '../../../../dominio/puertos/entrada/comprobante_puerto';
import { ErrorAplicacion } from '../../../../compartido/error_aplicacion';
import { autorizar, SolicitudAutenticada } from '../middlewares/autenticacion_middleware';

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function aComprobanteDto(comprobante: Comprobante) {
  return {
    id: comprobante.id,
    pagoId: comprobante.pagoId,
    citaId: comprobante.citaId,
    tipo: comprobante.tipo,
    serie: comprobante.serie,
    correlativo: comprobante.correlativo,
    rucCliente: comprobante.rucCliente,
    razonSocial: comprobante.razonSocial,
    subtotal: comprobante.subtotal,
    igv: comprobante.igv,
    total: comprobante.total,
    moneda: comprobante.moneda,
    estado: comprobante.estado,
    emitidoEn: comprobante.emitidoEn,
    anuladoEn: comprobante.anuladoEn
  };
}

const ESTADOS_ERROR: Record<string, number> = {
  COMPROBANTE_NO_ENCONTRADO: 404,
  PAGO_NO_ENCONTRADO: 404,
  ESTADO_INVALIDO: 400,
  COMPROBANTE_YA_EXISTE: 409,
  DATOS_INVALIDOS: 400
};

function responderError(res: Response, error: unknown): void {
  const codigo = error instanceof ErrorAplicacion ? error.codigo : 'ERROR';
  res.status(ESTADOS_ERROR[codigo] ?? 400).json({ mensaje: (error as Error).message });
}

export function crearComprobantesControlador(
  emitir: EmitirComprobantePuerto,
  listar: ListarComprobantesPuerto,
  listarPorPaciente: ListarComprobantesPacientePuerto,
  obtener: ObtenerComprobantePuerto,
  anular: AnularComprobantePuerto,
  autenticar: RequestHandler
): Router {
  const router = Router();
  router.use(['/comprobantes', '/recepcion/comprobantes'], autenticar);

  router.post(
    '/recepcion/comprobantes',
    autorizar('Recepcion'),
    async (req: Request, res: Response) => {
      try {
        const cuerpo = req.body ?? {};
        if (typeof cuerpo.pagoId !== 'string' || !ES_UUID.test(cuerpo.pagoId)) {
          throw new ErrorAplicacion('Identificador de pago inválido.', 'DATOS_INVALIDOS');
        }
        if (typeof cuerpo.citaId !== 'string' || !ES_UUID.test(cuerpo.citaId)) {
          throw new ErrorAplicacion('Identificador de cita inválido.', 'DATOS_INVALIDOS');
        }
        const solicitud: SolicitudEmitirComprobante = {
          pagoId: cuerpo.pagoId,
          citaId: cuerpo.citaId,
          tipo: cuerpo.tipo,
          serie: cuerpo.serie,
          rucCliente: cuerpo.rucCliente ?? null,
          razonSocial: cuerpo.razonSocial ?? null
        };
        const comprobante = await emitir.emitir(solicitud);
        res.status(201).json(aComprobanteDto(comprobante));
      } catch (error) {
        responderError(res, error);
      }
    }
  );

  router.get(
    '/recepcion/comprobantes',
    autorizar('Recepcion'),
    async (_req: Request, res: Response) => {
      try {
        const comprobantes = await listar.listar();
        res.json(comprobantes.map(aComprobanteDto));
      } catch (error) {
        responderError(res, error);
      }
    }
  );

  router.get(
    '/comprobantes/mis-comprobantes',
    autorizar('Paciente'),
    async (req: Request, res: Response) => {
      try {
        const { usuarioId } = req as SolicitudAutenticada;
        const comprobantes = await listarPorPaciente.listarPorPaciente(usuarioId as string);
        res.json(comprobantes.map(aComprobanteDto));
      } catch (error) {
        responderError(res, error);
      }
    }
  );

  router.get('/comprobantes', autorizar('Administrador'), async (_req: Request, res: Response) => {
    try {
      const comprobantes = await listar.listar();
      res.json(comprobantes.map(aComprobanteDto));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.get(
    '/comprobantes/:id',
    autorizar('Recepcion', 'Administrador'),
    async (req: Request, res: Response) => {
      if (!ES_UUID.test(req.params.id)) {
        res.status(404).json({ mensaje: 'Comprobante no encontrado' });
        return;
      }
      try {
        const comprobante = await obtener.obtener(req.params.id);
        res.json(aComprobanteDto(comprobante!));
      } catch (error) {
        responderError(res, error);
      }
    }
  );

  router.post(
    '/comprobantes/:id/anular',
    autorizar('Recepcion', 'Administrador'),
    async (req: Request, res: Response) => {
      if (!ES_UUID.test(req.params.id)) {
        res.status(404).json({ mensaje: 'Comprobante no encontrado' });
        return;
      }
      try {
        await anular.anular(req.params.id);
        res.status(204).send();
      } catch (error) {
        responderError(res, error);
      }
    }
  );

  return router;
}
