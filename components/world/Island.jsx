'use client';
import * as THREE from 'three';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { canvasTex, woodTex, rng, glowTex } from '../hall/textures';
import { ISLAND, PROM, PATH_W, CHAPEL, TEMPLE, ROCKET, STALLS, HALL, INCENSE } from '../hall/layout';

const Inst = ({ count, fill, children, ...rest }) => {
  const ref = useRef();
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
      const col = fill(o, i); o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix);
      if (col) ref.current.setColorAt(i, c.set(col));
    }
    ref.current.instanceMatrix.needsUpdate = true; if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false} {...rest}>{children}</instancedMesh>;
};

// 木板道區塊 [cx, cz, w, d]
const WALKS = [
  [0, 51, PATH_W, 74], [0, 20, 20, 12], [-19.25, 44, 31.5, 5], [19.25, 44, 31.5, 5], [11.5, 66, 16, 4],
  [0, (PROM.z0 + PROM.z1) / 2, PROM.x1 - PROM.x0, PROM.z1 - PROM.z0],
];
const inRect = (x, z, r, m = 0) => x > r[0] - r[2] / 2 - m && x < r[0] + r[2] / 2 + m && z > r[1] - r[3] / 2 - m && z < r[1] + r[3] / 2 + m;
function blocked(x, z, m = 1.5) {
  if (x > -HALL.W / 2 - 3 && x < HALL.W / 2 + 3 && z < 17 + m && z > -52) return true;
  if (WALKS.some((w) => inRect(x, z, w, m))) return true;
  if (x > CHAPEL.x0 - 4 && x < CHAPEL.x1 + 4 && z > CHAPEL.z0 - 4 && z < CHAPEL.z1 + 4) return true;
  if (x > TEMPLE.x0 - 8 && x < TEMPLE.x1 + 4 && z > TEMPLE.z0 - 4 && z < TEMPLE.z1 + 4) return true;
  if (Math.hypot(x - ROCKET.x, z - ROCKET.z) < ROCKET.r + 4) return true;
  if (STALLS.some((s) => Math.hypot(x - s.x, z - s.z) < 4)) return true;
  return false;
}

function Ground() {
  const grass = useMemo(() => canvasTex(512, 512, (g, w, h) => {
    const r = rng(3); g.fillStyle = '#3f7d3a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const l = 28 + r() * 22; g.fillStyle = `hsla(${88 + r() * 30},${45 + r() * 20}%,${l}%,0.35)`; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 5); }
  }, { repeat: [60, 58] }), []);
  const stone = useMemo(() => woodTex('#4a4540', [20, 1]), []);
  const w = ISLAND.x1 - ISLAND.x0, d = ISLAND.z1 - ISLAND.z0, cx = (ISLAND.x0 + ISLAND.x1) / 2, cz = (ISLAND.z0 + ISLAND.z1) / 2;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[cx, -0.15, cz]}><planeGeometry args={[w, d]} /><meshStandardMaterial map={grass} roughness={0.95} metalness={0} envMapIntensity={0.3} polygonOffset polygonOffsetFactor={10} polygonOffsetUnits={10} /></mesh>
      {[[cx, ISLAND.z0 - 0.7, w + 3, 1.5], [cx, ISLAND.z1 + 0.7, w + 3, 1.5], [ISLAND.x0 - 0.7, cz, 1.5, d], [ISLAND.x1 + 0.7, cz, 1.5, d]].map(([x, z, ww, dd], i) => (
        <mesh key={i} position={[x, -0.3, z]}><boxGeometry args={[ww, 1.2, dd]} /><meshStandardMaterial map={stone} color="#bdb5a8" roughness={0.9} /></mesh>
      ))}
    </group>
  );
}

function Boardwalk() {
  const plank = useMemo(() => woodTex('#7a5a38', [1, 1]), []);
  const mats = useMemo(() => WALKS.map(([, , w, d]) => { const t = plank.clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, w / 3), Math.max(1, d / 3)); return t; }), [plank]);
  return (
    <group>
      {WALKS.map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, -0.0, z]}><boxGeometry args={[w, 0.1, d]} /><meshStandardMaterial map={mats[i]} color="#d9bf9a" roughness={0.75} metalness={0.02} /></mesh>
      ))}
      {/* 木板道邊緣的黃銅燈帶 */}
      <mesh position={[0, 0.06, PROM.z0 - 0.02]}><boxGeometry args={[PROM.x1 - PROM.x0, 0.02, 0.06]} /><meshBasicMaterial color="#ffcf8a" toneMapped={false} /></mesh>
    </group>
  );
}

