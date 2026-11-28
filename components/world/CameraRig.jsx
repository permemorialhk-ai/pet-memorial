'use client';
import * as THREE from 'three';
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PLACEMENTS, PER_FLOOR } from '../hall/layout';
import { SHR, shrineDist } from './shrineGeo';
import { shrineBus } from '../../lib/shrineBus';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const WALK_LIMITS = { min: 2.6, max: 13, polMin: 0.35, polMax: 1.52 };
const FOCUS_LIMITS = { min: 0.9, max: 5, polMin: 0.15, polMax: 1.75 };

/** 鏡頭狀態機：walk → (fly) → focus → (fly back) → walk；launch = 火箭升空跟拍 */
export default function CameraRig({ rig, controlsRef, focusSlot, avatarRef, rocketRef, launching }) {
  const { camera, size, gl } = useThree();
  const tw = useRef(null), last = useRef(null), vo = useRef(0), lastLaunch = useRef(false), ret = useRef(null);
  const fz = useRef(null), rs = useRef({ hk: 1, sh: 0 });   // 放大靈位：頂部資訊區同底部操作列之外嘅「剩低空間」（hk＝縮放比，sh＝垂直置中位移 px）
  const zm = useRef({ z: 1, tz: 1, px: 0, py: 0, ptr: new Map(), d0: 0, z0: 1, lastTap: 0, lx: 0, ly: 0, moved: false, spx: 0, spy: 0, glide: 0 }).current;   // 放大靈位嘅雙指縮放／拖移（只控制 3D 鏡頭，唔係網頁縮放）
  const V = useRef({ a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3() }).current;

  const setLimits = (L) => {
    const c = controlsRef.current; if (!c) return;
    c.minDistance = L.min; c.maxDistance = L.max; c.minPolarAngle = L.polMin; c.maxPolarAngle = L.polMax;
  };
  useEffect(() => { rig.current = { phase: 'walk' }; }, [rig]);
  useEffect(() => { zm.z = zm.tz = 1; zm.px = zm.py = 0; zm.ptr.clear(); if (typeof window !== 'undefined') window.__zvState = { tz: 1 }; }, [focusSlot]);   // eslint-disable-line
  useEffect(() => {   // R65：新禮物 → 鏡頭平滑拉近到禮物位置，停一陣再退返原位
    if (focusSlot == null) return; let tm = null;
    const on = (ev) => {
      const wp = ev.detail?.wp; if (!wp) return; const Wd = size.width, Hd = size.height, Zn = Math.min(2.4, Math.max(1.2, ev.detail.z || 2));
      const Z = zm.z, xoff = (Wd / 2) * (Z - 1) + zm.spx, yoff = -rs.current.sh + (Hd / 2) * (Z - 1) + zm.spy;
      V.d.copy(wp).project(camera);
      const rawX = (((V.d.x + 1) / 2) * Wd + xoff) / Z, rawY = (((1 - V.d.y) / 2) * Hd + yoff) / Z;
      const lx = (Wd / 2) * (Zn - 1), ly = (Hd / 2) * (Zn - 1);
      zm.tz = Zn; zm.px = Math.max(-lx, Math.min(lx, Zn * (rawX - Wd / 2))); zm.py = Math.max(-ly, Math.min(ly, Zn * (rawY - Hd / 2))); zm.glide = 4; window.__zvState = { tz: Zn };
      clearTimeout(tm); tm = setTimeout(() => { zm.tz = 1; zm.px = zm.py = 0; zm.glide = 1.6; window.__zvState = { tz: 1 }; }, 2700);
    };
    shrineBus.addEventListener('camfocus', on);
    return () => { clearTimeout(tm); shrineBus.removeEventListener('camfocus', on); };
  }, [focusSlot, size.width, size.height, camera]);   // eslint-disable-line
  useEffect(() => {
    if (focusSlot == null) return;
    const el = gl.domElement, MAXZ = 2.5;
    const lim = () => ({ x: (size.width / 2) * (zm.tz - 1), y: (size.height / 2) * (zm.tz - 1) });
    const clampPan = () => { const L = lim(); zm.px = Math.max(-L.x, Math.min(L.x, zm.px)); zm.py = Math.max(-L.y, Math.min(L.y, zm.py)); };
    const setZ = (z) => { zm.tz = Math.max(1, Math.min(MAXZ, z)); window.__zvState = { tz: zm.tz }; clampPan(); };
    const reset = () => { zm.tz = 1; zm.px = zm.py = 0; window.__zvState = { tz: 1 }; };
    const dist = () => { const a = [...zm.ptr.values()]; return a.length >= 2 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0; };
    const down = (e) => {
      zm.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp });
      if (zm.ptr.size === 2) { zm.d0 = dist(); zm.z0 = zm.tz; }
      zm.moved = false;
    };
    const move = (e) => {
      const p = zm.ptr.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) zm.moved = true;
      if (zm.ptr.size >= 2) { const d = dist(); if (zm.d0 > 0 && d > 0) setZ(zm.z0 * (d / zm.d0)); return; }
      if (zm.tz > 1.001) { zm.px -= dx; zm.py -= dy; clampPan(); }
    };
    const up = (e) => {
      const p = zm.ptr.get(e.pointerId); zm.ptr.delete(e.pointerId); if (!p) return;
      if (zm.ptr.size === 1) { zm.d0 = 0; }
      if (e.type === 'pointerup' && !zm.moved && zm.ptr.size === 0 && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 12 && e.timeStamp - p.t < 350) {   // 雙擊／雙撳：還原預設大小同位置
        if (e.timeStamp - zm.lastTap < 320 && Math.hypot(e.clientX - zm.lx, e.clientY - zm.ly) < 40) { reset(); zm.lastTap = 0; } else { zm.lastTap = e.timeStamp; zm.lx = e.clientX; zm.ly = e.clientY; }
      }
    };
    const wheel = (e) => { e.preventDefault(); setZ(zm.tz * Math.exp(-e.deltaY * 0.0015)); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false });
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel); };
  }, [focusSlot, size.width, size.height]);   // eslint-disable-line

  const startTween = (toPos, toTgt, dur, phase, arc = 0) => {   // dur 秒
    const c = controlsRef.current; if (!c) return;
    tw.current = { t: 0, dur, from: camera.position.clone(), fromT: c.target.clone(), toPos, toTgt, phase, arc };
    rig.current.phase = phase === 'focus' ? 'flyIn' : 'flyOut';
    c.enabled = false;
  };

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1), c = controlsRef.current; if (!c) return;
    // ---- 觸發 ----
    if (focusSlot !== last.current) {
      const prev = last.current; last.current = focusSlot;
      if (focusSlot != null) {
        // 立體靈位放大：鏡頭平滑推近到該格正面（約 0.8 秒）；格與格之間平移 0.7 秒；退出時回到原本位置
        const c0 = controlsRef.current;
        if (prev == null) ret.current = { pos: camera.position.clone(), tgt: c0.target.clone() };
        const P = PLACEMENTS[focusSlot % PER_FLOOR], s = Math.sin(P.rotY), co = Math.cos(P.rotY), dist = shrineDist(size.width / size.height, Math.tan((camera.fov * Math.PI) / 360));
        fz.current = { P, s, co };
        const lz = SHR.ZB + dist, tz = SHR.ZB + 0.25;
        const pos = new THREE.Vector3(P.x + s * lz, P.cy + 0.02, P.z + co * lz), tgt = new THREE.Vector3(P.x + s * tz, P.cy, P.z + co * tz);
        setLimits(FOCUS_LIMITS);   // 否則 OrbitControls 會按行路模式嘅最短距離（2.6）將鏡頭推返後
        startTween(pos, tgt, prev == null ? 0.8 : 0.7, 'focus', 0);
      } else if (prev != null) {
        const r = ret.current, a = avatarRef.current;
        if (r) startTween(r.pos, r.tgt, 0.9, 'walk', 0);
        else startTween(new THREE.Vector3(a.x + 0.6, (a.y || 0) + 3.1, a.z + 6.6), new THREE.Vector3(a.x, (a.y || 0) + 1.3, a.z), 1.0, 'walk', 0);
        ret.current = null;
      }
    }
    if (launching && !lastLaunch.current) { rig.current.phase = 'launch'; c.enabled = false; tw.current = null; }
    if (!launching && lastLaunch.current && rig.current.phase === 'launch') { rig.current.phase = 'walk'; c.enabled = true; setLimits(WALK_LIMITS); }
    lastLaunch.current = launching;

    // ---- 補間 ----
    const T = tw.current;
    if (T) {
      T.t = Math.min(1, T.t + dt / T.dur);
      const e = ease(T.t);
      camera.position.lerpVectors(T.from, T.toPos, e); camera.position.y += Math.sin(Math.PI * e) * T.arc;
      c.target.lerpVectors(T.fromT, T.toTgt, e);
      c.update();
      if (T.t >= 1) {
        tw.current = null; c.enabled = true;
        if (T.phase === 'focus') { rig.current.phase = 'focus'; c.enabled = false; }   // 靈位放大期間鏡頭固定（滑動只用嚟換格／退出）
        else { rig.current.phase = 'walk'; setLimits(WALK_LIMITS); }
      }
    }
    // ---- 火箭跟拍 ----
    if (rig.current.phase === 'launch' && rocketRef.current) {
      const r = rocketRef.current.position, h = Math.max(0, r.y);
      V.a.set(r.x + 12 + h * 0.08, h * 0.7 + 5, r.z + 13 + h * 0.1);
      camera.position.lerp(V.a, 1 - Math.exp(-dt * 2.5));
      V.b.set(r.x, r.y + 3.5, r.z); c.target.lerp(V.b, 1 - Math.exp(-dt * 4)); camera.lookAt(c.target);
    }
    // ---- 放大靈位：按頂部資訊區／底部操作列之外嘅剩低空間，自動縮放並置中 ----
    if (focusSlot != null && fz.current && (rig.current.phase === 'focus' || rig.current.phase === 'flyIn')) {
      const h = size.height, top = document.querySelector('.zv-top'), nav = document.querySelector('.zv-nav');
      let yt = 0, yb = h;
      if (top) yt = Math.max(0, top.getBoundingClientRect().bottom - 18);        // 18px＝漸變淡出位，唔當佔位
      if (nav) yb = Math.min(h, nav.getBoundingClientRect().top - 4);
      const A = Math.max(h * 0.4, yb - yt), k = Math.min(1, dt * 6);
      rs.current.hk += (h / A - rs.current.hk) * k; rs.current.sh += (yt + A / 2 - h / 2 - rs.current.sh) * k;
      const { P, s: sn, co: cs } = fz.current, dist = shrineDist(size.width / size.height, Math.tan((camera.fov * Math.PI) / 360), rs.current.hk), lz = SHR.ZB + dist;
      const px = P.x + sn * lz, pz = P.z + cs * lz;
      if (tw.current && tw.current.phase === 'focus') { tw.current.toPos.x = px; tw.current.toPos.z = pz; }
      else if (rig.current.phase === 'focus') { camera.position.x = px; camera.position.z = pz; }
    } else if (focusSlot == null) { rs.current.hk += (1 - rs.current.hk) * Math.min(1, dt * 6); rs.current.sh += (0 - rs.current.sh) * Math.min(1, dt * 6); }
    // ---- 詳情面板在右側：把畫面往左推一點，讓展示櫃留在可視區中間 ----
    const want = 0;
    vo.current += (want - vo.current) * Math.min(1, dt * 4);
    zm.z += (zm.tz - zm.z) * Math.min(1, dt * 12); if (Math.abs(zm.tz - zm.z) < 0.001) zm.z = zm.tz;
    if (focusSlot == null) { zm.z = zm.tz = 1; zm.px = zm.py = zm.spx = zm.spy = 0; }
    if (zm.glide > 0) { zm.glide -= dt; const g = Math.min(1, dt * 7); zm.spx += (zm.px - zm.spx) * g; zm.spy += (zm.py - zm.spy) * g; } else { zm.spx = zm.px; zm.spy = zm.py; }   // 自動對焦期間平滑移動；手動拖移即時
    const Z = zm.z, Wd = size.width, Hd = size.height;
    if (vo.current > 0.002 || Math.abs(rs.current.sh) > 0.5 || Z > 1.001) { camera.setViewOffset(Wd * Z, Hd * Z, vo.current * 0.17 * Wd + (Wd / 2) * (Z - 1) + zm.spx, -rs.current.sh + (Hd / 2) * (Z - 1) + zm.spy, Wd, Hd); }
    else if (camera.view?.enabled) camera.clearViewOffset();
  }, -1);
  return null;
}
