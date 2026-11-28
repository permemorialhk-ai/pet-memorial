'use client';
import * as THREE from 'three';
import { drawPaw } from '../../lib/paw';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { PLACEMENTS, PANELS, PER_FLOOR, NPANELS, CASE, PANEL_W, BACK, DECK_TOP } from '../hall/layout';
import { glowTex, canvasTex } from '../hall/textures';
import { slotLabel, decoLevel, DECO_IDS, SHELF_MAX, ownerCfg, propKey, isFreeGift, giftById, FREE_LIST } from '../../lib/gifts';
import { PANEL_VS, PANEL_FS, FRAME_BASE, frameParts, BG_CODE } from './cellStyle';
import { fmtRange } from '../../lib/dates';
import { PROPS, NON_SHELF, glow } from './Items';

/* =====================================================================
   追思牆：貼牆「格仔展示牆」
   一塊板 = 4 列 × 3 行 = 12 格；每層 10 塊板 = 120 格。
   單格內部 0.80 闊 × 0.49 高 × 0.35 深：白底背板、深胡桃木框、玻璃門；
   相片居中，左右各兩塊小層板（每格最多 12 件供品），左下花束、右下蠟燭、前面銅名牌。
   全部用批量繪製（instancing），防閃爍：所有相鄰面都刻意錯開 2–6 mm 以上。
   ===================================================================== */
const D = CASE.d, H = CASE.h, W = CASE.w;
const PHOTO = { w: 0.27, h: 0.36, cy: 0.30 };           // 相片（3:4，同圖集一致）
const FRAME = { w: 0.31, h: 0.40 };
const SHELF_Y = [0.44, 0.245];                              // 上／下層板高度（離格底）
const SHELF_W = 0.19, SHELF_D = 0.15, SHELF_X = 0.29, ITEM_S = 0.9, ITEM_GAP = 0.055;   // 層板闊、深、離中線
// 12 個供品位：先上層左右，再下層左右，逐列由內向外填
const SLOTS = [];
for (let k = 0; k < 3; k++) for (const sh of [0, 1]) for (const sd of [-1, 1]) SLOTS.push({ sh, sd, k });
const slotXY = (n) => { const q = SLOTS[n]; return [q.sd * SHELF_X + (q.k - 1) * ITEM_GAP * q.sd, SHELF_Y[q.sh] + 0.006]; };

/* ---------- 相片圖集：120 格 → 一張 2048² 貼圖 ---------- */
const AW = 2048, CW = 150, CH = 200, ACOLS = 12;   // 3:4、解像度比之前高約 46%
const cellXY = (i) => [(i % ACOLS) * CW, Math.floor(i / ACOLS) * CH];
function drawCell(g, i, pet, img) {
  const [x, y] = cellXY(i);
  g.save(); g.beginPath(); g.rect(x, y, CW, CH); g.clip();
  if (pet && img) {
    const k = Math.max(CW / img.width, CH / img.height), w = img.width * k, h = img.height * k;
    g.drawImage(img, x + (CW - w) / 2, y + (CH - h) / 2, w, h);
  } else if (pet) {
    g.save(); g.translate(x, y); drawPaw(g, CW, CH); g.restore();
  } else {
    g.fillStyle = '#eee7d8'; g.fillRect(x, y, CW, CH);
  }
  g.restore();
}
function useAtlas(pets, floor) {
  const st = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = AW;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    return { c, g: c.getContext('2d'), tex, imgs: new Map(), raf: 0, sig: '' };
  }, []);
  useEffect(() => {
    const sig = floor + '|' + pets.map((p) => p.slot + ':' + (p.photoUrl ? p.photoUrl.length : 0)).join(',');
    if (sig === st.sig) return; st.sig = sig;
    const base = floor * PER_FLOOR, by = new Map(pets.map((p) => [p.slot - base, p]));
    const redraw = () => {
      cancelAnimationFrame(st.raf);
      st.raf = requestAnimationFrame(() => {
        st.g.fillStyle = '#eee7d8'; st.g.fillRect(0, 0, AW, AW);
        for (let i = 0; i < PER_FLOOR; i++) {
          const p = by.get(i), img = p?.photoUrl ? st.imgs.get(p.photoUrl) : null;
          drawCell(st.g, i, p, img && img.complete && img.naturalWidth ? img : null);
        }
        st.tex.needsUpdate = true;
      });
    };
    redraw();
    for (const p of pets) {
      if (!p.photoUrl || st.imgs.has(p.photoUrl)) continue;
      const im = new Image(); if (!p.photoUrl.startsWith('data:')) im.crossOrigin = 'anonymous';
      im.onload = redraw; im.onerror = redraw; im.src = p.photoUrl; st.imgs.set(p.photoUrl, im);
    }
  }, [pets, floor, st]);
  useEffect(() => () => { cancelAnimationFrame(st.raf); st.tex.dispose(); }, [st]);
  return st.tex;
}

