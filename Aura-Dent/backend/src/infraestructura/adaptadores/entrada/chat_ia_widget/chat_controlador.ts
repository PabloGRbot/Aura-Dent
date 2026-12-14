import { Request, Response, Router } from 'express';
import {
  ConsultarDisponibilidadPuerto,
  ResponderConsultaPuerto
} from '../../../../dominio/puertos/entrada/asistente_ia_puerto';
import { LimitadorIntentos, obtenerIpCliente } from '../../../../compartido/limitador_intentos';

const RESPUESTA_LIMITE_CHAT =
  'Has alcanzado el límite de consultas por minuto. Por favor espera un momento o contáctanos al (01) 555-0123 o por WhatsApp al +51 987 654 321.';

export function crearChatControlador(
  consultarDisponibilidad: ConsultarDisponibilidadPuerto,
  responderConsulta: ResponderConsultaPuerto
): Router {
  const router = Router();
  const limitadorPreguntas = new LimitadorIntentos(10, 60 * 1000, 2 * 60 * 1000);
  const limitadorDisponibilidad = new LimitadorIntentos(20, 60 * 1000, 60 * 1000);

  router.post('/asistente/disponibilidad', async (req: Request, res: Response) => {
    const claveDisp = `disp:${obtenerIpCliente(req)}`;
    if (limitadorDisponibilidad.segundosRestantesBloqueo(claveDisp) > 0 || limitadorDisponibilidad.registrar(claveDisp) > 0) {
      res.status(429).json({ mensaje: 'Demasiadas consultas de disponibilidad. Espera un momento.' });
      return;
    }
    try {
      const { odontologoId, fecha } = req.body ?? {};
      const disponibilidad = await consultarDisponibilidad.consultarDisponibilidad({
        odontologoId,
        fecha: new Date(fecha)
      });
      res.json(disponibilidad);
    } catch (error) {
      res.status(400).json({ mensaje: (error as Error).message });
    }
  });

  router.post('/asistente/pregunta', async (req: Request, res: Response) => {
    const claveChat = `chat:${obtenerIpCliente(req)}`;
    if (limitadorPreguntas.segundosRestantesBloqueo(claveChat) > 0 || limitadorPreguntas.registrar(claveChat) > 0) {
      res.json({ respuesta: RESPUESTA_LIMITE_CHAT });
      return;
    }

    const { mensaje, historial } = req.body ?? {};
    if (typeof mensaje !== 'string' || !mensaje.trim() || mensaje.length > 1_000) {
      res.status(400).json({ mensaje: 'Debes enviar una consulta.' });
      return;
    }

    const historialSeguro = Array.isArray(historial)
      ? historial
          .slice(-12)
          .filter(
            (item): item is { autor: 'usuario' | 'bot'; texto: string } =>
              item &&
              (item.autor === 'usuario' || item.autor === 'bot') &&
              typeof item.texto === 'string' &&
              item.texto.length <= 1_000
          )
      : [];

    try {
      const respuesta = await responderConsulta.responder({
        mensaje,
        historial: historialSeguro
      });
      res.json({ respuesta });
    } catch (error) {
      res.status(502).json({ mensaje: (error as Error).message });
    }
  });

  return router;
}
