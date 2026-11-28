// R67：站內事件記錄（Supabase events 表；示範模式用記憶體）。
// 只記：事件名、毛孩 ID、來源、裝置類型、匿名訪客碼、少量 meta、時間。唔記 IP、姓名、電郵、電話。
// 記錄失敗一律吞咗，絕不影響網站功能。
import { admin } from './supabase';
import { mode } from './config';
import { store } from './demoStore';
import { after } from 'next/server';

export const EVENT_NAMES = ['enter_island', 'add_pet_start', 'add_pet_success', 'flower', 'candle', 'free_gift', 'paid_preview', 'trial', 'payment_success', 'share_click', 'share_visit', 'bind_click', 'bind_success'];
export const SOURCES = ['direct', 'threads', 'instagram', 'facebook', 'whatsapp', 'invite', 'other'];
export const SHARE_PLATFORMS = ['copy', 'whatsapp', 'facebook', 'instagram', 'threads', 'more', 'image'];
const META_KEYS = { platform: 'str', gift: 'str', kind: 'str', amount: 'num', n: 'num', first: 'bool', src: 'str' };

export const deviceOf = (ua) => { const u = String(ua || ''); return /ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(u) ? 'tablet' : /mobi|iphone|ipod|android|phone/i.test(u) ? 'mobile' : u ? 'desktop' : ''; };
const cleanMeta = (m) => {
  if (!m || typeof m !== 'object') return null;
  const o = {};
  for (const [k, t] of Object.entries(META_KEYS)) {
    const v = m[k]; if (v == null) continue;
    if (t === 'str') o[k] = String(v).replace(/[^\w.\-:]/g, '').slice(0, 40);
    else if (t === 'num' && Number.isFinite(Number(v))) o[k] = Math.round(Number(v));
    else if (t === 'bool') o[k] = !!v;
  }
  return Object.keys(o).length ? o : null;
};

/** 寫入一個事件；永不 throw。回傳 true/false。 */
export async function logEvent({ name, slot = null, source = '', device = '', vid = '', meta = null, at = Date.now() }) {
  try {
    if (!EVENT_NAMES.includes(name)) return false;
    const row = {
      name,
      slot: Number.isInteger(slot) && slot >= 0 && slot < 100000 ? slot : null,
      source: SOURCES.includes(source) ? source : null,
      device: ['mobile', 'tablet', 'desktop'].includes(device) ? device : null,
      vid: String(vid || '').replace(/[^\w-]/g, '').slice(0, 40) || null,
      meta: cleanMeta(meta),
    };
    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    if (m.demo) { (store.events ||= []).push({ ...row, at }); if (store.events.length > 50000) store.events.splice(0, 5000); return true; }
    if (m.missing.length) return false;
    const r = await admin().from('events').insert(row);
    if (r.error) { console.error('[events] 寫入失敗（請確認已執行 R67.sql）:', r.error.code, r.error.message); return false; }
    return true;
  } catch (e) { console.error('[events]', e?.message || e); return false; }
}

/** 喺 response 之後背景寫入（serverless 唔會中途被截）；唔支援 after 就直接寫。 */
export function logEventBg(args) { const run = () => logEvent(args).catch(() => {}); try { after(run); } catch { run(); } }
