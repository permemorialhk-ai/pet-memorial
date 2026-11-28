// 邀請送背景（第三十九輪）：前後端共用常數／文案。
import { SITE } from './site';
// 邀請送背景同限時免費試用共用結束時間（lib/launch.js：PROMO_END，預設 2026-12-31 23:59:59 HKT）；之後連結仍可用，唔再送背景。
// 注意：喺伺服器先準確（讀環境變數）；客戶端要用 /api/state 或 /api/invite 回傳嘅 active。
import { launchEndMs, launchActive } from './launch';
export const INVITE_END = launchEndMs();
export const inviteActive = (now = Date.now()) => launchActive(now);
export const inviteLink = (code) => `${SITE}/i/${code}`;
export const inviteText = (petName, link) => `我喺毛孩紀念島為 ${petName || '牠'} 留咗一個位 🐾 如果你都有掛住嘅毛孩，可以嚟幫牠都留個位，用我條連結仲會送你一個背景。${link}`;
export const uidLocal = () => { try { let u = localStorage.getItem('pm_uid'); if (!u) { u = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('pm_uid', u); } return u; } catch { return 'anon' + Math.random().toString(36).slice(2); } };
// 邀請碼只存喺呢部裝置（localStorage pm_inv：{c, t}），保存 30 日；舊版純文字碼照讀
export const INV_KEEP_MS = 30 * 864e5;
export const cleanInv = (c) => { const s = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return s.length === 6 || s.length === 10 ? s : ''; };
export const setInvCode = (c) => { const s = cleanInv(c); if (!s) return; try { localStorage.setItem('pm_inv', JSON.stringify({ c: s, t: Date.now() })); } catch {} };
export const getInvCode = () => { try { const raw = localStorage.getItem('pm_inv'); if (!raw) return ''; let o; try { o = JSON.parse(raw); } catch { o = null; } if (!o || typeof o !== 'object') return cleanInv(raw); if (Date.now() - (o.t || 0) > INV_KEEP_MS) { localStorage.removeItem('pm_inv'); return ''; } return cleanInv(o.c); } catch { return ''; } };
export const clearInvCode = () => { try { localStorage.removeItem('pm_inv'); } catch {} };
/** 主人分享時，連結自動加上自己嘅邀請碼 */
export const withRef = (url, code) => (code ? url + (url.includes('?') ? '&' : '?') + 'r=' + code : url);
