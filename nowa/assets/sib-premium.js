/* Should I Buy Bitcoin? – stan testowego Premium na stronie Premium.
   Daty ustala baza (my_premium w supabase/konta.sql), tu są tylko pokazywane.
   Biblioteka logowania ładuje się tylko wtedy, gdy w przeglądarce jest zapisana sesja. */
(function () {
  "use strict";
  var root = document.getElementById("sib-app"), box = document.getElementById("pr-pass"), CFG = window.SIB_CFG || {}, C = CFG.accounts;
  if (!root || !box) return;
  if (!C) { box.hidden = true; return; }
  var st = "load", P = null, KONTO = (CFG.root || "../") + "konto/";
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
      h = T("Twoje testowe Premium skończyło się ", "Your test Premium ended on ") + day(P.ends_at); p = T("Dziękujemy za testy. Nic nie zapłacisz, a konto i dane zostają.", "Thank you for testing. You will not be charged, and your account and data stay.");
    } else if (st === "terms") {
      h = T("Dokończ zakładanie konta", "Finish creating your account"); p = T("Premium na 30 dni włączy się po akceptacji regulaminu.", "Premium for 30 days starts once you accept the terms."); btn = [[KONTO, T("Dokończ", "Finish")]];
    } else if (st === "err") {
      h = T("Nie udało się sprawdzić Twojego Premium", "We could not check your Premium"); p = T("Odśwież stronę za chwilę. Narzędzia poniżej działają dalej.", "Refresh the page in a moment. The tools below still work.");
    } else if (st === "load") {
      h = T("Sprawdzam Twoje Premium…", "Checking your Premium…"); p = "";
    } else {
      h = T("Premium na 30 dni za darmo", "Premium for 30 days, free"); p = T("Włącza się samo po zalogowaniu. Bez karty i bez przejścia na płatny plan. W czasie testów narzędzia możesz wypróbować także bez konta.", "It starts when you log in. No card and no switch to a paid plan. During the tests you can also try the tools without an account.");
      btn = [[KONTO + "#rejestracja", T("Załóż darmowe konto", "Create a free account")], [KONTO + "#logowanie", T("Zaloguj się", "Log in")]];
    }
    box.className = "pr-pass" + (st === "in" && P.active ? " on" : ""); box.textContent = "";
    var b = document.createElement("b"); b.textContent = h; box.appendChild(b);
    if (p) { var x = document.createElement("p"); x.textContent = p; box.appendChild(x); }
    if (btn.length) { var d = document.createElement("div"); d.className = "sib-row-btns"; btn.forEach(function (i, n) { var a = document.createElement("a"); a.className = "sib-btn" + (n ? " sib-ghost" : ""); a.href = i[0]; a.textContent = i[1]; d.appendChild(a); }); box.appendChild(d); }
  }
  function set(s) { st = s; paint(); }
  function lib() { return window.SibAuth ? Promise.resolve() : new Promise(function (ok, no) { var s = document.createElement("script"); s.src = (CFG.assets || "../assets/") + "vendor/supabase-auth.min.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function load() {
    if (!store.getItem("sib:auth")) return set("out");
    set("load");
    lib().then(function () {
      return new window.SibAuth.GoTrueClient({ url: C.url + "/auth/v1", headers: { apikey: C.key }, storageKey: "sib:auth", storage: store, detectSessionInUrl: false, flowType: "implicit" }).getSession();
    }).then(function (r) {
      var s = r.data && r.data.session; if (!s) { set(r.error && r.error.name === "AuthRetryableFetchError" ? "err" : "out"); return; }
      return fetch(C.url + "/rest/v1/rpc/my_premium", { method: "POST", headers: { apikey: C.key, Authorization: "Bearer " + s.access_token, "Content-Type": "application/json" }, body: "{}" }).then(function (x) {
        return x.json().then(function (j) {
          if (x.ok) { P = j; set(j ? "in" : "terms"); } else set(j && j.message === "login_required" ? "out" : "err");
        });
      });
    }).catch(function () { set("err"); });
  }
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ["data-lang"] });
  load();
})();
