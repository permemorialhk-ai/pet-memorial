'use client';
// R50：戶外市集 4 個小攤檔（水彩畫像／羊毛氈公仔／3D 手辦／紀念相冊）
// 共用同一個基底模型（幾何體共用，只有顏色同道具不同），排成微彎小街，攤檔之間有小燈柱同小盆栽。
// 遠處只畫簡化外形（櫃檯＋頂篷），近處先有道具細節（LOD，沿用 R47 嘅 LodBuilding / Detail）。
// 燈泡夜晚用 glow 貼圖（sprite）發光，唔係真光源；日間熄咗。
import * as THREE from 'three';
import { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { STALLS, STALL_FIXTURES } from '../hall/layout';
import { labelTex, canvasTex, glowTex } from '../hall/textures';
import { LodBuilding, Detail } from './Lod';

const AW = 2.3, SC = 8;                    // 頂篷闊度、半圓邊數量
const TILT = 0.3;                          // 頂篷前傾
const night = (e) => (e ? Math.min(1, e.wNight + e.wDusk * 0.9 + e.gloom * 0.5) : 0);

// ── 共用幾何體（4 個攤檔一齊用）
let _G;
const G = () => _G || (_G = {
  counter: new RoundedBoxGeometry(2.0, 0.78, 0.9, 3, 0.1),
  top: new RoundedBoxGeometry(2.14, 0.07, 1.02, 2, 0.03),
  panel: new RoundedBoxGeometry(0.58, 0.6, 0.05, 2, 0.015),
  post: new THREE.CylinderGeometry(0.035, 0.04, 2.0, 8),
  awn: new THREE.BoxGeometry(AW, 0.05, 1.3),
  scal: new THREE.CircleGeometry(AW / SC / 2, 14, Math.PI, Math.PI),
  bulb: new THREE.SphereGeometry(0.05, 10, 8),
  sph: new THREE.SphereGeometry(1, 14, 10),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(1, 1, 10),
  plane: new THREE.PlaneGeometry(1, 1),
});
const std = (color, rough = 0.8) => new THREE.MeshStandardMaterial({ color, roughness: rough });

const awningTex = (c) => canvasTex(256, 64, (g, w, h) => {
  const n = SC; for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#fffaf0' : c; g.fillRect(i * (w / n), 0, w / n + 1, h); }
  g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(0, h - 5, w, 5);
}, { aniso: 4 });

// ── 道具貼圖（細小，≤256px）
const paintTex = () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#fff7ea'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d6efe0'; g.fillRect(8, 8, w - 16, h - 16);
  g.strokeStyle = '#6aa57b'; g.lineWidth = 5; g.beginPath(); g.moveTo(64, 112); g.quadraticCurveTo(58, 84, 64, 62); g.stroke();
  g.fillStyle = '#8fc7a0'; g.beginPath(); g.ellipse(50, 92, 12, 6, -0.6, 0, 7); g.fill(); g.beginPath(); g.ellipse(78, 86, 12, 6, 0.6, 0, 7); g.fill();
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.fillStyle = i % 2 ? '#f7a8c4' : '#f48fb1'; g.beginPath(); g.ellipse(64 + Math.cos(a) * 16, 50 + Math.sin(a) * 16, 12, 9, a, 0, 7); g.fill(); }
  g.fillStyle = '#ffd86b'; g.beginPath(); g.arc(64, 50, 8, 0, 7); g.fill();
}, { aniso: 2 });
const photoTex = (k) => canvasTex(96, 96, (g, w, h) => {
  g.fillStyle = k ? '#f6d9b8' : '#cfe6f6'; g.fillRect(0, 0, w, h);
  g.fillStyle = k ? '#9ccf9a' : '#a9d9a3'; g.fillRect(0, 62, w, 34);
  g.fillStyle = k ? '#c98a4b' : '#b07a4a'; g.beginPath(); g.ellipse(48, 58, 22, 16, 0, 0, 7); g.fill(); g.beginPath(); g.arc(48, 36, 15, 0, 7); g.fill();
  g.beginPath(); g.moveTo(35, 26); g.lineTo(32, 10); g.lineTo(44, 22); g.fill(); g.beginPath(); g.moveTo(61, 26); g.lineTo(64, 10); g.lineTo(52, 22); g.fill();
  g.fillStyle = '#2b2018'; g.beginPath(); g.arc(42, 36, 2.4, 0, 7); g.arc(54, 36, 2.4, 0, 7); g.fill();
}, { aniso: 2 });

