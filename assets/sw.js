/* Service worker: powłoka strony z pamięci (szybki start, offline), dane zawsze najpierw z sieci. */
const VERSION = "sib-v4";
const SHELL = ["./", "index.html", "privacy.html", "assets/style.css", "assets/app.js", "assets/config.js",
  "assets/fonts/inter-latin-wght-normal.woff2", "assets/fonts/inter-latin-ext-wght-normal.woff2",
  "manifest.webmanifest", "icons/logo.svg", "icons/icon-192.png", "icons/icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;            // API zewnętrzne: przeglądarka + localStorage w app.js
  const isData = url.pathname.includes("/data/") || url.pathname.endsWith(".json");
  if (isData || req.mode === "navigate") {                // sieć najpierw, przy braku sieci kopia
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put(req, c)); return r; })
      .catch(() => caches.match(req).then(r => r || caches.match("index.html"))));
  } else {                                                // pliki strony: pamięć najpierw
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { const c = res.clone(); caches.open(VERSION).then(x => x.put(req, c)); return res; })));
  }
});
