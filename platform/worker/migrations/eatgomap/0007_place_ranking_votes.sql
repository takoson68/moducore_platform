-- 店是否在排行：由誰、何時加入（NULL 表示不在排行）
ALTER TABLE eatgomap_place_extras ADD COLUMN ranked_by INTEGER;
ALTER TABLE eatgomap_place_extras ADD COLUMN ranked_at TEXT;

-- 記名投票：每人對每間店的票數，0 票以刪除該列表示
CREATE TABLE IF NOT EXISTS eatgomap_place_votes (
  place_id INTEGER NOT NULL REFERENCES eatgomap_place_extras (place_id),
  user_id INTEGER NOT NULL CHECK (user_id > 0),
  votes INTEGER NOT NULL CHECK (votes >= 1),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (place_id, user_id)
);

-- 可調整的規則參數，Worker 讀取後檢查；調整數值不需 Migration
CREATE TABLE IF NOT EXISTS eatgomap_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL CHECK (json_valid(value)),
  updated_by INTEGER,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO eatgomap_settings (key, value) VALUES ('voting', '{"votes_per_user":20,"max_votes_per_place":5}') ON CONFLICT(key) DO NOTHING;