/* ---------- 銅名牌圖集：名字 · 年份 · 🎁 供品數（只顯示，不做排名）---------- */
const NW = 2048, NH = 1024, NCW = 256, NCH = 64, NCOLS = 8;
const nameXY = (i) => [(i % NCOLS) * NCW, Math.floor(i / NCOLS) * NCH];
const PLATE = ['#d8c9a8', '#cfd8e6', '#e8c56a', '#bfeaf2'];   // 0 普通 / 1 銀 / 2 金 / 3 至尊
const yr = (s) => { const m = String(s || '').match(/\d{4}/); return m ? m[0] : ''; };
function useNameAtlas(pets, floor, levels, counts) {
  const st = useMemo(() => {
    const c = document.createElement('canvas'); c.width = NW; c.height = NH;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    return { c, g: c.getContext('2d'), tex, raf: 0 };
  }, []);
  const sig = floor + '|' + pets.map((p) => p.slot + ':' + p.name + ':' + (p.born || '') + (p.passed || '')).join(',') + '|' + levels.join('') + '|' + counts.join(',');
  useEffect(() => {
    const base = floor * PER_FLOOR, by = new Map(pets.map((p) => [p.slot - base, p]));
    cancelAnimationFrame(st.raf);
    st.raf = requestAnimationFrame(() => {
      const g = st.g, SERIF = '"Noto Serif TC","PMingLiU","Songti TC",serif';
      g.clearRect(0, 0, NW, NH);
      for (let i = 0; i < PER_FLOOR; i++) {
        const [x, y] = nameXY(i), p = by.get(i), lv = levels[i];
        const gr = g.createLinearGradient(x, y, x, y + NCH); const base1 = PLATE[Math.max(0, lv)] || PLATE[0];
        gr.addColorStop(0, '#fffaf0'); gr.addColorStop(0.18, base1); gr.addColorStop(1, '#a88a58');
        g.fillStyle = p ? gr : '#e2dccb'; g.fillRect(x + 2, y + 2, NCW - 4, NCH - 4);
        g.strokeStyle = p ? 'rgba(70,46,20,.55)' : 'rgba(120,100,70,.35)'; g.lineWidth = 2; g.strokeRect(x + 3, y + 3, NCW - 6, NCH - 6);
        g.textBaseline = 'middle'; g.textAlign = 'center';
        if (p) {
          const name = String(p.name || '').slice(0, 10), n = counts[i];
          const years = p.born || p.passed ? fmtRange(p.born, p.passed) : '#' + slotLabel(floor * PER_FLOOR + i);
          const cx = x + (n > 0 ? 100 : NCW / 2);
          g.fillStyle = '#2a1a0c'; g.font = `700 ${name.length > 6 ? 26 : 32}px ${SERIF}`; g.fillText(name, cx, y + 25, 186);
          g.fillStyle = 'rgba(42,26,12,.72)'; g.font = `500 15px ${SERIF}`; g.fillText(years, cx, y + 50, 190);
          if (n > 0) {
            g.fillStyle = 'rgba(60,36,14,.9)'; g.beginPath(); g.roundRect(x + 196, y + 17, 48, 30, 15); g.fill();
            g.fillStyle = '#ffe9b8'; g.font = '700 17px sans-serif'; g.fillText('🎁' + (n > 99 ? '99+' : n), x + 220, y + 33);
          }
        } else {
          g.fillStyle = 'rgba(90,70,40,.55)'; g.font = `500 20px ${SERIF}`; g.fillText('#' + slotLabel(floor * PER_FLOOR + i) + '　留給牠', x + NCW / 2, y + NCH / 2);
        }
      }
      st.tex.needsUpdate = true;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  useEffect(() => () => { cancelAnimationFrame(st.raf); st.tex.dispose(); }, [st]);
  return st.tex;
}

/* ---------- 質感貼圖：胡桃木紋、玻璃反光條 ---------- */
let _wood, _sheen;
const woodTex = () => (_wood ||= (() => {
  const t = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#4a2c18'; g.fillRect(0, 0, w, h);
    let s = 7; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 90; i++) {
      const y = r() * h, th = 1 + r() * 4;
      g.fillStyle = r() < 0.5 ? `rgba(20,10,4,${0.12 + r() * 0.2})` : `rgba(140,90,52,${0.06 + r() * 0.12})`;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 3 + (r() - 0.5) * 1.4);
      g.lineTo(w, y + th); g.lineTo(0, y + th); g.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})());
const sheenTex = () => (_sheen ||= canvasTex(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  for (const [cx, wd, a] of [[0.28, 0.07, 0.55], [0.46, 0.025, 0.4], [0.78, 0.1, 0.3]]) {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(Math.max(0, cx - wd), 'rgba(255,255,255,0)'); gr.addColorStop(cx, `rgba(255,255,255,${a})`); gr.addColorStop(Math.min(1, cx + wd), 'rgba(255,255,255,0)');
    g.save(); g.translate(w / 2, h / 2); g.rotate(-0.32); g.translate(-w / 2, -h / 2); g.fillStyle = gr; g.fillRect(-w, -h, w * 3, h * 3); g.restore();
  }
}));

/* ---------- 局部座標 → 世界矩陣 ---------- */
const AX = new THREE.Vector3(1, 0, 0);
const O = new THREE.Object3D(), COL = new THREE.Color(), QY = new THREE.Quaternion(), QL = new THREE.Quaternion(), EU = new THREE.Euler();
// 每格：lx 以格中線為 0、ly 以格底為 0、lz 以牆面板中線（局部 z=0）為 0
function placeS(o, i, lx, ly, lz, sx = 1, sy = 1, sz = 1) {
  const P = PLACEMENTS[i], c = Math.cos(P.rotY), s = Math.sin(P.rotY);
  o.position.set(P.x + lx * c + lz * s, P.y + ly, P.z - lx * s + lz * c);
  o.rotation.set(0, P.rotY, 0); o.scale.set(sx, sy, sz);
}
// 每塊板：ly 為世界高度
function placeC(o, pi, lx, ly, lz, sx = 1, sy = 1, sz = 1) {
  const P = PANELS[pi], c = Math.cos(P.rotY), s = Math.sin(P.rotY);
  o.position.set(P.x + lx * c + lz * s, ly, P.z - lx * s + lz * c);
  o.rotation.set(0, P.rotY, 0); o.scale.set(sx, sy, sz);
}
function Part({ dep, colorOf, children, build, count = PER_FLOOR, ...rest }) {
  const ref = useRef();
  useLayoutEffect(() => {
    for (let i = 0; i < count; i++) {
      build(O, i);
      O.updateMatrix(); ref.current.setMatrixAt(i, O.matrix);
      if (colorOf) ref.current.setColorAt(i, COL.set(colorOf(i)));
    }
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dep, count]);
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false} raycast={() => null} {...rest}>{children}</instancedMesh>;
}

/* ---------- 供品：按形狀＋材質分組批量繪製 ---------- */
const SHAPES = { s: () => new THREE.SphereGeometry(0.5, 10, 8), b: () => new THREE.BoxGeometry(1, 1, 1), c: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 12), k: () => new THREE.ConeGeometry(0.5, 1, 12), o: () => new THREE.TorusGeometry(0.5, 0.16, 6, 16) };
function PropLayer({ shape, kind, list }) {
  const ref = useRef(), n = list.length;
  const geo = useMemo(() => SHAPES[shape](), [shape]);
  useEffect(() => () => geo.dispose(), [geo]);
  useLayoutEffect(() => {
    list.forEach((it, k) => {
      const P = PLACEMENTS[it.i], c = Math.cos(P.rotY), s = Math.sin(P.rotY);
      O.position.set(P.x + it.x * c + it.z * s, P.y + it.y, P.z - it.x * s + it.z * c);
      QY.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, P.rotY);
      if (it.r) { EU.set(it.r[0], it.r[1], it.r[2]); QL.setFromEuler(EU); QY.multiply(QL); }
      O.quaternion.copy(QY); O.scale.set(it.sx, it.sy, it.sz); O.updateMatrix();
      ref.current.setMatrixAt(k, O.matrix); ref.current.setColorAt(k, COL.set(it.c));
    });
    ref.current.instanceMatrix.needsUpdate = true; if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  }, [list]);
  if (!n) return null;
  return (
    <instancedMesh key={n} ref={ref} args={[geo, undefined, n]} frustumCulled={false} raycast={() => null}>
      {kind === 'g' ? <meshBasicMaterial toneMapped={false} /> : kind === 'a' ? <meshStandardMaterial transparent opacity={0.5} roughness={0.2} depthWrite={false} /> : <meshStandardMaterial roughness={0.62} metalness={0.04} />}
    </instancedMesh>
  );
}

