'use client';
// 紀念島通告板（第三十二輪改良）：📖 回憶分享 · 🎂 今天 · 💗 安慰的話。全部真實數據（資料庫），冇假人數。
import { useEffect, useRef, useState } from 'react';
import { slotLabel } from '../../lib/gifts';
import { SITE } from '../../lib/site';
import { NoticeModal } from './Panels';
import ReportModal from './ReportModal';
import PawImg from './PawImg';

const TABS = [['mem', '📖 回憶分享'], ['today', '🎂 今天'], ['comfort', '💗 安慰的話']];
const SORTS = [['rec', '為你推薦'], ['new', '最新'], ['liked', '最多心心'], ['talk', '最多留言']];
const ago = (t) => { const m = Math.max(1, Math.floor((Date.now() - t) / 60000)); return m < 60 ? m + ' 分鐘前' : m < 1440 ? Math.floor(m / 60) + ' 小時前' : Math.floor(m / 1440) + ' 天前'; };
const uidOf = () => { try { let u = localStorage.getItem('pm_uid'); if (!u) { u = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('pm_uid', u); } return u; } catch { return 'anon' + Math.random().toString(36).slice(2); } };
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.detail || j.error || 'HTTP ' + r.status); return j; });
const keyOf = (slot) => { try { return localStorage.getItem('pm_key_' + slot) || undefined; } catch { return undefined; } };
function toJpeg(file) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const k = Math.min(1, 800 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.82)); };
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('無法讀取相片')); }; im.src = u;
  });
}

export default function BoardModal({ onClose, notices, demo, onPublished, onOpenPet, by, setBy, mine = [], myInfo = {}, onToast, gm = false, gmToken = '', startNotice = false }) {
  const [tab, setTab] = useState('mem'), [notice, setNotice] = useState(startNotice), [report, setReport] = useState(null), [msg, setMsg] = useState('');
  const flash = (t) => { setMsg(t); clearTimeout(flash.t); flash.t = setTimeout(() => setMsg(''), 2600); onToast && onToast(t); };
  const name = () => (by || '').trim();
  const needName = () => { if (name()) return true; flash('請先填寫名字'); return false; };
  const saveName = (v) => { setBy(v); try { localStorage.setItem('pm_by', v.trim()); } catch {} };
  if (notice) return <NoticeModal notices={notices} gm={gm} gmToken={gmToken} onClose={() => setNotice(false)} onPublished={onPublished} />;
  const top = notices?.[0];
  const ctx = { name, needName, flash, setReport, onOpenPet, mine, myInfo };
  return (
    <div className="ov bd-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card board">
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <header className="bd-hd">
          <div><h2>紀念島通告板</h2><small>回憶、紀念日同溫柔嘅話，都貼喺呢度。</small></div>
          {(top || gm) && <button className="bd-notice" onClick={() => setNotice(true)}><b>{gm ? '📢 通告／更新管理' : '📢 館長通告'}</b><span>{top?.body || 'GM 可在此新增紀念島通告及最近更新項目'}</span></button>}
        </header>
        <div className="bd-cats">{TABS.map(([id, lb]) => (<button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{lb}</button>))}</div>
        {(tab === 'mem' || tab === 'comfort') && <input className="bd-name" type="text" maxLength={10} placeholder="你的名字（留言、心心要填）" value={by || ''} onChange={(e) => saveName(e.target.value)} />}
        {tab === 'mem' && <Memories {...ctx} />}
        {tab === 'today' && <Today {...ctx} />}
        {tab === 'comfort' && <Comfort {...ctx} />}
        {msg && <div className="bd-toast">{msg}</div>}
      </div>
      {report && <ReportModal type={report.type} id={report.id} onClose={() => setReport(null)} />}
    </div>
  );
}

