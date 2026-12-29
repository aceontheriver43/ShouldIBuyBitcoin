/* Should I Buy Bitcoin? – powiadomienia push i e-mail o planie: poziomy zakupu, progi wyjścia i dzień zakupu.
 *
 * Przeglądarka daje adres push, a plan i ten adres trafiają na konto (supabase/powiadomienia.sql). Co 5 minut sprawdza je
 * funkcja supabase/functions/alerts, więc strona może być zamknięta. Wylogowanie kończy powiadomienia na tym urządzeniu.
 * E-mail działa dla całego konta, także po wylogowaniu, aż do wyłączenia.
 * Logowanie obsługuje sib-premium.js (window.SIB_ACC).
 */
(function () {
  "use strict";
  var box = document.getElementById("sib-alerts"), ACC = window.SIB_ACC; if (!box || !ACC) return;
  var BASE = new URL("../", document.currentScript.src).href, DKEY = "sib:app:dca", XKEY = "sib:app:exit";
  var S = null, busy = false, MSG = null, ctx = null, syncT = null, fail = false, MAIL = false;
  function load(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function lang() { return document.getElementById("sib-app").getAttribute("data-lang") === "en" ? "en" : "pl"; }
  function T(pl, en) { return lang() === "en" ? en : pl; }
  function supported() { return "Notification" in window && "serviceWorker" in navigator && "PushManager" in window; }
  function isIOS() { return /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); }
  function standalone() { return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone; }
  /* przykładowe poziomy i progi nie wysyłają powiadomień */
  function plan() {
    var d = load(DKEY), x = load(XKEY), pick = function (l, k) { return (Array.isArray(l) ? l : []).filter(function (i) { return i && i.p > 0; }).map(function (i) { var o = { id: i.id, p: i.p, c: i.c || "PLN" }; o[k] = i[k]; return o; }); };
    return { dca: d.example ? [] : pick(d.levels, "a"), exit: x.ex ? [] : pick(x.levels, "s"), day: d.day || null, budget: d.budget && d.budget.m > 0 ? d.budget : null };
  }

  /* ---------- dźwięk w otwartej karcie (generowany, bez plików i licencji) ---------- */
  function audio() { try { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === "suspended") ctx.resume(); } catch (e) { /* bez dźwięku */ } return ctx; }
  function chime() {
    var c = audio(); if (!c) return;
    [[880, 0], [1175, 0.18], [1568, 0.36]].forEach(function (n) {
      var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + n[1];
      o.type = "sine"; o.frequency.value = n[0];
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.55);
    });
  }
  document.addEventListener("pointerdown", function () { if (S && S.here) audio(); }, { capture: true, passive: true });
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", function (e) { if (e.data && e.data.type === "sib-alert") chime(); });

  /* ---------- urządzenie i serwer ---------- */
  function sw() { return navigator.serviceWorker.register(BASE + "sw.js", { scope: BASE }).then(function () { return navigator.serviceWorker.ready; }); }
  function current() { return supported() ? navigator.serviceWorker.getRegistration(BASE).then(function (r) { return r ? r.pushManager.getSubscription() : null; }) : Promise.resolve(null); }
  function refresh() {
    return current().then(function (s) { return ACC.rpc("alerts_state", { p_endpoint: s ? s.endpoint : "" }); }).then(function (j) { S = j; fail = false; render(); }, function () { fail = true; render(); });
  }
  function key(s) { var p = "=".repeat((4 - s.length % 4) % 4), raw = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(raw, function (c) { return c.charCodeAt(0); }); }
  function same(s, k) { var a = s.options && s.options.applicationServerKey; if (!a) return true; a = new Uint8Array(a); return a.length === k.length && a.every(function (b, i) { return b === k[i]; }); }
  function subscribe() {
    var k = key(S.key), make = function (r) { return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }); };
    return sw().then(function (r) { return r.pushManager.getSubscription().then(function (s) { return !s ? make(r) : same(s, k) ? s : s.unsubscribe().then(function () { return make(r); }); }); });
  }
  function run(fn) {
    if (busy) return; busy = true; render();
    return Promise.resolve().then(fn).catch(function (c) {
      if (typeof c !== "string" && window.console) console.error(c);
      say(c === "login_required" ? ["Sesja wygasła. Zaloguj się ponownie.", "Your session has expired. Log in again."]
        : c === "denied" ? ["Przeglądarka zablokowała powiadomienia. Zezwól na nie w ustawieniach strony (ikona obok adresu).", "Your browser blocked notifications. Allow them in the site settings (icon next to the address)."]
        : c && c.name === "AbortError" ? ["Ta przeglądarka nie połączyła się z usługą powiadomień. Spróbuj w innej.", "This browser could not reach its notification service. Try another one."]
        : c === "mail_limit" ? ["Dzisiejszy limit listów jest wyczerpany. Spróbuj jutro.", "Today’s e-mail limit has been reached. Try again tomorrow."]
        : ["Nie udało się. Spróbuj ponownie za chwilę.", "It did not work. Try again in a moment."], "warn");
    }).then(function () { busy = false; render(); });
  }
  function enable() {
    audio();
    return Notification.requestPermission().then(function (p) {
      if (p !== "granted") throw "denied";
      return subscribe();
    }).then(function (s) {
      var j = s.toJSON(); return ACC.rpc("alerts_on", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_plan: plan(), p_lang: lang() });
    }).then(refresh).then(function () { say(["Włączone. Powiadomienia przyjdą także przy zamkniętej stronie.", "On. Alerts will arrive even with the site closed."], "ok"); });
  }
  function disable() {
    return current().then(function (s) { return s ? ACC.rpc("alerts_off", { p_endpoint: s.endpoint }).then(function () { return s.unsubscribe(); }) : null; }).then(refresh)
      .then(function () { say(S && S.devices ? ["Wyłączone na tym urządzeniu. Na innych urządzeniach działają dalej.", "Off on this device. They still work on your other devices."] : [S && S.mail ? "Wyłączone na tym urządzeniu. E-mail działa dalej." : "Wyłączone. Plan został usunięty z serwera powiadomień.", S && S.mail ? "Off on this device. E-mail alerts still work." : "Off. Your plan has been deleted from the alert server."], "ok"); });
  }
  function test() { audio(); return current().then(function (s) { return ACC.fn("alerts", { endpoint: s ? s.endpoint : "", lang: lang() }); }).then(function () { say(["Wysłano. Powiadomienie powinno pojawić się w ciągu kilku sekund.", "Sent. The alert should appear within a few seconds."], "ok"); }); }
  function mailOn() { return ACC.rpc("alerts_mail", { p_on: true, p_plan: plan(), p_lang: lang() }).then(refresh).then(function () { say(["E-mail włączony. Listy przyjdą na adres Twojego konta.", "E-mail is on. Messages will go to your account address."], "ok"); }); }
  function mailOff() { return ACC.rpc("alerts_mail", { p_on: false, p_plan: {}, p_lang: lang() }).then(refresh).then(function () { say(["E-mail wyłączony.", "E-mail is off."], "ok"); }); }
  function mailTest() { return ACC.fn("alerts", { mail: true, lang: lang() }).then(function () { say(["List wysłany. Jeśli go nie widzisz, sprawdź spam.", "E-mail sent. If you cannot see it, check your spam folder."], "ok"); }); }
  /* czy skrzynka nadawcy jest ustawiona na serwerze */
  function mailReady() { return fetch(window.SIB_CFG.accounts.url + "/functions/v1/alerts").then(function (r) { return r.json(); }).then(function (j) { MAIL = !!j.mail; render(); }).catch(function () {}); }
  /* zmiana planu na urządzeniu z włączonymi powiadomieniami trafia od razu na serwer; konto ma jeden plan, liczy się ostatnia zmiana */
  window.addEventListener("sib:plan", function () {
    render(); if (!S || !(S.here || S.mail)) return;
    clearTimeout(syncT); syncT = setTimeout(function () { ACC.rpc("alerts_plan", { p_plan: plan(), p_lang: lang() }).catch(function () { say(["Nie udało się zapisać zmiany planu w powiadomieniach. Zmień go jeszcze raz za chwilę.", "The plan change did not reach the alerts. Change it again in a moment."], "warn"); }); }, 1200);
  });

  /* ---------- interfejs ---------- */
  function say(m, c) { MSG = m ? { m: m, c: c } : null; var e = box.querySelector("#al-msg"); if (e) { e.textContent = m ? T(m[0], m[1]) : ""; e.className = "sib-msg " + (c || ""); } }
  function render() {
    var p = plan(), here = S && S.here, n = p.dca.length + p.exit.length + (p.day ? 1 : 0), blocked = supported() && Notification.permission === "denied", ios = isIOS() && !standalone();
    var what = [T("poziomy zakupu: ", "buying levels: ") + p.dca.length, T("progi wyjścia: ", "exit thresholds: ") + p.exit.length, T("dzień zakupu: ", "purchase day: ") + (p.day ? T("tak", "yes") : T("nie", "no"))].join(", ");
    var btn = function (k, t, c) { return '<button type="button" class="sib-btn ' + (c || "") + '" data-al="' + k + '">' + t + "</button>"; }, dot = function (on) { return '<span class="al-dot ' + (on ? "on" : "") + '">' + (on ? T("włączone", "on") : T("wyłączone", "off")) + "</span>"; };
    var warn = ios ? T("Na iPhonie i iPadzie najpierw dodaj stronę do ekranu początkowego (Udostępnij → Do ekranu początkowego) i otwórz ją z ikony.", "On iPhone and iPad first add the site to the Home Screen (Share → Add to Home Screen) and open it from the icon.")
      : !supported() ? T("Ta przeglądarka nie obsługuje powiadomień push.", "This browser does not support push notifications.")
      : blocked ? T("Powiadomienia są zablokowane w przeglądarce. Odblokuj je w ustawieniach strony (ikona obok adresu).", "Notifications are blocked in your browser. Unblock them in the site settings (icon next to the address).") : "";
    box.innerHTML = '<h3 class="sib-h3">' + T("Powiadomienia o Twoim planie", "Alerts about your plan") + "</h3>" +
      "<p>" + T("Damy znać, gdy cena dojdzie do poziomu zakupu lub progu wyjścia i gdy wypada Twój dzień zakupu. Strona może być zamknięta. Cenę sprawdzamy co 5 minut.", "We let you know when the price reaches a buying level or an exit threshold, and when your purchase day comes. The site can be closed. We check the price every 5 minutes.") + "</p>" +
      '<p class="sib-muted">' + T("W Twoim planie: ", "In your plan: ") + what + ".</p>" +
      (!n ? '<p class="sib-warn">' + T("Najpierw dodaj własny poziom, próg albo dzień zakupu. Przykładowe wartości nie wysyłają powiadomień.", "First add your own level, threshold or purchase day. Example values do not send alerts.") + "</p>" : "") +
      (fail ? '<p class="sib-warn">' + T("Nie udało się połączyć z serwerem powiadomień. Odśwież stronę za chwilę.", "Could not reach the alert server. Refresh the page in a moment.") + "</p>" : "") +
      '<div class="al-ways"><section><div class="al-head"><h4>' + T("W przeglądarce", "In the browser") + "</h4>" + dot(here) + "</div><p>" + T("Na tym urządzeniu, aż do wylogowania.", "On this device, until you log out.") + "</p>" + (warn ? '<p class="sib-warn">' + warn + "</p>" : "") +
      '<div class="sib-row-btns">' + (here ? btn("test", T("Wyślij test", "Send a test"), "sib-ghost") + btn("off", T("Wyłącz na tym urządzeniu", "Turn off on this device"), "sib-ghost danger") : btn("on", T("Włącz powiadomienia", "Turn on alerts"))) + "</div></section>" +
      '<section><div class="al-head"><h4>E-mail</h4>' + dot(S && S.mail) + "</div><p>" + T("Na adres Twojego konta, najwyżej 10 listów na dobę.", "To your account address, up to 10 messages a day.") + "</p>" + (MAIL ? "" : '<p class="sib-muted">' + T("Wysyłka mailowa jeszcze nie działa. Uruchomimy ją wkrótce.", "E-mail sending does not work yet. We will launch it soon.") + "</p>") +
      '<div class="sib-row-btns">' + (S && S.mail ? btn("mtest", T("Wyślij test", "Send a test"), "sib-ghost") + btn("moff", T("Wyłącz e-mail", "Turn off e-mail"), "sib-ghost danger") : btn("mon", T("Włącz e-mail", "Turn on e-mail"))) + "</div></section></div>" +
      (here || (S && S.mail) ? "" : '<p class="sib-small">' + T("Po włączeniu Twój plan zapisuje się na serwerze powiadomień. Znika, gdy wyłączysz wszystkie powiadomienia. ", "Once on, your plan is stored on the alert server. It is deleted when you turn all alerts off. ") + '<a href="' + BASE + 'prawne/prywatnosc.html" target="_blank" rel="noopener">' + T("Polityka prywatności", "Privacy policy") + "</a></p>") +
      '<p class="sib-msg" id="al-msg" role="status" aria-live="polite"></p>';
    Array.prototype.forEach.call(box.querySelectorAll("[data-al]"), function (b) { var k = b.getAttribute("data-al"); b.disabled = busy || (k === "on" && (!supported() || blocked || !S || !S.key || !n)) || (k === "mon" && (!MAIL || !S || !n)) || (k === "mtest" && !MAIL); });
    if (MSG) say(MSG.m, MSG.c);
  }
  box.addEventListener("click", function (e) { var b = e.target.closest("[data-al]"); if (b) { MSG = null; run({ on: enable, off: disable, test: test, mon: mailOn, moff: mailOff, mtest: mailTest }[b.getAttribute("data-al")]); } });
  new MutationObserver(render).observe(document.getElementById("sib-app"), { attributes: true, attributeFilter: ["data-lang"] });
  document.addEventListener("sib:unlock", function () { if (ACC.on()) { refresh(); mailReady(); } else { fail = true; render(); } });
  render();
})();
