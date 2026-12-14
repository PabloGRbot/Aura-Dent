import { Request, RequestHandler, Response, Router } from 'express';
import { Pago } from '../../../../dominio/modelos/pago';
import { Usuario } from '../../../../dominio/modelos/usuario';
import { CitaMedica } from '../../../../dominio/modelos/cita_medica';
import { accionesCita } from '../../../../dominio/servicios/politica_citas';
import { MetodoPago, TipoPago } from '../../../../dominio/modelos/pago';
import {
  ConfirmarPagoPuerto,
  ListarCitasTodasPuerto,
  ListarPagosPuerto,
  RechazarPagoPuerto,
  RegistrarPagoManualPuerto,
  SolicitudPagoManual
} from '../../../../dominio/puertos/entrada/gestion_recepcion_puerto';
import { ObtenerPerfilPuerto } from '../../../../dominio/puertos/entrada/autenticacion_puerto';
import {
  CrearUsuarioPuerto,
  ActualizarUsuarioPuerto,
  EliminarUsuarioPuerto,
  ListarUsuariosPuerto,
  ListarUsuariosPorRolPuerto
} from '../../../../dominio/puertos/entrada/gestion_usuarios_puerto';
import { CrearCitaPuerto, SolicitudCita } from '../../../../dominio/puertos/entrada/reserva_cita_puerto';
import { CitaAgendaItem } from '../../../../dominio/puertos/salida/cita_repositorio_puerto';
import { PagoDetalle } from '../../../../dominio/puertos/salida/pago_repositorio_puerto';
import { ErrorAplicacion } from '../../../../compartido/error_aplicacion';
import { validarFechaNacimiento } from '../../../../compartido/validaciones_usuario';
import { autorizar } from '../middlewares/autenticacion_middleware';

const MONTO_ADELANTO = 10;

function generarContrasenaTemporal(): string {
  return `Aura${Math.floor(100000 + Math.random() * 900000)}`;
}

