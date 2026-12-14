import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { conTransaccion } from './contexto_operacion';
import { ErrorAplicacion } from '../../../../compartido/error_aplicacion';
import {
  limpiarTextoOpcional,
  validarFechaNacimiento,
  validarTelefono
} from '../../../../compartido/validaciones_usuario';

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MIMES_ESTUDIO_PERMITIDOS = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf'
]);

export type Denticion = 'PERMANENTE' | 'TEMPORAL';
export type EstadoTratamiento = 'PLANIFICADO' | 'EN_CURSO' | 'COMPLETADO';
export type TipoEstudio = 'RADIOGRAFIA' | 'CONSENTIMIENTO' | 'OTRO';

export interface SolicitudAtencion {
  fechaAtencion: string;
  antecedentes?: string | null;
  diagnosticoBucal?: string | null;
  pronostico?: string | null;
  examenExtraoral?: string | null;
  examenIntraoral?: string | null;
  laboratorio?: string | null;
  observaciones?: string | null;
}

export interface SolicitudHallazgo {
  denticion: Denticion;
  pieza: string;
  hallazgo: string;
}

export interface SolicitudTratamiento {
  procedimiento: string;
  piezaDental?: string | null;
  precio: number;
  descripcionSesiones?: string | null;
}

export interface SolicitudEstudio {
  tratamientoId: string;
  tipo: TipoEstudio;
  titulo: string;
  archivoNombre: string;
  archivoMime: string;
  archivoContenido: string;
}

export interface SolicitudFiliacion {
  telefono: string;
  domicilio?: string | null;
  ocupacion?: string | null;
  estadoCivil?: string | null;
  fechaNacimiento?: string | null;
  alergias?: string | null;
  antecedentes?: string | null;
}

export class FichaClinicaPostgres {
  constructor(private readonly pool: Pool) {}

  private async asegurarPaciente(pacienteId: string) {
    const { rows } = await this.pool.query(
      `SELECT id, nombres, apellidos, email, dni_ce, fecha_nacimiento, alergias,
              telefono, domicilio, ocupacion, estado_civil, antecedentes, odontologo_asignado_id
       FROM usuarios WHERE id = $1 AND rol = 'Paciente' AND activo LIMIT 1`,
      [pacienteId]
    );
    if (!rows.length) {
      throw new ErrorAplicacion('Paciente no encontrado.', 'PACIENTE_NO_ENCONTRADO');
    }
    return rows[0];
  }

  async obtenerResumenOdontologo(odontologoId: string) {
    const [pacientesRes, citasRes, atencionesRes, tratamientosRes, proximasRes] = await Promise.all([
      this.pool.query(
        `SELECT count(*)::int total FROM usuarios WHERE activo AND rol='Paciente' AND odontologo_asignado_id=$1`,
        [odontologoId]
      ),
      this.pool.query(
        `SELECT count(*) FILTER (WHERE estado='CONFIRMADA')::int confirmadas,
                count(*) FILTER (WHERE estado='CONFIRMADA' AND (fecha AT TIME ZONE 'America/Lima')::date=(now() AT TIME ZONE 'America/Lima')::date)::int hoy,
                count(*) FILTER (WHERE estado='ATENDIDA')::int atendidas
         FROM citas WHERE odontologo_id=$1`,
        [odontologoId]
      ),
      this.pool.query(
        `SELECT count(*)::int total FROM atenciones_clinicas WHERE odontologo_id=$1`,
        [odontologoId]
      ),
      this.pool.query(
        `SELECT count(*) FILTER (WHERE estado IN ('PLANIFICADO','EN_CURSO'))::int activos,
                count(*) FILTER (WHERE estado='COMPLETADO')::int completados
         FROM tratamientos_paciente WHERE odontologo_id=$1`,
        [odontologoId]
      ),
      this.pool.query(
        `SELECT c.id, c.paciente_id, u.nombres||' '||u.apellidos paciente_nombre,
                u.dni_ce paciente_dni, c.fecha, c.servicio, c.estado
         FROM citas c
         JOIN usuarios u ON u.id = c.paciente_id
         WHERE c.odontologo_id=$1 AND c.estado='CONFIRMADA' AND c.fecha >= now() - interval '2 hours'
         ORDER BY c.fecha ASC LIMIT 5`,
        [odontologoId]
      )
    ]);

    return {
      pacientesAsignados: pacientesRes.rows[0].total,
      citasHoy: citasRes.rows[0].hoy,
      citasConfirmadas: citasRes.rows[0].confirmadas,
      citasAtendidas: citasRes.rows[0].atendidas,
      atencionesRegistradas: atencionesRes.rows[0].total,
      tratamientosActivos: tratamientosRes.rows[0].activos,
      tratamientosCompletados: tratamientosRes.rows[0].completados,
      proximasCitas: proximasRes.rows.map((r) => ({
        id: r.id,
        pacienteId: r.paciente_id,
        pacienteNombre: r.paciente_nombre,
        pacienteDni: r.paciente_dni,
        fecha: r.fecha,
        servicio: r.servicio,
        estado: r.estado
      }))
    };
  }

