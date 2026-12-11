DO $$
DECLARE current_version integer;
BEGIN
  SELECT version INTO current_version FROM calvario.schema_version WHERE singleton = 1;
  IF current_version = 13 THEN RETURN; END IF;
  IF current_version IS DISTINCT FROM 12 THEN RAISE EXCEPTION 'La actualización requiere el esquema Calvario 12'; END IF;
  CREATE TABLE calvario.notice_content (
    notice_id TEXT PRIMARY KEY REFERENCES calvario.notices(id) ON DELETE CASCADE,
    markup TEXT,
    poll TEXT
  );
  CREATE TABLE calvario.notice_votes (
    notice_id TEXT NOT NULL REFERENCES calvario.notice_content(notice_id) ON DELETE CASCADE,
    member_id TEXT NOT NULL,
    choices TEXT NOT NULL,
    PRIMARY KEY (notice_id, member_id),
    FOREIGN KEY (notice_id, member_id) REFERENCES calvario.inbox(notice_id, member_id) ON DELETE CASCADE
  );
  CREATE INDEX notices_author ON calvario.notices(author_id);
  UPDATE calvario.schema_version SET version = 13 WHERE singleton = 1;
END;
$$;
