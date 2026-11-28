'use client';
// 元宇宙紀念島 — 世界根節點：大廳 + 島嶼（海濱長廊／禮拜堂／廟宇／攤位／太空港）+ 喵星
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Exterior from './hall/Exterior';
import Architecture from './hall/Architecture';
import { EnvDriver, Lights } from './hall/Environment';
import { SPAWN, FLOOR_GAP, PER_FLOOR, STALLS, ROCKET, CHAPEL, TEMPLE, SHRINE_STANDS, zoneAt, islandColliders } from './hall/layout';
import { FLOOR_INFO } from '../lib/gifts';
import Avatar from './world/Avatar';
import { ResizeSync } from './world/GlGuard';
import CameraRig from './world/CameraRig';
import TouchRig from './world/TouchRig';
import Kiosks from './world/Kiosks';
import { DetailKiosk } from './world/ShrineDetail';
import Island from './world/Island';
import Chapel from './world/Chapel';
import Temple from './world/Temple';
import { LodBuilding, Detail } from './world/Lod';
import { dbgFlag } from '../lib/dbg';
import Stalls from './world/Stalls';
import ShrineStand from './world/ShrineStand';
import Rocket from './world/Rocket';
import TodayEasel from './world/TodayEasel';
import ServiceDesk from './world/ServiceDesk';
import WishTree from './world/WishTree';
import Entrance from './world/Entrance';
import HallFront from './world/HallFront';
import { CabinetTops, TOP_CLUSTERS } from './world/Candles';
import { xmasActive } from '../lib/season';
import { ENTRY_CANDLES } from './hall/layout';
import HallProps from './world/HallProps';
import Visitors from './world/Visitors';
import Multiplayer from './world/Multiplayer';
import { nearestChar, crowd } from '../lib/crowd';
import { lookFor } from '../lib/appearance';
import { ChapelNpcs, TempleNpcs, ServiceSign } from './world/ReligiousNpcs';
import Rooftop from './world/Rooftop';
import { ROOF, roofColliders, roofY } from '../lib/roof';
import CatPlanet, { PLANET, planetY, planetColliders } from './world/CatPlanet';

const INITIAL_TARGET = [SPAWN.x, 1.3, SPAWN.z];
const INITIAL_CAM = [SPAWN.x + 0.6, 3.1, SPAWN.z + 6.6];

function RoomEnv() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const tex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = tex; scene.environmentIntensity = 0.4;
    return () => { scene.environment = null; tex.dispose(); pm.dispose(); };
  }, [gl, scene]);
  return null;
}
function detectQuality() {
  if (typeof window === 'undefined') return 'high';
  const q = new URLSearchParams(location.search).get('q');
  if (q === 'low' || q === 'high') return q;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const mem = navigator.deviceMemory || 8;
  return coarse || mem <= 4 ? 'low' : 'high';
}

/** 角色走近攤位／火箭／禮拜堂／廟宇時通知 UI */
function ZoneWatcher({ place, avatarRef, onZone }) {
  const last = useRef('');
  const tick = useRef(0);
  useFrame((_, dt) => {
    tick.current += dt; if (tick.current < 0.15) return; tick.current = 0;
    const a = avatarRef.current; let zone, stall = null, rocket = false;
    if (place === 'rooftop') { zone = 'rooftop'; }
    else if (place === 'planet') { zone = 'planet'; rocket = Math.hypot(a.x - PLANET.rocket.x, a.z - PLANET.rocket.z) < 6; }
    else {
      zone = zoneAt(a.x, a.z);
      let best = 2.8; for (const s of STALLS) { const d = Math.hypot(a.x - s.x, a.z - s.z); if (d < best) { best = d; stall = s.id; } }
      rocket = Math.hypot(a.x - ROCKET.x, a.z - (ROCKET.z + 7.5)) < 5.5;
    }
    const key = zone + '|' + stall + '|' + rocket;
    if (key !== last.current) { last.current = key; onZone({ zone, stall, rocket }); }
  });
  return null;
}

