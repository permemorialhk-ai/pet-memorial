'use client';
// 大廳／展館外 NPC：同真人玩家完全一樣——同一個模型（PlayerModel＋lookFor）、同一種名牌（ptag 按鈕）、
// 而且只做真人玩家做到嘅動作：行路、停低、轉身面向某樣嘢、擁抱。
//  · 興趣點（crowdPois.js）：隨機揀一個行過去，停 5–15 秒，再揀下一個；步速各自唔同；偶然停低企一陣再行。
//  · 避開其他 NPC 同玩家（側身＋最小距離），唔穿過傢俬／牆；同一興趣點同一時間只得一組人（同行一對例外）。
//  · 擁抱：玩家撳「擁抱」，NPC 行過嚟擁抱；NPC 亦偶然主動行近玩家擁抱（每隻最少相隔 90 秒，全場同一時間最多一隻）。
//  · 效能：單一 useFrame；距離玩家 55 米外嘅 NPC 凍結、唔畫、名牌隱藏。
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import PlayerModel, { animateWalk } from './PlayerModel';
import { hallPois, outdoorPois, HALL_ZONE, OUT_ZONE } from './crowdPois';
import { lookFor, npcName, shuffledNames } from '../../lib/appearance';
import { crowd } from '../../lib/crowd';

const rnd = (a, b) => a + Math.random() * (b - a);
const R_AV = 1.5, R_MIN = 0.62, FAR = 55, AGENT_R = 0.3, TAG_R = 9;   // TAG_R：行到幾近先顯示名牌（避免截圖時名牌遮晒）
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const _deck = []; const pickName = (i) => { if (!_deck.length) _deck.push(...shuffledNames()); return _deck.pop() || npcName(i); };
function makeSim(zone, count, idBase) {
  const pois = zone === 'hall' ? hallPois() : outdoorPois(), Z = zone === 'hall' ? HALL_ZONE : OUT_ZONE;
  const agents = Array.from({ length: count }, (_, i) => ({
    i, id: idBase + i, name: pickName(i), x: rnd(Z.x0 * 0.6, Z.x1 * 0.6), z: rnd(Z.z0 + 4, Z.z1 - 4), yaw: rnd(-3, 3), speed: rnd(0.65, 1.55),
    mode: 'idle', poi: null, slot: 0, wp: [], dwell: 0, lookT: rnd(4, 12), pauseT: 0, face: 0, stuck: 0, lx: 0, lz: 0, last: null, wait: rnd(0, 3),
    partner: null, leader: true, tagG: null, tagEl: null, shown: false,
  }));
  const pairs = Math.min(2, Math.floor(count / 3));          // 同行一對：並排行、並排企
  for (let k = 0; k < pairs; k++) { const a = agents[k * 2], b = agents[k * 2 + 1]; a.partner = b; b.partner = a; b.leader = false; b.x = a.x + 0.8; b.z = a.z; }
  return { pois, Z, agents, zone };
}
function release(a) { if (a.poi && a.poi.owner === a.id) a.poi.owner = null; a.poi = null; }
function dropTask(a) { const L = a.partner && !a.leader ? a.partner : a; release(L); if (L.partner) { L.partner.mode = 'idle'; L.partner.wait = 0.5; L.partner.poi = null; } L.mode = 'idle'; L.wait = 0.5; }

function choose(sim, a) {
  const need2 = !!a.partner;
  const c = sim.pois.filter((p) => p.owner == null && p !== a.last && (!need2 || p.slots.length >= 2));
  if (!c.length) { a.mode = 'idle'; a.wait = rnd(1, 3); return; }
  const wts = c.map((p) => p.w / (1 + Math.hypot(p.slots[0].x - a.x, p.slots[0].z - a.z) / 30));
  let r = Math.random() * wts.reduce((s, v) => s + v, 0), pick = c[0];
  for (let k = 0; k < c.length; k++) { r -= wts[k]; if (r <= 0) { pick = c[k]; break; } }
  pick.owner = a.id; a.poi = pick; a.last = pick; a.slot = 0; a.wp = pick.slots[0].route.map((q) => ({ ...q })); a.mode = 'walk'; a.stuck = 0; a.lx = a.x; a.lz = a.z;
  const b = a.partner;
  if (b) { b.poi = pick; b.slot = 1; b.wp = pick.slots[1].route.map((q) => ({ ...q })); b.mode = 'walk'; b.speed = a.speed * 0.96; b.stuck = 0; b.lx = b.x; b.lz = b.z; }
}

