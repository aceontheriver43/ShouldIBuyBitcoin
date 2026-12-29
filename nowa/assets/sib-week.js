/* Should I Buy Bitcoin? – „Tydzień Twoich ekspertów”: raport liczony w przeglądarce z data/week.json i listy obserwowanych.
   Bez AI. Punkty to słowa autorów z oficjalnego RSS YouTube (rozdziały, zdanie opisu) i proste zliczenia.
   Nie oglądamy filmów i nie dopisujemy, co ktoś powiedział. Działa w każdym elemencie [data-week], tylko po zalogowaniu. */
(function () {
  "use strict";
  var root = document.getElementById("sib-app"), CFG = window.SIB_CFG || {}; if (!root) return;
  var D = null, req = null, failed = false, off = 0, DAY = 864e5;
  var en = function () { return root.getAttribute("data-lang") === "en"; }, T = function (pl, e) { return en() ? e : pl; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var href = function (u) { return /^https:\/\//.test(u || "") ? esc(u) : "#"; };
  var a = function (u, t, c) { return '<a href="' + href(u) + '" target="_blank" rel="noopener nofollow"' + (c ? ' class="' + c + '"' : "") + ">" + t + "</a>"; };
  var day = function (t) { return new Date(t).toLocaleDateString(en() ? "en-GB" : "pl-PL", { day: "numeric", month: "short" }); };
  var usd = function (n) { return "$" + Number(n).toLocaleString(en() ? "en-GB" : "pl-PL"); };
  var clock = function (s) { var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, z = function (n) { return (n < 10 ? "0" : "") + n; }; return h ? h + ":" + z(m) + ":" + z(x) : m + ":" + z(x); };
  /* odmiana: 1 film, 2 filmy, 5 filmów */
  var plural = function (n, one, few, many, e1, e2) { if (en()) return n + " " + (n === 1 ? e1 : e2); var d = n % 10, h = n % 100; return n + " " + (n === 1 ? one : d > 1 && d < 5 && (h < 12 || h > 14) ? few : many); };
  var TOP = { bottom: ["dołek", "the bottom"], top: ["szczyt i ATH", "the top and ATH"], bear: ["bessa", "bear market"], bull: ["hossa", "bull market"], fed: ["Fed i stopy procentowe", "the Fed and rates"], etf: ["ETF-y", "ETFs"], alts: ["altcoiny", "altcoins"], eth: ["Ethereum", "Ethereum"], stocks: ["giełda i akcje", "stocks"], gold: ["złoto", "gold"], quantum: ["komputery kwantowe", "quantum computing"], law: ["przepisy", "regulation"] };
  function logged() {
    if (!CFG.accounts) return true;
    try { return !!JSON.parse(sessionStorage.getItem("sib:auth") || localStorage.getItem("sib:auth")).user; } catch (e) { return false; }
  }
  function follow() {
    if (window.SIB && window.SIB.follow) return window.SIB.follow();
    var u = null; try { u = JSON.parse(localStorage.getItem("sib:wp:v1")).follow; } catch (e) { /* brak zapisu */ }
    return Array.isArray(u) ? u : D.experts.filter(function (e) { return e.r; }).map(function (e) { return e.k; });
  }
  function load() {
    return req || (req = fetch((CFG.root || "../") + "data/week.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw r.status; return r.json(); })
      .then(function (j) { D = j; failed = false; }).catch(function () { failed = true; req = null; }).then(paint));
  }
  /* dane jednego okna 7 dni dla obserwowanych; back = 0 (ostatnie) albo 1 (poprzednie) */
  function pickWeek(back) {
    var to = Date.now() - back * 7 * DAY, from = to - 7 * DAY, by = {}, list = [];
    D.experts.forEach(function (e) { by[e.k] = e; });
    follow().forEach(function (k) {
      if (!by[k]) return;
      var v = D.videos.filter(function (x) { var p = Date.parse(x.p); return x.k === k && p > from && p <= to; });
      list.push({ e: by[k], v: v.filter(function (x) { return !x.s; }), s: v.filter(function (x) { return x.s; }).length });
    });
    return { from: from, to: to, list: list };
  }
  function names(l) { var n = l.map(function (x) { return esc(x); }); return n.length > 4 ? n.slice(0, 4).join(", ") + T(" i ", " and ") + (n.length - 4) + T(" więcej", " more") : n.join(", "); }
  function bullets(W) {
    var out = [], act = W.list.filter(function (x) { return x.v.length; }), n = act.reduce(function (s, x) { return s + x.v.length; }, 0);
    if (!n) return out;
    out.push("<b>" + plural(n, "nowy film", "nowe filmy", "nowych filmów", "new video", "new videos") + "</b> " + T("od ", "from ") + act.length + T(" z ", " of ") + W.list.length + T(" ekspertów: ", " experts: ") + names(act.map(function (x) { return x.e.n; })) + ".");
    W.list.forEach(function (x) {
      var d = Date.parse(x.e.sd); if (!x.e.sl || !(d > W.from - DAY && d <= W.to)) return;
      out.push("<b>" + esc(x.e.n) + "</b>" + T(" – stanowisko z ", " – stance of ") + day(d) + ": " + esc(x.e.sl) + (x.e.sb && x.e.sb !== "—" ? T(". Dołek według autora: ", ". Bottom, per the author: ") + esc(x.e.sb) : "") + (x.e.ss ? " (" + a(x.e.ss, T("źródło", "source")) + ")" : "") + ".");
    });
    var tp = {}; act.forEach(function (x) { x.v.forEach(function (v) { (v.o || []).forEach(function (o) { tp[o] = tp[o] || []; if (tp[o].indexOf(x.e.n) < 0) tp[o].push(x.e.n); }); }); });
    var best = Object.keys(tp).filter(function (k) { return TOP[k] && tp[k].length > 1; }).sort(function (p, q) { return tp[q].length - tp[p].length; }).slice(0, 3);
    if (best.length) out.push(T("Wspólne tematy w tytułach i rozdziałach: ", "Shared topics in titles and chapters: ") + best.map(function (k) { return "<b>" + TOP[k][en() ? 1 : 0] + "</b> (" + names(tp[k]) + ")"; }).join(", ") + ".");
    var lv = []; act.forEach(function (x) { x.v.forEach(function (v) { (v.l || []).forEach(function (l) { if ((!D.px || (l >= D.px * 0.3 && l <= D.px * 4)) && !lv.some(function (z) { return z.l === l && z.n === x.e.n; })) lv.push({ l: l, n: x.e.n, u: v.u }); }); }); });
    if (lv.length) out.push(T("Kwoty w tytułach i rozdziałach: ", "Amounts in titles and chapters: ") + lv.slice(0, 5).map(function (z) { return a(z.u, "<b>" + usd(z.l) + "</b>") + " (" + esc(z.n) + ")"; }).join(", ") + ".");
    act.forEach(function (x) {
      var v = x.v.filter(function (z) { return (z.c || []).length; })[0]; if (!v) return;
      out.push("<b>" + esc(x.e.n) + "</b>" + T(" – najnowszy film z rozdziałami, ", " – latest video with chapters, ") + day(v.p) + ": " + v.c.slice(0, 5).map(function (c) { return a("https://www.youtube.com/watch?v=" + encodeURIComponent(v.id) + "&t=" + c[0] + "s", esc(c[1])); }).join(" · ") + (v.c.length > 5 ? " · …" : ""));
    });
    var quiet = W.list.filter(function (x) { return !x.v.length && x.e.st === "auto"; }); if (quiet.length) out.push(T("Bez nowych filmów: ", "No new videos: ") + names(quiet.map(function (x) { return x.e.n; })) + ".");
    return out;
  }
  var has = function (v) { return (v.c || []).length ? 2 : v.q ? 1 : 0; };
  function video(v) {
    var pts = (v.c || []).map(function (c) { return "<li>" + a("https://www.youtube.com/watch?v=" + encodeURIComponent(v.id) + "&t=" + c[0] + "s", "<time>" + clock(c[0]) + "</time>" + esc(c[1])) + "</li>"; });
    return '<li class="wk-v">' + a(v.u, esc(v.t), "wk-t") + "<small>" + day(v.p) + "</small>" +
      (pts.length ? '<ul class="wk-c">' + pts.slice(0, 5).join("") + "</ul>" + (pts.length > 5 ? "<details><summary>" + T("Pozostałe rozdziały: ", "More chapters: ") + (pts.length - 5) + '</summary><ul class="wk-c">' + pts.slice(5).join("") + "</ul></details>" : "")
        : v.q ? '<p class="wk-q">' + T("„", "“") + esc(v.q) + "”</p>" : "") + "</li>";
  }
  function expert(x) {
    var rich = x.v.slice().sort(function (p, q) { return has(q) - has(p) || (q.p > p.p ? 1 : -1); });
    return '<article class="wk-e"><h3>' + esc(x.e.n) + "<small>" + plural(x.v.length, "film", "filmy", "filmów", "video", "videos") + (x.s ? " · " + plural(x.s, "short", "shorty", "shortów", "short", "shorts") : "") + "</small></h3>" + (rich.some(has) ? "" : '<p class="wk-0">' + T("Autor nie dodał rozdziałów, a z opisów nie wynika treść, więc pokazujemy same tytuły.", "The author added no chapters and the descriptions do not say what is inside, so we only show the titles.") + "</p>") + "<ul>" + rich.slice(0, 3).map(video).join("") + "</ul>" +
      (rich.length > 3 ? "<details><summary>" + T("Pozostałe filmy: ", "More videos: ") + (rich.length - 3) + "</summary><ul>" + rich.slice(3).map(video).join("") + "</ul></details>" : "") + "</article>";
  }
  function html() {
    var head = function (sub, tools) { return '<header class="wk-h"><div><h2>' + T("Tydzień Twoich ekspertów", "Your experts’ week") + "</h2>" + (sub ? "<p>" + sub + "</p>" : "") + "</div>" + (tools || "") + "</header>"; };
    var K = (CFG.root || "../") + "konto/";
    if (!logged()) return head(T("Najważniejsze punkty z całego tygodnia, tylko od osób, które obserwujesz.", "The key points of the whole week, only from the people you follow.")) + '<p class="wk-n">' + T("Raport jest dla zalogowanych. Konto jest darmowe.", "The report is for logged-in users. The account is free.") + '</p><div class="sib-row-btns"><a class="sib-btn" href="' + K + '#rejestracja">' + T("Załóż darmowe konto", "Create a free account") + '</a><a class="sib-btn sib-ghost" href="' + K + '#logowanie">' + T("Zaloguj się", "Log in") + "</a></div>";
    if (!D) { if (!failed) load(); return head() + '<p class="wk-n">' + (failed ? T("Nie udało się wczytać raportu. Odśwież stronę za chwilę.", "The report could not be loaded. Refresh the page in a moment.") : T("Wczytuję raport…", "Loading the report…")) + "</p>"; }
    var W = pickWeek(off), b = bullets(W), act = W.list.filter(function (x) { return x.v.length; });
    act = act.filter(function (x) { return x.v.some(has); }).concat(act.filter(function (x) { return !x.v.some(has); }));
    var tools = '<div class="sib-seg" role="group" aria-label="' + T("Zakres raportu", "Report range") + '">' + [T("Ostatnie 7 dni", "Last 7 days"), T("Poprzednie 7 dni", "Previous 7 days")].map(function (t, i) { return '<button type="button" data-wk="' + i + '" aria-pressed="' + (off === i) + '" class="' + (off === i ? "on" : "") + '">' + t + "</button>"; }).join("") + "</div>";
    return head(day(W.from) + " – " + day(W.to), tools) +
      (!W.list.length ? '<p class="wk-n">' + T("Wybierz ekspertów do obserwowania, a raport ułoży się z ich filmów.", "Choose experts to follow and the report will be built from their videos.") + "</p>"
        : !b.length ? '<p class="wk-n">' + T("Twoi eksperci nie opublikowali w tym czasie żadnego dłuższego filmu.", "Your experts published no full-length videos in this period.") + "</p>"
        : '<div class="wk-sum"><h3>' + T("Najważniejsze", "Key points") + "</h3><ul>" + b.map(function (x) { return "<li>" + x + "</li>"; }).join("") + '</ul></div><div class="wk-g">' + act.map(expert).join("") + "</div>") +
      '<p class="wk-f">' + T("Punkty to rozdziały i opisy podane przez autorów na YouTube. Kliknięcie otwiera film w danej minucie. Nie oglądamy filmów i nie zgadujemy, co ktoś powiedział.", "The points are chapters and descriptions given by the authors on YouTube. A click opens the video at that minute. We do not watch the videos or guess what anyone said.") + "</p>";
  }
  function paint() {
    Array.prototype.forEach.call(root.querySelectorAll("[data-week]"), function (el) {
      var h = html(); if (el._h === h) return;
      var f = el.contains(document.activeElement) && document.activeElement.getAttribute("data-wk"); el._h = h; el.innerHTML = h;
      if (f != null && f !== false) { var b = el.querySelector('[data-wk="' + f + '"]'); if (b) b.focus({ preventScroll: true }); }
    });
  }
  root.addEventListener("click", function (e) { var b = e.target.closest("[data-wk]"); if (b) { off = +b.getAttribute("data-wk"); paint(); } });
  document.addEventListener("sib:follow", paint); document.addEventListener("sib:account", paint);
  window.addEventListener("storage", paint); window.addEventListener("pageshow", paint);
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ["data-lang"] });
  paint();
})();
