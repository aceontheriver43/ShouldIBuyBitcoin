/* Should I Buy Bitcoin? – „Trafność ekspertów” na stronie Premium.
   Raport przychodzi z bazy (expert_report w supabase/trafnosc.sql) i dostaje go tylko konto z aktywnym Premium. Oceny liczy nowa/scripts/build_track.py. */
(function () {
  "use strict";
  var root = document.getElementById("sib-app"), box = document.getElementById("sib-track"); if (!root || !box) return;
  var R = null, err = "", busy = false, tab = "", yr = 0;
  var en = function () { return root.getAttribute("data-lang") === "en"; }, T = function (pl, e) { return en() ? e : pl; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
  var href = function (u) { return /^https:\/\//.test(u || "") ? esc(u) : "#"; };
  var day = function (s) { return new Date(s + "T12:00:00Z").toLocaleDateString(en() ? "en-GB" : "pl-PL", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }); };
  var usd = function (n) { return en() ? "$" + Number(n).toLocaleString("en-GB") : String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, "\u00a0") + "\u00a0USD"; };
  var two = function (o) { return o ? T(o.pl, o.en) : ""; };
  var ST = { hit: ["Trafiona", "Hit"], part: ["Częściowo", "Partly"], miss: ["Nietrafiona", "Missed"], open: ["Czeka na termin", "Pending"], none: ["Bez oceny", "Not scored"] };
  var WHY = { possible: ["Autor mówił o możliwym scenariuszu, nie o prognozie.", "The author described a possible scenario, not a forecast."], undated: ["Brak terminu, więc nie da się uczciwie ocenić.", "No deadline, so it cannot be scored fairly."], conditional: ["Zdanie zależało od warunku.", "The statement depended on a condition."], vague: ["Zbyt ogólne: brak konkretnej ceny albo jasnego terminu.", "Too general: no specific price or clear date."] };
  var FL = { outlet: ["Słowa redakcji, która streszcza autora, a nie dosłowny cytat.", "The outlet’s summary of the author, not a verbatim quote."], video: ["Streszczenie z zapisu filmu, a nie dosłowny cytat.", "Summary from a transcript of the video, not a verbatim quote."] };
  var PX = { reached: ["Poziom osiągnięty", "Level reached"], max: ["Najwyższe zamknięcie w tym czasie", "Highest close in the period"], min: ["Najniższe zamknięcie w tym czasie", "Lowest close in the period"], on: ["Cena w terminie", "Price at the deadline"], now: ["Cena w dniu raportu", "Price on the report date"], top: ["Szczyt cyklu", "Cycle top"], low: ["Dołek", "Low"] };
  var L = function (m, k) { return m[k] ? T(m[k][0], m[k][1]) : ""; };

  function mine() { try { var f = JSON.parse(localStorage.getItem("sib:wp:v1")).follow; return Array.isArray(f) ? f : []; } catch (e) { return []; } }
  var yof = function (r) { return +r.date.slice(0, 4); }, KS = ["hit", "part", "miss", "open", "none"];
  function years() { var a = [], y = R.from_year || +R.as_of.slice(0, 4), z = +R.as_of.slice(0, 4); for (; y <= z; y++) a.push(y); return a; }
  function count(rows) { var n = { hit: 0, part: 0, miss: 0, open: 0, none: 0 }; rows.forEach(function (r) { n[r.st]++; }); return n; }
  var inYr = function (e) { return yr ? e.rows.filter(function (r) { return yof(r) === yr; }) : e.rows; };
  function byYear(e) {
    var old = e.rows.map(yof).filter(function (y, i, a) { return y < years()[0] && a.indexOf(y) === i; });
    return (yr ? [yr] : years().concat(old).sort(function (a, b) { return b - a; })).map(function (y) {
      var x = e.rows.filter(function (r) { return yof(r) === y; });
      return '<h4 class="tr-y">' + y + "</h4>" + (x.length ? '<ul class="tr-list">' + x.map(row).join("") + "</ul>" : '<p class="tr-gap">' + T("Nie znaleźliśmy wypowiedzi z datą i źródłem.", "We found no statement with a date and a source.") + "</p>");
    }).join("");
  }
  function row(r) {
    var fact = r.px ? L(PX, r.pl) + (r.st === "open" && r.pl !== "now" ? T(" (do tej pory)", " (so far)") : "") + ": <b>" + usd(r.px) + "</b>, " + day(r.pd) : "";
    return '<li class="tr-row"><div class="tr-top"><time datetime="' + esc(r.date) + '">' + day(r.date) + '</time><span class="tr-st tr-' + esc(r.st) + '">' + L(ST, r.st) + "</span></div>" +
      '<p class="tr-claim">' + esc(two(r.claim)) + "</p>" +
      (r.quote ? "<blockquote>„" + esc(r.quote) + "”</blockquote>" : "") +
      (r.st === "none" ? '<p class="tr-fact">' + L(WHY, r.why) + "</p>" : fact || r.until ? '<p class="tr-fact">' + fact + (r.st === "open" && r.until ? (fact ? "<br>" : "") + T("Termin mija ", "Deadline: ") + day(r.until) : "") + "</p>" : "") +
      (r.note || r.flag ? '<p class="tr-note">' + [L(FL, r.flag), esc(two(r.note))].filter(Boolean).join(" ") + "</p>" : "") +
      '<p class="tr-src">' + T("Źródło: ", "Source: ") + '<a href="' + href(r.src.url) + '" target="_blank" rel="noopener nofollow">' + esc(r.src.name) + " ↗</a></p></li>";
  }
  function cover(e) {
    var no = years().filter(function (y) { return !e.rows.some(function (r) { return yof(r) === y; }); });
    return no.length ? '<span class="tr-no">' + T("Brak źródeł z lat: ", "No sources from: ") + no.join(", ") + "</span>" : '<span class="tr-no">' + T("Są źródła z każdego roku", "Sources from every year") + "</span>";
  }
  function card(e) {
    var rows = inYr(e), n = yr ? count(rows) : e.n, chips = KS.filter(function (k) { return n[k]; }).map(function (k) { return '<span class="tr-st tr-' + k + '">' + L(ST, k) + ": " + n[k] + "</span>"; }).join("");
    var sum = yr ? (rows.length ? T("Wypowiedzi: ", "Statements: ") + rows.length : T("Brak źródeł z " + yr + " r.", "No sources from " + yr)) : e.enough ? "<b>" + T(n.hit + " z " + e.done + " trafionych", n.hit + " of " + e.done + " hit") + "</b>"
      : e.rows.length ? T("Za mało danych na wynik", "Too little data for a score") : T("Brak prognoz do oceny", "No forecasts to score");
    return '<details class="tr-card"><summary><span class="tr-name">' + esc(e.name) + '</span><span class="tr-sum' + (e.enough ? " ok" : "") + '">' + sum + "</span>" + (chips ? '<span class="tr-chips">' + chips + "</span>" : "") + (yr || !e.rows.length ? "" : cover(e)) + "</summary>" +
      (e.note ? '<p class="tr-note">' + esc(two(e.note)) + "</p>" : "") + (e.rows.length ? byYear(e) : "") + "</details>";
  }
  function rules() {
    var li = function (pl, e) { return "<li>" + T(pl, e) + "</li>"; };
    return '<details class="tr-card tr-rules"><summary><span class="tr-name">' + T("Jak oceniamy", "How we score") + "</span></summary><ul>" +
      li("Zasady są takie same dla wszystkich. Ocenę liczy program z dziennych cen zamknięcia Bitstamp (00:00 UTC), a nie redakcja.", "The rules are the same for everyone. A program scores forecasts on Bitstamp daily closes (00:00 UTC), not the editors.") +
      li("Bierzemy publiczne wypowiedzi z datą, linkiem i konkretną ceną, kierunkiem albo terminem, od 2021 roku, czyli od poprzedniego szczytu i bessy. Jeśli z danego roku nic nie znaleźliśmy, piszemy to wprost.", "We take public statements with a date, a link and a specific price, direction or deadline, from 2021 on, that is from the previous top and bear market. If we found nothing for a year, we say so.") +
      li("Trafiona: poziom lub termin się sprawdził. Częściowo: do ceny zabrakło najwyżej 10% albo termin szczytu lub dołka minął się o najwyżej 31 dni.", "Hit: the level or date came true. Partly: the price fell short by at most 10%, or the top or low was at most 31 days off.") +
      li("Cena na konkretny dzień: trafiona przy błędzie do 10%, częściowo do 25%. Przy przedziale liczy się bliższa granica.", "A price for a set day: hit within 10%, partly within 25%. For a range, the nearer edge counts.") +
      li("Szczyt lub dołek uznajemy za ustalony po 180 dniach bez nowego. Wcześniej prognoza czeka, chyba że cena już ją obaliła albo potwierdziła.", "A top or low counts as settled after 180 days without a new one. Until then a forecast is pending, unless the price has already proved it right or wrong.") +
      li("Nie oceniamy zdań bez terminu, warunkowych, zbyt ogólnych i takich, w których autor mówi tylko, że coś jest możliwe.", "We do not score statements that have no deadline, are conditional, are too general, or only say something is possible.") +
      li("Wynik pokazujemy dopiero od " + R.min + " rozstrzygniętych prognoz. Powtórzoną prognozę liczymy raz.", "We show a score only from " + R.min + " resolved forecasts. A repeated forecast counts once.") + "</ul></details>";
  }
  function paint() {
    if (busy && !R) { box.innerHTML = '<p class="sib-muted">' + T("Wczytuję raport…", "Loading the report…") + "</p>"; return; }
    if (!R) {
      if (!err) return;
      box.innerHTML = err === "premium_required"
        ? '<div class="pr-pass"><b>' + T("Ten raport jest tylko dla Premium", "This report is for Premium only") + "</b><p>" + T("Twoje testowe Premium już się skończyło albo jeszcze się nie zaczęło.", "Your test Premium has ended or has not started yet.") + "</p></div>"
        : '<div class="pr-pass"><b>' + T("Nie udało się wczytać raportu", "We could not load the report") + '</b><p><button type="button" class="sib-btn sib-ghost" data-tr="again">' + T("Spróbuj ponownie", "Try again") + "</button></p></div>";
      return;
    }
    var f = mine(), my = R.experts.filter(function (e) { return f.indexOf(e.key) >= 0; });
    if (!tab || (tab === "my" && !my.length)) tab = my.length ? "my" : "all";
    var opened = Array.prototype.map.call(box.querySelectorAll("details[open] .tr-name"), function (x) { return x.textContent; });
    var list = tab === "my" ? my : R.experts, sum = count([].concat.apply([], list.map(inYr)));
    var tb = function (k, l, n) { return '<button type="button" class="sib-chip' + (tab === k ? " on" : "") + '" data-tr="' + k + '" aria-pressed="' + (tab === k) + '"' + (n ? "" : " disabled") + ">" + l + " (" + n + ")</button>"; };
    var yb = function (y, l) { return '<button type="button" class="sib-chip' + (yr === y ? " on" : "") + '" data-yr="' + y + '" aria-pressed="' + (yr === y) + '">' + l + "</button>"; };
    var kpi = function (n, l) { return "<div><b>" + n + "</b><span>" + l + "</span></div>"; };
    var group = function (rg, h) { var x = list.filter(function (e) { return e.region === rg; }); return x.length ? '<h3 class="tr-h">' + h + "</h3>" + x.map(card).join("") : ""; };
    box.innerHTML = '<p class="tr-meta">' + T("Stan na ", "As of ") + day(R.as_of) + T(". Następny raport: ", ". Next report: ") + day(R.next) + T(", potem co 6 miesięcy.", ", then every 6 months.") + "</p>" +
      '<div class="tr-kpis">' + kpi(sum.hit, T("trafione", "hit")) + kpi(sum.part, T("częściowo", "partly")) + kpi(sum.miss, T("nietrafione", "missed")) + kpi(sum.open, T("czekają na termin", "pending")) + "</div>" +
      '<p class="tr-warn">' + T("To nie jest pełna historia ani ranking. Prognozy zebraliśmy z artykułów i zapisów filmów, a media chętniej cytują głośne liczby. Dawna trafność nie mówi, kto będzie miał rację następnym razem.", "This is neither a full record nor a ranking. We collected the forecasts from articles and video transcripts, and the media prefer bold numbers. Past accuracy does not tell you who will be right next time.") + "</p>" +
      '<div class="sib-chips">' + tb("my", T("Twoi eksperci", "Your experts"), my.length) + tb("all", T("Wszyscy", "All"), R.experts.length) + "</div>" +
      '<div class="sib-chips" role="group" aria-label="' + T("Rok wypowiedzi", "Year of the statement") + '">' + yb(0, T("Wszystkie lata", "All years")) + years().map(function (y) { return yb(y, y); }).join("") + "</div>" +
      group("pl", T("Polska", "Poland")) + group("global", T("Świat", "World")) + rules() +
      (R.unchecked.length ? '<p class="tr-note">' + T("Jeszcze niesprawdzeni: ", "Not checked yet: ") + esc(R.unchecked.join(", ")) + ".</p>" : "") +
      '<p class="tr-note">' + T("Cytat jest niedokładny albo brakuje ważnej prognozy? ", "Is a quote inaccurate, or is an important forecast missing? ") + '<a href="#opinia" data-feedback>' + T("Napisz do nas", "Tell us") + "</a>.</p>";
    Array.prototype.forEach.call(box.querySelectorAll("details"), function (d) { if (opened.indexOf(d.querySelector(".tr-name").textContent) >= 0) d.open = true; });
  }
  function load() {
    if (busy || R) return;
    busy = true; err = ""; paint();
    Promise.resolve().then(function () { return window.SIB_ACC.rpc("expert_report"); }).then(function (j) { if (!j || !Array.isArray(j.experts)) throw "empty"; R = j; })
      .catch(function (c) { err = typeof c === "string" ? c : "net"; }).then(function () { busy = false; paint(); });
  }
  box.addEventListener("click", function (e) {
    var b = e.target.closest("[data-tr],[data-yr]"); if (!b) return;
    if (b.dataset.yr) { yr = +b.dataset.yr; paint(); b = box.querySelector('[data-yr="' + yr + '"]'); if (b) b.focus(); return; }
    if (b.dataset.tr === "again") return load();
    tab = b.dataset.tr; paint(); var n = box.querySelector('[data-tr="' + tab + '"]'); if (n) n.focus();
  });
  document.addEventListener("sib:unlock", load);
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ["data-lang"] });
})();
