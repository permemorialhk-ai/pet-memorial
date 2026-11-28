'use client';
import * as THREE from 'three';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import { HALL, ELEVATOR, DOOR } from './layout';
import { marbleTex, woodTex, glowTex, washTex, labelTex, canvasTex } from './textures';
import { FLOOR_INFO } from '../../lib/gifts';

const HW = HALL.W / 2, LEN = HALL.Z_FRONT - HALL.Z_END, ZC = (HALL.Z_FRONT + HALL.Z_END) / 2;

/** 一次設定很多個實例的矩陣（fill 可回傳顏色） */
function Inst({ count, fill, children, ...rest }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
      const c = fill(o, i);
      o.updateMatrix();
      ref.current.setMatrixAt(i, o.matrix);
      if (c) ref.current.setColorAt(i, c);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false} {...rest}>{children}</instancedMesh>;
}

const BRASS = { color: '#c8a05a', metalness: 1, roughness: 0.28, envMapIntensity: 1.3 };

/* ------------------------------ 地板 ------------------------------ */
function Floor({ quality, onFloor }) {
  const map = useMemo(() => { const t = marbleTex(); t.repeat.set(4, LEN / 4); return t; }, []);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, ZC]} onPointerDown={onFloor}>
      <planeGeometry args={[HALL.W, LEN]} />
      {quality === 'low'
        ? <meshStandardMaterial map={map} roughness={0.28} metalness={0.4} envMapIntensity={0.75} polygonOffset polygonOffsetFactor={4} polygonOffsetUnits={4} />
        : <MeshReflectorMaterial map={map} resolution={512} blur={[200, 60]} mixBlur={1.1} mixStrength={2.4} mixContrast={1}
            polygonOffset polygonOffsetFactor={4} polygonOffsetUnits={4} roughness={0.75} metalness={0.5} color="#b8ada0" depthScale={0.6} minDepthThreshold={0.4} maxDepthThreshold={1.3} envMapIntensity={0.75} mirror={0} />}
    </mesh>
  );
}