/** 玩家行近任何其他角色（真人玩家或 NPC）2.2 米內 → 通知 UI 顯示「擁抱」掣 */
function HugNear({ avatarRef, onNear }) {
  const last = useRef(null), tick = useRef(0);
  useFrame((_, dt) => {
    tick.current += dt; if (tick.current < 0.15) return; tick.current = 0;
    const a = avatarRef.current, c = nearestChar(a.x, a.z);
    const key = c ? c.kind + c.id : '';
    if (key !== last.current) { last.current = key; onNear(c ? { kind: c.kind, id: c.id, name: c.name, npc: c.kind === 'npc' ? c.id : undefined } : null); }
  });
  return null;
}

/** 頭頂說話氣泡（只係顯示，幾秒後自動消失，唔會影響角色行動） */
function Bub({ b, avatarRef }) {
  const g = useRef();
  useFrame(() => {
    const q = b.key === 'self' ? avatarRef.current : crowd.chars.get(b.key); if (!g.current || !q) return;
    g.current.position.set(q.x, (q.y || 0) + 2.35, q.z);
  });
  return (<group ref={g} position={[0, -200, 0]}><Html center zIndexRange={[40, 0]} style={{ pointerEvents: 'none' }}><div className="say-bubble">{b.text}</div></Html></group>);
}
function Bubbles({ avatarRef }) {
  const [list, setList] = useState([]);
  useEffect(() => crowd.onSay((b) => setList((a) => [...a.filter((x) => x.key !== b.key).slice(-5), b])), []);
  useEffect(() => {
    if (!list.length) return;
    const t = setInterval(() => setList((a) => { const n = Date.now(), r = a.filter((x) => x.until > n); return r.length === a.length ? a : r; }), 400);
    return () => clearInterval(t);
  }, [list.length]);
  return list.map((b) => <Bub key={b.k} b={b} avatarRef={avatarRef} />);
}

/** R47：入島前預載——等廟宇／教堂等全部掛上場景，再上傳貼圖、編譯 shader、逐個物件預畫一次（強制可見、取消視錐剔除），完成先通知載入畫面入島。 */
function Preload({ onProgress, quality }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let dead = false;
    const raf = () => new Promise((r) => requestAnimationFrame(() => r()));
    const P = (n) => { try { onProgress?.(n); } catch {} };
    (async () => {
      P(20); await raf(); await raf();
      const texs = new Set(), objs = [];
      const roots = []; scene.traverse((o) => { if (o.userData && o.userData.lodBuilding) roots.push(o); });   // 只預載廟宇／教堂（唔再強制整個場景預畫，慳手機記憶體）
      roots.forEach((r) => r.traverse((o) => {
        objs.push([o, o.visible, o.frustumCulled]);
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        ms.forEach((m) => ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'aoMap'].forEach((k) => { if (m[k] && m[k].isTexture) texs.add(m[k]); }));
      }));
      const list = [...texs];
      for (let i = 0; i < list.length; i++) {
        if (dead) return;
        try { gl.initTexture(list[i]); } catch {}
        if (i % 5 === 0) { P(20 + Math.round((50 * i) / list.length)); await raf(); }
      }
      P(70);
      objs.forEach(([o]) => { o.visible = true; o.frustumCulled = false; });   // 連遠處／隱藏嘅 LOD 細節都預先編譯同上傳
      try { await gl.compileAsync(scene, camera); } catch { try { gl.compile(scene, camera); } catch {} }
      P(88);
      if (quality !== 'low') { await raf(); await raf(); }                       // 高階機先預畫兩幀；手機（low）只編譯，慳記憶體
      objs.forEach(([o, v, f]) => { o.visible = o.userData.lodDetail ? o.userData.lodDetail.f > 0.004 : v; o.frustumCulled = f; });   // LOD 細節組以當刻淡入狀態為準（預載期間玩家可能已行近）
      P(100);
    })();
    return () => { dead = true; };
  }, []);   // eslint-disable-line
  return null;
}

