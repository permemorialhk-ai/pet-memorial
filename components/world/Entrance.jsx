'use client';
// 門口＋角落：蠟燭堆（常設）＋ 聖誕佈置（迷你聖誕樹、花環、紅絲帶、門楣花環燈串；11/15–1/6 自動出現）
import * as THREE from 'three';
import { useMemo } from 'react';
import { ENTRY_CANDLES, ENTRY_TREES, HALL, DOOR } from '../hall/layout';
import { rng } from '../hall/textures';
import { Candles, GlowPoints, cluster } from './Candles';

const BRASS = { color: '#c8a05a', metalness: 1, roughness: 0.3, envMapIntensity: 1.2 };
const GREEN = '#1f6b3a', GREEN2 = '#2c8450', RED = '#c8222c';
const LIGHT_COLS = ['#ffd27a', '#ffe9b0', '#ffb347', '#ff6a5a', '#ffd27a', '#fff3d0'];

/* ---------- 迷你聖誕樹（約 1.6 m）：三層樹身、禮物、星星、閃燈 ---------- */
function Tree({ x, z, seed }) {
  const lights = useMemo(() => {
    const R = rng(seed), out = [];
    for (let i = 0; i < 46; i++) {
      const t = i / 46, y = 0.42 + t * 1.05, rad = (1 - t) * 0.5 + 0.04, a = t * 17 + R() * 0.4;
      out.push({ x: x + Math.cos(a) * rad, y, z: z + Math.sin(a) * rad, s: 0.075, c: LIGHT_COLS[i % LIGHT_COLS.length], a: 0.55, f: 2.2 + R() * 3, ph: R() * 6.28 });
    }
    out.push({ x, y: 1.72, z, s: 0.5, c: '#ffd27a', a: 0.2, f: 2.4, ph: 0 });
    return out;
  }, [x, z, seed]);
  const balls = useMemo(() => { const R = rng(seed + 5); return Array.from({ length: 16 }, (_, i) => { const t = 0.08 + R() * 0.82, a = R() * 6.28, rad = (1 - t) * 0.47 + 0.05; return { p: [x + Math.cos(a) * rad, 0.4 + t * 1.05, z + Math.sin(a) * rad], c: i % 3 === 0 ? '#e23a3a' : i % 3 === 1 ? '#e8c56a' : '#f6efe0' }; }); }, [x, z, seed]);
  const gifts = [[0.5, 0.35, 0.2, '#c8222c', '#e8c56a'], [-0.45, 0.4, 0.17, '#1f6b3a', '#f1e2b8'], [0.1, 0.6, 0.15, '#e8c56a', '#c8222c']];
  return (
    <group>
      <mesh position={[x, 0.15, z]}><cylinderGeometry args={[0.3, 0.26, 0.3, 14]} /><meshStandardMaterial color="#7a1d22" roughness={0.6} /></mesh>
      <mesh position={[x, 0.3, z]} rotation-x={Math.PI / 2}><torusGeometry args={[0.285, 0.014, 6, 24]} /><meshStandardMaterial {...BRASS} /></mesh>
      <mesh position={[x, 0.42, z]}><cylinderGeometry args={[0.05, 0.06, 0.25, 8]} /><meshStandardMaterial color="#4a2c18" roughness={0.8} /></mesh>
      {[[0.55, 0.62, 0.34], [0.43, 0.56, 0.78], [0.31, 0.5, 1.15]].map(([r, h, y], i) => (
        <mesh key={i} position={[x, y + 0.2, z]}><coneGeometry args={[r, h, 16]} /><meshStandardMaterial color={i % 2 ? GREEN2 : GREEN} roughness={0.85} /></mesh>
      ))}
      <mesh position={[x, 1.72, z]} rotation-y={0.4}><octahedronGeometry args={[0.1, 0]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} /></mesh>
      {balls.map((b, i) => (<mesh key={i} position={b.p}><sphereGeometry args={[0.035, 8, 6]} /><meshStandardMaterial color={b.c} metalness={0.7} roughness={0.25} envMapIntensity={1.4} /></mesh>))}
      {gifts.map(([dx, dz, s, c1, c2], i) => (
        <group key={i} position={[x + dx * 1.0, s / 2, z + dz * 1.0]} rotation-y={i * 0.8}>
          <mesh><boxGeometry args={[s, s, s]} /><meshStandardMaterial color={c1} roughness={0.55} /></mesh>
          <mesh><boxGeometry args={[s + 0.004, s + 0.004, s * 0.16]} /><meshStandardMaterial color={c2} roughness={0.4} /></mesh>
          <mesh><boxGeometry args={[s * 0.16, s + 0.004, s + 0.004]} /><meshStandardMaterial color={c2} roughness={0.4} /></mesh>
        </group>
      ))}
      <GlowPoints pts={lights} />
    </group>
  );
}

