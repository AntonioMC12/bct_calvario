DO $$
DECLARE current_version integer;
BEGIN
  SELECT version INTO current_version FROM calvario.schema_version WHERE singleton = 1;
  IF current_version = 14 THEN RETURN; END IF;
  IF current_version IS DISTINCT FROM 13 THEN RAISE EXCEPTION 'La actualización requiere el esquema Calvario 13'; END IF;
  CREATE TABLE calvario.score_audio (
    file_id TEXT PRIMARY KEY REFERENCES calvario.files(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('queued','running','review','published','failed')),
    revision TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    expires_at BIGINT,
    audio_mime TEXT,
    content BYTEA,
    musicxml BYTEA,
    CHECK ((status = 'running') = (expires_at IS NOT NULL)),
    CHECK ((status IN ('review','published')) = (content IS NOT NULL AND audio_mime IS NOT NULL))
  );
  CREATE INDEX score_audio_queue ON calvario.score_audio(status, updated_at) WHERE status IN ('queued','running');
  UPDATE calvario.schema_version SET version = 14 WHERE singleton = 1;
END;
$$;
