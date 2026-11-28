'use client';
// 限時免費試用（R63，沿用 R42 架構）：客戶端只顯示伺服器判斷嘅結果（/api/state 嘅 launch：{ on, endsAt, left, ended, remind }）。
// 倒數用「伺服器回傳 left － 本機經過時間」，唔讀訪客手機嘅日期；真正收費／免費由 /api/checkout 用伺服器時鐘決定。
import { useSyncExternalStore } from 'react';
import { FREE_LAUNCH_TABS } from '../../lib/launch';
import { money } from '../../lib/gifts';

let st = { on: false, endsAt: 0, left: 0, at: 0, ended: false, remind: false };
const subs = new Set();
export function setLaunch(l) {
  if (!l || typeof l !== 'object') return;
  const n = { on: !!l.on, endsAt: Number(l.endsAt) || 0, left: Number(l.left) || 0, at: performance.now(), ended: !!l.ended, remind: !!l.remind };
  if (st.on === n.on && st.ended === n.ended && st.remind === n.remind && st.endsAt === n.endsAt && Math.abs(st.left - n.left) < 60000 && n.at - st.at < 60000) return;   // 冇實質改變就唔重繪
  st = n; subs.forEach((f) => f());
}
const sub = (f) => { subs.add(f); return () => subs.delete(f); };
const snap = () => st, snap0 = () => st;

const dayMs = 864e5;
export function useLaunch() {
  const s = useSyncExternalStore(sub, snap, snap0);
  const left = s.left - (performance.now() - s.at), on = s.on && left > 0;
  const days = Math.max(1, Math.ceil(left / dayMs));
  const end = s.endsAt ? new Date(s.endsAt).toLocaleDateString('zh-HK', { timeZone: 'Asia/Hong_Kong', month: 'long', day: 'numeric' }) : '';
  const text = `背景同佈置免費試用至 ${end}`;
  return { on, days, end, last: false, text, ended: s.ended, remind: on && s.remind };
}
export const covers = (g) => !!g && !g.hidden && FREE_LAUNCH_TABS.includes(g.tab);

/** 主畫面頂部細橫額（日期天氣行下面）；撳落打開禮物彈窗 */
export function LaunchBanner({ onClick }) {
  const l = useLaunch();
  if (!l.on) return null;
  return <button className={'launch-bar' + (l.last ? ' last' : '')} onClick={onClick}>🕯 {l.text}</button>;
}
/** 禮物彈窗／佈置頂部同一句 */
export function LaunchNote() {
  const l = useLaunch();
  if (!l.on) return null;
  return <p className={'launch-note' + (l.last ? ' last' : '')}>🕯 {l.text}</p>;
}
/** 價錢：試用期內且喺範圍內 → 原價劃線＋「免費試用至 12月31日」 */
export function Price({ g, price }) {
  const l = useLaunch(), p = price ?? g?.price;
  if (l.on && covers(g)) return <><s className="was">{money(p)}</s> <b className="lf">免費試用至 {l.end}</b></>;
  return <>{money(p)}</>;
}
/** 購買掣文字 */
export function useBuyLabel() {
  const l = useLaunch();
  return (g, gm) => (gm ? '送出' : l.on && covers(g) ? '免費試用' : '前往付款 ' + money(g.price));
}
export const useFreeFor = () => { const l = useLaunch(); return (g) => l.on && covers(g); };

/** 第一次入島（每部裝置一次）嘅柔和提示框 */
export function PromoWelcome({ onAdd, onClose }) {
  const l = useLaunch();
  const close = (add) => { try { localStorage.setItem('pm_promo_seen', '1'); } catch {} onClose(); if (add) onAdd?.(); };
  return (
    <div className="ov wl-ov">
      <div className="card wl-card promo-wl">
        <h2>歡迎嚟到毛孩紀念島 🐾</h2>
        <p>紀念位一直都係免費。另外，由今日起至 {l.end || '12月31日'}，島上嘅背景、佈置同心意都可以免費試用，等你慢慢為牠揀一個最舒服嘅樣子。試用期完結後，試用嘅項目會收回；想長久保留，可以喺「佈置」入面保留。</p>
        <button className="nb wl-go" onClick={() => close(true)}>為牠留一個位</button>
        <button className="promo-skip" onClick={() => close(false)}>先四圍行下</button>
      </div>
    </div>
  );
}
