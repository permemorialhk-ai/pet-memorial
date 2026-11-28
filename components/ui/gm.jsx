'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

// GM 狀態：{ gm: 是否已登入, run(action, payload) → Promise<boolean> }
export const GmContext = createContext({ gm: false, run: async () => false });
export const useGm = () => useContext(GmContext);

/** 兩段式確認嘅 GM 刪除按鈕：第一下變成「確定永久刪除？」，4 秒內再按一次先真正刪除 */
export function GmBtn({ label = 'GM 刪除', action, payload, after, small = true, className = '' }) {
  const { gm, run } = useGm();
  const [arm, setArm] = useState(false), [busy, setBusy] = useState(false), t = useRef();
  useEffect(() => () => clearTimeout(t.current), []);
  if (!gm) return null;
  const click = async (e) => {
    e.stopPropagation();
    if (!arm) { setArm(true); clearTimeout(t.current); t.current = setTimeout(() => setArm(false), 4000); return; }
    setBusy(true); const ok = await run(action, payload); setBusy(false); setArm(false);
    if (ok && after) after();
  };
  return <button className={'gmbtn' + (small ? ' sm' : '') + (arm ? ' arm' : '') + ' ' + className} disabled={busy} onClick={click}>{busy ? '刪除中…' : arm ? '⚠ 確定永久刪除？' : '🛡 ' + label}</button>;
}

export function GmLoginModal({ onClose, onLogin }) {
  const [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  async function go(e) {
    e?.preventDefault(); setBusy(true); setErr('');
    const result = await onLogin(pw);
    setBusy(false);
    if (!result.ok) setErr(result.error || '登入失敗');
    else setPw('');
  }
  return (
    <div className="ov gm-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="card gm-card" onSubmit={go}>
        <button type="button" className="x" onClick={onClose} aria-label="關閉">×</button>
        <div className="lb-tag">🛡 GM CONSOLE</div>
        <h2>管理員登入</h2>
        <small>輸入管理員密碼以啟用管理功能。</small>
        <input type="password" autoFocus autoComplete="current-password" placeholder="GM 密碼" value={pw} onChange={(e) => setPw(e.target.value)} />
        {err && <div className="nt-msg">❌ {err}</div>}
        <button className="nb" style={{ width: '100%' }} disabled={busy || !pw}>{busy ? '驗證中…' : '登入 GM'}</button>
      </form>
    </div>
  );
}
