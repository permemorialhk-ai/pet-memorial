'use client';
// 蠟燭＋燈飾共用元件（全部批量繪製）：
//  · Candles：一批蠟燭（蠟身＋火焰＋暖黃光暈，光暈輕微閃爍）
//  · GlowPoints：任意光點（聖誕燈串、燭光暈），shader 內做閃爍，唔使每幀更新
//  · CabinetTops：10 塊靈位櫃頂嘅蠟燭陣
//  · CandleLights：全場最多 N 盞真點光源，只跟住鏡頭附近嘅燭堆（光源數量固定，唔會重編譯 shader）
import * as THREE from 'three';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PANELS, CASE, D_CASE, BACK, DECK_TOP, rotLocal } from '../hall/layout';
import { rng } from '../hall/textures';
import { useDetailActive } from './Lod';

const VS = `attribute float aSize; attribute float aPhase; attribute float aAmp; attribute float aFreq; attribute float aDrift; attribute vec3 aColor;
uniform float uTime; uniform float uK; varying vec3 vC; varying float vT;
void main(){ vec3 pp = position + aDrift * vec3(sin(uTime * 0.31 + aPhase), 0.6 * sin(uTime * 0.43 + aPhase * 1.3), cos(uTime * 0.27 + aPhase * 0.7));
  vec4 mv = modelViewMatrix * vec4(pp, 1.0); gl_Position = projectionMatrix * mv;
  gl_PointSize = min(aSize * uK / max(0.1, -mv.z), 110.0);
  float tw = 0.5 + 0.5 * sin(uTime * aFreq + aPhase); vT = 1.0 - aAmp + aAmp * tw; vC = aColor; }`;
const FS = `uniform float uFade; varying vec3 vC; varying float vT;
void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.2); gl_FragColor = vec4(vC, a * vT * uFade); }`;

/** pts: [{x,y,z,s,c,a?,f?,ph?,d?}]  d=飄移幅度（米，螢火蟲／光塵用）  s=光點直徑（米）、c=顏色、a=閃爍幅度 0–1、f=頻率 */
export function GlowPoints({ pts, opacity = 1 }) {
  const { gl, camera, size } = useThree();
  const col = useMemo(() => new THREE.Color(), []);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uK: { value: 600 }, uFade: { value: 1 } },
  }), []);
  const geo = useMemo(() => {
    const n = pts.length, g = new THREE.BufferGeometry();
    const P = new Float32Array(n * 3), S = new Float32Array(n), PH = new Float32Array(n), A = new Float32Array(n), F = new Float32Array(n), D = new Float32Array(n), C = new Float32Array(n * 3);
    pts.forEach((p, i) => {
      P.set([p.x, p.y, p.z], i * 3); S[i] = p.s; PH[i] = p.ph ?? i * 1.7; A[i] = p.a ?? 0.25; F[i] = p.f ?? 4; D[i] = p.d ?? 0;
      col.set(p.c); C.set([col.r * opacity, col.g * opacity, col.b * opacity], i * 3);
    });
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(S, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(PH, 1)); g.setAttribute('aAmp', new THREE.BufferAttribute(A, 1));
    g.setAttribute('aFreq', new THREE.BufferAttribute(F, 1)); g.setAttribute('aDrift', new THREE.BufferAttribute(D, 1)); g.setAttribute('aColor', new THREE.BufferAttribute(C, 3));
    g.computeBoundingSphere();
    return g;
  }, [pts, opacity, col]);
  const act = useDetailActive();   // 廟宇／教堂遠處：暫停光點動畫
  useFrame(({ clock }) => {
    if (!act.current) return;
    mat.uniforms.uTime.value = clock.elapsedTime;
    mat.uniforms.uK.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  });
  if (!pts.length) return null;
  return <points geometry={geo} material={mat} frustumCulled={false} raycast={() => null} renderOrder={8} />;
}

const WAX = ['#fff3dc', '#fff3dc', '#f4e4c4', '#f1d9a8', '#c8a05a'];
const WAX_XMAS = ['#fff3dc', '#e23a3a', '#2f8a4a', '#f4e4c4', '#c8a05a', '#e23a3a'];

