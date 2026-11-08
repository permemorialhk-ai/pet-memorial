import { createClient } from '@supabase/supabase-js';
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
export default async function handler(req, res) {
  const [p, g] = await Promise.all([
    sb.from('pets').select('slot,name,photo_url'),
    sb.from('gifts').select('id,slot,gift,by_name,expires_at').gt('expires_at', new Date().toISOString()),
  ]);
  if (p.error || g.error) return res.status(500).json({ error: 'db error' });
  res.setHeader('Cache-Control', 's-maxage=5, stale-while-revalidate=15');
  res.json({
    pets: p.data,
    gifts: g.data.map(x => ({ id: x.id, slot: x.slot, gift: x.gift, by: x.by_name, exp: Date.parse(x.expires_at) })),
  });
}
