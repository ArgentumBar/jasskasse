// Jasskasse Service Worker: App offline verfügbar, Daten kommen live aus Firestore.
const CACHE = "jasskasse-v103";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // Firestore/Auth-Verbindungen nie cachen
  if (/firestore|googleapis|identitytoolkit|securetoken/.test(u.host) || u.pathname.startsWith("/__/")) return;
  // Versionsdatei immer frisch vom Netz
  if (u.pathname.endsWith("version.json")) return;
  // App-Seite: zuerst Netz (immer neueste Version), offline aus dem Cache
  if (e.request.mode === "navigate") {
    // immer am Browser-Cache vorbei, damit neue Versionen sofort kommen
    e.respondWith(fetch(e.request.url, { cache: "no-store", credentials: "same-origin" }).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put("index.html", r.clone())); return r; })
      .catch(() => caches.match("index.html")));
    return;
  }
  // Übriges (Icons, Firebase-SDK): Cache zuerst, im Hintergrund aktualisieren
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put(e.request, r.clone())); return r; }).catch(() => hit);
    return hit || net;
  }));
});
