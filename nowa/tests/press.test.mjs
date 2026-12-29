import test from "node:test";
import assert from "node:assert/strict";
import { local, zoned, due, pick, sameTopic, build } from "../scripts/build_press.mjs";

const T = Date.parse("2026-12-29T07:00:00Z"), ago = h => new Date(T - h * 36e5).toISOString();
const item = (id, o = {}) => ({ id, k: id, t: "Tytuł " + id, u: "https://example.com/" + id, s: "s" + id, p: ago(2), c: "c" + id, l: "pl", w: { a: 10 }, x: "treść artykułu", ...o });

test("wydanie raz dziennie, od 5:00 czasu polskiego, także latem", () => {
  assert.equal(due(Date.parse("2026-12-29T03:59:00Z"), []), false);
  assert.equal(due(Date.parse("2026-12-29T04:00:00Z"), []), true);
  assert.equal(due(Date.parse("2026-07-01T03:00:00Z"), []), true);
  assert.equal(due(T, [{ id: "2026-12-29" }]), false);
  assert.equal(local(Date.parse("2026-12-29T23:30:00Z")).d, "2026-12-30");
});
test("godzina publikacji w USA przeliczona z czasem letnim i zimowym", () => {
  assert.equal(new Date(zoned("2026-01-13", "08:30", "America/New_York")).toISOString(), "2026-01-13T13:30:00.000Z");
  assert.equal(new Date(zoned("2026-07-14", "08:30", "America/New_York")).toISOString(), "2026-07-14T12:30:00.000Z");
});
test("wiadomości: bez sponsorowanych, starych, z przyszłości i złych linków; tylko tytuł, źródło, data i link", () => {
  const out = pick([item("a"), item("b", { y: "spons" }), item("c", { p: ago(30) }), item("d", { p: ago(-1) }), item("e", { u: "javascript:alert(1)" })], { sa: "Źródło A" }, T - 864e5, T);
  assert.deepEqual(out.map(x => x.t), ["Tytuł a"]);
  assert.deepEqual(Object.keys(out[0]).sort(), ["c", "l", "p", "s", "t", "u"]);
  assert.equal(out[0].s, "Źródło A");
});
test("wiadomości: najwyżej 2 z jednego źródła i kategorii, bez powtórzeń, minimum po polsku", () => {
  const many = [1, 2, 3, 4].map(i => item("x" + i, { s: "one", l: "en", w: { a: 50 } }));
  assert.equal(pick(many, {}, T - 864e5, T).length, 2);
  assert.equal(pick(many.map((x, i) => ({ ...x, s: "s" + i, k: "ten sam" })), {}, T - 864e5, T).length, 1);
  const en = [1, 2, 3, 4, 5, 6].map(i => item("e" + i, { l: "en", w: { a: 90 } }));
  const r = pick([...en, item("p1", { w: { a: 1 } }), item("p2", { w: { a: 1 } })], {}, T - 864e5, T, 5, "pl", 2);
  assert.equal(r.length, 5); assert.equal(r.filter(x => x.l === "pl").length, 2);
  assert.ok(sameTopic("Strategy pauses Bitcoin purchases after eight weeks", "After eight weeks Strategy stops purchases"));
  assert.ok(!sameTopic("Bitcoin spada po decyzji Fed", "Bitcoin rośnie w Azji"));
});
test("wydanie: porównanie z poprzednim tylko, gdy jest świeże, i brak danych bez zmyślania", () => {
  const d = { state: { market: { price: { usd: 50000, chg24: 1, at: ago(1) } } }, daily: {}, home: null, news: {}, events: {} };
  const old = { at: ago(24), o: 90, r: 85, fng: 13, phase: "accum" };
  assert.deepEqual(build(T, d, old).prev, old);
  assert.equal(build(T, d, { ...old, at: ago(80) }).prev, null);
  const e = build(T, d); assert.equal(e.fng, null); assert.deepEqual(e.news.pl, []); assert.deepEqual(e.videos, []);
});
