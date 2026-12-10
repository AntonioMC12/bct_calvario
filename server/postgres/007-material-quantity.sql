DO $$
DECLARE current_version integer;
BEGIN
  SELECT version INTO current_version FROM calvario.schema_version WHERE singleton = 1;
  IF current_version = 7 THEN RETURN; END IF;
  IF current_version IS DISTINCT FROM 6 THEN RAISE EXCEPTION 'La actualización requiere el esquema Calvario 6'; END IF;
  ALTER TABLE calvario.material_items ADD COLUMN quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 10000);
  DROP INDEX calvario.material_current_loan;
  CREATE INDEX material_open_loans ON calvario.material_loans(item_id) WHERE returned_at IS NULL;
  UPDATE calvario.schema_version SET version = 7 WHERE singleton = 1;
END;
$$;
