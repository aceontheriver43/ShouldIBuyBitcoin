// List przez SMTP: polskie znaki, kropki na początku wiersza, odrzucone hasło, wstrzyknięcie nagłówka. Uruchom: node --test supabase/tests/
import test from "node:test";
import assert from "node:assert/strict";
import { header, message, smtp } from "../functions/alerts/smtp.js";
import { parse } from "./fake_smtp.mjs";
const base = { from: "a@example.test", name: "Should I Buy Bitcoin?", to: "b@example.test", id: "1", subject: "BTC osiągnął Twój próg wyjścia 400 000 zł", text: "Zażółć gęślą jaźń\n.kropka", html: "<b>ł</b>" };
test("treść i temat wracają bez zmian, wiersze mieszczą się w limicie", () => {
  const raw = message({ ...base, subject: base.subject.repeat(5) }), m = parse(raw);
  assert.equal(m.subject, base.subject.repeat(5)); assert.equal(m.text, base.text); assert.equal(m.html, base.html); assert.ok(raw.split("\r\n").every((l) => l.length <= 998)); assert.ok(!/[^\x00-\x7f]/.test(raw));
});
test("nowy wiersz w temacie nie dodaje nagłówka", () => { assert.ok(!/^Bcc/m.test(message({ ...base, subject: "x\r\nBcc: c@example.test" }))); assert.ok(!header("a\nb").includes("\n")); });
test("zły adres nie wychodzi", async () => { for (const to of ["b@x.y>\r\nDATA", "b", "a b@x.y"]) await assert.rejects(smtp({ host: "localhost", port: 1 }, { ...base, to }), /adres/); });
