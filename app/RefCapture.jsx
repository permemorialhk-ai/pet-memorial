'use client';
// 任何帶 ?r=邀請碼 嘅連結：記低邀請碼（保存 30 日），之後新增毛孩就計入邀請。
import { useEffect } from 'react';
import { setInvCode } from '../lib/invite';
export default function RefCapture() {
  useEffect(() => { try { const r = new URLSearchParams(location.search).get('r'); if (r) setInvCode(r); } catch {} }, []);
  return null;
}
