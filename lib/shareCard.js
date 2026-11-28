import { drawPaw } from './paw';
// 分享卡繪製（Canvas）：4 個尺寸 × 4 款式；唔顯示任何金額。可帶動畫參數（15 秒影片用）。
export const SIZES = { story: { w: 1080, h: 1920, n: '限時動態', r: '9:16' }, post: { w: 1080, h: 1350, n: '貼文', r: '4:5' }, wide: { w: 1920, h: 1080, n: '闊螢幕', r: '16:9' }, a6: { w: 1240, h: 1748, n: '列印卡片', r: 'A6' } };
export const STYLES = {
  warm: { n: '暖燭', bg: ['#2a1608', '#4a2a12'], ink: '#fff0d4', sub: '#e9c98a', accent: '#ffcf6a', shape: 'square' },
  cream: { n: '奶白', bg: ['#fbf3e2', '#f1e3c6'], ink: '#5b3a1e', sub: '#8a6a45', accent: '#c98a3a', shape: 'arch' },
  night: { n: '星夜', bg: ['#0a1330', '#1a2a5a'], ink: '#f4f1ff', sub: '#b9c4ee', accent: '#e8c25a', shape: 'round' },
  flower: { n: '花語', bg: ['#fff0f3', '#ffdfe8'], ink: '#6b3040', sub: '#a0586c', accent: '#e0708f', shape: 'rsquare' },
};
const FONT = '"Noto Sans HK","PingFang HK","Microsoft JhengHei","Noto Sans CJK TC",sans-serif';
const rnd = (seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
export function loadImage(url) {
  return new Promise((res) => {
    if (!url) return res(null);
    const go = (cors) => { const im = new Image(); if (cors && !url.startsWith('data:')) im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => (cors ? go(false) : res(null)); im.src = url; };
    go(true);
  });
}
function path(g, shape, x, y, w, h) {
  g.beginPath();
  if (shape === 'round') g.ellipse(x + w / 2, y + h / 2, w / 2, w / 2, 0, 0, 7);
  else if (shape === 'arch') { const r = w / 2; g.moveTo(x, y + h); g.lineTo(x, y + r); g.arc(x + r, y + r, r, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); }
  else { const r = shape === 'rsquare' ? w * 0.12 : 0; g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
}
function wrap(g, text, maxW, maxLines) {
  const out = []; let line = '';
  for (const ch of String(text)) { if (g.measureText(line + ch).width > maxW && line) { out.push(line); line = ch; if (out.length >= maxLines) break; } else line += ch; }
  if (line && out.length < maxLines) out.push(line);
  if (out.length === maxLines && [...String(text)].length > out.join('').length) out[maxLines - 1] = out[maxLines - 1].replace(/.$/, '…');
  return out;
}
/** opts: { size, style, img, name, range, quote, count, names:[…], more:n, link, scale, t (0..1 影片進度；undefined=靜態) } */
export function drawCard(canvas, o) {
  const S = SIZES[o.size], ST = STYLES[o.style], sc = o.scale || 1, W = Math.round(S.w * sc), H = Math.round(S.h * sc);
  canvas.width = W; canvas.height = H; const g = canvas.getContext('2d'); g.save(); g.scale(sc, sc);
  const w = S.w, h = S.h, land = w > h, anim = o.t != null, t = o.t || 0;
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, ST.bg[0]); bg.addColorStop(1, ST.bg[1]); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const R = rnd(o.style.length * 77 + 5);
  // 背景裝飾
  if (o.style === 'night') for (let i = 0; i < 70; i++) { const x = R() * w, y = R() * h, r = 1 + R() * 2.2, a = 0.35 + 0.65 * (anim ? 0.5 + 0.5 * Math.sin(t * 40 + i) : 1) * R(); g.fillStyle = `rgba(255,240,200,${a})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  if (o.style === 'warm') { const fl = anim ? 0.85 + 0.15 * Math.sin(t * 90) * Math.sin(t * 37) : 1; const rg = g.createRadialGradient(w * (land ? 0.3 : 0.5), h * (land ? 0.5 : 0.36), 20, w * (land ? 0.3 : 0.5), h * (land ? 0.5 : 0.36), Math.max(w, h) * 0.62); rg.addColorStop(0, `rgba(255,190,90,${0.5 * fl})`); rg.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h); }
  if (o.style === 'cream') { g.strokeStyle = 'rgba(160,110,60,.35)'; g.lineWidth = 3; g.strokeRect(36, 36, w - 72, h - 72); }
  // 相片區
  const pw = land ? h * 0.62 : Math.min(w * 0.64, h * 0.4), ph = o.style === 'round' ? pw : pw * 1.22;
  const px = land ? w * 0.08 : (w - pw) / 2, py = land ? (h - ph) / 2 : h * (o.size === 'post' ? 0.07 : 0.1);
  if (o.style === 'flower') {
    const fr = rnd(9); for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, cx = px + pw / 2 + Math.cos(a) * (pw * 0.62), cy = py + ph / 2 + Math.sin(a) * (ph * 0.58); const c = ['#f7a8c0', '#ffd27a', '#ffffff', '#d9b5ff'][i % 4]; for (let k = 0; k < 5; k++) { g.fillStyle = c; g.beginPath(); g.arc(cx + Math.cos(k * 1.2566) * 9, cy + Math.sin(k * 1.2566) * 9, 8, 0, 7); g.fill(); } g.fillStyle = '#f2b43a'; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill(); fr(); }
  }
  g.save();
  if (o.style === 'night' || o.style === 'warm' || o.style === 'cream') { g.shadowColor = o.style === 'warm' ? 'rgba(255,190,80,.55)' : 'rgba(0,0,0,.35)'; g.shadowBlur = 50; }
  path(g, ST.shape, px - 14, py - 14, pw + 28, ph + 28); g.fillStyle = o.style === 'night' ? ST.accent : o.style === 'cream' ? '#8a5a2e' : o.style === 'flower' ? '#fff' : '#d8a93c'; g.fill(); g.restore();
  g.save(); path(g, ST.shape, px, py, pw, ph); g.clip();
  const z = anim ? 1 + 0.12 * t : 1;
  if (o.img) { const k = Math.max(pw / o.img.width, ph / o.img.height) * z, iw = o.img.width * k, ih = o.img.height * k; g.drawImage(o.img, px + (pw - iw) / 2, py + (ph - ih) / 2, iw, ih); }
  else { g.save(); g.translate(px, py); drawPaw(g, pw, ph); g.restore(); }
  g.restore();
  // 文字
  const tx = land ? w * 0.08 + pw + w * 0.07 : w / 2, tw = land ? w - tx - w * 0.07 : w * 0.82, al = land ? 'left' : 'center';
  const na = anim ? Math.min(1, Math.max(0, (t * 15 - 1.5) / 3)) : 1;
  let y = land ? h * 0.2 : py + ph + h * (o.size === 'post' ? 0.06 : 0.055);
  const u = land ? 1.05 : o.size === 'a6' ? 1.1 : 1;
  g.textAlign = al; g.textBaseline = 'alphabetic';
  g.fillStyle = ST.sub; g.font = `500 ${34 * u}px ${FONT}`; g.fillText('永 遠 懷 念', tx, y);
  y += 100 * u; g.globalAlpha = na; g.fillStyle = ST.ink;
  let fs = 92 * u; g.font = `700 ${fs}px ${FONT}`; while (g.measureText(o.name).width > tw && fs > 40) { fs -= 4; g.font = `700 ${fs}px ${FONT}`; }
  g.fillText(o.name, tx, y); g.globalAlpha = 1;
  if (o.range) { y += 62 * u; g.fillStyle = ST.sub; g.font = `400 ${34 * u}px ${FONT}`; g.fillText(o.range, tx, y); }
  if (o.quote) { y += 78 * u; g.fillStyle = ST.ink; g.font = `400 ${36 * u}px ${FONT}`; for (const ln of wrap(g, '「' + o.quote + '」', tw, land ? 4 : 3)) { g.fillText(ln, tx, y); y += 54 * u; } y -= 8 * u; }
  if (o.count > 0) {
    y += 52 * u; g.fillStyle = ST.accent; g.font = `600 ${32 * u}px ${FONT}`; g.fillText(`已有 ${o.count} 人為 ${o.name} 送上思念`, tx, y);
    if (o.names?.length) { y += 46 * u; g.fillStyle = ST.sub; g.font = `400 ${28 * u}px ${FONT}`; g.fillText(o.names.join('、') + (o.more > 0 ? ` 和另外 ${o.more} 人` : ''), tx, y); }
  }
  if (o.candles > 0 || o.flowers > 0) { y += 50 * u; g.fillStyle = ST.sub; g.font = `500 ${30 * u}px ${FONT}`; g.fillText([o.candles > 0 && `🕯 ${o.candles}`, o.flowers > 0 && `🌸 ${o.flowers}`].filter(Boolean).join('　'), tx, y); }
  // 底部按鈕
  const bw = Math.min(tw, 900), bh = 96 * u, bx = al === 'center' ? tx - bw / 2 : tx, by = land ? h - bh - h * 0.12 : h - bh - h * 0.06;
  g.fillStyle = ST.accent; g.beginPath(); if (g.roundRect) g.roundRect(bx, by, bw, bh, bh / 2); else g.rect(bx, by, bw, bh); g.fill();
  g.fillStyle = o.style === 'cream' || o.style === 'flower' ? '#fff' : '#2a1608'; g.textAlign = 'center'; g.font = `700 ${30 * u}px ${FONT}`;
  g.fillText(`🕯 為 ${o.name} 送上思念 → ${o.link}`, bx + bw / 2, by + bh / 2 + 11 * u, bw - 40);
  if (o.style === 'warm' || anim) { /* 燭光閃動 */ const fl = anim ? 0.6 + 0.4 * Math.sin(t * 110) * Math.sin(t * 53 + 1) : 1; const cx = bx + 54 * u, cy = by + bh / 2; const rg = g.createRadialGradient(cx, cy, 2, cx, cy, 60 * u); rg.addColorStop(0, `rgba(255,220,130,${0.55 * fl})`); rg.addColorStop(1, 'rgba(255,220,130,0)'); g.fillStyle = rg; g.fillRect(cx - 70 * u, cy - 70 * u, 140 * u, 140 * u); }
  g.restore();
}
