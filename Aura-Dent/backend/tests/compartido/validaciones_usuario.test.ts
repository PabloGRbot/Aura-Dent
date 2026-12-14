import {
  limpiarTextoOpcional,
  validarDniCe,
  validarEmail,
  validarFechaNacimiento,
  validarNombrePersona,
  validarTelefono
} from '../../src/compartido/validaciones_usuario';
import { CrearUsuarioCasoUso } from '../../src/aplicacion/casos_uso/usuarios/crear_usuario_caso_uso';
import { ActualizarUsuarioCasoUso } from '../../src/aplicacion/casos_uso/usuarios/actualizar_usuario_caso_uso';
import { EliminarUsuarioCasoUso } from '../../src/aplicacion/casos_uso/usuarios/eliminar_usuario_caso_uso';
import { Usuario } from '../../src/dominio/modelos/usuario';
import { UsuarioRepositorioPuerto } from '../../src/dominio/puertos/salida/usuario_repositorio_puerto';
import { HasheadorPuerto } from '../../src/dominio/puertos/salida/hasheador_puerto';

class RepoUsuariosMemoria implements UsuarioRepositorioPuerto {
  usuarios: Usuario[] = [];
  async buscarPorId(id: string) {
    return this.usuarios.find((u) => u.id === id) ?? null;
  }
  async buscarPorEmail(email: string) {
    return this.usuarios.find((u) => u.email === email) ?? null;
  }
  async listarTodos() {
    return this.usuarios;
  }
  async listarPorRol(rol: Usuario['rol']) {
    return this.usuarios.filter((u) => u.rol === rol);
  }
  async listarPacientesPorOdontologo() {
    return [];
  }
  async guardar(usuario: Usuario) {
    this.usuarios.push(usuario);
  }
  async actualizar(usuario: Usuario) {
    const idx = this.usuarios.findIndex((u) => u.id === usuario.id);
    if (idx >= 0) this.usuarios[idx] = usuario;
  }
  async eliminar() {}
}

const hasheadorFalso: HasheadorPuerto = {
  hashear: async (t) => `hash:${t}`,
  comparar: async (t, h) => h === `hash:${t}`
};

