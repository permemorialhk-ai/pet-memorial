'use client';
// 1F 服務台視窗：歡迎語 · 找不到毛孩？ · 搵毛孩 · 意見箱 · 情緒支援熱線 · 底部連結
import { useEffect, useState } from 'react';
import PawImg from './PawImg';
import { LaunchNote } from './Launch';

const LINES = [['撒瑪利亞防止自殺會 24 小時情緒支援熱線', '2389 2222'], ['撒瑪利亞會 24 小時多種語言熱線', '2896 0000'], ['生命熱線', '2382 0000']];
export default function DeskModal({ onClose, onGo, onContact }) {
  const [lost, setLost] = useState(false), [q, setQ] = useState(''), [res, setRes] = useState(null), [fb, setFb] = useState(''), [em, setEm] = useState(''), [st, setSt] = useState(''), [err, setErr] = useState('');
  useEffect(() => {
    const s = q.trim(); if (!s) { setRes(null); return; }
    let dead = false; const t = setTimeout(() => { fetch('/api/find?q=' + encodeURIComponent(s), { cache: 'no-store' }).then((r) => r.json()).then((j) => !dead && setRes(j.items || [])).catch(() => !dead && setRes([])); }, 250);
    return () => { dead = true; clearTimeout(t); };
  }, [q]);
  async function send() {
    setSt('busy'); setErr('');
    try { const r = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: fb, email: em }) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.detail || '送出失敗'); setSt('done'); setFb(''); }
    catch (e) { setErr(e.message || '送出失敗'); setSt(''); }
  }
  return (
    <div className="ov desk-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card desk-card">
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <div className="dk-tag">🛎 服務台</div>
        <h2>歡迎來到毛孩紀念島</h2>
        <p className="dk-intro">這裡是一個安靜的地方，讓我們探望愛過的牠們。</p>
        <LaunchNote />
        <ul className="dk-pts"><li>🐾 每隻毛孩都有一個位置，永遠免費。</li><li>🕯 任何人都可以獻花、點蠟燭或留言。</li><li>🔒 冇廣告，唔會出售你嘅資料。</li></ul>

        <button className="dk-row" onClick={() => setLost(true)}>🐾 找不到毛孩？<i>›</i></button>
        {lost && (
          <div className="ov rep-ov" style={{ zIndex: 10001 }} onPointerDown={(e) => e.target === e.currentTarget && setLost(false)}>
            <div className="card rep-card">
              <button className="x" onClick={() => setLost(false)} aria-label="關閉">×</button>
              <h3>如何重新找到你的毛孩</h3>
              <ul className="dk-pts">
                <li>用返同一部手機或電腦，撳右上角「我的」就會見到。</li>
                <li>新增時有留電郵？輸入電郵，我哋寄一條連結俾你，帶牠返嚟呢部裝置。<em className="dk-soon">即將開放</em></li>
                <li>都唔係？喺下面意見箱寫低毛孩名字同你嘅電郵，我哋會幫你搵返。</li>
              </ul>
              <button className="nb" style={{ width: '100%' }} onClick={() => setLost(false)}>明白</button>
            </div>
          </div>
        )}

        <h3 className="dk-h">🔍 搵毛孩</h3>
        <input className="dk-in" type="text" placeholder="輸入毛孩名字或編號" maxLength={20} value={q} onChange={(e) => setQ(e.target.value)} />
        {res && (res.length === 0 ? <p className="dk-none">搵唔到，試吓其他名字或編號。</p> : (
          <div className="dk-res">{res.map((p) => (<button key={p.slot} onClick={() => onGo(p.slot)}><span className="dk-av">{p.photo ? <img src={p.photo} alt="" /> : <PawImg />}</span><b>{p.name}</b><small>#{p.no} · {p.floor}F</small><i>傳送 ›</i></button>))}</div>
        ))}

        <h3 className="dk-h">💌 意見箱</h3>
        {st === 'done' ? <p className="rep-done">已收到，多謝你嘅意見</p> : (<>
          <textarea className="dk-in" rows={3} maxLength={1000} placeholder="內容（必填）" value={fb} onChange={(e) => setFb(e.target.value)} />
          <input className="dk-in" type="email" maxLength={120} placeholder="電郵（選填，想收回覆先填）" value={em} onChange={(e) => setEm(e.target.value)} />
          {err && <p className="rep-err">{err}</p>}
          <button className="nb" style={{ width: '100%' }} disabled={!fb.trim() || st === 'busy'} onClick={send}>{st === 'busy' ? '送出中…' : '送出'}</button>
        </>)}

        <h3 className="dk-h">📞 需要找人傾吓偈？</h3>
        <ul className="dk-tel">{LINES.map(([n, t]) => (<li key={t}><span>{n}</span><a href={'tel:' + t.replace(/\s/g, '')}>{t}</a></li>))}</ul>
        <p className="dk-urgent">如果你有即時危險，請致電 <a href="tel:999">999</a>。</p>
        <small className="dk-fine">熱線資料可能會變動，請以機構公布為準。</small>

        <div className="dk-links"><a href="/about" target="_blank" rel="noopener">關於我們</a><a href="/legal" target="_blank" rel="noopener">服務條款及私隱政策</a><button onClick={onContact}>聯絡我們</button></div>
      </div>
    </div>
  );
}
