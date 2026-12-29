/* Should I Buy Bitcoin? – widoki wersji 2.0: pulpit, zegar cyklu i lista wskaźników.
   Rysuje tylko te bloki, które są na danej podstronie. Liczby i reguły bierze wyłącznie z silnika (SIB.E) i pliku home.json. */
(function () {
  "use strict";
  var CFG = window.SIB_CFG || {}, DAY = 864e5, HOME = null, homeErr = false, NEWS = null, newsErr = false, SEL = null, SELQ = null;
  var S = function () { return window.SIB; }, $ = function (q) { return document.querySelector(q); };
  var url = function (p) { return CFG.root + p; };
  var P = function (pl, en) { return S().pick(pl, en); };
  function set(q, html) { var el = $(q); if (!el) return null; el.innerHTML = html; el.classList.remove("v-skel", "v-skel-l"); return el; }
  function get(u) { var nm = u.split("/").pop(), pre = window.SIB_PRE && window.SIB_PRE[nm]; if (pre) { return pre.catch(function () { return net(u); }); } return net(u); }
  function net(u) { return fetch(u + "?t=" + Math.floor(Date.now() / 6e5), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  var days = function (iso) { return Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / DAY)); };
  var dayWord = function (n) { return P(n === 1 ? "dzień" : "dni", n === 1 ? "day" : "days"); };
  var name = function (k) { var s = S(); return s.PH[k] ? s.PH[k][0][s.L() === "en" ? 1 : 0] : "—"; };
  var month = function (iso) { return new Date(iso).toLocaleDateString(S().L() === "en" ? "en-GB" : "pl-PL", { month: "long", year: "numeric", timeZone: "UTC" }); };

  /* ================= stan rynku używany na kilku blokach ================= */
  function state() {
    var s = S(), e = s.evalAt(null), has = !!(e.m.price && e.m.drawdownPct);
    return { m: e.m, o: e.o, r: e.r, daily: has ? e.phase : null, st: s.E.phaseStatus(HOME && HOME.phase, has ? e.phase : null) };
  }

  /* ================= hero ================= */
  function renderPhase(x) {
    if (!$("#v-phase")) return;
    var s = S(), st = x.st, k = st.ph, kick = P("Aktualna szacowana faza rynku", "Current estimated market phase");
    $("#v-phase").setAttribute("data-now", k || "");
    if (!k) { set("#v-phase", '<p class="v-kick">' + kick + '</p><p class="v-phase-n">' + P("Brak danych", "No data") + '</p><p class="v-phase-s">' + P("Nie mamy aktualnej ceny, więc nie zgadujemy fazy.", "We have no current price, so we do not guess the phase.") + "</p>"); return; }
    var d = st.since ? days(st.since) : null, state =
      st.state === "confirmed" ? '<span class="v-chip ok"><i aria-hidden="true">✓</i>' + P("potwierdzona", "confirmed") + "</span>" :
      st.state === "changing" ? '<span class="v-chip ch"><i aria-hidden="true">◐</i>' + P("w trakcie możliwej zmiany", "possibly changing") + "</span>" :
      '<span class="v-chip"><i aria-hidden="true">?</i>' + P("odczyt z jednego dnia", "single-day reading") + "</span>";
    set("#v-phase", '<p class="v-kick">' + kick + '</p><p class="v-phase-n">' + s.esc(name(k)) + " " + state + "</p>" +
      (d != null ? '<p class="v-phase-s">' + P("Trwa ", "For ") + "<b>" + s.nf(d) + " " + dayWord(d) + "</b>, " + P("od ", "since ") + s.dfmt(st.since) + (st.prev ? P(". Poprzednia faza: ", ". Previous phase: ") + s.esc(name(st.prev).toLowerCase()) : "") + ".</p>"
        : '<p class="v-phase-s">' + P("Nie udało się wczytać historii faz, więc pokazujemy sam dzisiejszy odczyt.", "Phase history could not be loaded, so this is today's reading only.") + "</p>") +
      (st.state === "changing" ? '<p class="v-phase-s">' + P("Dzienny odczyt wskazuje: ", "The daily reading says: ") + "<b>" + s.esc(name(st.live)) + "</b> (" + P("dzień ", "day ") + Math.max(1, st.days) + P(" z ", " of ") + st.need + P(" potrzebnych do potwierdzenia).", " needed to confirm).") + "</p>" : ""));
  }
  function band(v, risk) { return v == null ? "na" : v >= 70 ? "hi" : v >= 40 ? "mid" : "lo"; }
  function scoreCard(z, risk) {
    var s = S(), v = z.score, dates = z.comps.filter(function (c) { return c.st === "ok"; }).map(function (c) { return c.date; }).sort();
    var nm = risk ? P("Ryzyko rynkowe", "Market risk") : P("Atrakcyjność historyczna", "Historical attractiveness"), wd = s.lvlWord(v, risk).toLowerCase();
    return '<div class="v-score ' + (risk ? "risk" : "opp") + '"><div class="v-score-t">' + s.term(risk ? "riskScore" : "opportunityScore", nm) + "</div>" +
      '<div class="v-score-v">' + (v == null ? '<b class="na">—</b>' : "<b>" + v + "</b><span>/100</span>") + '<em class="b-' + band(v) + '">' + s.esc(wd) + "</em></div>" +
      '<div class="v-bar" role="img" aria-label="' + s.esc(nm + ": " + (v == null ? P("brak wyniku", "no score") : v + "/100, " + wd)) + '"><span style="width:' + (v == null ? 0 : v) + '%"></span><i style="left:40%"></i><i style="left:70%"></i></div>' +
      '<div class="v-scale" aria-hidden="true"><span>0 ' + (risk ? P("niskie", "low") : P("niska", "low")) + "</span><span>100 " + (risk ? P("wysokie", "high") : P("wysoka", "high")) + "</span></div>" +
      '<p class="v-score-d">' + (v == null ? P("Za mało aktualnych danych, więc wynik wstrzymaliśmy.", "Not enough fresh data, so the score is withheld.") :
        risk ? P("Jak trudne jest dziś otoczenie: stopy, inflacja, trend ceny.", "How difficult conditions are today: rates, inflation, price trend.") : P("Jak nisko jest cena na tle dawnych cykli.", "How low the price is compared with past cycles.")) + "</p>" +
      (!risk && v != null && HOME && HOME.opp ? '<p class="adv v-meta v-dl">' + [["d7", P("7 dni", "7 days")], ["d30", P("30 dni", "30 days")], ["d90", P("90 dni", "90 days")]].filter(function (q) { return HOME.opp[q[0]] != null; }).map(function (q) { var d = v - HOME.opp[q[0]]; return q[1] + " <b>" + (d > 0 ? "+" : d < 0 ? "−" : "±") + Math.abs(d) + "</b>"; }).join(" · ") + "</p>" : "") +
      '<p class="v-meta' + (z.completeness > .99 ? " adv" : "") + '">' + P("Dane: ", "Data: ") + s.nf(z.completeness * 100) + "% " + P("kompletne", "complete") + (dates.length ? " · " + (s.L() === "en" ? "latest " : "najnowszy odczyt ") + s.dfmt(dates[dates.length - 1]) : "") + "</p></div>";
  }
  function renderScores(x) {
    if (!$("#v-scores")) return;
    set("#v-scores", scoreCard(x.o) + scoreCard(x.r, true) + '<p class="v-meta v-scores-f">' + P("To nie jest prawdopodobieństwo zysku ani wskazówka, co zrobić. ", "These are not a probability of profit or a cue to act. ") + '<a href="' + url("metodologia/") + '">' + P("Jak liczymy? Metodologia ", "How we calculate: methodology ") + S().E.METHODOLOGY + "</a></p>");
  }
  function renderNumbers(x) {
    if (!$("#v-numbers")) return;
    var s = S(), pm = s.mkt().price, m = x.m, ath = s.athObj(), fg = m.fearGreed, ch = pm && pm.chg24;
    var cell = function (k, v, sub) { return "<div><dt>" + k + "</dt><dd>" + v + "</dd><span>" + sub + "</span></div>"; };
    if (!pm) { set("#v-numbers", '<p class="sib-warn">' + P("Brak aktualnej ceny. Spróbuj odświeżyć stronę za chwilę.", "No current price. Try refreshing in a moment.") + "</p>"); return; }
    set("#v-numbers", "<dl>" +
      cell(P("Cena bitcoina", "Bitcoin price"), '<b data-price>' + s.money(pm.usd) + "</b>", (s.U.cur !== "USD" ? s.money(pm.usd, "USD") + " · " : "") + "alternative.me") +
      cell(P("Zmiana 24 h", "24h change"), ch == null ? "—" : '<b class="' + (ch >= 0 ? "up" : "dn") + '"><i aria-hidden="true">' + (ch >= 0 ? "▲" : "▼") + "</i> " + s.pct(ch, 1) + "</b>", P("w dolarach", "in US dollars")) +
      cell(s.term("drawdown", P("Od szczytu", "From the top")), m.drawdownPct ? "<b>−" + s.nf(m.drawdownPct.value, 0) + "%</b>" : "—", ath ? P("szczyt ", "top ") + s.money(ath.value, "USD") + ", " + s.dfmt(ath.date) : "") +
      cell(s.term("fearGreed", P("Nastroje", "Sentiment")), fg ? "<b>" + fg.value + "<small>/100</small></b>" : "—", fg ? '<span class="v-fgx" aria-hidden="true"><i style="width:' + Math.max(0, Math.min(100, fg.value)) + '%"></i></span><span class="v-fgl" aria-hidden="true"><span>0 ' + P("strach", "fear") + "</span><span>" + P("chciwość", "greed") + " 100</span></span>" + s.esc(s.fgName(fg.value)) + " · Fear &amp; Greed" : P("brak odczytu", "no reading")) +
      cell(P("Aktualizacja ceny", "Price updated"), "<b>" + s.ago(pm.at) + "</b>", (s.priceStale() ? '<span class="v-stale">' + P("dane mogą być opóźnione", "data may be delayed") + "</span>" : P("odświeżamy co ok. godzinę", "refreshed about hourly"))) + "</dl>");
  }
  function summary(x) {
    var s = S(), m = x.m, dd = m.drawdownPct, ath = s.athObj(), O = x.o.score, R = x.r.score, out = [];
    if (dd && ath) out.push(P("Bitcoin kosztuje o " + s.nf(dd.value, 0) + "% mniej niż na szczycie z " + s.dfmt(ath.date) + ".", "Bitcoin costs " + s.nf(dd.value, 0) + "% less than at its top on " + s.dfmt(ath.date) + "."));
    if (O == null || R == null) out.push(P("Mamy za mało aktualnych danych, żeby uczciwie ocenić cały rynek.", "We do not have enough fresh data for a fair overall reading."));
    else if (O >= 70) out.push(R >= 70 ? P("Na tle dawnych cykli jest nisko, ale otoczenie jest trudne, więc dalsze spadki są możliwe.", "Compared with past cycles the price is low, but conditions are difficult, so further falls are possible.") : P("Na tle dawnych cykli jest nisko, a otoczenie nie jest dziś szczególnie trudne.", "Compared with past cycles the price is low, and conditions are not especially difficult today."));
    else if (O >= 40) out.push(P("Na tle dawnych cykli nie jest ani wyraźnie nisko, ani wyraźnie wysoko.", "Compared with past cycles the price is neither clearly low nor clearly high.") + (R >= 70 ? P(" Otoczenie jest trudne.", " Conditions are difficult.") : ""));
    else out.push(P("Na tle dawnych cykli jest raczej wysoko.", "Compared with past cycles the price is rather high.") + (R >= 70 ? P(" Otoczenie też jest trudne.", " Conditions are difficult too.") : ""));
    if (dd && dd.value >= 40 && dd.value < 78) out.push(P("Poprzednie bessy kończyły się głębiej, spadkiem o 78–94%.", "Past bear markets ended deeper, after falls of 78–94%."));
    return out.join(" ");
  }
  function top3(z) { return z.comps.filter(function (c) { return c.st === "ok"; }).sort(function (a, b) { return b.pts * b.w - a.pts * a.w; }); }
  var WHY = {
    drawdown: function (v) { return P("Cena jest " + S().nf(v, 0) + "% pod szczytem", "Price is " + S().nf(v, 0) + "% below the top"); },
    daysSinceAth: function (v) { return P("Od szczytu minęło " + S().nf(v) + " dni (dawniej 363–410 do dołka)", S().nf(v) + " days since the top (363–410 to the low in the past)"); },
    fearGreed: function (v) { return "Fear & Greed " + S().nf(v) + ": " + S().fgName(v); },
    puell: function (v) { return P("Przychody górników (Puell, szacunek): ", "Miner revenue (Puell, estimate): ") + S().nf(v, 2) + P(" średniej z roku", " of the yearly average"); },
    vs200w: function (v) { return P("Cena wobec średniej z 200 tygodni: ", "Price vs the 200-week average: ") + S().pct(v, 0); },
    fedTrend: function (v) { return v > 0 ? P("Fed podnosi stopy", "The Fed is raising rates") : v < 0 ? P("Fed obniża stopy", "The Fed is cutting rates") : P("Fed nie zmienia stóp", "The Fed is holding rates"); },
    cpi: function (v) { return P("Inflacja w USA: ", "US inflation: ") + S().nf(v, 1) + P("% (cel Fed: 2%)", "% (Fed target: 2%)"); },
    vs200d: function (v) { return P("Cena wobec średniej z 200 dni: ", "Price vs the 200-day average: ") + S().pct(v, 0); },
    strategyUnderwater: function (v) { return v > 0 ? P("Strategy, największa firma z bitcoinem, jest " + S().nf(v, 0) + "% pod kosztem zakupu", "Strategy, the largest corporate holder, is " + S().nf(v, 0) + "% below its cost") : P("Strategy, największa firma z bitcoinem, jest " + S().nf(-v, 0) + "% nad kosztem zakupu", "Strategy, the largest corporate holder, is " + S().nf(-v, 0) + "% above its cost"); }
  };
  function whyList(z) {
    var s = S(), miss = z.comps.filter(function (c) { return c.st !== "ok"; }), tot = z.comps.reduce(function (a, c) { return a + (c.st === "ok" ? c.w : 0); }, 0);
    return '<ul class="v-why-l">' + top3(z).map(function (c) {
      return "<li><span>" + s.esc(WHY[c.id] ? WHY[c.id](c.raw) : s.CNAME[c.id][0]) + '</span><span class="v-bar sm" aria-hidden="true"><span style="width:' + c.pts + '%"></span></span><b>' + s.nf(c.pts) + "<small> " + P("pkt", "pts") + '</small></b><small class="adv">' + P("waga ", "weight ") + s.nf(c.w / tot * 100) + "% · " + s.dfmt(c.date) + "</small></li>";
    }).join("") + miss.map(function (c) { return '<li class="off"><span>' + s.esc(s.CNAME[c.id][s.L() === "en" ? 1 : 0]) + "</span><small>" + (c.st === "stale" ? P("odczyt nieaktualny, pominięty", "stale reading, skipped") : P("brak danych, pominięty", "no data, skipped")) + "</small></li>"; }).join("") + "</ul>";
  }
  /* widok zaawansowany: wszystkie składniki obu wyników w jednej tabeli (pulpit i strona „Wskaźniki”) */
  function renderComp(x) {
    if (!$("#v-comp")) return;
    var s = S(), ix = s.L() === "en" ? 1 : 0, D = defs(), num = function (v) { return s.nf(v, v % 1 ? 1 : 0).replace("-", "−"); };
    var part = function (z, list, nm) {
      var tot = z.comps.reduce(function (a, c) { return a + (c.st === "ok" ? c.w : 0); }, 0);
      return '<tbody><tr class="g"><th scope="rowgroup" colspan="3">' + nm + '</th><td class="n"><b>' + (z.score == null ? "—" : z.score) + '</b></td><td colspan="2"></td></tr>' + z.comps.slice().sort(function (a, b) { return (b.st === "ok" ? b.pts * b.w : -1) - (a.st === "ok" ? a.pts * a.w : -1); }).map(function (c) {
        var q = list.filter(function (o) { return o.id === c.id; })[0], d = q && D.filter(function (o) { return o.k === q.m; })[0], ok = c.st === "ok", nmc = s.CNAME[c.id][ix];
        return '<tr><th scope="row">' + (d ? s.term(d.term, nmc) : s.esc(nmc)) + '</th><td class="n v-cv">' + (ok ? (d ? s.esc(d.f(c.raw)) : num(c.raw)) : "—") + '</td><td class="v-cp">' + (ok ? '<span class="v-bar sm" aria-hidden="true"><span style="width:' + c.pts + '%"></span></span><b>' + s.nf(c.pts, 0) + "</b>" : c.st === "stale" ? P("nieaktualne", "stale") : P("brak danych", "no data")) + '</td><td class="n">' + (ok ? s.nf(c.pts * c.w / tot, 1) + '<small> ' + P("z ", "of ") + s.nf(c.w / tot * 100, 1) + "</small>" : "—") + '</td><td class="n v-cs">' + (q ? num(q.a0) + " → " + num(q.a100) : "") + '</td><td class="v-cd">' + (c.date ? s.dfmt(c.date) : "—") + "</td></tr>";
      }).join("") + "</tbody>";
    };
    set("#v-comp", '<h2 class="sib-h2">' + P("Z czego składają się wyniki", "What the scores are made of") + '</h2><div class="sib-scroll"><table class="sib-table v-comp-t"><thead><tr><th>' + P("Składnik", "Component") + '</th><th class="n">' + P("Odczyt", "Reading") + "</th><th>" + P("Punkty 0–100", "Points 0–100") + '</th><th class="n">' + P("Wkład w wynik", "Share of score") + '</th><th class="n v-cs">' + P("Skala 0 → 100 pkt", "Scale 0 → 100 pts") + '</th><th class="v-cd">' + P("Data", "Date") + "</th></tr></thead>" +
      part(x.o, s.OPP, P("Atrakcyjność historyczna", "Historical attractiveness")) + part(x.r, s.RISK, P("Ryzyko rynkowe", "Market risk")) + '</table></div><p class="v-meta">' + P("Wkład to punkty razy waga. Suma wkładów daje wynik. ", "The share is points times weight. The shares add up to the score. ") + '<a href="' + url("metodologia/") + '">' + P("Wzory i progi", "Formulas and thresholds") + "</a></p>");
  }
  function renderSummary(x) {
    if (!$("#v-summary")) return;
    set("#v-summary", '<p class="v-sum">' + S().esc(summary(x)) + "</p>");
    set("#v-why", '<div class="sib-grid2"><div><h3 class="sib-h3">' + P("Skąd atrakcyjność ", "Why attractiveness is ") + (x.o.score == null ? "—" : x.o.score) + "</h3>" + whyList(x.o) + '</div><div><h3 class="sib-h3">' + P("Skąd ryzyko ", "Why risk is ") + (x.r.score == null ? "—" : x.r.score) + "</h3>" + whyList(x.r) + "</div></div>" +
      "<p><b>" + P("Dlaczego oba wyniki mogą być wysokie naraz? ", "Why can both scores be high at once? ") + "</b>" + P("Mierzą różne rzeczy. Bitcoin bywał najtańszy właśnie wtedy, gdy otoczenie było najtrudniejsze, a cena potrafiła jeszcze długo spadać. Dlatego nie łączymy ich w jedną ocenę.", "They measure different things. Bitcoin tended to be cheapest exactly when conditions were hardest, and the price could keep falling for a long time. That is why we do not merge them into one verdict.") + "</p>" +
      '<p class="v-meta"><a href="' + url("analizy/") + '">' + P("Historia wyniku i pełne składniki", "Score history and full components") + '</a> · <a href="' + url("metodologia/") + '">' + P("Metodologia", "Methodology") + "</a></p>");
  }

  /* ---------- „Powiadom mnie”: uczciwie, tylko to, co działa bez serwera ---------- */
  var WK = "sib:phase-watch";
  function watchGet() { try { return JSON.parse(localStorage.getItem(WK)); } catch (e) { return null; } }
  function watchSet(v) { try { if (v) localStorage.setItem(WK, JSON.stringify(v)); else localStorage.removeItem(WK); return true; } catch (e) { return false; } }
  function renderWatch(x) {
    var el = $("#v-watch-txt"), b = $("[data-watch]"); if (!el || !b) return;
    var s = S(), w = watchGet(), k = x.st.since ? x.st.ph : null, box = $("#v-phase");
    if (w && k && w.ph !== k && box) {
      box.insertAdjacentHTML("beforeend", '<p class="v-changed" role="status">' + P("Faza zmieniła się od czasu, gdy ją zapamiętaliśmy: ", "The phase has changed since we remembered it: ") + s.esc(name(w.ph)) + " → <b>" + s.esc(name(k)) + '</b>. <button type="button" class="sib-link" data-watch-ok>' + P("Rozumiem", "Got it") + "</button></p>");
    }
    b.classList.toggle("on", !!w);
    el.innerHTML = "<p>" + (w ? P("Pamiętamy fazę „" + name(w.ph) + "” z " + s.dfmt(w.d) + ". Gdy wejdziesz tu po potwierdzonej zmianie, pokażemy ją na samej górze.", "We remember the phase “" + name(w.ph) + "” from " + s.dfmt(w.d) + ". When you return after a confirmed change, we will show it at the very top.")
      : P("Zapamiętamy dzisiejszą fazę w tej przeglądarce i pokażemy zmianę przy Twojej następnej wizycie. Powiadomienia e-mail i na telefon są w przygotowaniu, więc sami jeszcze się nie odezwiemy.", "We will remember today's phase in this browser and show a change on your next visit. E-mail and phone notifications are in preparation, so we cannot contact you yet.")) + "</p>" +
      (k ? '<button type="button" class="sib-btn sib-btn-sm' + (w ? " sib-ghost" : "") + '" data-watch-set="' + (w ? "off" : "on") + '">' + (w ? P("Przestań śledzić", "Stop tracking") : P("Zapamiętaj fazę", "Remember the phase")) + "</button>" : "");
  }

  /* ================= zegar cyklu ================= */
  /* Podział kalendarza to przybliżenie z poprzednich cykli: szczyty 371–548, dołki 777–924 dni po halvingu */
  var SEG = [["bull", 0, .30], ["dist", .30, .42], ["bear", .42, .62], ["accum", .62, 1]];
  var PEAKS = [[371, 1319, "2013"], [526, 1402, "2017"], [548, 1440, "2021"], [534, null, "2025"]], LOWS = [[777, 1319, "2015"], [889, 1402, "2018"], [924, 1440, "2022"]];
  /* [co to znaczy, jak zachowują się inwestorzy, przykłady, wskaźniki, ograniczenie, typowy błąd] × PL/EN */
  var TXT = {
    bull: [["Cena jest blisko szczytu albo ustanawia nowe. Zwykle trwa kilkanaście miesięcy, z gwałtownymi korektami po drodze.", "The price is near its top or setting new ones. It usually lasts over a year, with sharp corrections along the way."],
      ["Rośnie zainteresowanie mediów i nowych osób. Coraz łatwiej uwierzyć, że cena będzie tylko rosła.", "Media and newcomers get interested. It becomes easy to believe the price will only rise."],
      ["2016–2017, koniec 2020 do 2021, 2024 do jesieni 2025.", "2016–2017, late 2020 to 2021, 2024 to autumn 2025."],
      ["Spadek od szczytu mniejszy niż 20%, cena nad średnią z 200 dni, Fear & Greed zwykle powyżej 50.", "Less than 20% below the top, price above the 200-day average, Fear & Greed usually above 50."],
      ["Reguła patrzy na odległość od szczytu, więc nie odróżnia początku hossy od jej końca.", "The rule looks at distance from the top, so it cannot tell the start of a bull run from its end."],
      ["Uznanie, że „tym razem korekty nie będzie”.", "Assuming that “this time there will be no correction”."]],
    dist: [["Cena jest przy szczycie, a rynek wygląda na przegrzany. Część dotychczasowych posiadaczy sprzedaje nowym.", "The price is at the top and the market looks overheated. Some long-time holders sell to newcomers."],
      ["Dominuje chciwość i pośpiech. Pojawiają się obietnice szybkiego zysku.", "Greed and haste dominate. Promises of quick profit appear."],
      ["Grudzień 2017, wiosna i jesień 2021.", "December 2017, spring and autumn 2021."],
      ["Co najmniej 3 z 5 warunków przegrzania naraz: cena przy szczycie, F&G ≥ 85, Puell ≥ 3,5, cena ≥ 3,5 × średnia 200 tygodni, okno 365–550 dni po halvingu.", "At least 3 of 5 overheating conditions at once: price near the top, F&G ≥ 85, Puell ≥ 3.5, price ≥ 3.5 × the 200-week average, 365–550 days after the halving."],
      ["Szczyty z cyklu na cykl są łagodniejsze. W 2025 roku dawne progi przegrzania nie zostały osiągnięte, więc reguła mogła nie zadziałać.", "Tops get milder each cycle. In 2025 the old overheating thresholds were not reached, so the rule could miss a top."],
      ["Traktowanie braku tego sygnału jako dowodu, że szczytu nie ma.", "Treating the absence of this signal as proof that there is no top."]],
    bear: [["Cena jest co najmniej 40% pod szczytem, a od szczytu minął mniej niż rok albo nastroje już się poprawiły.", "The price is at least 40% below the top, and either less than a year has passed or sentiment has already improved."],
      ["Zniechęcenie, sprzedaż ze stratą, gwałtowne, ale krótkie odbicia.", "Discouragement, selling at a loss, violent but short rebounds."],
      ["2014, 2018, 2022.", "2014, 2018, 2022."],
      ["Cena pod średnią z 200 dni, Fear & Greed często poniżej 30.", "Price below the 200-day average, Fear & Greed often below 30."],
      ["Ta sama nazwa obejmuje spadek i pierwszą część odbicia po dołku.", "The same name covers the fall and the first part of the recovery after the low."],
      ["Uznanie każdego odbicia za koniec bessy.", "Taking every rebound for the end of the bear market."]],
    accum: [["Późna część bessy: cena jest co najmniej 40% pod szczytem od ponad roku, a na rynku panuje skrajny strach lub górnicy zarabiają bardzo mało.", "The late part of a bear market: at least 40% below the top for over a year, with extreme fear or very low miner revenue."],
      ["Zainteresowanie wygasa. Mało kto mówi o bitcoinie, a cena potrafi miesiącami stać w miejscu.", "Interest fades. Few people talk about bitcoin and the price can go sideways for months."],
      ["Przełom 2014 i 2015, koniec 2018, koniec 2022.", "Turn of 2014 and 2015, late 2018, late 2022."],
      ["Fear & Greed ≤ 25 lub Puell Multiple ≤ 0,6 i ponad 365 dni od szczytu.", "Fear & Greed ≤ 25 or Puell Multiple ≤ 0.6, and over 365 days since the top."],
      ["Nazwa opisuje warunki podobne do dawnych dołków, a nie sam dołek. W 2018 i 2022 roku podobne odczyty pojawiały się także przed dalszym spadkiem.", "The name describes conditions similar to past lows, not the low itself. In 2018 and 2022 similar readings also came before further falls."],
      ["Czytanie słowa „akumulacja” jako zachęty do kupna. To nazwa z reguł, nie rada.", "Reading “accumulation” as encouragement to buy. It is a rule-based label, not advice."]],
    mixed: [["Cena jest 20–40% pod szczytem. Taki spadek zdarza się i jako korekta w hossie, i jako początek bessy.", "The price is 20–40% below the top. Such a drop happens both as a correction in a bull run and as the start of a bear market."],
      ["Uczestnicy rynku są podzieleni, a opinie szybko się zmieniają.", "Market participants are divided and opinions change quickly."],
      ["Lato 2021, początek 2022, przełom 2025 i 2026.", "Summer 2021, early 2022, the turn of 2025 and 2026."],
      ["Spadek od szczytu między 20% a 40%. Inne wskaźniki często się nie zgadzają.", "A drop from the top between 20% and 40%. Other indicators often disagree."],
      ["To uczciwe „nie wiadomo”: nie ma swojego miejsca na zegarze, bo kalendarz jej nie przewiduje.", "This is an honest “we do not know”: it has no place on the clock because the calendar does not include it."],
      ["Szukanie na siłę odpowiedzi, której dane nie dają.", "Forcing an answer the data does not give."]]
  };
  function phaseInfo(k) {
    var s = S(), ix = s.L() === "en" ? 1 : 0, T = TXT[k], runs = (HOME && HOME.phase.runs) || [], row = function (h, i) { return "<dt>" + h + "</dt><dd>" + s.esc(T[i][ix]) + "</dd>"; };
    var own = runs.map(function (r, i) { return { d: r.d, end: runs[i + 1] && runs[i + 1].d, ph: r.ph }; }).filter(function (r) { return r.ph === k; });
    return '<h3 class="sib-h3 v-res">' + s.esc(name(k)) + '</h3><p class="v-pi-lead">' + s.esc(T[0][ix]) + "</p>" +
      '<dl class="v-pi">' + row(P("Jak zachowują się inwestorzy", "How investors behave"), 1) + row(P("Kiedy tak było", "When it happened"), 2) + "</dl>" +
      '<details class="v-det adv"><summary>' + P("Wskaźniki, ograniczenia i typowy błąd", "Indicators, limits and a common mistake") + '</summary><dl class="v-pi">' + row(P("Charakterystyczne odczyty", "Typical readings"), 3) + row(P("Ograniczenie", "Limitation"), 4) + row(P("Typowy błąd", "Common mistake"), 5) +
      (own.length ? "<dt>" + P("Potwierdzone okresy od 2018 r.", "Confirmed periods since 2018") + "</dt><dd>" + own.slice(-4).map(function (r) { return s.dfmt(r.d) + " – " + (r.end ? s.dfmt(r.end) : P("dziś", "today")); }).join("<br>") + "</dd>" : "") + "</dl></details>" +
      '<p class="v-meta"><button type="button" class="sib-term" data-term="cycle4">' + P("Cykl 4-letni w Akademii", "The 4-year cycle in the Academy") + "</button></p>";
  }
  /* co musiałoby się stać, żeby faza z danych się zmieniła (wprost z reguł silnika) */
  function changeRules(x) {
    var s = S(), m = x.m, dd = m.drawdownPct && m.drawdownPct.value, dsa = m.daysSinceAth && m.daysSinceAth.value, p = m.price && m.price.value, ath = p && dd != null ? p / (1 - dd / 100) : null, w = [];
    var fg = m.fearGreed && m.fearGreed.value, pu = m.puell && m.puell.value, usd = function (v) { return s.money(v, "USD"); }, B = function (k) { return "<b>" + s.esc(name(k)) + "</b>"; };
    var now = P(" Teraz: F&amp;G ", " Now: F&amp;G ") + (fg == null ? "—" : s.nf(fg)) + ", Puell " + (pu == null ? "—" : s.nf(pu, 2)) + ".";
    if (dd == null) return [P("Brak aktualnej ceny lub szczytu, więc nie da się ocenić fazy.", "No current price or top, so the phase cannot be assessed.")];
    if (dd >= 40) {
      if (x.daily === "accum") w.push(P("Fear &amp; Greed powyżej 25 i jednocześnie Puell powyżej 0,6: ", "Fear &amp; Greed above 25 and Puell above 0.6 at the same time: ") + B("bear") + "." + now);
      else if (dsa != null && dsa < 365) w.push(P("Najwcześniej ", "At the earliest on ") + s.dfmt(new Date(Date.now() + (365 - dsa) * DAY).toISOString().slice(0, 10)) + P(" (rok od szczytu), przy skrajnym strachu lub niskim Puell: ", " (a year after the top), with extreme fear or a low Puell: ") + B("accum") + ".");
      else w.push(P("Fear &amp; Greed do 25 albo Puell do 0,6: ", "Fear &amp; Greed at 25 or less, or Puell at 0.6 or less: ") + B("accum") + "." + now);
      w.push(P("Cena powyżej ", "Price above ") + usd(ath * .6) + P(" (spadek od szczytu mniejszy niż 40%): ", " (less than 40% below the top): ") + B("mixed") + ".");
    } else if (dd >= 20) { w.push(P("Cena powyżej ", "Price above ") + usd(ath * .8) + ": " + B("bull") + "."); w.push(P("Cena poniżej ", "Price below ") + usd(ath * .6) + ": " + B("bear") + "."); }
    else { w.push(P("Cena poniżej ", "Price below ") + usd(ath * .8) + P(" (spadek co najmniej 20%): ", " (a drop of at least 20%): ") + B("mixed") + "."); w.push(P("Cena najwyżej 10% pod szczytem i co najmniej 3 z 5 warunków przegrzania: ", "Price within 10% of the top and at least 3 of 5 overheating conditions: ") + B("dist") + "."); }
    return w;
  }
  function renderClock(x) {
    var el = $("#v-clock"); if (!el) return;
    var s = S(), full = el.hasAttribute("data-full"), hv = s.halvingInfo(), len = hv.since + hv.days, f = Math.min(.999, hv.since / len), st = x.st, k = st.ph;
    var C = 130, R = 92, pt = function (fr, r) { var a = fr * 2 * Math.PI - Math.PI / 2; return [C + r * Math.cos(a), C + r * Math.sin(a)]; }, n2 = function (v) { return v.toFixed(2); };
    var arc = function (a, b, r) { var p0 = pt(a, r), p1 = pt(b, r); return "M" + n2(p0[0]) + " " + n2(p0[1]) + "A" + r + " " + r + " 0 " + (b - a > .5 ? 1 : 0) + " 1 " + n2(p1[0]) + " " + n2(p1[1]); };
    var cal = SEG.filter(function (q) { return f >= q[1] && f < q[2]; })[0] || SEG[3], sel = SEL || (SEG.some(function (q) { return q[0] === k; }) || k === "mixed" ? k : cal[0]) || cal[0];
    var dot = function (list, r, cls, lab) { return list.map(function (q) { var a = pt(q[0] / (q[1] || len), r); return '<circle cx="' + n2(a[0]) + '" cy="' + n2(a[1]) + '" r="3" class="' + cls + '"><title>' + lab + q[2] + "</title></circle>"; }).join(""); };
    var a0 = pt(f, R - 30), b0 = pt(f, R + 5);
    var svg = '<svg viewBox="0 0 260 260" class="v-ck" role="img" aria-label="' + s.esc(P("Zegar cyklu. Kalendarz wskazuje: ", "Cycle clock. The calendar says: ") + name(cal[0]) + P(", dzień ", ", day ") + hv.since + P(" od halvingu.", " since the halving.")) + '">' +
      SEG.map(function (q) { return '<path d="' + arc(q[1] + .006, q[2] - .006, R) + '" class="v-seg s-' + q[0] + (q === cal ? " cal" : "") + (q[0] === sel ? " sel" : "") + '" data-ph="' + q[0] + '"/>'; }).join("") +
      dot(PEAKS, R + 16, "v-peak", P("szczyt ", "top ")) + dot(LOWS, R - 18, "v-low", P("dołek ", "low ")) +
      '<path d="' + arc(Math.max(0, f - .04), Math.min(.999, f + .04), R) + '" class="v-unc"/><line x1="' + n2(a0[0]) + '" y1="' + n2(a0[1]) + '" x2="' + n2(b0[0]) + '" y2="' + n2(b0[1]) + '" class="v-hand"/><circle cx="' + n2(b0[0]) + '" cy="' + n2(b0[1]) + '" r="7" class="v-hd"/>' +
      '<text x="130" y="13" class="v-ct" text-anchor="middle">halving</text>' +
      '<text x="130" y="112" class="v-ct" text-anchor="middle">' + P("kalendarz", "calendar") + '</text><text x="130" y="135" class="v-cb" text-anchor="middle">' + s.esc(name(cal[0])) + '</text><text x="130" y="155" class="v-ct" text-anchor="middle">' + P("dzień ", "day ") + s.nf(hv.since) + P(" z ok. ", " of about ") + s.nf(len) + "</text></svg>";
    var btn = SEG.map(function (q) { return q[0]; }).concat(["mixed"]).map(function (q) {
      return '<button type="button" class="s-' + q + '" data-ph="' + q + '" aria-pressed="' + (q === sel) + '"><i aria-hidden="true"></i>' + s.esc(name(q)) + (q === k ? "<small>" + P("dane", "data") + "</small>" : "") + (q === cal[0] ? "<small>" + P("kalendarz", "calendar") + "</small>" : "") + "</button>";
    }).join("");
    var agree = k === cal[0], low = s.S.stat && s.S.stat.low, ath = s.athObj();
    var facts = [[P("od halvingu", "since the halving"), s.nf(hv.since)], [P("od szczytu", "since the top"), ath ? s.nf(days(ath.date)) : "—"], [P("od roboczego dołka", "since the working low"), low ? s.nf(days(low.date)) : "—"], [P("do halvingu (szac.)", "to the halving (est.)"), "~" + s.nf(hv.days)], [P("w tej fazie", "in this phase"), st.since ? s.nf(days(st.since)) : "—"]];
    var fx = '<dl class="v-facts adv">' + facts.map(function (q) { return "<div><dd>" + q[1] + "</dd><dt>" + (q[1] === "—" ? "" : P("dni ", "days ")) + q[0] + "</dt></div>"; }).join("") + "</dl>";
    var html = (full ? fx : "") + '<div class="v-ck-wrap"><div class="v-ck-l">' + svg + '<p class="v-meta">' + P("Kropki na zewnątrz: dawne szczyty. Wewnątrz: dołki.", "Outer dots: past tops. Inner dots: lows.") + "</p></div>" +
      '<div class="v-ck-r"><dl class="v-two"><div><dt>' + P("Według kalendarza", "By the calendar") + "</dt><dd>" + s.esc(name(cal[0])) + "</dd></div><div><dt>" + P("Według danych", "By market data") + "</dt><dd>" + (k ? s.esc(name(k)) : P("brak danych", "no data")) + "</dd></div></dl>" +
      '<p class="v-agree ' + (agree ? "ok" : "no") + '"><i aria-hidden="true">' + (agree ? "=" : "≠") + "</i> " + (!k ? P("Bez aktualnych danych zostaje sam kalendarz, a on nie widzi, co dzieje się na rynku.", "Without fresh data only the calendar is left, and it cannot see what the market is doing.") : agree ? P("Oba podejścia wskazują to samo. To podobieństwo do historii, nie zapowiedź ceny.", "Both approaches agree. That is a similarity to history, not a price forecast.") : P("Kalendarz i dane się różnią. Ten cykl może przebiegać inaczej niż poprzednie.", "The calendar and the data disagree. This cycle may be unfolding differently.")) + "</p>" +
      '<div class="v-ck-b" role="group" aria-label="' + P("Fazy cyklu", "Cycle phases") + '">' + btn + '</div><div class="v-pinfo" aria-live="polite">' + phaseInfo(sel) + "</div></div></div>" +
      (full ? "" : fx) + '<div class="v-change adv"><h3 class="sib-h3">' + P("Co mogłoby zmienić obecną fazę rynku?", "What could change the current market phase?") + "</h3><ul>" + changeRules(x).map(function (q) { return "<li>" + q + "</li>"; }).join("") + '</ul><p class="v-meta">' + P("Zmianę uznajemy dopiero po " + s.E.CONFIRM + " dniach z rzędu. „Roboczy dołek” to najniższa cena tego cyklu do tej pory, a nie potwierdzone dno.", "A change counts only after " + s.E.CONFIRM + " days in a row. The “working low” is the lowest price of this cycle so far, not a confirmed bottom.") + (full ? "" : ' <a href="' + url("analizy/zegar-cyklu/") + '">' + P("Historia faz", "Phase history") + "</a>") + "</p></div>";
    if (full) {
      var runs = (HOME && HOME.phase.runs) || [];
      html += '<div class="v-hist"><h2 class="sib-h2">' + P("Historia faz od 2018 roku", "Phase history since 2018") + "</h2>" + (runs.length ? phaseStrip(runs) +
        '<div class="sib-scroll adv"><table class="sib-table"><thead><tr><th>' + P("Od", "From") + "</th><th>" + P("Faza", "Phase") + "</th><th>" + P("Dni", "Days") + "</th></tr></thead><tbody>" + runs.map(function (r, i) { return [r, runs[i + 1]]; }).reverse().map(function (q, i) { return "<tr><td>" + s.dfmt(q[0].d) + "</td><td>" + s.esc(name(q[0].ph)) + '</td><td class="n">' + s.nf(Math.round(((q[1] ? Date.parse(q[1].d) : Date.now()) - Date.parse(q[0].d)) / DAY)) + (q[1] ? "" : P(" (trwa)", " (ongoing)")) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
        '<p class="v-meta adv">' + P("Przeliczone według metodologii " + HOME.methodology + " z danych znanych danego dnia, nie zapisane w przeszłości.", "Recalculated with methodology " + HOME.methodology + " from data known on each day, not recorded at the time.") + "</p>" : '<p class="sib-warn">' + P("Nie udało się wczytać historii faz.", "Could not load the phase history.") + "</p>") + "</div>" +
        '<details class="sib-more adv"><summary>' + P("Jak działa zegar i czego nie wiemy", "How the clock works and what we do not know") + '</summary><div class="sib-card"><p class="sib-plain">' + P("Wskazówka to liczba dni od ostatniego halvingu podzielona przez szacowaną długość cyklu, liczoną z aktualnej wysokości bloku. Granice faz to przybliżenie z poprzednich cykli: szczyty wypadały 371–548 dni po halvingu, a dołki 777–924 dni. Jasny łuk to margines ±4% cyklu, czyli około dwóch miesięcy. Trzy lub cztery cykle to bardzo mała próba, a ETF-y i duże instytucje mogą zmienić rytm rynku.", "The hand is the number of days since the last halving divided by the estimated cycle length, based on the current block height. Phase borders approximate past cycles: tops came 371–548 days after the halving, lows 777–924 days. The light arc is a ±4% margin, about two months. Three or four cycles are a very small sample, and ETFs and large institutions may change the market's rhythm.") + "</p></div></details>";
    }
    set("#v-clock", html);
  }
  function phaseStrip(runs) {
    var s = S(), t0 = Date.parse(runs[0].d), t1 = Date.now(), L = function (t) { return (t - t0) / (t1 - t0) * 100; }, y = [];
    for (var a = new Date(t0).getUTCFullYear() + 1; a <= new Date(t1).getUTCFullYear(); a++) y.push(a);
    return '<div class="v-strip" role="img" aria-label="' + P("Oś czasu faz rynku; szczegóły w tabeli poniżej", "Timeline of market phases; details in the table below") + '"><div>' + runs.map(function (r, i) { var e = runs[i + 1] ? Date.parse(runs[i + 1].d) : t1, w = L(e) - L(Date.parse(r.d)); return '<i class="s-' + r.ph + '" style="width:' + w.toFixed(3) + '%" title="' + s.esc(name(r.ph) + ", " + s.dfmt(r.d)) + '">' + (w > 11 ? s.esc(name(r.ph)) : "") + "</i>"; }).join("") + '</div><div class="v-strip-y">' + y.map(function (q) { return '<span style="left:' + L(Date.UTC(q, 0, 1)).toFixed(2) + '%">' + q + "</span>"; }).join("") + '</div></div><ul class="v-leg">' + ["bull", "dist", "bear", "accum", "mixed"].map(function (q) { return '<li><i class="s-' + q + '"></i>' + s.esc(name(q)) + "</li>"; }).join("") + "</ul>";
  }

  /* ================= wskaźniki ================= */
  function spark(a, lbl) {
    var v = (a || []).filter(function (q) { return q != null; }); if (v.length < 8) return "";
    var mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), W = 120, H = 34, X = function (i) { return (i / (v.length - 1) * (W - 6) + 3).toFixed(1); }, Y = function (q) { return (H - 4 - (q - mn) / ((mx - mn) || 1) * (H - 8)).toFixed(1); };
    return '<svg class="v-spark" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + S().esc(lbl) + '"><path d="' + v.map(function (q, i) { return (i ? "L" : "M") + X(i) + " " + Y(q); }).join("") + '"/><circle cx="' + X(v.length - 1) + '" cy="' + Y(v[v.length - 1]) + '" r="3"/></svg>';
  }
  /* Jedna lista dla pulpitu i strony „Wskaźniki”. st(v) → [kierunek, słowo]; how/lim/past: PL, EN */
  function defs() {
    var s = S(), n = s.nf, L = function (a, b, c) { return function (v) { return a(v) ? ["lo", P("nisko", "low")] : b(v) ? ["hi", P("wysoko", "high")] : ["mid", c || P("w środku zakresu", "mid-range")]; }; };
    return [
      { id: "puell", cat: "min", k: "puell", term: "puell", nm: ["Puell Multiple", "Puell Multiple"], home: 1, f: function (v) { return n(v, 2); }, st: L(function (v) { return v <= .8; }, function (v) { return v >= 2.5; }), spark: "puell",
        what: ["Ile dziś zarabiają górnicy w porównaniu ze średnią z roku. 1,0 to dokładnie średnia.", "How much miners earn today compared with their yearly average. 1.0 is exactly average."], how: ["Do 0,6 bywało przy dawnych dołkach, powyżej 3,5 przy szczytach.", "Up to 0.6 was seen near past lows, above 3.5 near tops."], lim: ["To nasz szacunek: zakładamy 144 bloki dziennie i pomijamy opłaty. Po każdym halvingu odczyt sam spada.", "This is our estimate: we assume 144 blocks a day and skip fees. After each halving the reading drops by itself."], src: P("obliczenie własne z cen Bitstamp", "own calculation from Bitstamp prices"), age: 14 },
      { id: "vs200w", cat: "price", k: "priceVs200wPct", term: "ma200", nm: ["Cena a średnia 200 tygodni", "Price vs 200-week average"], home: 1, f: function (v) { return s.pct(v, 0); }, st: L(function (v) { return v <= 0; }, function (v) { return v >= 150; }), spark: "vs200w", unit: "%",
        what: ["Średnia z prawie czterech lat, czyli z całego cyklu. Pokazuje, czy cena odbiegła od długiego trendu.", "An average of almost four years, a full cycle. It shows how far the price is from the long trend."], how: ["Poniżej średniej bitcoin bywał rzadko, głównie przy dołkach w 2015, 2018 i 2022 roku.", "Bitcoin was rarely below it, mostly near the lows of 2015, 2018 and 2022."], lim: ["W 2022 roku cena była pod średnią przez wiele miesięcy, więc to nie wyznacza daty zmiany.", "In 2022 the price stayed below it for many months, so it does not set a date."], src: P("obliczenie z cen dziennych Bitstamp", "computed from Bitstamp daily prices"), age: 14, ref: "ma200w" },
      { id: "vs200d", cat: "price", k: "priceVs200dPct", term: "ma200", nm: ["Cena a średnia 200 dni", "Price vs 200-day average"], home: 1, f: function (v) { return s.pct(v, 0); }, st: L(function (v) { return v <= -10; }, function (v) { return v >= 40; }), spark: "vs200d", unit: "%",
        what: ["Najprostsza miara trendu z ostatnich kilku miesięcy.", "The simplest measure of the trend over recent months."], how: ["Poniżej średniej trend jest spadkowy, powyżej wzrostowy.", "Below it the trend is down, above it the trend is up."], lim: ["Reaguje z opóźnieniem i daje fałszywe sygnały, gdy cena chodzi w bok.", "It lags and gives false signals when the price moves sideways."], src: P("obliczenie z cen dziennych Bitstamp", "computed from Bitstamp daily prices"), age: 14, ref: "ma200d" },
      { id: "days", cat: "cycle", k: "daysSinceAth", term: "ath", nm: ["Dni od szczytu", "Days since the top"], home: 1, f: function (v) { return n(v); }, st: function (v) { return v < 363 ? ["mid", P("krócej niż dawne bessy", "shorter than past bear markets")] : v <= 410 ? ["lo", P("jak przy dawnych dołkach", "as at past lows")] : ["hi", P("dłużej niż dawne bessy", "longer than past bear markets")]; },
        what: ["Ile czasu minęło od najwyższej ceny w historii.", "How long it has been since the highest price ever."], how: ["W trzech poprzednich cyklach dołek przychodził 363–410 dni po szczycie.", "In the three previous cycles the low came 363–410 days after the top."], lim: ["Trzy przypadki to za mało, żeby traktować to jak zegar.", "Three cases are too few to treat it as a timer."], src: P("obliczenie z dat", "from dates"), age: 3 },
      { id: "fed", cat: "macro", k: "fedTrend", term: "liquidity", nm: ["Stopy procentowe w USA", "US interest rates"], home: 1, f: function (v) { return v > 0 ? P("rosną", "rising") : v < 0 ? P("spadają", "falling") : P("bez zmian", "steady"); }, st: function (v) { return v > 0 ? ["hi", P("utrudnia", "headwind")] : v < 0 ? ["lo", P("pomaga", "tailwind")] : ["mid", P("neutralnie", "neutral")]; },
        what: ["Kierunek stopy EFFR, czyli głównej stopy w USA, z ostatnich 90 dni.", "The direction of EFFR, the main US rate, over the last 90 days."], how: ["Podwyżki zwykle odciągają pieniądze od ryzykownych aktywów, obniżki działają odwrotnie.", "Hikes usually pull money away from risky assets; cuts do the opposite."], lim: ["Rynek reaguje na oczekiwania, często zanim stopy się zmienią.", "Markets react to expectations, often before rates change."], src: "Federal Reserve Bank of New York", age: 60 },
      { id: "cpi", cat: "macro", k: "cpi", term: "liquidity", nm: ["Inflacja w USA (CPI)", "US inflation (CPI)"], home: 1, f: function (v) { return n(v, 1) + "%"; }, st: function (v) { return v > 3 ? ["hi", P("powyżej celu 2%", "above the 2% target")] : v < 1.5 ? ["lo", P("poniżej celu 2%", "below the 2% target")] : ["mid", P("blisko celu 2%", "near the 2% target")]; }, date: month,
        what: ["O ile wzrosły ceny w USA w ciągu roku.", "How much US prices rose over a year."], how: ["Im dalej od celu 2%, tym mniejsza szansa na obniżki stóp.", "The further above the 2% target, the less room for rate cuts."], lim: ["Publikowana raz w miesiącu, z opóźnieniem 2–6 tygodni.", "Published monthly with a 2–6 week delay."], src: "U.S. Bureau of Labor Statistics", age: 80 },
      { id: "fg", cat: "mood", k: "fearGreed", term: "fearGreed", nm: ["Fear & Greed (nastroje)", "Fear & Greed (sentiment)"], f: function (v) { return n(v) + "/100"; }, st: function (v) { return v <= 25 ? ["lo", s.fgName(v)] : v >= 75 ? ["hi", s.fgName(v)] : ["mid", s.fgName(v)]; }, spark: "fng",
        what: ["Indeks nastrojów od 0 (skrajny strach) do 100 (skrajna chciwość).", "A sentiment index from 0 (extreme fear) to 100 (extreme greed)."], how: ["Do 25 bywało przy dołkach, powyżej 75 przy szczytach.", "Up to 25 was common near lows, above 75 near tops."], lim: ["Skrajny strach potrafi trwać tygodniami. W marcu 2020 pojawił się daleko od dna cyklu.", "Extreme fear can last for weeks. In March 2020 it came far from the cycle low."], src: "alternative.me", age: 3 },
      { id: "dd", cat: "price", k: "drawdownPct", term: "drawdown", nm: ["Spadek od szczytu", "Drop from the top"], f: function (v) { return "−" + n(v, 0) + "%"; }, st: function (v) { return v >= 65 ? ["lo", P("głęboki", "deep")] : v < 20 ? ["hi", P("blisko szczytu", "near the top")] : ["mid", P("umiarkowany", "moderate")]; },
        what: ["O ile dzisiejsza cena jest niższa od najwyższej w historii.", "How far today's price is below the highest ever."], how: ["Cztery poprzednie bessy kończyły się spadkiem o 94, 87, 84 i 78%.", "The four previous bear markets ended 94, 87, 84 and 78% below the top."], lim: ["Każda bessa była płytsza od poprzedniej, ale nikt nie wie, czy ten układ się utrzyma.", "Each bear market was shallower than the last, but nobody knows whether that will hold."], src: "alternative.me, Bitstamp", age: 3 },
      { id: "str", cat: "inst", k: "strategyUnderwaterPct", term: "etf", nm: ["Strategy: cena a koszt zakupu", "Strategy: price vs cost"], f: function (v) { return s.pct(-v, 0); }, st: function (v) { return v > 0 ? ["hi", P("pod kosztem zakupu", "below cost")] : ["lo", P("nad kosztem zakupu", "above cost")]; },
        what: ["Cena bitcoina wobec średniej ceny, po jakiej kupowała go Strategy, największa firma z bitcoinem.", "The bitcoin price against the average price paid by Strategy, the largest corporate holder."], how: ["Gdy firma jest mocno pod kosztem, rynek obawia się wymuszonej sprzedaży.", "When the company is well below cost, the market fears forced selling."], lim: ["Koszt wpisujemy ręcznie, więc po 30 dniach bez aktualizacji odczyt wypada z wyniku.", "We enter the cost by hand, so after 30 days without an update it drops out of the score."], src: "strategy.com", age: 30 }
    ];
  }
  var ARROW = { lo: "↓", hi: "↑", mid: "→" };
  function indCard(d, x, full, cls) {
    var s = S(), ix = s.L() === "en" ? 1 : 0, r = x.m[d.k], stale = r && (Date.now() - Date.parse(r.date)) / DAY > d.age + .5, ok = r && isFinite(r.value), st = ok ? d.st(r.value) : null;
    var a = HOME && HOME.sparks && d.spark ? HOME.sparks[d.spark] : null, used = s.OPP.concat(s.RISK).filter(function (q) { return q.m === d.k; })[0], opp = used && s.OPP.indexOf(used) >= 0, tot = used ? (opp ? s.OPP : s.RISK).reduce(function (q, c) { return q + c.w; }, 0) : 1;
    var fst = function (q) { return d.f(q); }, first = a && a.filter(function (q) { return q != null; })[0];
    return '<article class="v-ind' + (full ? " full" : "") + (cls || "") + '" id="ind-' + d.id + '"><h3>' + s.term(d.term, d.nm[ix]) + "</h3>" +
      '<div class="v-ind-v"><b>' + (ok ? fst(r.value) : "—") + "</b>" + (ok ? '<span class="v-lv l-' + st[0] + '"><i aria-hidden="true">' + ARROW[st[0]] + "</i>" + s.esc(st[1]) + "</span>" : '<span class="v-lv">' + P("brak danych", "no data") + "</span>") + "</div>" +
      (a ? '<div class="v-ind-s' + (full ? "" : " adv") + '">' + spark(a, d.nm[ix] + P(": ostatnie 90 dni, od ", ": last 90 days, from ") + fst(first) + P(" do ", " to ") + fst(a[a.length - 1])) + "<small>" + P("90 dni", "90 days") + "</small></div>" : "") +
      "<p>" + s.esc(d[full ? "what" : "how"][ix]) + "</p>" +
      (full ? "<p><b>" + P("Jak czytać: ", "How to read it: ") + "</b>" + s.esc(d.how[ix]) + '</p><p class="adv"><b>' + P("Ograniczenie: ", "Limitation: ") + "</b>" + s.esc(d.lim[ix]) + "</p>" +
        '<p class="adv v-meta">' + (used ? P("Składnik wyniku: ", "Part of the score: ") + (opp ? P("atrakcyjność", "attractiveness") : P("ryzyko", "risk")) + P(", waga ", ", weight ") + s.nf(used.w / tot * 100) + "%, " + P("0 pkt przy ", "0 pts at ") + s.nf(used.a0, Math.abs(used.a0) < 5 && used.a0 % 1 ? 1 : 0) + P(", 100 pkt przy ", ", 100 pts at ") + s.nf(used.a100, used.a100 % 1 ? 1 : 0) + "." : "") + (d.ref && x.m[d.ref] ? P(" Średnia: ", " Average: ") + s.money(x.m[d.ref].value, "USD") + "." : "") + "</p>" : "") +
      '<p class="v-meta">' + (ok ? (d.date ? d.date(r.date) : s.dfmt(r.date)) + " · " : "") + s.esc(d.src) + (stale ? ' · <span class="v-stale">' + P("nieaktualne, nie liczymy do wyniku", "stale, not counted in the score") + "</span>" : "") + "</p></article>";
  }
  var LITE = ["vs200w", "days", "fed", "cpi"], MID = ["vs200w", "fg", "days", "puell", "fed", "cpi"]; /* co widać w widoku podstawowym: pulpit, strona „Wskaźniki” */
  function renderKeys(x) { if ($("#v-keys")) set("#v-keys", defs().sort(function (a, b) { return (LITE.indexOf(b.id) >= 0) - (LITE.indexOf(a.id) >= 0); }).map(function (d) { return indCard(d, x, false, LITE.indexOf(d.id) >= 0 ? "" : " adv"); }).join("")); }
  var CATS = [["price", "Cena i trend", "Price and trend"], ["mood", "Nastroje", "Sentiment"], ["cycle", "Cykl", "Cycle"], ["min", "Górnicy", "Miners"], ["macro", "Gospodarka", "Economy"], ["inst", "Firmy i instytucje", "Companies and institutions"]];
  var OFF = [
    [["On-chain", "On-chain"], "MVRV, MVRV Z-Score, NUPL, Realized Price", ["Źródło pozwala tylko na użytek niekomercyjny. Potrzebna jest płatna licencja albo własny węzeł.", "The source allows non-commercial use only. A paid licence or our own node is needed."]],
    [["ETF", "ETF"], P2("Przepływy do funduszy ETF", "ETF flows"), ["Autor zestawienia zastrzega wszystkie prawa. Szukamy źródła z licencją.", "The author reserves all rights. We are looking for a licensed source."]],
    [["Pochodne", "Derivatives"], "Funding rate, open interest", ["Potrzebna zgoda giełdy lub dostawcy danych na publikację.", "Needs permission from an exchange or data vendor to publish."]],
    [["Gospodarka", "Economy"], P2("Spread obligacji high yield, S&P 500", "High-yield spread, S&P 500"), ["Właściciele indeksów wymagają licencji na publikację.", "Index owners require a licence to publish."]]
  ];
  function P2(pl, en) { return [pl, en]; }
  function renderIndicators(x) {
    if (!$("#v-indicators")) return;
    var s = S(), ix = s.L() === "en" ? 1 : 0, D = defs();
    set("#v-indicators", CATS.map(function (c) { var l = D.filter(function (d) { return d.cat === c[0]; }); return l.length ? '<section class="v-cat' + (l.some(function (d) { return MID.indexOf(d.id) >= 0; }) ? "" : " adv") + '"><h2 class="sib-h2">' + c[ix + 1] + '</h2><div class="v-keys">' + l.map(function (d) { return indCard(d, x, true, MID.indexOf(d.id) >= 0 ? "" : " adv"); }).join("") + "</div></section>" : ""; }).join("") +
      '<section class="v-cat adv"><h2 class="sib-h2">' + P("Czego dziś nie pokazujemy", "What we do not show today") + '</h2><p class="sib-lead">' + P("Te wskaźniki są popularne, ale nie mamy praw do ich publikacji. Nie wpisujemy zamiast nich przykładowych liczb.", "These indicators are popular, but we have no right to publish them. We do not fill the gap with sample numbers.") + '</p><div class="v-off">' + OFF.map(function (o) { return "<div><span class=\"v-chip\">" + P("niedostępne", "unavailable") + "</span><b>" + s.esc(Array.isArray(o[1]) ? o[1][ix] : o[1]) + "</b><small>" + s.esc(o[0][ix]) + "</small><p>" + s.esc(o[2][ix]) + "</p></div>"; }).join("") + "</div></section>");
  }

  /* ================= dwa moduły sygnałów (skrót) ================= */
  var ICO = { met: "✓", near: "≈", notmet: "✕", unknown: "?" };
  function sigCard(title, lead, list) {
    var s = S(), ix = s.L() === "en" ? 1 : 0, n = { met: 0, near: 0, notmet: 0, unknown: 0 }; list.forEach(function (c) { n[c.r.st]++; });
    var part = [n.near + P(" blisko", " close"), n.notmet + P(" niespełnione", " not met"), n.unknown + P(" bez danych", " without data")], ord = { met: 0, near: 1, notmet: 2, unknown: 3 };
    return '<div class="sib-card v-sig"><h3 class="sib-h3">' + title + '</h3><p class="v-sig-n"><b>' + n.met + "</b> " + P("z ", "of ") + list.length + P(" warunków spełnionych", " conditions met") + '</p><div class="v-seg5 bas" aria-hidden="true">' + list.map(function (c, i) { return '<i' + (i < n.met ? ' class="on"' : "") + "></i>"; }).join("") + '</div><p class="v-meta adv">' + part.join(" · ") + "</p>" +
      '<ul class="adv">' + list.slice().sort(function (a, b) { return ord[a.r.st] - ord[b.r.st]; }).map(function (c) { return '<li class="c-' + c.r.st + '"><i aria-hidden="true">' + ICO[c.r.st] + "</i><span>" + s.esc(c.n[ix]) + '<span class="sib-sr">: ' + ({ met: P("spełniony", "met"), near: P("blisko", "close"), notmet: P("niespełniony", "not met"), unknown: P("brak danych", "no data") })[c.r.st] + "</span></span><b>" + (c.r.v != null ? c.f(c.r.v) : "—") + "</b></li>"; }).join("") + "</ul><p class=\"v-meta\">" + lead + "</p></div>";
  }
  function renderSignals(x) {
    if (!$("#v-signals")) return; var s = S();
    set("#v-signals", sigCard(P("Warunki z dawnych dołków", "Conditions from past lows"), P("Nawet komplet nie oznacza, że dołek już był.", "Even a full set does not mean the low is in."), s.bottomConds(x.m)) +
      sigCard(P("Oznaki przegrzania", "Signs of overheating"), P("Brak oznak nie oznacza, że cena nie może spaść.", "No signs does not mean the price cannot fall."), s.topConds(x.m)));
  }

  /* ================= porównanie cykli (lekki wykres SVG) ================= */
  function renderCycles() {
    if (!$("#v-cycles") || (!HOME && !homeErr)) return;
    var s = S(); if (!HOME) { set("#v-cycles", '<p class="sib-warn">' + P("Nie udało się wczytać porównania cykli. ", "Could not load the cycle comparison. ") + '<a href="' + url("analizy/cykle/") + '">' + P("Zobacz pełną stronę", "See the full page") + "</a></p>"); return; }
    var narrow = innerWidth < 640, W = narrow ? 360 : 1000, H = narrow ? 300 : 360, l = 40, r = narrow ? 12 : 70, t = 14, b = 34, XM = 1000, X = function (d) { return l + d / XM * (W - l - r); }, Y = function (p) { return t + (1 - Math.min(110, p) / 110) * (H - t - b); };
    var cur = HOME.cycles.filter(function (c) { return c.cur; })[0], cd = cur.pts[cur.pts.length - 1], svg = "";
    [0, 25, 50, 75, 100].forEach(function (p) { svg += '<line x1="' + l + '" x2="' + (W - r) + '" y1="' + Y(p) + '" y2="' + Y(p) + '" class="g"/><text x="' + (l - 6) + '" y="' + (Y(p) + 4) + '" text-anchor="end">' + p + "%</text>"; });
    (narrow ? [0, 250, 500, 750, 1000] : [0, 200, 400, 600, 800, 1000]).forEach(function (d) { svg += '<text x="' + X(d) + '" y="' + (H - 12) + '" text-anchor="middle">' + s.nf(d) + "</text>"; });
    HOME.cycles.slice().sort(function (a, c) { return a.cur - c.cur; }).forEach(function (c) { svg += '<path class="c' + c.id + '" d="' + c.pts.map(function (p, i) { return (i ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1); }).join("") + '"/>'; });
    svg += '<circle class="now" cx="' + X(cd[0]).toFixed(1) + '" cy="' + Y(cd[1]).toFixed(1) + '" r="5"/>';
    var txt = P("Dziś, " + s.nf(cd[0]) + " dni po szczycie, cena jest na poziomie " + s.nf(cd[1], 0) + "% szczytu. ", "Today, " + s.nf(cd[0]) + " days after the top, the price is at " + s.nf(cd[1], 0) + "% of it. ") +
      P("W tym samym dniu poprzednich cykli: ", "On the same day of past cycles: ") + HOME.cycles.filter(function (c) { return !c.cur; }).map(function (c) { var q = c.pts.filter(function (p) { return p[0] <= cd[0]; }).pop(); return c.id + ": " + s.nf(q[1], 0) + "%"; }).join(", ") + ".";
    set("#v-cycles", '<p class="v-sum">' + s.esc(txt) + '</p><div class="adv"><ul class="v-leg v-leg-c">' + HOME.cycles.map(function (c) { return '<li class="' + (c.cur ? "cur" : "") + '"><svg viewBox="0 0 26 8" aria-hidden="true"><path class="c' + c.id + '" d="M1 4H25"/></svg>' + P("szczyt ", "top ") + c.id + (c.cur ? P(" (teraz)", " (now)") : "") + "</li>"; }).join("") + "</ul>" +
      '<svg class="v-cyc" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + s.esc(txt) + '">' + svg + '</svg><p class="v-meta">' + P("Oś pionowa: cena jako procent szczytu danego cyklu. Oś pozioma: dni od szczytu. Ceny dzienne: Bitstamp.", "Vertical axis: price as a percentage of that cycle's top. Horizontal axis: days since the top. Daily prices: Bitstamp.") + "</p></div>");
  }

  /* ================= filmy i wiadomości ================= */
  function renderVideos() {
    if (!$("#v-videos")) return; var s = S(), v = s.myVideos().filter(function (q) { return !q.short; }).slice(0, 3);
    set("#v-videos", v.length ? v.map(s.vidItem).join("") : '<p class="sib-muted">' + (s.follow().length ? P("Obserwowani eksperci nie mają teraz nowych filmów.", "The experts you follow have no new videos right now.") : P("Nie obserwujesz jeszcze nikogo. ", "You do not follow anyone yet. ") + '<a href="' + url("eksperci/") + '">' + P("Wybierz ekspertów", "Choose experts") + "</a>") + "</p>");
  }
  var NC = { sec: ["Bezpieczeństwo", "Security"], mkt: ["Rynek", "Market"], inst: ["Instytucje", "Institutions"], reg: ["Regulacje", "Regulation"], macro: ["Gospodarka", "Economy"], tech: ["Technologia", "Technology"] };
  function renderNews() {
    if (!$("#v-news") || (!NEWS && !newsErr)) return;
    var s = S(), ix = s.L() === "en" ? 1 : 0, top = NEWS && NEWS.news && NEWS.news.top || [];
    set("#v-news", top.length ? top.slice(0, 3).map(function (n) {
      var host = ""; try { host = new URL(n.u).hostname.replace(/^www\./, ""); } catch (e) { return ""; }
      return '<a class="v-nw" href="' + s.esc(n.u) + '" target="_blank" rel="noopener nofollow"><small>' + (NC[n.c] ? s.esc(NC[n.c][ix]) + " · " : "") + s.ago(n.p) + '</small><b lang="' + s.esc(n.l || "en") + '">' + s.esc(n.t) + "</b><small>" + s.esc(host) + (n.l === "en" && !ix ? " · po angielsku" : n.l === "pl" && ix ? " · in Polish" : "") + ' <span aria-hidden="true">↗</span></small></a>';
    }).join("") : '<p class="sib-muted">' + P("Nie udało się wczytać wiadomości. ", "Could not load the news. ") + '<a href="' + url("aktualnosci/") + '">' + P("Otwórz Aktualności", "Open News") + "</a></p>");
  }

  /* ================= podpięcie ================= */
  /* najpierw pierwszy ekran, reszta w następnej kolejce, żeby na telefonie nie czekać na całość */
  var later = 0;
  function render() {
    if (!window.SIB || !S().S.st) return;
    var x = state(), ready = HOME || homeErr;
    if (ready) { renderPhase(x); renderWatch(x); }
    renderScores(x); renderNumbers(x); renderSummary(x); renderComp(x);
    clearTimeout(later); later = setTimeout(function () {
      if (ready) { renderClock(x); renderKeys(x); renderIndicators(x); }
      renderSignals(x); renderCycles(); renderVideos(); renderNews();
    }, 0);
  }
  function start(q, u, ok, bad) { if (q.some(function (z) { return $(z); })) get(u).then(ok).catch(bad).then(render); }
  start(["#v-phase", "#v-clock", "#v-keys", "#v-indicators", "#v-cycles"], CFG.home, function (j) { if (!j || !j.phase || !j.phase.runs) throw new Error("home.json"); HOME = j; }, function () { homeErr = true; });
  start(["#v-news"], (CFG.state || "").replace(/state\.json.*$/, "daily.json"), function (j) { NEWS = j; }, function () { newsErr = true; });
  document.addEventListener("sib:render", render);
  document.addEventListener("sib:fail", function () { Array.prototype.forEach.call(document.querySelectorAll(".v-skel"), function (e) { e.classList.remove("v-skel", "v-skel-l"); }); });
  if (window.SIB) render();
  var rw; window.addEventListener("resize", function () { clearTimeout(rw); rw = setTimeout(renderCycles, 200); });

  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target : null, b; if (!t || !window.SIB) return;
    if ((b = t.closest("[data-ph]"))) {
      SEL = b.getAttribute("data-ph"); renderClock(state());
      var again = b.tagName === "BUTTON" && document.querySelector('.v-ck-b [data-ph="' + SEL + '"]'); if (again) again.focus({ preventScroll: true });
      return;
    }
    if ((b = t.closest("[data-why]"))) { var w = $("#v-why"); w.hidden = !w.hidden; b.setAttribute("aria-expanded", !w.hidden); return; }
    if ((b = t.closest("[data-watch]"))) { var q = $("#v-watch-txt"); q.hidden = !q.hidden; b.setAttribute("aria-expanded", !q.hidden); return; }
    if ((b = t.closest("[data-watch-set]"))) {
      var x = state(), on = b.getAttribute("data-watch-set") === "on";
      if (!watchSet(on ? { ph: x.st.ph, d: new Date().toISOString().slice(0, 10) } : null)) { S().toast(P("Przeglądarka nie pozwala zapisać danych (tryb prywatny).", "The browser does not allow saving data (private mode).")); return; }
      renderWatch(x); S().toast(on ? P("Zapamiętane w tej przeglądarce.", "Remembered in this browser.") : P("Nie śledzimy już zmiany fazy.", "No longer tracking the phase.")); var nb = $("[data-watch-set]"); if (nb) nb.focus(); return;
    }
    if (t.closest("[data-watch-ok]")) { var y = state(); watchSet({ ph: y.st.ph, d: new Date().toISOString().slice(0, 10) }); renderPhase(y); renderWatch(y); }
  });
})();
