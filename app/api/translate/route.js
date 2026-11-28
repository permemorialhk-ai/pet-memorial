export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// POST /api/translate { text } → { zh }  把非中文紀念語翻成繁體中文。
// 有 ANTHROPIC_API_KEY（伺服器環境變數）就用 Claude；冇就用 MyMemory 免費翻譯（有每日額度，品質一般）。
const g = globalThis, cache = (g.__trCache ||= new Map()), hits = (g.__trHits ||= new Map());
const CJK = /[一-鿿]/g, OTHER = /[A-Za-zÀ-ɏЀ-ӿ぀-ヿ가-힯]/g;
const isChinese = (t) => (t.match(CJK) || []).length >= (t.match(OTHER) || []).length && (t.match(CJK) || []).length > 0 && !/[぀-ヿ가-힯]/.test(t);

export async function POST(req) {
  try {
    const b = await req.json().catch(() => ({})), text = String(b?.text || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 120);
    if (!text) return Response.json({ error: 'bad request' }, { status: 400 });
    if (isChinese(text)) return Response.json({ zh: text, same: true });
    if (cache.has(text)) return Response.json({ zh: cache.get(text) });
    const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim(), now = Date.now(), h = (hits.get(ip) || []).filter((t) => now - t < 60e3);
    if (h.length >= 20) return Response.json({ error: 'too many' }, { status: 429 });
    hits.set(ip, [...h, now]);
    let zh = '';
    const key = (process.env.ANTHROPIC_API_KEY || '').trim();
    if (key) {
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 300, messages: [{ role: 'user', content: '把以下寵物紀念語翻譯成自然、溫柔嘅繁體中文。只輸出譯文，唔好加任何解釋或引號：\n\n' + text }] }) });
      const j = await r.json().catch(() => ({}));
      zh = String(j?.content?.[0]?.text || '').trim();
    } else {
      const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=' + encodeURIComponent('Autodetect|zh-TW'));
      const j = await r.json().catch(() => ({}));
      zh = String(j?.responseData?.translatedText || '').trim();
      if (j?.responseStatus && Number(j.responseStatus) !== 200) zh = '';
    }
    zh = zh.slice(0, 300);
    if (!zh) return Response.json({ error: 'unavailable' }, { status: 502 });
    cache.set(text, zh); if (cache.size > 500) cache.delete(cache.keys().next().value);
    return Response.json({ zh });
  } catch (e) { console.error('[translate]', e?.message || e); return Response.json({ error: 'unavailable' }, { status: 502 }); }
}
