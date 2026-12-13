/* Was bleibt – Rechenkern für die Web-Version.
   Eins zu eins aus dem Swift-Kern (Core/Sources/WasBleibtCore) übernommen: gleiche Regeln, gleiche Texte,
   gleiche Rundung, ganzzahlige Cent. Die Prüfung gegen dieselben Rechenfälle und Lohnzettel-Beispiele
   steht in tools/pruefe_webkern.js. Läuft im Browser (window.WB) und in Node (module.exports). */
(function (root) {
  "use strict";

  // ---------------------------------------------------------------- Grundlagen

  /** Teilt n durch d und rundet kaufmännisch (halb weg von null). */
  function gerundetGeteilt(n, d) {
    if (n < 0) return -gerundetGeteilt(-n, d);
    const q = Math.floor(n / d), r = n % d;
    return r * 2 >= d ? q + 1 : q;
  }

  const KATEGORIEN = ["wohnen", "mobilitaet", "versicherung", "kommunikation", "abos", "sparen", "sonstiges"];
  const KATEGORIE_NAME = {
    wohnen: "Wohnen", mobilitaet: "Mobilität", versicherung: "Versicherung",
    kommunikation: "Kommunikation", abos: "Abos", sparen: "Sparen", sonstiges: "Sonstiges",
  };
  const RHYTHMEN = [1, 3, 6, 12];
  const RHYTHMUS_NAME = { 1: "monatlich", 3: "vierteljährlich", 6: "halbjährlich", 12: "jährlich" };
  const proJahr = (r) => 12 / r;

  const LOHNFELDER = ["brutto", "lohnsteuer", "soli", "kirchensteuer", "kv", "pv", "rv", "av", "netto", "auszahlung"];
  const LOHNFELD_NAME = {
    brutto: "Brutto", lohnsteuer: "Lohnsteuer", soli: "Solidaritätszuschlag", kirchensteuer: "Kirchensteuer",
    kv: "Krankenversicherung", pv: "Pflegeversicherung", rv: "Rentenversicherung",
    av: "Arbeitslosenversicherung", netto: "Netto", auszahlung: "Auszahlungsbetrag",
  };
  const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

  const ym = (year, month) => ({ year, month: Math.min(Math.max(month, 1), 12) });
  const ymIndex = (m) => m.year * 12 + (m.month - 1);
  const ymKleiner = (a, b) => ymIndex(a) < ymIndex(b);
  function ymPlus(m, n) {
    const i = ymIndex(m) + n;
    const y = i >= 0 ? Math.floor(i / 12) : -Math.floor((-i + 11) / 12);
    return ym(y, i - y * 12 + 1);
  }
  function ymAusText(s) {
    const t = String(s).split("-");
    if (t.length !== 2) return null;
    const y = Number(t[0]), m = Number(t[1]);
    return Number.isInteger(y) && Number.isInteger(m) && m >= 1 && m <= 12 ? ym(y, m) : null;
  }

  function neuerHaushalt() {
    return {
      version: 1, abrechnung: null, einnahmen: [], fixkosten: [],
      einstellungen: { sparenZaehltAlsAusgegeben: true, onboardingGesehen: false },
    };
  }
  function neueAbrechnung(monat) {
    return { monat, enthaeltSonderzahlung: false, regulaereAuszahlungCents: null, sonderzahlungenJahrCents: 0 };
  }
  const manuellesFeld = (cents) => ({ cents, herkunft: "manuell", geprueft: true });
  const rechnungsAuszahlung = (a) => {
    if (a.regulaereAuszahlungCents != null) return a.regulaereAuszahlungCents;
    return a.auszahlung ? a.auszahlung.cents : null;
  };

  // ---------------------------------------------------------------- Eingabe

  /** Liest einen getippten Betrag ("1.234,56", "1234,5", "1234.56", "12 €") in Cent; sonst null. */
  function centsAusText(text) {
    let s = String(text).replace(/€/g, "").replace(/ /g, "").replace(/ /g, "");
    if (!s || s.startsWith("-")) return null;
    const hatKomma = s.includes(","), hatPunkt = s.includes(".");
    if (hatKomma && hatPunkt) {
      const dezimalKomma = s.lastIndexOf(",") > s.lastIndexOf(".");
      s = dezimalKomma ? s.replace(/\./g, "") : s.replace(/,/g, "").replace(/\./g, ",");
    } else if (hatPunkt) {
      const teile = s.split(".");
      const tausender = teile.length > 1 && teile.slice(1).every((t) => t.length === 3) && teile[0].length >= 1 && teile[0].length <= 3;
      s = tausender ? s.replace(/\./g, "") : s.replace(/\./g, ",");
    }
    if (!/^[0-9,]*$/.test(s)) return null;
    const teile = s.split(",");
    if (teile.length > 2) return null;
    const euro = teile[0] === "" ? 0 : Number(teile[0]);
    if (!Number.isSafeInteger(euro)) return null;
    let cent = 0;
    if (teile.length === 2) {
      const n = teile[1];
      if (n.length > 2) return null;
      const c = n === "" ? 0 : Number(n);
      cent = n.length === 1 ? c * 10 : c;
    }
    return euro * 100 + cent;
  }

  // ---------------------------------------------------------------- Plausibilität

  const TOLERANZ = 100;
  const formatiereKurz = (c) => `${Math.floor(c / 100)},${String(c % 100).padStart(2, "0")} €`;

  function pruefeAbrechnung(a) {
    const h = [];
    const auszahlung = a.auszahlung ? a.auszahlung.cents : a.regulaereAuszahlungCents;
    if (auszahlung == null) {
      return [{ schwere: "warnung", text: "Der Auszahlungsbetrag fehlt. Ohne ihn kann nicht gerechnet werden." }];
    }
    if (a.enthaeltSonderzahlung && a.regulaereAuszahlungCents == null) {
      h.push({ schwere: "warnung", text: "Diese Abrechnung enthält eine Sonderzahlung. Trage bitte die Auszahlung eines normalen Monats ein." });
    }
    const abzug = ["lohnsteuer", "soli", "kirchensteuer", "kv", "pv", "rv", "av"];
    const vorhanden = abzug.filter((f) => a[f]).map((f) => a[f].cents);
    if (a.brutto && a.netto) {
      if (vorhanden.length >= 3) {
        const diff = a.brutto.cents - vorhanden.reduce((x, y) => x + y, 0) - a.netto.cents;
        if (Math.abs(diff) > TOLERANZ) {
          h.push({ schwere: "warnung", text: `Brutto minus Abzüge passt nicht zum Netto (Abweichung ${formatiereKurz(Math.abs(diff))}). Bitte Werte prüfen. Sachbezüge oder Zuschläge können die Abweichung erklären.` });
        }
      } else {
        h.push({ schwere: "info", text: "Zu wenige Abzüge erkannt, um Brutto und Netto gegenzurechnen." });
      }
    }
    if (a.brutto && auszahlung > a.brutto.cents) {
      h.push({ schwere: "warnung", text: "Die Auszahlung ist höher als das Brutto. Bitte Werte prüfen." });
    }
    if (a.netto && (a.auszahlung ? a.auszahlung.cents : 0) > a.netto.cents) {
      h.push({ schwere: "info", text: "Die Auszahlung ist höher als das Netto. Das kann bei steuerfreien Zuschlägen stimmen." });
    }
    const offen = LOHNFELDER.filter((f) => {
      const w = a[f];
      return w && !w.geprueft && w.herkunft === "erkannt" && (w.sicherheit || "niedrig") !== "hoch";
    });
    if (offen.length) {
      h.push({ schwere: "warnung", text: `${offen.length} erkannte ${offen.length === 1 ? "Wert ist" : "Werte sind"} noch nicht bestätigt.` });
    }
    return h;
  }

  // ---------------------------------------------------------------- Rechner

  function istAktiv(f, monat, einst) {
    if (!f.aktiv) return false;
    if (f.kategorie === "sparen" && !einst.sparenZaehltAlsAusgegeben) return false;
    if (f.start && ymKleiner(monat, f.start)) return false;
    if (f.ende && ymKleiner(f.ende, monat)) return false;
    return true;
  }

  function berechne(h, monat) {
    const regulaer = h.abrechnung ? rechnungsAuszahlung(h.abrechnung) || 0 : 0;
    const einnahmenJahr = h.einnahmen.filter((e) => e.aktiv).reduce((s, e) => s + e.betragCents * proJahr(e.rhythmus), 0);
    const einkommen = regulaer + gerundetGeteilt(einnahmenJahr, 12);

    const jeKat = {};
    let gesamtJahr = 0;
    for (const f of h.fixkosten) {
      if (!istAktiv(f, monat, h.einstellungen)) continue;
      const j = f.betragCents * proJahr(f.rhythmus);
      jeKat[f.kategorie] = (jeKat[f.kategorie] || 0) + j;
      gesamtJahr += j;
    }
    const fix = gerundetGeteilt(gesamtJahr, 12);
    const kategorien = Object.keys(jeKat).map((k) => {
      const c = gerundetGeteilt(jeKat[k], 12);
      return { kategorie: k, cents: c, anteilBP: einkommen > 0 ? gerundetGeteilt(c * 10000, einkommen) : 0 };
    }).sort((a, b) => (a.cents !== b.cents ? b.cents - a.cents : KATEGORIEN.indexOf(a.kategorie) - KATEGORIEN.indexOf(b.kategorie)));

    const sonderJahr = h.abrechnung ? h.abrechnung.sonderzahlungenJahrCents || 0 : 0;
    const hinweise = h.abrechnung ? pruefeAbrechnung(h.abrechnung) : [];
    if (einkommen <= 0) hinweise.push({ schwere: "info", text: "Noch kein Einkommen erfasst." });
    return {
      einkommenCents: einkommen, fixkostenCents: fix, freiCents: einkommen - fix, kategorien,
      sonderzahlungenJahrCents: sonderJahr, sonderzahlungenProMonatCents: gerundetGeteilt(sonderJahr, 12), hinweise,
      verlaesslich: einkommen > 0 && !hinweise.some((x) => x.schwere === "warnung"),
    };
  }

  function faelligIn(f, monat) {
    if (f.rhythmus === 1 || !f.faelligkeitsMonat || f.faelligkeitsMonat < 1 || f.faelligkeitsMonat > 12) return false;
    const diff = (((monat.month - f.faelligkeitsMonat) % f.rhythmus) + f.rhythmus) % f.rhythmus;
    return diff === 0;
  }
  const faelligkeit = (f, monat) => ({
    fixkostID: f.id, name: f.name, kategorie: f.kategorie, monat, betragCents: f.betragCents,
    rueckstellungProMonatCents: gerundetGeteilt(f.betragCents * proJahr(f.rhythmus), 12),
  });
  const nachName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

  function faelligkeiten(h, monat) {
    return h.fixkosten.filter((f) => istAktiv(f, monat, h.einstellungen) && faelligIn(f, monat)).map((f) => faelligkeit(f, monat)).sort(nachName);
  }
  function naechsteFaelligkeiten(h, ab, horizont = 12) {
    const erg = [];
    for (const f of h.fixkosten) {
      if (f.rhythmus === 1) continue;
      for (let o = 0; o < horizont; o++) {
        const m = ymPlus(ab, o);
        if (istAktiv(f, m, h.einstellungen) && faelligIn(f, m)) { erg.push(faelligkeit(f, m)); break; }
      }
    }
    return erg.sort((a, b) => (ymIndex(a.monat) !== ymIndex(b.monat) ? ymIndex(a.monat) - ymIndex(b.monat) : nachName(a, b)));
  }

  // ---------------------------------------------------------------- Lohnzettel-Parser

  const GLOBAL_AUSSCHLUSS = ["kumul", "bis heute", "laufendes jahr", "ytd", "vorjahr", "jahressumme", "jahreswert"];
  const R = (feld, muster, prio, ausschluss = []) => ({ feld, re: new RegExp(muster), prio, ausschluss });
  const REGELN = [
    R("auszahlung", "auszahlungsbetrag", 3),
    R("auszahlung", "ueberweisungsbetrag", 3),
    R("auszahlung", "auszahlung", 2),
    R("auszahlung", "ueberweisung", 1),
    R("auszahlung", "ueberwiesen", 2),
    R("netto", "netto-?verdienst", 3, ["abzug", "bezug"]),
    R("netto", "netto-?lohn", 3, ["abzug", "bezug"]),
    R("netto", "\\bnetto\\b", 1, ["abzug", "bezug", "zuschlag"]),
    R("brutto", "gesamt-?brutto|brutto\\s+gesamt", 3),
    R("brutto", "brutto-?lohn|brutto-?gehalt", 2, ["steuer", "sv-", "sv "]),
    R("brutto", "\\bbrutto\\b", 1, ["steuer", "sv-", "sv ", "rv-", "kv-", "av-", "pv-", "gv-", "zvk"]),
    R("lohnsteuer", "lohnsteuer", 2, ["klasse", "bescheinigung", "jahr", "kirchen", "-und", " und "]),
    R("lohnsteuer", "\\blst\\b", 1),
    R("lohnsteuer", "^steuer\\*?\\s+\\d", 1),
    R("soli", "solidaritaetszuschlag", 2),
    R("soli", "\\bsolz\\b|\\bsoli\\b|\\bsoliz\\b", 1),
    R("kirchensteuer", "kirchensteuer", 2),
    R("kirchensteuer", "\\bkist\\b|\\bkirchenst\\b", 1),
    R("kv", "krankenversicherung", 2, ["pflege"]),
    R("kv", "\\bkv\\b", 1, ["pv", "brutto"]),
    R("pv", "pflegeversicherung", 2, ["kranken"]),
    R("pv", "\\bpv\\b", 1, ["kv", "brutto", "beruecks", "anteil am"]),
    R("rv", "rentenversicherung", 2),
    R("rv", "\\brv\\b", 1, ["brutto"]),
    R("av", "arbeitslosenversicherung", 2),
    R("av", "\\balv\\b|\\bav\\b", 1, ["brutto"]),
  ];
  const SONDER = /weihnachtsgeld|urlaubsgeld|sonderzahlung|gratifikation|praemie|\bbonus\b|13\.? ?gehalt|sonstige bezuege|sonstiger bezug/;
  const BETRAG = /(?<![\d.,])(\d+(?:\.\d{3})*,\d{2})(-?)(?![\d%])(?!\s?%)/g;
  const MONAT_NUM = /(?<!\d)(\d{1,2})\s*[./ ]\s*(20\d{2})(?!\d)/;
  const MONAT_SCHRAEG = /(?<![\d./,-])(0?[1-9]|1[0-2])\/(20\d{2})(?!\d)/;
  const MONATSNAMEN = ["januar", "februar", "maerz", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "dezember"];

  const normalisiere = (s) => s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
  const ohneKlammern = (s) => s.replace(/\([^)]*\)/g, " ");

  function findeBetraege(zeile) {
    const erg = [];
    for (const m of zeile.matchAll(BETRAG)) {
      const t = m[1].replace(/\./g, "").split(",");
      const b = Number(t[0]) * 100 + Number(t[1]);
      erg.push(m[2] === "-" ? -b : b);
    }
    return erg;
  }
  function passendeRegel(n) {
    return REGELN.find((r) => r.re.test(n) && !r.ausschluss.some((a) => n.includes(a))) || null;
  }
  function hatSonderzahlung(zeile, n) {
    return SONDER.test(n) && findeBetraege(zeile).some((x) => x !== 0);
  }
  function leseMonat(n) {
    if (!(n.includes("abrechnung") || n.includes("monat") || n.includes("zeitraum") || n.includes("entgelt"))) {
      const m = MONAT_SCHRAEG.exec(n);
      return m ? ym(Number(m[2]), Number(m[1])) : null;
    }
    const m = MONAT_NUM.exec(n);
    if (m && Number(m[1]) >= 1 && Number(m[1]) <= 12) return ym(Number(m[2]), Number(m[1]));
    for (let i = 0; i < MONATSNAMEN.length; i++) {
      const r = new RegExp(MONATSNAMEN[i] + "\\s+(20\\d{2})").exec(n);
      if (r) return ym(Number(r[1]), i + 1);
    }
    return null;
  }
  /** Teilt eine Zeile in Abschnitte, wenn zwei Posten nebeneinander stehen. */
  function teileZeile(zeile) {
    const fragmente = zeile.split("  ").map((s) => s.trim()).filter((s) => s.length);
    const gruppen = [];
    let aktuell = null;
    for (const f of fragmente) {
      if (aktuell === null) { aktuell = f; continue; }
      const wertartig = /^\p{N}/u.test(f) || !/\p{L}/u.test(f);
      if (wertartig) { aktuell = aktuell + "  " + f; continue; }
      const hatBetrag = findeBetraege(ohneKlammern(aktuell)).length > 0;
      const altes = passendeRegel(normalisiere(aktuell));
      const neues = passendeRegel(normalisiere(f));
      if (hatBetrag || (neues && (!altes || neues.feld !== altes.feld))) { gruppen.push(aktuell); aktuell = f; }
      else aktuell = aktuell + "  " + f;
    }
    if (aktuell !== null) gruppen.push(aktuell);
    return gruppen;
  }

  /** Liest Beträge aus dem Text einer deutschen Lohnabrechnung. Rät nicht, markiert Unsicheres, lässt Unklares leer. */
  function leseLohnzettel(text) {
    const entwurf = { werte: {}, monat: null, sonderzahlungVermutet: false };
    const zeilen = String(text).split(/\r\n|[\n\r\u2028\u2029\u0085\u000B\u000C]/).filter((s) => s.length);
    const normiert = zeilen.map(normalisiere);
    const spaltenMonatJahr = normiert.some((n) => /\bmonat\b.*\bjahr\b/.test(n));
    const segmente = [];
    normiert.forEach((n, i) => {
      if (!entwurf.monat) entwurf.monat = leseMonat(n);
      if (!entwurf.sonderzahlungVermutet && hatSonderzahlung(zeilen[i], n)) entwurf.sonderzahlungVermutet = true;
      for (const t of teileZeile(zeilen[i])) segmente.push({ text: t, norm: normalisiere(t) });
    });
    const kandidaten = {};
    segmente.forEach((seg, j) => {
      if (GLOBAL_AUSSCHLUSS.some((g) => seg.norm.includes(g))) return;
      const regel = passendeRegel(seg.norm);
      if (!regel) return;
      let betraege = findeBetraege(ohneKlammern(seg.text));
      let quelle = seg.text;
      if (!betraege.length && seg.norm.length <= 45 && j + 1 < segmente.length && !passendeRegel(segmente[j + 1].norm)
          && !GLOBAL_AUSSCHLUSS.some((g) => segmente[j + 1].norm.includes(g))) {
        betraege = findeBetraege(ohneKlammern(segmente[j + 1].text));
        quelle += " " + segmente[j + 1].text;
      }
      if (!betraege.length) return;
      const gewaehlt = spaltenMonatJahr && betraege.length >= 2 ? betraege[0] : betraege[betraege.length - 1];
      (kandidaten[regel.feld] = kandidaten[regel.feld] || []).push({
        cents: Math.abs(gewaehlt), zeile: quelle, prio: regel.prio, anzahl: spaltenMonatJahr ? 1 : betraege.length,
      });
    });
    const bezugListe = kandidaten.netto || kandidaten.auszahlung;
    const nettoBezug = bezugListe ? bezugListe.reduce((b, k) => (k.prio > b.prio ? k : b)).cents : null;
    for (const feld of Object.keys(kandidaten)) {
      let liste = kandidaten[feld];
      if (feld === "brutto" && nettoBezug !== null && nettoBezug > 0) {
        const plausibel = liste.filter((k) => k.cents >= nettoBezug && k.cents <= nettoBezug * 3);
        if (plausibel.length) liste = plausibel;
      }
      const beste = Math.max(...liste.map((k) => k.prio));
      const oben = liste.filter((k) => k.prio === beste);
      const erster = oben[0];
      const konflikt = new Set(oben.map((k) => k.cents)).size > 1;
      const sicherheit = konflikt ? "niedrig" : beste >= 2 ? (erster.anzahl === 1 ? "hoch" : "mittel") : "niedrig";
      entwurf.werte[feld] = { cents: erster.cents, zeile: erster.zeile, sicherheit };
    }
    return entwurf;
  }

  function entwurfAlsAbrechnung(entwurf, monatFallback) {
    const a = neueAbrechnung(entwurf.monat || monatFallback);
    a.enthaeltSonderzahlung = entwurf.sonderzahlungVermutet;
    for (const f of Object.keys(entwurf.werte)) {
      const w = entwurf.werte[f];
      a[f] = { cents: w.cents, herkunft: "erkannt", sicherheit: w.sicherheit, geprueft: false };
    }
    return a;
  }

  /** Fügt Textstücke mit Lage (x, y von unten, Höhe; alles 0…1) zu Zeilen zusammen (für PDF-Seiten). */
  function baueZeilen(fragmente) {
    const sortiert = fragmente.slice().sort((a, b) => b.y - a.y);
    const zeilen = [];
    for (const f of sortiert) {
      const letzte = zeilen[zeilen.length - 1];
      if (letzte && Math.abs(letzte[0].y - f.y) <= Math.max(letzte[0].hoehe, f.hoehe) * 0.5) letzte.push(f);
      else zeilen.push([f]);
    }
    return zeilen.map((z) => z.sort((a, b) => a.x - b.x).map((t) => t.text).join("  ")).join("\n");
  }

  // ---------------------------------------------------------------- Datei-Import (gleiches Format wie die iPhone-App)

  const MAX_BYTES = 2000000, MAX_EINTRAEGE = 1000, MAX_CENTS = 100000000, MAX_NAME = 200;
  class ImportFehler extends Error {}
  const NICHT_LESBAR = "Die Datei ist keine gültige Exportdatei von „Was bleibt“.";

  const istInt = (x) => Number.isInteger(x);
  const istObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  function lesbar(bedingung) { if (!bedingung) throw new ImportFehler(NICHT_LESBAR); }
  function lesMonat(m) {
    lesbar(istObj(m) && istInt(m.year) && istInt(m.month));
    if (m.month < 1 || m.month > 12 || m.year < 1900 || m.year > 2200) throw new ImportFehler(NICHT_LESBAR);
    return { year: m.year, month: m.month };
  }
  function lesFeld(f) {
    lesbar(istObj(f) && istInt(f.cents) && (f.herkunft === "erkannt" || f.herkunft === "manuell") && typeof f.geprueft === "boolean");
    const erg = { cents: f.cents, herkunft: f.herkunft, geprueft: f.geprueft };
    if (f.sicherheit != null) { lesbar(["hoch", "mittel", "niedrig"].includes(f.sicherheit)); erg.sicherheit = f.sicherheit; }
    return erg;
  }
  const UUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

  /** Prüft eine Exportdatei und gibt einen sauberen Haushalt zurück oder wirft ImportFehler. */
  function leseImport(text) {
    if (new TextEncoder().encode(text).length > MAX_BYTES) throw new ImportFehler("Die Datei ist zu groß für eine Exportdatei von „Was bleibt“.");
    let roh;
    try { roh = JSON.parse(text); } catch (e) { throw new ImportFehler(NICHT_LESBAR); }
    lesbar(istObj(roh) && istInt(roh.version) && Array.isArray(roh.einnahmen) && Array.isArray(roh.fixkosten) && istObj(roh.einstellungen));
    lesbar(typeof roh.einstellungen.sparenZaehltAlsAusgegeben === "boolean" && typeof roh.einstellungen.onboardingGesehen === "boolean");
    const h = neuerHaushalt();
    h.version = roh.version;
    h.einstellungen = { sparenZaehltAlsAusgegeben: roh.einstellungen.sparenZaehltAlsAusgegeben, onboardingGesehen: roh.einstellungen.onboardingGesehen };
    h.einnahmen = roh.einnahmen.map((e) => {
      lesbar(istObj(e) && typeof e.id === "string" && UUID.test(e.id) && typeof e.name === "string" && istInt(e.betragCents)
        && RHYTHMEN.includes(e.rhythmus) && typeof e.aktiv === "boolean");
      return { id: e.id, name: e.name, betragCents: e.betragCents, rhythmus: e.rhythmus, aktiv: e.aktiv };
    });
    h.fixkosten = roh.fixkosten.map((f) => {
      lesbar(istObj(f) && typeof f.id === "string" && UUID.test(f.id) && typeof f.name === "string" && KATEGORIEN.includes(f.kategorie)
        && istInt(f.betragCents) && RHYTHMEN.includes(f.rhythmus) && typeof f.aktiv === "boolean");
      const x = { id: f.id, name: f.name, kategorie: f.kategorie, betragCents: f.betragCents, rhythmus: f.rhythmus, aktiv: f.aktiv };
      if (f.start != null) x.start = lesMonat(f.start);
      if (f.ende != null) x.ende = lesMonat(f.ende);
      if (f.faelligkeitsMonat != null) { lesbar(istInt(f.faelligkeitsMonat)); x.faelligkeitsMonat = f.faelligkeitsMonat; }
      return x;
    });
    if (roh.abrechnung != null) {
      const a = roh.abrechnung;
      lesbar(istObj(a) && typeof a.enthaeltSonderzahlung === "boolean" && istInt(a.sonderzahlungenJahrCents));
      const neu = neueAbrechnung(lesMonat(a.monat));
      neu.enthaeltSonderzahlung = a.enthaeltSonderzahlung;
      neu.sonderzahlungenJahrCents = a.sonderzahlungenJahrCents;
      if (a.regulaereAuszahlungCents != null) { lesbar(istInt(a.regulaereAuszahlungCents)); neu.regulaereAuszahlungCents = a.regulaereAuszahlungCents; }
      for (const f of LOHNFELDER) if (a[f] != null) neu[f] = lesFeld(a[f]);
      h.abrechnung = neu;
    }
    pruefeHaushalt(h);
    return h;
  }

  function pruefeHaushalt(h) {
    const ung = (g) => new ImportFehler(`Die Datei enthält ungültige Angaben: ${g}`);
    const kurz = (s) => Array.from(s).slice(0, 30).join("");
    const betrag = (c, wo) => { if (c < 0 || c > MAX_CENTS) throw ung(`Betrag bei ${wo}`); };
    if (h.version < 1) throw ung("Versionsnummer");
    if (h.version > 1) throw new ImportFehler("Die Datei stammt aus einer neueren Version der App. Bitte aktualisiere die App und versuche es erneut.");
    if (h.fixkosten.length > MAX_EINTRAEGE || h.einnahmen.length > MAX_EINTRAEGE) throw ung("zu viele Einträge");
    if (new Set(h.fixkosten.map((f) => f.id.toLowerCase())).size !== h.fixkosten.length
        || new Set(h.einnahmen.map((e) => e.id.toLowerCase())).size !== h.einnahmen.length) throw ung("doppelte Einträge");
    for (const f of h.fixkosten) {
      betrag(f.betragCents, `Fixkost „${kurz(f.name)}“`);
      if (Array.from(f.name).length > MAX_NAME) throw ung("Name zu lang");
      if (f.faelligkeitsMonat != null && (f.faelligkeitsMonat < 1 || f.faelligkeitsMonat > 12)) throw ung("Fälligkeitsmonat");
      if (f.start && f.ende && ymKleiner(f.ende, f.start)) throw ung(`Ende vor Start bei „${kurz(f.name)}“`);
    }
    for (const e of h.einnahmen) {
      betrag(e.betragCents, `Einnahme „${kurz(e.name)}“`);
      if (Array.from(e.name).length > MAX_NAME) throw ung("Name zu lang");
    }
    if (h.abrechnung) {
      for (const f of LOHNFELDER) if (h.abrechnung[f]) betrag(h.abrechnung[f].cents, LOHNFELD_NAME[f]);
      if (h.abrechnung.regulaereAuszahlungCents != null) betrag(h.abrechnung.regulaereAuszahlungCents, "reguläre Auszahlung");
      betrag(h.abrechnung.sonderzahlungenJahrCents, "Sonderzahlungen");
    }
  }

  // ---------------------------------------------------------------- Anzeige

  const nf = typeof Intl !== "undefined" ? {
    cent: new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }),
    ganz: new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }),
  } : null;
  const eur = (c) => nf.cent.format(c / 100);
  const eurGanz = (c) => nf.ganz.format(Math.round(c / 100));
  const eingabeText = (c) => `${Math.floor(c / 100)},${String(c % 100).padStart(2, "0")}`;
  const prozent = (bp) => `${Math.round(bp / 100)} %`;
  const monatsname = (m) => MONATE[m.month - 1];
  const monatUndJahr = (m) => `${monatsname(m)} ${m.year}`;
  const heute = () => { const d = new Date(); return ym(d.getFullYear(), d.getMonth() + 1); };

  const WB = {
    gerundetGeteilt, KATEGORIEN, KATEGORIE_NAME, RHYTHMEN, RHYTHMUS_NAME, proJahr, LOHNFELDER, LOHNFELD_NAME, MONATE,
    ym, ymPlus, ymKleiner, ymAusText, neuerHaushalt, neueAbrechnung, manuellesFeld, rechnungsAuszahlung,
    centsAusText, pruefeAbrechnung, istAktiv, berechne, faelligkeiten, naechsteFaelligkeiten,
    leseLohnzettel, findeBetraege, entwurfAlsAbrechnung, baueZeilen, leseImport, ImportFehler, MAX_BYTES,
    eur, eurGanz, eingabeText, prozent, monatsname, monatUndJahr, heute,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = WB;
  else root.WB = WB;
})(typeof window !== "undefined" ? window : globalThis);
