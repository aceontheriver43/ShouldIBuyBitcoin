/* Should I Buy Bitcoin? – podstrona „Aplikacja”. Bez zależności. Język wspólny ze stroną główną (localStorage). */
(function () {
  "use strict";
  var root = document.getElementById("sib-app"); if (!root) return;
  var CFG = window.SIB_CFG || {}, KEY = "sib:wp:v1", U = {};
  try { U = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  var L = U.lang === "en" ? "en" : (U.lang ? "pl" : ((navigator.language || "pl").slice(0, 2) === "pl" ? "pl" : "en"));
  var els = Array.prototype.slice.call(root.querySelectorAll("[data-en]"));
  els.forEach(function (el) { el.setAttribute("data-pl", el.innerHTML); });
  function apply() {
    els.forEach(function (el) { el.innerHTML = L === "en" ? el.getAttribute("data-en") : el.getAttribute("data-pl"); });
    document.documentElement.lang = L; root.setAttribute("data-lang", L);
    Array.prototype.forEach.call(root.querySelectorAll("[data-set-lang]"), function (b) { b.textContent = L === "en" ? "PL" : "EN"; b.setAttribute("aria-label", L === "en" ? "Zmień język na polski" : "Switch language to English"); });
    var em = root.querySelector("#ap-email"); if (em) em.placeholder = L === "en" ? "you@email.com" : "twoj@email.pl";
  }
  function save() { try { U.lang = L; localStorage.setItem(KEY, JSON.stringify(U)); } catch (e) {} }
  function msg(t, c) { var m = root.querySelector("#ap-msg"); m.textContent = t; m.className = "sib-msg " + (c || ""); }
  root.addEventListener("click", function (e) {
    if (e.target.closest("[data-set-lang]")) { L = L === "en" ? "pl" : "en"; save(); apply(); topPrice(); renderDca(); if (DEMO.started) renderDemo(DEMO.tab); return; }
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
  /* ---------- plan DCA ---------- */
  var DKEY = "sib:app:dca", D = { cur: U.cur || "PLN", levels: null }, MK = null;
  try { var dd = JSON.parse(localStorage.getItem(DKEY)); if (dd && Array.isArray(dd.levels)) D = dd; } catch (e) {}
  function dsave() { try { localStorage.setItem(DKEY, JSON.stringify(D)); } catch (e) {} planChanged(); }
  function planChanged() { window.dispatchEvent(new CustomEvent("sib:plan")); } /* sib-alerts.js wysyła zmiany do powiadomień */
  function rate(cur) { var f = (MK && MK.fx) || { USD: 4, EUR: 4.3 }; return cur === "USD" ? 1 : cur === "PLN" ? f.USD : f.USD / f.EUR; }
  /* cena w nagłówku, w walucie wybranej na stronie */
  function topPrice() {
    var el = root.querySelector("#sib-top-price"), u = U.cur || "PLN", p = MK && MK.price && MK.price.usd ? MK.price.usd * rate(u) : null; if (!el) return;
    el.textContent = p ? (u === "USD" ? "$" : "") + Math.round(p).toLocaleString(L === "en" ? "en-US" : "pl-PL") + (u === "EUR" ? " €" : u === "PLN" ? " zł" : "") : "—";
  }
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
      (lv.length ? '<p><button type="button" class="sib-link" data-dcareset>' + T.reset + "</button></p>" : "") + dayForm() + "</div>" +
      '<div class="sib-card dca-side"><h3 class="sib-h3">' + T.sum + "</h3>" + (lv.length ? ladder : "") +
      '<dl class="dca-dl"><dt>' + T.planned + "</dt><dd>" + money(total) + "</dd><dt>" + T.done + "</dt><dd>" + hit.length + " / " + lv.length + " · " + money(spent) + "</dd>" +
      (near ? "<dt>" + T.next + "</dt><dd>" + money(near.p) + " · −" + fmt((p - near.p) / p * 100, 1) + "% " + T.away + "</dd>" : "") +
      "<dt>" + T.avg + "</dt><dd>" + (avg ? money(avg) : "—") + "</dd><dt>" + T.btc + "</dt><dd>" + (btc ? fmt(btc, 5) + " BTC" : "—") + "</dd></dl></div></div>";
  }
  /* dzień zakupu: D.day = { f: "w" (dzień tygodnia 1–7) albo "m" (dzień miesiąca 1–28), d, a: kwota, c: waluta } */
  function dayForm() {
    var d = D.day || {}, o = function (v, t, on) { return '<option value="' + v + '"' + (on ? " selected" : "") + ">" + t + "</option>"; }, days = [];
    if (d.f === "w") for (var i = 1; i <= 7; i++) days.push(o(i, new Date(Date.UTC(2024, 0, i)).toLocaleDateString(loc(), { weekday: "long", timeZone: "UTC" }), +d.d === i));
    if (d.f === "m") for (var j = 1; j <= 28; j++) days.push(o(j, L === "en" ? "day " + j : j + ". dnia", +d.d === j));
    return '<div class="dca-day"><h4>' + (L === "en" ? "Purchase day" : "Dzień zakupu") + '</h4><div class="dca-day-f"><label><span>' + (L === "en" ? "Reminder" : "Przypomnienie") + '</span><select data-day="f">' + o("", L === "en" ? "off" : "wyłączone", !d.f) + o("w", L === "en" ? "every week" : "co tydzień", d.f === "w") + o("m", L === "en" ? "every month" : "co miesiąc", d.f === "m") + "</select></label>" +
      (d.f ? "<label><span>" + (L === "en" ? "When" : "Kiedy") + '</span><select data-day="d">' + days.join("") + "</select></label>" + (budget() ? "" : "<label><span>" + (L === "en" ? "Amount" : "Kwota") + " (" + esc(d.c) + ')</span><input data-day="a" inputmode="decimal" autocomplete="off" value="' + esc(d.a || "") + '" placeholder="500"></label>') : "") + "</div>" +
      (d.f ? '<p class="sib-small">' + (L === "en" ? "The reminder arrives after 8:00 Polish time, if alerts are on." : "Przypomnienie przyjdzie po 8:00 czasu polskiego, jeśli powiadomienia są włączone.") + "</p>" : "") + "</div>" + budgetForm();
  }
  /* budżet miesięczny: D.budget = { m: kwota, c: waluta, x: { faza: mnożnik } }. Ten sam wzór ma dayAmount w supabase/functions/alerts/check.js */
  var PHASES = { bear: ["Bessa", "Bear market"], accum: ["Akumulacja", "Accumulation"], bull: ["Hossa", "Bull market"], dist: ["Dystrybucja", "Distribution"], mixed: ["Niejednoznaczna", "Unclear"] }, PHASE = null;
  function budget() { return D.budget && D.budget.m > 0 ? D.budget : null; }
  function budgetNow() {
    var b = budget(), d = D.day || {}; if (!b) return null;
    var x = PHASE && b.x && b.x[PHASE] != null ? +b.x[PHASE] : 1, n = 1, t = new Date();
    if (d.f === "w") { n = 0; for (var i = 1, e = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(); i <= e; i++) if ((new Date(t.getFullYear(), t.getMonth(), i).getDay() || 7) === +d.d) n++; }
    return { x: x, month: b.m * x, n: n || 1, one: b.m * x / (n || 1) };
  }
  function budgetForm() {
    var en = L === "en", b = D.budget || {}, c = b.c || D.cur, now = budgetNow(), cash = function (v) { return c === "PLN" ? fmt(v) + " zł" : c === "EUR" ? fmt(v) + " €" : "$" + fmt(v); }, x1 = function (v) { return fmt(v, v % 1 ? (v * 10 % 1 ? 2 : 1) : 0) + "×"; };
    return '<div class="dca-day"><h4>' + (en ? "Monthly budget" : "Budżet miesięczny") + '</h4><div class="dca-day-f"><label><span>' + (en ? "Regular purchases a month" : "Na regularne zakupy w miesiącu") + " (" + esc(c) + ')</span><input data-bud="m" inputmode="decimal" autocomplete="off" value="' + esc(b.m || "") + '" placeholder="1000"></label></div>' +
      (now ? '<p class="sib-small">' + (en ? "Choose how much of the budget you want to spend in each market phase. 1× is the full budget, 0× means no purchase." : "Wybierz, jaką część budżetu chcesz wydać w każdej fazie rynku. 1× to cały budżet, 0× to brak zakupu.") + '</p><div class="dca-ph">' + Object.keys(PHASES).map(function (k) {
        var v = b.x && b.x[k] != null ? +b.x[k] : 1; return '<label class="' + (k === PHASE ? "on" : "") + '"><span>' + PHASES[k][en ? 1 : 0] + (k === PHASE ? " <b>" + (en ? "today" : "dziś") + "</b>" : "") + '</span><select data-bud="' + k + '">' + [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3].map(function (o) { return '<option value="' + o + '"' + (o === v ? " selected" : "") + ">" + x1(o) + "</option>"; }).join("") + "</select></label>"; }).join("") + "</div>" +
        '<p class="dca-bud" role="status"><b>' + (now.x === 0 ? (en ? "This month your plan says: no purchase" : "W tym miesiącu Twój plan mówi: bez zakupu") : (en ? "This month: " : "W tym miesiącu: ") + cash(now.month)) + "</b>" +
        (now.x && D.day && D.day.f === "w" ? " <span>" + (en ? now.n + " purchases of " : "Zakupy: " + now.n + ", każdy po ") + cash(now.one) + "</span>" : "") + "</p>" +
        '<p class="sib-small">' + (PHASE ? (en ? "Calculated for the confirmed phase: " : "Liczone dla potwierdzonej fazy: ") + PHASES[PHASE][en ? 1 : 0] + ". " : (en ? "We could not load the market phase, so we count 1×. " : "Nie udało się wczytać fazy rynku, więc liczymy 1×. ")) + (en ? "The multipliers are your rules, not our recommendation. The price levels above have their own amounts." : "Mnożniki to Twoje zasady, nie nasza rekomendacja. Poziomy cen powyżej mają osobne kwoty.") + "</p>" : "") + "</div>";
  }
  fetch(CFG.home || "../data/home.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (j) { var r = j.phase.runs, k = r[r.length - 1].ph; if (PHASES[k]) { PHASE = k; renderDca(); } }).catch(function () {});
  root.addEventListener("change", function (e) {
    var k = e.target.getAttribute && e.target.getAttribute("data-bud"), v = e.target.value; if (!k) return;
    if (k === "m") { v = Math.min(num(v) || 0, 1e9); D.budget = v ? { m: v, c: (D.budget && D.budget.c) || D.cur, x: (D.budget && D.budget.x) || {} } : null; } else D.budget.x[k] = +v;
    dsave(); renderDca(); var n = root.querySelector('[data-bud="' + k + '"]'); if (n) n.focus();
  });
  root.addEventListener("change", function (e) {
    var k = e.target.getAttribute && e.target.getAttribute("data-day"), v = e.target.value; if (!k) return;
    if (k === "f") D.day = v ? { f: v, d: 1, a: D.day ? D.day.a : 0, c: D.day ? D.day.c : D.cur } : null;
    else if (k === "d") D.day.d = +v; else D.day.a = Math.min(num(v) || 0, 1e9);
    dsave(); renderDca(); var n = root.querySelector('[data-day="' + k + '"]'); if (n) n.focus();
  });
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
      .catch(function () { try { MK = JSON.parse(localStorage.getItem("sib:app:mk")); } catch (e) {} }).then(function () { topPrice(); renderDca(); if (DEMO.started) renderDemo(DEMO.tab); });
  }
  loadMk(); setInterval(function () { if (document.visibilityState === "visible") loadMk(); }, 5 * 60 * 1000);
  /* =================== NARZĘDZIA PREMIUM =================== */
  var T2 = function (pl, en) { return L === "en" ? en : pl; };
  var DEMO = { tab: "exit", done: {} };
  var LS = function (k, def) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } };
  var LSset = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} if (k === "sib:app:exit") planChanged(); };
  var cache = {};
  function getJ(url) { if (!cache[url]) cache[url] = fetch(url, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); return cache[url]; }
  var DATA = (CFG.data || "../data/");
  function pct(x, d) { return x == null || !isFinite(x) ? "—" : (x > 0 ? "+" : x < 0 ? "−" : "") + fmt(Math.abs(x), d == null ? 1 : d) + "%"; }
  function showDemo(k, scroll) {
    DEMO.tab = k;
    Array.prototype.forEach.call(root.querySelectorAll("[data-demo]"), function (b) { var on = b.dataset.demo === k; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
    Array.prototype.forEach.call(root.querySelectorAll(".ap-panel"), function (p) { p.hidden = p.id !== "demo-" + k; });
    var tb = root.querySelector('[data-demo="' + k + '"]'); if (tb && tb.scrollIntoView && tb.parentNode.scrollWidth > tb.parentNode.clientWidth) tb.parentNode.scrollLeft = tb.offsetLeft - 16;
    renderDemo(k);
    if (scroll) { var s = root.querySelector("#dema"); if (s) s.scrollIntoView({ behavior: "smooth", block: "start" }); }
  }
  function renderDemo(k) { DEMO.started = true; var f = { exit: dExit, report: dReport, check: dCheck }[k]; if (f) f(); }

  /* ---------- 1. plan wyjścia ---------- */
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
      '<p class="sib-small">' + T2("Damy znać o progu w przeglądarce i mailem, jeśli włączysz <a href=\"#sib-alerts\">powiadomienia</a>. To Twoje zasady, nie nasza rekomendacja.", "We let you know about a threshold in the browser and by e-mail if you turn on <a href=\"#sib-alerts\">alerts</a>. These are your rules, not our recommendation.") + "</p>";
  }

  /* ---------- 2. raport tygodniowy ---------- */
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
        '<p class="sib-small">' + T2("Raport tworzy się sam w każdą niedzielę o 8:00 (czas polski) z jawnych reguł, bez AI. Opisuje dane i Twój plan – nie jest poradą inwestycyjną.", "The report builds itself every Sunday at 8:00 (Polish time) from open rules, without AI. It describes data and your plan – it is not investment advice.") + "</p></article>";
      el.insertAdjacentHTML("beforeend", '<div class="wk sib-mt" data-week></div>'); document.dispatchEvent(new CustomEvent("sib:follow"));
    });
  }
  function dfmt2(s) { var d = new Date(s); return isNaN(d) ? esc(s || "") : d.toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" }); }
  /* ---------- 3. checklista bezpieczeństwa ---------- */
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

  /* ---------- zdarzenia dem ---------- */
  root.addEventListener("click", function (e) {
    var tb = e.target.closest("[data-demo]"); if (tb) { showDemo(tb.dataset.demo); return; }
    var go = e.target.closest("[data-demo-go]"); if (go && go.dataset.demoGo !== "dca") { e.preventDefault(); showDemo(go.dataset.demoGo, true); return; }
    var xd = e.target.closest("[data-exdel]"); if (xd) { EX.levels = EX.levels.filter(function (x) { return x.id !== xd.dataset.exdel; }); EX.ex = false; LSset("sib:app:exit", EX); dExit(); return; }
    if (e.target.closest("[data-ckreset]")) { CK = {}; LSset("sib:app:check", CK); dCheck(); return; }
  });
  root.addEventListener("change", function (e) {
    var t = e.target;
    if (t.matches("[data-rep-sel]")) { REP_SEL = +t.value || 0; dReport(); return; }
    if (t.hasAttribute("data-exbtc")) { EX.btc = num(t.value) || 0; LSset("sib:app:exit", EX); dExit(); return; }
    if (t.dataset.ck != null) { CK[t.dataset.ck] = t.checked; LSset("sib:app:check", CK); dCheck(); var n = root.querySelector('[data-ck="' + t.dataset.ck + '"]'); if (n) n.focus(); return; }
  });
  root.addEventListener("submit", function (e) {
    var f = e.target;
    if (f.id === "ex-add") { e.preventDefault(); var pp = num(f.elements.p.value), ss = num(f.elements.s.value), m = root.querySelector("#ex-msg"); if (!pp || !ss || ss > 100) { m.textContent = T2("Podaj próg ceny i procent od 1 do 100.", "Enter a price threshold and a percentage from 1 to 100."); m.className = "sib-msg warn"; return; } if (EX.ex) { EX.levels = []; EX.ex = false; } if (EX.levels.length >= 10) return; EX.levels.push({ p: pp, s: ss, c: D.cur, id: Date.now().toString(36) }); LSset("sib:app:exit", EX); dExit(); return; }
  });
  var dsec = root.querySelector("#dema");
  if (dsec && "IntersectionObserver" in window) { var dio = new IntersectionObserver(function (en) { if (en.some(function (x) { return x.isIntersecting; })) { dio.disconnect(); renderDemo(DEMO.tab); } }, { rootMargin: "600px 0px" }); dio.observe(dsec); } else renderDemo(DEMO.tab);
  var hk = { "#raport": "report", "#wyjscie": "exit" }[location.hash]; if (hk) setTimeout(function () { showDemo(hk, true); }, 300);
  document.addEventListener("sib:unlock", function () { renderDca(); if (DEMO.started) renderDemo(DEMO.tab); });
  apply();
})();
