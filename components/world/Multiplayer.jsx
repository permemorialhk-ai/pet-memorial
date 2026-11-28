'use client';
// 真·多人：同房間（按樓層）嘅其他真實訪客以標準用家模型出現並即時移動；點擊對方可互動（送擁抱）。
import * as THREE from 'three';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import PlayerModel, { animateWalk } from './PlayerModel';
import { crowd } from '../../lib/crowd';
import { joinRoom } from '../../lib/realtime';
import { lookFor } from '../../lib/appearance';

const SEND_MS = 200, BEAT_MS = 2500, STALE_MS = 9000;

function Remote({ p, onPick, visible, me }) {
  const parts = useRef(), look = useMemo(() => lookFor(p.id), [p.id]);
  useFrame(({ clock }, rawDt) => {
    const m = parts.current; if (!m) return; const dt = Math.min(rawDt, 0.1), g = m.root;
    // 內插＋輕微外推，令 5Hz 更新睇落順滑
    const age = Math.min(0.4, (performance.now() - p.at) / 1000), tx = p.x + p.vx * age, tz = p.z + p.vz * age;
    const k = 1 - Math.exp(-dt * 9);
    if (!p.init) { p.init = true; p.px = tx; p.pz = tz; g.rotation.y = p.r; }
    const ox = p.px, oz = p.pz; p.px += (tx - p.px) * k; p.pz += (tz - p.pz) * k;
    const spd = Math.hypot(p.px - ox, p.pz - oz) / Math.max(dt, 1e-3);
    g.position.set(p.px, p.y || 0, p.pz);
    g.rotation.y += Math.atan2(Math.sin(p.r - g.rotation.y), Math.cos(p.r - g.rotation.y)) * Math.min(1, dt * 10);
    animateWalk(m, clock.elapsedTime, Math.min(spd, 4), p.ph);
    if (visible) crowd.chars.set('peer' + p.id, { kind: 'peer', id: p.id, name: p.name, x: p.px, z: p.pz }); else crowd.chars.delete('peer' + p.id);
  });
  useEffect(() => () => { crowd.chars.delete('peer' + p.id); }, [p.id]);
  return (
    <group visible={visible} onClick={(e) => { e.stopPropagation(); const a = me?.current; if (a && Math.hypot((p.px ?? p.x) - a.x, (p.pz ?? p.z) - a.z) > 9) return; onPick(p); }}>
      <PlayerModel parts={parts} position={[p.x, 0, p.z]} look={look} />
      {visible && <RemoteTag p={p} onPick={onPick} me={me} />}
    </group>
  );
}
// 名牌跟住模型（直接讀 parts 位置）：用獨立 group 同步
function RemoteTag({ p, onPick, me: meRef }) {
  const g = useRef(), el = useRef();
  useFrame(() => {
    if (g.current) g.current.position.set(p.px ?? p.x, (p.y || 0) + 1.95, p.pz ?? p.z);
    const me = meRef?.current; if (el.current && me) { const want = Math.hypot((p.px ?? p.x) - me.x, (p.pz ?? p.z) - me.z) <= 9 ? 'contents' : 'none'; if (el.current.style.display !== want) el.current.style.display = want; }   // 行到附近先顯示名牌
  });
  return (
    <group ref={g}>
      <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'auto' }}>
        <div ref={el} style={{ display: 'none' }}><button className="ptag" onClick={() => onPick(p)} aria-label={'與 ' + p.name + ' 互動'}>{p.name}</button></div>
      </Html>
    </group>
  );
}

export default function Multiplayer({ room, selfId, name, avatarRef, api, show = true, onPick, onToast }) {
  const peers = useRef(new Map());
  const [ids, setIds] = useState([]);
  const net = useRef(null), last = useRef({ t: 0, beat: 0, x: 1e9, z: 1e9, r: 0 });
  const nameRef = useRef(name); nameRef.current = name;
  const sync = () => setIds([...peers.current.keys()]);
  const posOf = (id) => (id === selfId ? { x: avatarRef.current.x, y: avatarRef.current.y, z: avatarRef.current.z } : peers.current.get(id) && { x: peers.current.get(id).px ?? peers.current.get(id).x, y: 0, z: peers.current.get(id).pz ?? peers.current.get(id).z });

  useEffect(() => {
    peers.current.clear(); sync();
    const n = joinRoom(room, selfId, (t, d, from) => {
      if (t === 'pos' || t === 'hi') {
        let p = peers.current.get(from);
        if (!p) { p = { id: from, ph: Math.random() * 6, vx: 0, vz: 0 }; peers.current.set(from, p); sync(); n.send('pos', snapshot()); }   // 新朋友出現 → 回報自己位置
        const now = performance.now();
        if (p.at && d.x !== undefined) { const dt = (now - p.at) / 1000; if (dt > 0.05 && dt < 1) { p.vx = (d.x - p.x) / dt * 0.6; p.vz = (d.z - p.z) / dt * 0.6; } }
        Object.assign(p, { x: d.x, z: d.z, y: d.y || 0, r: d.r, name: d.name || '訪客', at: now });
        if (Math.hypot(p.vx, p.vz) > 6) { p.vx = p.vz = 0; }
      } else if (t === 'bye') { if (peers.current.delete(from)) sync(); }
      else if (t === 'hug') {
        crowd.say(d.to === selfId ? 'self' : 'peer' + d.to, `🤗 ${d.fromName || '訪客'} 送你一個擁抱`);
      }
    });
    net.current = n;
    const snapshot = () => ({ x: avatarRef.current.x, z: avatarRef.current.z, y: avatarRef.current.y || 0, r: avatarRef.current.r || 0, name: nameRef.current });
    n.send('hi', snapshot());
    const onBye = () => n.send('bye', {});
    addEventListener('pagehide', onBye);
    return () => { removeEventListener('pagehide', onBye); n.send('bye', {}); n.close(); net.current = null; peers.current.clear(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, selfId]);

  // 對外 API：送擁抱
  useEffect(() => {
    if (!api) return;
    api.current = {
      hug(target) {
        const msg = { to: target.id, toName: target.name, fromName: nameRef.current };
        net.current?.send('hug', msg);
        crowd.say('peer' + target.id, `🤗 ${nameRef.current} 送你一個擁抱`);
      },
      count: () => peers.current.size,
    };
  });

  useFrame(() => {
    const now = performance.now(), a = avatarRef.current, L = last.current;
    if (now - L.t > SEND_MS && net.current) {
      const moved = Math.hypot(a.x - L.x, a.z - L.z) > 0.04 || Math.abs((a.r || 0) - L.r) > 0.05;
      if (moved || now - L.beat > BEAT_MS) { net.current.send('pos', { x: +a.x.toFixed(2), z: +a.z.toFixed(2), y: +(a.y || 0).toFixed(2), r: +(a.r || 0).toFixed(2), name: nameRef.current }); L.x = a.x; L.z = a.z; L.r = a.r || 0; L.t = now; if (!moved) L.beat = now; else L.beat = now; }
    }
    let ch = false;
    for (const [id, p] of peers.current) if (now - p.at > STALE_MS) { peers.current.delete(id); ch = true; }
    if (ch) sync();
  });

  return (
    <group>
      {ids.map((id) => { const p = peers.current.get(id); return p ? <Remote key={id} p={p} onPick={onPick} visible={show} me={avatarRef} /> : null; })}
    </group>
  );
}