function Railing() {
  const n = 73, z = PROM.z1 + 0.35;
  return (
    <group>
      <Inst count={n} fill={(o, i) => { o.position.set(PROM.x0 + i * 2, 0.55, z); o.scale.set(0.12, 1.1, 0.12); }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#5a3d22" roughness={0.6} /></Inst>
      <mesh position={[0, 1.12, z]}><boxGeometry args={[PROM.x1 - PROM.x0 + 0.2, 0.1, 0.16]} /><meshStandardMaterial color="#6b4a2a" roughness={0.5} /></mesh>
      <mesh position={[0, 0.65, z]}><boxGeometry args={[PROM.x1 - PROM.x0, 0.05, 0.05]} /><meshStandardMaterial color="#c8a05a" metalness={1} roughness={0.3} /></mesh>
      <mesh position={[0, 0.3, z]}><boxGeometry args={[PROM.x1 - PROM.x0, 0.05, 0.05]} /><meshStandardMaterial color="#c8a05a" metalness={1} roughness={0.3} /></mesh>
    </group>
  );
}

function Lamps({ envRef }) {
  const spots = useMemo(() => { const a = []; for (let z = 24; z <= 84; z += 10) { a.push([-4.4, z], [4.4, z]); } for (let x = -66; x <= 66; x += 11) a.push([x, PROM.z0 + 0.8]); return a; }, []);
  const glow = useMemo(() => glowTex('rgba(255,222,160,1)', 'rgba(255,200,120,0)'), []);
  const m = useRef(), pool = useRef();
  useFrame(() => { const e = envRef.current; if (!e) return; const v = Math.min(1, e.wNight + e.wDusk * 0.9 + e.gloom * 0.5); m.current.opacity = v * 0.95; pool.current.opacity = v * 0.5; });
  return (
    <group>
      <Inst count={spots.length} fill={(o, i) => { o.position.set(spots[i][0], 1.9, spots[i][1]); o.scale.set(0.09, 3.8, 0.09); }}><cylinderGeometry args={[1, 1, 1, 8]} /><meshStandardMaterial color="#2a2a2e" metalness={0.8} roughness={0.4} /></Inst>
      <Inst count={spots.length} fill={(o, i) => { o.position.set(spots[i][0], 3.85, spots[i][1]); o.scale.setScalar(0.28); }}><sphereGeometry args={[1, 12, 10]} /><meshBasicMaterial color="#fff0c8" toneMapped={false} /></Inst>
      <Inst count={spots.length} fill={(o, i) => { o.position.set(spots[i][0], 3.85, spots[i][1]); o.scale.setScalar(2.6); }}><planeGeometry args={[1, 1]} /><meshBasicMaterial ref={m} map={glow} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} opacity={0} side={THREE.DoubleSide} /></Inst>
      <Inst count={spots.length} fill={(o, i) => { o.position.set(spots[i][0], 0.08, spots[i][1]); o.rotation.x = -Math.PI / 2; o.scale.setScalar(7); }}><planeGeometry args={[1, 1]} /><meshBasicMaterial ref={pool} map={glow} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} opacity={0} /></Inst>
    </group>
  );
}

