// 永恆殿堂榜：由寵物＋有效禮物即時計算（示範模式用記憶體資料，正式模式用 Supabase）
import { admin } from './supabase';
import { mode } from './config';
import { store, prune } from './demoStore';
import { LIGHT_IDS, decoLevel } from './gifts';

const DAY = 864e5;

export async function loadRaw(now = Date.now()) {
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
  if (m.demo) {
    prune();
    return { pets: store.pets.map((p) => ({ slot: p.slot, name: p.name, photo_url: p.photo_url || null, born: p.born || '', passed: p.passed || '', species: p.species, created: p.created || 0 })), gifts: store.gifts.filter((g) => g.exp > now).map((g) => ({ slot: g.slot, gift: g.gift, at: g.at || 0, by: g.by, exp: g.exp, wish: g.wish })), demo: true };
  }
  if (m.missing.length) throw new Error('缺少環境變數：' + m.missing.join(', '));
  const sb = admin();
  // 逐級退回：舊資料庫未有新欄位（species / created_at / born_on / wish）時，唔會令整個查詢失敗
  const tryCols = async (table, lists, extra) => {
    let last;
    for (const cols of lists) { const r = await extra(sb.from(table).select(cols)); if (!r.error) return r; last = r; console.error('[board] ' + table + ' select 失敗，退回較少欄位:', cols, '→', r.error.code, r.error.message); }
    return last;
  };
  const [p, g] = await Promise.all([
    tryCols('pets', ['slot,name,photo_url,born_on,passed_on,created_at,species', 'slot,name,photo_url,born_on,passed_on,created_at', 'slot,name,photo_url,species', 'slot,name,photo_url'], (q) => q),
    tryCols('gifts', ['slot,gift,by_name,wish,created_at,expires_at', 'slot,gift,by_name,created_at,expires_at'], (q) => q.gt('expires_at', new Date(now).toISOString()).limit(20000)),
  ]);
  if (p.error) throw new Error('pets: ' + p.error.message + ' (' + p.error.code + ')');
  if (g.error) throw new Error('gifts: ' + g.error.message + ' (' + g.error.code + ')');
  return {
    pets: p.data.map((x) => ({ slot: x.slot, name: x.name, photo_url: x.photo_url, born: x.born_on || '', passed: x.passed_on || '', species: x.species, created: Date.parse(x.created_at) || 0 })),
    gifts: g.data.map((x) => ({ slot: x.slot, gift: x.gift, by: x.by_name, wish: x.wish || undefined, at: Date.parse(x.created_at) || 0, exp: Date.parse(x.expires_at) })),
  };
}

export function compute(raw) {
  const per = new Map(raw.pets.map((p) => [p.slot, { slot: p.slot, name: p.name, photo_url: p.photo_url || null, born: p.born || '', passed: p.passed || '', created: p.created || 0, ids: new Set(), lights: 0, score: 0, today: 0, gifts: 0, flowers: 0 }]));
  const now = Date.now();
  for (const g of raw.gifts) {
    const e = per.get(g.slot); if (!e) continue;
    e.ids.add(g.gift); e.gifts++;
    if (['rose', 'bouquet'].includes(g.gift)) e.flowers++;
    const w = LIGHT_IDS[g.gift];
    if (w) { e.lights++; e.score += w; if (now - g.at < DAY) e.today += w; }
  }
  return [...per.values()].map((e) => { const level = decoLevel(e.ids); return { slot: e.slot, name: e.name, photo_url: e.photo_url, born: e.born, passed: e.passed, created: e.created, thoughts: e.gifts, lights: e.lights, score: e.score, today: e.today, gifts: e.gifts, flowers: e.flowers, level, wings: e.ids.has('wings') }; });
}

const slim = (e, i, key) => ({
  rank: i + 1, slot: e.slot, name: e.name, level: e.level, lights: e.lights, score: e.score, today: e.today, wings: e.wings,
  value: key === 'today' ? e.today : key === 'premium' ? e.level : e.score,
  photoUrl: e.photo_url && !e.photo_url.startsWith('data:') ? e.photo_url : undefined,
  hasPhoto: !!e.photo_url,
});
export function boards(all, n = 20) {
  const by = (f, filt) => all.filter(filt).sort((a, b) => f(b) - f(a) || b.score - a.score || a.slot - b.slot);
  return {
    lights: by((e) => e.score, (e) => e.score > 0).slice(0, n).map((e, i) => slim(e, i, 'lights')),
    today: by((e) => e.today, (e) => e.today > 0).slice(0, n).map((e, i) => slim(e, i, 'today')),
    premium: by((e) => e.level * 100000 + e.score, (e) => e.level > 0).slice(0, n).map((e, i) => slim(e, i, 'premium')),
  };
}
// 今日紀念（唔按課金排）：當日生日／離開週年／新入館（3 日內）嘅毛孩輪流做主位；冇就喺有相片嘅毛孩之間隨機輪換。
// 每 4 小時換一位（同一個時段內，所有訪客見到同一位）。
export function todayMemorial(all, nowMs = Date.now()) {
  if (!all.length) return null;
  const hk = new Date(nowMs + 8 * 3600e3), md = String(hk.getUTCMonth() + 1).padStart(2, '0') + '.' + String(hk.getUTCDate()).padStart(2, '0');
  const bucket = Math.floor(nowMs / (4 * 3600e3));
  const md_of = (v) => { const t = String(v || '').split('.'); return t.length >= 3 ? t[1] + '.' + t[2] : ''; };
  const sorted = all.slice().sort((a, b) => a.slot - b.slot);
  const special = [];
  for (const e of sorted) {
    if (md_of(e.born) === md) special.push([e, 'birthday']);
    else if (md_of(e.passed) === md) special.push([e, 'anniv']);
    else if (e.created && nowMs - e.created < 3 * 864e5) special.push([e, 'new']);
  }
  let pick, reason;
  if (special.length) { [pick, reason] = special[bucket % special.length]; }
  else {
    const pool = sorted.filter((e) => e.photo_url).length ? sorted.filter((e) => e.photo_url) : sorted;
    const h = (bucket * 2654435761) >>> 0; pick = pool[h % pool.length]; reason = 'rotate';
  }
  return { slot: pick.slot, name: pick.name, photoUrl: pick.photo_url || undefined, reason, thoughts: pick.thoughts || 0 };
}
