BEGIN;

CREATE TABLE IF NOT EXISTS product_videos (
  id text PRIMARY KEY,
  product_id text NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  video_url text NOT NULL UNIQUE,
  caption text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_videos_created_idx
  ON product_videos (created_at);
CREATE INDEX IF NOT EXISTS product_videos_product_idx
  ON product_videos (product_id);

CREATE TABLE IF NOT EXISTS product_video_likes (
  video_id text NOT NULL REFERENCES product_videos(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (video_id, user_id)
);

CREATE INDEX IF NOT EXISTS product_video_likes_user_idx
  ON product_video_likes (user_id);

CREATE TABLE IF NOT EXISTS product_video_comments (
  id text PRIMARY KEY,
  video_id text NOT NULL REFERENCES product_videos(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(trim(body)) BETWEEN 2 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_video_comments_video_created_idx
  ON product_video_comments (video_id, created_at);

COMMIT;
