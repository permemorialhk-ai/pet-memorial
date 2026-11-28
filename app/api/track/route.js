import { logEvent, deviceOf, EVENT_NAMES } from '../../../lib/events';
import { gmAuth } from '../../../lib/gm';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// POST /api/track { name, slot?, vid?, source?, meta? } —— 前端事件。不記 IP；裝置類型由 User-Agent 推斷後即棄。
// GM 瀏覽（已登入 GM Cookie）唔記錄，免得污染數據。每個匿名碼每分鐘最多 60 個事件。
const g = globalThis, hits = (g.__trkHits ||= new Map());
export async function POST(req) {
  try {
    const b = await req.json().catch(() => null);
    if (!b || !EVENT_NAMES.includes(b.name)) return new Response(null, { status: 204 });
    if (['trial', 'payment_success', 'bind_success'].includes(b.name)) return new Response(null, { status: 204 });   // 呢幾個只由伺服器記錄
    const vid = String(b.vid || '').replace(/[^\w-]/g, '').slice(0, 40), now = Date.now(), k = vid || 'anon';
    const rec = (hits.get(k) || []).filter((t) => now - t < 60e3);
    if (rec.length >= 60) return new Response(null, { status: 204 });
    rec.push(now); hits.set(k, rec); if (hits.size > 5000) hits.clear();
    if ((await gmAuth(req)).ok) return new Response(null, { status: 204 });
    await logEvent({ name: b.name, slot: Number.isInteger(b.slot) ? b.slot : null, source: String(b.source || ''), device: deviceOf(req.headers.get('user-agent')), vid, meta: b.meta });
    return new Response(null, { status: 204 });
  } catch { return new Response(null, { status: 204 }); }
}
