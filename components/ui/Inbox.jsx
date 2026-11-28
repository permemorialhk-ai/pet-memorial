'use client';
import { useEffect, useState } from 'react';

const MAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || '';

/** 設定 › 聯絡我們：聯絡電郵＋簡單表格（寫入 contact_messages，GM 喺後台睇） */
export function ContactModal({ onClose, defaultName = '' }) {
  const [name, setName] = useState(defaultName), [email, setEmail] = useState(''), [body, setBody] = useState(''), [st, setSt] = useState(''), [err, setErr] = useState('');
  async function send(e) {
    e.preventDefault(); setSt('busy'); setErr('');
    try {
      const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, body }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.detail || '送出失敗，請稍後再試');
      setSt('done');
    } catch (x) { setErr(x.message || '送出失敗'); setSt(''); }
  }
  return (
    <div className="ov rep-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="card rep-card" onSubmit={send}>
        <button type="button" className="x" onClick={onClose} aria-label="關閉">×</button>
        <h3>✉️ 聯絡我們</h3>
        {MAIL && <p className="s2-desc">電郵：<a href={'mailto:' + MAIL}>{MAIL}</a></p>}
        {st === 'done' ? (<><p className="rep-done">已收到，我們會盡快回覆</p><button type="button" className="nb" style={{ width: '100%' }} onClick={onClose}>好</button></>) : (<>
          <p className="s2-desc">投訴、意見或查詢都可以填寫下面表格。</p>
          <input type="text" placeholder="名字" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          <input type="email" placeholder="電郵（方便我們回覆）" maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} />
          <textarea rows={4} placeholder="內容" maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} />
          {err && <p className="rep-err">{err}</p>}
          <button className="nb" style={{ width: '100%' }} disabled={st === 'busy' || !name.trim() || !email.trim() || !body.trim()}>{st === 'busy' ? '送出中…' : '送出'}</button>
        </>)}
      </form>
    </div>
  );
}

