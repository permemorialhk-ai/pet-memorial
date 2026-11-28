'use client';
import * as THREE from 'three';
import { useLayoutEffect, useRef } from 'react';
export const Inst = ({ count, fill, children, ...rest }) => {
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
export const BRASS = { color: '#c8a05a', metalness: 1, roughness: 0.28, envMapIntensity: 1.3 };
