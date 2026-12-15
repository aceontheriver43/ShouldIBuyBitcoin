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
    if (e.target.closest("[data-set-lang]")) { L = L === "en" ? "pl" : "en"; save(); apply(); renderDca(); return; }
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
  /* ---------- symulator planu DCA (podgląd funkcji Premium) ---------- */
  var DKEY = "sib:app:dca", D = { cur: U.cur || "PLN", levels: null }, MK = null;
  try { var dd = JSON.parse(localStorage.getItem(DKEY)); if (dd && Array.isArray(dd.levels)) D = dd; } catch (e) {}
  function dsave() { try { localStorage.setItem(DKEY, JSON.stringify(D)); } catch (e) {} }
  function rate(cur) { var f = (MK && MK.fx) || { USD: 4, EUR: 4.3 }; return cur === "USD" ? 1 : cur === "PLN" ? f.USD : f.USD / f.EUR; }
  function priceCur() { return MK && MK.price && MK.price.usd ? MK.price.usd * rate(D.cur) : null; }
  function loc() { return L === "en" ? "en-US" : "pl-PL"; }
  function fmt(x, d) { return x == null || !isFinite(x) ? "—" : Number(x).toLocaleString(loc(), { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function money(x) { var c = D.cur; return c === "PLN" ? fmt(x) + " zł" : c === "EUR" ? fmt(x) + " €" : "$" + fmt(x); }
  function num(v) { var x = parseFloat(String(v || "").replace(/\s/g, "").replace(",", ".")); return isFinite(x) && x > 0 ? x : null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function ago(iso) { var m = Math.round((Date.now() - Date.parse(iso)) / 6e4); if (!isFinite(m)) return ""; return m < 60 ? (L === "en" ? m + " min ago" : m + " min temu") : (L === "en" ? Math.round(m / 60) + " h ago" : Math.round(m / 60) + " godz. temu"); }
  function example() {
    var p = priceCur(); if (!p) return [];
    var step = D.cur === "PLN" ? 1000 : 250, a = D.cur === "PLN" ? 500 : 125;
    return [0.95, 0.85, 0.75, 0.65].map(function (k, i) { return { p: Math.round(p * k / step) * step, a: a * (i < 2 ? 1 : 2), c: D.cur, id: "e" + i }; });
  }
  function renderDca() {
    var el = root.querySelector("#dca"); if (!el) return;
    var p = priceCur();
    if (!p) { el.innerHTML = '<p class="sib-warn">' + (L === "en" ? "Could not load the current price. Refresh the page in a moment." : "Nie udało się wczytać aktualnej ceny. Odśwież stronę za chwilę.") + "</p>"; return; }
    if (!D.levels) { D.levels = example(); D.example = true; }
    /* poziom zapisany w walucie, w której go wpisano; przeliczamy tylko do wyświetlenia */
    var lv = D.levels.map(function (x) { var k = rate(D.cur) / rate(x.c || D.cur); return { p: x.p * k, a: x.a * k, id: x.id }; }).sort(function (a, b) { return b.p - a.p; });
    var hit = lv.filter(function (x) { return p <= x.p; }), wait = lv.filter(function (x) { return p > x.p; });
    var total = lv.reduce(function (s, x) { return s + x.a; }, 0), spent = hit.reduce(function (s, x) { return s + x.a; }, 0);
    var btc = lv.reduce(function (s, x) { return s + x.a / x.p; }, 0), avg = btc ? total / btc : null;
    var near = wait[0];
    var maxP = Math.max(p, lv.length ? lv[0].p : p) * 1.04, minP = Math.min(p, lv.length ? lv[lv.length - 1].p : p) * 0.9, pos = function (v) { return Math.max(0, Math.min(100, (maxP - v) / (maxP - minP) * 100)); };
    var T = L === "en" ? { now: "Current BTC price", upd: "updated", cur: "Currency", lvl: "Buy level", amt: "Amount", add: "Add level", st: "Status", reach: "Level reached – buy according to your plan", need: "needs a drop of", del: "Remove", sum: "Your plan", planned: "Planned in total", done: "Levels already reached", next: "Nearest level", avg: "Average price if all levels are reached", btc: "BTC bought if all levels are reached", ex: "Example levels based on today’s price – change them to your own.", reset: "Clear all", none: "No levels yet. Add your first one above.", bad: "Enter a price and an amount greater than zero.", max: "Up to 12 levels.", now2: "now", away: "away" } :
      { now: "Aktualna cena BTC", upd: "aktualizacja", cur: "Waluta", lvl: "Poziom zakupu", amt: "Kwota", add: "Dodaj poziom", st: "Status", reach: "Poziom osiągnięty – zakup według Twojego planu", need: "brakuje spadku o", del: "Usuń", sum: "Twój plan", planned: "Łącznie zaplanowane", done: "Poziomy już osiągnięte", next: "Najbliższy poziom", avg: "Średnia cena, gdy wszystkie poziomy zostaną osiągnięte", btc: "BTC kupione, gdy wszystkie poziomy zostaną osiągnięte", ex: "Przykładowe poziomy liczone od dzisiejszej ceny – zmień je na własne.", reset: "Wyczyść wszystko", none: "Nie ma jeszcze poziomów. Dodaj pierwszy powyżej.", bad: "Podaj cenę i kwotę większe od zera.", max: "Maksymalnie 12 poziomów.", now2: "teraz", away: "do zakupu" };
    var rows = lv.map(function (x) {
      var ok = p <= x.p, gap = (p - x.p) / p * 100;
      return '<li class="dca-row' + (ok ? " ok" : "") + '"><div class="dca-p"><b>' + money(x.p) + "</b><small>" + money(x.a) + "</small></div>" +
        '<div class="dca-gap">' + (ok ? '<span class="dca-badge">✓ ' + T.reach + "</span>" : '<span class="dca-pct">−' + fmt(gap, 1) + "%</span><small>" + T.need + " " + money(p - x.p) + "</small>") +
        '<span class="dca-bar"><i style="width:' + (ok ? 100 : Math.max(2, 100 - gap * 2)) + '%"></i></span></div>' +
        '<button type="button" class="sib-icon dca-del" data-dcadel="' + esc(x.id) + '" aria-label="' + T.del + " " + money(x.p) + '">✕</button></li>';
    }).join("");
    var ladder = '<div class="dca-ladder" aria-hidden="true"><span class="dca-now" style="top:' + pos(p) + '%"><b>' + money(p) + "</b>" + T.now2 + "</span>" + lv.map(function (x) { return '<span class="dca-tick' + (p <= x.p ? " ok" : "") + '" style="top:' + pos(x.p) + '%"><b>' + money(x.p) + "</b></span>"; }).join("") + "</div>";
    el.innerHTML = '<div class="dca-grid"><div class="sib-card dca-main">' +
      '<div class="dca-head"><div><small>' + T.now + '</small><b class="dca-price">' + money(p) + '</b><small>' + (MK.price.at ? T.upd + " " + ago(MK.price.at) : "") + (MK.price.chg24 != null ? " · 24h " + (MK.price.chg24 > 0 ? "+" : "") + fmt(MK.price.chg24, 1) + "%" : "") + '</small></div><label class="dca-cur"><span>' + T.cur + '</span><select data-dcacur>' + ["PLN", "USD", "EUR"].map(function (c) { return "<option" + (c === D.cur ? " selected" : "") + ">" + c + "</option>"; }).join("") + "</select></label></div>" +
      '<form class="dca-add" id="dca-add" novalidate><label><span>' + T.lvl + " (" + D.cur + ')</span><input name="p" inputmode="decimal" autocomplete="off" placeholder="' + fmt(Math.round(p * 0.9 / 100) * 100) + '"></label><label><span>' + T.amt + " (" + D.cur + ')</span><input name="a" inputmode="decimal" autocomplete="off" placeholder="' + (D.cur === "PLN" ? "500" : "100") + '"></label><button type="submit" class="sib-btn">' + T.add + "</button></form>" +
      '<p class="sib-msg" id="dca-msg" role="status"></p>' + (D.example ? '<p class="sib-small dca-ex">' + T.ex + "</p>" : "") +
      (lv.length ? '<ul class="dca-list">' + rows + "</ul>" : '<p class="sib-muted">' + T.none + "</p>") +
      (lv.length ? '<p><button type="button" class="sib-link" data-dcareset>' + T.reset + "</button></p>" : "") + "</div>" +
      '<div class="sib-card dca-side"><h3 class="sib-h3">' + T.sum + "</h3>" + (lv.length ? ladder : "") +
      '<dl class="dca-dl"><dt>' + T.planned + "</dt><dd>" + money(total) + "</dd><dt>" + T.done + "</dt><dd>" + hit.length + " / " + lv.length + " · " + money(spent) + "</dd>" +
      (near ? "<dt>" + T.next + "</dt><dd>" + money(near.p) + " · −" + fmt((p - near.p) / p * 100, 1) + "% " + T.away + "</dd>" : "") +
      "<dt>" + T.avg + "</dt><dd>" + (avg ? money(avg) : "—") + "</dd><dt>" + T.btc + "</dt><dd>" + (btc ? fmt(btc, 5) + " BTC" : "—") + "</dd></dl></div></div>";
  }
  root.addEventListener("submit", function (e) {
    if (e.target.id !== "dca-add") return; e.preventDefault();
    var f = e.target, pp = num(f.elements.p.value), aa = num(f.elements.a.value), m = root.querySelector("#dca-msg");
    if (!pp || !aa || pp > 1e9 || aa > 1e9) { m.textContent = L === "en" ? "Enter a price and an amount greater than zero." : "Podaj cenę i kwotę większe od zera."; m.className = "sib-msg warn"; return; }
    if (D.example) { D.levels = []; D.example = false; }
    if (D.levels.length >= 12) { m.textContent = L === "en" ? "Up to 12 levels." : "Maksymalnie 12 poziomów."; m.className = "sib-msg warn"; return; }
    D.levels.push({ p: pp, a: aa, c: D.cur, id: Date.now().toString(36) }); dsave(); renderDca();
    var inp = root.querySelector('#dca-add input[name="p"]'); if (inp) inp.focus();
  });
  root.addEventListener("click", function (e) {
    var d = e.target.closest("[data-dcadel]"); if (d) { D.levels = D.levels.filter(function (x) { return x.id !== d.dataset.dcadel; }); D.example = false; dsave(); renderDca(); return; }
    if (e.target.closest("[data-dcareset]")) { D.levels = []; D.example = false; dsave(); renderDca(); }
  });
  root.addEventListener("change", function (e) {
    if (!e.target.hasAttribute("data-dcacur")) return;
    D.levels = (D.levels || []).map(function (x) { return { p: x.p, a: x.a, c: x.c || D.cur, id: x.id }; });
    D.cur = e.target.value; dsave(); renderDca();
  });
  function loadMk() {
    var url = (CFG.state || "../data/state.json") + "?t=" + Math.floor(Date.now() / 3e5);
    return fetch(url, { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (j) { MK = j.market; try { localStorage.setItem("sib:app:mk", JSON.stringify(MK)); } catch (e) {} })
      .catch(function () { try { MK = JSON.parse(localStorage.getItem("sib:app:mk")); } catch (e) {} }).then(renderDca);
  }
  loadMk(); setInterval(function () { if (document.visibilityState === "visible") loadMk(); }, 5 * 60 * 1000);
  apply();
})();
