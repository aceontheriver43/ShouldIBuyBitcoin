/* Should I Buy Bitcoin? – podstrona „Aplikacja”. Bez zależności. Język wspólny ze stroną główną (localStorage). */
(function () {
  "use strict";
  var root = document.getElementById("sib-app"); if (!root) return;
  var CFG = window.SIB_CFG || {}, KEY = "sib:wp:v1", U = {};
  try { U = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  var L = U.lang === "en" ? "en" : (U.lang ? "pl" : ((navigator.language || "pl").slice(0, 2) === "pl" ? "pl" : "en"));
  var NAV = { nav_start: "Start", nav_market: "Market", nav_cycles: "Cycles", nav_signals: "Bottom or top", nav_macro: "Economy", nav_experts: "Experts", nav_news: "News", nav_academy: "Learn", nav_pf: "Portfolio", nav_app: "Premium app", menu: "Menu" };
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
    if (e.target.closest("[data-set-lang]")) { L = L === "en" ? "pl" : "en"; save(); apply(); renderDca(); if (DEMO.started) renderDemo(DEMO.tab); return; }
    var mb = e.target.closest("[data-menu]"); if (mb) { var top = root.querySelector(".sib-top"), op = !top.classList.contains("sib-nav-open"); top.classList.toggle("sib-nav-open", op); mb.setAttribute("aria-expanded", op); return; }
    if (e.target.closest(".sib-nav a")) root.querySelector(".sib-top").classList.remove("sib-nav-open");
  });
  root.addEventListener("change", function (e) {
    if (e.target.name !== "feat") return;
    var on = root.querySelectorAll('input[name="feat"]:checked');
    if (on.length > 3) { e.target.checked = false; msg(L === "en" ? "Pick up to 3 features." : "Wybierz maksymalnie 3 funkcje.", "warn"); }
  });
  var f = root.querySelector("#ap-form");
  var apStamp = null; /* znacznik z WordPressa pobierany przy pierwszym kliknięciu w formularz (min. 2 s przed wysłaniem) */
  if (CFG.wlApi && f) f.addEventListener("focusin", function () { if (!apStamp) apStamp = fetch(CFG.wlApi + "stamp", { cache: "no-store" }).then(function (x) { return x.json(); }).catch(function () { apStamp = null; return {}; }); });
  f.addEventListener("submit", async function (e) {
    e.preventDefault();
    var em = f.elements.email.value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(em)) return msg(L === "en" ? "Enter a valid e-mail address." : "Podaj poprawny adres e-mail.", "warn");
    if (!f.elements.consent.checked) return msg(L === "en" ? "Tick the consent box to join the list." : "Zaznacz zgodę, aby zapisać się na listę.", "warn");
    /* lista oczekujących przyjmuje WYŁĄCZNIE e-mail i zgodę – opinie i pytania o cenę są w osobnej, anonimowej ankiecie */
    var FB = window.SIB_FEEDBACK, cs = f.querySelector('input[name="consent"]');
    if (FB && FB.waitlist && FB.configured) {
      var bt = f.querySelector("button[type=submit]"); bt.disabled = true;
      msg(L === "en" ? "Sending…" : "Wysyłam…", "");
      FB.send("waitlist", { email: em, consent: true, consentText: (cs && cs.parentNode ? cs.parentNode.textContent : "").trim().slice(0, 400), hp: (f.elements.website && f.elements.website.value) || "" })
        .then(function (j) {
          if (j && j.ok) { msg(j.status === "already" ? (L === "en" ? "This address is already on the list." : "Ten adres jest już na liście.") : (L === "en" ? "Done. We will write once, when Premium launches." : "Gotowe. Napiszemy raz – gdy ruszy Premium."), "ok"); f.reset(); }
          else msg(L === "en" ? "Could not save. Try again later." : "Nie udało się zapisać. Spróbuj później.", "warn");
        }, function () { msg(L === "en" ? "Could not connect. Check your internet connection and try again." : "Nie udało się połączyć. Sprawdź internet i spróbuj ponownie.", "warn"); })
        .then(function () { bt.disabled = false; });
      return;
    }
    var api = CFG.wlApi || (CFG.mode !== "static" && CFG.rest) || "";
    if (!api) {
      return msg(L === "en" ? "This is a preview version. Sign-ups open after the WordPress launch – your address was not sent or saved anywhere." : "To wersja podglądowa strony. Zapisy ruszą po instalacji na WordPressie – Twój adres nie został nigdzie wysłany ani zapisany.", "ok");
    }
    var btn = f.querySelector("button[type=submit]"); btn.disabled = true;
    try {
      var stamp = CFG.stamp || "";
      if (CFG.wlApi) { stamp = await (apStamp || fetch(CFG.wlApi + "stamp", { cache: "no-store" }).then(function (x) { return x.json(); })).then(function (j) { return (j && j.stamp) || ""; }); apStamp = null; }
      var r = await fetch(api + "subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: em, consent: true, lang: L, src: "app", website: "", stamp: stamp }) });
      var j = await r.json(); msg(j.message || "", r.ok ? "ok" : "warn"); if (r.ok) f.reset();
    } catch (er) { msg(L === "en" ? "Could not send. Try again later." : "Nie udało się wysłać. Spróbuj później.", "warn"); }
    finally { btn.disabled = false; }
  });
  /* ---------- symulator planu DCA (podgląd funkcji Premium) ---------- */
  var DKEY = "sib:app:dca", D = { cur: U.cur || "PLN", levels: null }, MK = null;
  try { var dd = JSON.parse(localStorage.getItem(DKEY)); if (dd && Array.isArray(dd.levels)) D = dd; } catch (e) {}
  function dsave() { try { localStorage.setItem(DKEY, JSON.stringify(D)); } catch (e) {} try { window.dispatchEvent(new CustomEvent("sib:dca")); } catch (e) {} }
  function rate(cur) { var f = (MK && MK.fx) || { USD: 4, EUR: 4.3 }; return cur === "USD" ? 1 : cur === "PLN" ? f.USD : f.USD / f.EUR; }
  function priceCur() { return MK && MK.price && MK.price.usd ? MK.price.usd * rate(D.cur) : null; }
  function loc() { return L === "en" ? "en-US" : "pl-PL"; }
  function fmt(x, d) { return x == null || !isFinite(x) ? "—" : Number(x).toLocaleString(loc(), { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function money(x) { var c = D.cur; return c === "PLN" ? fmt(x) + " zł" : c === "EUR" ? fmt(x) + " €" : "$" + fmt(x); }
  function num(v) { var x = parseFloat(String(v || "").replace(/\s/g, "").replace(",", ".")); return isFinite(x) && x > 0 ? x : null; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function ago(iso) { var m = Math.round((Date.now() - Date.parse(iso)) / 6e4); if (!isFinite(m)) return ""; if (m < 60) return L === "en" ? Math.max(1, m) + " min ago" : Math.max(1, m) + " min temu"; if (m < 1440) return L === "en" ? Math.round(m / 60) + " h ago" : Math.round(m / 60) + " godz. temu"; var d = Math.round(m / 1440); return L === "en" ? (d === 1 ? "yesterday" : d + " days ago") : (d === 1 ? "wczoraj" : d + " dni temu"); }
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
      .catch(function () { try { MK = JSON.parse(localStorage.getItem("sib:app:mk")); } catch (e) {} }).then(function () { renderDca(); if (DEMO.started) renderDemo(DEMO.tab); });
  }
  loadMk(); setInterval(function () { if (document.visibilityState === "visible") loadMk(); }, 5 * 60 * 1000);
  /* =================== DEMA FUNKCJI PREMIUM =================== */
  var T2 = function (pl, en) { return L === "en" ? en : pl; };
  var DEMO = { tab: "whatif", done: {} };
  var LS = function (k, def) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } };
  var LSset = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var cache = {};
  function getJ(url) { if (!cache[url]) cache[url] = fetch(url, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); return cache[url]; }
  var DATA = (CFG.data || "../data/");
  function pln(x, d) { return x == null || !isFinite(x) ? "—" : fmt(x, d || 0) + " zł"; }
  function pct(x, d) { return x == null || !isFinite(x) ? "—" : (x > 0 ? "+" : x < 0 ? "−" : "") + fmt(Math.abs(x), d == null ? 1 : d) + "%"; }
  function monthName(m) { var p = m.split("-"); return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString(loc(), { month: "short", year: "numeric" }); }
  function loadChart() { return window.Chart ? Promise.resolve() : new Promise(function (res, rej) { var x = document.createElement("script"); x.src = (CFG.assets || "../assets/") + "vendor/chart.umd.min.js"; x.onload = res; x.onerror = rej; document.head.appendChild(x); }); }
  function showDemo(k, scroll) {
    DEMO.tab = k;
    Array.prototype.forEach.call(root.querySelectorAll("[data-demo]"), function (b) { var on = b.dataset.demo === k; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
    Array.prototype.forEach.call(root.querySelectorAll(".ap-panel"), function (p) { p.hidden = p.id !== "demo-" + k; });
    var tb = root.querySelector('[data-demo="' + k + '"]'); if (tb && tb.scrollIntoView && tb.parentNode.scrollWidth > tb.parentNode.clientWidth) tb.parentNode.scrollLeft = tb.offsetLeft - 16;
    renderDemo(k);
    if (scroll) { var s = root.querySelector("#dema"); if (s) s.scrollIntoView({ behavior: "smooth", block: "start" }); }
  }
  function renderDemo(k) { DEMO.started = true; var f = { whatif: dWhatif, exit: dExit, pit: dPit, "import": dImport, report: dReport, experts: dExperts, check: dCheck, push: dPush }[k]; if (f) f(); }

  /* ---------- 1. co by było gdyby ---------- */
  var WI = LS("sib:app:whatif", { start: "2020-01", mode: "dca", amt: 500, once: 10000, rate: 4 });
  var wiChart = null;
  function dWhatif() {
    var el = root.querySelector("#d-whatif"); if (!el) return;
    getJ(DATA + "compare.json").then(function (C) {
      var ms = C.months, last = ms.length - 1;
      while (last > 0 && (C.btc_usd[last] == null || C.usdpln[last] == null || C.gold_pln[last] == null)) last--;
      var px = { btc: [], spx: [], gold: [] };
      ms.forEach(function (m, i) { var fx = C.usdpln[i]; px.btc.push(C.btc_usd[i] && fx ? C.btc_usd[i] * fx : null); px.spx.push(C.spx_usd[i] && fx ? C.spx_usd[i] * fx : null); px.gold.push(C.gold_pln[i]); });
      var si = Math.max(0, ms.indexOf(WI.start)); if (si >= last) si = Math.max(0, last - 12);
      var n = last - si + 1, r = Math.max(0, Math.min(30, +WI.rate || 0)) / 100 / 12, A = WI.mode === "dca" ? Math.max(1, +WI.amt || 0) : Math.max(1, +WI.once || 0);
      function run(arr) {
        var u = 0, inv = 0, vals = [];
        for (var i = si; i <= last; i++) {
          if (arr[i] == null) return null;
          if (WI.mode === "dca" || i === si) { u += A / arr[i]; inv += A; }
          vals.push(u * arr[i]);
        }
        return { inv: inv, val: vals[vals.length - 1], vals: vals };
      }
      var dep = (function () { var b = 0, inv = 0, vals = []; for (var i = si; i <= last; i++) { if (i > si) b *= 1 + r; if (WI.mode === "dca" || i === si) { b += A; inv += A; } vals.push(b); } return { inv: inv, val: vals[vals.length - 1], vals: vals }; })();
      var res = [["btc", "Bitcoin", "#FF7029", run(px.btc)]].concat(C.status && C.status.spx && C.status.spx.ok ? [["spx", "S&P 500", "#7fb4ff", run(px.spx)]] : []).concat([["gold", T2("Złoto", "Gold"), "#f5c15a", run(px.gold)], ["dep", T2("Lokata ", "Deposit ") + fmt(WI.rate, 1) + "%", "#A1A1AA", dep]]);
      var invLine = []; for (var i = si, c = 0; i <= last; i++) { if (WI.mode === "dca" || i === si) c += A; invLine.push(c); }
      var opts = ms.slice(0, last).map(function (m) { return '<option value="' + m + '"' + (m === ms[si] ? " selected" : "") + ">" + monthName(m) + "</option>"; }).reverse().join("");
      el.innerHTML = '<div class="wi-form"><label><span>' + T2("Start", "Start") + '</span><select data-wi="start">' + opts + '</select></label>' +
        '<label><span>' + T2("Sposób", "Mode") + '</span><select data-wi="mode"><option value="dca"' + (WI.mode === "dca" ? " selected" : "") + ">" + T2("co miesiąc (DCA)", "monthly (DCA)") + '</option><option value="once"' + (WI.mode === "once" ? " selected" : "") + ">" + T2("jednorazowo", "lump sum") + "</option></select></label>" +
        '<label><span>' + (WI.mode === "dca" ? T2("Kwota miesięcznie (zł)", "Monthly amount (PLN)") : T2("Kwota jednorazowa (zł)", "Lump sum (PLN)")) + '</span><input data-wi="' + (WI.mode === "dca" ? "amt" : "once") + '" inputmode="decimal" value="' + (WI.mode === "dca" ? WI.amt : WI.once) + '"></label>' +
        '<label><span>' + T2("Lokata, % rocznie", "Deposit, % a year") + '</span><input data-wi="rate" inputmode="decimal" value="' + WI.rate + '"></label></div>' +
        '<div class="wi-res">' + res.map(function (x) { var o = x[3]; return '<div class="wi-card" style="--c:' + x[2] + '"><small>' + esc(x[1]) + "</small>" + (o ? "<b>" + pln(o.val) + '</b><span class="' + (o.val >= o.inv ? "up" : "dn") + '">' + pct((o.val / o.inv - 1) * 100) + "</span>" : "<b>—</b><span>" + T2("wkrótce", "coming soon") + "</span>") + "</div>"; }).join("") + "</div>" +
        '<p class="sib-small">' + T2("Wpłacono łącznie: ", "Total invested: ") + "<b>" + pln(invLine[invLine.length - 1]) + "</b> · " + monthName(ms[si]) + " – " + monthName(ms[last]) + " (" + n + T2(" mies.)", " months)") + " · " + T2("wycena według cen z początku miesiąca ", "valued at start-of-month prices, ") + monthName(ms[last]) + "</p>" +
        '<label class="sib-check wi-log"><input type="checkbox" data-wi="log"' + (WI.log ? " checked" : "") + "> " + T2("Skala logarytmiczna (lepiej widać mniejsze aktywa)", "Logarithmic scale (smaller assets easier to see)") + "</label>" +
        '<div class="wi-chart"><canvas id="wi-canvas" aria-label="' + T2("Wykres wartości portfeli", "Portfolio value chart") + '"></canvas></div>' +
        '<p class="sib-small">' + T2("Ceny z pierwszego dnia notowań w miesiącu. Bitcoin: Bitstamp; złoto: NBP (1 g); kurs USD/PLN: NBP", "Prices from the first trading day of each month. Bitcoin: Bitstamp; gold: NBP (1 g); USD/PLN: NBP") + (C.status && C.status.spx && C.status.spx.ok ? T2("; S&P 500: indeks (bez dywidend)", "; S&P 500: index (no dividends)") : T2(". S&P 500: czekamy na darmowe źródło danych z potwierdzoną licencją – pojawi się tu po jego potwierdzeniu", ". S&P 500: waiting for a free data source with a confirmed licence – it will appear here once confirmed")) + T2(". Bez prowizji, spreadów i podatku Belki. Wyniki z przeszłości nie gwarantują przyszłych.", ". No fees, spreads or tax. Past results do not guarantee future ones.") + "</p>";
      loadChart().then(function () {
        var cv = root.querySelector("#wi-canvas"); if (!cv || !window.Chart) return;
        if (wiChart) wiChart.destroy();
        var labels = ms.slice(si, last + 1).map(monthName);
        var ds = res.filter(function (x) { return x[3]; }).map(function (x) { return { label: x[1], data: x[3].vals, borderColor: x[2], backgroundColor: x[2], borderWidth: x[0] === "btc" ? 2.5 : 1.8, pointRadius: 0, tension: 0.2 }; });
        ds.push({ label: T2("Wpłacone", "Invested"), data: invLine, borderColor: "#52525B", borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0 });
        wiChart = new Chart(cv, { type: "line", data: { labels: labels, datasets: ds }, options: { animation: false, responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
          plugins: { legend: { labels: { color: "#A1A1AA", boxWidth: 12 } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ": " + pln(c.parsed.y); } } } },
          scales: { x: { ticks: { color: "#71717A", maxTicksLimit: 6 }, grid: { color: "rgba(255,255,255,.04)" } }, y: { type: WI.log ? "logarithmic" : "linear", ticks: { color: "#71717A", callback: function (v) { return fmt(v / 1000) + T2(" tys.", "k"); } }, grid: { color: "rgba(255,255,255,.06)" } } } } });
      }).catch(function () {});
    }).catch(function () { el.innerHTML = '<p class="sib-warn">' + T2("Dane do symulatora pojawią się po najbliższej automatycznej aktualizacji (co godzinę).", "Simulator data will appear after the next automatic update (hourly).") + "</p>"; });
  }

  /* ---------- 2. plan wyjścia ---------- */
  var EX = LS("sib:app:exit", null);
  function dExit() {
    var el = root.querySelector("#d-exit"); if (!el) return;
    var p = priceCur(); if (!p) { el.innerHTML = '<p class="sib-muted">' + T2("Wczytuję cenę…", "Loading price…") + "</p>"; return; }
    if (!EX) { var st = D.cur === "PLN" ? 10000 : 2500; EX = { btc: 0.1, c: D.cur, ex: true, levels: [[1.5, 10], [2, 15], [2.5, 20], [3, 25]].map(function (x, i) { return { p: Math.round(p * x[0] / st) * st, s: x[1], c: D.cur, id: "x" + i }; }) }; }
    var k = function (c) { return rate(D.cur) / rate(c || D.cur); };
    var lv = EX.levels.map(function (x) { return { p: x.p * k(x.c), s: x.s, id: x.id }; }).sort(function (a, b) { return a.p - b.p; });
    var left = +EX.btc || 0, got = 0, rows = lv.map(function (x) {
      var sell = left * x.s / 100; left -= sell; got += sell * x.p; var ok = p >= x.p, gap = (x.p - p) / p * 100;
      return '<li class="dca-row' + (ok ? " ok" : "") + '"><div class="dca-p"><b>' + money(x.p) + "</b><small>" + T2("sprzedaj ", "sell ") + fmt(x.s) + "% · " + fmt(sell, 4) + " BTC</small></div>" +
        '<div class="dca-gap">' + (ok ? '<span class="dca-badge">✓ ' + T2("Próg osiągnięty – sprzedaż według Twojego planu", "Threshold reached – sell according to your plan") + "</span>" : '<span class="dca-pct">+' + fmt(gap, 1) + "%</span><small>" + T2("brakuje wzrostu o ", "needs a rise of ") + money(x.p - p) + " · " + T2("da ok. ", "brings approx. ") + money(sell * x.p) + "</small>") +
        '<span class="dca-bar"><i style="width:' + (ok ? 100 : Math.max(2, 100 - gap / 2)) + '%"></i></span></div><button type="button" class="sib-icon dca-del" data-exdel="' + esc(x.id) + '" aria-label="' + T2("Usuń", "Remove") + '">✕</button></li>';
    }).join("");
    el.innerHTML = '<div class="dca-head"><div><small>' + T2("Aktualna cena BTC", "Current BTC price") + '</small><b class="dca-price">' + money(p) + '</b></div><label class="dca-cur"><span>' + T2("Ile masz BTC", "Your BTC") + '</span><input class="ap-in" data-exbtc inputmode="decimal" value="' + esc(EX.btc) + '"></label></div>' +
      '<form class="dca-add" id="ex-add" novalidate><label><span>' + T2("Próg ceny", "Price threshold") + " (" + D.cur + ')</span><input name="p" inputmode="decimal" placeholder="' + fmt(Math.round(p * 1.8 / 1000) * 1000) + '"></label><label><span>' + T2("Sprzedaj % tego, co zostało", "Sell % of what is left") + '</span><input name="s" inputmode="decimal" placeholder="10"></label><button class="sib-btn" type="submit">' + T2("Dodaj próg", "Add threshold") + '</button></form><p class="sib-msg" id="ex-msg" role="status"></p>' +
      (EX.ex ? '<p class="sib-small dca-ex">' + T2("Przykładowe progi (1,5×, 2×, 2,5× i 3× dzisiejszej ceny) – zmień je na własne.", "Example thresholds (1.5×, 2×, 2.5× and 3× today’s price) – change them to your own.") + "</p>" : "") +
      '<ul class="dca-list">' + rows + "</ul>" +
      '<dl class="dca-dl ex-sum"><dt>' + T2("Gdy wszystkie progi zostaną osiągnięte, otrzymasz", "If all thresholds are reached you get") + "</dt><dd>" + money(got) + "</dd><dt>" + T2("Zostanie Ci", "You keep") + "</dt><dd>" + fmt(left, 4) + " BTC</dd></dl>" +
      '<p class="sib-small">' + T2("W aplikacji progi ustawisz też według wskaźników (np. Puell Multiple powyżej 3) i dostaniesz powiadomienie, gdy próg zostanie osiągnięty. To Twoje zasady, nie nasza rekomendacja.", "In the app you can also set thresholds by indicators (e.g. Puell Multiple above 3) and get a notification when one is reached. These are your rules, not our recommendation.") + "</p>";
  }

  /* ---------- 3. PIT-38 ---------- */
  var PIT = LS("sib:app:pit", null), NBPC = LS("sib:app:nbp", {});
  var thisYear = new Date().getFullYear();
  if (!PIT) PIT = { year: thisYear, prev: 0, ex: true, tx: [{ id: "p1", d: thisYear + "-03-10", t: "buy", a: 2000, c: "PLN" }, { id: "p2", d: thisYear + "-05-20", t: "buy", a: 300, c: "USD" }, { id: "p3", d: thisYear + "-11-05", t: "sell", a: 1500, c: "PLN" }] };
  function prevDay(iso) { var d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); }
  function nbpRate(c, iso) {
    if (c === "PLN") return Promise.resolve({ mid: 1, date: iso });
    var key = c + iso; if (NBPC[key]) return Promise.resolve(NBPC[key]);
    var to = prevDay(iso), from = new Date(Date.parse(to) - 10 * 864e5).toISOString().slice(0, 10);
    return fetch("https://api.nbp.pl/api/exchangerates/rates/A/" + c + "/" + from + "/" + to + "/?format=json").then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { var l = j.rates[j.rates.length - 1]; NBPC[key] = { mid: l.mid, date: l.effectiveDate, no: l.no }; LSset("sib:app:nbp", NBPC); return NBPC[key]; });
  }
  function dPit() {
    var el = root.querySelector("#d-pit"); if (!el) return;
    var tx = PIT.tx.slice().sort(function (a, b) { return a.d.localeCompare(b.d); });
    Promise.all(tx.map(function (x) { return nbpRate(x.c, x.d).then(function (r) { return Object.assign({}, x, { r: r }); }, function () { return Object.assign({}, x, { err: true }); }); })).then(function (rows) {
      var inc = 0, cost = 0, errs = 0;
      var body = rows.map(function (x) {
        var plnV = x.err ? null : x.a * x.r.mid, iny = x.d.slice(0, 4) === String(PIT.year);
        if (plnV != null && iny) { if (x.t === "sell") inc += plnV; else cost += plnV; }
        if (x.err) errs++;
        return "<tr" + (iny ? "" : ' class="pit-other"') + "><td>" + esc(x.d) + "</td><td>" + (x.t === "sell" ? T2("sprzedaż", "sale") : T2("zakup", "purchase")) + "</td><td>" + fmt(x.a, 2) + " " + esc(x.c) + "</td><td>" + (x.c === "PLN" ? "—" : x.err ? '<span class="sib-warn">' + T2("brak kursu", "no rate") + "</span>" : fmt(x.r.mid, 4) + " <small>(" + esc(x.r.date) + ")</small>") + "</td><td>" + (plnV == null ? "—" : pln(plnV, 2)) + '</td><td><button type="button" class="sib-icon" data-pitdel="' + esc(x.id) + '" aria-label="' + T2("Usuń", "Remove") + '">✕</button></td></tr>';
      }).join("");
      var prev = Math.max(0, +PIT.prev || 0), allCost = cost + prev, gain = Math.max(0, inc - allCost), carry = Math.max(0, allCost - inc), base = Math.round(gain), tax = Math.round(base * 0.19);
      var years = []; for (var y = thisYear; y >= thisYear - 5; y--) years.push(y);
      el.innerHTML = '<form class="pit-add" id="pit-add" novalidate><label><span>' + T2("Data", "Date") + '</span><input type="date" name="d" max="' + new Date().toISOString().slice(0, 10) + '" required></label><label><span>' + T2("Rodzaj", "Type") + '</span><select name="t"><option value="buy">' + T2("zakup", "purchase") + '</option><option value="sell">' + T2("sprzedaż", "sale") + '</option></select></label><label><span>' + T2("Kwota", "Amount") + '</span><input name="a" inputmode="decimal" placeholder="1000"></label><label><span>' + T2("Waluta", "Currency") + '</span><select name="c"><option>PLN</option><option>USD</option><option>EUR</option></select></label><button class="sib-btn" type="submit">' + T2("Dodaj", "Add") + '</button></form><p class="sib-msg" id="pit-msg" role="status"></p>' +
        (PIT.ex ? '<p class="sib-small dca-ex">' + T2("Przykładowe transakcje – usuń je i wpisz własne albo wczytaj plik w zakładce „Import z giełd”.", "Example transactions – remove them and enter your own, or load a file in the “Exchange import” tab.") + "</p>" : "") +
        '<div class="ap-table-wrap"><table class="ap-table pit-table"><thead><tr><th>' + T2("Data", "Date") + "</th><th>" + T2("Rodzaj", "Type") + "</th><th>" + T2("Kwota", "Amount") + "</th><th>" + T2("Kurs NBP (dzień przed)", "NBP rate (day before)") + "</th><th>PLN</th><th></th></tr></thead><tbody>" + (body || '<tr><td colspan="6">' + T2("Brak transakcji", "No transactions") + "</td></tr>") + "</tbody></table></div>" +
        '<div class="pit-grid"><div class="sib-card pit-form"><div class="pit-top"><b>PIT-38 · ' + T2("kryptoaktywa", "crypto-assets") + '</b><label>' + T2("Rok ", "Year ") + '<select data-pityear>' + years.map(function (y) { return "<option" + (y === +PIT.year ? " selected" : "") + ">" + y + "</option>"; }).join("") + "</select></label></div>" +
        '<dl class="pit-dl"><dt>' + T2("Przychód (sprzedaż za PLN/waluty)", "Income (sales for fiat)") + "</dt><dd>" + pln(inc, 2) + "</dd><dt>" + T2("Koszty poniesione w roku (zakupy)", "Costs incurred in the year (purchases)") + "</dt><dd>" + pln(cost, 2) + "</dd>" +
        "<dt>" + T2("Nadwyżka kosztów z lat ubiegłych", "Excess costs from previous years") + '</dt><dd><input class="ap-in" data-pitprev inputmode="decimal" value="' + esc(PIT.prev) + '"> zł</dd>' +
        "<dt>" + T2("Dochód", "Profit") + "</dt><dd>" + pln(gain, 2) + '</dd><dt class="pit-tax">' + T2("Podatek 19% (od podstawy zaokrąglonej do pełnych zł)", "Tax 19% (on base rounded to whole PLN)") + '</dt><dd class="pit-tax">' + pln(tax) + "</dd>" +
        "<dt>" + T2("Nadwyżka kosztów do przeniesienia na kolejny rok", "Excess costs carried to next year") + "</dt><dd>" + pln(carry, 2) + "</dd></dl></div>" +
        '<div class="pit-info sib-small"><p>' + T2("Zasady w skrócie: przychodem jest sprzedaż kryptowalut za złotówki lub inną walutę albo zapłata nimi za towar. Wymiana jednej kryptowaluty na drugą nie powoduje podatku. Kosztem są wydatki na zakup poniesione w danym roku – jeśli przewyższają przychód, nadwyżka przechodzi na kolejny rok.", "In short: income is selling crypto for PLN or another currency, or paying with it. Swapping one crypto for another is not taxed. Costs are purchase expenses incurred in the year – any excess carries over to the next year.") + "</p><p>" + T2("Kurs: średni NBP (tabela A) z ostatniego dnia roboczego przed transakcją, pobierany bezpośrednio z api.nbp.pl.", "Rate: NBP average (table A) from the last business day before the transaction, fetched directly from api.nbp.pl.") + (errs ? " <b class=\"sib-warn\">" + T2("Nie udało się pobrać części kursów – sprawdź połączenie.", "Some rates could not be fetched – check your connection.") + "</b>" : "") + "</p><p><b>" + T2("Pomoc w obliczeniach, nie doradztwo podatkowe. Przed złożeniem zeznania sprawdź aktualne przepisy lub skonsultuj się z doradcą.", "Calculation aid, not tax advice. Check current rules or consult an adviser before filing.") + "</b></p></div></div>";
    });
  }

  /* ---------- 4. import z giełd ---------- */
  var IMP = null;
  var SAMPLE = "Date(UTC),Pair,Side,Price,Executed,Amount,Fee\n" + thisYear + "-02-03 09:15:22,BTCUSDT,BUY,98250.10,0.00102BTC,100.21USDT,0.00000102BTC\n" + thisYear + "-04-17 18:02:10,BTCPLN,BUY,352000,0.00142BTC,499.84PLN,0.5PLN\n" + thisYear + "-07-08 12:40:51,BTCEUR,BUY,61200.55,0.00163BTC,99.76EUR,0.1EUR\n" + thisYear + "-10-21 07:31:05,BTCPLN,SELL,401000,0.00100BTC,401.00PLN,0.4PLN\n";
  function splitCsv(line, sep) { var out = [], cur = "", q = false; for (var i = 0; i < line.length; i++) { var ch = line[i]; if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (ch === sep && !q) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out.map(function (s) { return s.trim(); }); }
  function parseCsv(txt) {
    var lines = txt.replace(/^﻿/, "").split(/\r?\n/).filter(function (l) { return l.trim(); }).slice(0, 2001);
    if (lines.length < 2) throw new Error(T2("plik jest pusty", "the file is empty"));
    var sep = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ";" : ",";
    var h = splitCsv(lines[0], sep).map(function (x) { return x.toLowerCase(); });
    var find = function (re) { for (var i = 0; i < h.length; i++) if (re.test(h[i])) return i; return -1; };
    var iD = find(/date|time|data|czas/), iS = find(/side|type|typ|rodzaj|operac|kierunek/), iA = find(/^amount|total|kwota|wartość|wartosc|suma/), iP = find(/pair|market|rynek|para|symbol/);
    if (iD < 0 || iS < 0 || iA < 0) throw new Error(T2("nie rozpoznano kolumn (potrzebne: data, rodzaj transakcji, kwota)", "columns not recognised (need: date, side, amount)"));
    var rows = lines.slice(1).map(function (l) {
      var c = splitCsv(l, sep), side = (c[iS] || "").toLowerCase(), amtRaw = c[iA] || "", m = amtRaw.replace(/\s/g, "").match(/^([\d.,]+)([A-Za-z]*)$/);
      if (!m) return null;
      var a = parseFloat(m[1].replace(/,(?=\d{1,2}$)/, ".").replace(/,/g, "")), cur = (m[2] || (c[iP] || "").replace(/^BTC/i, "") || "PLN").toUpperCase();
      if (/USDT|USDC|BUSD|FDUSD/.test(cur)) cur = "USD";
      var d = (c[iD] || "").slice(0, 10).replace(/\./g, "-");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !isFinite(a)) return null;
      return { d: d, t: /sell|sprzed|ask/.test(side) ? "sell" : "buy", a: a, c: ["PLN", "USD", "EUR"].indexOf(cur) >= 0 ? cur : "?" , pair: c[iP] || "" };
    }).filter(Boolean);
    return { rows: rows, cols: h.length, sep: sep };
  }
  function dImport() {
    var el = root.querySelector("#d-import"); if (!el) return;
    var t = IMP && IMP.rows;
    el.innerHTML = '<div class="imp-drop"><label class="sib-btn"><input type="file" accept=".csv,text/csv" data-impfile hidden>' + T2("Wybierz plik CSV", "Choose a CSV file") + '</label><button type="button" class="sib-btn sib-ghost" data-impsample>' + T2("Wczytaj przykładowy plik", "Load sample file") + '</button><p class="sib-small">' + T2("Obsługiwane w demo: pliki z kolumnami daty, rodzaju transakcji i kwoty (np. eksport historii z Binance, Kangi, Zondy). Do 2 MB i 2000 wierszy. Bez haseł i kluczy API.", "Demo supports files with date, side and amount columns (e.g. trade history exports from Binance, Kanga, Zonda). Up to 2 MB and 2000 rows. No passwords or API keys.") + "</p></div>" +
      '<p class="sib-msg" id="imp-msg" role="status">' + (IMP && IMP.err ? esc(IMP.err) : "") + "</p>" +
      (t ? '<p><b>' + T2("Rozpoznano transakcji: ", "Transactions recognised: ") + t.length + "</b> · " + T2("zakupy: ", "purchases: ") + t.filter(function (x) { return x.t === "buy"; }).length + " · " + T2("sprzedaże: ", "sales: ") + t.filter(function (x) { return x.t === "sell"; }).length + (IMP.name ? " · " + esc(IMP.name) : "") + "</p>" +
        '<div class="ap-table-wrap"><table class="ap-table"><thead><tr><th>' + T2("Data", "Date") + "</th><th>" + T2("Para", "Pair") + "</th><th>" + T2("Rodzaj", "Type") + "</th><th>" + T2("Kwota", "Amount") + "</th></tr></thead><tbody>" + t.slice(0, 10).map(function (x) { return "<tr><td>" + esc(x.d) + "</td><td>" + esc(x.pair) + "</td><td>" + (x.t === "sell" ? T2("sprzedaż", "sale") : T2("zakup", "purchase")) + "</td><td>" + fmt(x.a, 2) + " " + esc(x.c) + "</td></tr>"; }).join("") + "</tbody></table></div>" + (t.length > 10 ? '<p class="sib-small">' + T2("…i jeszcze ", "…and ") + (t.length - 10) + "</p>" : "") +
        '<p><button type="button" class="sib-btn" data-imptopit>' + T2("Przenieś do PIT-38 (demo) →", "Send to PIT-38 (demo) →") + "</button></p>" : "");
  }
  function impLoad(txt, name) {
    try { if (txt.length > 2e6) throw new Error(T2("plik większy niż 2 MB", "file larger than 2 MB")); IMP = parseCsv(txt); IMP.name = name; if (!IMP.rows.length) IMP.err = T2("Nie znaleziono transakcji w pliku.", "No transactions found in the file."); }
    catch (e) { IMP = { err: T2("Nie udało się odczytać pliku: ", "Could not read the file: ") + e.message }; }
    dImport();
  }

  /* ---------- 5. raport tygodniowy ---------- */
  var REP_SEL = 0;
  function dReport() {
    var el = root.querySelector("#d-report"); if (!el) return;
    Promise.all([getJ(DATA + "reports.json").catch(function () { return null; })]).then(function (r) {
      var all = (r[0] && r[0].reports) || [];
      if (!all.length) { el.innerHTML = '<p class="sib-muted">' + T2("Pierwszy raport pojawi się w niedzielę o 8:00.", "The first report will appear on Sunday at 8:00.") + "</p>"; return; }
      var R = all[Math.min(REP_SEL, all.length - 1)], E = L === "en", p = priceCur();
      var usd = function (x) { return x == null ? "—" : "$" + fmt(x); };
      var PH = { bear: ["Bessa", "Bear market"], accum: ["Akumulacja", "Accumulation"], bull: ["Hossa", "Bull market"], dist: ["Dystrybucja", "Distribution"], mixed: ["Niejednoznaczna", "Unclear"] };
      var ph = function (k) { return k && PH[k] ? PH[k][E ? 1 : 0] : "—"; };
      var Z = { low: T2("nisko", "low"), mid: T2("w środku", "middle"), high: T2("wysoko", "high"), below: T2("cena poniżej", "price below"), above: T2("cena powyżej", "price above") };
      var lv = (D.levels || []).map(function (x) { return x.p * rate(D.cur) / rate(x.c || D.cur); }), hit = p ? lv.filter(function (v) { return p <= v; }) : [];
      var near = p ? lv.filter(function (v) { return v < p; }).sort(function (a, b) { return b - a; })[0] : null;
      var act = !lv.length ? T2("Nie masz jeszcze planu. Dodaj poziomy w „Planie DCA” powyżej, a raport pokaże, jak cena ma się do Twoich poziomów.", "You have no plan yet. Add levels in the DCA plan above and the report will compare the price with them.")
        : hit.length ? T2("Tak: " + hit.length + " z Twoich poziomów zakupu jest osiągniętych – zgodnie z Twoim planem to czas na zakup.", "Yes: " + hit.length + " of your buying levels are reached – according to your plan it is time to buy.")
        : T2("Nie. Żaden z Twoich poziomów nie został osiągnięty" + (near ? " – najbliższy jest " + fmt((p - near) / p * 100, 1) + "% niżej." : "."), "No. None of your levels has been reached" + (near ? " – the nearest is " + fmt((p - near) / p * 100, 1) + "% lower." : "."));
      var li = function (arr, f) { return arr && arr.length ? '<ul class="rep-l">' + arr.map(f).join("") + "</ul>" : '<p class="sib-muted">' + T2("Brak w tym tygodniu.", "None this week.") + "</p>"; };
      var a = function (u, t) { return '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer nofollow">' + esc(t) + "</a>"; };
      var sigs = R.signals || {};
      el.innerHTML = '<article class="rep"><header class="rep-h"><img src="' + (CFG.assets || "../assets/") + 'logo.png" width="28" height="28" alt=""><div><b>' + T2("Raport tygodniowy", "Weekly report") + "</b><small>" + dfmt2(R.from) + " – " + dfmt2(R.to) + " · " + T2("wygenerowany automatycznie ", "generated automatically ") + dfmt2(R.generated) + "</small></div>" +
        (all.length > 1 ? '<label class="rep-arch"><span class="sib-sr">' + T2("Archiwum", "Archive") + '</span><select data-rep-sel>' + all.map(function (x, i) { return '<option value="' + i + '"' + (x === R ? " selected" : "") + ">" + esc(x.id) + "</option>"; }).join("") + "</select></label>" : "") + "</header>" +
        '<ul class="rep-sum">' + ((R.summary || {})[E ? "en" : "pl"] || []).map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ul>" +
        '<div class="rep-act' + (hit.length ? " on" : "") + '"><small>' + T2("Czy muszę coś zrobić? (Twój plan, cena dziś: ", "Do I need to do anything? (your plan, price today: ") + money(p) + ")</small><p>" + esc(act) + "</p></div>" +
        '<div class="rep-kpi"><div><small>' + T2("Cena BTC", "BTC price") + "</small><b>" + usd(R.price.usd) + '</b><span class="' + (R.price.chg >= 0 ? "up" : "dn") + '">' + pct(R.price.chg) + T2(" w tydzień", " this week") + "</span></div><div><small>" + T2("Od szczytu (ATH)", "From the peak (ATH)") + "</small><b>" + pct(R.price.dd == null ? null : -R.price.dd) + "</b></div><div><small>Fear &amp; Greed</small><b>" + (R.fng.now == null ? "—" : R.fng.now) + "</b><span>" + (R.fng.week_ago != null ? T2("tydzień temu: ", "a week ago: ") + R.fng.week_ago : "") + "</span></div></div>" +
        "<h4>" + T2("Faza rynku", "Market phase") + "</h4><p>" + esc(ph(R.phase)) + (R.phase_prev ? (R.phase_prev === R.phase ? T2(" (bez zmian)", " (unchanged)") : T2(" (poprzednio: ", " (previously: ") + esc(ph(R.phase_prev)) + ")") : "") + "</p>" +
        "<h4>" + T2("Wskaźniki i progi", "Indicators and thresholds") + "</h4>" + (R.crossed && R.crossed.length ? '<p class="rep-x">' + T2("Przekroczone progi w tym tygodniu: ", "Thresholds crossed this week: ") + R.crossed.map(function (c) { return esc(E ? c.en : c.pl) + ": " + Z[c.from] + " → " + Z[c.to]; }).join("; ") + "</p>" : "") +
        '<ul class="rep-l rep-sig">' + Object.keys(sigs).filter(function (k) { return sigs[k].z; }).map(function (k) { var s = sigs[k]; return "<li><span>" + esc(E ? s.en : s.pl) + "</span><small>" + (k === "mvrv" || k === "puell" || k === "fng" ? fmt(s.v, k === "fng" ? 0 : 2) + " · " : usd(s.v) + " · ") + Z[s.z] + "</small></li>"; }).join("") + "</ul>" +
        "<h4>" + T2("Eksperci", "Experts") + "</h4>" + (R.expert_changes && R.expert_changes.length ? li(R.expert_changes, function (c) { return "<li><span><b>" + esc(c.name) + "</b>: " + esc(c.from) + " → " + esc(c.to) + "</span><small>" + (c.bottom ? esc(c.bottom) + " · " : "") + esc(c.date) + (c.src ? " · " + a(c.src, T2("źródło", "source")) : "") + "</small></li>"; }) : '<p class="sib-muted">' + T2("Nikt z opisanych ekspertów nie zmienił zdania w tym tygodniu.", "None of the described experts changed their view this week.") + "</p>") +
        (R.video_levels && R.video_levels.length ? '<p class="sib-small">' + T2("Poziomy cen w tytułach nowych filmów:", "Price levels in new video titles:") + "</p>" + li(R.video_levels, function (v) { return "<li>" + a(v.u, v.t) + "<small>" + esc(v.a) + " · " + v.l.map(function (x) { return "$" + fmt(x); }).join(", ") + " · " + esc(v.d) + "</small></li>"; }) : "") +
        "<h4>" + T2("Bezpieczeństwo", "Security") + "</h4><p>" + (R.alerts && R.alerts.length ? T2("Aktywne alerty z oficjalnych źródeł: ", "Active alerts from official sources: ") + R.alerts.length : T2("Brak aktywnych alertów z oficjalnych źródeł.", "No active alerts from official sources.")) + "</p>" +
        (R.sec_top && R.sec_top.length ? '<p class="sib-small">' + T2("Najczęściej opisywane tematy bezpieczeństwa:", "Most covered security stories:") + "</p>" + li(R.sec_top, function (x) { return "<li>" + a(x.u, x.t) + "<small>" + esc(x.s) + " · " + T2("źródła: ", "sources: ") + x.n + "</small></li>"; }) : "") +
        "<h4>" + T2("Najważniejsze wiadomości tygodnia", "Top news of the week") + "</h4>" + li(R.news, function (x) { return "<li>" + a(x.u, x.t) + "<small>" + esc(x.s) + " · " + T2("źródła: ", "sources: ") + x.n + "</small></li>"; }) +
        "<h4>" + T2("Nowe filmy polecanych ekspertów", "New videos from suggested experts") + "</h4>" + li(R.videos, function (v) { return "<li>" + a(v.u, v.t) + "<small>" + esc(v.a) + " · " + esc(v.d) + "</small></li>"; }) +
        '<p class="sib-small">' + T2("Raport tworzy się sam w każdą niedzielę o 8:00 (czas polski) z jawnych reguł, bez AI. Opisuje dane i Twój plan – nie jest poradą inwestycyjną.", "The report builds itself every Sunday at 8:00 (Polish time) from open rules, without AI. It describes data and your plan – it is not investment advice.") + "</p></article>";
    });
  }
  function dfmt2(s) { var d = new Date(s); return isNaN(d) ? esc(s || "") : d.toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" }); }
  function dExperts() {
    var el = root.querySelector("#d-experts"); if (!el) return;
    var rows = [["A", 42, 9, 4, 5], ["B", 31, 6, 4, 2], ["C", 18, 5, 1, 4], ["D", 25, 3, 2, 1]];
    el.innerHTML = '<p class="ap-mock">' + T2("Przykład wyglądu – dane fikcyjne, eksperci zanonimizowani. To nie jest prawdziwy ranking.", "Layout example – fictional data, anonymised experts. This is not a real ranking.") + "</p>" +
      '<div class="ap-table-wrap"><table class="ap-table"><thead><tr><th>' + T2("Ekspert", "Expert") + "</th><th>" + T2("Filmy z poziomami cen", "Videos with price levels") + "</th><th>" + T2("Poziomy do oceny", "Levels to assess") + "</th><th>" + T2("Osiągnięte w 90 dni", "Reached within 90 days") + "</th><th>" + T2("Nieosiągnięte", "Not reached") + "</th></tr></thead><tbody>" +
      rows.map(function (x) { var share = x[3] / x[2] * 100; return "<tr><th scope=\"row\">" + T2("Ekspert ", "Expert ") + x[0] + "</th><td>" + x[1] + "</td><td>" + x[2] + '</td><td><span class="ex-bar"><i style="width:' + share + '%"></i></span> ' + x[3] + " (" + fmt(share) + "%)</td><td>" + x[4] + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      '<p class="sib-small">' + T2("Metoda w aplikacji: z tytułów i opisów filmów odczytujemy poziomy cen, a po 90 dniach sprawdzamy, czy cena je osiągnęła. Mała liczba prognoz oznacza mało wiarygodny wynik – pokażemy to obok. Historia trafności nie gwarantuje przyszłych wyników.", "Method in the app: we read price levels from video titles and descriptions and check after 90 days whether the price reached them. Few forecasts mean an unreliable score – we will show that. A track record does not guarantee future results.") + "</p>";
  }

  /* ---------- 7. checklista bezpieczeństwa ---------- */
  var CK = LS("sib:app:check", {});
  var STEPS = [
    ["Włącz 2FA w aplikacji (nie SMS) na giełdzie i w poczcie", "Turn on app-based 2FA (not SMS) on the exchange and e-mail", "Użyj aplikacji typu Authenticator. Kody SMS można przechwycić przez duplikat karty SIM.", "Use an authenticator app. SMS codes can be intercepted with a SIM swap."],
    ["Kup portfel sprzętowy tylko u producenta lub autoryzowanego sprzedawcy", "Buy a hardware wallet only from the maker or an authorised reseller", "Nie kupuj używanych urządzeń ani z aukcji. Sprawdź plombę i zawartość pudełka.", "Do not buy used devices or from auctions. Check the seal and box contents."],
    ["Pobierz aplikację portfela tylko z oficjalnej strony producenta", "Download the wallet app only from the maker’s official site", "Wpisz adres ręcznie – fałszywe aplikacje i reklamy w wyszukiwarce to częsta pułapka.", "Type the address yourself – fake apps and search ads are a common trap."],
    ["Zapisz frazę odzyskiwania (seed) na papierze lub metalu, offline", "Write the recovery phrase (seed) on paper or metal, offline", "Nigdy nie rób zdjęcia, nie wpisuj jej do telefonu, chmury ani maila.", "Never photograph it, type it into a phone, the cloud or e-mail."],
    ["Przechowuj kopię frazy w bezpiecznym miejscu, z dala od urządzenia", "Store the phrase backup in a safe place, away from the device", "Rozważ drugą kopię w innym miejscu na wypadek pożaru lub zalania.", "Consider a second copy elsewhere in case of fire or flood."],
    ["Wyślij najpierw małą transakcję testową z giełdy", "Send a small test transaction from the exchange first", "Sprawdź adres na ekranie portfela sprzętowego, nie tylko w komputerze.", "Verify the address on the hardware wallet screen, not only on the computer."],
    ["Po potwierdzeniu testu przenieś resztę środków", "After the test is confirmed, move the rest", "Porównaj początek i koniec adresu – złośliwe programy podmieniają adresy w schowku.", "Compare the start and end of the address – malware swaps addresses in the clipboard."],
    ["Sprawdź, czy umiesz odtworzyć portfel z frazy", "Check that you can restore the wallet from the phrase", "Najbezpieczniej na drugim urządzeniu lub po zresetowaniu – zanim trzymasz tam większe kwoty.", "Safest on a second device or after a reset – before holding larger amounts."],
    ["Nikomu nie podawaj frazy, kluczy ani kodów – także „supportowi”", "Never share your phrase, keys or codes – not even with “support”", "Żadna giełda, producent ani ta strona nigdy o nie nie prosi.", "No exchange, manufacturer or this site will ever ask for them."],
    ["Zaplanuj dostęp dla bliskich (dziedziczenie)", "Plan access for your family (inheritance)", "Zostaw instrukcję, gdzie jest kopia i jak jej użyć – bez zapisywania samej frazy w testamencie.", "Leave instructions on where the backup is and how to use it – without writing the phrase in a will."]
  ];
  function dCheck() {
    var el = root.querySelector("#d-check"); if (!el) return;
    var done = STEPS.filter(function (s, i) { return CK[i]; }).length;
    el.innerHTML = '<div class="ck-prog"><b>' + done + " / " + STEPS.length + "</b><span class=\"dca-bar\"><i style=\"width:" + (done / STEPS.length * 100) + '%"></i></span>' + (done ? '<button type="button" class="sib-link" data-ckreset>' + T2("Zacznij od nowa", "Start over") + "</button>" : "") + "</div>" +
      '<ol class="ck-l">' + STEPS.map(function (s, i) { return '<li class="' + (CK[i] ? "on" : "") + '"><label><input type="checkbox" data-ck="' + i + '"' + (CK[i] ? " checked" : "") + "><span><b>" + esc(L === "en" ? s[1] : s[0]) + "</b><small>" + esc(L === "en" ? s[3] : s[2]) + "</small></span></label></li>"; }).join("") + "</ol>" +
      (done === STEPS.length ? '<p class="ck-done">✓ ' + T2("Wszystkie kroki zrobione. Wracaj do listy raz w roku.", "All steps done. Come back to the list once a year.") + "</p>" : "");
  }

  /* ---------- 8. powiadomienia push ---------- */
  function dPush() {
    var el = root.querySelector("#d-push"); if (!el) return;
    Promise.all([getJ(DATA + "news.json").catch(function () { return null; }), getJ((CFG.state || "../data/state.json")).catch(function () { return null; })]).then(function (r) {
      var N = r[0] || {}, S = r[1] || {}, p = priceCur(), list = [];
      var lv = (D.levels || []).map(function (x) { return x.p * rate(D.cur) / rate(x.c || D.cur); });
      var near = p ? lv.filter(function (v) { return v < p; }).sort(function (a, b) { return b - a; })[0] : null, hit = p ? lv.filter(function (v) { return p <= v; }) : [];
      if (hit.length) list.push(["⬇", T2("Poziom zakupu osiągnięty", "Buying level reached"), T2("Cena BTC " + money(p) + " – osiągnięty poziom " + money(Math.min.apply(null, hit)) + " z Twojego planu.", "BTC price " + money(p) + " – level " + money(Math.min.apply(null, hit)) + " from your plan reached."), T2("teraz", "now")]);
      else if (near) list.push(["◷", T2("Plan DCA", "DCA plan"), T2("Do najbliższego poziomu (" + money(near) + ") brakuje " + fmt((p - near) / p * 100, 1) + "%.", "Nearest level (" + money(near) + ") is " + fmt((p - near) / p * 100, 1) + "% away."), T2("teraz", "now")]);
      var day = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
      list.push(["🗓", T2("Dzień zakupu", "Purchase day"), T2("Dziś Twój dzień zakupu według planu DCA. Kwota wynika z Twoich zasad.", "Today is your DCA purchase day. The amount follows your rules."), T2("pon. 8:00", "Mon 8:00")]);
      var al = (N.alerts || []).filter(function (x) { return x.status === "active"; })[0];
      if (al) list.push(["⛨", T2("Alert bezpieczeństwa", "Security alert"), al.title + " · " + (al.src_name || ""), ago(al.published)]);
      var sec = (N.items || []).filter(function (x) { return x.c === "sec" && x.y !== "spons" && Date.now() - Date.parse(x.p) < 3 * 864e5; }).sort(function (a, b) { return (b.n || 1) - (a.n || 1) || Date.parse(b.p) - Date.parse(a.p); })[0];
      if (sec) list.push(["!", T2("Bezpieczeństwo", "Security"), sec.t, ago(sec.p)]);
      var names = {}; (S.experts || []).forEach(function (e) { names[e.key] = e.name; });
      var v = ((S.feeds && S.feeds.videos) || []).filter(function (x) { return !x.short; })[0];
      if (v) list.push(["▶", T2("Nowy film: ", "New video: ") + (names[v.channel] || ""), v.title, ago(v.published)]);
      if (MK && MK.fng) list.push(["◐", "Fear & Greed: " + MK.fng.value, T2("Skrajny strach na rynku. Sprawdź swój plan, zanim podejmiesz decyzję pod wpływem emocji.", "Extreme fear in the market. Check your plan before making an emotional decision."), T2("dziś", "today")]);
      el.innerHTML = '<div class="push-wrap"><div class="push-phone"><div class="push-time">' + new Date().toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit" }) + "</div><div class=\"push-date\">" + new Date().toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" }) + "</div>" +
        list.map(function (x, i) { return '<div class="push-n" style="--i:' + i + '"><span class="push-ic">' + x[0] + "</span><div><div class=\"push-t\"><b>" + esc(x[1]) + "</b><small>" + esc(x[3]) + "</small></div><p>" + esc(x[2]) + "</p></div></div>"; }).join("") + "</div>" +
        '<div class="push-set"><h4>' + T2("Ustawienia powiadomień (w aplikacji)", "Notification settings (in the app)") + "</h4>" + [[T2("Zmiana fazy rynku", "Market phase change"), 1], [T2("Poziomy z planu DCA i wyjścia", "DCA and exit plan levels"), 1], [T2("Alerty bezpieczeństwa", "Security alerts"), 1], [T2("Nowe filmy obserwowanych ekspertów", "New videos from followed experts"), 1], [T2("Raport tygodniowy", "Weekly report"), 1], [T2("Ważne wiadomości", "Important news"), 0]].map(function (s) { return '<label class="push-sw"><span>' + esc(s[0]) + '</span><input type="checkbox"' + (s[1] ? " checked" : "") + "><i></i></label>"; }).join("") +
        '<p class="sib-small">' + T2("Cisza nocna i limit powiadomień dziennie – bez spamu.", "Quiet hours and a daily limit – no spam.") + "</p></div></div>";
    });
  }

  /* ---------- zdarzenia dem ---------- */
  root.addEventListener("click", function (e) {
    var tb = e.target.closest("[data-demo]"); if (tb) { showDemo(tb.dataset.demo); return; }
    var go = e.target.closest("[data-demo-go]"); if (go && go.dataset.demoGo !== "dca") { e.preventDefault(); showDemo(go.dataset.demoGo, true); return; }
    var xd = e.target.closest("[data-exdel]"); if (xd) { EX.levels = EX.levels.filter(function (x) { return x.id !== xd.dataset.exdel; }); EX.ex = false; LSset("sib:app:exit", EX); dExit(); return; }
    var pd = e.target.closest("[data-pitdel]"); if (pd) { PIT.tx = PIT.tx.filter(function (x) { return x.id !== pd.dataset.pitdel; }); PIT.ex = false; LSset("sib:app:pit", PIT); dPit(); return; }
    if (e.target.closest("[data-impsample]")) { impLoad(SAMPLE, T2("przyklad.csv", "sample.csv")); return; }
    if (e.target.closest("[data-imptopit]") && IMP && IMP.rows) {
      if (PIT.ex) { PIT.tx = []; PIT.ex = false; }
      IMP.rows.filter(function (x) { return x.c !== "?"; }).forEach(function (x, i) { PIT.tx.push({ id: "i" + Date.now().toString(36) + i, d: x.d, t: x.t, a: x.a, c: x.c }); });
      PIT.year = +IMP.rows[0].d.slice(0, 4) || PIT.year; LSset("sib:app:pit", PIT); showDemo("pit", true); return;
    }
    if (e.target.closest("[data-ckreset]")) { CK = {}; LSset("sib:app:check", CK); dCheck(); return; }
  });
  root.addEventListener("change", function (e) {
    var t = e.target;
    if (t.matches("[data-rep-sel]")) { REP_SEL = +t.value || 0; dReport(); return; }
    if (t.dataset.wi === "log") { WI.log = t.checked; LSset("sib:app:whatif", WI); dWhatif(); return; }
    if (t.dataset.wi) { WI[t.dataset.wi] = t.dataset.wi === "start" || t.dataset.wi === "mode" ? t.value : num(t.value) || 0; LSset("sib:app:whatif", WI); dWhatif(); return; }
    if (t.hasAttribute("data-exbtc")) { EX.btc = num(t.value) || 0; LSset("sib:app:exit", EX); dExit(); return; }
    if (t.hasAttribute("data-pityear")) { PIT.year = +t.value; LSset("sib:app:pit", PIT); dPit(); return; }
    if (t.hasAttribute("data-pitprev")) { PIT.prev = num(t.value) || 0; LSset("sib:app:pit", PIT); dPit(); return; }
    if (t.hasAttribute("data-impfile") && t.files && t.files[0]) { var fl = t.files[0]; if (fl.size > 2e6) { IMP = { err: T2("Plik jest większy niż 2 MB.", "The file is larger than 2 MB.") }; dImport(); return; } var rd = new FileReader(); rd.onload = function () { impLoad(String(rd.result), fl.name); }; rd.readAsText(fl); return; }
    if (t.dataset.ck != null) { CK[t.dataset.ck] = t.checked; LSset("sib:app:check", CK); dCheck(); var n = root.querySelector('[data-ck="' + t.dataset.ck + '"]'); if (n) n.focus(); return; }
  });
  root.addEventListener("submit", function (e) {
    var f = e.target;
    if (f.id === "ex-add") { e.preventDefault(); var pp = num(f.elements.p.value), ss = num(f.elements.s.value), m = root.querySelector("#ex-msg"); if (!pp || !ss || ss > 100) { m.textContent = T2("Podaj próg ceny i procent od 1 do 100.", "Enter a price threshold and a percentage from 1 to 100."); m.className = "sib-msg warn"; return; } if (EX.ex) { EX.levels = []; EX.ex = false; } if (EX.levels.length >= 10) return; EX.levels.push({ p: pp, s: ss, c: D.cur, id: Date.now().toString(36) }); LSset("sib:app:exit", EX); dExit(); return; }
    if (f.id === "pit-add") { e.preventDefault(); var d = f.elements.d.value, a = num(f.elements.a.value), mm = root.querySelector("#pit-msg"); if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !a) { mm.textContent = T2("Podaj datę i kwotę.", "Enter a date and an amount."); mm.className = "sib-msg warn"; return; } if (PIT.ex) { PIT.tx = []; PIT.ex = false; } if (PIT.tx.length >= 300) return; PIT.tx.push({ id: Date.now().toString(36), d: d, t: f.elements.t.value, a: a, c: f.elements.c.value }); PIT.year = +d.slice(0, 4); LSset("sib:app:pit", PIT); dPit(); return; }
  });
  var dsec = root.querySelector("#dema");
  if (dsec && "IntersectionObserver" in window) { var dio = new IntersectionObserver(function (en) { if (en.some(function (x) { return x.isIntersecting; })) { dio.disconnect(); renderDemo(DEMO.tab); } }, { rootMargin: "600px 0px" }); dio.observe(dsec); } else renderDemo(DEMO.tab);
  if (location.hash === "#raport") setTimeout(function () { showDemo("report", true); }, 300);
  apply();
})();
