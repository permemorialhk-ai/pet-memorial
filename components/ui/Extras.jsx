'use client';
// 主人升級嘅內容：靈位音樂盒（5 首錄音檔）、回憶相簿（最多 50 張）、生平故事頁
import { useEffect, useRef, useState } from 'react';
import { TRACKS } from '../../lib/gifts';
import { playTrack, stopTrack, setMusicVolume, subscribeMusic, musicState, trackNo } from '../../lib/musicbox';

// 靈位音樂盒：播放預先渲染好嘅錄音檔（見 lib/musicbox.js），冇即時合成
export function MusicBtn({ track }) {
  const [st, setSt] = useState({ id: null, playing: false, loading: false, vol: 0.6 });
  useEffect(() => subscribeMusic(setSt), []);
  // 打開靈位放大頁 = 自動播放該靈位已購買嘅歌；離開（元件卸載）即停止，大廳音樂自動淡入
  useEffect(() => { playTrack(track); return () => stopTrack(0.4); }, [track]);   // eslint-disable-line
  const mine = st.id === track, on = mine && (st.playing || st.loading);
  const n = TRACKS[trackNo(track) - 1];
  return (
    <span className="mb" role="group" aria-label="靈位音樂盒">
      <button className="pp-back mb-b" onClick={() => (on ? stopTrack(0.4) : playTrack(track))} aria-label={on ? '停止音樂' : '播放音樂'}>{on ? '⏹ 停止' : '▶ 播放'}</button>
      <span className="mb-n">🎵 {n}</span>
      <input className="mb-v" type="range" min="0" max="1" step="0.05" value={st.vol} onChange={(e) => setMusicVolume(parseFloat(e.target.value))} aria-label="音量" />
    </span>
  );
}

// 購買前試聽（10 秒）
export function Audition({ id }) {
  const [st, setSt] = useState({ id: null, playing: false, preview: false, loading: false });
  useEffect(() => subscribeMusic(setSt), []);
  useEffect(() => () => { if (musicState().preview) stopTrack(0.2); }, []);
  const on = st.id === id && st.preview && (st.playing || st.loading);
  return <button type="button" className="mb-aud" onClick={(e) => { e.preventDefault(); on ? stopTrack(0.2) : playTrack(id, { preview: true }); }} aria-label={on ? '停止試聽' : '試聽 10 秒'}>{on ? '⏹ 停止' : '▶ 試聽 10 秒'}</button>;
}

