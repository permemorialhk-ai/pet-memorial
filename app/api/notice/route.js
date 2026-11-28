import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
import { gmAuth } from '../../../lib/gm';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET  /api/notice          → { notices: [{ id, body, at }] }（最新 8 則，新→舊）
// POST /api/notice { body, category } → 只限已驗證 GM 發佈；category = notice | update
const MAX = 1000;                                   // 第 41 輪：120 → 1000 字（保留換行）
export async function GET() {
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
  if (m.demo) return Response.json({ demo: true, notices: [...store.notices].sort((a, b) => b.at - a.at).slice(0, 8) });
  if (m.missing.length) return Response.json({ notices: [], error: 'missing env' });
  const { data, error } = await admin().from('notices').select('id,body,category,created_at').order('created_at', { ascending: false }).limit(8);
  if (error) return Response.json({ notices: [], error: error.code === '42P01' ? 'notices 表未建立（請執行 supabase.sql）' : error.message });
  return Response.json({ notices: data.map((x) => ({ id: x.id, body: x.body, category: x.category || 'notice', at: Date.parse(x.created_at) })) });
}

export async function POST(req) {
  try {
    const auth = await gmAuth(req);
    if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
    const j = await req.json().catch(() => ({}));
    const body = String(j.body || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/\n{4,}/g, '\n\n\n').trim().slice(0, MAX);
    const category = j.category === 'update' ? 'update' : 'notice';
    if (!body) return Response.json({ error: '請輸入內容' }, { status: 400 });
    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    if (m.demo) {
      store.notices.unshift({ id: store.nextId++, body, category, at: Date.now() });
      store.notices = store.notices.slice(0, 20);
      return Response.json({ ok: true });
    }
    if (m.missing.length) return Response.json({ error: 'missing env' }, { status: 500 });
    const { error } = await admin().from('notices').insert({ body, category });
    if (error) return Response.json({ error: error.message }, { status: 500 });
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: String(e?.message || e) }, { status: 500 });
  }
}