/* ------------------------------ 牆身 ------------------------------ */
function Walls({ accent }) {
  const wood = useMemo(() => woodTex('#2a190e', [LEN / 3, 2]), []);
  const frontWood = useMemo(() => woodTex('#2a190e', [3, 2]), []);
  const stone = useMemo(() => woodTex('#f3e2bd', [LEN / 4, 2]), []);   // R51：外牆改淺暖米色
  const accentCol = useMemo(() => new THREE.Color(accent), [accent]);
  const wm = { color: '#9a7a66', roughness: 0.5, metalness: 0.08, envMapIntensity: 0.7 };
  const dw = DOOR.w / 2, sideW = HW - dw;
  const outer = { color: '#fff0d2', roughness: 0.85, metalness: 0.02 };
  return (
    <group>
      {/* 內牆 */}
      <mesh position={[-HW, HALL.H / 2, ZC]} rotation-y={Math.PI / 2}><planeGeometry args={[LEN, HALL.H]} /><meshStandardMaterial map={wood} {...wm} /></mesh>
      <mesh position={[HW, HALL.H / 2, (-3.5 + HALL.Z_END) / 2]} rotation-y={-Math.PI / 2}><planeGeometry args={[-3.5 - HALL.Z_END, HALL.H]} /><meshStandardMaterial map={wood} {...wm} /></mesh>
      {/* 正面牆：中間留出 5 米寬的大門 */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (dw + sideW / 2), HALL.H / 2, HALL.Z_FRONT]} rotation-y={Math.PI}><planeGeometry args={[sideW, HALL.H]} /><meshStandardMaterial map={frontWood} {...wm} /></mesh>
      ))}
      <mesh position={[0, (HALL.H + DOOR.h) / 2, HALL.Z_FRONT]} rotation-y={Math.PI}><planeGeometry args={[DOOR.w, HALL.H - DOOR.h]} /><meshStandardMaterial map={frontWood} {...wm} /></mesh>
      {/* 外牆（從島上看到的石材外殼）＋屋頂 */}
      <mesh position={[-HW - 0.23, HALL.H / 2, ZC]}><boxGeometry args={[0.4, HALL.H + 0.6, LEN + 0.4]} /><meshStandardMaterial map={stone} {...outer} /></mesh>
      <mesh position={[HW + 0.23, HALL.H / 2, (-3.5 + HALL.Z_END) / 2]}><boxGeometry args={[0.4, HALL.H + 0.6, -3.5 - HALL.Z_END + 0.4]} /><meshStandardMaterial map={stone} {...outer} /></mesh>
      {[-1, 1].map((s) => (<mesh key={s} position={[s * (dw + sideW / 2), HALL.H / 2, HALL.Z_FRONT + 0.23]}><boxGeometry args={[sideW, HALL.H + 0.6, 0.4]} /><meshStandardMaterial {...outer} /></mesh>))}
      <mesh position={[0, (HALL.H + DOOR.h) / 2, HALL.Z_FRONT + 0.23]}><boxGeometry args={[DOOR.w, HALL.H - DOOR.h + 0.6, 0.4]} /><meshStandardMaterial {...outer} /></mesh>
      <mesh position={[0, HALL.H + 0.34, ZC]}><boxGeometry args={[HALL.W + 1, 0.6, LEN + 0.8]} /><meshStandardMaterial color="#c9b898" roughness={0.9} /></mesh>
      {/* 大門黃銅門框 */}
      <mesh position={[0, DOOR.h + 0.08, HALL.Z_FRONT + 0.02]}><boxGeometry args={[DOOR.w + 0.3, 0.16, 0.3]} /><meshStandardMaterial {...BRASS} /></mesh>
      {[-1, 1].map((s) => (<mesh key={s} position={[s * (dw + 0.08), DOOR.h / 2, HALL.Z_FRONT + 0.02]}><boxGeometry args={[0.16, DOOR.h, 0.3]} /><meshStandardMaterial {...BRASS} /></mesh>))}
      {/* 踢腳線＋頂部飾線＋LED */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * (HW - 0.06), 0.12, ZC]}><boxGeometry args={[0.12, 0.24, LEN]} /><meshStandardMaterial {...BRASS} roughness={0.35} /></mesh>
          <mesh position={[s * (HW - 0.06), HALL.H - 0.4, ZC]}><boxGeometry args={[0.14, 0.12, LEN]} /><meshStandardMaterial {...BRASS} roughness={0.35} /></mesh>
          <mesh position={[s * (HW - 0.1), HALL.H - 0.52, ZC]}><boxGeometry args={[0.06, 0.04, LEN]} /><meshBasicMaterial color="#ffd9a0" toneMapped={false} /></mesh>
          <mesh position={[s * (HW - 0.12), 0.27, ZC]}><boxGeometry args={[0.04, 0.025, LEN]} /><meshBasicMaterial color={accentCol} toneMapped={false} /></mesh>
        </group>
      ))}
      {/* 壁柱 */}
      <Inst count={28} fill={(o, i) => { const s = i < 14 ? -1 : 1, k = i % 14; o.position.set(s * (HW - 0.045), 4.1, 12 - k * 4.6); o.scale.set(0.09, 8.2, 0.14); }}>
        <boxGeometry args={[1, 1, 1]} /><meshStandardMaterial {...BRASS} />
      </Inst>
    </group>
  );
}

/* 大門：只有 1F 可以出入；上層是關閉的玻璃牆。走近自動打開 */
function Door({ floor, avatarRef }) {
  const l = useRef(), r = useRef(), open = useRef(0);
  const dw = DOOR.w / 2;
  useFrame((_, dt) => {
    const a = avatarRef.current;
    const near = floor === 0 && Math.abs(a.x) < 4.2 && Math.abs(a.z - HALL.Z_FRONT) < 4 ? 1 : 0;
    open.current += (near - open.current) * Math.min(1, dt * 4);
    const s = open.current * (dw - 0.1);
    l.current.position.x = -dw / 2 - s; r.current.position.x = dw / 2 + s;
  });
  const mat = <meshPhysicalMaterial color="#cfe6ff" transparent opacity={0.22} roughness={0.05} envMapIntensity={2} depthWrite={false} side={THREE.DoubleSide} />;
  return (
    <group position={[0, DOOR.h / 2, HALL.Z_FRONT + 0.05]}>
      {[l, r].map((ref, i) => (
        <group key={i} ref={ref} position={[(i ? 1 : -1) * dw / 2, 0, 0]}>
          <mesh><boxGeometry args={[dw - 0.05, DOOR.h - 0.05, 0.03]} />{mat}</mesh>
          <mesh position={[(i ? -1 : 1) * (dw / 2 - 0.05), 0, 0]}><boxGeometry args={[0.06, DOOR.h - 0.05, 0.06]} /><meshStandardMaterial {...BRASS} /></mesh>
          <mesh position={[0, 0, 0]}><boxGeometry args={[dw - 0.05, 0.05, 0.05]} /><meshStandardMaterial {...BRASS} /></mesh>
        </group>
      ))}
    </group>
  );
}

