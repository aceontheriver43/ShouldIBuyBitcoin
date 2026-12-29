/* Should I Buy Bitcoin? – logowanie na stronie Premium: stan testowego Premium i narzędzia tylko dla zalogowanych.
   Daty ustala baza (my_premium w supabase/konta.sql), tu są tylko pokazywane.
   Biblioteka logowania ładuje się tylko wtedy, gdy w przeglądarce jest zapisana sesja.
   Zamek jest po stronie przeglądarki: kod narzędzi jest publiczny, a dane zapisane wcześniej w przeglądarce zostają na miejscu. */
(function () {
  "use strict";
  var root = document.getElementById("sib-app"), box = document.getElementById("pr-pass"), CFG = window.SIB_CFG || {}, C = CFG.accounts;
  if (!root || !box) return;
  var tools = Array.prototype.slice.call(root.querySelectorAll("[data-tools]")), locks = Array.prototype.slice.call(root.querySelectorAll("[data-lock]"));
  if (!C) { box.hidden = true; tools.forEach(function (e) { e.hidden = false; }); locks.forEach(function (e) { e.hidden = true; }); return; }
  var st = "load", P = null, auth = null, KONTO = (CFG.root || "../") + "konto/";
  var T = function (pl, en) { return root.getAttribute("data-lang") === "en" ? en : pl; };
  var store = {
    getItem: function (k) { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch (e) { return null; } },
    setItem: function (k, v) { try { (sessionStorage.getItem("sib:auth:tab") ? sessionStorage : localStorage).setItem(k, v); } catch (e) { /* tryb prywatny */ } },
    removeItem: function (k) { try { sessionStorage.removeItem(k); localStorage.removeItem(k); } catch (e) { /* jw. */ } }
  };
  function day(s) { return new Date(s).toLocaleDateString(T("pl-PL", "en-GB"), { day: "numeric", month: "long", year: "numeric" }); }
  function left(n) { return n === 1 ? T("został 1 dzień", "1 day left") : T("pozostało dni: " + n, n + " days left"); }
  function paint() {
    var h, p, btn = [];
    if (st === "in" && P.active) {
      h = T("Masz Premium do ", "You have Premium until ") + day(P.ends_at);
      p = T("Testy: ", "Test access: ") + left(Math.max(1, Math.ceil((Date.parse(P.ends_at) - Date.now()) / 864e5))) + T(". Potem nic nie zapłacisz.", ". You will not be charged afterwards.");
      btn = [["#plan-dca", T("Zacznij od planu DCA", "Start with the DCA plan")]];
    } else if (st === "in") {
      h = T("Twoje testowe Premium skończyło się ", "Your test Premium ended on ") + day(P.ends_at); p = T("Dziękujemy za testy. Nic nie zapłacisz, a narzędzia na razie nadal działają.", "Thank you for testing. You will not be charged, and the tools still work for now.");
    } else if (st === "terms") {
      h = T("Dokończ zakładanie konta", "Finish creating your account"); p = T("Premium na 30 dni włączy się po akceptacji regulaminu.", "Premium for 30 days starts once you accept the terms."); btn = [[KONTO, T("Dokończ", "Finish")]];
    } else if (st === "err") {
      h = T("Nie udało się sprawdzić Twojego Premium", "We could not check your Premium"); p = T("Odśwież stronę za chwilę. Narzędzia poniżej działają dalej.", "Refresh the page in a moment. The tools below still work.");
    } else if (st === "load") {
      h = T("Sprawdzam Twoje Premium…", "Checking your Premium…"); p = "";
    } else {
      h = T("Premium na 30 dni za darmo", "Premium for 30 days, free"); p = T("Włącza się samo po zalogowaniu. Bez karty i bez przejścia na płatny plan. Narzędzia z tej strony są dla zalogowanych.", "It starts when you log in. No card and no switch to a paid plan. The tools on this page are for logged-in users.");
      btn = [[KONTO + "#rejestracja", T("Załóż darmowe konto", "Create a free account")], [KONTO + "#logowanie", T("Zaloguj się", "Log in")]];
    }
    box.className = "pr-pass" + (st === "in" && P.active ? " on" : ""); box.textContent = "";
    var b = document.createElement("b"); b.textContent = h; box.appendChild(b);
    if (p) { var x = document.createElement("p"); x.textContent = p; box.appendChild(x); }
    if (btn.length) box.appendChild(links(btn));
    lock(); oldPit();
  }
  function links(btn) { var d = document.createElement("div"); d.className = "sib-row-btns"; btn.forEach(function (i, n) { var a = document.createElement("a"); a.className = "sib-btn" + (n ? " sib-ghost" : ""); a.href = i[0]; a.textContent = i[1]; d.appendChild(a); }); return d; }
  /* ---------- narzędzia: otwarte po zalogowaniu; przy braku sieci zapisana sesja wystarcza ---------- */
  var KEYS = ["sib:app:dca", "sib:app:exit", "sib:app:pit", "sib:app:whatif", "sib:app:check"];
  function saved() { var o = {}; KEYS.forEach(function (k) { try { var v = localStorage.getItem(k); if (v) o[k] = JSON.parse(v); } catch (e) { /* uszkodzony wpis */ } }); return o; }
  function download() {
    file(JSON.stringify({ exported_at: new Date().toISOString(), data: saved() }, null, 2), "application/json", "should-i-buy-bitcoin-premium.json");
  }
  function file(txt, type, name) {
    var u = URL.createObjectURL(new Blob([txt], { type: type })), a = document.createElement("a");
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
  }
  function lock() {
    var open = st === "in" || st === "err", was = tools[0] && !tools[0].hidden, data = Object.keys(saved()).length;
    tools.forEach(function (e) { e.hidden = !open; });
    locks.forEach(function (e) {
      e.hidden = open; e.textContent = ""; if (open) return;
      var b = document.createElement("b"), p = document.createElement("p"); e.appendChild(b); e.appendChild(p);
      if (st === "load") { b.textContent = T("Sprawdzam logowanie…", "Checking your login…"); return; }
      b.textContent = T("Zaloguj się, żeby otworzyć narzędzia", "Log in to open the tools");
      p.textContent = T("Konto jest darmowe i od razu dostaje Premium na 30 dni.", "The account is free and gets Premium for 30 days right away.") + (data ? T(" Twoje dane zapisane w tej przeglądarce zostały na miejscu i pojawią się po zalogowaniu.", " Your data saved in this browser is still here and will show up once you log in.") : "");
      var d = links(st === "terms" ? [[KONTO, T("Dokończ zakładanie konta", "Finish creating your account")]] : [[KONTO + "#rejestracja", T("Załóż darmowe konto", "Create a free account")], [KONTO + "#logowanie", T("Zaloguj się", "Log in")]]);
      if (data) { var x = document.createElement("button"); x.type = "button"; x.className = "sib-link"; x.textContent = T("Pobierz swoje dane", "Download your data"); x.addEventListener("click", download); d.appendChild(x); }
      e.appendChild(d);
    });
    if (open && !was) document.dispatchEvent(new CustomEvent("sib:unlock"));
  }
  /* kalkulator PIT-38 zniknął ze strony 29.12.2026: transakcje, które ktoś w nim zapisał, można pobrać, także bez logowania */
  function oldPit() {
    var el = document.getElementById("pr-old"), o = saved()["sib:app:pit"], tx = o && !o.ex && Array.isArray(o.tx) ? o.tx : []; if (!el) return; el.hidden = !tx.length; if (!tx.length) return;
    el.innerHTML = "<b></b><p></p>"; el.firstChild.textContent = T("Masz transakcje zapisane w dawnym kalkulatorze PIT-38: ", "You have transactions saved in the former PIT-38 calculator: ") + tx.length;
    el.lastChild.textContent = T("Kalkulatora już nie ma, ale Twoje dane zostały w tej przeglądarce.", "The calculator is gone, but your data is still in this browser.");
    var d = links([[(CFG.root || "../") + "akademia/podatek/", T("Jak rozliczyć kryptowaluty", "How crypto is taxed in Poland")]]), x = document.createElement("button"); x.type = "button"; x.className = "sib-btn"; x.textContent = T("Pobierz transakcje (CSV)", "Download transactions (CSV)"); d.firstChild.className = "sib-btn sib-ghost"; d.insertBefore(x, d.firstChild); el.appendChild(d);
    x.addEventListener("click", function () {
      var rows = tx.map(function (r) { return [r.d, r.t === "sell" ? T("sprzedaż", "sale") : T("zakup", "purchase"), T(String(r.a).replace(".", ","), String(r.a)), r.c].map(function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""').replace(/^[=+@-]/, "'$&") + '"'; }).join(";"); });
      file("\ufeff" + [T("Data;Rodzaj;Kwota;Waluta", "Date;Type;Amount;Currency")].concat(rows).join("\r\n"), "text/csv", "transakcje-pit-38.csv");
    });
  }
  function call(path, body) {
    return auth.getSession().then(function (r) {
      var s = r.data && r.data.session; if (!s) throw r.error && r.error.name === "AuthRetryableFetchError" ? "net" : "login_required";
      return fetch(C.url + path, { method: "POST", headers: { apikey: C.key, Authorization: "Bearer " + s.access_token, "Content-Type": "application/json" }, body: JSON.stringify(body || {}) }).catch(function () { throw "net"; });
    }).then(function (x) { return x.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { /* nie JSON */ } if (x.ok) return j; throw (j && (j.error || j.message)) || "server"; }); });
  }
  /* dla sib-alerts.js */
  window.SIB_ACC = { on: function () { return st === "in"; }, rpc: function (n, a) { return call("/rest/v1/rpc/" + n, a); }, fn: function (n, a) { return call("/functions/v1/" + n, a); } };
  function set(s) { st = s; paint(); }
  function lib() { return window.SibAuth ? Promise.resolve() : new Promise(function (ok, no) { var s = document.createElement("script"); s.src = (CFG.assets || "../assets/") + "vendor/supabase-auth.min.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function load() {
    if (!store.getItem("sib:auth")) return set("out");
    set("load");
    lib().then(function () {
      auth = new window.SibAuth.GoTrueClient({ url: C.url + "/auth/v1", headers: { apikey: C.key }, storageKey: "sib:auth", storage: store, detectSessionInUrl: false, flowType: "implicit" });
      return window.SIB_ACC.rpc("my_premium");
    }).then(function (j) { P = j; set(j ? "in" : "terms"); }).catch(function (c) { set(c === "login_required" ? "out" : "err"); });
  }
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ["data-lang"] });
  load();
})();
