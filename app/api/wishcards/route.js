import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// 思念樹心願卡：GET → { cards:[{id,by,text,at}] }（最新 24 張）；POST { text, by } → 掛上一張
const MAX = 40, KEEP = 24;
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const SEED = ['願你在彩虹橋那邊，每天都有曬不完的太陽。', '謝謝你來過我的生命。', '想你的時候，我就抬頭看星星。'];

export async function GET() {
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
  if (m.demo) {
    if (!store.wishcards) store.wishcards = SEED.map((t, i) => ({ id: i + 1, by: '訪客', text: t, at: Date.now() - (i + 1) * 3600e3 }));
    return Response.json({ demo: true, cards: [...store.wishcards].sort((a, b) => b.at - a.at).slice(0, KEEP) });
  }
  if (m.missing.length) return Response.json({ cards: [], error: 'missing env' });
  const { data, error } = await admin().from('wish_cards').select('id,by_name,text,created_at').order('created_at', { ascending: false }).limit(KEEP);
  if (error) return Response.json({ cards: [], error: error.code === '42P01' ? 'wish_cards 表未建立（請執行 supabase.sql）' : error.message });
  return Response.json({ cards: data.map((x) => ({ id: x.id, by: x.by_name, text: x.text, at: Date.parse(x.created_at) })) });
}

export async function POST(req) {
  try {
    const j = await req.json().catch(() => ({}));
    const text = clean(j.text, MAX), by = clean(j.by, 10) || '訪客';
    if (!text) return Response.json({ error: '請寫下你的心願' }, { status: 400 });
    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    if (m.demo) {
      if (!store.wishcards) store.wishcards = [];
      store.wishcards.unshift({ id: store.nextId++, by, text, at: Date.now() }); store.wishcards = store.wishcards.slice(0, 60);
      return Response.json({ ok: true });
    }
    if (m.missing.length) return Response.json({ error: 'missing env' }, { status: 500 });
    const { error } = await admin().from('wish_cards').insert({ by_name: by, text });
    if (error) return Response.json({ error: error.message }, { status: 500 });
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: String(e?.message || e) }, { status: 500 });
  }
}
