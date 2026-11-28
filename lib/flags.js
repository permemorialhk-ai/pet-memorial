// 功能開關：true = 暫時鎖住，顯示「即將開放」。日後開放只需要改成 false。
export const COMING_SOON = {
  roof: true,       // 彩虹天台
  temple: true,     // 廟宇付款活動（誦經祈福、長明燈／附薦、祈福等）
  stalls: true,     // 展館外面所有攤位
};
export const TEMPLE_GIFTS = ['bless', 'chant', 'lamp'];
export const isLockedGift = (id) => COMING_SOON.temple && TEMPLE_GIFTS.includes(id);
export const SOON = '即將開放';
