'use client';
// 彩虹天台（獨立場景）：維港夜景（真實時間日落／黃昏／星空）、發光彩虹橋打卡位、
// 毛孩星空（一粒粒星＝一隻毛孩，一個 Points 一次畫晒）、天燈、小草地／風鈴／梳化／毯、節日煙花。
import * as THREE from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import Exterior from '../hall/Exterior';
import { EnvDriver } from '../hall/Environment';
import { GlowPoints } from './Candles';
import { canvasTex, glowTex, rng } from '../hall/textures';
import { ROOF, SOFA, TABLE, PERGOLA, SCOPE_POS, GRASS, bridgeY, starDir, starHue, STAR_R, LANTERN_CYCLE, lanternPos } from '../../lib/roof';

const RAINBOW = ['#ff4d5e', '#ff9a3c', '#ffe14d', '#5fdc7a', '#4db8ff', '#6b6bff', '#b66bff'];
const SERIF = '"Noto Serif TC","PMingLiU","Songti TC",serif';

/* ============ 光源（日夜跟真實時間）============ */
function RoofLights({ envRef }) {
  const hemi = useRef(), sun = useRef(), warm = useRef(), pink = useRef();
  useFrame(() => {
    const e = envRef.current; if (!e || !hemi.current) return;
    hemi.current.color.setRGB(...e.hemiSky); hemi.current.groundColor.setRGB(0.3, 0.24, 0.2);
    hemi.current.intensity = Math.max(e.hemiIntensity, 0.5) * 0.95;
    const night = e.wNight > 0.5, dir = night ? e.moonDir : e.sunDir;
    sun.current.position.set(dir[0] * 60, Math.max(8, dir[1] * 60), dir[2] * 60);
    sun.current.color.setRGB(...(night ? [0.5, 0.6, 0.95] : e.sunColor));
    sun.current.intensity = night ? 0.28 * e.wNight : Math.min(0.9, e.sunIntensity * 0.5);
    const dark = Math.min(1, e.wNight + e.wDusk * 0.7);
    warm.current.intensity = 5 + 22 * dark; pink.current.intensity = 3 + 16 * dark;
  });
  return (<>
    <hemisphereLight ref={hemi} /><directionalLight ref={sun} />
    <pointLight ref={warm} position={[SOFA.x - 0.5, 2.2, SOFA.z - 0.6]} color="#ffbf80" distance={13} decay={1.8} />
    <pointLight ref={pink} position={[0, 2.4, ROOF.z0 + 0.5]} color="#ffb8e0" distance={14} decay={1.8} />
  </>);
}

/* ============ 甲板、矮牆 ============ */
function Deck() {
  const plank = useMemo(() => canvasTex(512, 512, (g, w, h) => {
    const R = rng(21);
    for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(${28 + R() * 6},${34 + R() * 10}%,${30 + R() * 8}%)`; g.fillRect(0, (i * h) / 8, w, h / 8 - 2); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, (i * h) / 8 + h / 8 - 2, w, 2); }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(20,10,0,${R() * 0.12})`; g.fillRect(R() * w, R() * h, 12 + R() * 50, 1); }
  }, { repeat: [6, 5] }), []);
  const W = ROOF.x1 - ROOF.x0, D = ROOF.z1 - ROOF.z0;
  const stone = <meshStandardMaterial color="#d9d1c4" roughness={0.85} />;
  return (
    <group>
      <mesh position={[0, -0.2, (ROOF.z0 + ROOF.z1) / 2]}><boxGeometry args={[W, 0.4, D]} /><meshStandardMaterial map={plank} roughness={0.8} /></mesh>
      <mesh position={[0, -3.2, (ROOF.z0 + ROOF.z1) / 2]}><boxGeometry args={[W + 0.6, 5.6, D + 0.6]} /><meshStandardMaterial color="#8d8478" roughness={0.9} /></mesh>
      {[[ROOF.x0 - 0.2, 0.42, 1, 0.4, 0.84, D + 0.4], [ROOF.x1 + 0.2, 0.42, 1, 0.4, 0.84, D + 0.4]].map((a, i) => (<mesh key={i} position={[a[0], a[1], a[2]]} scale={[a[3], a[4], a[5]]}><boxGeometry args={[1, 1, 1]} />{stone}</mesh>))}
      <mesh position={[0, 0.42, ROOF.z1 + 0.2]} scale={[W + 0.8, 0.84, 0.4]}><boxGeometry args={[1, 1, 1]} />{stone}</mesh>
      {[-1, 1].map((sd) => (<mesh key={sd} position={[sd * ((ROOF.x1 + 2.4) / 2), 0.42, ROOF.z0 - 0.2]} scale={[ROOF.x1 - 2.4, 0.84, 0.4]}><boxGeometry args={[1, 1, 1]} />{stone}</mesh>))}
      {[-1, 1].map((sd) => (<mesh key={'c' + sd} position={[sd * 2.4, 0.5, ROOF.z0 - 0.2]} scale={[0.4, 1.0, 0.5]}><boxGeometry args={[1, 1, 1]} />{stone}</mesh>))}
    </group>
  );
}

