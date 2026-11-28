import { gmAuth, gmConfigReady, createGmToken, gmCookieHeader, clearGmCookieHeader, loginStatus, loginFailed, loginOk, verifyPassword } from '../../../lib/gm';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// POST { action:'login', password }：成功時只發 HttpOnly Cookie，不向前端回傳 token。
// POST { action:'me' }：檢查 Cookie；POST { action:'logout' }：清除 Cookie。
export async function POST(req) {
  try {
    const b = await req.json().catch(() => ({}));
    if (b.action === 'me') {
      const a = await gmAuth(req);
      return Response.json({ gm: !!a.ok }, { status: a.ok ? 200 : a.status });
    }
    if (b.action === 'logout') return Response.json({ ok: true }, { headers: { 'Set-Cookie': clearGmCookieHeader(), 'Cache-Control': 'no-store' } });
    if (b.action !== 'login') return Response.json({ error: 'bad request' }, { status: 400 });
    if (!gmConfigReady()) return Response.json({ error: '伺服器未設定 GM_PASSWORD / GM_TOKEN_SECRET' }, { status: 503 });
    const status = await loginStatus(req);
    if (status.locked) return Response.json({ error: '輸入錯誤次數過多，已鎖定 15 分鐘' }, { status: 429, headers: { 'Retry-After': String(status.retryAfter) } });
    const pw = String(b.password || '').slice(0, 512);
    if (!verifyPassword(pw)) {
      const retry = await loginFailed(req);
      if (retry) return Response.json({ error: '密碼錯誤，已鎖定 15 分鐘' }, { status: 429, headers: { 'Retry-After': String(retry) } });
      return Response.json({ error: 'GM 密碼不正確' }, { status: 401 });
    }
    await loginOk(req);
    const token = createGmToken();
    return Response.json({ gm: true }, { headers: { 'Set-Cookie': gmCookieHeader(token), 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[auth]', e);
    return Response.json({ error: '登入暫時未能完成' }, { status: 500 });
  }
}
