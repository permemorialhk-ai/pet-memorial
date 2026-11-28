// 對外網址（分享連結、Open Graph）：可用環境變數 NEXT_PUBLIC_SITE_URL 覆寫
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://petmemorialisland.com').replace(/\/$/, '');
export const SITE_SHORT = SITE.replace(/^https?:\/\//, '');
