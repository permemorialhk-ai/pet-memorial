// 第三十二輪：社群內容（回憶分享、安慰的話、檢舉、意見箱、今日名單、搵毛孩、今日掛念）。
// 每個函數同時支援示範模式（記憶體）同 Supabase（需先執行 ROUND32.sql）。
import { notifyReportHidden } from './notify';
import { admin } from './supabase';
import { mode } from './config';
import { store } from './demoStore';
import { MAX_SLOT, SLOTS_PER_FLOOR, slotLabel } from './gifts';
export const hkNow = (t = Date.now()) => new Date(t + 8 * 3600e3);
export const hkDay = (t = Date.now()) => hkNow(t).toISOString().slice(0, 10);
export const HIDE_AT = 3;
export const SPOT_MAX = 6, SPOT_PRICE = 2800, SPOT_AHEAD_DAYS = 60;
const M = () => mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
export const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, ' ').trim().slice(0, n);
export const cleanUid = (v) => String(v || '').replace(/[^\w-]/g, '').slice(0, 40);
const tableMissing = (e) => e && (e.code === '42P01' || /does not exist|schema cache/i.test(e.message || ''));
export const MISSING = '尚未建立資料表（請先執行 ROUND32.sql）';
const S = () => { store.memories ||= []; store.mlikes ||= []; store.mcomments ||= []; store.comfort ||= []; store.cthanks ||= []; store.creports ||= []; store.feedback ||= []; store.spot ||= []; return store; };

/* ---------- 毛孩資料 ---------- */
export async function petsBySlots(slots) {
  const ids = [...new Set(slots)];
  if (!ids.length) return new Map();
  const m = M();
  if (m.demo) return new Map(store.pets.filter((p) => ids.includes(p.slot)).map((p) => [p.slot, { slot: p.slot, name: p.name, photo: (p.photo_url || null), born: p.born || '', passed: p.passed || '' }]));
  if (m.missing.length) return new Map();
  const r = await admin().from('pets').select('slot,name,photo_url').in('slot', ids);
  return new Map((r.data || []).map((p) => [p.slot, { slot: p.slot, name: p.name, photo: p.photo_url || null }]));
}
async function allPets() {
  const m = M();
  if (m.demo) return store.pets.map((p) => ({ slot: p.slot, name: p.name, photo: p.photo_url || null, born: p.born || '', passed: p.passed || '', created: p.created }));
  if (m.missing.length) return [];
  let r = await admin().from('pets').select('slot,name,photo_url,born_on,passed_on,created_at').limit(20000);
  if (r.error) r = await admin().from('pets').select('slot,name,photo_url').limit(20000);
  return (r.data || []).map((p) => ({ slot: p.slot, name: p.name, photo: p.photo_url || null, born: p.born_on || '', passed: p.passed_on || '', created: p.created_at ? Date.parse(p.created_at) : 0 }));
}
const ym = (v) => { const t = String(v || '').match(/^(\d{4})[.\-/](\d{1,2})/); return t ? { y: +t[1], m: +t[2] } : null; };

/* ---------- 搵毛孩（服務台）---------- */
export async function findPets(q) {
  const s = clean(q, 20).toLowerCase(); if (!s) return [];
  const all = await allPets();
  const num = /^#?\d{1,5}$/.test(s) ? parseInt(s.replace('#', ''), 10) - 1 : null;
  return all.filter((p) => (num != null && p.slot === num) || String(p.name || '').toLowerCase().includes(s)).sort((a, b) => a.slot - b.slot).slice(0, 20)
    .map((p) => ({ slot: p.slot, name: p.name, photo: p.photo, no: slotLabel(p.slot), floor: Math.floor(p.slot / SLOTS_PER_FLOOR) + 1 }));
}

/* ---------- 今天：今日（香港時間）生日／離開週年（按年月計，同月即可）---------- */
export async function todayList(nowMs = Date.now()) {
  const mo = hkNow(nowMs).getUTCMonth() + 1, out = [];
  for (const p of await allPets()) {
    const b = ym(p.born), d = ym(p.passed);
    if (b && b.m === mo) out.push({ slot: p.slot, name: p.name, photo: p.photo, kind: 'birthday', year: b.y });
    else if (d && d.m === mo) out.push({ slot: p.slot, name: p.name, photo: p.photo, kind: 'anniv', year: d.y });
  }
  return out.sort((a, b) => a.slot - b.slot).slice(0, 60);
}