/* ============ 彩虹橋 ============ */
const bridgeVS = `attribute float aU; attribute float aS; varying float vU; varying float vS; varying vec3 vW;
void main(){ vU = aU; vS = aS; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const bridgeFS = `varying float vU; varying float vS; varying vec3 vW; uniform float uTime, uMode, uL, uBright; uniform vec3 uC[7];
void main(){
  float s = vS / uL; float band = floor(clamp(vU, 0.0, 0.9999) * 7.0); vec3 c = uC[int(band)];
  float edge = abs(fract(vU * 7.0) - 0.5) * 2.0;
  float pulse = 0.82 + 0.18 * sin(vS * 0.09 - uTime * 1.6 + band * 0.7);
  float fade = (1.0 - smoothstep(0.35, 1.0, s)) * smoothstep(0.0, 0.01, s + 0.01);
  if (uMode < 0.5) {
    vec3 col = c * (1.05 + 0.25 * (1.0 - edge)) * pulse * uBright + vec3(0.12) * (1.0 - edge) * pulse;
    float sp = pow(max(0.0, sin(vS * 1.7 - uTime * 2.4 + vU * 40.0)), 38.0) * 0.8;
    gl_FragColor = vec4(col + sp, 0.96 * fade);
  } else {
    float g = exp(-pow((vU - 0.5) * 3.2, 2.0)); gl_FragColor = vec4(c * 0.55 * pulse, g * 0.34 * fade * uBright);
  }
  #include <colorspace_fragment>
}`;
function Bridge({ envRef }) {
  const N = 240, L = ROOF.bridgeL, W = ROOF.bridgeW;
  const mats = useMemo(() => [0, 1].map((m) => new THREE.ShaderMaterial({
    vertexShader: bridgeVS, fragmentShader: bridgeFS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: m ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: { value: 0 }, uMode: { value: m }, uL: { value: L }, uBright: { value: 1 }, uC: { value: RAINBOW.map((c) => new THREE.Color(c)) } },
  })), [L]);
  const geos = useMemo(() => [1, 3].map((wm) => {
    const pos = [], U = [], S = [], idx = [], K = 8;
    for (let i = 0; i <= N; i++) {
      const s = L * Math.pow(i / N, 1.6), z = ROOF.z0 - s, y = bridgeY(z) + 0.02 + (wm > 1 ? -0.05 : 0);
      for (let k = 0; k < K; k++) { const u = k / (K - 1); pos.push((u - 0.5) * W * wm, y, z); U.push(wm > 1 ? 0.5 + (u - 0.5) * wm : u); S.push(s); }
      if (i < N) for (let k = 0; k < K - 1; k++) { const a = i * K + k, b = a + K; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(U, 1)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(idx);
    return g;
  }), [L, W]);
  // 光塵（同一個 GlowPoints 粒子系統）
  const dust = useMemo(() => { const R = rng(808), out = []; for (let i = 0; i < 170; i++) { const s = Math.pow(R(), 1.5) * 260, z = ROOF.z0 - s; out.push({ x: (R() - 0.5) * 4.6, y: bridgeY(z) + 0.2 + R() * 1.6, z, s: 0.5 + R() * 0.9, c: RAINBOW[i % 7], a: 0.5, f: 2 + R() * 3, d: 0.5 }); } return out; }, []);
  useFrame(({ clock }) => { const e = envRef.current; mats.forEach((m) => { m.uniforms.uTime.value = clock.elapsedTime; m.uniforms.uBright.value = e ? 0.82 + 0.3 * Math.max(e.wNight, e.wDusk) : 1; }); });
  return (<>
    <mesh geometry={geos[1]} material={mats[1]} renderOrder={9} frustumCulled={false} />
    <mesh geometry={geos[0]} material={mats[0]} renderOrder={10} frustumCulled={false} />
    <GlowPoints pts={dust} />
  </>);
}

/* 打卡位：彩虹拱門＋地面標記＋指示牌 */
function PhotoSpot() {
  const sign = useMemo(() => canvasTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); RAINBOW.forEach((c, i) => gr.addColorStop(i / 6, c));
    g.fillStyle = '#1b1530'; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 28); g.fill(); g.strokeStyle = gr; g.lineWidth = 8; g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `700 64px ${SERIF}`; g.fillText('彩虹橋', w / 2, 112);
    g.font = `500 34px ${SERIF}`; g.fillStyle = '#ffe9b8'; g.fillText('打卡位 · 與牠相見', w / 2, 172); g.font = `500 26px ${SERIF}`; g.fillStyle = '#cdbdf0'; g.fillText('📸 撳右下角相機影相', w / 2, 220);
  }), []);
  const ring = useMemo(() => canvasTex(512, 512, (g, w, h) => {
    const gr = g.createConicGradient(0, w / 2, h / 2); RAINBOW.forEach((c, i) => gr.addColorStop(i / 7, c)); gr.addColorStop(1, RAINBOW[0]);
    g.strokeStyle = gr; g.lineWidth = 26; g.beginPath(); g.arc(w / 2, h / 2, 200, 0, 7); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(w / 2, h / 2, 176, 0, 7); g.fill();
  }), []);
  const halo = useMemo(() => glowTex('rgba(255,220,255,1)', 'rgba(255,220,255,0)'), []);
  return (
    <group position={[0, 0, ROOF.z0 + 3.2]}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, 0]}><planeGeometry args={[2.4, 2.4]} /><meshBasicMaterial map={ring} transparent toneMapped={false} depthWrite={false} /></mesh>
      <group position={[0, 0, -3.6]}>
        {RAINBOW.map((c, i) => (<mesh key={i} position={[0, 0.03, 0]}><torusGeometry args={[2.35 - i * 0.085, 0.045, 8, 48, Math.PI]} /><meshBasicMaterial color={c} toneMapped={false} /></mesh>))}
        <mesh position={[0, 1.2, -0.05]}><planeGeometry args={[6.5, 4.2]} /><meshBasicMaterial map={halo} transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      </group>
      <group position={[3.0, 0, -2.6]} rotation-y={-0.5}>
        <mesh position={[0, 0.55, 0]}><cylinderGeometry args={[0.04, 0.04, 1.1, 8]} /><meshStandardMaterial color="#6b4426" /></mesh>
        <mesh position={[0, 1.3, 0]}><planeGeometry args={[1.5, 0.75]} /><meshBasicMaterial map={sign} toneMapped={false} side={THREE.DoubleSide} /></mesh>
      </group>
    </group>
  );
}

/* ============ 小草地（單一 InstancedMesh，GPU 搖擺）============ */
function Grass({ quality }) {
  const ref = useRef(), sh = useRef();
  const N = quality === 'low' ? 520 : 1200;
  const geo = useMemo(() => { const g = new THREE.ConeGeometry(0.028, 0.46, 3); g.translate(0, 0.23, 0); return g; }, []);
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = { value: 0 }; sh.current = s;
      s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      transformed.x += sin(uTime * 1.7 + instanceMatrix[3].x * 2.1 + instanceMatrix[3].z * 1.3) * 0.09 * position.y * 2.2;
      transformed.z += cos(uTime * 1.3 + instanceMatrix[3].z * 1.9) * 0.05 * position.y * 2.2;
      #endif`);
    };
    return m;
  }, []);
  useEffect(() => {
    const R = rng(4242), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      let x, z; do { x = (R() - 0.5) * GRASS.w; z = (R() - 0.5) * GRASS.d; } while (Math.hypot(x / (GRASS.w / 2), z / (GRASS.d / 2)) > 1 + (R() - 0.5) * 0.15);
      o.position.set(GRASS.x + x, 0.01, GRASS.z + z); o.rotation.set((R() - 0.5) * 0.3, R() * 6.28, (R() - 0.5) * 0.3); o.scale.set(1, 0.6 + R() * 1.0, 1); o.updateMatrix();
      ref.current.setMatrixAt(i, o.matrix); ref.current.setColorAt(i, c.setHSL(0.24 + R() * 0.07, 0.5 + R() * 0.2, 0.28 + R() * 0.16));
    }
    ref.current.instanceMatrix.needsUpdate = true; ref.current.instanceColor.needsUpdate = true;
  }, [N]);
  useFrame(({ clock }) => { if (sh.current) sh.current.uniforms.uTime.value = clock.elapsedTime; });
  const flowers = useMemo(() => { const R = rng(99), out = []; for (let i = 0; i < 40; i++) out.push({ x: GRASS.x + (R() - 0.5) * GRASS.w * 0.8, y: 0.34 + R() * 0.15, z: GRASS.z + (R() - 0.5) * GRASS.d * 0.8, s: 0.12 + R() * 0.08, c: ['#fff6e0', '#ffc4de', '#ffe58a', '#d6b8ff'][i % 4], a: 0.15, f: 2 }); return out; }, []);
  const flies = useMemo(() => { const R = rng(7), out = []; for (let i = 0; i < 26; i++) out.push({ x: GRASS.x + (R() - 0.5) * GRASS.w, y: 0.5 + R() * 1.5, z: GRASS.z + (R() - 0.5) * GRASS.d, s: 0.2, c: '#d8ff9a', a: 0.7, f: 2 + R() * 3, d: 0.9 }); return out; }, []);
  return (<>
    <mesh rotation-x={-Math.PI / 2} position={[GRASS.x, 0.006, GRASS.z]} scale={[GRASS.w / 2, GRASS.d / 2, 1]}><circleGeometry args={[1, 40]} /><meshStandardMaterial color="#3d6b34" roughness={1} /></mesh>
    <instancedMesh ref={ref} args={[geo, mat, N]} frustumCulled={false} raycast={() => null} />
    <GlowPoints pts={flowers} /><GlowPoints pts={flies} />
  </>);
}

