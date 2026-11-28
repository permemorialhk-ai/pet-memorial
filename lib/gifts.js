import { BGS, BG_IDS, SHOP_BG_IDS, INVITE_BGS, INVITE_BG_IDS, bgOf } from './bgs';
// 禮物目錄：前端顯示與後端收費共用同一份。價錢單位：港幣「分」（1499 = HK$14.99）
// 20 層樓，每層 120 個貼牆展示櫃，共 2400 個位置（資料庫 check 上限 3360，不需要改 SQL）
export const FLOORS = 20;
export const SLOTS_PER_FLOOR = 120;
// 樓層（R57）：電梯顯示 OPEN_FLOORS 層；1F、2F 一開始就開放，之後「上一層住滿七成」先解鎖下一層。
// 想加樓層：改 OPEN_FLOORS（最大 FLOORS）。想改門檻：改 BASE_FLOORS／UNLOCK_RATIO。
export const OPEN_FLOORS = 10;
export const BASE_FLOORS = 2;
export const UNLOCK_RATIO = 0.7;
export const unlockNeed = () => Math.ceil(SLOTS_PER_FLOOR * UNLOCK_RATIO);   // 84 格
export function openFloorsOf(counts) {
  const c = counts || [], top = Math.min(FLOORS, OPEN_FLOORS); let n = Math.min(BASE_FLOORS, top);
  while (n < top && (c[n - 1] || 0) >= unlockNeed()) n++;
  return n;
}
export const MAX_SLOT = FLOORS * SLOTS_PER_FLOOR - 1;   // 2399（supabase.sql 的 check 是 0–3359，足夠）
export const floorOf = (slot) => Math.floor(slot / SLOTS_PER_FLOOR);
export const CAB_SIZE = 20;                                   // 每個「靈位櫃」20 格 → 每層 6 個櫃（A–F）
export const slotPlace = (slot) => { const i = slot % SLOTS_PER_FLOOR; return `${floorOf(slot) + 1}F 靈位櫃 ${'ABCDEFGHIJKLMNOP'[Math.floor(i / CAB_SIZE)]}・第 ${(i % CAB_SIZE) + 1} 格`; };
export const slotLabel = (slot) => String(slot + 1).padStart(4, '0');   // slot 0 → 編號 0001

export const FLOOR_INFO = [
  { n: '1F', name: '初見長廊', accent: '#ffb85c' },
  { n: '2F', name: '靜謐草原', accent: '#9be3a8' },
  { n: '3F', name: '珍珠海岸', accent: '#8fd8e8' },
  { n: '4F', name: '星河長廊', accent: '#8fb4ff' },
  { n: '5F', name: '花語長廊', accent: '#ff8fb8' },
  { n: '6F', name: '陽光長廊', accent: '#ffd84a' },
  { n: '7F', name: '暖心長廊', accent: '#ff9a6b' },
  { n: '8F', name: '彩虹橋', accent: '#ff7a9c' },
  { n: '9F', name: '小小燈籠', accent: '#ffa24a' },
  { n: '10F', name: '月光花園', accent: '#b9a8ff' },
  { n: '11F', name: '雲端漫步', accent: '#a8d4ff' },
  { n: '12F', name: '螢火森林', accent: '#a8e86a' },
  { n: '13F', name: '晨曦海灣', accent: '#ffc08a' },
  { n: '14F', name: '蒲公英田', accent: '#f3e26b' },
  { n: '15F', name: '銀河渡口', accent: '#7a8fff' },
  { n: '16F', name: '楓葉小徑', accent: '#ff8a4a' },
  { n: '17F', name: '雪絨山丘', accent: '#cfe6ff' },
  { n: '18F', name: '貓薄荷園', accent: '#7ad8a8' },
  { n: '19F', name: '迴音山谷', accent: '#c0a0e0' },
  { n: '20F', name: '天堂長廊', accent: '#c7a8ff' },
];

