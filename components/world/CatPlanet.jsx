'use client';
// 喵星：貓薄荷森林、漂浮貓抓板、星光魚池，以及用真實毛孩資料生成的居民
import * as THREE from 'three';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { rng, canvasTex, glowTex } from '../hall/textures';
import { Inst } from './util';
import { RocketBody } from './Rocket';
import { planetOf } from '../../lib/planets';
import { drawPaw } from '../../lib/paw';

export const PLANET = { R: 60, spawn: { x: 0, z: 9 }, rocket: { x: 0, z: 0 } };
export const PONDS = [{ x: -26, z: 18, r: 8 }, { x: 30, z: -22, r: 10 }, { x: 12, z: 36, r: 7 }, { x: -34, z: -26, r: 6 }];
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rawH = (x, z) => 2.2 * Math.sin(x * 0.07 + 1) * Math.cos(z * 0.06) + 1.3 * Math.sin(x * 0.13 + z * 0.11) + 0.6 * Math.sin(z * 0.21) * Math.cos(x * 0.17);
const pondLevel = PONDS.map((p) => rawH(p.x, p.z) * sstep(0, 12, Math.hypot(p.x, p.z)));
export function planetY(x, z) {
  const r = Math.hypot(x, z);
  let h = rawH(x, z) * sstep(2, 14, r);
  PONDS.forEach((p, i) => {
    const d = Math.hypot(x - p.x, z - p.z), w = 1 - sstep(p.r * 0.95, p.r * 1.7, d);
    if (w > 0) h = h + (pondLevel[i] - 1.1 * (1 - sstep(0, p.r, d)) - h) * w;
  });
  return h - sstep(55, 66, r) * 16;
}
// ---- 樹的位置（固定亂數，所有裝置一致）----
const TREES = (() => {
  const R = rng(77), out = [];
  for (let k = 0; k < 900 && out.length < 150; k++) {
    const a = R() * Math.PI * 2, d = 10 + Math.sqrt(R()) * 46, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (PONDS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 3)) continue;
    if (out.some((t) => Math.hypot(t.x - x, t.z - z) < 3.4)) continue;
    out.push({ x, z, s: 0.8 + R() * 1.1, c: R(), rot: R() * 6.28 });
  }
  return out;
})();
export function planetColliders() {
  return {
    boxes: [],
    circles: [{ x: 0, z: 0, r: 2.4 }, ...PONDS.map((p) => ({ x: p.x, z: p.z, r: p.r - 0.4 })), ...TREES.map((t) => ({ x: t.x, z: t.z, r: 0.5 * t.s }))],
    bounds: { r: PLANET.R - 1, cx: 0, cz: 0 },
  };
}


/* ---------------- 各星球主題 ---------------- */
const THEMES = {
  cat:    { bg: '#0b0720', fog: '#3a2070', top: [.035,.02,.12], mid: [.22,.07,.38], hor: [.95,.42,.62], aur: [.1,.9,.7], ga: '#2f9d8a', gb: '#7a4fd0', gd: '#e86aa8', under: '#3c2563', pal: ['#2bd9b2', '#8a5cff', '#ff6ab0', '#3fe08a'], trunk: '#5a3b78', hemi: ['#b79bff', '#2a1850'], sun: '#ffd9b8', rim: '#79e7ff', big: '#ffb86c', ring: '#ffd9a0', moon: '#9fe8ff', float: 'scratcher' },
  dog:    { bg: '#1a1008', fog: '#7a4a28', top: [.08,.1,.26], mid: [.36,.2,.34], hor: [1.0,.66,.32], aur: [1.0,.8,.3], ga: '#6fae3c', gb: '#c8963c', gd: '#e0702c', under: '#6b4a28', pal: ['#8ccf3a', '#f2b632', '#ff8a3c', '#5cc86a'], trunk: '#7a4f2a', hemi: ['#ffe0a8', '#4a3018'], sun: '#ffe3b0', rim: '#ffb86c', big: '#ff9a4a', ring: '#ffd27a', moon: '#fff0b0', float: 'bone' },
  rabbit: { bg: '#180d1c', fog: '#8a5a8a', top: [.18,.12,.34], mid: [.55,.32,.55], hor: [1.0,.74,.82], aur: [1.0,.6,.85], ga: '#7fd8b0', gb: '#ffb6d0', gd: '#c9a8ff', under: '#7a5a8a', pal: ['#ff9ec7', '#c9a8ff', '#9ff0d0', '#ffe08a'], trunk: '#a07090', hemi: ['#ffd9ee', '#5a3a6a'], sun: '#ffe9f2', rim: '#c9a8ff', big: '#ffd0e6', ring: '#fff0f8', moon: '#ffffff', float: 'carrot' },
  other:  { bg: '#04121a', fog: '#1d5a66', top: [.02,.1,.2], mid: [.06,.3,.42], hor: [.5,.95,.85], aur: [.4,1.0,.6], ga: '#2ab0a0', gb: '#3a7ad8', gd: '#a8f06a', under: '#1d4a5a', pal: ['#7affd1', '#6ab8ff', '#c8f06a', '#ffd27a'], trunk: '#2a6a6a', hemi: ['#bff5ee', '#12384a'], sun: '#e6fff6', rim: '#6ab8ff', big: '#7affd1', ring: '#c8fff0', moon: '#e8ffff', float: 'lantern' },
};
let THM = THEMES.cat;

