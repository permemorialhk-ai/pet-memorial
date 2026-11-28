import { admin } from './supabase';
import { insertSpot, hkDay, SPOT_MAX } from './community';
import { markWcPaid } from './wcOrders';
import { daysOf, giftById, cleanWish, cleanOpt, isReligious, MAX_SLOT } from './gifts';
import { logEventBg } from './events';
import { notifyPayment } from './notify';

// 付款成功後把禮物寫入資料庫（冪等：以 PaymentIntent id 作唯一鍵，webhook 與前端 /api/confirm 可同時呼叫，只會入一次）
export async function recordPaidIntent(pi) {
  if (!pi || pi.status !== 'succeeded') return { ok: false, reason: 'status=' + pi?.status };
  if (pi.metadata?.kind === 'spotlight') {            // 今日掛念：寫入 spotlight_bookings（以 PaymentIntent id 冪等）
    const n = Number(pi.metadata.slot), day = String(pi.metadata.day || '');
    if (!Number.isInteger(n) || n < 0 || n > MAX_SLOT || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return { ok: false, reason: 'bad metadata' };
    const r = await insertSpot({ slot: n, day, message: String(pi.metadata.msg || '').slice(0, 60), by: String(pi.metadata.by || '訪客').slice(0, 10), type: 'stripe', pi: pi.id });
    if (!r.duplicate) { logEventBg({ name: 'payment_success', slot: n, meta: { gift: 'spotlight', amount: Math.round(pi.amount / 100) } }); notifyPayment({ slot: n, label: '今日掛念', cents: pi.amount }); }   // R67：付款事件＋電郵（失敗唔影響入帳）
    return { ok: true, duplicate: !!r.duplicate };
  }
  if (pi.metadata?.kind === 'wc_order') return markWcPaid(pi);      // R53：手繪水彩訂單
  const { slot, gift, by, wish } = pi.metadata || {};
  const g = giftById(gift);
  const n = Number(slot);
  if (isReligious(g) && (pi.payment_method_types || []).some((t) => /alipay/i.test(t))) return { ok: false, reason: 'alipay not accepted for religious services' };   // 宗教服務唔接受支付寶
  if (!g || g.free || !Number.isInteger(n) || n < 0 || n > MAX_SLOT) return { ok: false, reason: 'bad metadata' };
  const row = {
    slot: n,
    gift: g.id,
    by_name: by || '訪客',
    ...(g.wish ? { wish: cleanWish(wish) } : g.kind === 'opt' ? { wish: cleanOpt(g.id, wish) || null } : {}),
    expires_at: new Date(Date.now() + daysOf(g.id) * 864e5).toISOString(),
    stripe_session_id: pi.id,
  };
  let { error } = await admin().from('gifts').insert({ ...row, payment_type: 'paid' });   // R67：真實付款標記 paid（收入統計只計 paid）
  if (error && error.code === '42703') ({ error } = await admin().from('gifts').insert(row));   // 未有 payment_type 欄：照舊寫入
  if (error && error.code !== '23505') throw error;     // 23505 = 已記錄過（重複事件）
  const dup = error?.code === '23505';
  if (!dup) { logEventBg({ name: 'payment_success', slot: n, meta: { gift: g.id, amount: Math.round(g.price / 100) } }); notifyPayment({ slot: n, label: g.name, cents: g.price }); }   // R67：只喺第一次入帳先記錄／通知
  return { ok: true, duplicate: dup };
}
