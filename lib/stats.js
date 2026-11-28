// R67：GM 數據統計（只喺伺服器用）。資料來源：events（行為）、gifts／orders／spotlight_bookings（收入，以資料庫為準）、pets、invites。
// 收入只計 payment_type = 'paid'（舊版 Stripe 單寫入 'stripe' 或空值而有 stripe_session_id，一併當 paid）；trial、gm_free、gm_test、launch_free 一律唔計。
import { admin } from './supabase';
import { mode } from './config';
import { store } from './demoStore';
import { giftById } from './gifts';
import { SPOT_PRICE } from './community';

const HK = 8 * 3600e3, DAY = 864e5;
export const hkDayOf = (ms) => new Date(ms + HK).toISOString().slice(0, 10);
export const hkStartMs = (day) => Date.parse(day + 'T00:00:00+08:00');
export const RANGES = { today: 1, '7d': 7, '30d': 30, all: 0 };
const PAID_TYPES = new Set(['paid', 'stripe']);
export const isPaidGift = (g) => PAID_TYPES.has(g.payment_type) || (!g.payment_type && !!g.stripe_session_id);
const isDemo = () => mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']).demo;

async function paged(build, cap = 60000) {      // Supabase 每次最多 1000 行：逐頁攞
  const out = []; for (let from = 0; from < cap; from += 1000) { const r = await build().range(from, from + 999); if (r.error) throw r.error; out.push(...(r.data || [])); if ((r.data || []).length < 1000) break; }
  return out;
}
const iso = (ms) => new Date(ms).toISOString();
const optional = async (fn, dflt = []) => { try { return await fn(); } catch (e) { console.error('[stats] 讀取失敗（可能未執行 R67.sql）:', e?.code || '', e?.message || e); return dflt; } };

/** 讀取區間內嘅原始資料 */
async function load(fromMs) {
  if (isDemo()) {
    const ev = (store.events || []).filter((e) => e.at >= fromMs).map((e) => ({ ...e, t: e.at }));
    const pets = store.pets.filter((p) => (p.created || 0) >= fromMs).map((p) => ({ slot: p.slot, name: p.name, t: p.created }));
    const gifts = store.gifts.filter((g) => (g.at || 0) >= fromMs).map((g) => ({ gift: g.gift, slot: g.slot, payment_type: g.payment_type || null, stripe_session_id: g.payment_type === 'paid' ? 'demo' : null, t: g.at, exp: g.exp }));
    const orders = (store.wcOrders || []).filter((o) => o.status !== 'unpaid' && Date.parse(o.paid_at || o.created_at) >= fromMs).map((o) => ({ order_no: o.order_no, amount: o.amount, gm_test: !!o.gm_test, status: o.status, t: Date.parse(o.paid_at || o.created_at) }));
    const spots = (store.spot || []).filter((s) => (s.at || 0) >= fromMs).map((s) => ({ payment_type: s.type || s.payment_type, t: s.at }));
    const invites = (store.invites || []).filter((i) => i.status === 'ok' && (i.at || 0) >= fromMs).map((i) => ({ code: i.code, slot: i.slot, t: i.at }));
    const bound = new Set([...(store.petOwners || new Map()).values()]).size;
    const trialsNow = store.gifts.filter((g) => g.payment_type === 'trial' && g.exp > Date.now()).length;
    const feedback = (store.feedback || []).filter((f) => f.at >= fromMs).length;
    const names = new Map(store.pets.map((p) => [p.slot, p.name]));
    return { ev, pets, gifts, orders, spots, invites, bound, trialsNow, feedback, names };
  }
  const sb = admin(), f = iso(fromMs);
  const [ev, pets, gifts, orders, spots, invites, boundR, trialR, fbR] = await Promise.all([
    optional(() => paged(() => sb.from('events').select('name,slot,source,device,vid,meta,created_at').gte('created_at', f).order('created_at'))),
    optional(() => paged(() => sb.from('pets').select('slot,name,created_at').gte('created_at', f).order('created_at'))),
    optional(async () => { try { return await paged(() => sb.from('gifts').select('gift,slot,payment_type,stripe_session_id,created_at,expires_at').gte('created_at', f).order('created_at')); } catch (e) { if (e.code === '42703') return paged(() => sb.from('gifts').select('gift,slot,stripe_session_id,created_at,expires_at').gte('created_at', f).order('created_at')); throw e; } }),
    optional(() => paged(() => sb.from('orders').select('order_no,amount,status,gm_test,payment_type,paid_at,created_at').neq('status', 'unpaid').gte('created_at', iso(fromMs - 60 * DAY)).order('created_at'))),
    optional(() => paged(() => sb.from('spotlight_bookings').select('payment_type,stripe_pi,created_at').gte('created_at', f).order('created_at'))),
    optional(() => paged(() => sb.from('invites').select('code,slot,status,created_at').eq('status', 'ok').gte('created_at', f).order('created_at'))),
    optional(async () => { const r = await sb.from('pets').select('owner_user_id').not('owner_user_id', 'is', null).limit(50000); if (r.error) throw r.error; return r.data || []; }, null),
    optional(async () => { const r = await sb.from('gifts').select('id', { count: 'exact', head: true }).eq('payment_type', 'trial').gt('expires_at', iso(Date.now())); if (r.error) throw r.error; return r.count || 0; }, 0),
    optional(async () => { const r = await sb.from('feedback').select('id', { count: 'exact', head: true }).gte('created_at', f); if (r.error) throw r.error; return r.count || 0; }, 0),
  ]);
  const slots = [...new Set(invites.map((i) => i.slot).filter((x) => x != null))];
  const nm = slots.length ? await optional(async () => { const r = await sb.from('pets').select('slot,name').in('slot', slots.slice(0, 500)); return r.data || []; }) : [];
  return {
    ev: ev.map((e) => ({ ...e, t: Date.parse(e.created_at) })),
    pets: pets.map((p) => ({ ...p, t: Date.parse(p.created_at) })),
    gifts: gifts.map((g) => ({ ...g, t: Date.parse(g.created_at), exp: Date.parse(g.expires_at) })),
    orders: orders.map((o) => ({ ...o, t: Date.parse(o.paid_at || o.created_at) })).filter((o) => o.t >= fromMs),
    spots: spots.map((s) => ({ ...s, t: Date.parse(s.created_at) })),
    invites: invites.map((i) => ({ ...i, t: Date.parse(i.created_at) })),
    bound: boundR ? new Set(boundR.map((x) => x.owner_user_id)).size : 0, trialsNow: trialR, feedback: fbR,
    names: new Map(nm.map((p) => [p.slot, p.name])),
  };
}

