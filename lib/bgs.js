// 背景目錄（第二十一輪）：id、名、分類、是否動態、舊 shader 家族（展示櫃小格用：0 無／1 草地／2 黃昏／3 櫻花／4 星夜／5 暖爐）
// 全部由 lib/bgArt.js 用 canvas 自己畫成柔和水彩／插畫風，冇用任何外部圖片。
export const BG_GROUPS = ['自然', '海與天', '溫暖家居', '夢幻', '節日', '動態背景'];
export const BGS = [
  // 自然
  ['bg_grass', '陽光草地', 0, 1], ['bg_dew', '清晨露珠', 0, 1], ['bg_sakura', '櫻花樹下', 0, 3], ['bg_sunflower', '向日葵田', 0, 1], ['bg_lavender', '薰衣草田', 0, 3],
  ['bg_bamboo', '竹林小徑', 0, 1], ['bg_maple', '楓葉山谷', 0, 2], ['bg_dandelion', '蒲公英草坡', 0, 1], ['bg_lake', '山中湖畔', 0, 1], ['bg_cloudsea', '雲海山頂', 0, 1],
  // 海與天
  ['bg_sunset', '黃昏海邊', 1, 2], ['bg_moonbay', '月光海灣', 1, 4], ['bg_beach', '陽光沙灘', 1, 1], ['bg_coral', '珊瑚海底', 1, 4], ['bg_aboveclouds', '雲朵之上', 1, 1],
  ['bg_rainbowend', '彩虹盡頭', 1, 1], ['bg_night', '星空草原', 1, 4], ['bg_galaxy', '銀河之間', 1, 4], ['bg_aurorasnow', '極光雪原', 1, 4], ['bg_meteor', '流星夜空', 1, 4],
  // 溫暖家居
  ['bg_cabin', '暖爐小屋', 2, 5], ['bg_window', '陽光窗台', 2, 5], ['bg_livingroom', '木屋客廳', 2, 5], ['bg_blanket', '毛毯沙發', 2, 5], ['bg_study', '書房一角', 2, 5],
  ['bg_bench', '花園長椅', 2, 1], ['bg_florist', '小花店', 2, 3], ['bg_cafe', '咖啡店窗邊', 2, 5],
  // 夢幻
  ['bg_pastel', '粉彩夢境', 3, 3], ['bg_goldcloud', '金色雲端', 3, 2], ['bg_stairs', '光之樓梯', 3, 2], ['bg_angelgarden', '天使花園', 3, 3], ['bg_bubbles', '泡泡世界', 3, 1], ['bg_candytown', '糖果小鎮', 3, 3],
  // 節日
  ['bg_xsnow', '下雪聖誕', 4, 4], ['bg_xwindow', '聖誕窗景', 4, 5], ['bg_xred', '紅金聖誕', 4, 5], ['bg_midautumn', '中秋月夜', 4, 4], ['bg_cnylantern', '新年燈籠', 4, 5], ['bg_spring', '春日花海', 4, 3],
  // 動態（HK$48）
  ['bg_d_sakura', '飄落櫻花', 5, 3, 1], ['bg_d_snow', '緩緩落雪', 5, 4, 1], ['bg_d_firefly', '螢火蟲之夜', 5, 4, 1], ['bg_d_meteor', '流星雨', 5, 4, 1], ['bg_d_aurora', '極光流動', 5, 4, 1], ['bg_d_wave', '海浪輕拍', 5, 2, 1],
].map(([id, name, g, fam, dyn]) => ({ id, name, group: BG_GROUPS[g], fam, dyn: !!dyn }));
// 邀請限定背景（第三十九輪）：只可以靠邀請獲得，唔可以購買，唔入商店目錄（BGS），開幕免費期都唔包括
export const INVITE_BGS = [
  ['bg_inv_dawn', '晨光小路', 1], ['bg_inv_stars', '星星田野', 4], ['bg_inv_study', '暖燈書房', 5],
  ['bg_inv_sea', '海風陽台', 1], ['bg_inv_cloud', '雲上花園', 3], ['bg_inv_rain', '雨後彩虹', 1],
].map(([id, name, fam]) => ({ id, name, group: '邀請限定', fam, dyn: false, invite: true }));
export const INVITE_BG_IDS = INVITE_BGS.map((b) => b.id);
export const SHOP_BG_IDS = BGS.map((b) => b.id);                 // 可購買（商店／套餐）
export const BG_IDS = [...SHOP_BG_IDS, ...INVITE_BG_IDS];        // 所有可用作靈位背景嘅 id
export const bgOf = (id) => BGS.find((b) => b.id === id) || INVITE_BGS.find((b) => b.id === id);
