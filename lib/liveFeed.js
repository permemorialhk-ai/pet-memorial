// 前端「模擬即時訪客動態」：每隔數秒隨機產生一則點燈／獻花／留言動態（純前端，唔會寫入資料庫）。
// 要關閉：把 SIM.enabled 改成 false，或者在 .env 設定 NEXT_PUBLIC_SIM_VISITORS=0。
export const SIM = {
  enabled: process.env.NEXT_PUBLIC_SIM_VISITORS !== '0',
  label: '模擬動態',                       // 顯示喺 LIVE 標籤，誠實標明係示意訪客
  minMs: 3200, maxMs: 6800,
};
const HANDLES = ['mavis_cat', 'aiko_dog', '小花媽咪', 'ken_lee88', 'bunny.mom', 'Joyce_HK', 'tom_n_coco', 'luna.paws', 'sam_wong', '阿B', 'milo_daddy', 'yuki.neko', 'chloe_1987', '糖糖嘅姐姐', 'max.and.me', 'paws_forever'];
const PETS = ['Mochi', '金仔', '小白', '豆豆', 'Lucky', '咪咪', '旺財', 'Coco', '布丁', 'Luna'];
const ACTS = [
  { k: 'lamp',   w: 3, icon: '🪔', t: (u, p) => `用戶 @${u} 剛剛為 ${p} 點亮咗長明燈` },
  { k: 'candle', w: 5, icon: '🕯️', t: (u, p) => `用戶 @${u} 為 ${p} 點亮咗一盞思念蠟燭` },
  { k: 'flower', w: 5, icon: '🌹', t: (u, p) => `用戶 @${u} 向 ${p} 獻上咗一束鮮花` },
  { k: 'msg',    w: 3, icon: '💌', t: (u, p) => `用戶 @${u} 喺 ${p} 嘅留言簿留下咗一句話` },
  { k: 'visit',  w: 3, icon: '👣', t: (u) => `用戶 @${u} 剛剛進入紀念大廳` },
  { k: 'deco',   w: 1, icon: '👑', t: (u, p) => `用戶 @${u} 為 ${p} 解鎖咗黃金流光邊框` },
];
const TOTAL = ACTS.reduce((n, a) => n + a.w, 0);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
let seq = 0;
export function makeEvent(petNames = []) {
  let r = Math.random() * TOTAL, act = ACTS[0];
  for (const a of ACTS) { if ((r -= a.w) < 0) { act = a; break; } }
  const names = petNames.length ? petNames : PETS;
  return { id: 'sim' + ++seq + '_' + Date.now(), kind: act.k, icon: act.icon, text: act.t(pick(HANDLES), pick(names)), at: Date.now(), sim: true };
}
export const ownEvent = (icon, text) => ({ id: 'me' + ++seq + '_' + Date.now(), kind: 'own', icon, text, at: Date.now(), sim: false });
