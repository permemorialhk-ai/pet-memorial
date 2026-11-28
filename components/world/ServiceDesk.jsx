'use client';
// 1F 服務台：木製接待櫃枱＋小燭台＋一盆植物，櫃面細枱牌「服務台」。
// 玩家行近（DESK_HINT_DIST 內）櫃枱上面浮現「撳一下了解更多」，撳櫃枱先彈出「服務台」視窗；行遠就消失。位置喺 layout.js 嘅 DESK 常數，容易改。
import { useMemo, useRef } from 'react';
import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { canvasTex } from '../hall/textures';
import { DESK, DESK_HINT_DIST } from '../hall/layout';

const WOOD = { color: '#7a5230', roughness: 0.62, metalness: 0.05 };
const DARK = { color: '#4d321c', roughness: 0.7 };
const BRASS = { color: '#c9a15a', roughness: 0.35, metalness: 0.7 };
const SERIF = '"Noto Serif TC","PMingLiU","Songti TC",serif';
const SOFT = '"Noto Sans TC","PingFang HK","Microsoft JhengHei",sans-serif';
const signTex = () => canvasTex(512, 224, (g, w, h) => {      // 櫃面細枱牌：暖米色圓角牌、柔和字體
  g.fillStyle = '#f3e6cc'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 38); g.fill();
  g.strokeStyle = '#c9a15a'; g.lineWidth = 5; g.beginPath(); g.roundRect(18, 18, w - 36, h - 36, 28); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#6a4727'; g.font = `500 98px ${SOFT}`; g.fillText('服務台', w / 2, h / 2 + 6);
});
const hintTex = () => canvasTex(512, 112, (g, w, h) => {
  g.fillStyle = 'rgba(40,26,14,0.82)'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 50); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffeccb'; g.font = `500 54px ${SOFT}`; g.fillText('撳一下了解更多', w / 2, h / 2 + 3);
});

export default function ServiceDesk({ avatarRef, onOpen }) {
  const sign = useMemo(() => signTex(), []), hintT = useMemo(() => hintTex(), []);
  const flame = useRef(), hint = useRef(), hm = useRef(), vis = useRef(0);
  const { x, z, rotY } = DESK;
  useFrame((st, dt) => {
    if (flame.current) flame.current.scale.setScalar(1 + Math.sin(st.clock.elapsedTime * 9) * 0.08);
    const a = avatarRef?.current;
    const want = a && Math.hypot(a.x - x, a.z - z) < DESK_HINT_DIST ? 1 : 0;      // 行近出現、行遠消失
    vis.current += (want - vis.current) * Math.min(1, dt * 6);
    if (hm.current) hm.current.opacity = vis.current;
    if (hint.current) { hint.current.visible = vis.current > 0.02; hint.current.position.y = 1.72 + Math.sin(st.clock.elapsedTime * 2) * 0.03; }
  });
  const open = (e) => { if (e.delta > 6) return; e.stopPropagation(); onOpen?.(); };
  return (
    <group position={[x, 0, z]} rotation-y={rotY} onClick={open} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
      {/* 櫃枱 */}
      <mesh position={[0, 0.5, 0]}><boxGeometry args={[2.0, 1.0, 0.7]} /><meshStandardMaterial {...WOOD} /></mesh>
      <mesh position={[0, 1.03, 0.04]}><boxGeometry args={[2.16, 0.07, 0.86]} /><meshStandardMaterial {...DARK} /></mesh>
      {[-0.62, 0, 0.62].map((px) => (<mesh key={px} position={[px, 0.5, 0.352]}><boxGeometry args={[0.52, 0.7, 0.02]} /><meshStandardMaterial color="#8d6339" roughness={0.6} /></mesh>))}
      <mesh position={[0, 0.06, 0.02]}><boxGeometry args={[2.1, 0.12, 0.78]} /><meshStandardMaterial {...DARK} /></mesh>
      {/* 小燭台（左） */}
      <group position={[-0.6, 1.065, 0.05]}>
        <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.09, 0.11, 0.04, 20]} /><meshStandardMaterial {...BRASS} /></mesh>
        <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.02, 0.03, 0.12, 12]} /><meshStandardMaterial {...BRASS} /></mesh>
        <mesh position={[0, 0.22, 0]}><cylinderGeometry args={[0.032, 0.032, 0.14, 14]} /><meshStandardMaterial color="#fff3dc" roughness={0.8} /></mesh>
        <mesh ref={flame} position={[0, 0.34, 0]}><sphereGeometry args={[0.035, 12, 12]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} /></mesh>
        <pointLight position={[0, 0.4, 0]} intensity={0.7} distance={3} color="#ffcf88" />
      </group>
      {/* 盆栽（右） */}
      <group position={[0.65, 1.065, 0.05]}>
        <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.15, 0.11, 0.24, 18]} /><meshStandardMaterial color="#b46a45" roughness={0.8} /></mesh>
        <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.14, 0.14, 0.02, 18]} /><meshStandardMaterial color="#3b2a1a" roughness={1} /></mesh>
        {[[0, 0.42, 0, 0.17], [0.1, 0.36, 0.05, 0.12], [-0.1, 0.38, -0.04, 0.13], [0.02, 0.52, -0.03, 0.1]].map(([px, py, pz, r], i) => (<mesh key={i} position={[px, py, pz]}><sphereGeometry args={[r, 12, 10]} /><meshStandardMaterial color={i % 2 ? '#4f8a45' : '#3e7a3a'} roughness={0.9} /></mesh>))}
      </group>
      {/* 櫃面細枱牌「服務台」（高度約同燭台） */}
      <group position={[0, 1.065, 0.14]} rotation-x={-0.2}>
        <mesh position={[0, 0.115, 0]}><boxGeometry args={[0.5, 0.23, 0.02]} /><meshStandardMaterial {...DARK} /></mesh>
        <mesh position={[0, 0.115, 0.012]}><planeGeometry args={[0.48, 0.21]} /><meshBasicMaterial map={sign} toneMapped={false} /></mesh>
      </group>
      {/* 行近先浮現嘅提示 */}
      <Billboard ref={hint} position={[0, 1.72, 0]} visible={false}>
        <mesh><planeGeometry args={[1.3, 0.285]} /><meshBasicMaterial ref={hm} map={hintT} transparent opacity={0} depthWrite={false} toneMapped={false} /></mesh>
      </Billboard>
    </group>
  );
}
