import { clean, cleanUid, listComfort, addComfort, thankComfort } from '../../../lib/community';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
// GET → { items }；POST { action:'create', by, body, uid } 名字必填；POST { action:'thank', id, uid }
export async function GET() { return Response.json({ items: await listComfort() }); }
export async function POST(req) {
  try {
    const b = await req.json().catch(() => ({})), uid = cleanUid(b.uid);
    if (uid.length < 6) return Response.json({ error: 'bad request' }, { status: 400 });
    if (b.action === 'thank') { const id = Number(b.id); if (!Number.isInteger(id)) return Response.json({ error: 'bad request' }, { status: 400 }); return Response.json({ ok: true, thanks: await thankComfort(id, uid) }); }
    const by = clean(b.by, 10), body = clean(b.body, 120);
    if (!by) return Response.json({ error: 'name required', detail: '請先填寫名字' }, { status: 400 });
    if (!body) return Response.json({ error: 'bad request' }, { status: 400 });
    await addComfort(by, body, uid); return Response.json({ ok: true });
  } catch (e) { return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: e?.status || 500 }); }
}
