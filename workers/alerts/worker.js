/**
 * Should I Buy Bitcoin? – serwer powiadomień Premium (Cloudflare Workers, plan darmowy).
 *
 * Co robi:
 *  - przyjmuje z przeglądarki poziomy planu DCA użytkownika, subskrypcję Web Push i (opcjonalnie) adres e-mail,
 *  - co 2 minuty sprawdza cenę BTC (Kraken, zapasowo Bitstamp; PLN po kursie średnim NBP),
 *  - gdy cena spadnie do poziomu z planu, wysyła powiadomienie push i/lub e-mail (Brevo),
 *  - e-mail działa dopiero po kliknięciu linku potwierdzającego (double opt-in), każdy mail ma link „wypisz”.
 *
 * Czego NIE robi: nie ocenia, czy kupować; nie zna imienia ani portfela użytkownika; nie śledzi.
 *
 * Zmienne: ALLOWED_ORIGINS, SITE_URL (vars), MAIL_FROM (var), BREVO_API_KEY, VAPID_JWK (sekrety), DB (D1).
 * Testy lokalne: PRICE_OVERRIDE='{"USD":40000,"EUR":37000,"PLN":166000}', MAIL_DRY_RUN=1.
 */
import { sendPush, vapidPublic } from "./webpush.js";

