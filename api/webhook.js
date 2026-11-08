import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
export const config = { api: { bodyParser: false } };

const readRaw = req => new Promise((ok, no) => { const d = []; req.on('data', c => d.push(c)); req.on('end', () => ok(Buffer.concat(d))); req.on('error', no); });

export default async function handler(req, res) {
  let event;
  try {
    event = stripe.webhooks.constructEvent(await readRaw(req), req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
  } catch { return res.status(400).send('bad signature'); }

  if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
    const s = event.data.object;
    if (s.payment_status === 'paid') {
      const { slot, gift, by } = s.metadata;
      const { error } = await sb.from('gifts').upsert({
        slot: Number(slot), gift, by_name: by,
        expires_at: new Date(Date.now() + 60 * 864e5).toISOString(),
        stripe_session_id: s.id,
      }, { onConflict: 'stripe_session_id', ignoreDuplicates: true });
      if (error) { console.error(error); return res.status(500).end(); }  // 回 500 讓 Stripe 稍後重試
    }
  }
  res.json({ received: true });
}
