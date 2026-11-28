// 日期顯示：只顯示年同月（內部儲存 YYYY.MM；舊資料如有「日」都唔顯示）
export function fmtYM(v) {
  const m = String(v || '').match(/^(\d{4})(?:[.\-/](\d{1,2}))?/);
  if (!m) return '';
  const mo = m[2] ? parseInt(m[2], 10) : 0;
  return mo >= 1 && mo <= 12 ? `${m[1]}年${mo}月` : `${m[1]}年`;
}
export function fmtRange(born, passed) {
  if (!born && !passed) return '';
  return `${fmtYM(born) || '—'} – ${fmtYM(passed) || '—'}`;
}
