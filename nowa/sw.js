/* Should I Buy Bitcoin? – service worker tylko do powiadomień Premium (push + kliknięcie).
   Niczego nie zapisuje w pamięci podręcznej i nie przechwytuje ruchu strony. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });

function show(d) {
  var opts = {
    body: d.b || "", tag: d.tag || "sib-dca", renotify: true, requireInteraction: true, silent: false,
    icon: "assets/icon-192.png", badge: "assets/favicon-32.png", vibrate: [200, 100, 200, 100, 400],
    data: { url: d.url || "aplikacja/#plan-dca" }
  };
  return self.registration.showNotification(d.t || "Should I Buy Bitcoin?", opts).then(function () {
    // Otwarte karty strony (także w tle) odtwarzają sygnał dźwiękowy.
    return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
      cs.forEach(function (c) { c.postMessage({ type: "sib-alert", t: d.t, b: d.b }); });
    });
  });
}
self.addEventListener("push", function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (er) { d = { b: e.data ? e.data.text() : "" }; }
  e.waitUntil(show(d));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || "aplikacja/#plan-dca", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if (cs[i].url.indexOf(self.registration.scope) === 0 && "focus" in cs[i]) { cs[i].navigate && cs[i].navigate(url).catch(function () {}); return cs[i].focus(); } }
    return self.clients.openWindow(url);
  }));
});
