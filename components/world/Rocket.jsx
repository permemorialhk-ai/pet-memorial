'use client';
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ROCKET } from '../hall/layout';
import { glowTex } from '../hall/textures';
import { Inst } from './util';

const WH = { color: '#f2f2f6', metalness: 0.6, roughness: 0.28, envMapIntensity: 1.3 };

/** 火箭本體（也用於喵星的回程火箭）。rocketRef 讓鏡頭跟拍；phase: 0 待機 1 倒數 2 升空 */
export function RocketBody({ scale = 1 }) {
  return (
    <group scale={scale}>
      <mesh position={[0, 4.2, 0]}><cylinderGeometry args={[1.0, 1.15, 6.4, 28]} /><meshStandardMaterial {...WH} /></mesh>
      <mesh position={[0, 8.6, 0]}><coneGeometry args={[1.0, 2.8, 28]} /><meshStandardMaterial color="#ff7a59" metalness={0.5} roughness={0.3} /></mesh>
      <mesh position={[0, 6.2, 0]}><cylinderGeometry args={[1.02, 1.02, 0.35, 28]} /><meshStandardMaterial color="#ff7a59" metalness={0.4} roughness={0.35} /></mesh>
      <mesh position={[0, 2.2, 0]}><cylinderGeometry args={[1.16, 1.2, 0.3, 28]} /><meshStandardMaterial color="#2a3a6a" metalness={0.5} roughness={0.35} /></mesh>
      {[0, 1].map((i) => (<mesh key={i} position={[0, 5.0 + i * 1.5, 1.0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.42 - i * 0.08, 0.42 - i * 0.08, 0.14, 24]} /><meshStandardMaterial color="#7fd0ff" emissive="#2a7fb0" emissiveIntensity={0.7} metalness={0.8} roughness={0.1} /></mesh>))}
      {[0, 1, 2, 3].map((i) => { const a = (i * Math.PI) / 2 + Math.PI / 4; return (
        <group key={i} rotation-y={a}><mesh position={[1.35, 1.6, 0]} rotation-z={-0.15}><boxGeometry args={[1.3, 2.6, 0.12]} /><meshStandardMaterial color="#ff7a59" metalness={0.4} roughness={0.35} /></mesh></group>); })}
      <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.8, 0.55, 0.9, 20]} /><meshStandardMaterial color="#444a58" metalness={0.8} roughness={0.35} /></mesh>
      {/* 貓耳裝飾 */}
      {[-0.55, 0.55].map((x) => (<mesh key={x} position={[x, 9.6, 0]} rotation-z={-x * 0.5}><coneGeometry args={[0.22, 0.6, 4]} /><meshStandardMaterial color="#ff9fb4" /></mesh>))}
    </group>
  );
}

export function Flame({ on }) {
  const m = useRef(), g = useMemo(() => glowTex('rgba(255,210,120,1)', 'rgba(255,90,20,0)'), []);
  useFrame(({ clock }) => { if (!m.current) return; const t = clock.elapsedTime; const k = on.current ? 1 : 0; m.current.visible = k > 0; m.current.scale.set(2.2 + Math.sin(t * 40) * 0.2, (4 + Math.sin(t * 33) * 0.6) * k, 1); });
  return (<group position={[0, 0.2, 0]}><sprite ref={m} position={[0, -1.6, 0]} scale={[2.2, 4, 1]}><spriteMaterial map={g} transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite></group>);
}

/**
 * 發射台、發射塔（R51：航站樓「喵星太空港」已刪除）。
 * launch: { t0 } 不為 null 表示發射中。onDone 在升空完成時呼叫。
 */
export default function Rocket({ launch, rocketRef, onDone, onRocket }) {
  const on = useRef(false), doneRef = useRef(false), smoke = useRef([]);
  const g = useMemo(() => glowTex('rgba(235,235,240,0.9)', 'rgba(235,235,240,0)'), []);
  const lights = useRef([]);
  useFrame(({ clock }, dt) => {
    const r = rocketRef.current; if (!r) return;
    const t = clock.elapsedTime;
    lights.current.forEach((l, i) => { if (l) l.material.color.set(Math.sin(t * 3 + i) > 0 ? '#ff3b3b' : '#552222'); });
    if (launch && !doneRef.current) {
      const e = t - launch.t0;
      if (e < 2.2) { r.position.y = Math.sin(t * 60) * 0.02; on.current = e > 1.0; }       // 倒數＋震動
      else { on.current = true; const u = e - 2.2; r.position.y = 0.2 * u * u * u + 0.8 * u * u; if (u > 7.5) { doneRef.current = true; onDone && onDone(); } }
      smoke.current.forEach((s, i) => { if (!s) return; const p = ((t * 0.6 + i / 14) % 1); s.position.set(Math.cos(i * 1.7) * p * 5, 0.6 + p * 1.5, Math.sin(i * 1.7) * p * 5); const k = 1.5 + p * 4; s.scale.set(k, k, 1); s.material.opacity = on.current ? (1 - p) * 0.55 : 0; });
    } else if (!launch) { doneRef.current = false; on.current = false; r.position.y = 0; smoke.current.forEach((s) => s && (s.material.opacity = 0)); }
  });
  return (
    <group position={[ROCKET.x, 0, ROCKET.z]}>
      {/* 發射台 */}
      <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[ROCKET.r, ROCKET.r + 0.4, 0.3, 40]} /><meshStandardMaterial color="#8d93a0" metalness={0.5} roughness={0.5} /></mesh>
      <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[ROCKET.r - 1.2, ROCKET.r - 1.2, 0.08, 40]} /><meshStandardMaterial color="#2b3040" roughness={0.6} /></mesh>
      <Inst count={16} fill={(o, i) => { const a = (i / 16) * Math.PI * 2; o.position.set(Math.cos(a) * (ROCKET.r - 0.4), 0.34, Math.sin(a) * (ROCKET.r - 0.4)); o.scale.setScalar(0.12); }}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#ffe08a" toneMapped={false} /></Inst>
      <group ref={rocketRef} position={[0, 0.3, 0]} onClick={(e) => { if (launch || e.delta > 6) return; e.stopPropagation(); onRocket && onRocket(); }} onPointerOver={() => { if (!launch) document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}><RocketBody /><Flame on={on} /></group>
      {Array.from({ length: 14 }, (_, i) => (<sprite key={i} ref={(s) => (smoke.current[i] = s)}><spriteMaterial map={g} transparent opacity={0} depthWrite={false} toneMapped={false} /></sprite>))}
      {/* 發射塔 */}
      <group position={[-3.6, 0, 0]}>
        {[[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]].map(([x, z]) => (<mesh key={x + '' + z} position={[x, 5.5, z]}><boxGeometry args={[0.12, 11, 0.12]} /><meshStandardMaterial color="#d0452b" metalness={0.4} roughness={0.5} /></mesh>))}
        <Inst count={10} fill={(o, i) => { o.position.set(0, 0.8 + i * 1.1, 0); o.scale.set(0.9, 0.08, 0.9); }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#d0452b" metalness={0.4} roughness={0.5} /></Inst>
        <mesh position={[1.8, 6.2, 0]}><boxGeometry args={[3.2, 0.12, 0.5]} /><meshStandardMaterial color="#d0452b" metalness={0.4} roughness={0.5} /></mesh>
        <mesh position={[0, 11.4, 0]} ref={(m) => (lights.current[0] = m)}><sphereGeometry args={[0.16, 8, 8]} /><meshBasicMaterial color="#ff3b3b" toneMapped={false} /></mesh>
      </group>
    </group>
  );
}
