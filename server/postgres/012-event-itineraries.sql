DO $$
DECLARE current_version integer;
BEGIN
  SELECT version INTO current_version FROM calvario.schema_version WHERE singleton = 1;
  IF current_version = 12 THEN RETURN; END IF;
  IF current_version IS DISTINCT FROM 11 THEN RAISE EXCEPTION 'La actualización requiere el esquema Calvario 11'; END IF;
  CREATE TABLE calvario.event_itineraries (
    event_id TEXT PRIMARY KEY REFERENCES calvario.events(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    content TEXT NOT NULL
  );
  UPDATE calvario.schema_version SET version = 12 WHERE singleton = 1;
END;
$$;
