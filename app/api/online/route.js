import { onlineCounts } from '../../../lib/online';
export const dynamic = 'force-dynamic';
// 回傳伺服器時間 + 虛擬在線人數；前端用 now 校正本機時鐘，之後用同一條公式本地計算
export async function GET() {
  const now = Date.now();
  return Response.json({ now, ...onlineCounts(now) }, { headers: { 'Cache-Control': 'no-store' } });
}