function resolve(a, col, free) {
  if (!col || free) return;
  for (const b of col.boxes) {
    const x0 = b.x0 - AGENT_R, x1 = b.x1 + AGENT_R, z0 = b.z0 - AGENT_R, z1 = b.z1 + AGENT_R;
    if (a.x > x0 && a.x < x1 && a.z > z0 && a.z < z1) {
      const dl = a.x - x0, dr = x1 - a.x, dt = a.z - z0, db = z1 - a.z, m = Math.min(dl, dr, dt, db);
      if (m === dl) a.x = x0; else if (m === dr) a.x = x1; else if (m === dt) a.z = z0; else a.z = z1;
    }
  }
  for (const c of col.circles) { const dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz), r = c.r + AGENT_R; if (d < r && d > 1e-4) { a.x = c.x + (dx / d) * r; a.z = c.z + (dz / d) * r; } }
}

// 向 (wx,wz) 行一步（避開其他 NPC 同玩家）；回傳目前速度
function stepToward(sim, parts, a, colliders, av, dt, wx, wz, slow, ignorePlayer, freeCol) {
  let dx = wx - a.x, dz = wz - a.z; const d = Math.hypot(dx, dz) || 1e-4; dx /= d; dz /= d;
  const s = a.speed * (slow && d < 2.6 ? 0.55 : 1); let vx = dx * s, vz = dz * s;
  const ag = sim.agents, others = [];
  for (let k = 0; k < ag.length; k++) { const o = ag[k]; if (o !== a && o !== a.partner && parts[k].current?.root.visible) others.push(o.x, o.z); }
  const nPeers = others.length; /* R60：NPC 同普通玩家一樣，唔再當用家係實體障礙（可穿過） */
  for (let k = 0; k < others.length; k += 2) {
    const rx = others[k] - a.x, rz = others[k + 1] - a.z, dd = Math.hypot(rx, rz);
    if (dd < R_AV && dd > 0.01) {
      const ahead = (dx * rx + dz * rz) / dd;
      if (ahead > -0.25) {
        const cross = dx * rz - dz * rx, sx = cross > 0 ? dz : -dz, sz = cross > 0 ? -dx : dx, kk = (1 - dd / R_AV) * 1.5;
        vx += sx * kk + (-rx / dd) * kk * 0.6; vz += sz * kk + (-rz / dd) * kk * 0.6;
        if (ahead > 0.5 && dd < 0.95) { vx *= 0.6; vz *= 0.6; }
      }
    }
  }
  const sp = Math.hypot(vx, vz), cap = a.speed * 1.25; if (sp > cap) { vx *= cap / sp; vz *= cap / sp; }
  a.x += vx * dt; a.z += vz * dt;
  for (let k = 0; k < others.length; k += 2) { const rx = a.x - others[k], rz = a.z - others[k + 1], dd = Math.hypot(rx, rz); if (dd < R_MIN && dd > 1e-4) { a.x = others[k] + (rx / dd) * R_MIN; a.z = others[k + 1] + (rz / dd) * R_MIN; } }
  resolve(a, colliders, freeCol);
  const Z = sim.Z; a.x = Math.max(Z.x0 - 0.5, Math.min(Z.x1 + 0.5, a.x)); a.z = Math.max(Z.z0 - 0.5, Math.min(Z.z1 + 0.5, a.z));
  const m = Math.min(sp, cap); if (m > 0.1) a.yaw += wrap(Math.atan2(vx, vz) - a.yaw) * Math.min(1, dt * 6);
  return { d, m, nPeers };
}

