/* Poranna prasówka: jedno wydanie dziennie, od 5:00 czasu polskiego. Bez AI, tylko z danych, które strona już ma.
   Zapisuje data/press.json (7 ostatnich wydań). Wydanie po zapisaniu się nie zmienia, więc każdy czyta to samo.
   Z wiadomości bierze wyłącznie tytuł, źródło, datę i link.
   Użycie: node nowa/scripts/build_press.mjs [--force]   (--force składa dzisiejsze wydanie od nowa) */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const H = 36e5, KEEP = 7, FROM = 5, here = dirname(fileURLToPath(import.meta.url)), DATA = join(here, "../data");
const engine = createRequire(import.meta.url)(join(here, "../assets/sib-engine.js"));
const ms = x => { const t = Date.parse(x); return isFinite(t) ? t : null; };
const parts = (t, tz) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(t).map(p => [p.type, p.value]));

/* data i godzina w Polsce */
export function local(t) { const p = parts(t, "Europe/Warsaw"); return { d: `${p.year}-${p.month}-${p.day}`, h: +p.hour }; }
/* chwila z daty i godziny w podanej strefie */
export function zoned(d, time, tz) {
  const want = Date.parse(`${d}T${time}:00Z`), p = parts(want, tz);
  return want - (Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`) - want);
}
export const due = (t, eds) => { const l = local(t); return l.h >= FROM && !eds.some(e => e.id === l.d); };

/* ten sam temat opisany innymi słowami: co najmniej 3 wspólne znaczące wyrazy (bez „bitcoin” i „krypto”) */
const words = t => new Set(t.toLowerCase().split(/[^\p{L}\d]+/u).filter(w => w.length >= 4).map(w => w.slice(0, 5)).filter(w => !["bitco", "crypt", "krypt", "krypo"].includes(w)));
export const sameTopic = (a, b) => { const B = words(b); return [...words(a)].filter(w => B.has(w)).length >= 3; };

/* najwyżej n tytułów: bez powtórzeń tematu, do 2 z jednego źródła i kategorii; min. miejsc dla danego języka */
export function pick(items, names, since, now, n = 5, lang = null, min = 0) {
  const rank = x => Object.values(x.w || {}).reduce((a, b) => a + (typeof b === "number" ? b : 0), 0) + (["sec", "reg"].includes(x.c) ? 8 : 0) + Math.min(10, 5 * ((x.n || 1) - 1));
  const fresh = items.filter(x => x.t && /^https?:/.test(x.u || "") && x.y !== "spons" && ms(x.p) != null && ms(x.p) > since && ms(x.p) <= now)
    .sort((a, b) => rank(b) - rank(a) || ms(b.p) - ms(a.p));
  const out = [], keys = new Set(), src = {}, cat = {};
  const take = list => { for (const x of list) {
    if (out.length >= n) return; const k = x.k || x.id;
    if (keys.has(k) || (src[x.s] || 0) >= 2 || (cat[x.c] || 0) >= 2 || out.some(y => sameTopic(x.t, y.t))) continue;
    keys.add(k); src[x.s] = (src[x.s] || 0) + 1; cat[x.c] = (cat[x.c] || 0) + 1; out.push(x);
  } };
  if (lang && min) { const all = n; n = min; take(fresh.filter(x => x.l === lang)); n = all; }
  take(fresh);
  return out.sort((a, b) => rank(b) - rank(a)).map(x => ({ t: x.t.slice(0, 200), u: x.u, s: names[x.s] || x.s, p: x.p, c: x.c, l: x.l }));
}

export function build(now, { state, daily, home, news, events }, prevEd) {
  const E = engine.create({}), iso = new Date(now).toISOString(), id = local(now).d, mk = state.market || {};
  const e = E.evalAt(state, now), ph = E.phaseStatus(home && home.phase, e.phase);
  /* z czym porównujemy: poprzednie wydanie, a gdy go nie ma, ostatni zapis z poprzedniego dnia */
  let prev = null;
  if (prevEd && now - ms(prevEd.at) < 60 * H) prev = { at: prevEd.at, o: prevEd.o, r: prevEd.r, fng: prevEd.fng, phase: prevEd.phase };
  else {
    const sn = (daily && daily.days || []).filter(x => ms(x.at) != null && now - ms(x.at) > 6 * H && now - ms(x.at) < 60 * H).pop();
    if (sn) { const q = E.evalAt(sn, ms(sn.at)); prev = { at: sn.at, o: q.o.score, r: q.r.score, fng: sn.market && sn.market.fng ? sn.market.fng.value : null, phase: null }; }
  }
  const names = Object.fromEntries((news.sources || []).map(s => [s.id, s.name])), since = now - 24 * H, items = news.items || [];
  const ev = (events && events.events || []).map(x => ({ at: x.time ? new Date(zoned(x.date, x.time, x.tz)).toISOString() : null, d: x.date, pl: x.title_pl, en: x.title_en, u: x.source }))
    .filter(x => x.at ? ms(x.at) >= now && ms(x.at) < now + 7 * 24 * H : x.d >= id && Date.parse(x.d) < now + 7 * 24 * H).slice(0, 4);
  return {
    id, at: iso, methodology: E.METHODOLOGY,
    price: mk.price ? { usd: mk.price.usd, chg24: mk.price.chg24, at: mk.price.at } : null,
    fng: mk.fng ? mk.fng.value : null, o: e.o.score, r: e.r.score, phase: ph.ph || null, confirmed: ph.state !== "unknown",
    prev, news_at: news.updated || null,
    news: { pl: pick(items, names, since, now, 5, "pl", 2), en: pick(items.filter(x => x.l !== "pl"), names, since, now) },
    alerts: (news.alerts || []).filter(a => a.status === "active" && /^https?:/.test(a.url || a.u || "")).slice(0, 3).map(a => ({ t: a.title || a.t, u: a.url || a.u, s: a.src_name || "", p: a.published })),
    events: ev,
    videos: ((state.feeds || {}).videos || []).filter(v => !v.short && ms(v.published) > since && ms(v.published) <= now).slice(0, 20).map(v => ({ id: v.id, t: v.title, u: v.url, k: v.channel, p: v.published }))
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const load = (f, def) => { try { return JSON.parse(readFileSync(join(DATA, f), "utf8")); } catch { return def; } };
  const now = Date.now(), force = process.argv.includes("--force"), store = load("press.json", { editions: [] }), today = local(now).d;
  const old = (store.editions || []).filter(x => !(force && x.id === today));
  if (!force && !due(now, old)) console.log("[prasówka] nie teraz (raz dziennie, od 5:00 czasu polskiego)");
  else {
    const state = load("state.json", {});
    if (!(state.market && state.market.price)) console.log("[prasówka] brak danych rynkowych, pomijam");
    else {
      const ed = build(now, { state, daily: load("daily.json", {}), home: load("home.json", null), news: load("news.json", {}), events: load("events.json", {}) }, old[0]);
      writeFileSync(join(DATA, "press.json"), JSON.stringify({ updated: ed.at, editions: [ed, ...old].slice(0, KEEP) }));
      console.log("[prasówka] wydanie", ed.id, "wiadomości:", ed.news.pl.length, "filmy:", ed.videos.length);
    }
  }
}
