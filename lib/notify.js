// R67：管理員電郵通知（Resend）。收件人只讀環境變數 ADMIN_EMAIL；寄件人 MAIL_FROM（預設 support@petmemorialisland.com）。
// 所有通知都係「盡力而為」：失敗只寫 log，絕不 throw、絕不阻塞或影響付款／網站流程。
// 電郵內容只寫毛孩名同編號，唔包括客人電話、地址、電郵；詳細資料要登入 GM 後台先睇到。
import { after } from 'next/server';
import { admin } from './supabase';
import { mode } from './config';
import { store } from './demoStore';
import { sendMail } from './mail';
import { SITE } from './site';
import { giftById } from './gifts';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const pad4 = (slot) => String(Number(slot) + 1).padStart(4, '0');
export const hkd = (cents) => 'HK$' + (Number(cents) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
export const gmStatsUrl = (hash = '') => `${SITE}/gm/stats${hash}`;

/** 喺 response 之後背景執行（Vercel 會等佢完成）；唔支援就當普通 promise。任何錯誤吞咗。 */
export function bg(fn) {
  const run = async () => { try { await fn(); } catch (e) { console.error('[notify]', e?.message || e); } };
  try { after(run); } catch { run(); }
}
/** 寄畀管理員。冇設定 ADMIN_EMAIL／RESEND_API_KEY 就只寫 log。 */
export async function mailAdmin({ subject, lines = [], link, linkText = '打開 GM 後台' }) {
  try {
    const to = (process.env.ADMIN_EMAIL || '').trim();
    if (!to) { console.warn('[notify] 未設定 ADMIN_EMAIL，通知未寄出：', subject); return { ok: false, reason: 'no ADMIN_EMAIL' }; }
    const text = [...lines, link ? `${linkText}：${link}` : ''].filter(Boolean).join('\n');
    const html = `<div style="font-family:-apple-system,'PingFang HK',sans-serif;line-height:1.8;color:#3a2410;font-size:15px">${lines.map((l) => `<div>${esc(l)}</div>`).join('')}${link ? `<p><a href="${esc(link)}" style="color:#b8741a;font-weight:700">${esc(linkText)}</a></p>` : ''}<p style="color:#9a8a70;font-size:12px">此為系統通知，內容不含客人聯絡資料。</p></div>`;
    return await sendMail({ to, subject, html, text });
  } catch (e) { console.error('[notify] 寄出失敗', e?.message || e); return { ok: false, reason: String(e?.message || e) }; }
}
export async function petLabel(slot) {
  try {
    if (!Number.isInteger(slot)) return '';
    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    const name = m.demo ? store.pets.find((p) => p.slot === slot)?.name : (await admin().from('pets').select('name').eq('slot', slot).maybeSingle()).data?.name;
    return `${name || '毛孩'} #${pad4(slot)}`;
  } catch { return `#${pad4(slot)}`; }
}

/** 💰 新付款（禮物／今日掛念） */
export function notifyPayment({ slot, label, cents }) {
  bg(async () => { const p = await petLabel(slot); await mailAdmin({ subject: `💰 收到 ${hkd(cents)}・${label}・${p}`, lines: [`💰 新付款 ${hkd(cents)}`, `項目：${label}`, `毛孩：${p}`], link: gmStatsUrl(), linkText: '睇數據頁' }); });
}
/** 🎨 新實體訂單（水彩畫像） */
export function notifyOrder({ order_no, amount, slot }) {
  bg(async () => { const p = slot != null ? await petLabel(slot) : ''; await mailAdmin({ subject: `🎨 新水彩畫訂單 HK$${amount}`, lines: [`🎨 新水彩畫訂單 HK$${amount}`, `訂單編號：${order_no}`, p ? `毛孩：${p}` : '', '收件資料唔會寫喺電郵，請登入 GM 後台查看。'].filter(Boolean), link: gmStatsUrl('#orders'), linkText: '打開 GM 後台訂單' }); });
}
/** ⚠️ 留言被檢舉達 3 次、已自動隱藏 */
export function notifyReportHidden({ type = '留言', id, slot }) {
  bg(async () => { const p = slot != null ? await petLabel(slot) : ''; await mailAdmin({ subject: `⚠️ ${type}被檢舉 ${3} 次，已自動隱藏${p ? '・' + p : ''}`, lines: [`⚠️ ${type}（編號 ${id}）已被 3 人檢舉，系統已暫時隱藏。`, p ? `毛孩：${p}` : '', '請登入 GM 後台「檢舉／訊息」決定恢復或刪除。'].filter(Boolean), link: `${SITE}/hall`, linkText: '打開大廳（GM 登入後見「檢舉／訊息」）' }); });
}
export { giftById };
