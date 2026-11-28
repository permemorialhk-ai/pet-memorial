// R67：可選帳戶登入（Supabase Auth）— 伺服器端。
// 原則：登入純屬可選；冇登入照舊用瀏覽器主人金鑰。登入後可將金鑰對應嘅毛孩綁定到帳戶（pets.owner_user_id），
// 換手機登入同一帳戶就會為每隻已綁定毛孩發出新裝置金鑰（owner_devices，只存 SHA-256），其餘主人功能照舊用金鑰驗證。
// owner_user_id、電郵絕不放入任何公開 API 回傳。
import { admin } from './supabase';
import { mode } from './config';
import { store } from './demoStore';
import { newKey, hashKey, verifyOwner } from './ownerKey';
import { logEventBg } from './events';

const isDemo = () => mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']).demo;
const D = () => { store.petOwners ||= new Map(); store.ownerDevices ||= []; return store; };   // 示範模式：slot → userId（唔放喺 pet 物件，免得被公開 API 帶出）

export function publicConfig() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, ''), anon = (process.env.SUPABASE_ANON_KEY || '').trim();
  if (isDemo()) return { enabled: true, demo: true };
  return url && anon ? { enabled: true, demo: false, url, anonKey: anon } : { enabled: false };
}
/** 由 Authorization: Bearer 取出已驗證用戶 { id, email }。示範模式接受 demo:<id>:<email>。 */
export async function userFromReq(req) {
  const t = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!t) return null;
  if (isDemo()) { const m = /^demo:([\w-]{4,40}):(.{3,120})$/.exec(t); return m ? { id: m[1], email: m[2] } : null; }
  try { const r = await admin().auth.getUser(t); return r.data?.user ? { id: r.data.user.id, email: r.data.user.email || '' } : null; } catch { return null; }
}

/** 登入後同步：1) 將呢部裝置持有有效金鑰嘅毛孩綁定到帳戶；2) 為帳戶下其他毛孩發出新裝置金鑰。 */
export async function syncAccount(user, keys, device = '') {
  const list = (Array.isArray(keys) ? keys : []).slice(0, 40).filter((k) => Number.isInteger(k?.slot) && k.slot >= 0 && typeof k?.key === 'string' && k.key.length >= 16 && k.key.length <= 80);
  const out = { bound: [], already: [], conflicts: [], restored: [], total: 0 };
  const have = new Set();
  const demo = isDemo(), sb = demo ? null : admin();
  const ownerOf = async (slot) => demo ? (D().petOwners.get(slot) || null) : ((await sb.from('pets').select('owner_user_id').eq('slot', slot).maybeSingle()).data?.owner_user_id || null);
  for (const { slot, key } of list) {
    if (!(await verifyOwner(slot, key))) continue;
    have.add(slot);
    const cur = await ownerOf(slot);
    if (cur === user.id) { out.already.push(slot); continue; }
    if (cur) { out.conflicts.push(slot); continue; }                       // 已綁定另一個帳戶：唔覆蓋
    if (demo) D().petOwners.set(slot, user.id);
    else { const u = await sb.from('pets').update({ owner_user_id: user.id }).eq('slot', slot).is('owner_user_id', null); if (u.error) { if (u.error.code === '42703') throw Object.assign(new Error('請先執行 R67.sql'), { status: 500 }); throw u.error; } }
    out.bound.push(slot);
  }
  // 帳戶下全部毛孩
  const mine = demo ? [...D().petOwners].filter(([, u]) => u === user.id).map(([s]) => s) : ((await sb.from('pets').select('slot').eq('owner_user_id', user.id)).data || []).map((x) => x.slot);
  out.total = mine.length;
  for (const slot of mine) {
    if (have.has(slot)) continue;                                           // 呢部裝置已有有效金鑰
    const key = newKey(), h = hashKey(key);
    if (demo) D().ownerDevices.push({ slot, key_hash: h, user_id: user.id, at: Date.now() });
    else {
      const w = await sb.from('owner_devices').insert({ user_id: user.id, slot, key_hash: h }); if (w.error) throw w.error;
      const old = await sb.from('owner_devices').select('id').eq('user_id', user.id).eq('slot', slot).order('id', { ascending: false }); const extra = (old.data || []).slice(8).map((x) => x.id);   // 每隻毛孩最多保留 8 個裝置金鑰
      if (extra.length) await sb.from('owner_devices').delete().in('id', extra);
    }
    out.restored.push({ slot, key });
  }
  if (out.bound.length) logEventBg({ name: 'bind_success', slot: out.bound[0], device, meta: { n: out.bound.length } });
  return out;
}

/** 刪除帳戶：毛孩唔會被刪，變返「未綁定」；移除裝置金鑰同 Auth 用戶。 */
export async function deleteAccount(user) {
  if (isDemo()) { const d = D(); let n = 0; for (const [s, u] of [...d.petOwners]) if (u === user.id) { d.petOwners.delete(s); n++; } d.ownerDevices = d.ownerDevices.filter((x) => x.user_id !== user.id); return { unbound: n }; }
  const sb = admin();
  const u = await sb.from('pets').update({ owner_user_id: null }).eq('owner_user_id', user.id).select('slot'); if (u.error) throw u.error;
  await sb.from('owner_devices').delete().eq('user_id', user.id);
  const del = await sb.auth.admin.deleteUser(user.id); if (del.error) throw del.error;
  return { unbound: (u.data || []).length };
}
