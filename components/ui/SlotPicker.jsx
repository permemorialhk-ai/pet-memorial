'use client';
// R55：自選靈位平面圖。揀位只係暫時預留，真正寫入由伺服器（unique(slot)）決定。
import { useEffect, useState } from 'react';
import { OPEN_FLOORS, FLOORS, FLOOR_INFO, SLOTS_PER_FLOOR, CAB_SIZE, floorOf, slotLabel } from '../../lib/gifts';

export default function SlotPicker({ value, startFloor, mine = [], rev = 0, onPick }) {
  const [floor, setFloor] = useState(value != null ? floorOf(value) : startFloor ?? 0), [pets, setPets] = useState(null), [err, setErr] = useState(false);
  const open = Math.min(OPEN_FLOORS, FLOORS);
  useEffect(() => {
    let x = false; setPets(null); setErr(false);
    fetch('/api/slots?floor=' + floor, { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (x) return; if (j.error) setErr(true); else setPets(j.pets || []); }).catch(() => !x && setErr(true));
    return () => { x = true; };
  }, [floor, rev]);
  const taken = new Map((pets || []).map((p) => [p.slot, p]));
  const mineHere = mine.filter((s) => floorOf(s) === floor);
  const cabs = Array.from({ length: SLOTS_PER_FLOOR / CAB_SIZE }, (_, c) => c);
  return (
    <div className="sp">
      <div className="sp-tabs">{Array.from({ length: open }, (_, f) => (<button key={f} className={f === floor ? 'on' : ''} onClick={() => setFloor(f)}>{f + 1}F{mine.some((s) => floorOf(s) === f) ? ' ⭐' : ''}</button>))}</div>
      <p className="sp-fl">{FLOOR_INFO[floor].n}・{FLOOR_INFO[floor].name}{mineHere.length ? `　⭐ 你嘅毛孩喺 ${mineHere.map((s) => '#' + slotLabel(s)).join('、')}` : ''}</p>
      {err ? <p className="sp-fl">暫時未能載入平面圖，請稍後再試</p> : pets == null ? <p className="sp-fl">載入中…</p> : (
        <div className="sp-map">{cabs.map((c) => (
          <div className="sp-cab" key={c}><b>靈位櫃 {'ABCDEF'[c]}</b>
            <div className="sp-cells">{Array.from({ length: CAB_SIZE }, (_, k) => {
              const s = floor * SLOTS_PER_FLOOR + c * CAB_SIZE + k, t = taken.get(s), my = mine.includes(s);
              return t
                ? (<span key={s} className={'sp-c full' + (my ? ' my' : '')} title={`#${slotLabel(s)} ${t.name || ''}`} style={t.photo_url ? { backgroundImage: `url(${t.photo_url})` } : undefined}>{t.photo_url ? '' : '🐾'}{my && <i>⭐</i>}</span>)
                : (<button key={s} className={'sp-c free' + (value === s ? ' sel' : '')} onClick={() => onPick(s)} aria-label={`#${slotLabel(s)} 空位`}>{k + 1}</button>);
            })}</div>
          </div>))}</div>)}
      <p className="sp-lg"><span className="sp-c free" style={{ display: 'inline-flex' }}>1</span> 空位（可撳）　<span className="sp-c full" style={{ display: 'inline-flex' }}>🐾</span> 已有毛孩</p>
    </div>);
}
