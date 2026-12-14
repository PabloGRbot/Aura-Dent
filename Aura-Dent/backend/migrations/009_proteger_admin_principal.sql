CREATE OR REPLACE FUNCTION proteger_admin_principal()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF lower(trim(OLD.email)) = 'admingeneral@auradent.com' THEN
      RAISE EXCEPTION 'No se puede eliminar al administrador principal del sistema';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' AND lower(trim(OLD.email)) = 'admingeneral@auradent.com' THEN
    IF NEW.activo IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'No se puede desactivar al administrador principal del sistema';
    END IF;
    IF lower(trim(NEW.email)) <> 'admingeneral@auradent.com' THEN
      RAISE EXCEPTION 'No se puede cambiar el email del administrador principal del sistema';
    END IF;
    IF NEW.rol <> 'Administrador' THEN
      RAISE EXCEPTION 'No se puede cambiar el rol del administrador principal del sistema';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_proteger_admin_principal ON usuarios;
CREATE TRIGGER trg_proteger_admin_principal
BEFORE UPDATE OR DELETE ON usuarios
FOR EACH ROW
EXECUTE FUNCTION proteger_admin_principal();
