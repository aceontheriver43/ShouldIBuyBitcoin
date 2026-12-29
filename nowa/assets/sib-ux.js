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
    Array.prototype.forEach.call(document.querySelectorAll("[data-ux-en-label]"), function (el) {
      if (!el.hasAttribute("data-ux-pl-label")) el.setAttribute("data-ux-pl-label", el.getAttribute("aria-label") || "");
      el.setAttribute("aria-label", el.getAttribute(en ? "data-ux-en-label" : "data-ux-pl-label"));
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
})();
