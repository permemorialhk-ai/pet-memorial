import { admin } from '../../../lib/supabase';
import { MAX_SLOT, FLOORS, SLOTS_PER_FLOOR, openFloorsOf } from '../../../lib/gifts';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
import { normSpecies } from '../../../lib/planets';
import { newKey, hashKey, verifyOwner } from '../../../lib/ownerKey';
export const runtime = 'nodejs';

export async function POST(req) {
  try {
    const body = await req.json();
    const slot = body?.slot;
    if (body?.action === 'photos') return await setPhotos(body);
    const name = String(body?.name || '').trim().slice(0, 12);
    const photos = (Array.isArray(body?.photos) ? body.photos : body?.photo ? [body.photo] : []).filter(Boolean);
    const species = normSpecies(body?.species);
    const clip = (v, n) => String(v || '').trim().slice(0, n);
    const dt = (v) => { const t = clip(v, 10); return /^\d{4}(\.\d{2}(\.\d{2})?)?$/.test(t) ? t.slice(0, 7) : ''; };   // 收 YYYY / YYYY.MM（舊格式有日會截走，只存年月）
    const born = dt(body?.born), passed = dt(body?.passed), epitaph = clip(body?.epitaph, 60), owner = clip(body?.owner, 10).replace(/[<>]/g, '');
    if (!name || !Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT) return Response.json({ error: 'bad request' }, { status: 400 });
    if (photos.length > 5) return Response.json({ error: 'too many photos', detail: '免費可放 5 張相，想放更多可以喺「佈置」開通回憶相簿' }, { status: 400 });
    if (photos.some((x) => typeof x !== 'string' || !/^data:image\/jpeg;base64,/.test(x) || x.length > 1_500_000)) return Response.json({ error: 'bad photo' }, { status: 400 });
    const photo = photos[0] || null;

    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    // R57：樓層解鎖（1F、2F 開放；上一層住滿七成先開下一層）。撞位由資料庫 unique(slot) 保證
    if (!m.missing.length || m.demo) {
      const all = m.demo ? store.pets.map((p) => p.slot) : ((await admin().from('pets').select('slot')).data || []).map((p) => p.slot);
      const c = Array(FLOORS).fill(0); all.forEach((x) => { const f = Math.floor(x / SLOTS_PER_FLOOR); if (f >= 0 && f < FLOORS) c[f]++; });
      if (Math.floor(slot / SLOTS_PER_FLOOR) >= openFloorsOf(c)) return Response.json({ error: 'floor closed', detail: '呢層未開放' }, { status: 409 });
    }
    if (m.demo) {
      if (store.pets.some((p) => p.slot === slot)) return Response.json({ error: 'slot taken' }, { status: 409 });
      const ownerKey = newKey();
      store.pets.push({ slot, name, photo_url: photo || null, photos, species, born, passed, epitaph, owner, ownerKey: hashKey(ownerKey), created: Date.now() });
      return Response.json({ ok: true, demo: true, ownerKey });
    }
    if (m.missing.length) return Response.json({ error: 'missing env', detail: '缺少環境變數：' + m.missing.join(', ') }, { status: 500 });

    const sb = admin();
    { const ex = await sb.from('pets').select('slot').eq('slot', slot).maybeSingle(); if (ex.data) return Response.json({ error: 'slot taken' }, { status: 409 }); }   // 上載相片前先檢查，撞位就唔使浪費上載
    const urls = [], upPaths = [];
    for (let i = 0; i < photos.length; i++) {
      const buf = Buffer.from(photos[i].split(',')[1], 'base64');
      const path = `slot-${slot}-${Date.now()}-${i}.jpg`;
      const up = await sb.storage.from('pets').upload(path, buf, { contentType: 'image/jpeg' });
      if (up.error) return Response.json({ error: 'upload failed', detail: up.error.message }, { status: 500 });
      urls.push(sb.storage.from('pets').getPublicUrl(path).data.publicUrl); upPaths.push(path);
    }
    const photo_url = urls[0] || null;
    let { error } = await sb.from('pets').insert({ slot, name, photo_url, species });
    if (error && error.code === '42703') ({ error } = await sb.from('pets').insert({ slot, name, photo_url }));   // 舊資料庫未有 species 欄位
    if (!error && (born || passed || epitaph)) await sb.from('pets').update({ born_on: born, passed_on: passed, epitaph }).eq('slot', slot);   // 可選欄位：未升級資料庫就略過
    const ownerKey = newKey();
    if (!error && owner) await sb.from('pets').update({ owner_name: owner }).eq('slot', slot);
    if (!error) await sb.from('pets').update({ owner_key: hashKey(ownerKey), photo_urls: urls }).eq('slot', slot);   // 可選欄位（FIX_SUPABASE.sql）：未升級就略過   // 可選欄位（GM_SETUP.sql）：未升級資料庫就略過
    if (error) {
      if (upPaths.length) sb.storage.from('pets').remove(upPaths).catch(() => {});   // 寫入失敗：清走剛上載嘅相
      if (error.code === '23505') return Response.json({ error: 'slot taken' }, { status: 409 });
      console.error('[pets] insert failed', error.code, error.message);   // 詳細錯誤只印喺伺服器 log，唔俾用戶見
      return Response.json({ error: 'db error' }, { status: 500 });
    }
    return Response.json({ ok: true, ownerKey });
  } catch (e) {
    console.error('[pets]', e);
    return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: 500 });
  }
}

// 主人更新靈位相片（最多 5 張，第一張係主相）：{ action:'photos', slot, key, photos:[dataUrl…] }
async function setPhotos(b) {
  const slot = b.slot, photos = (Array.isArray(b.photos) ? b.photos : []).filter(Boolean);
  if (!Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT) return Response.json({ error: 'bad request' }, { status: 400 });
  if (photos.length > 5) return Response.json({ error: 'too many photos', detail: '免費可放 5 張相，想放更多可以喺「佈置」開通回憶相簿' }, { status: 400 });
  if (photos.some((x) => typeof x !== 'string' || !(/^data:image\/jpeg;base64,/.test(x) || /^https:\/\//.test(x)) || x.length > 1_500_000)) return Response.json({ error: 'bad photo' }, { status: 400 });
  if (!(await verifyOwner(slot, b.key))) return Response.json({ error: 'forbidden', detail: '只有毛孩主人可以更改相片' }, { status: 403 });
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
  if (m.demo) { const p = store.pets.find((x) => x.slot === slot); if (!p) return Response.json({ error: 'not found' }, { status: 404 }); p.photos = photos; p.photo_url = photos[0] || null; return Response.json({ ok: true, photos }); }
  const sb = admin(), urls = [];
  for (let i = 0; i < photos.length; i++) {
    if (photos[i].startsWith('https://')) { urls.push(photos[i]); continue; }       // 已經上載過嘅相（保留）
    const path = `slot-${slot}-${Date.now()}-${i}.jpg`;
    const up = await sb.storage.from('pets').upload(path, Buffer.from(photos[i].split(',')[1], 'base64'), { contentType: 'image/jpeg' });
    if (up.error) return Response.json({ error: 'upload failed', detail: up.error.message }, { status: 500 });
    urls.push(sb.storage.from('pets').getPublicUrl(path).data.publicUrl);
  }
  const r = await sb.from('pets').update({ photo_url: urls[0] || null }).eq('slot', slot);
  if (r.error) return Response.json({ error: 'db', detail: r.error.message }, { status: 500 });
  await sb.from('pets').update({ photo_urls: urls }).eq('slot', slot);
  return Response.json({ ok: true, photos: urls });
}
