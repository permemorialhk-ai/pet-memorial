'use client';
// R67：GM 數據頁（只限 GM 登入；未登入只顯示密碼輸入，唔會載入任何數據）
import { useCallback, useEffect, useState } from 'react';

const RANGES = [['today', '今日'], ['7d', '7 日'], ['30d', '30 日'], ['all', '全部']];
const C = { bg: '#150d07', card: '#24160c', line: '#4a3320', tx: '#f5e8cf', dim: '#b9a283', gold: '#ffcf6a', green: '#7fd6a0', blue: '#8fc7ff', red: '#ff9a8a' };
const nf = (n) => Number(n || 0).toLocaleString('en-US');
const hk = (n) => 'HK$' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const PL = { copy: '複製連結', whatsapp: 'WhatsApp', facebook: 'Facebook', instagram: 'Instagram', threads: 'Threads', more: '更多（系統分享）', image: '儲存圖片', other: '其他' };

function Card({ label, value, sub, color }) {
  return (<div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: '12px 12px 10px', minWidth: 0 }}>
    <div style={{ fontSize: 12, color: C.dim }}>{label}</div>
    <div style={{ fontSize: 24, fontWeight: 700, color: color || C.tx, marginTop: 2, wordBreak: 'break-all' }}>{value}</div>
    {sub && <div style={{ fontSize: 11, color: C.dim, marginTop: 2 }}>{sub}</div>}
  </div>);
}
function Sec({ title, children, id }) {
  return (<section id={id} style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 14, marginTop: 14 }}>
    <h2 style={{ margin: '0 0 10px', fontSize: 16, color: C.gold }}>{title}</h2>{children}</section>);
}
function Bars({ rows, color = C.gold, fmt = nf }) {      // 橫向長條
  const max = Math.max(1, ...rows.map((r) => r.v));
  if (!rows.length) return <Empty />;
  return (<div style={{ display: 'grid', gap: 6 }}>{rows.map((r, i) => (
    <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(70px,30%) 1fr auto', gap: 8, alignItems: 'center', fontSize: 13 }}>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.label}</span>
      <span style={{ background: '#00000055', borderRadius: 6, height: 14, overflow: 'hidden' }}><i style={{ display: 'block', height: '100%', width: (r.v / max) * 100 + '%', background: color, borderRadius: 6 }} /></span>
      <b style={{ fontVariantNumeric: 'tabular-nums' }}>{fmt(r.v)}{r.sub ? <small style={{ color: C.dim, fontWeight: 400 }}> {r.sub}</small> : null}</b>
    </div>))}</div>);
}
const Empty = () => <div style={{ color: C.dim, fontSize: 13 }}>暫時冇資料</div>;

function Line({ days, series }) {      // 簡單折線圖（SVG）：series = [{name,color,vals,fmt}]
  const W = 640, H = 170, P = 26, n = days.length;
  if (!n) return <Empty />;
  const x = (i) => P + (n === 1 ? (W - 2 * P) / 2 : (i / (n - 1)) * (W - 2 * P));
  return (<div>
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 12, marginBottom: 4 }}>{series.map((s) => <span key={s.name} style={{ color: s.color }}>● {s.name}（最高 {s.fmt ? s.fmt(Math.max(...s.vals, 0)) : nf(Math.max(...s.vals, 0))}）</span>)}</div>
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="每日趨勢">
      {[0, 0.5, 1].map((t) => <line key={t} x1={P} x2={W - P} y1={H - 22 - t * (H - 40)} y2={H - 22 - t * (H - 40)} stroke={C.line} strokeDasharray="3 4" />)}
      {series.map((s) => { const max = Math.max(1, ...s.vals), y = (v) => H - 22 - (v / max) * (H - 40); return (<g key={s.name}>
        <polyline fill="none" stroke={s.color} strokeWidth="2.2" strokeLinejoin="round" points={s.vals.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
        {n <= 31 && s.vals.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="2.6" fill={s.color} />)}</g>); })}
      {[0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i).map((i) => <text key={i} x={x(i)} y={H - 5} fontSize="11" fill={C.dim} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>{days[i].slice(5)}</text>)}
    </svg></div>);
}

