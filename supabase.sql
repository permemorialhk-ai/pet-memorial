-- 在 Supabase 後台 SQL Editor 貼上並執行
create table pets (
  id bigserial primary key,
  slot int unique not null check (slot between 0 and 71),   -- 0-23 = 1F, 24-47 = 2F, 48-71 = 3F
  name text not null check (char_length(name) <= 12),
  photo_url text,
  created_at timestamptz default now()
);
create table gifts (
  id bigserial primary key,
  slot int not null references pets(slot) on delete cascade,
  gift text not null,
  by_name text not null,
  expires_at timestamptz not null,
  stripe_session_id text unique,
  created_at timestamptz default now()
);
-- 開啟 RLS 且不建任何 policy：瀏覽器無法直接讀寫，只有後端（service key）可以
alter table pets enable row level security;
alter table gifts enable row level security;
-- 公開讀取的相片儲存桶
insert into storage.buckets (id, name, public) values ('pets', 'pets', true) on conflict do nothing;
