import { canManage, verifyOwner } from '../../../lib/ownerKey';
import { MAX_SLOT } from '../../../lib/gifts';
import { inviteActive, inviteLink } from '../../../lib/invite';
import { launchEndMs } from '../../../lib/launch';
import { cleanUid, cleanCode, devOf, newDev, devCookie, infoOf, redeem, applyBg, petAgeDays } from '../../../lib/inviteServer';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET  /api/invite?uid=…                      → { code, link, invited, unlocked[], active, endsAt }
// POST /api/invite { action:'redeem', code, uid, slot, key }   被邀請人新增毛孩成功後兌換（雙方各解鎖一個限定背景）
// POST /api/invite { action:'apply',  uid, slot, key, bg }     將已解鎖嘅限定背景放上自己嘅毛孩（永久擁有）
const withDev = (req, body, init = {}) => { const have = devOf(req), dev = have || newDev(), res = Response.json(body, init); if (!have) res.headers.append('Set-Cookie', devCookie(dev)); return { res, dev }; };

export async function GET(req) {
  try {
    const sp = new URL(req.url).searchParams;
    if (sp.get('status')) return Response.json({ active: inviteActive(), endsAt: launchEndMs() }, { headers: { 'Cache-Control': 'no-store' } });   // R54：只問活動狀態（以伺服器時間），唔會產生邀請碼
    const uid = cleanUid(sp.get('uid'));
    if (uid.length < 6) return Response.json({ error: 'bad request' }, { status: 400 });
    const have = devOf(req), dev = have || newDev();
    const info = await infoOf(uid, dev);
    const res = Response.json({ ...info, link: inviteLink(info.code), active: inviteActive(), endsAt: launchEndMs() });
    if (!have) res.headers.append('Set-Cookie', devCookie(dev));
    return res;
  } catch (e) { console.error('[invite]', e?.message || e); return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 }); }
}

export async function POST(req) {
  try {
    const b = await req.json().catch(() => ({})), uid = cleanUid(b.uid), slot = b.slot;
    if (uid.length < 6 || !Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT) return Response.json({ error: 'bad request' }, { status: 400 });
    if (b.action === 'redeem') {
      if (!(await verifyOwner(slot, b.key))) return Response.json({ error: 'forbidden', detail: '只有毛孩主人可以兌換' }, { status: 403 });   // 一定要有新增毛孩時發出嘅主人密鑰

      if (b.late && (await petAgeDays(slot)) > 7) return Response.json({ ok: false, reason: 'late' });   // 補填：新增毛孩後 7 日內
      const have = devOf(req), dev = have || newDev();
      const r = await redeem({ code: cleanCode(b.code), uid, device: dev, slot });
      const res = Response.json(r); if (!have) res.headers.append('Set-Cookie', devCookie(dev)); return res;
    }
    if (b.action === 'apply') {
      if (!(await canManage(slot, b.key))) return Response.json({ error: 'forbidden', detail: '只有毛孩主人可以操作' }, { status: 403 });
      const r = await applyBg({ uid, slot, bg: String(b.bg || '') });
      return Response.json(r, { status: r.ok ? 200 : 403 });
    }
    return Response.json({ error: 'unknown action' }, { status: 400 });
  } catch (e) { console.error('[invite]', e?.message || e); return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 }); }
}