function step(sim, parts, colliders, av, dt, t, onToast) {
  const { agents } = sim, now = performance.now(), ax = av ? av.x : 1e4, az = av ? av.z : 1e4;
  for (let n = 0; n < agents.length; n++) {
    const a = agents[n], p = parts[n].current; if (!p) continue;
    const g = p.root, near = Math.hypot(a.x - ax, a.z - az) <= FAR;
    if (!near) {                                                    // 遠處：凍結＋唔畫＋名牌隱藏＋登記處移除
      if (a.shown) { a.shown = false; g.visible = false; if (a.tagEl) a.tagEl.style.display = 'none'; crowd.chars.delete('npc' + a.id); }
      continue;
    }
    if (!a.shown) { a.shown = true; g.visible = true; }
    if (a.tagEl) { const want = Math.hypot(a.x - ax, a.z - az) <= TAG_R ? 'contents' : 'none'; if (a.tagEl.style.display !== want) a.tagEl.style.display = want; }
    const dPlayer = Math.hypot(a.x - ax, a.z - az);
    let moving = 0;

    if (a.mode === 'idle') {
      a.wait -= dt; if (a.wait <= 0 && a.leader) choose(sim, a); else if (!a.leader && !a.poi && a.wait <= 0) a.wait = 1;
    } else if (a.mode === 'walk') {
      const w = a.wp[0], last = a.wp.length === 1, kind = a.poi ? a.poi.kind : '';
      a.lookT -= dt;
      const d0 = Math.hypot(w.x - a.x, w.z - a.z);
      if (a.lookT <= 0 && d0 > 3) { a.mode = 'look'; a.pauseT = rnd(1.5, 3); a.lookT = rnd(7, 15); a.face = a.yaw + rnd(-1.2, 1.2); }   // 停低企一陣，轉身望一個方向（唔係原地轉圈）
      else {
        const r = stepToward(sim, parts, a, colliders, av, dt, w.x, w.z, last && (kind === 'gaze' || kind === 'wish'), false, last && d0 < 1.1); moving = r.m;
        if (r.d < 0.14) { a.wp.shift(); if (!a.wp.length) { a.mode = 'dwell'; a.dwell = a.leader ? rnd(5, 15) : 1e9; } }
        a.stuck += dt; if (a.stuck > 2.5) { if (Math.hypot(a.x - a.lx, a.z - a.lz) < 0.3 && r.d > 1.2) dropTask(a); a.stuck = 0; a.lx = a.x; a.lz = a.z; }
      }
    } else if (a.mode === 'look') {
      a.pauseT -= dt; a.yaw += wrap(a.face - a.yaw) * Math.min(1, dt * 3);
      if (a.pauseT <= 0) a.mode = 'walk';
    } else if (a.mode === 'dwell') {
      a.yaw += wrap(a.poi.slots[a.slot].face - a.yaw) * Math.min(1, dt * 3);        // 轉身面向相框／畫架／窗…
      if (a.leader) { a.dwell -= dt; if (a.dwell <= 0) { const b = a.partner; release(a); a.mode = 'idle'; a.wait = 0.1; if (b) b.mode = 'idle'; } }
    }
    g.position.set(a.x, 0, a.z); g.rotation.y = a.yaw;
    animateWalk(p, t, a.mode === 'walk' ? moving * 2.4 : 0, a.id);
    if (a.tagG) a.tagG.position.set(a.x, 1.95, a.z);
    crowd.chars.set('npc' + a.id, { kind: 'npc', id: a.id, name: a.name, x: a.x, z: a.z });
  }
}

export default function Visitors({ zone = 'hall', count = 5, colliders, avatarRef, onPick, onToast }) {
  const idBase = zone === 'hall' ? 0 : 50;
  const sim = useMemo(() => makeSim(zone, count, idBase), [zone, count, idBase]);
  const parts = useMemo(() => Array.from({ length: count }, () => ({ current: null })), [count]);
  useEffect(() => {
    sim.agents.forEach((a) => crowd.npcs.set(a.id, a)); window.__crowd = crowd;
    return () => sim.agents.forEach((a) => { crowd.npcs.delete(a.id); crowd.chars.delete('npc' + a.id); });
  }, [sim]);
  useFrame(({ clock }, raw) => step(sim, parts, colliders, avatarRef?.current, Math.min(raw, 0.1), clock.elapsedTime, onToast));
  return (
    <group>
      {sim.agents.map((a) => (
        <group key={a.id}>
          <PlayerModel parts={parts[a.i]} position={[0, 0, -999]} look={lookFor('npc' + a.id)} />
          <group ref={(g) => (a.tagG = g)} position={[0, -999, 0]}>
            <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'auto' }}>
              <div ref={(el) => (a.tagEl = el)} style={{ display: 'none' }}>
                <button className="ptag" onClick={() => onPick?.({ id: 'npc' + a.id, name: a.name, npc: a.id })} aria-label={'與 ' + a.name + ' 互動'}>{a.name}</button>
              </div>
            </Html>
          </group>
        </group>
      ))}
    </group>
  );
}
