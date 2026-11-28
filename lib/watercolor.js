// R53：手繪水彩畫像（價錢、選項、驗證）。伺服器同前端共用；金額一律由伺服器按呢份表計算。
export const WC_SIZES = [
  { id: '20', name: '20×20cm 桌面款', note: '連支架' },
  { id: '30', name: '30×30cm 掛牆款', note: '最多人揀', hot: true },
  { id: '40', name: '40×40cm 大幅掛牆款', note: '' },
];
export const WC_STYLES = [{ id: 'head', name: '頭像' }, { id: 'full', name: '全身＋背景', note: '畫師設計背景' }];
export const WC_PRICE = { '20': { head: 488, full: 788 }, '30': { head: 688, full: 988 }, '40': { head: 888, full: 1288 } };   // HKD，已包順豐
export const WC_EXTRA = 388;                // 每隻額外毛孩（同一幅畫）
export const WC_MAX_EXTRA = 3;
export const WC_STATUS = [['paid', '已付款'], ['painting', '繪畫中'], ['confirm', '待客人確認'], ['shipped', '已寄出'], ['done', '完成']];
export const wcStatusName = (s) => (WC_STATUS.find((x) => x[0] === s) || [s, s === 'unpaid' ? '未付款' : s])[1];
export const wcAmount = (size, style, extra) => (WC_PRICE[size]?.[style] ?? 0) + WC_EXTRA * Math.max(0, Math.min(WC_MAX_EXTRA, extra | 0));
export const wcHkd = (n) => 'HK$' + Number(n).toLocaleString('en-US');
export const WC_NOTICE = [
  '純手繪水彩，每幅獨一無二，同相片會有少少分別。',
  '完成後會先影相俾你確認，確認後先寄出。',
  '如完成作品未能接受，可退回一半費用。畫作將不會寄出。',
  '收貨 30 日內如有非人為損壞，可免費維修。',
  '掛牆款背面有掛孔，需自備釘或掛勾。',
  '製作及寄送約 21–30 日。',
];
export const WC_INTRO = '呢個唔係相片印刷，而係畫師一筆一筆親手畫出嚟嘅水彩作品。每位畫師都有自己嘅筆觸同風格，畫出嚟嘅係畫師眼中嘅牠，帶住水彩獨有嘅柔和同溫度，同相片會有少少唔同。正因為係手繪，每一幅都係世上獨一無二。';
export const WC_DEMOS = ['/watercolor/demo-1.jpg', '/watercolor/demo-2.jpg', '/watercolor/demo-3.jpg'];

const s = (v, n) => String(v ?? '').trim().slice(0, n);
/** 驗證並整理訂單輸入；回傳 { ok, order } 或 { ok:false, error } */
export function cleanWcOrder(b) {
  const size = s(b?.size, 3), style = s(b?.style, 5);
  if (!WC_PRICE[size] || !WC_PRICE[size][style]) return { ok: false, error: '請揀尺寸同畫法' };
  const pets = Array.isArray(b?.pets) ? b.pets.slice(0, 1 + WC_MAX_EXTRA) : [];
  if (!pets.length) return { ok: false, error: '請上載相片' };
  const outPets = [];
  for (const p of pets) {
    const photos = (Array.isArray(p?.photos) ? p.photos : []).map((u) => s(u, 600)).filter((u) => /^(https:\/\/|\/api\/wc-photo\?id=)/.test(u)).slice(0, 3);
    if (!photos.length) return { ok: false, error: '每隻毛孩請最少上載 1 張相' };
    outPets.push({ name: s(p?.name, 20), photos });
  }
  const r = b?.ship || {}, ship = { name: s(r.name, 40), phone: s(r.phone, 20), address: s(r.address, 200), email: s(r.email, 120) };
  if (!ship.name || !/^[0-9+\-\s]{6,20}$/.test(ship.phone) || ship.address.length < 6) return { ok: false, error: '請填寫收件人姓名、電話同香港地址' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ship.email)) return { ok: false, error: '請填寫有效電郵（用嚟寄確認信）' };
  const slot = Number.isInteger(b?.slot) ? b.slot : null;
  return { ok: true, order: { slot, size, style, extra: outPets.length - 1, pets: outPets, note: s(b?.note, 200), ship, amount: wcAmount(size, style, outPets.length - 1) } };
}