function Mesh({ g, m, p, s = 1, r, ...rest }) {
  return <mesh geometry={g} material={m} position={p} scale={s} rotation={r} {...rest} />;
}

// ── 4 款道具（位置為櫃檯面上，y=0 即檯面）
function Props({ id }) {
  const g = G();
  const M = useMemo(() => {
    const o = {};
    if (id === 'watercolor') { o.wood = std('#b98a58'); o.paper = new THREE.MeshStandardMaterial({ map: paintTex(), roughness: 0.9 }); o.pal = std('#f1e3c4'); o.d1 = std('#f48fb1'); o.d2 = std('#8fc7e8'); o.d3 = std('#ffd86b'); }
    if (id === 'felt') { o.cat = std('#f3a04a', 1); o.cream = std('#fff1de', 1); o.dark = std('#2d2420', 0.6); o.pink = std('#f2a1a8', 1); o.cush = std('#cdebd9', 1); }
    if (id === 'figure') { o.base = std('#f3e9d6', 0.5); o.dog = std('#d9a86c', 0.7); o.dark = std('#2d2420', 0.5); o.ear = std('#a9743d', 0.7); o.ped = std('#fff6e6', 0.6); }
    if (id === 'album') { o.cover = std('#8a5a30', 0.7); o.page = std('#fffaf0', 0.9); o.p1 = new THREE.MeshBasicMaterial({ map: photoTex(0), toneMapped: false }); o.p2 = new THREE.MeshBasicMaterial({ map: photoTex(1), toneMapped: false }); o.rib = std('#e68aa8'); }
    return o;
  }, [id]);
  if (id === 'watercolor') return (
    <group position={[0, 0, 0.02]}>
      {/* 小木畫架 + 粉紅花畫作 */}
      <Mesh g={g.box} m={M.wood} p={[-0.22, 0.3, -0.05]} s={[0.025, 0.6, 0.025]} r={[0, 0, 0.12]} />
      <Mesh g={g.box} m={M.wood} p={[0.22, 0.3, -0.05]} s={[0.025, 0.6, 0.025]} r={[0, 0, -0.12]} />
      <Mesh g={g.box} m={M.wood} p={[0, 0.3, -0.2]} s={[0.025, 0.6, 0.025]} r={[0.25, 0, 0]} />
      <Mesh g={g.box} m={M.wood} p={[0, 0.2, 0.05]} s={[0.5, 0.03, 0.06]} />
      <Mesh g={g.plane} m={M.paper} p={[0, 0.42, 0.015]} s={[0.4, 0.4, 1]} r={[-0.1, 0, 0]} />
      {/* 調色盤 */}
      <Mesh g={g.cyl} m={M.pal} p={[0.68, 0.015, 0.2]} s={[0.17, 0.03, 0.17]} />
      <Mesh g={g.sph} m={M.d1} p={[0.63, 0.04, 0.17]} s={0.03} /><Mesh g={g.sph} m={M.d2} p={[0.7, 0.04, 0.14]} s={0.03} /><Mesh g={g.sph} m={M.d3} p={[0.72, 0.04, 0.23]} s={0.03} />
    </group>);
  if (id === 'felt') return (
    <group position={[0, 0, 0.05]}>
      <Mesh g={g.cyl} m={M.cush} p={[0, 0.03, 0]} s={[0.36, 0.06, 0.36]} />
      {/* 橙色毛茸茸貓咪 */}
      <Mesh g={g.sph} m={M.cat} p={[0, 0.22, 0]} s={[0.2, 0.19, 0.18]} />
      <Mesh g={g.sph} m={M.cat} p={[0, 0.45, 0.04]} s={0.15} />
      <Mesh g={g.cone} m={M.cat} p={[-0.1, 0.59, 0.03]} s={[0.055, 0.1, 0.055]} r={[0, 0, 0.25]} />
      <Mesh g={g.cone} m={M.cat} p={[0.1, 0.59, 0.03]} s={[0.055, 0.1, 0.055]} r={[0, 0, -0.25]} />
      <Mesh g={g.sph} m={M.cream} p={[0, 0.41, 0.15]} s={[0.07, 0.05, 0.04]} />
      <Mesh g={g.sph} m={M.dark} p={[-0.055, 0.47, 0.17]} s={0.017} /><Mesh g={g.sph} m={M.dark} p={[0.055, 0.47, 0.17]} s={0.017} />
      <Mesh g={g.sph} m={M.pink} p={[0, 0.43, 0.19]} s={0.015} />
      <Mesh g={g.sph} m={M.cream} p={[0, 0.2, 0.17]} s={[0.1, 0.12, 0.04]} />
      <Mesh g={g.cyl} m={M.cat} p={[0.2, 0.2, -0.08]} s={[0.04, 0.3, 0.04]} r={[0.2, 0, -0.9]} />
    </group>);
  if (id === 'figure') return (
    <group position={[0, 0, 0.05]}>
      <Mesh g={g.cyl} m={M.base} p={[0, 0.03, 0]} s={[0.26, 0.06, 0.26]} />
      <Mesh g={g.cyl} m={M.ped} p={[0, 0.07, 0]} s={[0.22, 0.02, 0.22]} />
      {/* 小狗：身體、頭、嘴、垂耳、四腳、尾巴 */}
      <Mesh g={g.sph} m={M.dog} p={[0, 0.22, -0.02]} s={[0.1, 0.1, 0.16]} />
      <Mesh g={g.sph} m={M.dog} p={[0, 0.36, 0.1]} s={0.1} />
      <Mesh g={g.sph} m={M.base} p={[0, 0.34, 0.18]} s={[0.05, 0.04, 0.05]} />
      <Mesh g={g.sph} m={M.dark} p={[0, 0.36, 0.225]} s={0.014} />
      <Mesh g={g.sph} m={M.dark} p={[-0.04, 0.39, 0.18]} s={0.013} /><Mesh g={g.sph} m={M.dark} p={[0.04, 0.39, 0.18]} s={0.013} />
      <Mesh g={g.sph} m={M.ear} p={[-0.1, 0.35, 0.1]} s={[0.025, 0.065, 0.045]} /><Mesh g={g.sph} m={M.ear} p={[0.1, 0.35, 0.1]} s={[0.025, 0.065, 0.045]} />
      {[[-0.06, 0.1], [0.06, 0.1], [-0.06, -0.12], [0.06, -0.12]].map(([x, z], i) => <Mesh key={i} g={g.cyl} m={M.dog} p={[x, 0.12, z]} s={[0.028, 0.12, 0.028]} />)}
      <Mesh g={g.cyl} m={M.ear} p={[0, 0.29, -0.2]} s={[0.025, 0.12, 0.025]} r={[-0.9, 0, 0]} />
    </group>);
  return (
    <group position={[0, 0, 0.05]}>
      {/* 打開嘅相冊：兩頁各一張小相 */}
      <group position={[0, 0.17, 0]} rotation={[-0.55, 0, 0]}>
        <Mesh g={g.box} m={M.cover} p={[0, 0, -0.012]} s={[0.78, 0.5, 0.02]} />
        <Mesh g={g.box} m={M.page} p={[-0.19, 0, 0.005]} s={[0.36, 0.46, 0.012]} />
        <Mesh g={g.box} m={M.page} p={[0.19, 0, 0.005]} s={[0.36, 0.46, 0.012]} />
        <Mesh g={g.plane} m={M.p1} p={[-0.19, 0.02, 0.013]} s={[0.24, 0.24, 1]} />
        <Mesh g={g.plane} m={M.p2} p={[0.19, 0.02, 0.013]} s={[0.24, 0.24, 1]} />
        <Mesh g={g.box} m={M.rib} p={[0, 0, 0.012]} s={[0.025, 0.46, 0.006]} />
      </group>
      <Mesh g={g.box} m={M.cover} p={[0, 0.05, -0.12]} s={[0.1, 0.1, 0.05]} r={[0.5, 0, 0]} />
    </group>);
}

