-- eatGoMap 店的附加屬性：每間店一筆（合作方 Place id），各功能是它的屬性
CREATE TABLE IF NOT EXISTS eatgomap_place_extras (
  place_id INTEGER PRIMARY KEY NOT NULL CHECK (place_id > 0),
  extra TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(extra)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- 誰對這間店標了想吃或推薦，每人每種最多一筆
CREATE TABLE IF NOT EXISTS eatgomap_place_marks (
  place_id INTEGER NOT NULL REFERENCES eatgomap_place_extras (place_id),
  user_id INTEGER NOT NULL CHECK (user_id > 0),
  kind TEXT NOT NULL CHECK (kind IN ('want', 'recommend')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (place_id, user_id, kind)
);

CREATE INDEX IF NOT EXISTS idx_eatgomap_place_marks_created ON eatgomap_place_marks (created_at);
