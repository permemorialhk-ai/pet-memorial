# 毛孩紀念館：上線設定教學（Vercel + Supabase + Stripe）

資料夾結構：
- public/index.html  3D 網頁（已接好後端）
- api/checkout.js    建立 Stripe 付款頁
- api/webhook.js     Stripe 付款成功後寫入資料庫
- api/state.js       讀取毛孩與禮物
- api/pets.js        新增毛孩（含相片上傳）
- supabase.sql       資料表

## 第 1 步：Supabase（資料庫）
1. 到 supabase.com 註冊並建立新 Project。
2. 左側 SQL Editor → New query → 貼上 supabase.sql 全部內容 → Run。
3. Project Settings → API，記下：Project URL（SUPABASE_URL）和 service_role key（SUPABASE_SERVICE_KEY）。
   service_role key 權限很大，只放在 Vercel 環境變數，不要貼到任何聊天或網頁代碼。

## 第 2 步：Stripe
1. 先用「測試模式」。到 Developers → API keys，拿 Secret key（sk_test_...）。
   之前貼出過的舊 key 請先 Roll 掉，用新的。
2. Webhook 先等網站部署好（第 3 步之後）再建立。

## 第 3 步：Vercel（部署）
1. 把整個資料夾放上 GitHub（或安裝 Vercel CLI：npm i -g vercel，在資料夾內執行 vercel）。
2. 在 vercel.com 匯入該專案。Framework 選 Other，Output Directory 填 public。
3. Settings → Environment Variables 加入：
   - STRIPE_SECRET_KEY      sk_test_...（新的）
   - STRIPE_WEBHOOK_SECRET  （第 4 步取得）
   - SUPABASE_URL
   - SUPABASE_SERVICE_KEY
   - SITE_URL               你的網址，例如 https://your-app.vercel.app （結尾不要加 /）
4. Deploy。

## 第 4 步：建立 Stripe Webhook
1. Stripe → Developers → Webhooks → Add endpoint。
2. URL：https://你的網址/api/webhook
3. 事件選：checkout.session.completed 和 checkout.session.async_payment_succeeded。
4. 建立後複製 Signing secret（whsec_...），填入 Vercel 的 STRIPE_WEBHOOK_SECRET，然後 Redeploy。

## 第 5 步：測試
1. 打開網站 → 點「＋ 新增我的毛孩」新增一隻，重新整理，確認還在。
2. 點相架 → 選禮物 → 跳到 Stripe 付款頁 → 用測試卡 4242 4242 4242 4242，任意未來日期和 CVC。
3. 付款後回到網站，幾秒內禮物會出現在木台上，相架旁顯示 60 天倒數。

## 正式收款前
- 在 Stripe 完成商戶資料驗證，把 Secret key 換成 sk_live_...，並建立 live 模式的 Webhook 和新的 whsec_...。
- 稅務：香港沒有銷售稅，只服務香港客人可先不啟用 Stripe Tax；若賣給海外客人，再到 Stripe Tax 設定，並請教會計師。
- 實體 QR：每個位置的連結格式為 https://你的網址/?id=01（編號 01–72，對應樓層和相架位置）。

## 已知限制（之後可加強）
- 任何訪客都可以新增毛孩並佔用空位，正式營運建議改為付費或由你審核後才開放。
- 沒有防濫用（例如驗證碼、限制次數），上線前建議在 Vercel 加 rate limit。
- 禮物到期後會從畫面消失，但資料仍留在資料庫。
