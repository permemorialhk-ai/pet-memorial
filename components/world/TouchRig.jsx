'use client';
// 手機觸控視角：右半屏單指＝轉視角（帶慣性，放手後慢慢煞停），右半屏雙指＝縮放；
// 左半屏只屬於虛擬搖桿（盲區）：喺左半屏落指不會轉視角、亦不會同右手雙指互相干擾。
// OrbitControls 嘅觸控已經關閉（touches = -1），滑鼠／滾輪操作維持不變。
import * as THREE from 'three';
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { TOUCH } from '../../lib/touchConfig';

export default function TouchRig({ controlsRef, sens = 1, destRef }) {
  const { gl, camera } = useThree();
  const S = useRef({ ptr: new Map(), pyaw: 0, ppitch: 0, pzoom: 0, vyaw: 0, vpitch: 0, rvy: 0, rvp: 0, pinchD: 0, lastMove: 0, hist: [], cy: 0, cp: 0, dragging: false, sens }).current;
  S.sens = sens;
  if (typeof window !== 'undefined') { window.__touch = S; window.__TOUCH = TOUCH; }
  const sph = useRef(new THREE.Spherical()).current, off = useRef(new THREE.Vector3()).current;

  useEffect(() => {
    const el = gl.domElement;
    const rights = () => [...S.ptr.values()].filter((p) => p.zone === 'R');
    const pinchDist = () => { const r = rights(); return r.length >= 2 ? Math.hypot(r[0].x - r[1].x, r[0].y - r[1].y) : 0; };
    const down = (e) => {
      if (e.pointerType !== 'touch') return;
      const zone = e.clientX >= window.innerWidth * TOUCH.splitX ? 'R' : 'L';   // 落指嗰刻決定歸屬，之後唔會轉區
      S.ptr.set(e.pointerId, { zone, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, t0: e.timeStamp, multi: false });
      if (S.ptr.size >= 2) for (const q of S.ptr.values()) q.multi = true;   // 雙指（縮放）期間同放手後，都唔算輕撳
      if (zone === 'R') { S.vyaw = S.vpitch = 0; S.pyaw = S.ppitch = 0; S.rvy = S.rvp = 0; S.pinchD = pinchDist(); S.lastMove = e.timeStamp; S.hist = []; S.cy = S.cp = 0; }   // 手指按住＝即時煞停
    };
    const move = (e) => {
      const p = S.ptr.get(e.pointerId); if (!p) return;
      if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > TOUCH.tapMovePx) p.drag = true;   // 超過 10px ＝ 拖動
      if (p.zone !== 'R') return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      const R = rights();
      if (R.length >= 2) {                                         // 雙指縮放
        const d = pinchDist(); if (S.pinchD > 0 && d > 0) S.pzoom += Math.log(S.pinchD / d); S.pinchD = d; p.moved = true; return;
      }
      if (!p.moved && Math.hypot(p.x - p.sx, p.y - p.sy) < TOUCH.lookSlopPx) return;    // 點擊容差
      p.moved = true;
      const k = TOUCH.lookRadPerPx * S.sens, ts = e.timeStamp;                       // 用事件時間戳，唔受主執行緒卡頓影響
      const ay = dx * k, ap = dy * k * TOUCH.lookPitchScale;
      S.pyaw += ay; S.ppitch += ap; S.cy += ay; S.cp += ap; S.lastMove = ts;
      S.hist.push([ts, S.cy, S.cp]); while (S.hist.length > 2 && ts - S.hist[0][0] > 100) S.hist.shift();   // 只保留最近 100ms
      S.dragging = true;
    };
    const up = (e) => {
      const p = S.ptr.get(e.pointerId); if (!p) return;
      S.ptr.delete(e.pointerId);
      const tap = e.type === 'pointerup' && !p.drag && !p.moved && !p.multi && e.timeStamp - p.t0 < TOUCH.tapMs && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < TOUCH.tapMovePx;
      const c = S.cand; S.cand = null;
      if (tap && c && c.id === e.pointerId && destRef) { destRef.current = c.p; S.tapDest = c.p; }   // 輕撳（<250ms、<10px）先行去嗰個位置
      if (p.zone !== 'R') return;
      const left = rights();
      S.pinchD = pinchDist();
      if (left.length === 0 && p.moved && S.hist.length >= 2 && e.timeStamp - S.lastMove < 90) {   // 放手時仲喺度郁 → 以最近 100ms 平均速度帶慣性
        const a = S.hist[0], z = S.hist[S.hist.length - 1], span = (z[0] - a[0]) / 1000;
        if (span > 0.012) { const m = TOUCH.lookMaxVel; S.vyaw = Math.max(-m, Math.min(m, (z[1] - a[1]) / span)); S.vpitch = Math.max(-m, Math.min(m, (z[2] - a[2]) / span)); }
      }
      if (left.length === 0) S.dragging = false;
    };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  }, [gl, S]);

  useFrame((_, rawDt) => {
    const c = controlsRef.current, dt = Math.min(rawDt, 0.1);
    if (!c) return;
    if (!c.enabled) { S.pyaw = S.ppitch = S.pzoom = S.vyaw = S.vpitch = 0; return; }   // 鏡頭飛行動畫期間唔介入
    const f = 1 - Math.exp(-dt * TOUCH.lookFollow);
    let dyaw = S.pyaw * f, dpitch = S.ppitch * f, dz = S.pzoom * (1 - Math.exp(-dt * TOUCH.pinchFollow));
    S.pyaw -= dyaw; S.ppitch -= dpitch; S.pzoom -= dz;
    if (!S.dragging) {                                              // 慣性：放手後漸漸煞停
      dyaw += S.vyaw * dt; dpitch += S.vpitch * dt;
      S.vyaw *= Math.exp(-dt * TOUCH.lookFriction); S.vpitch *= Math.exp(-dt * TOUCH.lookFrictionPitch);
      if (Math.abs(S.vyaw) < 0.01) S.vyaw = 0; if (Math.abs(S.vpitch) < 0.01) S.vpitch = 0;
    }
    if (!dyaw && !dpitch && !dz) return;
    const lim = 0.12; dyaw = Math.max(-lim, Math.min(lim, dyaw)); dpitch = Math.max(-lim, Math.min(lim, dpitch));
    off.copy(camera.position).sub(c.target); sph.setFromVector3(off);
    sph.theta -= dyaw; sph.phi = Math.max(c.minPolarAngle, Math.min(c.maxPolarAngle, sph.phi - dpitch));
    sph.radius = Math.max(c.minDistance, Math.min(c.maxDistance, sph.radius * Math.exp(Math.max(-0.2, Math.min(0.2, dz)))));
    off.setFromSpherical(sph); camera.position.copy(c.target).add(off); c.update();
  });
  return null;
}
