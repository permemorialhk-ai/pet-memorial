import { MAX_SLOT } from '../../../lib/gifts';
import { recordVisit, visitCounts } from '../../../lib/visits';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
// POST /api/visit { slot, uid } → 記錄一次到訪（同一 uid 每日一次），回傳最新人數
export async function POST(req) {
  try {
    const b = await req.json(), slot = b?.slot, uid = String(b?.uid || '').replace(/[^\w-]/g, '').slice(0, 40);
    if (!Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT || uid.length < 6) return Response.json({ error: 'bad request' }, { status: 400 });
    await recordVisit(slot, uid);
    return Response.json(await visitCounts(slot));
  } catch (e) { console.error('[visit]', e?.message || e); return Response.json({ error: 'exception' }, { status: 500 }); }
}
