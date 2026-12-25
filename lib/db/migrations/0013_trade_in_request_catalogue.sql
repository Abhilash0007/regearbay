ALTER TABLE trade_in_requests
  ADD COLUMN IF NOT EXISTS catalogue_device_id text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'trade_in_requests_catalogue_device_id_fkey'
      AND conrelid = 'trade_in_requests'::regclass
  ) THEN
    ALTER TABLE trade_in_requests
      ADD CONSTRAINT trade_in_requests_catalogue_device_id_fkey
      FOREIGN KEY (catalogue_device_id)
      REFERENCES trade_in_device_catalogue(id)
      ON DELETE SET NULL;
  END IF;
END
$$;
