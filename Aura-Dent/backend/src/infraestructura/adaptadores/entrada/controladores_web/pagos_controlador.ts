import { Request, RequestHandler, Response, Router } from 'express';
import { autorizar } from '../middlewares/autenticacion_middleware';
import { ValidarPagoQrPuerto } from '../../../../dominio/puertos/entrada/pago_puerto';

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function crearPagosControlador(validarPagoQr: ValidarPagoQrPuerto,autenticar:RequestHandler): Router {
  const router = Router();

  router.post('/pagos/qr',autenticar,autorizar('Paciente'), async (req: Request, res: Response) => {
    const citaId = typeof req.body?.citaId === 'string' ? req.body.citaId : '';
    const referencia = typeof req.body?.referenciaQr === 'string' ? req.body.referenciaQr.trim() : '';
    if (!ES_UUID.test(citaId)) {
      res.status(400).json({ mensaje: 'Identificador de cita inválido.' });
      return;
    }
    if (!referencia || referencia.length > 120) {
      res.status(400).json({ mensaje: 'La referencia de pago es obligatoria (máximo 120 caracteres).' });
      return;
    }
    try {
      const pago = await validarPagoQr.validarPagoQr(citaId, referencia);
      res.json(pago);
    } catch (error) {
      res.status(400).json({ mensaje: (error as Error).message });
    }
  });

  return router;
}
