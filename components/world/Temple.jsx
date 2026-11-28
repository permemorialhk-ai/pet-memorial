'use client';
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { TEMPLE, INCENSE, SHRINE_STANDS, rotLocal } from '../hall/layout';
import { GlowPoints } from './Candles';
import { canvasTex, rng, glowTex } from '../hall/textures';
import { Inst, BRASS } from './util';
import { Detail, useDetailActive } from './Lod';

const T = TEMPLE, CX = (T.x0 + T.x1) / 2, CZ = (T.z0 + T.z1) / 2, L = T.x1 - T.x0, W = T.z1 - T.z0, WH = 5.2;
const RED = { color: '#a8231c', roughness: 0.55, metalness: 0.05 };
const GOLD = { color: '#d9a93a', metalness: 0.9, roughness: 0.3, envMapIntensity: 1.2 };

/** 歇山式屋頂：中間脊線，四面斜坡，四個角向上翹 */
function hipRoof(w, d, h, flare, ridgeFrac = 0.45) {
  const g = new THREE.PlaneGeometry(w, d, 28, 28); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = Math.abs(p.getX(i)) / (w / 2), v = Math.abs(p.getZ(i)) / (d / 2);
    const s = Math.max(v, Math.max(0, (u - ridgeFrac) / (1 - ridgeFrac)));
    let y = h * Math.pow(1 - s, 0.82);
    y += flare * Math.pow(u * v, 2.4) + flare * 0.25 * Math.pow(Math.max(u, v), 7);
    p.setY(i, y);
  }
  g.computeVertexNormals(); return g;
}
const tileTex = (c1, c2) => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = c1; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) { g.fillStyle = c2; g.fillRect(x, 0, 7, h); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 7, 0, 1.5, h); }
  for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, y, w, 1.5); }
}, { repeat: [6, 3] });
const latticeTex = () => canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#6e1612'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9a93a'; g.lineWidth = 3; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, h); g.moveTo(0, i * 16); g.lineTo(w, i * 16); g.stroke(); } g.strokeStyle = 'rgba(217,169,58,0.6)'; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4); }, { repeat: [3, 1] });

function Smoke() {
  const n = 12, refs = useRef([]), g = useMemo(() => glowTex('rgba(210,210,215,0.9)', 'rgba(210,210,215,0)'), []);
  const seed = useMemo(() => Array.from({ length: n }, (_, i) => ({ p: i / n, dx: (Math.random() - 0.5) * 0.4, dz: (Math.random() - 0.5) * 0.4 })), []);
  const act = useDetailActive();
  useFrame(({ clock }) => {
    if (!act.current) return;
    refs.current.forEach((s, i) => { if (!s) return; const t = (clock.elapsedTime * 0.12 + seed[i].p) % 1; s.position.set(seed[i].dx * (0.4 + t * 3), 0.2 + t * 4.2, seed[i].dz * (0.4 + t * 3)); const k = 0.5 + t * 2.2; s.scale.set(k, k, 1); s.material.opacity = (1 - t) * 0.35 * Math.min(1, t * 8); });
  });
  return <group position={[INCENSE.x, 1.8, INCENSE.z]}>{seed.map((_, i) => (<sprite key={i} ref={(s) => (refs.current[i] = s)}><spriteMaterial map={g} transparent depthWrite={false} opacity={0} toneMapped={false} /></sprite>))}</group>;
}

