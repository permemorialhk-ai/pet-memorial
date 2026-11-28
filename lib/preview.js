'use client';
// 付款前預覽／清單圖示：用同展示櫃一樣嘅零件資料（PROPS、frameParts）同同一段背景 shader，由一個離屏 WebGL 渲染成圖片。
import * as THREE from 'three';
import { PROPS } from '../components/world/Items';
import { propKey, DECO_ITEMS } from './gifts';
import { drawBg } from './bgArt';
import { decoParts } from './decoParts';
import { W, H, PHOTO, FRAME, SHELF_Y, SHELF_W, SHELF_D, SHELF_X, BG_CODE, FRAME_BASE, frameParts, PANEL_VS_ONE, PANEL_FS } from '../components/world/cellStyle';
import { drawPaw } from './paw';

const ITEM_S = 1.12;
const SHAPES = { s: () => new THREE.SphereGeometry(0.5, 14, 10), b: () => new THREE.BoxGeometry(1, 1, 1), c: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 16), k: () => new THREE.ConeGeometry(0.5, 1, 16), o: () => new THREE.TorusGeometry(0.5, 0.16, 8, 20) };
let R, cache = new Map(), imgs = new Map();
const renderer = () => (R ||= (() => { const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.outputColorSpace = THREE.SRGBColorSpace; return r; })());

function addParts(grp, parts, scale = 1, ox = 0, oy = 0, oz = 0, absolute = false) {
  for (const [shape, color, sz, off, o] of parts) {
    const geo = SHAPES[shape](), c = new THREE.Color(color);
    const mat = o?.a ? new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: 0.5, roughness: 0.2, depthWrite: false }) : o?.g ? new THREE.MeshBasicMaterial({ color: c, toneMapped: false }) : new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0.04 });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(ox + off[0] * scale, oy + off[1] * scale, oz + off[2] * scale); m.scale.set(sz[0] * scale, sz[1] * scale, sz[2] * scale);
    if (o?.r) m.rotation.set(o.r[0], o.r[1], o.r[2]);
    grp.add(m);
  }
}
function loadImg(url) {
  if (!url) return Promise.resolve(null);
  if (imgs.has(url)) return imgs.get(url);
  const p = new Promise((res) => { const im = new Image(); if (!url.startsWith('data:')) im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
  imgs.set(url, p); return p;
}
function photoTex(img) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 160; const g = c.getContext('2d');
  if (img) { const k = Math.max(128 / img.width, 160 / img.height), w = img.width * k, h = img.height * k; g.drawImage(img, (128 - w) / 2, (160 - h) / 2, w, h); }
  else { drawPaw(g, 128, 160); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function woodMat() { return new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.7 }); }

/** 圖示：只見項目本身（清單用）。 */
export async function iconOf(giftId, species) {
  const key = 'i|' + giftId + '|' + species; if (cache.has(key)) return cache.get(key);
  const sc = new THREE.Scene(), grp = new THREE.Group(); sc.add(grp);
  sc.add(new THREE.HemisphereLight('#ffffff', '#8a7a62', 1.0)); const d = new THREE.DirectionalLight('#fff4dc', 1.6); d.position.set(0.5, 1, 1); sc.add(d);
    if (FRAME_IDS_SET.has(giftId)) { addFrameOnly(grp, giftId, null); }
  else if (DECO_ITEMS.includes(giftId)) { addFrameOnly(grp, '', null); addDeco(grp, [giftId]); }
  else if (BG_CODE[giftId] != null && giftId !== '') { addBg(grp, giftId, null, 0.8); }
  else if (giftId === 'bundle') { addFrameOnly(grp, 'fr_gold', null); }
  else if (giftId === 'bgm') addParts(grp, PROPS.musicbox, 3, 0, -0.1, 0);
  else if (giftId === 'think') addParts(grp, [['s', '#ffb0c8', [0.07, 0.06, 0.03], [-0.02, 0.09, 0], { g: 1 }], ['s', '#ffb0c8', [0.07, 0.06, 0.03], [0.02, 0.09, 0], { g: 1 }], ['k', '#ffb0c8', [0.1, 0.07, 0.03], [0, 0.04, 0], { g: 1, r: [0, 0, Math.PI] }]], 3, 0, -0.15, 0);
  else { const parts = PROPS[propKey(giftId, species)]; if (parts) addParts(grp, parts, 3.2, 0, -0.18, 0); }
  const url = shoot(sc, (cam) => { if (FRAME_IDS_SET.has(giftId) || giftId === 'bundle') cam.position.set(0, FRAME.h / 2 + 0.03 - 0.0, 0.55); else if (BG_CODE[giftId] != null || DECO_ITEMS.includes(giftId)) cam.position.set(0, H / 2, 0.75); else cam.position.set(0.0, 0.0, 0.7); const ty = FRAME_IDS_SET.has(giftId) || giftId === 'bundle' ? PHOTO.cy : (BG_CODE[giftId] != null || DECO_ITEMS.includes(giftId)) ? H / 2 : 0; cam.position.y = ty; cam.lookAt(0, ty, 0); }, 160, 160);
  cache.set(key, url); return url;
}
const FRAME_IDS_SET = new Set(['fr_wood', 'fr_gold', 'fr_flower', 'fr_star', 'fr_rainbow']);
function addBg(grp, bg, _t, scale = 1) {
  let p;
  if (bg) { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * H / W); drawBg(c.getContext('2d'), c.width, c.height, bg); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; p = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); }
  else { const m = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 1.2 }, uL: { value: 0 } }, vertexShader: PANEL_VS_ONE, fragmentShader: PANEL_FS }); p = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m); }
  p.position.set(0, H / 2, 0); grp.add(p);
}
function addDeco(grp, ids) { addParts(grp, decoParts(ids, { cx: 0, cy: PHOTO.cy, hx: FRAME.w / 2 + 0.012, hy: FRAME.h / 2 + 0.012, top: H - 0.02, hw: W / 2 - 0.04, z: 0.05, k: 0.45 }), 1, 0, 0, 0); }
function addFrameOnly(grp, frame, tex) {
  const fm = new THREE.Mesh(new THREE.BoxGeometry(FRAME.w, FRAME.h, 0.03), new THREE.MeshStandardMaterial({ color: FRAME_BASE[frame] || '#17110c', roughness: 0.45, metalness: 0.15 })); fm.position.set(0, PHOTO.cy, 0.017); grp.add(fm);
  const mat = new THREE.Mesh(new THREE.BoxGeometry(FRAME.w - 0.022, FRAME.h - 0.022, 0.004), new THREE.MeshStandardMaterial({ color: '#fbf7ee', roughness: 0.9 })); mat.position.set(0, PHOTO.cy, 0.033); grp.add(mat);
  const ph = new THREE.Mesh(new THREE.PlaneGeometry(PHOTO.w, PHOTO.h), new THREE.MeshBasicMaterial({ map: tex || photoTex(null), toneMapped: false })); ph.position.set(0, PHOTO.cy, 0.0395); grp.add(ph);
  addParts(grp, frameParts(frame), 1, 0, 0, 0);
}
function shoot(sc, place, w, h) {
  const r = renderer(); r.setSize(w, h, false); r.setPixelRatio(1);
  const cam = new THREE.PerspectiveCamera(32, w / h, 0.02, 20); place(cam);
  r.setClearColor(0x000000, 0); r.render(sc, cam);
  return r.domElement.toDataURL('image/png');
}

