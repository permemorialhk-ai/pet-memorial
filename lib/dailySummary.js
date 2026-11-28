// R67：每日總結（香港時間晚上 11 點）。只寫數字同毛孩名＋編號，唔寫任何客人聯絡資料。
import { computeStats, hkDayOf } from './stats';
import { mailAdmin, gmStatsUrl, pad4, hkd } from './notify';

export async function buildSummary(nowMs = Date.now()) {
  const s = await computeStats('today', nowMs), c = s.cards, day = hkDayOf(nowMs);
  const subject = `📊 今日：訪客 ${c.visitors}・新毛孩 ${c.newPets}・蠟燭 ${c.candles}・獻花 ${c.flowers}・分享 ${c.shares}・收入 ${hkd(c.revenue * 100)}・新意見 ${c.feedback} 則・新綁定帳戶 ${c.newBinds}`;
  const list = s.newPetList.slice(0, 50);
  const lines = [
    `📅 ${day}（香港時間）`,
    `訪客 ${c.visitors}　新毛孩 ${c.newPets}　蠟燭 ${c.candles}　獻花 ${c.flowers}　分享 ${c.shares}`,
    `付款訂單 ${c.orders}　收入 ${hkd(c.revenue * 100)}　新意見 ${c.feedback} 則　新綁定帳戶 ${c.newBinds}`,
    list.length ? `🐾 今日新毛孩：${list.map((p) => `${p.name || '毛孩'} #${pad4(p.slot)}`).join('、')}${s.newPetList.length > list.length ? ` …等 ${s.newPetList.length} 隻` : ''}` : '🐾 今日冇新毛孩',
    c.feedback ? '意見內容請登入 GM 後台查看。' : '',
  ].filter(Boolean);
  return { subject, lines, link: gmStatsUrl(), linkText: '打開 GM 數據頁', stats: s };
}
export async function sendDailySummary(nowMs = Date.now()) {
  const m = await buildSummary(nowMs);
  const r = await mailAdmin({ subject: m.subject, lines: m.lines, link: m.link, linkText: m.linkText });
  return { ...r, subject: m.subject };
}
