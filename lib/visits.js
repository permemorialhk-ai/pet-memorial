// 到訪人數（真實數字）：同一訪客（瀏覽器 uid）每日算一次；「來看過」＝歷來不重複訪客，「今日」＝今日（香港日期）不重複訪客
import { admin } from './supabase';
import { mode } from './config';
import { store } from './demoStore';
export const hkDay = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
export async function visitCounts(slot) {
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']), day = hkDay();
  if (m.demo) { const v = store.visits?.get(slot); return { total: v ? v.all.size : 0, today: v ? (v.days.get(day)?.size || 0) : 0 }; }
  if (m.missing.length) return { total: 0, today: 0 };
  try {
    const r = await admin().from('pet_visits').select('uid,day').eq('slot', slot).limit(50000);
    if (r.error) { console.error('[visits] 查詢失敗（請執行 FIX_SUPABASE.sql 建立 pet_visits）:', r.error.code, r.error.message); return { total: 0, today: 0 }; }
    return { total: new Set(r.data.map((x) => x.uid)).size, today: new Set(r.data.filter((x) => x.day === day).map((x) => x.uid)).size };
  } catch (e) { console.error('[visits]', e?.message || e); return { total: 0, today: 0 }; }
}
export async function recordVisit(slot, uid) {
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']), day = hkDay();
  if (m.demo) { store.visits ||= new Map(); const v = store.visits.get(slot) || { all: new Set(), days: new Map() }; v.all.add(uid); (v.days.get(day) || v.days.set(day, new Set()).get(day)).add(uid); store.visits.set(slot, v); return; }
  if (m.missing.length) return;
  const r = await admin().from('pet_visits').insert({ slot, uid, day });
  if (r.error && r.error.code !== '23505') console.error('[visits] 寫入失敗（請執行 FIX_SUPABASE.sql）:', r.error.code, r.error.message);
}
