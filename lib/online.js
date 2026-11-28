// 虛擬在線人數：純函數（時間 → 人數），伺服器同所有瀏覽器用同一條公式，
// 所以任何人、任何時間睇到嘅數字完全一樣，並帶自然嘅慢速起伏（每 10 秒一格）。
const STEP = 10_000;
const hash = (n) => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const smooth = (t, period, seed) => { const a = t / period, i = Math.floor(a), f = a - i, s = f * f * (3 - 2 * f); return hash(i * 31 + seed) * (1 - s) + hash((i + 1) * 31 + seed) * s; };

// 香港時間嘅日夜曲線：深夜較少、晚上較多
function dayCurve(ms) {
  const h = ((ms / 3_600_000 + 8) % 24 + 24) % 24;
  return 0.62 + 0.28 * Math.sin(((h - 15) / 24) * 2 * Math.PI) + 0.1 * Math.sin(((h - 21) / 12) * 2 * Math.PI);
}
export const FLOOR_WEIGHTS = [0.22, 0.18, 0.15, 0.13, 0.12, 0.11, 0.09];   // 與 FLOOR_INFO 層數對應（多出嘅層數平均分）

export function onlineCounts(nowMs, floors = 7) {
  const t = Math.floor(nowMs / STEP) * STEP;
  const base = 232 * dayCurve(t) + (smooth(t, 600_000, 1) - 0.5) * 26 + (smooth(t, 60_000, 2) - 0.5) * 9 + (smooth(t, STEP, 3) - 0.5) * 4;
  const total = Math.max(12, Math.round(base));
  const w = Array.from({ length: floors }, (_, i) => (FLOOR_WEIGHTS[i] ?? 1 / floors) * (0.85 + 0.3 * smooth(t, 180_000, 10 + i)));
  const sum = w.reduce((a, b) => a + b, 0);
  const per = w.map((x) => Math.floor((x / sum) * total));
  let rest = total - per.reduce((a, b) => a + b, 0);
  for (let i = 0; rest > 0; i = (i + 1) % floors, rest--) per[i]++;
  return { total, floors: per };
}
