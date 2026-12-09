BEGIN;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS checkout_group_id text;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS quantity integer NOT NULL DEFAULT 1 CHECK (quantity >= 1);

ALTER TABLE orders
  DROP CONSTRAINT IF EXISTS orders_total_amount_check,
  ADD CONSTRAINT orders_total_amount_check CHECK (total_amount = product_price * quantity + shipping_fee);

ALTER TABLE orders
  DROP CONSTRAINT IF EXISTS orders_razorpay_order_id_key,
  DROP CONSTRAINT IF EXISTS orders_razorpay_payment_id_key;

CREATE INDEX IF NOT EXISTS orders_checkout_group_idx ON orders (checkout_group_id);

CREATE TABLE IF NOT EXISTS cart_items (
  user_id text NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  product_id text NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, product_id)
);

CREATE INDEX IF NOT EXISTS cart_items_user_created_idx ON cart_items (user_id, created_at);

CREATE TABLE IF NOT EXISTS wishlist_items (
  user_id text NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  product_id text NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, product_id)
);

CREATE INDEX IF NOT EXISTS wishlist_items_user_created_idx ON wishlist_items (user_id, created_at);

COMMIT;
