-- 第 39 輪：邀請送背景。喺 Supabase SQL Editor 執行一次（可重覆執行）。
-- invite_codes：邀請碼 → 邀請人（邀請碼由伺服器按邀請人 uid 簽名計出，呢張表只用嚟反查）
create table if not exists public.invite_codes (
  code        text primary key,
  uid         text not null,
  device      text,
  created_at  timestamptz not null default now()
);
create index if not exists invite_codes_uid_idx on public.invite_codes (uid);

-- invites：每次成功邀請一行（邀請碼、邀請人、被邀請人、毛孩 ID、建立時間）
create table if not exists public.invites (
  id              bigserial primary key,
  code            text not null references public.invite_codes(code),
  inviter_uid     text not null,
  invitee_uid     text not null,
  invitee_device  text,
  slot            integer references public.pets(slot) on delete set null,   -- 被邀請人新增嗰隻毛孩
  bg_inviter      text,            -- 邀請人解鎖嘅限定背景（已全數解鎖或活動期外為 null）
  bg_invitee      text,            -- 被邀請人解鎖嘅限定背景
  status          text not null default 'ok' check (status in ('ok', 'void')),   -- void＝GM 已取消
  created_at      timestamptz not null default now()
);
create index if not exists invites_inviter_idx on public.invites (inviter_uid);
create index if not exists invites_invitee_idx on public.invites (invitee_uid);
-- 同一部裝置只可以做被邀請人一次；同一隻毛孩只可以兌換一次（只計有效記錄；GM 取消後可再用）
create unique index if not exists invites_one_device on public.invites (invitee_device) where status = 'ok' and invitee_device is not null;
create unique index if not exists invites_one_slot   on public.invites (slot)           where status = 'ok' and slot is not null;

alter table public.invite_codes enable row level security;
alter table public.invites      enable row level security;
revoke all on public.invite_codes from anon, authenticated;
revoke all on public.invites      from anon, authenticated;
notify pgrst, 'reload schema';
