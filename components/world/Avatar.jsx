'use client';
import * as THREE from 'three';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import PlayerModel, { animateWalk } from './PlayerModel';
import { resolveMove } from './colliders';
import { zoneAt, HALL, CHAPEL, TEMPLE } from '../hall/layout';
import { MOVE } from '../../lib/touchConfig';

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

/**
 * 可愛的 Q 版小人。props:
 *  colliders  碰撞資料 { boxes, circles, bounds }
 *  rig        鏡頭狀態 ref（phase !== 'walk' 時角色不能動、鏡頭不跟隨）
 *  teleport   { key, x, z }：key 改變就傳送
 *  getY       地形高度函數（喵星用）
 *  hideRef    ref.current = true 時隱藏（乘火箭時）
 */
export default function Avatar({ inputRef, destRef, controlsRef, avatarRef, colliders, rig, teleport, getY, hideRef, spawn, hallCamClamp = true, speed = 3.6, look = null, name = null }) {
  const parts = useRef(), root = { get current() { return parts.current?.root; } };
  const pos = useRef(new THREE.Vector3(spawn.x, 0, spawn.z));
  const keys = useKeys();
  const sm = useRef({ x: 0, y: 0 });
  const camWant = useRef(null);                                 // 進入室內前嘅鏡頭距離：有空間就慢慢拉返出嚟
  const tmp = useMemo(() => ({ vel: new THREE.Vector3(), tgt: new THREE.Vector3(), before: new THREE.Vector3(), corr: new THREE.Vector3(), move: new THREE.Vector3(), fwd: new THREE.Vector3(), right: new THREE.Vector3(), prev: new THREE.Vector3(), goal: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), []);

  useEffect(() => { window.__hall = { pos: pos.current, controls: controlsRef, rig }; }, [controlsRef, rig]);

  // 傳送／換層：回到指定位置並重置鏡頭
  useEffect(() => {
    const t = teleport || spawn;
    pos.current.set(t.x, 0, t.z); destRef.current = null; tmp.vel.set(0, 0, 0); sm.current.x = sm.current.y = 0;
    if (root.current) root.current.rotation.y = t.rot ?? Math.PI / 2;
    const c = controlsRef.current;
    if (c && rig.current.phase === 'walk') { c.object.position.set(t.x + (t.cam?.[0] ?? 0.6), t.cam?.[1] ?? 3.1, t.z + (t.cam?.[2] ?? 6.6)); c.target.set(t.x, 1.3, t.z); c.update(); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teleport?.key]);

  useFrame(({ camera, clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05), t = clock.elapsedTime;
    const walking = rig.current.phase === 'walk';
    const k = keys.current, inp = inputRef.current;
    const rx = walking ? (k.right ? 1 : 0) - (k.left ? 1 : 0) + inp.x : 0;
    const ry = walking ? (k.up ? 1 : 0) - (k.down ? 1 : 0) + inp.y : 0;
    // ① 死區＋響應曲線：輕推＝慢行，推盡＝全速
    const rl = Math.hypot(rx, ry);
    let tx = 0, ty = 0;
    if (rl > MOVE.deadZone) { const m = Math.min(1, (rl - MOVE.deadZone) / (1 - MOVE.deadZone)), c = Math.pow(m, MOVE.curve); tx = (rx / rl) * c; ty = (ry / rl) * c; }
    // ② 輸入平滑（Lerp）：推開時漸進加速，放手時漸進回零，唔會一碰就彈到最大
    const s0 = sm.current, tl = Math.hypot(tx, ty), cl = Math.hypot(s0.x, s0.y);
    const ki = 1 - Math.exp(-dt * (tl > cl ? MOVE.inputIn : MOVE.inputOut));
    s0.x += (tx - s0.x) * ki; s0.y += (ty - s0.y) * ki;
    const len = Math.min(1, Math.hypot(s0.x, s0.y));
    const { move, fwd, right, vel, tgt } = tmp;
    tgt.set(0, 0, 0);
    if (len > 0.03 && walking) {
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      right.crossVectors(fwd, tmp.up);
      move.set(0, 0, 0).addScaledVector(fwd, s0.y).addScaledVector(right, s0.x).normalize();
      tgt.copy(move).multiplyScalar(speed * len);
      if (tl > 0.08) destRef.current = null;
    } else if (destRef.current && walking) {
      move.subVectors(destRef.current, pos.current); move.y = 0;
      if (move.length() < 0.15) { destRef.current = null; } else tgt.copy(move.normalize()).multiplyScalar(speed);
    }
    // ③ 物理阻尼：速度向目標速度插值（加速 accel／煞停 brake），有「推開」同「剎停」嘅慣性
    const kv = 1 - Math.exp(-dt * (tgt.lengthSq() > vel.lengthSq() ? MOVE.accel : MOVE.brake));
    vel.lerp(tgt, kv);
    if (vel.lengthSq() < 0.0016 && tgt.lengthSq() === 0) vel.set(0, 0, 0);
    const spd = vel.length(), moving = spd > 0.2;
    tmp.before.copy(pos.current);
    pos.current.addScaledVector(vel, dt);
    if (moving) {
      const target = Math.atan2(vel.x, vel.z), cur = root.current.rotation.y;
      root.current.rotation.y = cur + Math.atan2(Math.sin(target - cur), Math.cos(target - cur)) * Math.min(1, dt * 10);
    }
    resolveMove(pos.current, colliders);
    // 撞牆時只移除撞向牆嘅速度分量（貼牆滑行，唔會「黐住」）
    tmp.corr.copy(pos.current).sub(tmp.before).addScaledVector(vel, -dt);
    if (tmp.corr.lengthSq() > 1e-8) { tmp.corr.normalize(); vel.addScaledVector(tmp.corr, -vel.dot(tmp.corr)); }
    const y = getY ? getY(pos.current.x, pos.current.z) : 0;
    avatarRef.current.x = pos.current.x; avatarRef.current.z = pos.current.z; avatarRef.current.y = y;
    root.current.visible = !(hideRef && hideRef.current);
    root.current.position.set(pos.current.x, y, pos.current.z);
    animateWalk(parts.current, t, spd);
    avatarRef.current.r = root.current.rotation.y; avatarRef.current.moving = moving;

    // 鏡頭跟隨（只在步行模式）
    const c = controlsRef.current;
    if (c && walking) {
      tmp.prev.copy(c.target);
      tmp.goal.set(pos.current.x, y + 1.2, pos.current.z);
      c.target.lerp(tmp.goal, 1 - Math.exp(-dt * 5));
      camera.position.add(tmp.goal.copy(c.target).sub(tmp.prev));
      const inHall = hallCamClamp && zoneAt(pos.current.x, pos.current.z) === 'hall' && pos.current.z < HALL.Z_FRONT - 1.5;
      if (inHall) {                                               // 在大廳內，鏡頭不可穿出牆外
        camera.position.x = Math.min(7.6, Math.max(-7.6, camera.position.x));
        camera.position.z = Math.min(14.6, Math.max(-47.6, camera.position.z));
        camera.position.y = Math.min(8.0, Math.max(0.5, camera.position.y));
      } else {
        const zn = hallCamClamp ? zoneAt(pos.current.x, pos.current.z) : '';
        const R = zn === 'chapel' ? CHAPEL : zn === 'temple' ? TEMPLE : null;
        if (R) {                                                   // 在禮拜堂／廟宇內：沿「目標→鏡頭」射線平滑拉近，保持視角方向，唔會硬夾轉向
          const tg = c.target, cp = camera.position, m = 0.45, yMax = zn === 'chapel' ? 6.0 : 4.6;
          const dx = cp.x - tg.x, dy = cp.y - tg.y, dz = cp.z - tg.z;
          const dist = Math.hypot(dx, dy, dz) || 1;
          if (camWant.current == null || dist > camWant.current + 0.1) camWant.current = dist;
          let f = Math.max(1, camWant.current / dist);            // 有空間就拉返去原本距離
          const lim = (o, d, lo, hi) => { if (d > 1e-4 && o + d * f > hi) f = Math.max(0, (hi - o) / d); else if (d < -1e-4 && o + d * f < lo) f = Math.max(0, (lo - o) / d); };
          // 鏡頭射線正好穿過門洞：容許鏡頭留喺門外，咁行入門口時視角先唔會突然拉近
          const wx = zn === 'chapel' ? R.x1 : R.x0, tw = Math.abs(dx) > 1e-4 ? (wx - tg.x) / dx : -1;
          const thru = tw > 0 && tw <= f && Math.abs(tg.z + dz * tw - (R.doorZ0 + R.doorZ1) / 2) < (R.doorZ1 - R.doorZ0) / 2 - 0.4 && tg.y + dy * tw > 0.3 && tg.y + dy * tw < 3.0;
          if (!thru) lim(tg.x, dx, R.x0 + m, R.x1 - m); lim(tg.z, dz, R.z0 + m, R.z1 - m); lim(tg.y, dy, 0.6, yMax);
          f = Math.max(f, Math.min(1, 1.5 / dist));
          c.minDistance = 1.2;
          if (Math.abs(f - 1) > 0.002) {
            const k = 1 - Math.exp(-dt * 6);
            camera.position.set(cp.x + (tg.x + dx * f - cp.x) * k, cp.y + (tg.y + dy * f - cp.y) * k, cp.z + (tg.z + dz * f - cp.z) * k);
          }
        } else { camWant.current = null; if (c.minDistance === 1.2) c.minDistance = 2.6; camera.position.y = Math.min(80, Math.max(y + 0.6, camera.position.y)); }
      }
    }
  });

  return <PlayerModel parts={parts} position={[spawn.x, 0, spawn.z]} rotationY={Math.PI / 2} look={look} tag={name} tagKind="me" />;
}
