// NPC 興趣點（POI）。每個 POI：{ id, kind, w(權重), slots:[{x,z,face,route:[{x,z}...]}], owner }
// 只係「行過去、企喺度、面向某樣嘢」（真人玩家做到嘅動作）。kind 只作分類。
// slots 多於 1 個＝可供一對同行 NPC 並排；單獨 NPC 會獨佔整個 POI（唔會有兩組人揀同一處）。
import { PANELS, TODAY, DESK, SOFAS, STANDS, BOARD, WISHTREE, STALLS, LANE_Z, ROCKET, CHAPEL, TEMPLE, INCENSE, PROM, rotLocal } from '../hall/layout';

const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);          // 角色朝向：forward = (sinθ, cosθ)
const slot = (x, z, f, route) => ({ x, z, face: f, route: route || [{ x, z }] });
const mk = (id, kind, w, slots) => ({ id, kind, w, slots, owner: null });

export function hallPois() {
  const out = [];
  // 貼牆靈位櫃：企喺櫃前（離牆約 1.1 m，唔入中間通道），面向牆
  PANELS.forEach((P) => {
    const x = P.x + P.nx * 1.1, f = P.rotY + Math.PI;
    out.push(mk('panel' + P.p, 'gaze', 1.4, [slot(x, P.z - 0.65, f), slot(x, P.z + 0.65, f)]));
  });
  // 今日掛念畫架：企喺畫架禮物層架前面（離層架 ~1.2 m），面向相片；唔企紅地氈
  { const f = TODAY.scale, bz = TODAY.z + 1.1 * f + 1.2, tx = TODAY.x, tz = TODAY.z + 0.2 * f;
    out.push(mk('easel', 'gaze', 4, [-1.2, 1.2].map((dx) => slot(tx + dx, bz, face(tx + dx, bz, tx, tz))))); }
  // 服務台：企喺櫃枱前面、面向櫃枱
  { const fx = DESK.x + Math.sin(DESK.rotY) * 1.3, fz = DESK.z + Math.cos(DESK.rotY) * 1.3, px = Math.cos(DESK.rotY), pz = -Math.sin(DESK.rotY);
    out.push(mk('desk', 'gaze', 1.6, [-0.5, 0.5].map((d) => slot(fx + px * d, fz + pz * d, face(fx, fz, DESK.x, DESK.z))))); }
  // 梳化：玩家坐唔到，所以 NPC 只係企喺梳化前面、面向梳化（同玩家可以做嘅動作一致）
  SOFAS.forEach((s, i) => {
    const spots = [-0.42, 0.42].map((lx) => { const [ax, az] = rotLocal(s.x, s.z, s.rotY, lx, 1.25); return slot(ax, az, s.rotY + Math.PI); });
    out.push(mk('sofa' + i, 'gaze', 1.4, spots));
  });
  // 思念樹：樹旁兩個位（面向樹）
  [0, 1.2, -1.2].forEach((a, i) => {
    const sl = [-0.3, 0.3].map((da) => { const x = WISHTREE.x + Math.cos(a + da) * 2.0, z = WISHTREE.z + Math.sin(a + da) * 2.0; return slot(x, z, face(x, z, WISHTREE.x, WISHTREE.z)); });
    out.push(mk('tree' + i, 'wish', 1.5, sl));
  });
  // 窗邊／落地玻璃
  [2.6, 6.0, 10.4].forEach((z, i) => out.push(mk('winR' + i, 'lookout', 1.3, [slot(7.05, z - 0.45, Math.PI / 2), slot(7.05, z + 0.45, Math.PI / 2)])));
  [-6.4, -4.6, 4.6, 6.4].forEach((x, i) => out.push(mk('winE' + i, 'lookout', 1.6, [slot(x - 0.45, -46.5, Math.PI), slot(x + 0.45, -46.5, Math.PI)])));
  // 燭台前停一停（企喺燭台外側）
  STANDS.forEach((s, i) => { const x = s.x * 1.5, z = s.z + 0.25; out.push(mk('stand' + i, 'pause', 0.8, [slot(x, z, face(x, z, s.x, s.z))])); });
  // 追思小黑板
  { const dx = Math.sin(BOARD.rotY), dz = Math.cos(BOARD.rotY), px = Math.cos(BOARD.rotY), pz = -Math.sin(BOARD.rotY), ox = BOARD.x + dx * 1.15, oz = BOARD.z + dz * 1.15;
    out.push(mk('board', 'gaze', 1.6, [slot(ox - px * 0.4, oz - pz * 0.4, face(ox, oz, BOARD.x, BOARD.z)), slot(ox + px * 0.4, oz + pz * 0.4, face(ox, oz, BOARD.x, BOARD.z))])); }
  return out;
}
export const HALL_ZONE = { x0: -7.0, x1: 7.0, z0: -46.8, z1: 11.5 };

export function outdoorPois() {
  const out = [];
  STALLS.forEach((s) => out.push(mk('stall' + s.id, 'gaze', 1.5, [slot(s.x - 0.6, LANE_Z, 0), slot(s.x + 0.6, LANE_Z, 0)])));
  [-52, -38, -24, 24, 38, 52].forEach((x, i) => out.push(mk('rail' + i, 'lookout', 1.4, [slot(x - 0.45, 91.0, 0), slot(x + 0.45, 91.0, 0)])));
  [[ROCKET.x - 9, ROCKET.z + 2], [ROCKET.x - 9, ROCKET.z - 6]].forEach(([x, z], i) => out.push(mk('rocket' + i, 'gaze', 1.2, [slot(x, z, face(x, z, ROCKET.x, ROCKET.z)), slot(x, z + 0.9, face(x, z + 0.9, ROCKET.x, ROCKET.z))])));
  out.push(mk('chapelDoor', 'pause', 1.2, [slot(CHAPEL.x1 + 3.4, 43.6, -Math.PI / 2), slot(CHAPEL.x1 + 3.4, 44.6, -Math.PI / 2)]));
  out.push(mk('templeDoor', 'pause', 1.2, [slot(TEMPLE.x0 - 5.2, 43.4, Math.PI / 2), slot(TEMPLE.x0 - 5.2, 44.6, Math.PI / 2)]));
  out.push(mk('incense', 'pray', 1.3, [slot(INCENSE.x - 2.0, INCENSE.z, Math.PI / 2), slot(INCENSE.x + 2.0, INCENSE.z, -Math.PI / 2)]));
  out.push(mk('hallFront', 'gaze', 1.0, [slot(-4.2, 19.5, Math.PI), slot(4.2, 19.5, Math.PI)]));
  [[-3.5, 30], [3.5, 40], [-3.5, 52], [3.5, 62], [-3.5, 72]].forEach(([x, z], i) => out.push(mk('stroll' + i, 'look', 0.7, [slot(x, z, Math.PI * 0.9), slot(x + 0.9, z, Math.PI * 0.9)])));
  return out;
}
export const OUT_ZONE = { x0: -70, x1: 70, z0: 17, z1: 92 };