export default function Temple() {
  const roofTex = useMemo(() => tileTex('#c99a24', '#e6bb44'), []);
  const lat = useMemo(() => latticeTex(), []);
  const plaque = useMemo(() => canvasTex(512, 160, (c, w, h) => { c.fillStyle = '#1c0e08'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9a93a'; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = '#f0c85a'; c.font = '700 104px "Noto Serif TC","PMingLiU","Songti TC",serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < 3; i++) c.fillText('慈愛寺'[i], w / 2 + (i - 1) * 140, h / 2 + 6); }), []);
  const g = useMemo(() => glowTex(), []);
  const lower = useMemo(() => hipRoof(L + 5, W + 5, 3.4, 1.6), []);
  const upper = useMemo(() => hipRoof(L - 5, W - 6, 3.2, 1.3, 0.2), []);
  const cols = useMemo(() => { const a = []; for (let i = 0; i < 6; i++) { a.push([T.x0 + 0.6 + i * ((L - 1.2) / 5), T.z0 + 0.6]); a.push([T.x0 + 0.6 + i * ((L - 1.2) / 5), T.z1 - 0.6]); } for (let j of [T.doorZ0 - 2.5, T.doorZ1 + 2.5]) a.push([T.x0 + 0.6, j]); return a; }, []);
  const lamps = useMemo(() => { const a = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) a.push([T.x1 - 0.35, 1.2 + r * 0.55, T.z0 + 2 + c * 1.5]); return a; }, []);
  const bracket = useMemo(() => { const a = []; for (let i = 0; i <= 18; i++) { const x = T.x0 - 1 + (i / 18) * (L + 2); a.push([x, T.z0 - 1.2, 0], [x, T.z1 + 1.2, 0]); } for (let i = 1; i < 16; i++) { const z = T.z0 - 1 + (i / 16) * (W + 2); a.push([T.x0 - 1.2, z, 1], [T.x1 + 1.2, z, 1]); } return a; }, []);
  const lanterns = useMemo(() => Array.from({ length: 9 }, (_, i) => [T.x0 - 1.4, 4.4, T.z0 + 1 + i * ((W - 2) / 8)]).filter((l) => Math.abs(l[2] - CZ) > 2.2), []);   // R51：牌匾正前方唔掛燈籠，免得遮住字
  const glowPts = useMemo(() => {
    const out = [];
    lanterns.forEach((l, i) => out.push({ x: l[0], y: l[1], z: l[2], s: 1.5, c: '#ff7a3a', a: 0.12, f: 1.5, ph: i }));
    lamps.forEach((l, i) => out.push({ x: l[0] - 0.1, y: l[1], z: l[2], s: 0.7, c: '#ff9a3a', a: 0.25, f: 2 + (i % 5) * 0.7, ph: i * 1.9 }));
    out.push({ x: T.x1 - 2.6, y: 3.2, z: CZ, s: 3.4, c: '#ffcf70', a: 0.06, f: 0.9 });
    for (let i = 0; i < 28; i++) { const a = i * 2.4, r = 0.1 + (i % 7) * 0.09; out.push({ x: INCENSE.x + Math.cos(a) * r, y: 2.2, z: INCENSE.z + Math.sin(a) * r, s: 0.16, c: '#ff6a2a', a: 0.3, f: 3, ph: i }); }
    const S = SHRINE_STANDS.temple;
    [-0.78, 0.78].forEach((lx) => { const [x, z] = rotLocal(S.x, S.z, S.rotY, lx * 0.45, 0.054); out.push({ x, y: S.y + 1.25 * 0.45, z, s: 0.5, c: '#ffae52', a: 0.3, f: 4 + lx }); });
    const R = rng(8);
    for (let i = 0; i < 24; i++) out.push({ x: T.x0 - 2 + R() * (L + 4), y: 0.8 + R() * 4, z: T.z0 - 1 + R() * (W + 2), s: 0.07 + R() * 0.07, c: R() < 0.6 ? '#ffd98a' : '#ffb070', a: 0.5, f: 1 + R() * 2, ph: R() * 6, d: 0.4 + R() * 0.5 });
    return out;
  }, [lanterns, lamps]);

  return (
    <group>
      {/* 石台基＋台階 */}
      <mesh position={[CX, 0.06, CZ]}><boxGeometry args={[L + 3, 0.2, W + 3]} /><meshStandardMaterial color="#a8a39a" roughness={0.9} /></mesh>
      <mesh position={[T.x0 - 1.9, 0.04, (T.doorZ0 + T.doorZ1) / 2]}><boxGeometry args={[1.6, 0.14, 6]} /><meshStandardMaterial color="#b9b4aa" roughness={0.9} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[CX, 0.18, CZ]}><planeGeometry args={[L, W]} /><meshStandardMaterial color="#5a2a20" roughness={0.4} metalness={0.2} /></mesh>
      {/* 紅牆（正面西側為大門） */}
      <mesh position={[CX, WH / 2, T.z0]}><boxGeometry args={[L, WH, 0.35]} /><meshStandardMaterial {...RED} /></mesh>
      <mesh position={[CX, WH / 2, T.z1]}><boxGeometry args={[L, WH, 0.35]} /><meshStandardMaterial {...RED} /></mesh>
      <mesh position={[T.x1, WH / 2, CZ]}><boxGeometry args={[0.35, WH, W]} /><meshStandardMaterial {...RED} /></mesh>
      <mesh position={[T.x0, WH / 2, (T.z0 + T.doorZ0) / 2]}><boxGeometry args={[0.35, WH, T.doorZ0 - T.z0]} /><meshStandardMaterial map={lat} color="#ffffff" /></mesh>
      <mesh position={[T.x0, WH / 2, (T.z1 + T.doorZ1) / 2]}><boxGeometry args={[0.35, WH, T.z1 - T.doorZ1]} /><meshStandardMaterial map={lat} color="#ffffff" /></mesh>
      <mesh position={[T.x0, (WH + 3.6) / 2, CZ]}><boxGeometry args={[0.35, WH - 3.6, T.doorZ1 - T.doorZ0]} /><meshStandardMaterial {...RED} /></mesh>
      {/* R51：牌匾「慈愛寺」— 正門上方正中（紅柱之間、對正入口），橫向平放貼牆，深色底金字；闊 3.0 m、高 0.94 m，左右留邊，唔伸出屋簷 */}
      <group position={[T.x0 - 0.175, 4.4, CZ]} rotation-y={-Math.PI / 2}>
        <mesh position={[0, 0, 0.04]}><boxGeometry args={[3.2, 1.08, 0.08]} /><meshStandardMaterial color="#d9a93a" metalness={0.8} roughness={0.35} /></mesh>
        <mesh position={[0, 0, 0.085]}><planeGeometry args={[3.0, 0.94]} /><meshBasicMaterial map={plaque} toneMapped={false} /></mesh>
      </group>
<Detail max={1}>
      {/* 紅柱 */}
      <Inst count={cols.length} fill={(o, i) => { o.position.set(cols[i][0], WH / 2 + 0.1, cols[i][1]); o.scale.set(0.36, WH, 0.36); }}><cylinderGeometry args={[1, 1, 1, 16]} /><meshStandardMaterial {...RED} /></Inst>
      <Inst count={cols.length} fill={(o, i) => { o.position.set(cols[i][0], 0.3, cols[i][1]); o.scale.set(0.5, 0.3, 0.5); }}><cylinderGeometry args={[1, 1.1, 1, 12]} /><meshStandardMaterial color="#8a857c" roughness={0.8} /></Inst>
      <Inst count={cols.length} fill={(o, i) => { o.position.set(cols[i][0], WH - 0.25, cols[i][1]); o.scale.set(0.42, 0.18, 0.42); }}><cylinderGeometry args={[1, 1, 1, 16]} /><meshStandardMaterial {...GOLD} /></Inst>
      {/* 梁枋與斗拱 */}
      {[[CX, T.z0 - 0.4, L + 1.4, 0.5], [CX, T.z1 + 0.4, L + 1.4, 0.5]].map(([x, z, w, d], i) => (<mesh key={i} position={[x, WH + 0.15, z]}><boxGeometry args={[w, 0.5, d]} /><meshStandardMaterial color="#1f6a52" roughness={0.6} /></mesh>))}
      {[T.x0 - 0.4, T.x1 + 0.4].map((x, i) => (<mesh key={i} position={[x, WH + 0.15, CZ]}><boxGeometry args={[0.5, 0.5, W + 1.4]} /><meshStandardMaterial color="#1f6a52" roughness={0.6} /></mesh>))}
      <Inst count={bracket.length} fill={(o, i) => { const b = bracket[i]; o.position.set(b[0], WH - 0.2, b[1]); o.scale.set(b[2] ? 0.35 : 0.35, 0.3, 0.35); return i % 3 === 0 ? '#d9a93a' : i % 3 === 1 ? '#1f6a52' : '#a8231c'; }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial roughness={0.6} /></Inst>
</Detail>
            {/* 兩層歇山頂 */}
      <mesh geometry={lower} position={[CX, WH + 0.35, CZ]}><meshStandardMaterial map={roofTex} roughness={0.35} metalness={0.25} side={THREE.DoubleSide} envMapIntensity={1.2} /></mesh>
      <mesh position={[CX, WH + 3.4 + 0.1, CZ]}><boxGeometry args={[L - 4.8, 1.2, W - 5.6]} /><meshStandardMaterial {...RED} /></mesh>
      <mesh geometry={upper} position={[CX, WH + 4.0, CZ]}><meshStandardMaterial map={roofTex} roughness={0.35} metalness={0.25} side={THREE.DoubleSide} envMapIntensity={1.2} /></mesh>
<Detail max={1}>
      {/* 屋脊與鴟吻 */}
      <mesh position={[CX, WH + 7.25, CZ]}><boxGeometry args={[(L - 5) * 0.62, 0.3, 0.5]} /><meshStandardMaterial {...GOLD} /></mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[CX + s * ((L - 5) * 0.31), WH + 7.55, CZ]} rotation-z={s * -0.35}>
          <mesh position={[s * 0.15, 0.35, 0]}><coneGeometry args={[0.28, 1.0, 6]} /><meshStandardMaterial {...GOLD} /></mesh>
        </group>
      ))}
      <mesh position={[CX, WH + 7.6, CZ]}><sphereGeometry args={[0.32, 12, 10]} /><meshStandardMaterial {...GOLD} emissive="#7a5500" emissiveIntensity={0.4} /></mesh>
      {/* 紅燈籠 */}
      <Inst count={lanterns.length} fill={(o, i) => { o.position.set(...lanterns[i]); o.scale.set(0.38, 0.5, 0.38); }}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#d3261e" emissive="#ff4a1a" emissiveIntensity={1.1} roughness={0.5} /></Inst>
