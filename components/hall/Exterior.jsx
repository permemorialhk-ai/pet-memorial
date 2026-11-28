'use client';
import * as THREE from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { rng, canvasTex, glowTex } from './textures';
import { FLOOR_GAP } from './layout';

const HARBOUR_Y = -0.9;          // 海面比島上地面低多少

/* ------------------------------ 天空穹頂 ------------------------------ */
const skyVert = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const skyFrag = `
varying vec3 vDir;
uniform vec3 uTop, uMid, uHor, uSunDir, uMoonDir;
uniform float uStars, uMoon, uSun, uTime;
float hash(vec3 p){ p = fract(p*0.3183099 + vec3(.1,.2,.3)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.22, h));
  col = mix(col, uTop, smoothstep(0.18, 0.85, h));
  col = mix(col, uHor * 0.55, smoothstep(0.0, 0.25, -h));
  // 太陽：光暈＋圓盤
  float sd = max(dot(d, uSunDir), 0.0);
  col += vec3(1.0,0.82,0.55) * (pow(sd, 6.0)*0.22 + pow(sd, 60.0)*0.5) * uSun;
  col += vec3(1.0,0.97,0.88) * smoothstep(0.99955, 0.9998, sd) * 2.2 * uSun;
  // 星星
  vec3 p = d * 120.0; vec3 id = floor(p); vec3 f = fract(p) - 0.5;
  float hs = hash(id);
  float star = step(0.97, hs) * (1.0 - smoothstep(0.0, 0.32, length(f))) * (0.5 + 0.5*sin(uTime*(1.0+hs*3.0)+hs*40.0));
  float big = step(0.9985, hash(id+7.3)) * (1.0 - smoothstep(0.0, 0.5, length(f)));
  col += vec3(0.85,0.9,1.0) * (star*0.9 + big*1.4) * uStars * smoothstep(0.0, 0.2, h);
  // 月亮：新月形
  float md = dot(d, uMoonDir);
  vec3 side = normalize(cross(uMoonDir, vec3(0.0,1.0,0.0)));
  vec3 offDir = normalize(uMoonDir + side*0.022 + vec3(0.0,0.006,0.0));
  float disc = smoothstep(0.99905, 0.99935, md);
  float cut = smoothstep(0.99905, 0.99935, dot(d, offDir));
  col += vec3(1.0,0.96,0.82) * (disc * (1.0 - cut)) * 2.6 * uMoon;
  col += vec3(0.5,0.62,0.9) * pow(max(md,0.0), 90.0) * 0.28 * uMoon;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function SkyDome({ envRef }) {
  const mat = useRef();
  const u = useMemo(() => ({
    uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
    uStars: { value: 0 }, uMoon: { value: 0 }, uSun: { value: 0 }, uTime: { value: 0 },
  }), []);
  useFrame(({ clock }) => {
    const e = envRef.current, u = mat.current?.uniforms; if (!e || !u) return;   // 必須改 material 自己的 uniforms（R3F 會複製傳入的物件）
    u.uTop.value.setRGB(...e.top); u.uMid.value.setRGB(...e.mid); u.uHor.value.setRGB(...e.hor);
    u.uSunDir.value.set(...e.sunDir); u.uMoonDir.value.set(...e.moonDir);
    u.uStars.value = e.stars; u.uMoon.value = e.moon; u.uSun.value = e.sun; u.uTime.value = clock.elapsedTime;
  });
  return (
    <mesh renderOrder={-20} frustumCulled={false}>
      <sphereGeometry args={[2400, 48, 24]} />
      <shaderMaterial ref={mat} vertexShader={skyVert} fragmentShader={skyFrag} uniforms={u} side={THREE.BackSide} depthWrite={false} fog={false} />
    </mesh>
  );
}

/* ------------------------------ 海面 ------------------------------ */
const waterVert = `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const waterFrag = `
varying vec3 vW;
uniform vec3 uNear, uFar, uSunDir, uMoonDir;
uniform float uSun, uMoon, uTime;
void main(){
  vec3 v = normalize(vW - cameraPosition);
  vec3 n = normalize(vec3(sin(vW.x*0.09+uTime*0.7)*0.03 + sin(vW.z*0.23-uTime*0.9)*0.02, 1.0, cos(vW.z*0.08+uTime*0.6)*0.03 + sin(vW.x*0.31+uTime)*0.015));
  vec3 r = reflect(v, n);
  float fres = pow(1.0 - clamp(dot(-v, n), 0.0, 1.0), 3.0);
  float dist = length(vW - cameraPosition);
  vec3 col = mix(uNear, uFar, clamp(fres*1.3 + smoothstep(120.0, 1400.0, dist)*0.8, 0.0, 1.0));
  col += vec3(1.0,0.85,0.6) * pow(max(dot(r, uSunDir),0.0), 220.0) * 1.6 * uSun;
  col += vec3(0.8,0.9,1.0) * pow(max(dot(r, uMoonDir),0.0), 380.0) * 1.4 * uMoon;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function Water({ envRef }) {
  const mat = useRef();
  const u0 = useMemo(() => ({
    uNear: { value: new THREE.Color() }, uFar: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3() }, uMoonDir: { value: new THREE.Vector3() },
    uSun: { value: 0 }, uMoon: { value: 0 }, uTime: { value: 0 },
  }), []);
  useFrame(({ clock }) => {
    const e = envRef.current, u = mat.current?.uniforms; if (!e || !u) return;
    const n = [0.012, 0.03, 0.06], d = [0.05, 0.27, 0.42], k = [0.2, 0.17, 0.3];
    const near = [0, 1, 2].map((i) => (n[i] * e.wNight + d[i] * e.wDay + k[i] * e.wDusk) * (1 - e.gloom * 0.35));
    u.uNear.value.setRGB(...near);
    u.uFar.value.setRGB(near[0] * 0.65 + e.hor[0] * 0.22, near[1] * 0.65 + e.hor[1] * 0.22, near[2] * 0.65 + e.hor[2] * 0.22);
    u.uSunDir.value.set(...e.sunDir); u.uMoonDir.value.set(...e.moonDir);
    u.uSun.value = e.sun; u.uMoon.value = e.moon; u.uTime.value = clock.elapsedTime;
  });
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, -17]} renderOrder={-10}>
      <planeGeometry args={[4800, 4800]} />
      <shaderMaterial ref={mat} vertexShader={waterVert} fragmentShader={waterFrag} uniforms={u0} depthWrite />
    </mesh>
  );
}

/* ------------------------------ 遠山 ------------------------------ */
function Mountains({ envRef }) {
  const geo = useMemo(() => {
    const r = rng(5), N = 160, R = 1500, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, th = THREE.MathUtils.degToRad(-75 + t * 205);
      const lionRock = Math.exp(-Math.pow((t - 0.62) * 9, 2)) * 150;         // 獅子山般的主峰
      const h = 40 + lionRock + 55 * Math.sin(t * 17 + 1) * Math.sin(t * 5.3) + 30 * Math.sin(t * 43) * r() + 40;
      const x = Math.sin(th) * R, z = -17 - Math.cos(th) * R;
      pos.push(x, -80, z, x, Math.max(30, h), z);
      if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    return g;
  }, []);
  const m = useRef();
  useFrame(() => {
    const e = envRef.current; if (!e || !m.current) return;
    const deep = [0.1, 0.16, 0.2];
    const k = 0.45 + 0.35 * e.wNight;
    m.current.color.setRGB(e.hor[0] * (1 - k) + deep[0] * k * (1 - e.wNight * 0.85), e.hor[1] * (1 - k) + deep[1] * k * (1 - e.wNight * 0.85), e.hor[2] * (1 - k) + deep[2] * k * (1 - e.wNight * 0.7));
  });
  return <mesh geometry={geo} renderOrder={-9}><meshBasicMaterial ref={m} side={THREE.DoubleSide} fog={false} /></mesh>;
}

/* ------------------------------ 維港兩岸天際線 ------------------------------ */
function wallTex() {
  return canvasTex(128, 256, (g, w, h) => {
    const r = rng(31);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#bcc6d2'); gr.addColorStop(1, '#8f9aab');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let y = 4; y < h; y += 10) for (let x = 4; x < w; x += 8) { g.fillStyle = r() < 0.7 ? '#4d5b72' : '#6a7890'; g.fillRect(x, y, 5, 6); }
  }, { repeat: [1, 1] });
}
function litTex() {
  return canvasTex(128, 256, (g, w, h) => {
    const r = rng(32);
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let y = 4; y < h; y += 10) for (let x = 4; x < w; x += 8) {
      if (r() < 0.38) { g.fillStyle = r() < 0.8 ? '#ffd88a' : (r() < 0.5 ? '#bfe0ff' : '#ffb27a'); g.fillRect(x, y, 5, 6); }
    }
  }, { repeat: [1, 1] });
}

function patchRep(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aRep;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv *= aRep;\n#endif');
  };
}

function City({ envRef, floor }) {
  const wall = useRef(), lit = useRef(), streak = useRef();
  const data = useMemo(() => {
    const r = rng(99), list = [];
    const add = (th, R, w, d, h, tint) => list.push({ th, R, w, d, h, tint });
    for (let i = 0; i < 620; i++) {
      const deg = -50 + r() * 165;
      const central = Math.exp(-Math.pow((deg - 75) / 18, 2));                 // 中環一帶（右側玻璃牆看出去）特別高、特別密
      if (r() > 0.22 + central * 0.9 + (deg > 40 ? 0.35 : 0)) continue;       // 盡頭方向只留稀疏的遠景
      const R = 420 + r() * 420 - central * 90;
      const h = 14 + Math.pow(r(), 2.4) * (55 + central * 120) + central * 16;
      add(THREE.MathUtils.degToRad(deg), R, 14 + r() * 26, 14 + r() * 26, h, 0.78 + r() * 0.3);
    }
    // 幾座地標式高樓
    [[75, 470, 34, 34, 250], [68, 500, 30, 30, 205], [82, 480, 36, 28, 190], [-10, 640, 30, 30, 170], [16, 600, 26, 26, 150]].forEach(([deg, R, w, d, h]) => add(THREE.MathUtils.degToRad(deg), R, w, d, h, 1.05));
    return list;
  }, []);
  const maps = useMemo(() => ({ wall: wallTex(), lit: litTex() }), []);
  const aRep = useMemo(() => new Float32Array(data.length * 2).map((_, i) => 0), [data]);

  useEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    const rep = new Float32Array(data.length * 2);
    data.forEach((b, i) => {
      p.set(Math.sin(b.th) * b.R, b.h / 2, -17 - Math.cos(b.th) * b.R);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI - b.th);
      s.set(b.w, b.h, b.d);
      m.compose(p, q, s);
      for (const ref of [wall, lit]) ref.current.setMatrixAt(i, m);
      wall.current.setColorAt(i, c.setScalar(b.tint));
      rep[i * 2] = Math.max(1, b.w / 48); rep[i * 2 + 1] = Math.max(0.5, b.h / 75);
    });
    for (const ref of [wall, lit]) {
      ref.current.geometry.setAttribute('aRep', new THREE.InstancedBufferAttribute(rep, 2));
      ref.current.instanceMatrix.needsUpdate = true;
    }
    wall.current.instanceColor.needsUpdate = true;
    // 水面倒影光柱
    const sm = new THREE.Matrix4(), sc = new THREE.Color();
    data.forEach((b, i) => {
      const dir = new THREE.Vector3(-Math.sin(b.th), 0, Math.cos(b.th));
      p.set(Math.sin(b.th) * b.R + dir.x * 40, 0.4, -17 - Math.cos(b.th) * b.R + dir.z * 40);
      q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -(Math.PI - b.th) * 0 + 0));
      const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI - b.th);
      q.premultiply(yaw);
      s.set(b.w * 0.55, 90, 1);
      sm.compose(p, q, s);
      streak.current.setMatrixAt(i, sm);
      streak.current.setColorAt(i, sc.setHSL(0.09 + (i % 7) * 0.02, 0.8, 0.5 + (b.h > 120 ? 0.1 : 0)));
    });
    streak.current.instanceMatrix.needsUpdate = true; streak.current.instanceColor.needsUpdate = true;
  }, [data]);

  useFrame(() => {
    const e = envRef.current; if (!e) return;
    const lvl = 0.14 + 0.86 * Math.min(1, e.wDay + e.wDusk * 0.65);
    const haze = 1 - e.gloom * 0.25;
    wall.current.material.color.setRGB(e.hor[0] * 0.18 + lvl * 0.6 * haze, e.hor[1] * 0.18 + lvl * 0.64 * haze, e.hor[2] * 0.18 + lvl * 0.72 * haze);
    if (e.wNight > 0.5) wall.current.material.color.multiplyScalar(0.55 + 0.45 * (1 - e.wNight));
    lit.current.material.opacity = e.cityLights * 0.9;
    lit.current.visible = e.cityLights > 0.02;
    streak.current.material.opacity = e.cityLights * 0.1;
    streak.current.visible = e.cityLights > 0.05;
  });
  void floor;
  const boxGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const wallMat = useMemo(() => { const m = new THREE.MeshBasicMaterial({ map: maps.wall, fog: false }); maps.wall.wrapS = maps.wall.wrapT = THREE.RepeatWrapping; patchRep(m); return m; }, [maps]);
  const litMat = useMemo(() => { const m = new THREE.MeshBasicMaterial({ map: maps.lit, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }); maps.lit.wrapS = maps.lit.wrapT = THREE.RepeatWrapping; patchRep(m); return m; }, [maps]);
  const glow = useMemo(() => glowTex(), []);
  void aRep;
  return (
    <>
      <instancedMesh ref={wall} args={[boxGeo, wallMat, data.length]} frustumCulled={false} renderOrder={-8} />
      <instancedMesh ref={lit} args={[boxGeo, litMat, data.length]} scale={[1, 1, 1]} frustumCulled={false} renderOrder={-7} />
      <instancedMesh ref={streak} args={[undefined, undefined, data.length]} frustumCulled={false} renderOrder={-6}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={glow} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} toneMapped={false} />
      </instancedMesh>
    </>
  );
}

/* ------------------------------ 雲 ------------------------------ */
function Clouds({ envRef }) {
  const g = useRef();
  const tex = useMemo(() => glowTex('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'), []);
  const items = useMemo(() => { const r = rng(4); return Array.from({ length: 22 }, () => {
    const th = THREE.MathUtils.degToRad(-60 + r() * 190);
    return { p: [Math.sin(th) * 1100, 160 + r() * 360, -17 - Math.cos(th) * 1100], s: [260 + r() * 380, 70 + r() * 80] };
  }); }, []);
  useFrame(() => {
    const e = envRef.current; if (!e || !g.current) return;
    const o = (0.28 + e.gloom * 0.65) * (e.wDay + e.wDusk * 0.8 + 0.12 * e.wNight);
    g.current.children.forEach((c, i) => {
      c.material.opacity = Math.min(0.95, o);
      c.material.color.setRGB(...(e.wDusk > 0.25 ? [1, 0.75 + 0.15 * (1 - e.wDusk), 0.7] : e.wNight > 0.5 ? [0.2, 0.24, 0.34] : [1, 1, 1]));
    });
  });
  return (
    <group ref={g}>
      {items.map((c, i) => (
        <sprite key={i} position={c.p} scale={[c.s[0], c.s[1], 1]} renderOrder={-15}>
          <spriteMaterial map={tex} transparent depthWrite={false} fog={false} toneMapped={false} />
        </sprite>
      ))}
    </group>
  );
}

/* ------------------------------ 雨 ------------------------------ */
function Rain({ envRef }) {
  const N = 1800;
  const ref = useRef(), mat = useRef();
  const { geo, speed } = useMemo(() => {
    const r = rng(77), pos = new Float32Array(N * 6), speed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let x, z;
      do { x = (r() - 0.5) * 240; z = -17 + (r() - 0.5) * 240; } while (x > -10 && x < 10 && z > -50 && z < 16);   // 不要下在室內
      const y = r() * 70 - 20;
      pos.set([x, y, z, x - 0.25, y - 1.8, z + 0.1], i * 6);
      speed[i] = 38 + r() * 20;
    }
    const geo = new THREE.BufferGeometry();
    const a = new THREE.BufferAttribute(pos, 3); a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', a);
    return { geo, speed };
  }, []);
  useFrame((_, dt) => {
    const e = envRef.current; if (!e || !ref.current) return;
    ref.current.visible = e.rain > 0.03;
    if (!ref.current.visible) return;
    mat.current.opacity = 0.12 + 0.35 * e.rain;
    const a = geo.attributes.position, p = a.array, d = Math.min(dt, 0.05);
    const n = Math.floor(N * Math.min(1, 0.2 + e.rain));
    geo.setDrawRange(0, n * 2);
    for (let i = 0; i < n; i++) {
      p[i * 6 + 1] -= speed[i] * d; p[i * 6 + 4] -= speed[i] * d;
      if (p[i * 6 + 4] < -22) { p[i * 6 + 1] += 72; p[i * 6 + 4] += 72; }
    }
    a.needsUpdate = true;
  });
  return (
    <lineSegments ref={ref} geometry={geo} frustumCulled={false}>
      <lineBasicMaterial ref={mat} color="#c9d8ee" transparent opacity={0.3} depthWrite={false} fog={false} />
    </lineSegments>
  );
}

export default function Exterior({ envRef, floor }) {
  // 層數越高，窗外景物相對越低（地平線不變，看到更多海面）
  return (
    <>
      <SkyDome envRef={envRef} />
      <group position={[0, HARBOUR_Y - floor * FLOOR_GAP, 0]}>
        <Water envRef={envRef} />
        <Mountains envRef={envRef} />
        <City envRef={envRef} floor={floor} />
        <Clouds envRef={envRef} />
      </group>
      <Rain envRef={envRef} />
    </>
  );
}
