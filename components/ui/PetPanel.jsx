'use client';
// 靈位詳情：置中卡片（手機為底部彈出），核心資訊一目了然 + 固定底部操作列（蠟燭／鮮花／禮物／日記／留言板／分享）
import { track as trackEv } from '../../lib/track';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HeartShop, Icon, FlowerIcon } from './Shop';
import { MusicBtn, AlbumModal, StoryModal } from './Extras';
import { giftById, slotLabel, ownerCfg, groupGifts, FLOWER_LIST, candleCount, flowerCount as flowerTotal } from '../../lib/gifts';
import { setZvPhotos, shrineBus, emitNewGift } from '../../lib/shrineBus';
import { useLayer, goBack } from '../../lib/layers';
import { GmBtn, useGm } from './gm';
import Fit from './Fit';
import PhotoViewer from './PhotoViewer';
import ShareModal from './ShareModal';
import { crowd } from '../../lib/crowd';

const daysLeft = (exp) => Math.max(0, Math.ceil((exp - Date.now()) / 864e5));
const NAV = [['flower', '💐', '獻花'], ['candle', '🕯️', '蠟燭'], ['heart', '🎁', '禮物'], ['msg', '💌', '留言板'], ['share', '🔗', '分享'], ['keep', '🎨', '佈置']];
const hkDay = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const rep = (n, max) => Math.min(max, Math.max(0, n || 0));

import { fmtRange } from '../../lib/dates';
function lifespan(born, passed) {
  const y = (v) => parseInt(String(v).slice(0, 4), 10);
  if (!born && !passed) return null;
  const span = born && passed && y(passed) >= y(born) ? Math.max(1, y(passed) - y(born)) : null;
  return { text: fmtRange(born, passed), years: span };
}