// 目錄（第十八輪）：價錢單位＝港幣「分」。days＝展示日數（永久＝36500）；
// kind：frame 相框款式 · bg 背景 · opt 購買時要揀選項（bgm 揀曲、bundle 揀相框＋背景＋曲）· fest 節日限定（只喺節日前後 2 星期上架）
// owner：只限毛孩主人；species：按貓狗自動顯示不同模型；hidden：暫不上架
const PERM = 36500;
// 免費小禮物：[id, 名, 圖示, 類]
export const FREE_LIST = [
  ['f_bone', '骨頭零食', '🦴', 'food'], ['f_can', '罐罐', '🥫', 'food'], ['f_fish', '小魚乾', '🐟', 'food'], ['f_meatbone', '肉骨頭', '🍖', 'food'], ['f_cheese', '芝士', '🧀', 'food'], ['f_cookie', '餅乾', '🍪', 'food'],
  ['f_carrot', '紅蘿蔔', '🥕', 'food'], ['f_milk', '一碗牛奶', '🥛', 'food'], ['f_apple', '蘋果', '🍎', 'food'], ['f_berry', '士多啤梨', '🍓', 'food'], ['f_egg', '雞蛋', '🥚', 'food'], ['f_cake', '蛋糕仔', '🎂', 'food'],
  ['f_icecream', '雪糕筒', '🍦', 'food'], ['f_avocado', '牛油果', '🥑', 'food'], ['f_honey', '蜜糖罐', '🍯', 'food'],
  ['f_ball', '波波', '⚽', 'toy'], ['f_tennis', '網球', '🎾', 'toy'], ['f_squeak', '啤啤熊', '🧸', 'toy'], ['f_yarn', '毛線球', '🧶', 'toy'], ['f_mouse', '玩具老鼠', '🐭', 'toy'], ['f_duck', '小黃鴨', '🦆', 'toy'],
  ['f_frisbee', '飛碟', '🥏', 'toy'], ['f_wand', '逗貓棒', '🎣', 'toy'], ['f_rope', '繩結玩具', '🪢', 'toy'], ['f_box', '紙箱', '📦', 'toy'], ['f_chew', '咬咬骨', '🦴', 'toy'],
];
// 獻花（免費，每人每日 1 次）：id、名
export const FLOWER_LIST = [['fl_chrys', '白菊'], ['fl_rose', '白玫瑰'], ['fl_carn', '粉色康乃馨'], ['fl_daisy', '小雛菊']];
export const isFlower = (id) => String(id).startsWith('fl_');
export const isCandleLight = (id) => id === 'cd';
export const isFreeGift = (id) => String(id).startsWith('f_');
export const isDailyFree = (id) => isFreeGift(id) || isFlower(id) || isCandleLight(id);   // 每人每日免費、由 /api/free 處理
export const GIFTS = [
  // —— 免費小禮物（2D 圖示；每位訪客對每隻毛孩每日 1 份；喺相框前小木架展示 7 日；唔顯示送禮人名字；計入「收到 X 份思念」）——
  ...FREE_LIST.map(([id, name, ic, kind]) => ({ id, tab: 'free', free: true, kind2: kind, name, icon: ic, price: 0, days: 7 })),
  // —— 付費特別禮物（展示 30 日，相框旁顯示送禮人名字）——
  { id: 'rose',    tab: 'special', name: '白玫瑰',   price: 1000, days: 30, desc: '一枝潔白玫瑰。' },
  { id: 'crane',   tab: 'special', name: '紙鶴',     price: 1200, days: 30, desc: '一隻摺紙鶴，帶著祝福。' },
  { id: 'bouquet', tab: 'special', name: '小花束',   price: 2800, days: 30, desc: '用牛皮紙包起嘅小花束。' },
  { id: 'sun',     tab: 'special', name: '向日葵',   price: 1800, days: 30, desc: '一朵向著陽光嘅向日葵。' },
  { id: 'balloon', tab: 'special', name: '愛心氣球', price: 1800, days: 30, desc: '一個紅色愛心氣球。' },
  { id: 'star',    tab: 'special', name: '星星',     price: 2200, days: 30, desc: '一顆會發光嘅小星星。' },
  { id: 'rainbow', tab: 'special', name: '彩虹',     price: 2200, days: 30, desc: '一道小小彩虹。' },
  { id: 'angel',   tab: 'special', name: '天使翼',   price: 2800, days: 30, desc: '一對潔白嘅天使翼。' },
  { id: 'halo',    tab: 'special', name: '金色光環', price: 2800, days: 30, desc: '一個發光嘅金色光環。' },
  { id: 'crown',   tab: 'special', name: '小皇冠',   price: 2800, days: 30, desc: '一頂小小金皇冠。' },
  { id: 'starlights', tab: 'special', name: '星星燈串', price: 2800, days: 30, desc: '一串暖黃星星小燈。' },
  { id: 'candle',  tab: 'special', name: '長明燭（亮 1 年）', price: 6800, days: 365, desc: '燭光喺靈位亮足 1 年。' },
  { id: 'skylantern', tab: 'roof', wish: true, hidden: true, name: '天燈', price: 3800, days: 30, desc: '天台開放後先上架。' },
  // —— B. 主人升級（只限毛孩主人；一次付款永久有效）——
  { id: 'fr_wood',    tab: 'owner', kind: 'frame', owner: true, name: '原木暖光框',   price: 3800, days: PERM, desc: '溫潤原木邊框，帶一圈暖黃燈光。' },
  { id: 'fr_gold',    tab: 'owner', kind: 'frame', owner: true, name: '金邊典雅框',   price: 3800, days: PERM, desc: '鍍金雕邊，典雅莊重。' },
  { id: 'fr_flower',  tab: 'owner', kind: 'frame', owner: true, name: '白色花藝框',   price: 3800, days: PERM, desc: '白色框邊點綴小花。' },
  { id: 'fr_star',    tab: 'owner', kind: 'frame', owner: true, name: '星空框',       price: 3800, days: PERM, desc: '深藍框邊綴滿細星光。' },
  { id: 'fr_rainbow', tab: 'owner', kind: 'frame', owner: true, name: '彩虹框',       price: 3800, days: PERM, desc: '七彩彩虹框邊。' },
  { id: 'bgm',   tab: 'owner', kind: 'opt', owner: true, name: '背景音樂',   price: 2800, days: PERM, desc: '5 首音樂盒名曲揀一首（可試聽 10 秒），打開靈位頁面時播放。' },
  { id: 'album', tab: 'owner', owner: true, name: '回憶相簿',   price: 6800, days: PERM, desc: '最多 50 張相，訪客撳相框可以睇。' },
  { id: 'story', tab: 'owner', owner: true, name: '生平故事頁', price: 3800, days: PERM, desc: '長篇悼文加時間線。' },
  // —— C. 永久紀念套餐 ——
  { id: 'bundle', tab: 'bundle', kind: 'opt', owner: true, name: '永久紀念套餐', price: 19800, days: PERM, was: 26800,
    desc: '任選相框 1 款＋背景 1 款、背景音樂、回憶相簿、生平故事頁、長明燭 1 年。' },
  // —— 節日限定（節日前後 2 星期上架；展示 30 日）——
  { id: 'wreath', tab: 'fest', fest: 'xmas',      name: '聖誕花圈', price: 2800, days: 30, desc: '綠色花圈配紅蝴蝶結。' },
  { id: 'tree',   tab: 'fest', fest: 'xmas',      name: '聖誕樹',   price: 2800, days: 30, desc: '一棵掛滿小燈嘅聖誕樹。' },
  { id: 'snowman',tab: 'fest', fest: 'xmas',      name: '雪人',     price: 2200, days: 30, desc: '一個圓滾滾嘅雪人。' },
  { id: 'ginger', tab: 'fest', fest: 'xmas',      name: '薑餅人',   price: 1800, days: 30, desc: '一隻薑餅人。' },
  { id: 'stocking', tab: 'fest', fest: 'xmas',    name: '聖誕襪',   price: 1800, days: 30, desc: '一隻紅色聖誕襪。' },
  { id: 'xmaspack', tab: 'fest', fest: 'xmas',    name: '聖誕套裝（樹＋花圈＋燈串）', price: 4800, days: 30, desc: '聖誕樹、花圈同彩色燈串一次擁有。' },
  { id: 'lantern',tab: 'fest', fest: 'midautumn', name: '兔仔燈籠', price: 2800, days: 30, desc: '一盞兔仔造型小燈籠。' },
  { id: 'mooncake',tab: 'fest', fest: 'midautumn',name: '月餅',     price: 1800, days: 30, desc: '一個蓮蓉月餅。' },
  { id: 'chrys',  tab: 'fest', fest: 'qingming',  name: '白菊花束', price: 1800, days: 30, desc: '一束白菊花。' },
  { id: 'fai',    tab: 'fest', fest: 'cny',       name: '新年揮春', price: 1800, days: 30, desc: '紅底金字揮春。' },
  { id: 'mandarin',tab: 'fest', fest: 'cny',      name: '桔仔',     price: 2200, days: 30, desc: '一盆結滿桔仔嘅小桔樹。' },
  // —— 背景（任何訪客都可以送；永久保留）——
  ...BGS.map((b) => ({ id: b.id, tab: 'bg', kind: 'bg', bgGroup: b.group, dyn: b.dyn, name: b.name, price: b.dyn ? 4800 : 2800, days: PERM, desc: b.dyn ? '帶輕微動畫嘅動態背景。' : '柔和水彩插畫風背景。' })),
  // —— 裝飾（任何訪客都可以送；展示 30 日；燈串／邊框圍住靈位框，吊飾掛喺頂部）——
  { id: 'xlights',  tab: 'deco', name: '彩色聖誕燈串', price: 2800, days: 30, desc: '五彩小燈圍住靈位框。', ic: '🎄' },
  { id: 'wlights',  tab: 'deco', name: '暖白星星燈串', price: 2800, days: 30, desc: '暖白星星小燈圍住靈位框。', ic: '✨' },
  { id: 'garland',  tab: 'deco', name: '花環邊框',     price: 2800, days: 30, desc: '花同葉編成嘅邊框。', ic: '💐' },
  { id: 'bunting',  tab: 'deco', name: '小彩旗',       price: 1800, days: 30, desc: '一排小彩旗掛喺靈位頂部。', ic: '🚩' },
  { id: 'dried',    tab: 'deco', name: '乾花吊飾',     price: 2200, days: 30, desc: '乾花束吊喺靈位頂部。', ic: '🌾' },
  { id: 'chime',    tab: 'deco', name: '風鈴',         price: 2200, days: 30, desc: '一串小風鈴。', ic: '🎐' },
  { id: 'cloud',    tab: 'deco', name: '雲朵吊飾',     price: 2200, days: 30, desc: '軟綿綿嘅雲朵吊飾。', ic: '☁️' },
  { id: 'butterfly',tab: 'deco', name: '蝴蝶群',       price: 2800, days: 30, desc: '幾隻彩色蝴蝶喺框邊飛舞。', ic: '🦋' },
  // —— E. 實體服務（即將開放）——
  { id: 'lamp', tab: 'temple', name: '道觀代點燈', price: 12800, days: 365, desc: '道觀代點長明燈，完成後私人傳相片或影片通知。' },
];
export const FRAME_IDS = ['fr_wood', 'fr_gold', 'fr_flower', 'fr_star', 'fr_rainbow'];
export { BG_IDS, SHOP_BG_IDS, BGS, INVITE_BGS, INVITE_BG_IDS, bgOf };
export const DECO_ITEMS = ['xlights', 'wlights', 'garland', 'bunting', 'dried', 'chime', 'cloud', 'butterfly'];
export const TRACKS = ['晚安搖籃', '小星星', '午後微光', '永遠陪伴', '溫柔祈願'];   // 5 首音樂盒（真實音色錄音樣本預先渲染，public/music/t1..t5；舊 t1..t5 購買自動對應新曲）
// ---- 節日上架：節日當日前後 14 日（香港日期）----
const FEST_DATES = {
  qingming:  ['2026-04-05', '2027-04-05', '2028-04-04', '2029-04-04', '2030-04-05', '2031-04-05'],
  midautumn: ['2026-09-25', '2027-09-15', '2028-10-03', '2029-09-22', '2030-09-12', '2031-10-01'],
  xmas:      ['2026-12-25', '2027-12-25', '2028-12-25', '2029-12-25', '2030-12-25', '2031-12-25'],
  cny:       ['2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03', '2031-01-23', '2032-02-11'],
};
export const FEST_NAME = { qingming: '清明', midautumn: '中秋', xmas: '聖誕', cny: '農曆新年' };
export function festActive(fest, now = Date.now()) {
  const t = Date.parse(new Date(now + 8 * 3600e3).toISOString().slice(0, 10) + 'T00:00:00Z');
  return (FEST_DATES[fest] || []).some((d) => Math.abs(Date.parse(d + 'T00:00:00Z') - t) <= 14 * 864e5);
}
// 現時可顯示／可買嘅項目（festOverride：測試用，例如 ?fest=xmas）
export const giftsOn = (tab, { roofOpen = false, fest = null } = {}) => GIFTS.filter((g) => g.tab === tab && (!g.hidden || (g.id === 'skylantern' && roofOpen)) && (!g.fest || g.fest === fest || festActive(g.fest)));
// 按毛孩種類揀模型：snack/toy → 實際模型 key
export const propKey = (id, species) => (id === 'snack' ? (species === 'cat' ? 'snackcat' : 'snackdog') : id === 'toy' ? (species === 'cat' ? 'toywand' : 'toyball') : id);
// 由該位毛孩嘅禮物列（{gift, wish?, exp, at}）計出專屬配置
export function ownerCfg(rows) {
  const c = { frame: '', bg: '', track: '', album: false, story: false, longCandle: false, owned: [], ownedFrames: [], decos: [] };
  const sorted = [...(rows || [])].sort((a, b) => (a.id || 0) - (b.id || 0));
  let pick = null, fpick = null;
  for (const r of sorted) {
    if (FRAME_IDS.includes(r.gift)) { fpick = null; c.frame = r.gift; if (!c.ownedFrames.includes(r.gift)) c.ownedFrames.push(r.gift); }
    else if (r.gift === 'framepick') fpick = FRAME_IDS.includes(r.wish) ? r.wish : null;
    else if (BG_IDS.includes(r.gift)) { pick = null; c.bg = r.gift; if (!c.owned.includes(r.gift)) c.owned.push(r.gift); }
    else if (r.gift === 'bgpick') pick = BG_IDS.includes(r.wish) ? r.wish : '';
    else if (DECO_ITEMS.includes(r.gift) && (r.exp == null || r.exp > Date.now())) { if (!c.decos.includes(r.gift)) c.decos.push(r.gift); }
    else if (r.gift === 'xmaspack' && (r.exp == null || r.exp > Date.now())) { for (const d of ['xlights']) if (!c.decos.includes(d)) c.decos.push(d); }
    else if (r.gift === 'bgm') c.track = r.wish || 't1';
    else if (r.gift === 'album') c.album = true;
    else if (r.gift === 'story') c.story = true;
    else if (r.gift === 'bundle') { const [f, b, t] = String(r.wish || '').split('|'); if (FRAME_IDS.includes(f)) { fpick = null; c.frame = f; if (!c.ownedFrames.includes(f)) c.ownedFrames.push(f); } if (BG_IDS.includes(b)) { pick = null; c.bg = b; if (!c.owned.includes(b)) c.owned.push(b); } c.track = t || 't1'; c.album = c.story = true; if ((r.at || 0) + 365 * 864e5 > Date.now()) c.longCandle = true; }
  }
  if (pick === '') c.bg = ''; else if (pick && c.owned.includes(pick)) c.bg = pick;
  if (fpick && c.ownedFrames.includes(fpick)) c.frame = fpick;
  return c;
}
// 購買選項驗證（伺服器同前端共用）：回傳清理後字串，錯誤回傳 null
export function cleanOpt(id, v) {
  const s = String(v ?? '').trim();
  if (id === 'bgm') return /^t[1-5]$/.test(s) ? s : null;
  if (id === 'bundle') { const [f, b, t] = s.split('|'); return FRAME_IDS.includes(f) && SHOP_BG_IDS.includes(b) && /^t[1-5]$/.test(t) ? s : null; }
  return '';
}
// 宗教服務（禮拜堂／廟宇專屬）：唔接受支付寶；其他所有商品照常接受
export const isReligious = (g) => !!g && (g.tab === 'dlc' || g.tab === 'temple' || !!g.where);
export const WISH_MAX = 60;   // 祈福內容字數上限
export const cleanWish = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, WISH_MAX);
export const daysOf = (id) => giftById(id)?.days || 30;
export const QUOTES = [
  '愛從未離開，只是換了一種方式陪伴。',
  '你曾是我生命中最溫暖的光。',
  '牠不在身邊，卻在每一個回憶裡。',
  '願你在彩虹橋的另一端，毛髮柔軟、陽光溫暖。',
  '謝謝你教會我，什麼叫做無條件的愛。',
  '腳印留在泥土上，也留在我心上。',
  '下一次相遇，我一定第一個認出你。',
  '星星亮起的夜晚，我知道是你在看著我。',
  '你走得很輕，卻在我心裡踩出了最深的腳印。',
  '在喵星，沒有病痛，只有無盡的草地與陽光。',
];
export const quoteOf = (slot) => QUOTES[(slot * 7 + 3) % QUOTES.length];
export const giftById = (id) => GIFTS.find((g) => g.id === id);
export const SHELF_MAX = 12;   // 每格最多展示 12 件供品
export const money = (cents) => 'HK$' + (cents / 100).toFixed(2);

