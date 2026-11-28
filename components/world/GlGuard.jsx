'use client';
// R64：WebGL 畫面穩定性（iOS Safari）：
//  · ResizeSync：用 ResizeObserver／visualViewport／orientationchange 監察 3D 容器，變化時即時更新 renderer size、pixelRatio（最多 1.5）、camera aspect。
//  · FirstFrame：畫完第一格先通知（俾載入骨架移除）。
//  · glRecover：為 Canvas 掛 webglcontextlost／restored，失去時自動重建（由呼叫方遞增 key）。
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

export function ResizeSync({ maxDpr = 1.5 }) {
  const gl = useThree((s) => s.gl), camera = useThree((s) => s.camera), get = useThree((s) => s.get), setSize = useThree((s) => s.setSize), setDpr = useThree((s) => s.setDpr);
  useEffect(() => {
    const el = gl.domElement, host = el.parentElement; if (!host) return undefined;
    let raf = 0, t2 = 0;
    const sync = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = host.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height);
        if (w < 2 || h < 2) return;                                  // 容器暫時隱藏／未排版：唔好設成 0
        const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, maxDpr)), s = get().size;
        if (get().viewport.dpr !== dpr) setDpr(dpr);
        if (s.width !== w || s.height !== h || s.top !== r.top || s.left !== r.left) setSize(w, h, r.top, r.left);
        if (camera.isPerspectiveCamera && Math.abs(camera.aspect - w / h) > 1e-3 && !camera.view?.enabled) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
      });
    };
    const later = () => { sync(); clearTimeout(t2); t2 = setTimeout(sync, 350); };   // iOS 網址列動畫完先穩定：延遲再量一次
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(later) : null; ro && ro.observe(host);
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    vv && vv.addEventListener('resize', later); window.addEventListener('resize', later); window.addEventListener('orientationchange', later); document.addEventListener('visibilitychange', later);
    sync();
    return () => { cancelAnimationFrame(raf); clearTimeout(t2); ro && ro.disconnect(); vv && vv.removeEventListener('resize', later); window.removeEventListener('resize', later); window.removeEventListener('orientationchange', later); document.removeEventListener('visibilitychange', later); };
  }, [gl, camera, get, setSize, setDpr, maxDpr]);
  return null;
}

export function FirstFrame({ onReady }) {
  const n = useRef(0);
  useFrame(() => { if (n.current < 3 && ++n.current === 3) onReady && onReady(); });
  return null;
}

/** onCreated 用：失去 context 就 preventDefault（容許還原），逾時未還原就叫 rebuild() */
export function glRecover(rebuild, wait = 1200) {
  return ({ gl }) => {
    const el = gl.domElement; let tm = 0;
    el.addEventListener('webglcontextlost', (e) => { e.preventDefault(); clearTimeout(tm); tm = setTimeout(rebuild, wait); }, false);
    el.addEventListener('webglcontextrestored', () => { clearTimeout(tm); rebuild(); }, false);
  };
}
