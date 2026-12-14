/**
 * Pośrednik dla własnych kanałów YouTube (Cloudflare Workers, plan darmowy).
 * Przeglądarka nie może sama pobrać kanału RSS z youtube.com (brak nagłówków CORS),
 * więc ten skrypt pobiera go i odsyła stronie. Obsługuje tylko dwie operacje:
 *   GET /feed?id=UCxxxxxxxxxxxxxxxxxxxxxx   -> RSS kanału (XML)
 *   GET /resolve?h=@nazwa                  -> {"id":"UC...","title":"..."}
 * Nic nie zapisuje i nie przyjmuje innych adresów.
 */
const ALLOWED_ORIGINS = ["https://aceontheriver43.github.io", "http://localhost:8765"];
const ID_RE = /^UC[\w-]{22}$/;
const HANDLE_RE = /^@[\w.\-]{3,40}$/;

function cors(origin) {
  const ok = ALLOWED_ORIGINS.includes(origin);
  return { "Access-Control-Allow-Origin": ok ? origin : ALLOWED_ORIGINS[0], "Vary": "Origin" };
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const h = cors(req.headers.get("Origin") || "");
    if (req.method === "OPTIONS") return new Response(null, { headers: { ...h, "Access-Control-Allow-Methods": "GET" } });
    if (req.method !== "GET") return new Response("method", { status: 405, headers: h });
    const yt = { headers: { "User-Agent": "Mozilla/5.0 (feed reader)", "Cookie": "SOCS=CAI", "Accept-Language": "en" } };

    if (url.pathname === "/feed") {
      const id = url.searchParams.get("id") || "";
      if (!ID_RE.test(id)) return new Response("bad id", { status: 400, headers: h });
      const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`, { ...yt, cf: { cacheTtl: 900, cacheEverything: true } });
      return new Response(await r.text(), { status: r.status, headers: { ...h, "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=900" } });
    }
    if (url.pathname === "/resolve") {
      const hd = url.searchParams.get("h") || "";
      if (!HANDLE_RE.test(hd)) return new Response(JSON.stringify({ error: "bad handle" }), { status: 400, headers: { ...h, "Content-Type": "application/json" } });
      const r = await fetch(`https://www.youtube.com/${encodeURIComponent(hd).replace("%40", "@")}`, { ...yt, cf: { cacheTtl: 86400, cacheEverything: true } });
      const html = await r.text();
      const id = (html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) || html.match(/"externalId":"(UC[\w-]{22})"/) || [])[1];
      const title = (html.match(/<meta property="og:title" content="([^"]*)"/) || [])[1] || "";
      return new Response(JSON.stringify(id ? { id, title } : { error: "not found" }), { status: id ? 200 : 404, headers: { ...h, "Content-Type": "application/json", "Cache-Control": "public, max-age=86400" } });
    }
    return new Response("not found", { status: 404, headers: h });
  },
};
