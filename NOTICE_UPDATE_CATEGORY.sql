-- 紀念島通告新增分類：一般通告／最近更新項目
-- 在 Supabase SQL Editor 執行一次即可；舊通告會自動歸類為「紀念島通告」。
alter table notices
  add column if not exists category text not null default 'notice';

alter table notices
  drop constraint if exists notices_category_check;

alter table notices
  add constraint notices_category_check
  check (category in ('notice', 'update'));
