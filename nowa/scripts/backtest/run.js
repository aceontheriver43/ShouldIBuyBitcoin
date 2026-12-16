/* Test wyniku „Atrakcyjność historyczna” na historii (metodologia 1.1).
   Użycie: (cd nowa && python3 -m http.server 8765) & node scripts/backtest/run.js http://localhost:8765/ out.json
   Liczy każdy dzień od 2015-01-01 silnikiem strony (SIB.evalAt) tylko z danych dostępnych tamtego dnia.
   Następnie: python3 scripts/backtest/analyze.py out.json */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  p.on('pageerror', e => console.error('PAGEERR', e.message));
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await p.goto((process.argv[2] || 'http://localhost:8765/') + 'index.html', { waitUntil: 'load' });
  await p.waitForFunction(() => window.SIB && window.SIB.evalAt, null, { timeout: 20000 });
  const out = await p.evaluate(async () => {
    const S = window.SIB, DAY = 864e5;
    const H = await (await fetch('data/history.json')).json(), MH = await (await fetch('data/metrics_hist.json')).json();
    const d0 = Date.parse(H.d0 + 'T00:00:00Z'), md0 = Date.parse(MH.d0 + 'T00:00:00Z'), c = H.c;
    function run(opts) {
      opts = opts || {};
      const res = []; let athV = 0, athD = 0, q200 = [], s200 = 0, q1400 = [], s1400 = 0;
      for (let i = 0; i < c.length; i++) {
        const v = c[i]; if (v == null) continue;
        if (v > athV) { athV = v; athD = i; }
        q200.push(v); s200 += v; if (q200.length > 200) s200 -= q200.shift();
        q1400.push(v); s1400 += v; if (q1400.length > 1400) s1400 -= q1400.shift();
        const t = d0 + i * DAY, iso = new Date(t).toISOString().slice(0, 10), j = Math.round((t - md0) / DAY);
        if (iso < '2015-01-01') continue;
        const get = k => { const a = MH[k]; return a && j >= 0 && j < a.length ? a[j] : null; };
        const mk = { price: { usd: v, at: iso + 'T00:00:00Z' }, ath: { value: athV, date: new Date(d0 + athD * DAY).toISOString().slice(0, 10) } };
        if (q200.length === 200) mk.ma200d = { value: s200 / 200, date: iso };
        if (q1400.length === 1400) mk.ma200w = { value: s1400 / 1400, date: iso };
        const fg = get('fng'); if (fg != null && !opts.noFng) mk.fng = { value: fg, at: iso };
        const ml = []; const pu = opts.puell ? opts.puell[iso] : get('puell'); if (pu != null) ml.push({ id: 'puell', value: pu, date: iso });
        const r = S.evalAt({ market: mk, metrics: ml }, t + 12 * 3600e3);
        res.push({ d: iso, i, p: v, o: r.o.score, c: +r.o.completeness.toFixed(2), ph: r.phase });
      }
      return res;
    }
    // own Puell for 2015–2018 (metrics_hist starts 2018-02): same formula as build_metrics.py
    const HALV = [['2012-11-28', 25], ['2016-07-09', 12.5], ['2020-05-11', 6.25], ['2024-04-20', 3.125]];
    const sub = d => { let r = 50; HALV.forEach(h => { if (d >= h[0]) r = h[1]; }); return r; };
    const puell = {}; let win = [], run365 = 0;
    for (let i = 0; i < c.length; i++) { const iso = new Date(d0 + i * DAY).toISOString().slice(0, 10), x = c[i] ? c[i] * sub(iso) * 144 : 0; win.push(x); run365 += x; if (win.length > 365) run365 -= win.shift(); if (win.length === 365 && c[i] && run365 > 0) puell[iso] = Math.round(x / (run365 / 365) * 1000) / 1000; }
    const base = run({ puell });
    // check: own Puell in browser == metrics_hist puell
    let diff = 0, n = 0; Object.keys(puell).forEach(d => { const j = Math.round((Date.parse(d) - md0) / DAY); if (j >= 0 && MH.puell[j] != null) { diff = Math.max(diff, Math.abs(MH.puell[j] - puell[d])); n++; } });
    // sensitivity: each weight ×0.8 and ×1.2
    const sens = {};
    S.OPP.forEach(def => { const w0 = def.w; [0.8, 1.2].forEach(f => { def.w = w0 * f; const r = run({ puell }); let md = 0, sd = 0, k = 0; r.forEach((x, ix) => { if (x.o != null && base[ix].o != null) { const dd = Math.abs(x.o - base[ix].o); md = Math.max(md, dd); sd += dd; k++; } }); sens[def.id + '×' + f] = { max: md, mean: +(sd / k).toFixed(2) }; }); def.w = w0; });
    // missing data: drop each input
    const drop = {};
    S.OPP.forEach(def => { const w0 = def.w; def.w = 0; const r = run({ puell }); let md = 0, sd = 0, k = 0, nul = 0; r.forEach((x, ix) => { if (base[ix].o == null) return; if (x.o == null) { nul++; return; } const dd = Math.abs(x.o - base[ix].o); md = Math.max(md, dd); sd += dd; k++; }); drop[def.id] = { max: md, mean: +(sd / k).toFixed(2), nulls: nul }; def.w = w0; });
    return { base, puellCheck: { maxDiff: diff, n }, sens, drop, weights: S.OPP.map(d => [d.id, d.w]), risk: S.RISK.map(d => [d.id, d.w]) };
  });
  require('fs').writeFileSync(process.argv[3] || 'backtest_out.json', JSON.stringify(out));
  console.log('days', out.base.length, out.puellCheck, out.weights);
  await b.close();
})();