/* ---------- 回憶分享 ---------- */
async function uploadPhoto(dataUrl, tag) {
  if (!dataUrl) return null;
  if (!/^data:image\/jpeg;base64,/.test(dataUrl) || dataUrl.length > 1_500_000) throw new Error('相片格式或大小不符');
  if (M().demo) return dataUrl;
  const sb = admin(), path = `memory-${tag}-${Date.now()}.jpg`;
  const up = await sb.storage.from('pets').upload(path, Buffer.from(dataUrl.split(',')[1], 'base64'), { contentType: 'image/jpeg' });
  if (up.error) throw new Error('上載失敗：' + up.error.message);
  return sb.storage.from('pets').getPublicUrl(path).data.publicUrl;
}
export async function createMemory({ slot, body, photo }) {
  const b = clean(body, 500); if (!b) throw new Error('請寫內容');
  const m = M(), url = await uploadPhoto(photo, 's' + slot);
  if (m.demo) { const st = S(); const row = { id: st.nextId++, slot, body: b, photo: url, hidden: false, at: Date.now() }; st.memories.push(row); return { id: row.id }; }
  const r = await admin().from('memories').insert({ slot, body: b, photo_url: url }).select('id').single();
  if (r.error) throw new Error(tableMissing(r.error) ? MISSING : r.error.message);
  return { id: r.data.id };
}
export async function listMemories({ sort = 'rec', uid = '' }) {
  const m = M(); let rows = [], likes = [], comments = [];
  if (m.demo) { const st = S(); rows = st.memories.filter((x) => !x.hidden).map((x) => ({ id: x.id, slot: x.slot, body: x.body, photo: x.photo, at: x.at })); likes = st.mlikes; comments = st.mcomments.filter((c) => !c.hidden); }
  else {
    if (m.missing.length) return { items: [], sharers: 0, count: 0 };
    const sb = admin(), r = await sb.from('memories').select('id,slot,body,photo_url,created_at').eq('hidden', false).order('created_at', { ascending: false }).limit(300);
    if (r.error) return { items: [], sharers: 0, count: 0, error: tableMissing(r.error) ? MISSING : r.error.message };
    rows = r.data.map((x) => ({ id: x.id, slot: x.slot, body: x.body, photo: x.photo_url, at: Date.parse(x.created_at) }));
    const ids = rows.map((x) => x.id);
    if (ids.length) { const [l, c] = await Promise.all([sb.from('memory_likes').select('memory_id,uid').in('memory_id', ids), sb.from('memory_comments').select('memory_id').in('memory_id', ids).eq('hidden', false)]); likes = (l.data || []).map((x) => ({ mid: x.memory_id, uid: x.uid })); comments = (c.data || []).map((x) => ({ mid: x.memory_id })); }
  }
  const pets = await petsBySlots(rows.map((x) => x.slot)), now = Date.now();
  const lk = new Map(), tk = new Map(), mine = new Set();
  for (const l of likes) { lk.set(l.mid, (lk.get(l.mid) || 0) + 1); if (uid && l.uid === uid) mine.add(l.mid); }
  for (const c of comments) tk.set(c.mid ?? c.memory_id, (tk.get(c.mid ?? c.memory_id) || 0) + 1);
  let items = rows.filter((x) => pets.has(x.slot)).map((x) => { const p = pets.get(x.slot); return { id: x.id, slot: x.slot, pet: p.name, petPhoto: p.photo, body: x.body, photo: x.photo, at: x.at, likes: lk.get(x.id) || 0, talk: tk.get(x.id) || 0, liked: mine.has(x.id) }; });
  const score = (x) => (x.likes * 2 + x.talk * 3 + 5) / Math.pow(1 + (now - x.at) / 864e5, 1.2);
  if (sort === 'new') items.sort((a, b) => b.at - a.at);
  else if (sort === 'liked') items.sort((a, b) => b.likes - a.likes || b.at - a.at);
  else if (sort === 'talk') items.sort((a, b) => b.talk - a.talk || b.at - a.at);
  else items.sort((a, b) => score(b) - score(a));
  return { items: items.slice(0, 100), sharers: new Set(items.map((x) => x.slot)).size, count: items.length };
}
export async function likeMemory(id, uid, by) {
  const m = M();
  if (m.demo) { const st = S(); if (!st.memories.some((x) => x.id === id && !x.hidden)) throw new Error('not found'); if (!st.mlikes.some((l) => l.mid === id && l.uid === uid)) st.mlikes.push({ mid: id, uid, by }); return; }
  const r = await admin().from('memory_likes').insert({ memory_id: id, uid, by_name: by });
  if (r.error && r.error.code !== '23505') throw new Error(tableMissing(r.error) ? MISSING : r.error.message);
}
export async function listComments(id) {
  const m = M();
  if (m.demo) return S().mcomments.filter((c) => c.mid === id && !c.hidden).sort((a, b) => a.at - b.at).slice(-50).map((c) => ({ id: c.id, by: c.by, body: c.body, at: c.at }));
  const r = await admin().from('memory_comments').select('id,by_name,body,created_at').eq('memory_id', id).eq('hidden', false).order('created_at').limit(50);
  return (r.data || []).map((c) => ({ id: c.id, by: c.by_name, body: c.body, at: Date.parse(c.created_at) }));
}
export async function addComment(id, by, body) {
  const m = M();
  if (m.demo) { const st = S(); if (!st.memories.some((x) => x.id === id && !x.hidden)) throw new Error('not found'); st.mcomments.push({ id: st.nextId++, mid: id, by, body, hidden: false, at: Date.now() }); return; }
  const r = await admin().from('memory_comments').insert({ memory_id: id, by_name: by, body });
  if (r.error) throw new Error(tableMissing(r.error) ? MISSING : r.error.message);
}

