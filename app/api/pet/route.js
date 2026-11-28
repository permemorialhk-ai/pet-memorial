import { loadRaw, compute } from '../../../lib/board';
import { MAX_SLOT, giftById } from '../../../lib/gifts';
import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
import { visitCounts } from '../../../lib/visits';
import { nowOf, launchInfo } from '../../../lib/launch';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// GET /api/pet?slot=12 → 單隻毛孩（商店面板確認編號＋「紀念檢視卡片」用）
// 回傳 pet、gifts（有效禮物）、lights（點燈數）、level（牆面裝飾等級）、rank（點燈榜名次，未上榜為 null）
export async function GET(req) {
  const slot = parseInt(new URL(req.url).searchParams.get('slot'), 10);
  if (!(slot >= 0 && slot <= MAX_SLOT)) return Response.json({ error: 'bad slot' }, { status: 400 });
  try {
    const m0 = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']), now = nowOf(req, m0.demo);
    const raw = await loadRaw(now);
    const pet = raw.pets.find((x) => x.slot === slot);
    if (!pet) return Response.json({ error: 'not found' }, { status: 404 });
    const all = compute(raw), me = all.find((x) => x.slot === slot);
    const ranked = all.filter((e) => e.score > 0).sort((a, b) => b.score - a.score || a.slot - b.slot);
    const idx = ranked.findIndex((x) => x.slot === slot);
    let extra = {};
    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    if (m.demo) { const q = store.pets.find((x) => x.slot === slot) || {}; extra = { born: q.born || '', passed: q.passed || '', epitaph: q.epitaph || '', owner: q.owner || '', photos: (q.photos && q.photos.length ? q.photos : q.photo_url ? [q.photo_url] : []) }; }
    else { const r = await admin().from('pets').select('born_on,passed_on,epitaph').eq('slot', slot).maybeSingle(); if (r.error) console.error('[api/pet] extra 欄位查詢失敗（可能未加 born_on/passed_on/epitaph）:', r.error.code, r.error.message); if (!r.error && r.data) extra = { photos: await (async () => { const o = await admin().from('pets').select('photo_urls').eq('slot', slot).maybeSingle(); const a = !o.error && Array.isArray(o.data?.photo_urls) ? o.data.photo_urls.filter(Boolean) : []; return a.length ? a : pet.photo_url ? [pet.photo_url] : []; })(), owner: await (async () => { const o = await admin().from('pets').select('owner_name').eq('slot', slot).maybeSingle(); return o.error ? '' : o.data?.owner_name || ''; })(), born: r.data.born_on || '', passed: r.data.passed_on || '', epitaph: r.data.epitaph || '' }; }
    let wishes = [];
    try {
      if (m.demo) wishes = store.gifts.filter((g) => g.slot === slot && g.wish && giftById(g.gift)?.wish && g.exp > now).map((g) => ({ by: g.by, wish: g.wish, exp: g.exp }));
      else {
        const r = await admin().from('gifts').select('gift,by_name,wish,expires_at').eq('slot', slot).not('wish', 'is', null).gt('expires_at', new Date(now).toISOString()).order('created_at', { ascending: false }).limit(5);
        if (r.error) console.error('[api/pet] wishes 查詢失敗（可能未加 wish 欄位）:', r.error.code, r.error.message);
        if (!r.error) wishes = r.data.filter((x) => giftById(x.gift)?.wish).map((x) => ({ by: x.by_name, wish: x.wish, exp: Date.parse(x.expires_at) }));   // 未加 wish 欄位就當冇
      }
    } catch {}
    let thinks = raw.gifts.filter((g) => g.slot === slot && String(g.gift).startsWith('f_')).length;
    try {
      if (m.demo) thinks = (store.thinks?.get(slot)) || thinks;
      else { const c = await admin().from('free_claims').select('uid', { count: 'exact', head: true }).eq('kind', 'f' + slot); if (!c.error && c.count != null) thinks = c.count; else if (c.error) console.error('[api/pet] free_claims 計數失敗:', c.error.code, c.error.message); }
    } catch {}
    // 試用中項目（只有主人 UI 會顯示標籤／「保留佢」）：仍然有效、而且冇同款已付款項目嘅 trial 記錄
    let trials = [], hadTrial = false;
    try {
      let rows = [];
      if (m.demo) rows = store.gifts.filter((g) => g.slot === slot).map((g) => ({ gift: g.gift, exp: g.exp, trial: g.payment_type === 'trial' }));
      else { const r = await admin().from('gifts').select('gift,expires_at,payment_type').eq('slot', slot).limit(2000); if (!r.error) rows = r.data.map((x) => ({ gift: x.gift, exp: Date.parse(x.expires_at), trial: x.payment_type === 'trial' })); }
      const live = rows.filter((r) => r.exp > now), kept = new Set(live.filter((r) => !r.trial).map((r) => r.gift));
      trials = [...new Set(live.filter((r) => r.trial && !kept.has(r.gift)).map((r) => r.gift))];
      hadTrial = rows.some((r) => r.trial);
    } catch {}
    return Response.json({
      trials, trialEnded: hadTrial && launchInfo(now).ended, launch: launchInfo(now),
      wishes, extra, pet, level: me.level, lights: me.lights, flowers: me.flowers, giftCount: me.gifts, wings: me.wings,
      rank: idx >= 0 ? idx + 1 : null, ranked: ranked.length,
      gifts: raw.gifts.filter((g) => g.slot === slot && !String(g.gift).startsWith('f_') && !String(g.gift).startsWith('fl_') && g.gift !== 'cd').map((g) => ({ gift: g.gift, by: g.by, exp: g.exp, at: g.at, wish: g.wish })),
      thinks, visits: await visitCounts(slot),
      species: raw.pets.find((x) => x.slot === slot)?.species,
    });
  } catch (e) {
    console.error('[api/pet] slot=' + slot, e?.message || e, e?.code || '', e?.details || '', e?.hint || '');
    return Response.json({ error: 'exception', detail: String(e?.message || e), code: e?.code || null, hint: e?.hint || null, where: 'api/pet' }, { status: 500 });
  }
}
