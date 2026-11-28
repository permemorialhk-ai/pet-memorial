import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
import { gmAuth, storagePath } from '../../../lib/gm';
import { listWcOrders, setWcStatus } from '../../../lib/wcOrders';
import { MAX_SLOT } from '../../../lib/gifts';
import { gmList as listInvites, gmCancel as cancelInvite } from '../../../lib/inviteServer';
import { listContentReports, gmContent, listFeedback, deleteFeedback } from '../../../lib/community';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// POST /api/gm：只接受伺服器簽名嘅 HttpOnly GM Cookie
//   { action: 'verify' }
//   { action: 'deleteNote',   id }     永久刪除留言／日誌
//   { action: 'deletePhoto',  slot }   永久刪除相片（Storage 檔案 + pets.photo_url 清空），毛孩資料保留
//   { action: 'deletePet',    slot }   永久刪除整個毛孩（連相片、禮物、留言；資料庫 on delete cascade）
//   { action: 'deleteNotice', id }     永久刪除館長通告
export async function POST(req) {
  const auth = await gmAuth(req);
  if (!auth.ok) return Response.json({ error: auth.error }, { status: auth.status });
  try {
    const b = await req.json().catch(() => ({}));
    const { action } = b, id = Number(b.id), slot = Number(b.slot);
    if (action === 'verify') return Response.json({ ok: true });
    if (action === 'listWc') { try { return Response.json({ items: await listWcOrders() }); } catch (e) { return Response.json({ error: String(e.message || e) }, { status: 500 }); } }
    if (action === 'setWc') { try { await setWcStatus(Number(b.id), String(b.status)); return Response.json({ ok: true }); } catch (e) { return Response.json({ error: String(e.message || e) }, { status: 400 }); } }
    if (action === 'listInvites') return Response.json({ items: await listInvites() });
    if (action === 'cancelInvite') { if (!Number.isInteger(id)) return Response.json({ error: 'bad id' }, { status: 400 }); console.info('[gm] cancelInvite id=' + id, 'gm=' + auth.email, 'ip=' + auth.ip); return Response.json({ ok: await cancelInvite(id) }); }
    if (['listReports', 'restoreNote', 'dismissNote', 'listContacts', 'deleteContact', 'dismissContent', 'deleteContent', 'listFeedback', 'deleteFeedback'].includes(action)) return await inbox(action, b, auth);
    const needSlot = action === 'deletePhoto' || action === 'deletePet', needId = action === 'deleteNote' || action === 'deleteNotice';
    if (!needSlot && !needId) return Response.json({ error: 'unknown action' }, { status: 400 });
    if (needSlot && !(Number.isInteger(slot) && slot >= 0 && slot <= MAX_SLOT)) return Response.json({ error: 'bad slot' }, { status: 400 });
    if (needId && !Number.isInteger(id)) return Response.json({ error: 'bad id' }, { status: 400 });
    console.info('[gm]', action, needSlot ? 'slot=' + slot : 'id=' + id, 'gm=' + auth.email, 'ip=' + auth.ip);

    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    if (m.demo) {
      if (action === 'deleteNote') store.notes = store.notes.filter((n) => n.id !== id);
      else if (action === 'deleteNotice') store.notices = store.notices.filter((n) => n.id !== id);
      else if (action === 'deletePhoto') { const p = store.pets.find((x) => x.slot === slot); if (!p) return Response.json({ error: 'not found' }, { status: 404 }); p.photo_url = null; p.photos = []; if (store.extras?.get(slot)) store.extras.get(slot).album = []; }
      else { store.visits?.delete(slot); store.thinks?.delete(slot); if (store.free) for (const k of [...store.free]) { const kk = k.split('|')[1]; if (kk === 'f' + slot || kk === 'l' + slot || kk === 'c' + slot) store.free.delete(k); }
        store.pets = store.pets.filter((x) => x.slot !== slot); store.gifts = store.gifts.filter((x) => x.slot !== slot); store.notes = store.notes.filter((x) => x.slot !== slot); }
      return Response.json({ ok: true, demo: true });
    }
    if (m.missing.length) return Response.json({ error: 'missing env', detail: m.missing.join(', ') }, { status: 500 });
    const sb = admin();
    // 徹底清除：該靈位所有相片（主相、相片清單 photo_urls、相簿、生平故事、回憶分享、以編號命名嘅所有檔案）
    const wipeAll = async () => {
      const paths = new Set(), grab = (v) => { for (const u of String(JSON.stringify(v ?? '')).match(/https?:\/\/[^"\s\\]+\/object\/public\/pets\/[^"\s\\?]+/g) || []) { const pth = storagePath(u); if (pth) paths.add(pth); } };
      let q = await sb.from('pets').select('photo_url,photo_urls').eq('slot', slot).maybeSingle();
      if (q.error) q = await sb.from('pets').select('photo_url').eq('slot', slot).maybeSingle();
      grab(q.data);
      try { grab((await sb.from('pet_extras').select('album,story').eq('slot', slot).maybeSingle()).data); } catch {}
      try { grab((await sb.from('memories').select('photo_url').eq('slot', slot)).data); } catch {}
      for (const prefix of [`slot-${slot}-`, `memory-s${slot}-`]) {                    // 以編號命名嘅檔案：就算資料庫冇記錄都一併刪走
        try { const l = await sb.storage.from('pets').list('', { search: prefix, limit: 1000 }); (l.data || []).forEach((f) => f.name?.startsWith(prefix) && paths.add(f.name)); } catch {}
      }
      if (paths.size) { const r = await sb.storage.from('pets').remove([...paths]); if (r.error) throw new Error('刪除相片檔案失敗：' + r.error.message); }
      return { found: !!q.data, files: paths.size };
    };
    const clearPhotoRows = async () => {
      let u = await sb.from('pets').update({ photo_url: null, photo_urls: [] }).eq('slot', slot);
      if (u.error && u.error.code === '42703') u = await sb.from('pets').update({ photo_url: null }).eq('slot', slot);
      try { await sb.from('pet_extras').update({ album: [] }).eq('slot', slot); } catch {}
      try { await sb.from('memories').update({ photo_url: null }).eq('slot', slot); } catch {}
      return u;
    };
    let r;
    if (action === 'deleteNote') r = await sb.from('notes').delete().eq('id', id);
    else if (action === 'deleteNotice') r = await sb.from('notices').delete().eq('id', id);
    else if (action === 'deletePhoto') { const w = await wipeAll(); if (!w.found) return Response.json({ error: 'not found' }, { status: 404 }); r = await clearPhotoRows(); console.info('[gm] deletePhoto 已刪除檔案', w.files, 'slot=' + slot); }
    else {
      await wipeAll(); try { await sb.from('pet_extras').delete().eq('slot', slot); } catch {}
      r = await sb.from('pets').delete().eq('slot', slot);
      if (!r.error) {                                                // 釋放編號：連每日記錄、到訪記錄一併清走，新毛孩唔會承繼舊限制／數字
        try { await sb.from('free_claims').delete().in('kind', ['f' + slot, 'l' + slot, 'c' + slot]); } catch {}
        try { await sb.from('pet_visits').delete().eq('slot', slot); } catch {}
      }
    }
    if (r.error) return Response.json({ error: r.error.message }, { status: 500 });
    return Response.json({ ok: true });
  } catch (e) {
    console.error('[gm]', e);
    return Response.json({ error: String(e?.message || e) }, { status: 500 });
  }
}

