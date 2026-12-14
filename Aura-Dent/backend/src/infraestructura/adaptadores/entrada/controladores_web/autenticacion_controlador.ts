import { Request, RequestHandler, Response, Router } from 'express';
import { Usuario } from '../../../../dominio/modelos/usuario';
import { GestionCitasPostgres } from '../../salida/base_datos_postgres/gestion_citas_postgres';
import { VERSION_POLITICA } from '../../../../dominio/servicios/politica_citas';
import {
  LoginPuerto,
  ObtenerPerfilPuerto
} from '../../../../dominio/puertos/entrada/autenticacion_puerto';
import {
  ActualizarUsuarioPuerto,
  CrearUsuarioPuerto
} from '../../../../dominio/puertos/entrada/gestion_usuarios_puerto';
import { ErrorAplicacion } from '../../../../compartido/error_aplicacion';
import { LimitadorIntentos, obtenerIpCliente } from '../../../../compartido/limitador_intentos';
import { validarFechaNacimiento } from '../../../../compartido/validaciones_usuario';
import { SolicitudAutenticada } from '../middlewares/autenticacion_middleware';

const MAX_INTENTOS_LOGIN = 5;
const VENTANA_LOGIN_MS = 15 * 60 * 1000;
const BLOQUEO_LOGIN_MS = 5 * 60 * 1000;

function aUsuarioDto(usuario: Usuario) {
  return {
    id: usuario.id,
    nombres: usuario.nombres,
    apellidos: usuario.apellidos,
    email: usuario.email,
    dniCe: usuario.dniCe,
    fechaNacimiento: usuario.fechaNacimiento,
    alergias: usuario.alergias,
    rol: usuario.rol,
    telefono: usuario.telefono,
    domicilio: usuario.domicilio,
    ocupacion: usuario.ocupacion,
    estadoCivil: usuario.estadoCivil
  };
}

