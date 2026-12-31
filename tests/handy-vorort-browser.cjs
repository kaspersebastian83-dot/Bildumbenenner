// FotoKit 2.11.0 – Fotos vom Handy: node tests/handy-vorort-browser.cjs [chromium]
// Ende zu Ende im echten Browser: In „FotoKit Vor Ort“ (vorort.html, Handy-Größe) drei Fotos aufnehmen, Raum per Chip, Beschreibung
// und Probe-Nr. eingeben, als ZIP speichern. Dann in FotoKit (synthetisches OPFS-Projekt) „Mehr …“ › „Fotos vom Handy einlesen …“:
// Vorschau, Fotos in „Fotos/Handy TT.MM.JJJJ“ (Originalbytes), Beschreibung „Raum, Text“ und Probe-Nr. nur in leere Felder,
// dieselbe ZIP noch einmal → nichts doppelt, ZIP eines anderen Projekts → abgelehnt, nichts geschrieben. Nur erfundene Werte.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const playwright = require('playwright');
const ui = require('./fk-ui.cjs');
const browserName = process.argv[2] || 'chromium';
const root = path.join(__dirname, '..');
const A = '99.9001 Musterstraße Teststadt Abc';
const SHOTS = process.env.SHOTS;
const zlib = require('node:zlib');
/** ZIP in Node bauen (für Gegenproben): gepackt = „deflate“ statt ungepackt */
function baueZip(eintraege, gepackt){
  const teile = [], zentral = []; let ofs = 0;
  for (const e of eintraege){
    const nm = Buffer.from(e.name, 'utf8'), roh = Buffer.from(e.daten), daten = gepackt ? zlib.deflateRawSync(roh) : roh, crc = zlib.crc32(roh);
    const methode = e.methode != null ? e.methode : gepackt ? 8 : 0;
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(0x0800, 6); l.writeUInt16LE(methode, 8);
    l.writeUInt32LE(crc, 14); l.writeUInt32LE(daten.length, 18); l.writeUInt32LE(roh.length, 22); l.writeUInt16LE(nm.length, 26);
    const z = Buffer.alloc(46); z.writeUInt32LE(0x02014b50, 0); z.writeUInt16LE(20, 4); z.writeUInt16LE(20, 6); z.writeUInt16LE(0x0800, 8); z.writeUInt16LE(methode, 10);
    z.writeUInt32LE(crc, 16); z.writeUInt32LE(daten.length, 20); z.writeUInt32LE(roh.length, 24); z.writeUInt16LE(nm.length, 28); z.writeUInt32LE(ofs, 42);
    teile.push(l, nm, daten); zentral.push(z, nm); ofs += 30 + nm.length + daten.length;
  }
  const cd = Buffer.concat(zentral), ende = Buffer.alloc(22);
  ende.writeUInt32LE(0x06054b50, 0); ende.writeUInt16LE(eintraege.length, 8); ende.writeUInt16LE(eintraege.length, 10); ende.writeUInt32LE(cd.length, 12); ende.writeUInt32LE(ofs, 16);
  return Buffer.concat([...teile, cd, ende]);
}
let browser, server;
const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(250); await page.screenshot({ path: path.join(SHOTS, name) }); } };
(async () => {
  server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const basis = `http://127.0.0.1:${server.address().port}/`;
  browser = await playwright[browserName].launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
  const errors = [];
  const beobachten = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); };

  /* ---------- Handy: FotoKit Vor Ort ---------- */
  const handy = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: browserName === 'chromium', hasTouch: true, acceptDownloads: true });
  const h = await handy.newPage(); beobachten(h);
  await h.goto(basis + 'vorort.html');
  const jpeg = i => h.evaluate(async i => {
    const c = document.createElement('canvas'); c.width = 400 + i * 40; c.height = 300;
    const g = c.getContext('2d'); g.fillStyle = `hsl(${30 + i * 80},25%,${45 + i * 8}%)`; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = 'rgba(20,20,20,.5)'; g.beginPath(); g.ellipse(c.width / 2, 90, 140, 50, 0, 0, 7); g.fill();
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9));
    return [...new Uint8Array(await b.arrayBuffer())];
  }, i).then(a => Buffer.from(a));
  const bilder = [await jpeg(0), await jpeg(1), await jpeg(2)];
  assert.equal(await h.locator('#pille').textContent(), 'Noch keine Fotos');
  assert.equal(await h.locator('#zipAuf').isDisabled(), true);
  await h.locator('#projekt').click();
  await h.locator('#nr').fill('99,9001');
  assert.equal(await h.locator('#nr').inputValue(), '99.9001', 'Komma wird zum Punkt (Zahlentastatur)');
  await h.locator('#nrOkKnopf').click();
  await h.locator('#projektBlatt').waitFor({ state: 'hidden' });
  assert.equal(await h.locator('#projekt').textContent(), '99.9001');
  assert.deepEqual(await h.evaluate(() => [{ type: '', name: 'IMG_1234.HEIC' }, { type: '', name: 'bild.png' }, { type: 'image/jpeg', name: 'x.jpg' }, { type: '', name: '' }, { type: '', name: 'notiz.pdf' }, { type: 'image/avif', name: 'a.avif' }].map(f => { const t = typVon(f); return t && endung(t); })),
    ['heic', 'png', 'jpg', 'jpg', null, null], 'Fototyp ohne MIME aus der Endung, nicht lesbare Typen abgelehnt (Codex #101)');
  assert.deepEqual(await h.evaluate(() => ['99.12', '99.123456', '99.1', '99.1234567'].map(nrOk)), [true, true, false, false], 'Projekt-Nr. wie FotoKit: 2–6 Ziffern nach dem Punkt');
  await shot(h, 'vorort-0-start.png');
  // Foto 1: Kamera → Blatt öffnet sich; alles auf einem Bildschirm (kein Scrollen), Raum über das Blatt von unten
  assert.equal(await h.locator('#leer').isVisible(), true, 'leere Liste zeigt die drei Schritte');
  await h.setInputFiles('#kamera', { name: 'image.jpg', mimeType: 'image/jpeg', buffer: bilder[0] });
  await h.locator('#blatt').waitFor();
  assert.equal(await h.locator('#blattT').textContent(), 'Foto 1');
  assert.deepEqual(await h.evaluate(() => { const i = document.querySelector('#blatt .blatt-inhalt'); return [i.scrollHeight <= i.clientHeight, document.getElementById('proben').getBoundingClientRect().bottom <= document.querySelector('.blatt-fuss').getBoundingClientRect().top]; }), [true, true], 'Beschreiben ohne Scrollen (390 × 844)');
  const was = name => h.locator('#was').getByRole('button', { name, exact: true });
  const tippe = async t => { await h.locator('#fText').click(); await h.locator('#fText').pressSequentially(t); await h.locator('#fText').blur(); };
  assert.equal(await h.locator('#raumT').textContent(), 'Raum wählen');
  await h.locator('#raumAuf').click();
  await h.locator('#raumBlatt').waitFor();
  await h.locator('#geschosse .chip', { hasText: 'KG' }).click();
  await h.locator('#raeume .chip', { hasText: 'Heizung' }).click();
  await h.locator('#raumBlatt').waitFor({ state: 'hidden' });   // Geschoss + Raum gewählt → Blatt geht von selbst zu
  assert.equal(await h.locator('#raumT').textContent(), 'KG Heizung');
  // ein Antipper benennt das Foto, Tippen ergänzt hinter „, “; noch einmal antippen nimmt das Wort wieder heraus
  await was('Wand').click();
  assert.equal(await h.locator('#fText').inputValue(), 'Wand');
  await was('Decke').click();
  assert.equal(await h.locator('#fText').inputValue(), 'Wand, Decke');
  await was('Wand').click();
  assert.equal(await h.locator('#fText').inputValue(), 'Decke');
  await tippe('verrußt über dem Kessel');
  assert.equal(await h.locator('#fText').inputValue(), 'Decke, verrußt über dem Kessel');
  assert.equal(await was('Decke').getAttribute('aria-pressed'), 'true');
  // Foto 2 über „Nächstes Foto“: Raum vom Foto davor übernommen; Wechsel nur des Geschosses, dann des Raums
  await h.setInputFiles('#naechstes', { name: 'image.jpg', mimeType: 'image/jpeg', buffer: bilder[1] });
  await h.waitForFunction(() => document.getElementById('blattT').textContent === 'Foto 2');
  assert.equal(await h.locator('#raumT').textContent(), 'KG Heizung');
  assert.equal(await h.locator('#raumU').textContent(), 'wie beim Foto davor');
  await h.locator('#raumAuf').click();
  await h.locator('#geschosse .chip', { hasText: 'EG' }).click();
  assert.equal(await h.locator('#fRaum').inputValue(), 'EG Heizung', 'Geschoss-Chip tauscht nur das Geschoss');
  assert.equal(await h.locator('#raumBlatt').isVisible(), true);
  // 1.5.1: Geschosse bis 7. OG, dann DG
  assert.deepEqual(await h.locator('#geschosse .chip').allTextContents(), ['KG', 'EG', '1. OG', '2. OG', '3. OG', '4. OG', '5. OG', '6. OG', '7. OG', 'DG', 'außen']);
  for (const g of ['7. OG', 'DG', 'EG']){
    await h.locator('#geschosse').getByRole('button', { name: g, exact: true }).click();
    assert.equal(await h.locator('#fRaum').inputValue(), g + ' Heizung');
  }
  // 1.5.2: eingetippter Text bleibt neben dem Raum-Knopf stehen, das Blatt bleibt dann offen; Vorhandenes ersetzt der Knopf ganz
  const raumKnopf = name => h.locator('#raeume').getByRole('button', { name, exact: true });
  await h.locator('#fRaum').fill('EG links');
  await raumKnopf('Bad').click();
  assert.equal(await h.locator('#fRaum').inputValue(), 'EG Bad links');
  assert.equal(await raumKnopf('Bad').getAttribute('aria-pressed'), 'true');
  await raumKnopf('Flur').click();
  assert.equal(await h.locator('#fRaum').inputValue(), 'EG Flur links');
  await h.waitForTimeout(400);
  assert.equal(await h.locator('#raumBlatt').isVisible(), true);
  await h.locator('#raumOk').click();
  await h.locator('#was').getByRole('button', { name: 'Wand', exact: true }).click();
  assert.equal(await h.locator('#raumT').textContent(), 'EG Flur links', 'Schnellwort lässt den Raum stehen');
  await h.locator('#was').getByRole('button', { name: 'Wand', exact: true }).click();
  await h.locator('#raumAuf').click();
  await h.locator('#raeume .chip', { hasText: 'Küche' }).click();
  await h.locator('#raumBlatt').waitFor({ state: 'hidden' });
  assert.equal(await h.locator('#raumT').textContent(), 'EG Küche');
  assert.equal(await h.locator('#raumU').textContent(), '');
  // frühere Beschreibung als „↺“; „1,5 m“ bleibt beim Antippen eines Worts ganz
  assert.equal(await h.locator('#was .chip.zul').count(), 1);
  await tippe('Riss ca. 1,5 m');
  await was('Wand').click();
  assert.equal(await h.locator('#fText').inputValue(), 'Wand, Riss ca. 1,5 m');
  await h.locator('#fText').click();   // alles markieren und überschreiben
  await h.locator('#fText').press('ControlOrMeta+A');
  await h.locator('#fText').pressSequentially('Wandputz');
  await h.locator('#fText').blur();
  assert.equal(await h.locator('#fText').inputValue(), 'Wandputz');
  // Probe: Vorschlag der nächsten Nummer
  assert.equal(await h.locator('#proben .chip[aria-pressed="true"]').textContent(), 'keine');
  // „andere“: eigene Nummer tippen; ein Tipp auf einen Chip gilt auch, solange das Feld noch den Fokus hat
  const probeChip = t => h.locator('#proben .chip').filter({ hasText: t });
  await probeChip('andere').click();
  await h.locator('#fProbe').pressSequentially('MP 7');
  await probeChip('keine').click();
  assert.equal(await h.locator('#proben .chip[aria-pressed="true"]').textContent(), 'keine');
  assert.equal(await h.evaluate(() => V.fotos[AKT].probe), '');
  assert.equal(await h.locator('#fProbe').isHidden(), true);
  await probeChip('andere').click();
  await h.locator('#fProbe').pressSequentially('MP 7');
  await h.locator('#fProbe').press('Enter');
  assert.equal(await h.locator('#proben .chip[aria-pressed="true"]').textContent(), 'MP 7');
  assert.equal(await h.locator('#fProbe').isHidden(), true);
  await probeChip('andere').click();
  await probeChip('andere').click();   // wieder zu, Nummer bleibt
  assert.equal(await h.locator('#fProbe').isHidden(), true);
  assert.equal(await h.evaluate(() => V.fotos[AKT].probe), 'MP 7');
  await probeChip('MP 7').click();   // gewählten Chip antippen = wieder keine
  assert.equal(await h.locator('#proben .chip[aria-pressed="true"]').textContent(), 'keine');
  await h.locator('#proben .chip', { hasText: 'P1 (nächste)' }).click();
  assert.equal(await h.locator('#proben .chip[aria-pressed="true"]').textContent(), 'P1');
  assert.equal(await h.locator('#proben .chip', { hasText: '(nächste)' }).count(), 0, 'P2 erst beim nächsten Foto (1.11.0)');
  await shot(h, 'vorort-2-beschreiben.png');
  await h.locator('#raumAuf').click();
  await h.locator('#wie .chip', { hasText: 'KG Heizung' }).waitFor();
  await shot(h, 'vorort-3-raum.png');
  await h.locator('#raumGrau').click({ position: { x: 20, y: 20 } });
  await h.locator('#raumBlatt').waitFor({ state: 'hidden' });
  assert.equal(await h.locator('#raumT').textContent(), 'EG Küche');
  // blättern: Pfeil auf dem Foto und Wischen
  await h.locator('#vor').click();
  await h.waitForFunction(() => document.getElementById('blattT').textContent === 'Foto 1');
  assert.equal(await h.locator('#fText').inputValue(), 'Decke, verrußt über dem Kessel');
  await h.locator('#nach').click();
  await h.waitForFunction(() => document.getElementById('blattT').textContent === 'Foto 2');
  const wische = (dx, dy = 0) => h.evaluate(([dx, dy]) => {
    const R = document.getElementById('fotoRahmen'), r = R.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const t = (art, cx, cy) => { const e = new Event(art, { bubbles: true }); Object.defineProperty(e, 'changedTouches', { value: [{ clientX: cx, clientY: cy }] }); R.dispatchEvent(e); };
    t('touchstart', x, y); t('touchend', x + dx, y + dy);
  }, [dx, dy]);
  await wische(120);   // nach rechts wischen = Foto davor
  await h.waitForFunction(() => document.getElementById('blattT').textContent === 'Foto 1');
  await wische(-30); await wische(-80, 200);   // zu kurz bzw. eher senkrecht: bleibt
  assert.equal(await h.locator('#blattT').textContent(), 'Foto 1');
  await wische(-120);
  await h.waitForFunction(() => document.getElementById('blattT').textContent === 'Foto 2');
  await wische(-120);   // kein Foto dahinter: bleibt
  assert.equal(await h.locator('#blattT').textContent(), 'Foto 2');
  // Foto antippen = groß zum Ansehen und Markieren (ab 1.3.0, ausführlich in markierung-browser.cjs), „Fertig“ = zurück
  await h.locator('#blattBild').tap();
  await h.locator('#mark').waitFor();
  assert.ok(await h.locator('#buehne').evaluate(e => e.getBoundingClientRect().height > innerHeight * .6), 'Foto groß');
  await h.locator('#markOk').tap();
  await h.locator('#mark').waitFor({ state: 'hidden' });
  await h.locator('#fertig').click();
  // Löschen fragt erst nach: ein versehentlicher Tipper löscht nichts
  await h.setInputFiles('#galerie', { name: 'falsch.jpg', mimeType: 'image/jpeg', buffer: bilder[0] });
  await h.waitForFunction(() => document.getElementById('blattT').textContent === 'Foto 3' && !document.getElementById('blatt').hidden);
  await h.locator('#loeschen').click();
  assert.equal(await h.locator('#loeschen').textContent(), 'Löschen?');
  assert.equal(await h.evaluate(() => V.fotos.length), 3);
  await h.waitForTimeout(750);   // ein schneller zweiter Tipp zählt nicht (1.11.0, feinschliff-browser.cjs)
  await h.locator('#loeschen').click();
  await h.waitForFunction(() => V.fotos.length === 2 && document.getElementById('blattT').textContent === 'Foto 2');
  assert.equal(await h.locator('#loeschen').textContent(), '🗑');
  await h.locator('#fertig').click();
  // Foto 3 aus der Galerie: kein Raum geraten, ohne Beschreibung → gelb in der Liste
  await h.setInputFiles('#galerie', { name: 'image.jpg', mimeType: 'image/jpeg', buffer: bilder[2] });
  await h.waitForFunction(() => document.getElementById('blattT').textContent === 'Foto 3' && !document.getElementById('blatt').hidden);
  assert.equal(await h.locator('#raumT').textContent(), 'Raum wählen');
  await h.locator('#fertig').click();
  await h.waitForFunction(() => document.querySelectorAll('#liste .zeile').length === 3);
  assert.equal(await h.locator('#pille').textContent(), '3 Fotos · 1 offen');
  assert.equal(await h.locator('#liste .zeile.leer').count(), 1);
  assert.match(await h.locator('#listeHin').textContent(), /Noch nicht gesichert/);
  // Liste: nach Raum gruppiert, Neuestes oben; Kamera unten; ZIP oben, gelb solange nicht gesichert
  assert.deepEqual(await h.locator('#liste .raumk').evaluateAll(l => l.map(x => x.firstChild.textContent)), ['Ohne Raum', 'EG Küche', 'KG Heizung']);
  assert.deepEqual(await h.locator('#liste .zeile').evaluateAll(l => l.map(z => [z.dataset.nr, z.querySelector('b').textContent, z.querySelector('small').textContent, z.querySelector('.pr') ? z.querySelector('.pr').textContent : ''])),
    [['3', 'Beschreibung fehlt', 'Antippen zum Ergänzen', ''], ['2', 'Wandputz', '', 'P1'], ['1', 'Decke', 'verrußt über dem Kessel', '']]);
  assert.deepEqual(await h.locator('#filter .vo-f').allTextContents(), ['Alle 3', 'Offen 1', 'Mit Probe 1', '☑ Mehrere']);
  assert.equal(await h.locator('#zipAuf').evaluate(b => b.classList.contains('offen')), true);
  assert.equal(await h.evaluate(() => { const k = document.getElementById('kameraKnopf').getBoundingClientRect(); return k.bottom > innerHeight - 40 && k.height >= 60 && k.width > innerWidth * .6; }), true, 'Kamera groß in der Fußleiste');
  await shot(h, 'vorort-1-liste.png');
  await h.locator('#filter .vo-f', { hasText: 'Offen' }).click();
  assert.deepEqual(await h.locator('#liste .zeile').evaluateAll(l => l.map(z => z.dataset.nr)), ['3']);
  await h.locator('#filter .vo-f', { hasText: 'Alle' }).click();
  // nach Neuladen ist alles noch da (localStorage + IndexedDB)
  await h.reload();
  await h.waitForFunction(() => document.querySelectorAll('#liste .zeile').length === 3);
  assert.equal(await h.locator('#projekt').textContent(), '99.9001');
  assert.equal(await h.locator('#liste .zeile').nth(1).locator('b').textContent(), 'Wandputz');
  // Als ZIP: Hinweis auf das offene Foto, ZIP entsteht schon beim Öffnen, „Nur auf dem Handy speichern“ lädt sie herunter
  await h.locator('#zipAuf').click();
  await h.locator('#sichern').waitFor();
  await h.waitForFunction(() => !document.getElementById('laden').disabled);
  assert.match(await h.locator('#dabei').textContent(), /1 Foto noch ohne Beschreibung/);
  assert.match(await h.locator('#sichernMeldung').textContent(), /^ZIP bereit: 99\.9001_FotoKit_Handy_\d{4}-\d{2}-\d{2}_\d{4}\.zip/);
  await shot(h, 'vorort-4-zip.png');
  const [dl] = await Promise.all([h.waitForEvent('download'), h.locator('#laden').click()]);
  const zip = fs.readFileSync(await dl.path());
  const zipName = dl.suggestedFilename();
  assert.match(zipName, /^99\.9001_FotoKit_Handy_/);
  await h.locator('#sichernZu').click();
  assert.equal(await h.locator('#pille').textContent(), '3 Fotos · 1 offen');
  // Inhalt der ZIP: ungepackt, Originalbytes, Austauschdatei Fassung 1
  const eintraege = []; for (let p = 0; zip.readUInt32LE(p) === 0x04034b50;) { const n = zip.readUInt32LE(p + 18), nl = zip.readUInt16LE(p + 26), name = zip.toString('utf8', p + 30, p + 30 + nl); eintraege.push({ name, daten: zip.subarray(p + 30 + nl, p + 30 + nl + n) }); p += 30 + nl + n; }
  const j = JSON.parse(eintraege.find(e => e.name === 'fotokit-handy.json').daten.toString('utf8'));
  assert.equal(j.art, 'fotokit-handy'); assert.equal(j.fassung, 1); assert.equal(j.projektNr, '99.9001');
  assert.deepEqual(j.fotos.map(f => [f.raum, f.beschreibung, f.probe]), [['KG Heizung', 'Decke, verrußt über dem Kessel', ''], ['EG Küche', 'Wandputz', 'P1'], ['', '', '']]);
  const fotoNamen = j.fotos.map(f => f.datei);
  fotoNamen.forEach(n => assert.match(n, /^Fotos\/99\.9001_Handy_\d{8}_\d{4}_[a-z0-9]{5}_0[124]\.jpg$/));   // Nr. 3 war das gelöschte Foto, die Nummer wird nicht neu vergeben
  fotoNamen.forEach((n, i) => assert.ok(eintraege.find(e => e.name === n).daten.equals(bilder[i]), 'Foto in Originalgröße, unverändert'));
  assert.ok(eintraege.some(e => e.name === 'Liste.txt'));
  const tag = (() => { const d = new Date(j.fotos[0].aufgenommen); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`; })();

  /* ---------- PC: FotoKit ---------- */
  const pc = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await pc.newPage(); beobachten(page);
  page.on('dialog', d => d.accept());
  await page.goto(basis + 'index.html');
  const canWrite = await page.evaluate(async () => {
    try { const d = await navigator.storage.getDirectory(), x = await d.getFileHandle('probe', { create: true });
      if (!('showDirectoryPicker' in window) || !x.createWritable) return false;
      const w = await x.createWritable(); await w.write('test'); await w.close(); return true;
    } catch { return false; }
  });
  if (!canWrite) { console.log(`SKIP FotoKit-Teil (${browserName}): kein schreibbarer Ordnerzugriff`); assert.deepEqual(errors, []); await browser.close(); server.close(); return; }
  await page.evaluate(async a => {
    const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(a, { create: true });
    const d = await p.getDirectoryHandle('Fotos', { create: true });
    const c = document.createElement('canvas'); c.width = 80; c.height = 60; c.getContext('2d').fillRect(0, 0, 80, 60);
    const w = await (await d.getFileHandle('IMG_0001.jpg', { create: true })).createWritable(); await w.write(await new Promise(r => c.toBlob(r, 'image/jpeg'))); await w.close();
    window.showDirectoryPicker = async () => p;
  }, A);
  await ui.oeffnen(page);
  await page.waitForFunction(() => !document.body.inert && document.querySelectorAll('#list .row').length === 1);
  const einlesen = async (buffer, name = zipName) => {
    await page.click('#btnMehr');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#mosaikMehrPop #mehrHandy').click()]);
    await chooser.setFiles({ name, mimeType: 'application/zip', buffer });
  };
  await einlesen(zip);
  await page.locator('#dlgHandy').waitFor();
  assert.match(await page.locator('#hzPruef').textContent(), /✓ Projekt 99\.9001 passt zum offenen Projekt/);
  assert.match(await page.locator('#hzPruef').textContent(), new RegExp(`Fotos/Handy ${tag.replace(/\./g, '\\.')}`));
  assert.equal(await page.locator('#hzTabelle tr').count(), 4);
  assert.equal(await page.locator('#hzLos').textContent(), '3 Fotos einlesen');
  await page.waitForFunction(() => [...document.querySelectorAll('#hzTabelle img')].every(i => i.complete && i.naturalWidth > 0));
  await shot(page, 'fotokit-handy-dialog.png');
  await page.locator('#hzLos').click();
  await page.waitForFunction(() => /vom Handy eingelesen/.test(document.getElementById('banner').textContent) && !document.body.inert, null, { timeout: 15000 });
  assert.match(await page.locator('#banner').textContent(), /✓ 3 Fotos vom Handy eingelesen in „Fotos\/Handy .*“\. Eingetragen: 2 Beschreibungen, 1 Probe-Nr\. \(nur leere Felder\)\./);
  await page.waitForFunction(() => document.querySelectorAll('#list .row').length === 4);
  // Dateien liegen mit Originalbytes im Unterordner
  const liegt = await page.evaluate(async ([a, o]) => {
    const d = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle(a)).getDirectoryHandle('Fotos')).getDirectoryHandle(o), out = {};
    for await (const x of d.values()) out[x.name] = [...new Uint8Array(await (await x.getFile()).arrayBuffer())];
    return out;
  }, [A, 'Handy ' + tag]);
  assert.deepEqual(Object.keys(liegt).sort(), fotoNamen.map(n => n.slice(6)).sort());
  fotoNamen.forEach((n, i) => assert.ok(Buffer.from(liegt[n.slice(6)]).equals(bilder[i]), 'Originalbytes im Projekt'));
  // Beschreibung und Probe an den Kacheln / in der Projektdatei
  const projektdatei = () => page.evaluate(async a => {
    const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(a);
    const d = await (await p.getDirectoryHandle('_Spektron')).getDirectoryHandle('FotoKit');
    return JSON.parse(await (await (await d.getFileHandle('_Bildumbenenner.json')).getFile()).text());
  }, A);
  const key = i => `Handy ${tag}/${fotoNamen[i].slice(6)}`;
  let o, t0 = Date.now();
  while (Date.now() - t0 < 10000) { try { o = await projektdatei(); if (o.bilder[key(1)] && o.bilder[key(1)].probe === 'P1') break; } catch {} await page.waitForTimeout(150); }
  assert.equal(o.bilder[key(0)].beschreibung, 'KG Heizung, Decke, verrußt über dem Kessel');
  assert.equal(o.bilder[key(1)].beschreibung, 'EG Küche, Wandputz');
  assert.equal(o.bilder[key(1)].probe, 'P1');
  assert.ok(!o.bilder[key(2)] || !o.bilder[key(2)].beschreibung, 'Foto ohne Beschreibung bleibt leer');
  await page.locator('#bHandyZeigen').click();
  assert.equal(await page.locator('#fDesc').inputValue(), 'KG Heizung, Decke, verrußt über dem Kessel');
  await shot(page, 'fotokit-handy-eingelesen.png');
  // von Hand geändert, dann dieselbe ZIP noch einmal: nichts doppelt, Eingetragenes bleibt
  await page.locator('#fDesc').fill('Heizraum Decke'); await page.locator('#fDesc').press('Tab');
  await einlesen(zip);
  await page.locator('#dlgHandy').waitFor();
  assert.match(await page.locator('#hzPruef').textContent(), /Alle Fotos sind schon im Projekt/);
  assert.equal(await page.locator('#hzLos').textContent(), 'Beschreibungen ergänzen');
  await page.locator('#hzLos').click();
  await page.waitForFunction(() => /schon da/.test(document.getElementById('banner').textContent) && !document.body.inert, null, { timeout: 15000 });
  assert.equal(await page.locator('#list .row').count(), 4);
  await ui.foto(page, await page.evaluate(k => [...document.querySelectorAll('#list .row')].findIndex(r => r.getAttribute('aria-label') === k), key(0)));
  assert.equal(await page.locator('#fDesc').inputValue(), 'Heizraum Decke', 'Eingetragenes bleibt');
  // ein eingelesenes Foto wird umbenannt (z. B. im Explorer) → dieselbe ZIP erkennt es am Inhalt, nichts doppelt (Codex #101)
  await page.evaluate(async ([a, o, alt]) => {
    const d = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle(a)).getDirectoryHandle('Fotos')).getDirectoryHandle(o);
    const f = await (await d.getFileHandle(alt)).getFile(), w = await (await d.getFileHandle('Heizraum umbenannt.jpg', { create: true })).createWritable();
    await w.write(f); await w.close(); await d.removeEntry(alt);
  }, [A, 'Handy ' + tag, fotoNamen[0].slice(6)]);
  await ui.mehr(page, 'mehrReload');
  await page.waitForFunction(k => [...document.querySelectorAll('#list .row')].some(r => r.getAttribute('aria-label') === k) && !document.body.inert, `Handy ${tag}/Heizraum umbenannt.jpg`);
  await einlesen(zip);
  await page.locator('#dlgHandy').waitFor();
  assert.match(await page.locator('#hzPruef').textContent(), /Alle Fotos sind schon im Projekt/);
  assert.match(await page.locator('#hzTabelle').textContent(), /schon da: Handy .*\/Heizraum umbenannt\.jpg/);
  await page.locator('#hzAbbrechen').click();
  assert.equal(await page.locator('#list .row').count(), 4);
  // beschädigte ZIP (ein Byte der Austauschdatei geändert) → Prüfsumme meldet es, nichts geschrieben
  const kaputt = Buffer.from(zip); const jsonAb = kaputt.indexOf('"projektNr": "99.9001"');
  assert.ok(jsonAb > 0); kaputt.write('"projektNr": "99.9009"', jsonAb);
  await einlesen(kaputt, 'beschaedigt.zip');
  await page.waitForFunction(() => /📲/.test(document.getElementById('banner').textContent));
  assert.match(await page.locator('#banner').textContent(), /nicht lesbar/);
  assert.equal(await page.locator('#dlgHandy').evaluate(d => d.open), false);
  // ZIP eines anderen Projekts (gültig gepackt, auch „deflate“) → abgelehnt, nichts geschrieben
  const fremd = baueZip(eintraege.map(e => e.name === 'fotokit-handy.json' ? { name: e.name, daten: Buffer.from(JSON.stringify({ ...j, projektNr: '99.9009' })) } : e), true);
  await einlesen(fremd, '99.9009_FotoKit_Handy.zip');
  await page.waitForFunction(() => /Projekt 99\.9009/.test(document.getElementById('banner').textContent));
  assert.match(await page.locator('#banner').textContent(), /Die Fotos gehören zu Projekt 99\.9009, geöffnet ist Projekt 99\.9001/);
  assert.equal(await page.locator('#list .row').count(), 4);
  // dieselbe ZIP gepackt („deflate“, z. B. am PC neu gezippt) mit neuem Namen → wird gelesen; gleiche Fotos → schon da
  await einlesen(baueZip(eintraege, true), 'neu-gezippt.zip');
  await page.locator('#dlgHandy').waitFor();
  assert.match(await page.locator('#hzPruef').textContent(), /Alle Fotos sind schon im Projekt/);
  await page.locator('#hzAbbrechen').click();
  // Dateiname mit HTML in der ZIP + unbekanntes Packverfahren → Meldung zeigt den Namen als Text, kein HTML (Codex #101)
  const boese = 'Fotos/<img src=x onerror="window.__xss=1">.jpg';
  const zipBoese = baueZip([
    { name: 'fotokit-handy.json', daten: Buffer.from(JSON.stringify({ ...j, fotos: [{ ...j.fotos[0], datei: boese }] })) },
    { name: boese, daten: eintraege.find(e => e.name === fotoNamen[0]).daten, methode: 99 }
  ], false);
  await einlesen(zipBoese, 'boese.zip');
  await page.waitForFunction(() => /Packverfahren 99/.test(document.getElementById('banner').textContent));
  assert.match(await page.locator('#banner').textContent(), /<img src=x onerror="window\.__xss=1">\.jpg: Packverfahren 99/);
  assert.equal(await page.locator('#banner img').count(), 0);
  assert.equal(await page.evaluate(() => window.__xss), undefined);
  assert.equal(await page.locator('#dlgHandy').evaluate(d => d.open), false);
  // Zielordner hat schon „NEU.JPG“ (anderer Inhalt), ZIP bringt „neu.jpg“ → neuer Name „neu_2.jpg“, nichts überschrieben (Windows: Groß/klein gleich, Codex #101)
  await page.evaluate(async ([a, o]) => {
    const d = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle(a)).getDirectoryHandle('Fotos')).getDirectoryHandle(o);
    const w = await (await d.getFileHandle('NEU.JPG', { create: true })).createWritable(); await w.write(new Uint8Array([1, 2, 3])); await w.close();
  }, [A, 'Handy ' + tag]);
  const neuBytes = Buffer.concat([eintraege.find(e => e.name === fotoNamen[0]).daten, Buffer.from([0])]);
  await einlesen(baueZip([
    { name: 'fotokit-handy.json', daten: Buffer.from(JSON.stringify({ ...j, fotos: [{ ...j.fotos[0], datei: 'Fotos/neu.jpg' }] })) },
    { name: 'Fotos/neu.jpg', daten: neuBytes }
  ], false), 'gross-klein.zip');
  await page.locator('#dlgHandy').waitFor();
  assert.match(await page.locator('#hzTabelle').textContent(), /neu_2\.jpg/);
  await page.locator('#hzAbbrechen').click();
  // alter Umwandlungs-Eintrag einer gelöschten JPG (heic.sha256) verhindert das Wiederherstellen aus der ZIP nicht (Codex #101)
  const heicBytes = Buffer.from('kein echtes HEIC, nur fuer die Pruefsumme');
  await page.evaluate(async ([a, n, h]) => {
    const d = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle(a)).getDirectoryHandle('_Spektron')).getDirectoryHandle('FotoKit');
    const fh = await d.getFileHandle('_Bildumbenenner.json'), o = JSON.parse(await (await fh.getFile()).text());
    o.bilder = o.bilder || {}; o.bilder[n] = { heic: { original: 'alt.heic', sha256: h } };
    const w = await fh.createWritable(); await w.write(JSON.stringify(o, null, 2)); await w.close();
  }, [A, `Handy ${tag}/alt.jpg`, require('node:crypto').createHash('sha256').update(heicBytes).digest('hex')]);
  await ui.mehr(page, 'mehrReload');
  await page.waitForFunction(k => [...document.querySelectorAll('#list .row')].some(r => r.getAttribute('aria-label') === k) && !document.body.inert, `Handy ${tag}/NEU.JPG`);
  await einlesen(baueZip([
    { name: 'fotokit-handy.json', daten: Buffer.from(JSON.stringify({ ...j, fotos: [{ ...j.fotos[0], datei: 'Fotos/alt.heic' }] })) },
    { name: 'Fotos/alt.heic', daten: heicBytes }
  ], false), 'heic-alt.zip');
  await page.locator('#dlgHandy').waitFor();
  assert.doesNotMatch(await page.locator('#hzPruef').textContent(), /schon im Projekt/);
  assert.equal(await page.locator('#hzTabelle tr.hz-da').count(), 0);
  await page.locator('#hzAbbrechen').click();
  // keine ZIP aus der Handy-App
  await einlesen(Buffer.from('PK nichts'), 'kaputt.zip');
  await page.waitForFunction(() => /keine \(vollständige\) ZIP/.test(document.getElementById('banner').textContent));
  assert.deepEqual(errors, []);
  console.log(`OK (${browserName}): FotoKit Vor Ort → ZIP (Originalbytes, Fassung 1) → FotoKit „Fotos vom Handy einlesen“: Unterordner je Tag, Beschreibung/Probe nur in leere Felder, nichts doppelt, beschädigte/fremde ZIP abgelehnt`);
  await browser.close(); server.close();
})().catch(async e => { console.error(e); try { await browser?.close(); } catch {} server?.close(); process.exit(1); });
