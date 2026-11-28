# 毛孩紀念島 — 3D 元宇宙紀念園區（Next.js 16 + React Three Fiber）

奢華大廳（7 層 × 120 個**獨立 3D 玻璃展示櫃** = 840 個位置）→ 玻璃大門 → **海濱長廊**（草地、木板道、海景、動態海水、渡輪）→ **禮拜堂**（彩繪玻璃）／**廟宇**（歇山頂、香爐）／**隱藏紀念品攤位** → **太空港火箭 = 星際傳送塔**（一個選單直達 喵星／汪星／兔兔星／萌寵星，各有主題場景同真實毛孩居民）。

## 一次跑起來
```
npm install
npm run dev
```
打開 http://localhost:3000/hall
`.env.local` 預設 `DEMO_MODE=1`：免 Supabase／Stripe，記憶體有示範毛孩，付款當成功（不收費）。

## 玩法
- **展示櫃**：點任何一個展示櫃 → 鏡頭電影式飛近 → 自動切換 360° 軌道鏡頭（拖曳旋轉、滾輪縮放，步行停用）→ 右側面板：相片、紀念語、🕯蠟燭／🌹鮮花／🎁禮物／📖日誌／💌留言（數字每 4 秒即時更新）。`Esc` 或「返回長廊」飛回。
- **出大廳**：走去玻璃大門（只有 1F 可出）。左下「🧭 傳送」可直達海濱長廊／禮拜堂／廟宇／火箭站。
- **市集長廊**：6 個攤位一字排開喺海濱長廊（北側、面向大海），沿長廊行一次就睇晒；走近自動彈出購買面板。
- **專屬祈福**：走進禮拜堂 → 天使之翼、永恆之光蠟燭；走進廟宇 → 深度誦經祈福、長明燈。購買時輸入毛孩編號（或用你曾新增的毛孩）。
- **星際傳送塔**：走近火箭（或點擊火箭／左下「🚀 傳送塔」）→ 彈出選單，揀動物星球或地球上嘅紀念空間。由地球出發會有倒數、升空、星際跳躍；星球之間直接跳躍。每個星球嘅居民就係該種類嘅真實毛孩（頭上有名牌＋相片，新增會從天上掉下來，買咗天使之翼會長翅膀）。新增毛孩時要揀種類（貓／狗／兔／其他）。
- **大殿巨型相框**：禮拜堂同廟宇中央各有一個 2.4×3.0m 懸浮鍍金相框＋名字牌（用你最近新增嘅毛孩，否則用 1F 第一位）；詳情面板點相片可全螢幕放大。
- 右上 🔊 開啟合成環境音（海浪、風鈴、教堂和弦、廟鐘、喵星星光）。
- 網址參數：`?time=night|dusk|day|HH`、`?weather=rain|cloudy|storm|clear`、`?q=low`、`?id=0123`（直接飛到該展示櫃）、`?go=promenade|market|chapel|temple|rocket|cat|dog|rabbit|other`。

