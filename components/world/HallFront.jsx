'use client';
// R51：主館正面外觀 — 招牌「毛孩紀念館」、淺色石階、左右對稱圓形小樹盆栽、復古燈柱、發光貓掌印地燈、矮花槽、木長櫈。
// 全部簡單低多邊形（InstancedMesh）；夜晚發光用 glow 貼圖／MeshBasic，唔使真光源。
import * as THREE from 'three';
import { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { HALL, DOOR } from '../hall/layout';
import { canvasTex, glowTex, woodTex, rng } from '../hall/textures';

const FZ = HALL.Z_FRONT + 0.43;                 // 外牆正面
const night = (e) => (e ? Math.min(1, e.wNight + e.wDusk * 0.9 + e.gloom * 0.5) : 0);
const WOOD = { color: '#7a5233', roughness: 0.7 };

function Inst({ count, fill, children, ...rest }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
      const col = fill(o, i); o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix); if (col) ref.current.setColorAt(i, c.set(col));
    }
    ref.current.instanceMatrix.needsUpdate = true; if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false} {...rest}>{children}</instancedMesh>;
}

const pawTex = () => canvasTex(128, 128, (g, w, h) => {
  const draw = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fill(); };
  g.fillStyle = '#ffcf8a'; draw(64, 84, 26, 21);
  draw(26, 56, 11, 15, -0.4); draw(48, 34, 11, 15, -0.12); draw(80, 34, 11, 15, 0.12); draw(102, 56, 11, 15, 0.4);
}, { aniso: 4 });

