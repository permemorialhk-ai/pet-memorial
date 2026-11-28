'use client';
// 紀念大廳中央走廊家具：悼念長凳、銅製獻花／長明燈台、落地燭台，以及吊掛式「主殿通告・追思牆」。
// 全部用基本幾何體；火焰只用慢速（<1 rad/s）呼吸，唔加動態光源，避免閃爍同重編譯。
import * as THREE from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BENCHES, STATION_Z, STANDS, BOARD, HALL } from '../hall/layout';
import { canvasTex, glowTex, labelTex } from '../hall/textures';
import Lounge from './Lounge';

const BRASS = { color: '#c8a05a', metalness: 1, roughness: 0.32, envMapIntensity: 1.1 };
const WOOD = { color: '#3a2414', roughness: 0.55, metalness: 0.1, envMapIntensity: 0.7 };
const FLAME = '#ffcf7a';
let _glow; const glow = () => (_glow ||= glowTex('rgba(255,214,150,1)', 'rgba(255,190,110,0)'));

/* ---------- 悼念長凳 ---------- */
function Bench({ x, z, rotY, plaque }) {
  return (
    <group position={[x, 0, z]} rotation-y={rotY}>
      <mesh position={[0, 0.46, 0]}><boxGeometry args={[1.9, 0.08, 0.55]} /><meshStandardMaterial {...WOOD} /></mesh>
      <mesh position={[0, 0.86, -0.25]} rotation-x={-0.12}><boxGeometry args={[1.9, 0.5, 0.07]} /><meshStandardMaterial {...WOOD} /></mesh>
      <mesh position={[0, 1.12, -0.285]} rotation-x={-0.12}><boxGeometry args={[1.94, 0.04, 0.1]} /><meshStandardMaterial {...BRASS} /></mesh>
      {[-0.85, 0.85].map((px) => (
        <group key={px} position={[px, 0, 0]}>
          <mesh position={[0, 0.23, 0]}><boxGeometry args={[0.07, 0.46, 0.5]} /><meshStandardMaterial {...BRASS} /></mesh>
          <mesh position={[0, 0.62, 0]}><boxGeometry args={[0.07, 0.04, 0.55]} /><meshStandardMaterial {...BRASS} /></mesh>
        </group>
      ))}
      <mesh position={[0, 0.86, -0.205]} rotation-x={-0.12}><planeGeometry args={[0.95, 0.14]} /><meshBasicMaterial map={plaque} toneMapped={false} /></mesh>
    </group>
  );
}

/* ---------- 火焰（instanced，慢速呼吸） ---------- */
function Flames({ pts, size = 1 }) {
  const ref = useRef(), O = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    pts.forEach((p, i) => { O.position.set(p[0], p[1], p[2]); O.scale.set(0.034 * size, 0.07 * size * (1 + 0.12 * Math.sin(t * 0.9 + i * 1.7)), 0.034 * size); O.updateMatrix(); ref.current.setMatrixAt(i, O.matrix); });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[undefined, undefined, pts.length]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color={FLAME} toneMapped={false} /></instancedMesh>;
}
function Halo({ position, s, op = 0.35 }) {
  const m = useRef();
  useFrame(({ clock }) => { if (m.current) m.current.opacity = op * (0.9 + 0.1 * Math.sin(clock.elapsedTime * 0.8 + position[0] * 3)); });
  return <sprite position={position} scale={[s, s, 1]}><spriteMaterial ref={m} map={glow()} transparent opacity={op} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>;
}