export default function GmStats() {
  const [auth, setAuth] = useState('chk'), [pw, setPw] = useState(''), [err, setErr] = useState(''), [range, setRange] = useState('7d'), [d, setD] = useState(null), [busy, setBusy] = useState(false), [open, setOpen] = useState(null);
  const load = useCallback(async (r) => {
    setBusy(true);
    try {
      const res = await fetch('/api/gm/stats?range=' + r, { cache: 'no-store' });
      if (res.status === 401 || res.status === 503) { setAuth('no'); setD(null); return; }
      const j = await res.json(); if (!res.ok) throw new Error(j.detail || j.error);
      setD(j); setAuth('ok'); setErr('');
    } catch (e) { setErr(String(e.message || e)); } finally { setBusy(false); }
  }, []);
  useEffect(() => { try { const r = sessionStorage.getItem('pm_gmstats_r'); if (r) setRange(r); load(r || '7d'); } catch { load('7d'); } }, [load]);
  const pick = (r) => { setRange(r); try { sessionStorage.setItem('pm_gmstats_r', r); } catch {} load(r); };
  async function login(e) {
    e.preventDefault(); setErr(''); setBusy(true);
    try { const r = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'login', password: pw }) }); const j = await r.json().catch(() => ({})); if (!r.ok) { setErr(j.error || '登入失敗'); return; } setPw(''); await load(range); }
    finally { setBusy(false); }
  }
  const wrap = { minHeight: '100dvh', background: C.bg, color: C.tx, fontFamily: '-apple-system,BlinkMacSystemFont,"PingFang HK","Noto Sans HK",sans-serif', padding: '16px 16px 60px' };
  if (auth !== 'ok') return (
    <main style={wrap}><div style={{ maxWidth: 360, margin: '14vh auto 0' }}>
      <h1 style={{ fontSize: 20 }}>🛡 GM 數據頁</h1>
      {auth === 'chk' ? <p style={{ color: C.dim }}>檢查登入狀態…</p> : (
        <form onSubmit={login}>
          <p style={{ color: C.dim, fontSize: 14 }}>只限 GM。請輸入管理員密碼。</p>
          <input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="GM 密碼" style={{ width: '100%', boxSizing: 'border-box', padding: 12, borderRadius: 10, border: `1px solid ${C.line}`, background: '#0e0803', color: C.tx, fontSize: 16 }} />
          {err && <p style={{ color: C.red, fontSize: 13 }}>❌ {err}</p>}
          <button disabled={busy || !pw} style={{ marginTop: 10, width: '100%', padding: 12, borderRadius: 10, border: 0, background: C.gold, color: '#3a2410', fontWeight: 700, fontSize: 16 }}>{busy ? '驗證中…' : '登入'}</button>
        </form>)}
    </div></main>);
  const c = d?.cards || {}, tr = d?.trend, hasEv = (d?.funnel?.[0]?.n || 0) + (c.visitors || 0) > 0;
  return (
    <main style={wrap}><div style={{ maxWidth: 760, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <h1 style={{ fontSize: 20, margin: 0 }}>📊 毛孩紀念島・數據</h1>
        <a href="/hall" style={{ color: C.gold, fontSize: 13 }}>← 返回大廳</a>
      </div>
      <div role="tablist" style={{ display: 'flex', gap: 6, marginTop: 12, position: 'sticky', top: 0, background: C.bg, padding: '6px 0', zIndex: 2 }}>
        {RANGES.map(([id, l]) => <button key={id} role="tab" aria-selected={range === id} onClick={() => pick(id)} style={{ flex: 1, padding: '9px 0', borderRadius: 10, border: `1px solid ${range === id ? C.gold : C.line}`, background: range === id ? C.gold : 'transparent', color: range === id ? '#3a2410' : C.tx, fontWeight: 700, fontSize: 14 }}>{l}</button>)}
      </div>
      {busy && <div style={{ color: C.dim, fontSize: 12 }}>載入中…</div>}{err && <div style={{ color: C.red, fontSize: 13 }}>❌ {err}</div>}
      {d && (<>
        {!hasEv && <div style={{ marginTop: 10, padding: 10, borderRadius: 10, background: '#3a2a10', fontSize: 13 }}>未有事件資料。請確認已喺 Supabase 執行 R67.sql；執行後新事件先會開始累積（舊資料不會補記）。</div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(140px,1fr))', gap: 8, marginTop: 10 }}>
          <Card label="訪客數" value={nf(c.visitors)} sub="不重複匿名訪客" />
          <Card label="新增毛孩" value={nf(c.newPets)} color={C.green} />
          <Card label="蠟燭" value={nf(c.candles)} />
          <Card label="獻花" value={nf(c.flowers)} />
          <Card label="分享次數" value={nf(c.shares)} />
          <Card label="付款訂單" value={nf(c.orders)} sub="只計 paid" />
          <Card label="收入" value={hk(c.revenue)} color={C.gold} sub="只計 paid，唔計試用／GM" />
          <Card label="試用中項目" value={nf(c.trialsNow)} sub={`期內新試用 ${nf(c.trialsStarted)}`} />
          <Card label="已綁定帳戶主人" value={nf(c.boundOwners)} sub={`期內新綁定 ${nf(c.newBinds)}`} />
        </div>
        <Sec title="每日趨勢">{tr && <Line days={tr.days} series={[{ name: '訪客', color: C.blue, vals: tr.visitors }, { name: '新增毛孩', color: C.green, vals: tr.newPets }, { name: '收入 HK$', color: C.gold, vals: tr.revenue, fmt: hk }]} />}</Sec>
        <Sec title="轉化漏斗（同一訪客逐步計）">
          <div style={{ display: 'grid', gap: 8 }}>{d.funnel.map((f, i) => (
            <div key={f.key}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>{i + 1}. {f.label}</span><b>{nf(f.n)} 人・{f.pct}%{i ? <small style={{ color: C.dim, fontWeight: 400 }}>（上一步 {f.fromPrev}%）</small> : null}</b></div>
              <div style={{ background: '#00000055', borderRadius: 6, height: 16, overflow: 'hidden', marginTop: 3 }}><i style={{ display: 'block', height: '100%', width: Math.max(f.pct, f.n ? 2 : 0) + '%', background: [C.blue, C.gold, C.green, '#e8a0ff'][i], borderRadius: 6 }} /></div></div>))}</div>
        </Sec>
        <Sec title="來源排行">
          <h3 style={{ fontSize: 13, color: C.dim, margin: '0 0 6px' }}>邊個平台帶最多人入嚟</h3>
          <Bars rows={d.sources.entry.map((s) => ({ label: s.label, v: s.n, sub: s.pct + '%' }))} color={C.blue} />
          <h3 style={{ fontSize: 13, color: C.dim, margin: '14px 0 6px' }}>邊個來源最多人新增毛孩</h3>
          <Bars rows={d.sources.addPet.map((s) => ({ label: s.label, v: s.n, sub: s.pct + '%' }))} color={C.green} />
          <h3 style={{ fontSize: 13, color: C.dim, margin: '14px 0 6px' }}>分享去邊個平台</h3>
          <Bars rows={d.sources.share.map((s) => ({ label: PL[s.platform] || s.platform, v: s.n }))} color="#e8a0ff" />
        </Sec>
        <Sec title="最受歡迎付費項目（付款）">
          <Bars rows={d.items.paid.map((s) => ({ label: s.name, v: s.n, sub: hk(s.revenue) }))} />
        </Sec>
        <Sec title="最受歡迎項目（免費試用）">
          <Bars rows={d.items.trial.map((s) => ({ label: s.name, v: s.n }))} color={C.green} />
          {d.items.previews.length > 0 && <><h3 style={{ fontSize: 13, color: C.dim, margin: '14px 0 6px' }}>最多人打開預覽</h3><Bars rows={d.items.previews.map((s) => ({ label: s.name, v: s.n }))} color={C.blue} /></>}
        </Sec>
        <Sec title="邀請排行（邀請最多新毛孩）">
          {d.invites.length ? d.invites.map((x) => <div key={x.code} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', borderBottom: `1px solid ${C.line}`, fontSize: 13 }}><span>邀請碼 <b>{x.code}</b><br /><small style={{ color: C.dim }}>{x.pets.map((p) => (p.name || '毛孩') + ' #' + String(p.slot + 1).padStart(4, '0')).join('、')}</small></span><b>{x.n} 隻</b></div>) : <Empty />}
        </Sec>
        <Sec title="🎨 實體訂單（水彩畫像）" id="orders">
          {d.orders?.length ? d.orders.map((o) => (
            <div key={o.id} style={{ padding: '8px 0', borderBottom: `1px solid ${C.line}`, fontSize: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b>{o.order_no}{o.gm_test ? '（GM 測試）' : ''}</b><span>{hk(o.amount)}・{o.status}</span></div>
              <button onClick={() => setOpen(open === o.id ? null : o.id)} style={{ background: 'none', border: 0, color: C.gold, padding: 0, fontSize: 12 }}>{open === o.id ? '收起收件資料' : '睇收件資料（只限 GM）'}</button>
              {open === o.id && <div style={{ color: C.dim, marginTop: 4, lineHeight: 1.6 }}>{o.name}　{o.phone}<br />{o.address}<br />{o.email}</div>}
            </div>)) : <Empty />}
        </Sec>
        <p style={{ color: C.dim, fontSize: 11, marginTop: 14 }}>更新時間 {new Date(d.generatedAt).toLocaleString('zh-HK')}・時區 香港・收入只計 payment_type=paid（舊版 Stripe 單一併計入），唔計 trial／gm_free／gm_test。</p>
      </>)}
    </div></main>);
}
