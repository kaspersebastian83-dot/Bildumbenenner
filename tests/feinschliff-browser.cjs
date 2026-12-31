// FotoKit Vor Ort 1.11.0 – Feinschliff (Wunsch Dr. S 31.12.2026): node tests/feinschliff-browser.cjs [chromium|firefox|webkit]
// Doppeltipp löscht nichts, „Rückgängig“ nach dem Löschen; das neue Foto steht sofort da und nimmt erst gespeichert Eingaben an; lange Beschreibungen
// unterscheidbar; Probe-Nr. und Raum bleiben beim Doppeltipp; „Was ist gemeint?“ nur bei einer Wahl. Alle Fotos, Räume und Nummern sind erfunden.
// SHOTS=<Ordner> speichert Bilder.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http'), playwright = require('playwright');
const browserName = process.argv[2] || 'chromium', root = path.resolve(__dirname, '..'), SHOTS = process.env.SHOTS || '';
let browser, server;
(async () => {
  server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': /\.html$/.test(f) ? 'text/html; charset=utf-8' : /\.js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  browser = await playwright[browserName].launch();
  const errors = [], seite = async (breite = 390, hoehe = 844) => {
    const c = await browser.newContext({ viewport: { width: breite, height: hoehe }, hasTouch: true, ...(browserName === 'firefox' ? {} : { isMobile: true }), deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: 'block', locale: 'de-DE', timezoneId: 'Europe/Berlin' });
    const h = await c.newPage(); h.setDefaultTimeout(10000); h.on('pageerror', e => errors.push(e.message));
    await h.goto(`http://127.0.0.1:${server.address().port}/vorort.html`); await h.evaluate(() => projektOeffnen('99.9001')); return h;
  };
  const shot = async (h, name) => { if (SHOTS) await h.screenshot({ path: path.join(SHOTS, name + '.png') }); };
  const bild = (h, i) => h.evaluate(async i => { const c = document.createElement('canvas'); c.width = 800; c.height = 600; const g = c.getContext('2d'); g.fillStyle = ['#cfc6b8', '#b9c4c6', '#c9b7a4', '#bfc3ae'][i % 4]; g.fillRect(0, 0, 800, 600); g.fillStyle = '#8d7359'; g.fillRect(0, 430, 800, 170); g.fillStyle = '#dfeaf0'; g.fillRect(120 + i * 60 % 400, 140, 170, 150); const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .8)); return btoa(String.fromCharCode(...new Uint8Array(await b.arrayBuffer()))); }, i).then(s => ({ name: 'image.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(s, 'base64') }));
  const setzen = async (h, l) => { const d = []; for (let i = 0; i < l.length; i++) d.push(await bild(h, i)); await h.setInputFiles('#galerie', d); await h.waitForFunction(n => V.fotos.length === n && AKT === 0, l.length); await h.evaluate(l => { V.fotos.forEach((f, i) => Object.assign(f, { raum: 'EG Küche' }, l[i])); sichere(); blattZu(); }, l); };
  const doppelt = async (h, wo) => { const b = await wo.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await h.touchscreen.tap(x, y); await h.waitForTimeout(110); await h.touchscreen.tap(x, y); };
  const probe = (h, t) => h.locator('#proben .chip').filter({ hasText: t }), proben = h => h.locator('#proben .chip').allTextContents();
  const kennungen = h => h.evaluate(async () => (await tx('readonly', s => s.getAllKeys())).map(k => +k.split('#')[1]).sort((a, b) => a - b));
  const nrn = h => h.evaluate(() => V.fotos.map(f => f.nr));

  const gleichPlatz = (a, b) => assert.ok(a.flat().every((v, i) => Math.abs(v - b.flat()[i]) <= 2), `nichts verrutscht ${JSON.stringify([a, b])}`);   // fette Schrift ist ein Pixel breiter

  /* ---------- 1 Löschen: Doppeltipp zählt nicht, „Rückgängig“ holt alles zurück ---------- */
  const loeschen = async () => {
    const h = await seite(); await setzen(h, [{ beschreibung: 'Übersicht' }, { beschreibung: 'Wand', probe: 'P1', markierung: [{ art: 'oval', x: .5, y: .5, rx: .1, ry: .1 }] }, { beschreibung: 'Boden' }, { beschreibung: 'Decke' }]);
    await h.evaluate(() => { V.gesichert = stand(); sichere(); blattAuf(1); });
    const loesche = async () => { await h.locator('#loeschen').tap(); await h.waitForTimeout(750); await h.locator('#loeschen').tap(); }, meldung = h.locator('#getan span'), zurueck = h.locator('#getan button');
    await doppelt(h, h.locator('#loeschen')); await h.waitForTimeout(200);
    assert.deepEqual(await nrn(h), [1, 2, 3, 4], 'Doppeltipp löscht nicht'); assert.equal(await h.locator('#loeschen').textContent(), 'Löschen?', 'die Rückfrage steht noch da');
    await h.waitForTimeout(700); await h.locator('#loeschen').tap();
    assert.deepEqual(await nrn(h), [1, 3, 4]); assert.equal(await h.locator('#blattT').textContent(), 'Foto 2'); assert.equal(await meldung.textContent(), 'Foto 2 gelöscht');
    assert.equal(await zurueck.evaluate(b => { const r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; }), true, 'liegt über der Fotokarte');
    // verdeckt nichts auf Dauer: der Inhalt lässt sich ganz darüber schieben
    assert.equal(await h.evaluate(() => { const i = document.querySelector('#blatt .blatt-inhalt'); i.scrollTop = 9999; const o = document.getElementById('proben').getBoundingClientRect().bottom <= document.getElementById('getan').getBoundingClientRect().top; i.scrollTop = 0; return o; }), true);
    await shot(h, '1-geloescht');
    await h.locator('#nach').tap(); assert.equal(await zurueck.isVisible(), true, 'bleibt beim Blättern');
    await zurueck.tap(); await h.waitForFunction(() => V.fotos.length === 4); assert.deepEqual(await nrn(h), [1, 2, 3, 4]); assert.equal(await h.locator('#blattT').textContent(), 'Foto 2'); assert.equal(await h.locator('#fText').inputValue(), 'Wand'); assert.equal(await h.locator('#getan').isVisible(), false);
    assert.deepEqual(await h.evaluate(() => [V.gesichert === stand(), V.fotos[1].probe, V.fotos[1].markierung.length, V.weg]), [true, 'P1', 1, undefined], 'alles wie vorher, auch „gesichert“');
    await h.waitForFunction(() => document.getElementById('blattBild').naturalWidth === 800);
    // zwei nacheinander: das erste ist endgültig weg, das zweite kommt zurück
    await loesche(); await loesche(); assert.equal(await meldung.textContent(), 'Foto 2 gelöscht'); await h.waitForFunction(async () => (await tx('readonly', s => s.getAllKeys())).length === 3);
    assert.deepEqual(await nrn(h), [1, 4]); assert.deepEqual(await kennungen(h), [1, 3, 4]); await zurueck.tap(); await h.waitForFunction(() => V.fotos.length === 3); assert.deepEqual(await nrn(h), [1, 3, 4]);
    // App geht zu, bevor „Rückgängig“ vorbei ist: Das gelöschte Foto taucht nicht wieder auf und wird weggeräumt
    await loesche(); assert.deepEqual(await kennungen(h), [1, 3, 4]); await h.reload(); await h.waitForTimeout(400); assert.deepEqual(await nrn(h), [1, 4]); assert.equal(await h.locator('#hinweis').isVisible(), false);
    // frisch gelöscht: bleibt, falls ein zweiter Tab noch „Rückgängig“ zeigt; nach der Frist räumt es der nächste Start weg
    await h.evaluate(() => wegRaeumen()); assert.deepEqual(await kennungen(h), [1, 3, 4]); await h.evaluate(() => { V.weg[0][1] -= WEG_FRIST + 1; sichere(); }); await h.reload(); await h.waitForFunction(() => !('weg' in V)); assert.deepEqual(await kennungen(h), [1, 4]);
    // zweiter Tab geht auf, während hier „Rückgängig“ offen ist; und das Bild ist doch weg: kein Eintrag ohne Bild
    await h.evaluate(() => blattAuf(1)); await loesche(); const t2 = await h.context().newPage(); await t2.goto(h.url()); await t2.waitForTimeout(400); await t2.evaluate(() => wegRaeumen()); await t2.close(); await zurueck.tap(); await h.waitForFunction(() => V.fotos.length === 2 && document.getElementById('blattBild').naturalWidth === 800);
    await h.evaluate(() => blattAuf(1)); await loesche(); await h.evaluate(() => { const k = GETAN.key; return tx('readwrite', s => s.delete(k)); }); await zurueck.tap(); await h.locator('#hinweis').waitFor(); assert.deepEqual(await nrn(h), [1]); await h.locator('#hinweis button').tap();
    await h.locator('#fertig').tap(); await h.setInputFiles('#kamera', await bild(h, 3)); await h.waitForFunction(() => AKT === 1); assert.deepEqual(await nrn(h), [1, 5]);
    // nächstes Foto: Meldung weg, Foto weg; die Nummer wird nicht noch einmal vergeben
    await h.evaluate(() => blattAuf(1)); await loesche(); await h.setInputFiles('#naechstes', await bild(h, 3)); await h.waitForFunction(() => AKT === 1); assert.equal(await h.locator('#getan').isVisible(), false); assert.deepEqual(await nrn(h), [1, 6]);
    await h.waitForFunction(async () => (await tx('readonly', s => s.getAllKeys())).length === 2);
    // das letzte Foto: zurück in die leere Liste, auch dort „Rückgängig“
    await loesche(); await loesche(); assert.equal(await h.locator('#leer').isVisible(), true); await zurueck.tap(); await h.waitForFunction(() => V.fotos.length === 1); assert.deepEqual(await nrn(h), [1]); assert.equal(await h.locator('#liste .zeile').count(), 1);
    // aus „Alles dabei?“ gelöscht: zurück beim Sichern, „Rückgängig“ bringt auch den Hinweis zurück
    await h.setInputFiles('#kamera', await bild(h, 1)); await h.waitForFunction(() => AKT === 1); await h.locator('#fertig').tap(); await h.evaluate(() => { V.fotos[0].beschreibung = 'Übersicht'; sichere(); zeichne(); }); await h.locator('#zipAuf').tap(); await h.locator('#dabei button').filter({ hasText: 'ohne Beschreibung' }).tap(); await loesche();
    assert.equal(await h.locator('#sichern').isVisible(), true); assert.match(await h.locator('#dabei').textContent(), /✓ Alles dabei/); await zurueck.tap(); await h.locator('#dabei button').filter({ hasText: 'ohne Beschreibung' }).waitFor();
    // ganzes Projekt: auch hier ist ein Doppeltipp keine Antwort
    await h.locator('#leeren').scrollIntoViewIfNeeded(); await doppelt(h, h.locator('#leeren')); await h.waitForTimeout(200); assert.equal(await h.evaluate(() => V.fotos.length), 2); assert.match(await h.locator('#leeren').textContent(), /Nochmal antippen/);
    await h.waitForTimeout(700); await h.locator('#leeren').tap(); await h.waitForFunction(() => !V.uid); assert.deepEqual(await kennungen(h), []);
    await h.context().close();
  };

  /* ---------- 2 Das neue Foto steht sofort da ---------- */
  const neuesFoto = async () => {
    const h = await seite(); await setzen(h, [{ beschreibung: 'Übersicht' }, { beschreibung: 'Wand, Riss' }]); await h.evaluate(() => { blattAuf(1); const a = window.createImageBitmap; window.createImageBitmap = async b => { await new Promise(r => setTimeout(r, 900)); return a.call(window, b); }; });
    const kopf = () => h.evaluate(() => [document.getElementById('blattT').textContent, document.getElementById('blattU').textContent]);
    await h.setInputFiles('#naechstes', await bild(h, 2)); await h.waitForFunction(() => document.getElementById('blatt').classList.contains('wartet'));
    assert.deepEqual(await kopf(), ['Foto 3', 'wird gespeichert …']); assert.equal(await h.locator('#fotoWartet').textContent(), 'Foto wird gespeichert …'); assert.equal(await h.locator('#blattBild').isVisible(), false, 'kein Zeichen für ein kaputtes Bild'); assert.equal(await h.locator('#fText').inputValue(), ''); assert.equal(await h.locator('#raumT').textContent(), 'EG Küche');
    const d = await h.locator('#was .chip').filter({ hasText: 'Decke' }).boundingBox(), f = await h.locator('#fertig').boundingBox(), l = await h.locator('#loeschen').boundingBox(), r = await h.locator('#fotoRahmen').boundingBox();
    for (const b of [d, f, l, r]) await h.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await h.keyboard.press('Escape'); await h.waitForTimeout(200); await shot(h, '2-wird-gespeichert');
    assert.deepEqual(await h.evaluate(() => [document.getElementById('blatt').hidden, document.getElementById('mark').hidden, V.fotos.map(f => f.beschreibung)]), [false, true, ['Übersicht', 'Wand, Riss']], 'kein Tipp landet beim Foto davor');
    await h.waitForFunction(() => AKT === 2); assert.match((await kopf())[1], /3 von 3/); assert.equal(await h.locator('#fotoWartet').isVisible(), false); await h.locator('#was .chip').filter({ hasText: 'Decke' }).tap(); assert.deepEqual(await h.evaluate(() => V.fotos.map(f => f.beschreibung)), ['Übersicht', 'Wand, Riss', 'Decke']);
    // Galerie aus der Liste: gleich zu sehen, zählt mit
    await h.locator('#fertig').tap(); await h.setInputFiles('#galerie', [await bild(h, 0), await bild(h, 1)]); await h.waitForFunction(() => document.getElementById('blattU').textContent === '1 von 2 wird gespeichert …'); assert.equal(await h.locator('#raumT').textContent(), 'Raum wählen');
    await h.waitForFunction(() => document.getElementById('blattU').textContent === '2 von 2 wird gespeichert …'); await h.waitForFunction(() => AKT === 3); assert.equal(await h.evaluate(() => V.fotos.length), 5);
    // Speicher voll: zurück zum Foto davor bzw. in die Liste, mit Meldung
    await h.evaluate(() => { const alt = window.tx; window.tx = (m, ...r) => m === 'readwrite' ? Promise.reject(new Error('voll')) : alt(m, ...r); });
    await h.setInputFiles('#naechstes', await bild(h, 2)); await h.locator('#hinweis').waitFor(); assert.deepEqual(await h.evaluate(() => [AKT, V.fotos.length, document.getElementById('fertig').inert]), [3, 5, false]); await h.locator('#hinweis button').tap();
    await h.locator('#fertig').tap(); await h.setInputFiles('#kamera', await bild(h, 2)); await h.locator('#hinweis').waitFor(); assert.equal(await h.locator('#blatt').isVisible(), false); assert.equal(await h.locator('#liste .zeile').count(), 5);
    await h.context().close();
  };

  /* ---------- 3 Lange Beschreibungen ---------- */
  const lang = 'Verfärbung an der Rohrdurchführung hinter dem Heizkörper ', beschreibungen = async (breite, hoehe) => {
    const h = await seite(breite, hoehe); await setzen(h, [{ beschreibung: 'Decke, Rußniederschlag' }, { beschreibung: lang + 'links' }, { beschreibung: lang + 'rechts', probe: 'P12' }, { beschreibung: 'Wärmedämmverbundsystemoberflächenbeschichtungsabplatzungen' }, { beschreibung: '' }]);
    const zeilen = () => h.evaluate(() => [...document.querySelectorAll('#liste .zeile')].map(z => { const b = z.querySelector('b'); return { t: b.textContent, h: z.offsetHeight, ganz: b.scrollHeight <= b.clientHeight + 3 && b.scrollWidth <= b.clientWidth + 1 }; }));
    for (const modus of ['liste', 'sortieren', 'mehrere']){
      if (modus !== 'liste') await h.locator('#' + modus).tap(); const z = await zeilen(), l = z.find(x => /links$/.test(x.t)), r = z.find(x => /rechts$/.test(x.t));
      assert.ok(l && r && l.ganz && r.ganz, `${modus} ${breite}: Anfang und Ende zu lesen ${JSON.stringify(z)}`); assert.ok(z.every(x => x.h <= 84), `${modus} ${breite}: Zeilen bleiben gleich hoch ${JSON.stringify(z)}`); await shot(h, `3-${modus}-${breite}`);
      if (modus === 'sortieren') await h.locator('#sortFertig').tap();
    }
    await h.locator('#wahlZu').tap(); await h.locator('#liste .zeile').first().tap(); await h.locator('#blatt').waitFor();
    const Z = await h.evaluate(() => { const W = document.getElementById('was'), z = W.querySelector('.zulreihe'), t = document.getElementById('fText'); return { knoepfe: [...z.children].map(c => ({ t: c.textContent, b: c.offsetWidth, h: c.offsetHeight, ganz: c.firstChild.scrollHeight <= c.firstChild.clientHeight + 3 && c.firstChild.scrollWidth <= c.firstChild.clientWidth + 1, name: c.getAttribute('aria-label') })), davor: z.previousElementSibling.textContent, feld: t.offsetHeight, quer: document.querySelector('#blatt .blatt-inhalt').scrollWidth <= innerWidth }; });
    assert.equal(Z.knoepfe.length, 2); assert.ok(Z.knoepfe.every(k => k.ganz && k.b > 130 && k.h === 50), JSON.stringify(Z)); assert.match(Z.knoepfe[0].t, /^↺ Wärme.* … .*zungen$/); assert.match(Z.knoepfe[1].t, /^↺ Verfärbung .*… .*rechts$/); assert.equal(Z.knoepfe[1].name, '↺ ' + lang + 'rechts');
    assert.equal(Z.davor, '＋ Eigene'); assert.equal(Z.feld, 52, 'leeres Textfeld: eine Zeile'); assert.equal(Z.quer, true); await shot(h, `3-karte-${breite}`);
    await h.locator('#was .zul').nth(1).tap(); assert.equal(await h.evaluate(() => V.fotos[4].beschreibung), lang + 'rechts', 'übernimmt den ganzen Text'); assert.deepEqual(await h.locator('#was .zul').evaluateAll(l => l.map(c => c.title.slice(-6))), ['zungen', ' links']);
    await h.context().close();
  };

  /* ---------- 4 Probe und Raum: der Doppeltipp trifft denselben Knopf ---------- */
  const probeRaum = async () => {
    const h = await seite(); await setzen(h, [{ beschreibung: 'Wand', probe: 'P3' }, { beschreibung: 'Decke' }, { beschreibung: 'Boden', raum: 'EG' }]); await h.evaluate(() => blattAuf(1));
    const akt = () => h.evaluate(() => V.fotos[AKT].probe), platz = async t => { const b = await probe(h, t).boundingBox(); return [Math.round(b.x), Math.round(b.width)]; };
    assert.deepEqual(await proben(h), ['keine', 'P4 (nächste)', 'P3', 'andere']); const vorher = [await platz('P4'), await platz('P3')];
    await doppelt(h, probe(h, 'P4')); assert.equal(await akt(), 'P4'); assert.deepEqual(await proben(h), ['keine', 'P4', 'P3', 'andere']); gleichPlatz([await platz('P4'), await platz('P3')], vorher); assert.equal(await probe(h, 'P4').getAttribute('aria-pressed'), 'true'); await shot(h, '4-probe');
    await doppelt(h, probe(h, 'P3')); assert.equal(await akt(), 'P3'); await probe(h, 'keine').tap(); assert.equal(await akt(), ''); assert.deepEqual(await proben(h), ['keine', 'P4 (nächste)', 'P3', 'andere']);
    await probe(h, 'P4').tap(); await h.waitForTimeout(550); await probe(h, 'P4').tap(); assert.equal(await akt(), '', 'später noch einmal antippen = keine'); await h.waitForTimeout(550); await probe(h, 'P4').tap();
    await h.locator('#nach').tap(); assert.deepEqual(await proben(h), ['keine', 'P5 (nächste)', 'P4', 'andere'], 'P5 beim nächsten Foto');
    // eingetippt und wieder abgewählt (Tippfehler): zählt wieder richtig weiter
    await probe(h, 'andere').tap(); await h.locator('#fProbe').pressSequentially('P44'); await h.locator('#fProbe').press('Enter'); assert.equal((await proben(h)).includes('P44'), true); await probe(h, 'P44').tap(); assert.deepEqual(await proben(h), ['keine', 'P5 (nächste)', 'P4', 'andere']);
    // Raum: Geschoss steht schon
    await h.locator('#raumAuf').tap(); await doppelt(h, h.locator('#raeume .chip').filter({ hasText: 'Küche' })); await h.locator('#raumBlatt').waitFor({ state: 'hidden' }); assert.equal(await h.evaluate(() => V.fotos[AKT].raum), 'EG Küche');
    await h.locator('#raumAuf').tap(); await doppelt(h, h.locator('#geschosse .chip').filter({ hasText: 'KG' })); assert.equal(await h.evaluate(() => V.fotos[AKT].raum), 'KG Küche'); await h.waitForTimeout(550); await h.locator('#geschosse .chip').filter({ hasText: 'KG' }).tap(); assert.equal(await h.evaluate(() => V.fotos[AKT].raum), 'Küche', 'später noch einmal antippen nimmt es weg');
    await h.locator('#raumOk').tap(); await h.locator('#fertig').tap();
    // fehlende Nummer aus „Alles dabei?“: bleibt auch an ihrem Platz
    await h.evaluate(() => { V.fotos[0].probe = 'P1'; V.fotos[1].probe = 'P3'; V.fotos[2].probe = ''; sichere(); zeichne(); }); await h.locator('#zipAuf').tap(); await h.locator('#dabei button').filter({ hasText: 'P2' }).tap(); while (!(await probe(h, 'fehlt').count())) await h.locator('#nach').tap();
    const p2 = await platz('P2'); await doppelt(h, probe(h, 'P2')); assert.equal(await akt(), 'P2'); gleichPlatz([await platz('P2')], [p2]);
    await h.context().close();
  };

  /* ---------- 5 Zwei Kleinigkeiten ---------- */
  const kleines = async () => {
    const h = await seite(); await setzen(h, [{ beschreibung: 'Wand', abschnitt: 'Whg. 1' }]); await h.evaluate(() => { V.abschnitt = 'Whg. 1'; sichere(); zeichne(); }); await h.locator('#abAuf').tap(); await h.locator('#abBlatt').waitFor();
    assert.equal(await h.locator('#abWahl').isVisible(), false, 'nichts zu wählen'); await h.locator('#fAb').click(); await h.locator('#fAb').pressSequentially(' EG'); assert.equal(await h.locator('#abWahl').isVisible(), true); await h.keyboard.press('Escape');
    const hell = c => { const [r, g, b] = c.match(/\d+/g).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
    const [bg, fg, op] = await h.evaluate(() => { blattAuf(0); const s = document.getElementById('blattU'); return [getComputedStyle(s.closest('.band')).backgroundColor, getComputedStyle(s).color, getComputedStyle(s).opacity]; });
    assert.equal(op, '1'); assert.ok((hell(fg) + .05) / (hell(bg) + .05) >= 4.5, 'Kopfband lesbar'); await shot(h, '5-kopfband'); await h.context().close();
  };

  await Promise.all([loeschen(), neuesFoto(), beschreibungen(390, 844), beschreibungen(360, 640), probeRaum(), kleines()]);
  assert.deepEqual(errors, []);
  console.log(`OK Feinschliff (${browserName}): Doppeltipp löscht nicht, Rückgängig, neues Foto sofort, lange Beschreibungen, Probe und Raum bleiben stehen`);
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); if (server) { server.close(); server.closeAllConnections(); } });
