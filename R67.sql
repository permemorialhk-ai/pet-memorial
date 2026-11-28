-- ============================================================
-- R67：數據追蹤 + GM 數據頁 + 可選帳戶登入
-- 在 Supabase → SQL Editor 貼上整段，撳 Run。可重複執行。
-- 只「新增」表同欄位（create ... if not exists / add column if not exists），
-- 唔會 update、delete、drop 或改動任何現有毛孩、禮物、訂單資料。
-- ============================================================

-- 1) events：站內行為事件（只記事件名、毛孩 ID、來源、裝置類型、時間；唔記 IP、唔記姓名／電郵／電話）
--    vid ＝ 瀏覽器隨機產生嘅匿名碼（同現有 pm_uid 一樣），只用嚟計「訪客數」同漏斗，唔可還原身份。
create table if not exists public.events (
  id          bigserial primary key,
  name        text not null,            -- enter_island / add_pet_start / add_pet_success / flower / candle / free_gift /
                                        -- paid_preview / trial / payment_success / share_click / share_visit / bind_click / bind_success
  slot        integer,                  -- 毛孩 ID（0 起；#0006 ＝ 5）；冇就留空
  source      text,                     -- direct / threads / instagram / facebook / whatsapp / invite / other
  device      text,                     -- mobile / tablet / desktop
  vid         text,                     -- 匿名訪客碼
  meta        jsonb,                    -- 少量附加：{platform}、{gift}、{amount} 等，唔會有個人資料
  created_at  timestamptz not null default now()
);
create index if not exists events_created_idx      on public.events (created_at desc);
create index if not exists events_name_created_idx on public.events (name, created_at desc);
create index if not exists events_slot_idx         on public.events (slot) where slot is not null;
alter table public.events enable row level security;          -- 只由伺服器（service key）讀寫
revoke all on public.events from anon, authenticated;

-- 2) pets.owner_user_id：綁定帳戶（Supabase Auth 用戶）。舊毛孩預設為空，照舊用瀏覽器主人金鑰。
--    用戶刪除帳戶時自動變返「未綁定」（on delete set null），毛孩本身唔會被刪。
alter table public.pets add column if not exists owner_user_id uuid references auth.users(id) on delete set null;
create index if not exists pets_owner_user_idx on public.pets (owner_user_id) where owner_user_id is not null;

-- 3) owner_devices：換手機登入後，為「已綁定帳戶嘅毛孩」發出新裝置專用金鑰（只存 SHA-256，唔存原文）
create table if not exists public.owner_devices (
  id          bigserial primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  slot        integer not null,
  key_hash    text not null,
  created_at  timestamptz not null default now(),
  unique (slot, key_hash)
);
create index if not exists owner_devices_user_idx on public.owner_devices (user_id);
alter table public.owner_devices enable row level security;
revoke all on public.owner_devices from anon, authenticated;

-- 4)（可選）events 資料保留期：90 日後清走，只留統計用嘅近期資料。要用先取消註解並自行排程。
-- delete from public.events where created_at < now() - interval '90 days';

notify pgrst, 'reload schema';

-- ============================================================
-- 執行後自我檢查（唯讀）：
--   select count(*) from public.events;                       -- 應為 0
--   select count(*) from public.pets where owner_user_id is not null;   -- 應為 0
--   select count(*) from public.pets;                         -- 應同執行前一樣
-- ============================================================