/** 預覽：一格展示格（相框＋背景＋放上去嘅項目），套落毛孩相片。opts: { giftId, species, photoUrl, frame, bg, extraGift } */
export async function previewCell({ giftId, species, photoUrl, frame = '', bg = '', by = '', w = 560, h = 440 }) {
  const img = await loadImg(photoUrl), tex = photoTex(img);
  const sc = new THREE.Scene(), grp = new THREE.Group(); sc.add(grp);
  sc.add(new THREE.HemisphereLight('#fff6e6', '#8a7a62', 1.25)); const d = new THREE.DirectionalLight('#fff0d0', 1.5); d.position.set(0.4, 1.2, 1.4); sc.add(d);
  // 專屬配置：預覽項目本身係相框／背景／套餐時，套用佢；否則用毛孩現有嘅
  let fr = frame, bgv = bg, parts = [], decos = [];
  if (FRAME_IDS_SET.has(giftId)) fr = giftId; else if (BG_CODE[giftId] != null && giftId !== '') bgv = giftId;
  else if (DECO_ITEMS.includes(giftId)) decos = [giftId];
  else if (giftId === 'bgm') parts = ['musicbox']; else if (giftId === 'album') parts = ['album']; else if (giftId === 'story') parts = ['story'];
  else if (giftId === 'bundle') { parts = ['musicbox', 'album', 'story', 'candle']; }
  else if (giftId) parts = [propKey(giftId, species)];
  addBg(grp, bgv, null);
  addFrameOnly(grp, fr, tex);
  if (decos.length) addDeco(grp, decos);
  for (const sy of [0, 1]) for (const sd of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(SHELF_W, 0.012, SHELF_D), woodMat()); b.position.set(sd * SHELF_X, SHELF_Y[sy], SHELF_D / 2 + 0.003); grp.add(b); }
  const spots = [[-SHELF_X, SHELF_Y[0]], [SHELF_X, SHELF_Y[0]], [-SHELF_X, SHELF_Y[1]], [SHELF_X, SHELF_Y[1]]];
  parts.forEach((k, n) => { if (PROPS[k]) { const [sx, sy] = spots[n % 4]; addParts(grp, PROPS[k], ITEM_S, sx, sy + 0.006, SHELF_D / 2); } });
  if (by) {   // 付費特別禮物：相框旁邊顯示送禮人名字（同展示櫃一樣）
    const c = document.createElement('canvas'); c.width = 512; c.height = 32; const g = c.getContext('2d');
    g.font = '600 20px "Noto Sans HK","PingFang HK","Microsoft JhengHei",sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#ffe9b8'; g.shadowColor = 'rgba(0,0,0,0.65)'; g.shadowBlur = 4; g.textAlign = 'right'; g.fillText('♡ ' + by, 256 - 150, 16);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.034), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); pl.position.set(0, 0.222, 0.16); grp.add(pl);
  }
  const url = shoot(sc, (cam) => { cam.position.set(0, H / 2, 1.18); cam.lookAt(0, H / 2, 0); }, w, h);
  tex.dispose(); return url;
}
