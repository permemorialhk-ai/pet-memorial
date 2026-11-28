'use client';
// R67：可選帳戶登入介面。全部溫和、可略過；冇設定 Supabase Auth 時完全唔顯示。
import { useEffect, useState } from 'react';
import { useAccount, signInOAuth, sendMagicLink, signOut, deleteAccount, canOffer, markOffered, dismissOffer } from '../../lib/accountClient';
import { track } from '../../lib/track';

const small = { fontSize: 12.5, opacity: 0.85, lineHeight: 1.6 };
const linkBtn = { background: 'none', border: 0, color: '#ffcf6a', padding: '2px 6px', font: 'inherit', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer' };   // 深色底用
const linkLight = { ...linkBtn, color: '#a8560a' };   // 淺色卡片用

/** 登入／綁定視窗：Google、Apple、電郵一次性連結 */
export function AuthModal({ onClose, say }) {
  const a = useAccount();
  const [email, setEmail] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [sent, setSent] = useState(false);
  useEffect(() => { if (a.user) { say?.('✅ 已登入帳戶'); onClose(); } }, [a.user]);   // eslint-disable-line
  async function oauth(p) { setBusy(true); setMsg(''); const r = await signInOAuth(p); if (r.error) setMsg(r.error); setBusy(false); }
  async function magic(e) { e.preventDefault(); setBusy(true); setMsg(''); const r = await sendMagicLink(email); setBusy(false); if (r.error) return setMsg(r.error); if (!r.instant) setSent(true); }
  return (
    <div className="ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card" role="dialog" aria-label="綁定帳戶" style={{ maxWidth: 'min(400px,calc(100vw - 24px))' }}>
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <h3 style={{ margin: '0 0 6px' }}>綁定帳戶 🐾</h3>
        <p style={small}>換手機或清除瀏覽器資料，都可以用帳戶管理返你嘅毛孩。唔綁定一樣可以照常使用所有功能。我哋只收集登入必需嘅電郵同名稱。</p>
        {sent ? <p style={{ ...small, color: '#1f7a3f' }}>✅ 已寄出登入連結到 {email}，請喺電郵撳連結完成綁定（可能喺垃圾郵件）。</p> : (<>
          <div style={{ display: 'grid', gap: 8, margin: '10px 0' }}>
            {!a.demo && a.providers.google && <button className="nb" disabled={busy} onClick={() => oauth('google')}>使用 Google 登入</button>}
            {!a.demo && a.providers.apple && <button className="nb" disabled={busy} onClick={() => oauth('apple')}> 使用 Apple 登入</button>}
          </div>
          {a.providers.email && <form onSubmit={magic} style={{ display: 'grid', gap: 8 }}>
            <input type="email" inputMode="email" autoComplete="email" placeholder="你的電郵（一次性連結，免密碼）" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} style={{ padding: 10, borderRadius: 10, border: '1px solid #8a6b40', background: '#00000033', color: 'inherit', fontSize: 16 }} />
            <button className="nb" disabled={busy || !email}>{busy ? '處理中…' : a.demo ? '登入（示範）' : '寄送登入連結'}</button>
          </form>}</>)}
        {msg && <p style={{ ...small, color: '#b3261e' }}>❌ {msg}</p>}
        <button style={{ ...linkLight, marginTop: 8, display: 'block', marginInline: 'auto' }} onClick={onClose}>遲啲先</button>
      </div>
    </div>
  );
}

/** 新增毛孩成功畫面：細字提議（每部裝置每 7 日最多一次） */
export function BindNote({ name, onBind }) {
  const a = useAccount(); const [show, setShow] = useState(null);
  useEffect(() => { if (!a.ready) return; if (show == null) { const ok = canOffer(); setShow(ok); if (ok) markOffered(); } }, [a.ready]);   // eslint-disable-line
  if (!show || a.user || !a.enabled) return null;
  return (<div style={{ marginTop: 10, padding: '8px 10px', borderRadius: 10, background: '#fff1d6', border: '1px solid #e8c98f', color: '#5a3a18', textAlign: 'center' }}>
    <div style={{ ...small, opacity: 1 }}>綁定帳戶，換手機都可以管理 {name} 🐾</div>
    <div style={{ marginTop: 4 }}><button style={linkLight} onClick={() => { track('bind_click', { meta: { kind: 'added' } }); setShow(false); onBind(); }}>綁定</button><button style={{ ...linkLight, opacity: 0.75, textDecoration: 'none' }} onClick={() => { dismissOffer(); setShow(false); }}>遲啲先</button></div>
  </div>);
}

