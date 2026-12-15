/* Was bleibt – Web-App (Oberfläche). Die Rechnung steckt in kern.js.
   Alle Daten liegen nur im Browser dieses Geräts (localStorage). Es gibt keinen Server, kein Konto, kein Tracking. */
(function () {
  "use strict";
  const KEY = "wasbleibt.haushalt", KEY_THEME = "wasbleibt.darstellung";
  const { ym, eur, eurGanz } = WB;
  /** Die Web-App ist die kostenlose Grundversion. Lohnzettel einlesen, „Fällig“ und Import gehören zu „Was bleibt Plus“
      und gibt es nur in der iPhone-App. Export bleibt frei, damit jeder an seine Daten kommt.
      Die Sperre läuft nur im Browser und ist kein Kopierschutz. */
  const GRUNDVERSION = true;
  const NUR_APP = "Das gehört zu „Was bleibt Plus“ in der iPhone-App.";

  // ---------------------------------------------------------------- Zustand und Speicher
  let speicherOk = true;
  function lade() {
    try {
      const t = localStorage.getItem(KEY);
      if (t) {
        try { return WB.leseImport(t); }
        catch (e) { try { localStorage.setItem(KEY + ".defekt", t); } catch (_) {} }
      }
    } catch (e) { speicherOk = false; }
    return WB.neuerHaushalt();
  }
  let H = lade();
  function sichern() {
    try { localStorage.setItem(KEY, JSON.stringify(H)); speicherOk = true; dauerhaft(); }
    catch (e) { speicherOk = false; toast("Speichern im Browser ist nicht möglich. Exportiere deine Daten über „Mehr“."); }
  }
  /** Bittet den Browser, die Daten nicht von selbst zu löschen (z. B. bei wenig Speicherplatz oder langer Pause). */
  let dauerhaftGefragt = false;
  function dauerhaft() {
    if (dauerhaftGefragt) return;
    dauerhaftGefragt = true;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
  }
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => ((Math.random() * 16) | 0).toString(16)));

  // ---------------------------------------------------------------- Hilfen
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const reduziert = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  let toastZeit;
  function toast(t) {
    const el = $("#toast"); el.textContent = t; el.classList.add("an");
    clearTimeout(toastZeit); toastZeit = setTimeout(() => el.classList.remove("an"), 3800);
  }

  const IC = {
    uebersicht: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm3.2 6.3c-.6-.8-1.6-1.3-3-1.3-1.7 0-3 1-3 2.4 0 2.9 6 1.6 6 4.4 0 1.5-1.5 2.4-3.1 2.4-1.5 0-2.7-.5-3.4-1.5M8 11h5m-5 2h4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    einkommen: '<path d="M12 3v13m0 0-4.5-4.5M12 16l4.5-4.5M5 20h14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    fixkosten: '<path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4 6.5h.01M4 12h.01M4 17.5h.01" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    faellig: '<path d="M7 3v3m10-3v3M4.5 9h15M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    mehr: '<path d="M6 12h.01M12 12h.01M18 12h.01" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>',
    wohnen: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1v-8Z" fill="currentColor"/>',
    mobilitaet: '<path d="M5 11 6.7 6.6A2 2 0 0 1 8.6 5.3h6.8a2 2 0 0 1 1.9 1.3L19 11a2 2 0 0 1 1.5 2v4a1 1 0 0 1-1 1H18a1 1 0 0 1-1-1v-1H7v1a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1v-4A2 2 0 0 1 5 11Zm2.1 0h9.8l-1.1-3H8.2l-1.1 3ZM7.5 14.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm9 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z" fill="currentColor"/>',
    versicherung: '<path d="M12 3 5 6v5.5c0 4.2 2.9 7.6 7 9 4.1-1.4 7-4.8 7-9V6l-7-3Zm-1.2 12.2-3-3 1.3-1.3 1.7 1.7 4.1-4.1 1.3 1.3-5.4 5.4Z" fill="currentColor"/>',
    kommunikation: '<path d="M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm4 15.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2ZM8 6v10h8V6H8Z" fill="currentColor"/>',
    abos: '<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6Zm6 3v6l5-3-5-3Z" fill="currentColor"/>',
    sparen: '<path d="M3 7h18a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Zm9 2.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6ZM5 10h.01M19 14h.01" fill="currentColor" stroke="currentColor" stroke-width=".4"/>',
    sonstiges: '<path d="M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z" fill="currentColor"/>',
    plus: '<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    pfeil: '<path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    haken: '<path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    warn: '<path d="M12 3 2 20h20L12 3Zm0 6v5m0 3h.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    info: '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-9v5m0-8.5h.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    euro: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm3.2 6.3c-.6-.8-1.6-1.3-3-1.3-1.7 0-3 1-3 2.4 0 2.9 6 1.6 6 4.4 0 1.5-1.5 2.4-3.1 2.4-1.5 0-2.7-.5-3.4-1.5M8 11h5m-5 2h4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  };
  const svg = (n, k = "") => `<svg viewBox="0 0 24 24" aria-hidden="true" class="${k}">${IC[n]}</svg>`;
  /** Kategoriefarben stehen in app.css (--k-…), damit alle Farben an einer Stelle liegen. */
  const KFARBE = Object.fromEntries(WB.KATEGORIEN.map((k) => [k, `var(--k-${k})`]));
  const chip = (k) => `<span class="chip" style="background:${KFARBE[k]}">${svg(k)}</span>`;
  const hinweisHtml = (h) => `<div class="hinweis ${h.schwere === "warnung" ? "warnung" : "mute"}">${svg(h.schwere === "warnung" ? "warn" : "info")}<span>${esc(h.text)}</span></div>`;
  const HAFTUNG = "Rechenhilfe, keine Finanzberatung. Alle Daten bleiben in deinem Browser.";

  // ---------------------------------------------------------------- Reiter
  const REITER = [["uebersicht", "Übersicht"], ["einkommen", "Einkommen"], ["fixkosten", "Fixkosten"], ["faellig", "Fällig"], ["mehr", "Mehr"]];
  let tab = REITER.some((r) => r[0] === location.hash.slice(1)) ? location.hash.slice(1) : "uebersicht";
  const offen = new Set();   // aufgeklappte Kategorien

  function zeichneLeiste() {
    const th = (() => { try { return localStorage.getItem(KEY_THEME) || "system"; } catch (e) { return "system"; } })();
    $("#leiste").innerHTML = `<div class="marke"><img src="../img/favicon.png" alt="" width="32" height="32"><b>Was bleibt</b></div>
      <div class="navliste">${REITER.map(([id, name], i) =>
        `<button type="button" data-tab="${id}" ${id === tab ? 'aria-current="page"' : ""}>${svg(id)}<span>${name}</span><kbd>${i + 1}</kbd></button>`).join("")}</div>
      <div class="navfuss"><div class="segment" role="group" aria-label="Darstellung">${[["system", "Auto"], ["hell", "Hell"], ["dunkel", "Dunkel"]].map(([id, n]) => `<button type="button" data-theme="${id}" aria-pressed="${th === id}">${n}</button>`).join("")}</div>
        <p class="klein mute">Deine Daten bleiben in diesem Browser. Kein Konto, kein Tracking.</p>
        <p class="klein mute">Tasten: <kbd>1</kbd>–<kbd>5</kbd> Bereiche, <kbd>N</kbd> neue Fixkost, ${GRUNDVERSION ? "" : "<kbd>L</kbd> Lohnzettel, "}<kbd>/</kbd> Suche</p></div>`;
  }
  function gehe(id) {
    tab = id;
    history.replaceState(null, "", "#" + id);
    zeichne(true);
    scrollTo(0, 0);
  }

  function zeichne(neueSeite) {
    zeichneLeiste();
    const m = WB.heute();
    const seiten = { uebersicht: seiteUebersicht, einkommen: seiteEinkommen, fixkosten: seiteFixkosten, faellig: seiteFaellig, mehr: seiteMehr };
    const el = $("#inhalt");
    el.innerHTML = `<div class="seite" ${neueSeite ? "" : 'style="animation:none"'}>${seiten[tab](m)}</div>`;
    if (tab === "uebersicht" && neueSeite) zaehle();
    document.title = (tab === "uebersicht" ? WB.monatUndJahr(m) : REITER.find((r) => r[0] === tab)[1]) + " – Was bleibt";
  }

  const kopf = (titel, aktionen = "") => `<div class="seitenkopf"><h1>${esc(titel)}</h1><div class="aktionen">${aktionen}</div></div>`;
  const AKT_NEUFIX = `<button class="knopf" data-fix="neu" aria-label="Fixkosten hinzufügen">${svg("plus")}Neu</button>`;

  /** Ringdiagramm der Fixkosten nach Kategorie (reines SVG, keine Bibliothek). */
  function donut(e) {
    const gesamt = e.kategorien.reduce((s, k) => s + k.cents, 0) || 1;
    let lauf = 0;
    // Anteile unter 4 % sind im Ring nicht erkennbar: ab zwei davon zu einem Stück „Übrige“ bündeln. Die Liste darunter zeigt weiter alle.
    const klein = e.kategorien.filter((k) => k.cents / gesamt < .04);
    const teile = klein.length > 1
      ? e.kategorien.filter((k) => !klein.includes(k)).map((k) => ({ name: WB.KATEGORIE_NAME[k.kategorie], farbe: KFARBE[k.kategorie], cents: k.cents }))
          .concat({ name: "Übrige", farbe: "var(--k-uebrige)", cents: klein.reduce((s, k) => s + k.cents, 0) })
      : e.kategorien.map((k) => ({ name: WB.KATEGORIE_NAME[k.kategorie], farbe: KFARBE[k.kategorie], cents: k.cents }));
    const seg = teile.map((k) => {
      const p = (k.cents / gesamt) * 100, luecke = teile.length > 1 ? Math.min(.8, p / 3) : 0;
      const el = `<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${k.farbe}" stroke-width="5.2" stroke-dasharray="${(p - luecke).toFixed(3)} ${(100 - p + luecke).toFixed(3)}" stroke-dashoffset="${(25 - lauf).toFixed(3)}"><title>${k.name}: ${eur(k.cents)}</title></circle>`;
      lauf += p; return el;
    }).join("");
    return `<div class="d-donut" aria-hidden="true"><svg viewBox="0 0 42 42"><circle r="15.9155" cx="21" cy="21" fill="none" stroke="var(--line)" stroke-width="5.2"/>${seg}</svg>
      <div class="mitte"><span class="klein mute">Fixkosten</span><b>${eurGanz(e.fixkostenCents)}</b><span class="klein mute">pro Monat</span></div></div>`;
  }

  /** Säulen: Summe der Zahlungen, die in den nächsten 12 Monaten fällig werden. */
  function faelligSaeulen(m) {
    if (GRUNDVERSION) return "";
    const werte = [];
    for (let o = 0; o < 12; o++) {
      const mo = WB.ymPlus(m, o);
      werte.push({ mo, cents: WB.faelligkeiten(H, mo).reduce((s, f) => s + f.betragCents, 0) });
    }
    const max = Math.max(...werte.map((w) => w.cents));
    if (!max) return "";
    return `<div class="karte d-faellig"><div class="kartenkopf"><b>Große Zahlungen, nächste 12 Monate</b><span class="klein mute">Jahres- und Quartalskosten</span></div>
      <div class="saeulen" role="img" aria-label="Fällige Zahlungen pro Monat">${werte.map((w) =>
        `<div class="saeule" title="${WB.monatUndJahr(w.mo)}: ${eur(w.cents)}"><div class="sb"><span class="wert">${w.cents ? eurGanz(w.cents) : ""}</span><i style="height:calc(${Math.max(w.cents / max * 100, w.cents ? 3 : 0)}% * .86)"></i></div><span class="klein mute">${WB.MONATE[w.mo.month - 1].slice(0, 3)}</span></div>`).join("")}</div></div>`;
  }

  // ---------------------------------------------------------------- Übersicht
  function seiteUebersicht(m) {
    const e = WB.berechne(H, m);
    const titel = kopf(WB.monatUndJahr(m), `<button class="knopf zweit nurbreit" data-act="${GRUNDVERSION ? "auszahlung" : "lohnzettel"}">${GRUNDVERSION ? "Auszahlung eintippen" : "Lohnzettel einlesen"}</button><button class="knopf nurbreit" data-fix="neu">${svg("plus")}Fixkosten</button>`);
    if (e.einkommenCents === 0 && H.fixkosten.length === 0) {
      return titel + `<div class="karte leer">${svg("euro", "grosssymbol")}
        <h1>Was bleibt am Monatsende?</h1>
        <p class="mute">${GRUNDVERSION ? "Tippe die Auszahlung von deinem Lohnzettel ein." : "Lies deine Lohnabrechnung ein oder tippe die Auszahlung ein."} Danach trägst du deine festen Kosten ein. Du siehst eine Zahl: was wirklich übrig bleibt.</p>
        <div class="reihe" style="justify-content:center;flex-direction:column">
          ${GRUNDVERSION ? `<button class="knopf" data-act="auszahlung">Auszahlung eintippen</button>
          <button class="knopf zweit" data-act="lohnzettel">Lohnzettel einlesen</button>`
          : `<button class="knopf" data-act="lohnzettel">Lohnzettel einlesen</button>
          <button class="knopf zweit" data-act="auszahlung">Auszahlung eintippen</button>`}
        </div>
        <p class="mute klein">${GRUNDVERSION ? "Deine Eingaben bleiben in diesem Browser. Den Lohnzettel automatisch einlesen kann die iPhone-App." : "Dein Lohnzettel wird nur in diesem Browser gelesen. Nichts wird hochgeladen."}</p></div>
        <p class="fuss" style="text-align:center">${HAFTUNG}</p>`;
    }
    const neg = e.freiCents < 0;
    const basis = Math.max(e.einkommenCents, e.fixkostenCents, 1);
    const balken = e.kategorien.length
      ? `<div class="balken" aria-hidden="true">${e.kategorien.map((k) => `<i style="flex:${k.cents} 1 0;background:${KFARBE[k.kategorie]}"></i>`).join("")}<i class="rest" style="flex:${Math.max(basis - e.fixkostenCents, 0)} 1 0"></i></div>` : "";
    const hero = `<button class="hero ${neg ? "neg" : ""}" data-act="detail" aria-label="Frei verfügbar im Monat: ${neg ? "minus " : ""}${esc(eur(Math.abs(e.freiCents)))}. Zeigt, wie sich die Zahl zusammensetzt.">
        <span class="klein">Frei im Monat</span>
        <div class="gross" id="zahl" data-ziel="${Math.abs(e.freiCents)}" data-neg="${neg ? 1 : 0}">${neg ? "−" : ""}${eurGanz(Math.abs(e.freiCents))}</div>
        <span class="klein">${neg ? "Die Fixkosten übersteigen dein Einkommen." : `von ${eurGanz(e.einkommenCents)} Einkommen`}</span>${balken}</button>`;
    const kat = e.kategorien.length ? `<div class="karte d-kat">${donut(e)}${e.kategorien.map((k, i) => {
      const auf = offen.has(k.kategorie);
      const posten = H.fixkosten.filter((f) => f.kategorie === k.kategorie && WB.istAktiv(f, m, H.einstellungen))
        .sort((a, b) => b.betragCents * WB.proJahr(b.rhythmus) - a.betragCents * WB.proJahr(a.rhythmus));
      return `${i ? '<div style="border-top:1px solid var(--line)"></div>' : ""}
        <button class="kat" data-kat="${k.kategorie}" aria-expanded="${auf}">${chip(k.kategorie)}<span style="flex:1">${WB.KATEGORIE_NAME[k.kategorie]}</span>
          <b class="zahl">${eur(k.cents)}</b><span class="pro">${WB.prozent(k.anteilBP)}</span>${svg("pfeil", "pfeil")}</button>
        ${auf ? `<div class="posten">${posten.map((f) => `<div><span>${esc(f.name)}</span><span class="zahl">${eur(f.betragCents)}${f.rhythmus !== 1 ? ` · ${WB.RHYTHMUS_NAME[f.rhythmus]}` : ""}</span></div>`).join("")}</div>` : ""}`;
    }).join("")}</div>` : "";
    const sonder = e.sonderzahlungenJahrCents > 0
      ? `<div class="karte" style="padding:12px 14px"><span class="mute klein">Dazu im Jahr: Sonderzahlungen ${eurGanz(e.sonderzahlungenJahrCents)} (≈ ${eurGanz(e.sonderzahlungenProMonatCents)} pro Monat). Nicht in der Zahl enthalten.</span></div>` : "";
    const quote = e.einkommenCents > 0 ? WB.prozent(Math.round(e.fixkostenCents * 10000 / e.einkommenCents)) : "–";
    const kacheln = `<div class="d-kacheln">
      <div class="kachel"><span class="klein mute">Einkommen</span><b>${eurGanz(e.einkommenCents)}</b><span class="klein mute">pro Monat</span></div>
      <div class="kachel"><span class="klein mute">Fixkosten</span><b>${eurGanz(e.fixkostenCents)}</b><span class="klein mute">pro Monat</span></div>
      <div class="kachel"><span class="klein mute">Anteil Fixkosten</span><b>${quote}</b><span class="klein mute">vom Einkommen</span></div>
      <div class="kachel"><span class="klein mute">Frei, auf 12 Monate</span><b>${neg ? "−" : ""}${eurGanz(Math.abs(e.freiCents) * 12)}</b><span class="klein mute">hochgerechnet</span></div></div>`;
    const rechts = faelligSaeulen(m) + e.hinweise.map(hinweisHtml).join("") + sonder;
    return titel + `<div class="dash"><div class="d-hero">${hero}</div>${kacheln}${kat}${rechts ? `<div class="d-rechts">${rechts}</div>` : ""}</div>
      <p class="fuss" style="text-align:center;margin-top:18px">${HAFTUNG}</p>`;
  }

  /** Hochzählen der großen Zahl (nicht bei „Bewegung reduzieren“). */
  function zaehle() {
    const el = $("#zahl");
    if (!el || reduziert()) return;
    const ziel = Number(el.dataset.ziel), neg = el.dataset.neg === "1", t0 = performance.now(), dauer = 900;
    const schritt = (t) => {
      if (!el.isConnected) return;
      const p = Math.min((t - t0) / dauer, 1), v = ziel * (1 - Math.pow(1 - p, 3));
      el.textContent = (neg ? "−" : "") + eurGanz(Math.round(v));
      if (p < 1) requestAnimationFrame(schritt);
    };
    requestAnimationFrame(schritt);
  }

  function dialogDetail() {
    const e = WB.berechne(H, WB.heute());
    zeigeBlatt("So kommt die Zahl zustande", `
      <div class="karte"><div class="zeile"><b class="text">Einkommen</b><b class="betrag">${eur(e.einkommenCents)}</b></div></div>
      <h2>Feste Kosten pro Monat</h2>
      <div class="karte">${e.kategorien.map((k) => `<div class="zeile"><span class="chip" style="background:${KFARBE[k.kategorie]};flex-basis:12px;height:12px;border-radius:50%"></span><span class="text">${WB.KATEGORIE_NAME[k.kategorie]}</span><span class="betrag">−${eur(k.cents)}</span></div>`).join("") || '<div class="zeile mute">Noch keine Fixkosten.</div>'}</div>
      <div class="karte" style="margin-top:12px"><div class="zeile"><b class="text">Frei verfügbar</b><b class="betrag">${eur(e.freiCents)}</b></div></div>
      <p class="fuss">Jahreskosten sind durch 12 geteilt, damit jeder Monat gleich aussieht. Sparraten zählen als ausgegeben, wenn du das in „Mehr“ nicht änderst.</p>`, { fertig: true });
  }

  // ---------------------------------------------------------------- Einkommen
  function seiteEinkommen() {
    const a = H.abrechnung;
    const lohn = a ? `
      <div class="zeile"><span class="text">Monat</span><span class="betrag">${WB.monatUndJahr(a.monat)}</span></div>
      ${WB.rechnungsAuszahlung(a) != null ? `<div class="zeile"><span class="text">Auszahlung (Rechenbasis)</span><span class="betrag">${eur(WB.rechnungsAuszahlung(a))}</span></div>` : ""}
      ${WB.pruefeAbrechnung(a).map((h) => `<div style="padding:0 4px">${hinweisHtml(h)}</div>`).join("")}
      <button class="zeile zeile-knopf plus" data-act="pruefen">Werte prüfen oder ändern</button>
      <button class="zeile zeile-knopf plus" data-act="lohnzettel">Neuen Lohnzettel einlesen</button>
      <button class="zeile zeile-knopf plus" data-act="auszahlung">Auszahlung eintippen</button>`
      : `<button class="zeile zeile-knopf plus" data-act="lohnzettel">Lohnzettel einlesen</button>
         <button class="zeile zeile-knopf plus" data-act="auszahlung">Auszahlung eintippen</button>`;
    const einn = H.einnahmen.map((e) => `<button class="zeile zeile-knopf" data-einnahme="${e.id}"><span class="text">${esc(e.name)}${e.rhythmus !== 1 ? `<span class="nebenher">${WB.RHYTHMUS_NAME[e.rhythmus]}</span>` : ""}${e.aktiv ? "" : '<span class="nebenher">pausiert</span>'}</span><span class="betrag">${eur(e.betragCents)}</span></button>`).join("");
    return kopf("Einkommen") + `<div class="spalten"><div><h2>Lohnabrechnung</h2><div class="karte">${lohn}</div></div>
      <div><h2>Weitere Einnahmen</h2><div class="karte">${einn}<button class="zeile zeile-knopf plus" data-einnahme="neu">${svg("plus")}<span class="text">Einnahme hinzufügen</span></button></div>
      <p class="fuss">Zum Beispiel Kindergeld, Nebenverdienst oder Mieteinnahmen.</p></div></div>`;
  }

  // ---------------------------------------------------------------- Fixkosten
  const VORSCHLAEGE = [["Miete", "wohnen", 1], ["Strom", "wohnen", 1], ["Kfz-Versicherung", "mobilitaet", 12], ["Kfz-Steuer", "mobilitaet", 12],
    ["Leasingrate", "mobilitaet", 1], ["Privathaftpflicht", "versicherung", 12], ["Handy", "kommunikation", 1], ["Streaming", "abos", 1], ["Sparrate", "sparen", 1]];
  let fixSuche = "", fixSort = { sp: "name", r: 1 };
  const proMonat = (f) => WB.gerundetGeteilt(f.betragCents * WB.proJahr(f.rhythmus), 12);
  function fixZeilen() {
    const q = fixSuche.trim().toLowerCase();
    const wert = { name: (f) => f.name.toLowerCase(), kategorie: (f) => WB.KATEGORIE_NAME[f.kategorie], rhythmus: (f) => f.rhythmus, betrag: (f) => f.betragCents, monat: proMonat }[fixSort.sp];
    const li = H.fixkosten.filter((f) => !q || f.name.toLowerCase().includes(q) || WB.KATEGORIE_NAME[f.kategorie].toLowerCase().includes(q))
      .sort((a, b) => { const x = wert(a), y = wert(b); return (x < y ? -1 : x > y ? 1 : a.name.localeCompare(b.name, "de")) * fixSort.r; });
    if (!li.length) return `<tr><td colspan="5" class="mute" style="padding:18px">Keine Treffer.</td></tr>`;
    return li.map((f) => {
      const nicht = f.aktiv && f.kategorie === "sparen" && !H.einstellungen.sparenZaehltAlsAusgegeben;
      const grau = !f.aktiv || nicht ? ' class="grau"' : "";
      return `<tr data-fix="${f.id}" tabindex="0"${grau}><td>${esc(f.name)}${!f.aktiv ? ' <span class="marke-klein">pausiert</span>' : nicht ? ' <span class="marke-klein">nicht gezählt</span>' : ""}</td>
        <td><span class="kdot" style="background:${KFARBE[f.kategorie]}"></span>${WB.KATEGORIE_NAME[f.kategorie]}</td><td>${WB.RHYTHMUS_NAME[f.rhythmus]}</td>
        <td class="r zahl">${eur(f.betragCents)}</td><td class="r zahl">${f.rhythmus === 1 ? "" : eur(proMonat(f))}</td></tr>`;
    }).join("");
  }
  /** Ab dieser Breite zeigt die Seite „Fixkosten“ die Tabelle, darunter die Liste (gleiche Grenze wie in app.css). Gebaut wird nur eine von beiden. */
  const BREIT = matchMedia("(min-width:1100px)");
  function seiteFixkosten() {
    const breit = BREIT.matches;
    const gruppen = WB.KATEGORIEN.map((k) => [k, H.fixkosten.filter((f) => f.kategorie === k)]).filter((g) => g[1].length);
    const liste = breit ? "" : gruppen.map(([k, li]) => `<h2>${WB.KATEGORIE_NAME[k]}</h2><div class="karte">${li.map((f) => {
      const nicht = f.aktiv && f.kategorie === "sparen" && !H.einstellungen.sparenZaehltAlsAusgegeben;
      const grau = !f.aktiv || nicht ? ' style="color:var(--mute)"' : "";
      return `<button class="zeile zeile-knopf" data-fix="${f.id}"><span class="text"${grau}>${esc(f.name)}
        ${f.rhythmus !== 1 ? `<span class="nebenher">${WB.RHYTHMUS_NAME[f.rhythmus]} · ${eur(WB.gerundetGeteilt(f.betragCents * WB.proJahr(f.rhythmus), 12))} pro Monat</span>` : ""}
        ${!f.aktiv ? '<span class="nebenher">pausiert</span>' : nicht ? '<span class="nebenher">nicht gezählt (siehe Mehr)</span>' : ""}</span>
        <span class="betrag"${grau}>${eur(f.betragCents)}</span></button>`;
    }).join("")}</div>`).join("");
    const vor = VORSCHLAEGE.filter((v) => !H.fixkosten.some((f) => f.name === v[0]));
    const tabelle = breit && H.fixkosten.length ? `<div class="karte tabelle"><table><thead><tr>${[["name", "Name"], ["kategorie", "Kategorie"], ["rhythmus", "Rhythmus"], ["betrag", "Betrag", "r"], ["monat", "Pro Monat", "r"]].map(([sp, n, r]) =>
        `<th class="${r || ""}" aria-sort="${fixSort.sp === sp ? (fixSort.r > 0 ? "ascending" : "descending") : "none"}"><button type="button" data-sort="${sp}">${n}${fixSort.sp === sp ? (fixSort.r > 0 ? " ↑" : " ↓") : ""}</button></th>`).join("")}</tr></thead>
        <tbody id="fixbody">${fixZeilen()}</tbody></table></div>` : "";
    const suche = breit && H.fixkosten.length ? `<input type="search" id="suche" class="suchfeld" placeholder="Suchen  ( / )" value="${esc(fixSuche)}" aria-label="Fixkosten durchsuchen" autocomplete="off">` : "";
    return kopf("Fixkosten", suche + AKT_NEUFIX) + tabelle + `${breit ? "" : `<div class="fixliste">${liste}</div>`}
      ${vor.length ? `<h2>Vorschläge</h2><div class="karte vorschlaege">${vor.map((v) => `<button class="zeile zeile-knopf plus" data-vorschlag="${esc(v[0])}">${svg("plus")}<span class="text">${esc(v[0])}</span></button>`).join("")}</div>
      <p class="fuss">Tippe auf einen Vorschlag und trage den Betrag ein. Jahreskosten werden automatisch auf den Monat umgerechnet.</p>` : ""}`;
  }

  // ---------------------------------------------------------------- Fällig
  function seiteFaellig(m) {
    if (GRUNDVERSION) {
      return kopf("Fällig") + `<div class="karte leer">${svg("faellig", "grosssymbol")}<h1>Wann wird Geld gebraucht?</h1>
        <p class="mute">Der Bereich „Fällig“ zeigt, in welchen Monaten Jahres- und Quartalskosten anstehen und wie viel du dafür monatlich zurücklegen solltest.</p>
        <p class="mute">${NUR_APP}</p>
        <p class="mute klein">In der Zahl „Frei verfügbar“ sind diese Kosten auch hier schon als Monatsdurchschnitt enthalten.</p></div>`;
    }
    const naechste = WB.naechsteFaelligkeiten(H, m), diesen = WB.faelligkeiten(H, m), spaeter = WB.naechsteFaelligkeiten(H, WB.ymPlus(m, 1));
    if (!naechste.length) {
      return kopf("Fällig") + `<div class="karte leer">${svg("faellig", "grosssymbol")}<h1>Keine Jahres- oder Quartalszahlungen</h1>
        <p class="mute">Trage bei Fixkosten, die nicht monatlich anfallen, den Fälligkeitsmonat ein. Dann siehst du hier, wann Geld gebraucht wird.</p></div>`;
    }
    const rueck = naechste.reduce((s, f) => s + f.rueckstellungProMonatCents, 0);
    return kopf("Fällig") + faelligSaeulen(m) + `<div class="karte" style="margin-top:12px"><div class="zeile"><span class="text">Monatlich zurücklegen</span><b class="betrag">${eur(rueck)}</b></div></div>
      <p class="fuss">So viel solltest du jeden Monat beiseitelegen, damit die Jahres- und Quartalszahlungen gedeckt sind. Es ist schon in „Frei verfügbar“ eingerechnet.</p>
      ${diesen.length ? `<h2>Im ${WB.monatsname(m)} fällig</h2><div class="karte">${diesen.map((f) => `<div class="zeile"><span class="text">${esc(f.name)}</span><b class="betrag">${eur(f.betragCents)}</b></div>`).join("")}</div>` : ""}
      ${spaeter.length ? `<h2>Als Nächstes</h2><div class="karte">${spaeter.map((f) => `<div class="zeile"><span class="text">${esc(f.name)}<span class="nebenher">${WB.monatUndJahr(f.monat)} · ${eur(f.rueckstellungProMonatCents)} pro Monat zurücklegen</span></span><span class="betrag">${eur(f.betragCents)}</span></div>`).join("")}</div>` : ""}`;
  }

  // ---------------------------------------------------------------- Mehr
  const VERSION = "Web 1.0";
  function seiteMehr() {
    const th = (() => { try { return localStorage.getItem(KEY_THEME) || "system"; } catch (e) { return "system"; } })();
    const seg = [["system", "System"], ["hell", "Hell"], ["dunkel", "Dunkel"]];
    return kopf("Mehr") + `<div class="spalten"><div>
      <div class="nurschmal"><h2>Darstellung</h2><div class="karte"><div class="segment" role="group" aria-label="Darstellung">${seg.map(([id, n]) => `<button type="button" data-theme="${id}" aria-pressed="${th === id}">${n}</button>`).join("")}</div></div>
      <p class="fuss">System folgt der Einstellung deines Geräts.</p></div>
      <div class="karte" style="margin-top:14px"><div class="feldzeile"><label for="spar" class="text">Sparraten zählen als ausgegeben</label>
        <span class="schalter"><input type="checkbox" id="spar" ${H.einstellungen.sparenZaehltAlsAusgegeben ? "checked" : ""}><span></span></span></div></div>
      <p class="fuss">An: „Frei verfügbar“ ist das, was nach dem Sparen übrig bleibt. Aus: Sparraten bleiben in der Zahl enthalten.</p></div><div>
      <h2>Deine Daten</h2><div class="karte">
        <button class="zeile zeile-knopf plus" data-act="export">Daten exportieren</button>
        <button class="zeile zeile-knopf plus" data-act="import">Daten importieren</button>
        <button class="zeile zeile-knopf rot" data-act="loeschen">Alle Daten löschen</button></div>
      <p class="fuss">Alles liegt nur in diesem Browser auf diesem Gerät. Die Exportdatei passt auch zur iPhone-App „Was bleibt“.${GRUNDVERSION ? " Einlesen kannst du sie dort." : " Der Import ersetzt die aktuellen Daten."} Beim Löschen ist alles endgültig weg.
        <br>Die Daten liegen unverschlüsselt in diesem Browser. Nutze die Web-App nicht an fremden oder geteilten Rechnern, oder lösche dort am Ende alle Daten. Exportiere ab und zu eine Sicherung: Browser können gespeicherte Daten selten besuchter Seiten löschen.
        ${speicherOk ? "" : '<br><b class="warnung">Dieser Browser erlaubt kein Speichern. Die Daten gehen beim Schließen verloren. Exportiere sie vorher.</b>'}</p>
      <h2>Info</h2><div class="karte">
        <button class="zeile zeile-knopf" data-act="datenschutz"><span class="text">Datenschutz</span></button>
        <button class="zeile zeile-knopf" data-act="hinweis"><span class="text">Hinweis zur Rechenhilfe</span></button>
        <a class="zeile" href="../support.html" style="text-decoration:none;color:inherit"><span class="text">Support</span></a>
        <a class="zeile" href="../impressum.html" style="text-decoration:none;color:inherit"><span class="text">Impressum</span></a>
        <div class="zeile"><span class="text">Version</span><span class="betrag mute">${VERSION}</span></div></div></div></div>
      <input type="file" id="importDatei" accept=".json,application/json" hidden>`;
  }

  // ---------------------------------------------------------------- Fenster
  const dlg = $("#dlg");
  function zeigeBlatt(titel, inhalt, opt = {}) {
    dlg.oninput = dlg.onchange = dlg.onclick = null;
    dlg.innerHTML = `<div class="blatt" role="document"><div class="kopf">
        ${opt.abbrechen === false || opt.fertig ? "<span></span>" : '<button class="textknopf" data-zu>Abbrechen</button>'}
        <h1>${esc(titel)}</h1>
        ${opt.fertig ? '<button class="textknopf" data-zu>Fertig</button>' : opt.sichern ? '<button class="textknopf" id="sichern" disabled>Sichern</button>' : "<span></span>"}
      </div>${inhalt}</div>`;
    if (!dlg.open) dlg.showModal();
    const erster = dlg.querySelector("input[type=text],textarea,select");
    if (erster && !matchMedia("(pointer:coarse)").matches) erster.focus();
  }
  function schliesse() { if (dlg.open) dlg.close(); }
  dlg.addEventListener("close", () => { if (!dlg.open) dlg.innerHTML = ""; });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) schliesse(); });

  function bestaetige(titel, text, knopf, tun) {
    zeigeBlatt(titel, `<p>${esc(text)}</p><div class="reihe"><button class="knopf gefahr" id="ja">${esc(knopf)}</button><button class="knopf zweit" data-zu>Abbrechen</button></div>`, { abbrechen: false });
    $("#ja", dlg).onclick = () => { schliesse(); tun(); };
  }

  // --- Auszahlung eintippen
  function dialogAuszahlung() {
    zeigeBlatt("Auszahlung", `<div class="karte"><div class="feldzeile"><label for="az" class="text">Auszahlung pro Monat</label><input type="text" inputmode="decimal" id="az" placeholder="2.480,00" autocomplete="off"></div></div>
      <p class="fuss">Der Betrag, der monatlich auf dein Konto kommt (ohne Urlaubs- oder Weihnachtsgeld).</p>`, { sichern: true });
    const inp = $("#az", dlg), ok = $("#sichern", dlg);
    inp.oninput = () => (ok.disabled = WB.centsAusText(inp.value) == null);
    inp.onkeydown = (e) => { if (e.key === "Enter" && !ok.disabled) ok.click(); };
    ok.onclick = () => {
      const c = WB.centsAusText(inp.value); if (c == null) return;
      const a = H.abrechnung || WB.neueAbrechnung(WB.heute());
      a.auszahlung = WB.manuellesFeld(c); a.regulaereAuszahlungCents = null;
      H.abrechnung = a; sichern(); schliesse(); zeichne(); toast("Gespeichert.");
    };
  }

  // --- Einnahme
  function dialogEinnahme(id) {
    const alt = H.einnahmen.find((e) => e.id === id);
    const e = alt ? { ...alt } : { id: uuid(), name: "", betragCents: 0, rhythmus: 1, aktiv: true };
    zeigeBlatt("Einnahme", `<div class="karte">
      <div class="feldzeile"><label for="en" class="text">Name</label><input type="text" id="en" value="${esc(e.name)}" style="width:60%;text-align:left" autocomplete="off"></div>
      <div class="feldzeile"><label for="eb" class="text">Betrag</label><input type="text" inputmode="decimal" id="eb" value="${e.betragCents > 0 ? WB.eingabeText(e.betragCents) : ""}" placeholder="250,00" autocomplete="off"></div>
      <div class="feldzeile"><label for="er" class="text">Rhythmus</label><select id="er">${WB.RHYTHMEN.map((r) => `<option value="${r}" ${r === e.rhythmus ? "selected" : ""}>${WB.RHYTHMUS_NAME[r]}</option>`).join("")}</select></div>
      <div class="feldzeile"><label for="ea" class="text">Aktiv</label><span class="schalter"><input type="checkbox" id="ea" ${e.aktiv ? "checked" : ""}><span></span></span></div></div>
      ${alt ? '<div style="margin-top:14px"><button class="knopf gefahr voll" id="del">Einnahme löschen</button></div>' : ""}`, { sichern: true });
    const ok = $("#sichern", dlg), pruef = () => (ok.disabled = WB.centsAusText($("#eb", dlg).value) == null || !$("#en", dlg).value.trim());
    dlg.oninput = pruef; pruef();
    ok.onclick = () => {
      e.name = $("#en", dlg).value.trim(); e.betragCents = WB.centsAusText($("#eb", dlg).value); e.rhythmus = Number($("#er", dlg).value); e.aktiv = $("#ea", dlg).checked;
      const i = H.einnahmen.findIndex((x) => x.id === e.id);
      if (i >= 0) H.einnahmen[i] = e; else H.einnahmen.push(e);
      sichern(); schliesse(); zeichne();
    };
    const del = $("#del", dlg);
    if (del) del.onclick = () => { H.einnahmen = H.einnahmen.filter((x) => x.id !== e.id); sichern(); schliesse(); zeichne(); };
  }

  // --- Fixkost
  function dialogFixkost(id, vorschlag) {
    const alt = H.fixkosten.find((f) => f.id === id);
    let f;
    if (alt) f = { ...alt };
    else if (vorschlag) { const v = VORSCHLAEGE.find((x) => x[0] === vorschlag); f = { id: uuid(), name: v[0], kategorie: v[1], betragCents: 0, rhythmus: v[2], aktiv: true, faelligkeitsMonat: v[2] === 1 ? undefined : WB.heute().month }; }
    else f = { id: uuid(), name: "", kategorie: "sonstiges", betragCents: 0, rhythmus: 1, aktiv: true };
    const katFrei = !alt && !vorschlag;   // bei komplett neuem Posten bewusst wählen lassen
    zeigeBlatt(f.name || "Neue Fixkost", `<div class="karte">
      <div class="feldzeile"><label for="fn" class="text">Name</label><input type="text" id="fn" value="${esc(f.name)}" style="width:60%;text-align:left" autocomplete="off"></div>
      <div class="feldzeile"><label for="fk" class="text">Kategorie</label><select id="fk">${katFrei ? '<option value="">Bitte wählen</option>' : ""}${WB.KATEGORIEN.map((k) => `<option value="${k}" ${!katFrei && k === f.kategorie ? "selected" : ""}>${WB.KATEGORIE_NAME[k]}</option>`).join("")}</select></div></div>
      <div class="karte"><div class="feldzeile"><label for="fb" class="text">Betrag pro Zahlung</label><input type="text" inputmode="decimal" id="fb" value="${f.betragCents > 0 ? WB.eingabeText(f.betragCents) : ""}" placeholder="0,00" autocomplete="off"></div>
      <div class="feldzeile"><label for="fr" class="text">Rhythmus</label><select id="fr">${WB.RHYTHMEN.map((r) => `<option value="${r}" ${r === f.rhythmus ? "selected" : ""}>${WB.RHYTHMUS_NAME[r]}</option>`).join("")}</select></div>
      <div class="feldzeile" id="fmz"><label for="fm" class="text">Fällig im Monat</label><select id="fm">${WB.MONATE.map((n, i) => `<option value="${i + 1}" ${(f.faelligkeitsMonat || WB.heute().month) === i + 1 ? "selected" : ""}>${n}</option>`).join("")}</select></div></div>
      <p class="fuss" id="fmo"></p>
      <div class="karte"><div class="feldzeile"><label for="fa" class="text">Aktiv</label><span class="schalter"><input type="checkbox" id="fa" ${f.aktiv ? "checked" : ""}><span></span></span></div></div>
      <p class="fuss">Pausierte Posten zählen nicht in die Rechnung.</p>
      ${alt ? '<div style="margin-top:14px"><button class="knopf gefahr voll" id="del">Fixkost löschen</button></div>' : ""}`, { sichern: true });
    const ok = $("#sichern", dlg);
    const pruef = () => {
      const c = WB.centsAusText($("#fb", dlg).value), r = Number($("#fr", dlg).value);
      $("#fmz", dlg).style.display = r === 1 ? "none" : "";
      $("#fmo", dlg).textContent = c != null && r !== 1 ? `Das sind ${eur(WB.gerundetGeteilt(c * WB.proJahr(r), 12))} pro Monat.` : "";
      ok.disabled = c == null || !$("#fn", dlg).value.trim() || !$("#fk", dlg).value;
    };
    dlg.oninput = pruef; dlg.onchange = pruef; pruef();
    ok.onclick = () => {
      f.name = $("#fn", dlg).value.trim(); f.kategorie = $("#fk", dlg).value; f.betragCents = WB.centsAusText($("#fb", dlg).value);
      f.rhythmus = Number($("#fr", dlg).value); f.aktiv = $("#fa", dlg).checked;
      if (f.rhythmus === 1) delete f.faelligkeitsMonat; else f.faelligkeitsMonat = Number($("#fm", dlg).value);
      const i = H.fixkosten.findIndex((x) => x.id === f.id);
      if (i >= 0) H.fixkosten[i] = f; else H.fixkosten.push(f);
      sichern(); schliesse(); zeichne();
    };
    const del = $("#del", dlg);
    if (del) del.onclick = () => { H.fixkosten = H.fixkosten.filter((x) => x.id !== f.id); sichern(); schliesse(); zeichne(); };
  }

  // --- Lohnzettel einlesen (Text einfügen oder Datei) und prüfen
  function nurApp(anlass, text) {
    zeigeBlatt(anlass, `<div class="text-lang"><p>${text}</p><p>${NUR_APP}</p></div>`, { fertig: true, abbrechen: false });
  }
  function dialogLohnzettel() {
    if (GRUNDVERSION) return nurApp("Lohnzettel einlesen", "Die iPhone-App liest deinen Lohnzettel als Foto oder PDF und erkennt die Werte automatisch. Hier im Browser kannst du die Auszahlung von Hand eintippen.");
    zeigeBlatt("Lohnzettel einlesen", `
      <p class="mute klein">Das Lesen passiert nur in deinem Browser. Der Lohnzettel wird nicht hochgeladen und nicht gespeichert. Gespeichert werden nur die Zahlen, die du danach bestätigst.</p>
      <div class="karte"><div style="padding:14px"><label for="lzdatei"><b>PDF oder Textdatei</b></label>
        <input type="file" id="lzdatei" accept=".pdf,.txt,application/pdf,text/plain" style="margin-top:8px;width:100%"><p class="fuss" id="lzstatus" style="margin:6px 0 0"></p></div></div>
      <h2>Oder Text einfügen</h2>
      <div class="karte"><div style="padding:12px"><textarea id="lztext" placeholder="Text aus deinem Lohnzettel hier einfügen, z. B. aus dem geöffneten PDF kopiert (Zeilen mit Bezeichnung und Betrag)." spellcheck="false"></textarea></div></div>
      <div style="margin:14px 0"><button class="knopf voll" id="lzlos" disabled>Werte erkennen</button></div>
      <p class="fuss">Danach prüfst du jeden erkannten Wert mit deinem Lohnzettel. Die Erkennung kann sich irren. Fotos und Kamera gibt es nur in der iPhone-App.</p>`, {});
    const ta = $("#lztext", dlg), los = $("#lzlos", dlg), st = $("#lzstatus", dlg);
    ta.oninput = () => (los.disabled = !ta.value.trim());
    los.onclick = () => oeffnePruefung(WB.entwurfAlsAbrechnung(WB.leseLohnzettel(ta.value), WB.heute()), true);
    $("#lzdatei", dlg).onchange = async (ev) => {
      const datei = ev.target.files[0]; if (!datei) return;
      const istPdf = /\.pdf$/i.test(datei.name) || datei.type === "application/pdf";
      if (datei.size > (istPdf ? MAX_PDF : MAX_TEXT)) {
        st.textContent = `Die Datei ist zu groß (höchstens ${istPdf ? "20 MB für ein PDF" : "2 MB für eine Textdatei"}). Kopiere den Text aus dem Lohnzettel und füge ihn unten ein.`;
        ev.target.value = ""; return;
      }
      st.textContent = "Wird gelesen …";
      try {
        const text = istPdf ? await pdfText(datei) : await datei.text();
        if (!text.trim()) { st.textContent = "In dieser Datei wurde kein Text gefunden (vielleicht ein Scan). Tippe die Auszahlung ein oder nutze die iPhone-App."; return; }
        ta.value = text; los.disabled = false; st.textContent = "Text gelesen. Bitte „Werte erkennen“ tippen.";
      } catch (e) { st.textContent = e.message || "Die Datei konnte nicht gelesen werden."; }
    };
  }

  const MAX_PDF = 20 * 1024 * 1024, MAX_TEXT = 2 * 1024 * 1024;
  /** PDF-Text mit pdf.js, falls im Ordner pdfjs/ vorhanden (läuft komplett im Browser). */
  let pdfjsLib;
  async function pdfText(datei) {
    if (!pdfjsLib) {
      try {
        pdfjsLib = await import("./pdfjs/pdf.min.mjs");
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("./pdfjs/pdf.worker.min.mjs", location.href).href;
      } catch (e) { throw new Error("Das PDF konnte nicht geladen werden. Kopiere den Text aus dem PDF und füge ihn unten ein, oder tippe die Auszahlung ein."); }
    }
    const pdf = await pdfjsLib.getDocument({ data: await datei.arrayBuffer() }).promise;
    let alles = "";
    for (let s = 1; s <= Math.min(pdf.numPages, 6); s++) {
      const seite = await pdf.getPage(s), vp = seite.getViewport({ scale: 1 }), inh = await seite.getTextContent();
      // pdf.js liefert oft Wortteile einzeln (z. B. bei „fl“). Teile auf gleicher Linie mit kleinem Abstand wieder zusammenfügen.
      const teile = inh.items.filter((i) => i.str && i.str.trim()).map((i) => ({ str: i.str, x0: i.transform[4], x1: i.transform[4] + i.width, y: i.transform[5], h: i.height || 1 }))
        .sort((a, b) => (Math.abs(a.y - b.y) > Math.min(a.h, b.h) * 0.4 ? b.y - a.y : a.x0 - b.x0));
      const gruppen = [];
      for (const t of teile) {
        const g = gruppen[gruppen.length - 1];
        if (g && Math.abs(g.y - t.y) <= Math.min(g.h, t.h) * 0.4 && t.x0 - g.x1 < t.h * 0.25 && t.x0 - g.x1 > -t.h) { g.str += t.str; g.x1 = t.x1; }
        else gruppen.push({ ...t });
      }
      const frag = gruppen.map((g) => ({ text: g.str.trim(), x: g.x0 / vp.width, y: (g.y + g.h / 2) / vp.height, hoehe: g.h / vp.height }));
      alles += WB.baueZeilen(frag) + "\n";
    }
    return alles;
  }

  // --- Prüfformular
  function oeffnePruefung(abrechnung, erkannt) {
    const P = {
      monat: { ...abrechnung.monat }, texte: {}, bestaetigt: new Set(), sonder: abrechnung.enthaeltSonderzahlung,
      regulaer: abrechnung.regulaereAuszahlungCents != null ? WB.eingabeText(abrechnung.regulaereAuszahlungCents) : "",
      sonderJahr: abrechnung.sonderzahlungenJahrCents > 0 ? WB.eingabeText(abrechnung.sonderzahlungenJahrCents) : "",
    };
    for (const f of WB.LOHNFELDER) if (abrechnung[f]) { P.texte[f] = WB.eingabeText(abrechnung[f].cents); if (abrechnung[f].geprueft) P.bestaetigt.add(f); }
    const baue = () => {
      const a = WB.neueAbrechnung({ ...P.monat });
      a.enthaeltSonderzahlung = P.sonder;
      a.regulaereAuszahlungCents = P.sonder ? WB.centsAusText(P.regulaer) : null;
      a.sonderzahlungenJahrCents = WB.centsAusText(P.sonderJahr) || 0;
      for (const f of WB.LOHNFELDER) {
        const c = WB.centsAusText(P.texte[f] || ""); if (c == null) continue;
        const alt = abrechnung[f];
        if (alt && alt.cents === c) a[f] = { ...alt, geprueft: P.bestaetigt.has(f) || alt.herkunft === "manuell" };
        else a[f] = WB.manuellesFeld(c);
      }
      return a;
    };
    const unsicher = (f) => { const w = abrechnung[f]; return w && w.herkunft === "erkannt" && (w.sicherheit || "niedrig") !== "hoch" && !P.bestaetigt.has(f); };
    const zeile = (f) => {
      const w = abrechnung[f];
      return `<div class="feldzeile" data-feld="${f}"><label class="text" for="p_${f}">${WB.LOHNFELD_NAME[f]}${w && w.herkunft === "erkannt" ? `<span class="nebenher klein ${unsicher(f) ? "warnung" : "mute"}" data-status>${unsicher(f) ? "unsicher erkannt" : "erkannt"}</span>` : ""}</label>
        <input type="text" inputmode="decimal" id="p_${f}" value="${esc(P.texte[f] || "")}" placeholder="0,00" autocomplete="off">
        <button type="button" class="haken" data-haken="${f}" aria-pressed="${P.bestaetigt.has(f)}" aria-label="${WB.LOHNFELD_NAME[f]} bestätigen">${svg("haken")}</button></div>`;
    };
    zeigeBlatt("Werte prüfen", `
      ${erkannt ? `<div class="hinweis" style="margin:0 0 10px">${svg("info")}<span>Bitte prüfe jeden Wert mit deinem Lohnzettel. Die Erkennung kann sich irren. Orange markierte Werte sind unsicher.</span></div>` : ""}
      <h2>Abrechnungsmonat</h2><div class="karte"><div class="feldzeile"><label for="pm" class="text">Monat</label>
        <select id="pm">${WB.MONATE.map((n, i) => `<option value="${i + 1}" ${P.monat.month === i + 1 ? "selected" : ""}>${n}</option>`).join("")}</select>
        <input type="text" inputmode="numeric" id="pj" value="${P.monat.year}" style="width:80px" aria-label="Jahr"></div></div>
      <h2>Werte</h2><div class="karte">${WB.LOHNFELDER.map(zeile).join("")}</div>
      <h2>Sonderzahlungen</h2><div class="karte">
        <div class="feldzeile"><label for="ps" class="text">Diese Abrechnung enthält eine Sonderzahlung</label><span class="schalter"><input type="checkbox" id="ps" ${P.sonder ? "checked" : ""}><span></span></span></div>
        <div class="feldzeile" id="preg" style="${P.sonder ? "" : "display:none"}"><label for="pr" class="text">Auszahlung eines normalen Monats</label><input type="text" inputmode="decimal" id="pr" value="${esc(P.regulaer)}" placeholder="0,00"></div>
        <div class="feldzeile"><label for="pjs" class="text">Sonderzahlungen im Jahr (netto, optional)</label><input type="text" inputmode="decimal" id="pjs" value="${esc(P.sonderJahr)}" placeholder="0,00"></div></div>
      <p class="fuss">Urlaubs- oder Weihnachtsgeld verfälscht sonst die Monatszahl. Sie erscheinen nur als Hinweis unter der Zahl.</p>
      <div id="phin"></div><p class="fuss" id="pfuss"></p>
      <div style="margin:14px 0"><button class="knopf voll" id="psave">Speichern</button></div>`, {});
    const save = $("#psave", dlg);
    const neu = () => {
      const a = baue();
      $("#phin", dlg).innerHTML = WB.pruefeAbrechnung(a).map(hinweisHtml).join("");
      const ok = WB.rechnungsAuszahlung(a) != null;
      save.disabled = !ok; $("#pfuss", dlg).textContent = ok ? "" : "Ohne Auszahlungsbetrag kann nicht gerechnet werden.";
      for (const f of WB.LOHNFELDER) {
        const z = dlg.querySelector(`[data-feld="${f}"]`), s = z.querySelector("[data-status]"), h = z.querySelector(".haken");
        h.setAttribute("aria-pressed", P.bestaetigt.has(f));
        if (s) { const u = unsicher(f); s.textContent = u ? "unsicher erkannt" : "erkannt"; s.className = `nebenher klein ${u ? "warnung" : "mute"}`; }
      }
    };
    dlg.oninput = (ev) => {
      const id = ev.target.id;
      if (id.startsWith("p_")) { const f = id.slice(2); P.texte[f] = ev.target.value; P.bestaetigt.add(f); }
      else if (id === "pr") P.regulaer = ev.target.value;
      else if (id === "pjs") P.sonderJahr = ev.target.value;
      else if (id === "pj") { const j = parseInt(ev.target.value, 10); if (j >= 2000 && j <= 2100) P.monat.year = j; }
      neu();
    };
    dlg.onchange = (ev) => {
      if (ev.target.id === "pm") P.monat.month = Number(ev.target.value);
      if (ev.target.id === "ps") { P.sonder = ev.target.checked; $("#preg", dlg).style.display = P.sonder ? "" : "none"; }
      neu();
    };
    dlg.onclick = (ev) => {
      const h = ev.target.closest("[data-haken]");
      if (h) { const f = h.dataset.haken; P.bestaetigt.has(f) ? P.bestaetigt.delete(f) : P.bestaetigt.add(f); neu(); }
      if (ev.target.closest("[data-zu]") || ev.target === dlg) schliesse();
    };
    save.onclick = () => { H.abrechnung = baue(); sichern(); schliesse(); zeichne(); toast("Gespeichert."); };
    neu();
  }

  // --- Export, Import, Löschen
  function exportiere() {
    const text = JSON.stringify(H, null, 2);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.download = "WasBleibt-Export.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast("Export gespeichert (Ordner „Downloads“).");
  }
  async function importiere(datei) {
    if (datei.size > WB.MAX_BYTES) return fehlerDlg("Die Datei ist zu groß für eine Exportdatei von „Was bleibt“.");
    let neu;
    try { neu = WB.leseImport(await datei.text()); } catch (e) { return fehlerDlg(e instanceof WB.ImportFehler ? e.message : "Die Datei konnte nicht gelesen werden."); }
    bestaetige("Aktuelle Daten durch die Datei ersetzen?",
      "Deine aktuellen Daten werden gelöscht und durch den Inhalt der Datei ersetzt. Das lässt sich nicht rückgängig machen. Tipp: Exportiere vorher deinen aktuellen Stand.",
      "Daten ersetzen", () => { H = neu; sichern(); zeichne(); toast("Daten importiert."); });
  }
  function fehlerDlg(t) { zeigeBlatt("Import nicht möglich", `<p>${esc(t)}</p><button class="knopf voll" data-zu>OK</button>`, { abbrechen: false }); }

  const TEXTE = {
    datenschutz: ["Datenschutz", `<div class="text-lang"><p><b>Deine Daten gehören dir.</b></p>
      <p>Die Web-App speichert alles ausschließlich in deinem Browser auf diesem Gerät (lokaler Speicher). Es gibt kein Konto, keine Anmeldung, keine Werbung, kein Tracking und keine Analyse. Die Seite lädt keine Skripte oder Schriften von Dritten.</p>
      ${GRUNDVERSION ? "" : "<p>Lohnzettel: Die Datei wird nur im Arbeitsspeicher deines Browsers gelesen und nicht hochgeladen oder gespeichert. Gespeichert werden nur die Zahlen, die du bestätigst.</p>"}
      <p>Export und Löschen: In „Mehr“ kannst du alle Daten als Datei exportieren oder endgültig löschen. Wenn du die Browserdaten der Seite löschst, sind auch die Daten der Web-App weg.</p>
      <p>Beim Aufruf der Seite verarbeitet der Hosting-Dienst technisch notwendige Verbindungsdaten (zum Beispiel die IP-Adresse), wie bei jeder Webseite. Mehr dazu in der <a href="../datenschutz.html">Datenschutzerklärung</a>.</p></div>`],
    hinweis: ["Rechenhilfe", `<div class="text-lang"><p>„Was bleibt“ ist eine Rechenhilfe. Sie ersetzt keine Finanz-, Steuer- oder Rechtsberatung.</p>
      <p>Die Zahl „Frei verfügbar“ ist nur so genau wie deine Eingaben.${GRUNDVERSION ? "" : " Lohnzettel werden automatisch gelesen, das kann Fehler machen. Prüfe deshalb jeden Wert."} Kosten, die du nicht einträgst, fehlen in der Rechnung.</p>
      <p>Jahres- und Quartalskosten werden auf den Monat umgerechnet (Durchschnitt). In dem Monat, in dem sie fällig sind, wird trotzdem mehr Geld gebraucht. ${GRUNDVERSION ? "Der Bereich „Fällig“ in der iPhone-App" : "Der Reiter „Fällig“"} zeigt dir das.</p></div>`],
  };

  // ---------------------------------------------------------------- Ereignisse
  document.addEventListener("click", (ev) => {
    const t = ev.target;
    const z = t.closest("[data-zu]"); if (z) return schliesse();
    const b = t.closest("[data-tab]"); if (b) return gehe(b.dataset.tab);
    const k = t.closest("[data-kat]");
    if (k) { const id = k.dataset.kat; offen.has(id) ? offen.delete(id) : offen.add(id); const y = scrollY; zeichne(false); scrollTo(0, y); return; }
    // Nur die Schalter, nicht <html data-theme>: Sonst schluckt eine fest gewählte Darstellung jeden weiteren Klick.
    const th = t.closest("button[data-theme]");
    if (th) {
      const w = th.dataset.theme;
      try { w === "system" ? localStorage.removeItem(KEY_THEME) : localStorage.setItem(KEY_THEME, w); } catch (e) {}
      if (w === "system") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = w;
      return zeichne(false);
    }
    const so = t.closest("[data-sort]");
    if (so) { const sp = so.dataset.sort; fixSort = { sp, r: fixSort.sp === sp ? -fixSort.r : 1 }; zeichne(false); const neu = $(`[data-sort="${sp}"]`); if (neu) neu.focus(); return; }
    const fx = t.closest("[data-fix]"); if (fx) return dialogFixkost(fx.dataset.fix === "neu" ? null : fx.dataset.fix);
    const vs = t.closest("[data-vorschlag]"); if (vs) return dialogFixkost(null, vs.dataset.vorschlag);
    const en = t.closest("[data-einnahme]"); if (en) return dialogEinnahme(en.dataset.einnahme === "neu" ? null : en.dataset.einnahme);
    const a = t.closest("[data-act]");
    if (!a) return;
    switch (a.dataset.act) {
      case "detail": return dialogDetail();
      case "lohnzettel": return dialogLohnzettel();
      case "auszahlung": return dialogAuszahlung();
      case "pruefen": return oeffnePruefung(H.abrechnung, false);
      case "export": return exportiere();
      case "import": return GRUNDVERSION ? nurApp("Daten importieren", "Eine Exportdatei wieder einlesen kann die iPhone-App. Exportieren kannst du deine Daten hier jederzeit.") : $("#importDatei").click();
      case "loeschen": return bestaetige("Wirklich alle Daten löschen?", "Lohnabrechnung, Einnahmen und Fixkosten werden unwiderruflich gelöscht.", "Alles löschen",
        () => { H = WB.neuerHaushalt(); try { localStorage.removeItem(KEY); } catch (e) {} zeichne(); toast("Alle Daten gelöscht."); });
      case "datenschutz": case "hinweis": return zeigeBlatt(TEXTE[a.dataset.act][0], TEXTE[a.dataset.act][1], { fertig: true, abbrechen: false });
    }
  });
  document.addEventListener("input", (ev) => {
    if (ev.target.id === "suche") { fixSuche = ev.target.value; const tb = $("#fixbody"); if (tb) tb.innerHTML = fixZeilen(); }
  });
  document.addEventListener("keydown", (ev) => {
    const el = ev.target;
    if (ev.key === "Enter" && el.matches && el.matches("tr[data-fix]")) return dialogFixkost(el.dataset.fix);
    if (dlg.open || ev.metaKey || ev.ctrlKey || ev.altKey || (el.matches && el.matches("input,textarea,select,[contenteditable]"))) return;
    const k = ev.key.toLowerCase();
    if (k >= "1" && k <= "5") gehe(REITER[Number(k) - 1][0]);
    else if (k === "n") { ev.preventDefault(); dialogFixkost(null); }
    else if (k === "l" && !GRUNDVERSION) { ev.preventDefault(); dialogLohnzettel(); }
    else if (k === "/") { if (tab !== "fixkosten") gehe("fixkosten"); const s = $("#suche"); if (s) { ev.preventDefault(); s.focus(); } }
  });
  document.addEventListener("change", (ev) => {
    if (ev.target.id === "spar") { H.einstellungen.sparenZaehltAlsAusgegeben = ev.target.checked; sichern(); }
    if (ev.target.id === "importDatei" && ev.target.files[0]) { importiere(ev.target.files[0]); ev.target.value = ""; }
  });
  addEventListener("hashchange", () => { const id = location.hash.slice(1); if (id !== tab && REITER.some((r) => r[0] === id)) gehe(id); });
  // Beim Zurückkehren in den Tab neu zeichnen (Monatswechsel, Änderungen in einem zweiten Fenster)
  addEventListener("storage", (e) => { if (e.key === KEY) { H = lade(); zeichne(false); } });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !dlg.open) zeichne(false); });

  BREIT.addEventListener("change", () => { if (tab === "fixkosten" && !dlg.open) zeichne(false); });

  zeichne(true);

  // Offline-Fähigkeit: sw.js hält die Dateien der App im Browser vor. Es werden keine Daten gesendet.
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); });
  }
})();