// ---- 檢舉清單／聯絡訊息（只限 GM）----
async function inbox(action, b, auth) {
  const id = Number(b.id), m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
  if (['dismissContent', 'deleteContent', 'deleteFeedback'].includes(action) && !Number.isInteger(id)) return Response.json({ error: 'bad id' }, { status: 400 });
  if (action === 'dismissContent' || action === 'deleteContent') { console.info('[gm]', action, b.type, id, 'gm=' + auth.email); await gmContent(action === 'deleteContent' ? 'delete' : 'dismiss', String(b.type), id); return Response.json({ ok: true }); }
  if (action === 'listFeedback') return Response.json({ items: await listFeedback() });
  if (action === 'deleteFeedback') { await deleteFeedback(id); return Response.json({ ok: true }); }
  console.info('[gm]', action, 'id=' + (b.id ?? ''), 'gm=' + auth.email, 'ip=' + auth.ip);
  if ((action === 'restoreNote' || action === 'dismissNote' || action === 'deleteContact') && !Number.isInteger(id)) return Response.json({ error: 'bad id' }, { status: 400 });
  if (m.demo) {
    store.reports ||= []; store.contacts ||= [];
    if (action === 'listReports') {
      const by = new Map();
      for (const r of store.reports.filter((x) => x.status === 'open')) { const n = store.notes.find((x) => x.id === r.note_id); if (!n) continue; const e = by.get(r.note_id) || { noteId: r.note_id, slot: n.slot, by: n.by, body: n.body, hidden: !!n.hidden, count: 0, reports: [] }; e.count++; e.reports.push({ reason: r.reason, detail: r.detail, at: r.at }); by.set(r.note_id, e); }
      return Response.json({ items: [...[...by.values()].map((x) => ({ ...x, type: 'note', label: '靈位留言' })), ...(await listContentReports())].sort((a, c) => c.count - a.count) });
    }
    if (action === 'restoreNote' || action === 'dismissNote') { const n = store.notes.find((x) => x.id === id); if (n) n.hidden = false; store.reports.forEach((r) => { if (r.note_id === id) r.status = 'dismissed'; }); return Response.json({ ok: true }); }
    if (action === 'listContacts') return Response.json({ items: [...store.contacts].sort((a, c) => c.at - a.at).slice(0, 100) });
    store.contacts = store.contacts.filter((x) => x.id !== id); return Response.json({ ok: true });
  }
  if (m.missing.length) return Response.json({ error: 'missing env', detail: m.missing.join(', ') }, { status: 500 });
  const sb = admin();
  if (action === 'listReports') {
    const r = await sb.from('reports').select('note_id,slot,reason,detail,created_at').eq('status', 'open').order('created_at', { ascending: false }).limit(500);
    if (r.error) return Response.json({ error: r.error.message }, { status: 500 });
    const ids = [...new Set(r.data.map((x) => x.note_id))];
    const ns = ids.length ? await sb.from('notes').select('id,slot,by_name,body,hidden').in('id', ids) : { data: [] };
    const nm = new Map((ns.data || []).map((n) => [n.id, n])), by = new Map();
    for (const x of r.data) { const n = nm.get(x.note_id); if (!n) continue; const e = by.get(x.note_id) || { noteId: x.note_id, slot: n.slot, by: n.by_name, body: n.body, hidden: !!n.hidden, count: 0, reports: [] }; e.count++; e.reports.push({ reason: x.reason, detail: x.detail, at: Date.parse(x.created_at) }); by.set(x.note_id, e); }
    return Response.json({ items: [...[...by.values()].map((x) => ({ ...x, type: 'note', label: '靈位留言' })), ...(await listContentReports())].sort((a, c) => c.count - a.count) });
  }
  if (action === 'restoreNote' || action === 'dismissNote') {
    const u = await sb.from('notes').update({ hidden: false }).eq('id', id); if (u.error) return Response.json({ error: u.error.message }, { status: 500 });
    const d = await sb.from('reports').update({ status: 'dismissed' }).eq('note_id', id); if (d.error) return Response.json({ error: d.error.message }, { status: 500 });
    return Response.json({ ok: true });
  }
  if (action === 'listContacts') { const r = await sb.from('contact_messages').select('id,name,email,body,created_at').order('created_at', { ascending: false }).limit(100); if (r.error) return Response.json({ error: r.error.message }, { status: 500 }); return Response.json({ items: r.data.map((x) => ({ ...x, at: Date.parse(x.created_at) })) }); }
  const d = await sb.from('contact_messages').delete().eq('id', id); if (d.error) return Response.json({ error: d.error.message }, { status: 500 });
  return Response.json({ ok: true });
}
