BEGIN;

ALTER TABLE products DROP CONSTRAINT IF EXISTS products_status_check;
ALTER TABLE products
  ADD CONSTRAINT products_status_check
  CHECK (status = ANY (ARRAY['active', 'out_of_stock', 'sold', 'draft', 'pending', 'rejected']::text[]));

COMMIT;
