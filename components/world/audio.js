// 純音樂盒 BGM：WebAudio 即時合成，不需要音效檔。
// 無頌缽、無海浪、無噪音、無低頻共鳴：只有高音區嘅清脆音樂盒音色，音量柔和。
// 需要使用者按下開關後才會啟動（瀏覽器規定）。API：setOn(v) / setZone(z) / on / dispose()

// 原創輕柔旋律（C 大調五聲音階為主），每個音 [音階度, 拍數]；0 = 休止
const SC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5]; // C5 D5 E5 G5 A5 C6 D6 E6
const MELODY = [
  [2, 1], [3, 1], [4, 1.5], [3, 0.5], [2, 1], [0, 1],
  [3, 1], [4, 1], [5, 1.5], [4, 0.5], [3, 1], [0, 1],
  [4, 1], [5, 1], [6, 1], [5, 1], [4, 1], [3, 1],
  [2, 1], [3, 1], [1, 2], [0, 2],
  [1, 1], [2, 1], [3, 1.5], [2, 0.5], [1, 1], [0, 1],
  [0.0, 0], [2, 1], [3, 1], [4, 2], [0, 2],
  [5, 1], [4, 1], [3, 1], [2, 1], [3, 1], [1, 1],
  [2, 3], [0, 3],
];
const BASS = [[0, 1046.5 / 4], [4, 783.99 / 2], [8, 880 / 4], [12, 783.99 / 2]];   // 偏高嘅伴奏單音（≥ 260Hz，唔會有低頻）
const ZONE = { hall: [1, 70], promenade: [1, 66], outdoor: [1, 66], chapel: [1, 62], temple: [1, 60], planet: [1.5, 78], rooftop: [1.2, 58] };   // [音高倍率, BPM]

export function createAudio() {
  let ctx, master, dry, on = false, ducked = false, timer = 0, ready = false, zone = 'hall';
  let idx = 0, nextT = 0, bar = 0;

  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0;
    // 濾走 <300Hz，只剩清脆高音；輕柔低通避免刺耳
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300; hp.Q.value = 0.5;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.Q.value = 0.4;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3;
    master.connect(hp); hp.connect(lp); lp.connect(comp); comp.connect(ctx.destination);
    dry = ctx.createGain(); dry.gain.value = 1; dry.connect(master);
    // 短促回音（營造音樂盒共鳴箱，無長尾、無低頻）
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.23; const fb = ctx.createGain(); fb.gain.value = 0.28; const wet = ctx.createGain(); wet.gain.value = 0.3;
    const wlp = ctx.createBiquadFilter(); wlp.type = 'lowpass'; wlp.frequency.value = 3200;
    dry.connect(dl); dl.connect(wlp); wlp.connect(fb); fb.connect(dl); wlp.connect(wet); wet.connect(master);
    ready = true;
  }
  // 音樂盒音色：基音 + 微弱金屬泛音（2.76 倍），快速起音、柔和衰減
  function tine(f, t, vol, dur = 1.6) {
    for (const [m, v, d] of [[1, 1, dur], [2.76, 0.12, dur * 0.35], [4.1, 0.04, dur * 0.2]]) {
      const o = ctx.createOscillator(), e = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * m;
      e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(vol * v, t + 0.006); e.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(e); e.connect(dry); o.start(t); o.stop(t + d + 0.05);
    }
  }
  function schedule() {
    if (!ready || !on || ctx.state !== 'running') return;
    const [pm, bpm] = ZONE[zone] || ZONE.hall, beat = 60 / bpm;
    if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.1;
    while (nextT < ctx.currentTime + 1.2) {
      const [deg, len] = MELODY[idx];
      if (len > 0 && deg > 0) tine(SC[deg - 1] * pm, nextT, 0.16, 1.8);
      if (len > 0 && deg === 0) { /* 休止 */ }
      // 每小節頭尾嘅輕柔伴奏
      const bt = (bar % 16);
      for (const [b, f] of BASS) if (Math.abs(bt - b) < 1e-6 && deg !== 0) tine(f * pm, nextT, 0.06, 1.4);
      bar += len; nextT += Math.max(len, 0.0001) * beat;
      idx = (idx + 1) % MELODY.length;
      if (idx === 0) { bar = 0; nextT += beat * 2; }
    }
  }
  const apply = (tc = 0.5) => { if (ready) master.gain.setTargetAtTime(on && !ducked ? 0.32 : 0, ctx.currentTime, tc); };
  return {
    setOn(v) { on = v; if (v) { if (!ctx) init(); ctx.resume(); nextT = 0; if (!timer) timer = setInterval(schedule, 300); } apply(); },
    setZone(z) { zone = z; },
    // 靈位音樂盒開／關時淡出／淡入（只調音量，唔改音色）：淡出約 1 秒、淡入約 2 秒
    duck(v) { ducked = v; apply(v ? 0.2 : 0.4); },
    get on() { return on; },
    dispose() { clearInterval(timer); timer = 0; try { ctx && ctx.close(); } catch {} },
  };
}
