'use client';
// 第二十輪：立體靈位（放大版）。只喺撳入某格時先掛載；退出即卸載並釋放貼圖／幾何體。
// 同款禮物零件用 InstancedMesh 共用；免費小禮物係 2D 立體貼圖（共用一張 emoji 圖集）。
import * as THREE from 'three';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree, Canvas } from '@react-three/fiber';
import { PLACEMENTS, PER_FLOOR, CASE } from '../hall/layout';
import { PROPS } from './Items';
import { PANEL_VS_ONE, PANEL_FS, BG_CODE, FRAME, PHOTO, FRAME_BASE, frameParts } from './cellStyle';
import { SHR } from './shrineGeo';
import { ownerCfg, groupGifts, propKey, giftById, FREE_LIST, FLOWER_LIST, candleCount, flowerCount, tierOf } from '../../lib/gifts';
import { drawBg } from '../../lib/bgArt';
import { ResizeSync, FirstFrame, glRecover } from './GlGuard';
import { decoParts } from '../../lib/decoParts';
import { glowTex } from '../hall/textures';
import { FREE_PARTS } from './FreeItems';
import { MODELS, AROUND, EXPAND, hasModel, classOf, smallSlots, SMALL_CAP } from './GiftModels';
import { drawPaw } from '../../lib/paw';
import { decoParts as decoP } from '../../lib/decoParts';
import { fmtRange } from '../../lib/dates';
import { loadImage } from '../../lib/shareCard';
import { emitShrine, shrineBus, zvPhotos, takeNewGift } from '../../lib/shrineBus';

const norm = (g) => { g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z); g.scale(1 / (sz.x || 1), 1 / (sz.y || 1), 1 / (sz.z || 1)); return g; };
const heartGeo = () => { const sh = new THREE.Shape(); sh.moveTo(0, -0.5); sh.bezierCurveTo(-0.15, -0.35, -0.5, -0.1, -0.5, 0.15); sh.bezierCurveTo(-0.5, 0.42, -0.2, 0.5, 0, 0.28); sh.bezierCurveTo(0.2, 0.5, 0.5, 0.42, 0.5, 0.15); sh.bezierCurveTo(0.5, -0.1, 0.15, -0.35, 0, -0.5); return norm(new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.08, bevelSegments: 4, curveSegments: 16 })); };
const starGeo = () => { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.2 : 0.5; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } sh.closePath(); return norm(new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.04, bevelSegments: 2 })); };
const SHAPES = { h: heartGeo, z: starGeo, u: () => new THREE.TorusGeometry(0.5, 0.05, 8, 28, Math.PI), r: () => new THREE.TorusGeometry(0.5, 0.045, 8, 36), y: () => new THREE.ConeGeometry(0.5, 1, 4), e: () => new THREE.OctahedronGeometry(0.5), v: () => new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), s: () => new THREE.SphereGeometry(0.5, 14, 10), b: () => new THREE.BoxGeometry(1, 1, 1), c: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 16), k: () => new THREE.ConeGeometry(0.5, 1, 16), o: () => new THREE.TorusGeometry(0.5, 0.16, 8, 20) };
const FONT = '"Noto Sans HK","PingFang HK","Microsoft JhengHei",sans-serif';
const { W, H, D } = SHR;
const FREE_CAP = 12, PAID_CAP = 4, ITEM = 2.8, FS = 1.7;
const FKD = 2.14, FYD = 0.076;                    // 相框放大倍數（相片 0.58×0.77、外框 0.66×0.86）同高度：底邊貼近底座
const CX = 0.84, BX = -0.82;                        // 蠟燭放底座右邊、花束放底座左邊（離相框 ≥0.4）
const BASE = 0.254, ITEM_K = { angel: 0.7, bouquet: 0.85, crown: 0.95 };
const kindOf = (o) => (o?.a ? 'a' : o?.g ? 'g' : o?.x ? 'x' : o?.p ? 'p' : 'm');
const PAID_X = [0.56, -0.56, 0.7, -0.7];   // 兩邊，唔擋相片；前排 z=.26、後排 z=.16
const PAID_Z = (n) => (n >= 2 ? 0.16 : 0.26);
const SHELF_Y = [0.66, 0.98], SHELF_X = 0.72;

/** 靈位以外調暗：四條普通色塊；量度唔合理就唔調暗（寧願唔暗，都唔好遮住靈位） */
function paintDim(el, x0, y0, x1, y1) {
  const ok = [x0, y0, x1, y1].every(Number.isFinite) && x1 - x0 > 60 && y1 - y0 > 40;
  if (!ok) { el.classList.remove('rdy'); return; }
  const k = [x0, y0, x1, y1].map((v) => Math.round(v)).join(',');
  if (el.__k === k && el.classList.contains('rdy')) return;
  el.__k = k;
  const [t, b, l, r] = el.children; if (!t || !b || !l || !r) return;
  const X0 = Math.round(x0), Y0 = Math.round(y0), X1 = Math.round(x1), Y1 = Math.round(y1);
  t.style.cssText = `left:0;right:0;top:0;height:${Math.max(0, Y0)}px`;
  b.style.cssText = `left:0;right:0;top:${Y1}px;bottom:0`;
  l.style.cssText = `left:0;top:${Y0}px;width:${Math.max(0, X0)}px;height:${Y1 - Y0}px`;
  r.style.cssText = `left:${X1}px;right:0;top:${Y0}px;height:${Y1 - Y0}px`;
  el.classList.add('rdy');
}
function textTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const Label = ({ tex, w, h, pos, rot = [0, 0, 0], onClick }) => (
  <mesh position={pos} rotation={rot} renderOrder={5} onClick={onClick} onPointerOver={onClick ? () => (document.body.style.cursor = 'pointer') : undefined} onPointerOut={onClick ? () => (document.body.style.cursor = '') : undefined}>
    <planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
  </mesh>
);

