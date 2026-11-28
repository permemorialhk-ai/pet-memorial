// 寄電郵（Resend REST API）。需要環境變數 RESEND_API_KEY、MAIL_FROM（例如 "毛孩紀念島 <hello@petmemorialisland.com>"，網域須已在 Resend 驗證）。
// 未設定時只寫 log、唔會令落單失敗。
export async function sendMail({ to, subject, html, text }) {
  const key = (process.env.RESEND_API_KEY || '').trim(), from = (process.env.MAIL_FROM || '').trim() || '毛孩紀念島 <support@petmemorialisland.com>';   // R67：預設寄件人
  if (!key || !from || !to) { console.warn('[mail] 未設定 RESEND_API_KEY / MAIL_FROM，電郵未寄出：', subject); return { ok: false, reason: 'not configured' }; }
  try {
    const r = await fetch((process.env.RESEND_API_URL || 'https://api.resend.com/emails'), { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to: [to], subject, html, text }), signal: AbortSignal.timeout(8000) });
    if (!r.ok) { console.error('[mail] 寄出失敗', r.status, (await r.text()).slice(0, 200)); return { ok: false, reason: 'http ' + r.status }; }
    return { ok: true };
  } catch (e) { console.error('[mail]', e?.message || e); return { ok: false, reason: String(e?.message || e) }; }
}
