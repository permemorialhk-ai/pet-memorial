'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GIFTS, WISH_MAX, FLOOR_INFO, DECO_IDS, SPACE_IDS, DECO_LEVELS, daysOf, floorOf, giftById, money, quoteOf, slotLabel } from '../../lib/gifts';
import { STALLS, TELEPORTS } from '../hall/layout';
import { PLANETS } from '../../lib/planets';
import { GmBtn, useGm } from './gm';
import { Icon } from './Shop';

const G = (ids) => ids.map(giftById);
const daysLeft = (exp) => Math.max(0, Math.ceil((exp - Date.now()) / 864e5));

/* ---------- 選擇要為哪隻毛孩購買（專屬／商店用）---------- */
export function SlotPicker({ value, onChange, mine, hint }) {
  const [txt, setTxt] = useState(value != null ? slotLabel(value) : '');
  const [pet, setPet] = useState(null), [miss, setMiss] = useState(false);
  useEffect(() => { if (value != null) setTxt(slotLabel(value)); }, [value]);
  useEffect(() => {
    const n = parseInt(txt, 10) - 1; setMiss(false);
    if (!(n >= 0 && n <= 839)) { setPet(null); if (value != null && txt) onChange(null); return; }
    let dead = false;
    fetch('/api/pet?slot=' + n).then((r) => r.json()).then((j) => { if (dead) return; if (j.pet) { setPet(j.pet); onChange(n); } else { setPet(null); setMiss(true); onChange(null); } }).catch(() => {});
    return () => { dead = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [txt]);
  return (
    <div className="sp">
      <label>為哪一位毛孩購買？<small>{hint}</small></label>
      <div className="sp-row">
        <input inputMode="numeric" placeholder="輸入編號，例如 0012" value={txt} maxLength={4} onChange={(e) => setTxt(e.target.value.replace(/\D/g, ''))} />
        <div className="sp-pet">{pet ? (<>{pet.photo_url ? <img src={pet.photo_url} alt="" /> : <PawImg />}<b>{pet.name}</b></>) : <i>{miss ? '找不到這個編號' : '—'}</i>}</div>
      </div>
      {mine.length > 0 && <div className="sp-mine">{mine.map((s) => (<button key={s} className={s === value ? 'on' : ''} onClick={() => setTxt(slotLabel(s))}>#{slotLabel(s)}</button>))}</div>}
    </div>
  );
}


import { isLockedGift, COMING_SOON, SOON } from '../../lib/flags';
import PawImg from './PawImg';
/* ---------- 禮拜堂／廟宇專屬祈福禮物 ---------- */
export function DlcModal({ zone, onClose, buy, busy, by, setBy, mine, defaultSlot }) {
  const { gm } = useGm();
  const [slot, setSlot] = useState(defaultSlot ?? null);
  const chapel = zone === 'chapel';
  const items = G(['lamp']);
  const [wish, setWish] = useState('');
  return (
    <div className="ov dlc" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'card dlc-card ' + zone}>
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <div className="dlc-tag">{chapel ? '⛪ 寧靜禮拜堂' : '🏯 慈愛寶殿'}</div>
        <h2>{chapel ? '祈福服務' : '道觀代點燈'}</h2>
        <small>道觀代點長明燈，完成後私人傳相片或影片通知。</small>
        <SlotPicker value={slot} onChange={setSlot} mine={mine} />
        <input className="fp-by" type="text" placeholder="你的名字" maxLength={10} value={by} onChange={(e) => setBy(e.target.value)} style={{ width: '100%' }} />
        <div className="dlc-list">
          {items.map((g) => (
            <div key={g.id} className="dlc-item" style={g.wish ? { flexWrap: 'wrap' } : undefined}>
              <div className="e"><Icon id={g.id} size={48} /></div>
              <div className="t"><b>{g.name}</b><p>{g.desc}</p><small>展示期 {g.days} 天</small></div>
              {isLockedGift(g.id) && !gm
                ? <button className="nb soon" disabled aria-disabled="true">{SOON}</button>
                : <button className="nb" disabled={busy || slot == null || (g.wish && !wish.trim())} onClick={() => buy(slot, g.id, g.wish ? wish : undefined)}>{gm ? '送出' : money(g.price)}</button>}
              {g.wish && (
                <div className="dlc-wish">
                  <textarea rows={3} maxLength={WISH_MAX} placeholder="寫下你想為牠祈福嘅說話或心願…" value={wish} onChange={(e) => setWish(e.target.value)} />
                  <small>{wish.length}/{WISH_MAX} · 內容會公開顯示喺牠嘅靈位頁面，請勿填寫個人聯絡資料</small>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="foot">付款由 Stripe 安全處理；人手服務完成後會以電郵通知。<br />禮拜堂／廟宇嘅宗教服務<b>不支援支付寶（Alipay）</b>，可用信用卡／Apple Pay／Google Pay／微信支付。</div>
      </div>
    </div>
  );
}

/* ---------- 攤位購買面板（走近攤位自動彈出）---------- */
export function ShopSheet({ stallId, onClose, buy, busy, by, setBy, mine, defaultSlot }) {
  const { gm } = useGm();
  const s = STALLS.find((x) => x.id === stallId), g = giftById(stallId);
  const [slot, setSlot] = useState(defaultSlot ?? null);
  if (!s || !g) return null;
  return (
    <div className="shop" onPointerDown={(e) => e.stopPropagation()}>
      <button className="x" onClick={onClose} aria-label="關閉">×</button>
      <div className="shop-hd" style={{ '--c': s.color }}><span><Icon id={g.id} size={40} /></span><div><b>{s.title}</b><small>{g.desc}</small></div></div>
      <SlotPicker value={slot} onChange={setSlot} mine={mine} hint="（刻名／製作用）" />
      <input className="fp-by" type="text" placeholder="你的名字" maxLength={10} value={by} onChange={(e) => setBy(e.target.value)} />
      <button className="nb" disabled={busy || slot == null} onClick={() => buy(slot, g.id)}>{gm ? '送出' : <>購買 {g.name} · {money(g.price)}</>}</button>
      <div className="foot">實物商品 · 結帳時填寫寄送地址 · 製作約 7–14 個工作天</div>
    </div>
  );
}

/* ---------- 星際傳送塔：所有動物星球＋紀念空間嘅唯一入口 ---------- */
export function HubModal({ onClose, onPlanet, onPlace, onRoof, current, counts, floorsUi }) {
  const here = current.kind === 'planet' ? current.id : 'earth';
  return (
    <div className="ov hub-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card hub">
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <div className="hub-tag">🚀 STAR GATE</div>
        <h2>星際傳送塔</h2>
        <small>揀一個動物星球，或者返回紀念島上嘅空間</small>
        {floorsUi && (<div className="m-only hub-m">
          <h3>樓層</h3>
          <div className="lift-list" style={{ marginTop: 6 }}>
            {Array.from({ length: Math.min(floorsUi.FLOORS, floorsUi.OPEN_FLOORS) }, (_, k) => Math.min(floorsUi.FLOORS, floorsUi.OPEN_FLOORS) - 1 - k).map((i) => i >= floorsUi.openN ? (
              <div key={i} className="lf locked" style={{ '--ac': '#b9a98c' }}><span className="n">{floorsUi.FLOOR_INFO[i].n}</span><span className="c">🔒 {i === floorsUi.openN ? '下一層位置滿了就開放' : '尚未開放'}</span></div>
            ) : (
              <button key={i} className={'lf' + (floorsUi.inIsland && i === floorsUi.floor ? ' cur' : '')} style={{ '--ac': floorsUi.FLOOR_INFO[i].accent }} onClick={() => floorsUi.onFloor(i)}>
                <span className="n">{floorsUi.FLOOR_INFO[i].n}</span><span className="c">{floorsUi.counts[i] || 0} 位朋友</span><span className="t">{floorsUi.FLOOR_INFO[i].name}</span>
              </button>))}
          </div>
          <h3>其他地點</h3>
          <div className="hub-places">
            <button onClick={() => onPlace('hall')}>🚪 入口大堂</button>
            <button onClick={() => onPlace('temple')}>🏯 廟宇</button>
            <button onClick={() => onPlace('chapel')}>⛪ 教堂</button>
            <button onClick={() => onPlace('promenade')}>🌊 戶外</button>
            <button onClick={() => onPlace('market')}>🛍 市集長廊</button>
            <button className="soon" disabled>🌈 天台・{SOON}</button>
          </div>
        </div>)}
        <h3>動物星球</h3>
        <div className="hub-planets">
          {PLANETS.map((p) => (
            <button key={p.id} className={'hp' + (here === p.id ? ' cur' : '')} style={{ '--ac': p.accent }} onClick={() => onPlanet(p.id)} disabled={here === p.id}>
              <span className="e">{p.emoji}</span>
              <span className="n">{p.name}{here === p.id ? '（你喺度）' : ''}</span>
              <span className="d">{p.desc}</span>
              <span className="c">居民 {counts?.[p.id] ?? '…'} 位</span>
            </button>
          ))}
        </div>
        <h3 className="d-only">紀念空間（地球）</h3>
        <div className="hub-places d-only">
          {Object.entries(TELEPORTS).map(([k, t]) => (<button key={k} onClick={() => onPlace(k)}>{t.label}</button>))}
          {onRoof && (COMING_SOON.roof ? <button className="soon" disabled>🌈 天台・{SOON}</button> : <button onClick={onRoof}>🌈 彩虹天台</button>)}
        </div>
      </div>
    </div>
  );
}

/* ---------- 星際跳躍過場 ---------- */
export function Warp({ on, text }) {
  const ref = useRef();
  useEffect(() => {
    const c = ref.current; if (!c) return; const g = c.getContext('2d'); let raf, t0 = performance.now();
    const W = (c.width = innerWidth), H = (c.height = innerHeight);
    const st = Array.from({ length: 260 }, () => ({ a: Math.random() * 6.28, d: Math.random() * 0.2, s: 0.4 + Math.random() * 1.4 }));
    const loop = (t) => {
      const k = Math.min(1, (t - t0) / 1600);
      g.fillStyle = `rgba(6,4,24,${0.25 + 0.2 * (1 - k)})`; g.fillRect(0, 0, W, H);
      st.forEach((s) => {
        s.d += s.s * 0.012 * (1 + k * 6);
        if (s.d > 1.2) { s.d = Math.random() * 0.05; s.a = Math.random() * 6.28; }
        const x0 = W / 2 + Math.cos(s.a) * s.d * W * 0.6, y0 = H / 2 + Math.sin(s.a) * s.d * W * 0.6, l = 8 + s.d * 120 * (1 + k * 3);
        g.strokeStyle = `hsla(${200 + s.s * 60},90%,${70 + k * 20}%,${Math.min(1, s.d * 2)})`; g.lineWidth = 1 + s.d * 2;
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(s.a) * l, y0 + Math.sin(s.a) * l); g.stroke();
      });
      raf = requestAnimationFrame(loop);
    };
    if (on) raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [on]);
  return (<div className={'warp' + (on ? ' on' : '')}><canvas ref={ref} /><div className="warp-t">{text}</div></div>);
}

/* =====================================================================
   紀念檢視卡片（點擊牆上相框）：高清相片、裝飾等級、點燈數、感人留言、解鎖裝飾 CTA
   ===================================================================== */
export function LevelBadge({ lv, big }) {
  const d = DECO_LEVELS[lv] || DECO_LEVELS[0];
  return <span className={'lvb lv' + lv + (big ? ' big' : '')}>{d.name}</span>;
}
/* ---------- 思念長廊 ---------- */
const LB_TABS = [['lights', '🕯 點燈紀錄', '每一盞燈都是一份心意 · 蠟燭 1 · 永恆燭 5 · 長明燈 10'], ['today', '✨ 今日摯光', '過去 24 小時新增嘅心意']];
export function LeaderboardModal({ boards, onClose, onPick, tab, setTab }) {
  const rows = boards?.[tab] || [];
  const meta = LB_TABS.find((t) => t[0] === tab);
  return (
    <div className="ov lb-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card lb">
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <div className="lb-tag">🏛 GALLERY OF REMEMBRANCE</div>
        <h2>思念長廊</h2>
        <div className="lb-tabs">{LB_TABS.map(([id, lb]) => (<button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{lb}</button>))}</div>
        <small className="lb-sub">{meta[2]}</small>
        <div className="lb-list">
          {!boards && <i className="lb-empty">載入中…</i>}
          {boards && rows.length === 0 && <i className="lb-empty">暫時未有紀錄，成為第一位點燈人吧 🕯</i>}
          {rows.map((r) => (
            <button key={r.slot} className={'lb-row r' + Math.min(r.rank, 4) + ' lv' + r.level} onClick={() => onPick(r.slot)}>
              <span className="rk">🕯️</span>
              <span className="av">{r.photoUrl ? <img src={r.photoUrl} alt="" loading="lazy" /> : <PawImg />}</span>
              <span className="nm"><b>{r.name}{r.wings ? ' 👼' : ''}</b><small>#{slotLabel(r.slot)} · {FLOOR_INFO[floorOf(r.slot)].n}</small></span>
              <span className="vl">{tab === 'today' ? <>+{r.today}<small>今日</small></> : <>{r.score}<small>心意 · {r.lights} 盞</small></>}</span>
            </button>
          ))}
        </div>
        <div className="foot">點擊任何一位，打開牠嘅紀念檢視卡片。</div>
      </div>
    </div>
  );
}

/* =====================================================================
   即時動態（模擬訪客）＋ 紀念島通告面板（館長發佈）
   ===================================================================== */
export function NoticeModal({ notices, onClose, onPublished, gm = false, gmToken = '' }) {
  const [text, setText] = useState(''), [category, setCategory] = useState('notice'), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [open, setOpen] = useState(false);
  async function publish() {
    if (!text.trim()) return;
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/notice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: text, category }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
      setText(''); setMsg('✅ 已發佈，通告板會即時更新'); onPublished();
    } catch (e) { setMsg('❌ ' + (e.message || e)); } finally { setBusy(false); }
  }
  return (
    <div className="ov notice-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card notice">
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <div className="lb-tag">📢 BULLETIN</div>
        <h2>紀念島通告</h2>
        <div className="nt-list">
          {['notice', 'update'].map((kind) => { const items = (notices || []).filter((n) => (n.category || 'notice') === kind); return <section className="nt-section" key={kind}><h3>{kind === 'notice' ? '📢 紀念島通告' : '🛠 最近更新項目'}</h3>{items.length === 0 && <i className="lb-empty">暫時未有內容</i>}{items.map((n, i) => (
            <div key={n.id} className={'nt' + (i === 0 ? ' latest' : '')}>
              {i === 0 && <em>最新</em>}<p>{n.body}</p><time>{new Date(n.at).toLocaleString('zh-HK', { hour12: false })}</time><GmBtn label="GM 刪除通告" action="deleteNotice" payload={{ id: n.id }} after={onPublished} />
            </div>
          ))}</section>; })}
        </div>
        {gm && <button className="nt-toggle" onClick={() => setOpen((o) => !o)}>{open ? '收起' : '🛡 GM 管理通告／更新'}</button>}
        {gm && open && (
          <div className="nt-form">
            <select value={category} onChange={(e) => setCategory(e.target.value)}><option value="notice">紀念島通告</option><option value="update">最近更新項目</option></select>
            <textarea className="nt-ta" rows={6} maxLength={1000} placeholder="輸入內容（最多 1000 字，可換行）" value={text} onChange={(e) => setText(e.target.value)} />
            <div className="nt-count">{text.length} / 1000</div>
            <button className="nb" disabled={busy || !text.trim()} onClick={publish}>{busy ? '發佈中…' : 'GM 發佈'}</button>
            {msg && <div className="nt-msg">{msg}</div>}
          </div>
        )}
      </div>
    </div>
  );
}
