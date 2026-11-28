import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store, prune } from '../../../lib/demoStore';
import { PLANETS, normSpecies } from '../../../lib/planets';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const LIMIT = 200;

// GET /api/planet?species=cat|dog|rabbit|other → 該星球居民（名字、相片、是否有天使之翼，最新 200 位）
// GET /api/planet?summary=1                  → 各星球人口 { counts: { cat, dog, rabbit, other } }
export async function GET(req) {
  const q = new URL(req.url).searchParams, summary = q.get('summary'), species = normSpecies(q.get('species'));
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
  if (m.demo) {
    prune();
    if (summary) { const counts = {}; PLANETS.forEach((p) => (counts[p.id] = store.pets.filter((x) => (x.species || 'cat') === p.species).length)); return Response.json({ demo: true, counts }); }
    const wings = new Set(store.gifts.filter((g) => g.gift === 'wings').map((g) => g.slot));
    const list = store.pets.filter((p) => (p.species || 'cat') === species);
    return Response.json({ demo: true, total: list.length, pets: list.slice(-LIMIT).map((p) => ({ slot: p.slot, name: p.name, photo_url: p.photo_url, wings: wings.has(p.slot) })) });
  }
  if (m.missing.length) return Response.json({ error: 'missing env', detail: m.missing.join(', ') }, { status: 500 });
  const sb = admin();
  if (summary) {
    const counts = {};
    await Promise.all(PLANETS.map(async (p) => { const r = await sb.from('pets').select('slot', { count: 'exact', head: true }).eq('species', p.species); counts[p.id] = r.error ? (p.id === 'cat' ? (await sb.from('pets').select('slot', { count: 'exact', head: true })).count || 0 : 0) : r.count || 0; }));
    return Response.json({ counts });
  }
  let p = await sb.from('pets').select('slot,name,photo_url', { count: 'exact' }).eq('species', species).order('created_at', { ascending: false }).limit(LIMIT);
  if (p.error && p.error.code === '42703') p = species === 'cat' ? await sb.from('pets').select('slot,name,photo_url', { count: 'exact' }).order('created_at', { ascending: false }).limit(LIMIT) : { data: [], count: 0 };   // 舊資料庫：全部當貓
  if (p.error) return Response.json({ error: 'db', detail: p.error.message }, { status: 500 });
  const g = await sb.from('gifts').select('slot').eq('gift', 'wings').gt('expires_at', new Date().toISOString());
  const wings = new Set((g.data || []).map((x) => x.slot));
  return Response.json({ total: p.count ?? p.data.length, pets: p.data.map((x) => ({ ...x, wings: wings.has(x.slot) })) });
}
