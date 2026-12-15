CREATE TABLE IF NOT EXISTS product_whatsapp_click_events (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS product_whatsapp_click_events_created_idx
  ON product_whatsapp_click_events(created_at);

CREATE INDEX IF NOT EXISTS product_whatsapp_click_events_product_created_idx
  ON product_whatsapp_click_events(product_id, created_at);
