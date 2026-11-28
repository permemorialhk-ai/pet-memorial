'use client';
// R53：「手繪水彩畫像」產品頁＋落單流程
import { useEffect, useMemo, useRef, useState } from 'react';
import { WC_SIZES, WC_STYLES, WC_EXTRA, WC_MAX_EXTRA, WC_NOTICE, WC_INTRO, WC_DEMOS, wcAmount, wcHkd } from '../../lib/watercolor';

// 讀相：縮到長邊 1800px、算亮度，回傳 { dataUrl, w, h, dark }
function loadImg(src, cors) {
  return new Promise((res, rej) => { const im = new Image(); if (cors) im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => rej(new Error('讀唔到相片')); im.src = src; });
}
async function prepare(srcOrFile, cors) {
  const isFile = typeof srcOrFile !== 'string', u = isFile ? URL.createObjectURL(srcOrFile) : srcOrFile;
  try {
    const im = await loadImg(u, cors), ow = im.naturalWidth || im.width, oh = im.naturalHeight || im.height, k = Math.min(1, 1800 / Math.max(ow, oh));
    const c = document.createElement('canvas'); c.width = Math.round(ow * k); c.height = Math.round(oh * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const t = document.createElement('canvas'); t.width = 32; t.height = 32; const tc = t.getContext('2d'); tc.drawImage(im, 0, 0, 32, 32);
    const d = tc.getImageData(0, 0, 32, 32).data; let sum = 0; for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const lum = sum / (d.length / 4);
    return { dataUrl: c.toDataURL('image/jpeg', 0.86), low: Math.max(ow, oh) < 1000 || ow < 1000 && oh < 1000, dark: lum < 55 };
  } finally { if (isFile) URL.revokeObjectURL(u); }
}
async function upload(dataUrl) {
  const r = await fetch('/api/wc-upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: dataUrl }) });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.url) throw new Error(j.detail || j.error || '上載失敗'); return j.url;
}

export default function Watercolor({ onClose, onPay, pets = [], initialSlot = null, say }) {
  const first = initialSlot != null ? pets.find((p) => p.slot === initialSlot) : null;
  const [size, setSize] = useState('30'), [style, setStyle] = useState('full');
  const [list, setList] = useState(() => [{ name: first?.name || '', photos: [], warn: false }]);   // photos: [{url, thumb}]
  const [slot] = useState(first ? first.slot : null);
  const [note, setNote] = useState(''), [ok, setOk] = useState(false), [busy, setBusy] = useState(false), [up, setUp] = useState(0), [err, setErr] = useState('');
  const [ship, setShip] = useState({ name: '', phone: '', address: '', email: '' });
  const [lb, setLb] = useState(null), [done, setDone] = useState(null);
  const total = wcAmount(size, style, list.length - 1);
  const body = useRef(null);
  useEffect(() => { try { const s = JSON.parse(localStorage.getItem('pm_wc_ship') || 'null'); if (s) setShip((x) => ({ ...x, ...s })); } catch {} }, []);

  const setPet = (i, f) => setList((l) => l.map((p, j) => (j === i ? { ...p, ...f(p) } : p)));
  const addFiles = async (i, files, srcUrl) => {
    const have = list[i].photos.length, arr = srcUrl ? [srcUrl] : [...files].slice(0, 3 - have);
    if (!arr.length) return;
    setErr(''); setUp((n) => n + 1);
    try {
      for (const f of arr) {
        const p = await prepare(f, !!srcUrl), url = await upload(p.dataUrl);
        setPet(i, (o) => ({ photos: [...o.photos, { url, thumb: p.dataUrl.length < 400000 ? p.dataUrl : url }].slice(0, 3), warn: o.warn || p.low || p.dark }));
      }
    } catch (e) { setErr(String(e.message || e) + (srcUrl ? '（呢張相未能直接用，請改為上載）' : '')); }
    finally { setUp((n) => n - 1); }
  };
  const delPhoto = (i, k) => setPet(i, (o) => ({ photos: o.photos.filter((_, j) => j !== k), warn: false }));
  const canPay = ok && !busy && up === 0 && list.every((p) => p.photos.length >= 1);
  const submit = async () => {
    setErr('');
    if (!list.every((p) => p.photos.length)) return setErr('每隻毛孩請最少上載 1 張相');
    if (!ship.name.trim() || !/^[0-9+\-\s]{6,20}$/.test(ship.phone.trim()) || ship.address.trim().length < 6) return setErr('請填寫收件人姓名、電話同香港地址');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ship.email.trim())) return setErr('請填寫有效電郵（用嚟寄確認信）');
    if (!ok) return setErr('請先剔選「我明白呢個係手繪藝術作品」');
    setBusy(true);
    try {
      try { localStorage.setItem('pm_wc_ship', JSON.stringify(ship)); } catch {}
      const r = await fetch('/api/wc-order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ size, style, slot, note: note.trim(), ship: { name: ship.name.trim(), phone: ship.phone.trim(), address: ship.address.trim(), email: ship.email.trim() }, pets: list.map((p) => ({ name: p.name.trim(), photos: p.photos.map((x) => x.url) })) }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.detail || j.error || 'HTTP ' + r.status);
      if (j.done) setDone(j); else onPay(j);
    } catch (e) { setErr(String(e.message || e)); } finally { setBusy(false); }
  };

  if (done) return <WcThanks onClose={onClose} orderNo={done.order_no} gmTest={done.gmTest} />;
  return (
    <div className="wc" role="dialog" aria-label="手繪水彩畫像">
      <div className="wc-top"><button className="wc-back" onClick={onClose} aria-label="返回">‹ 返回</button><span>🎨 手繪水彩畫像</span></div>
      <div className="wc-body" ref={body}>
        <h1 className="wc-h1">每一幅，都係為牠而畫嘅藝術作品</h1>
        <div className="wc-gal" aria-label="示範作品">{WC_DEMOS.map((u, i) => (<button key={u} className="wc-g" onClick={() => setLb(i)}><img src={u} alt={'示範作品 ' + (i + 1)} loading={i ? 'lazy' : 'eager'} /></button>))}</div>
        <p className="wc-hint">← 左右滑動睇更多・撳一下放大 →</p>
        <p className="wc-intro">{WC_INTRO}</p>

        <h2 className="wc-h2">尺寸</h2>
        <div className="wc-opts">{WC_SIZES.map((s) => (<button key={s.id} className={'wc-opt' + (size === s.id ? ' on' : '')} onClick={() => setSize(s.id)}><b>{s.name}</b>{s.note && <i className={s.hot ? 'hot' : ''}>{s.note}</i>}<em>{wcHkd(wcAmount(s.id, style, 0))}</em></button>))}</div>
        <h2 className="wc-h2">畫法</h2>
        <div className="wc-opts">{WC_STYLES.map((s) => (<button key={s.id} className={'wc-opt' + (style === s.id ? ' on' : '')} onClick={() => setStyle(s.id)}><b>{s.name}</b>{s.note && <i>{s.note}</i>}<em>{wcHkd(wcAmount(size, s.id, 0))}</em></button>))}</div>
        <p className="wc-small">價錢已包順豐送貨。畫框：原木色畫框・亞克力面板</p>

        <h2 className="wc-h2">上載相片 <small>每隻毛孩 1–3 張，第一張係主相</small></h2>
        {list.map((p, i) => (
          <div className="wc-pet" key={i}>
            <div className="wc-pet-hd"><input type="text" value={p.name} maxLength={20} placeholder={i ? `第 ${i + 1} 隻毛孩名字` : '毛孩名字'} onChange={(e) => setPet(i, () => ({ name: e.target.value }))} />{i > 0 && <button className="wc-rm" onClick={() => setList((l) => l.filter((_, j) => j !== i))}>移除</button>}</div>
            <div className="wc-ph">
              {p.photos.map((x, k) => (<div className="wc-th" key={x.url}><img src={x.thumb} alt="" />{k === 0 && <i>主相</i>}<button onClick={() => delPhoto(i, k)} aria-label="刪除">×</button></div>))}
              {p.photos.length < 3 && (<label className="wc-add"><input type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(i, e.target.files); e.target.value = ''; }} /><span>＋</span><small>上載相片</small></label>)}
            </div>
            {i === 0 && first?.photo && p.photos.length < 3 && <button className="wc-use" onClick={() => addFiles(0, null, first.photo)}>用靈位相片（{first.name}）</button>}
            {p.warn && <p className="wc-warn">⚠️ 相片太細或太暗，可能影響效果，建議換一張光線充足嘅正面相片（你仍然可以繼續）</p>}
          </div>))}
        {up > 0 && <p className="wc-small">相片上載中…</p>}
        {list.length <= WC_MAX_EXTRA && <button className="wc-more" onClick={() => setList((l) => [...l, { name: '', photos: [], warn: false }])}>＋ 加一隻毛孩（同一幅畫）　+{wcHkd(WC_EXTRA)}</button>}

        <h2 className="wc-h2">備註 <small>選填</small></h2>
        <textarea className="wc-note" maxLength={200} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="有冇特別記號想畫師留意？（例如一撳白毛、眼睛顏色、頸帶）" />
        <small className="wc-cnt">{note.length}/200</small>

        <h2 className="wc-h2">須知</h2>
        <ul className="wc-notice">{WC_NOTICE.map((t) => <li key={t}>{t}</li>)}</ul>

        <h2 className="wc-h2">收件資料</h2>
        <div className="wc-form">
          <input type="text" autoComplete="name" placeholder="收件人姓名" value={ship.name} maxLength={40} onChange={(e) => setShip({ ...ship, name: e.target.value })} />
          <input type="text" inputMode="tel" autoComplete="tel" placeholder="電話" value={ship.phone} maxLength={20} onChange={(e) => setShip({ ...ship, phone: e.target.value })} />
          <input type="text" inputMode="email" autoComplete="email" placeholder="電郵（寄確認信）" value={ship.email} maxLength={120} onChange={(e) => setShip({ ...ship, email: e.target.value })} />
          <textarea className="wc-note" rows={2} autoComplete="street-address" placeholder="香港地址（可填順豐智能櫃／順豐站地址）" value={ship.address} maxLength={200} onChange={(e) => setShip({ ...ship, address: e.target.value })} />
        </div>
        {err && <p className="wc-err" role="alert">{err}</p>}
        <div style={{ height: 150 }} />
      </div>
      <div className="wc-bar">
        <label className="wc-ck"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /><span>我明白呢個係手繪藝術作品，成品風格會同相片有所不同</span></label>
        <div className="wc-pay"><div><small>合計（已包順豐）</small><b>{wcHkd(total)}</b></div><button disabled={!canPay} onClick={submit}>{busy ? '處理中…' : '前往付款'}</button></div>
      </div>
      {lb != null && (<div className="wc-lb" onClick={() => setLb(null)}><img src={WC_DEMOS[lb]} alt="" /><button aria-label="關閉">×</button></div>)}
    </div>);
}

export function WcThanks({ onClose, orderNo, gmTest }) {
  return (
    <div className="ov"><div className="card wc-thx">
      <div style={{ fontSize: 44 }}>🎨</div>
      <h2>已收到你嘅訂單</h2>
      <p>畫好之後會先傳相俾你確認。</p>
      {orderNo && <small>訂單編號 {orderNo}{gmTest ? '（GM 測試訂單）' : ''}</small>}
      <button className="wc-ok" onClick={onClose}>好</button>
    </div></div>);
}
