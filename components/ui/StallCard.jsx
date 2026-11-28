'use client';
// R50：市集攤檔介紹卡（只展示，無落單、無價錢；「即將開放」）
const ART = {
  watercolor: (<><rect width="160" height="110" fill="#fff7ea" /><rect x="10" y="10" width="140" height="90" rx="6" fill="#d6efe0" /><path d="M80 98 Q74 76 80 56" stroke="#6aa57b" strokeWidth="4" fill="none" /><ellipse cx="66" cy="84" rx="13" ry="6" fill="#8fc7a0" transform="rotate(-30 66 84)" /><ellipse cx="94" cy="80" rx="13" ry="6" fill="#8fc7a0" transform="rotate(30 94 80)" />{[0, 1, 2, 3, 4, 5].map((i) => { const a = i / 6 * Math.PI * 2; return <ellipse key={i} cx={80 + Math.cos(a) * 17} cy={44 + Math.sin(a) * 17} rx="13" ry="9" fill={i % 2 ? '#f7a8c4' : '#f48fb1'} transform={`rotate(${a * 57.3} ${80 + Math.cos(a) * 17} ${44 + Math.sin(a) * 17})`} />; })}<circle cx="80" cy="44" r="9" fill="#ffd86b" /></>),
  felt: (<><rect width="160" height="110" fill="#e3f5ea" /><ellipse cx="80" cy="98" rx="50" ry="9" fill="#cdebd9" /><ellipse cx="80" cy="74" rx="30" ry="26" fill="#f3a04a" /><circle cx="80" cy="42" r="23" fill="#f3a04a" /><path d="M60 30 L58 10 L74 24Z M100 30 L102 10 L86 24Z" fill="#f3a04a" /><ellipse cx="80" cy="50" rx="11" ry="7" fill="#fff1de" /><circle cx="71" cy="40" r="3" fill="#2d2420" /><circle cx="89" cy="40" r="3" fill="#2d2420" /><circle cx="80" cy="47" r="2.5" fill="#f2a1a8" /><ellipse cx="80" cy="80" rx="14" ry="16" fill="#fff1de" /></>),
  figure: (<><rect width="160" height="110" fill="#fdf6d8" /><ellipse cx="80" cy="96" rx="40" ry="10" fill="#f3e9d6" /><ellipse cx="80" cy="90" rx="34" ry="7" fill="#fff6e6" /><ellipse cx="80" cy="68" rx="20" ry="22" fill="#d9a86c" /><circle cx="86" cy="40" r="17" fill="#d9a86c" /><ellipse cx="70" cy="42" rx="6" ry="13" fill="#a9743d" /><ellipse cx="102" cy="42" rx="6" ry="13" fill="#a9743d" /><ellipse cx="90" cy="48" rx="8" ry="6" fill="#f3e9d6" /><circle cx="91" cy="45" r="2.5" fill="#2d2420" /><circle cx="82" cy="36" r="2.4" fill="#2d2420" /><circle cx="94" cy="36" r="2.4" fill="#2d2420" /></>),
  album: (<><rect width="160" height="110" fill="#e4f1fc" /><rect x="14" y="16" width="132" height="82" rx="6" fill="#8a5a30" /><rect x="20" y="22" width="60" height="70" fill="#fffaf0" /><rect x="80" y="22" width="60" height="70" fill="#fffaf0" /><rect x="28" y="32" width="44" height="44" fill="#cfe6f6" /><rect x="88" y="32" width="44" height="44" fill="#f6d9b8" /><ellipse cx="50" cy="62" rx="12" ry="9" fill="#b07a4a" /><circle cx="50" cy="52" r="8" fill="#b07a4a" /><ellipse cx="110" cy="62" rx="12" ry="9" fill="#c98a4b" /><circle cx="110" cy="52" r="8" fill="#c98a4b" /><rect x="78" y="22" width="4" height="70" fill="#e68aa8" /></>),
};
export default function StallCard({ stall, onClose, onOpen }) {
  if (!stall) return null;
  return (
    <div className="stc" role="dialog" aria-label={stall.title} style={{ '--sc': stall.color }}>
      <svg className="stc-img" viewBox="0 0 160 110" aria-hidden="true">{ART[stall.id]}</svg>
      <div className="stc-tx"><b>{stall.title}</b><small>{stall.line}</small>{stall.id === 'watercolor' && onOpen ? <button className="stc-soon" style={{ border: 0, cursor: 'pointer' }} onClick={onOpen}>查看・落單 ›</button> : <span className="stc-soon">即將開放</span>}</div>
      <button className="stc-x" onClick={onClose} aria-label="關閉">×</button>
    </div>);
}