/* ------------------------------ 天花＋筒燈 ------------------------------ */
const DL_X = [-6, -2, 2, 6];
const DL_Z = Array.from({ length: 16 }, (_, i) => 12 - i * 4);
function Ceiling({ quality }) {
  const ceilTex = useMemo(() => woodTex('#1d1109', [4, LEN / 4]), []);
  const pool = useMemo(() => glowTex('rgba(255,214,150,0.9)', 'rgba(255,200,120,0)'), []);
  const halo = useMemo(() => glowTex('rgba(255,236,200,1)', 'rgba(255,220,160,0)'), []);
  const lights = useMemo(() => DL_Z.flatMap((z) => DL_X.map((x) => [x, z])), []);
  const beamMat = <meshStandardMaterial color="#24150c" roughness={0.55} metalness={0.15} />;
  return (
    <group>
      <mesh position={[0, HALL.H, ZC]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[HALL.W, LEN]} />
        <meshStandardMaterial map={ceilTex} roughness={0.7} metalness={0.05} />
      </mesh>
      {/* 藻井橫樑／縱樑 */}
      <Inst count={17} fill={(o, i) => { o.position.set(0, HALL.H - 0.15, 14 - i * 4); o.scale.set(HALL.W, 0.3, 0.28); }}><boxGeometry args={[1, 1, 1]} />{beamMat}</Inst>
      <Inst count={5} fill={(o, i) => { o.position.set(-8 + i * 4, HALL.H - 0.15, ZC); o.scale.set(0.28, 0.3, LEN); }}><boxGeometry args={[1, 1, 1]} />{beamMat}</Inst>
      {/* 筒燈本體 */}
      <Inst count={lights.length} fill={(o, i) => { o.position.set(lights[i][0], HALL.H - 0.02, lights[i][1]); o.rotation.x = Math.PI / 2; }}>
        <circleGeometry args={[0.13, 20]} /><meshBasicMaterial color="#fff2d6" toneMapped={false} side={THREE.DoubleSide} />
      </Inst>
      <Inst count={lights.length} fill={(o, i) => { o.position.set(lights[i][0], HALL.H - 0.03, lights[i][1]); o.rotation.x = Math.PI / 2; o.scale.setScalar(1.7); }}>
        <ringGeometry args={[0.13, 0.17, 20]} /><meshStandardMaterial {...BRASS} side={THREE.DoubleSide} />
      </Inst>
      {/* 天花光暈 */}
      <Inst count={lights.length} fill={(o, i) => { o.position.set(lights[i][0], HALL.H - 0.05, lights[i][1]); o.rotation.x = Math.PI / 2; o.scale.setScalar(1.5); }}>
        <planeGeometry args={[1, 1]} /><meshBasicMaterial map={halo} transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </Inst>
      {/* 地面光池 */}
      <Inst count={lights.length} fill={(o, i) => { o.position.set(lights[i][0], 0.045, lights[i][1]); o.rotation.x = -Math.PI / 2; o.scale.setScalar(4.4); }}>
        <planeGeometry args={[1, 1]} /><meshBasicMaterial map={pool} transparent opacity={quality === 'low' ? 0.26 : 0.2} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </Inst>
    </group>
  );
}

