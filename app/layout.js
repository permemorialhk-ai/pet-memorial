import { homeMetadata } from '../lib/homeMeta';
export const metadata = homeMetadata;   // R52：預設分享預覽（首頁同冇特定毛孩嘅頁面）；毛孩頁 /[id] 自己覆寫
// 手機：禁止成個網頁被兩指／輸入框放大（3D 鏡頭拉近拉遠由 3D 畫布自己處理）
export const viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: 'cover' };
import RefCapture from './RefCapture';
import { Analytics } from '@vercel/analytics/next';   // R67：Vercel Web Analytics（流量、來源、裝置）；需要喺 Vercel 後台開啟 Analytics 先會有數據
export default function RootLayout({ children }) {
  return (<html lang="zh-HK"><body style={{ margin: 0, background: '#150d07' }}><RefCapture />{children}<Analytics /></body></html>);
}