describe('Validaciones de formulario y coherencia de datos', () => {
  it('acepta DNI/CE y teléfono válidos con formato numérico coherente', () => {
    expect(validarDniCe(' 12345678 ')).toBe('12345678');
    expect(validarDniCe('00123456')).toBe('00123456');
    expect(validarDniCe('00123456789')).toBe('00123456789');
    expect(validarTelefono(' 999888777 ')).toBe('999888777');
    expect(validarTelefono('015550123')).toBe('015550123');
  });

  it.each([
    'abc',
    '1234abcd',
    '1234 5678',
    '9',
    '0000002',
    '00000001',
    '000000001',
    '00000000',
    '11111111',
    '00012345',
    '1234567890123',
    ''
  ])('rechaza DNI/CE inválido o falso: %p', (valor) => {
    expect(() => validarDniCe(valor)).toThrow();
  });

  it.each([
    'abc',
    '999abc111',
    '999 888 777',
    '999-888-777',
    '+51999888777',
    '9',
    '123456',
    '5550123',
    '9998887771',
    '000000000',
    '999999999',
    '000000123',
    ''
  ])('rechaza teléfono inválido: %p', (valor) => {
    expect(() => validarTelefono(valor)).toThrow();
  });

  it('valida nombres obligatorios, email, fecha de nacimiento y limpia espacios', () => {
    expect(validarNombrePersona('  María   Fernanda  ')).toBe('María Fernanda');
    expect(() => validarNombrePersona('   ')).toThrow();
    expect(() => validarNombrePersona('A')).toThrow();
    expect(() => validarNombrePersona('Juan123')).toThrow();

    expect(validarEmail('  Test@Correo.COM ')).toBe('test@correo.com');
    expect(() => validarEmail('sin-arroba')).toThrow();

    expect(() => validarFechaNacimiento('no-es-fecha')).toThrow();
    expect(() => validarFechaNacimiento('2026-02-31')).toThrow();
    expect(() => validarFechaNacimiento('1850-01-01')).toThrow();
    expect(() => validarFechaNacimiento('2999-01-01')).toThrow();
    expect(validarFechaNacimiento('1998-05-10')).toBeInstanceOf(Date);

    expect(limpiarTextoOpcional('   ', 100, 'Domicilio')).toBeNull();
    expect(limpiarTextoOpcional('  Av.   Larco 123 ', 100, 'Domicilio')).toBe('Av. Larco 123');
  });

  it('rechaza datos incoherentes al crear o actualizar usuario', async () => {
    const repo = new RepoUsuariosMemoria();
    const crear = new CrearUsuarioCasoUso(repo, hasheadorFalso, { generar: () => 'u-1' });
    const actualizar = new ActualizarUsuarioCasoUso(repo, hasheadorFalso);

    await expect(
      crear.crear({
        nombres: '   ',
        apellidos: 'Pérez',
        email: 'ana@test.com',
        password: 'Password1',
        dniCe: '45891234',
        fechaNacimiento: null,
        alergias: null,
        rol: 'Paciente',
        telefono: '999888777'
      })
    ).rejects.toThrow('El nombre es obligatorio');

    await expect(
      crear.crear({
        nombres: 'Ana',
        apellidos: 'Pérez',
        email: 'ana@test.com',
        password: 'Password1',
        dniCe: '00000001',
        fechaNacimiento: null,
        alergias: null,
        rol: 'Paciente',
        telefono: '999888777'
      })
    ).rejects.toThrow();

    const creado = await crear.crear({
      nombres: 'Ana',
      apellidos: 'Pérez',
      email: 'ana@test.com',
      password: 'Password1',
      dniCe: '45891234',
      fechaNacimiento: null,
      alergias: '   ',
      rol: 'Paciente',
      telefono: '999888777'
    });
    expect(creado.dniCe).toBe('45891234');
    expect(creado.alergias).toBeNull();

    await expect(actualizar.actualizar('u-1', { nombres: '   ' })).rejects.toThrow();
    await expect(actualizar.actualizar('u-1', { dniCe: '000000001' })).rejects.toThrow();
    await expect(actualizar.actualizar('u-1', { telefono: 'tel999' })).rejects.toThrow();
  });

  it('impide eliminar, cambiar rol o cambiar email del administrador principal', async () => {
    const repo = new RepoUsuariosMemoria();
    const crear = new CrearUsuarioCasoUso(repo, hasheadorFalso, { generar: () => 'u-admin' });
    const actualizar = new ActualizarUsuarioCasoUso(repo, hasheadorFalso);
    const eliminar = new EliminarUsuarioCasoUso(repo);

    await crear.crear({
      nombres: 'Admin',
      apellidos: 'General',
      email: 'admingeneral@auradent.com',
      password: 'Password1',
      dniCe: '99123456',
      fechaNacimiento: null,
      alergias: null,
      rol: 'Administrador',
      telefono: '987654321'
    });

    await expect(eliminar.eliminar('u-admin')).rejects.toThrow(
      'No se puede eliminar ni desactivar al administrador principal del sistema'
    );
    await expect(actualizar.actualizar('u-admin', { rol: 'Paciente' })).rejects.toThrow(
      'No se puede cambiar el rol del administrador principal'
    );
    await expect(actualizar.actualizar('u-admin', { email: 'otro@auradent.com' })).rejects.toThrow(
      'No se puede cambiar el email del administrador principal'
    );
    await expect(actualizar.actualizar('u-admin', { nombres: 'Carlos' })).resolves.toMatchObject({
      nombres: 'Carlos',
      email: 'admingeneral@auradent.com',
      rol: 'Administrador'
    });
  });
});
