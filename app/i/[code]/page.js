'use client';
// petmemorialisland.com/i/邀請碼：記低邀請碼（只存喺呢部裝置），然後帶去大廳。
import { useEffect } from 'react';
import { useParams } from 'next/navigation';
import { setInvCode } from '../../../lib/invite';
import { detectSource } from '../../../lib/track';
export default function InviteLanding() {
  const { code } = useParams();
  useEffect(() => {
    setInvCode(code);
    try { detectSource(); sessionStorage.setItem('pm_src', 'invite'); sessionStorage.setItem('pm_via_share', '1'); } catch {}   // R67：邀請連結入島
    location.replace('/hall');
  }, [code]);
  return (<div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#150d07', color: '#ffe6bd', fontFamily: 'sans-serif', textAlign: 'center' }}>
    <div><h1>🐾 歡迎來到毛孩紀念島</h1><p>朋友邀請你為掛住嘅毛孩留一個位，正在帶你入島…</p><a style={{ color: '#ffcf6a' }} href="/hall">未有自動跳轉？撳呢度</a></div>
  </div>);
}
