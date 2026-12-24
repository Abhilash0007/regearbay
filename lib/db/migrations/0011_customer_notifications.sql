ALTER TABLE "user"
  ADD COLUMN IF NOT EXISTS phone text;

WITH known_phones AS (
  SELECT buyer_id AS user_id, customer_phone AS phone, created_at AS recorded_at
  FROM orders
  UNION ALL
  SELECT user_id, customer_phone, created_at
  FROM trade_in_requests
  UNION ALL
  SELECT user_id, phone, created_at
  FROM camera_rental_bookings
), latest_phone AS (
  SELECT DISTINCT ON (user_id) user_id, NULLIF(BTRIM(phone), '') AS phone
  FROM known_phones
  WHERE NULLIF(BTRIM(phone), '') IS NOT NULL
  ORDER BY user_id, recorded_at DESC
)
UPDATE "user" AS account
SET phone = latest_phone.phone
FROM latest_phone
WHERE account.id = latest_phone.user_id
  AND account.phone IS NULL;

ALTER TABLE notifications
  ALTER COLUMN listing_id DROP NOT NULL;

ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS image_url text;

CREATE INDEX IF NOT EXISTS notifications_user_created_idx
  ON notifications (user_id, created_at DESC);