// ── 夜間燈泡：日間暗淡、夜晚暖黃＋glow sprite
function Bulbs({ envRef, glow }) {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#e9e0cc', toneMapped: false }), []);
  const sp = useMemo(() => new THREE.SpriteMaterial({ map: glow, color: '#ffb860', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), [glow]);
  const A = useMemo(() => new THREE.Color('#e9e0cc'), []), B = useMemo(() => new THREE.Color('#ffd27a'), []);
  const grp = useRef();
  useFrame(() => { const n = night(envRef.current); mat.color.copy(A).lerp(B, n); sp.opacity = n * 0.75; if (grp.current) grp.current.children.forEach((c, i) => { if (c.isSprite) c.visible = n > 0.02; }); });
  const xs = [-0.66, -0.22, 0.22, 0.66], g = G();
  return (
    <group ref={grp} position={[0, 1.8, 0.72]}>
      {xs.map((x) => (<group key={x} position={[x, 0, 0]}><mesh geometry={g.bulb} material={mat} /><sprite material={sp} scale={[0.5, 0.5, 1]} /></group>))}
    </group>);
}

function Stall({ s, envRef, glow, onStall }) {
  const g = G();
  const far = useMemo(() => ({ wood: std('#9a6b3f', 0.75), top: std('#c79a62', 0.6), awn: new THREE.MeshStandardMaterial({ map: awningTex(s.color), roughness: 0.85 }) }), [s]);
  const near = useMemo(() => ({
    pan: [std('#b98a58', 0.7), std('#c89a66', 0.7), std('#b98a58', 0.7)],
    post: std('#7a5230', 0.7), back: std('#a77a4c', 0.8),
    scal: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, side: THREE.DoubleSide }),
    sign: std('#f7ecd3', 0.7), stem: std('#7a5230', 0.7),
    label: new THREE.MeshBasicMaterial({ map: labelTex([s.title], 512, 128, { bg: '#f7ecd3', color: '#6b4325', sizes: [66] }), toneMapped: false }),
  }), [s]);
  const inst = useRef();
  useLayoutEffect(() => {
    const m = inst.current; if (!m) return; const d = new THREE.Object3D(), w = AW / SC, c = new THREE.Color();
    for (let i = 0; i < SC; i++) { d.position.set(-AW / 2 + w * (i + 0.5), 0, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.set(i % 2 ? '#fffaf0' : s.color)); }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [s]);
  const B = { x0: s.x - 1.3, x1: s.x + 1.3, z0: s.z - 0.9, z1: s.z + 0.9 };
  const tap = (e) => { if (e.delta > 6) return; e.stopPropagation(); onStall?.(s.id); };
  const hit = useMemo(() => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), []);
  return (
    <group position={[s.x, 0, s.z]} rotation-y={s.rot}>
      <LodBuilding B={B} avatarRef={avatarRefHolder.ref}>
        {/* 簡化外形（遠處都見到）：櫃檯＋頂篷 */}
        <mesh geometry={g.counter} material={far.wood} position={[0, 0.39, 0]} />
        <mesh geometry={g.top} material={far.top} position={[0, 0.815, 0]} />
        <group position={[0, 1.95, 0.2]} rotation-x={TILT}><mesh geometry={g.awn} material={far.awn} /></group>
        {/* 中距離：木板前面、柱、半圓邊、招牌、燈泡 */}
        <Detail max={1}>
          {[-0.62, 0, 0.62].map((x, i) => <mesh key={x} geometry={g.panel} material={near.pan[i]} position={[x, 0.4, 0.47]} />)}
          {[-0.95, 0.95].map((x) => <mesh key={x} geometry={g.post} material={near.post} position={[x, 1.0, 0.38]} />)}
          <mesh geometry={g.box} material={near.back} position={[0, 1.4, -0.4]} scale={[2.0, 1.2, 0.05]} />
          <group position={[0, 1.95 - 0.65 * Math.sin(TILT) - 0.0, 0.2 + 0.65 * Math.cos(TILT)]} rotation-x={TILT}>
            <instancedMesh ref={inst} args={[g.scal, near.scal, SC]} position={[0, 0, 0]} />
          </group>
          {[-0.4, 0.4].map((x) => <mesh key={x} geometry={g.cyl} material={near.stem} position={[x, 2.1, -0.4]} scale={[0.02, 0.2, 0.02]} />)}
          <mesh geometry={g.box} material={near.sign} position={[0, 2.3, -0.4]} scale={[1.2, 0.36, 0.05]} />
          <mesh geometry={g.plane} material={near.label} position={[0, 2.3, -0.372]} scale={[1.1, 0.275, 1]} />
          <Bulbs envRef={envRef} glow={glow} />
        </Detail>
        {/* 近距離：道具細節 */}
        <Detail max={0}><group position={[0, 0.85, 0]}><Props id={s.id} /></group></Detail>
        <mesh geometry={g.box} material={hit} position={[0, 1.1, 0.1]} scale={[2.3, 2.2, 1.3]} onClick={tap} />
      </LodBuilding>
    </group>);
}
const avatarRefHolder = { ref: { current: null } };

