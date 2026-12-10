CREATE TABLE score_audio (
  file_id TEXT PRIMARY KEY REFERENCES files(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('queued','running','review','published','failed')),
  revision TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  expires_at INTEGER,
  audio_mime TEXT,
  content BLOB,
  musicxml BLOB,
  CHECK ((status = 'running') = (expires_at IS NOT NULL)),
  CHECK ((status IN ('review','published')) = (content IS NOT NULL AND audio_mime IS NOT NULL))
) STRICT;
CREATE INDEX score_audio_queue ON score_audio(status, updated_at) WHERE status IN ('queued','running');
