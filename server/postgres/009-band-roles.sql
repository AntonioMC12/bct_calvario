DO $$
DECLARE current_version integer;
BEGIN
  SELECT version INTO current_version FROM calvario.schema_version WHERE singleton = 1;
  IF current_version = 9 THEN RETURN; END IF;
  IF current_version IS DISTINCT FROM 8 THEN RAISE EXCEPTION 'La actualización requiere el esquema Calvario 8'; END IF;
  ALTER TABLE calvario.members DROP CONSTRAINT members_role_check;
  UPDATE calvario.members SET role = 'musical_director' WHERE role = 'voice_lead';
  ALTER TABLE calvario.members ADD CONSTRAINT members_role_check CHECK (role IN (
    'musician','director','musical_director','treasurer','personnel_manager','material_manager','communications','other'
  ));
  UPDATE calvario.schema_version SET version = 9 WHERE singleton = 1;
END;
$$;
