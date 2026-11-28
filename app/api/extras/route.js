import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
import { MAX_SLOT } from '../../../lib/gifts';
import { nowOf } from '../../../lib/launch';
import { canManage } from '../../../lib/ownerKey';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// 回憶相簿（最多 30 張）／生平故事頁（長篇悼文＋時間線）。只有已購買「回憶相簿／生平故事頁／永久紀念套餐」嘅毛孩先可以寫入。
// 注意：目前冇用戶帳戶，「主人」只係由裝置記住嘅毛孩編號判斷（同其他功能一樣），所以寫入權限等同「知道編號嘅人」。
const MAX_PHOTOS = 50, MAX_IMG = 450_000, MAX_STORY = 5000;
const has = async (slot, ids, req) => {
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']), now = nowOf(req, m.demo);
  if (m.demo) return store.gifts.some((g) => g.slot === slot && ids.includes(g.gift) && g.exp > now);
  const r = await admin().from('gifts').select('id').eq('slot', slot).in('gift', ids).gt('expires_at', new Date(now).toISOString()).limit(1);
  return !!r.data?.length;
};
async function load(slot) {
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
  if (m.demo) { store.extras ||= new Map(); return store.extras.get(slot) || { album: [], story: {} }; }
  const r = await admin().from('pet_extras').select('album,story').eq('slot', slot).maybeSingle();
  return r.data || { album: [], story: {} };
}
async function save(slot, row) {
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
  if (m.demo) { store.extras ||= new Map(); store.extras.set(slot, row); return; }
  const r = await admin().from('pet_extras').upsert({ slot, album: row.album, story: row.story, updated_at: new Date().toISOString() });
  if (r.error) throw r.error;
}
export async function GET(req) {
  const slot = parseInt(new URL(req.url).searchParams.get('slot'), 10);
  if (!(slot >= 0 && slot <= MAX_SLOT)) return Response.json({ error: 'bad slot' }, { status: 400 });
  try {
    const [a, s] = await Promise.all([has(slot, ['album', 'bundle'], req), has(slot, ['story', 'bundle'], req)]);
    const row = await load(slot);
    return Response.json({ album: a ? row.album || [] : [], story: s ? row.story || {} : {}, hasAlbum: a, hasStory: s });
  } catch (e) { return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 }); }
}
export async function POST(req) {
  try {
    const b = await req.json(), slot = b?.slot;
    if (!Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT) return Response.json({ error: 'bad slot' }, { status: 400 });
    if (!(await canManage(slot, b?.key))) return Response.json({ error: 'forbidden', detail: '只有毛孩主人可以編輯' }, { status: 403 });
    const row = await load(slot); row.album ||= []; row.story ||= {};
    if (b.kind === 'album') {
      if (!(await has(slot, ['album', 'bundle']))) return Response.json({ error: 'not owned', detail: '未購買回憶相簿' }, { status: 403 });
      if (typeof b.add === 'string') {
        if (!/^data:image\/(jpeg|png|webp);base64,/.test(b.add) || b.add.length > MAX_IMG) return Response.json({ error: 'bad image', detail: '相片太大或格式不支援' }, { status: 400 });
        if (row.album.length >= MAX_PHOTOS) return Response.json({ error: 'full', detail: '相簿最多 50 張' }, { status: 400 });
        row.album.push(b.add);
      } else if (Number.isInteger(b.remove)) row.album.splice(b.remove, 1);
      else return Response.json({ error: 'bad request' }, { status: 400 });
    } else if (b.kind === 'story') {
      if (!(await has(slot, ['story', 'bundle']))) return Response.json({ error: 'not owned', detail: '未購買生平故事頁' }, { status: 403 });
      const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, ' ').slice(0, n);
      row.story = { text: clean(b.text, MAX_STORY), timeline: (Array.isArray(b.timeline) ? b.timeline : []).slice(0, 30).map((x) => ({ y: clean(x?.y, 20), t: clean(x?.t, 200) })).filter((x) => x.y || x.t) };
    } else return Response.json({ error: 'bad request' }, { status: 400 });
    await save(slot, row);
    return Response.json({ ok: true, album: row.album, story: row.story });
  } catch (e) { return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 }); }
}
