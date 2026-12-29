/* Logowanie przez Google na lokalnym Supabase Auth i udawanym Google (supabase/tests/fake_google.py).
     NODE_PATH=<moduły z playwright> node nowa/tests/google.cjs <katalog ze skrzynką testową> [katalog na zrzuty] */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const [MAIL, SHOTS] = process.argv.slice(2), BASE = "http://localhost:8080/nowa/", API = "http://localhost:8091";
const bad = [], ok = [], check = (n, c, i) => { (c ? ok : bad).push(n + (c || i == null ? "" : ": " + JSON.stringify(i))); };
(async () => {
  const b = await chromium.launch(), id = Date.now().toString(36), A = "gosia-" + id + "@gmail.com", B = "bolek-" + id + "@gmail.com", P1 = "zielony-rower-7";
  let who = A, last = null, tweak = {};
  const dev = async (o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: "pl-PL", ...o }); await c.route(u => u.hostname !== "localhost" && u.hostname !== "accounts.google.com", r => r.abort());
    await c.route("https://accounts.google.com/**", async r => { const q = Object.fromEntries(new URL(r.request().url()).searchParams); last = q; let h;
      if (!who) h = "error=access_denied&state=" + q.state; else { const t = await (await fetch("http://localhost:8092/token?" + new URLSearchParams({ email: who, nonce: tweak.nonce || q.nonce, aud: q.client_id }))).text(); h = "state=" + (tweak.state || q.state) + "&id_token=" + t + "&authuser=0&prompt=none"; }
      await r.fulfill({ contentType: "text/html", body: "<script>location.replace(" + JSON.stringify(q.redirect_uri + "#" + h) + ")</script>" }); });
    const p = await c.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); return p; };
  const settle = async p => { await p.waitForURL(u => u.hostname === "localhost"); await p.waitForFunction(() => document.querySelector('[data-k="load"]').hidden && !document.querySelector("#konto").hasAttribute("aria-busy"), null, { timeout: 15000 }); };
  const go = async (p, h = "") => { await p.goto("about:blank"); await p.goto(BASE + "konto/" + h); await settle(p); };
  const google = async (p, act = "google") => { const l = p.waitForEvent("framenavigated", f => f.url().includes("konto/#")).catch(() => {}); await p.click('[data-act="' + act + '"]:visible'); await l; await settle(p); };
  const msg = async (p, re) => { try { await p.waitForFunction(s => { const e = document.querySelector("#k-msg"); return !e.hidden && new RegExp(s).test(e.textContent); }, re.source, { timeout: 6000 }); return true; } catch (e) { return false; } };
  const text = p => p.locator("#k-msg").textContent(), vis = (p, k) => p.isVisible('[data-k="' + k + '"]'), shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + ".png") }); };
  const tok = p => p.evaluate(() => JSON.parse(sessionStorage.getItem("sib:auth") || localStorage.getItem("sib:auth")).access_token);
  const rpc = async (t, n, d) => { const r = await fetch(API + "/rest/v1/rpc/" + n, { method: "POST", headers: { apikey: "test", "Content-Type": "application/json", Authorization: "Bearer " + t }, body: JSON.stringify(d || {}) }); return { s: r.status, t: await r.text() }; };
  const mail = async (to, kind) => { for (let i = 0; i < 40; i++) { const m = fs.readdirSync(MAIL).sort().reverse().map(f => fs.readFileSync(path.join(MAIL, f), "utf8").replace(/=\r?\n/g, "").replace(/=3D/g, "=")).find(x => x.includes("To: " + to) && x.includes("#" + kind + "=")); if (m) return m.match(new RegExp("#" + kind + "=[\\w-]+"))[0]; await new Promise(r => setTimeout(r, 100)); } throw new Error("brak listu " + kind); };

  let p = await dev(); await go(p, "#logowanie"); check("przycisk Google", await p.isVisible(".k-google")); check("ikona: niezalogowany", !(await p.evaluate(() => document.querySelector(".v-acc").classList.contains("on")))); await shot(p, "g1-logowanie");
  who = null; await google(p); check("rezygnacja w Google: wraca do logowania bez błędu", (await vis(p, "out")) && !(await p.isVisible("#k-msg")), await text(p));
  who = A; tweak = { state: "obcy" }; await google(p); check("obcy state odrzucony", (await msg(p, /nie powiodło/)) && !(await p.evaluate(() => localStorage.getItem("sib:auth"))));
  tweak = { nonce: "obcy" }; await google(p); check("obcy nonce odrzucony przez serwer", await msg(p, /nie powiodło/), await text(p)); tweak = {};
  await google(p); check("prosimy tylko o adres e-mail", last.scope === "openid email" && last.response_type === "id_token" && last.redirect_uri === BASE + "konto/", last);
  check("nowe konto: najpierw zgoda", (await vis(p, "terms")) && (await p.textContent('[data-k="terms"] [data-mail]')) === A); check("token znika z adresu", !/id_token/.test(p.url()), p.url()); await shot(p, "g2-zgoda");
  const t0 = await tok(p); let r = await rpc(t0, "save_copy", { p_rev: 0, p_data: { "sib:mode": "adv" } }); check("bez zgody serwer nie zapisze kopii", /terms_required/.test(r.t), r); await p.reload(); await settle(p); check("po odświeżeniu nadal pyta o zgodę", await vis(p, "terms"));
  await p.click('[data-form="terms"] [type=submit]'); check("bez zaznaczenia nie przejdzie", await vis(p, "terms")); await p.check("#k-gt"); await p.click('[data-form="terms"] [type=submit]'); check("konto gotowe", await msg(p, /Konto jest gotowe/), await text(p)); check("zgoda zapisana", /2026-12-29/.test(await p.textContent("#k-cons")));
  check("ikona: zalogowany", await p.evaluate(() => { const a = document.querySelector(".v-acc"); return a.classList.contains("on") && a.innerText.includes("Zalogowano") && !!a.title; })); await shot(p, "g3-konto");
  await p.goto(BASE); await p.waitForTimeout(500); check("ikona na stronie głównej", await p.evaluate(() => document.querySelector(".v-acc").classList.contains("on"))); await shot(p, "g4-glowna"); await go(p);
  for (const w of [320, 360, 390, 768, 1024, 1280, 1440, 1920]) { await p.setViewportSize({ width: w, height: 844 }); const o = await p.evaluate(() => { const a = document.querySelector(".v-acc").getBoundingClientRect(), t = document.querySelector(".v-top").getBoundingClientRect(); return { over: document.documentElement.scrollWidth - document.documentElement.clientWidth, w: a.width, h: t.height, r: a.right }; }); check("ikona mieści się " + w, o.over <= 0 && o.w >= 44 && o.r <= w && o.h <= (w < 1024 ? 64 : 130), o); if (w === 320 || w === 1440) await shot(p, "g5-" + w); } await p.setViewportSize({ width: 390, height: 844 });
  check("konto bez hasła: propozycja hasła zamiast zmiany", (await p.isVisible('[data-act="mkpass"]')) && !(await p.isVisible('details[data-pw]'))); await p.click('[data-act="put"]').catch(() => {});
  await p.click('[data-act="logout"]'); await msg(p, /Wylogowano/); check("ikona po wylogowaniu", !(await p.evaluate(() => document.querySelector(".v-acc").classList.contains("on"))));
  await google(p); check("kolejne logowanie bez pytania o zgodę", await vis(p, "in"), await text(p));

  /* hasło dla konta Google */
  await p.click('[data-act="mkpass"]'); check("link do hasła wysłany", await msg(p, /Wysłaliśmy link/), await text(p)); await go(p, await mail(A, "reset")); await p.fill("#k-sp", P1); await p.click('[data-form="set"] [type=submit]'); check("hasło ustawione", await msg(p, /Hasło zmienione/), await text(p)); check("teraz jest zmiana hasła", (await p.isVisible('details[data-pw] >> nth=0')) && !(await p.isVisible('[data-act="mkpass"]')));

  /* konto z e-maila i to samo przez Google */
  const q = await dev(); await go(q, "#rejestracja"); check("Google także przy rejestracji", await q.isVisible(".k-google")); await q.fill("#k-re", B); await q.check("#k-rt"); await q.click('[data-form="register"] [type=submit]'); await q.waitForSelector("#k-sent"); check("przycisk znika po wysłaniu linku", !(await q.isVisible(".k-google"))); await go(q, await mail(B, "dokoncz")); await q.fill("#k-sp", P1); await q.click('[data-form="set"] [type=submit]'); await msg(q, /gotowe/); const s1 = JSON.parse(Buffer.from((await tok(q)).split(".")[1], "base64url")).sub;
  const q2 = await dev(); who = B; await go(q2, "#logowanie"); await q2.setChecked('[name="remember"]', false); await google(q2); check("Google łączy się z istniejącym kontem", (await vis(q2, "in")) && JSON.parse(Buffer.from((await tok(q2)).split(".")[1], "base64url")).sub === s1, await text(q2)); check("„nie wylogowuj” działa też z Google", await q2.evaluate(() => !localStorage.getItem("sib:auth") && !!sessionStorage.getItem("sib:auth")));
  await go(q); check("hasło po połączeniu nadal działa", await vis(q, "in") && await q.isVisible('details[data-pw] >> nth=0'));

  /* usuwanie */
  const C = "celina-" + id + "@gmail.com", d = await dev(); who = C; await go(d); await google(d); await d.check("#k-gt"); await d.click('[data-form="terms"] [type=submit]'); await msg(d, /gotowe/); await d.click('details[data-nopw] summary');
  who = B; await google(d, "gdelete"); check("inne konto Google: nic nie znika", (await msg(d, /inne konto Google/)) && (await d.textContent("#k-email")) === C, await text(d)); await d.click('details[data-nopw] summary');
  who = C; await google(d, "gdelete"); check("pytanie przed usunięciem", (await vis(d, "bye")) && last.login_hint === C); await shot(d, "g6-usun"); await d.click('[data-act="stay"]'); await d.waitForSelector("#k-email:visible"); await d.click('details[data-nopw] summary'); await google(d, "gdelete"); await d.click('[data-k="bye"] [data-act="erase"]'); check("konto usunięte", await msg(d, /zostało usunięte/), await text(d));
  await google(d); check("po usunięciu Google zakłada nowe konto i pyta o zgodę", await vis(d, "terms")); await d.click(".v-lang"); await d.waitForTimeout(200); const left = await d.evaluate(() => document.querySelector("#konto").innerText.match(/.*[ąćęłńśźż].*/gi) || []); check("angielski bez polskich słów", !left.length, left); await d.click(".v-lang"); await d.click('[data-k="terms"] [data-act="erase"]'); check("rezygnacja usuwa konto", await msg(d, /zostało usunięte/), await text(d));
  check("e-mailem nadal nie da się założyć konta bez zgody", (await fetch(API + "/auth/v1/otp", { method: "POST", headers: { apikey: "test", "Content-Type": "application/json" }, body: JSON.stringify({ email: "x-" + id + "@example.com", create_user: true, data: { provider: "google" } }) })).status >= 400);
  for (const x of [p, q, q2, d]) if (x.errs.length) bad.push("błędy skryptów " + JSON.stringify(x.errs));
  await b.close(); console.log("sprawdzeń zaliczonych: " + ok.length + ", problemów: " + bad.length); bad.forEach(x => console.log(" ✗ " + x)); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e, "\nzaliczone: " + ok.length, bad); process.exit(1); });
