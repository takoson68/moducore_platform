-- 共用通行碼。通行碼存於 Worker Secret，這裡只記錄已通過的登入與裝置摘要。
ALTER TABLE eatgomap_web_sessions ADD COLUMN verified_at INTEGER;

CREATE TABLE eatgomap_trusted_devices (
  token_hash TEXT PRIMARY KEY NOT NULL CHECK (length(token_hash) = 64),
  created_at INTEGER NOT NULL
);

CREATE TABLE eatgomap_passcode_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX eatgomap_passcode_attempts_time ON eatgomap_passcode_attempts (created_at);