/** 通用 InstancedMesh：list = [{shape, kind:'m'|'g'|'a', c, p, s, r}]，按 shape|kind 分組，同款共用一組 */
function InstGroups({ list }) {
  const groups = useMemo(() => { const m = new Map(); for (const it of list) { const k = it.shape + '|' + it.kind; (m.get(k) || m.set(k, []).get(k)).push(it); } return [...m.entries()]; }, [list]);
  return groups.map(([k, arr]) => <InstGroup key={k + arr.length} k={k} arr={arr} />);
}
function InstGroup({ k, arr }) {
  const [shape, kind] = k.split('|'), ref = useRef();
  const geo = useMemo(() => SHAPES[shape](), [shape]);
  const mat = useMemo(() => (kind === 'p' ? new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.16, metalness: 0.12, emissive: '#1a1410', emissiveIntensity: 0.25 }) : kind === 'x' ? new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.28, metalness: 0.6, emissive: '#3a2a10', emissiveIntensity: 0.55 }) : kind === 'g' ? new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }) : kind === 'a' ? new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, roughness: 0.2, depthWrite: false }) : new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, metalness: 0.05 })), [kind]);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  useLayoutEffect(() => {
    const m = ref.current, o = new THREE.Object3D(), c = new THREE.Color();
    arr.forEach((it, i) => { o.position.set(...it.p); o.scale.set(...it.s); o.rotation.set(...(it.r || [0, 0, 0])); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(it.c)); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [arr]);
  return <instancedMesh ref={ref} args={[geo, mat, arr.length]} frustumCulled={false} raycast={() => null} />;
}

// 發光點（燭光／火焰）：加色混合嘅發光貼圖（唔用真光源），輕微閃動
function GlowPts({ pts, size = 0.16, color = ['rgba(255,214,120,1)', 'rgba(255,170,60,0)'], flicker = true, base = 0.8 }) {
  const n = pts.length, ref = useRef(), tex = useMemo(() => glowTex(color[0], color[1]), []);   // eslint-disable-line
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  useLayoutEffect(() => { const m = ref.current; if (!m) return; const o = new THREE.Object3D(); pts.forEach((p, i) => { o.position.set(...p); o.scale.set(size, size, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.count = n; m.instanceMatrix.needsUpdate = true; }, [n, size, pts]);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: base }), [tex, base]);
  useFrame(({ clock }) => { if (flicker) mat.opacity = base - 0.1 + Math.sin(clock.elapsedTime * 7.3) * 0.08 + Math.sin(clock.elapsedTime * 3.1) * 0.06; });
  useEffect(() => () => { tex.dispose(); geo.dispose(); mat.dispose(); }, [tex, geo, mat]);
  return n ? <instancedMesh key={n} ref={ref} args={[geo, mat, n]} frustumCulled={false} raycast={() => null} renderOrder={4} /> : null;
}
const CANDLE_H = [0.06, 0.085, 0.12, 0.15], CANDLE_R = [0.024, 0.03, 0.038, 0.044];
// 單支蠟燭嘅燭光：發光貼圖（加色混合），按級數加大／加光暈；總數 +1 時閃一下
function CandleGlow({ n, tier }) {
  const flame = useRef(), halo = useRef(), ring = useRef(), prev = useRef(n), flash = useRef(0);
  const tex = useMemo(() => glowTex('rgba(255,214,120,1)', 'rgba(255,170,60,0)'), []);
  const mats = useMemo(() => [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 })), [tex]);
  useEffect(() => () => { tex.dispose(); mats.forEach((m) => m.dispose()); }, [tex, mats]);
  useEffect(() => { if (n > prev.current) flash.current = 1; prev.current = n; }, [n]);
  const h = CANDLE_H[tier], y = BASE + h + 0.02, FS = [0.12, 0.16, 0.22, 0.26][tier];
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, f = flash.current; flash.current = Math.max(0, f - dt * 1.8);
    const fl = 0.8 + Math.sin(t * 7.3) * (tier === 3 ? 0.1 : 0.06) + Math.sin(t * 3.1) * 0.05;
    if (flame.current) { flame.current.scale.setScalar(FS * (1 + f * 0.7)); mats[0].opacity = Math.min(1, fl * (0.7 + 0.1 * tier) + f * 0.5); }
    mats[1].opacity = tier >= 2 ? 0.22 + f * 0.25 : 0; mats[2].opacity = tier >= 3 ? 0.2 + 0.06 * Math.sin(t * 2.2) + f * 0.2 : 0;
  });
  if (n <= 0) return null;
  return (<>
    <mesh ref={flame} position={[CX, y, 0.5]} renderOrder={4} raycast={() => null}><planeGeometry args={[1, 1]} /><primitive object={mats[0]} attach="material" /></mesh>
    {tier >= 2 && <mesh ref={halo} position={[CX, BASE + 0.03, 0.505]} scale={[0.34, 0.2, 1]} renderOrder={3} raycast={() => null}><planeGeometry args={[1, 1]} /><primitive object={mats[1]} attach="material" /></mesh>}
    {tier >= 3 && <mesh ref={ring} position={[CX, y - 0.02, 0.49]} scale={[0.52, 0.52, 1]} renderOrder={3} raycast={() => null}><planeGeometry args={[1, 1]} /><primitive object={mats[2]} attach="material" /></mesh>}
  </>);
}
// （已不在靈位內使用：數量只喺底部工具列徽章顯示）
function CountTag({ n, icon, pos }) {
  const g = useRef(), prev = useRef(n), bump = useRef(0);
  const tex = useMemo(() => textTex(256, 96, (c) => { c.fillStyle = 'rgba(255,248,236,.94)'; c.beginPath(); c.roundRect ? c.roundRect(4, 6, 248, 84, 42) : c.rect(4, 6, 248, 84); c.fill(); c.fillStyle = '#7a4a24'; c.font = `700 52px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(icon + ' ' + n, 128, 52); }), [n, icon]);
  useEffect(() => () => tex.dispose(), [tex]);
  useEffect(() => { if (n > prev.current) bump.current = 1; prev.current = n; }, [n]);
  useFrame((_, dt) => { const b = bump.current; if (b > 0) { bump.current = Math.max(0, b - dt * 2.2); const k = 1 + 0.45 * Math.sin((1 - bump.current) * Math.PI); g.current?.scale.setScalar(k); g.current && (g.current.position.y = pos[1] + 0.03 * Math.sin((1 - bump.current) * Math.PI)); } });
  return <group ref={g} position={pos}><mesh renderOrder={5} raycast={() => null}><planeGeometry args={[0.2, 0.075]} /><meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} /></mesh></group>;
}
// 接地陰影（柔和深色圓斑，貼住層架／底座）
function Shadows({ pts }) {
  const n = pts.length, ref = useRef(), tex = useMemo(() => glowTex('rgba(20,10,0,1)', 'rgba(20,10,0,0)'), []);
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.55 }), [tex]);
  useLayoutEffect(() => { const m = ref.current; if (!m) return; const o = new THREE.Object3D(); pts.forEach(([x, y, z, r], i) => { o.position.set(x, y + 0.0015, z); o.rotation.set(-Math.PI / 2, 0, 0); o.scale.set(r * 2, r * 1.5, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.count = n; m.instanceMatrix.needsUpdate = true; }, [n, pts]);
  useEffect(() => () => { tex.dispose(); geo.dispose(); mat.dispose(); }, [tex, geo, mat]);
  return n ? <instancedMesh key={n} ref={ref} args={[geo, mat, n]} frustumCulled={false} raycast={() => null} renderOrder={2} /> : null;
}
// 特別心意嘅柔和光暈＋閃粉
function Sparkles({ pts }) {
  const n = pts.length, per = 5, ref = useRef(), aura = useRef(), tex = useMemo(() => glowTex('rgba(255,236,170,1)', 'rgba(255,220,140,0)'), []);
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), [tex]);
  const amat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.22 }), [tex]);
  const o = useMemo(() => new THREE.Object3D(), []);
  useLayoutEffect(() => { const m = aura.current; if (!m) return; pts.forEach(([x, y, z], i) => { o.position.set(x, y, z - 0.05); o.scale.set(0.46, 0.46, 1); o.rotation.set(0, 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.count = n; m.instanceMatrix.needsUpdate = true; }, [n, pts, o]);
  useFrame(({ clock }) => {
    const m = ref.current; if (!m) return; const t = clock.elapsedTime;
    pts.forEach(([x, y, z], i) => { for (let k = 0; k < per; k++) { const ph = i * 1.7 + k * 2.3, tw = Math.max(0, Math.sin(t * (1.1 + k * 0.23) + ph)), a = ph + t * 0.12; o.position.set(x + Math.cos(a) * (0.1 + k * 0.012), y + Math.sin(a * 1.3) * 0.09 + 0.02, z + 0.04 + (k % 2) * 0.03); const s = 0.012 + tw * 0.04; o.scale.set(s, s, 1); o.rotation.set(0, 0, 0); o.updateMatrix(); m.setMatrixAt(i * per + k, o.matrix); } });
    m.count = n * per; m.instanceMatrix.needsUpdate = true;
  });
  useEffect(() => () => { tex.dispose(); geo.dispose(); mat.dispose(); amat.dispose(); }, [tex, geo, mat, amat]);
  return n ? (<>
    <instancedMesh key={'a' + n} ref={aura} args={[geo, amat, n]} frustumCulled={false} raycast={() => null} renderOrder={3} />
    <instancedMesh key={'s' + n} ref={ref} args={[geo, mat, n * per]} frustumCulled={false} raycast={() => null} renderOrder={6} />
  </>) : null;
}

// 動態背景：只喺放大靈位時動（落櫻、落雪、螢火蟲、流星、極光、海浪）
function DynBg({ id }) {
  const kind = id.slice(5), ref = useRef(), ribRef = useRef();
  const N = { sakura: 34, snow: 60, firefly: 24, meteor: 3, aurora: 0, wave: 0 }[kind] || 0;
  const seeds = useMemo(() => Array.from({ length: Math.max(N, 1) }, (_, i) => { const a = Math.sin(i * 127.1) * 43758.5453; const f = (k) => { const v = Math.sin(a * (k + 1) * 12.9898) * 43758.5453; return v - Math.floor(v); }; return [f(1), f(2), f(3), f(4)]; }), [N]);
  const tex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
    if (kind === 'sakura') { g.fillStyle = '#ffc2d4'; g.beginPath(); g.ellipse(32, 32, 24, 14, 0.4, 0, 7); g.fill(); g.fillStyle = '#ffe3ec'; g.beginPath(); g.ellipse(26, 28, 12, 6, 0.4, 0, 7); g.fill(); }
    else if (kind === 'meteor') { const gr = g.createLinearGradient(0, 32, 64, 32); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = gr; g.fillRect(0, 28, 64, 8); }
    else { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, kind === 'firefly' ? 'rgba(230,255,140,1)' : 'rgba(255,255,255,1)'); gr.addColorStop(0.4, kind === 'firefly' ? 'rgba(200,255,100,.5)' : 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, [kind]);
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, blending: kind === 'firefly' || kind === 'meteor' ? THREE.AdditiveBlending : THREE.NormalBlending }), [tex, kind]);
  // 極光／海浪：幾條半透明色帶
  const ribTex = useMemo(() => {
    if (kind !== 'aurora' && kind !== 'wave') return null;
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    if (kind === 'aurora') { const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(120,255,200,0)'); gr.addColorStop(0.5, 'rgba(140,255,210,.8)'); gr.addColorStop(1, 'rgba(150,140,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); }
    else { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 7; g.beginPath(); for (let x = 0; x <= 256; x += 4) { const y = 64 + Math.sin(x / 256 * Math.PI * 6) * 12; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.strokeStyle = 'rgba(200,240,255,.5)'; g.lineWidth = 14; g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
  }, [kind]);
  useEffect(() => () => { tex.dispose(); geo.dispose(); mat.dispose(); ribTex?.dispose(); }, [tex, geo, mat, ribTex]);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, m = ref.current;
    if (m) for (let i = 0; i < N; i++) {
      const [a, b, c, d] = seeds[i]; let x, y, z = 0.004, sx = 0.03, sy = 0.03, rz = 0;
      if (kind === 'sakura') { const ph = (t * (0.05 + c * 0.05) + a) % 1; x = -W / 2 + ((b * W + ph * 0.3 + Math.sin(t * 0.8 + d * 9) * 0.05) % W + W) % W; y = H - ph * H; sx = 0.045; sy = 0.028; rz = t * (0.6 + c) + d * 6; }
      else if (kind === 'snow') { const ph = (t * (0.03 + c * 0.04) + a) % 1; x = -W / 2 + b * W + Math.sin(t * 0.5 + d * 9) * 0.03; y = H - ph * H; sx = sy = 0.012 + c * 0.014; }
      else if (kind === 'firefly') { x = -W / 2 + b * W + Math.sin(t * 0.4 + a * 20) * 0.1; y = 0.3 + c * (H - 0.4) + Math.cos(t * 0.5 + d * 20) * 0.06; sx = sy = (0.04 + d * 0.03) * (0.6 + 0.4 * Math.sin(t * 2 + a * 30)); }
      else { const ph = ((t * 0.28 + a * 3 + i * 0.9) % 3.2) / 1.1; if (ph > 1) { x = y = -9; } else { x = -W / 2 + W * (0.25 + b * 0.8) - ph * 0.7; y = H * (0.65 + c * 0.3) - ph * 0.35; } sx = 0.26; sy = 0.02; rz = Math.atan2(0.35, -0.7) + Math.PI; }
      o.position.set(x, y, z); o.scale.set(sx, sy, 1); o.rotation.set(0, 0, rz); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    }
    if (m) m.instanceMatrix.needsUpdate = true;
    const r = ribRef.current;
    if (r) r.children.forEach((c, i) => { if (kind === 'aurora') { c.position.x = Math.sin(t * 0.25 + i * 2) * 0.12; c.scale.y = 0.45 + Math.sin(t * 0.4 + i * 1.7) * 0.08; c.material.opacity = 0.35 + Math.sin(t * 0.6 + i) * 0.12; } else { c.position.y = 0.3 + i * 0.07 + Math.sin(t * 1.1 + i * 1.3) * 0.015; c.position.x = Math.sin(t * 0.5 + i) * 0.05; c.material.opacity = 0.6 - i * 0.12; } });
  });
  if (kind === 'aurora' || kind === 'wave') return (
    <group ref={ribRef} position={[0, 0, 0.004]}>
      {[0, 1, 2].map((i) => <mesh key={i} position={kind === 'aurora' ? [0, H * (0.6 - i * 0.05), 0] : [0, 0.3 + i * 0.07, 0]} renderOrder={1}><planeGeometry args={kind === 'aurora' ? [W * 1.2, H * 0.55] : [W * 1.1, 0.12]} /><meshBasicMaterial map={ribTex} transparent depthWrite={false} toneMapped={false} blending={kind === 'aurora' ? THREE.AdditiveBlending : THREE.NormalBlending} /></mesh>)}
    </group>
  );
  return <instancedMesh key={kind} ref={ref} args={[geo, mat, N]} frustumCulled={false} raycast={() => null} renderOrder={1} />;
}

// ---- R65：特別心意 3D 禮物（模型見 GiftModels.js）：擺位、動畫、發光貼圖、彈出動畫 ----
const GEO = { cx: 0, cy: PHOTO.cy * FKD + FYD, hx: (FRAME.w * FKD) / 2, hy: (FRAME.h * FKD) / 2 };
const propModel = (key) => ({ parts: (PROPS[key] || []).map(([sh, c, s, o, x]) => [sh, c, s.map((v) => v * ITEM), o.map((v) => v * ITEM), x]) });
/** 分類：底座前排小件／圍繞相框／吊喺頂部；最新嘅付費禮物優先，音樂盒等主人配置唔再搶走禮物位 */
function layoutSpecials(groups, cfg) {
  const items = [], seen = new Set();
  for (const g of groups) { if (g.free || !hasModel(g.id)) continue; for (const key of EXPAND[g.id] || [g.id]) { if (seen.has(key)) continue; seen.add(key); items.push({ key, id: g.id, names: g.names, n: g.n, cls: classOf(key) }); } }
  const paidSmall = items.filter((i) => i.cls === 'small'), around = items.filter((i) => i.cls === 'around'), hang = items.filter((i) => i.cls === 'hang');
  const fixed = [cfg.track && 'musicbox', cfg.album && 'album', cfg.story && 'story', cfg.longCandle && 'candle'].filter((k) => k && !seen.has(k)).map((key) => ({ key, id: key, names: [], n: 1, cls: 'small', fixed: true }));
  const room = Math.max(4, SMALL_CAP - fixed.length), small = [...paidSmall.slice(0, room), ...fixed].slice(0, SMALL_CAP);
  const cnt = (a) => a.reduce((n, x) => n + x.n, 0);
  return { small, around, hang: hang.slice(0, 2), overflow: cnt(paidSmall.slice(room)) + cnt(hang.slice(2)) };
}
function layoutBuilt(lay, G) {
  const out = [], slots = smallSlots(lay.small.length), H_ = H;
  lay.small.forEach((it, i) => { const s = slots[i], m = MODELS[it.key] ? MODELS[it.key]() : propModel(it.key); out.push({ ...it, m, pos: [s.x, BASE, s.z], k: s.k * (it.fixed ? 0.8 : 1), fp: [s.x, BASE + 0.22 * s.k, s.z], fz: 2.1 }); });
  lay.hang.forEach((it, i) => { const m = MODELS[it.key](), x = [-0.46, 0.46][i], kk = 1.5, y = H_ - 0.03 - m.hang * kk; out.push({ ...it, m, pos: [x, y, 0.2], k: kk, fp: [x, H_ - 0.3, 0.2], fz: 2.0 }); });
  const wreath = lay.around.some((a) => a.key === 'wreath'), sh = [0, -G.cy, 0];
  lay.around.forEach((it) => {
    if (it.key === 'angel') out.push({ ...it, m: { parts: AROUND.angel(G), glow: [-1, 1].map((sd) => ({ p: [sd * 0.52, G.cy - 0.02, 0.03], s: 0.95, c: 'warm', o: 0.34, flick: 0.4 })) }, pos: [0, G.cy, 0], shift: sh, k: 1, fp: [0, G.cy, 0.05], fz: 1.3 });
    else if (it.key === 'halo') out.push({ ...it, m: { parts: AROUND.halo(), anim: 'ring', glow: [{ p: [0, 0, 0], s: 0.55, c: 'warm', o: 0.4, flick: 0.5 }] }, pos: [0, G.cy + G.hy - 0.005, 0.09], tilt: [-1.25, 0, 0], k: 1, fp: [0, G.cy + G.hy + 0.03, 0.09], fz: 1.9 });
    else if (it.key === 'wreath') out.push({ ...it, m: { parts: AROUND.wreath(G) }, pos: [0, G.cy, 0], shift: sh, k: 1, fp: [0, G.cy, 0.1], fz: 1.25 });
    else if (it.key === 'starlights') { const r = AROUND.starlights(G, wreath ? 0.11 : 0); out.push({ ...it, m: { parts: r.parts, twink: r.pts }, pos: [0, G.cy, 0], shift: sh, k: 1, fp: [0, G.cy, 0.12], fz: 1.25 }); }
  });
  return out;
}
const GLOWC = { warm: ['rgba(255,226,150,1)', 'rgba(255,200,100,0)'], white: ['rgba(255,255,255,1)', 'rgba(220,235,255,0)'], flame: ['rgba(255,214,120,1)', 'rgba(255,150,50,0)'] };
const easeBack = (u) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
function decalTex(key) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  if (key === 'mooncake') {   // 月餅花紋：外圈波浪＋八瓣花＋中間「月」
    g.translate(128, 128); g.strokeStyle = '#6a3a14'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.arc(0, 0, 118, 0, 7); g.stroke(); g.lineWidth = 5;
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * 100, Math.sin(a) * 100); g.lineTo(Math.cos(a) * 112, Math.sin(a) * 112); g.stroke(); }
    for (let i = 0; i < 8; i++) { g.save(); g.rotate((i / 8) * Math.PI * 2); g.beginPath(); g.ellipse(0, -62, 20, 38, 0, 0, 7); g.stroke(); g.restore(); }
    g.beginPath(); g.arc(0, 0, 30, 0, 7); g.stroke(); g.fillStyle = '#6a3a14'; g.font = `700 44px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('月', 0, 3);
  } else if (key === 'fai') {   // 揮春：紅紙金字
    g.translate(128, 128); g.rotate(Math.PI / 4); g.fillStyle = '#d0242c'; g.fillRect(-90, -90, 180, 180); g.rotate(-Math.PI / 4);
    g.strokeStyle = '#f0c25a'; g.lineWidth = 6; g.save(); g.rotate(Math.PI / 4); g.strokeRect(-80, -80, 160, 160); g.restore();
    g.fillStyle = '#f6cf6a'; g.font = `700 110px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('福', 0, 6);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function Twinkle({ pts }) {
  const n = pts.length, ref = useRef(), tex = useMemo(() => glowTex('rgba(255,236,170,1)', 'rgba(255,200,100,0)'), []);
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1), []), o = useMemo(() => new THREE.Object3D(), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.9 }), [tex]);
  useFrame(({ clock }) => { const m = ref.current; if (!m) return; const t = clock.elapsedTime; pts.forEach(([x, y, z], i) => { const s = 0.06 + 0.07 * Math.max(0, Math.sin(t * 1.6 + i * 2.1)); o.position.set(x, y, z); o.scale.set(s, s, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; });
  useEffect(() => () => { tex.dispose(); geo.dispose(); mat.dispose(); }, [tex, geo, mat]);
  return n ? <instancedMesh key={n} ref={ref} args={[geo, mat, n]} frustumCulled={false} raycast={() => null} renderOrder={5} /> : null;
}
function GiftModel({ b, fresh }) {
  const m = b.m, pv = m.pivot || [0, 0, 0], sh = b.shift || [0, 0, 0], outer = useRef(), inner = useRef(), gm = useRef([]);
  const at = (p) => [p[0] + sh[0] - pv[0], p[1] + sh[1] - pv[1], p[2] + sh[2] - pv[2]];
  const list = useMemo(() => m.parts.map(([shape, color, sz, off, o]) => ({ shape, kind: kindOf(o), c: color, p: at(off), s: sz, r: o?.r })), [m]);   // eslint-disable-line
  const gtex = useMemo(() => { const t = {}; for (const g of m.glow || []) if (!t[g.c]) t[g.c] = glowTex(...GLOWC[g.c]); return t; }, [m]);
  const decs = useMemo(() => (m.decals || []).map((d) => ({ ...d, tex: decalTex(d.key) })), [m]);
  const tw = useMemo(() => (m.twink || []).map((p) => at(p)), [m]);   // eslint-disable-line
  useEffect(() => () => { Object.values(gtex).forEach((t) => t.dispose()); decs.forEach((d) => d.tex.dispose()); }, [gtex, decs]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, g = outer.current, i = inner.current; if (!g || !i) return;
    let s = 1, up = 0; if (fresh) { const u = Math.min(1, (performance.now() - fresh.t0) / 750); if (u < 1) { s = Math.max(0.001, easeBack(u)); up = Math.sin(u * Math.PI) * 0.05; } }
    g.scale.setScalar(b.k * s); g.position.set(b.pos[0], b.pos[1] + up, b.pos[2]);
    if (b.tilt) g.rotation.set(...b.tilt);
    if (m.anim === 'sway') { i.rotation.z = Math.sin(t * 1.1) * 0.07; i.rotation.x = Math.sin(t * 0.8 + 1) * 0.04; }
    else if (m.anim === 'spin') i.rotation.y = t * 0.55;
    else if (m.anim === 'ring') i.rotation.z = t * 0.45;
    else if (m.anim === 'dangle') { i.rotation.z = Math.sin(t * 0.9) * 0.08; i.rotation.y = Math.sin(t * 0.5) * 0.45; }
    (m.glow || []).forEach((gl, j) => { const mm = gm.current[j]; if (mm) mm.opacity = gl.o * (1 + (gl.flick || 0) * (Math.sin(t * 6.1 + j) * 0.18 + Math.sin(t * 2.7) * 0.12)); });
  });
  return (
    <group ref={outer} position={b.pos} scale={b.k}>
      <group ref={inner} position={pv}>
        <InstGroups list={list} />
        {(m.glow || []).map((gl, j) => (<sprite key={j} position={at(gl.p)} scale={[gl.s, gl.s, 1]} renderOrder={4}><spriteMaterial ref={(x) => { gm.current[j] = x; }} map={gtex[gl.c]} transparent opacity={gl.o} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>))}
        {decs.map((d, j) => (<mesh key={j} position={at(d.pos)} rotation={d.rot} renderOrder={3} raycast={() => null}><planeGeometry args={[d.size, d.size]} /><meshBasicMaterial map={d.tex} transparent toneMapped={false} depthWrite={false} /></mesh>))}
        {tw.length > 0 && <Twinkle pts={tw} />}
      </group>
    </group>
  );
}
function GiftModels({ built, fresh }) { return built.map((b) => <GiftModel key={b.key} b={b} fresh={fresh && fresh.gift === b.id ? fresh : null} />); }

export function DetailKiosk({ slot, pet, gifts, species, preview = false }) {
  const P = PLACEMENTS[slot % PER_FLOOR], t0 = useRef(null), root = useRef();
  const rows = useMemo(() => (gifts || []).filter((g) => g.slot === slot), [gifts, slot]);
  const cfg = useMemo(() => ownerCfg(rows), [rows]);
  const sp = species || pet?.species;
  const groups = useMemo(() => groupGifts(rows), [rows]);
  const [fresh, setFresh] = useState(null), pend = useRef(null), innerRef = useRef(), live = useRef({});   // R65：新禮物（送出／試用／付款成功）：鏡頭對準＋閃光＋彈出
  const flowerN = useMemo(() => { const c = {}; let n = 0; for (const r of rows) if (String(r.gift).startsWith('fl_')) { c[r.gift] = (c[r.gift] || 0) + 1; n++; } return { c, n }; }, [rows]);
  const candleN = candleCount(rows), candleT = tierOf(candleN);          // 只顯示一支蠟燭＋總數標籤
  const freeG = groups.filter((g) => g.free), freeShown = freeG.slice(0, FREE_CAP);
  const lay = useMemo(() => layoutSpecials(groups, cfg), [groups, cfg]);   // R65：特別心意逐件 3D 模型＋擺位（底座前排／圍繞相框／吊喺頂部）
  const overflow = freeG.slice(FREE_CAP).reduce((n, g) => n + g.n, 0) + lay.overflow;

  // ---- 貼圖（退出時釋放）----
  // 相片輪播：最多 5 張，每 6 秒淡入淡出（零件 A 係目前、B 係下一張）
  const [urls, setUrls] = useState(() => (pet?.photo_url ? [pet.photo_url] : []));
  useEffect(() => {
    const own = () => (!preview && zvPhotos.slot === slot && zvPhotos.urls.length ? zvPhotos.urls.slice(0, 5) : pet?.photo_url ? [pet.photo_url] : []);
    setUrls(own()); const f = () => setUrls(own());
    shrineBus.addEventListener('photos', f); return () => shrineBus.removeEventListener('photos', f);
  }, [slot, pet?.photo_url, preview]);   // eslint-disable-line
  const [texs, setTexs] = useState([]);
  useEffect(() => {
    let x = false; const made = [];
    const build = (img) => { const c = document.createElement('canvas'); c.width = 512; c.height = 683; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; if (img) { const k = Math.max(512 / img.width, 683 / img.height), w = img.width * k, h = img.height * k; g.drawImage(img, (512 - w) / 2, (683 - h) / 2, w, h); } else { drawPaw(g, 512, 683); } const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; made.push(tx); return tx; };
    Promise.all((urls.length ? urls : [null]).map((u) => loadImage(u).then(build))).then((a) => { if (!x) setTexs(a); });
    return () => { x = true; made.forEach((t) => t.dispose()); };
  }, [urls.join('|')]);   // eslint-disable-line
  const photo = texs[0] || null;
  const pt = useRef(null), pA = useRef(), pB = useRef(), car = useRef({ i: 0, t: 0, fade: -1 });
  useFrame((_, dt) => {
    const c = car.current, a = pA.current, b = pB.current; if (!a || !b) return;
    if (texs.length < 2) { c.i = 0; c.t = 0; c.fade = -1; if (a.map !== texs[0]) { a.map = texs[0] || null; a.needsUpdate = true; } b.opacity = 0; return; }
    if (c.i >= texs.length) c.i = 0;
    if (c.fade < 0) { if (a.map !== texs[c.i]) { a.map = texs[c.i]; a.needsUpdate = true; } b.opacity = 0; c.t += dt; if (c.t >= 6) { c.t = 0; c.fade = 0; const n = (c.i + 1) % texs.length; b.map = texs[n]; b.needsUpdate = true; } }
    else { c.fade += dt / 0.9; b.opacity = Math.min(1, c.fade); if (c.fade >= 1) { c.i = (c.i + 1) % texs.length; a.map = texs[c.i]; a.needsUpdate = true; b.opacity = 0; c.fade = -1; } }
  });
  const range = fmtRange(pet?.born, pet?.passed) || (pet?.born || pet?.passed ? '' : '');
  const plate = useMemo(() => textTex(1024, 230, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#d9b66a'); gr.addColorStop(0.5, '#f1d791'); gr.addColorStop(1, '#c9a050'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a5a22'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#3a2410'; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 92; g.font = `700 ${fs}px ${FONT}`; while (g.measureText(pet?.name || '').width > w - 100 && fs > 40) { fs -= 4; g.font = `700 ${fs}px ${FONT}`; } g.fillText(pet?.name || '', w / 2, range ? 92 : 115); if (range) { g.font = `500 44px ${FONT}`; g.fillText(range, w / 2, 172); } }), [pet?.name, range]);
  useEffect(() => () => plate.dispose(), [plate]);

  const built = useMemo(() => layoutBuilt(lay, GEO), [lay]);
  const slotsXY = useMemo(() => { const a = []; for (let k = 0; k < 3; k++) for (const sh of [0, 1]) for (const sd of [-1, 1]) a.push([sd * SHELF_X + (k - 1) * 0.13 * sd, SHELF_Y[sh] + 0.006 + 0.08]); return a; }, []);
  // ---- 零件清單（相框裝飾 + 付費 3D 禮物）----
  const inst = useMemo(() => {
    const out = [], FK = FKD, FY = FYD, FZ = 0.03;
    // 免費小禮物：低多邊形 3D，企喺層架上
    freeShown.forEach((g, i) => { if (fresh && fresh.gift === g.id) return; const [sx, sy] = slotsXY[i], by = sy - 0.076; for (const [shape, color, sz, off, o] of FREE_PARTS[g.id] || []) out.push({ shape, kind: kindOf(o), c: color, p: [sx + off[0] * FS, by + off[1] * FS, 0.12 + off[2] * FS], s: [sz[0] * FS, sz[1] * FS, sz[2] * FS], r: o?.r }); });
    // 星星燈串：一粒粒小燈泡沿相框邊

    for (const [shape, color, sz, off, o] of frameParts(cfg.frame || '')) out.push({ shape, kind: o?.a ? 'a' : o?.g ? 'g' : 'm', c: color, p: [off[0] * FK, off[1] * FK + FY, off[2] * FK + FZ], s: [sz[0] * FK, sz[1] * FK, sz[2] * FK], r: o?.r });

    // 裝飾（買嘅先會出現）：燈串／邊框圍住相框，吊飾掛喺頂部
    if (cfg.decos.length) for (const [shape, color, sz, off, o] of decoParts(cfg.decos, { cx: 0, cy: PHOTO.cy * FKD + FY, hx: FRAME.w * FKD / 2 + 0.015, hy: FRAME.h * FKD / 2 + 0.015, top: H - 0.03, hw: W / 2 - 0.06, z: 0.125, k: 1 })) out.push({ shape, kind: o?.a ? 'a' : o?.g ? 'g' : 'm', c: color, p: off, s: sz, r: o?.r });
    // 花束（左前方）：按獻花數目分四級，花款按比例
    if (flowerN.n > 0) {
      const n = flowerN.n, lv = tierOf(n), heads = [5, 11, 20, 34][lv], Rr = [0.05, 0.07, 0.1, 0.125][lv], k = [1, 1.2, 1.45, 1.6][lv], bx = BX, bz = 0.42, by = 0.254;
      const order = []; for (const [id] of FLOWER_LIST) for (let q = 0; q < (flowerN.c[id] || 0); q++) order.push(id);
      const types = []; for (let i = 0; i < heads; i++) types.push(order[Math.min(order.length - 1, Math.floor((i + 0.5) * order.length / heads))]);
      for (let i = 0; i < heads; i++) types[i] = order[Math.min(order.length - 1, Math.floor(((i * 3) % heads + 0.5) * order.length / heads))];
      const yc = by + 0.16 * k;
      out.push({ shape: 'k', kind: 'm', c: '#c9a46a', p: [bx, by + 0.075 * k, bz], s: [0.12 * k, 0.15 * k, 0.12 * k], r: [Math.PI, 0, 0] });
      out.push({ shape: 'o', kind: 'm', c: '#f0a0b8', p: [bx, by + 0.12 * k, bz], s: [0.1 * k, 0.1 * k, 0.1 * k], r: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < heads * 1.3; i++) { const a = i * 2.399, rr = Rr * Math.sqrt((i + 0.5) / (heads * 1.3)) * 1.25; out.push({ shape: 's', kind: 'm', c: ['#4f8f4a', '#6aa85a'][i % 2], p: [bx + Math.cos(a) * rr * 1.15, yc - 0.015 * k, bz + Math.sin(a) * rr * 0.7], s: [0.05 * k, 0.018 * k, 0.04 * k], r: [0, -a, 0.3] }); }
      types.forEach((id, i) => { const a = i * 2.399, rr = Rr * Math.sqrt((i + 0.5) / heads), y = yc + Math.sqrt(Math.max(0, Rr * Rr - rr * rr)) * 0.75, x = bx + Math.cos(a) * rr, z = bz + Math.sin(a) * rr * 0.75, sz = 0.034 * k;
        if (id === 'fl_daisy') { out.push({ shape: 's', kind: 'm', c: '#ffffff', p: [x, y, z], s: [sz * 1.3, sz * 0.7, sz * 1.3] }); out.push({ shape: 's', kind: 'g', c: '#ffcf3a', p: [x, y + sz * 0.3, z + 0.002], s: [sz * 0.55, sz * 0.4, sz * 0.55] }); }
        else if (id === 'fl_carn') { out.push({ shape: 's', kind: 'm', c: '#f7a8c4', p: [x, y, z], s: [sz * 1.2, sz * 1.0, sz * 1.2] }); out.push({ shape: 's', kind: 'm', c: '#ffd0e0', p: [x, y + sz * 0.25, z], s: [sz * 0.8, sz * 0.6, sz * 0.8] }); }
        else if (id === 'fl_rose') { out.push({ shape: 's', kind: 'm', c: '#fffaf0', p: [x, y, z], s: [sz * 1.15, sz * 1.0, sz * 1.15] }); out.push({ shape: 's', kind: 'm', c: '#f1e6d2', p: [x, y + sz * 0.2, z], s: [sz * 0.7, sz * 0.7, sz * 0.7] }); }
        else { out.push({ shape: 's', kind: 'm', c: '#fdfdf6', p: [x, y, z], s: [sz * 1.3, sz * 0.9, sz * 1.3] }); out.push({ shape: 's', kind: 'm', c: '#ecebd8', p: [x, y + sz * 0.3, z], s: [sz * 0.8, sz * 0.5, sz * 0.8] }); } });
    }
    // 蠟燭：只放一支（按總數分四級大細），燭光用發光貼圖（唔用真光源），數字用標籤顯示
    if (candleN > 0) { const h = CANDLE_H[candleT], r = CANDLE_R[candleT]; out.push({ shape: 'c', kind: 'm', c: '#f6ead2', p: [CX, BASE + h / 2, 0.5], s: [r * 2, h, r * 2] }); out.push({ shape: 'c', kind: 'm', c: '#d9c9a8', p: [CX, BASE + 0.008, 0.5], s: [r * 3, 0.016, r * 3] }); out.push({ shape: 's', kind: 'g', c: '#ffcf5a', p: [CX, BASE + h + 0.012, 0.5], s: [r * 0.8, r * 1.5, r * 0.8] }); }
    return out;
  }, [cfg.frame, sp, cfg.decos.join(), flowerN.n, JSON.stringify(flowerN.c), candleN, freeShown.map((g) => g.id).join(), fresh && fresh.gift]);   // eslint-disable-line

  const sparkPts = useMemo(() => built.filter((b) => b.cls === 'small' || b.cls === 'hang').map((b) => [b.pos[0], b.cls === 'hang' ? b.pos[1] : BASE + 0.12, b.pos[2]]), [built]);
  const freshPts = useMemo(() => { if (!fresh) return []; const b = built.find((x) => x.id === fresh.gift); if (b) return [b.fp]; const i = freeShown.findIndex((g) => g.id === fresh.gift); return i >= 0 ? [[slotsXY[i][0], slotsXY[i][1] - 0.02, 0.14]] : []; }, [fresh, built]);   // eslint-disable-line
  const freshFree = useMemo(() => { if (!fresh) return null; const i = freeShown.findIndex((g) => g.id === fresh.gift); if (i < 0) return null; const [sx, sy] = slotsXY[i]; return { key: 'ff', id: fresh.gift, names: [], n: 1, cls: 'small', k: 1, pos: [sx, sy - 0.076, 0.12], m: { parts: (FREE_PARTS[fresh.gift] || []).map(([sh, c, sz, off, o]) => [sh, c, sz.map((v) => v * FS), off.map((v) => v * FS), o]) } }; }, [fresh, freeShown, slotsXY]);
  live.current = { groups, built, freeShown, slotsXY };
  useEffect(() => {
    if (preview) return; let dead = false, tm = null;
    const go = () => {
      const p = pend.current; if (!p) return; const L = live.current;
      if (!L.groups.some((g) => g.id === p.gift)) { if (performance.now() - p.t > 25000) pend.current = null; return; }   // 新禮物資料未到：等下一輪（最多 25 秒）
      pend.current = null; setFresh({ gift: p.gift, t0: performance.now() });
      let fp = null, fz = 2; const b = L.built.find((x) => x.id === p.gift);
      if (b) { fp = b.fp; fz = b.fz; } else { const i = L.freeShown.findIndex((g) => g.id === p.gift); if (i >= 0) { fp = [L.slotsXY[i][0], L.slotsXY[i][1], 0.14]; fz = 2.2; } }
      if (fp && innerRef.current) { innerRef.current.updateWorldMatrix(true, false); emitShrine('camfocus', { wp: innerRef.current.localToWorld(new THREE.Vector3(fp[0], fp[1], fp[2])), z: fz }); }
      clearTimeout(tm); tm = setTimeout(() => !dead && setFresh(null), 3400);
    };
    const on = (e) => { if (e.detail?.slot !== slot) return; takeNewGift(slot); pend.current = { gift: e.detail.gift, t: performance.now() }; go(); };
    const early = takeNewGift(slot); if (early) pend.current = { gift: early.gift, t: performance.now() };   // 付款完成跳返嚟：事件早過 3D 掛載
    shrineBus.addEventListener('newgift', on); const iv = setInterval(go, 400);
    return () => { dead = true; clearTimeout(tm); clearInterval(iv); shrineBus.removeEventListener('newgift', on); };
  }, [slot, preview]);   // eslint-disable-line
  const shadowPts = useMemo(() => [...freeShown.map((g, i) => [slotsXY[i][0], slotsXY[i][1] - 0.076, 0.12, 0.05]), ...built.filter((b) => b.cls === 'small').map((b) => [b.pos[0], BASE, b.pos[2], 0.085 * b.k]), ...(candleN ? [[CX, BASE, 0.5, 0.04 + 0.012 * candleT]] : [])], [freeShown.map((g) => g.id).join(), built, candleN, candleT]);   // eslint-disable-line
  // ---- 標籤（×N、送禮人名、+X）----
  const labels = useMemo(() => {
    const L = [], mk = (w, h, draw) => textTex(w, h, draw);
    freeShown.forEach((g, i) => { if (g.n > 1) L.push({ k: 'f' + g.id, tex: mk(128, 72, (c) => { c.fillStyle = '#e8741a'; c.beginPath(); c.roundRect ? c.roundRect(4, 4, 120, 64, 30) : c.rect(4, 4, 120, 64); c.fill(); c.fillStyle = '#fff'; c.font = `700 40px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('×' + g.n, 64, 38); }), w: 0.085, h: 0.048, pos: [slotsXY[i][0] + 0.075, slotsXY[i][1] + 0.07, 0.15] }); });
    const nameTex = (names) => mk(512, 96, (c) => { c.fillStyle = 'rgba(30,18,8,.6)'; c.beginPath(); c.roundRect ? c.roundRect(6, 14, 500, 68, 30) : c.rect(6, 14, 500, 68); c.fill(); c.fillStyle = '#ffe9b8'; c.font = `600 40px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; let tx = '♡ ' + names.join('、'); while (c.measureText(tx).width > 470 && tx.length > 3) tx = tx.slice(0, -2) + '…'; c.fillText(tx, 256, 50); });
    const cntTex = (n) => mk(128, 72, (c) => { c.fillStyle = '#e8741a'; c.beginPath(); c.roundRect ? c.roundRect(4, 4, 120, 64, 30) : c.rect(4, 4, 120, 64); c.fill(); c.fillStyle = '#fff'; c.font = `700 40px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('×' + n, 64, 38); });
    let ai = 0; const CHIP = [-0.36, -0.12, 0.12, 0.36];
    built.forEach((b) => {
      if (b.cls === 'small' || b.cls === 'hang') {
        const w = b.cls === 'hang' ? 0.34 : Math.min(0.42, 0.2 + 0.22 * b.k);
        if (b.names.length) L.push({ k: 'n' + b.key, tex: nameTex(b.names), w, h: w * 0.19, pos: [b.pos[0], BASE + 0.012, b.cls === 'hang' ? 0.5 : b.pos[2] + 0.13 * b.k + 0.05], rot: [-0.8, 0, 0] });
        if (b.n > 1) L.push({ k: 'c' + b.key, tex: cntTex(b.n), w: 0.12 * Math.max(0.8, b.k), h: 0.067 * Math.max(0.8, b.k), pos: [b.pos[0] + 0.1 * b.k, BASE + 0.3 * b.k, b.pos[2] + 0.1] });
      } else {
        const x = CHIP[Math.min(ai++, 3)];
        if (b.names.length) L.push({ k: 'n' + b.key, tex: nameTex(b.names), w: 0.28, h: 0.053, pos: [x, BASE + 0.02, 0.46], rot: [-0.8, 0, 0] });
      }
    });
    if (overflow > 0) L.push({ k: 'more', tex: mk(160, 80, (c) => { c.fillStyle = '#ffcf6a'; c.beginPath(); c.roundRect ? c.roundRect(4, 4, 152, 72, 36) : c.rect(4, 4, 152, 72); c.fill(); c.fillStyle = '#2a1608'; c.font = `700 44px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('+' + overflow, 80, 42); }), w: 0.16, h: 0.08, pos: [0.62, 1.1, 0.14], click: true });
    return L;
  }, [freeShown.map((g) => g.id + g.n).join(), built.map((b) => b.key + b.n + b.names.join() + b.k.toFixed(2)).join(), overflow, flowerN.n]);   // eslint-disable-line
  useEffect(() => () => labels.forEach((l) => l.tex.dispose()), [labels]);

  // ---- 背景、燈光、門 ----
  const bgTex = useMemo(() => { if (!cfg.bg) return null; try { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * H / W); drawBg(c.getContext('2d'), c.width, c.height, cfg.bg); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; } catch (e) { console.error('[shrine] 背景貼圖失敗，改用預設牆身', e?.message); return null; } }, [cfg.bg]);   // R64：貼圖失敗唔好令成個靈位爛，退回預設牆
  useEffect(() => () => bgTex?.dispose(), [bgTex]);
  const wallMat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uL: { value: BG_CODE[cfg.bg || ''] || 0 } }, vertexShader: PANEL_VS_ONE, fragmentShader: PANEL_FS }), [cfg.bg]);
  useEffect(() => () => wallMat.dispose(), [wallMat]);
  const dl = useRef(), dr = useRef();
  const dimEl = useRef(null), vv = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock, camera, gl }) => {
    wallMat.uniforms.uTime.value = clock.elapsedTime;
    if (!preview && root.current) {   // 量度靈位喺螢幕嘅範圍，.zv-dim 用四條普通色塊圍住（唔再用 mask／backdrop-filter，Safari 會畫錯）
      if (!dimEl.current || !dimEl.current.isConnected) dimEl.current = document.querySelector('.zv-dim');
      const el = dimEl.current;
      if (el) {
        const cr = gl.domElement.getBoundingClientRect();          // 用 canvas 實際位置／大小，唔靠可能過期嘅 size
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const cx of [-1, 1]) for (const cy of [0, 1]) { vv.set(cx * (W / 2 + 0.12), cy ? H + 0.11 : -0.01, SHR.ZB + D).applyMatrix4(root.current.matrixWorld).project(camera); const px = cr.left + (vv.x + 1) / 2 * cr.width, py = cr.top + (1 - vv.y) / 2 * cr.height; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
        paintDim(el, x0, y0, x1, y1);
      }
    }
    if (t0.current == null) t0.current = clock.elapsedTime;
    const t = Math.max(0, Math.min(1, (clock.elapsedTime - t0.current - 0.35) / 1.3)), e = 1 - Math.pow(1 - t, 3), a = preview ? 2.85 : e * 2.85;
    if (dl.current) dl.current.rotation.y = -a; if (dr.current) dr.current.rotation.y = a;
  });
  const wood = <meshStandardMaterial color="#4a2e18" roughness={0.55} metalness={0.05} />;
  const brass = <meshStandardMaterial color="#c8a05a" metalness={0.9} roughness={0.3} />;
  const FY = FYD, FZ = 0.03;
  const door = (ref, sd) => (
    <group ref={ref} position={[sd * (W / 2), 0, D + 0.02]}>
      <mesh position={[-sd * W / 4, H / 2, 0]} renderOrder={6}><planeGeometry args={[W / 2 - 0.06, H - 0.06]} /><meshPhysicalMaterial color="#dceaff" transparent opacity={0.13} roughness={0.05} metalness={0} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      <mesh position={[-sd * W / 4, 0.03, 0]}><boxGeometry args={[W / 2, 0.06, 0.04]} />{wood}</mesh>
      <mesh position={[-sd * W / 4, H - 0.03, 0]}><boxGeometry args={[W / 2, 0.06, 0.04]} />{wood}</mesh>
      <mesh position={[-sd * 0.02, H / 2, 0]}><boxGeometry args={[0.04, H, 0.04]} />{wood}</mesh>
      <mesh position={[-sd * (W / 2 - 0.02), H / 2, 0]}><boxGeometry args={[0.04, H, 0.04]} />{wood}</mesh>
      <mesh position={[-sd * (W / 2 - 0.1), H / 2, 0.03]}><sphereGeometry args={[0.025, 10, 8]} />{brass}</mesh>
    </group>
  );
  return (
    <group ref={root} position={preview ? [0, 0, 0] : [P.x, P.y - (H - CASE.h) / 2, P.z]} rotation-y={preview ? 0 : P.rotY}>
      <group ref={innerRef} position={[0, 0, preview ? 0 : SHR.ZB]}>
        <pointLight position={[0, 0.9, 0.9]} intensity={1.6} distance={3.5} color="#ffe2b0" />
        <mesh position={[0, H / 2, 0]}><planeGeometry args={[W, H]} />{bgTex ? <meshBasicMaterial key={cfg.bg} map={bgTex} toneMapped={false} /> : <primitive object={wallMat} attach="material" />}</mesh>
        {cfg.bg?.startsWith('bg_d_') && <DynBg id={cfg.bg} />}
        <CandleGlow n={candleN} tier={candleT} />
        <GiftModels built={freshFree ? [...built, freshFree] : built} fresh={fresh} />
        {fresh && freshPts.length > 0 && <Sparkles pts={freshPts} />}
        <Sparkles pts={sparkPts} />
        <Shadows pts={shadowPts} />
        {/* 木櫃外框 */}
        <mesh position={[0, H + 0.05, D / 2]}><boxGeometry args={[W + 0.24, 0.1, D + 0.04]} />{wood}</mesh>
        <mesh position={[0, -0.0, D / 2]}><boxGeometry args={[W + 0.24, 0.04, D + 0.04]} />{wood}</mesh>
        {[-1, 1].map((sd) => <mesh key={sd} position={[sd * (W / 2 + 0.06), H / 2, D / 2]}><boxGeometry args={[0.12, H + 0.1, D + 0.04]} />{wood}</mesh>)}
        <mesh position={[0, H + 0.105, D / 2]}><boxGeometry args={[W + 0.26, 0.012, D + 0.06]} />{brass}</mesh>
        {/* 底座 + 名牌 */}
        <mesh position={[0, 0.125, D / 2 - 0.03]}><boxGeometry args={[W - 0.02, 0.25, D - 0.04]} />{wood}</mesh>
        <mesh position={[0, 0.254, D / 2 - 0.03]}><boxGeometry args={[W - 0.02, 0.008, D - 0.04]} />{brass}</mesh>
        <Label tex={plate} w={0.9} h={0.2} pos={[0, 0.125, D - 0.048]} />
        {/* 兩邊木層架 */}
        {[-1, 1].flatMap((sd) => SHELF_Y.map((y) => <mesh key={sd + '_' + y} position={[sd * SHELF_X, y, 0.12]}><boxGeometry args={[0.4, 0.02, 0.24]} />{wood}</mesh>))}
        {/* 相框（主人揀嘅款式）*/}
        <group position={[0, FY, FZ]} scale={FKD}>
          <mesh position={[0, PHOTO.cy, 0.017]}><boxGeometry args={[FRAME.w, FRAME.h, 0.03]} /><meshStandardMaterial color={FRAME_BASE[cfg.frame || '']} roughness={0.45} metalness={0.15} /></mesh>
          <mesh position={[0, PHOTO.cy, 0.033]}><boxGeometry args={[FRAME.w - 0.022, FRAME.h - 0.022, 0.004]} /><meshStandardMaterial color="#fbf7ee" roughness={0.9} /></mesh>
          <mesh position={[0, PHOTO.cy, 0.0395]} onClick={(e) => { if (e.delta > 8) return; e.stopPropagation(); if (pt.current) { clearTimeout(pt.current); pt.current = null; return; } const i = car.current.fade >= 0 ? (car.current.i + 1) % Math.max(1, texs.length) : car.current.i; pt.current = setTimeout(() => { pt.current = null; emitShrine('photo', { i }); }, 300); }} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
            <planeGeometry args={[PHOTO.w, PHOTO.h]} /><meshBasicMaterial key={photo ? 'ph' : 'no'} ref={pA} map={photo || undefined} color={photo ? '#ffffff' : '#e9d9b8'} toneMapped={false} />
          </mesh>
          <mesh position={[0, PHOTO.cy, 0.0397]} raycast={() => null}>
            <planeGeometry args={[PHOTO.w, PHOTO.h]} /><meshBasicMaterial ref={pB} transparent opacity={0} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
        <InstGroups list={inst} />
        {labels.map((l) => <Label key={l.k} tex={l.tex} w={l.w} h={l.h} pos={l.pos} rot={l.rot} onClick={l.click ? (e) => { e.stopPropagation(); emitShrine('list'); } : undefined} />)}
        {/* 兩邊玻璃門（慢慢打開）*/}
        {!preview && <>{door(dl, -1)}{door(dr, 1)}</>}
      </group>
    </group>
  );
}

// ---- 付費禮物預覽：同一個 3D 放大靈位，即時放上嗰件禮物，鏡頭慢慢左右轉 ±10° ----
function PvRig({ view }) {
  const { camera, size } = useThree();
  useFrame(({ clock }) => {
    if (view) { camera.position.set(view.x, view.y, D * 0.5 + view.d); camera.lookAt(view.x, view.y, D * 0.5); return; }
    const fov = camera.fov * Math.PI / 180, th = Math.tan(fov / 2), asp = size.width / Math.max(1, size.height);
    const d = Math.max((W + 0.34) / (2 * th * asp), (H + 0.3) / (2 * th)), zc = D * 0.5, a = (10 * Math.PI / 180) * Math.sin(clock.elapsedTime * 0.7);
    camera.position.set(Math.sin(a) * d, H / 2 + 0.05, zc + Math.cos(a) * d); camera.lookAt(0, H / 2 + 0.03, zc);
  });
  return null;
}
export function ShrinePreview({ pet, slot, rows, species, add, view }) {
  const [rev, setRev] = useState(0), [ready, setReady] = useState(false), tries = useRef(0);
  const rebuild = useMemo(() => () => { if (tries.current >= 4) return; tries.current++; setReady(false); setRev((n) => n + 1); }, []);
  useEffect(() => { try { window.dispatchEvent(new CustomEvent('pm-gl-pause', { detail: true })); } catch {} return () => { try { window.dispatchEvent(new CustomEvent('pm-gl-pause', { detail: false })); } catch {} }; }, []);   // 預覽期間暫停主畫面渲染，減少 iPhone 同時兩個 WebGL 嘅壓力
  const gifts = useMemo(() => {
    let base = (rows || []).filter((r) => r.slot === slot);
    if (add?.gift) { if (String(add.gift).startsWith('bg_')) base = base.filter((r) => r.gift !== 'bgpick'); base = [...base, { id: 1e9, slot, gift: add.gift, by: add.by || '', wish: add.wish, at: Date.now(), exp: Date.now() + 864e7 }]; }
    return base;
  }, [rows, slot, add?.gift, add?.by, add?.wish]);   // eslint-disable-line
  return (
    <div className="pv3d">
      {!ready && <div className="pv-skel" aria-hidden="true"><i /></div>}
      <Canvas key={rev} onCreated={glRecover(rebuild)} dpr={[1, 1.5]} camera={{ fov: 34, near: 0.05, far: 30, position: [0, 0.7, 4] }} gl={{ antialias: true }}>
        <color attach="background" args={['#150d07']} />
        <ambientLight intensity={0.9} color="#ffeccc" /><hemisphereLight args={['#fff4e0', '#6a5238', 0.8]} /><directionalLight position={[1.5, 2.5, 3]} intensity={1.4} color="#fff0d0" />
        <ResizeSync /><FirstFrame onReady={() => setReady(true)} />
        <PvRig view={view} />
        <DetailKiosk preview slot={slot} pet={pet} gifts={gifts} species={species} />
      </Canvas>
    </div>
  );
}
