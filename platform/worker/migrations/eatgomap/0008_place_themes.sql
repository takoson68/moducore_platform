-- 使用者自行新增的主題，名稱不分大小寫唯一
CREATE TABLE IF NOT EXISTS eatgomap_themes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(trim(name)) BETWEEN 1 AND 20),
  created_by INTEGER NOT NULL CHECK (created_by > 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 店與主題的對應，一間店可有多個主題
CREATE TABLE IF NOT EXISTS eatgomap_place_themes (
  place_id INTEGER NOT NULL REFERENCES eatgomap_place_extras (place_id),
  theme_id INTEGER NOT NULL REFERENCES eatgomap_themes (id),
  added_by INTEGER NOT NULL CHECK (added_by > 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (place_id, theme_id)
);

CREATE INDEX IF NOT EXISTS idx_eatgomap_place_themes_theme ON eatgomap_place_themes (theme_id);
