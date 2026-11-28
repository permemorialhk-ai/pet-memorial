'use client';
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CHAPEL, SHRINE_STANDS, rotLocal } from '../hall/layout';
import { GlowPoints } from './Candles';
import { canvasTex, rng, washTex, woodTex, glowTex } from '../hall/textures';
import { Inst, BRASS } from './util';
import { Detail, useLodFactor } from './Lod';

const C = CHAPEL, CX = (C.x0 + C.x1) / 2, CZ = (C.z0 + C.z1) / 2, L = C.x1 - C.x0, W = C.z1 - C.z0, WH = C.h, RISE = C.ridge - C.h;
const GLASS = ['#2a5fd0', '#d12b35', '#f0c030', '#2fa05a'];   // R51：外牆彩色玻璃只用藍／紅／金／綠
const PAL = ['#d92b3a', '#2a6fd6', '#f2c230', '#2fa66a', '#8a3fc7', '#f07a2a', '#35b6d6'];

function stainedTex(seed, arch = true, pal = PAL) {
  return canvasTex(128, 352, (g, w, h) => {
    const r = rng(seed); g.clearRect(0, 0, w, h);
    g.save(); g.beginPath();
    if (arch) { g.moveTo(4, h - 4); g.lineTo(4, 70); g.arc(w / 2, 70, w / 2 - 4, Math.PI, 0); g.lineTo(w - 4, h - 4); g.closePath(); } else g.rect(4, 4, w - 8, h - 8);
    g.clip();
    const cell = 22;
    for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) {
      const hue = pal[Math.floor(r() * pal.length)], band = Math.abs(((y / h) - 0.5)) < 0.18 ? 0.25 : 0;
      g.fillStyle = hue; g.globalAlpha = 0.85 - band * 0.3; g.beginPath(); g.moveTo(x + cell / 2, y); g.lineTo(x + cell, y + cell / 2); g.lineTo(x + cell / 2, y + cell); g.lineTo(x, y + cell / 2); g.closePath(); g.fill();
      g.globalAlpha = 1; g.strokeStyle = '#1a1410'; g.lineWidth = 2.4; g.stroke();
    }
    g.globalAlpha = 1; g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(w / 2, h * 0.38, 20, 0, 7); g.fill();     // 中央光暈（聖像位置）
    g.strokeStyle = '#1a1410'; g.lineWidth = 3; g.stroke(); g.restore();
    g.strokeStyle = '#2a2420'; g.lineWidth = 6; g.beginPath(); if (arch) { g.moveTo(4, h - 4); g.lineTo(4, 70); g.arc(w / 2, 70, w / 2 - 4, Math.PI, 0); g.lineTo(w - 4, h - 4); g.closePath(); } else g.rect(4, 4, w - 8, h - 8); g.stroke();
  });
}
function roseTex(pal = PAL) {
  return canvasTex(512, 512, (g, w) => {
    const r = rng(9); g.clearRect(0, 0, w, w); g.translate(w / 2, w / 2);
    g.save(); g.beginPath(); g.arc(0, 0, w / 2 - 6, 0, 7); g.clip(); g.fillStyle = '#10161f'; g.fillRect(-w, -w, 2 * w, 2 * w);
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 12 * (ring + 1); i++) {
      const n = 12 * (ring + 1), a0 = (i / n) * 6.283, a1 = ((i + 1) / n) * 6.283, r0 = 30 + ring * 75, r1 = 105 + ring * 75;
      g.fillStyle = pal[(i + ring) % pal.length]; g.globalAlpha = 0.95; g.beginPath(); g.arc(0, 0, r1, a0, a1); g.arc(0, 0, r0, a1, a0, true); g.closePath(); g.fill();
      g.globalAlpha = 1; g.strokeStyle = '#161210'; g.lineWidth = 3; g.stroke();
    }
    g.fillStyle = '#fff2c0'; g.beginPath(); g.arc(0, 0, 32, 0, 7); g.fill(); g.restore();
    g.strokeStyle = '#2a2420'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, w / 2 - 8, 0, 7); g.stroke();
  });
}
const tileTex = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d9d2c4'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#c9c1b2' : '#e3ddd0'; g.fillRect(x * 64, y * 64, 64, 64); } g.strokeStyle = '#a79f90'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); }, { repeat: [L / 3, W / 3] });