</Detail>
      <Detail max={0}>
      {/* 內殿：祭壇、金身、供品、福燈牆 */}
      <group position={[T.x1 - 2.4, 0.2, CZ]}>
        <mesh position={[0, 0.5, 0]}><boxGeometry args={[1.8, 1.0, 5.6]} /><meshStandardMaterial {...RED} /></mesh>
        <mesh position={[0, 1.02, 0]}><boxGeometry args={[1.9, 0.08, 5.7]} /><meshStandardMaterial {...GOLD} /></mesh>
        <mesh position={[-0.2, 2.25, 0]}><cylinderGeometry args={[0.1, 0.9, 1.0, 16]} /><meshStandardMaterial {...GOLD} /></mesh>
        <mesh position={[-0.2, 3.1, 0]}><sphereGeometry args={[0.46, 18, 14]} /><meshStandardMaterial {...GOLD} /></mesh>
        <mesh position={[-0.2, 1.45, 0]}><cylinderGeometry args={[1.0, 1.15, 0.5, 20]} /><meshStandardMaterial color="#e87fa8" roughness={0.5} emissive="#6a1a3a" emissiveIntensity={0.3} /></mesh>
        <mesh position={[-0.2, 3.15, -0.0]} rotation-y={Math.PI / 2}><torusGeometry args={[0.85, 0.05, 8, 40]} /><meshBasicMaterial color="#ffe08a" toneMapped={false} /></mesh>
        <Inst count={8} fill={(o, i) => { o.position.set(0.5, 1.2, -2.2 + i * 0.63); o.scale.setScalar(0.11); return i % 2 ? '#e8442a' : '#f2b830'; }}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial roughness={0.5} /></Inst>
      </group>
      <Inst count={lamps.length} fill={(o, i) => { o.position.set(...lamps[i]); o.rotation.y = Math.PI / 2; o.scale.set(0.2, 0.28, 0.2); }}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#ffb347" toneMapped={false} /></Inst>
      <GlowPoints pts={glowPts} />