/* ---------- 安慰的話 ---------- */
export async function listComfort() {
  const m = M();
  if (m.demo) return S().comfort.filter((x) => !x.hidden).sort((a, b) => b.at - a.at).slice(0, 60).map((x) => ({ id: x.id, by: x.by, body: x.body, thanks: x.thanks, at: x.at }));
  if (m.missing.length) return [];
  const r = await admin().from('comfort_notes').select('id,by_name,body,thanks,created_at').eq('hidden', false).order('created_at', { ascending: false }).limit(60);
  if (r.error) { if (!tableMissing(r.error)) console.error('[comfort]', r.error.message); return []; }
  return r.data.map((x) => ({ id: x.id, by: x.by_name, body: x.body, thanks: x.thanks, at: Date.parse(x.created_at) }));
}
export async function addComfort(by, body, uid) {
  const m = M();
  if (m.demo) { const st = S(); const n = st.comfort.filter((x) => x.uid === uid && Date.now() - x.at < 864e5).length; if (n >= 5) throw Object.assign(new Error('今日留言已達上限（5 則）'), { status: 429 }); st.comfort.push({ id: st.nextId++, by, body, thanks: 0, hidden: false, uid, at: Date.now() }); return; }
  const r = await admin().from('comfort_notes').insert({ by_name: by, body });
  if (r.error) throw new Error(tableMissing(r.error) ? MISSING : r.error.message);
}
export async function thankComfort(id, uid) {
  const m = M();
  if (m.demo) { const st = S(), n = st.comfort.find((x) => x.id === id && !x.hidden); if (!n) throw new Error('not found'); if (!st.cthanks.some((t) => t.id === id && t.uid === uid)) { st.cthanks.push({ id, uid }); n.thanks++; } return n.thanks; }
  const sb = admin(), r = await sb.from('comfort_thanks').insert({ note_id: id, uid });
  if (r.error && r.error.code !== '23505') throw new Error(tableMissing(r.error) ? MISSING : r.error.message);
  const c = await sb.from('comfort_thanks').select('uid', { count: 'exact', head: true }).eq('note_id', id);
  if (!c.error) await sb.from('comfort_notes').update({ thanks: c.count || 0 }).eq('id', id);
  return c.count || 0;
}

