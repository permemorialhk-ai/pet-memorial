'use client';
// R65：彈窗層級 ↔ 瀏覽器 history。每打開一層（靈位、禮物、佈置、預覽、付款…）就 pushState 一格，
// 瀏覽器上一頁／手機左掃返回／介面「返回」只會退一層；全部退晒先離開靈位，再撳一次先返大廳。
import { useEffect, useRef } from 'react';

const stack = [];            // [{ id, name, close }]，由底到頂
let ignore = 0, pending = 0, timer = null, inited = false;
const hashOf = () => '#' + stack.map((l) => l.name).filter(Boolean).join('/');
const urlOf = () => location.pathname + location.search + (stack.length ? hashOf() : '');

function init() {
  if (inited || typeof window === 'undefined') return; inited = true;
  try { history.replaceState({ pmLayer: 0 }, '', location.pathname + location.search); } catch {}   // 重新整理後清走舊嘅層級狀態
  addEventListener('popstate', () => {
    if (ignore > 0) { ignore--; return; }
    const depth = (history.state && history.state.pmLayer) || 0;
    if (depth > stack.length) { ignore++; try { history.go(stack.length - depth); } catch {} return; }   // 按咗「前進」：唔重開彈窗，退返現有層級
    while (stack.length > depth) { const l = stack.pop(); try { l.close(); } catch {} }
    try { history.replaceState(history.state, '', urlOf()); } catch {}
  });
}
export function openLayer(id, name, close) {
  init(); if (stack.some((l) => l.id === id)) return;
  stack.push({ id, name, close });
  try { history.pushState({ pmLayer: stack.length }, '', urlOf()); } catch {}
}
export function renameLayer(id, name) {
  const l = stack.find((x) => x.id === id); if (!l || l.name === name) return; l.name = name;
  try { history.replaceState(history.state, '', urlOf()); } catch {}
}
export function closeLayer(id) {
  const i = stack.findIndex((l) => l.id === id); if (i < 0) return;
  pending += stack.length - i; stack.splice(i);          // 呢層同上面所有層一齊退（程式關閉，唔再觸發 close）
  clearTimeout(timer);
  timer = setTimeout(() => {                              // 同一格內多層一齊關：只退一次，避免多次 go(-1) 互相打架
    const n = pending; pending = 0; if (!n) return;
    const cur = (history.state && history.state.pmLayer) || 0;
    const back = Math.min(n, cur); if (back <= 0) return;
    ignore++; try { history.go(-back); } catch { ignore--; }
  }, 0);
}
export const layerDepth = () => stack.length;
/** 介面「返回」：有彈窗先退彈窗，冇就用 fallback（例如離開靈位） */
export function goBack(fallback) {
  if (stack.length) { try { history.back(); return; } catch {} }
  fallback?.();
}
/** active 變 true 就開一層；變 false／卸載就關閉。name 變咗（例如換格）只改網址。 */
export function useLayer(active, onClose, name) {
  const id = useRef(null); if (!id.current) id.current = {};
  const cb = useRef(onClose); cb.current = onClose;
  const nm = useRef(name); nm.current = name;
  useEffect(() => {
    if (!active) return;
    openLayer(id.current, nm.current, () => cb.current && cb.current());
    return () => closeLayer(id.current);
  }, [active]);   // eslint-disable-line
  useEffect(() => { if (active) renameLayer(id.current, name); }, [name, active]);   // eslint-disable-line
}
