import express from 'express';
import { AddressInfo } from 'net';
import { Server } from 'http';
import { ActualizarNotaCasoUso } from '../../src/aplicacion/casos_uso/agenda/actualizar_nota_caso_uso';
import { AgregarNotaCasoUso } from '../../src/aplicacion/casos_uso/agenda/agregar_nota_caso_uso';
import { EliminarNotaCasoUso } from '../../src/aplicacion/casos_uso/agenda/eliminar_nota_caso_uso';
import { ActualizarConfiguracionCasoUso } from '../../src/aplicacion/casos_uso/configuracion/actualizar_configuracion_caso_uso';
import { EmitirComprobanteCasoUso } from '../../src/aplicacion/casos_uso/comprobantes/emitir_comprobante_caso_uso';
import { Pago } from '../../src/dominio/modelos/pago';
import { NotaClinica } from '../../src/dominio/modelos/nota_clinica';
import { NotaRepositorioPuerto } from '../../src/dominio/puertos/salida/nota_repositorio_puerto';
import { ConfiguracionRepositorioPuerto } from '../../src/dominio/puertos/salida/configuracion_repositorio_puerto';
import { crearPagosControlador } from '../../src/infraestructura/adaptadores/entrada/controladores_web/pagos_controlador';
import { crearAgendaControlador } from '../../src/infraestructura/adaptadores/entrada/controladores_web/agenda_controlador';
import { crearRecepcionControlador } from '../../src/infraestructura/adaptadores/entrada/controladores_web/recepcion_controlador';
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
    listarPorOdontologo: async () => [],
    listarPacientesConNotas: async () => [],
    listarPorPaciente: async () => []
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

      const historialInvalido = await fetch(`${base}/citas/notas/paciente/no-es-uuid`, {
        headers: { Authorization: `Bearer ${tokenRecepcion}` }
      });
      expect(historialInvalido.status).toBe(400);
    } finally {
      await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
    }
  });

  it('impide que recepción modifique o desactive cuentas que no son de pacientes', async () => {
    const tokens = new TokenJwt('secreto-pruebas', '1h');
    const tokenRecepcion = tokens.generar({
      sub: '50000000-0000-4000-8000-000000000001',
      rol: 'Recepcion'
    });
    const adminId = '60000000-0000-4000-8000-000000000001';
    const actualizar = { actualizar: jest.fn() };
    const eliminar = { eliminar: jest.fn() };
    const app = express();
    app.use(express.json());
    app.use(
      '/api',
      crearRecepcionControlador(
        { listarPorRol: jest.fn() },
        { listar: jest.fn() },
        { crear: jest.fn() },
        actualizar,
        eliminar,
        { crearCita: jest.fn() },
        { listar: jest.fn() },
        { listar: jest.fn() },
        { confirmar: jest.fn() },
        { rechazar: jest.fn() },
        { registrar: jest.fn() },
        crearAutenticador(tokens),
        {
          obtenerPerfil: async (id) => ({
            id,
            nombres: 'Ana',
            apellidos: 'Admin',
            email: 'admin@auradent.com',
            passwordHash: 'x',
            dniCe: '12345678',
            fechaNacimiento: null,
            alergias: null,
            rol: 'Administrador',
            odontologoAsignadoId: null
          })
        }
      )
    );

    const server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
    try {
      const resPut = await fetch(`${base}/recepcion/pacientes/${adminId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenRecepcion}` },
        body: JSON.stringify({ nombres: 'Otro', apellidos: 'Nombre', email: 'a@b.com', dniCe: '12345678', telefono: '999888777' })
      });
      expect(resPut.status).toBe(404);
      expect(actualizar.actualizar).not.toHaveBeenCalled();

      const resDel = await fetch(`${base}/recepcion/pacientes/${adminId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenRecepcion}` }
      });
      expect(resDel.status).toBe(404);
      expect(eliminar.eliminar).not.toHaveBeenCalled();
    } finally {
      await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
    }
  });

  it('normaliza iframe de mapa, valida límite de notas, comprobantes, rechazo de pagos y citas en recepción', async () => {
    let guardadoConfig: Record<string, string> = {};
    const configCasoUso = new ActualizarConfiguracionCasoUso({
      obtenerTodos: async () => guardadoConfig,
      guardarVarios: async (v) => {
        guardadoConfig = v;
      }
    });
    const resConfig = await configCasoUso.actualizar({
      ubicacion_mapa: '<iframe src="https://www.google.com/maps/embed?pb=123"></iframe>'
    });
    expect(resConfig.ubicacion_mapa).toBe('https://www.google.com/maps/embed?pb=123');
    await expect(
      configCasoUso.actualizar({ ubicacion_mapa: 'javascript:alert(1)' })
    ).rejects.toThrow('https://');

    const agregarNota = new AgregarNotaCasoUso(
      {
        buscarPorId: jest.fn(),
        listarPorPaciente: jest.fn(),
        listarParaAgenda: jest.fn(),
        listarTodas: jest.fn(),
        buscarPorOdontologoYFecha: jest.fn(),
        existeConflicto: jest.fn(),
        guardar: jest.fn(),
        actualizar: jest.fn(),
        eliminarPendientesVencidas: jest.fn()
      },
      repoNotas,
      { generar: () => '10000000-0000-4000-8000-000000000099' }
    );
    await expect(
      agregarNota.agregar(
        '30000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000001',
        'x'.repeat(2001)
      )
    ).rejects.toThrow('máximo 2000 caracteres');

    const emitir = new EmitirComprobanteCasoUso(
      {
        guardar: jest.fn(),
        buscarPorId: jest.fn(),
        buscarPorPagoId: jest.fn(),
        listar: jest.fn(),
        listarPorPaciente: jest.fn(),
        siguienteCorrelativo: jest.fn(),
        anular: jest.fn()
      },
      {
        buscarPorId: jest.fn(),
        buscarPorCitaId: jest.fn(),
        buscarPagosPorCitaId: jest.fn(),
        listar: jest.fn(),
        guardar: jest.fn(),
        actualizar: jest.fn()
      }
    );
    await expect(
      emitir.emitir({
        pagoId: '10000000-0000-4000-8000-000000000001',
        citaId: '20000000-0000-4000-8000-000000000001',
        tipo: 'BOLETA',
        serie: 'B001',
        rucCliente: '123'
      })
    ).rejects.toThrow('11 dígitos');

    const pagoAprobado = new Pago(
      '10000000-0000-4000-8000-000000000001',
      '20000000-0000-4000-8000-000000000001',
      10,
      'APROBADO'
    );
    expect(() => pagoAprobado.rechazar()).toThrow('Solo se pueden rechazar pagos pendientes.');

    const tokens = new TokenJwt('secreto-pruebas', '1h');
    const tokenRecepcion = tokens.generar({
      sub: '50000000-0000-4000-8000-000000000001',
      rol: 'Recepcion'
    });
    const crearCita = { crearCita: jest.fn() };
    const app = express();
    app.use(express.json());
    app.use(
      '/api',
      crearRecepcionControlador(
        { listarPorRol: jest.fn() },
        { listar: jest.fn() },
        { crear: jest.fn() },
        { actualizar: jest.fn() },
        { eliminar: jest.fn() },
        crearCita,
        { listar: jest.fn() },
        { listar: jest.fn() },
        { confirmar: jest.fn() },
        { rechazar: jest.fn() },
        { registrar: jest.fn() },
        crearAutenticador(tokens)
      )
    );
    const server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
    try {
      const resBadUuid = await fetch(`${base}/recepcion/citas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenRecepcion}` },
        body: JSON.stringify({ pacienteId: 'invalido', fecha: new Date().toISOString() })
      });
      expect(resBadUuid.status).toBe(400);
      const resBadDate = await fetch(`${base}/recepcion/citas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenRecepcion}` },
        body: JSON.stringify({
          pacienteId: '40000000-0000-4000-8000-000000000001',
          fecha: 'no-es-fecha'
        })
      });
      expect(resBadDate.status).toBe(400);
      expect(crearCita.crearCita).not.toHaveBeenCalled();
    } finally {
      await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
    }
  });
});
