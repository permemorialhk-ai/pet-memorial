// GM 身份只由伺服器簽發及驗證。密碼只讀取 GM_PASSWORD；簽名金鑰只讀取 GM_TOKEN_SECRET。
import { createHmac, timingSafeEqual } from 'node:crypto';
import { admin } from './supabase';

export const GM_COOKIE = 'pm_gm';
export const GM_TTL_SECONDS = 30 * 24 * 60 * 60;
const FAIL_LIMIT = 5;
const LOCK_MS = 15 * 60 * 1000;
const attempts = globalThis.__pmGmAttempts || (globalThis.__pmGmAttempts = new Map());

const ipOf = (req) => (req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'local').split(',')[0].trim().slice(0, 100);
const ipHash = (req) => createHmac('sha256', secret() || 'gm-rate-limit-fallback').update(ipOf(req)).digest('hex');
const secret = () => String(process.env.GM_TOKEN_SECRET || '').trim();
const password = () => String(process.env.GM_PASSWORD || '');
const b64 = (v) => Buffer.from(v).toString('base64url');
const sign = (payload) => createHmac('sha256', secret()).update(payload).digest('base64url');

export function gmConfigReady() { return !!password() && secret().length >= 32; }
export function gmCookieHeader(token, maxAge = GM_TTL_SECONDS) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${GM_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}
export function clearGmCookieHeader() { return gmCookieHeader('', 0); }

export async function loginStatus(req) {
  const ip = ipOf(req);
  try {
    const { data, error } = await admin().rpc('gm_login_status', { p_ip_hash: ipHash(req) });
    if (!error) return { locked: !!data?.locked, retryAfter: Number(data?.retry_after || 0) };
  } catch {}
  const r = attempts.get(ip);
  if (!r) return { locked: false };
  if (r.lockUntil && Date.now() < r.lockUntil) return { locked: true, retryAfter: Math.ceil((r.lockUntil - Date.now()) / 1000) };
  if (r.lockUntil && Date.now() >= r.lockUntil) attempts.delete(ip);
  return { locked: false };
}
export async function loginFailed(req) {
  const ip = ipOf(req);
  try {
    const { data, error } = await admin().rpc('gm_login_failure', { p_ip_hash: ipHash(req) });
    if (!error) return data?.locked ? Number(data.retry_after || 900) : null;
  } catch {}
  const now = Date.now(), r = attempts.get(ip) || { count: 0, lockUntil: 0 };
  if (r.lockUntil && now < r.lockUntil) return Math.ceil((r.lockUntil - now) / 1000);
  r.count += 1;
  if (r.count >= FAIL_LIMIT) r.lockUntil = now + LOCK_MS;
  attempts.set(ip, r);
  return r.lockUntil ? Math.ceil((r.lockUntil - now) / 1000) : null;
}
export async function loginOk(req) {
  const ip = ipOf(req);
  try { await admin().rpc('gm_login_success', { p_ip_hash: ipHash(req) }); } catch {}
  attempts.delete(ip);
}

export function verifyPassword(input) {
  const expected = password();
  if (!expected) return false;
  const a = Buffer.from(String(input || ''), 'utf8'), b = Buffer.from(expected, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}
export function createGmToken() {
  if (!gmConfigReady()) throw new Error('GM_PASSWORD 或 GM_TOKEN_SECRET 未正確設定');
  const payload = b64(JSON.stringify({ role: 'gm', iat: Date.now(), exp: Date.now() + GM_TTL_SECONDS * 1000 }));
  return `${payload}.${sign(payload)}`;
}
function cookieValue(req, name) {
  const raw = req.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > -1 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return '';
}
function validToken(token) {
  if (!token || !secret()) return false;
  const [payload, sig, extra] = token.split('.');
  if (!payload || !sig || extra) return false;
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(sig);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return false;
  try {
    const p = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return p.role === 'gm' && Number.isFinite(p.exp) && p.exp > Date.now();
  } catch { return false; }
}

/** 所有 GM API 共用：只接受 HttpOnly 簽名 Cookie，不接受前端自帶身份或 Bearer token。 */
export async function gmAuth(req) {
  const ip = ipOf(req);
  if (!gmConfigReady()) return { ok: false, status: 503, error: '伺服器未設定 GM_PASSWORD / GM_TOKEN_SECRET' };
  const token = cookieValue(req, GM_COOKIE);
  if (!validToken(token)) return { ok: false, status: 401, error: '未登入 GM 或登入已過期' };
  return { ok: true, id: 'gm-password', email: 'GM', ip };
}

// 由 Supabase 公開網址取出 storage 路徑（bucket = pets）
export function storagePath(url) {
  const m = String(url || '').match(/\/object\/public\/pets\/([^?]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}
