import { admin } from '../../../lib/supabase';
import { launchInfo, nowOf } from '../../../lib/launch';
import { mode } from '../../../lib/config';
import { store, prune } from '../../../lib/demoStore';
import { FLOORS, SLOTS_PER_FLOOR } from '../../../lib/gifts';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET /api/state?floor=0   → 該層的毛孩與禮物；counts = 每層已有幾位毛孩（升降機面板用）
export async function GET(req) {
  const q = new URL(req.url).searchParams.get('floor');
  const floor = q == null ? null : Math.max(0, Math.min(FLOORS - 1, parseInt(q, 10) || 0));
  const lo = floor == null ? 0 : floor * SLOTS_PER_FLOOR, hi = floor == null ? FLOORS * SLOTS_PER_FLOOR - 1 : lo + SLOTS_PER_FLOOR - 1;

  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']), now = nowOf(req, m.demo);
  if (m.demo) {
    prune();
    const counts = Array(FLOORS).fill(0);
    store.pets.forEach((p) => { counts[Math.floor(p.slot / SLOTS_PER_FLOOR)]++; });
    return Response.json({
      demo: true, launchFree: launchInfo(now).on, launch: launchInfo(now), counts,
      pets: store.pets.filter((p) => p.slot >= lo && p.slot <= hi).map(({ ownerKey, ...p }) => p),   // R67：示範模式都唔帶出主人金鑰雜湊
      gifts: store.gifts.filter((x) => x.exp > now && x.slot >= lo && x.slot <= hi).map(({ payment_type, gm_user, order_status, ...x }) => x),
    });
  }
  if (m.missing.length) return Response.json({ error: 'missing env', detail: '缺少環境變數：' + m.missing.join(', ') }, { status: 500 });
  try {
    const sb = admin();
    let pq = await sb.from('pets').select('slot,name,photo_url,born_on,passed_on,species').gte('slot', lo).lte('slot', hi);
    if (pq.error) pq = await sb.from('pets').select('slot,name,photo_url,born_on,passed_on').gte('slot', lo).lte('slot', hi);
    if (pq.error) pq = await sb.from('pets').select('slot,name,photo_url').gte('slot', lo).lte('slot', hi);   // 未執行升級 SQL 嘅舊資料庫
    const [p, g, c] = await Promise.all([
      Promise.resolve(pq),
      (async () => { const q = (cols) => sb.from('gifts').select(cols).gte('slot', lo).lte('slot', hi).gt('expires_at', new Date(now).toISOString()); const r = await q('id,slot,gift,by_name,expires_at,wish,created_at'); return r.error ? q('id,slot,gift,by_name,expires_at') : r; })(),
      sb.from('pets').select('slot'),
    ]);
    if (p.error) return Response.json({ error: 'pets query failed', detail: p.error.message, code: p.error.code }, { status: 500 });
    if (g.error) return Response.json({ error: 'gifts query failed', detail: g.error.message, code: g.error.code }, { status: 500 });
    const counts = Array(FLOORS).fill(0);
    (c.data || []).forEach((x) => { const f = Math.floor(x.slot / SLOTS_PER_FLOOR); if (f >= 0 && f < FLOORS) counts[f]++; });
    return Response.json({
      launchFree: launchInfo(now).on, launch: launchInfo(now), counts,
      pets: p.data,
      gifts: g.data.map((x) => ({ id: x.id, slot: x.slot, gift: x.gift, by: x.by_name, wish: x.wish || undefined, at: Date.parse(x.created_at) || 0, exp: Date.parse(x.expires_at) })),
    });
  } catch (e) {
    console.error('[state]', e);
    return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 });
  }
}
