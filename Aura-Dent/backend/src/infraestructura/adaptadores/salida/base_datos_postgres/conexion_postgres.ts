import { Pool, PoolConfig } from 'pg';
import { variablesEntorno } from '../../../configuracion/variables_entorno';

export interface ConfiguracionConexionPostgres {
  url: string;
  host: string;
  puerto: number;
  usuario: string;
  contrasena: string;
  baseDatos: string;
  ssl: boolean;
}

export function opcionesConexionPostgres(
  configuracion: ConfiguracionConexionPostgres = variablesEntorno.postgres
): PoolConfig {
  const ssl = configuracion.ssl ? { rejectUnauthorized: false } : undefined;

  if (configuracion.url) {
    let connectionString = configuracion.url;
    if (ssl) {
      try {
        const url = new URL(connectionString);
        if (url.searchParams.has('sslmode')) {
          url.searchParams.delete('sslmode');
          connectionString = url.toString();
        }
      } catch {
        connectionString = configuracion.url;
      }
    }
    return { connectionString, ...(ssl ? { ssl } : {}) };
  }

  return {
    host: configuracion.host,
    port: configuracion.puerto,
    user: configuracion.usuario,
    password: configuracion.contrasena,
    database: configuracion.baseDatos,
    ssl: ssl ?? false
  };
}

export function crearConexionPostgres(): Pool {
  return new Pool(opcionesConexionPostgres());
}
