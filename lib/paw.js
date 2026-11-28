// 預設腳印圖（毛孩未有相片）：藍色漸層底＋藍色貓掌，用 canvas 畫（唔靠 emoji，所有裝置一樣）
export function drawPaw(g, w, h) {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d6e9ff'); gr.addColorStop(1, '#8dbaf2'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const s = Math.min(w, h) * 0.2, cx = w / 2, cy = h / 2 + s * 0.35;
  g.fillStyle = '#2f6fd0';
  g.beginPath(); g.ellipse(cx, cy + s * 0.55, s * 1.25, s * 1.0, 0, 0, 7); g.fill();
  [[-1.55, -0.35, 0.5], [-0.55, -1.15, 0.55], [0.55, -1.15, 0.55], [1.55, -0.35, 0.5]].forEach(([dx, dy, k], i) => { g.beginPath(); g.ellipse(cx + dx * s, cy + dy * s, s * 0.5, s * 0.66, (i < 2 ? -1 : 1) * 0.25 * (i === 1 || i === 2 ? 0.4 : 1), 0, 7); g.fill(); });
}
