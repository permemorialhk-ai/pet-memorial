// 香港時間（UTC+8）＋ 天氣 → 場景環境參數。純函數，伺服器／瀏覽器都可用。
export const HK_OFFSET = 8 * 3600e3;

/** 香港現在的「小時」(0–24 浮點) 與 day-of-year */
export function hkNow(date = new Date()) {
  const t = new Date(date.getTime() + HK_OFFSET);          // 把 UTC 欄位當作香港時間讀
  const hour = t.getUTCHours() + t.getUTCMinutes() / 60 + t.getUTCSeconds() / 3600;
  const start = Date.UTC(t.getUTCFullYear(), 0, 0);
  const doy = Math.floor((t.getTime() - start) / 864e5);
  return { hour, doy, label: String(t.getUTCHours()).padStart(2, '0') + ':' + String(t.getUTCMinutes()).padStart(2, '0') };
}

/** 香港日出／日落（小時），按全年日長變化的近似 */
export function sunTimes(doy) {
  const c = Math.cos((2 * Math.PI * (doy - 355)) / 365);   // 冬至附近 = 1
  return { sunrise: 6.3 + 0.65 * c, sunset: 18.4 - 0.75 * c };
}

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));   // sRGB → 線性（three.js 的 setRGB 需要線性值）
const hex = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));

const SKY = {
  day:  { top: hex('#2f78d0'), mid: hex('#74b6ee'), hor: hex('#d9ecf7') },
  dusk: { top: hex('#4a3f86'), mid: hex('#d9688a'), hor: hex('#ffb066') },
  night:{ top: hex('#02040d'), mid: hex('#071229'), hor: hex('#162748') },
};

/** 把 HKO 圖示編號轉成場景用的天氣 */
export function weatherFromIcon(icon) {
  const n = Number(icon);
  let gloom = 0, rain = 0, label = '天晴';
  if (n === 50 || n === 70 || n === 71 || n === 72 || n === 73 || n === 74 || n === 75) { label = n === 50 ? '天晴' : '天色良好'; }
  else if (n === 51 || n === 52 || n === 76 || n === 77) { gloom = 0.15; label = '間中有陽光'; }
  else if (n === 53 || n === 54) { gloom = 0.35; rain = 0.25; label = '陽光與驟雨'; }
  else if (n === 60) { gloom = 0.4; label = '多雲'; }
  else if (n === 61) { gloom = 0.6; label = '密雲'; }
  else if (n === 62) { gloom = 0.6; rain = 0.4; label = '微雨'; }
  else if (n === 63) { gloom = 0.7; rain = 0.7; label = '有雨'; }
  else if (n === 64 || n === 65) { gloom = 0.85; rain = 1; label = n === 65 ? '雷暴' : '大雨'; }
  else if (n >= 83 && n <= 85) { gloom = 0.45; label = n === 85 ? '煙霞' : '有霧'; }
  else if (n === 90 || n === 91) { label = n === 90 ? '炎熱' : '天氣暖'; }
  else if (n === 92 || n === 93) { gloom = 0.1; label = n === 92 ? '天氣涼' : '天氣寒冷'; }
  return { icon: n, gloom, rain, label };
}

/**
 * 計算環境。hourOverride 用於預覽（?time=night 或介面切換）。
 * 回傳的顏色都是 [r,g,b] 0–1。
 */
export function computeEnv({ hour, doy }, weather) {
  const { sunrise, sunset } = sunTimes(doy);
  // 太陽高度（-1 … 1），正午最高
  const d = hour < sunrise ? sunrise - hour : hour - sunset;
  const sunEl = hour >= sunrise && hour <= sunset
    ? Math.sin(Math.PI * (hour - sunrise) / (sunset - sunrise))      // 白天：0 → 1 → 0
    : -Math.min(1, d / 2.5) * 0.5;                                    // 夜晚：在地平線下
  const wDay = sstep(0.12, 0.45, sunEl);
  const wNight = 1 - sstep(-0.16, 0.02, sunEl);
  const wDusk = Math.max(0, 1 - wDay - wNight);
  const gloom = weather?.gloom || 0;
  const rain = weather?.rain || 0;

  const pick = (k) => {
    const d = SKY.day[k], u = SKY.dusk[k], n = SKY.night[k];
    const sum = wDay + wDusk + wNight || 1;
    return [0, 1, 2].map((i) => (d[i] * wDay + u[i] * wDusk + n[i] * wNight) / sum);
  };
  const grey = [0.46, 0.5, 0.56], greyN = [0.04, 0.05, 0.08];
  const gl = (c) => mix(c, mix(grey, greyN, wNight), gloom * (0.55 + 0.25 * (1 - wNight)));
  const top = gl(pick('top')), midc = gl(pick('mid')), hor = gl(pick('hor'));

  // 太陽方向（東升西落，偏南）；月亮與太陽相對
  const az = ((hour - 12) / 12) * Math.PI;
  const sunDir = normalize([Math.sin(az) * 0.9 + 0.5, Math.max(-0.4, sunEl) * 0.95 + (sunEl < 0 ? -0.05 : 0.05), -0.55 + Math.cos(az) * 0.2]);
  const mAz = az + Math.PI;
  const moonEl = Math.max(0.16, -sunEl * 0.2 + 0.2);
  const moonDir = normalize([0.28 + Math.sin(mAz) * 0.1, moonEl, -0.88]);

  const dayLight = wDay * (1 - gloom * 0.55);
  return {
    sunrise, sunset, sunEl, wDay, wDusk, wNight, gloom, rain,
    top, mid: midc, hor,
    sunDir, moonDir,
    stars: wNight * (1 - gloom * 0.9),
    moon: wNight * (1 - gloom * 0.85),
    sun: (1 - wNight) * (1 - gloom * 0.8),
    // 外部光
    sunColor: mix(mix([1, 0.96, 0.88], [1, 0.62, 0.38], wDusk), [0.5, 0.6, 0.9], wNight),
    sunIntensity: 0.12 + 1.4 * dayLight + 0.5 * wDusk + 0.25 * wNight,
    hemiSky: mix(mix([0.75, 0.85, 1], [1, 0.7, 0.6], wDusk), [0.18, 0.24, 0.42], wNight),
    hemiIntensity: 0.3 + 0.4 * dayLight + 0.2 * wDusk,
    windowLight: 0.3 + 1.0 * dayLight + 0.6 * wDusk,       // 玻璃牆外射入的光
    cityLights: Math.min(1, wNight + wDusk * 0.85 + gloom * 0.4 * wDay),    // 大廈窗燈
    exposure: 0.88 + 0.1 * wDay - 0.06 * gloom,
    indoor: 0.75 + 0.25 * wNight + 0.1 * wDusk,              // 室內燈光強度係數（日間較弱）
  };
}

function normalize(v) { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }

/** 解析 ?time= 參數（night | dusk | day | HH | HH:MM），回傳小時或 null */
export function parseTimeParam(v) {
  if (!v) return null;
  if (v === 'night') return 22;
  if (v === 'dusk') return 18.5;
  if (v === 'day') return 12.5;
  const m = /^(\d{1,2})(?::(\d{2}))?$/.exec(v);
  if (!m) return null;
  const h = Number(m[1]) + Number(m[2] || 0) / 60;
  return h >= 0 && h < 24 ? h : null;
}
