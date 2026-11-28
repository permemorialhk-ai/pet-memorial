// 裝飾零件（第二十一輪）：燈串／邊框圍住相框，吊飾掛喺頂部。回傳 [shape, color, [sx,sy,sz], [x,y,z], {g?,r?}]（絕對座標）
// geo = { cx, cy, hx, hy, top, hw, z, k }：相框中心、半寬半高、頂部 y、頂部半寬、z、零件大小倍率
const rnd = (n) => { let a = n * 9301 + 49297; return () => { a = (a * 9301 + 49297) % 233280; return a / 233280; }; };
export function decoParts(ids, geo) {
  const { cx, cy, hx, hy, top, hw, z, k } = geo, out = [], R = rnd(7), b = 0.026 * k;
  const hang = geo.hang ?? hx + 0.09 * k, slots = [-hang, hang, -(hang + 0.17 * k), hang + 0.17 * k]; let hi = 0;   // 吊飾位置：相框兩側
  const ring = (cols, n, sz, o = { g: 1 }) => {   // 沿相框四邊 + 頂部垂弧
    let i = 0; const add = (x, y) => out.push(['s', cols[i++ % cols.length], [sz, sz, sz], [x, y, z], o]);
    for (let q = 0; q <= n; q++) { const x = cx - hx + (2 * hx * q) / n; add(x, cy + hy + 0.01); add(x, cy - hy - 0.01); }
    for (let q = 1; q < n - 1; q++) { const y = cy - hy + (2 * hy * q) / (n - 1); add(cx - hx - 0.01, y); add(cx + hx + 0.01, y); }
  };
  for (const id of ids) {
    if (id === 'xlights') {
      ring(['#ff4b4b', '#ffd24a', '#4bd06a', '#4b9bff', '#ff8fd0'], 9, b);
      for (let q = 0; q <= 18; q++) { const x = cx - hw + (2 * hw * q) / 18; out.push(['s', ['#ff4b4b', '#ffd24a', '#4bd06a', '#4b9bff', '#ff8fd0'][q % 5], [b, b, b], [x, top - 0.02 - Math.abs(Math.sin(q * 0.7)) * 0.03 * k, z], { g: 1 }]); }
    } else if (id === 'wlights') {
      ring(['#fff2c0', '#ffe08a', '#fff8e0'], 9, b * 1.1);
      for (let q = 0; q <= 14; q++) { const x = cx - hw + (2 * hw * q) / 14, y = top - 0.03 - Math.sin((q / 14) * Math.PI) * 0.05 * k; out.push(['s', '#ffe9a8', [b * 1.2, b * 1.2, b * 1.2], [x, y, z], { g: 1 }]); out.push(['s', '#fff8e0', [b * 0.5, b * 3, b * 0.4], [x, y, z], { g: 1 }]); out.push(['s', '#fff8e0', [b * 3, b * 0.5, b * 0.4], [x, y, z], { g: 1 }]); }
    } else if (id === 'garland') {
      const leaf = ['#5f9a50', '#7ab566', '#4a8a48'], fl = ['#ff9ab0', '#ffffff', '#ffd75a', '#c0a0f0'];
      const add = (x, y, q) => { out.push(['s', leaf[q % 3], [b * 2.2, b * 1.2, b * 0.8], [x, y, z], { r: [0, 0, R() * 3] }]); if (q % 3 === 0) out.push(['s', fl[(q / 3 | 0) % 4], [b * 1.6, b * 1.6, b * 1.2], [x, y, z + 0.012], {}]); };
      let q = 0; for (let t = 0; t <= 14; t++) { const x = cx - hx + (2 * hx * t) / 14; add(x, cy + hy + 0.012, q++); add(x, cy - hy - 0.012, q++); } for (let t = 1; t < 13; t++) { const y = cy - hy + (2 * hy * t) / 13; add(cx - hx - 0.012, y, q++); add(cx + hx + 0.012, y, q++); }
    } else if (id === 'bunting') {
      out.push(['b', '#caa070', [2 * hw, 0.006 * k, 0.006 * k], [cx, top - 0.045, z], {}]);
      const cols = ['#ff9ab0', '#ffd75a', '#9ad8f0', '#a8e0a0', '#c0a8f0', '#ffb88a'];
      for (let q = 0; q < 11; q++) { const x = cx - hw + 0.05 + ((2 * hw - 0.1) * q) / 10; out.push(['k', cols[q % 6], [0.06 * k, 0.075 * k, 0.012], [x, top - 0.09 * k - 0.015, z], { r: [0, 0, Math.PI] }]); }
    } else if (id === 'dried') {
      { const x = cx + slots[hi++ % 4]; out.push(['c', '#8a6a4a', [0.006, 0.16 * k, 0.006], [x, top - 0.09 * k, z], {}]); out.push(['c', '#d8c8a0', [0.01, 0.04, 0.01], [x, top - 0.18 * k, z], {}]);
        for (let q = 0; q < 9; q++) { const a = (q / 9) * 6.28, hh = 0.1 + (q % 3) * 0.03; out.push(['c', '#a88a60', [0.004, hh * k, 0.004], [x + Math.cos(a) * 0.022 * k, top - 0.26 * k + (q % 2) * 0.01, z + Math.sin(a) * 0.02 * k], { r: [0, 0, Math.cos(a) * 0.25] }]); out.push(['s', ['#e8d8a0', '#d8b8c0', '#b8a0d0'][q % 3], [0.022 * k, 0.03 * k, 0.022 * k], [x + Math.cos(a) * 0.035 * k, top - 0.33 * k, z + Math.sin(a) * 0.03 * k], {}]); } out.push(['b', '#e8a0b0', [0.05 * k, 0.012, 0.012], [x, top - 0.18 * k, z + 0.012], {}]); }
    } else if (id === 'chime') {
      const x = cx + slots[hi++ % 4]; out.push(['c', '#c8b090', [0.004, 0.1 * k, 0.004], [x, top - 0.05 * k, z], {}]); out.push(['o', '#d8c8a8', [0.1 * k, 0.1 * k, 0.1 * k], [x, top - 0.11 * k, z], { r: [Math.PI / 2, 0, 0] }]);
      for (let q = 0; q < 5; q++) { const a = (q / 5) * 6.28, l = (0.1 + (q % 3) * 0.04) * k; out.push(['c', '#d8dcec', [0.012 * k, l, 0.012 * k], [x + Math.cos(a) * 0.035 * k, top - 0.13 * k - l / 2 - 0.02, z + Math.sin(a) * 0.03 * k], {}]); }
      out.push(['s', '#9ac8e8', [0.045 * k, 0.045 * k, 0.012], [x, top - 0.34 * k, z], {}]);
    } else if (id === 'cloud') {
      const x = cx + slots[hi++ % 4], y = top - 0.2 * k;
      for (const [dx, dy, s] of [[-0.05, 0, 0.06], [0, 0.02, 0.075], [0.055, 0, 0.06], [0.02, -0.02, 0.06], [-0.03, -0.02, 0.05]]) out.push(['s', '#fdfdff', [s * k, s * 0.8 * k, s * 0.7 * k], [x + dx * k, y + dy * k, z], {}]);
      for (const dx of [-0.04, 0, 0.04]) { out.push(['c', '#c8c8d8', [0.003, 0.08 * k, 0.003], [x + dx * k, y - 0.07 * k, z], {}]); out.push(['s', '#ffe7a0', [0.016 * k, 0.016 * k, 0.01], [x + dx * k, y - 0.12 * k - (dx ? 0.02 : 0), z], { g: 1 }]); }
      out.push(['c', '#c8c8d8', [0.003, 0.06 * k, 0.003], [x, top - 0.03, z], {}]);
    } else if (id === 'butterfly') {
      [[-hx - 0.06, cy + hy * 0.6, '#ff9ab8', '#ffd0e0'], [hx + 0.07, cy + hy * 0.2, '#8ac8f0', '#d0ecff'], [-hx - 0.04, cy - hy * 0.5, '#ffd75a', '#fff0b0'], [hx + 0.05, cy - hy * 0.8, '#c0a0f0', '#e8dcff'], [cx + 0.1, cy + hy + 0.08, '#ff9a6a', '#ffd0b0']].forEach(([x, y, c1, c2], q) => {
        const s = (q % 2 ? 0.034 : 0.04) * k; out.push(['s', c1, [s * 1.1, s * 1.5, 0.004], [x - s * 0.7, y + s * 0.3, z + 0.02], { r: [0, 0.5, 0.5] }]); out.push(['s', c1, [s * 1.1, s * 1.5, 0.004], [x + s * 0.7, y + s * 0.3, z + 0.02], { r: [0, -0.5, -0.5] }]); out.push(['s', c2, [s * 0.8, s * 1.0, 0.004], [x - s * 0.5, y - s * 0.7, z + 0.02], { r: [0, 0.4, -0.4] }]); out.push(['s', c2, [s * 0.8, s * 1.0, 0.004], [x + s * 0.5, y - s * 0.7, z + 0.02], { r: [0, -0.4, 0.4] }]); out.push(['c', '#4a3a30', [s * 0.18, s * 1.6, s * 0.18], [x, y, z + 0.02], {}]);
      });
    }
  }
  return out;
}
