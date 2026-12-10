ALTER TABLE material_items ADD COLUMN quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 10000);
DROP INDEX material_current_loan;
CREATE INDEX material_open_loans ON material_loans(item_id) WHERE returned_at IS NULL;