function Benches() {
  const spots = useMemo(() => [[-5.2, 30, 1], [5.2, 34, -1], [-5.2, 62, 1], [5.2, 76, -1], [-20, 41.3, 0], [20, 46.7, 0]], []);
  return (
    <group>
      <Inst count={spots.length} fill={(o, i) => { o.position.set(spots[i][0], 0.45, spots[i][1]); o.rotation.y = spots[i][2] === 0 ? 0 : spots[i][2] > 0 ? Math.PI / 2 : -Math.PI / 2; o.scale.set(1.8, 0.1, 0.55); }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#6b4a2a" roughness={0.6} /></Inst>
      <Inst count={spots.length} fill={(o, i) => { const s = spots[i]; const ang = s[2] === 0 ? 0 : s[2] > 0 ? Math.PI / 2 : -Math.PI / 2; o.position.set(s[0] + (s[2] === 0 ? 0 : -s[2] * 0.25), 0.85, s[1] + (s[2] === 0 ? (s[1] < 44 ? -0.25 : 0.25) : 0)); o.rotation.y = ang; o.scale.set(1.8, 0.5, 0.08); }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#5a3d22" roughness={0.6} /></Inst>
    </group>
  );
}

function Plants({ envRef }) {
  const trees = useMemo(() => {
    const r = rng(41), out = []; let guard = 0;
    while (out.length < 90 && guard++ < 4000) {
      const x = ISLAND.x0 + 4 + r() * (ISLAND.x1 - ISLAND.x0 - 8), z = 18 + r() * 74;
      if (blocked(x, z, 2.5)) continue;
      out.push({ x, z, s: 0.8 + r() * 0.9, cherry: r() < 0.28, hue: r() });
    }
    // 大廳後面（北面）也種一些
    for (let i = 0; i < 20; i++) { const x = ISLAND.x0 + 4 + r() * (ISLAND.x1 - ISLAND.x0 - 8), z = -56 + r() * 20; if (!blocked(x, z, 2)) out.push({ x, z, s: 1 + r() * 0.8, cherry: false, hue: r() }); }
    return out;
  }, []);
  const blades = useMemo(() => {
    const r = rng(8), out = []; let guard = 0;
    while (out.length < 9000 && guard++ < 60000) { const x = ISLAND.x0 + 3 + r() * (ISLAND.x1 - ISLAND.x0 - 6), z = ISLAND.z0 + 4 + r() * (ISLAND.z1 - ISLAND.z0 - 6); if (!blocked(x, z, 0.8)) out.push([x, z, r()]); }
    return out;
  }, []);
  const flowers = useMemo(() => { const r = rng(9), out = []; let g = 0; while (out.length < 700 && g++ < 9000) { const x = ISLAND.x0 + 4 + r() * (ISLAND.x1 - ISLAND.x0 - 8), z = 18 + r() * 74; if (!blocked(x, z, 1)) out.push([x, z, ['#ff8fb8', '#ffd84a', '#ffffff', '#b99cff', '#ff7a5a'][Math.floor(r() * 5)]]); } return out; }, []);
  const bladeMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
    m.userData.t = { value: 0 };
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = m.userData.t;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n float k = position.y * 2.5; vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]); transformed.x += sin(uT * 1.6 + ip.x * 0.35 + ip.z * 0.2) * 0.1 * k; transformed.z += cos(uT * 1.3 + ip.z * 0.3) * 0.06 * k;');
    };
    return m;
  }, []);
  useFrame(({ clock }) => { bladeMat.userData.t.value = clock.elapsedTime; });
  void envRef;
  return (
    <group>
      <Inst count={trees.length} fill={(o, i) => { const t = trees[i]; o.position.set(t.x, 1.0 * t.s, t.z); o.scale.set(0.22 * t.s, 2.0 * t.s, 0.22 * t.s); }}><cylinderGeometry args={[1, 1.3, 1, 7]} /><meshStandardMaterial color="#5a3d22" roughness={0.9} /></Inst>
      <Inst count={trees.length} fill={(o, i) => { const t = trees[i]; o.position.set(t.x, 2.7 * t.s, t.z); o.scale.set(1.5 * t.s, 1.3 * t.s, 1.5 * t.s); return t.cherry ? '#ffb3cf' : `hsl(${95 + t.hue * 40},45%,${26 + t.hue * 14}%)`; }}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial roughness={0.85} flatShading /></Inst>
      <Inst count={trees.length} fill={(o, i) => { const t = trees[i]; o.position.set(t.x + 0.5 * t.s, 3.3 * t.s, t.z - 0.3 * t.s); o.scale.set(1.0 * t.s, 0.9 * t.s, 1.0 * t.s); return t.cherry ? '#ffc9dd' : `hsl(${100 + t.hue * 40},50%,${32 + t.hue * 12}%)`; }}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial roughness={0.85} flatShading /></Inst>
      <Inst count={blades.length} material={bladeMat} fill={(o, i) => { const b = blades[i]; o.position.set(b[0], 0.15, b[1]); o.rotation.y = b[2] * 6; o.scale.set(1, 0.6 + b[2] * 0.9, 1); return `hsl(${85 + b[2] * 40},${50 + b[2] * 20}%,${26 + b[2] * 20}%)`; }}><coneGeometry args={[0.05, 0.4, 3]} /></Inst>
      <Inst count={flowers.length} fill={(o, i) => { o.position.set(flowers[i][0], 0.18, flowers[i][1]); o.scale.setScalar(0.07); return flowers[i][2]; }}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial roughness={0.6} emissiveIntensity={0.2} /></Inst>
    </group>
  );
}

