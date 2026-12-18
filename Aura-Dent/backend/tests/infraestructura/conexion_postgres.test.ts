import { opcionesConexionPostgres } from '../../src/infraestructura/adaptadores/salida/base_datos_postgres/conexion_postgres';

const base = {
  url: '',
  host: 'localhost',
  puerto: 5432,
  usuario: 'postgres',
  contrasena: 'postgres',
  baseDatos: 'auradent',
  ssl: false
};

describe('opcionesConexionPostgres', () => {
  it('usa las variables POSTGRES_* cuando no hay connection string', () => {
    expect(opcionesConexionPostgres(base)).toEqual({
      host: 'localhost',
      port: 5432,
      user: 'postgres',
      password: 'postgres',
      database: 'auradent',
      ssl: false
    });
    expect(opcionesConexionPostgres({ ...base, ssl: true })).toMatchObject({
      ssl: { rejectUnauthorized: false }
    });
  });

  it('usa DATABASE_URL/POSTGRES_URL como connection string', () => {
    const url =
      'postgresql://postgres.ref:secreto@aws-0-us-east-1.pooler.supabase.com:6543/postgres?sslmode=require';
    expect(opcionesConexionPostgres({ ...base, url })).toEqual({ connectionString: url });
  });

  it('aplica ssl explícito y elimina sslmode del connection string cuando ssl está activo', () => {
    const url =
      'postgresql://postgres.ref:secreto@aws-0-us-east-1.pooler.supabase.com:6543/postgres?sslmode=require&connect_timeout=10';
    const opciones = opcionesConexionPostgres({ ...base, url, ssl: true });
    expect(opciones.ssl).toEqual({ rejectUnauthorized: false });
    expect(opciones.connectionString).toContain('connect_timeout=10');
    expect(opciones.connectionString).not.toContain('sslmode');
  });
});
