'use client';
// 廟宇／教堂 LOD（R47）：
//   level 0 近（< 10 米）：完整細節、燭光同粒子動畫
//   level 1 中（10–30 米）：外形完整，關掉內部細小物件、燭光、粒子
//   level 2 遠（> 30 米）：只剩簡化外形（牆身＋屋頂＋台基）
// 距離由建築邊界起計（入面 = 0）；切換有 ±1.5 米遲滯同約 0.5 秒淡入淡出，唔會突然轉。
// level 只存喺 ref，每幀更新，唔觸發 React 重繪，所以行過去冇卡頓。
import { createContext, useContext, useRef } from 'react';
import { useFrame } from '@react-three/fiber';

export const LOD_NEAR = 10, LOD_FAR = 30, LOD_HYST = 1.5, LOD_FADE_SEC = 0.5;
const LodCtx = createContext(null);
const ActCtx = createContext({ current: true });
/** 動畫元件用：喺 useFrame 內 `if (!act.current) return;`（遠處暫停）。冇 LOD 包住時永遠係 true。 */
export const useDetailActive = () => useContext(ActCtx);

const distTo = (B, a) => Math.hypot(Math.max(B.x0 - a.x, 0, a.x - B.x1), Math.max(B.z0 - a.z, 0, a.z - B.z1));
const levelFor = (d, cur) => {
  if (cur == null) return d < LOD_NEAR ? 0 : d < LOD_FAR ? 1 : 2;
  if (cur === 0) return d < LOD_NEAR + LOD_HYST ? 0 : d < LOD_FAR ? 1 : 2;
  if (cur === 1) return d < LOD_NEAR - LOD_HYST ? 0 : d > LOD_FAR + LOD_HYST ? 2 : 1;
  return d < LOD_NEAR - LOD_HYST ? 0 : d < LOD_FAR - LOD_HYST ? 1 : 2;
};

export function LodBuilding({ B, avatarRef, children }) {
  const level = useRef(null);
  if (level.current === null) level.current = levelFor(distTo(B, avatarRef.current || { x: 0, z: 0 }), null);
  useFrame(() => { const a = avatarRef.current; if (a) level.current = levelFor(distTo(B, a), level.current); });
  return <LodCtx.Provider value={level}><group userData={{ lodBuilding: true }}>{children}</group></LodCtx.Provider>;
}

function collect(g) {
  const out = [];
  g.traverse((o) => {
    const m = o.material; if (!m) return;
    (Array.isArray(m) ? m : [m]).forEach((x) => {
      if (x.userData.noFade || out.includes(x)) return;
      if (x.userData.o0 === undefined) { x.userData.o0 = x.opacity; x.userData.t0 = x.transparent; }
      out.push(x);
    });
  });
  return out;
}
function applyFade(mats, f) {
  for (const m of mats) {
    if (m.uniforms && m.uniforms.uFade) { m.uniforms.uFade.value = f; continue; }
    if (m.isShaderMaterial) continue;
    if (f >= 1) { m.opacity = m.userData.o0; m.transparent = m.userData.t0; } else { m.transparent = true; m.opacity = m.userData.o0 * f; }
  }
}
const step = (st, target, dt) => {
  if (st.f === target) return false;
  const d = dt / LOD_FADE_SEC;
  st.f = target > st.f ? Math.min(target, st.f + d) : Math.max(target, st.f - d);
  return true;
};

/** 只喺 level <= max 時顯示（其餘淡出後隱藏並暫停入面嘅動畫） */
export function Detail({ max = 0, children }) {
  const lod = useContext(LodCtx), g = useRef(), st = useRef(null);
  if (st.current === null) { const on = !lod || lod.current <= max; st.current = { f: on ? 1 : 0, mats: null, act: { current: on } }; }
  useFrame((_, dt) => {
    const s = st.current, gr = g.current; if (!gr || !lod) return;
    const target = lod.current <= max ? 1 : 0;
    if (!step(s, target, Math.min(dt, 0.1))) return;
    if (!s.mats) s.mats = collect(gr);
    applyFade(s.mats, s.f);
    gr.visible = s.f > 0.004;
    s.act.current = gr.visible && target === 1;   // 一開始淡出就暫停動畫
  });
  return <group ref={g} visible={st.current.f > 0} userData={{ lodDetail: st.current }}><ActCtx.Provider value={st.current.act}>{children}</ActCtx.Provider></group>;
}

/** 畀建築本身嘅 useFrame 用（例如光柱透明度）：回傳 { current: 0..1 } 嘅淡入淡出因子 */
export function useLodFactor(max = 0) {
  const lod = useContext(LodCtx), st = useRef(null);
  if (st.current === null) st.current = { f: !lod || lod.current <= max ? 1 : 0 };
  useFrame((_, dt) => { if (lod) step(st.current, lod.current <= max ? 1 : 0, Math.min(dt, 0.1)); });
  return st.current;
}
