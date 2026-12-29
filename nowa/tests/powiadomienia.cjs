/* Test zamka na narzędziach Premium i powiadomień push na lokalnym zapleczu: patrz supabase/tests/README.md
     PSQL="psql -h /tmp -p 5455 -U postgres -q" NODE_PATH=<moduły z playwright> node nowa/tests/powiadomienia.cjs [http://localhost:8080/nowa/] [http://localhost:8091] [katalog na zrzuty] */
const { chromium } = require("playwright"), path = require("path"), { execSync } = require("child_process"), { createECDH } = require("crypto");
const [BASE = "http://localhost:8080/nowa/", API = "http://localhost:8091", SHOTS] = process.argv.slice(2);
const bad = [], ok = [], check = (n, c, i) => { (c ? ok : bad).push(n + (c || i == null ? "" : ": " + JSON.stringify(i))); };
const sql = q => execSync(process.env.PSQL + " -At", { input: q }).toString().trim();
const ctl = async b => (await fetch("http://127.0.0.1:8095", b ? { method: "POST", body: JSON.stringify(b) } : {})).json();
const fn = async (h = {}, b = {}) => { const r = await fetch(API + "/functions/v1/alerts", { method: "POST", headers: { "Content-Type": "application/json", ...h }, body: JSON.stringify(b) }); return { s: r.status, j: await r.json() }; };
const ec = createECDH("prime256v1"); ec.setPrivateKey(Buffer.alloc(32, 7)); const P256 = ec.getPublicKey().toString("base64url"), AUTH = Buffer.alloc(16, 9).toString("base64url");
const PASS = "zielony-rower-7";
(async () => {
  const b = await chromium.launch(), id = Date.now().toString(36);
  const api = async (t, n, body) => { const r = await fetch(API + "/rest/v1/rpc/" + n, { method: "POST", headers: { apikey: "test", "Content-Type": "application/json", ...(t ? { Authorization: "Bearer " + t } : {}) }, body: JSON.stringify(body || {}) }); return { s: r.status, j: await r.json().catch(() => null) }; };
  const dev = async (name, opts = {}) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: "pl-PL", ...opts });
    await c.route(u => u.hostname !== "localhost", r => r.abort());
    /* przeglądarka testowa nie ma usługi push, więc udajemy zgodę i subskrypcję */
    await c.addInitScript(([ep, p256dh, auth]) => {
      if (!location.href.startsWith("http")) return;
      let sub = localStorage.getItem("test:sub"); const S = () => ({ endpoint: ep, options: {}, toJSON: () => ({ endpoint: ep, keys: { p256dh, auth } }), unsubscribe: async () => { localStorage.removeItem("test:sub"); sub = null; return true; } });
      Object.defineProperty(Notification, "permission", { get: () => window.DENY ? "denied" : "granted" }); Notification.requestPermission = async () => Notification.permission;
      PushManager.prototype.getSubscription = async () => sub ? S() : null; PushManager.prototype.subscribe = async o => { if (o.applicationServerKey.length !== 65) throw new Error("klucz"); localStorage.setItem("test:sub", sub = "1"); return S(); };
    }, ["https://fcm.googleapis.com/fcm/send/" + name + "-" + id, P256, AUTH]);
    const p = await c.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); return p;
  };
  const mk = async mail => { /* konto bez listów: wpis przez Auth, potwierdzenie w bazie */
    await fetch(API + "/auth/v1/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: mail, password: PASS, data: { terms: "2026-12-29" } }) });
    sql(`update auth.users set email_confirmed_at = now() where email = '${mail}'`); };
  const login = async (p, m) => { await p.goto(BASE + "konto/#logowanie"); await p.waitForFunction(() => document.querySelector('[data-k="load"]').hidden); await p.fill("#k-le", m); await p.fill("#k-lp", PASS); await p.setChecked('[name="remember"]', true); await p.click('[data-form="login"] [type=submit]'); await p.waitForSelector("#k-email", { timeout: 8000 }); };
  const prem = async (p, h = "") => { await p.goto("about:blank"); await p.goto(BASE + "aplikacja/" + h); }, wait = (p, re, sel = "#sib-alerts") => p.waitForFunction(([s, q]) => new RegExp(s).test(document.querySelector(q).textContent), [re.source, sel], { timeout: 8000 }).then(() => true, () => false);
  const token = p => p.evaluate(() => JSON.parse(localStorage.getItem("sib:auth")).access_token), shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + ".png"), fullPage: true }); };
  const secret = sql("select cron_secret from private.push_config"), cron = () => fn({ "x-cron": secret }), A = "ania-" + id + "@example.com", B = "bartek-" + id + "@example.com"; await mk(A); await mk(B);
  await ctl({ usd: 60000, sent: [], gone: false, down: false });

  /* wejścia funkcji */
  check("cron bez hasła odrzucony", (await fn({ "x-cron": "zle" })).s === 401); check("wywołanie bez logowania odrzucone", (await fn()).s === 401); check("fałszywy token odrzucony", (await fn({ Authorization: "Bearer x.y.z" }, { endpoint: "x" })).s >= 400);
  await cron(); const key = sql("select public_key from private.push_config"); check("klucze powstają przy pierwszym uruchomieniu", key.length > 80); await cron(); check("i się nie zmieniają", sql("select public_key from private.push_config") === key);
  for (const n of ["alerts_state", "alerts_plan", "alerts_on", "alerts_off", "alerts_device", "alerts_batch", "alerts_jwk", "alerts_keys", "alerts_sent", "alerts_gone"]) { const args = { alerts_state: { p_endpoint: "" }, alerts_plan: { p_plan: {}, p_lang: "pl" }, alerts_on: { p_endpoint: "", p_p256dh: "", p_auth: "", p_plan: {}, p_lang: "pl" }, alerts_off: { p_endpoint: "" }, alerts_device: { p_endpoint: "" }, alerts_batch: { p_secret: secret }, alerts_jwk: {}, alerts_keys: { p_jwk: {}, p_public: "" }, alerts_sent: { p_user: "00000000-0000-0000-0000-000000000000", p_state: {} }, alerts_gone: { p_id: 1 } }[n]; const r = await api(null, n, args); check("gość nie wywoła " + n, r.s === 401 || r.s === 403, r); }

  /* gość: zamek, dane zostają */
  const g = await dev("gosc"); await g.goto(BASE); const old = JSON.stringify({ cur: "PLN", levels: [{ id: "a1", p: 200000, a: 500 }] }); await prem(g); check("gość nie widzi narzędzi", !(await g.isVisible("#dca")) && !(await g.isVisible("#demo-whatif")) && !(await g.isVisible("#sib-alerts"))); check("gość widzi zaproszenie", (await g.locator("[data-lock]:visible").count()) === 2); check("bez danych nie ma przycisku pobierania", !(await g.isVisible("text=Pobierz swoje dane")));
  await shot(g, "gosc"); await g.evaluate(o => localStorage.setItem("sib:app:dca", o), old); await prem(g); const [dl] = await Promise.all([g.waitForEvent("download"), g.click("text=Pobierz swoje dane >> nth=0")]); check("gość pobiera swoje dane", JSON.parse(require("fs").readFileSync(await dl.path(), "utf8")).data["sib:app:dca"].levels[0].p === 200000); check("dane gościa nietknięte", (await g.evaluate(() => localStorage.getItem("sib:app:dca"))) === old);
  await g.goto(BASE + "panel/"); check("portfel działa bez konta", await g.isVisible("#sib-pf"));
  await login(g, A); await prem(g); check("po zalogowaniu narzędzia są otwarte", await g.waitForSelector("#dca-add", { timeout: 8000 }).then(() => true, () => false)); check("i zapisany wcześniej plan jest na miejscu", /200\s000/.test(await g.textContent("#dca"))); check("zaproszenie znika", (await g.locator("[data-lock]:visible").count()) === 0);

  /* dzień zakupu, progi, włączenie */
  check("powiadomienia gotowe do włączenia", await wait(g, /poziomy zakupu: 1, progi wyjścia: 0, dzień zakupu: nie/)); await g.selectOption('[data-day="f"]', "m"); const today = +new Intl.DateTimeFormat("en", { timeZone: "Europe/Warsaw", day: "numeric" }).format(new Date()); await g.selectOption('[data-day="d"]', String(Math.min(today, 28))); await g.fill('[data-day="a"]', "400"); await g.locator('[data-day="a"]').blur();
  check("dzień zakupu zapisany", await g.evaluate(d => { const x = JSON.parse(localStorage.getItem("sib:app:dca")).day; return x.f === "m" && x.d === d && x.a === 400 && x.c === "PLN"; }, Math.min(today, 28))); await g.reload(); await g.waitForSelector('[data-day="a"]'); check("dzień zakupu widać po odświeżeniu", (await g.inputValue('[data-day="a"]')) === "400");
  await g.evaluate(() => localStorage.setItem("sib:app:exit", JSON.stringify({ levels: [{ id: "e1", p: 300000, s: 25, c: "PLN" }], ex: false }))); await g.reload(); await wait(g, /progi wyjścia: 1/); await g.waitForSelector('[data-al="on"]:not([disabled])'); await g.click('[data-al="on"]'); check("włączenie powiadomień", await wait(g, /Włączone\. Powiadomienia/), await g.textContent("#sib-alerts")); await shot(g, "wlaczone");
  const n0 = +sql("select count(*) from public.push_devices"); check("urządzenie w bazie", n0 === 1, n0); await g.click('[data-al="test"]'); check("test wysłany", await wait(g, /Wysłano/)); check("treść testu", /powiadomienia działają/.test((await ctl()).sent[0].t));

  /* wysyłka przy zamkniętej stronie */
  await g.goto("about:blank"); const strip = () => sql("update public.alerts set state = '{}'"), noDay = () => sql("update public.alerts set plan = plan - 'day'");
  const hour = +new Intl.DateTimeFormat("en", { timeZone: "Europe/Warsaw", hour: "2-digit", hourCycle: "h23" }).format(new Date()); await ctl({ sent: [] }); await cron(); let s = (await ctl()).sent; if (today <= 28 && hour >= 8) check("przypomnienie o dniu zakupu", s.length === 1 && /dzień zakupu/.test(s[0].t) && /400/.test(s[0].b), s); await cron(); check("bez powtórek", (await ctl()).sent.length === s.length); noDay(); strip();
  await ctl({ sent: [], usd: 49000 }); await cron(); s = (await ctl()).sent; check("poziom zakupu", s.length === 1 && /poziom 200\s000 zł/.test(s[0].t) && /500/.test(s[0].b), s); await ctl({ usd: 48000 }); await cron(); check("ten sam poziom tylko raz", (await ctl()).sent.length === 1);
  await ctl({ sent: [], usd: 76000 }); await cron(); s = (await ctl()).sent; check("próg wyjścia", s.length === 1 && /próg wyjścia 300\s000 zł/.test(s[0].t) && /25%/.test(s[0].b), s);
  await ctl({ sent: [], usd: 49000, down: true }); await cron(); check("bez ceny nic nie wychodzi", (await ctl()).sent.length === 0); await ctl({ down: false }); await cron(); check("po powrocie cen działa", (await ctl()).sent.length === 1);

  /* zmiana planu, inne osoby */
  await prem(g); await g.waitForSelector("#dca-add"); await wait(g, /włączone/); await g.fill('#dca-add [name=p]', "150000"); await g.fill('#dca-add [name=a]', "100"); await g.click("#dca-add button"); await g.waitForTimeout(2000); check("zmiana planu trafia na serwer", /150000/.test(sql("select plan from public.alerts")), sql("select plan from public.alerts"));
  const q = await dev("bartek"); await login(q, B); const tb = await token(q), ep = "https://fcm.googleapis.com/fcm/send/gosc-" + id, keys = { p_p256dh: P256, p_auth: AUTH, p_plan: {}, p_lang: "pl" };
  check("obcy nie widzi urządzenia", (await api(tb, "alerts_device", { p_endpoint: ep })).j === null && (await api(tb, "alerts_state", { p_endpoint: ep })).j.here === false); await api(tb, "alerts_off", { p_endpoint: ep }); check("obcy nie wyłączy", +sql("select count(*) from public.push_devices") === 1); check("obcy nie wyśle testu", (await fn({ Authorization: "Bearer " + tb }, { endpoint: ep })).s === 404);
  for (const n of ["alerts_batch", "alerts_jwk", "alerts_sent", "alerts_gone", "alerts_keys"]) check("użytkownik nie wywoła " + n, (await api(tb, n, { alerts_batch: { p_secret: secret }, alerts_jwk: {}, alerts_sent: { p_user: "00000000-0000-0000-0000-000000000000", p_state: {} }, alerts_gone: { p_id: 1 }, alerts_keys: { p_jwk: {}, p_public: "" } }[n])).s === 403);
  for (const t of ["alerts", "push_devices"]) check("brak dostępu do tabeli " + t, (await fetch(API + "/rest/v1/" + t, { headers: { apikey: "test", Authorization: "Bearer " + tb } })).status >= 400);
  for (const e of ["http://fcm.googleapis.com/x", "https://evil.example/x", "https://fcm.googleapis.com.evil.example/x", "https://evilgoogleapis.com/x", "https://localhost/x"]) check("obcy adres push odrzucony " + e, (await api(tb, "alerts_on", { p_endpoint: e, ...keys })).s >= 400); check("za duży plan odrzucony", (await api(tb, "alerts_on", { p_endpoint: ep + "b", ...keys, p_plan: { x: "y".repeat(9000) } })).s >= 400);
  await prem(q); await q.waitForSelector("#dca-add"); check("przykładowe poziomy nie włączają powiadomień", await q.isDisabled('[data-al="on"]')); await q.evaluate(() => { window.DENY = true; }); await q.fill('#dca-add [name=p]', "100000"); await q.fill('#dca-add [name=a]', "100"); await q.click("#dca-add button"); check("blokada w przeglądarce opisana", await wait(q, /zablokowane w przeglądarce/));
  await q.evaluate(() => { window.DENY = false; window.dispatchEvent(new CustomEvent("sib:plan")); }); await q.click('[data-al="on"]'); check("Bartek włącza", await wait(q, /Włączone/)); await q.click('[data-al="off"]'); check("Bartek wyłącza i plan znika", (await wait(q, /Plan został usunięty/)) && +sql("select count(*) from public.alerts") === 1);

  /* wygaśnięcie i wylogowanie */
  await g.goto(BASE + "konto/"); await g.waitForSelector("#k-email"); await g.click('[data-act="logout"]'); await g.waitForFunction(() => /Wylogowano/.test(document.querySelector("#k-msg").textContent)); check("wylogowanie kończy powiadomienia", +sql("select count(*) from public.push_devices") === 0); await ctl({ sent: [] }); await cron(); check("plan znika z serwera, nic nie wychodzi", +sql("select count(*) from public.alerts") === 0 && (await ctl()).sent.length === 0);
  await prem(g); check("po wylogowaniu zamek wraca", (await g.locator("[data-lock]:visible").count()) === 2 && !(await g.isVisible("#dca"))); check("plan zostaje w przeglądarce", /150000/.test(await g.evaluate(() => localStorage.getItem("sib:app:dca"))));
  await login(g, A); await prem(g); await g.waitForSelector('[data-al="on"]:not([disabled])'); await g.click('[data-al="on"]'); await wait(g, /Włączone/); strip(); await ctl({ gone: true, usd: 30000 }); await cron(); check("wygasła subskrypcja usunięta", +sql("select count(*) from public.push_devices") === 0); await ctl({ gone: false });

  /* układ, język, brak sieci */
  await prem(g); await g.waitForSelector("#dca-add"); for (const w of [320, 390, 768, 1440]) { await g.setViewportSize({ width: w, height: 844 }); const o = await g.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); check("bez przewijania w bok " + w, o <= 0, o); } await shot(g, "komputer"); await g.setViewportSize({ width: 390, height: 844 });
  await g.click(".v-lang"); await g.waitForTimeout(300); const pl = await g.evaluate(() => (document.querySelector("#plan-dca").innerText + "\n" + document.querySelector("#sib-alerts").innerText).replace(/zł/g, "").match(/.*[ąćęłńśźż].*/gi) || []); check("angielski bez polskich słów", !pl.length, pl); await g.click(".v-lang");
  await prem(g, "#wyjscie"); check("link z powiadomienia otwiera plan wyjścia", await g.waitForSelector('[data-demo="exit"][aria-selected="true"]', { timeout: 6000 }).then(() => true, () => false));
  await g.route(u => u.port === new URL(API).port, x => x.abort()); await prem(g); check("bez sieci zapisana sesja otwiera narzędzia", await g.waitForSelector("#dca-add", { timeout: 25000 }).then(() => true, () => false));
  for (const x of [g, q]) if (x.errs.length) bad.push("błędy skryptów " + JSON.stringify(x.errs));
  await b.close(); console.log("sprawdzeń zaliczonych: " + ok.length + ", problemów: " + bad.length); bad.forEach(x => console.log(" ✗ " + x)); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e, "\nzaliczone: " + ok.length, bad); process.exit(1); });
