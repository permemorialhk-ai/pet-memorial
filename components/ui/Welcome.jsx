'use client';
// 進場：① 輸入稱呼（未有紀錄才問）→ ② 新手引導（localStorage 記住，只彈一次）
import { useState } from 'react';

export function NameModal({ initial = '', onDone }) {
  const [v, setV] = useState(initial);
  const ok = v.trim().length > 0;
  const go = () => ok && onDone(v.trim().slice(0, 10));
  return (
    <div className="ov wl-ov">
      <div className="card wl-card">
        <div className="wl-ic">🐾</div>
        <h2>歡迎來到毛孩紀念島</h2>
        <p>在這裡，每一位毛孩都被溫柔記住。<br />請問，大家可以怎樣稱呼你？</p>
        <input autoFocus type="text" maxLength={10} value={v} placeholder="你的稱呼 / 暱稱" onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} />
        <small>其他訪客會在你頭頂看到這個名字（最多 10 字）</small>
        <button className="nb wl-go" disabled={!ok} onClick={go}>進入紀念島</button>
      </div>
    </div>
  );
}

const TIPS = [
  ['👆', '點地板移動', '點擊地面，小人會自動行過去；手機可用左下角搖桿。'],
  ['🖼️', '點牆上展示櫃', '長廊兩側玻璃櫃每格住住一位毛孩，點一下飛近觀看。'],
  ['🕯️', '點照片、點蠟燭', '點相片放大、點開檢視卡，為牠獻花、點蠟燭、寫日記。'],
  ['🤍', '點其他訪客', '點頭頂名字，可以送上一個安靜的擁抱。'],
  ['⚙', '右上角設定', '音樂盒、靈敏度、顯示／隱藏其他人都喺嗰度。'],
];
export function GuideModal({ name, onStart }) {
  return (
    <div className="ov wl-ov">
      <div className="card wl-card guide">
        <div className="wl-ic">✨</div>
        <h2>{name}，歡迎你</h2>
        <p>簡單幾步，就可以開始探索。</p>
        <ul className="wl-tips">{TIPS.map(([ic, t, d]) => (<li key={t}><span>{ic}</span><div><b>{t}</b><small>{d}</small></div></li>))}</ul>
        <button className="nb wl-go" onClick={onStart}>開始</button>
      </div>
    </div>
  );
}
