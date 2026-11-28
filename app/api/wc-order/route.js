import Stripe from 'stripe';
import { mode } from '../../../lib/config';
import { gmAuth } from '../../../lib/gm';
import { admin } from '../../../lib/supabase';
import { store } from '../../../lib/demoStore';
import { MAX_SLOT } from '../../../lib/gifts';
import { cleanWcOrder, wcHkd } from '../../../lib/watercolor';
import { insertWcOrder, orderNo, markWcPaid } from '../../../lib/wcOrders';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST /api/wc-order：建立手繪水彩訂單。金額只信伺服器價目表；一律收費（唔受開幕免費／邀請活動影響，亦唔經 launchCovers）。
// GM：免費建立測試訂單（payment_type=gm_test、gm_test=true）。示範模式：直接當已付款。
export async function POST(req) {
  try {
    const c = cleanWcOrder(await req.json());
    if (!c.ok) return Response.json({ error: 'bad request', detail: c.error }, { status: 400 });
    const o = { ...c.order, order_no: orderNo() };
    if (o.slot != null && !(o.slot >= 0 && o.slot <= MAX_SLOT)) o.slot = null;
    const gm = (await gmAuth(req)).ok;
    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'STRIPE_SECRET_KEY']);
    let petName = '';
    try { if (o.slot != null) petName = m.demo ? store.pets.find((p) => p.slot === o.slot)?.name || '' : (await admin().from('pets').select('name').eq('slot', o.slot).maybeSingle()).data?.name || ''; } catch {}
    if (gm) {
      const r = await insertWcOrder(o, { status: 'paid', payment_type: 'gm_test', gm_test: true, paid_at: new Date().toISOString() });
      console.info('[wc-order] gm_test', o.order_no, wcHkd(o.amount));
      return Response.json({ done: true, gmTest: true, order_no: o.order_no, id: r.id });
    }
    if (m.demo) { await insertWcOrder(o, { status: 'paid', payment_type: 'demo', gm_test: false, paid_at: new Date().toISOString() }); return Response.json({ done: true, demo: true, order_no: o.order_no }); }
    if (m.missing.length) return Response.json({ error: 'missing env', detail: '缺少環境變數：' + m.missing.join(', ') }, { status: 500 });
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY.trim());
    const methods = (process.env.STRIPE_PAYMENT_METHODS || 'card,wechat_pay,alipay').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
    const base = { amount: o.amount * 100, currency: 'hkd', description: `手繪水彩畫像 ${o.order_no}`, metadata: { kind: 'wc_order', order_no: o.order_no }, receipt_email: o.ship.email };
    let pi, last;
    for (const types of [methods, methods.filter((x) => x !== 'alipay'), ['card']]) {
      try { pi = await stripe.paymentIntents.create({ ...base, payment_method_types: types.length ? types : ['card'], ...(types.includes('wechat_pay') ? { payment_method_options: { wechat_pay: { client: 'web' } } } : {}) }); break; }
      catch (e) { last = e; if (!(e?.type === 'StripeInvalidRequestError' && /payment method/i.test(e.message || ''))) throw e; }
    }
    if (!pi) throw last;
    await insertWcOrder(o, { status: 'unpaid', payment_type: 'stripe', gm_test: false, stripe_pi: pi.id });
    return Response.json({ clientSecret: pi.client_secret, id: pi.id, amount: o.amount * 100, ship: false, name: '手繪水彩畫像', gift: 'wc', pet: petName || '你嘅毛孩', slot: o.slot ?? 0, order_no: o.order_no, photo: o.pets[0].photos[0] });
  } catch (e) {
    console.error('[wc-order]', e);
    return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 });
  }
}
