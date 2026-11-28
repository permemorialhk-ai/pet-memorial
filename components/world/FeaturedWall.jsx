'use client';
// 思念之光牆：大廳盡頭（沿中央走廊一直望到），展示裝飾等級最高、點燈最多嘅 3 位毛孩。
// 另有一條通往它嘅紅地毯，同兩側貼牆長廊形成清晰嘅中軸。
import * as THREE from 'three';
import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import GrandFrame from './GrandFrame';
import { canvasTex } from '../hall/textures';
import { FEATURED, HALL } from '../hall/layout';
import { DECO_LEVELS } from '../../lib/gifts';

const GOLD = { color: '#d9ae55', metalness: 0.95, roughness: 0.34, envMapIntensity: 0.9 };
const TINT = ['#ffe2a8', '#cfe0ff', '#ffc766', '#8fe8ff'];

function bannerTex() {
  return canvasTex(1536, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a1a0e'); gr.addColorStop(1, '#130b06');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d9ae55'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    g.strokeStyle = 'rgba(217,174,85,.45)'; g.lineWidth = 2; g.strokeRect(24, 24, w - 48, h - 48);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffe9bd'; g.font = '700 112px "Noto Serif TC","PMingLiU","Songti TC",serif'; g.fillText('思 念 之 光 牆', w / 2, h / 2 - 22);
    g.fillStyle = '#d9ae55'; g.font = '500 40px "Noto Serif TC","PMingLiU",serif'; g.fillText('FEATURED SHOWCASE  ·  永遠被愛嘅你', w / 2, h - 58);
  });
}
function carpetTex() {
  // 典雅極簡：墨酒紅絨毯 + 雙線金邊（珍珠點）+ 中軸柔光束與菱形點綴；沿長度方向無縫重複
  return canvasTex(256, 1024, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, '#1f0b11'); bg.addColorStop(0.5, '#3b1420'); bg.addColorStop(1, '#1f0b11');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,225,190,0.045)' : 'rgba(0,0,0,0.10)'; g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); }   // 絨毛質感
    // 中軸光束
    const beam = g.createLinearGradient(w / 2 - 54, 0, w / 2 + 54, 0);
    beam.addColorStop(0, 'rgba(255,214,140,0)'); beam.addColorStop(0.5, 'rgba(255,214,140,0.16)'); beam.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = beam; g.fillRect(w / 2 - 54, 0, 108, h);
    g.strokeStyle = 'rgba(232,200,130,0.55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
    for (let y = 64; y < h; y += 128) {                                   // 菱形點綴＋兩旁小點
      g.fillStyle = '#e8c882'; g.beginPath(); g.moveTo(w / 2, y - 13); g.lineTo(w / 2 + 8, y); g.lineTo(w / 2, y + 13); g.lineTo(w / 2 - 8, y); g.closePath(); g.fill();
      g.fillStyle = 'rgba(232,200,130,0.7)'; for (const dy of [-36, 36]) { g.beginPath(); g.arc(w / 2, y + dy, 2.4, 0, 7); g.fill(); }
    }
    // 雙線金邊
    g.strokeStyle = '#d9ae55'; g.lineWidth = 6; g.beginPath(); g.moveTo(11, 0); g.lineTo(11, h); g.moveTo(w - 11, 0); g.lineTo(w - 11, h); g.stroke();
    g.strokeStyle = 'rgba(217,174,85,0.65)'; g.lineWidth = 2; g.beginPath(); g.moveTo(26, 0); g.lineTo(26, h); g.moveTo(w - 26, 0); g.lineTo(w - 26, h); g.stroke();
    g.fillStyle = 'rgba(232,200,130,0.8)'; for (let y = 16; y < h; y += 32) { g.beginPath(); g.arc(18.5, y, 1.8, 0, 7); g.arc(w - 18.5, y, 1.8, 0, 7); g.fill(); }
  });
}

export default function FeaturedWall({ list, onPick }) {
  const banner = useMemo(bannerTex, []);
  const carpet = useMemo(() => { const t = carpetTex(); t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 6); return t; }, []);
  const { z, y, xs } = FEATURED;
  const order = [1, 0, 2];                                   // 版位：左＝第 2、中＝第 1、右＝第 3
  return (
    <group>
      {/* 中軸紅地毯：由入口一路通到思念之光牆 */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.034, (HALL.Z_FRONT - 1 + z + 2.4) / 2]}>
        <planeGeometry args={[2.6, HALL.Z_FRONT - 1 - (z + 2.4)]} /><meshStandardMaterial map={carpet} roughness={0.9} metalness={0} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      {/* 深色絲絨背幕：遮住窗外景色，令相框更突出 */}
      <mesh position={[0, 4.0, z - 0.12]}><boxGeometry args={[15.9, 8.2, 0.05]} /><meshStandardMaterial color="#2a0e16" roughness={0.95} metalness={0} /></mesh>
      <mesh position={[0, 4.0, z - 0.085]}><boxGeometry args={[15.9, 0.06, 0.03]} /><meshStandardMaterial {...GOLD} /></mesh>
      {/* 展臺 */}
      <mesh position={[0, 0.09, z + 1.15]}><boxGeometry args={[14.2, 0.18, 2.3]} /><meshStandardMaterial color="#1d1510" roughness={0.45} metalness={0.2} envMapIntensity={0.8} /></mesh>
      <mesh position={[0, 0.2, z + 2.3]}><boxGeometry args={[14.2, 0.04, 0.06]} /><meshStandardMaterial {...GOLD} /></mesh>
      {/* 標題橫匾 */}
      <mesh position={[0, 6.55, z + 0.06]}><planeGeometry args={[7.2, 1.2]} /><meshBasicMaterial map={banner} toneMapped={false} /></mesh>
      <mesh position={[0, 6.55, z + 0.02]}><boxGeometry args={[7.3, 1.3, 0.06]} /><meshStandardMaterial {...GOLD} /></mesh>
      {order.map((idx, k) => {
        const pet = list?.[idx]; if (!pet) return null;
        const mid = k === 1, lv = DECO_LEVELS[pet.level] || DECO_LEVELS[0];
        return (
          <GrandFrame key={pet.slot} pet={pet} rotY={0} sway={false} tint={TINT[pet.level] || TINT[2]} onClick={() => onPick(pet.slot)}
            scale={mid ? 0.98 : 0.72} position={[xs[k], mid ? y + 0.15 : y - 0.35, z + (mid ? 0.9 : 0.7)]}
            sub={`${lv.short} · 點燈 ${pet.lights}`} />
        );
      })}
    </group>
  );
}
