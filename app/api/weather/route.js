import { weatherFromIcon } from '../../../lib/hkEnv';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// 香港天文台「地區天氣」開放資料。任何失敗都回 { ok:false }，場景會當作天晴。
const URL_HKO = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=rhrread&lang=tc';
let cache = { at: 0, body: null };

export async function GET() {
  if (cache.body && Date.now() - cache.at < 5 * 60e3) return Response.json(cache.body);
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch(URL_HKO, { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!r.ok) throw new Error('HKO ' + r.status);
    const j = await r.json();
    const icon = Array.isArray(j.icon) ? j.icon[0] : null;
    const temps = j.temperature?.data || [];
    const tp = temps.find((x) => /Observatory|天文台/.test(x.place)) || temps[0];
    const body = {
      ok: icon != null,
      ...weatherFromIcon(icon),
      temp: tp ? Number(tp.value) : null,
      humidity: j.humidity?.data?.[0]?.value ?? null,
      updated: j.updateTime || null,
    };
    cache = { at: Date.now(), body };
    return Response.json(body);
  } catch (e) {
    return Response.json({ ok: false, error: String(e?.message || e) });
  }
}