/* ---------- 銅製獻花／長明燈台（地毯正中心） ---------- */
function Votive({ z, label, onClick }) {
  const ring = useMemo(() => Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.283; return [Math.cos(a) * 0.52, 0.96 + 0.25, Math.sin(a) * 0.52]; }), []);
  const flowers = useMemo(() => [['#e0263f', 0, 0.2, 0], ['#ffc928', 0.12, 0.16, 0.08], ['#fffaf0', -0.12, 0.17, 0.06], ['#ff8fbf', 0.05, 0.14, -0.12], ['#e0263f', -0.08, 0.13, -0.1], ['#fffaf0', 0.14, 0.12, -0.05]], []);
  return (
    <group position={[0, 0, z]} onClick={onClick ? (e) => { if (e.delta > 6) return; e.stopPropagation(); onClick(z); } : undefined}
      onPointerOver={onClick ? () => (document.body.style.cursor = 'pointer') : undefined} onPointerOut={onClick ? () => (document.body.style.cursor = '') : undefined}>
      <mesh position={[0, 0.08, 0]}><cylinderGeometry args={[0.95, 1.05, 0.16, 28]} /><meshStandardMaterial color="#e9e2d6" roughness={0.35} metalness={0.05} envMapIntensity={0.9} /></mesh>
      <mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.97, 0.97, 0.025, 28]} /><meshStandardMaterial {...BRASS} /></mesh>
      <mesh position={[0, 0.55, 0]}><cylinderGeometry args={[0.12, 0.2, 0.8, 12]} /><meshStandardMaterial {...BRASS} /></mesh>
      <mesh position={[0, 0.94, 0]}><cylinderGeometry args={[0.78, 0.34, 0.1, 28]} /><meshStandardMaterial {...BRASS} /></mesh>
      <mesh position={[0, 1.0, 0]}><cylinderGeometry args={[0.72, 0.72, 0.03, 28]} /><meshStandardMaterial color="#2a1a0e" roughness={0.5} /></mesh>
      {ring.map((p, i) => (<mesh key={i} position={[p[0], 1.12, p[2]]}><cylinderGeometry args={[0.035, 0.035, 0.24, 8]} /><meshStandardMaterial color="#fff4dc" roughness={0.7} /></mesh>))}
      <Flames pts={ring.map((p) => [p[0], 1.28, p[2]])} />
      {/* 中央花瓶＋低多邊形花束 */}
      <mesh position={[0, 1.1, 0]}><cylinderGeometry args={[0.1, 0.07, 0.2, 8]} /><meshStandardMaterial color="#d8ecff" roughness={0.1} transparent opacity={0.7} /></mesh>
      {flowers.map(([c, x, y, zz], i) => (<mesh key={i} position={[x, 1.2 + y, zz]}><icosahedronGeometry args={[0.07, 0]} /><meshStandardMaterial color={c} roughness={0.7} flatShading /></mesh>))}
      <Halo position={[0, 1.55, 0]} s={2.6} op={0.3} />
      <mesh position={[0, 0.34, 0.995]} rotation-x={-0.55}><planeGeometry args={[0.7, 0.16]} /><meshBasicMaterial map={label} toneMapped={false} /></mesh>
    </group>
  );
}

/* ---------- 落地燭台（三臂） ---------- */
function Stand({ x, z }) {
  const flames = [[0, 1.78, 0], [-0.26, 1.58, 0], [0.26, 1.58, 0]];
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.28, 0.32, 0.1, 16]} /><meshStandardMaterial {...BRASS} /></mesh>
      <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.035, 0.06, 1.5, 10]} /><meshStandardMaterial {...BRASS} /></mesh>
      <mesh position={[0, 0.5, 0]}><sphereGeometry args={[0.09, 10, 8]} /><meshStandardMaterial {...BRASS} /></mesh>
      <mesh position={[0, 1.5, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.02, 0.02, 0.56, 8]} /><meshStandardMaterial {...BRASS} /></mesh>
      {flames.map((f, i) => (<group key={i}><mesh position={[f[0], f[1] - 0.12, 0]}><cylinderGeometry args={[0.04, 0.04, 0.2, 8]} /><meshStandardMaterial color="#fff4dc" roughness={0.7} /></mesh><mesh position={[f[0], f[1] - 0.22, 0]}><cylinderGeometry args={[0.07, 0.04, 0.04, 8]} /><meshStandardMaterial {...BRASS} /></mesh></group>))}
      <Flames pts={flames} size={1.1} />
      <Halo position={[0, 1.7, 0]} s={1.3} op={0.28} />
    </group>
  );
}

