'use client';
// 大殿中央嘅巨型懸浮相框：2.4m × 3.0m 相片 + 鍍金雙層框 + 柔和光環 + 清晰名字牌
import * as THREE from 'three';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { canvasTex, glowTex, rng } from '../hall/textures';
import { slotLabel } from '../../lib/gifts';
import { drawPaw } from '../../lib/paw';

const PW = 2.4, PH = 3.0;                                    // 相片尺寸（約為展示櫃相片嘅 6 倍面積）
const GOLD = { color: '#d9ae55', metalness: 0.95, roughness: 0.32, envMapIntensity: 0.9 };

export function usePhoto(url, fa = PW / PH, placeholder = null) {
  const [tex, setTex] = useState(null);
  const ph = useMemo(() => canvasTex(512, 640, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#f6e3c0'); gr.addColorStop(1, '#d9b98a');
    drawPaw(g, w, h);
  }), []);
  useEffect(() => {
    if (!url) { setTex(null); return; }
    let dead = false, t;
    const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
    loader.load(url, (x) => {
      if (dead) { x.dispose(); return; }
      x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8;
      const ia = x.image.width / x.image.height;   // cover：填滿相框並置中裁切
      if (ia > fa) { x.repeat.set(fa / ia, 1); x.offset.set((1 - fa / ia) / 2, 0); } else { x.repeat.set(1, ia / fa); x.offset.set(0, (1 - ia / fa) / 2); }
      t = x; setTex(x);
    }, undefined, () => !dead && setTex(null));
    return () => { dead = true; t && t.dispose(); };
  }, [url]);
  return tex || placeholder || ph;
}

function plateTex(name, slot, sub) {
  return canvasTex(1024, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a1c10'); gr.addColorStop(1, '#140c06');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d9ae55'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    g.strokeStyle = 'rgba(217,174,85,0.5)'; g.lineWidth = 2; g.strokeRect(22, 22, w - 44, h - 44);
    g.fillStyle = '#ffe9bd'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const n = (name || '').slice(0, 10), fs = n.length > 6 ? 108 : 138;
    g.font = `700 ${fs}px "Noto Serif TC","PMingLiU","Songti TC",serif`; g.fillText(n, w / 2, h / 2 - 20);
    g.fillStyle = '#d9ae55'; g.font = '500 38px "Noto Serif TC","PMingLiU",serif';
    g.fillText(sub || `編號 #${slotLabel(slot)}  ·  永遠被愛`, w / 2, h - 52);
  });
}