// R51：教堂正面外觀 — 大圓形玫瑰窗、兩側各 3 個尖拱彩色玻璃窗（貼圖）、屋頂金色十字架、深木色拱門；夜晚玻璃由內透光（glow 貼圖，無真光源）
function Facade({ envRef }) {
  const tex = useMemo(() => [0, 1, 2].map((i) => stainedTex(31 + i, true, GLASS)), []);
  const rose = useMemo(() => roseTex(GLASS), []);
  const glow = useMemo(() => glowTex('rgba(255,214,140,1)', 'rgba(255,190,100,0)'), []);
  const wood = useMemo(() => woodTex('#4b2e1a', [0.5, 0.5]), []);
  const arch = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(-2.8, 0); s.lineTo(-2.8, 3.0); s.absarc(0, 3.0, 2.8, Math.PI, 0, true); s.lineTo(2.8, 0); s.lineTo(2.5, 0); s.lineTo(2.5, 3.0); s.absarc(0, 3.0, 2.5, 0, Math.PI, false); s.lineTo(-2.5, 0); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 20 });
  }, []);
  const transom = useMemo(() => { const s = new THREE.Shape(), a = Math.asin(1.2 / 2.5); s.moveTo(-2.19, 4.2); s.absarc(0, 3.0, 2.5, Math.PI - a, a, true); s.closePath(); return new THREE.ShapeGeometry(s, 20); }, []);
  const mats = useRef([]), halos = useRef([]);
  useFrame(() => {
    const e = envRef.current; if (!e) return;
    const n = Math.min(1, e.wNight + e.wDusk * 0.9 + e.gloom * 0.5);
    mats.current.forEach((m) => m && m.color.setScalar(0.86 + 0.34 * n));
    halos.current.forEach((m) => { if (m) m.opacity = n * 0.55; });
  });
  const gm = (i) => (m) => { mats.current[i] = m; }, hm = (i) => (m) => { halos.current[i] = m; };
  const wx = [C.x0 + 5.55, C.x0 + 10.95, C.x0 + 16.35];
  const goldM = { color: '#e8b830', metalness: 0.8, roughness: 0.3, emissive: '#b07a10', emissiveIntensity: 0.55 };
  const HaloSprite = ({ p, sc, i }) => (<sprite position={p} scale={sc}><spriteMaterial ref={hm(i)} map={glow} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>);
  return (
    <group>
      {/* 兩側外牆：各 3 個高身尖拱窗 */}
      {[0, 1].map((side) => wx.map((x, k) => {
        const z = side ? C.z1 + 0.5 + 0.015 : C.z0 - 0.5 - 0.015;
        return (
          <group key={side + '_' + k}>
            <mesh position={[x, 3.9, z]} rotation-y={side ? 0 : Math.PI}><planeGeometry args={[1.46, 4.0]} /><meshBasicMaterial ref={gm(side * 3 + k)} map={tex[k]} transparent alphaTest={0.05} toneMapped={false} /></mesh>
            <HaloSprite p={[x, 3.9, z + (side ? 0.1 : -0.1)]} sc={[3.2, 5.2, 1]} i={side * 3 + k} />
          </group>);
      }))}
      {/* 正面三角牆下方：大圓形玫瑰窗 */}
      <mesh position={[C.x1 + 0.53, 8.6, CZ]} rotation-y={Math.PI / 2}><circleGeometry args={[1.5, 40]} /><meshBasicMaterial ref={gm(6)} map={rose} transparent alphaTest={0.05} toneMapped={false} /></mesh>
      <HaloSprite p={[C.x1 + 0.65, 8.6, CZ]} sc={[5.2, 5.2, 1]} i={6} />
      {/* 深木色拱門 */}
      <group position={[C.x1 + 0.53, 0, CZ]} rotation-y={Math.PI / 2}>
        <mesh geometry={arch}><meshStandardMaterial map={wood} color="#d6a070" roughness={0.65} /></mesh>
        <mesh geometry={transom} position={[0, 0, 0.02]}><meshStandardMaterial map={wood} color="#c28a58" roughness={0.7} side={THREE.DoubleSide} /></mesh>
      </group>
      {/* 屋頂尖：金色十字架 */}
      <group position={[C.x1 + 0.1, C.ridge + 0.2, CZ]}>
        <mesh position={[0, 1.15, 0]}><boxGeometry args={[0.22, 2.3, 0.22]} /><meshStandardMaterial {...goldM} /></mesh>
        <mesh position={[0, 1.65, 0]}><boxGeometry args={[0.22, 0.22, 1.4]} /><meshStandardMaterial {...goldM} /></mesh>
        <sprite position={[0, 1.6, 0]} scale={[3.2, 3.2, 1]}><spriteMaterial map={glow} transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
      </group>
    </group>
  );
}

