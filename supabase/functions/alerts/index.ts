// Should I Buy Bitcoin? – wysyłka alertów o planie (Supabase Edge Function, plan darmowy).
// Alerty idą jako powiadomienia push i e-mail. Wejścia: pg_cron co 5 minut (nagłówek x-cron), przycisk „Wyślij test” (token zalogowanego
// użytkownika), wypisanie z maili jednym kliknięciem (?u=) i pytanie strony, czy e-mail jest skonfigurowany (GET).
// Bez weryfikacji tokenu przez bramę (verify_jwt = false), bo oba wejścia sprawdza sama funkcja.
import { check } from "./check.js";
import { smtp } from "./smtp.js";
import { newVapidJwk, sendPush, vapidPublic } from "./webpush.js";

const SITE = "https://aceontheriver43.github.io/ShouldIBuyBitcoin/nowa/";
const URL_ = Deno.env.get("SUPABASE_URL"), KEY = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default, PUB = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "GET, POST" };
const json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// skrzynka nadawcy: sekrety funkcji w panelu Supabase. Bez nich działa tylko push.
const MAIL = { host: Deno.env.get("SMTP_HOST") || "smtp.gmail.com", port: +(Deno.env.get("SMTP_PORT") || 465), user: (Deno.env.get("SMTP_USER") || "").trim(), pass: (Deno.env.get("SMTP_PASS") || "").replace(/\s/g, "") };
const mailOn = () => !!(MAIL.user && MAIL.pass);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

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

async function mail(to, msgs, lang, unsub) {
  const en = lang === "en", off = SITE + "aplikacja/#sib-alerts";
  const foot = en ? "You get this e-mail because you turned on e-mail alerts about your plan. Turn them off: " : "Dostajesz ten list, bo e-mail o Twoim planie jest włączony na Twoim koncie. Wyłączysz go tutaj: ";
  const m = { from: MAIL.user, name: "Should I Buy Bitcoin?", to, id: crypto.randomUUID(), subject: msgs.length > 1 ? msgs[0].t + (en ? " and " : " i ") + (msgs.length - 1) + (en ? " more" : " więcej") : msgs[0].t,
    text: msgs.map((x) => x.t + "\n" + x.b + "\n" + SITE + x.url).join("\n\n") + "\n\n--\n" + foot + off,
    html: '<div style="font:16px/1.5 Arial,sans-serif;color:#18181b;max-width:520px">' + msgs.map((x) => `<h2 style="font-size:19px;margin:0 0 6px">${esc(x.t)}</h2><p style="margin:0 0 10px">${esc(x.b)}</p><p style="margin:0 0 24px"><a href="${SITE + x.url}" style="color:#a16207">${en ? "Open your plan" : "Otwórz swój plan"}</a></p>`).join("") + `<p style="font-size:13px;color:#71717a;border-top:1px solid #e4e4e7;padding-top:12px">${esc(foot)}<a href="${off}" style="color:#71717a">${en ? "alert settings" : "ustawienia powiadomień"}</a>.</p></div>`,
    headers: { "Auto-Submitted": "auto-generated", ...(unsub ? { "List-Unsubscribe": `<${URL_}/functions/v1/alerts?u=${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {}) } };
  try { await smtp(MAIL, m); return true; } catch (e) { console.error("mail", String(e)); return false; }
}
const phase = async () => { const r = (await get(SITE + "data/home.json")).phase.runs; return r[r.length - 1].ph; };

async function run(secret) {
  const b = await rpc("alerts_batch", { p_secret: secret });
  if (!b.jwk) { const j = await newVapidJwk(); await rpc("alerts_keys", { p_jwk: j, p_public: vapidPublic(j) }); return { keys: true }; }
  if (!b.rows.length) return { users: 0, sent: 0 };
  const px = await prices().catch((e) => { console.error(String(e)); return null; }), now = new Date(); let sent = 0, mails = 0;
  const ph = b.rows.some((r) => r.plan && r.plan.budget && r.plan.day) ? await phase().catch((e) => { console.error(String(e)); return null; }) : null;
  for (let i = 0; i < b.rows.length; i += 10) await Promise.all(b.rows.slice(i, i + 10).map(async (row) => {
    try {
      const r = check(row, px, now, ph);
      // zapis przed wysyłką: lepiej raz nie wysłać niż wysyłać w kółko
      if (JSON.stringify(r.state) !== JSON.stringify(row.state)) await rpc("alerts_sent", { p_user: row.user_id, p_state: r.state });
      for (const m of r.out) for (const d of row.devices || []) if (await send(d, m, b.jwk) === 201) sent++;
      // jeden list na osobę i sprawdzenie; limity dzienne pilnuje baza, żeby zostało miejsce na listy z rejestracji
      if (r.out.length && row.mail && mailOn()) { const to = await rpc("alerts_mail_slot", { p_user: row.user_id }); if (to && await mail(to, r.out, row.lang, row.unsub)) mails++; }
    } catch (e) { console.error(String(e)); }
  }));
  return { users: b.rows.length, sent, mails, price: !!px };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const u = new URL(req.url).searchParams.get("u");
  if (req.method === "GET") return u ? new Response(null, { status: 303, headers: { Location: SITE + "aplikacja/#sib-alerts" } }) : json({ mail: mailOn() });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    if (u) { if (/^[0-9a-f-]{36}$/.test(u)) await rpc("alerts_unsub", { p_token: u }); return json({ ok: true }); }
    const cron = req.headers.get("x-cron"); if (cron) {
      if (new URL(req.url).searchParams.has("mailcheck")) { await rpc("alerts_batch", { p_secret: cron }); return json({ set: mailOn(), smtp: await smtp(MAIL, null).catch((e) => String(e)) }); }
      return json(await run(cron));
    }
    const token = req.headers.get("authorization"); if (!token) return json({ error: "login_required" }, 401);
    const { endpoint, lang, mail: byMail } = await req.json();
    if (byMail) {
      if (!mailOn()) return json({ error: "mail_off" }, 503);
      const to = await rpc("alerts_mail_test", {}, token); if (!to) return json({ error: "mail_limit" }, 429);
      const ok = await mail(to, [lang === "en" ? { t: "Test: e-mail alerts work", b: "This is how an alert about your plan looks.", url: "aplikacja/#plan-dca" } : { t: "Test: alerty e-mail działają", b: "Tak wygląda list o Twoim planie.", url: "aplikacja/#plan-dca" }], lang, null);
      return json({ ok }, ok ? 200 : 502);
    }
    const dev = await rpc("alerts_device", { p_endpoint: String(endpoint || "") }, token);
    if (!dev) return json({ error: "no_device" }, 404);
    const en = lang === "en";
    const st = await send(dev, { t: en ? "Test: alerts work" : "Test: powiadomienia działają", b: en ? "This is how an alert about your plan looks." : "Tak wygląda powiadomienie o Twoim planie.", tag: "sib-test", url: "aplikacja/#plan-dca" }, await rpc("alerts_jwk"));
    return json({ ok: st === 201, status: st }, st === 201 ? 200 : 502);
  } catch (e) { console.error(String(e)); const m = String(e); return json({ error: /forbidden|login_required| 401 /.test(m) ? "login_required" : "server" }, /forbidden|login_required| 401 /.test(m) ? 401 : 500); }
});
