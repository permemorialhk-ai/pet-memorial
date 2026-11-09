import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  try {
    const missing = ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY'].filter(k => !process.env[k]);
    if (missing.length) return res.status(500).json({ error: 'missing env', missing });

    // 自動去掉結尾斜線與 /rest/v1，避免填錯
    const url = process.env.SUPABASE_URL.trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
    const sb = createClient(url, process.env.SUPABASE_SERVICE_KEY.trim());

    const [p, g] = await Promise.all([
      sb.from('pets').select('slot,name,photo_url'),
      sb.from('gifts').select('id,slot,gift,by_name,expires_at').gt('expires_at', new Date().toISOString()),
    ]);

    if (p.error) {
      console.error('[state] pets query failed', JSON.stringify(p.error));
      return res.status(500).json({ error: 'pets query failed', detail: p.error.message, code: p.error.code, hint: p.error.hint });
    }
    if (g.error) {
      console.error('[state] gifts query failed', JSON.stringify(g.error));
      return res.status(500).json({ error: 'gifts query failed', detail: g.error.message, code: g.error.code, hint: g.error.hint });
    }

    res.setHeader('Cache-Control', 's-maxage=5, stale-while-revalidate=15');
    return res.json({
      pets: p.data,
      gifts: g.data.map(x => ({ id: x.id, slot: x.slot, gift: x.gift, by: x.by_name, exp: Date.parse(x.expires_at) })),
    });
  } catch (e) {
    console.error('[state] exception', e);
    return res.status(500).json({ error: 'exception', detail: String(e?.message || e) });
  }
}
