ALTER TABLE members ADD COLUMN catalog_instrument_id TEXT REFERENCES catalog_values(id) ON DELETE SET NULL;
ALTER TABLE members ADD COLUMN catalog_voice_id TEXT REFERENCES catalog_values(id) ON DELETE SET NULL;
ALTER TABLE members ADD COLUMN catalog_secondary_voice_id TEXT REFERENCES catalog_values(id) ON DELETE SET NULL;
ALTER TABLE files ADD COLUMN catalog_instrument_id TEXT REFERENCES catalog_values(id) ON DELETE SET NULL;
ALTER TABLE files ADD COLUMN catalog_voice_id TEXT REFERENCES catalog_values(id) ON DELETE SET NULL;

CREATE TRIGGER members_catalog_insert AFTER INSERT ON members FOR EACH ROW
BEGIN
  UPDATE members SET catalog_instrument_id = (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument))),
    catalog_voice_id = (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'voice' AND lower(trim(c.instrument)) = lower(trim(NEW.instrument))
    AND lower(trim(c.label)) = CASE WHEN lower(trim(NEW.instrument)) = 'bombardino'
      AND trim(NEW.voice) IN ('1°','2º') THEN substr(trim(NEW.voice),1,1) ELSE lower(trim(NEW.voice)) END
    AND trim(NEW.voice) <> '' AND (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument))) IS NOT NULL),
    catalog_secondary_voice_id = (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'voice' AND lower(trim(c.instrument)) = lower(trim(NEW.instrument))
    AND lower(trim(c.label)) = CASE WHEN lower(trim(NEW.instrument)) = 'bombardino'
      AND trim(NEW.secondary_voice) IN ('1°','2º') THEN substr(trim(NEW.secondary_voice),1,1) ELSE lower(trim(NEW.secondary_voice)) END
    AND trim(NEW.secondary_voice) <> '' AND (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument))) IS NOT NULL) WHERE id = NEW.id;
END;

CREATE TRIGGER members_catalog_update AFTER UPDATE OF instrument, voice, secondary_voice ON members FOR EACH ROW
BEGIN
  UPDATE members SET catalog_instrument_id = (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument))),
    catalog_voice_id = (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'voice' AND lower(trim(c.instrument)) = lower(trim(NEW.instrument))
    AND lower(trim(c.label)) = CASE WHEN lower(trim(NEW.instrument)) = 'bombardino'
      AND trim(NEW.voice) IN ('1°','2º') THEN substr(trim(NEW.voice),1,1) ELSE lower(trim(NEW.voice)) END
    AND trim(NEW.voice) <> '' AND (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument))) IS NOT NULL),
    catalog_secondary_voice_id = (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'voice' AND lower(trim(c.instrument)) = lower(trim(NEW.instrument))
    AND lower(trim(c.label)) = CASE WHEN lower(trim(NEW.instrument)) = 'bombardino'
      AND trim(NEW.secondary_voice) IN ('1°','2º') THEN substr(trim(NEW.secondary_voice),1,1) ELSE lower(trim(NEW.secondary_voice)) END
    AND trim(NEW.secondary_voice) <> '' AND (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument))) IS NOT NULL) WHERE id = NEW.id;
END;
UPDATE members SET instrument = instrument;

CREATE TRIGGER files_catalog_insert AFTER INSERT ON files FOR EACH ROW
BEGIN
  UPDATE files SET catalog_instrument_id = (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument))),
    catalog_voice_id = (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'voice' AND lower(trim(c.instrument)) = lower(trim(NEW.instrument))
    AND lower(trim(c.label)) = CASE WHEN lower(trim(NEW.instrument)) = 'bombardino'
      AND trim(NEW.voice) IN ('1°','2º') THEN substr(trim(NEW.voice),1,1) ELSE lower(trim(NEW.voice)) END
    AND trim(NEW.voice) <> '' AND (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument))) IS NOT NULL) WHERE id = NEW.id;
END;

CREATE TRIGGER files_catalog_update AFTER UPDATE OF instrument, voice ON files FOR EACH ROW
BEGIN
  UPDATE files SET catalog_instrument_id = (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument))),
    catalog_voice_id = (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'voice' AND lower(trim(c.instrument)) = lower(trim(NEW.instrument))
    AND lower(trim(c.label)) = CASE WHEN lower(trim(NEW.instrument)) = 'bombardino'
      AND trim(NEW.voice) IN ('1°','2º') THEN substr(trim(NEW.voice),1,1) ELSE lower(trim(NEW.voice)) END
    AND trim(NEW.voice) <> '' AND (SELECT CASE WHEN count(*) = 1 THEN min(c.id) END FROM catalog_values c WHERE c.kind = 'instrument' AND lower(trim(c.label)) = lower(trim(NEW.instrument))) IS NOT NULL) WHERE id = NEW.id;
END;
UPDATE files SET instrument = instrument WHERE work_id IS NOT NULL;
