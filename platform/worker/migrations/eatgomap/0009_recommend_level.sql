-- 推薦指數：1 可以去、2 跟你說要去、3 必須去；只有推薦使用，新店探索為 NULL
ALTER TABLE eatgomap_place_marks ADD COLUMN level INTEGER CHECK (level IS NULL OR level BETWEEN 1 AND 3);

-- 既有推薦沒有等級，預設為「可以去」
UPDATE eatgomap_place_marks SET level = 1 WHERE kind = 'recommend' AND level IS NULL;