// 岸邊浪花（會流動的白色泡沫帶）
function Shore() {
  const foam = useMemo(() => canvasTex(256, 64, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); const r = rng(5);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.4})`; g.fillRect(r() * w, 6 + r() * (h - 12), 4 + r() * 18, 1 + r() * 2); }
  }, { repeat: [30, 1], srgb: true }), []);
  useFrame(({ clock }) => { foam.offset.x = clock.elapsedTime * 0.02; });
  const edge = (x, z, w, d, ry) => (
    <mesh key={x + ':' + z} position={[x, -0.82, z]} rotation={[-Math.PI / 2, 0, ry]}><planeGeometry args={[w, d]} /><meshBasicMaterial map={foam} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
  );
  const w = ISLAND.x1 - ISLAND.x0, d = ISLAND.z1 - ISLAND.z0, cx = (ISLAND.x0 + ISLAND.x1) / 2, cz = (ISLAND.z0 + ISLAND.z1) / 2;
  return <group>{edge(cx, ISLAND.z1 + 3.2, w + 8, 4, 0)}{edge(cx, ISLAND.z0 - 3.2, w + 8, 4, 0)}{edge(ISLAND.x0 - 3.2, cz, d + 8, 4, Math.PI / 2)}{edge(ISLAND.x1 + 3.2, cz, d + 8, 4, Math.PI / 2)}</group>;
}

// 維港上來回的渡輪
function Boats({ envRef }) {
  const boats = useRef([]), lit = useRef();
  const defs = useMemo(() => [{ z: 150, x: -200, v: 7, c: '#2f7a4a' }, { z: 210, x: 100, v: -5, c: '#f0f0f0' }, { z: 260, x: -80, v: 9, c: '#c04a3a' }, { z: 120, x: 160, v: -4, c: '#3a6fc0' }], []);
  useFrame((_, dt) => {
    defs.forEach((b, i) => { b.x += b.v * Math.min(dt, 0.1); if (b.x > 320) b.x = -320; if (b.x < -320) b.x = 320; const g = boats.current[i]; if (g) { g.position.set(b.x, -0.7 + Math.sin(performance.now() / 900 + i) * 0.06, b.z); g.rotation.z = Math.sin(performance.now() / 1300 + i) * 0.02; g.rotation.y = b.v > 0 ? 0 : Math.PI; } });
    const e = envRef.current; if (e && lit.current) lit.current.opacity = Math.min(1, e.wNight + e.wDusk);
  });
  const glow = useMemo(() => glowTex(), []);
  return (
    <group>
      {defs.map((b, i) => (
        <group key={i} ref={(g) => (boats.current[i] = g)}>
          <mesh position={[0, 0.5, 0]}><boxGeometry args={[14, 1.2, 4]} /><meshStandardMaterial color={b.c} roughness={0.6} /></mesh>
          <mesh position={[0, 1.9, 0]}><boxGeometry args={[9, 1.4, 3.2]} /><meshStandardMaterial color="#f4f1ea" roughness={0.5} /></mesh>
          <mesh position={[0, 2.8, 0]}><boxGeometry args={[7, 0.2, 3.4]} /><meshStandardMaterial color="#e9e3d6" /></mesh>
          <mesh position={[-1.5, 3.6, 0]}><cylinderGeometry args={[0.4, 0.5, 1.4, 10]} /><meshStandardMaterial color="#222" /></mesh>
          <sprite position={[0, 2.2, 0]} scale={[12, 6, 1]}><spriteMaterial ref={i === 0 ? lit : undefined} map={glow} color="#ffd9a0" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
        </group>
      ))}
    </group>
  );
}

export default function Island({ envRef, onGround }) {
  return (
    <group>
      <group onPointerDown={onGround}><Ground /><Boardwalk /></group>
      <Railing /><Lamps envRef={envRef} /><Benches /><Plants envRef={envRef} /><Shore /><Boats envRef={envRef} />
    </group>
  );
}