  async obtenerFichaPaciente(pacienteId: string) {
    const u = await this.asegurarPaciente(pacienteId);

    const [atencionesRes, odontogramaRes, tratamientosRes, estudiosRes] = await Promise.all([
      this.pool.query(
        `SELECT a.*, to_char(a.fecha_atencion, 'YYYY-MM-DD') AS fecha_atencion_iso,
                o.nombres||' '||o.apellidos odontologo_nombre
         FROM atenciones_clinicas a
         JOIN usuarios o ON o.id = a.odontologo_id
         WHERE a.paciente_id = $1
         ORDER BY a.fecha_atencion DESC, a.creado_en DESC`,
        [pacienteId]
      ),
      this.pool.query(
        `SELECT h.*, o.nombres||' '||o.apellidos odontologo_nombre
         FROM odontograma_hallazgos h
         JOIN usuarios o ON o.id = h.odontologo_id
         WHERE h.paciente_id = $1
         ORDER BY h.creado_en DESC`,
        [pacienteId]
      ),
      this.pool.query(
        `SELECT t.*, o.nombres||' '||o.apellidos odontologo_nombre
         FROM tratamientos_paciente t
         JOIN usuarios o ON o.id = t.odontologo_id
         WHERE t.paciente_id = $1
         ORDER BY t.creado_en DESC`,
        [pacienteId]
      ),
      this.pool.query(
        `SELECT e.id, e.paciente_id, e.tratamiento_id, e.odontologo_id, e.tipo, e.titulo,
                e.archivo_nombre, e.archivo_mime, e.creado_en,
                t.procedimiento, o.nombres||' '||o.apellidos odontologo_nombre
         FROM estudios_documentos e
         JOIN tratamientos_paciente t ON t.id = e.tratamiento_id
         JOIN usuarios o ON o.id = e.odontologo_id
         WHERE e.paciente_id = $1
         ORDER BY e.creado_en DESC`,
        [pacienteId]
      )
    ]);

    return {
      paciente: {
        id: u.id,
        historiaClinica: `HC-${String(u.id).slice(0, 6).toUpperCase()}`,
        nombres: u.nombres,
        apellidos: u.apellidos,
        email: u.email,
        dniCe: u.dni_ce,
        fechaNacimiento: u.fecha_nacimiento,
        alergias: u.alergias,
        telefono: u.telefono,
        domicilio: u.domicilio,
        ocupacion: u.ocupacion,
        estadoCivil: u.estado_civil,
        antecedentes: u.antecedentes,
        odontologoAsignadoId: u.odontologo_asignado_id
      },
      atenciones: atencionesRes.rows.map((r) => ({
        id: r.id,
        pacienteId: r.paciente_id,
        odontologoId: r.odontologo_id,
        odontologoNombre: r.odontologo_nombre,
        fechaAtencion: r.fecha_atencion_iso ?? r.fecha_atencion,
        antecedentes: r.antecedentes,
        diagnosticoBucal: r.diagnostico_bucal,
        pronostico: r.pronostico,
        examenExtraoral: r.examen_extraoral,
        examenIntraoral: r.examen_intraoral,
        laboratorio: r.laboratorio,
        observaciones: r.observaciones,
        creadoEn: r.creado_en
      })),
      odontograma: odontogramaRes.rows.map((r) => ({
        id: r.id,
        pacienteId: r.paciente_id,
        odontologoId: r.odontologo_id,
        odontologoNombre: r.odontologo_nombre,
        denticion: r.denticion as Denticion,
        pieza: r.pieza,
        hallazgo: r.hallazgo,
        creadoEn: r.creado_en
      })),
      tratamientos: tratamientosRes.rows.map((r) => ({
        id: r.id,
        pacienteId: r.paciente_id,
        odontologoId: r.odontologo_id,
        odontologoNombre: r.odontologo_nombre,
        procedimiento: r.procedimiento,
        piezaDental: r.pieza_dental,
        precio: Number(r.precio),
        descripcionSesiones: r.descripcion_sesiones,
        estado: r.estado as EstadoTratamiento,
        creadoEn: r.creado_en
      })),
      estudios: estudiosRes.rows.map((r) => ({
        id: r.id,
        pacienteId: r.paciente_id,
        tratamientoId: r.tratamiento_id,
        procedimiento: r.procedimiento,
        odontologoId: r.odontologo_id,
        odontologoNombre: r.odontologo_nombre,
        tipo: r.tipo as TipoEstudio,
        titulo: r.titulo,
        archivoNombre: r.archivo_nombre,
        archivoMime: r.archivo_mime,
        creadoEn: r.creado_en
      }))
    };
  }