/** ?dbg=1：喺畫面左上角顯示 WebGL 診斷，方便喺 iPhone 截圖回報 */
function Diag() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const box = document.createElement('pre');
    box.style.cssText = 'position:fixed;left:4px;top:4px;z-index:100000;margin:0;padding:4px 6px;max-width:94vw;max-height:46vh;overflow:hidden;font:9px/1.25 monospace;color:#0f0;background:rgba(0,0,0,.72);pointer-events:none;white-space:pre-wrap;word-break:break-all';
    document.body.appendChild(box);
    const lines = []; let stat = ''; const draw = () => { box.textContent = lines.join('\n') + (stat ? '\n' + stat : ''); };
    const add = (t) => { lines.push(String(t).slice(0, 220)); while (lines.length > 14) lines.splice(5, 1); draw(); };   // 頭 5 行固定，之後輪替；最底一行係即時數據
    const g = gl.getContext();
    add('UA ' + navigator.userAgent.replace(/.*\(([^)]*)\).*/, '$1').slice(0, 60));
    add('dpr ' + devicePixelRatio + ' canvas ' + gl.domElement.width + 'x' + gl.domElement.height + ' webgl' + (g.getParameter ? (typeof WebGL2RenderingContext !== 'undefined' && g instanceof WebGL2RenderingContext ? 2 : 1) : '?'));
    try { add('maxTexUnits ' + g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS) + ' fragUniforms ' + g.getParameter(g.MAX_FRAGMENT_UNIFORM_VECTORS) + ' vtxUniforms ' + g.getParameter(g.MAX_VERTEX_UNIFORM_VECTORS) + ' maxTex ' + g.getParameter(g.MAX_TEXTURE_SIZE)); } catch {}
    gl.debug.onShaderError = (ctx, program, vs, fs) => { try { add('SHADER ERR ' + (ctx.getProgramInfoLog(program) || '') + ' | ' + (ctx.getShaderInfoLog(fs) || '').slice(0, 120) + ' | ' + (ctx.getShaderInfoLog(vs) || '').slice(0, 80)); } catch { add('SHADER ERR'); } };
    const el = gl.domElement;
    const lost = () => add('!! webglcontextlost'), rest = () => add('webglcontextrestored');
    el.addEventListener('webglcontextlost', lost); el.addEventListener('webglcontextrestored', rest);
    const err = (e) => add('JS ' + (e.message || e.reason || e));
    window.addEventListener('error', err); window.addEventListener('unhandledrejection', err);
    const t = setInterval(() => { let lights = 0; scene.traverse((o) => { if (o.isLight) lights++; }); stat = ('programs ' + (gl.info.programs || []).length + ' geom ' + gl.info.memory.geometries + ' tex ' + gl.info.memory.textures + ' calls ' + gl.info.render.calls + ' tris ' + gl.info.render.triangles + ' lights ' + lights + (g.isContextLost() ? ' LOST' : '')); draw(); }, 2500);
    return () => { clearInterval(t); el.removeEventListener('webglcontextlost', lost); el.removeEventListener('webglcontextrestored', rest); window.removeEventListener('error', err); window.removeEventListener('unhandledrejection', err); box.remove(); };
  }, [gl, scene]);
  return null;
}

function PreloadSkip({ onProgress }) { useEffect(() => { onProgress?.(100); }, []); return null; }   // eslint-disable-line

