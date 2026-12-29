-- 網路收集與地圖收藏的對應，一篇文章可對應多家店。place_id 為合作方收藏編號，不保存店名與地址。
CREATE TABLE eatgomap_web_link_places (
  link_id INTEGER NOT NULL REFERENCES eatgomap_web_links (id) ON DELETE CASCADE,
  place_id INTEGER NOT NULL CHECK (place_id > 0),
  created_by INTEGER NOT NULL CHECK (created_by > 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (link_id, place_id)
);
