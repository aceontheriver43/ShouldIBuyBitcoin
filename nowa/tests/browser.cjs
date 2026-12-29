/* Test przeglądarkowy wszystkich podstron. Wymaga Playwright i serwera z katalogiem repozytorium:
     python3 -m http.server 8080 &   NODE_PATH=<moduły z playwright> node nowa/tests/browser.cjs [http://localhost:8080/nowa/]
   Sprawdza 13 podstron × 8 szerokości × PL/EN × dwa widoki: błędy JS, poziome przewijanie, H1, pola dotyku,
   a potem zachowania: przekierowania starych adresów, menu, klawiaturę, zegar, zapamiętywanie widoku, brak danych, oprowadzanie. */
const { chromium } = require("playwright");
const BASE = process.argv[2] || "http://localhost:8080/nowa/", bad = [], ok = [];
const PAGES = ["", "analizy/", "analizy/zegar-cyklu/", "analizy/wskazniki/", "analizy/cykle/", "analizy/dolek-czy-szczyt/", "analizy/gospodarka/", "metodologia/", "eksperci/", "aktualnosci/", "aktualnosci/prasowka/", "akademia/", "panel/", "aplikacja/"];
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
  await p.goto(BASE); await p.waitForTimeout(600);
  await p.click("[data-menu]"); check("menu na telefonie się otwiera", await p.isVisible(".v-nav")); await p.keyboard.press("Escape"); check("Escape zamyka menu", !(await p.isVisible(".v-nav")));
  await p.click("[data-menu]"); await p.click("[data-sub] > button"); check("podmenu Analizy", await p.isVisible("#v-sub-an a")); await p.click('.v-tools [data-set-mode="adv"]');
  check("widok zaawansowany zapisany", await p.evaluate(() => localStorage.getItem("sib:mode") === "adv" && document.documentElement.dataset.mode === "adv"));
  await p.reload(); await p.waitForTimeout(500); check("widok pamiętany po odświeżeniu", await p.evaluate(() => document.documentElement.dataset.mode === "adv"));
  await p.click('.v-ck-b [data-ph="bear"]'); check("kliknięcie fazy zmienia opis", (await p.innerText(".v-pinfo h3")) === "Bessa"); check("fokus zostaje na fazie", await p.evaluate(() => document.activeElement.dataset.ph === "bear"));
  await p.click('path[data-ph="dist"]', { force: true, position: { x: 5, y: 40 } }).catch(() => {}); await p.locator('path[data-ph="bull"]').dispatchEvent("click"); check("klik w łuk zegara", (await p.innerText(".v-pinfo h3")) === "Hossa");
  await p.click("[data-why]"); check("„Dlaczego taka ocena?”", await p.isVisible("#v-why .v-why-l"));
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
  /* oś nastrojów: kropka w miejscu odczytu */
  p = await open(390, "pl"); await p.goto(BASE); await p.waitForTimeout(700); const fgx = await p.evaluate(() => { const t = document.querySelector(".v-fgx"), a = t.getBoundingClientRect(), i = t.firstElementChild.getBoundingClientRect(); return [100 * i.width / a.width, parseFloat(t.closest("div").querySelector("dd b").textContent)]; });
  check("nastroje: kropka na osi zgodna z liczbą", Math.abs(fgx[0] - fgx[1]) < 1, fgx); await p.context().close();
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
