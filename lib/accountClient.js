'use client';
// R67：可選帳戶登入（前端）。登入純屬可選：冇登入、冇設定 Supabase Auth 都唔影響任何功能。
// Supabase 設定由 /api/account {action:'config'} 於執行期攞（URL ＋ anon key），所以加環境變數 SUPABASE_ANON_KEY 後只需重新部署，唔需要重新 build。
import { useSyncExternalStore } from 'react';
import { track } from './track';

let S = { ready: false, enabled: false, demo: false, user: null, token: '', busy: false, msg: '', providers: { google: true, apple: true, email: true } };
const subs = new Set(); let client = null, started = false, syncedFor = '';
const set = (p) => { S = { ...S, ...p }; subs.forEach((f) => f()); };
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const useAccount = () => useSyncExternalStore(subscribe, () => S, () => S);
const post = (body, token) => fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });

// ---- 邀請頻率：每部裝置每 7 日最多提議一次；撳「遲啲先」後 30 日內唔再提議 ----
const K_LAST = 'pm_bind_last', K_OFF = 'pm_bind_off', WEEK = 7 * 864e5, MONTH = 30 * 864e5;
const ls = { get: (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } }, set: (k, v) => { try { localStorage.setItem(k, String(v)); } catch {} } };
export function canOffer(now = Date.now()) { return S.enabled && !S.user && now - ls.get(K_LAST) > WEEK && now - ls.get(K_OFF) > MONTH; }
export const markOffered = () => ls.set(K_LAST, Date.now());
export const dismissOffer = () => { ls.set(K_OFF, Date.now()); ls.set(K_LAST, Date.now()); };

const localKeys = () => { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); const m = /^pm_key_(\d+)$/.exec(k || ''); if (m) out.push({ slot: Number(m[1]), key: localStorage.getItem(k) }); } } catch {} return out.filter((x) => x.key && x.key.length >= 16); };

async function runSync(token, user) {
  if (!token || syncedFor === token) return; syncedFor = token;
  try {
    const r = await post({ action: 'sync', keys: localKeys() }, token); const j = await r.json().catch(() => ({}));
    if (!r.ok) { console.error('[account] sync', r.status, j); syncedFor = ''; return; }
    let mine = []; try { mine = JSON.parse(localStorage.getItem('pm_mine') || '[]'); } catch {}
    for (const { slot, key } of j.restored || []) { try { localStorage.setItem('pm_key_' + slot, key); } catch {} if (!mine.includes(slot)) mine.push(slot); }
    for (const s of j.bound || []) if (!mine.includes(s)) mine.push(s);
    try { localStorage.setItem('pm_mine', JSON.stringify(mine.slice(0, 12))); } catch {}
    window.dispatchEvent(new CustomEvent('pm-account-synced', { detail: { bound: j.bound || [], restored: (j.restored || []).map((x) => x.slot), total: j.total || 0, conflicts: j.conflicts || [] } }));
  } catch (e) { console.error('[account] sync', e); syncedFor = ''; }
}
const applySession = (sess) => { const u = sess?.user; set({ user: u ? { id: u.id, email: u.email || '' } : null, token: sess?.access_token || '' }); if (u && sess.access_token) runSync(sess.access_token, u); };

/** 初始化（可重複呼叫，只會跑一次） */
export async function initAccount() {
  if (started) return; started = true;
  try {
    const cfg = await post({ action: 'config' }).then((r) => r.json()).catch(() => ({ enabled: false }));
    if (!cfg.enabled) { set({ ready: true, enabled: false }); return; }
    if (cfg.demo) {
      set({ ready: true, enabled: true, demo: true });
      try { const raw = localStorage.getItem('pm_demo_auth'); if (raw) { const o = JSON.parse(raw); applySession({ access_token: `demo:${o.id}:${o.email}`, user: { id: o.id, email: o.email } }); } } catch {}
      return;
    }
    const { createClient } = await import('@supabase/supabase-js');
    client = createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    set({ ready: true, enabled: true });
    try { const st = await fetch(cfg.url + '/auth/v1/settings', { headers: { apikey: cfg.anonKey } }).then((r) => r.json()); const e = st?.external || {}; set({ providers: { google: !!e.google, apple: !!e.apple, email: e.email !== false } }); } catch {}   // 只顯示 Supabase 已開啟嘅登入方式
    const { data } = await client.auth.getSession(); applySession(data?.session);
    client.auth.onAuthStateChange((_ev, sess) => applySession(sess));
  } catch (e) { console.error('[account] init', e); set({ ready: true, enabled: false }); }
}
const back = () => (typeof location !== 'undefined' ? location.origin + '/hall' : undefined);
export async function signInOAuth(provider) {   // 'google' | 'apple'
  track('bind_click', { meta: { kind: provider } });
  if (!client) return { error: '登入暫時未能使用' };
  const r = await client.auth.signInWithOAuth({ provider, options: { redirectTo: back() } });
  return r.error ? { error: r.error.message } : { ok: true };
}
export async function sendMagicLink(email) {
  email = String(email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: '電郵格式不正確' };
  track('bind_click', { meta: { kind: 'email' } });
  if (S.demo) { const id = 'u' + Math.abs([...email].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)).toString(36); try { localStorage.setItem('pm_demo_auth', JSON.stringify({ id, email })); } catch {} syncedFor = ''; applySession({ access_token: `demo:${id}:${email}`, user: { id, email } }); return { ok: true, instant: true }; }
  if (!client) return { error: '登入暫時未能使用' };
  const r = await client.auth.signInWithOtp({ email, options: { emailRedirectTo: back() } });
  return r.error ? { error: r.error.message } : { ok: true };
}
export async function signOut() {
  try { if (S.demo) localStorage.removeItem('pm_demo_auth'); else await client?.auth.signOut(); } catch {}
  syncedFor = ''; set({ user: null, token: '' });
}
export async function deleteAccount() {
  if (!S.token) return { error: '未登入' };
  const r = await post({ action: 'delete' }, S.token); const j = await r.json().catch(() => ({}));
  if (!r.ok) return { error: j.detail || '刪除失敗，請稍後再試' };
  await signOut(); return { ok: true, unbound: j.unbound || 0 };
}
