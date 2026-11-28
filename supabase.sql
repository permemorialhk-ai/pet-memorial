-- 在 Supabase 後台 SQL Editor 貼上並執行。
-- A) 全新專案：直接執行整份。
-- B) 已經用舊版建立過 pets 表（slot 上限 71）：只需執行最底下「升級」那兩行。
create table if not exists pets (
  id bigserial primary key,
  slot int unique not null check (slot between 0 and 3359),   -- 7 層 × 480 格
  name text not null check (char_length(name) <= 12),
  photo_url text,
  species text not null default 'cat' check (species in ('cat','dog','rabbit','other')),
  created_at timestamptz default now()
);
create table if not exists gifts (
  id bigserial primary key,
  slot int not null references pets(slot) on delete cascade,
  gift text not null,
  by_name text not null,
  expires_at timestamptz not null,
  stripe_session_id text unique,
  created_at timestamptz default now()
);
-- 祈福服務：祈福內容（升級舊資料庫請執行此行）
alter table gifts add column if not exists wish text;
alter table pets enable row level security;
alter table gifts enable row level security;
insert into storage.buckets (id, name, public) values ('pets', 'pets', true) on conflict do nothing;

-- 升級（舊資料庫才需要）：
-- alter table pets drop constraint if exists pets_slot_check;
-- alter table pets add constraint pets_slot_check check (slot between 0 and 3359);
-- 第 55 輪起請改用 R55_FIX_SLOT.sql（check (slot >= 0)，樓層數同容量由程式控制）。

-- 留言簿／日誌（展示櫃詳情面板用）。舊資料庫也要執行這段：
create table if not exists notes (
  id bigserial primary key,
  slot int not null references pets(slot) on delete cascade,
  kind text not null check (kind in ('message','journal')),
  by_name text not null,
  body text not null check (char_length(body) <= 200),
  created_at timestamptz default now()
);
alter table notes enable row level security;

-- ===== 動物星球：寵物種類（貓／狗／兔／其他）=====
-- 舊專案請執行這一行；程式在欄位不存在時會自動當作「貓」。
alter table pets add column if not exists species text not null default 'cat' check (species in ('cat','dog','rabbit','other'));

-- ===== 主殿通告板（館長通告）=====
create table if not exists notices (
  id bigserial primary key,
  body text not null check (char_length(body) <= 1000),
  category text not null default 'notice' check (category in ('notice','update')),
  created_at timestamptz default now()
);
alter table notices add column if not exists category text not null default 'notice';
alter table notices enable row level security;

-- 記錄牆「最受喜愛」用（可選；未建立時愛心不會累計，其他功能不受影響）
create table if not exists note_likes (
  note_id bigint primary key,
  n int not null default 0
);
alter table note_likes enable row level security;

-- 靈位詳情：生卒年與紀念語（可選；未建立時只是不顯示這幾項）
alter table pets add column if not exists born_on text;
alter table pets add column if not exists passed_on text;
alter table pets add column if not exists epitaph text;

-- 第五輪：每人每日免費蠟燭／鮮花（缺少此表時程式會退而用「名字＋當日」限制，但建議執行）
create table if not exists free_claims (
  uid text not null,
  kind text not null check (kind in ('candle','flower')),
  day text not null,
  primary key (uid, kind, day)
);
alter table free_claims enable row level security;

-- 第十一輪：思念樹心願卡
create table if not exists wish_cards (
  id bigserial primary key,
  by_name text,
  text text not null,
  created_at timestamptz default now()
);
alter table wish_cards enable row level security;

-- 彩虹天台：免費天燈（付費「心意天燈」用 gifts 表，gift = 'skylantern'，含 wish 欄位）
create table if not exists lanterns (
  id bigserial primary key,
  by_name text,
  text text not null,
  created_at timestamptz default now()
);
alter table lanterns enable row level security;

-- 第十八輪：免費「思念」、專屬相簿／生平故事
alter table free_claims drop constraint if exists free_claims_kind_check;
alter table free_claims add constraint free_claims_kind_check check (kind in ('candle','flower','think'));
create table if not exists pet_extras (
  slot int primary key,
  album jsonb not null default '[]',
  story jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
alter table pet_extras enable row level security;

-- 第 53 輪：手繪水彩畫像訂單（orders 表）。在 Supabase SQL Editor 執行一次。
create table if not exists orders (
  id bigserial primary key,
  order_no text not null unique,                       -- 例如 WC261116AB12
  product text not null default 'watercolor',          -- 產品
  slot int,                                            -- 下單時揀嘅毛孩編號（0 起，可為空）
  size text not null check (size in ('20','30','40')), -- 尺寸（cm）
  style text not null check (style in ('head','full')),-- 畫法：頭像／全身＋背景
  extra_pets int not null default 0,                   -- 額外毛孩數
  pets jsonb not null default '[]',                    -- [{name, photos:[url,...]}]，第一隻第一張係主相
  note text,                                           -- 備註（最多 200 字）
  recipient_name text not null,
  phone text not null,
  address text not null,
  email text not null,                                 -- 寄確認信用
  amount int not null,                                 -- 金額（港幣，已包順豐）
  status text not null default 'unpaid' check (status in ('unpaid','paid','painting','confirm','shipped','done')),
  payment_type text,                                   -- stripe / gm_test / demo
  gm_test boolean not null default false,              -- GM 測試訂單
  stripe_pi text unique,                               -- Stripe PaymentIntent id
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_status_idx on orders (status, created_at desc);
alter table orders enable row level security;          -- 只由伺服器（service key）讀寫，前端不可直接存取