export function crearAutenticacionControlador(
  login: LoginPuerto,
  obtenerPerfil: ObtenerPerfilPuerto,
  crearUsuario: CrearUsuarioPuerto,
  actualizarUsuario: ActualizarUsuarioPuerto,
  autenticar: RequestHandler,
  gestion?: GestionCitasPostgres
): Router {
  const router = Router();
  const limitadorLogin = new LimitadorIntentos(MAX_INTENTOS_LOGIN, VENTANA_LOGIN_MS, BLOQUEO_LOGIN_MS);
  const limitadorRegistro = new LimitadorIntentos(10, 15 * 60 * 1000, 15 * 60 * 1000);

  router.post('/autenticacion/registro', async (req: Request, res: Response) => {
    const claveRegistro = `reg:${obtenerIpCliente(req)}`;
    const bloqueoReg = limitadorRegistro.segundosRestantesBloqueo(claveRegistro);
    if (bloqueoReg > 0) {
      res.setHeader('Retry-After', String(bloqueoReg));
      res.status(429).json({
        mensaje: 'Demasiados registros desde esta conexión. Intenta nuevamente más tarde.'
      });
      return;
    }
    try {
      const {
        nombres,
        apellidos,
        email,
        password,
        dniCe,
        fechaNacimiento,
        alergias,
        telefono,
        domicilio,
        ocupacion,
        estadoCivil,
        aceptaTerminos
      } = req.body ?? {};

      if (aceptaTerminos !== true) {
        res.status(400).json({ mensaje: 'Debes aceptar los Términos y Condiciones.' });
        return;
      }
      if(gestion && req.body.versionPolitica!==VERSION_POLITICA){res.status(409).json({mensaje:'La política cambió o no se cargó. Actualiza la página y acepta la versión vigente.'});return;}

      await crearUsuario.crear({
        nombres,
        apellidos,
        email,
        password,
        dniCe,
        fechaNacimiento: validarFechaNacimiento(fechaNacimiento),
        alergias: alergias || null,
        rol: 'Paciente',
        telefono,
        domicilio: domicilio ?? null,
        ocupacion: ocupacion ?? null,
        estadoCivil: estadoCivil ?? null
      });

      limitadorRegistro.registrar(claveRegistro);
      const sesion = await login.login(String(email).trim().toLowerCase(), password);
      if(gestion) await gestion.aceptarPolitica(sesion.usuario.id,VERSION_POLITICA);
      res.status(201).json({ token: sesion.token, usuario: aUsuarioDto(sesion.usuario) });
    } catch (error) {
      const codigo = error instanceof ErrorAplicacion ? error.codigo : 'ERROR';
      const estado = codigo === 'EMAIL_DUPLICADO' || codigo === 'DUPLICADO' ? 409 : 400;
      res.status(estado).json({ mensaje: (error as Error).message });
    }
  });

  router.post('/autenticacion/login', async (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      res.status(400).json({ mensaje: 'Debes ingresar correo electrónico y contraseña.' });
      return;
    }

    const ip = obtenerIpCliente(req);
    const claveIp = `login:ip:${ip}`;
    const claveCuenta = `login:cuenta:${email}`;
    const bloqueo = Math.max(
      limitadorLogin.segundosRestantesBloqueo(claveIp),
      limitadorLogin.segundosRestantesBloqueo(claveCuenta)
    );
    if (bloqueo > 0) {
      const minutos = Math.ceil(bloqueo / 60);
      res.setHeader('Retry-After', String(bloqueo));
      res.status(429).json({
        mensaje: `Demasiados intentos fallidos. Espera ${minutos} minuto${minutos === 1 ? '' : 's'} antes de volver a intentarlo.`
      });
      return;
    }

    try {
      const sesion = await login.login(email, password);
      limitadorLogin.reiniciar(claveIp);
      limitadorLogin.reiniciar(claveCuenta);
      res.json({ token: sesion.token, usuario: aUsuarioDto(sesion.usuario) });
    } catch (error) {
      const segIp = limitadorLogin.registrar(claveIp);
      const segCuenta = limitadorLogin.registrar(claveCuenta);
      const bloqueoNuevo = Math.max(segIp, segCuenta);
      if (bloqueoNuevo > 0) {
        const minutos = Math.ceil(bloqueoNuevo / 60);
        res.setHeader('Retry-After', String(bloqueoNuevo));
        res.status(429).json({
          mensaje: `Demasiados intentos fallidos. Espera ${minutos} minuto${minutos === 1 ? '' : 's'} antes de volver a intentarlo.`
        });
        return;
      }
      res.status(401).json({ mensaje: (error as Error).message });
    }
  });

  router.get('/usuarios/me', autenticar, async (req: Request, res: Response) => {
    try {
      const { usuarioId } = req as SolicitudAutenticada;
      const usuario = await obtenerPerfil.obtenerPerfil(usuarioId as string);
      res.json(aUsuarioDto(usuario));
    } catch (error) {
      res.status(404).json({ mensaje: (error as Error).message });
    }
  });

  router.put('/usuarios/me', autenticar, async (req: Request, res: Response) => {
    try {
      const { usuarioId } = req as SolicitudAutenticada;
      const cuerpo = req.body ?? {};
      const usuario = await actualizarUsuario.actualizar(usuarioId as string, {
        nombres: cuerpo.nombres,
        apellidos: cuerpo.apellidos,
        email: cuerpo.email,
        password: cuerpo.password || undefined,
        dniCe: cuerpo.dniCe,
        fechaNacimiento:
          cuerpo.fechaNacimiento === undefined
            ? undefined
            : validarFechaNacimiento(cuerpo.fechaNacimiento),
        alergias: cuerpo.alergias,
        telefono: cuerpo.telefono,
        domicilio: cuerpo.domicilio,
        ocupacion: cuerpo.ocupacion,
        estadoCivil: cuerpo.estadoCivil
      });
      res.json(aUsuarioDto(usuario));
    } catch (error) {
      const codigo = error instanceof ErrorAplicacion ? error.codigo : 'ERROR';
      const estados: Record<string, number> = {
        USUARIO_NO_ENCONTRADO: 404,
        EMAIL_DUPLICADO: 409,
        DUPLICADO: 409,
        DATOS_INVALIDOS: 400
      };
      res.status(estados[codigo] ?? 400).json({ mensaje: (error as Error).message });
    }
  });

  return router;
}