## 上線（Vercel 環境變數）
`SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `SITE_URL`；刪掉 `DEMO_MODE`。
Supabase：全新專案執行 `supabase.sql`；舊專案執行檔案最下面 `notes` 同 `species` 嗰兩段（未加 `species` 前所有毛孩當貓，程式不會出錯）。Stripe Webhook 指向 `/api/webhook`，事件 `checkout.session.completed`。

## 商業模式（Stripe 港幣）
價錢全在 `lib/gifts.js`（伺服器端決定，前端改價無效）。專屬／商店購買 = 一筆 `gifts` 記錄綁定某毛孩編號，並有到期日（`days`）。
- 虛擬：天使之翼 HK$48/365 天、永恆之光 HK$68/90 天
- 人手服務：深度誦經 HK$198、長明燈 HK$128（付款後由你人手完成，Stripe 收據有編號）
- 實物（結帳自動收集寄送地址＋電話）：骨灰玻璃飾物、刻名相框、毛公仔、腳印泥、鎖匙扣、命名星星證書

## 檔案
- `components/HallScene.jsx` 世界根節點（大廳／島嶼／喵星切換、區域偵測）
- `components/world/` Kiosks（實例化展示櫃＋聚焦用 DetailKiosk）、CameraRig（飛行鏡頭狀態機）、Avatar、Island、Chapel、Temple、Stalls、Rocket、CatPlanet、Items、audio
- `components/hall/` 大廳建築、天空／維港外景、香港時間光源、格位 layout
- `components/ui/Panels.jsx` 詳情面板、專屬禮物、攤位購買、傳送、過場
- `app/api/` state / pets / pet / notes / planet / checkout / webhook / weather

## 已知限制（請留意）
- 所有模型都是程式生成的基本幾何體（沒有美術師建模的 GLB）；要更精緻的貓／火箭／神像，可日後用 `useGLTF` 換掉對應元件。
- 840 個展示櫃用實例化渲染；喵星最多顯示最新 200 位毛孩。真機效能請自行測試（`?q=low` 為低畫質）。
- 燈光已柔化（降低曝光、暖色溫室內燈、移除高頻閃爍）；環境音經 150Hz 雙重高通＋低頻削減＋限幅，已無低頻轟鳴。
- 日誌／留言沒有內容審核與防刷，上線前建議加。
- 紀念語按編號固定輪替，未存進資料庫。
- 從舊版（480 格／層）遷移：編號會對應到不同樓層。


## 貼牆長廊（Wall-mounted Gallery）與思念長廊

- **佈局**：展示櫃改為左右兩面牆各 2 層（下層落地、上層懸掛）× 30 列，每層樓仍然 120 個位置；中央 13 米走廊完全留空，鋪紅地毯一路通到大廳盡頭嘅「思念之光牆」。座標在 `components/hall/layout.js`（`WALL_X`、`TIER_Y`、`K_Z0`、`K_PITCH`）。局部編號 `i`：`row = i>>2`（Z 軸順序），`col = i&3` → 0 左下 / 1 右下 / 2 左上 / 3 右上。
- **牆面裝飾等級**（`lib/gifts.js` 嘅 `decoLevel`）：0 普通 → 1 星空絲絨（銀）→ 2 黃金流光 → 3 極光至尊。新增三個商品 `wall` / `goldframe` / `aurora`（HK$88 / 188 / 388，365 日）；擁有天使之翼、永恆燭、長明燈、誦經亦自動至少為「銀」。背景板用一個 instanced ShaderMaterial 畫（銀＝星空絲絨、金＝流光掃過邊框、至尊＝極光＋星塵），金屬部件同光暈按等級變色。
- **思念之光牆**：大廳盡頭 3 個放大鍍金相框（第 1 名居中、較大），資料來自 `/api/leaderboard` 嘅 `featured`，點擊可打開檢視卡片。
- **紀念檢視卡片**：點擊牆上任何相框 → `InspectModal`（放大相片、裝飾等級階梯、點燈數／鮮花／禮物／留言、最新留言、「我也要為寶貝解鎖此裝飾」→ `DecoModal`）。「近距離 3D 觀看」先會飛近展櫃並打開原有獻花點燈面板。
- **思念長廊**：底部「🕯️ 思念長廊」→ 點燈紀錄／今日摯光／守護者（只顯示心意，不做名次）。心意值：蠟燭 1、永恆燭 5、長明燈 10、誦經 10。`GET /api/leaderboard` 即時由有效禮物計算；`GET /api/pet?slot=` 現在額外回傳 gifts／lights／level／rank。**不需要改資料庫**（用現有 `gifts.created_at` 計「今日」）。


## 中央走廊、通告板、模擬訪客、方向檢查

- **走廊家具**（`components/world/HallProps.jsx`，座標在 `layout.js` 嘅 `STATION_Z / STAND_Z / BENCHES / BOARD`）：4 個正中心嘅銅製獻花／長明燈台（點擊會點燈並加入動態）、8 張悼念長凳（坐向燈台）、8 座三臂落地燭台。火焰只做 <1 rad/s 嘅慢速呼吸，冇動態光源。已加入碰撞。
- **主殿通告・追思牆**：吊掛喺大廳入口上方，雙面顯示：館長通告（最新一則＋兩則摘要）、今日摯光 Top3。點擊打開「主殿通告」面板。館長發佈：`POST /api/notice { body, key }`，`key` = 環境變數 `CURATOR_KEY`（示範模式預設 `demo`）。正式模式要先執行 `supabase.sql` 最底嘅 `notices` 表。
- **走廊 NPC**（`components/world/Visitors.jsx`、`ReligiousNpcs.jsx`）：大廳 NPC 與真實用家同一個標準 3D 模型，沿走廊慢行、喺燈台前停低；教堂有神父、修士，廟宇有廟祝、小沙彌。
- **方向修正**：攤位 `rot` 改為 `Math.PI`，正面（招牌、貨品）朝北＝玩家由主路行落嚟嗰邊，行人道 `LANE_Z=86.1`（攤位 `MARKET_Z=89.2` 後面係大海，背面亦加咗招牌）。展櫃、長凳方向一直正確（面向走廊／燈台）。`npm run check:facing` 會自動檢查所有展櫃、攤位、長凳嘅正面方向。


## 手機操控手感（阻尼／慣性／左右盲區）

所有參數集中喺 `lib/touchConfig.js`。
- **左手搖桿**：死區 12% + 響應曲線（輕推＝慢行）→ 輸入平滑（Lerp）→ 角色速度再做一次加速／煞停插值（`accel` / `brake`），有「推開」同「煞停」嘅慣性；撞牆時貼牆滑行，唔會黐住。鍵盤、點擊地面移動同樣套用。
- **右手視角**（`components/world/TouchRig.jsx`）：只喺螢幕右半屏有效；每像素 0.0032 rad（舊版約 0.0055 且無緩衝）、輸入平滑、5px 點擊容差；放手時按最近 100ms 平均速度帶慣性，約 0.4 秒內煞停；手指按住即刻停。右半屏雙指＝縮放。
- **盲區**：落指嗰刻按位置決定歸屬——左半屏嘅觸控（搖桿）永遠唔會轉視角，右半屏嘅觸控唔會推搖桿，兩手互不干擾。OrbitControls 嘅觸控已關閉（`touches = -1`），滑鼠／滾輪不變。
- 手機頂部有「👆低／中／高」按鈕，可即時調視角靈敏度（記住喺 localStorage）。

## GM 管理員快速刪除

- **登入**：右上角「設定」→「GM 登入」，只需輸入單一 GM 密碼。成功後伺服器發出有效 30 日、HMAC 簽名的 HttpOnly Cookie；前端不會收到或儲存 token。設定內可「登出 GM」。
- **環境變數**：Vercel Project → Settings → Environment Variables，設定 `GM_PASSWORD`（使用你原本的 GM 密碼）及 `GM_TOKEN_SECRET`（至少 32 字元的隨機長密鑰，可用 `openssl rand -base64 48` 產生）。改密碼時更新 `GM_PASSWORD` 並重新部署；改 `GM_TOKEN_SECRET` 會令現有登入全部失效。兩者都不可放入 `NEXT_PUBLIC_*`、前端程式或 GitHub。
- **防暴力破解**：同一 IP 連續輸錯 5 次，鎖定 15 分鐘。
- **GM 功能**：GM 後台、刪除留言／相片／毛孩／通告，以及免費送出均由伺服器驗證簽名 Cookie；前端狀態不會授權任何操作。
- **GM 免費送出**：保留一般預覽及送禮人名字輸入，按「送出」後伺服器直接寫入，不經 Stripe；資料記錄 `payment_type='gm_free'`，收入統計 view `paid_gifts` 排除該類記錄。實體道觀點燈 `lamp` 會標記 `order_status='gm_test'`。
- **資料庫**：執行 `GM_SETUP.sql`，確保 `gifts` 有 `payment_type / gm_email / order_status`，並建立排除 GM 免費記錄的 `paid_gifts` view。舊版 Supabase Auth `profiles.role` 登入方式已停用。

## 多人連線與在線人數
- 真實訪客同步：`lib/realtime.js` 用 Supabase Realtime **Broadcast**（每層樓一個房間 `island-<層數>`，只傳位置／擁抱，不寫資料庫）。設定 `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` 即啟用；未設定時退回 BroadcastChannel（同一瀏覽器多分頁，只供本機測試）。
- 位置 5Hz 廣播＋2.5 秒心跳，接收端內插平滑；9 秒冇消息即視為離線。點擊其他玩家名牌 → 「送給他/她一個安靜的擁抱 🤍」，全房間會見到溫馨提示。
- 左上角在線人數（總數＋本層）係**虛擬人氣**：`lib/online.js` 純函數 `f(伺服器時間)`，`/api/online` 提供時鐘校正，所有人見到完全相同數字並緩慢自然起伏。
- 右上角 ⚙：顯示／隱藏其他人、音樂盒、靈敏度（高中低）、時間、暱稱。
- 展示櫃：每櫃三層（0.5–1.76 米），每層一隻毛孩。

## 第三輪更新摘要
- 展示櫃：木質玻璃櫃（雙開玻璃門、三層透明層板、櫃內暖燈、每格相片＋銅牌位＋蠟燭＋鮮花，購買嘅小禮物排喺兩側）。
- 禮物商城：`GiftShopModal`（置中大視窗，聖誕／全年系列大格仔卡片）。
- 進場：`components/ui/Welcome.jsx`，首次輸入稱呼（`pm_name`）→ 新手引導（`pm_guided`），之後唔再彈出。清除瀏覽器資料可重看。
- 外觀隨機：`lib/appearance.js`（膚色／服飾／髮色／胖瘦高矮，由 id 決定性生成）；所有玩家同 NPC 頭頂固定名牌。
- 教堂／廟宇：取消自動彈窗；神父、修士、廟祝、小沙彌企定崗位；門內立牌式「祈福服務」告示牌，點擊先開面板。
- 思念留言牆（`components/ui/Board.jsx`、`/api/wall`）：日記／今天／慰藉的話 × 為你推薦／最新／最受喜愛／討論最多。「最受喜愛」要建立 `supabase.sql` 最底嘅 `note_likes` 表（可選）。
- 地板／地毯：地板 polygonOffset、地毯抬高並反向偏移、鏡頭近平面 0.25，消除 Z-fighting。

## 第四輪更新
- 閃爍修正:外牆殼/屋頂/地板/地毯一律錯開共面幾何 + polygonOffset,相機 near=0.25;展櫃背板移前,避免被木板蓋住。
- 主殿告示牌改為落地立牌(有碰撞);`lib/gifts.js` 的 `OPEN_FLOORS = 1` 只開放 1F,其他樓層隱藏。
- 教堂/廟宇:移除畫框名牌;NPC 位置避開傢俬、可點擊開「服務」選單;「祈福服務」立牌放正門口並轉向。
- 地毯:改為深酒紅絲絨 + 金色雙邊 + 光束/菱形點綴。
- 靈位彈窗重構為 `components/ui/PetPanel.jsx`:卡片式資訊 + 底部單列導航(點蠟燭/獻花/送禮物/寫日記/留言板/分享),手機同桌面適用。
- 若用 Supabase,請重跑 `supabase.sql`(新增 born_on / passed_on / epitaph 欄位與 note_likes 表;欄位缺失時程式會自動容錯)。


## 第五輪更新（追思牆重做）
- **格仔展示牆**：一塊板 = 4 列 × 3 行 = 12 格，每層 10 塊板（左右牆各 5 塊）= 120 位，編號不變。單格內部 0.80 × 0.49 × 0.35 m，整塊板約 1.88 m 高（頂行中心約 1.6 m）。板位置夾喺兩條壁柱中間（`components/hall/layout.js` 的 `K_Z0 / K_PITCH`）。
- **質感**：暖白灰泥背板、胡桃木紋木框、黑框白襯相框、黃銅名牌、視覺玻璃（半透明＋反射，唔做真折射，手機先唔會卡）。所有相鄰面都錯開 ≥ 2 mm，避免閃爍。
- **供品**：每格相片左右各 2 塊小層板，最多 12 件（`SHELF_MAX`），最新買嘅排前；左下花束、右下蠟燭固定。名牌右側顯示「🎁 N」（只顯示，不做排名）。新增 21 款供品（玩具／零食／公仔／季節），目錄喺 `lib/gifts.js`，牆上簡化模型喺 `components/world/Items.jsx` 的 `PROPS`。
- **每日免費**：`POST /api/free { slot, kind: 'candle'|'flower', by, uid }`，每人（uid ＋ IP）每種每日一次，展示 1 日。正式模式請執行 `supabase.sql` 最底嘅 `free_claims` 表（未執行亦會退而用「名字＋當日」限制）。注意：冇登入系統，清除瀏覽器資料可以多領，IP 限制只係盡力而為。
- **字眼**：追思牆、今日摯光、思念長廊、點燈紀錄、守護者；已移除名次、獎牌、「光值」等。


## 付款：Stripe Elements 內嵌表單 + Apple Pay / Google Pay
- 不再跳轉 Stripe 頁面：`/api/checkout` 建立 PaymentIntent → 前端 `components/ui/PayModal.jsx` 以 Express Checkout Element（Apple Pay / Google Pay 快捷按鈕）+ Payment Element（信用卡等）+ Address Element（實體寄送禮物收件地址／電話）完成付款。
- 入帳：付款成功後前端呼叫 `/api/confirm`（伺服器向 Stripe 查證）＋ Webhook `payment_intent.succeeded` 保底；兩者共用冪等寫入（`gifts.stripe_session_id` 存 PaymentIntent id），不會重複送禮。
- Stripe Dashboard 設定：
  1. Webhook 訂閱事件加上 `payment_intent.succeeded`（舊的 `checkout.session.completed` 可保留）。
  2. Apple Pay：Settings → Payment methods → Apple Pay → 加入你的網域（Vercel 正式網域）並上載 `/.well-known/apple-developer-merchantid-domain-association` 驗證檔（放入 `public/.well-known/`）。必須 HTTPS；Apple Pay 只在 Safari / 已設定錢包的 Apple 裝置出現。
  3. Google Pay：Payment methods 啟用 Google Pay（Chrome 且 Google 帳戶已存卡時出現）。
  4. 在 Vercel 設定 `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`（改完需重新部署，因為它在 build 時內嵌）。
- 示範模式（`DEMO_MODE=1`）仍然直接模擬付款，不需要任何 Stripe 設定。

## 祈福服務 ＋ 支付寶規則
- **祈福心願**（`bless`，HK$38，展示 30 天）：喺廟宇「慈愛寶殿」服務面板，輸入祈福內容（上限 60 字）後購買；伺服器會再清理內容並放入 PaymentIntent metadata，付款成功後存入 `gifts.wish`，內容顯示喺該毛孩靈位頁面嘅「🙏 祈福心願」。**升級舊資料庫請在 Supabase SQL Editor 執行：** `alter table gifts add column if not exists wish text;`
- **支付寶只對宗教服務停用**：`/api/checkout` 明確列出付款方式（預設 `card`（含 Apple Pay／Google Pay）＋`wechat_pay`＋`alipay`）。禮拜堂／廟宇專屬服務（`lib/gifts.js` 的 `isReligious`：`tab` 為 `dlc`／`temple`）一律剔除 `alipay`，入帳時亦會拒絕；其他所有商品照常接受支付寶。某付款方式未在 Stripe 開通時會逐步退回，結帳不會壞。要使用支付寶需在 Stripe Dashboard 開通 Alipay（支付寶對宗教組織類別有限制，開通審批時請留意）。

## 第六輪：場景裝修
- 草地：大廳地磚同戶外草地重疊，地磚因 `polygonOffset` 退後而喺遠處輸畀草地；草地改成更大 `polygonOffset` 並沉低到 −0.15 m，地磚喺任何距離都蓋住草地。
- 靈位櫃加高（每格 0.61 m、整櫃約 2.3 m）、每格底部兩級「祭壇台」、頂部雕花拱楣＋黃銅角花；120 位／層不變。
- 櫃頂平台（`DECK_TOP`）有高低粗幼唔同嘅蠟燭陣（`components/world/Candles.jsx`）；全場最多 8 盞真點光源（低畫質 3 盞）只跟住鏡頭附近嘅燭堆，其餘用 shader 光暈。
- 門口：4 堆蠟燭常設；聖誕佈置（迷你聖誕樹、花環＋紅絲帶、門楣花環燈串、閃燈）11/15–1/6 自動出現，網址 `?xmas=1` 強制開、`?xmas=0` 強制關（`lib/season.js`）。
- 思念紀念台（`components/world/MemorialDais.jsx`）：入口右前方，斜約 35° 面向門口，放「思念之光」第一名相框。
- 場內環境光調暗（hemi ×0.74、頂燈 ×0.73）。

## 第七輪
- **付款後回復位置**：打開付款窗前（及頁面隱藏／跳去銀行 App 時）會將座標、鏡頭偏移、樓層同打開緊嘅靈位存入 `sessionStorage.pm_resume`；3D Secure／微信支付／支付寶跳轉返嚟或頁面被重載時自動回復並清除（30 分鐘內有效）。無跳轉嘅付款（卡、Apple Pay／Google Pay）完全唔會郁位置。付款成功／取消會清走記錄。
- **追思畫架**：原本嘅大紀念台改成細畫架（`components/world/MemorialDais.jsx`），放喺入門口右邊（`layout.js` 嘅 `DAIS`），斜約 35° 面向門口。

## 第八輪更新
- 靈位詳情改為「放大靈位」：星空背景＋木櫃（打開嘅門、蠟燭／鮮花／禮物層板、相框、銅名牌、1/2 頁切換心願與留言）＋底部操作列（蠟燭／獻花／禮物／日記／留言板／分享／紀念品，帶數量角標）。功能全部保留。
- 新增毛孩：出生／離開日期改為年月日下拉選擇，統一儲存 `YYYY.MM.DD`（月、日可留空）；`/api/pets` 只接受 `YYYY`／`YYYY.MM`／`YYYY.MM.DD`。
- 追思畫架縮細（0.7×），移到右邊窗邊空位（`DAIS`）。
- 教堂／廟宇門口鏡頭：改為沿視線平滑拉近／拉返，鏡頭穿過門洞時容許留喺門外，唔會再突然縮放轉向。

## 第九輪更新
- 刪走大廳長廊所有「獻花．點燈」枱（連碰撞體）。
- 教堂／廟宇正中固定貓相 → 改為「供奉相架」（`ShrineStand`）：訪客喺大廳撳開靈位／聚焦咗邊隻毛孩，就供奉邊隻（記喺 localStorage `pm_shown`）；未揀時顯示提示牌。教堂＝白石台＋黃銅框，廟宇＝朱漆台＋金框。
- 效能：真點光源由 ~18 盞減到 3 盞（跟鏡頭揀最近光位：大廳吊燈／窗光／教堂／廟宇／燭堆）；燭光、燈籠、香火、螢火蟲全部併入 `GlowPoints` 一個粒子 draw call（新增 `d` 飄移）；canvas dpr 最高 1.5；本專案本身冇開陰影；教堂／廟宇行近 48 米先載入、行遠 62 米卸載。
- 教堂長櫈由 16 排減到 8 排（每邊 4 排），移除最近神父嗰排。

## 第十輪更新（紀念島）
- 「思念之光牆」整幅刪走，盡頭改為落地玻璃（望到城市夜景＋草地）。
- 「今日紀念」取代課金排主位：`lib/board.js todayMemorial()`（當日生日／離開週年／新入館輪流，冇就隨機輪換，每 4 小時換一位；`/api/leaderboard` 回傳 `today`）。畫架元件 `TodayEasel.jsx`：高約 2.7 m，燭光＋慢飛螢火蟲，行近先慢慢亮起，相框下顯示「收到 X 份思念」（即該毛孩有效心意／禮物數）。入口小畫架同樣改用今日紀念。
- 去市儈：刪「至尊」字眼；等級改名「星空相框／流光相框／長明相框（永久紀念）」；刪守護者榜。付費改為「專屬空間升級」：相框款式、小花園、背景音樂、相簿、悼文頁、較長展示期；相框款式只喺自己毛孩位置顯示（`Kiosks mine`）。
- 「主殿通告・追思牆」→「紀念島通告」，改為入門口右手邊玻璃窗旁嘅細身木畫架小黑板。
- 右牆靈位櫃由玻璃窗盡頭（z=-3.5）之後先開始排，唔再遮住／穿過玻璃。

## 第十一輪更新
- 尾段休息角：左側「思念樹」（樹冠光全部係 GlowPoints 發光貼圖，冇真光源；撳樹可掛心願卡，`/api/wishcards`，需跑 supabase.sql 新增 `wish_cards` 表），右側梳化＋茶几＋地毯。兩者都放喺側邊，唔遮盡頭玻璃同今日紀念畫架。
- 長櫈 → 矮身圓角暖色布面梳化（含咕臣）＋細茶几（`components/world/Lounge.jsx`，InstancedMesh，每種部件一個 draw call）。走廊兩側各 3 張（z=-10/-20/-30）＋休息角 2 張；中間通道保持暢通。

## 第十二輪：NPC 行為重寫
- `components/world/crowdPois.js`：興趣點（相框／今日紀念畫架／梳化／思念樹／窗邊／燭台／追思黑板；展館外：攤位、欄杆、火箭、教堂廟宇門口、上香處等）。
- `components/world/Visitors.jsx`：單一 useFrame 驅動；隨機揀 POI、停 5–15 秒、各自步速、間中停低張望、避人（側身＋最小距離）、POI 獨佔（同行一對例外）、距玩家 55 米外凍結＋不繪畫。
- HallScene：大廳 7 人（low 4）、展館外 8 人（low 4）。

## 第十三輪：樓層自動開放＋預留位
- `lib/gifts.js`：`openFloorsOf(counts)`——前一層 ≥ 84/120（七成）就開下一層；已有毛孩嘅樓層一定開放。取代舊 `OPEN_FLOORS` 常數。
- `app/hall/page.js`：電梯／樓層按鈕按 `openFloorsOf`；「＋新增我的毛孩」優先揀最新開放而仲有空位嘅樓層，儲存後自動飛去該層；點選空格仍可自選位置。
- `components/world/Kiosks.jsx`：空格改為柔和發光「預留位」，名牌寫「留給下一位小天使」。

## 第十四輪：彩虹天台（新場景，獨立 place = 'rooftop'）
- 進入：升降機面板最頂「🌈 彩虹天台」、傳送塔「紀念空間」、或網址 `?roof=1`；返回：天台底部「🏛 返回紀念島」。
- `components/world/Rooftop.jsx`：沿用 Exterior（維港／城市／天空，按香港真實時間日落、黃昏、星空、天氣）；發光彩虹橋（shader 帶狀＋光暈，前 26 米可行）；打卡位（彩虹拱門、地面標記、指示牌＋「📸 打卡」儲存相片）；小草地（單一 InstancedMesh，GPU 搖擺）；風鈴棚；梳化＋毯＋咕臣＋茶几；望遠鏡擺設；掛燈。
- 毛孩星空：`/api/stars` 回傳全部毛孩（編號＋名字），每隻一粒星，位置由編號決定（`lib/roof.js starDir`）；**一個 Points／一個 draw call**；望遠鏡（拖動、縮放、中心十字自動顯示名字、撳落顯示名字＋相片、搜尋名字／「搵我嘅星」自動對準；自己嘅星係金色大星）。
- 天燈：免費（`/api/lanterns`，每 IP 每小時 6 盞；demo 存記憶體，正式需執行 supabase.sql 新增 `lanterns` 表）；付費「心意天燈」= gifts 表 `skylantern`（HK$18、7 日、含心願文字，走原有 /api/checkout＋Stripe）。天燈全部一個 Points，每盞每 10 分鐘循環升空。點天燈可睇內容。
- 節日煙花（`lib/season.js festivalOf`）：中秋（前後各一日，列表至 2035）、聖誕 12/24–26、新年 12/31–1/2；網址 `?fw=1` 強制開、`?fw=0` 關。煙花全部喺 vertex shader 計算，CPU 零成本。

## 第十五輪：NPC＝真人玩家、擁抱功能、樓層規則
- NPC：同真人玩家同一個模型（PlayerModel＋lookFor）、同一種名牌（`ptag` 按鈕，可點開同玩家一樣嘅選單）；只做行路／停低／轉身面向／擁抱，已刪走坐低、低頭、原地轉圈等動作（`components/world/Visitors.jsx`）。梳化改為企喺前面面向梳化。
- 擁抱：`lib/crowd.js` 角色登記處（真人玩家＋NPC）；行近 2.2 米內出現「🤍 擁抱」掣；雙方面向對方、雙手合攏做擁抱動作（`animateHug`，本人／玩家／NPC 共用）。NPC 偶然主動行近玩家擁抱（每隻最少相隔 90 秒、全場同一時間最多一隻）。
- 樓層：`lib/gifts.js openFloorsOf`——一層滿 120 位先開放下一層；只有最高一層可以未滿；`/api/pets` 伺服器亦驗證新毛孩只可放入最高已開放樓層。FLOORS=20，樓層名唔重複；已刪除「預留位」。

## 第十六輪：法律頁面與聲明
- `/privacy`、`/terms`：獨立頁面（`components/ui/LegalPage.jsx`），內容暫時係預留位，直接改 `app/privacy/page.js`、`app/terms/page.js` 內嘅 children 即可。
- 聲明文字集中喺 `lib/legal.js`（宮觀名稱 `TEMPLE_NAME = '【宮觀名稱及地點】'` 喺度改）；`components/ui/LegalNote.jsx` 同時用喺網站底部、付款頁、法律頁。
- 設定選單底部加「私隱政策」「服務條款」連結（新分頁打開，唔會打斷付款／位置）。
- 付款前剔選格：未剔唔可以付款（確認付款掣、Apple Pay／Google Pay 快捷掣都會擋住）。

## 第十七輪：擁抱簡化／日期只留年月／即將開放鎖
- 「送上擁抱」只喺對方頭頂彈出一句說話（約 4 秒自動消失），唔會令任何角色停低或被拉埋。氣泡系統：`crowd.say(key, text)`（lib/crowd.js），`Bubbles`（HallScene.jsx）。
- 靈位日期只輸入同顯示年月（`lib/dates.js`，儲存 YYYY.MM；舊資料有「日」會截走／唔顯示）。
- `lib/flags.js` 嘅 `COMING_SOON = { roof, temple, stalls }` 控制鎖：改成 `false` 就解鎖。廟宇禮物（bless/chant/lamp）伺服器 `/api/checkout` 亦會拒絕（403）。

## 第十八輪：新付費目錄
詳見 `ITEMS.md`。目錄在 `lib/gifts.js`；展示格外觀在 `components/world/cellStyle.js`；預覽在 `lib/preview.js`；商店 UI 在 `components/ui/Shop.jsx`；相簿／故事／音樂在 `components/ui/Extras.jsx` 同 `/api/extras`。
資料庫請執行 `supabase.sql` 最底嘅第十八輪段落（free_claims 加 think、pet_extras 表）。

## 第十九輪：心意兩層 + 自訂分享彈窗

- **免費小禮物**：21 款 2D 圖示（`lib/gifts.js` 的 `FREE_LIST`），每位訪客（瀏覽器 uid + IP 雙重限制）對每隻毛孩每日 1 份，相框前小木架展示 7 日，不顯示送禮人，計入「收到 X 份思念」。API：`POST /api/free`。
- **付費特別禮物**：全年 9 款（60 日，相框旁顯示送禮人名）＋ 節日限定（前後 2 星期）。先預覽（含送禮人名）再付款。
- **FREE_LAUNCH_MODE=1**（Vercel 環境變數，只放伺服器端，勿加 NEXT_PUBLIC_）：付費禮物照常預覽，掣改為「送出（開幕限時免費）」，直接送出不經 Stripe；每 IP 每日上限 30 份。要正式收費時刪除此變數並 redeploy。
- **主人升級**：背景／相框只喺主人自己毛孩頁面嘅「裝飾」出現（預覽套落毛孩相片），唔喺心意彈窗。
- **分享彈窗**：`components/ui/ShareModal.jsx` + `lib/shareCard.js`（Canvas 繪製 4 尺寸 × 4 款式＋隨機；儲存 PNG；15 秒影片用 MediaRecorder，瀏覽器支援 mp4 就輸出 mp4，否則 webm）。
- **連結預覽**：`/0002` 頁（`app/[id]/page.js`）帶 Open Graph 標籤，og:image = `/api/og?id=0002`（1080×1350，字體 `app/api/og/NotoSansHK-Bold.ttf` 為子集字體，極罕用字可能顯示不到）。網址可用 `NEXT_PUBLIC_SITE_URL` 改（預設 https://petmemorialisland.com）。
- 如用 Supabase：請重新執行最新 `FIX_SUPABASE.sql`（已加入 `free_claims` 的 kind 約束移除）。

## 第二十輪：立體靈位放大

- 撳靈位 → 鏡頭 0.8 秒推近該格正面（`CameraRig.jsx`），`components/world/ShrineDetail.jsx` 即時掛載放大版 3D 靈位（相框款式、名牌、兩邊木層架、玻璃門、背景牆、節日燈串）；退出即卸載並釋放貼圖／幾何體。同款禮物零件用 InstancedMesh，免費小禮物共用一張 emoji 圖集。
- 免費小禮物放層架（最多 12 款，同款疊 ×N）；付費特別禮物為 3D 模型放底座前排（最多 6 件，下面細字顯示送禮人名）；放唔晒顯示「+X」，撳落睇全部禮物清單。
- 介面（`PetPanel.jsx`）：頂部「送禮人＋X 人來看過 · 今日 X 人」、底部固定工具列（心意／日記／留言板／分享／裝飾〔只限主人〕）、左右箭嘴換格（鍵盤 ←→、手機左右掃）、返回／Esc／向下掃退出。GM 掣只喺管理員登入後出現。
- 到訪人數為真實數字：`POST /api/visit`（同一 uid 每日 1 次，主人自己唔計）；Supabase 要先執行最新 `FIX_SUPABASE.sql`（新增 `pet_visits`）。

## 第二十一輪：底部工具列＋禮物系統

- 工具列：獻花／蠟燭／禮物（右上角數字徽章）、日記、留言板、分享、裝飾（只限主人）；米白圓角。
- 獻花、蠟燭、小禮物：每位訪客對每隻毛孩每日各 1 次，一律走 `/api/free`（kind：`f`＋slot／`l`＋slot／`c`＋slot，記喺 `free_claims`）。獻花唔記名，蠟燭記真實名（30 日），花束按數量分 1–10／11–30／31–100／100+ 四級。
- 禮物彈窗 4 分頁：小禮物（免費）／特別心意／背景（46 款，HK$28，動態 6 款 HK$48，永久）／裝飾（8 款，60 日）。付費有預覽；`FREE_LAUNCH_MODE=1` 時 special／fest／bg／deco 全部「送出（開幕限時免費）」。
- 背景由 `lib/bgArt.js` 用 canvas 即時畫成水彩風（冇外部圖片）；主人喺「裝飾」切換已擁有背景（`/api/pick`，寫入 `bgpick` 紀錄）。展示櫃小格用 5 款 shader 家族近似。
- 裝飾零件 `lib/decoParts.js`，靈位同預覽共用。

## 第二十二輪：放大靈位重做
- 放大時隱藏玩家／NPC／名牌；鏡頭按實際 FOV 計距離，靈位約佔畫面 78%（`shrineDist`）；`.zv-dim` 用 mask 開窗，窗口外模糊＋調暗 60%（窗口位置由 `ShrineDetail` 每格量度）。刪除左右箭嘴／掃動／鍵盤切換。
- 禮物全部 3D：免費 `components/world/FreeItems.js`（26 款低多邊形），特別 `SpecialItems.js`（長明燭、花束、天使翼、小皇冠更精緻）＋光暈／閃粉／接地陰影；星星燈串沿相框邊。
- 付費預覽 = `ShrinePreview`（同一個 3D 靈位，±10° 輕轉），一版睇晒；預設腳印圖改藍色（`lib/paw.js`）。

## 第二十三輪：分享到 WhatsApp 修正
- 文字一律 `encodeURIComponent`＋`toWellFormed`（去孤立代理字元）；冇用 escape／手動替換／slice 截斷。
- 手機：`navigator.canShare({files})` → `share({files,text})`；電腦：複製圖片到剪貼簿＋提示，開 WhatsApp Web；否則 wa.me。
- `/[id]` 伺服器輸出 OG（為 XX 送上思念／epitaph／1200×630）；`/api/og` 輸出 JPG < 300KB（sharp）。

## Round 24 — 手機版操控修正
- 只有「輕點」(按下 <250ms 且移動 <10px、單指) 先會行去該位置；拖動 / 長按 = 轉鏡頭，放手唔會行。
- 點擊後目的地顯示淡色圓圈，到達後消失。
- 雙指縮放期間及之後唔會行。
- 點擊相框/靈位/NPC/物件只開功能，唔行路。
- 左下搖桿不變；推搖桿會取消點擊目的地。
- 搖桿同鏡頭以 pointerId 分開追蹤，可同時操作。
- 電腦版不變。

## Round 25 — 手機版介面（≤820px 或觸控裝置；電腦版不變）
- 樓層資訊條搬到標題下面、靠左。
- 底部刪走「思念長廊／留言牆／樓層」掣；傳送塔合併樓層（上）＋其他地點（下）。
- 底部只剩「傳送塔」「新增我的毛孩」，喺搖桿右邊（間距 16px）。
- 右上角新增「🐾 我的」（本機有登記毛孩先顯示）：1 隻直達放大靈位；多隻向下彈清單。
- 底部聲明 11px、最多 2 行；實體點燈句改為「實體點燈服務即將開放。」（全站共用文字）。


## Round 26 — GM 單一密碼及免費送出
- 設定內單一密碼登入，伺服器驗證 `GM_PASSWORD`，成功後發 30 日 HMAC 簽名 HttpOnly Cookie；所有 GM API 共用驗證。
- Vercel 設定 `GM_PASSWORD` 及 `GM_TOKEN_SECRET`（至少 32 字元隨機值）。同一 IP 連續錯 5 次鎖 15 分鐘。
- GM 購買沿用一般預覽及送禮人輸入，伺服器直接入帳 `payment_type='gm_free'`；實體點燈 `lamp` 標 `gm_test`；公開 API 不回傳付款類型及 GM 記錄。
- 收入統計使用 `paid_gifts` view，排除 `gm_free`。

## Round 27 — 手機版修正（≤820px／觸控裝置）
- 底部聲明（site-foot）手機版隱藏；條款／私隱連結喺齒輪設定入面。
- 搖桿＋兩個底部掣：`bottom: calc(16px + env(safe-area-inset-bottom))`，底部對齊。
- viewport：`maximum-scale=1, user-scalable=no, viewport-fit=cover`（app/layout.js `viewport`）；canvas `touch-action:none`、其他介面 `manipulation`；`gesturestart/change/end` preventDefault；輸入框 ≥16px（Stripe 付款欄位手機版 fontSizeBase 16px）；`100vh`→`100dvh`。
- 彈窗最高 `100dvh − 安全區域`，內部捲動；`.s2-buy`／`.pay-go` sticky 固定底部。

## Round 28 — 付款頁
- 條款句只保留「確認付款」上面一句（連結改相對路徑 /terms /privacy，唔再指 vercel.app）；刪走付款頁底部「本島提供紀念服務…」；標題「供奉」→「送上」。
- 快捷付款（Apple Pay／Google Pay）區塊逾時後改為「收成 0 高度」而唔係 display:none，避免 iPhone 較慢載入時 Stripe 元件喺隱藏容器入面永遠唔 ready。
- console 診斷：非 pk_live、非 https、vercel.app 網域或 iframe 時會 console.warn。

## Round 29 — 放大靈位頂部資訊區
- 置中、無框、深啡漸變淡出；返回掣獨立左上角；名字襯線白色大字（手機 ≤28px），其餘行 `Fit` 元件自動縮字（紀念語最多 2 行）。
- 內容：名字／年月／紀念語＋主人名（`pets.owner_name`，FIX_SUPABASE.sql）／蠟燭行（金色名字虛線，撳開全部點燭者）／來訪（真實 pet_visits）／非中文紀念語顯示「🌐 查看翻譯」（`/api/translate`：有 `ANTHROPIC_API_KEY` 用 Claude，否則 MyMemory）。
- CameraRig：按資訊區底邊同操作列頂邊量度剩低空間，自動縮放並置中靈位。
- 順手修 bug：`load()` 舊樓層過期回應不再標記已載入（跨樓層連結／「我的」會跳唔到靈位）。

## 第三十輪：放大靈位畫面
1. **刪走「日記」**：工具列只剩 獻花／蠟燭／禮物／留言板／分享（主人多一個「佈置」）。任何訪客都可留言（名字必填）。主人（持有建立毛孩時取得嘅主人金鑰）喺自己嘅靈位可刪留言；主人寫嘅留言標示「主人留言」並置頂。舊日記內容保留，併入留言板置頂。
2. **「裝飾」→「佈置」**（🎨 不變），手機版主人可見（六粒掣平均分佈）。
3. **手機放大睇靈位**：雙指最大 2.5×、單指拖移（限制喺靈位範圍內）、雙擊還原；桌面滾輪縮放＋拖移。只控制 3D 鏡頭，網頁縮放仍然鎖死。
4. **靈位相片最多 5 張**：新增／編輯可揀多張，第一張主相；相框每 6 秒淡入淡出；撳相框開全螢幕檢視（左右掃／箭嘴）；超過 5 張提示開通「回憶相簿」（HK$68，最多 50 張），相簿入口喺檢視器內。「佈置」面板新增「靈位相片」編輯區。
5. **順手修正**：蠟燭冇名顯示「N 位朋友點亮了蠟燭」；獻花／蠟燭／禮物現會寫入到訪紀錄（每人每日一次）。
需要喺 Supabase 執行 FIX_SUPABASE.sql（`pet_visits`、`owner_name`、`photo_urls`、`owner_key`）。

## 第三十一輪：佈置權限＋留言檢舉
- **佈置人人可買**：工具列固定六粒（獻花、蠟燭、禮物、留言板、分享、佈置）。「佈置」分 A 送佈置（相框、背景、裝飾、背景音樂、回憶相簿、生平故事、套餐；任何人、有預覽、記送禮人名）同 B 管理（只限主人：切換已擁有背景／相框、靈位相片）。新送背景／相框即時套用（`ownerCfg` 取最後一次購買）。
- 管理動作由伺服器驗證主人金鑰（`/api/pick`、`/api/extras`）；未有金鑰嘅舊毛孩暫時沿用舊行為。
- **留言檢舉**：主人唔可以再刪留言。每條留言有「檢舉」（粗口／騷擾、廣告、與毛孩無關、其他）→ `/api/report` 寫入 `reports`；同一人只計一次，3 個唔同檢舉人即自動隱藏（`notes.hidden`）。
- **GM 後台**：齒輪 › 「🛡 檢舉／訊息」：檢舉清單（駁回＝恢復顯示、刪除留言）同聯絡訊息。全部經 `/api/gm`（伺服器驗證 30 日簽名 HttpOnly GM Cookie）。
- **聯絡我們**：齒輪 › 「聯絡我們」，表格寫入 `contact_messages`。電郵顯示用環境變數 `NEXT_PUBLIC_CONTACT_EMAIL`。
- SQL：`FIX_SUPABASE.sql` 最底「第三十一輪」（`notes.hidden`、`reports`、`contact_messages`）。

## 第三十二輪：1F 服務台、通告板改良、今日掛念付費畫架
- **SQL**：`ROUND32.sql`（亦已附於 `FIX_SUPABASE.sql` 最底）：`memories`、`memory_likes`、`memory_comments`、`comfort_notes`、`comfort_thanks`、`content_reports`、`feedback`、`spotlight_bookings`。全部 RLS 開啟、冇 policy（只有伺服器 service key 讀寫）。
- **服務台**：`components/world/ServiceDesk.jsx`（位置常數 `DESK` 喺 `components/hall/layout.js`）、視窗 `components/ui/Desk.jsx`；`/api/find`（搵毛孩）、`/api/feedback`（意見箱）；`/about` 簡單頁。
- **通告板**：位置常數 `BOARD`（layout.js），放大 1.5×（`HallProps.jsx` 的 `BOARD_SCALE`）；`components/ui/Board.jsx` 三分頁：回憶分享（`/api/memories`）、今天（`/api/today`，按年月同月）、安慰的話（`/api/comfort`）。檢舉走 `/api/report`（`type`: memory／mcomment／comfort），3 個不同檢舉人自動隱藏，GM 後台（齒輪 › 🛡 檢舉／訊息）可駁回或刪除；意見箱喺同一後台第三個分頁。
- **今日掛念**：畫架位置常數 `TODAY`（layout.js）；`/api/spotlight`（GET 名單＋各日名額，POST 預訂）、`components/ui/Spotlight.jsx`；付款走 PaymentIntent（`metadata.kind='spotlight'`），`lib/recordGift.js` 入帳；GM 免費、開幕免費（`FREE_LAUNCH_MODE=1`）、示範模式直接入帳。每日最多 6 個，同日多隻每 10 分鐘輪流，未滿以「今日紀念」補位。

## Round 33 — 1F 大廳三物件位置／大小
方向：由入口行入、面向紅地氈盡頭（右＝+x、左＝-x、前＝-z）。全部喺 `components/hall/layout.js`：
- `BOARD`（通告板，右側 x3.8 z1.2，面向入口，1.5× 喺 `HallProps.jsx` 嘅 `BOARD_SCALE`）
- `DESK`（服務台，右牆落地玻璃旁 x7.2 z-1.2，rotY -π/2 背牆面向大廳）、`DESK_HINT_DIST`（提示出現距離 4.5 m ≈ 3 身位）
- `TODAY`（今日掛念畫架，左側 x-4.4 z1.2，`scale` 2×，面向入口）、`CARPET_END`（紅地氈終點固定）
服務台：已刪頂框同吊牌，櫃面改細枱牌「服務台」；行近浮現「撳一下了解更多」，撳櫃枱先開視窗（唔再自動彈出）。電腦版底部「思念長廊」「留言牆」按鈕已移除。

## Round 34 — 電腦版 UI 同手機版統一
同一套元件／CSS（`app/hall/hall.css` 嘅第 25/27 輪規則唔再限手機），電腦版只加 `@media (pointer:fine) and (not (any-pointer:coarse))` 尺寸調整（檔尾「第三十四輪」）。
- 滑鼠裝置（`page.js` 嘅 `isDesk`）唔顯示操縱桿；觸控電腦／平板照舊顯示。
- 頂部、底部（傳送塔＋新增我的毛孩，置中、離底 24px）、傳送塔內容同手機版一致；底部聲明已刪（條款／私隱喺齒輪設定）。
- 彈窗電腦版最闊 480px 置中。

## 紀念島通告板（GM 管理）
- 木製通告牌方向向入口右側旋轉 45°。
- 通告板分為「紀念島通告」及「最近更新項目」兩欄；畫面上的實體黑板會各自顯示最新一則。
- 已登入 GM 可在「紀念島通告板」點擊右上通告入口，選擇分類、輸入內容並發佈；一般訪客只可閱讀。發佈 API 會在伺服器端驗證 GM token。
- 升級現有 Supabase 專案，請在 SQL Editor 執行 `NOTICE_UPDATE_CATEGORY.sql`（或重新執行已包含欄位的 `supabase.sql`）。舊通告會自動歸類為「紀念島通告」。

## Round 35 — 靈位鎖定＋日期時間返主畫面
- 打開靈位（放大）後，其他靈位唔再可以撳／hover（`Kiosks.jsx` 嘅 `locked`、`page.js` 嘅 `onFocus` 守衛）。
- 日期、時間、天氣同「實時／日／昏／夜」切換放返主畫面左上（樓層資訊條下面，`.timebar2`），設定入面已移除。

## Round 36 — 獻花即獻／GM 無上限／刪除毛孩同步
- 獻花：撳「獻花」即送（四款花輪流），頭頂＋提示 3 秒；今日已獻就彈「今日已獻花，聽日再嚟探牠」。揀花彈窗已刪。
- GM 免費禮物／獻花／蠟燭無每日上限：`/api/free` 用 `gmAuth`（HttpOnly 簽名 Cookie）喺伺服器判斷，前端自報無效；介面冇 GM 字眼。
- 「我的」每次打開向 `/api/pet` 重讀，404＝已刪除→自動由 `pm_mine`／`pm_key_*` 清走；撳到已刪除嘅靈位顯示「呢個紀念位已被移除，如有疑問請聯絡 support@petmemorialisland.com」。
- GM `deletePet` 後釋放編號，並清走該編號嘅 `free_claims`、`pet_visits`，新毛孩唔會承繼舊記錄。

## Round 37 — 今日掛念畫架 / 彈窗 / 靈位蠟燭與獻花
- 預設圖統一為藍色貓掌（`components/ui/PawImg.jsx`、`lib/paw.js`），畫架、彈窗、列表、3D 相框全部沿用。
- 畫架下方加闊木架，顯示當前毛孩收到的禮物（付費前置放大＋送禮人名；免費兩側 ×N；最多 8 件，其餘 +X）。
- 彈窗改為：當前毛孩＋探望 → 獻花／點蠟燭／送禮物 → 搜尋毛孩 → 預覽與放上畫架。
- 靈位只顯示一支蠟燭／一束花＋總數標籤，分 4 級（1–9／10–49／50–199／200+）；分享卡與底部徽章同一總數。

## Round 38 — 靈位相框放大
- 放大靈位相框（`ShrineDetail.jsx`，`FKD`／`FYD`）：相片 0.58×0.77（3:4）、外框 0.66×0.86，底邊貼近底座；相片貼圖 512×683。
- 層架縮窄（`SHELF_X`=0.72、闊 0.4）；付費禮物改放兩側（`PAID_X`，上限 4 件）；花束左（`BX`）、蠟燭右（`CX`）。
- 大廳格仔（`cellStyle.js`／`Kiosks.jsx`）：相框同相片同步放大，層架收窄，相片圖集每格 150×200（2048² 內 12×10）。
- 修正：詳細靈位相片貼圖冇套用到物料（photo 一直白色）；改為按有冇相片重建物料（`key`）。
- GM 掣收入右上角「⋯」選單；日期列圖示改 🗓。

## Round 39 — 蠟燭／邀請送背景／改名「毛孩紀念島」
- 靈位內蠟燭、獻花固定只顯示一支／一束，數量只喺底部工具列徽章顯示（靈位內數字標籤已移除）。
- 邀請：`/i/<邀請碼>` → 記低 `pm_inv` → 新增毛孩成功後 `POST /api/invite {action:'redeem'}`；`GET /api/invite?uid=` 取自己嘅邀請連結。
  規則：自己（同 uid／同裝置 Cookie `pm_dev`）邀請自己唔計；同一裝置只可以做被邀請人一次；活動期至 2026-12-15（`lib/invite.js`）。
- 6 款限定背景 `bg_inv_*`（`lib/bgs.js` `INVITE_BGS`，`lib/bgArt.js`）：唔入商店、唔可以購買。
- 資料庫：執行 `INVITES.sql`（`invite_codes`、`invites`）。GM 後台「邀請記錄」可取消邀請（獎勵作廢）。
- 全站舊名統一改為「毛孩紀念島」（私隱／條款/聲明內嘅「本館」「館內」同步改「本島」「島內」）。

## 第 40 輪：邀請邏輯＋分享彈窗瘦身
- 擁有者所有分享（彈窗按鈕、分享卡連結、Open Graph）自動帶 `?r=邀請碼`；訪客開任何 `?r=` 連結會記低 30 日（`pm_inv`），之後新增毛孩即計邀請。非主人分享唔帶碼。舊 `/i/邀請碼` 連結照常有效。
- 補填：新增毛孩成功畫面有輸入框；「我的」清單有「填寫邀請碼」（新增第一隻毛孩 7 日內、未有邀請記錄先出現；後端以毛孩年齡 ≤7 日把關）。
- 邀請碼改 6 位英數（無 0/O/1/I/L），「我的」顯示並可複製。規則（自己／同裝置／活動期）後端照舊執行，UI 唔寫。
- 6 款限定背景縮圖喺「佈置」；鎖住嘅撳「邀請朋友解鎖」直接開分享彈窗。
- 分享彈窗：刪走底部「傳送連結／複製文案」同獨立邀請彈窗；「分享到」改單行 icon（複製、WhatsApp、Facebook、Instagram、Threads、更多），可橫向捲動；複製 icon 下面短暫顯示「已複製 ✓」；下方加一行邀請提示（主人專屬，活動完自動隱藏）。

## 第 41 輪（版本 R41，2026-11-15）：館內時間搬入設定＋通告 1000 字
- 主畫面刪走「實時・日・昏・夜」掣；齒輪設定加「🕒 館內時間」（實時預設／日間／黃昏／夜晚），記喺 localStorage `pm_time`。日期天氣行保留並縮細。`?time=` 測試參數仍然優先、唔會寫入記憶。
- 通告上限 120 → 1000 字（`app/api/notice/route.js`），保留換行；GM 輸入框 6 行＋「X / 1000」；通告彈窗保留換行並可捲動；3D 板面頭 3 行＋「…撳睇全文 ›」，撳板直接開通告全文。
- 資料庫：執行 `NOTICE_1000.sql`（`supabase.sql` 已同步改為 1000）。

## 第 42 輪（版本 R42，2026-11-15）：開幕免費期
- 檢查結果（改前）：只有 `FREE_LAUNCH_MODE=1` 環境變數，冇結束日期；只包 special／fest／bg／deco，錯包今日掛念預約；主人升級＋套餐唔包；主畫面冇橫額，只喺彈窗按鈕有小字。
- 現在：`lib/launch.js` 係唯一來源——`FREE_LAUNCH_END_DEFAULT = 2026-11-30T23:59:59+08:00`（環境變數 `FREE_LAUNCH_END` 可覆寫、`FREE_LAUNCH_MODE=0` 緊急停止）、`FREE_LAUNCH_TABS = special/fest/bg/deco/owner/bundle`。判斷一律喺伺服器（`/api/checkout`、`/api/invite`、`inviteServer`），`/api/state` 回傳 `launch:{on,endsAt,left}` 俾前端顯示；前端倒數用伺服器 `left` 減本機經過時間。
- 範圍：包括特別心意、節日、背景、佈置裝飾、相框、相簿、背景音樂、生平故事頁、套餐；唔包括今日掛念預約（`/api/spotlight` 已移除免費分支）、實體點燈、天燈。免費期入帳嘅 gifts 同付費一樣永久保留（`payment_type='launch_free'`，舊 DB 冇該欄會自動退回不寫）。免費路徑現在會寫入 `wish`（bgm 選曲、套餐內容），並且唔再依賴 STRIPE_SECRET_KEY。
- 邀請送限定背景共用同一結束時間（`lib/invite.js` 改用 `launchActive`）。
- UI：主畫面日期天氣行下面橫額（`components/ui/Launch.jsx`，最後 3 日改「開幕免費最後 X 日」）、禮物／佈置／服務台同一句、價錢劃線＋「開幕免費」、掣「免費送出」。

## 第 43 輪：取消開幕免費
- `FREE_LAUNCH_TABS = []`（`lib/launch.js`）：所有付費項目照常 Stripe 收費，主畫面橫額、彈窗提示、劃線價、「免費送出」全部消失；今日掛念預約本來就收費。
- 保留「邀請送限定背景」，結束時間照用 `FREE_LAUNCH_END`（預設 2026-11-30 23:59:59 HKT）。想重開免費：把 `FREE_LAUNCH_TABS` 改返原本六類。

## 第 44 輪（版本 R44，2026-11-15）：/privacy 內文換成最新版本（只改 lib/legalText.js 嘅 PRIVACY；TERMS 未動）

## 第 45 輪（版本 R45，2026-11-15）：/legal 合併頁＋付費心意 30 日
- `/legal`（服務條款及私隱政策，頁頂兩個錨點掣）；`/terms`→`/legal#terms`、`/privacy`→`/legal#privacy`（next.config.mjs redirects）。設定／付款句／頁底聲明／服務台連結改為單一「服務條款及私隱政策」。內文 `lib/legalText.js`（TERMS／PRIVACY，`###` 細標題）；公開文字已無 Vercel、Supabase。
- special／fest／deco 付費心意 `days` 60 → 30（只影響之後新送，已入帳禮物保留原到期時間）；相關說明文字同步。

