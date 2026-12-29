/* Should I Buy Bitcoin? – konto użytkownika. Rozmawia z wtyczką WordPress „sib-konta” (adres w SIB_CFG.accounts).
   Sesja jest w ciasteczku HttpOnly, więc skrypt nie widzi jej klucza. Dane z przeglądarki wysyła tylko po kliknięciu. */
(function () {
  "use strict";
  var root = document.getElementById("sib-app"), box = document.getElementById("konto"), API = (window.SIB_CFG || {}).accounts;
  if (!root || !box || !API) return;
  var TERMS = "2026-12-15"; /* data wersji regulaminu i polityki prywatności, zapisywana przy zgodzie */
  var KEYS = ["sib:wp:v1", "sib:app:dca", "sib:app:exit", "sib:mode", "sib:phase-watch"];
  var $ = function (s) { return box.querySelector(s); }, $$ = function (s) { return Array.prototype.slice.call(box.querySelectorAll(s)); };
  var en = function () { return root.getAttribute("data-lang") === "en"; }, T = function (pl, e) { return en() ? e : pl; };
  var me = null, link = null, view = "load", form = "login", ask = null, busy = false, shown = null;

  var ERR = {
    net: ["Brak połączenia z serwerem kont. Spróbuj ponownie za chwilę.", "Cannot reach the account server. Try again in a moment."],
    email: ["Podaj poprawny adres e-mail.", "Enter a valid email address."],
    terms: ["Zaakceptuj regulamin, żeby założyć konto.", "Accept the terms to create an account."],
    rate: ["Za dużo prób. Odczekaj godzinę i spróbuj ponownie.", "Too many attempts. Wait an hour and try again."],
    mail: ["Nie udało się wysłać wiadomości. Spróbuj ponownie później.", "We could not send the message. Try again later."],
    credentials: ["Nieprawidłowy e-mail lub hasło.", "Wrong email or password."],
    link: ["Link jest nieprawidłowy albo wygasł. Poproś o nowy.", "The link is invalid or has expired. Ask for a new one."],
    link_used: ["Ten link został już użyty. Zaloguj się.", "This link has already been used. Please log in."],
    password_short: ["Hasło musi mieć co najmniej 10 znaków.", "The password must have at least 10 characters."],
    password_long: ["Hasło może mieć najwyżej 200 znaków.", "The password can have at most 200 characters."],
    password_weak: ["To hasło łatwo zgadnąć. Wybierz inne.", "This password is easy to guess. Choose another one."],
    password_wrong: ["Obecne hasło jest nieprawidłowe.", "The current password is wrong."],
    login_required: ["Sesja wygasła. Zaloguj się ponownie.", "Your session has expired. Log in again."],
    conflict: ["Na koncie jest nowsza kopia, zapisana na innym urządzeniu. Sprawdź ją i wybierz ponownie.", "The account has a newer copy, saved on another device. Check it and choose again."],
    no_copy: ["Na koncie nie ma już kopii.", "There is no copy on the account any more."],
    too_big: ["Dane są za duże, żeby zapisać je na koncie.", "The data is too large to save to the account."],
    store: ["Przeglądarka nie pozwala zapisać danych (np. tryb prywatny).", "The browser does not allow saving data (e.g. private mode)."],
    other: ["Coś poszło nie tak. Spróbuj ponownie.", "Something went wrong. Try again."]
  };
  function call(path, body) {
    return fetch(API + path, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) })
      .catch(function () { throw "net"; })
      .then(function (r) { return r.json().catch(function () { throw r.ok ? "other" : "net"; }).then(function (j) { if (!r.ok) throw ERR.hasOwnProperty(j.code) ? j.code : "other"; return j; }); });
  }
  function say(m, ok) { shown = m ? [m, ok] : null; paintMsg(); if (m) { var e = $("#k-msg"); e.focus({ preventScroll: true }); e.scrollIntoView({ block: "center" }); } }
  function paintMsg() { var e = $("#k-msg"); e.hidden = !shown; e.classList.toggle("ok", !!(shown && shown[1])); e.textContent = shown ? shown[0][en() ? 1 : 0] : ""; }
  function fail(c) {
    if (typeof c !== "string") { if (window.console) console.error(c); c = "other"; }
    if (c === "login_required") { me = null; view = "out"; form = "login"; paint(); }
    say(ERR[c]);
  }
  /* jedna czynność naraz */
  function run(fn) { if (busy) return; busy = true; box.setAttribute("aria-busy", "true"); return Promise.resolve().then(fn).catch(fail).then(function () { busy = false; box.removeAttribute("aria-busy"); }); }
  function refresh() { return call("me").then(function (j) { me = j; view = "in"; paint(); }); }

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
    $$("[data-k]").forEach(function (e) { e.hidden = e.getAttribute("data-k") !== view; });
    $$('[data-k="out"] [data-form]').forEach(function (e) { e.hidden = e.getAttribute("data-form") !== form; });
    $(".k-tabs").hidden = form !== "login" && form !== "register";
    $$(".k-tabs a").forEach(function (a) { if (a.getAttribute("href") === (form === "login" ? "#logowanie" : "#rejestracja")) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    paintMsg(); if (view !== "in" || !me) return;
    $("#k-email").textContent = me.email; $("[data-user]").value = me.email; $("#k-since").textContent = T("Konto od ", "Member since ") + when(me.created);
    var dl = $("#k-copy"), add = function (t, d) { var w = el("div"); w.appendChild(el("dt", t)); w.appendChild(el("dd", d)); dl.appendChild(w); };
    dl.textContent = ""; add(T("W tej przeglądarce", "In this browser"), sum(local())); add(T("Na koncie", "On your account"), me.copy ? T("Kopia z ", "Copy from ") + when(me.copy.at) : T("Brak kopii", "No copy yet"));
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

  /* ---------- adres: #logowanie, #rejestracja, #haslo oraz linki z wiadomości ---------- */
  function route() {
    var h = location.hash.slice(1), m = /^(dokoncz|reset)=(.+)$/.exec(h);
    if (m) { /* klucz z linku znika z adresu i historii */
      link = { path: m[1] === "reset" ? "reset" : "complete", token: m[2] }; history.replaceState(null, "", location.pathname + location.search);
      view = "out"; form = "set"; shown = null; paint(); $("#k-sp").focus(); return true;
    }
    if (view === "in") return false;
    form = h === "rejestracja" ? "register" : h === "haslo" ? "forgot" : "login"; return false;
  }
  window.addEventListener("hashchange", function () { shown = null; if (!route()) paint(); });

  /* ---------- formularze ---------- */
  var F = {
    login: function (v, f) { return call("login", { email: v.email, password: v.password, remember: f.elements.remember.checked }).then(refresh).then(function () { say(null); }); },
    register: function (v) { return call("register", { email: v.email, website: v.website, terms: TERMS, lang: en() ? "en" : "pl" }).then(sent); },
    forgot: function (v) { return call("forgot", { email: v.email, lang: en() ? "en" : "pl" }).then(sent); },
    set: function (v) {
      return call(link.path, { token: link.token, password: v.password }).then(refresh).then(function () { var n = link.path === "complete"; link = null; say(n ? ["Konto jest gotowe. Możesz zapisać na nim kopię portfela.", "Your account is ready. You can save a copy of your portfolio to it."] : ["Hasło zmienione. Inne urządzenia zostały wylogowane.", "Password changed. Other devices have been logged out."], true); })
        .catch(function (c) { if (c === "link" || c === "link_used") { form = c === "link_used" ? "login" : link && link.path === "reset" ? "forgot" : "register"; link = null; paint(); } throw c; });
    },
    password: function (v) { return call("password", { password: v.password, "new": v["new"] }).then(refresh).then(function () { say(["Hasło zmienione. Inne urządzenia zostały wylogowane.", "Password changed. Other devices have been logged out."], true); }); },
    "delete": function (v) { return call("delete", { password: v.password }).then(function () { gone(); say(["Konto zostało usunięte.", "Your account has been deleted."], true); }); }
  };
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
    return call("copy-put", { rev: me.copy ? me.copy.rev : 0, data: local() }).then(function (c) { me.copy = c; paint(); say(["Kopia zapisana na koncie.", "Copy saved to your account."], true); })
      .catch(function (c) { if (c === "conflict") return refresh().then(function () { throw c; }); throw c; });
  }
  var A = {
    again: function () { form = link ? "set" : "register"; paint(); },
    logout: function () { return call("logout").then(function () { gone(); say(["Wylogowano. Dane w tej przeglądarce zostały.", "Logged out. The data in this browser is still here."], true); }); },
    others: function () { return call("logout-others").then(refresh).then(function () { say(["Inne urządzenia zostały wylogowane.", "Other devices have been logged out."], true); }); },
    revoke: function (b) { return call("revoke", { id: +b.getAttribute("data-id") }).then(refresh); },
    put: function () {
      if (!Object.keys(local()).length) { say(["W tej przeglądarce nie ma jeszcze nic do zapisania.", "There is nothing to save in this browser yet."]); return; }
      if (!me.copy) return put();
      question(["Zastąpić kopię na koncie danymi z tej przeglądarki?", "Replace the copy on your account with the data from this browser?"], null, put);
    },
    get: function () {
      return call("copy-get").then(function (c) {
        question(["Zastąpić dane w tej przeglądarce kopią z konta? Obecne dane z tej przeglądarki przepadną.", "Replace the data in this browser with the copy from your account? The current data in this browser will be lost."], c.data, function () {
          var old = local();
          try { KEYS.forEach(function (k) { if (typeof c.data[k] === "string") localStorage.setItem(k, c.data[k]); else localStorage.removeItem(k); }); }
          catch (e) { try { KEYS.forEach(function (k) { if (old[k] != null) localStorage.setItem(k, old[k]); else localStorage.removeItem(k); }); } catch (x) { /* nic więcej nie zrobimy */ } throw "store"; }
          paint(); say(["Kopia wczytana. Portfel i ustawienia są już w tej przeglądarce.", "Copy loaded. Your portfolio and settings are now in this browser."], true);
        });
      });
    },
    drop: function () { question(["Usunąć kopię z konta? Dane w tej przeglądarce zostaną.", "Delete the copy from your account? The data in this browser stays."], null, function () { return call("copy-delete").then(function () { me.copy = null; paint(); say(["Kopia usunięta z konta.", "Copy deleted from your account."], true); }); }); },
    yes: function () { var y = ask && ask.yes; ask = null; paint(); return y && y(); },
    no: function () { ask = null; paint(); },
    "export": function () {
      return call("export").then(function (j) {
        var u = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: "application/json" })), a = el("a"); a.href = u; a.download = "should-i-buy-bitcoin-konto.json"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
      });
    }
  };
  box.addEventListener("click", function (e) { var b = e.target.closest("[data-act]"); if (b) run(function () { return A[b.getAttribute("data-act")](b); }); });

  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ["data-lang"] });
  if (!route()) call("me").then(function (j) { me = j; view = "in"; paint(); }).catch(function (c) { view = "out"; route(); paint(); if (c !== "login_required") say(ERR[c] || ERR.other); });
})();