function Scene(props) {
  const { place, pets, gifts, floor, hourOverride, weather, focusSlot, planetPets, launching, onFocus, onElevator, onClock, onZone, onLaunchDone, onPlanetPet, onRocket, planet, inputRef, quality, teleport, showcase, featured, onFeatured, notices, honor, feedLines, pulse, onBoard, onVotive, lookSens, mp, showOthers: showOthers0 = true, onService } = props;
  const showOthers = showOthers0 && focusSlot == null;   // 放大靈位：隱藏 NPC／其他玩家同佢哋嘅名牌
  const envRef = useRef(null);
  const avatarRef = useRef({ x: SPAWN.x, z: SPAWN.z, y: 0 });
  const dest = useRef(null), controls = useRef(null), rig = useRef({ phase: 'walk' }), rocketRef = useRef(null), hideRef = useRef(false);
  const doorsKick = useRef(0);
  const clock = useThree((s) => s.clock);
  const gl = useThree((s) => s.gl);
  const info = FLOOR_INFO[floor] || FLOOR_INFO[0];
  const isCat = place === 'planet', isRoof = place === 'rooftop';
  useEffect(() => { doorsKick.current = 2.2; }, [floor]);
  useEffect(() => { hideRef.current = !!launching || !!props.scopeOn || focusSlot != null; }, [launching, props.scopeOn, focusSlot]);
  useEffect(() => { if (isCat) gl.toneMappingExposure = 1.05; }, [isCat, gl]);

  const colliders = useMemo(() => (isCat ? planetColliders() : isRoof ? roofColliders() : islandColliders(floor)), [isCat, isRoof, floor]);
  const launch = useMemo(() => (launching ? { t0: clock.elapsedTime } : null), [launching]); // eslint-disable-line
  if (typeof window !== 'undefined') window.__destRef = dest;
  const onGround = useCallback((e) => {
    if ((e.nativeEvent?.pointerType || e.pointerType) === 'touch') {   // 手機：只記低候選點，等 TouchRig 喺放手時確認係「輕撳」先行（拖動轉鏡頭／雙指縮放唔會行）
      if (e.intersections?.[0]?.eventObject !== e.eventObject) return;   // 前面有相框／靈位／NPC／物件 → 交俾佢哋，唔行路
      e.stopPropagation();
      if (typeof window !== 'undefined' && window.__touch) window.__touch.cand = { id: e.pointerId ?? e.nativeEvent?.pointerId, p: e.point.clone() };
      return;
    }
    if (e.delta > 6) return; e.stopPropagation(); dest.current = e.point.clone();
  }, []);
  const localFocus = focusSlot != null && Math.floor(focusSlot / PER_FLOOR) === floor ? focusSlot % PER_FLOOR : -1;
  const zoomed = localFocus >= 0;   // R66：放大靈位時，大廳傢俬（梳化／茶几／燭台／通告板／入口／服務台／思念樹）一律唔畫，免得擋喺鏡頭同靈位中間
  const focusPet = focusSlot != null ? pets.find((p) => p.slot === focusSlot) : null;
  const spawn = isCat ? PLANET.spawn : isRoof ? ROOF.spawn : SPAWN;
  const xmas = useMemo(() => xmasActive(), []);
  const candleSpots = useMemo(() => [...TOP_CLUSTERS, ...ENTRY_CANDLES.map((c) => ({ x: c.x, y: 0.8, z: c.z }))], []);

  return (
    <>
      <RoomEnv />
      {dbgFlag('dbg') && <Diag />}
      {dbgFlag('nopre') ? <PreloadSkip onProgress={props.onProgress} /> : <Preload onProgress={props.onProgress} quality={quality} />}
      {!isCat && !isRoof && (
        <>
          <color attach="background" args={['#05070d']} />
          <EnvDriver envRef={envRef} hourOverride={hourOverride} weather={weather} onClock={onClock} />
          <Lights envRef={envRef} quality={quality} spots={candleSpots} floor={floor} />
          <Exterior envRef={envRef} floor={floor} />
          <Architecture floor={floor} quality={quality} accent={info.accent} avatarRef={avatarRef} onFloor={onGround} onElevator={onElevator} doorsKick={doorsKick} />
          <group position={[0, -floor * FLOOR_GAP, 0]}>
            <Island envRef={envRef} onGround={onGround} />
            <HallFront envRef={envRef} />
            {/* R47：廟宇／教堂喺載入畫面期間已預先載入，之後一直存在；用 LOD 控制細節（遠 >30 米簡化、中 10–30 米無內部、近 <10 米完整） */}
            {!dbgFlag('nobld') && <LodBuilding B={CHAPEL} avatarRef={avatarRef}>
              <Chapel envRef={envRef} />
              <Detail max={0}><ChapelNpcs C={CHAPEL} onService={onService} /></Detail>
              <Detail max={1}>
                <ServiceSign position={[CHAPEL.x1 + 1.5, 0, CHAPEL.doorZ0 - 0.4]} rotY={Math.PI / 2} title="祈福服務" lines={['天使之翼', '永恆之光蠟燭']} onClick={() => onService?.('chapel')} />
                <ShrineStand kind="chapel" pet={showcase} {...SHRINE_STANDS.chapel} />
              </Detail>
            </LodBuilding>}
            {!dbgFlag('nobld') && <LodBuilding B={TEMPLE} avatarRef={avatarRef}>
              <Temple />
              <Detail max={0}><TempleNpcs T={TEMPLE} onService={onService} /></Detail>
              <Detail max={1}>
                <ServiceSign position={[TEMPLE.x0 - 1.6, 0.14, TEMPLE.doorZ0 - 0.2]} rotY={-Math.PI / 2} title="祈福服務" lines={['深度誦經祈福', '長明燈']} onClick={() => onService?.('temple')} />
                <ShrineStand kind="temple" pet={showcase} {...SHRINE_STANDS.temple} />
              </Detail>
            </LodBuilding>}
            <Stalls envRef={envRef} avatarRef={avatarRef} onStall={props.onStall} />
            {showOthers && <Visitors zone="outdoor" count={quality === 'low' ? 4 : 8} colliders={colliders} avatarRef={avatarRef} onPick={props.onNpcPick} onToast={props.onNpcToast} />}
            <Rocket launch={launch} rocketRef={rocketRef} onDone={onLaunchDone} onRocket={onRocket} />
          </group>
          <group visible={!zoomed}><WishTree cards={props.wishCards || []} onTree={props.onTree} /></group>
          <TodayEasel spot={props.spot} gifts={gifts} pets={pets} avatarRef={avatarRef} onPick={props.onSpot} />
          {floor === 0 && <group visible={!zoomed}><ServiceDesk avatarRef={avatarRef} onOpen={props.onDesk} /></group>}
          <CabinetTops xmas={xmas} />
          <group visible={!zoomed}><Entrance xmas={xmas} /></group>
          <group visible={!zoomed}><HallProps notices={notices} honor={honor} feed={feedLines} onBoard={onBoard} onVotive={onVotive} /></group>
          {showOthers && <Visitors zone="hall" count={quality === 'low' ? 4 : 7} colliders={colliders} avatarRef={avatarRef} onPick={props.onNpcPick} onToast={props.onNpcToast} />}
          <Bubbles avatarRef={avatarRef} />
          <HugNear avatarRef={avatarRef} onNear={props.onHugNear || (() => {})} />
          {mp && <Multiplayer room={mp.room} selfId={mp.selfId} name={mp.name} avatarRef={avatarRef} api={mp.api} show={showOthers} onPick={mp.onPick} onToast={mp.onToast} />}
          <Kiosks pets={pets} gifts={gifts} floor={floor} hidden={localFocus} onFocus={onFocus} locked={focusSlot != null} mine={props.mine || []} />
          {focusSlot != null && Math.floor(focusSlot / PER_FLOOR) === floor && <DetailKiosk key={focusSlot} slot={focusSlot} pet={focusPet} gifts={gifts} />}
        </>
      )}
      {isRoof && (
        <Rooftop envRef={envRef} hourOverride={hourOverride} weather={weather} onClock={onClock} quality={quality} api={props.roofApi} rig={rig} controlsRef={controls} avatarRef={avatarRef}
          stars={props.stars || []} mine={props.mine || []} lanterns={props.lanterns || []} festival={props.festival} onGround={onGround} onTelescope={props.onTelescope}
          onHover={props.onStarHover} onStar={props.onStarPick} onLantern={props.onLanternPick} onShot={props.onShot} />
      )}
      {isCat && (
        <>
          <group onPointerDown={(e) => { if (e.delta > 6 || e.object?.userData?.noGround) return; }} />
          <CatPlanet key={planet} planet={planet} pets={planetPets} onPick={onPlanetPet} onRocket={onRocket} avatarRef={avatarRef} summon={props.summon} />
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.0, 0]} visible={false} onPointerDown={onGround}><planeGeometry args={[200, 200]} /></mesh>
        </>
      )}
      <DestMarker destRef={dest} />
      <Avatar key={place} inputRef={inputRef} destRef={dest} controlsRef={controls} avatarRef={avatarRef} colliders={colliders} rig={rig}
        teleport={teleport} getY={isCat ? planetY : isRoof ? roofY : undefined} hideRef={hideRef} spawn={spawn} hallCamClamp={!isCat && !isRoof} look={mp ? lookFor(mp.selfId) : null} name={mp?.name} />
      <CameraRig rig={rig} controlsRef={controls} focusSlot={isCat || isRoof ? null : focusSlot} avatarRef={avatarRef} rocketRef={rocketRef} launching={!!launching} />
      <ZoneWatcher place={place} avatarRef={avatarRef} onZone={onZone} />
      <TouchRig controlsRef={controls} sens={lookSens || 1} destRef={dest} />
      <OrbitControls ref={controls} makeDefault enablePan={false} target={INITIAL_TARGET} touches={{ ONE: -1, TWO: -1 }}
        minDistance={2.6} maxDistance={13} minPolarAngle={0.35} maxPolarAngle={isRoof ? 1.78 : 1.52} rotateSpeed={0.7} enableDamping dampingFactor={0.1} />
    </>
  );
}

