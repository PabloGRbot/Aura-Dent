import express from 'express';
import { AddressInfo } from 'net';
import { Server } from 'http';
import { ActualizarNotaCasoUso } from '../../src/aplicacion/casos_uso/agenda/actualizar_nota_caso_uso';
import { EliminarNotaCasoUso } from '../../src/aplicacion/casos_uso/agenda/eliminar_nota_caso_uso';
import { ActualizarConfiguracionCasoUso } from '../../src/aplicacion/casos_uso/configuracion/actualizar_configuracion_caso_uso';
import { NotaClinica } from '../../src/dominio/modelos/nota_clinica';
import { NotaRepositorioPuerto } from '../../src/dominio/puertos/salida/nota_repositorio_puerto';
import { ConfiguracionRepositorioPuerto } from '../../src/dominio/puertos/salida/configuracion_repositorio_puerto';
import { crearPagosControlador } from '../../src/infraestructura/adaptadores/entrada/controladores_web/pagos_controlador';
import { crearAgendaControlador } from '../../src/infraestructura/adaptadores/entrada/controladores_web/agenda_controlador';
import { TokenJwt } from '../../src/infraestructura/adaptadores/salida/seguridad/token_jwt';
import { crearAutenticador } from '../../src/infraestructura/adaptadores/entrada/middlewares/autenticacion_middleware';

describe('Seguridad de notas clínicas, configuración y UUIDs', () => {
  const notaExistente = new NotaClinica(
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    'Diagnóstico inicial',
    new Date()
  );

  const repoNotas: NotaRepositorioPuerto = {
    guardar: async () => {},
    buscarPorId: async (id) => (id === notaExistente.id ? notaExistente : null),
    actualizar: async () => {},
    eliminar: async () => {},
    listarPorCita: async () => [],
    listarPorOdontologo: async () => []
  };

  it('impide que otro odontólogo edite o elimine una nota clínica ajena (IDOR)', async () => {
    const actualizar = new ActualizarNotaCasoUso(repoNotas);
    const eliminar = new EliminarNotaCasoUso(repoNotas);

    await expect(
      actualizar.actualizar(notaExistente.id, 'Cambio malicioso', 'otro-odontologo')
    ).rejects.toThrow('No puedes editar la nota clínica de otro odontólogo');

    await expect(eliminar.eliminar(notaExistente.id, 'otro-odontologo')).rejects.toThrow(
      'No puedes eliminar la nota clínica de otro odontólogo'
    );

    await expect(
      actualizar.actualizar(notaExistente.id, 'Nota actualizada', notaExistente.odontologoId)
    ).resolves.toMatchObject({ contenido: 'Nota actualizada' });
  });

  it('valida email, duración y adelanto al guardar configuración', async () => {
    const repoConfig: ConfiguracionRepositorioPuerto = {
      obtenerTodos: async () => ({}),
      guardarVarios: async () => {}
    };
    const casoUso = new ActualizarConfiguracionCasoUso(repoConfig);

    await expect(casoUso.actualizar({ email_contacto: 'no-es-correo' })).rejects.toThrow(
      'El email de contacto no es válido'
    );
    await expect(casoUso.actualizar({ duracion_cita: '5' })).rejects.toThrow(
      'La duración de cita debe ser un entero entre 15 y 180 minutos'
    );
    await expect(casoUso.actualizar({ adelanto_reserva: '-10' })).rejects.toThrow(
      'El adelanto de reserva debe ser un monto'
    ).catch(async () => {
      await expect(casoUso.actualizar({ adelanto_reserva: '-10' })).rejects.toThrow(
        'El adelanto de reserva debe ser un número mayor o igual a 0'
      );
    });
  });

  it('rechaza UUIDs y parámetros inválidos en /pagos/qr y /citas/notas', async () => {
    const tokens = new TokenJwt('secreto-pruebas', '1h');
    const tokenPaciente = tokens.generar({
      sub: '40000000-0000-4000-8000-000000000001',
      rol: 'Paciente'
    });
    const tokenRecepcion = tokens.generar({
      sub: '50000000-0000-4000-8000-000000000001',
      rol: 'Recepcion'
    });

    const app = express();
    app.use(express.json());
    const auth = crearAutenticador(tokens);
    const validarQr = { validarPagoQr: jest.fn() };
    app.use('/api', crearPagosControlador(validarQr, auth));
    app.use(
      '/api',
      crearAgendaControlador(
        { listar: jest.fn() },
        { asignar: jest.fn() },
        { agregar: jest.fn() },
        { actualizar: jest.fn() },
        { eliminar: jest.fn() },
        { listar: jest.fn() },
        { listar: jest.fn() },
        auth
      )
    );

    const server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;

    try {
      const pagoInvalido = await fetch(`${base}/pagos/qr`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenPaciente}` },
        body: JSON.stringify({ citaId: 'no-es-uuid', referenciaQr: 'CIP123' })
      });
      expect(pagoInvalido.status).toBe(400);
      expect(validarQr.validarPagoQr).not.toHaveBeenCalled();

      const notaRecepcion = await fetch(`${base}/citas/notas/${notaExistente.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenRecepcion}` }
      });
      expect(notaRecepcion.status).toBe(403);
    } finally {
      await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
    }
  });
});