/* ============ 風鈴棚（左前方）============ */
function Chimes() {
  const refs = useRef([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    refs.current.forEach((g, i) => { if (!g) return; g.rotation.z = Math.sin(t * (0.9 + i * 0.13) + i * 2) * 0.09 + Math.sin(t * 0.37 + i) * 0.05; g.rotation.x = Math.cos(t * (0.7 + i * 0.1) + i) * 0.06; });
  });
  const defs = [[-1.0, 0], [0, 1], [1.0, 2]];
  return (
    <group position={[PERGOLA.x, 0, PERGOLA.z]}>
      {[-1.6, 1.6].map((x) => (<mesh key={x} position={[x, 1.5, 0]}><cylinderGeometry args={[0.09, 0.1, 3, 10]} /><meshStandardMaterial color="#8a5a34" roughness={0.8} /></mesh>))}
      <mesh position={[0, 3.05, 0]}><boxGeometry args={[3.7, 0.14, 0.3]} /><meshStandardMaterial color="#8a5a34" roughness={0.8} /></mesh>
      {defs.map(([x, i]) => (
        <group key={i} position={[x, 3.0, 0]} ref={(g) => (refs.current[i] = g)}>
          <mesh position={[0, -0.35, 0]}><cylinderGeometry args={[0.01, 0.01, 0.7, 4]} /><meshStandardMaterial color="#ddd" /></mesh>
          <mesh position={[0, -0.72, 0]}><cylinderGeometry args={[0.2, 0.2, 0.025, 14]} /><meshStandardMaterial color="#c8a05a" metalness={0.9} roughness={0.3} /></mesh>
          {[0, 1, 2, 3, 4, 5].map((k) => { const a = (k / 6) * 6.283, l = 0.5 + ((k * 5) % 4) * 0.12; return (<group key={k} position={[Math.cos(a) * 0.14, -0.74, Math.sin(a) * 0.14]}><mesh position={[0, -l / 2, 0]}><cylinderGeometry args={[0.014, 0.014, l, 6]} /><meshStandardMaterial color="#e8eef5" metalness={1} roughness={0.2} envMapIntensity={1.5} /></mesh></group>); })}
          <mesh position={[0, -1.15, 0]}><planeGeometry args={[0.22, 0.34]} /><meshStandardMaterial color={['#ffd1e0', '#d6efff', '#fff0b8'][i]} side={THREE.DoubleSide} roughness={0.7} /></mesh>
        </group>
      ))}
    </group>
  );
}

