/* Should I Buy Bitcoin? – wspólna rama wszystkich podstron: menu na telefonie, podmenu „Analizy”,
   widok podstawowy/zaawansowany, język na stronach bez danych. Nic nie wysyła. */
(function () {
  "use strict";
  var root = document.getElementById("sib-app"), H = document.documentElement; if (!root) return;
  var $$ = function (s) { return Array.prototype.slice.call(root.querySelectorAll(s)); };
  var top = root.querySelector(".sib-top"), burger = root.querySelector("[data-menu]"), sub = root.querySelector("[data-sub]"), sb = sub && sub.querySelector("button");
  var wide = function () { return matchMedia("(min-width:1024px)").matches; };
  var hasData = !!document.querySelector('script[src*="assets/sib.js"]'), hasApp = !!document.querySelector('script[src*="sib-app.js"]');
  root.classList.toggle("v-lite", !hasData); root.classList.toggle("v-noprice", !hasData && !hasApp);

  /* ---------- menu ---------- */
  function submenu(open) { if (!sub) return; sub.classList.toggle("open", open); sb.setAttribute("aria-expanded", open); }
  function menu(open) {
    if (!top || top.classList.contains("sib-nav-open") === open) return;
    top.classList.toggle("sib-nav-open", open); burger.setAttribute("aria-expanded", open); H.classList.toggle("v-menu-open", open);
    if (open && sub && sub.querySelector(".v-sub-in [aria-current]")) submenu(true);
  }
  root.addEventListener("click", function (e) {
    if (e.target.closest("[data-menu]")) { menu(!top.classList.contains("sib-nav-open")); return; }
    if (sb && sb.contains(e.target)) { submenu(!sub.classList.contains("open")); return; }
    if (e.target.closest(".v-nav a")) { menu(false); submenu(false); return; }
    if (sub && !sub.contains(e.target) && wide()) submenu(false);
    if (top && !top.contains(e.target)) menu(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (sub && sub.classList.contains("open") && sub.contains(document.activeElement)) { submenu(false); sb.focus(); return; }
    if (top && top.classList.contains("sib-nav-open")) { menu(false); burger.focus(); }
  });
  if (sub) sub.addEventListener("focusout", function (e) { if (wide() && e.relatedTarget && !sub.contains(e.relatedTarget)) submenu(false); });

  /* ---------- widok podstawowy / zaawansowany (zapis w przeglądarce, bez związku z Premium) ---------- */
  var mode = H.getAttribute("data-mode") === "adv" ? "adv" : "basic";
  function paintMode() { $$(".v-mode [data-set-mode]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-set-mode") === mode); }); }
  function setMode(m) {
    mode = m === "adv" ? "adv" : "basic"; H.setAttribute("data-mode", mode);
    try { localStorage.setItem("sib:mode", mode); } catch (e) { /* prywatne okno: tylko na tę wizytę */ }
    paintMode(); document.dispatchEvent(new CustomEvent("sib:mode", { detail: mode }));
  }
  window.SIB_MODE = { get: function () { return mode; }, set: setMode };
  root.addEventListener("click", function (e) {
    var b = e.target.closest("[data-set-mode]"); if (!b) return;
    var bar = b.closest(".v-mb"), top0 = bar && bar.getBoundingClientRect().top; setMode(b.getAttribute("data-set-mode"));
    if (bar) { var o = bar.querySelector('[data-set-mode="' + (mode === "adv" ? "basic" : "adv") + '"]'); if (o) o.focus({ preventScroll: true }); window.scrollBy(0, bar.getBoundingClientRect().top - top0); }
  });
  paintMode();

  /* ---------- ikona konta: zalogowany czy nie, na podstawie sesji zapisanej w przeglądarce ---------- */
  var acc = root.querySelector(".v-acc");
  function account() {
    var m = ""; try { m = JSON.parse(sessionStorage.getItem("sib:auth") || localStorage.getItem("sib:auth")).user.email || ""; } catch (e) { /* bez sesji */ }
    acc.classList.toggle("on", !!m); if (m) acc.title = m; else acc.removeAttribute("title");
  }
  if (acc) { account(); document.addEventListener("sib:account", account); window.addEventListener("storage", account); window.addEventListener("pageshow", account); }

  /* ---------- światło pod kursorem na kartach (sib-glow.css) ---------- */
  if (window.matchMedia && matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)").matches) {
    var lit = null, at = null, raf = 0;
    root.addEventListener("pointermove", function (e) {
      at = e; if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0; var c = at.target.closest ? at.target.closest(".sib-card,.v-ind,.v-panel,.v-first,.v-mb,.v-press-go a,.ap-feat,.ap-price,.sib-nc") : null;
        if (lit && lit !== c) { lit.style.removeProperty("--mx"); lit.style.removeProperty("--my"); }
        lit = c; if (!c) return;
        var r = c.getBoundingClientRect(); c.style.setProperty("--mx", Math.round(at.clientX - r.left) + "px"); c.style.setProperty("--my", Math.round(at.clientY - r.top) + "px");
      });
    }, { passive: true });
  }

  /* ---------- aktywna zakładka analiz widoczna bez przewijania ---------- */
  var act = root.querySelector(".v-subnav [aria-current]");
  if (act) { var box = act.parentNode; box.scrollLeft = Math.max(0, act.offsetLeft - box.clientWidth / 2 + act.offsetWidth / 2); }

  /* ---------- strony bez sib.js i sib-app.js (metodologia, prawne): język ---------- */
  if (hasData || hasApp) return;
  var KEY = "sib:wp:v1", load = function () { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  var U = load(), L = U.lang ? (U.lang === "en" ? "en" : "pl") : ((navigator.language || "pl").slice(0, 2) === "pl" ? "pl" : "en");
  function lang() {
    root.setAttribute("data-lang", L);
    $$("[data-set-lang]").forEach(function (b) { b.textContent = L === "en" ? "PL" : "EN"; b.setAttribute("aria-label", L === "en" ? "Zmień język na polski" : "Switch language to English"); });
    var n = root.querySelector(".v-plonly"); if (n) n.hidden = L !== "en";
  }
  root.addEventListener("click", function (e) {
    if (!e.target.closest("[data-set-lang]")) return;
    L = L === "en" ? "pl" : "en"; var u = load(); u.lang = L;
    try { localStorage.setItem(KEY, JSON.stringify(u)); } catch (x) { /* prywatne okno */ }
    lang();
  });
  lang();
})();
