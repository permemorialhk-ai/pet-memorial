// 即時多人傳輸層：優先用 Supabase Realtime（Broadcast，免建表）；
// 未設定 NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY 時，退回同一瀏覽器多分頁嘅 BroadcastChannel（用於本機試玩）。
// 只傳位置／表情等暫時性訊息，唔寫入資料庫。
import { createClient } from '@supabase/supabase-js';

let sb;
function client() {
  if (sb !== undefined) return sb;
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
  const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
  sb = url && key ? createClient(url, key, { auth: { persistSession: false }, realtime: { params: { eventsPerSecond: 10 } } }) : null;
  return sb;
}
export const realtimeMode = () => (client() ? 'supabase' : 'local');

/** 加入房間；回傳 { send(type, data), close() }。onMsg(type, data)。 */
export function joinRoom(room, selfId, onMsg) {
  const c = client();
  if (c) {
    const ch = c.channel('pmi:' + room, { config: { broadcast: { self: false, ack: false } } });
    ch.on('broadcast', { event: 'm' }, ({ payload }) => { if (payload && payload.id !== selfId) onMsg(payload.t, payload.d, payload.id); });
    ch.subscribe();
    return { send: (t, d) => { ch.send({ type: 'broadcast', event: 'm', payload: { t, d, id: selfId } }); }, close: () => { try { c.removeChannel(ch); } catch {} } };
  }
  if (typeof BroadcastChannel === 'undefined') return { send() {}, close() {} };
  const bc = new BroadcastChannel('pmi:' + room);
  bc.onmessage = (e) => { const m = e.data; if (m && m.id !== selfId) onMsg(m.t, m.d, m.id); };
  return { send: (t, d) => bc.postMessage({ t, d, id: selfId }), close: () => bc.close() };
}
