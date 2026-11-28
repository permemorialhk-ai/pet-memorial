'use client';
// 邀請送背景：取自己嘅邀請資料、補填邀請碼（第四十輪：分享一律自動帶邀請碼，唔再有獨立邀請彈窗）
import { useCallback, useEffect, useState } from 'react';
import { clearInvCode, uidLocal } from '../../lib/invite';

/** 自己嘅邀請資料：{ code, active, hasInvite, unlocked[] }；enabled=false 就唔請求 */
export function useMyInvite(enabled = true, dep = 0) {
  const [info, setInfo] = useState(null);
  const reload = useCallback(() => { fetch('/api/invite?uid=' + encodeURIComponent(uidLocal()), { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (!j.error) setInfo(j); }).catch(() => {}); }, []);
  useEffect(() => { if (enabled) reload(); }, [enabled, dep, reload]);
  return [info, reload];
}

/** 補填邀請碼：輸入框＋確定。slot／key＝自己毛孩同主人密鑰；late＝補填（新增毛孩後 7 日內） */
export function RedeemBox({ slot, ownerKey, late = false, onDone, say, compact = false }) {
  const [v, setV] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  const go = async () => {
    const code = v.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length < 6 || busy) return setMsg('請輸入 6 位邀請碼');
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/invite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'redeem', code, uid: uidLocal(), slot, key: ownerKey, late }) }).then((x) => x.json());
      if (r.ok) { clearInvCode(); say?.(r.rewarded ? '🕯 你哋各得一個限定背景，去「佈置」揀用' : '已記錄邀請'); onDone?.(r); }
      else setMsg({ nocode: '邀請碼唔正確', self: '唔可以填自己嘅邀請碼', used: '你已經填過邀請碼', late: '已超過可補填嘅時間', forbidden: '請喺新增毛孩嗰部裝置填寫' }[r.reason || r.error] || '未能使用呢個邀請碼');
    } catch { setMsg('暫時未能連線，請稍後再試'); } finally { setBusy(false); }
  };
  return (
    <div className={'inv-redeem' + (compact ? ' c' : '')}>
      <small>朋友介紹你嚟？輸入佢嘅邀請碼，你哋各得一個限定背景</small>
      <div className="inv-in"><input value={v} maxLength={10} placeholder="邀請碼" autoCapitalize="characters" autoComplete="off" onChange={(e) => setV(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && go()} /><button disabled={busy} onClick={go}>{busy ? '…' : '確定'}</button></div>
      {msg && <em>{msg}</em>}
    </div>
  );
}

/** 「我的」清單入面：我的邀請碼＋複製；符合條件（未有邀請記錄、新增第一隻毛孩後 7 日內）先有「填寫邀請碼」 */
export function MyInviteRows({ open, slot, redeemOpen, setRedeemOpen, say }) {
  const [info, reload] = useMyInvite(open, redeemOpen ? 1 : 0), [copied, setCopied] = useState(false);
  const first = (() => { try { let t = parseInt(localStorage.getItem('pm_first_at'), 10); if (!t) { t = Date.now(); localStorage.setItem('pm_first_at', String(t)); } return t; } catch { return Date.now(); } })();
  const canRedeem = !!info && !info.hasInvite && Date.now() - first <= 7 * 864e5;
  const key = (() => { try { return localStorage.getItem('pm_key_' + slot) || undefined; } catch { return undefined; } })();
  const copy = async () => { try { await navigator.clipboard.writeText(info.code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { say?.('請手動複製：' + info.code); } };
  return (<>
    {info?.code && <div className="my-code" role="menuitem"><span>我的邀請碼：<b>{info.code}</b></span><button onClick={copy}>{copied ? '已複製 ✓' : '複製'}</button></div>}
    {canRedeem && (<>
      <button role="menuitem" className="my-row" onClick={() => setRedeemOpen(!redeemOpen)}><span className="my-tx">✍️ 填寫邀請碼</span></button>
      {redeemOpen && <div style={{ padding: '0 12px 10px' }}><RedeemBox compact late slot={slot} ownerKey={key} say={say} onDone={() => { setRedeemOpen(false); reload(); }} /></div>}
    </>)}
  </>);
}
