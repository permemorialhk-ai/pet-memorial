// 立體靈位放大：禮物排位（3D 場景同 DOM 面板共用同一份邏輯）
import { DECO_IDS, giftById, isFreeGift } from './gifts';
export const PAID_SLOTS = 6, FREE_SLOTS = 6;
const OWNER_SKIP = new Set(['bgm', 'album', 'story', 'bundle', 'think']);
/** rows：該毛孩所有有效禮物（含免費）。同款疊埋做一堆（×N）；放唔晒嘅計入 overflow。 */
export function layoutGifts(rows) {
  const m = new Map();
  for (const g of rows || []) {
    if (DECO_IDS.includes(g.gift) || OWNER_SKIP.has(g.gift) || !giftById(g.gift)) continue;
    const at = g.at || g.id || 0, s = m.get(g.gift) || { id: g.gift, n: 0, by: '', at: 0, free: isFreeGift(g.gift) };
    s.n++; if (at >= s.at) { s.at = at; s.by = s.free ? '' : (g.by || '').trim(); } m.set(g.gift, s);
  }
  const all = [...m.values()].sort((a, b) => b.at - a.at);
  const paid = all.filter((s) => !s.free).slice(0, PAID_SLOTS), free = all.filter((s) => s.free).slice(0, FREE_SLOTS);
  const total = all.reduce((n, s) => n + s.n, 0), shown = [...paid, ...free].reduce((n, s) => n + s.n, 0);
  return { paid, free, all, total, overflow: total - shown };
}