## 第 46 輪（版本 R46，2026-11-15）：靈位音樂盒改用真實音色錄音檔
- 停用 Web Audio 振盪器合成。音色：General MIDI「Music Box」錄音樣本（FluidR3_GM，MIT 授權，來自 gleitz/midi-js-soundfonts），60 個音已放入 `assets/soundfont/music_box/`（只用於離線渲染，網頁運行時唔會載入）。
- `scripts/render-musicbox.py`：用樣本按樂譜混音、加輕微木盒混響、尾音循環折返（無縫循環）、峰值限制 0.70 再編碼 → `public/music/t1..t5.mp3`（76–108 秒，64kbps，每首 < 1MB）。重新渲染：`python3 scripts/render-musicbox.py public/music`（需 ffmpeg、numpy、scipy）。
- 曲目（t1..t5＝原本 5 個購買選項，舊購買自動對應新曲，免再付款）：t1 晚安搖籃（Brahms）、t2 小星星、t3 午後微光（Satie Gymnopédie No.1 主題）、t4 永遠陪伴（Pachelbel Canon 主旋律）、t5 溫柔祈願（TRACKS 次序同此一致）（Greensleeves；Gounod Ave Maria 旋律未能可靠核對，故改用旋律確定嘅公有領域曲）。
- 播放：`lib/musicbox.js`（Web Audio buffer 循環）。打開靈位放大頁自動播放該靈位購買嘅曲；離開即停；畫面有 ⏹/▶ 同音量條（音量記喺 localStorage `pm_mb_vol`）。
- 大廳背景音樂（`components/world/audio.js`）音色冇改，只加 `duck(v)`：音樂盒開始時約 1 秒淡出、停止後約 2 秒淡入。
- 購買頁（背景音樂／套餐）每首旁有「▶ 試聽 10 秒」（最後 1 秒淡出）。
- `lib/gifts.js`：TRACKS 改名、背景音樂說明更新。

