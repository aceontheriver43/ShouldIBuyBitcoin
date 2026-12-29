/* Should I Buy Bitcoin? – konto użytkownika. Logowanie: Supabase Auth, dane: funkcje z supabase/konta.sql
   (adres i klucz publiczny w SIB_CFG.accounts). Dane z przeglądarki wysyła tylko po kliknięciu.
   Cała rozmowa z serwerem jest w obiekcie S, więc zmiana dostawcy nie rusza reszty pliku. */
(function () {
  "use strict";
  var root = document.getElementById("sib-app"), box = document.getElementById("konto"), C = (window.SIB_CFG || {}).accounts;
  if (!root || !box || !C || !window.SibAuth) return;
  var TERMS = "2026-12-29"; /* data wersji regulaminu i polityki prywatności, zapisywana przy zgodzie */
  var KEYS = ["sib:wp:v1", "sib:app:dca", "sib:app:exit", "sib:mode", "sib:phase-watch"];
  var $ = function (s) { return box.querySelector(s); }, $$ = function (s) { return Array.prototype.slice.call(box.querySelectorAll(s)); };
  var en = function () { return root.getAttribute("data-lang") === "en"; }, T = function (pl, e) { return en() ? e : pl; };
  var me = null, link = null, view = "load", form = "login", ask = null, busy = false, shown = null;

  var ERR = {
    net: ["Brak połączenia z serwerem kont. Spróbuj ponownie za chwilę.", "Cannot reach the account server. Try again in a moment."],
    email: ["Podaj poprawny adres e-mail.", "Enter a valid email address."],
    rate: ["Za dużo prób. Odczekaj kilka minut i spróbuj ponownie.", "Too many attempts. Wait a few minutes and try again."],
    mail: ["Nie udało się wysłać wiadomości. Spróbuj ponownie później.", "We could not send the message. Try again later."],
    credentials: ["Nieprawidłowy e-mail lub hasło.", "Wrong email or password."],
    link: ["Link jest nieprawidłowy albo wygasł. Poproś o nowy.", "The link is invalid or has expired. Ask for a new one."],
    password_short: ["Hasło musi mieć co najmniej 10 znaków.", "The password must have at least 10 characters."],
    password_weak: ["To hasło łatwo zgadnąć. Wybierz inne.", "This password is easy to guess. Choose another one."],
    password_wrong: ["Obecne hasło jest nieprawidłowe.", "The current password is wrong."],
    login_required: ["Sesja wygasła. Zaloguj się ponownie.", "Your session has expired. Log in again."],
    conflict: ["Na koncie jest nowsza kopia, zapisana na innym urządzeniu. Sprawdź ją i wybierz ponownie.", "The account has a newer copy, saved on another device. Check it and choose again."],
    password_same: ["Nowe hasło jest takie samo jak obecne.", "The new password is the same as the current one."],
    password_needed: ["Podaj hasło jeszcze raz.", "Enter your password again."],
    no_copy: ["Na koncie nie ma już kopii.", "There is no copy on the account any more."],
    too_big: ["Dane są za duże, żeby zapisać je na koncie.", "The data is too large to save to the account."],
    terms_required: ["Najpierw zaakceptuj regulamin.", "Accept the terms first."],
    google: ["Logowanie przez Google nie powiodło się. Spróbuj ponownie.", "Google sign-in did not work. Try again."],
    google_other: ["Wybrano inne konto Google. Nic nie zostało usunięte.", "A different Google account was chosen. Nothing was deleted."],
    store: ["Przeglądarka nie pozwala zapisać danych (np. tryb prywatny).", "The browser does not allow saving data (e.g. private mode)."],
    other: ["Coś poszło nie tak. Spróbuj ponownie.", "Something went wrong. Try again."]
  };

  /* ---------- serwer ---------- */
  /* „Nie wylogowuj mnie”: sesja w localStorage. Bez tego w sessionStorage, czyli do zamknięcia karty. */
  var store = {
    getItem: function (k) { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch (e) { return null; } },
    setItem: function (k, v) { try { var s = sessionStorage.getItem("sib:auth:tab") ? sessionStorage : localStorage; s.setItem(k, v); } catch (e) { /* tryb prywatny: sesja do odświeżenia strony */ } },
    removeItem: function (k) { try { sessionStorage.removeItem(k); localStorage.removeItem(k); } catch (e) { /* jw. */ } }
  };
  function keep(on) { try { store.removeItem("sib:auth"); if (on) sessionStorage.removeItem("sib:auth:tab"); else sessionStorage.setItem("sib:auth:tab", "1"); } catch (e) { /* jw. */ } }
  var auth = new window.SibAuth.GoTrueClient({ url: C.url + "/auth/v1", headers: { apikey: C.key }, storageKey: "sib:auth", storage: store, detectSessionInUrl: false, flowType: "implicit" });
  var CODES = { invalid_credentials: "credentials", otp_expired: "link", weak_password: "password_weak", same_password: "password_same", current_password_invalid: "password_wrong", current_password_required: "password_wrong", over_email_send_rate_limit: "rate", over_request_rate_limit: "rate", email_address_invalid: "email", validation_failed: "email", session_not_found: "login_required", session_expired: "login_required", refresh_token_not_found: "login_required", user_not_found: "login_required", bad_jwt: "login_required", email_address_not_authorized: "mail" };
  function un(p) { return p.then(function (r) { if (!r.error) return r.data; var e = r.error; throw CODES[e.code] || (e.status === 429 ? "rate" : e.name === "AuthSessionMissingError" ? "login_required" : e.name === "AuthRetryableFetchError" ? "net" : /sending/i.test(e.message) ? "mail" : (window.console && console.error(e), "other")); }); }
  function rest(path, opt, again) {
    return un(auth.getSession()).then(function (d) {
      if (!d.session) throw "login_required";
      return fetch(C.url + "/rest/v1/" + path, Object.assign({ headers: { apikey: C.key, Authorization: "Bearer " + d.session.access_token, "Content-Type": "application/json" } }, opt)).catch(function () { throw "net"; });
    }).then(function (r) {
      /* baza po przerwie potrafi raz odrzucić świeży token, więc 401 sprawdzamy drugi raz */
      if (r.status === 401 && !again) return new Promise(function (ok) { setTimeout(ok, 1200); }).then(function () { return rest(path, opt, true); });
      return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { /* nie JSON */ } if (r.ok) return j; throw r.status === 401 ? "login_required" : j && ERR.hasOwnProperty(j.message) ? j.message : r.status >= 502 ? "net" : "other"; });
    });
  }
  function rpc(n, a) { return rest("rpc/" + n, { method: "POST", body: JSON.stringify(a || {}) }); }
  var S = {
    register: function (email) { return un(auth.signInWithOtp({ email: email, options: { shouldCreateUser: true, data: { terms: TERMS, lang: en() ? "en" : "pl" } } })); },
    forgot: function (email) { return un(auth.resetPasswordForEmail(email)); },
    login: function (email, pass) { return un(auth.signInWithPassword({ email: email, password: pass })); },
    open: function (kind, hash) { return un(auth.verifyOtp({ token_hash: hash, type: kind === "reset" ? "recovery" : "email" })); },
    google: function (token, nonce) { return un(auth.signInWithIdToken({ provider: "google", token: token, nonce: nonce })).catch(function (c) { throw c === "net" || c === "rate" ? c : "google"; }); },
    accept: function () { return rpc("accept_terms", { p_version: TERMS }); },
    erase: function () { return rpc("delete_my_account").then(function () { return S.logout("local").catch(function () {}); }); },
    setPassword: function (pass, old) { return un(auth.updateUser(old ? { password: pass, current_password: old } : { password: pass })); },
    logout: function (scope) { return un(auth.signOut({ scope: scope })); },
    me: function () {
      return un(auth.getSession()).then(function (d) {
        if (!d.session) throw "login_required";
        var u = d.session.user;
        return Promise.all([rpc("my_sessions"), rest("consents?select=doc,version,accepted_at&order=accepted_at"), rest("user_copies?select=rev,updated_at"), rpc("my_login"), rpc("my_premium").catch(function () { return null; })]).then(function (x) {
          if (!x[0].length) return S.logout("local").catch(function () {}).then(function () { throw "login_required"; }); /* sesję zamknięto z innego urządzenia */
          return { email: u.email, created: u.created_at, sessions: x[0], consents: x[1], copy: x[2][0] || null, login: x[3] || {}, premium: x[4] };
        });
      });
    },
    copyGet: function () { return rest("user_copies?select=rev,updated_at,data").then(function (x) { if (!x[0]) throw "no_copy"; return x[0]; }); },
    copyPut: function (rev, data) { return rpc("save_copy", { p_rev: rev, p_data: data }); },
    copyDelete: function () { return rest("user_copies?rev=gt.0", { method: "DELETE" }); },
    revoke: function (id) { return rpc("revoke_session", { p_id: id }); },
    confirm: function (email, pass) { return S.login(email, pass).catch(function (c) { throw c === "credentials" ? "password_wrong" : c; }); },
    /* serwer usuwa konto tylko w ciągu 5 minut od podania hasła */
    remove: function (email, pass) { return S.confirm(email, pass).then(S.erase); }
  };
  function say(m, ok) { shown = m ? [m, ok] : null; paintMsg(); if (m) { var e = $("#k-msg"); e.focus({ preventScroll: true }); e.scrollIntoView({ block: "center" }); } }
  function paintMsg() { var e = $("#k-msg"); e.hidden = !shown; e.classList.toggle("ok", !!(shown && shown[1])); e.textContent = shown ? shown[0][en() ? 1 : 0] : ""; }
  function fail(c) {
    if (typeof c !== "string") { if (window.console) console.error(c); c = "other"; }
    if (c === "login_required") { me = null; view = "out"; form = "login"; paint(); }
    say(ERR[c]);
  }
  /* jedna czynność naraz */
  function run(fn) { if (busy) return; busy = true; box.setAttribute("aria-busy", "true"); return Promise.resolve().then(fn).catch(fail).then(function () { busy = false; box.removeAttribute("aria-busy"); }); }
  function refresh() { return S.me().then(function (j) { me = j; view = j.consents.length ? "in" : "terms"; paint(); if (view === "terms") $("#k-terms").focus(); }); }

  /* ---------- dane z tej przeglądarki ---------- */
  function local() { var o = {}; KEYS.forEach(function (k) { try { var v = localStorage.getItem(k); if (v != null) o[k] = v; } catch (e) { /* tryb prywatny */ } }); return o; }
  function sum(d) {
    var j = function (k) { try { return JSON.parse(d[k]) || {}; } catch (e) { return {}; } }, n = function (a) { return Array.isArray(a) ? a.length : 0; };
    var u = j("sib:wp:v1"), dca = j("sib:app:dca"), ex = j("sib:app:exit"), t = n(u.tx), f = n(u.follow), l = dca.example ? 0 : n(dca.levels), x = ex.ex ? 0 : n(ex.levels);
    return [T("Transakcje w portfelu: ", "Portfolio transactions: ") + t, T("obserwowani eksperci: ", "followed experts: ") + (u.follow ? f : T("domyślni", "default")), T("poziomy planu DCA: ", "DCA plan levels: ") + l, T("poziomy planu wyjścia: ", "exit plan levels: ") + x].join(", ") + ".";
  }
  function when(s) { return new Date(s).toLocaleString(en() ? "en-GB" : "pl-PL", { dateStyle: "medium", timeStyle: "short" }); }
  function device(ua) {
    var b = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : T("Przeglądarka", "Browser");
    var s = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
    return b + (s ? ", " + s : "");
  }
  function el(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }

  /* ---------- rysowanie ---------- */
  function paint() {
    document.dispatchEvent(new CustomEvent("sib:account"));
    $$("[data-k]").forEach(function (e) { e.hidden = e.getAttribute("data-k") !== view; });
    $$('[data-k="out"] [data-form]').forEach(function (e) { e.hidden = e.getAttribute("data-form") !== form; });
    $(".k-tabs").hidden = form !== "login" && form !== "register";
    $$(".k-tabs a").forEach(function (a) { if (a.getAttribute("href") === (form === "login" ? "#logowanie" : "#rejestracja")) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    $("[data-google]").hidden = !C.google || (form !== "login" && form !== "register");
    $$("[data-mail]").forEach(function (e) { e.textContent = me ? me.email : ""; });
    paintMsg(); if (view !== "in" || !me) return;
    $$("[data-pw]").forEach(function (e) { e.hidden = !me.login.password; }); $$("[data-nopw]").forEach(function (e) { e.hidden = !!me.login.password; }); $('[data-act="gdelete"]').disabled = !me.login.google;
    $("#k-email").textContent = me.email; $("[data-user]").value = me.email; $("#k-since").textContent = T("Konto od ", "Member since ") + when(me.created);
    var pr = me.premium; $("#k-prem").hidden = !pr;
    if (pr) $("#k-prem-t").textContent = pr.active ? T("Masz Premium do ", "You have Premium until ") + when(pr.ends_at) + T(". Potem nic nie zapłacisz.", ". You will not be charged afterwards.") : T("Testowe Premium skończyło się ", "Your test Premium ended on ") + when(pr.ends_at) + ".";
    var dl = $("#k-copy"), add = function (t, d) { var w = el("div"); w.appendChild(el("dt", t)); w.appendChild(el("dd", d)); dl.appendChild(w); };
    dl.textContent = ""; add(T("W tej przeglądarce", "In this browser"), sum(local())); add(T("Na koncie", "On your account"), me.copy ? T("Kopia z ", "Copy from ") + when(me.copy.updated_at) : T("Brak kopii", "No copy yet"));
    $('[data-act="get"]').hidden = $('[data-act="drop"]').hidden = !me.copy;
    $("#k-ask").hidden = !ask; if (ask) $("#k-ask-t").textContent = T(ask.t[0], ask.t[1]) + (ask.d ? " " + T("W kopii: ", "In the copy: ") + sum(ask.d) : "");
    var ul = $("#k-dev"); ul.textContent = "";
    me.sessions.forEach(function (s) {
      var li = el("li"), sp = el("span", device(s.ua) + (s.current ? T(" (to urządzenie)", " (this device)") : "")); sp.appendChild(el("span", " · " + when(s.seen), "sib-small")); li.appendChild(sp);
      if (!s.current) { var b = el("button", T("Wyloguj", "Log out"), "sib-link"); b.type = "button"; b.setAttribute("data-act", "revoke"); b.setAttribute("data-id", s.id); b.setAttribute("aria-label", T("Wyloguj: ", "Log out: ") + device(s.ua)); li.appendChild(b); }
      ul.appendChild(li);
    });
    $('[data-act="others"]').hidden = me.sessions.length < 2;
    var c = $("#k-cons"); c.textContent = ""; me.consents.forEach(function (x) { c.appendChild(el("li", T("Regulamin i polityka prywatności w wersji ", "Terms and privacy policy, version ") + x.version + T(", zaakceptowane ", ", accepted ") + when(x.accepted_at))); });
  }
  function question(t, d, yes) { ask = { t: t, d: d, yes: yes }; paint(); $("#k-ask-t").focus(); }

  /* ---------- Google: przejście na stronę Google i powrót z podpisanym potwierdzeniem adresu (#id_token). Bez skryptów Google na stronie. ---------- */
  var GK = "sib:google";
  function rnd() { return Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(24)), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function google(why, hint) {
    var g = { state: rnd(), nonce: rnd(), why: why, email: hint || "", keep: $('[name="remember"]').checked };
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(g.nonce)).then(function (h) {
      try { sessionStorage.setItem(GK, JSON.stringify(g)); } catch (e) { throw "store"; }
      var q = { client_id: C.google, redirect_uri: location.origin + location.pathname.replace(/index\.html$/, ""), response_type: "id_token", scope: "openid email", state: g.state, prompt: "select_account", hl: en() ? "en" : "pl",
        nonce: Array.prototype.map.call(new Uint8Array(h), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("") };
      if (hint) q.login_hint = hint;
      location.assign("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams(q));
      return new Promise(function (ok) { setTimeout(ok, 4000); }); /* strona zaraz się zmieni */
    });
  }
  function back(h) {
    var q = new URLSearchParams(h), g = null, t = q.get("id_token");
    try { g = JSON.parse(sessionStorage.getItem(GK)); sessionStorage.removeItem(GK); } catch (e) { /* tryb prywatny */ }
    history.replaceState(null, "", location.pathname + location.search);
    run(function () {
      var del = g && g.why === "delete", again = function (c) { return refresh().catch(function () { gone(); }).then(function () { if (c) throw c; }); };
      if (!g || g.state !== q.get("state")) return again("google");
      if (!t) return again(q.get("error") === "access_denied" ? null : "google");
      if (del) { var mail = ""; try { mail = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).email; } catch (e) { /* sprawdzi serwer */ } if (String(mail).toLowerCase() !== g.email.toLowerCase()) return again("google_other"); }
      else keep(g.keep);
      return S.google(t, g.nonce).then(refresh, again).then(function () { if (del && me) { view = "bye"; paint(); $("#k-bye").focus(); } });
    });
  }

  /* ---------- adres: #logowanie, #rejestracja, #haslo oraz linki z wiadomości (#dokoncz, #reset, #wejdz) ---------- */
  function route() {
    var h = location.hash.slice(1), m = /^(dokoncz|reset|wejdz)=([\w-]+)$/.exec(h);
    if (m) { /* klucz z linku znika z adresu i historii */
      link = { kind: m[1], token: m[2], opened: false }; history.replaceState(null, "", location.pathname + location.search);
      view = "out"; form = m[1] === "wejdz" ? "enter" : "set"; shown = null; paint(); $('[data-form="' + form + '"] .k-first').focus(); return true;
    }
    if (/^(id_token|error|state)=|&(id_token|state)=/.test(h)) { view = "load"; paint(); back(h); return true; }
    if (view === "in" || view === "terms" || view === "bye") return false;
    form = h === "rejestracja" ? "register" : h === "haslo" ? "forgot" : "login"; return false;
  }
  window.addEventListener("hashchange", function () { shown = null; if (!route()) paint(); });

  /* ---------- formularze ---------- */
  var F = {
    terms: function () { return S.accept().then(refresh).then(function () { say(READY, true); }); },
    login: function (v, f) { keep(f.elements.remember.checked); return S.login(v.email, v.password).then(refresh).then(function () { say(null); }); },
    register: function (v) { return S.register(v.email).then(sent); },
    forgot: function (v) { return S.forgot(v.email).then(sent); },
    /* link otwieramy dopiero po kliknięciu: skanery poczty nie zużyją go wcześniej */
    enter: function () { return open().then(refresh).then(function () { link = null; say(null); }); },
    set: function (v) {
      weak(v.password, "");
      return open().then(function () { return S.setPassword(v.password); }).then(refresh).then(function () { var n = link.kind === "dokoncz"; link = null; say(n ? READY : CHANGED, true); });
    },
    password: function (v) { weak(v["new"], me.email); return S.confirm(me.email, v.password).then(function () { return S.setPassword(v["new"], v.password); }).then(function () { return S.logout("others"); }).then(refresh).then(function () { say(CHANGED, true); }); },
    "delete": function (v) { return S.remove(me.email, v.password).then(function () { gone(); say(DELETED, true); }); }
  };
  var READY = ["Konto jest gotowe. Możesz zapisać na nim kopię portfela.", "Your account is ready. You can save a copy of your portfolio to it."];
  var DELETED = ["Konto zostało usunięte.", "Your account has been deleted."];
  var CHANGED = ["Hasło zmienione. Inne urządzenia zostały wylogowane.", "Password changed. Other devices have been logged out."];
  function weak(p, email) { var l = p.trim().toLowerCase(); if (l.length < 10) throw "password_short"; if (new Set(l).size < 5 || l === email || /^(0?1234567890?|qwertyuiop|password\d*|haslo\d*|bitcoin\d*)$/.test(l)) throw "password_weak"; }
  function open() {
    if (link.opened) return Promise.resolve();
    keep(true);
    return S.open(link.kind, link.token).then(function () { link.opened = true; }, function (c) {
      if (c === "link") { form = link.kind === "reset" ? "forgot" : link.kind === "wejdz" ? "login" : "register"; link = null; paint(); }
      throw c;
    });
  }
  function sent() { form = "sent"; shown = null; paint(); $("#k-sent").focus(); }
  function gone() { me = null; ask = null; view = "out"; form = "login"; paint(); }
  box.addEventListener("submit", function (e) {
    e.preventDefault(); var f = e.target, k = f.getAttribute("data-form"), v = {};
    Array.prototype.forEach.call(f.elements, function (i) { if (i.name) v[i.name] = i.value; });
    run(function () { return F[k](v, f).then(function () { f.reset(); $$("[data-show]").forEach(function (c) { document.getElementById(c.getAttribute("data-show")).type = "password"; }); }); });
  });
  box.addEventListener("change", function (e) { var id = e.target.getAttribute("data-show"); if (id) document.getElementById(id).type = e.target.checked ? "text" : "password"; });

  /* ---------- przyciski ---------- */
  function put() {
    return S.copyPut(me.copy ? me.copy.rev : 0, local()).then(function (c) { me.copy = c; paint(); say(["Kopia zapisana na koncie.", "Copy saved to your account."], true); })
      .catch(function (c) { if (c === "conflict") return refresh().then(function () { throw c; }); throw c; });
  }
  var A = {
    google: function () { return google("login"); },
    gdelete: function () { return google("delete", me.email); },
    /* serwer pozwala usunąć konto do 5 minut po logowaniu, potem trzeba potwierdzić je przez Google jeszcze raz */
    erase: function () { return S.erase().then(function () { gone(); say(DELETED, true); }, function (c) { if (c === "password_needed" && me && me.login.google) return google("delete", me.email); throw c; }); },
    stay: function () { return refresh(); },
    mkpass: function () { return S.forgot(me.email).then(function () { say(["Wysłaliśmy link do ustawienia hasła. Sprawdź pocztę, także spam.", "We sent you a link to set a password. Check your inbox, including spam."], true); }); },
    again: function () { form = "register"; paint(); },
    logout: function () { return S.logout("local").then(function () { gone(); say(["Wylogowano. Dane w tej przeglądarce zostały.", "Logged out. The data in this browser is still here."], true); }); },
    others: function () { return S.logout("others").then(refresh).then(function () { say(["Inne urządzenia zostały wylogowane.", "Other devices have been logged out."], true); }); },
    revoke: function (b) { return S.revoke(b.getAttribute("data-id")).then(refresh); },
    put: function () {
      if (!Object.keys(local()).length) { say(["W tej przeglądarce nie ma jeszcze nic do zapisania.", "There is nothing to save in this browser yet."]); return; }
      if (!me.copy) return put();
      question(["Zastąpić kopię na koncie danymi z tej przeglądarki?", "Replace the copy on your account with the data from this browser?"], null, put);
    },
    get: function () {
      return S.copyGet().then(function (c) {
        question(["Zastąpić dane w tej przeglądarce kopią z konta? Obecne dane z tej przeglądarki przepadną.", "Replace the data in this browser with the copy from your account? The current data in this browser will be lost."], c.data, function () {
          var old = local();
          try { KEYS.forEach(function (k) { if (typeof c.data[k] === "string") localStorage.setItem(k, c.data[k]); else localStorage.removeItem(k); }); }
          catch (e) { try { KEYS.forEach(function (k) { if (old[k] != null) localStorage.setItem(k, old[k]); else localStorage.removeItem(k); }); } catch (x) { /* nic więcej nie zrobimy */ } throw "store"; }
          paint(); say(["Kopia wczytana. Portfel i ustawienia są już w tej przeglądarce.", "Copy loaded. Your portfolio and settings are now in this browser."], true);
        });
      });
    },
    drop: function () { question(["Usunąć kopię z konta? Dane w tej przeglądarce zostaną.", "Delete the copy from your account? The data in this browser stays."], null, function () { return S.copyDelete().then(function () { me.copy = null; paint(); say(["Kopia usunięta z konta.", "Copy deleted from your account."], true); }); }); },
    yes: function () { var y = ask && ask.yes; ask = null; paint(); return y && y(); },
    no: function () { ask = null; paint(); },
    "export": function () {
      return S.me().then(function (m) { return (m.copy ? S.copyGet() : Promise.resolve(null)).then(function (c) { return { exported_at: new Date().toISOString(), account: m, data: c && c.data }; }); }).then(function (j) {
        var u = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: "application/json" })), a = el("a"); a.href = u; a.download = "should-i-buy-bitcoin-konto.json"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
      });
    }
  };
  box.addEventListener("click", function (e) { var b = e.target.closest("[data-act]"); if (b) run(function () { return A[b.getAttribute("data-act")](b); }); });

  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ["data-lang"] });
  if (!route()) refresh().catch(function (c) { view = "out"; route(); paint(); if (c !== "login_required") say(ERR[c] || ERR.other); });
})();
