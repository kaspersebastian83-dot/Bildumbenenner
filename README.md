# FotoKit (früher Bildumbenenner)

Projektfotos beschreiben, sortieren und umbenennen – und daraus eine Bilddokumentation als PDF (oder ein ZIP für eine KI) erstellen.

**App öffnen:** https://kaspersebastian83-dot.github.io/Bildumbenenner/ · aktuelle Version **2.28.0** (Änderungen in der App unter der Versionsnummer) · Schritt für Schritt im [Handbuch](https://kaspersebastian83-dot.github.io/aidkit/#app-fotokit)

Schritt ② der Büro-App-Suite **Spektron** (Projektzentrale, LabelKit, FotoKit, PlanKit, BelegKit, SpesenKit; Übersicht im [README der Projektzentrale](https://github.com/kaspersebastian83-dot/Projektzentrale#readme)).

Die Webadresse, die Projektdatei `_Bildumbenenner.json` und die gespeicherten Einstellungen behalten den alten Namen – so funktionieren bestehende Projekte, Lesezeichen und installierte Apps weiter. Die aktuelle Version steht oben links in der blauen Kopfzeile (Klick darauf: Änderungen, Problem melden). Daneben öffnet „? Kurzanleitung“ (oder F1) die Kurzanleitung – auch zum Ausdrucken.

## Neu in 2.28.0 · 31.12.2026 – Feinschliff am PC

Wunsch Dr. S (31.12.2026): fünf Verbesserungen aus der Durchsicht mit der Checkliste „make-interfaces-feel-better“. Projektdatei, Dateinamen und PDF **unverändert**.

- **„Weg“ in der Fotokarte:** Ein zweiter Klick an derselben Stelle (0,5 s, 24 px) zählt nicht, sonst träfe er schon das nächste Foto. Ein Klick woandershin oder eine Taste dazwischen hebt das auf. Alt+X und Leertaste gehalten nehmen nur ein Foto.
- **Nichts rutscht:** `#banner` und `#wahlLeiste` liegen auf der Titelzeile (`.fk-frage`, gleiche Rasterzelle) statt über bzw. in der Leiste. „Rückgängig“ nach Alle/Keine/Umkehren/Nur das Wesentliche bleibt beim Anhaken stehen und stellt den Stand vor dem Klick wieder her; „Doch behalten“ holt die einzelnen Haken zurück. „Weg“ steht auf der Kachel vor dem Dateinamen statt vor der Beschreibung.
- **Enter behält das Getippte:** Einen Vorschlag übernimmt nur noch **Tab**. Ausnahme: „P7“ + Enter wie bisher. Über dem Feld steht „Tab übernimmt“ bzw. „Enter übernimmt“.
- **Reihenfolge:** Sortieren nach Dateiname oder Aufnahmedatum und Ziehen einer Kachel melden sich mit „Rückgängig“; das stellt auch die vorige Sortierung wieder her.
- **Lange Beschreibungen:** Kacheln zeigen den ganzen Text. „Was ist zu sehen?“ ist zweizeilig und wächst bei längerem Text; der Inhalt bleibt eine Zeile.
- Test: `tests/feinschliff-pc-browser.cjs`.

## Neu in 2.27.0 · 31.12.2026 – Feinschliff am Handy (FotoKit Vor Ort 1.11.0)

Wunsch Dr. S (31.12.2026): fünf Verbesserungen aus der Durchsicht mit der Checkliste „make-interfaces-feel-better“. Nur `vorort.html`; Austauschformat und Import **unverändert**, in FotoKit nur der Eintrag unter der Versionsnummer.

- **Löschen:** Die Rückfrage nimmt erst nach 0,7 s ein „Ja“ an, ein Doppeltipp auf 🗑 oder „Projekt vom Handy löschen“ löscht also nichts. Nach dem Löschen eines Fotos steht 20 s lang „Foto n gelöscht · Rückgängig“ da, auch beim Blättern und in der Liste. Bis dahin bleibt das Bild in der IndexedDB. `weg` in der Fotoliste merkt sich den Schlüssel: Geht die App vorher zu, taucht das Foto nicht wieder auf, sondern wird später weggeräumt (frühestens nach 10 Minuten, weil in einem zweiten Tab „Rückgängig“ noch offen sein kann).
- **Neues Foto:** Die Karte steht sofort da, die Knöpfe sind gesperrt (`inert`), bis das Foto gespeichert ist. Kein Tipp landet mehr beim vorigen Foto. Ging das Speichern nicht, ist wieder das vorige Foto bzw. die Liste zu sehen.
- **Lange Beschreibungen:** Ohne zweiten Teil bis zu drei Zeilen in der Liste, die Zeilen bleiben gleich hoch. Die „↺“-Knöpfe haben eine eigene Zeile. Passt ein Text nicht, fällt die Mitte weg, Anfang und Ende bleiben.
- **Probe und Raum:** Die Probe-Knöpfe bleiben an ihrem Platz, solange das Foto offen ist. Ein Doppeltipp (unter 0,5 s) auf Probe-Nr., Geschoss oder Raum nimmt die Wahl nicht wieder weg.
- Test: `tests/feinschliff-browser.cjs`.

## Neu in 2.26.0 · 29.12.2026 – kurze Bewegungen

- **Gespeichert (Wunsch Dr. S):** Die Kachel eines beschriebenen Fotos leuchtet kurz grün auf, sobald man es verlassen hat und seine Angaben in der Projektdatei stehen (`leuchtPruefen` vergleicht mit `P.base`). Schlägt das Speichern fehl, leuchtet nichts.
- **Verschoben:** Kacheln gleiten an ihren neuen Platz (`gleiten`: Ziehen, „Früher“/„Später“, in einen Abschnitt legen, „Rückgängig“).
- **Aussortiert:** Unten neben „2 weg“ steht **„ausblenden“**, anfangs aus. Danach verschwindet ein Foto ohne Haken zur Seite und die anderen rücken nach. Nur Ansicht, wird nicht gemerkt.
- **Technik:** `element.animate` des Browsers, kein Zusatzpaket; bewegt wird nur, was im Bild ist. Sind Animationen in Windows abgeschaltet, gleitet nichts.
- **Unverändert:** Projektdatei und PDF.

## Neu in 2.25.0 · 29.12.2026 – Fotos mit dem Finger sortieren (FotoKit Vor Ort 1.10.0)

- **Handy (Wunsch Dr. S):** „⇅ Sortieren“ über der Fotoliste ist ein eigener Modus, damit Tippen, Wischen und „Mehrere“ in der normalen Liste unverändert bleiben. Gezogen wird am Griff rechts (sechs Punkte) oder mit den Pfeiltasten, nur innerhalb eines Raums. Am Bildschirmrand rollt die Liste mit. Jeder Schritt ist sofort gespeichert, „Rückgängig“ nimmt ihn zurück.
- **„Fotos vom Handy einlesen“:** übernimmt die Reihenfolge je Ordner. Andere Fotos im Ordner (Kamera, AsbestKit) behalten ihre Plätze, die Sortierung steht danach auf „von Hand“. Bisher ordnete FotoKit immer nach Dateiname.
- **Zweite ZIP:** Nur am Handy umsortiert: Häkchen „Reihenfolge der Fotos“ ist gesetzt. Auch in FotoKit umsortiert: kein Häkchen, bewusst wählen. Nur in FotoKit umsortiert: nichts zu tun, die Reihenfolge bleibt. Neue Fotos stehen hinter ihrem Vorgänger vom Handy.
- **Austauschformat unverändert (Fassung 1):** `fotos` steht in der Reihenfolge der Liste, `nr` ist die Nummer der Aufnahme. Sind die `nr` nicht aufsteigend, wurde sortiert. In `_Bildumbenenner.json` kommt je Foto `handy.platz` dazu.
- **Test:** `tests/sortieren-browser.cjs`.

## Neu in 2.23.2 · 29.12.2026 – neue Seite für Fotos ohne Abschnitt

- **Bilddokumentation (Wunsch Dr. S):** Folgt auf einen Abschnitt ein anderer Ordner mit Fotos ohne Abschnitt, beginnen sie im PDF auf einer neuen Seite, statt unter der Überschrift davor zu stehen (`bildSeiten`, gilt auch für die Zahl der Bildseiten). Projektdatei unverändert.

## Neu in 2.23.1 · 29.12.2026 – Fehlersuche

- **Behoben – Abschnitt nach „Weg“:** Fotos, die ihren Abschnitt nur geerbt hatten, verloren ihn nach „Keine“, „Nur das Wesentliche“ oder „Weg“ und standen wieder angehakt „ohne Abschnitt“ vorn, auch nach „Rückgängig“. `abschnitteHalten` trägt ihn jetzt auch bei Weg-Fotos fest ein, wo es nötig ist.
- **Behoben – „Nach Abschnitt“ sortieren:** Geerbt wird nur noch im selben Ordner. „ohne Abschnitt“ zählt nicht als Abschnitt. „Rückgängig“ überschreibt danach eingetragene Abschnitte nicht mehr.
- **Behoben – Aufnahmedatum:** Kamera ohne gestellte Uhr (EXIF `0000:00:00`) ergab 30.11.1899; jetzt gilt das Datum im Dateinamen, sonst das der Datei.
- **Behoben – Ergebnistabelle ohne Bewertung:** Die Erklärung zu „BG“ stand zweimal darunter.
- **Behoben – abgebrochenes Speichern:** Bilddokumentation und „Fotos vom Handy einlesen“ hinterlassen keine leere Datei mehr.
- **Unverändert:** Projektdatei und Aufbau der PDF.

## Neu in 2.23.0 · 29.12.2026 – kürzere Bilddokumentation

- **Bildseiten (Wunsch Dr. S):** Unten neben „Bilddokumentation erstellen“ steht, wie viele Bildseiten die Auswahl ergibt – dieselbe Aufteilung wie im PDF (`bildSeiten`, Einstellung „Bilder pro Seite“ des letzten PDFs). Die Kopfzeile je Ordner nennt, wie viele seiner Fotos in der Doku sind.
- **„Nur das Wesentliche“:** ein Vorschlag nach der Regel „jedes Bild braucht einen Grund“. In der Doku bleiben Übersichtsfotos (Beschreibung nennt „Übersicht“ oder „Gesamtansicht“, wie „Alles dabei?“ in FotoKit Vor Ort), Fotos mit Probe und Fotos mit Markierung vom Handy; alle anderen werden „Weg“. Asbest-Fotos bleiben, wie sie sind. Erkennt FotoKit bei keinem Foto einen Grund, ändert der Knopf nichts. „Rückgängig“ wie bei Alle/Keine/Umkehren.
- **Leertaste im Vollbild:** schaltet „in der Doku“ / Weg wie auf der Kachel. Nach einem Mausklick auf einen Knopf im Vollbild gilt die Tastatur wieder dem Foto.
- **Behoben:** Im Vollbild stand der Haken „Markierung“ bei jedem Foto, auch ohne Markierung.
- **Unverändert:** Projektdatei und PDF. Der Satz „Haken = kommt in die Bilddokumentation“ über den Fotos entfällt, damit der neue Knopf keine zweite Zeile kostet.

## Neu in 2.22.0 · 29.12.2026 – Abschnitte links, mehrere Fotos hineinziehen

- **Leiste „Abschnitte“ (Rückmeldung VD, Entscheidung Dr. S):** Abschnitte wie „1. OG, Wohnung links“ vorab anlegen, umbenennen, leere entfernen. Fotos auf die Leiste, auf „＋ Neuer Abschnitt“ oder auf eine Zwischenzeile im Raster ziehen. Die Leiste ist offen, sobald das Projekt Abschnitte hat; unter 1000 px Breite erst auf Klick.
- **Mehrere Fotos auswählen:** Strg + Klick, Umschalt + Klick, der Kreis auf der Kachel, Strg + A. Gezogen werden alle ausgewählten; ohne Ziehen geht „In Abschnitt …“. Danach „Rückgängig“.
- **Behoben:** Kam das erste Foto eines Abschnitts weg (Ziehen, „Weg“, Früher/Später, Sortieren), rutschten die Fotos, die den Abschnitt nur geerbt hatten, in den davor. FotoKit trägt ihn dann jetzt fest ein. Fotos ohne Abschnitt bleiben in ihrem Ordner vorn.
- **Projektdatei:** Der Abschnitt steht weiter je Foto in `bilder[<Name>].abschnitt`. Neu ist nur die Liste `abschnitte` (von Hand angelegte Namen, damit auch leere stehen bleiben); ältere Fassungen lassen sie stehen, sie macht keine fertige PDF veraltet.
- Test: `tests/abschnitte-leiste-browser.cjs`.

## Neu in 2.21.0 · 29.12.2026 – Anlagenname statt Anlagen-Nr.

- **Ein Name für alles (Wunsch Dr. S):** Der Bericht nennt im Anlagenverzeichnis nur noch den Dateinamen. Darum gibt es im Dialog statt „Anlagen-Nr.“ das Feld „Anlagenname“, vorausgefüllt mit dem Dateinamen (`Bilddokumentation_<Nr>_<JJJJ-MM-TT>`, bei Asbest-Fotos mit `_Asbest`). Genau dieser Name steht auf dem Deckblatt und oben auf jeder Seite – auch mit „ (2)“ oder `_Teil_1_von_2`.
- **Änderbar, keine Pflichtangabe:** Eine Änderung gilt nur für diese eine PDF und wird nicht gemerkt. Namen, unter denen BerichtKit die PDF nicht fände (nicht mit „Bilddokumentation“ am Anfang, fremde Projektnummer), meldet FotoKit und erstellt sie nicht.
- **Bestehende Projekte:** `projekt.anlage` und `projekt.anlageAsbest` bleiben unbenutzt in der Projektdatei stehen; der Dialog macht fertige PDFs nicht veraltet. `bilddoku.anlage` ist ab jetzt leer.
- **ZIP für die KI:** Die Standard-Anweisung nennt `{Anlagenname}` als Dateinamen. In selbst angepassten Anweisungen wird der alte Platzhalter `{Anlage}` zu „Anlage“.
- Tests: `tests/anlagenname-browser.cjs`, dazu Fälle in `bilddoku-deckblatt.cjs` und `asbest-doku-browser.cjs`.

## Neu in 2.20.0 · 28.12.2026 – normale Fotos und Asbest-Fotos getrennt

- **Zwei Bilddokumentationen aus einem Projekt (Wunsch Dr. S):** Auswahl „Alle | Normale Fotos | Asbest-Fotos“ über den Kacheln und „Welche Fotos?“ im Dialog. Jede Doku hat eigene Bildnummern und, wenn gewünscht, eine eigene Anlagen-Nr. Namen: `Bilddokumentation_<Nr>_<JJJJ-MM-TT>.pdf` (normale Fotos, wie bisher) und `…_Asbest.pdf`. „Ohne Asbest“ steht bewusst nirgends – das läse sich wie ein Befund.
- **Erkennung:** Asbestprobe (A-Nummer bzw. `asbestProben` in LabelKit), Dateiname aus AsbestKit, Ordnername mit „Asbest“. Abweichungen von Hand je Foto oder Ordner stehen als `bilder[<Name>].asbest` (true/false) in der Projektdatei.
- **Vermerk für BerichtKit:** `bilddoku.dateien` nennt beide PDFs (normale zuerst), `bilddoku.teile.normal/.asbest` jede einzeln mit Fingerabdruck ihres Inhalts. So bleibt die eine aktuell, wenn sich nur Fotos der anderen geändert haben. Beide als eine Anlage liest BerichtKit ab 1.39.0; ältere Fassungen nehmen nur die erste.
- Tests: `tests/asbest-doku-browser.cjs`, dazu Fälle in `asbest-nummern.cjs`, `bilddoku-stand.cjs`, `bilddoku-deckblatt.cjs`, `unterordner.cjs`.

## Neu in 2.19.2 · 24.12.2026 – AsbestKit-Sicherung mit Aufklebern

- Sicherungen aus AsbestKit mit Aufklebern am Beutel (AsbestKit ab 1.29.0) lassen sich einlesen. An den Fotos und ihren Beschreibungen ändert sich nichts.

## Neu in 2.19.1 · 24.12.2026 – Abschnitt umbenennen und kleine Korrekturen am Handy

- **FotoKit Vor Ort 1.9.1, Abschnitt umbenennen (Wunsch Dr. S):** Wer den Namen eines Abschnitts mit Fotos ändert, sieht „✎ Umbenennen“ und „＋ Neuer Abschnitt“ als zwei gleich große Knöpfe mit einer Zeile, was passiert. Bisher war „Nur umbenennen“ ein kleiner Link. Die Eingabetaste schließt dann nur die Tastatur und legt nichts an.
- **Kleine Korrekturen:** Nach einem Tipp auf „andere“ bei der Probe ist nur noch „andere“ markiert, nicht zugleich „keine“. In der `Liste.txt` der ZIP steht bei einem einzelnen Foto „1 Foto“ statt „1 Fotos“.

## Neu in 2.19.0 · 23.12.2026 – kürzerer Dateiname der Bilddokumentation

- **PDF und ZIP:** `Bilddokumentation_<Projektnummer>_<JJJJ-MM-TT>` statt bisher mit dem Rest des Ordnernamens (Ort, Adresse) dazwischen. Ohne Projektnummer im Ordnernamen steht dort weiter der Ordnername. Datum wie bisher: Erstelldatum, bei mehreren Ortsterminen das Datum des Termins; „ - alle Termine“, „(2)“ und „_Teil_1_von_2“ unverändert.
- **„Bilddokumentation“ bleibt vorn:** Daran erkennen BerichtKit (`anlagen.js`), Projektzentrale und BüroKit die PDF. Dort ist nichts zu ändern; ältere PDFs mit langem Namen werden weiter gefunden und nicht umbenannt.
- Tests: `tests/sortierung-export-browser.cjs`, `tests/ortstermine-browser.cjs` (mit BerichtKits `anlagen.js`).

## Neu in 2.18.0 · 23.12.2026 – zweite ZIP vom selben Ortstermin

- **FotoKit:** Beim Einlesen einer zweiten ZIP derselben Fotoliste stehen am Handy geänderte Beschreibungen, Probe-Nummern und Abschnitte mit altem und neuem Text zum Ankreuzen im Dialog. Nur am Handy geändert: vorgewählt. Auch in FotoKit geändert: nicht vorgewählt. Nur in FotoKit geändert: bleibt, ohne Rückfrage. Dafür merkt sich FotoKit je Foto den zuletzt gelieferten Stand (`bilder[…].handy` in der Projektdatei); bei früher eingelesenen Fotos fehlt er, dann ist nichts vorgewählt. Eine ältere ZIP bietet nichts an.
- **FotoKit Vor Ort 1.9.0:** Beim Löschen einer schon gesicherten Liste merkt sich das Handy die benutzten Probe-Nummern je Projekt. Eine neue Liste zum selben Projekt zählt dahinter weiter (z. B. P5 statt P1). Eine schon benutzte Nummer wird beim Foto und unter „Alles dabei?“ gemeldet, bleibt aber erlaubt. Das gilt nur auf demselben Handy und für Listen, die ab dieser Fassung gelöscht werden.
- Tests: `tests/zweite-zip-browser.cjs`, `tests/alles-dabei.cjs`.

## Neu in 2.17.1 · 22.12.2026 – Wiederhergestellte Fotos unter der richtigen Projekt-Nr. (FotoKit Vor Ort 1.8.1)

- **Fehler:** Foto unter Projekt A, Nummer auf B berichtigt, weiteres Foto unter B. Fehlte später die Fotoliste (localStorage), kamen beide Fotos unter A zurück, weil am Foto nur die Nummer vom Moment der Aufnahme steht.
- **Berichtigung wird doppelt gemerkt:** Die gültige Nummer jeder Liste steht zusätzlich in der IndexedDB `fotokit-vorort-nummern` (`{ uid, nr }`), auch für dazugelegte Fotos. Bei der Wiederherstellung gilt sie. Für Projekte, die vorher berichtigt wurden, trägt die App sie beim nächsten Öffnen nach, solange die Liste noch da ist.
- **Nachfragen statt raten:** Ist die Berichtigung nicht gespeichert und tragen die Fotos verschiedene Nummern, stehen sie ohne Projekt-Nr. in der Liste, und die App fragt „Welche Projekt-Nr. stimmt?“. Die Frage bleibt stehen, bis eine Nummer gewählt ist.
- Austauschformat unverändert. Test: `tests/wiederherstellen-browser.cjs`.

## Neu in 2.17.0 · 22.12.2026 – Eigene Wörter, gemeinsam sichern (FotoKit Vor Ort 1.8.0)

- **Eigene Wörter** (`#wortBlatt`): „＋ Eigene“ bei „Was ist zu sehen?“, später „mehr …“ › „✎ Eigene Wörter“, oder aus der Anleitung. Feld zum Selbstfüllen (Komma oder Strichpunkt trennt mehrere), „↑“ stellt ein Wort nach vorn, „✕“ entfernt es (Beschreibungen bleiben). Gespeichert nur auf dem Handy für alle Projekte: localStorage `fotokit-vorort-woerter` = `["Wort", …]`, höchstens 40 Wörter mit je 40 Zeichen. Die ersten 6 stehen gleich als Knopf da, die übrigen unter „mehr …“. Sie zählen als Schnellwörter (Einzelfoto und „☑ Mehrere“).
- **Weitergeben:** „Wörter teilen“ schickt die Liste als Text (jede Zeile mit „•“), „Wörter einfügen“ liest ihn, auch als Zitat in einer Mail. Vorhandene Wörter bleiben, Doppelte werden übersprungen.
- **Gemeinsam sichern:** Unter „ZIP ↗“ steht, ob in AsbestKit noch etwas ungesichert ist (dieses Projekt zuerst). Der Knopf wechselt dorthin, öffnet die Liste und geht zu „Sichern (ZIP)“. Dazu schreibt jede App ihren Stand in `spektron-vorort` (`stand`), beim Öffnen und wenn sie in den Hintergrund geht. Der Block VORORT-WECHSEL steht weiter gleich in beiden Apps (AsbestKit ab 1.28.0).
- Tests: `tests/woerter-browser.cjs`, `tests/umschalter-browser.cjs` (Sichern-Erinnerung in beide Richtungen).

## Neu in 2.16.0 · 22.12.2026 – Mehrere Fotos auf einmal beschreiben, Raum beim Umschalten (FotoKit Vor Ort 1.7.0)

- **Mehrere Fotos zusammen beschreiben:** erst alles fotografieren, dann „☑ Mehrere“ über der Liste antippen, Fotos ankreuzen (oder „alle“ neben dem Raum) und Raum und Text einmal eingeben. Der Raum ersetzt den bisherigen, der Text kommt zu einer vorhandenen Beschreibung dazu, leer Gelassenes ändert nichts. „Rückgängig“ stellt alles wieder her.
- **Raum mitnehmen:** Beim Umschalten zwischen „Fotos“ und „Asbest“ schlägt die andere App den Raum vor, in dem zuletzt gearbeitet wurde. Nur im selben Projekt, höchstens 12 Stunden alt, eingetragen erst nach Antippen. Braucht AsbestKit ab 1.27.0.
- Austauschformat unverändert.

## Neu in 2.15.0 · 22.12.2026 – Umschalter „Fotos | Asbest“ (FotoKit Vor Ort 1.6.0)

Wunsch Dr. S (22.12.2026): FotoKit Vor Ort und AsbestKit an einem Ort, aber getrennt. Der Umschalter im Kopf wechselt zwischen `vorort.html` und `/asbestkit/` (AsbestKit ab 1.26.0, derselbe Block `VORORT-WECHSEL` in beiden Dateien). Jede App behält ihren Speicher. Gemeinsam ist nur `spektron-vorort` (zuletzt benutzte App, Projekt-Nr. beim Umschalten). Bei verschiedenen Projekten kommt die Frage „Gleiches Projekt?“, nichts wird still übernommen. Das Symbol auf dem Startbildschirm öffnet die zuletzt benutzte App. `scope` im Manifest ist jetzt `/`, sonst zeigt die installierte App nach dem Wechsel eine Adressleiste. Nebenwirkung: Auf Android können Links auf andere Spektron-Apps im Fenster dieser App aufgehen. Am iPhone das Symbol neu anlegen (vorher ZIP sichern, jedes Symbol hat seinen eigenen Speicher). Test: `tests/umschalter-browser.cjs`.

## Neu in 2.14.3 · 22.12.2026 – Android: ZIP speichern statt teilen (FotoKit Vor Ort 1.5.3)

Meldung Dr. S (22.12.2026): Beim Teilen nach OneDrive kam keine ZIP. Ursache: Chrome auf Android teilt über `navigator.share` nur bestimmte Dateitypen, ZIP gehört nicht dazu (Chromium `ShareServiceImpl.java`, `PERMITTED_EXTENSIONS`), auch wenn `canShare()` ja sagt. Einzelne Fotos wären auf 10 je Vorgang begrenzt. Darum gibt es auf Android den Teilen-Knopf nicht mehr, sondern „ZIP auf dem Handy speichern“ und die Schritte zum Hochladen in der OneDrive-App. iPhone unverändert. Test: `tests/zip-sichern-browser.cjs`.

## Neu in 2.14.2 · 22.12.2026 – Eingetippter Raum bleibt stehen (FotoKit Vor Ort 1.5.2)

Meldung Dr. S (22.12.2026): Die Beschriftung beim Raum verschwand nach einem Tipp auf einen Knopf. Nachgestellt im Blatt „Raum wechseln“: Ein Raum-Knopf ersetzte den eingetippten Text ohne Hinweis. Jetzt bleibt Getipptes stehen, solange das Blatt offen ist („links“ + „Küche“ = „Küche links“); das Blatt geht dann nicht von selbst zu. Ein Raum, der schon vorher beim Foto stand, wird wie bisher ganz ersetzt. Test: `tests/handy-vorort-browser.cjs`.

## Neu in 2.14.1 · 22.12.2026 – Geschosse bis 7. OG (FotoKit Vor Ort 1.5.1)

Wunsch Dr. S (22.12.2026): Im Blatt „Raum wechseln“ gibt es zusätzlich 4. OG bis 7. OG (DG war schon da). Von Hand eingetippte Räume wie „5. OG Küche“ werden jetzt ebenfalls als Geschoss + Raum erkannt. Auf kleinen Handys bleibt „Übernehmen“ unten sichtbar. Test: `tests/handy-vorort-browser.cjs`.

## Neu in 2.14.0 · 22.12.2026 – Abschnitte vom Handy, z. B. Wohnungen (FotoKit Vor Ort 1.5.0)

Wunsch Dr. S (22.12.2026): mehrere Wohnungen in einem Projekt. Austauschformat `fotokit-handy` bleibt Fassung 1, neu ist das freiwillige Feld `abschnitt` je Foto; `_Bildumbenenner.json` unverändert (`abschnitt` gab es schon).
- **Handy:** Oben „Abschnitt“ wählen (nächste freie „Whg. n“, Treppenhaus, Keller, Außen, Dachboden) oder eintippen. Gilt für alle folgenden Fotos (`V.abschnitt`), jedes Foto trägt seinen eigenen. Nach einem Wechsel wird der Raum nicht mitgenommen. Am einzelnen Foto änderbar, ganze Abschnitte lassen sich umbenennen. Groß/klein zählt nicht als neuer Abschnitt.
- **Liste** nach Abschnitt und Raum; **„Alles dabei?“** prüft Übersichtsfotos je Abschnitt und Raum und meldet Fotos ohne Abschnitt, sobald es welche gibt. Treppenhaus, Keller, Außen und Dachboden brauchen keinen Raum.
- **FotoKit:** Abschnitt je Foto fest in „Raum / Abschnitt“, nur in leere Felder. Fotos ohne eigenen Abschnitt erben wie immer den des Fotos davor – Vorschau und Meldung nennen sie, ebenso wenn Abschnitte durcheinander liegen („Sortierung …“ › „Nach Abschnitt“).
- Tests: `tests/abschnitte-browser.cjs`, `tests/alles-dabei.cjs`.

## Neu in 2.13.2 · 22.12.2026 – Kamera geht nicht auf (FotoKit Vor Ort 1.4.1)

Meldung Dr. S (22.12.2026): Auf einem Android-Handy passiert beim Antippen von „📷 Foto“ nichts. Nur `vorort.html`; Austauschformat und Import **unverändert**.
- **Warum still:** Hat der Browser keine Kamera-Berechtigung, bricht Chrome für Android `<input capture>` ohne Meldung ab; die Seite bekommt nur `cancel`. Eingebaute Browser anderer Apps (WebView) melden oft gar nichts.
- **Jetzt:** War die Seite nach dem Tipp nie verdeckt (die Kamera also nie offen), öffnet sich „Die Kamera ging nicht auf“ mit dem Weg in die Einstellungen bzw. „In Chrome öffnen“ und dem Ersatzweg „Foto aus der Galerie holen“ (zählt wie ein Kamerafoto, der Raum wird übernommen). Wer in der Kamera nur abbricht, sieht nichts davon. Automatisch nur auf Android; sonst über „Anleitung“ › „Die Kamera geht nicht auf?“.
- Test: `tests/kamera-hilfe-browser.cjs`.

## Neu in 2.13.1 · 22.12.2026 – „Alles dabei?“ vor der Abfahrt (FotoKit Vor Ort 1.4.0)

Wunsch Dr. S (22.12.2026): Ein vergessenes Foto kostet einen zweiten Termin. Nur `vorort.html`; Austauschformat und Import **unverändert**, in FotoKit nur der Eintrag unter der Versionsnummer.
- Beim Sichern („ZIP ↗“) steht über den Knöpfen, was fehlen könnte: **Lücken bei den Probe-Nummern** (je Kürzel zwischen der kleinsten und der größten; „P1, P2“ und „P1–P4“ zählen mit, Kennungen wie „P1.2“ nicht), **Räume ohne Übersichtsfoto** (kein Foto mit „Übersicht“ in der Beschreibung), **Fotos ohne Beschreibung** und **ohne Raum**. Fehlt nichts: „✓ Alles dabei“.
- **Antippen führt zur Stelle:** ‹ › blättert dann nur durch die gemeinten Fotos, „Nächstes Foto“ übernimmt den Raum des gezeigten Fotos, die fehlende Probe-Nr. steht als Vorschlag bereit. „Fertig“ führt zurück zum Sichern, dort wird neu geprüft.
- Nur ein Hinweis, gesperrt wird nichts. Ab vier Räumen stehen die weiteren hinter „n weitere Räume …“, damit „Sichern“ erreichbar bleibt.
- Tests: `tests/alles-dabei.cjs`, `tests/alles-dabei-browser.cjs`.

## Neu in 2.13.0 · 22.12.2026 – Fotos aus AsbestKit und FotoKit Vor Ort zusammenführen

Wunsch Dr. S (22.12.2026): alle Fotos eines Termins an einer Stelle. „Mehr …“ › „📲 Fotos vom Handy einlesen …“ nimmt neben der ZIP aus „FotoKit Vor Ort“ auch die Sicherung aus AsbestKit („Sichern (ZIP)“, ab AsbestKit 1.16.0). AsbestKit, LabelKit und alle Austauschformate **unverändert**.
- **Erkennen** (`handyPlan`): `fotokit-handy.json` → `handyAusVorOrt`, sonst `<Nr>_AsbestKit_Probenahme.json` (Format `asbestkit-probenahme`, Fassung 1) → `handyAusAsbestKit`. Prüfung, Vorschau, Schreiben und „schon da“ (nach Inhalt) sind für beide derselbe Code.
- **Zuordnung:** Die Einheit steht im Dateinamen (`…_<Kennung>_E<Einheit>_Foto_<NN>`). Beschreibung = „Raum, Bauteil“ der Einheit. Hat LabelKit die Probenahme übernommen, kommen Text und Probe-Nr. von dort; maßgeblich ist die LabelKit-Datei, die beim Einlesen neu gelesen wird. Sonst bleibt die Probe-Nr. leer, und die Zeile `#akZeile` (2.9.0) bietet sie später an.
- **Ordner:** `Fotos/Handy TT.MM.JJJJ` nach dem Aufnahmedatum im Foto (EXIF), ohne EXIF nach dem Datum der Probenahme.
- Einheiten ohne Stufe fehlen in der Übergabedatei: Ihre Fotos kommen mit, aber ohne Beschreibung (Hinweis in der Vorschau). ZIP ohne Projekt-Nr. (beide Apps): Warnung statt „passt zum offenen Projekt“.
- Test: `tests/asbestkit-zip-browser.cjs` (CI).

## Neu in 2.12.0 · 21.12.2026 – Markieren im Foto (FotoKit Vor Ort 1.3.0)

Wunsch Dr. S (21.12.2026): die wichtige Stelle gleich vor Ort markieren, so einfach wie möglich. Umgesetzt nach dem freigegebenen Mockup, ohne Werkzeugleiste.

- **Handy:** Foto beim Beschreiben antippen („Markieren“) → Vollbild. Tippen = Kreis, Ziehen = Pfeil (Spitze am Ende), Umfahren = Oval; immer rot mit weißem Rand. Lupe über dem Finger, „Letzte weg“, „Fertig“. Gespeichert wird nach jeder Bewegung.
- **Das Foto bleibt unverändert.** Die Markierung liegt daneben: in der ZIP als Feld `markierung` je Foto (Fassung bleibt 1, ältere FotoKit überlesen es), im Projekt unter `bilder["…"].markierung = { formen, stand, aus }` in `_Bildumbenenner.json` (gehört damit wie `heic`/`termin` zum Bild und wandert beim Umbenennen mit). Koordinaten als Anteil (0…1) des aufrecht gezeigten Fotos.
- **FotoKit** zeichnet sie über Kachel, Fotokarte und Vollbild und in die Kopie für Bilddokumentation (PDF) und ZIP für die KI. „Markierung“ in der Fotokarte bzw. im Vollbild blendet sie je Foto aus; „Bilddokumentation nicht aktuell“ meldet sich wie bei anderen Änderungen.
- **Erneut einlesen:** Fotos, die schon im Projekt sind, bekommen eine neuere Markierung dazu; „ausgeblendet“ bleibt ausgeblendet. Die jüngere ZIP gilt.
- Der Block „MARKIERUNG v1“ (prüfen und zeichnen) steht byte-gleich in `vorort.html` und `index.html` – immer beide ändern (`tests/markierung.cjs`).
- Tests: `tests/markierung.cjs`, `tests/markierung-browser.cjs`.

## Neu in 2.11.2 · 21.12.2026 – FotoKit Vor Ort 1.2.0: eigene Fotoliste je Projekt, Schutz vor Fotoverlust

Wunsch Dr. S (21.12.2026): Bisher gab es auf dem Handy nur eine Liste; wer beim zweiten Termin die Projekt-Nr. änderte, ordnete auch die Fotos vom ersten um. Nur `vorort.html` (1.2.0); Austauschformat `fotokit-handy.json` Fassung 1 und der Import **unverändert**, in FotoKit nur der Eintrag unter der Versionsnummer.
- **Projekte:** Der Knopf mit der Nummer in der Kopfzeile öffnet ein Blatt von unten: neue Nummer eintippen („Anfangen“; gibt es sie schon: „Öffnen“) oder ein Projekt antippen (Anzahl, offene, „gesichert ✓ / nicht gesichert“). „Nummer berichtigen“ für Tippfehler; gibt es die richtige Nummer schon, kommen die Fotos dort dazu. Fotos ohne Nummer sind weiter möglich und werden danach zugeordnet. ZIP, „gesichert“ und Löschen gelten nur für das offene Projekt. `?nr=` öffnet das Projekt, ohne die offene Liste anzutasten.
- **Ablage:** `localStorage` `fotokit-vorort:<uid>` je Projekt, `fotokit-vorort` = `{ fassung: 2, aktiv }`. Die eine Liste aus 1.0.0/1.1.0 wird beim ersten Start übernommen. IndexedDB unverändert (Schlüssel `<uid>#<nr>`, neu mit `projekt`); dazugelegte Fotos behalten ihren Schlüssel (`k` am Listeneintrag), es wird nichts umkopiert. Fotos ohne Listeneintrag kommen beim Start in ihr Projekt zurück.
- **Schutz:** gelber Kasten für ungesicherte Fotos von früheren Tagen (ein Tipp öffnet das Sichern), Hinweis „Noch im Projekt …“, wenn das letzte Foto nicht von heute ist, Warnung am iPhone außerhalb der App vom Startbildschirm (Safari darf Speicher nach 7 Tagen ohne Öffnen löschen). „✓ Bereit für offline“ erst, wenn der Service Worker läuft und die Seite wirklich gespeichert ist.
- Test: `tests/handy-projekte-browser.cjs` (CI), in Chromium auch Kaltstart mit abgeschaltetem Server.

## Neu in 2.11.1 · 18.12.2026 – FotoKit Vor Ort 1.1.0: Layout fürs schnelle Arbeiten am Handy

Wunsch Dr. S (18.12.2026): Layout der Handy-App fürs Arbeiten beim Ortstermin verbessern – schnell fotografieren und benennen, möglichst ohne Tippen. Befund an 1.0.0 (390 × 844): Im Blatt „Foto beschreiben“ nahm das Foto ein Drittel der Höhe, das Beschreibungsfeld begann erst unterhalb des sichtbaren Bereichs; der Raum war je Foto neu zu wählen; die Kamera saß oben, „Als ZIP“ (einmal je Termin) unten am Daumen. Entscheidung: alle drei Bildschirme umbauen. Nur `vorort.html` (jetzt 1.1.0, `VO_VERSION`); in FotoKit selbst nur der Text der Kurzanleitung. Austauschformat `fotokit-handy.json` Fassung 1 und der Import **unverändert** – die Schnell-Wörter stehen als gewöhnlicher Text in `beschreibung`.
- **Liste:** dunkle Kopfzeile mit Projekt-Nr. als kleinem Feld (gelb, solange sie fehlt) und „ZIP ↗“ (gelb, solange nicht gesichert). Unten fest: großer Knopf „📷 Foto“ (68 px hoch), daneben klein „Galerie“. Fotos nach Raum gruppiert, das Neueste oben; Filter „Alle / Offen / Mit Probe“. Gelb = ohne Beschreibung (der Raum allein zählt nicht mehr als beschrieben). Leere Liste: drei Schritte „So geht’s“.
- **Foto beschreiben, ohne Scrollen** (bei 390 × 844 geprüft; bei 667 px Höhe liegt nur die Probe-Zeile ein kurzes Scrollen tiefer): Foto kleiner (antippen = groß, wischen oder ‹ › = blättern). Der **Raum** wird bei Kamera-Fotos vom Foto davor übernommen („wie beim Foto davor“, daneben „ändern“); Galerie-Fotos bekommen keinen geratenen Raum. **„Was ist zu sehen?“**: Schnell-Wörter (`WAS`: Übersicht, Decke, Wand, Boden, Fenster, Tür, Detail; „mehr …“ = `WAS_MEHR`), mehrere möglich, antippen = an/aus; „↺ …“ holt bis zu zwei frühere eigene Beschreibungen. Ergänzung im Feld darunter (Tastatur-Diktat); ein Komma mit Leerzeichen trennt, „1,5 m“ bleibt ganz. **Probe**: „keine“, „P‹n› (nächste)“ (zählt die zuletzt vergebene Nummer weiter, auch „A3“ → „A4“), die zuletzt benutzte, „andere“. Unten „Fertig“ und groß „📷 Nächstes Foto“. Löschen (🗑) fragt nach: erst der zweite Tipp innerhalb von 5 s löscht.
- **Raum wechseln:** Blatt von unten – „Zuletzt“ (ein Tipp), Geschoss, Raum, frei eintippen. Geschoss + Raum gewählt: schließt von selbst. Der Raum gilt für die folgenden Fotos.
- Nicht gebaut: eigene Kamera in der Seite (`getUserMedia`) – volle Fotoauflösung am iPhone ist so nicht gesichert, gewünscht ist die Originalgröße. Es bleibt bei der Kamera des Handys (`capture`).
- Test: `tests/handy-vorort-browser.cjs` auf den neuen Ablauf umgestellt (kein Scrollen bei 390 × 844, Raum übernommen, Schnell-Wörter, nächste Probe-Nr., Wischen, Vergrößern, Löschen mit Rückfrage, Gruppen und Filter der Liste), danach wie bisher ZIP → FotoKit-Import.

## Neu in 2.11.0 · 18.12.2026 – Fotos vom Handy (FotoKit Vor Ort)

Wunsch Dr. S: eine Foto-App fürs Handy wie die Fotos je Einheit in AsbestKit – Foto machen, Beschreibung eingeben, alles als ZIP speichern und in FotoKit einlesen. Entscheidungen 18.12.2026: eigene Seite im FotoKit-Repo, Fotos in Originalgröße, Weg über OneDrive, in FotoKit ein eigener Unterordner in `Fotos`.
- **Handy-App** `vorort.html` (**[auf dem Handy öffnen](https://kaspersebastian83-dot.github.io/Bildumbenenner/vorort.html)**, eigenes Manifest `vorort.webmanifest`, als App installierbar, offline über denselben `sw.js`). Projekt-Nr. (Komma → Punkt, `?nr=` im Link möglich), „📷 Foto aufnehmen“ (Kamera, `capture`), gleich danach die Karte „Foto n beschreiben“: Raum per Chips (Geschoss + Raum, „wie: …“ = Räume der vorigen Fotos) oder frei, Beschreibung (Tastatur-Diktat), optional Probe-Nr.; „📷 Nächstes Foto“. Liste mit Vorschaubild, gelb = ohne Beschreibung. Ablage bis zum Sichern nur auf dem Gerät (Liste `localStorage` `fotokit-vorort`, Fotos IndexedDB `fotokit-vorort`, `navigator.storage.persist()`).
- **„Als ZIP →“**: Die ZIP entsteht schon beim Öffnen (Teilen muss direkt auf den Tipp folgen). „In OneDrive sichern (Teilen)“ bzw. „Nur auf dem Handy speichern“. Name `<Nr>_FotoKit_Handy_<JJJJ-MM-TT>_<HHMM>.zip`, ungepackt, Fotos unverändert in Originalgröße; nie liegt die ganze ZIP auf einmal im Speicher. Inhalt: `Fotos/<Nr>_Handy_<JJJJMMTT>_<HHMM>_<Kennung>_<NN>.jpg`, `fotokit-handy.json`, `Liste.txt`. „Liste leeren“ nur mit Rückfrage (deutlicher, solange nicht gesichert).
- **Austauschformat** `fotokit-handy.json`, Fassung 1: `{ app, art: "fotokit-handy", fassung: 1, version, projektNr, kennung, erstellt, fotos: [{ datei, nr, raum, beschreibung, probe, aufgenommen, markierung }] }` (`markierung` seit 1.3.0, freiwillig). Wird es geändert: `vorort.html` und `index.html` (`HANDY_*`) zusammen anpassen.
- **FotoKit „Mehr …“ › „📲 Fotos vom Handy einlesen …“** (`handyPlan`, `handyDialog`, `handyEinlesen`): ZIP wählen → liest nur das Inhaltsverzeichnis und die Austauschdatei (ungepackt oder „deflate“, Größe und Prüfsumme je Eintrag geprüft). Andere Projekt-Nr. als das offene Projekt: abgelehnt. Vorschau mit Bild, Datei, Beschreibung, Probe und Zielordner. Einlesen schreibt die Fotos nach `Fotos/Handy TT.MM.JJJJ` (je Aufnahmetag; Termin-Frage je Ordner wie seit 2.7.0), liest den Ordner neu ein und trägt „Raum, Beschreibung“ und Probe-Nr. **nur in leere Felder** ein. Liegt ein Foto schon gleich groß dort: nicht noch einmal geschrieben (dieselbe ZIP zweimal); gleicher Name, andere Größe: `…_2.jpg`. Im geschützten Projektmodus aus. Eine AsbestKit-Sicherung wird erkannt und mit Hinweis abgelehnt (seit 2.13.0 eingelesen).
- `sw.js` v22: `vorort.html` wird unter eigenem Namen gemerkt (vorher hätte ein Seitenaufruf unter `index.html` gelegen).
- Test: `tests/handy-vorort-browser.cjs` (CI) – Handy-App in Handygröße → ZIP → FotoKit-Import, erneuter Import, beschädigte und fremde ZIP. Projektdatei-Format unverändert.

## Neu in 2.10.0 · 15.12.2026 – eigene Asbest-Nummern A1, A2 …

LabelKit 5.12.0 kann die Asbestproben eines Projekts in einem eigenen Kreis führen (`asbestNummern: "A"` oben in der Datei). FotoKit liest
sie dann als `A1`, `A2` … (`labelkitProben`, `LK.asbestA`), `normProbe` macht aus „A5“/„Probe A5“ den Schlüssel `A5`, und alle Prüfungen,
die bisher nur `P<n>` kannten (unbekannte/stornierte Nummer, gemerkter LabelKit-Text `probeLabelKit`, Vorschlag, anderer Termin,
Ergebnistabelle), nehmen `A<n>` mit. Eine Bohrkern-ID „A1“ bleibt Bohrkern, solange LabelKit keine A-Nummern hat. Test:
`node tests/asbest-nummern.cjs`. Ohne das Feld alles wie bisher.

## Neu in 2.9.0 · 15.12.2026 – Fotos aus AsbestKit zuordnen

Wunsch Dr. S: In AsbestKit „Vor Ort“ direkt fotografieren, die Fotos sollen automatisch der Probe zugeordnet werden. Entscheidung 15.12.2026: AsbestKit 1.14.0 nimmt die Fotos auf, FotoKit ordnet sie zu.
- **Erkennen:** AsbestKit nennt seine Fotos `<Projekt-Nr>_AsbestKit_<Kennung>_E<Einheit>_Foto_<NN>.jpg` (Kennung = letzte 5 Zeichen der `id` der Übergabedatei). LabelKit merkt sich bei „Aus AsbestKit übernehmen“ je Asbestprobe `asbestKit = {datei, einheit, mp, von}`. FotoKit liest daraus beim Lesen der LabelKit-Datei, welche Proben zu „Kennung + Einheit“ gehören (`LK.ak`); stornierte Proben zählen nicht.
- **Zeile über den Fotos** (`#akZeile`): „📷 n Fotos aus AsbestKit gehören zu den Proben P1, P2 und P3 in LabelKit.“ mit **„Beschreibung und Probe übernehmen“**. Erst der Klick trägt ein: Beschreibung = Raum und Bauteil aus LabelKit (ohne „(Mischprobe 1/3)“), Probe-Nr. = alle Mischproben der Einheit („P2, P3“). Nur leere Felder werden gefüllt, Eingetragenes bleibt; wie sonst merkt sich FotoKit dabei den LabelKit-Text (E2). Wird ein Feld später geleert, erscheint die Zeile wieder. Im geschützten Modus keine Zeile.
- Projektdatei, PDF und ZIP unverändert. Test: `tests/asbestkit-fotos-browser.cjs` (CI).

## Neu in 2.8.0 · 09.12.2026 – Fotos groß ansehen (Vollbild zum Blättern und Zoomen, Kachelgröße)

Wunsch aus dem Büro: Auf den kleinen Kacheln ist nicht alles zu erkennen, der Projektordner war deshalb nebenher offen. Entscheidung Dr. S (09.12.2026): Variante A (Vollbild ausbauen) zusammen mit B (Kachelgröße).
- **Knopf ⛶ auf jeder Kachel** (unten rechts im Bild, `.vb-knopf`; liegt im `.thumb`, `makeThumb` hängt ihn nach dem Bild wieder an). Wählt das Foto und öffnet das Vollbild. Weiter auch per Doppelklick auf die Kachel, Klick auf das Foto der Fotokarte und neu Taste <kbd>V</kbd> auf der Kachel. Der Knopf ist kein eigener Tabstopp und startet kein Ziehen.
- **Vollbild** (`#lightbox`, `role="dialog"`): zeigt immer das gewählte Foto (`S.focus`) und nimmt das schon geladene Vorschaubild der Fotokarte (`S.pvFuer`), liest die Datei also nicht ein zweites Mal. Kopfzeile „Bild n (Foto i von N)“, Beschreibung, Probe, Raum, Dateiname. ‹ › bzw. ←/→ blättern (wie ein Klick auf die Kachel). Zoom per Klick ins Foto (eingepasst → mindestens 100 %, sonst zurück), Mausrad (um den Mauszeiger), +/−, „100 %“ (Taste 1) und „Einpassen“ (Taste 0); bis 400 %, kleine Fotos werden eingepasst nie über 100 % vergrößert. Ziehen verschiebt, zwei Finger zoomen (Touch). „Drehen“ (Taste R) und „in der Doku“ wirken wie in der Fotokarte (bleiben beim Foto, kein Sprung zum nächsten). Esc, „Schließen“ oder Klick neben das eingepasste Foto schließt; der Fokus geht zurück (bzw. auf die Kachel des Fotos). Tab bleibt im Vollbild; Enter, Alt+X und F1 wirken nicht im Hintergrund. Vorher: ein Bild ohne Blättern und Zoom, jeder Klick schloss.
- **Kachelgröße** „Kacheln: Klein · Mittel · Groß“ rechts in der Zeile „In der Doku“ (`#kachelGroesse`): Klein mind. 140 px, Mittel wie bisher, Groß mind. 300 px breit. Nur Ansicht, gemerkt im Browser (`localStorage` `fk-kachelgroesse`), nicht in der Projektdatei.
- **Schärfere Vorschaubilder:** Kacheln werden 640 statt 320 px breit gerechnet (`THUMB_BREITE`).
- Tests: neu `tests/vollbild-browser.cjs` (in CI). `tests/ortstermine-browser.cjs`: Versionsmuster auf 2.8 erweitert; Schritt 6e wählt erst, wenn die Ordnerzeile nach dem Öffnen nicht mehr neu gezeichnet wird (der Test war schon vorher wacklig). Projektdatei, PDF und ZIP unverändert.

## Neu in 2.7.2 · 03.12.2026 – Ortstermin knapp daneben (Fehlersuche Dezember 2026, Lauf 1)

Befunde F1, F8, F10, F12, F13 in `claude/spektron-bugrun-2026-12-1-feld-befunde.md` (Spektron-Projekt), Entscheidungen 1 und 6 (Basti, 03.12.2026).
- **F1 – erst fragen, dann anlegen:** Passt das Datum eines Ordners (Name, sonst Aufnahmedatum) zu keinem Termin, liegt aber ein Termin höchstens `TERMIN_NAH_TAGE` = 3 Tage daneben, steht in der Ordnerzeile „Termin 2 war am 27.11.2026 – gehören die Fotos dazu?“ mit **„Ja, Termin 2“** vorn (hervorgehoben; ordnet nur zu, `ordnerTermine[…].vorschlag: "hand"`, `_Projekt.json` bleibt unberührt) und danach „Neuen Termin am 28.11.2026 anlegen“ (wie bisher „Anlegen“: Kennung nach O13, Liste und Zähler in einem Schreibvorgang). Mehrere nahe Termine: je ein Knopf, der nächste zuerst. Stammt das Datum aus dem echten Aufnahmedatum der Fotos (EXIF, nicht Ordnername oder Dateidatum), ist kein Knopf hervorgehoben – das kann ebenso gut ein eigener Termin sein. Steht im Ordnernamen kein Jahr (z. B. „fotos Ka 02.01“ zu einem Termin am 30.12.), prüft FotoKit für diese Frage auch das Jahr davor und danach. Kein Termin in der Nähe: wie bisher.
- **F8 – Hinweis auf der Kachel:** Ist ein Foto einer LabelKit-Probe zugeordnet, deren Probenahmedatum (JJJJ-MM-TT oder T.M.JJJJ) zu einem anderen Termin gehört als das Foto: „P2 ist vom 18.11.2026 (Termin 1), das Foto gehört zu Termin 2“ – ruhig, keine Sperre, nichts in PDF oder Projektdatei; mehrere Proben vom selben Tag zusammengefasst („P1 und P2 sind vom …“). Nur bei mehr als einem Termin und nur, wenn beide Seiten bekannt sind.
- **Tests:** neu `tests/termin-nah-browser.cjs`; `leiste-browser` liefert das echte Manifest (F10), `sperre-belegt-browser` misst ab Beginn des Speicherns (F12), `n2-speichersicherheit-browser` übergeht ältere, inzwischen aufgeräumte Fassungen (F13). Projektdatei-Format unverändert.

## Neu in 2.7.0 · 26.11.2026 – Fotos bleiben in ihren Unterordnern, mehrere Ortstermine

Plan `claude/fotokit-ortstermine-plan.md` 4.2, Entscheidungen O1–O13 in `claude/fotokit-ortstermine-entscheidungen.md` (Spektron-Projekt). Vorher gemergt und online: Projektzentrale 1.53 (Liste der Ortstermine, Zähler), PlanKit 2.6.3, BerichtKit 1.23.1, GlasKit 1.6.4 (Fotos über den Weg).
- **Unterordner (O2, O3):** FotoKit liest die Fotos direkt in `Fotos` und in jedem Unterordner davon – eine Ebene, Ordner mit „_“ oder „.“ vorn nicht. Schlüssel in `_Bildumbenenner.json`: direkt der Dateiname wie bisher, im Unterordner `Ordner/Datei` (z. B. `"Bilder A/IMG_0001.jpg"`); gleiche Dateinamen in zwei Ordnern sind zwei Einträge. Je Ordner eine Kopfzeile über den Kacheln. Tiefere Ordner: eine Hinweiszeile. Ein Unterordner, der sich gerade nicht lesen lässt, fehlt in der Liste, eine gelbe Zeile nennt ihn, und seine Einträge bleiben in der Projektdatei unangetastet (R2).
- **Die Fotos bleiben, wo sie liegen:** „Dateien umbenennen“ nur für Fotos direkt in `Fotos` (O5; das einmalige Angebot im Dialog erscheint nicht, wenn nichts umzubenennen ist), „doppelt“ nur innerhalb desselben Ordners. „Weg“ im Unterordner ist nur eine Markierung, nie `_aussortiert` (O6). iPhone-Fotos im Unterordner werden dort umgewandelt, das Original kommt nach `<Ordner>/_Originale`; im Nachweis stehen Original, Ablage und Zwischenname mit Weg (O7).
- **„Fotos übernehmen“ entfällt (O11):** Karte, Dialog, Kurzanleitung und das HEIC-Angebot danach. `fotoUebernahmen` bleibt in der Datei und wird nur noch gelesen.
- **Mehrere Ortstermine** (`_Projekt.json`: `ortstermin` = Termin 1 `t1`, weitere in `weitereOrtstermine`, Zähler `ortsterminZaehler`): je Ordner **eine Rückfrage**, nie still – Vorschlag aus dem Datum im Ordnernamen (`TT.MM`, `TT.MM.JJ`, `TT.MM.JJJJ`, `JJJJ-MM-TT`; Jahr aus den Aufnahmedaten, sonst Termin 1), sonst dem häufigsten Aufnahmetag (nur Dateidaten: „unsicher“). „Ja“ oder „anderer …“; passt das Datum zu keinem Termin, legt **„Anlegen“** ihn in `weitereOrtstermine` an – nur den Termin, nie eine Zuordnung zu einer Mitteilung (O9). Kennung nach O13 mit `ortstermine.js`, byte-gleich aus der Projektzentrale (`tests/ortstermine-gleich.cjs`): Zähler + 1, Liste und Zähler in einem `ProjectStore.update` (hat ein anderes Fenster eines der beiden Felder geändert: Widerspruch, nichts überschrieben), ohne Zähler aus allem gerechnet, was eine Kennung nennt. Über den Fotos „Termin 1 · Termin 2 · Alle“, Fotos ohne Termin gelb gestrichelt; Bildnummern je Termin.
- **Bilddokumentation je Termin:** zuerst „Für welchen Termin?“; Deckblatt mit Datum und Bezeichnung; für Termin ≥ 2 wird nichts nach `ortstermin` geschrieben; PDF-Name mit dem Termindatum, „Alle Termine“ mit Erstelldatum und „ - alle Termine“ (O4). Für Termin 1 nehmen Dateiname und die Zeile „Deckblatt: …“ das Datum aus dem Dialog – auch ein eben geändertes, das noch nicht in `_Projekt.json` steht (Deckblatt und Dateiname laufen nicht auseinander). Die Rückfrage „iPhone-Fotos umwandeln“ vor der Doku zählt und wandelt nur die Fotos, die in diese Doku kommen (gezeigte Auswahl, nicht „Weg“) – nicht die anderer Termine. Wird der Termin erst im Dialog gewählt, kommt die Rückfrage beim Erstellen für diesen Termin (nicht noch einmal, wenn dafür schon „Ohne Umwandeln weiter“ gewählt wurde). Die zuletzt erstellte Doku (`bilddoku`) gilt bei mehreren Terminen nur dann als geändert, wenn sich der Bestand ihres Termins ändert; ihr `bestand` nennt weiter alle Fotos. Jede gemerkte Doku vermerkt Datum und Bezeichnung ihres Termins (`bilddokus[…].termin`, „Alle“: `termine`); weichen sie von `_Projekt.json` ab (in der Projektzentrale geändert, auch während FotoKit zu war), gilt **nur die Doku dieses Termins** als geändert – FotoKit zeigt es sofort in der Zeile über den Fotos, in die Datei (`dokuGeaendertJe`, bei der zuletzt erstellten auch `dokuGeaendert`) kommt es mit dem nächsten Speichern. Ändert sich nur das Datum von Termin 1 im Deckblatt, betrifft das nur die Doku von Termin 1. **Termin entfernt** (Kennung nicht mehr in den Projektdaten, auch wenn das Projekt danach wieder nur einen Termin hat): die Doku dieses Termins gilt als geändert und erscheint im Hinweis mit „Termin entfernt“, solange sie die zuletzt erstellte ist (die BerichtKit anhängen würde); ihr Eintrag bleibt unter der Kennung (O12), die PDF bleibt liegen. Wieder ein Termin: `ordnerTermine`, `bilddokus` und `dokuGeaendertJe` bleiben in der Datei, die Kopfzeilen fragen nicht mehr, eine neue Bilddoku fragt nicht nach dem Termin (E5) und wird als Termin 1 gemerkt.
- **Bestand (O8):** schon übernommene Fotos direkt in `Fotos`: Rückfrage je Herkunft aus `fotoUebernahmen`, Termin je Foto (`bilder[…].termin`), nichts wird zurückverschoben. Ein danach (auch mehrmals) umbenanntes Foto findet seine Herkunft über den gemerkten ersten Namen (`bilder[…].original`, umgewandelte iPhone-Fotos über `heic.original`); `fotoUebernahmen` wird nie umgeschrieben. Passt ein Name zu mehreren Übernahmen (oder trägt ein nicht umbenanntes Foto den Namen, den ein umbenanntes schon für sich hat): eigene Gruppe **„Herkunft unbekannt“**, nie still zu einer anderen.
- **Projektdatei** (`format: 1`, `version: "2.7.0"` – ältere FotoKit-Fassungen schreiben sie nicht, R1). Nur bei mehr als einem Termin neu oben: `ordnerTermine` (`{ "<Ordner>": { termin, am, vorschlag } }`, `""` = direkt), `bilddokus` und `dokuGeaendertJe` je Termin (`t1`, `t2`, …, `alle`). `bilddoku`/`dokuGeaendert` bleiben für BerichtKit bis Stufe 4 und meinen die zuletzt erstellte Doku; `bilddoku.bestand` nennt nur Fotos direkt in `Fotos` (Fotos in Unterordnern: `bestandUnterordner`), `bilddoku.termin` den Termin. Zwei Fenster: `ordnerTermine` je Ordner, `bilddokus`/`dokuGeaendertJe` je Termin abgeglichen.
- **Unverändert:** ein Projekt ohne Unterordner und mit einem Termin sieht aus wie in 2.6.0, und seine Projektdatei ist bis auf `version`/`gespeichert` gleich (`tests/ortstermine-browser.cjs` vergleicht mit FotoKit 2.6.0). `mitteilung=` im Link liest FotoKit noch nicht; unbekannte Teile im Link werden übergangen und bleiben erhalten.

## Neu in 2.6.0 · 21.11.2026 – Probe in LabelKit verschoben (Audit Lauf 5)

Plan `claude/spektron-audit-2026-11-5-gesamt-plan.md` (Spektron-Projekt), Befunde E2, E4 (#7/#8/#9), A18 (Lauf 1).
- **LabelKit-Beschreibung beim Zuordnen merken (E2, Entscheidung Basti 21.11.):** Vor der ersten festen Nummer nummeriert LabelKit beim Löschen und Verschieben neu (die Regel bleibt). Ein Foto „P4“ zeigte danach still auf eine andere Probe – nach dem Festlegen war auch die A4-Zeile weg. FotoKit merkt sich jetzt je Foto und Probe den LabelKit-Text (Raum, Beaufschlagung, Oberflächenart), als die Nummer dazukam. Heißt die Probe in LabelKit später anders, steht oben `#lkAndersZeile`, auf der Kachel „⚠ P4 in LabelKit geändert“ und in der Fotokarte „P4 hieß beim Zuordnen „…“, in LabelKit heißt sie jetzt „…““ mit **„✓ Zuordnung stimmt“** (merkt den heutigen Text). Gilt auch nach dem Festlegen. Verglichen wird der ganze LabelKit-Text (nicht der auf 120 Zeichen gekürzte Vorschlag), ohne Leerraum, Groß-/Kleinschreibung und Unicode-Form. FotoKit ändert nie selbst eine Zuordnung; die Bilddoku gilt durch das Merken nicht als geändert.
  - Gemerkt wird nur, wenn die LabelKit-Datei gelesen ist: beim Zuordnen und – für schon zugeordnete Fotos aus älteren Projektdateien – beim Lesen der LabelKit-Datei (nur im Speicher, geht mit dem nächsten Speichern mit; Öffnen schreibt nichts). Was LabelKit verschoben hat, bevor FotoKit die Datei je gelesen hat, ist nicht zu erkennen – dafür bleibt die A4-Zeile.
  - Bohrkern-IDs werden nicht gemerkt (sie kommen aus LabelKit selbst). Ist die Nummer storniert oder unbekannt, gilt der bisherige Hinweis.
- **Projektdatei:** neues **optionales** Feld je Bild `probeLabelKit`, z. B. `"IMG_0001.jpg": {"probe": "P4", "probeLabelKit": {"P4": "EG Küche Heizkörper"}}`. Ältere FotoKit-Fassungen lassen es stehen (F6, unbekannte Felder); ein anders geformtes `probeLabelKit` bleibt unverändert stehen. Sonst ist das Format gleich.
- **Noch ohne Foto (A18):** über den Kacheln „Noch ohne Foto: P2, P5“ – nicht stornierte LabelKit-Proben, denen kein Foto in der Doku zugeordnet ist (Weg-Fotos zählen nicht, Bohrkern-IDs über die LabelKit-Zuordnung, Rückstellproben von Bohrkernen nicht – gleiche Regel wie `bohrkernNummern`). Erst, wenn überhaupt ein Foto einer Probe zugeordnet ist; höchstens 12 Nummern, dann „und n weitere“.
- **Kopien gegen ResultKit (E4):** neu `tests/kopien-resultkit.cjs` – SPEKTRON-SKALEN wörtlich gegen ResultKit `src/skalen-archiv.js`, LABZAHL (`labNumber`, `labQualifier`) und KORROSION-CHLORID v2 mit VdS-Referenz (`vdsSkala`, `chloridEinheit`, `stufeErreicht`, `vdsRegel`) mit festen Eingaben gegen ResultKit `src/bewertung.ts`. Die CI holt ResultKit daneben (gleichnamiger Zweig, sonst `main`; `RESULTKIT_PFLICHT`).
- Tests: neu `tests/probe-labelkit.cjs` (Dateiformat, Zusammenführen, „Doku geändert“), `tests/probe-labelkit-browser.cjs` und `tests/kopien-resultkit.cjs` (alle in CI). `#fProbe` nennt jetzt zwei Hinweise in `aria-describedby` (`fStorno fLkAndersText`) – `tests/storno-proben-browser.cjs` liest beide.

## Neu in 2.5.0 · 20.11.2026 – Audit Feldarbeit (Lauf 1)

Plan `claude/spektron-audit-2026-11-1-feld-plan.md` (Spektron-Projekt), Befunde A1, A4, A9, A11.
- **Hinweis „Nummern noch nicht fest“ (A4):** Hat die LabelKit-Datei Proben, aber keine mit `nrFest`/`storniert`, und ist mindestens ein Foto (nicht „Weg“) einer Probe zugeordnet, zeigt `#nrZeile` unter `#lkZeile`: „⚠ In LabelKit sind noch keine Probennummern fest (keine Etiketten gedruckt, nichts ans Labor übergeben). Wird dort eine Probe gelöscht oder verschoben, zeigen die Zuordnungen hier auf andere Proben.“ Nur Hinweis – keine Sperre, keine Rückfrage vor der Bilddokumentation (Entscheidung Basti 20.11.).
- **Unbekannte Probennummer (A4):** „P<Zahl>“, die in der LabelKit-Datei nicht vorkommt (auch nicht storniert), → Kachel „⚠ P13 nicht in LabelKit“, Fotokarte „⚠ P13 gibt es in LabelKit nicht – bitte die Nummer prüfen …“. Bohrkern-IDs über die LabelKit-Zuordnung; ohne LabelKit-Datei kein Hinweis. Zuordnung bleibt unverändert.
- **„Jetzt einlesen“ bleibt im Projekt (A1):** Der Knopf aus 2.4.0 rief „Fotos neu einlesen“ (`btnReload`) – und das wechselt bewusst zum Projekt, das gerade in Spektron offen ist, sobald einmal „In Spektron arbeitest du gerade an …“ kam. Jetzt ruft er `ordnerNeuEinlesen()` (nur der offene Ordner). „Mehr …“ › „Fotos neu einlesen“ verhält sich wie bisher.
- **Speicherstand (A9):** `recoverySaved` verglich die Reihenfolge auch, wenn nie von Hand sortiert wurde (`order` fehlt in der Projektdatei) – die Fußzeile blieb dann immer bei „Projektspeicherung noch nicht bestätigt“. Ohne gespeicherte Reihenfolge wird sie nicht mehr verglichen; nach dem Speichern steht „Projekt gespeichert; lokale Eingabekopie zusätzlich erhalten.“
- **`project-store.js` (A11):** neuer Node-Test `tests/project-store-gleich.cjs` vergleicht byte-genau mit der Projektzentrale (CI holt sie schon daneben, `PROJEKT_STORE_PFLICHT`). Projektzentrale 1.51.1 übernimmt FotoKits Text „Spektron-Fenster“ – **Projektzentrale zuerst mergen**.
- Tests: neu `tests/feld-audit-browser.cjs` (in CI). Dateiformat `_Bildumbenenner.json` unverändert.

## Neu in 2.4.0 · 17.11.2026 – nach Probe sortieren, Fotos nachreichen

- **Sortierung „nach Probe“** („Mehr …“ › „Sortierung …“): ordnet die Fotos einmalig nach ihrer Probe – numerisch (P2 vor P10), bei mehreren Proben („P3, P4“) zählt die erste, Bohrkern-IDs über die LabelKit-Zuordnung. Fotos ohne Probe kommen ans Ende; gleiche Probe behält ihre Reihenfolge, Weg-Fotos bleiben an ihrem Platz. Danach gilt „von Hand“ (wie nach Abschnitt), mit „Rückgängig“. Eingaben werden nicht verändert.
- **Fotos nachreichen** (Rückmeldung: nach der ersten Bilddokumentation sollten weitere Fotos dazu): Liegen beim Zurückkommen ins Fenster Fotos in `Fotos`, die noch nicht in der Liste sind, meldet FotoKit „n neue Fotos … noch nicht in der Liste“ mit **„Jetzt einlesen“** (dasselbe wie „Mehr …“ › „Fotos neu einlesen“). Nie ohne Klick; verdeckt keine Fehler- oder Info-Meldung und meldet dieselben Fotos nur einmal. Beschreibungen, Proben, Abschnitte und Reihenfolge bleiben, die neuen Fotos kommen ans Ende. Danach die Bilddokumentation neu erstellen – die neue PDF ist die, die BerichtKit als Anlage nimmt. Die Meldung „PDF erstellt“ nennt diesen Weg.
- Dateiformat, Dateinamen und gespeicherte Einstellungen unverändert.

## Neu in 2.3.3 · 13.11.2026 – mehr Platz für die Fotos

- Kopfband oben in der kompakten Form der Spektron-Leiste (56 statt 84 px), Leiste unten 61 statt 85 px, Überschrift, „Fotos übernehmen“ und „In der Doku“ enger. Bei 1440 × 830 px sind 573 statt 470 px Höhe für die Kacheln sichtbar; das Vorschaubild rechts wird auf kleinen Bildschirmen größer.
- Nur Aussehen: Bedienung, Texte, Dateien unverändert. Die gemeinsamen Blöcke (MOSAIK-LEISTE, SPEKTRON-LOOK) sind nicht geändert – FotoKit nutzt die vorhandene Option `kompakt`.

## Neu in 2.3.2 · 13.11.2026 – Speichern hängt nicht mehr still

- Hält ein anderes Spektron-Fenster (Projektzentrale oder ein zweites FotoKit) das Projekt gerade belegt, wartet FotoKit beim Speichern der gemeinsamen Projektdaten (`_Projekt.json`) höchstens 20 s und meldet dann: „Das Projekt ist gerade in einem anderen Spektron-Fenster belegt – bitte das andere Fenster schließen und erneut versuchen.“ Bisher hing das Speichern ohne Meldung (beim Projektwechsel oder „Neu einlesen“ blieb das Fenster gesperrt). Nachzug zu Projektzentrale 1.48.0.
- Dann wird nichts geschrieben. Die Eingaben bleiben im Fenster und gehen mit dem nächsten Speichern mit, das man selbst auslöst – FotoKit schreibt nicht später von allein. Ebenso beim Wiederherstellen einer Projektfassung.

## Neu in 2.3.1 · 12.11.2026 – weniger Arbeitsspeicher beim Umwandeln

- Je iPhone-Foto zwei Web Worker nacheinander: der erste dekodiert nur (Metadaten + Pixel) und gibt die Pixel ohne Kopie zurück; er wird sofort beendet, weil nur so der Arbeitsspeicher des Decoders (WebAssembly) frei wird. Erst dann erstellt ein zweiter Worker, der den Decoder gar nicht lädt, das JPG. Jedes Foto bekommt frische Worker (bisher lief ein Worker für den ganzen Lauf, sein Speicher wuchs mit).
- Gemessen (künstliche Bilder, Chrome 153, Cloud-Rechner): Speicherspitze 48 MP etwa 1,2 → 0,7 GB, 12 MP etwa 0,34 → 0,2 GB (bei 5 Fotos nacheinander 0,48 → 0,2 GB). Dauer je Foto praktisch gleich.
- Unverändert: Reihenfolge je Foto, Nachweis in der Projektdatei, Namen, Qualität 92 %, EXIF/Farbprofil, Texte, Oberfläche, `vendor/libheif-bundle.js`.

## Neu in 2.3.0 · 12.11.2026 – iPhone-Fotos (HEIC) umwandeln

- Liegen HEIC/HEIF-Fotos (iPhone) direkt in `Fotos`, steht über den Fotos **„n iPhone-Fotos umwandeln“** – ebenso direkt nach „Fotos übernehmen“. Vor „Bilddokumentation erstellen …“ fragt FotoKit einmal nach, statt Platzhalter ins PDF zu setzen. Nie ohne Klick; bis dahin zeigt die Kachel „iPhone-Foto – noch nicht umgewandelt“.
- Jedes HEIC wird **ein echtes JPG** mit gleichem Namen (`IMG_0001.HEIC` → `IMG_0001.jpg`, gibt es den Namen schon: `IMG_0001_2.jpg`): volle Auflösung, Qualität 92 %, richtig gedreht. Der EXIF-Block wird vollständig übernommen (Aufnahmedatum, Gerät, GPS), nur „Orientation“ auf 1; das Farbprofil (iPhone: Display P3) kommt mit.
- **Das Original bleibt unverändert** und kommt nach `Fotos/_Originale` – erst nachdem das JPG geschrieben, bytegleich zurückgelesen, als Bild geprüft und die Projektdatei gespeichert ist. Scheitert ein Schritt, entfernt FotoKit sein JPG wieder und das HEIC bleibt liegen; ein unfertiges JPG eines abgebrochenen Laufs (`umb-tmp_heic_…`) räumt das nächste Öffnen weg.
- Beschreibung, Probe, Abschnitt, „Weg“ und Reihenfolge wandern zum JPG. `_Bildumbenenner.json` vermerkt je JPG unter `bilder[…].heic`, woher es stammt: `original`, `ablage`, `sha256` und `bytes` des Originals, `umgewandelt`, `decoder`, `qualitaet`, Maße, `exif`, `farbprofil`, `fotokit`. Ein Bildfeld, das FotoKit ab F6 unverändert mitführt und beim Umbenennen mitnimmt.
- Unangetastet: Live-Photo-Videos (`.MOV`), `.AAE`, HEIC in Unterordnern (auch `_aussortiert`), TIFF; im geschützten Projektmodus wird nichts umgewandelt.
- Decoder: `vendor/libheif-bundle.js` (libheif-js 1.23.5, LGPL-3.0, unverändert, 2 MB), nur beim Umwandeln geladen, im Web Worker `heic-worker.js`; offline über `sw.js` (Cache `v18`). Als lokale Datei geöffnet (ohne Web Worker) sagt FotoKit, dass das Umwandeln nur in der Online-Fassung geht.
- Tests: `tests/heic-umwandeln.cjs` (Node, echter Decoder) und `tests/heic-umwandeln-browser.cjs` mit dem künstlichen Testbild `tests/fixtures/testbild.heic` (`tools/heic-testbild.py`).

## Neu in 1.31.0 · 31.10.2026 – stornierte Proben (Nachzug zu LabelKit 4.49.0 „Proben stornieren“)

- In LabelKit stornierte Proben (`storniert` in `…_Daten.json`) sind keine Proben mehr: FotoKit schlägt sie nicht vor (P7 + Enter, Ergänzung beim Tippen) und ordnet ihnen über Bohrkern-IDs keine Fotos zu (wie Rückstellproben). Ihre Nummer bleibt vergeben – die fortlaufende Nummerierung zählt sie weiter mit.
- Ist ein Foto noch einer stornierten Probe zugeordnet (oder wird die Nummer von Hand eingetippt), zeigt die Zeile den Hinweis „⚠ P7 ist in LabelKit storniert – dieses Foto ist noch P7 zugeordnet. Ordne es einer anderen Probe zu oder sortiere es mit ✕ aus.“; oben in der Zählung steht „⚠ n Fotos bei stornierter Probe“. Aussortierte Fotos bekommen keinen Hinweis.
- **Vor „Bilddokumentation erstellen …“ (PDF) und „ZIP exportieren“** fragt FotoKit nach, solange noch ein nicht aussortiertes Foto einer stornierten Probe zugeordnet ist, z. B. „2 Fotos sind noch P7 zugeordnet – P7 ist in LabelKit storniert. In der Bilddokumentation stehen sie dann weiter unter P7. Trotzdem exportieren?“ – **Abbrechen** (vorgewählt) exportiert nichts und springt zum ersten betroffenen Foto, **Trotzdem exportieren** exportiert unverändert. Auch im geschützten Modus.
- FotoKit ändert dabei nichts von selbst: keine Zuordnung, kein Dateiname, kein Ordner. Die LabelKit-Datei wird weiterhin nur gelesen.
- **„Fotos neu einlesen“** liest jetzt auch die LabelKit-Datei neu. Ist das Storno in LabelKit aufgehoben, wird die Probe wieder vorgeschlagen und der Hinweis verschwindet.

## Neu in 1.30.0 · 30.10.2026 – Deckblatt der Bilddokumentation

- Deckblatt: „zum Untersuchungsbericht …“ statt „zum Gutachten …“.
- Schadendatum leer oder „nicht bekannt“ → die Zeile entfällt.
- Rubrik „Bearbeitung“ statt „Sachverständiger“ (die Person kann im Bericht auch als Messtechniker unterschreiben). Eingabefeld und gespeicherter Name bleiben.
- Probenübersicht: Spalte „Abschnitt“ nur, wenn mindestens eine Probe einen Abschnitt hat.
- Die Standard-KI-Anweisung im ZIP folgt denselben Regeln; selbst angepasste Anweisungen bleiben, wie sie sind.

## Neu in 1.29.0 · 30.10.2026 – Bilddoku als Anlage im Bericht

- **Anlagen-Nr.** ist ohne Eintrag „Anlage 2“ – feste Hausreihenfolge im Bericht: Anlage 1 Prüfbericht(e), 2 Bilddokumentation, 3 Probenplan. Bei zwei Prüfberichten z. B. „Anlage 3“ eintragen; BerichtKit meldet, wenn die Nummer nicht passt.
- `_Bildumbenenner.json` vermerkt oben `bilddoku` (Dateien der zuletzt erstellten PDF, Zeit, Anlagen-Nr.) und `dokuGeaendert` (letzte Änderung an Beschreibungen, Abschnitten, Proben, Drehung, Auswahl, Reihenfolge, Dateinamen oder Projektdaten – Prüfsummen zählen nicht). Liegt `dokuGeaendert` nach dem Erstellen, ist die PDF veraltet: BerichtKit hakt sie dann nicht als Anlage an.
- Zwei Fenster gleichzeitig: Diese beiden Angaben gelten beim Zusammenführen nie als Widerspruch. Bringt das Zusammenführen Doku-Inhalte des anderen Fensters herein (oder fehlen der neuen PDF des anderen eigene), gilt die Doku als geändert – Zeitstempel allein sagen nicht, woraus eine PDF gebaut wurde.
- Neue oder entfernte Fotos (Neu einlesen, „Fotos übernehmen“) machen eine vorher erstellte PDF ebenfalls veraltet (`bilddoku.bestand`).

## Neu in 1.23.0 · 28.10.2026 – deutlich kleinere PDFs

- Jedes Bild wird nur noch so groß gerechnet, wie es im PDF tatsächlich erscheint (Rahmengröße × gewählte Auflösung), statt pauschal auf 2000 px. Kleine Bilder werden nie hochgerechnet.
- Neue Auswahl **„Bildqualität“** im PDF-Dialog: **E-Mail** (150 dpi, JPEG 70 %), **Standard** (220 dpi, JPEG 75 %, voreingestellt), **Detail** (300 dpi, JPEG 80 %, Reserve zum Hineinzoomen).
- Messung mit 20 Fotos in Kameragröße (2 pro Seite): bisher 7,6 MB → E-Mail 0,9 MB · Standard 1,8 MB · Detail 3,8 MB.
- „Bilder verkleinern“ (lange Kante, JPEG-Qualität) steht nur noch im ZIP-Dialog und gilt nur für das ZIP. Originale im Ordner bleiben wie immer unverändert.

## Neu in 1.16.0 · 25.10.2026 – Beschreibungen schneller

- **Vorschlag beim Tippen:** Aus den Beschreibungen dieses Projekts (zuletzt verwendete zuerst) und aus Räumen und Proben in LabelKit. Der ergänzte Rest ist markiert: **Enter** übernimmt und geht zum nächsten Bild (seit 2.28.0 behält Enter nur das Getippte), **Tab** übernimmt und man tippt weiter, Weitertippen ersetzt den Vorschlag, **Esc** verwirft ihn. Wer das Feld ohne Übernahme verlässt, behält nur das Getippte.
- **Probennummer + Enter:** „P7“ tippen → die Beschreibung kommt aus LabelKit (Raum / Ort, Beaufschlagung, Oberflächenart – dieselbe Reihenfolge wie die Laborübergabe an Eurofins; Asbest: Raum, Bauteil / Material), „P7“ wandert ins Feld Probe-Nr. Gilt nur für Proben, die in der neuesten LabelKit-Projektdatei (`Laboraufträge/…_Daten.json`) stehen, und nur, wenn „Probe-Nr. im Namen“ an ist und das Feld Probe-Nr. leer war. Nummerierung wie in LabelKit (PAK → Chlorid → Asbest → Sonstige).
- Die LabelKit-Datei wird beim Öffnen des Projekts im Hintergrund gelesen, nie geschrieben. Abschaltbar unter „Dateibenennung und weitere Einstellungen“ → **„Vorschläge beim Tippen“** (gilt je Browser).

## Neu in 1.9.5 · 21.10.2026

Alle aktiven Bilder erhalten in Listenreihenfolge eine **Dokumentationsnummer ab 1**, auch Bilder ohne Beschreibung. Aussortierte Bilder zählen nicht mit. Liste, Vorschau, PDF, ZIP-Bildverzeichnis, CSV und Fotoreferenzen der Labortabelle verwenden dieselben Nummern. Die Auswahl „nur Bilder mit Beschreibung“ im Export-Dialog ist standardmäßig aus (jeder Export nimmt zuerst alle Bilder mit und merkt sich die Wahl nicht); schaltest du sie ein, behält sie die Listennummern bei und kann deshalb Lücken enthalten. Im PDF steht unter jedem Bild der aktuelle Dateiname.

Die **Dateinummer** beginnt weiterhin bei der eingestellten Startnummer; Stellenzahl, Präfix und die übrigen Benennungsoptionen bleiben erhalten. Sie folgt der Position in der aktiven Liste (Startnummer + Bildnummer − 1). Ohne Beschreibung bleibt der Dateiname unverändert. Beispiel: Bild 3 mit Startnummer 7 erhält die Dateinummer 009 bei drei Stellen, auch wenn Bild 2 keine Beschreibung hat.

Aktueller Dateiname, gegebenenfalls Originalname und geplanter Dateiname sind sichtbar. Sortieren und Aussortieren ändern keine physischen Dateinamen. Stimmen Dateinamen und Plan nicht überein, zeigt FotoKit dies an; erst **„Ausführen“** und **„Jetzt ausführen“** bestätigen die Dateiaktion. Nach dem Umbenennen bleibt die Dokumentationsreihenfolge als manuelle Sortierung erhalten, auch nach erneutem Öffnen. Rückgängig bleibt wie bisher in der laufenden Sitzung verfügbar.

Für die Analyse des bisherigen Verhaltens und den Prüfnachweis siehe [Bildnummerierung 1.9.5](docs/bildnummerierung-1.9.5.md).

## Neu in 1.9.4 · 20.10.2026

Projektzentrale und Spektron-Leiste übergeben Projekte jetzt über #projekt im Fragment. Sonderzeichen bleiben erhalten; alte ?projekt-Links funktionieren weiterhin und werden nach dem Laden bereinigt. Projektwechsel laden auch bereits geöffnete App-Fenster neu; eine Warnung vor ungesicherten Eingaben kann den Wechsel abbrechen.

## Datenschutz in einem Satz

Die App läuft vollständig im Browser auf dem eigenen Rechner. **Fotos, Projektordner, PDFs und Projektdaten werden nicht hochgeladen** – GitHub liefert nur den Programmcode der App aus (dabei sieht GitHub, wie bei jeder Website, die IP-Adresse des Aufrufs). Eine strenge Content Security Policy (`<meta>` in `index.html`) sorgt zusätzlich dafür, dass die Seite weder fremden Code lädt noch Daten an andere Server senden kann (`connect-src 'self'`).

## Voraussetzungen

- **Google Chrome oder Microsoft Edge** (Firefox und Safari unterstützen den Ordnerzugriff nicht).
- Beim ersten Öffnen eines Ordners fragt der Browser nach Schreibzugriff → „Änderungen speichern“ erlauben.
- Nach dem ersten Aufruf funktioniert die App **auch offline**. Über das Browser-Menü → „App installieren“ bekommt sie ein eigenes Fenster und Symbol.

## Ablauf

1. **Projekt öffnen …** (oder den Ordner hineinziehen) – oder das Projekt in der [Projektzentrale](https://kaspersebastian83-dot.github.io/Projektzentrale/) anklicken: „Fotos bearbeiten“ öffnet direkt den Ordner `Fotos`. Wird ein ganzer Projektordner gewählt (`26.0123 Köln`), arbeitet die App ebenfalls in dessen `Fotos`. Wird nur `Fotos` gewählt, findet die App das Projekt über den Archivordner der Projektzentrale – sonst oben „Projekt zuordnen …“ (ab 1.8). Neue Fotos wie bisher in diesen Ordner kopieren – auch nach einer schon erstellten Bilddokumentation. Beim Zurückkommen ins Fenster meldet FotoKit sie mit **„Jetzt einlesen“** (ab 2.4.0; sonst „Mehr …“ › „Fotos neu einlesen“).
2. Pro Bild **Beschreibung** eingeben, optional **Abschnitt** (z. B. „Küche“ – gilt für die folgenden Bilder mit) und **Probe-Nr.** (z. B. „P1“). `Enter` springt zum nächsten Bild.
3. Unbrauchbare Bilder **aussortieren** (`Alt+X`), Reihenfolge per **Drag & Drop** oder Sortierung **„nach Abschnitt (Begehung)“** (Abschnitte in der Reihenfolge ihres ersten Vorkommens, Bildnummern passen sich an) oder **„nach Probe“** (ab 2.4.0), schiefe Bilder **drehen** (`Alt+R`).
4. **Projektdaten** eintragen (Projektnummer, Anlage, Objekt, Schadenereignis, Ortstermin …) – aus der Projektzentrale vorbelegt, Auftraggeber und Schaden-Nr. werden zur Ansicht angezeigt.
5. **Bilddokumentation erstellen …** öffnet die bisherigen PDF-Optionen (Deckblatt, 2 Bilder pro Seite, Probenahmestellen-Tabelle, Aufteilung in Dateien ≤ 14 MB). **Umbenennen** bleibt eine eigene Aktion für Originaldateien; **ZIP exportieren** erzeugt Bilder + Anweisung für eine KI + Prüfsummen. Dateiname: `Bilddokumentation_<Projektnummer>_<Ort>_<JJJJ-MM-TT>.pdf` (Teile `…_Teil_1_von_2.pdf`, ZIP gleich); gibt es die Datei schon, wird `(2)` angehängt statt überschrieben.

Die bisherigen Benennungsoptionen liegen unter **„Dateibenennung und weitere Einstellungen“**. Der Bereich startet eingeklappt und lässt sich per Klick, Enter oder Leertaste öffnen. Alle Werte bleiben beim Ein-/Ausklappen erhalten; die Dateinamen-Vorschau bleibt sichtbar. Die Ergebnistabelle steht zusammen mit PDF und ZIP in der Exportgruppe. Bildliste und Vorschau bleiben unverändert.

## Leiste mit Projekt und Arbeitsschritten (ab 1.7)

Oben steht dieselbe schmale Leiste wie in LabelKit, PlanKit und BelegKit: das geöffnete Projekt mit Wechsel zu den zuletzt geöffneten, die vier Arbeitsschritte (LabelKit, FotoKit, PlanKit, BelegKit) mit Haken bei erledigten Schritten und „Weiter: …“ zum nächsten offenen Schritt im selben Projekt. Die Leiste liest den Projektordner nur und schreibt nie hinein. Projektdaten aus `_Projekt.json` werden beim Zurückkehren ins Fenster neu gelesen (ab 1.6.3), damit Änderungen aus der Projektzentrale auch in PDF und ZIP landen.

## Eindeutiger Projektkontext (ab 1.9.3)

Nach einem erfolgreichen Öffnen oder Wechsel verwenden FotoKit, die Spektron-Leiste und der URL-Parameter `projekt` denselben tatsächlich geöffneten Projektordner. Andere URL-Parameter und der Anker bleiben erhalten; die Aktualisierung lädt die Seite nicht neu. Ein Projekt aus der Projektzentrale wird erst nach erfolgreichem Öffnen als aktives Projekt in der Leiste angezeigt.

Während ausstehende Änderungen gespeichert oder die neuen Fotos gelesen werden, bleibt die bisherige Projektanzeige bestehen. Schlägt die Speicherung oder das Öffnen fehl, bleiben das bisherige Projekt, seine Eingaben und seine Zuordnung erhalten. Die Speicherabsicherung aus 1.8.2 und der geschützte Projektmodus aus 1.8.3 gelten weiterhin.

Bei einem nicht zuordenbaren **Fotos**-Ordner verschwindet die alte aktive Projektkennung aus Leiste und URL. FotoKit zeigt **Projekt unbekannt** und bietet weiterhin **Projekt zuordnen …**. Nach erfolgreicher Zuordnung stimmen die Anzeigen wieder überein; Beschreibungen und weitere Bildinformationen bleiben erhalten. Eine Zuordnung nur aus einem alten URL-Parameter oder aus manuell eingetragenen Projektdaten wird nicht erfunden.

Zum erneuten Öffnen über die URL benötigen die Apps wie bisher den passenden Projektordner im gemeinsamen Archiv und dessen Zugriffsberechtigung. Ein manuell außerhalb des Archivs geöffnetes Projekt wird dadurch nicht ins Archiv kopiert.

## Ergebnistabelle für das Gutachten

„Ergebnistabelle …“ nimmt im Projekt die in **ResultKit** geprüften und übernommenen Laborergebnisse (`Laborergebnisse/_Ergebnisse.json`, ab 1.19) – alle geltenden Prüfberichte in einer Tabelle; Prüfberichte werden nur in ResultKit importiert. Ohne Projektordner liest sie wie bisher den **XML-Export des Prüfberichts** („Andere Datei …“; Eurofins liefert ihn mit der PDF). Die Proben werden über die Probe-Nr. den Fotos zugeordnet (`Probe 3` = `P3`), ein Wert (Standard: Σ16 EPA-PAK, dazu BaP) wird nach einer **eigenen Bewertungsskala** eingestuft. „Tabelle kopieren“ legt eine fertige Tabelle mit Fußnoten (BG, Prüfbericht, Skala) in die Zwischenablage – in Word mit Strg+V einfügen. Alternativ „Alle Einzelwerte“. Fehlende Werte, Fotos ohne Probe im Bericht und ein Bericht zu einem anderen Projekt werden als Prüfhinweis angezeigt. Grenzwerte sind nicht eingebaut – die Skala legt ihr selbst fest; für Σ16 EPA-PAK auf Oberflächen gilt bei eingetragener Nutzung die VdS-2357-Referenz. Eigene Skalen liegen im Archivordner in `_Spektron-Skalen.json` und gelten fürs ganze Büro. Chlorid wird wie in ResultKit und PlanKit nach VdS 2357 bewertet (5–10 µg/cm² korrosionschemisch relevante Größenordnung; ab 1.20).

## Wo liegen die Daten?

| Was | Wo |
|---|---|
| Beschreibungen, Abschnitte, Proben, Drehungen, Reihenfolge, Originalnamen, Prüfsummen, Projektdaten | `_Bildumbenenner.json` **im Projektordner** – wandert mit dem Ordner, Kollegen können weiterarbeiten. **Nicht löschen oder umbenennen.** |
| Objekt, Schadenereignis, Schadendatum, Ortstermin, Sachverständiger (bei Projekten aus dem Archivordner) | zusätzlich in `_Projekt.json` im Projektordner – gemeinsam mit der Projektzentrale. Projektnummer kommt aus dem Ordnernamen. |
| Sachverständiger, Standardanweisung für die KI, Export-Einstellungen | im Browser (persönlich, je Windows-Profil) |
| Eigene Bewertungsskalen der Ergebnistabelle | `_Spektron-Skalen.json` im Archivordner (fürs ganze Büro, wie PlanKit); Arbeitskopie im Browser |
| Archivordner, zuletzt geöffnete Projekte | gemeinsamer Browser-Speicher der Suite (IndexedDB `mosaik-suite`, Schlüssel `archiv` und `zuletzt`) |

Ältere Fassungen von `_Bildumbenenner.json` liegen in `_FotoKit_Fassungen/` – es bleiben nur die Sicherungen der letzten 5 Speichervorgänge, ältere entfernt die App beim Speichern automatisch.

Originalbilder werden **nur umbenannt** bzw. nach `_aussortiert/` verschoben – nie verändert. Drehen und Verkleinern betrifft nur die Kopien im ZIP/PDF. Rückgängig ist nach jedem Umbenennen möglich.

Ordnerwechsel, „Neu einlesen“ und App-Updates warten auf die Speicherung aller ausstehenden Änderungen, einschließlich der gemeinsamen Projektdaten. Schlägt sie fehl, bleibt das bisherige Projekt mit den Eingaben geöffnet. Nach Prüfen des Projektordners mit **„Erneut speichern“** wiederholen und anschließend den Wechsel erneut auslösen. Ist das Projekt gerade in einem anderen Spektron-Fenster belegt, meldet FotoKit das nach höchstens 20 s (ab 2.3.2) – dann das andere Fenster schließen und erneut speichern. Beim Schließen oder Neuladen über den Browser warnt FotoKit auch vor noch laufenden Schreibvorgängen; ein erzwungenes Schließen oder das Bestätigen von „Seite verlassen“ kann ungesicherte Änderungen weiterhin verwerfen.

Nach Umbenennen oder Rückgängig werden Speicherfehler ebenfalls angezeigt. Die Dateinamen können dann bereits geändert sein; die zugehörigen Bildinformationen bleiben in der geöffneten Sitzung erhalten. **„Erneut speichern“** sichert sie unter den aktuellen Dateinamen, ohne die Dateiaktion zu wiederholen. Erst nach erfolgreicher Speicherung erscheint die Erfolgsmeldung.

Bei einem unbekannten Projektformat oder einer beschädigten/nicht lesbaren Projektdatei arbeitet FotoKit im **geschützten Modus**: Originalfotos können weder umbenannt noch verschoben werden, auch nicht über Rückgängig. Beide Projektdateien bleiben unverändert. Ansicht und sichere PDF-/ZIP-Ausgaben sind weiterhin möglich; Anpassungen für eine Ausgabe gelten nur in dieser Sitzung. Eine kompatible FotoKit-Version beziehungsweise eine lesbare Projektdatei ist erforderlich, um das Projekt wieder dauerhaft zu bearbeiten.

## Bekannte Grenzen

- **HEIC-Fotos (iPhone-Standard)** kann Chrome nicht anzeigen – seit 2.3.0 wandelt FotoKit sie auf Klick in JPG um, das Original kommt nach `_Originale` (im Unterordner: `<Ordner>/_Originale`). Am iPhone muss nichts umgestellt werden.
- **Unterordner von `Fotos`:** FotoKit liest eine Ebene; Fotos in tieferen Ordnern erscheinen nicht (Hinweiszeile). Im Unterordner wird nicht umbenannt und nicht nach `_aussortiert` verschoben (2.7.0).
- Im PDF werden einzelne Sonderzeichen ersetzt (→ wird „->“, CO₂ wird „CO2“). Umlaute, ß, µ, ², € funktionieren.
- Möglichst nicht zu zweit **gleichzeitig** im selben Projektordner arbeiten. Passiert es doch, führt die App die Änderungen Bild für Bild zusammen; nur wenn beide dasselbe Feld unterschiedlich geändert haben, bleibt die eigene Fassung und die App zeigt den Konflikt an. Hat jemand anderes inzwischen umbenannt, fordert die App zum „Neu einlesen“ auf.

## Wenn etwas nicht klappt

**„Problem melden“** (im Fehlerhinweis oder im Info-Fenster über die Versionsnummer) kopiert einen kurzen Bericht in die Zwischenablage: Version, Browser, Ordner/Projekt, letzte Meldungen – keine Bilder, keine Beschreibungen. Einfach in eine E-Mail einfügen und kurz beschreiben, was passiert ist.

## Programmstand und Updates

Die Kopfzeile zeigt Version und kurzen Build; „Programmstand prüfen“ im Infofenster vergleicht mit der Online-Fassung. Nach einem Update einmal alle App-Fenster schließen (am Terminal am besten abmelden) und neu öffnen – dann läuft überall derselbe Stand.

Für Betreuer: Nach jeder HTML-Änderung `node tools/build-identity.cjs` ausführen (`--check` prüft es).

## Dateien

- `index.html` – die komplette App (eine Datei, keine externen Bibliotheken)
- `sw.js` – Service Worker: Offline-Nutzung, immer neueste Version wenn online
- `ortstermine.js` – Termin-Kennungen und Liste der Ortstermine, byte-gleiche Kopie aus der Projektzentrale (2.7.0)
- `manifest.webmanifest`, `icon*.{svg,png}` – Installation als App

## Tests

```sh
node tests/laborwerte.cjs   # Laborwerte der Ergebnistabelle: Zahlen und Qualifikatoren wie in PlanKit
node tests/unterordner.cjs   # 2.7.0: Schlüssel mit Weg, zwei Fenster mit Ordner-Zuordnungen, Doku je Termin, nicht lesbarer Ordner (R2), Herkunft nach Umbenennen, Termin in der Projektzentrale geändert oder entfernt
node tests/ortstermine-gleich.cjs   # ortstermine.js byte-gleich mit der Projektzentrale (daneben, ../projektzentrale)
node tests/ortstermine-browser.cjs [chromium]   # 2.7.0 mit der echten Projektzentrale daneben: Termine, Kennungen, Bilddoku je Termin, geänderter Termin, BerichtKit, Herkunft nach Umbenennen, Aufnahmedatum (erfundenes EXIF-Foto tests/fixtures/exif-aufnahme-2026-08-20.jpg), 2.6.0-Sperre, byte-gleich
node tests/unterordner-browser.cjs [chromium]   # Fotos in Unterordnern bleiben an ihrem Platz (ohne „Fotos übernehmen“)
node tests/bildnummerierung-browser.cjs [chromium|webkit]   # 5/50/150 Bilder: echte Aktionen und gespeicherte PDF-/CSV-/ZIP-Inhalte
node tests/projektdaten-browser.cjs [chromium|webkit]   # _Projekt.json: Neu-Lesen beim Fensterwechsel, Sperre beim Speichern (braucht Playwright)
node tests/sperre-belegt-browser.cjs [chromium]   # Projekt in anderem Fenster belegt: Meldung nach dem Limit, nichts geschrieben, Eingabe bleibt (braucht Playwright)
node tests/projektkontext-browser.cjs [chromium|webkit]   # Zentrale, manuelle Wechsel, Fehler/Verzögerungen, unbekannter Ordner, Zuordnung und URL/Navigation
node tests/leiste-browser.cjs [chromium|webkit]   # Leiste mit Projekt, Arbeitsschritten und „Weiter“ (braucht Playwright)
node tests/sortierung-export-browser.cjs [chromium|webkit]   # Projektzuordnung, Abschnittssortierung, PDF-Dateinamen
node tests/sicherer-projektwechsel-browser.cjs [chromium|webkit]   # Speicherfehler, Retry, verzögerte Writes, Einlesen/Update/Browser-Reload
node tests/geschuetzter-projektmodus-browser.cjs [chromium|webkit]   # Schutz von Originalen/JSON, direkte Dateiaktionen, sichere Exporte
node tests/oberflaeche-browser.cjs [chromium|webkit]   # Einstellungsbereich, Tastatur, Dateifunktionen/Exporte, 1280, 768, 390 und 320 px; Vorschau, Überbreite und Tastatur
node tests/serienbeschriftung-browser.cjs [chromium|webkit]   # 5/50/150 Bilder: Tastatur, Fokus, Vorschau, Vererbung und Autosave
node tests/storno-proben.cjs   # in LabelKit stornierte Proben: nicht angeboten, Nummer bleibt vergeben, Hinweistext
node tests/storno-proben-browser.cjs [chromium|webkit]   # Hinweis in der Zeile, Rückfrage vor PDF/ZIP, keine Vorschläge, nichts geändert, Storno aufgehoben → wieder angeboten
```

GitHub führt alle Tests bei jedem Pull Request aus (`.github/workflows/tests.yml`, Chromium; die WebKit-Aufrufe sind lokal optional). Es gibt nur diesen einen Test-Workflow; zusätzliche Kompatibilitäts- und Integrations-Workflows wurden am 23.10.2026 entfernt.
