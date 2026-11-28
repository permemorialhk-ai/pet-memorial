// 開島限時免費試用（R63）：全站唯一一份「活動時間」＋「試用範圍」。沿用 R42 開幕免費嘅架構，改成「試用」：
//   · 活動時間：PROMO_START ～ PROMO_END（香港時間 UTC+8），由「伺服器時鐘」判斷，唔信訪客手機時間。
//   · 調整：喺 Vercel 設環境變數 PROMO_START / PROMO_END（一定要帶 +08:00，例如 2026-12-31T23:59:59+08:00）後重新部署；
//     緊急停止：PROMO_MODE=0（即時恢復 Stripe 收費、所有提示消失）。
//   · 試用項目寫入 gifts：payment_type='trial'、trial_ends_at=PROMO_END，而且 expires_at 直接設為 PROMO_END，
//     所以到時間後所有讀取禮物嘅地方（expires_at > now）自動唔見，毋須排程或人手操作；已付款項目唔受影響。
//   · 邀請送限定背景共用 PROMO_END。
export const PROMO_START_DEFAULT = '2026-11-20T00:00:00+08:00';
export const PROMO_END_DEFAULT = '2026-12-31T23:59:59+08:00';
// 試用範圍：特別心意、節日限定、背景（連動態）、相框／佈置裝飾／相簿／背景音樂／生平故事頁（owner、deco）、套餐。
// 唔包括：邀請限定背景（唔入目錄）、今日掛念預約（/api/spotlight）、實體產品（/api/wc-order 等）、實體點燈（temple）、天燈（roof）。
export const FREE_LAUNCH_TABS = ['special', 'fest', 'bg', 'deco', 'owner', 'bundle'];
export const TRIAL_DAILY_MAX = 10;            // 每人每日最多試用 10 件
export const TRIAL_FULL_MSG = '今日已試咗好多件，聽日再嚟 🐾';
export const REMIND_FROM_DEFAULT = '2026-12-24T00:00:00+08:00';   // 12月24日起主人入靈位見到「想保留」提示

const env = (k) => (typeof process !== 'undefined' && process.env ? process.env[k] : undefined);
const ms = (v, d) => { const t = Date.parse(String(v || '')); return Number.isFinite(t) ? t : Date.parse(d); };
export const promoStartMs = () => ms(env('PROMO_START'), PROMO_START_DEFAULT);
export const promoEndMs = () => ms(env('PROMO_END'), PROMO_END_DEFAULT);
export const launchEndMs = promoEndMs;       // 舊名（邀請活動沿用）
export const remindFromMs = () => Date.parse(REMIND_FROM_DEFAULT);

/** 伺服器時間：預設 Date.now()。只喺示範模式（冇接 Supabase）先接受測試用嘅 x-promo-now 標頭／PROMO_FAKE_NOW，正式環境一律忽略。 */
export function nowOf(req, isDemo) {
  try {
    if (isDemo) {
      const h = req?.headers?.get?.('x-promo-now') || env('PROMO_FAKE_NOW'), t = Date.parse(String(h || ''));
      if (Number.isFinite(t)) return t;
    }
  } catch {}
  return Date.now();
}

export const launchActive = (now = Date.now()) => env('PROMO_MODE') !== '0' && env('FREE_LAUNCH_MODE') !== '0' && now >= promoStartMs() && now <= promoEndMs();
export const launchCovers = (g, now) => !!g && !g.hidden && FREE_LAUNCH_TABS.includes(g.tab) && launchActive(now);
export const freeEnabled = () => FREE_LAUNCH_TABS.length > 0;
/** 試用項目嘅到期時間：不遲於 PROMO_END（比原本到期日早就用原本） */
export const trialExpiryMs = (naturalMs) => Math.min(naturalMs, promoEndMs());
/** 俾客戶端：{ on, endsAt, left, ended, remind }；全部以伺服器時間計 */
export const launchInfo = (now = Date.now()) => ({
  on: freeEnabled() && launchActive(now), endsAt: promoEndMs(), left: Math.max(0, promoEndMs() - now),
  ended: env('PROMO_MODE') !== '0' && now > promoEndMs(), remind: freeEnabled() && launchActive(now) && now >= remindFromMs(),
});
