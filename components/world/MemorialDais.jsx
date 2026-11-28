'use client';
// 追思畫架：Lift 入口左側角落，保留原角度。正常落地木畫架＋思念之光相框＋銅名牌；不加懸浮裝飾。
import { useMemo } from 'react';
import { DAIS, rotLocal } from '../hall/layout';
import { canvasTex } from '../hall/textures';
import GrandFrame from './GrandFrame';

const GOLD = { color: '#c8a05a', metalness: 1, roughness: 0.28, envMapIntensity: 1.3 };
const WOOD = { color: '#5a3820', roughness: 0.55, metalness: 0.05, envMapIntensity: 0.7 };

function plaqueTex() {
  return canvasTex(256, 64, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e8c56a'); gr.addColorStop(1, '#a8803a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(60,36,12,.7)'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#2a1a0c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 30px "Noto Serif TC","PMingLiU",serif'; g.fillText('思念之光', w / 2, h / 2);
  });
}

const K = 1.05;  // 原細畫架基礎尺寸 × 1.5；保持正常落地比例

export default function MemorialDais({ pet, onPick, xmas }) {
  const { x, z, rotY } = DAIS;
  const plaque = useMemo(plaqueTex, []);
  // 畫架周圍不再生成蠟燭、螢火蟲或節日懸浮光點。
  return (
    <group>
      <group position={[x, 0, z]} rotation-y={rotY} scale={K}>
        {/* 畫架：兩條前腳向外微張＋一條後撐腳＋橫木 */}
        {[-1, 1].map((s) => (<mesh key={s} position={[s * 0.38, 0.8, 0.05]} rotation-z={s * 0.05} rotation-x={-0.06}><boxGeometry args={[0.05, 1.62, 0.05]} /><meshStandardMaterial {...WOOD} /></mesh>))}
        <mesh position={[0, 0.8, -0.35]} rotation-x={0.28}><boxGeometry args={[0.05, 1.7, 0.05]} /><meshStandardMaterial {...WOOD} /></mesh>
        <mesh position={[0, 0.52, 0.04]}><boxGeometry args={[0.86, 0.04, 0.06]} /><meshStandardMaterial {...WOOD} /></mesh>
        <mesh position={[0, 1.7, 0.03]}><boxGeometry args={[0.86, 0.045, 0.06]} /><meshStandardMaterial {...WOOD} /></mesh>
        <mesh position={[0, 1.735, 0.03]}><boxGeometry args={[0.2, 0.03, 0.07]} /><meshStandardMaterial {...GOLD} /></mesh>
        {/* 承托相框嘅小托盤＋黃銅邊 */}
        <mesh position={[0, 0.62, 0.12]}><boxGeometry args={[0.8, 0.035, 0.2]} /><meshStandardMaterial {...WOOD} /></mesh>
        <mesh position={[0, 0.646, 0.222]}><boxGeometry args={[0.8, 0.022, 0.012]} /><meshStandardMaterial {...GOLD} /></mesh>
        <mesh position={[0, 0.5, 0.075]}><planeGeometry args={[0.3, 0.075]} /><meshBasicMaterial map={plaque} toneMapped={false} /></mesh>
        {/* 思念之光相框（可撳）*/}
        {pet && <GrandFrame pet={pet} position={[0, 1.17, 0.1]} rotY={0} scale={0.24} sway={false} tint="#ffe2a8" plate={false} onClick={() => onPick?.(pet.slot)} />}
      </group>
    </group>
  );
}
