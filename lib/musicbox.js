// 靈位音樂盒播放器（R46／R48）：串流播放預先渲染好嘅單一 mp3（public/music/t1..t5.mp3，每首 < 1MB），冇任何即時合成。
// R48：唔再將成首歌解碼入記憶體（舊版 Web Audio buffer 約 35MB，iPhone 會同 3D 爭記憶體）；改用 <audio> 串流，
//     音量用 MediaElementSource + GainNode（iOS 忽略 audio.volume）。所有步驟獨立 try/catch，失敗只影響音樂，唔會影響 3D。
let ctx = null, gain = null, el = null, srcNode = null, vol = 0.6, timer = 0, seq = 0, startT = 0;
const subs = new Set();
const state = { id: null, playing: false, preview: false, loading: false };

const emit = () => { const s = { ...state, vol }; subs.forEach((f) => { try { f(s); } catch {} }); };
export const subscribeMusic = (f) => { subs.add(f); f({ ...state, vol }); return () => subs.delete(f); };
export const musicState = () => ({ ...state, vol });
export const trackNo = (id) => Math.min(5, Math.max(1, parseInt(String(id).slice(1), 10) || 1));

try { const v = parseFloat(localStorage.getItem('pm_mb_vol')); if (v >= 0 && v <= 1) vol = v; } catch {}

const duckLobby = (on) => { try { window.dispatchEvent(new CustomEvent('pm-musicbox', { detail: { on } })); } catch {} };

function release() {
  clearTimeout(timer); timer = 0; clearTimeout(startT); startT = 0;
  const e = el, g = gain, s = srcNode;
  el = null; gain = null; srcNode = null;
  try { e && e.pause(); } catch {}
  try { s && s.disconnect(); g && g.disconnect(); } catch {}
  try { if (e) { e.removeAttribute('src'); e.load(); } } catch {}   // 釋放串流同緩衝
}

function fadeOut(sec, then) {
  const g = gain;
  if (!g || !ctx) { then(); return; }
  try { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(g.gain.value, ctx.currentTime); g.gain.linearRampToValueAtTime(0, ctx.currentTime + sec); } catch {}
  setTimeout(then, sec * 1000 + 30);
}

// opts.preview：只試聽 10 秒（最後 1 秒淡出）
export async function playTrack(id, opts = {}) {
  try { if (new URLSearchParams(location.search).get('nomusic') === '1') return false; } catch {}
  const my = ++seq;
  release();
  Object.assign(state, { id, playing: false, preview: !!opts.preview, loading: true }); emit();
  // 延後少少先開始，等 3D 畫面先畫好，音樂載入唔同 3D 爭資源
  await new Promise((r) => { startT = setTimeout(r, opts.preview ? 0 : 700); });
  if (my !== seq) return false;
  try {
    const e = new Audio();
    e.loop = true; e.preload = 'auto'; e.playsInline = true; e.src = `/music/${id}.mp3`;
    let g = null;
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') await ctx.resume();
      const s = ctx.createMediaElementSource(e); g = ctx.createGain();
      g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(vol, ctx.currentTime + 0.8);
      s.connect(g); g.connect(ctx.destination); srcNode = s; gain = g;
    } catch { e.volume = vol; }                         // 冇 Web Audio：直接用 audio.volume
    el = e;
    await e.play();
    if (my !== seq) { release(); return false; }
    duckLobby(true);
    Object.assign(state, { playing: true, loading: false }); emit();
    if (opts.preview && g) {
      g.gain.setValueAtTime(vol, ctx.currentTime + 9); g.gain.linearRampToValueAtTime(0, ctx.currentTime + 10);
      timer = setTimeout(() => stopTrack(0.05), 10100);
    } else if (opts.preview) timer = setTimeout(() => stopTrack(0.05), 10100);
    return true;
  } catch {
    if (my === seq) { release(); Object.assign(state, { playing: false, loading: false, preview: false }); emit(); duckLobby(false); }
    return false;
  }
}

export function stopTrack(fade = 0.5) {
  seq++;
  clearTimeout(startT);
  Object.assign(state, { playing: false, preview: false, loading: false }); emit();
  duckLobby(false);
  fadeOut(fade, release);
}

export function setMusicVolume(v) {
  vol = Math.min(1, Math.max(0, v));
  try { localStorage.setItem('pm_mb_vol', String(vol)); } catch {}
  try {
    if (gain && ctx && !state.preview) { gain.gain.cancelScheduledValues(ctx.currentTime); gain.gain.setTargetAtTime(vol, ctx.currentTime, 0.05); }
    else if (el && !gain) el.volume = vol;
  } catch {}
  emit();
}
