import Stripe from 'stripe';
import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { daysOf } from '../../../lib/gifts';
import { recordPaidIntent } from '../../../lib/recordGift';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req) {
  const m = mode();
  if (m.demo) return Response.json({ demo: true, note: '示範模式不處理 Stripe Webhook' });
  if (m.missing.length || !(process.env.STRIPE_WEBHOOK_SECRET || '').trim()) {
    return Response.json({ error: 'missing env', detail: [...m.missing, ...(process.env.STRIPE_WEBHOOK_SECRET ? [] : ['STRIPE_WEBHOOK_SECRET'])].join(', ') }, { status: 500 });
  }
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY.trim());

  let event;
  try {
    const raw = await req.text();                       // 必須用原始文字驗證簽名，不能先 json()
    event = stripe.webhooks.constructEvent(raw, req.headers.get('stripe-signature'), process.env.STRIPE_WEBHOOK_SECRET.trim());
  } catch (e) {
    console.error('[webhook] signature failed', e.message);
    return new Response('bad signature', { status: 400 });
  }
  console.log('[webhook]', event.type, event.id);

  // 新版內嵌付款（PaymentIntent）
  if (event.type === 'payment_intent.succeeded') {
    try {
      const r = await recordPaidIntent(event.data.object);
      return Response.json({ received: true, ...r });
    } catch (e) {
      console.error('[webhook] insert failed', e);
      return Response.json({ error: e.message, code: e.code }, { status: 500 });   // 回 500 讓 Stripe 稍後重試
    }
  }

  // 舊版 Checkout Session（保留相容：升級前已發出、未完成的付款連結）
  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
    return Response.json({ received: true, ignored: event.type });
  }
  const s = event.data.object;
  if (s.payment_status !== 'paid') return Response.json({ received: true, skipped: 'payment_status=' + s.payment_status });

  const { slot, gift, by } = s.metadata || {};
  if (slot === undefined || !gift) {
    console.error('[webhook] missing metadata', s.id);
    return Response.json({ received: true, skipped: 'missing metadata' });
  }

  const { error } = await admin().from('gifts').insert({
    slot: Number(slot),
    gift,
    by_name: by || '訪客',
    expires_at: new Date(Date.now() + daysOf(gift) * 864e5).toISOString(),
    stripe_session_id: s.id,
  });
  if (error && error.code !== '23505') {                // 23505 = Stripe 重送的重複事件，視為已處理
    console.error('[webhook] insert failed', error);
    return Response.json({ error: error.message, code: error.code }, { status: 500 });   // 回 500 讓 Stripe 稍後重試
  }
  return Response.json({ received: true, saved: true });
}