/* ---------- 花環＋紅絲帶（掛牆；rotY 令正面朝內）---------- */
function Wreath({ x, y, z, rotY, s = 1 }) {
  const lights = useMemo(() => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 6.283, R = 0.44 * s; return { dx: Math.cos(a) * R, dy: Math.sin(a) * R, i }; }), [s]);
  const c = Math.cos(rotY), sn = Math.sin(rotY);
  const pts = useMemo(() => lights.map((l) => ({ x: x + l.dx * c + 0.07 * sn, y: y + l.dy, z: z - l.dx * sn + 0.07 * c, s: 0.07, c: LIGHT_COLS[l.i % 3], a: 0.5, f: 2 + (l.i % 4), ph: l.i * 1.3 })), [lights, x, y, z, c, sn]);
  return (
    <group>
      <group position={[x, y, z]} rotation-y={rotY} scale={s}>
        <mesh><torusGeometry args={[0.44, 0.1, 8, 28]} /><meshStandardMaterial color={GREEN} roughness={0.9} /></mesh>
        <mesh rotation-z={0.5}><torusGeometry args={[0.44, 0.075, 8, 28]} /><meshStandardMaterial color={GREEN2} roughness={0.9} /></mesh>
        {Array.from({ length: 9 }, (_, i) => { const a = i * 0.7 + 0.3; return (<mesh key={i} position={[Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0.09]}><sphereGeometry args={[0.025, 6, 6]} /><meshStandardMaterial color={RED} roughness={0.4} /></mesh>); })}
        {/* 紅絲帶蝴蝶結＋垂帶 */}
        <group position={[0, -0.43, 0.1]}>
          <mesh position={[-0.1, 0.02, 0]} rotation-z={Math.PI / 2 + 0.25}><coneGeometry args={[0.07, 0.17, 4]} /><meshStandardMaterial color={RED} roughness={0.45} /></mesh>
          <mesh position={[0.1, 0.02, 0]} rotation-z={-Math.PI / 2 - 0.25}><coneGeometry args={[0.07, 0.17, 4]} /><meshStandardMaterial color={RED} roughness={0.45} /></mesh>
          <mesh><sphereGeometry args={[0.04, 8, 6]} /><meshStandardMaterial color="#9c1820" roughness={0.45} /></mesh>
          <mesh position={[-0.05, -0.2, -0.005]} rotation-z={0.12}><boxGeometry args={[0.07, 0.34, 0.012]} /><meshStandardMaterial color={RED} roughness={0.5} /></mesh>
          <mesh position={[0.06, -0.19, -0.005]} rotation-z={-0.1}><boxGeometry args={[0.07, 0.32, 0.012]} /><meshStandardMaterial color={RED} roughness={0.5} /></mesh>
        </group>
      </group>
      <GlowPoints pts={pts} />
    </group>
  );
}

