'use client';
// 毛孩未有相片時嘅預設圖（新款：一隻藍色貓掌、淺藍漸變底，同靈位一樣）。2D 介面用呢個元件；3D 貼圖直接用 lib/paw.js 嘅 drawPaw。
import { useEffect, useState } from 'react';
import { drawPaw } from '../../lib/paw';

let cache = '';
export function pawUrl() {
  if (cache || typeof document === 'undefined') return cache;
  const c = document.createElement('canvas'); c.width = 200; c.height = 250; drawPaw(c.getContext('2d'), 200, 250);
  return (cache = c.toDataURL('image/png'));
}
export default function PawImg({ className = 'paw-img', alt = '' }) {
  const [u, setU] = useState(cache);
  useEffect(() => { if (!u) setU(pawUrl()); }, [u]);
  return u ? <img className={className} src={u} alt={alt} draggable={false} /> : <span className={className} />;
}