## 第 47 輪（版本 R47，2026-11-16）：廟宇／教堂預載 + LOD
- 刪走「行到先載入」（`useNear`）：廟宇、教堂、祈福服務牌、神壇同 NPC 喺入島時一次過掛上場景，之後一直存在。
- 載入畫面（`app/hall/page.js` `.ld-ov`）：顯示進度 %（場景 → 貼圖上傳 → shader 編譯 → 預畫兩幀 + 資料），載完先消失，之後換層／傳送唔會再出現；最多等 30 秒保險。預載邏輯喺 `components/HallScene.jsx` 的 `Preload`（強制可見、取消視錐剔除預畫，再還原）。
- LOD（`components/world/Lod.jsx`）：距離由建築邊界起計。近 <10 米＝完整（燭光、粒子、內殿、NPC）；中 10–30 米＝外形完整，關內部細物、燭光、粒子；遠 >30 米＝只剩牆身＋屋頂＋台基。±1.5 米遲滯，切換用約 0.5 秒淡入淡出；level 只存 ref，唔觸發 React 重繪。
- 動畫暫停：`GlowPoints`（燭光／光塵）同香煙 `Smoke` 喺遠處唔再跑 `useFrame`；`Candles.jsx` 加 `uFade`（預設 1，近距離外觀不變）。
- 貼圖：`canvasTex` 上限 1024px（廟宇／教堂貼圖本身全部 ≤512px，全部程式生成，冇外部模型或圖檔）。

