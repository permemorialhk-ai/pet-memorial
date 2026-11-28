import { timingSafeEqual } from 'node:crypto';
import { gmAuth } from '../../../../lib/gm';
import { buildSummary, sendDailySummary } from '../../../../lib/dailySummary';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET /api/cron/daily
//  · Vercel Cron（vercel.json：每日 15:00 UTC ＝ 香港 23:00）會帶 Authorization: Bearer <CRON_SECRET>
//  · GM 已登入亦可手動呼叫：?dry=1 只預覽內容（唔寄）；否則立即寄出一封（測試用）
// 失敗只回傳錯誤訊息，唔會影響網站任何其他功能。
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
export async function GET(req) {
  try {
    const secret = (process.env.CRON_SECRET || '').trim(), bearer = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const isCron = !!secret && same(bearer, secret), gm = isCron ? null : await gmAuth(req);
    if (!isCron && !gm?.ok) return Response.json({ error: 'unauthorized' }, { status: 401 });
    const q = new URL(req.url).searchParams;
    if (gm?.ok && q.get('dry') === '1') { const m = await buildSummary(); return Response.json({ dry: true, subject: m.subject, lines: m.lines, link: m.link }); }
    const r = await sendDailySummary();
    return Response.json({ ok: !!r.ok, subject: r.subject, reason: r.reason || undefined });
  } catch (e) { console.error('[cron/daily]', e?.message || e); return Response.json({ ok: false, error: String(e?.message || e) }, { status: 200 }); }
}
