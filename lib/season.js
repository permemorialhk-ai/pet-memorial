// 聖誕佈置開關：預設 11/15 – 1/6 自動出現；網址 ?xmas=1 強制開、?xmas=0 強制關
export function xmasActive(now = new Date()) {
  try {
    const q = new URLSearchParams(location.search).get('xmas');
    if (q === '1') return true;
    if (q === '0') return false;
  } catch {}
  const m = now.getMonth() + 1, d = now.getDate();
  return (m === 11 && d >= 15) || m === 12 || (m === 1 && d <= 6);
}

// 節日煙花：中秋（農曆八月十五，前後各一日）、聖誕（12/24–26）、新年（12/31–1/2）。網址 ?fw=1 強制開、?fw=0 強制關
const MID_AUTUMN = ['2026-09-25', '2027-09-15', '2028-10-03', '2029-09-22', '2030-09-12', '2031-10-01', '2032-09-19', '2033-09-08', '2034-09-27', '2035-09-16'];
export function festivalOf(now = new Date()) {
  try {
    const q = new URLSearchParams(location.search).get('fw');
    if (q === '1') return { key: 'test', label: '節日' };
    if (q === '0') return null;
  } catch {}
  const t = new Date(now.getTime() + 8 * 3600e3), m = t.getUTCMonth() + 1, d = t.getUTCDate();
  const day = Date.UTC(t.getUTCFullYear(), m - 1, d);
  if (MID_AUTUMN.some((s) => Math.abs(Date.parse(s + 'T00:00:00Z') - day) <= 864e5)) return { key: 'mid', label: '中秋' };
  if (m === 12 && d >= 24 && d <= 26) return { key: 'xmas', label: '聖誕' };
  if ((m === 12 && d === 31) || (m === 1 && d <= 2)) return { key: 'ny', label: '新年' };
  return null;
}
