/* Should I Buy Bitcoin? – odtwarzacz filmów w okienku na stronie + ustawienia prywatności.
 * Odtwarzacz YouTube (youtube-nocookie.com) wczytujemy dopiero po kliknięciu „Odtwórz” – wtedy Google może zapisać
 * swoje pliki cookie. Zgoda jest zapamiętywana tylko, gdy użytkownik zaznaczy „Zapamiętaj”. Wycofanie: stopka → Ustawienia prywatności.
 */
(function () {
  "use strict";
  if (window.__sibExtra) return; window.__sibExtra = 1;
  var PKEY = "sib:privacy";
  function P() { try { return JSON.parse(localStorage.getItem(PKEY)) || {}; } catch (e) { return {}; } }
  function setP(o) { try { localStorage.setItem(PKEY, JSON.stringify(Object.assign(P(), o))); } catch (e) {} }
  function lang() { try { var u = JSON.parse(localStorage.getItem("sib:wp:v1")) || {}; if (u.lang) return u.lang === "en" ? "en" : "pl"; } catch (e) {} return (document.documentElement.lang || "pl").slice(0, 2) === "en" ? "en" : "pl"; }
  function T(pl, en) { return lang() === "en" ? en : pl; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var me = document.currentScript, BASE = new URL("../", me ? me.src : location.href).href;

  /* ---------- okienko z filmem ---------- */
  var box = null, last = null, cur = null;
  function ensure() {
    if (box) return box;
    box = document.createElement("div");
    box.className = "sib-modal sib-vmodal"; box.hidden = true;
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "sib-vm-title");
    box.innerHTML = '<div class="sib-sheet sib-vsheet"><button type="button" class="sib-x" data-vm-close aria-label="Zamknij">×</button><div id="sib-vm-body"></div></div>';
    (document.getElementById("sib-app") || document.body).appendChild(box);
    box.addEventListener("click", function (e) { if (e.target === box || e.target.closest("[data-vm-close]")) close(); });
    return box;
  }
  var pl = null, pan = null, tick = null;   // odtwarzacz (czas filmu), panel notatek, odświeżanie czasu
  function frame() {
    var v = cur, ok = P().yt === true || v.once, wrap = v.short ? "sib-vframe sib-vframe-short" : "sib-vframe", N = window.SIBN;
    if (pl) { pl.stop(); pl = null; }
    document.getElementById("sib-vm-player").innerHTML = ok
      ? '<div class="' + wrap + '"><iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(v.id) + '?autoplay=1&rel=0&playsinline=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin) + (v.start ? "&start=" + v.start : "") + '" title="' + esc(v.title) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>'
      : '<div class="' + wrap + ' sib-vconsent">' + (P().thumbs !== false ? '<img alt="" referrerpolicy="no-referrer" src="https://i.ytimg.com/vi/' + encodeURIComponent(v.id) + '/hqdefault.jpg">' : "") + '<div class="sib-vconsent-in">' +
        "<p>" + T("Film odtworzy odtwarzacz YouTube (Google Ireland Ltd.). Po kliknięciu Google może zapisać pliki cookie i przetwarzać Twoje dane zgodnie ze swoją polityką prywatności.", "The video is played by the YouTube player (Google Ireland Ltd.). After you click, Google may set cookies and process your data under its privacy policy.") + "</p>" +
        '<label class="sib-cb"><input type="checkbox" data-vm-remember><span>' + T("Zapamiętaj i odtwarzaj filmy bez pytania", "Remember and play videos without asking") + "</span></label>" +
        '<div class="sib-row-btns"><button type="button" class="sib-btn" data-vm-play>▶ ' + T("Odtwórz film", "Play video") + '</button><a class="sib-btn sib-ghost" href="' + esc(v.url) + '" target="_blank" rel="noopener">' + T("Otwórz na YouTube ↗", "Open on YouTube ↗") + "</a></div>" +
        '<p class="sib-small"><a href="' + BASE + 'prawne/cookies.html">' + T("Polityka cookies", "Cookie policy") + "</a></p></div></div>";
    if (ok && N) { pl = N.player(document.querySelector("#sib-vm-player iframe"), v.start); N.seen(v); }
  }
  function saveBtn() { var b = box.querySelector("[data-vm-save]"), on = window.SIBN.isSaved(cur.id); b.setAttribute("aria-pressed", on); b.textContent = on ? T("✓ Film zapisany", "✓ Video saved") : T("Zapisz film", "Save video"); }
  function body() {
    var v = cur, N = window.SIBN, S = window.SIB, off = P().notes === false;
    var next = S && S.myVideos ? S.myVideos().filter(function (q) { return !q.short && q.id !== v.id; }).slice(0, 3) : [];
    document.getElementById("sib-vm-body").innerHTML =
      '<p class="sib-small sib-vm-author">' + esc(v.author) + '</p><h3 class="sib-h3" id="sib-vm-title">' + esc(v.title) + "</h3>" +
      '<div class="v-w' + (N ? "" : " v-w-1") + (off ? " v-w-off" : "") + '"><div class="v-w-p" id="sib-vm-player"></div>' +
      (N ? '<div class="v-w-b"><button type="button" class="sib-btn sib-ghost" data-vm-save></button><button type="button" class="sib-btn sib-ghost" data-vm-notes aria-expanded="' + !off + '" aria-controls="sib-vm-notes">' + (off ? T("Pokaż notatki", "Show notes") : T("Ukryj notatki", "Hide notes")) + '</button><a href="' + BASE + 'panel/notatki/">' + T("Wszystkie notatki", "All notes") + '</a></div><aside class="v-w-n" id="sib-vm-notes" aria-label="' + T("Notatki do filmu", "Video notes") + '"></aside>' : "") +
      '<div class="v-w-f"><p class="sib-small sib-vm-foot">' + T("Film i jego treść należą do autora. To materiał zewnętrzny – opinie w nim nie są naszą rekomendacją. ", "The video and its content belong to its author. It is external material – opinions in it are not our recommendation. ") +
      '<a href="' + esc(v.url) + '" target="_blank" rel="noopener">' + T("Jeśli film się nie wyświetla (autor mógł wyłączyć osadzanie), otwórz go na YouTube ↗", "If the video does not load (the author may have disabled embedding), open it on YouTube ↗") + "</a></p>" +
      (next.length ? '<h4 class="v-w-h">' + T("Kolejne filmy", "Next videos") + '</h4><div class="sib-vids">' + next.map(S.vidItem).join("") + "</div>" : "") + "</div></div>";
    frame();
    if (N) { saveBtn(); pan = N.panel(document.getElementById("sib-vm-notes"), { video: v, time: function () { return pl ? pl.time() : null; }, seek: function (s) { if (pl) pl.seek(s); else { cur.start = s; var b = box.querySelector("[data-vm-play]"); if (b) b.focus(); } } }); clearInterval(tick); tick = setInterval(function () { if (pan) pan.tick(); }, 1000); }
  }
  function open(el) {
    var id = el.getAttribute("data-yt"); if (!/^[\w-]{11}$/.test(id)) return;
    var again = box && !box.hidden; if (pan) pan.flush();
    cur = { id: id, title: el.getAttribute("data-yt-title") || "", author: el.getAttribute("data-yt-author") || "", url: el.getAttribute("data-yt-url") || ("https://www.youtube.com/watch?v=" + id), short: el.getAttribute("data-yt-short") === "1", start: Math.max(0, parseInt(el.getAttribute("data-yt-at"), 10) || 0), once: !!(again && cur && cur.once) };
    if (!again) last = document.activeElement; ensure(); body(); box.hidden = false; box.querySelector(".sib-vsheet").scrollTop = 0; document.documentElement.classList.add("sib-noscroll");
    var f = box.querySelector("[data-vm-play]") || box.querySelector("[data-vm-close]"); if (f) f.focus();
  }
  function close() {
    if (!box || box.hidden) return;
    if (pan) pan.flush(); pan = null; clearInterval(tick); if (pl) pl.stop(); pl = null;
    box.hidden = true; document.getElementById("sib-vm-body").innerHTML = ""; document.documentElement.classList.remove("sib-noscroll");
    try { document.dispatchEvent(new CustomEvent("sib:viewer-closed")); } catch (e) {}
    if (last && last.isConnected && last.focus) last.focus();
  }
  window.addEventListener("pagehide", function () { if (pan) pan.flush(); });
  function t0(e, q) { return e.target.closest && e.target.closest(q); }
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-yt]");
    if (t) { e.preventDefault(); open(t); return; }
    if (e.target.closest && e.target.closest("[data-vm-play]")) {
      var rem = box.querySelector("[data-vm-remember]"); if (rem && rem.checked) setP({ yt: true, ytAt: new Date().toISOString() });
      cur.once = true; frame(); var fr = box.querySelector("#sib-vm-player iframe"); if (fr) fr.focus(); return;
    }
    if (box && !box.hidden && t0(e, "[data-vm-save]")) { window.SIBN.toggleSaved(cur); saveBtn(); return; }
    if (box && !box.hidden && t0(e, "[data-vm-notes]")) {
      var w = box.querySelector(".v-w"), off = w.classList.toggle("v-w-off"), nb = box.querySelector("[data-vm-notes]"); setP({ notes: !off });
      nb.setAttribute("aria-expanded", !off); nb.textContent = off ? T("Pokaż notatki", "Show notes") : T("Ukryj notatki", "Hide notes"); return;
    }
    if (e.target.closest && e.target.closest("[data-privacy-open]")) { e.preventDefault(); privacy(); }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { close(); closePriv(); }
    if (e.key === "Tab" && box && !box.hidden) {           // fokus zostaje w okienku
      var f = Array.prototype.filter.call(box.querySelectorAll("button, a[href], input, textarea, select, iframe"), function (x) { return x.offsetParent && x.tabIndex >= 0; }); if (!f.length) return;
      var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });

  /* ---------- ustawienia prywatności (stopka i strona cookies) ---------- */
  var pv = null;
  function privHtml() {
    var p = P();
    return '<h3 class="sib-h3" id="sib-pv-title">' + T("Ustawienia prywatności", "Privacy settings") + "</h3>" +
      '<p class="sib-small">' + (window.SIB_FEEDBACK && SIB_FEEDBACK.statsAvailable ? T("Strona nie używa reklam ani zewnętrznej analityki. Poniżej są jedyne elementy, które łączą się z zewnętrznymi firmami.", "The site uses no ads and no third-party analytics. Below are the only elements that connect to outside companies.") : T("Strona nie używa reklam ani analityki. Poniżej są jedyne elementy, które łączą się z zewnętrznymi firmami.", "The site uses no ads and no analytics. Below are the only elements that connect to outside companies.")) + "</p>" +
      '<label class="sib-cb"><input type="checkbox" data-pv="thumbs"' + (p.thumbs !== false ? " checked" : "") + "><span><b>" + T("Miniatury filmów", "Video thumbnails") + "</b> – " + T("obrazki z serwera YouTube (i.ytimg.com). Przeglądarka wysyła do Google adres IP, bez plików cookie.", "images from YouTube's server (i.ytimg.com). Your browser sends its IP address to Google, without cookies.") + "</span></label>" +
      '<label class="sib-cb"><input type="checkbox" data-pv="yt"' + (p.yt === true ? " checked" : "") + "><span><b>" + T("Odtwarzaj filmy YouTube bez pytania", "Play YouTube videos without asking") + "</b> – " + T("odtwarzacz Google może zapisać pliki cookie. Wyłączone = pytamy przed każdym filmem.", "Google's player may set cookies. Off = we ask before each video.") + "</span></label>" +
      (window.SIB_FEEDBACK && SIB_FEEDBACK.statsAvailable ? '<label class="sib-cb"><input type="checkbox" data-pv="stats"' + (p.stats === true ? " checked" : "") + "><span><b>" + T("Anonimowe statystyki testów BETA", "Anonymous BETA test statistics") + "</b> – " + T("wysyłamy tylko nazwę zdarzenia (np. „otwarto sekcję Cykle”), dzień, typ urządzenia, język i źródło kampanii do prywatnego arkusza Google. Bez plików cookie, bez identyfikatora i bez adresu IP po naszej stronie. Domyślnie wyłączone.", "we only send the event name (e.g. “opened the Cycles section”), the day, device type, language and campaign source to a private Google Sheet. No cookies, no identifier and no IP address on our side. Off by default.") + "</span></label>" : "") +
      '<p class="sib-small">' + T("Zapisane dane strony (plan, portfel, wybór ekspertów) usuniesz w sekcji Portfel albo czyszcząc dane witryny w przeglądarce.", "Saved site data (plan, portfolio, chosen experts) can be removed in the Portfolio section or by clearing site data in your browser.") +
      ' <a href="' + BASE + 'prawne/cookies.html">' + T("Polityka cookies", "Cookie policy") + "</a> · " + '<a href="' + BASE + 'prawne/prywatnosc.html">' + T("Polityka prywatności", "Privacy policy") + "</a></p>" +
      '<div class="sib-row-btns"><button type="button" class="sib-btn" data-pv-save>' + T("Zapisz", "Save") + "</button></div>";
  }
  function privacy() {
    var inline = document.getElementById("sib-privacy-inline");
    if (inline) { inline.innerHTML = privHtml(); inline.scrollIntoView({ behavior: "smooth" }); return; }
    if (!pv) {
      pv = document.createElement("div"); pv.className = "sib-modal"; pv.hidden = true; pv.setAttribute("role", "dialog"); pv.setAttribute("aria-modal", "true"); pv.setAttribute("aria-labelledby", "sib-pv-title");
      pv.innerHTML = '<div class="sib-sheet"><button type="button" class="sib-x" data-pv-close aria-label="Zamknij">×</button><div id="sib-pv-body"></div></div>';
      (document.getElementById("sib-app") || document.body).appendChild(pv);
      pv.addEventListener("click", function (e) { if (e.target === pv || e.target.closest("[data-pv-close]")) closePriv(); });
    }
    document.getElementById("sib-pv-body").innerHTML = privHtml(); pv.hidden = false;
    var b = pv.querySelector("[data-pv-save]"); if (b) b.focus();
  }
  function closePriv() { if (pv) pv.hidden = true; }
  document.addEventListener("click", function (e) {
    if (!(e.target.closest && e.target.closest("[data-pv-save]"))) return;
    var scope = e.target.closest(".sib-sheet") || e.target.closest("#sib-privacy-inline");
    var o = {}; Array.prototype.forEach.call(scope.querySelectorAll("[data-pv]"), function (c) { o[c.getAttribute("data-pv")] = c.checked; });
    if (!o.yt) o.ytAt = null;
    setP(o); closePriv();
    var m = document.getElementById("sib-pv-msg"); if (m) m.textContent = T("Zapisano.", "Saved.");
    if (!document.getElementById("sib-privacy-inline")) setTimeout(function () { location.reload(); }, 150);
  });
  if (document.getElementById("sib-privacy-inline")) document.getElementById("sib-privacy-inline").innerHTML = privHtml();
})();