// ---- 專屬升級等級（只作榜單／名牌顏色用）----
export const DECO_IDS = [...FRAME_IDS, ...BG_IDS, ...DECO_ITEMS, 'bgpick', 'framepick'];
export const SPACE_IDS = ['bgm', 'album', 'story'];
export const LIGHT_IDS = { candle: 1, lamp: 10 };   // 點燈分數
export const DECO_LEVELS = [
  { lv: 0, name: '基本木相框', short: '', color: '#b9a58a', blurb: '免費基本相框' },
  { lv: 1, name: '精選相框', short: '精選', color: '#c8d4e8', blurb: '已升級相框或背景' },
  { lv: 2, name: '典藏相框', short: '典藏', color: '#f0c25a', blurb: '相框＋背景' },
  { lv: 3, name: '永久紀念', short: '永久', color: '#9be8ff', blurb: '永久紀念套餐' },
];
export function decoLevel(ids) {
  const s = ids instanceof Set ? ids : new Set(ids);
  if (s.has('bundle')) return 3;
  const f = FRAME_IDS.some((x) => s.has(x)), b = BG_IDS.some((x) => s.has(x));
  return f && b ? 2 : f || b ? 1 : 0;
}
export const lightsOf = (list) => list.reduce((n, g) => n + (LIGHT_IDS[g.gift] ? 1 : 0), 0);

