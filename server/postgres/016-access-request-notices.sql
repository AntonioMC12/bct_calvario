DO $$
DECLARE current_version integer;
BEGIN
  SELECT version INTO current_version FROM calvario.schema_version WHERE singleton = 1;
  IF current_version = 16 THEN RETURN; END IF;
  IF current_version IS DISTINCT FROM 15 THEN RAISE EXCEPTION 'La actualización requiere el esquema Calvario 15'; END IF;
  ALTER TABLE calvario.notice_content ADD COLUMN kind TEXT NOT NULL DEFAULT 'message'
    CHECK (kind IN ('message','access_request'));
  UPDATE calvario.schema_version SET version = 16 WHERE singleton = 1;
END;
$$;