export const REMOVED_MSG = '呢個紀念位已被移除，如有疑問請聯絡 support@petmemorialisland.com';
const isNarrow = () => typeof window !== 'undefined' && window.innerWidth <= 560;
export default function PetPanel({ flat = false, onAdd, gifts = [], onStep, launchMode = false, autoShop = null, onAutoShop, mine = [], slot, rev = 0, by, setBy, busy, buy, say, onGone, onClose, onUnlock, onZoom, refresh }) {
  const [d, setD] = useState(null), [err, setErr] = useState('');
  const [notes, setNotes] = useState({ messages: [], journal: [], counts: { message: 0, journal: 0 } });
  const [view, setView] = useState('home');          // home | msg
  const [shop, setShop] = useState(null);            // null | 'candle' | 'flower' | 'gift'
  useEffect(() => { if (!autoShop) return; const t = setTimeout(() => { setShop(autoShop); onAutoShop && onAutoShop(); }, 700); return () => clearTimeout(t); }, [autoShop]);   // eslint-disable-line   開幕橫額撳入嚟：直接打開禮物彈窗
  const [freeBusy, setFreeBusy] = useState(false);
  const [gmOpen, setGmOpen] = useState(false);          // GM 選單（右上角「⋯」）
  const [text, setText] = useState(''), [sending, setSending] = useState(false);
  const loadNotes = () => fetch('/api/notes?slot=' + slot, { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j.counts) setNotes(j); }).catch(() => {});
  useEffect(() => {
    let dead = false; setErr('');
    const go = () => fetch('/api/pet?slot=' + slot, { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (dead) return; if (j.pet) setD(j); else { setErr(REMOVED_MSG); onGone?.(slot); } }).catch(() => !dead && setErr('載入失敗'));
    go(); loadNotes(); const iv = setInterval(() => { go(); loadNotes(); }, 5000);
    return () => { dead = true; clearInterval(iv); };
  // eslint-disable-next-line
  }, [slot, rev]);
  const okey = (() => { try { return localStorage.getItem('pm_key_' + slot) || ''; } catch { return ''; } })();   // 主人密鑰（新增毛孩時由伺服器發出，只存喺主人嘅瀏覽器）
  async function post() {
    const body = text.trim(), nm = (by || '').trim();
    if (!nm) { flash('請先填寫名字'); return; }
    if (!body) return; setSending(true);
    try { const r = await fetch('/api/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot, by: nm, body, key: okey || undefined }) }); if (r.ok) { setText(''); await loadNotes(); say?.('💌 已送出，謝謝你的心意'); } else { const j = await r.json().catch(() => ({})); flash(j.detail || '送出失敗'); } } finally { setSending(false); }
  }
  const [rep, setRep] = useState(null), [repReason, setRepReason] = useState(''), [repText, setRepText] = useState(''), [repState, setRepState] = useState('');
  async function sendReport() {
    if (!repReason) return; setRepState('busy');
    try { const r = await fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ noteId: rep, reason: repReason, detail: repText, uid: uidOf() }) }); if (!r.ok) throw 0; setRepState('done'); loadNotes(); } catch { setRepState('err'); }
  }
  const closeRep = () => { setRep(null); setRepReason(''); setRepText(''); setRepState(''); };
  const uidOf = () => { try { let u = localStorage.getItem('pm_uid'); if (!u) { u = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('pm_uid', u); } return u; } catch { return 'anon' + Math.random().toString(36).slice(2); } };
  // 免費小禮物：每位訪客每隻毛孩每日 1 份；撳一下即送出，彈窗關閉，頭頂彈 3 秒確認
  const sentKey = 'pm_free_' + slot;
  const [sentToday, setSentToday] = useState(() => { try { return localStorage.getItem(sentKey) === hkDay(); } catch { return false; } });
  const dayKeyOf = (k) => 'pm_' + k + '_' + slot;
  const doneToday = (k) => { try { return localStorage.getItem(dayKeyOf(k)) === hkDay(); } catch { return false; } };
  const [toast, setToast] = useState('');
  const flash = (m) => { setToast(m); clearTimeout(flash.t); flash.t = setTimeout(() => setToast(''), 4200); };
  // 獻花／蠟燭：每位訪客每隻毛孩每日各 1 次，撳一下即送出（冇預覽）
  const flowerRot = () => {                           // 四款花輪流（每部機由隨機起點開始），花束有變化
    let i; try { i = parseInt(localStorage.getItem('pm_fl_i'), 10); } catch {}
    if (!Number.isInteger(i) || i < 0) i = Math.floor(Math.random() * FLOWER_LIST.length);
    try { localStorage.setItem('pm_fl_i', String((i + 1) % FLOWER_LIST.length)); } catch {}
    return FLOWER_LIST[i % FLOWER_LIST.length][0];
  };
  const say3 = (m) => { crowd.say('self', m, 3000); setToast(m); clearTimeout(flash.t); flash.t = setTimeout(() => setToast(''), 3000); };   // 頭頂＋提示，3 秒後消失
  async function giveDaily(kind, giftId) {
    if (freeBusy) return; setFreeBusy(true);
    const nm = d?.pet?.name || '牠';
    try {
      const r = await fetch('/api/free', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot, gift: giftId, by: (by || '').trim() || '訪客', uid: uidOf() }) });
      if (r.ok || r.status === 429) { try { localStorage.setItem(dayKeyOf(kind), hkDay()); } catch {} }
      if (r.ok) {
        if (kind === 'cd') { const msg = `🕯 你為 ${nm} 點亮了一支蠟燭`; flash(msg); crowd.say('self', msg.slice(2), 3000); }
        else say3(`🌸 你為 ${nm} 獻上了一束花`);
        trackEv(kind === 'cd' ? 'candle' : 'flower', { slot });   // R67
        refresh?.(); setShop(null);
      } else { const j = await r.json().catch(() => ({})); const m = j.detail || '今日已送，聽日再嚟探佢'; if (kind === 'fl') say3(m.includes('今日') ? '今日已獻花，聽日再嚟探牠' : m); else flash(m); setShop(null); }
    } catch { flash('送出失敗，請稍後再試'); } finally { setFreeBusy(false); }
  }
  async function giveFree(giftId) {
    if (freeBusy || (sentToday && !gm)) return; setFreeBusy(true);
    try {
      const r = await fetch('/api/free', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot, gift: giftId, by: '訪客', uid: uidOf() }) });
      if ((r.ok || r.status === 429) && !gm) { try { localStorage.setItem(sentKey, hkDay()); } catch {} setSentToday(true); }
      if (r.ok) {
        const msg = `已為 ${d?.pet?.name || '牠'} 送上 ${giftById(giftId)?.name || '小禮物'}`;
        crowd.say('self', msg, 3000); say?.('🎁 ' + msg);
        trackEv('free_gift', { slot, meta: { gift: giftId } });   // R67
        const done = refresh?.(); setShop(null);   // 鏡頭唔退出：禮物即時喺靈位層架出現
        Promise.resolve(done).then(() => emitNewGift(slot, giftId));
      } else { const j = await r.json().catch(() => ({})); say?.(j.detail || '送出失敗，請稍後再試'); }
    } catch { say?.('送出失敗，請稍後再試'); } finally { setFreeBusy(false); }
  }
  const owner = mine.includes(slot);
  const { gm } = useGm();
  const [vis, setVis] = useState(null);
  const [candles, setCandles] = useState(false), [tr, setTr] = useState({ show: false, text: '', busy: false, err: false });
  const [share, setShare] = useState(false), [album, setAlbum] = useState(false), [story, setStory] = useState(false), [list, setList] = useState(false);
  const cfg = ownerCfg((d?.gifts || []).map((g) => ({ ...g, id: g.at }))), pet = d?.pet, ex = d?.extra || {};
  const trials = (d?.trials || []).filter((id) => giftById(id)), [endNote, setEndNote] = useState(false);
  useEffect(() => { if (!(owner && d?.trialEnded)) return; try { const k = 'pm_trialend_' + slot; if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); setEndNote(true); } catch {} }, [owner, d?.trialEnded, slot]);   // 試用期完結後：主人第一次入靈位顯示一次
  const rows = useMemo(() => (gifts || []).filter((g) => g.slot === slot), [gifts, slot]);
  const groups = useMemo(() => groupGifts(rows), [rows]);
  const nGifts = groups.reduce((n, g) => n + g.n, 0);
  // 到訪：每位訪客每日記一次（主人自己唔計）
  useEffect(() => { if (owner) return; fetch('/api/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot, uid: uidOf() }) }).then((r) => r.json()).then((v) => v && v.total != null && setVis(v)).catch(() => {}); }, [slot]);   // eslint-disable-line
  useEffect(() => {
    const onList = () => setList(true), onPhoto = (ev) => (photos.length ? setViewer(Math.min(photos.length - 1, ev?.detail?.i || 0)) : pet && onZoom?.({ ...pet }));
    shrineBus.addEventListener('list', onList); shrineBus.addEventListener('photo', onPhoto);
    return () => { shrineBus.removeEventListener('list', onList); shrineBus.removeEventListener('photo', onPhoto); };
  });
  useEffect(() => {                                   // 向下掃退出、左右掃換格
    let y0 = null, x0 = null, multi = false;
    const ts = (e) => { if (e.touches.length > 1) { multi = true; y0 = null; return; } if (!e.touches.length) return; multi = false; if (e.target.closest?.('.zv-nav,.zv-sheet,.ov,.zv-list,.pv-viewer') || (window.__zvState && window.__zvState.tz > 1.02)) { y0 = null; return; }   // 放大睇緊（兩指拉近）期間，向下拖係平移，唔係退出
       y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; };
    const te = (e) => { if (y0 == null || multi || (window.__zvState && window.__zvState.tz > 1.02)) { if (!e.touches.length) { y0 = null; multi = false; } return; } const t = e.changedTouches[0], dy = t.clientY - y0, dx = t.clientX - x0; y0 = null; if (dy > 110 && Math.abs(dx) < 70) onClose?.(); };
    addEventListener('touchstart', ts, { passive: true }); addEventListener('touchend', te, { passive: true });
    return () => { removeEventListener('touchstart', ts); removeEventListener('touchend', te); };
  }, [onClose, onStep]);
  const cds = useMemo(() => rows.filter((g) => g.gift === 'cd').sort((a, b) => (b.at || 0) - (a.at || 0)), [rows]);
  const flowerCount = useMemo(() => flowerTotal(rows), [rows]);
  const anon = (n) => { const t = (n || '').trim(); return !t || t === '-' || t === '訪客'; };
  const lighters = useMemo(() => { const seen = []; for (const g of cds) { const n = (g.by || '').trim(); if (!anon(n) && !seen.includes(n) && seen.length < 2) seen.push(n); } return seen; }, [cds]);
  const epi = String(ex.epitaph || '').trim(), ownerName = String(ex.owner || '').trim();
  const isZh = (t) => { const c = (t.match(/[\u4e00-\u9fff]/g) || []).length, o = (t.match(/[A-Za-z\u00c0-\u024f\u0400-\u04ff\u3040-\u30ff\uac00-\ud7af]/g) || []).length; return c > 0 && c >= o && !/[\u3040-\u30ff\uac00-\ud7af]/.test(t); };
  useEffect(() => { setTr({ show: false, text: '', busy: false, err: false }); }, [slot, epi]);
  async function translate() {
    if (tr.text) { setTr((x) => ({ ...x, show: !x.show })); return; }
    setTr((x) => ({ ...x, busy: true, err: false }));
    try { const r = await fetch('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: epi }) }); const j = await r.json().catch(() => ({})); if (r.ok && j.zh) setTr({ show: true, text: j.zh, busy: false, err: false }); else setTr({ show: false, text: '', busy: false, err: true }); }
    catch { setTr({ show: false, text: '', busy: false, err: true }); }
  }
  const photos = useMemo(() => { const a = (ex.photos || []).filter(Boolean); return a.length ? a : pet?.photo_url ? [pet.photo_url] : []; }, [ex.photos, pet?.photo_url]);   // eslint-disable-line
  const photoKey = photos.length + '|' + (photos[0] || '').slice(-40) + '|' + (photos[photos.length - 1] || '').slice(-40);
  const [viewer, setViewer] = useState(null);
  // R65：每層彈窗都係一格 history（上一頁／左掃只退一層）
  useLayer(shop != null, () => setShop(null), 'gift');
  useLayer(view !== 'home', () => setView('home'), 'msg');
  useLayer(share, () => setShare(false), 'share');
  useLayer(album, () => setAlbum(false), 'album');
  useLayer(story, () => setStory(false), 'story');
  useLayer(viewer != null, () => setViewer(null), 'photo');
  useLayer(candles, () => setCandles(false), 'candles');
  useLayer(list, () => setList(false), 'list');
  useLayer(rep != null, () => closeRep(), 'report');
  useEffect(() => {                                   // 送出／試用／付款成功：關晒所有彈窗返回靈位，頂部提示一句
    const closeAll = () => { setShop(null); setShare(false); setCandles(false); setList(false); setView('home'); };
    const fresh = (ev) => { const g = giftById(ev?.detail?.gift); if (g && ev.detail.slot === slot) setTimeout(() => say3(`已為 ${d?.pet?.name || '牠'} 送上 ${g.name}`), 700); };
    shrineBus.addEventListener('closeall', closeAll); shrineBus.addEventListener('newgift', fresh);
    try { const e = window.__pmNewGift; if (e && e.slot === slot && Date.now() - e.t < 30000 && !e.toasted) { e.toasted = true; fresh({ detail: e }); } } catch {}   // 付款完成跳返嚟：靈位面板稍後先掛載
    return () => { shrineBus.removeEventListener('closeall', closeAll); shrineBus.removeEventListener('newgift', fresh); };
  });
  useEffect(() => { setZvPhotos(slot, photos); return () => setZvPhotos(null, []); }, [slot, photoKey]);   // eslint-disable-line
  const gold = (n) => <b className="zv-gold">{n}</b>;
  const topLine = cds.length === 0 ? '🕯 還未有人點亮蠟燭，成為第一個吧' : `🕯 ${lighters.join('、')}${cds.length > lighters.length ? ` 和另外 ${cds.length - lighters.length} 人` : ''}點亮了蠟燭`;
  const dv = d?.visits || { total: 0, today: 0 }, v = vis && (vis.total > dv.total || vis.today > dv.today) ? vis : dv;
  const listRows = [...notes.journal.map((n) => ({ ...n, pinned: true })), ...notes.messages];   // 原有日記搬入留言板：標示「主人留言」並置頂
  const badge = { flower: flowerCount, candle: candleCount(rows), heart: nGifts };
  const tap = (id) => {
    if (id === 'share') return setShare(true);
    if (id === 'keep') return onUnlock?.(slot);
    if (id === 'msg') { setView((x) => (x === id ? 'home' : id)); return; }
    if (id === 'candle') { if (!gm && doneToday('cd')) return flash('今日已為牠點過蠟燭，聽日再嚟探佢'); return giveDaily('cd', 'cd'); }
    if (id === 'flower') { if (!gm && doneToday('fl')) return say3('今日已獻花，聽日再嚟探牠'); return giveDaily('fl', flowerRot()); }
    setShop(id);
  };
  return (
    <div className="zv" role="dialog" aria-label="靈位">
      <div className={'zv-dim' + (flat ? ' flat' : '')} aria-hidden="true"><i /><i /><i /><i /></div>
      <button className="zv-back" onClick={() => goBack(onClose)} aria-label="返回">‹ 返回</button>
      {!pet ? <div className="zv-load">{err || '載入中…'}</div> : (<>
        <div className="zv-top">
          <Fit className="zv-name" max={isNarrow() ? 28 : 36} min={12}>{pet.name}</Fit>
          {fmtRange(ex.born, ex.passed) && <Fit className="zv-dates" max={isNarrow() ? 14 : 16} min={10}>{fmtRange(ex.born, ex.passed)}</Fit>}
          {epi && (<>
            <Fit className="zv-epi" max={isNarrow() ? 14 : 16} min={10} lines={2}><i>「{epi}」</i>{ownerName && <small> — {ownerName}</small>}</Fit>
            {!isZh(epi) && (<>
              <button className="zv-tr" onClick={translate} disabled={tr.busy}>{tr.busy ? '翻譯中…' : tr.show ? '🌐 隱藏翻譯' : '🌐 查看翻譯'}</button>
              {tr.err && <small className="zv-tr-err">暫時未能翻譯</small>}
              {tr.show && tr.text && <Fit className="zv-epi zv-tr-txt" max={13} min={10} lines={2}>{tr.text}</Fit>}
            </>)}
          </>)}
          <Fit className="zv-candle" max={isNarrow() ? 13 : 14} min={10}>
            <button onClick={() => cds.length > 0 && setCandles(true)} disabled={cds.length === 0} className={cds.length ? 'has' : ''}>
              {cds.length === 0 ? '🕯 還未有人點亮蠟燭，成為第一個吧' : lighters.length === 0 ? `🕯 ${cds.length} 位朋友點亮了蠟燭` : (<>🕯 {lighters.map((n, i) => <span key={n}>{i > 0 && '、'}{gold(n)}</span>)}{cds.length > lighters.length ? ` 和另外 ${cds.length - lighters.length} 人` : ''}點亮了蠟燭</>)}
            </button>
          </Fit>
          <Fit className="zv-vis" max={12} min={9}>🐾 {v.total} 人來看過・今日 {v.today} 人</Fit>
          {owner && (endNote || trials.length > 0) && (<div className="zv-promo">
          {endNote && <p className="zv-note">試用期已經完結，試用嘅背景同佈置已經收回，牠嘅相片同紀念語都仍然喺度。想再用可以喺「佈置」揀返。</p>}
          {d?.launch?.remind && trials.length > 0 && <p className="zv-note">🕯 你為牠揀嘅背景同佈置試用至 12月31日，想繼續保留可以喺「佈置」入面保留。</p>}
          {trials.length > 0 && <div className="zv-trials">{trials.map((id) => (<span key={id}>{giftById(id).name}<em>試用中</em></span>))}</div>}
        </div>)}
          {(cfg.album || cfg.story || cfg.track || (owner && photos.length < 5)) && <div className="zv-chips">{owner && photos.length < 5 && <button onClick={() => onUnlock?.(slot)}>＋ 上載相片（{photos.length}/5）</button>}{cfg.album && <button onClick={() => setAlbum(true)}>📷 回憶相簿</button>}{cfg.story && <button onClick={() => setStory(true)}>📜 生平故事</button>}{cfg.track && <MusicBtn track={cfg.track} />}</div>}
        </div>
        {flat && (<div className="zv-flat"><button className="zv-frame" onClick={() => (photos.length ? setViewer(0) : pet && onZoom?.({ ...pet }))} aria-label="放大相片">{photos[0] ? <img src={photos[0]} alt={pet.name} /> : <span style={{ fontSize: 64 }}>🐾</span>}</button></div>)}
        {gm && (<div className="zv-gm">
          <button className="zv-more" onClick={() => setGmOpen((v) => !v)} aria-label="更多" aria-expanded={gmOpen}>⋯</button>
          {gmOpen && <div className="zv-gm-menu">{pet.photo_url && <GmBtn label="GM 刪除相片" action="deletePhoto" payload={{ slot }} />}<GmBtn label="GM 刪除此毛孩" action="deletePet" payload={{ slot }} /></div>}
        </div>)}
        {view !== 'home' && (
          <section className="zv-sheet">
            <h4>💌 留言板<button className="pp-back" onClick={() => setView('home')}>× 關閉</button></h4>
            {view === 'msg' && (d?.wishes || []).length > 0 && <div className="zv-wishes"><b>🙏 祈福心願</b>{d.wishes.map((w, i) => (<p key={i}>「{w.wish}」<small> — {w.by}</small></p>))}</div>}
            <input className="pp-by" type="text" placeholder="你的名字（必填）" maxLength={10} value={by} onChange={(e) => setBy(e.target.value)} />
            <div className="pp-form">
              <textarea rows={2} maxLength={200} placeholder={okey && owner ? '寫一句話（會標示為「主人留言」並置頂）…' : '留一句話給牠…'} value={text} onChange={(e) => setText(e.target.value)} />
              <button disabled={sending || !text.trim() || !(by || '').trim()} onClick={post}>送出</button>
            </div>
            <div className="sh-list">
              {listRows.length === 0 && <i className="sh-empty">還沒有內容，來寫第一則吧。</i>}
              {listRows.map((n) => (<div className={'sh-note' + (n.pinned ? ' pinned' : '')} key={n.id}>{n.pinned && <em className="sh-pin">主人留言</em>}<b>{n.by}</b><span>{n.body}</span><time>{new Date(n.at).toLocaleDateString('zh-HK')}</time><button className="sh-rep" onClick={() => setRep(n.id)} aria-label="檢舉留言">檢舉</button><GmBtn action="deleteNote" payload={{ id: n.id }} after={loadNotes} /></div>))}
            </div>
          </section>
        )}
        {rep != null && (
          <div className="ov rep-ov" onPointerDown={(e) => e.target === e.currentTarget && closeRep()}>
            <div className="card rep-card">
              <button className="x" onClick={closeRep} aria-label="關閉">×</button>
              {repState === 'done' ? (<><h3>檢舉留言</h3><p className="rep-done">已收到，我們會盡快處理</p><button className="nb" style={{ width: '100%' }} onClick={closeRep}>好</button></>) : (<>
                <h3>檢舉留言</h3>
                <div className="rep-opts">{['粗口／騷擾', '廣告', '與毛孩無關', '其他'].map((x) => (<label key={x} className={repReason === x ? 'on' : ''}><input type="radio" name="rr" checked={repReason === x} onChange={() => setRepReason(x)} />{x}</label>))}</div>
                <textarea rows={3} maxLength={200} placeholder={repReason === '其他' ? '請補充原因…' : '補充說明（可不填）'} value={repText} onChange={(e) => setRepText(e.target.value)} />
                {repState === 'err' && <p className="rep-err">送出失敗，請稍後再試</p>}
                <button className="nb" style={{ width: '100%' }} disabled={!repReason || repState === 'busy'} onClick={sendReport}>{repState === 'busy' ? '送出中…' : '送出檢舉'}</button>
              </>)}
            </div>
          </div>
        )}
        <nav className="zv-nav" aria-label="操作">
          {NAV.map(([id, ic, lb]) => (<button key={id} className={view === id ? 'on' : ''} onClick={() => tap(id)}><span className="ico">{ic}{badge[id] > 0 && <sup>{badge[id] > 999 ? '999+' : badge[id]}</sup>}</span><i>{lb}</i></button>))}
        </nav>
      </>)}
      {toast && <div className="zv-toast" role="status">{toast}</div>}
      {shop === 'heart' && pet && createPortal(<HeartShop rows={rows} pet={{ ...pet, frame: cfg.frame, bg: cfg.bg }} species={d?.species} launchMode={launchMode} sentToday={sentToday && !gm} onFree={giveFree} by={by} setBy={setBy} busy={busy || freeBusy} buy={async (s2, id) => { const ok = await buy(s2, id); if (ok) setShop(null); }} onClose={() => setShop(null)} />, document.body)}
      {share && createPortal(<ShareModal onAdd={onAdd} d={d} slot={slot} owner={owner} candles={candleCount(rows)} flowers={flowerCount} onClose={() => setShare(false)} say={say} />, document.body)}
      {album && createPortal(<AlbumModal slot={slot} name={pet?.name} owner={owner} say={say} onClose={() => setAlbum(false)} />, document.body)}
      {story && createPortal(<StoryModal slot={slot} name={pet?.name} owner={owner} say={say} onClose={() => setStory(false)} />, document.body)}
      {viewer != null && createPortal(<PhotoViewer urls={photos} start={viewer} name={pet?.name} onAlbum={cfg.album ? () => { setViewer(null); setAlbum(true); } : undefined} onClose={() => setViewer(null)} />, document.body)}
      {candles && createPortal(<div className="ov gs-ov" onPointerDown={(e) => e.target === e.currentTarget && setCandles(false)}><div className="card gshop shop2 zv-list"><button className="x" onClick={() => setCandles(false)} aria-label="關閉">×</button><header><h2>🕯 點亮蠟燭嘅人</h2><small>{pet?.name} · 共 {cds.length} 支</small></header><div className="gs-body">{cds.map((c, i) => (<div key={c.id || i} className="s2-row"><span className="e" style={{ fontSize: 26, width: 44, textAlign: 'center' }}>🕯</span><span className="t"><b>{anon(c.by) ? '一位朋友' : c.by.trim()}</b><i>{c.at ? new Date(c.at).toLocaleString('zh-HK', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</i></span></div>))}</div></div></div>, document.body)}
      {list && createPortal(<div className="ov gs-ov" onPointerDown={(e) => e.target === e.currentTarget && setList(false)}><div className="card gshop shop2 zv-list"><button className="x" onClick={() => setList(false)} aria-label="關閉">×</button><header><h2>🎁 全部禮物</h2><small>{pet?.name} · 共 {nGifts} 份</small></header><div className="gs-body">{groups.length === 0 && <p className="s2-desc">未有禮物</p>}{groups.map((g) => { const c = giftById(g.id); return (<div key={g.id} className="s2-row">{g.free ? <span className="e" style={{ fontSize: 30, width: 52, textAlign: 'center' }}>{c.icon}</span> : <Icon id={g.id} species={d?.species} size={52} />}<span className="t"><b>{c.name}{g.n > 1 ? ` ×${g.n}` : ''}</b><i>{g.free ? '免費小禮物 · 7 日' : g.names.length ? '♡ ' + g.names.join('、') : '特別心意'}</i></span></div>); })}</div></div></div>, document.body)}
    </div>
  );
}
