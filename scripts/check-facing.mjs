// 方向檢查：node scripts/check-facing.mjs
// 展櫃、攤位嘅「正面」（local +z 經 rotation-y 轉到世界座標）必須朝向玩家行走嘅一邊。
import { PLACEMENTS, STALLS, LANE_Z, BENCHES, STATION_Z } from '../components/hall/layout.js';
let bad = 0;
const fwd = (rot) => [Math.sin(rot), Math.cos(rot)];            // local +z → 世界 (x, z)
for (const p of PLACEMENTS) {
  const [fx] = fwd(p.rotY);
  if (fx * (0 - p.x) <= 0) { bad++; console.log('✗ kiosk faces wall', p.col, p.row); }
}
for (const s of STALLS) { const [, fz] = fwd(s.rot); if (fz * (LANE_Z - s.z) <= 0) { bad++; console.log('✗ stall faces away from lane', s.id); } }
for (const b of BENCHES) { const [fx] = fwd(b.rotY); if (fx * (0 - b.x) <= 0) { bad++; console.log('✗ bench faces away from altar', b); } }
console.log(bad ? `FAILED (${bad})` : `OK — ${PLACEMENTS.length} kiosks, ${STALLS.length} stalls, ${BENCHES.length} benches (${STATION_Z.length} stations) all face the walkway`);
process.exit(bad ? 1 : 0);
