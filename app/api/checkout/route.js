import Stripe from 'stripe';
import { admin } from '../../../lib/supabase';
import { isLockedGift } from '../../../lib/flags';
import { cleanOpt, festActive, giftById, daysOf, cleanWish, isReligious, MAX_SLOT } from '../../../lib/gifts';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
import { gmAuth } from '../../../lib/gm';
import { launchCovers, trialExpiryMs, nowOf, TRIAL_DAILY_MAX, TRIAL_FULL_MSG } from '../../../lib/launch';
import { createHash } from 'node:crypto';
import { logEventBg, deviceOf } from '../../../lib/events';
export const runtime = 'nodejs';

// 允許嘅付款方式（可用環境變數 STRIPE_PAYMENT_METHODS 覆寫，預設 "card,wechat_pay,alipay"）。
// 卡類包括 Apple Pay / Google Pay。宗教服務（禮拜堂／廟宇）一律剔除支付寶，其他商品照常接受。
const allowedMethods = (g) => {
  const l = (process.env.STRIPE_PAYMENT_METHODS || 'card,wechat_pay,alipay').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  const out = [...new Set(isReligious(g) ? l.filter((x) => x !== 'alipay') : l)];
  return out.length ? out : ['card'];
};

export async function POST(req) {
  try {
    const body = await req.json();
    const slot = body?.slot;
    const g = giftById(body?.gift);                       // 價錢只信伺服器的目錄
    const by = String(body?.by || '訪客').trim().slice(0, 10) || '訪客';
    // GM 免費送出只由伺服器驗證 HttpOnly 簽名 Cookie 決定；忽略任何前端 gmFree 欄位。
    const gmCheck = await gmAuth(req);
    const gmu = gmCheck.ok ? gmCheck : null;
    if (g && isLockedGift(g.id) && !gmu) return Response.json({ error: 'coming soon', detail: '即將開放' }, { status: 403 });
    if ((g?.hidden && !gmu) || (g?.fest && !gmu && !mode().demo && !festActive(g.fest))) return Response.json({ error: 'not available', detail: '此項目暫未上架' }, { status: 403 });
    const optv = g?.kind === 'opt' ? cleanOpt(g.id, body?.wish) : '';
    if (g?.kind === 'opt' && !optv) return Response.json({ error: 'option required', detail: '請先揀選項' }, { status: 400 });
    const wish = g?.wish ? cleanWish(body?.wish) : optv;
    if (g?.wish && !wish) return Response.json({ error: 'wish required', detail: '請先寫下祈福內容' }, { status: 400 });
    if (!g || g.free || !Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT) return Response.json({ error: 'bad request' }, { status: 400 });

    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    const now = nowOf(req, m.demo);
    // 試用（限時免費）：活動期內、範圍內、非 GM、非「保留佢」付款 → 唔經 Stripe 直接生效（payment_type='trial'，到期日 = PROMO_END）
    const trial = !gmu && !body?.keep && launchCovers(g, now);
    const hkDay = new Date(now + 8 * 36e5).toISOString().slice(0, 10);
    const tkey = createHash('sha256').update(String(body?.dev || '').slice(0, 64) || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local').digest('hex').slice(0, 24);
    if (m.demo) {                                         // 示範模式：直接當作付款成功，不會收費
      if (!store.pets.some((p) => p.slot === slot)) return Response.json({ error: 'pet not found' }, { status: 404 });
      if (trial) {
        store.trialCount ||= new Map(); const ck = tkey + '|' + hkDay, c = store.trialCount.get(ck) || 0;
        if (c >= TRIAL_DAILY_MAX) return Response.json({ error: 'limit', detail: TRIAL_FULL_MSG }, { status: 429 });
        store.trialCount.set(ck, c + 1);
        store.gifts.push({ id: store.nextId++, slot, gift: g.id, by, ...(wish ? { wish } : {}), exp: trialExpiryMs(now + daysOf(g.id) * 864e5), at: now, payment_type: 'trial', trial_ends_at: trialExpiryMs(now + daysOf(g.id) * 864e5) });
        logEventBg({ name: 'trial', slot, device: deviceOf(req.headers.get('user-agent')), vid: String(body?.dev || '').slice(0, 40), meta: { gift: g.id } });
        return Response.json({ demo: true, trial: true, launchFree: true });
      }
      store.gifts.push({ id: store.nextId++, slot, gift: g.id, by, ...(wish ? { wish } : {}), exp: Date.now() + daysOf(g.id) * 864e5, at: Date.now(), ...(gmu ? { payment_type: 'gm_free' } : { payment_type: 'paid' }), ...(gmu ? { payment_type: 'gm_free', gm_user: gmu.email, ...(g.id === 'lamp' ? { order_status: 'gm_test' } : {}) } : {}) });
      return Response.json({ demo: true, ...(gmu ? { gmFree: true } : {}) });
    }
    if (m.missing.length) return Response.json({ error: 'missing env', detail: '缺少環境變數：' + m.missing.join(', ') }, { status: 500 });

    const { data: pet } = await admin().from('pets').select('name, photo_url').eq('slot', slot).maybeSingle();
    if (!pet) return Response.json({ error: 'pet not found' }, { status: 404 });

    // GM 送出：直接寫入（payment_type = 'gm_free'；實體點燈標 gm_test，唔會通知合作道觀），唔經 Stripe
    if (gmu) {
      const w = await admin().from('gifts').insert({
        slot, gift: g.id, by_name: by, ...(wish ? { wish } : {}),
        expires_at: new Date(Date.now() + daysOf(g.id) * 864e5).toISOString(),
        payment_type: 'gm_free', gm_email: 'GM', ...(g.id === 'lamp' ? { order_status: 'gm_test' } : {}),
      });
      if (w.error) { console.error('[checkout] gm_free 寫入失敗', w.error.code, w.error.message); return Response.json({ error: 'db', detail: w.error.message + '（請確認已執行 GM_SETUP.sql）' }, { status: 500 }); }
      console.info('[gm_free]', gmu.email, 'slot=' + slot, g.id);
      return Response.json({ demo: true, gmFree: true });
    }
    // 試用（限時免費）：範圍內項目直接生效，唔經 Stripe；每人每日最多 TRIAL_DAILY_MAX 件。到 PROMO_END 自動恢復 Stripe 收費。
    // 寫入 payment_type='trial'、trial_ends_at、trial_key；expires_at 直接設為 PROMO_END，到期後所有讀取處自動唔見，已付款項目唔受影響。
    if (trial) {
      const sb = admin(), since = new Date(Date.parse(hkDay + 'T00:00:00+08:00')).toISOString();
      let used = null;
      const cq = await sb.from('gifts').select('id', { count: 'exact', head: true }).eq('payment_type', 'trial').eq('trial_key', tkey).gte('created_at', since);
      if (!cq.error && cq.count != null) used = cq.count;
      else { globalThis.__trialMem ||= new Map(); used = globalThis.__trialMem.get(tkey + '|' + hkDay) || 0; }   // 未執行 PROMO_TRIAL.sql：退回記憶體計數（只喺同一個伺服器實例有效）
      if (used >= TRIAL_DAILY_MAX) return Response.json({ error: 'limit', detail: TRIAL_FULL_MSG }, { status: 429 });
      const until = new Date(trialExpiryMs(now + daysOf(g.id) * 864e5)).toISOString();
      const row = { slot, gift: g.id, by_name: by, ...(wish ? { wish } : {}), expires_at: until };
      let w = await sb.from('gifts').insert({ ...row, payment_type: 'trial', trial_ends_at: until, trial_key: tkey });
      if (w.error && w.error.code === '42703') w = await sb.from('gifts').insert({ ...row, payment_type: 'trial' });   // 未有 trial_* 欄：仍然以 expires_at 自動收回
      if (w.error && w.error.code === '42703') w = await sb.from('gifts').insert(row);
      if (w.error) { console.error('[checkout] trial 寫入失敗', w.error.code, w.error.message); return Response.json({ error: 'db', detail: '儲存失敗，請再試一次' }, { status: 500 }); }
      globalThis.__trialMem ||= new Map(); globalThis.__trialMem.set(tkey + '|' + hkDay, used + 1);
      logEventBg({ name: 'trial', slot, device: deviceOf(req.headers.get('user-agent')), vid: String(body?.dev || '').slice(0, 40), meta: { gift: g.id } });   // R67
      return Response.json({ demo: true, trial: true, launchFree: true });
    }
    if (!(process.env.STRIPE_SECRET_KEY || '').trim()) return Response.json({ error: 'missing env', detail: '缺少環境變數：STRIPE_SECRET_KEY' }, { status: 500 });
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY.trim());
    // 內嵌付款：建立 PaymentIntent，前端用 clientSecret 顯示 Stripe Elements（含 Apple Pay / Google Pay）
    // 明確列出付款方式（唔用 automatic_payment_methods），先可以按商品類型排除支付寶
    const base = {
      amount: g.price,                                      // 金額只信伺服器目錄（HKD 以「仙」計）
      currency: 'hkd',
      description: `${g.name} — ${g.ship ? '為' : '獻給'} ${pet.name}`,
      metadata: { slot: String(slot), gift: g.id, by, ...(wish ? { wish } : {}) },
    };
    const want = allowedMethods(g);
    // 若某付款方式未在 Stripe 開通會令建立失敗：逐步退回（去支付寶 → 去微信支付 → 只用卡），確保結帳唔會壞
    const tries = [want, want.filter((x) => x !== 'alipay'), want.filter((x) => x === 'card')].filter((t, i, a) => t.length && a.findIndex((u) => u.join() === t.join()) === i);
    let pi, lastErr;
    for (const types of tries) {
      try {
        pi = await stripe.paymentIntents.create({ ...base, payment_method_types: types, ...(types.includes('wechat_pay') ? { payment_method_options: { wechat_pay: { client: 'web' } } } : {}) });
        break;
      } catch (e) {
        lastErr = e;
        if (!(e?.type === 'StripeInvalidRequestError' && /payment method/i.test(e.message || ''))) throw e;
        console.warn('[checkout] 付款方式未開通，改用較少選項：', types.join(','), e.message);
      }
    }
    if (!pi) throw lastErr;
    return Response.json({ clientSecret: pi.client_secret, id: pi.id, amount: g.price, ship: !!g.ship, noAlipay: !pi.payment_method_types.includes('alipay'), name: g.name, gift: g.id, wish, pet: pet.name, photo: pet.photo_url || null });
  } catch (e) {
    console.error('[checkout]', e);
    return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 });
  }
}
