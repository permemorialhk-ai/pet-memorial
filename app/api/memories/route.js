import { MAX_SLOT } from '../../../lib/gifts';
import { canManage } from '../../../lib/ownerKey';
import { clean, cleanUid, listMemories, createMemory, likeMemory, listComments, addComment } from '../../../lib/community';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET /api/memories?sort=rec|new|liked|talk&uid=   → { items, sharers, count }
// GET /api/memories?comments=<id>                  → { comments }
// POST { action:'create', slot, body, photo?, key }   主人（持主人金鑰）為自己毛孩發佈，最多 500 字、1 張相
// POST { action:'like', id, uid, by }                  任何人（名字必填）
// POST { action:'comment', id, by, body, uid }         任何人（名字必填）
export async function GET(req) {
  const u = new URL(req.url), cid = parseInt(u.searchParams.get('comments'), 10);
  try {
    if (Number.isInteger(cid)) return Response.json({ comments: await listComments(cid) });
    const sort = ['rec', 'new', 'liked', 'talk'].includes(u.searchParams.get('sort')) ? u.searchParams.get('sort') : 'rec';
    return Response.json(await listMemories({ sort, uid: cleanUid(u.searchParams.get('uid')) }));
  } catch (e) { return Response.json({ error: String(e?.message || e) }, { status: 500 }); }
}
export async function POST(req) {
  try {
    const b = await req.json().catch(() => ({})), id = Number(b.id), uid = cleanUid(b.uid), by = clean(b.by, 10);
    if (b.action === 'create') {
      const slot = b.slot;
      if (!Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT) return Response.json({ error: 'bad request' }, { status: 400 });
      if (!(await canManage(slot, b.key))) return Response.json({ error: 'forbidden', detail: '只有毛孩主人可以發佈回憶' }, { status: 403 });
      return Response.json({ ok: true, ...(await createMemory({ slot, body: b.body, photo: b.photo })) });
    }
    if (!Number.isInteger(id) || uid.length < 6) return Response.json({ error: 'bad request' }, { status: 400 });
    if (!by) return Response.json({ error: 'name required', detail: '請先填寫名字' }, { status: 400 });
    if (b.action === 'like') { await likeMemory(id, uid, by); return Response.json({ ok: true }); }
    if (b.action === 'comment') { const body = clean(b.body, 200); if (!body) return Response.json({ error: 'bad request' }, { status: 400 }); await addComment(id, by, body); return Response.json({ ok: true }); }
    return Response.json({ error: 'bad request' }, { status: 400 });
  } catch (e) { return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: e?.status || 500 }); }
}
