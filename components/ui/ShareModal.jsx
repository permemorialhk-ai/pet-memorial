'use client';
// 第十九輪：自訂分享彈窗（取代系統分享視窗）
import { track as trackEv } from '../../lib/track';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SIZES, STYLES, drawCard, loadImage } from '../../lib/shareCard';
import { SITE, SITE_SHORT } from '../../lib/site';
import { slotLabel, quoteOf, giftById } from '../../lib/gifts';
import { fmtRange } from '../../lib/dates';
import { useMyInvite } from './Invite';
import { withRef } from '../../lib/invite';
import { INVITE_BGS } from '../../lib/bgs';
import { bgThumb } from '../../lib/bgArt';

// 安全處理文字：去掉孤立代理字元（會變成「�」）；截斷一律按「字」（Array.from），唔會將 emoji 切開一半
const wf = (t) => { const x = String(t ?? ''); return typeof x.toWellFormed === 'function' ? x.toWellFormed() : x.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, ''); };
const isMobile = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
const ORDER = ['warm', 'cream', 'night', 'flower'];

export default function ShareModal({ d, slot, onClose, say, candles = 0, flowers = 0, owner = false, onAdd }) {
  const pet = d?.pet, ex = d?.extra || {}, name = pet?.name || '牠';
  const label = slotLabel(slot);
  const [myInv] = useMyInvite(owner), rc = owner ? myInv?.code || '' : '';          // 主人分享：所有連結自動加上自己嘅邀請碼；普通訪客唔加
  // R54：邀請活動狀態一律以伺服器為準（/api/invite?status=1），唔用手機時間
  const [camp, setCamp] = useState(null), [invOpen, setInvOpen] = useState(false);
  useEffect(() => { let x = false; fetch('/api/invite?status=1', { cache: 'no-store' }).then((r) => r.json()).then((j) => !x && setCamp({ active: !!j.active, endsAt: j.endsAt })).catch(() => {}); return () => { x = true; }; }, []);
  const campOn = !!camp?.active, endTxt = camp?.endsAt ? (() => { const h = new Date(camp.endsAt + 8 * 36e5); return `${h.getUTCMonth() + 1}月${h.getUTCDate()}日`; })() : '11月30日';
  const thumbs = useMemo(() => (campOn && owner && typeof document !== 'undefined' ? INVITE_BGS.map((b) => ({ id: b.id, name: b.name, src: bgThumb(b.id, 144, 92) })) : []), [campOn, owner]);
  const [size, setSize] = useState('post'), [style, setStyle] = useState('warm');
  const stq = (u) => (style && style !== 'warm' ? u + (u.includes('?') ? '&' : '?') + 'st=' + style : u);   // 連結帶埋所揀款式，預覽卡同款
  const link = stq(withRef(`${SITE_SHORT}/${label}`, rc)), url = stq(withRef(`${SITE}/${label}`, rc));
  const [quote, setQuote] = useState(ex.epitaph || quoteOf(slot)), [hideNames, setHideNames] = useState(false);
  const [img, setImg] = useState(null), [msg, setMsg] = useState(''), [rec, setRec] = useState(0), [tip, setTip] = useState('');
  const cv = useRef(), alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  useEffect(() => { let x = false; loadImage(pet?.photo_url).then((im) => !x && setImg(im)); return () => { x = true; }; }, [pet?.photo_url]);
  // 最近 2 個送禮人（付費特別禮物）
  const givers = useMemo(() => {
    const seen = []; (d?.gifts || []).filter((g) => ['special', 'fest'].includes(giftById(g.gift)?.tab)).sort((a, b) => (b.at || 0) - (a.at || 0)).forEach((g) => { const n = (g.by || '').trim(); if (n && !seen.includes(n)) seen.push(n); });
    return seen;
  }, [d]);
  const total = (d?.thinks || 0) + (d?.giftCount || 0);
  const opts = (extra = {}) => ({ size, style, img, name, range: fmtRange(ex.born, ex.passed), quote: quote.trim(), count: total, candles, flowers, names: hideNames ? [] : givers.slice(0, 2), more: hideNames ? 0 : Math.max(0, total - Math.min(2, givers.length)), link, ...extra });
  useEffect(() => { if (cv.current) drawCard(cv.current, opts({ scale: size === 'a6' ? 0.5 : 0.6 })); });   // eslint-disable-line
  const blobOf = (o) => new Promise((res) => { const c = document.createElement('canvas'); drawCard(c, opts(o)); try { c.toBlob((b) => res(b), 'image/png'); } catch { res(null); } });
  const fileName = (ext) => `${name}-紀念卡.${ext}`;
  const download = (blob, fn) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fn; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  const note = (t) => { setMsg(t); say?.(t); };
  async function save() {
    const b = await blobOf({ scale: 1 }); if (!b) return note('此相片無法輸出（跨網站限制），請改用另一張相片');
    download(b, fileName('png')); note('✅ 圖片已儲存');
  }
  async function video() {
    if (rec || typeof MediaRecorder === 'undefined') return note('此瀏覽器未支援影片輸出，請改用 Chrome／Safari 最新版');
    const mimes = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'], mime = mimes.find((m) => MediaRecorder.isTypeSupported(m));
    if (!mime) return note('此瀏覽器未支援影片輸出');
    const c = document.createElement('canvas'), sc = size === 'wide' ? 0.5 : size === 'a6' ? 0.4 : 0.45;
    drawCard(c, opts({ scale: sc, t: 0 }));
    let stream; try { stream = c.captureStream(30); } catch { return note('此瀏覽器未支援影片輸出'); }
    const rc = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 3_000_000 }), parts = [];
    rc.ondataavailable = (e) => e.data.size && parts.push(e.data);
    const done = new Promise((r) => (rc.onstop = r));
    rc.start(); const t0 = performance.now(); setRec(1);
    await new Promise((res) => { const tick = () => { const t = Math.min(1, (performance.now() - t0) / 15000); drawCard(c, opts({ scale: sc, t })); if (alive.current) setRec(Math.max(1, Math.round(t * 100))); if (t >= 1 || !alive.current) res(); else requestAnimationFrame(tick); }; tick(); });
    rc.stop(); await done; setRec(0);
    const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
    download(new Blob(parts, { type: mime.split(';')[0] }), fileName(ext)); note(ext === 'mp4' ? '✅ 影片已儲存（mp4）' : '✅ 影片已儲存（此瀏覽器只支援 webm 格式）');
  }
  const copy = async (t, ok) => { try { await navigator.clipboard.writeText(t); note(ok); } catch { note('請手動複製：' + t); } };
  const text = wf(`我好掛住 ${name} 🐾 你可以嚟幫我為 ${name} 點一盞燭光嗎？ ${link}`);
  const open = (u) => window.open(u, '_blank', 'noopener,noreferrer');
  // WhatsApp：手機（支援檔案分享）→ 系統分享，圖＋文字＋連結；電腦 → 複製圖片到剪貼簿，再開 WhatsApp Web；否則 wa.me 文字連結
  async function whatsapp() {
    const waText = encodeURIComponent(text);
    const b = await blobOf({ scale: 1 });
    const f = b && new File([b], fileName('png'), { type: 'image/png' });
    if (f && isMobile() && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], text }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
    if (!isMobile()) {
      let copied = false;
      if (b && navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); copied = true; } catch {} }
      note(copied ? '圖片已複製，喺 WhatsApp 對話框按 Ctrl+V 就可以貼上' : '此瀏覽器未能複製圖片，請先按「儲存圖片」再喺 WhatsApp 附上');
      open('https://web.whatsapp.com/send?text=' + waText); return;
    }
    open('https://wa.me/?text=' + waText);
  }
  async function insta() {
    const b = await blobOf({ size: 'story', scale: 1 }); if (!b) return note('此相片無法輸出（跨網站限制）');
    const f = new File([b], fileName('png'), { type: 'image/png' });
    if (isMobile() && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: name }); return; } catch { return; } }
    download(b, fileName('png')); note('圖片已儲存，打開 Instagram 發佈限時動態');
  }
  // 複製：一次過複製文案＋連結；撳完 icon 下面短暫顯示「已複製 ✓」
  async function copyAll() {
    try { await navigator.clipboard.writeText(text); } catch { return note('請手動複製：' + text); }
    setTip('copy'); setTimeout(() => setTip(''), 1800);
  }
  // 更多：手機打開系統分享；電腦同「複製」一樣
  async function more() {
    if (isMobile() && navigator.share) { try { await navigator.share({ title: `${name} · 毛孩紀念島`, text, url }); } catch {} return; }
    copyAll();
  }
  const PLAT = { '複製': 'copy', WhatsApp: 'whatsapp', Facebook: 'facebook', Instagram: 'instagram', Threads: 'threads', '更多': 'more' };
  const ICONS0 = [['🔗', '複製', copyAll, 'copy'], ['💬', 'WhatsApp', whatsapp], ['📘', 'Facebook', () => open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url))], ['📷', 'Instagram', insta], ['🧵', 'Threads', () => open('https://www.threads.net/intent/post?text=' + encodeURIComponent(text))], ['⋯', '更多', more]];
  const ICONS = ICONS0.map(([ic, lb, fn, k]) => [ic, lb, (...a) => { trackEv('share_click', { slot, meta: { platform: PLAT[lb] || 'more' } }); return fn(...a); }, k]);   // R67：記錄分享去邊個平台
  const rand = () => { const o = ORDER.filter((x) => x !== style); setStyle(o[Math.floor(Math.random() * o.length)]); };
  if (!pet) return null;
  return (
    <div className="ov shr-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card shr" role="dialog" aria-label="分享">
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <div className="shr-prev"><canvas ref={cv} className={'shr-cv ' + size} /></div>
        {campOn && owner && (
          <div className={'inv-bn' + (invOpen ? ' open' : '')}>
            <button className="inv-bn-hd" onClick={() => setInvOpen(!invOpen)} aria-expanded={invOpen}>
              <span className="inv-gift">🎁</span>
              <span className="inv-tx"><b>邀請朋友上島，雙方各送一個限定背景</b><small>朋友用你分享嘅連結新增毛孩就得・至 {endTxt}</small></span>
              <span className="inv-pv">{thumbs.slice(0, 3).map((t) => <img key={t.id} src={t.src} alt="" />)}</span>
              <i className="inv-ar">{invOpen ? '︿' : '﹀'}</i>
            </button>
            {invOpen && (<div className="inv-more">
              <div className="inv-grid">{thumbs.map((t) => <figure key={t.id}><img src={t.src} alt={t.name} /><figcaption>{t.name}</figcaption></figure>)}</div>
              <p className="inv-cnt">已邀請 <b>{myInv ? myInv.invited ?? 0 : '…'}</b> 位</p>
            </div>)}
          </div>)}
        {campOn && !owner && onAdd && <button className="inv-vis" onClick={() => { onClose(); onAdd(); }}>你都可以為自己嘅毛孩留個位，新增後一樣可以邀請朋友 ›</button>}
        <div className="shr-sizes">{Object.entries(SIZES).map(([k, v]) => (<button key={k} className={size === k ? 'on' : ''} onClick={() => setSize(k)}><b>{v.n}</b><small>{v.r}</small></button>))}</div>
        <div className="shr-styles"><button className="rnd" onClick={rand}>🎲 隨機</button>{ORDER.map((k) => (<button key={k} className={style === k ? 'on' : ''} onClick={() => setStyle(k)}><i style={{ background: `linear-gradient(${STYLES[k].bg[0]},${STYLES[k].bg[1]})` }} />{STYLES[k].n}</button>))}</div>
        <div className="shr-act"><button className="nb" onClick={save}>儲存圖片</button><button className="alt" disabled={!!rec} onClick={video}>{rec ? `錄製中 ${rec}%` : '15 秒影片'}</button></div>
        <details className="shr-edit"><summary>修改內容</summary>
          <label>顯示嘅說話<textarea rows={2} maxLength={60} value={quote} onChange={(e) => setQuote(e.target.value)} /></label>
          <label className="chk"><input type="checkbox" checked={hideNames} onChange={(e) => setHideNames(e.target.checked)} />隱藏送禮人名字</label>
        </details>
        <h4>分享到</h4>
        <div className="shr-icons">{ICONS.map(([ic, lb, fn, k]) => (<button key={lb} onClick={fn}><span>{ic}</span>{lb}{k && tip === k && <i className="ok-tip">已複製 ✓</i>}</button>))}</div>
        {msg && <p className="shr-msg" role="status">{msg}</p>}
      </div>
    </div>
  );
}