/* ---------- 企地立牌：主殿通告・追思牆 ---------- */
function wrap(g, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {      // 保留換行
    let line = '';
    for (const ch of para) { const t = line + ch; if (g.measureText(t).width > maxW && line) { out.push(line); line = ch; } else line = t; }
    out.push(line);
  }
  return out;
}
function boardTex({ notices, honor }) {
  return canvasTex(880, 1040, (g, w, h) => {
    g.fillStyle = '#26332c'; g.fillRect(0, 0, w, h);                              // 咖啡店門口小黑板（墨綠黑）
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.025})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 14, 1.5); }   // 粉筆擦痕
    const SANS = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
    g.textBaseline = 'middle'; g.textAlign = 'center';
    g.strokeStyle = 'rgba(245,236,214,.55)'; g.lineWidth = 4; g.setLineDash([14, 10]); g.strokeRect(26, 26, w - 52, h - 52); g.setLineDash([]);
    g.fillStyle = '#f6ecd2'; g.font = `800 120px ${SANS}`; g.fillText('紀念島通告', w / 2, 130);
    g.fillStyle = 'rgba(246,236,210,.7)'; g.font = `400 30px ${SANS}`; g.fillText('~ 今日小告示 ~', w / 2, 178);
    const fallback = { body: '歡迎來到毛孩紀念島。願每一位毛孩，在這裡被永遠記住。' };
    const latestNotice = (notices || []).find((n) => (n.category || 'notice') === 'notice') || fallback;
    const latestUpdate = (notices || []).find((n) => n.category === 'update');
    g.textAlign = 'left'; g.fillStyle = '#fbf3de'; g.font = `500 40px ${SANS}`;
    const nl = wrap(g, latestNotice.body, w - 150);
    nl.slice(0, 3).forEach((l, i) => g.fillText(l, 75, 270 + i * 56));
    if (nl.length > 3) { g.fillStyle = '#ffd98a'; g.font = `700 30px ${SANS}`; g.fillText('…撳睇全文 ›', 75, 270 + 3 * 56 - 6); }
    g.fillStyle = '#ffd98a'; g.font = `800 48px ${SANS}`; g.fillText('最近更新項目', 75, 540);
    g.fillStyle = 'rgba(246,236,210,.9)'; g.font = `500 34px ${SANS}`;
    if (latestUpdate) wrap(g, latestUpdate.body, w - 150).slice(0, 3).forEach((l, i) => g.fillText(l, 75, 610 + i * 48));
    else g.fillText('暫時未有更新', 75, 610);
    if (honor?.length) { g.fillStyle = '#ffd98a'; g.font = `500 30px ${SANS}`; g.fillText('🕯 今日點燈：' + honor.slice(0, 2).map((r) => r.name).join('、'), 75, 850); }
    g.textAlign = 'center'; g.fillStyle = 'rgba(246,236,210,.6)'; g.font = `400 30px ${SANS}`; g.fillText('願每一位毛孩，都被溫柔記住', w / 2, h - 80);
  });
}
const BOARD_SCALE = 1.5;                               // 通告板放大約 1.5 倍，遠處都睇到標題
function NoticeBoard({ notices, honor, onClick }) {
  const tex = useMemo(() => boardTex({ notices, honor }), [notices, honor]);
  useEffect(() => () => tex.dispose(), [tex]);
  const { x, z, w, h, rotY } = BOARD, wood = { color: '#8a6238', roughness: 0.7 };
  return (
    <group position={[x, 0, z]} rotation-y={rotY} scale={BOARD_SCALE} onClick={onClick ? (e) => { if (e.delta > 6) return; e.stopPropagation(); onClick(); } : undefined}
      onPointerOver={onClick ? () => (document.body.style.cursor = 'pointer') : undefined} onPointerOut={onClick ? () => (document.body.style.cursor = '') : undefined}>
      {/* 木畫架：兩前腳＋一後腳 */}
      {[-w / 2 + 0.05, w / 2 - 0.05].map((lx) => (<mesh key={lx} position={[lx, 0.8, 0.0]} rotation-x={-0.09}><boxGeometry args={[0.06, 1.6, 0.05]} /><meshStandardMaterial {...wood} /></mesh>))}
      <mesh position={[0, 0.75, -0.3]} rotation-x={0.35}><boxGeometry args={[0.05, 1.55, 0.04]} /><meshStandardMaterial {...wood} /></mesh>
      {/* 黑板 */}
      <group position={[0, 0.95, 0.04]} rotation-x={-0.09}>
        <mesh position={[0, 0, -0.01]}><boxGeometry args={[w, h, 0.04]} /><meshStandardMaterial {...wood} /></mesh>
        <mesh position={[0, 0, 0.012]}><planeGeometry args={[w - 0.1, h - 0.1]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
        <mesh position={[0, -h / 2 - 0.02, 0.06]}><boxGeometry args={[w * 0.9, 0.04, 0.1]} /><meshStandardMaterial {...wood} /></mesh>
      </group>
    </group>
  );
}

export default function HallProps({ notices, honor, feed, onBoard, onVotive }) {
  return (
    <group>
      <Lounge />
      {STANDS.map((p, i) => <Stand key={i} {...p} />)}
      <NoticeBoard notices={notices} honor={honor} onClick={onBoard} />
    </group>
  );
}