export default function Chapel({ envRef }) {
  const glowPts = useMemo(() => {
    const out = [{ x: C.x0 + 1.3, y: 3.4, z: CZ, s: 3.2, c: '#ffe0a0', a: 0.08, f: 0.8 }];
    [-1.3, 1.3].forEach((dz) => out.push({ x: C.x0 + 1.7, y: 1.95, z: CZ + dz, s: 0.9, c: '#ffcf8a', a: 0.25, f: 3 }));
    const S = SHRINE_STANDS.chapel;
    [-0.78, 0.78].forEach((lx) => { const [x, z] = rotLocal(S.x, S.z, S.rotY, lx * 0.45, 0.054); out.push({ x, y: S.y + 1.25 * 0.45, z, s: 0.5, c: '#ffae52', a: 0.3, f: 4 + lx }); });
    const R = rng(5);
    for (let i = 0; i < 26; i++) out.push({ x: C.x0 + 2 + R() * (L - 4), y: 0.8 + R() * 5.5, z: C.z0 + 1 + R() * (W - 2), s: 0.07 + R() * 0.07, c: R() < 0.5 ? '#ffe9b0' : '#cfe0ff', a: 0.5, f: 1 + R() * 2, ph: R() * 6, d: 0.4 + R() * 0.5 });
    return out;
  }, []);
  const wins = useMemo(() => [0, 1, 2, 3, 4].map((i) => ({ x: C.x0 + 3 + i * 3.2, tex: stainedTex(11 + i) })), []);
  const rose = useMemo(() => roseTex(), []);
  const tile = useMemo(() => tileTex(), []);
  const beamT = useMemo(() => washTex(), []);
  const matsRef = useRef([]), shaftRef = useRef([]);
  const fx = useLodFactor(0);
  const stone = { color: '#cfc7b8', roughness: 0.9, metalness: 0 };
  const angle = Math.atan2(RISE, W / 2), slope = Math.hypot(W / 2, RISE) + 0.7;

  useFrame(({ clock }) => {
    const e = envRef.current; if (!e) return;
    const day = e.wDay * (1 - e.gloom * 0.6) + e.wDusk * 0.5 + e.wNight * 0.22;
    matsRef.current.forEach((m) => m && m.color.setScalar(0.28 + 0.9 * day));
    shaftRef.current.forEach((m, i) => { if (m) m.opacity = Math.max(0, (e.wDay * (1 - e.gloom) * 0.5 + e.wDusk * 0.4 + e.wNight * 0.08)) * (0.85 + 0.15 * Math.sin(clock.elapsedTime * 0.6 + i)) * fx.f; });
  });
  const reg = (i) => (m) => { matsRef.current[i] = m; };

  return (
    <group>
      {/* 地板與紅地毯 */}
      <mesh rotation-x={-Math.PI / 2} position={[CX, 0.02, CZ]}><planeGeometry args={[L, W]} /><meshStandardMaterial map={tile} roughness={0.35} metalness={0.2} envMapIntensity={0.8} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[CX + 0.5, 0.035, CZ]}><planeGeometry args={[L - 3, 1.5]} /><meshStandardMaterial color="#8a1f2a" roughness={0.9} /></mesh>
      {/* 牆身（東牆留門） */}
      {[C.z0, C.z1].map((z, i) => (<mesh key={i} position={[CX, WH / 2, z + (i ? 0.25 : -0.25)]}><boxGeometry args={[L + 0.6, WH, 0.5]} /><meshStandardMaterial {...stone} /></mesh>))}
      <mesh position={[C.x0 - 0.25, WH / 2, CZ]}><boxGeometry args={[0.5, WH, W + 0.5]} /><meshStandardMaterial {...stone} /></mesh>
      <mesh position={[C.x1 + 0.25, WH / 2, (C.z0 + C.doorZ0) / 2]}><boxGeometry args={[0.5, WH, C.doorZ0 - C.z0]} /><meshStandardMaterial {...stone} /></mesh>
      <mesh position={[C.x1 + 0.25, WH / 2, (C.z1 + C.doorZ1) / 2]}><boxGeometry args={[0.5, WH, C.z1 - C.doorZ1]} /><meshStandardMaterial {...stone} /></mesh>
      <mesh position={[C.x1 + 0.25, (WH + 4.2) / 2, CZ]}><boxGeometry args={[0.5, WH - 4.2, C.doorZ1 - C.doorZ0]} /><meshStandardMaterial {...stone} /></mesh>
      {/* 山牆三角 */}
      {[C.x0 - 0.01, C.x1 + 0.51].map((x, i) => (
        <mesh key={i} position={[x, WH, CZ]} rotation-y={Math.PI / 2}><shapeGeometry args={[(() => { const s = new THREE.Shape(); s.moveTo(-W / 2 - 0.3, 0); s.lineTo(W / 2 + 0.3, 0); s.lineTo(0, RISE + 0.1); return s; })()]} /><meshStandardMaterial {...stone} side={THREE.DoubleSide} /></mesh>
      ))}
      {/* 屋頂＋室內白色拱頂 */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[CX, WH + RISE / 2 + 0.2, CZ + s * W / 4]} rotation-x={s * angle}><boxGeometry args={[L + 1.2, 0.3, slope]} /><meshStandardMaterial color="#3d4350" roughness={0.8} metalness={0.1} /></mesh>
          <mesh position={[CX, WH + RISE / 2 - 0.1, CZ + s * W / 4]} rotation-x={s * angle}><boxGeometry args={[L, 0.1, slope - 0.9]} /><meshStandardMaterial color="#efe9dc" roughness={0.9} side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
      <mesh position={[CX, C.ridge + 0.25, CZ]}><boxGeometry args={[L + 1.4, 0.25, 0.4]} /><meshStandardMaterial {...BRASS} /></mesh>
<Detail max={1}>
      {/* 木桁架 */}
      <Inst count={6} fill={(o, i) => { o.position.set(C.x0 + 2 + i * 3.1, WH + 0.2, CZ); o.scale.set(0.22, 0.3, W); }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#5a3d22" roughness={0.7} /></Inst>
      {/* 外牆扶壁 */}
      <Inst count={14} fill={(o, i) => { const k = i % 7, s = i < 7 ? 0 : 1; o.position.set(C.x0 + 1.5 + k * 2.7, WH / 2 + 0.2, s ? C.z1 + 0.6 : C.z0 - 0.6); o.scale.set(0.5, WH + 0.4, 0.7); }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial {...stone} color="#bdb5a6" /></Inst>

</Detail>
      <Detail max={1}>
      {/* 彩繪玻璃窗（南北牆內外），亮度隨日夜變化 */}
      {wins.map((w, i) => [C.z0 + 0.012, C.z1 - 0.012].map((z, side) => (
        <mesh key={i + '_' + side} position={[w.x, 4.1, z]} rotation-y={side ? Math.PI : 0}>
          <planeGeometry args={[1.8, 4.9]} /><meshBasicMaterial ref={reg(i * 2 + side)} map={w.tex} transparent alphaTest={0.05} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      )))}
      <mesh position={[C.x0 + 0.012, 5.0, CZ]} rotation-y={Math.PI / 2}><planeGeometry args={[5.4, 5.4]} /><meshBasicMaterial ref={reg(20)} map={rose} transparent alphaTest={0.05} toneMapped={false} side={THREE.DoubleSide} /></mesh>
</Detail>
      <Detail max={0}>
      {/* 光柱：從窗戶斜射到地面，並在地上留下彩色光斑 */}
      {wins.map((w, i) => (
        <group key={'s' + i}>
          <mesh position={[w.x + 1.2, 2.9, C.z0 + 3.2]} rotation={[0.72, 0, 0]}><planeGeometry args={[1.5, 7.2]} /><meshBasicMaterial userData={{ noFade: true }} ref={(m) => (shaftRef.current[i] = m)} map={beamT} color="#ffe2b0" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} /></mesh>
          <mesh rotation-x={-Math.PI / 2} position={[w.x + 1.2, 0.045, C.z0 + 5.6]}><planeGeometry args={[1.7, 3.4]} /><meshBasicMaterial map={w.tex} transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
        </group>
      ))}
      {/* 長椅（兩側各 4 排；最近神父嗰排已移除，由第二排開始） */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Inst count={4} fill={(o, i) => { o.position.set(C.x1 - 3.5 - i * 3.0, 0.5, CZ + s * 2.9); o.scale.set(0.55, 0.1, 3.8); }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#5a3d22" roughness={0.55} /></Inst>
          <Inst count={4} fill={(o, i) => { o.position.set(C.x1 - 3.5 - i * 3.0 + 0.28, 0.95, CZ + s * 2.9); o.scale.set(0.08, 0.9, 3.8); }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#4a3018" roughness={0.55} /></Inst>
          <Inst count={4} fill={(o, i) => { o.position.set(C.x1 - 3.5 - i * 3.0, 0.22, CZ + s * 2.9); o.scale.set(0.3, 0.44, 3.6); }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#2a1a0c" /></Inst>
        </group>
      ))}
      {/* 祭壇 */}
      <group position={[C.x0 + 1.6, 0, CZ]}>
        <mesh position={[0, 0.5, 0]}><boxGeometry args={[1.4, 1.0, 3.2]} /><meshStandardMaterial color="#e8e2d4" roughness={0.5} /></mesh>
        <mesh position={[0, 1.02, 0]}><boxGeometry args={[1.5, 0.05, 3.3]} /><meshStandardMaterial color="#fff" roughness={0.9} /></mesh>
        <mesh position={[-0.3, 3.0, 0]}><boxGeometry args={[0.2, 3.6, 0.2]} /><meshStandardMaterial {...BRASS} emissive="#ffcf70" emissiveIntensity={0.25} /></mesh>
        <mesh position={[-0.3, 3.6, 0]}><boxGeometry args={[0.2, 0.2, 1.5]} /><meshStandardMaterial {...BRASS} emissive="#ffcf70" emissiveIntensity={0.25} /></mesh>
        {[-1.3, 1.3].map((z) => (
          <group key={z} position={[0.1, 0, z]}>
            <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.06, 0.1, 1.8, 10]} /><meshStandardMaterial {...BRASS} /></mesh>
            <mesh position={[0, 1.95, 0]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} /></mesh>
          </group>
        ))}
      </group>
      <GlowPoints pts={glowPts} />
</Detail>
      <Facade envRef={envRef} />
    </group>
  );
}
