'use client';
// 梳化＋咕臣＋細茶几（第十一輪，取代悼念長櫈）。矮身、圓角、暖色布面，似客廳。
// 全部用 InstancedMesh：每種部件一個 draw call，梳化／茶几數量再多都唔加 lag；唔加任何光源。
import * as THREE from 'three';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SOFAS, TABLES, REST } from '../hall/layout';

const FABRIC = { roughness: 0.95, metalness: 0 };
// 梳化局部座標（面向 +z，原點喺地面中心）；pos/scale/rx 為局部位置、尺寸、前後傾
const SOFA_PARTS = [
  { name: 'base',  color: '#b97a4e', pos: [0, 0.22, 0],     scale: [1.9, 0.34, 0.86] },
  { name: 'seat',  color: '#d9a878', pos: [0, 0.45, 0.07],  scale: [1.46, 0.17, 0.66] },
  { name: 'back',  color: '#c88b5c', pos: [0, 0.66, -0.34], scale: [1.9, 0.52, 0.2], rx: -0.14 },
  { name: 'armL',  color: '#b97a4e', pos: [-0.86, 0.42, 0.02], scale: [0.2, 0.42, 0.86] },
  { name: 'armR',  color: '#b97a4e', pos: [0.86, 0.42, 0.02],  scale: [0.2, 0.42, 0.86] },
  { name: 'cu1',   color: '#f0dcb8', pos: [-0.48, 0.66, -0.12], scale: [0.4, 0.4, 0.13], rx: -0.42, ry: 0.25 },
  { name: 'cu2',   color: '#b85c3a', pos: [0.5, 0.64, -0.14],   scale: [0.38, 0.38, 0.13], rx: -0.42, ry: -0.3 },
];
const TABLE_PARTS = [
  { name: 'top',  color: '#8a5a34', pos: [0, 0.43, 0],  scale: [0.78, 0.05, 0.78], round: true },
  { name: 'stem', color: '#6b4426', pos: [0, 0.21, 0],  scale: [0.3, 0.4, 0.3], round: true },
  { name: 'foot', color: '#6b4426', pos: [0, 0.02, 0],  scale: [0.55, 0.04, 0.55], round: true },
];

function Parts({ items, parts, geoBox, geoCyl }) {
  const refs = useRef([]);
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), M = new THREE.Matrix4(), L = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    parts.forEach((p, k) => {
      const mesh = refs.current[k]; if (!mesh) return;
      items.forEach((it, i) => {
        o.position.set(it.x, 0, it.z); o.rotation.set(0, it.rotY || 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); M.copy(o.matrix);
        e.set(p.rx || 0, p.ry || 0, 0); q.setFromEuler(e); L.compose(new THREE.Vector3(...p.pos), q, new THREE.Vector3(...p.scale));
        M.multiply(L); mesh.setMatrixAt(i, M);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }, [items, parts]);
  return parts.map((p, k) => (
    <instancedMesh key={p.name} ref={(m) => (refs.current[k] = m)} args={[p.round ? geoCyl : geoBox, undefined, items.length]} frustumCulled={false} raycast={() => null}>
      <meshStandardMaterial color={p.color} {...FABRIC} />
    </instancedMesh>
  ));
}

export default function Lounge() {
  const geoBox = useMemo(() => new RoundedBoxGeometry(1, 1, 1, 3, 0.22), []);          // 圓角（相對單位方塊）
  const geoCyl = useMemo(() => new THREE.CylinderGeometry(0.5, 0.5, 1, 20), []);
  return (
    <group>
      <Parts items={SOFAS} parts={SOFA_PARTS} geoBox={geoBox} geoCyl={geoCyl} />
      <Parts items={TABLES} parts={TABLE_PARTS} geoBox={geoBox} geoCyl={geoCyl} />
      {/* 休息角地毯 */}
      <mesh position={[REST.x, 0.012, REST.z]} rotation-x={-Math.PI / 2}><circleGeometry args={[1.9, 32]} /><meshStandardMaterial color="#a8745a" roughness={1} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} /></mesh>
    </group>
  );
}