/* ============ 梳化、毯、咕臣、茶几 ============ */
function Lounge() {
  const rug = useMemo(() => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#c9876a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { g.strokeStyle = ['#f1dfc0', '#8a4b3a', '#e6b98a', '#6f8f74', '#f1dfc0', '#8a4b3a'][i]; g.lineWidth = 14; g.beginPath(); g.arc(w / 2, h / 2, 230 - i * 36, 0, 7); g.stroke(); }
  }), []);
  const rgeo = useMemo(() => ({ base: new RoundedBoxGeometry(1, 1, 1, 3, 0.12), cu: new RoundedBoxGeometry(1, 1, 1, 3, 0.35) }), []);
  const Box = ({ p, s, c, g = 'base', r = [0, 0, 0] }) => (<mesh geometry={rgeo[g]} position={p} scale={s} rotation={r}><meshStandardMaterial color={c} roughness={0.95} /></mesh>);
  const jar = useMemo(() => glowTex('rgba(255,210,140,1)', 'rgba(255,210,140,0)'), []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[SOFA.x - 0.2, 0.02, SOFA.z + 0.9]}><circleGeometry args={[2.7, 48]} /><meshStandardMaterial map={rug} roughness={1} /></mesh>
      <group position={[SOFA.x, 0, SOFA.z]} rotation-y={SOFA.rotY}>
        <Box p={[0, 0.22, 0]} s={[2.1, 0.34, 0.9]} c="#b97a4e" /><Box p={[0, 0.45, 0.08]} s={[1.6, 0.18, 0.7]} c="#d9a878" />
        <Box p={[0, 0.7, -0.36]} s={[2.1, 0.56, 0.22]} c="#c88b5c" r={[-0.12, 0, 0]} />
        <Box p={[-0.95, 0.42, 0.02]} s={[0.22, 0.44, 0.9]} c="#b97a4e" /><Box p={[0.95, 0.42, 0.02]} s={[0.22, 0.44, 0.9]} c="#b97a4e" />
        <Box g="cu" p={[-0.55, 0.7, -0.12]} s={[0.42, 0.42, 0.15]} c="#f0dcb8" r={[-0.42, 0.25, 0]} /><Box g="cu" p={[0.55, 0.68, -0.14]} s={[0.4, 0.4, 0.15]} c="#b85c3a" r={[-0.42, -0.3, 0]} />
        <Box g="cu" p={[0, 0.66, -0.16]} s={[0.4, 0.34, 0.14]} c="#7fa38a" r={[-0.4, 0.05, 0]} />
        <Box p={[0.3, 0.57, 0.18]} s={[1.0, 0.07, 0.62]} c="#e8a090" r={[0, 0.05, 0.02]} />   {/* 毯 */}
        <Box p={[0.82, 0.5, 0.42]} s={[0.26, 0.5, 0.2]} c="#e8a090" r={[0.3, 0, 0]} />
      </group>
      <Box g="cu" p={[SOFA.x - 1.9, 0.14, SOFA.z + 1.8]} s={[0.8, 0.28, 0.8]} c="#e6c27a" /><Box g="cu" p={[SOFA.x - 0.6, 0.14, SOFA.z + 2.5]} s={[0.7, 0.26, 0.7]} c="#9bb7a2" />
      <group position={[TABLE.x, 0, TABLE.z]}>
        <mesh position={[0, 0.42, 0]}><cylinderGeometry args={[0.4, 0.4, 0.05, 24]} /><meshStandardMaterial color="#8a5a34" roughness={0.6} /></mesh>
        <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.07, 0.07, 0.4, 10]} /><meshStandardMaterial color="#5e3b20" /></mesh>
        <mesh position={[0.05, 0.56, 0]}><cylinderGeometry args={[0.1, 0.1, 0.22, 14]} /><meshStandardMaterial color="#fff0d0" emissive="#ffc77a" emissiveIntensity={1.2} transparent opacity={0.9} /></mesh>
        <mesh position={[0.05, 0.6, 0]}><planeGeometry args={[1.2, 1.2]} /><meshBasicMaterial map={jar} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
      </group>
    </group>
  );
}

