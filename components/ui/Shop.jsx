'use client';
// 第十八輪：新目錄商店。A 心意＋D 節日（HeartShop）、B 主人升級＋C 套餐（OwnerShop）。付款前一定先見預覽。
import { useEffect, useMemo, useState } from 'react';
import { Audition } from './Extras';
import { giftsOn, giftById, FRAME_IDS, BG_IDS, TRACKS, money, FEST_NAME, ownerCfg, slotLabel, festActive, FLOWER_LIST } from '../../lib/gifts';
import { BGS, BG_GROUPS, bgOf, INVITE_BGS } from '../../lib/bgs';
import { useMyInvite } from './Invite';
import { Price, LaunchNote, useBuyLabel, useFreeFor } from './Launch';
import ShareModal from './ShareModal';
import { uidLocal } from '../../lib/invite';
import { bgThumb } from '../../lib/bgArt';
import { iconOf, previewCell } from '../../lib/preview';
import { SlotPicker } from './Panels';
import { useGm } from './gm';
import { track as trackEv } from '../../lib/track';
import { ShrinePreview } from '../world/ShrineDetail';
import { useLayer } from '../../lib/layers';

const festParam = () => { try { return new URLSearchParams(location.search).get('fest') || null; } catch { return null; } };
export function Icon({ id, species, size = 56 }) {
  const [u, setU] = useState('');
  useEffect(() => { let d = false; iconOf(id, species).then((x) => !d && setU(x)).catch(() => {}); return () => { d = true; }; }, [id, species]);
  return <span className="ic3d" style={{ width: size, height: size }}>{u ? <img src={u} alt="" width={size} height={size} /> : null}</span>;
}
function Preview({ args, label }) {
  const [u, setU] = useState(''), k = JSON.stringify(args);
  useEffect(() => { let d = false; setU(''); previewCell(args).then((x) => !d && setU(x)).catch(() => {}); return () => { d = true; }; }, [k]);   // eslint-disable-line
  return (<div className="pv"><div className="pv-box">{u ? <img src={u} alt="預覽" /> : <i>預覽載入中…</i>}</div><small>{label}</small></div>);
}
/** 獻花圖示（柔和立體 SVG）：白菊／白玫瑰／粉色康乃馨／小雛菊 */
export function FlowerIcon({ id, size = 64 }) {
  const rot = (n, f) => Array.from({ length: n }, (_, i) => f((i * 360) / n, i));
  const defs = (<defs><radialGradient id={'fg' + id} cx="40%" cy="35%" r="70%"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor={id === 'fl_carn' ? '#f4a6c0' : '#ece6d4'} /></radialGradient></defs>);
  let body;
  if (id === 'fl_chrys') body = <>{rot(24, (a, i) => <ellipse key={i} cx="32" cy="14" rx="2.6" ry="12" fill={'url(#fg' + id + ')'} stroke="#d8d2bc" strokeWidth=".5" transform={`rotate(${a} 32 32)`} />)}{rot(16, (a, i) => <ellipse key={'b' + i} cx="32" cy="20" rx="2.8" ry="8" fill="#fffdf4" stroke="#d8d2bc" strokeWidth=".4" transform={`rotate(${a + 11} 32 32)`} />)}<circle cx="32" cy="32" r="5" fill="#f1e6a8" /></>;
  else if (id === 'fl_rose') body = <>{rot(5, (a, i) => <circle key={i} cx="32" cy="15" r="11" fill={'url(#fg' + id + ')'} stroke="#e2d8c2" strokeWidth=".6" transform={`rotate(${a} 32 32)`} />)}{rot(5, (a, i) => <circle key={'m' + i} cx="32" cy="22" r="7.5" fill="#fffaf0" stroke="#e2d8c2" strokeWidth=".6" transform={`rotate(${a + 36} 32 32)`} />)}<path d="M32 26a6 6 0 1 1-5 6a4 4 0 1 0 6-3" fill="none" stroke="#d8c8a8" strokeWidth="1.4" strokeLinecap="round" /></>;
  else if (id === 'fl_carn') body = <>{rot(12, (a, i) => <circle key={i} cx="32" cy="12" r="8" fill={'url(#fg' + id + ')'} stroke="#e88ca8" strokeWidth=".6" transform={`rotate(${a} 32 32)`} />)}{rot(9, (a, i) => <circle key={'m' + i} cx="32" cy="20" r="6.5" fill="#f7b6cc" stroke="#e88ca8" strokeWidth=".5" transform={`rotate(${a + 20} 32 32)`} />)}<circle cx="32" cy="32" r="6" fill="#ee94b4" /></>;
  else body = <>{rot(12, (a, i) => <ellipse key={i} cx="32" cy="14" rx="5" ry="11" fill={'url(#fg' + id + ')'} stroke="#e4ddc8" strokeWidth=".6" transform={`rotate(${a} 32 32)`} />)}<circle cx="32" cy="32" r="7.5" fill="#ffcf3a" /><circle cx="30" cy="30" r="3" fill="#ffe680" /></>;
  return <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">{defs}<ellipse cx="32" cy="58" rx="16" ry="3" fill="#0002" />{body}</svg>;
}
function BgThumb({ id }) {
  const [u, setU] = useState('');
  useEffect(() => { let x = false; const t = setTimeout(() => { try { if (!x) setU(bgThumb(id)); } catch {} }, 0); return () => { x = true; clearTimeout(t); }; }, [id]);
  return u ? <img src={u} alt="" /> : <i />;
}
const Close = ({ onClose }) => <button className="x" onClick={onClose} aria-label="關閉">×</button>;

