import { recordVisit } from '../../../lib/visits';
import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
import { gmAuth } from '../../../lib/gm';
import { MAX_SLOT, giftById, daysOf, isFlower, isCandleLight, FLOWER_LIST } from '../../../lib/gifts';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// POST /api/free { slot, gift: 'f_bone'…, by, uid }
// 每位訪客（uid ＋ IP 雙重限制）對每隻毛孩每日可免費送 1 份小禮物；喺相框前小木架展示 7 日，唔顯示送禮人名字；計入「收到 X 份思念」。
const g = globalThis;
g.__freeIp ||= new Map();
const dayKey = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);   // 香港日期
const IP_LIMIT = 60;                                                                   // 同一 IP 每日最多 60 份（對多隻毛孩）

export async function POST(req) {
  try {
    const b = await req.json();
    const slot = b?.slot;
    const isGm = (await gmAuth(req)).ok;                         // 伺服器驗證簽名 Cookie；前端自報身份無效。GM 冇每日次數限制
    // 小禮物 f_*（kind f，7 日）· 獻花 fl_*（kind l，一年，唔記名）· 蠟燭 cd（kind c，30 日，記真實名）：各自每人每日 1 次
    const gid = String(b?.gift || ''), fl = isFlower(gid) && FLOWER_LIST.some((x) => x[0] === gid), cd = isCandleLight(gid);
    const gift = fl ? { id: gid, free: true, days: 365 } : cd ? { id: 'cd', free: true, days: 30 } : giftById(gid);
    const uid = String(b?.uid || '').replace(/[^\w-]/g, '').slice(0, 40);
    const by0 = String(b?.by || '訪客').trim().slice(0, 10) || '訪客', by = fl ? '' : by0;
    if (!gift?.free || !Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT || uid.length < 6) return Response.json({ error: 'bad request' }, { status: 400 });
    const day = dayKey(), kind = (fl ? 'l' : cd ? 'c' : 'f') + slot;
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
    const ipk = ip + '|' + day + '|' + slot, used = g.__freeIp.get(ipk) || 0;
    if (!isGm && used >= 9) return Response.json({ error: 'limit', detail: '今日已送，聽日再嚟探佢' }, { status: 429 });

    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    const exp = Date.now() + 864e5 * (fl || cd ? gift.days : daysOf(gift.id));
    if (m.demo) {
      if (!store.pets.some((p) => p.slot === slot)) return Response.json({ error: 'pet not found' }, { status: 404 });
      store.free ||= new Set(); store.thinks ||= new Map();
      const key = uid + '|' + kind + '|' + day;
      if (!isGm && store.free.has(key)) return Response.json({ error: 'already', detail: '今日已送，聽日再嚟探佢' }, { status: 429 });
      if (!isGm) store.free.add(key); if (!fl && !cd) store.thinks.set(slot, (store.thinks.get(slot) || 0) + 1);
      store.gifts.push({ id: store.nextId++, slot, gift: gift.id, by, exp, at: Date.now() });
    } else {
      if (m.missing.length) return Response.json({ error: 'missing env', detail: '缺少環境變數：' + m.missing.join(', ') }, { status: 500 });
      const sb = admin();
      const { data: pet } = await sb.from('pets').select('slot').eq('slot', slot).maybeSingle();
      if (!pet) return Response.json({ error: 'pet not found' }, { status: 404 });
      const ins = isGm ? { error: null } : await sb.from('free_claims').insert({ uid, kind, day });
      if (ins.error) {
        if (ins.error.code === '23505') return Response.json({ error: 'already', detail: '今日已送，聽日再嚟探佢' }, { status: 429 });
        console.error('[free] free_claims 寫入失敗（請執行 FIX_SUPABASE.sql）:', ins.error.code, ins.error.message);
        const since = new Date(Date.now() - 20 * 3600e3).toISOString();
        const dup = await sb.from('gifts').select('id').eq('slot', slot).eq('gift', gift.id).eq('by_name', by).gte('created_at', since).limit(1);
        if (dup.data?.length) return Response.json({ error: 'already', detail: '今日已送，聽日再嚟探佢' }, { status: 429 });
      }
      const w = await sb.from('gifts').insert({ slot, gift: gift.id, by_name: by || '-', expires_at: new Date(exp).toISOString() });
      if (w.error) throw w.error;
    }
    if (!isGm) g.__freeIp.set(ipk, used + 1);
    try { await recordVisit(slot, uid); } catch {}                 // 獻花／點燭／送禮即係來過：每位訪客每日算一次到訪
    return Response.json({ ok: true });
  } catch (e) {
    console.error('[free]', e?.message || e, e?.code || '');
    return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 });
  }
}