const shrink = (file) => new Promise((res, rej) => {
  const im = new Image(), u = URL.createObjectURL(file);
  im.onload = () => { const k = Math.min(1, 800 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.78)); };
  im.onerror = () => rej(new Error('讀取相片失敗')); im.src = u;
});
const pmKey = (slot) => { try { return localStorage.getItem('pm_key_' + slot) || undefined; } catch { return undefined; } };
export function AlbumModal({ slot, name, owner, onClose, say }) {
  const [d, setD] = useState(null), [big, setBig] = useState(null), [busy, setBusy] = useState(false);
  const load = () => fetch('/api/extras?slot=' + slot, { cache: 'no-store' }).then((r) => r.json()).then(setD).catch(() => {});
  useEffect(() => { load(); }, [slot]);   // eslint-disable-line
  const post = async (body) => { setBusy(true); try { const r = await fetch('/api/extras', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: pmKey(slot), slot, kind: 'album', ...body }) }); const j = await r.json(); if (!r.ok) say?.(j.detail || '失敗'); else setD((x) => ({ ...x, album: j.album })); } catch { say?.('網絡錯誤'); } setBusy(false); };
  const add = async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { await post({ add: await shrink(f) }); } catch (er) { say?.(er.message); } };
  const list = d?.album || [];
  return (
    <div className="ov" style={{ zIndex: 60 }} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card" style={{ maxWidth: 560, width: '94%', maxHeight: '86vh', overflow: 'auto' }}>
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <h2>📷 {name} 嘅回憶相簿</h2>
        <small>{list.length}/50 張</small>
        {owner && <label className="nb" style={{ display: 'inline-block', margin: '8px 0', cursor: 'pointer' }}>{busy ? '上載中…' : '＋ 新增相片'}<input type="file" accept="image/*" hidden disabled={busy || list.length >= 50} onChange={add} /></label>}
        {d && list.length === 0 && <p className="s2-desc">相簿暫時冇相片。</p>}
        <div className="alb">{list.map((u, i) => (<button key={i} className="alb-i" onClick={() => setBig(i)}><img src={u} alt="" /></button>))}</div>
        {big != null && list[big] && (<div className="alb-big" onClick={() => setBig(null)}><img src={list[big]} alt="" />{owner && <button className="nb" onClick={(e) => { e.stopPropagation(); post({ remove: big }); setBig(null); }}>刪除呢張</button>}</div>)}
      </div>
    </div>
  );
}
export function StoryModal({ slot, name, owner, onClose, say }) {
  const [d, setD] = useState(null), [edit, setEdit] = useState(false), [text, setText] = useState(''), [tl, setTl] = useState([]), [busy, setBusy] = useState(false);
  useEffect(() => { fetch('/api/extras?slot=' + slot, { cache: 'no-store' }).then((r) => r.json()).then((j) => { setD(j); setText(j.story?.text || ''); setTl(j.story?.timeline || []); }).catch(() => {}); }, [slot]);
  const save = async () => { setBusy(true); try { const r = await fetch('/api/extras', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: pmKey(slot), slot, kind: 'story', text, timeline: tl }) }); const j = await r.json(); if (!r.ok) say?.(j.detail || '失敗'); else { setD((x) => ({ ...x, story: j.story })); setEdit(false); say?.('已儲存'); } } catch { say?.('網絡錯誤'); } setBusy(false); };
  const st = d?.story || {};
  return (
    <div className="ov" style={{ zIndex: 60 }} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card" style={{ maxWidth: 600, width: '94%', maxHeight: '86vh', overflow: 'auto' }}>
        <button className="x" onClick={onClose} aria-label="關閉">×</button>
        <h2>📜 {name} 嘅生平故事</h2>
        {!edit ? (<>
          {st.text ? <p className="story-t">{st.text}</p> : <p className="s2-desc">暫時未有故事。</p>}
          {(st.timeline || []).length > 0 && <ol className="story-tl">{st.timeline.map((x, i) => <li key={i}><b>{x.y}</b><span>{x.t}</span></li>)}</ol>}
          {owner && <button className="nb" onClick={() => setEdit(true)}>✏️ 編輯</button>}
        </>) : (<>
          <textarea rows={8} maxLength={5000} style={{ width: '100%' }} placeholder="寫下牠嘅故事…（最多 5000 字）" value={text} onChange={(e) => setText(e.target.value)} />
          <h4>時間線</h4>
          {tl.map((x, i) => (<div key={i} className="tl-row"><input placeholder="例如 2019年3月" maxLength={20} value={x.y} onChange={(e) => setTl(tl.map((o, j) => (j === i ? { ...o, y: e.target.value } : o)))} /><input placeholder="發生咗咩事" maxLength={200} value={x.t} onChange={(e) => setTl(tl.map((o, j) => (j === i ? { ...o, t: e.target.value } : o)))} /><button onClick={() => setTl(tl.filter((_, j) => j !== i))}>×</button></div>))}
          {tl.length < 30 && <button className="pp-back" onClick={() => setTl([...tl, { y: '', t: '' }])}>＋ 加一項</button>}
          <div><button className="nb" disabled={busy} onClick={save}>儲存</button> <button className="pp-back" onClick={() => setEdit(false)}>取消</button></div>
        </>)}
      </div>
    </div>
  );
}