export default function HallFront({ envRef }) {
  const glow = useMemo(() => glowTex('rgba(255,205,130,1)', 'rgba(255,170,80,0)'), []);
  const paw = useMemo(() => pawTex(), []);
  const signTex = useMemo(() => canvasTex(1024, 220, (g, w, h) => {
    g.fillStyle = '#2b1a10'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d9a93a'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24);
    g.strokeStyle = 'rgba(217,169,58,0.5)'; g.lineWidth = 3; g.strokeRect(28, 28, w - 56, h - 56);
    g.fillStyle = '#ffd27a'; g.font = '700 128px "Noto Serif TC","PMingLiU","Songti TC",serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(255,190,90,0.7)'; g.shadowBlur = 14; g.fillText('毛孩紀念館', w / 2, h / 2 + 8);
  }), []);
  const wood = useMemo(() => woodTex('#6b4a2a', [1, 1]), []);
  const beigeStone = useMemo(() => woodTex('#e4dac6', [2, 1]), []);
  const sm = useRef(), halo = useRef(), lampM = useRef(), lampH = useRef(), pawM = useRef(), pawH = useRef();
  const flowers = useMemo(() => { const r = rng(51), out = []; for (const sx of [-1, 1]) for (let i = 0; i < 16; i++) out.push([sx * (4.2 + (i % 8) * 0.46 + r() * 0.12), 0.5 + r() * 0.08, FZ + 0.18 + (i < 8 ? -0.02 : 0.14) + r() * 0.04, r() < 0.55 ? '#ffb3cf' : '#fffaf2']); return out; }, []);
  const paws = useMemo(() => Array.from({ length: 13 }, (_, i) => ({ x: (i % 2 ? 0.55 : -0.55), z: FZ + 2.4 + i * 1.55, r: (i % 2 ? -0.18 : 0.18) })), []);
  useFrame(() => {
    const n = night(envRef.current);
    if (sm.current) sm.current.color.setScalar(1 + n * 0.35);
    if (halo.current) halo.current.opacity = n * 0.75;
    if (lampM.current) lampM.current.color.set('#efe6d0').lerp(new THREE.Color('#ffd27a'), n);
    if (lampH.current) lampH.current.opacity = n * 0.85;
    if (pawM.current) pawM.current.opacity = 0.42 + n * 0.58;
    if (pawH.current) pawH.current.opacity = n * 0.55;
  });
  const TX = 3.4, LX = 4.5;
  return (
    <group>
      {/* 招牌「毛孩紀念館」：門口上方正中，暖金字＋夜晚柔和背光 */}
      <mesh position={[0, 6.0, FZ + 0.06]}><boxGeometry args={[6.8, 1.4, 0.12]} /><meshStandardMaterial color="#3a2616" roughness={0.6} /></mesh>
      <mesh position={[0, 6.0, FZ + 0.125]}><planeGeometry args={[6.6, 1.42]} /><meshBasicMaterial ref={sm} map={signTex} toneMapped={false} /></mesh>
      <sprite position={[0, 6.0, FZ + 0.3]} scale={[10.5, 3.6, 1]}><spriteMaterial ref={halo} map={glow} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
      {/* 淺色石階（兩級） */}
      <mesh position={[0, 0.07, FZ + 0.55]}><boxGeometry args={[DOOR.w + 1.6, 0.14, 1.1]} /><meshStandardMaterial map={beigeStone} color="#f3ecdc" roughness={0.85} /></mesh>
      <mesh position={[0, 0.035, FZ + 1.2]}><boxGeometry args={[DOOR.w + 2.6, 0.08, 0.5]} /><meshStandardMaterial map={beigeStone} color="#f3ecdc" roughness={0.85} /></mesh>
      {/* 兩盆圓形小樹盆栽（左右對稱） */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * TX, 0, FZ + 1.3]}>
          <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.38, 0.3, 0.6, 10]} /><meshStandardMaterial color="#e7d6bd" roughness={0.8} /></mesh>
          <mesh position={[0, 0.61, 0]}><cylinderGeometry args={[0.4, 0.4, 0.06, 10]} /><meshStandardMaterial color="#c9b595" roughness={0.8} /></mesh>
          <mesh position={[0, 0.95, 0]}><cylinderGeometry args={[0.05, 0.07, 0.7, 6]} /><meshStandardMaterial color="#5a3d22" roughness={0.9} /></mesh>
          <mesh position={[0, 1.55, 0]}><icosahedronGeometry args={[0.62, 1]} /><meshStandardMaterial color="#5fae63" roughness={0.85} flatShading /></mesh>
        </group>
      ))}
      {/* 復古燈柱（左右各一） */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * LX, 0, FZ + 2.3]}>
          <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.2, 0.26, 0.24, 8]} /><meshStandardMaterial color="#2a2a2e" metalness={0.7} roughness={0.45} /></mesh>
          <mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.05, 0.07, 3.0, 8]} /><meshStandardMaterial color="#2a2a2e" metalness={0.7} roughness={0.45} /></mesh>
          <mesh position={[0, 3.2, 0]}><boxGeometry args={[0.36, 0.5, 0.36]} /><meshBasicMaterial ref={s < 0 ? lampM : undefined} color="#efe6d0" toneMapped={false} /></mesh>
          <mesh position={[0, 3.55, 0]}><coneGeometry args={[0.34, 0.26, 4]} /><meshStandardMaterial color="#2a2a2e" metalness={0.7} roughness={0.45} /></mesh>
          <mesh position={[0, 2.95, 0]}><boxGeometry args={[0.4, 0.06, 0.4]} /><meshStandardMaterial color="#2a2a2e" metalness={0.7} roughness={0.45} /></mesh>
          <sprite position={[0, 3.2, 0]} scale={[3.4, 3.4, 1]}><spriteMaterial ref={s < 0 ? lampH : undefined} map={glow} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
        </group>
      ))}
      {/* 發光貓掌印地燈：由主步道一路帶到門口 */}
      <Inst count={paws.length} fill={(o, i) => { const p = paws[i]; o.position.set(p.x, 0.075, p.z); o.rotation.set(-Math.PI / 2, 0, p.r); o.scale.setScalar(0.5); }}><planeGeometry args={[1, 1]} /><meshBasicMaterial ref={pawM} map={paw} transparent opacity={0.45} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-2} /></Inst>
      <Inst count={paws.length} fill={(o, i) => { const p = paws[i]; o.position.set(p.x, 0.07, p.z); o.rotation.set(-Math.PI / 2, 0, 0); o.scale.setScalar(1.6); }}><planeGeometry args={[1, 1]} /><meshBasicMaterial ref={pawH} map={glow} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></Inst>
      {/* 外牆底部矮花槽（左右各一排）＋粉紅／白色小花 */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 6.0, 0.22, FZ + 0.26]}><boxGeometry args={[3.9, 0.44, 0.5]} /><meshStandardMaterial map={wood} color="#caa57a" roughness={0.75} /></mesh>
          <mesh position={[s * 6.0, 0.45, FZ + 0.26]}><boxGeometry args={[3.7, 0.04, 0.4]} /><meshStandardMaterial color="#4b3526" roughness={1} /></mesh>
        </group>
      ))}
      <Inst count={flowers.length} fill={(o, i) => { const f = flowers[i]; o.position.set(f[0], f[1] + 0.06, f[2] - 0.1 + (i % 3) * 0.07); o.scale.setScalar(0.085); return f[3]; }}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial roughness={0.7} flatShading /></Inst>
      <Inst count={flowers.length} fill={(o, i) => { const f = flowers[i]; o.position.set(f[0] + 0.1, f[1] - 0.02, f[2] - 0.05); o.scale.set(0.2, 0.1, 0.2); return '#4f9a56'; }}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial roughness={0.9} flatShading /></Inst>
      {/* 門口側邊木長櫈 */}
      <group position={[6.2, 0, FZ + 1.5]}>
        <mesh position={[0, 0.46, 0]}><boxGeometry args={[1.9, 0.08, 0.5]} /><meshStandardMaterial {...WOOD} /></mesh>
        <mesh position={[0, 0.82, -0.22]} rotation-x={-0.12}><boxGeometry args={[1.9, 0.4, 0.06]} /><meshStandardMaterial {...WOOD} /></mesh>
        {[-0.8, 0.8].map((x) => (<mesh key={x} position={[x, 0.22, 0]}><boxGeometry args={[0.08, 0.44, 0.44]} /><meshStandardMaterial color="#4a3018" roughness={0.8} /></mesh>))}
      </group>
    </group>
  );
}
