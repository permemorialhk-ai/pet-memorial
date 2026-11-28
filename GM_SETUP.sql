-- GM 單一密碼登入／GM 免費送出所需資料欄位
-- GM_PASSWORD 同 GM_TOKEN_SECRET 只設定喺 Vercel Environment Variables，唔放入資料庫或前端。
-- 此 SQL 可重覆執行；舊版 profiles / Supabase Auth GM 帳戶不再用作 GM 身份驗證。

-- 付款類型：stripe = 真實付款；gm_free = GM 免費送出；launch_free = 開幕免費
alter table public.gifts add column if not exists payment_type text not null default 'stripe';
alter table public.gifts add column if not exists gm_email text;
alter table public.gifts add column if not exists order_status text; -- 實體祈福／點燈 GM 測試單 = gm_test

-- 收入統計只計真正 Stripe 入帳，排除 GM 免費送出。
create or replace view public.paid_gifts as
  select * from public.gifts
  where payment_type <> 'gm_free' and stripe_session_id is not null;
revoke all on public.paid_gifts from anon, authenticated;

notify pgrst, 'reload schema';


-- 15 分鐘 GM 登入鎖定（以 IP HMAC 雜湊存放，不保存原始 IP）。
create table if not exists public.gm_login_attempts (
  ip_hash text primary key,
  fail_count integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.gm_login_attempts enable row level security;
revoke all on public.gm_login_attempts from anon, authenticated;

create or replace function public.gm_login_status(p_ip_hash text)
returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'locked', coalesce(locked_until > now(), false),
    'retry_after', greatest(0, ceil(extract(epoch from (locked_until - now())))::integer)
  ) from public.gm_login_attempts where ip_hash = p_ip_hash;
$$;

create or replace function public.gm_login_failure(p_ip_hash text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_count integer; v_locked timestamptz;
begin
  insert into public.gm_login_attempts(ip_hash, fail_count, updated_at)
  values (p_ip_hash, 1, now())
  on conflict (ip_hash) do update set
    fail_count = case when public.gm_login_attempts.locked_until is not null and public.gm_login_attempts.locked_until <= now() then 1 else public.gm_login_attempts.fail_count + 1 end,
    locked_until = case
      when public.gm_login_attempts.locked_until > now() then public.gm_login_attempts.locked_until
      when (case when public.gm_login_attempts.locked_until is not null and public.gm_login_attempts.locked_until <= now() then 1 else public.gm_login_attempts.fail_count + 1 end) >= 5 then now() + interval '15 minutes'
      else null end,
    updated_at = now()
  returning fail_count, locked_until into v_count, v_locked;
  return jsonb_build_object('locked', coalesce(v_locked > now(), false), 'retry_after', greatest(0, ceil(extract(epoch from (v_locked - now())))::integer));
end $$;

create or replace function public.gm_login_success(p_ip_hash text)
returns void language sql security definer set search_path = public as $$
  delete from public.gm_login_attempts where ip_hash = p_ip_hash;
$$;

revoke all on function public.gm_login_status(text) from public, anon, authenticated;
revoke all on function public.gm_login_failure(text) from public, anon, authenticated;
revoke all on function public.gm_login_success(text) from public, anon, authenticated;
grant execute on function public.gm_login_status(text) to service_role;
grant execute on function public.gm_login_failure(text) to service_role;
grant execute on function public.gm_login_success(text) to service_role;
