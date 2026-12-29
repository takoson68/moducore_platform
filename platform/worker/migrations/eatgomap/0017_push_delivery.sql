-- 目前開始時間的設定時刻，用來判斷建立或改期時是否已不足 30 分鐘。
ALTER TABLE eatgomap_meetups ADD COLUMN start_set_at INTEGER NOT NULL DEFAULT 0;
UPDATE eatgomap_meetups SET start_set_at = updated_at;
-- 已成功送達的裝置編號，重試時不重複發送。
ALTER TABLE eatgomap_notifications ADD COLUMN push_done_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(push_done_json));
