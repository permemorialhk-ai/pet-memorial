import LegalNote from './LegalNote';

// 把簡單 markdown（## 標題、- 列點、段落）轉成排版
export function LegalText({ text }) {
  const out = []; let list = [];
  const flush = () => { if (list.length) { out.push(<ul key={'u' + out.length}>{list.map((x, i) => <li key={i}>{x}</li>)}</ul>); list = []; } };
  String(text).split('\n').forEach((ln) => {
    const t = ln.trim();
    if (!t) { flush(); return; }
    if (t.startsWith('## ')) { flush(); out.push(<h2 key={'h' + out.length}>{t.slice(3)}</h2>); }
    else if (t.startsWith('### ')) { flush(); out.push(<h3 key={'h3' + out.length}>{t.slice(4)}</h3>); }
    else if (t.startsWith('- ')) list.push(t.slice(2));
    else { flush(); out.push(<p key={'p' + out.length}>{t}</p>); }
  });
  flush();
  return out;
}

// 私隱政策／服務條款共用版面。內容由 children 提供（目前係待補內容嘅預留位）。
export default function LegalPage({ title, updated, children }) {
  return (
    <main className="lg">
      <style>{`
        .lg{min-height:100dvh;background:#150d07;color:#f1e3c8;font-family:"Noto Sans TC","PingFang HK","Microsoft JhengHei",system-ui,sans-serif;padding:32px 16px 48px;line-height:1.8}
        .lg-in{max-width:760px;margin:0 auto}
        .lg a{color:#ffc87a}
        .lg h1{font-size:28px;margin:12px 0 4px;color:#ffe6bd}
        .lg .lg-up{opacity:.6;font-size:13px;margin:0 0 24px}
        .lg .lg-body{background:#1f140b;border:1px solid #c8a05a44;border-radius:16px;padding:20px 22px;font-size:15px}
        .lg .lg-top{position:sticky;top:0;z-index:5;margin:-32px -16px 20px;padding:12px 16px;background:rgba(21,13,7,.92);backdrop-filter:blur(6px);border-bottom:1px solid #c8a05a33}
        .lg .lg-back{display:inline-block;padding:6px 14px;border:1px solid #c8a05a77;border-radius:999px;text-decoration:none;font-size:14px}
        .lg .lg-body h2{font-size:18px;margin:26px 0 6px;color:#ffd9a0;padding-left:10px;border-left:3px solid #c8a05a}
        .lg .lg-body h2:first-child{margin-top:0}
        .lg .lg-body h3{font-size:16px;margin:22px 0 4px;color:#ffd9a0}
        .lg .lg-body section{scroll-margin-top:70px}
        .lg .lg-body section+section{margin-top:40px;padding-top:24px;border-top:1px solid #c8a05a33}
        .lg .lg-body section>h2{font-size:21px;border-left:0;padding-left:0;margin:0 0 6px;color:#ffe6bd}
        .lg .lg-anchors{display:flex;gap:10px;margin:0 0 18px;flex-wrap:wrap}
        .lg .lg-anchors a{padding:8px 18px;border:1px solid #c8a05a99;border-radius:999px;text-decoration:none;font-size:15px;font-weight:600;background:#c8a05a1a}
        html{scroll-behavior:smooth}
        .lg .lg-body p{margin:8px 0}
        .lg .lg-body ul{margin:6px 0 10px;padding-left:22px}
        .lg .lg-body li{margin:3px 0}
        .lg .legal-note{font-size:12px;opacity:.6;margin-top:28px;line-height:1.7}
      `}</style>
      <div className="lg-in">
        <div className="lg-top"><a className="lg-back" href="/hall">← 返回紀念島</a></div>
        <h1>{title}</h1>
        {updated && <p className="lg-up">最後更新：{updated}</p>}
        <div className="lg-body">{children}</div>
        <LegalNote />
      </div>
    </main>
  );
}
