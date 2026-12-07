CREATE TABLE IF NOT EXISTS atenciones_clinicas (
  id UUID PRIMARY KEY,
  paciente_id UUID NOT NULL REFERENCES usuarios(id),
  odontologo_id UUID NOT NULL REFERENCES usuarios(id),
  fecha_atencion DATE NOT NULL DEFAULT CURRENT_DATE,
  antecedentes TEXT,
  diagnostico_bucal TEXT,
  pronostico TEXT,
  examen_extraoral TEXT,
  examen_intraoral TEXT,
  laboratorio TEXT,
  observaciones TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_atenciones_paciente
  ON atenciones_clinicas(paciente_id, fecha_atencion DESC, creado_en DESC);

CREATE TABLE IF NOT EXISTS odontograma_hallazgos (
  id UUID PRIMARY KEY,
  paciente_id UUID NOT NULL REFERENCES usuarios(id),
  odontologo_id UUID NOT NULL REFERENCES usuarios(id),
  denticion VARCHAR(15) NOT NULL CHECK (denticion IN ('PERMANENTE', 'TEMPORAL')),
  pieza VARCHAR(4) NOT NULL,
  hallazgo TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_odontograma_paciente
  ON odontograma_hallazgos(paciente_id, denticion, pieza);

CREATE TABLE IF NOT EXISTS tratamientos_paciente (
  id UUID PRIMARY KEY,
  paciente_id UUID NOT NULL REFERENCES usuarios(id),
  odontologo_id UUID NOT NULL REFERENCES usuarios(id),
  procedimiento VARCHAR(150) NOT NULL,
  pieza_dental VARCHAR(20),
  precio NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (precio >= 0),
  descripcion_sesiones TEXT,
  estado VARCHAR(20) NOT NULL DEFAULT 'PLANIFICADO' CHECK (estado IN ('PLANIFICADO', 'EN_CURSO', 'COMPLETADO')),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tratamientos_paciente
  ON tratamientos_paciente(paciente_id, creado_en DESC);

CREATE TABLE IF NOT EXISTS estudios_documentos (
  id UUID PRIMARY KEY,
  paciente_id UUID NOT NULL REFERENCES usuarios(id),
  tratamiento_id UUID NOT NULL REFERENCES tratamientos_paciente(id) ON DELETE CASCADE,
  odontologo_id UUID NOT NULL REFERENCES usuarios(id),
  tipo VARCHAR(30) NOT NULL CHECK (tipo IN ('RADIOGRAFIA', 'CONSENTIMIENTO', 'OTRO')),
  titulo VARCHAR(150) NOT NULL,
  archivo_nombre VARCHAR(255) NOT NULL,
  archivo_mime VARCHAR(100) NOT NULL,
  archivo_contenido TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_estudios_paciente
  ON estudios_documentos(paciente_id, creado_en DESC);