/* ============ 望遠鏡擺設（撳落去進入望遠鏡）============ */
function Telescope({ onOpen }) {
  return (
    <group position={[SCOPE_POS.x, 0, SCOPE_POS.z]} onPointerDown={(e) => { if (e.delta > 6) return; e.stopPropagation(); onOpen(); }} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
      {[0, 2.1, 4.2].map((a, i) => (<mesh key={i} position={[Math.cos(a) * 0.28, 0.55, Math.sin(a) * 0.28]} rotation={[Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3]}><cylinderGeometry args={[0.02, 0.025, 1.15, 6]} /><meshStandardMaterial color="#5e3b20" /></mesh>))}
      <group position={[0, 1.15, 0]} rotation={[0, 0.5, 0.7]}>
        <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.1, 0.07, 1.3, 14]} /><meshStandardMaterial color="#c8a05a" metalness={1} roughness={0.28} envMapIntensity={1.4} /></mesh>
        <mesh position={[0.65, 0, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.12, 0.12, 0.08, 14]} /><meshStandardMaterial color="#2a1f3a" metalness={0.8} roughness={0.3} /></mesh>
      </group>
      <mesh position={[0, 1.9, 0]}><planeGeometry args={[0.01, 0.01]} /><meshBasicMaterial visible={false} /></mesh>
    </group>
  );
}

/* ============ 掛燈（GlowPoints）============ */
function StringLights() {
  const pts = useMemo(() => {
    const out = [], span = (a, b) => { for (let i = 0; i <= 22; i++) { const t = i / 22; out.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.45, z: a[2] + (b[2] - a[2]) * t, s: 0.16, c: ['#ffd9a0', '#ffc2d6', '#fff2c8'][i % 3], a: 0.25, f: 2 + (i % 5) * 0.4, ph: i * 0.9 }); } };
    span([PERGOLA.x - 1.6, 3.05, PERGOLA.z], [PERGOLA.x + 1.6, 3.05, PERGOLA.z]);
    span([PERGOLA.x + 1.6, 3.05, PERGOLA.z], [ROOF.x1 - 0.5, 2.6, 5]); span([ROOF.x0 + 0.5, 2.6, ROOF.z1 - 0.4], [ROOF.x1 - 0.5, 2.6, ROOF.z1 - 0.4]);
    return out;
  }, []);
  return <GlowPoints pts={pts} />;
}

/* ============ 毛孩星空 ============ */
const starVS = `attribute float aSize; attribute float aPhase; attribute vec3 aColor; attribute float aMine; uniform float uTime, uScale, uVis, uPR; varying vec3 vC; varying float vA; varying float vM;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  float tw = 0.75 + 0.25 * sin(uTime * (1.2 + aPhase * 0.4) + aPhase * 17.0); float m = aMine;
  gl_PointSize = aSize * uScale * uPR * (1.0 + m * 1.2) * (0.9 + 0.25 * tw); vC = aColor; vA = uVis * (0.55 + 0.45 * tw) * (1.0 + m * 0.6); vM = m; }`;
