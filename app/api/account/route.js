import { publicConfig, userFromReq, syncAccount, deleteAccount } from '../../../lib/account';
import { deviceOf } from '../../../lib/events';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// POST /api/account
//   { action:'config' }            → { enabled, demo, url?, anonKey? }（anonKey 係 Supabase 公開 anon key，本身設計上可公開）
//   { action:'sync', keys:[{slot,key}] }（需 Authorization: Bearer <access_token>）→ 綁定＋還原裝置金鑰
//   { action:'delete' }（需登入）  → 刪除帳戶（毛孩保留，變返未綁定）
// 回傳內容絕不包含 owner_user_id 或其他用戶資料。
export async function POST(req) {
  try {
    const b = await req.json().catch(() => ({}));
    if (b.action === 'config') return Response.json(publicConfig(), { headers: { 'Cache-Control': 'no-store' } });
    const user = await userFromReq(req);
    if (!user) return Response.json({ error: 'unauthorized' }, { status: 401 });
    if (b.action === 'sync') { const r = await syncAccount(user, b.keys, deviceOf(req.headers.get('user-agent'))); return Response.json({ ok: true, ...r }, { headers: { 'Cache-Control': 'no-store' } }); }
    if (b.action === 'delete') { const r = await deleteAccount(user); return Response.json({ ok: true, ...r }, { headers: { 'Cache-Control': 'no-store' } }); }
    return Response.json({ error: 'bad request' }, { status: 400 });
  } catch (e) { console.error('[account]', e?.message || e); return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: e?.status || 500 }); }
}
