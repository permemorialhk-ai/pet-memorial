import { loadRaw, compute, boards, todayMemorial } from '../../../lib/board';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET /api/leaderboard → { boards:{lights,today,premium}, today:{今日紀念}, total }
export async function GET(req) {
  try {
    const raw = await loadRaw(), all = compute(raw);
    return Response.json({ demo: !!raw.demo, boards: boards(all), today: todayMemorial(all), total: all.length });
  } catch (e) {
    console.error('[leaderboard]', e);
    return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 });
  }
}
