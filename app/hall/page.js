'use client';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FLOORS, OPEN_FLOORS, unlockNeed, openFloorsOf, FLOOR_INFO, SLOTS_PER_FLOOR, MAX_SLOT, floorOf, giftById, money, slotLabel, quoteOf } from '../../lib/gifts';
import { hkNow, sunTimes, parseTimeParam, weatherFromIcon } from '../../lib/hkEnv';
import { SPAWN, TELEPORTS, STALLS } from '../../components/hall/layout';
import { PLANET } from '../../components/world/CatPlanet';
import { createAudio } from '../../components/world/audio';
import { RoofHud, ScopeOverlay, StarCard, LanternModal, LanternCard } from '../../components/ui/Roof';
import { ROOF } from '../../lib/roof';
import { festivalOf } from '../../lib/season';
import { crowd } from '../../lib/crowd';
import { useLayer } from '../../lib/layers';
import { track, trackEnter } from '../../lib/track';
import { initAccount } from '../../lib/accountClient';
import { AuthModal, BindNote, MyBanner, BindHint } from '../../components/ui/Account';
import { emitShrine, emitNewGift } from '../../lib/shrineBus';
import { COMING_SOON, isLockedGift, SOON } from '../../lib/flags';
import StallCard from '../../components/ui/StallCard';
import { DlcModal, ShopSheet, HubModal, Warp, LeaderboardModal, NoticeModal } from '../../components/ui/Panels';
import { OwnerShop } from '../../components/ui/Shop';
import { PLANETS, SPECIES, planetOf } from '../../lib/planets';
import { onlineCounts } from '../../lib/online';
import { GearMenu, PlayerMenu } from '../../components/ui/Gear';
import BoardModal from '../../components/ui/Board';
import { LaunchBanner, setLaunch, PromoWelcome, useLaunch } from '../../components/ui/Launch';
import PetPanel from '../../components/ui/PetPanel';
import { NameModal, GuideModal } from '../../components/ui/Welcome';
import PayModal from '../../components/ui/PayModal';
import Watercolor, { WcThanks } from '../../components/ui/Watercolor';
import { GmContext, GmLoginModal } from '../../components/ui/gm';
import { ContactModal, GmInbox } from '../../components/ui/Inbox';
import DeskModal from '../../components/ui/Desk';
import SpotlightModal from '../../components/ui/Spotlight';
import { SENS_LEVELS } from '../../lib/touchConfig';
import './hall.css';
import PawImg from '../../components/ui/PawImg';
import { RedeemBox, MyInviteRows } from '../../components/ui/Invite';
import { getInvCode, clearInvCode, uidLocal } from '../../lib/invite';

const HallScene = dynamic(() => import('../../components/HallScene'), { ssr: false });
const TIME_MODES = [['auto', '實時'], ['day', '日間'], ['dusk', '黃昏'], ['night', '夜晚']];
const WEATHER_TEST = { clear: 50, cloudy: 61, rain: 63, storm: 65 };
const ZONE_NAME = { rooftop: '🌈 彩虹天台', hall: '🏛 紀念大廳', promenade: '🌊 海濱長廊', market: '🛍 市集長廊', outdoor: '🌿 紀念島', chapel: '⛪ 寧靜禮拜堂', temple: '🏯 慈愛寶殿', planet: '🐱 喵星' };

function toJpeg(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.82));
    };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('無法讀取相片')); };
    im.src = url;
  });
}
function Joystick({ inputRef }) {
  const base = useRef(null), knob = useRef(null);
  const set = (e) => {
    const r = base.current.getBoundingClientRect();
    let dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
    const m = r.width / 2 - 20, l = Math.hypot(dx, dy); if (l > m) { dx *= m / l; dy *= m / l; }
    knob.current.style.transform = `translate(${dx}px,${dy}px)`; inputRef.current = { x: dx / m, y: -dy / m };
  };
  const reset = () => { if (knob.current) knob.current.style.transform = ''; inputRef.current = { x: 0, y: 0 }; };
  return (
    <div ref={base} className="joy" aria-label="移動搖桿"
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); set(e); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) set(e); }}
      onPointerUp={reset} onPointerCancel={reset} onLostPointerCapture={reset}><div ref={knob} className="joy-knob" /></div>
  );
}

const tpOf = (k) => {
  const t = TELEPORTS[k];
  return { key: Date.now(), x: t.x, z: t.z, rot: k === 'chapel' ? -Math.PI / 2 : k === 'temple' ? Math.PI / 2 : k === 'hall' ? Math.PI / 2 : Math.PI,
    cam: k === 'chapel' ? [5.5, 2.9, 0.8] : k === 'temple' ? [-5.5, 2.9, 0.8] : undefined };
};
// 日期選擇器：只揀年／月，輸出 YYYY.MM（月可留空 → YYYY）
function DateSelect({ value, onChange, min = '' }) {
  const [y = '', m = ''] = String(value || '').split('.');
  const thisY = new Date().getFullYear();
  const minY = parseInt(String(min).slice(0, 4), 10) || 1990;
  const years = []; for (let v = thisY; v >= Math.min(1990, minY); v--) if (v >= minY) years.push(v);
  const set = (ny, nm) => { if (!ny) return onChange(''); onChange([ny, nm].filter(Boolean).join('.')); };
  return (
    <div className="dsel">
      <select aria-label="年" value={y} onChange={(e) => set(e.target.value, m)}><option value="">年</option>{years.map((v) => <option key={v} value={v}>{v}年</option>)}</select>
      <select aria-label="月" value={m} disabled={!y} onChange={(e) => set(y, e.target.value)}><option value="">月</option>{Array.from({ length: 12 }, (_, k) => { const v = String(k + 1).padStart(2, '0'); return <option key={v} value={v}>{k + 1}月</option>; })}</select>
    </div>
  );
}

