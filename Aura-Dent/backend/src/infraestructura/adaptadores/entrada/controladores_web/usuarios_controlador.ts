import { Request, RequestHandler, Response, Router } from 'express';
import { Rol, Usuario } from '../../../../dominio/modelos/usuario';
import {
  ActualizarUsuarioPuerto,
  CrearUsuarioPuerto,
  EliminarUsuarioPuerto,
  ListarUsuariosPuerto
} from '../../../../dominio/puertos/entrada/gestion_usuarios_puerto';
import { ErrorAplicacion } from '../../../../compartido/error_aplicacion';
import { validarFechaNacimiento } from '../../../../compartido/validaciones_usuario';
import { autorizar } from '../middlewares/autenticacion_middleware';

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLES_VALIDOS = new Set<Rol>(['Paciente', 'Odontologo', 'Recepcion', 'Administrador']);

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

const ESTADOS_ERROR: Record<string, number> = {
  USUARIO_NO_ENCONTRADO: 404,
  EMAIL_DUPLICADO: 409,
  DUPLICADO: 409,
  USUARIO_EN_USO: 409,
  DATOS_INVALIDOS: 400
};

function responderError(res: Response, error: unknown): void {
  const codigo = error instanceof ErrorAplicacion ? error.codigo : 'ERROR';
  const estado = ESTADOS_ERROR[codigo] ?? 400;
  res.status(estado).json({ mensaje: (error as Error).message });
}

export function crearUsuariosControlador(
  listar: ListarUsuariosPuerto,
  crear: CrearUsuarioPuerto,
  actualizar: ActualizarUsuarioPuerto,
  eliminar: EliminarUsuarioPuerto,
  autenticar: RequestHandler
): Router {
  const router = Router();
  router.use('/usuarios', autenticar, autorizar('Administrador'));

  router.get('/usuarios', async (_req: Request, res: Response) => {
    try {
      const usuarios = await listar.listar();
      res.json(usuarios.map(aUsuarioDto));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.post('/usuarios', async (req: Request, res: Response) => {
    try {
      const cuerpo = req.body ?? {};
      if (!ROLES_VALIDOS.has(cuerpo.rol as Rol)) {
        throw new ErrorAplicacion('Rol inválido.', 'DATOS_INVALIDOS');
      }
      const usuario = await crear.crear({
        nombres: cuerpo.nombres,
        apellidos: cuerpo.apellidos,
        email: cuerpo.email,
        password: cuerpo.password,
        dniCe: cuerpo.dniCe,
        fechaNacimiento: validarFechaNacimiento(cuerpo.fechaNacimiento),
        alergias: cuerpo.alergias ?? null,
        rol: cuerpo.rol as Rol,
        telefono: cuerpo.telefono,
        domicilio: cuerpo.domicilio ?? null,
        ocupacion: cuerpo.ocupacion ?? null,
        estadoCivil: cuerpo.estadoCivil ?? null
      });
      res.status(201).json(aUsuarioDto(usuario));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.put('/usuarios/:id', async (req: Request, res: Response) => {
    if (!ES_UUID.test(req.params.id)) {
      res.status(404).json({ mensaje: 'Usuario no encontrado' });
      return;
    }
    try {
      const cuerpo = req.body ?? {};
      if (cuerpo.rol !== undefined && !ROLES_VALIDOS.has(cuerpo.rol as Rol)) {
        throw new ErrorAplicacion('Rol inválido.', 'DATOS_INVALIDOS');
      }
      const usuario = await actualizar.actualizar(req.params.id, {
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
        rol: cuerpo.rol as Rol | undefined,
        telefono: cuerpo.telefono,
        domicilio: cuerpo.domicilio,
        ocupacion: cuerpo.ocupacion,
        estadoCivil: cuerpo.estadoCivil
      });
      res.json(aUsuarioDto(usuario));
    } catch (error) {
      responderError(res, error);
    }
  });

  router.delete('/usuarios/:id', async (req: Request, res: Response) => {
    if (!ES_UUID.test(req.params.id)) {
      res.status(404).json({ mensaje: 'Usuario no encontrado' });
      return;
    }
    try {
      await eliminar.eliminar(req.params.id);
      res.status(204).send();
    } catch (error) {
      responderError(res, error);
    }
  });

  return router;
}
