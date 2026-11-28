'use client';
import * as THREE from 'three';
import { useMemo, useRef } from 'react';
import { CHAPEL, TEMPLE, FLOOR_GAP } from './layout';
import { useFrame, useThree } from '@react-three/fiber';
import { computeEnv, hkNow } from '../../lib/hkEnv';

const lerpV = (a, b, k) => (typeof a === 'number' ? a + (b - a) * k : a.map((v, i) => v + (b[i] - v) * k));

/** 每一幀算出（並平滑）環境參數，寫進 envRef.current，其他元件讀取 */
export function EnvDriver({ envRef, hourOverride, weather, onClock }) {
  const gl = useThree((s) => s.gl);
  const last = useRef(0);
  useFrame((_, dt) => {
    const now = hkNow();
    const hour = hourOverride != null ? hourOverride : now.hour;
    const target = computeEnv({ hour, doy: now.doy }, weather);
    const cur = envRef.current;
    if (!cur) envRef.current = target;
    else {
      const k = 1 - Math.exp(-Math.min(dt, 0.5) * 2.2);          // 切換時間／天氣時柔和過渡
      for (const key of Object.keys(target)) cur[key] = lerpV(cur[key], target[key], k);
    }
    gl.toneMappingExposure = envRef.current.exposure;
    const t = performance.now();
    if (onClock && t - last.current > 1000) { last.current = t; onClock(hourOverride != null ? String(Math.floor(hour)).padStart(2, '0') + ':' + String(Math.floor((hour % 1) * 60)).padStart(2, '0') : now.label, envRef.current); }
  });
  return null;
}

/** 全場景光源：半球光＋太陽＋「3 盞」真點光源。
 *  3 盞點光源會跟住鏡頭，自動揀最近嘅光位（大廳吊燈／窗光／教堂祭壇／廟宇供桌／燭堆）；
 *  其餘燭光、燈籠全部用發光貼圖（GlowPoints）扮，唔再每支一盞真光，大幅減低 GPU 負擔。 */
const HALL_LAMPS = [8, -2, -12, -22, -32, -42].map((z) => ({ k: 'in', x: 0, y: 7.2, z }));
export function Lights({ envRef, quality, spots = [], floor = 0 }) {
  const hemi = useRef(), sun = useRef(), pl = useRef([]);
  const col = useRef(new THREE.Color());
  const N = quality === 'low' ? 2 : 3;
  const all = useMemo(() => [
    ...HALL_LAMPS, { k: 'win', x: 0, y: 4.5, z: -45 }, { k: 'win', x: 5.5, y: 4.5, z: 6 },
    { k: 'chapel', x: CHAPEL.x0 + 4, y: 4.5, z: (CHAPEL.z0 + CHAPEL.z1) / 2 }, { k: 'temple', x: TEMPLE.x1 - 4, y: 3.6, z: (TEMPLE.z0 + TEMPLE.z1) / 2 },
    ...spots.map((s) => ({ k: 'candle', ...s })),
  ], [spots]);
  const cur = useRef([]);
  useFrame(({ camera }, dt) => {
    const e = envRef.current; if (!e) return;
    hemi.current.color.setRGB(...e.hemiSky);
    hemi.current.groundColor.setRGB(0.34, 0.26, 0.2);
    hemi.current.intensity = Math.max(e.hemiIntensity, 0.55) * 0.9;
    const night = e.wNight > 0.5;
    const dir = night ? e.moonDir : e.sunDir;
    sun.current.position.set(dir[0] * 80, Math.max(5, dir[1] * 80), dir[2] * 80);
    sun.current.color.setRGB(...(night ? [0.45, 0.55, 0.9] : e.sunColor));
    sun.current.intensity = night ? 0.2 * e.wNight : Math.min(0.75, e.sunIntensity * 0.4);
    col.current.setRGB(e.mid[0] * 0.5 + 0.5, e.mid[1] * 0.5 + 0.5, e.mid[2] * 0.5 + 0.5);
    // 揀最近 N 個光位（每 6 幀排序一次已足夠）
    if (!cur.current.length || (Math.random() < 0.18)) {
      const cx = camera.position.x, cz = camera.position.z, cy = camera.position.y;
      const dd = (p) => (p.x - cx) ** 2 + (p.z - cz) ** 2 + ((p.k === 'chapel' || p.k === 'temple') ? (p.y - floor * FLOOR_GAP - cy) ** 2 * 0.2 : 0);
      cur.current = all.slice().sort((a, b) => dd(a) - dd(b)).slice(0, N);
    }
    const k = 1 - Math.exp(-dt * 5);
    pl.current.forEach((l, i) => {
      const p = cur.current[i]; if (!l || !p) return;
      let I = 7, D = 6.5, C = '#ffb25e';
      if (p.k === 'in') { I = 76 * Math.max(e.indoor, 0.35); D = 24; C = '#ffc98a'; }
      else if (p.k === 'win') { I = e.windowLight * 34; D = 24; }
      else if (p.k === 'chapel') { I = 58; D = 26; C = '#ffcf92'; } else if (p.k === 'temple') { I = 55; D = 24; C = '#ffbf80'; }
      const yy = p.k === 'chapel' || p.k === 'temple' ? p.y - floor * FLOOR_GAP : p.y;
      l.position.set(l.position.x + (p.x - l.position.x) * k, l.position.y + (yy - l.position.y) * k, l.position.z + (p.z - l.position.z) * k);
      if (p.k === 'win') l.color.copy(col.current); else l.color.set(C);
      l.distance = D; l.intensity += (I - l.intensity) * k;
    });
  });
  return (
    <>
      <hemisphereLight ref={hemi} />
      <directionalLight ref={sun} />
      {Array.from({ length: N }, (_, i) => <pointLight key={i} ref={(l) => (pl.current[i] = l)} intensity={0} decay={1.8} />)}
    </>
  );
}
