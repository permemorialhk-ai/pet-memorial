import { randomBytes } from 'node:crypto';
import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST { data: "data:image/jpeg;base64,..." } → { url }。只收 JPEG（前端已縮細），每人每日有上限。
export async function POST(req) {
  try {
    const { data } = await req.json();
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(data || ''));
    if (!m) return Response.json({ error: 'bad image' }, { status: 400 });
    const buf = Buffer.from(m[1], 'base64');
    if (buf.length < 1000 || buf.length > 3_000_000 || buf[0] !== 0xff || buf[1] !== 0xd8) return Response.json({ error: 'bad image' }, { status: 400 });
    globalThis.__wcUp ||= new Map();
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local', k = ip + '|' + new Date().toISOString().slice(0, 10), n = globalThis.__wcUp.get(k) || 0;
    if (n >= 60) return Response.json({ error: 'limit', detail: '今日上載次數已達上限' }, { status: 429 });
    globalThis.__wcUp.set(k, n + 1);
    const id = randomBytes(12).toString('hex');
    const mo = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    if (mo.demo) { (store.wcPhotos ||= new Map()).set(id, buf); return Response.json({ url: '/api/wc-photo?id=' + id }); }
    if (mo.missing.length) return Response.json({ error: 'missing env' }, { status: 500 });
    const path = `wc/${new Date().toISOString().slice(0, 7)}/${id}.jpg`, sb = admin();
    const up = await sb.storage.from('pets').upload(path, buf, { contentType: 'image/jpeg' });
    if (up.error) return Response.json({ error: 'upload failed', detail: up.error.message }, { status: 500 });
    return Response.json({ url: sb.storage.from('pets').getPublicUrl(path).data.publicUrl });
  } catch (e) { return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 }); }
}
