DO $$
DECLARE current_version integer;
BEGIN
  SELECT version INTO current_version FROM calvario.schema_version WHERE singleton = 1;
  IF current_version = 15 THEN RETURN; END IF;
  IF current_version IS DISTINCT FROM 14 THEN RAISE EXCEPTION 'La actualización requiere el esquema Calvario 14'; END IF;
  ALTER TABLE calvario.members
    ADD COLUMN profile_given_name TEXT NOT NULL DEFAULT '',
    ADD COLUMN profile_family_name TEXT NOT NULL DEFAULT '',
    ADD COLUMN profile_address TEXT NOT NULL DEFAULT '',
    ADD COLUMN profile_phone TEXT NOT NULL DEFAULT '',
    ADD COLUMN profile_nickname TEXT NOT NULL DEFAULT '',
    ADD COLUMN profile_photo TEXT NOT NULL DEFAULT '';
  UPDATE calvario.schema_version SET version = 15 WHERE singleton = 1;
END;
$$;
