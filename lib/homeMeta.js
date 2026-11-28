// R52：首頁同所有冇特定毛孩嘅頁面共用嘅分享預覽（Open Graph / Twitter Card）。由伺服器輸出喺 HTML <head>。
import { SITE } from './site';
const TITLE = '毛孩紀念島｜送牠上島，我哋一齊記得';
const DESC = '為你掛住嘅毛孩留一個位。點一支蠟燭、獻一束花，永遠免費。';
const IMG = `${SITE}/og-home.png`;
export const homeMetadata = {
  metadataBase: new URL(SITE),
  title: TITLE,
  description: DESC,
  openGraph: { title: TITLE, description: DESC, url: SITE, siteName: '毛孩紀念島', type: 'website', locale: 'zh_HK', images: [{ url: IMG, width: 1200, height: 630, alt: '毛孩紀念島' }] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC, images: [IMG] },
};
