import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
// 價錢只信後端（單位：港幣 cents）
const PRICE = { rose:1499, sun:1499, lily:1499, tulip:1499, gift:1499, ginger:1499, wreath:2499, globe:2499, tree:2499, lamp:12800 };
const NAME = { rose:'紅玫瑰', sun:'向日葵', lily:'白百合', tulip:'粉色鬱金香', gift:'綠色禮物', ginger:'薑餅人', wreath:'聖誕花圈', globe:'雪花球', tree:'聖誕樹', lamp:'實體道教附薦／點燈' };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const { slot, gift } = req.body || {};
  const by = String(req.body?.by || '訪客').trim().slice(0, 10) || '訪客';
  if (!PRICE[gift] || !Number.isInteger(slot) || slot < 0 || slot > 71) return res.status(400).json({ error: 'bad request' });
  const { data: pet } = await sb.from('pets').select('name').eq('slot', slot).maybeSingle();
  if (!pet) return res.status(404).json({ error: 'pet not found' });
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{ quantity: 1, price_data: {
        currency: 'hkd', unit_amount: PRICE[gift],
        product_data: { name: `${NAME[gift]} — 獻給 ${pet.name}` } } }],
      metadata: { slot: String(slot), gift, by },
      success_url: `${process.env.SITE_URL}/?paid=1`,
      cancel_url: `${process.env.SITE_URL}/`,
    });
    res.json({ url: session.url });
  } catch (e) { console.error(e); res.status(500).json({ error: 'stripe error' }); }
}
