'use client';
import { useEffect } from 'react';
import { detectSource } from '../../lib/track';
// R67：先喺原本入口頁判斷來源（referrer／?r=）記低，再轉入館內（轉頁後 referrer 會變成本站，所以要先記）
export default function Go({ to }) { useEffect(() => { detectSource(); try { if (new URLSearchParams(location.search).get('r')) sessionStorage.setItem('pm_via_share', '1'); } catch {} location.replace(to); }, [to]); return null; }
