CREATE TABLE work_recordings (
  work_id TEXT PRIMARY KEY REFERENCES works(id) ON DELETE CASCADE,
  youtube TEXT NOT NULL DEFAULT '',
  audio_name TEXT,
  audio_mime TEXT,
  content BLOB,
  digest TEXT
) STRICT;

CREATE TABLE event_repertoire (
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  PRIMARY KEY (event_id, work_id),
  UNIQUE (event_id, position)
) STRICT;
