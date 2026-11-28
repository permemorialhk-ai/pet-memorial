// 展示格嘅外觀（相框款式＋背景）：展示櫃同「付款前預覽」共用同一份資料同同一段 shader，所以兩邊係同一個樣
import { CASE } from '../hall/layout';
export const W = CASE.w, H = CASE.h;
export const PHOTO = { w: 0.27, h: 0.36, cy: 0.30 };   // 相片 3:4，放大
export const FRAME = { w: 0.31, h: 0.40 };
export const SHELF_Y = [0.44, 0.245], SHELF_W = 0.19, SHELF_D = 0.15, SHELF_X = 0.29;
import { BGS, INVITE_BGS } from '../../lib/bgs';
export const BG_CODE = Object.fromEntries([['', 0], ...BGS.map((b) => [b.id, b.fam]), ...INVITE_BGS.map((b) => [b.id, b.fam])]);   // 展示櫃小格用 5 款 shader 家族近似
export const FRAME_BASE = { '': '#17110c', fr_wood: '#b4743a', fr_gold: '#d8a93c', fr_flower: '#fbf7ee', fr_star: '#16245a', fr_rainbow: '#e8503a' };
const G = { g: 1 };
const fx = FRAME.w / 2, fy = FRAME.h / 2, cy = PHOTO.cy;
// 外框裝飾零件：[形狀, 顏色, [闊,高,深], [x, y（離格底）, z（離背板）], 選項]
export function frameParts(style) {
  const P = [];
  if (style === 'fr_wood') {
    for (const [w, h, x, y] of [[FRAME.w - 0.03, 0.006, 0, cy + fy - 0.0125], [FRAME.w - 0.03, 0.006, 0, cy - fy + 0.0125], [0.006, FRAME.h - 0.03, -fx + 0.0125, cy], [0.006, FRAME.h - 0.03, fx - 0.0125, cy]]) P.push(['b', '#ffd9a0', [w, h, 0.003], [x, y, 0.0345], G]);
    P.push(['s', '#ffe2b0', [0.05, 0.012, 0.012], [0, cy + fy + 0.012, 0.03], G]);
  } else if (style === 'fr_gold') {
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { P.push(['s', '#f4cf66', [0.03, 0.03, 0.02], [sx * (fx - 0.004), cy + sy * (fy - 0.004), 0.036]]); P.push(['s', '#b8862a', [0.014, 0.014, 0.012], [sx * (fx - 0.004), cy + sy * (fy - 0.004), 0.043]]); }
    P.push(['b', '#f4cf66', [FRAME.w - 0.05, 0.004, 0.004], [0, cy + fy - 0.002, 0.036]], ['b', '#f4cf66', [FRAME.w - 0.05, 0.004, 0.004], [0, cy - fy + 0.002, 0.036]]);
  } else if (style === 'fr_flower') {
    const pts = [[-fx, fy], [fx, fy], [-fx, -fy], [fx, -fy], [0, fy], [-fx, 0], [fx, 0], [-fx * 0.5, fy], [fx * 0.5, fy], [0, -fy]];
    pts.forEach(([x, y], i) => {
      const c = ['#ff9ac0', '#ffd24a', '#ffffff', '#c9a0ff'][i % 4];
      for (let k = 0; k < 5; k++) { const a = k * 1.2566; P.push(['s', c, [0.014, 0.014, 0.008], [x + Math.cos(a) * 0.011, cy + y + Math.sin(a) * 0.011, 0.038]]); }
      P.push(['s', '#ffcf3a', [0.011, 0.011, 0.01], [x, cy + y, 0.04]]);
    });
    P.push(['s', '#4aa860', [0.02, 0.008, 0.006], [-fx * 0.75, cy + fy, 0.035]], ['s', '#4aa860', [0.02, 0.008, 0.006], [fx * 0.75, cy - fy, 0.035]]);
  } else if (style === 'fr_star') {
    let s = 5; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 16; i++) {
      const side = i % 4, t = r() * 2 - 1;
      const x = side === 0 ? t * fx : side === 1 ? t * fx : (side === 2 ? -fx + 0.006 : fx - 0.006);
      const y = side === 0 ? fy - 0.006 : side === 1 ? -fy + 0.006 : t * fy;
      P.push(['s', i % 3 ? '#ffffff' : '#ffe27a', [0.009 + r() * 0.006, 0.009 + r() * 0.006, 0.006], [x, cy + y, 0.036], G]);
    }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { P.push(['b', '#cfe0ff', [0.024, 0.004, 0.004], [sx * fx, cy + sy * fy, 0.037], G], ['b', '#cfe0ff', [0.004, 0.024, 0.004], [sx * fx, cy + sy * fy, 0.037], G]); }
  } else if (style === 'fr_rainbow') {
    ['#ff9a3a', '#ffd93a', '#4bd06a', '#4b9bff'].forEach((c, k) => P.push(['b', c, [FRAME.w - 0.0055 * (k + 1), FRAME.h - 0.0055 * (k + 1), 0.001], [0, cy, 0.0326 + k * 0.0006]]));
  }
  return P;
}

