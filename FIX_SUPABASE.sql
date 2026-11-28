-- 補齊所有新欄位／表（可重覆執行，已存在就略過）
alter table pets  add column if not exists species text not null default 'cat';
alter table pets  add column if not exists born_on text;
alter table pets  add column if not exists passed_on text;
alter table pets  add column if not exists epitaph text;
alter table pets  add column if not exists created_at timestamptz not null default now();
alter table gifts add column if not exists wish text;
alter table gifts add column if not exists created_at timestamptz not null default now();
create table if not exists free_claims (uid text not null, kind text not null, day text not null, primary key (uid, kind, day));
alter table free_claims enable row level security;
-- （舊版喺度會重新加 free_claims_kind_check，已有新資料嘅資料庫會報 23514，所以改為只拿走限制）
alter table free_claims drop constraint if exists free_claims_kind_check;
create table if not exists pet_extras (slot int primary key, album jsonb not null default '[]', story jsonb not null default '{}', updated_at timestamptz not null default now());
alter table pet_extras enable row level security;
-- 讓 PostgREST 即時認到新欄位
notify pgrst, 'reload schema';

-- 第十九輪：免費小禮物改為「每位訪客對每隻毛孩每日 1 份」（free_claims.kind 改存 'f'||毛孩slot，所以要拿走舊限制）
alter table free_claims drop constraint if exists free_claims_kind_check;

-- 第二十輪：到訪人數（真實數字）。同一訪客每日一筆。
create table if not exists pet_visits (
  slot int not null,
  uid  text not null,
  day  text not null,
  primary key (slot, uid, day)
);
alter table pet_visits enable row level security;
notify pgrst, 'reload schema';

-- 第二十九輪：靈位頂部紀念語後面顯示主人名字（可選；未建立時只是唔顯示名字）
alter table pets add column if not exists owner_name text;
notify pgrst, 'reload schema';

-- 第三十輪：靈位相片最多 5 張（photo_url 仍係主相）、主人密鑰（SHA-256，用嚟驗證主人刪留言／改相片）
alter table pets add column if not exists photo_urls jsonb not null default '[]';
alter table pets add column if not exists owner_key text;
notify pgrst, 'reload schema';

-- ===== 第三十一輪：留言檢舉＋聯絡我們 =====
alter table notes add column if not exists hidden boolean not null default false;

create table if not exists reports (
  id bigserial primary key,
  note_id bigint not null references notes(id) on delete cascade,
  slot int not null,
  reason text not null check (reason in ('粗口／騷擾','廣告','與毛孩無關','其他')),
  detail text not null default '' check (char_length(detail) <= 200),
  reporter text not null,
  status text not null default 'open' check (status in ('open','dismissed')),
  created_at timestamptz not null default now()
);
-- 同一人對同一條留言只可以有一個「待處理」檢舉
create unique index if not exists reports_one_open on reports (note_id, reporter) where status = 'open';
create index if not exists reports_note on reports (note_id, status);
alter table reports enable row level security;   -- 冇 policy：前端完全讀唔到，只有伺服器（service key）可以讀寫

create table if not exists contact_messages (
  id bigserial primary key,
  name text not null check (char_length(name) <= 40),
  email text not null check (char_length(email) <= 120),
  body text not null check (char_length(body) <= 1000),
  created_at timestamptz not null default now()
);
alter table contact_messages enable row level security;

notify pgrst, 'reload schema';

-- ===== 第三十二輪（同 ROUND32.sql 相同；已執行過 ROUND32.sql 就唔使再行）=====
-- ===== 第三十二輪：服務台意見箱、通告板（回憶分享／安慰的話）、今日掛念畫架 =====
-- 全部可以重複執行（if not exists）。喺 Supabase SQL Editor 成段貼上執行。

-- 1) 回憶分享（主人為自己毛孩寫嘅短文，最多 500 字，可附 1 張相）
create table if not exists memories (
  id bigserial primary key,
  slot int not null references pets(slot) on delete cascade,
  body text not null check (char_length(body) <= 500),
  photo_url text,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists memories_slot on memories (slot);
create index if not exists memories_new on memories (created_at desc);
alter table memories enable row level security;

create table if not exists memory_likes (
  memory_id bigint not null references memories(id) on delete cascade,
  uid text not null,
  by_name text not null default '',
  created_at timestamptz not null default now(),
  primary key (memory_id, uid)
);
alter table memory_likes enable row level security;

create table if not exists memory_comments (
  id bigserial primary key,
  memory_id bigint not null references memories(id) on delete cascade,
  by_name text not null check (char_length(by_name) <= 10),
  body text not null check (char_length(body) <= 200),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists memory_comments_mem on memory_comments (memory_id);
alter table memory_comments enable row level security;

-- 2) 安慰的話（便條紙牆）
create table if not exists comfort_notes (
  id bigserial primary key,
  by_name text not null check (char_length(by_name) <= 10),
  body text not null check (char_length(body) <= 120),
  thanks int not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists comfort_new on comfort_notes (created_at desc);
alter table comfort_notes enable row level security;

create table if not exists comfort_thanks (
  note_id bigint not null references comfort_notes(id) on delete cascade,
  uid text not null,
  primary key (note_id, uid)
);
alter table comfort_thanks enable row level security;

-- 3) 檢舉（回憶／回憶留言／安慰的話）：規則同靈位留言一樣，3 個唔同檢舉人自動隱藏
create table if not exists content_reports (
  id bigserial primary key,
  target text not null check (target in ('memory','mcomment','comfort')),
  target_id bigint not null,
  reason text not null check (reason in ('粗口／騷擾','廣告','與毛孩無關','其他')),
  detail text not null default '' check (char_length(detail) <= 200),
  reporter text not null,
  status text not null default 'open' check (status in ('open','dismissed')),
  created_at timestamptz not null default now()
);
create unique index if not exists content_reports_one_open on content_reports (target, target_id, reporter) where status = 'open';
create index if not exists content_reports_t on content_reports (target, target_id, status);
alter table content_reports enable row level security;

-- 4) 意見箱（服務台）
create table if not exists feedback (
  id bigserial primary key,
  body text not null check (char_length(body) <= 1000),
  email text not null default '' check (char_length(email) <= 120),
  created_at timestamptz not null default now()
);
alter table feedback enable row level security;

-- 5) 今日掛念預訂（每日最多 6 個名額；stripe_pi 唯一＝同一單付款只入一次）
create table if not exists spotlight_bookings (
  id bigserial primary key,
  slot int not null references pets(slot) on delete cascade,
  day text not null check (day ~ '^\d{4}-\d{2}-\d{2}$'),      -- 香港日期 YYYY-MM-DD
  message text not null default '' check (char_length(message) <= 60),
  by_name text not null default '訪客',
  payment_type text not null default 'stripe',               -- stripe / launch_free / gm_free
  stripe_pi text unique,
  gm_email text,
  created_at timestamptz not null default now()
);
create index if not exists spotlight_day on spotlight_bookings (day);
alter table spotlight_bookings enable row level security;

notify pgrst, 'reload schema';
