-- 未填結束時間的聚會改為開始後 1 小時轉入歷史，既有聚會一併套用。
UPDATE eatgomap_meetups SET archive_at = start_at + 3600000 WHERE end_at IS NULL;
