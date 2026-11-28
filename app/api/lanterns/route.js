import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// 天燈：GET → { lanterns:[{id,by,text,at,paid}] }（免費：最近 12 小時最多 60 盞；心意天燈：7 日內有效最多 30 盞）
// POST { text, by } → 放一盞免費天燈（每個 IP 每小時最多 6 盞）。付費心意天燈經 /api/checkout（gift = skylantern）。
const MAX = 40, FREE_HOURS = 12;
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const g = globalThis; g.__lanternIp ||= new Map();

export async function GET() {
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']), since = Date.now() - FREE_HOURS * 3600e3;
  if (m.demo) {
    const free = (store.lanterns || []).filter((x) => x.at > since).slice(0, 60).map((x) => ({ id: x.id, by: x.by, text: x.text, at: x.at, paid: false }));
    const paid = store.gifts.filter((x) => x.gift === 'skylantern' && x.wish && x.exp > Date.now()).slice(-30).map((x) => ({ id: x.id, by: x.by, text: x.wish, at: x.at || Date.now(), paid: true }));
    return Response.json({ demo: true, lanterns: [...paid, ...free] });
  }
  if (m.missing.length) return Response.json({ lanterns: [], error: 'missing env' });
  const sb = admin();
  const [f, p] = await Promise.all([
    sb.from('lanterns').select('id,by_name,text,created_at').gt('created_at', new Date(since).toISOString()).order('created_at', { ascending: false }).limit(60),
    sb.from('gifts').select('id,by_name,wish,created_at').eq('gift', 'skylantern').not('wish', 'is', null).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(30),
  ]);
  const out = [];   // 資料表未建立就當冇（唔令天台壞）
  if (!p.error) p.data.forEach((x) => out.push({ id: 1e9 + x.id, by: x.by_name, text: x.wish, at: Date.parse(x.created_at), paid: true }));
  if (!f.error) f.data.forEach((x) => out.push({ id: x.id, by: x.by_name, text: x.text, at: Date.parse(x.created_at), paid: false }));
  return Response.json({ lanterns: out, ...(f.error ? { error: f.error.code === '42P01' ? 'lanterns 表未建立（請執行 supabase.sql）' : f.error.message } : {}) });
}

export async function POST(req) {
  try {
    const j = await req.json().catch(() => ({}));
    const text = clean(j.text, MAX), by = clean(j.by, 10) || '訪客';
    if (!text) return Response.json({ error: '請先寫下想講嘅說話' }, { status: 400 });
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local', k = ip + '|' + Math.floor(Date.now() / 3600e3), n = g.__lanternIp.get(k) || 0;
    if (n >= 6) return Response.json({ error: 'limit', detail: '呢個鐘頭放得夠多啦，遲啲再放' }, { status: 429 });
    g.__lanternIp.set(k, n + 1);
    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    if (m.demo) {
      store.lanterns ||= [];
      const l = { id: store.nextId++, by, text, at: Date.now() }; store.lanterns.unshift(l); store.lanterns = store.lanterns.slice(0, 120);
      return Response.json({ ok: true, lantern: { ...l, paid: false } });
    }
    if (m.missing.length) return Response.json({ error: 'missing env' }, { status: 500 });
    const { data, error } = await admin().from('lanterns').insert({ by_name: by, text }).select('id,created_at').single();
    if (error) return Response.json({ error: error.message }, { status: 500 });
    return Response.json({ ok: true, lantern: { id: data.id, by, text, at: Date.parse(data.created_at), paid: false } });
  } catch (e) {
    return Response.json({ error: String(e?.message || e) }, { status: 500 });
  }
}
