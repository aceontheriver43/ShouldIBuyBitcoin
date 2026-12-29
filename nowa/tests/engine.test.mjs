/* Testy silnika reguł i pliku home.json: node --test nowa/tests/*.test.mjs (bez internetu) */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { build } from "../scripts/build_home.mjs";
const require = createRequire(import.meta.url), engine = require("../assets/sib-engine.js"), E = engine.create({});
const read = f => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url), "utf8")), DAY = 864e5;
const T = Date.parse("2026-12-29T12:00:00Z"), d = n => new Date(T - n * DAY).toISOString().slice(0, 10);
const snap = (o = {}) => ({ market: { price: { usd: 49000, at: d(0) }, ath: { value: 126198, date: "2025-10-06" }, fng: { value: 12, at: d(0) }, ma200d: { value: 68249, date: d(1) }, ma200w: { value: 68847, date: d(1) }, ...o.market },
  metrics: o.metrics || [{ id: "puell", value: .68, date: d(1) }, { id: "fedTrend", value: 1, date: d(5) }, { id: "cpi", value: 3.7, date: o.cpi || "2026-11-01" }, { id: "strategyAvgCost", value: 75409, date: o.str || "2026-12-06" }] });

test("wskaźniki bez licencji nie wchodzą do wyników ani list warunków", () => {
  const ids = E.OPP.concat(E.RISK).map(x => x.id).concat(E.bottomConds({}).map(x => x.term), E.topConds({}).map(x => x.term));
  E.LIC_RED.forEach(k => assert.ok(!ids.includes(k), k));
});
test("metodologia 1.2: listopadowe CPI jest ważne pod koniec grudnia", () => {
  const r = E.evalAt(snap(), T).r;
  assert.equal(r.completeness, 1); assert.equal(r.comps.find(c => c.id === "cpi").st, "ok");
  assert.equal(E.evalAt(snap({ cpi: "2026-10-01" }), T).r.comps.find(c => c.id === "cpi").st, "stale");
});
test("za mało aktualnych danych = wynik wstrzymany, a nie zero", () => {
  const e = E.evalAt(snap({ metrics: [], market: { ma200d: undefined } }), T);
  assert.equal(e.r.score, null);
  assert.equal(E.evalAt({ market: {}, metrics: [] }, T).phase, "mixed");
});
test("wynik zawsze mieści się w 0–100 i ma wersję metodologii", () => {
  for (const usd of [1, 40000, 126198, 900000]) { const e = E.evalAt(snap({ market: { price: { usd, at: d(0) } } }), T); assert.ok(e.o.score >= 0 && e.o.score <= 100); assert.equal(e.o.version, E.METHODOLOGY); }
});
test("zmiana fazy liczy się dopiero po 14 dniach z rzędu", () => {
  const mk = s => [...s].map((c, i) => ({ d: "d" + i, t: i, ph: c === "a" ? "bear" : "accum" }));
  assert.equal(E.phaseRuns(mk("aaa" + "b".repeat(13))).length, 1);
  assert.equal(E.phaseRuns(mk("aaa" + "b".repeat(13))).cand.n, 13);
  const r = E.phaseRuns(mk("aaa" + "b".repeat(14))); assert.equal(r.length, 2); assert.equal(r[1].d, "d3");
  assert.equal(E.phaseRuns(mk("aaa" + "b".repeat(10) + "a" + "b".repeat(10))).length, 1);
});
test("status fazy: potwierdzona, w trakcie zmiany, brak zapisu", () => {
  const rec = { runs: [{ d: "2026-08-21", ph: "mixed" }, { d: "2026-11-13", ph: "accum" }], cand: { ph: "bear", n: 4 } };
  assert.equal(E.phaseStatus(rec, "accum").state, "confirmed");
  const c = E.phaseStatus(rec, "bear"); assert.equal(c.state, "changing"); assert.equal(c.days, 4); assert.equal(c.ph, "accum");
  assert.equal(E.phaseStatus(null, "bear").state, "unknown");
});
test("home.json: kompletna struktura i zgodność z historią cen", () => {
  const h = read("history.json"), j = build(h, read("metrics_hist.json"));
  assert.equal(j.methodology, E.METHODOLOGY); assert.ok(j.phase.runs.length > 5); assert.equal(j.cycles.length, 4);
  j.cycles.forEach(c => { assert.equal(c.pts[0][1], 100); assert.ok(c.low_pct < 100); });
  Object.values(j.sparks).filter(Array.isArray).forEach(a => assert.equal(a.length, 31));
});