/* ---------- 檢舉（回憶／回憶留言／安慰的話）---------- */
const T = { memory: ['memories', 'memories'], mcomment: ['memory_comments', 'mcomments'], comfort: ['comfort_notes', 'comfort'] };
export const REASONS = ['粗口／騷擾', '廣告', '與毛孩無關', '其他'];
export async function reportContent(type, id, reason, detail, uid) {
  if (!T[type]) throw new Error('bad type');
  const m = M();
  if (m.demo) {
    const st = S(), row = st[T[type][1]].find((x) => x.id === id); if (!row) throw Object.assign(new Error('not found'), { status: 404 });
    if (!st.creports.some((r) => r.target === type && r.target_id === id && r.reporter === uid && r.status === 'open')) st.creports.push({ id: st.nextId++, target: type, target_id: id, reason, detail, reporter: uid, status: 'open', at: Date.now() });
    const cn = st.creports.filter((r) => r.target === type && r.target_id === id && r.status === 'open').length;
    if (cn >= HIDE_AT) { if (cn === HIDE_AT) notifyReportHidden({ type: LABEL[type] || '內容', id, slot: row.slot ?? null }); row.hidden = true; }   // R67
    return !!row.hidden;
  }
  const sb = admin(), ex = await sb.from(T[type][0]).select('id').eq('id', id).maybeSingle();
  if (!ex.data) throw Object.assign(new Error('not found'), { status: 404 });
  const ins = await sb.from('content_reports').insert({ target: type, target_id: id, reason, detail, reporter: uid, status: 'open' });
  if (ins.error && ins.error.code !== '23505') throw new Error(tableMissing(ins.error) ? MISSING : ins.error.message);
  const c = await sb.from('content_reports').select('id', { count: 'exact', head: true }).eq('target', type).eq('target_id', id).eq('status', 'open');
  if (!c.error && (c.count || 0) >= HIDE_AT) { await sb.from(T[type][0]).update({ hidden: true }).eq('id', id); if (c.count === HIDE_AT) notifyReportHidden({ type: LABEL[type] || '內容', id, slot: ex.data?.slot ?? null }); return true; }
  return false;
}
// GM：列出待處理檢舉
const LABEL = { memory: '回憶分享', mcomment: '回憶留言', comfort: '安慰的話' };
export async function listContentReports() {
  const m = M(); let reps = [];
  if (m.demo) reps = S().creports.filter((r) => r.status === 'open').map((r) => ({ target: r.target, target_id: r.target_id, reason: r.reason, detail: r.detail, at: r.at }));
  else { const r = await admin().from('content_reports').select('target,target_id,reason,detail,created_at').eq('status', 'open').order('created_at', { ascending: false }).limit(500); if (r.error) return []; reps = r.data.map((x) => ({ ...x, at: Date.parse(x.created_at) })); }
  const by = new Map();
  for (const r of reps) { const k = r.target + ':' + r.target_id; const e = by.get(k) || { type: r.target, noteId: r.target_id, count: 0, reports: [] }; e.count++; e.reports.push({ reason: r.reason, detail: r.detail, at: r.at }); by.set(k, e); }
  const out = [];
  for (const e of by.values()) {
    let row = null;
    if (m.demo) { const x = S()[T[e.type][1]].find((y) => y.id === e.noteId); if (x) row = { by: x.by || '', body: x.body, hidden: !!x.hidden, slot: x.slot }; }
    else { const r = await admin().from(T[e.type][0]).select('*').eq('id', e.noteId).maybeSingle(); if (r.data) row = { by: r.data.by_name || '', body: r.data.body, hidden: !!r.data.hidden, slot: r.data.slot }; }
    if (row) out.push({ ...e, ...row, label: LABEL[e.type], slot: row.slot ?? -1 });
  }
  return out;
}
export async function gmContent(action, type, id) {   // action: delete | dismiss
  if (!T[type]) throw new Error('bad type');
  const m = M();
  if (m.demo) { const st = S(); if (action === 'delete') { st[T[type][1]] = st[T[type][1]].filter((x) => x.id !== id); } else { const x = st[T[type][1]].find((y) => y.id === id); if (x) x.hidden = false; } st.creports.forEach((r) => { if (r.target === type && r.target_id === id) r.status = 'dismissed'; }); return; }
  const sb = admin();
  if (action === 'delete') { const r = await sb.from(T[type][0]).delete().eq('id', id); if (r.error) throw new Error(r.error.message); }
  else { const r = await sb.from(T[type][0]).update({ hidden: false }).eq('id', id); if (r.error) throw new Error(r.error.message); }
  await sb.from('content_reports').update({ status: 'dismissed' }).eq('target', type).eq('target_id', id);
}

