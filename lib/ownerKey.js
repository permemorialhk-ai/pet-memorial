// 毛孩主人密鑰：新增毛孩時由伺服器產生（只回傳一次，存喺主人嘅瀏覽器），資料庫只存 SHA-256。
// 用嚟驗證「主人」操作（刪留言、改相片、標示主人留言）；舊毛孩冇密鑰就唔能夠用呢啲功能（只有 GM 可以處理）。
import crypto from 'crypto';
import { admin } from './supabase';
import { mode } from './config';
import { store } from './demoStore';
export const newKey = () => crypto.randomBytes(16).toString('hex');
export const hashKey = (k) => crypto.createHash('sha256').update(String(k || '')).digest('hex');
export async function verifyOwner(slot, key) {
  if (!key || typeof key !== 'string' || key.length < 16) return false;
  const h = hashKey(key), m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
  let stored = '';
  if (m.demo) stored = store.pets.find((p) => p.slot === slot)?.ownerKey || '';
  else { const r = await admin().from('pets').select('owner_key').eq('slot', slot).maybeSingle(); if (r.error) return false; stored = r.data?.owner_key || ''; }
  if (stored && crypto.timingSafeEqual(Buffer.from(stored.padEnd(64, '0')), Buffer.from(h))) return true;
  // R67：已綁定帳戶嘅毛孩，換手機登入後會發出「裝置專用金鑰」（owner_devices，只存雜湊）；同樣有效
  try {
    if (m.demo) return (store.ownerDevices || []).some((d) => d.slot === slot && d.key_hash === h);
    const d = await admin().from('owner_devices').select('id').eq('slot', slot).eq('key_hash', h).limit(1);
    return !d.error && !!d.data?.length;
  } catch { return false; }
}

/** 主人或（未有密鑰嘅舊毛孩）通過；用喺切換背景、相簿／故事寫入。新毛孩一定要有正確密鑰。 */
export async function canManage(slot, key) {
  if (await verifyOwner(slot, key)) return true;
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
  if (m.demo) { const p = store.pets.find((x) => x.slot === slot); return !!p && !p.ownerKey; }
  const r = await admin().from('pets').select('owner_key').eq('slot', slot).maybeSingle();
  return !r.error && !!r.data && !r.data.owner_key;
}
