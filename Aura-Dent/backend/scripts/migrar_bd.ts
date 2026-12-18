import { readFile, readdir } from 'fs/promises';
import { join } from 'path';
import { crearConexionPostgres } from '../src/infraestructura/adaptadores/salida/base_datos_postgres/conexion_postgres';

async function principal(): Promise<void> {
  const pool = crearConexionPostgres();
  try {
    const cliente = await pool.connect();
    const aplicadas: string[] = [];
    try {
      await cliente.query('BEGIN');
      await cliente.query('SELECT pg_advisory_xact_lock(7301022)');
      await cliente.query(
        'CREATE TABLE IF NOT EXISTS migraciones (nombre TEXT PRIMARY KEY, aplicada_en TIMESTAMPTZ NOT NULL DEFAULT now())'
      );
      const carpeta = join(__dirname, '..', 'migrations');
      const archivos = (await readdir(carpeta)).filter((n) => /^\d+.*\.sql$/.test(n)).sort();
      const { rows } = await cliente.query<{ nombre: string }>('SELECT nombre FROM migraciones');
      const yaAplicadas = new Set(rows.map((fila) => fila.nombre));
      for (const nombre of archivos) {
        if (yaAplicadas.has(nombre)) continue;
        await cliente.query(await readFile(join(carpeta, nombre), 'utf8'));
        await cliente.query('INSERT INTO migraciones(nombre) VALUES($1)', [nombre]);
        aplicadas.push(nombre);
      }
      await cliente.query('COMMIT');
      if (aplicadas.length === 0) {
        console.log('No hay migraciones pendientes.');
      } else {
        for (const nombre of aplicadas) {
          console.log(`Aplicada: ${nombre}`);
        }
      }
    } catch (error) {
      await cliente.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      cliente.release();
    }
  } finally {
    await pool.end();
  }
}

principal().catch((error) => {
  console.error('No se pudo aplicar la migración:', error);
  process.exitCode = 1;
});
