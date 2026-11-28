import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
import { MAX_SLOT } from '../../../lib/gifts';
import { verifyOwner } from '../../../lib/ownerKey';
import { recordVisit } from '../../../lib/visits';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';


// GET /api/notes?slot=12 → 該毛孩的留言與日誌（最新 30 則）＋總數（即時計數用）
export async function GET(req) {
  const slot = parseInt(new URL(req.url).searchParams.get('slot'), 10);
  if (!(slot >= 0 && slot <= MAX_SLOT)) return Response.json({ error: 'bad slot' }, { status: 400 });
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
  if (m.demo) {
    const all = store.notes.filter((n) => n.slot === slot && !n.hidden).sort((a, b) => b.at - a.at);
    return Response.json({ messages: all.filter((n) => n.kind === 'message').slice(0, 30), journal: all.filter((n) => n.kind === 'journal').slice(0, 30), counts: { message: all.filter((n) => n.kind === 'message').length, journal: all.filter((n) => n.kind === 'journal').length } });
  }
  if (m.missing.length) return Response.json({ error: 'missing env', detail: m.missing.join(', ') }, { status: 500 });
  let q = await admin().from('notes').select('id,kind,by_name,body,created_at').eq('slot', slot).neq('hidden', true).order('created_at', { ascending: false }).limit(200);
  if (q.error && /hidden/.test(q.error.message || '')) q = await admin().from('notes').select('id,kind,by_name,body,created_at').eq('slot', slot).order('created_at', { ascending: false }).limit(200);   // 未執行 FIX_SUPABASE.sql（冇 hidden 欄）都唔好令留言板壞
  const { data, error } = q;
  if (error) return Response.json({ error: 'db', detail: error.message }, { status: 500 });
  const rows = data.map((n) => ({ id: n.id, kind: n.kind, by: n.by_name, body: n.body, at: Date.parse(n.created_at) }));
  const msgs = rows.filter((n) => n.kind === 'message'), jr = rows.filter((n) => n.kind === 'journal');
  return Response.json({ messages: msgs.slice(0, 30), journal: jr.slice(0, 30), counts: { message: msgs.length, journal: jr.length } });
}

export async function POST(req) {
  try {
    const b = await req.json();
    const slot = b?.slot;
    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    if (b?.action) return Response.json({ error: 'bad request' }, { status: 400 });   // 主人唔可以刪留言；只有 GM（/api/gm）可以刪除或恢復
    const body = String(b?.body || '').trim().slice(0, 200);
    const by = String(b?.by || '').trim().slice(0, 10);
    if (!by) return Response.json({ error: 'name required', detail: '請先填寫名字' }, { status: 400 });
    if (!body || !Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT) return Response.json({ error: 'bad request' }, { status: 400 });
    const kind = (await verifyOwner(slot, b?.key)) ? 'journal' : 'message';   // 主人（有密鑰）寫嘅留言標示為「主人留言」並置頂；其他訪客一律係普通留言
    if (m.demo) {
      if (!store.pets.some((p) => p.slot === slot)) return Response.json({ error: 'pet not found' }, { status: 404 });
      store.notes.push({ id: store.nextId++, slot, kind, by, body, at: Date.now() });
      return Response.json({ ok: true, kind });
    }
    if (m.missing.length) return Response.json({ error: 'missing env', detail: m.missing.join(', ') }, { status: 500 });
    const { error } = await admin().from('notes').insert({ slot, kind, by_name: by, body });
    if (error) return Response.json({ error: 'db', detail: error.message }, { status: 500 });
    return Response.json({ ok: true, kind });
  } catch (e) {
    return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 });
  }
}