const ID_RE = /^[a-z0-9-]{16,40}$/;
const EMAIL_RE = /^[^@\s<>"']{1,64}@[^@\s<>"']{1,180}\.[a-z]{2,24}$/i;
const CURS = ["PLN", "USD", "EUR"];
const MAX_LEVELS = 12, REARM = 1.03, SENDS_PER_RUN = 8, MAIL_DAILY_CAP = 250, CONFIRM_MAX = 3;
const DAY = 86400000;

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha = async (s) => hex(await crypto.subtle.digest("SHA-256", enc.encode(String(s))));
const rnd = (n = 18) => hex(crypto.getRandomValues(new Uint8Array(n)));
const escH = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function origins(env) { return String(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean); }
function corsH(env, origin) {
  const list = origins(env), ok = list.includes(origin);
  return { "Access-Control-Allow-Origin": ok ? origin : list[0] || "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" };
}
const json = (obj, status, h) => new Response(JSON.stringify(obj), { status: status || 200, headers: { ...h, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

function page(title, text, env, lang) {
  const back = env.SITE_URL || "/";
  return new Response(`<!doctype html><html lang="${lang === "en" ? "en" : "pl"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escH(title)}</title>
<body style="font:16px/1.5 system-ui,sans-serif;background:#09090B;color:#F4F4F5;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px"><main style="max-width:520px;background:#18181B;border:1px solid #27272A;border-radius:16px;padding:28px">
<h1 style="font-size:22px;margin:0 0 12px;color:#FF7029">${escH(title)}</h1><p>${text}</p><p><a style="color:#FF7029" href="${escH(back)}aplikacja/#plan-dca">${lang === "en" ? "Back to the website" : "Wróć na stronę"}</a></p></main></body></html>`,
  { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

/* ---------- dane ---------- */
function cleanLevels(arr, prev) {
  if (!Array.isArray(arr)) return [];
  const old = new Map((prev || []).map((x) => [x.id + "|" + x.p + "|" + x.c, x.hit ? 1 : 0]));
  return arr.slice(0, MAX_LEVELS).map((x) => {
    const p = +x.p, a = +x.a, c = CURS.includes(x.c) ? x.c : "PLN", id = String(x.id || "").replace(/[^\w-]/g, "").slice(0, 24) || rnd(4);
    if (!(p > 0 && p < 1e10)) return null;
    return { id, p, a: a > 0 && a < 1e10 ? a : 0, c, hit: old.get(id + "|" + p + "|" + c) || 0 };
  }).filter(Boolean);
}
function cleanPush(s) {
  if (!s || typeof s !== "object" || !s.endpoint || !s.keys) return null;
  let u; try { u = new URL(s.endpoint); } catch (e) { return null; }
  if (u.protocol !== "https:") return null;
  const p256dh = String(s.keys.p256dh || ""), auth = String(s.keys.auth || "");
  if (!/^[\w-]{80,100}$/.test(p256dh) || !/^[\w-]{16,30}$/.test(auth) || s.endpoint.length > 1000) return null;
  return { endpoint: s.endpoint, keys: { p256dh, auth } };
}
async function getRow(env, id) { return env.DB.prepare("SELECT * FROM subs WHERE id = ?").bind(id).first(); }
async function kvGet(env, k) { const r = await env.DB.prepare("SELECT v, t FROM kv WHERE k = ?").bind(k).first(); return r || null; }
async function kvSet(env, k, v) { await env.DB.prepare("INSERT INTO kv (k, v, t) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, t = excluded.t").bind(k, String(v), Date.now()).run(); }

/* ---------- ceny ---------- */
async function getJson(url) {
  const r = await fetch(url, { headers: { "User-Agent": "sib-alerts/1.0", Accept: "application/json" }, cf: { cacheTtl: 30 } });
  if (!r.ok) throw new Error(url + " HTTP " + r.status); return r.json();
}
async function usdPln(env) {
  const c = await kvGet(env, "fx");
  if (c && Date.now() - c.t < 6 * 3600000) return JSON.parse(c.v);
  try {
    const [u, e] = await Promise.all(["usd", "eur"].map((x) => getJson(`https://api.nbp.pl/api/exchangerates/rates/a/${x}/?format=json`)));
    const fx = { USD: u.rates[0].mid, EUR: e.rates[0].mid }; await kvSet(env, "fx", JSON.stringify(fx)); return fx;
  } catch (err) { if (c) return JSON.parse(c.v); throw err; }
}
export async function prices(env) {
  if (env.PRICE_OVERRIDE) return JSON.parse(env.PRICE_OVERRIDE);
  let usd, eur;
  try {
    const k = await getJson("https://api.kraken.com/0/public/Ticker?pair=XBTUSD,XBTEUR");
    for (const [name, v] of Object.entries(k.result || {})) { const last = +v.c[0]; if (/USD$/.test(name)) usd = last; if (/EUR$/.test(name)) eur = last; }
  } catch (e) { /* zapasowe źródło niżej */ }
  if (!usd) { const b = await getJson("https://www.bitstamp.net/api/v2/ticker/btcusd/"); usd = +b.last; }
  const fx = await usdPln(env);
  if (!eur) eur = usd * fx.USD / fx.EUR;
  return { USD: usd, EUR: eur, PLN: usd * fx.USD };
}

/* ---------- e-mail (Brevo, plan darmowy 300/dzień) ---------- */
async function mailQuota(env) {
  const key = "mail:" + new Date().toISOString().slice(0, 10), r = await kvGet(env, key), n = r ? +r.v : 0;
  if (n >= MAIL_DAILY_CAP) return false; await kvSet(env, key, n + 1); return true;
}
async function sendMail(env, to, subject, html, text, unsub) {
  if (!(await mailQuota(env))) return "quota";
  if (env.MAIL_DRY_RUN) { console.log("MAIL", to, subject, text); return "ok"; }
  if (!env.BREVO_API_KEY || !env.MAIL_FROM) return "off";
  const headers = unsub ? { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined;
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ sender: { email: env.MAIL_FROM, name: "Should I Buy Bitcoin?" }, to: [{ email: to }], subject, htmlContent: html, textContent: text, headers }),
  });
  return r.ok ? "ok" : "err";
}
function mailHtml(lines, foot) {
  return `<div style="font:15px/1.55 Arial,sans-serif;color:#18181B;max-width:560px">${lines.map((l) => `<p>${l}</p>`).join("")}<hr style="border:0;border-top:1px solid #ddd"><p style="font-size:12px;color:#666">${foot}</p></div>`;
}
const FOOT = {
  pl: (stop) => `Otrzymujesz tę wiadomość, bo włączono powiadomienia e-mail w planie DCA na stronie Should I Buy Bitcoin?. To przypomnienie o Twoim własnym planie, a nie rekomendacja inwestycyjna ani porada. Kryptoaktywa wiążą się z wysokim ryzykiem utraty środków. <a href="${stop}">Wyłącz powiadomienia e-mail</a>.`,
  en: (stop) => `You get this e-mail because e-mail alerts were enabled for a DCA plan on Should I Buy Bitcoin?. It is a reminder of your own plan, not an investment recommendation or advice. Crypto-assets carry a high risk of loss. <a href="${stop}">Turn off e-mail alerts</a>.`,
};
function base(env, req) { return env.SELF_URL || (req ? new URL(req.url).origin : ""); }
let SELF_SAVED = null;
async function rememberSelf(env, origin) {
  if (env.SELF_URL || SELF_SAVED === origin) return;
  const r = await kvGet(env, "self"); if (!r || r.v !== origin) await kvSet(env, "self", origin); SELF_SAVED = origin;
}
async function selfForCron(env) { if (env.SELF_URL) return env.SELF_URL; const r = await kvGet(env, "self"); return r ? r.v : ""; }

async function sendConfirm(env, row, self) {
  const en = row.lang === "en", link = `${self}/api/confirm?id=${row.id}&k=${row.em_key}`, stop = `${self}/api/stop?id=${row.id}&k=${row.em_key}`;
  const subject = en ? "Confirm e-mail alerts – Should I Buy Bitcoin?" : "Potwierdź powiadomienia e-mail – Should I Buy Bitcoin?";
  const lines = en
    ? ["Someone (hopefully you) asked to receive e-mail alerts when the Bitcoin price reaches levels in their DCA plan.", `<a href="${link}"><b>Confirm e-mail alerts</b></a>`, "If it was not you, ignore this e-mail – without confirmation we will not write again and the address is deleted after 7 days."]
    : ["Ktoś (mamy nadzieję, że Ty) poprosił o powiadomienia e-mail, gdy cena Bitcoina dojdzie do poziomów z jego planu DCA.", `<a href="${link}"><b>Potwierdzam powiadomienia e-mail</b></a>`, "Jeśli to nie Ty, zignoruj tę wiadomość. Bez potwierdzenia nie napiszemy ponownie, a adres usuniemy po 7 dniach."];
  return sendMail(env, row.email, subject, mailHtml(lines, FOOT[en ? "en" : "pl"](stop)), lines.join("\n\n").replace(/<[^>]+>/g, "") + "\n" + link, stop);
}

/* ---------- powiadomienie o poziomie ---------- */
function fmtMoney(x, c, lang) {
  const n = Math.round(x).toLocaleString(lang === "en" ? "en-US" : "pl-PL");
  return c === "PLN" ? n + " zł" : c === "EUR" ? n + " €" : "$" + n;
}
function levelMsg(row, lv, pc) {
  const en = row.lang === "en", L = (x) => fmtMoney(x, lv.c, row.lang);
  return {
    title: en ? `BTC reached your level ${L(lv.p)}` : `BTC osiągnął Twój poziom ${L(lv.p)}`,
    body: (en ? `Price now: ${L(pc)}.` : `Cena teraz: ${L(pc)}.`) + (lv.a ? (en ? ` Amount in your plan: ${L(lv.a)}.` : ` Kwota w Twoim planie: ${L(lv.a)}.`) : "") + (en ? " Reminder of your own plan, not advice." : " Przypomnienie o Twoim planie, nie porada."),
  };
}
async function notify(env, row, lv, pc, self, custom) {
  const m = custom || levelMsg(row, lv, pc), out = { push: null, mail: null };
  if (row.push && env.VAPID_JWK) {
    try {
      const sub = JSON.parse(row.push), jwk = JSON.parse(env.VAPID_JWK);
      const st = await sendPush(sub, JSON.stringify({ t: m.title, b: m.body, tag: "sib-dca-" + lv.id, url: (env.SITE_URL || "") + "aplikacja/#plan-dca" }), jwk, "mailto:" + (env.MAIL_FROM || "alerts@example.com"));
      out.push = st;
      if (st === 404 || st === 410) { row.push = null; await env.DB.prepare("UPDATE subs SET push = NULL WHERE id = ?").bind(row.id).run(); }
    } catch (e) { out.push = "err"; }
  }
  if (row.email && row.em_st === "ok") {
    const en = row.lang === "en", stop = `${self}/api/stop?id=${row.id}&k=${row.em_key}`, site = (env.SITE_URL || "") + "aplikacja/#plan-dca";
    const lines = [m.body.replace(/ (Przypomnienie|Reminder).*$/, ""), en ? `Your plan: <a href="${site}">${site}</a>` : `Twój plan: <a href="${site}">${site}</a>`];
    out.mail = await sendMail(env, row.email, m.title, mailHtml(["<b>" + escH(m.title) + "</b>", ...lines], FOOT[en ? "en" : "pl"](stop)), m.title + "\n\n" + lines.join("\n").replace(/<[^>]+>/g, ""), stop);
  }
  return out;
}

export async function runCheck(env, self) {
  const px = await prices(env);
  const { results } = await env.DB.prepare("SELECT * FROM subs WHERE levels != '[]' AND (push IS NOT NULL OR em_st = 'ok')").all();
  let sends = 0; const log = [];
  for (const row of results || []) {
    let lv; try { lv = JSON.parse(row.levels); } catch (e) { continue; }
    let changed = false;
    for (const x of lv) {
      const pc = px[x.c]; if (!pc) continue;
      if (x.hit && pc > x.p * REARM) { x.hit = 0; changed = true; }
      else if (!x.hit && pc <= x.p) {
        if (sends >= SENDS_PER_RUN) continue;           // reszta w następnym przebiegu (za 2 min)
        x.hit = 1; changed = true; sends++;
        // zapis przed wysyłką: lepiej nie wysłać raz niż wysyłać w kółko
        await env.DB.prepare("UPDATE subs SET levels = ? WHERE id = ?").bind(JSON.stringify(lv), row.id).run();
        log.push({ id: row.id, level: x.p, cur: x.c, ...(await notify(env, row, x, pc, self)) });
      }
    }
    if (changed) await env.DB.prepare("UPDATE subs SET levels = ? WHERE id = ?").bind(JSON.stringify(lv), row.id).run();
  }
  const now = Date.now();
  await env.DB.prepare("UPDATE subs SET email = NULL, em_st = NULL WHERE em_st = 'pending' AND updated < ?").bind(now - 7 * DAY).run();
  await env.DB.prepare("DELETE FROM subs WHERE (push IS NULL AND (email IS NULL OR em_st != 'ok') AND updated < ?) OR updated < ?").bind(now - 7 * DAY, now - 400 * DAY).run();
  await env.DB.prepare("DELETE FROM kv WHERE k LIKE 'mail:%' AND t < ?").bind(now - 3 * DAY).run();
  return { prices: px, sends, log };
}

/* ---------- API ---------- */
async function readBody(req) { const t = await req.text(); if (t.length > 8000) throw new Error("too big"); return JSON.parse(t || "{}"); }
async function auth(env, b) {
  if (!ID_RE.test(String(b.id || "")) || typeof b.tok !== "string" || b.tok.length < 20 || b.tok.length > 100) return { err: "bad id" };
  const row = await getRow(env, b.id);
  if (row && row.tok !== (await sha(b.tok))) return { err: "forbidden" };
  return { row };
}

async function api(req, env, path, h) {
  const self = base(env, req);
  if (path === "/api/vapid" && req.method === "GET") {
    if (!env.VAPID_JWK) return json({ error: "push off" }, 503, h);
    return json({ key: vapidPublic(JSON.parse(env.VAPID_JWK)), mail: !!(env.BREVO_API_KEY && env.MAIL_FROM) || !!env.MAIL_DRY_RUN }, 200, { ...h, "Cache-Control": "public, max-age=3600" });
  }
  if (path === "/api/confirm" || path === "/api/stop") {
    const u = new URL(req.url), id = u.searchParams.get("id") || "", k = u.searchParams.get("k") || "";
    const row = ID_RE.test(id) ? await getRow(env, id) : null, en = row && row.lang === "en";
    if (!row || !row.em_key || row.em_key !== k) return page(en ? "Link expired" : "Link nieaktualny", en ? "This link is no longer valid. You can manage alerts on the website." : "Ten link jest już nieważny. Powiadomieniami zarządzasz na stronie.", env, row && row.lang);
    if (path === "/api/confirm") {
      await env.DB.prepare("UPDATE subs SET em_st = 'ok', updated = ? WHERE id = ?").bind(Date.now(), id).run();
      return page(en ? "E-mail alerts on" : "Powiadomienia e-mail włączone", en ? "Done. We will write when the BTC price reaches a level from your DCA plan. Each e-mail has a link to turn alerts off." : "Gotowe. Napiszemy, gdy cena BTC dojdzie do poziomu z Twojego planu DCA. W każdym mailu jest link do wyłączenia powiadomień.", env, row.lang);
    }
    if (req.method === "GET" && u.searchParams.get("go") !== "1") {
      // Skanery poczty otwierają linki – wypisujemy dopiero po kliknięciu przycisku (albo przez List-Unsubscribe-Post).
      return page(en ? "Turn off e-mail alerts?" : "Wyłączyć powiadomienia e-mail?", `<a style="display:inline-block;background:#FF7029;color:#09090B;padding:10px 18px;border-radius:10px;font-weight:700;text-decoration:none" href="?id=${escH(id)}&k=${escH(k)}&go=1">${en ? "Yes, turn off" : "Tak, wyłącz"}</a>`, env, row.lang);
    }
    await env.DB.prepare("UPDATE subs SET email = NULL, em_st = NULL, em_key = NULL, updated = ? WHERE id = ?").bind(Date.now(), id).run();
    return page(en ? "E-mail alerts off" : "Powiadomienia e-mail wyłączone", en ? "Your address has been deleted from our database." : "Twój adres został usunięty z naszej bazy.", env, row.lang);
  }
  if (req.method !== "POST") return json({ error: "method" }, 405, h);
  const origin = req.headers.get("Origin") || "";
  if (!origins(env).includes(origin)) return json({ error: "origin" }, 403, h);
  let b; try { b = await readBody(req); } catch (e) { return json({ error: "bad json" }, 400, h); }
  const a = await auth(env, b); if (a.err) return json({ error: a.err }, a.err === "forbidden" ? 403 : 400, h);
  let row = a.row; const now = Date.now();

  if (path === "/api/delete") {
    if (row) await env.DB.prepare("DELETE FROM subs WHERE id = ?").bind(b.id).run();
    return json({ ok: true, deleted: !!row }, 200, h);
  }
  if (path === "/api/test") {
    if (!row || !row.push) return json({ error: "no push" }, 400, h);
    const en = row.lang === "en";
    const t = en ? { title: "Test: alerts work", body: "This is how an alert looks when BTC reaches a level from your DCA plan." } : { title: "Test: powiadomienia działają", body: "Tak wygląda alert, gdy BTC dojdzie do poziomu z Twojego planu DCA." };
    const r = await notify(env, { ...row, email: null }, { id: "test", p: 0, a: 0, c: "PLN" }, 0, self, t).catch(() => ({ push: "err" }));
    return json({ ok: r.push === 201, status: r.push, msg: en ? "Test sent." : "Wysłano test." }, 200, h);
  }
  if (path === "/api/sync") {
    if (!row && b.accept !== true) return json({ error: "accept terms" }, 400, h);
    const lang = b.lang === "en" ? "en" : "pl";
    const levels = cleanLevels(b.levels, row ? JSON.parse(row.levels || "[]") : []);
    let push = row ? row.push : null;
    if (b.push === null) push = null; else if (b.push !== undefined) { const p = cleanPush(b.push); if (!p) return json({ error: "bad push" }, 400, h); push = JSON.stringify(p); }
    let email = row ? row.email : null, emSt = row ? row.em_st : null, emKey = row ? row.em_key : null, emSent = row ? row.em_sent || 0 : 0, sendConf = false;
    if (b.email !== undefined) {
      const e = String(b.email || "").trim().toLowerCase();
      if (!e) { email = null; emSt = null; emKey = null; }
      else if (!EMAIL_RE.test(e)) return json({ error: "bad email" }, 400, h);
      else if (e !== email || (emSt === "pending" && b.resend === true)) {
        if (emSent >= CONFIRM_MAX) return json({ error: "too many" }, 429, h);
        email = e; emSt = "pending"; emKey = rnd(); emSent++; sendConf = true;
      }
    }
    if (row) await env.DB.prepare("UPDATE subs SET push = ?, email = ?, em_st = ?, em_key = ?, em_sent = ?, lang = ?, levels = ?, updated = ? WHERE id = ?").bind(push, email, emSt, emKey, emSent, lang, JSON.stringify(levels), now, b.id).run();
    else await env.DB.prepare("INSERT INTO subs (id, tok, push, email, em_st, em_key, em_sent, lang, levels, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(b.id, await sha(b.tok), push, email, emSt, emKey, emSent, lang, JSON.stringify(levels), now, now).run();
    row = await getRow(env, b.id);
    let mail = null; if (sendConf) mail = await sendConfirm(env, row, self);
    return json({ ok: true, push: !!row.push, email: row.email ? row.em_st : null, mail, hits: JSON.parse(row.levels).filter((x) => x.hit).map((x) => x.id) }, 200, h);
  }
  return json({ error: "not found" }, 404, h);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), h = corsH(env, req.headers.get("Origin") || "");
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    try {
      if (url.pathname.startsWith("/api/")) { if (url.pathname === "/api/vapid") await rememberSelf(env, url.origin); return await api(req, env, url.pathname, h); }
      if (url.pathname === "/") return new Response("Should I Buy Bitcoin? – serwer powiadomień. Nic tu do oglądania.", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
      if (env.ALLOW_TEST_RUN && url.pathname === "/__run") return json(await runCheck(env, url.origin), 200, h);
      return new Response("not found", { status: 404 });
    } catch (e) { console.error("ERR", e && e.stack || e); return json({ error: "server" }, 500, h); }
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(selfForCron(env).then((self) => runCheck(env, self))); },
};
