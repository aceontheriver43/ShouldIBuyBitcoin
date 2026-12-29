// Reguły powiadomień. Uruchom: node --test supabase/tests/alerts.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { check, warsaw } from "../functions/alerts/check.js";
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
