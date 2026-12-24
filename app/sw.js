/* Räumt die frühere Web-App „Was bleibt“ aus dem Browser.
   Die frühere Web-App hat ihre Dateien im Browser vorgehalten. Dieser Service Worker steht unter derselben Adresse,
   löscht diesen Vorrat, lädt offene Fenster neu und meldet sich dann selbst ab. Er hält nichts vor und sendet nichts. */
"use strict";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (ev) => {
  const geraeumt = caches.keys()
    .then((namen) => Promise.all(namen.filter((n) => n.startsWith("wasbleibt-")).map((n) => caches.delete(n))))
    .then(() => self.clients.claim());
  ev.waitUntil(geraeumt);
  // Neu laden erst NACH dem Aktivieren und nicht in waitUntil: Ein Neuladen wartet auf das Ende des Aktivierens,
  // das Aktivieren würde sonst auf das Neuladen warten, und die Seite bliebe hängen.
  geraeumt
    .then(() => new Promise((weiter) => setTimeout(weiter, 300)))
    .then(() => self.clients.matchAll({ type: "window" }))
    // Erst frisch aus dem Netz holen: Sonst käme beim Neuladen die alte Seite aus dem Zwischenspeicher des Browsers
    // zurück (GitHub Pages erlaubt zehn Minuten), meldete diesen Worker wieder an, und es ginge im Kreis.
    .then((fenster) => Promise.all(fenster.map((f) => fetch(f.url, { cache: "reload" }).catch(() => {}).then(() => f.navigate(f.url)).catch(() => {}))))
    .catch(() => {})
    .then(() => self.registration.unregister());
});
