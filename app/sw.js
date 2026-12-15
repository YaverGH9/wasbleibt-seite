/* Service Worker der Web-App „Was bleibt“.
   Hält die Dateien der App im Browser vor, damit sie ohne Netz startet und nie alte und neue Dateien mischt.
   Es werden keine Daten gesendet und keine fremden Adressen abgerufen.
   STAND wird aus dem Inhalt der Dateien berechnet: python3 tools/pruefe_sw.py --schreibe */
"use strict";
const STAND = "022316567426";
const PDFJS = "6.5.438";
const KERN = "wasbleibt-app-" + STAND;
const PDF = "wasbleibt-pdfjs-" + PDFJS;
const DATEIEN = ["./", "app.css", "kern.js", "app.js", "manifest.webmanifest",
  "../img/favicon.png", "../img/icon-256.png", "../img/apple-touch-icon.png"];
const PDF_DATEIEN = ["pdfjs/pdf.min.mjs", "pdfjs/pdf.worker.min.mjs"];
const voll = (p) => new URL(p, self.location.href).href;
const KERN_URLS = new Set(DATEIEN.map(voll));
const PDF_URLS = new Set(PDF_DATEIEN.map(voll));

// Alle Dateien frisch vom Server holen (am Zwischenspeicher des Browsers vorbei). Schlägt eine fehl, bleibt der alte Stand aktiv.
self.addEventListener("install", (ev) => {
  ev.waitUntil(caches.open(KERN)
    .then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

// Alte Stände löschen. Offene Seiten laufen mit ihren schon geladenen Dateien weiter und bekommen den neuen Stand beim nächsten Laden.
self.addEventListener("activate", (ev) => {
  ev.waitUntil(caches.keys()
    .then((namen) => Promise.all(namen.filter((n) => n.startsWith("wasbleibt-") && n !== KERN && n !== PDF).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (ev) => {
  const anfrage = ev.request;
  if (anfrage.method !== "GET") return;
  const url = new URL(anfrage.url);
  if (url.origin !== self.location.origin) return;
  url.search = ""; url.hash = "";
  const ziel = url.href;
  if (KERN_URLS.has(ziel)) {
    ev.respondWith(caches.open(KERN).then((c) => c.match(ziel, { ignoreVary: true })).then((treffer) => treffer || fetch(anfrage)));
  } else if (PDF_URLS.has(ziel)) {
    // pdf.js (groß) erst beim ersten Lohnzettel-PDF holen, danach vorhalten.
    ev.respondWith(caches.open(PDF).then((c) => c.match(ziel, { ignoreVary: true }).then((treffer) => treffer || fetch(anfrage).then((antwort) => {
      if (antwort.ok) c.put(ziel, antwort.clone());
      return antwort;
    }))));
  }
});
