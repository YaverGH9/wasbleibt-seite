/* „Die Web-App kommt neu“: Wer in der früheren Web-App Daten eingetragen hat, kann sie hier sichern oder löschen.
   Alles geschieht in diesem Browser. Es wird nichts gesendet. Die Schlüssel sind die der früheren Web-App. */
(function () {
  "use strict";
  var KEY = "wasbleibt.haushalt", DEFEKT = KEY + ".defekt", THEMA = "wasbleibt.darstellung";
  var $ = function (id) { return document.getElementById(id); };
  var lage = $("lage"), knoepfe = $("knoepfe"), frage = $("frage"), meldung = $("meldung");

  // Die frühere Web-App soll auch aus dem Zwischenspeicher des Browsers verschwinden.
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then(function (alle) {
      alle.forEach(function (r) { r.update().catch(function () {}); });
    }).catch(function () {});
  }

  // undefined: kein Zugriff auf den Speicher. null: nichts gespeichert.
  function hole(k) { try { return localStorage.getItem(k); } catch (e) { return undefined; } }

  function zeige() {
    // haupt: der Stand, mit dem die Web-App zuletzt gearbeitet hat. aelter: eine Fassung, die sie nicht mehr
    // lesen konnte und deshalb beiseitegelegt hat. Beides kann nebeneinander liegen.
    var haupt = hole(KEY), aelter = hole(DEFEKT), thema = hole(THEMA);
    frage.hidden = true;
    if (haupt === undefined) {
      knoepfe.hidden = true;
      lage.textContent = "Dieser Browser erlaubt keinen Zugriff auf den Speicher der Seite. Deshalb lässt sich hier nichts anzeigen.";
      return;
    }
    $("sichern").hidden = !haupt;
    $("export").hidden = !haupt;
    $("aelter").hidden = !aelter;
    if (haupt || aelter) {
      knoepfe.hidden = false;
      lage.textContent = "In diesem Browser liegen noch Eingaben aus der bisherigen Web-App.";
    } else if (thema) {
      knoepfe.hidden = false;
      lage.textContent = "In diesem Browser liegt aus der bisherigen Web-App nur noch die Einstellung Hell oder Dunkel.";
    } else {
      knoepfe.hidden = true;
      lage.textContent = "In diesem Browser liegen keine Eingaben aus der Web-App.";
    }
  }

  function exportiere(schluessel, name, hinweis) {
    var t = hole(schluessel);
    if (!t) return zeige();
    // Dieselbe Datei wie früher über „Mehr“: der gespeicherte Haushalt, lesbar eingerückt.
    var text = t;
    try { text = JSON.stringify(JSON.parse(t), null, 2); } catch (e) {}
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    meldung.textContent = "Export gestartet. Die Datei liegt meist im Ordner „Downloads“." + (hinweis ? " " + hinweis : "");
  }

  $("export").addEventListener("click", function () { exportiere(KEY, "WasBleibt-Export.json", ""); });
  $("export-aelter").addEventListener("click", function () {
    exportiere(DEFEKT, "WasBleibt-Export-aeltere-Fassung.json", "Diese ältere Fassung kann die App vielleicht nicht einlesen.");
  });

  $("loeschen").addEventListener("click", function () { frage.hidden = false; meldung.textContent = ""; $("nein").focus(); });
  $("nein").addEventListener("click", function () { frage.hidden = true; $("loeschen").focus(); });
  $("ja").addEventListener("click", function () {
    try { localStorage.removeItem(KEY); localStorage.removeItem(DEFEKT); localStorage.removeItem(THEMA); } catch (e) {}
    zeige();
    meldung.textContent = (hole(KEY) || hole(DEFEKT) || hole(THEMA)) ? "Löschen war nicht möglich." : "Alle Daten gelöscht.";
    lage.focus();
  });

  addEventListener("storage", zeige);
  zeige();
})();
