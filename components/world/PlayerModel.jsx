'use client';
// 標準 Q 版用家外形：本人、其他線上玩家、大廳／長廊 NPC 全部用同一個模型。
// parts.current = { root, body, footL, footR }，由外部 useFrame 驅動動畫（animateWalk）。
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { glowTex } from '../hall/textures';

const tagCache = new Map();
function tagTex(text, kind) {
  const key = kind + '|' + text;
  if (tagCache.has(key)) return tagCache.get(key);
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.font = '600 28px "Noto Sans TC","PingFang HK","Microsoft JhengHei",sans-serif';
  const w = Math.min(244, g.measureText(text).width + 36);
  g.fillStyle = kind.includes('me') ? 'rgba(44,106,69,0.88)' : kind.includes('role') ? 'rgba(58,42,28,0.9)' : 'rgba(28,18,10,0.72)';
  const x = (256 - w) / 2, r = 20; g.beginPath(); g.moveTo(x + r, 8); g.arcTo(x + w, 8, x + w, 56, r); g.arcTo(x + w, 56, x, 56, r); g.arcTo(x, 56, x, 8, r); g.arcTo(x, 8, x + w, 8, r); g.closePath(); g.fill();
  if (kind.includes('role')) { g.strokeStyle = 'rgba(200,160,90,0.8)'; g.lineWidth = 2; g.stroke(); }
  g.fillStyle = kind.includes('role') ? '#ffe9bd' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 33, 230);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; tagCache.set(key, t); return t;
}
function NameSprite({ text, kind, y }) {
  const tex = useMemo(() => tagTex(text, kind), [text, kind]);
  return <sprite position={[0, y, 0]} scale={[0.95, 0.24, 1]} renderOrder={20}><spriteMaterial map={tex} transparent depthTest={false} depthWrite={false} toneMapped={false} /></sprite>;
}

export const SKIN = '#ffe0bd', HAIR = '#6b3a18', SHIRT = '#f0a04b';

export function animateWalk(p, t, spd, phase = 0) {
  const k = Math.min(1, spd / 2.5), moving = spd > 0.2;
  p.body.position.y = moving ? Math.abs(Math.sin(t * 11 + phase)) * 0.07 * k : Math.sin(t * 2 + phase) * 0.012;
  const sw = moving ? Math.sin(t * 11 + phase) * 0.14 * k : 0;
  p.footL.position.z = sw; p.footR.position.z = -sw;
}

export default function PlayerModel({ parts, position, rotationY = 0, scale = 1.1, body = SHIRT, hair = HAIR, skin = SKIN, robe = null, hood = false, look = null, tag = null, tagKind = 'npc', children }) {
  if (look) { body = look.body; hair = look.hair; skin = look.skin; }
  const sx = look ? look.w : 1, sy = look ? look.h : 1;
  const root = useRef(), bodyG = useRef(), fl = useRef(), fr = useRef(), hl = useRef(), hr = useRef();
  const shadow = useMemo(() => glowTex('rgba(0,0,0,0.75)', 'rgba(0,0,0,0)'), []);
  const set = (el) => { root.current = el; if (parts && el) parts.current = { root: el, get body() { return bodyG.current; }, get footL() { return fl.current; }, get footR() { return fr.current; }, get handL() { return hl.current; }, get handR() { return hr.current; } }; };
  return (
    <group ref={set} position={position} rotation-y={rotationY} scale={scale}>
      {tag && <NameSprite text={tag} kind={tagKind} y={1.62 * sy + 0.12} />}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, 0]}><planeGeometry args={[1.0, 1.0]} /><meshBasicMaterial map={shadow} transparent depthWrite={false} /></mesh>
      <group ref={bodyG} scale={[sx, sy, sx]}>
        <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.2, 0.27, 0.5, 18]} /><meshStandardMaterial color={body} roughness={0.7} /></mesh>
        {robe && <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.27, 0.36, 0.5, 18]} /><meshStandardMaterial color={robe} roughness={0.8} /></mesh>}
        <mesh position={[0, 1.05, 0]}><sphereGeometry args={[0.36, 26, 20]} /><meshStandardMaterial color={skin} roughness={0.8} /></mesh>
        {hair && <mesh position={[0, 1.1, -0.03]}><sphereGeometry args={[0.375, 26, 14, 0, Math.PI * 2, 0, hood ? 1.7 : 1.15]} /><meshStandardMaterial color={hair} roughness={0.8} /></mesh>}
        {[-0.12, 0.12].map((x) => (<mesh key={x} position={[x, 1.04, 0.32]}><sphereGeometry args={[0.045, 10, 10]} /><meshStandardMaterial color="#222" /></mesh>))}
        {[-0.22, 0.22].map((x) => (<mesh key={x} position={[x, 0.96, 0.28]} scale={[1, 0.8, 0.4]}><sphereGeometry args={[0.065, 10, 10]} /><meshStandardMaterial color="#ff9aa8" /></mesh>))}
        <mesh ref={hl} position={[-0.27, 0.55, 0]}><sphereGeometry args={[0.075, 12, 12]} /><meshStandardMaterial color={skin} /></mesh>
        <mesh ref={hr} position={[0.27, 0.55, 0]}><sphereGeometry args={[0.075, 12, 12]} /><meshStandardMaterial color={skin} /></mesh>
        {children}
      </group>
      <mesh ref={fl} position={[-0.11, 0.07, 0]} scale={[1, 0.7, 1.3]}><sphereGeometry args={[0.09, 12, 12]} /><meshStandardMaterial color={hair || '#333'} /></mesh>
      <mesh ref={fr} position={[0.11, 0.07, 0]} scale={[1, 0.7, 1.3]}><sphereGeometry args={[0.09, 12, 12]} /><meshStandardMaterial color={hair || '#333'} /></mesh>
    </group>
  );
}
