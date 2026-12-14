import { Usuario } from '../../../dominio/modelos/usuario';
import {
  CrearUsuarioPuerto,
  SolicitudCrearUsuario
} from '../../../dominio/puertos/entrada/gestion_usuarios_puerto';
import { UsuarioRepositorioPuerto } from '../../../dominio/puertos/salida/usuario_repositorio_puerto';
import { HasheadorPuerto } from '../../../dominio/puertos/salida/hasheador_puerto';
import { GeneradorId } from '../../../compartido/generador_id';
import { ErrorAplicacion } from '../../../compartido/error_aplicacion';
import {
  limpiarTextoOpcional,
  validarDniCe,
  validarEmail,
  validarFechaNacimiento,
  validarNombrePersona,
  validarTelefono
} from '../../../compartido/validaciones_usuario';

export class CrearUsuarioCasoUso implements CrearUsuarioPuerto {
  constructor(
    private readonly usuarioRepositorio: UsuarioRepositorioPuerto,
    private readonly hasheador: HasheadorPuerto,
    private readonly generadorId: GeneradorId
  ) {}

  async crear(solicitud: SolicitudCrearUsuario): Promise<Usuario> {
    const nombres = validarNombrePersona(solicitud.nombres, 'El nombre');
    const apellidos = validarNombrePersona(solicitud.apellidos, 'Los apellidos');
    const email = validarEmail(solicitud.email);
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
    const dniCe = validarDniCe(solicitud.dniCe);
    const telefono = validarTelefono(solicitud.telefono);
    const fechaNacimiento = validarFechaNacimiento(solicitud.fechaNacimiento);
    const alergias = limpiarTextoOpcional(solicitud.alergias, 500, 'Alergias');
    const domicilio = limpiarTextoOpcional(solicitud.domicilio, 200, 'Domicilio');
    const ocupacion = limpiarTextoOpcional(solicitud.ocupacion, 100, 'Ocupación');
    const estadoCivil = limpiarTextoOpcional(solicitud.estadoCivil, 30, 'Estado civil');

    if (await this.usuarioRepositorio.buscarPorEmail(email)) {
      throw new ErrorAplicacion('El email ya está registrado', 'EMAIL_DUPLICADO');
    }

    const passwordHash = await this.hasheador.hashear(solicitud.password);
    const usuario = new Usuario(
      this.generadorId.generar(),
      nombres,
      apellidos,
      email,
      passwordHash,
      dniCe,
      fechaNacimiento,
      alergias,
      solicitud.rol,
      solicitud.odontologoAsignadoId ?? null,
      telefono,
      domicilio,
      ocupacion,
      estadoCivil
    );

    try {
      await this.usuarioRepositorio.guardar(usuario);
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === '23505') {
        throw new ErrorAplicacion('El email o DNI/CE ya están registrados', 'DUPLICADO');
      }
      if (code === '23503') {
        throw new ErrorAplicacion('El odontólogo asignado no es válido', 'DATOS_INVALIDOS');
      }
      throw error;
    }

    return usuario;
  }
}
