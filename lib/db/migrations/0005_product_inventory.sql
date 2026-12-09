BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'products'
      AND column_name = 'stock_count'
  ) THEN
    ALTER TABLE products ADD COLUMN stock_count integer NOT NULL DEFAULT 1;
    UPDATE products SET stock_count = 0 WHERE status IN ('sold', 'out_of_stock');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'products_stock_count_check' AND conrelid = 'products'::regclass
  ) THEN
    ALTER TABLE products ADD CONSTRAINT products_stock_count_check CHECK (stock_count >= 0);
  END IF;
END $$;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS stock_deducted boolean NOT NULL DEFAULT false;

DROP INDEX IF EXISTS orders_active_product_idx;
CREATE UNIQUE INDEX orders_active_product_idx ON orders (product_id)
  WHERE status = 'pending_payment';

COMMIT;
