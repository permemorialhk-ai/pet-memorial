import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { petBySlot } from '../../../lib/petInfo';
import { fmtRange } from '../../../lib/dates';
import { SITE_SHORT } from '../../../lib/site';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET /api/og?id=0006 → og:image：1200×630 分享卡（JPG，< 300KB），WhatsApp／Facebook／Threads 抓得到
export async function GET(req) {
  const id = new URL(req.url).searchParams.get('id') || '';
  const slot = /^\d{1,4}$/.test(id) ? parseInt(id, 10) - 1 : -1;
  const pet = await petBySlot(slot);
  if (!pet) return new Response('not found', { status: 404 });
  let font = null; try { font = await readFile(path.join(process.cwd(), 'app/api/og/NotoSansHK-Bold.ttf')); } catch (e) { console.error('[og] font', e?.message); }
  const range = fmtRange(pet.born, pet.passed);
  const label = String(slot + 1).padStart(4, '0');
  const h = (tag, style, ...ch) => ({ type: tag, props: { style: { display: 'flex', ...style }, children: ch.length === 1 ? ch[0] : ch } });
  // 配合分享彈窗揀嘅款式（?st=）：[漸層起, 漸層止, 字色, 輔助字色, 按鈕底, 按鈕字, 相框色, 相框圓角]
  const ST = { warm: ['#2a1608', '#4a2a12', '#fff0d4', '#e9c98a', '#ffcf6a', '#2a1608', '#d8a93c', 20], cream: ['#fbf3e2', '#f1e3c6', '#5b3a1e', '#8a6a45', '#c98a3a', '#ffffff', '#8a5a2e', 150], night: ['#0a1330', '#1a2a5a', '#f4f1ff', '#b9c4ee', '#e8c25a', '#0a1330', '#e8c25a', 200], flower: ['#fff0f3', '#ffdfe8', '#6b3040', '#a0586c', '#e0708f', '#ffffff', '#e0708f', 60] };
  const sk = new URL(req.url).searchParams.get('st') || 'warm', t = ST[sk] || ST.warm, frameC = t[6], rad = t[7];
  const quote = String(pet.epitaph || '').trim().slice(0, 44);
  const stars = sk === 'night' ? Array.from({ length: 36 }, (_, i) => h('div', { position: 'absolute', left: (i * 337) % 1180, top: (i * 211) % 610, width: 3 + (i % 3), height: 3 + (i % 3), borderRadius: 9, background: 'rgba(255,240,200,.75)' }, '')) : [];
  const PW = 400, PH = sk === 'night' ? 400 : 500;
  const photo = pet.photo_url
    ? { type: 'img', props: { src: pet.photo_url, width: PW, height: PH, style: { width: PW, height: PH, objectFit: 'cover', borderRadius: rad, border: `8px solid ${frameC}` } } }
    : h('div', { width: PW, height: PH, borderRadius: rad, border: `8px solid ${frameC}`, background: 'linear-gradient(#d6e9ff,#8dbaf2)', alignItems: 'center', justifyContent: 'center', fontSize: 120, color: '#2f6fd0' }, '●');
  const tree = h('div', { width: 1200, height: 630, alignItems: 'center', background: `linear-gradient(135deg,${t[0]},${t[1]})`, color: t[2], fontFamily: 'Noto', padding: '0 70px', position: 'relative' },
    ...stars,
    h('div', { marginRight: 70 }, photo),
    h('div', { flexDirection: 'column', flex: 1 },
      h('div', { fontSize: 34, color: t[3], letterSpacing: 8 }, '永遠懷念'),
      h('div', { fontSize: 88, fontWeight: 700, marginTop: 6 }, pet.name),
      range ? h('div', { fontSize: 32, color: t[3], marginTop: 8 }, range) : h('div', {}, ''),
      quote ? h('div', { fontSize: 28, color: t[3], marginTop: 18, lineHeight: 1.4 }, `「${quote}」`) : h('div', {}, ''),
      h('div', { marginTop: 30, background: t[4], color: t[5], fontSize: 30, fontWeight: 700, padding: '14px 34px', borderRadius: 60, alignSelf: 'flex-start' }, `為 ${pet.name} 送上思念`),
      h('div', { marginTop: 16, fontSize: 26, color: t[3] }, `${SITE_SHORT}/${label}`)));
  const png = Buffer.from(await new ImageResponse(tree, { width: 1200, height: 630, fonts: font ? [{ name: 'Noto', data: font, weight: 700, style: 'normal' }] : [] }).arrayBuffer());
  let out = png, type = 'image/png';
  try {   // 轉 JPG 壓到 300KB 以下（WhatsApp 要求）
    for (const q of [84, 74, 64, 54, 44]) { out = await sharp(png).jpeg({ quality: q, mozjpeg: true }).toBuffer(); type = 'image/jpeg'; if (out.length < 300 * 1024) break; }
  } catch (e) { console.error('[og] sharp', e?.message); out = png; type = 'image/png'; }
  return new Response(out, { headers: { 'Content-Type': type, 'Content-Length': String(out.length), 'Cache-Control': 'public, max-age=300, s-maxage=300' } });
}
