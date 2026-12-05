DO $$
DECLARE current_version integer;
BEGIN
  SELECT version INTO current_version FROM calvario.schema_version WHERE singleton = 1;
  IF current_version = 10 THEN RETURN; END IF;
  IF current_version IS DISTINCT FROM 9 THEN RAISE EXCEPTION 'La actualización requiere el esquema Calvario 9'; END IF;
  ALTER TABLE calvario.members ADD COLUMN secondary_voice TEXT NOT NULL DEFAULT '';
  UPDATE calvario.schema_version SET version = 10 WHERE singleton = 1;
END;
$$;
