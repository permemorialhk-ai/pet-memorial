// 決定現在是「示範模式」還是「正式模式」
//  - DEMO_MODE=1                       → 強制示範模式
//  - 本機開發（npm run dev）且缺少任何密鑰 → 自動示範模式，不需要設定任何環境變數
//  - 正式環境（Vercel / npm start）缺少密鑰  → 不會偷偷用假資料，而是明確報錯，避免有人免費送禮
const ALL = ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'STRIPE_SECRET_KEY'];
const has = (k) => !!(process.env[k] || '').trim();

export function mode(required = ALL) {
  const forced = (process.env.DEMO_MODE || '').trim() === '1';
  const anyMissing = ALL.some((k) => !has(k));
  const demo = forced || (anyMissing && process.env.NODE_ENV !== 'production');
  return { demo, missing: demo ? [] : required.filter((k) => !has(k)) };
}

// 付款完成後要回到的網站根網址（自動去掉結尾的斜線與 /hall）
export function siteBase(req) {
  const raw = (process.env.SITE_URL || new URL(req.url).origin).trim();
  return raw.replace(/\/+$/, '').replace(/\/hall$/, '');
}
