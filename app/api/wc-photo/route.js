import { store } from '../../../lib/demoStore';
export const dynamic = 'force-dynamic';
// 只供示範模式：讀返記憶體入面上載咗嘅相
export async function GET(req) {
  const b = store.wcPhotos?.get(new URL(req.url).searchParams.get('id') || '');
  return b ? new Response(b, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' } }) : new Response('not found', { status: 404 });
}