/* ---------------- 天空 ---------------- */
const skyMat = () => new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { t: { value: 0 }, cTop: { value: new THREE.Vector3(...THM.top) }, cMid: { value: new THREE.Vector3(...THM.mid) }, cHor: { value: new THREE.Vector3(...THM.hor) }, cAur: { value: new THREE.Vector3(...THM.aur) } },
  vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `varying vec3 vD; uniform float t; uniform vec3 cTop, cMid, cHor, cAur;
  float h(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  void main(){
    vec3 d = normalize(vD); float y = d.y;
    vec3 top = cTop, mid = cMid, hor = cHor;
    vec3 c = mix(hor, mid, smoothstep(-.05,.35,y)); c = mix(c, top, smoothstep(.3,.9,y));
    if (y < 0.) c = mix(hor*.6, vec3(.05,.02,.1), smoothstep(0.,-.5,y));
    // 極光
    float a = sin(d.x*7.+t*.15+sin(d.z*5.+t*.2)*1.5)*.5+.5;
    c += cAur*pow(a,5.)*smoothstep(.1,.5,y)*smoothstep(.9,.45,y)*.45;
    // 星星
    vec3 g = floor(d*130.); float s = h(g); float tw = .6+.4*sin(t*2.+s*40.);
    c += vec3(1.,.95,.9) * step(.9965,s) * tw * smoothstep(.0,.25,y);
    gl_FragColor = vec4(c,1.);
  }`,
});
function Sky() {
  const m = useMemo(skyMat, []);
  const ring = useRef();
  useFrame(({ clock, camera }) => { m.uniforms.t.value = clock.elapsedTime; if (ring.current) ring.current.position.copy(camera.position); });
  return (
    <group ref={ring}>
      <mesh renderOrder={-10} frustumCulled={false}><sphereGeometry args={[900, 32, 24]} /><primitive object={m} attach="material" /></mesh>
      <group position={[-420, 300, -520]} rotation={[0.4, 0, -0.35]}>
        <mesh><sphereGeometry args={[90, 40, 30]} /><meshBasicMaterial color={THM.big} fog={false} toneMapped={false} /></mesh>
        <mesh rotation-x={Math.PI / 2}><ringGeometry args={[125, 190, 80]} /><meshBasicMaterial color={THM.ring} transparent opacity={0.55} side={THREE.DoubleSide} fog={false} toneMapped={false} /></mesh>
      </group>
      <mesh position={[380, 380, -600]}><sphereGeometry args={[46, 32, 24]} /><meshBasicMaterial color={THM.moon} fog={false} toneMapped={false} /></mesh>
    </group>
  );
}

