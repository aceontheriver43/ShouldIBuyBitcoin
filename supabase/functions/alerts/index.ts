// Should I Buy Bitcoin? – wysyłka powiadomień push (Supabase Edge Function, plan darmowy).
// Dwa wejścia: pg_cron co 5 minut (nagłówek x-cron) i przycisk „Wyślij test” (token zalogowanego użytkownika).
// Bez weryfikacji tokenu przez bramę (verify_jwt = false), bo oba wejścia sprawdza sama funkcja.
import { check } from "./check.js";
import { newVapidJwk, sendPush, vapidPublic } from "./webpush.js";

const SITE = "https://aceontheriver43.github.io/ShouldIBuyBitcoin/nowa/";
const URL_ = Deno.env.get("SUPABASE_URL"), KEY = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default, PUB = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST" };
const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function rpc(name, args, token) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: token ? PUB : KEY, "Content-Type": "application/json", ...(token ? { Authorization: token } : {}) }, body: JSON.stringify(args || {}) });
  const t = await r.text(); if (!r.ok) throw new Error(name + " " + r.status + " " + t.slice(0, 200)); return t ? JSON.parse(t) : null;
}
async function get(url) { const r = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(url + " " + r.status); return r.json(); }

async function prices() {
  let usd = 0, eur = 0;
  try { for (const [k, v] of Object.entries((await get("https://api.kraken.com/0/public/Ticker?pair=XBTUSD,XBTEUR")).result || {})) { if (/USD$/.test(k)) usd = +v.c[0]; if (/EUR$/.test(k)) eur = +v.c[0]; } } catch (e) { console.error(String(e)); }
  if (!(usd > 0)) usd = +(await get("https://www.bitstamp.net/api/v2/ticker/btcusd/")).last;
  let fx;
  try { const [u, e] = await Promise.all(["usd", "eur"].map((c) => get(`https://api.nbp.pl/api/exchangerates/rates/a/${c}/?format=json`))); fx = { USD: u.rates[0].mid, EUR: e.rates[0].mid }; }
  catch (e) { console.error(String(e)); fx = (await get(SITE + "data/state.json")).market.fx; }
  if (!(usd > 0 && fx.USD > 0 && fx.EUR > 0)) throw new Error("ceny");
  return { USD: usd, PLN: usd * fx.USD, EUR: eur > 0 ? eur : usd * fx.USD / fx.EUR };
}

async function send(dev, msg, jwk) {
  try {
    const st = await sendPush({ endpoint: dev.endpoint, keys: { p256dh: dev.p256dh, auth: dev.auth } }, JSON.stringify(msg), jwk, SITE);
    if (st === 404 || st === 410) await rpc("alerts_gone", { p_id: dev.id });
    else if (st >= 300) console.error("push", new URL(dev.endpoint).host, st);
    return st;
  } catch (e) { console.error("push", String(e)); return 0; }
}

async function run(secret) {
  const b = await rpc("alerts_batch", { p_secret: secret });
  if (!b.jwk) { const j = await newVapidJwk(); await rpc("alerts_keys", { p_jwk: j, p_public: vapidPublic(j) }); return { keys: true }; }
  if (!b.rows.length) return { users: 0, sent: 0 };
  const px = await prices().catch((e) => { console.error(String(e)); return null; }), now = new Date(); let sent = 0;
  for (let i = 0; i < b.rows.length; i += 10) await Promise.all(b.rows.slice(i, i + 10).map(async (row) => {
    try {
      const r = check(row, px, now);
      // zapis przed wysyłką: lepiej raz nie wysłać niż wysyłać w kółko
      if (JSON.stringify(r.state) !== JSON.stringify(row.state)) await rpc("alerts_sent", { p_user: row.user_id, p_state: r.state });
      for (const m of r.out) for (const d of row.devices) if (await send(d, m, b.jwk) === 201) sent++;
    } catch (e) { console.error(String(e)); }
  }));
  return { users: b.rows.length, sent, price: !!px };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const cron = req.headers.get("x-cron"); if (cron) return json(await run(cron));
    const token = req.headers.get("authorization"); if (!token) return json({ error: "login_required" }, 401);
    const { endpoint, lang } = await req.json(), dev = await rpc("alerts_device", { p_endpoint: String(endpoint || "") }, token);
    if (!dev) return json({ error: "no_device" }, 404);
    const en = lang === "en";
    const st = await send(dev, { t: en ? "Test: alerts work" : "Test: powiadomienia działają", b: en ? "This is how an alert about your plan looks." : "Tak wygląda powiadomienie o Twoim planie.", tag: "sib-test", url: "aplikacja/#plan-dca" }, await rpc("alerts_jwk"));
    return json({ ok: st === 201, status: st }, st === 201 ? 200 : 502);
  } catch (e) { console.error(String(e)); const m = String(e); return json({ error: /forbidden|login_required| 401 /.test(m) ? "login_required" : "server" }, /forbidden|login_required| 401 /.test(m) ? 401 : 500); }
});
