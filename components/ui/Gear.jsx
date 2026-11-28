'use client';
import { AccountRows } from './Account';
// 右上角齒輪選單：集中顯示／隱藏其他人、音樂盒、靈敏度、時間；以及點擊其他玩家嘅互動小窗。
export function GearMenu({ onClose, showOthers, onOthers, sound, onSound, sensIdx, onSens, levels, nick, onNick, timeMode, onTime, timeModes, canTime, zoneName, clock, wx, demo, gm, onGmOut, onContact, onGmInbox, onBind, say }) {
  const sw = (on, fn, label) => (<button className={'sw' + (on ? ' on' : '')} onClick={fn} role="switch" aria-checked={on} aria-label={label}><i /></button>);
  return (
    <>
      <div className="gear-scrim" onPointerDown={onClose} />
      <div className="gear-menu" role="dialog" aria-label="設定">
        <div className="gm-hd"><b>{zoneName}</b></div>
        <div className="gm-row2"><span>👥 顯示其他人</span>{sw(showOthers, onOthers, '顯示其他人')}</div>
        <div className="gm-row2"><span>🎼 音樂盒</span>{sw(sound, onSound, '音樂盒')}</div>
        <div className="gm-col"><span>👆 視角靈敏度</span>
          <div className="seg">{levels.map((l, i) => (<button key={l[0]} className={sensIdx === i ? 'on' : ''} onClick={() => onSens(i)}>{['低', '中', '高'][i] || l[0]}</button>))}</div></div>
        {canTime && <div className="gm-col"><span>🕒 館內時間</span>
          <div className="seg">{timeModes.map(([id, lb]) => (<button key={id} className={timeMode === id ? 'on' : ''} onClick={() => onTime(id)}>{lb}</button>))}</div></div>}
        <div className="gm-col"><span>🏷 我的暱稱</span><input type="text" value={nick} maxLength={10} onChange={(e) => onNick(e.target.value)} placeholder="其他訪客睇到嘅名字" /></div>
        <AccountRows onBind={onBind} say={say} />
        <button className="gm-contact" onClick={onContact}>✉️ 聯絡我們</button>
        <div className="gm-legal"><a href="/legal" target="_blank" rel="noopener">服務條款及私隱政策</a></div>
        {(demo || gm) && <div className="gm-foot">{demo && <em>🧪 示範模式</em>}{gm && <button onClick={onGmInbox}>🛡 檢舉／訊息</button>}{gm && <button onClick={onGmOut}>🛡 登出 GM</button>}</div>}
      </div>
    </>
  );
}

export function PlayerMenu({ player, onClose, onHug }) {
  return (
    <div className="ov pm-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card pmenu">
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <div className="pm-av">🧑</div>
        <h3>{player.name}</h3><small>同行嘅訪客</small>
        <button className="nb pm-hug" onClick={onHug}>送上擁抱 🤗</button>
      </div>
    </div>
  );
}
