'use client';
import { useLayoutEffect, useRef } from 'react';

// 自動縮字：由 max 開始，寬度（單行）或行數（多行）放唔落就每次縮 0.5px，直至 min。
export default function Fit({ max, min = 10, lines = 1, className = '', children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const run = () => {
      let s = max; el.style.fontSize = s + 'px';
      const ok = () => (lines === 1 ? el.scrollWidth <= el.clientWidth + 1 : el.scrollHeight <= Math.ceil(lines * s * 1.5) + 2);
      while (!ok() && s > min) { s -= 0.5; el.style.fontSize = s + 'px'; }
    };
    run();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(run) : null;
    if (ro && el.parentElement) ro.observe(el.parentElement);
    return () => ro?.disconnect();
  });   // 每次渲染都量度（成本好低），內容或畫面闊度變咗就自動重新縮放
  return <div ref={ref} className={className + (lines === 1 ? ' fit1' : '')}>{children}</div>;
}
