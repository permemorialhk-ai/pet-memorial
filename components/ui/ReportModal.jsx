'use client';
import { useState } from 'react';
// 通用檢舉視窗（回憶分享／回憶留言／安慰的話）：粗口／騷擾、廣告、與毛孩無關、其他（可補充）
export default function ReportModal({ type, id, onClose }) {
  const [reason, setReason] = useState(''), [text, setText] = useState(''), [st, setSt] = useState('');
  const uid = () => { try { let u = localStorage.getItem('pm_uid'); if (!u) { u = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('pm_uid', u); } return u; } catch { return 'anon' + Math.random().toString(36).slice(2); } };
  async function send() {
    if (!reason) return; setSt('busy');
    try { const r = await fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, noteId: id, reason, detail: text, uid: uid() }) }); if (!r.ok) throw 0; setSt('done'); } catch { setSt('err'); }
  }
  return (
    <div className="ov rep-ov" style={{ zIndex: 10001 }} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card rep-card">
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <h3>檢舉</h3>
        {st === 'done' ? (<><p className="rep-done">已收到，我們會盡快處理</p><button className="nb" style={{ width: '100%' }} onClick={onClose}>好</button></>) : (<>
          <div className="rep-opts">{['粗口／騷擾', '廣告', '與毛孩無關', '其他'].map((x) => (<label key={x} className={reason === x ? 'on' : ''}><input type="radio" name="rr2" checked={reason === x} onChange={() => setReason(x)} />{x}</label>))}</div>
          <textarea rows={3} maxLength={200} placeholder={reason === '其他' ? '請補充原因…' : '補充說明（可不填）'} value={text} onChange={(e) => setText(e.target.value)} />
          {st === 'err' && <p className="rep-err">送出失敗，請稍後再試</p>}
          <button className="nb" style={{ width: '100%' }} disabled={!reason || st === 'busy'} onClick={send}>{st === 'busy' ? '送出中…' : '送出檢舉'}</button>
        </>)}
      </div>
    </div>
  );
}