/* ---------- 📖 回憶分享 ---------- */
function Memories({ name, needName, flash, setReport, onOpenPet, mine, myInfo }) {
  const [sort, setSort] = useState('rec'), [data, setData] = useState(null), [open, setOpen] = useState(null), [comp, setComp] = useState(false);
  const load = () => fetch(`/api/memories?sort=${sort}&uid=${uidOf()}`, { cache: 'no-store' }).then((r) => r.json()).then(setData).catch(() => setData({ items: [], sharers: 0, count: 0 }));
  useEffect(() => { setData(null); load(); }, [sort]);   // eslint-disable-line
  const like = async (n) => {
    if (n.liked || !needName()) return;
    setData((d) => ({ ...d, items: d.items.map((x) => (x.id === n.id ? { ...x, liked: true, likes: x.likes + 1 } : x)) }));
    try { await post('/api/memories', { action: 'like', id: n.id, uid: uidOf(), by: name() }); } catch (e) { flash(e.message); load(); }
  };
  const share = async (n) => {
    const url = `${SITE}/hall?id=${n.slot + 1}`, text = `${n.pet} 嘅回憶 — 毛孩紀念島`;
    try { if (navigator.share) { await navigator.share({ title: text, text: n.body.slice(0, 60), url }); return; } await navigator.clipboard.writeText(url); flash('已複製連結'); } catch {}
  };
  const items = data?.items;
  return (<>
    <p className="bd-stat">{data ? (data.count > 0 ? `${data.sharers} 位小夥伴正在分享 ${data.count} 段回憶` : '未有回憶，成為第一個分享嘅人吧') : '載入中…'}</p>
    <div className="bd-sorts">{SORTS.map(([id, lb]) => (<button key={id} className={sort === id ? 'on' : ''} onClick={() => setSort(id)}>{lb}</button>))}
      {mine.length > 0 && <button className="bd-write" onClick={() => setComp(true)}>✏️ 寫一篇回憶</button>}</div>
    {comp && <Composer mine={mine} myInfo={myInfo} flash={flash} onClose={() => setComp(false)} onDone={() => { setComp(false); load(); }} />}
    <div className="bd-grid">
      {items && items.length === 0 && <i className="bd-empty">主人可以喺自己毛孩嘅名下寫一篇短文。</i>}
      {items && items.map((n) => (
        <article key={n.id} className="bd-card journal">
          <div className="bd-top">
            <div className="bd-av">{n.petPhoto ? <img src={n.petPhoto} alt="" /> : <PawImg />}</div>
            <div className="bd-who"><b>{n.pet}</b><small>#{slotLabel(n.slot)}</small></div>
            <time>{ago(n.at)}</time>
          </div>
          {n.photo && <div className="bd-photo"><img src={n.photo} alt={n.pet} /></div>}
          <p>{n.body}</p>
          <footer>
            <button className={'lk' + (n.liked ? ' on' : '')} onClick={() => like(n)} aria-label="心心">{n.liked ? '❤️' : '🤍'} {n.likes}</button>
            <button className="lk" onClick={() => setOpen(open === n.id ? null : n.id)} aria-label="留言">💬 {n.talk}</button>
            <button className="lk" onClick={() => share(n)}>分享</button>
            <button className="go" onClick={() => onOpenPet(n.slot)}>探望 {n.pet}</button>
            <button className="rp" onClick={() => setReport({ type: 'memory', id: n.id })}>檢舉</button>
          </footer>
          {open === n.id && <Comments id={n.id} name={name} needName={needName} flash={flash} setReport={setReport} onAdded={() => setData((d) => ({ ...d, items: d.items.map((x) => (x.id === n.id ? { ...x, talk: x.talk + 1 } : x)) }))} />}
        </article>
      ))}
    </div>
  </>);
}
function Comments({ id, name, needName, flash, setReport, onAdded }) {
  const [list, setList] = useState(null), [t, setT] = useState('');
  const load = () => fetch('/api/memories?comments=' + id, { cache: 'no-store' }).then((r) => r.json()).then((j) => setList(j.comments || [])).catch(() => setList([]));
  useEffect(() => { load(); }, [id]);   // eslint-disable-line
  const send = async () => { if (!t.trim() || !needName()) return; try { await post('/api/memories', { action: 'comment', id, by: name(), body: t, uid: uidOf() }); setT(''); onAdded(); load(); } catch (e) { flash(e.message); } };
  return (
    <div className="bd-cm">
      {list === null ? <i>載入中…</i> : list.length === 0 ? <i>未有留言</i> : list.map((c) => (<p key={c.id}><b>{c.by}</b> {c.body}<button className="rp" onClick={() => setReport({ type: 'mcomment', id: c.id })}>檢舉</button></p>))}
      <div className="bd-cmf"><input type="text" maxLength={200} placeholder="寫一句話…" value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} /><button onClick={send} disabled={!t.trim()}>送出</button></div>
    </div>
  );
}
function Composer({ mine, myInfo, flash, onClose, onDone }) {
  const [slot, setSlot] = useState(mine[0]), [text, setText] = useState(''), [photo, setPhoto] = useState(null), [busy, setBusy] = useState(false), fileRef = useRef();
  const send = async () => {
    if (!text.trim()) return; setBusy(true);
    try { await post('/api/memories', { action: 'create', slot, body: text, photo, key: keyOf(slot) }); flash('已發佈'); onDone(); } catch (e) { flash(e.message || '發佈失敗'); } finally { setBusy(false); }
  };
  return (
    <div className="bd-comp">
      {mine.length > 1 && <select value={slot} onChange={(e) => setSlot(+e.target.value)}>{mine.map((s) => <option key={s} value={s}>{myInfo[s]?.name || '#' + slotLabel(s)}</option>)}</select>}
      <textarea rows={4} maxLength={500} placeholder={`寫低你同${myInfo[slot]?.name || '牠'}嘅回憶（最多 500 字）`} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="bd-cf-row">
        <button type="button" onClick={() => fileRef.current?.click()}>{photo ? '更換相片' : '📷 加 1 張相'}</button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { setPhoto(await toJpeg(f)); } catch (x) { flash(x.message); } }} />
        {photo && <><img className="bd-cf-th" src={photo} alt="" /><button type="button" onClick={() => setPhoto(null)}>移除</button></>}
        <span className="bd-cf-n">{text.length}/500</span>
      </div>
      <div className="bd-cf-row"><button className="go" disabled={busy || !text.trim()} onClick={send}>{busy ? '發佈中…' : '發佈'}</button><button type="button" onClick={onClose}>取消</button></div>
    </div>
  );
}

