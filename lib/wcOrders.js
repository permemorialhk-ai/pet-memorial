// R53：手繪水彩訂單（orders 表）。示範模式用記憶體。
import { randomBytes } from 'node:crypto';
import { admin } from './supabase';
import { mode } from './config';
import { store } from './demoStore';
import { sendMail } from './mail';
import { logEventBg } from './events';
import { notifyOrder } from './notify';
import { WC_SIZES, WC_STYLES, wcHkd, WC_STATUS } from './watercolor';

const demo = () => mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']).demo;
export const orderNo = () => 'WC' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + randomBytes(2).toString('hex').toUpperCase();
const toRow = (o, extra) => ({
  order_no: o.order_no, product: 'watercolor', slot: o.slot, size: o.size, style: o.style, extra_pets: o.extra, pets: o.pets, note: o.note || null,
  recipient_name: o.ship.name, phone: o.ship.phone, address: o.ship.address, email: o.ship.email, amount: o.amount, ...extra,
});
const fromRow = (r) => ({ id: r.id, order_no: r.order_no, slot: r.slot, size: r.size, style: r.style, extra: r.extra_pets, pets: r.pets, note: r.note, name: r.recipient_name, phone: r.phone, address: r.address, email: r.email, amount: r.amount, status: r.status, gm_test: r.gm_test, at: r.created_at, paid_at: r.paid_at });

export async function insertWcOrder(o, extra) {
  if (demo()) { const row = { id: store.nextId++, ...toRow(o, extra), created_at: new Date().toISOString() }; (store.wcOrders ||= []).push(row); return row; }
  const { data, error } = await admin().from('orders').insert(toRow(o, extra)).select().single();
  if (error) throw Object.assign(new Error(error.message + '（請確認已執行 orders 表 SQL）'), { code: error.code });
  return data;
}
/** 付款成功：unpaid → paid（只有真正轉換嗰次先寄電郵，所以 webhook 同前端 confirm 同時叫都唔會重複寄） */
export async function markWcPaid(pi) {
  const no = pi.metadata?.order_no; if (!no) return { ok: false, reason: 'no order_no' };
  let row = null;
  if (demo()) { row = (store.wcOrders || []).find((x) => x.order_no === no && x.status === 'unpaid'); if (row) { if (row.amount * 100 !== pi.amount) return { ok: false, reason: 'amount mismatch' }; row.status = 'paid'; row.paid_at = new Date().toISOString(); } }
  else {
    const q = await admin().from('orders').select('amount,status').eq('order_no', no).maybeSingle();
    if (q.error) throw q.error;
    if (!q.data) return { ok: false, reason: 'order not found' };
    if (q.data.amount * 100 !== pi.amount) return { ok: false, reason: 'amount mismatch' };
    const u = await admin().from('orders').update({ status: 'paid', paid_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('order_no', no).eq('status', 'unpaid').select().maybeSingle();
    if (u.error) throw u.error; row = u.data;
  }
  if (!row) return { ok: true, duplicate: true };
  await mailConfirm(row).catch((e) => console.error('[wc] 確認電郵', e?.message || e));
  if (!row.gm_test) { logEventBg({ name: 'payment_success', slot: row.slot ?? null, meta: { gift: 'watercolor', amount: row.amount } }); notifyOrder({ order_no: row.order_no, amount: row.amount, slot: row.slot ?? null }); }   // R67：🎨 新訂單通知（只喺 unpaid→paid 嗰一次）
  return { ok: true };
}
export async function mailConfirm(r) {
  const sz = WC_SIZES.find((x) => x.id === r.size)?.name || r.size, st = WC_STYLES.find((x) => x.id === r.style)?.name || r.style;
  const lines = [`訂單編號：${r.order_no}`, `產品：手繪水彩畫像`, `尺寸：${sz}`, `畫法：${st}`, `額外毛孩：${r.extra_pets} 隻`, `金額：${wcHkd(r.amount)}（已包順豐送貨）`, `收件人：${r.recipient_name}　${r.phone}`, `地址：${r.address}`];
  const text = `${r.recipient_name}，你好！\n\n已收到你嘅訂單，畫好之後會先傳相俾你確認，確認後先寄出。製作及寄送約 21–30 日。\n\n${lines.join('\n')}\n\n毛孩紀念島`;
  const html = `<div style="font-family:sans-serif;line-height:1.7;color:#4a2e14"><p>${r.recipient_name}，你好！</p><p><b>已收到你嘅訂單，畫好之後會先傳相俾你確認，確認後先寄出。</b><br>製作及寄送約 21–30 日。</p><p>${lines.map((l) => l.replace(/[<>&]/g, '')).join('<br>')}</p><p>毛孩紀念島</p></div>`;
  return sendMail({ to: r.email, subject: `毛孩紀念島｜已收到你嘅水彩畫像訂單 ${r.order_no}`, html, text });
}
export async function listWcOrders() {
  if (demo()) return [...(store.wcOrders || [])].filter((x) => x.status !== 'unpaid').reverse().map(fromRow);
  const { data, error } = await admin().from('orders').select('*').eq('product', 'watercolor').neq('status', 'unpaid').order('created_at', { ascending: false }).limit(300);
  if (error) throw new Error(error.message + '（請確認已執行 orders 表 SQL）');
  return data.map(fromRow);
}
export async function setWcStatus(id, status) {
  if (!WC_STATUS.some((x) => x[0] === status)) throw new Error('bad status');
  if (demo()) { const r = (store.wcOrders || []).find((x) => x.id === id); if (!r) throw new Error('not found'); r.status = status; return; }
  const { error } = await admin().from('orders').update({ status, updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(error.message);
}
