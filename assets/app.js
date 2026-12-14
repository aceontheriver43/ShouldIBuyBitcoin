/* Should I Buy Bitcoin? – strona PWA. Bez frameworków, bez zewnętrznych skryptów. */
(() => {
  "use strict";
  const CFG = Object.assign({ formEndpoint: "", priceRefreshMs: 60000 }, window.SITE_CONFIG || {});
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nf = (x, d = 0) => x == null || isNaN(x) ? "—" : Number(x).toLocaleString("pl-PL", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (x, d = 1) => (x > 0 ? "+" : x < 0 ? "−" : "") + nf(Math.abs(x), d) + "%";
  const isUrl = s => /^https?:\/\//.test(s || "");
  const srcLink = (s, label = "źródło") => {
    if (!s) return "";
    const first = String(s).split(/\s*;\s*/)[0];
    return isUrl(first) ? `<a href="${esc(first)}" target="_blank" rel="noopener">${label}</a>` : esc(s);
  };
  const dPL = iso => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? esc(iso) : d.toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" }); };
  const ago = iso => {
    const s = (Date.now() - new Date(iso)) / 1000; if (isNaN(s)) return "";
    if (s < 3600) return Math.max(1, Math.round(s / 60)) + " min temu";
    if (s < 86400) return Math.round(s / 3600) + " godz. temu";
    const d = Math.round(s / 86400); return d === 1 ? "wczoraj" : d + " dni temu";
  };
  const CACHE = "sib-cache:";
  const save = (k, v) => { try { localStorage.setItem(CACHE + k, JSON.stringify({ t: Date.now(), v })); } catch (e) {} };
  const load = k => { try { return JSON.parse(localStorage.getItem(CACHE + k)); } catch (e) { return null; } };
  async function getJSON(url, ms = 9000) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
    try { const r = await fetch(url, { signal: c.signal, cache: "no-cache" }); if (!r.ok) throw new Error(r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }
  const data = name => getJSON(`data/${name}.json`).then(d => d.rows ?? d);

  /* ---------- nawigacja ---------- */
  const VIEWS = [
    ["rynek", "Rynek", '<path d="M3 17l5-6 4 4 8-9"/><path d="M14 6h6v6"/>'],
    ["sygnaly", "Sygnały", '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>'],
    ["cykle", "Cykle", '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/>'],
    ["eksperci", "Eksperci", '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>'],
    ["makro", "Makro", '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],
    ["aplikacja", "Aplikacja", '<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M11 18h2"/>'],
  ];
  $("#tabs").innerHTML = VIEWS.map(([id, l]) => `<button data-go="${id}">${l}</button>`).join("");
  $("#bnav").innerHTML = VIEWS.map(([id, l, ic]) => `<button data-go="${id}" aria-label="${l}"><svg viewBox="0 0 24 24">${ic}</svg>${l}</button>`).join("");
  function show(id, push = true) {
    if (!VIEWS.some(v => v[0] === id)) id = "rynek";
    document.querySelectorAll(".view").forEach(v => v.classList.toggle("on", v.id === "v-" + id));
    document.querySelectorAll("[data-go]").forEach(b => b.classList.toggle("on", b.dataset.go === id && !b.classList.contains("btn")));
    if (push) history.replaceState(null, "", "#" + id);
    window.scrollTo({ top: 0 });
  }
  document.addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (b) { e.preventDefault(); show(b.dataset.go); } });
  window.addEventListener("hashchange", () => show(location.hash.slice(1), false));
  show(location.hash.slice(1) || "rynek", false);

  /* ---------- stan ---------- */
  const S = { snap: {}, live: null, signals: [] };

  /* ---------- cena na żywo ---------- */
  function renderPrice() {
    const sn = S.snap, L = S.live;
    const price = L?.usd ?? sn.price?.value;
    const ath = sn.ath?.value, athD = sn.ath?.date, low = sn.low?.value;
    if (!price) return;
    $("#price").textContent = "$" + nf(price);
    $("#topPrice").textContent = "$" + nf(price);
    $("#phPrice").textContent = "$" + nf(price);
    const chg = $("#chg");
    if (L?.chg != null) { chg.className = "chg " + (L.chg >= 0 ? "up" : "dn"); chg.textContent = (L.chg >= 0 ? "▲ " : "▼ ") + pct(L.chg, 2) + " 24h"; }
    else { chg.className = ""; chg.textContent = ""; }
    $("#pricePln").textContent = L?.pln ? "≈ " + nf(L.pln) + " zł" : sn.usdpln ? "≈ " + nf(price * sn.usdpln.value) + " zł" : "";
    const stale = !L || L.stale;
    $("#priceStale").hidden = !stale;
    $("#priceSrc").innerHTML = L
      ? `CoinGecko · ${new Date(L.at).toLocaleString("pl-PL", { dateStyle: "short", timeStyle: "short" })}${L.stale ? " (ostatni zapisany odczyt)" : " · odświeżanie co minutę"}`
      : `Brak połączenia z CoinGecko. Odczyt z ${dPL(sn.price.date)}: ${srcLink(sn.price.source)}`;
    const days = Math.floor((Date.now() - new Date(athD)) / 864e5);
    const ddNow = (1 - price / ath) * 100;
    const k = [
      ["Spadek od ATH", "−" + nf(ddNow, 1) + "%", `ATH $${nf(ath)} · ${dPL(athD)}`],
      ["Dni od ATH", nf(days), `Dołek po ${nf(sn.days_low?.value)} dniach (historycznie 363–410)`],
      ["Cena / Realized Price", sn.rp ? nf(price / sn.rp.value, 2) + "×" : "—", sn.rp ? `RP $${nf(sn.rp.value)} · ${dPL(sn.rp.date)} · ${srcLink(sn.rp.source)}` : ""],
      ["Cena vs 200W MA", sn.ma200w ? pct((price / sn.ma200w.value - 1) * 100) : "—", sn.ma200w ? `200W $${nf(sn.ma200w.value)} · ${srcLink(sn.ma200w.source)}` : ""],
      ["MVRV", sn.mvrv?.display ?? "—", sn.mvrv ? `${dPL(sn.mvrv.date)} · ${srcLink(sn.mvrv.source)} · dna: 0,65–0,75` : ""],
      ["Strategy: BTC", sn.mstr_btc?.display ?? "—", sn.mstr_avg ? `śr. cena ${sn.mstr_avg.display} · ${srcLink(sn.mstr_btc.source)}` : ""],
      ["Stopa Fed", sn.fed?.display ?? "—", sn.fed ? `${dPL(sn.fed.date)} · ${srcLink(sn.fed.source)}` : ""],
      ["USD/PLN", L?.pln ? nf(L.pln / price, 4) : sn.usdpln?.display ?? "—", L?.pln ? "z kursu CoinGecko" : sn.usdpln ? `${dPL(sn.usdpln.date)} · ${srcLink(sn.usdpln.source)}` : ""],
    ];
    $("#kpis").innerHTML = k.map(([a, b, c]) => `<div class="card"><div class="k">${a}</div><div class="v">${b}</div><div class="s">${c}</div></div>`).join("");
    if (low) {
      $("#lowVal").textContent = "$" + nf(low);
      $("#lowSrc").innerHTML = `${dPL(sn.low.date)} · −${nf((1 - low / ath) * 100, 1)}% od ATH · ${srcLink(sn.low.source)}<br>Cena dziś ${pct((price / low - 1) * 100)} od dołka`;
    }
  }
  async function refreshPrice() {
    try {
      const j = await getJSON("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd,pln&include_24hr_change=true&include_last_updated_at=true");
      const b = j.bitcoin; S.live = { usd: b.usd, pln: b.pln, chg: b.usd_24h_change, at: (b.last_updated_at || Date.now() / 1000) * 1000 };
      save("price", S.live);
    } catch (e) {
      const c = load("price"); if (c && (!S.live || S.live.stale)) S.live = Object.assign(c.v, { stale: true });
    }
    renderPrice();
  }

  /* ---------- wykres ceny ---------- */
  async function spark(days = 90) {
    const svg = $("#spark"); let pts;
    try {
      const j = await getJSON(`https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=${days}&interval=daily`);
      pts = j.prices; save("chart" + days, pts);
    } catch (e) { pts = load("chart" + days)?.v; }
    const lab = $("#sparkLbl");
    if (!pts || pts.length < 2) { svg.innerHTML = ""; lab.textContent = "Wykres niedostępny bez połączenia z internetem."; return; }
    const ys = pts.map(p => p[1]), mn = Math.min(...ys), mx = Math.max(...ys), W = 600, H = 120, pad = 8;
    const X = i => (i / (pts.length - 1)) * W, Y = v => pad + (1 - (v - mn) / (mx - mn || 1)) * (H - 2 * pad);
    const d = ys.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join("");
    svg.innerHTML = `<defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3c07e" stop-opacity=".35"/><stop offset="1" stop-color="#e3c07e" stop-opacity="0"/></linearGradient></defs>
      <path d="${d}L${W} ${H}L0 ${H}Z" fill="url(#sg)"/><path d="${d}" fill="none" stroke="#e3c07e" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
    lab.textContent = `Zakres ${days} dni: min $${nf(mn)} · max $${nf(mx)}`;
  }
  $("#range").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; $("#range").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); spark(+b.dataset.d); });

  /* ---------- Fear & Greed ---------- */
  function gauge(v) {
    const a = Math.PI * (1 - v / 100), cx = 60, cy = 62, r = 50;
    const x = cx + r * Math.cos(a), y = cy - r * Math.sin(a);
    const col = v <= 25 ? "#f07276" : v <= 45 ? "#eab25a" : v <= 55 ? "#a9bcb7" : "#4fd1a5";
    $("#fgGauge").innerHTML = `<path d="M10 62A50 50 0 0 1 110 62" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="10" stroke-linecap="round"/>
      <path d="M10 62A50 50 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="${col}" stroke-width="10" stroke-linecap="round"/>
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="#eef6f4"/>`;
  }
  const fgName = v => v <= 25 ? "Skrajny strach" : v <= 45 ? "Strach" : v <= 55 ? "Neutralnie" : v <= 75 ? "Chciwość" : "Skrajna chciwość";
  async function fng() {
    let v, at, live = true;
    try { const j = await getJSON("https://api.alternative.me/fng/?limit=1"); v = +j.data[0].value; at = j.data[0].timestamp * 1000; save("fng", { v, at }); }
    catch (e) { const c = load("fng"); if (c) ({ v, at } = c.v); else { v = S.snap.fg?.value; at = S.snap.fg?.date; } live = false; }
    if (v == null) return;
    gauge(v); $("#fgVal").textContent = v; $("#fgLbl").textContent = fgName(v);
    $("#fgSrc").innerHTML = `alternative.me · ${dPL(at)}${live ? "" : ' <span class="stale">NIEAKTUALNE</span>'} · dna: 6–20`;
  }

  /* ---------- sygnały ---------- */
  const ST = { green: "Spełniony", orange: "Blisko", red: "Niespełniony" };
  function renderSignals(rows) {
    S.signals = rows;
    const n = { green: 0, orange: 0, red: 0 }; rows.forEach(r => n[r.status] = (n[r.status] || 0) + 1);
    const tot = rows.length || 1;
    $("#tally").innerHTML = ["green", "orange", "red"].map(k => `<span style="width:${(n[k] / tot) * 100}%;background:var(--${k === "orange" ? "amber" : k})"></span>`).join("");
    $("#tallyTxt").innerHTML = `<b style="color:var(--tx);font-size:20px">${n.green} z ${rows.length}</b> warunków z dawnych dołków jest spełnionych, ${n.orange} blisko, ${n.red} niespełnione.`;
    $("#signals").innerHTML = rows.map(r => `<div class="card">
      <div class="row"><div class="t">${esc(r.name)}</div><span class="st ${r.status}">${esc(r.status_label || ST[r.status])}</span>
      <div class="d">Teraz: <b>${esc(r.current)}</b>${r.best && r.best !== "—" ? ` · najlepszy odczyt: <b>${esc(r.best)}</b>` : ""}</div>
      <div class="d">Na dołkach: ${esc(r.hist)}</div>
      <div class="d">Próg: ${esc(r.rule)}</div>
      ${r.note ? `<div class="d">${esc(r.note)}</div>` : ""}
      <div class="d src">Wiarygodność: ${esc(r.reliability)} · ${srcLink(r.source)}</div></div></div>`).join("");
  }
  function renderRulers(rows) {
    $("#rulers").innerHTML = rows.map(r => {
      const pts = [["2011", r.h2011], ["2015", r.h2015], ["2018", r.h2018], ["2022", r.h2022]].filter(p => p[1] != null);
      const vals = pts.map(p => p[1]).concat([r.now, r.low].filter(v => v != null));
      let mn = Math.min(...vals), mx = Math.max(...vals); const span = mx - mn || 1; mn -= span * .08; mx += span * .08;
      const P = v => ((v - mn) / (mx - mn)) * 100;
      const fmt = v => r.unit === "%" ? nf(v, 0) + "%" : r.unit === "d" ? nf(v) + " d" : nf(v, Number.isInteger(v) ? 0 : 2);
      const order = pts.slice().sort((a, b) => a[1] - b[1]).map(p => p[0]);
      return `<div class="ruler"><div class="row"><div class="t">${esc(r.name)}</div><div class="muted num">teraz <b style="color:var(--gold)">${fmt(r.now)}</b>${r.approx === "tak" ? " · ≈" : ""}</div></div>
        <div class="bar"><div class="axis"></div>
        ${pts.map(([y, v]) => `<div class="pt h" style="left:${P(v)}%" title="${y}: ${fmt(v)}"></div><div class="lbl${order.indexOf(y) % 2 ? " up" : ""}" style="left:${P(v)}%">${y}</div>`).join("")}
        ${r.low != null ? `<div class="pt low" style="left:${P(r.low)}%" title="dołek 2026: ${fmt(r.low)}"></div>` : ""}
        <div class="pt now" style="left:${P(r.now)}%" title="teraz: ${fmt(r.now)}"></div></div></div>`;
    }).join("") + `<div class="legend"><span><span class="st blue" style="color:var(--teal)">dołki 2011–2022</span></span><span><span class="st red">dołek XII 2026</span></span><span><span class="st orange" style="color:var(--gold)">teraz</span></span></div>
      <p class="s">Odczyty historyczne są przybliżone (≈).</p>`;
  }

  /* ---------- cykle ---------- */
  function renderBears(rows) {
    $("#bears").innerHTML = rows.map(r => `<div class="hbar"><div class="top2"><span><b>${esc(r.cycle)}</b> <span class="muted">${esc(r.peak)} → ${esc(r.low)}</span></span><span class="num" style="color:${r.current === "tak" ? "var(--gold)" : "var(--red)"}">−${nf(r.drawdown, 1)}%</span></div>
      <div class="track"><div class="fill" style="width:${r.drawdown}%;background:${r.current === "tak" ? "var(--gold)" : "linear-gradient(90deg,#7a3a3c,var(--red))"}"></div></div>
      <div class="note">${nf(r.days)} dni od szczytu do dołka${r.current === "tak" ? " (na razie)" : ""}</div></div>`).join("") +
      `<p class="s">Każda kolejna bessa była płytsza: −94 → −87 → −84 → −78%. Ceny w USD.</p>`;
  }
  const SC = { A: "var(--green)", B: "var(--amber)", C: "#f29a5b", D: "var(--red)" };
  function renderScen(rows, inp) {
    $("#scen").innerHTML = rows.map(r => `<div class="hbar"><div class="top2"><span><b>${esc(r.zone)}</b> <span class="muted num">${esc(r.range)} USD</span></span><span class="num">${esc(r.prob_disp)}</span></div>
      <div class="track"><div class="fill" style="width:${r.prob}%;background:${SC[r.id] || "var(--teal)"}"></div></div><div class="note">${esc(r.basis)}</div></div>`).join("");
    $("#scenNote").textContent = "Udziały liczone modelem (analogie Realized Price + dojrzałość wskaźników): " + (inp || "") + ". To orientacyjna ocena na kilku cyklach, nie prawdopodobieństwo w sensie statystycznym.";
  }
  function table(head, rows, cls = []) {
    return `<table><thead><tr>${head.map((h, i) => `<th class="${cls[i] || ""}">${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>`;
  }
  function renderHalv(rows) {
    $("#halv").innerHTML = table(["Halving", "Cena", "Dołek→halving", "Halving→szczyt", "Szczyt", "Mnożnik"],
      rows.map(r => `<tr class="${r.current === "tak" ? "cur" : ""}"><td>${esc(r.cycle)}<div class="src">${esc(r.halving)}</div></td><td class="n">${r.h_price ? "$" + nf(r.h_price) : "—"}</td><td class="n">${esc(r.bottom_to_h)} d</td><td class="n">${esc(r.h_to_peak)} d</td><td>${esc(r.peak)}</td><td class="n">${r.mult_peak ? "×" + nf(r.mult_peak, 1) : "—"}</td></tr>`),
      ["", "n", "n", "n", "", "n"]) + `<p class="s">Emisja: 450 BTC/dzień po 2024 → 225 po 2028 → 112,5 po 2032. Mniejsza emisja nie gwarantuje wzrostów bez popytu.</p>`;
  }
  function renderAnalogs(rows) {
    $("#analogs").innerHTML = table(["Cykl", "Przebicie RP", "Ostateczny dołek", "Dalszy spadek"],
      rows.map(r => `<tr class="${r.cycle === "2026" ? "cur" : ""}"><td>${esc(r.cycle)}</td><td>${esc(r.cross)}</td><td>${esc(r.final)}</td><td>${esc(r.extra_disp)}</td></tr>`)) +
      `<p class="s">Odczyty 2015–2022 są przybliżone. Pokazują, ile cena spadała po zejściu pod Realized Price.</p>`;
  }

  /* ---------- filmy ---------- */
  let VID = { videos: [], channels: [] }, vf = "all", hideShorts = true;
  const LANG = { pl: "PL", en: "EN", ru: "RU" };
  function vidItem(v) {
    const isNew = v.first_seen && (Date.now() - new Date(v.first_seen)) < 864e5 * 2 && (Date.now() - new Date(v.published)) < 864e5 * 3;
    return `<div class="vid"><a href="${esc(v.url)}" target="_blank" rel="noopener" tabindex="-1"><img loading="lazy" alt="" onerror="this.style.visibility='hidden'" src="${esc(v.thumb || `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`)}"></a>
      <div><div class="meta"><span class="a">${esc(v.author)}</span><span>${ago(v.published)}</span><span class="tag">${LANG[v.lang] || v.lang}</span>${v.priority === 1 ? '<span class="tag gold">P1</span>' : ""}${v.short ? '<span class="tag">short</span>' : ""}${isNew ? '<span class="tag new">nowy</span>' : ""}</div>
      <a class="tt" href="${esc(v.url)}" target="_blank" rel="noopener">${esc(v.title)}</a>
      ${v.levels?.length ? `<div class="meta" style="margin-top:4px">Poziomy w tytule: ${v.levels.map(l => "$" + nf(l)).join(", ")}</div>` : ""}
      ${v.desc ? `<div class="ds">${esc(v.desc)}</div>` : ""}</div></div>`;
  }
  function renderVids() {
    const list = VID.videos.filter(v => (!hideShorts || !v.short) && (vf === "all" || (vf === "p1" ? v.priority === 1 : vf.startsWith("lang:") ? v.lang === vf.slice(5) : v.channel === vf)));
    $("#allVids").innerHTML = list.length ? list.slice(0, 60).map(vidItem).join("") : '<p class="muted">Brak filmów dla tego filtra.</p>';
    const latest = []; const seen = new Set();
    for (const v of VID.videos) { if (v.short || seen.has(v.channel)) continue; seen.add(v.channel); latest.push(v); if (latest.length === 4) break; }
    $("#latestVids").innerHTML = latest.map(vidItem).join("") || '<p class="muted">Brak danych.</p>';
    if (latest[0]) $("#phVid").textContent = latest[0].author + ": " + latest[0].title;
  }
  function renderVidFilters(channels) {
    const opts = [["all", "Wszyscy"], ["p1", "Priorytet 1"], ["lang:pl", "PL"], ["lang:en", "EN"]].concat(channels.map(c => [c.key, c.name.replace(/ \(.*\)/, "")]));
    $("#vf").innerHTML = opts.map(([k, l]) => `<button class="chip ${k === vf ? "on" : ""}" data-f="${k}">${esc(l)}</button>`).join("") +
      `<button class="chip ${hideShorts ? "" : "on"}" data-s="1">${hideShorts ? "Pokaż shorty" : "Shorty widoczne"}</button>`;
  }
  $("#vf").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.s) hideShorts = !hideShorts; else vf = b.dataset.f;
    renderVidFilters(S.channels || []); renderVids();
  });
  function renderAnalyses(rows) {
    const stc = s => /byczy/.test(s) ? "green" : /niedźw/.test(s) ? "red" : "orange";
    $("#analyses").innerHTML = rows.map(r => `<div><div class="vid" style="grid-template-columns:1fr"><div>
      <div class="meta"><span class="a">${esc(r.author)}</span><span>${esc(r.date)}</span><span class="st ${stc(r.stance)}">${esc(r.stance)}</span></div>
      <div class="tt">${esc(r.title)}</div>
      ${r.numbers && r.numbers !== "—" ? `<div class="ds" style="-webkit-line-clamp:4">Liczby: ${esc(r.numbers)}</div>` : ""}
      ${r.bottom && r.bottom !== "—" ? `<div class="ds">Dołek wg autora: <b style="color:var(--tx)">${esc(r.bottom)}</b></div>` : ""}
      <div class="src">${isUrl(r.source) ? srcLink(r.source) : esc(r.source)}</div></div></div></div>`).join("");
  }

  /* ---------- makro ---------- */
  function renderC18(sig, hist, exp) {
    $("#c18sig").innerHTML = sig.map(r => `<div class="card"><div class="row"><div class="t">${esc(r.name)}</div><span class="st ${r.status}">${esc(r.status_label)}</span>
      <div class="d">Teraz: <b>${esc(r.current)}</b> <span class="muted">(${esc(r.date)})</span></div><div class="d">Historia: ${esc(r.hist)}</div><div class="d src">${srcLink(r.source)}</div></div></div>`).join("");
    $("#c18hist").innerHTML = table(["Szczyt", "Kryzys", "S&P 500", "BTC"], hist.map(r => `<tr class="${r.id === "2026" ? "cur" : ""}"><td>${esc(r.peak)}</td><td>${esc(r.label)}</td><td>${esc(r.spx)}</td><td>${esc(r.btc)}</td></tr>`)) +
      `<p class="s">Teoria Freda Harrisona to hipoteza na kilku obserwacjach. ${srcLink(hist[0]?.src)}</p>`;
    $("#c18exp").innerHTML = exp.map(r => `<div class="card"><h3>${esc(r.who)}</h3><div class="d muted">Szczyt: <b style="color:var(--tx)">${esc(r.peak)}</b></div><div class="d muted">Kryzys: <b style="color:var(--tx)">${esc(r.crisis)}</b></div><div class="s">${esc(r.detail)} · ${srcLink(r.src)}</div></div>`).join("");
  }
  function renderEtf(rows, inp) {
    const W = 600, H = 200, mid = H / 2, mx = Math.max(...rows.map(r => Math.abs(r.flow))) || 1, bw = W / rows.length;
    $("#etf").innerHTML = `<line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="rgba(150,220,205,.25)"/>` + rows.map((r, i) => {
      const h = (Math.abs(r.flow) / mx) * (mid - 18), y = r.flow >= 0 ? mid - h : mid;
      return `<rect x="${i * bw + 3}" y="${y}" width="${bw - 6}" height="${Math.max(h, 1)}" rx="3" fill="${r.flow >= 0 ? "#4fd1a5" : "#f07276"}"><title>${r.date}: ${nf(r.flow, 1)} mln USD</title></rect>` +
        (i % 3 === 0 ? `<text x="${i * bw + bw / 2}" y="${H - 2}" fill="#7f948f" font-size="11" text-anchor="middle">${r.date.slice(5)}</text>` : "");
    }).join("");
    const sum = rows.reduce((a, r) => a + r.flow, 0);
    $("#etfSrc").innerHTML = `Suma ${rows.length} sesji: ${sum >= 0 ? "+" : "−"}${nf(Math.abs(sum))} mln USD · ${srcLink(String(inp).split(" ")[0], "Farside")}`;
  }

  /* ---------- zapis e-mail ---------- */
  const form = $("#signup"), msg = $("#signupMsg");
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const email = $("#email").value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { msg.textContent = "Podaj poprawny adres e-mail."; msg.style.color = "var(--amber)"; return; }
    if (!$("#zgoda").checked) { msg.textContent = "Zaznacz zgodę, żebyśmy mogli napisać o starcie aplikacji."; msg.style.color = "var(--amber)"; return; }
    if (form.querySelector("[name=bot-field]").value) return;
    const endpoint = CFG.formEndpoint || (CFG.netlifyForms ? "/" : "");
    if (!endpoint) { msg.textContent = "Zapisy ruszą wkrótce: formularz nie jest jeszcze podłączony."; msg.style.color = "var(--amber)"; return; }
    $("#signupBtn").disabled = true; msg.textContent = "Wysyłam…"; msg.style.color = "var(--mu)";
    try {
      const body = new URLSearchParams(new FormData(form));
      const r = await fetch(endpoint, { method: "POST", body, headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" } });
      if (!r.ok) throw new Error(r.status);
      form.reset(); msg.textContent = "Dziękujemy! Damy znać, gdy aplikacja będzie gotowa."; msg.style.color = "var(--green)";
    } catch (err) { msg.textContent = "Nie udało się wysłać. Spróbuj ponownie za chwilę."; msg.style.color = "var(--red)"; }
    finally { $("#signupBtn").disabled = false; }
  });

  /* ---------- PWA ---------- */
  let deferred;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("#installBtn").hidden = false; });
  $("#installBtn").addEventListener("click", async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $("#installBtn").hidden = true; });
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});

  /* ---------- start ---------- */
  async function init() {
    const [snap, signals, rulers, bears, scen, halv, analogs, vids, analyses, chs, c18s, c18h, c18e, etf] = await Promise.all(
      ["snapshot", "signals", "rulers", "bears", "scenarios", "halv_tab", "analogs"].map(n => getJSON(`data/${n}.json`).catch(() => ({ rows: [] })))
        .concat([getJSON("data/videos_auto.json").catch(() => ({ videos: [], channels: [] })), data("videos").catch(() => []), getJSON("data/channels.json").catch(() => ({ channels: [] })),
          data("c18_signals").catch(() => []), data("c18_hist").catch(() => []), data("c18_experts").catch(() => []), getJSON("data/etf.json").catch(() => ({ rows: [] }))]));
    snap.rows.forEach(r => S.snap[r.id] = r);
    renderPrice(); refreshPrice(); setInterval(refreshPrice, CFG.priceRefreshMs);
    spark(90); fng();
    renderSignals(signals.rows); renderRulers(rulers.rows);
    renderBears(bears.rows); renderScen(scen.rows, scen.input?.[0]); renderHalv(halv.rows); renderAnalogs(analogs.rows);
    VID = vids; S.channels = chs.channels; renderVidFilters(chs.channels); renderVids();
    const fails = (vids.channels || []).filter(c => !c.ok).map(c => (chs.channels.find(x => x.key === c.key) || {}).name || c.key);
    $("#vidsUpd").innerHTML = `Lista odświeżana automatycznie z kanałów RSS YouTube. Ostatnie sprawdzenie: ${vids.updated ? new Date(vids.updated).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" }) : "—"}.` +
      (fails.length ? ` Chwilowo niedostępne: ${esc(fails.join(", "))}.` : "") + ` Kanał Strategy nie jest oficjalnie podlinkowany przez strategy.com.`;
    renderAnalyses(analyses);
    renderC18(c18s, c18h, c18e); renderEtf(etf.rows, etf.input?.[0]);
    $("#dataInfo").innerHTML = `Wskaźniki on-chain i makro: stan z ${dPL(S.snap.price?.date)} (aktualizowane ręcznie). Cena i sentyment: na żywo. Filmy: ${vids.updated ? ago(vids.updated) : "—"}.`;
  }
  init();
})();