// 輕撳地面後，喺目的地顯示淡淡嘅圓圈（只限手機輕撳；到咗就消失）
function DestMarker({ destRef }) {
  const m = useRef();
  useFrame(({ clock }) => {
    const d = destRef.current, T = typeof window !== 'undefined' ? window.__touch : null, show = !!d && !!T?.tapDest && T.tapDest === d;
    if (!m.current) return; m.current.visible = show;
    if (show) { m.current.position.set(d.x, (d.y || 0) + 0.03, d.z); const k = 1 + Math.sin(clock.elapsedTime * 5) * 0.08; m.current.scale.set(k, k, 1); }
  });
  return (<mesh ref={m} rotation-x={-Math.PI / 2} visible={false} renderOrder={5} raycast={() => null}><ringGeometry args={[0.28, 0.4, 40]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.45} depthWrite={false} toneMapped={false} /></mesh>);
}
/** R48：3D 畫面出錯（例外）時自動重建，唔好停喺空白；同音樂完全分開 */
class SceneBoundary extends Component {
  state = { err: 0 };
  static getDerivedStateFromError() { return { err: 1 }; }
  componentDidCatch() { this.props.onFail?.(); }
  render() { return this.state.err ? null : this.props.children; }
}
export default function HallScene(p) {
  const ownInput = useRef({ x: 0, y: 0 });
  const [paused, setPaused] = useState(false);   // 3D 預覽（第二個 WebGL）開住嗰陣暫停主畫面渲染
  useEffect(() => { const f = (e) => setPaused(!!e.detail); window.addEventListener('pm-gl-pause', f); return () => window.removeEventListener('pm-gl-pause', f); }, []);
  const quality = useMemo(detectQuality, []);
  const noop = useCallback(() => {}, []);
  const [rev, setRev] = useState(0);         // 每加 1 就重建成個 Canvas
  const tries = useRef(0), timer = useRef(0);
  const rebuild = useCallback(() => {
    if (tries.current >= 6) return; tries.current++;
    clearTimeout(timer.current); timer.current = setTimeout(() => setRev((n) => n + 1), 400);
  }, []);
  useEffect(() => { const t = setInterval(() => { tries.current = Math.max(0, tries.current - 1); }, 60000); return () => { clearInterval(t); clearTimeout(timer.current); }; }, []);
  const onCreated = useCallback(({ gl }) => {
    const el = gl.domElement;
    // WebGL context lost（iPhone 記憶體不足／切換 App）：先 preventDefault 容許瀏覽器還原；1.5 秒內未還原就重建成個畫面
    el.addEventListener('webglcontextlost', (e) => { e.preventDefault(); clearTimeout(el.__rb); el.__rb = setTimeout(rebuild, 1500); }, false);
    el.addEventListener('webglcontextrestored', () => { clearTimeout(el.__rb); rebuild(); }, false);
  }, [rebuild]);
  return (
    <SceneBoundary key={'b' + rev} onFail={rebuild}>
    <Canvas key={rev}
      frameloop={paused ? 'never' : 'always'}
      onCreated={onCreated}
      dpr={quality === 'low' ? [1, 1.25] : [1, 1.5]}
      camera={{ position: INITIAL_CAM, fov: 58, near: 0.25, far: 4000 }}
      gl={{ antialias: quality !== 'low', powerPreference: 'high-performance' }}
      style={{ position: 'fixed', inset: 0, height: '100dvh', touchAction: 'none', background: '#05070d' }}
    >
      <ResizeSync maxDpr={quality === 'low' ? 1.25 : 1.5} />
      <Scene {...p} pets={p.pets || []} gifts={p.gifts || []} planetPets={p.planetPets || []} floor={p.floor || 0} place={p.place || 'island'}
        onFocus={p.onFocus || noop} onElevator={p.onElevator || noop} onZone={p.onZone || noop} onLaunchDone={p.onLaunchDone || noop} onPlanetPet={p.onPlanetPet || noop} onRocket={p.onRocket || noop} onFeatured={p.onFeatured || noop} onBoard={p.onBoard || noop} onVotive={p.onVotive || noop} planet={p.planet || 'cat'}
        inputRef={p.inputRef || ownInput} quality={quality} />
    </Canvas>
    </SceneBoundary>
  );
}
