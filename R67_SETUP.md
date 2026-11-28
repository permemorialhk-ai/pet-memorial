# R67 手動設定步驟（Vercel／Supabase／Namecheap／Resend）

## 0. 先後次序（建議）
1. Supabase 執行 `R67.sql`（見 1）
2. Vercel 加環境變數（見 6）
3. Push 代碼 → Vercel 自動部署 Production
4. Vercel 開 Web Analytics（見 2）、Supabase 開登入方式（見 4）、Resend 驗證網域（見 5）
5. 測試（見 7）

## 1. Supabase：執行 SQL
Supabase 後台 → 左側 **SQL Editor** → **New query** → 貼上 `R67.sql` 全部內容 → **Run**。
只新增 `events`、`owner_devices` 兩張表同 `pets.owner_user_id` 欄位，唔會改動現有資料。
執行前後都可以用呢三句核對（唯讀）：
```sql
select count(*) from public.pets;     -- 前後一樣
select count(*) from public.gifts;     -- 前後一樣
select count(*) from public.orders;    -- 前後一樣
```

## 2. Vercel Web Analytics
Vercel Dashboard → 你嘅 Project → 頂部 **Analytics** 分頁 → 撳 **Enable**（Web Analytics）。
代碼已加入 `@vercel/analytics`（app/layout.js），部署後約幾分鐘開始有數據（流量、來源、裝置、國家）。

## 3. Vercel Cron（每日總結）
`vercel.json` 已設定 `0 15 * * *`（UTC 15:00＝香港 23:00），部署後自動生效。
Vercel → Project → **Settings → Cron Jobs** 可以見到 `/api/cron/daily`。
注意：Hobby 計劃 cron 每日一次、實際執行時間可能延遲至該小時內（23:00–23:59）；Pro 計劃準時。
需要 `CRON_SECRET` 環境變數（見 6），Vercel 會自動帶上 `Authorization: Bearer ...`。

## 4. Supabase Auth（可選登入）
Supabase 後台 → **Authentication**：
1. **Sign In / Providers**
   - **Email**：開啟（Enable Email provider）；「Confirm email」保持開；Magic Link 預設可用。
   - **Google**：開啟 → 填 Google Cloud Console 建立嘅 OAuth Client ID / Secret（類型 Web application；Authorized redirect URI 填 Supabase 顯示嗰條 `https://<project-ref>.supabase.co/auth/v1/callback`）。
   - **Apple**：開啟 → 填 Apple Developer 嘅 Services ID、Team ID、Key ID、私鑰（需要 Apple Developer 帳戶 US$99/年；唔想用就唔好開，介面會自動只顯示你已開啟嘅登入方式）。
2. **URL Configuration**
   - **Site URL**：`https://petmemorialisland.com`
   - **Redirect URLs** 加入：`https://petmemorialisland.com/hall`（同你嘅 Vercel preview 網址 `https://*.vercel.app/hall` 如需測試）
3. **Project Settings → API**：複製 **anon public** key（公開 key，唔係 service_role），放入 Vercel 環境變數 `SUPABASE_ANON_KEY`（見 6）。
4. （可選）**Authentication → Emails** 可改 Magic Link 電郵標題同內文。

## 5. Resend 寄件（support@petmemorialisland.com）＋ Namecheap DNS
1. 去 resend.com 註冊 → **Domains → Add Domain** → 輸入 `petmemorialisland.com`（Region 揀 Tokyo 或 Singapore 較近香港）。
2. Resend 會顯示 3–4 條 DNS 記錄（類型 MX / TXT）。去 **Namecheap → Domain List → Manage（petmemorialisland.com）→ Advanced DNS → Add New Record**，逐條原樣加入：
   - `TXT`　Host `resend._domainkey`　Value＝Resend 顯示嘅 DKIM 長字串（DKIM）
   - `MX`　Host `send`　Value `feedback-smtp.<region>.amazonses.com`　Priority `10`（Resend 顯示嘅 SPF／回彈用）
   - `TXT`　Host `send`　Value `v=spf1 include:amazonses.com ~all`（Resend 顯示嘅 SPF）
   - （建議）`TXT`　Host `_dmarc`　Value `v=DMARC1; p=none;`
   Host 一欄 Namecheap 只填 `@` 之前嘅子網域部分（例如 `resend._domainkey`），唔好加 `.petmemorialisland.com`。**以 Resend 頁面實際顯示嘅值為準。**
3. 返 Resend 撳 **Verify DNS Records**，通常數分鐘至 1 小時內變 Verified。
4. Resend → **API Keys → Create API Key**（Permission: Sending access；Domain: petmemorialisland.com）→ 複製（只顯示一次），放入 Vercel `RESEND_API_KEY`。
5. 如果你已經有用 Namecheap Private Email 收 `support@`：加 Resend 記錄唔會影響收信（Resend 用 `send` 子網域）。

## 6. Vercel 環境變數（Settings → Environment Variables，Production 要勾）
| 名稱 | 值 | 用途 |
|---|---|---|
| `ADMIN_EMAIL` | 你收通知嘅電郵 | 即時通知＋每日總結收件人（唔寫喺程式） |
| `RESEND_API_KEY` | Resend 嘅 API key | 寄信 |
| `MAIL_FROM` | `毛孩紀念島 <support@petmemorialisland.com>` | 寄件人（可不設，預設就係呢個） |
| `CRON_SECRET` | 自己產生一串隨機長字串（≥16 字元） | 保護 `/api/cron/daily` |
| `SUPABASE_ANON_KEY` | Supabase anon public key | 前端登入（可選功能；唔設＝登入功能自動隱藏） |
已經有嘅 `SUPABASE_URL`、`SUPABASE_SERVICE_KEY`、`GM_PASSWORD`、`GM_TOKEN_SECRET` 唔使改。
加完環境變數要 **Redeploy** 先生效。

## 7. 部署後驗證
1. 開 `https://petmemorialisland.com/gm/stats`，用 GM 密碼登入。入島幾次後數字會開始上升（舊資料唔會補記）。
2. 登入 GM 後用瀏覽器開 `https://petmemorialisland.com/api/cron/daily?dry=1` → 見到今日總結標題（唔寄信）。
3. 去掉 `?dry=1`（已登入 GM）→ 會即刻寄一封總結到 `ADMIN_EMAIL`（測試 Resend 設定）。
4. 用 Stripe 測試模式付款一次 → 應收到「💰 收到 HK$XX・項目・毛孩 #編號」。
5. 設定 → 綁定帳戶（可選）→ 電郵登入 → 見到「已綁定帳戶」。

## 8. 事件對照（events.name）
`enter_island`、`add_pet_start`、`add_pet_success`、`flower`、`candle`、`free_gift`、`paid_preview`、`trial`（伺服器）、`payment_success`（伺服器）、`share_click`（meta.platform）、`share_visit`（分享／邀請連結入島嘅新訪客）、`bind_click`、`bind_success`（伺服器）。