const starFS = `varying vec3 vC; varying float vA; varying float vM;
void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; float core = pow(max(0.0, 1.0 - d), 2.2);
  float spike = (1.0 - smoothstep(0.0, 0.05, abs(c.x))) * (1.0 - smoothstep(0.0, 0.5, abs(c.y))) + (1.0 - smoothstep(0.0, 0.05, abs(c.y))) * (1.0 - smoothstep(0.0, 0.5, abs(c.x)));
  float a = core + spike * 0.35 * (0.4 + vM); gl_FragColor = vec4(vC * (1.0 + vM * 0.4), a * vA); }`;
function Stars({ list, mine, envRef, camState }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: starVS, fragmentShader: starFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uVis: { value: 1 }, uPR: { value: 1 } } }), []);
  const mineSet = useMemo(() => new Set(mine || []), [mine]);
  const geo = useMemo(() => {
    const n = list.length, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), S = new Float32Array(n), PH = new Float32Array(n), C = new Float32Array(n * 3), M = new Float32Array(n), col = new THREE.Color();
    list.forEach((s, i) => { const d = starDir(s.slot); P.set([d[0] * STAR_R, d[1] * STAR_R, d[2] * STAR_R], i * 3); const mi = mineSet.has(s.slot); M[i] = mi ? 1 : 0; S[i] = mi ? 9 : 5 + ((s.slot * 7) % 5) * 0.6; PH[i] = (s.slot * 0.6180339) % 1; col.set(mi ? '#ffd76a' : starHue(s.slot)); C.set([col.r, col.g, col.b], i * 3); });
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(S, 1)); g.setAttribute('aPhase', new THREE.BufferAttribute(PH, 1)); g.setAttribute('aColor', new THREE.BufferAttribute(C, 3)); g.setAttribute('aMine', new THREE.BufferAttribute(M, 1));
    g.computeBoundingSphere(); return g;
  }, [list, mineSet]);
  useFrame(({ clock, gl, camera }) => {
    const e = envRef.current, u = mat.uniforms; u.uTime.value = clock.elapsedTime; u.uPR.value = gl.getPixelRatio();
    u.uScale.value = Math.pow(58 / camera.fov, 0.75); u.uVis.value = e ? 0.28 + 0.72 * Math.min(1, e.stars + e.wDusk * 0.5) : 1;
  });
  if (!list.length) return null;
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={-5} raycast={() => null} />;
}

/* ============ 天燈（CPU 更新位置，一個 Points）============ */
const lanVS = `attribute float aSize; attribute vec3 aColor; attribute float aFade; uniform float uK, uTime; varying vec3 vC; varying float vF;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aSize * uK / max(0.5, -mv.z), 3.0, 120.0); vC = aColor; vF = aFade * (0.85 + 0.15 * sin(uTime * 5.0 + position.x * 3.0)); }`;
const lanFS = `varying vec3 vC; varying float vF;
void main(){ vec2 c = gl_PointCoord - 0.5; float body = smoothstep(0.26, 0.2, abs(c.x)) * smoothstep(0.34, 0.28, abs(c.y + 0.02)); float glow = pow(max(0.0, 1.0 - length(c) * 2.0), 2.0);
  float v = 1.0 - (c.y + 0.5); vec3 col = mix(vC, vec3(1.0, 0.92, 0.65), v * 0.6) * (body * 2.0 + glow * 1.1); gl_FragColor = vec4(col, min(1.0, body * 1.2 + glow * 0.8) * vF); }`;
const MAX_L = 140;
function Lanterns({ list, camState }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: lanVS, fragmentShader: lanFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 600 }, uTime: { value: 0 } } }), []);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_L * 3), 3)); g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(MAX_L), 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(MAX_L * 3), 3)); g.setAttribute('aFade', new THREE.BufferAttribute(new Float32Array(MAX_L), 1)); return g;
  }, []);
  const tmp = useMemo(() => [0, 0, 0], []);
  useEffect(() => {
    const C = geo.attributes.aColor, S = geo.attributes.aSize, c = new THREE.Color(), n = Math.min(MAX_L, list.length);
    for (let i = 0; i < n; i++) { c.set(list[i].paid ? '#ffd45e' : '#ff9a4a'); C.setXYZ(i, c.r, c.g, c.b); S.setX(i, list[i].paid ? 1.15 : 0.7); }
    C.needsUpdate = S.needsUpdate = true; geo.setDrawRange(0, n);
  }, [list, geo]);
  useFrame(({ clock, gl, camera, size }) => {
    mat.uniforms.uTime.value = clock.elapsedTime; mat.uniforms.uK.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    const P = geo.attributes.position, F = geo.attributes.aFade, n = Math.min(MAX_L, list.length), now = Date.now();
    for (let i = 0; i < n; i++) { const k = lanternPos(list[i], now, tmp); P.setXYZ(i, tmp[0], tmp[1], tmp[2]); F.setX(i, Math.min(1, k * 14) * (1 - Math.max(0, (k - 0.82) / 0.18))); }
    P.needsUpdate = F.needsUpdate = true;
  });
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={11} raycast={() => null} />;
}

