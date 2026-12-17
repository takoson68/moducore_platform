ALTER TABLE eatgomap_web_links ADD COLUMN preview_description TEXT NOT NULL DEFAULT '';
ALTER TABLE eatgomap_web_links ADD COLUMN preview_title TEXT NOT NULL DEFAULT '';
ALTER TABLE eatgomap_web_links ADD COLUMN needs_preview INTEGER NOT NULL DEFAULT 0 CHECK (needs_preview IN (0, 1));
UPDATE eatgomap_web_links SET needs_preview=1 WHERE preview_image_url='';
