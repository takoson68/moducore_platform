-- 保留既有想吃程度 1～3；新增 4＝觀望，作為往後新項目的預設。
CREATE TABLE eatgomap_web_links_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  url TEXT NOT NULL,
  normalized_url TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  preview_image_url TEXT NOT NULL DEFAULT '',
  source_label TEXT NOT NULL DEFAULT '',
  intent_level INTEGER NOT NULL DEFAULT 4 CHECK (intent_level BETWEEN 1 AND 4),
  created_by INTEGER NOT NULL CHECK (created_by > 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
INSERT INTO eatgomap_web_links_new (id, url, normalized_url, title, note, preview_image_url, source_label, intent_level, created_by, created_at, updated_at)
SELECT id, url, normalized_url, title, note, preview_image_url, source_label, intent_level, created_by, created_at, updated_at
FROM eatgomap_web_links;

CREATE TABLE eatgomap_web_link_tags_backup AS SELECT link_id, tag FROM eatgomap_web_link_tags;
DROP TABLE eatgomap_web_link_tags;
DROP TABLE eatgomap_web_links;
ALTER TABLE eatgomap_web_links_new RENAME TO eatgomap_web_links;
CREATE TABLE eatgomap_web_link_tags (
  link_id INTEGER NOT NULL REFERENCES eatgomap_web_links (id) ON DELETE CASCADE,
  tag TEXT NOT NULL CHECK (length(tag) BETWEEN 1 AND 24),
  PRIMARY KEY (link_id, tag)
);
INSERT INTO eatgomap_web_link_tags (link_id, tag)
SELECT link_id, tag FROM eatgomap_web_link_tags_backup;
DROP TABLE eatgomap_web_link_tags_backup;
CREATE INDEX idx_eatgomap_web_link_tags_tag ON eatgomap_web_link_tags (tag);