/** GM 後台：檢舉清單（被隱藏／待處理）＋聯絡訊息。刪除留言、駁回（並恢復顯示）都只有 GM 做到（伺服器驗證簽名 GM Cookie） */
export function GmInbox({ onClose, token, run }) {
  const [tab, setTab] = useState('rep'), [rep, setRep] = useState(null), [con, setCon] = useState(null), [fb, setFb] = useState(null), [inv, setInv] = useState(null), [wc, setWc] = useState(null), [err, setErr] = useState(''), [arm, setArm] = useState(null);
  const call = async (action, payload = {}) => {
    const r = await fetch('/api/gm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...payload }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status); return j;
  };
  const load = async () => { try { setErr(''); const [a, b, c, d] = await Promise.all([call('listReports'), call('listContacts'), call('listFeedback'), call('listInvites')]); setRep(a.items); setCon(b.items); setFb(c.items); setInv(d.items); try { setWc((await call('listWc')).items); } catch (e) { setWc([]); setErr(String(e.message || e)); } } catch (e) { setErr(String(e.message || e)); } };
  useEffect(() => { load(); }, []);   // eslint-disable-line
  const act = async (fn) => { try { await fn(); await load(); } catch (e) { setErr(String(e.message || e)); } };
  const ik = (it) => (it.type || 'note') + ':' + it.noteId;
  const del = (it) => (arm === ik(it) ? act(async () => { await (it.type && it.type !== 'note' ? call('deleteContent', { type: it.type, id: it.noteId }) : call('deleteNote', { id: it.noteId })); setArm(null); }) : setArm(ik(it)));
  const dismiss = (it) => act(() => (it.type && it.type !== 'note' ? call('dismissContent', { type: it.type, id: it.noteId }) : call('dismissNote', { id: it.noteId })));
  return (
    <div className="ov gm-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card gm-card gm-inbox">
        <button type="button" className="x" onClick={onClose} aria-label="關閉">×</button>
        <div className="lb-tag">🛡 GM 後台</div>
        <div className="gs-tabs"><button className={tab === 'rep' ? 'on' : ''} onClick={() => setTab('rep')}>檢舉清單{rep ? ` (${rep.length})` : ''}</button><button className={tab === 'con' ? 'on' : ''} onClick={() => setTab('con')}>聯絡訊息{con ? ` (${con.length})` : ''}</button><button className={tab === 'fb' ? 'on' : ''} onClick={() => setTab('fb')}>意見箱{fb ? ` (${fb.length})` : ''}</button><button className={tab === 'inv' ? 'on' : ''} onClick={() => setTab('inv')}>邀請記錄{inv ? ` (${inv.length})` : ''}</button><button className={tab === 'wc' ? 'on' : ''} onClick={() => setTab('wc')}>水彩訂單{wc ? ` (${wc.length})` : ''}</button></div>
        {err && <div className="nt-msg">❌ {err}</div>}
        {tab === 'rep' && (rep == null ? <p className="s2-desc">載入中…</p> : rep.length === 0 ? <p className="s2-desc">冇待處理嘅檢舉。</p> : rep.map((it) => (
          <div className="gi-item" key={ik(it)}>
            <div className="gi-hd"><b>{it.label || '靈位留言'}{it.slot >= 0 ? ' · #' + (it.slot + 1) : ''}{it.by ? ' · ' + it.by : ''}</b>{it.hidden && <em className="gi-hid">已自動隱藏</em>}<span>{it.count} 次檢舉</span></div>
            <p className="gi-body">{it.body}</p>
            <ul className="gi-reasons">{it.reports.slice(0, 6).map((r, i) => (<li key={i}>{r.reason}{r.detail ? '：' + r.detail : ''}</li>))}</ul>
            <div className="gi-act"><button className="gmbtn sm" onClick={() => dismiss(it)}>駁回{it.hidden ? '並恢復顯示' : ''}</button><button className={'gmbtn sm' + (arm === ik(it) ? ' arm' : '')} onClick={() => del(it)}>{arm === ik(it) ? '⚠ 確定永久刪除？' : '🛡 刪除留言'}</button></div>
          </div>
        )))}
        {tab === 'con' && (con == null ? <p className="s2-desc">載入中…</p> : con.length === 0 ? <p className="s2-desc">未有訊息。</p> : con.map((it) => (
          <div className="gi-item" key={it.id}>
            <div className="gi-hd"><b>{it.name}</b><a href={'mailto:' + it.email}>{it.email}</a><span>{new Date(it.at).toLocaleString('zh-HK')}</span></div>
            <p className="gi-body">{it.body}</p>
            <div className="gi-act"><button className="gmbtn sm" onClick={() => act(() => call('deleteContact', { id: it.id }))}>已處理（刪除）</button></div>
          </div>
        )))}
        {tab === 'inv' && (inv == null ? <p className="s2-desc">載入中…</p> : inv.length === 0 ? <p className="s2-desc">未有邀請記錄。</p> : inv.map((it) => (
          <div className="gi-item" key={it.id}>
            <div className="gi-hd"><b>邀請碼 {it.code}</b><span>{it.at ? new Date(it.at).toLocaleString('zh-HK') : ''}</span><span>{it.status === 'ok' ? '✅ 有效' : '⛔ 已取消'}</span></div>
            <p className="gi-body">邀請人 {String(it.inviter_uid).slice(0, 8)}… → 被邀請人 {String(it.invitee_uid).slice(0, 8)}…・毛孩 #{it.slot != null ? String(it.slot + 1).padStart(4, '0') : '–'}<br />獎勵：邀請人 {it.bg_inviter || '（已全數解鎖／活動期外）'}・被邀請人 {it.bg_invitee || '（活動期外）'}</p>
            {it.status === 'ok' && <div className="gi-act"><button className={'gmbtn sm' + (arm === 'inv' + it.id ? ' arm' : '')} onClick={() => (arm === 'inv' + it.id ? act(async () => { await call('cancelInvite', { id: it.id }); setArm(null); }) : setArm('inv' + it.id))}>{arm === 'inv' + it.id ? '⚠ 確定取消？' : '取消此邀請（獎勵作廢）'}</button></div>}
          </div>
        )))}
        {tab === 'wc' && (wc == null ? <p className="s2-desc">載入中…</p> : wc.length === 0 ? <p className="s2-desc">未有水彩訂單。</p> : wc.map((it) => (
          <div className="gi-item" key={it.id}>
            <div className="gi-hd"><b>{it.order_no}{it.gm_test ? '（測試）' : ''}</b><span>{it.at ? new Date(it.at).toLocaleString('zh-HK') : ''}</span><span>HK${it.amount}</span></div>
            <p className="gi-body">{it.size}×{it.size}cm・{it.style === 'head' ? '頭像' : '全身＋背景'}・額外毛孩 {it.extra} 隻<br />收件：{it.name}　{it.phone}　{it.email}<br />地址：{it.address}{it.note ? <><br />備註：{it.note}</> : null}</p>
            {(it.pets || []).map((p, i) => (<p className="gi-body" key={i}>🐾 {p.name || '毛孩 ' + (i + 1)}：{(p.photos || []).map((u, k) => (<a key={k} href={u} download={`${it.order_no}-${i + 1}-${k + 1}.jpg`} target="_blank" rel="noreferrer" style={{ marginRight: 8 }}>相{k + 1}⬇</a>))}</p>))}
            <div className="gi-act"><select value={it.status} onChange={(e) => act(() => call('setWc', { id: it.id, status: e.target.value }))}>{[['paid', '已付款'], ['painting', '繪畫中'], ['confirm', '待客人確認'], ['shipped', '已寄出'], ['done', '完成']].map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></div>
          </div>
        )))}
        {tab === 'fb' && (fb == null ? <p className="s2-desc">載入中…</p> : fb.length === 0 ? <p className="s2-desc">意見箱未有內容。</p> : fb.map((it) => (
          <div className="gi-item" key={it.id}>
            <div className="gi-hd"><b>意見</b>{it.email ? <a href={'mailto:' + it.email}>{it.email}</a> : <i>（冇留電郵）</i>}<span>{new Date(it.at).toLocaleString('zh-HK')}</span></div>
            <p className="gi-body">{it.body}</p>
            <div className="gi-act"><button className="gmbtn sm" onClick={() => act(() => call('deleteFeedback', { id: it.id }))}>已處理（刪除）</button></div>
          </div>
        )))}
      </div>
    </div>
  );
}