/* ------------------------------ 落地玻璃 ------------------------------ */
function GlassWalls() {
  const frame = { color: '#1a1410', metalness: 0.9, roughness: 0.35, envMapIntensity: 1 };
  const glassMat = <meshPhysicalMaterial color="#cfe6ff" transparent opacity={0.06} roughness={0.05} metalness={0} depthWrite={false} envMapIntensity={1.5} side={THREE.DoubleSide} />;
  return (
    <group>
      {/* 盡頭落地玻璃 */}
      <mesh position={[0, HALL.H / 2, HALL.Z_END + 0.02]}><planeGeometry args={[HALL.W, HALL.H]} />{glassMat}</mesh>
      <Inst count={9} fill={(o, i) => { o.position.set(-8 + i * 2, HALL.H / 2, HALL.Z_END + 0.05); o.scale.set(0.12, HALL.H, 0.16); }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial {...frame} /></Inst>
      {[0.15, 4.1, HALL.H - 0.15].map((y) => (
        <mesh key={y} position={[0, y, HALL.Z_END + 0.05]}><boxGeometry args={[HALL.W, 0.12, 0.16]} /><meshStandardMaterial {...frame} /></mesh>
      ))}
      {/* 大堂右側落地玻璃 */}
      <mesh position={[HW - 0.02, HALL.H / 2, (HALL.Z_FRONT - 3.5) / 2]} rotation-y={-Math.PI / 2}><planeGeometry args={[HALL.Z_FRONT + 3.5, HALL.H]} />{glassMat}</mesh>
      <Inst count={8} fill={(o, i) => { o.position.set(HW - 0.05, HALL.H / 2, 14 - i * 2.5); o.scale.set(0.16, HALL.H, 0.12); }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial {...frame} /></Inst>
      {[0.15, 4.1, HALL.H - 0.15].map((y) => (
        <mesh key={y} position={[HW - 0.05, y, (HALL.Z_FRONT - 3.5) / 2]}><boxGeometry args={[0.16, 0.12, HALL.Z_FRONT + 3.5]} /><meshStandardMaterial {...frame} /></mesh>
      ))}
    </group>
  );
}

/* ------------------------------ 大堂：招牌、地標、吊燈 ------------------------------ */
function Lobby({ floor }) {
  const info = FLOOR_INFO[floor];
  const sign = useMemo(() => labelTex(['毛孩紀念島', 'PET MEMORIAL ISLAND'], 1024, 256, { color: '#f0cf8a', sizes: [120, 40], weight: 700 }), []);
  const plaque = useMemo(() => canvasTex(512, 160, (g, w, h) => {
    g.fillStyle = '#0d0805'; g.fillRect(0, 0, w, h);
    g.strokeStyle = info.accent; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = info.accent; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 84px "Noto Serif TC",serif'; g.fillText(info.n, 120, h / 2 + 4);
    g.font = '700 54px "Noto Serif TC",serif'; g.fillText(info.name, 350, h / 2 + 4);
  }), [info]);
  const ring = useMemo(() => Array.from({ length: 28 }, (_, i) => [Math.cos((i / 28) * 6.283) * 1.5, Math.sin((i / 28) * 6.283) * 1.5]), []);
  return (
    <group>
      {/* 招牌 */}
      <mesh position={[0, 6.0, HALL.Z_FRONT - 0.04]} rotation-y={Math.PI}><planeGeometry args={[7, 1.75]} /><meshBasicMaterial map={sign} transparent toneMapped={false} /></mesh>
      <mesh position={[0, 6.0, HALL.Z_FRONT - 0.02]} rotation-y={Math.PI}><planeGeometry args={[7.3, 2.0]} /><meshStandardMaterial color="#0e0805" roughness={0.6} /></mesh>
      {/* 地面黃銅圓環 */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.04, 6]}><ringGeometry args={[2.3, 2.42, 64]} /><meshStandardMaterial {...BRASS} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.04, 6]}><ringGeometry args={[1.7, 1.74, 64]} /><meshStandardMaterial {...BRASS} /></mesh>
      {/* 樓層名牌 */}
      <mesh position={[-HW + 0.05, 5.6, 1.2]} rotation-y={Math.PI / 2}><planeGeometry args={[3.2, 1]} /><meshBasicMaterial map={plaque} toneMapped={false} /></mesh>
      {/* 吊燈 */}
      <group position={[0, 6.6, 6]}>
        <mesh position={[0, 1.0, 0]}><cylinderGeometry args={[0.02, 0.02, 2, 6]} /><meshStandardMaterial {...BRASS} /></mesh>
        <mesh rotation-x={Math.PI / 2}><torusGeometry args={[1.5, 0.03, 8, 64]} /><meshStandardMaterial {...BRASS} /></mesh>
        <mesh rotation-x={Math.PI / 2} position={[0, -0.35, 0]}><torusGeometry args={[0.9, 0.025, 8, 48]} /><meshStandardMaterial {...BRASS} /></mesh>
        {ring.map(([x, z], i) => (
          <group key={i} position={[x, 0, z]}>
            <mesh position={[0, -0.12, 0]}><sphereGeometry args={[0.055, 10, 8]} /><meshBasicMaterial color="#fff0cf" toneMapped={false} /></mesh>
            <mesh position={[0, -0.4, 0]}><coneGeometry args={[0.03, 0.5, 6]} /><meshStandardMaterial color="#e8d8b0" roughness={0.2} metalness={0.6} transparent opacity={0.75} /></mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/* ------------------------------ 升降機 ------------------------------ */
function Elevator({ floor, avatarRef, onOpen, doorsKick }) {
  const left = useRef(), right = useRef(), open = useRef(0);
  const info = FLOOR_INFO[floor];
  const ind = useMemo(() => canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#050302'; g.fillRect(0, 0, w, h);
    g.fillStyle = info.accent; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = info.accent; g.shadowBlur = 16;
    g.font = '700 82px "Courier New",monospace'; g.fillText(info.n, w / 2, h / 2 + 4);
  }), [info]);
  const E = ELEVATOR;
  useFrame((_, dt) => {
    const a = avatarRef.current;
    const near = Math.hypot(a.x - (E.x + 0.6), a.z - E.z) < 3.4 ? 1 : 0;
    const want = Math.max(near, doorsKick.current > 0 ? 1 : 0);
    if (doorsKick.current > 0) doorsKick.current -= dt;
    open.current += (want - open.current) * Math.min(1, dt * 3);
    const s = open.current * 0.58;
    left.current.position.z = -0.325 - s; right.current.position.z = 0.325 + s;
  });
  const steel = { color: '#b8b4ac', metalness: 1, roughness: 0.32, envMapIntensity: 1.2 };
  return (
    <group position={[E.x, 0, E.z]} onPointerDown={(e) => { e.stopPropagation(); onOpen(); }}>
      {/* 門框 */}
      <mesh position={[0.02, E.h / 2, 0]}><boxGeometry args={[0.22, E.h + 0.3, E.w + 0.4]} /><meshStandardMaterial {...BRASS} /></mesh>
      {/* 門內 */}
      <mesh position={[-0.12, E.h / 2, 0]}><boxGeometry args={[0.1, E.h, E.w - 0.1]} /><meshStandardMaterial color="#120d09" roughness={0.9} /></mesh>
      <mesh position={[0.15, E.h / 2, 0]}><boxGeometry args={[0.04, E.h, 1.3]} /><meshBasicMaterial color="#ffdca0" transparent opacity={0.0} /></mesh>
      <group position={[0.2, 0, 0]}>
        <mesh ref={left} position={[0, E.h / 2, -0.325]}><boxGeometry args={[0.05, E.h - 0.05, 1.28]} /><meshStandardMaterial {...steel} /></mesh>
        <mesh ref={right} position={[0, E.h / 2, 0.325]}><boxGeometry args={[0.05, E.h - 0.05, 1.28]} /><meshStandardMaterial {...steel} /></mesh>
      </group>
      {/* 樓層顯示器 */}
      <mesh position={[0.2, E.h + 0.55, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[1.1, 0.55]} /><meshBasicMaterial map={ind} toneMapped={false} /></mesh>
      <mesh position={[0.17, E.h + 0.55, 0]}><boxGeometry args={[0.06, 0.65, 1.22]} /><meshStandardMaterial {...BRASS} /></mesh>
      {/* 召喚按鈕 */}
      <mesh position={[0.1, 1.2, E.w / 2 + 0.55]}><boxGeometry args={[0.06, 0.45, 0.2]} /><meshStandardMaterial {...BRASS} /></mesh>
      <mesh position={[0.14, 1.3, E.w / 2 + 0.55]}><sphereGeometry args={[0.035, 10, 8]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} /></mesh>
      <mesh position={[0.14, 1.12, E.w / 2 + 0.55]}><sphereGeometry args={[0.035, 10, 8]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} /></mesh>
      <mesh position={[0.35, 1.5, 0]}><sphereGeometry args={[1.6, 16, 8]} /><meshBasicMaterial visible={false} /></mesh>
    </group>
  );
}

export default function Architecture({ floor, quality, accent, avatarRef, onFloor, onElevator, doorsKick }) {
  return (
    <group>
      <Floor quality={quality} onFloor={onFloor} />
      <Walls accent={accent} />
      <Ceiling quality={quality} />
      <GlassWalls />
      <Lobby floor={floor} />
      <Elevator floor={floor} avatarRef={avatarRef} onOpen={onElevator} doorsKick={doorsKick} />
      <Door floor={floor} avatarRef={avatarRef} />
    </group>
  );
}
