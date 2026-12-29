import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const N = createRequire(import.meta.url)("../assets/sib-notes.js");
const V = { id: "abcdefghijk", title: "Hałas na rynku", author: "Ekspert", url: "x" };
const note = (id, o = {}) => ({ id, t: "treść " + id, at: null, v: null, pin: false, r: null, c: "2026-12-01T10:00:00.000Z", e: "2026-12-01T10:00:00.000Z", d: null, ...o });

test("czas filmu: zapis i odczyt", () => {
  assert.equal(N.fmtTime(65.9), "1:05"); assert.equal(N.fmtTime(3723), "1:02:03"); assert.equal(N.fmtTime(null), "");
  assert.equal(N.parseTime("1:05"), 65); assert.equal(N.parseTime("1:02:03"), 3723); assert.equal(N.parseTime("90"), 90); assert.equal(N.parseTime(""), null);
  for (const x of ["1:75", "abc", "1:2:3:4", "-5"]) assert.ok(Number.isNaN(N.parseTime(x)), x);
});
test("formatowanie nie przepuszcza kodu", () => {
  const h = N.md('<img src=x onerror=alert(1)> **b** https://a.pl/?q="><script> javascript:alert(1)\n- [ ] zadanie\n- punkt');
  assert.ok(!/<img|<script/.test(h)); assert.ok(!/href="javascript/.test(h)); assert.match(h, /<strong>b<\/strong>/); assert.match(h, /data-n-box="0"/); assert.match(h, /<li>punkt<\/li>/);
  assert.match(N.md("zob. https://a.pl/x."), /href="https:\/\/a\.pl\/x"/);
});
test("odhaczanie właściwego zadania", () => { assert.equal(N.toggleBox("[ ] a\ntekst\n- [x] b", 1), "[ ] a\ntekst\n- [ ] b"); });
test("tagi z polskimi znakami, bez kotwic w linkach", () => { assert.deepEqual(N.tagsOf("#Halving i #ścieżka https://a.pl/#sekcja #halving"), ["halving", "ścieżka"]); });
test("szukanie bez polskich znaków, kosz, przypięte i termin", () => {
  const a = [note("n1", { v: V }), note("n2", { pin: true }), note("n3", { d: "2026-12-02T00:00:00.000Z" }), note("n4", { r: "2026-12-10T00:00:00.000Z" })], now = Date.parse("2026-12-20");
  assert.deepEqual(N.filter(a, { q: "halas RYNKU" }).map(x => x.id), ["n1"]);
  assert.equal(N.filter(a, {})[0].id, "n2"); assert.deepEqual(N.filter(a, { show: "trash" }).map(x => x.id), ["n3"]);
  assert.deepEqual(N.filter(a, { show: "due", now }).map(x => x.id), ["n4"]); assert.equal(N.filter(a, { show: "due", now: Date.parse("2026-12-05") }).length, 0);
});
test("kosz opróżnia się po 30 dniach", () => { const a = [note("n1", { d: "2026-11-01T00:00:00.000Z" }), note("n2", { d: "2026-12-20T00:00:00.000Z" }), note("n3")]; assert.deepEqual(N.purge(a, Date.parse("2026-12-29")).map(x => x.id), ["n2", "n3"]); });
test("import: wygrywa nowsza zmiana, śmieci odpadają", () => {
  const r = N.merge([note("n1")], [note("n1", { t: "nowsza", e: "2026-12-05T00:00:00.000Z" }), note("n1", { t: "stara", e: "2026-11-05T00:00:00.000Z" }), { t: "" }, null, { id: '"><b>', t: "x", v: { id: "zły" }, at: -3 }]);
  assert.equal(r.length, 2); assert.equal(r.find(x => x.id === "n1").t, "nowsza"); const y = r.find(x => x.t === "x"); assert.match(y.id, /^n\w+$/); assert.equal(y.v, null); assert.equal(y.at, null);
});
test("eksport ma tytuł, link do sekundy i treść", () => {
  const w = { title: "Moje notatki", general: "Notatka" }, a = [note("n1", { v: { ...V, url: "https://www.youtube.com/watch?v=abcdefghijk" }, at: 65 })];
  assert.match(N.exportText(a, "md", w), /## Hałas na rynku \(Ekspert\)\n\n2026-12-01 · \[1:05\]\(https:\/\/www\.youtube\.com\/watch\?v=abcdefghijk&t=65s\)\n\ntreść n1/);
  assert.ok(!/[#\[]/.test(N.exportText(a, "txt", w)));
});
