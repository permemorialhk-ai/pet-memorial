'use client';
// 思念樹：尾段側邊嘅休息角。樹冠嘅光全部係發光貼圖（GlowPoints，一個 draw call），唔加真光源。
// 訪客可以掛心願卡：撳樹打開寫卡視窗；最新 24 張卡以 InstancedMesh 掛喺樹冠下。
import * as THREE from 'three';
import { useMemo } from 'react';
import { canvasTex, rng } from '../hall/textures';
import { WISHTREE } from '../hall/layout';
import { Inst } from './util';
import { GlowPoints } from './Candles';

export default function WishTree({ cards = [], onTree }) {
  const { x, z } = WISHTREE;
  const sign = useMemo(() => canvasTex(512, 160, (g, w, h) => {
    g.fillStyle = '#2a1a0e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a15a'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffe9bd'; g.font = '700 58px "Noto Serif TC",serif'; g.fillText('思 念 樹', w / 2, 58);
    g.fillStyle = '#d9bd84'; g.font = '500 32px "Noto Serif TC",serif'; g.fillText('撳一下，掛上你的心願卡', w / 2, 118);
  }), []);
  // 樹冠光點：金／粉／淺藍，慢閃，加少量輕飄
  const glow = useMemo(() => {
    const R = rng(33), out = [{ x, y: 3.4, z, s: 5.2, c: '#7fe0c8', a: 0.1, f: 0.6 }];
    const pal = ['#ffd98a', '#ffc2d6', '#bfe6ff', '#ffe9b0'];
    for (let i = 0; i < 70; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 1.9, y = 2.5 + R() * 2.0; out.push({ x: x + Math.cos(a) * r, y, z: z + Math.sin(a) * r, s: 0.16 + R() * 0.2, c: pal[(R() * 4) | 0], a: 0.55, f: 0.8 + R() * 2.2, ph: R() * 6, d: R() < 0.3 ? 0.15 : 0 }); }
    return out;
  }, [x, z]);
  const n = Math.min(24, cards.length);
  const pos = useMemo(() => { const R = rng(7); return Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 6.283 + R() * 0.2, r = 1.0 + R() * 0.9; return { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, y: 2.0 + R() * 0.6, a }; }); }, [x, z]);
  const tint = ['#f6e3b4', '#ffd0d8', '#cfe8ff', '#fff3c4'];
  return (
    <group>
      {/* 樹身＋樹冠（低多邊形） */}
      <group onClick={onTree ? (e) => { if (e.delta > 6) return; e.stopPropagation(); onTree(); } : undefined}
        onPointerOver={onTree ? () => (document.body.style.cursor = 'pointer') : undefined} onPointerOut={() => (document.body.style.cursor = '')}>
        <mesh position={[x, 0.07, z]}><cylinderGeometry args={[1.0, 1.1, 0.14, 20]} /><meshStandardMaterial color="#8a8277" roughness={0.9} /></mesh>
        <mesh position={[x, 1.2, z]}><cylinderGeometry args={[0.13, 0.26, 2.3, 8]} /><meshStandardMaterial color="#5a3d22" roughness={0.9} /></mesh>
        {[[0, 3.5, 0, 1.55], [-0.9, 3.1, 0.5, 1.0], [0.9, 3.2, -0.4, 1.05], [0.2, 4.3, 0.2, 1.0], [-0.4, 3.0, -0.9, 0.9]].map(([dx, dy, dz, r], i) => (
          <mesh key={i} position={[x + dx, dy, z + dz]}><icosahedronGeometry args={[r, 1]} /><meshStandardMaterial color="#2f6b5c" roughness={0.9} emissive="#1a4a40" emissiveIntensity={0.35} flatShading /></mesh>
        ))}
        {/* 看不見嘅點擊範圍 */}
        <mesh position={[x, 2.6, z]} visible={false}><cylinderGeometry args={[1.6, 1.6, 4.4, 8]} /><meshBasicMaterial /></mesh>
      </group>
      {/* 心願卡：細紙卡＋短繩 */}
      {n > 0 && (<>
        <Inst key={'c' + n} count={n} fill={(o, i) => { const p = pos[i]; o.position.set(p.x, p.y, p.z); o.rotation.set(0, -p.a + Math.PI / 2, 0.08 * Math.sin(i * 2.3)); o.scale.set(0.17, 0.26, 0.012); return tint[i % 4]; }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial roughness={0.8} emissive="#5a4630" emissiveIntensity={0.35} /></Inst>
        <Inst key={'s' + n} count={n} fill={(o, i) => { const p = pos[i]; o.position.set(p.x, p.y + 0.3, p.z); o.scale.set(0.008, 0.34, 0.008); }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#c9a15a" /></Inst>
      </>)}
      <GlowPoints pts={glow} />
      {/* 牌子（面向走廊 +x） */}
      <group position={[x + 1.5, 0, z + 1.2]} rotation-y={0.9}>
        <mesh position={[0, 0.5, 0]}><boxGeometry args={[0.06, 1.0, 0.06]} /><meshStandardMaterial color="#5a3d22" /></mesh>
        <mesh position={[0, 1.15, 0]}><planeGeometry args={[0.9, 0.28]} /><meshBasicMaterial map={sign} toneMapped={false} /></mesh>
      </group>
    </group>
  );
}
