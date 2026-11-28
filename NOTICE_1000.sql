-- 第 41 輪：通告字數上限 120 → 1000（Supabase SQL Editor 執行一次）
alter table notices drop constraint if exists notices_body_check;
alter table notices add constraint notices_body_check check (char_length(body) <= 1000);