  async actualizarFiliacion(pacienteId: string, datos: SolicitudFiliacion) {
    await this.asegurarPaciente(pacienteId);
    const telefono = validarTelefono(datos.telefono);
    const fechaNacimiento = validarFechaNacimiento(datos.fechaNacimiento);
    const domicilio = limpiarTextoOpcional(datos.domicilio, 200, 'Domicilio');
    const ocupacion = limpiarTextoOpcional(datos.ocupacion, 100, 'Ocupación');
    const estadoCivil = limpiarTextoOpcional(datos.estadoCivil, 30, 'Estado civil');
    const alergias = limpiarTextoOpcional(datos.alergias, 500, 'Alergias');
    await this.pool.query(
      `UPDATE usuarios
       SET telefono = $2,
           domicilio = $3,
           ocupacion = $4,
           estado_civil = $5,
           fecha_nacimiento = $6,
           alergias = $7,
           antecedentes = COALESCE($8, antecedentes)
       WHERE id = $1`,
      [
        pacienteId,
        telefono,
        domicilio,
        ocupacion,
        estadoCivil,
        fechaNacimiento,
        alergias,
        datos.antecedentes ?? null
      ]
    );
  }

  async registrarAtencion(pacienteId: string, odontologoId: string, datos: SolicitudAtencion) {
    await this.asegurarPaciente(pacienteId);
    const tieneContenido = [
      datos.diagnosticoBucal,
      datos.pronostico,
      datos.examenExtraoral,
      datos.examenIntraoral,
      datos.laboratorio,
      datos.observaciones
    ].some((v) => Boolean(v?.trim()));

    if (!tieneContenido) {
      throw new ErrorAplicacion(
        'Completa al menos un campo clínico (diagnóstico, examen u observaciones).',
        'DATOS_INVALIDOS'
      );
    }

    const id = randomUUID();
    const hoyLima = new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
    const fechaRaw = datos.fechaAtencion?.trim() || hoyLima;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaRaw)) {
      throw new ErrorAplicacion('La fecha de atención debe tener formato YYYY-MM-DD.', 'DATOS_INVALIDOS');
    }
    const [anio, mes, dia] = fechaRaw.split('-').map(Number);
    const fechaCheck = new Date(anio, mes - 1, dia);
    if (
      fechaCheck.getFullYear() !== anio ||
      fechaCheck.getMonth() !== mes - 1 ||
      fechaCheck.getDate() !== dia
    ) {
      throw new ErrorAplicacion('La fecha de atención no es válida.', 'DATOS_INVALIDOS');
    }
    if (anio < 1900) {
      throw new ErrorAplicacion('La fecha de atención debe ser posterior a 1900.', 'DATOS_INVALIDOS');
    }
    if (fechaRaw > hoyLima) {
      throw new ErrorAplicacion('La fecha de atención no puede ser futura.', 'DATOS_INVALIDOS');
    }

    await conTransaccion(this.pool, async (cliente) => {
      await cliente.query(
        `INSERT INTO atenciones_clinicas (
          id, paciente_id, odontologo_id, fecha_atencion, antecedentes,
          diagnostico_bucal, pronostico, examen_extraoral, examen_intraoral,
          laboratorio, observaciones
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          id,
          pacienteId,
          odontologoId,
          fechaRaw,
          datos.antecedentes ?? null,
          datos.diagnosticoBucal?.trim() || null,
          datos.pronostico?.trim() || null,
          datos.examenExtraoral?.trim() || null,
          datos.examenIntraoral?.trim() || null,
          datos.laboratorio?.trim() || null,
          datos.observaciones?.trim() || null
        ]
      );

      if (datos.antecedentes !== undefined) {
        await cliente.query(`UPDATE usuarios SET antecedentes = $2 WHERE id = $1`, [
          pacienteId,
          datos.antecedentes
        ]);
      }
    });

    return id;
  }

  async agregarHallazgo(pacienteId: string, odontologoId: string, datos: SolicitudHallazgo) {
    await this.asegurarPaciente(pacienteId);
    if (!['PERMANENTE', 'TEMPORAL'].includes(datos.denticion)) {
      throw new ErrorAplicacion('Dentición inválida.', 'DATOS_INVALIDOS');
    }
    const pieza = datos.pieza?.trim() ?? '';
    const hallazgo = datos.hallazgo?.trim() ?? '';
    if (!pieza || !hallazgo) {
      throw new ErrorAplicacion('Selecciona una pieza y describe el hallazgo.', 'DATOS_INVALIDOS');
    }
    if (pieza.length > 4) {
      throw new ErrorAplicacion('El código de pieza dental no puede exceder 4 caracteres.', 'DATOS_INVALIDOS');
    }
    if (hallazgo.length > 1000) {
      throw new ErrorAplicacion('El hallazgo no puede exceder 1000 caracteres.', 'DATOS_INVALIDOS');
    }
    const id = randomUUID();
    await this.pool.query(
      `INSERT INTO odontograma_hallazgos (id, paciente_id, odontologo_id, denticion, pieza, hallazgo)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, pacienteId, odontologoId, datos.denticion, pieza, hallazgo]
    );
    return id;
  }

  async eliminarHallazgo(hallazgoId: string) {
    const res = await this.pool.query(`DELETE FROM odontograma_hallazgos WHERE id = $1`, [hallazgoId]);
    if (!res.rowCount) {
      throw new ErrorAplicacion('Hallazgo no encontrado.', 'NO_ENCONTRADO');
    }
  }

  async agregarTratamiento(pacienteId: string, odontologoId: string, datos: SolicitudTratamiento) {
    await this.asegurarPaciente(pacienteId);
    const procedimiento = datos.procedimiento?.trim() ?? '';
    if (!procedimiento) {
      throw new ErrorAplicacion('Selecciona o ingresa un procedimiento.', 'DATOS_INVALIDOS');
    }
    if (procedimiento.length > 150) {
      throw new ErrorAplicacion('El nombre del procedimiento no puede exceder 150 caracteres.', 'DATOS_INVALIDOS');
    }
    const piezaDental = datos.piezaDental?.trim() || null;
    if (piezaDental && piezaDental.length > 20) {
      throw new ErrorAplicacion('La pieza dental no puede exceder 20 caracteres.', 'DATOS_INVALIDOS');
    }
    const precio = Number(datos.precio);
    if (!Number.isFinite(precio) || precio < 0) {
      throw new ErrorAplicacion('El precio debe ser un monto válido mayor o igual a 0.', 'DATOS_INVALIDOS');
    }
    const id = randomUUID();
    await this.pool.query(
      `INSERT INTO tratamientos_paciente (
        id, paciente_id, odontologo_id, procedimiento, pieza_dental, precio, descripcion_sesiones
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        id,
        pacienteId,
        odontologoId,
        procedimiento,
        piezaDental,
        precio,
        datos.descripcionSesiones?.trim() || null
      ]
    );
    return id;
  }

  async actualizarEstadoTratamiento(tratamientoId: string, estado: EstadoTratamiento) {
    if (!['PLANIFICADO', 'EN_CURSO', 'COMPLETADO'].includes(estado)) {
      throw new ErrorAplicacion('Estado de tratamiento inválido.', 'DATOS_INVALIDOS');
    }
    const res = await this.pool.query(
      `UPDATE tratamientos_paciente SET estado = $2 WHERE id = $1`,
      [tratamientoId, estado]
    );
    if (!res.rowCount) {
      throw new ErrorAplicacion('Tratamiento no encontrado.', 'NO_ENCONTRADO');
    }
  }

  async eliminarTratamiento(tratamientoId: string) {
    const res = await this.pool.query(`DELETE FROM tratamientos_paciente WHERE id = $1`, [tratamientoId]);
    if (!res.rowCount) {
      throw new ErrorAplicacion('Tratamiento no encontrado.', 'NO_ENCONTRADO');
    }
  }

  async agregarEstudio(pacienteId: string, odontologoId: string, datos: SolicitudEstudio) {
    await this.asegurarPaciente(pacienteId);
    if (!['RADIOGRAFIA', 'CONSENTIMIENTO', 'OTRO'].includes(datos.tipo)) {
      throw new ErrorAplicacion('Tipo de estudio inválido.', 'DATOS_INVALIDOS');
    }
    if (!ES_UUID.test(datos.tratamientoId)) {
      throw new ErrorAplicacion('El procedimiento seleccionado no es válido.', 'DATOS_INVALIDOS');
    }
    if (!datos.titulo?.trim() || !datos.archivoNombre?.trim() || !datos.archivoContenido?.trim()) {
      throw new ErrorAplicacion('Completa el título y adjunta un archivo válido.', 'DATOS_INVALIDOS');
    }
    const mime = datos.archivoMime?.trim().toLowerCase() ?? '';
    if (!MIMES_ESTUDIO_PERMITIDOS.has(mime)) {
      throw new ErrorAplicacion(
        'Formato no permitido. Solo se aceptan imágenes PNG, JPG, WEBP o PDF.',
        'DATOS_INVALIDOS'
      );
    }
    if (!datos.archivoContenido.startsWith(`data:${mime};base64,`)) {
      throw new ErrorAplicacion('El contenido del archivo no coincide con el formato declarado.', 'DATOS_INVALIDOS');
    }
    if (datos.archivoContenido.length > 7_500_000) {
      throw new ErrorAplicacion('El archivo supera el tamaño máximo permitido (5 MB).', 'DATOS_INVALIDOS');
    }

    const { rows: trRows } = await this.pool.query(
      `SELECT id FROM tratamientos_paciente WHERE id = $1 AND paciente_id = $2 LIMIT 1`,
      [datos.tratamientoId, pacienteId]
    );
    if (!trRows.length) {
      throw new ErrorAplicacion('El procedimiento seleccionado no pertenece a este paciente.', 'DATOS_INVALIDOS');
    }

    const id = randomUUID();
    await this.pool.query(
      `INSERT INTO estudios_documentos (
        id, paciente_id, tratamiento_id, odontologo_id, tipo, titulo,
        archivo_nombre, archivo_mime, archivo_contenido
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        id,
        pacienteId,
        datos.tratamientoId,
        odontologoId,
        datos.tipo,
        datos.titulo.trim().slice(0, 150),
        datos.archivoNombre.trim().slice(0, 150),
        mime,
        datos.archivoContenido
      ]
    );
    return id;
  }

  async obtenerEstudio(estudioId: string) {
    const { rows } = await this.pool.query(
      `SELECT id, titulo, archivo_nombre, archivo_mime, archivo_contenido
       FROM estudios_documentos WHERE id = $1 LIMIT 1`,
      [estudioId]
    );
    if (!rows.length) {
      throw new ErrorAplicacion('Documento no encontrado.', 'NO_ENCONTRADO');
    }
    return {
      id: rows[0].id,
      titulo: rows[0].titulo,
      archivoNombre: rows[0].archivo_nombre,
      archivoMime: rows[0].archivo_mime,
      archivoContenido: rows[0].archivo_contenido
    };
  }

  async eliminarEstudio(estudioId: string) {
    const res = await this.pool.query(`DELETE FROM estudios_documentos WHERE id = $1`, [estudioId]);
    if (!res.rowCount) {
      throw new ErrorAplicacion('Documento no encontrado.', 'NO_ENCONTRADO');
    }
  }
}
