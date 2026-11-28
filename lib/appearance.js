// 外觀隨機化：由字串 seed（玩家 id / NPC 編號）決定性生成，所有瀏覽器見到同一個人外觀一致。
const SKINS = ['#ffe0bd', '#f6cfa3', '#e8b98a', '#d39b6b', '#b87a4c', '#8d5a3a'];
const SHIRTS = ['#f0a04b', '#e0607e', '#5b9bd5', '#6bbf8a', '#b07ad9', '#e8c547', '#4fb3b3', '#d9694a', '#7a8cc4', '#c9c9d4'];
const HAIRS = ['#2a1a10', '#6b3a18', '#a8692a', '#d8b46a', '#3a3a44', '#8a3a2a', '#c9c2b8'];
const NAMES = ['小花媽咪', '阿豪', 'Mandy', '糖糖爸爸', '阿欣', 'Kenny', '豆豆媽', '小明', 'Joyce', '阿B', '太陽花', 'Tom', 'Winnie', '阿傑', '咪咪媽', 'Ivy', '大寶', 'Chris', '阿嬌', 'Ming', '細細粒', 'Sandy', '旺旺爸', 'Cherry'];
function h32(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let s = h32(String(seed)) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function lookFor(seed) {
  const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)];
  const w = 0.88 + r() * 0.3, hgt = 0.9 + r() * 0.22;                 // 胖瘦／高矮
  return { skin: pick(SKINS), body: pick(SHIRTS), hair: r() < 0.1 ? null : pick(HAIRS), w, h: hgt, head: 0.92 + r() * 0.2 };
}
export const npcName = (i) => NAMES[i % NAMES.length];
export const shuffledNames = () => { const a = NAMES.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };   // R60：每次入場隨機次序（不重複）