export default function HallPage() {
  const [floor, setFloor] = useState(0);
  const [place, setPlace] = useState('island');
  const [planetId, setPlanetId] = useState('cat');
  const [planetCounts, setPlanetCounts] = useState(null);
  const [newSpecies, setNewSpecies] = useState('cat');
  const [newBorn, setNewBorn] = useState(''), [newPassed, setNewPassed] = useState(''), [newEpi, setNewEpi] = useState('');
  const [pets, setPets] = useState([]);
  const [gifts, setGifts] = useState([]);
  const [planetPets, setPlanetPets] = useState([]);
  const [summoned, setSummoned] = useState([]), [summon, setSummon] = useState(null);   // R57：召喚自己嘅毛孩上星球
  const [planetTotal, setPlanetTotal] = useState(0);
  const [counts, setCounts] = useState(Array(FLOORS).fill(0));
  const planetView = useMemo(() => (summoned.length ? [...planetPets, ...summoned.filter((x) => !planetPets.some((p) => p.slot === x.slot))] : planetPets), [planetPets, summoned]);
  const openN = useMemo(() => openFloorsOf(counts), [counts]);
  const openNRef = useRef(1); openNRef.current = openN;
  const [demo, setDemo] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [sceneP, setSceneP] = useState(3), [booted, setBooted] = useState(false);   // R47 載入畫面：場景預載進度；入到島之後唔再出現
  useEffect(() => { if (!booted && sceneP >= 100 && loaded) setBooted(true); }, [sceneP, loaded, booted]);
  useEffect(() => { const t = setTimeout(() => setBooted(true), 30000); return () => clearTimeout(t); }, []);   // 保險：最多等 30 秒
  const [err, setErr] = useState('');
  const [inspect, setInspect] = useState(null);       // 立體靈位放大（slot）；鏡頭、介面同步
  const focus = inspect != null && place === 'island' && floorOf(inspect) === floor ? inspect : null;   // 星球／其他場景：只彈出資料面板，鏡頭唔好飛去靈位（否則鏡頭會跑入星球地面）
  const setFocus = () => {};   // 舊版平面卡片頁時代遺留：focus 現由 inspect 推出
  const [by, setBy] = useState('');
  const [busy, setBusy] = useState(false);
  const [pay, setPay] = useState(null);                 // 內嵌付款視窗資料（PaymentIntent）
  const [adding, setAdding] = useState(null);
  const [added, setAdded] = useState(null), [redeemOpen, setRedeemOpen] = useState(false);   // 新增成功畫面／「我的」入面補填邀請碼
  const [newName, setNewName] = useState('');
  const [newPhoto, setNewPhoto] = useState([]);
  const [toast, setToast] = useState('');
  const [lift, setLift] = useState(false);
  const [hub, setHub] = useState(false);
  const [fade, setFade] = useState(false);
  const [timeMode, setTimeModeRaw] = useState('auto');
  const setTimeMode = useCallback((m) => { setTimeModeRaw(m); if (!String(m).startsWith('h:')) { try { localStorage.setItem('pm_time', m); } catch {} } }, []);   // 館內時間：記住喺瀏覽器
  const [clock, setClock] = useState({ label: '--:--', phase: '' });
  const [weather, setWeather] = useState(null);
  const [wxTest, setWxTest] = useState(null);
  const [zone, setZone] = useState({ zone: 'hall', stall: null, rocket: false });
  const [dlc, setDlc] = useState(null);                 // 'chapel' | 'temple' | null
  const [wcOpen, setWcOpen] = useState(false), [wcThanks, setWcThanks] = useState(null);   // R53：水彩產品頁（false｜{slot}）
  const [stallCard, setStallCard] = useState(null);   // R50：攤檔介紹卡 id
  const [shop, setShop] = useState(null);               // stall id | null
  const [launching, setLaunching] = useState(false);
  const launchTo = useRef('cat');
  const [warp, setWarp] = useState({ on: false, text: '' });
  const [teleport, setTeleport] = useState(null);
  const [petCard, setPetCard] = useState(null);
  const [sound, setSound] = useState(false);
  const [mine, setMine] = useState([]);
  const [myOpen, setMyOpen] = useState(false), [myInfo, setMyInfo] = useState({});
  const [lightbox, setLightbox] = useState(null);
  const [decoOpen, setDecoOpen] = useState(false);   // false | 毛孩 slot
  const [launchMode, setLaunchMode] = useState(false);   // FREE_LAUNCH_MODE（伺服器環境變數）
  const [lbOpen, setLbOpen] = useState(false);
  const [lbTab, setLbTab] = useState('lights');
  const [boards, setBoards] = useState(null);
  const [featured, setFeatured] = useState([]);
  const [notices, setNotices] = useState([]);
  const [wishCards, setWishCards] = useState([]), [wishOpen, setWishOpen] = useState(false), [wishText, setWishText] = useState(''), [wishBusy, setWishBusy] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  // 彩虹天台
  const roofApi = useRef({ scope: false, yaw: 0, pitch: 0.75, fov: 26, goto: null, click: null, pickLantern: null, shot: false });
  const [roofStars, setRoofStars] = useState([]), [lanterns, setLanterns] = useState([]), [scopeOn, setScopeOn] = useState(false), [scopeHover, setScopeHover] = useState(null);
  const [starSel, setStarSel] = useState(null), [lanternOpen, setLanternOpen] = useState(false), [lanternRead, setLanternRead] = useState(null);
  const lanOrigin = useRef(new Map());
  const festival = useMemo(() => festivalOf(), []);
  const [showOthers, setShowOthers] = useState(true);
  const [gearOpen, setGearOpen] = useState(false);
  const [online, setOnline] = useState(null);                 // { total, floors[] }：全站同一條公式
  const [nick, setNick] = useState('');
  const [welcome, setWelcome] = useState(null);             // 'name' | 'guide' | null
  const [player, setPlayer] = useState(null);                 // 被點擊嘅其他玩家
  const selfId = useRef(''); const mpApi = useRef(null); const hugAt = useRef(0); const clockOff = useRef(0);
  const petsRef = useRef([]);
  const [gm, setGm] = useState(false);
  const [gmLogin, setGmLogin] = useState(false);
  const gmTitleTap = useRef({ count: 0, at: 0 });
  const [contactOpen, setContactOpen] = useState(false), [inboxOpen, setInboxOpen] = useState(false);
  const [autoGift, setAutoGift] = useState(false);
  const [deskOpen, setDeskOpen] = useState(false), [spotOpen, setSpotOpen] = useState(null), [spot, setSpot] = useState([]);   // 服務台／今日掛念
  const [rev, setRev] = useState(0);
  const [isTouch, setIsTouch] = useState(false);
  const [isDesk, setIsDesk] = useState(false);          // 滑鼠裝置（電腦）：冇操縱桿。觸控電腦／平板（any-pointer:coarse）照手機版顯示
  const [sensIdx, setSensIdx] = useState(1);
  const toastTimer = useRef(), audio = useRef(null), seen = useRef({}), inputRef = useRef({ x: 0, y: 0 });
  const floorRef = useRef(0); floorRef.current = floor;
  petsRef.current = pets.map((p) => p.name).filter(Boolean);
  const placeRef = useRef('island'); placeRef.current = place;
  const say = useCallback((t) => { setToast(t); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 3200); }, []);

  /* ---------- 資料 ---------- */
  const load = useCallback(async (f) => {
    const fl = f ?? floorRef.current; let stale = false;
    try {
      const r = await fetch('/api/state?floor=' + fl, { cache: 'no-store' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.detail || j.error || 'HTTP ' + r.status);
      if (fl !== floorRef.current) { stale = true; return; }   // 舊樓層嘅過期回應：唔好標記「已載入」，否則跨層連結會以為該層冇毛孩
      setPets(j.pets.map((p) => ({ slot: p.slot, name: p.name, photo_url: p.photo_url || undefined, photoUrl: p.photo_url || undefined, born: p.born || p.born_on || undefined, passed: p.passed || p.passed_on || undefined, species: p.species })));
      setGifts(j.gifts); setDemo(!!j.demo); setLaunchMode(!!j.launchFree); setLaunch(j.launch); if (j.counts) setCounts(j.counts); setErr('');
    } catch (e) { setErr('載入失敗：' + (e.message || e)); } finally { if (!stale) setLoaded(true); }
  }, []);
  useEffect(() => {
    setLoaded(false); setPets([]); setGifts([]); load(floor);
    const t = setInterval(() => load(floor), focus != null ? 4000 : 15000);
    return () => clearInterval(t);
  }, [floor, load, focus != null]); // eslint-disable-line
  const loadBoard = useCallback(() => fetch('/api/leaderboard', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j.boards) { setBoards(j.boards); setFeatured(j.today ? [j.today] : []); } }).catch(() => {}), []);
  useEffect(() => { loadBoard(); const t = setInterval(loadBoard, 30000); return () => clearInterval(t); }, [loadBoard]);
  const loadWish = useCallback(() => fetch('/api/wishcards', { cache: 'no-store' }).then((r) => r.json()).then((j) => j.cards && setWishCards(j.cards)).catch(() => {}), []);
  const hangWish = async () => {
    const text = wishText.trim(); if (!text || wishBusy) return; setWishBusy(true);
    try { const r = await fetch('/api/wishcards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, by }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error || '失敗'); setWishText(''); setWishOpen(false); say('🌳 心願卡已掛上思念樹'); loadWish(); }
    catch (e) { say(String(e.message || e)); } finally { setWishBusy(false); }
  };
  const loadNotices = useCallback(() => fetch('/api/notice', { cache: 'no-store' }).then((r) => r.json()).then((j) => j.notices && setNotices(j.notices)).catch(() => {}), []);
  useEffect(() => { loadNotices(); const t = setInterval(loadNotices, 60000); return () => clearInterval(t); }, [loadNotices]);
  useEffect(() => { loadWish(); const t = setInterval(loadWish, 90000); return () => clearInterval(t); }, [loadWish]);
  /* ---------- 在線人數：用伺服器時間校正後，所有人以同一條公式計算 ---------- */
  useEffect(() => {
    let dead = false;
    const calc = () => !dead && setOnline(onlineCounts(Date.now() + clockOff.current, openNRef.current));
    fetch('/api/online', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j.now) clockOff.current = j.now - Date.now(); }).catch(() => {}).finally(calc);
    const iv = setInterval(calc, 5000); const rs = setInterval(() => fetch('/api/online', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j.now) clockOff.current = j.now - Date.now(); }).catch(() => {}), 120000);
    return () => { dead = true; clearInterval(iv); clearInterval(rs); };
  }, []);
  useEffect(() => {
    try {
      selfId.current = sessionStorage.getItem('pm_id') || ''; if (!selfId.current) { selfId.current = Math.random().toString(36).slice(2, 10); sessionStorage.setItem('pm_id', selfId.current); }
      const nm = localStorage.getItem('pm_name');
      if (nm) { setNick(nm); if (!localStorage.getItem('pm_guided')) setWelcome('guide'); } else setWelcome('name');
      const sh = localStorage.getItem('pm_others'); if (sh === '0') setShowOthers(false);
    } catch { selfId.current = Math.random().toString(36).slice(2, 10); setNick('訪客'); }
  }, []);
  const nameDone = (v) => { saveNick(v); let g = false; try { g = !!localStorage.getItem('pm_guided'); } catch {} setWelcome(g ? null : 'guide'); };
  const lp = useLaunch();
  useEffect(() => { if (!lp.on || welcome !== null || !nick) return; try { if (localStorage.getItem('pm_promo_seen')) return; } catch { return; } setWelcome('promo'); }, [lp.on, welcome, nick]);   // 第一次入島（每部裝置一次）
  const guideDone = () => { try { localStorage.setItem('pm_guided', '1'); } catch {} setWelcome(null); };
  const saveNick = (v) => { setNick(v); try { localStorage.setItem('pm_name', v); } catch {} };
  const toggleOthers = () => { const v = !showOthers; setShowOthers(v); try { localStorage.setItem('pm_others', v ? '1' : '0'); } catch {} };
  // 送上擁抱：只係對方頭頂彈出一句說話，唔會影響任何角色嘅行動
  const [hugNear, setHugNear] = useState(null);
  const doHug = (target) => {
    if (!target) return; const n = Date.now(); if (n - hugAt.current < 3000) { say('🤍 請稍等一下，再送出下一個擁抱'); return; }
    hugAt.current = n;
    if (target.npc != null) crowd.say('npc' + target.npc, `🤗 ${nick || '訪客'} 送你一個擁抱`);
    else mpApi.current?.hug(target);
  };
  const sendHug = () => { if (!player) return; doHug(player); setPlayer(null); };
  const mp = useMemo(() => (place === 'island' && nick && selfId.current ? { room: 'island-' + floor, selfId: selfId.current, name: nick.trim().slice(0, 10) || '訪客', api: mpApi, onPick: doHug, onToast: say } : null), [place, floor, nick, say]); // eslint-disable-line
  /* ---------- GM 管理員：左上角標題 4 秒內連點 10 下 ---------- */
  const onGmTitleTap = () => {
    const now = Date.now();
    const state = gmTitleTap.current;
    state.count = now - state.at > 4000 ? 1 : state.count + 1;
    state.at = now;
    if (state.count >= 10) {
      state.count = 0;
      setGmLogin(true);
    }
  };

  const gmRun = useCallback(async (action, payload = {}) => {
    try {
      const r = await fetch('/api/gm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...payload }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { if (r.status === 401 || r.status === 403 || r.status === 429) { setGm(false) } throw new Error(j.error || 'HTTP ' + r.status); }
      say('🛡 已永久刪除');
      if (action === 'deletePet') { setInspect(null); setFocus(null); }
      load(); loadBoard(); loadNotices(); setRev((n) => n + 1);
      return true;
    } catch (e) { say('GM 操作失敗：' + (e.message || e)); return false; }
  }, [say, load, loadBoard, loadNotices]);
  const gmLoginDo = useCallback(async (password) => {
    try {
      const r = await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'login', password }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.gm) return { ok: false, error: j.error || '登入失敗' };
      setGm(true); setGmLogin(false); setGearOpen(false);
      say('GM 模式已啟用'); return { ok: true };
    } catch (e) { return { ok: false, error: String(e?.message || e) }; }
  }, [say]);
  const gmLogout = async () => {
    try { await fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logout' }) }); } catch {}
    setGm(false); say('已登出 GM 模式');
  };
  useEffect(() => {
    fetch('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'me' }), cache: 'no-store' })
      .then((r) => r.json()).then((j) => setGm(!!j.gm)).catch(() => setGm(false));
    const noZoom = (e) => e.preventDefault();                       // iOS Safari：禁止兩指開合放大整個網頁
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((t) => document.addEventListener(t, noZoom, { passive: false }));
    setIsTouch(!!window.matchMedia?.('(pointer: coarse)').matches);
    setIsDesk(!!window.matchMedia?.('(pointer: fine)').matches && !window.matchMedia?.('(any-pointer: coarse)').matches);
    try { const v = parseInt(localStorage.getItem('pm_sens'), 10); if (v >= 0 && v < SENS_LEVELS.length) setSensIdx(v); } catch {}
    return () => { ['gesturestart', 'gesturechange', 'gestureend'].forEach((t) => document.removeEventListener(t, noZoom)); };
  // eslint-disable-next-line
  }, []);
  const setSens = (n) => { setSensIdx(n); try { localStorage.setItem('pm_sens', String(n)); } catch {} };
  const loadPlanet = useCallback((id) => fetch('/api/planet?species=' + planetOf(id).species, { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (j.pets) { setPlanetPets(j.pets); setPlanetTotal(j.total ?? j.pets.length); } }).catch(() => {}), []);
  useEffect(() => { setSummoned([]); setSummon(null); if (place !== 'planet') return; setPlanetPets([]); loadPlanet(planetId); const t = setInterval(() => loadPlanet(planetId), 12000); return () => clearInterval(t); }, [place, planetId, loadPlanet]);
  useEffect(() => { if (!hub) return; fetch('/api/planet?summary=1', { cache: 'no-store' }).then((r) => r.json()).then((j) => j.counts && setPlanetCounts(j.counts)).catch(() => {}); }, [hub]);
  useEffect(() => { try { setBy(localStorage.getItem('pm_by') || ''); setMine(JSON.parse(localStorage.getItem('pm_mine') || '[]')); } catch {} }, []);
  const [authOpen, setAuthOpen] = useState(false), [bindHint, setBindHint] = useState(false);
  useLayer(authOpen, () => setAuthOpen(false), 'auth');
  useEffect(() => { initAccount(); const on = (e) => { try { setMine(JSON.parse(localStorage.getItem('pm_mine') || '[]')); } catch {} const d = e.detail || {}; const n = (d.bound?.length || 0) + (d.restored?.length || 0); if (n) say(d.bound?.length ? `✅ 已綁定帳戶，${d.bound.length} 隻毛孩已保障` : `✅ 已登入，已還原 ${d.restored.length} 隻毛孩嘅管理權`); }; window.addEventListener('pm-account-synced', on); return () => window.removeEventListener('pm-account-synced', on); }, []);   // eslint-disable-line  R67：可選登入
  useEffect(() => { trackEnter(); }, []);                                    // R67：入島（每個分頁一次；來源／分享連結新訪客）
  const addingOn = !!adding; useEffect(() => { if (addingOn) track('add_pet_start', { slot: adding?.slot ?? null }); }, [addingOn]);   // eslint-disable-line  R67：開始新增毛孩
  const remember = (s) => setMine((m) => { const n = [s, ...m.filter((x) => x !== s)].slice(0, 6); try { localStorage.setItem('pm_mine', JSON.stringify(n)); } catch {} return n; });

  /* ---------- 教堂／廟宇供奉相架：訪客揀咗（撳開靈位／聚焦）邊隻毛孩，就供奉邊隻 ---------- */
  const [shown, setShown] = useState(null);
  const pickSlot = inspect != null ? inspect : focus;
  useEffect(() => {
    let slot = pickSlot;
    if (slot == null) { try { const v = localStorage.getItem('pm_shown'); if (v != null && !shown) slot = parseInt(v, 10); } catch {} }
    if (slot == null || Number.isNaN(slot) || (shown && shown.slot === slot)) return;
    let dead = false;
    fetch('/api/pet?slot=' + slot).then((r) => r.json()).then((j) => {
      if (dead || !j.pet) return;
      setShown({ slot: j.pet.slot, name: j.pet.name, photoUrl: j.pet.photo_url || undefined });
      try { localStorage.setItem('pm_shown', String(j.pet.slot)); } catch {}
    }).catch(() => {});
    return () => { dead = true; };
  }, [pickSlot]); // eslint-disable-line react-hooks/exhaustive-deps
  const showcase = shown;

  /* ---------- 天氣／時間（保留自大廳版）---------- */
  useEffect(() => {
    const q = new URLSearchParams(location.search), w = q.get('weather'), t = q.get('time');
    if (w && WEATHER_TEST[w]) setWxTest(weatherFromIcon(WEATHER_TEST[w]));
    if (t && ['day', 'dusk', 'night'].includes(t)) setTimeModeRaw(t); else if (parseTimeParam(t) != null) setTimeModeRaw('h:' + parseTimeParam(t));
    else { try { const s = localStorage.getItem('pm_time'); if (['auto', 'day', 'dusk', 'night'].includes(s)) setTimeModeRaw(s); } catch {} }
    let dead = false;
    const go = () => fetch('/api/weather').then((r) => r.json()).then((j) => { if (!dead && j.ok) setWeather(j); }).catch(() => {});
    go(); const iv = setInterval(go, 10 * 60e3);
    return () => { dead = true; clearInterval(iv); };
  }, []);
  const hourOverride = useMemo(() => {
    if (timeMode === 'auto') return null;
    if (timeMode.startsWith('h:')) return Number(timeMode.slice(2));
    const { sunset } = sunTimes(hkNow().doy);
    return timeMode === 'day' ? 12.5 : timeMode === 'dusk' ? sunset - 0.25 : 22.5;
  }, [timeMode]);
  const wx = wxTest || weather;
  const onClock = useCallback((label, env) => {
    const phase = env.wNight > 0.55 ? '🌙 夜晚' : env.wDusk > 0.35 ? '🌇 黃昏' : '☀️ 日間';
    setClock((c) => (c.label === label && c.phase === phase ? c : { label, phase }));
  }, []);

  /* ---------- 網址參數：付款回來 / QR 編號 / 測試用傳送 ---------- */
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (!q.get('paid')) return;
    const pid = q.get('payment_intent');                  // 3D Secure / 銀行驗證後由 Stripe 帶返嚟
    const failed = q.get('redirect_status') === 'failed' || q.get('gift') === 'cancel', gid = q.get('gid'), sl = parseInt(q.get('id'), 10) - 1;
    if (pid && !failed) fetch('/api/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: pid }) }).catch(() => {});
    ['paid', 'payment_intent', 'payment_intent_client_secret', 'redirect_status', 'gift', 'gid'].forEach((k) => q.delete(k));   // 清走付款參數，重新整理唔會重複處理
    try { history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '')); } catch {}
    if (failed) { say('付款未完成，已返回禮物彈窗'); setAutoGift(true); return; }   // R65：付款取消／失敗 → 返回嗰個靈位嘅禮物彈窗
    say('✅ 付款成功，禮物稍後會出現'); const ts = [3000, 7000, 12000].map((ms) => setTimeout(() => load(), ms));
    if (gid && giftById(gid) && sl >= 0) ts.push(setTimeout(() => emitNewGift(sl, gid), 600));   // R65：返回靈位，播新禮物動畫
    return () => ts.forEach(clearTimeout);
  }, [load, say]);
  const pendingId = useRef(null);
  useEffect(() => {                                       // 付款後回復：座標、視角、所在樓層同打開緊嘅靈位
    let r = null; try { r = JSON.parse(sessionStorage.getItem('pm_resume') || 'null'); } catch {}
    if (!r || Date.now() - r.ts > 30 * 60 * 1000) { clearResume(); return; }
    if (typeof r.x === 'number' && typeof r.z === 'number') {
      if (r.floor !== floorRef.current) setFloor(r.floor);
      setTeleport({ key: Date.now(), x: r.x, z: r.z, rot: Math.PI / 2, cam: r.cam || undefined });
      if (r.inspect != null) pendingId.current = r.inspect;
    }
    clearResume();
    // eslint-disable-next-line
  }, []);
  useEffect(() => {
    const q = new URLSearchParams(location.search), n = parseInt(q.get('id'), 10) - 1;
    if (n >= 0 && n <= MAX_SLOT) { pendingId.current = n; setFloor(floorOf(n)); }
    const go = q.get('go');
    if (go && PLANETS.some((p) => p.id === go)) jump(go);
    else if (go && TELEPORTS[go]) setTeleport(tpOf(go));
    // eslint-disable-next-line
  }, []);
  useEffect(() => {
    const n = pendingId.current; if (n == null || !loaded || floorOf(n) !== floor) return;
    pendingId.current = null;
    if (pets.some((p) => p.slot === n)) setInspect(n); else say(`編號 ${slotLabel(n)} 暫時未有毛孩資料`);
  }, [loaded, pets, floor, say]);

  /* ---------- 聲音 ---------- */
  useEffect(() => () => audio.current?.dispose(), []);
  // 靈位音樂盒播放時：大廳背景音樂淡出（約 1 秒），離開後淡入（約 2 秒）
  useEffect(() => { const f = (e) => audio.current?.duck(!!e.detail?.on); window.addEventListener('pm-musicbox', f); return () => window.removeEventListener('pm-musicbox', f); }, []);
  useEffect(() => { audio.current?.setZone(place === 'planet' ? 'planet' : place === 'rooftop' ? 'rooftop' : zone.zone); }, [zone.zone, place, sound]);
  const toggleSound = () => { if (!audio.current) audio.current = createAudio(); const v = !sound; audio.current.setOn(v); audio.current.setZone(place === 'planet' ? 'planet' : place === 'rooftop' ? 'rooftop' : zone.zone); setSound(v); };

  /* ---------- 區域事件：禮拜堂／廟宇、攤位、火箭 ---------- */
  const onZone = useCallback((z) => setZone(z), []);
  useEffect(() => {
    if (place !== 'island') return;
    if (zone.zone !== 'chapel' && zone.zone !== 'temple') { seen.current.chapel = seen.current.temple = false; }
    if (zone.stall) { if (seen.current.stall !== zone.stall) { seen.current.stall = zone.stall; if (!COMING_SOON.stalls) setShop(zone.stall); else setStallCard(zone.stall); } }
    else { seen.current.stall = null; setShop(null); setStallCard(null); }
  }, [zone, place, say]);

  /* ---------- 展示櫃 ---------- */
  const current = pets.find((p) => p.slot === focus);
  const onFocus = useCallback((slot) => {
    if (inspect != null) return;              // 已打開靈位：唔再接受撳其他靈位
    const p = pets.find((x) => x.slot === slot);
    if (p) { setInspect(slot); setLift(false); } else setAdding({ slot });
  }, [pets, inspect]);
  const goSlot = useCallback((slot) => {                 // 近距離 3D 觀看：同層直接飛近，跨層先換樓層
    setInspect(null); setLbOpen(false);
    if (placeRef.current !== 'island' || floorOf(slot) === floorRef.current) { setInspect(slot); return; }   // R57：喺星球／其他地方都可以直接打開靈位資料
    pendingId.current = slot; setFloor(floorOf(slot)); setTeleport({ key: Date.now(), x: SPAWN.x, z: SPAWN.z, rot: Math.PI / 2 });
  }, []);
  // 開幕免費橫額：撳落打開禮物彈窗（自己嘅毛孩優先，否則同層第一位毛孩）
  const openGiftShop = useCallback(() => {
    const slot = mine[0] ?? pets.find((p) => floorOf(p.slot) === floorRef.current)?.slot ?? pets[0]?.slot;
    if (slot == null) { say('未有毛孩可以送禮物，先新增一位毛孩啦'); return; }
    setAutoGift(true); goSlot(slot);
  }, [mine, pets, goSlot, say]);
  const stepSlot = useCallback((dir) => {                // 左右箭嘴：去同層隔籬一格靈位，鏡頭平移
    const list = pets.filter((p) => floorOf(p.slot) === floorRef.current).map((p) => p.slot).sort((a, b) => a - b);
    if (list.length < 2) return; const i = list.indexOf(inspectRef.current), n = list[(i + dir + list.length) % list.length]; setInspect(n);
  }, [pets]);
  const stepRef = useRef(null); stepRef.current = stepSlot;
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') { setFocus(null); setInspect(null); setLbOpen(false); setDecoOpen(false); setNoticeOpen(false); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);

  function goFloor(f) {
    setLift(false); if (f === floor || f >= openN) return;
    setFade(true);
    setTimeout(() => { setFloor(f); setFocus(null); setTeleport({ key: Date.now(), x: SPAWN.x, z: SPAWN.z, rot: Math.PI / 2 }); }, 650);
    setTimeout(() => { setFade(false); say(`${FLOOR_INFO[f].n} · ${FLOOR_INFO[f].name}`); }, 1500);
  }
  /* ---------- 彩虹天台 ---------- */
  const loadLanterns = useCallback(() => fetch('/api/lanterns', { cache: 'no-store' }).then((r) => r.json()).then((j) => j.lanterns && setLanterns(j.lanterns.map((l) => ({ ...l, ...(lanOrigin.current.get(l.id) || {}) })))).catch(() => {}), []);
  useEffect(() => {
    if (place !== 'rooftop') return;
    fetch('/api/stars', { cache: 'no-store' }).then((r) => r.json()).then((j) => j.stars && setRoofStars(j.stars)).catch(() => {});
    loadLanterns(); const t = setInterval(loadLanterns, 30000); return () => clearInterval(t);
  }, [place, loadLanterns]);
  useEffect(() => { roofApi.current.scope = scopeOn; }, [scopeOn]);
  function goRoof() {
    if (COMING_SOON.roof) { say('🌈 天台・即將開放'); return; }
    setHub(false); setLift(false); setFocus(null); setInspect(null); setFade(true);
    setTimeout(() => { setScopeOn(false); setPlace('rooftop'); setTeleport({ key: Date.now(), x: ROOF.spawn.x, z: ROOF.spawn.z, rot: Math.PI }); }, 650);
    setTimeout(() => { setFade(false); say('🌈 彩虹天台 · 用望遠鏡搵你嘅星'); }, 1500);
  }
  useEffect(() => { try { if (!COMING_SOON.roof && new URLSearchParams(location.search).get('roof') === '1') { setPlace('rooftop'); setTeleport({ key: Date.now(), x: ROOF.spawn.x, z: ROOF.spawn.z, rot: Math.PI }); } } catch {} }, []);   // 網址 ?roof=1 直達天台
  function leaveRoof() {
    setFade(true);
    setTimeout(() => { setScopeOn(false); setPlace('island'); setTeleport(tpOf('hall')); }, 650);
    setTimeout(() => { setFade(false); }, 1500);
  }
  async function launchFree(text) {
    setBusy(true);
    try {
      const r = await fetch('/api/lanterns', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, by: by.trim() || '訪客' }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.detail || j.error || 'HTTP ' + r.status);
      const a = window.__hall?.pos, l = { ...j.lantern, at: Date.now(), ox: a ? a.x : 0, oz: a ? a.z - 1 : 5 };
      lanOrigin.current.set(l.id, { ox: l.ox, oz: l.oz, at: l.at }); setLanterns((ls) => [l, ...ls.filter((x) => x.id !== l.id)]); setLanternOpen(false); say('🏮 天燈放飛咗，願牠收到你嘅說話');
    } catch (e) { say('放天燈失敗：' + (e.message || e)); } finally { setBusy(false); }
  }
  async function launchPaid(slot, text) { await buy(slot, 'skylantern', text); setLanternOpen(false); setTimeout(loadLanterns, 700); }
  const onRoofShot = useCallback((url) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const fs = Math.round(img.width / 30); g.font = `700 ${fs}px sans-serif`; g.textAlign = 'right'; g.fillStyle = '#fff'; g.shadowColor = '#000a'; g.shadowBlur = 8; g.fillText('🌈 毛孩紀念島 · 彩虹橋', img.width - fs, img.height - fs);
      c.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'rainbow-bridge.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); say('📸 打卡相已儲存'); });
    };
    img.src = url;
  }, [say]);
  const onStarPick = useCallback((s) => setStarSel(s), []);
  const onLanternPick = useCallback((l) => setLanternRead(l), []);
  const openScope = useCallback(() => setScopeOn(true), []);

  /* 「我的」：1 隻直接去靈位放大；多隻先彈清單（相片同名字逐隻向伺服器攞） */
  /* 移除已被刪除嘅毛孩：由「我的」同本地記錄清走（連主人鑰匙） */
  const dropMine = useCallback((slots) => {
    if (!slots.length) return;
    setMine((m) => { const n = m.filter((x) => !slots.includes(x)); try { localStorage.setItem('pm_mine', JSON.stringify(n)); slots.forEach((x) => localStorage.removeItem('pm_key_' + x)); } catch {} return n; });
    setMyInfo((m) => { const n = { ...m }; slots.forEach((x) => delete n[x]); return n; });
  }, []);
  const REMOVED = '呢個紀念位已被移除，如有疑問請聯絡 support@petmemorialisland.com';
  const checkMine = useCallback(async (slots) => {          // 每次都向伺服器重新讀取：只有 404 先當作已刪除（網絡出錯唔會誤刪）
    const res = await Promise.all(slots.map((sl) => fetch('/api/pet?slot=' + sl, { cache: 'no-store' }).then(async (r) => (r.status === 404 ? { sl, gone: true } : r.ok ? { sl, pet: (await r.json()).pet } : { sl, unknown: true })).catch(() => ({ sl, unknown: true }))));
    const gone = res.filter((x) => x.gone).map((x) => x.sl);
    dropMine(gone);
    return { res, gone };
  }, [dropMine]);
  async function onMine() {
    setGearOpen(false);
    const wasOpen = myOpen; setMyOpen(false);
    const { res, gone } = await checkMine(mine);
    if (gone.length) say(REMOVED);
    const alive = res.filter((x) => !x.gone);
    if (!alive.length) return;
    alive.forEach((x) => { if (x.pet) setMyInfo((m) => ({ ...m, [x.sl]: x.pet })); });
    if (!wasOpen) setMyOpen(true);
  }
  async function summonMine() {                           // 「我的」→ 召喚：自己嘅毛孩由天上降落喺身邊
    setMyOpen(false);
    const { res, gone } = await checkMine(mine); if (gone.length) say(REMOVED);
    const list = res.filter((x) => x.pet).map((x) => ({ slot: x.sl, name: x.pet.name, photo_url: x.pet.photo_url || null }));
    if (!list.length) return say('暫時未能召喚，請稍後再試');
    setSummoned(list); setSummon({ key: Date.now(), slots: list.map((x) => x.slot) }); say('🐾 已召喚 ' + list.map((x) => x.name).join('、') + ' 嚟到身邊');
  }
  async function goMine(sl) {                              // 「我的」清單撳一隻：先確認仲存在
    setMyOpen(false);
    const { gone } = await checkMine([sl]);
    if (gone.length) { say(REMOVED); return; }
    goSlot(sl);
  }
  function goFloorHub(i) {                                // 傳送塔揀樓層：唔同層→換層；同層→返大廳
    setHub(false);
    if (placeRef.current !== 'island') { setFloor(i); jump('island', 'hall'); return; }
    if (i === floor) { goPlace('hall'); return; }
    goFloor(i);
  }

  function goPlace(k) {
    setHub(false); setFocus(null);
    if (!TELEPORTS[k]) return;
    if (placeRef.current !== 'island') { jump('island', k); return; }
    if (floor !== 0 && k !== 'hall') { setFloor(0); }
    setTeleport(tpOf(k));
  }

  /* ---------- 傳送塔：火箭 → 動物星球 ---------- */
  const jump = useCallback((to, spot) => {
    const isPlanet = to !== 'island';
    setWarp({ on: true, text: isPlanet ? `正在前往${planetOf(to).name}…` : '正在返回地球…' });
    setTimeout(() => {
      setFocus(null); setLaunching(false); setDlc(null); setShop(null); setHub(false);
      if (isPlanet) { setPlanetId(to); setPlace('planet'); setTeleport({ key: Date.now(), x: PLANET.spawn.x, z: PLANET.spawn.z, rot: Math.PI }); }
      else { setPlace('island'); setTeleport({ ...tpOf(spot || 'rocket'), key: Date.now() }); }
      setTimeout(() => setWarp({ on: false, text: '' }), 700);
    }, 1700);
  }, []);
  const choosePlanet = (id) => {
    setHub(false);
    if (placeRef.current === 'planet') return jump(id);       // 星球之間直接跳躍
    launchTo.current = id; setDlc(null); setShop(null); setLaunching(true); say(`🚀 發射！目的地：${planetOf(id).emoji}${planetOf(id).name}`);
  };
  const onLaunchDone = useCallback(() => jump(launchTo.current), [jump]);

  /* ---------- 付款前記低位置／視角／所在靈位；跳轉返嚟（3D Secure、微信支付、支付寶）或頁面被系統重載後自動回復 ---------- */
  const inspectRef = useRef(null); inspectRef.current = inspect;
  const payRef = useRef(null); payRef.current = pay;
  const saveResume = useCallback(() => {
    try {
      const h = window.__hall; if (!h || placeRef.current !== 'island') return;
      const c = h.controls?.current?.object?.position, p = h.pos;
      sessionStorage.setItem('pm_resume', JSON.stringify({
        x: p.x, z: p.z, cam: c ? [c.x - p.x, c.y, c.z - p.z] : null, floor: floorRef.current, inspect: inspectRef.current, ts: Date.now(),
      }));
    } catch {}
  }, []);
  const clearResume = () => { try { sessionStorage.removeItem('pm_resume'); } catch {} };
  /* R65：彈窗層級＝瀏覽器 history（上一頁／左掃只退一層；退晒先離開靈位） */
  useLayer(inspect != null, () => setInspect(null), inspect != null ? 'pet-' + slotLabel(inspect) : 'pet');
  useLayer(decoOpen !== false, () => setDecoOpen(false), 'deco');
  useLayer(!!pay, () => { setPay(null); clearResume(); }, 'pay');
  useEffect(() => {                                       // 切去銀行／錢包 App 時頁面可能被系統回收，所以隱藏前再存一次
    const f = () => { if (payRef.current) saveResume(); };
    addEventListener('pagehide', f); document.addEventListener('visibilitychange', f);
    return () => { removeEventListener('pagehide', f); document.removeEventListener('visibilitychange', f); };
  }, [saveResume]);

  /* ---------- 今日掛念 ---------- */
  const loadSpot = useCallback(() => fetch('/api/spotlight', { cache: 'no-store' }).then((r) => r.json()).then((j) => setSpot(j.today || [])).catch(() => {}), []);
  useEffect(() => { loadSpot(); const t = setInterval(loadSpot, 5 * 60e3); return () => clearInterval(t); }, [loadSpot]);
  async function bookSpot({ slot, day, message }) {
    if (busy) return { error: '處理中，請稍等' };
    const name = by.trim() || '訪客'; try { localStorage.setItem('pm_by', name); } catch {}
    setBusy(true);
    try {
      const asGm = gm;
      const r = await fetch('/api/spotlight', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot, day, message, by: name }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { if (asGm && (r.status === 401 || r.status === 403)) { setGm(false) } return { error: j.detail || j.error || 'HTTP ' + r.status }; }
      if (j.demo) { await loadSpot(); say('已預訂今日掛念'); return { ok: true }; }
      if (!j.clientSecret) return { error: j.detail || j.error || 'no clientSecret' };
      saveResume(); setPay({ ...j, slot, gift: 'spotlight' }); return { ok: true };
    } catch (e) { return { error: '無法建立付款：' + (e.message || e) }; } finally { setBusy(false); }
  }

  /* ---------- 購買 ---------- */
  async function buy(slot, giftId, wish, opts) {
    if (isLockedGift(giftId) && !gm) { say('即將開放'); return; }
    if (busy || slot == null) return;
    const name = by.trim() || '訪客'; try { localStorage.setItem('pm_by', name); } catch {}
    setBusy(true);
    try {
      const asGm = gm;                  // 只用作登入狀態提示；免費權限由伺服器驗證 HttpOnly Cookie
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot, gift: giftId, by: name, wish, dev: uidLocal(), ...(opts?.keep ? { keep: true } : {}) }) });
      const j = await r.json();
      if (r.status === 429) { say(j.detail || '今日已試咗好多件，聽日再嚟 🐾'); setBusy(false); return; }
      if (r.status === 401 || r.status === 403) { if (asGm) { setGm(false) } throw new Error(j.detail || j.error); }
      if (j.demo) { await load(); loadBoard(); confirmBubble(slot, giftId); afterGift(slot, giftId); if (!j.trial && !j.gmFree) setBindHint(true); say(j.trial ? '已開始免費試用「' + giftById(giftId).name + '」' : '已為牠送上 ' + giftById(giftId).name); setBusy(false); return true; }
      if (!j.clientSecret) throw new Error(j.detail || j.error || 'no clientSecret');
      saveResume();                                       // 記低而家嘅位置同視角
      setPay({ ...j, slot, gift: giftId });               // 開啟內嵌付款視窗（不再跳轉 Stripe 頁面）
    } catch (e) { say('無法建立付款：' + (e.message || e)); }
    setBusy(false);
  }
  // R65：送出／試用／付款成功之後：關晒所有彈窗、返回靈位、鏡頭對準新禮物、閃光＋彈出動畫、頭頂一句
  const afterGift = (slot, giftId) => {
    setDecoOpen(false); setPay(null); emitShrine('closeall');
    if (inspectRef.current !== slot && placeRef.current === 'island' && floorOf(slot) === floorRef.current) setInspect(slot);
    setTimeout(() => emitNewGift(slot, giftId), 450);
  };
  const confirmBubble = (slot, giftId) => { const nm = pets.find((x) => x.slot === slot)?.name || '牠'; crowd.say('self', `已為 ${nm} 送上 ${giftById(giftId)?.name || '禮物'}`, 3000); };
  async function onPaid(pi) {
    const p = pay; setPay(null); clearResume();            // 無跳轉：位置同視角原封不動
    if (p?.wc) { setWcOpen(false); setWcThanks(p.order_no || ' '); try { await fetch('/api/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: pi.id }) }); } catch {} return; }   // R53：水彩訂單
    say('✅ 付款成功，正在為牠獻上 ' + (p?.name || '禮物')); if (p?.slot != null && p?.gift) confirmBubble(p.slot, p.gift); setBindHint(true);   // R67：付款後細字提議綁定
    try { await fetch('/api/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: pi.id }) }); } catch {}
    if (p?.slot != null && giftById(p?.gift)) afterGift(p.slot, p.gift);
    await load(); loadBoard(); loadLanterns(); loadSpot();
    [3000, 8000].forEach((ms) => setTimeout(() => { load(); loadBoard(); loadSpot(); }, ms));   // webhook 保底：延遲再同步
  }
  async function addPet() {
    const name = newName.trim(); if (!name) return say('請先輸入毛孩名字');
    if (newBorn && newPassed && newPassed < newBorn) return say('離開年月不可早於出生年月');
    setBusy(true);
    try {
      const r = await fetch('/api/pets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot: adding.slot, name, photos: newPhoto, species: newSpecies, born: newBorn, passed: newPassed, epitaph: newEpi, owner: (nick || '').trim() }) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 409 && j.error === 'floor closed') { say('呢層未開放，請去已開放嘅樓層'); setAdding(null); setBusy(false); return; }
      if (r.status === 409 && j.error === 'slot taken') { say('呢個位啱啱有毛孩入住，請揀另一個位'); setAdding(null); await load(); setBusy(false); return; }   // 撞位：關閉表單、刷新，請用戶行去另一個空位再撳
      if (!r.ok) { console.error('[addPet]', r.status, j); throw new Error('save failed'); }
      const s = adding.slot; try { if (j.ownerKey) localStorage.setItem('pm_key_' + s, j.ownerKey); } catch {} remember(s); track('add_pet_success', { slot: s }); setAdding(null); if (floorOf(s) !== floorRef.current) goSlot(s); setNewName(''); setNewPhoto([]); setNewBorn(''); setNewPassed(''); setNewEpi(''); await load();
      let rewarded = false;   // 被邀請人：兌換邀請（?r= 或 /i/ 連結記低嘅邀請碼）→ 雙方各解鎖一個限定背景
      try { if (!localStorage.getItem('pm_first_at')) localStorage.setItem('pm_first_at', String(Date.now())); const c = getInvCode(); if (c && j.ownerKey) { const rr = await fetch('/api/invite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'redeem', code: c, uid: uidLocal(), slot: s, key: j.ownerKey }) }).then((x) => x.json()).catch(() => ({})); if (rr.ok || ['used', 'self', 'nocode'].includes(rr.reason)) clearInvCode(); rewarded = !!(rr.ok && rr.rewarded && rr.bg); } } catch {}
      say(`🐾 ${name} 已進駐 #${slotLabel(s)}，很快會出現在${planetOf(newSpecies).name}`);
      setAdded({ name, slot: s, rewarded, key: j.ownerKey || '' });
    } catch (e) { console.error('[addPet]', e); say('儲存失敗，請再試一次'); } finally { setBusy(false); }
  }
  // 「＋ 新增我的毛孩」：自動放入目前樓層第一個空位；亦可以行去想要嘅空位直接撳（onFocus）
  async function openAdd() {
    const used = new Set(pets.map((p) => p.slot));
    for (let s = floor * SLOTS_PER_FLOOR; s < (floor + 1) * SLOTS_PER_FLOOR; s++) if (!used.has(s)) return setAdding({ slot: s });
    try {
      const j = await (await fetch('/api/slots?recommend=1', { cache: 'no-store' })).json();
      if (j.slot == null) return say('所有已開放樓層都已住滿');
      setAdding({ slot: j.slot });
    } catch { say('暫時未能搵到空位，請稍後再試'); }
  }
  async function onFile(e) {
    const fs = Array.from(e.target.files || []); e.target.value = ''; if (!fs.length) return;
    if (newPhoto.length + fs.length > 5) { say('免費可放 5 張相，想放更多可以喺「佈置」開通回憶相簿'); }
    const room = 5 - newPhoto.length; const add = [];
    for (const f of fs.slice(0, Math.max(0, room))) { try { add.push(await toJpeg(f)); } catch (er) { say(er.message); } }
    if (add.length) setNewPhoto((a) => [...a, ...add].slice(0, 5));
  }

  const info = FLOOR_INFO[floor];
  const sceneGifts = useMemo(() => gifts.map((g) => ({ id: g.id, slot: g.slot, gift: g.gift, by: g.by, at: g.at, wish: g.wish })), [gifts]);
  const stall = STALLS.find((s) => s.id === zone.stall);
  const showPrompt = place === 'island' && zone.rocket && !launching && focus == null && floor === 0;
  const defaultSlot = current?.slot ?? mine[0] ?? null;

  return (
    <GmContext.Provider value={{ gm, run: gmRun }}>
      <HallScene onProgress={setSceneP} onStall={(id) => (id === 'watercolor' ? setWcOpen({ slot: null }) : setStallCard(id))} onNpcPick={doHug} onNpcToast={say} onHugNear={setHugNear} roofApi={roofApi} stars={roofStars} lanterns={lanterns} festival={festival} scopeOn={scopeOn} onTelescope={openScope} onStarHover={setScopeHover} onStarPick={onStarPick} onLanternPick={onLanternPick} onShot={onRoofShot} lookSens={SENS_LEVELS[sensIdx][1]} place={place} planet={planetId} onRocket={() => setHub(true)} pets={pets} gifts={sceneGifts} floor={floor} hourOverride={hourOverride} weather={wx}
        focusSlot={focus} mine={mine} wishCards={wishCards} onTree={() => setWishOpen(true)} showcase={showcase} planetPets={planetView} summon={summon} launching={launching} teleport={teleport}
        onFocus={onFocus} featured={featured} onFeatured={(slot) => goSlot(slot)} spot={spot} onSpot={(e) => setSpotOpen({ e })} onDesk={() => setDeskOpen(true)} notices={notices} honor={boards?.today?.length ? boards.today : boards?.lights} mp={mp} showOthers={showOthers} onService={(z) => (z === 'chapel' ? say('⛪ 禮拜堂服務即將開放') : setDlc(z))} onBoard={() => setNoticeOpen(true)} onVotive={() => say('🕯️ 你點亮咗一盞心燈，願牠們安好')} onElevator={() => setLift(true)} onClock={onClock} onZone={onZone}
        onLaunchDone={onLaunchDone} onPlanetPet={setPetCard} inputRef={inputRef} />

      <div className="hall-ui">
        <div className="hall-top">
          <div className="top-left">
            <div className="pill hall-title" role="button" tabIndex={0} aria-label="毛孩紀念島" onClick={onGmTitleTap} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onGmTitleTap(); } }} style={{ userSelect: 'none', cursor: 'default' }}>🐾 毛孩紀念島</div>
            <div className="pill online" title="全站在線人數"><i className="gdot" />{online ? online.total : '–'}<span className="ol-t"> 人在線</span></div>
          </div>
          <div className="top-right">
            {mine.length > 0 && <button className={'mybtn m-only' + (myOpen ? ' on' : '')} onClick={onMine} aria-label="我的毛孩" aria-expanded={myOpen}>🐾 我的</button>}
            <button className={'gear' + (gearOpen ? ' on' : '')} onClick={() => setGearOpen((v) => !v)} aria-label="設定選單" aria-expanded={gearOpen}>⚙</button>
          </div>
        </div>
        {myOpen && mine.length > 0 && (<>
          <div className="gear-scrim" onPointerDown={() => setMyOpen(false)} />
          <div className="my-menu m-only" role="menu">
            <MyBanner onBind={() => { setMyOpen(false); setAuthOpen(true); }} />
            {mine.map((sl) => { const d = myInfo[sl]; return (
              <button key={sl} role="menuitem" className="my-row" onClick={() => goMine(sl)}>
                <span className="my-av">{d?.photo_url ? <img src={d.photo_url} alt="" /> : <PawImg />}</span>
                <span className="my-tx">{d ? d.name : '…'}・{FLOOR_INFO[floorOf(sl)].n} #{slotLabel(sl)}</span>
              </button>); })}
            {place === 'planet' && <button role="menuitem" className="my-row" onClick={summonMine}><span className="my-av">✨</span><span className="my-tx">召喚我嘅毛孩嚟呢個星球</span></button>}
            <MyInviteRows open={myOpen} slot={mine[0]} redeemOpen={redeemOpen} setRedeemOpen={setRedeemOpen} say={say} />
          </div>
        </>)}
        {gearOpen && <GearMenu onClose={() => setGearOpen(false)} showOthers={showOthers} onOthers={toggleOthers} sound={sound} onSound={toggleSound}
          sensIdx={sensIdx} onSens={setSens} levels={SENS_LEVELS} nick={nick} onNick={saveNick} timeMode={timeMode} onTime={setTimeMode} timeModes={TIME_MODES} canTime={place === 'island' || place === 'rooftop'}
          zoneName={place === 'planet' ? `${planetOf(planetId).emoji} ${planetOf(planetId).name}` : ZONE_NAME[zone.zone] || ''} clock={clock} wx={wx} demo={demo} gm={gm} onGmOut={gmLogout} onContact={() => { setGearOpen(false); setContactOpen(true); }} onGmInbox={() => { setGearOpen(false); setInboxOpen(true); }} onBind={() => { setGearOpen(false); setAuthOpen(true); }} say={say} />}
        {place === 'island' && zone.zone === 'hall' && <div className="floorchip" style={{ borderColor: info.accent, color: info.accent }}><b>{info.n}</b> {info.name} · {counts[floor]} 位毛孩<span className="fc-on"><i className="gdot" />本層 {online ? online.floors[floor] : '–'} 人</span></div>}
        {place === 'planet' && <div className="floorchip planet-chip">{planetOf(planetId).emoji} {planetOf(planetId).name}居民 <b>{planetTotal}</b> 位 · 點擊認識牠們</div>}
        {(place === 'island' || place === 'rooftop') && focus == null && !launching && !scopeOn && (
          <div className="timebar2">
            <div className="tb-clock">🗓 {new Date().toLocaleDateString('zh-HK', { timeZone: 'Asia/Hong_Kong', month: 'long', day: 'numeric', weekday: 'short' })} · {clock.label} HKT · {clock.phase}{wx ? ` · ${wx.label}${wx.temp != null ? ' ' + wx.temp + '°C' : ''}` : ''}</div>
            <LaunchBanner onClick={openGiftShop} />
          </div>
        )}
        {err && <div className="hall-err">{err}</div>}
        {focus == null && !launching && !scopeOn && !isDesk && <Joystick inputRef={inputRef} />}
        {place === 'island' && hugNear && focus == null && !launching && !player && <button className="hug-btn" onClick={() => doHug(hugNear)}>🤗 送上擁抱 · {hugNear.name}</button>}
        {place === 'rooftop' && !scopeOn && <RoofHud festival={festival} nStars={roofStars.length} onScope={openScope} onLantern={() => setLanternOpen(true)} onShot={() => (roofApi.current.shot = true)} onLeave={leaveRoof} />}
        {place === 'rooftop' && scopeOn && <ScopeOverlay api={roofApi} hover={scopeHover} stars={roofStars} mine={mine} onExit={() => setScopeOn(false)} onStar={onStarPick} />}
        {focus == null && !launching && place !== 'rooftop' && (
          <div className="hall-bottom hb-m">
            {place === 'island' ? (<>
              <button className="nb g" onClick={() => setHub(true)}>🚀 傳送塔</button>
              <button className="nb" onClick={openAdd}>＋ 新增我的毛孩</button>
            </>) : (<button className="nb g" onClick={() => setHub(true)}>🚀 傳送塔</button>)}
          </div>
        )}
        {place === 'island' && launching && <button className="skip" onClick={onLaunchDone}>略過 ›</button>}
        {place === 'island' && stallCard && !launching && focus == null && <StallCard stall={STALLS.find((x) => x.id === stallCard)} onClose={() => setStallCard(null)} onOpen={() => { setStallCard(null); setWcOpen({ slot: null }); }} />}
        {showPrompt && (<div className="prompt"><div><b>🚀 星際傳送塔</b><small>喵星 · 汪星 · 兔兔星 · 萌寵星，一支火箭全部直達</small></div><button className="nb" onClick={() => setHub(true)}>揀目的地</button></div>)}
        {place === 'planet' && zone.rocket && (<div className="prompt"><div><b>🚀 星際傳送塔</b><small>去其他星球，或返回地球</small></div><button className="nb" onClick={() => setHub(true)}>打開選單</button></div>)}
      </div>

      {!booted && (<div className="ld-ov" role="status" aria-live="polite"><div className="ld-box"><div className="ld-t">毛孩紀念島</div><div className="ld-bar"><i style={{ width: Math.min(100, Math.round(sceneP * 0.95 + (loaded ? 5 : 0))) + '%' }} /></div><div className="ld-p">載入中 {Math.min(100, Math.round(sceneP * 0.95 + (loaded ? 5 : 0)))}%</div></div></div>)}
      {welcome === 'name' && <NameModal onDone={nameDone} />}
      {welcome === 'guide' && <GuideModal name={nick} onStart={guideDone} />}
      {welcome === 'promo' && <PromoWelcome onClose={() => setWelcome(null)} onAdd={() => openAdd()} />}
      {player && <PlayerMenu player={player} onClose={() => setPlayer(null)} onHug={sendHug} />}
      {deskOpen && <DeskModal onClose={() => setDeskOpen(false)} onGo={(sl) => { setDeskOpen(false); goSlot(sl); }} onContact={() => { setDeskOpen(false); setContactOpen(true); }} />}
      {spotOpen && <SpotlightModal gifts={gifts} buy={buy} say={say} refresh={load} current={spotOpen.e} onClose={() => setSpotOpen(null)} onGo={(sl) => { setSpotOpen(null); goSlot(sl); }} onBook={bookSpot} mine={mine} myInfo={myInfo} by={by} setBy={setBy} gm={gm} launchMode={launchMode} busy={busy} />}
      {contactOpen && <ContactModal onClose={() => setContactOpen(false)} defaultName={nick || ''} />}
      {inboxOpen && gm && <GmInbox onClose={() => setInboxOpen(false)} />}
      {gmLogin && <GmLoginModal onClose={() => setGmLogin(false)} onLogin={gmLoginDo} />}
      {starSel && <StarCard star={starSel} onClose={() => setStarSel(null)} />}
      {lanternRead && <LanternCard l={lanternRead} onClose={() => setLanternRead(null)} />}
      {lanternOpen && <LanternModal onClose={() => setLanternOpen(false)} by={by} setBy={setBy} stars={roofStars} mine={mine} busy={busy} onFree={launchFree} onPaid={launchPaid} />}
      {wishOpen && (
        <div className="ov" onPointerDown={(e) => e.target === e.currentTarget && setWishOpen(false)}>
          <div className="card" style={{ maxWidth: 380 }}>
            <button className="x" onClick={() => setWishOpen(false)} aria-label="關閉">×</button>
            <h2>🌳 思念樹 · 掛心願卡</h2>
            <small>寫一句想對牠說的話或心願，會掛上思念樹，所有訪客都睇到。</small>
            <input className="fp-by" type="text" placeholder="你的名字" maxLength={10} value={by} onChange={(e) => setBy(e.target.value)} style={{ width: '100%', marginTop: 8 }} />
            <textarea rows={3} maxLength={40} placeholder="最多 40 字…" value={wishText} onChange={(e) => setWishText(e.target.value)} style={{ width: '100%', marginTop: 8 }} />
            <button className="nb" disabled={wishBusy || !wishText.trim()} onClick={hangWish} style={{ marginTop: 10, width: '100%' }}>掛上心願卡</button>
            {wishCards.length > 0 && <div style={{ marginTop: 10, maxHeight: 140, overflow: 'auto', fontSize: 13, opacity: 0.85 }}>{wishCards.slice(0, 6).map((c) => <p key={c.id} style={{ margin: '4px 0' }}>「{c.text}」<small> — {c.by}</small></p>)}</div>}
          </div>
        </div>
      )}
      {noticeOpen && <BoardModal startNotice notices={notices} demo={demo} gm={gm} gmToken='' onClose={() => setNoticeOpen(false)} onPublished={loadNotices} onOpenPet={(slot) => { setNoticeOpen(false); goSlot(slot); }} by={by} setBy={setBy} mine={mine} myInfo={myInfo} />}
      {inspect != null && <PetPanel flat={place !== 'island'} onAdd={() => { setInspect(null); openAdd(); }} autoShop={autoGift ? 'heart' : null} onAutoShop={() => setAutoGift(false)} onGone={(sl) => dropMine([sl])} gifts={gifts} mine={mine} key={inspect} rev={rev} slot={inspect} by={by} setBy={setBy} busy={busy} buy={buy} say={say} onClose={() => setInspect(null)} onUnlock={(s) => setDecoOpen(s)} launchMode={launchMode} onZoom={setLightbox} refresh={async () => { await load(); loadBoard(); }} />}
      {decoOpen !== false && <OwnerShop onWc={(sl) => { setDecoOpen(false); setWcOpen({ slot: sl }); }} say={say} onClose={() => setDecoOpen(false)} buy={async (s, id, w, o) => { await buy(s, id, w, o); }} busy={busy} by={by} setBy={setBy} mine={mine} defaultSlot={decoOpen} onChanged={async () => { await load(); loadBoard(); }} />}
      {lbOpen && <LeaderboardModal boards={boards} tab={lbTab} setTab={setLbTab} onClose={() => setLbOpen(false)} onPick={(slot) => { setLbOpen(false); setInspect(slot); }} />}
      {lightbox && (
        <div className="lbx" onPointerDown={() => setLightbox(null)}>
          {lightbox.photo_url ? <img src={lightbox.photo_url} alt={lightbox.name} /> : <div className="lbx-ph"><PawImg /></div>}
          <div className="lbx-name">{lightbox.name}<small>編號 #{slotLabel(lightbox.slot)}</small></div>
        </div>
      )}
      {wcOpen && <Watercolor initialSlot={wcOpen.slot} pets={pets.filter((p) => mine.includes(p.slot)).map((p) => ({ slot: p.slot, name: p.name, photo: p.photos?.[0] || p.photo || null }))} say={say} onClose={() => setWcOpen(false)} onPay={(j) => setPay({ ...j, wc: true })} />}
      {wcThanks && <WcThanks orderNo={wcThanks} onClose={() => setWcThanks(null)} />}
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} say={say} />}
      {bindHint && <BindHint onBind={() => { setBindHint(false); setAuthOpen(true); }} onDone={() => setBindHint(false)} />}
      {pay && <PayModal info={pay} onPaid={onPaid} onClose={() => { setPay(null); clearResume(); }} />}
      {dlc && <DlcModal zone={dlc} onClose={() => setDlc(null)} buy={buy} busy={busy} by={by} setBy={setBy} mine={mine} defaultSlot={defaultSlot} />}
      {shop && !dlc && <ShopSheet key={shop} stallId={shop} onClose={() => setShop(null)} buy={buy} busy={busy} by={by} setBy={setBy} mine={mine} defaultSlot={defaultSlot} />}
      {hub && <HubModal floorsUi={{ openN, FLOORS, OPEN_FLOORS, need: unlockNeed(), FLOOR_INFO, counts, floor, inIsland: place === 'island', onFloor: goFloorHub }} onClose={() => setHub(false)} onPlanet={choosePlanet} onPlace={goPlace} onRoof={goRoof} counts={planetCounts} current={place === 'planet' ? { kind: 'planet', id: planetId } : { kind: 'earth' }} />}

      {petCard && (
        <div className="ov" onPointerDown={(e) => e.target === e.currentTarget && setPetCard(null)}>
          <div className="card petcard">
            <button className="x" onClick={() => setPetCard(null)} aria-label="關閉">×</button>
            <div className="hd"><div className="av">{(petCard.photoUrl || petCard.photo_url) ? <img src={petCard.photoUrl || petCard.photo_url} alt="" /> : <PawImg />}</div>
              <div><h2>{petCard.name}{petCard.wings ? ' 👼' : ''}</h2><small>編號 #{slotLabel(petCard.slot)} · 喵星居民</small></div></div>
            <p className="fp-quote" style={{ color: '#4a2e14' }}>「{quoteOf(petCard.slot)}」</p>
          </div>
        </div>
      )}

      {lift && (
        <div className="ov" onPointerDown={(e) => e.target === e.currentTarget && setLift(false)}>
          <div className="card lift">
            <button className="x" onClick={() => setLift(false)} aria-label="關閉">×</button>
            <h2>🛗 升降機</h2><small>選擇要前往的樓層</small>
            <div className="lift-list">
              {Array.from({ length: Math.min(FLOORS, OPEN_FLOORS) }, (_, i) => Math.min(FLOORS, OPEN_FLOORS) - 1 - i).map((i) => i >= openN ? (
                <div key={i} className="lf locked" style={{ '--ac': '#b9a98c' }}><span className="n">{FLOOR_INFO[i].n}</span><span className="c">🔒 {i === openN ? '下一層位置滿了就開放' : '尚未開放'}</span></div>
              ) : (
                <button key={i} className={'lf' + (i === floor ? ' cur' : '')} style={{ '--ac': FLOOR_INFO[i].accent }} onClick={() => goFloor(i)}>
                  <span className="n">{FLOOR_INFO[i].n}</span><span className="c">{counts[i] || 0} 位朋友</span><span className="t">{FLOOR_INFO[i].name}</span>
                </button>))}
            </div>
            <div className="lift-list" style={{ marginTop: 10, maxHeight: 'none' }}>
              {COMING_SOON.roof
                ? <button className="lf locked soon" disabled style={{ '--ac': '#b9a98c' }}><span className="n">🌈</span><span className="t">天台・{SOON}</span></button>
                : <button className="lf" style={{ '--ac': '#ffb8e0' }} onClick={goRoof}><span className="n">🌈</span><span className="t">彩虹天台</span><span className="c">星空 · 天燈</span></button>}
            </div>
            <p className="lift-note">下一層位置滿了就開放。</p>
          </div>
        </div>
      )}
      {added && (
        <div className="ov" onPointerDown={(e) => e.target === e.currentTarget && setAdded(null)}>
          <div className="card" role="dialog" aria-label="新增成功" style={{ textAlign: 'center', maxWidth: 'min(420px,calc(100vw - 24px))' }}>
            <button className="x" onClick={() => setAdded(null)} aria-label="關閉">×</button>
            <h3>🐾 {added.name} 已進駐 #{slotLabel(added.slot)}</h3>
            {added.rewarded && <p style={{ fontSize: 14 }}>🕯 你同邀請你嘅朋友各獲得一個「邀請限定背景」，喺「佈置」入面揀用。</p>}
            {!added.rewarded && added.key && <RedeemBox slot={added.slot} ownerKey={added.key} say={say} onDone={() => setAdded((x) => x && { ...x, rewarded: true })} />}
            <BindNote name={added.name} onBind={() => { setAdded(null); setAuthOpen(true); }} />
            <button className="nb" style={{ width: '100%', marginTop: 8 }} onClick={() => setAdded(null)}>好</button>
          </div>
        </div>
      )}
      {adding && (
        <div className="ov" onPointerDown={(e) => e.target === e.currentTarget && setAdding(null)}>
          <div className="card">
            <button className="x" onClick={() => setAdding(null)} aria-label="關閉">×</button>
            <h2>＋ 新增我的毛孩</h2>
            <small>將放進 {FLOOR_INFO[floorOf(adding.slot)].n} · 編號 #{slotLabel(adding.slot)}，並自動住進對應嘅動物星球</small>
            <div className="species">{SPECIES.map((sp) => (<button key={sp.id} className={newSpecies === sp.id ? 'on' : ''} onClick={() => setNewSpecies(sp.id)}>{sp.emoji} {sp.label}</button>))}</div>
            <input type="text" placeholder="毛孩名字" maxLength={12} value={newName} onChange={(e) => setNewName(e.target.value)} />
            <label className="dl">🎂 出生年月</label><DateSelect value={newBorn} onChange={setNewBorn} /><label className="dl">🌈 離開年月</label><DateSelect value={newPassed} onChange={setNewPassed} min={newBorn} />
            <input type="text" placeholder="一句紀念語（可選）" maxLength={60} value={newEpi} onChange={(e) => setNewEpi(e.target.value)} />
            <input type="file" accept="image/*" multiple onChange={onFile} style={{ width: '100%', margin: '6px 0' }} />
            <p className="s2-desc" style={{ margin: '0 0 4px' }}>最多 5 張，第一張做主相（{newPhoto.length}/5）</p>
            <div className="np-row">{newPhoto.map((u, i) => (<span key={i} className="np-th"><img src={u} alt="預覽" />{i === 0 && <em>主</em>}<button type="button" aria-label="移除" onClick={() => setNewPhoto((a) => a.filter((_, j) => j !== i))}>×</button></span>))}</div>
            <button className="nb" style={{ width: '100%', marginTop: 8 }} disabled={busy} onClick={addPet}>{busy ? '儲存中…' : '送入紀念島'}</button>
          </div>
        </div>
      )}
      <Warp on={warp.on} text={warp.text} />
      <div className={'fade' + (fade ? ' on' : '')}><span>{fade ? '🛗' : ''}</span></div>
      {toast && <div className="toast">{toast}</div>}
    </GmContext.Provider>
  );
}