/* ---------------- 地形 ---------------- */
function Ground() {
  const geo = useMemo(() => {
    const S = 140, n = 150, g = new THREE.PlaneGeometry(S, S, n, n); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), a = new THREE.Color(THM.ga), b = new THREE.Color(THM.gb), d = new THREE.Color(THM.gd);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = planetY(x, z); p.setY(i, y);
      const k = 0.5 + 0.5 * Math.sin(x * 0.11 + z * 0.07) * Math.cos(z * 0.13), m = 0.5 + 0.5 * Math.sin(x * 0.31 + z * 0.29);
      c.copy(a).lerp(b, k).lerp(d, Math.max(0, m - 0.6) * 1.2).multiplyScalar(0.58 + y * 0.04 + (Math.sin(x * 2.1) * Math.sin(z * 2.3)) * 0.05);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }, []);
  return (
    <group>
      <mesh geometry={geo}><meshStandardMaterial vertexColors roughness={0.95} /></mesh>
      <mesh position={[0, -30, 0]} rotation-x={Math.PI}><coneGeometry args={[66, 60, 20, 1, true]} /><meshStandardMaterial color={THM.under} roughness={1} flatShading side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

/* ---------------- 森林／花草／蘑菇 ---------------- */
function Forest() {
  const g = useMemo(() => glowTex(), []);
  const flowers = useMemo(() => { const R = rng(5), a = []; for (let i = 0; i < 520; i++) { const t = R() * 6.28, d = 4 + Math.sqrt(R()) * 52, x = Math.cos(t) * d, z = Math.sin(t) * d; if (PONDS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 0.6)) continue; a.push([x, z, R(), R()]); } return a; }, []);
  const mush = useMemo(() => { const R = rng(9), a = []; for (let i = 0; i < 46; i++) { const t = R() * 6.28, d = 8 + Math.sqrt(R()) * 46, x = Math.cos(t) * d, z = Math.sin(t) * d; if (PONDS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 1)) continue; a.push([x, z, 0.3 + R() * 0.5, R()]); } return a; }, []);
  const PAL = THM.pal;
  return (
    <group>
      <Inst count={TREES.length} fill={(o, i) => { const t = TREES[i]; o.position.set(t.x, planetY(t.x, t.z) + 1.1 * t.s, t.z); o.scale.set(0.2 * t.s, 1.1 * t.s, 0.2 * t.s); o.rotation.z = Math.sin(t.rot) * 0.07; }}><cylinderGeometry args={[0.7, 1, 2, 8]} /><meshStandardMaterial color={THM.trunk} roughness={0.9} /></Inst>
      <Inst count={TREES.length} fill={(o, i) => { const t = TREES[i]; o.position.set(t.x, planetY(t.x, t.z) + 2.7 * t.s, t.z); o.scale.set(1.5 * t.s, 1.05 * t.s, 1.5 * t.s); o.rotation.y = t.rot; return PAL[Math.floor(t.c * 4) % 4]; }}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial roughness={0.7} emissive="#2a1060" emissiveIntensity={0.35} flatShading /></Inst>
      <Inst count={TREES.length} fill={(o, i) => { const t = TREES[i]; o.position.set(t.x + 0.1, planetY(t.x, t.z) + 3.7 * t.s, t.z); o.scale.set(1.0 * t.s, 0.8 * t.s, 1.0 * t.s); o.rotation.y = t.rot + 1; return PAL[(Math.floor(t.c * 4) + 1) % 4]; }}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial roughness={0.7} emissive="#2a1060" emissiveIntensity={0.35} flatShading /></Inst>
      <Inst count={TREES.length} fill={(o, i) => { const t = TREES[i]; o.position.set(t.x, planetY(t.x, t.z) + 4.6 * t.s, t.z); o.scale.setScalar(0.22 * t.s); }}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#e9c8ff" toneMapped={false} /></Inst>
      <Inst count={flowers.length} fill={(o, i) => { const f = flowers[i]; o.position.set(f[0], planetY(f[0], f[1]) + 0.2, f[1]); o.scale.set(0.12, 0.3 + f[2] * 0.3, 0.12); return PAL[Math.floor(f[3] * 4)]; }}><coneGeometry args={[1, 1, 5]} /><meshStandardMaterial emissive="#442266" emissiveIntensity={0.6} /></Inst>
      <Inst count={mush.length} fill={(o, i) => { const m = mush[i]; o.position.set(m[0], planetY(m[0], m[1]) + m[2] * 0.5, m[1]); o.scale.set(m[2], m[2] * 0.6, m[2]); return PAL[Math.floor(m[3] * 4)]; }}><sphereGeometry args={[0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial toneMapped={false} /></Inst>
      <Inst count={mush.length} fill={(o, i) => { const m = mush[i]; o.position.set(m[0], planetY(m[0], m[1]) + m[2] * 0.4, m[1]); o.scale.set(m[2] * 0.14, m[2] * 0.9, m[2] * 0.14); }}><cylinderGeometry args={[1, 1.4, 1, 6]} /><meshStandardMaterial color="#efe6ff" /></Inst>
      <Inst count={mush.length} fill={(o, i) => { const m = mush[i]; o.position.set(m[0], planetY(m[0], m[1]) + m[2] * 0.6, m[1]); o.scale.setScalar(m[2] * 3.4); }}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={g} color="#9a7bff" transparent opacity={0.45} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} /></Inst>
    </group>
  );
}

