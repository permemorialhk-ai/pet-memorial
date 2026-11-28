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
