BEGIN;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS ownership_type text NOT NULL DEFAULT 'pre_owned',
  ADD COLUMN IF NOT EXISTS bill_available boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS box_available boolean NOT NULL DEFAULT false;

COMMIT;
