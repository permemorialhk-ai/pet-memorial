'use client';
// 彩虹天台 UI：底部按鈕、望遠鏡介面、星星卡片、放天燈、天燈卡片
import { useEffect, useMemo, useRef, useState } from 'react';
import { fmtRange } from '../../lib/dates';
import { starAngles } from '../../lib/roof';
import { giftById, money, slotLabel } from '../../lib/gifts';
import { useGm } from './gm';
import PawImg from './PawImg';

export function RoofHud({ festival, nStars, onScope, onLantern, onShot, onLeave }) {
  return (
    <>
      <div className="floorchip roof-chip">🌈 彩虹天台 · 毛孩星空 <b>{nStars}</b> 顆{festival && <span className="fw-tag">🎆 {festival.label}煙花</span>}</div>
      <div className="hall-bottom">
        <button className="nb g" onClick={onLeave}>🏛 返回紀念島</button>
        <button className="nb g" onClick={onLantern}>🏮 放天燈</button>
        <button className="nb g" onClick={onShot}>📸 打卡</button>
        <button className="nb" onClick={onScope}>🔭 望遠鏡 · 搵星星</button>
      </div>
    </>
  );
}

export function ScopeOverlay({ api, hover, stars, mine, onExit, onStar }) {
  const drag = useRef(null), [q, setQ] = useState(''), [msg, setMsg] = useState(''), mi = useRef(0);
  const byslot = useMemo(() => new Map(stars.map((s) => [s.slot, s])), [stars]);
  const mineStars = useMemo(() => (mine || []).filter((s) => byslot.has(s)).map((s) => byslot.get(s)), [mine, byslot]);
  const results = useMemo(() => { const k = q.trim().toLowerCase(); return k ? stars.filter((s) => String(s.name || '').toLowerCase().includes(k)).slice(0, 6) : []; }, [q, stars]);
  const aim = (s) => { const { az, el } = starAngles(s.slot); api.current.goto = { az, el }; api.current.fov = Math.min(api.current.fov, 14); setMsg(`已對準「${s.name}」，撳中間發光嘅星星睇牠`); setQ(''); };
  const down = (e) => { drag.current = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = (e) => {
    const d = drag.current; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) d.moved = true;
    const k = 0.0042 * (api.current.fov / 58) * 2.2; api.current.goto = null; api.current.yaw -= dx * k; api.current.pitch += dy * k;
  };
  const up = (e) => { const d = drag.current; drag.current = null; if (d && !d.moved) api.current.click = { x: e.clientX, y: e.clientY }; };
  const wheel = (e) => { api.current.fov *= e.deltaY > 0 ? 1.12 : 0.89; };
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onExit(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onExit]);
  return (
    <div className="scope" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => (drag.current = null)} onWheel={wheel}>
      <div className="scope-mask" />
      <div className="scope-cross"><i /><i /></div>
      {hover && <div className="scope-lbl">✨ {hover.name}<small>撳一下睇相同名字</small></div>}
      <div className="scope-top" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
        <div className="scope-search">
          <input type="text" placeholder="🔍 輸入毛孩名字搵星星" value={q} onChange={(e) => setQ(e.target.value)} />
          {results.length > 0 && <div className="scope-res">{results.map((s) => <button key={s.slot} onClick={() => aim(s)}>⭐ {s.name}<small>#{slotLabel(s.slot)}</small></button>)}</div>}
        </div>
        {mineStars.length > 0 && <button className="nb" onClick={() => { const s = mineStars[mi.current++ % mineStars.length]; aim(s); }}>⭐ 搵我嘅星</button>}
      </div>
      {msg && <div className="scope-msg">{msg}</div>}
      <div className="scope-bot" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
        <button className="nb g" onClick={() => (api.current.fov *= 0.75)}>＋ 放大</button>
        <button className="nb g" onClick={() => (api.current.fov *= 1.33)}>－ 縮小</button>
        <button className="nb" onClick={onExit}>✕ 離開望遠鏡</button>
      </div>
      <div className="scope-hint">拖動望向夜空 · 金色閃爍嘅係你嘅毛孩</div>
    </div>
  );
}

export function StarCard({ star, onClose }) {
  const [d, setD] = useState(null);
  useEffect(() => { let on = true; fetch('/api/pet?slot=' + star.slot, { cache: 'no-store' }).then((r) => r.json()).then((j) => on && setD(j)).catch(() => {}); return () => { on = false; }; }, [star.slot]);
  const p = d?.pet, ex = d?.extra || {}, photo = p?.photo_url || p?.photoUrl;
  const yr = (v) => String(v || '').slice(0, 4);
  return (
    <div className="ov star-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card star-card">
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <div className="star-glow">✨</div>
        {photo ? <img className="star-photo" src={photo} alt={star.name} /> : <div className="star-photo ph"><PawImg /></div>}
        <h2>{star.name}</h2>
        <small>#{slotLabel(star.slot)}{(ex.born || ex.passed) && ` · ${fmtRange(ex.born, ex.passed)}`}</small>
        <p>天上有一粒星，永遠為「{star.name}」而亮。</p>
      </div>
    </div>
  );
}

export function LanternModal({ onClose, by, setBy, stars, mine, busy, onFree, onPaid }) {
  const { gm } = useGm();
  const [tab, setTab] = useState('free'), [text, setText] = useState(''), [slot, setSlot] = useState(null), [q, setQ] = useState('');
  const g = giftById('skylantern');
  const byslot = useMemo(() => new Map(stars.map((s) => [s.slot, s])), [stars]);
  const mineS = (mine || []).filter((s) => byslot.has(s)).map((s) => byslot.get(s));
  useEffect(() => { if (slot == null && mineS[0]) setSlot(mineS[0].slot); }, []); // eslint-disable-line
  const found = q.trim() ? stars.filter((s) => String(s.name || '').toLowerCase().includes(q.trim().toLowerCase())).slice(0, 5) : [];
  return (
    <div className="ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card" style={{ maxWidth: 400 }}>
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <h2>🏮 放天燈</h2>
        <small>寫低想講嘅說話，天燈會由天台升上夜空，慢慢飄向天邊。</small>
        <div className="tabs"><button className={tab === 'free' ? 'on' : ''} onClick={() => setTab('free')}>免費天燈</button><button className={tab === 'paid' ? 'on' : ''} onClick={() => setTab('paid')}>心意天燈 {gm ? '' : money(g.price)}</button></div>
        <input type="text" placeholder="你的名字" maxLength={10} value={by} onChange={(e) => setBy(e.target.value)} />
        <textarea rows={3} maxLength={40} placeholder="最多 40 字…" value={text} onChange={(e) => setText(e.target.value)} style={{ width: '100%' }} />
        {tab === 'free' ? (<>
          <p className="lan-note">橙色小天燈，會喺夜空飄十幾個鐘頭，所有訪客都睇到。</p>
          <button className="nb" disabled={busy || !text.trim()} onClick={() => onFree(text)} style={{ width: '100%' }}>放飛天燈</button>
        </>) : (<>
          <p className="lan-note">金色大天燈，為牠而放，喺彩虹天台嘅夜空掛 7 日。</p>
          <div className="lan-pick">
            {mineS.map((s) => <button key={s.slot} className={slot === s.slot ? 'on' : ''} onClick={() => setSlot(s.slot)}>🐾 {s.name}</button>)}
            <input type="text" placeholder="搵其他毛孩名字…" value={q} onChange={(e) => setQ(e.target.value)} />
            {found.map((s) => <button key={s.slot} className={slot === s.slot ? 'on' : ''} onClick={() => { setSlot(s.slot); setQ(''); }}>⭐ {s.name}<small>#{slotLabel(s.slot)}</small></button>)}
          </div>
          {slot != null && <p className="lan-note">為「{byslot.get(slot)?.name}」放一盞天燈</p>}
          <button className="nb" disabled={busy || !text.trim() || slot == null} onClick={() => onPaid(slot, text)} style={{ width: '100%' }}>{busy ? '處理中…' : (gm ? '送出' : `送上心意天燈 ${money(g.price)}`)}</button>
        </>)}
      </div>
    </div>
  );
}

export function LanternCard({ l, onClose }) {
  return (
    <div className="ov star-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'card lan-card' + (l.paid ? ' paid' : '')}>
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <div className="lan-emoji">🏮</div>
        <p className="lan-text">「{l.text}」</p>
        <small>— {l.by || '訪客'}{l.paid ? ' · 心意天燈' : ''}</small>
      </div>
    </div>
  );
}
