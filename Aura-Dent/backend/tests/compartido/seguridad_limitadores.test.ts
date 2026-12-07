import express from 'express';
import { AddressInfo } from 'net';
import { Server } from 'http';
import { LimitadorIntentos } from '../../src/compartido/limitador_intentos';
import { crearAutenticacionControlador } from '../../src/infraestructura/adaptadores/entrada/controladores_web/autenticacion_controlador';
import {
  RESPUESTA_SIN_CUOTA_IA,
  ResponderConsultaCasoUso
} from '../../src/aplicacion/casos_uso/asistente_ia/responder_consulta_caso_uso';
import { ErrorAplicacion } from '../../src/compartido/error_aplicacion';

describe('LimitadorIntentos y seguridad', () => {
  it('bloquea tras alcanzar el máximo de intentos y se libera al reiniciar', () => {
    const limitador = new LimitadorIntentos(3, 60_000, 120_000);
    const t0 = 1_000_000;

    expect(limitador.segundosRestantesBloqueo('k', t0)).toBe(0);
    expect(limitador.registrar('k', t0)).toBe(0);
    expect(limitador.registrar('k', t0 + 1000)).toBe(0);
    expect(limitador.registrar('k', t0 + 2000)).toBe(120);
    expect(limitador.segundosRestantesBloqueo('k', t0 + 3000)).toBeGreaterThan(0);

    limitador.reiniciar('k');
    expect(limitador.segundosRestantesBloqueo('k', t0 + 4000)).toBe(0);
  });

  it('devuelve 429 en /api/autenticacion/login tras 5 intentos fallidos', async () => {
    const login = {
      login: jest.fn(async () => {
        throw new ErrorAplicacion('Credenciales inválidas', 'CREDENCIALES_INVALIDAS');
      })
    };
    const app = express();
    app.use(express.json());
    app.use(
      '/api',
      crearAutenticacionControlador(
        login,
        { obtenerPerfil: jest.fn() },
        { crear: jest.fn() },
        { actualizar: jest.fn() },
        (_req, _res, next) => next()
      )
    );
    const server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/autenticacion/login`;

    try {
      for (let i = 0; i < 4; i++) {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'prueba@auradent.com', password: 'mal' })
        });
        expect(res.status).toBe(401);
      }
      const res5 = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'prueba@auradent.com', password: 'mal' })
      });
      expect(res5.status).toBe(429);

      const res6 = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'prueba@auradent.com', password: 'mal' })
      });
      expect(res6.status).toBe(429);
      expect(login.login).toHaveBeenCalledTimes(5);
    } finally {
      await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
    }
  });

  it('devuelve frase amigable cuando Gemini agota cuota o falla', async () => {
    const casoUso = new ResponderConsultaCasoUso({
      generarRespuesta: async () => {
        throw new Error('Quota exceeded');
      }
    });

    await expect(
      casoUso.responder({ mensaje: '¿Cuál es el horario?', historial: [] })
    ).resolves.toBe(RESPUESTA_SIN_CUOTA_IA);
  });
});