/* ---------- 🎂 今天 ---------- */
function Today({ name, flash, onOpenPet }) {
  const [items, setItems] = useState(null), [lit, setLit] = useState(() => { try { return JSON.parse(localStorage.getItem('pm_today_lit') || '{}'); } catch { return {}; } });
  const hk = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  useEffect(() => { fetch('/api/today', { cache: 'no-store' }).then((r) => r.json()).then((j) => setItems(j.items || [])).catch(() => setItems([])); }, []);
  const light = async (n) => {
    try { await post('/api/free', { slot: n.slot, gift: 'cd', by: name(), uid: uidOf() }); } catch (e) { flash(e.message || '今日已點過'); }
    const next = { ...lit, [hk + ':' + n.slot]: 1 }; setLit(next); try { localStorage.setItem('pm_today_lit', JSON.stringify(Object.fromEntries(Object.entries(next).filter(([k]) => k.startsWith(hk))))); } catch {}
    flash('🕯 已為 ' + n.name + ' 點亮蠟燭');
  };
  return (<>
    <h3 className="bd-h3">今天我們懷念</h3>
    <div className="bd-today">
      {items === null && <i className="bd-empty">載入中…</i>}
      {items && items.length === 0 && <i className="bd-empty">今日暫時未有，去探吓其他小天使吧</i>}
      {items && items.map((n) => (
        <div key={n.kind + n.slot} className="bd-trow">
          <div className="bd-av">{n.photo ? <img src={n.photo} alt="" /> : <PawImg />}</div>
          <div className="bd-who"><b>{n.name}</b><small>{n.kind === 'birthday' ? '🎂 今天生日' : '🕯 今天我們懷念牠'}</small></div>
          <button className="lk" disabled={!!lit[hk + ':' + n.slot]} onClick={() => light(n)}>{lit[hk + ':' + n.slot] ? '🕯 已點亮' : '🕯 點一支蠟燭'}</button>
          <button className="go" onClick={() => onOpenPet(n.slot)}>探望</button>
        </div>
      ))}
    </div>
  </>);
}

/* ---------- 💗 安慰的話 ---------- */
const PASTEL = ['#fff3b8', '#ffd9de', '#d8f0d4', '#d6e8fb', '#f1defa', '#ffe3c4'];
function Comfort({ name, needName, flash, setReport }) {
  const [items, setItems] = useState(null), [comp, setComp] = useState(false), [t, setT] = useState(''), [thx, setThx] = useState(() => { try { return JSON.parse(localStorage.getItem('pm_thanked') || '[]'); } catch { return []; } });
  const load = () => fetch('/api/comfort', { cache: 'no-store' }).then((r) => r.json()).then((j) => setItems(j.items || [])).catch(() => setItems([]));
  useEffect(() => { load(); }, []);
  const send = async () => { if (!t.trim() || !needName()) return; try { await post('/api/comfort', { action: 'create', by: name(), body: t, uid: uidOf() }); setT(''); setComp(false); flash('已貼上，謝謝你'); load(); } catch (e) { flash(e.message || '送出失敗'); } };
  const thank = async (n) => {
    if (thx.includes(n.id)) return;
    const nx = [...thx, n.id]; setThx(nx); try { localStorage.setItem('pm_thanked', JSON.stringify(nx.slice(-300))); } catch {}
    setItems((l) => l.map((x) => (x.id === n.id ? { ...x, thanks: x.thanks + 1 } : x)));
    try { await post('/api/comfort', { action: 'thank', id: n.id, uid: uidOf() }); } catch {}
  };
  return (<>
    <p className="bd-stat">留俾所有正在傷心嘅人。讀一則，或者為陌生人留一則。</p>
    {comp && (<div className="bd-comp"><textarea rows={3} maxLength={120} placeholder="寫一句安慰嘅話（最多 120 字）" value={t} onChange={(e) => setT(e.target.value)} /><div className="bd-cf-row"><button className="go" disabled={!t.trim()} onClick={send}>貼上</button><button onClick={() => setComp(false)}>取消</button><span className="bd-cf-n">{t.length}/120</span></div></div>)}
    <div className="bd-wall">
      <button className="bd-note add" onClick={() => setComp(true)}><span className="pin" />📌 貼上我的留言</button>
      {items === null && <i className="bd-empty">載入中…</i>}
      {items && items.map((n) => (
        <div key={n.id} className="bd-note" style={{ background: PASTEL[n.id % PASTEL.length], transform: `rotate(${((n.id * 7) % 5) - 2}deg)` }}>
          <span className="pin" />
          <p>{n.body}</p>
          <footer><b>— {n.by}</b><button className={'th' + (thx.includes(n.id) ? ' on' : '')} onClick={() => thank(n)}>❤ 謝謝 {n.thanks}</button><button className="rp" onClick={() => setReport({ type: 'comfort', id: n.id })}>檢舉</button></footer>
        </div>
      ))}
    </div>
    {items && items.length === 0 && <i className="bd-empty">未有留言，成為第一個吧。</i>}
  </>);
}
