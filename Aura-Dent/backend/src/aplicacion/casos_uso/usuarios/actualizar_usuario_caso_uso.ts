import { Usuario } from '../../../dominio/modelos/usuario';
import {
  ActualizarUsuarioPuerto,
  SolicitudActualizarUsuario
} from '../../../dominio/puertos/entrada/gestion_usuarios_puerto';
import { UsuarioRepositorioPuerto } from '../../../dominio/puertos/salida/usuario_repositorio_puerto';
import { HasheadorPuerto } from '../../../dominio/puertos/salida/hasheador_puerto';
import { ErrorAplicacion } from '../../../compartido/error_aplicacion';
import {
  limpiarTextoOpcional,
  validarDniCe,
  validarEmail,
  validarFechaNacimiento,
  validarNombrePersona,
  validarTelefono
} from '../../../compartido/validaciones_usuario';

export class ActualizarUsuarioCasoUso implements ActualizarUsuarioPuerto {
  constructor(
    private readonly usuarioRepositorio: UsuarioRepositorioPuerto,
    private readonly hasheador: HasheadorPuerto
  ) {}

  async actualizar(id: string, solicitud: SolicitudActualizarUsuario): Promise<Usuario> {
    const usuario = await this.usuarioRepositorio.buscarPorId(id);
    if (!usuario) {
      throw new ErrorAplicacion('Usuario no encontrado', 'USUARIO_NO_ENCONTRADO');
    }

    if (solicitud.email !== undefined) {
      const email = validarEmail(solicitud.email);
      if (email !== usuario.email) {
        const existente = await this.usuarioRepositorio.buscarPorEmail(email);
        if (existente && existente.id !== id) {
          throw new ErrorAplicacion('El email ya está registrado', 'EMAIL_DUPLICADO');
        }
        usuario.email = email;
      }
    }

    if (solicitud.nombres !== undefined) {
      usuario.nombres = validarNombrePersona(solicitud.nombres, 'El nombre');
    }
    if (solicitud.apellidos !== undefined) {
      usuario.apellidos = validarNombrePersona(solicitud.apellidos, 'Los apellidos');
    }
    if (solicitud.dniCe !== undefined) {
      const limpioDni = typeof solicitud.dniCe === 'string' ? solicitud.dniCe.trim() : '';
      if (limpioDni !== usuario.dniCe) {
        usuario.dniCe = validarDniCe(solicitud.dniCe);
      }
    }
    if (solicitud.fechaNacimiento !== undefined) {
      usuario.fechaNacimiento = validarFechaNacimiento(solicitud.fechaNacimiento);
    }
    if (solicitud.alergias !== undefined) {
      usuario.alergias = limpiarTextoOpcional(solicitud.alergias, 500, 'Alergias');
    }
    if (solicitud.odontologoAsignadoId !== undefined) {
      usuario.odontologoAsignadoId = solicitud.odontologoAsignadoId;
    }
    if (solicitud.telefono !== undefined) {
      usuario.telefono = validarTelefono(solicitud.telefono);
    }
    if (solicitud.domicilio !== undefined) {
      usuario.domicilio = limpiarTextoOpcional(solicitud.domicilio, 200, 'Domicilio');
    }
    if (solicitud.ocupacion !== undefined) {
      usuario.ocupacion = limpiarTextoOpcional(solicitud.ocupacion, 100, 'Ocupación');
    }
    if (solicitud.estadoCivil !== undefined) {
      usuario.estadoCivil = limpiarTextoOpcional(solicitud.estadoCivil, 30, 'Estado civil');
    }
    if (solicitud.rol !== undefined) {
      usuario.rol = solicitud.rol;
    }
    if (solicitud.password) {
      if (
        typeof solicitud.password !== 'string' ||
        solicitud.password.trim().length < 6 ||
        solicitud.password.length > 128
      ) {
        throw new ErrorAplicacion(
          'La contraseña debe tener entre 6 y 128 caracteres válidos',
          'DATOS_INVALIDOS'
        );
      }
      usuario.passwordHash = await this.hasheador.hashear(solicitud.password);
    }

    try {
      await this.usuarioRepositorio.actualizar(usuario);
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw new ErrorAplicacion('El email o DNI/CE ya están registrados', 'DUPLICADO');
      }
      throw error;
    }

    return usuario;
  }
}
