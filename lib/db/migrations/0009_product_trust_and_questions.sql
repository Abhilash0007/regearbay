BEGIN;

ALTER TABLE "user"
  ADD COLUMN IF NOT EXISTS is_seller_verified boolean NOT NULL DEFAULT false;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS device_test_results jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS product_questions (
  id text PRIMARY KEY,
  product_id text NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  asker_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  question text NOT NULL CHECK (length(trim(question)) BETWEEN 5 AND 500),
  answer text CHECK (answer IS NULL OR length(trim(answer)) BETWEEN 2 AND 1000),
  answered_by_id text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz
);

CREATE INDEX IF NOT EXISTS product_questions_product_created_idx
  ON product_questions (product_id, created_at DESC);

COMMIT;
