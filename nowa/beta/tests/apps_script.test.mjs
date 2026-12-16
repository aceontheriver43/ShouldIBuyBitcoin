// Testy czystych funkcji Code.gs (walidacja, ochrona przed formułami, klasyfikacja) – bez Google.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const src = fs.readFileSync(new URL("../apps-script/Code.gs", import.meta.url), "utf8");
const ctx = vm.createContext({ console });
vm.runInContext(src, ctx);
const ID = "3f1c2b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";
const ok = () => ({ action: "survey", id: ID, v: "beta-1", pv: "2.2.0-beta", ms: 45000, device: "mobile", lang: "pl",
  utm: { source: "Facebook", medium: "community", campaign: "beta" },
  a: { rating: "vg", sections: ["market", "cycles"], clarity: "most", freq: "weekly", features: ["alerts", "dca_plan"], comment: "Świetne" } });

test("poprawna ankieta daje wiersz z etykietami", () => {
  const r = ctx.validateSurvey(ok(), Date.UTC(2026, 11, 16));
  assert.equal(r.ok, true);
  assert.equal(r.row[0], ID);
  assert.equal(r.row[4], "Bardzo dobrze");
  assert.equal(r.row[5], 5);
  assert.equal(r.row[6], "Aktualna sytuacja Bitcoina; Cykle Bitcoina");
  assert.equal(r.row[12], "Telefon");
  assert.equal(r.row[13], "facebook");
  assert.equal(r.row[17], 45);
});
test("odrzuca wartości spoza listy, za dużo odpowiedzi i sprzeczne wybory", () => {
  const bad = (f) => { const b = ok(); f(b); return ctx.validateSurvey(b, Date.now()); };
  assert.equal(bad((b) => (b.a.rating = "super")).error, "bad_answer");
  assert.equal(bad((b) => (b.a.sections = ["market", "cycles", "signals", "macro"])).error, "bad_answer");
  assert.equal(bad((b) => (b.a.sections = ["market", "none"])).error, "bad_answer");
  assert.equal(bad((b) => (b.a.features = ["none", "alerts"])).error, "bad_answer");
  assert.equal(bad((b) => (b.a.sections = ["market", "market"])).error, "bad_answer");
  assert.equal(bad((b) => (b.a.sections = [])).error, "bad_answer");
  assert.equal(bad((b) => (b.id = "1; DROP")).error, "bad_id");
  assert.equal(bad((b) => (b.v = "beta-0")).error, "bad_version");
  assert.equal(bad((b) => (b.ms = 1500)).error, "too_fast");
  assert.equal(bad((b) => (b.a.comment = "x".repeat(2001))).error, "comment_too_long");
  assert.equal(bad((b) => (b.a.comment = "x".repeat(2000))).ok, true);
});
test("ochrona przed wstrzykiwaniem formuł i znakami sterującymi", () => {
  assert.equal(ctx.cell("=HYPERLINK(\"http://x\")"), "'=HYPERLINK(\"http://x\")");
  assert.equal(ctx.cell("+48 123"), "'+48 123");
  assert.equal(ctx.cell("-1"), "'-1");
  assert.equal(ctx.cell("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(ctx.cell("\tx"), "'\tx");
  assert.equal(ctx.cell("normalny tekst"), "normalny tekst");
  const b = ok(); b.a.comment = "=IMPORTXML(\"http://evil\",\"//a\")\u0000";
  const r = ctx.validateSurvey(b, Date.now());
  assert.equal(r.row[11].startsWith("'="), true);
  assert.equal(r.row[11].includes("\u0000"), false);
});
test("UTM: tylko bezpieczne krótkie wartości", () => {
  assert.equal(ctx.utm("grupa_bitcoin"), "grupa_bitcoin");
  assert.equal(ctx.utm("Jan Kowalski"), "");
  assert.equal(ctx.utm("a".repeat(41)), "");
  assert.equal(ctx.utm("<script>"), "");
  const b = ok(); b.utm = { source: "jan.kowalski@gmail.com" };
  assert.equal(ctx.validateSurvey(b, Date.now()).row[13], "(bezpośrednio)");
});
test("klasyfikacja komentarzy regułami", () => {
  assert.equal(ctx.classify("Wykres nie działa na iPhonie"), "Błąd");
  assert.equal(ctx.classify("Dodajcie alerty"), "Propozycja funkcji");
  assert.equal(ctx.classify("Za mały kontrast"), "Czytelność");
  assert.equal(ctx.classify("Super strona"), "Opinia");
});
test("walidacja e-mail listy oczekujących", () => {
  assert.equal(ctx.validateEmail(" Ala@Example.PL "), "ala@example.pl");
  assert.equal(ctx.validateEmail("zly@adres"), null);
  assert.equal(ctx.validateEmail("a@b.c"), null);
  assert.equal(ctx.validateEmail("x\"@y.pl"), null);
});
