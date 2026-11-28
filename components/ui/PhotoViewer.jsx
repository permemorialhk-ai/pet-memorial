'use client';
import { useEffect, useRef, useState } from 'react';

// 全螢幕睇靈位相片：左右掃（或箭嘴／方向鍵）切換；有買回憶相簿就喺入面見到相簿入口。
export default function PhotoViewer({ urls, start = 0, name, onAlbum, onClose }) {
  const [i, setI] = useState(Math.min(start, urls.length - 1));
  const x0 = useRef(null), n = urls.length;
  const go = (d) => setI((v) => (v + d + n) % n);
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose(); else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  const down = (e) => { x0.current = e.clientX; };
  const up = (e) => { if (x0.current == null) return; const dx = e.clientX - x0.current; x0.current = null; if (n > 1 && Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); };
  return (
    <div className="pv-viewer" role="dialog" aria-label="相片" onPointerDown={down} onPointerUp={up} onPointerCancel={() => (x0.current = null)}>
      <button className="pv-x" onClick={onClose} aria-label="關閉">×</button>
      <img key={i} src={urls[i]} alt={name || ''} draggable={false} />
      {n > 1 && <button className="pv-arrow l" onClick={() => go(-1)} aria-label="上一張">‹</button>}
      {n > 1 && <button className="pv-arrow r" onClick={() => go(1)} aria-label="下一張">›</button>}
      <div className="pv-foot">
        {n > 1 && <div className="pv-dots">{urls.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>}
        {onAlbum && <button className="pv-album" onClick={onAlbum}>📷 回憶相簿</button>}
      </div>
    </div>
  );
}