/* ---------- 意見箱 ---------- */
export async function addFeedback(body, email) {
  const m = M();
  if (m.demo) { S().feedback.push({ id: store.nextId++, body, email, at: Date.now() }); return; }
  const r = await admin().from('feedback').insert({ body, email });
  if (r.error) throw new Error(tableMissing(r.error) ? MISSING : r.error.message);
}
export async function listFeedback() {
  const m = M();
  if (m.demo) return [...S().feedback].sort((a, b) => b.at - a.at).slice(0, 100);
  const r = await admin().from('feedback').select('id,body,email,created_at').order('created_at', { ascending: false }).limit(100);
  return (r.data || []).map((x) => ({ ...x, at: Date.parse(x.created_at) }));
}
export async function deleteFeedback(id) {
  const m = M();
  if (m.demo) { S().feedback = S().feedback.filter((x) => x.id !== id); return; }
  const r = await admin().from('feedback').delete().eq('id', id); if (r.error) throw new Error(r.error.message);
}

/* ---------- 今日掛念 ---------- */
export async function spotBookings(fromDay) {
  const m = M();
  if (m.demo) return S().spot.filter((b) => b.day >= fromDay).sort((a, b) => a.at - b.at);
  if (m.missing.length) return [];
  const r = await admin().from('spotlight_bookings').select('id,slot,day,message,by_name,created_at').gte('day', fromDay).order('created_at').limit(2000);
  if (r.error) { if (!tableMissing(r.error)) console.error('[spot]', r.error.message); return []; }
  return r.data.map((b) => ({ id: b.id, slot: b.slot, day: b.day, message: b.message, by: b.by_name, at: Date.parse(b.created_at) }));
}
export async function insertSpot({ slot, day, message, by, type, pi, gm }) {
  const m = M();
  if (m.demo) { const st = S(); if (pi && st.spot.some((b) => b.pi === pi)) return { duplicate: true }; st.spot.push({ id: st.nextId++, slot, day, message, by, type, pi, gm, at: Date.now() }); return {}; }
  const r = await admin().from('spotlight_bookings').insert({ slot, day, message, by_name: by, payment_type: type, stripe_pi: pi || null, gm_email: gm || null });
  if (r.error && r.error.code !== '23505') throw new Error(tableMissing(r.error) ? MISSING : r.error.message);
  return { duplicate: r.error?.code === '23505' };
}
// 今日畫架輪播：付費名額（最多 6）＋「今日紀念」補位，補位規則＝當日生日／離開週年／新入館，冇就有相片嘅毛孩隨機（以日期做種子，全部訪客一致）
export async function spotlightToday(nowMs = Date.now()) {
  const day = hkDay(nowMs), booked = (await spotBookings(day)).filter((b) => b.day === day).slice(0, SPOT_MAX);
  const pets = await allPets(), byS = new Map(pets.map((p) => [p.slot, p]));
  const out = booked.filter((b) => byS.has(b.slot)).map((b) => { const p = byS.get(b.slot); const d = ym(p.passed) || ym(p.born); return { slot: b.slot, name: p.name, photoUrl: p.photo || undefined, year: d?.y || null, kind: 'paid', message: b.message || '', by: b.by }; });
  const need = SPOT_MAX - out.length;
  if (need > 0 && pets.length) {
    const used = new Set(out.map((x) => x.slot)), mo = hkNow(nowMs).getUTCMonth() + 1;
    const special = pets.filter((p) => !used.has(p.slot) && (ym(p.born)?.m === mo || ym(p.passed)?.m === mo || (p.created && nowMs - p.created < 3 * 864e5))).sort((a, b) => a.slot - b.slot);
    const rest = pets.filter((p) => !used.has(p.slot) && !special.includes(p) && p.photo).sort((a, b) => a.slot - b.slot);
    let seed = [...day].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const shuf = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    for (const p of [...shuf(special), ...shuf(rest.length ? rest : pets.filter((p) => !used.has(p.slot)))].slice(0, need)) { const d = ym(p.passed) || ym(p.born); out.push({ slot: p.slot, name: p.name, photoUrl: p.photo || undefined, year: d?.y || null, kind: 'daily', message: '' }); }
  }
  return out;
}
export async function spotDayCounts() {
  const from = hkDay(), c = {};
  for (const b of await spotBookings(from)) c[b.day] = (c[b.day] || 0) + 1;
  return c;
}
export { MAX_SLOT };
