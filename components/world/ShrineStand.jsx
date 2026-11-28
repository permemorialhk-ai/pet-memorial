'use client';
// 教堂／廟宇正中「供奉相架」：訪客喺大廳揀咗邊隻毛孩，就喺呢度放大供奉佢張相。
// 台座風格跟建築：教堂＝白石台＋黃銅框；廟宇＝朱漆台＋金框。冇揀毛孩時顯示提示牌。
import * as THREE from 'three';
import { useMemo } from 'react';
import { canvasTex } from '../hall/textures';
import { usePhoto } from './GrandFrame';
import { slotLabel } from '../../lib/gifts';
import { drawPaw } from '../../lib/paw';

const PW = 1.4, PH = 1.8;
const STYLE = {
  chapel: { table: { color: '#e9e3d6', roughness: 0.4, metalness: 0.05 }, trim: { color: '#c8a05a', metalness: 1, roughness: 0.28, envMapIntensity: 1.3 }, frame: { color: '#d9ae55', metalness: 0.95, roughness: 0.32 }, back: '#efe7d6', plate: ['#2a1c10', '#140c06', '#d9ae55', '#ffe9bd'] },
  temple: { table: { color: '#a8231c', roughness: 0.45, metalness: 0.1 }, trim: { color: '#d9a93a', metalness: 0.9, roughness: 0.3, envMapIntensity: 1.2 }, frame: { color: '#d9a93a', metalness: 0.9, roughness: 0.3 }, back: '#6e1612', plate: ['#4a0f0b', '#240605', '#e8c25a', '#ffe9bd'] },
};
const SERIF = '"Noto Serif TC","PMingLiU","Songti TC",serif';

const emptyTex = (kind, hasPet) => canvasTex(512, 640, (g, w, h) => {
  g.fillStyle = kind === 'temple' ? '#3a0e0a' : '#e9dfc9'; g.fillRect(0, 0, w, h);
  g.save(); g.translate(w * 0.12, h * 0.04); drawPaw(g, w * 0.76, h * 0.62); g.restore(); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = kind === 'temple' ? '#f0d58a' : '#6b4a2a'; g.font = `600 36px ${SERIF}`;
  if (hasPet) { g.fillText('尚未上傳相片', w / 2, h * 0.68); } else { g.fillText('請在大廳揀一位毛孩', w / 2, h * 0.68); g.fillText('相片會供奉於此', w / 2, h * 0.68 + 52); }
});
const plateTex = (name, slot, st) => canvasTex(512, 128, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, st[0]); gr.addColorStop(1, st[1]);
  g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = st[2]; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = st[3]; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (name) { g.font = `700 52px ${SERIF}`; g.fillText(name.slice(0, 8), w / 2, h * 0.42); g.fillStyle = st[2]; g.font = `500 22px ${SERIF}`; g.fillText(`編號 #${slotLabel(slot)} · 永遠被愛`, w / 2, h * 0.8); }
  else { g.font = `600 34px ${SERIF}`; g.fillText('思 念 之 光', w / 2, h / 2); }
});

export default function ShrineStand({ kind = 'chapel', pet, x, z, y = 0, rotY = 0, bare = false }) {
  const st = STYLE[kind];
  const hasPet = !!pet;
  const empty = useMemo(() => emptyTex(kind, hasPet), [kind, hasPet]);
  const photo = usePhoto(pet?.photoUrl || pet?.photo_url, PW / PH, empty);
  const plate = useMemo(() => plateTex(pet?.name || '', pet?.slot ?? 0, st.plate), [pet?.name, pet?.slot, st]);
  const bar = (w, h, px, py, d = 0.14) => <mesh position={[px, py, 0]}><boxGeometry args={[w, h, d]} /><meshStandardMaterial {...st.frame} /></mesh>;
  const FY = 0.92 + 0.06 + PH / 2 + 0.1;                       // 相架中心高度
  return (
    <group position={[x, y, z]} rotation-y={rotY} scale={0.45}>
      {/* 台座（bare＝直接放喺祭壇上，唔畫自己嘅台） */}
      {bare ? (<mesh position={[0, 0.97, 0.3]} rotation-x={-0.45}><planeGeometry args={[1.2, 0.3]} /><meshBasicMaterial map={plate} toneMapped={false} /></mesh>) : (<>
      <mesh position={[0, 0.42, 0]}><boxGeometry args={[1.9, 0.84, 0.7]} /><meshStandardMaterial {...st.table} /></mesh>
      <mesh position={[0, 0.88, 0]}><boxGeometry args={[2.05, 0.08, 0.85]} /><meshStandardMaterial {...st.trim} /></mesh>
      <mesh position={[0, 0.06, 0]}><boxGeometry args={[2.0, 0.12, 0.8]} /><meshStandardMaterial {...st.trim} /></mesh>
      <mesh position={[0, 0.46, 0.355]}><planeGeometry args={[1.2, 0.3]} /><meshBasicMaterial map={plate} toneMapped={false} /></mesh>
      </>)}
      {/* 相架：微微後傾，背後有支撐 */}
      <group position={[0, FY, 0.02]} rotation-x={-0.07}>
        <mesh position={[0, 0, -0.04]}><boxGeometry args={[PW + 0.3, PH + 0.3, 0.06]} /><meshStandardMaterial color={st.back} roughness={0.6} /></mesh>
        <mesh position={[0, 0, 0.0]}><planeGeometry args={[PW, PH]} /><meshStandardMaterial map={photo} emissiveMap={photo} emissive="#ffffff" emissiveIntensity={0.5} roughness={0.55} metalness={0} /></mesh>
        {bar(PW + 0.34, 0.16, 0, PH / 2 + 0.08)}{bar(PW + 0.34, 0.16, 0, -PH / 2 - 0.08)}
        {bar(0.16, PH, -PW / 2 - 0.08, 0)}{bar(0.16, PH, PW / 2 + 0.08, 0)}
        {[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => (<mesh key={sx + '_' + sy} position={[sx * (PW / 2 + 0.08), sy * (PH / 2 + 0.08), 0.02]}><sphereGeometry args={[0.1, 12, 10]} /><meshStandardMaterial {...st.frame} /></mesh>))}
        {kind === 'chapel'
          ? (<group position={[0, PH / 2 + 0.38, 0]}><mesh><boxGeometry args={[0.1, 0.5, 0.08]} /><meshStandardMaterial {...st.frame} /></mesh><mesh position={[0, 0.07, 0]}><boxGeometry args={[0.32, 0.1, 0.08]} /><meshStandardMaterial {...st.frame} /></mesh></group>)
          : (<mesh position={[0, PH / 2 + 0.3, 0]}><coneGeometry args={[0.22, 0.4, 6]} /><meshStandardMaterial {...st.frame} /></mesh>)}
        <mesh position={[0, -0.1, -0.3]} rotation-x={0.32}><boxGeometry args={[0.1, PH * 0.8, 0.06]} /><meshStandardMaterial color="#4a3018" roughness={0.7} /></mesh>
      </group>
      {/* 兩旁小燭台（發光點由場景嘅粒子系統負責） */}
      {[-0.78, 0.78].map((px) => (<group key={px} position={[px, 0.92, 0.12]}><mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.09, 0.11, 0.04, 12]} /><meshStandardMaterial {...st.trim} /></mesh><mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.035, 0.035, 0.26, 8]} /><meshStandardMaterial color="#fff4dc" roughness={0.7} /></mesh><mesh position={[0, 0.33, 0]}><sphereGeometry args={[0.035, 8, 6]} /><meshBasicMaterial color="#ffd886" toneMapped={false} /></mesh></group>))}
    </group>
  );
}
