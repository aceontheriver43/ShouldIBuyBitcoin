/* Should I Buy Bitcoin? – warstwa UX (12.2026): przyklejony CTA na telefonie, tłumaczenia nowych elementów,
   krótsza lista pojęć w Edukacji. Bez zależności, bez śledzenia, nic nie wysyła. */
(function () {
  "use strict";
  var root = document.getElementById("sib-app"); if (!root) return;
  var isEn = function () { return (root.getAttribute("data-lang") || document.documentElement.lang) === "en"; };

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

  /* ---------- przyklejony CTA na telefonie ---------- */
  var bar = document.getElementById("ux-sticky"); if (!bar) return;
  var KEY = "sib:ux:sticky-off", off = false;
  try { off = sessionStorage.getItem(KEY) === "1"; } catch (e) {}
  if (off || !("IntersectionObserver" in window)) return;
  bar.hidden = false; root.classList.add("ux-has-sticky");
  var hero = document.querySelector(".sib-hero, .ap-hero") || document.querySelector("main section");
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
