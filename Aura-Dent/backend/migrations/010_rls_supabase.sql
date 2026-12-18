ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE citas ENABLE ROW LEVEL SECURITY;
ALTER TABLE pagos ENABLE ROW LEVEL SECURITY;
ALTER TABLE configuracion ENABLE ROW LEVEL SECURITY;
ALTER TABLE notas_clinicas ENABLE ROW LEVEL SECURITY;
ALTER TABLE comprobantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE series_comprobante ENABLE ROW LEVEL SECURITY;
ALTER TABLE migraciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE devoluciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE eventos_cita ENABLE ROW LEVEL SECURITY;
ALTER TABLE aceptaciones_politica ENABLE ROW LEVEL SECURITY;
ALTER TABLE atenciones_clinicas ENABLE ROW LEVEL SECURITY;
ALTER TABLE odontograma_hallazgos ENABLE ROW LEVEL SECURITY;
ALTER TABLE tratamientos_paciente ENABLE ROW LEVEL SECURITY;
ALTER TABLE estudios_documentos ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tabla TEXT;
  tablas TEXT[] := ARRAY[
    'usuarios',
    'citas',
    'pagos',
    'configuracion',
    'notas_clinicas',
    'comprobantes',
    'series_comprobante',
    'migraciones',
    'devoluciones',
    'eventos_cita',
    'aceptaciones_politica',
    'atenciones_clinicas',
    'odontograma_hallazgos',
    'tratamientos_paciente',
    'estudios_documentos'
  ];
  rol TEXT;
BEGIN
  FOREACH rol IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = rol) THEN
      FOREACH tabla IN ARRAY tablas LOOP
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', tabla, rol);
      END LOOP;
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', rol);
    END IF;
  END LOOP;
END
$$;