const HALO = [null, null, '#ffc766', '#8fe8ff'];
const XL = ['#ff4b4b', '#ffd23a', '#4bd06a', '#4b9bff', '#ff6bd0', '#ff9a3a'];

export default function Kiosks({ pets, gifts, floor, hidden = -1, onFocus, mine = [], locked = false }) {   // locked＝已打開一個靈位：其他靈位唔可以再撳／hover
  const atlas = useAtlas(pets, floor);
  const gl = useMemo(() => glow(), []);
  const wood = useMemo(() => woodTex(), []);
  const sheen = useMemo(() => sheenTex(), []);
  const [hov, setHov] = useState(-1);
  const mineSet = useMemo(() => new Set(mine), [mine]);
  const byLocal = useMemo(() => { const m = new Map(); pets.forEach((p) => m.set(p.slot - floor * PER_FLOOR, p)); return m; }, [pets, floor]);

  // 每格嘅禮物：專屬配置（相框款式／背景）、供品數量、最多 12 件供品（主人升級嘅音樂盒／相簿／故事放最前）
  const info = useMemo(() => {
    const sets = Array.from({ length: PER_FLOOR }, () => new Set()), cnt = Array(PER_FLOOR).fill(0), shelf = Array.from({ length: PER_FLOOR }, () => []), rows = Array.from({ length: PER_FLOOR }, () => []);
    const wings = [], xl = [], freeRows = Array.from({ length: PER_FLOOR }, () => []), payRows = Array.from({ length: PER_FLOOR }, () => []);
    for (const g of gifts) {
      const l = g.slot - floor * PER_FLOOR; if (l < 0 || l >= PER_FLOOR) continue;
      sets[l].add(g.gift); rows[l].push(g);
      if (isFreeGift(g.gift)) { freeRows[l].push(g); continue; }
      if (['special', 'fest'].includes(giftById(g.gift)?.tab)) payRows[l].push(g);
      if (DECO_IDS.includes(g.gift) || ['bgm', 'album', 'story', 'bundle', 'think', 'cd'].includes(g.gift) || String(g.gift).startsWith('fl_')) continue;
      cnt[l]++;
      if (!NON_SHELF.has(g.gift)) shelf[l].push(g);
    }
    const cfgs = rows.map((r) => ownerCfg(r));
    const frames = cfgs.map((c) => c.frame), bgs = Array.from({ length: PER_FLOOR }, (_, i) => (byLocal.has(i) ? BG_CODE[cfgs[i].bg] || 0 : -1));
    const levels = Array.from({ length: PER_FLOOR }, (_, i) => (byLocal.has(i) ? decoLevel(sets[i]) : -1));
    const props = [];
    shelf.forEach((arr, l) => {
      const sp = byLocal.get(l)?.species, c = cfgs[l];
      const fixed = [c.track && 'musicbox', c.album && 'album', c.story && 'story', c.longCandle && 'candle'].filter(Boolean);
      const list = [...fixed, ...arr.sort((a, b) => (b.id || 0) - (a.id || 0)).map((g) => propKey(g.gift, sp))].filter((k) => PROPS[k]).slice(0, SHELF_MAX);
      list.forEach((key, n) => {
        const [sx0, sy0] = slotXY(n);
        for (const [shape, color, sz, off, o] of PROPS[key]) {
          props.push({ i: l, shape, kind: o?.a ? 'a' : o?.g ? 'g' : 'm', c: color, x: sx0 + off[0] * ITEM_S, y: sy0 + off[1] * ITEM_S, z: BACK + SHELF_D / 2 + off[2] * ITEM_S, sx: sz[0] * ITEM_S, sy: sz[1] * ITEM_S, sz: sz[2] * ITEM_S, r: o?.r });
        }
      });
      for (const [shape, color, sz, off, o] of frameParts(frames[l])) props.push({ fp: 1, i: l, shape, kind: o?.a ? 'a' : o?.g ? 'g' : 'm', c: color, x: off[0], y: off[1], z: BACK + off[2], sx: sz[0], sy: sz[1], sz: sz[2], r: o?.r });
    });
    const free = [], names = Array(PER_FLOOR).fill(null);
    freeRows.forEach((arr, l) => { if (!byLocal.has(l)) return; arr.sort((a, b) => (b.at || b.id || 0) - (a.at || a.id || 0)).slice(0, 5).forEach((g, k) => free.push({ l, k, idx: Math.max(0, FREE_LIST.findIndex((f) => f[0] === g.gift)) })); });
    payRows.forEach((arr, l) => { if (!byLocal.has(l)) return; const seen = []; arr.sort((a, b) => (b.at || b.id || 0) - (a.at || a.id || 0)).forEach((g) => { const n = (g.by || '').trim(); if (n && !seen.includes(n) && seen.length < 2) seen.push(n); }); if (seen.length) names[l] = seen; });
    return { levels, bgs, frames, cnt, props: props.filter((p) => p.fp || p.i !== hidden), wings, xl, free: free.filter((f) => f.l !== hidden), names: names.map((x, i) => (i === hidden ? null : x)) };
  }, [gifts, floor, byLocal, hidden]);
  const { levels, cnt } = info;
  const { bgs, frames } = info;
  const lvSig = useMemo(() => levels.join('') + '|' + bgs.join('') + '|' + frames.join(','), [levels, bgs, frames]);
  const nameTex = useNameAtlas(pets, floor, levels, cnt);

  const lvAttr = useMemo(() => new THREE.InstancedBufferAttribute(new Float32Array(PER_FLOOR), 1), []);
  useLayoutEffect(() => { lvAttr.array.set(bgs); lvAttr.needsUpdate = true; }, [bgs, lvAttr]);
  const panelGeo = useMemo(() => { const g = new THREE.PlaneGeometry(W, H); g.setAttribute('aLevel', lvAttr); return g; }, [lvAttr]);
  const panelMat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: PANEL_VS, fragmentShader: PANEL_FS }), []);
  useFrame(({ clock }) => { panelMat.uniforms.uTime.value = clock.elapsedTime; });

  const aOrigin = useMemo(() => {
    const a = new Float32Array(PER_FLOOR * 2);
    for (let i = 0; i < PER_FLOOR; i++) { const [x, y] = cellXY(i); a[i * 2] = x / AW; a[i * 2 + 1] = 1 - (y + CH) / AW; }
    return new THREE.InstancedBufferAttribute(a, 2);
  }, []);
  const photoGeo = useMemo(() => { const g = new THREE.PlaneGeometry(PHOTO.w, PHOTO.h); g.setAttribute('aOrigin', aOrigin); return g; }, [aOrigin]);
  const photoMat = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ map: atlas, toneMapped: false });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aOrigin;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = aOrigin + uv * vec2(${(CW / AW).toFixed(6)}, ${(CH / AW).toFixed(6)});\n#endif`);
    };
    return m;
  }, [atlas]);
  const nameOrigin = useMemo(() => {
    const a = new Float32Array(PER_FLOOR * 2);
    for (let i = 0; i < PER_FLOOR; i++) { const [x, y] = nameXY(i); a[i * 2] = x / NW; a[i * 2 + 1] = 1 - (y + NCH) / NH; }
    return new THREE.InstancedBufferAttribute(a, 2);
  }, []);
  const nameGeo = useMemo(() => { const g = new THREE.PlaneGeometry(0.27, 0.0675); g.setAttribute('aOrigin', nameOrigin); return g; }, [nameOrigin]);
  const nameMat = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ map: nameTex, toneMapped: false });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aOrigin;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = aOrigin + uv * vec2(${(NCW / NW).toFixed(6)}, ${(NCH / NH).toFixed(6)});\n#endif`);
    };
    return m;
  }, [nameTex]);

  const pick = {
    onPointerMove: (e) => { if (locked) return; e.stopPropagation(); if (e.instanceId !== hov) setHov(e.instanceId); document.body.style.cursor = 'pointer'; },
    onPointerOut: () => { setHov(-1); document.body.style.cursor = ''; },
    onClick: (e) => { if (locked || e.delta > 6) return; e.stopPropagation(); onFocus(floor * PER_FLOOR + e.instanceId); },
  };
  const hp = hov >= 0 ? PLACEMENTS[hov] : null, hpet = hov >= 0 ? byLocal.get(hov) : null;
  const woodMat = <meshStandardMaterial map={wood} color="#ffffff" roughness={0.5} metalness={0.05} envMapIntensity={0.9} />;
  const brass = <meshStandardMaterial color="#c8a05a" metalness={1} roughness={0.3} envMapIntensity={1.2} />;
  const has = (i) => byLocal.has(i);
  const hide = (o, i) => { if (!has(i)) o.scale.set(0, 0, 0); };

  // 供品按形狀＋材質分組
  const groups = useMemo(() => {
    const m = new Map();
    for (const it of info.props) { const k = it.shape + '|' + it.kind; (m.get(k) || m.set(k, []).get(k)).push(it); }
    return [...m.entries()];
  }, [info.props]);
  const xlList = useMemo(() => info.xl.flatMap((l) => [0, 1, 2, 3, 4, 5, 6].map((k) => ({ l, k }))), [info.xl]);

  const ZC = BACK + D / 2;                                // 板身深度中心
  const GRID_H = CASE.rows * CASE.ph, GY = CASE.y0 + GRID_H / 2;
  const cellVX = [-1.66, -0.83, 0, 0.83, 1.66];

  return (
    <group>
      {/* ===== 每塊板（10 塊）：底座、木框、玻璃 ===== */}
      <Part count={NPANELS} build={(o, p) => placeC(o, p, 0, CASE.y0 / 2, ZC + 0.03, PANEL_W + 0.2, CASE.y0, D + 0.06)}><boxGeometry args={[1, 1, 1]} />{woodMat}</Part>
      <Part count={NPANELS} build={(o, p) => placeC(o, p, 0, 0.03, ZC + 0.05, PANEL_W + 0.26, 0.06, D + 0.1)}><boxGeometry args={[1, 1, 1]} />{woodMat}</Part>
      <Part count={NPANELS} build={(o, p) => placeC(o, p, 0, CASE.y0 - 0.012, ZC + 0.07, PANEL_W + 0.14, 0.024, 0.03)}><boxGeometry args={[1, 1, 1]} />{brass}</Part>
      {/* 立柱：兩邊外柱（略厚略深）＋ 3 條間隔 */}
      <Part count={NPANELS * 5} build={(o, n) => { const p = (n / 5) | 0, k = n % 5, x = cellVX[k], post = k === 0 || k === 4;
        placeC(o, p, post ? Math.sign(x) * 1.675 : x, GY - 0.002, post ? ZC + 0.02 : ZC - 0.002, post ? 0.07 : 0.03, GRID_H + (post ? 0.06 : 0.006), post ? D + 0.04 : D - 0.004); }}>
        <boxGeometry args={[1, 1, 1]} />{woodMat}
      </Part>
      {/* 橫板：每行頂部（最頂一條即頂框） */}
      <Part count={NPANELS * 3} build={(o, n) => { const p = (n / 3) | 0, r = n % 3, top = r === 0;
        placeC(o, p, 0, CASE.y0 + (CASE.rows - r) * CASE.ph - 0.015 + (top ? 0.01 : 0), top ? ZC + 0.02 : ZC - 0.006, 3.35, top ? 0.05 : 0.03, top ? D + 0.04 : D - 0.012); }}>
        <boxGeometry args={[1, 1, 1]} />{woodMat}
      </Part>
      <Part count={NPANELS} build={(o, p) => placeC(o, p, 0, CASE.y0 + GRID_H + 0.044, ZC + 0.03, PANEL_W + 0.22, 0.014, D + 0.08)}><boxGeometry args={[1, 1, 1]} />{brass}</Part>
      {/* 玻璃門＋反光條（整塊板一幅）*/}
      <Part count={NPANELS} renderOrder={6} build={(o, p) => placeC(o, p, 0, GY, BACK + D - 0.006, 3.35, GRID_H, 0.006)}>
        <boxGeometry args={[1, 1, 1]} /><meshPhysicalMaterial color="#eaf4ff" transparent opacity={0.1} roughness={0.04} metalness={0} envMapIntensity={2.4} depthWrite={false} />
      </Part>
      <Part count={NPANELS} renderOrder={7} build={(o, p) => placeC(o, p, 0, GY, BACK + D - 0.0075, 3.34, GRID_H - 0.01, 1)}>
        <planeGeometry args={[1, 1]} /><meshBasicMaterial map={sheen} transparent opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </Part>
      {/* 櫃頂平台（放蠟燭）：木冠＋黃銅邊 */}
      <Part count={NPANELS} build={(o, p) => placeC(o, p, 0, DECK_TOP - 0.035, ZC + 0.03, PANEL_W + 0.3, 0.07, D + 0.06)}><boxGeometry args={[1, 1, 1]} />{woodMat}</Part>
      <Part count={NPANELS} build={(o, p) => placeC(o, p, 0, DECK_TOP - 0.074, ZC + 0.07, PANEL_W + 0.32, 0.012, D + 0.1)}><boxGeometry args={[1, 1, 1]} />{brass}</Part>
      <Part count={NPANELS} build={(o, p) => placeC(o, p, 0, DECK_TOP + 0.003, ZC + 0.233, PANEL_W + 0.32, 0.008, 0.012)}><boxGeometry args={[1, 1, 1]} />{brass}</Part>
      {/* 地面暖光 */}
      <Part count={NPANELS} build={(o, p) => { placeC(o, p, 0, 0.05, 0.75, 3.6, 2.2, 1); QY.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, PANELS[p].rotY); QL.setFromAxisAngle(AX, -Math.PI / 2); o.quaternion.copy(QY.multiply(QL)); }}>
        <planeGeometry args={[1, 1]} /><meshBasicMaterial map={gl} color="#ffd9a0" transparent opacity={0.1} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </Part>

      {/* ===== 每格（120 個）：背板、燈帶、相框、層板、供品、花束、蠟燭、名牌 ===== */}
      <instancedMesh args={[panelGeo, panelMat, PER_FLOOR]} frustumCulled={false}
        ref={(m) => { if (!m) return; for (let i = 0; i < PER_FLOOR; i++) { placeS(O, i, 0, H / 2, BACK); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } m.instanceMatrix.needsUpdate = true; }}
        {...pick} />
      <Part dep={lvSig} colorOf={(i) => HALO[levels[i]] || '#000000'} build={(o, i) => { placeS(o, i, 0, H / 2, BACK + 0.05, 1.2, 0.8, 1); if (!HALO[levels[i]]) o.scale.set(0, 0, 0); }}>
        <planeGeometry args={[1, 1]} /><meshBasicMaterial map={gl} transparent opacity={0.34} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </Part>
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, 0, H - 0.01, BACK + 0.05, 0.7, 0.008, 0.05); hide(o, i); }}>
        <boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="#fff0c8" toneMapped={false} />
      </Part>
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, 0, H / 2, BACK + 0.06, W - 0.04, H - 0.04, 1); hide(o, i); }}>
        <planeGeometry args={[1, 1]} /><meshBasicMaterial map={gl} color="#ffe2ad" transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </Part>
      {/* 相框：陰影 → 黑框 → 白襯紙 → 相片 */}
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, 0.008, PHOTO.cy - 0.012, BACK + 0.004, 0.4, 0.49, 1); hide(o, i); }}>
        <planeGeometry args={[1, 1]} /><meshBasicMaterial map={gl} color="#000000" transparent opacity={0.32} depthWrite={false} toneMapped={false} />
      </Part>
      <Part dep={lvSig} colorOf={(i) => FRAME_BASE[frames[i] || '']} build={(o, i) => { placeS(o, i, 0, PHOTO.cy, BACK + 0.017, FRAME.w, FRAME.h, 0.03); hide(o, i); }}>
        <boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#ffffff" roughness={0.45} metalness={0.15} envMapIntensity={1} />
      </Part>
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, 0, PHOTO.cy, BACK + 0.033, FRAME.w - 0.022, FRAME.h - 0.022, 0.004); hide(o, i); }}>
        <boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#fbf7ee" roughness={0.9} />
      </Part>
      <instancedMesh args={[photoGeo, photoMat, PER_FLOOR]} frustumCulled={false}
        ref={(m) => { if (!m) return; for (let i = 0; i < PER_FLOOR; i++) { placeS(O, i, 0, PHOTO.cy, BACK + 0.0395); hide(O, i); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } m.instanceMatrix.needsUpdate = true; }}
        {...pick} />
      {/* 祭壇台：兩級木台＋黃銅邊（每格底部）*/}
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, 0, 0.0275, BACK + 0.132, W - 0.02, 0.055, 0.26); hide(o, i); }}><boxGeometry args={[1, 1, 1]} />{woodMat}</Part>
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, 0, 0.0625, BACK + 0.12, W - 0.09, 0.02, 0.22); hide(o, i); }}><boxGeometry args={[1, 1, 1]} />{woodMat}</Part>
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, 0, 0.053, BACK + 0.2625, W - 0.016, 0.012, 0.005); hide(o, i); }}><boxGeometry args={[1, 1, 1]} />{brass}</Part>
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, 0, 0.0745, BACK + 0.23, W - 0.1, 0.005, 0.012); hide(o, i); }}><boxGeometry args={[1, 1, 1]} />{brass}</Part>
      {/* 雕花拱楣：頂楣＋兩側黃銅扇形角花＋中央徽章 */}
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, 0, H - 0.026, BACK + 0.13, W - 0.04, 0.05, 0.25); hide(o, i); }}><boxGeometry args={[1, 1, 1]} />{woodMat}</Part>
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, 0, H - 0.054, BACK + 0.2575, W - 0.04, 0.008, 0.005); hide(o, i); }}><boxGeometry args={[1, 1, 1]} />{brass}</Part>
      {[-1, 1].map((sd) => (
        <Part key={'fan' + sd} dep={lvSig} build={(o, i) => { placeS(o, i, sd * (W / 2 - 0.02), H - 0.058, BACK + 0.2585); o.rotateZ(sd < 0 ? -Math.PI / 2 : Math.PI); hide(o, i); }}>
          <circleGeometry args={[0.085, 18, 0, Math.PI / 2]} /><meshStandardMaterial color="#c8a05a" metalness={1} roughness={0.3} envMapIntensity={1.2} side={THREE.DoubleSide} />
        </Part>
      ))}
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, 0, H - 0.028, BACK + 0.2585, 0.04, 0.04, 0.004); hide(o, i); }}><sphereGeometry args={[0.5, 12, 8]} />{brass}</Part>
      {/* 側邊小層板（左右各上下 2 塊）*/}
      {[[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([sd, sh]) => (
        <Part key={sd + '_' + sh} dep={lvSig} build={(o, i) => { placeS(o, i, sd * SHELF_X, SHELF_Y[sh], BACK + 0.003 + SHELF_D / 2, SHELF_W, 0.012, SHELF_D); hide(o, i); }}>
          <boxGeometry args={[1, 1, 1]} />{woodMat}
        </Part>
      ))}
      {/* 供品（最多 12 件／格）*/}
      {groups.map(([k, list]) => { const [shape, kind] = k.split('|'); return <PropLayer key={k} shape={shape} kind={kind} list={list} />; })}
      <FreeShelf free={info.free} />
      <GiverNames names={info.names} />
      {/* 聖誕燈串 */}
      {xlList.length > 0 && (
        <Part key={xlList.length} count={xlList.length} dep={xlList.length} colorOf={(n) => XL[(xlList[n].k * 5 + xlList[n].l) % XL.length]} build={(o, n) => { const { l, k } = xlList[n]; placeS(o, l, -0.36 + k * 0.12, H - 0.045 - Math.abs(Math.sin(k * 1.2)) * 0.01, BACK + 0.09, 0.022, 0.028, 0.022); }}>
          <sphereGeometry args={[0.5, 8, 6]} /><meshBasicMaterial toneMapped={false} />
        </Part>
      )}
      {/* 左下花束：紙筒＋三朵花 */}
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, -0.3, 0.118, BACK + 0.11, 0.07, 0.085, 0.07); o.rotateX(0); hide(o, i); }}>
        <coneGeometry args={[0.5, 1, 8]} /><meshStandardMaterial color="#d2b48a" roughness={0.8} />
      </Part>
      {[-1, 0, 1].map((k) => (
        <Part key={k} dep={lvSig} colorOf={(i) => ['#ff9ad0', '#fff4dc', '#ffc86a', '#b58cff'][(i + k + 3) % 4]} build={(o, i) => { placeS(o, i, -0.3 + k * 0.028, 0.18 + (k === 0 ? 0.018 : 0), BACK + 0.11, 0.045, 0.045, 0.045); hide(o, i); }}>
          <sphereGeometry args={[0.5, 8, 6]} /><meshStandardMaterial color="#ffffff" roughness={0.7} />
        </Part>
      ))}
      {/* 右下蠟燭 */}
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, 0.31, 0.115, BACK + 0.11, 0.04, 0.08, 0.04); hide(o, i); }}>
        <cylinderGeometry args={[0.5, 0.5, 1, 10]} /><meshStandardMaterial color="#fff4dc" roughness={0.6} />
      </Part>
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, 0.31, 0.173, BACK + 0.11, 0.022, 0.034, 0.022); hide(o, i); }}>
        <sphereGeometry args={[0.5, 8, 8]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} />
      </Part>
      <Part dep={lvSig} build={(o, i) => { placeS(o, i, 0.31, 0.175, BACK + 0.11, 0.2, 0.2, 1); hide(o, i); }}>
        <planeGeometry args={[1, 1]} /><meshBasicMaterial map={gl} color="#ffc980" transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </Part>
      {/* 銅名牌 */}
      <instancedMesh args={[nameGeo, nameMat, PER_FLOOR]} frustumCulled={false} raycast={() => null}
        ref={(m) => { if (!m) return; for (let i = 0; i < PER_FLOOR; i++) { placeS(O, i, 0, 0.098, BACK + 0.2); O.rotateX(-0.3); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } m.instanceMatrix.needsUpdate = true; }} />
      {/* 天使之翼：喺相框後面 */}
      {info.wings.length > 0 && (
        <Part key={info.wings.length} count={info.wings.length} dep={info.wings.length} build={(o, n) => placeS(o, info.wings[n], 0, PHOTO.cy + 0.02, BACK + 0.009, 0.62, 0.42, 1)}>
          <planeGeometry args={[1, 0.7]} /><WingMat />
        </Part>
      )}

      {hp && (
        <group>
          <mesh position={[hp.x + hp.nx * 0.112, hp.cy, hp.z]} rotation-y={hp.rotY} raycast={() => null}><boxGeometry args={[W, H, 0.004]} /><meshBasicMaterial color="#ffd890" transparent opacity={0.14} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></mesh>
          <Html position={[hp.x + hp.nx * 0.3, hp.cy + 0.38, hp.z]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
            <div className="tip"><b>{hpet ? hpet.name : '空位'}</b><i>#{slotLabel(floor * PER_FLOOR + hov)}</i></div>
          </Html>
        </group>
      )}
    </group>
  );
}

