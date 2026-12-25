CREATE TABLE IF NOT EXISTS trade_in_device_catalogue (
  id text PRIMARY KEY,
  category text NOT NULL,
  brand text NOT NULL,
  model text NOT NULL,
  variant text NOT NULL,
  release_year integer,
  base_price integer CHECK (base_price > 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

ALTER TABLE trade_in_device_catalogue
  ALTER COLUMN base_price DROP NOT NULL;

ALTER TABLE trade_in_device_catalogue
  ADD COLUMN IF NOT EXISTS release_year integer;

CREATE UNIQUE INDEX IF NOT EXISTS trade_in_catalogue_device_unique
  ON trade_in_device_catalogue (category, brand, model, variant);

CREATE INDEX IF NOT EXISTS trade_in_catalogue_category_idx
  ON trade_in_device_catalogue (category);
