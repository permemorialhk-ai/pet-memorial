import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
import { SLOTS_PER_FLOOR, FLOORS, openFloorsOf } from '../../../lib/gifts';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET /api/slots?recommend=1 → { slot }   推薦位置：已開放樓層入面最低樓層嘅第一個空位（slot=null 表示全滿）
export async function GET(req) {
  try {
    const sp = new URL(req.url).searchParams, m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    const noStore = { headers: { 'Cache-Control': 'no-store' } };
    if (m.missing.length && !m.demo) return Response.json({ error: 'missing env' }, { status: 500 });
    if (sp.get('recommend')) {
      const taken = new Set(m.demo ? store.pets.map((p) => p.slot) : []);
      if (!m.demo) { const r = await admin().from('pets').select('slot'); if (r.error) throw r.error; (r.data || []).forEach((x) => taken.add(x.slot)); }
      const c = Array(FLOORS).fill(0); taken.forEach((x) => { const f = Math.floor(x / SLOTS_PER_FLOOR); if (f >= 0 && f < FLOORS) c[f]++; }); const open = openFloorsOf(c);
      for (let s = 0; s < open * SLOTS_PER_FLOOR; s++) if (!taken.has(s)) return Response.json({ slot: s }, noStore);
      return Response.json({ slot: null }, noStore);
    }
    return Response.json({ error: 'bad request' }, { status: 400 });
  } catch (e) { console.error('[slots]', e); return Response.json({ error: 'exception' }, { status: 500 }); }
}
