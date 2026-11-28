// 示範模式用的記憶體資料庫（重啟伺服器就會重置；Vercel 上不會持久，只供本機試玩）
import { SLOTS_PER_FLOOR } from './gifts';
const DAY = 864e5;
const g = globalThis;

const NAMES = ['金仔', '小白', '豆豆', 'Lucky', '咪咪', '旺財', 'Coco', '阿黃', '小黑', 'Mochi', '布丁', '糖糖', '妞妞', 'Milo', '花花', '球球', 'Bella', '大寶', '奶茶', 'Max', '啤啤', '麥芽', 'Luna', '包子', '芝士'];
const BY = ['小明', '阿欣', 'Amy', 'Ken', '媽咪', 'Joyce', '阿B', 'Tom'];
const GIFT = ['rose', 'bouquet', 'candle', 'sun', 'f_bone', 'f_ball', 'rose', 'f_fish', 'f_yarn', 'f_cake', 'balloon', 'f_milk'];
const JR = ['今天帶了你最愛的零食去公園，坐在長椅上想起你搖尾巴的樣子。', '整理相簿時又看到你小時候的樣子，忍不住哭了又笑了。', '今天是你離開後的第 30 天，我學會了一個人煮晚飯。', '夢到你跑過來撲進我懷裡，醒來枕頭濕了一片，但心是暖的。', '把你的小碗洗乾淨，放在窗邊曬太陽，好像你還在。'];
const COM = ['愛過就不會消失，牠會一直在你心裡。', '你已經盡力給了牠最好的一生，牠都知道。', '慢慢來，想念的時候就來這裡坐坐，我們都在。', '彩虹橋那邊一定很溫暖，牠在等你。'];
const MSG = ['想你了，今晚的星星特別亮。', '謝謝你陪我走過那些日子。', '在喵星要乖乖吃飯喔。', '我們都很掛念你。', '下輩子還要做一家人。'];

function seed() {
  const SPECIES_OF = (slot) => { const h = ((slot * 2654435761) >>> 0) % 100; return h < 50 ? 'cat' : h < 85 ? 'dog' : h < 93 ? 'rabbit' : 'other'; };
  const pets = [], gifts = [], notes = [];
  let id = 1;
  const r = (() => { let s = 12345; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; })();
  // 每層 120 格：1F、2F 住滿，3F（最高一層）住咗 45 位，加起來有足夠的毛孩住在喵星
  for (const [floor, n] of [[0, 120], [1, 120], [2, 45]]) {
    const used = new Set();
    while (used.size < n) used.add(Math.floor(r() * SLOTS_PER_FLOOR));
    for (const local of used) {
      const slot = floor * SLOTS_PER_FLOOR + local;
      pets.push({ slot, name: NAMES[Math.floor(r() * NAMES.length)], photo_url: null, species: SPECIES_OF(slot), ...(r() < 0.5 ? { born: String(2008 + Math.floor(r() * 10)) + '.0' + (1 + Math.floor(r() * 9)), passed: String(2019 + Math.floor(r() * 7)) + '.1' + Math.floor(r() * 3), epitaph: '你是我生命裡最溫柔的光。' } : {}) });
      if (r() < 0.82) {
        const k = 2 + Math.floor(r() * r() * 12);
        for (let j = 0; j < k; j++) gifts.push({ id: id++, slot, gift: GIFT[Math.floor(r() * GIFT.length)], by: BY[Math.floor(r() * BY.length)], exp: Date.now() + (5 + Math.floor(r() * 55)) * DAY, at: Date.now() - Math.floor(r() * 40 * 3600e3) });
      }
      if (r() < 0.45) notes.push({ id: id++, slot, kind: 'journal', by: BY[Math.floor(r() * BY.length)], body: JR[Math.floor(r() * JR.length)], at: Date.now() - Math.floor(r() * 30 * 3600e3 * (r() < 0.5 ? 1 : 12)) });
      if (r() < 0.35) notes.push({ id: id++, slot, kind: 'message', by: BY[Math.floor(r() * BY.length)], body: COM[Math.floor(r() * COM.length)], at: Date.now() - Math.floor(r() * 5 * 3600e3 * 6) });
      if (r() < 0.5) notes.push({ id: id++, slot, kind: 'message', by: BY[Math.floor(r() * BY.length)], body: MSG[Math.floor(r() * MSG.length)], at: Date.now() - Math.floor(r() * 20) * DAY });
    }
  }
  // 示範用裝飾與點燈：讓榜單、思念之光牆同普通相框有明顯對比
  const gp = (slot, gift, days = 365) => gifts.push({ id: id++, slot, gift, by: BY[Math.floor(r() * BY.length)], exp: Date.now() + days * DAY, at: Date.now() - Math.floor(r() * 20 * 3600e3) });
  pets.filter((p) => p.slot < SLOTS_PER_FLOOR).slice(0, 3).forEach((p, i) => { gp(p.slot, i === 0 ? 'bundle' : 'fr_gold'); for (let k = 0; k < 9 - i * 3; k++) gp(p.slot, k % 3 ? 'candle' : 'bouquet', 30); if (i === 0) gp(p.slot, 'bg_sunset', 36500); else if (i === 1) gp(p.slot, 'bg_cabin', 36500); else gp(p.slot, 'album', 36500); const SH = ['rose','bouquet','candle','snack','toy','rose','snack','toy']; for (let k = 0; k < 11 - i * 2; k++) gp(p.slot, SH[(k * 3 + i) % SH.length], 30); });
  pets.forEach((p, i) => { if (p.slot < SLOTS_PER_FLOOR * 3 && i > 3) { const x = r(); if (x < 0.05) gp(p.slot, 'fr_gold', 36500); else if (x < 0.16) gp(p.slot, 'fr_star', 36500); if (r() < 0.25) gp(p.slot, 'candle', 30); } });
  gifts.filter((g) => g.gift === 'bundle').forEach((g) => { g.wish = 'fr_rainbow|bg_sakura|t2'; });
  const notices = [
    { id: id++, category: 'notice', body: '歡迎來到毛孩紀念島。願每一位毛孩，在這裡被永遠記住。', at: Date.now() - 3600e3 },
    { id: id++, category: 'notice', body: '本週日 19:00 慈愛寶殿舉行集體點燈儀式，歡迎所有家長一同參與。', at: Date.now() - 86400e3 },
    { id: id++, category: 'update', body: '新增「專屬空間」：相框款式、小花園、背景音樂、相簿、悼文頁，只會喺你自己毛孩嘅位置見到。', at: Date.now() - 2 * 86400e3 },
  ];
  return { nextId: id + 100, pets, gifts, notes, notices };
}

if (!g.__petMemorial7) g.__petMemorial7 = seed();
export const store = g.__petMemorial7;
export const prune = () => { store.gifts = store.gifts.filter((x) => x.exp > Date.now()); };