## 第 48 輪（版本 R48，2026-11-16）：修正 iPhone 靈位 3D 空白（疑似記憶體／WebGL context lost）
- 音樂盒：唔再用 Web Audio 將成首歌解碼入記憶體（約 35MB／首），改為 `<audio>` 串流播放單一 mp3（64kbps，每首 < 1MB，已刪 ogg）；音量用 MediaElementSource+GainNode（iOS 忽略 audio.volume）；延遲 0.7 秒才開始，所有步驟獨立 try/catch，失敗只影響音樂。
- 預載：`Preload` 只處理廟宇／教堂（LodBuilding 群組），唔再強制整個場景預畫；手機（low）只編譯 shader + 上傳貼圖，唔預畫。
- 3D 容錯（`components/HallScene.jsx`）：監聽 `webglcontextlost`／`restored`（1.5 秒內未還原就重建 Canvas）；`SceneBoundary` 接住 3D 例外自動重建（60 秒內最多 6 次）。

## 第 49 輪（版本 R49）：iPhone 靈位 3D 空白——診斷開關（未找到根因）
- 網址參數（`lib/dbg.js`，平時無影響）：`?dbg=1` 左上角顯示 WebGL 限制／shader 錯誤／context lost／JS 錯誤／即時 programs·geom·tex·tris；`?nobld=1` 唔掛載廟宇教堂（R47）；`?nopre=1` 唔預載（R47）；`?nomusic=1` 唔播音樂（R46）。

