import { createClient } from '@supabase/supabase-js';
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const { slot, photo } = req.body || {};
  const name = String(req.body?.name || '').trim().slice(0, 12);
  if (!name || !Number.isInteger(slot) || slot < 0 || slot > 71) return res.status(400).json({ error: 'bad request' });
  let photo_url = null;
  if (photo) {
    if (!/^data:image\/jpeg;base64,/.test(photo) || photo.length > 800000) return res.status(400).json({ error: 'bad photo' });
    const buf = Buffer.from(photo.split(',')[1], 'base64');
    const path = `slot-${slot}-${Date.now()}.jpg`;
    const up = await sb.storage.from('pets').upload(path, buf, { contentType: 'image/jpeg' });
    if (up.error) return res.status(500).json({ error: 'upload failed' });
    photo_url = sb.storage.from('pets').getPublicUrl(path).data.publicUrl;
  }
  const { error } = await sb.from('pets').insert({ slot, name, photo_url });
  if (error) return res.status(error.code === '23505' ? 409 : 500).json({ error: 'slot taken or db error' });
  res.json({ ok: true });
}
