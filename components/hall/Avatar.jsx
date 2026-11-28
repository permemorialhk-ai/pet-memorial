'use client';
import * as THREE from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BOUNDS, BENCHES, SPAWN } from './layout';
import { glowTex } from './textures';

function useKeys() {
  const k = useRef({});
  useEffect(() => {
    const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
    const typing = () => /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '');
    const dn = (e) => { if (typing()) return; const m = map[e.code]; if (m) k.current[m] = true; };
    const up = (e) => { const m = map[e.code]; if (m) k.current[m] = false; };
    const blur = () => { k.current = {}; };
    addEventListener('keydown', dn); addEventListener('keyup', up); addEventListener('blur', blur);
    return () => { removeEventListener('keydown', dn); removeEventListener('keyup', up); removeEventListener('blur', blur); };
  }, []);
  return k;
}

const R = 0.3;
const BOXES = BENCHES.map((z) => ({ x0: -0.55, x1: 0.55, z0: z - 1.8, z1: z + 1.8 }));
function resolve(p) {
  p.x = Math.min(BOUNDS.x1, Math.max(BOUNDS.x0, p.x));
  p.z = Math.min(BOUNDS.z1, Math.max(BOUNDS.z0, p.z));
  for (const b of BOXES) {
    const cx = Math.min(Math.max(p.x, b.x0), b.x1), cz = Math.min(Math.max(p.z, b.z0), b.z1);
    const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d < R) {
      if (d > 1e-4) { p.x = cx + (dx / d) * R; p.z = cz + (dz / d) * R; }
      else { const l = p.x - b.x0, r = b.x1 - p.x; p.x = l < r ? b.x0 - R : b.x1 + R; }
    }
  }
}

export default function Avatar({ inputRef, destRef, controlsRef, avatarRef, floor }) {
  const root = useRef(), body = useRef(), footL = useRef(), footR = useRef();
  const pos = useRef(new THREE.Vector3(SPAWN.x, 0, SPAWN.z));
  const keys = useKeys();
  const shadow = useMemo(() => glowTex('rgba(0,0,0,0.75)', 'rgba(0,0,0,0)'), []);
  const tmp = useMemo(() => ({
    move: new THREE.Vector3(), fwd: new THREE.Vector3(), right: new THREE.Vector3(),
    prev: new THREE.Vector3(), goal: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0),
  }), []);

  // 除錯／截圖用：window.__hall.pos 可直接改角色位置
  useEffect(() => { window.__hall = { pos: pos.current, controls: controlsRef }; }, [controlsRef]);

  // 換樓層：回到升降機門口
  useEffect(() => {
    pos.current.set(SPAWN.x, 0, SPAWN.z); destRef.current = null;
    if (root.current) root.current.rotation.y = Math.PI / 2;
    const c = controlsRef.current;
    if (c) { const cam = c.object; cam.position.set(SPAWN.x + 0.6, 3.1, SPAWN.z + 6.6); c.target.set(SPAWN.x, 1.3, SPAWN.z); c.update(); }
  }, [floor, destRef, controlsRef]);

  useFrame(({ camera, clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05), t = clock.elapsedTime;
    const k = keys.current, inp = inputRef.current;
    const ix = (k.right ? 1 : 0) - (k.left ? 1 : 0) + inp.x;
    const iy = (k.up ? 1 : 0) - (k.down ? 1 : 0) + inp.y;
    const len = Math.min(1, Math.hypot(ix, iy));
    const { move, fwd, right } = tmp;
    move.set(0, 0, 0);
    if (len > 0.08) {
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      right.crossVectors(fwd, tmp.up);
      move.addScaledVector(fwd, iy).addScaledVector(right, ix).normalize();
      destRef.current = null;
    } else if (destRef.current) {
      move.subVectors(destRef.current, pos.current); move.y = 0;
      if (move.length() < 0.15) { destRef.current = null; move.set(0, 0, 0); } else move.normalize();
    }
    const moving = move.lengthSq() > 0.001;
    if (moving) {
      const speed = 3.6 * (len > 0.08 ? Math.max(0.4, len) : 1);
      pos.current.addScaledVector(move, speed * dt);
      const target = Math.atan2(move.x, move.z), cur = root.current.rotation.y;
      root.current.rotation.y = cur + Math.atan2(Math.sin(target - cur), Math.cos(target - cur)) * Math.min(1, dt * 12);
    }
    resolve(pos.current);
    avatarRef.current.x = pos.current.x; avatarRef.current.z = pos.current.z;
    root.current.position.set(pos.current.x, 0, pos.current.z);
    body.current.position.y = moving ? Math.abs(Math.sin(t * 11)) * 0.07 : Math.sin(t * 2) * 0.012;
    const sw = moving ? Math.sin(t * 11) * 0.14 : 0;
    footL.current.position.z = sw; footR.current.position.z = -sw;

    // 鏡頭跟隨
    const c = controlsRef.current;
    if (c) {
      tmp.prev.copy(c.target);
      tmp.goal.set(pos.current.x, 1.2, pos.current.z);
      c.target.lerp(tmp.goal, 1 - Math.exp(-dt * 5));
      camera.position.add(tmp.goal.copy(c.target).sub(tmp.prev));
      camera.position.x = Math.min(7.6, Math.max(-7.6, camera.position.x));        // 鏡頭不可穿出牆外
      camera.position.z = Math.min(14.6, Math.max(-47.6, camera.position.z));
      camera.position.y = Math.min(8.0, Math.max(0.5, camera.position.y));
    }
  });

  const skin = '#ffe0bd', hair = '#6b3a18';
  return (
    <group ref={root} position={[SPAWN.x, 0, SPAWN.z]} rotation-y={Math.PI / 2} scale={1.1}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]}><planeGeometry args={[1.0, 1.0]} /><meshBasicMaterial map={shadow} transparent depthWrite={false} /></mesh>
      <group ref={body}>
        <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.2, 0.27, 0.5, 18]} /><meshStandardMaterial color="#f0a04b" roughness={0.7} /></mesh>
        <mesh position={[0, 1.05, 0]}><sphereGeometry args={[0.36, 26, 20]} /><meshStandardMaterial color={skin} roughness={0.8} /></mesh>
        <mesh position={[0, 1.1, -0.03]}><sphereGeometry args={[0.375, 26, 14, 0, Math.PI * 2, 0, 1.15]} /><meshStandardMaterial color={hair} roughness={0.8} /></mesh>
        {[-0.12, 0.12].map((x) => (<mesh key={x} position={[x, 1.04, 0.32]}><sphereGeometry args={[0.045, 10, 10]} /><meshStandardMaterial color="#222" /></mesh>))}
        {[-0.22, 0.22].map((x) => (<mesh key={x} position={[x, 0.96, 0.28]} scale={[1, 0.8, 0.4]}><sphereGeometry args={[0.065, 10, 10]} /><meshStandardMaterial color="#ff9aa8" /></mesh>))}
        {[-0.27, 0.27].map((x) => (<mesh key={x} position={[x, 0.55, 0]}><sphereGeometry args={[0.075, 12, 12]} /><meshStandardMaterial color={skin} /></mesh>))}
      </group>
      <mesh ref={footL} position={[-0.11, 0.07, 0]} scale={[1, 0.7, 1.3]}><sphereGeometry args={[0.09, 12, 12]} /><meshStandardMaterial color={hair} /></mesh>
      <mesh ref={footR} position={[0.11, 0.07, 0]} scale={[1, 0.7, 1.3]}><sphereGeometry args={[0.09, 12, 12]} /><meshStandardMaterial color={hair} /></mesh>
    </group>
  );
}
