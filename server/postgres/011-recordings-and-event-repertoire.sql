DO $$
DECLARE current_version integer;
BEGIN
  SELECT version INTO current_version FROM calvario.schema_version WHERE singleton = 1;
  IF current_version = 11 THEN RETURN; END IF;
  IF current_version IS DISTINCT FROM 10 THEN RAISE EXCEPTION 'La actualización requiere el esquema Calvario 10'; END IF;
  CREATE TABLE calvario.work_recordings (
    work_id TEXT PRIMARY KEY REFERENCES calvario.works(id) ON DELETE CASCADE,
    youtube TEXT NOT NULL DEFAULT '',
    audio_name TEXT,
    audio_mime TEXT,
    content BYTEA,
    digest TEXT
  );
  CREATE TABLE calvario.event_repertoire (
    event_id TEXT NOT NULL REFERENCES calvario.events(id) ON DELETE CASCADE,
    work_id TEXT NOT NULL REFERENCES calvario.works(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    PRIMARY KEY (event_id, work_id),
    UNIQUE (event_id, position)
  );
  UPDATE calvario.schema_version SET version = 11 WHERE singleton = 1;
END;
$$;