/* ---------- 背板 shader：0 普通；1 陽光草地 2 黃昏海邊 3 櫻花樹下 4 星空夜景 5 暖爐小屋；-1 空位 ---------- */
const PW = W.toFixed(3), PH = H.toFixed(3);
export const PANEL_VS = `attribute float aLevel; varying vec2 vUv; varying float vL;
void main(){ vUv = uv; vL = aLevel; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`;
export const PANEL_VS_ONE = `uniform float uL; varying vec2 vUv; varying float vL;
void main(){ vUv = uv; vL = uL; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const PANEL_FS = `uniform float uTime; varying vec2 vUv; varying float vL;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 q = vec2(vUv.x * ${PW}, vUv.y * ${PH});
  float edge = min(min(q.x, ${PW} - q.x), min(q.y, ${PH} - q.y));
  float L = vL; vec3 col; vec2 u = vUv;
  float ao = mix(0.74, 1.0, smoothstep(0.0, 0.08, edge));
  if (L < 0.5) {
    float g = h21(floor(q * 260.0));
    col = mix(vec3(0.93, 0.905, 0.85), vec3(0.985, 0.968, 0.93), vUv.y);
    col *= 1.0 - 0.05 * g;
    col *= 1.0 - 0.1 * smoothstep(0.6, 0.0, vUv.y) * 0.5;
    col *= ao;
    if (L < -0.5) col = mix(col, vec3(0.86, 0.835, 0.79), 0.55);
  } else if (L < 1.5) {            // 陽光草地
    col = mix(vec3(0.86, 0.95, 1.0), vec3(0.42, 0.72, 0.98), u.y);
    float sd = length((u - vec2(0.84, 0.82)) * vec2(1.6, 1.0));
    col = mix(col, vec3(1.0, 0.95, 0.6), smoothstep(0.09, 0.07, sd)); col += vec3(1.0, 0.9, 0.5) * 0.25 * smoothstep(0.35, 0.0, sd);
    float cl = smoothstep(0.1, 0.0, length((u - vec2(0.2 + 0.02 * sin(uTime * 0.2), 0.72)) * vec2(1.0, 2.4))) + smoothstep(0.08, 0.0, length((u - vec2(0.3, 0.76)) * vec2(1.0, 2.6)));
    col = mix(col, vec3(1.0), clamp(cl, 0.0, 1.0) * 0.9);
    float hill = 0.3 + 0.06 * sin(u.x * 5.0 + 1.0) + 0.03 * sin(u.x * 11.0);
    float hill2 = 0.2 + 0.05 * sin(u.x * 4.0 + 3.0);
    col = mix(col, vec3(0.45, 0.76, 0.35), step(u.y, hill)); col = mix(col, vec3(0.3, 0.64, 0.28), step(u.y, hill2));
    col *= 1.0 - 0.06 * h21(floor(q * 300.0)) * step(u.y, hill);
  } else if (L < 2.5) {            // 黃昏海邊
    float hz = 0.36;
    vec3 sky = mix(vec3(1.0, 0.62, 0.28), vec3(0.34, 0.2, 0.5), smoothstep(hz, 1.0, u.y));
    vec3 sea = mix(vec3(0.16, 0.2, 0.42), vec3(0.78, 0.4, 0.3), smoothstep(0.0, hz, u.y));
    col = u.y > hz ? sky : sea;
    vec2 sc = vec2(0.5, hz); float sd = length((u - sc) * vec2(1.4, 1.0));
    col = mix(col, vec3(1.0, 0.9, 0.55), smoothstep(0.1, 0.085, sd) * step(hz, u.y)); col += vec3(1.0, 0.6, 0.2) * 0.3 * smoothstep(0.4, 0.0, sd) * step(hz, u.y);
    float rf = step(u.y, hz) * smoothstep(0.2, 0.0, abs(u.x - 0.5)) * (0.5 + 0.5 * sin(u.y * 140.0 + uTime * 1.5)) * smoothstep(0.0, hz, u.y);
    col += vec3(1.0, 0.75, 0.35) * rf * 0.7;
  } else if (L < 3.5) {            // 櫻花樹下
    col = mix(vec3(1.0, 0.93, 0.94), vec3(0.98, 0.8, 0.86), u.y);
    float br = abs((u.y - 0.78) - (u.x * -0.28 + 0.1)); col = mix(col, vec3(0.34, 0.2, 0.16), smoothstep(0.022, 0.016, br) * step(u.y, 0.98));
    vec2 cell = floor(q * 55.0); float hh = h21(cell); vec2 f = fract(q * 55.0) - 0.5;
    float bl = smoothstep(0.42, 0.18, length(f)) * step(0.45, hh) * smoothstep(0.38, 0.95, u.y);
    col = mix(col, mix(vec3(1.0, 0.72, 0.82), vec3(1.0, 0.9, 0.93), hh), bl);
    vec2 pc = vec2(fract(u.x * 7.0 + hh * 3.0), fract(u.y * 5.0 - uTime * 0.12 + floor(u.x * 7.0) * 0.37));
    col = mix(col, vec3(1.0, 0.8, 0.88), smoothstep(0.1, 0.0, length((pc - 0.5) * vec2(1.0, 1.6))) * step(0.55, h21(floor(u * vec2(7.0, 5.0)) )) * 0.8);
    col = mix(col, vec3(0.9, 0.62, 0.7), smoothstep(0.1, 0.0, u.y) * 0.4);
  } else if (L < 4.5) {            // 星空夜景
    col = mix(vec3(0.04, 0.06, 0.16), vec3(0.1, 0.14, 0.34), u.y);
    vec2 cell = floor(q * 50.0); float hh = h21(cell); vec2 f = fract(q * 50.0) - 0.5;
    float st = smoothstep(0.18, 0.0, length(f)) * step(0.88, hh);
    col += vec3(0.8, 0.86, 1.0) * st * (0.4 + 0.5 * (0.5 + 0.5 * sin(uTime * 1.2 + hh * 40.0)));
    vec2 mc = vec2(0.2, 0.78); float md = length((u - mc) * vec2(1.6, 1.0));
    col = mix(col, vec3(0.97, 0.94, 0.8), smoothstep(0.065, 0.058, md) * (1.0 - smoothstep(0.05, 0.056, length((u - mc - vec2(0.03, 0.02)) * vec2(1.6, 1.0)))));
    col = mix(col, vec3(0.03, 0.04, 0.09), step(u.y, 0.15 + 0.06 * sin(u.x * 6.0) + 0.03 * sin(u.x * 15.0)));
  } else {                         // 暖爐小屋
    float pl = floor(u.x * 12.0);
    col = mix(vec3(0.42, 0.26, 0.14), vec3(0.3, 0.18, 0.1), h21(vec2(pl, 3.0)));
    col *= 0.88 + 0.12 * sin(u.y * 40.0 + pl * 3.0);
    col *= 1.0 - 0.5 * smoothstep(0.0, 0.06, abs(fract(u.x * 12.0) - 0.0)) * 0.0;
    col = mix(col, vec3(0.14, 0.08, 0.05), step(fract(u.x * 12.0), 0.04));
    vec2 fc = vec2(0.14, 0.22); float fd = length((u - fc) * vec2(1.3, 1.0));
    float fl = 0.85 + 0.15 * sin(uTime * 7.0) * sin(uTime * 3.1);
    col += vec3(1.0, 0.55, 0.18) * smoothstep(0.55, 0.0, fd) * 0.75 * fl;
    col = mix(col, vec3(0.1, 0.06, 0.04), smoothstep(0.1, 0.09, length((u - fc) * vec2(1.3, 1.0))) * step(0.08, u.y));
    col = mix(col, vec3(1.0, 0.7, 0.25) * fl, smoothstep(0.075, 0.0, length((u - fc - vec2(0.0, 0.01)) * vec2(1.6, 1.0))) * step(0.08, u.y));
  }
  gl_FragColor = vec4(col, 1.0);
}`;
