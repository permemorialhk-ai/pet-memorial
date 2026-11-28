// 邀請送背景：伺服器邏輯（Supabase；DEMO_MODE 用記憶體 store）。
// 邀請碼＝HMAC(uid) 取 10 位，無需另存亦可驗證；invite_codes 表只用嚟由邀請碼反查邀請人。
import { createHmac, randomBytes } from 'node:crypto';
import { admin } from './supabase';
import { mode } from './config';
import { store } from './demoStore';
import { INVITE_BG_IDS, MAX_SLOT } from './gifts';
import { inviteActive } from './invite';

export const DEV_COOKIE = 'pm_dev';
const secret = () => String(process.env.INVITE_SECRET || process.env.GM_TOKEN_SECRET || 'pm-invite-dev-secret');
export const cleanUid = (u) => String(u || '').replace(/[^\w-]/g, '').slice(0, 40);
// 邀請碼：6 位英文數字，去咗易混淆字元（0/O、1/I/L）；舊版 10 位碼（/i/ 連結）照樣有效
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const codeOfUid = (uid, n = 0) => { const h = createHmac('sha256', secret()).update('invite6|' + n + '|' + uid).digest(); let s = ''; for (let i = 0; i < 6; i++) s += ALPHA[h[i] % ALPHA.length]; return s; };
export const cleanCode = (c) => { const s = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return s.length === 6 || s.length === 10 ? s : ''; };
export const devOf = (req) => { const m = /(?:^|;\s*)pm_dev=([\w-]{8,64})/.exec(req.headers.get('cookie') || ''); return m ? m[1] : ''; };
export const newDev = () => randomBytes(12).toString('hex');
export const devCookie = (v) => `${DEV_COOKIE}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${3600 * 24 * 365}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
const isDemo = () => mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']).demo;
const demo = () => { store.invites ||= []; store.inviteCodes ||= new Map(); return store; };

/** 註冊（或讀取）邀請人嘅邀請碼 */
export async function ensureCode(uid, device) {
  if (isDemo()) {
    const s = demo(); for (const [c, x] of s.inviteCodes) if (x.uid === uid && c.length === 6) return c;
    for (let n = 0; n < 20; n++) { const c = codeOfUid(uid, n); if (!s.inviteCodes.has(c)) { s.inviteCodes.set(c, { uid, device, at: Date.now() }); return c; } }
    throw new Error('code collision');
  }
  const sb = admin(), ex = await sb.from('invite_codes').select('code').eq('uid', uid);
  const have = (ex.data || []).find((x) => x.code.length === 6); if (have) return have.code;
  for (let n = 0; n < 20; n++) {
    const c = codeOfUid(uid, n), r = await sb.from('invite_codes').insert({ code: c, uid, device: device || null });
    if (!r.error) return c; if (r.error.code !== '23505') throw r.error;   // 撞碼（唔同 uid）→ 換下一個
  }
  throw new Error('code collision');
}
async function inviterOf(code) {
  if (isDemo()) { const x = demo().inviteCodes.get(code); return x ? { uid: x.uid, device: x.device || '' } : null; }
  const r = await admin().from('invite_codes').select('uid,device').eq('code', code).maybeSingle();
  return r.data ? { uid: r.data.uid, device: r.data.device || '' } : null;
}
const norm = (x) => ({ id: x.id, code: x.code, inviter_uid: x.inviter_uid, invitee_uid: x.invitee_uid, invitee_device: x.invitee_device, slot: x.slot, bg_inviter: x.bg_inviter, bg_invitee: x.bg_invitee, status: x.status, at: x.at || Date.parse(x.created_at) });
async function rowsFor(uid) {
  if (isDemo()) return demo().invites.filter((x) => x.status === 'ok' && (x.inviter_uid === uid || x.invitee_uid === uid)).map(norm);
  const sb = admin(), [a, b] = await Promise.all([sb.from('invites').select('*').eq('inviter_uid', uid).eq('status', 'ok'), sb.from('invites').select('*').eq('invitee_uid', uid).eq('status', 'ok')]);
  return [...(a.data || []), ...(b.data || [])].map(norm);
}
/** 邀請所得、可用嘅限定背景（去重） */
export async function unlockedOf(uid) {
  const out = new Set(); for (const r of await rowsFor(uid)) { if (r.inviter_uid === uid && r.bg_inviter) out.add(r.bg_inviter); if (r.invitee_uid === uid && r.bg_invitee) out.add(r.bg_invitee); }
  return [...out].filter((id) => INVITE_BG_IDS.includes(id));
}
export async function infoOf(uid, device) {
  const code = await ensureCode(uid, device), rows = await rowsFor(uid);
  return { code, invited: rows.filter((r) => r.inviter_uid === uid).length, hasInvite: rows.some((r) => r.invitee_uid === uid), unlocked: await unlockedOf(uid) };
}
const pickBg = (have, seed) => { const left = INVITE_BG_IDS.filter((x) => !have.includes(x)); return left.length ? left[seed % left.length] : null; };

/** 被邀請人新增毛孩成功後兌換。回傳 { ok, rewarded, bg, reason } */
/** 補填用：該毛孩（主人密鑰已驗證）要喺 7 日內新增 */
export async function petAgeDays(slot) {
  if (isDemo()) { const p = store.pets.find((x) => x.slot === slot); return p?.created ? (Date.now() - p.created) / 864e5 : 0; }
  const r = await admin().from('pets').select('created_at').eq('slot', slot).maybeSingle();
  return r.data?.created_at ? (Date.now() - Date.parse(r.data.created_at)) / 864e5 : 0;
}
export async function redeem({ code, uid, device, slot }) {
  code = cleanCode(code);
  if (!code || uid.length < 6 || !Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT) return { ok: false, reason: 'bad' };
  const inv = await inviterOf(code); if (!inv) return { ok: false, reason: 'nocode' };
  if (inv.uid === uid || (inv.device && inv.device === device)) return { ok: false, reason: 'self' };        // 自己邀請自己唔計
  const rewarded = inviteActive();
  const seed = [...code].reduce((a, ch) => a + ch.charCodeAt(0), 0) + slot;
  const sb = isDemo() ? null : admin();
  // 同一部裝置只可以做被邀請人一次／同一隻毛孩只可以兌換一次
  if (isDemo()) { const s = demo(); if (s.invites.some((x) => x.status === 'ok' && (x.invitee_device === device || x.slot === slot || x.invitee_uid === uid))) return { ok: false, reason: 'used' }; }
  else { const q = await sb.from('invites').select('id').eq('status', 'ok').or(`invitee_device.eq.${device},slot.eq.${slot},invitee_uid.eq.${uid}`).limit(1); if (q.data?.length) return { ok: false, reason: 'used' }; }
  const bgInvitee = rewarded ? pickBg(await unlockedOf(uid), seed) : null, bgInviter = rewarded ? pickBg(await unlockedOf(inv.uid), seed + 3) : null;
  const row = { code, inviter_uid: inv.uid, invitee_uid: uid, invitee_device: device, slot, bg_inviter: bgInviter, bg_invitee: bgInvitee, status: 'ok' };
  if (isDemo()) { const s = demo(); s.invites.push({ id: s.nextId++, ...row, at: Date.now() }); }
  else { const w = await sb.from('invites').insert(row); if (w.error) { if (w.error.code === '23505') return { ok: false, reason: 'used' }; throw w.error; } }
  return { ok: true, rewarded, bg: bgInvitee };
}

/** 主人將已解鎖嘅限定背景放上自己毛孩（永久擁有）；之後可用「切換背景」揀用 */
export async function applyBg({ uid, slot, bg }) {
  if (!INVITE_BG_IDS.includes(bg)) return { ok: false, reason: 'bad' };
  if (!(await unlockedOf(uid)).includes(bg)) return { ok: false, reason: 'locked' };
  const perm = Date.now() + 36500 * 864e5;
  if (isDemo()) { const s = demo(); if (!s.gifts.some((g) => g.slot === slot && g.gift === bg)) s.gifts.push({ id: s.nextId++, slot, gift: bg, by: '邀請', exp: perm, at: Date.now() }); s.gifts.push({ id: s.nextId++, slot, gift: 'bgpick', by: '', wish: bg, exp: perm, at: Date.now() }); return { ok: true }; }
  const sb = admin(), o = await sb.from('gifts').select('id').eq('slot', slot).eq('gift', bg).limit(1);
  if (!o.data?.length) { const w = await sb.from('gifts').insert({ slot, gift: bg, by_name: '邀請', expires_at: new Date(perm).toISOString() }); if (w.error) throw w.error; }
  const w2 = await sb.from('gifts').insert({ slot, gift: 'bgpick', by_name: '-', wish: bg, expires_at: new Date(perm).toISOString() }); if (w2.error) throw w2.error;
  return { ok: true };
}

// ---- GM ----
export async function gmList() {
  if (isDemo()) return [...demo().invites].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 200).map(norm);
  const r = await admin().from('invites').select('*').order('created_at', { ascending: false }).limit(200);
  return (r.data || []).map(norm);
}
/** 取消邀請：狀態改 void（雙方解鎖作廢），並移走被邀請人毛孩上嘅限定背景 */
export async function gmCancel(id) {
  if (isDemo()) { const s = demo(), x = s.invites.find((i) => i.id === id); if (!x) return false; x.status = 'void'; s.gifts = s.gifts.filter((g) => !(g.slot === x.slot && g.gift === x.bg_invitee && g.by === '邀請')); return true; }
  const sb = admin(), r = await sb.from('invites').select('*').eq('id', id).maybeSingle(); if (!r.data) return false;
  const u = await sb.from('invites').update({ status: 'void' }).eq('id', id); if (u.error) throw u.error;
  if (r.data.slot != null && r.data.bg_invitee) await sb.from('gifts').delete().eq('slot', r.data.slot).eq('gift', r.data.bg_invitee).eq('by_name', '邀請');
  return true;
}
