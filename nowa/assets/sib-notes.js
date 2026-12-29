/* Should I Buy Bitcoin? – notatki do filmów, znaczniki czasu, zapisane filmy i historia.
 * Wszystko zostaje w tej przeglądarce: „sib:notes” i „sib:videos”. Nic nie jest wysyłane.
 * Notatka: { id, t: treść, at: sekunda filmu|null, v: { id, title, author, url, short }|null, pin, r: data przypomnienia|null, c: utworzona, e: zmieniona, d: usunięta|null }
 * Tagi to #słowa w treści. Kosz opróżnia się sam po 30 dniach.
 */
(function (root) {
  "use strict";
  var NK = "sib:notes", VK = "sib:videos", DAY = 864e5, TRASH = 30, MAX = 5000, SEEN = 50, YT = "https://www.youtube-nocookie.com";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function uid() { return "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function iso(t) { return new Date(t == null ? Date.now() : t).toISOString(); }

  /* ---------- czyste funkcje (testy: tests/notes.test.mjs) ---------- */
  function fmtTime(s) { if (s == null) return ""; s = Math.max(0, Math.floor(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, z = function (n) { return (n < 10 ? "0" : "") + n; }; return (h ? h + ":" + z(m) : m) + ":" + z(x); }
  function parseTime(t) {
    t = String(t == null ? "" : t).trim(); if (!t) return null;
    if (!/^\d{1,4}(:\d{1,2}){0,2}$/.test(t)) return NaN;
    var p = t.split(":").map(Number); if (p.slice(1).some(function (x) { return x > 59; })) return NaN;
    return p.reduce(function (a, b) { return a * 60 + b; }, 0);
  }
  function tagsOf(t) { var o = []; String(t || "").replace(/(^|[\s(])#([\p{L}\d_-]{2,30})/gu, function (m, a, x) { x = x.toLowerCase(); if (o.indexOf(x) < 0) o.push(x); return m; }); return o; }
  /* podstawowe formatowanie: „- lista”, „[ ] zadanie”, **pogrubienie**, linki http(s). Najpierw escape, potem znaczniki. */
  function md(t) {
    var box = 0, out = [], ul = false;
    function inline(s) {
      return esc(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[\s(])(https?:\/\/[^\s<]+?)(?=[.,;:!?)]*(\s|$))/g, function (m, a, u) { return a + '<a href="' + u + '" target="_blank" rel="noopener nofollow">' + u + "</a>"; })
        .replace(/(^|[\s(])#([\p{L}\d_-]{2,30})/gu, '$1<span class="v-n-tag">#$2</span>');
    }
    String(t || "").split("\n").forEach(function (l) {
      var c = /^\s*(?:[-*]\s+)?\[( |x|X)\]\s+(.*)$/.exec(l), li = !c && /^\s*[-*]\s+(.*)$/.exec(l);
      if (c || li) { if (!ul) { out.push("<ul>"); ul = true; } }
      else if (ul) { out.push("</ul>"); ul = false; }
      if (c) out.push('<li class="v-n-ck"><label><input type="checkbox" data-n-box="' + (box++) + '"' + (c[1] === " " ? "" : " checked") + "><span>" + inline(c[2]) + "</span></label></li>");
      else if (li) out.push("<li>" + inline(li[1]) + "</li>");
      else if (l.trim()) out.push("<p>" + inline(l) + "</p>");
    });
    if (ul) out.push("</ul>");
    return out.join("");
  }
  function toggleBox(t, n) { var i = -1; return String(t).split("\n").map(function (l) { return /^\s*(?:[-*]\s+)?\[( |x|X)\]\s+/.test(l) && ++i === n ? l.replace(/\[( |x|X)\]/, function (m, c) { return c === " " ? "[x]" : "[ ]"; }) : l; }).join("\n"); }
  function plain(s) { return String(s || "").toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function due(n, now) { return !n.d && !!n.r && Date.parse(n.r) <= (now == null ? Date.now() : now); }
  function filter(items, o) {
    o = o || {}; var q = plain(o.q).split(/\s+/).filter(Boolean);
    var r = items.filter(function (n) {
      if (!!n.d !== (o.show === "trash")) return false;
      if (o.show === "pin" && !n.pin || o.show === "due" && !due(n, o.now)) return false;
      if (o.video && (!n.v || n.v.id !== o.video)) return false;
      if (o.tag && tagsOf(n.t).indexOf(o.tag) < 0) return false;
      var hay = q.length ? plain(n.t + " " + (n.v ? n.v.title + " " + n.v.author : "")) : "";
      return q.every(function (w) { return hay.indexOf(w) >= 0; });
    });
    var by = { "new": function (a, b) { return b.c.localeCompare(a.c); }, old: function (a, b) { return a.c.localeCompare(b.c); }, edit: function (a, b) { return b.e.localeCompare(a.e); },
      time: function (a, b) { return (a.at == null ? 1e9 : a.at) - (b.at == null ? 1e9 : b.at) || a.c.localeCompare(b.c); },
      video: function (a, b) { return (a.v ? a.v.title : "\uffff").localeCompare(b.v ? b.v.title : "\uffff") || (a.at || 0) - (b.at || 0); } }[o.sort || "new"];
    return r.sort(function (a, b) { return (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || by(a, b); });
  }
  function at(n) { return n.at == null || !n.v ? "" : "https://www.youtube.com/watch?v=" + n.v.id + "&t=" + n.at + "s"; }
  function exportText(items, kind, w) {
    var m = kind === "md";
    return (m ? "# " : "") + w.title + "\n\n" + items.map(function (n) {
      var head = n.v ? n.v.title + (n.v.author ? " (" + n.v.author + ")" : "") : w.general, meta = n.c.slice(0, 10) + (n.at != null && n.v ? " · " + (m ? "[" + fmtTime(n.at) + "](" + at(n) + ")" : fmtTime(n.at) + " " + at(n)) : n.v ? " · " + n.v.url : "");
      return (m ? "## " : "") + head + "\n" + (m ? "\n" : "") + meta + "\n\n" + n.t.trim() + "\n";
    }).join(m ? "\n" : "\n----------------------------------------\n\n");
  }
  function cleanVideo(v) {
    if (!v || !/^[\w-]{11}$/.test(String(v.id))) return null;
    return { id: String(v.id), title: String(v.title || "").slice(0, 200), author: String(v.author || "").slice(0, 80), url: "https://www.youtube.com/watch?v=" + v.id, short: !!v.short };
  }
  var D = function (x) { return typeof x === "string" && isFinite(Date.parse(x)) ? iso(Date.parse(x)) : null; };
  function cleanNote(n) {
    if (!n || typeof n.t !== "string" || !n.t.trim()) return null;
    var c = D(n.c) || iso();
    return { id: /^[\w-]{1,40}$/.test(n.id) ? n.id : uid(), t: n.t.slice(0, MAX), at: typeof n.at === "number" && n.at >= 0 && isFinite(n.at) ? Math.floor(n.at) : null, v: cleanVideo(n.v), pin: !!n.pin, r: D(n.r), c: c, e: D(n.e) || c, d: D(n.d) };
  }
  /* łączy listy po id, wygrywa nowsza zmiana (import z pliku) */
  function merge(a, b) { var o = {}; a.concat(b).map(cleanNote).filter(Boolean).forEach(function (n) { if (!o[n.id] || n.e > o[n.id].e) o[n.id] = n; }); return Object.keys(o).map(function (k) { return o[k]; }); }
  function purge(items, now) { return items.filter(function (n) { return !n.d || now - Date.parse(n.d) < TRASH * DAY; }); }

  var api = { fmtTime: fmtTime, parseTime: parseTime, tagsOf: tagsOf, md: md, toggleBox: toggleBox, filter: filter, exportText: exportText, merge: merge, purge: purge, due: due, cleanVideo: cleanVideo };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  /* ---------- zapis w przeglądarce ---------- */
  function read(k, def) { try { return Object.assign(def, JSON.parse(localStorage.getItem(k)) || {}); } catch (e) { return def; } }
  function put(k, o) { try { localStorage.setItem(k, JSON.stringify(o)); return true; } catch (e) { return false; } }
  function notes() { var x = read(NK, { v: 1, items: [] }).items; return Array.isArray(x) ? purge(x, Date.now()) : []; }
  function saveNotes(items) { var ok = put(NK, { v: 1, items: items }); return ok; }
  function vids() { var x = read(VK, { v: 1, saved: [], seen: [] }); if (!Array.isArray(x.saved)) x.saved = []; if (!Array.isArray(x.seen)) x.seen = []; return x; }
  function get(id) { return notes().filter(function (n) { return n.id === id; })[0]; }
  function upsert(n) { return saveNotes(notes().filter(function (x) { return x.id !== n.id; }).concat([n])); }
  function change(id, o, silent) { var n = get(id); if (!n) return false; Object.assign(n, o); if (!silent) n.e = iso(); return upsert(n); }
  function isSaved(id) { return vids().saved.some(function (v) { return v.id === id; }); }
  function toggleSaved(v) { v = cleanVideo(v); if (!v) return false; var x = vids(), had = x.saved.some(function (q) { return q.id === v.id; }); x.saved = x.saved.filter(function (q) { return q.id !== v.id; }); if (!had) { v.at = iso(); x.saved.unshift(v); } put(VK, x); changed(); return !had; }
  function seen(v) { v = cleanVideo(v); if (!v) return; var x = vids(); v.at = iso(); x.seen = [v].concat(x.seen.filter(function (q) { return q.id !== v.id; })).slice(0, SEEN); put(VK, x); changed(); }
  function changed() { try { document.dispatchEvent(new CustomEvent("sib:notes")); } catch (e) {} }

  function en() { try { var u = JSON.parse(localStorage.getItem("sib:wp:v1")) || {}; if (u.lang) return u.lang === "en"; } catch (e) {} return (document.documentElement.lang || "pl").slice(0, 2) === "en"; }
  function T(pl, e) { return en() ? e : pl; }
  function date(x, time) { var o = { day: "numeric", month: "short", year: "numeric" }; if (time) { o.hour = "2-digit"; o.minute = "2-digit"; } return new Date(x).toLocaleString(en() ? "en-GB" : "pl-PL", o); }
  function count(n) { return en() ? n + (n === 1 ? " note" : " notes") : n + (n === 1 ? " notatka" : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? " notatki" : " notatek"); }
  function vdata(v, sec) { return ' data-yt="' + esc(v.id) + '" data-yt-title="' + esc(v.title) + '" data-yt-author="' + esc(v.author) + '" data-yt-url="' + esc(v.url) + '"' + (v.short ? ' data-yt-short="1"' : "") + (sec != null ? ' data-yt-at="' + sec + '"' : ""); }

  /* ---------- czas filmu: komunikaty odtwarzacza YouTube (enablejsapi), bez wczytywania dodatkowego skryptu Google ---------- */
  function player(frame, start) {
    var now = null, live = false, timer, n = 0;
    function send(o) { try { frame.contentWindow.postMessage(JSON.stringify(o), YT); } catch (e) {} }
    function hello() { send({ event: "listening", id: "sib", channel: "widget" }); if (!live && ++n < 40) timer = setTimeout(hello, 500); }
    function msg(e) {
      if (e.origin !== YT || e.source !== frame.contentWindow) return; var d; try { d = typeof e.data === "string" ? JSON.parse(e.data) : e.data; } catch (x) { return; }
      if (!d) return; live = true; if (d.info && typeof d.info.currentTime === "number") now = d.info.currentTime;
    }
    window.addEventListener("message", msg); frame.addEventListener("load", function () { n = 0; clearTimeout(timer); hello(); });
    return { time: function () { return now == null ? null : Math.floor(now); },
      seek: function (s) { if (live) { send({ event: "command", func: "seekTo", args: [s, true] }); send({ event: "command", func: "playVideo", args: [] }); now = s; } else frame.src = frame.src.replace(/&start=\d+/, "") + "&start=" + s; },
      stop: function () { clearTimeout(timer); window.removeEventListener("message", msg); } };
  }

  /* ---------- edytor i lista (ten sam w oknie filmu i na stronie „Moje notatki”) ---------- */
  var REM = [[7, "7 dni", "7 days"], [30, "30 dni", "30 days"], [90, "90 dni", "90 days"], [180, "180 dni", "180 days"], [365, "rok", "1 year"]];
  function panel(el, o) {
    var cur = null, fresh = false, timer = null, video = o.video ? cleanVideo(o.video) : null, touched = false, undo = null;
    var k = "vn" + Math.random().toString(36).slice(2, 6);
    el.innerHTML = '<form class="v-n-form" novalidate><label class="v-n-l" for="' + k + '-t">' + (video ? T("Twoja notatka", "Your note") : T("Nowa notatka", "New note")) + '</label><textarea id="' + k + '-t" maxlength="' + MAX + '" rows="4" placeholder="' + (video ? T("Napisz, co warto zapamiętać…", "Write what is worth remembering…") : T("Napisz notatkę. #tag ułatwi szukanie.", "Write a note. A #tag makes it easier to find.")) + '"></textarea>' +
      '<div class="v-n-row"><label class="v-n-at"' + (video ? "" : " hidden") + "><span>" + T("Czas filmu", "Video time") + '</span><input type="text" inputmode="numeric" autocomplete="off" placeholder="0:00" size="7"></label><button type="button" class="sib-btn sib-ghost v-n-now"' + (video ? "" : " hidden") + ">" + T("Wstaw obecny czas", "Use current time") + '</button><button type="submit" class="sib-btn">' + T("Gotowe", "Done") + '</button></div><p class="v-n-st" role="status"></p></form><div class="v-n-list"></div>';
    var ta = el.querySelector("textarea"), ti = el.querySelector(".v-n-at input"), st = el.querySelector(".v-n-st"), list = el.querySelector(".v-n-list"), nowB = el.querySelector(".v-n-now"), atL = el.querySelector(".v-n-at");
    function say(t, warn) { st.textContent = t; st.classList.toggle("warn", !!warn); undo = null; }
    function auto() { var t = o.time && o.time(); if (t != null && !touched) ti.value = fmtTime(t); return t; }
    function store() {
      clearTimeout(timer); timer = null; var txt = ta.value, sec = parseTime(ti.value), bad = sec !== sec;
      ti.setAttribute("aria-invalid", bad ? "true" : "false");
      if (!txt.trim()) { if (cur && fresh) { saveNotes(notes().filter(function (n) { return n.id !== cur; })); cur = null; draw(); changed(); } say(""); return true; }
      var ok;
      if (!cur) { cur = uid(); fresh = true; ok = upsert({ id: cur, t: txt, at: video && !bad ? sec : null, v: video, pin: false, r: null, c: iso(), e: iso(), d: null }); }
      else { var ch = { t: txt }, n = get(cur); if (!n) { cur = null; return store(); } if (n.v && !bad) ch.at = sec; ok = change(cur, ch); }
      if (!ok) { say(T("Nie udało się zapisać. Przeglądarka blokuje zapis albo brakuje miejsca. Skopiuj tekst, żeby go nie stracić.", "Could not save. The browser blocks storage or is out of space. Copy the text so you do not lose it."), true); return false; }
      say(bad ? T("Zapisano bez zmiany czasu. Wpisz czas jako 12:34 albo 1:02:03.", "Saved without changing the time. Enter it as 12:34 or 1:02:03.") : T("Zapisano w tej przeglądarce", "Saved in this browser"), bad); draw(); changed(); return true;
    }
    function reset() { cur = null; fresh = false; touched = false; ta.value = ""; ti.value = ""; ti.removeAttribute("aria-invalid"); if (!video) { atL.hidden = true; } }
    function finish() { if (timer || ta.value.trim()) { if (!store()) return; } var had = !!cur; reset(); if (had) say(T("Notatka zapisana w tej przeglądarce", "Note saved in this browser")); draw(); }
    ta.addEventListener("input", function () { if (!cur && !timer) auto(); say(ta.value.trim() ? T("Zapisuję…", "Saving…") : ""); clearTimeout(timer); timer = setTimeout(store, 350); });
    ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finish(); } });
    ti.addEventListener("input", function () { touched = true; if (ta.value.trim()) { clearTimeout(timer); timer = setTimeout(store, 700); } });
    nowB.addEventListener("click", function () { touched = false; var t = auto(); if (t == null) say(T("Nie znamy jeszcze czasu filmu. Uruchom film albo wpisz czas ręcznie.", "The video time is not known yet. Play the video or type the time."), true); else if (ta.value.trim()) store(); ta.focus(); });
    el.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); finish(); ta.focus(); });

    function card(n) {
      var btn = function (a, t, x) { return '<button type="button" class="sib-link" data-n="' + a + '"' + (x || "") + ">" + t + "</button>"; };
      var head = n.at != null && n.v ? '<button type="button" class="v-n-time" ' + (video ? 'data-n="seek"' : vdata(n.v, n.at)) + ' aria-label="' + T("Odtwórz od ", "Play from ") + fmtTime(n.at) + '">▶ ' + fmtTime(n.at) + "</button>" : "";
      var src = !video && n.v ? '<button type="button" class="v-n-v"' + vdata(n.v, n.at) + ">" + esc(n.v.title) + "</button>" + (n.v.author ? '<span class="v-n-a">' + esc(n.v.author) + "</span>" : "") : "";
      return '<article class="v-n-i' + (n.id === cur ? " on" : "") + (n.pin ? " pin" : "") + '" data-id="' + esc(n.id) + '">' + (src ? '<div class="v-n-src">' + src + "</div>" : "") + (head || n.pin ? '<div class="v-n-h">' + head + (n.pin ? '<span class="v-n-pin">' + T("przypięta", "pinned") + "</span>" : "") + "</div>" : "") + '<div class="v-n-t">' + md(n.t) + "</div>" +
        (n.r ? '<p class="v-n-r' + (due(n) ? " due" : "") + '">' + (due(n) ? T("Do sprawdzenia od ", "Due for review since ") : T("Przypomnienie: ", "Reminder: ")) + date(n.r) + "</p>" : "") +
        '<div class="v-n-f"><small>' + date(n.c, true) + "</small>" + (n.d ? btn("restore", T("Przywróć", "Restore")) + btn("kill", T("Usuń na zawsze", "Delete forever"), ' data-danger') :
          btn("edit", T("Edytuj", "Edit")) + btn("pin", n.pin ? T("Odepnij", "Unpin") : T("Przypnij", "Pin"), ' aria-pressed="' + !!n.pin + '"') + btn("rem", n.r ? T("Zmień przypomnienie", "Change reminder") : T("Przypomnij", "Remind me"), ' aria-expanded="false"') + (due(n) ? btn("done", T("Sprawdzone", "Reviewed")) : "") + btn("del", T("Usuń", "Delete"))) + "</div></article>";
    }
    function items() { return filter(notes(), o.query ? o.query() : { video: video.id, sort: "time" }); }
    function draw() {
      if (list.contains(document.activeElement) && /SELECT|INPUT/.test(document.activeElement.tagName) && document.activeElement.type !== "checkbox") return;
      var a = items(); list.innerHTML = a.length ? a.map(card).join("") : '<p class="v-n-e">' + (o.empty ? o.empty() : T("Nie masz jeszcze notatek do tego filmu. Czas filmu wstawi się sam, gdy zaczniesz pisać.", "No notes for this video yet. The video time is added when you start typing.")) + "</p>";
    }
    function focusCard(id, a) { var c = list.querySelector('[data-id="' + id + '"]'), b = c && (c.querySelector('[data-n="' + a + '"]') || c.querySelector("button")); if (b) b.focus(); }
    list.addEventListener("change", function (e) {
      var c = e.target.closest("[data-id]"); if (!c) return; var id = c.dataset.id, n = get(id); if (!n) return;
      if (e.target.dataset.nBox != null) { var i = +e.target.dataset.nBox, t = toggleBox(n.t, i); change(id, { t: t }); if (id === cur) ta.value = t; draw(); changed(); var b = list.querySelector('[data-id="' + id + '"] [data-n-box="' + i + '"]'); if (b) b.focus(); }
      if (e.target.matches(".v-n-rs")) { var v = e.target.value; if (v === "own") { c.querySelector(".v-n-rd").hidden = false; c.querySelector(".v-n-rd").focus(); return; } setRem(id, v === "0" ? null : iso(Date.now() + v * DAY)); }
      if (e.target.matches(".v-n-rd")) { var d = Date.parse(e.target.value + "T08:00:00"); if (d > Date.now()) setRem(id, iso(d)); }
    });
    function setRem(id, r) { if (document.activeElement) document.activeElement.blur(); change(id, { r: r }, true); draw(); changed(); focusCard(id, "rem"); say(r ? T("Przypomnimy na stronie od ", "We will remind you on the site from ") + date(r) + "." : T("Przypomnienie usunięte.", "Reminder removed.")); }
    el.addEventListener("click", function (e) {
      var u = e.target.closest("[data-n-undo]"); if (u && undo) { var uid0 = undo; change(uid0, { d: null }, true); say(T("Przywrócono.", "Restored.")); draw(); changed(); focusCard(uid0, "edit"); return; }
      var b = e.target.closest("[data-n]"), c = b && b.closest("[data-id]"); if (!c) return; var id = c.dataset.id, n = get(id), a = b.dataset.n; if (!n) return draw();
      if (a === "seek" && o.seek) o.seek(n.at);
      if (a === "edit") { if (timer) store(); reset(); cur = id; ta.value = n.t; touched = true; atL.hidden = !n.v; ti.value = fmtTime(n.at); draw(); say(T("Edytujesz zapisaną notatkę. Zmiany zapisują się same.", "Editing a saved note. Changes save automatically.")); ta.focus(); ta.scrollIntoView({ block: "center" }); }
      if (a === "pin") { change(id, { pin: !n.pin }, true); draw(); changed(); focusCard(id, "pin"); }
      if (a === "done") { change(id, { r: null }, true); draw(); changed(); say(T("Oznaczono jako sprawdzone.", "Marked as reviewed.")); }
      if (a === "rem") { var old = c.querySelector(".v-n-rw"); if (old) { old.remove(); b.setAttribute("aria-expanded", "false"); return; } b.setAttribute("aria-expanded", "true"); var min = new Date(Date.now() + DAY); c.insertAdjacentHTML("beforeend", '<div class="v-n-rw"><label>' + T("Wróć do tej notatki za", "Come back to this note in") + ' <select class="v-n-rs"><option value="" selected disabled>' + T("wybierz", "choose") + "</option>" + REM.map(function (r) { return '<option value="' + r[0] + '">' + T(r[1], r[2]) + "</option>"; }).join("") + '<option value="own">' + T("własna data", "own date") + "</option>" + (n.r ? '<option value="0">' + T("usuń przypomnienie", "remove reminder") + "</option>" : "") + '</select></label><input type="date" class="v-n-rd" hidden aria-label="' + T("Data przypomnienia", "Reminder date") + '" min="' + min.toLocaleDateString("en-CA") + '"></div>'); c.querySelector(".v-n-rs").focus(); }
      if (a === "del") { if (id === cur) { clearTimeout(timer); timer = null; reset(); } change(id, { d: iso() }, true); draw(); changed(); say(""); undo = id; st.innerHTML = T("Notatka jest w koszu przez 30 dni.", "The note stays in the trash for 30 days.") + ' <button type="button" class="sib-link" data-n-undo>' + T("Cofnij", "Undo") + "</button>"; st.querySelector("button").focus(); }
      if (a === "restore") { change(id, { d: null }, true); draw(); changed(); say(T("Przywrócono.", "Restored.")); }
      if (a === "kill" && confirm(T("Usunąć tę notatkę na zawsze? Tego nie da się cofnąć.", "Delete this note forever? This cannot be undone."))) { saveNotes(notes().filter(function (x) { return x.id !== id; })); draw(); changed(); }
    });
    draw();
    return { draw: draw, flush: function () { if (timer) store(); }, tick: function () { if (!ta.value && !touched && document.activeElement !== ti) auto(); }, clear: function () { reset(); say(""); } };
  }

  /* ---------- strona „Moje notatki” ---------- */
  function library(el) {
    var F = { show: "all", q: "", tag: "", sort: "new" }, tab = location.hash === "#filmy" ? "saved" : location.hash === "#historia" ? "seen" : "notes", P0;
    function tabs() { return '<div class="v-n-tabs" role="tablist">' + [["notes", T("Notatki", "Notes")], ["saved", T("Zapisane filmy", "Saved videos")], ["seen", T("Ostatnio oglądane", "Recently watched")]].map(function (x) { return '<button type="button" role="tab" data-tab="' + x[0] + '" aria-selected="' + (tab === x[0]) + '" tabindex="' + (tab === x[0] ? 0 : -1) + '">' + x[1] + "</button>"; }).join("") + "</div>"; }
    function chips() {
      var a = notes(), n = function (s) { return filter(a, { show: s }).length; }, tg = {}; a.forEach(function (x) { if (!x.d) tagsOf(x.t).forEach(function (t) { tg[t] = (tg[t] || 0) + 1; }); }); if (F.tag && !tg[F.tag]) F.tag = "";
      var c = [["all", T("Wszystkie", "All")], ["pin", T("Przypięte", "Pinned")], ["due", T("Do sprawdzenia", "Due for review")], ["trash", T("Kosz", "Trash")]].map(function (x) { return '<button type="button" class="sib-chip' + (F.show === x[0] ? " on" : "") + '" data-show="' + x[0] + '" aria-pressed="' + (F.show === x[0]) + '">' + x[1] + " (" + n(x[0]) + ")</button>"; }).join("");
      var t = Object.keys(tg).sort(function (x, y) { return tg[y] - tg[x] || x.localeCompare(y); }).slice(0, 20).map(function (x) { return '<button type="button" class="sib-chip' + (F.tag === x ? " on" : "") + '" data-tag="' + esc(x) + '" aria-pressed="' + (F.tag === x) + '">#' + esc(x) + "</button>"; }).join("");
      return c + t;
    }
    function row(v) { var th = true; try { th = (JSON.parse(localStorage.getItem("sib:privacy")) || {}).thumbs !== false; } catch (e) {} var n = filter(notes(), { video: v.id }).length;
      return '<article class="sib-vid" data-vid="' + esc(v.id) + '">' + (th ? '<button type="button" class="sib-vthumb"' + vdata(v) + ' aria-label="' + T("Odtwórz: ", "Play: ") + esc(v.title) + '"><img loading="lazy" alt="" referrerpolicy="no-referrer" src="https://i.ytimg.com/vi/' + esc(v.id) + '/mqdefault.jpg"><span class="sib-vplay" aria-hidden="true">▶</span></button>' : '<button type="button" class="sib-play"' + vdata(v) + ' aria-label="' + T("Odtwórz: ", "Play: ") + esc(v.title) + '">▶</button>') +
        '<div><div class="sib-small"><b>' + esc(v.author) + "</b> · " + (tab === "saved" ? T("zapisany ", "saved ") : T("oglądany ", "watched ")) + date(v.at) + (n ? " · " + count(n) : "") + '</div><button type="button" class="sib-vt sib-vt-btn"' + vdata(v) + ">" + esc(v.title) + '</button><div class="v-n-f"><button type="button" class="sib-link" data-save="' + esc(v.id) + '">' + (isSaved(v.id) ? T("Usuń z zapisanych", "Remove from saved") : T("Zapisz film", "Save video")) + "</button></div></div></article>"; }
    function videos() { var x = vids()[tab]; return (x.length ? '<div class="sib-vids">' + x.map(row).join("") + "</div>" + (tab === "seen" ? '<p><button type="button" class="sib-btn sib-ghost" data-clear-seen>' + T("Wyczyść historię", "Clear history") + "</button></p>" : "") : '<p class="v-n-e">' + (tab === "saved" ? T("Nie masz zapisanych filmów. Otwórz film i wybierz „Zapisz film”. ", "No saved videos. Open a video and choose “Save video”. ") : T("Nie było tu jeszcze żadnego filmu. ", "No videos here yet. ")) + '<a href="../../eksperci/">' + T("Zobacz filmy ekspertów", "See expert videos") + "</a></p>"); }
    function draw() {
      if (P0) P0.flush(); P0 = null;
      el.innerHTML = tabs() + '<div role="tabpanel" class="v-n-tp">' + (tab === "notes" ? '<div class="v-n-new"></div>' : '<div class="v-n-vl">' + videos() + "</div>") + "</div>";
      if (tab !== "notes") return;
      P0 = panel(el.querySelector(".v-n-new"), { query: function () { return F; }, empty: function () { return F.show === "trash" ? T("Kosz jest pusty.", "The trash is empty.") : F.q || F.tag || F.show !== "all" ? T("Nic nie pasuje do tego wyboru.", "Nothing matches this selection.") : T("Nie masz jeszcze notatek. Napisz pierwszą powyżej albo otwórz film eksperta i notuj podczas oglądania.", "No notes yet. Write your first one above, or open an expert video and take notes while watching."); } });
      var sel = [["new", T("najnowsze", "newest")], ["old", T("najstarsze", "oldest")], ["edit", T("ostatnio zmieniane", "recently edited")], ["video", T("według filmu", "by video")]].map(function (x) { return '<option value="' + x[0] + '"' + (F.sort === x[0] ? " selected" : "") + ">" + x[1] + "</option>"; }).join("");
      el.querySelector(".v-n-list").insertAdjacentHTML("beforebegin", '<div class="v-n-bar"><label class="v-n-q"><span>' + T("Szukaj w notatkach", "Search notes") + '</span><input type="search" value="' + esc(F.q) + '"></label><label class="v-n-so"><span>' + T("Kolejność", "Order") + "</span><select>" + sel + '</select></label><div class="v-n-ch">' + chips() + "</div></div>");
      el.querySelector(".v-n-list").insertAdjacentHTML("afterend", '<div class="v-n-ex"><h2 class="sib-h2">' + T("Pobierz notatki", "Download notes") + "</h2><p>" + T("Pobierasz to, co widać na liście powyżej.", "You download what the list above shows.") + '</p><div class="sib-row-btns"><button type="button" class="sib-btn sib-ghost" data-ex="md">Markdown</button><button type="button" class="sib-btn sib-ghost" data-ex="txt">TXT</button><button type="button" class="sib-btn sib-ghost" data-ex="pdf">' + T("PDF (drukuj)", "PDF (print)") + "</button></div></div>");
    }
    function refresh() { if (tab === "notes") { var c = el.querySelector(".v-n-ch"), a = document.activeElement, key = c && c.contains(a) ? a.dataset.show ? '[data-show="' + a.dataset.show + '"]' : '[data-tag="' + a.dataset.tag + '"]' : null; if (c) c.innerHTML = chips(); if (key) { var b = c.querySelector(key); if (b) b.focus(); } } else { var l = el.querySelector(".v-n-vl"); if (l) l.innerHTML = videos(); } }
    el.addEventListener("input", function (e) { if (e.target.type === "search") { F.q = e.target.value; P0.draw(); } });
    el.addEventListener("change", function (e) { if (e.target.closest(".v-n-so")) { F.sort = e.target.value; P0.draw(); } });
    el.addEventListener("keydown", function (e) { if (!e.target.matches("[role=tab]") || !/^Arrow(Left|Right)$/.test(e.key)) return; var t = ["notes", "saved", "seen"]; tab = t[(t.indexOf(tab) + (e.key === "ArrowRight" ? 1 : 2)) % 3]; draw(); el.querySelector('[data-tab="' + tab + '"]').focus(); });
    el.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return; var d = b.dataset;
      if (d.tab) { tab = d.tab; draw(); el.querySelector('[data-tab="' + tab + '"]').focus(); }
      if (d.show) { F.show = d.show; refresh(); P0.draw(); }
      if (d.tag) { F.tag = F.tag === d.tag ? "" : d.tag; refresh(); P0.draw(); }
      if (d.save) { var x = vids(); toggleSaved(x.saved.concat(x.seen).filter(function (v) { return v.id === d.save; })[0]); }
      if (d.clearSeen != null) { var y = vids(); y.seen = []; put(VK, y); changed(); }
      if (d.ex) {
        P0.flush(); if (d.ex === "pdf") return window.print();
        var txt = exportText(filter(notes(), F), d.ex, { title: T("Moje notatki", "My notes"), general: T("Notatka", "Note") }), a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([txt], { type: (d.ex === "md" ? "text/markdown" : "text/plain") + ";charset=utf-8" })); a.download = T("notatki", "notes") + "-" + new Date().toLocaleDateString("en-CA") + "." + d.ex; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      }
    });
    document.addEventListener("sib:notes", refresh);
    document.addEventListener("sib:viewer-closed", function () { if (P0) P0.draw(); });
    window.addEventListener("storage", function (e) { if (e.key === NK || e.key === VK) { refresh(); if (P0) P0.draw(); } });
    window.addEventListener("pagehide", function () { if (P0) P0.flush(); });
    var was = en(); document.addEventListener("sib:render", function () { if (en() !== was) { was = en(); draw(); } });
    el.classList.remove("v-skel", "v-skel-l"); draw();
  }

  /* pasek „do sprawdzenia” na pulpicie i licznik w Moim panelu */
  function hints() {
    var home = document.querySelector(".v-home #v-press"), n = filter(notes(), { show: "due" }).length, old = document.getElementById("v-n-due"), cfg = window.SIB_CFG || {}, cnt = document.querySelector("[data-n-count]");
    if (cnt) { var a = filter(notes(), {}).length, s = vids().saved.length; if (a || s) cnt.textContent = count(a) + " · " + T("zapisane filmy: ", "saved videos: ") + s + (n ? " · " + T("do sprawdzenia: ", "due for review: ") + n : ""); }
    if (old) old.remove(); if (!home || !n) return;
    home.insertAdjacentHTML("beforebegin", '<p class="v-changed" id="v-n-due">' + T("Notatki, do których chcesz wrócić: ", "Notes you wanted to revisit: ") + "<b>" + n + '</b>. <a href="' + esc(cfg.root || "./") + 'panel/notatki/">' + T("Zobacz notatki", "See notes") + "</a></p>");
  }

  root.SIBN = Object.assign(api, { panel: panel, player: player, isSaved: isSaved, toggleSaved: toggleSaved, seen: seen, vdata: vdata, YT: YT,
    dump: function () { return { notes: notes(), videos: vids() }; },
    load: function (d) { if (!d) return 0; var had = notes().length; if (Array.isArray(d.notes)) saveNotes(merge(notes(), d.notes)); if (d.videos) { var x = vids(); ["saved", "seen"].forEach(function (k) { (Array.isArray(d.videos[k]) ? d.videos[k] : []).forEach(function (v) { var c = cleanVideo(v); if (c && !x[k].some(function (q) { return q.id === c.id; })) { c.at = D(v.at) || iso(); x[k].push(c); } }); }); x.seen = x.seen.slice(0, SEEN); put(VK, x); } changed(); return notes().length - had; } });
  var lib = document.getElementById("v-notes"); if (lib) library(lib);
  hints(); document.addEventListener("sib:notes", hints); document.addEventListener("sib:render", hints);
})(typeof window !== "undefined" ? window : this);