/* ============ 節日煙花（全部喺 vertex shader 計，CPU 零成本）============ */
const fwVS = `attribute vec3 aDir; attribute vec3 aInfo; attribute vec3 aColor; uniform float uTime, uK, uOn; varying vec3 vC; varying float vA;
void main(){ float T = 12.0; float tt = mod(uTime + aInfo.z, T); vec3 p = position; float a = 0.0; float size = 3.0;
  if (tt < 1.2) { float k = tt / 1.2; p -= vec3(0.0, (1.0 - k) * (1.0 - k) * 80.0, 0.0); a = aInfo.y < 0.5 ? 1.0 : 0.0; size = 5.0; }
  else { float t = tt - 1.2; float dd = aDir.x * 0.0 + aInfo.x * (1.0 - exp(-t * 1.7)) / 1.7; p += normalize(aDir) * dd; p.y -= 3.2 * t * t; a = clamp(1.0 - t / 3.8, 0.0, 1.0); a *= a * (0.7 + 0.3 * sin(t * 38.0 + aInfo.y * 7.0)); size = 7.0 * (0.5 + 0.5 * a); }
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(size * uK / max(1.0, -mv.z), 1.0, 40.0); vC = aColor; vA = a * uOn; }`;
const fwFS = `varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float g = pow(max(0.0, 1.0 - d), 1.6); gl_FragColor = vec4(vC * 1.4, g * vA); }`;
function Fireworks({ on, envRef, quality }) {
  const B = quality === 'low' ? 6 : 10, M = 80;
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: fwVS, fragmentShader: fwFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uK: { value: 600 }, uOn: { value: 0 } } }), []);
  const geo = useMemo(() => {
    const R = rng(2468), n = B * M, g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), D = new Float32Array(n * 3), I = new Float32Array(n * 3), C = new Float32Array(n * 3), col = new THREE.Color();
    for (let b = 0; b < B; b++) {
      const ox = (R() - 0.5) * 260, oy = 100 + R() * 110, oz = -(190 + R() * 110), off = (b / B) * 12 + R() * 0.8, sp = 55 + R() * 35, hue = R(), two = R() < 0.4;
      for (let m = 0; m < M; m++) {
        const i = b * M + m, th = R() * 6.2832, ph = Math.acos(2 * R() - 1);
        P.set([ox, oy, oz], i * 3); D.set([Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)], i * 3); I.set([sp * (0.7 + 0.3 * R()), m, off], i * 3);
        col.setHSL((hue + (two && m % 2 ? 0.45 : 0)) % 1, 0.9, 0.62); C.set([col.r, col.g, col.b], i * 3);
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aDir', new THREE.BufferAttribute(D, 3)); g.setAttribute('aInfo', new THREE.BufferAttribute(I, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(C, 3)); g.computeBoundingSphere(); return g;
  }, [B]);
  useFrame(({ clock, gl, camera, size }) => {
    const u = mat.uniforms, e = envRef.current; u.uTime.value = clock.elapsedTime; u.uK.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    u.uOn.value = on && e ? 0.3 + 0.7 * Math.min(1, e.wNight + e.wDusk * 0.8) : 0;
  });
  if (!on) return null;
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={12} raycast={() => null} />;
}

