import { clean, addFeedback } from '../../../lib/community';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
// POST { body, email? } → 意見箱（服務台）；每個 IP 每小時最多 5 則
const g = globalThis, hits = (g.__fbHits ||= new Map());
export async function POST(req) {
  try {
    const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim(), now = Date.now(), rec = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
    if (rec.length >= 5) return Response.json({ error: 'rate', detail: '提交太頻密，請稍後再試' }, { status: 429 });
    const b = await req.json().catch(() => ({})), body = clean(b.body, 1000), email = clean(b.email, 120);
    if (!body) return Response.json({ error: 'bad request', detail: '請填寫內容' }, { status: 400 });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: 'bad request', detail: '電郵格式不正確' }, { status: 400 });
    hits.set(ip, [...rec, now]); await addFeedback(body, email); return Response.json({ ok: true });
  } catch (e) { return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 }); }
}