</Detail>
      <Detail max={1}>
      {/* 前院：青銅香爐＋香＋煙 */}
      <group position={[INCENSE.x, 0, INCENSE.z]}>
        <mesh position={[0, 0.95, 0]}><cylinderGeometry args={[0.85, 0.65, 0.9, 22]} /><meshStandardMaterial color="#6b4a1e" metalness={0.9} roughness={0.4} envMapIntensity={1.3} /></mesh>
        <mesh position={[0, 1.43, 0]}><torusGeometry args={[0.85, 0.07, 8, 28]} /><meshStandardMaterial {...GOLD} rotation-x={Math.PI / 2} /></mesh>
        {[0, 2.1, 4.2].map((a, i) => (<mesh key={i} position={[Math.cos(a) * 0.5, 0.25, Math.sin(a) * 0.5]}><cylinderGeometry args={[0.12, 0.08, 0.5, 8]} /><meshStandardMaterial color="#6b4a1e" metalness={0.9} roughness={0.4} /></mesh>))}
        {[-1, 1].map((s) => (<mesh key={s} position={[s * 0.9, 1.35, 0]} rotation-y={Math.PI / 2}><torusGeometry args={[0.18, 0.04, 6, 12, Math.PI]} /><meshStandardMaterial {...GOLD} /></mesh>))}
        <Inst count={28} fill={(o, i) => { const a = i * 2.4, r = 0.1 + (i % 7) * 0.09; o.position.set(Math.cos(a) * r, 1.75, Math.sin(a) * r); o.rotation.set(Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12); o.scale.set(0.012, 0.9, 0.012); }}><cylinderGeometry args={[1, 1, 1, 5]} /><meshStandardMaterial color="#a8231c" /></Inst>
      </group>
</Detail>
      <Detail max={0}><Smoke /></Detail>
<Detail max={1}>
      {/* 石獅 */}
      {[T.doorZ0 - 2.2, T.doorZ1 + 2.2].map((z) => (
        <group key={z} position={[T.x0 - 3.2, 0, z]}>
          <mesh position={[0, 0.35, 0]}><boxGeometry args={[0.9, 0.7, 0.9]} /><meshStandardMaterial color="#9d988e" roughness={0.9} /></mesh>
          <mesh position={[0, 1.05, 0]} scale={[0.8, 1, 0.8]}><sphereGeometry args={[0.45, 14, 12]} /><meshStandardMaterial color="#aaa59a" roughness={0.9} /></mesh>
          <mesh position={[0.15, 1.7, 0]}><sphereGeometry args={[0.32, 14, 12]} /><meshStandardMaterial color="#aaa59a" roughness={0.9} /></mesh>
        </group>
      ))}
</Detail>
    </group>
  );
}