/* ============ 望遠鏡鏡頭、點選、影相 ============ */
function RoofRig({ api, rig, controlsRef, avatarRef, list, lanterns, onHover, onStar, onLantern, onShot }) {
  const { camera, gl, scene, size } = useThree();
  const st = useRef({ on: false, saved: null, hover: -2 }), v = useMemo(() => new THREE.Vector3(), []), tmp = useMemo(() => [0, 0, 0], []);
  const dirs = useMemo(() => list.map((s) => { const d = starDir(s.slot); return new THREE.Vector3(d[0] * STAR_R, d[1] * STAR_R, d[2] * STAR_R); }), [list]);
  const nearestStar = (sx, sy, maxPx) => {
    let best = -1, bd = maxPx * maxPx;
    for (let i = 0; i < dirs.length; i++) { v.copy(dirs[i]).add(camera.position).project(camera); if (v.z > 1 || v.z < -1) continue; const dx = (v.x * 0.5 + 0.5) * size.width - sx, dy = (-v.y * 0.5 + 0.5) * size.height - sy, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
    return best;
  };
  useFrame((_, dt) => {
    const a = api.current, S = st.current, c = controlsRef.current;
    if (a.scope && !S.on) {                                           // 進入望遠鏡
      S.on = true; S.saved = c ? { p: c.object.position.clone(), t: c.target.clone() } : null; if (c) c.enabled = false; rig.current.phase = 'scope';
      const d = new THREE.Vector3(); camera.getWorldDirection(d); a.yaw = Math.atan2(d.x, -d.z); a.pitch = 0.75; a.fov = 26;
    }
    if (!a.scope && S.on) {                                           // 離開
      S.on = false; camera.fov = 58; camera.updateProjectionMatrix(); if (c) { c.enabled = true; if (S.saved) { c.object.position.copy(S.saved.p); c.target.copy(S.saved.t); c.update(); } } rig.current.phase = 'walk'; onHover(null);
    }
    if (S.on) {
      if (a.goto) { const dy = Math.atan2(Math.sin(a.goto.az - a.yaw), Math.cos(a.goto.az - a.yaw)); a.yaw += dy * Math.min(1, dt * 4); a.pitch += (a.goto.el - a.pitch) * Math.min(1, dt * 4); if (Math.abs(dy) < 0.004 && Math.abs(a.goto.el - a.pitch) < 0.004) a.goto = null; }
      a.pitch = Math.max(-0.02, Math.min(1.5, a.pitch)); a.fov = Math.max(6, Math.min(40, a.fov));
      const av = avatarRef.current; camera.position.set(av.x, 1.55, av.z);
      camera.lookAt(av.x + Math.sin(a.yaw) * Math.cos(a.pitch), 1.55 + Math.sin(a.pitch), av.z - Math.cos(a.yaw) * Math.cos(a.pitch));
      if (Math.abs(camera.fov - a.fov) > 0.01) { camera.fov = a.fov; camera.updateProjectionMatrix(); }
      const i = nearestStar(size.width / 2, size.height / 2, Math.min(size.width, size.height) * 0.07);
      if (i !== S.hover) { S.hover = i; onHover(i >= 0 ? list[i] : null); }
    }
    if (a.click) {                                                    // 撳落：望遠鏡內揀星；平時揀天燈
      const { x, y } = a.click; a.click = null;
      if (S.on) { const i = nearestStar(x, y, 44); if (i >= 0) onStar(list[i]); }
    }
    if (a.pickLantern) {
      const { x, y } = a.pickLantern; a.pickLantern = null; let best = -1, bd = 46 * 46; const now = Date.now();
      for (let i = 0; i < Math.min(lanterns.length, MAX_L); i++) { lanternPos(lanterns[i], now, tmp); v.set(tmp[0], tmp[1], tmp[2]).project(camera); if (v.z > 1) continue; const dx = (v.x * 0.5 + 0.5) * size.width - x, dy = (-v.y * 0.5 + 0.5) * size.height - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
      if (best >= 0) onLantern(lanterns[best]);
    }
    if (a.shot) { a.shot = false; gl.render(scene, camera); onShot(gl.domElement.toDataURL('image/png')); }
  });
  useEffect(() => {                                                   // 平時：點選天燈（唔影響移動）
    const el = gl.domElement; let sx = 0, sy = 0;
    const down = (e) => { sx = e.clientX; sy = e.clientY; };
    const up = (e) => { if (api.current.scope) return; if (Math.hypot(e.clientX - sx, e.clientY - sy) > 6) return; const r = el.getBoundingClientRect(); api.current.pickLantern = { x: e.clientX - r.left, y: e.clientY - r.top }; };
    el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', up); };
  }, [gl, api]);
  return null;
}

export default function Rooftop({ envRef, hourOverride, weather, onClock, quality, api, rig, controlsRef, avatarRef, stars, mine, lanterns, festival, onGround, onTelescope, onHover, onStar, onLantern, onShot }) {
  return (
    <>
      <color attach="background" args={['#05070d']} />
      <EnvDriver envRef={envRef} hourOverride={hourOverride} weather={weather} onClock={onClock} />
      <RoofLights envRef={envRef} />
      <Exterior envRef={envRef} floor={ROOF.exteriorFloor} />
      <Stars list={stars} mine={mine} envRef={envRef} />
      <Deck /><Bridge envRef={envRef} /><PhotoSpot /><Grass quality={quality} /><Chimes /><Lounge /><Telescope onOpen={onTelescope} /><StringLights />
      <Lanterns list={lanterns} /><Fireworks on={!!festival} envRef={envRef} quality={quality} />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.0, 1]} visible={false} onPointerDown={onGround}><planeGeometry args={[60, 60]} /></mesh>
      <RoofRig api={api} rig={rig} controlsRef={controlsRef} avatarRef={avatarRef} list={stars} lanterns={lanterns} onHover={onHover} onStar={onStar} onLantern={onLantern} onShot={onShot} />
    </>
  );
}
