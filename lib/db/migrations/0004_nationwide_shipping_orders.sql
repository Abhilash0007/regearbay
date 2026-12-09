BEGIN;

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS shipping_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS shipping_fee integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS handling_days integer NOT NULL DEFAULT 2;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'products_shipping_fee_check' AND conrelid = 'products'::regclass
  ) THEN
    ALTER TABLE products ADD CONSTRAINT products_shipping_fee_check CHECK (shipping_fee >= 0);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'products_handling_days_check' AND conrelid = 'products'::regclass
  ) THEN
    ALTER TABLE products ADD CONSTRAINT products_handling_days_check CHECK (handling_days BETWEEN 1 AND 30);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS orders (
  id text PRIMARY KEY,
  product_id text NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
  buyer_id text NOT NULL REFERENCES "user" (id) ON DELETE RESTRICT,
  seller_id text NOT NULL REFERENCES "user" (id) ON DELETE RESTRICT,
  product_title text NOT NULL,
  product_price bigint NOT NULL CHECK (product_price > 0),
  shipping_fee bigint NOT NULL CHECK (shipping_fee >= 0),
  total_amount bigint NOT NULL CHECK (total_amount = product_price + shipping_fee),
  status text NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN ('pending_payment', 'payment_successful', 'seller_confirmation', 'preparing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'refund_pending', 'refunded')),
  payment_status text NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'successful', 'failed', 'refunded', 'expired')),
  refund_requested boolean NOT NULL DEFAULT false,
  razorpay_order_id text UNIQUE,
  razorpay_payment_id text UNIQUE,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text NOT NULL,
  address_line_1 text NOT NULL,
  address_line_2 text,
  city text NOT NULL,
  state text NOT NULL,
  pincode text NOT NULL CHECK (pincode ~ '^[0-9]{6}$'),
  handling_days integer NOT NULL CHECK (handling_days BETWEEN 1 AND 30),
  courier_name text,
  tracking_number text,
  tracking_url text,
  reserved_until timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS orders_buyer_created_idx ON orders (buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_seller_created_idx ON orders (seller_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders (status);

CREATE UNIQUE INDEX IF NOT EXISTS orders_active_product_idx ON orders (product_id)
  WHERE status IN ('pending_payment', 'payment_successful', 'seller_confirmation', 'preparing', 'shipped', 'out_for_delivery', 'delivered');

CREATE TABLE IF NOT EXISTS payment_webhook_events (
  id text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMIT;