export default function GrandFrame({ pet, position, rotY = 0, tint = '#ffe2a8', sub, scale = 0.88, onClick, sway = true, plate: showPlate = true }) {
  const photo = usePhoto(pet?.photoUrl || pet?.photo_url);
  const plate = useMemo(() => plateTex(pet?.name || '', pet?.slot ?? 0, sub), [pet?.name, pet?.slot, sub]);
  const halo = useMemo(() => glowTex(), []);
  const root = useRef(), dust = useRef();
  const dots = useMemo(() => { const R = rng(11); return Array.from({ length: 36 }, () => ({ a: R() * 6.28, r: 1.9 + R() * 1.2, y: (R() - 0.5) * 4, s: 0.2 + R() * 0.5, z: (R() - 0.5) * 1.2 })); }, []);
  const O = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (root.current) { root.current.position.y = position[1] + Math.sin(t * 0.5) * 0.08; root.current.rotation.y = rotY + (sway ? Math.sin(t * 0.25) * 0.05 : 0); }
    if (dust.current) {
      dots.forEach((d, i) => { const a = d.a + t * 0.12 * d.s; O.position.set(Math.cos(a) * d.r, ((d.y + t * 0.1 * d.s + 2) % 4) - 2, d.z + Math.sin(a) * 0.4); O.scale.setScalar(0.035 + 0.02 * Math.sin(t + i)); O.updateMatrix(); dust.current.setMatrixAt(i, O.matrix); });
      dust.current.instanceMatrix.needsUpdate = true;
    }
  });
  if (!pet) return null;
  const OW = PW + 0.5, OH = PH + 0.5;
  const bar = (w, h, x, y, d = 0.2) => <mesh position={[x, y, 0]}><boxGeometry args={[w, h, d]} /><meshStandardMaterial {...GOLD} /></mesh>;
  return (
    <group position={[position[0], position[1], position[2]]} rotation-y={rotY} scale={scale} ref={root}
      onClick={onClick ? (e) => { if (e.delta > 6) return; e.stopPropagation(); onClick(pet); } : undefined}
      onPointerOver={onClick ? () => (document.body.style.cursor = 'pointer') : undefined} onPointerOut={onClick ? () => (document.body.style.cursor = '') : undefined}>
      {/* 光環（背後柔光，唔會過曝） */}
      <sprite position={[0, 0, -0.35]} scale={[7.5, 8.5, 1]}><spriteMaterial map={halo} color={tint} transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
      <mesh position={[0, 0.1, -0.3]}><torusGeometry args={[2.35, 0.025, 8, 80]} /><meshBasicMaterial color={tint} transparent opacity={0.55} toneMapped={false} /></mesh>
      <mesh position={[0, 0.1, -0.3]}><torusGeometry args={[2.65, 0.012, 8, 80]} /><meshBasicMaterial color={tint} transparent opacity={0.3} toneMapped={false} /></mesh>
      {/* 相片（前後兩面；以自發光貼圖保持清晰，唔受場景暗角影響） */}
      {[0, Math.PI].map((r) => (
        <mesh key={r} rotation-y={r} position={[0, 0, r ? -0.04 : 0.04]}>
          <planeGeometry args={[PW, PH]} />
          <meshStandardMaterial map={photo} emissiveMap={photo} emissive="#ffffff" emissiveIntensity={0.5} roughness={0.55} metalness={0} />
        </mesh>
      ))}
      <mesh><boxGeometry args={[PW + 0.02, PH + 0.02, 0.06]} /><meshStandardMaterial color="#120a05" /></mesh>
      {/* 雙層鍍金框 */}
      {bar(OW + 0.2, 0.22, 0, OH / 2 + 0.01)}{bar(OW + 0.2, 0.22, 0, -OH / 2 - 0.01)}
      {bar(0.22, OH, -OW / 2 - 0.01, 0)}{bar(0.22, OH, OW / 2 + 0.01, 0)}
      {bar(PW + 0.1, 0.08, 0, PH / 2 + 0.05, 0.14)}{bar(PW + 0.1, 0.08, 0, -PH / 2 - 0.05, 0.14)}
      {bar(0.08, PH + 0.1, -PW / 2 - 0.05, 0, 0.14)}{bar(0.08, PH + 0.1, PW / 2 + 0.05, 0, 0.14)}
      {[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => (<mesh key={sx + '_' + sy} position={[sx * (OW / 2 + 0.01), sy * (OH / 2 + 0.01), 0]}><sphereGeometry args={[0.17, 16, 12]} /><meshStandardMaterial {...GOLD} /></mesh>))}
      {/* 頂部皇冠 */}
      <mesh position={[0, OH / 2 + 0.35, 0]}><coneGeometry args={[0.28, 0.5, 4]} /><meshStandardMaterial {...GOLD} /></mesh>
      <mesh position={[0, OH / 2 + 0.7, 0]}><sphereGeometry args={[0.1, 12, 10]} /><meshBasicMaterial color={tint} toneMapped={false} /></mesh>
      {showPlate && (<>
      <mesh position={[0, -OH / 2 - 0.62, 0.06]}><planeGeometry args={[2.9, 0.725]} /><meshBasicMaterial map={plate} toneMapped={false} /></mesh>
      <mesh position={[0, -OH / 2 - 0.62, 0.0]}><boxGeometry args={[2.98, 0.8, 0.08]} /><meshStandardMaterial {...GOLD} /></mesh>
      <mesh position={[0, -OH / 2 - 0.62, -0.05]} rotation-y={Math.PI}><planeGeometry args={[2.9, 0.725]} /><meshBasicMaterial map={plate} toneMapped={false} /></mesh>
      </>)}
      {/* 細光塵 */}
      <instancedMesh ref={dust} args={[undefined, undefined, dots.length]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshBasicMaterial color={tint} transparent opacity={0.7} toneMapped={false} /></instancedMesh>
    </group>
  );
}