const uniq = (arr) => new Set(arr).size;
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
const SRC_LABEL = { direct: '直接', threads: 'Threads', instagram: 'Instagram', facebook: 'Facebook', whatsapp: 'WhatsApp', invite: '邀請連結', other: '其他' };

/** range: today | 7d | 30d | all。回傳整頁所需數字。 */
export async function computeStats(range = '7d', nowMs = Date.now()) {
  const r = Object.hasOwn(RANGES, range) ? range : '7d';
  const today = hkDayOf(nowMs), todayStart = hkStartMs(today);
  const fromMs = r === 'all' ? 0 : todayStart - (RANGES[r] - 1) * DAY;
  const D = await load(fromMs);
  const evs = D.ev.filter((e) => e.t >= fromMs);
  const by = (n) => evs.filter((e) => e.name === n);
  const key = (e, i) => e.vid || 'x' + i;                       // 冇匿名碼嘅事件各自算一人

  // ---- 收入（以資料庫為準）----
  const paidGifts = D.gifts.filter((g) => g.t >= fromMs && isPaidGift(g)).map((g) => ({ ...g, amount: (giftById(g.gift)?.price || 0) / 100 }));
  const paidOrders = D.orders.filter((o) => !o.gm_test && o.payment_type !== 'gm_test' && o.status !== 'unpaid');
  const paidSpots = D.spots.filter((s) => (s.payment_type === 'stripe' || s.payment_type === 'paid') && s.t >= fromMs);
  const money = [...paidGifts.map((g) => ({ t: g.t, a: g.amount })), ...paidOrders.map((o) => ({ t: o.t, a: o.amount })), ...paidSpots.map((s) => ({ t: s.t, a: SPOT_PRICE / 100 }))];
  const revenue = money.reduce((a, x) => a + x.a, 0);

  // ---- 每日趨勢 ----
  const firstDay = r === 'all' ? hkDayOf(Math.min(nowMs, ...[...evs.map((e) => e.t), ...D.pets.map((p) => p.t), ...money.map((m) => m.t)].filter(Boolean))) : hkDayOf(fromMs);
  const days = []; for (let t = hkStartMs(firstDay); t <= todayStart && days.length < 400; t += DAY) days.push(hkDayOf(t + 1));
  const idx = new Map(days.map((d, i) => [d, i]));
  const vSets = days.map(() => new Set()), np = days.map(() => 0), rv = days.map(() => 0);
  by('enter_island').forEach((e, i) => { const k = idx.get(hkDayOf(e.t)); if (k != null) vSets[k].add(key(e, i)); });
  D.pets.filter((p) => p.t >= fromMs).forEach((p) => { const k = idx.get(hkDayOf(p.t)); if (k != null) np[k]++; });
  money.forEach((m) => { const k = idx.get(hkDayOf(m.t)); if (k != null) rv[k] += m.a; });

  // ---- 漏斗（嚴格：每步必須同時出現喺上一步）----
  const stepSets = [['enter_island', '入島'], ['add_pet_start', '開始新增'], ['add_pet_success', '成功新增'], ['share_click', '撳分享']].map(([n, l]) => ({ n, l, s: new Set(by(n).map(key).filter((k) => !k.startsWith('x'))) }));
  let prev = null; const funnel = stepSets.map((st, i) => { const s = i === 0 ? st.s : new Set([...st.s].filter((k) => prev.has(k))); prev = s; return { key: st.n, label: st.l, n: s.size }; });
  funnel.forEach((f, i) => { f.pct = pct(f.n, funnel[0].n); f.fromPrev = i ? pct(f.n, funnel[i - 1].n) : 100; });

  // ---- 來源排行 ----
  const srcCount = (list) => { const m = new Map(); const seen = new Set(); list.forEach((e, i) => { const k = (e.source || 'direct') + '|' + key(e, i); if (seen.has(k)) return; seen.add(k); m.set(e.source || 'direct', (m.get(e.source || 'direct') || 0) + 1); }); const tot = [...m.values()].reduce((a, b) => a + b, 0); return [...m].map(([s, n]) => ({ source: s, label: SRC_LABEL[s] || s, n, pct: pct(n, tot) })).sort((a, b) => b.n - a.n); };

  // ---- 付款項目排行（試用同付款分開）----
  const tally = (list, f) => { const m = new Map(); list.forEach((g) => m.set(g.gift, (m.get(g.gift) || 0) + 1)); return [...m].map(([id, n]) => ({ id, name: giftById(id)?.name || id, n, ...f?.(id, n) })).sort((a, b) => b.n - a.n).slice(0, 15); };
  const itemsPaid = tally(paidGifts, (id, n) => ({ revenue: n * (giftById(id)?.price || 0) / 100 }));
  if (paidSpots.length) itemsPaid.push({ id: 'spotlight', name: '今日掛念', n: paidSpots.length, revenue: paidSpots.length * SPOT_PRICE / 100 });
  if (paidOrders.length) itemsPaid.push({ id: 'watercolor', name: '手繪水彩畫像', n: paidOrders.length, revenue: paidOrders.reduce((a, o) => a + o.amount, 0) });
  itemsPaid.sort((a, b) => b.n - a.n);
  const trialGifts = D.gifts.filter((g) => g.t >= fromMs && g.payment_type === 'trial');
  const previews = (() => { const m = new Map(); by('paid_preview').forEach((e) => { const g = e.meta?.gift; if (g) m.set(g, (m.get(g) || 0) + 1); }); return [...m].map(([id, n]) => ({ id, name: giftById(id)?.name || id, n })).sort((a, b) => b.n - a.n).slice(0, 10); })();

  // ---- 邀請排行（按邀請碼＝邀請人；顯示被邀請嘅新毛孩）----
  const im = new Map(); D.invites.filter((i) => i.t >= fromMs).forEach((i) => { const e = im.get(i.code) || { code: i.code, n: 0, pets: [] }; e.n++; if (i.slot != null) e.pets.push({ slot: i.slot, name: D.names.get(i.slot) || '' }); im.set(i.code, e); });
  const invites = [...im.values()].sort((a, b) => b.n - a.n).slice(0, 15).map((x) => ({ ...x, pets: x.pets.slice(0, 5) }));

  return {
    range: r, from: fromMs ? iso(fromMs) : null, today, generatedAt: iso(nowMs),
    cards: {
      visitors: uniq(by('enter_island').map((e, i) => key(e, i))),
      newPets: D.pets.filter((p) => p.t >= fromMs).length,
      candles: by('candle').length, flowers: by('flower').length, shares: by('share_click').length,
      orders: paidGifts.length + paidOrders.length + paidSpots.length, revenue: Math.round(revenue * 100) / 100,
      trialsNow: D.trialsNow, boundOwners: D.bound,
      freeGifts: by('free_gift').length, newBinds: by('bind_success').length, feedback: D.feedback, trialsStarted: trialGifts.length,
    },
    trend: { days, visitors: vSets.map((s) => s.size), newPets: np, revenue: rv.map((x) => Math.round(x * 100) / 100) },
    funnel,
    sources: { entry: srcCount(by('enter_island')), addPet: srcCount(by('add_pet_success')), share: (() => { const m = new Map(); by('share_click').forEach((e) => { const p = e.meta?.platform || 'other'; m.set(p, (m.get(p) || 0) + 1); }); return [...m].map(([platform, n]) => ({ platform, n })).sort((a, b) => b.n - a.n); })() },
    items: { paid: itemsPaid.slice(0, 15), trial: tally(trialGifts), previews },
    invites,
    newPetList: D.pets.filter((p) => p.t >= fromMs).sort((a, b) => a.t - b.t).map((p) => ({ slot: p.slot, name: p.name })),
  };
}
