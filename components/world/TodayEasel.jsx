'use client';
// 今日思念：大廳盡頭落地玻璃前方中央嘅畫架（按用戶參考截圖還原），展示「今日紀念」毛孩（當日生日／離開週年／新入館輪流，冇就隨機輪換；唔按課金排）。
// 畫架連相框高度 ≥ 玩家角色；旁邊幾支柔和燭光＋幾隻慢飛螢火蟲；人行近，相框先慢慢亮起；相框下面顯示「收到 X 份思念」。
import * as THREE from 'three';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { canvasTex, rng } from '../hall/textures';
import { HALL, TODAY, CARPET_END } from '../hall/layout';
import { usePhoto } from './GrandFrame';
import { Candles, GlowPoints } from './Candles';
import { glowTex } from '../hall/textures';
import { drawPaw } from '../../lib/paw';
import { groupGifts, propKey, candleCount, flowerCount, tierOf } from '../../lib/gifts';
import { FREE_PARTS } from './FreeItems';
import { SPECIAL_PARTS } from './SpecialItems';
import { PROPS } from './Items';

const PW = 1.3, PH = 1.65;                           // 相片尺寸（連框約 1.6 × 1.95 m，畫架總高 ~2.7 m）
const WOOD = { color: '#6b4a2c', roughness: 0.6, metalness: 0.05 };
const FRAME = { color: '#8a5f36', roughness: 0.45, metalness: 0.15 };
const SERIF = '"Noto Serif TC","PMingLiU","Songti TC",serif';
export const ROTATE_MS = 10 * 60e3;                  // 同日有多隻：每 10 分鐘輪流顯示
const bucketOf = () => Math.floor(Date.now() / ROTATE_MS);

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



// 追思相框花藝：以立體花朵沿四邊排列，保持相片中央清晰。
function FrameFlower({ position, color = '#fff4e8', center = '#d9ae72', scale = 1, rotation = 0 }) {
  return (
    <group position={position} rotation-z={rotation} scale={scale}>
      {Array.from({ length: 6 }, (_, i) => {
        const a = i * Math.PI / 3;
        return <mesh key={i} position={[Math.cos(a) * 0.052, Math.sin(a) * 0.052, 0]} scale={[0.052, 0.034, 0.026]}>
          <sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color={color} roughness={0.72} />
        </mesh>;
      })}
      <mesh position={[0, 0, 0.025]}><sphereGeometry args={[0.027, 12, 10]} /><meshStandardMaterial color={center} roughness={0.55} /></mesh>
      <mesh position={[-0.075, -0.055, -0.012]} rotation-z={-0.55} scale={[0.065, 0.025, 0.012]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#64845a" roughness={0.85} /></mesh>
    </group>
  );
}

const TOY_GEO = {
  s: <sphereGeometry args={[0.5, 14, 10]} />,
  b: <boxGeometry args={[1, 1, 1]} />,
  c: <cylinderGeometry args={[0.5, 0.5, 1, 16]} />,
  k: <coneGeometry args={[0.5, 1, 16]} />,
  o: <torusGeometry args={[0.5, 0.16, 8, 20]} />,
};
function MemorialToy({ id, parts: pp, position, scale = 4.5 }) {
  const parts = pp || FREE_PARTS[id] || [];
  if (!parts.length) return null;
  return <group position={position} scale={scale}>
    {parts.map(([shape, color, size, offset, opts], i) => (
      <mesh key={i} position={offset} scale={size} rotation={opts?.r || [0, 0, 0]}>
        {TOY_GEO[shape] || TOY_GEO.s}
        <meshStandardMaterial color={color} roughness={0.58} metalness={opts?.x ? 0.55 : 0} emissive={opts?.g ? color : '#000000'} emissiveIntensity={opts?.g ? 0.12 : 0} />
      </mesh>
    ))}
  </group>;
}

const plaqueTex = (name, year, paid) => canvasTex(1024, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a2514'); gr.addColorStop(1, '#22150b');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c9a15a'; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (!name) { g.fillStyle = '#e9d6ad'; g.font = `600 64px ${SERIF}`; g.fillText('今 日 掛 念', w / 2, h / 2); return; }
  g.fillStyle = paid ? '#ffd98a' : '#c9a15a'; g.font = `600 36px ${SERIF}`; g.fillText(paid ? '今日掛念' : '今日紀念', w / 2, 56);
  let fs = 92; g.font = `700 ${fs}px ${SERIF}`; while (g.measureText(name).width > w - 120 && fs > 44) { fs -= 4; g.font = `700 ${fs}px ${SERIF}`; }
  g.fillStyle = '#ffe9bd'; g.fillText(name, w / 2, 140);
  if (year) { g.fillStyle = '#c9a15a'; g.font = `500 36px ${SERIF}`; g.fillText(String(year), w / 2, 214); }
});

