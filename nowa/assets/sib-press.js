/* Should I Buy Bitcoin? – poranna prasówka: wejście na pulpicie i w Aktualnościach oraz strona wydania.
   Wydania składa raz dziennie scripts/build_press.mjs i zapisuje w data/press.json. */
(function () {
  "use strict";
  var CFG = window.SIB_CFG || {}, D = null, err = false, H = 36e5;
  var link = document.querySelector("[data-press-link]"), page = document.getElementById("v-press-page");
  if (!link && !page) return;
  var S = function () { return window.SIB; }, P = function (a, b) { return S().pick(a, b); };
  var CAT = { sec: ["Bezpieczeństwo", "Security"], mkt: ["Rynek", "Market"], inst: ["Instytucje", "Institutions"], reg: ["Regulacje", "Regulation"], macro: ["Gospodarka", "Economy"], tech: ["Technologia", "Technology"], edu: ["Edukacja", "Education"] };
  var loc = function () { return S().L() === "en" ? "en-GB" : "pl-PL"; };
  function fmt(t, o) { o.timeZone = "Europe/Warsaw"; return new Date(t).toLocaleString(loc(), o); }
  var day = function (t) { return fmt(t, { weekday: "long", day: "numeric", month: "long" }); }, hour = function (t) { return fmt(t, { hour: "2-digit", minute: "2-digit" }); };
  var today = function () { return new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Warsaw" }); };
  var safe = function (u) { return /^https?:\/\//.test(u || "") ? S().esc(u) : "#"; };
  var name = function (k) { var x = S().PH[k]; return x ? x[0][S().L() === "en" ? 1 : 0] : "—"; };
  var list = function (e) { return (e.news && e.news[S().L() === "en" ? "en" : "pl"]) || []; };
  function stories(n) { return P(n === 1 ? "1 wiadomość" : n + " wiadomości", n === 1 ? "1 story" : n + " stories"); }

  function renderLink() {
    if (!link) return;
    var e = D && D.editions && D.editions[0]; if (!e) { if (err) link.hidden = true; return; }
    var cur = e.id === today();
    link.innerHTML = '<a href="' + CFG.root + 'aktualnosci/prasowka/"><span class="v-pr-i" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 4v2M5.6 7.6 7 9M18.4 7.6 17 9M3 17h18M7 17a5 5 0 0 1 10 0M8 20.5h8"/></svg></span><span><b>' +
      (cur ? P("Czytaj poranną prasówkę", "Read the morning briefing") : P("Ostatnia prasówka", "Latest briefing")) + "</b><small>" + S().esc(day(e.at)) + " · " + stories(list(e).length) + P(" · 1–2 min", " · 1–2 min") + '</small></span><i aria-hidden="true">→</i></a>';
  }

  function lead(e) {
    var pr = e.prev || {}, c = e.price && e.price.chg24, big = [];
    if (pr.phase && e.phase && pr.phase !== e.phase) return P("Zmieniła się potwierdzona faza rynku: ", "The confirmed market phase has changed: ") + name(pr.phase) + " → " + name(e.phase) + ".";
    if (pr.o != null && e.o != null && Math.abs(e.o - pr.o) >= 3) big.push(P("atrakcyjność historyczna", "historical attractiveness"));
    if (pr.r != null && e.r != null && Math.abs(e.r - pr.r) >= 3) big.push(P("ryzyko rynkowe", "market risk"));
    var s = c == null ? P("Nie mamy zmiany ceny z ostatniej doby.", "We have no 24-hour price change.") : Math.abs(c) >= 5 ? P("Duży ruch ceny w ciągu doby.", "A big price move over 24 hours.") : Math.abs(c) >= 3 ? P("Wyraźny ruch ceny w ciągu doby.", "A clear price move over 24 hours.") : P("Spokojna doba na rynku.", "A calm 24 hours in the market.");
    return s + (big.length ? P(" Zmienił się też wynik: ", " A score also changed: ") + big.join(P(" i ", " and ")) + "." : pr.o != null || pr.r != null ? P(" Nasze wyniki prawie się nie zmieniły.", " Our scores barely changed.") : "");
  }
  function delta(a, b) { if (a == null || b == null) return ""; var d = a - b; return d ? (d > 0 ? "+" : "−") + Math.abs(d) : P("bez zmian", "unchanged"); }
  function row(l, v, n) { return "<li><span>" + l + "</span><b>" + v + "</b><small>" + n + "</small></li>"; }

  function edition(e) {
    var s = S(), pr = e.prev || {}, since = pr.at ? P(" od ", " since ") + fmt(pr.at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "", p = e.price;
    var chg = p && p.chg24 != null ? s.pct(p.chg24, 1) + P(" w ciągu doby", " in 24 hours") : P("brak zmiany dobowej", "no 24-hour change");
    var score = function (a, b) { var d = delta(a, b); return a == null ? P("za mało aktualnych danych", "not enough fresh data") : d ? d + (d.length < 5 ? P(" pkt", " pts") : "") + since : ""; };
    var mk = '<ul class="v-pr-m">' +
      row(P("Cena bitcoina", "Bitcoin price"), p ? s.money(p.usd) : "—", (p ? "$" + s.nf(p.usd, 0) + " · " : "") + chg) +
      row(P("Atrakcyjność historyczna", "Historical attractiveness"), e.o == null ? "—" : e.o + "/100", score(e.o, pr.o)) +
      row(P("Ryzyko rynkowe", "Market risk"), e.r == null ? "—" : e.r + "/100", score(e.r, pr.r)) +
      row(P("Nastroje (Fear & Greed)", "Sentiment (Fear & Greed)").replace("&", "&amp;"), e.fng == null ? "—" : e.fng + "/100", e.fng == null ? "" : s.esc(s.fgName(e.fng)) + (pr.fng != null ? P(", poprzednio ", ", previously ") + pr.fng : "")) +
      row(P("Faza rynku", "Market phase"), s.esc(name(e.phase)), e.confirmed ? P("potwierdzona", "confirmed") : P("odczyt z jednego dnia", "single-day reading")) + "</ul>";
    var N = list(e), late = e.news_at && Date.parse(e.at) - Date.parse(e.news_at) > 6 * H;
    var nw = (late ? '<p class="sib-warn">' + P("Wiadomości pobrano ostatnio ", "News last fetched ") + s.esc(fmt(e.news_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })) + "." + "</p>" : "") +
      (N.length ? '<ol class="v-pr-n">' + N.map(function (n) {
        var c = CAT[n.c];
        return '<li><small class="v-pr-c">' + (c ? P(c[0], c[1]) : "") + '</small><a href="' + safe(n.u) + '" target="_blank" rel="noopener nofollow" lang="' + (n.l === "pl" ? "pl" : "en") + '">' + s.esc(n.t) + "</a><small>" + s.esc(n.s) + " · " + s.esc(fmt(n.p, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })) + (n.l === "en" && s.L() !== "en" ? " · po angielsku" : "") + "</small></li>";
      }).join("") + "</ol>" : '<p class="sib-muted">' + P("W ostatniej dobie nie znaleźliśmy ważnych wiadomości w naszych źródłach.", "We found no important stories in our sources over the last 24 hours.") + "</p>");
    var al = (e.alerts || []).length ? '<div class="v-pr-al"><b>' + P("Alert bezpieczeństwa", "Security alert") + "</b>" + e.alerts.map(function (a) { return '<p><a href="' + safe(a.u) + '" target="_blank" rel="noopener">' + s.esc(a.t) + "</a> · " + s.esc(a.s) + "</p>"; }).join("") + "</div>" : "";
    var ev = (e.events || []).length ? '<ul class="v-pr-e">' + e.events.map(function (x) { return "<li><b>" + s.esc(x.at ? fmt(x.at, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : fmt(x.d + "T12:00:00Z", { weekday: "short", day: "numeric", month: "short" })) + '</b> <a href="' + safe(x.u) + '" target="_blank" rel="noopener">' + s.esc(P(x.pl, x.en)) + "</a></li>"; }).join("") + "</ul>"
      : "<p>" + P("W najbliższych 7 dniach nie ma ważnych publikacji Fed ani danych o inflacji i pracy w USA.", "No major Fed, inflation or US jobs releases in the next 7 days.") + "</p>";
    var f = s.follow(), nm = {}; s.experts().forEach(function (x) { nm[x.key] = x.name; });
    var vd = (e.videos || []).filter(function (v) { return f.indexOf(v.k) >= 0; }).slice(0, 3);
    var vh = vd.length ? '<ul class="v-pr-e">' + vd.map(function (v) { return "<li><b>" + s.esc(nm[v.k] || "") + '</b> <a href="' + safe(v.u) + '" target="_blank" rel="noopener">' + s.esc(v.t) + "</a></li>"; }).join("") + "</ul>" : "<p>" + P("Obserwowani eksperci nie dodali nowych filmów w ciągu doby.", "Experts you follow added no new videos in 24 hours.") + "</p>";
    return '<p class="v-pr-d">' + s.esc(day(e.at)) + P(", stan na ", ", as of ") + hour(e.at) + (e.id !== today() ? ' <span class="sib-tag">' + P("starsze wydanie", "older edition") + "</span>" : "") + '</p><p class="v-pr-lead">' + s.esc(lead(e)) + "</p>" + al +
      '<h2 class="sib-h2">' + P("Rynek", "Market") + "</h2>" + mk + '<h2 class="sib-h2">' + P("Wiadomości", "News") + "</h2>" + nw +
      '<div class="v-pr-2"><div><h2 class="sib-h2">' + P("W kalendarzu", "On the calendar") + "</h2>" + ev + '</div><div><h2 class="sib-h2">' + P("Nowe filmy", "New videos") + "</h2>" + vh + "</div></div>";
  }

  function renderPage() {
    if (!page) return; var s = S(), E = D && D.editions || [];
    page.classList.remove("v-skel", "v-skel-l");
    if (!E.length) { page.innerHTML = '<p class="sib-warn">' + P("Nie udało się wczytać prasówki. Odśwież stronę albo zajrzyj do ", "Could not load the briefing. Refresh the page or open ") + '<a href="' + CFG.root + 'aktualnosci/">' + P("Aktualności", "News") + "</a>.</p>"; return; }
    var id = location.hash.slice(1), e = E.filter(function (x) { return x.id === id; })[0] || E[0];
    page.innerHTML = '<article class="v-pr">' + edition(e) + '<p class="v-pr-end"><b>' + P("To wszystko na dziś.", "That is all for today.") + "</b> " + P("Więcej wiadomości znajdziesz w ", "More stories in ") + '<a href="' + CFG.root + 'aktualnosci/">' + P("Aktualnościach", "News") + "</a>.</p>" +
      (E.length > 1 ? '<nav class="v-pr-old" aria-label="' + P("Poprzednie wydania", "Previous editions") + '"><span>' + P("Wydania:", "Editions:") + "</span>" + E.map(function (x) { return '<a href="#' + s.esc(x.id) + '"' + (x === e ? ' aria-current="page"' : "") + ">" + s.esc(fmt(x.at, { day: "numeric", month: "short" })) + "</a>"; }).join("") + "</nav>" : "") +
      '<p class="v-note">' + P("Prasówkę składa automat z danych strony, bez AI i bez prognoz. Tytuły pochodzą od wydawców, wybieramy je według jawnych reguł: temat, źródło i liczba redakcji. Nowe wydanie pojawia się rano, zwykle między 5:00 a 9:00. Kwoty w innej walucie niż dolar liczymy po bieżącym kursie. To materiał edukacyjny, nie porada.", "The briefing is assembled automatically from the site's data, without AI or forecasts. Headlines come from the publishers and are picked by open rules: topic, source and number of outlets covering it. A new edition appears in the morning, usually between 5:00 and 9:00 Polish time. Amounts in currencies other than the dollar use the current rate. Educational material, not advice.") + "</p></article>";
  }
  function render() { if (!window.SIB || !S().S.st || (!D && !err)) return; renderLink(); renderPage(); }
  function net() { return fetch(CFG.root + "data/press.json?t=" + Math.floor(Date.now() / 6e5), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  var pre = window.SIB_PRE && window.SIB_PRE["press.json"];
  (pre ? pre.catch(net) : net()).then(function (j) { if (!j || !j.editions || !j.editions.length) throw new Error("press.json"); D = j; }).catch(function () { err = true; }).then(render);
  document.addEventListener("sib:render", render);
  window.addEventListener("hashchange", function () { renderPage(); if (page) window.scrollTo(0, 0); });
})();