## R50 戶外市集攤檔外觀
- `STALLS` 改為 4 個小攤檔（水彩畫像／羊毛氈公仔／3D 手辦／紀念相冊），x = −4.5, −1.5, 1.5, 4.5，沿微彎弧線排列，面向長廊；攤檔之間有小燈柱同小盆栽（`STALL_FIXTURES`）；碰撞箱縮細，兩側可行入。
- `components/world/Stalls.jsx` 重寫：4 個攤檔共用同一套幾何體（只係顏色同道具不同）；圓角木櫃檯＋三塊木板前面、兩支木柱、條紋帆布頂篷（半圓邊用 InstancedMesh）、奶油色木招牌、4 粒燈泡（夜晚用 glow 貼圖發暖黃光，日間熄，無真光源）。
- 效能：每個攤檔包 `LodBuilding`；遠處只畫櫃檯＋頂篷；中距離加木板／柱／招牌／燈泡；近距離（<10 米）先有道具細節。
- 互動：行近（2.8 米）或點擊攤檔彈出 `StallCard`（名稱、一句介紹、示意圖、「即將開放」），無落單、無價錢。
- 順手修正：`Preload` 完結時還原 visible 會誤將 LOD `Detail` 組隱藏（預載期間玩家已行近嘅情況），改為以 Detail 當刻狀態為準。

