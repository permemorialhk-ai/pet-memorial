import Stripe from 'stripe';
import { mode } from '../../../lib/config';
import { recordPaidIntent } from '../../../lib/recordGift';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// 前端付款成功後立即呼叫：向 Stripe 查證 PaymentIntent 真的已付款才入帳（不信任前端回報）。
// Webhook 仍是保底；兩者共用同一個冪等寫入，不會重複送禮。
export async function POST(req) {
  try {
    const { id } = await req.json();
    if (typeof id !== 'string' || !/^pi_[A-Za-z0-9_]+$/.test(id)) return Response.json({ error: 'bad request' }, { status: 400 });
    const m = mode();
    if (m.demo) return Response.json({ demo: true });
    if (m.missing.length) return Response.json({ error: 'missing env' }, { status: 500 });
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY.trim());
    const pi = await stripe.paymentIntents.retrieve(id);
    const r = await recordPaidIntent(pi);
    return Response.json(r, { status: r.ok ? 200 : 202 });
  } catch (e) {
    console.error('[confirm]', e);
    return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 });
  }
}
