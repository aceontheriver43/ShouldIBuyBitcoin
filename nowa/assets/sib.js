/* Should I Buy Bitcoin? – one-page (wtyczka WordPress). Bez frameworków i bez AI.
   Dane użytkownika (portfel, wybór ekspertów, preferencje) wyłącznie w localStorage tej przeglądarki. */
(function () {
  "use strict";
  var CFG = window.SIB_CFG || {};
  var root = document.getElementById("sib-app");
  if (!root) return;
  var $ = function (s, el) { return (el || root).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var DAY = 864e5;
  /* adres REST działa przy „ładnych” bezpośrednich odnośnikach i przy ?rest_route= */
  var api = function (path, q) { var u = (CFG.rest || "/wp-json/sib/v1/") + path; return q ? u + (u.indexOf("?") >= 0 ? "&" : "?") + q : u; };
  /* wersja statyczna (GitHub Pages): brak serwera – dane z pliku state.json, kursy prosto z NBP, bez zapisów e-mail */
  var STATIC = CFG.mode === "static";
  async function fxOn(code, date) {
    if (!STATIC) return getJSON(api("fx", "code=" + code + "&date=" + date));
    var from = new Date(Date.parse(date) - 10 * 864e5).toISOString().slice(0, 10);
    var j = await getJSON("https://api.nbp.pl/api/exchangerates/rates/A/" + code + "/" + from + "/" + date + "/?format=json");
    var last = j.rates[j.rates.length - 1]; return { code: code, mid: last.mid, date: last.effectiveDate };
  }

  /* ================= dane użytkownika ================= */
  var UKEY = "sib:wp:v1";
  var DEF = { v: 1, onboarded: false, lang: null, cur: "PLN", exp: null, bought: null, budget: null, goal: null, follow: null, custom: [], tx: [], manual: {}, hints: {} };
  var U = (function () { try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(UKEY)) || {}); } catch (e) { return Object.assign({}, DEF); } })();
  var storageOk = true;
  function saveU() { try { localStorage.setItem(UKEY, JSON.stringify(U)); storageOk = true; } catch (e) { storageOk = false; } }
  if (!U.lang) U.lang = (navigator.language || "pl").slice(0, 2) === "pl" ? "pl" : (navigator.language ? "en" : "pl");

  /* ================= tłumaczenia ================= */
  var TR = {
    pl: {
      tagline: "Mniej szumu. Mądrzejsze decyzje.", skip: "Przejdź do treści", nav_start: "Start", nav_market: "Rynek", nav_pf: "Mój portfel", nav_cycles: "Cykle i historia", nav_experts: "Moi eksperci", nav_macro: "Makro", nav_academy: "Akademia", nav_sim: "Symulator", nav_app: "Aplikacja",
      loading: "Ładowanie danych…", guide_open: "Krótki samouczek (1 min)", guide_again: "Samouczek od nowa", disc: "Materiał edukacyjny. Nie jest poradą inwestycyjną ani rekomendacją. Kryptoaktywa wiążą się z wysokim ryzykiem utraty środków.",
      market_h: "Rynek", market_em: "prostymi słowami", details: "Pokaż szczegóły", pf_h: "Mój", pf_em: "portfel", pf_lead: "Dane zapisują się tylko w tej przeglądarce. Nie wysyłamy ich na serwer i nie mamy kont.",
      cyc_h: "Cykle", cyc_em: "i historia", cyc_lead: "Jak wyglądały poprzednie hossy i bessy. Kilka cykli to mała próba, więc historia nie musi się powtórzyć.",
      ex_h: "Moi", ex_em: "eksperci", ex_lead: "Sam wybierasz, kogo obserwujesz. Pokazujemy najnowsze filmy i opisane ręcznie stanowiska z datą i linkiem. Opinie nie wpływają na wyniki matematyczne.",
      mac_h: "Makro", mac_em: "i cykl 18-letni", mac_lead: "Stopy procentowe, inflacja, kredyt i przepływy ETF. Cykl 18-letni to hipoteza, nie kalendarz kryzysu.",
      ac_h: "Akademia", ac_em: "bez żargonu", sim_h: "Symulator", sim_em: "„co jeśli”", sim_lead: "Policz zakupy w częściach, prowizje, kurs walut, hipotetyczny podatek i roczny zwrot (CAGR). Pokazujemy też scenariusze straty.",
      wl_email: "Adres e-mail", wl_ph: "twoj@email.pl", wl_btn: "Zapisz mnie", privacy: "Polityka prywatności", wl_info: "Jeden wymagany adres e-mail. Bez karty, konta i danych inwestycyjnych. Napiszemy wyłącznie o starcie aplikacji.",
      inst_h: "Dodaj stronę do ekranu telefonu", inst_txt: "Android (Chrome): menu ⋮ → Zainstaluj aplikację. iPhone (Safari): Udostępnij → Do ekranu początkowego.", inst_btn: "Zainstaluj teraz",
      foot_src: "Dane: alternative.me (cena, Fear & Greed), NBP (kursy walut), YouTube RSS (filmy). Wskaźniki on-chain i makro wpisywane ręcznie, zawsze z datą i źródłem.",
      skip_btn: "Pomiń", back: "Wstecz", next: "Dalej", done: "Gotowe",
      wl_sending: "Wysyłam…", wl_bad: "Podaj poprawny adres e-mail.", wl_consent: "Zaznacz zgodę, abyśmy mogli napisać o starcie aplikacji.", wl_fail: "Nie udało się wysłać. Sprawdź połączenie i spróbuj ponownie.",
      msg_confirmed: "Dziękujemy! Adres potwierdzony. Jesteś na liście oczekujących.", msg_already: "Ten adres był już potwierdzony.", msg_expired: "Link wygasł. Zapisz się ponownie, wyślemy nowy.", msg_invalid: "Link jest nieprawidłowy.", msg_removed: "Twój adres został usunięty z listy.", msg_saved: "Dziękujemy! Sprawdź skrzynkę e-mail.",
      price: "Cena BTC", h24: "w 24 h", ath: "Najwyższa cena (ATH)", from_ath: "Od szczytu", days_ath: "Dni od szczytu", fg: "Nastroje (Fear & Greed)", updated: "Aktualizacja", stale: "NIEAKTUALNE", nodata: "brak danych",
      opp: "Atrakcyjność historyczna", risk: "Ryzyko względne", withheld: "Wynik wstrzymany: za mało aktualnych danych", completeness: "Pokrycie danych", experimental: "eksperymentalny",
      score_note: "Wyniki 0–100 to porównanie z historią według jawnych reguł, a nie prawdopodobieństwo zysku. Wysoka atrakcyjność nie oznacza „kupuj”.",
      bottom_h: "Warunki dawnych dołków", top_h: "Warunki przegrzania i szczytu", met: "spełniony", near: "blisko", notmet: "niespełniony", unknown: "brak danych",
      pf_empty: "Portfel jest pusty. Dodaj pierwszą transakcję albo zostaw puste, jeśli jeszcze nie inwestujesz.",
      exp_follow: "Obserwowani", exp_suggest: "Proponowani", exp_add: "Dodaj własne źródło", videos: "Najnowsze filmy", notes: "Notatki redakcyjne", track: "Jak trafne były dawne prognozy?",
      search: "Szukaj hasła…", faq: "Pytania i odpowiedzi", security: "Bezpieczeństwo",
      lang_btn: "EN"
    },
    en: {
      tagline: "Less noise. Smarter decisions.", skip: "Skip to content", nav_start: "Start", nav_market: "Market", nav_pf: "My portfolio", nav_cycles: "Cycles & history", nav_experts: "My experts", nav_macro: "Macro", nav_academy: "Academy", nav_sim: "Simulator", nav_app: "App",
      loading: "Loading data…", guide_open: "Quick tour (1 min)", guide_again: "Restart the tour", disc: "Educational material. Not investment advice or a recommendation. Crypto-assets carry a high risk of losing money.",
      market_h: "Market", market_em: "in plain words", details: "Show details", pf_h: "My", pf_em: "portfolio", pf_lead: "Data is stored only in this browser. We do not send it to a server and there are no accounts.",
      cyc_h: "Cycles", cyc_em: "and history", cyc_lead: "How past bull and bear markets looked. A few cycles are a small sample, so history may not repeat.",
      ex_h: "My", ex_em: "experts", ex_lead: "You choose whom to follow. We show the latest videos and hand-written stances with a date and link. Opinions do not affect the mathematical scores.",
      mac_h: "Macro", mac_em: "and the 18-year cycle", mac_lead: "Interest rates, inflation, credit and ETF flows. The 18-year cycle is a hypothesis, not a crisis calendar.",
      ac_h: "Academy", ac_em: "without jargon", sim_h: "Simulator", sim_em: "“what if”", sim_lead: "Model buying in parts, fees, FX, hypothetical tax and annual return (CAGR). Loss scenarios included.",
      wl_email: "E-mail address", wl_ph: "you@email.com", wl_btn: "Join the waitlist", privacy: "Privacy policy", wl_info: "One required e-mail address. No card, account or investment data. We will only write about the app launch.",
      inst_h: "Add this site to your phone", inst_txt: "Android (Chrome): menu ⋮ → Install app. iPhone (Safari): Share → Add to Home Screen.", inst_btn: "Install now",
      foot_src: "Data: alternative.me (price, Fear & Greed), NBP (FX rates), YouTube RSS (videos). On-chain and macro readings are entered manually, always with a date and source.",
      skip_btn: "Skip", back: "Back", next: "Next", done: "Done",
      wl_sending: "Sending…", wl_bad: "Please enter a valid e-mail address.", wl_consent: "Please tick the consent box.", wl_fail: "Sending failed. Check your connection and try again.",
      msg_confirmed: "Thank you! Your address is confirmed. You are on the waitlist.", msg_already: "This address was already confirmed.", msg_expired: "The link has expired. Sign up again and we will send a new one.", msg_invalid: "The link is invalid.", msg_removed: "Your address has been removed from the list.", msg_saved: "Thank you! Check your inbox.",
      price: "BTC price", h24: "in 24 h", ath: "All-time high (ATH)", from_ath: "From the top", days_ath: "Days since the top", fg: "Sentiment (Fear & Greed)", updated: "Updated", stale: "STALE", nodata: "no data",
      opp: "Historical opportunity", risk: "Relative risk", withheld: "Score withheld: not enough fresh data", completeness: "Data coverage", experimental: "experimental",
      score_note: "0–100 scores compare today with history using published rules; they are not a probability of profit. High opportunity does not mean “buy”.",
      bottom_h: "Conditions of past bottoms", top_h: "Overheating and top conditions", met: "met", near: "close", notmet: "not met", unknown: "no data",
      pf_empty: "Your portfolio is empty. Add your first transaction, or leave it empty if you are not investing yet.",
      exp_follow: "Following", exp_suggest: "Suggested", exp_add: "Add your own source", videos: "Latest videos", notes: "Editorial notes", track: "How accurate were past forecasts?",
      search: "Search terms…", faq: "Questions and answers", security: "Security",
      lang_btn: "PL"
    }
  };
  var L = function () { return U.lang === "en" ? "en" : "pl"; };
  var t = function (k) { return (TR[L()][k] != null ? TR[L()][k] : TR.pl[k]) || k; };
  var pick = function (pl, en) { return L() === "en" ? en : pl; };
  var loc = function () { return L() === "en" ? "en-US" : "pl-PL"; };
  var nf = function (x, d) { d = d == null ? 0 : d; return x == null || !isFinite(x) ? "—" : Number(x).toLocaleString(loc(), { minimumFractionDigits: d, maximumFractionDigits: d }); };
  var pct = function (x, d) { return x == null || !isFinite(x) ? "—" : (x > 0 ? "+" : x < 0 ? "−" : "") + nf(Math.abs(x), d == null ? 1 : d) + "%"; };
  var dfmt = function (iso) { if (!iso) return ""; var d = new Date(iso); return isNaN(d) ? esc(iso) : d.toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" }); };
  var ago = function (iso) {
    var s = (Date.now() - new Date(iso)) / 1000; if (!isFinite(s)) return "—";
    if (s < 3600) return pick(Math.max(1, Math.round(s / 60)) + " min temu", Math.max(1, Math.round(s / 60)) + " min ago");
    if (s < 86400) return pick(Math.round(s / 3600) + " godz. temu", Math.round(s / 3600) + " h ago");
    var d = Math.round(s / 86400); return pick(d === 1 ? "wczoraj" : d + " dni temu", d === 1 ? "yesterday" : d + " days ago");
  };
  var num = function (v) { var x = parseFloat(String(v == null ? "" : v).replace(/\s/g, "").replace(",", ".")); return isFinite(x) ? x : null; };
  var link = function (u, label) { return /^https?:\/\//.test(u || "") ? '<a href="' + esc(u) + '" target="_blank" rel="noopener nofollow">' + esc(label || pick("źródło", "source")) + "</a>" : esc(u || ""); };
  var term = function (id, label) { return '<button type="button" class="sib-term" data-term="' + esc(id) + '">' + esc(label) + "</button>"; };

  /* ================= stan danych ================= */
  var S = { st: null, stat: null, loaded: false, custom: {} };
  var FX_FALLBACK = { USD: 4.1325, EUR: 4.4788, date: "2026-12-11", fallback: true };
  function fx() { return (S.st && S.st.market && S.st.market.fx) || FX_FALLBACK; }
  /* przelicznik: ile jednostek waluty `cur` za 1 USD */
  function perUsd(cur) { var f = fx(); if (cur === "USD") return 1; if (cur === "PLN") return f.USD; if (cur === "EUR") return f.USD / f.EUR; return 1; }
  function money(usd, cur, d) {
    cur = cur || U.cur; if (usd == null || !isFinite(usd)) return "—";
    var v = usd * perUsd(cur), dd = d == null ? (Math.abs(v) < 10 ? 2 : 0) : d;
    return cur === "USD" ? "$" + nf(v, dd) : cur === "EUR" ? nf(v, dd) + " €" : nf(v, dd) + " zł";
  }
  function mkt() { return (S.st && S.st.market) || {}; }
  function priceUsd() { var p = mkt().price; return p && p.usd ? p.usd : null; }
  function priceStale() { var p = mkt().price; return !p || (Date.now() - new Date(p.at)) > 3 * 3600e3; }
  function athObj() { return mkt().ath || (S.stat && S.stat.ath) || null; }
  function manual(id) { var m = ((S.st && S.st.metrics) || []).filter(function (x) { return x.id === id; })[0]; return m && m.value != null && m.value !== "" ? { value: +m.value, date: m.date, source: m.source, label: m.label } : null; }

  /* ================= silnik wyników (bez AI) ================= */
  var ENGINE = CFG.engine || "0.2.0-experimental", MIN_COMPLETENESS = 0.6;
  var OPP = [
    { id: "mvrv", w: 32.3, m: "mvrv", age: 14, a0: 3.5, a100: 0.7 },
    { id: "puell", w: 13.9, m: "puell", age: 14, a0: 4.0, a100: 0.4 },
    { id: "drawdown", w: 20.0, m: "drawdownPct", age: 2, a0: 0, a100: 80 },
    { id: "daysSinceAth", w: 10.8, m: "daysSinceAth", age: 2, a0: 0, a100: 370 },
    { id: "fearGreed", w: 15.4, m: "fearGreed", age: 3, a0: 90, a100: 10 },
    { id: "vs200w", w: 7.6, m: "priceVs200wPct", age: 14, a0: 150, a100: -30 }
  ];
  var RISK = [
    { id: "fedTrend", w: 16, m: "fedTrend", age: 60, a0: -1, a100: 1 },
    { id: "cpi", w: 12, m: "cpi", age: 45, a0: 2, a100: 5 },
    { id: "hySpread", w: 12, m: "hySpread", age: 30, a0: 300, a100: 800 },
    { id: "etfFlow13d", w: 20, m: "etfFlow13d", age: 7, a0: 2000, a100: -3000 },
    { id: "oiChange", w: 12, m: "oiChange", age: 7, a0: -20, a100: 15 },
    { id: "funding", w: 8, m: "funding", age: 7, a0: -0.01, a100: 0.03 },
    { id: "vs200d", w: 10, m: "priceVs200dPct", age: 14, a0: 20, a100: -40 },
    { id: "strategyUnderwater", w: 10, m: "strategyUnderwaterPct", age: 30, a0: -50, a100: 30 }
  ];
  var CNAME = {
    mvrv: ["MVRV", "MVRV"], puell: ["Puell Multiple", "Puell Multiple"], drawdown: ["Spadek od ATH", "Drawdown from ATH"], daysSinceAth: ["Dni od ATH", "Days since ATH"], fearGreed: ["Fear & Greed", "Fear & Greed"], vs200w: ["Cena vs średnia 200W", "Price vs 200W average"],
    fedTrend: ["Kierunek stóp Fed", "Fed rate direction"], cpi: ["Inflacja CPI (USA)", "CPI inflation (US)"], hySpread: ["Spread obligacji HY", "High-yield spread"], etfFlow13d: ["Przepływy ETF (13 sesji)", "ETF flows (13 sessions)"], oiChange: ["Zmiana Open Interest", "Open interest change"], funding: ["Funding rate", "Funding rate"], vs200d: ["Cena vs średnia 200D", "Price vs 200D average"], strategyUnderwater: ["Strategy: cena vs średni koszt", "Strategy: price vs average cost"]
  };
  var CTERM = { mvrv: "mvrv", puell: "puell", drawdown: "drawdown", daysSinceAth: "ath", fearGreed: "fearGreed", vs200w: "ma200", fedTrend: "liquidity", cpi: "liquidity", hySpread: "cycle18", etfFlow13d: "etf", oiChange: "openInterest", funding: "funding", vs200d: "ma200", strategyUnderwater: "etf" };
  var clamp = function (x) { return Math.min(100, Math.max(0, x)); };
  var normalize = function (x, a0, a100) { return a0 === a100 ? 0 : clamp((x - a0) / (a100 - a0) * 100); };
  function metrics() {
    var m = {}, p = priceUsd(), pm = mkt().price, ath = athObj(), today = new Date().toISOString().slice(0, 10);
    ["mvrv", "mvrvz", "nupl", "realizedPrice", "puell", "ma200w", "ma200d", "fedTrend", "cpi", "hySpread", "etfFlow13d", "oiChange", "funding", "strategyAvgCost"].forEach(function (k) { var x = manual(k); if (x) m[k] = x; });
    if (mkt().ma200d_own) m.ma200d = { value: mkt().ma200d_own.value, date: mkt().ma200d_own.date, source: pick("obliczenie z historii cen", "computed from price history") };
    var fg = mkt().fng; if (fg && fg.value != null) m.fearGreed = { value: +fg.value, date: fg.at, source: "alternative.me" };
    if (p && pm) {
      var d = String(pm.at).slice(0, 10), older = function (o) { return o.date < d ? o.date : d; };
      m.price = { value: p, date: d, source: "alternative.me" };
      if (ath) { var av = Math.max(ath.value, p); m.drawdownPct = { value: (1 - p / av) * 100, date: d, source: pick("obliczenie: 1 − cena/ATH", "computed: 1 − price/ATH") }; m.daysSinceAth = { value: Math.max(0, Math.floor((Date.parse(d) - Date.parse(ath.date)) / DAY)), date: d, source: pick("obliczenie z dat", "from dates") }; }
      if (m.ma200w) m.priceVs200wPct = { value: (p / m.ma200w.value - 1) * 100, date: older(m.ma200w), source: m.ma200w.source };
      if (m.ma200d) m.priceVs200dPct = { value: (p / m.ma200d.value - 1) * 100, date: older(m.ma200d), source: m.ma200d.source };
      if (m.strategyAvgCost) m.strategyUnderwaterPct = { value: (1 - p / m.strategyAvgCost.value) * 100, date: older(m.strategyAvgCost), source: m.strategyAvgCost.source };
      if (m.realizedPrice) m.priceVsRp = { value: p / m.realizedPrice.value, date: older(m.realizedPrice), source: m.realizedPrice.source };
    }
    m._today = today;
    return m;
  }
  function score(kind, m) {
    var defs = kind === "opp" ? OPP : RISK, tot = 0, ok = 0, acc = 0, now = Date.now();
    var comps = defs.map(function (d) {
      tot += d.w; var x = m[d.m];
      if (!x || !isFinite(x.value)) return { id: d.id, w: d.w, raw: null, pts: null, st: "missing" };
      if ((now - Date.parse(x.date)) / DAY > d.age + 0.5) return { id: d.id, w: d.w, raw: x.value, pts: null, st: "stale", date: x.date, src: x.source };
      var p = normalize(x.value, d.a0, d.a100); ok += d.w; acc += p * d.w;
      return { id: d.id, w: d.w, raw: x.value, pts: Math.round(p * 10) / 10, st: "ok", date: x.date, src: x.source };
    });
    var c = tot ? ok / tot : 0;
    return { kind: kind, version: ENGINE, score: c < MIN_COMPLETENESS ? null : Math.round(acc / ok), completeness: c, comps: comps };
  }
  function phase(m) {
    var dd = m.drawdownPct && m.drawdownPct.value, days = m.daysSinceAth && m.daysSinceAth.value, mv = m.mvrv && m.mvrv.value;
    if (dd == null) return null;
    if (dd < 10 && mv != null && mv > 3) return ["euforia", "euphoria"];
    if (dd < 20) return ["hossa lub okolice szczytu", "bull market or near the top"];
    if (dd < 40) return ["korekta", "correction"];
    if (dd >= 60 && days >= 300) return ["późna bessa", "late bear market"];
    return ["bessa", "bear market"];
  }

  /* ---------- listy warunków dołka i szczytu (jawne progi) ---------- */
  var HALVINGS = ["2012-11-28", "2016-07-09", "2020-05-11", "2024-04-20"];
  function cond(m, key, test, maxAge) {
    var x = m[key]; if (!x || !isFinite(x.value)) return { st: "unknown" };
    if ((Date.now() - Date.parse(x.date)) / DAY > (maxAge || 30)) return { st: "unknown", stale: true, v: x.value, date: x.date };
    return { st: test(x.value), v: x.value, date: x.date, src: x.source };
  }
  var lvl = function (v, met, near, dir) { return dir < 0 ? (v <= met ? "met" : v <= near ? "near" : "notmet") : (v >= met ? "met" : v >= near ? "near" : "notmet"); };
  function bottomConds(m) {
    return [
      { term: "drawdown", n: ["Spadek od ATH ≥ 75%", "Drawdown ≥ 75%"], hist: ["dna: −94/−87/−84/−78%", "bottoms: −94/−87/−84/−78%"], r: cond(m, "drawdownPct", function (v) { return lvl(v, 75, 65, 1); }, 3), f: function (v) { return "−" + nf(v, 0) + "%"; } },
      { term: "ath", n: ["Bessa trwa ≥ 360 dni", "Bear market ≥ 360 days"], hist: ["dawne bessy: 363–410 dni do dołka", "past bears: 363–410 days to the low"], r: cond(m, "daysSinceAth", function (v) { return lvl(v, 360, 300, 1); }, 3), f: function (v) { return nf(v) + pick(" dni", " days"); } },
      { term: "fearGreed", n: ["Skrajny strach (F&G ≤ 15)", "Extreme fear (F&G ≤ 15)"], hist: ["typowe na dołkach, ale też w marcu 2020", "typical at bottoms, but also in March 2020"], r: cond(m, "fearGreed", function (v) { return lvl(v, 15, 25, -1); }, 3), f: function (v) { return nf(v); } },
      { term: "mvrv", n: ["MVRV ≤ 0,8", "MVRV ≤ 0.8"], hist: ["2015 ~0,6 · 2018 ~0,69 · 2022 ~0,75", "2015 ~0.6 · 2018 ~0.69 · 2022 ~0.75"], r: cond(m, "mvrv", function (v) { return lvl(v, 0.8, 0.95, -1); }), f: function (v) { return nf(v, 2); } },
      { term: "realizedPrice", n: ["Cena poniżej Realized Price", "Price below Realized Price"], hist: ["2015, 2018, 2022: tak", "2015, 2018, 2022: yes"], r: cond(m, "priceVsRp", function (v) { return lvl(v, 1, 1.1, -1); }), f: function (v) { return "×" + nf(v, 2); } },
      { term: "ma200", n: ["Cena poniżej średniej 200W", "Price below the 200W average"], hist: ["2015, 2018, 2022: tak", "2015, 2018, 2022: yes"], r: cond(m, "priceVs200wPct", function (v) { return lvl(v, 0, 10, -1); }), f: function (v) { return pct(v, 0); } },
      { term: "puell", n: ["Puell Multiple ≤ 0,6", "Puell Multiple ≤ 0.6"], hist: ["dna ok. 0,4–0,6", "bottoms ~0.4–0.6"], r: cond(m, "puell", function (v) { return lvl(v, 0.6, 0.8, -1); }), f: function (v) { return nf(v, 2); } },
      { term: "mvrvz", n: ["MVRV Z-Score ≤ 0", "MVRV Z-Score ≤ 0"], hist: ["dna ok. −0,4…0", "bottoms ~−0.4…0"], r: cond(m, "mvrvz", function (v) { return lvl(v, 0, 0.3, -1); }), f: function (v) { return nf(v, 2); } },
      { term: "nupl", n: ["NUPL ≤ 0 (kapitulacja)", "NUPL ≤ 0 (capitulation)"], hist: ["2015, 2018, 2022 poniżej 0", "2015, 2018, 2022 below 0"], r: cond(m, "nupl", function (v) { return lvl(v, 0, 0.1, -1); }), f: function (v) { return nf(v, 2); } },
      { term: "funding", n: ["Funding ujemny (spekulanci grają na spadki)", "Negative funding (shorts dominate)"], hist: ["częste przy dołkach, ale krótkotrwałe", "common near bottoms, but short-lived"], r: cond(m, "funding", function (v) { return lvl(v, 0, 0.005, -1); }, 7), f: function (v) { return nf(v, 4) + "%"; } }
    ];
  }
  function topConds(m) {
    var hd = HALVINGS[HALVINGS.length - 1], since = Math.floor((Date.now() - Date.parse(hd)) / DAY);
    return [
      { term: "ath", n: ["Cena przy szczycie (≤ 5% od ATH)", "Price near the top (≤ 5% from ATH)"], hist: ["warunek konieczny szczytu", "a prerequisite for a top"], r: cond(m, "drawdownPct", function (v) { return lvl(v, 5, 15, -1); }, 3), f: function (v) { return "−" + nf(v, 0) + "%"; } },
      { term: "fearGreed", n: ["Skrajna chciwość (F&G ≥ 85)", "Extreme greed (F&G ≥ 85)"], hist: ["typowe przy szczytach 2017 i 2021", "typical at the 2017 and 2021 tops"], r: cond(m, "fearGreed", function (v) { return lvl(v, 85, 75, 1); }, 3), f: function (v) { return nf(v); } },
      { term: "mvrv", n: ["MVRV ≥ 3,0", "MVRV ≥ 3.0"], hist: ["szczyty: 2013 ~5,8 · 2017 ~4,7 · 2021 ~3,9 (malejące)", "tops: 2013 ~5.8 · 2017 ~4.7 · 2021 ~3.9 (falling)"], r: cond(m, "mvrv", function (v) { return lvl(v, 3, 2.5, 1); }), f: function (v) { return nf(v, 2); } },
      { term: "mvrvz", n: ["MVRV Z-Score ≥ 6", "MVRV Z-Score ≥ 6"], hist: ["progi szczytów maleją z cyklu na cykl", "top thresholds fall each cycle"], r: cond(m, "mvrvz", function (v) { return lvl(v, 6, 4, 1); }), f: function (v) { return nf(v, 2); } },
      { term: "nupl", n: ["NUPL ≥ 0,7 (euforia)", "NUPL ≥ 0.7 (euphoria)"], hist: ["2017 i 2013 > 0,75; 2021 ~0,74", "2017 and 2013 > 0.75; 2021 ~0.74"], r: cond(m, "nupl", function (v) { return lvl(v, 0.7, 0.6, 1); }), f: function (v) { return nf(v, 2); } },
      { term: "puell", n: ["Puell Multiple ≥ 3,5", "Puell Multiple ≥ 3.5"], hist: ["wysokie przychody górników na szczytach", "high miner revenue at tops"], r: cond(m, "puell", function (v) { return lvl(v, 3.5, 2.5, 1); }), f: function (v) { return nf(v, 2); } },
      { term: "ma200", n: ["Cena ≥ 3,5 × średnia 200W", "Price ≥ 3.5 × the 200W average"], hist: ["dystans malał z cyklu na cykl", "the gap shrank each cycle"], r: cond(m, "priceVs200wPct", function (v) { return lvl(v, 250, 150, 1); }), f: function (v) { return pct(v, 0); } },
      { term: "funding", n: ["Wysoki funding (≥ 0,05%)", "High funding (≥ 0.05%)"], hist: ["przegrzane pozycje z dźwignią", "overheated leveraged longs"], r: cond(m, "funding", function (v) { return lvl(v, 0.05, 0.03, 1); }, 7), f: function (v) { return nf(v, 4) + "%"; } },
      { term: "halving", n: ["Okno 365–550 dni po halvingu", "Window 365–550 days after halving"], hist: ["szczyty: 367, 526, 546, 534 dni po halvingu", "tops: 367, 526, 546, 534 days after halving"], r: { st: since >= 365 && since <= 550 ? "met" : since >= 300 && since < 365 ? "near" : "notmet", v: since, date: m._today, src: "" }, f: function (v) { return nf(v) + pick(" dni", " days"); } }
    ];
  }
  function condBlock(title, list, kind) {
    var n = { met: 0, near: 0, notmet: 0, unknown: 0 }; list.forEach(function (c) { n[c.r.st]++; });
    var known = list.length - n.unknown;
    var head = '<h3 class="sib-h3">' + esc(title) + "</h3>" +
      '<div class="sib-tally">' + ["met", "near", "notmet", "unknown"].map(function (k) { return n[k] ? '<span class="sib-t-' + k + '" style="width:' + (n[k] / list.length * 100) + '%"></span>' : ""; }).join("") + "</div>" +
      '<p class="sib-plain"><b>' + n.met + "</b> " + pick("z", "of") + " " + list.length + " " + pick("warunków spełnionych", "conditions met") + ", " + n.near + " " + pick("blisko", "close") + ", " + n.notmet + " " + pick("niespełnionych", "not met") + (n.unknown ? ", " + n.unknown + " " + pick("bez aktualnych danych", "without fresh data") : "") + "." +
      (known < list.length * 0.6 ? ' <span class="sib-warn">' + pick("Za mało danych na ogólny wniosek.", "Not enough data for an overall conclusion.") + "</span>" : "") + "</p>";
    var order = { met: 0, near: 1, notmet: 2, unknown: 3 };
    return head + '<ul class="sib-conds">' + list.slice().sort(function (a, b) { return order[a.r.st] - order[b.r.st]; }).map(function (c) {
      return '<li><span class="sib-st sib-st-' + c.r.st + '">' + t(c.r.st) + "</span><div><b>" + term(c.term, c.n[L() === "en" ? 1 : 0]) + "</b>" +
        '<div class="sib-small">' + pick("teraz", "now") + ": " + (c.r.v != null ? c.f(c.r.v) : "—") + (c.r.date ? " · " + dfmt(c.r.date) : "") + (c.r.stale ? " · " + pick("odczyt nieaktualny", "stale reading") : "") + " · " + esc(c.hist[L() === "en" ? 1 : 0]) + "</div></div></li>";
    }).join("") + "</ul>";
  }

  /* ================= nawigacja ================= */
  function setupNav() {
    var links = $$(".sib-nav a");
    var ids = links.map(function (a) { return a.getAttribute("href").slice(1); });
    if ("IntersectionObserver" in window) {
      var vis = {};
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { vis[e.target.id] = e.isIntersecting ? e.intersectionRatio : 0; });
        var best = ids.filter(function (id) { return vis[id] > 0; })[0];
        if (best) links.forEach(function (a) { var on = a.getAttribute("href") === "#" + best; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); if (on && a.scrollIntoView && window.innerWidth < 900) { var nav = a.parentNode; nav.scrollTo({ left: a.offsetLeft - 20, behavior: "smooth" }); } });
      }, { rootMargin: "-120px 0px -55% 0px", threshold: [0, 0.01, 0.2] });
      ids.forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
    }
  }

  /* ================= renderery: rynek ================= */
  function renderTop() {
    var p = priceUsd(); $("#sib-top-price").textContent = p ? money(p) : "—";
  }
  function renderHero(m) {
    var p = priceUsd(), el = $("#sib-hero-kpi");
    if (!p) { el.innerHTML = '<p class="sib-muted">' + pick("Dane rynkowe pojawią się po pierwszym pobraniu przez serwer (do 15 minut po instalacji).", "Market data will appear after the server's first fetch (up to 15 minutes after install).") + "</p>"; return; }
    var ph = phase(m), dd = m.drawdownPct, fg = m.fearGreed, ch = mkt().price.chg24;
    el.innerHTML = '<div class="sib-kpi-price"><div class="sib-k">' + t("price") + '</div><div class="sib-big">' + money(p) + "</div>" +
      (ch != null ? '<span class="sib-chg ' + (ch >= 0 ? "up" : "dn") + '">' + (ch >= 0 ? "▲ " : "▼ ") + pct(ch, 1) + " " + t("h24") + "</span>" : "") +
      (priceStale() ? ' <span class="sib-stale">' + t("stale") + "</span>" : "") + "</div>" +
      '<div class="sib-kpis"><div><div class="sib-k">' + t("from_ath") + '</div><div class="sib-v">' + (dd ? "−" + nf(dd.value, 0) + "%" : "—") + "</div></div>" +
      '<div><div class="sib-k">' + term("fearGreed", "Fear & Greed") + '</div><div class="sib-v">' + (fg ? nf(fg.value) + " <small>" + fgName(fg.value) + "</small>" : "—") + "</div></div>" +
      '<div><div class="sib-k">' + pick("Faza (reguła)", "Phase (rule)") + '</div><div class="sib-v sib-v-s">' + (ph ? esc(ph[L() === "en" ? 1 : 0]) : "—") + "</div></div></div>" +
      '<a class="sib-link" href="#rynek">' + pick("Co to znaczy? Zobacz rynek →", "What does it mean? See the market →") + "</a>";
  }
  var fgName = function (v) { return v <= 25 ? pick("skrajny strach", "extreme fear") : v <= 45 ? pick("strach", "fear") : v <= 55 ? pick("neutralnie", "neutral") : v <= 75 ? pick("chciwość", "greed") : pick("skrajna chciwość", "extreme greed"); };

  function chartSvg(pts, opts) {
    opts = opts || {}; var W = 600, H = opts.h || 140, pad = 8;
    var ys = pts.map(function (p) { return opts.log ? Math.log10(p[1]) : p[1]; }), mn = Math.min.apply(null, ys), mx = Math.max.apply(null, ys);
    var xs = pts.map(function (p) { return Date.parse(p[0]); }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    var X = function (x) { return ((x - x0) / ((x1 - x0) || 1)) * W; }, Y = function (v) { return pad + (1 - (v - mn) / ((mx - mn) || 1)) * (H - 2 * pad); };
    var d = ys.map(function (v, i) { return (i ? "L" : "M") + X(xs[i]).toFixed(1) + " " + Y(v).toFixed(1); }).join("");
    var dots = opts.dots ? pts.map(function (p, i) { return '<circle cx="' + X(xs[i]).toFixed(1) + '" cy="' + Y(ys[i]).toFixed(1) + '" r="4" fill="' + (p[2] || "#F7931A") + '"><title>' + esc(p[3] || "") + "</title></circle>"; }).join("") : "";
    return '<svg class="sib-chart" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(opts.label || "") + '"><defs><linearGradient id="sibg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7931A" stop-opacity=".28"/><stop offset="1" stop-color="#F7931A" stop-opacity="0"/></linearGradient></defs>' +
      (opts.dots ? "" : '<path d="' + d + "L" + W + " " + H + "L0 " + H + 'Z" fill="url(#sibg)"/>') + '<path d="' + d + '" fill="none" stroke="#F7931A" stroke-width="2" vector-effect="non-scaling-stroke"/>' + dots + "</svg>";
  }
  var chartDays = 90;
  function renderPrice(m) {
    var el = $("#sib-price-card"), p = priceUsd(), pm = mkt().price, ath = athObj(), low = S.stat && S.stat.low;
    if (!p) { el.innerHTML = '<p class="sib-muted">' + t("nodata") + "</p>"; return; }
    var hist = (mkt().hist || []).filter(function (x) { return Date.parse(x[0]) >= Date.now() - chartDays * DAY; });
    var st = mkt().status || {};
    el.innerHTML = '<div class="sib-row-between"><div><div class="sib-k">' + t("price") + '</div><div class="sib-big">' + money(p) + "</div></div>" +
      '<div class="sib-seg sib-seg-sm" data-chart>' + [30, 90, 365].map(function (d) { return '<button type="button" data-days="' + d + '" class="' + (d === chartDays ? "on" : "") + '">' + (d === 365 ? pick("1 rok", "1 y") : d + pick(" dni", " d")) + "</button>"; }).join("") + "</div></div>" +
      (hist.length >= 5 ? chartSvg(hist, { label: t("price") }) + '<p class="sib-small">' + pick("Wykres z cen zapisywanych przez serwer od instalacji wtyczki (" + hist.length + " dni). Od ", "Chart from prices saved by the server since install (" + hist.length + " days). From ") + money(Math.min.apply(null, hist.map(function (x) { return x[1]; }))) + pick(" do ", " to ") + money(Math.max.apply(null, hist.map(function (x) { return x[1]; }))) + ".</p>"
        : '<p class="sib-note">' + pick("Wykres ceny buduje się z odczytów serwera: pojawi się po kilku dniach od instalacji. Do tego czasu zobacz historię cykli w sekcji „Cykle”.", "The price chart is built from server readings and will appear a few days after install. Meanwhile see cycle history in “Cycles”.") + "</p>") +
      '<dl class="sib-dl">' +
      "<div><dt>" + term("ath", t("ath")) + "</dt><dd>" + (ath ? money(ath.value) + " · " + dfmt(ath.date) : "—") + "</dd></div>" +
      "<div><dt>" + term("drawdown", t("from_ath")) + "</dt><dd>" + (m.drawdownPct ? "−" + nf(m.drawdownPct.value, 1) + "%" : "—") + "</dd></div>" +
      "<div><dt>" + t("days_ath") + "</dt><dd>" + (m.daysSinceAth ? nf(m.daysSinceAth.value) : "—") + "</dd></div>" +
      (low ? "<div><dt>" + pick("Najniżej w tym cyklu", "Cycle low so far") + "</dt><dd>" + money(low.value) + " · " + dfmt(low.date) + "</dd></div>" : "") +
      "</dl>" +
      '<p class="sib-small">' + t("updated") + ": " + ago(pm.at) + " · alternative.me" + (st.price && !st.price.ok ? ' · <span class="sib-warn">' + pick("ostatnie pobranie nieudane, pokazujemy ostatni dobry odczyt", "last fetch failed, showing the last good reading") + "</span>" : "") + (priceStale() ? ' · <span class="sib-stale">' + t("stale") + "</span>" : "") + " · " + pick("kurs walut NBP z ", "NBP FX rate of ") + esc(fx().date) + (fx().fallback ? pick(" (zapasowy)", " (fallback)") : "") + "</p>";
  }
  function gauge(s, invert) {
    if (s.score == null) return '<div class="sib-gauge sib-gauge-off"><span style="width:0"></span></div><div class="sib-score">—</div><p class="sib-warn">' + t("withheld") + " (" + nf(s.completeness * 100, 0) + "%)</p>";
    return '<div class="sib-gauge' + (invert ? " inv" : "") + '"><span style="width:' + s.score + '%"></span></div><div class="sib-score">' + s.score + "<small>/100</small></div>";
  }
  function explain(o, r, m) {
    var out = [], pts = function (s, id) { var c = s.comps.filter(function (x) { return x.id === id && x.st === "ok"; })[0]; return c ? c.pts : null; };
    var dd = m.drawdownPct, fg = m.fearGreed;
    if (dd) out.push(pick("Cena jest " + nf(dd.value, 0) + "% poniżej szczytu. Dawne bessy kończyły się spadkami od 78% do 94%, ale każda była płytsza od poprzedniej.", "Price is " + nf(dd.value, 0) + "% below the top. Past bear markets ended after 78–94% falls, each shallower than the last."));
    if (fg) out.push(fg.value <= 25 ? pick("Na rynku panuje skrajny strach. Bywał przy dołkach, ale bywał też tygodnie przed dalszymi spadkami.", "The market is in extreme fear. It occurred at bottoms but also weeks before further declines.") : fg.value >= 75 ? pick("Na rynku panuje chciwość. Historycznie podnosi ryzyko korekty.", "The market is greedy. Historically this raises correction risk.") : pick("Nastroje są umiarkowane.", "Sentiment is moderate."));
    var mv = pts(o, "mvrv"); if (mv != null) out.push(mv >= 70 ? pick("Wycena on-chain (MVRV) jest blisko poziomów z dawnych dołków.", "On-chain valuation (MVRV) is close to past bottom levels.") : mv <= 30 ? pick("Wycena on-chain (MVRV) jest wysoka na tle historii.", "On-chain valuation (MVRV) is high versus history.") : pick("Wycena on-chain (MVRV) jest pośrodku historycznego zakresu.", "On-chain valuation (MVRV) is mid-range historically."));
    var etf = pts(r, "etfFlow13d"); if (etf != null && etf >= 60) out.push(pick("Fundusze ETF notują odpływy, co oznacza podaż od instytucji.", "ETFs are seeing outflows, i.e. selling by institutions."));
    var fed = pts(r, "fedTrend"); if (fed != null && fed >= 75) out.push(pick("Fed podnosi stopy, co zwykle ogranicza płynność.", "The Fed is hiking, which usually tightens liquidity."));
    var miss = o.comps.concat(r.comps).filter(function (c) { return c.st !== "ok"; }).length;
    if (miss) out.push(pick(miss + " składników nie ma aktualnych danych i zostało pominiętych (braki nie podnoszą wyniku).", miss + " components lack fresh data and were skipped (gaps never raise the score)."));
    return out;
  }
  function renderScores(m) {
    var o = score("opp", m), r = score("risk", m);
    S.scores = { o: o, r: r };
    $("#sib-scores").innerHTML = '<div class="sib-row-between"><h3 class="sib-h3">' + pick("Dwa niezależne wyniki", "Two independent scores") + '</h3><span class="sib-tag">' + t("experimental") + " v" + esc(ENGINE) + "</span></div>" +
      '<div class="sib-scores"><div><div class="sib-k">' + term("opportunityScore", t("opp")) + "</div>" + gauge(o) + '<div class="sib-small">' + t("completeness") + ": " + nf(o.completeness * 100, 0) + "%</div></div>" +
      '<div><div class="sib-k">' + term("riskScore", t("risk")) + "</div>" + gauge(r, true) + '<div class="sib-small">' + t("completeness") + ": " + nf(r.completeness * 100, 0) + "%</div></div></div>" +
      '<ul class="sib-why">' + explain(o, r, m).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
      '<p class="sib-small">' + t("score_note") + "</p>";
  }
  function compTable(s) {
    return '<table class="sib-table"><thead><tr><th>' + pick("Składnik", "Component") + "</th><th>" + pick("Waga", "Weight") + "</th><th>" + pick("Odczyt", "Reading") + "</th><th>" + pick("Punkty", "Points") + "</th><th>" + pick("Data / status", "Date / status") + "</th></tr></thead><tbody>" +
      s.comps.map(function (c) {
        return "<tr><td>" + term(CTERM[c.id] || c.id, CNAME[c.id][L() === "en" ? 1 : 0]) + '</td><td class="n">' + nf(c.w, 1) + '</td><td class="n">' + (c.raw == null ? "—" : nf(c.raw, Math.abs(c.raw) < 10 ? 2 : 0)) + '</td><td class="n">' + (c.pts == null ? "—" : nf(c.pts, 0)) + "</td><td>" +
          (c.st === "ok" ? dfmt(c.date) + (c.src && /^https?:/.test(c.src) ? " · " + link(c.src) : "") : c.st === "stale" ? '<span class="sib-warn">' + pick("nieaktualne", "stale") + " (" + dfmt(c.date) + ")</span>" : '<span class="sib-muted">' + t("nodata") + "</span>") + "</td></tr>";
      }).join("") + "</tbody></table>";
  }
  function renderSignals(m) {
    $("#sib-bottom-sig").innerHTML = condBlock(t("bottom_h"), bottomConds(m), "b");
    $("#sib-top-sig").innerHTML = condBlock(t("top_h"), topConds(m), "t") + '<p class="sib-small">' + pick("Żaden pojedynczy wskaźnik nie gwarantuje dołka ani szczytu. Progi to przybliżone odczyty z kilku cykli.", "No single indicator guarantees a bottom or a top. Thresholds are approximate readings from a few cycles.") + "</p>";
  }
  function renderMarketDetails(m) {
    var o = S.scores.o, r = S.scores.r, st = S.stat || {};
    var sig = (st.signals && st.signals.rows) || [];
    var sh = (st.sighist && st.sighist.rows) || [];
    $("#sib-market-details").innerHTML =
      '<div class="sib-card"><h3 class="sib-h3">' + pick("Metodologia wyników", "Score methodology") + " · v" + esc(ENGINE) + "</h3>" +
      '<p class="sib-plain">' + pick("Każdy składnik ma jawny próg: wartość „0 pkt” i „100 pkt”, między nimi skala liniowa przycięta do 0–100. Wynik to średnia ważona tylko z aktualnych składników. Gdy pokrycie danych spada poniżej 60%, wynik jest wstrzymany. Braki nigdy nie zwiększają atrakcyjności ani nie obniżają ryzyka. Opinie ekspertów nie są liczone. Wagi to propozycja startowa: brak jeszcze testu historycznego bez informacji z przyszłości.", "Each component has published thresholds (the “0 pts” and “100 pts” values) with a linear, clipped scale in between. The score is a weighted average of fresh components only. Below 60% data coverage the score is withheld. Gaps never raise opportunity or lower risk. Expert opinions are not counted. Weights are a starting proposal: there is no look-ahead-free historical test yet.") + "</p>" +
      "<h4>" + t("opp") + "</h4>" + compTable(o) + "<h4>" + t("risk") + "</h4>" + compTable(r) +
      '<p class="sib-small">' + pick("Przykłady fałszywych lub zbyt wczesnych sygnałów: w marcu 2020 r. Fear & Greed spadł do skrajnego strachu, a dno cyklu było wcześniej (grudzień 2018). W czerwcu 2022 r. MVRV spadło poniżej 1, a ostateczny dołek przyszedł dopiero w listopadzie 2022, ok. 15–20% niżej.", "Examples of false or early signals: in March 2020 Fear & Greed hit extreme fear while the cycle bottom was earlier (Dec 2018). In June 2022 MVRV fell below 1, yet the final low came only in November 2022, roughly 15–20% lower.") + "</p></div>" +
      (S.stat && S.stat.rulers ? '<div class="sib-card sib-mt"><h3 class="sib-h3">' + pick("Dziś na tle dawnych dołków", "Today versus past bottoms") + "</h3>" + rulers(m) + "</div>" : "") +
      (sig.length ? '<div class="sib-card sib-mt"><h3 class="sib-h3">' + pick("Archiwum sygnalizatora dołka (15 warunków, ręczna ocena)", "Bottom-signal archive (15 conditions, manual review)") + "</h3><p class=\"sib-small\">" + esc(st.signals.source) + "</p>" +
        '<table class="sib-table"><thead><tr><th>' + pick("Warunek", "Condition") + "</th><th>" + pick("Próg", "Rule") + "</th><th>" + pick("Na dołkach", "At bottoms") + "</th><th>" + pick("Odczyt (12.2026)", "Reading (12.2026)") + "</th><th>Status</th>" + (sh.length ? "<th>2018</th><th>2022</th>" : "") + "</tr></thead><tbody>" +
        sig.map(function (r) { var h = sh.filter(function (x) { return x.id === r.id; })[0]; var m2 = { green: "met", orange: "near", red: "notmet" }; return "<tr><td>" + esc(r.name) + "</td><td>" + esc(r.rule) + "</td><td>" + esc(r.hist) + "</td><td>" + esc(r.current) + " " + link(r.source) + '</td><td><span class="sib-st sib-st-' + m2[r.status] + '">' + t(m2[r.status]) + "</span></td>" + (sh.length ? "<td>" + (h ? '<span class="sib-dot sib-st-' + m2[h.s2018] + '"></span>' : "") + "</td><td>" + (h ? '<span class="sib-dot sib-st-' + m2[h.s2022] + '"></span>' : "") + "</td>" : "") + "</tr>"; }).join("") +
        "</tbody></table>" + (sh.length ? '<p class="sib-small">' + esc(st.sighist.source) + "</p>" : "") + "</div>" : "");
  }
  function niceStep(span) { var raw = span / 3, mm = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mm; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * mm; }
  function rulers(m) {
    var rows = S.stat.rulers.rows || [], p = priceUsd();
    var live = function (r) {
      if (r.id === "dd" && m.drawdownPct) return -m.drawdownPct.value;
      if (r.id === "days" && m.daysSinceAth) return m.daysSinceAth.value;
      if (r.id === "rp" && m.priceVsRp) return m.priceVsRp.value;
      if (r.id === "ma200w" && m.priceVs200wPct) return m.priceVs200wPct.value;
      if (r.id === "fg" && m.fearGreed) return m.fearGreed.value;
      return r.now;
    };
    return rows.map(function (r) {
      var now = live(r), inv = r.id === "days";
      var pts = [["2011", r.h2011], ["2015", r.h2015], ["2018", r.h2018], ["2022", r.h2022]].filter(function (x) { return x[1] != null; });
      var vals = pts.map(function (x) { return x[1]; }).concat([now, r.low].filter(function (v) { return v != null; }));
      var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), sp = mx - mn || Math.abs(mx) || 1, step = niceStep(sp);
      mn = Math.floor((mn - sp * 0.04) / step) * step; mx = Math.ceil((mx + sp * 0.04) / step) * step;
      var P = function (v) { var x = (v - mn) / (mx - mn) * 100; return inv ? 100 - x : x; };
      var fmt = function (v) { return r.unit === "%" ? nf(v, 0) + "%" : r.unit === "d" ? nf(v) + " d" : nf(v, 2); };
      return '<div class="sib-ruler"><div class="sib-row-between"><b>' + esc(r.name) + '</b><span class="sib-small">' + pick("teraz", "now") + ' <b class="sib-or">' + fmt(now) + "</b></span></div>" +
        '<div class="sib-bar"><div class="sib-axis"></div>' + pts.map(function (x) { return '<div class="sib-pt h" style="left:' + P(x[1]) + '%" title="' + x[0] + ": " + fmt(x[1]) + '"></div><div class="sib-lbl" style="left:' + P(x[1]) + '%">' + x[0] + "</div>"; }).join("") +
        (r.low != null ? '<div class="sib-pt low" style="left:' + P(r.low) + '%" title="' + fmt(r.low) + '"></div>' : "") + '<div class="sib-pt now" style="left:' + P(now) + '%"></div></div>' +
        '<div class="sib-ends"><span>← ' + pick("bliżej dołka", "closer to a bottom") + "</span><span>" + pick("dalej", "further") + " →</span></div></div>";
    }).join("") + '<p class="sib-small">' + pick("Szare kropki: odczyty na dawnych dołkach (przybliżone). Czerwona: najniżej w tej bessie. Pomarańczowa: dziś.", "Grey dots: readings at past bottoms (approximate). Red: lowest in this bear. Orange: today.") + "</p>";
  }

  /* ================= portfel ================= */
  var ASSET_RE = /^[A-Z0-9]{2,10}$/;
  function txSorted() { return U.tx.slice().sort(function (a, b) { return (a.date || "").localeCompare(b.date || "") || String(a.id).localeCompare(String(b.id)); }); }
  /* Metoda średniego ważonego kosztu, w USD (kurs waluty z dnia transakcji zapisany w tx.fx = USD za 1 jednostkę waluty). */
  function summarize() {
    var A = {}, errors = [];
    txSorted().forEach(function (tx) {
      var a = A[tx.asset] || (A[tx.asset] = { asset: tx.asset, qty: 0, cost: 0, realized: 0, invested: 0, fees: 0 });
      var toUsd = function (v) { return v * (tx.fx || 1); };
      if (tx.side === "buy") { a.qty += tx.qty; a.cost += toUsd(tx.qty * tx.price + (tx.fee || 0)); a.invested += toUsd(tx.qty * tx.price + (tx.fee || 0)); a.fees += toUsd(tx.fee || 0); }
      else {
        if (tx.qty > a.qty + 1e-12) { errors.push(tx.id); return; }
        var avg = a.qty > 0 ? a.cost / a.qty : 0, proceeds = toUsd(tx.qty * tx.price - (tx.fee || 0));
        a.realized += proceeds - avg * tx.qty; a.cost -= avg * tx.qty; a.qty -= tx.qty; a.fees += toUsd(tx.fee || 0);
        if (a.qty < 1e-12) { a.qty = 0; a.cost = 0; }
      }
    });
    var coins = mkt().coins || {};
    Object.keys(A).forEach(function (k) {
      var a = A[k], mp = U.manual[k], live = k === "BTC" ? priceUsd() : (coins[k] ? coins[k][0] : null);
      a.price = live != null ? live : (mp ? mp.p / perUsd(mp.cur || "USD") : null);
      a.priceSrc = live != null ? "live" : mp ? "manual" : null;
      a.value = a.price != null ? a.qty * a.price : null;
      a.unreal = a.value != null ? a.value - a.cost : null;
      a.avg = a.qty > 0 ? a.cost / a.qty : null;
    });
    return { assets: A, errors: errors };
  }
  /* Czy sprzedaż nie zrobi ujemnego salda w żadnym momencie (po wstawieniu w kolejności dat). */
  function wouldOversell(newTx, skipId) {
    var list = U.tx.filter(function (x) { return x.id !== skipId; }).concat([newTx]).filter(function (x) { return x.asset === newTx.asset; })
      .sort(function (a, b) { return (a.date || "").localeCompare(b.date || "") || (a.side === "buy" ? -1 : 1); });
    var q = 0; for (var i = 0; i < list.length; i++) { q += list[i].side === "buy" ? list[i].qty : -list[i].qty; if (q < -1e-12) return true; } return false;
  }
  var pfEdit = null;
  function renderPortfolio() {
    var el = $("#sib-pf"), s = summarize(), keys = Object.keys(s.assets), cur = U.cur;
    var tot = 0, totCost = 0, totReal = 0, totUnreal = 0, unknownVal = false;
    keys.forEach(function (k) { var a = s.assets[k]; if (a.qty > 0) { if (a.value == null) unknownVal = true; else tot += a.value; totCost += a.cost; if (a.unreal != null) totUnreal += a.unreal; } totReal += a.realized; });
    var free = U.budget ? U.budget / perUsd(cur) - keys.reduce(function (x, k) { return x + s.assets[k].invested; }, 0) : null;
    var summary = keys.length ? '<div class="sib-kpis sib-kpis4"><div><div class="sib-k">' + pick("Wartość dziś", "Value today") + '</div><div class="sib-v">' + money(tot) + (unknownVal ? "*" : "") + "</div></div>" +
      '<div><div class="sib-k">' + pick("Koszt posiadanych monet", "Cost of held coins") + '</div><div class="sib-v">' + money(totCost) + "</div></div>" +
      '<div><div class="sib-k">' + pick("Wynik niezrealizowany", "Unrealized result") + '</div><div class="sib-v ' + (totUnreal >= 0 ? "up" : "dn") + '">' + (totUnreal >= 0 ? "+" : "−") + money(Math.abs(totUnreal)) + "</div></div>" +
      '<div><div class="sib-k">' + pick("Wynik zrealizowany", "Realized result") + '</div><div class="sib-v ' + (totReal >= 0 ? "up" : "dn") + '">' + (totReal >= 0 ? "+" : "−") + money(Math.abs(totReal)) + "</div></div></div>" +
      (unknownVal ? '<p class="sib-small">* ' + pick("Część monet nie ma wyceny – nie liczymy ich jako zero. Podaj cenę ręcznie przy monecie.", "Some coins have no price – we do not count them as zero. Enter a manual price next to the coin.") + "</p>" : "") +
      allocation(s.assets, tot) +
      '<table class="sib-table"><thead><tr><th>' + pick("Moneta", "Coin") + "</th><th>" + pick("Ilość", "Amount") + "</th><th>" + pick("Średni koszt", "Avg cost") + "</th><th>" + pick("Cena", "Price") + "</th><th>" + pick("Wartość", "Value") + "</th><th>" + pick("Wynik", "Result") + "</th></tr></thead><tbody>" +
      keys.map(function (k) { var a = s.assets[k]; return "<tr><td><b>" + esc(k) + "</b></td><td class=\"n\">" + nf(a.qty, a.qty < 1 ? 6 : 4) + '</td><td class="n">' + (a.avg ? money(a.avg) : "—") + '</td><td class="n">' + (a.price != null ? money(a.price) + (a.priceSrc === "manual" ? ' <span class="sib-tag">' + pick("ręczna", "manual") + "</span>" : "") : '<button type="button" class="sib-link" data-manual="' + esc(k) + '">' + pick("brak wyceny – podaj cenę", "no price – enter one") + "</button>") + '</td><td class="n">' + (a.value != null ? money(a.value) : "—") + '</td><td class="n ' + ((a.unreal || 0) >= 0 ? "up" : "dn") + '">' + (a.unreal != null && a.qty > 0 ? (a.unreal >= 0 ? "+" : "−") + money(Math.abs(a.unreal)) + " (" + pct(a.cost ? a.unreal / a.cost * 100 : 0, 0) + ")" : "—") + "</td></tr>"; }).join("") +
      "</tbody></table>" : '<p class="sib-plain">' + t("pf_empty") + "</p>";
    var e = pfEdit || { asset: "BTC", side: "buy", qty: "", price: "", cur: U.cur, fee: "", date: new Date().toISOString().slice(0, 10), note: "", fx: "" };
    el.innerHTML = '<div class="sib-card">' + summary +
      (U.budget ? '<p class="sib-plain">' + pick("Budżet: ", "Budget: ") + money(U.budget / perUsd(cur)) + " · " + pick("wolne środki (budżet − wydane): ", "free funds (budget − spent): ") + "<b>" + money(Math.max(0, free)) + "</b></p>" : "") +
      "</div>" +
      '<div class="sib-card sib-mt"><h3 class="sib-h3">' + (pfEdit && pfEdit.id ? pick("Edytuj transakcję", "Edit transaction") : pick("Dodaj transakcję", "Add transaction")) + "</h3>" +
      '<form class="sib-txf" id="sib-txf" novalidate>' +
      '<div class="sib-seg" data-side>' + ["buy", "sell"].map(function (sd) { return '<button type="button" data-v="' + sd + '" class="' + (e.side === sd ? "on" : "") + '">' + (sd === "buy" ? pick("Kupno", "Buy") : pick("Sprzedaż", "Sell")) + "</button>"; }).join("") + "</div>" +
      '<div class="sib-fields">' +
      '<label>' + pick("Moneta (symbol)", "Coin (symbol)") + '<input name="asset" value="' + esc(e.asset) + '" maxlength="10" autocapitalize="characters" list="sib-coins"></label>' +
      '<label>' + pick("Ilość", "Amount") + '<input name="qty" inputmode="decimal" value="' + esc(e.qty) + '" placeholder="0,01"></label>' +
      '<label>' + pick("Cena za 1 monetę", "Price per coin") + '<input name="price" inputmode="decimal" value="' + esc(e.price) + '"></label>' +
      '<label>' + pick("Waluta", "Currency") + '<select name="cur">' + ["PLN", "USD", "EUR"].map(function (c) { return "<option" + (c === e.cur ? " selected" : "") + ">" + c + "</option>"; }).join("") + "</select></label>" +
      '<label>' + pick("Prowizja (w walucie)", "Fee (in currency)") + '<input name="fee" inputmode="decimal" value="' + esc(e.fee) + '" placeholder="0"></label>' +
      '<label>' + pick("Data", "Date") + '<input type="date" name="date" value="' + esc(e.date) + '" max="' + new Date().toISOString().slice(0, 10) + '"></label>' +
      '<label class="sib-wide">' + pick("Notatka (opcjonalnie)", "Note (optional)") + '<input name="note" maxlength="140" value="' + esc(e.note) + '"></label>' +
      "</div>" +
      '<p class="sib-small" id="sib-fxinfo">' + pick("Dla PLN i EUR pobierzemy kurs NBP z dnia transakcji (koszt liczony w USD, a pokazywany w wybranej walucie).", "For PLN and EUR we fetch the NBP rate of the transaction date (cost is kept in USD and shown in your currency).") + "</p>" +
      '<div class="sib-row-btns"><button class="sib-btn" type="submit">' + (pfEdit && pfEdit.id ? pick("Zapisz zmiany", "Save changes") : pick("Dodaj", "Add")) + "</button>" + (pfEdit && pfEdit.id ? '<button type="button" class="sib-btn sib-ghost" data-cancel>' + pick("Anuluj", "Cancel") + "</button>" : "") + '<span class="sib-msg" id="sib-txmsg" role="status"></span></div></form>' +
      '<datalist id="sib-coins">' + Object.keys(mkt().coins || {}).slice(0, 100).map(function (k) { return '<option value="' + esc(k) + '">'; }).join("") + "</datalist></div>" +
      (U.tx.length ? '<div class="sib-card sib-mt"><h3 class="sib-h3">' + pick("Transakcje", "Transactions") + " (" + U.tx.length + ')</h3><div class="sib-txlist">' + txSorted().reverse().map(function (x) {
        var bad = s.errors.indexOf(x.id) >= 0;
        return '<div class="sib-tx' + (bad ? " bad" : "") + '"><div><b>' + (x.side === "buy" ? pick("Kupno", "Buy") : pick("Sprzedaż", "Sell")) + " " + nf(x.qty, x.qty < 1 ? 6 : 4) + " " + esc(x.asset) + "</b> · " + nf(x.price, 2) + " " + esc(x.cur) + (x.fee ? " · " + pick("prowizja ", "fee ") + nf(x.fee, 2) : "") +
          '<div class="sib-small">' + esc(x.date) + (x.fxDate ? " · NBP " + esc(x.fxDate) : x.cur !== "USD" ? " · " + pick("kurs bieżący (brak kursu z dnia)", "current rate (no historical rate)") : "") + (x.note ? " · " + esc(x.note) : "") + (bad ? ' · <span class="sib-warn">' + pick("sprzedaż większa niż saldo – pominięta", "sell exceeds balance – skipped") + "</span>" : "") + "</div></div>" +
          '<div class="sib-tx-acts"><button type="button" class="sib-link" data-edit="' + esc(x.id) + '">' + pick("Edytuj", "Edit") + '</button><button type="button" class="sib-link sib-danger" data-del="' + esc(x.id) + '">' + pick("Usuń", "Delete") + "</button></div></div>";
      }).join("") + "</div></div>" : "") +
      '<div class="sib-card sib-mt"><h3 class="sib-h3">' + pick("Twoje dane", "Your data") + '</h3><p class="sib-plain">' + pick("Wszystko jest zapisane tylko w tej przeglądarce. Wyczyszczenie danych przeglądarki usunie portfel. Dane nie synchronizują się między telefonem a komputerem – użyj eksportu i importu.", "Everything is stored only in this browser. Clearing browser data deletes the portfolio. Data does not sync between phone and computer – use export and import.") + (storageOk ? "" : ' <b class="sib-warn">' + pick("Przeglądarka blokuje zapis (tryb prywatny?). Dane znikną po zamknięciu.", "The browser blocks storage (private mode?). Data will be lost on close.") + "</b>") + "</p>" +
      '<label class="sib-inline">' + pick("Budżet na inwestycje (opcjonalnie, ", "Investment budget (optional, ") + esc(cur) + ')<input id="sib-budget" inputmode="decimal" value="' + (U.budget ? nf(U.budget, 0).replace(/\s/g, "") : "") + '"></label>' +
      '<div class="sib-row-btns"><button type="button" class="sib-btn sib-ghost" id="sib-export">' + pick("Eksportuj (JSON)", "Export (JSON)") + '</button><label class="sib-btn sib-ghost sib-file">' + pick("Importuj", "Import") + '<input type="file" accept="application/json,.json" id="sib-import"></label><button type="button" class="sib-btn sib-ghost sib-danger" id="sib-wipe">' + pick("Usuń moje dane", "Delete my data") + "</button></div>" +
      '<p class="sib-small">' + pick("Wynik to szacunek metodą średniego ważonego kosztu, nie rozliczenie podatkowe. Nie podawaj tu nigdy seed phrase ani haseł – strona o nie nie prosi.", "Results use the weighted-average cost method and are not a tax calculation. Never enter a seed phrase or passwords – this site never asks for them.") + "</p></div>";
  }
  function allocation(A, tot) {
    if (!tot) return "";
    var cols = ["#F7931A", "#5fb3ff", "#4fd1a5", "#e9d36b", "#c38bff", "#ff7f7f", "#9aa4b2"];
    var keys = Object.keys(A).filter(function (k) { return A[k].value > 0; }).sort(function (a, b) { return A[b].value - A[a].value; });
    return '<div class="sib-alloc">' + keys.map(function (k, i) { return '<span style="width:' + (A[k].value / tot * 100) + "%;background:" + cols[i % cols.length] + '" title="' + esc(k) + '"></span>'; }).join("") + "</div>" +
      '<div class="sib-legend">' + keys.map(function (k, i) { return '<span><i style="background:' + cols[i % cols.length] + '"></i>' + esc(k) + " " + nf(A[k].value / tot * 100, 0) + "%</span>"; }).join("") + "</div>";
  }
  function pfEvents() {
    var el = $("#sib-pf");
    el.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.parentNode && b.parentNode.hasAttribute("data-side")) { var f = $("#sib-txf"); pfEdit = Object.assign(formTx(f), { side: b.dataset.v, id: pfEdit && pfEdit.id }); renderPortfolio(); return; }
      if (b.dataset.edit) { var x = U.tx.filter(function (y) { return y.id === b.dataset.edit; })[0]; if (x) { pfEdit = Object.assign({}, x); renderPortfolio(); $("#sib-txf").scrollIntoView({ behavior: "smooth", block: "center" }); } }
      if (b.dataset.del) { if (confirm(pick("Usunąć tę transakcję?", "Delete this transaction?"))) { U.tx = U.tx.filter(function (y) { return y.id !== b.dataset.del; }); saveU(); renderPortfolio(); } }
      if (b.hasAttribute("data-cancel")) { pfEdit = null; renderPortfolio(); }
      if (b.dataset.manual) { var k = b.dataset.manual, v = num(prompt(pick("Cena 1 ", "Price of 1 ") + k + " (" + U.cur + "):")); if (v > 0) { U.manual[k] = { p: v, cur: U.cur, at: new Date().toISOString() }; saveU(); renderPortfolio(); } }
      if (b.id === "sib-export") { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "should-i-buy-bitcoin", exported: new Date().toISOString(), data: U }, null, 1)], { type: "application/json" })); a.download = "should-i-buy-bitcoin-dane.json"; document.body.appendChild(a); a.click(); a.remove(); }
      if (b.id === "sib-wipe") { if (confirm(pick("Usunąć wszystkie Twoje dane z tej przeglądarki (portfel, eksperci, ustawienia)? Tego nie da się cofnąć.", "Delete all your data from this browser (portfolio, experts, settings)? This cannot be undone."))) { try { localStorage.removeItem(UKEY); } catch (er) {} U = Object.assign({}, DEF, { lang: U.lang }); renderAll(); } }
    });
    el.addEventListener("change", function (e) {
      if (e.target.id === "sib-budget") { U.budget = num(e.target.value) ? num(e.target.value) : null; saveU(); renderPortfolio(); }
      if (e.target.id === "sib-import") { var f = e.target.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { try { importData(JSON.parse(r.result)); } catch (er) { alert(pick("Nie udało się odczytać pliku.", "Could not read the file.")); } }; r.readAsText(f); }
    });
    el.addEventListener("submit", async function (e) {
      if (e.target.id !== "sib-txf") return; e.preventDefault();
      var f = e.target, msg = $("#sib-txmsg"), x = formTx(f);
      x.asset = String(x.asset || "").toUpperCase().trim(); x.qty = num(x.qty); x.price = num(x.price); x.fee = num(x.fee) || 0; x.side = (pfEdit && pfEdit.side) || "buy";
      if (!ASSET_RE.test(x.asset)) return say(msg, pick("Podaj symbol monety, np. BTC.", "Enter a coin symbol, e.g. BTC."), "warn");
      if (!(x.qty > 0) || !(x.price > 0)) return say(msg, pick("Ilość i cena muszą być większe od zera.", "Amount and price must be above zero."), "warn");
      if (!(x.fee >= 0)) return say(msg, pick("Prowizja nie może być ujemna.", "Fee cannot be negative."), "warn");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date) || x.date > new Date().toISOString().slice(0, 10)) return say(msg, pick("Podaj poprawną datę (nie z przyszłości).", "Enter a valid date (not in the future)."), "warn");
      x.id = (pfEdit && pfEdit.id) || ("t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
      if (x.side === "sell" && wouldOversell(x, x.id)) return say(msg, pick("Sprzedaż przekracza posiadaną ilość na tę datę. Saldo nie może być ujemne.", "This sale exceeds your holdings on that date. The balance cannot go negative."), "warn");
      x.fx = 1; x.fxDate = "";
      if (x.cur !== "USD") {
        say(msg, pick("Pobieram kurs NBP…", "Fetching NBP rate…"), "");
        try {
          var r1 = await fxOn("USD", x.date), r2 = x.cur === "EUR" ? await fxOn("EUR", x.date) : null;
          x.fx = x.cur === "PLN" ? 1 / r1.mid : r2.mid / r1.mid; x.fxDate = r1.date;
        } catch (er) { x.fx = 1 / perUsd(x.cur); x.fxDate = ""; }
      }
      U.tx = U.tx.filter(function (y) { return y.id !== x.id; }).concat([x]); saveU(); pfEdit = null; renderPortfolio();
      say($("#sib-txmsg"), pick("Zapisano.", "Saved."), "ok");
    });
  }
  function formTx(f) { var o = {}; ["asset", "qty", "price", "cur", "fee", "date", "note"].forEach(function (k) { o[k] = f.elements[k] ? f.elements[k].value : ""; }); o.note = o.note.slice(0, 140); return o; }
  function importData(j) {
    var d = j && j.data ? j.data : j;
    if (!d || typeof d !== "object") throw new Error("bad");
    var tx = [];
    (d.tx || []).forEach(function (x, i) {
      if (x.qty != null) { if (ASSET_RE.test(x.asset) && x.qty > 0 && x.price > 0) tx.push({ id: String(x.id || "i" + i), asset: x.asset, side: x.side === "sell" ? "sell" : "buy", qty: +x.qty, price: +x.price, cur: ["PLN", "USD", "EUR"].indexOf(x.cur) >= 0 ? x.cur : "USD", fee: +x.fee || 0, date: String(x.date || "").slice(0, 10), note: String(x.note || "").slice(0, 140), fx: +x.fx || 1, fxDate: x.fxDate || "" }); }
      else if (x.amount > 0 && x.price > 0) { var c = d.currency === "USD" ? "USD" : "PLN"; tx.push({ id: "old" + i, asset: "BTC", side: "buy", qty: x.amount / x.price, price: +x.price, cur: c, fee: 0, date: String(x.date || "").slice(0, 10) || "2020-01-01", note: pick("import ze starej wersji", "imported from old version"), fx: 1 / perUsd(c), fxDate: "" }); }
    });
    if (!confirm(pick("Zaimportować " + tx.length + " transakcji? Obecne transakcje zostaną zastąpione.", "Import " + tx.length + " transactions? Current transactions will be replaced."))) return;
    U.tx = tx;
    if (Array.isArray(d.follow)) U.follow = d.follow.filter(function (k) { return typeof k === "string"; }).slice(0, 50);
    else if (Array.isArray(d.experts)) U.follow = d.experts.filter(function (k) { return typeof k === "string"; }).slice(0, 50);
    if (Array.isArray(d.custom)) U.custom = d.custom.filter(function (c) { return c && typeof c.url === "string"; }).slice(0, 30);
    saveU(); renderAll();
  }
  function say(el, txt, cls) { if (!el) return; el.textContent = txt; el.className = "sib-msg " + (cls || ""); }

  /* ================= cykle ================= */
  function renderCycles() {
    var st = S.stat; if (!st) return;
    var bears = st.bears.rows || [], halv = st.halv_tab.rows || [], hp = st.halv_pts.rows || [];
    var colors = { "dołek przed": "#4fd1a5", halving: "#9aa4b2", szczyt: "#F7931A", "dołek po": "#ff7f7f" };
    var pts = hp.filter(function (r) { return r.price > 0; }).map(function (r) { return [r.date, r.price, colors[r.kind] || "#fff", r.cycle + " · " + r.kind + " · $" + nf(r.price)]; }).sort(function (a, b) { return a[0].localeCompare(b[0]); });
    var mult = [["2013", 538], ["2017", 112], ["2021", 21.56], ["2025", 7.99]];
    $("#sib-cycles").innerHTML =
      '<div class="sib-grid2"><div class="sib-card"><h3 class="sib-h3">' + pick("Bessy: spadek od szczytu do dołka", "Bear markets: drop from top to bottom") + "</h3>" +
      bears.map(function (r) { var cur = r.current === "tak"; return '<div class="sib-hbar"><div class="sib-row-between"><span><b>' + esc(r.cycle) + '</b> <span class="sib-small">' + esc(r.peak) + " → " + esc(r.low) + '</span></span><b class="' + (cur ? "sib-or" : "dn") + '">−' + nf(r.drawdown, 1) + '%</b></div><div class="sib-track"><span style="width:' + r.drawdown + "%;" + (cur ? "background:#F7931A" : "") + '"></span></div><div class="sib-small">' + nf(r.days) + pick(" dni od szczytu do dołka", " days from top to bottom") + (cur ? pick(" (na razie)", " (so far)") : "") + "</div></div>"; }).join("") +
      '<p class="sib-small">USD. ' + esc(st.bears.source) + "</p></div>" +
      '<div class="sib-card"><h3 class="sib-h3">' + pick("Hossy słabną: mnożnik od dołka do szczytu", "Bull runs weaken: multiple from bottom to top") + "</h3>" +
      mult.map(function (x) { return '<div class="sib-hbar"><div class="sib-row-between"><b>' + x[0] + '</b><b class="sib-or">×' + nf(x[1], x[1] < 30 ? 1 : 0) + '</b></div><div class="sib-track"><span style="width:' + (Math.log10(x[1]) / Math.log10(600) * 100) + '%;background:#F7931A"></span></div></div>'; }).join("") +
      '<p class="sib-plain">' + pick("Każda hossa dawała mniejszy mnożnik, a bessy były płytsze. Ekstrapolacja tego trendu nie jest pewna: to tylko 4 obserwacje.", "Each bull market gave a smaller multiple and bear markets got shallower. Extrapolating this is uncertain: it is only 4 observations.") + '</p><p class="sib-small">' + pick("Skala logarytmiczna. Mnożniki orientacyjne (dane projektu).", "Log scale. Approximate multiples (project data).") + "</p></div></div>" +
      '<div class="sib-card sib-mt"><h3 class="sib-h3">' + pick("Dołki, halvingi i szczyty (skala logarytmiczna)", "Bottoms, halvings and tops (log scale)") + "</h3>" + chartSvg(pts, { log: true, dots: true, h: 180, label: "BTC cycles" }) +
      '<div class="sib-legend"><span><i style="background:#4fd1a5"></i>' + pick("dołek", "bottom") + '</span><span><i style="background:#9aa4b2"></i>halving</span><span><i style="background:#F7931A"></i>' + pick("szczyt", "top") + "</span></div></div>" +
      '<div class="sib-card sib-mt"><h3 class="sib-h3">' + term("halving", pick("Halvingi", "Halvings")) + '</h3><div class="sib-scroll"><table class="sib-table"><thead><tr><th>' + pick("Cykl", "Cycle") + "</th><th>" + pick("Cena w dniu halvingu", "Price at halving") + "</th><th>" + pick("Dołek → halving", "Bottom → halving") + "</th><th>" + pick("Halving → szczyt", "Halving → top") + "</th><th>" + pick("Szczyt", "Top") + "</th><th>" + pick("Mnożnik od halvingu", "Multiple from halving") + "</th></tr></thead><tbody>" +
      halv.map(function (r) { return '<tr class="' + (r.current === "tak" ? "cur" : "") + '"><td>' + esc(r.cycle) + '<div class="sib-small">' + esc(r.halving) + '</div></td><td class="n">' + (r.h_price ? "$" + nf(r.h_price) : "—") + '</td><td class="n">' + esc(r.bottom_to_h) + ' d</td><td class="n">' + esc(r.h_to_peak) + " d</td><td>" + esc(r.peak) + '</td><td class="n">' + (r.mult_peak ? "×" + nf(r.mult_peak, 1) : "—") + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="sib-small">' + pick("Dzienna emisja: 450 BTC po 2024 r., 225 po 2028 r., 112,5 po 2032 r. Mniejsza emisja nie gwarantuje wzrostów bez popytu.", "Daily issuance: 450 BTC after 2024, 225 after 2028, 112.5 after 2032. Lower issuance does not guarantee gains without demand.") + "</p></div>" +
      '<div class="sib-card sib-mt"><h3 class="sib-h3">' + pick("Dwa różne czasy: do dołka i pod szczytem", "Two different durations: to the low and below the top") + '</h3><table class="sib-table"><thead><tr><th>' + pick("Cykl", "Cycle") + "</th><th>" + pick("ATH → dołek", "ATH → low") + "</th><th>" + pick("Cena pod dawnym ATH (≈)", "Time below the old ATH (≈)") + "</th></tr></thead><tbody>" +
      [["2013–2017", "~410 d", pick("~3 lata (XII 2013 → II 2017)", "~3 years (Dec 2013 → Feb 2017)")], ["2017–2020", "~363 d", pick("~3 lata (XII 2017 → XII 2020)", "~3 years (Dec 2017 → Dec 2020)")], ["2021–2024", "~376 d", pick("~2,3 roku (XI 2021 → III 2024)", "~2.3 years (Nov 2021 → Mar 2024)")]].map(function (r) { return "<tr><td>" + r[0] + '</td><td class="n">' + r[1] + "</td><td>" + r[2] + "</td></tr>"; }).join("") +
      '</tbody></table><p class="sib-small">' + pick("Dołek to dopiero połowa drogi: cena zwykle potrzebowała kolejnych 1–2 lat, by wrócić do dawnego szczytu.", "The low is only half way: price usually needed another 1–2 years to regain the old top.") + "</p></div>" +
      '<div class="sib-grid2 sib-mt"><div class="sib-card"><h3 class="sib-h3">' + pick("Strefy dołka – scenariusze robocze", "Bottom zones – working scenarios") + "</h3>" +
      st.scenarios.rows.map(function (r) { return '<div class="sib-zone"><b>' + esc(r.zone) + '</b> <span class="sib-or">' + esc(r.range) + '</span><div class="sib-small">' + esc(r.note) + "</div></div>"; }).join("") + '<p class="sib-small">' + esc(st.scenarios.source) + "</p></div>" +
      '<div class="sib-card"><h3 class="sib-h3">' + pick("Hossy 2029 i 2033 – hipotezy (USD)", "2029 and 2033 bull runs – hypotheses (USD)") + '</h3><table class="sib-table"><thead><tr><th>' + pick("Scenariusz", "Scenario") + "</th><th>2029</th><th>2033</th></tr></thead><tbody>" +
      st.future.rows.map(function (r) { return "<tr><td>" + esc(r.name) + '<div class="sib-small">' + esc(r.note) + '</div></td><td class="n">' + esc(r.y2029) + '</td><td class="n">' + esc(r.y2033) + "</td></tr>"; }).join("") +
      '</tbody></table><p class="sib-small">' + esc(st.future.source) + " " + pick("Złoto po szczycie z 1980 r. potrzebowało 28 lat na nowy rekord, a po 2011 r. ok. 9 lat. Bitcoin może przełamać 4-letni cykl.", "Gold needed 28 years to beat its 1980 high and ~9 years after 2011. Bitcoin may break the 4-year cycle.") + "</p></div></div>" +
      (st.analogs ? '<details class="sib-more"><summary>' + term("realizedPrice", "Realized Price") + pick(" a ostateczny dołek", " and the final low") + '</summary><div class="sib-card"><table class="sib-table"><thead><tr><th>' + pick("Cykl", "Cycle") + "</th><th>" + pick("Przebicie RP", "RP break") + "</th><th>" + pick("Dołek", "Low") + "</th><th>" + pick("Dalszy spadek", "Further drop") + "</th></tr></thead><tbody>" + st.analogs.rows.map(function (r) { return "<tr><td>" + esc(r.cycle) + "</td><td>" + esc(r.cross) + "</td><td>" + esc(r.final) + "</td><td>" + esc(r.extra_disp) + "</td></tr>"; }).join("") + '</tbody></table><p class="sib-small">' + pick("Odczyty z lat 2015–2022 są przybliżone.", "2015–2022 readings are approximate.") + "</p></div></details>" : "");
  }

  /* ================= eksperci ================= */
  var ACT = { buy: [["Kupuje", "Buying"], "met"], wait: [["Czeka niżej", "Waiting lower"], "near"], cautious: [["Ostrożny", "Cautious"], "near"], out: [["Wyszedł z BTC", "Exited BTC"], "notmet"], none: [["Brak notatki", "No note"], "unknown"] };
  function experts() { return (S.st && S.st.experts) || []; }
  function defaultFollow() { return experts().filter(function (e) { return e.recommended; }).map(function (e) { return e.key; }); }
  function follow() { return U.follow || defaultFollow(); }
  var vf = "all", hideShorts = true;
  function chStatus(e) {
    var ch = (S.st.feeds.channels || {})[e.key];
    if (!e.channel_id) return ["link", pick("tylko link", "link only")];
    if (!ch) return ["pending", pick("oczekuje na pierwsze pobranie", "awaiting first fetch")];
    if (ch.status === "error") return ["error", pick("błąd pobierania", "fetch error")];
    return ["auto", pick("automatycznie", "automatic")];
  }
  function expertCard(e, on, idx, n) {
    var a = ACT[e.stance_action] || ACT.none, s = chStatus(e);
    var url = e.handle ? "https://www.youtube.com/" + e.handle : e.channel_id ? "https://www.youtube.com/channel/" + e.channel_id : e.x_url;
    return '<div class="sib-ex' + (on ? " on" : "") + '"><div class="sib-ex-head"><b>' + esc(e.name) + "</b>" + (e.recommended ? '<span class="sib-tag sib-tag-or">' + pick("polecany", "suggested") + "</span>" : "") + '<span class="sib-tag">' + esc(String(e.lang).toUpperCase()) + "</span>" + '<span class="sib-tag sib-s-' + s[0] + '">' + esc(s[1]) + "</span>" +
      '<span class="sib-ex-acts">' + (on ? '<button type="button" class="sib-icon" data-mv="' + idx + '" data-d="-1" ' + (idx === 0 ? "disabled" : "") + ' aria-label="' + pick("W górę", "Up") + '">▲</button><button type="button" class="sib-icon" data-mv="' + idx + '" data-d="1" ' + (idx === n - 1 ? "disabled" : "") + ' aria-label="' + pick("W dół", "Down") + '">▼</button><button type="button" class="sib-btn sib-ghost sib-btn-sm" data-unf="' + esc(e.key) + '">' + pick("Przestań obserwować", "Unfollow") + "</button>" : '<button type="button" class="sib-btn sib-btn-sm" data-fol="' + esc(e.key) + '">' + pick("Obserwuj", "Follow") + "</button>") + "</span></div>" +
      '<div class="sib-small"><span class="sib-st sib-st-' + a[1] + '">' + esc(e.stance_label || a[0][L() === "en" ? 1 : 0]) + "</span>" + (e.stance_date ? " · " + dfmt(e.stance_date) : "") + (e.stance_src ? " · " + link(e.stance_src, pick("źródło", "source")) : "") + (L() === "en" && e.stance_label ? " · (PL)" : "") + "</div>" +
      '<details><summary>' + pick("Jak myśli", "Approach") + "</summary><p class=\"sib-plain\">" + esc(e.style) + "</p>" + (e.stance_bottom ? '<p class="sib-small">' + pick("Dołek wg autora: ", "Author's bottom: ") + esc(e.stance_bottom) + "</p>" : "") + (e.note ? '<p class="sib-small">' + esc(e.note) + "</p>" : "") + (url ? "<p>" + link(url, pick("Otwórz kanał / stronę", "Open channel / site")) + "</p>" : "") + "</details></div>";
  }
  function renderExperts() {
    var el = $("#sib-experts"), ex = experts(), fol = follow(), byKey = {};
    ex.forEach(function (e) { byKey[e.key] = e; });
    fol = fol.filter(function (k) { return byKey[k]; });
    var rest = ex.filter(function (e) { return fol.indexOf(e.key) < 0; });
    var prio = ["tk", "t21", "phil", "stasiak", "stanek", "jarzombek", "pifagor", "cowen", "strategy", "alden"];
    rest.sort(function (a, b) { var r = function (e) { return (e.region === (L() === "pl" ? "pl" : "global") ? 0 : 100) + (prio.indexOf(e.key) < 0 ? 50 : prio.indexOf(e.key)); }; return r(a) - r(b); });
    var vids = myVideos();
    var list = vids.filter(function (v) { return (!hideShorts || !v.short) && (vf === "all" || v.channel === vf); });
    var feeds = S.st.feeds, fails = Object.keys(feeds.channels || {}).filter(function (k) { return feeds.channels[k].status === "error"; });
    var notes = (S.st.notes || []).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    el.innerHTML =
      '<div class="sib-grid2"><div><h3 class="sib-h3">' + t("exp_follow") + " (" + (fol.length + U.custom.length) + ")</h3>" +
      (fol.length ? fol.map(function (k, i) { return expertCard(byKey[k], true, i, fol.length); }).join("") : '<p class="sib-muted">' + pick("Nikogo nie obserwujesz. Wybierz osoby z listy proponowanych.", "You follow no one. Pick people from the suggested list.") + "</p>") +
      U.custom.map(function (c, i) { var cs = S.custom[c.id || c.url]; var st = c.type !== "yt" ? ["link", pick("tylko link", "link only")] : cs && cs.error ? ["error", pick("błąd", "error")] : cs ? ["auto", pick("automatycznie", "automatic")] : ["pending", pick("oczekuje", "pending")]; return '<div class="sib-ex on"><div class="sib-ex-head"><b>' + esc(c.title || c.url) + '</b><span class="sib-tag">' + pick("własne", "custom") + '</span><span class="sib-tag sib-s-' + st[0] + '">' + st[1] + '</span><span class="sib-ex-acts"><button type="button" class="sib-btn sib-ghost sib-btn-sm" data-rmc="' + i + '">' + pick("Usuń", "Remove") + '</button></span></div><div class="sib-small">' + link(c.url, c.url) + (cs && cs.error ? " · " + esc(cs.error) : "") + "</div></div>"; }).join("") +
      '<h3 class="sib-h3 sib-mt">' + t("exp_add") + '</h3><form id="sib-addsrc" class="sib-wl-row" novalidate><input name="u" placeholder="https://www.youtube.com/@nazwa · https://x.com/… · https://…" aria-label="' + t("exp_add") + '"><button class="sib-btn" type="submit">' + pick("Dodaj", "Add") + '</button></form><p class="sib-msg" id="sib-addmsg" role="status"></p>' +
      '<p class="sib-small">' + pick("YouTube: filmy pobiera serwer z oficjalnego kanału RSS (co najwyżej co 3 h). X i strony: zapisujemy tylko link (brak darmowego, legalnego dostępu do treści). Własne źródła zapisują się tylko w tej przeglądarce.", "YouTube: videos are fetched by the server from the official RSS feed (at most every 3 h). X and websites: we only save the link (no free, legal access to content). Custom sources are stored only in this browser.") + "</p></div>" +
      "<div><h3 class=\"sib-h3\">" + t("exp_suggest") + "</h3>" + rest.map(function (e) { return expertCard(e, false); }).join("") + "</div></div>" +
      '<div class="sib-card sib-mt"><h3 class="sib-h3">' + t("videos") + '</h3><div class="sib-chips">' + [["all", pick("Wszyscy obserwowani", "All followed")]].concat(fol.filter(function (k) { return byKey[k].channel_id; }).map(function (k) { return [k, byKey[k].name]; })).map(function (x) { return '<button type="button" class="sib-chip' + (vf === x[0] ? " on" : "") + '" data-vf="' + esc(x[0]) + '">' + esc(x[1]) + "</button>"; }).join("") + '<button type="button" class="sib-chip' + (hideShorts ? "" : " on") + '" data-shorts>' + (hideShorts ? pick("Pokaż shorty", "Show shorts") : pick("Shorty widoczne", "Shorts shown")) + "</button></div>" +
      '<div class="sib-vids">' + (list.length ? list.slice(0, 12).map(vidItem).join("") : '<p class="sib-muted">' + pick("Brak filmów dla tego wyboru.", "No videos for this selection.") + "</p>") + "</div>" +
      '<p class="sib-small">' + pick("Filmy wykrywamy w kanałach RSS YouTube (tytuł, data, link, opis autora) – nie oglądamy ich i nie streszczamy automatycznie. Ostatnie sprawdzenie: ", "Videos are detected via YouTube RSS (title, date, link, author's description) – we do not watch or auto-summarise them. Last check: ") + (feeds.updated ? ago(feeds.updated) : "—") + "." + (fails.length ? " " + pick("Chwilowo niedostępne: ", "Temporarily unavailable: ") + esc(fails.map(function (k) { return (byKey[k] || {}).name || k; }).join(", ")) + "." : "") + "</p></div>" +
      (notes.length ? '<details class="sib-more"><summary>' + t("notes") + " (" + notes.length + ')</summary><div class="sib-card"><p class="sib-small">' + pick("Krótkie notatki redakcji (nasze słowa, nie opis autora) z datą i linkiem. Oznaczone „historyczna” dotyczą minionych analiz.", "Short editorial notes (our words, not the author's) with a date and link. “Historical” ones refer to past analyses.") + "</p>" +
        notes.map(function (n) { return '<div class="sib-note-i"><div class="sib-small"><b>' + esc(n.expert) + "</b> · " + esc(n.date) + (n.historical ? ' · <span class="sib-tag">' + pick("historyczna", "historical") + "</span>" : "") + "</div><div><b>" + esc(n.title) + "</b></div><div class=\"sib-plain\">" + esc(n.text) + "</div>" + (n.url ? '<div class="sib-small">' + link(n.url) + "</div>" : "") + "</div>"; }).join("") + "</div></details>" : "") +
      trackRecord();
  }
  function myVideos() {
    var fol = follow(), vids = (S.st.feeds.videos || []).filter(function (v) { return fol.indexOf(v.channel) >= 0; });
    U.custom.forEach(function (c) { var f = S.custom[c.id]; if (f && f.videos) f.videos.forEach(function (v) { vids.push(Object.assign({}, v, { channel: "custom:" + c.id, author: f.author })); }); });
    var names = {}; experts().forEach(function (e) { names[e.key] = e.name; });
    vids.forEach(function (v) { if (!v.author) v.author = names[v.channel] || ""; });
    return vids.sort(function (a, b) { return String(b.published).localeCompare(String(a.published)); });
  }
  function vidItem(v) {
    var isNew = v.first_seen && (Date.now() - new Date(v.first_seen)) < 2 * DAY && (Date.now() - new Date(v.published)) < 3 * DAY;
    return '<div class="sib-vid">' + (S.st.thumbs ? '<a href="' + esc(v.url) + '" target="_blank" rel="noopener" tabindex="-1"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + esc(v.id) + '/mqdefault.jpg"></a>' : '<a class="sib-play" href="' + esc(v.url) + '" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">▶</a>') +
      '<div><div class="sib-small"><b>' + esc(v.author) + "</b> · " + ago(v.published) + (v.short ? ' · <span class="sib-tag">short</span>' : "") + (isNew ? ' · <span class="sib-tag sib-tag-or">' + pick("nowy", "new") + "</span>" : "") + "</div>" +
      '<a class="sib-vt" href="' + esc(v.url) + '" target="_blank" rel="noopener">' + esc(v.title) + "</a>" +
      (v.levels && v.levels.length ? '<div class="sib-small">' + pick("Poziomy cen w tytule: ", "Price levels in title: ") + v.levels.map(function (l) { return "$" + nf(l); }).join(", ") + "</div>" : "") +
      (v.desc ? '<div class="sib-small sib-desc">' + pick("Opis autora: ", "Author's description: ") + esc(v.desc) + "</div>" : "") + "</div></div>";
  }
  var trf = "mine";
  function trackRecord() {
    var tr = S.stat && S.stat.track_record; if (!tr || !tr.rows) return "";
    var MAP = [["Trader21", "t21"], ["Tonie Kapitał", "tk"], ["Phil Konieczny", "phil"], ["Crypto Stasiak", "stasiak"], ["Stanek", "stanek"], ["Kamil Jarz", "jarzombek"], ["Benjamin Cowen", "cowen"], ["Michael Saylor", "strategy"], ["Pifagor", "pifagor"]];
    var key = function (n) { var m = MAP.filter(function (x) { return String(n).indexOf(x[0]) === 0; })[0]; return m ? m[1] : null; };
    var fol = follow(), mine = tr.rows.filter(function (r) { return fol.indexOf(key(r.expert)) >= 0; });
    var sel = trf === "mine" && mine.length ? mine : tr.rows;
    var stt = tr.stats || {};
    return '<details class="sib-more"><summary>' + t("track") + '</summary><div class="sib-card"><p class="sib-plain">' + esc(tr.lesson || "") + "</p>" +
      '<div class="sib-kpis sib-kpis4"><div><div class="sib-k">' + pick("Prognozy szczytu za wysokie", "Top forecasts too high") + '</div><div class="sib-v">' + (stt.n_top_too_high != null ? stt.n_top_too_high : "—") + " / " + (stt.n_top != null ? stt.n_top : "—") + '</div></div><div><div class="sib-k">' + pick("Mediana błędu szczytu", "Median top error") + '</div><div class="sib-v">+' + nf(stt.median_error_top_pct, 0) + '%</div></div><div><div class="sib-k">' + pick("Mediana błędu dołka", "Median bottom error") + '</div><div class="sib-v">' + nf(stt.median_abs_error_low_pct, 0) + '%</div></div><div><div class="sib-k">' + pick("Prognoz", "Forecasts") + '</div><div class="sib-v">' + tr.rows.length + "</div></div></div>" +
      '<div class="sib-chips"><button type="button" class="sib-chip' + (trf === "mine" ? " on" : "") + '" data-trf="mine"' + (mine.length ? "" : " disabled") + ">" + pick("Moi eksperci", "My experts") + " (" + mine.length + ')</button><button type="button" class="sib-chip' + (trf === "all" ? " on" : "") + '" data-trf="all">' + pick("Wszyscy", "All") + " (" + tr.rows.length + ")</button></div>" +
      '<div class="sib-scroll"><table class="sib-table"><thead><tr><th>' + pick("Autor", "Author") + "</th><th>" + pick("Cykl", "Cycle") + "</th><th>" + pick("Prognoza", "Forecast") + "</th><th>" + pick("Wynik", "Actual") + "</th><th>" + pick("Błąd", "Error") + "</th><th>Status</th></tr></thead><tbody>" +
      sel.map(function (r) { return "<tr><td>" + esc(r.expert) + '<div class="sib-small">' + esc(r.claim) + "</div></td><td>" + esc(r.cycle) + " · " + esc(r.type) + "</td><td>" + esc(r.forecast_display) + "</td><td>" + esc(r.actual_display) + '</td><td class="n">' + (r.error_pct == null ? "—" : pct(r.error_pct, 0)) + "</td><td>" + esc(r.status) + (r.source_url ? " · " + link(r.source_url) : "") + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="sib-small">' + esc(tr.description || "") + " " + pick("Stan z ", "As of ") + dfmt(tr.updated) + ".</p></div></details>";
  }
  function expEvents() {
    var el = $("#sib-experts");
    el.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var fol = follow().slice();
      if (b.dataset.fol) { fol.push(b.dataset.fol); U.follow = fol; saveU(); renderExperts(); }
      else if (b.dataset.unf) { U.follow = fol.filter(function (k) { return k !== b.dataset.unf; }); saveU(); renderExperts(); }
      else if (b.dataset.mv != null) { var i = +b.dataset.mv, j = i + (+b.dataset.d); if (j >= 0 && j < fol.length) { var x = fol[i]; fol[i] = fol[j]; fol[j] = x; U.follow = fol; saveU(); renderExperts(); } }
      else if (b.dataset.rmc != null) { U.custom.splice(+b.dataset.rmc, 1); saveU(); renderExperts(); }
      else if (b.dataset.vf) { vf = b.dataset.vf; renderExperts(); }
      else if (b.hasAttribute("data-shorts")) { hideShorts = !hideShorts; renderExperts(); }
      else if (b.dataset.trf) { trf = b.dataset.trf; renderExperts(); var d = $("#sib-experts details.sib-more:last-of-type"); if (d) d.open = true; }
    });
    el.addEventListener("submit", async function (e) {
      if (e.target.id !== "sib-addsrc") return; e.preventDefault();
      var raw = e.target.elements.u.value.trim(), msg = $("#sib-addmsg"), u;
      try { u = new URL(/^https?:\/\//.test(raw) ? raw : "https://" + raw); } catch (er) { return say(msg, pick("To nie wygląda na link.", "This does not look like a link."), "warn"); }
      if (u.protocol !== "https:" && u.protocol !== "http:") return say(msg, pick("Dozwolone są tylko linki http(s).", "Only http(s) links are allowed."), "warn");
      var host = u.hostname.replace(/^www\.|^m\./, ""), src = { url: u.href.slice(0, 300), type: "web", title: "" };
      if (host === "youtube.com") {
        var mId = u.pathname.match(/\/channel\/(UC[\w-]{22})/), mH = u.pathname.match(/^\/(@[\w.\-]{3,40})/);
        var known = experts().filter(function (x) { return (mId && x.channel_id === mId[1]) || (mH && x.handle && x.handle.toLowerCase() === mH[1].toLowerCase()); })[0];
        if (known) { U.follow = follow().filter(function (k) { return k !== known.key; }).concat([known.key]); saveU(); renderExperts(); return say($("#sib-addmsg"), known.name + pick(" jest w katalogu – dodaliśmy do obserwowanych.", " is in the catalogue – added to followed."), "ok"); }
        if (!mId && !mH) return say(msg, pick("Wklej link do kanału: youtube.com/@nazwa lub youtube.com/channel/UC…", "Paste a channel link: youtube.com/@name or youtube.com/channel/UC…"), "warn");
        if (STATIC) { src.type = "web"; src.title = mH ? mH[1] : "YouTube"; }
        else {
        src.type = "yt"; say(msg, pick("Sprawdzam kanał…", "Checking the channel…"), "");
        try { var f = await getJSON(api("channel", mId ? "id=" + mId[1] : "handle=" + encodeURIComponent(mH[1]))); src.id = f.id; src.title = f.author; S.custom[f.id] = f; }
        catch (er) { return say(msg, pick("Nie udało się znaleźć kanału albo serwer jest chwilowo zajęty. Spróbuj później.", "Could not find the channel or the server is busy. Try later."), "warn"); }
        }
      } else if (host === "x.com" || host === "twitter.com") { src.type = "x"; src.title = u.pathname.split("/")[1] ? "@" + u.pathname.split("/")[1] : "X"; }
      else src.title = host;
      if (U.custom.some(function (c) { return c.url === src.url || (src.id && c.id === src.id); })) return say(msg, pick("To źródło już jest na liście.", "This source is already listed."), "warn");
      U.custom.push(src); saveU(); renderExperts();
      say($("#sib-addmsg"), pick("Dodano: ", "Added: ") + (src.title || src.url) + (src.type === "yt" ? "" : pick(" (tylko link)", " (link only)")), "ok");
    });
  }
  async function loadCustom() {
    if (STATIC) return;
    var yt = U.custom.filter(function (c) { return c.type === "yt" && c.id; });
    for (var i = 0; i < yt.length; i++) {
      try { S.custom[yt[i].id] = await getJSON(api("channel", "id=" + yt[i].id)); } catch (e) { S.custom[yt[i].id] = { error: pick("chwilowo niedostępny", "temporarily unavailable") }; }
    }
  }

  /* ================= makro ================= */
  function renderMacro(m) {
    var st = S.stat || {}, sig = (st.c18_signals && st.c18_signals.rows) || [], hist = (st.c18_hist && st.c18_hist.rows) || [], ex = (st.c18_experts && st.c18_experts.rows) || [], etf = (st.etf && st.etf.rows) || [];
    var mrow = function (id, label, f) { var x = m[id]; var stale = x && (Date.now() - Date.parse(x.date)) / DAY > 45; return "<div><dt>" + label + "</dt><dd>" + (x ? f(x.value) + ' <span class="sib-small">' + dfmt(x.date) + (stale ? ' · <span class="sib-warn">' + pick("nieaktualne", "stale") + "</span>" : "") + (x.source && /^https?:/.test(x.source) ? " · " + link(x.source) : "") + "</span>" : '<span class="sib-muted">' + t("nodata") + "</span>") + "</dd></div>"; };
    var cls = { green: "met", orange: "near", red: "notmet" };
    $("#sib-macro").innerHTML =
      '<div class="sib-grid2"><div class="sib-card"><h3 class="sib-h3">' + pick("Najważniejsze odczyty", "Key readings") + '</h3><dl class="sib-dl">' +
      mrow("fedTrend", term("liquidity", pick("Kierunek stóp Fed", "Fed rate direction")), function (v) { return v > 0 ? pick("podwyżki", "hikes") : v < 0 ? pick("obniżki", "cuts") : pick("bez zmian", "on hold"); }) +
      mrow("cpi", pick("Inflacja CPI w USA", "US CPI inflation"), function (v) { return nf(v, 1) + "%"; }) +
      mrow("hySpread", term("cycle18", pick("Spread obligacji HY", "High-yield spread")), function (v) { return nf(v) + " pb"; }) +
      mrow("etfFlow13d", term("etf", pick("ETF BTC, 13 sesji", "BTC ETFs, 13 sessions")), function (v) { return (v >= 0 ? "+" : "−") + nf(Math.abs(v)) + pick(" mln USD", " M USD"); }) +
      mrow("strategyAvgCost", pick("Strategy: średni koszt BTC", "Strategy: avg BTC cost"), function (v) { return money(v); }) +
      "</dl>" + (etf.length ? etfBars(etf) : "") + "</div>" +
      '<div class="sib-card"><h3 class="sib-h3">' + term("cycle18", pick("Cykl 18-letni – sygnały", "18-year cycle – signals")) + "</h3>" + '<ul class="sib-conds">' + sig.map(function (r) { return '<li><span class="sib-st sib-st-' + (cls[r.status] || "unknown") + '">' + esc(r.status_label) + "</span><div><b>" + esc(r.name) + '</b><div class="sib-small">' + esc(r.current) + " · " + esc(r.date) + " · " + link(r.source) + "</div></div></li>"; }).join("") + "</ul>" +
      '<p class="sib-small">' + pick("Statusy z ręcznej oceny (12.2026). Teoria Freda Harrisona opiera się na kilku obserwacjach (1973–75, 1989–91, 2007–09). Brak danych potwierdzających kryzys = brak wniosku o kryzysie.", "Statuses from manual review (12.2026). Fred Harrison's theory rests on a few observations (1973–75, 1989–91, 2007–09). No confirming data = no crisis conclusion.") + "</p></div></div>" +
      '<details class="sib-more"><summary>' + pick("Historia kryzysów i opinie autorów", "Crisis history and authors' views") + '</summary><div class="sib-card"><div class="sib-scroll"><table class="sib-table"><thead><tr><th>' + pick("Szczyt", "Peak") + "</th><th>" + pick("Kryzys", "Crisis") + "</th><th>S&amp;P 500</th><th>BTC</th></tr></thead><tbody>" + hist.map(function (r) { return '<tr class="' + (r.id === "2026" ? "cur" : "") + '"><td>' + esc(r.peak) + "</td><td>" + esc(r.label) + "</td><td>" + esc(r.spx) + "</td><td>" + esc(r.btc) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      ex.map(function (r) { return '<div class="sib-note-i"><b>' + esc(r.who) + '</b><div class="sib-small">' + pick("Szczyt: ", "Peak: ") + esc(r.peak) + " · " + pick("Kryzys: ", "Crisis: ") + esc(r.crisis) + "</div><div class=\"sib-small\">" + esc(r.detail) + " · " + link(r.src) + "</div></div>"; }).join("") + "</div></details>";
  }
  function etfBars(rows) {
    var W = 600, H = 120, mid = H / 2, mx = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.flow); })) || 1, bw = W / rows.length, sum = rows.reduce(function (a, r) { return a + r.flow; }, 0);
    return '<svg class="sib-chart" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="ETF"><line x1="0" x2="' + W + '" y1="' + mid + '" y2="' + mid + '" stroke="#333"/>' + rows.map(function (r, i) { var h = Math.abs(r.flow) / mx * (mid - 6), y = r.flow >= 0 ? mid - h : mid; return '<rect x="' + (i * bw + 2) + '" y="' + y + '" width="' + (bw - 4) + '" height="' + Math.max(h, 1) + '" fill="' + (r.flow >= 0 ? "#4fd1a5" : "#ff7f7f") + '"><title>' + esc(r.date) + ": " + nf(r.flow, 1) + "</title></rect>"; }).join("") + "</svg>" +
      '<p class="sib-small">' + pick("Przepływy ETF z ", "ETF flows over ") + rows.length + pick(" sesji: ", " sessions: ") + (sum >= 0 ? "+" : "−") + nf(Math.abs(sum)) + pick(" mln USD (Farside, dane archiwalne z projektu).", " M USD (Farside, archived project data).") + "</p>";
  }

  /* ================= akademia ================= */
  var acQ = "";
  function terms() { return (S.st && S.st.academy) || []; }
  function tf(x, f) { return x[f + "_" + L()] || x[f + "_pl"] || ""; }
  function renderAcademy() {
    var q = acQ.toLowerCase(), list = terms().filter(function (x) { return !q || (tf(x, "name") + " " + tf(x, "def")).toLowerCase().indexOf(q) >= 0; });
    var FAQ = [
      [pick("Czym jest ta strona?", "What is this site?"), pick("Darmowym narzędziem edukacyjnym o bitcoinie. Nie jest giełdą, nie przechowuje pieniędzy i nie mówi, co masz zrobić.", "A free educational tool about bitcoin. It is not an exchange, holds no money and does not tell you what to do.")],
      [pick("Skąd są dane?", "Where does the data come from?"), pick("Cena i Fear & Greed: alternative.me (pobiera serwer co 15 minut). Kursy walut: NBP. Filmy: oficjalne kanały RSS YouTube. Wskaźniki on-chain i makro: ręczne odczyty z datą i linkiem do źródła. Bez internetu zobaczysz ostatnie dane z oznaczeniem.", "Price and Fear & Greed: alternative.me (fetched by the server every 15 min). FX: NBP. Videos: official YouTube RSS. On-chain and macro: manual readings with a date and source link. Offline you see the last data, marked.")],
      [pick("Czy wyniki 0–100 mówią, kiedy kupić?", "Do the 0–100 scores say when to buy?"), pick("Nie. Porównują dzisiejsze odczyty z historią według jawnych reguł. To nie jest prawdopodobieństwo zysku. Historia BTC to tylko kilka cykli.", "No. They compare today's readings with history using published rules. They are not a probability of profit. BTC history is only a few cycles.")],
      [pick("Czy moje dane są bezpieczne?", "Is my data safe?"), pick("Portfel i ustawienia są tylko w Twojej przeglądarce. Na serwer trafia wyłącznie adres e-mail, jeśli sam zapiszesz się na listę oczekujących.", "Portfolio and settings stay in your browser. Only your e-mail reaches the server, and only if you join the waitlist.")],
      [pick("Czy to porada inwestycyjna?", "Is this investment advice?"), pick("Nie. Decyzje podejmujesz sam i na własne ryzyko. Nie inwestuj pieniędzy, których utraty nie zniesiesz, i nie kupuj wszystkiego naraz.", "No. You decide at your own risk. Do not invest money you cannot afford to lose, and do not buy everything at once.")]
    ];
    $("#sib-academy").innerHTML = '<div class="sib-card sib-warncard"><h3 class="sib-h3">⚠ ' + t("security") + '</h3><ul class="sib-why"><li>' + pick("Nigdy nie podawaj nikomu seed phrase (12/24 słów). Ta strona nigdy o nią nie poprosi.", "Never share your seed phrase (12/24 words). This site will never ask for it.") + "</li><li>" + pick("„Gwarantowany zysk”, presja czasu, „doradca” z komunikatora = oszustwo.", "“Guaranteed profit”, time pressure, an “adviser” on a messenger = scam.") + "</li><li>" + pick("Bitcoin może stracić 75–90% wartości w bessie. Możesz stracić całość wpłaconych środków.", "Bitcoin can lose 75–90% in a bear market. You can lose everything you put in.") + "</li></ul>" + term("security", pick("Więcej o bezpieczeństwie", "More on security")) + " · " + term("scams", pick("Oszustwa", "Scams")) + "</div>" +
      '<input type="search" class="sib-search" id="sib-acq" placeholder="' + t("search") + '" value="' + esc(acQ) + '" aria-label="' + t("search") + '">' +
      '<div class="sib-terms">' + list.map(function (x) { return '<button type="button" class="sib-termcard" data-term="' + esc(x.id) + '"><b>' + esc(tf(x, "name")) + "</b><span>" + esc(tf(x, "def")) + "</span></button>"; }).join("") + (list.length ? "" : '<p class="sib-muted">' + pick("Brak wyników.", "No results.") + "</p>") + "</div>" +
      '<h3 class="sib-h3 sib-mt">' + t("faq") + "</h3>" + FAQ.map(function (f) { return '<details class="sib-qa"><summary>' + esc(f[0]) + '</summary><p class="sib-plain">' + esc(f[1]) + "</p></details>"; }).join("");
  }
  function openTerm(id) {
    var x = terms().filter(function (y) { return y.id === id; })[0]; if (!x) return;
    var row = function (k, l) { var v = tf(x, k); return v ? "<dt>" + l + "</dt><dd>" + esc(v) + "</dd>" : ""; };
    $("#sib-term-body").innerHTML = '<h3 id="sib-term-title" class="sib-h2">' + esc(tf(x, "name")) + '</h3><dl class="sib-termdl">' + row("def", pick("Definicja", "Definition")) + row("low", pick("Niski odczyt", "Low reading")) + row("high", pick("Wysoki odczyt", "High reading")) + row("example", pick("Przykład", "Example")) + row("limits", pick("Ograniczenia", "Limitations")) + "</dl>" + (x.source ? '<p class="sib-small">' + link(x.source) + "</p>" : "");
    openModal("#sib-term");
  }
  var lastFocus = null;
  function openModal(sel) { lastFocus = document.activeElement; var m = $(sel); m.hidden = false; document.documentElement.classList.add("sib-noscroll"); var f = m.querySelector("button, input, a"); if (f) f.focus(); }
  function closeModal(sel) { $(sel).hidden = true; if ($("#sib-guide").hidden && $("#sib-term").hidden) document.documentElement.classList.remove("sib-noscroll"); if (lastFocus) lastFocus.focus(); }

  /* ================= symulator ================= */
  var SIM = { capital: 10000, tr: [[100, 40], [85, 30], [70, 30]], exit: 160000, fee: 0.5, tax: 19, years: 3, fxNow: null, fxExit: null };
  function simCalc(sc) {
    var p = priceUsd() || 50000, shares = sc.tr.reduce(function (a, x) { return a + (+x[1] > 0 ? +x[1] : 0); }, 0) || 1;
    var cap = sc.capital / perUsd(U.cur), btc = 0, spent = 0;
    sc.tr.forEach(function (x) { var share = +x[1] > 0 ? +x[1] / shares : 0, price = p * (+x[0] || 100) / 100; if (!(share > 0)) return; var c = cap * share; spent += c; btc += c * (1 - sc.fee / 100) / price; });
    var gross = btc * sc.exitUsd * (1 - sc.fee / 100);
    var fxRatio = U.cur === "USD" ? 1 : (sc.fxExit || perUsd(U.cur)) / perUsd(U.cur);
    var grossLocal = gross * fxRatio, gain = grossLocal - cap, tax = gain > 0 ? gain * sc.tax / 100 : 0, net = grossLocal - tax, mult = cap > 0 ? net / cap : 0;
    var cagr = sc.years > 0 && mult > 0 ? Math.pow(mult, 1 / sc.years) - 1 : null;
    return { btc: btc, avg: btc > 0 ? spent * (1 - sc.fee / 100) / btc : null, net: net, tax: tax, profit: net - cap, mult: mult, cagr: cagr, cap: cap };
  }
  function renderSim() {
    var p = priceUsd();
    var cur = U.cur, exitUsd = SIM.exit;
    var res = simCalc(Object.assign({}, SIM, { exitUsd: exitUsd }));
    var scen = [[pick("Spadek o 50% od dziś", "50% drop from today"), p ? p * 0.5 : 25000], [pick("Stagnacja (cena jak dziś)", "Stagnation (price as today)"), p || 50000], [pick("Powrót do ATH", "Back to ATH"), (athObj() || { value: 126000 }).value], [pick("Ekstrapolacja 2029 (~160 tys.)", "2029 extrapolation (~160k)"), 160000], [pick("Umiarkowana adopcja (~200 tys.)", "Moderate adoption (~200k)"), 200000]];
    $("#sib-sim").innerHTML = '<div class="sib-grid2"><div class="sib-card"><form id="sib-simf" class="sib-fields" novalidate>' +
      '<label>' + pick("Kwota", "Amount") + " (" + esc(cur) + ')<input name="capital" inputmode="decimal" value="' + SIM.capital + '"></label>' +
      '<label>' + pick("Cena wyjścia (USD)", "Exit price (USD)") + '<input name="exit" inputmode="decimal" value="' + SIM.exit + '"></label>' +
      '<label>' + pick("Prowizja (% za transakcję)", "Fee (% per trade)") + '<input name="fee" inputmode="decimal" value="' + SIM.fee + '"></label>' +
      '<label>' + pick("Podatek od zysku (%, hipotetycznie)", "Tax on gains (%, hypothetical)") + '<input name="tax" inputmode="decimal" value="' + SIM.tax + '"></label>' +
      '<label>' + pick("Lata do wyjścia", "Years to exit") + '<input name="years" inputmode="decimal" value="' + SIM.years + '"></label>' +
      (cur !== "USD" ? '<label>' + pick("Kurs ", "Rate ") + "USD/" + esc(cur) + pick(" przy wyjściu", " at exit") + '<input name="fxExit" inputmode="decimal" value="' + (SIM.fxExit || nf(perUsd(cur), 4)) + '"></label>' : "") +
      '<div class="sib-wide"><b>' + pick("Zakupy w częściach", "Buying in parts") + '</b><p class="sib-small">' + pick("Cena jako % dzisiejszej (100 = dziś, 85 = o 15% niżej) i udział kwoty. Niższe poziomy mogą nie zostać osiągnięte.", "Price as % of today (100 = today, 85 = 15% lower) and share of the amount. Lower levels may never be reached.") + "</p>" +
      SIM.tr.map(function (x, i) { return '<div class="sib-trrow"><span>' + (i + 1) + '.</span><label>' + pick("cena %", "price %") + '<input data-tr="' + i + '" data-c="0" inputmode="decimal" value="' + x[0] + '"></label><label>' + pick("udział", "share") + '<input data-tr="' + i + '" data-c="1" inputmode="decimal" value="' + x[1] + '"></label></div>'; }).join("") + "</div></form></div>" +
      '<div class="sib-card"><h3 class="sib-h3">' + pick("Wynik", "Result") + '</h3><dl class="sib-dl">' +
      "<div><dt>" + pick("Kupione BTC", "BTC bought") + "</dt><dd>" + nf(res.btc, 6) + "</dd></div>" +
      "<div><dt>" + pick("Średnia cena zakupu", "Average buy price") + "</dt><dd>" + (res.avg ? money(res.avg, "USD") : "—") + "</dd></div>" +
      "<div><dt>" + pick("Podatek (hipotetyczny)", "Tax (hypothetical)") + "</dt><dd>" + money(res.tax) + "</dd></div>" +
      "<div><dt>" + pick("Na koniec, netto", "Net at the end") + "</dt><dd><b>" + money(res.net) + "</b></dd></div>" +
      "<div><dt>" + pick("Zysk / strata", "Profit / loss") + '</dt><dd class="' + (res.profit >= 0 ? "up" : "dn") + '">' + (res.profit >= 0 ? "+" : "−") + money(Math.abs(res.profit)) + " (×" + nf(res.mult, 2) + ")</dd></div>" +
      "<div><dt>" + term("cagr", "CAGR") + "</dt><dd>" + (res.cagr == null ? "—" : pct(res.cagr * 100, 1) + pick(" rocznie", " a year")) + "</dd></div></dl>" +
      "<h4>" + pick("Ten sam plan przy różnych cenach wyjścia", "The same plan at different exit prices") + '</h4><table class="sib-table"><tbody>' +
      scen.map(function (s) { var r = simCalc(Object.assign({}, SIM, { exitUsd: s[1] })); return "<tr><td>" + esc(s[0]) + '<div class="sib-small">$' + nf(s[1]) + '</div></td><td class="n ' + (r.profit >= 0 ? "up" : "dn") + '">' + (r.profit >= 0 ? "+" : "−") + money(Math.abs(r.profit)) + '</td><td class="n">' + (r.cagr == null ? "—" : pct(r.cagr * 100, 0)) + "</td></tr>"; }).join("") +
      '</tbody></table><p class="sib-small">' + pick("Założenia: cena bieżąca jako punkt odniesienia, ta sama prowizja przy kupnie i sprzedaży, podatek tylko od dodatniego wyniku (w Polsce 19% od dochodu z kryptoaktywów – sprawdź aktualne przepisy). Bez inflacji i kosztu alternatywnego. To nie jest prognoza.", "Assumptions: today's price as reference, the same fee on buy and sell, tax only on positive results (Poland: 19% on crypto income – check current law). No inflation or opportunity cost. Not a forecast.") + "</p></div></div>";
  }
  function simEvents() {
    $("#sib-sim").addEventListener("change", function (e) {
      var i = e.target; var v = num(i.value);
      if (i.dataset.tr != null) { SIM.tr[+i.dataset.tr][+i.dataset.c] = v == null ? 0 : Math.max(0, v); }
      else if (i.name && v != null) { SIM[i.name] = i.name === "fxExit" ? v : Math.max(0, v); }
      renderSim();
    });
  }

  /* ================= lista oczekujących ================= */
  async function getJSON(url, ms) {
    var c = new AbortController(), to = setTimeout(function () { c.abort(); }, ms || 12000);
    try { var r = await fetch(url, { signal: c.signal, credentials: "same-origin" }); var j = await r.json(); if (!r.ok) throw new Error(j && j.message || r.status); return j; } finally { clearTimeout(to); }
  }
  function wlEvents() {
    $$("[data-wl]").forEach(function (f) {
      f.addEventListener("submit", async function (e) {
        e.preventDefault();
        var msg = f.querySelector(".sib-msg"), btn = f.querySelector("button[type=submit]"), em = f.elements.email.value.trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(em)) return say(msg, t("wl_bad"), "warn");
        if (!f.elements.consent.checked) return say(msg, t("wl_consent"), "warn");
        if (STATIC) return say(msg, pick("To wersja podglądowa strony. Zapisy ruszą po instalacji na WordPressie – Twój adres nie został nigdzie wysłany ani zapisany.", "This is a preview version. Sign-ups will open after the WordPress launch – your address was not sent or stored anywhere."), "warn");
        btn.disabled = true; say(msg, t("wl_sending"), "");
        try {
          var r = await fetch(api("subscribe"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: em, consent: true, lang: L(), website: f.elements.website.value, stamp: f.elements.stamp.value }) });
          var j = await r.json();
          say(msg, j.message || t("wl_fail"), r.ok ? "ok" : "warn");
          if (r.ok) { f.reset(); f.elements.lang.value = L(); }
        } catch (er) { say(msg, t("wl_fail"), "warn"); }
        finally { btn.disabled = false; }
      });
    });
    var q = new URLSearchParams(location.search).get("sib_msg");
    if (q) {
      var map = { confirmed: ["msg_confirmed", "ok"], already: ["msg_already", "ok"], expired: ["msg_expired", "warn"], invalid: ["msg_invalid", "warn"], removed: ["msg_removed", "ok"], saved: ["msg_saved", "ok"] };
      var m = map[q] || (q.indexOf("form_") === 0 ? ["wl_fail", "warn"] : null);
      if (m) { var target = $("#zapis .sib-msg"); say(target, t(m[0]), m[1]); setTimeout(function () { document.getElementById("zapis").scrollIntoView(); }, 300); }
      history.replaceState(null, "", location.pathname + location.hash);
    }
  }

  /* ================= samouczek ================= */
  var g = 0, G = {};
  var GN = 6;
  function openGuide() { g = 0; G = { lang: L(), cur: U.cur, exp: U.exp, bought: U.bought, budget: U.budget, goal: U.goal, follow: follow().slice() }; drawGuide(); openModal("#sib-guide"); }
  function closeGuide(done) {
    if (done) { Object.assign(U, { exp: G.exp, bought: G.bought, budget: G.budget, goal: G.goal, follow: G.follow }); }
    U.onboarded = true; saveU(); closeModal("#sib-guide"); renderAll(); showHints();
    if (done && G.bought === "yes") document.getElementById("portfel").scrollIntoView({ behavior: "smooth" });
  }
  function choice(key, opts) { return '<div class="sib-choice">' + opts.map(function (o) { return '<button type="button" data-g="' + key + '" data-v="' + o[0] + '" class="' + (G[key] === o[0] ? "on" : "") + '">' + esc(o[1]) + "</button>"; }).join("") + "</div>"; }
  function drawGuide() {
    $("#sib-g-bar").style.width = ((g + 1) / GN * 100) + "%";
    $("#sib-g-back").style.visibility = g ? "visible" : "hidden";
    var b = $("#sib-g-body"), next = $("#sib-g-next"), step = '<div class="sib-small">' + pick("Krok ", "Step ") + (g + 1) + pick(" z ", " of ") + GN + "</div>";
    next.textContent = g === GN - 1 ? t("done") : t("next");
    if (g === 0) b.innerHTML = step + '<h2 id="sib-g-title" class="sib-h2">' + pick("Witaj! Język i waluta", "Welcome! Language and currency") + '</h2><p class="sib-plain">' + pick("Ta strona nie mówi, co masz zrobić. Pomaga zrozumieć rynek. Odpowiedzi zapiszą się tylko w tej przeglądarce.", "This site does not tell you what to do. It helps you understand the market. Answers are saved only in this browser.") + "</p>" + choice("lang", [["pl", "Polski"], ["en", "English"]]) + choice("cur", [["PLN", "PLN"], ["USD", "USD"], ["EUR", "EUR"]]);
    if (g === 1) b.innerHTML = step + '<h2 id="sib-g-title" class="sib-h2">' + pick("Jakie masz doświadczenie?", "What is your experience?") + "</h2>" + choice("exp", [["new", pick("Dopiero zaczynam", "Just starting")], ["some", pick("Trochę wiem", "I know a bit")], ["adv", pick("Znam wskaźniki on-chain", "I know on-chain metrics")]]);
    if (g === 2) b.innerHTML = step + '<h2 id="sib-g-title" class="sib-h2">' + pick("Czy już kupowałeś kryptowaluty?", "Have you bought crypto before?") + "</h2>" + choice("bought", [["yes", pick("Tak – dodam transakcje w portfelu", "Yes – I will add transactions")], ["no", pick("Nie – zacznę od pustego portfela", "No – start with an empty portfolio")]]) +
      '<label class="sib-inline">' + pick("Budżet (opcjonalnie, ", "Budget (optional, ") + esc(G.cur) + ')<input data-gb inputmode="decimal" value="' + (G.budget || "") + '"></label><p class="sib-small">' + pick("Zasada: inwestuj tylko kwotę, której utratę zniesiesz. Transakcje (monety, ilości, ceny, daty) możesz dodać później.", "Rule: only invest what you can afford to lose. Transactions (coins, amounts, prices, dates) can be added later.") + "</p>";
    if (g === 3) b.innerHTML = step + '<h2 id="sib-g-title" class="sib-h2">' + pick("Jaki masz cel?", "What is your goal?") + "</h2>" + choice("goal", [["learn", pick("Chcę zrozumieć rynek", "Understand the market")], ["first", pick("Planuję pierwszy zakup", "Plan my first purchase")], ["long", pick("Inwestuję długoterminowo", "Invest long term")], ["organize", pick("Chcę uporządkować portfel", "Organise my portfolio")]]);
    if (g === 4) b.innerHTML = step + '<h2 id="sib-g-title" class="sib-h2">' + pick("Kogo chcesz obserwować?", "Whom do you want to follow?") + '</h2><p class="sib-small">' + pick("Nie musisz nikogo wybierać. Eksperci często się nie zgadzają – kilka różnych podejść daje pełniejszy obraz.", "You do not have to pick anyone. Experts often disagree – several approaches give a fuller picture.") + '</p><div class="sib-gex">' +
      experts().map(function (e) { var on = G.follow.indexOf(e.key) >= 0; return '<label class="' + (on ? "on" : "") + '"><input type="checkbox" data-ge="' + esc(e.key) + '"' + (on ? " checked" : "") + "> <b>" + esc(e.name) + '</b> <span class="sib-tag">' + esc(String(e.lang).toUpperCase()) + "</span>" + (e.recommended ? ' <span class="sib-tag sib-tag-or">' + pick("polecany", "suggested") + "</span>" : "") + "</label>"; }).join("") + "</div>";
    if (g === 5) b.innerHTML = step + '<h2 id="sib-g-title" class="sib-h2">' + pick("Gotowe!", "All set!") + '</h2><ol class="sib-why"><li>' + pick("<b>Rynek</b>: cena, dwa wyniki 0–100 i warunki dołka/szczytu.", "<b>Market</b>: price, two 0–100 scores and bottom/top conditions.") + "</li><li>" + pick("<b>Mój portfel</b>: transakcje i wynik, tylko w przeglądarce.", "<b>My portfolio</b>: transactions and results, browser only.") + "</li><li>" + pick("<b>Moi eksperci</b>: filmy i stanowiska osób, które wybrałeś.", "<b>My experts</b>: videos and stances of people you chose.") + "</li><li>" + pick("<b>Akademia</b>: kliknij każde podkreślone pojęcie, by zobaczyć wyjaśnienie.", "<b>Academy</b>: tap any underlined term for an explanation.") + "</li></ol><p class=\"sib-small\">" + pick("Samouczek uruchomisz ponownie w stopce strony.", "Restart the tour from the page footer.") + "</p>";
  }
  function guideEvents() {
    $("#sib-g-body").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-g]"); if (!b) return;
      G[b.dataset.g] = b.dataset.v;
      if (b.dataset.g === "lang") { U.lang = b.dataset.v; applyLang(); }
      if (b.dataset.g === "cur") { U.cur = b.dataset.v; saveU(); }
      drawGuide();
    });
    $("#sib-g-body").addEventListener("change", function (e) {
      if (e.target.dataset.ge) { var k = e.target.dataset.ge; G.follow = e.target.checked ? G.follow.concat([k]) : G.follow.filter(function (x) { return x !== k; }); drawGuide(); }
      if (e.target.hasAttribute("data-gb")) G.budget = num(e.target.value);
    });
    $("#sib-g-next").addEventListener("click", function () { if (g < GN - 1) { g++; drawGuide(); } else closeGuide(true); });
    $("#sib-g-back").addEventListener("click", function () { if (g) { g--; drawGuide(); } });
    $("#sib-g-skip").addEventListener("click", function () { closeGuide(false); });
  }
  function showHints() {
    var H = {
      rynek: U.exp === "new" ? pick("Zacznij od ceny i „Od szczytu”. Każde podkreślone pojęcie można kliknąć.", "Start with the price and “From the top”. Every underlined term is clickable.") : pick("Rozwiń „Pokaż szczegóły”, aby zobaczyć składniki wyników, progi i daty odczytów.", "Open “Show details” to see score components, thresholds and reading dates."),
      portfel: U.bought === "yes" ? pick("Dodaj swoje transakcje: moneta, ilość, cena, data. Sprzedaże zmniejszają saldo metodą średniego kosztu.", "Add your transactions: coin, amount, price, date. Sales reduce holdings using average cost.") : pick("Portfel jest pusty – to w porządku. Możesz ustawić budżet i sprawdzić plan w Symulatorze.", "The portfolio is empty – that is fine. Set a budget and try the Simulator."),
      eksperci: follow().length ? pick("Obserwowani są na górze. Strzałkami zmienisz kolejność.", "Followed experts are on top. Use the arrows to reorder.") : pick("Wybierz kilka osób o różnym podejściu, np. on-chain, makro i analiza techniczna.", "Pick a few people with different approaches, e.g. on-chain, macro and technical analysis.")
    };
    $$("[data-hint]").forEach(function (el) { var k = el.dataset.hint; if (!U.onboarded || U.hints[k]) { el.hidden = true; return; } el.hidden = false; el.innerHTML = "<span>💡 " + esc(H[k]) + '</span><button type="button" class="sib-link" data-hint-x="' + k + '">' + pick("Rozumiem", "Got it") + "</button>"; });
  }

  /* ================= język / waluta ================= */
  function applyLang() {
    root.setAttribute("data-lang", L()); root.setAttribute("lang", L());
    $$("[data-i18n]").forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-ph]").forEach(function (el) { el.placeholder = t(el.dataset.i18nPh); });
    var tx = S.st && S.st.texts;
    if (tx) $$("[data-t]").forEach(function (el) { var v = tx[el.dataset.t]; if (v) el.textContent = v[L()] || v.pl; });
    $$("[data-lang-field]").forEach(function (el) { el.value = L(); });
    $("[data-set-lang]").textContent = t("lang_btn");
    saveU();
  }

  /* ================= render ================= */
  function renderAll() {
    applyLang();
    $("[data-set-cur]").value = U.cur;
    if (!S.st) return;
    var m = metrics();
    renderTop(); renderHero(m); renderPrice(m); renderScores(m); renderSignals(m); renderMarketDetails(m);
    renderPortfolio(); renderCycles(); renderExperts(); renderMacro(m); renderAcademy(); renderSim(); showHints();
    var st = mkt().status || {};
    $("#sib-data-info").textContent = pick("Cena: ", "Price: ") + (mkt().price ? ago(mkt().price.at) : "—") + " · " + pick("filmy: ", "videos: ") + (S.st.feeds.updated ? ago(S.st.feeds.updated) : "—") + " · " + pick("wskaźniki ręczne: stan z dat przy odczytach", "manual indicators: as of the dates shown") + (S.offline ? " · " + pick("TRYB OFFLINE – dane mogą być nieaktualne", "OFFLINE – data may be stale") : "");
  }
  function events() {
    root.addEventListener("click", function (e) {
      var tb = e.target.closest("[data-term]"); if (tb) { e.preventDefault(); openTerm(tb.dataset.term); return; }
      if (e.target.closest("[data-guide]")) { e.preventDefault(); openGuide(); return; }
      if (e.target.closest("[data-close]") || e.target.classList.contains("sib-modal")) { var md = e.target.closest(".sib-modal"); if (md && md.id === "sib-term") closeModal("#sib-term"); return; }
      var hx = e.target.closest("[data-hint-x]"); if (hx) { U.hints[hx.dataset.hintX] = 1; saveU(); showHints(); return; }
      var cb = e.target.closest("[data-chart] button"); if (cb) { chartDays = +cb.dataset.days; renderPrice(metrics()); return; }
      if (e.target.closest("[data-set-lang]")) { U.lang = L() === "pl" ? "en" : "pl"; renderAll(); return; }
    });
    root.addEventListener("input", function (e) { if (e.target.id === "sib-acq") { acQ = e.target.value; var pos = e.target.selectionStart; renderAcademy(); var i = $("#sib-acq"); i.focus(); i.setSelectionRange(pos, pos); } });
    $("[data-set-cur]").addEventListener("change", function (e) { U.cur = e.target.value; saveU(); renderAll(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { if (!$("#sib-term").hidden) closeModal("#sib-term"); else if (!$("#sib-guide").hidden) closeGuide(false); } });
    pfEvents(); expEvents(); simEvents(); wlEvents(); guideEvents(); setupNav();
  }

  /* ================= start ================= */
  var CACHE = "sib:wp:cache";
  async function load() {
    try {
      var r = await Promise.all([getJSON(STATIC ? CFG.state + "?t=" + Math.floor(Date.now() / 3e5) : api("state")), S.stat ? Promise.resolve(S.stat) : getJSON(CFG.static)]);
      S.st = r[0]; S.stat = r[1]; S.offline = false;
      try { localStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), st: S.st, stat: S.stat })); } catch (e) {}
    } catch (e) {
      try { var c = JSON.parse(localStorage.getItem(CACHE)); if (c) { S.st = c.st; S.stat = c.stat; S.offline = true; } } catch (er) {}
    }
    if (!S.st) { $("#sib-hero-kpi").innerHTML = '<p class="sib-warn">' + pick("Nie udało się wczytać danych. Odśwież stronę.", "Could not load data. Refresh the page.") + "</p>"; return; }
    var first = !S.rendered; S.rendered = true;
    renderAll();
    /* kotwica z adresu (np. #rynek): przewiń ponownie po wstawieniu treści, bo wcześniej sekcje były puste */
    if (first && location.hash.length > 1) { var tgt = document.getElementById(location.hash.slice(1)); if (tgt) setTimeout(function () { tgt.scrollIntoView(); }, 50); }
  }
  events();
  applyLang();
  load().then(function () {
    if (!U.onboarded) openGuide();
    loadCustom().then(function () { if (U.custom.length && S.st) renderExperts(); });
  });
  setInterval(function () { if (document.visibilityState === "visible") load(); }, 5 * 60 * 1000);

  /* PWA */
  var deferred;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferred = e; $("#sib-install-btn").hidden = false; });
  $("#sib-install-btn").addEventListener("click", function () { if (!deferred) return; deferred.prompt(); deferred = null; $("#sib-install-btn").hidden = true; });
  if (CFG.pwa && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register(CFG.sw, { scope: "/" }).catch(function () {});
})();
