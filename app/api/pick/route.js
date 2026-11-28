import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
import { MAX_SLOT, BG_IDS, FRAME_IDS } from '../../../lib/gifts';
import { canManage } from '../../../lib/ownerKey';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// POST /api/pick { slot, bg } —— 主人喺「已擁有」嘅背景之間切換（bg 為空＝改回預設）。寫入一行 gift='bgpick'，wish＝背景 id；ownerCfg 取最新一行。
export async function POST(req) {
  try {
    const b = await req.json(), slot = b?.slot, bg = String(b?.bg || ''), frame = String(b?.frame || '');
    if (!Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT || (bg && !BG_IDS.includes(bg)) || (frame && !FRAME_IDS.includes(frame))) return Response.json({ error: 'bad request' }, { status: 400 });
    if (!(await canManage(slot, b?.key))) return Response.json({ error: 'forbidden', detail: '只有毛孩主人可以切換背景' }, { status: 403 });
    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    const gid = frame ? 'framepick' : 'bgpick', val = frame || bg;
    if (m.demo) {
      if (frame) { if (!store.gifts.some((g) => g.slot === slot && g.gift === frame)) return Response.json({ error: 'not owned', detail: '未擁有此相框' }, { status: 403 }); store.gifts.push({ id: store.nextId++, slot, gift: gid, by: '', wish: val, exp: Date.now() + 36500 * 864e5, at: Date.now() }); return Response.json({ ok: true }); }
      if (bg && !store.gifts.some((g) => g.slot === slot && g.gift === bg)) return Response.json({ error: 'not owned', detail: '未擁有此背景' }, { status: 403 });
      store.gifts.push({ id: store.nextId++, slot, gift: 'bgpick', by: '', wish: bg || 'none', exp: Date.now() + 36500 * 864e5, at: Date.now() });
      return Response.json({ ok: true });
    }
    if (m.missing.length) return Response.json({ error: 'missing env' }, { status: 500 });
    const sb = admin();
    if (val) {
      const o = await sb.from('gifts').select('id').eq('slot', slot).eq('gift', val).limit(1);
      if (!o.data?.length) return Response.json({ error: 'not owned', detail: '未擁有' }, { status: 403 });
    }
    const w = await sb.from('gifts').insert({ slot, gift: gid, by_name: '-', wish: val || 'none', expires_at: new Date(Date.now() + 36500 * 864e5).toISOString() });
    if (w.error) throw w.error;
    return Response.json({ ok: true });
  } catch (e) { return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 }); }
}
