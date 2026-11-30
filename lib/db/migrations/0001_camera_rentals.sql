BEGIN;

CREATE TABLE IF NOT EXISTS camera_rentals (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  specifications text[] NOT NULL DEFAULT ARRAY[]::text[],
  daily_rate integer NOT NULL CHECK (daily_rate > 0),
  images text[] NOT NULL DEFAULT ARRAY[]::text[],
  pickup_location text NOT NULL,
  availability_start date NOT NULL,
  availability_end date,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT camera_rentals_availability_range CHECK (
    availability_end IS NULL OR availability_end >= availability_start
  )
);

CREATE INDEX IF NOT EXISTS camera_rentals_active_idx ON camera_rentals (is_active);

CREATE TABLE IF NOT EXISTS camera_rental_bookings (
  id text PRIMARY KEY,
  rental_id text NOT NULL REFERENCES camera_rentals (id) ON DELETE RESTRICT,
  user_id text NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  customer_name text NOT NULL,
  phone text NOT NULL,
  address text NOT NULL,
  id_type text NOT NULL CHECK (id_type IN ('aadhaar', 'driving_license', 'voter_id', 'passport')),
  id_will_be_shown_at_pickup boolean NOT NULL DEFAULT false,
  pickup_at timestamptz NOT NULL,
  return_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'declined', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT camera_rental_booking_schedule CHECK (return_at > pickup_at)
);

CREATE INDEX IF NOT EXISTS camera_rental_bookings_rental_schedule_idx
  ON camera_rental_bookings (rental_id, pickup_at, return_at);
CREATE INDEX IF NOT EXISTS camera_rental_bookings_user_created_idx
  ON camera_rental_bookings (user_id, created_at);
CREATE INDEX IF NOT EXISTS camera_rental_bookings_status_idx
  ON camera_rental_bookings (status);

COMMIT;