// ── 攤檔之間嘅小燈柱＋小盆栽
function Fixtures({ envRef, glow }) {
  const g = G();
  const M = useMemo(() => ({ pole: std('#4a3a30', 0.6), pot: std('#d98a5f', 0.8), soil: std('#4b3526', 1), leaf: std('#6fbf73', 0.9), leaf2: std('#8fd18c', 0.9), flower: std('#f7a8c4', 0.8), lamp: new THREE.MeshBasicMaterial({ color: '#efe6d0', toneMapped: false }), glow: new THREE.SpriteMaterial({ map: glow, color: '#ffb860', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }) }), [glow]);
  const A = useMemo(() => new THREE.Color('#efe6d0'), []), B = useMemo(() => new THREE.Color('#ffd27a'), []);
  useFrame(() => { const n = night(envRef.current); M.lamp.color.copy(A).lerp(B, n); M.glow.opacity = n * 0.8; });
  return (
    <group>
      {STALL_FIXTURES.map((f, i) => f.k === 'lamp' ? (
        <group key={i} position={[f.x, 0, f.z]}>
          <mesh geometry={g.cyl} material={M.pole} position={[0, 0.9, 0]} scale={[0.04, 1.8, 0.04]} />
          <mesh geometry={g.cyl} material={M.pole} position={[0, 0.04, 0]} scale={[0.11, 0.08, 0.11]} />
          <mesh geometry={g.sph} material={M.lamp} position={[0, 1.88, 0]} scale={0.11} />
          <mesh geometry={g.cone} material={M.pole} position={[0, 2.03, 0]} scale={[0.15, 0.1, 0.15]} />
          <sprite material={M.glow} position={[0, 1.88, 0]} scale={[1.1, 1.1, 1]} />
        </group>) : (
        <group key={i} position={[f.x, 0, f.z]}>
          <mesh geometry={g.cyl} material={M.pot} position={[0, 0.16, 0]} scale={[0.17, 0.32, 0.17]} />
          <mesh geometry={g.cyl} material={M.soil} position={[0, 0.31, 0]} scale={[0.15, 0.03, 0.15]} />
          <mesh geometry={g.sph} material={M.leaf} position={[0, 0.5, 0]} scale={[0.2, 0.18, 0.2]} />
          <mesh geometry={g.sph} material={M.leaf2} position={[0.09, 0.62, 0.03]} scale={0.1} />
          <mesh geometry={g.sph} material={M.flower} position={[-0.07, 0.66, 0.05]} scale={0.055} />
        </group>))}
    </group>);
}

export default function Stalls({ envRef, avatarRef, onStall }) {
  avatarRefHolder.ref = avatarRef;
  const glow = useMemo(() => glowTex(), []);
  return (
    <group>
      {STALLS.map((s) => <Stall key={s.id} s={s} envRef={envRef} glow={glow} onStall={onStall} />)}
      <Fixtures envRef={envRef} glow={glow} />
    </group>);
}
