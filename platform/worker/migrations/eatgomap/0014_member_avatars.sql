-- 移除後保留版本，避免舊分頁覆寫。
CREATE TABLE eatgomap_member_avatars (
  user_id INTEGER PRIMARY KEY CHECK (user_id > 0),
  version INTEGER NOT NULL CHECK (version > 0),
  image BLOB CHECK (image IS NULL OR length(image) BETWEEN 1 AND 500000)
);
