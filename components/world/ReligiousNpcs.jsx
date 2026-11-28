'use client';
// 教堂（神父、修士）與廟宇（廟祝、小沙彌）專屬 NPC：同一個標準用家模型，穿宗教服飾；
// 全程嚴肅企定喺崗位上（唔亂行、無滑稽動作，只有極輕微呼吸），頭頂有固定名牌。
// 另有雅致服務告示牌，玩家自行點擊查閱服務。
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import PlayerModel, { animateWalk } from './PlayerModel';
import { canvasTex } from '../hall/textures';

function Post({ x, y = 0, z, face, title, body, robe = body, hair, hood, scale = 1.1, look, onClick, children }) {
  const parts = useRef();
  useFrame(({ clock }) => { const p = parts.current; if (p) animateWalk(p, clock.elapsedTime, 0, x); });
  return (
    <group onClick={onClick ? (e) => { e.stopPropagation(); onClick(); } : undefined} onPointerOver={onClick ? () => (document.body.style.cursor = 'pointer') : undefined} onPointerOut={onClick ? () => (document.body.style.cursor = '') : undefined}>
      <PlayerModel parts={parts} position={[x, y, z]} rotationY={face} scale={scale} body={body} robe={robe} hair={hair} hood={hood} tag={title} tagKind="npc role">{children}</PlayerModel>
    </group>
  );
}

const Stole = ({ c = '#7a2a8c' }) => <mesh position={[0, 0.55, 0.2]}><boxGeometry args={[0.16, 0.5, 0.03]} /><meshStandardMaterial color={c} roughness={0.7} /></mesh>;
const Beads = () => <mesh position={[0, 0.74, 0.03]} rotation-x={Math.PI / 2}><torusGeometry args={[0.2, 0.025, 8, 20]} /><meshStandardMaterial color="#6b3a18" roughness={0.6} /></mesh>;
const Cross = () => <group position={[0, 0.78, 0.21]}><mesh><boxGeometry args={[0.04, 0.14, 0.02]} /><meshStandardMaterial color="#e8c870" metalness={0.8} roughness={0.3} /></mesh><mesh position={[0, 0.02, 0]}><boxGeometry args={[0.1, 0.04, 0.02]} /><meshStandardMaterial color="#e8c870" metalness={0.8} roughness={0.3} /></mesh></group>;

// 座標已避開傢俬：教堂祭壇（x≈-51.4，寬 1.4）前留 0.4 米；長凳最後一排 x≈-49；
// 廟宇供桌（x≈50.6，寬 1.8，長 5.6）前留 0.7 米；廟宇地台面高 0.18。
export function ChapelNpcs({ C, onService }) {
  const cz = (C.z0 + C.z1) / 2, ax = C.x0 + 2.9, go = () => onService?.('chapel');
  return (
    <group>
      <Post x={ax} z={cz - 1.5} face={Math.PI / 2} title="神父" body="#26232b" hair="#d9d4c8" onClick={go}><Cross /><Stole c="#f1e9d2" /></Post>
      <Post x={ax} z={cz - 3.3} face={Math.PI / 2} title="修士" body="#6b4a2c" hair="#4a3018" hood onClick={go}><Beads /></Post>
      <Post x={ax} z={cz + 1.5} face={Math.PI / 2} title="修士" body="#6b4a2c" hair="#4a3018" hood onClick={go}><Beads /></Post>
    </group>
  );
}
export function TempleNpcs({ T, onService }) {
  const cz = (T.z0 + T.z1) / 2, ax = T.x1 - 4.0, go = () => onService?.('temple');
  return (
    <group>
      <Post x={ax} y={0.18} z={cz - 1.6} face={-Math.PI / 2} title="廟祝" body="#b5611f" hair="#222" onClick={go}><Beads /></Post>
      <Post x={ax} y={0.18} z={cz + 0.2} face={-Math.PI / 2} title="小沙彌" scale={0.95} body="#e0a33a" hair={null} onClick={go}><Beads /></Post>
    </group>
  );
}

function signTex(title, lines) {
  return canvasTex(512, 640, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fbf1dc'); gr.addColorStop(1, '#ead8b4');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b08a4a'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
    g.strokeStyle = '#d9bd84'; g.lineWidth = 2; g.strokeRect(30, 30, w - 60, h - 60);
    const SERIF = '"Noto Serif TC","PMingLiU","Songti TC",serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#5b3a18'; g.font = `700 54px ${SERIF}`; g.fillText(title, w / 2, 100);
    g.strokeStyle = '#b08a4a'; g.beginPath(); g.moveTo(110, 148); g.lineTo(w - 110, 148); g.stroke();
    g.fillStyle = '#6b4a2a'; g.font = `500 36px ${SERIF}`;
    lines.forEach((l, i) => g.fillText(l, w / 2, 220 + i * 72));
    g.fillStyle = '#b9701f'; g.font = `600 28px ${SERIF}`; g.fillText('點擊查閱服務', w / 2, h - 70);
  });
}
// 立牌式服務告示牌（點擊打開祈福服務面板）
export function ServiceSign({ position, rotY, title, lines, onClick }) {
  const tex = useMemo(() => signTex(title, lines), [title, lines]);
  return (
    <group position={position} rotation-y={rotY} scale={1.3}>
      {[-0.5, 0.5].map((x) => (<mesh key={x} position={[x, 0.7, -0.04]}><boxGeometry args={[0.06, 1.4, 0.06]} /><meshStandardMaterial color="#3a2414" roughness={0.6} /></mesh>))}
      <mesh position={[0, 1.15, 0]} onClick={(e) => { e.stopPropagation(); onClick?.(); }} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
        <boxGeometry args={[1.12, 1.4, 0.05]} /><meshStandardMaterial color="#3a2414" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.15, 0.03]} onClick={(e) => { e.stopPropagation(); onClick?.(); }} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
        <planeGeometry args={[1.0, 1.25]} /><meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
}
