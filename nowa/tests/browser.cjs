/* Test przeglądarkowy wszystkich podstron. Wymaga Playwright i serwera z katalogiem repozytorium:
     python3 -m http.server 8080 &   NODE_PATH=<moduły z playwright> node nowa/tests/browser.cjs [http://localhost:8080/nowa/]
   Sprawdza 13 podstron × 8 szerokości × PL/EN × dwa widoki: błędy JS, poziome przewijanie, H1, pola dotyku,
   a potem zachowania: przekierowania starych adresów, menu, klawiaturę, zegar, zapamiętywanie widoku, brak danych, oprowadzanie. */
const { chromium } = require("playwright");
const BASE = process.argv[2] || "http://localhost:8080/nowa/", bad = [], ok = [];
const PAGES = ["", "analizy/", "analizy/zegar-cyklu/", "analizy/wskazniki/", "analizy/cykle/", "analizy/dolek-czy-szczyt/", "analizy/gospodarka/", "metodologia/", "eksperci/", "aktualnosci/", "aktualnosci/prasowka/", "akademia/", "akademia/podatek/", "panel/", "panel/notatki/", "aplikacja/"];
const WIDTHS = [320, 375, 390, 430, 768, 1024, 1440, 1920];
const check = (name, cond, info) => { (cond ? ok : bad).push(name + (cond || info == null ? "" : ": " + JSON.stringify(info))); };
(async () => {
  const b = await chromium.launch();
  const open = async (w, lang, mode, opts = {}) => {
    const c = await b.newContext({ viewport: { width: w, height: 844 }, locale: "pl-PL", hasTouch: w < 800, ...opts });
    await c.route(u => new URL(u).hostname !== new URL(BASE).hostname, r => r.abort());
    if (lang) await c.addInitScript(([l, m]) => { if (!localStorage.getItem("sib:wp:v1")) localStorage.setItem("sib:wp:v1", JSON.stringify({ lang: l })); if (m && !localStorage.getItem("sib:mode")) localStorage.setItem("sib:mode", m); }, [lang, mode]);
    const p = await c.newPage(); p.errs = [];
    p.on("pageerror", e => p.errs.push(e.message)); p.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    p.on("response", r => { if (r.status() >= 400) p.errs.push(r.status() + " " + r.url()); });
    return p;
  };
  const jobs = []; for (const lang of ["pl", "en"]) for (const mode of ["basic", "adv"]) for (const w of WIDTHS) jobs.push([lang, mode, w]);
  const matrix = async () => { for (let j; (j = jobs.shift());) { const [lang, mode, w] = j;
    const p = await open(w, lang, mode);
    for (const path of PAGES) {
      p.errs.length = 0; await p.goto(BASE + path); await p.waitForTimeout(500);
      const id = [path || "pulpit", w, lang, mode].join(" ");
      const r = await p.evaluate(() => {
        const vis = e => e.offsetParent && getComputedStyle(e).visibility !== "hidden", W = document.documentElement.clientWidth;
        const small = [...document.querySelectorAll("header button, header a, .v-tabs a, .sib-main button:not(.sib-term):not(.sib-link), .v-links a")].filter(vis).filter(e => { const q = e.getBoundingClientRect(); return q.width > 0 && (q.width < 24 || q.height < 24); }).map(e => e.outerHTML.slice(0, 90));
        const wide = [...document.querySelectorAll(".sib-main *")].filter(vis).filter(e => { const q = e.getBoundingClientRect(); if (q.right <= W + 1 || !q.width) return false; for (let a = e.parentElement; a; a = a.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(a).overflowX)) return false; return true; }).slice(0, 2).map(e => e.outerHTML.slice(0, 90));
        const main = document.querySelector("main").innerText;
        return { over: document.documentElement.scrollWidth - W, h1: [...document.querySelectorAll("h1")].filter(vis).length, small, wide, skel: document.querySelectorAll(".v-skel").length, bad: (main.match(/undefined|NaN|\[object|null\b/g) || []).slice(0, 3), lang: document.querySelector("#sib-app").dataset.lang, adv: [...document.querySelectorAll(".adv")].filter(vis).length, advAll: document.querySelectorAll(".adv").length };
      });
      if (p.errs.length) bad.push(id + " błędy " + JSON.stringify(p.errs.slice(0, 2)));
      if (r.over > 0) bad.push(id + " przewijanie w bok " + r.over + "px"); if (r.wide.length) bad.push(id + " wystaje " + r.wide);
      if (r.h1 !== 1) bad.push(id + " liczba h1 " + r.h1); if (r.small.length) bad.push(id + " małe pola dotyku " + r.small.slice(0, 2)); if (r.bad.length) bad.push(id + " tekst " + r.bad);
      if (r.skel) bad.push(id + " blok bez treści " + r.skel); if (r.lang !== lang) bad.push(id + " język " + r.lang);
      if (mode === "basic" && r.adv) bad.push(id + " widoczne treści zaawansowane " + r.adv); if (mode === "adv" && r.advAll && !r.adv) bad.push(id + " brak treści zaawansowanych");
      ok.push(id);
    }
    await p.context().close();
  } };
  const only = process.argv[3]; /* „macierz” albo „zachowania”: uruchom tylko jedną część */
  if (only !== "zachowania") await Promise.all([matrix(), matrix(), matrix(), matrix()]);
  if (only !== "macierz") {
  /* zachowania */
  let p = await open(390, "pl");
  for (const [h, to] of Object.entries({ rynek: "analizy/", cykle: "analizy/cykle/", sygnaly: "analizy/dolek-czy-szczyt/", makro: "analizy/gospodarka/", "ev-cal": "analizy/gospodarka/#ev-cal", eksperci: "eksperci/", aktualnosci: "aktualnosci/", akademia: "akademia/", faq: "akademia/#faq", portfel: "panel/", zapis: "aplikacja/#lista" })) {
    await p.goto("about:blank"); await p.goto(BASE + "#" + h); await p.waitForTimeout(250); check("stary adres #" + h, p.url() === BASE + to, p.url());
  }
  await p.goto(BASE + "?x=1#zegar"); await p.waitForTimeout(900); check("#zegar zostaje na pulpicie", await p.evaluate(() => Math.abs(document.querySelector("#zegar").getBoundingClientRect().top) < 300));
  /* eksperci: lista z boku i raport tygodniowy */
  { const q = await open(1440, "pl"); const now = Date.now(), iso = d => new Date(now - d * 864e5).toISOString();
    const vid = (id, k, d, o) => Object.assign({ id, k, t: "Film " + id, p: iso(d), u: "https://www.youtube.com/watch?v=" + id }, o);
    await q.route("**/data/week.json", r => r.fulfill({ json: { updated: iso(0), px: 47000, experts: [["tk", "Tonie Kapitał"], ["cowen", "Benjamin Cowen"], ["phil", "Phil Konieczny"]].map(([k, n]) => ({ k, n, r: 1, st: "auto", sl: "", sd: "", sb: "", ss: "" })),
      videos: [vid("aaaaaaaaaaa", "tk", 1, { c: [[30, "Dołek <b>34k</b>"]], l: [34000], o: ["bottom"] }), vid("bbbbbbbbbbb", "cowen", 2, { q: "Cytat autora.", o: ["bottom"] }), vid("ccccccccccc", "phil", 3), vid("ddddddddddd", "tk", 9)] } }));
    await q.goto(BASE + "eksperci/"); await q.waitForTimeout(900);
    check("raport ekspertów zamknięty bez logowania", (await q.innerText("[data-week]")).includes("dla zalogowanych") && !(await q.innerText("[data-week]")).includes("Film"));
    check("lista na start opisana jako propozycja", (await q.innerText("#sib-mine h2")) === "Eksperci na start");
    await q.evaluate(() => { localStorage.setItem("sib:auth", JSON.stringify({ user: { email: "test@example.com" } })); const u = JSON.parse(localStorage.getItem("sib:wp:v1")); u.follow = ["tk", "cowen"]; localStorage.setItem("sib:wp:v1", JSON.stringify(u)); });
    await q.reload(); await q.waitForTimeout(900); let w = await q.innerText("[data-week]");
    check("raport tylko o wybranych", w.includes("Tonie Kapitał") && w.includes("Cytat autora.") && !w.includes("Phil") && !w.includes("ddddddddddd"), w.slice(0, 300));
    check("raport: wspólny temat, kwota, minuta filmu", w.includes("dołek (Tonie Kapitał, Benjamin Cowen)") && w.includes("34") && await q.locator('[data-week] a[href$="v=aaaaaaaaaaa&t=30s"]').count() === 2, w.slice(0, 400));
    check("raport nie wstawia obcego HTML", w.includes("<b>34k</b>"));
    check("„Twoi eksperci” z boku", (await q.innerText("#sib-mine h2")) === "Twoi eksperci" && await q.evaluate(() => document.querySelector("#sib-mine").getBoundingClientRect().left > document.querySelector("#sib-experts").getBoundingClientRect().right));
    await q.click('[data-mine="cowen"]'); check("klik w eksperta filtruje filmy", await q.evaluate(() => document.querySelector('[data-vf="cowen"]').classList.contains("on")));
    await q.click('#sib-mine [data-unf="cowen"]'); w = await q.innerText("[data-week]"); check("usunięcie eksperta zmienia listę i raport", await q.locator("#sib-mine li").count() === 1 && !w.includes("Cowen"));
    await q.click('[data-wk="1"]'); check("poprzedni tydzień", (await q.innerText("[data-week]")).includes("ddddddddddd"));
    await q.click("#sib-mine [data-xt]"); check("„Dodaj eksperta” otwiera katalog", await q.locator('#sib-experts [data-fol="phil"]').count() === 1);
    check("eksperci bez błędów JS", !q.errs.length, q.errs); await q.context().close(); }
  await p.goto(BASE); await p.waitForTimeout(600);
  await p.click("[data-menu]"); check("menu na telefonie się otwiera", await p.isVisible(".v-nav")); await p.keyboard.press("Escape"); check("Escape zamyka menu", !(await p.isVisible(".v-nav")));
  await p.click("[data-menu]"); await p.click("[data-sub] > button"); check("podmenu Analizy", await p.isVisible("#v-sub-an a")); await p.click('.v-tools [data-set-mode="adv"]');
  check("widok zaawansowany zapisany", await p.evaluate(() => localStorage.getItem("sib:mode") === "adv" && document.documentElement.dataset.mode === "adv"));
  await p.reload(); await p.waitForTimeout(500); check("widok pamiętany po odświeżeniu", await p.evaluate(() => document.documentElement.dataset.mode === "adv"));
  await p.click('.v-ck-b [data-ph="bear"]'); check("kliknięcie fazy zmienia opis", (await p.innerText(".v-pinfo h3")) === "Bessa"); check("fokus zostaje na fazie", await p.evaluate(() => document.activeElement.dataset.ph === "bear"));
  await p.click('path[data-ph="dist"]', { force: true, position: { x: 5, y: 40 } }).catch(() => {}); await p.locator('path[data-ph="bull"]').dispatchEvent("click"); check("klik w łuk zegara", (await p.innerText(".v-pinfo h3")) === "Hossa");
  await p.click('.v-mb [data-set-mode="basic"]'); await p.click("[data-why]"); check("„Dlaczego taka ocena?”", await p.isVisible("#v-why .v-why-l"));
  await p.click("[data-watch]"); await p.click("[data-watch-set=on]"); check("zapamiętanie fazy", await p.evaluate(() => !!JSON.parse(localStorage.getItem("sib:phase-watch")).ph));
  await p.evaluate(() => localStorage.setItem("sib:phase-watch", JSON.stringify({ ph: "bull", d: "2026-10-01" }))); await p.reload(); await p.waitForTimeout(700); check("komunikat o zmianie fazy", await p.isVisible(".v-changed")); await p.click("[data-watch-ok]"); check("komunikat znika", !(await p.isVisible(".v-changed")));
  await p.click(".v-lang"); check("EN bez przeładowania", (await p.innerText("#v-h1")) === "Is Bitcoin cheap right now?" && /Accumulation|market|Unclear/i.test(await p.innerText("#v-phase")));
  await p.context().close();
  /* polskie słowa w wersji angielskiej (poza treścią cudzą i stronami tylko po polsku) */
  p = await open(1440, "en", "adv");
  for (const path of PAGES.filter(x => x !== "metodologia/")) { await p.goto(BASE + path); await p.waitForTimeout(700); const left = await p.evaluate(() => { const o = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const e = w.currentNode.parentElement; if (!e || !e.offsetParent || e.closest("[lang=pl],.sib-vid,.v-nw,#sib-news,#sib-experts,script,.sib-table,.ap-panel,#sib-rep-mini,noscript")) continue; if (/[ąćęłńśźż]/i.test(w.currentNode.data.replace(/zł/g, ""))) o.push(w.currentNode.data.trim().slice(0, 60)); } return o; }); check("angielski: " + (path || "pulpit"), !left.length, left.slice(0, 4)); }
  await p.context().close();
  /* klawiatura na komputerze */
  p = await open(1440, "pl"); await p.goto(BASE); await p.waitForTimeout(500); await p.keyboard.press("Tab"); check("pierwszy Tab: pomiń do treści", await p.evaluate(() => document.activeElement.className === "sib-skip"));
  await p.focus("[data-sub] > button"); await p.keyboard.press("Enter"); await p.keyboard.press("Tab"); check("podmenu z klawiatury", await p.evaluate(() => !!document.activeElement.closest(".v-sub-in"))); await p.keyboard.press("Escape"); check("Escape wraca do przycisku", await p.evaluate(() => document.activeElement.matches("[data-sub] > button")));
  /* oprowadzanie: 15 kroków przez podstrony */
  await p.click('.v-foot [data-tour="start"]'); let n = 0; for (; n < 20; n++) { await p.waitForSelector("#sib-tour:not([hidden]) [data-tour=next]"); const t = await p.innerText("#sib-tour .sib-small"), on = await p.locator(".sib-tour-on").count(); if (!on) bad.push("oprowadzanie bez podświetlenia: " + t); await p.click("[data-tour=next]"); if (/15 \/ 15/.test(t)) { n++; break; } await p.waitForFunction(x => { const e = document.querySelector("#sib-tour .sib-small"); return e && !document.querySelector("#sib-tour").hidden && e.textContent !== x; }, t); }
  check("oprowadzanie ma 15 kroków", n === 15, n); await p.context().close();
  /* notatki: atrapa odtwarzacza YouTube odpowiada tym samym protokołem (prawdziwy YouTube nie jest tu sprawdzany) */
  const YTM = '<script>let t=83,go=0;const s=()=>parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:t}}),"*");addEventListener("message",e=>{const d=JSON.parse(e.data);if(d.event==="listening"&&!go){go=1;setInterval(s,100)}if(d.func==="seekTo"){t=d.args[0];document.title="s"+t;s()}})</script>';
  const yt = async p => p.context().route(/youtube-nocookie\.com/, r => r.fulfill({ contentType: "text/html", body: YTM })), VM = "#sib-vm-notes ", store = p => p.evaluate(() => JSON.parse(localStorage.getItem("sib:notes") || '{"items":[]}').items);
  p = await open(1440, "pl"); await yt(p); await p.goto(BASE + "eksperci/"); await p.waitForTimeout(700); await p.locator(".sib-vt-btn").first().click();
  check("film: przed zgodą nic nie łączy się z odtwarzaczem", !(await p.locator("#sib-vm-player iframe").count()) && await p.isVisible(VM + "textarea"));
  await p.fill(VM + "textarea", "Bez filmu"); await p.waitForTimeout(500); check("notatka bez odtwarzania zapisana bez czasu", (await store(p)).length === 1 && (await store(p))[0].at === null); await p.click(VM + "[type=submit]");
  await p.click("[data-vm-play]"); await p.waitForTimeout(1300); await p.locator(VM + "textarea").pressSequentially("Ważne #dołek", { delay: 10 }); await p.waitForTimeout(500); let ns = await store(p);
  check("notatka: czas filmu wstawia się sam, zapis bez przycisku", ns.length === 2 && ns.some(n => n.at === 83 && n.t === "Ważne #dołek" && n.v.id.length === 11) && /Zapisano/.test(await p.innerText(VM + ".v-n-st")), ns);
  await p.fill(VM + ".v-n-at input", "2:05"); await p.waitForTimeout(900); check("ręczna zmiana czasu", (await store(p)).some(n => n.at === 125)); await p.fill(VM + ".v-n-at input", "2:99"); await p.waitForTimeout(900); check("zły czas: komunikat, stary czas zostaje", (await store(p)).some(n => n.at === 125) && /12:34/.test(await p.innerText(VM + ".v-n-st"))); await p.fill(VM + ".v-n-at input", "2:05"); await p.press(VM + "textarea", "Control+Enter");
  await p.click(VM + ".v-n-time"); await p.waitForTimeout(300); check("klik w czas przewija film", await p.frames().find(f => /nocookie/.test(f.url())).evaluate(() => document.title === "s125"));
  await p.locator(VM + '[data-n="del"]').last().click(); await p.waitForTimeout(100); check("usunięta notatka trafia do kosza", (await store(p)).filter(n => n.d).length === 1); await p.click("[data-n-undo]"); check("cofnięcie usunięcia", (await store(p)).every(n => !n.d));
  await p.click("[data-vm-save]"); check("film zapisany i w historii", await p.evaluate(() => { const v = JSON.parse(localStorage.getItem("sib:videos")); return v.saved.length === 1 && v.seen.length === 1; }));
  await p.click("[data-vm-notes]"); check("panel notatek można ukryć", !(await p.isVisible(VM + "textarea"))); await p.click("[data-vm-notes]");
  await p.fill(VM + "textarea", "Zamykam szybko"); await p.keyboard.press("Escape"); await p.waitForTimeout(100); check("zamknięcie okna nie gubi tekstu", (await store(p)).some(n => n.t === "Zamykam szybko"));
  await p.goto(BASE + "panel/notatki/"); await p.waitForTimeout(700); const cards = () => p.locator("#v-notes .v-n-i").count(); check("Moje notatki: pełna lista", (await cards()) === 3, await cards());
  await p.fill("#v-notes [type=search]", "dolek"); check("szukanie bez polskich znaków", (await cards()) === 1); const [dl] = await Promise.all([p.waitForEvent("download"), p.click('[data-ex="md"]')]); const ex = require("fs").readFileSync(await dl.path(), "utf8"); check("eksport tego, co widać", /&t=125s/.test(ex) && !/Bez filmu/.test(ex), ex.slice(0, 200));
  await p.click('#v-notes [data-n="rem"]'); await p.selectOption(".v-n-rs", "30"); check("przypomnienie za 30 dni", (await store(p)).some(n => n.r && Math.abs(Date.parse(n.r) - Date.now() - 30 * 864e5) < 6e4));
  await p.fill("#v-notes [type=search]", ""); await p.fill("#v-notes textarea", "[ ] sprawdzić MVRV"); await p.click("#v-notes [type=submit]"); await p.locator("#v-notes .v-n-ck label").first().click(); check("lista zadań w zwykłej notatce", (await store(p)).some(n => n.t === "[x] sprawdzić MVRV" && !n.v));
  await p.click('[data-tab="saved"]'); check("zapisane filmy na liście", (await p.locator("#v-notes .sib-vid").count()) === 1); await p.click('[data-tab="notes"]'); await p.locator("#v-notes .v-n-time").first().click(); await p.waitForTimeout(300); await p.click("[data-vm-play]"); check("notatka otwiera film od swojej sekundy", /start=125/.test(await p.getAttribute("#sib-vm-player iframe", "src"))); await p.keyboard.press("Escape");
  await p.evaluate(() => { const x = JSON.parse(localStorage.getItem("sib:notes")); x.items[0].r = "2026-01-01T00:00:00.000Z"; localStorage.setItem("sib:notes", JSON.stringify(x)); }); await p.goto(BASE); await p.waitForTimeout(600); check("pulpit przypomina o notatce", /do których chcesz wrócić: 1/.test(await p.innerText("#v-n-due")));
  await p.goto(BASE + "panel/"); await p.waitForTimeout(600); check("Mój panel pokazuje liczbę notatek", /4 notatki/.test(await p.innerText("[data-n-count]")), await p.innerText("[data-n-count]")); const [d2] = await Promise.all([p.waitForEvent("download"), p.click("#sib-export")]); const file = await d2.path(); check("eksport danych ma notatki", JSON.parse(require("fs").readFileSync(file, "utf8")).library.notes.length === 4);
  p.on("dialog", d => d.accept()); await p.evaluate(() => localStorage.removeItem("sib:notes")); await p.setInputFiles("#sib-import", { name: "k.json", mimeType: "application/json", buffer: require("fs").readFileSync(file) }); await p.waitForTimeout(400); check("import przywraca notatki", (await store(p)).length === 4);
  await p.click("#sib-wipe"); await p.waitForTimeout(900); check("„Usuń moje dane” usuwa notatki i filmy", await p.evaluate(() => !localStorage.getItem("sib:notes") && !localStorage.getItem("sib:videos"))); check("notatki: bez błędów w konsoli", !p.errs.length, p.errs); await p.context().close();
  /* oś nastrojów: kropka w miejscu odczytu */
  p = await open(390, "pl"); await p.goto(BASE); await p.waitForTimeout(700); const fgx = await p.evaluate(() => { const t = document.querySelector(".v-fgx"), a = t.getBoundingClientRect(), i = t.firstElementChild.getBoundingClientRect(); return [100 * i.width / a.width, parseFloat(t.closest("div").querySelector("dd b").textContent)]; });
  check("nastroje: kropka na osi zgodna z liczbą", Math.abs(fgx[0] - fgx[1]) < 1, fgx); await p.context().close();
  /* nagłówek: nic się nie styka, ta sama lewa krawędź co treść i stopka */
  for (const l of ["pl", "en"]) for (const w of [1024, 1200, 1440, 1890]) {
    p = await open(w, l); await p.goto(BASE); await p.waitForTimeout(700);
    const g = await p.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), b = r(".v-beta"), n = r(".v-nav a"), t = r(".v-tools"), x = r(".v-prem"); return { gap: n.top < b.bottom ? Math.min(n.left - b.right, t.left - x.right) : 99, edge: Math.max(Math.abs(r(".v-brand").left - r(".v-panel").left), Math.abs(r(".v-foot-in").left + parseFloat(getComputedStyle(document.querySelector(".v-foot-in")).paddingLeft) - r(".v-panel").left)) }; });
    check("nagłówek i krawędzie " + w + " " + l, g.gap >= 12 && g.edge <= 1, g); await p.context().close();
  }
  p = await open(1280, "pl"); await p.goto(BASE); await p.waitForTimeout(700); const arc = () => p.evaluate(() => getComputedStyle(document.querySelector(".v-panel"), "::before").display !== "none"), a1 = await arc();
  await p.click("[data-fx-toggle]"); const a2 = await arc(); await p.reload(); await p.waitForTimeout(500); const a3 = await arc(); await p.click("[data-fx-toggle]");
  check("przełącznik światła działa i jest pamiętany", a1 && !a2 && !a3 && await arc(), [a1, a2, a3]); await p.context().close();
  /* widok podstawowy i zaawansowany: różnica na każdej stronie z przełącznikiem, brak przełącznika tam, gdzie nic nie zmienia */
  p = await open(1280, "pl"); const TWO = ["", "analizy/", "analizy/zegar-cyklu/", "analizy/wskazniki/", "analizy/cykle/", "analizy/dolek-czy-szczyt/", "analizy/gospodarka/", "metodologia/", "eksperci/", "aktualnosci/"], same = [], foc = [], hid = [];
  for (const u of TWO) {
    await p.goto(BASE + u); await p.waitForTimeout(900); const txt = () => p.evaluate(() => document.querySelector("main").innerText.length), t0 = await txt();
    await p.click('.v-mb [data-set-mode="adv"]'); await p.waitForTimeout(150); const t1 = await txt(), f1 = await p.evaluate(() => document.activeElement.dataset.setMode);
    if (t1 - t0 < (u === "aktualnosci/" ? 100 : 400)) same.push([u, t0, t1]); if (await p.evaluate(() => [...document.querySelectorAll("main canvas")].some(c => c.offsetParent && c.offsetWidth < 200))) same.push([u, "wykres"]);
    await p.click('.v-mb [data-set-mode="basic"]'); await p.waitForTimeout(100); if (f1 !== "basic" || await p.evaluate(() => document.activeElement.dataset.setMode) !== "adv" || await txt() !== t0) foc.push(u);
  }
  check("dwa widoki różnią się na każdej stronie z przełącznikiem", !same.length, same); check("przełączenie zachowuje fokus i wraca do tego samego", !foc.length, foc);
  for (const u of PAGES.filter(x => !TWO.includes(x))) { await p.goto(BASE + u); if (await p.locator("[data-set-mode]:visible").count()) hid.push(u); }
  check("bez przełącznika tam, gdzie nic nie zmienia", !hid.length, hid);
  await p.goto(BASE); await p.waitForTimeout(700); await p.click('.v-mb [data-set-mode="adv"]');
  const sums = await p.evaluate(() => [...document.querySelectorAll("#v-comp tbody")].map(b => { const r = [...b.rows]; return [+r[0].querySelector("b").textContent, r.slice(1).reduce((a, x) => a + (parseFloat(x.cells[3].textContent.replace(",", ".")) || 0), 0)]; }));
  check("tabela składników sumuje się do wyniku", sums.length === 2 && sums.every(q => Math.abs(q[0] - q[1]) <= 1), sums); await p.context().close();
  /* poranna prasówka */
  const ED = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "../data/press.json"), "utf8")), PR = "aktualnosci/prasowka/", body = j => r => r.fulfill({ contentType: "application/json", body: JSON.stringify(j) });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Warsaw" }), e0 = { ...ED.editions[0], id: today, at: new Date().toISOString() };
  p = await open(390, "pl"); await p.route(/press\.json/, body({ editions: [e0, { ...e0, id: "2026-01-02", at: "2026-01-02T05:00:00Z", prev: { ...e0.prev, phase: "bear" }, alerts: [{ t: "<img src=x onerror=alert(1)>", u: "javascript:alert(1)", s: "Test" }] }] }));
  await p.goto(BASE); await p.waitForTimeout(700); check("prasówka: wejście na pulpicie", /Czytaj poranną prasówkę/.test(await p.innerText("#v-press"))); await p.click("#v-press a"); await p.waitForTimeout(700);
  check("prasówka: otwiera się z pulpitu", p.url() === BASE + PR && /To wszystko na dziś/.test(await p.innerText("#v-press-page")), p.url());
  await p.click('.v-pr-old a[href="#2026-01-02"]'); await p.waitForTimeout(300); const ot = await p.innerText("#v-press-page");
  check("prasówka: starsze wydanie oznaczone, zmiana fazy w pierwszym zdaniu", /starsze wydanie/i.test(ot) && /Zmieniła się potwierdzona faza rynku: Bessa/.test(ot), ot.slice(0, 200));
  check("prasówka: obca treść nie staje się kodem", await p.evaluate(() => !document.querySelector("#v-press-page img") && !document.querySelector('#v-press-page a[href^="javascript"]'))); await p.context().close();
  p = await open(390, "pl"); await p.route(/press\.json/, r => r.abort()); await p.goto(BASE + PR); await p.waitForTimeout(900); check("prasówka: brak pliku, czytelny komunikat", /Nie udało się wczytać/.test(await p.innerText("#v-press-page")));
  await p.goto(BASE); await p.waitForTimeout(700); check("prasówka: brak pliku ukrywa wejście na pulpicie", !(await p.isVisible("#v-press"))); await p.context().close();
  /* brak danych */
  p = await open(390, "pl"); await p.route(/home\.json/, r => r.abort()); await p.goto(BASE); await p.waitForTimeout(900); check("bez home.json: faza z jednego dnia", /odczyt z jednego dnia/.test(await p.innerText("#v-phase"))); check("bez home.json: brak pustych bloków", (await p.locator(".v-skel").count()) === 0); await p.context().close();
  p = await open(390, "pl"); await p.goto(BASE); await p.waitForTimeout(600); await p.route(/data\//, r => r.abort()); await p.reload(); await p.waitForTimeout(900); check("bez sieci: ostatnie zapisane dane", /91|\d\d/.test(await p.innerText("#v-scores")) && /OFFLINE/.test(await p.innerText("#sib-data-info"))); await p.context().close();
  p = await open(390, "pl"); await p.route(/data\//, r => r.abort()); await p.goto(BASE); await p.waitForTimeout(900); check("bez danych: czytelny komunikat", await p.isVisible("#sib-fail")); await p.context().close();
  }
  await b.close();
  console.log("sprawdzeń zaliczonych: " + ok.length + ", problemów: " + bad.length); [...new Set(bad)].slice(0, 60).forEach(x => console.log(" ✗ " + x)); process.exit(bad.length ? 1 : 0);
})();