/** 「我的」頂部提示 */
export function MyBanner({ onBind }) {
  const a = useAccount(); const [hide, setHide] = useState(false);
  if (!a.enabled || a.user || hide) return null;
  return (<div style={{ padding: '8px 12px', borderBottom: '1px solid #ffffff22', ...small }}>
    未綁定帳戶，換手機或清除瀏覽器資料可能會失去管理權
    <div><button style={linkBtn} onClick={() => { track('bind_click', { meta: { kind: 'mine' } }); onBind(); }}>綁定</button><button style={{ ...linkBtn, opacity: 0.6, textDecoration: 'none' }} onClick={() => setHide(true)}>收起</button></div>
  </div>);
}

/** 付款成功後：細字提議（唔擋任何操作，12 秒後自動消失） */
export function BindHint({ onBind, onDone }) {
  const a = useAccount(); const [show, setShow] = useState(() => canOffer());
  useEffect(() => { if (!show) { onDone?.(); return; } markOffered(); const t = setTimeout(() => { setShow(false); onDone?.(); }, 12000); return () => clearTimeout(t); }, []);   // eslint-disable-line
  if (!show || a.user || !a.enabled) return null;
  return (<div role="status" style={{ position: 'fixed', left: 12, right: 12, bottom: 'calc(96px + env(safe-area-inset-bottom))', zIndex: 60, maxWidth: 420, margin: '0 auto', padding: '8px 12px', borderRadius: 12, background: '#2a1a0cee', color: '#ffe6bd', border: '1px solid #ffffff22', textAlign: 'center', ...small }}>
    綁定帳戶，保障你已購買嘅項目，換手機都唔會失去。
    <div><button style={linkBtn} onClick={() => { track('bind_click', { meta: { kind: 'paid' } }); setShow(false); onBind(); }}>綁定</button><button style={{ ...linkBtn, opacity: 0.7, textDecoration: 'none' }} onClick={() => { dismissOffer(); setShow(false); onDone?.(); }}>遲啲先</button></div>
  </div>);
}

/** 設定選單入面：登入狀態、登出、刪除帳戶 */
export function AccountRows({ onBind, say }) {
  const a = useAccount(); const [arm, setArm] = useState(false), [busy, setBusy] = useState(false);
  if (!a.enabled) return null;
  if (!a.user) return <button className="gm-contact" onClick={() => { track('bind_click', { meta: { kind: 'gear' } }); onBind(); }}>👤 綁定帳戶（可選）</button>;
  return (<div className="gm-col" style={{ gap: 6 }}>
    <span>👤 已綁定帳戶</span><small style={{ opacity: 0.8, wordBreak: 'break-all' }}>{a.user.email}</small>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <button className="gm-contact" style={{ flex: 1 }} onClick={async () => { await signOut(); say?.('已登出（毛孩管理權仍保留喺呢部裝置）'); }}>登出</button>
      <button className="gm-contact" style={{ flex: 1, color: arm ? '#ff9a8a' : undefined }} disabled={busy} onClick={async () => {
        if (!arm) { setArm(true); setTimeout(() => setArm(false), 5000); return; }
        setBusy(true); const r = await deleteAccount(); setBusy(false); setArm(false);
        say?.(r.ok ? '帳戶已刪除，你嘅毛孩保留（變返未綁定）' : r.error);
      }}>{busy ? '處理中…' : arm ? '確定刪除？再按一次' : '刪除帳戶'}</button>
    </div>
    <small style={{ opacity: 0.7, lineHeight: 1.5 }}>刪除帳戶唔會刪毛孩；毛孩會變返未綁定，由 GM 處理。</small>
  </div>);
}
