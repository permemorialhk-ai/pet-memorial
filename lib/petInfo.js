// 伺服器端：用編號攞毛孩基本資料（Open Graph／分享卡圖用）
import { admin } from './supabase';
import { mode } from './config';
import { store } from './demoStore';
import { MAX_SLOT, ownerCfg } from './gifts';
import { bgOf } from './bgs';
// 靈位揀咗嘅背景 → 分享卡色調（背景系列 fam）
export async function bgFamOf(slot) {
  try {
    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']); let rows = [];
    if (m.demo) rows = (store.gifts || []).filter((g) => g.slot === slot);
    else if (!m.missing.length) rows = (await admin().from('gifts').select('gift,wish,created_at').eq('slot', slot).order('created_at', { ascending: true }).limit(500)).data || [];
    const id = ownerCfg(rows.map((r, i) => ({ ...r, id: i + 1 }))).bg;
    return id ? (bgOf(id)?.fam ?? -1) : -1;
  } catch { return -1; }
}
export async function petBySlot(slot) {
  if (!(slot >= 0 && slot <= MAX_SLOT)) return null;
  try {
    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    if (m.demo) { const p = store.pets.find((x) => x.slot === slot); return p ? { slot, name: p.name, photo_url: p.photo_url || p.photoUrl || '', epitaph: p.epitaph || '', born: p.born || '', passed: p.passed || '' } : null; }
    if (m.missing.length) return null;
    let r = await admin().from('pets').select('slot,name,photo_url,born_on,passed_on,epitaph').eq('slot', slot).maybeSingle();
    if (r.error) r = await admin().from('pets').select('slot,name,photo_url').eq('slot', slot).maybeSingle();
    return r.data ? { slot, name: r.data.name, photo_url: r.data.photo_url || '', epitaph: r.data.epitaph || '', born: r.data.born_on || '', passed: r.data.passed_on || '' } : null;
  } catch (e) { console.error('[petInfo]', e?.message || e); return null; }
}
