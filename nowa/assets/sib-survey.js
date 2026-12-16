/* Should I Buy Bitcoin? – ankieta BETA, przycisk „Przekaż swoją opinię”, parametry kampanii i anonimowe statystyki (opt-in).
 *
 * Zapis odpowiedzi: przez wymienny „transport” (dziś Google Apps Script → prywatny arkusz, po migracji WordPress REST API).
 *   CFG.feedback = { endpoint: "https://script.google.com/macros/s/…/exec", backend: "gas" | "wp", version: "beta-1",
 *                    analytics: false, waitlist: false }
 * Zasady:
 *   • Podziękowanie pokazujemy DOPIERO po odpowiedzi serwera {ok:true}. Nie używamy trybu no-cors do ankiety.
 *   • localStorage pamięta tylko stan zaproszenia (bez odpowiedzi). Szkic odpowiedzi żyje w sessionStorage tej karty.
 *   • Bez adresu IP, bez odcisku przeglądarki, bez pełnego adresu URL; z kampanii tylko utm_source/medium/campaign.
 */
(function () {
  "use strict";
  if (window.__sibSurvey) return; window.__sibSurvey = 1;
  var CFG = window.SIB_CFG || {}, FB = CFG.feedback || {};
  var VERSION = FB.version || "beta-1", ENDPOINT = String(FB.endpoint || "").trim(), BACKEND = FB.backend || "gas";
  var LKEY = "sib:survey:v1", SKEY = "sib:survey:sess", UKEY = "sib:utm";
  var root = document.getElementById("sib-app") || document.body;
  var qs = new URLSearchParams(location.search), TEST = qs.get("survey") === "test";

  /* ---------- pomocnicze ---------- */
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  function lang() { var l = root.getAttribute("data-lang") || document.documentElement.lang || "pl"; try { var u = JSON.parse(localStorage.getItem("sib:wp:v1")) || {}; if (u.lang) l = u.lang; } catch (e) {} return l === "en" ? "en" : "pl"; }
  function T(pl, en) { return lang() === "en" ? en : pl; }
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function ssGet(k, d) { try { var v = JSON.parse(sessionStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = new Uint8Array(16); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(b) : b.forEach(function (_, i) { b[i] = Math.random() * 256 | 0; });
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }
  function device() {
    var w = Math.min(screen.width || innerWidth, innerWidth), coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    return w < 700 ? "mobile" : (coarse && w < 1100 ? "tablet" : "desktop");
  }

  /* ---------- parametry kampanii: tylko 3 bezpieczne pola, zapamiętane na czas wizyty ---------- */
  var UTM = (function () {
    var clean = function (v) { v = String(v || "").toLowerCase().trim(); return /^[a-z0-9][a-z0-9_.-]{0,39}$/.test(v) ? v : ""; };
    var fresh = { source: clean(qs.get("utm_source")), medium: clean(qs.get("utm_medium")), campaign: clean(qs.get("utm_campaign")) };
    if (fresh.source || fresh.campaign) { ssSet(UKEY, fresh); return fresh; }
    return ssGet(UKEY, { source: "", medium: "", campaign: "" });
  })();

  /* ---------- transport (wymienny: Google Apps Script teraz, WordPress później) ---------- */
  var Transport = {
    gas: function (payload, timeoutMs) {
      // text/plain = „proste” żądanie bez zapytania wstępnego CORS; Apps Script przekierowuje na googleusercontent.com,
      // które zwraca JSON z Access-Control-Allow-Origin: * – dzięki temu NAPRAWDĘ czytamy potwierdzenie zapisu.
      return fetchJson(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload), redirect: "follow", credentials: "omit", cache: "no-store" }, timeoutMs);
    },
    wp: function (payload, timeoutMs) {
      // przyszła wtyczka WordPress: POST /wp-json/sib/v1/feedback (ten sam JSON, ta sama odpowiedź)
      return fetchJson(ENDPOINT.replace(/\/?$/, "/") + "feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), credentials: "same-origin", cache: "no-store" }, timeoutMs);
    }
  };
  function fetchJson(url, opt, ms) {
    var ctl = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 15000);
    if (ctl) opt.signal = ctl.signal;
    return fetch(url, opt).then(function (r) {
      return r.text().then(function (t) {
        var j; try { j = JSON.parse(t); } catch (e) { throw { code: "bad_response" }; }
        if (!r.ok && !j.error) throw { code: "http_" + r.status };
        return j;
      });
    }).catch(function (e) {
      if (e && e.code) throw e;
      throw { code: e && e.name === "AbortError" ? "timeout" : (navigator.onLine === false ? "offline" : "network") };
    }).finally(function () { clearTimeout(to); });
  }
  function send(action, data, ms) {
    if (!ENDPOINT) return Promise.reject({ code: "not_configured" });
    if (navigator.onLine === false) return Promise.reject({ code: "offline" });
    var payload = Object.assign({ action: action, v: VERSION, pv: CFG.version || "", lang: lang(), device: device(), utm: UTM }, data);
    return (Transport[BACKEND] || Transport.gas)(payload, ms);
  }

  /* ---------- anonimowe statystyki: wyłączone, dopóki właściciel ich nie włączy I użytkownik się nie zgodzi ---------- */
  function statsAllowed() { if (!FB.analytics || !ENDPOINT) return false; var p = lsGet("sib:privacy", {}); return p.stats === true; }
  var sentOnce = {};
  function track(ev, once) {
    if (!statsAllowed()) return;
    if (once) { if (sentOnce[ev]) return; sentOnce[ev] = 1; }
    try {
      var body = JSON.stringify({ action: "event", ev: ev, lang: lang(), device: device(), utm: { source: UTM.source } });
      if (BACKEND === "gas" && navigator.sendBeacon) navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "text/plain;charset=utf-8" }));
      else fetch(BACKEND === "wp" ? ENDPOINT.replace(/\/?$/, "/") + "feedback" : ENDPOINT, { method: "POST", mode: "no-cors", keepalive: true, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: body, credentials: "omit" }).catch(function () {});
    } catch (e) {}
  }
  window.SIB_FEEDBACK = { send: send, track: track, utm: UTM, configured: !!ENDPOINT, statsAvailable: !!(FB.analytics && ENDPOINT), waitlist: !!(FB.waitlist && ENDPOINT) };

  /* ---------- treść ankiety ---------- */
  var QS = [
    { k: "rating", type: "one", q: ["Jak oceniasz portal po pierwszej wizycie?", "How do you rate the site after your first visit?"],
      o: [["vg", "Bardzo dobrze", "Very good"], ["g", "Dobrze", "Good"], ["avg", "Przeciętnie", "Average"], ["p", "Słabo", "Poor"], ["vp", "Bardzo słabo", "Very poor"]] },
    { k: "sections", type: "many", max: 3, ex: ["none", "notyet"], q: ["Które sekcje są dla Ciebie najbardziej wartościowe?", "Which sections are the most valuable to you?"], hint: ["Wybierz maksymalnie 3.", "Pick up to 3."],
      o: [["market", "Aktualna sytuacja Bitcoina", "Bitcoin today"], ["cycles", "Cykle Bitcoina", "Bitcoin cycles"], ["signals", "Dołek czy szczyt?", "Bottom or top?"], ["macro", "Gospodarka i cykl 18-letni", "Economy and the 18-year cycle"], ["experts", "Moi eksperci", "My experts"], ["news", "Aktualności i bezpieczeństwo", "News and security"], ["learn", "Zrozum Bitcoin", "Understand Bitcoin"], ["portfolio", "Mój portfel", "My portfolio"], ["none", "Żadna z powyższych", "None of these"], ["notyet", "Nie zdążyłem jeszcze ocenić", "I haven't had time to judge yet"]] },
    { k: "clarity", type: "one", q: ["Czy informacje są przedstawione w zrozumiały sposób?", "Is the information presented clearly?"],
      o: [["clear", "Tak, wszystko jest jasne", "Yes, everything is clear"], ["most", "Większość informacji rozumiem", "I understand most of it"], ["some_hard", "Część informacji jest zbyt skomplikowana", "Some of it is too complicated"], ["most_hard", "Większość informacji jest dla mnie niezrozumiała", "Most of it is hard to understand"], ["no_opinion", "Nie mam jeszcze zdania", "No opinion yet"]] },
    { k: "freq", type: "one", q: ["Jak często korzystałbyś z takiego portalu?", "How often would you use a site like this?"],
      o: [["daily", "Codziennie", "Daily"], ["few_week", "Kilka razy w tygodniu", "A few times a week"], ["weekly", "Raz w tygodniu", "Once a week"], ["sometimes", "Sporadycznie", "Occasionally"], ["no", "Raczej nie korzystałbym", "Probably not"], ["unknown", "Jeszcze nie wiem", "Don't know yet"]] },
    { k: "features", type: "many", max: 3, ex: ["none"], q: ["Które dodatkowe funkcje byłyby dla Ciebie najbardziej wartościowe?", "Which extra features would be most valuable to you?"], hint: ["Wybierz maksymalnie 3. Część z nich działa już w podstawowej wersji – pytamy o rozbudowę.", "Pick up to 3. Some already exist in a basic form – we ask about extending them."],
      o: [["alerts", "Automatyczne alerty cenowe (na telefon / e-mail)", "Automatic price alerts (phone / e-mail)"], ["phase_notif", "Powiadomienia o zmianach fazy rynku", "Notifications when the market phase changes"], ["brief_email", "Codzienne podsumowanie rynku e-mailem lub powiadomieniem", "Daily market summary by e-mail or notification"], ["dca_plan", "Osobisty plan zakupów z przypomnieniami", "Personal buying plan with reminders"], ["exit_plan", "Osobisty plan stopniowej sprzedaży z monitorowaniem", "Personal step-by-step selling plan with tracking"], ["risk_hist", "Dłuższa historia wskaźników i wyników 0–100", "Longer history of indicators and 0–100 scores"], ["cycle_cmp", "Więcej porównań z poprzednimi cyklami", "More comparisons with past cycles"], ["pf_adv", "Zaawansowane monitorowanie portfela (synchronizacja, raporty)", "Advanced portfolio tracking (sync, reports)"], ["pit38", "Narzędzia do rozliczenia PIT-38", "PIT-38 tax tools (Poland)"], ["calendar", "Kalendarz wydarzeń gospodarczych z przypomnieniami", "Economic calendar with reminders"], ["experts_sum", "Zestawienie opinii ekspertów (z datą i źródłem)", "Summary of expert views (with date and source)"], ["none", "Żadna z powyższych", "None of these"]] },
    { k: "comment", type: "text", optional: true, q: ["Co możemy zrobić lepiej?", "What can we do better?"], hint: ["Opcjonalnie: opinia, sugestia, zgłoszenie błędu, brakująca funkcja albo pomysł.", "Optional: feedback, a suggestion, a bug report, a missing feature or an idea."] }
  ];
  var BILL = [["monthly", "Miesięcznie", "Monthly"], ["yearly", "Rocznie (taniej w przeliczeniu na miesiąc)", "Yearly (cheaper per month)"], ["unsure", "Nie wiem / nie dotyczy", "Not sure / not applicable"]];
  var WTP = [["lt20", "Tak, do 19,99 zł miesięcznie", "Yes, up to 19.99 PLN a month"], ["20_30", "Tak, od 20 do 29,99 zł miesięcznie", "Yes, 20–29.99 PLN a month"], ["30_50", "Tak, od 30 do 49,99 zł miesięcznie", "Yes, 30–49.99 PLN a month"], ["gt50", "Tak, również powyżej 49,99 zł miesięcznie", "Yes, even above 49.99 PLN a month"], ["depends", "Zależy od funkcjonalności", "Depends on the features"], ["free_only", "Interesuje mnie wyłącznie darmowa wersja", "I'm only interested in the free version"], ["unknown", "Jeszcze nie wiem", "Don't know yet"]];

  /* ---------- stan ---------- */
  var L = lsGet(LKEY, {});                       // { done: {wersja: czas}, snoozeUntil, laterVisit }
  var visit = ssGet("sib:visit", null); if (!visit) { visit = uuid(); ssSet("sib:visit", visit); }
  function draft() { var d = ssGet(SKEY, null); if (!d || d.v !== VERSION) d = { v: VERSION, id: uuid(), start: 0, step: 0, a: {} }; return d; }
  function saveDraft(d) { ssSet(SKEY, d); }
  function isDone() { return !!(L.done && L.done[VERSION]); }

  /* ---------- zaproszenie ---------- */
  var inv = null, invShown = false;
  function blockingUi() {
    if (document.querySelector(".sib-modal:not([hidden])")) return true;
    var t = document.getElementById("sib-tour"), f = document.getElementById("sib-first");
    if ((t && !t.hidden) || (f && !f.hidden)) return true;
    var a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true;
    var top = document.querySelector(".sib-top.sib-nav-open"); return !!top;
  }
  function canInvite() {
    if (!ENDPOINT && !TEST) return false;                // bez podłączonego zapisu nie zapraszamy automatycznie
    if (isDone() || invShown || ssGet("sib:survey:invited", false)) return false;
    if (L.snoozeUntil && Date.now() < L.snoozeUntil && !TEST) return false;
    if (L.laterVisit && L.laterVisit === visit && !TEST) return false;
    return true;
  }
  function showInvite() {
    if (!canInvite()) return;
    if (blockingUi()) { setTimeout(showInvite, 5000); return; }
    invShown = true; ssSet("sib:survey:invited", true);
    inv = document.createElement("div");
    inv.className = "sv-invite"; inv.setAttribute("role", "dialog"); inv.setAttribute("aria-labelledby", "sv-inv-h"); inv.setAttribute("aria-describedby", "sv-inv-p");
    inv.innerHTML = '<button type="button" class="sv-inv-x" data-sv="close" aria-label="' + T("Zamknij zaproszenie", "Close invitation") + '">×</button>' +
      '<p class="sv-inv-k"><span class="sv-beta">BETA</span> ' + T("Wersja przedpremierowa", "Pre-release version") + "</p>" +
      '<h2 class="sv-inv-h" id="sv-inv-h">' + T("Pomóż nam stworzyć lepszy portal.", "Help us build a better site.") + "</h2>" +
      '<p class="sv-inv-p" id="sv-inv-p">' + T("Testujesz przedpremierową wersję Should I Buy Bitcoin? Podziel się swoją opinią. To tylko 60 sekund.", "You're testing a pre-release version of Should I Buy Bitcoin? Share your opinion. It only takes 60 seconds.") + "</p>" +
      '<div class="sv-inv-btns"><button type="button" class="sib-btn sib-btn-sm" data-sv="open">' + T("Wypełnij ankietę", "Take the survey") + '</button><button type="button" class="sib-btn sib-ghost sib-btn-sm" data-sv="later">' + T("Może później", "Maybe later") + "</button></div>";
    root.appendChild(inv);
    document.body.classList.add("sv-inv-on");
    requestAnimationFrame(function () { if (inv) inv.classList.add("on"); });
    watchOthers();
    track("survey_invite_shown");
  }
  /* inne okienka (pierwsza wizyta, samouczek) mają pierwszeństwo: zaproszenie chowa się na ten czas */
  function watchOthers() {
    ["sib-first", "sib-tour"].forEach(function (id) {
      var el = document.getElementById(id); if (!el || !window.MutationObserver) return;
      new MutationObserver(function () { if (inv) inv.classList.toggle("sv-away", !el.hidden); }).observe(el, { attributes: true, attributeFilter: ["hidden"] });
      if (inv && !el.hidden) inv.classList.add("sv-away");
    });
  }
  function hideInvite() { if (!inv) return; inv.classList.remove("on"); document.body.classList.remove("sv-inv-on"); var x = inv; inv = null; setTimeout(function () { x.remove(); }, 250); }

  /* czas aktywnego korzystania: liczony tylko przy widocznej karcie i aktywności w ostatnich 45 s */
  var active = 0, lastAct = Date.now(), deepAt = 0, NEED = TEST ? 5 : 30;
  ["pointerdown", "keydown", "scroll", "wheel", "touchstart", "mousemove"].forEach(function (ev) { addEventListener(ev, function () { lastAct = Date.now(); }, { passive: true }); });
  var timer = setInterval(function () {
    if (document.visibilityState !== "visible" || Date.now() - lastAct > 45000) return;
    active++;
    if (active >= NEED) { clearInterval(timer); showInvite(); }
  }, 1000);
  var scrollT = 0;
  addEventListener("scroll", function () {
    var max = document.documentElement.scrollHeight - innerHeight, f = max > 0 ? scrollY / max : 0;
    if (f >= 0.5) track("scroll_50", true);
    if (f >= 0.9) track("scroll_90", true);
    if (f >= 0.8 && active >= 8 && !deepAt) { deepAt = Date.now(); }
    if (deepAt && !invShown) { clearTimeout(scrollT); scrollT = setTimeout(showInvite, 1500); }  // dopiero gdy przewijanie ustanie
  }, { passive: true });

  /* ---------- okno ankiety ---------- */
  var M = null, D = null, lastFocus = null, sending = false;
  function ensureModal() {
    if (M) return M;
    M = document.createElement("div");
    M.className = "sib-modal sv-modal"; M.hidden = true; M.setAttribute("role", "dialog"); M.setAttribute("aria-modal", "true"); M.setAttribute("aria-labelledby", "sv-title");
    M.innerHTML = '<div class="sib-sheet sv-sheet"><div class="sv-head"><img src="' + (CFG.assets || "assets/") + 'logo.png" alt="" width="28" height="28"><span class="sv-brand">Should I Buy <b>Bitcoin?</b></span><span class="sv-beta">BETA</span><button type="button" class="sib-x sv-x" data-sv="x" aria-label="' + T("Zamknij ankietę", "Close survey") + '">×</button></div>' +
      '<div class="sv-prog" role="progressbar" aria-valuemin="1" aria-valuemax="' + QS.length + '"><span></span></div><div class="sv-body" id="sv-body"></div></div>';
    root.appendChild(M);
    M.addEventListener("click", function (e) { if (e.target === M) closeModal(); });
    M.addEventListener("change", onChange);
    M.addEventListener("input", function (e) { if (e.target.id === "sv-comment") { D.a.comment = e.target.value; saveDraft(D); counter(); } });
    M.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.stopPropagation(); closeModal(); }
      if (e.key === "Tab") { var f = M.querySelectorAll("button:not([disabled]), a[href], input:not([disabled]), textarea"); if (!f.length) return; var a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    });
    return M;
  }
  function openModal() {
    hideInvite(); ensureModal(); D = draft();
    if (!D.start) { D.start = Date.now(); saveDraft(D); track("survey_start"); }
    track("survey_open");
    lastFocus = document.activeElement; M.hidden = false; document.documentElement.classList.add("sv-lock");
    draw(); setTimeout(function () { var f = M.querySelector(".sv-body input, .sv-body textarea, .sv-body button"); if (f) f.focus(); }, 30);
  }
  function closeModal() {
    if (!M || M.hidden) return;
    M.hidden = true; document.documentElement.classList.remove("sv-lock");
    if (D && D.doneAt) { ssSet(SKEY, null); D = null; }  // po wysłaniu nic nie trzymamy
    track("survey_close");
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {}
  }
  function prog(i, total) { var p = M.querySelector(".sv-prog"); p.querySelector("span").style.width = (i / total * 100) + "%"; p.setAttribute("aria-valuenow", Math.min(i, total)); p.setAttribute("aria-valuetext", T("Pytanie ", "Question ") + Math.min(i, total) + T(" z ", " of ") + total); }
  function answered(q) { var v = D.a[q.k]; return q.optional || (q.type === "many" ? v && v.length > 0 : !!v); }
  function draw() {
    var i = D.step, q = QS[i], ix = lang() === "en" ? 2 : 1, body = M.querySelector("#sv-body");
    if (D.doneAt) return drawThanks();
    prog(i + 1, QS.length);
    var head = '<p class="sv-step">' + T("Pytanie ", "Question ") + (i + 1) + T(" z ", " of ") + QS.length + (q.optional ? " · " + T("opcjonalne", "optional") : "") + "</p>";
    var html;
    if (q.type === "text") {
      html = '<h2 class="sv-q" id="sv-title"><label for="sv-comment">' + esc(q.q[ix - 1]) + "</label></h2>" + '<p class="sv-hint" id="sv-hint">' + esc(q.hint[ix - 1]) + "</p>" +
        '<textarea id="sv-comment" class="sv-ta" maxlength="2000" rows="5" aria-describedby="sv-hint sv-priv sv-count">' + esc(D.a.comment || "") + "</textarea>" +
        '<p class="sv-count" id="sv-count" aria-live="polite"></p>' +
        '<p class="sv-priv" id="sv-priv"><b>' + T("Uwaga:", "Note:") + "</b> " + T("Nie podawaj w komentarzu danych osobowych, informacji finansowych, danych logowania ani fraz odzyskiwania portfela.", "Don't include personal data, financial details, login data or wallet recovery phrases in your comment.") + "</p>" +
        '<details class="sv-pinfo"><summary>' + T("Jak przetwarzamy odpowiedzi", "How we process answers") + "</summary>" + privText() + "</details>" +
        '<div class="sv-hp" aria-hidden="true"><label>Website <input type="text" id="sv-hp" tabindex="-1" autocomplete="off"></label></div>';
    } else {
      var v = D.a[q.k] || (q.type === "many" ? [] : ""), multi = q.type === "many";
      html = '<fieldset class="sv-fs"><legend class="sv-q" id="sv-title">' + esc(q.q[ix - 1]) + "</legend>" + (q.hint ? '<p class="sv-hint" id="sv-hint-' + q.k + '">' + esc(q.hint[ix - 1]) + "</p>" : "") +
        '<div class="sv-opts' + (q.o.length > 6 ? " sv-opts-2" : "") + '">' + q.o.map(function (o) {
          var on = multi ? v.indexOf(o[0]) >= 0 : v === o[0], dis = multi && !on && v.length >= q.max && q.ex.indexOf(o[0]) < 0 && !v.some(function (x) { return q.ex.indexOf(x) >= 0; });
          return '<label class="sv-opt' + (on ? " on" : "") + (dis ? " dis" : "") + (multi && q.ex.indexOf(o[0]) >= 0 ? " sv-ex" : "") + '"><input type="' + (multi ? "checkbox" : "radio") + '" name="sv-' + q.k + '" value="' + o[0] + '"' + (on ? " checked" : "") + (dis ? ' disabled aria-disabled="true"' : "") + "><span>" + esc(o[ix]) + "</span></label>";
        }).join("") + "</div>" + (multi ? '<p class="sv-limit" aria-live="polite">' + limitText(q, v) + "</p>" : "") + "</fieldset>";
    }
    var last = i === QS.length - 1;
    html += '<p class="sv-err" role="alert" id="sv-err"></p><div class="sv-nav">' + (i > 0 ? '<button type="button" class="sib-btn sib-ghost" data-sv="back">' + T("Wstecz", "Back") + "</button>" : "<span></span>") +
      (last ? '<button type="button" class="sib-btn" data-sv="send"' + (sending ? " disabled" : "") + ">" + (sending ? T("Wysyłanie…", "Sending…") : T("Wyślij opinię", "Send feedback")) + "</button>"
            : '<button type="button" class="sib-btn" data-sv="next"' + (answered(q) ? "" : ' aria-disabled="true"') + ">" + T("Dalej", "Next") + "</button>") + "</div>" +
      (!ENDPOINT ? '<p class="sv-note">' + T("Tryb podglądu: ankieta nie jest jeszcze podłączona do arkusza, więc odpowiedzi nie zostaną nigdzie wysłane.", "Preview mode: the survey is not connected yet, so answers will not be sent anywhere.") + "</p>" : "");
    body.innerHTML = head + html;
    if (q.type === "text") counter();
  }
  function limitText(q, v) { var n = v.filter(function (x) { return q.ex.indexOf(x) < 0; }).length; return v.some(function (x) { return q.ex.indexOf(x) >= 0; }) ? "" : T("Wybrano ", "Selected ") + n + T(" z maks. ", " of max ") + q.max + (n >= q.max ? T(". Aby zmienić, odznacz jedną odpowiedź.", ". To change, untick one answer.") : ""); }
  function counter() { var ta = M.querySelector("#sv-comment"), c = M.querySelector("#sv-count"); if (ta && c) c.textContent = ta.value.length + " / 2000"; }
  function onChange(e) {
    var t = e.target; if (!t.name || t.name.indexOf("sv-") !== 0) return;
    var q = QS[D.step];
    if (q.type === "one") D.a[q.k] = t.value;
    else {
      var v = (D.a[q.k] || []).slice(), k = t.value;
      if (t.checked) {
        if (q.ex.indexOf(k) >= 0) v = [k];                                   // „żadna / nie zdążyłem” wyklucza resztę
        else { v = v.filter(function (x) { return q.ex.indexOf(x) < 0; }); if (v.length < q.max) v.push(k); }
      } else v = v.filter(function (x) { return x !== k; });
      D.a[q.k] = v;
    }
    saveDraft(D);
    var name = t.name, val = t.value; draw();
    var again = M.querySelector('input[name="' + name + '"][value="' + val + '"]'); if (again) again.focus();
  }
  function err(msg) { var e = M.querySelector("#sv-err"); if (e) e.textContent = msg; }
  function privText() {
    return '<p class="sib-small">' + T("Cel: rozwój portalu na podstawie opinii testerów. Administrator: właściciel projektu Should I Buy Bitcoin? (dane kontaktowe w ", "Purpose: improving the site based on testers' feedback. Controller: the owner of Should I Buy Bitcoin? (contact details in the ") +
      '<a href="' + esc(CFG.privacy || "prawne/prywatnosc.html") + '" target="_blank" rel="noopener">' + T("polityce prywatności", "privacy policy") + "</a>). " +
      T("Odpowiedzi trafiają do prywatnego arkusza Google (Google Apps Script i Google Sheets) – widzi je tylko właściciel, inni testerzy nie mają do nich dostępu. Nie pytamy o imię, e-mail ani dane portfela i sami nie zapisujemy adresu IP; Google jako dostawca infrastruktury może jednak przetwarzać dane połączenia, dlatego nie nazywamy ankiety w pełni anonimową. Zapisujemy: odpowiedzi, komentarz, datę, typ urządzenia (telefon/tablet/komputer), język, wersję strony i ewentualne źródło kampanii (utm). Odpowiedzi przechowujemy do zakończenia testów, nie dłużej niż 12 miesięcy. Masz prawo do informacji, sprzeciwu i usunięcia danych, o ile możemy powiązać je z Tobą (np. po treści komentarza).", "Answers go to a private Google Sheet (Google Apps Script and Google Sheets) – only the owner can see them, other testers have no access. We don't ask for your name, e-mail or wallet data and we don't record your IP address ourselves; Google, as the infrastructure provider, may still process connection data, so we don't call the survey fully anonymous. We store: answers, comment, date, device type (phone/tablet/computer), language, site version and the campaign source (utm), if any. We keep answers until the end of testing, no longer than 12 months. You have the right to information, objection and deletion as far as we can link the data to you (e.g. by the comment text).") + "</p>";
  }
  function errText(code) {
    var m = {
      offline: T("Brak połączenia z internetem. Twoje odpowiedzi są zachowane – spróbuj ponownie, gdy wróci sieć.", "No internet connection. Your answers are kept – try again when you're back online."),
      timeout: T("Serwer nie odpowiedział na czas. Odpowiedzi są zachowane – spróbuj ponownie.", "The server didn't respond in time. Your answers are kept – please try again."),
      network: T("Nie udało się połączyć z serwerem ankiety. Odpowiedzi są zachowane – spróbuj ponownie za chwilę.", "Couldn't reach the survey server. Your answers are kept – please try again shortly."),
      rate_limited: T("Serwer ma teraz zbyt wiele zgłoszeń. Spróbuj ponownie za minutę.", "The server is busy. Please try again in a minute."),
      busy: T("Serwer jest zajęty. Spróbuj ponownie za chwilę.", "The server is busy. Please try again shortly."),
      too_fast: T("Ankieta została wysłana zbyt szybko. Sprawdź odpowiedzi i wyślij ponownie.", "The survey was sent too quickly. Check your answers and send again."),
      comment_too_long: T("Komentarz jest za długi (maks. 2000 znaków).", "The comment is too long (max 2000 characters)."),
      not_configured: T("Ankieta nie jest jeszcze podłączona do arkusza – odpowiedzi nie zostały nigdzie wysłane.", "The survey is not connected yet – your answers were not sent anywhere.")
    };
    return m[code] || T("Nie udało się zapisać odpowiedzi (kod: ", "Couldn't save your answers (code: ") + esc(code) + T("). Odpowiedzi są zachowane – spróbuj ponownie.", "). Your answers are kept – please try again.");
  }
  function submit() {
    if (sending) return;
    for (var i = 0; i < QS.length; i++) if (!answered(QS[i])) { D.step = i; saveDraft(D); draw(); return err(T("Odpowiedz na to pytanie, aby przejść dalej.", "Answer this question to continue.")); }
    var hp = M.querySelector("#sv-hp");
    sending = true; draw();
    send("survey", { id: D.id, ms: Date.now() - D.start, hp: hp ? hp.value : "", a: { rating: D.a.rating, sections: D.a.sections, clarity: D.a.clarity, freq: D.a.freq, features: D.a.features, comment: (D.a.comment || "").slice(0, 2000) } })
      .then(function (j) {
        sending = false;
        if (!j || j.ok !== true) throw { code: (j && j.error) || "bad_response" };
        L = lsGet(LKEY, {}); L.done = L.done || {}; L.done[VERSION] = Date.now(); lsSet(LKEY, L);   // dopiero po potwierdzeniu
        D.doneAt = Date.now(); D.a = {}; saveDraft({ v: VERSION, id: D.id, doneAt: D.doneAt, a: {} });
        track("survey_submit_ok"); drawThanks();
      })
      .catch(function (e) { sending = false; draw(); err(errText(e && e.code || "network")); track("survey_submit_err"); });
  }
  function drawThanks() {
    prog(QS.length, QS.length);
    var ix = lang() === "en" ? 2 : 1, body = M.querySelector("#sv-body");
    body.innerHTML = '<div class="sv-thanks"><div class="sv-ok" aria-hidden="true">✓</div><h2 class="sv-q" id="sv-title" tabindex="-1">' + T("Dziękujemy za Twoją opinię!", "Thank you for your feedback!") + "</h2>" +
      "<p>" + T("Pomagasz nam stworzyć lepszy portal dla inwestorów Bitcoina.", "You're helping us build a better site for Bitcoin investors.") + "</p><p class=\"sib-muted\">" + T("Twoja opinia zostanie wykorzystana do rozwoju projektu Should I Buy Bitcoin?", "Your feedback will be used to develop Should I Buy Bitcoin?") + "</p></div>" +
      (D.wtpDone ? '<p class="sv-ok-msg" role="status">' + T("Zapisaliśmy także odpowiedź o cenie. Dziękujemy!", "We also saved your price answer. Thank you!") + "</p>" :
      '<fieldset class="sv-fs sv-wtp"><legend class="sv-q2">' + T("Jeszcze jedno, całkowicie opcjonalne pytanie:", "One more, fully optional question:") + "<br>" + T("Czy rozważyłbyś płatny dostęp do dodatkowych narzędzi, takich jak automatyczne alerty, monitorowanie własnego planu i synchronizacja portfela?", "Would you consider paid access to extra tools such as automatic alerts, tracking your own plan and portfolio sync?") + "</legend>" +
      '<div class="sv-opts">' + WTP.map(function (o) { return '<label class="sv-opt' + (D.wtp === o[0] ? " on" : "") + '"><input type="radio" name="svw" value="' + o[0] + '"' + (D.wtp === o[0] ? " checked" : "") + "><span>" + esc(o[ix]) + "</span></label>"; }).join("") + "</div>" +
      '<p class="sv-q3" id="sv-bill-l">' + T("Jeśli kiedyś zdecydujesz się na Premium, jakie rozliczenie wolisz? (opcjonalnie)", "If you ever choose Premium, which billing would you prefer? (optional)") + "</p>" +
      '<div class="sv-opts sv-bill" role="radiogroup" aria-labelledby="sv-bill-l">' + BILL.map(function (o) { return '<label class="sv-opt' + (D.bill === o[0] ? " on" : "") + '"><input type="radio" name="svb" value="' + o[0] + '"' + (D.bill === o[0] ? " checked" : "") + "><span>" + esc(o[ix]) + "</span></label>"; }).join("") + "</div>" +
      '<p class="sv-err" role="alert" id="sv-err"></p><div class="sv-nav"><button type="button" class="sib-btn sib-ghost" data-sv="skipwtp">' + T("Pomiń", "Skip") + '</button><button type="button" class="sib-btn" data-sv="wtp">' + T("Wyślij odpowiedź", "Send answer") + "</button></div></fieldset>") +
      '<div class="sv-nav sv-nav-end"><button type="button" class="sib-btn' + (D.wtpDone ? "" : " sib-ghost") + '" data-sv="x">' + T("Wróć do portalu", "Back to the site") + "</button></div>";
    var h = body.querySelector("#sv-title"); if (h) h.focus();
    body.querySelectorAll('input[name="svw"]').forEach(function (r) { r.addEventListener("change", function () { D.wtp = r.value; body.querySelectorAll(".sv-wtp .sv-opts:not(.sv-bill) .sv-opt").forEach(function (l) { l.classList.toggle("on", l.contains(r) && r.checked); }); }); });
    body.querySelectorAll('input[name="svb"]').forEach(function (r) { r.addEventListener("change", function () { D.bill = r.value; body.querySelectorAll(".sv-bill .sv-opt").forEach(function (l) { l.classList.toggle("on", l.contains(r) && r.checked); }); }); });
  }
  function sendWtp(btn) {
    if (!D.wtp) return err(T("Wybierz odpowiedź albo kliknij „Pomiń”.", "Pick an answer or click “Skip”."));
    btn.disabled = true; btn.textContent = T("Wysyłanie…", "Sending…");
    send("wtp", { id: D.id, wtp: D.wtp, billing: D.bill || "" }).then(function (j) {
      if (!j || j.ok !== true) throw { code: (j && j.error) || "bad_response" };
      D.wtpDone = true; track("survey_wtp"); drawThanks();
    }).catch(function (e) { btn.disabled = false; btn.textContent = T("Wyślij odpowiedź", "Send answer"); err(errText(e && e.code || "network")); });
  }

  /* ---------- zdarzenia ---------- */
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-sv]"); if (!b) { if (e.target.closest && e.target.closest("[data-feedback]")) { e.preventDefault(); openModal(); } return; }
    var a = b.getAttribute("data-sv");
    if (a === "open") openModal();
    else if (a === "later") { L = lsGet(LKEY, {}); L.laterVisit = visit; lsSet(LKEY, L); hideInvite(); track("survey_later"); }
    else if (a === "close") { L = lsGet(LKEY, {}); L.snoozeUntil = Date.now() + 7 * 864e5; lsSet(LKEY, L); hideInvite(); track("survey_close"); }
    else if (a === "x") closeModal();
    else if (a === "back") { D.step = Math.max(0, D.step - 1); saveDraft(D); draw(); }
    else if (a === "next") { if (b.getAttribute("aria-disabled") === "true") return err(T("Wybierz odpowiedź, aby przejść dalej.", "Pick an answer to continue.")); D.step = Math.min(QS.length - 1, D.step + 1); saveDraft(D); draw(); var f = M.querySelector(".sv-body input, .sv-body textarea"); if (f) f.focus(); }
    else if (a === "send") submit();
    else if (a === "wtp") sendWtp(b);
    else if (a === "skipwtp") { D.wtpDone = false; closeModal(); }
  });
  // otwarcie z adresu: …/#opinia
  if (location.hash === "#opinia") setTimeout(openModal, 600);

  /* ---------- statystyki: wejścia do sekcji (raz na wizytę), tylko przy zgodzie ---------- */
  if (statsAllowed()) {
    track("visit", true);
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) track("section_" + x.target.id, true); }); }, { threshold: 0.35 });
      ["rynek", "cykle", "sygnaly", "makro", "eksperci", "aktualnosci", "akademia", "portfel", "zapis"].forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
    }
    document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest('a[href$="#zapis"], a[href*="aplikacja/"]')) track("waitlist_click"); });
  }
})();