function FloatBody({ type, i, g }) {
  const base = <mesh position={[0, -0.9, 0]} rotation-x={Math.PI}><coneGeometry args={[1.6, 1.7, 7]} /><meshStandardMaterial color={THM.under} flatShading roughness={1} /></mesh>;
  const turf = <mesh><cylinderGeometry args={[1.6, 1.5, 0.25, 18]} /><meshStandardMaterial color={THM.ga} roughness={0.8} /></mesh>;
  const glow = <sprite position={[0, 1.6, 0]} scale={[6, 6, 1]}><spriteMaterial map={g} color={THM.pal[i % 4]} transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>;
  if (type === 'bone') return (<>{base}{turf}<group position={[0, 1.6, 0]} rotation-z={Math.PI / 2 - 0.3}><mesh><cylinderGeometry args={[0.28, 0.28, 2.8, 14]} /><meshStandardMaterial color="#fff4de" roughness={0.6} /></mesh>{[[-1.4, 0.3], [-1.4, -0.3], [1.4, 0.3], [1.4, -0.3]].map(([x, z], k) => (<mesh key={k} position={[x, 0, z]}><sphereGeometry args={[0.42, 14, 12]} /><meshStandardMaterial color="#fff4de" roughness={0.6} /></mesh>))}</group>{glow}</>);
  if (type === 'carrot') return (<>{base}{turf}<group position={[0, 1.5, 0]} rotation-z={0.25}><mesh rotation-x={Math.PI}><coneGeometry args={[0.6, 2.8, 16]} /><meshStandardMaterial color="#ff8a2c" roughness={0.6} /></mesh>{[-0.3, 0, 0.3].map((r, k) => (<mesh key={k} position={[r * 0.8, 1.7, 0]} rotation-z={r}><coneGeometry args={[0.16, 1.1, 6]} /><meshStandardMaterial color="#5cd05c" /></mesh>))}</group>{glow}</>);
  return (<>{base}{turf}<mesh position={[0, 1.8, 0]}><sphereGeometry args={[0.8, 18, 14]} /><meshBasicMaterial color="#fff2b0" toneMapped={false} /></mesh><mesh position={[0, 1.8, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[1.1, 0.05, 8, 32]} /><meshBasicMaterial color={THM.pal[0]} toneMapped={false} /></mesh><mesh position={[0, 0.7, 0]}><cylinderGeometry args={[0.03, 0.03, 1.8, 6]} /><meshStandardMaterial color="#cfd8dc" /></mesh>{glow}</>);
}
/* ---------------- 漂浮貓抓板 ---------------- */
const SCR = [[-14, 7, -14], [16, 9, 12], [-30, 6, 2], [34, 8, 14], [4, 10, -34], [-8, 7, 30], [26, 11, -10], [-44, 9, 22]];
function Floaters() {
  const refs = useRef([]), g = useMemo(() => glowTex(), []);
  const rope = useMemo(() => canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#c9a36a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a6a3a'; c.lineWidth = 3; for (let y = 0; y < h; y += 6) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 3); c.stroke(); } }, { repeat: [1, 4] }), []);
  useFrame(({ clock }) => { const t = clock.elapsedTime; refs.current.forEach((r, i) => { if (!r) return; r.position.y = SCR[i][1] + Math.sin(t * 0.6 + i * 1.7) * 0.6; r.rotation.y = t * 0.12 + i; r.rotation.z = Math.sin(t * 0.4 + i) * 0.05; }); });
  return (
    <group>
      {SCR.map(([x, y, z], i) => (
        <group key={i} position={[x, y, z]} ref={(r) => (refs.current[i] = r)}>
          {THM.float !== 'scratcher' && <FloatBody type={THM.float} i={i} g={g} />}
          {THM.float === 'scratcher' && (<>
          <mesh position={[0, -0.9, 0]} rotation-x={Math.PI}><coneGeometry args={[1.6, 1.7, 7]} /><meshStandardMaterial color="#5a4a8a" flatShading roughness={1} /></mesh>
          <mesh position={[0, 0, 0]}><cylinderGeometry args={[1.6, 1.5, 0.25, 18]} /><meshStandardMaterial color="#4cd8a8" roughness={0.8} /></mesh>
          <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[0.28, 0.28, 2.6, 14]} /><meshStandardMaterial map={rope} roughness={1} /></mesh>
          <mesh position={[0, 2.9, 0]}><boxGeometry args={[1.5, 0.22, 1.5]} /><meshStandardMaterial color="#ff8ac0" roughness={0.9} /></mesh>
          <mesh position={[0.5, 3.15, 0.5]} rotation-z={0.2}><coneGeometry args={[0.22, 0.45, 4]} /><meshStandardMaterial color="#ff8ac0" /></mesh>
          <mesh position={[-0.5, 3.15, 0.5]} rotation-z={-0.2}><coneGeometry args={[0.22, 0.45, 4]} /><meshStandardMaterial color="#ff8ac0" /></mesh>
          <mesh position={[0, 1.4, 0.5]} rotation-x={0.4}><boxGeometry args={[0.7, 1.6, 0.08]} /><meshStandardMaterial map={rope} roughness={1} /></mesh>
          <mesh position={[0, 2.0, 0]}><torusGeometry args={[0.6, 0.04, 8, 28]} /><meshBasicMaterial color="#b5ffe9" toneMapped={false} /></mesh>
          <mesh position={[0.9, 3.25, 0]}><sphereGeometry args={[0.12, 10, 8]} /><meshBasicMaterial color="#ffdf6a" toneMapped={false} /></mesh>
          <sprite position={[0, 1.6, 0]} scale={[6, 6, 1]}><spriteMaterial map={g} color="#7affd1" transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
        </>)}
        </group>
      ))}
    </group>
  );
}

/* ---------------- 星光魚池 ---------------- */
const pondMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false,
  uniforms: { t: { value: 0 } },
  vertexShader: 'varying vec2 vU; void main(){ vU = uv - .5; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `varying vec2 vU; uniform float t;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  void main(){
    float r = length(vU)*2.; if (r>1.) discard;
    vec3 c = mix(vec3(.02,.05,.2), vec3(.1,.3,.6), r*.6);
    float w = sin((vU.x+t*.05)*38.)*sin((vU.y-t*.04)*34.) * .5+.5; c += vec3(.0,.25,.35)*pow(w,3.)*.5;
    vec2 g = floor((vU+.5)*46.); float s = h(g); float tw = pow(.5+.5*sin(t*2.5+s*60.), 6.);
    c += vec3(.8,.95,1.)*step(.93,s)*tw*1.6;
    float edge = smoothstep(.82,1.,r); c = mix(c, vec3(.5,.9,1.), edge*.6);
    gl_FragColor = vec4(c, .93 - edge*.25);
  }`,
});
function Ponds() {
  const m = useMemo(pondMat, []), fishRef = useRef(), g = useMemo(() => glowTex(), []);
  const fish = useMemo(() => { const R = rng(31), a = []; PONDS.forEach((p, pi) => { for (let k = 0; k < 7; k++) a.push({ pi, ph: R() * 10, per: 3.2 + R() * 3, rad: p.r * (0.2 + R() * 0.55), ang: R() * 6.28, sp: 0.2 + R() * 0.4, c: ['#ffb36b', '#ff6ab0', '#7affd1', '#fff27a'][k % 4] }); }); return a; }, []);
  const O = useMemo(() => new THREE.Object3D(), []);
  useLayoutEffect(() => { const c = new THREE.Color(); fish.forEach((f, i) => fishRef.current.setColorAt(i, c.set(f.c))); fishRef.current.instanceColor.needsUpdate = true; }, [fish]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime; m.uniforms.t.value = t;
    fish.forEach((f, i) => {
      const p = PONDS[f.pi], lv = pondLevel[f.pi] - 0.3, u = ((t + f.ph) % f.per) / f.per, jump = u < 0.28 ? u / 0.28 : -1;
      const a = f.ang + t * f.sp, cx = p.x + Math.cos(a) * f.rad, cz = p.z + Math.sin(a) * f.rad;
      if (jump >= 0) { const y = Math.sin(jump * Math.PI) * 1.8; O.position.set(cx, lv + y, cz); O.rotation.set(0, -a + Math.PI / 2, (jump - 0.5) * 1.8); O.scale.set(0.5, 0.22, 0.2); }
      else { O.position.set(cx, lv - 0.2, cz); O.scale.set(0, 0, 0); }
      O.updateMatrix(); fishRef.current.setMatrixAt(i, O.matrix);
    });
    fishRef.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      {PONDS.map((p, i) => (
        <group key={i}>
          <mesh position={[p.x, pondLevel[i] - 0.3, p.z]} rotation-x={-Math.PI / 2}><planeGeometry args={[p.r * 2.1, p.r * 2.1]} /><primitive object={m} attach="material" /></mesh>
          <pointLight position={[p.x, pondLevel[i] + 1.2, p.z]} color="#6ad8ff" intensity={18} distance={p.r * 2.6} decay={2} />
          <sprite position={[p.x, pondLevel[i], p.z]} scale={[p.r * 3, p.r * 3, 1]}><spriteMaterial map={g} color="#6ad8ff" transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
        </group>
      ))}
      <instancedMesh ref={fishRef} args={[undefined, undefined, fish.length]} frustumCulled={false}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial emissive="#ffffff" emissiveIntensity={0.55} roughness={0.4} /></instancedMesh>
    </group>
  );
}

/* ---------------- 居民：真實毛孩 ---------------- */
const MAXP = 200, TCOLS = 8, TROWS = 25, TW = 256, TH = 80;
const hash = (n) => { let x = Math.imul(n + 1, 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; return (x >>> 0) / 4294967295; };
const COATS = ['#f2a65a', '#9aa0aa', '#2e2a30', '#f4efe6', '#e7c9a0', '#b8793e', '#c9c2d6', '#d98a6c'];
function useTagAtlas(pets) {
  const st = useMemo(() => {
    const c = document.createElement('canvas'); c.width = TCOLS * TW; c.height = TROWS * TH;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true;
    return { c, g: c.getContext('2d'), tex, imgs: new Map(), raf: 0, sig: '' };
  }, []);
  useEffect(() => {
    const url = (p) => p.photoUrl || p.photo_url || '';
    const sig = pets.map((p) => p.slot + p.name + (p.wings ? 'w' : '') + url(p).length).join('|');
    if (sig === st.sig) return; st.sig = sig;
    const redraw = () => {
      cancelAnimationFrame(st.raf);
      st.raf = requestAnimationFrame(() => {
        const g = st.g; g.clearRect(0, 0, st.c.width, st.c.height);
        pets.slice(0, MAXP).forEach((p, i) => {
          const x = (i % TCOLS) * TW, y = Math.floor(i / TCOLS) * TH;
          g.save(); g.translate(x, y);
          g.fillStyle = 'rgba(18,10,40,0.78)'; g.beginPath(); g.roundRect(4, 4, TW - 8, TH - 8, 34); g.fill();
          g.strokeStyle = p.wings ? 'rgba(255,230,160,0.95)' : 'rgba(170,150,255,0.8)'; g.lineWidth = 3; g.stroke();
          g.save(); g.beginPath(); g.arc(40, TH / 2, 28, 0, 7); g.clip();
          const im = st.imgs.get(url(p));
          if (im && im.complete && im.naturalWidth) { const k = Math.max(56 / im.width, 56 / im.height); g.drawImage(im, 40 - im.width * k / 2, TH / 2 - im.height * k / 2, im.width * k, im.height * k); }
          else { g.save(); g.translate(0, 0); drawPaw(g, 80, TH); g.restore(); }
          g.restore();
          g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle';
          const nm = (p.name || '').slice(0, 7); g.font = `700 ${nm.length > 4 ? 28 : 32}px "Noto Sans TC","PingFang HK",sans-serif`; g.fillText(nm, 80, TH / 2 + 1);
          if (p.wings) { g.font = '22px serif'; g.fillText('👼', TW - 40, TH / 2); }
          g.restore();
        });
        st.tex.needsUpdate = true;
      });
    };
    redraw();
    pets.slice(0, MAXP).forEach((p) => { const u = url(p); if (!u || st.imgs.has(u)) return; const im = new Image(); if (!u.startsWith('data:')) im.crossOrigin = 'anonymous'; im.onload = redraw; im.src = u; st.imgs.set(u, im); });
  }, [pets, st]);
  useEffect(() => () => { cancelAnimationFrame(st.raf); st.tex.dispose(); }, [st]);
  return st.tex;
}
const inPond = (x, z, m = 0.8) => PONDS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + m);

const IM = ({ r, n, children, ...rest }) => <instancedMesh ref={r} args={[undefined, undefined, n]} frustumCulled={false} {...rest}>{children}</instancedMesh>;
const EAR = {
  cat:    { geo: 'cone',   p: [0.15, 0.97, 0.5],  s: [0.09, 0.13, 0.06], rz: 0.25 },
  dog:    { geo: 'sphere', p: [0.25, 0.82, 0.48], s: [0.06, 0.17, 0.11], rz: 0.35 },
  rabbit: { geo: 'sphere', p: [0.1, 1.2, 0.44],   s: [0.06, 0.3, 0.05],  rz: 0.12 },
  other:  { geo: 'sphere', p: [0.17, 0.95, 0.5],  s: [0.08, 0.08, 0.06], rz: 0 },
};
function Residents({ pets, onPick, species = 'cat', avatarRef, summon }) {
  const ER = EAR[species] || EAR.cat;
  const list = useMemo(() => pets.slice(0, MAXP), [pets]);
  const sim = useRef(new Map()), first = useRef(true);
  const refs = { body: useRef(), head: useRef(), ear: useRef(), tail: useRef(), paw: useRef(), eye: useRef(), wing: useRef(), tag: useRef() };
  const tagTex = useTagAtlas(list);
  const O = useMemo(() => new THREE.Object3D(), []);
  O.rotation.order = 'YXZ';
  const wingIdx = useMemo(() => list.map((p, i) => (p.wings ? i : -1)).filter((i) => i >= 0), [list]);
  const tagGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1), a = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 3), 3), c = new THREE.InstancedBufferAttribute(new Float32Array(MAXP), 1);
    a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPos', a); g.setAttribute('aCell', c); return g;
  }, []);
  const tagMat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { map: { value: tagTex }, cols: { value: TCOLS }, rows: { value: TROWS }, size: { value: new THREE.Vector2(1.7, 0.53) } },
    vertexShader: `attribute vec3 aPos; attribute float aCell; varying vec2 vUv; varying float vD; uniform vec2 size; uniform float cols; uniform float rows;
      void main(){ vec4 mv = modelViewMatrix*vec4(aPos,1.0); vD = length(mv.xyz); float s = clamp(vD/9.,0.4,2.0); mv.xy += position.xy*size*s;
        gl_Position = projectionMatrix*mv; float cx = mod(aCell,cols), cy = floor(aCell/cols); vUv = vec2((cx+uv.x)/cols, 1.-(cy+1.-uv.y)/rows); }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD;
      void main(){ vec4 c = texture2D(map, vUv); if (c.a < .03 || vD > 55.) discard; gl_FragColor = c;\n #include <colorspace_fragment>\n }`,
  }), [tagTex]);

  // 顏色與 aCell：名單變化時重算
  useLayoutEffect(() => {
    const col = new THREE.Color(), n = list.length;
    list.forEach((p, i) => {
      const coat = COATS[Math.floor(hash(p.slot) * COATS.length)];
      ['body', 'head', 'tail'].forEach((k) => refs[k].current.setColorAt(i, col.set(coat)));
      [0, 1].forEach((j) => refs.ear.current.setColorAt(i * 2 + j, col.set(coat).offsetHSL(0, 0, -0.05)));
      for (let j = 0; j < 4; j++) refs.paw.current.setColorAt(i * 4 + j, col.set(coat).lerp(new THREE.Color('#ffffff'), 0.6));
      refs.eye.current.setColorAt(i * 2, col.set('#1b1b24')); refs.eye.current.setColorAt(i * 2 + 1, col.set('#1b1b24'));
      tagGeo.attributes.aCell.setX(i, i);
    });
    ['body', 'head', 'tail', 'ear', 'paw', 'eye'].forEach((k) => { const m = refs[k].current; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
    tagGeo.attributes.aCell.needsUpdate = true;
    // 新增毛孩：第一次載入直接站在地上；之後出現的從天上掉下來
    const R = rng(Math.floor(Math.random() * 1e6)), seen = sim.current;
    list.forEach((p) => {
      if (seen.has(p.slot)) return;
      let x, z, k = 0; do { const a = R() * 6.28, d = 6 + Math.sqrt(R()) * 46; x = Math.cos(a) * d; z = Math.sin(a) * d; k++; } while (inPond(x, z) && k < 20);
      seen.set(p.slot, { x, z, y: first.current ? planetY(x, z) : planetY(x, z) + 40 + R() * 8, vy: 0, ang: R() * 6.28, tx: x, tz: z, mode: 'idle', t: R() * 2, sp: 1.1 + R() * 1.1, ph: R() * 10, s: 0.95 + hash(p.slot + 7) * 0.2 });
    });
    if (list.length) first.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list]);
  // R57：召喚自己嘅毛孩——由天上降落喺主角身邊
  useLayoutEffect(() => {
    if (!summon?.key) return; const me = avatarRef?.current; if (!me) return;
    (summon.slots || []).forEach((sl, k) => {
      const rec = sim.current.get(sl); if (!rec) return;
      const a = (k / Math.max(1, summon.slots.length)) * 6.28 + 0.8, d = 2.2 + (k % 2) * 0.8;
      rec.x = me.x + Math.cos(a) * d; rec.z = me.z + Math.sin(a) * d; rec.tx = rec.x; rec.tz = rec.z; rec.mode = 'idle'; rec.t = 2 + k; rec.vy = 0;
      rec.y = planetY(rec.x, rec.z) + 22 + k * 3; rec.ang = Math.atan2(me.x - rec.x, me.z - rec.z);
    });
  }, [summon?.key]); // eslint-disable-line
  useLayoutEffect(() => { Object.values(refs).forEach((r) => { if (r.current && r.current.isInstancedMesh) r.current.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 400); }); }, []); // eslint-disable-line

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05), t = clock.elapsedTime, n = list.length;
    const put = (mesh, idx, rec, lx, ly, lz, sx, sy, sz, rx = 0, rz = 0, yoff = 0, bob = 0) => {
      const ca = Math.cos(rec.ang), sa = Math.sin(rec.ang), s = rec.s;
      O.position.set(rec.x + (lx * ca + lz * sa) * s, rec.y + yoff + (ly + bob) * s, rec.z + (-lx * sa + lz * ca) * s);
      O.rotation.set(rx, rec.ang, rz); O.scale.set(sx * s, sy * s, sz * s); O.updateMatrix(); mesh.setMatrixAt(idx, O.matrix);
    };
    const pos = tagGeo.attributes.aPos;
    let wi = 0;
    for (let i = 0; i < n; i++) {
      const rec = sim.current.get(list[i].slot); if (!rec) continue;
      const gy = planetY(rec.x, rec.z);
      if (rec.y > gy + 0.01 || rec.vy > 0) {                                  // 從天上掉下來
        rec.vy -= 14 * dt; rec.y += rec.vy * dt;
        if (rec.y <= gy) { rec.y = gy; rec.vy = rec.vy < -4 ? -rec.vy * 0.35 : 0; }
      } else {
        rec.t -= dt;
        if (rec.mode === 'walk') {
          let dx = rec.tx - rec.x, dz = rec.tz - rec.z; const d = Math.hypot(dx, dz);
          if (d < 0.3) { rec.mode = 'idle'; rec.t = 1 + Math.random() * 3; }
          else {
            const want = Math.atan2(dx, dz); let da = want - rec.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); rec.ang += da * Math.min(1, dt * 6);
            const nx = rec.x + (dx / d) * rec.sp * dt, nz = rec.z + (dz / d) * rec.sp * dt;
            if (!inPond(nx, nz, 0.3) && Math.hypot(nx, nz) < PLANET.R - 4) { rec.x = nx; rec.z = nz; } else { rec.mode = 'idle'; rec.t = 0.3; }
            for (const tr of TREES) { const ex = rec.x - tr.x, ez = rec.z - tr.z, dd = Math.hypot(ex, ez), m = 0.6 * tr.s + 0.35; if (dd < m && dd > 1e-3) { rec.x = tr.x + (ex / dd) * m; rec.z = tr.z + (ez / dd) * m; } }
          }
        } else if (rec.t <= 0) {
          const r = Math.random();
          if (r < 0.55) { const a = Math.random() * 6.28, d = 3 + Math.random() * 10; rec.tx = rec.x + Math.cos(a) * d; rec.tz = rec.z + Math.sin(a) * d; if (inPond(rec.tx, rec.tz, 1) || Math.hypot(rec.tx, rec.tz) > PLANET.R - 6) { rec.t = 0.2; } else { rec.mode = 'walk'; rec.sp = 1.0 + Math.random() * 1.4; } }
          else if (r < 0.8) { rec.mode = 'hop'; rec.t = 1.6 + Math.random(); }
          else { rec.mode = 'idle'; rec.t = 1.5 + Math.random() * 3; }
        } else if (rec.mode === 'hop') { rec.ang += dt * 1.2; if (rec.t < 0.05) rec.mode = 'idle'; }
        rec.y = gy;
      }
      const walking = rec.mode === 'walk', hop = rec.mode === 'hop' ? Math.abs(Math.sin((t + rec.ph) * 7)) * 0.55 : 0;
      const bob = walking ? Math.abs(Math.sin((t + rec.ph) * 9)) * 0.06 : Math.sin((t + rec.ph) * 2) * 0.01;
      const wag = Math.sin((t + rec.ph) * (walking ? 8 : 3)) * (walking ? 0.5 : 0.35);
      put(refs.body.current, i, rec, 0, 0.45, 0, 0.38, 0.32, 0.62, 0, 0, hop, bob);
      put(refs.head.current, i, rec, 0, 0.72, 0.52, 0.28, 0.26, 0.26, Math.sin((t + rec.ph) * 1.3) * 0.08, 0, hop, bob);
      put(refs.ear.current, i * 2, rec, -ER.p[0], ER.p[1], ER.p[2], ER.s[0], ER.s[1], ER.s[2], 0, ER.rz, hop, bob);
      put(refs.ear.current, i * 2 + 1, rec, ER.p[0], ER.p[1], ER.p[2], ER.s[0], ER.s[1], ER.s[2], 0, -ER.rz, hop, bob);
      put(refs.tail.current, i, rec, wag * 0.18, 0.72, -0.72, 0.07, 0.07, 0.42, -0.55, wag * 0.6, hop, bob);
      put(refs.eye.current, i * 2, rec, -0.1, 0.77, 0.76, 0.04, 0.05, 0.03, 0, 0, hop, bob);
      put(refs.eye.current, i * 2 + 1, rec, 0.1, 0.77, 0.76, 0.04, 0.05, 0.03, 0, 0, hop, bob);
      const st = walking ? Math.sin((t + rec.ph) * 9) * 0.16 : 0;
      put(refs.paw.current, i * 4, rec, -0.15, 0.1, 0.3 + st, 0.1, 0.09, 0.14, 0, 0, hop, 0);
      put(refs.paw.current, i * 4 + 1, rec, 0.15, 0.1, 0.3 - st, 0.1, 0.09, 0.14, 0, 0, hop, 0);
      put(refs.paw.current, i * 4 + 2, rec, -0.15, 0.1, -0.3 - st, 0.1, 0.09, 0.14, 0, 0, hop, 0);
      put(refs.paw.current, i * 4 + 3, rec, 0.15, 0.1, -0.3 + st, 0.1, 0.09, 0.14, 0, 0, hop, 0);
      if (list[i].wings && wi < wingIdx.length) {
        const fl = Math.sin((t + rec.ph) * 5) * 0.5 + 0.5;
        put(refs.wing.current, wi * 2, rec, -0.34, 0.95, -0.2, 0.55, 0.3, 0.05, 0, 0.6 + fl * 0.5, hop, bob);
        put(refs.wing.current, wi * 2 + 1, rec, 0.34, 0.95, -0.2, 0.55, 0.3, 0.05, 0, -0.6 - fl * 0.5, hop, bob);
        wi++;
      }
      pos.setXYZ(i, rec.x, rec.y + hop + 1.65 * rec.s, rec.z);
    }
    ['body', 'head', 'ear', 'tail', 'paw', 'eye', 'wing'].forEach((k) => { const m = refs[k].current; m.instanceMatrix.needsUpdate = true; });
    refs.body.current.count = refs.head.current.count = refs.tail.current.count = n;
    refs.ear.current.count = n * 2; refs.eye.current.count = n * 2; refs.paw.current.count = n * 4; refs.wing.current.count = wingIdx.length * 2;
    refs.tag.current.count = n; pos.needsUpdate = true;
  });

  const pick = (e) => { if (e.delta > 6) return; e.stopPropagation(); const p = list[e.instanceId]; if (p && onPick) onPick(p); };
  const over = (e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; };
  const out = () => { document.body.style.cursor = ''; };
  const std = <meshStandardMaterial roughness={0.8} />;
  return (
    <group>
      <IM r={refs.body} n={MAXP} onClick={pick} onPointerOver={over} onPointerOut={out}><sphereGeometry args={[1, 18, 14]} />{std}</IM>
      <IM r={refs.head} n={MAXP} onClick={pick} onPointerOver={over} onPointerOut={out}><sphereGeometry args={[1, 18, 14]} />{std}</IM>
      <IM r={refs.ear} n={MAXP * 2}>{ER.geo === 'cone' ? <coneGeometry args={[1, 1.4, 4]} /> : <sphereGeometry args={[1, 12, 10]} />}{std}</IM>
      <IM r={refs.tail} n={MAXP}><sphereGeometry args={[1, 10, 8]} />{std}</IM>
      <IM r={refs.paw} n={MAXP * 4}><sphereGeometry args={[1, 8, 6]} />{std}</IM>
      <IM r={refs.eye} n={MAXP * 2}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial /></IM>
      <IM r={refs.wing} n={MAXP * 2}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#ffffff" emissive="#fff3c0" emissiveIntensity={0.6} roughness={0.5} /></IM>
      <instancedMesh ref={refs.tag} args={[tagGeo, tagMat, MAXP]} frustumCulled={false} renderOrder={5} />
    </group>
  );
}

