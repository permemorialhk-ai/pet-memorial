// 彩虹天台：共用常數與純函數（前端場景、碰撞、API 都可用）
export const ROOF = {
  x0: -11, x1: 11, z0: -9, z1: 11,           // 天台甲板範圍（z0 = 盡頭，彩虹橋由此伸出）
  spawn: { x: 0, z: 7 }, bridgeW: 3.6, bridgeL: 340, walk: 26, exteriorFloor: 5,
};
// 彩虹橋高度：由甲板邊緣緩緩拱起，直伸天邊（前 26 米可以行上去）
export const bridgeY = (z) => { const s = ROOF.z0 - z; return s <= 0 ? 0 : 0.012 * s + 0.00045 * s * s; };
export const roofY = (x, z) => (z < ROOF.z0 ? bridgeY(z) : 0);

export const SOFA = { x: 6.6, z: 3.0, rotY: Math.PI };         // 面向天邊（-z）
export const TABLE = { x: 9.0, z: 3.3 };
export const PERGOLA = { x: -8.6, z: -5.2 };
export const SCOPE_POS = { x: -4.2, z: -6.4 };                 // 望遠鏡擺設
export const GRASS = { x: -6.0, z: 3.6, w: 8, d: 8 };

export function roofColliders() {
  const b = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 }), hw = ROOF.bridgeW / 2;
  return {
    boxes: [
      b(ROOF.x0 - 0.5, ROOF.x0, ROOF.z0 - 0.5, ROOF.z1 + 0.5), b(ROOF.x1, ROOF.x1 + 0.5, ROOF.z0 - 0.5, ROOF.z1 + 0.5),
      b(ROOF.x0, ROOF.x1, ROOF.z1, ROOF.z1 + 0.5),
      b(ROOF.x0, -2.4, ROOF.z0 - 0.5, ROOF.z0), b(2.4, ROOF.x1, ROOF.z0 - 0.5, ROOF.z0),
      b(-80, -hw, -80, ROOF.z0), b(hw, 80, -80, ROOF.z0),                                   // 彩虹橋兩側：只可以行喺橋面
      b(SOFA.x - 1.05, SOFA.x + 1.05, SOFA.z - 0.55, SOFA.z + 0.55),
    ],
    circles: [{ x: TABLE.x, z: TABLE.z, r: 0.45 }, { x: PERGOLA.x - 1.6, z: PERGOLA.z, r: 0.2 }, { x: PERGOLA.x + 1.6, z: PERGOLA.z, r: 0.2 }, { x: SCOPE_POS.x, z: SCOPE_POS.z, r: 0.5 }],
    bounds: { x0: ROOF.x0 + 0.3, x1: ROOF.x1 - 0.3, z0: ROOF.z0 - ROOF.walk, z1: ROOF.z1 - 0.3 },
  };
}

/* ---------- 毛孩星空：每隻毛孩一粒星，位置由編號決定（全部裝置一致） ---------- */
function h01(n) { let x = Math.imul(n | 0, 374761393) + 668265263 | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); x ^= x >>> 16; return (x >>> 0) / 4294967296; }
export const STAR_R = 1900;
export function starAngles(slot) {
  const az = h01(slot * 3 + 1) * Math.PI * 2, el = 0.32 + Math.pow(h01(slot * 3 + 2), 0.85) * 1.1;   // 仰角約 18°–81°
  return { az, el };
}
export function starDir(slot) { const { az, el } = starAngles(slot); return [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)]; }
export const starHue = (slot) => ['#fff4dc', '#dfe9ff', '#ffe0ec', '#e6ffe9', '#fff0b8', '#f3e2ff'][Math.floor(h01(slot * 3 + 3) * 6)];

/* ---------- 天燈：每盞每 10 分鐘循環一次由甲板升空、飄向天邊 ---------- */
export const LANTERN_CYCLE = 600;
export function lanternPos(l, nowMs, out = [0, 0, 0]) {
  const age = (((nowMs - l.at) / 1000) % LANTERN_CYCLE + LANTERN_CYCLE) % LANTERN_CYCLE;
  const hs = h01(l.id | 0);
  const ox = l.ox ?? (hs * 2 - 1) * 8.5, oz = l.oz ?? 2 + h01((l.id | 0) + 7) * 5;
  out[0] = ox + Math.sin(age * 0.17 + hs * 6) * 2.4 + age * (h01((l.id | 0) + 3) - 0.5) * 0.25;
  out[1] = 2.2 + age * 0.52; out[2] = oz - age * 0.85;
  return age / LANTERN_CYCLE;     // 0…1 生命進度
}