/** list: [{x,y,z,h,r,c}]（y = 蠟燭底部；世界座標）*/
export function Candles({ list, glowScale = 1 }) {
  const body = useRef(), flame = useRef();
  const n = list.length;
  useLayoutEffect(() => {
    if (!body.current) return;
    const o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((k, i) => {
      o.position.set(k.x, k.y + k.h / 2, k.z); o.rotation.set(0, 0, 0); o.scale.set(k.r * 2, k.h, k.r * 2); o.updateMatrix();
      body.current.setMatrixAt(i, o.matrix); body.current.setColorAt(i, c.set(k.c));
      o.position.set(k.x, k.y + k.h + k.r * 1.5, k.z); o.scale.set(k.r * 1.3, k.r * 3.2, k.r * 1.3); o.updateMatrix();
      flame.current.setMatrixAt(i, o.matrix);
    });
    body.current.instanceMatrix.needsUpdate = true; flame.current.instanceMatrix.needsUpdate = true;
    if (body.current.instanceColor) body.current.instanceColor.needsUpdate = true;
  }, [list]);
  const glow = useMemo(() => list.flatMap((k, i) => [
    { x: k.x, y: k.y + k.h + k.r * 2, z: k.z, s: 0.34 * glowScale, c: '#ffae52', a: 0.28, f: 4 + (i % 5) * 1.3, ph: i * 2.1 },
    ...(i % 4 === 0 ? [{ x: k.x, y: k.y + k.h + 0.06, z: k.z, s: 0.65 * glowScale, c: '#ff9a3c', a: 0.12, f: 2 + (i % 4) * 0.5, ph: i * 1.3 }] : []),
  ]), [list, glowScale]);
  if (!n) return null;
  return (
    <group>
      <instancedMesh key={'b' + n} ref={body} args={[undefined, undefined, n]} frustumCulled={false} raycast={() => null}>
        <cylinderGeometry args={[0.5, 0.5, 1, 12]} /><meshStandardMaterial roughness={0.55} metalness={0.02} emissive="#3a2208" emissiveIntensity={0.5} />
      </instancedMesh>
      <instancedMesh key={'f' + n} ref={flame} args={[undefined, undefined, n]} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[0.5, 8, 6]} /><meshBasicMaterial color="#ffd886" toneMapped={false} />
      </instancedMesh>
      <GlowPoints pts={glow} />
    </group>
  );
}

/** 一堆高低、粗幼唔同嘅蠟燭（世界座標）*/
export function cluster(cx, cz, y, n, spread, seed, xmas = false, hMax = 0.5) {
  const R = rng(seed), pal = xmas ? WAX_XMAS : WAX, out = [];
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283, d = Math.sqrt(R()) * spread, tall = R() < 0.22;
    out.push({ x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d, y, h: (tall ? 0.7 : 0.12) * hMax + R() * 0.35 * hMax, r: tall ? 0.034 + R() * 0.012 : 0.015 + R() * 0.016, c: pal[(R() * pal.length) | 0] });
  }
  return out;
}

/* ---------- 靈位櫃頂：每塊板一陣蠟燭 ---------- */
const ZC = BACK + D_CASE / 2;
export const TOP_CLUSTERS = PANELS.map((P) => { const [x, z] = rotLocal(P.x, P.z, P.rotY, 0, ZC); return { x, y: DECK_TOP + 0.35, z }; });
export function CabinetTops({ xmas }) {
  const list = useMemo(() => {
    const out = [];
    PANELS.forEach((P, p) => {
      const R = rng(100 + p * 7), pal = xmas ? WAX_XMAS : WAX, N = 11;
      for (let k = 0; k < N; k++) {
        const lx = -1.52 + ((k + R() * 0.55) * 3.04) / (N - 0.4), lz = ZC + (R() - 0.5) * 0.26;
        const big = k === 2 || k === 8, h = big ? 0.3 + R() * 0.1 : 0.07 + Math.pow(R(), 1.4) * 0.24;
        const [x, z] = rotLocal(P.x, P.z, P.rotY, lx, lz);
        out.push({ x, z, y: DECK_TOP, h, r: big ? 0.034 + R() * 0.01 : 0.012 + R() * 0.018, c: pal[(R() * pal.length) | 0] });
      }
    });
    return out;
  }, [xmas]);
  return <Candles list={list} />;
}

/* ---------- 真光源：最多 N 盞，跟住鏡頭附近嘅燭堆 ---------- */
export function CandleLights({ spots, quality }) {
  const N = quality === 'low' ? 3 : 8;
  const refs = useRef([]);
  const { camera } = useThree();
  const idx = useMemo(() => spots.map((_, i) => i), [spots]);
  useFrame(() => {
    const cx = camera.position.x, cz = camera.position.z;
    const sorted = idx.slice().sort((a, b) => ((spots[a].x - cx) ** 2 + (spots[a].z - cz) ** 2) - ((spots[b].x - cx) ** 2 + (spots[b].z - cz) ** 2));
    refs.current.forEach((l, i) => { if (!l) return; const s = spots[sorted[i]]; if (s) l.position.set(s.x, s.y, s.z); });
  });
  return <>{Array.from({ length: N }, (_, i) => <pointLight key={i} ref={(l) => (refs.current[i] = l)} color="#ffb25e" intensity={7} distance={6.5} decay={2} />)}</>;
}