function ReturnRocket({ onRocket }) { return <group position={[0, planetY(0, 0) + 0.15, 0]} onClick={(e) => { if (e.delta > 6) return; e.stopPropagation(); onRocket && onRocket(); }} onPointerOver={() => { document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}><mesh position={[0, 0.05, 0]}><cylinderGeometry args={[3.6, 3.9, 0.3, 32]} /><meshStandardMaterial color="#8d93a0" metalness={0.5} roughness={0.5} /></mesh><group position={[0, 0.2, 0]} scale={0.8}><RocketBody /></group></group>; }

function PlanetLights() {
  return (<><hemisphereLight args={[THM.hemi[0], THM.hemi[1], 0.7]} /><directionalLight position={[-40, 60, 30]} color={THM.sun} intensity={1.05} /><directionalLight position={[50, 30, -40]} color={THM.rim} intensity={0.6} /></>);
}

export default function CatPlanet({ planet = 'cat', pets, onPick, onRocket, avatarRef, summon }) {
  THM = THEMES[planet] || THEMES.cat;                         // 以 key 重掛，主題只在掛載時讀取
  const species = planetOf(planet).species;
  return (
    <group>
      <color attach="background" args={[THM.bg]} />
      <fogExp2 attach="fog" args={[THM.fog, 0.0065]} />
      <PlanetLights /><Sky /><Ground /><Forest /><Floaters /><Ponds />
      <ReturnRocket onRocket={onRocket} />
      <Residents pets={pets} onPick={onPick} species={species} avatarRef={avatarRef} summon={summon} />
    </group>
  );
}
