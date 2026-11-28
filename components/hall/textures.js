import * as THREE from 'three';

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function canvasTex(w, h, draw, { repeat, srgb = true, aniso = 8 } = {}) {
  w = Math.min(w, 1024); h = Math.min(h, 1024);   // R47：貼圖最大 1024px，減少手機記憶體
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

/** 深色拋光大理石：黑底＋金／白紋理 */
export function marbleTex() {
  return canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(7);
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#15130f'); gr.addColorStop(0.5, '#1d1a15'); gr.addColorStop(1, '#12100d');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) {                         // 雲狀斑
      g.fillStyle = `rgba(${60 + r() * 40},${55 + r() * 35},${45 + r() * 30},${0.018 + r() * 0.03})`;
      g.beginPath(); g.arc(r() * w, r() * h, 6 + r() * 38, 0, 7); g.fill();
    }
    for (let i = 0; i < 18; i++) {                           // 紋路（會環繞，才能無縫平鋪）
      let x = r() * w, y = r() * h, a = r() * 6.28;
      const gold = r() < 0.55;
      g.lineWidth = 0.4 + r() * 1.0;
      g.strokeStyle = gold ? `rgba(190,150,86,${0.1 + r() * 0.2})` : `rgba(235,230,220,${0.05 + r() * 0.12})`;
      g.beginPath(); g.moveTo(x, y);
      for (let j = 0; j < 40; j++) { a += (r() - 0.5) * 0.7; x += Math.cos(a) * 16; y += Math.sin(a) * 16; g.lineTo(x, y); }
      g.stroke();
    }
  }, { repeat: [3, 18] });
}

/** 深色胡桃木牆板（直紋＋板縫） */
export function woodTex(base = '#2b1a10', repeat = [8, 2]) {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rng(11);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const planks = 4, pw = w / planks;
    for (let p = 0; p < planks; p++) {
      const tone = 0.8 + r() * 0.4;
      g.fillStyle = `rgba(${90 * tone},${52 * tone},${28 * tone},0.35)`; g.fillRect(p * pw, 0, pw, h);
      for (let i = 0; i < 70; i++) {
        const x = p * pw + r() * pw;
        g.strokeStyle = `rgba(${r() < 0.5 ? '10,5,2' : '120,74,40'},${0.06 + r() * 0.16})`;
        g.lineWidth = 0.5 + r() * 1.6;
        g.beginPath(); g.moveTo(x, 0);
        g.bezierCurveTo(x + (r() - 0.5) * 14, h * 0.3, x + (r() - 0.5) * 14, h * 0.7, x + (r() - 0.5) * 8, h);
        g.stroke();
      }
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(p * pw, 0, 2, h);
    }
  }, { repeat });
}

/** 大廈窗戶（平鋪）：rgb 為窗燈色，另有同形狀的自發光圖 */
export function windowsTex(emissive) {
  return canvasTex(128, 256, (g, w, h) => {
    const r = rng(emissive ? 21 : 22);
    g.fillStyle = emissive ? '#000' : '#232c3a'; g.fillRect(0, 0, w, h);
    for (let y = 4; y < h; y += 10) for (let x = 4; x < w; x += 8) {
      const on = r() < 0.58;
      if (emissive) g.fillStyle = on ? (r() < 0.8 ? '#ffe2a0' : '#bfe4ff') : '#000';
      else g.fillStyle = on ? '#4a5a70' : '#1a2230';
      g.fillRect(x, y, 5, 6);
    }
  }, { repeat: [1, 1] });
}

export function glowTex(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  return canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, inner); gr.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.35)')); gr.addColorStop(1, outer);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { srgb: false });
}
/** 從上往下漸隱的光（牆上的射燈洗牆光） */
export function washTex() {
  return canvasTex(64, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,225,170,0.85)'); gr.addColorStop(0.5, 'rgba(255,215,150,0.22)'); gr.addColorStop(1, 'rgba(255,200,130,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const m = g.createLinearGradient(0, 0, w, 0);
    m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.5, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.7; g.fillStyle = m; g.fillRect(0, 0, w, h);
  }, { srgb: false });
}

export function labelTex(lines, w, h, { bg = null, color = '#f3d9a0', sizes = [64], font = '"Noto Serif TC","PMingLiU","Songti TC",serif', weight = 700 } = {}) {
  return canvasTex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    const n = lines.length;
    lines.forEach((t, i) => {
      g.font = `${weight} ${sizes[i] || sizes[0]}px ${font}`;
      g.fillText(t, w / 2, (h / (n + 1)) * (i + 1));
    });
  });
}
