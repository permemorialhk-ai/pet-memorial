import { notFound } from 'next/navigation';
import { petBySlot } from '../../lib/petInfo';
import { SITE } from '../../lib/site';
import Go from './Go';
export const dynamic = 'force-dynamic';

// petmemorialisland.com/0002 → 該毛孩分享頁：有 Open Graph 標籤（WhatsApp／Facebook／Threads 預覽），瀏覽器會自動進入館內
const slotOf = (id) => (/^\d{1,4}$/.test(id) ? parseInt(id, 10) - 1 : -1);
export async function generateMetadata({ params, searchParams }) {
  const { id } = await params, sp = (await searchParams) || {}, r = String(sp.r || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  const pet = await petBySlot(slotOf(id));
  if (!pet) return {};   // 搵唔到毛孩：沿用 layout 預設分享預覽
  const url = `${SITE}/${String(id).padStart(4, '0')}${r ? '?r=' + r : ''}`, st = /^(warm|cream|night|flower)$/.test(String(sp.st || '')) ? String(sp.st) : '', img = `${SITE}/api/og?id=${String(id).padStart(4, '0')}${st ? '&st=' + st : ''}`;
  const title = `為 ${pet.name} 送上思念`, description = (pet.epitaph || '').trim() || '一齊記住牠';
  return {
    title, description, metadataBase: new URL(SITE), alternates: { canonical: url },
    openGraph: { title, description, url, siteName: '毛孩紀念島', type: 'website', locale: 'zh_HK', images: [{ url: img, width: 1200, height: 630, alt: pet.name }] },
    twitter: { card: 'summary_large_image', title, description, images: [img] },
  };
}
export default async function Page({ params, searchParams }) {
  const { id } = await params, sq = (await searchParams) || {};
  const slot = slotOf(id);
  if (slot < 0) notFound();
  const pet = await petBySlot(slot);
  if (!pet) notFound();
  const fw = new URLSearchParams();   // R65：付款完成返嚟（/0006?gift=success）：連同付款參數一齊帶入館內，打開返嗰個靈位
  for (const k of ['gift', 'gid', 'paid', 'payment_intent', 'payment_intent_client_secret', 'redirect_status']) if (typeof sq[k] === 'string') fw.set(k, sq[k].slice(0, 200));
  const target = `/hall?id=${slot + 1}${fw.toString() ? '&' + fw : ''}`;
  return (
    <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', color: '#f5e8cf', textAlign: 'center', fontFamily: 'sans-serif' }}>
      <Go to={target} />
      <div><h1>永遠懷念 {pet.name}</h1><p>正在進入毛孩紀念島…</p><a style={{ color: '#ffcf6a' }} href={target}>未有自動跳轉？按這裡進入</a></div>
    </main>
  );
}
