DO $$
DECLARE current_version integer;
BEGIN
  SELECT version INTO current_version FROM calvario.schema_version WHERE singleton = 1;
  IF current_version = 17 THEN RETURN; END IF;
  IF current_version IS DISTINCT FROM 16 THEN RAISE EXCEPTION 'La actualización requiere el esquema Calvario 16'; END IF;
  ALTER TABLE calvario.members ADD COLUMN catalog_instrument_id TEXT REFERENCES calvario.catalog_values(id) ON DELETE SET NULL;
  ALTER TABLE calvario.members ADD COLUMN catalog_voice_id TEXT REFERENCES calvario.catalog_values(id) ON DELETE SET NULL;
  ALTER TABLE calvario.members ADD COLUMN catalog_secondary_voice_id TEXT REFERENCES calvario.catalog_values(id) ON DELETE SET NULL;
  ALTER TABLE calvario.files ADD COLUMN catalog_instrument_id TEXT REFERENCES calvario.catalog_values(id) ON DELETE SET NULL;
  ALTER TABLE calvario.files ADD COLUMN catalog_voice_id TEXT REFERENCES calvario.catalog_values(id) ON DELETE SET NULL;
  UPDATE calvario.schema_version SET version = 17 WHERE singleton = 1;
END;
$$;

CREATE OR REPLACE FUNCTION calvario.link_members_catalog() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  NEW.catalog_instrument_id := (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM calvario.catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument)));
  NEW.catalog_voice_id := (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM calvario.catalog_values c WHERE c.kind = 'voice' AND lower(trim(c.instrument)) = lower(trim(NEW.instrument))
    AND lower(trim(c.label)) = CASE WHEN lower(trim(NEW.instrument)) = 'bombardino'
      AND trim(NEW.voice) IN ('1°','2º') THEN substr(trim(NEW.voice),1,1) ELSE lower(trim(NEW.voice)) END
    AND trim(NEW.voice) <> '' AND (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM calvario.catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument))) IS NOT NULL);
  NEW.catalog_secondary_voice_id := (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM calvario.catalog_values c WHERE c.kind = 'voice' AND lower(trim(c.instrument)) = lower(trim(NEW.instrument))
    AND lower(trim(c.label)) = CASE WHEN lower(trim(NEW.instrument)) = 'bombardino'
      AND trim(NEW.secondary_voice) IN ('1°','2º') THEN substr(trim(NEW.secondary_voice),1,1) ELSE lower(trim(NEW.secondary_voice)) END
    AND trim(NEW.secondary_voice) <> '' AND (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM calvario.catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument))) IS NOT NULL);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS members_catalog_assignment ON calvario.members;
CREATE TRIGGER members_catalog_assignment BEFORE INSERT OR UPDATE OF instrument, voice, secondary_voice
  ON calvario.members FOR EACH ROW EXECUTE FUNCTION calvario.link_members_catalog();
UPDATE calvario.members SET instrument = instrument;

CREATE OR REPLACE FUNCTION calvario.link_files_catalog() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  NEW.catalog_instrument_id := (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM calvario.catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument)));
  NEW.catalog_voice_id := (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM calvario.catalog_values c WHERE c.kind = 'voice' AND lower(trim(c.instrument)) = lower(trim(NEW.instrument))
    AND lower(trim(c.label)) = CASE WHEN lower(trim(NEW.instrument)) = 'bombardino'
      AND trim(NEW.voice) IN ('1°','2º') THEN substr(trim(NEW.voice),1,1) ELSE lower(trim(NEW.voice)) END
    AND trim(NEW.voice) <> '' AND (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM calvario.catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument))) IS NOT NULL);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS files_catalog_assignment ON calvario.files;
CREATE TRIGGER files_catalog_assignment BEFORE INSERT OR UPDATE OF instrument, voice
  ON calvario.files FOR EACH ROW EXECUTE FUNCTION calvario.link_files_catalog();
UPDATE calvario.files SET instrument = instrument WHERE work_id IS NOT NULL;
