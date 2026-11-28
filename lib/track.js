'use client';
// R67：前端事件記錄。匿名訪客碼沿用現有 pm_uid（瀏覽器隨機產生）。失敗一律忽略。
import { uidLocal } from './invite';

const SRC_KEY = 'pm_src', SEEN_KEY = 'pm_seen';
const hostSrc = (h) => {
  h = String(h || '').toLowerCase();
  if (/(^|\.)threads\.(net|com)$/.test(h)) return 'threads';
  if (/(^|\.)instagram\.com$/.test(h)) return 'instagram';
  if (/(^|\.)(facebook|fb)\.com$|(^|\.)fb\.me$|(^|\.)messenger\.com$/.test(h)) return 'facebook';
  if (/(^|\.)whatsapp\.com$|(^|\.)wa\.me$/.test(h)) return 'whatsapp';
  return 'other';
};
/** 判斷今次進入嘅來源（每個分頁 session 只計一次，之後沿用）：邀請連結 ?r= 優先，然後 utm_source / ?src=，再睇 referrer，最後睇 in-app 瀏覽器 UA */
export function detectSource() {
  try {
    const hit = sessionStorage.getItem(SRC_KEY); if (hit) return hit;
    const q = new URLSearchParams(location.search);
    let s = '';
    if (q.get('r')) s = 'invite';
    const u = String(q.get('utm_source') || q.get('src') || '').toLowerCase();
    if (!s && u) s = /thread/.test(u) ? 'threads' : /insta|^ig$/.test(u) ? 'instagram' : /face|^fb$/.test(u) ? 'facebook' : /whats|^wa$/.test(u) ? 'whatsapp' : 'other';
    if (!s && document.referrer) { try { const h = new URL(document.referrer).hostname; if (h && h !== location.hostname) s = hostSrc(h); } catch {} }
    if (!s) { const ua = navigator.userAgent || ''; s = /Instagram/i.test(ua) ? 'instagram' : /FBAN|FBAV|FB_IAB/i.test(ua) ? 'facebook' : 'direct'; }
    sessionStorage.setItem(SRC_KEY, s); return s;
  } catch { return 'direct'; }
}
/** 記錄事件（fire-and-forget）。track('share_click', { slot, meta:{platform:'whatsapp'} }) */
export function track(name, { slot = null, meta = null } = {}) {
  try {
    const body = JSON.stringify({ name, slot, vid: uidLocal(), source: detectSource(), meta });
    if (navigator.sendBeacon) { if (navigator.sendBeacon('/api/track', new Blob([body], { type: 'application/json' }))) return; }
    fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } catch {}
}
/** 入島：每個分頁 session 一次。邀請／分享連結入島嘅「新訪客」另記 share_visit。 */
export function trackEnter() {
  try {
    if (sessionStorage.getItem('pm_entered')) return; sessionStorage.setItem('pm_entered', '1');
    const first = !localStorage.getItem(SEEN_KEY); try { localStorage.setItem(SEEN_KEY, '1'); } catch {}
    const q = new URLSearchParams(location.search), viaShare = !!(q.get('r') || q.get('id') || sessionStorage.getItem('pm_via_share'));   // 分享連結：/0006（轉成 ?id=）或帶 ?r= 邀請碼
    const src = detectSource();
    track('enter_island', { meta: { first } });
    if (first && viaShare) track('share_visit', { meta: { platform: src } });
  } catch {}
}