const FONT = '"Noto Sans HK","PingFang HK","Microsoft JhengHei",sans-serif';
const tagTex = (text, kind) => canvasTex(kind === 'name' ? 384 : 192, 80, (g, w, h) => {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = kind === 'x' ? '#e8741a' : kind === 'more' ? '#ffcf6a' : kind === 'cnt' ? 'rgba(255,248,236,.95)' : 'rgba(30,18,8,.62)';
  g.beginPath(); g.roundRect ? g.roundRect(4, 6, w - 8, h - 12, 32) : g.rect(4, 6, w - 8, h - 12); g.fill();
  g.fillStyle = kind === 'x' ? '#fff' : kind === 'more' ? '#2a1608' : kind === 'cnt' ? '#7a4a24' : '#ffe9b8';
  let fs = kind === 'name' ? 38 : 44; g.font = `700 ${fs}px ${FONT}`; while (g.measureText(text).width > w - 28 && fs > 20) { fs -= 2; g.font = `700 ${fs}px ${FONT}`; }
  g.fillText(text, w / 2, h / 2 + 2);
});
function Tag({ text, kind = 'x', position, w = 0.2, rot = -0.35 }) {
  const tex = useMemo(() => tagTex(text, kind), [text, kind]);
  return <mesh position={position} rotation-x={rot} renderOrder={5} raycast={() => null}><planeGeometry args={[w, w * 80 / (kind === 'name' ? 384 : 192)]} /><meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} /></mesh>;
}
// 小束花／單支蠟燭（按總數分四級；同靈位一樣用一支／一束＋數字）
const CANDLE_H = [0.12, 0.17, 0.24, 0.3], CANDLE_R = [0.045, 0.055, 0.07, 0.08];
function ShelfCandle({ n, position }) {
  const T = tierOf(n), h = CANDLE_H[T], r = CANDLE_R[T], fm = useRef(), hm = useRef(), tex = useMemo(() => glowTex('rgba(255,214,120,1)', 'rgba(255,170,60,0)'), []);
  useFrame(({ clock }) => { const t = clock.elapsedTime, fl = 0.8 + Math.sin(t * 7.3) * 0.07 + Math.sin(t * 3.1) * 0.05; if (fm.current) fm.current.opacity = fl; if (hm.current) hm.current.opacity = T >= 2 ? 0.25 : 0; });
  return <group position={position}>
    <mesh position={[0, h / 2, 0]}><cylinderGeometry args={[r, r, h, 14]} /><meshStandardMaterial color="#f6ead2" roughness={0.7} /></mesh>
    <mesh position={[0, 0.012, 0]}><cylinderGeometry args={[r * 1.6, r * 1.7, 0.024, 14]} /><meshStandardMaterial color="#c49a5a" metalness={0.6} roughness={0.35} /></mesh>
    <mesh position={[0, h + 0.1, 0.02]} renderOrder={4} raycast={() => null}><planeGeometry args={[0.3 + 0.07 * T, 0.3 + 0.07 * T]} /><meshBasicMaterial ref={fm} map={tex} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
    {T >= 2 && <mesh position={[0, 0.06, 0.02]} renderOrder={3} raycast={() => null}><planeGeometry args={[0.7, 0.4]} /><meshBasicMaterial ref={hm} map={tex} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} opacity={0.25} /></mesh>}
  </group>;
}
function ShelfBouquet({ n, position }) {
  const T = tierOf(n), k = [1, 1.25, 1.55, 1.9][T], heads = [5, 9, 15, 24][T], cols = ['#fdfdf6', '#fffaf0', '#f7a8c4', '#fff6c8'];
  return <group position={position} scale={k * 0.9}>
    <mesh position={[0, 0.11, 0]} rotation-x={Math.PI}><coneGeometry args={[0.1, 0.22, 12]} /><meshStandardMaterial color="#c9a46a" roughness={0.8} /></mesh>
    {Array.from({ length: heads }, (_, i) => { const a = i * 2.399, rr = 0.1 * Math.sqrt((i + 0.5) / heads) * 1.15; return <mesh key={i} position={[Math.cos(a) * rr, 0.26 + Math.sqrt(Math.max(0, 0.014 - rr * rr)) * 0.5, Math.sin(a) * rr * 0.75]} scale={[0.05, 0.04, 0.05]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color={cols[i % 4]} roughness={0.75} /></mesh>; })}
  </group>;
}
export default function TodayEasel({ spot, gifts = [], pets = [], avatarRef, onPick }) {
  const [bk, setBk] = useState(bucketOf);
  useEffect(() => { const t = setInterval(() => setBk(bucketOf()), 15000); return () => clearInterval(t); }, []);
  const pet = spot && spot.length ? spot[bk % spot.length] : null;
  const carpet = useMemo(() => { const t = carpetTex(); t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 6); return t; }, []);
  const empty = useMemo(() => canvasTex(512, 640, (g, w, h) => { drawPaw(g, w, h); }), []);
  const photo = usePhoto(pet?.photoUrl || pet?.photo_url, PW / PH, empty);
  const plaque = useMemo(() => plaqueTex(pet?.name || '', pet?.year, pet?.kind === 'paid'), [pet?.name, pet?.year, pet?.kind]);
  // 層架：今日顯示緊嗰隻毛孩收到嘅禮物（同靈位一樣嘅 3D 模型）。付費特別禮物擺前排正中（較大、下面細字顯示送禮人），免費小禮物擺兩邊（同款顯示 ×N），最多 8 件，多出顯示 +X
  const shelf = useMemo(() => {
    if (!pet) return null;
    const rows = (gifts || []).filter((g) => g.slot === pet.slot), sp = pet.species || pets.find((p) => p.slot === pet.slot)?.species;
    const groups = groupGifts(rows);
    const paid = groups.filter((g) => !g.free && g.id !== 'starlights' && (SPECIAL_PARTS[propKey(g.id, sp)] || PROPS[propKey(g.id, sp)]));
    const free = groups.filter((g) => g.free && FREE_PARTS[g.id]);
    const pS = paid.slice(0, 5), fS = free.slice(0, 8 - pS.length);
    const shownN = pS.reduce((n, g) => n + g.n, 0) + fS.reduce((n, g) => n + g.n, 0), allN = [...paid, ...free].reduce((n, g) => n + g.n, 0);
    const FX = [[-0.95, 0.92], [0.95, 0.92], [-1.18, 0.92], [1.18, 0.92], [-0.95, 0.62], [0.95, 0.62], [-1.18, 0.62], [1.18, 0.62]];
    return { sp, paid: pS.map((g, i) => ({ ...g, x: (i - (pS.length - 1) / 2) * 0.44, parts: SPECIAL_PARTS[propKey(g.id, sp)] || PROPS[propKey(g.id, sp)] })), free: fS.map((g, i) => ({ ...g, x: FX[i][0], z: FX[i][1] })), more: Math.max(0, allN - shownN), candles: candleCount(rows), flowers: flowerCount(rows) };
  }, [gifts, pets, pet?.slot, pet?.species]);
  const pm = useRef(), plm = useRef(), glow = useRef(0);
  const { x, z, rotY, scale: S } = TODAY;
  const candles = useMemo(() => [[-0.85, 0.3, 0.38], [-0.62, 0.22, 0.52], [0.8, 0.28, 0.4], [0.58, 0.2, 0.55]].map(([dx, h, dz], i) => ({ x: x + dx * S, z: z + dz * S, y: 0.14 * S, h: h * 1.5, r: 0.04, c: i % 2 ? '#f4e4c4' : '#fff3dc' })), [x, z, S]);
  const flies = useMemo(() => { const R = rng(21); return Array.from({ length: 9 }, () => ({ x: x + (R() - 0.5) * 5 * S / 2, y: 0.7 + R() * 2.0, z: z + (R() - 0.2) * 3.2, s: 0.09 + R() * 0.05, c: '#e8f2a0', a: 0.7, f: 0.9 + R() * 1.1, ph: R() * 6, d: 0.7 + R() * 0.6 })); }, [x, z]);
  useFrame((_, dt) => {
    const a = avatarRef?.current; if (!a) return;
    const d = Math.hypot(a.x - x, a.z - (z + S)), want = d < 7 ? 1 : d > 18 ? 0 : 1 - (d - 7) / 11;   // 行近先亮
    glow.current += (want - glow.current) * Math.min(1, dt * 1.1);
    const v = glow.current;
    if (pm.current) { pm.current.color.setScalar(0.55 + 0.45 * v); pm.current.emissiveIntensity = 0.3 + 0.3 * v; /* 遠處都睇得清相片 */ }
    if (plm.current) plm.current.color.setScalar(0.6 + 0.4 * v);
  });
  const bar = (w, h, px, py) => <mesh position={[px, py, 0]}><boxGeometry args={[w, h, 0.1]} /><meshStandardMaterial {...FRAME} /></mesh>;
  const FY = 1.58;
  return (
    <group>
      {/* 中軸紅地毯：由入口一路通到盡頭（終點固定，唔跟畫架） */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.034, (HALL.Z_FRONT - 1 + CARPET_END) / 2]}>
        <planeGeometry args={[2.6, HALL.Z_FRONT - 1 - CARPET_END]} /><meshStandardMaterial map={carpet} roughness={0.9} metalness={0} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      <group position={[x, 0, z]} rotation-y={rotY} scale={S} onClick={onPick ? (e) => { if (e.delta > 6) return; e.stopPropagation(); onPick(pet); } : undefined}
        onPointerOver={onPick ? () => (document.body.style.cursor = 'pointer') : undefined} onPointerOut={() => (document.body.style.cursor = '')}>
        {/* 底座 */}
        <mesh position={[0, 0.06, 0.2]}><boxGeometry args={[2.3, 0.12, 1.5]} /><meshStandardMaterial color="#3a2616" roughness={0.6} /></mesh>
        {/* 畫架：兩前腳＋後腳＋橫樑＋承托板 */}
        {[-0.82, 0.82].map((lx) => (<mesh key={lx} position={[lx, 1.3, 0.05]} rotation-x={0.05}><boxGeometry args={[0.1, 2.6, 0.1]} /><meshStandardMaterial {...WOOD} /></mesh>))}
        <mesh position={[0, 1.3, -0.5]} rotation-x={0.42}><boxGeometry args={[0.1, 2.7, 0.08]} /><meshStandardMaterial {...WOOD} /></mesh>
        <mesh position={[0, 2.62, 0]}><boxGeometry args={[1.85, 0.1, 0.12]} /><meshStandardMaterial {...WOOD} /></mesh>
        <mesh position={[0, 0.62, 0.14]}><boxGeometry args={[1.95, 0.08, 0.34]} /><meshStandardMaterial {...WOOD} /></mesh>
        {/* 相框 */}
        <group position={[0, FY + 0.05, 0.1]} rotation-x={-0.05}>
          <mesh position={[0, 0, -0.05]}><boxGeometry args={[PW + 0.24, PH + 0.24, 0.05]} /><meshStandardMaterial color="#2a1a0c" roughness={0.7} /></mesh>
          <mesh><planeGeometry args={[PW, PH]} /><meshStandardMaterial ref={pm} map={photo} emissiveMap={photo} emissive="#ffffff" emissiveIntensity={0} color="#383838" roughness={0.55} metalness={0} /></mesh>
          {bar(PW + 0.26, 0.13, 0, PH / 2 + 0.065)}{bar(PW + 0.26, 0.13, 0, -PH / 2 - 0.065)}{bar(0.13, PH, -PW / 2 - 0.065, 0)}{bar(0.13, PH, PW / 2 + 0.065, 0)}
          {/* 四邊完整花藝：象牙白、香檳金與柔粉色，華麗但不遮住毛孩照片 */}
          {[-1, 1].flatMap((side) => Array.from({ length: 7 }, (_, i) => (
            <FrameFlower key={`side-${side}-${i}`} position={[side * 0.765, -0.72 + i * 0.24, 0.105]} scale={i % 3 === 0 ? 1.12 : 0.92} color={i % 3 === 0 ? '#f7dce5' : '#fff4e8'} center={i % 2 ? '#d9ae72' : '#e9c7a0'} rotation={side * 0.18} />
          )))}
          {[-1, 1].flatMap((side) => Array.from({ length: 6 }, (_, i) => (
            <FrameFlower key={`edge-${side}-${i}`} position={[-0.62 + i * 0.248, side * 0.91, 0.105]} scale={i % 2 === 0 ? 1.08 : 0.9} color={i % 3 === 0 ? '#f7dce5' : '#fffaf0'} center="#d9ae72" rotation={side * -0.12} />
          )))}
          {[[ -0.765, 0.91 ], [0.765, 0.91], [-0.765, -0.91], [0.765, -0.91]].map(([fx, fy], i) => (
            <FrameFlower key={`corner-${i}`} position={[fx, fy, 0.13]} scale={1.28} color={i % 2 ? '#f4cbd8' : '#fff4e8'} center="#d7a85e" />
          ))}
        </group>
        {/* 相框下面：今日掛念／今日紀念銘牌 */}
        <mesh position={[0, 0.44, 0.34]} rotation-x={-0.35}><planeGeometry args={[1.5, 0.375]} /><meshBasicMaterial ref={plm} map={plaque} color="#999" toneMapped={false} /></mesh>
        {/* 禮物層架（闊身木層架）：喺底座前面，放今日毛孩收到嘅禮物 */}
        {shelf && <group>
          <mesh position={[0, 0.155, 0.77]}><boxGeometry args={[3.0, 0.07, 0.62]} /><meshStandardMaterial color="#5a3a20" roughness={0.48} /></mesh>
          <mesh position={[0, 0.193, 0.77]}><boxGeometry args={[2.94, 0.012, 0.56]} /><meshStandardMaterial color="#c49a5a" metalness={0.62} roughness={0.35} /></mesh>
          {shelf.paid.map((g) => (<group key={g.id}>
            <MemorialToy id={g.id} parts={g.parts} position={[g.x, 0.2, 0.92]} scale={4.4} />
            {g.n > 1 && <Tag text={'×' + g.n} kind="x" position={[g.x + 0.15, 0.5, 0.95]} w={0.17} />}
            {g.names.length > 0 && <Tag text={'♡ ' + g.names.join('、')} kind="name" position={[g.x, 0.215, 1.12]} w={0.4} rot={-1.2} />}
          </group>))}
          {shelf.free.map((g) => (<group key={g.id}>
            <MemorialToy id={g.id} position={[g.x, 0.2, g.z]} scale={3.2} />
            {g.n > 1 && <Tag text={'×' + g.n} kind="x" position={[g.x + 0.1, 0.38, g.z + 0.05]} w={0.15} />}
          </group>))}
          {shelf.more > 0 && <Tag text={'+' + shelf.more} kind="more" position={[0.55, 0.62, 0.9]} w={0.17} />}
          {shelf.flowers > 0 && <><ShelfBouquet n={shelf.flowers} position={[-1.38, 0.2, 0.98]} /><Tag text={'🌸 ' + shelf.flowers} kind="cnt" position={[-1.38, 0.2, 1.17]} w={0.3} rot={-1.1} /></>}
          {shelf.candles > 0 && <><ShelfCandle n={shelf.candles} position={[1.38, 0.2, 0.98]} /><Tag text={'🕯 ' + shelf.candles} kind="cnt" position={[1.38, 0.2, 1.17]} w={0.3} rot={-1.1} /></>}
        </group>}
      </group>
      <Candles list={candles} />
      <GlowPoints pts={flies} />
    </group>
  );
}
