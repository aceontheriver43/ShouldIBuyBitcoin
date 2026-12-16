/* Should I Buy Bitcoin? – planowany cennik Premium w JEDNYM miejscu.
 * Zmiana ceny = zmiana liczb poniżej (i ewentualnie tekstu zastępczego w HTML, widocznego bez JavaScriptu).
 * Płatności NIE są uruchomione – to cennik planowany (status "planned").
 * Elementy z atrybutem data-price="…" są wypełniane automatycznie:
 *   monthly        → „29,90 zł”
 *   yearly         → „299 zł”
 *   yearlyMonthly  → „24,92 zł”   (średni koszt miesięczny pakietu rocznego)
 *   saving         → „59,80 zł”   (oszczędność w skali roku vs 12 × miesięczny)
 *   savingPct      → „17%”
 */
(function () {
  "use strict";
  var P = window.SIB_PRICING = {
    status: "planned",          /* planned = jeszcze nie w sprzedaży */
    currency: "PLN",
    free: 0,
    monthly: 29.90,
    yearly: 299,
    trialDays: 7,               /* planowany okres próbny – do potwierdzenia przy starcie płatności */
    verified: "2026-12-16"
  };
  P.yearOfMonthly = Math.round(P.monthly * 12 * 100) / 100;            /* 358,80 */
  P.saving = Math.round((P.yearOfMonthly - P.yearly) * 100) / 100;     /* 59,80 */
  P.savingPct = Math.round(P.saving / P.yearOfMonthly * 100);          /* 17 */
  P.yearlyMonthly = Math.round(P.yearly / 12 * 100) / 100;             /* 24,92 */

  function en() { var r = document.querySelector("[data-lang]"); return ((r && r.getAttribute("data-lang")) || document.documentElement.lang || "").slice(0, 2) === "en"; }
  function money(x) {
    var e = en(), d = Math.round(x * 100) % 100 ? 2 : 0;
    var s = Number(x).toLocaleString(e ? "en-US" : "pl-PL", { minimumFractionDigits: d, maximumFractionDigits: d });
    return s + " zł";
  }
  P.format = function (key) {
    if (key === "savingPct") return P.savingPct + "%";
    var v = P[key];
    return typeof v === "number" ? money(v) : "";
  };
  function fill() {
    var els = document.querySelectorAll("[data-price]");
    for (var i = 0; i < els.length; i++) {
      var t = P.format(els[i].getAttribute("data-price"));
      if (t && els[i].textContent !== t) els[i].textContent = t;
    }
  }
  P.fill = fill;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fill); else fill();
  /* po przełączeniu języka teksty z data-en są podmieniane – wypełniamy ceny ponownie */
  try { new MutationObserver(function () { setTimeout(fill, 0); }).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ["lang", "data-lang"] }); } catch (e) {}
  window.addEventListener("sib:render", fill);
})();
