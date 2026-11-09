import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

export const config = { api: { bodyParser: false } };

const readRaw = req => new Promise((ok, no) => {
  const d = [];
  req.on('data', c => d.push(c));
  req.on('end', () => ok(Buffer.concat(d)));
  req.on('error', no);
});

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const missing = ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'SUPABASE_URL', 'SUPABASE_SERVICE_KEY']
    .filter(k => !process.env[k]);
  if (missing.length) {
    console.error('[webhook] missing env', missing);
    return res.status(500).json({ error: 'missing env', missing });
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY.trim());
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      await readRaw(req),
      req.headers['stripe-signature'],
      process.env.STRIPE_WEBHOOK_SECRET.trim()
    );
  } catch (e) {
    console.error('[webhook] signature failed', e.message);
    return res.status(400).send('bad signature');
  }
  console.log('[webhook] received', event.type, event.id);

  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
    return res.json({ received: true, ignored: event.type });
  }

  const s = event.data.object;
  if (s.payment_status !== 'paid') {
    console.log('[webhook] not paid yet', s.id, s.payment_status);
    return res.json({ received: true, skipped: 'payment_status=' + s.payment_status });
  }

  const { slot, gift, by } = s.metadata || {};
  if (slot === undefined || !gift) {
    console.error('[webhook] missing metadata', s.id, JSON.stringify(s.metadata));
    return res.json({ received: true, skipped: 'missing metadata' });
  }

  try {
    const url = process.env.SUPABASE_URL.trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
    const sb = createClient(url, process.env.SUPABASE_SERVICE_KEY.trim());
    const { error } = await sb.from('gifts').insert({
      slot: Number(slot),
      gift,
      by_name: by || '訪客',
      expires_at: new Date(Date.now() + 60 * 864e5).toISOString(),
      stripe_session_id: s.id,
    });
    // 23505 = 重複事件（Stripe 重送），視為已處理
    if (error && error.code !== '23505') {
      console.error('[webhook] insert failed', JSON.stringify(error));
      return res.status(500).json({ error: error.message, code: error.code, hint: error.hint });
    }
    console.log('[webhook] gift saved', s.id, slot, gift);
    return res.json({ received: true, saved: true });
  } catch (e) {
    console.error('[webhook] exception', e);
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
