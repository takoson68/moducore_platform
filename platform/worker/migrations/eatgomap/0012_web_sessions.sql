-- 僅網路收集使用。撤銷時清空使用者，阻止進行中的驗證重新建立同一筆授權。
CREATE TABLE eatgomap_web_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL CHECK(length(token_hash) = 64),
  user_id INTEGER CHECK(user_id IS NULL OR user_id > 0),
  expires_at INTEGER NOT NULL
);
CREATE INDEX eatgomap_web_sessions_expiry ON eatgomap_web_sessions(expires_at);
