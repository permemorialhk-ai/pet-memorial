import { gmAuth } from '../../../../lib/gm';
import { computeStats } from '../../../../lib/stats';
import { listWcOrders } from '../../../../lib/wcOrders';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET /api/gm/stats?range=today|7d|30d|all —— 只限 GM（HttpOnly 簽名 Cookie）。
export async function GET(req) {
  const a = await gmAuth(req);
  if (!a.ok) return Response.json({ error: a.error }, { status: a.status, headers: { 'Cache-Control': 'no-store' } });
  try {
    const range = new URL(req.url).searchParams.get('range') || '7d';
    const [stats, orders] = await Promise.all([computeStats(range), listWcOrders().catch(() => [])]);
    return Response.json({ ...stats, orders: orders.slice(0, 20) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[gm/stats]', e);
    return Response.json({ error: 'stats failed', detail: String(e?.message || e) }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