function WingMat() {
  const t = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 90; const g = c.getContext('2d');
    for (let i = 0; i < 7; i++) {
      const a = -0.2 + i * 0.16, len = 36 + i * 9;
      g.save(); g.translate(64, 62); g.rotate(-a - 0.5); g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.ellipse(len / 2, 0, len / 2, 7, 0, 0, 7); g.fill(); g.restore();
      g.save(); g.translate(64, 62); g.rotate(a + Math.PI + 0.5); g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.ellipse(len / 2, 0, len / 2, 7, 0, 0, 7); g.fill(); g.restore();
    }
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
  }, []);
  return <meshBasicMaterial map={t} transparent side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />;
}


/* ---------- 第十九輪：免費小禮物（2D 圖示，相框前小木架，7 日）＋ 付費特別禮物送禮人名（相框旁，30 日） ---------- */
let EMO;
export function emojiTex() {
  if (EMO) return EMO;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '48px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  FREE_LIST.forEach((f, i) => g.fillText(f[2], (i % 8) * 64 + 32, Math.floor(i / 8) * 64 + 34));
  EMO = new THREE.CanvasTexture(c); EMO.colorSpace = THREE.SRGBColorSpace; return EMO;
}
function FreeShelf({ free }) {
  const ref = useRef(), plank = useRef(), n = Math.max(1, free.length);
  const tex = useMemo(() => emojiTex(), []);
  const ls = useMemo(() => [...new Set(free.map((f) => f.l))], [free]);
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const mat = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.08, toneMapped: false });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aUv;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = aUv + uv * vec2(0.125, 0.25);\n#endif');
    };
    return m;
  }, [tex]);
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return;
    const a = new Float32Array(n * 2);
    free.forEach((f, i) => { a[i * 2] = (f.idx % 8) / 8; a[i * 2 + 1] = 1 - (Math.floor(f.idx / 8) + 1) / 4; placeS(O, f.l, (f.k - 2) * 0.062, 0.182, BACK + 0.11, 0.056, 0.056, 1); O.updateMatrix(); m.setMatrixAt(i, O.matrix); });
    for (let i = free.length; i < n; i++) { O.scale.set(0, 0, 0); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }
    geo.setAttribute('aUv', new THREE.InstancedBufferAttribute(a, 2));
    m.count = n; m.instanceMatrix.needsUpdate = true;
    const p = plank.current;
    if (p) { ls.forEach((l, i) => { placeS(O, l, 0, 0.152, BACK + 0.095, 0.33, 0.012, 0.1); O.updateMatrix(); p.setMatrixAt(i, O.matrix); }); p.count = ls.length; p.instanceMatrix.needsUpdate = true; }
  }, [free, n, ls, geo]);
  return (
    <group>
      <instancedMesh key={'p' + n} ref={plank} args={[undefined, undefined, Math.max(1, ls.length)]} frustumCulled={false} raycast={() => null}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#8a5a34" roughness={0.6} /></instancedMesh>
      <instancedMesh key={'e' + n} ref={ref} args={[geo, mat, n]} frustumCulled={false} raycast={() => null} />
    </group>
  );
}
function GiverNames({ names }) {
  const NWID = 512, NHT = 32;
  const st = useMemo(() => { const c = document.createElement('canvas'); c.width = NWID; c.height = NHT * PER_FLOOR; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return { c, tex }; }, []);
  const idx = useMemo(() => names.map((x, i) => (x ? i : -1)).filter((i) => i >= 0), [names]);
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(0.54, 0.034), a = new Float32Array(PER_FLOOR * 2); for (let i = 0; i < PER_FLOOR; i++) a[i * 2 + 1] = 1 - (i + 1) / PER_FLOOR; g.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(a, 2)); return g; }, []);
  const mat = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ map: st.tex, transparent: true, depthWrite: false, toneMapped: false });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aOrigin;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = aOrigin + uv * vec2(1.0, ${(1 / PER_FLOOR).toFixed(6)});\n#endif`);
    };
    return m;
  }, [st]);
  const ref = useRef();
  useLayoutEffect(() => {
    const g = st.c.getContext('2d'); g.clearRect(0, 0, NWID, st.c.height);
    g.font = '600 20px "Noto Sans HK","PingFang HK","Microsoft JhengHei",sans-serif'; g.textBaseline = 'middle';
    names.forEach((nm, i) => {
      if (!nm) return; const y = i * NHT + NHT / 2;
      g.fillStyle = '#ffe9b8'; g.shadowColor = 'rgba(0,0,0,0.65)'; g.shadowBlur = 4;
      g.textAlign = 'right'; g.fillText('♡ ' + nm[0], NWID / 2 - 150, y);
      if (nm[1]) { g.textAlign = 'left'; g.fillText(nm[1] + ' ♡', NWID / 2 + 150, y); }
    });
    st.tex.needsUpdate = true;
    const m = ref.current; if (!m) return;
    for (let i = 0; i < PER_FLOOR; i++) { if (names[i]) placeS(O, i, 0, 0.222, BACK + 0.16); else O.scale.set(0, 0, 0); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }
    m.instanceMatrix.needsUpdate = true;
  }, [names, st, idx]);
  return <instancedMesh ref={ref} args={[geo, mat, PER_FLOOR]} frustumCulled={false} raycast={() => null} />;
}
