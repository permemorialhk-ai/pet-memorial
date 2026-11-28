// 通用的滑動碰撞：把圓形角色從 AABB 與圓形障礙推開，並限制在範圍內
export function resolveMove(p, col, R = 0.3) {
  const b = col.bounds;
  if (b.r) {                                   // 圓形世界（喵星）
    const d = Math.hypot(p.x - (b.cx || 0), p.z - (b.cz || 0));
    if (d > b.r) { const k = b.r / d; p.x = (b.cx || 0) + (p.x - (b.cx || 0)) * k; p.z = (b.cz || 0) + (p.z - (b.cz || 0)) * k; }
  } else {
    p.x = Math.min(b.x1, Math.max(b.x0, p.x));
    p.z = Math.min(b.z1, Math.max(b.z0, p.z));
  }
  for (const k of col.boxes) {
    const cx = Math.min(Math.max(p.x, k.x0), k.x1), cz = Math.min(Math.max(p.z, k.z0), k.z1);
    const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d < R) {
      if (d > 1e-4) { p.x = cx + (dx / d) * R; p.z = cz + (dz / d) * R; }
      else {                                    // 在盒子裡面：往最近的邊推出去
        const l = p.x - k.x0, r = k.x1 - p.x, t = p.z - k.z0, bo = k.z1 - p.z, m = Math.min(l, r, t, bo);
        if (m === l) p.x = k.x0 - R; else if (m === r) p.x = k.x1 + R; else if (m === t) p.z = k.z0 - R; else p.z = k.z1 + R;
      }
    }
  }
  for (const c of col.circles) {
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + R;
    if (d < m) { if (d > 1e-4) { p.x = c.x + (dx / d) * m; p.z = c.z + (dz / d) * m; } else p.x = c.x + m; }
  }
}
