import { Pool, PoolClient } from 'pg';
import { parametrosListado, conTransaccion } from './contexto_operacion';
import { NotaClinica } from '../../../../dominio/modelos/nota_clinica';
import {
  NotaClinicaDetalle,
  NotaRepositorioPuerto,
  PacienteConNotas
} from '../../../../dominio/puertos/salida/nota_repositorio_puerto';

interface NotaFila {
  id: string;
  cita_id: string;
  odontologo_id: string;
  contenido: string;
  creado_en: Date;
}

interface NotaDetalleFila extends NotaFila {
  paciente_id: string;
  paciente_nombre: string;
  paciente_dni: string;
  servicio: string | null;
  fecha_cita: Date;
}

interface PacienteConNotasFila {
  paciente_id: string;
  paciente_nombre: string;
  paciente_dni: string;
  total_notas: number;
  ultima_nota_en: Date;
}

export class NotaPostgresRepositorio implements NotaRepositorioPuerto {
  constructor(private readonly pool: Pool,private readonly cliente?:PoolClient) {}

  async guardar(nota: NotaClinica): Promise<void> {
    if(!this.cliente)return conTransaccion(this.pool,c=>new NotaPostgresRepositorio(this.pool,c).guardar(nota));
    await this.cliente.query(
      `INSERT INTO notas_clinicas (id, cita_id, odontologo_id, contenido, creado_en)
        VALUES ($1, $2, $3, $4, $5)`,
      [nota.id, nota.citaId, nota.odontologoId, nota.contenido, nota.creadoEn]
    );
  }

  async buscarPorId(id: string): Promise<NotaClinica | null> {
    const { rows } = await this.pool.query<NotaFila>(
      'SELECT * FROM notas_clinicas WHERE id=$1 AND eliminado_en IS NULL LIMIT 1',
      [id]
    );
    return rows.length > 0 ? this.aDominio(rows[0]) : null;
  }

  async actualizar(nota: NotaClinica): Promise<void> {
    if(!this.cliente)return conTransaccion(this.pool,c=>new NotaPostgresRepositorio(this.pool,c).actualizar(nota));
    await this.cliente.query(
      `UPDATE notas_clinicas SET contenido = $1 WHERE id = $2`,
      [nota.contenido, nota.id]
    );
  }

  async eliminar(id: string): Promise<void> {
    await conTransaccion(this.pool,c=>c.query('UPDATE notas_clinicas SET eliminado_en=now() WHERE id=$1 AND eliminado_en IS NULL',[id]));
  }

  async listarPorCita(citaId: string): Promise<NotaClinica[]> {
    const { rows } = await this.pool.query<NotaFila>(
      'SELECT * FROM notas_clinicas WHERE cita_id=$1 AND eliminado_en IS NULL ORDER BY creado_en ASC,id LIMIT $2 OFFSET $3',
      [citaId,...parametrosListado().slice(0,2)]
    );
    return rows.map((fila) => this.aDominio(fila));
  }

  async listarPorOdontologo(odontologoId: string): Promise<NotaClinicaDetalle[]> {
    const { rows } = await this.pool.query<NotaDetalleFila>(
      `SELECT n.*, c.paciente_id, c.servicio, c.fecha AS fecha_cita,
              u.nombres || ' ' || u.apellidos AS paciente_nombre, u.dni_ce AS paciente_dni
        FROM notas_clinicas n
        JOIN citas c ON c.id = n.cita_id
        JOIN usuarios u ON u.id = c.paciente_id
        WHERE n.odontologo_id = $1 AND n.eliminado_en IS NULL
        AND (u.nombres||' '||u.apellidos||' '||u.dni_ce||' '||coalesce(c.servicio,'')||' '||n.contenido) ILIKE $4
        ORDER BY n.creado_en DESC,n.id DESC LIMIT $2 OFFSET $3`,
      [odontologoId,...parametrosListado()]
    );
    return rows.map((fila) => this.aDetalle(fila));
  }

  async listarPacientesConNotas(odontologoId: string): Promise<PacienteConNotas[]> {
    const { rows } = await this.pool.query<PacienteConNotasFila>(
      `SELECT c.paciente_id,
              u.nombres || ' ' || u.apellidos AS paciente_nombre,
              u.dni_ce AS paciente_dni,
              COUNT(*)::int AS total_notas,
              MAX(n.creado_en) AS ultima_nota_en
        FROM notas_clinicas n
        JOIN citas c ON c.id = n.cita_id
        JOIN usuarios u ON u.id = c.paciente_id
        WHERE n.odontologo_id = $1 AND n.eliminado_en IS NULL
        AND (u.nombres||' '||u.apellidos||' '||u.dni_ce||' '||coalesce(n.contenido,'')) ILIKE $4
        GROUP BY c.paciente_id, u.nombres, u.apellidos, u.dni_ce
        ORDER BY paciente_nombre ASC, c.paciente_id ASC
        LIMIT $2 OFFSET $3`,
      [odontologoId,...parametrosListado()]
    );
    return rows.map((fila) => ({
      pacienteId: fila.paciente_id,
      pacienteNombre: fila.paciente_nombre,
      pacienteDni: fila.paciente_dni,
      totalNotas: fila.total_notas,
      ultimaNotaEn: new Date(fila.ultima_nota_en)
    }));
  }

  async listarPorPaciente(odontologoId: string, pacienteId: string): Promise<NotaClinicaDetalle[]> {
    const { rows } = await this.pool.query<NotaDetalleFila>(
      `SELECT n.*, c.paciente_id, c.servicio, c.fecha AS fecha_cita,
              u.nombres || ' ' || u.apellidos AS paciente_nombre, u.dni_ce AS paciente_dni
        FROM notas_clinicas n
        JOIN citas c ON c.id = n.cita_id
        JOIN usuarios u ON u.id = c.paciente_id
        WHERE n.odontologo_id = $1 AND c.paciente_id = $2 AND n.eliminado_en IS NULL
        ORDER BY n.creado_en DESC, n.id DESC`,
      [odontologoId, pacienteId]
    );
    return rows.map((fila) => this.aDetalle(fila));
  }

  private aDetalle(fila: NotaDetalleFila): NotaClinicaDetalle {
    return {
      ...this.aDominio(fila),
      pacienteId: fila.paciente_id,
      pacienteNombre: fila.paciente_nombre,
      pacienteDni: fila.paciente_dni,
      servicio: fila.servicio,
      fechaCita: new Date(fila.fecha_cita)
    };
  }

  private aDominio(fila: NotaFila): NotaClinica {
    return new NotaClinica(
      fila.id,
      fila.cita_id,
      fila.odontologo_id,
      fila.contenido,
      new Date(fila.creado_en)
    );
  }
}
