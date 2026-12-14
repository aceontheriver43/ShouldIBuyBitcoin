/* Should I Buy Bitcoin? – strona PWA. Bez frameworków. Dane użytkownika tylko w localStorage. */
(() => {
  "use strict";
  const CFG = Object.assign({ formEndpoint: "", netlifyForms: false, priceRefreshMs: 60000, feedProxy: "" }, window.SITE_CONFIG || {});
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nf = (x, d = 0) => x == null || isNaN(x) ? "—" : Number(x).toLocaleString("pl-PL", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (x, d = 1) => (x > 0 ? "+" : x < 0 ? "−" : "") + nf(Math.abs(x), d) + "%";
  const isUrl = s => /^https?:\/\//.test(s || "");
  const srcLink = (s, label = "źródło") => { if (!s) return ""; const f = String(s).split(/\s*;\s*/)[0]; return isUrl(f) ? `<a href="${esc(f)}" target="_blank" rel="noopener">${label}</a>` : esc(s); };
  const dPL = iso => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? esc(iso) : d.toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" }); };
  const ago = iso => { const s = (Date.now() - new Date(iso)) / 1000; if (isNaN(s)) return ""; if (s < 3600) return Math.max(1, Math.round(s / 60)) + " min temu"; if (s < 86400) return Math.round(s / 3600) + " godz. temu"; const d = Math.round(s / 86400); return d === 1 ? "wczoraj" : d + " dni temu"; };
  const num = v => { const x = parseFloat(String(v ?? "").replace(/\s/g, "").replace(",", ".")); return isFinite(x) ? x : null; };
  const CACHE = "sib-cache:";
  const save = (k, v) => { try { localStorage.setItem(CACHE + k, JSON.stringify({ t: Date.now(), v })); } catch (e) {} };
  const load = k => { try { return JSON.parse(localStorage.getItem(CACHE + k)); } catch (e) { return null; } };
  async function getJSON(url, ms = 9000) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
    try { const r = await fetch(url, { signal: c.signal, cache: "no-cache" }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); }
  }

  /* ---------- dane użytkownika ---------- */
  const UKEY = "sib:user";
  const DEF = { onboarded: false, mode: null, currency: "PLN", invested: null, avg: null, budget: null, extra: null, tx: [], experts: [], custom: [] };
  let U = Object.assign({}, DEF, (() => { try { return JSON.parse(localStorage.getItem(UKEY)); } catch (e) { return null; } })() || {});
  const saveU = () => { try { localStorage.setItem(UKEY, JSON.stringify(U)); } catch (e) {} };

  /* ---------- stan ---------- */
  const S = { snap: {}, live: null, experts: [], channels: [], vids: { videos: [] }, customVids: [], signals: [] };
  const priceIn = cur => { const L = S.live; if (cur === "PLN") return L?.pln ?? (S.snap.price && S.snap.usdpln ? S.snap.price.value * S.snap.usdpln.value : null); return L?.usd ?? S.snap.price?.value; };
  const usd = () => priceIn("USD");
  const money = (x, cur = U.currency) => x == null ? "—" : cur === "PLN" ? nf(x) + " zł" : "$" + nf(x);

  /* ---------- nawigacja ---------- */
  const VIEWS = [
    ["start", "Start", '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'],
    ["eksperci", "Eksperci", '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.5a3 3 0 0 1 0 6M18 14c2 .8 3 3 3 6"/>'],
    ["rynek", "Rynek", '<path d="M3 17l5-6 4 4 8-9"/><path d="M14 6h6v6"/>'],
    ["portfel", "Portfel", '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M16 12.5h2M3 10h18"/>'],
    ["faq", "FAQ", '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17.5v.1"/>'],
  ];
  $("#tabs").innerHTML = VIEWS.map(([id, l]) => `<button data-go="${id}">${l}</button>`).join("");
  $("#bnav").innerHTML = VIEWS.map(([id, l, ic]) => `<button data-go="${id}" aria-label="${l}"><svg viewBox="0 0 24 24">${ic}</svg>${l}</button>`).join("");
  function show(id, push = true) {
    if (!VIEWS.some(v => v[0] === id)) id = "start";
    $$(".view").forEach(v => v.classList.toggle("on", v.id === "v-" + id));
    $$("#tabs [data-go], #bnav [data-go]").forEach(b => b.classList.toggle("on", b.dataset.go === id));
    if (push) history.replaceState(null, "", "#" + id);
    window.scrollTo({ top: 0 });
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-go]"); if (b) { e.preventDefault(); show(b.dataset.go); }
    if (e.target.closest("[data-guide]")) { e.preventDefault(); openGuide(); }
  });
  window.addEventListener("hashchange", () => show(location.hash.slice(1), false));
  show(location.hash.slice(1) || "start", false);

  /* ---------- krok 1: rynek ---------- */
  function renderWhere() {
    const sn = S.snap, L = S.live, price = usd();
    if (!price || !sn.ath) return;
    const ath = sn.ath.value, days = Math.floor((Date.now() - new Date(sn.ath.date)) / 864e5), dd = (1 - price / ath) * 100;
    $("#price").textContent = "$" + nf(price); $("#topPrice").textContent = "$" + nf(price);
    const chg = $("#chg");
    if (L?.chg != null && !L.stale) { chg.className = "chg " + (L.chg >= 0 ? "up" : "dn"); chg.textContent = (L.chg >= 0 ? "▲ " : "▼ ") + pct(L.chg, 1) + " w 24 h"; } else { chg.className = ""; chg.textContent = ""; }
    $("#pricePln").textContent = "≈ " + money(priceIn("PLN"), "PLN") + (L && !L.stale ? " · CoinGecko, odświeżane co minutę" : "");
    $("#priceStale").hidden = !!(L && !L.stale);
    const low = sn.low?.value;
    $("#phase").innerHTML = `Trwa <b>bessa</b>. Cena jest <b>${nf(dd, 0)}% niżej</b> niż na szczycie z ${dPL(sn.ath.date)} ($${nf(ath)}). Od szczytu minęło <b>${nf(days)} dni</b>, a dawne bessy trwały od szczytu do dołka 363–410 dni.` +
      (low ? ` Najniżej w tym cyklu było <b>$${nf(low)}</b> (${dPL(sn.low.date)}), dziś cena jest ${pct((price / low - 1) * 100, 0)} od tego poziomu.` : "");
    const fg = S.fg;
    $("#mini3").innerHTML = [
      ["Od szczytu", "−" + nf(dd, 0) + "%", "dna: −78…−94%"],
      ["Nastroje", fg ? `${fg.v} <small>${fgName(fg.v)}</small>` : "—", fg ? (fg.live ? "dziś" : "ostatni odczyt") : ""],
      ["Sygnały dołka", S.signals.length ? `${S.signals.filter(s => s.status === "green").length}/${S.signals.length}` : "—", "spełnione"],
    ].map(([k, v, s]) => `<div><div class="k">${k}</div><div class="v2">${v}</div><div class="s">${s}</div></div>`).join("");
  }
  async function refreshPrice() {
    try {
      const j = await getJSON("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd,pln&include_24hr_change=true&include_last_updated_at=true");
      const b = j.bitcoin; S.live = { usd: b.usd, pln: b.pln, chg: b.usd_24h_change, at: (b.last_updated_at || Date.now() / 1000) * 1000 }; save("price", S.live);
    } catch (e) { const c = load("price"); if (c && (!S.live || S.live.stale)) S.live = Object.assign(c.v, { stale: true }); }
    renderPriceParts();
  }
  async function spark(days = 90) {
    const svg = $("#spark"), lab = $("#sparkLbl"); let pts;
    try { const j = await getJSON(`https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=${days}&interval=daily`); pts = j.prices; save("chart" + days, pts); }
    catch (e) { pts = load("chart" + days)?.v; }
    if (!pts || pts.length < 2) { svg.style.display = "none"; lab.textContent = ""; return; }
    svg.style.display = "";
    const ys = pts.map(p => p[1]), mn = Math.min(...ys), mx = Math.max(...ys), W = 600, H = 110, pad = 6;
    const X = i => (i / (pts.length - 1)) * W, Y = v => pad + (1 - (v - mn) / (mx - mn || 1)) * (H - 2 * pad);
    const d = ys.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join("");
    svg.innerHTML = `<defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3c07e" stop-opacity=".3"/><stop offset="1" stop-color="#e3c07e" stop-opacity="0"/></linearGradient></defs><path d="${d}L${W} ${H}L0 ${H}Z" fill="url(#sg)"/><path d="${d}" fill="none" stroke="#e3c07e" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
    lab.textContent = `Ostatnie 3 miesiące: od $${nf(mn)} do $${nf(mx)}`;
  }
  const fgName = v => v <= 25 ? "skrajny strach" : v <= 45 ? "strach" : v <= 55 ? "neutralnie" : v <= 75 ? "chciwość" : "skrajna chciwość";
  async function fng() {
    try { const j = await getJSON("https://api.alternative.me/fng/?limit=1"); S.fg = { v: +j.data[0].value, live: true }; save("fng", S.fg); }
    catch (e) { const c = load("fng"); S.fg = c ? { v: c.v.v, live: false } : S.snap.fg ? { v: S.snap.fg.value, live: false } : null; }
    renderWhere(); renderRulers();
  }

  /* ---------- krok 2: portfel ---------- */
  function portfolio() {
    const cur = U.currency, p = priceIn(cur);
    if (U.mode === "simple" && U.invested > 0 && U.avg > 0) { const btc = U.invested / U.avg; return { btc, invested: U.invested, avg: U.avg, value: p ? btc * p : null }; }
    if (U.mode === "tx" && U.tx.length) {
      let btc = 0, inv = 0; U.tx.forEach(t => { if (t.amount > 0 && t.price > 0) { btc += t.amount / t.price; inv += t.amount; } });
      if (btc > 0) return { btc, invested: inv, avg: inv / btc, value: p ? btc * p : null };
    }
    return null;
  }
  function renderMine() {
    const el = $("#mineBody"), pf = portfolio(), p = priceIn(U.currency);
    if (!U.mode) { el.innerHTML = `<p class="muted">Nie wiemy jeszcze, czy masz bitcoina. Przewodnik zapyta o to w 20 sekund.</p><button class="btn" data-guide>Uzupełnij</button>`; return; }
    if (U.mode === "none") {
      el.innerHTML = `<p class="plain">Jeszcze nie inwestujesz${U.budget ? `. Planowany budżet: <b>${money(U.budget)}</b>` : ""}.</p>` +
        (U.budget && p ? `<p class="muted">Za tę kwotę dziś kupisz ok. <b>${nf(U.budget / p, 5)} BTC</b>. Krok 4 pokazuje, jak można rozłożyć zakupy na części.</p>` : "") +
        `<button class="btn ghost" data-go="portfel">Zmień</button>`; return;
    }
    if (!pf) { el.innerHTML = `<p class="muted">Brakuje kwoty albo średniej ceny.</p><button class="btn ghost" data-go="portfel">Uzupełnij portfel</button>`; return; }
    const res = pf.value != null ? pf.value - pf.invested : null, resP = pf.value != null ? (pf.value / pf.invested - 1) * 100 : null;
    const be = p ? (pf.avg / p - 1) * 100 : null;
    el.innerHTML = `<div class="pf-grid">
      <div><div class="k">Masz</div><div class="v2">${nf(pf.btc, 5)} BTC</div></div>
      <div><div class="k">Warte dziś</div><div class="v2">${money(pf.value)}</div></div>
      <div><div class="k">Wynik</div><div class="v2" style="color:${res >= 0 ? "var(--green)" : "var(--red)"}">${res == null ? "—" : (res >= 0 ? "+" : "−") + money(Math.abs(res))} <small>${resP == null ? "" : pct(resP, 0)}</small></div></div>
      <div><div class="k">Twoja średnia cena</div><div class="v2">${money(pf.avg)}</div></div></div>
      <p class="plain">${be == null ? "" : be > 0 ? `Żeby wyjść na zero, cena musi wzrosnąć o <b>${nf(be, 0)}%</b>.` : `Jesteś <b>${nf(-be, 0)}% nad</b> swoją średnią ceną.`} Wynik to szacunek, nie rozliczenie podatkowe.</p>
      <button class="btn ghost" data-go="portfel">Edytuj portfel</button>`;
  }

  /* ---------- krok 3: eksperci ---------- */
  const ACT = { buy: ["Kupuje", "green"], wait: ["Czeka niżej", "orange"], cautious: ["Ostrożny", "orange"], out: ["Wyszedł z BTC", "red"], none: ["Brak analizy", "blue"] };
  const selExperts = () => S.experts.filter(e => U.experts.includes(e.key));
  function renderConsensus() {
    const el = $("#consensus"), sel = selExperts(), customN = U.custom.length;
    if (sel.length + customN < 3) {
      el.innerHTML = `<p class="muted">Wybierz co najmniej 3 ekspertów, a zobaczysz, co razem mówią.${sel.length ? ` Wybrano: ${sel.length}.` : ""}</p><button class="btn" data-go="eksperci">Wybierz ekspertów</button>`; return;
    }
    const known = sel.filter(e => e.stance.action !== "none"), n = { buy: 0, wait: 0, cautious: 0, out: 0 };
    known.forEach(e => n[e.stance.action]++);
    const tot = known.length;
    let head;
    if (!tot) head = "Wybrani eksperci nie mają jeszcze przeanalizowanych stanowisk.";
    else if (n.buy / tot > .5) head = `Większość Twoich ekspertów <b>kupuje</b> (${n.buy} z ${tot}).`;
    else if ((n.wait + n.cautious) / tot > .5) head = `Większość Twoich ekspertów jest <b>ostrożna albo czeka na niższe ceny</b> (${n.wait + n.cautious} z ${tot}).`;
    else head = `Twoi eksperci są <b>podzieleni</b>: ${n.buy} kupuje, ${n.wait + n.cautious} czeka lub jest ostrożnych${n.out ? `, ${n.out} wyszło z BTC` : ""}.`;
    const outs = known.filter(e => e.stance.action === "out");
    el.innerHTML = `<p class="plain">${head}</p>
      <div class="tally" style="margin:8px 0 12px">${["buy", "wait", "cautious", "out"].map(k => n[k] ? `<span style="width:${n[k] / tot * 100}%;background:var(--${k === "buy" ? "green" : k === "out" ? "red" : "amber"})"></span>` : "").join("")}</div>
      ${outs.length ? `<p class="warn">⚠ ${outs.map(e => esc(e.name)).join(", ")} ${outs.length > 1 ? "sprzedali" : "sprzedał"} większość BTC. Jest to zmiana stanowiska, którą warto znać.</p>` : ""}
      <div class="ex-mini">${sel.map(e => `<div class="exm"><div><b>${esc(e.name)}</b> <span class="st ${ACT[e.stance.action][1]}">${esc(e.stance.label)}</span></div>
        <div class="s">Dołek wg autora: ${esc(e.stance.bottom)} · ${dPL(e.stance.date)} · ${srcLink(e.stance.src)}</div></div>`).join("")}
        ${U.custom.map(c => `<div class="exm"><div><b>${esc(c.title || c.handle || c.id)}</b> <span class="st blue">własny kanał</span></div><div class="s">Pokazujemy tylko filmy, bez analizy stanowiska.</div></div>`).join("")}</div>
      <p class="s">To opinie tych osób, a nie rekomendacja. To, że kilku twórców się zgadza, nie jest niezależnym dowodem, bo często patrzą na te same dane.</p>`;
  }

  /* ---------- krok 4: transze ---------- */
  function renderPlan() {
    const el = $("#planBody"), p = usd(), pc = priceIn(U.currency);
    const sel = selExperts();
    if (!p) { el.innerHTML = ""; return; }
    const amount = U.mode === "none" ? U.budget : U.extra;
    const lv = []; sel.forEach(e => (e.stance.levels || []).forEach(l => { if (l < p * 0.97) lv.push({ l, who: e.name }); }));
    lv.sort((a, b) => b.l - a.l);
    const merged = []; lv.forEach(x => { const m = merged.find(y => Math.abs(y.l - x.l) / y.l < 0.06); if (m) { if (!m.who.includes(x.who)) m.who.push(x.who); } else merged.push({ l: x.l, who: [x.who] }); });
    const levels = merged.slice(0, 3);
    const parts = [{ l: p, who: ["teraz"] }].concat(levels);
    const each = amount ? amount / parts.length : null, fx = pc / p;
    el.innerHTML = `<p class="muted" style="margin-top:0">Doświadczeni inwestorzy rzadko kupują wszystko naraz. Tonie Kapitał opisuje, że gdy w 2022 r. wszedł połową oszczędności jednocześnie, stracił ponad 50%. Poniżej przykład podziału na części: dziś plus poziomy wskazane przez Twoich ekspertów.</p>
      <label class="fld">${U.mode === "none" ? "Kwota do zainwestowania" : "Ile chcesz jeszcze dołożyć?"} (${U.currency})<input type="text" inputmode="decimal" id="planAmt" value="${amount ?? ""}" placeholder="np. 10000"></label>
      ${levels.length ? "" : `<p class="warn">Twoi eksperci nie podali poziomów poniżej obecnej ceny. Pokazujemy więc zakup w jednej części. Możesz też dzielić zakupy w czasie, np. co miesiąc (DCA).</p>`}
      <div class="tr">${parts.map((x, i) => `<div class="tr-row"><div class="tr-n">${i + 1}</div><div><b>${i ? "$" + nf(x.l) : "Dziś, $" + nf(x.l)}</b><div class="s">${i ? "wskazał(a): " + esc(x.who.join(", ")) + ` · ${nf((1 - x.l / p) * 100, 0)}% niżej` : "cena bieżąca"}</div></div>
        <div class="tr-amt">${each ? money(each) : "—"}<div class="s">${each ? nf(each / (x.l * fx), 5) + " BTC" : ""}</div></div></div>`).join("")}</div>
      <p class="s">Przykład matematyczny (równe części), a nie rekomendacja. Niższe poziomy mogą nie zostać osiągnięte i wtedy część pieniędzy zostanie niewydana. Cena może też spaść poniżej wszystkich poziomów.</p>`;
    $("#planAmt").addEventListener("change", e => { const v = num(e.target.value); if (U.mode === "none") U.budget = v; else U.extra = v; saveU(); renderPlan(); renderMine(); });
  }

  /* ---------- lista ekspertów ---------- */
  function expertCard(e) {
    const on = U.experts.includes(e.key), s = e.stance, ch = S.channels.find(c => c.key === e.key);
    return `<div class="card ex ${on ? "on" : ""}">
      <label class="ex-head"><input type="checkbox" data-ex="${e.key}" ${on ? "checked" : ""}><span class="ex-name">${esc(e.name)}</span>${e.top5 ? '<span class="tag gold">polecany</span>' : ""}<span class="tag">${esc(e.lang.toUpperCase())}</span></label>
      <div class="ex-row"><span class="st ${ACT[s.action][1]}">${esc(s.label)}</span><span class="s">${dPL(s.date)} · ${srcLink(s.src, "film/wpis")}${s.src2 ? " · " + srcLink(s.src2, "drugi") : ""}</span></div>
      <details><summary>Jak myśli i co robi</summary>
        <dl><dt>Jak myśli</dt><dd>${esc(e.style)}</dd>
        <dt>Dołek wg autora</dt><dd>${esc(s.bottom)}</dd>
        <dt>Jak wchodzi</dt><dd>${esc(s.entry)}${s.tranches && s.tranches !== "—" ? ` <span class="muted">(części: ${esc(s.tranches)})</span>` : ""}</dd>
        ${s.allocation ? `<dt>Ile ma w krypto</dt><dd>${esc(s.allocation)}</dd>` : ""}
        ${s.exit ? `<dt>Plan wyjścia / cele</dt><dd>${esc(s.exit)}</dd>` : ""}
        ${s.risk ? `<dt>Ryzyko wg autora</dt><dd>${esc(s.risk)}</dd>` : ""}
        ${s.change ? `<dt>Zmiana zdania</dt><dd>${esc(s.change)}</dd>` : ""}
        ${s.lesson ? `<dt>Lekcja</dt><dd>${esc(s.lesson)}</dd>` : ""}
        ${(() => { const t = trackFor(e.key); return t.length ? `<dt>Dawne prognozy</dt><dd>${t.map(r => `${esc(r.cycle)}: ${esc(r.forecast_display)} → <span class="st ${trCls(r.status)}">${esc(r.status)}</span>`).join("<br>")}</dd>` : ""; })()}
        ${ch ? `<dt>Kanał</dt><dd><a href="https://www.youtube.com/${esc(ch.handle)}" target="_blank" rel="noopener">${esc(ch.handle)}</a>${ch.note ? ` <span class="muted">${esc(ch.note)}</span>` : ""}</dd>` : ""}</dl>
      </details></div>`;
  }
  function renderExperts() {
    const top = S.experts.filter(e => e.top5), rest = S.experts.filter(e => !e.top5);
    $("#expertList").innerHTML = `<h3 class="sub">5 polecanych</h3>${top.map(expertCard).join("")}<h3 class="sub">Pozostali</h3>${rest.map(expertCard).join("")}`;
    const n = U.experts.length + U.custom.length;
    $("#pickCount").innerHTML = n >= 3 ? `<span class="st green">Wybrano ${n}</span> Gotowe. Pulpit pokazuje teraz zdanie tych osób.` : `<span class="st orange">Wybrano ${n} z min. 3</span> Zaznacz jeszcze ${3 - n}.`;
  }
  $("#expertList").addEventListener("change", e => {
    const k = e.target.dataset.ex; if (!k) return;
    U.experts = e.target.checked ? [...new Set([...U.experts, k])] : U.experts.filter(x => x !== k);
    saveU(); renderAll();
  });

  /* ---------- własne kanały ---------- */
  function parseChannel(s) {
    s = (s || "").trim();
    let m = s.match(/(UC[\w-]{22})/); if (m) return { id: m[1] };
    m = s.match(/(?:youtube\.com\/)?(@[\w.\-]{3,40})/); if (m) return { handle: m[1] };
    return null;
  }
  async function proxyFeed(id) {
    const r = await fetch(`${CFG.feedProxy.replace(/\/$/, "")}/feed?id=${encodeURIComponent(id)}`); if (!r.ok) throw new Error(r.status);
    const xml = new DOMParser().parseFromString(await r.text(), "text/xml"), NS = "http://www.youtube.com/xml/schemas/2015", M = "http://search.yahoo.com/mrss/";
    const author = xml.querySelector("feed > title")?.textContent || "";
    return { author, videos: [...xml.getElementsByTagName("entry")].slice(0, 8).map(en => {
      const vid = en.getElementsByTagNameNS(NS, "videoId")[0]?.textContent, url = en.querySelector("link")?.getAttribute("href") || "";
      return { id: vid, channel: "custom:" + id, author, lang: "", priority: 3, title: en.querySelector("title")?.textContent, published: en.querySelector("published")?.textContent, url, short: url.includes("/shorts/"), thumb: en.getElementsByTagNameNS(M, "thumbnail")[0]?.getAttribute("url"), desc: "", levels: [] };
    }) };
  }
  async function loadCustom() {
    S.customVids = [];
    if (!CFG.feedProxy) return;
    for (const c of U.custom.filter(c => c.id)) {
      try { const f = await proxyFeed(c.id); if (!c.title && f.author) { c.title = f.author; saveU(); } S.customVids.push(...f.videos); save("cv:" + c.id, f.videos); }
      catch (e) { const k = load("cv:" + c.id); if (k) S.customVids.push(...k.v); }
    }
  }
  function renderCustom() {
    $("#customList").innerHTML = U.custom.length ? `<div class="rows mt">${U.custom.map((c, i) => `<div class="row"><div class="t">${esc(c.title || c.handle || c.id)}</div><button class="link" data-rm="${i}">Usuń</button>
      <div class="d">${c.id ? `<a href="https://www.youtube.com/channel/${esc(c.id)}" target="_blank" rel="noopener">otwórz kanał</a>` : esc(c.handle)}${CFG.feedProxy ? "" : " · filmy pojawią się po włączeniu pośrednika (patrz FAQ)"}</div></div>`).join("")}</div>` : "";
  }
  $("#customList").addEventListener("click", e => { const i = e.target.dataset.rm; if (i == null) return; U.custom.splice(+i, 1); saveU(); renderCustom(); renderAll(); });
  $("#addCh").addEventListener("submit", async e => {
    e.preventDefault(); const msg = $("#chMsg"), p = parseChannel($("#chUrl").value);
    if (!p) { msg.textContent = "Nie rozpoznaję linku. Wklej adres kanału z @nazwą albo /channel/UC…"; msg.style.color = "var(--amber)"; return; }
    const known = S.channels.find(c => c.id === p.id || (p.handle && c.handle.toLowerCase() === p.handle.toLowerCase()));
    if (known) { U.experts = [...new Set([...U.experts, known.key])]; saveU(); renderAll(); msg.textContent = `${known.name} jest już na liście ekspertów. Zaznaczyliśmy go.`; msg.style.color = "var(--green)"; return; }
    if (U.custom.some(c => (p.id && c.id === p.id) || (p.handle && c.handle === p.handle))) { msg.textContent = "Ten kanał już dodano."; return; }
    if (p.handle && CFG.feedProxy) {
      msg.textContent = "Szukam kanału…"; msg.style.color = "var(--mu)";
      try { const r = await getJSON(`${CFG.feedProxy.replace(/\/$/, "")}/resolve?h=${encodeURIComponent(p.handle)}`); if (!r.id) throw 0; p.id = r.id; p.title = r.title; }
      catch (err) { msg.textContent = "Nie znaleziono kanału o tej nazwie."; msg.style.color = "var(--red)"; return; }
    }
    U.custom.push(p); saveU(); $("#chUrl").value = "";
    msg.textContent = CFG.feedProxy ? "Dodano. Wczytuję filmy…" : "Dodano. Filmy z własnych kanałów pojawią się, gdy administrator włączy pośrednika (FAQ)."; msg.style.color = "var(--green)";
    renderCustom(); await loadCustom(); renderAll();
  });

  /* ---------- filmy ---------- */
  let vf = "all", hideShorts = true;
  const LANG = { pl: "PL", en: "EN", ru: "RU" };
  function vidItem(v) {
    const isNew = v.first_seen && (Date.now() - new Date(v.first_seen)) < 864e5 * 2 && (Date.now() - new Date(v.published)) < 864e5 * 3;
    return `<div class="vid"><a href="${esc(v.url)}" target="_blank" rel="noopener" tabindex="-1"><img loading="lazy" alt="" onerror="this.style.visibility='hidden'" src="${esc(v.thumb || `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`)}"></a>
      <div><div class="meta"><span class="a">${esc(v.author)}</span><span>${ago(v.published)}</span>${LANG[v.lang] ? `<span class="tag">${LANG[v.lang]}</span>` : ""}${v.short ? '<span class="tag">short</span>' : ""}${isNew ? '<span class="tag new">nowy</span>' : ""}</div>
      <a class="tt" href="${esc(v.url)}" target="_blank" rel="noopener">${esc(v.title)}</a>
      ${v.levels?.length ? `<div class="meta" style="margin-top:4px">Poziomy w tytule: ${v.levels.map(l => "$" + nf(l)).join(", ")}</div>` : ""}
      ${v.desc ? `<div class="ds">${esc(v.desc)}</div>` : ""}</div></div>`;
  }
  function myVideos() {
    const keys = U.experts.length ? U.experts : S.experts.filter(e => e.top5).map(e => e.key);
    return S.vids.videos.filter(v => keys.includes(v.channel)).concat(S.customVids).sort((a, b) => String(b.published).localeCompare(String(a.published)));
  }
  function renderVids() {
    const all = myVideos();
    const list = all.filter(v => (!hideShorts || !v.short) && (vf === "all" || v.channel === vf));
    $("#allVids").innerHTML = list.length ? list.slice(0, 50).map(vidItem).join("") : '<p class="muted">Brak filmów dla tego wyboru.</p>';
    const latest = [], seen = new Set(); for (const v of all) { if (v.short || seen.has(v.channel)) continue; seen.add(v.channel); latest.push(v); if (latest.length === 3) break; }
    $("#latestVids").innerHTML = latest.map(vidItem).join("") || '<p class="muted">Brak filmów.</p>';
    const chs = [...new Set(all.map(v => v.channel))];
    $("#vf").innerHTML = [["all", "Wszyscy wybrani"]].concat(chs.map(k => [k, (S.experts.find(e => e.key === k) || {}).name || all.find(v => v.channel === k)?.author || k])).map(([k, l]) => `<button class="chip ${k === vf ? "on" : ""}" data-f="${esc(k)}">${esc(l)}</button>`).join("") +
      `<button class="chip ${hideShorts ? "" : "on"}" data-s="1">${hideShorts ? "Pokaż shorty" : "Shorty widoczne"}</button>`;
  }
  $("#vf").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.s) hideShorts = !hideShorts; else vf = b.dataset.f; renderVids(); });

  /* ---------- trafność prognoz ---------- */
  const TR_MAP = [["Trader21", "t21"], ["Tonie Kapitał", "tk"], ["Phil Konieczny", "phil"], ["Crypto Stasiak", "stasiak"], ["Stanek", "stanek"], ["Kamil Jarz", "jarzombek"], ["Benjamin Cowen", "cowen"], ["Michael Saylor", "strategy"], ["Pifagor", "pifagor"]];
  const trKey = name => (TR_MAP.find(([p]) => String(name).startsWith(p)) || [])[1] || null;
  const trCls = st => /^trafna/.test(st) ? "green" : /^chybiona/.test(st) ? "red" : "orange";
  let trf = "mine";
  function trackFor(key) { return ((S.track && S.track.rows) || []).filter(r => trKey(r.expert) === key); }
  function renderTrack(tr) {
    const rows = (tr && tr.rows) || [];
    if (!rows.length) { $("#track").innerHTML = `<p class="plain" style="margin-top:0">W przygotowaniu.</p>`; return; }
    const mine = rows.filter(r => U.experts.includes(trKey(r.expert)));
    const F = { mine: ["Twoi eksperci", mine], pl: ["Polscy", rows.filter(r => r.group === "pl")], global: ["Światowi", rows.filter(r => r.group === "global")], all: ["Wszyscy", rows] };
    if (trf === "mine" && !mine.length) trf = "all";
    const list = F[trf][1].slice().sort((a, b) => Math.abs(b.error_pct ?? -1) - Math.abs(a.error_pct ?? -1));
    const st = tr.stats || {};
    $("#track").innerHTML = `<p class="plain" style="margin-top:0">${esc(tr.lesson || "")}</p>
      <div class="pf-grid mt"><div><div class="k">Prognozy szczytu za wysokie</div><div class="v2">${st.n_top_too_high ?? "—"} <small>z ${st.n_top ?? "—"}</small></div></div><div><div class="k">Mediana błędu szczytu</div><div class="v2">+${nf(st.median_error_top_pct, 0)}%</div></div><div><div class="k">Mediana błędu dołka</div><div class="v2">${nf(st.median_abs_error_low_pct, 0)}%</div></div><div><div class="k">Prognoz w zestawieniu</div><div class="v2">${st.n_total ?? rows.length}</div></div></div>
      <div class="filters mt" id="trf">${Object.entries(F).map(([k, [l, a]]) => `<button class="chip ${k === trf ? "on" : ""}" data-t="${k}" ${a.length ? "" : "disabled"}>${l} (${a.length})</button>`).join("")}</div>
      <div class="list">${list.map(r => `<div class="trk"><div class="meta"><span class="a">${esc(r.expert)}</span><span>cykl ${esc(r.cycle)} · ${esc(r.type)} · ${esc(r.date)}</span>${r.certainty === "niepewne" ? '<span class="tag">niepewne</span>' : ""}</div>
        <div class="tt">${esc(r.claim)}</div>
        <div class="trk-v"><div><div class="k">Prognoza</div><b>${esc(r.forecast_display)}</b></div><div><div class="k">Wynik</div><b>${esc(r.actual_display)}</b></div><div><div class="k">Błąd</div><b class="${r.error_pct == null ? "" : Math.abs(r.error_pct) <= 10 ? "ok" : "bad"}">${r.error_pct == null ? "—" : (r.error_pct > 0 ? "+" : "−") + nf(Math.abs(r.error_pct), 0) + "%"}</b></div></div>
        <div class="row" style="margin-top:6px"><span class="st ${trCls(r.status)}">${esc(r.status)}</span><span class="s">${r.source_url ? srcLink(r.source_url) : esc(r.source_note || "")}</span>${r.note ? `<div class="d">${esc(r.note)}</div>` : ""}</div></div>`).join("")}</div>
      <p class="s">${esc(tr.description || "")}${(tr.missing || []).length ? " Brakuje: " + esc(tr.missing.join(" ")) : ""} Stan z ${dPL(tr.updated)}.</p>`;
  }
  $("#track").addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (!b) return; trf = b.dataset.t; renderTrack(S.track); });

  /* ---------- rynek ---------- */
  const PLAIN = { mvrv: "Przeciętny posiadacz jest na stracie", rp: "Cena poniżej średniego kosztu zakupu wszystkich monet", lth: "Cena poniżej kosztu długoterminowych inwestorów", "200w": "Cena poniżej średniej z 200 tygodni", fg: "Skrajny strach na rynku", loss: "Panika: rekordowe straty sprzedających", lthsopr: "Długoterminowi sprzedają ze stratą", time: "Bessa trwa tyle co dawne", oi: "Spekulanci z dźwignią wyczyszczeni", fed: "Fed przestaje podnosić stopy", dd: "Spadek od szczytu jak w trendzie dawnych bess", puell: "Górnicy zarabiają bardzo mało", hr: "Górnicy kończą kapitulację", mvrvz: "Wycena skrajnie niska (Z-Score)", nupl: "Rynek jako całość na stracie" };
  const ST = { green: "Spełniony", orange: "Blisko", red: "Niespełniony" };
  function renderSignals(rows) {
    S.signals = rows;
    const n = { green: 0, orange: 0, red: 0 }; rows.forEach(r => n[r.status]++); const tot = rows.length || 1;
    $("#tally").innerHTML = ["green", "orange", "red"].map(k => `<span style="width:${(n[k] / tot) * 100}%;background:var(--${k === "orange" ? "amber" : k})"></span>`).join("");
    $("#tallyTxt").innerHTML = `<div class="v">${n.green} <small>z ${rows.length}</small></div><p class="plain" style="margin:4px 0 0">warunków z dawnych dołków jest spełnionych, ${n.orange} jest blisko, a ${n.red} nie są spełnione.${S.sighist ? ` Dla porównania na dołku z 2018 r. spełnionych było ${S.sighist.s2018} z ${S.sighist.n}, a w 2022 r. ${S.sighist.s2022} z ${S.sighist.n}.` : ""}</p>`;
    const order = { green: 0, orange: 1, red: 2 };
    $("#sigSimple").innerHTML = rows.slice().sort((a, b) => order[a.status] - order[b.status]).map(r => `<div class="row"><div class="t">${esc(PLAIN[r.id] || r.name)}</div><span class="st ${r.status}">${ST[r.status]}</span><div class="d">${esc(r.name)}: teraz ${esc(r.current)}</div></div>`).join("");
    $("#signals").innerHTML = rows.map(r => `<div class="card"><div class="row"><div class="t">${esc(r.name)}</div><span class="st ${r.status}">${esc(r.status_label || ST[r.status])}</span>
      <div class="d">Teraz: <b>${esc(r.current)}</b>${r.best && r.best !== "—" ? ` · najlepszy odczyt: <b>${esc(r.best)}</b>` : ""}</div><div class="d">Na dołkach: ${esc(r.hist)}</div><div class="d">Próg: ${esc(r.rule)}</div>
      ${r.note ? `<div class="d">${esc(r.note)}</div>` : ""}<div class="d src">Wiarygodność: ${esc(r.reliability)} · ${srcLink(r.source)}</div></div></div>`).join("");
  }
  function niceStep(span) { const raw = span / 3, m = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / m; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * m; }
  function liveNow(r) {
    const p = usd(), sn = S.snap;
    if (!p) return r.now;
    if (r.id === "dd" && sn.ath) return -(1 - p / sn.ath.value) * 100;
    if (r.id === "days" && sn.ath) return Math.floor((Date.now() - new Date(sn.ath.date)) / 864e5);
    if (r.id === "rp" && sn.rp) return p / sn.rp.value;
    if (r.id === "ma200w" && sn.ma200w) return (p / sn.ma200w.value - 1) * 100;
    if (r.id === "fg" && S.fg) return S.fg.v;
    return r.now;
  }
  function renderRulers(rows) {
    if (rows) S.rulers = rows; rows = S.rulers || [];
    $("#rulers").innerHTML = `<p class="muted" style="margin-top:0">Każda linia to jeden wskaźnik. <b style="color:var(--teal)">Zielone kropki</b> to odczyty na dołkach poprzednich bess, <b style="color:var(--red)">czerwona</b> to najniższy odczyt tej bessy, a <b style="color:var(--gold)">złota</b> to dziś. Lewa strona zawsze oznacza „bliżej dołka”.</p>` + rows.map(r => {
      const now = liveNow(r), inv = r.id === "days";
      const pts = [["2011", r.h2011], ["2015", r.h2015], ["2018", r.h2018], ["2022", r.h2022]].filter(p => p[1] != null);
      const vals = pts.map(p => p[1]).concat([now, r.low].filter(v => v != null));
      let mn = Math.min(...vals), mx = Math.max(...vals); const sp0 = mx - mn || Math.abs(mx) || 1;
      const step = niceStep(sp0); mn = Math.floor((mn - sp0 * .04) / step) * step; mx = Math.ceil((mx + sp0 * .04) / step) * step;
      const P = v => { const x = ((v - mn) / (mx - mn)) * 100; return inv ? 100 - x : x; };
      const dec = r.unit === "%" || r.unit === "d" || step >= 1 ? 0 : step < 0.1 ? 2 : 1;
      const fmtT = v => r.unit === "%" ? nf(v, 0) + "%" : r.unit === "d" ? nf(v) : nf(v, dec);
      const fmt = v => r.unit === "%" ? nf(v, 0) + "%" : r.unit === "d" ? nf(v) + " d" : nf(v, Math.abs(v - Math.round(v)) < 1e-9 ? 0 : 2);
      const ticks = []; for (let t = mn; t <= mx + step / 2; t += step) { const v = +t.toFixed(6); ticks.push(Math.abs(v) < 1e-9 ? 0 : v); }
      const ord = pts.slice().sort((x, y) => P(x[1]) - P(y[1])).map(p => p[0]);
      // najpłytszy dawny dołek = najdalej od lewej strony
      const shallow = pts.slice().sort((x, y) => P(y[1]) - P(x[1]))[0];
      let verdict = "";
      if (shallow) {
        const inZone = P(now) <= P(shallow[1]);
        const gap = Math.abs(now - shallow[1]);
        const gapTxt = r.unit === "%" ? nf(gap, 0) + " pkt proc." : r.unit === "d" ? nf(gap) + " dni" : nf(gap, 2);
        verdict = inZone ? `<span class="st green">w strefie dawnych dołków</span>` : `<span class="st orange">brakuje ${gapTxt}</span> <span class="s">do najpłytszego dawnego dołka (${shallow[0]}: ${fmt(shallow[1])})</span>`;
      }
      return `<div class="ruler"><div class="row"><div class="t">${esc(r.name)}</div><div class="muted num">teraz <b style="color:var(--gold)">${fmt(now)}</b>${r.approx === "tak" ? " ≈" : ""}</div></div>
        <div class="verdict">${verdict}</div>
        <div class="bar">
          ${ticks.map(t => `<div class="tk" style="left:${P(t)}%"></div><div class="tkl${P(t) < 4 ? " le" : P(t) > 96 ? " re" : ""}" style="left:${P(t)}%">${fmtT(t)}</div>`).join("")}
          <div class="axis"></div>
          ${pts.map(([y, v]) => `<div class="pt h" style="left:${P(v)}%"></div><div class="lbl r${ord.indexOf(y) % 3}${P(v) < 12 ? " le" : P(v) > 88 ? " re" : ""}" style="left:${P(v)}%">${y} · ${fmt(v)}</div>`).join("")}
          ${r.low != null ? `<div class="pt low" style="left:${P(r.low)}%" title="najniżej w tej bessie: ${fmt(r.low)}"></div>` : ""}
          <div class="pt now" style="left:${P(now)}%" title="teraz: ${fmt(now)}"></div>
        </div>
        <div class="ends"><span>← bliżej dołka</span><span>dalej od dołka →</span></div>
        ${r.low != null ? `<div class="s">Najniżej w tej bessie: <b style="color:var(--red)">${fmt(r.low)}</b></div>` : ""}</div>`;
    }).join("") + `<p class="s">Odczyty historyczne oznaczone ≈ są przybliżone. „Teraz” dla spadku od ATH, dni, Realized Price, średniej 200W i Fear &amp; Greed liczymy z bieżącej ceny, pozostałe pochodzą z ostatniej ręcznej aktualizacji.</p>`;
  }
  function renderBears(rows) {
    $("#bears").innerHTML = rows.map(r => `<div class="hbar"><div class="top2"><span><b>${esc(r.cycle)}</b> <span class="muted">${esc(r.peak)} → ${esc(r.low)}</span></span><span class="num" style="color:${r.current === "tak" ? "var(--gold)" : "var(--red)"}">−${nf(r.drawdown, 1)}%</span></div>
      <div class="track"><div class="fill" style="width:${r.drawdown}%;background:${r.current === "tak" ? "var(--gold)" : "linear-gradient(90deg,#7a3a3c,var(--red))"}"></div></div><div class="note">${nf(r.days)} dni od szczytu do dołka${r.current === "tak" ? " (na razie)" : ""}</div></div>`).join("") + `<p class="s">Ceny w USD.</p>`;
  }
  const SC = { A: "var(--green)", B: "var(--amber)", C: "#f29a5b", D: "var(--red)" };
  function renderScen(rows, inp) {
    $("#scen").innerHTML = rows.map(r => `<div class="hbar"><div class="top2"><span><b>${esc(r.zone)}</b> <span class="muted num">${esc(r.range)} USD</span></span><span class="num">${esc(r.prob_disp)}</span></div><div class="track"><div class="fill" style="width:${r.prob}%;background:${SC[r.id] || "var(--teal)"}"></div></div><div class="note">${esc(r.basis)}</div></div>`).join("");
    $("#scenNote").textContent = "Udziały policzone modelem (analogie Realized Price i dojrzałość wskaźników): " + (inp || "") + ". To orientacyjna ocena oparta na kilku cyklach, a nie prawdopodobieństwo statystyczne.";
  }
  const table = (head, rows, cls = []) => `<table><thead><tr>${head.map((h, i) => `<th class="${cls[i] || ""}">${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>`;
  function renderHalv(rows) {
    $("#halv").innerHTML = table(["Halving", "Cena", "Dołek→halving", "Halving→szczyt", "Szczyt", "Mnożnik"], rows.map(r => `<tr class="${r.current === "tak" ? "cur" : ""}"><td>${esc(r.cycle)}<div class="src">${esc(r.halving)}</div></td><td class="n">${r.h_price ? "$" + nf(r.h_price) : "—"}</td><td class="n">${esc(r.bottom_to_h)} d</td><td class="n">${esc(r.h_to_peak)} d</td><td>${esc(r.peak)}</td><td class="n">${r.mult_peak ? "×" + nf(r.mult_peak, 1) : "—"}</td></tr>`), ["", "n", "n", "n", "", "n"]) +
      `<p class="s">Emisja: 450 BTC dziennie po 2024 r., 225 po 2028 r. i 112,5 po 2032 r. Mniejsza emisja nie gwarantuje wzrostów, jeśli nie ma popytu.</p>`;
  }
  function renderAnalogs(rows) { $("#analogs").innerHTML = table(["Cykl", "Przebicie RP", "Dołek", "Dalszy spadek"], rows.map(r => `<tr class="${r.cycle === "2026" ? "cur" : ""}"><td>${esc(r.cycle)}</td><td>${esc(r.cross)}</td><td>${esc(r.final)}</td><td>${esc(r.extra_disp)}</td></tr>`)) + `<p class="s">Odczyty z lat 2015–2022 są przybliżone.</p>`; }
  function renderC18(sig, hist, exp) {
    $("#c18sig").innerHTML = sig.map(r => `<div class="card"><div class="row"><div class="t">${esc(r.name)}</div><span class="st ${r.status}">${esc(r.status_label)}</span><div class="d">Teraz: <b>${esc(r.current)}</b> <span class="muted">(${esc(r.date)})</span></div><div class="d">Historia: ${esc(r.hist)}</div><div class="d src">${srcLink(r.source)}</div></div></div>`).join("");
    $("#c18hist").innerHTML = table(["Szczyt", "Kryzys", "S&P 500", "BTC"], hist.map(r => `<tr class="${r.id === "2026" ? "cur" : ""}"><td>${esc(r.peak)}</td><td>${esc(r.label)}</td><td>${esc(r.spx)}</td><td>${esc(r.btc)}</td></tr>`)) + `<p class="s">Teoria Freda Harrisona to hipoteza oparta na kilku obserwacjach. ${srcLink(hist[0]?.src)}</p>`;
    $("#c18exp").innerHTML = exp.map(r => `<div class="card"><h3>${esc(r.who)}</h3><div class="d muted">Szczyt: <b style="color:var(--tx)">${esc(r.peak)}</b></div><div class="d muted">Kryzys: <b style="color:var(--tx)">${esc(r.crisis)}</b></div><div class="s">${esc(r.detail)} · ${srcLink(r.src)}</div></div>`).join("");
  }
  function renderEtf(rows, inp) {
    if (!rows.length) return;
    const W = 600, H = 200, mid = H / 2, mx = Math.max(...rows.map(r => Math.abs(r.flow))) || 1, bw = W / rows.length;
    $("#etf").innerHTML = `<line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="rgba(150,220,205,.25)"/>` + rows.map((r, i) => { const h = (Math.abs(r.flow) / mx) * (mid - 18), y = r.flow >= 0 ? mid - h : mid;
      return `<rect x="${i * bw + 3}" y="${y}" width="${bw - 6}" height="${Math.max(h, 1)}" rx="3" fill="${r.flow >= 0 ? "#4fd1a5" : "#f07276"}"><title>${r.date}: ${nf(r.flow, 1)} mln USD</title></rect>` + (i % 3 === 0 ? `<text x="${i * bw + bw / 2}" y="${H - 2}" fill="#7f948f" font-size="11" text-anchor="middle">${r.date.slice(5)}</text>` : ""); }).join("");
    const sum = rows.reduce((a, r) => a + r.flow, 0);
    $("#etfSrc").innerHTML = `Suma z ${rows.length} sesji: ${sum >= 0 ? "+" : "−"}${nf(Math.abs(sum))} mln USD · ${srcLink(String(inp).split(" ")[0], "Farside")}`;
  }

  /* ---------- portfel (edycja) ---------- */
  function renderPfSummary() {
    const pf = portfolio();
    $("#pfSummary").innerHTML = pf ? `<div class="pf-grid"><div><div class="k">BTC</div><div class="v2">${nf(pf.btc, 5)}</div></div><div><div class="k">Zainwestowane</div><div class="v2">${money(pf.invested)}</div></div><div><div class="k">Warte dziś</div><div class="v2">${money(pf.value)}</div></div><div><div class="k">Średnia cena</div><div class="v2">${money(pf.avg)}</div></div></div>`
      : U.mode === "none" ? `<p class="plain" style="margin:0">Jeszcze nie inwestujesz${U.budget ? ` · budżet ${money(U.budget)}` : ""}.</p>` : `<p class="muted" style="margin:0">Portfel jest pusty.</p>`;
  }
  function renderPfEdit() {
    renderPfSummary();
    const m = U.mode || "none";
    $("#pfEdit").innerHTML = `<div class="seg" id="pfMode">${[["simple", "Kwota i średnia"], ["tx", "Lista zakupów"], ["none", "Jeszcze nie inwestuję"]].map(([k, l]) => `<button data-m="${k}" class="${m === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="seg sm mt" id="pfCur">${["PLN", "USD"].map(c => `<button data-c="${c}" class="${U.currency === c ? "on" : ""}">${c}</button>`).join("")}</div>
      <div class="mt" id="pfFields">${pfFields(m)}</div>`;
  }
  function pfFields(m) {
    const c = U.currency;
    if (m === "simple") return `<label class="fld">Ile łącznie zainwestowałeś (${c})<input type="text" inputmode="decimal" data-f="invested" value="${U.invested ?? ""}" placeholder="np. 20000"></label><label class="fld">Twoja średnia cena za 1 BTC (${c})<input type="text" inputmode="decimal" data-f="avg" value="${U.avg ?? ""}" placeholder="${c === "PLN" ? "np. 280000" : "np. 67000"}"></label><p class="s">Średnią cenę znajdziesz w historii giełdy lub aplikacji, w której kupujesz.</p>`;
    if (m === "tx") return `<div class="rows">${U.tx.map((t, i) => `<div class="row"><div class="t">${esc(t.date || "bez daty")} · ${money(t.amount)}</div><button class="link" data-del="${i}">Usuń</button><div class="d">po ${money(t.price)} za BTC = ${nf(t.amount / t.price, 6)} BTC</div></div>`).join("") || '<p class="muted">Brak zakupów.</p>'}</div>
      <div class="txf mt"><label class="fld">Data<input type="date" id="txD"></label><label class="fld">Kwota (${c})<input type="text" inputmode="decimal" id="txA" placeholder="np. 1000"></label><label class="fld">Cena za 1 BTC (${c})<input type="text" inputmode="decimal" id="txP" placeholder="cena zakupu"></label><button class="btn" id="txAdd" type="button">Dodaj zakup</button></div>`;
    return `<label class="fld">Ile planujesz zainwestować (${c}) – opcjonalnie<input type="text" inputmode="decimal" data-f="budget" value="${U.budget ?? ""}" placeholder="np. 10000"></label>`;
  }
  $("#pfEdit").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.m) { U.mode = b.dataset.m; saveU(); renderAll(); }
    if (b.dataset.c) { U.currency = b.dataset.c; saveU(); renderAll(); }
    if (b.dataset.del != null) { U.tx.splice(+b.dataset.del, 1); saveU(); renderAll(); }
    if (b.id === "txAdd") { const a = num($("#txA").value), p = num($("#txP").value); if (!(a > 0 && p > 0)) { $("#txA").focus(); return; } U.tx.push({ date: $("#txD").value, amount: a, price: p }); saveU(); renderAll(); }
  });
  $("#pfEdit").addEventListener("change", e => { const f = e.target.dataset.f; if (!f) return; U[f] = num(e.target.value); saveU(); renderMine(); renderPlan(); renderPfSummary(); });
  $("#pfExport").addEventListener("click", () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(U, null, 1)], { type: "application/json" })); a.download = "moje-dane-btc.json"; a.click(); });
  $("#pfReset").addEventListener("click", () => { if (!confirm("Usunąć wszystkie Twoje dane z tej przeglądarki? Tego nie da się cofnąć.")) return; U = Object.assign({}, DEF); saveU(); renderAll(); openGuide(); });

  /* ---------- przewodnik ---------- */
  let g = 0, G = {};
  const GSTEPS = 4;
  function openGuide() { g = 0; G = { mode: U.mode, currency: U.currency, invested: U.invested, avg: U.avg, budget: U.budget, experts: U.experts.slice() }; $("#guide").hidden = false; document.body.style.overflow = "hidden"; drawGuide(); }
  function closeGuide(done) {
    $("#guide").hidden = true; document.body.style.overflow = "";
    if (done) { Object.assign(U, { mode: G.mode, currency: G.currency, invested: G.invested, avg: G.avg, budget: G.budget, experts: G.experts }); }
    U.onboarded = true; saveU(); renderAll(); show("start");
  }
  function drawGuide() {
    $("#gDots").innerHTML = Array.from({ length: GSTEPS }, (_, i) => `<span class="${i <= g ? "on" : ""}"></span>`).join("");
    $("#gBack").style.visibility = g ? "visible" : "hidden";
    const body = $("#gBody"), next = $("#gNext");
    if (g === 0) {
      body.innerHTML = `<img src="icons/logo.svg" width="64" height="64" alt="" class="g-logo"><h2 class="g-h">Witaj! Pokażemy Ci, od czego zacząć</h2>
        <p class="plain">Ta strona nie mówi, co masz zrobić. Pomaga zrozumieć rynek i zebrać w jednym miejscu zdanie ekspertów, których sam wybierzesz.</p>
        <ol class="g-list"><li><b>Twoja sytuacja</b>: czy masz już bitcoina.</li><li><b>Twoi eksperci</b>: wybierzesz co najmniej 3 osoby.</li><li><b>Twój pulpit</b>: rynek, portfel i zdanie ekspertów na jednym ekranie.</li></ol>
        <p class="s">Wszystko zapisuje się tylko w tej przeglądarce.</p>`;
      next.textContent = "Zaczynamy"; next.disabled = false;
    }
    if (g === 1) {
      const m = G.mode;
      body.innerHTML = `<div class="step-n">Krok 1 z 3</div><h2 class="g-h">Czy masz już bitcoina?</h2>
        <p class="muted">Dlaczego pytamy: dzięki temu pokażemy, ile jest wart Twój portfel i jak daleko jesteś od swojej średniej ceny.</p>
        <div class="choice">${[["simple", "Tak, znam kwotę i średnią cenę"], ["tx", "Tak, wpiszę swoje zakupy"], ["none", "Jeszcze nie inwestowałem"]].map(([k, l]) => `<button data-gm="${k}" class="${m === k ? "on" : ""}">${l}</button>`).join("")}</div>
        <div class="seg sm mt">${["PLN", "USD"].map(c => `<button data-gc="${c}" class="${G.currency === c ? "on" : ""}">${c}</button>`).join("")}</div>
        <div class="mt">${m === "simple" ? `<label class="fld">Ile łącznie zainwestowałeś (${G.currency})<input type="text" inputmode="decimal" data-gf="invested" value="${G.invested ?? ""}" placeholder="np. 20000"></label><label class="fld">Średnia cena za 1 BTC (${G.currency})<input type="text" inputmode="decimal" data-gf="avg" value="${G.avg ?? ""}" placeholder="${G.currency === "PLN" ? "np. 280000" : "np. 67000"}"></label>`
          : m === "tx" ? `<p class="muted">Zakupy dodasz w zakładce <b>Portfel</b> zaraz po przewodniku: data, kwota i cena.</p>`
          : m === "none" ? `<label class="fld">Ile chcesz zainwestować (${G.currency}) – opcjonalnie<input type="text" inputmode="decimal" data-gf="budget" value="${G.budget ?? ""}" placeholder="np. 5000"></label><p class="s">Zasada początkującego: inwestuj tylko pieniądze, których utratę zniesiesz, i nie kupuj wszystkiego naraz.</p>` : ""}</div>`;
      next.textContent = "Dalej"; next.disabled = !m;
    }
    if (g === 2) {
      const n = G.experts.length;
      body.innerHTML = `<div class="step-n">Krok 2 z 3</div><h2 class="g-h">Wybierz co najmniej 3 ekspertów</h2>
        <p class="muted">Dlaczego: eksperci często się nie zgadzają. Gdy obserwujesz kilka osób o różnym podejściu, łatwiej zobaczyć pełny obraz. Polecamy 5 wyróżnionych.</p>
        <div class="g-ex">${S.experts.map(e => `<label class="g-exi ${G.experts.includes(e.key) ? "on" : ""}"><input type="checkbox" data-ge="${e.key}" ${G.experts.includes(e.key) ? "checked" : ""}>
          <div><div><b>${esc(e.name)}</b> ${e.top5 ? '<span class="tag gold">polecany</span>' : ""} <span class="st ${ACT[e.stance.action][1]}">${esc(e.stance.label)}</span></div><div class="s">${esc(e.style.split(". ")[0])}.</div></div></label>`).join("")}</div>
        <p class="s">Własnego youtubera dodasz później w zakładce Eksperci.</p>`;
      next.textContent = n >= 3 ? "Dalej" : `Wybierz jeszcze ${3 - n}`; next.disabled = n < 3;
    }
    if (g === 3) {
      body.innerHTML = `<div class="step-n">Krok 3 z 3</div><h2 class="g-h">Gotowe! Tak czytasz pulpit</h2>
        <ol class="g-list"><li><b>Gdzie jest rynek</b>: cena, ile spadła od szczytu i jak długo trwa spadek.</li><li><b>Twoje pieniądze</b>: wartość portfela albo planowany budżet.</li><li><b>Co mówią Twoi eksperci</b>: kto kupuje, kto czeka, a kto wyszedł z rynku, zawsze z datą i linkiem.</li><li><b>Na ile części podzielić zakupy</b>: przykład rozłożenia kwoty na poziomy wskazane przez ekspertów.</li></ol>
        <p class="s">Zmienisz to w każdej chwili w zakładkach Portfel i Eksperci. Odpowiedzi na pytania znajdziesz w FAQ.</p>`;
      next.textContent = "Przejdź do pulpitu"; next.disabled = false;
    }
  }
  $("#gBody").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.gm) { G.mode = b.dataset.gm; drawGuide(); }
    if (b.dataset.gc) { G.currency = b.dataset.gc; drawGuide(); }
  });
  $("#gBody").addEventListener("change", e => {
    if (e.target.dataset.gf) G[e.target.dataset.gf] = num(e.target.value);
    if (e.target.dataset.ge) { const k = e.target.dataset.ge; G.experts = e.target.checked ? [...new Set([...G.experts, k])] : G.experts.filter(x => x !== k); drawGuide(); }
  });
  $("#gBody").addEventListener("input", e => { if (e.target.dataset.gf) G[e.target.dataset.gf] = num(e.target.value); });
  $("#gNext").addEventListener("click", () => { if (g < GSTEPS - 1) { g++; drawGuide(); $(".sheet").scrollTop = 0; } else { closeGuide(true); if (G.mode === "tx") show("portfel"); } });
  $("#gBack").addEventListener("click", () => { if (g) { g--; drawGuide(); } });
  $("#gSkip").addEventListener("click", () => closeGuide(false));

  /* ---------- FAQ ---------- */
  const FAQ = [
    ["Czym jest ta strona?", "To darmowe narzędzie edukacyjne o bitcoinie. Zbiera w jednym miejscu cenę, wskaźniki z poprzednich dołków i zdanie ekspertów, których sam wybierasz. Nie jest giełdą, nie przechowuje pieniędzy i nie mówi, co masz zrobić."],
    ["Od czego zacząć?", "Przejdź przewodnik (przycisk niżej). Odpowiesz, czy masz już bitcoina, i wybierzesz co najmniej 3 ekspertów. Potem pulpit Start prowadzi przez 4 kroki: rynek, Twoje pieniądze, zdanie ekspertów i podział zakupów na części."],
    ["Skąd wiecie, co myślą eksperci?", "Stanowiska opracowujemy ręcznie na podstawie obejrzanych filmów i publicznych wpisów. Przy każdym podajemy datę i link do źródła. Nie zgadujemy: jeśli ktoś nie podał planu zakupów, piszemy „nie podał”. Listę najnowszych filmów pobieramy automatycznie co 3 godziny, ale ich treści automatycznie nie streszczamy."],
    ["Dlaczego trzeba wybrać co najmniej 3 ekspertów?", "Jedna osoba łatwo się myli, a eksperci często się nie zgadzają. Trzy różne podejścia (np. on-chain, makro i analiza techniczna) dają pełniejszy obraz. Pamiętaj jednak, że zgoda kilku twórców nie jest dowodem, bo często patrzą na te same dane."],
    ["Co oznacza „Kupuje”, „Czeka”, „Ostrożny”, „Wyszedł z BTC”?", "„Kupuje” oznacza, że ekspert sam kupuje albo akumuluje. „Czeka” to oczekiwanie na niższe ceny. „Ostrożny” oznacza ostrzeżenia bez planu zakupów. „Wyszedł z BTC” znaczy, że sprzedał większość bitcoinów. Każdy status ma datę, bo zdanie ekspertów się zmienia."],
    ["Jak działa podział zakupów na części?", "Bierzemy Twoją kwotę i dzielimy ją równo: jedna część po dzisiejszej cenie, kolejne na poziomach, które wskazali Twoi eksperci (do 3 poziomów). To przykład matematyczny, a nie rekomendacja. Niższe poziomy mogą nie zostać osiągnięte."],
    ["Czy moje dane są bezpieczne?", "Kwoty, zakupy i wybór ekspertów zapisują się tylko w pamięci Twojej przeglądarki. Nie wysyłamy ich nigdzie. Po wyczyszczeniu danych przeglądarki znikną. W zakładce Portfel możesz je wyeksportować albo usunąć."],
    ["Skąd są ceny i wskaźniki?", "Cena pochodzi z CoinGecko i odświeża się co minutę. Nastroje (Fear & Greed) bierzemy z alternative.me. Wskaźniki on-chain i makro aktualizujemy ręcznie ze źródeł podanych przy każdym odczycie. Bez internetu zobaczysz ostatnie dane z etykietą NIEAKTUALNE."],
    ["Jak dodać własnego youtubera?", "W zakładce Eksperci wklej link do kanału. Przeglądarka nie może sama pobrać filmów z YouTube, bo YouTube na to nie pozwala, dlatego filmy własnych kanałów przechodzą przez mały pośrednik. Jeśli administrator go nie włączył, kanał zapisze się, ale filmy pojawią się dopiero później."],
    ["Czy eksperci mieli rację w przeszłości?", "W zakładce Eksperci, w sekcji „Jak trafne były ich prognozy?”, zebraliśmy udokumentowane prognozy z poprzednich cykli, każdą z datą, źródłem, wynikiem i błędem w procentach. Prognozy szczytów niemal zawsze były za wysokie. Nikt nie trafia regularnie."],
    ["Czy to porada inwestycyjna?", "Nie. To materiał edukacyjny. Decyzje podejmujesz sam i na własne ryzyko. Kryptoaktywa mogą stracić dużą część wartości, a historia cykli opiera się tylko na kilku obserwacjach."],
  ];
  $("#faq").innerHTML = FAQ.map(([q, a]) => `<details class="card qa"><summary>${esc(q)}</summary><p class="muted">${esc(a)}</p></details>`).join("") + `<button class="btn mt" data-guide>Uruchom przewodnik</button>`;

  /* ---------- zapis e-mail ---------- */
  const form = $("#signup"), msg = $("#signupMsg");
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const email = $("#email").value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { msg.textContent = "Podaj poprawny adres e-mail."; msg.style.color = "var(--amber)"; return; }
    if (!$("#zgoda").checked) { msg.textContent = "Zaznacz zgodę, żebyśmy mogli napisać o starcie aplikacji."; msg.style.color = "var(--amber)"; return; }
    if (form.querySelector("[name=bot-field]").value) return;
    const endpoint = CFG.formEndpoint || (CFG.netlifyForms ? "/" : "");
    if (!endpoint) { msg.textContent = "Zapisy ruszą wkrótce. Formularz nie jest jeszcze podłączony."; msg.style.color = "var(--amber)"; return; }
    $("#signupBtn").disabled = true; msg.textContent = "Wysyłam…"; msg.style.color = "var(--mu)";
    try { const r = await fetch(endpoint, { method: "POST", body: new URLSearchParams(new FormData(form)), headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" } }); if (!r.ok) throw new Error(r.status);
      form.reset(); msg.textContent = "Dziękujemy! Damy znać, gdy aplikacja będzie gotowa."; msg.style.color = "var(--green)"; }
    catch (err) { msg.textContent = "Nie udało się wysłać. Spróbuj ponownie za chwilę."; msg.style.color = "var(--red)"; }
    finally { $("#signupBtn").disabled = false; }
  });

  /* ---------- PWA ---------- */
  let deferred;
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("#installBtn").hidden = false; });
  $("#installBtn").addEventListener("click", async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $("#installBtn").hidden = true; });
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});

  /* ---------- render ---------- */
  function renderPriceParts() {
    renderWhere(); renderMine(); renderPfSummary(); renderRulers();
    if (document.activeElement?.id !== "planAmt") renderPlan();
  }
  function renderAll() {
    $("#ctaGuide").hidden = U.onboarded && (U.experts.length + U.custom.length) >= 3;
    renderWhere(); renderMine(); renderConsensus(); renderPlan(); renderExperts(); renderVids(); renderPfEdit(); renderCustom();
    renderTrack(S.track);
  }
  async function init() {
    const J = (u, d) => getJSON(u).catch(() => d);
    const [snap, signals, rulers, bears, scen, halv, analogs, vids, chs, ex, c18s, c18h, c18e, etf, tr, sh] = await Promise.all([
      J("data/snapshot.json", { rows: [] }), J("data/signals.json", { rows: [] }), J("data/rulers.json", { rows: [] }), J("data/bears.json", { rows: [] }), J("data/scenarios.json", { rows: [] }),
      J("data/halv_tab.json", { rows: [] }), J("data/analogs.json", { rows: [] }), J("data/videos_auto.json", { videos: [] }), J("data/channels.json", { channels: [] }), J("data/experts.json", { experts: [] }),
      J("data/c18_signals.json", { rows: [] }), J("data/c18_hist.json", { rows: [] }), J("data/c18_experts.json", { rows: [] }), J("data/etf.json", { rows: [] }), J("data/track_record.json", { rows: [] }), J("data/sighist.json", { rows: [] })]);
    snap.rows.forEach(r => S.snap[r.id] = r);
    if (sh.rows.length) S.sighist = { n: sh.rows.length, s2018: sh.rows.filter(r => r.s2018 === "green").length, s2022: sh.rows.filter(r => r.s2022 === "green").length };
    S.vids = vids; S.channels = chs.channels; S.experts = ex.experts; S.track = tr;
    renderSignals(signals.rows); renderRulers(rulers.rows); renderBears(bears.rows); renderScen(scen.rows, scen.input?.[0]); renderHalv(halv.rows); renderAnalogs(analogs.rows);
    renderC18(c18s.rows, c18h.rows, c18e.rows); renderEtf(etf.rows, etf.input?.[0]);
    const fails = (vids.channels || []).filter(c => !c.ok).map(c => (chs.channels.find(x => x.key === c.key) || {}).name || c.key);
    $("#vidsUpd").innerHTML = `Filmy pobieramy automatycznie co 3 godziny z oficjalnych kanałów YouTube. Ostatnie sprawdzenie: ${vids.updated ? ago(vids.updated) : "—"}.${fails.length ? ` Chwilowo niedostępne: ${esc(fails.join(", "))}.` : ""} Stanowiska ekspertów: stan z ${dPL(ex.updated)}.`;
    $("#dataInfo").innerHTML = `Wskaźniki on-chain i makro: stan z ${dPL(S.snap.price?.date)}, aktualizowane ręcznie. Cena i nastroje: na żywo.`;
    renderAll();
    if (!U.onboarded) openGuide();
    refreshPrice(); setInterval(refreshPrice, CFG.priceRefreshMs); spark(90); fng();
    await loadCustom(); renderVids();
    if (/[?&]open=1/.test(location.search)) $$("details").forEach(d => d.open = true);
  }
  init();
})();
