/* Test kont w przeglądarce na prawdziwym Supabase Auth i PostgREST uruchomionych lokalnie: patrz supabase/tests/README.md
     NODE_PATH=<moduły z playwright> node nowa/tests/konto.cjs <katalog ze skrzynką testową> [http://localhost:8080/nowa/] [http://localhost:8091] [katalog na zrzuty] */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const [MAIL, BASE = "http://localhost:8080/nowa/", API = "http://localhost:8091", SHOTS] = process.argv.slice(2);
const bad = [], ok = [], check = (n, c, i) => { (c ? ok : bad).push(n + (c || i == null ? "" : ": " + JSON.stringify(i))); };
const mails = () => fs.readdirSync(MAIL).sort().map(f => fs.readFileSync(path.join(MAIL, f), "utf8").replace(/=\r?\n/g, "").replace(/=3D/g, "="));
const lastLink = async (to, kind) => { for (let i = 0; i < 40; i++) { const m = mails().reverse().find(x => x.includes("To: " + to) && x.includes("#" + kind + "=")); if (m) return m.match(new RegExp("http[^\"]*#" + kind + "=[\\w-]+"))[0]; await new Promise(r => setTimeout(r, 100)); } throw new Error("brak listu " + kind + " do " + to); };
(async () => {
  const b = await chromium.launch(), id = Date.now().toString(36), A = "ania-" + id + "@example.com", B = "bartek-" + id + "@example.com", P1 = "zielony-rower-7", P2 = "nowy-Kubek-kawy-9", LEAD = { a: "x" };
  const dev = async (opts = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: "pl-PL", ...opts }); await c.route(u => u.hostname !== "localhost", r => r.abort()); const p = await c.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); p.on("response", async r => { if (r.url().startsWith(API) && r.status() >= 401 && process.env.DEBUG) console.log(r.status(), r.url(), (await r.text().catch(() => "")).slice(0, 200)); }); p.on("dialog", d => { p.errs.push("okno " + d.message()); d.dismiss(); }); return p; };
  const go = async (p, h = "") => { await p.goto("about:blank"); await p.goto(h.startsWith("http") ? h : BASE + "konto/" + h); await p.waitForFunction(() => document.querySelector('[data-k="load"]').hidden); };
  const msg = async (p, re) => { try { await p.waitForFunction(s => { const e = document.querySelector("#k-msg"); return !e.hidden && new RegExp(s).test(e.textContent); }, re.source, { timeout: 6000 }); return true; } catch (e) { return false; } };
  const text = p => p.locator("#k-msg").textContent(), idle = p => p.waitForFunction(() => !document.querySelector("#konto").hasAttribute("aria-busy"));
  const register = async (p, mail) => { await go(p, "#rejestracja"); await p.fill("#k-re", mail); await p.check("#k-rt"); await p.click('[data-form="register"] [type=submit]'); await p.waitForSelector("#k-sent", { timeout: 6000 }); };
  const setpass = async (p, x) => { await p.fill("#k-sp", x); await p.click('[data-form="set"] [type=submit]'); await idle(p); };
  const login = async (p, m, x, keep = true) => { await go(p, "#logowanie"); await p.fill("#k-le", m); await p.fill("#k-lp", x); await p.setChecked('[name="remember"]', keep); await p.click('[data-form="login"] [type=submit]'); await idle(p); };
  const inside = p => p.isVisible("#k-email"), shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + ".png"), fullPage: true }); };
  const token = p => p.evaluate(() => JSON.parse(sessionStorage.getItem("sib:auth") || localStorage.getItem("sib:auth")).access_token);
  const api = async (t, u, method = "GET", body) => { const r = await fetch(API + u, { method, headers: { apikey: "test", "Content-Type": "application/json", ...(t ? { Authorization: "Bearer " + t } : {}) }, body: body && JSON.stringify(body) }); return { s: r.status, j: await r.json().catch(() => null) }; };

  /* rejestracja */
  let p = await dev();
  await go(p, "#rejestracja"); await shot(p, "1-rejestracja"); await p.fill("#k-re", A); await p.click('[data-form="register"] [type=submit]'); check("bez akceptacji regulaminu formularz nie wychodzi", await p.isVisible("#k-re"));
  await register(p, A); await shot(p, "2-wyslano"); const l1 = await lastLink(A, "dokoncz");
  check("bez hasła i potwierdzenia nie da się zalogować", (await api(null, "/auth/v1/token?grant_type=password", "POST", { email: A, password: P1 })).s === 400);
  await go(p, l1); check("klucz znika z adresu", !p.url().includes("dokoncz"), p.url()); await shot(p, "3-haslo");
  await p.fill("#k-sp", "aaaaaaaaaaaa"); await p.click('[data-form="set"] [type=submit]'); check("słabe hasło odrzucone", await msg(p, /łatwo zgadnąć/), await text(p));
  await setpass(p, P1); check("konto gotowe", await msg(p, /Konto jest gotowe/), await text(p)); check("widać adres konta", (await p.textContent("#k-email")) === A); check("zgoda zapisana", /2026-12-29/.test(await p.textContent("#k-cons")));
  await p.reload(); await p.waitForSelector("#k-email"); check("po odświeżeniu nadal zalogowany", await inside(p));
  const p2 = await dev(); await go(p2, l1); await setpass(p2, P2); check("link działa tylko raz", await msg(p2, /nieprawidłowy albo wygasł/), await text(p2));

  /* testowe Premium: 30 dni, daty tylko z bazy */
  { const t0 = await token(p), uid = JSON.parse(Buffer.from(t0.split(".")[1], "base64url")).sub, pr = (await api(t0, "/rest/v1/rpc/my_premium", "POST", {})).j, again = (await api(t0, "/rest/v1/rpc/my_premium", "POST", {})).j;
    check("Premium trwa 30 dni", pr.active && Date.parse(pr.ends_at) - Date.parse(pr.started_at) === 30 * 864e5, pr); check("ponowne wejście nie przedłuża Premium", again.ends_at === pr.ends_at); check("konto pokazuje Premium", /Masz Premium do/.test(await p.textContent("#k-prem-t")));
    for (const [n, m, d] of [["odczyt tabeli", "GET"], ["zmiana daty", "PATCH", { ends_at: "2099-01-01" }], ["usunięcie wpisu", "DELETE"], ["dopisanie wpisu", "POST", { user_id: uid, ends_at: "2099-01-01" }]]) { const r = await api(t0, "/rest/v1/premium" + (m === "POST" ? "" : "?user_id=eq." + uid), m, d); check("odmowa Premium: " + n, r.s >= 400, r); }
    check("odmowa Premium: gość", (await api(null, "/rest/v1/rpc/my_premium", "POST", {})).s >= 400); check("daty bez zmian po próbach", (await api(t0, "/rest/v1/rpc/my_premium", "POST", {})).j.ends_at === pr.ends_at);
    const pass = re => p.waitForFunction(s => new RegExp(s).test(document.querySelector("#pr-pass").textContent), re.source, { timeout: 8000 }).then(() => true, () => false);
    await p.goto(BASE + "aplikacja/"); check("strona Premium zna konto", await pass(/Masz Premium do .*pozostało dni: 30/), await p.textContent("#pr-pass")); await shot(p, "3a-premium");
    await p.click(".v-lang"); check("strona Premium po angielsku", await pass(/You have Premium until .*30 days left/)); await p.click(".v-lang");
    const g = await dev(); await g.goto(BASE + "aplikacja/"); check("gość widzi zaproszenie do konta", /Premium na 30 dni za darmo/.test(await g.textContent("#pr-pass"))); await g.context().close();
    if (process.env.PSQL) { const sql = q => require("child_process").execSync(process.env.PSQL + " -c " + JSON.stringify(q)); sql("update public.premium set started_at = started_at - interval '31 days', ends_at = ends_at - interval '31 days' where user_id = '" + uid + "'"); await p.reload(); check("po 30 dniach Premium jest zakończone", await pass(/skończyło się/), await p.textContent("#pr-pass")); await go(p); check("logowanie po terminie nie odnawia Premium", /skończyło się/.test(await p.textContent("#k-prem-t"))); }
    await go(p); }

  /* kopia danych */
  const wp = JSON.stringify({ lang: "pl", tx: [{ id: "1", asset: "BTC", side: "buy", qty: 0.1, price: 60000, cur: "USD", fee: 0, date: "2026-11-02", note: "O'Brien \\ \"x\" ż" }], follow: ["a", "b"] });
  let sentCopy = 0; p.on("request", r => { if (/save_copy/.test(r.url())) sentCopy++; });
  await p.evaluate(w => localStorage.setItem("sib:wp:v1", w), wp); await p.reload(); await p.waitForSelector("#k-email"); check("samo wejście niczego nie wysyła", sentCopy === 0 && /Brak kopii/.test(await p.textContent("#k-copy")));
  await p.click('[data-act="put"]'); check("zapis kopii", await msg(p, /Kopia zapisana/), await text(p)); await shot(p, "4-konto");
  await login(p2, A, P1); check("drugie urządzenie zalogowane", await inside(p2), await text(p2)); check("dwa urządzenia na liście", (await p2.locator("#k-dev li").count()) === 2);
  await p2.evaluate(() => localStorage.setItem("sib:app:dca", '{"levels":[]}')); await p2.click('[data-act="get"]'); await p2.waitForSelector("#k-ask"); check("podgląd kopii przed wczytaniem", /Transakcje w portfelu: 1/.test(await p2.textContent("#k-ask-t"))); await shot(p2, "5-pytanie");
  await p2.click('[data-act="no"]'); check("anulowanie nic nie zmienia", await p2.evaluate(() => !JSON.parse(localStorage.getItem("sib:wp:v1") || "{}").tx && !!localStorage.getItem("sib:app:dca")));
  await p2.click('[data-act="get"]'); await p2.click('[data-act="yes"]'); await msg(p2, /Kopia wczytana/); check("kopia wczytana bez zmian", (await p2.evaluate(() => localStorage.getItem("sib:wp:v1"))) === wp && (await p2.evaluate(() => localStorage.getItem("sib:app:dca"))) === null);
  await p2.goto(BASE + "panel/"); await p2.waitForTimeout(800); check("portfel widoczny w panelu drugiego urządzenia", /0,1|60/.test(await p2.textContent("#sib-pf"))); await go(p2);
  await p2.click('[data-act="put"]'); await p2.click('[data-act="yes"]'); await msg(p2, /Kopia zapisana/);
  await p.click('[data-act="put"]'); await p.click('[data-act="yes"]'); check("starsze urządzenie nie nadpisze nowszej kopii", await msg(p, /nowsza kopia/), await text(p));

  /* izolacja danych */
  const q = await dev(); await register(q, B); await go(q, await lastLink(B, "dokoncz")); await setpass(q, P1); const tb = await token(q), ta = await token(p), ub = JSON.parse(Buffer.from(tb.split(".")[1], "base64url")).sub, ua = JSON.parse(Buffer.from(ta.split(".")[1], "base64url")).sub;
  check("Ania widzi swoją kopię", (await api(ta, "/rest/v1/user_copies?select=*")).j.length === 1); check("Bartek nie widzi kopii Ani", (await api(tb, "/rest/v1/user_copies?select=*")).j.length === 0); check("Bartek widzi tylko swoje zgody", (await api(tb, "/rest/v1/consents?select=user_id")).j.every(x => x.user_id === ub));
  await api(tb, "/rest/v1/user_copies?user_id=eq." + ua, "DELETE"); check("Bartek nie usunie kopii Ani", (await api(ta, "/rest/v1/user_copies?select=rev")).j.length === 1);
  for (const [n, t, u, m, d] of [["gość: kopie", null, "/rest/v1/user_copies", "GET"], ["gość: zgody", null, "/rest/v1/consents", "GET"], ["gość: zapis", null, "/rest/v1/rpc/save_copy", "POST", { p_rev: 0, p_data: LEAD }], ["gość: usuwanie", null, "/rest/v1/rpc/delete_my_account", "POST", {}], ["zapis z pominięciem funkcji", tb, "/rest/v1/user_copies", "POST", { user_id: ua, rev: 9, data: {} }], ["dopisanie zgody", tb, "/rest/v1/consents", "POST", { user_id: ub, doc: "x", version: "y" }], ["obcy klucz w kopii", tb, "/rest/v1/rpc/save_copy", "POST", { p_rev: 0, p_data: { seed: "x" } }], ["za duża kopia", tb, "/rest/v1/rpc/save_copy", "POST", { p_rev: 0, p_data: { "sib:mode": "x".repeat(300000) } }]]) { const r = await api(t, u, m, d); check("odmowa: " + n, r.s >= 400, r); }
  const sa = (await api(ta, "/rest/v1/rpc/my_sessions", "POST", {})).j; await api(tb, "/rest/v1/rpc/revoke_session", "POST", { p_id: sa[0].id }); check("Bartek nie wyloguje Ani", (await api(ta, "/rest/v1/rpc/my_sessions", "POST", {})).j.length === sa.length);

  /* istniejący adres */
  const r = await dev(); await register(r, A); check("rejestracja na zajęty adres nie zdradza konta", await r.isVisible("#k-sent")); const l2 = await lastLink(A, "wejdz"); await go(r, l2); await r.click('[data-form="enter"] [type=submit]'); await idle(r); check("link „masz już konto” loguje", (await inside(r)) && (await r.textContent("#k-email")) === A, await text(r));

  /* błędne hasło, sesja tylko na kartę */
  await r.click('[data-act="logout"]'); check("wylogowanie", await msg(r, /Wylogowano/)); await login(r, A, "zle-haslo-123"); check("złe hasło", await msg(r, /Nieprawidłowy e-mail lub hasło/), await text(r)); await login(r, "nikt-" + id + "@example.com", "zle-haslo-123"); check("nieznany adres: ten sam komunikat", await msg(r, /Nieprawidłowy e-mail lub hasło/));
  await login(r, A, P1, false); check("bez „nie wylogowuj”: sesja tylko w karcie", await r.evaluate(() => !localStorage.getItem("sib:auth") && !!sessionStorage.getItem("sib:auth")));

  /* wylogowanie urządzeń i zmiana hasła */
  await go(p); const tr = await token(r); await p.click('[data-act="others"]'); check("wylogowanie innych", await msg(p, /Inne urządzenia zostały wylogowane/), await text(p)); check("wylogowane urządzenie od razu traci dostęp do danych", (await api(tr, "/rest/v1/user_copies?select=rev")).j.length === 0); await go(r); check("drugie urządzenie widzi logowanie", !(await inside(r)));
  await login(p2, A, P1); await go(p); await p.click("text=Zmień hasło >> nth=0"); await p.fill("#k-po", "zle-haslo-123"); await p.fill("#k-pn", P2); await p.click('[data-form="password"] [type=submit]'); check("zmiana hasła wymaga obecnego", await msg(p, /Obecne hasło jest nieprawidłowe/), await text(p));
  await idle(p); await p.fill("#k-po", P1); await p.fill("#k-pn", P2); await p.click('[data-form="password"] [type=submit]'); check("hasło zmienione", await msg(p, /Hasło zmienione/), await text(p)); await go(p2); check("zmiana hasła wylogowuje inne urządzenia", !(await inside(p2)));

  /* zapomniane hasło */
  await go(p2, "#haslo"); await p2.fill("#k-fe", A); await p2.click('[data-form="forgot"] [type=submit]'); await p2.waitForSelector("#k-sent"); const lr = await lastLink(A, "reset"); await go(p2, lr); await setpass(p2, P1); check("nowe hasło z linku", await msg(p2, /Hasło zmienione/), await text(p2)); await go(p); check("reset wylogowuje inne urządzenia", !(await inside(p)));
  await go(p2, "#haslo"); const n0 = mails().length; await p2.waitForTimeout(100); const n = await dev(); await go(n, "#haslo"); await n.fill("#k-fe", "nikt-" + id + "@example.com"); await n.click('[data-form="forgot"] [type=submit]'); await n.waitForSelector("#k-sent"); await n.waitForTimeout(500); check("reset nieznanego adresu: ten sam ekran, bez listu", mails().length === n0);

  /* eksport, angielski, usunięcie */
  await login(p, A, P1); const [dl] = await Promise.all([p.waitForEvent("download"), p.click('[data-act="export"]')]); const ex = JSON.parse(fs.readFileSync(await dl.path(), "utf8")); check("eksport danych", ex.account.email === A && JSON.parse(ex.data["sib:wp:v1"]).tx.length === 1 && ex.account.consents.length === 1);
  await p.click(".v-lang", { timeout: 3000 }); await p.waitForTimeout(200); const left = await p.evaluate(() => (document.querySelector("#konto").innerText.match(/.*[ąćęłńśźż].*/gi) || [])); check("angielski bez polskich słów", !left.length, left); await p.click(".v-lang");
  await p.click("details[data-pw] summary:has-text('Usuń konto')"); await p.fill("#k-dp", "zle-haslo-123"); await p.click('[data-form="delete"] [type=submit]'); check("usunięcie wymaga hasła", (await msg(p, /Obecne hasło jest nieprawidłowe/)) && (await inside(p)), await text(p)); await idle(p);
  await p.fill("#k-dp", P1); await p.click('[data-form="delete"] [type=submit]'); check("konto usunięte", await msg(p, /Konto zostało usunięte/), await text(p)); check("dane w przeglądarce zostają", (await p.evaluate(() => localStorage.getItem("sib:wp:v1") || "")).includes("60000")); await login(p, A, P1); check("po usunięciu nie ma logowania", await msg(p, /Nieprawidłowy/)); check("Bartek nadal ma konto", (await api(tb, "/rest/v1/rpc/my_sessions", "POST", {})).j.length === 1);

  /* brak serwera i układ */
  const z = await dev(); await z.route(u => u.port === new URL(API).port, x => x.abort()); await go(z, "#logowanie"); await z.fill("#k-le", A); await z.fill("#k-lp", P1); await z.click('[data-form="login"] [type=submit]'); check("brak serwera: czytelny komunikat", await z.waitForFunction(() => /Brak połączenia/.test(document.querySelector("#k-msg").textContent), null, { timeout: 25000 }).then(() => true, () => false), await text(z));
  await go(q); for (const w of [320, 375, 430, 768, 1024, 1440, 1920]) { await q.setViewportSize({ width: w, height: 844 }); const o = await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); check("bez przewijania w bok " + w, o <= 0, o); } await shot(q, "6-komputer");
  await q.setViewportSize({ width: 390, height: 844 }); await q.goto(BASE + "panel/"); await q.waitForTimeout(500); check("panel zaprasza do konta", await q.isVisible('main a[href="../konto/"]')); await q.click("[data-menu]"); check("ikona konta na telefonie", await q.isVisible(".v-acc")); await shot(q, "7-menu");
  for (const x of [p, p2, q, r, n, z]) if (x.errs.length) bad.push("błędy skryptów " + JSON.stringify(x.errs));
  await b.close(); console.log("sprawdzeń zaliczonych: " + ok.length + ", problemów: " + bad.length); bad.forEach(x => console.log(" ✗ " + x)); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e, "\nzaliczone: " + ok.length, bad); process.exit(1); });
