/* Should I Buy Bitcoin? – powiadomienia Premium o poziomach planu DCA.
 *
 * Dwa tryby, oba za 0 zł:
 *  1) W przeglądarce (bez serwera): gdy strona jest otwarta w dowolnej karcie, także w tle,
 *     co minutę sprawdzamy cenę i przy osiągnięciu poziomu pokazujemy powiadomienie systemowe z dźwiękiem.
 *  2) Z serwerem (Cloudflare Workers, plik data/push_config.json): powiadomienia push działają także po zamknięciu
 *     karty, a na życzenie również e-mail (z potwierdzeniem adresu).
 * Plan DCA czytamy z localStorage („sib:app:dca”), który zapisuje podstrona Aplikacja.
 */
(function () {
  "use strict";
  if (window.__sibAlerts) return; window.__sibAlerts = 1;
  var me = document.currentScript, BASE = new URL("../", me ? me.src : location.href).href; // katalog /nowa/
  var SKEY = "sib:alerts", DKEY = "sib:app:dca", TICK = "sib:alerts:tick";
  var REARM = 1.03, EVERY = 60000;
  var A = load(SKEY, {}), API = null, VAPID = null, MAILOK = false, live = null, ctx = null, busy = false;
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save() { try { localStorage.setItem(SKEY, JSON.stringify(A)); } catch (e) {} }
  function lang() { var u = load("sib:wp:v1", {}); return u.lang === "en" ? "en" : u.lang ? "pl" : ((navigator.language || "pl").slice(0, 2) === "pl" ? "pl" : "en"); }
  function T(pl, en) { return lang() === "en" ? en : pl; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function money(x, c) { var n = Math.round(x).toLocaleString(lang() === "en" ? "en-US" : "pl-PL"); return c === "PLN" ? n + " zł" : c === "EUR" ? n + " €" : "$" + n; }
  function plan() { var d = load(DKEY, null); return d && Array.isArray(d.levels) && !d.example ? d.levels.filter(function (x) { return x && x.p > 0; }) : []; }
  function supported() { return "Notification" in window && "serviceWorker" in navigator; }
  function pushSupported() { return supported() && "PushManager" in window; }
  function isIOS() { return /iP(hone|ad|od)/.test(navigator.userAgent) && !window.MSStream; }
  function standalone() { return window.matchMedia && window.matchMedia("(display-mode: standalone)").matches || navigator.standalone; }

  /* ---------- dźwięk (generowany, bez plików i licencji) ---------- */
  function audio() {
    try { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === "suspended") ctx.resume(); } catch (e) {}
    return ctx;
  }
  function chime() {
    var c = audio(); if (!c) return;
    [[880, 0], [1175, 0.18], [1568, 0.36]].forEach(function (n) {
      var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + n[1];
      o.type = "sine"; o.frequency.value = n[0];
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.55);
    });
  }
  // Przeglądarki pozwalają grać dźwięk dopiero po geście użytkownika – „odblokowujemy” go przy pierwszym kliknięciu.
  document.addEventListener("pointerdown", function () { if (A.on) audio(); }, { capture: true, passive: true });
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", function (e) { if (e.data && e.data.type === "sib-alert") chime(); });

  /* ---------- service worker i powiadomienie ---------- */
  var swReg = null;
  function sw() {
    if (swReg) return Promise.resolve(swReg);
    if (!supported()) return Promise.reject(new Error("unsupported"));
    return navigator.serviceWorker.register(BASE + "sw.js", { scope: BASE }).then(function (r) { swReg = r; return navigator.serviceWorker.ready.then(function () { return r; }); });
  }
  function notify(title, body, tag) {
    chime();
    var opts = { body: body, tag: tag, renotify: true, requireInteraction: true, silent: false, icon: BASE + "assets/icon-192.png", badge: BASE + "assets/favicon-32.png", vibrate: [200, 100, 200, 100, 400], data: { url: BASE + "aplikacja/#plan-dca" } };
    return sw().then(function (r) { return r.showNotification(title, opts); }).catch(function () { try { new Notification(title, opts); } catch (e) {} });
  }

  /* ---------- tryb 1: sprawdzanie w przeglądarce ---------- */
  /* cena: alternative.me (darmowe API, dozwolone także komercyjnie, z podpisem), kursy walut: NBP przez state.json.
     Metodologia 1.1: bez CoinGecko (plan Demo nie daje licencji komercyjnej). */
  function stateJson() { return fetch(BASE + "data/state.json?t=" + Math.floor(Date.now() / 3e5), { cache: "no-cache" }).then(function (r) { return r.json(); }); }
  function fetchPrice() {
    var tick = fetch("https://api.alternative.me/v2/ticker/bitcoin/?convert=USD", { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { var d = j.data || {}, k = Object.keys(d)[0], q = k && d[k].quotes && d[k].quotes.USD; if (!q || !isFinite(q.price)) throw new Error("ticker"); return q.price; });
    return Promise.all([tick.catch(function () { return null; }), stateJson()]).then(function (r) {
      var m = r[1].market, f = m.fx || {}, live = r[0] != null, u = live ? r[0] : m.price.usd;
      return { USD: u, PLN: f.USD ? u * f.USD : null, EUR: f.USD && f.EUR ? u * f.USD / f.EUR : null, at: live ? Date.now() : Date.parse(m.price.at), src: live ? "alternative.me" : "state" };
    });
  }
  function check() {
    if (!A.on || A.server || Notification.permission !== "granted") return;
    var now = Date.now(), last = +localStorage.getItem(TICK) || 0;
    if (now - last < EVERY - 5000) return;                       // inna karta właśnie sprawdziła
    try { localStorage.setItem(TICK, String(now)); } catch (e) {}
    fetchPrice().then(function (px) {
      live = px; A = load(SKEY, A); A.hit = A.hit || {};
      plan().forEach(function (x) {
        var c = x.c || "PLN", pc = px[c], k = x.id + "|" + x.p + "|" + c; if (!pc) return;
        if (A.hit[k] && pc > x.p * REARM) delete A.hit[k];
        else if (!A.hit[k] && pc <= x.p) {
          A.hit[k] = 1;
          notify(T("BTC osiągnął Twój poziom ", "BTC reached your level ") + money(x.p, c),
            T("Cena teraz: ", "Price now: ") + money(pc, c) + "." + (x.a ? T(" Kwota w Twoim planie: ", " Amount in your plan: ") + money(x.a, c) + "." : "") + T(" Przypomnienie o Twoim planie, nie porada.", " Reminder of your own plan, not advice."),
            "sib-dca-" + x.id);
        }
      });
      save(); render();
    }).catch(function () {});
  }
  setInterval(check, EVERY); setTimeout(check, 3000);

  /* ---------- tryb 2: serwer (push po zamknięciu karty + e-mail) ---------- */
  function cfg() {
    return fetch(BASE + "data/push_config.json?t=" + Math.floor(Date.now() / 36e5), { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
      .then(function (c) { API = c && c.api ? String(c.api).replace(/\/$/, "") : null; if (!API) return; return fetch(API + "/api/vapid").then(function (r) { return r.json(); }).then(function (j) { VAPID = j.key || null; MAILOK = !!j.mail; }).catch(function () { VAPID = null; }); });
  }
  function rid(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function ident() { if (!A.id) { A.id = rid(12); A.tok = rid(24); save(); } return { id: A.id, tok: A.tok }; }
  function post(path, body) {
    return fetch(API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json().then(function (j) { j._st = r.status; return j; }); });
  }
  function levelsPayload() { return plan().map(function (x) { return { id: x.id, p: x.p, a: x.a, c: x.c || "PLN" }; }); }
  function sync(extra) {
    if (!API) return Promise.reject(new Error("no server"));
    var id = ident(), b = Object.assign({ id: id.id, tok: id.tok, lang: lang(), levels: levelsPayload(), accept: true }, extra || {});
    return post("/api/sync", b).then(function (j) {
      if (j._st === 403) { A.id = null; save(); throw new Error("forbidden"); }
      if (j.ok) { A.server = !!j.push; A.email = j.email ? (b.email !== undefined ? b.email : A.email) : null; A.emailSt = j.email; save(); }
      return j;
    });
  }
  function b64ToU8(s) { var p = "=".repeat((4 - s.length % 4) % 4), raw = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")), o = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) o[i] = raw.charCodeAt(i); return o; }
  function subscribePush() {
    if (!API || !VAPID || !pushSupported()) return Promise.resolve(null);
    return sw().then(function (r) {
      return r.pushManager.getSubscription().then(function (s) { return s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(VAPID) }); });
    }).then(function (s) { return s ? sync({ push: s.toJSON() }) : null; });
  }
  var syncT = null;
  window.addEventListener("sib:dca", function () { render(); if (!API || !(A.server || A.email)) return; clearTimeout(syncT); syncT = setTimeout(function () { sync().catch(function () {}); }, 1500); });
  window.addEventListener("storage", function (e) { if (e.key === DKEY || e.key === SKEY) { A = load(SKEY, A); render(); } });

  /* ---------- akcje ---------- */
  function enable() {
    if (!supported()) return say(T("Ta przeglądarka nie obsługuje powiadomień.", "This browser does not support notifications."), "warn");
    if (!A.accepted) return say(T("Zaznacz akceptację regulaminu.", "Tick the terms box first."), "warn");
    audio(); busy = true; render();
    Notification.requestPermission().then(function (p) {
      if (p !== "granted") { busy = false; render(); return say(T("Przeglądarka zablokowała powiadomienia. Zezwól na nie w ustawieniach strony (ikona kłódki obok adresu).", "Notifications are blocked. Allow them in site settings (padlock icon next to the address)."), "warn"); }
      A.on = true; A.since = Date.now(); save();
      return sw().then(function () { return subscribePush().catch(function () { return null; }); }).then(function () {
        busy = false; render(); check();
        say(A.server ? T("Włączone. Powiadomienia przyjdą także po zamknięciu karty.", "On. Alerts will arrive even after closing the tab.") : T("Włączone. Powiadomienia działają, gdy strona jest otwarta w dowolnej karcie, także w tle.", "On. Alerts work while the site is open in any tab, also in the background."), "ok");
      });
    }).catch(function () { busy = false; render(); });
  }
  function disable() {
    busy = true; render();
    var done = function () { A.on = false; A.server = false; A.email = null; A.emailSt = null; A.hit = {}; A.id = null; A.tok = null; busy = false; save(); render(); say(T("Powiadomienia wyłączone, dane usunięte z serwera.", "Alerts off, data deleted from the server."), "ok"); };
    var p1 = swReg || (navigator.serviceWorker ? navigator.serviceWorker.getRegistration(BASE) : Promise.resolve(null));
    Promise.resolve(p1).then(function (r) { return r && r.pushManager ? r.pushManager.getSubscription().then(function (s) { return s && s.unsubscribe(); }) : null; }).catch(function () {})
      .then(function () { return API && A.id ? post("/api/delete", { id: A.id, tok: A.tok }).catch(function () {}) : null; }).then(done, done);
  }
  function test() {
    audio();
    say(T("Za 5 sekund przyjdzie testowe powiadomienie. Możesz teraz przełączyć się na inną kartę.", "A test alert will arrive in 5 seconds. You can switch to another tab now."), "ok");
    setTimeout(function () {
      if (A.server && API && A.id) post("/api/test", { id: A.id, tok: A.tok }).then(function (j) { if (!j.ok) notify(T("Test: powiadomienia działają", "Test: alerts work"), T("Serwer nie dostarczył pusha, ale powiadomienie w przeglądarce działa.", "The server push failed, but browser alerts work."), "sib-test"); }).catch(function () {});
      else notify(T("Test: powiadomienia działają", "Test: alerts work"), T("Tak wygląda alert, gdy BTC dojdzie do poziomu z Twojego planu DCA.", "This is how an alert looks when BTC reaches a level from your DCA plan."), "sib-test");
    }, 5000);
  }
  function setEmail(e) {
    if (!API) return say(T("Powiadomienia e-mail ruszą po podłączeniu serwera.", "E-mail alerts start once the server is connected."), "warn");
    if (!A.accepted) return say(T("Zaznacz akceptację regulaminu.", "Tick the terms box first."), "warn");
    if (e && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(e)) return say(T("Podaj poprawny adres e-mail.", "Enter a valid e-mail address."), "warn");
    busy = true; render();
    sync({ email: e || "" }).then(function (j) {
      busy = false; render();
      if (j.error === "too many") return say(T("Wysłano już 3 maile potwierdzające. Sprawdź folder spam.", "3 confirmation e-mails were already sent. Check your spam folder."), "warn");
      if (!j.ok) return say(T("Nie udało się zapisać adresu.", "Could not save the address."), "warn");
      say(e ? T("Wysłaliśmy link potwierdzający na " + e + ". Kliknij go, aby włączyć e-maile (sprawdź też spam).", "We sent a confirmation link to " + e + ". Click it to turn on e-mails (check spam too).") : T("Adres e-mail usunięty.", "E-mail address removed."), "ok");
    }).catch(function () { busy = false; render(); say(T("Serwer powiadomień nie odpowiada. Spróbuj później.", "The alert server is not responding. Try later."), "warn"); });
  }

  /* ---------- interfejs (tylko na stronie z #sib-alerts) ---------- */
  var MSG = null;
  function say(t, c) { MSG = { t: t, c: c }; var m = document.querySelector("#al-msg"); if (m) { m.textContent = t; m.className = "sib-msg " + (c || ""); } }
  function render() {
    var el = document.getElementById("sib-alerts"); if (!el) return;
    var lv = plan(), perm = supported() ? Notification.permission : "unsupported";
    var mode = !A.on ? "" : A.server ? T("push z serwera – działa także po zamknięciu karty", "server push – works even after closing the tab") : T("w przeglądarce – działa, gdy strona jest otwarta w dowolnej karcie", "in the browser – works while the site is open in any tab");
    var em = A.email ? (A.emailSt === "ok" ? T("aktywne: ", "active: ") + esc(A.email) : T("czeka na potwierdzenie: ", "awaiting confirmation: ") + esc(A.email)) : "";
    var hits = Object.keys(A.hit || {}).length;
    el.innerHTML =
      '<div class="al-head"><div><span class="al-badge">Premium</span> <span class="sib-small">' + T("w wersji podglądowej bezpłatnie", "free during the preview") + '</span><h3 class="sib-h3">' + T("Powiadom mnie, gdy cena dojdzie do moich poziomów", "Notify me when the price reaches my levels") + "</h3></div>" +
      '<span class="al-dot ' + (A.on ? "on" : "") + '">' + (A.on ? T("włączone", "on") : T("wyłączone", "off")) + "</span></div>" +
      (lv.length ? '<p class="sib-muted">' + T("Pilnujemy " + lv.length + " " + (lv.length === 1 ? "poziomu" : "poziomów") + " z Twojego planu DCA powyżej. Powiadomienie przychodzi raz na poziom; ponownie, gdy cena najpierw wróci 3% ponad poziom.", "We watch " + lv.length + " level" + (lv.length === 1 ? "" : "s") + " from your DCA plan above. One alert per level; again only after the price first rises 3% above it.") + "</p>"
        : '<p class="sib-warn">' + T("Najpierw dodaj własne poziomy w planie DCA powyżej (przykładowe poziomy nie wysyłają powiadomień).", "First add your own levels in the DCA plan above (example levels do not send alerts).") + "</p>") +
      (A.on ? '<p class="sib-small">' + T("Tryb: ", "Mode: ") + mode + (live ? " · " + T("ostatnie sprawdzenie ", "last check ") + new Date(live.at).toLocaleTimeString(lang() === "en" ? "en-GB" : "pl-PL", { hour: "2-digit", minute: "2-digit" }) : "") + (hits ? " · " + T("osiągnięte poziomy: ", "levels reached: ") + hits : "") + "</p>" : "") +
      (!A.on ? '<label class="sib-cb"><input type="checkbox" data-al-accept' + (A.accepted ? " checked" : "") + "><span>" + T('Akceptuję <a href="' + BASE + 'prawne/regulamin.html" target="_blank" rel="noopener">regulamin</a> i rozumiem, że powiadomienie to przypomnienie o moim planie, a nie rekomendacja ani porada inwestycyjna.', 'I accept the <a href="' + BASE + 'prawne/regulamin.html" target="_blank" rel="noopener">terms</a> and understand that an alert is a reminder of my own plan, not a recommendation or investment advice.') + "</span></label>" : "") +
      '<div class="sib-row-btns">' + (!A.on ? '<button type="button" class="sib-btn" data-al-on' + (busy || perm === "unsupported" ? " disabled" : "") + ">🔔 " + T("Włącz powiadomienia z dźwiękiem", "Turn on alerts with sound") + "</button>"
        : '<button type="button" class="sib-btn sib-ghost" data-al-test>' + T("Wyślij test (za 5 s)", "Send a test (in 5 s)") + '</button><button type="button" class="sib-btn sib-ghost danger" data-al-off' + (busy ? " disabled" : "") + ">" + T("Wyłącz i usuń dane", "Turn off and delete data") + "</button>") + "</div>" +
      (perm === "denied" ? '<p class="sib-warn">' + T("Powiadomienia są zablokowane w przeglądarce. Odblokuj je w ustawieniach strony (kłódka obok adresu).", "Notifications are blocked. Unblock them in site settings (padlock next to the address).") + "</p>" : "") +
      (isIOS() && !standalone() ? '<p class="sib-small">' + T("iPhone/iPad: powiadomienia działają po dodaniu strony do ekranu początkowego (Udostępnij → Do ekranu początkowego) i otwarciu jej z ikony.", "iPhone/iPad: alerts work after adding the site to the Home Screen (Share → Add to Home Screen) and opening it from the icon.") + "</p>" : "") +
      '<div class="al-mail"><h4>' + T("Powiadomienia e-mail", "E-mail alerts") + "</h4>" +
      (API && MAILOK ? (em ? '<p class="sib-small">' + em + ' · <button type="button" class="sib-link" data-al-mailoff>' + T("usuń adres", "remove address") + "</button></p>" : "") +
        '<form class="sib-wl-row" data-al-mail novalidate><label class="sib-sr" for="al-email">E-mail</label><input id="al-email" type="email" name="email" maxlength="190" autocomplete="email" inputmode="email" placeholder="' + T("twoj@email.pl", "you@email.com") + '" value="' + esc(A.email || "") + '"><button type="submit" class="sib-btn"' + (busy ? " disabled" : "") + ">" + T("Zapisz e-mail", "Save e-mail") + "</button></form>" +
        '<p class="sib-small">' + T("Wyślemy link potwierdzający. Adres służy tylko do tych powiadomień; w każdym mailu jest link „wyłącz”. Szczegóły: ", "We send a confirmation link. The address is used only for these alerts; each e-mail has an unsubscribe link. Details: ") + '<a href="' + BASE + 'prawne/prywatnosc.html" target="_blank" rel="noopener">' + T("polityka prywatności", "privacy policy") + "</a>.</p>"
        : '<p class="sib-small">' + T("Powiadomienia e-mail i push po zamknięciu przeglądarki ruszą po podłączeniu darmowego serwera powiadomień. Do tego czasu działają alerty w przeglądarce (strona otwarta w dowolnej karcie).", "E-mail alerts and push after closing the browser start once the free alert server is connected. Until then browser alerts work (site open in any tab).") + "</p>") +
      "</div>" +
      '<p class="sib-msg" id="al-msg" role="status" aria-live="polite"></p>';
    if (MSG) say(MSG.t, MSG.c);
  }
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest("[data-al-on]")) return enable();
    if (t.closest("[data-al-off]")) return disable();
    if (t.closest("[data-al-test]")) return test();
    if (t.closest("[data-al-mailoff]")) return setEmail("");
    if (t.closest("[data-set-lang]")) setTimeout(render, 0);
  });
  document.addEventListener("change", function (e) { if (e.target.hasAttribute && e.target.hasAttribute("data-al-accept")) { A.accepted = e.target.checked; save(); } });
  document.addEventListener("submit", function (e) { var f = e.target.closest && e.target.closest("[data-al-mail]"); if (!f) return; e.preventDefault(); setEmail(f.elements.email.value.trim().toLowerCase()); });

  cfg().then(function () {
    render();
    // Po włączeniu serwera dopisujemy istniejące alarmy przeglądarkowe do pusha (bez ponownego pytania o zgodę).
    if (A.on && API && VAPID && !A.server && supported() && Notification.permission === "granted") subscribePush().then(render).catch(function () {});
  });
  render();
  if (A.on && supported()) sw().catch(function () {});
})();
