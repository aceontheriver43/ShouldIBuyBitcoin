/* Should I Buy Bitcoin? – silnik reguł (jedyne źródło wag, progów, faz i warunków w całym serwisie).
   Ten sam plik działa w przeglądarce (window.SIB_ENGINE) i w Node (scripts/build_home.mjs), więc strona, zapis historii
   i raport tygodniowy nie mogą liczyć według różnych reguł. Bez dostępu do DOM, sieci i pamięci przeglądarki.
   create({ live, pick, nf, pct, dfmt }): live() zwraca { market, metrics, ath } z bieżącego pliku danych. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(); else root.SIB_ENGINE = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var DAY = 864e5;
  function create(o) {
  o = o || {};
  var live = o.live || function () { return {}; };
  var pick = o.pick || function (pl) { return pl; };
  var nf = o.nf || function (x, d) { return Number(x).toFixed(d || 0); };
  var pct = o.pct || function (x, d) { return Number(x).toFixed(d || 0) + "%"; };
  function manual(id, list) { var m = (list || []).filter(function (x) { return x.id === id; })[0]; return m && m.value != null && m.value !== "" ? { value: +m.value, date: m.date, source: m.source, label: m.label } : null; }
  /* ================= silnik wyników (bez AI) ================= */
  var MIN_COMPLETENESS = 0.6;
  /* Metodologia 1.1 (16.12.2026): usunięte wejścia bez licencji na publikację komercyjną:
       mvrv, mvrvz, nupl, realizedPrice – Coin Metrics Community (CC BY-NC 4.0), decyzja właściciela 16.12.2026,
       etfFlow13d – Farside Investors („all rights reserved”), hySpread – ICE BofA przez FRED („reproduction prohibited”),
       oiChange i funding – wartości przepisywane z CoinGlass (konkurencja).
     Puell Multiple liczymy sami: cena Bitstamp × nagroda za blok × 144 bloki / średnia z 365 dni (szacunek).
     Metodologia 1.2 (29.12.2026): CPI ważne 80 dni zamiast 45. BLS datuje odczyt pierwszym dniem miesiąca, którego dotyczy, a publikuje go
     ok. 10.–15. dnia następnego miesiąca, więc przy 45 dniach inflacja wypadała z wyniku ryzyka przez większość miesiąca.
     Wagi pozostałych wskaźników się nie zmieniają; wynik dzieli się przez sumę wag dostępnych wejść. Szczegóły: docs/METHODOLOGY.md */
  var METHODOLOGY = "1.2";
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
    { id: "cpi", w: 12, m: "cpi", age: 80, a0: 2, a100: 5 },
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
    var LIVE = src ? null : live(), MK = src ? (src.market || {}) : (LIVE.market || {}), ML = src ? (src.metrics || []) : (LIVE.metrics || []);
    var mkt = function () { return MK; }, priceUsd = function () { return MK.price && MK.price.usd ? MK.price.usd : null; }, athObj = function () { return MK.ath || (LIVE && LIVE.ath) || null; };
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
    return { kind: kind, version: METHODOLOGY, score: c < MIN_COMPLETENESS ? null : Math.round(acc / ok), completeness: c, comps: comps };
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
  function reconstruct(h, mh) {
    if (!h || !mh) return null;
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
      var r = evalAt({ market: mk, metrics: ml }, t + 12 * 3600e3);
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
    runs.cand = cand ? { ph: cand, n: n, d: cs.d } : null;
    return runs;
  }
  /* Stan fazy na dziś: potwierdzona (zapis historii) + dzienny odczyt na żywo.
     confirmed: dzienny odczyt zgadza się z fazą potwierdzoną; changing: dzienny odczyt jest inny, liczymy dni z rzędu. */
  function phaseStatus(rec, livePhase) {
    if (!rec || !rec.runs || !rec.runs.length) return { ph: livePhase, state: "unknown" };
    var cur = rec.runs[rec.runs.length - 1], prev = rec.runs[rec.runs.length - 2] || null;
    var out = { ph: cur.ph, since: cur.d, prev: prev && prev.ph, prevSince: prev && prev.d, live: livePhase, need: CONFIRM };
    if (!livePhase || livePhase === cur.ph) { out.state = "confirmed"; return out; }
    out.state = "changing"; out.days = rec.cand && rec.cand.ph === livePhase ? rec.cand.n : 0;
    return out;
  }
  return { METHODOLOGY: METHODOLOGY, MIN_COMPLETENESS: MIN_COMPLETENESS, CONFIRM: CONFIRM, LIC_RED: LIC_RED, OPP: OPP, RISK: RISK, CNAME: CNAME, CTERM: CTERM, HALVINGS: HALVINGS, PH: PH,
    metrics: metrics, score: score, evalAt: evalAt, phase2: phase2, bottomConds: bottomConds, topConds: topConds, reconstruct: reconstruct, phaseRuns: phaseRuns, phaseStatus: phaseStatus, normalize: normalize };
  }
  return { create: create };
});