## R51 外觀四項
1. 刪除「喵星太空港」：`Rocket.jsx` 內航站樓（玻璃拱頂、白色底座、招牌）整座移除，火箭／發射台／發射塔保留；原位恢復草地（`Island.jsx` 草／花／樹避讓半徑由 `ROCKET.r+12` 縮至 `ROCKET.r+4`）；同步移除航站樓碰撞圓同「rocket2」NPC 興趣點（`layout.js`、`crowdPois.js`）。傳送點只有「🚀 火箭站」（火箭旁），原本就冇太空港傳送點。
2. 廟宇牌匾：`Temple.jsx` 牌匾改「慈愛寺」，金字深色底＋金邊，闊 3.0 m，貼喺正門上方正中（z=門中線），橫放。原本字面平面冇轉向（側向牆面）所以睇落被切；已轉正。牌匾正前方嘅 3 盞燈籠移走免得遮字。
3. 教堂：`Chapel.jsx` 新增 `Facade`：正面大圓形玫瑰窗、兩側外牆各 3 個尖拱彩色玻璃窗（藍紅金綠，貼圖）、屋脊金色十字架、深木色拱門；夜晚玻璃用 glow 貼圖（additive sprite）透光，無真光源。
4. 主館：新 `world/HallFront.jsx`：「毛孩紀念館」招牌（夜晚背光）、兩級淺色石階、兩盆圓形小樹（對稱）、兩盞復古燈柱（夜晚亮暖光）、13 個貓掌印地燈（InstancedMesh，日間淡、夜晚發光）、外牆底花槽（粉／白小花）、木長櫈；`Architecture.jsx` 外牆改淺暖米色。新增碰撞：花槽、長櫈、盆栽、燈柱（`layout.js`）。

## R52 網站連結預覽圖
- `public/og-home.png`（1200×630，230 KB）；`lib/homeMeta.js` 集中首頁預設 OG／Twitter 設定，`app/layout.js` 與 `app/i/[code]/layout.js` 使用，由伺服器輸出於 HTML `<head>`（已用 curl 驗證）。
- `/[id]` 毛孩頁維持原有專屬分享卡（`/api/og?id=`）；搵唔到毛孩時沿用預設。

## 第 53 輪：手繪水彩畫像產品頁＋落單流程（只改呢部分）

- 入口：市集「水彩畫像」攤檔（點擊攤檔／行近攤檔介紹卡嘅「查看・落單」）；靈位「佈置」最底新增「🎨 為牠畫一幅手繪水彩」，自動帶入該毛孩名同靈位相片。
- 產品頁 `components/ui/Watercolor.jsx`：標題 → 示範圖（橫向滑動、撳放大，`public/watercolor/demo-N.jpg`，每張 <300KB）→ 簡介（`lib/watercolor.js` 嘅 `WC_INTRO`）→ 尺寸／畫法（預設 30×30、全身＋背景）→ 上載相片（每隻 1–3 張，前端縮圖；長邊 <1000px 或太暗會警告但可繼續）→ 備註（≤200 字）→ 須知（`WC_NOTICE`）→ 收件資料 → 底部固定「合計＋前往付款」，須剔選同意先可付款。
- 價錢全部喺 `lib/watercolor.js`（`WC_PRICE`、`WC_EXTRA`）；伺服器一律按呢份表計算金額，唔信前端。額外毛孩 +388／隻（同一幅畫，最多 +3）。
- API：`/api/wc-upload`（相片 → Supabase Storage `pets` bucket 的 `wc/` 路徑；示範模式存記憶體）、`/api/wc-order`（建立訂單＋Stripe PaymentIntent，metadata.kind=`wc_order`）。付款成功經 webhook／`/api/confirm` → `recordPaidIntent` → `markWcPaid`（冪等，只有首次 unpaid→paid 先寄確認電郵）。**唔受開幕免費／邀請活動影響，一律收費**；GM 登入落單 = 免費測試訂單（`gm_test=true`、唔經 Stripe）。
- 資料庫：`supabase.sql` 最底新增 `orders` 表（請喺 Supabase SQL Editor 執行一次）。
- 確認電郵 `lib/mail.js`（Resend REST）：需要環境變數 `RESEND_API_KEY`、`MAIL_FROM`（網域須喺 Resend 驗證）；未設定只寫 log，唔影響落單。
- GM 後台：「水彩訂單」分頁，顯示訂單詳情、下載客人相片、狀態下拉（已付款 → 繪畫中 → 待客人確認 → 已寄出 → 完成）。
- 未做／注意：Stripe 真實付款未喺本機測試（只測示範模式同 GM 測試單）；第 4 張示範圖未收到，收到後放 `public/watercolor/demo-4.jpg` 並加入 `WC_DEMOS`。

## 第 54 輪：分享彈窗邀請橫額（邀請邏輯不變）

- 檢查結果：主人分享嘅複製／WhatsApp／Facebook／Threads／更多／分享卡網址全部自動帶 `?r=邀請碼`（實測）；訪客分享唔帶。唯一例外：邀請碼未載入完（/api/invite 慢或失敗）時連結暫時冇 `?r=`。
- 原有細字提示用客戶端時鐘判斷（`inviteActive()` 喺瀏覽器讀唔到 FREE_LAUNCH_END／FREE_LAUNCH_MODE），而家改用伺服器時間：新增 `GET /api/invite?status=1` → `{active, endsAt}`（唔產生邀請碼）。
- 分享卡預覽同尺寸選擇之間：主人見到淺金色橫額（🎁＋3 張限定背景縮圖，撳開同頁展開 6 款＋「已邀請 X 位」）；訪客見到「你都可以為自己嘅毛孩留個位…」，撳關閉彈窗並開新增毛孩（`onAdd`）。活動結束（伺服器時間 11月30日 23:59:59 HKT，或 FREE_LAUNCH_MODE=0）後兩者自動隱藏。

## 第 55 輪：修正新增毛孩（pets_slot_check）＋自選靈位

- 資料庫：執行 `R55_FIX_SLOT.sql`（`check (slot >= 0)`＋slot unique index）。樓層數／每層容量由程式控制：`lib/gifts.js` 嘅 `FLOORS=20`、`SLOTS_PER_FLOOR=120`、**`OPEN_FLOORS=10`**（加樓層只改呢個數字，最大 FLOORS）。
- 樓層：所有開放樓層嘅所有空位都可以揀（`openFloorsOf()` 固定回傳 OPEN_FLOORS，唔再一層滿先開下一層）。
- 防撞位：揀位只係暫時；`POST /api/pets` 先檢查空位再寫入，最終由資料庫 unique(slot) 保證；撞位回 409 → 前端提示「呢個位啱啱有毛孩入住，請揀另一個位」並刷新平面圖。上載咗相但寫入失敗會清走相。
- 錯誤訊息：前端統一「儲存失敗，請再試一次」，詳細錯誤只喺 console／伺服器 log。

- **R55 修訂**：自選平面圖已撤回。新增毛孩＝行去想要嘅空位直接撳（原有 onFocus 機制，現已跨所有開放樓層）；「＋ 新增我的毛孩」按鈕自動放入目前樓層第一個空位。撞位提示、unique 保護、錯誤訊息保留。

## 第 57 輪：樓層鎖定、名牌／擁抱、星球「我的」、召喚毛孩

- 樓層：電梯顯示 `OPEN_FLOORS`（10）層；1F、2F 開放，之後上一層住滿七成（`UNLOCK_RATIO`，84/120）先解鎖下一層（`openFloorsOf(counts)`，`lib/gifts.js`）。未開放層顯示 🔒 同進度；伺服器（`/api/pets`、`/api/slots?recommend=1`）同樣按此規則擋。
- 名牌：其他玩家／NPC 名牌只喺 9 米內顯示（`Visitors.jsx` TAG_R、`Multiplayer.jsx`）；遠處玩家模型撳唔到。撳名牌直接送擁抱（唔再彈「同行嘅訪客」視窗；3 秒冷卻不變）。
- 星球上「我的」：`goSlot` 喺非島上場景直接打開靈位資料。
- 召喚：星球上「我的」選單新增「召喚我嘅毛孩嚟呢個星球」，自己嘅毛孩（任何品種）由天上降落喺身邊（`CatPlanet.jsx` summon）；離開星球即還原。

## 第 58 輪：星球開靈位鏡頭＋樓層鎖定文字
- 星球／非島上場景打開靈位：`focus` 只喺 place==='island' 先有，鏡頭唔會飛去島上靈位座標（之前會跑入星球地面，睇到一大片地）。
- 未開放樓層文字改為「下一層位置滿了就開放」（唔再寫七成／數字）；實際門檻仍然係 `UNLOCK_RATIO`。

