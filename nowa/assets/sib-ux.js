/* Should I Buy Bitcoin? – warstwa UX (12.2026): przyklejony CTA na telefonie, tłumaczenia nowych elementów,
   krótsza lista pojęć w Edukacji. Bez zależności, bez śledzenia, nic nie wysyła. */
(function () {
  "use strict";
  var root = document.getElementById("sib-app"); if (!root) return;
  var isEn = function () { return (root.getAttribute("data-lang") || document.documentElement.lang) === "en"; };

  /* pasek wersji podglądowej: gdy zapisy idą już do WordPressa, nie straszymy, że nie działają */
  var pv = document.querySelector(".sib-preview");
  if (pv && window.SIB_CFG && SIB_CFG.wlApi) pv.textContent = "Wersja podglądowa na GitHubie. Zapisy na listę oczekujących działają.";

  /* ---------- PL/EN dla elementów z data-ux-en ---------- */
  function applyLang() {
    var en = isEn();
    Array.prototype.forEach.call(document.querySelectorAll("[data-ux-en]"), function (el) {
      if (!el.hasAttribute("data-ux-pl")) el.setAttribute("data-ux-pl", el.innerHTML);
      var v = en ? el.getAttribute("data-ux-en") : el.getAttribute("data-ux-pl");
      if (el.innerHTML !== v) el.innerHTML = v;
    });
    var x = document.querySelector("[data-ux-close]"); if (x) x.setAttribute("aria-label", en ? "Close" : "Zamknij");
    var tr = document.querySelector(".ux-trust"); if (tr) tr.setAttribute("aria-label", en ? "Why it is worth it" : "Dlaczego warto");
    var pr = document.querySelector(".ux-price"); if (pr) pr.setAttribute("aria-label", en ? "Pricing" : "Cennik");
    clipTerms();
  }
  new MutationObserver(applyLang).observe(root, { attributes: true, attributeFilter: ["data-lang"] });
  applyLang();

  /* ---------- Edukacja: najpierw kilka pojęć, reszta po kliknięciu ---------- */
  var termsOpen = false;
  function clipTerms() {
    var box = document.querySelector("#sib-academy .sib-terms"); if (!box) return;
    var q = document.getElementById("sib-acq"), searching = q && q.value.trim() !== "";
    var n = box.querySelectorAll(".sib-termcard").length, limit = window.matchMedia("(max-width:700px)").matches ? 6 : 8;
    var clip = !termsOpen && !searching && n > limit;
    box.classList.toggle("ux-clip", clip);
    var btn = box.parentNode.querySelector(".ux-more-terms");
    if (!clip) { if (btn) btn.remove(); return; }
    if (!btn) {
      btn = document.createElement("button"); btn.type = "button"; btn.className = "sib-btn sib-ghost ux-more-terms";
      btn.addEventListener("click", function () { termsOpen = true; clipTerms(); });
      box.parentNode.insertBefore(btn, box.nextSibling);
    }
    btn.textContent = (isEn() ? "Show all terms (" : "Pokaż wszystkie pojęcia (") + n + ")";
  }
  var ac = document.getElementById("sib-academy");
  if (ac) new MutationObserver(function () { clipTerms(); }).observe(ac, { childList: true, subtree: false });
  clipTerms();

  /* ---------- postęp przewijania (pasek pod menu) i wskaźnik sekcji (komputer) ---------- */
  var top = root.querySelector(".sib-top");
  if (top) {
    var pb = document.createElement("div"); pb.className = "ux-progress"; pb.setAttribute("aria-hidden", "true"); pb.innerHTML = "<span></span>"; top.appendChild(pb);
    var pbs = pb.firstChild, ticking = false;
    var upd = function () { ticking = false; var max = document.documentElement.scrollHeight - innerHeight; pbs.style.transform = "scaleX(" + (max > 0 ? Math.min(1, scrollY / max) : 0).toFixed(4) + ")"; };
    addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    addEventListener("resize", upd); upd();
  }
  var navLinks = Array.prototype.slice.call(root.querySelectorAll('.sib-nav a[href^="#"]'));
  if (navLinks.length > 3 && "IntersectionObserver" in window) {
    var rail = document.createElement("nav"); rail.className = "ux-rail"; rail.setAttribute("aria-label", "Sekcje strony");
    rail.innerHTML = navLinks.map(function (a) { return '<a href="' + a.getAttribute("href") + '"><span>' + a.textContent + "</span><i></i></a>"; }).join("");
    root.appendChild(rail);
    var rl = Array.prototype.slice.call(rail.querySelectorAll("a")), seen = {};
    var rio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { seen[e.target.id] = e.isIntersecting; });
      var act = navLinks.map(function (a) { return a.getAttribute("href").slice(1); }).filter(function (id) { return seen[id]; }).pop();
      if (act) rl.forEach(function (a) { var on = a.getAttribute("href") === "#" + act; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    }, { rootMargin: "-45% 0px -50% 0px" });
    navLinks.forEach(function (a) { var t = document.getElementById(a.getAttribute("href").slice(1)); if (t) rio.observe(t); });
    new MutationObserver(function () { rl.forEach(function (a, i) { a.firstChild.textContent = navLinks[i].textContent; }); }).observe(root, { attributes: true, attributeFilter: ["data-lang"] });
  }

  /* ---------- promocja (domyślnie wyłączona; podgląd: ?promo=podglad) ---------- */
  var PR = (window.SIB_CFG && SIB_CFG.promo) || null, prev = /[?&]promo=(podglad|preview)\b/.test(location.search);
  function promo() {
    var box = document.querySelector("[data-ux-promo]"); if (!box || !PR || !(PR.enabled || prev)) return;
    var en = isEn(), tx = (en ? PR.en : PR.pl) || PR.pl || {};
    box.hidden = false; box.classList.toggle("ux-promo-preview", !PR.enabled);
    box.querySelector("[data-ux-promo-tag]").textContent = PR.enabled ? (en ? "Launch offer" : "Oferta startowa") : (en ? "Preview – not active" : "Podgląd – promocja nieaktywna");
    box.querySelector("[data-ux-promo-title]").textContent = tx.title || "";
    box.querySelector("[data-ux-promo-text]").textContent = tx.text || "";
  }
  promo(); new MutationObserver(promo).observe(root, { attributes: true, attributeFilter: ["data-lang"] });

  /* ---------- przyklejony CTA na telefonie ---------- */
  var bar = document.getElementById("ux-sticky"); if (!bar) return;
  var KEY = "sib:ux:sticky-off", off = false;
  try { off = sessionStorage.getItem(KEY) === "1"; } catch (e) {}
  if (off || !("IntersectionObserver" in window)) return;
  bar.hidden = false; root.classList.add("ux-has-sticky");
  var hero = document.getElementById("akademia") ? null : (document.querySelector(".ap-hero") || document.querySelector("main section"));
  var late = document.getElementById("akademia");
  var goals = Array.prototype.slice.call(document.querySelectorAll("#zapis, #lista, .sib-foot"));
  var pastHero = false, goalVisible = {};
  function blocked() {
    var sel = "#sib-guide:not([hidden]), #sib-term:not([hidden]), #sib-first:not([hidden]), #sib-tour:not([hidden]), .sib-top.sib-nav-open";
    return !!document.querySelector(sel) || document.documentElement.classList.contains("sib-noscroll");
  }
  function update() {
    var anyGoal = Object.keys(goalVisible).some(function (k) { return goalVisible[k]; });
    bar.classList.toggle("on", pastHero && !anyGoal && !blocked());
  }
  if (hero) new IntersectionObserver(function (es) { pastHero = !es[0].isIntersecting; update(); }, { rootMargin: "-40% 0px 0px 0px" }).observe(hero);
  /* strona główna: najpierw wartość, zapis dopiero od sekcji Edukacja w dół */
  if (late) { var lateUpd = function () { pastHero = late.getBoundingClientRect().top < innerHeight * 0.6; update(); }; addEventListener("scroll", lateUpd, { passive: true }); lateUpd(); }
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { goalVisible[e.target.id || e.target.className] = e.isIntersecting; }); update(); });
  goals.forEach(function (g) { io.observe(g); });
  new MutationObserver(update).observe(root, { attributes: true, subtree: true, attributeFilter: ["hidden", "class"] });
  bar.querySelector("[data-ux-close]").addEventListener("click", function () {
    bar.classList.remove("on"); bar.hidden = true; root.classList.remove("ux-has-sticky");
    try { sessionStorage.setItem(KEY, "1"); } catch (e) {}
  });
  bar.addEventListener("click", function (e) {
    var a = e.target.closest("a[href^='#']"); if (!a) return;
    var t = document.querySelector(a.getAttribute("href")); if (!t) return;
    e.preventDefault(); t.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(function () { var f = t.querySelector("input[type=email]"); if (f) f.focus({ preventScroll: true }); }, 600);
  });
})();
