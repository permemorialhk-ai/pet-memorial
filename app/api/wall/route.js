import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
import { MAX_SLOT } from '../../../lib/gifts';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const DAY = 864e5;
const hash = (n) => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 15; x = Math.imul(x, 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
const startOfHkDay = () => { const d = new Date(Date.now() + 8 * 3600e3); d.setUTCHours(0, 0, 0, 0); return d.getTime() - 8 * 3600e3; };

// 全站記錄牆：GET /api/wall?cat=all|journal|today|comfort&sort=rec|new|liked|talk
// cat：journal＝日記、today＝今天發佈、comfort＝慰藉的話（留言）
export async function GET(req) {
  const q = new URL(req.url).searchParams, cat = q.get('cat') || 'all', sort = q.get('sort') || 'rec';
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
  let notes, pets, likes = {};
  if (m.demo) {
    notes = store.notes.map((n) => ({ id: n.id, slot: n.slot, kind: n.kind, by: n.by, body: n.body, at: n.at }));
    pets = new Map(store.pets.map((p) => [p.slot, p]));
    likes = store.likes || (store.likes = {});
  } else {
    if (m.missing.length) return Response.json({ error: 'missing env', detail: m.missing.join(', ') }, { status: 500 });
    const db = admin();
    const { data, error } = await db.from('notes').select('id,slot,kind,by_name,body,created_at').order('created_at', { ascending: false }).limit(300);
    if (error) return Response.json({ error: 'db', detail: error.message }, { status: 500 });
    notes = data.map((n) => ({ id: n.id, slot: n.slot, kind: n.kind, by: n.by_name, body: n.body, at: Date.parse(n.created_at) }));
    const slots = [...new Set(notes.map((n) => n.slot))];
    const pr = slots.length ? await db.from('pets').select('slot,name,photo_url').in('slot', slots) : { data: [] };
    pets = new Map((pr.data || []).map((p) => [p.slot, p]));
    const lr = await db.from('note_likes').select('note_id,n').in('note_id', notes.map((n) => n.id));   // 可選表：未建立就當 0
    if (!lr.error) for (const r of lr.data || []) likes[r.note_id] = r.n;
  }
  const perPet = {}; notes.forEach((n) => { perPet[n.slot] = (perPet[n.slot] || 0) + 1; });
  const t0 = startOfHkDay();
  let list = notes.filter((n) => pets.has(n.slot));
  if (cat === 'journal') list = list.filter((n) => n.kind === 'journal');
  else if (cat === 'comfort') list = list.filter((n) => n.kind === 'message');
  else if (cat === 'today') list = list.filter((n) => n.at >= t0);
  list = list.map((n) => { const p = pets.get(n.slot); return { ...n, pet: p.name, photo: p.photo_url || null, likes: likes[n.id] || 0, talk: perPet[n.slot] || 1 }; });
  const day = Math.floor(Date.now() / DAY);
  if (sort === 'new') list.sort((a, b) => b.at - a.at);
  else if (sort === 'liked') list.sort((a, b) => b.likes - a.likes || b.at - a.at);
  else if (sort === 'talk') list.sort((a, b) => b.talk - a.talk || b.at - a.at);
  else list.sort((a, b) => (hash(b.id + day) * 0.6 + (b.likes ? 0.2 : 0) + (b.at / Date.now()) * 0.2) - (hash(a.id + day) * 0.6 + (a.likes ? 0.2 : 0) + (a.at / Date.now()) * 0.2));
  return Response.json({ items: list.slice(0, 40), total: list.length });
}

// POST { id }：幫留言加一個 ❤（每次 +1；前端用 localStorage 防止重複）
export async function POST(req) {
  try {
    const { id } = await req.json();
    if (!Number.isInteger(id)) return Response.json({ error: 'bad request' }, { status: 400 });
    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    if (m.demo) { const l = store.likes || (store.likes = {}); l[id] = (l[id] || 0) + 1; return Response.json({ ok: true, likes: l[id] }); }
    if (m.missing.length) return Response.json({ error: 'missing env' }, { status: 500 });
    const db = admin(), cur = await db.from('note_likes').select('n').eq('note_id', id).maybeSingle();
    if (cur.error) return Response.json({ ok: false, error: 'note_likes table missing' }, { status: 200 });
    const n = (cur.data?.n || 0) + 1;
    await db.from('note_likes').upsert({ note_id: id, n });
    return Response.json({ ok: true, likes: n });
  } catch (e) { return Response.json({ error: String(e?.message || e) }, { status: 500 }); }
}
