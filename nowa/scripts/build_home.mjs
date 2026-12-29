/* Buduje data/home.json: lekki plik dla strony głównej (potwierdzona faza, historia faz, miniwykresy, porównanie cykli).
   Liczy TYM SAMYM silnikiem co strona (assets/sib-engine.js), z danych dostępnych danego dnia.
   Dzięki temu strona główna nie pobiera całej historii cen ani biblioteki wykresów.
   Użycie: node nowa/scripts/build_home.mjs [katalog danych] [plik wyjściowy] */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DAY = 864e5, here = dirname(fileURLToPath(import.meta.url));
const engine = createRequire(import.meta.url)(join(here, "../assets/sib-engine.js"));
const iso = t => new Date(t).toISOString().slice(0, 10);
const r1 = (x, d = 1) => x == null || !isFinite(x) ? null : +x.toFixed(d);

export function cycles(h) {
  const d0 = Date.parse(h.d0), c = h.c, ix = d => Math.round((Date.parse(d) - d0) / DAY), end = c.length - 1;
  const best = (a, b, f) => { let k = -1; for (let i = Math.max(0, a); i <= Math.min(end, b); i++) if (c[i] != null && (k < 0 || f(c[i], c[k]))) k = i; return k; };
  // te same okna szukania szczytów co na pełnym wykresie cykli (sib.js → cycData)
  const win = [["2013", "2013-01-01", "2014-06-30"], ["2017", "2017-01-01", "2018-06-30"], ["2021", "2021-01-01", "2022-06-30"], ["2025", "2024-06-01", null]];
  return win.map(([id, a, b]) => {
    const pk = best(ix(a), b ? ix(b) : end, (x, y) => x > y), lo = best(pk, Math.min(end, pk + 600), (x, y) => x < y), last = Math.min(end, pk + 1000), pts = [];
    for (let i = pk; i <= last; i++) if (c[i] != null && ((i - pk) % 7 === 0 || i === last || i === lo)) pts.push([i - pk, r1(c[i] / c[pk] * 100)]);
    return { id, peak: iso(d0 + pk * DAY), low_day: lo - pk, low_pct: r1(c[lo] / c[pk] * 100), cur: b == null, pts };
  });
}

export function build(hist, mh, now = Date.now()) {
  const E = engine.create({}), H = E.reconstruct(hist, mh), runs = E.phaseRuns(H), last = H[H.length - 1];
  const at = days => { const t = last.t - days * DAY; for (let i = H.length - 1; i >= 0; i--) if (H[i].t <= t) return H[i]; return null; };
  const c = hist.c, avg = (i, n) => { let s = 0, k = 0; for (let j = i - n + 1; j <= i; j++) if (c[j] != null) { s += c[j]; k++; } return k ? s / k : null; };
  const N = 90, step = 3, sp = { puell: [], fng: [], vs200w: [], vs200d: [] }, md0 = Date.parse(mh.d0), hd0 = Date.parse(hist.d0), end = c.length - 1;
  for (let i = end - N; i <= end; i += step) {
    const j = Math.round((hd0 + i * DAY - md0) / DAY);
    sp.puell.push(r1(mh.puell && mh.puell[j], 3)); sp.fng.push(r1(mh.fng && mh.fng[j], 0));
    sp.vs200w.push(c[i] == null ? null : r1((c[i] / avg(i, 1400) - 1) * 100)); sp.vs200d.push(c[i] == null ? null : r1((c[i] / avg(i, 200) - 1) * 100));
  }
  return {
    generated: new Date(now).toISOString(), methodology: E.METHODOLOGY, as_of: last.d,
    phase: { confirm: E.CONFIRM, daily: last.ph, cand: runs.cand, total: runs.length, since: H[0].d, runs: runs.map(r => ({ d: r.d, ph: r.ph })) },
    opp: { now: last.o, d7: at(7) && at(7).o, d30: at(30) && at(30).o, d90: at(90) && at(90).o },
    sparks: { days: N, step, to: iso(hd0 + end * DAY), ...sp },
    cycles: cycles(hist)
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = resolve(process.argv[2] || join(here, "../data")), out = resolve(process.argv[3] || join(dir, "home.json"));
  const read = f => JSON.parse(readFileSync(join(dir, f), "utf8"));
  const j = build(read("history.json"), read("metrics_hist.json"));
  writeFileSync(out, JSON.stringify(j) + "\n");
  console.log("home.json:", j.as_of, "faza", j.phase.runs.at(-1), "kandydat", j.phase.cand, "zmian faz", j.phase.total - 1, "bajtów", JSON.stringify(j).length);
}
