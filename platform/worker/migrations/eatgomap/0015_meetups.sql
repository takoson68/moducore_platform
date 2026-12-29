-- 聚會單表。時間一律為 UTC 毫秒，timezone 保留約定當地時區，彈性內容放 details_json。
-- last_request_id 供重送辨識，也讓同批通知只在本次異動成功時寫入。
CREATE TABLE eatgomap_meetups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_by INTEGER NOT NULL CHECK (created_by > 0),
  updated_by INTEGER NOT NULL CHECK (updated_by > 0),
  start_at INTEGER NOT NULL,
  end_at INTEGER CHECK (end_at IS NULL OR end_at > start_at),
  archive_at INTEGER NOT NULL CHECK (archive_at > start_at),
  timezone TEXT NOT NULL CHECK (length(timezone) BETWEEN 1 AND 64),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  favorite_id INTEGER CHECK (favorite_id IS NULL OR favorite_id > 0),
  latitude REAL CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude REAL CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  details_json TEXT NOT NULL CHECK (json_valid(details_json)),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  calendar_sequence INTEGER NOT NULL DEFAULT 0 CHECK (calendar_sequence >= 0),
  create_request_id TEXT NOT NULL UNIQUE,
  last_request_id TEXT NOT NULL,
  cancelled_by INTEGER,
  cancelled_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK ((latitude IS NULL) = (longitude IS NULL)),
  CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL AND cancelled_by IS NOT NULL))
);
CREATE INDEX eatgomap_meetups_status_archive ON eatgomap_meetups (status, archive_at);
CREATE INDEX eatgomap_meetups_start ON eatgomap_meetups (start_at, id);

-- 共用通知。category 與 subject_id 指向來源，第二階段留言沿用同表。
CREATE TABLE eatgomap_notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL CHECK (category IN ('meetup', 'comment')),
  type TEXT NOT NULL CHECK (length(type) BETWEEN 1 AND 32),
  subject_id INTEGER NOT NULL CHECK (subject_id > 0),
  place_id INTEGER,
  recipient_id INTEGER NOT NULL CHECK (recipient_id > 0),
  actor_id INTEGER,
  payload_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(payload_json)),
  dedupe_key TEXT NOT NULL UNIQUE,
  push_state TEXT NOT NULL DEFAULT 'pending' CHECK (push_state IN ('pending', 'sent', 'failed', 'skipped')),
  push_attempts INTEGER NOT NULL DEFAULT 0,
  push_after INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE INDEX eatgomap_notifications_recipient ON eatgomap_notifications (recipient_id, read_at, id);
CREATE INDEX eatgomap_notifications_push ON eatgomap_notifications (push_state, push_after);

-- 每次安裝一筆。session_hash 對應登入紀錄，登出或換人後不得再發送。
CREATE TABLE eatgomap_push_subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL CHECK (user_id > 0),
  session_hash TEXT NOT NULL CHECK (length(session_hash) = 64),
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  failure_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX eatgomap_push_subscriptions_user ON eatgomap_push_subscriptions (user_id);

-- 每人一個行事曆訂閱，只保存密鑰摘要。停用時清空 token_hash。
CREATE TABLE eatgomap_calendar_feeds (
  user_id INTEGER PRIMARY KEY CHECK (user_id > 0),
  token_hash TEXT UNIQUE CHECK (token_hash IS NULL OR length(token_hash) = 64),
  include_note INTEGER NOT NULL DEFAULT 0 CHECK (include_note IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
