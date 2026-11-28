import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// POST /api/contact { name, email, body } —— 「聯絡我們」表格，寫入 contact_messages 俾 GM 睇。每個 IP 每小時最多 5 則。
const g = globalThis, hits = (g.__contactHits ||= new Map());
export async function POST(req) {
  try {
    const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim(), now = Date.now();
    const rec = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
    if (rec.length >= 5) return Response.json({ error: 'rate', detail: '提交太頻密，請稍後再試' }, { status: 429 });
    const b = await req.json().catch(() => ({}));
    const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, ' ').trim().slice(0, n);
    const name = clean(b.name, 40), email = clean(b.email, 120), body = clean(b.body, 1000);
    if (!name || !body) return Response.json({ error: 'bad request', detail: '請填寫名字同內容' }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: 'bad request', detail: '請填寫有效電郵' }, { status: 400 });
    hits.set(ip, [...rec, now]);
    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    if (m.demo) { (store.contacts ||= []).push({ id: store.nextId++, name, email, body, at: Date.now() }); return Response.json({ ok: true }); }
    if (m.missing.length) return Response.json({ error: 'missing env' }, { status: 500 });
    const r = await admin().from('contact_messages').insert({ name, email, body });
    if (r.error) return Response.json({ error: 'db', detail: r.error.message }, { status: 500 });
    return Response.json({ ok: true });
  } catch (e) { return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 }); }
}
