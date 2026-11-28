import Stripe from 'stripe';
import { mode } from '../../../lib/config';
import { gmAuth } from '../../../lib/gm';
import { MAX_SLOT } from '../../../lib/gifts';
import { clean, hkDay, spotlightToday, spotDayCounts, spotBookings, insertSpot, petsBySlots, SPOT_MAX, SPOT_PRICE, SPOT_AHEAD_DAYS } from '../../../lib/community';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET  /api/spotlight → { today:[畫架今日名單], days:{YYYY-MM-DD:已預訂數}, max, price, minDay, maxDay }
// POST /api/spotlight { slot, day, message?, by, gmFree? } → 預訂「今日掛念」：
//   示範模式／GM 免費（伺服器驗證 HttpOnly Cookie）／（今日掛念唔包括喺開幕免費期內）；否則建立 PaymentIntent（金額只信伺服器：HK$28）。
//   付款成功後由 /api/confirm 或 webhook 經 recordPaidIntent 入帳（以 PaymentIntent id 冪等）。
const dayPlus = (n) => hkDay(Date.now() + n * 864e5);
export async function GET() {
  try { return Response.json({ today: await spotlightToday(), days: await spotDayCounts(), max: SPOT_MAX, price: SPOT_PRICE, minDay: hkDay(), maxDay: dayPlus(SPOT_AHEAD_DAYS) }); }
  catch (e) { return Response.json({ today: [], days: {}, max: SPOT_MAX, price: SPOT_PRICE, minDay: hkDay(), maxDay: dayPlus(SPOT_AHEAD_DAYS), error: String(e?.message || e) }); }
}
const methods = () => { const l = (process.env.STRIPE_PAYMENT_METHODS || 'card,wechat_pay,alipay').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean); return l.length ? l : ['card']; };
export async function POST(req) {
  try {
    const b = await req.json().catch(() => ({})), slot = b.slot, day = String(b.day || ''), message = clean(b.message, 60), by = clean(b.by, 10) || '訪客';
    if (!Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return Response.json({ error: 'bad request' }, { status: 400 });
    if (day < hkDay() || day > dayPlus(SPOT_AHEAD_DAYS)) return Response.json({ error: 'bad day', detail: '只可以揀今日起 ' + SPOT_AHEAD_DAYS + ' 日內嘅日子' }, { status: 400 });
    // 只有有效 HttpOnly GM Cookie 可免費預訂；不接受前端傳入 gmFree。
    const gmCheck = await gmAuth(req);
    const gmu = gmCheck.ok ? gmCheck : null;
    const pet = (await petsBySlots([slot])).get(slot);
    if (!pet) return Response.json({ error: 'pet not found' }, { status: 404 });
    const on = (await spotBookings(day)).filter((x) => x.day === day);
    if (on.length >= SPOT_MAX) return Response.json({ error: 'full', detail: '呢日名額已滿，請揀其他日子' }, { status: 409 });
    if (on.some((x) => x.slot === slot)) return Response.json({ error: 'dup', detail: '呢隻毛孩喺呢日已經預訂咗' }, { status: 409 });
    const m = mode();
    if (m.demo || gmu) {
      const type = gmu ? 'gm_free' : m.demo ? 'demo' : 'launch_free';
      await insertSpot({ slot, day, message, by, type, gm: gmu?.email });
      if (gmu) console.info('[gm_free] spotlight', gmu.email, 'slot=' + slot, day);
      return Response.json({ demo: true, ...(gmu ? { gmFree: true } : {}), ...(type === 'launch_free' ? { launchFree: true } : {}) });
    }
    if (m.missing.length) return Response.json({ error: 'missing env', detail: '缺少環境變數：' + m.missing.join(', ') }, { status: 500 });
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY.trim()), want = methods();
    const tries = [want, want.filter((x) => x !== 'alipay'), want.filter((x) => x === 'card')].filter((t, i, a) => t.length && a.findIndex((u) => u.join() === t.join()) === i);
    let pi, last;
    for (const types of tries) {
      try { pi = await stripe.paymentIntents.create({ amount: SPOT_PRICE, currency: 'hkd', description: `今日掛念 ${day} — ${pet.name}`, metadata: { kind: 'spotlight', slot: String(slot), day, msg: message, by }, payment_method_types: types, ...(types.includes('wechat_pay') ? { payment_method_options: { wechat_pay: { client: 'web' } } } : {}) }); break; }
      catch (e) { last = e; if (!(e?.type === 'StripeInvalidRequestError' && /payment method/i.test(e.message || ''))) throw e; }
    }
    if (!pi) throw last;
    return Response.json({ clientSecret: pi.client_secret, id: pi.id, amount: SPOT_PRICE, noAlipay: !pi.payment_method_types.includes('alipay'), name: '今日掛念 · ' + day, gift: 'spotlight', wish: message, pet: pet.name, photo: pet.photo || null });
  } catch (e) { console.error('[spotlight]', e); return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 }); }
}
