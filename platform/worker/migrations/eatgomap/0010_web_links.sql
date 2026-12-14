-- 網路線索獨立於合作方地點收藏；兩人共用且可共同編輯。
CREATE TABLE IF NOT EXISTS eatgomap_web_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  url TEXT NOT NULL,
  normalized_url TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  preview_image_url TEXT NOT NULL DEFAULT '',
  source_label TEXT NOT NULL DEFAULT '',
  intent_level INTEGER NOT NULL DEFAULT 1 CHECK (intent_level BETWEEN 1 AND 3),
  created_by INTEGER NOT NULL CHECK (created_by > 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE TABLE IF NOT EXISTS eatgomap_web_link_tags (
  link_id INTEGER NOT NULL REFERENCES eatgomap_web_links (id) ON DELETE CASCADE,
  tag TEXT NOT NULL CHECK (length(tag) BETWEEN 1 AND 24),
  PRIMARY KEY (link_id, tag)
);
CREATE INDEX IF NOT EXISTS idx_eatgomap_web_link_tags_tag ON eatgomap_web_link_tags (tag);
