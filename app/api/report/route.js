import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
import { reportContent, cleanUid } from '../../../lib/community';
import { notifyReportHidden } from '../../../lib/notify';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// POST /api/report { noteId, reason, detail?, uid } —— 任何人（包括主人）都可以檢舉留言。
// 每個 uid 對同一條留言只計一次；同一條留言有 3 個（或以上）唔同檢舉人嘅「待處理」檢舉 → 自動暫時隱藏，等 GM 處理。
export const REASONS = ['粗口／騷擾', '廣告', '與毛孩無關', '其他'];
export const HIDE_AT = 3;
export async function POST(req) {
  try {
    const b = await req.json().catch(() => ({}));
    const noteId = Number(b.noteId), reason = String(b.reason || ''), uid = String(b.uid || '').replace(/[^\w-]/g, '').slice(0, 40);
    const detail = String(b.detail || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, ' ').trim().slice(0, 200);
    if (!Number.isInteger(noteId) || !REASONS.includes(reason) || uid.length < 6) return Response.json({ error: 'bad request' }, { status: 400 });
    if (['memory', 'mcomment', 'comfort'].includes(b.type)) { const hidden = await reportContent(b.type, noteId, reason, detail, uid); return Response.json({ ok: true, hidden }); }
    const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
    if (m.demo) {
      const n = store.notes.find((x) => x.id === noteId); if (!n) return Response.json({ error: 'not found' }, { status: 404 });
      store.reports ||= [];
      if (!store.reports.some((r) => r.note_id === noteId && r.reporter === uid && r.status === 'open')) store.reports.push({ id: store.nextId++, note_id: noteId, slot: n.slot, reason, detail, reporter: uid, status: 'open', at: Date.now() });
      const cnt = store.reports.filter((r) => r.note_id === noteId && r.status === 'open').length;
      if (cnt >= HIDE_AT) { if (cnt === HIDE_AT) notifyReportHidden({ type: '留言', id: noteId, slot: n.slot }); n.hidden = true; }   // R67：第 3 次檢舉先通知一次
      return Response.json({ ok: true, hidden: !!n.hidden });
    }
    if (m.missing.length) return Response.json({ error: 'missing env' }, { status: 500 });
    const sb = admin();
    const n = await sb.from('notes').select('id,slot').eq('id', noteId).maybeSingle();
    if (n.error) return Response.json({ error: 'db', detail: n.error.message }, { status: 500 });
    if (!n.data) return Response.json({ error: 'not found' }, { status: 404 });
    const ins = await sb.from('reports').insert({ note_id: noteId, slot: n.data.slot, reason, detail, reporter: uid, status: 'open' });
    if (ins.error && ins.error.code !== '23505') return Response.json({ error: 'db', detail: ins.error.message }, { status: 500 });   // 23505＝同一人重複檢舉，當成功
    const c = await sb.from('reports').select('id', { count: 'exact', head: true }).eq('note_id', noteId).eq('status', 'open');
    let hidden = false;
    if (!c.error && (c.count || 0) >= HIDE_AT) { await sb.from('notes').update({ hidden: true }).eq('id', noteId); hidden = true; if (c.count === HIDE_AT) notifyReportHidden({ type: '留言', id: noteId, slot: n.data.slot }); }   // R67
    return Response.json({ ok: true, hidden });
  } catch (e) { return Response.json({ error: 'exception', detail: String(e?.message || e) }, { status: e?.status || 500 }); }
}
