-- R63 限時免費試用：gifts 加欄位（可重複執行）。冇行都唔會壞：程式會退回只靠 expires_at 自動收回。
alter table gifts add column if not exists payment_type text;        -- 'trial' | 'gm_free' | 'launch_free' | null（Stripe 付款）
alter table gifts add column if not exists trial_ends_at timestamptz; -- 試用項目 = PROMO_END
alter table gifts add column if not exists trial_key text;            -- 每人每日 10 件上限用（裝置／IP 雜湊）
create index if not exists gifts_trial_key_day on gifts (trial_key, created_at) where payment_type = 'trial';
