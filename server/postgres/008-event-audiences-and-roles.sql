DO $$
DECLARE current_version integer;
BEGIN
  SELECT version INTO current_version FROM calvario.schema_version WHERE singleton = 1;
  IF current_version = 8 THEN RETURN; END IF;
  IF current_version IS DISTINCT FROM 7 THEN RAISE EXCEPTION 'La actualización requiere el esquema Calvario 7'; END IF;
  ALTER TABLE calvario.members DROP CONSTRAINT members_role_check;
  ALTER TABLE calvario.members ADD CONSTRAINT members_role_check CHECK (role IN ('musician','director','material_manager','voice_lead'));
  ALTER TABLE calvario.events ADD COLUMN restricted INTEGER NOT NULL DEFAULT 0 CHECK (restricted IN (0,1));
  ALTER TABLE calvario.events ADD COLUMN created_by TEXT REFERENCES calvario.members(id) ON DELETE SET NULL;
  CREATE TABLE calvario.event_members (
    event_id TEXT NOT NULL REFERENCES calvario.events(id) ON DELETE CASCADE,
    member_id TEXT NOT NULL REFERENCES calvario.members(id) ON DELETE CASCADE,
    PRIMARY KEY (event_id, member_id)
  );
  CREATE INDEX event_members_by_member ON calvario.event_members(member_id, event_id);
  UPDATE calvario.schema_version SET version = 8 WHERE singleton = 1;
END;
$$;
