-- 第 55 輪：修正 pets_slot_check，配合多層（樓層數同每層容量由程式控制）。喺 Supabase SQL Editor 執行。

-- 0.（可選）先睇而家嘅限制內容：
-- select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.pets'::regclass;

-- 1. 改寫限制：slot 只要係非負整數（0 起）
alter table public.pets drop constraint if exists pets_slot_check;
alter table public.pets add constraint pets_slot_check check (slot >= 0);

-- 2. 確保 slot 唯一（撞位時資料庫會拒絕第二個寫入，程式會顯示「呢個位啱啱有毛孩入住」）
create unique index if not exists pets_slot_unique_idx on public.pets (slot);
