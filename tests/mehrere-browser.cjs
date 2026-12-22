// FotoKit Vor Ort: mehrere Fotos ankreuzen und zusammen beschreiben (Wunsch Dr. S 22.12.2026)
// node tests/mehrere-browser.cjs [chromium|firefox|webkit]   SHOTS=<Ordner> legt Bilder ab.   (nur erfundene Werte – das Repo ist öffentlich)
const assert = require('node:assert/strict');
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const playwright = require('playwright');
const name = process.argv[2] || 'chromium', HIER = path.join(__dirname, '..');
const TYP = { html: 'text/html; charset=utf-8', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png' };
const server = http.createServer((q, r) => { const p = path.join(HIER, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(HIER) || !fs.existsSync(p) || fs.statSync(p).isDirectory()){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[p.split('.').pop()] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); });
(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const browser = await playwright[name].launch(), errors = [];
  try {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: name !== 'firefox', deviceScaleFactor: process.env.SHOTS ? 2 : 1, serviceWorkers: 'block' }), h = await c.newPage(); h.on('pageerror', e => errors.push(e.message));
    const shot = n => process.env.SHOTS ? h.screenshot({ path: path.join(process.env.SHOTS, n + '.png') }) : null;
    await h.goto(`http://127.0.0.1:${server.address().port}/vorort.html`);
    const foto = async t => Buffer.from(await h.evaluate(t => { const k = document.createElement('canvas'); k.width = 400; k.height = 300; const x = k.getContext('2d'); x.fillStyle = ['#8a6d57', '#5f7480', '#9aa08c', '#6c5a6e', '#a8896a', '#54685a'][t]; x.fillRect(0, 0, 400, 300); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(40 + t * 20, 60, 120, 180); return k.toDataURL('image/jpeg', .8).split(',')[1]; }, t), 'base64');
    const daten = () => h.evaluate(() => V.fotos.map(f => [f.raum, f.beschreibung]));
    const wahl = async nr => h.locator(`.zeile[data-nr="${nr}"]`).click();
    const ohneRest = async () => { await h.locator('#mehrere').click(); };
    // ein Foto: kein Knopf; ab zwei schon, auch wenn nichts offen ist
    await h.evaluate(() => projektOeffnen('99.9001'));
    await h.setInputFiles('#galerie', { name: 'a.jpg', mimeType: 'image/jpeg', buffer: await foto(0) }); await h.waitForFunction(() => V.fotos.length === 1); await h.keyboard.press('Escape');
    assert.equal(await h.locator('#mehrere').count(), 0);
    for (let i = 1; i < 6; i++){ await h.setInputFiles('#galerie', { name: i + '.jpg', mimeType: 'image/jpeg', buffer: await foto(i) }); await h.waitForFunction(n => V.fotos.length === n, i + 1); await h.keyboard.press('Escape'); }
    await h.evaluate(() => { V.fotos.forEach((f, i) => { f.raum = i < 2 ? 'KG Heizung' : ''; f.beschreibung = ['Decke, Riss am Rand', 'Decke', '', '', '', ''][i]; }); sichere(); zeichne(); });
    const nr = await h.evaluate(() => V.fotos.map(f => f.nr)), vorher = await daten();
    await shot('mehrere-1-liste');
    assert.ok(await h.evaluate(() => document.documentElement.scrollWidth) <= 390);
    // Ankreuzen: Antippen öffnet das Foto nicht; „alle“ je Raum; Abbrechen ändert nichts
    await ohneRest(); assert.equal(await h.locator('#wahlLos').isDisabled(), true); assert.equal(await h.locator('#fuss').isVisible(), false);
    await wahl(nr[0]); assert.equal(await h.locator('#blatt').isVisible(), false); assert.equal(await h.locator('#wahlLos').textContent(), '1 Foto beschreiben'); await wahl(nr[0]); assert.equal(await h.locator('#wahlLos').isDisabled(), true);
    const alle = h.locator('.raumk .alle'); await alle.first().click(); assert.equal(await h.locator('#wahlLos').textContent(), '4 Fotos beschreiben'); assert.equal(await alle.first().getAttribute('aria-pressed'), 'true');
    for (const l of [alle.first(), h.locator('.zeile').first(), h.locator('#wahlZu')]) assert.ok((await l.boundingBox()).height >= 44, 'Antippfläche');
    await h.keyboard.press('Escape'); assert.equal(await h.locator('.haken').count(), 0); assert.equal(await h.locator('#fuss').isVisible(), true); assert.deepEqual(await daten(), vorher);
    // vier leere + zwei mit Text: Raum ersetzt, Text kommt dazu, nichts doppelt
    await ohneRest(); await alle.first().click(); await wahl(nr[0]); await wahl(nr[1]); await h.evaluate(() => scrollTo(0, 0)); await shot('mehrere-2-ankreuzen');
    await h.locator('#wahlLos').click(); await h.locator('#sammel').waitFor(); assert.equal(await h.locator('#sammelT').textContent(), '6 Fotos beschreiben');
    assert.equal(await h.locator('#sBilder span').count(), 6); assert.equal(await h.locator('#sRaumT').textContent(), 'verschiedene Räume'); assert.equal(await h.locator('#sRaumU').textContent(), 'bleibt so'); assert.equal(await h.locator('#sammelOk').isDisabled(), true);
    assert.equal(await h.evaluate(() => { const i = document.querySelector('#sammel .blatt-inhalt'); return i.scrollHeight <= i.clientHeight; }), true, 'ohne Scrollen');
    await h.locator('#sRaumAuf').click(); await h.locator('#geschosse .chip', { hasText: 'EG' }).first().click(); await h.locator('#raeume .chip', { hasText: 'Küche' }).first().click();
    if (await h.locator('#raumBlatt').isVisible()) await h.locator('#raumOk').click(); await h.locator('#raumBlatt').waitFor({ state: 'hidden' });
    assert.equal(await h.locator('#sRaumT').textContent(), 'EG Küche'); assert.deepEqual(await daten(), vorher, 'erst „übernehmen“ ändert etwas');
    await h.locator('#sWas').getByRole('button', { name: 'Decke', exact: true }).click(); await h.locator('#sText').click(); await h.locator('#sText').pressSequentially('Ruß'); await h.locator('#sText').blur();
    assert.equal(await h.locator('#sHin').textContent(), 'Bei 2 Fotos wird der Raum ersetzt (bisher KG Heizung). 2 Fotos haben schon eine Beschreibung. Der neue Text kommt dazu.'); await shot('mehrere-3-beschreiben');
    await h.locator('#sammelOk').click(); assert.deepEqual(await daten(), [['EG Küche', 'Decke, Riss am Rand, Ruß'], ...Array(5).fill(['EG Küche', 'Decke, Ruß'])]);
    assert.match(await h.locator('#getan').textContent(), /Für 6 Fotos übernommen/); assert.equal(await h.locator('.haken').count(), 0); await shot('mehrere-4-fertig');
    assert.deepEqual(await h.evaluate(() => lies(LISTE(V.uid)).fotos.map(f => f.raum)), Array(6).fill('EG Küche'), 'gespeichert');
    // Rückgängig: genau wie vorher, auch gespeichert
    await h.locator('#getan button').click(); assert.deepEqual(await daten(), vorher); assert.deepEqual(await h.evaluate(() => lies(LISTE(V.uid)).fotos.map(f => [f.raum, f.beschreibung])), vorher); assert.equal(await h.locator('#getan').isVisible(), false);
    // nur Text: Räume bleiben; nur Raum: Texte bleiben
    await ohneRest(); await wahl(nr[1]); await wahl(nr[2]); await h.locator('#wahlLos').click(); await h.locator('#sText').click(); await h.locator('#sText').pressSequentially('Wasserfleck'); await h.locator('#sammelOk').click();
    assert.deepEqual((await daten()).slice(0, 4), [['KG Heizung', 'Decke, Riss am Rand'], ['KG Heizung', 'Decke, Wasserfleck'], ['', 'Wasserfleck'], ['', '']]);
    // Karte zu ohne Übernehmen: Auswahl bleibt, nichts geändert; Projektwechsel beendet die Auswahl
    const stand = await daten(); await ohneRest(); await wahl(nr[3]); await wahl(nr[4]); await h.locator('#wahlLos').click(); await h.locator('#sText').click(); await h.locator('#sText').pressSequentially('x'); await h.locator('#sText').blur(); await h.keyboard.press('Escape');
    assert.deepEqual(await daten(), stand); assert.equal(await h.locator('#wahlLos').textContent(), '2 Fotos beschreiben'); await h.locator('#wahlLos').click(); assert.equal(await h.locator('#sText').inputValue(), ''); await h.keyboard.press('Escape');
    await h.evaluate(() => projektOeffnen('99.9002')); assert.equal(await h.locator('#wahlFuss').isVisible(), false); assert.equal(await h.locator('#fuss').isVisible(), true);
    await h.evaluate(() => projektOeffnen('99.9001')); assert.equal(await h.locator('.haken').count(), 0); assert.deepEqual(await daten(), stand);
    // Speicher voll: Meldung statt stillem Verlust, die Eingabe steht in der Liste
    await h.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (String(k).startsWith('fotokit-vorort')) throw new DOMException('voll', 'QuotaExceededError'); return window.__set.call(this, k, v); }; });
    await ohneRest(); await wahl(nr[3]); await wahl(nr[4]); await h.locator('#wahlLos').click(); await h.locator('#sWas').getByRole('button', { name: 'Decke', exact: true }).click(); await h.locator('#sammelOk').click();
    assert.match(await h.locator('#hinweis').textContent(), /Speichern auf dem Handy ging nicht/); assert.equal((await daten())[4][1], 'Decke'); await h.evaluate(() => { Storage.prototype.setItem = window.__set; });
    // kleines Handy: Karte bleibt bedienbar, nichts ragt heraus
    await h.locator('#hinweis button').click(); await h.setViewportSize({ width: 360, height: 640 }); await ohneRest(); await wahl(nr[0]); assert.ok(await h.evaluate(() => document.documentElement.scrollWidth) <= 360); await h.locator('#wahlLos').click(); assert.equal(await h.locator('#sammelOk').isVisible(), true);
    assert.deepEqual(errors, []); console.log(`mehrere-browser (${name}): OK`);
  } finally { await browser.close(); server.closeAllConnections(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
