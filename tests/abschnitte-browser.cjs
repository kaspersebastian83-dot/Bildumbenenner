// FotoKit Vor Ort 1.5.0 / FotoKit 2.14.0 – Abschnitte (z. B. Wohnungen): node tests/abschnitte-browser.cjs [chromium]
// Handy: Abschnitt oben wählen, gilt für die folgenden Fotos (Raum fängt neu an), Liste nach Abschnitt und Raum, einzelnes Foto ändern,
// umbenennen, „Alles dabei?“ je Wohnung, ZIP. PC: Abschnitt je Foto in „Raum / Abschnitt“, nur leere Felder, Hinweis auf Fotos, die ihn nur erben.
// Nur erfundene Werte.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const playwright = require('playwright'), ui = require('./fk-ui.cjs'), browserName = process.argv[2] || 'chromium', root = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS, A = '99.9001 Musterstraße Teststadt Abc';
let browser, server;
(async () => {
  server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const basis = `http://127.0.0.1:${server.address().port}/`;
  browser = await playwright[browserName].launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
  const errors = [], beobachten = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); };
  const shot = async (p, name) => { if (SHOTS){ await p.waitForTimeout(600); await p.screenshot({ path: path.join(SHOTS, name) }); } };

  /* ---------- Handy ---------- */
  const handy = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: browserName === 'chromium', hasTouch: true, acceptDownloads: true });
  const h = await handy.newPage(); beobachten(h); await h.goto(basis + 'vorort.html');
  let nr = 0;
  const datei = async () => ({ name: 'image.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(await h.evaluate(async i => { const c = document.createElement('canvas'); c.width = 400 + i; c.height = 300; const g = c.getContext('2d'); g.fillStyle = `hsl(${i * 47},24%,62%)`; g.fillRect(0, 0, 500, 300); g.fillStyle = 'rgba(25,30,35,.55)'; g.fillRect(60 + i * 9, 50, 170, 90); return [...new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg'))).arrayBuffer())]; }, nr++)) });
  const text = s => h.locator(s).textContent();
  const mach = async (id, was, raum) => { const n = await h.evaluate(() => V.fotos.length); await h.setInputFiles('#' + id, await datei()); await h.waitForFunction(n => V.fotos.length === n + 1 && !document.getElementById('blatt').hidden && document.getElementById('blattT').textContent === `Foto ${n + 1}`, n);
    if (raum) await h.evaluate(r => { V.fotos[AKT].raum = r; sichere(); raumZeile(); }, raum); if (was) await h.locator('#was .chip', { hasText: was }).tap(); };
  assert.equal(await h.locator('#abAuf').isVisible(), false, 'erst das Projekt');
  await h.locator('#projekt').click(); await h.locator('#nr').fill('99.9001'); await h.locator('#nrOkKnopf').click(); await h.locator('#projektBlatt').waitFor({ state: 'hidden' });
  assert.equal(await text('#abT'), 'Abschnitt, z. B. Wohnung');
  // ohne Abschnitt bleibt alles wie bisher
  await mach('kamera', 'Übersicht', 'EG Flur'); assert.equal(await h.locator('#fAbAuf').isVisible(), false); await h.locator('#fertig').tap();
  assert.equal(await h.locator('#liste .abk').count(), 0);
  await h.locator('#abAuf').tap(); await h.locator('#abBlatt').waitFor();
  assert.deepEqual(await h.locator('#abNeu .chip').allTextContents(), ['Whg. 1', 'Whg. 2', 'Whg. 3', 'Treppenhaus', 'Keller', 'Außen', 'Dachboden']); assert.equal(await h.locator('#abDaBox').isVisible(), false);
  await shot(h, '1-abschnitt-waehlen.png');
  await h.locator('#abNeu .chip', { hasText: 'Whg. 1' }).tap(); assert.equal(await h.locator('#abBlatt').isVisible(), false); assert.equal(await text('#abT'), 'Whg. 1');
  // gilt für die folgenden Fotos; der Raum aus dem Flur davor wird nicht mitgenommen, innerhalb der Wohnung schon
  await mach('kamera', 'Übersicht'); assert.equal(await text('#raumT'), 'Raum wählen'); assert.equal(await text('#fAbAuf'), 'Whg. 1');
  await h.evaluate(() => { V.fotos[AKT].raum = 'EG Küche'; sichere(); raumZeile(); });
  await mach('naechstes', 'Decke'); assert.equal(await text('#raumT'), 'EG Küche'); assert.equal(await text('#raumU'), 'wie beim Foto davor');
  assert.deepEqual(await h.evaluate(() => { const i = document.querySelector('#blatt .blatt-inhalt'); return i.scrollHeight <= i.clientHeight; }), true, 'Beschreiben weiter ohne Scrollen');
  await shot(h, '2-foto-beschreiben.png'); await h.locator('#fertig').tap();
  // Lage ergänzen: alle Fotos der Wohnung heißen um
  await h.locator('#abAuf').tap(); assert.deepEqual(await h.locator('#abDa .chip').allTextContents(), ['Whg. 1 · 2', 'ohne Abschnitt']); assert.equal(await h.locator('#abUm').isVisible(), false);
  await h.locator('#fAb').fill('Whg. 1 EG links'); assert.match(await text('#abUm'), /„Whg\. 1“ heißt jetzt „Whg\. 1 EG links“ \(2 Fotos\)/); await h.locator('#abUm').tap();
  assert.deepEqual(await h.evaluate(() => [V.abschnitt, ...V.fotos.map(f => f.abschnitt || '')]), ['Whg. 1 EG links', '', 'Whg. 1 EG links', 'Whg. 1 EG links']);
  // zweite Wohnung: frei eingetippt; nächste freie Nummer vorgeschlagen
  await h.locator('#abAuf').tap(); assert.deepEqual((await h.locator('#abNeu .chip').allTextContents()).slice(0, 3), ['Whg. 2', 'Whg. 3', 'Whg. 4']);
  await h.locator('#fAb').fill('  Whg. 2   EG rechts '); await h.locator('#fAb').press('Enter');
  // 1.9.1: Umbenennen oder neuer Abschnitt? Die Eingabetaste entscheidet das nicht
  assert.equal(await h.locator('#abBlatt').isVisible(), true); assert.equal(await h.evaluate(() => V.abschnitt), 'Whg. 1 EG links'); assert.match(await text('#abOk'), /Neuer Abschnitt.*„Whg\. 2 EG rechts“ für die folgenden Fotos/s); await h.locator('#abOk').tap(); assert.equal(await text('#abT'), 'Whg. 2 EG rechts');
  await mach('kamera', 'Decke', 'EG Küche'); await mach('naechstes', 'Wand');
  // einzelnes älteres Foto ändern: nur dieses, der gewählte Abschnitt bleibt
  await h.locator('#fertig').tap(); await h.locator('#liste .zeile[data-nr="1"]').tap(); assert.equal(await text('#fAbAuf'), 'Abschnitt wählen'); await h.locator('#fAbAuf').tap();
  assert.equal(await text('#abErkl'), 'Gilt nur für dieses Foto.'); await h.locator('#abNeu .chip', { hasText: 'Treppenhaus' }).tap(); assert.equal(await h.locator('#blatt').isVisible(), true);
  assert.deepEqual(await h.evaluate(() => [V.fotos[0].abschnitt, V.abschnitt]), ['Treppenhaus', 'Whg. 2 EG rechts']); await h.locator('#fertig').tap();
  // zurück in Wohnung 1 (andere Schreibweise trifft denselben Abschnitt), ein Foto ohne Abschnitt
  await h.locator('#abAuf').tap(); await h.locator('#fAb').fill('whg. 1 eg LINKS'); await h.locator('#abOk').tap(); assert.equal(await text('#abT'), 'Whg. 1 EG links');
  await mach('kamera', 'Detail', 'EG Bad'); await h.locator('#fertig').tap();
  assert.deepEqual(await h.locator('#liste .abk, #liste .raumk').evaluateAll(l => l.map(x => `${x.className}|${x.firstChild.textContent}|${x.querySelector('span').textContent}`)),
    ['abk|Whg. 1 EG links|3 Fotos', 'raumk|EG Bad|1 Foto', 'raumk|EG Küche|2 Fotos', 'abk|Whg. 2 EG rechts|2 Fotos', 'raumk|EG Küche|2 Fotos', 'abk|Treppenhaus|1 Foto', 'raumk|EG Flur|1 Foto']);
  assert.ok(await h.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await shot(h, '3-liste.png');
  await h.locator('#abAuf').tap(); await shot(h, '4-abschnitt-wechseln.png'); await h.locator('#abDa .chip', { hasText: 'ohne Abschnitt' }).tap(); await mach('kamera', 'Wand', 'KG Heizung'); await h.locator('#fertig').tap();
  await h.reload(); await h.locator('#abAuf').waitFor(); assert.equal(await h.evaluate(() => V.fotos.filter(f => f.abschnitt).length), 6, 'nach dem Neuladen noch da');
  // „Alles dabei?“ je Wohnung; ein nachgeholtes Foto bekommt Abschnitt und Raum des gezeigten
  await h.locator('#zipAuf').tap(); await h.locator('#dabei').waitFor();
  const zeilen = () => h.locator('#dabei button b').allTextContents();
  assert.deepEqual(await zeilen(), ['Whg. 2 EG rechts, EG Küche: kein Übersichtsfoto', 'Whg. 1 EG links, EG Bad: kein Übersichtsfoto', 'KG Heizung: kein Übersichtsfoto', '1 Foto noch ohne Abschnitt']);
  await shot(h, '5-alles-dabei.png');
  await h.locator('#dabei button', { hasText: 'Whg. 2' }).tap(); await mach('naechstes', 'Übersicht'); assert.deepEqual(await h.evaluate(() => [V.fotos[AKT].abschnitt, V.fotos[AKT].raum]), ['Whg. 2 EG rechts', 'EG Küche']);
  await h.locator('#fertig').tap(); await h.locator('#dabei').waitFor(); assert.equal((await zeilen()).some(t => /Whg\. 2/.test(t)), false);
  await h.waitForFunction(() => !document.getElementById('laden').disabled);
  const [dl] = await Promise.all([h.waitForEvent('download'), h.locator('#laden').tap()]), zip = fs.readFileSync(await dl.path());
  const j = await h.evaluate(() => austausch(V.fotos.map(dateiName))); assert.equal(j.fassung, 1);
  assert.deepEqual(j.fotos.map(f => f.abschnitt), ['Treppenhaus', 'Whg. 1 EG links', 'Whg. 1 EG links', 'Whg. 2 EG rechts', 'Whg. 2 EG rechts', 'Whg. 1 EG links', '', 'Whg. 2 EG rechts']);

  /* ---------- PC ---------- */
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 })).newPage(); beobachten(page); page.on('dialog', d => d.accept());
  await page.goto(basis + 'index.html');
  const canWrite = await page.evaluate(async () => { try{ const d = await navigator.storage.getDirectory(), x = await d.getFileHandle('probe', { create: true }); if (!('showDirectoryPicker' in window) || !x.createWritable) return false; const w = await x.createWritable(); await w.write('t'); await w.close(); return true; }catch{ return false; } });
  if (!canWrite){ console.log(`SKIP FotoKit-Teil (${browserName}): kein schreibbarer Ordnerzugriff`); assert.deepEqual(errors, []); await browser.close(); server.close(); return; }
  await page.evaluate(async a => {
    const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(a, { create: true }), d = await p.getDirectoryHandle('Fotos', { create: true });
    const c = document.createElement('canvas'); c.width = 80; c.height = 60; c.getContext('2d').fillRect(0, 0, 80, 60);
    const w = await (await d.getFileHandle('IMG_0001.jpg', { create: true })).createWritable(); await w.write(await new Promise(r => c.toBlob(r, 'image/jpeg'))); await w.close(); window.showDirectoryPicker = async () => p;
  }, A);
  await ui.oeffnen(page); await page.waitForFunction(() => !document.body.inert && document.querySelectorAll('#list .row').length === 1);
  const einlesen = async () => {
    await page.click('#btnMehr'); const [ch] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#mosaikMehrPop #mehrHandy').click()]); await ch.setFiles({ name: 'Handy.zip', mimeType: 'application/zip', buffer: zip }); await page.locator('#dlgHandy').waitFor();
  };
  await einlesen();
  const pruef = await page.locator('#hzPruef').textContent(); assert.match(pruef, /✓ 3 Abschnitte: Treppenhaus, Whg\. 1 EG links, Whg\. 2 EG rechts/); assert.match(pruef, /⚠ 1 Foto ohne Abschnitt/);
  assert.deepEqual(await page.locator('#hzTabelle th').allTextContents(), ['', 'Datei', 'Beschreibung', 'Abschnitt', 'Probe']); await shot(page, '6-fotokit-einlesen.png');
  await page.locator('#hzLos').click(); await page.waitForFunction(() => /vom Handy eingelesen/.test(document.getElementById('banner').textContent) && !document.body.inert, null, { timeout: 15000 });
  const b = await page.locator('#banner').textContent(); assert.match(b, /Abschnitt bei 7 Fotos/); assert.match(b, /⚠ 1 Foto ohne eigenen Abschnitt steht jetzt bei „Whg\. 1 EG links“/); assert.match(b, /„Nach Abschnitt“ fasst sie zusammen/);
  const abschnitte = () => page.evaluate(async a => { const d = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle(a)).getDirectoryHandle('_Spektron')).getDirectoryHandle('FotoKit'); const o = JSON.parse(await (await (await d.getFileHandle('_Bildumbenenner.json')).getFile()).text()); return Object.entries(o.bilder).filter(([n]) => /Handy/.test(n)).sort(([x], [y]) => x < y ? -1 : 1).map(([, v]) => v.abschnitt || ''); }, A).catch(() => []);
  const soll = j.fotos.map(f => f.abschnitt), bis = async s => { for (let t = Date.now(); Date.now() - t < 10000;){ if (JSON.stringify(await abschnitte()) === JSON.stringify(s)) return; await page.waitForTimeout(150); } assert.deepEqual(await abschnitte(), s); };
  await bis(soll);
  await page.locator('#bHandyZeigen').click(); assert.equal(await page.locator('#fSec').inputValue(), 'Treppenhaus'); assert.equal(await page.locator('#fDesc').inputValue(), 'EG Flur, Übersicht'); await shot(page, '7-fotokit.png');
  // von Hand geändert → dieselbe ZIP noch einmal ändert nichts
  await page.locator('#fSec').fill('Hausflur'); await page.locator('#fSec').press('Tab'); await einlesen(); await page.locator('#hzLos').click();
  await page.waitForFunction(() => /schon da/.test(document.getElementById('banner').textContent) && !document.body.inert, null, { timeout: 15000 }); await bis(['Hausflur', ...soll.slice(1)]);
  assert.deepEqual(errors, []);
  console.log(`OK Abschnitte (${browserName}): wählen, wechseln, umbenennen, Liste, „Alles dabei?“ je Wohnung, ZIP → FotoKit „Raum / Abschnitt“`);
  await browser.close(); server.close();
})().catch(async e => { console.error(e); if (browser) await browser.close(); if (server) server.close(); process.exit(1); });