/* ---------- 門楣花環燈串 ---------- */
function DoorGarland() {
  const y0 = DOOR.h + 0.5, hw = DOOR.w / 2 + 0.55, z = HALL.Z_FRONT - 0.2;
  const curve = useMemo(() => { const p = []; for (let i = 0; i <= 24; i++) { const t = i / 24, x = -hw + 2 * hw * t; p.push(new THREE.Vector3(x, y0 - Math.sin(Math.PI * t) * 0.42, z)); } return new THREE.CatmullRomCurve3(p); }, [hw, y0, z]);
  const lights = useMemo(() => Array.from({ length: 30 }, (_, i) => { const p = curve.getPoint(i / 29); return { x: p.x, y: p.y - 0.05, z: p.z - 0.06, s: 0.085, c: LIGHT_COLS[i % LIGHT_COLS.length], a: 0.55, f: 2 + (i % 5) * 0.8, ph: i * 1.1 }; }), [curve]);
  const bows = [-hw + 0.05, 0, hw - 0.05].map((x, i) => { const p = curve.getPoint(i / 2); return [p.x, p.y]; });
  return (
    <group>
      <mesh><tubeGeometry args={[curve, 48, 0.11, 8, false]} /><meshStandardMaterial color={GREEN} roughness={0.95} /></mesh>
      <mesh position={[0, 0, 0.012]}><tubeGeometry args={[curve, 48, 0.085, 8, false]} /><meshStandardMaterial color={GREEN2} roughness={0.95} /></mesh>
      {bows.map(([bx, by], i) => (
        <group key={i} position={[bx, by - 0.02, z - 0.1]}>
          <mesh position={[-0.12, 0, 0]} rotation-z={Math.PI / 2 + 0.2}><coneGeometry args={[0.08, 0.2, 4]} /><meshStandardMaterial color={RED} roughness={0.45} /></mesh>
          <mesh position={[0.12, 0, 0]} rotation-z={-Math.PI / 2 - 0.2}><coneGeometry args={[0.08, 0.2, 4]} /><meshStandardMaterial color={RED} roughness={0.45} /></mesh>
          <mesh><sphereGeometry args={[0.05, 8, 6]} /><meshStandardMaterial color="#9c1820" roughness={0.45} /></mesh>
          <mesh position={[-0.05, -0.22, 0]} rotation-z={0.1}><boxGeometry args={[0.08, 0.36, 0.012]} /><meshStandardMaterial color={RED} roughness={0.5} /></mesh>
          <mesh position={[0.06, -0.2, 0]} rotation-z={-0.08}><boxGeometry args={[0.08, 0.32, 0.012]} /><meshStandardMaterial color={RED} roughness={0.5} /></mesh>
        </group>
      ))}
      <GlowPoints pts={lights} />
    </group>
  );
}

export default function Entrance({ xmas }) {
  const candles = useMemo(() => ENTRY_CANDLES.flatMap((c, i) => cluster(c.x, c.z, 0.11, 11, 0.4, 40 + i * 9, xmas, 0.55)), [xmas]);
  return (
    <group>
      {/* 蠟燭堆：低矮圓台＋黃銅邊 */}
      {ENTRY_CANDLES.map((c, i) => (
        <group key={i}>
          <mesh position={[c.x, 0.055, c.z]}><cylinderGeometry args={[0.52, 0.56, 0.11, 18]} /><meshStandardMaterial color="#3a2414" roughness={0.55} /></mesh>
          <mesh position={[c.x, 0.112, c.z]} rotation-x={Math.PI / 2}><torusGeometry args={[0.52, 0.012, 6, 24]} /><meshStandardMaterial {...BRASS} /></mesh>
        </group>
      ))}
      <Candles list={candles} glowScale={1.1} />
      {xmas && (
        <>
          {ENTRY_TREES.map((t, i) => <Tree key={i} x={t.x} z={t.z} seed={11 + i * 5} />)}
          <DoorGarland />
          {[-6.4, -3.9, 3.9, 6.4].map((x) => <Wreath key={x} x={x} y={2.7} z={HALL.Z_FRONT - 0.06} rotY={Math.PI} s={0.95} />)}
          <Wreath x={-7.93} y={2.6} z={11.6} rotY={Math.PI / 2} s={0.95} />
        </>
      )}
    </group>
  );
}