/** 第二十輪：把一隻毛孩嘅禮物列（{gift, by, at}）按款式疊埋：[{ id, free, n, names:[最近 ≤2 個不同送禮人（只限付費禮物）], at }]，最新喺前 */
export function groupGifts(rows) {
  const m = new Map();
  for (const g of rows || []) {
    const c = giftById(g.gift); if (!c || !['free', 'special', 'fest'].includes(c.tab)) continue;
    const e = m.get(c.id) || { id: c.id, free: !!c.free, n: 0, names: [], at: 0 };
    e.n++; e.at = Math.max(e.at, g.at || g.id || 0); m.set(c.id, e);
  }
  const out = [...m.values()];
  for (const e of out) {
    if (e.free) continue;
    const seen = []; (rows || []).filter((g) => g.gift === e.id).sort((a, b) => (b.at || b.id || 0) - (a.at || a.id || 0)).forEach((g) => { const n = (g.by || '').trim(); if (n && !seen.includes(n) && seen.length < 2) seen.push(n); });
    e.names = seen;
  }
  return out.sort((a, b) => b.at - a.at);
}

// ---- 蠟燭／獻花總數（靈位、今日掛念畫架、分享卡、底部工具列徽章共用同一個算法）----
export const candleCount = (rows) => (rows || []).filter((g) => g.gift === 'cd').length;
export const flowerCount = (rows) => (rows || []).filter((g) => isFlower(g.gift)).length;
// 分級：1–9 → 0、10–49 → 1、50–199 → 2、200+ → 3
export const tierOf = (n) => (n >= 200 ? 3 : n >= 50 ? 2 : n >= 10 ? 1 : 0);
