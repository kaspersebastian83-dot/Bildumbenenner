// FotoKit Vor Ort 1.4.0 – „Alles dabei?“ beim Sichern: node tests/alles-dabei-browser.cjs [chromium]
// Hinweise über den Knöpfen, ein Tipp öffnet das passende Foto, ‹ › blättert nur durch die gemeinten, „Nächstes Foto“ übernimmt deren Raum,
// fehlende Probe-Nr. als Vorschlag, „Fertig“ führt zurück und prüft neu. Sichern geht immer trotzdem. Nur erfundene Werte.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const playwright = require('playwright'), browserName = process.argv[2] || 'chromium', root = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS;
let browser, server;
(async () => {
  server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  browser = await playwright[browserName].launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: browserName === 'chromium', hasTouch: true, acceptDownloads: true });
  const h = await ctx.newPage(), errors = []; h.on('pageerror', e => errors.push(e.message)); h.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = async name => { if (SHOTS){ await h.waitForTimeout(300); await h.screenshot({ path: path.join(SHOTS, name) }); } };
  await h.goto(`http://127.0.0.1:${server.address().port}/vorort.html`);
  await h.locator('#projekt').click(); await h.locator('#nr').fill('99.9001'); await h.locator('#nrOkKnopf').click(); await h.locator('#projektBlatt').waitFor({ state: 'hidden' });
  const jpeg = Buffer.from(await h.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); g.fillStyle = '#8a9aa5'; g.fillRect(0, 0, 400, 300); g.fillStyle = '#2b3a44'; g.fillRect(90, 40, 200, 120);
    return [...new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg'))).arrayBuffer())];
  }));
  const datei = { name: 'image.jpg', mimeType: 'image/jpeg', buffer: jpeg };
  await h.setInputFiles('#galerie', Array.from({ length: 8 }, () => datei));
  await h.waitForFunction(() => V.fotos.length === 8 && !document.getElementById('blatt').hidden);
  await h.locator('#fertig').click();
  assert.equal(await h.locator('#sichern').isVisible(), false, 'normales „Fertig“ führt in die Liste');
  const setze = l => h.evaluate(l => { l.forEach(([raum, beschreibung, probe], i) => Object.assign(V.fotos[i], { raum, beschreibung, probe })); sichere(); zeichne(); }, l);
  await setze([['EG Küche', 'Übersicht', ''], ['EG Küche', 'Decke', 'P1'], ['EG Küche', 'Wand', 'P2'], ['KG Heizung', 'Kessel', 'P3'], ['KG Heizung', 'Wand', 'P5'], ['OG Bad', '', ''], ['OG Bad', 'Übersicht', ''], ['', '', '']]);
  const zeilen = () => h.locator('#dabei button b').allTextContents(), titel = () => h.locator('#dabei .t').textContent();
  await h.locator('#zipAuf').click(); await h.locator('#dabei').waitFor();
  assert.equal(await titel(), 'Alles dabei? Das könnte noch fehlen:');
  assert.deepEqual(await zeilen(), ['Probe P4 fehlt', 'KG Heizung: kein Übersichtsfoto', '2 Fotos noch ohne Beschreibung', '1 Foto noch ohne Raum']);
  await h.waitForFunction(() => !document.getElementById('teilen').disabled && !document.getElementById('laden').disabled, null, { timeout: 15000 });   // gesperrt wird nichts
  assert.ok(await h.locator('#teilen').evaluate(e => e.getBoundingClientRect().bottom <= innerHeight), '„Sichern“ ohne Scrollen erreichbar');
  assert.ok(await h.locator('#dabei button').evaluateAll(l => l.every(b => b.getBoundingClientRect().height >= 48 && b.scrollWidth <= b.clientWidth)), 'große Tippflächen, nichts abgeschnitten');
  await shot('1-alles-dabei.png');

  // Probe-Lücke: öffnet das Foto davor (P3); auf dem neuen Foto steht P4 als Vorschlag
  await h.locator('#dabei button', { hasText: 'P4' }).tap();
  assert.equal(await h.locator('#blattT').textContent(), 'Foto 4'); assert.equal(await h.locator('#sichern').isVisible(), false);
  assert.equal(await h.locator('#proben .chip', { hasText: 'fehlt' }).count(), 0, 'nicht auf dem Foto mit P3');
  await h.setInputFiles('#naechstes', datei); await h.waitForFunction(() => V.fotos.length === 9 && document.getElementById('blattT').textContent === 'Foto 9');
  assert.equal(await h.locator('#raumT').textContent(), 'KG Heizung', 'Raum vom gezeigten Foto, nicht vom letzten der Liste');
  await h.locator('#proben .chip', { hasText: 'P4 (fehlt)' }).tap(); assert.equal(await h.evaluate(() => V.fotos[8].probe), 'P4');
  assert.equal(await h.locator('#proben .chip', { hasText: 'fehlt' }).count(), 0);
  await h.locator('#was .chip', { hasText: 'Detail' }).tap();
  await shot('2-foto-nachgeholt.png');
  await h.locator('#fertig').tap(); await h.locator('#sichern').waitFor();
  assert.deepEqual(await zeilen(), ['KG Heizung: kein Übersichtsfoto', '2 Fotos noch ohne Beschreibung', '1 Foto noch ohne Raum'], '„Fertig“ führt zurück, neu geprüft');

  // Raum: blättert nur durch die Fotos dieses Raums
  await h.locator('#dabei button', { hasText: 'KG Heizung' }).tap();
  assert.equal(await h.locator('#blattT').textContent(), 'Foto 9'); assert.equal(await h.locator('#blattU').textContent(), 'KG Heizung: 1 von 3');
  assert.equal(await h.locator('#vor').isDisabled(), true); await h.locator('#nach').tap(); assert.equal(await h.locator('#blattT').textContent(), 'Foto 5');
  await h.locator('#nach').tap(); assert.equal(await h.locator('#blattT').textContent(), 'Foto 4'); assert.equal(await h.locator('#nach').isDisabled(), true);
  await h.locator('#was .chip', { hasText: 'Übersicht' }).tap(); await h.keyboard.press('Escape'); await h.locator('#sichern').waitFor();
  assert.deepEqual(await zeilen(), ['2 Fotos noch ohne Beschreibung', '1 Foto noch ohne Raum']);

  // ohne Beschreibung: ‹ › springt zum nächsten gemeinten Foto, auch wenn das erste schon ergänzt ist
  await h.locator('#dabei button', { hasText: 'Beschreibung' }).tap();
  assert.equal(await h.locator('#blattU').textContent(), 'ohne Beschreibung: 1 von 2'); await h.locator('#was .chip', { hasText: 'Decke' }).tap();
  await h.locator('#nach').tap(); assert.equal(await h.locator('#blattT').textContent(), 'Foto 8'); await h.locator('#was .chip', { hasText: 'Wand' }).tap();
  await h.locator('#fertig').tap(); await h.locator('#sichern').waitFor(); assert.deepEqual(await zeilen(), ['1 Foto noch ohne Raum']);
  // letztes gelöscht statt ergänzt → gleich zurück, alles dabei
  await h.locator('#dabei button', { hasText: 'Raum' }).tap(); assert.equal(await h.locator('#blattT').textContent(), 'Foto 8');
  await h.locator('#loeschen').tap(); await h.waitForTimeout(750); await h.locator('#loeschen').tap(); await h.waitForFunction(() => V.fotos.length === 8);
  await h.locator('#sichern').waitFor();
  assert.equal(await titel(), '✓ Alles dabei'); assert.deepEqual(await zeilen(), []); assert.equal(await h.locator('#dabei').evaluate(e => e.classList.contains('gut')), true);
  await shot('3-alles-da.png');
  // danach ist alles wie sonst: Liste → Foto → Fertig → Liste, normales Blättern
  await h.locator('#sichernZu').tap(); await h.locator('#liste .zeile').first().tap(); assert.match(await h.locator('#blattU').textContent(), /^99\.9001 · \d von 8 · /);
  await h.locator('#fertig').tap(); assert.equal(await h.locator('#sichern').isVisible(), false);

  // Löschen bleibt bei den gemeinten Fotos: nächstes, sonst voriges, sonst zurück zum Sichern; ein neues Foto gehört dazu
  await setze([['EG Küche', 'Übersicht', ''], ['EG Küche', '', ''], ['EG Küche', 'Decke', ''], ['EG Küche', '', ''], ['EG Küche', 'Wand', ''], ['EG Küche', 'Tür', ''], ['EG Küche', 'Boden', ''], ['EG Küche', 'Detail', '']]);
  const loesche = async n => { await h.locator('#loeschen').tap(); await h.waitForTimeout(750); await h.locator('#loeschen').tap(); await h.waitForFunction(n => V.fotos.length === n, n); };
  await h.locator('#zipAuf').tap(); await h.locator('#dabei button', { hasText: '2 Fotos noch ohne Beschreibung' }).tap(); assert.equal(await h.locator('#blattT').textContent(), 'Foto 2');
  await loesche(7); await h.waitForFunction(() => document.getElementById('blattT').textContent === 'Foto 3');
  assert.equal(await h.locator('#blattU').textContent(), 'ohne Beschreibung: 1 von 1', 'nicht das vollständige Foto dazwischen'); assert.equal(await h.locator('#nach').isDisabled(), true);
  await h.setInputFiles('#naechstes', datei); await h.waitForFunction(() => V.fotos.length === 8 && document.getElementById('blattT').textContent === 'Foto 8');
  assert.equal(await h.locator('#blattU').textContent(), 'ohne Beschreibung: 2 von 2'); assert.equal(await h.locator('#nach').isDisabled(), true);
  await loesche(7); await h.waitForFunction(() => document.getElementById('blattT').textContent === 'Foto 3');
  await loesche(6); await h.locator('#sichern').waitFor({ timeout: 5000 }); assert.equal(await h.locator('#blatt').isVisible(), false); assert.equal(await titel(), '✓ Alles dabei');
  await h.locator('#sichernZu').tap();
  await h.setInputFiles('#galerie', [datei, datei]); await h.waitForFunction(() => V.fotos.length === 8 && !document.getElementById('blatt').hidden); await h.locator('#fertig').tap();

  // viele Räume: zwei gezeigt, der Rest auf Antippen
  await setze(['EG Küche', 'EG Flur', 'EG Bad', 'OG Bad', 'KG Keller'].map((r, i) => [r, 'Decke', `P${i * 2 + 1}`]).concat([['EG WC', 'Übersicht', ''], ['EG WC', '', ''], ['', 'Wand', '']]));
  await h.setViewportSize({ width: 375, height: 667 });
  await h.locator('#zipAuf').tap(); await h.locator('#dabei').waitFor();
  assert.deepEqual(await zeilen(), ['Proben P2, P4, P6, P8 fehlen', 'EG Küche: kein Übersichtsfoto', 'EG Flur: kein Übersichtsfoto', '3 weitere Räume ohne Übersicht', '1 Foto noch ohne Beschreibung', '1 Foto noch ohne Raum']);
  await shot('4-kleines-handy.png');
  await h.locator('#dabei .mehr').tap(); assert.equal((await zeilen()).filter(t => /kein Übersichtsfoto/.test(t)).length, 5);
  assert.ok(await h.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // trotzdem sichern
  await h.waitForFunction(() => !document.getElementById('laden').disabled);
  const [dl] = await Promise.all([h.waitForEvent('download'), h.locator('#laden').tap()]); assert.ok(fs.statSync(await dl.path()).size > 1000);
  assert.deepEqual(errors, []);
  console.log(`OK Alles dabei (${browserName}): Hinweise, Stelle öffnen, zurück, neu geprüft, Sichern nie gesperrt`);
  await browser.close(); server.close();
})().catch(async e => { console.error(e); if (browser) await browser.close(); if (server) server.close(); process.exit(1); });
