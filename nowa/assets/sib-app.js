/* Should I Buy Bitcoin? – podstrona „Aplikacja”. Bez zależności. Język wspólny ze stroną główną (localStorage). */
(function () {
  "use strict";
  var root = document.getElementById("sib-app"); if (!root) return;
  var CFG = window.SIB_CFG || {}, KEY = "sib:wp:v1", U = {};
  try { U = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  var L = U.lang === "en" ? "en" : (U.lang ? "pl" : ((navigator.language || "pl").slice(0, 2) === "pl" ? "pl" : "en"));
  var NAV = { nav_start: "Start", nav_market: "Market", nav_cycles: "Cycles", nav_signals: "Bottom or top", nav_macro: "Economy", nav_experts: "Experts", nav_news: "News", nav_academy: "Learn", nav_pf: "Portfolio", nav_app: "App", menu: "Menu" };
  Array.prototype.forEach.call(root.querySelectorAll("[data-i18n]"), function (el) { var k = el.getAttribute("data-i18n"); if (NAV[k]) el.setAttribute("data-en", NAV[k]); });
  var els = Array.prototype.slice.call(root.querySelectorAll("[data-en]"));
  els.forEach(function (el) { el.setAttribute("data-pl", el.innerHTML); });
  function apply() {
    els.forEach(function (el) { el.innerHTML = L === "en" ? el.getAttribute("data-en") : el.getAttribute("data-pl"); });
    document.documentElement.lang = L; root.setAttribute("data-lang", L);
    var b = root.querySelector("[data-set-lang]"); if (b) b.textContent = L === "en" ? "PL" : "EN";
    var em = root.querySelector("#ap-email"); if (em) em.placeholder = L === "en" ? "you@email.com" : "twoj@email.pl";
  }
  function save() { try { U.lang = L; localStorage.setItem(KEY, JSON.stringify(U)); } catch (e) {} }
  function msg(t, c) { var m = root.querySelector("#ap-msg"); m.textContent = t; m.className = "sib-msg " + (c || ""); }
  root.addEventListener("click", function (e) {
    if (e.target.closest("[data-set-lang]")) { L = L === "en" ? "pl" : "en"; save(); apply(); return; }
    var mb = e.target.closest("[data-menu]"); if (mb) { var top = root.querySelector(".sib-top"), op = !top.classList.contains("sib-nav-open"); top.classList.toggle("sib-nav-open", op); mb.setAttribute("aria-expanded", op); return; }
    if (e.target.closest(".sib-nav a")) root.querySelector(".sib-top").classList.remove("sib-nav-open");
  });
  root.addEventListener("change", function (e) {
    if (e.target.name !== "feat") return;
    var on = root.querySelectorAll('input[name="feat"]:checked');
    if (on.length > 3) { e.target.checked = false; msg(L === "en" ? "Pick up to 3 features." : "Wybierz maksymalnie 3 funkcje.", "warn"); }
  });
  var f = root.querySelector("#ap-form");
  f.addEventListener("submit", async function (e) {
    e.preventDefault();
    var em = f.elements.email.value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(em)) return msg(L === "en" ? "Enter a valid e-mail address." : "Podaj poprawny adres e-mail.", "warn");
    if (!f.elements.consent.checked) return msg(L === "en" ? "Tick the consent box to join the list." : "Zaznacz zgodę, aby zapisać się na listę.", "warn");
    var wtp = (f.querySelector('input[name="wtp"]:checked') || {}).value || "";
    var feat = Array.prototype.map.call(f.querySelectorAll('input[name="feat"]:checked'), function (x) { return x.value; });
    if (CFG.mode === "static" || !CFG.rest) {
      try { localStorage.setItem("sib:app:survey", JSON.stringify({ wtp: wtp, feat: feat, t: Date.now() })); } catch (er) {}
      return msg(L === "en" ? "This is a preview version. Sign-ups open after the WordPress launch – your address was not sent or saved anywhere." : "To wersja podglądowa strony. Zapisy ruszą po instalacji na WordPressie – Twój adres nie został nigdzie wysłany ani zapisany.", "ok");
    }
    var btn = f.querySelector("button[type=submit]"); btn.disabled = true;
    try {
      var r = await fetch(CFG.rest + "subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: em, consent: true, lang: L, wtp: wtp, feat: feat, src: "app", website: "", stamp: CFG.stamp || "" }) });
      var j = await r.json(); msg(j.message || "", r.ok ? "ok" : "warn"); if (r.ok) f.reset();
    } catch (er) { msg(L === "en" ? "Could not send. Try again later." : "Nie udało się wysłać. Spróbuj później.", "warn"); }
    finally { btn.disabled = false; }
  });
  apply();
})();
