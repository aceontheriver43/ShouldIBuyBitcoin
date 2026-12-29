// Reguły powiadomień. Uruchom: node --test supabase/tests/alerts.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { check, dayAmount, warsaw } from "../functions/alerts/check.js";
const px = (pln) => ({ PLN: pln, USD: pln / 4, EUR: pln / 4.4 }), noon = new Date("2026-12-29T11:00:00Z"); // wtorek
const row = (plan, state = {}, lang = "pl") => ({ lang, plan, state });
const flat = (s) => s.replace(/\s/g, " ");

test("poziom zakupu: raz, ponownie dopiero po odbiciu o 3%", () => {
  const plan = { dca: [{ id: "a", p: 180000, a: 500, c: "PLN" }] }; let r = check(row(plan), px(190000), noon); assert.equal(r.out.length, 0);
  r = check(row(plan, r.state), px(179000), noon); assert.equal(flat(r.out[0].t), "BTC osiągnął Twój poziom 180 000 zł"); assert.match(flat(r.out[0].b), /Cena teraz: 179 000 zł\. Kwota w Twoim planie: 500 zł/);
  for (const p of [178000, 183000, 179000]) { r = check(row(plan, r.state), px(p), noon); assert.equal(r.out.length, 0, String(p)); }
  r = check(row(plan, r.state), px(186000), noon); r = check(row(plan, r.state), px(180000), noon); assert.equal(r.out.length, 1);
});
test("próg wyjścia: przy wzroście, raz, ponownie po spadku o 3%", () => {
  const plan = { exit: [{ id: "x", p: 100000, s: 10, c: "USD" }] }; let r = check(row(plan, {}, "en"), { USD: 99000 }, noon); assert.equal(r.out.length, 0);
  r = check(row(plan, r.state, "en"), { USD: 100500 }, noon); assert.equal(r.out[0].t, "BTC reached your exit threshold $100,000"); assert.match(r.out[0].b, /sell 10% of what is left/);
  r = check(row(plan, r.state), { USD: 98000 }, noon); r = check(row(plan, r.state), { USD: 101000 }, noon); assert.equal(r.out.length, 0);
  r = check(row(plan, r.state), { USD: 96000 }, noon); r = check(row(plan, r.state), { USD: 101000 }, noon); assert.equal(r.out.length, 1);
});
test("dzień zakupu: raz, od 8:00 czasu polskiego, także bez ceny", () => {
  const plan = { day: { f: "w", d: 2, a: 500, c: "PLN" } }; assert.equal(check(row(plan), px(2e5), new Date("2026-12-29T06:59:00Z")).out.length, 0);
  const r = check(row(plan), null, new Date("2026-12-29T07:00:00Z")); assert.equal(r.out[0].t, "Dziś Twój dzień zakupu"); assert.equal(r.state.day, "2026-12-29");
  assert.equal(check(row(plan, r.state), px(2e5), noon).out.length, 0); assert.equal(check(row({ day: { f: "m", d: 29 } }), px(2e5), noon).out.length, 1); assert.equal(check(row({ day: { f: "m", d: 28 } }), px(2e5), noon).out.length, 0);
});
test("brak ceny nie gubi stanu, zmieniony poziom liczy się od nowa, złe dane są pomijane", () => {
  const plan = { dca: [{ id: "a", p: 180000, c: "PLN" }] }, r = check(row(plan), px(170000), noon); assert.deepEqual(check(row(plan, r.state), null, noon).state, r.state);
  assert.equal(check(row({ dca: [{ id: "a", p: 175000, c: "PLN" }] }, r.state), px(170000), noon).out.length, 1);
  assert.equal(check(row({ dca: [null, { p: -1 }, { p: "x" }], exit: "zle", day: 5 }), px(170000), noon).out.length, 0);
});
test("czas polski latem i niedziela", () => { const w = warsaw(new Date("2026-07-05T06:00:00Z")); assert.deepEqual([w.hour, w.weekday, w.date], [8, 7, "2026-07-05"]); });
test("budżet miesięczny: mnożnik fazy, podział na tygodnie, brak zakupu, brak fazy", () => {
  const b = { m: 1000, c: "PLN", x: { accum: 1.5, dist: 0 } }, w = { day: { f: "w", d: 2, a: 7, c: "PLN" }, budget: b }, m = { day: { f: "m", d: 29 }, budget: b };
  assert.equal(dayAmount(w, "accum", "2026-12-29").a, 300); /* wtorki: 1, 8, 15, 22, 29 */ assert.equal(dayAmount(m, "accum", "2026-12-29").a, 1500); assert.equal(dayAmount(m, "bull", "2026-12-29").a, 1000); assert.equal(dayAmount(m, null, "2026-12-29").a, 1000);
  assert.match(flat(check(row(m), px(2e5), noon, "accum").out[0].b), /1500 zł|1 500 zł/); assert.match(check(row(m), px(2e5), noon, "accum").out[0].b, /Faza: Akumulacja, mnożnik 1,5/); assert.match(check(row(m), px(2e5), noon, "dist").out[0].b, /bez zakupu/);
  assert.equal(dayAmount({ day: { f: "m", d: 1, a: 50, c: "EUR" } }, "accum", "2026-12-29").a, 50); assert.equal(dayAmount({ day: { f: "m", d: 1 }, budget: { m: 100, x: { accum: "zle" } } }, "accum", "2026-12-29").a, 100);
});