## R59（只改 3 項）
1. **星球上開「我的」靈位面板有內容**：非島上場景（星球）面板中間顯示金框相片（可點開放大；無相片顯示 🐾），其餘資料／蠟燭／花／留言照舊。
2. **GM「刪除相片」徹底清除**：除主相外，一併刪走 `photo_urls` 相片清單、相簿／生平故事入面嘅相、回憶分享相片，以及 storage 內以 `slot-<編號>-`、`memory-s<編號>-` 命名嘅所有檔案；資料庫欄位清空。`deletePet` 同樣徹底（連 pet_extras）。
3. **主人有空位可繼續上載**：靈位面板加「＋ 上載相片（x/5）」入口（未滿 5 張先顯示），開啟佈置入面嘅相片編輯。

## R60（只改 2 項）
1. NPC 名：每次入場由名單隨機洗牌抽名（同一次入場內不重複），不再固定幾個。
2. NPC 變返「普通玩家」：NPC 行路時唔再繞開／推開用家，用家可以穿過。（神父、修士、廟祝本身一直冇碰撞體。）

## R61（只改 1 項）
分享卡（/api/og）按靈位已揀嘅背景系列用對應色調（草地綠／黃昏橙／櫻花粉／星夜藍／暖爐棕）；未揀背景維持原本深棕。注意：WhatsApp／Threads 等會快取舊卡，已分享過嘅連結要等快取更新（或加參數）先見新色。

## R62（修正 R61）
R61 誤將「揀咗嘅顏色」當成靈位背景（令預覽卡變綠）。改為：分享彈窗揀咗嘅款式（暖燭／奶白／星夜／花語）會以 `?st=` 帶入分享連結（暖燭為預設唔加），預覽卡 /api/og 同款色＋相框形狀（星夜為圓形），並加返思念句（毛孩思念句）。移除靈位背景對應色調。限制：彈窗內自訂嘅思念句暫唔帶入預覽卡（用毛孩原本思念句）；舊連結／已快取預覽要等更新。

## R63：開島限時免費試用（只改呢項）
- **活動時間**：`lib/launch.js` 的 `PROMO_START`／`PROMO_END`（預設 2026-11-20 00:00 ～ 2026-12-31 23:59:59 HKT，可用環境變數 `PROMO_START`／`PROMO_END` 覆寫，須帶 `+08:00`）；緊急停止 `PROMO_MODE=0`。全部以伺服器時間判斷。舊環境變數 `FREE_LAUNCH_END` 不再生效。
- **範圍**（`FREE_LAUNCH_TABS`）：特別心意、節日、背景（含動態）、相框／佈置裝飾／相簿／背景音樂／生平故事頁、套餐。不含邀請限定背景、今日掛念、實體產品（水彩等）、實體點燈、天燈。
- **試用**：`/api/checkout` 於活動期內直接寫入 gifts：`payment_type='trial'`、`trial_ends_at`＝PROMO_END、`expires_at`＝PROMO_END；每人每日最多 10 件（`trial_key`＝裝置 id／IP 雜湊，HK 日計），超出回 429「今日已試咗好多件，聽日再嚟 🐾」。Stripe 程式（`recordGift`、webhook、PaymentIntent）冇改。「保留佢」以 `keep:true` 走原本 Stripe。
- **自動收回**：試用項目 `expires_at`＝PROMO_END，所有讀禮物處（state／pet／board／extras）已用 `expires_at > now`，過咗就自動消失；毛孩、相片（5 張）、名字、年月、紀念語、留言、蠟燭花數字、免費小禮物同已付款項目不受影響。
- **UI**：主畫面橫額、價錢劃線＋「免費試用至 12月31日」、掣「免費試用」、首次入島提示框（`pm_promo_seen`）、靈位試用中標籤（只主人 UI）、12月24日起主人提示、完結後主人一次性提示（`pm_trialend_<slot>`）、「佈置」頂部「保留佢・HK$XX」。
- **SQL**：`PROMO_TRIAL.sql`（gifts 加 payment_type／trial_ends_at／trial_key）。未執行亦可運作（退回只靠 expires_at 收回；每日上限退回記憶體計數）。
- **測試**：`scripts/promo-test.sh`（demo 模式；`x-promo-now` 標頭只在示範模式生效，用嚟模擬 2027-01-01）。

## R64 — 手機放大靈位 3D 顯示不完整（iPhone Safari 橙色塊）
（"R64" 只係我自己嘅回合標記，並非 Vercel 版本號；未 push、未確認 Production。）
- 檢查：預覽（ShrinePreview）係獨立 `<Canvas>`＝獨立 WebGL context，同放大靈位（主 Canvas 內 DetailKiosk）唔共用 renderer；全專案冇用 setViewport/setScissor/setScissorTest，所以唔係 scissor 未還原。
- 最可疑原因（無真機，未能 100% 確認）：`.zv-dim` 用 `backdrop-filter: blur` + CSS `mask` exclude + 每格更新嘅 CSS 變數開窗，iOS Safari 對呢組合同 WebGL canvas 局部重繪處理有問題；加上預覽同主畫面雙 WebGL context 壓力。
- 修改：
  1. `.zv-dim` 改為四條純色塊（無 blur、無 mask），位置由 canvas rect 投影計；
  2. 新 `components/world/GlGuard.jsx`：`ResizeSync`（尺寸／DPR 變化即 setSize、setDpr≤1.5、camera.aspect）、`FirstFrame`（首格畫完先除遮罩）、`glRecover`（context lost 自動重建）；
  3. 預覽開啟時暫停主 Canvas（`pm-gl-pause`），預覽用淺色骨架 `.pv-skel` 代替任何橙色遮罩；
  4. 主 Canvas、預覽 Canvas 都掛 ResizeSync；預覽加 context-lost 重建。
- 測試（Chromium swiftshader，390×844）：流程 A/B/C 各 5 次，遮罩窗口有效、canvas＝視窗大小、預覽 canvas 已移除、截圖無大片橙色。

## R65 — 買完留喺靈位 + 特別心意 3D 精緻化
**第一部分（返回邏輯）**
- 新增 `lib/layers.js`：每層彈窗用 history.pushState（#pet-0006/gift/preview），瀏覽器返回／手勢返回／介面「返回」每次只關一層；全部關完先顯示靈位，再返回先離開去大堂。
- 免費送出／試用成功：自動關晒所有彈窗、返回靈位、鏡頭對準新禮物、閃光＋彈出動畫、頂部提示「已為 XX 送上 ○○」。
- Stripe 返回 URL 改為 `/0006?gift=success&gid=..&paid=1`，直接返該靈位並播同一動畫；取消付款返回禮物視窗。
- 放大靈位嘅「返回」先關彈窗，冇彈窗先離開。
**第二部分（特別心意）**
- 新增 `components/world/GiftModels.js`：全部特別心意（常年＋節日）獨立 3D 模型；小物件放底座前排，環繞類（天使翼／光環／燈串／花圈）圍住相框唔遮相，吊飾（紙鶴）由頂吊落。
- 同類用 InstancedMesh、只喺放大靈位載入、光暈用貼圖唔用真燈；每件下面有送禮人名牌；預覽頁用同一套模型。
- 修正：禮物同主人嘅音樂盒／相簿／故事／長明燭搶 4 個位，造成套餐用戶睇唔到新禮物；第 5 件起只顯示 +N；環繞類被當小物件互相疊。

## R66 — 放大靈位被大廳梳化遮住（只改呢項）
- 原因：手機窄畫面放大靈位時，鏡頭退得遠（約 5–6 米），底行靈位鏡頭高度只有約 0.6 米，剛好落喺走廊兩旁梳化（x≈±3.1）入面／後面，睇到一大塊橙色布面。本機舊版喺 slot 35（梳化正前面、底行）可重現。
- 修正（`components/HallScene.jsx`）：放大靈位期間，HallProps（梳化、茶几、燭台、通告板）、Entrance、ServiceDesk、WishTree 全部 `visible={false}`；退出放大即還原。
- 鏡頭位置最遠約走廊中線，唔會碰到對面牆；near=0.25 不變。

## R67 — 數據追蹤、GM 數據頁、電郵通知、可選帳戶登入
- **SQL**：`R67.sql`（新增 `events`、`owner_devices`、`pets.owner_user_id`；唔改現有資料）。設定步驟全部喺 `R67_SETUP.md`。
- **追蹤**：`lib/track.js`（前端）→ `/api/track` → `lib/events.js`。只記事件名、毛孩 ID、來源、裝置類型、匿名訪客碼（沿用 pm_uid）、少量 meta、時間；唔記 IP／個人資料；GM 瀏覽唔記錄；`payment_success`／`trial`／`bind_success` 只由伺服器寫入（前端偽造無效）。來源：直接／Threads／Instagram／Facebook／WhatsApp／邀請連結（?r=、/i/）／其他。
- **GM 數據頁**：`/gm/stats`（沿用 GM 密碼＋HttpOnly Cookie）、`/api/gm/stats`。今日／7 日／30 日／全部；數字卡、每日趨勢、漏斗（同一訪客逐步）、來源排行、付款／試用項目排行、邀請排行、水彩訂單。收入只計 paid（舊 Stripe 單 `stripe`／空值＋stripe_session_id 一併計），新單寫 `payment_type='paid'`；唔計 trial／gm_free／gm_test。
- **電郵**：`lib/notify.js`、`lib/dailySummary.js`、`/api/cron/daily`、`vercel.json`（每日 15:00 UTC＝香港 23:00）。即時：💰 新付款、🎨 新水彩訂單、⚠️ 留言被檢舉 3 次隱藏；新毛孩／意見併入每日總結。收件人 `ADMIN_EMAIL`；全部背景執行、失敗只寫 log；內容只有毛孩名同編號。
- **帳戶**：`lib/account.js`、`/api/account`、`lib/accountClient.js`、`components/ui/Account.jsx`。登入純可選；Google／Apple／電郵連結；登入後自動將本機金鑰對應毛孩綁定（`pets.owner_user_id`），換手機登入則為每隻已綁定毛孩發出新裝置金鑰（`owner_devices`，只存雜湊）；提議每部裝置每 7 日最多一次，「遲啲先」30 日內唔再提；設定內可登出／刪除帳戶（毛孩保留、變未綁定）。owner_user_id／電郵唔會喺公開 API 出現。Vercel Web Analytics：`@vercel/analytics`。
- 順手修正：示範模式 `/api/state` 唔再帶出主人金鑰雜湊。