function aCitaDto(item: CitaAgendaItem) {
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

function aCitaResultadoDto(cita: CitaMedica, pago: Pago) {
  return {
    id: cita.id,
    pacienteId: cita.pacienteId,
    odontologoId: cita.odontologoId,
    fecha: cita.fecha,
    duracionMinutos: cita.duracionMinutos,
    servicio: cita.servicio,
    estado: cita.estado,
    pagoId: cita.pagoId,
    pago: aPagoDto(pago)
  };
}

function aPagoDto(pago: Pago) {
  return {
    id: pago.id,
    citaId: pago.citaId,
    monto: pago.monto,
    estado: pago.estado,
    moneda: pago.moneda,
    metodo:pago.metodo,tipo:pago.tipo,pagadoEn:pago.pagadoEn,
    referenciaQr: pago.referenciaQr
  };
}

function aPagoDetalleDto(item: PagoDetalle) {
  return {
    ...aPagoDto(item.pago),
    pacienteNombre: item.pacienteNombre,
    pacienteDni: item.pacienteDni,
    servicio: item.servicio,
    fechaCita: item.fechaCita,
    estadoCita: item.estadoCita
  };
}

function aOdontologoDto(usuario: Usuario) {
  return {
    id: usuario.id,
    nombres: usuario.nombres,
    apellidos: usuario.apellidos
  };
}

function aFechaInput(fecha: Date | null): string | null {
  if (!fecha) return null;
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function aPacienteDto(usuario: Usuario) {
  return {
    id: usuario.id,
    nombres: usuario.nombres,
    apellidos: usuario.apellidos,
    email: usuario.email,
    dniCe: usuario.dniCe,
    fechaNacimiento: aFechaInput(usuario.fechaNacimiento),
    alergias: usuario.alergias,
    rol: usuario.rol,
    odontologoAsignadoId: usuario.odontologoAsignadoId,
    telefono: usuario.telefono,
    domicilio: usuario.domicilio,
    ocupacion: usuario.ocupacion,
    estadoCivil: usuario.estadoCivil
  };
}

const ESTADOS_ERROR: Record<string, number> = {
  PAGO_NO_ENCONTRADO: 404,
  DATOS_INVALIDOS: 400,
  PACIENTE_NO_ENCONTRADO: 404,
  CITA_NO_ENCONTRADA: 404,
  USUARIO_NO_ENCONTRADO: 404,
  USUARIO_EN_USO: 409,
  EMAIL_DUPLICADO: 409,
  DUPLICADO: 409,
  POLITICA_PENDIENTE: 409,
  ESTADO_INVALIDO: 409,
  RESERVA_VENCIDA: 410,
  '22P02': 400,
  '23P01': 409,
  '23514': 409,
  '55P03': 409,
  '40P01': 409
};

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function responderError(res: Response, error: unknown): void {
  const e = error as Error & { code?: string };
  const codigo = error instanceof ErrorAplicacion ? error.codigo : e.code ?? 'ERROR';
  res.status(ESTADOS_ERROR[codigo] ?? 400).json({ mensaje: e.message });
}

export function crearRecepcionControlador(
  listarUsuariosPorRol: ListarUsuariosPorRolPuerto,
  listarUsuarios: ListarUsuariosPuerto,
  crearUsuario: CrearUsuarioPuerto,
  actualizarUsuario: ActualizarUsuarioPuerto,
  eliminarUsuario: EliminarUsuarioPuerto,
  crearCita: CrearCitaPuerto,
  listarCitas: ListarCitasTodasPuerto,
  listarPagos: ListarPagosPuerto,
  confirmarPago: ConfirmarPagoPuerto,
  rechazarPago: RechazarPagoPuerto,
  registrarPagoManual: RegistrarPagoManualPuerto,
  autenticar: RequestHandler,
  obtenerPerfil?: ObtenerPerfilPuerto
): Router {
  const router = Router();
  router.use('/recepcion', autenticar, autorizar('Recepcion', 'Administrador'));

  router.get('/recepcion/odontologos', async (_req: Request, res: Response) => {
    try {
      const odontologos = await listarUsuariosPorRol.listarPorRol('Odontologo');
      res.json(odontologos.map(aOdontologoDto));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.get('/recepcion/pacientes', async (_req: Request, res: Response) => {
    try {
      const usuarios = await listarUsuariosPorRol.listarPorRol('Paciente');
      res.json(usuarios.map(aPacienteDto));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.post('/recepcion/pacientes', async (req: Request, res: Response) => {
    try {
      const {
        nombres,
        apellidos,
        email,
        dniCe,
        fechaNacimiento,
        alergias,
        telefono,
        domicilio,
        ocupacion,
        estadoCivil,
        odontologoAsignadoId
      } = req.body ?? {};
      if (odontologoAsignadoId !== undefined && odontologoAsignadoId !== null && (typeof odontologoAsignadoId !== 'string' || !ES_UUID.test(odontologoAsignadoId))) {
        throw new ErrorAplicacion('El odontólogo asignado no es válido.', 'DATOS_INVALIDOS');
      }
      const password = generarContrasenaTemporal();
      const usuario = await crearUsuario.crear({
        nombres,
        apellidos,
        email,
        password,
        dniCe,
        fechaNacimiento: validarFechaNacimiento(fechaNacimiento),
        alergias: alergias ?? null,
        rol: 'Paciente',
        odontologoAsignadoId: odontologoAsignadoId ?? null,
        telefono,
        domicilio: domicilio ?? null,
        ocupacion: ocupacion ?? null,
        estadoCivil: estadoCivil ?? null
      });
      res.status(201).json({ ...aPacienteDto(usuario), passwordTemporal: password });
    } catch (error) {
      responderError(res, error);
    }
  });

  router.put('/recepcion/pacientes/:id', async (req: Request, res: Response) => {
    if (!ES_UUID.test(req.params.id)) {
      res.status(404).json({ mensaje: 'Paciente no encontrado' });
      return;
    }
    try {
      if (obtenerPerfil) {
        const actual = await obtenerPerfil.obtenerPerfil(req.params.id);
        if (actual.rol !== 'Paciente') {
          res.status(404).json({ mensaje: 'Paciente no encontrado' });
          return;
        }
      }
      const cuerpo = req.body ?? {};
      if (cuerpo.odontologoAsignadoId !== undefined && cuerpo.odontologoAsignadoId !== null && (typeof cuerpo.odontologoAsignadoId !== 'string' || !ES_UUID.test(cuerpo.odontologoAsignadoId))) {
        throw new ErrorAplicacion('El odontólogo asignado no es válido.', 'DATOS_INVALIDOS');
      }
      const usuario = await actualizarUsuario.actualizar(req.params.id, {
        nombres: cuerpo.nombres,
        apellidos: cuerpo.apellidos,
        email: cuerpo.email,
        dniCe: cuerpo.dniCe,
        fechaNacimiento:
          cuerpo.fechaNacimiento === undefined
            ? undefined
            : validarFechaNacimiento(cuerpo.fechaNacimiento),
        alergias: cuerpo.alergias ?? null,
        rol: 'Paciente',
        odontologoAsignadoId: cuerpo.odontologoAsignadoId ?? null,
        telefono: cuerpo.telefono,
        domicilio: cuerpo.domicilio,
        ocupacion: cuerpo.ocupacion,
        estadoCivil: cuerpo.estadoCivil
      });
      res.json(aPacienteDto(usuario));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.delete('/recepcion/pacientes/:id', async (req: Request, res: Response) => {
    if (!ES_UUID.test(req.params.id)) {
      res.status(404).json({ mensaje: 'Paciente no encontrado' });
      return;
    }
    try {
      if (obtenerPerfil) {
        const actual = await obtenerPerfil.obtenerPerfil(req.params.id);
        if (actual.rol !== 'Paciente') {
          res.status(404).json({ mensaje: 'Paciente no encontrado' });
          return;
        }
      }
      await eliminarUsuario.eliminar(req.params.id);
      res.status(204).send();
    } catch (error) {
      responderError(res, error);
    }
  });

  router.post('/recepcion/citas', async (req: Request, res: Response) => {
    try {
      const { pacienteId, fecha, duracionMinutos, servicio, odontologoId } = req.body ?? {};
      if (typeof pacienteId !== 'string' || !ES_UUID.test(pacienteId)) {
        throw new ErrorAplicacion('Selecciona un paciente válido.', 'DATOS_INVALIDOS');
      }
      if (odontologoId !== undefined && odontologoId !== null && (typeof odontologoId !== 'string' || !ES_UUID.test(odontologoId))) {
        throw new ErrorAplicacion('Selecciona un odontólogo válido.', 'DATOS_INVALIDOS');
      }
      const fechaCita = new Date(fecha);
      if (!Number.isFinite(fechaCita.getTime())) {
        throw new ErrorAplicacion('La fecha de la cita no es válida.', 'DATOS_INVALIDOS');
      }
      const resultado = await crearCita.crearCita({
        pacienteId,
        fecha: fechaCita,
        duracionMinutos: duracionMinutos ?? 30,
        servicio: servicio ?? null,
        odontologoId: odontologoId ?? null
      } as unknown as SolicitudCita);
      res.status(201).json(aCitaResultadoDto(resultado.cita, resultado.pago));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.get('/recepcion/citas', async (_req: Request, res: Response) => {
    try {
      const citas = await listarCitas.listar();
      res.json(citas.map(aCitaDto));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.get('/recepcion/pagos', async (_req: Request, res: Response) => {
    try {
      const pagos = await listarPagos.listar();
      res.json(pagos.map(aPagoDetalleDto));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.post('/recepcion/pagos/:id/confirmar', async (req: Request, res: Response) => {
    if (!ES_UUID.test(req.params.id)) {
      res.status(404).json({ mensaje: 'Pago no encontrado' });
      return;
    }
    try {
      const pago = await confirmarPago.confirmar(req.params.id);
      res.json(aPagoDto(pago));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.post('/recepcion/pagos/:id/rechazar', async (req: Request, res: Response) => {
    if (!ES_UUID.test(req.params.id)) {
      res.status(404).json({ mensaje: 'Pago no encontrado' });
      return;
    }
    try {
      const pago = await rechazarPago.rechazar(req.params.id);
      res.json(aPagoDto(pago));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.post('/recepcion/pagos/manual', async (req: Request, res: Response) => {
    const { citaId, monto, metodo, tipo } = req.body ?? {};
    if (typeof citaId !== 'string' || !ES_UUID.test(citaId)) {
      res.status(400).json({ mensaje: 'Selecciona una cita válida.' });
      return;
    }
    if (!['EFECTIVO', 'TARJETA', 'YAPE', 'PLIN', 'QR'].includes(String(metodo))) {
      res.status(400).json({ mensaje: 'Método de pago no válido.' });
      return;
    }
    try {
      const pago = await registrarPagoManual.registrar({
        citaId,
        monto: Number(monto),
        metodo: metodo as MetodoPago,
        tipo: tipo as TipoPago | undefined
      });
      res.status(201).json(aPagoDto(pago));
    } catch (error) {
      responderError(res, error);
    }
  });

  return router;
}