/* ---------- 第十九輪：心意彈窗兩層 —— 免費小禮物（撳一下即送）＋ 付費特別禮物（先預覽再付款） ---------- */
const TABS = [['free', '小禮物（免費）'], ['special', '特別心意'], ['bg', '背景'], ['deco', '佈置']];
export function HeartShop({ rows, pet, species, onClose, buy, busy, launchMode, sentToday, onFree, by, setBy, startTab = 'free' }) {
  const { gm } = useGm();
  const buyLabel = useBuyLabel(), isFree = useFreeFor();
  const fest = festParam();
  const specials = giftsOn('special', { fest }), fests = giftsOn('fest', { fest }), decos = giftsOn('deco');
  const free = giftsOn('free'), foods = free.filter((x) => x.kind2 === 'food'), toys = free.filter((x) => x.kind2 === 'toy');
  const [tab, setTab] = useState(startTab), [sel, setSel] = useState(null);
  useLayer(!!sel, () => setSel(null), 'preview');   // R65：禮物彈窗＝一層、預覽＝再一層
  const g = sel && giftById(sel);
  useEffect(() => { if (g && !g.free) trackEv('paid_preview', { slot: pet?.slot ?? null, meta: { gift: g.id } }); }, [sel]);   // eslint-disable-line  R67：打開付費項目預覽
  const fbtn = (x) => (<button key={x.id} className="fg" disabled={busy || sentToday} onClick={() => onFree(x.id)} title={x.name}><span className="e">{x.icon}</span><i>{x.name}</i></button>);
  const prow = (x, sub) => (<button key={x.id} className="s2-row" onClick={() => setSel(x.id)}><Icon id={x.id} species={species} size={52} /><span className="t"><b>{x.name}</b><i>{sub || x.desc}</i></span><em><Price g={x} /></em></button>);
  const bgOn = (bg) => BGS.filter((b) => b.group === bg);
  const isBg = g?.tab === 'bg', perm = isBg;
  return (
    <div className="ov gs-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={"card gshop shop2" + (g ? " pvmode" : "")}>
        <Close onClose={onClose} />
        {!g && <header><h2>🎁 送上禮物</h2><small>為 <b>{pet.name}</b> 送上思念 · 編號 #{slotLabel(pet.slot)}</small></header>}
        {!g && <LaunchNote />}
        {!g && <div className="gs-tabs" role="tablist">{TABS.map(([id, lb]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{lb}</button>)}</div>}
        {!g ? (
          <div className="gs-body">
            {tab === 'free' && (<>
              {sentToday ? <p className="s2-done">今日已送，聽日再嚟探佢</p> : <p className="s2-desc">每日可免費送 1 份 · 撳一下即送出 · 喺靈位層架展示 7 日（唔顯示名字）</p>}
              <div className={'fgrid' + (sentToday ? ' off' : '')}><h4>食物</h4><div className="fg-row">{foods.map(fbtn)}</div><h4>玩具</h4><div className="fg-row">{toys.map(fbtn)}</div></div>
            </>)}
            {tab === 'special' && (<>
              <p className="s2-desc">特別心意・帶著你的名字留 30 日 · 先預覽再付款</p>
              {specials.map((x) => prow(x))}
              {fests.length > 0 && <><h3>節日限定</h3>{fests.map((x) => prow(x, FEST_NAME[x.fest] + ' · ' + x.desc))}</>}
            </>)}
            {tab === 'bg' && (<>
              <h3 className="bgh">送一個背景・永久保留</h3>
              <p className="s2-desc">任何人都可以送 · 主人可以喺「佈置」入面切換 · 普通 HK$28 · 動態 HK$48（輕微動畫）</p>
              {BG_GROUPS.map((gr) => (<div key={gr}><h4>{gr}</h4><div className="bg-grid">{bgOn(gr).map((b) => (<button key={b.id} className="bg-cell" onClick={() => setSel(b.id)} title={b.name}><BgThumb id={b.id} /><b>{b.name}</b><em><Price g={giftById(b.id)} /></em></button>))}</div></div>))}
            </>)}
            {tab === 'deco' && (<>
              <p className="s2-desc">先預覽再付款 · 展示 30 日 · 燈串同邊框圍住靈位框，吊飾掛喺頂部</p>
              {decos.map((x) => prow(x))}
            </>)}
          </div>
        ) : (
          <div className="gs-body pvb">
            <div className="pv-title"><button className="pp-back" onClick={() => setSel(null)}>‹ 返回</button><h3>{g.name} · <Price g={g} /></h3></div>
            <ShrinePreview pet={pet} slot={pet.slot} rows={rows} species={species} add={{ gift: g.id, by: g.tab === 'special' || g.tab === 'fest' ? (by || '').trim() || '訪客' : '' }} />
            <label className="pv-name"><span>你的名字（會顯示喺禮物旁）</span><input className="fp-by" type="text" placeholder="例如：小明" maxLength={10} value={by} onChange={(e) => setBy(e.target.value)} /></label>
            <p className="s2-desc">{isBg ? '永久保留' : '展示 ' + g.days + ' 日'}{g.dyn ? ' · 輕微動畫' : ''}</p>
            <button className="nb s2-buy" disabled={busy} onClick={() => buy(pet.slot, g.id)}>{buyLabel(g, gm)}</button>
          </div>
        )}
        {!(g && isFree(g)) && !gm && <div className="foot">付款由 Stripe 安全處理</div>}
      </div>
    </div>
  );
}

/* ---------- B 主人升級 ＋ C 套餐 ---------- */
const bundleOf = (f, b, t) => `${f}|${b}|${t}`;

function PhotoEditor({ slot, d, say, onSaved }) {
  const [list, setList] = useState(null), [busy, setBusy] = useState(false);
  useEffect(() => { const x = d?.extra?.photos; setList(Array.isArray(x) && x.length ? x : d?.pet?.photo_url ? [d.pet.photo_url] : []); }, [d]);
  const key = () => { try { return localStorage.getItem('pm_key_' + slot) || ''; } catch { return ''; } };
  const jpeg = (file) => new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const k = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.82)); };
    im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('無法讀取相片')); }; im.src = u;
  });
  const save = async (next) => {
    setBusy(true);
    try {
      const r = await fetch('/api/pets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'photos', slot, photos: next, key: key() }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.detail || j.error || 'HTTP ' + r.status);
      setList(j.photos || next); say && say('相片已更新'); onSaved && onSaved();
    } catch (e) { say && say('儲存失敗：' + (e.message || e)); } finally { setBusy(false); }
  };
  const add = async (e) => {
    const fs = Array.from(e.target.files || []); e.target.value = '';
    const cur = list || [];
    if (cur.length + fs.length > 5) say && say('免費可放 5 張相，想放更多可以喺「佈置」開通回憶相簿');
    const add = []; for (const f of fs.slice(0, Math.max(0, 5 - cur.length))) { try { add.push(await jpeg(f)); } catch (er) { say && say(er.message); } }
    if (add.length) save([...cur, ...add]);
  };
  if (!list) return null;
  return (<>
    <h3>靈位相片 · 免費最多 5 張</h3>
    <p className="s2-desc">第一張係主相；相框每 6 秒輪流顯示。想放更多，可開通下面「回憶相簿」（最多 50 張）。</p>
    <div className="np-row">{list.map((u, i) => (<span key={i} className="np-th"><img src={u} alt="" />{i === 0 && <em>主</em>}
      {i > 0 && <button type="button" className="mk" disabled={busy} aria-label="設為主相" onClick={() => save([u, ...list.filter((_, j) => j !== i)])}>★</button>}
      <button type="button" disabled={busy || list.length <= 1} aria-label="移除" onClick={() => save(list.filter((_, j) => j !== i))}>×</button></span>))}</div>
    {list.length < 5 && <label className="nb" style={{ display: 'inline-block', margin: '8px 0', cursor: 'pointer' }}>{busy ? '儲存中…' : '＋ 新增相片'}<input type="file" accept="image/*" multiple hidden disabled={busy} onChange={add} /></label>}
  </>);
}
export function OwnerShop({ onWc, onClose, buy, busy, by, setBy, mine, defaultSlot, onChanged, say }) {
  const { gm } = useGm();
  const buyLabel = useBuyLabel(), isFree = useFreeFor();
  const [slot, setSlot] = useState(defaultSlot ?? null);
  const [d, setD] = useState(null), [sel, setSel] = useState(null);
  useLayer(!!sel, () => setSel(null), 'preview');   // R65：佈置入面嘅預覽＝一層
  useEffect(() => { const gg = sel && giftById(sel); if (gg && !gg.free) trackEv('paid_preview', { slot, meta: { gift: gg.id } }); }, [sel]);   // eslint-disable-line  R67
  const [invInfo] = useMyInvite(true, slot), [shareOpen, setShareOpen] = useState(false);   // 未解鎖撳「邀請朋友解鎖」直接開分享彈窗
  const [track, setTrack] = useState('t1'), [bf, setBf] = useState('fr_gold'), [bb, setBb] = useState('bg_sunset'), [bt, setBt] = useState('t1');
  useEffect(() => { setD(null); if (slot == null) return; let x = false; fetch('/api/pet?slot=' + slot, { cache: 'no-store' }).then((r) => r.json()).then((j) => !x && j.pet && setD(j)).catch(() => {}); return () => { x = true; }; }, [slot]);
  const isOwner = slot != null && mine.includes(slot);
  const cfg = useMemo(() => ownerCfg((d?.gifts || []).map((g) => ({ ...g, id: g.at }))), [d]);
  const pet = d?.pet, species = d?.species;
  const g = sel && giftById(sel);
  const frames = FRAME_IDS.map(giftById), bgs = BGS.map((b) => giftById(b.id)), others = ['bgm', 'album', 'story'].map(giftById), decos = giftsOn('deco'), bundle = giftById('bundle');
  const row = (x) => (<button key={x.id} className="s2-row" onClick={() => setSel(x.id)}><Icon id={x.id} size={52} /><span className="t"><b>{x.name}</b><i>{x.desc}</i></span><em><Price g={x} /></em></button>);
  const pick = async (bg) => {
    if (!isOwner) return;
    try { const r = await fetch('/api/pick', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot, bg, key: (() => { try { return localStorage.getItem('pm_key_' + slot) || undefined; } catch { return undefined; } })() }) }); if (!r.ok) return; const j = await fetch('/api/pet?slot=' + slot, { cache: 'no-store' }).then((x) => x.json()); if (j.pet) setD(j); onChanged?.(); } catch {}
  };
  const applyInv = async (bg) => {
    if (!isOwner) return;
    try {
      const key = (() => { try { return localStorage.getItem('pm_key_' + slot) || undefined; } catch { return undefined; } })();
      const r = await fetch('/api/invite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'apply', uid: uidLocal(), slot, bg, key }) });
      if (!r.ok) { say && say('套用失敗，請稍後再試'); return; }
      const j = await fetch('/api/pet?slot=' + slot, { cache: 'no-store' }).then((x) => x.json()); if (j.pet) setD(j); onChanged && onChanged(); say && say('✅ 已套用邀請限定背景');
    } catch { say && say('套用失敗，請稍後再試'); }
  };
  const pickFrame = async (frame) => {
    if (!isOwner) return;
    try { const r = await fetch('/api/pick', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot, frame, key: (() => { try { return localStorage.getItem('pm_key_' + slot) || undefined; } catch { return undefined; } })() }) }); if (!r.ok) { const j = await r.json().catch(() => ({})); say && say(j.detail || '切換失敗'); return; } const j = await fetch('/api/pet?slot=' + slot, { cache: 'no-store' }).then((x) => x.json()); if (j.pet) setD(j); onChanged && onChanged(); } catch {}
  };
  const optOf = () => (sel === 'bgm' ? track : sel === 'bundle' ? bundleOf(bf, bb, bt) : undefined);
  return (
    <div className="ov dlc deco-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card dlc-card deco shop2">
        <Close onClose={onClose} />
        <div className="dlc-tag">🎨 佈置 · 任何人都可以送</div>
        <h2>{pet ? <>為 {pet.name} 佈置專屬紀念位</> : '為牠佈置專屬紀念位'}</h2>
        <LaunchNote />
        {defaultSlot == null && <SlotPicker value={slot} onChange={setSlot} mine={mine} hint="（揀毛孩編號）" />}
        {!g && isOwner && (d?.trials || []).length > 0 && (<div className="trial-keep">
          <h3 className="dp-h">🕯 試用中 <small>試用期完結後會收回；想長久保留，按正常價錢付款</small></h3>
          {d.trials.map((id) => { const x = giftById(id); if (!x) return null; const wish = (d.gifts || []).find((r) => r.gift === id)?.wish; return (<div key={id} className="trial-row"><span><b>{x.name}</b><em className="tag-trial">試用中</em></span>
            <button className="nb" disabled={busy} onClick={() => buy(slot, id, wish, { keep: true })}>保留佢・{money(x.price)}</button></div>); })}
        </div>)}
        {!g ? (<>
          <h3 className="dp-h">🎁 送佈置 <small>所有人都可以送，先預覽再付款，付款後即時生效，靈位會記低送禮人名字</small></h3>
          <button className="s2-bundle" onClick={() => setSel('bundle')}>
            <Icon id="bundle" size={72} />
            <span className="t"><em className="tag">主打 · 永久紀念套餐</em><b><Price g={bundle} /></b><i>分開買 HK$268，套餐 HK$198</i><small>任選相框 1 款＋背景 1 款 · 背景音樂 · 回憶相簿 · 生平故事頁 · 長明燭 1 年</small></span>
          </button>
          <h3>相框款式 · HK$38 一款</h3>{frames.map(row)}
          <h3>背景 · 永久保留</h3>
          <p className="s2-desc">新送嘅背景會即時套用；主人可以喺下面「管理」換返其他已擁有嘅背景。</p>
          {BG_GROUPS.map((gr) => (<div key={gr}><h4>{gr}</h4><div className="bg-grid">{BGS.filter((x) => x.group === gr).map((x) => (<button key={x.id} className="bg-cell" onClick={() => setSel(x.id)} title={x.name}><BgThumb id={x.id} /><b>{x.name}</b><em><Price g={giftById(x.id)} /></em></button>))}</div></div>))}
          <h3>裝飾 · 展示 30 日</h3>{decos.map(row)}
          <h3>其他</h3>{others.map(row)}
          {onWc && slot != null && <button className="s2-row" onClick={() => onWc(slot)}><span className="s2-ic" style={{ fontSize: 34, width: 52, textAlign: 'center' }}>🎨</span><span className="t"><b>🎨 為牠畫一幅手繪水彩</b><i>畫師親手畫、原木色畫框，HK$488 起</i></span><em>›</em></button>}
          {isOwner && (<div className="dp-manage">
            <h3 className="dp-h">🔧 管理 <small>只限主人</small></h3>
            <h4>切換背景</h4>
            {cfg.owned.length === 0 ? <p className="s2-desc">未有背景。有人送出背景後，就可以喺呢度切換。</p> : (<>
              <p className="s2-desc">已擁有 {cfg.owned.length} 款，撳一下即套用</p>
              <div className="bg-grid">
                <button className={'bg-cell' + (!cfg.bg ? ' on' : '')} onClick={() => pick('')}><i className="def" /><b>預設</b></button>
                {cfg.owned.map((id) => (<button key={id} className={'bg-cell' + (cfg.bg === id ? ' on' : '')} onClick={() => pick(id)}><BgThumb id={id} /><b>{bgOf(id)?.name}</b></button>))}
              </div>
            </>)}
            <h4>🎁 邀請限定背景 <small>只可以靠邀請獲得</small></h4>
            <div className="bg-grid">{INVITE_BGS.map((x) => { const ok = !!invInfo?.unlocked?.includes(x.id); return ok
              ? (<button key={x.id} className={'bg-cell' + (cfg.bg === x.id ? ' on' : '')} onClick={() => (cfg.owned.includes(x.id) ? pick(x.id) : applyInv(x.id))}><BgThumb id={x.id} /><b>{x.name}</b><em>{cfg.owned.includes(x.id) ? '已擁有' : '撳一下套用'}</em></button>)
              : (<button key={x.id} className="bg-cell lock" onClick={() => setShareOpen(true)} title="邀請朋友解鎖"><BgThumb id={x.id} /><b>{x.name}</b><em>🔒 邀請朋友解鎖</em></button>); })}</div>
            {shareOpen && d && <ShareModal d={d} slot={slot} owner onClose={() => setShareOpen(false)} say={say} />}
            <h4>切換相框</h4>
            {cfg.ownedFrames.length === 0 ? <p className="s2-desc">未有相框。有人送出相框後，就可以喺呢度切換。</p> : (<div className="bg-grid">{cfg.ownedFrames.map((id) => (<button key={id} className={'bg-cell' + (cfg.frame === id ? ' on' : '')} onClick={() => pickFrame(id)}><Icon id={id} size={44} /><b>{giftById(id)?.name}</b></button>))}</div>)}
            <PhotoEditor slot={slot} d={d} say={say} onSaved={() => { fetch('/api/pet?slot=' + slot, { cache: 'no-store' }).then((r) => r.json()).then((j) => j.pet && setD(j)).catch(() => {}); onChanged && onChanged(); }} />
          </div>)}
        </>) : (<>
          <button className="pp-back" onClick={() => setSel(null)}>‹ 返回</button>
          <h3>{g.name} · <Price g={g} /></h3>
          {sel === 'bgm' && (<div className="s2-opt"><b>揀一首（5 首音樂盒名曲，可試聽）</b>{TRACKS.map((n, i) => <label key={i}><input type="radio" name="trk" checked={track === 't' + (i + 1)} onChange={() => setTrack('t' + (i + 1))} />{n} <Audition id={'t' + (i + 1)} /></label>)}</div>)}
          {sel === 'bundle' && (<div className="s2-opt"><label>相框 <select value={bf} onChange={(e) => setBf(e.target.value)}>{frames.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label>背景 <select value={bb} onChange={(e) => setBb(e.target.value)}>{bgs.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label>音樂 <select value={bt} onChange={(e) => setBt(e.target.value)}>{TRACKS.map((n, i) => <option key={i} value={'t' + (i + 1)}>{n}</option>)}</select> <Audition id={bt} /></label>
            <p className="s2-desc">包括：相框 1 款＋背景 1 款、背景音樂、回憶相簿、生平故事頁、長明燭 1 年。分開買 HK$268，套餐 HK$198。</p></div>)}
          {pet ? <ShrinePreview pet={pet} slot={slot} rows={(d?.gifts || []).map((x) => ({ ...x, id: x.at, slot }))} species={species} add={{ gift: sel, by: (by || '').trim() || '訪客', wish: sel === 'bundle' ? bundleOf(bf, bb, bt) : sel === 'bgm' ? track : undefined }} /> : <i>請先揀毛孩編號</i>}
          <p className="s2-desc">{g.desc}</p>
          <input className="fp-by" type="text" placeholder="你的名字（會顯示喺靈位）" maxLength={10} value={by} onChange={(e) => setBy(e.target.value)} style={{ width: '100%' }} />
          <button className="nb s2-buy" disabled={busy} onClick={() => buy(slot, g.id, optOf())}>{buyLabel(g, gm)}</button>
        </>)}
        {!gm && !(g && isFree(g)) && <div className="foot">付款由 Stripe 安全處理</div>}
      </div>
    </div>
  );
}
