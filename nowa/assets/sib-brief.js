/* Should I Buy Bitcoin? – „Twój Bitcoin w 60 sekund”, historia wyniku 0–100, kalendarz wydarzeń i centrum statusu danych.
 * Bez AI: porównujemy zapisane odczyty (data/daily.json) regułami i szablonami. Gdy nic istotnego się nie zmieniło – mówimy to wprost.
 * Wyniki dla dawnych dni liczy TEN SAM silnik co na żywo (window.SIB.evalAt) – jedna metodologia, bez look-ahead:
 * dla każdego dnia używamy tylko danych znanych tego dnia (ATH do tego dnia, średnie z przeszłości, F&G z tego dnia).
 */
(function () {
  "use strict";
  if (window.__sibBrief) return; window.__sibBrief = 1;
  var CFG = window.SIB_CFG || {}, DATA = (CFG.state || "data/state.json").replace(/state\.json.*$/, "");
  var DAY = 864e5, X = { daily: null, events: null, mh: null, status: null, hist: null, histErr: false, chart: null, range: 365, busy: false };
  var S = function () { return window.SIB; };
  function get(u) { return fetch(DATA + u + "?t=" + Math.floor(Date.now() / 6e5), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }

  /* ---------- pasek BETA (tłumaczenie + przycisk opinii) ---------- */
  function banner() {
    var b = document.querySelector(".sib-preview"), s = S(); if (!b || !s) return;
    b.innerHTML = '<span class="sv-beta">BETA</span><span>' + s.pick("Wersja testowa przed premierą. Dane i funkcje mogą się zmieniać.", "Pre-release test version. Data and features may change.") + '</span><button type="button" data-feedback>' + s.pick("Przekaż swoją opinię", "Share your feedback") + "</button>";
    var brand = document.querySelector(".sib-brand"); if (brand && !brand.querySelector(".sv-beta")) brand.insertAdjacentHTML("beforeend", '<span class="sv-beta" aria-label="Beta">BETA</span>');
    var fb = document.getElementById("sv-foot"); if (fb) fb.textContent = s.pick("Przekaż swoją opinię", "Share your feedback");
    var st = document.getElementById("ds-foot"); if (st) st.textContent = s.pick("Status danych", "Data status");
  }

  /* ---------- odczyty z migawki ---------- */
  function prevSnap(d) {
    var days = (d && d.days) || [], today = new Date().toISOString().slice(0, 10);
    var older = days.filter(function (x) { return x.d < today; });
    return older.length ? older[older.length - 1] : null;
  }
  function snapAt(d, daysAgo) {
    var days = (d && d.days) || [], t = new Date(Date.now() - daysAgo * DAY).toISOString().slice(0, 10), best = null;
    days.forEach(function (x) { if (x.d <= t) best = x; });
    return best && (Date.parse(t) - Date.parse(best.d)) / DAY <= 2 ? best : null;   // tolerancja 2 dni, inaczej brak porównania
  }
  function evalSnap(sn) { return S().evalAt(sn, Date.parse(sn.at || sn.d + "T12:00:00Z")); }

  /* ---------- reguły podsumowania ---------- */
  var FG_ZONE = function (v) { return v <= 25 ? 0 : v <= 45 ? 1 : v < 55 ? 2 : v < 75 ? 3 : 4; };
  function brief() {
    var s = S(), st = s.S.st, m = s.now, pick = s.pick, nf = s.nf, out = [], changed = 0;
    if (!st || !st.market || !st.market.price) return null;
    var cur = s.evalAt(null), prev = prevSnap(X.daily), pv = prev ? evalSnap(prev) : null;
    var p = st.market.price, ch = p.chg24;
    // 1. cena
    if (ch != null) {
      var big = Math.abs(ch) >= 3; if (big) changed++;
      out.push({ k: ch >= 0.5 ? "up" : ch <= -0.5 ? "dn" : "eq", i: ch >= 0 ? "▲" : "▼", t: pick("Cena BTC: ", "BTC price: ") + s.money(p.usd) + " (" + s.pct(ch, 1) + pick(" w 24 h", " in 24h") + ")." + (big ? "" : pick(" Ruch w normalnym zakresie dla Bitcoina.", " A normal move for Bitcoin.")) });
    }
    // 2–3. wyniki 0–100
    var sc = function (name, a, b, risk) {
      if (a == null) return { k: "eq", i: "–", t: name + ": " + pick("brak wyniku – za mało aktualnych danych.", "no score – not enough fresh data.") };
      if (b == null) return { k: "in", i: "i", t: name + ": " + a + "/100. " + pick("Porównanie z poprzednim dniem pojawi się po zebraniu kolejnego odczytu.", "A comparison with the previous day will appear after the next reading.") };
      var d = a - b; if (Math.abs(d) >= 3) changed++;
      return { k: Math.abs(d) < 3 ? "eq" : (risk ? (d > 0 ? "dn" : "up") : (d > 0 ? "up" : "dn")), i: Math.abs(d) < 3 ? "=" : d > 0 ? "▲" : "▼",
        t: name + ": " + a + "/100 (" + (d > 0 ? "+" : d < 0 ? "−" : "±") + Math.abs(d) + pick(" pkt od ", " pts since ") + s.dfmt(prev.d) + ")." + (Math.abs(d) < 3 ? pick(" Bez istotnej zmiany.", " No meaningful change.") : "") };
    };
    out.push(sc(pick("Atrakcyjność wyceny", "Valuation appeal"), cur.o.score, pv && pv.o.score));
    out.push(sc(pick("Ryzyko", "Risk"), cur.r.score, pv && pv.r.score, true));
    // 4. nastroje
    var fg = m.fearGreed, fh = (st.market.fng && st.market.fng.hist) || [], fy = fh.length > 1 ? fh[fh.length - 2] : null;
    if (fg) {
      var zn = [pick("skrajny strach", "extreme fear"), pick("strach", "fear"), pick("neutralnie", "neutral"), pick("chciwość", "greed"), pick("skrajna chciwość", "extreme greed")];
      var zc = fy && FG_ZONE(fy[1]) !== FG_ZONE(fg.value); if (zc || (fy && Math.abs(fg.value - fy[1]) >= 8)) changed++;
      out.push({ k: zc ? "in" : "eq", i: zc ? "!" : "=", t: pick("Nastroje (Fear & Greed, alternative.me): ", "Sentiment (Fear & Greed, alternative.me): ") + fg.value + " – " + zn[FG_ZONE(fg.value)] + (fy ? pick(" (wczoraj ", " (yesterday ") + fy[1] + ")" : "") + "." + (zc ? pick(" Zmiana strefy nastrojów.", " Sentiment zone changed.") : "") });
    }
    // 5. faza
    var PH = s.PH, ix = s.L() === "en" ? 1 : 0;
    if (pv && pv.phase !== cur.phase) { changed++; out.push({ k: "in", i: "!", t: pick("Szacowana faza rynku zmieniła się: ", "The estimated market phase changed: ") + PH[pv.phase][0][ix] + " → " + PH[cur.phase][0][ix] + pick(". To szacunek z reguł, nie pewność.", ". This is a rule-based estimate, not a certainty.") }); }
    else out.push({ k: "eq", i: "=", t: pick("Szacowana faza rynku bez zmian: ", "Estimated market phase unchanged: ") + PH[cur.phase][0][ix] + "." });
    // 6. przekroczenia ważnych poziomów (tylko gdy jest odczyt z poprzedniego dnia)
    if (pv) {
      var cross = function (key, lvl, nmPl, nmEn) {
        var a = cur.m[key], b = pv.m[key]; if (!a || !b) return;
        if ((a.value - lvl) * (b.value - lvl) < 0) { changed++; out.push({ k: "in", i: "!", t: pick(nmPl, nmEn) + (a.value > lvl ? pick(" – przejście powyżej ", " – moved above ") : pick(" – przejście poniżej ", " – moved below ")) + s.nf(lvl, lvl < 10 ? 1 : 0) + "." }); }
      };
      cross("puell", 1, "Puell Multiple (szacunek)", "Puell Multiple (estimate)");
      cross("priceVs200wPct", 0, "Cena względem średniej 200 tygodni", "Price vs the 200-week average");
    }
    // 7. kalendarz – najbliższe 7 dni
    var evs = upcoming(7);
    if (evs.length) out.push({ k: "in", i: "◷", t: pick("Najbliższe wydarzenia: ", "Coming up: ") + evs.map(function (e) { return e.title + " (" + e.when + ")"; }).join("; ") + "." });
    else out.push({ k: "eq", i: "◷", t: pick("W ciągu 7 dni brak zaplanowanych publikacji Fed/BLS z naszego kalendarza.", "No Fed/BLS releases from our calendar in the next 7 days.") });
    // 8. aktualności i bezpieczeństwo
    var nb = X.daily && X.daily.news;
    if (nb) {
      var al = nb.alerts || [];
      if (al.length) { changed++; out.push({ k: "dn", i: "!", t: pick("Komunikat bezpieczeństwa: ", "Security notice: ") + al.map(function (a) { return '<a href="' + s.esc(a.url) + '" target="_blank" rel="noopener">' + s.esc(a.title) + "</a>"; }).join("; "), html: true }); }
      out.push({ k: "eq", i: "≡", t: pick("Aktualności z 24 h: ", "News in the last 24h: ") + nb.total + (nb.total ? pick(". Najważniejsze według naszych reguł: ", ". Most important by our rules: ") + (nb.top || []).slice(0, 2).map(function (n) { return '<a href="' + s.esc(n.u) + '" target="_blank" rel="noopener nofollow">' + s.esc(n.t) + "</a>"; }).join(" · ") : "") + ' <a href="#aktualnosci">' + pick("Wszystkie →", "All →") + "</a>", html: true });
    }
    // 9. eksperci – nowe filmy obserwowanych w 24 h
    var fol = s.follow ? s.follow() : null, names = {};
    (s.experts ? s.experts() : st.experts || []).forEach(function (e) { names[e.key] = e.name; });
    var vids = ((st.feeds && st.feeds.videos) || []).filter(function (v) { return Date.now() - Date.parse(v.published) < DAY && (!fol || fol.indexOf(v.channel) >= 0); });
    var who = []; vids.forEach(function (v) { var n = names[v.channel] || v.channel; if (who.indexOf(n) < 0) who.push(n); });
    if (vids.length) out.push({ k: "in", i: "▶", t: pick("Nowe filmy obserwowanych ekspertów (24 h): ", "New videos from experts you follow (24h): ") + vids.length + " – " + who.slice(0, 4).map(s.esc).join(", ") + (who.length > 4 ? pick(" i inni", " and others") : "") + '. <a href="#eksperci">' + pick("Zobacz →", "See →") + "</a>", html: true });
    else out.push({ k: "eq", i: "▶", t: pick("Obserwowani eksperci nie opublikowali nowych filmów w ciągu 24 h.", "Experts you follow published no new videos in the last 24h.") });
    var lead = changed ? pick("Istotne zmiany od ostatniego odczytu: ", "Meaningful changes since the last reading: ") + changed + "."
                       : pick("Spokojny dzień: żaden z obserwowanych odczytów nie zmienił się istotnie. Brak zmian to też informacja.", "A quiet day: none of the tracked readings changed meaningfully. No change is information too.");
    return { lead: lead, items: out, prev: prev };
  }
  function renderBrief() {
    var el = document.getElementById("br-brief"), s = S(); if (!el || !s || !s.S.st) return;
    if (!X.daily) { el.innerHTML = '<div class="br-card"><h3 class="br-h">' + s.pick("Twój Bitcoin w 60 sekund", "Your Bitcoin in 60 seconds") + '</h3><p class="sib-muted">' + s.pick("Ładowanie podsumowania…", "Loading summary…") + "</p></div>"; return; }
    var b = brief(); if (!b) return;
    var upd = X.daily.updated;
    el.innerHTML = '<div class="br-card" aria-labelledby="br-h"><div class="br-top"><h3 class="br-h" id="br-h">' + s.pick("Twój Bitcoin w 60 sekund", "Your Bitcoin in 60 seconds") + '</h3><span class="br-when">' + s.pick("Dane z ", "Data as of ") + s.ago(upd) + (b.prev ? s.pick(" · porównanie z ", " · compared with ") + s.dfmt(b.prev.d) : "") + "</span></div>" +
      '<p class="br-lead">' + s.esc(b.lead) + "</p>" +
      '<ul class="br-list">' + b.items.map(function (x) { return '<li class="br-' + x.k + '"><span class="br-ic" aria-hidden="true">' + x.i + "</span><span>" + (x.html ? x.t : s.esc(x.t)) + "</span></li>"; }).join("") + "</ul>" +
      '<p class="br-foot">' + s.pick("Podsumowanie powstaje automatycznie z zapisanych odczytów i reguł – bez AI i bez prognoz. ", "Generated automatically from saved readings and rules – no AI, no forecasts. ") + '<button type="button" data-status-open>' + s.pick("Status danych", "Data status") + "</button></p></div>";
  }

  /* ---------- kalendarz ---------- */
  function zoned(dateIso, time, tz) {
    // czas lokalny w strefie tz -> moment UTC (bez bibliotek): iteracja po przesunięciu strefy
    var guess = Date.parse(dateIso + "T" + (time || "12:00") + ":00Z");
    for (var i = 0; i < 2; i++) {
      var parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(guess));
      var g = {}; parts.forEach(function (p) { g[p.type] = p.value; });
      var asIf = Date.parse(g.year + "-" + g.month + "-" + g.day + "T" + g.hour + ":" + g.minute + ":00Z");
      guess += Date.parse(dateIso + "T" + (time || "12:00") + ":00Z") - asIf;
    }
    return guess;
  }
  function upcoming(days) {
    var s = S(), out = [], now = Date.now(), lim = now + days * DAY, ix = s.L() === "en" ? "en" : "pl";
    ((X.events && X.events.events) || []).forEach(function (e) {
      var t = zoned(e.date, e.time, e.tz), endOfDay = zoned(e.date, "23:59", e.tz);
      if (endOfDay < now || t > lim) return;
      var when = e.time ? new Date(t).toLocaleString(s.L() === "en" ? "en-GB" : "pl-PL", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" }) + s.pick(" czasu PL", " Polish time")
                        : new Date(t).toLocaleDateString(s.L() === "en" ? "en-GB" : "pl-PL", { weekday: "short", day: "numeric", month: "short" });
      out.push({ t: t, title: e["title_" + ix], when: when, e: e });
    });
    return out.sort(function (a, b) { return a.t - b.t; });
  }
  function renderCalendar() {
    var el = document.getElementById("ev-cal"), s = S(); if (!el || !s || !X.events) return;
    var list = upcoming(75).slice(0, 6), why = X.events.why || {}, ix = s.L() === "en" ? 1 : 0, hv = s.halvingInfo();
    el.innerHTML = '<div class="sib-row-between"><h3 class="sib-h3">' + s.pick("Kalendarz wydarzeń", "Event calendar") + '</h3><span class="sib-tag">' + s.pick("źródła: Fed, BLS", "sources: Fed, BLS") + "</span></div>" +
      '<p class="sib-small">' + s.pick("Godziny w czasie polskim. Żadne wydarzenie nie gwarantuje wzrostu ani spadku ceny.", "Times in Polish time. No event guarantees a price rise or fall.") + "</p>" +
      '<table class="ds-tab"><thead><tr><th>' + s.pick("Kiedy", "When") + "</th><th>" + s.pick("Wydarzenie", "Event") + "</th><th>" + s.pick("Dlaczego to ważne", "Why it matters") + "</th></tr></thead><tbody>" +
      list.map(function (x) { return "<tr><td>" + s.esc(x.when) + "</td><td>" + s.esc(x.title) + (x.e["note_" + (ix ? "en" : "pl")] ? '<div class="sib-small">' + s.esc(x.e["note_" + (ix ? "en" : "pl")]) + "</div>" : "") + ' <a class="sib-small" href="' + s.esc(x.e.source) + '" target="_blank" rel="noopener">' + s.pick("źródło", "source") + '</a></td><td class="sib-small">' + s.esc((why[x.e.type] || ["", ""])[ix]) + "</td></tr>"; }).join("") +
      "<tr><td>" + s.esc(hv.date.toLocaleDateString(s.L() === "en" ? "en-GB" : "pl-PL", { month: "long", year: "numeric" })) + s.pick(" (szac.)", " (est.)") + "</td><td>" + s.pick("Halving Bitcoina (blok 1 050 000)", "Bitcoin halving (block 1,050,000)") + '<div class="sib-small">' + s.pick("szacunek z aktualnej wysokości bloku i średniego tempa bloków", "estimated from current block height and average block time") + '</div></td><td class="sib-small">' + s.esc((why.halving || ["", ""])[ix]) + "</td></tr>" +
      "</tbody></table>" + (list.length ? "" : '<p class="sib-muted">' + s.pick("Brak wydarzeń w najbliższych 75 dniach w naszym kalendarzu – plik wymaga aktualizacji.", "No events in the next 75 days in our calendar – the file needs updating.") + "</p>");
  }

  /* ---------- historia wyniku 0–100 (rekonstrukcja bez look-ahead) ---------- */
  function reconstruct() {
    var s = S(), h = s.CYC.hist, mh = X.mh; if (!h || !mh) return null;
    var d0 = Date.parse(h.d0), c = h.c, md0 = Date.parse(mh.d0), out = [], athV = 0, athD = null, sum200 = 0, n200 = 0, sum1400 = 0, n1400 = 0, q200 = [], q1400 = [];
    var startI = Math.max(0, Math.round((Date.parse("2018-02-01") - d0) / DAY));
    for (var i = 0; i < c.length; i++) {
      var v = c[i]; if (v == null) continue;
      if (v > athV) { athV = v; athD = i; }
      q200.push(v); sum200 += v; if (q200.length > 200) sum200 -= q200.shift();
      q1400.push(v); sum1400 += v; if (q1400.length > 1400) sum1400 -= q1400.shift();
      if (i < startI) continue;
      var t = d0 + i * DAY, iso = new Date(t).toISOString().slice(0, 10), j = Math.round((t - md0) / DAY), get = function (k) { var a = mh[k]; return a && j >= 0 && j < a.length ? a[j] : null; };
      var mk = { price: { usd: v, at: iso + "T00:00:00Z" }, ath: { value: athV, date: new Date(d0 + athD * DAY).toISOString().slice(0, 10) } };
      if (q200.length === 200) mk.ma200d = { value: sum200 / 200, date: iso };
      if (q1400.length === 1400) mk.ma200w = { value: sum1400 / 1400, date: iso };
      var fg = get("fng"); if (fg != null) mk.fng = { value: fg, at: iso };
      var ml = []; ["puell"].forEach(function (k) { var x = get(k); if (x != null) ml.push({ id: k, value: x, date: iso }); });
      var r = s.evalAt({ market: mk, metrics: ml }, t + 12 * 3600e3);
      out.push({ t: t, d: iso, o: r.o.score, c: r.o.completeness, p: v, ph: r.phase });
    }
    return out;
  }
  /* fazy potwierdzone: zmiana liczy się dopiero po CONFIRM dniach z rzędu w nowej fazie (dzienne reguły przeskakują przy progach) */
  var CONFIRM = 14;
  function phaseRuns(H) {
    if (!H || !H.length) return [];
    var runs = [{ d: H[0].d, t: H[0].t, ph: H[0].ph }], cand = null, n = 0, cs = null;
    for (var i = 1; i < H.length; i++) {
      var ph = H[i].ph, cur = runs[runs.length - 1].ph;
      if (ph === cur) { cand = null; n = 0; continue; }
      if (ph === cand) n++; else { cand = ph; n = 1; cs = H[i]; }
      if (n >= CONFIRM) { runs.push({ d: cs.d, t: cs.t, ph: cand }); cand = null; n = 0; }
    }
    return runs;
  }
  function clockHtml(H) {
    var s = S(), PH = s.PH, ix = s.L() === "en" ? 1 : 0, live = s.evalAt(null), m = live.m, runs = phaseRuns(H);
    if (!runs.length) return "";
    var cur = runs[runs.length - 1], prev = runs.length > 1 ? runs[runs.length - 2] : null;
    var days = Math.floor((Date.now() - cur.t) / DAY), nm = function (k) { return PH[k] ? PH[k][0][ix] : "—"; };
    var dd = m.drawdownPct && m.drawdownPct.value, dsa = m.daysSinceAth && m.daysSinceAth.value, p = m.price && m.price.value, ath = p && dd != null ? p / (1 - dd / 100) : null;
    var fg = m.fearGreed && m.fearGreed.value, pu = m.puell && m.puell.value, usd = function (v) { return s.money(v, "USD"); }, w = [];
    if (dd == null) w.push(s.pick("Brak aktualnej ceny lub szczytu – nie da się ocenić fazy.", "No current price or ATH – the phase cannot be assessed."));
    else if (dd >= 40) {
      w.push(s.pick("Cena powyżej ", "Price above ") + usd(ath * 0.6) + s.pick(" (spadek mniejszy niż 40%) → Niejednoznaczna.", " (drawdown under 40%) → Unclear."));
      if (dsa != null && dsa < 365) w.push(s.pick("Akumulacja możliwa najwcześniej " + s.dfmt(new Date(Date.now() + (365 - dsa) * DAY).toISOString().slice(0, 10)) + " (365 dni od szczytu), jeśli F&G ≤ 25 lub Puell ≤ 0,6.", "Accumulation possible from " + s.dfmt(new Date(Date.now() + (365 - dsa) * DAY).toISOString().slice(0, 10)) + " (365 days after the top) if F&G ≤ 25 or Puell ≤ 0.6."));
      else if (live.phase === "accum") w.push(s.pick("F&G powyżej 25 i Puell powyżej 0,6 jednocześnie → Bessa. Teraz: F&G ", "F&G above 25 and Puell above 0.6 at the same time → Bear market. Now: F&G ") + (fg == null ? "—" : s.nf(fg)) + ", Puell " + (pu == null ? "—" : s.nf(pu, 2)) + ".");
      else w.push(s.pick("F&G ≤ 25 lub Puell ≤ 0,6 → Akumulacja. Teraz: F&G ", "F&G ≤ 25 or Puell ≤ 0.6 → Accumulation. Now: F&G ") + (fg == null ? "—" : s.nf(fg)) + ", Puell " + (pu == null ? "—" : s.nf(pu, 2)) + ".");
    } else if (dd >= 20) {
      w.push(s.pick("Cena powyżej ", "Price above ") + usd(ath * 0.8) + s.pick(" → Hossa; poniżej ", " → Bull market; below ") + usd(ath * 0.6) + s.pick(" → Bessa.", " → Bear market."));
    } else {
      w.push(s.pick("Cena poniżej ", "Price below ") + usd(ath * 0.8) + s.pick(" (spadek ≥ 20%) → Niejednoznaczna.", " (drawdown ≥ 20%) → Unclear."));
      w.push(s.pick("Cena najwyżej 10% pod szczytem i ≥ 3 z 5 warunków przegrzania → Dystrybucja.", "Price within 10% of the top and ≥ 3 of 5 overheating conditions → Distribution."));
    }
    var list = runs.slice(-8).reverse().map(function (r, i, a) {
      var len = i === 0 ? days : Math.max(1, Math.round((a[i - 1].t - r.t) / DAY));
      return "<tr><td>" + s.dfmt(r.d) + "</td><td>" + s.esc(nm(r.ph)) + "</td><td>" + s.nf(len) + (i === 0 ? s.pick(" (trwa)", " (ongoing)") : "") + "</td></tr>";
    }).join("");
    return '<div class="rh-clock"><h3 class="sib-h3">' + s.pick("Faza rynku w czasie", "Market phase over time") + "</h3>" +
      '<div class="rh-chg"><div><b>' + s.esc(nm(live.phase)) + "</b><span>" + s.pick("dziś (szacunek dzienny)", "today (daily estimate)") + "</span></div>" +
      "<div><b>" + s.esc(nm(cur.ph)) + "</b><span>" + s.pick("faza potwierdzona od ", "confirmed since ") + s.dfmt(cur.d) + "</span></div>" +
      "<div><b>" + s.nf(days) + "</b><span>" + s.pick("dni w tej fazie", "days in this phase") + "</span></div>" +
      "<div><b>" + (prev ? s.esc(nm(prev.ph)) : "—") + "</b><span>" + s.pick("poprzednia faza", "previous phase") + "</span></div></div>" +
      '<p class="sib-small">' + s.pick("Kompletność danych dziś: ", "Data completeness today: ") + s.nf(live.o.completeness * 100, 0) + "%. " + s.pick("Fazę uznajemy za zmienioną dopiero po " + CONFIRM + " dniach z rzędu w nowej fazie.", "A phase change counts only after " + CONFIRM + " days in a row in the new phase.") + "</p>" +
      "<h4>" + s.pick("Co mogłoby zmienić fazę", "What could change the phase") + '</h4><ul class="sib-small">' + w.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>" +
      '<details class="sib-more"><summary>' + s.pick("Historia faz od 2018 r.", "Phase history since 2018") + '</summary><div class="sib-scroll"><table class="sib-table"><thead><tr><th>' + s.pick("Od", "From") + "</th><th>" + s.pick("Faza", "Phase") + "</th><th>" + s.pick("Dni", "Days") + "</th></tr></thead><tbody>" + list + "</tbody></table></div>" +
      '<p class="sib-small">' + s.pick("Przeliczone według metodologii 1.1 z danych dostępnych danego dnia, nie zapisane w przeszłości. ", "Recalculated with methodology 1.1 from data available each day, not recorded at the time. ") + '<a href="metodologia/">' + s.pick("Jak liczymy?", "How is it calculated?") + "</a></p></details></div>";
  }
  function changeAt(arr, key, days) {
    if (!arr || arr.length < 2) return null;
    var last = arr[arr.length - 1], t = last.t - days * DAY, prev = null;
    for (var i = arr.length - 1; i >= 0; i--) if (arr[i].t <= t) { prev = arr[i]; break; }
    return prev && last[key] != null && prev[key] != null ? last[key] - prev[key] : null;
  }
  function renderHist() {
    var el = document.getElementById("rh-hist"), s = S(); if (!el || !s) return;
    var title = '<div class="sib-row-between"><h3 class="sib-h3">' + s.pick("Historia wyniku „Atrakcyjność wyceny”", "History of the “Valuation appeal” score") + '</h3><span class="sib-tag">' + s.pick("ta sama metoda co dziś", "same method as today") + "</span></div>";
    if (X.histErr) { el.innerHTML = title + '<p class="sib-note">' + s.pick("Historia pojawi się po pierwszym przeliczeniu serii Puell i Fear & Greed przez serwer (aktualizacja co godzinę).", "History will appear after the server first computes the Puell and Fear & Greed series (hourly update).") + "</p>"; return; }
    if (!X.hist) { el.innerHTML = title + '<div class="rh-box sib-skel"></div>'; return; }
    var H = X.hist, f = function (x) { return x == null ? "—" : (x > 0 ? "+" : x < 0 ? "−" : "±") + s.nf(Math.abs(x), 0); };
    var snaps = (X.daily && X.daily.days) || [], rs = snaps.map(function (sn) { var e = evalSnap(sn); return { t: Date.parse(sn.d), d: sn.d, r: e.r.score }; });
    var last = H[H.length - 1], live = s.evalAt(null).o.score;
    el.innerHTML = title +
      '<p class="sib-small">' + s.pick("Każdy punkt policzono tylko z danych dostępnych tamtego dnia (cena dzienna Bitstamp, ATH do tego dnia, Puell Multiple – szacunek własny z ceny i harmonogramu emisji, Fear & Greed z alternative.me). Historia jest przeliczona według metodologii 1.1, a nie zapisana w przeszłości. Dzisiejszy wynik na żywo: ", "Each point uses only data available that day (Bitstamp daily close, ATH to date, Puell Multiple – own estimate from price and issuance schedule, Fear & Greed from alternative.me). History is recalculated with methodology 1.1, not recorded at the time. Today's live score: ") + "<b>" + (live == null ? "—" : live + "/100") + "</b>.</p>" +
      '<div class="rh-chg">' + [[1, s.pick("od poprzedniego dnia", "since previous day")], [7, s.pick("7 dni", "7 days")], [30, s.pick("30 dni", "30 days")], [90, s.pick("90 dni", "90 days")]].map(function (x) { return "<div><b>" + f(changeAt(H, "o", x[0])) + "</b><span>" + x[1] + "</span></div>"; }).join("") + "</div>" +
      '<div class="rh-tabs" role="group" aria-label="' + s.pick("Zakres", "Range") + '">' + [[90, "90D"], [365, s.pick("1 rok", "1Y")], [1460, s.pick("4 lata", "4Y")], [0, s.pick("Od 2018", "Since 2018")]].map(function (x) { return '<button type="button" data-rh="' + x[0] + '" aria-pressed="' + (X.range === x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>" +
      '<div class="rh-box"><canvas id="rh-canvas" role="img" aria-label="' + s.esc(s.pick("Wykres historii wyniku atrakcyjności wyceny; ostatni odczyt ", "Chart of the valuation appeal score; latest ") + (last.o == null ? "—" : last.o) + '/100"') + '></canvas></div>' +
      '<p class="sib-small">' + s.pick("Wynik ryzyka (stopy Fed, inflacja, trend ceny, Strategy) nie ma wiarygodnej historii – część jego danych wpisujemy ręcznie. Zapisujemy go codziennie od ", "The risk score (Fed rates, inflation, price trend, Strategy) has no reliable history – part of its data is entered manually. We record it daily since ") + (snaps[0] ? s.dfmt(snaps[0].d) : "—") + s.pick("; zebrane odczyty: ", "; readings so far: ") + rs.filter(function (x) { return x.r != null; }).length + ". " + s.pick("Wynik nie jest prawdopodobieństwem wzrostu ani sygnałem kupna.", "The score is not a probability of a rise or a buy signal.") + "</p>";
    el.insertAdjacentHTML("beforeend", clockHtml(H));
    drawChart(H, rs);
  }
  function drawChart(H, rs) {
    var s = S(), cv = document.getElementById("rh-canvas"); if (!cv || !window.Chart) return;
    var from = X.range ? Date.now() - X.range * DAY : 0, step = X.range && X.range <= 365 ? 1 : 7;
    var pts = H.filter(function (x, i) { return x.t >= from && (i % step === 0 || i === H.length - 1); }).map(function (x) { return { x: x.t, y: x.o, p: x.p }; });
    var rpts = rs.filter(function (x) { return x.t >= from && x.r != null; }).map(function (x) { return { x: x.t, y: x.r }; });
    if (X.chart) X.chart.destroy();
    var en = s.L() === "en";
    X.chart = new Chart(cv, {
      type: "line",
      data: { datasets: [
        { label: s.pick("Atrakcyjność wyceny (0–100)", "Valuation appeal (0–100)"), data: pts, borderColor: "#FF7029", backgroundColor: "rgba(255,112,41,.10)", fill: true, pointRadius: 0, borderWidth: 2, tension: .15, spanGaps: false },
        { label: s.pick("Ryzyko (zapis dzienny)", "Risk (daily record)"), data: rpts, borderColor: "#A1A1AA", borderDash: [5, 4], pointRadius: rpts.length < 30 ? 3 : 0, borderWidth: 1.5, hidden: !rpts.length }
      ] },
      options: { responsive: true, maintainAspectRatio: false, animation: false, parsing: false, interaction: { mode: "nearest", axis: "x", intersect: false },
        scales: { x: { type: "linear", min: pts.length ? pts[0].x : undefined, max: pts.length ? Math.max(pts[pts.length - 1].x, rpts.length ? rpts[rpts.length - 1].x : 0) : undefined, ticks: { color: "#A1A1AA", maxTicksLimit: 6, callback: function (v) { return new Date(v).toLocaleDateString(en ? "en-GB" : "pl-PL", { month: "short", year: "2-digit" }); } }, grid: { color: "rgba(255,255,255,.05)" } },
                  y: { min: 0, max: 100, ticks: { color: "#A1A1AA", stepSize: 25 }, grid: { color: "rgba(255,255,255,.06)" } } },
        plugins: { legend: { labels: { color: "#FAFAFA", boxWidth: 14 } },
          tooltip: { callbacks: { title: function (it) { return new Date(it[0].parsed.x).toLocaleDateString(en ? "en-GB" : "pl-PL", { day: "numeric", month: "short", year: "numeric" }); },
            label: function (it) { var r = it.raw; return it.dataset.label + ": " + (r.y == null ? "—" : r.y) + (r.p ? " · BTC " + s.money(r.p, "USD") : ""); } } } } }
    });
  }
  function loadHist() {
    if (X.busy || X.hist || X.histErr) return; X.busy = true;
    var s = S(); s.ensureCyc();
    var wait = function (n) { return new Promise(function (res) { (function poll() { if ((s.CYC.hist && window.Chart) || n-- <= 0) res(); else setTimeout(poll, 250); })(); }); };
    Promise.all([get("metrics_hist.json"), wait(80)]).then(function (r) {
      X.mh = r[0];
      if (!X.mh || !X.mh.d0 || !X.mh.fng || !s.CYC.hist) throw new Error("brak serii");
      var t0 = performance.now(); X.hist = reconstruct(); X.ms = Math.round(performance.now() - t0);
      if (!X.hist || !X.hist.length) throw new Error("pusto");
    }).catch(function () { X.histErr = true; }).then(function () { X.busy = false; renderHist(); });
  }

  /* ---------- centrum statusu danych ---------- */
  var DM = null;
  function statusHtml() {
    var s = S(), d = X.status, live = s.S.st, at = Date.now();
    if (!d) return '<p class="sib-muted">' + s.pick("Ładowanie statusu…", "Loading status…") + "</p>";
    var rows = d.sources.map(function (r) {
      var age = r.last_ok ? (at - Date.parse(r.last_ok.length === 10 ? r.last_ok + "T12:00:00Z" : r.last_ok)) / DAY : null;
      var max = { price: 0.125, fng: 2, fx: 4, chain: 1, history: 2, news: 0.25, videos: 0.25 }[r.id];
      var lim = max != null ? max : ({ fedTrend: 60, cpi: 45, strategyAvgCost: 30 }[r.id] || 14) + 1;
      var st = !r.ok ? "err" : age != null && age <= lim ? "ok" : "st";
      return Object.assign({}, r, { st: st, ageNow: age });
    });
    var n = { ok: 0, st: 0, err: 0 }; rows.forEach(function (r) { n[r.st]++; });
    var grp = { market: s.pick("Rynek (automatycznie)", "Market (automatic)"), auto: s.pick("Wskaźniki on-chain i makro (automatycznie)", "On-chain & macro indicators (automatic)"), manual: s.pick("Wskaźniki wpisywane ręcznie", "Manually entered indicators"), content: s.pick("Treści", "Content") };
    var ageTxt = function (a) { return a == null ? "—" : a < 1 / 24 ? s.pick("< 1 godz.", "< 1 h") : a < 1 ? s.nf(a * 24, 0) + s.pick(" godz.", " h") : s.nf(a, 0) + s.pick(" dni", " days"); };
    var lab = { ok: s.pick("aktualne", "fresh"), st: s.pick("nieaktualne", "stale"), err: s.pick("błąd / brak", "error / missing") };
    var html = '<h3 class="sib-h3" id="ds-title">' + s.pick("Status danych", "Data status") + "</h3>" +
      '<div class="ds-sum"><span><i class="ds-dot ds-ok"></i> ' + n.ok + " " + lab.ok + '</span><span><i class="ds-dot ds-st"></i> ' + n.st + " " + lab.st + '</span><span><i class="ds-dot ds-err"></i> ' + n.err + " " + lab.err + "</span></div>" +
      '<p class="sib-small">' + s.pick("Nieaktualny odczyt nie jest liczony do wyników 0–100 – zamiast niego pokazujemy „brak odczytu”. Nie podstawiamy zer ani wartości zastępczych. Plik statusu: ", "Stale readings are excluded from the 0–100 scores – we show “no reading” instead. No zeros or placeholder values. Status file: ") + s.ago(d.generated) + ".</p>";
    ["market", "auto", "manual", "content"].forEach(function (g) {
      var rr = rows.filter(function (r) { return r.group === g; }); if (!rr.length) return;
      html += '<p class="ds-g">' + grp[g] + '</p><table class="ds-tab"><thead><tr><th>' + s.pick("Stan", "State") + "</th><th>" + s.pick("Dane", "Data") + "</th><th>" + s.pick("Ostatni odczyt", "Last reading") + "</th><th>" + s.pick("Wiek", "Age") + "</th></tr></thead><tbody>" +
        rr.map(function (r) { return '<tr><td><i class="ds-dot ds-' + r.st + '" aria-hidden="true"></i> ' + lab[r.st] + "</td><td>" + s.esc(r.label) + (r.source && /^https?:/.test(r.source) ? ' · <a href="' + s.esc(r.source) + '" target="_blank" rel="noopener nofollow">' + s.pick("źródło", "source") + "</a>" : "") + (r.error ? '<div class="sib-small sib-warn">' + s.esc(String(r.error).slice(0, 140)) + "</div>" : "") + "</td><td>" + (r.last_ok ? s.dfmt(r.last_ok) : "—") + "</td><td>" + ageTxt(r.ageNow) + "</td></tr>"; }).join("") + "</tbody></table>";
    });
    var errs = d.auto_errors || {}; if (Object.keys(errs).length) html += '<p class="sib-small sib-warn">' + s.pick("Ostatnie błędy pobierania: ", "Latest fetch errors: ") + s.esc(Object.keys(errs).join(", ")) + "</p>";
    if (live && live.market && live.market.price) html += '<p class="sib-small">' + s.pick("Cena na stronie: ", "Price on the page: ") + s.ago(live.market.price.at) + s.pick(" (odświeżana co godzinę przez serwer).", " (refreshed hourly by the server).") + "</p>";
    return html;
  }
  function openStatus() {
    var s = S(); if (!s) return;
    if (!DM) {
      DM = document.createElement("div"); DM.className = "sib-modal"; DM.hidden = true; DM.setAttribute("role", "dialog"); DM.setAttribute("aria-modal", "true"); DM.setAttribute("aria-labelledby", "ds-title");
      DM.innerHTML = '<div class="sib-sheet"><button type="button" class="sib-x" data-ds-close aria-label="' + s.pick("Zamknij", "Close") + '">×</button><div id="ds-body"></div></div>';
      document.getElementById("sib-app").appendChild(DM);
      DM.addEventListener("click", function (e) { if (e.target === DM || e.target.closest("[data-ds-close]")) closeStatus(); });
      DM.addEventListener("keydown", function (e) { if (e.key === "Escape") closeStatus(); });
    }
    DM._last = document.activeElement; DM.hidden = false; document.getElementById("ds-body").innerHTML = statusHtml();
    DM.querySelector("[data-ds-close]").focus();
    if (window.SIB_FEEDBACK) SIB_FEEDBACK.track("status_open");
    get("data_status.json").then(function (j) { X.status = j; if (!DM.hidden) document.getElementById("ds-body").innerHTML = statusHtml(); }).catch(function () {
      if (!DM.hidden) document.getElementById("ds-body").innerHTML = '<p class="sib-warn">' + s.pick("Nie udało się pobrać pliku statusu. Sprawdź połączenie.", "Could not load the status file. Check your connection.") + "</p>";
    });
  }
  function closeStatus() { if (DM && !DM.hidden) { DM.hidden = true; if (DM._last && DM._last.focus) DM._last.focus(); } }

  /* ---------- podpięcie ---------- */
  var loadedOnce = false;
  function onRender() {
    banner(); renderBrief(); renderCalendar(); renderHist();
    if (loadedOnce) return; loadedOnce = true;
    Promise.all([get("daily.json").catch(function () { return { days: [], err: true }; }), get("events.json").catch(function () { return null; })]).then(function (r) {
      X.daily = r[0]; X.events = r[1]; renderBrief(); renderCalendar();
    });
    var hc = document.getElementById("rh-hist");
    if (hc && "IntersectionObserver" in window) { var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); loadHist(); } }, { rootMargin: "600px 0px" }); io.observe(hc); }
    else loadHist();
  }
  document.addEventListener("sib:render", onRender);
  if (window.SIB) onRender();
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("[data-status-open]")) { e.preventDefault(); openStatus(); return; }
    var b = e.target.closest && e.target.closest("[data-rh]"); if (b) { X.range = +b.getAttribute("data-rh"); renderHist(); }
  });
  if (location.hash === "#status") setTimeout(openStatus, 900);
})();
