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
      tagline: "Mniej szumu. Mądrzejsze decyzje.", skip: "Przejdź do treści", nav_start: "Start", nav_market: "Rynek", nav_pf: "Mój portfel", nav_cycles: "Cykle i historia", nav_experts: "Moi eksperci", nav_macro: "Makro", nav_academy: "Akademia", nav_sim: "Symulator", nav_app: "Aplikacja Premium",
      loading: "Ładowanie danych…", guide_open: "Krótki samouczek (1 min)", guide_again: "Samouczek od nowa", disc: "Materiał edukacyjny. Nie jest poradą inwestycyjną ani rekomendacją. Kryptoaktywa wiążą się z wysokim ryzykiem utraty środków.",
      market_h: "Rynek", market_em: "prostymi słowami", details: "Pokaż szczegóły", pf_h: "Mój", pf_em: "portfel", pf_lead: "Dane zapisują się tylko w tej przeglądarce. Nie wysyłamy ich na serwer i nie mamy kont.",
      cyc_h: "Cykle", cyc_em: "i historia", cyc_lead: "Jak wyglądały poprzednie hossy i bessy. Kilka cykli to mała próba, więc historia nie musi się powtórzyć.",
      ex_h: "Moi", ex_em: "eksperci", ex_lead: "Sam wybierasz, kogo obserwujesz. Pokazujemy najnowsze filmy i opisane ręcznie stanowiska z datą i linkiem. Opinie nie wpływają na wyniki matematyczne.",
      mac_h: "Makro", mac_em: "i cykl 18-letni", mac_lead: "Stopy procentowe i inflacja. Cykl 18-letni to hipoteza, nie kalendarz kryzysu.",
      ac_h: "Akademia", ac_em: "bez żargonu", sim_h: "Symulator", sim_em: "„co jeśli”", sim_lead: "Policz zakupy w częściach, prowizje, kurs walut, hipotetyczny podatek i roczny zwrot (CAGR). Pokazujemy też scenariusze straty.",
      wl_email: "Adres e-mail", wl_ph: "twoj@email.pl", wl_btn: "Zapisz mnie", privacy: "Polityka prywatności", wl_info: "Jeden wymagany adres e-mail. Bez karty, konta i danych inwestycyjnych. Napiszemy wyłącznie o starcie aplikacji.",
      inst_h: "Dodaj stronę do ekranu telefonu", inst_txt: "Android (Chrome): menu ⋮ → Zainstaluj aplikację. iPhone (Safari): Udostępnij → Do ekranu początkowego.", inst_btn: "Zainstaluj teraz",
      foot_src: "Dane: alternative.me (cena, Fear & Greed), Bitstamp (historia cen dziennych), mempool.space (wysokość bloku), NBP (kursy walut), YouTube RSS (filmy), BLS (inflacja CPI), New York Fed (stopa EFFR; content from the New York Fed subject to the Terms of Use at newyorkfed.org). Puell Multiple i średnie kroczące liczymy sami z historii cen. Średni koszt Strategy wpisujemy ręcznie z datą i źródłem (strategy.com).",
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
      tagline: "Less noise. Smarter decisions.", skip: "Skip to content", nav_start: "Start", nav_market: "Market", nav_pf: "My portfolio", nav_cycles: "Cycles & history", nav_experts: "My experts", nav_macro: "Macro", nav_academy: "Academy", nav_sim: "Simulator", nav_app: "Premium app",
      loading: "Loading data…", guide_open: "Quick tour (1 min)", guide_again: "Restart the tour", disc: "Educational material. Not investment advice or a recommendation. Crypto-assets carry a high risk of losing money.",
      market_h: "Market", market_em: "in plain words", details: "Show details", pf_h: "My", pf_em: "portfolio", pf_lead: "Data is stored only in this browser. We do not send it to a server and there are no accounts.",
      cyc_h: "Cycles", cyc_em: "and history", cyc_lead: "How past bull and bear markets looked. A few cycles are a small sample, so history may not repeat.",
      ex_h: "My", ex_em: "experts", ex_lead: "You choose whom to follow. We show the latest videos and hand-written stances with a date and link. Opinions do not affect the mathematical scores.",
      mac_h: "Macro", mac_em: "and the 18-year cycle", mac_lead: "Interest rates and inflation. The 18-year cycle is a hypothesis, not a crisis calendar.",
      ac_h: "Academy", ac_em: "without jargon", sim_h: "Simulator", sim_em: "“what if”", sim_lead: "Model buying in parts, fees, FX, hypothetical tax and annual return (CAGR). Loss scenarios included.",
      wl_email: "E-mail address", wl_ph: "you@email.com", wl_btn: "Join the waitlist", privacy: "Privacy policy", wl_info: "One required e-mail address. No card, account or investment data. We will only write about the app launch.",
      inst_h: "Add this site to your phone", inst_txt: "Android (Chrome): menu ⋮ → Install app. iPhone (Safari): Share → Add to Home Screen.", inst_btn: "Install now",
      foot_src: "Data: alternative.me (price, Fear & Greed), Bitstamp (daily price history), mempool.space (block height), NBP (FX rates), YouTube RSS (videos), BLS (CPI inflation), New York Fed (EFFR rate; content from the New York Fed subject to the Terms of Use at newyorkfed.org). We compute Puell Multiple and moving averages ourselves from price history. Strategy average cost is entered manually with a date and source (strategy.com).",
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
  Object.assign(TR.pl, {
    nav_start: "Start", nav_market: "Rynek", nav_cycles: "Cykle", nav_signals: "Dołek czy szczyt", nav_macro: "Gospodarka", nav_experts: "Eksperci", nav_news: "Aktualności", menu: "Menu", app_more: "Zobacz, co będzie w aplikacji →", nav_academy: "Edukacja", nav_pf: "Portfel", nav_app: "Aplikacja Premium",
    s1_label: "Gdzie jesteśmy w cyklu?", s2_label: "Rynek", s3_label: "Historia", s4_label: "Sygnalizatory", s5_label: "Makro", s6_label: "Twoje źródła", sn_label: "Aktualności i bezpieczeństwo", news_h: "Bądź na bieżąco", news_lead: "Najważniejsze informacje o Bitcoinie, gospodarce i bezpieczeństwie Twoich kryptowalut", s7_label: "Edukacja", s8_label: "Tylko w Twojej przeglądarce", s9_label: "Aplikacja mobilna",
    guide_open: "Pierwszy raz? Poznaj Bitcoin", hero_app: "Aplikacja mobilna – zapisz się na listę →",
    market_h: "Aktualna sytuacja Bitcoina", market_lead: "Pięć najważniejszych odczytów prostymi słowami. Każde podkreślone pojęcie można kliknąć.",
    cyc_h: "Cykle Bitcoina – porównanie historyczne", cyc_lead: "Prawdziwe ceny dzienne poprzednich cykli nałożone na obecny. Kilka cykli to mała próba – historia nie musi się powtórzyć.",
    sig_h: "Dołek czy szczyt?", sig_lead: "Które warunki z dawnych dołków i szczytów są dziś spełnione, a których nie da się sprawdzić bez danych.",
    mac_h: "Gospodarka i cykl 18-letni", mac_lead: "Stopy procentowe i inflacja. Cykl 18-letni to hipoteza, nie kalendarz kryzysu.",
    ex_h: "Moi eksperci", ex_lead: "Sam wybierasz, kogo obserwujesz. Najnowsze filmy obserwowanych są na górze. Lista to propozycje, nie ranking jakości.",
    ac_h: "Zrozum Bitcoin", ac_lead: "Najważniejsze pojęcia bez żargonu: definicja, jak czytać odczyt, przykład i ograniczenia.",
    pf_h: "Mój portfel", wl_info: "Jeden wymagany adres e-mail. Bez karty, konta i płatności. Napiszemy wyłącznie o starcie aplikacji.",
    foot_src: "Dane: alternative.me (cena, Fear & Greed), Bitstamp (historia cen dziennych), mempool.space (wysokość bloku), NBP (kursy walut), YouTube RSS (filmy), BLS (inflacja CPI), New York Fed (stopa EFFR; content from the New York Fed subject to the Terms of Use at newyorkfed.org). Puell Multiple i średnie kroczące liczymy sami z historii cen. Średni koszt Strategy wpisujemy ręcznie z datą i źródłem (strategy.com)."
  });
  Object.assign(TR.en, {
    nav_start: "Start", nav_market: "Market", nav_cycles: "Cycles", nav_signals: "Bottom or top", nav_macro: "Economy", nav_experts: "Experts", nav_news: "News", menu: "Menu", app_more: "See what the app will offer →", nav_academy: "Learn", nav_pf: "Portfolio", nav_app: "Premium app",
    s1_label: "Where are we in the cycle?", s2_label: "Market", s3_label: "History", s4_label: "Signals", s5_label: "Macro", s6_label: "Your sources", sn_label: "News & security", news_h: "Stay up to date", news_lead: "The most important news on Bitcoin, the economy and the security of your crypto", s7_label: "Learn", s8_label: "Only in your browser", s9_label: "Mobile app",
    guide_open: "First time? Meet Bitcoin", hero_app: "Mobile app – join the waitlist →",
    market_h: "Bitcoin right now", market_lead: "The five most important readings in plain words. Every underlined term is clickable.",
    cyc_h: "Bitcoin cycles – historical comparison", cyc_lead: "Real daily prices of past cycles overlaid on the current one. A few cycles are a small sample – history need not repeat.",
    sig_h: "Bottom or top?", sig_lead: "Which conditions from past bottoms and tops are met today, and which cannot be checked without data.",
    mac_h: "Economy and the 18-year cycle", mac_lead: "Interest rates and inflation. The 18-year cycle is a hypothesis, not a crisis calendar.",
    ex_h: "My experts", ex_lead: "You choose whom to follow. The newest videos from people you follow come first. The list is a suggestion, not a quality ranking.",
    ac_h: "Understand Bitcoin", ac_lead: "Key terms without jargon: definition, how to read it, an example and the limits.",
    pf_h: "My portfolio", wl_info: "One required e-mail address. No card, account or payment. We will only write about the app launch.",
    foot_src: "Data: alternative.me (price, Fear & Greed), Bitstamp (daily price history), mempool.space (block height), NBP (FX rates), YouTube RSS (videos), BLS (CPI inflation), New York Fed (EFFR rate; content from the New York Fed subject to the Terms of Use at newyorkfed.org). We compute Puell Multiple and moving averages ourselves from price history. Strategy average cost is entered manually with a date and source (strategy.com)."
  });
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
  function manual(id, list) { var m = (list || (S.st && S.st.metrics) || []).filter(function (x) { return x.id === id; })[0]; return m && m.value != null && m.value !== "" ? { value: +m.value, date: m.date, source: m.source, label: m.label } : null; }

  /* ================= silnik wyników (bez AI) ================= */
  var ENGINE = CFG.engine || "0.2.0-experimental", MIN_COMPLETENESS = 0.6;
  /* Metodologia 1.1 (16.12.2026): usunięte wejścia bez licencji na publikację komercyjną:
       mvrv, mvrvz, nupl, realizedPrice – Coin Metrics Community (CC BY-NC 4.0), decyzja właściciela 16.12.2026,
       etfFlow13d – Farside Investors („all rights reserved”), hySpread – ICE BofA przez FRED („reproduction prohibited”),
       oiChange i funding – wartości przepisywane z CoinGlass (konkurencja).
     Puell Multiple liczymy sami: cena Bitstamp × nagroda za blok × 144 bloki / średnia z 365 dni (szacunek).
     Wagi pozostałych wskaźników się nie zmieniają; wynik dzieli się przez sumę wag dostępnych wejść. Szczegóły: docs/METHODOLOGY.md */
  var METHODOLOGY = "1.1";
  var LIC_RED = ["mvrv", "mvrvz", "nupl", "realizedPrice", "etfFlow13d", "hySpread", "oiChange", "funding"];
  var licOk = function (id) { return LIC_RED.indexOf(id) < 0; };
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
  OPP = OPP.filter(function (d) { return licOk(d.id); }); RISK = RISK.filter(function (d) { return licOk(d.id); });
  var CNAME = {
    mvrv: ["MVRV", "MVRV"], puell: ["Puell Multiple", "Puell Multiple"], drawdown: ["Spadek od ATH", "Drawdown from ATH"], daysSinceAth: ["Dni od ATH", "Days since ATH"], fearGreed: ["Fear & Greed", "Fear & Greed"], vs200w: ["Cena vs średnia 200W", "Price vs 200W average"],
    fedTrend: ["Kierunek stóp Fed", "Fed rate direction"], cpi: ["Inflacja CPI (USA)", "CPI inflation (US)"], hySpread: ["Spread obligacji HY", "High-yield spread"], etfFlow13d: ["Przepływy ETF (13 sesji)", "ETF flows (13 sessions)"], oiChange: ["Zmiana Open Interest", "Open interest change"], funding: ["Funding rate", "Funding rate"], vs200d: ["Cena vs średnia 200D", "Price vs 200D average"], strategyUnderwater: ["Strategy: cena vs średni koszt", "Strategy: price vs average cost"]
  };
  var CTERM = { mvrv: "mvrv", puell: "puell", drawdown: "drawdown", daysSinceAth: "ath", fearGreed: "fearGreed", vs200w: "ma200", fedTrend: "liquidity", cpi: "liquidity", hySpread: "cycle18", etfFlow13d: "etf", oiChange: "openInterest", funding: "funding", vs200d: "ma200", strategyUnderwater: "etf" };
  /* zegar silnika: domyślnie teraz; przy liczeniu historii ustawiany na datę migawki (brak look-ahead) */
  var ASOF = null, NOW = function () { return ASOF || Date.now(); };
  function evalAt(src, asOf) { ASOF = asOf || null; try { var m = metrics(src); return { m: m, o: score("opp", m), r: score("risk", m), phase: phase2(m) }; } finally { ASOF = null; } }
  var clamp = function (x) { return Math.min(100, Math.max(0, x)); };
  var normalize = function (x, a0, a100) { return a0 === a100 ? 0 : clamp((x - a0) / (a100 - a0) * 100); };
  /* metrics(src): src = migawka { market, metrics } z data/daily.json (historia) – ta sama metodologia co na żywo */
  function metrics(src) {
    var MK = src ? (src.market || {}) : ((S.st && S.st.market) || {}), ML = src ? (src.metrics || []) : null;
    var mkt = function () { return MK; }, priceUsd = function () { return MK.price && MK.price.usd ? MK.price.usd : null; }, athObj = function () { return MK.ath || (!src && S.stat && S.stat.ath) || null; };
    var m = {}, p = priceUsd(), pm = mkt().price, ath = athObj(), today = new Date(NOW()).toISOString().slice(0, 10);
    ["puell", "ma200w", "ma200d", "fedTrend", "cpi", "strategyAvgCost"].forEach(function (k) { var x = manual(k, ML); if (x) m[k] = x; });
    if (mkt().ma200d_own) m.ma200d = { value: mkt().ma200d_own.value, date: mkt().ma200d_own.date, source: pick("obliczenie z historii cen", "computed from price history") };
    ["ma200d", "ma200w"].forEach(function (k) { var a = mkt()[k]; if (a && a.value > 0 && (!m[k] || a.date >= m[k].date)) m[k] = { value: a.value, date: a.date, source: pick("obliczenie z cen dziennych (Bitstamp)", "computed from daily prices (Bitstamp)") }; });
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
    var defs = kind === "opp" ? OPP : RISK, tot = 0, ok = 0, acc = 0, now = NOW();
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

  /* ---------- listy warunków dołka i szczytu (jawne progi) ---------- */
  var HALVINGS = ["2012-11-28", "2016-07-09", "2020-05-11", "2024-04-20"];
  function cond(m, key, test, maxAge) {
    var x = m[key]; if (!x || !isFinite(x.value)) return { st: "unknown" };
    if ((NOW() - Date.parse(x.date)) / DAY > (maxAge || 30)) return { st: "unknown", stale: true, v: x.value, date: x.date };
    return { st: test(x.value), v: x.value, date: x.date, src: x.source };
  }
  var lvl = function (v, met, near, dir) { return dir < 0 ? (v <= met ? "met" : v <= near ? "near" : "notmet") : (v >= met ? "met" : v >= near ? "near" : "notmet"); };
  function bottomConds(m) {
    return [].concat([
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
    ]).filter(function (c) { return licOk(c.term); });
  }
  function topConds(m) {
    var hd = HALVINGS[HALVINGS.length - 1], since = Math.floor((NOW() - Date.parse(hd)) / DAY);
    return [].concat([
      { term: "ath", n: ["Cena przy szczycie (≤ 5% od ATH)", "Price near the top (≤ 5% from ATH)"], hist: ["warunek konieczny szczytu", "a prerequisite for a top"], r: cond(m, "drawdownPct", function (v) { return lvl(v, 5, 15, -1); }, 3), f: function (v) { return "−" + nf(v, 0) + "%"; } },
      { term: "fearGreed", n: ["Skrajna chciwość (F&G ≥ 85)", "Extreme greed (F&G ≥ 85)"], hist: ["typowe przy szczytach 2017 i 2021", "typical at the 2017 and 2021 tops"], r: cond(m, "fearGreed", function (v) { return lvl(v, 85, 75, 1); }, 3), f: function (v) { return nf(v); } },
      { term: "mvrv", n: ["MVRV ≥ 3,0", "MVRV ≥ 3.0"], hist: ["szczyty: 2013 ~5,8 · 2017 ~4,7 · 2021 ~3,9 (malejące)", "tops: 2013 ~5.8 · 2017 ~4.7 · 2021 ~3.9 (falling)"], r: cond(m, "mvrv", function (v) { return lvl(v, 3, 2.5, 1); }), f: function (v) { return nf(v, 2); } },
      { term: "mvrvz", n: ["MVRV Z-Score ≥ 6", "MVRV Z-Score ≥ 6"], hist: ["progi szczytów maleją z cyklu na cykl", "top thresholds fall each cycle"], r: cond(m, "mvrvz", function (v) { return lvl(v, 6, 4, 1); }), f: function (v) { return nf(v, 2); } },
      { term: "nupl", n: ["NUPL ≥ 0,7 (euforia)", "NUPL ≥ 0.7 (euphoria)"], hist: ["2017 i 2013 > 0,75; 2021 ~0,74", "2017 and 2013 > 0.75; 2021 ~0.74"], r: cond(m, "nupl", function (v) { return lvl(v, 0.7, 0.6, 1); }), f: function (v) { return nf(v, 2); } },
      { term: "puell", n: ["Puell Multiple ≥ 3,5", "Puell Multiple ≥ 3.5"], hist: ["wysokie przychody górników na szczytach", "high miner revenue at tops"], r: cond(m, "puell", function (v) { return lvl(v, 3.5, 2.5, 1); }), f: function (v) { return nf(v, 2); } },
      { term: "ma200", n: ["Cena ≥ 3,5 × średnia 200W", "Price ≥ 3.5 × the 200W average"], hist: ["dystans malał z cyklu na cykl", "the gap shrank each cycle"], r: cond(m, "priceVs200wPct", function (v) { return lvl(v, 250, 150, 1); }), f: function (v) { return pct(v, 0); } },
      { term: "funding", n: ["Wysoki funding (≥ 0,05%)", "High funding (≥ 0.05%)"], hist: ["przegrzane pozycje z dźwignią", "overheated leveraged longs"], r: cond(m, "funding", function (v) { return lvl(v, 0.05, 0.03, 1); }, 7), f: function (v) { return nf(v, 4) + "%"; } },
      { term: "halving", n: ["Okno 365–550 dni po halvingu", "Window 365–550 days after halving"], hist: ["szczyty: 367, 526, 546, 534 dni po halvingu", "tops: 367, 526, 546, 534 days after halving"], r: { st: since >= 365 && since <= 550 ? "met" : since >= 300 && since < 365 ? "near" : "notmet", v: since, date: m._today, src: "" }, f: function (v) { return nf(v) + pick(" dni", " days"); } }
    ]).filter(function (c) { return licOk(c.term); });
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
    var p = priceUsd(), el = $("#sib-top-price"); el.textContent = p ? money(p) : "—";
    if (p && S.lastP && p !== S.lastP) { flash(el); setTimeout(function () { flash($("[data-price]")); }, 0); } if (p) S.lastP = p;
  }
  /* faza rynku: 5 kategorii z jawnych reguł (szacunek, nie pewność) */
  var PH = {
    bear: [["Bessa", "Bear market"], ["Cena ≥ 40% pod szczytem, bessa trwa krócej niż rok.", "Price ≥ 40% below the top, bear market shorter than a year."]],
    accum: [["Akumulacja", "Accumulation"], ["Późna bessa: ≥ 40% pod szczytem od ponad roku i skrajny strach (F&G ≤ 25) lub niskie przychody górników (Puell ≤ 0,6).", "Late bear: ≥ 40% below the top for over a year with extreme fear (F&G ≤ 25) or low miner revenue (Puell ≤ 0.6)."]],
    bull: [["Hossa", "Bull market"], ["Cena blisko szczytu (mniej niż 20% niżej).", "Price close to the top (less than 20% below)."]],
    dist: [["Dystrybucja", "Distribution"], ["Cena przy szczycie i ≥ 3 warunki przegrzania spełnione.", "Price at the top with ≥ 3 overheating conditions met."]],
    mixed: [["Niejednoznaczna", "Unclear"], ["Korekta 20–40% albo za mało danych na wniosek.", "A 20–40% correction or not enough data."]]
  };
  function phase2(m) {
    var dd = m.drawdownPct && m.drawdownPct.value, days = m.daysSinceAth && m.daysSinceAth.value, fg = m.fearGreed && m.fearGreed.value, pu = m.puell && m.puell.value;
    if (dd == null) return "mixed";
    if (dd < 20) { var met = topConds(m).filter(function (c) { return c.r.st === "met"; }).length; return dd <= 10 && met >= 3 ? "dist" : "bull"; }
    if (dd < 40) return "mixed";
    if (days >= 365 && ((fg != null && fg <= 25) || (pu != null && pu <= 0.6))) return "accum";
    return "bear";
  }
  function phase(m) { var k = phase2(m); return [PH[k][0][0].toLowerCase(), PH[k][0][1].toLowerCase()]; }
  /* halving: z aktualnej wysokości bloku i średniego tempa bloków od ostatniego halvingu */
  var LAST_H = { t: Date.parse("2024-04-20T00:09:27Z"), block: 840000 }, NEXT_H = 1050000;
  function halvingInfo() {
    var ch = mkt().chain, now = Date.now(), rough = true, h;
    if (ch && ch.height > LAST_H.block && (now - Date.parse(ch.at)) < 3 * DAY) { h = ch.height + (now - Date.parse(ch.at)) / 1000 / (ch.avg_block_sec || 600); rough = false; }
    else h = LAST_H.block + (now - LAST_H.t) / 600000;
    var avg = (now - LAST_H.t) / 1000 / Math.max(1, h - LAST_H.block); if (!(avg > 300 && avg < 1200)) avg = 600;
    var days = Math.max(0, (NEXT_H - h) * avg / 86400);
    return { since: Math.floor((now - LAST_H.t) / DAY), days: Math.round(days), date: new Date(now + days * DAY), height: Math.floor(h), avg: avg, rough: rough, at: ch && ch.at };
  }
  var mon = function (d) { return d.toLocaleDateString(loc(), { month: "long", year: "numeric" }); };
  function histLow() {
    var h = CYC.hist, ath = athObj(); if (!h || !ath) return S.stat && S.stat.low;
    var d0 = Date.parse(h.d0), a = Math.max(0, Math.round((Date.parse(ath.date) - d0) / DAY)), lo = null;
    for (var i = a; i < h.c.length; i++) if (h.c[i] != null && (!lo || h.c[i] < lo.value)) lo = { value: h.c[i], date: new Date(d0 + i * DAY).toISOString().slice(0, 10) };
    var sl = S.stat && S.stat.low; return sl && lo && sl.value < lo.value ? sl : (lo || sl);
  }
  function renderHero(m) {
    var p = priceUsd(), el = $("#sib-hero-kpi");
    if (!p) { el.innerHTML = '<p class="sib-muted">' + pick("Dane rynkowe pojawią się po pierwszym pobraniu przez serwer.", "Market data will appear after the server's first fetch.") + "</p>"; $("#sib-verdict").innerHTML = ""; return; }
    var k = phase2(m), ph = PH[k], hv = halvingInfo(), ath = athObj(), dd = m.drawdownPct, ch = mkt().price.chg24, days = m.daysSinceAth ? m.daysSinceAth.value : null, ix = L() === "en" ? 1 : 0;
    var dayCard;
    if (k === "bull") { var lo = histLow(), dl = lo ? Math.floor((Date.now() - Date.parse(lo.date)) / DAY) : null; dayCard = '<div class="sib-k">' + pick("Dni od odnotowanego minimum", "Days since the recorded low") + '</div><div class="sib-hv">' + (dl != null ? nf(dl) : "—") + '</div><div class="sib-small">' + (lo ? pick("minimum ", "low ") + money(lo.value) + " · " + dfmt(lo.date) + pick(" – to nie jest potwierdzony początek hossy", " – not a confirmed start of a bull run") : "") + "</div>"; }
    else dayCard = '<div class="sib-k">' + pick("Dni od ATH", "Days since ATH") + '</div><div class="sib-hv">' + (days != null ? nf(days) : "—") + '</div><div class="sib-small">' + (ath ? pick("szczyt ", "top ") + dfmt(ath.date) : "") + "</div>";
    var sc = S.scores || { o: {}, r: {} }, O = sc.o.score, R = sc.r.score, v = verdict(sc.o, sc.r, m);
    var bar = function (x, kind) { return '<div class="sib-hbar ' + kind + '" role="img" aria-label="' + (x == null ? pick("brak danych", "no data") : x + "/100") + '"><span style="width:' + (x == null ? 0 : Math.max(2, x)) + '%"></span></div>'; };
    var na = '<span class="sib-na">' + pick("brak odczytu", "no reading") + "</span>";
    el.innerHTML =
      '<div class="sib-stat sib-stat-price"><div class="sib-k">' + t("price") + '</div><div class="sib-hv" data-price>' + money(p) + '</div><div class="sib-small">' + (ch != null ? '<span class="sib-chg ' + (ch >= 0 ? "up" : "dn") + '">' + (ch >= 0 ? "▲ " : "▼ ") + pct(ch, 1) + "</span> " + t("h24") : "") + (priceStale() ? ' <span class="sib-stale">' + t("stale") + "</span>" : "") + " · " + ago(mkt().price.at) + "</div></div>" +
      '<div class="sib-stat sib-stat-phase sib-ph-' + k + '"><div class="sib-k">' + term("cycle4", pick("Faza rynku (szac.)", "Market phase (est.)")) + '</div><div class="sib-hv">' + esc(ph[0][ix]) + '</div><div class="sib-small"><a href="#zegar">' + pick("Zegar cyklu →", "Cycle clock →") + "</a></div></div>" +
      '<div class="sib-stat"><div class="sib-k">' + term("drawdown", pick("Spadek od ATH", "From ATH")) + '</div><div class="sib-hv">' + (dd ? "−" + nf(dd.value, 0) + "%" : na) + '</div><div class="sib-small">' + (ath ? "ATH " + money(ath.value) : "") + "</div></div>" +
      '<div class="sib-stat">' + dayCard + "</div>" +
      '<div class="sib-stat"><div class="sib-k">' + term("halving", pick("Do halvingu", "To halving")) + '</div><div class="sib-hv">~' + nf(hv.days) + pick(" dni", " days") + '</div><div class="sib-small">' + pick("szac. ", "est. ") + esc(mon(hv.date)) + "</div></div>" +
      '<div class="sib-stat sib-stat-score"><div class="sib-k">' + term("opportunityScore", pick("Atrakcyjność wyceny", "Valuation appeal")) + '</div><div class="sib-hv">' + (O == null ? na : O + "<small>/100</small>") + "</div>" + bar(O, "opp") + '<div class="sib-small">' + lvlWord(O) + "</div></div>" +
      '<div class="sib-stat sib-stat-score"><div class="sib-k">' + term("riskScore", pick("Ryzyko", "Risk")) + '</div><div class="sib-hv">' + (R == null ? na : R + "<small>/100</small>") + "</div>" + bar(R, "risk") + '<div class="sib-small">' + lvlWord(R, true) + "</div></div>" +
      '<div class="sib-hero-read"><p><b>' + pick("W skrócie: ", "In short: ") + "</b>" + esc(v.head) + '</p><p class="sib-small">' + pick("Wyniki 0–100 porównują dzisiejsze odczyty z historią. To nie jest prawdopodobieństwo wzrostu ani gwarancja dołka.", "0–100 scores compare today's readings with history. They are not a probability of a rise or a guarantee of a bottom.") + "</p></div>";
    renderVerdict(m);
  }
  /* ===== Zegar cyklu: kalendarz 4-letni (dni od halvingu / długość cyklu) + porównanie z fazą z danych ===== */
  var CLOCK = {
    seg: [["bull", 0, .30], ["dist", .30, .42], ["bear", .42, .62], ["accum", .62, 1]],
    peaks: [[371, 1319, "2013"], [526, 1402, "2017"], [548, 1440, "2021"], [534, null, "2025"]],
    lows: [[777, 1319, "2015"], [889, 1402, "2018"], [924, 1440, "2022"]]
  };
  function renderClock(m) {
    var el = $("#sib-clock"); if (!el) return;
    var hv = halvingInfo(), len = hv.since + hv.days, f = Math.min(.999, hv.since / len), k = phase2(m), ix = L() === "en" ? 1 : 0;
    var NM = { bull: ["Hossa", "Bull market"], dist: ["Dystrybucja", "Distribution"], bear: ["Bessa", "Bear market"], accum: ["Akumulacja", "Accumulation"], mixed: ["Sygnały mieszane", "Mixed signals"] };
    var C = 120, R = 82, pt = function (fr, r) { var a = fr * 2 * Math.PI - Math.PI / 2; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
    var arc = function (a, b, r) { var p0 = pt(a, r), p1 = pt(b, r); return "M" + p0[0].toFixed(2) + " " + p0[1].toFixed(2) + "A" + r + " " + r + " 0 " + (b - a > .5 ? 1 : 0) + " 1 " + p1[0].toFixed(2) + " " + p1[1].toFixed(2); };
    var cal = CLOCK.seg.filter(function (x) { return f >= x[1] && f < x[2]; })[0] || CLOCK.seg[3];
    var svg = '<svg viewBox="0 0 240 240" class="ux-clock" role="img" aria-label="' + esc(pick("Zegar cyklu: szacowana pozycja w fazie ", "Cycle clock: estimated position in phase ") + NM[cal[0]][ix]) + '">' +
      '<circle cx="120" cy="120" r="' + R + '" class="ck-track"/>' +
      CLOCK.seg.map(function (x) { return '<path d="' + arc(x[1] + .004, x[2] - .004, R) + '" class="ck-seg ck-' + x[0] + (x === cal ? " on" : "") + '"/>'; }).join("") +
      CLOCK.peaks.map(function (x) { var q = pt(x[0] / (x[1] || len), R + 13); return '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="2.6" class="ck-peak"><title>' + pick("szczyt ", "top ") + x[2] + "</title></circle>"; }).join("") +
      CLOCK.lows.map(function (x) { var q = pt(x[0] / x[1], R - 13); return '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="2.6" class="ck-low"><title>' + pick("dołek ", "bottom ") + x[2] + "</title></circle>"; }).join("") +
      '<path d="' + arc(Math.max(0, f - .04), Math.min(.999, f + .04), R) + '" class="ck-unc"/>' +
      (function () { var a = pt(f, R - 24), b = pt(f, R + 4); return '<line x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b[0].toFixed(1) + '" y2="' + b[1].toFixed(1) + '" class="ck-hand"/><circle cx="' + b[0].toFixed(1) + '" cy="' + b[1].toFixed(1) + '" r="7" class="ck-dot"/>'; })() +
      (function () { var q = pt(0, R + 22); return '<text x="' + q[0] + '" y="' + (q[1] + 4) + '" class="ck-lbl" text-anchor="middle">' + pick("halving", "halving") + "</text>"; })() +
      '<text x="120" y="112" class="ck-big" text-anchor="middle">' + esc(NM[cal[0]][ix]) + '</text><text x="120" y="134" class="ck-sub" text-anchor="middle">' + pick("dzień ", "day ") + nf(hv.since) + pick(" z ~", " of ~") + nf(len) + "</text></svg>";
    var legend = CLOCK.seg.map(function (x) { return '<li class="ck-' + x[0] + (x === cal ? " on" : "") + '"><i></i>' + esc(NM[x[0]][ix]) + "</li>"; }).join("");
    var agree = NM[k] && k === cal[0];
    el.innerHTML = '<div class="ux-clock-wrap">' + svg + '<div class="ux-clock-txt"><h3 class="sib-h3">' + pick("Zegar cyklu Bitcoina", "Bitcoin cycle clock") + "</h3>" +
      '<ul class="ux-clock-legend">' + legend + "</ul>" +
      '<dl class="ux-clock-dl"><dt>' + pick("Kalendarz cyklu", "Cycle calendar") + "</dt><dd>" + esc(NM[cal[0]][ix]) + pick(" – dzień ", " – day ") + nf(hv.since) + pick(" od halvingu (kwiecień 2024)", " since the halving (April 2024)") + "</dd><dt>" + pick("Faza z danych rynkowych", "Phase from market data") + "</dt><dd>" + esc((NM[k] || NM.mixed)[ix]) + "</dd></dl>" +
      '<p class="sib-plain">' + (agree ? pick("Oba podejścia wskazują to samo miejsce w cyklu. To zgodność z historią, nie zapowiedź ruchu ceny.", "Both approaches point to the same place in the cycle. This matches history; it does not forecast price.") : pick("Kalendarz i dane wskazują różne fazy. Taka rozbieżność oznacza, że obecny cykl może przebiegać inaczej niż poprzednie.", "The calendar and the data disagree. This may mean the current cycle is unfolding differently from past ones.")) + "</p>" +
      '<details class="sib-why-d"><summary>' + pick("Jak to liczymy i czego nie wiemy", "Method and uncertainty") + "</summary>" +
      '<p class="sib-small">' + pick("Wskazówka = dni od ostatniego halvingu podzielone przez szacowaną długość cyklu (do następnego halvingu, z aktualnej wysokości bloku). Granice faz to przybliżenie z poprzednich cykli: szczyty wypadały 371–548 dni po halvingu (kropki na zewnątrz), dołki 777–924 dni (kropki wewnątrz). Jasny łuk wokół wskazówki to margines ±4% cyklu (ok. ±2 mies.). Trzy–cztery cykle to bardzo mała próba, a ETF-y i instytucje mogą zmienić rytm rynku. Zegar pomaga zrozumieć cykliczność – nie przewiduje dat ani cen.", "Hand = days since the last halving divided by the estimated cycle length (to the next halving, from the current block height). Phase borders approximate past cycles: tops came 371–548 days after the halving (outer dots), bottoms 777–924 days (inner dots). The light arc around the hand is a ±4% margin (about ±2 months). Three or four cycles are a very small sample, and ETFs and institutions may change the rhythm. The clock helps understand cyclicality – it does not predict dates or prices.") + "</p></details></div></div>";
  }
  function semi(sc, kind) {
    if (sc == null) return '<svg viewBox="0 0 100 56" class="sib-semi off" aria-hidden="true"><path d="M8 50A42 42 0 0 1 92 50" class="bg"/></svg>';
    var a = Math.PI * (1 - Math.max(0.5, sc) / 100), x = 50 + 42 * Math.cos(a), y = 50 - 42 * Math.sin(a);
    return '<svg viewBox="0 0 100 56" class="sib-semi" aria-hidden="true"><path d="M8 50A42 42 0 0 1 92 50" class="bg"/><path d="M8 50A42 42 0 0 1 ' + x.toFixed(2) + " " + y.toFixed(2) + '" class="fg ' + kind + '"/></svg>';
  }
  function lvlWord(sc, risk) { if (sc == null) return pick("brak danych", "no data"); return risk ? (sc >= 70 ? pick("Wysokie", "High") : sc >= 40 ? pick("Podwyższone", "Elevated") : pick("Niskie", "Low")) : (sc >= 70 ? pick("Wysoka", "High") : sc >= 40 ? pick("Umiarkowana", "Moderate") : pick("Niska", "Low")); }
  function compOk(s, id) { return s.comps.filter(function (c) { return c.id === id && c.st === "ok"; })[0]; }
  function verdict(o, r, m) {
    var O = o.score, R = r.score, dd = m.drawdownPct ? m.drawdownPct.value : null, head;
    if (O == null || R == null) head = pick("Za mało aktualnych danych, by uczciwie ocenić rynek.", "Not enough fresh data for a fair assessment.");
    else if (O >= 60) head = R >= 55 ? pick("Rynek jest historycznie atrakcyjny, ale ryzyko dalszych spadków jest podwyższone.", "The market is historically attractive, but the risk of further falls is elevated.") : pick("Rynek jest historycznie atrakcyjny przy umiarkowanym ryzyku.", "The market is historically attractive with moderate risk.");
    else if (O >= 40) head = pick("Sygnały są mieszane – ani wyraźnie tanio, ani wyraźnie drogo.", "Signals are mixed – neither clearly cheap nor clearly expensive.");
    else head = R >= 55 ? pick("Na tle historii jest drogo, a ryzyko jest podwyższone.", "Expensive versus history, with elevated risk.") : pick("Na tle historii raczej drogo.", "Rather expensive versus history.");
    var pro = [], con = [], c;
    if ((c = compOk(o, "drawdown")) && c.pts >= 60) pro.push(pick("Cena jest " + nf(c.raw, 0) + "% poniżej szczytu – blisko głębokości dawnych bess (78–94%).", "Price is " + nf(c.raw, 0) + "% below the top – close to the depth of past bear markets (78–94%)."));
    if ((c = compOk(o, "fearGreed")) && c.pts >= 60) pro.push(pick("Skrajny strach (Fear & Greed " + nf(c.raw) + ") – historycznie częsty w pobliżu dołków.", "Extreme fear (Fear & Greed " + nf(c.raw) + ") – historically common near bottoms."));
    if ((c = compOk(o, "puell")) && c.pts >= 60) pro.push(pick("Puell Multiple " + nf(c.raw, 2) + " (szacunek) – przychody górników nisko, jak w okolicach dawnych dołków.", "Puell Multiple " + nf(c.raw, 2) + " (estimate) – miner revenue low, as near past bottoms."));
    if ((c = compOk(o, "vs200w")) && c.pts >= 60) pro.push(pick("Cena jest blisko średniej 200 tygodni (" + pct(c.raw, 0) + ").", "Price is close to the 200-week average (" + pct(c.raw, 0) + ")."));
    if ((c = compOk(o, "daysSinceAth")) && c.pts >= 80) pro.push(pick("Bessa trwa " + nf(c.raw) + " dni – dawne trwały 363–410 dni do dołka.", "The bear market has lasted " + nf(c.raw) + " days – past ones took 363–410 days to the low."));
    if ((c = compOk(r, "vs200d")) && c.pts >= 60) con.push(pick("Cena jest " + nf(Math.abs(c.raw), 0) + "% poniżej średniej 200 dni – trend spadkowy trwa.", "Price is " + nf(Math.abs(c.raw), 0) + "% below the 200-day average – the downtrend continues."));
    if ((c = compOk(r, "fedTrend")) && c.pts >= 75) con.push(pick("Fed podnosi stopy, co zwykle ogranicza płynność.", "The Fed is hiking, which usually tightens liquidity."));
    if ((c = compOk(r, "cpi")) && c.pts >= 60) con.push(pick("Inflacja w USA jest wyraźnie powyżej celu.", "US inflation is clearly above target."));
    if ((c = compOk(r, "strategyUnderwater")) && c.pts >= 60) con.push(pick("Strategy (największy firmowy posiadacz BTC) jest pod średnim kosztem zakupu.", "Strategy (the largest corporate holder) is below its average cost."));
    if (dd != null && dd < 78) con.push(pick("Dawne bessy kończyły się spadkiem 78–94%. Obecny (" + nf(dd, 0) + "%) jest płytszy, więc niższe ceny są możliwe.", "Past bear markets ended after 78–94% falls. Today's (" + nf(dd, 0) + "%) is shallower, so lower prices are possible."));
    if (!pro.length) pro.push(pick("Brak mocnych argumentów za atrakcyjnością w aktualnych danych.", "No strong case for attractiveness in the current data."));
    return { head: head, pro: pro[0], con: con[0] || pick("Ryzyko jest zawsze obecne: kilka cykli to mała próba.", "Risk is always there: a few cycles are a small sample.") };
  }
  function renderVerdict(m) {
    var o = S.scores.o, r = S.scores.r, v = verdict(o, r, m), pm = mkt().price;
    $("#sib-verdict").innerHTML = '<div class="sib-v-gauges"><div class="sib-vg">' + '<div class="sib-k">' + term("opportunityScore", pick("Atrakcyjność (Opportunity)", "Opportunity")) + "</div>" + semi(o.score, "opp") + '<div class="sib-vg-n">' + (o.score == null ? "—" : o.score) + "<small>/100</small></div><span class=\"sib-pill opp\">" + lvlWord(o.score) + "</span></div>" +
      '<div class="sib-vg"><div class="sib-k">' + term("riskScore", pick("Ryzyko (Risk)", "Risk")) + "</div>" + semi(r.score, "risk") + '<div class="sib-vg-n">' + (r.score == null ? "—" : r.score) + "<small>/100</small></div><span class=\"sib-pill risk\">" + lvlWord(r.score, true) + "</span></div></div>" +
      '<div class="sib-v-txt"><div class="sib-k">' + pick("Odczyt modelu na dziś", "Model reading today") + '</div><p class="sib-v-head">' + esc(v.head) + '</p><ul class="sib-v-list"><li class="pro"><b>' + pick("Za atrakcyjnością:", "Attractive:") + "</b> " + esc(v.pro) + '</li><li class="con"><b>' + pick("Ostrożnie:", "Caution:") + "</b> " + esc(v.con) + "</li></ul>" +
      '<p class="sib-small">' + t("updated") + ": " + (pm ? ago(pm.at) : "—") + " · " + pick("wyniki 0–100 to nie prawdopodobieństwo zysku ani rekomendacja", "0–100 scores are not a probability of profit or a recommendation") + " · " + pick("metodologia ", "methodology ") + METHODOLOGY + ' · <a href="metodologia/">' + pick("Jak liczymy?", "How is it calculated?") + '</a> · <a href="prawne/nota-prawna.html">' + pick("Nota prawna", "Legal notice") + "</a></p></div>";
  }
  /* pięć kluczowych odczytów */
  function renderKeys(m) {
    var el = $("#sib-keys"); if (!el) return;
    var fg = m.fearGreed, dd = m.drawdownPct, pu = m.puell, w = m.priceVs200wPct, r = S.scores.r;
    var fresh = function (x, d) { return x && (Date.now() - Date.parse(x.date)) / DAY <= d; };
    var card = function (tid, title, val, txt, meta, cls) { return '<div class="sib-key' + (cls ? " " + cls : "") + '"><div class="sib-k">' + term(tid, title) + '</div><div class="sib-key-v">' + val + '</div><p class="sib-small">' + txt + '</p><div class="sib-key-m">' + meta + "</div></div>"; };
    el.innerHTML =
      card("fearGreed", "Fear & Greed", fg ? nf(fg.value) + " <small>" + fgName(fg.value) + "</small>" : "—", fg ? (fg.value <= 25 ? pick("Skrajny strach. Bywał przy dołkach, ale też tygodnie przed dalszymi spadkami.", "Extreme fear. Seen at bottoms, but also weeks before further falls.") : fg.value >= 75 ? pick("Chciwość – historycznie podnosi ryzyko korekty.", "Greed – historically raises correction risk.") : pick("Umiarkowane nastroje.", "Moderate sentiment.")) : t("nodata"), fg ? dfmt(fg.date) + " · alternative.me" : "") +
      card("drawdown", pick("Spadek od szczytu", "Drawdown from ATH"), dd ? "−" + nf(dd.value, 0) + "%" : "—", pick("Dawne bessy kończyły się przy −78% do −94%.", "Past bear markets ended at −78% to −94%."), dd ? dfmt(dd.date) : "") +
      card("puell", "Puell Multiple", fresh(pu, 3) ? nf(pu.value, 2) : "—", fresh(pu, 3) ? (pu.value <= 0.6 ? pick("Nisko: przychody górników mocno poniżej średniej z roku – tak bywało przy dawnych dołkach.", "Low: miner revenue well below its yearly average – as at past bottoms.") : pu.value >= 3 ? pick("Wysoko – typowe dla przegrzania.", "High – typical for overheating.") : pick("Środek historycznego zakresu.", "Mid historical range.")) : t("nodata"), pu ? dfmt(pu.date) + " · " + pick("szacunek własny", "own estimate") : "") +
      card("ma200", pick("Cena vs średnia 200 tyg.", "Price vs 200-week avg."), w ? pct(w.value, 0) : "—", w ? (w.value <= 10 ? pick("Blisko lub poniżej średniej – tak wyglądały okolice dawnych dołków.", "Near or below the average – as around past bottoms.") : pick("Wyraźnie powyżej długoterminowej średniej.", "Well above the long-term average.")) : t("nodata"), m.ma200w ? pick("średnia ", "average ") + money(m.ma200w.value) + " · " + dfmt(m.ma200w.date) : "") +
      card("liquidity", pick("Ryzyko makro", "Macro risk"), r.score == null ? "—" : r.score + "<small>/100</small>", r.score == null ? pick("Za mało aktualnych danych makro (" + nf(r.completeness * 100, 0) + "% pokrycia).", "Not enough fresh macro data (" + nf(r.completeness * 100, 0) + "% coverage).") : pick("Stopy Fed, inflacja i trend ceny. Szczegóły w sekcji Gospodarka.", "Fed rates, inflation and price trend. Details in the Economy section."), '<a href="#makro">' + pick("Gospodarka →", "Economy →") + "</a>");
  }
  var fgName = function (v) { return v <= 25 ? pick("skrajny strach", "extreme fear") : v <= 45 ? pick("strach", "fear") : v <= 55 ? pick("neutralnie", "neutral") : v <= 75 ? pick("chciwość", "greed") : pick("skrajna chciwość", "extreme greed"); };

  function chartSvg(pts, opts) {
    opts = opts || {}; var W = 600, H = opts.h || 140, pad = 8;
    var ys = pts.map(function (p) { return opts.log ? Math.log10(p[1]) : p[1]; }), mn = Math.min.apply(null, ys), mx = Math.max.apply(null, ys);
    var xs = pts.map(function (p) { return Date.parse(p[0]); }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    var X = function (x) { return ((x - x0) / ((x1 - x0) || 1)) * W; }, Y = function (v) { return pad + (1 - (v - mn) / ((mx - mn) || 1)) * (H - 2 * pad); };
    var d = ys.map(function (v, i) { return (i ? "L" : "M") + X(xs[i]).toFixed(1) + " " + Y(v).toFixed(1); }).join("");
    var dots = opts.dots ? pts.map(function (p, i) { return '<circle cx="' + X(xs[i]).toFixed(1) + '" cy="' + Y(ys[i]).toFixed(1) + '" r="4" fill="' + (p[2] || "#FF7029") + '"><title>' + esc(p[3] || "") + "</title></circle>"; }).join("") : "";
    return '<svg class="sib-chart" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(opts.label || "") + '"><defs><linearGradient id="sibg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF7029" stop-opacity=".28"/><stop offset="1" stop-color="#FF7029" stop-opacity="0"/></linearGradient></defs>' +
      (opts.dots ? "" : '<path d="' + d + "L" + W + " " + H + "L0 " + H + 'Z" fill="url(#sibg)"/>') + '<path d="' + d + '" fill="none" stroke="#FF7029" stroke-width="2" vector-effect="non-scaling-stroke"/>' + dots + "</svg>";
  }
  var chartDays = 90;
  function renderPrice(m) {
    var el = $("#sib-price-card"), p = priceUsd(), pm = mkt().price, ath = athObj(), low = S.stat && S.stat.low;
    if (!p) { el.innerHTML = '<p class="sib-muted">' + t("nodata") + "</p>"; return; }
    var hist = (mkt().hist || []).filter(function (x) { return Date.parse(x[0]) >= Date.now() - chartDays * DAY; });
    if (CYC.hist) { var hd0 = Date.parse(CYC.hist.d0), from = Math.max(0, CYC.hist.c.length - chartDays); hist = []; for (var hi = from; hi < CYC.hist.c.length; hi++) if (CYC.hist.c[hi] != null) hist.push([new Date(hd0 + hi * DAY).toISOString().slice(0, 10), CYC.hist.c[hi]]); }
    var st = mkt().status || {};
    el.innerHTML = '<div class="sib-row-between"><div><div class="sib-k">' + t("price") + '</div><div class="sib-big">' + money(p) + "</div></div>" +
      '<div class="sib-seg sib-seg-sm" data-chart>' + [30, 90, 365].map(function (d) { return '<button type="button" data-days="' + d + '" class="' + (d === chartDays ? "on" : "") + '">' + (d === 365 ? pick("1 rok", "1 y") : d + pick(" dni", " d")) + "</button>"; }).join("") + "</div></div>" +
      (hist.length >= 5 ? chartSvg(hist, { label: t("price") }) + '<p class="sib-small">' + (CYC.hist ? pick("Dzienne zamknięcia (Bitstamp), ostatnie " + hist.length + " dni. Od ", "Daily closes (Bitstamp), last " + hist.length + " days. From ") : pick("Wykres z cen zapisywanych przez serwer od instalacji wtyczki (" + hist.length + " dni). Od ", "Chart from prices saved by the server since install (" + hist.length + " days). From ")) + money(Math.min.apply(null, hist.map(function (x) { return x[1]; }))) + pick(" do ", " to ") + money(Math.max.apply(null, hist.map(function (x) { return x[1]; }))) + ".</p>"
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
    var mv = pts(o, "puell"); if (mv != null) out.push(mv >= 70 ? pick("Przychody górników (Puell, szacunek) są nisko, jak w okolicach dawnych dołków.", "Miner revenue (Puell, estimate) is low, as near past bottoms.") : mv <= 30 ? pick("Przychody górników (Puell, szacunek) są wysoko na tle historii.", "Miner revenue (Puell, estimate) is high versus history.") : pick("Przychody górników (Puell, szacunek) są pośrodku historycznego zakresu.", "Miner revenue (Puell, estimate) is mid-range historically."));
    var fed = pts(r, "fedTrend"); if (fed != null && fed >= 75) out.push(pick("Fed podnosi stopy, co zwykle ogranicza płynność.", "The Fed is hiking, which usually tightens liquidity."));
    var miss = o.comps.concat(r.comps).filter(function (c) { return c.st !== "ok"; }).length;
    if (miss) out.push(pick(miss + " składników nie ma aktualnych danych i zostało pominiętych (braki nie podnoszą wyniku).", miss + " components lack fresh data and were skipped (gaps never raise the score)."));
    return out;
  }
  function renderScores(m) {
    var o = score("opp", m), r = score("risk", m);
    S.scores = { o: o, r: r };
    $("#sib-scores").innerHTML = '<div class="sib-row-between"><h3 class="sib-h3">' + pick("Dwa niezależne wyniki", "Two independent scores") + '</h3><span class="sib-tag">' + pick("beta · metodologia ", "beta · methodology ") + esc(METHODOLOGY) + "</span></div>" +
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
    var more = $("#sib-sig-more"); if (more) more.innerHTML = S.stat && S.stat.rulers ? '<div class="sib-card sib-mt"><h3 class="sib-h3">' + pick("Dziś na tle dawnych dołków", "Today versus past bottoms") + "</h3>" + rulers(m) + "</div>" : "";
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

      (sig.length ? '<div class="sib-card sib-mt"><h3 class="sib-h3">' + pick("Archiwum sygnalizatora dołka (15 warunków, ręczna ocena)", "Bottom-signal archive (15 conditions, manual review)") + "</h3><p class=\"sib-small\">" + esc(st.signals.source) + "</p>" +
        '<table class="sib-table"><thead><tr><th>' + pick("Warunek", "Condition") + "</th><th>" + pick("Próg", "Rule") + "</th><th>" + pick("Na dołkach", "At bottoms") + "</th><th>" + pick("Odczyt (12.2026)", "Reading (12.2026)") + "</th><th>Status</th>" + (sh.length ? "<th>2018</th><th>2022</th>" : "") + "</tr></thead><tbody>" +
        sig.map(function (r) { var h = sh.filter(function (x) { return x.id === r.id; })[0]; var m2 = { green: "met", orange: "near", red: "notmet" }; return "<tr><td>" + esc(r.name) + "</td><td>" + esc(r.rule) + "</td><td>" + esc(r.hist) + "</td><td>" + esc(r.current) + " " + link(r.source) + '</td><td><span class="sib-st sib-st-' + m2[r.status] + '">' + t(m2[r.status]) + "</span></td>" + (sh.length ? "<td>" + (h ? '<span class="sib-dot sib-st-' + m2[h.s2018] + '"></span>' : "") + "</td><td>" + (h ? '<span class="sib-dot sib-st-' + m2[h.s2022] + '"></span>' : "") + "</td>" : "") + "</tr>"; }).join("") +
        "</tbody></table>" + (sh.length ? '<p class="sib-small">' + esc(st.sighist.source) + "</p>" : "") + "</div>" : "");
  }
  function niceStep(span) { var raw = span / 3, mm = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mm; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * mm; }
  function rulers(m) {
    var rows = S.stat.rulers.rows || [];
    var live = function (r) {
      if (r.id === "dd" && m.drawdownPct) return -m.drawdownPct.value;
      if (r.id === "days" && m.daysSinceAth) return m.daysSinceAth.value;
      if (r.id === "rp" && m.priceVsRp) return m.priceVsRp.value;
      if (r.id === "mvrv" && m.mvrv) return m.mvrv.value;
      if (r.id === "nupl" && m.nupl) return m.nupl.value;
      if (r.id === "ma200w" && m.priceVs200wPct) return m.priceVs200wPct.value;
      if (r.id === "ma200d" && m.priceVs200dPct) return m.priceVs200dPct.value;
      if (r.id === "fg" && m.fearGreed) return m.fearGreed.value;
      return r.now;
    };
    var HINT = {
      dd: pick("o ile procent cena jest poniżej szczytu (ATH)", "how far below the all-time high, in %"),
      days: pick("ile dni minęło od szczytu (ATH)", "days since the all-time high"),
      rp: pick("cena podzielona przez Realized Price (×1 = równo)", "price divided by Realized Price (×1 = equal)"),
      mvrv: pick("wartość rynkowa / zrealizowana (poniżej ×1 = przeciętny posiadacz na stracie)", "market / realized value (below ×1 = average holder at a loss)"),
      nupl: pick("niezrealizowany zysk/strata netto (poniżej 0 = przewaga strat)", "net unrealized profit/loss (below 0 = losses dominate)"),
      ma200w: pick("odległość ceny od średniej z 200 tygodni, w %", "distance from the 200-week average, in %"),
      ma200d: pick("odległość ceny od średniej z 200 dni, w %", "distance from the 200-day average, in %"),
      fg: pick("indeks nastrojów 0–100 (0 = skrajny strach)", "sentiment index 0–100 (0 = extreme fear)")
    };
    /* etykiety, które by na siebie nachodziły, trafiają do kolejnego rzędu */
    var stack = function (items, gap) {
      var lastAt = [];
      items.slice().sort(function (a, b) { return a.x - b.x; }).forEach(function (it) {
        var lv = 0; while (lastAt[lv] != null && it.x - lastAt[lv] < gap) lv++;
        it.lv = lv > 2 ? 9 : lv; if (lv <= 2) lastAt[lv] = it.x;
      });
      return items;
    };
    return rows.map(function (r) {
      var now = live(r), inv = r.id === "days";
      var fmt = function (v, dec) {
        if (v == null || !isFinite(v)) return "—";
        if (r.unit === "%") return (v < 0 ? "−" : v > 0 ? "+" : "") + nf(Math.abs(v), dec == null ? 0 : dec) + "%";
        if (r.unit === "d") return nf(v) + pick(" dni", " d");
        if (r.unit === "x") return "×" + nf(v, 2);
        return r.id === "fg" ? nf(v) : (v < 0 ? "−" : "") + nf(Math.abs(v), 2);
      };
      var pts = [["2011", r.h2011], ["2015", r.h2015], ["2018", r.h2018], ["2022", r.h2022]].filter(function (x) { return x[1] != null; });
      var vals = pts.map(function (x) { return x[1]; }).concat([now, r.low].filter(function (v) { return v != null; }));
      var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals), sp = mx - mn || Math.abs(mx) || 1;
      var step = (function () { var raw = sp / 4, mm = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mm; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * mm; })();
      mn = Math.floor((mn - sp * 0.06) / step) * step; mx = Math.ceil((mx + sp * 0.06) / step) * step;
      if (r.id === "fg") { mn = Math.max(0, mn); }
      var P = function (v) { var x = (v - mn) / (mx - mn) * 100; return Math.max(0, Math.min(100, inv ? 100 - x : x)); };
      var ticks = []; for (var t0 = mn; t0 <= mx + step / 2; t0 += step) ticks.push(Math.round(t0 / step) * step);
      var tdec = step < 0.1 ? 2 : step < 1 ? 1 : 0;
      var dots = pts.map(function (x) { return { x: P(x[1]), cls: "h", yr: x[0], v: fmt(x[1], 1) }; });
      if (r.low != null) dots.push({ x: P(r.low), cls: "low", yr: pick("min.", "low"), v: fmt(r.low, 1) });
      if (now != null) dots.push({ x: P(now), cls: "now", yr: pick("dziś", "today"), v: fmt(now, 1) });
      var narrow = (window.innerWidth || 1000) < 640;
      stack(dots, narrow ? 21 : 13);
      var yrs = stack(dots.map(function (d) { return { x: d.x, yr: d.yr, cls: d.cls }; }), narrow ? 13 : 8);
      var pos = function (x) { return "left:" + x.toFixed(2) + "%"; };
      var edge = function (x) { return x < 7 ? " el" : x > 93 ? " er" : ""; };
      /* podziałka: jednostka tylko na końcach, w środku same liczby */
      var tlab = function (t, i) {
        var end = i === 0 || i === ticks.length - 1;
        if (end) return fmt(t, tdec);
        var v = (t < 0 ? "−" : r.unit === "%" && t > 0 ? "+" : "") + nf(Math.abs(t), tdec);
        return r.unit === "x" ? "×" + nf(t, tdec) : v;
      };
      return '<div class="sib-ruler ux-ruler"><div class="sib-row-between"><div><b>' + esc(r.name) + '</b><div class="sib-small ux-rl-hint">' + esc(HINT[r.id] || "") + '</div></div><span class="sib-small">' + pick("teraz", "now") + ' <b class="sib-or">' + fmt(now, 1) + "</b></span></div>" +
        '<div class="ux-rl" role="img" aria-label="' + esc(r.name + ": " + pick("dziś ", "today ") + fmt(now, 1) + "; " + pts.map(function (x) { return x[0] + " " + fmt(x[1], 1); }).join(", ")) + '">' +
        '<div class="ux-rl-vals">' + dots.map(function (d) { return '<span class="ux-v ' + d.cls + " lv" + d.lv + edge(d.x) + '" style="' + pos(d.x) + '">' + d.v + "</span>"; }).join("") + "</div>" +
        '<div class="ux-rl-track">' + ticks.map(function (t) { return '<i class="ux-tk" style="' + pos(P(t)) + '"></i>'; }).join("") + '<div class="ux-ax"></div>' +
          dots.map(function (d) { return '<span class="ux-d ' + d.cls + '" style="' + pos(d.x) + '"></span>'; }).join("") + "</div>" +
        '<div class="ux-rl-yrs">' + yrs.map(function (d) { return '<span class="ux-y ' + d.cls + " lv" + d.lv + edge(d.x) + '" style="' + pos(d.x) + '">' + esc(d.yr) + "</span>"; }).join("") + "</div>" +
        '<div class="ux-rl-scale">' + ticks.map(function (t, i) { var c = inv ? (i === 0 ? "last" : i === ticks.length - 1 ? "first" : "") : (i === 0 ? "first" : i === ticks.length - 1 ? "last" : ""); var nT = ticks.length; if (!c && nT > 5 && (i % 2 || i === nT - 2)) c = "alt"; return '<span class="' + c + '" style="' + pos(P(t)) + '">' + tlab(t, i) + "</span>"; }).join("") + "</div></div>" +
        (dots.some(function (d) { return d.lv === 9; }) || yrs.some(function (d) { return d.lv === 9; }) ? '<div class="ux-rl-chips">' + dots.slice().sort(function (a, b) { return a.x - b.x; }).map(function (d) { return '<span class="' + d.cls + '"><i class="ux-d ' + d.cls + '"></i>' + esc(d.yr) + " <b>" + d.v + "</b></span>"; }).join("") + "</div>" : "") +
        '<div class="sib-ends"><span>← ' + pick("bliżej dołka", "closer to a bottom") + "</span><span>" + pick("dalej od dołka", "further from a bottom") + " →</span></div></div>";
    }).join("") + '<p class="sib-small ux-rl-legend"><span><i class="ux-d h"></i>' + pick("dawne dołki (rok, wartości przybliżone)", "past bottoms (year, approximate)") + '</span><span><i class="ux-d low"></i>' + pick("najniżej w tej bessie", "lowest in this bear market") + '</span><span><i class="ux-d now"></i>' + pick("dziś", "today") + "</span></p>";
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
    var cols = ["#FF7029", "#5fb3ff", "#4fd1a5", "#e9d36b", "#c38bff", "#ff7f7f", "#9aa4b2"];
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

  /* ================= wykres cykli (Chart.js, dane dzienne) ================= */
  var CYC = { mode: null, log: false, chart: null, hist: null, loading: false, err: false };
  var CYC_COL = ["#60A5FA", "#34D399", "#C084FC", "#FF7029"];
  function loadScript(src) { return new Promise(function (res, rej) { if (window.Chart) return res(); var x = document.createElement("script"); x.src = src; x.async = true; x.onload = res; x.onerror = rej; document.head.appendChild(x); }); }
  async function ensureCyc() {
    if (CYC.hist || CYC.loading || !CFG.history) { if (!CFG.history) renderCycleChart(); return; }
    CYC.loading = true;
    try { var r = await Promise.all([getJSON(CFG.history + "?t=" + Math.floor(Date.now() / 36e5), 20000), loadScript((CFG.assets || "assets/") + "vendor/chart.umd.min.js")]); CYC.hist = r[0]; }
    catch (e) { CYC.err = true; }
    CYC.loading = false; renderCycleChart(); if (S.st) { var mm = metrics(); renderHero(mm); renderPrice(mm); }
  }
  function cycData() {
    var h = CYC.hist, d0 = Date.parse(h.d0), c = h.c.slice(), p = priceUsd(), today = Date.parse(new Date().toISOString().slice(0, 10));
    var last = d0 + (c.length - 1) * DAY; if (p && today > last) { for (var t0 = last + DAY; t0 < today; t0 += DAY) c.push(null); c.push(p); }
    var ix = function (iso) { return Math.round((Date.parse(iso) - d0) / DAY); };
    var at = function (i) { for (var k = i; k >= 0; k--) if (c[k] != null) return c[k]; return null; };
    var arg = function (a, b, fn) { var best = -1; for (var i = Math.max(0, a); i <= Math.min(c.length - 1, b); i++) if (c[i] != null && (best < 0 || fn(c[i], c[best]))) best = i; return best; };
    var H = ["2012-11-28", "2016-07-09", "2020-05-11", "2024-04-20"].map(ix), end = c.length - 1;
    var W = [["2013-01-01", "2014-06-30"], ["2017-01-01", "2018-06-30"], ["2021-01-01", "2022-06-30"], ["2024-06-01", null]];
    var peaks = W.map(function (w) { return arg(ix(w[0]), w[1] ? ix(w[1]) : end, function (x, y) { return x > y; }); });
    var bots = peaks.map(function (pk) { return arg(pk, Math.min(end, pk + 600), function (x, y) { return x < y; }); });
    var names = ["2012–2016", "2016–2020", "2020–2024", pick("2024– (obecny)", "2024– (current)")];
    return { c: c, d0: d0, at: at, H: H, peaks: peaks, bots: bots, end: end, names: names, curBotWorking: (end - bots[3]) < 180 };
  }
  function cycSeries(D, mode) {
    var out = [], mk = { pk: [], bt: [], hv: [] };
    for (var i = 0; i < 4; i++) {
      var s0, s1, base;
      if (mode === "ath") { s0 = D.peaks[i]; s1 = D.end; if (i < 3) { s1 = D.peaks[i + 1]; for (var r = D.bots[i]; r <= D.peaks[i + 1]; r++) if (D.c[r] != null && D.c[r] >= D.c[D.peaks[i]]) { s1 = r; break; } } }
      else if (mode === "halving") { s0 = D.H[i]; s1 = i < 3 ? D.H[i + 1] : D.end; }
      else { s0 = D.bots[i]; s1 = i < 3 ? D.bots[i + 1] : D.end; }
      base = D.at(s0); if (!base || s0 < 0) { out.push([]); continue; }
      var pts = [];
      for (var k = s0; k <= s1; k++) { var v = D.c[k]; if (v == null) continue; pts.push({ x: k - s0, y: mode === "ath" ? v / base * 100 : v / base, p: v, d: D.d0 + k * DAY }); }
      out.push(pts);
      var addM = function (arr, idx) { if (idx >= s0 && idx <= s1 && D.c[idx] != null) arr.push({ x: idx - s0, y: mode === "ath" ? D.c[idx] / base * 100 : D.c[idx] / base, p: D.c[idx], d: D.d0 + idx * DAY, cyc: D.names[i] }); };
      addM(mk.pk, D.peaks[i]); if (i < 3 && mode !== "ath") addM(mk.pk, D.peaks[i + 1]);
      addM(mk.bt, D.bots[i]); if (i < 3) addM(mk.bt, D.bots[i + 1]);
      D.H.forEach(function (hx) { addM(mk.hv, hx); });
    }
    return { lines: out, mk: mk };
  }
  function cycFmt(mode, y) { return mode === "ath" ? nf(y, y < 10 ? 1 : 0) + "%" : "×" + nf(y, y < 10 ? 2 : 1); }
  function renderCycleChart() {
    var el = $("#sib-cyc-chart"); if (!el) return;
    if (!CFG.history || CYC.err) { el.innerHTML = '<h3 class="sib-h3">' + pick("Cykle Bitcoina nałożone na siebie", "Bitcoin cycles overlaid") + '</h3><p class="sib-note">' + pick("Wykres pojawi się po pierwszym pobraniu historii cen dziennych przez serwer.", "The chart will appear after the server first downloads daily price history.") + "</p>"; return; }
    if (!CYC.hist || !window.Chart) { el.innerHTML = '<h3 class="sib-h3">' + pick("Cykle Bitcoina nałożone na siebie", "Bitcoin cycles overlaid") + '</h3><div class="sib-chartbox sib-skel"></div>'; return; }
    var m = S.st ? metrics() : {}, k = S.st ? phase2(m) : "bear";
    if (!CYC.mode) { CYC.mode = k === "bull" || k === "dist" ? "halving" : "ath"; CYC.log = CYC.mode !== "ath"; }
    var D = cycData(), mode = CYC.mode, SR = cycSeries(D, mode);
    var xLab = { ath: pick("Dni od szczytu cyklu (ATH)", "Days since the cycle top (ATH)"), halving: pick("Dni od halvingu", "Days since the halving"), bottom: pick("Dni od dołka", "Days since the bottom") }[mode];
    var yLab = { ath: pick("% ceny szczytu (100% = ATH)", "% of the top price (100% = ATH)"), halving: pick("× cena z dnia halvingu", "× halving-day price"), bottom: pick("× cena dołka", "× bottom price") }[mode];
    var modeBtn = function (v, l) { return '<button type="button" data-cm="' + v + '" class="' + (mode === v ? "on" : "") + '" aria-pressed="' + (mode === v) + '">' + l + "</button>"; };
    var cur = SR.lines[3], here = cur.length ? cur[cur.length - 1] : null;
    el.innerHTML = '<div class="sib-row-between"><div><h3 class="sib-h3">' + pick("Cykle Bitcoina nałożone na siebie", "Bitcoin cycles overlaid") + '</h3><p class="sib-small">' + pick("Oś X: faktyczne dni od wspólnego wydarzenia. Przyszłości nie rysujemy.", "X axis: actual days since a common event. We do not draw the future.") + "</p></div>" +
      '<div class="sib-chart-ctl"><div class="sib-seg sib-seg-sm" role="group" aria-label="' + pick("Punkt odniesienia", "Reference point") + '">' + modeBtn("ath", pick("Od ATH", "From ATH")) + modeBtn("halving", pick("Od halvingu", "From halving")) + modeBtn("bottom", pick("Od dołka", "From bottom")) + '</div><div class="sib-seg sib-seg-sm" role="group" aria-label="' + pick("Skala", "Scale") + '"><button type="button" data-cl="0" class="' + (CYC.log ? "" : "on") + '">' + pick("Liniowa", "Linear") + '</button><button type="button" data-cl="1" class="' + (CYC.log ? "on" : "") + '">Log</button></div></div></div>' +
      '<div class="sib-chartbox"><canvas id="sib-cyc-canvas" role="img" aria-label="' + esc(pick("Wykres porównania cykli Bitcoina: ", "Bitcoin cycle comparison chart: ") + xLab + ", " + yLab) + '"></canvas></div>' +
      (mode === "bottom" && D.curBotWorking ? '<p class="sib-small sib-warn">' + pick("Obecny dołek jest roboczy: to najniższa cena od szczytu, nie potwierdzone dno.", "The current bottom is provisional: the lowest price since the top, not a confirmed low.") + "</p>" : "") +
      '<div id="sib-cyc-cmp"></div>' +
      '<p class="sib-small">' + pick("Źródło: ", "Source: ") + esc(CYC.hist.src || "Bitstamp") + pick(", dane do ", ", data to ") + dfmt(CYC.hist.d1) + pick("; ostatni punkt = bieżąca cena (alternative.me). Kliknij pozycję legendy, aby ukryć linię.", "; last point = current price (alternative.me). Click a legend item to hide a line.") + "</p>";
    if (CYC.chart) { CYC.chart.destroy(); CYC.chart = null; }
    var ds = SR.lines.map(function (pts, i) { return { label: D.names[i], data: pts, borderColor: CYC_COL[i], backgroundColor: CYC_COL[i], borderWidth: i === 3 ? 3.5 : 1.6, pointRadius: 0, pointHoverRadius: i === 3 ? 5 : 3, tension: 0, order: i === 3 ? 0 : 2 }; });
    var mkDs = function (label, arr, style, col, size) { return { type: "scatter", label: label, data: arr, pointStyle: style, backgroundColor: col, borderColor: "#09090B", borderWidth: 1.5, pointRadius: size, pointHoverRadius: size + 2, order: 1 }; };
    ds.push(mkDs(pick("Szczyty", "Tops"), SR.mk.pk, "triangle", "#FAFAFA", 6), mkDs(pick("Dołki", "Bottoms"), SR.mk.bt, "circle", "#A1A1AA", 5), mkDs("Halvingi", SR.mk.hv, "rectRot", "#FBBF24", 5));
    if (here) ds.push({ type: "scatter", label: pick("Jesteśmy tutaj", "We are here"), data: [here], backgroundColor: "#FF7029", borderColor: "#FAFAFA", borderWidth: 2.5, pointRadius: 7, pointHoverRadius: 9, order: -1, sibHere: true });
    var mob = window.innerWidth < 640, gridC = "rgba(255,255,255,.06)", tickC = "#A1A1AA";
    var hereLabel = { id: "sibHere", afterDatasetsDraw: function (ch) {
      ch.data.datasets.forEach(function (d, i) { if (!d.sibHere || !ch.isDatasetVisible(i)) return; var pt = ch.getDatasetMeta(i).data[0]; if (!pt) return; var ctx = ch.ctx, txt = pick("Jesteśmy tutaj", "We are here"); ctx.save(); ctx.font = "700 12px Manrope, Inter, sans-serif"; var w = ctx.measureText(txt).width + 14, x = Math.min(pt.x - w / 2, ch.chartArea.right - w), y = pt.y - 32; if (y < ch.chartArea.top) y = pt.y + 14; ctx.fillStyle = "#FF7029"; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, 20, 6); else ctx.rect(x, y, w, 20); ctx.fill(); ctx.fillStyle = "#09090B"; ctx.textBaseline = "middle"; ctx.fillText(txt, x + 7, y + 10); ctx.restore(); });
    } };
    CYC.chart = new window.Chart($("#sib-cyc-canvas").getContext("2d"), {
      type: "line", data: { datasets: ds }, plugins: [hereLabel],
      options: {
        responsive: true, maintainAspectRatio: false, animation: false, parsing: false, normalized: true,
        interaction: { mode: "nearest", axis: "x", intersect: false },
        scales: {
          x: { type: "linear", min: 0, title: { display: true, text: xLab, color: tickC }, ticks: { color: tickC, maxTicksLimit: mob ? 5 : 9, callback: function (v) { return nf(v); } }, grid: { color: gridC } },
          y: { type: CYC.log ? "logarithmic" : "linear", max: mode === "ath" && !CYC.log ? 110 : undefined, min: mode === "ath" && !CYC.log ? 0 : undefined, title: { display: !mob, text: yLab, color: tickC }, ticks: { color: tickC, maxTicksLimit: mob ? 6 : 8, callback: function (v) { return cycFmt(mode, v); } }, grid: { color: gridC } }
        },
        plugins: {
          legend: { position: "bottom", labels: { color: "#FAFAFA", usePointStyle: true, boxWidth: 10, padding: mob ? 10 : 16, font: { size: mob ? 11 : 12 } } },
          tooltip: { backgroundColor: "#141416", borderColor: "#323238", borderWidth: 1, titleColor: "#FAFAFA", bodyColor: "#E4E4E7", padding: 10,
            callbacks: {
              title: function (it) { var r = it[0].raw; return (it[0].dataset.type === "scatter" && r.cyc ? r.cyc + " · " : "") + it[0].dataset.label; },
              label: function (it) { var r = it.raw; return [dfmt(new Date(r.d).toISOString()) + " · " + pick("dzień ", "day ") + nf(r.x), "$" + nf(r.p, r.p < 100 ? 2 : 0) + " · " + cycFmt(mode, r.y) + (mode === "ath" ? " (" + pct(r.y - 100, 0) + ")" : " (" + pct((r.y - 1) * 100, 0) + ")")]; }
            } }
        }
      }
    });
    var box = el.querySelector(".sib-chartbox"); if (!S.cycDrawn && !REDUCED) { box.classList.add("sib-draw"); S.cycDrawn = true; }
    renderCycCmp(D, m);
  }
  function renderCycCmp(D, m) {
    var el = $("#sib-cyc-cmp"); if (!el) return;
    var dsa = m.daysSinceAth ? m.daysSinceAth.value : D.end - D.peaks[3], rows = [];
    for (var i = 0; i < 4; i++) {
      var pk = D.peaks[i], bt = D.bots[i], pv = D.at(pk), bv = D.at(bt), nextPk = i < 3 ? D.at(D.peaks[i + 1]) : null, cur = i === 3;
      var same = !cur && pk + dsa <= D.end ? D.at(pk + dsa) : null;
      rows.push("<tr" + (cur ? ' class="cur"' : "") + '><td><i class="sib-sw" style="background:' + CYC_COL[i] + '"></i>' + esc(D.names[i]) + "</td><td>$" + nf(pv, pv < 100 ? 2 : 0) + '<div class="sib-small">' + dfmt(new Date(D.d0 + pk * DAY).toISOString()) + '</div></td><td class="n">−' + nf((1 - bv / pv) * 100, 0) + "%" + (cur ? "*" : "") + '</td><td class="n">' + nf(bt - pk) + (cur ? "*" : "") + '</td><td class="n">' + (nextPk ? "×" + nf(nextPk / bv, nextPk / bv < 30 ? 1 : 0) : "—") + '</td><td class="n">' + (cur ? "−" + nf((1 - D.at(D.end) / pv) * 100, 0) + "%" : same != null ? pct((same / pv - 1) * 100, 0) : "—") + "</td></tr>");
    }
    var prevSame = [0, 1, 2].map(function (i) { var v = D.peaks[i] + dsa <= D.end ? D.at(D.peaks[i] + dsa) : null; return v ? D.names[i] + ": " + pct((v / D.at(D.peaks[i]) - 1) * 100, 0) : null; }).filter(Boolean);
    var depth = [0, 1, 2].map(function (i) { return (1 - D.at(D.bots[i]) / D.at(D.peaks[i])) * 100; }), dur = [0, 1, 2].map(function (i) { return D.bots[i] - D.peaks[i]; });
    var curDd = (1 - D.at(D.end) / D.at(D.peaks[3])) * 100;
    el.innerHTML = '<div class="sib-scroll"><table class="sib-table sib-cmp"><thead><tr><th>' + pick("Cykl", "Cycle") + "</th><th>" + pick("Szczyt", "Top") + "</th><th>" + pick("Głębokość bessy", "Bear depth") + "</th><th>" + pick("ATH → dołek (dni)", "ATH → low (days)") + "</th><th>" + pick("Mnożnik hossy", "Bull multiple") + "</th><th>" + pick("Dzień ", "Day ") + nf(dsa) + pick(" od ATH", " after ATH") + "</th></tr></thead><tbody>" + rows.join("") + "</tbody></table></div>" +
      '<p class="sib-small">* ' + pick("obecny cykl: najniższa cena od szczytu do dziś (dołek roboczy). Mnożnik hossy = cena kolejnego szczytu / cena dołka.", "current cycle: lowest price since the top so far (provisional low). Bull multiple = next top / bottom price.") + "</p>" +
      '<p class="sib-plain sib-interp"><b>' + pick("Co to znaczy: ", "What it means: ") + "</b>" + pick("Dziś, w dniu " + nf(dsa) + " od szczytu, cena jest " + nf(curDd, 0) + "% niżej. W tym samym dniu poprzednich cykli: " + prevSame.join(", ") + ". Dawne dołki przyszły po " + nf(Math.min.apply(null, dur)) + "–" + nf(Math.max.apply(null, dur)) + " dniach, przy spadku " + nf(Math.min.apply(null, depth), 0) + "–" + nf(Math.max.apply(null, depth), 0) + "%. Każda bessa była płytsza od poprzedniej, a każda hossa dawała mniejszy mnożnik – to tylko trzy obserwacje, nie reguła.",
        "Today, day " + nf(dsa) + " after the top, price is " + nf(curDd, 0) + "% lower. On the same day of past cycles: " + prevSame.join(", ") + ". Past lows came after " + nf(Math.min.apply(null, dur)) + "–" + nf(Math.max.apply(null, dur)) + " days, at a " + nf(Math.min.apply(null, depth), 0) + "–" + nf(Math.max.apply(null, depth), 0) + "% drop. Each bear market was shallower and each bull run gave a smaller multiple – only three observations, not a rule.") + "</p>";
  }

  /* ================= kto trzyma bitcoiny ================= */
  /* Dane: static.json → holders (ręcznie, raz w miesiącu). Podaż liczona z wysokości bloku (mempool.space) i harmonogramu emisji. */
  function minedSupply() {
    var ch = mkt().chain, h = ch && ch.height > 0 ? ch.height : null; if (!h) return null;
    var s = 0, r = 50, left = h + 1;
    while (left > 0 && r > 1e-8) { var n = Math.min(left, 210000); s += n * r; left -= n; r /= 2; }
    return { value: s, height: h, at: ch.at };
  }
  function renderHolders() {
    var el = $("#sib-holders"), hd = S.stat && S.stat.holders; if (!el || !hd) return;
    var sup = minedSupply(), en = L() === "en";
    var mln = function (v) { return nf(v / 1e6, v >= 1e6 ? 2 : 2) + pick(" mln", "M"); };
    var rng = function (lo, hi) { return lo === hi ? mln(lo) : nf(lo / 1e6, 2) + "–" + mln(hi); };
    var rows = hd.rows.map(function (r) { return { id: r.id, name: en ? r.en : r.pl, lo: r.lo, hi: r.hi, mid: (r.lo + r.hi) / 2, color: r.color, src: en ? r.src_en : r.src_pl, url: r.url }; });
    var total = sup ? sup.value : 20e6;
    var sumLo = rows.reduce(function (a, r) { return a + r.lo; }, 0), sumHi = rows.reduce(function (a, r) { return a + r.hi; }, 0), sumMid = rows.reduce(function (a, r) { return a + r.mid; }, 0);
    rows.push({ id: "street", name: pick("Ulica i reszta", "The street and the rest"), lo: Math.max(0, total - sumHi), hi: Math.max(0, total - sumLo), mid: Math.max(0, total - sumMid), color: "#d4d4d8",
      src: pick("Reszta z odejmowania: zwykli ludzie, ale też giełdy i ich klienci, górnicy, duzi prywatni posiadacze i fundusze spoza USA. Nie da się jej rozbić dokładniej bez płatnych danych.", "The remainder after subtraction: ordinary people, but also exchanges and their customers, miners, large private holders and non-US funds. It cannot be split further without paid data.") });
    var R = 70, C = 2 * Math.PI * R, off = 0;
    var segs = rows.map(function (r) { var len = r.mid / total * C; var sg = '<circle cx="90" cy="90" r="' + R + '" fill="none" stroke="' + r.color + '" stroke-width="26" stroke-dasharray="' + Math.max(0, len - 1.5).toFixed(2) + " " + (C - Math.max(0, len - 1.5)).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 90 90)"><title>' + esc(r.name + ": " + rng(r.lo, r.hi)) + "</title></circle>"; off += len; return sg; }).join("");
    var svg = '<svg viewBox="0 0 180 180" width="180" height="180" role="img" aria-label="' + esc(pick("Wykres pierścieniowy: kto trzyma bitcoiny", "Donut chart: who holds bitcoin")) + '"><circle cx="90" cy="90" r="' + R + '" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="26"/>' + segs +
      '<text x="90" y="86" text-anchor="middle" fill="#fff" font-size="18" font-weight="700">' + esc(nf(total / 1e6, 2)) + '</text><text x="90" y="104" text-anchor="middle" fill="#9aa4b2" font-size="10">' + esc(pick("mln BTC wydobyto", "M BTC mined")) + "</text></svg>";
    var stale = (Date.now() - Date.parse(hd.as_of)) / DAY > 45;
    el.innerHTML = '<div class="sib-row-between"><h3 class="sib-h3">' + pick("Kto trzyma bitcoiny?", "Who holds bitcoin?") + '</h3><span class="sib-tag">' + pick("stan na ", "as of ") + esc(dfmt(hd.as_of)) + (stale ? pick(" · do aktualizacji", " · update due") : "") + "</span></div>" +
      '<div class="hd-wrap"><div class="hd-ring">' + svg + '</div><ul class="hd-legend">' + rows.map(function (r) { return '<li><i style="background:' + r.color + '"></i><span>' + esc(r.name) + '</span><b>' + esc(rng(r.lo, r.hi)) + '</b><em>' + esc(nf(r.mid / total * 100, 0)) + "%</em></li>"; }).join("") + "</ul></div>" +
      '<p class="sib-plain">' + pick("Z około 21 mln bitcoinów, które kiedykolwiek powstaną, część przepadła na zawsze, a coraz więcej trzymają fundusze, spółki i państwa. Dla zwykłych ludzi zostaje mniej, niż sugeruje liczba 21 mln.", "Of the roughly 21 million bitcoin that will ever exist, part is lost forever and more and more is held by funds, companies and governments. Less is left for ordinary people than the 21 million figure suggests.") + "</p>" +
      '<details class="sib-more"><summary>' + pick("Źródła i jak to liczymy", "Sources and method") + '</summary><ul class="hd-src">' + rows.map(function (r) { return "<li><b>" + esc(r.name) + ":</b> " + esc(r.src) + (r.url ? ' <a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + pick("źródło", "source") + "</a>" : "") + "</li>"; }).join("") +
      "<li>" + pick("Wydobyta podaż: liczymy sami z wysokości bloku ", "Mined supply: we compute it from block height ") + (sup ? esc(nf(sup.height)) + " (mempool.space)" : "—") + pick(" i harmonogramu emisji. Procenty liczone ze środka przedziałów. Dane aktualizujemy ręcznie raz w miesiącu.", " and the issuance schedule. Percentages use the middle of each range. We update the data manually once a month.") + "</li></ul></details>";
  }

  /* ================= cykle ================= */
  function renderCycles() {
    var st = S.stat; if (!st) return;
    renderHolders();
    var bears = st.bears.rows || [], halv = st.halv_tab.rows || [], hp = st.halv_pts.rows || [];
    var colors = { "dołek przed": "#4fd1a5", halving: "#9aa4b2", szczyt: "#FF7029", "dołek po": "#ff7f7f" };
    var pts = hp.filter(function (r) { return r.price > 0; }).map(function (r) { return [r.date, r.price, colors[r.kind] || "#fff", r.cycle + " · " + r.kind + " · $" + nf(r.price)]; }).sort(function (a, b) { return a[0].localeCompare(b[0]); });
    var mult = [["2013", 538], ["2017", 112], ["2021", 21.56], ["2025", 7.99]];
    $("#sib-cycles").innerHTML =
      '<div class="sib-grid2"><div class="sib-card"><h3 class="sib-h3">' + pick("Bessy: spadek od szczytu do dołka", "Bear markets: drop from top to bottom") + "</h3>" +
      bears.map(function (r) { var cur = r.current === "tak"; return '<div class="sib-hbar"><div class="sib-row-between"><span><b>' + esc(r.cycle) + '</b> <span class="sib-small">' + esc(r.peak) + " → " + esc(r.low) + '</span></span><b class="' + (cur ? "sib-or" : "dn") + '">−' + nf(r.drawdown, 1) + '%</b></div><div class="sib-track"><span style="width:' + r.drawdown + "%;" + (cur ? "background:#FF7029" : "") + '"></span></div><div class="sib-small">' + nf(r.days) + pick(" dni od szczytu do dołka", " days from top to bottom") + (cur ? pick(" (na razie)", " (so far)") : "") + "</div></div>"; }).join("") +
      '<p class="sib-small">USD. ' + esc(st.bears.source) + "</p></div>" +
      '<div class="sib-card"><h3 class="sib-h3">' + pick("Hossy słabną: mnożnik od dołka do szczytu", "Bull runs weaken: multiple from bottom to top") + "</h3>" +
      mult.map(function (x) { return '<div class="sib-hbar"><div class="sib-row-between"><b>' + x[0] + '</b><b class="sib-or">×' + nf(x[1], x[1] < 30 ? 1 : 0) + '</b></div><div class="sib-track"><span style="width:' + (Math.log10(x[1]) / Math.log10(600) * 100) + '%;background:#FF7029"></span></div></div>'; }).join("") +
      '<p class="sib-plain">' + pick("Każda hossa dawała mniejszy mnożnik, a bessy były płytsze. Ekstrapolacja tego trendu nie jest pewna: to tylko 4 obserwacje.", "Each bull market gave a smaller multiple and bear markets got shallower. Extrapolating this is uncertain: it is only 4 observations.") + '</p><p class="sib-small">' + pick("Skala logarytmiczna. Mnożniki orientacyjne (dane projektu).", "Log scale. Approximate multiples (project data).") + "</p></div></div>" +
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
  var vf = "all", hideShorts = true, exTab = "fol", exQ = "";
  function chStatus(e) {
    var ch = (S.st.feeds.channels || {})[e.key];
    if (!e.channel_id) return e.handle ? ["pending", pick("kanał do weryfikacji", "channel to verify")] : ["link", pick("tylko link", "link only")];
    if (!ch) return ["pending", pick("oczekuje na pierwsze pobranie", "awaiting first fetch")];
    if (ch.status === "error") return ["error", pick("błąd pobierania", "fetch error")];
    return ["auto", pick("automatycznie", "automatic")];
  }
  function exThink(e) {
    var NA = pick("brak aktualnych danych", "no current data");
    var vids = ((S.st.feeds || {}).videos || []).filter(function (v) { return v.channel === e.key; }).sort(function (a, b) { return String(b.published).localeCompare(String(a.published)); });
    var px = (S.st.market && S.st.market.price && S.st.market.price.usd) || 0;
    var okL = function (v) { return (v.levels || []).filter(function (l) { return px && l >= px * 0.3 && l <= px * 4; }); };
    var lv = vids.filter(function (v) { return okL(v).length && !/\d\s?k?\s?(coins?|monet)\b/i.test(v.title) && (Date.now() - new Date(v.published)) < 180 * DAY; })[0];
    var h = "";
    if (e.style) h += '<p class="sib-plain">' + esc(e.style) + "</p>";
    else if (e.channel_desc) h += '<p class="sib-small"><b>' + pick("Opis kanału – słowa autora", "Channel description – author's words") + "</b>" + (e.channel_desc_date ? " (" + pick("stan na ", "as of ") + dfmt(e.channel_desc_date) + ")" : "") + ':</p><p class="sib-plain">„' + esc(e.channel_desc) + "”</p>";
    else h += '<p class="sib-small"><b>' + pick("Jak myśli: ", "Approach: ") + "</b>" + NA + "</p>";
    h += '<p class="sib-small"><b>' + pick("Poziomy cen, które obserwuje autor: ", "Price levels the author watches: ") + "</b>";
    if (e.stance_bottom && e.stance_bottom !== "—") h += esc(e.stance_bottom) + (e.stance_date ? " (" + dfmt(e.stance_date) + (e.stance_src ? ", " + link(e.stance_src, pick("źródło", "source")) : "") + ")" : "");
    else if (lv) h += okL(lv).map(function (l) { return "$" + nf(l); }).join(", ") + " – " + pick("z tytułu filmu ", "from the video title ") + link(lv.url, "„" + lv.title + "”") + " (" + dfmt(String(lv.published).slice(0, 10)) + ")";
    else h += NA;
    h += "</p>";
    if (vids[0] && vids[0] !== lv) h += '<p class="sib-small"><b>' + pick("Ostatni film: ", "Latest video: ") + "</b>" + link(vids[0].url, vids[0].title) + " (" + dfmt(String(vids[0].published).slice(0, 10)) + ")</p>";
    if (!e.style && (!e.stance_bottom || e.stance_bottom === "—")) h += '<p class="sib-small sib-muted">' + pick("Nie streszczamy filmów automatycznie i nie dopisujemy poglądów za autora – pokazujemy tylko jego własne słowa i liczby z tytułów, z datą i linkiem.", "We do not summarise videos automatically or put words in the author's mouth – only their own words and numbers from titles, with date and link.") + "</p>";
    return h;
  }
  function expertCard(e, on, idx, n) {
    var a = ACT[e.stance_action] || ACT.none, s = chStatus(e);
    var url = e.channel_id ? (e.handle ? "https://www.youtube.com/" + e.handle : "https://www.youtube.com/channel/" + e.channel_id) : e.handle ? "https://www.youtube.com/results?search_query=" + encodeURIComponent(e.name) : e.x_url;
    return '<div class="sib-ex' + (on ? " on" : "") + '"><div class="sib-ex-head"><b>' + esc(e.name) + "</b>" + (e.recommended ? '<span class="sib-tag sib-tag-or">' + pick("polecany", "suggested") + "</span>" : "") + '<span class="sib-tag">' + esc(String(e.lang).toUpperCase()) + "</span>" + '<span class="sib-tag sib-s-' + s[0] + '">' + esc(s[1]) + "</span>" +
      '<span class="sib-ex-acts">' + (on ? '<button type="button" class="sib-icon" data-mv="' + idx + '" data-d="-1" ' + (idx === 0 ? "disabled" : "") + ' aria-label="' + pick("W górę", "Up") + '">▲</button><button type="button" class="sib-icon" data-mv="' + idx + '" data-d="1" ' + (idx === n - 1 ? "disabled" : "") + ' aria-label="' + pick("W dół", "Down") + '">▼</button><button type="button" class="sib-btn sib-ghost sib-btn-sm" data-unf="' + esc(e.key) + '">' + pick("Przestań obserwować", "Unfollow") + "</button>" : '<button type="button" class="sib-btn sib-btn-sm" data-fol="' + esc(e.key) + '">' + pick("Obserwuj", "Follow") + "</button>") + "</span></div>" +
      '<div class="sib-small"><span class="sib-st sib-st-' + a[1] + '">' + esc(e.stance_label || a[0][L() === "en" ? 1 : 0]) + "</span>" + (e.stance_date ? " · " + dfmt(e.stance_date) : "") + (e.stance_src ? " · " + link(e.stance_src, pick("źródło", "source")) : "") + (L() === "en" && e.stance_label ? " · (PL)" : "") + "</div>" +
      '<details><summary>' + pick("Jak myśli", "Approach") + "</summary>" + exThink(e) + (e.note ? '<p class="sib-small">' + esc(e.note) + "</p>" : "") + (url ? "<p>" + link(url, pick("Otwórz kanał / stronę", "Open channel / site")) + "</p>" : "") + "</details></div>";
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
    var q = exQ.trim().toLowerCase(), match = function (e) { return !q || (e.name + " " + (e.handle || "") + " " + (e.style || "") + " " + (e.channel_desc || "")).toLowerCase().indexOf(q) >= 0; };
    var tabs = [["fol", pick("Obserwowani", "Following") + " (" + (fol.length + U.custom.length) + ")"], ["pl", pick("Polska", "Poland")], ["global", pick("Świat", "World")]];
    var bar = '<div class="sib-ex-bar"><div class="sib-seg" role="tablist" aria-label="' + pick("Katalog ekspertów", "Expert catalogue") + '">' + tabs.map(function (x) { return '<button type="button" role="tab" data-xt="' + x[0] + '" aria-selected="' + (exTab === x[0] && !q) + '" class="' + (exTab === x[0] && !q ? "on" : "") + '">' + esc(x[1]) + "</button>"; }).join("") + '</div><input type="search" id="sib-exq" placeholder="' + pick("Szukaj eksperta lub kanału…", "Search experts or channels…") + '" value="' + esc(exQ) + '" aria-label="' + pick("Szukaj eksperta", "Search experts") + '"></div>';
    if (q || exTab !== "fol") {
      var pool = ex.filter(function (e) { return (q || e.region === exTab) && match(e); }).sort(function (a, b) { return (b.recommended ? 1 : 0) - (a.recommended ? 1 : 0) || (a.priority || 9) - (b.priority || 9) || a.name.localeCompare(b.name); });
      el.innerHTML = bar + '<p class="sib-small">' + (q ? pick("Wyniki wyszukiwania: ", "Search results: ") + pool.length : pick("Propozycje do obserwowania – kolejność nie jest rankingiem jakości. Kanały „do weryfikacji” pokazujemy jako link, dopóki serwer nie potwierdzi ich oficjalnego RSS.", "Suggestions to follow – the order is not a quality ranking. Channels “to verify” are shown as links until the server confirms their official RSS.")) + '</p><div class="sib-ex-grid">' + (pool.length ? pool.map(function (e) { var i = fol.indexOf(e.key); return expertCard(e, i >= 0, i, fol.length); }).join("") : '<p class="sib-muted">' + pick("Brak wyników.", "No results.") + "</p>") + "</div>";
      return;
    }
    var sugg = rest.filter(function (e) { return e.recommended || e.channel_id; }).slice(0, 6);
    el.innerHTML = bar +
      '<div class="sib-card sib-vidcard"><h3 class="sib-h3">' + t("videos") + '</h3><div class="sib-chips">' + [["all", pick("Wszyscy obserwowani", "All followed")]].concat(fol.filter(function (k) { return byKey[k].channel_id; }).map(function (k) { return [k, byKey[k].name]; })).map(function (x) { return '<button type="button" class="sib-chip' + (vf === x[0] ? " on" : "") + '" data-vf="' + esc(x[0]) + '">' + esc(x[1]) + "</button>"; }).join("") + '<button type="button" class="sib-chip' + (hideShorts ? "" : " on") + '" data-shorts>' + (hideShorts ? pick("Pokaż shorty", "Show shorts") : pick("Shorty widoczne", "Shorts shown")) + "</button></div>" +
      '<div class="sib-vids">' + (list.length ? list.slice(0, 12).map(vidItem).join("") : '<p class="sib-muted">' + pick("Brak filmów dla tego wyboru.", "No videos for this selection.") + "</p>") + "</div>" +
      '<p class="sib-small">' + pick("Filmy wykrywamy w kanałach RSS YouTube (tytuł, data, link, opis autora) – nie oglądamy ich i nie streszczamy automatycznie. Ostatnie sprawdzenie: ", "Videos are detected via YouTube RSS (title, date, link, author's description) – we do not watch or auto-summarise them. Last check: ") + (feeds.updated ? ago(feeds.updated) : "—") + "." + (fails.length ? " " + pick("Chwilowo niedostępne: ", "Temporarily unavailable: ") + esc(fails.map(function (k) { return (byKey[k] || {}).name || k; }).join(", ")) + "." : "") + "</p></div>" +
      '<div class="sib-grid2 sib-mt"><div><h3 class="sib-h3">' + t("exp_follow") + " (" + (fol.length + U.custom.length) + ")</h3>" +
      (fol.length ? fol.map(function (k, i) { return expertCard(byKey[k], true, i, fol.length); }).join("") : '<p class="sib-muted">' + pick("Nikogo nie obserwujesz. Wybierz osoby z listy proponowanych.", "You follow no one. Pick people from the suggested list.") + "</p>") +
      U.custom.map(function (c, i) { var cs = S.custom[c.id || c.url]; var st = c.type !== "yt" ? ["link", pick("tylko link", "link only")] : cs && cs.error ? ["error", pick("błąd", "error")] : cs ? ["auto", pick("automatycznie", "automatic")] : ["pending", pick("oczekuje", "pending")]; return '<div class="sib-ex on"><div class="sib-ex-head"><b>' + esc(c.title || c.url) + '</b><span class="sib-tag">' + pick("własne", "custom") + '</span><span class="sib-tag sib-s-' + st[0] + '">' + st[1] + '</span><span class="sib-ex-acts"><button type="button" class="sib-btn sib-ghost sib-btn-sm" data-rmc="' + i + '">' + pick("Usuń", "Remove") + '</button></span></div><div class="sib-small">' + link(c.url, c.url) + (cs && cs.error ? " · " + esc(cs.error) : "") + "</div></div>"; }).join("") +
      '<h3 class="sib-h3 sib-mt">' + t("exp_add") + '</h3><form id="sib-addsrc" class="sib-wl-row" novalidate><input name="u" placeholder="https://www.youtube.com/@nazwa · https://x.com/… · https://…" aria-label="' + t("exp_add") + '"><button class="sib-btn" type="submit">' + pick("Dodaj", "Add") + '</button></form><p class="sib-msg" id="sib-addmsg" role="status"></p>' +
      '<p class="sib-small">' + pick("YouTube: filmy pobiera serwer z oficjalnego kanału RSS (co najwyżej co 3 h). X i strony: zapisujemy tylko link (brak darmowego, legalnego dostępu do treści). Własne źródła zapisują się tylko w tej przeglądarce.", "YouTube: videos are fetched by the server from the official RSS feed (at most every 3 h). X and websites: we only save the link (no free, legal access to content). Custom sources are stored only in this browser.") + "</p></div>" +
      "<div><h3 class=\"sib-h3\">" + t("exp_suggest") + "</h3>" + (sugg.length ? sugg.map(function (e) { return expertCard(e, false); }).join("") : '<p class="sib-muted">' + pick("Wszystkich polecanych już obserwujesz.", "You already follow all suggestions.") + "</p>") + '<p><button type="button" class="sib-link" data-xt="' + (L() === "en" ? "global" : "pl") + '">' + pick("Zobacz cały katalog →", "See the full catalogue →") + "</button></p></div></div>" +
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
    var pv = {}; try { pv = JSON.parse(localStorage.getItem("sib:privacy")) || {}; } catch (e) {}
    var yt = /^[\w-]{11}$/.test(String(v.id || "")) && /youtube\.com/.test(String(v.url || "")) ? v.id : "";
    var data = yt ? ' data-yt="' + esc(yt) + '" data-yt-title="' + esc(v.title) + '" data-yt-author="' + esc(v.author) + '" data-yt-url="' + esc(v.url) + '"' + (v.short ? ' data-yt-short="1"' : "") : "";
    var lbl = pick("Odtwórz na stronie: ", "Play on this page: ") + esc(v.title);
    var thumb = !yt ? '<a class="sib-play" href="' + esc(v.url) + '" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">▶</a>'
      : (S.st.thumbs && pv.thumbs !== false) ? '<button type="button" class="sib-vthumb"' + data + ' aria-label="' + lbl + '"><img loading="lazy" decoding="async" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility=\'hidden\'" src="https://i.ytimg.com/vi/' + esc(yt) + '/mqdefault.jpg"><span class="sib-vplay" aria-hidden="true">▶</span></button>'
      : '<button type="button" class="sib-play"' + data + ' aria-label="' + lbl + '">▶</button>';
    return '<div class="sib-vid">' + thumb +
      '<div><div class="sib-small"><b>' + esc(v.author) + "</b> · " + ago(v.published) + (v.short ? ' · <span class="sib-tag">short</span>' : "") + (isNew ? ' · <span class="sib-tag sib-tag-or">' + pick("nowy", "new") + "</span>" : "") + "</div>" +
      (yt ? '<button type="button" class="sib-vt sib-vt-btn"' + data + ">" + esc(v.title) + "</button>" : '<a class="sib-vt" href="' + esc(v.url) + '" target="_blank" rel="noopener">' + esc(v.title) + "</a>") +
      (v.levels && v.levels.length ? '<div class="sib-small">' + pick("Poziomy cen w tytule: ", "Price levels in title: ") + v.levels.map(function (l) { return "$" + nf(l); }).join(", ") + "</div>" : "") +
      '<div class="sib-small"><a href="' + esc(v.url) + '" target="_blank" rel="noopener">' + pick("Otwórz na YouTube ↗", "Open on YouTube ↗") + "</a></div></div></div>";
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
      if (b.dataset.xt) { exTab = b.dataset.xt; exQ = ""; renderExperts(); return; }
      if (b.dataset.fol) { fol.push(b.dataset.fol); U.follow = fol; saveU(); renderExperts(); var nx = experts().filter(function (x) { return x.key === b.dataset.fol; })[0]; toast((nx ? nx.name : "") + pick(" – dodano do obserwowanych. Nowe filmy pojawią się w zakładce Obserwowani.", " – added to followed. Their videos will appear under Following.")); }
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
    var st = S.stat || {}, sig = (st.c18_signals && st.c18_signals.rows) || [], hist = (st.c18_hist && st.c18_hist.rows) || [], ex = (st.c18_experts && st.c18_experts.rows) || [];
    var mrow = function (id, label, f) { var x = m[id]; var stale = x && (Date.now() - Date.parse(x.date)) / DAY > 45; return "<div><dt>" + label + "</dt><dd>" + (x ? f(x.value) + ' <span class="sib-small">' + dfmt(x.date) + (stale ? ' · <span class="sib-warn">' + pick("nieaktualne", "stale") + "</span>" : "") + (x.source && /^https?:/.test(x.source) ? " · " + link(x.source) : "") + "</span>" : '<span class="sib-muted">' + t("nodata") + "</span>") + "</dd></div>"; };
    var cls = { green: "met", orange: "near", red: "notmet" };
    $("#sib-macro").innerHTML =
      '<div class="sib-grid2"><div class="sib-card"><h3 class="sib-h3">' + pick("Najważniejsze odczyty", "Key readings") + '</h3><dl class="sib-dl">' +
      mrow("fedTrend", term("liquidity", pick("Kierunek stóp Fed", "Fed rate direction")), function (v) { return v > 0 ? pick("podwyżki", "hikes") : v < 0 ? pick("obniżki", "cuts") : pick("bez zmian", "on hold"); }) +
      mrow("cpi", pick("Inflacja CPI w USA", "US CPI inflation"), function (v) { return nf(v, 1) + "%"; }) +
      mrow("strategyAvgCost", pick("Strategy: średni koszt BTC", "Strategy: avg BTC cost"), function (v) { return money(v); }) +
      "</dl></div>" +
      '<div class="sib-card"><h3 class="sib-h3">' + term("cycle18", pick("Cykl 18-letni – sygnały", "18-year cycle – signals")) + "</h3>" + '<ul class="sib-conds">' + sig.map(function (r) { return '<li><span class="sib-st sib-st-' + (cls[r.status] || "unknown") + '">' + esc(r.status_label) + "</span><div><b>" + esc(r.name) + '</b><div class="sib-small">' + esc(r.current) + " · " + esc(r.date) + " · " + link(r.source) + "</div></div></li>"; }).join("") + "</ul>" +
      '<p class="sib-small">' + pick("Statusy z ręcznej oceny (12.2026). Teoria Freda Harrisona opiera się na kilku obserwacjach (1973–75, 1989–91, 2007–09). Brak danych potwierdzających kryzys = brak wniosku o kryzysie.", "Statuses from manual review (12.2026). Fred Harrison's theory rests on a few observations (1973–75, 1989–91, 2007–09). No confirming data = no crisis conclusion.") + "</p></div></div>" +
      '<details class="sib-more"><summary>' + pick("Historia kryzysów i opinie autorów", "Crisis history and authors' views") + '</summary><div class="sib-card"><div class="sib-scroll"><table class="sib-table"><thead><tr><th>' + pick("Szczyt", "Peak") + "</th><th>" + pick("Kryzys", "Crisis") + "</th><th>S&amp;P 500</th><th>BTC</th></tr></thead><tbody>" + hist.map(function (r) { return '<tr class="' + (r.id === "2026" ? "cur" : "") + '"><td>' + esc(r.peak) + "</td><td>" + esc(r.label) + "</td><td>" + esc(r.spx) + "</td><td>" + esc(r.btc) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      ex.map(function (r) { return '<div class="sib-note-i"><b>' + esc(r.who) + '</b><div class="sib-small">' + pick("Szczyt: ", "Peak: ") + esc(r.peak) + " · " + pick("Kryzys: ", "Crisis: ") + esc(r.crisis) + "</div><div class=\"sib-small\">" + esc(r.detail) + " · " + link(r.src) + "</div></div>"; }).join("") + "</div></details>";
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

  /* ================= lista oczekujących ================= */
  async function getJSON(url, ms) {
    var c = new AbortController(), to = setTimeout(function () { c.abort(); }, ms || 12000);
    try { var r = await fetch(url, { signal: c.signal, credentials: "same-origin" }); var j = await r.json(); if (!r.ok) throw new Error(j && j.message || r.status); return j; } finally { clearTimeout(to); }
  }
  /* Wersja statyczna (GitHub Pages) zapisująca na liście we wtyczce WordPress: CFG.wlApi = "https://domena/wp-json/sib/v1/" */
  var wlStamp = null;
  function wlGetStamp() { if (!wlStamp) wlStamp = fetch(CFG.wlApi + "stamp", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) { return j.stamp || ""; }).catch(function () { wlStamp = null; return ""; }); return wlStamp; }
  async function wlRemote(f, em, msg, btn) {
    btn.disabled = true; say(msg, t("wl_sending"), "");
    try {
      var st = await wlGetStamp();
      var r = await fetch(CFG.wlApi + "subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: em, consent: true, lang: L(), website: f.elements.website.value, stamp: st, src: "home" }) });
      var j = await r.json(); say(msg, j.message || t("wl_fail"), r.ok ? "ok" : "warn");
      if (r.ok) { f.reset(); f.elements.lang.value = L(); } wlStamp = null;
    } catch (er) { say(msg, t("wl_fail"), "warn"); }
    finally { btn.disabled = false; }
  }
  function wlEvents() {
    $$("[data-wl]").forEach(function (f) {
      if (STATIC && CFG.wlApi) f.addEventListener("focusin", wlGetStamp, { once: true });
      f.addEventListener("submit", async function (e) {
        e.preventDefault();
        var msg = f.querySelector(".sib-msg"), btn = f.querySelector("button[type=submit]"), em = f.elements.email.value.trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(em)) return say(msg, t("wl_bad"), "warn");
        if (!f.elements.consent.checked) return say(msg, t("wl_consent"), "warn");
        if (STATIC && CFG.wlApi) return wlRemote(f, em, msg, btn);
        if (STATIC && window.SIB_FEEDBACK && SIB_FEEDBACK.waitlist) {
          btn.disabled = true; say(msg, t("wl_sending"), "");
          var ct = (f.querySelector("[data-t=consent]") || {}).textContent || "";
          return SIB_FEEDBACK.send("waitlist", { email: em, consent: true, consentText: ct.trim().slice(0, 400), hp: f.elements.website.value }).then(function (j) {
            if (!j || j.ok !== true) throw { code: (j && j.error) || "bad_response" };
            say(msg, j.status === "already" ? pick("Ten adres jest już na liście. Dziękujemy!", "This address is already on the list. Thank you!") : pick("Zapisano. Napiszemy tylko o starcie aplikacji.", "Saved. We will only write about the app launch."), "ok"); f.reset(); f.elements.lang.value = L();
            SIB_FEEDBACK.track("waitlist_ok");
          }).catch(function (e2) { say(msg, e2 && e2.code === "bad_email" ? t("wl_bad") : t("wl_fail"), "warn"); }).then(function () { btn.disabled = false; });
        }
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
  var GN = 7;
  function openGuide(start) { g = typeof start === "number" && start < GN ? start : 0; $("#sib-first").hidden = true; G = { lang: L(), cur: U.cur, exp: U.exp, bought: U.bought, budget: U.budget, goal: U.goal, follow: follow().slice() }; drawGuide(); openModal("#sib-guide"); }
  function closeGuide(done) {
    if (done) { Object.assign(U, { exp: G.exp, bought: G.bought, budget: G.budget, goal: G.goal, follow: G.follow }); }
    if (done) { U.onboarded = true; U.gstep = 0; } else if (!U.onboarded) { U.gstep = g; }
    saveU(); closeModal("#sib-guide"); renderAll(); showHints(); showFirst();
    if (done) setTimeout(function () { tourStep(0); }, 250);
  }
  function choice(key, opts) { return '<div class="sib-choice">' + opts.map(function (o) { return '<button type="button" data-g="' + key + '" data-v="' + o[0] + '" class="' + (G[key] === o[0] ? "on" : "") + '">' + esc(o[1]) + "</button>"; }).join("") + "</div>"; }
  function drawGuide() {
    $("#sib-g-bar").style.width = ((g + 1) / GN * 100) + "%";
    $("#sib-g-back").style.visibility = g ? "visible" : "hidden";
    var b = $("#sib-g-body"), next = $("#sib-g-next"), step = '<div class="sib-small">' + pick("Krok ", "Step ") + (g + 1) + pick(" z ", " of ") + GN + "</div>";
    next.textContent = g === GN - 1 ? t("done") : t("next");
    if (g === 0) b.innerHTML = step + '<h2 id="sib-g-title" class="sib-h2">' + pick("Witaj! Język i waluta", "Welcome! Language and currency") + '</h2><p class="sib-plain">' + pick("Ta strona nie mówi, co masz zrobić. Pomaga zrozumieć rynek. Odpowiedzi zapiszą się tylko w tej przeglądarce.", "This site does not tell you what to do. It helps you understand the market. Answers are saved only in this browser.") + "</p>" + choice("lang", [["pl", "Polski"], ["en", "English"]]) + choice("cur", [["PLN", "PLN"], ["USD", "USD"], ["EUR", "EUR"]]);
    if (g === 1) b.innerHTML = step + '<h2 id="sib-g-title" class="sib-h2">' + pick("Jakie masz doświadczenie?", "What is your experience?") + "</h2>" + choice("exp", [["new", pick("Dopiero zaczynam", "Just starting")], ["some", pick("Trochę wiem", "I know a bit")], ["adv", pick("Znam wskaźniki on-chain", "I know on-chain metrics")]]);
    if (g === 2) b.innerHTML = step + '<h2 id="sib-g-title" class="sib-h2">' + pick("Czy masz już kryptowaluty?", "Have you bought crypto before?") + "</h2>" + choice("bought", [["yes", pick("Tak – dodam transakcje w portfelu", "Yes – I will add transactions")], ["no", pick("Nie – zacznę od pustego portfela", "No – start with an empty portfolio")]]) +
      '<label class="sib-inline">' + pick("Budżet (opcjonalnie, ", "Budget (optional, ") + esc(G.cur) + ')<input data-gb inputmode="decimal" value="' + (G.budget || "") + '"></label><p class="sib-small">' + pick("Zasada: inwestuj tylko kwotę, której utratę zniesiesz. Transakcje (monety, ilości, ceny, daty) możesz dodać później.", "Rule: only invest what you can afford to lose. Transactions (coins, amounts, prices, dates) can be added later.") + "</p>";
    if (g === 3) b.innerHTML = step + '<h2 id="sib-g-title" class="sib-h2">' + pick("Twoje monety", "Your coins") + "</h2>" + (G.bought !== "yes" ? '<p class="sib-plain">' + pick("Zaczynasz z pustym portfelem – to w porządku. Transakcje dodasz w każdej chwili w sekcji Portfel.", "You start with an empty portfolio – that is fine. You can add transactions any time in the Portfolio section.") + "</p>" :
      '<p class="sib-small">' + pick("Dodaj posiadane monety: ilość, cenę zakupu i datę. Możesz to też zrobić później.", "Add the coins you hold: amount, purchase price and date. You can also do it later.") + "</p>" +
      (U.tx.length ? '<ul class="sib-why">' + U.tx.map(function (x) { return "<li>" + nf(x.qty, x.qty < 1 ? 6 : 4) + " " + esc(x.asset) + " · " + nf(x.price, 2) + " " + esc(x.cur) + " · " + esc(x.date) + "</li>"; }).join("") + "</ul>" : "") +
      '<div class="sib-fields sib-gtx"><label>' + pick("Moneta", "Coin") + '<input data-gt="asset" value="BTC" maxlength="10"></label><label>' + pick("Ilość", "Amount") + '<input data-gt="qty" inputmode="decimal" placeholder="0,01"></label><label>' + pick("Cena za 1", "Price per 1") + '<input data-gt="price" inputmode="decimal"></label><label>' + pick("Waluta", "Currency") + '<select data-gt="cur">' + ["PLN", "USD", "EUR"].map(function (c) { return "<option" + (c === G.cur ? " selected" : "") + ">" + c + "</option>"; }).join("") + '</select></label><label>' + pick("Data zakupu", "Purchase date") + '<input type="date" data-gt="date" value="' + new Date().toISOString().slice(0, 10) + '" max="' + new Date().toISOString().slice(0, 10) + '"></label></div><div class="sib-row-btns"><button type="button" class="sib-btn sib-ghost" data-gadd>' + pick("Dodaj do portfela", "Add to portfolio") + '</button><span class="sib-msg" id="sib-gmsg" role="status"></span></div>');
    if (g === 4) b.innerHTML = step + '<h2 id="sib-g-title" class="sib-h2">' + pick("Jaki masz cel?", "What is your goal?") + "</h2>" + choice("goal", [["learn", pick("Chcę zrozumieć rynek", "Understand the market")], ["first", pick("Planuję pierwszy zakup", "Plan my first purchase")], ["long", pick("Inwestuję długoterminowo", "Invest long term")], ["organize", pick("Chcę uporządkować portfel", "Organise my portfolio")]]);
    if (g === 5) b.innerHTML = step + '<h2 id="sib-g-title" class="sib-h2">' + pick("Kogo chcesz obserwować?", "Whom do you want to follow?") + '</h2><p class="sib-small">' + pick("Nie musisz nikogo wybierać. Eksperci często się nie zgadzają – kilka różnych podejść daje pełniejszy obraz.", "You do not have to pick anyone. Experts often disagree – several approaches give a fuller picture.") + '</p><div class="sib-gex">' +
      experts().map(function (e) { var on = G.follow.indexOf(e.key) >= 0; return '<label class="' + (on ? "on" : "") + '"><input type="checkbox" data-ge="' + esc(e.key) + '"' + (on ? " checked" : "") + "> <b>" + esc(e.name) + '</b> <span class="sib-tag">' + esc(String(e.lang).toUpperCase()) + "</span>" + (e.recommended ? ' <span class="sib-tag sib-tag-or">' + pick("polecany", "suggested") + "</span>" : "") + "</label>"; }).join("") + "</div>";
    if (g === 6) b.innerHTML = step + '<h2 id="sib-g-title" class="sib-h2">' + pick("Gotowe!", "All set!") + '</h2><ol class="sib-why"><li>' + pick("<b>Rynek</b>: cena, dwa wyniki 0–100 i warunki dołka/szczytu.", "<b>Market</b>: price, two 0–100 scores and bottom/top conditions.") + "</li><li>" + pick("<b>Mój portfel</b>: transakcje i wynik, tylko w przeglądarce.", "<b>My portfolio</b>: transactions and results, browser only.") + "</li><li>" + pick("<b>Moi eksperci</b>: filmy i stanowiska osób, które wybrałeś.", "<b>My experts</b>: videos and stances of people you chose.") + "</li><li>" + pick("<b>Akademia</b>: kliknij każde podkreślone pojęcie, by zobaczyć wyjaśnienie.", "<b>Academy</b>: tap any underlined term for an explanation.") + "</li></ol><p class=\"sib-small\">" + pick("Samouczek uruchomisz ponownie w stopce strony.", "Restart the tour from the page footer.") + "</p>";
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
    $("#sib-g-next").addEventListener("click", function () { if (g < GN - 1) { g++; U.gstep = g; saveU(); drawGuide(); } else closeGuide(true); });
    $("#sib-g-back").addEventListener("click", function () { if (g) { g--; U.gstep = g; saveU(); drawGuide(); } });
    $("#sib-g-body").addEventListener("click", async function (e) {
      if (!e.target.closest("[data-gadd]")) return;
      var v = function (k) { var i = $("[data-gt=" + k + "]"); return i ? i.value : ""; }, msg = $("#sib-gmsg");
      var x = { asset: String(v("asset")).toUpperCase().trim(), qty: num(v("qty")), price: num(v("price")), cur: v("cur"), fee: 0, date: v("date"), note: "", side: "buy" };
      if (!ASSET_RE.test(x.asset)) return say(msg, pick("Podaj symbol monety, np. BTC.", "Enter a coin symbol, e.g. BTC."), "warn");
      if (!(x.qty > 0) || !(x.price > 0)) return say(msg, pick("Ilość i cena muszą być większe od zera.", "Amount and price must be above zero."), "warn");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date) || x.date > new Date().toISOString().slice(0, 10)) return say(msg, pick("Podaj poprawną datę.", "Enter a valid date."), "warn");
      x.id = "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); x.fx = 1; x.fxDate = "";
      if (x.cur !== "USD") { say(msg, pick("Pobieram kurs NBP…", "Fetching NBP rate…"), ""); try { var r1 = await fxOn("USD", x.date), r2 = x.cur === "EUR" ? await fxOn("EUR", x.date) : null; x.fx = x.cur === "PLN" ? 1 / r1.mid : r2.mid / r1.mid; x.fxDate = r1.date; } catch (er) { x.fx = 1 / perUsd(x.cur); } }
      U.tx.push(x); saveU(); drawGuide(); say($("#sib-gmsg"), pick("Dodano. Możesz dodać kolejną monetę albo przejść dalej.", "Added. Add another coin or continue."), "ok");
    });
    $("#sib-g-skip").addEventListener("click", function () { closeGuide(false); });
  }
  function showHints() {
    var H = {
      rynek: U.exp === "new" ? pick("Zacznij od ceny i „Od szczytu”. Każde podkreślone pojęcie można kliknąć.", "Start with the price and “From the top”. Every underlined term is clickable.") : pick("Rozwiń „Pokaż szczegóły”, aby zobaczyć składniki wyników, progi i daty odczytów.", "Open “Show details” to see score components, thresholds and reading dates."),
      portfel: U.bought === "yes" ? pick("Dodaj swoje transakcje: moneta, ilość, cena, data. Sprzedaże zmniejszają saldo metodą średniego kosztu.", "Add your transactions: coin, amount, price, date. Sales reduce holdings using average cost.") : pick("Portfel jest pusty – to w porządku. Możesz ustawić budżet i dodać transakcje, gdy zaczniesz.", "The portfolio is empty – that is fine. Set a budget and add transactions when you start."),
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
    $("[data-set-lang]").textContent = t("lang_btn"); $("[data-set-lang]").setAttribute("aria-label", t("lang_btn") + (L() === "en" ? " – zmień język na polski" : " – switch language to English"));
    saveU();
  }

  /* ================= animacje i pomocnicze ================= */
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function setupReveal() {
    if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4 || navigator.deviceMemory && navigator.deviceMemory <= 2) root.classList.add("sib-lite");
    var cyc = document.getElementById("cykle");
    if (!("IntersectionObserver" in window)) { ensureCyc(); return; }
    new IntersectionObserver(function (es, o) { es.forEach(function (e) { if (e.isIntersecting) { ensureCyc(); o.disconnect(); } }); }, { rootMargin: "300px 0px" }).observe(cyc);
    if (REDUCED) return;
    root.classList.add("sib-js");
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px", threshold: 0.02 });
    $$(".sib-sec:not(.sib-hero)").forEach(function (sec) { var r = sec.getBoundingClientRect(); if (r.top < window.innerHeight) sec.classList.add("in"); else io.observe(sec); });
  }
  function flash(el) { if (!el || REDUCED) return; el.classList.remove("sib-flash"); void el.offsetWidth; el.classList.add("sib-flash"); }
  var toastT;
  function toast(txt) { var el = $("#sib-toast"); if (!el) return; el.textContent = txt; el.hidden = false; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove("on"); setTimeout(function () { el.hidden = true; }, 300); }, 3800); }
  function showFirst() {
    var el = $("#sib-first"); if (!el) return;
    if (U.onboarded || U.gdismiss) { el.hidden = true; return; }
    var resume = U.gstep > 0;
    el.innerHTML = '<div><b>' + (resume ? pick("Dokończ konfigurację", "Finish the setup") : pick("Pierwszy raz tutaj?", "First time here?")) + "</b><p>" + (resume ? pick("Konfiguracja zatrzymała się na kroku " + (U.gstep + 1) + " z " + GN + ".", "You stopped at step " + (U.gstep + 1) + " of " + GN + ".") : pick("Skonfiguruj stronę w minutę: język, waluta, doświadczenie, portfel i eksperci. Bez logowania i bez e-maila.", "Set up the site in a minute: language, currency, experience, portfolio and experts. No sign-up, no e-mail.")) + '</p></div><div class="sib-row-btns"><button type="button" class="sib-btn sib-btn-sm" data-first="go">' + (resume ? pick("Wznów", "Resume") : pick("Zaczynamy", "Let's start")) + '</button><button type="button" class="sib-btn sib-ghost sib-btn-sm" data-tour="start">' + pick("Oprowadź mnie", "Show me around") + '</button><button type="button" class="sib-btn sib-ghost sib-btn-sm" data-first="no">' + pick("Nie teraz", "Not now") + "</button></div>";
    el.hidden = false;
  }
  /* Oprowadzanie po stronie (metodologia 1.1). Krok: [sekcja, element do podświetlenia, tytuł PL, tytuł EN, tekst PL, tekst EN]. */
  var TOUR = [
    ["start", "#sib-verdict", "Odczyt na dziś", "Today's reading",
      "Na górze widzisz dwa wyniki od 0 do 100 i jedno zdanie podsumowania. „Atrakcyjność” mówi, czy cena jest nisko na tle historii. „Ryzyko” mówi, jak mocno rynek może jeszcze spaść. To nie jest porada ani szansa na wzrost w procentach.",
      "At the top you see two scores from 0 to 100 and a one-line summary. “Opportunity” says whether the price is low compared with history. “Risk” says how much further the market could fall. It is not advice or a percentage chance of a rise."],
    ["rynek", "#br-brief", "Twój Bitcoin w 60 sekund", "Your Bitcoin in 60 seconds",
      "Krótkie podsumowanie: co zmieniło się od wczoraj. Gdy nic ważnego się nie stało, piszemy to wprost. Powstaje z prostych reguł, bez AI.",
      "A short summary of what changed since yesterday. When nothing important happened, it says so. It is made from simple rules, not AI."],
    ["rynek", "#sib-keys", "Pięć najważniejszych odczytów", "The five key readings",
      "Strach i chciwość, spadek od szczytu, Puell Multiple, cena wobec średniej z 200 tygodni i ryzyko z gospodarki. Każde podkreślone słowo możesz kliknąć, żeby zobaczyć proste wyjaśnienie.",
      "Fear and greed, drop from the top, Puell Multiple, price vs the 200-week average and economic risk. Click any underlined word for a plain explanation."],
    ["rynek", "#sib-scores", "Skąd biorą się wyniki", "Where the scores come from",
      "Tu widać, z czego składa się każdy wynik i ile danych jest aktualnych. Gdy aktualnych danych jest za mało, wynik się nie pokazuje. Pełny opis jest w stopce pod „Jak liczymy?”.",
      "Here you see what each score is made of and how much data is fresh. If too little data is fresh, the score is not shown. The full method is under “How we calculate” in the footer."],
    ["rynek", "#rh-hist", "Historia wyniku i faza rynku", "Score history and market phase",
      "Wykres pokazuje, jak zmieniał się wynik od 2018 roku. Pod nim jest faza rynku: od kiedy trwa, ile dni, jaka była wcześniej i co musiałoby się stać, żeby się zmieniła.",
      "The chart shows how the score changed since 2018. Below it is the market phase: since when, how many days, what came before and what would have to happen for it to change."],
    ["cykle", "#zegar", "Zegar cyklu", "Cycle clock",
      "Zegar pokazuje, ile dni minęło od ostatniego halvingu i w której części typowego cyklu jesteśmy. Niżej porównasz obecny cykl z poprzednimi. Pomarańczowa linia to dzisiaj.",
      "The clock shows how many days have passed since the last halving and where we are in a typical cycle. Below you can compare this cycle with past ones. The orange line is today."],
    ["cykle", "#sib-holders", "Kto trzyma bitcoiny", "Who holds bitcoin",
      "Pierścień pokazuje, ile bitcoinów mają fundusze ETF, spółki, państwa i firmy prywatne, a ile przepadło na zawsze. Reszta to „ulica”, czyli zwykli ludzie, ale też giełdy i duzi gracze. Liczby są przybliżone i aktualizujemy je raz w miesiącu.",
      "The ring shows how much bitcoin ETFs, companies, governments and private firms hold, and how much is lost forever. The rest is “the street”: ordinary people, but also exchanges and large holders. The numbers are approximate and updated monthly."],
    ["sygnaly", null, "Dołek czy szczyt?", "Bottom or top?",
      "Dwie listy warunków, które w przeszłości pojawiały się przy dołkach i przy szczytach. Zielony znaczek oznacza, że warunek jest dziś spełniony. Im więcej zielonych po jednej stronie, tym bardziej dziś przypomina tamte chwile.",
      "Two checklists of conditions seen near past bottoms and tops. A green mark means the condition is met today. The more green on one side, the more today resembles those moments."],
    ["makro", "#ev-cal", "Gospodarka i kalendarz", "Economy and calendar",
      "Stopy procentowe w USA i inflacja wpływają na cały rynek. W kalendarzu są najbliższe ważne daty (decyzje Fed, dane o inflacji i zatrudnieniu) w polskim czasie.",
      "US interest rates and inflation affect the whole market. The calendar lists the next important dates (Fed decisions, inflation and jobs data) in Polish time."],
    ["eksperci", null, "Moi eksperci", "My experts",
      "Najnowsze filmy osób, które obserwujesz. Sam wybierasz, kogo widzisz. Opinie ekspertów nie wpływają na wyniki 0–100.",
      "The latest videos from people you follow. You choose whom you see. Expert opinions do not affect the 0–100 scores."],
    ["aktualnosci", null, "Aktualności i bezpieczeństwo", "News and security",
      "Nagłówki o Bitcoinie, gospodarce i bezpieczeństwie, z linkiem do oryginału. Możesz filtrować tematy i wybrać źródła.",
      "Headlines about Bitcoin, the economy and security, with a link to the original. You can filter topics and pick sources."],
    ["akademia", null, "Zrozum Bitcoin", "Understand Bitcoin",
      "Słownik pojęć i odpowiedzi na częste pytania, bez żargonu. Zajrzyj tu, jeśli coś na stronie jest niejasne.",
      "A glossary and answers to common questions, without jargon. Look here if something on the page is unclear."],
    ["portfel", null, "Mój portfel", "My portfolio",
      "Wpisz swoje zakupy, a zobaczysz średni koszt i wynik. Dane zostają tylko w tej przeglądarce. Nie ma kont i nic nie trafia na serwer, więc zrób eksport, zanim wyczyścisz przeglądarkę.",
      "Enter your purchases to see your average cost and result. The data stays only in this browser. There are no accounts and nothing goes to a server, so export before clearing your browser."],
    ["zapis", null, "Aplikacja i Premium", "App and Premium",
      "Wszystko na stronie jest darmowe. Premium (alerty, plan zakupów i sprzedaży, PIT-38) jest w przygotowaniu i nic teraz nie sprzedajemy. Możesz zostawić e-mail, a damy znać o starcie.",
      "Everything on the site is free. Premium (alerts, buying and selling plan, PIT-38) is in preparation and nothing is on sale now. You can leave your e-mail and we will tell you when it starts."],
    ["stopka", ".sib-foot", "Stopka: dane, metoda, opinia", "Footer: data, method, feedback",
      "Na dole sprawdzisz, skąd są dane i jak są świeże (Status danych), przeczytasz „Jak liczymy?” i przekażesz nam opinię. Stąd też uruchomisz to oprowadzanie ponownie.",
      "At the bottom you can check where the data comes from and how fresh it is (Data status), read “How we calculate” and send us feedback. You can also restart this tour from here."]
  ];
  var tourI = -1;
  function tourStep(i) {
    var el = $("#sib-tour"); $$(".sib-tour-on").forEach(function (x) { x.classList.remove("sib-tour-on"); });
    if (i < 0 || i >= TOUR.length) { el.hidden = true; tourI = -1; return; }
    tourI = i; var st = TOUR[i], en = L() === "en";
    var sec = st[0] === "stopka" ? document.querySelector(".sib-foot") : document.getElementById(st[0]);
    if (!sec) { el.hidden = true; tourI = -1; return; }
    sec.classList.add("in");
    var tg = (st[1] && document.querySelector(st[1])) || sec.querySelector(".sib-sec-head") || sec; tg.classList.add("sib-tour-on");
    var top = tg.getBoundingClientRect().top + window.pageYOffset - 90;
    window.scrollTo({ top: Math.max(0, top), behavior: REDUCED ? "auto" : "smooth" });
    el.innerHTML = '<div class="sib-small">' + pick("Jak korzystać ze strony · ", "How to use the site · ") + (i + 1) + " / " + TOUR.length + "</div><b>" + esc(en ? st[3] : st[2]) + "</b><p>" + esc(en ? st[5] : st[4]) + '</p><div class="sib-row-btns"><button type="button" class="sib-btn sib-btn-sm" data-tour="next">' + (i === TOUR.length - 1 ? pick("Koniec", "Finish") : t("next")) + "</button>" + (i > 0 ? '<button type="button" class="sib-btn sib-ghost sib-btn-sm" data-tour="prev">' + pick("Wstecz", "Back") + "</button>" : "") + '<button type="button" class="sib-link" data-tour="end">' + pick("Zakończ", "End tour") + "</button></div>";
    el.hidden = false;
  }

  /* ================= aktualności i bezpieczeństwo ================= */
  /* Dane: news.json budowany co godzinę (GitHub Actions / cron hostingu) z publicznych kanałów RSS wydawców.
     Pokazujemy tylko nagłówek, wydawcę, datę, krótki opis i link do oryginału. Preferencje wyłącznie w localStorage. */
  var NW = { d: null, err: false, loading: false, shown: 6, cat: "all", view: "feed", custom: {}, srcOpen: false };
  var NCAT = [["all", "Wszystkie", "All"], ["mkt", "Bitcoin i rynek", "Bitcoin & market"], ["sec", "Bezpieczeństwo", "Security"], ["macro", "Gospodarka i makroekonomia", "Economy & macro"], ["reg", "Regulacje", "Regulation"], ["tech", "Technologia", "Technology"], ["inst", "Adopcja instytucjonalna", "Institutional adoption"], ["edu", "Edukacja", "Education"]];
  var NTYPE = { analysis: ["Analiza", "Analysis"], opinion: ["Opinia", "Opinion"], spons: ["Sponsorowane", "Sponsored"] };
  var NGRP = [["main", "Główne serwisy zagraniczne", "Main international outlets"], ["extra", "Dodatkowe serwisy zagraniczne", "More international outlets"], ["pl", "Serwisy polskie", "Polish outlets"], ["sec", "Bezpieczeństwo i komunikaty oficjalne", "Security & official notices"], ["custom", "Twoje kanały RSS", "Your RSS feeds"]];
  var NST = { active: ["Aktywny", "Active"], resolved: ["Rozwiązany", "Resolved"], unconfirmed: ["Niepotwierdzony", "Unconfirmed"] };
  function nu() { if (!U.news || typeof U.news !== "object") U.news = {}; var n = U.news; n.pref = n.pref || []; n.saved = n.saved || []; n.custom = n.custom || []; n.lang = n.lang || "all"; n.sort = n.sort || "imp"; return n; }
  function nSrc() { return (NW.d && NW.d.sources) || []; }
  function nSrcMap() { var m = {}; nSrc().forEach(function (s) { m[s.id] = s; }); nu().custom.forEach(function (c) { m["c:" + c.id] = { id: "c:" + c.id, name: c.title || c.host, site: c.url, lang: "?", group: "custom" }; }); return m; }
  function nFollow() { var n = nu(); return n.fol || nSrc().filter(function (s) { return s.default; }).map(function (s) { return s.id; }); }
  function nWhen(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString(loc(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
  function nScore(it) {
    var w = it.w || {}, age = Math.max(0, (Date.now() - Date.parse(it.p)) / 3600e3);
    var c = { fresh: Math.round(30 * Math.pow(0.5, age / 12)), btc: w.btc || 0, src: w.src || 0, sec: w.sec || 0, cov: Math.min(10, 4 * ((it.n || 1) - 1)), typ: w.typ || 0, pref: nu().pref.indexOf(it.s) >= 0 ? 10 : 0 };
    c.total = Math.max(0, c.fresh + c.btc + c.src + c.sec + c.cov + c.typ + c.pref);
    return c;
  }
  function nCustomItems() { var out = []; nu().custom.forEach(function (c) { var f = NW.custom[c.id]; if (f && f.items) out = out.concat(f.items); }); return out; }
  function nVisible() {
    var n = nu(), fol = nFollow(), lang = n.lang;
    var all = ((NW.d && NW.d.items) || []).filter(function (it) { return fol.indexOf(it.s) >= 0; }).concat(nCustomItems());
    all = all.filter(function (it) { return (lang === "all" || it.l === lang) && (NW.cat === "all" || it.c === NW.cat) && (n.spons || it.y !== "spons"); });
    /* ten sam temat u kilku wydawców → jedna karta (najważniejsza), pozostałe jako „opisały też” */
    var groups = {}, order = [];
    all.forEach(function (it) { it._s = nScore(it); var k = it.k || it.id; if (!groups[k]) { groups[k] = []; order.push(k); } groups[k].push(it); });
    var list = order.map(function (k) { var g = groups[k].sort(function (a, b) { return b._s.total - a._s.total; }); var top = g[0]; top._also = g.slice(1); return top; });
    list.sort(n.sort === "date" ? function (a, b) { return Date.parse(b.p) - Date.parse(a.p); } : function (a, b) { return b._s.total - a._s.total || Date.parse(b.p) - Date.parse(a.p); });
    return list;
  }
  function nIsSaved(id) { return nu().saved.some(function (x) { return x.id === id; }); }
  function nCard(it, i, sm) {
    var s = sm[it.s] || { name: it.sn || it.s }, sc = it._s || nScore(it), cat = NCAT.filter(function (c) { return c[0] === it.c; })[0] || NCAT[1], ty = NTYPE[it.y];
    var saved = nIsSaved(it.id), lab = function (a) { return a[L() === "en" ? 2 : 1]; };
    var why = pick("świeżość ", "recency ") + sc.fresh + " · " + pick("związek z Bitcoinem ", "Bitcoin relevance ") + sc.btc + " · " + pick("typ źródła ", "source type ") + sc.src + " · " + pick("bezpieczeństwo ", "security ") + sc.sec + " · " + pick("niezależne źródła ", "independent sources ") + sc.cov + (sc.typ ? " · " + pick("rodzaj treści ", "content type ") + sc.typ : "") + (sc.pref ? " · " + pick("Twoje preferencje ", "your preferences ") + sc.pref : "");
    return '<article class="sib-nc' + (it.c === "sec" ? " sib-nc-sec" : "") + '" style="--i:' + (i % 6) + '">' +
      '<div class="sib-nc-top"><span class="sib-nc-pub"><i aria-hidden="true">' + esc((s.name || "?").charAt(0)) + "</i>" + esc(s.name) + '</span><span class="sib-tag">' + esc(String(it.l || "").toUpperCase()) + "</span></div>" +
      '<h3 class="sib-nc-t"><a href="' + esc(it.u) + '" target="_blank" rel="noopener noreferrer nofollow">' + esc(it.t) + "</a></h3>" +
      '<div class="sib-small"><time datetime="' + esc(it.p) + '">' + esc(nWhen(it.p)) + "</time> · " + ago(it.p) + (it.old ? " · " + pick("z ostatniego udanego pobrania", "from last successful fetch") : "") + "</div>" +
      (it.d ? '<p class="sib-nc-d">' + esc(it.d) + "</p>" : "") +
      '<div class="sib-nc-tags"><span class="sib-tag sib-cat-' + esc(it.c) + '">' + esc(lab(cat)) + "</span>" + (ty ? '<span class="sib-tag sib-ty-' + it.y + '">' + esc(ty[L() === "en" ? 1 : 0]) + "</span>" : "") + ((it.n || 1) > 1 ? '<span class="sib-tag" title="' + esc(pick("Liczba wydawców, którzy opisali to samo zdarzenie. To waga tematu, nie dowód prawdziwości.", "Number of publishers covering the same event. It shows weight, not proof of truth.")) + '">' + pick("źródła: ", "sources: ") + it.n + "</span>" : "") + "</div>" +
      (it._also && it._also.length ? '<div class="sib-small sib-nc-also">' + pick("Opisali też: ", "Also covered by: ") + it._also.slice(0, 4).map(function (a) { return '<a href="' + esc(a.u) + '" target="_blank" rel="noopener noreferrer nofollow">' + esc((sm[a.s] || {}).name || a.s) + "</a>"; }).join(", ") + "</div>" : "") +
      '<div class="sib-nc-act"><a class="sib-btn sib-btn-sm" href="' + esc(it.u) + '" target="_blank" rel="noopener noreferrer nofollow">' + pick("Czytaj artykuł", "Read article") + ' <span aria-hidden="true">↗</span></a>' +
      '<button type="button" class="sib-icon sib-nsave' + (saved ? " on" : "") + '" data-nsave="' + esc(it.id) + '" aria-pressed="' + saved + '" aria-label="' + (saved ? pick("Usuń z zapisanych", "Remove from saved") : pick("Zapisz na później", "Save for later")) + '" title="' + (saved ? pick("Usuń z zapisanych", "Remove from saved") : pick("Zapisz na później", "Save for later")) + '">' + (saved ? "★" : "☆") + "</button>" +
      (sm ? '<details class="sib-nc-why"><summary>' + pick("Ważność ", "Importance ") + sc.total + "</summary><p>" + esc(why) + "</p></details>" : "") + "</div></article>";
  }
  function nAlerts() {
    var a = ((NW.d && NW.d.alerts) || []).filter(function (x) { return x.status === "active" || x.status === "unconfirmed" || (Date.now() - Date.parse(x.updated || x.published)) < 45 * DAY; });
    var rank = { active: 0, unconfirmed: 1, resolved: 2 };
    a.sort(function (x, y) { return rank[x.status] - rank[y.status] || Date.parse(y.updated || y.published) - Date.parse(x.updated || x.published); });
    var safe = '<p class="sib-nal-safe">' + pick("Nigdy nie prosimy o seed phrase (frazę odzyskiwania), klucze prywatne ani dane logowania do giełdy – i nikt uczciwy o to nie prosi. Listę podmiotów, przed którymi ostrzega KNF, znajdziesz ", "We never ask for your seed phrase, private keys or exchange login – and no honest party does. Warnings issued by the Polish regulator (KNF) are ") + '<a href="https://www.knf.gov.pl/dla_konsumenta/ostrzezenia_publiczne" target="_blank" rel="noopener noreferrer">' + pick("na stronie KNF", "on the KNF site") + "</a>" + pick(", a podejrzane strony i SMS-y zgłaszaj na ", "; report suspicious sites and texts at ") + '<a href="https://incydent.cert.pl" target="_blank" rel="noopener noreferrer">incydent.cert.pl</a>.</p>';
    var full = function (x) {
      return '<div class="sib-nal sib-nal-' + esc(x.status) + '" role="note"><div class="sib-nal-h"><span class="sib-nal-st">' + esc((NST[x.status] || NST.unconfirmed)[L() === "en" ? 1 : 0]) + "</span><b>" + esc(x.title) + "</b></div>" +
        '<dl class="sib-nal-dl"><dt>' + pick("Opublikowano", "Published") + "</dt><dd>" + esc(dfmt(x.published)) + (x.updated && x.updated !== x.published ? " · " + pick("aktualizacja ", "updated ") + esc(dfmt(x.updated)) : "") + "</dd>" +
        "<dt>" + pick("Kogo dotyczy", "Who is affected") + "</dt><dd>" + esc(L() === "en" ? x.who_en : x.who_pl) + "</dd>" +
        "<dt>" + pick("Bezpieczne działania (wg źródła)", "Safe actions (per source)") + "</dt><dd>" + esc(L() === "en" ? x.do_en : x.do_pl) + "</dd>" +
        "<dt>" + pick("Źródło oficjalne", "Official source") + '</dt><dd><a href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">' + esc(x.src_name || pick("komunikat", "notice")) + " ↗</a></dd></dl></div>";
    };
    var open = a.filter(function (x) { return x.status !== "resolved"; }), done = a.filter(function (x) { return x.status === "resolved"; });
    var doneHtml = done.length ? '<details class="sib-nal-done"><summary>' + pick("Rozwiązane w ostatnich 45 dniach", "Resolved in the last 45 days") + " (" + done.length + ")</summary>" + done.map(full).join("") + "</details>" : "";
    if (!open.length) return '<div class="sib-nal sib-nal-none"><div class="sib-nal-h"><span class="sib-nal-dot" aria-hidden="true"></span><b>' + pick("Brak aktywnych alertów z oficjalnych źródeł", "No active alerts from official sources") + "</b></div>" + safe + doneHtml + "</div>";
    return '<div class="sib-nal-list">' + open.slice(0, 3).map(full).join("") + "</div>" + doneHtml + safe;
  }
  function nSources() {
    var fol = nFollow(), n = nu(), all = nSrc();
    var tag = function (s) { return s.status === "ok" ? ["auto", pick("automatycznie (RSS)", "automatic (RSS)")] : s.status === "link" ? ["link", pick("tylko odnośnik", "link only")] : s.status === "robots" ? ["link", pick("tylko odnośnik – wydawca nie zezwala", "link only – publisher disallows")] : s.auto ? ["error", pick("chwilowy błąd – pokazujemy ostatnie dane", "temporary error – showing last data")] : ["error", pick("kanał RSS nie działa – tylko odnośnik", "RSS not working – link only")]; };
    var row = function (s) {
      var on = fol.indexOf(s.id) >= 0, pr = n.pref.indexOf(s.id) >= 0, st = tag(s), can = s.status !== "link" && !(s.status !== "ok" && !s.auto);
      return '<li class="sib-nsrc' + (on ? " on" : "") + '"><div><b>' + esc(s.name) + '</b> <span class="sib-tag">' + esc(String(s.lang).toUpperCase()) + '</span> <span class="sib-tag sib-s-' + st[0] + '">' + esc(st[1]) + "</span>" + (s.last_ok && s.status !== "ok" && s.status !== "link" ? ' <span class="sib-small">' + pick("ostatnio: ", "last: ") + ago(s.last_ok) + "</span>" : "") + '<div class="sib-small"><a href="' + esc(s.site) + '" target="_blank" rel="noopener noreferrer">' + esc(String(s.site).replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")) + " ↗</a></div></div>" +
        '<div class="sib-nsrc-act">' + (can ? '<button type="button" class="sib-icon' + (pr ? " on" : "") + '" data-npref="' + esc(s.id) + '" aria-pressed="' + pr + '" title="' + pick("Preferowane: wyżej w kolejności „Najważniejsze”", "Preferred: ranked higher in “Most important”") + '" aria-label="' + pick("Preferowane źródło ", "Preferred source ") + esc(s.name) + '">' + (pr ? "♥" : "♡") + '</button><button type="button" class="sib-btn sib-btn-sm sib-ghost' + (on ? "" : " sib-nfolbtn") + '" data-nfol="' + esc(s.id) + '">' + (on ? pick("Usuń", "Remove") : pick("Obserwuj", "Follow")) + "</button>" : "") + "</div></li>";
    };
    var html = NGRP.slice(0, 4).map(function (g) { var l = all.filter(function (s) { return s.group === g[0]; }); return l.length ? '<div class="sib-ngrp"><h4>' + esc(g[L() === "en" ? 2 : 1]) + '</h4><ul class="sib-nsrc-l">' + l.map(row).join("") + "</ul></div>" : ""; }).join("");
    var cust = n.custom.map(function (c) { var f = NW.custom[c.id] || {}, st = f.items ? ["auto", pick("działa w tej przeglądarce", "works in this browser")] : f.err ? ["link", pick("tylko odnośnik", "link only")] : ["pending", pick("sprawdzam…", "checking…")]; return '<li class="sib-nsrc on"><div><b>' + esc(c.title || c.host) + '</b> <span class="sib-tag sib-s-' + st[0] + '">' + esc(st[1]) + '</span><div class="sib-small"><a href="' + esc(c.url) + '" target="_blank" rel="noopener noreferrer nofollow">' + esc(c.host) + " ↗</a>" + (f.err ? " · " + esc(f.err) : "") + '</div></div><div class="sib-nsrc-act"><button type="button" class="sib-btn sib-btn-sm sib-ghost" data-nrmc="' + esc(c.id) + '">' + pick("Usuń", "Remove") + "</button></div></li>"; }).join("");
    return '<div class="sib-card sib-nsrc-panel" id="sib-nsrc-panel"><div class="sib-row-btns sib-nsrc-top"><h3 class="sib-h3">' + pick("Twoje źródła", "Your sources") + " (" + fol.length + ')</h3><button type="button" class="sib-link" data-nreset>' + pick("Przywróć domyślne", "Restore defaults") + "</button></div>" +
      '<p class="sib-small">' + pick("„Obserwuj” dodaje wydawcę do listy, „Usuń” go ukrywa, ♡ oznacza źródło preferowane (wyżej w kolejności „Najważniejsze”). Źródła „tylko odnośnik” nie mają działającego darmowego kanału RSS albo wydawca nie pozwala go pobierać – możesz je otworzyć na ich stronie. Ustawienia zapisują się tylko w tej przeglądarce.", "“Follow” adds a publisher, “Remove” hides it, ♡ marks a preferred source (ranked higher in “Most important”). “Link only” sources have no working free RSS feed or the publisher does not allow fetching – open them on their site. Settings are stored only in this browser.") + "</p>" + html +
      '<div class="sib-ngrp"><h4>' + pick("Twoje kanały RSS", "Your RSS feeds") + "</h4>" + (cust ? '<ul class="sib-nsrc-l">' + cust + "</ul>" : "") +
      '<form id="sib-nadd" class="sib-wl-row" novalidate><input name="u" type="url" inputmode="url" placeholder="https://przyklad.pl/feed/" aria-label="' + pick("Adres kanału RSS", "RSS feed address") + '"><button class="sib-btn" type="submit">' + pick("Dodaj RSS", "Add RSS") + '</button></form><p class="sib-msg" id="sib-naddmsg" role="status"></p>' +
      '<p class="sib-small">' + pick("Kanał odczytuje Twoja przeglądarka – tylko adresy https, bez adresów lokalnych i prywatnych, do 2 MB, z tekstu usuwamy wszelki kod HTML. Część wydawców blokuje odczyt z przeglądarki – wtedy zapisujemy sam odnośnik.", "Your browser reads the feed – https only, no local or private addresses, up to 2 MB, all HTML is stripped from text. Some publishers block reading from a browser – then we save the link only.") + "</p></div></div>";
  }
  function renderNews() {
    var el = $("#sib-news"); if (!el) return;
    if (!NW.d) { el.innerHTML = NW.err ? '<p class="sib-warn">' + pick("Nie udało się wczytać aktualności. Spróbuj odświeżyć stronę za chwilę.", "Could not load news. Try refreshing in a moment.") + "</p>" : '<div class="sib-ngrid">' + [0, 1, 2].map(function () { return '<div class="sib-nc sib-nc-skel" aria-hidden="true"></div>'; }).join("") + "</div>"; return; }
    var n = nu(), sm = nSrcMap(), d = NW.d;
    var upd = d.updated ? Date.parse(d.updated) : 0, stale = !upd || Date.now() - upd > 3 * 3600e3;
    var seg = function (key, opts, cur) { return '<div class="sib-seg" role="group">' + opts.map(function (o) { return '<button type="button" data-' + key + '="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '" class="' + (cur === o[0] ? "on" : "") + '">' + esc(o[1]) + "</button>"; }).join("") + "</div>"; };
    var bar = '<div class="sib-nbar"><div class="sib-chips sib-ncats" role="group" aria-label="' + pick("Kategorie", "Categories") + '">' + NCAT.map(function (c) { return '<button type="button" class="sib-chip' + (NW.cat === c[0] && NW.view === "feed" ? " on" : "") + '" data-ncat="' + c[0] + '" aria-pressed="' + (NW.cat === c[0]) + '">' + esc(c[L() === "en" ? 2 : 1]) + "</button>"; }).join("") + "</div>" +
      '<div class="sib-nbar2">' + seg("nlang", [["all", pick("PL + EN", "PL + EN")], ["pl", pick("Polskie", "Polish")], ["en", pick("Angielskie", "English")]], n.lang) + seg("nsort", [["imp", pick("Najważniejsze", "Most important")], ["date", pick("Najnowsze", "Newest")]], n.sort) +
      '<span class="sib-nbar-r"><button type="button" class="sib-btn sib-btn-sm' + (NW.view === "saved" ? "" : " sib-ghost") + '" data-nview="saved" aria-pressed="' + (NW.view === "saved") + '">★ ' + pick("Zapisane", "Saved") + " (" + n.saved.length + ')</button><button type="button" class="sib-btn sib-btn-sm' + (NW.srcOpen ? "" : " sib-ghost") + '" data-nsrc aria-expanded="' + NW.srcOpen + '" aria-controls="sib-nsrc-panel">' + pick("Źródła", "Sources") + " (" + nFollow().length + ")</button></span></div></div>";
    var body;
    if (NW.view === "saved") {
      body = '<div class="sib-row-btns"><h3 class="sib-h3">' + pick("Zapisane na później", "Saved for later") + '</h3><button type="button" class="sib-link" data-nview="feed">← ' + pick("Wróć do aktualności", "Back to news") + "</button></div>" +
        (n.saved.length ? '<div class="sib-ngrid">' + n.saved.map(function (x, i) { return nCard(x, i, sm); }).join("") + "</div>" : '<p class="sib-muted">' + pick("Nic jeszcze nie zapisano. Kliknij ☆ przy artykule, aby wrócić do niego później. Zapisane zostają tylko w tej przeglądarce.", "Nothing saved yet. Click ☆ on an article to come back to it later. Saved items stay only in this browser.") + "</p>");
    } else {
      var list = nVisible(), shown = list.slice(0, NW.shown);
      body = (list.length ? '<div class="sib-ngrid">' + shown.map(function (x, i) { return nCard(x, i, sm); }).join("") + "</div>" : '<p class="sib-muted sib-nempty">' + (nFollow().length || n.custom.length ? pick("Brak artykułów dla tego wyboru w ostatnich " + (d.window_days || 14) + " dniach. Zmień kategorię lub język albo dodaj źródła.", "No articles for this selection in the last " + (d.window_days || 14) + " days. Change category or language, or add sources.") : pick("Nie obserwujesz żadnego źródła. Otwórz „Źródła” i wybierz wydawców.", "You follow no sources. Open “Sources” and pick publishers.")) + "</p>") +
        (list.length > NW.shown ? '<div class="sib-nmore"><button type="button" class="sib-btn sib-ghost" data-nmore>' + pick("Pokaż więcej", "Show more") + " (" + (list.length - NW.shown) + ")</button></div>" : "");
    }
    var nAuto = nSrc().filter(function (s) { return s.status === "ok"; }).length, nLink = nSrc().filter(function (s) { return s.status === "link" || s.status === "robots"; }).length;
    var foot = '<div class="sib-nfoot"><p class="sib-small' + (stale ? " sib-nstale" : "") + '">' + pick("Ostatnia udana aktualizacja: ", "Last successful update: ") + (upd ? esc(nWhen(d.updated)) + " (" + ago(d.updated) + ")" : "—") + (stale ? " · <b>" + pick("dane mogą być nieaktualne – pokazujemy ostatnie poprawnie pobrane wiadomości", "data may be stale – showing the last successfully fetched news") + "</b>" : "") + " · " + pick("źródła automatyczne: ", "automatic sources: ") + nAuto + pick(", tylko odnośnik: ", ", link only: ") + nLink + ".</p>" +
      '<details class="sib-more"><summary>' + pick("Jak wybieramy i układamy wiadomości?", "How do we pick and rank news?") + '</summary><div class="sib-card sib-plain">' + pick(
        "<p><b>Ważność</b> to suma punktów, bez płatnego AI: świeżość (do 30 pkt, po 12 godzinach połowa), bezpośredni związek z Bitcoinem (20 pkt, gdy jest w tytule), typ źródła (komunikat oficjalny 15, źródło techniczne 12, główne media 10, pozostałe 4–8), znaczenie dla bezpieczeństwa (do 15), liczba niezależnych wydawców opisujących to samo zdarzenie (do 10) oraz Twoje preferowane źródła (+10). Materiały sponsorowane −40, opinie −5. Przy każdej karcie możesz rozwinąć „Ważność”, aby zobaczyć wyliczenie.</p><p>Liczba publikacji pokazuje wagę tematu, <b>nie jest dowodem prawdziwości</b>. Oddzielamy wiadomości, analizy, opinie i treści sponsorowane (te ostatnie domyślnie ukryte). Odrzucamy wiadomości o altcoinach, memecoinach i NFT. Nagłówki <b>nie zmieniają</b> automatycznie wskaźników Opportunity i Risk na tej stronie.</p><p>Alerty bezpieczeństwa tworzymy tylko z komunikatów źródeł oficjalnych (Bitcoin Core, CERT Polska) lub po ręcznej weryfikacji – nigdy na podstawie samych słów „hack” czy „atak” w nagłówku.</p><p>Pokazujemy wyłącznie nagłówek, datę, wydawcę, krótki opis z kanału RSS i link do oryginału. Nie kopiujemy artykułów ani zdjęć. Dane odświeżają się co godzinę.</p>",
        "<p><b>Importance</b> is a sum of points, no paid AI: recency (up to 30, halved after 12 hours), direct Bitcoin relevance (20 when in the title), source type (official notice 15, technical source 12, main outlets 10, others 4–8), security relevance (up to 15), number of independent publishers covering the same event (up to 10) and your preferred sources (+10). Sponsored content −40, opinion −5. Expand “Importance” on any card to see the breakdown.</p><p>The number of publications shows how big a story is, <b>not whether it is true</b>. We separate news, analysis, opinion and sponsored content (the latter hidden by default). Altcoin, memecoin and NFT news is filtered out. Headlines <b>never</b> change the Opportunity or Risk scores on this site automatically.</p><p>Security alerts come only from official notices (Bitcoin Core, CERT Polska) or manual verification – never from words like “hack” or “attack” in a headline.</p><p>We show only the headline, date, publisher, a short RSS description and a link to the original. We do not copy articles or photos. Data refreshes every hour.</p>") +
      '<p><label class="sib-check"><input type="checkbox" data-nspons ' + (n.spons ? "checked" : "") + "> " + pick("Pokazuj materiały sponsorowane (oznaczone)", "Show sponsored content (labelled)") + "</label></p></div></details></div>";
    el.innerHTML = '<div class="sib-nalerts"><h3 class="sib-h3">' + pick("Alerty bezpieczeństwa", "Security alerts") + "</h3>" + nAlerts() + "</div>" + bar + (NW.srcOpen ? nSources() : "") + '<div class="sib-nbody">' + body + "</div>" + foot;
  }
  /* Raport tygodniowy: skrót na stronie głównej (pełny raport na podstronie Premium) */
  function loadReport() {
    var el = $("#sib-rep-mini"); if (!el) return Promise.resolve();
    var url = CFG.report || (STATIC ? "data/reports.json" : api("report"));
    return fetch(url, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var R = d && d.reports && d.reports[0]; if (!R) { el.innerHTML = ""; return; }
      var more = STATIC ? "aplikacja/#raport" : CFG.app_url ? CFG.app_url + "#raport" : "";
      el.innerHTML = '<div class="sib-card sib-rep-card"><div><p class="sib-eyebrow">' + pick("Raport tygodniowy", "Weekly report") + " · " + dfmt(R.to) + "</p><ul>" + ((R.summary || {})[L() === "en" ? "en" : "pl"] || []).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>" +
        (more ? '<a class="sib-btn sib-ghost" href="' + esc(more) + '">' + pick("Cały raport →", "Full report →") + "</a>" : "") + "</div>";
    }).catch(function () { el.innerHTML = ""; });
  }
  async function loadNews() {
    if (NW.loading) return; NW.loading = true;
    var url = CFG.news || (STATIC ? "data/news.json" : api("news"));
    try { NW.d = await getJSON(url + (url.indexOf("?") >= 0 ? "&" : "?") + "t=" + Math.floor(Date.now() / 6e5), 15000); NW.err = false; try { localStorage.setItem("sib:news:cache", JSON.stringify(NW.d)); } catch (e) {} }
    catch (e) { if (!NW.d) { try { NW.d = JSON.parse(localStorage.getItem("sib:news:cache")); } catch (er) {} } NW.err = !NW.d; }
    NW.loading = false; renderNews();
  }
  /* ---------- własne kanały RSS (odczyt w przeglądarce, bez serwera) ---------- */
  function nUrlOk(raw) {
    var u; try { u = new URL(String(raw || "").trim()); } catch (e) { return null; }
    if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return null;
    var h = u.hostname.toLowerCase().replace(/\.$/, "");
    if (!h || h === "localhost" || /\.(localhost|local|internal|lan|home|arpa)$/.test(h) || h.indexOf(".") < 0) return null;
    if (/^\[|:/.test(h)) return null; /* adresy IPv6 */
    var m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
    if (m) { var a = +m[1], b = +m[2]; if (a === 10 || a === 127 || a === 0 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)) return null; }
    else if (/^[\d.]+$/.test(h)) return null;
    u.hash = ""; return u;
  }
  function nPlain(s) { if (!s) return ""; var d = new DOMParser().parseFromString(String(s), "text/html"); var t = (d.body && d.body.textContent || "").replace(/\s+/g, " ").replace(/^[▶►•\s]+/, "").trim(); return t.length > 200 ? t.slice(0, 200).replace(/\s+\S*$/, "") + "…" : t; }
  async function nFetchCustom(c) {
    var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 10000);
    try {
      var r = await fetch(c.url, { signal: ctl && ctl.signal, credentials: "omit", referrerPolicy: "no-referrer", redirect: "follow" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      if (r.url && !nUrlOk(r.url)) throw new Error(pick("niedozwolone przekierowanie", "redirect not allowed"));
      if (+r.headers.get("content-length") > 2e6) throw new Error(pick("plik większy niż 2 MB", "file larger than 2 MB"));
      var txt = await r.text(); if (txt.length > 2e6) throw new Error(pick("plik większy niż 2 MB", "file larger than 2 MB"));
      if (/<!ENTITY/i.test(txt.slice(0, 20000))) throw new Error(pick("niedozwolona treść kanału", "feed content not allowed"));
      var x = new DOMParser().parseFromString(txt, "application/xml");
      if (x.querySelector("parsererror")) throw new Error(pick("to nie jest kanał RSS/Atom", "not an RSS/Atom feed"));
      var ttl = x.querySelector("channel > title, feed > title"); if (ttl && !c.title) { c.title = ttl.textContent.trim().slice(0, 80); saveU(); }
      var items = Array.prototype.slice.call(x.querySelectorAll("item, entry")).slice(0, 20).map(function (n) {
        var g = function (sel) { var e = n.querySelector(sel); return e ? e.textContent.trim() : ""; };
        var ln = n.querySelector("link[href]"); var href = ln ? ln.getAttribute("href") : g("link");
        var u = nUrlOk(href) || (/^http:\/\//.test(href) ? null : null); if (!u) return null;
        var title = g("title").replace(/\s+/g, " ").slice(0, 300), dt = Date.parse(g("pubDate") || g("published") || g("updated") || g("date")) || Date.now(), full = title + " " + g("description");
        var cat = /hack|scam|phishing|oszust|exploit|wyłudz|kradzie|stolen|vulnerab|luka|quantum|kwantow/i.test(full) ? "sec" : /\bfed\b|inflac|inflation|stopy|rates|recesj|recession/i.test(full) ? "macro" : /regulac|regulat|\bsec\b|mica|knf|ustaw/i.test(full) ? "reg" : "mkt";
        return { id: "c" + c.id + ":" + u.href.length + ":" + title.length + ":" + dt, s: "c:" + c.id, t: title, u: u.href, p: new Date(Math.min(dt, Date.now())).toISOString(), l: /[ąćęłńóśźż]/i.test(full) ? "pl" : "en", d: nPlain(g("description") || g("summary")), c: cat, y: "news", n: 1, w: { btc: /bitcoin|btc/i.test(title) ? 20 : 0, src: 6, sec: 0, typ: 0 } };
      }).filter(function (v) { return v && v.t; });
      NW.custom[c.id] = { items: items };
    } catch (e) {
      NW.custom[c.id] = { err: e && e.name === "TypeError" ? pick("wydawca nie pozwala na odczyt z przeglądarki (CORS)", "publisher blocks reading from a browser (CORS)") : e && e.name === "AbortError" ? pick("przekroczony czas", "timed out") : String(e && e.message || e).slice(0, 120) };
    } finally { clearTimeout(tm); }
  }
  function nLoadCustom() { return Promise.all(nu().custom.map(nFetchCustom)).then(renderNews); }
  function nSaveToggle(id) {
    var n = nu(), i = -1; n.saved.forEach(function (x, k) { if (x.id === id) i = k; });
    if (i >= 0) { n.saved.splice(i, 1); saveU(); renderNews(); toast(pick("Usunięto z zapisanych", "Removed from saved")); return; }
    var it = ((NW.d && NW.d.items) || []).concat(nCustomItems()).filter(function (x) { return x.id === id; })[0]; if (!it) return;
    var sm = nSrcMap();
    n.saved.unshift({ id: it.id, s: it.s, sn: (sm[it.s] || {}).name, t: it.t, u: it.u, p: it.p, l: it.l, c: it.c, y: it.y, d: it.d });
    n.saved = n.saved.slice(0, 100); saveU(); renderNews(); toast(pick("Zapisano na później – znajdziesz w „Zapisane”", "Saved – find it under “Saved”"));
  }
  function newsEvents() {
    var el = $("#sib-news"); if (!el) return;
    var anim = function () { var g = $(".sib-ngrid", el); if (g && !REDUCED) { g.classList.remove("sib-nanim"); void g.offsetWidth; g.classList.add("sib-nanim"); } };
    el.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return; var n = nu(), ds = b.dataset;
      if (ds.ncat) { NW.cat = ds.ncat; NW.view = "feed"; NW.shown = 6; renderNews(); anim(); return; }
      if (ds.nlang) { n.lang = ds.nlang; NW.shown = 6; saveU(); renderNews(); anim(); return; }
      if (ds.nsort) { n.sort = ds.nsort; saveU(); renderNews(); anim(); return; }
      if (ds.nview) { NW.view = NW.view === ds.nview && ds.nview === "saved" ? "feed" : ds.nview; renderNews(); anim(); return; }
      if (b.hasAttribute("data-nsrc")) { NW.srcOpen = !NW.srcOpen; renderNews(); if (NW.srcOpen) { var pnl = $("#sib-nsrc-panel"); if (pnl) pnl.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "nearest" }); } return; }
      if (b.hasAttribute("data-nmore")) { var from = NW.shown; NW.shown += 6; renderNews(); var cards = $$(".sib-ngrid .sib-nc", el); if (cards[from]) { var a = cards[from].querySelector("a"); if (a) a.focus({ preventScroll: true }); } return; }
      if (ds.nsave) { nSaveToggle(ds.nsave); return; }
      if (ds.nfol) { var f = nFollow().slice(), i = f.indexOf(ds.nfol); if (i >= 0) f.splice(i, 1); else f.push(ds.nfol); n.fol = f; saveU(); renderNews(); var nm = (nSrcMap()[ds.nfol] || {}).name; toast(i >= 0 ? pick("Usunięto źródło: ", "Removed source: ") + nm : pick("Obserwujesz: ", "Following: ") + nm); var again = el.querySelector('[data-nfol="' + ds.nfol + '"]'); if (again) again.focus(); return; }
      if (ds.npref) { var j = n.pref.indexOf(ds.npref); if (j >= 0) n.pref.splice(j, 1); else { n.pref.push(ds.npref); var ff = nFollow(); if (ff.indexOf(ds.npref) < 0) n.fol = ff.concat([ds.npref]); } saveU(); renderNews(); var ag = el.querySelector('[data-npref="' + ds.npref + '"]'); if (ag) ag.focus(); return; }
      if (b.hasAttribute("data-nreset")) { delete n.fol; n.pref = []; saveU(); renderNews(); toast(pick("Przywrócono domyślne źródła", "Default sources restored")); return; }
      if (ds.nrmc) { n.custom = n.custom.filter(function (c) { return c.id !== ds.nrmc; }); delete NW.custom[ds.nrmc]; saveU(); renderNews(); return; }
    });
    el.addEventListener("change", function (e) { if (e.target.hasAttribute("data-nspons")) { nu().spons = e.target.checked; saveU(); renderNews(); } });
    el.addEventListener("submit", function (e) {
      if (e.target.id !== "sib-nadd") return; e.preventDefault();
      var n = nu(), raw = e.target.elements.u.value, u = nUrlOk(raw), msg = $("#sib-naddmsg");
      if (!u) { say(msg, pick("Podaj pełny adres https kanału RSS (np. https://przyklad.pl/feed/). Adresy lokalne, prywatne i http są zablokowane.", "Enter a full https RSS address (e.g. https://example.com/feed/). Local, private and http addresses are blocked."), "err"); return; }
      if (n.custom.some(function (c) { return c.url === u.href; })) { say(msg, pick("Ten kanał już jest na liście.", "This feed is already on your list."), "err"); return; }
      if (n.custom.length >= 10) { say(msg, pick("Maksymalnie 10 własnych kanałów.", "Up to 10 custom feeds."), "err"); return; }
      var c = { id: Date.now().toString(36), url: u.href, host: u.hostname.replace(/^www\./, "") }; n.custom.push(c); saveU(); renderNews();
      say($("#sib-naddmsg"), pick("Sprawdzam kanał…", "Checking feed…"));
      nFetchCustom(c).then(function () { renderNews(); var f = NW.custom[c.id]; say($("#sib-naddmsg"), f.items ? pick("Dodano. Wpisów: ", "Added. Items: ") + f.items.length : pick("Zapisano jako odnośnik: ", "Saved as a link: ") + f.err, f.items ? "ok" : ""); });
    });
  }

  /* ================= render ================= */
  function renderAll() {
    applyLang(); if ($("#sib-rep-mini .sib-rep-card")) loadReport();
    $("[data-set-cur]").value = U.cur;
    if (!S.st) return;
    var m = metrics();
    S.scores = { o: score("opp", m), r: score("risk", m) };
    renderTop(); renderHero(m); renderClock(m); renderKeys(m); renderPrice(m); renderScores(m); renderSignals(m); renderMarketDetails(m);
    if (CYC.hist && window.Chart) renderCycleChart(); else if (!CYC.loading && (CYC.err || !CFG.history)) renderCycleChart();
    renderPortfolio(); renderCycles(); renderExperts(); renderMacro(m); renderAcademy(); renderNews(); showHints();
    window.SIB = { S: S, U: U, CFG: CFG, CYC: CYC, metrics: metrics, evalAt: evalAt, PH: PH, CNAME: CNAME, OPP: OPP, RISK: RISK, L: L, pick: pick, money: money, nf: nf, pct: pct, dfmt: dfmt, ago: ago, esc: esc, term: term, getJSON: getJSON, ensureCyc: ensureCyc, halvingInfo: halvingInfo, lvlWord: lvlWord, follow: follow, experts: experts, now: m };
    try { document.dispatchEvent(new CustomEvent("sib:render")); } catch (e) {}
    var st = mkt().status || {};
    $("#sib-data-info").textContent = pick("Cena: ", "Price: ") + (mkt().price ? ago(mkt().price.at) : "—") + " · " + pick("filmy: ", "videos: ") + (S.st.feeds.updated ? ago(S.st.feeds.updated) : "—") + " · " + pick("wskaźniki ręczne: stan z dat przy odczytach", "manual indicators: as of the dates shown") + (S.offline ? " · " + pick("TRYB OFFLINE – dane mogą być nieaktualne", "OFFLINE – data may be stale") : "");
  }
  function events() {
    root.addEventListener("click", function (e) {
      var tb = e.target.closest("[data-term]"); if (tb) { e.preventDefault(); openTerm(tb.dataset.term); return; }
      var mb = e.target.closest("[data-menu]"); if (mb) { var top = root.querySelector(".sib-top"), op = !top.classList.contains("sib-nav-open"); top.classList.toggle("sib-nav-open", op); mb.setAttribute("aria-expanded", op); return; }
      if (e.target.closest(".sib-nav a")) { var tp = root.querySelector(".sib-top"); if (tp.classList.contains("sib-nav-open")) { tp.classList.remove("sib-nav-open"); $("[data-menu]").setAttribute("aria-expanded", "false"); } }
      if (e.target.closest("[data-guide]")) { e.preventDefault(); openGuide(); return; }
      if (e.target.closest("[data-close]") || e.target.classList.contains("sib-modal")) { var md = e.target.closest(".sib-modal"); if (md && md.id === "sib-term") closeModal("#sib-term"); return; }
      var hx = e.target.closest("[data-hint-x]"); if (hx) { U.hints[hx.dataset.hintX] = 1; saveU(); showHints(); return; }
      var cb = e.target.closest("[data-chart] button"); if (cb) { chartDays = +cb.dataset.days; renderPrice(metrics()); return; }
      if (e.target.closest("[data-set-lang]")) { U.lang = L() === "pl" ? "en" : "pl"; renderAll(); if (tourI >= 0) tourStep(tourI); showFirst(); return; }
      var fb = e.target.closest("[data-first]"); if (fb) { $("#sib-first").hidden = true; if (fb.dataset.first === "go") openGuide(U.gstep || 0); else { U.gdismiss = 1; saveU(); } return; }
      var tb2 = e.target.closest("[data-tour]"); if (tb2) { e.preventDefault(); var tv = tb2.dataset.tour; if (tv === "start") { $("#sib-first").hidden = true; tourStep(0); } else tourStep(tv === "next" ? tourI + 1 : tv === "prev" ? tourI - 1 : -1); return; }
      var cm = e.target.closest("[data-cm]"); if (cm) { CYC.mode = cm.dataset.cm; CYC.log = CYC.mode !== "ath"; renderCycleChart(); return; }
      var cl = e.target.closest("[data-cl]"); if (cl) { CYC.log = cl.dataset.cl === "1"; renderCycleChart(); return; }
    });
    root.addEventListener("input", function (e) { if (e.target.id === "sib-exq") { exQ = e.target.value; var ps = e.target.selectionStart; renderExperts(); var qi = $("#sib-exq"); qi.focus(); qi.setSelectionRange(ps, ps); return; } if (e.target.id === "sib-acq") { acQ = e.target.value; var pos = e.target.selectionStart; renderAcademy(); var i = $("#sib-acq"); i.focus(); i.setSelectionRange(pos, pos); } });
    $("[data-set-cur]").addEventListener("change", function (e) { U.cur = e.target.value; saveU(); renderAll(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { if (!$("#sib-term").hidden) closeModal("#sib-term"); else if (!$("#sib-guide").hidden) closeGuide(false); } });
    pfEvents(); expEvents(); newsEvents(); wlEvents(); guideEvents(); setupNav(); setupReveal();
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
    setTimeout(showFirst, 3500);
    (window.requestIdleCallback || function (f) { setTimeout(f, 1200); })(function () { ensureCyc(); });
    loadCustom().then(function () { if (U.custom.length && S.st) renderExperts(); });
    var nsec = document.getElementById("aktualnosci");
    if (nsec && "IntersectionObserver" in window) { var nio = new IntersectionObserver(function (en) { if (en.some(function (x) { return x.isIntersecting; })) { nio.disconnect(); loadReport(); loadNews().then(nLoadCustom); } }, { rootMargin: "1200px 0px" }); nio.observe(nsec); }
    else { loadReport(); loadNews().then(nLoadCustom); }
  });
  setInterval(function () { if (document.visibilityState === "visible" && NW.d) loadNews(); }, 10 * 60 * 1000);
  setInterval(function () { if (document.visibilityState === "visible") load(); }, 5 * 60 * 1000);

  /* PWA */
  var deferred;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferred = e; $("#sib-install-btn").hidden = false; });
  $("#sib-install-btn").addEventListener("click", function () { if (!deferred) return; deferred.prompt(); deferred = null; $("#sib-install-btn").hidden = true; });
  if (CFG.pwa && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register(CFG.sw, { scope: "/" }).catch(function () {});
})();

/* ===== Animowane tło: jedna moneta, horyzont i wschód słońca =====
   Czyste CSS 3D + SVG, bez bibliotek i bez WebGL (działa wszędzie, 0 zł, brak licencji do sprawdzania).
   Stan sceny wynika WYŁĄCZNIE z pozycji scrolla: w dół słońce wschodzi, w górę zachodzi.
   requestAnimationFrame działa tylko, gdy scroll się zmienia – po zatrzymaniu scrolla scena też stoi. */
(function () {
  var root = document.getElementById("sib-app"); if (!root || !root.querySelector("#start")) return;
  var KEY = "sib:fx", RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var lite = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2 || (navigator.connection && navigator.connection.saveData);
  var on = (function () { try { return localStorage.getItem(KEY) !== "off"; } catch (e) { return true; } })();
  var IDS = ["start", "rynek", "cykle", "sygnaly", "makro", "eksperci", "aktualnosci", "akademia", "portfel", "zapis"];
  /* klatki kluczowe: cx/cy położenie (vw/vh), cs skala, rx/ry obrót, sun 0–1 wschód, glow poświata,
     hz szerokość horyzontu, arcs łuki cykli, op widoczność monety, sh refleks, lx strona światła, veil przyciemnienie pod tekstem */
  var K = {
    start:       { cx: 33,  cy: 73, cs: 1.05,   rx: 14, ry: -26, sun: .04, glow: .3,  hz: 1,   arcs: 0,   op: 1,   sh: 0,   lx: 1,  veil: 0 },
    rynek:       { cx: 30,  cy: 40, cs: .74,  rx: 8,  ry: 24,  sun: .14, glow: .3,  hz: 1,   arcs: .1,  op: .3,  sh: .25, lx: 1,  veil: .32 },
    cykle:       { cx: 34,  cy: 34, cs: .66,  rx: 10, ry: 70,  sun: .32, glow: .3,  hz: 1,   arcs: .35, op: .2,  sh: .4,  lx: .6, veil: .42 },
    sygnaly:     { cx: -30, cy: 40, cs: .72,  rx: -6, ry: 118, sun: .42, glow: .45, hz: 1.1, arcs: .3,  op: .36, sh: .55, lx: -1, veil: .28 },
    makro:       { cx: 0,   cy: 30, cs: .46,  rx: 4,  ry: 165, sun: .48, glow: .38, hz: 1.7, arcs: .25, op: .3,  sh: .6,  lx: -.4, veil: .3 },
    eksperci:    { cx: 38,  cy: 50, cs: .58,  rx: 6,  ry: 200, sun: .54, glow: .3,  hz: 1.4, arcs: .1,  op: .24, sh: .65, lx: .4, veil: .38 },
    aktualnosci: { cx: 40,  cy: 54, cs: .52,  rx: 4,  ry: 225, sun: .58, glow: .18, hz: 1.4, arcs: 0,   op: .12, sh: .7,  lx: .6, veil: .52 },
    akademia:    { cx: -34, cy: 44, cs: .72,  rx: 10, ry: 290, sun: .68, glow: .5,  hz: 1.2, arcs: .2,  op: .45, sh: 1,   lx: 1,  veil: .2 },
    portfel:     { cx: 38,  cy: 58, cs: .46,  rx: 6,  ry: 330, sun: .74, glow: .16, hz: 1.2, arcs: 0,   op: .1,  sh: .8,  lx: 1,  veil: .55 },
    zapis:       { cx: 0,   cy: 64, cs: .75, rx: 0,  ry: 360, sun: 1,   glow: .95, hz: 1,   arcs: .3,  op: .95,  sh: .5,  lx: 1,  veil: .1 }
  };
  var PROPS = ["cx", "cy", "cs", "rx", "ry", "sun", "glow", "hz", "arcs", "op", "sh", "lx", "veil"];
  var fx, secs = [], tops = [], cur = -1, target = 0, raf = 0, mobile = false;

  function build() {
    fx = document.createElement("div"); fx.className = "sib-fx fx-start" + (lite ? " fx-lite" : ""); fx.setAttribute("aria-hidden", "true");
    var base = (window.SIB_CFG && SIB_CFG.assets) || (document.querySelector('link[href*="sib.css"]') ? document.querySelector('link[href*="sib.css"]').href.replace(/sib\.css.*$/, "") : "assets/");
    var n = lite ? 6 : (innerWidth < 700 ? 9 : 14), edges = "";
    for (var i = 0; i < n; i++) edges += '<i class="fx-e" style="transform:translateZ(calc(var(--d) * ' + (-0.042 + 0.084 * i / (n - 1)).toFixed(4) + '))"></i>';
    var arcs = ""; for (var j = 1; j <= 8; j++) arcs += '<circle cx="50" cy="50" r="' + (8 + j * 5.2).toFixed(1) + '"/>';
    var dots = ""; if (!lite) for (var d = 0; d < 18; d++) dots += '<i style="left:' + ((d * 53) % 97 + 1.5) + "%;top:" + ((d * 37) % 64 + 6) + "%;opacity:" + (0.15 + (d % 5) * 0.07).toFixed(2) + '"></i>';
    fx.innerHTML = '<div class="fx-sky"></div><svg class="fx-arcs" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">' + arcs + '</svg><div class="fx-dots">' + dots + '</div><div class="fx-sun"></div>' +
      '<div class="fx-coin"><div class="fx-intro"><div class="fx-c">' + edges +
      '<div class="fx-f"><img src="' + base + 'coin-glyph.png" alt="" decoding="async"></div>' +
      '<div class="fx-b"><svg viewBox="0 0 64 64"><path fill="none" stroke="#FF8A47" stroke-width="1.6" stroke-linejoin="round" d="M24 10h4v6h4v-6h4v6.3c6 .9 10 4 10 9 0 3.3-1.8 5.6-4.6 6.7 4 1.1 6.6 3.9 6.6 7.8 0 6-4.8 9.2-12 9.6V56h-4v-6.6h-4V56h-4v-6.6h-8v-4h4V18.6h-4v-4h8z M28 22v9h7c3 0 5-1.6 5-4.5S38 22 35 22z M28 35.4V45h8c3.6 0 5.8-1.8 5.8-4.8S39.6 35.4 36 35.4z"/></svg></div>' +
      '</div></div></div><div class="fx-horizon"></div><div class="fx-veil"></div>';
    root.insertBefore(fx, root.querySelector(".sib-main"));
    root.classList.add("sib-fx-on");
    setTimeout(function () { if (fx) fx.classList.remove("fx-start"); }, 2000);
  }
  function measure() {
    mobile = innerWidth < 700;
    secs = IDS.map(function (id) { return document.getElementById(id); }).filter(Boolean);
    var max = Math.max(1, document.documentElement.scrollHeight - innerHeight), y0 = scrollY;
    tops = secs.map(function (s) { return s.getBoundingClientRect().top + y0 - innerHeight * 0.5; });
    tops[0] = 0;
    /* ostatnie sekcje mogą nie dojechać do góry ekranu – dociskamy je do końca strony, by finał był osiągalny */
    for (var i = tops.length - 1; i > 0; i--) tops[i] = Math.min(tops[i], max - (tops.length - 1 - i) * 2);
    for (var k = 1; k < tops.length; k++) if (tops[k] <= tops[k - 1]) tops[k] = tops[k - 1] + 1;
  }
  function progress() {
    var y = scrollY;
    if (y <= tops[0]) return 0;
    for (var i = 0; i < tops.length - 1; i++) if (y < tops[i + 1]) return i + (y - tops[i]) / (tops[i + 1] - tops[i]);
    return tops.length - 1;
  }
  function ease(t) { return t * t * (3 - 2 * t); }
  function apply(f) {
    var i = Math.max(0, Math.min(secs.length - 1, Math.floor(f))), j = Math.min(secs.length - 1, i + 1), t = ease(f - i);
    var a = K[secs[i].id] || K.start, b = K[secs[j].id] || a, st = fx.style;
    PROPS.forEach(function (p) {
      var v = a[p] + (b[p] - a[p]) * t;
      if (mobile) { if (p === "cx") v *= 0.32; if (p === "cy") v += 16 * Math.max(0, 1 - f); if (p === "op" && f > 0.6 && f < secs.length - 1.4) v *= 0.7; if (p === "cy" && f > 0.6 && f < secs.length - 1.4) v = Math.max(v, 30); if (p === "cs") v *= 0.9; if (p === "cy") v += (44 - v) * Math.max(0, f - (secs.length - 2)); }
      st.setProperty("--" + p, v.toFixed(4));
    });
    st.setProperty("--k", (f / (secs.length - 1)).toFixed(4));
  }
  function frame() {
    raf = 0; if (!fx) return;
    cur = cur < 0 ? target : cur + (target - cur) * 0.2; /* krótkie wygładzenie, potem stop */
    if (Math.abs(target - cur) < 0.0015) cur = target;
    apply(cur);
    if (cur !== target) raf = requestAnimationFrame(frame);
  }
  function onScroll() { if (!fx || RM) return; target = progress(); if (!raf) raf = requestAnimationFrame(frame); }
  function start() {
    build(); measure();
    if (RM) { fx.classList.remove("fx-start"); apply(0); return; } /* ograniczony ruch: statyczna kompozycja */
    target = progress(); cur = target; apply(cur);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", function () { measure(); onScroll(); });
    if ("ResizeObserver" in window) { var to; new ResizeObserver(function () { clearTimeout(to); to = setTimeout(function () { measure(); onScroll(); }, 150); }).observe(root.querySelector(".sib-main")); }
    document.addEventListener("visibilitychange", function () { if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; } });
  }
  function stop() { if (fx) fx.remove(); fx = null; root.classList.remove("sib-fx-on"); removeEventListener("scroll", onScroll); }
  /* przełącznik w stopce: „Animowane tło: wyłącz/włącz” (zapamiętany w przeglądarce) */
  function label() {
    var b = root.querySelector("[data-fx-toggle]"); if (!b) return;
    var en = root.getAttribute("data-lang") === "en";
    b.textContent = on ? (en ? "Turn off animated background" : "Wyłącz animowane tło") : (en ? "Turn on animated background" : "Włącz animowane tło");
  }
  root.addEventListener("click", function (e) {
    if (!e.target.closest("[data-fx-toggle]")) return;
    on = !on; try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (x) {}
    if (on) start(); else stop(); label();
  });
  new MutationObserver(label).observe(root, { attributes: true, attributeFilter: ["data-lang"] });
  label();
  if (on) start();
})();
