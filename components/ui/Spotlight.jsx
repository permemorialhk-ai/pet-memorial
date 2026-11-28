'use client';
// 「今日掛念」畫架購買視窗：預覽 → 付款（Stripe；開幕免費期／GM 免費照用）。每日最多 6 個名額。
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import PawImg from './PawImg';
import { HeartShop } from './Shop';
import { slotLabel, giftById, ownerCfg, FLOWER_LIST } from '../../lib/gifts';
import { crowd } from '../../lib/crowd';

const money = (c) => 'HK$' + (c / 100).toFixed(0);
const WD = ['日', '一', '二', '三', '四', '五', '六'];
const mdOf = (d) => { const [, m, dd] = d.split('-'); return `${+m}月${+dd}日`; };
function Card({ photo, name, year, msg, big }) {
  return (
    <div className={'sp-card' + (big ? ' big' : '')}>
      <div className="sp-lb">今日掛念</div>
      <div className="sp-ph">{photo ? <img src={photo} alt={name} /> : <PawImg />}</div>
      <div className="sp-nm">{name || '—'}</div>
      {year ? <div className="sp-yr">{year}</div> : null}
      {msg ? <div className="sp-msg">「{msg}」</div> : null}
    </div>
  );
}
const hkDay = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const uidOf = () => { try { let u = localStorage.getItem('pm_uid'); if (!u) { u = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('pm_uid', u); } return u; } catch { return 'anon' + Math.random().toString(36).slice(2); } };
const yearOf = (v) => (String(v || '').match(/^\d{4}/) || [''])[0];
export default function SpotlightModal({ current, onClose, onGo, onBook, mine = [], myInfo = {}, by, setBy, gm, launchMode, busy, gifts = [], buy, say, refresh }) {
  const target = current?.slot ?? null;                      // 三個大掣全部送俾而家畫架顯示緊嗰隻毛孩
  const [info, setInfo] = useState(null), [pick, setPick] = useState(null), [msg, setMsg] = useState(''), [day, setDay] = useState(null), [cal, setCal] = useState(false), [err, setErr] = useState('');
  const [q, setQ] = useState(''), [res, setRes] = useState(null), [mineList, setMineList] = useState([]);
  const [note, setNote] = useState(''), [fb, setFb] = useState(false), [shop, setShop] = useState(false), [tpet, setTpet] = useState(null);
  const flashNote = (m) => { setNote(m); clearTimeout(flashNote.t); flashNote.t = setTimeout(() => setNote(''), 3000); };
  useEffect(() => { fetch('/api/spotlight', { cache: 'no-store' }).then((r) => r.json()).then((j) => { setInfo(j); setDay(j.minDay); }).catch(() => {}); }, []);
  // 我的毛孩快捷揀選：每次打開向伺服器讀取，只列出仍然存在嘅
  useEffect(() => {
    let dead = false;
    Promise.all(mine.map((sl) => fetch('/api/pet?slot=' + sl, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => (j?.pet ? { slot: sl, name: j.pet.name, photo: j.pet.photo_url, year: yearOf(j.extra?.passed) || yearOf(j.extra?.born) } : null)).catch(() => null))).then((a) => !dead && setMineList(a.filter(Boolean)));
    return () => { dead = true; };
  }, [mine.join()]);   // eslint-disable-line
  // 今日畫架毛孩資料（送禮物彈窗用）
  useEffect(() => { if (target == null) return; let dead = false; fetch('/api/pet?slot=' + target, { cache: 'no-store' }).then((r) => r.json()).then((j) => !dead && j.pet && setTpet({ ...j.pet, slot: target, species: j.species })).catch(() => {}); return () => { dead = true; }; }, [target]);
  // 搜尋（同服務台一樣，即時列出）
  useEffect(() => {
    const s = q.trim(); if (!s) { setRes(null); return; }
    let dead = false; const t = setTimeout(() => { fetch('/api/find?q=' + encodeURIComponent(s), { cache: 'no-store' }).then((r) => r.json()).then((j) => !dead && setRes(j.items || [])).catch(() => !dead && setRes([])); }, 250);
    return () => { dead = true; clearTimeout(t); };
  }, [q]);
  const choose = (slot, name, photo) => {
    setPick({ slot, name, photo: photo || null, year: '' }); setQ(''); setRes(null); setErr('');
    fetch('/api/pet?slot=' + slot, { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (!j.pet) return; const e = j.extra || {}; setPick({ slot, name: j.pet.name, photo: j.pet.photo_url, year: yearOf(e.passed) || yearOf(e.born) }); }).catch(() => {});
  };
  // 獻花／點蠟燭：撳一下即完成（規則同靈位一樣：每人每隻每日各 1 次；GM 由伺服器判斷無上限）
  const dk = (k) => 'pm_' + k + '_' + target;
  const doneToday = (k) => { try { return localStorage.getItem(dk(k)) === hkDay(); } catch { return false; } };
  const flowerRot = () => { let i; try { i = parseInt(localStorage.getItem('pm_fl_i'), 10); } catch {} if (!Number.isInteger(i) || i < 0) i = Math.floor(Math.random() * FLOWER_LIST.length); try { localStorage.setItem('pm_fl_i', String((i + 1) % FLOWER_LIST.length)); } catch {} return FLOWER_LIST[i % FLOWER_LIST.length][0]; };
  async function give(kind) {
    if (fb || target == null) return;
    const nm = current?.name || '牠';
    if (!gm && doneToday(kind)) { const m = kind === 'fl' ? '今日已獻花，聽日再嚟探牠' : '今日已為牠點過蠟燭，聽日再嚟探佢'; flashNote(m); crowd.say('self', m, 3000); return; }
    setFb(true);
    try {
      const r = await fetch('/api/free', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot: target, gift: kind === 'fl' ? flowerRot() : 'cd', by: (by || '').trim() || '訪客', uid: uidOf() }) });
      if (r.ok || r.status === 429) { try { localStorage.setItem(dk(kind), hkDay()); } catch {} }
      if (r.ok) { const m = kind === 'fl' ? `🌸 你為 ${nm} 獻上了一束花` : `🕯 你為 ${nm} 點亮了一支蠟燭`; flashNote(m); crowd.say('self', m.slice(2), 3000); refresh?.(); }
      else { const j = await r.json().catch(() => ({})); flashNote(kind === 'fl' ? '今日已獻花，聽日再嚟探牠' : (j.detail || '今日已送，聽日再嚟探佢')); }
    } catch { flashNote('送出失敗，請稍後再試'); } finally { setFb(false); }
  }
  // 送禮物：打開同靈位一樣嘅禮物彈窗
  const sentKey = 'pm_free_' + target;
  const [sentToday, setSentToday] = useState(() => { try { return localStorage.getItem(sentKey) === hkDay(); } catch { return false; } });
  async function giveFree(giftId) {
    if (fb || (sentToday && !gm)) return; setFb(true);
    try {
      const r = await fetch('/api/free', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot: target, gift: giftId, by: '訪客', uid: uidOf() }) });
      if ((r.ok || r.status === 429) && !gm) { try { localStorage.setItem(sentKey, hkDay()); } catch {} setSentToday(true); }
      if (r.ok) { const m = `已為 ${current?.name || '牠'} 送上 ${giftById(giftId)?.name || '小禮物'}`; crowd.say('self', m, 3000); flashNote('🎁 ' + m); refresh?.(); setShop(false); }
      else { const j = await r.json().catch(() => ({})); flashNote(j.detail || '送出失敗，請稍後再試'); }
    } catch { flashNote('送出失敗，請稍後再試'); } finally { setFb(false); }
  }
  const trows = useMemo(() => (gifts || []).filter((g) => g.slot === target), [gifts, target]);
  const tcfg = useMemo(() => ownerCfg(trows), [trows]);

  const days = info?.days || {}, max = info?.max || 6, price = info?.price || 2800;
  const full = (d) => (days[d] || 0) >= max;
  const months = useMemo(() => {
    if (!info) return [];
    const out = [], a = new Date(info.minDay + 'T00:00:00Z'), z = new Date(info.maxDay + 'T00:00:00Z');
    for (let t = new Date(a); t <= z; t = new Date(t.getTime() + 864e5)) {
      const k = t.toISOString().slice(0, 7); let m = out[out.length - 1]; if (!m || m.k !== k) { m = { k, lead: t.getUTCDay(), cells: [] }; out.push(m); }
      m.cells.push(t.toISOString().slice(0, 10));
    }
    return out;
  }, [info]);
  const label = day && info && day !== info.minDay ? mdOf(day) : '今日';
  const nm = pick?.name || '牠';
  const todayFull = info && day && full(day);
  const go = async () => { setErr(''); if (!pick || !day) return; const r = await onBook({ slot: pick.slot, day, message: msg.trim() }); if (r && r.error) setErr(r.error); else if (r && r.ok) onClose(); };
  return (
    <div className="ov sp-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card sp-modal">
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        {/* 1 頂部：而家顯示緊嘅毛孩 */}
        {current && (
          <div className="sp-now">
            <small>現正亮燈 · {current.kind === 'paid' ? '今日掛念' : '今日紀念'}</small>
            <div className="sp-now-row"><span className="sp-av">{current.photoUrl ? <img src={current.photoUrl} alt="" /> : <PawImg />}</span><div><b>{current.name}</b>{current.year ? <small> · {current.year}</small> : null}{current.message ? <p>「{current.message}」</p> : null}</div><button className="go" onClick={() => onGo(current.slot)}>探望</button></div>
          </div>
        )}
        {/* 2 三個大掣 */}
        {current && (<>
          <div className="sp-acts">
            <button disabled={fb} onClick={() => give('fl')}><i>🌸</i>獻花</button>
            <button disabled={fb} onClick={() => give('cd')}><i>🕯</i>點蠟燭</button>
            <button disabled={fb || !tpet} onClick={() => setShop(true)}><i>🎁</i>送禮物</button>
          </div>
          {note && <p className="sp-note" role="status">{note}</p>}
        </>)}
        {/* 3 分隔線＋標題 */}
        <hr className="sp-hr" />
        <h2>讓大家一起記得你的毛孩</h2>
        {/* 4 搜尋 */}
        <input className="sp-find" type="text" placeholder="輸入毛孩名字或編號" maxLength={20} value={q} onChange={(e) => setQ(e.target.value)} />
        {res && (res.length === 0 ? <p className="dk-none">搵唔到，試吓其他名字或編號。</p> : (
          <div className="dk-res">{res.map((p) => (<button key={p.slot} onClick={() => choose(p.slot, p.name, p.photo)}><span className="dk-av">{p.photo ? <img src={p.photo} alt="" /> : <PawImg />}</span><b>{p.name}</b><small>{p.floor}F · #{p.no}</small><i>揀 ›</i></button>))}</div>
        ))}
        {mineList.length > 0 && (<div className="sp-mine"><small>我的毛孩</small>{mineList.map((m) => (<button key={m.slot} className={pick?.slot === m.slot ? 'on' : ''} onClick={() => choose(m.slot, m.name, m.photo)}>{m.name}・#{slotLabel(m.slot)}</button>))}</div>)}
        {/* 5 揀中之後 */}
        {pick && (<>
          <div className="sp-prev"><small>大家會見到嘅樣子</small><Card photo={pick.photo} name={pick.name} year={pick.year} msg={msg.trim()} /></div>
          <label className="sp-lbl">俾見到牠嘅人留幾句說話（選填）<input type="text" maxLength={60} placeholder={`例如：今日係 ${nm} 嘅生日，多謝你嚟睇牠`} value={msg} onChange={(e) => setMsg(e.target.value)} /></label>
          <label className="sp-lbl">你的名字<input type="text" maxLength={10} placeholder="例如：小明" value={by || ''} onChange={(e) => setBy(e.target.value)} /></label>
          {err && <p className="rep-err">{err}</p>}
          {todayFull && <p className="rep-err">{label === '今日' ? '今日' : label}名額已滿，請揀其他日期</p>}
          <button className="nb sp-buy" disabled={busy || !day || todayFull} onClick={go}>{gm ? '送出' : `${label}將 ${nm} 放上畫架・${money(price)}`}</button>
          <button className="sp-cal-t" onClick={() => setCal((v) => !v)}>揀其他日期 {cal ? '▲' : '▼'}</button>
          {cal && (
            <div className="sp-cal">
              {months.map((m) => (
                <div key={m.k} className="sp-mo"><b>{m.k.replace('-', '年')}月</b>
                  <div className="sp-grid">{WD.map((w) => <i key={w} className="wd">{w}</i>)}{Array.from({ length: m.lead }, (_, i) => <i key={'l' + i} />)}
                    {m.cells.map((d) => (<button key={d} disabled={full(d)} className={(day === d ? 'on ' : '') + (full(d) ? 'full' : '')} onClick={() => { setDay(d); setCal(false); }} title={full(d) ? '已滿' : (days[d] || 0) + '/' + max}>{+d.slice(8)}</button>))}</div>
                </div>
              ))}
              <small className="sp-leg">灰色＝已滿（每日最多 {max} 個名額）</small>
            </div>
          )}
        </>)}
        <small className="sp-fine">一次性付款，冇訂閱，家人或朋友都可以送。</small>
      </div>
      {shop && tpet && createPortal(<HeartShop rows={trows} pet={{ ...tpet, frame: tcfg.frame, bg: tcfg.bg }} species={tpet.species} launchMode={launchMode} sentToday={sentToday && !gm} onFree={giveFree} by={by} setBy={setBy} busy={busy || fb} buy={async (s2, id) => { const ok = await buy?.(s2, id); if (ok) { setShop(false); refresh?.(); } }} onClose={() => setShop(false)} />, document.body)}
    </div>
  );
}
