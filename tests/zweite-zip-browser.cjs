// FotoKit 2.18.0 / Vor Ort 1.9.0 – zweite ZIP vom selben Ortstermin (Wunsch Dr. S 23.12.2026): node tests/zweite-zip-browser.cjs [chromium]
// Handy: Nach dem Löschen einer gesicherten Liste zählen die Probe-Nummern im selben Projekt weiter; eine schon benutzte Nummer wird gemeldet.
// FotoKit: Am Handy nachträglich geänderte Angaben werden beim zweiten Einlesen angeboten, Berichtigungen im Büro bleiben. Nur erfundene Werte.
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
let browser, server;
const shot = async (page, name) => { if (SHOTS){ await page.waitForTimeout(250); await page.screenshot({ path: path.join(SHOTS, name) }); } };
(async () => {
  server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const basis = `http://127.0.0.1:${server.address().port}/`;
  browser = await playwright[browserName].launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
  const errors = [], ok = t => console.log('OK Zweite ZIP: ' + t);
  const beobachten = p => { p.setDefaultTimeout(15000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); };

  /* ---------- Handy ---------- */
  const h = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: browserName === 'chromium', hasTouch: true, acceptDownloads: true, serviceWorkers: 'block' })).newPage(); beobachten(h);
  await h.goto(basis + 'vorort.html');
  const jpeg = i => h.evaluate(async i => {
    const c = document.createElement('canvas'); c.width = 400 + i * 20; c.height = 300; const g = c.getContext('2d'); g.fillStyle = `hsl(${i * 60},30%,50%)`; g.fillRect(0, 0, c.width, 300);
    return [...new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .9))).arrayBuffer())];
  }, i).then(a => Buffer.from(a));
  const knoepfe = () => h.locator('#proben button').allTextContents();
  const aufnehmen = async i => {
    const n = await h.evaluate(() => V.fotos.length), buffer = await jpeg(i);
    await h.setInputFiles('#kamera', { name: 'image.jpg', mimeType: 'image/jpeg', buffer });
    await h.waitForFunction(n => V.fotos.length === n + 1 && !document.getElementById('blatt').hidden, n);
  };
  const foto = async (i, text, probe = true) => {
    await aufnehmen(i); await h.locator('#fText').fill(text);
    if (probe) await h.locator('#proben button').filter({ hasText: 'nächste' }).click();
    await h.locator('#fertig').click();
  };
  const projekt = async nr => { if (await h.locator('#projektBlatt').isHidden()) await h.locator('#projekt').click(); await h.locator('#nr').fill(nr); await h.locator('#nrOkKnopf').click(); };
  const alsZip = async () => {
    await h.locator('#zipAuf').click(); await h.waitForFunction(() => !document.getElementById('laden').disabled);
    const [dl] = await Promise.all([h.waitForEvent('download'), h.locator('#laden').click()]), z = { name: dl.suggestedFilename(), buffer: fs.readFileSync(await dl.path()) };
    await h.locator('#sichernZu').click(); return z;
  };
  const loeschen = async () => {
    await h.locator('#zipAuf').click(); await h.locator('#leeren').click(); await h.waitForTimeout(750); await h.locator('#leeren').click(); await h.waitForFunction(() => !V.uid);
    if (await h.locator('#projektBlatt').isVisible()) await h.locator('#projektGrau').click();
  };
  const aendern = (i, was) => h.evaluate(([i, was]) => { Object.assign(V.fotos[i], was); sichere(); zeichne(); }, [i, was]);
  await projekt('99.9001');
  await aufnehmen(1); assert.deepEqual(await knoepfe(), ['keine', 'P1 (nächste)', 'andere']); assert.equal(await h.locator('#probeHin').isHidden(), true, 'neues Projekt: kein Hinweis');
  await h.locator('#fText').fill('Decke'); await h.locator('#proben button').filter({ hasText: 'nächste' }).click(); await h.locator('#fertig').click();
  await foto(2, 'Wand'); await foto(3, 'Boden');
  const zip1 = await alsZip();
  await aendern(0, { beschreibung: 'Decke, Wasserfleck' }); await aendern(1, { beschreibung: 'Wand, nass' }); await foto(4, 'Tür');
  const zip2 = await alsZip();
  await aendern(0, { probe: '' }); await aendern(3, { beschreibung: 'Tür, Zarge', abschnitt: 'Whg. 2' });
  const zip3 = await alsZip();
  await aendern(1, { probe: '' }); const zip4 = await alsZip(); await aendern(1, { probe: 'P2' });
  await aendern(0, { probe: 'P1' });

  // gesicherte Liste gelöscht → im selben Projekt geht es hinter P4 weiter, im anderen bei P1
  await alsZip(); await loeschen(); await projekt('99.9001');
  await aufnehmen(5); assert.deepEqual(await knoepfe(), ['keine', 'P5 (nächste)', 'andere']);
  assert.match(await h.locator('#probeHin').textContent(), /^P1–P4 gab es hier schon \(Liste am \d\d\.\d\d\.\d{4} gelöscht\)\. Weiter geht es mit P5\.$/);
  await h.locator('#probeHin').scrollIntoViewIfNeeded(); await shot(h, '1-weiter-mit-p5.png');
  await h.locator('#proben button').filter({ hasText: 'andere' }).click(); await h.locator('#fProbe').fill('P2');
  assert.match(await h.locator('#probeHin').textContent(), /^⚠ P2 gab es in diesem Projekt schon .* bitte P5 nehmen\. Ist es dieselbe Probe, passt es so\.$/);
  assert.equal(await h.locator('#probeHin').evaluate(p => p.classList.contains('gelb')), true);
  await h.locator('#probeHin').scrollIntoViewIfNeeded(); await shot(h, '2-p2-gab-es-schon.png');
  await h.locator('#fProbe').press('Enter'); await h.locator('#fertig').click();
  await h.locator('#zipAuf').click();
  const d = h.locator('#dabei button[data-art="doppelt"]'); assert.match(await d.textContent(), /P2 gab es hier schon/); await shot(h, '3-alles-dabei.png');
  await d.click(); await h.locator('#blatt').waitFor(); await h.locator('#proben button').filter({ hasText: 'nächste' }).click();
  assert.equal(await h.evaluate(() => V.fotos[0].probe), 'P5'); assert.equal(await h.locator('#probeHin').isHidden(), true);
  await h.locator('#fertig').click(); await h.waitForFunction(() => !document.getElementById('sichern').hidden);
  assert.equal(await h.locator('#dabei button[data-art="doppelt"]').count(), 0); await h.locator('#sichernZu').click();
  await alsZip(); await loeschen(); await projekt('99.9001'); await h.reload();
  await aufnehmen(1); assert.ok((await knoepfe()).includes('P6 (nächste)'), 'auch nach dem zweiten Löschen und Neuladen'); assert.match(await h.locator('#probeHin').textContent(), /^P1–P5 /); await h.locator('#fertig').click();
  await projekt('99.9002'); await foto(1, 'Decke'); assert.equal(await h.evaluate(() => V.fotos[0].probe), 'P1', 'anderes Projekt zählt für sich');
  ok('Handy zählt nach dem Löschen weiter und meldet schon benutzte Nummern');
  // nie gesichert → im Büro nie angekommen, Nummern sind frei
  await loeschen(); await projekt('99.9002'); await aufnehmen(2); assert.ok((await knoepfe()).includes('P1 (nächste)')); assert.equal(await h.locator('#probeHin').isHidden(), true); await h.locator('#fertig').click();
  // Fotos nach dem Sichern vom Handy gelöscht: ihre Nummern stehen trotzdem in einer der ZIPs (Codex #116)
  await loeschen(); await projekt('99.9004'); await foto(1, 'Decke'); await foto(2, 'Wand'); await foto(3, 'Boden'); await alsZip();
  await h.evaluate(() => { V.fotos.splice(1, 2); sichere(); zeichne(); }); await alsZip(); await loeschen(); await projekt('99.9004'); await aufnehmen(4);
  assert.ok((await knoepfe()).includes('P4 (nächste)')); assert.match(await h.locator('#probeHin').textContent(), /^P1–P3 /); await h.locator('#fertig').click();
  ok('auch Nummern gelöschter Fotos aus früheren ZIPs zählen');
  // andere Kürzel und führende Nullen
  const text = await h.evaluate(() => { probenMerken({ nr: '99,9003', gesichert: 'x', fotos: [{ probe: 'P1' }, { probe: 'A01–A03' }, { probe: 'A05' }] }); const alt = V; V = { ...leereListe(), nr: '99.9003' }; const r = [frueherText(fruehereProben()), naechsteProbe(), doppeltFrueher('A4').length, doppeltFrueher('A2, A9').length, doppeltFrueher('B1').length]; V = alt; return r; });
  assert.deepEqual(text, ['P1, A1–A3, A5', 'A06', 0, 1, 0]);
  ok('nie gesicherte Listen zählen nicht, Kürzel getrennt');

  /* ---------- FotoKit ---------- */
  const pc = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: 'block' });
  const page = await pc.newPage(); beobachten(page); page.on('dialog', d => d.accept());
  await page.goto(basis + 'index.html');
  const canWrite = await page.evaluate(async () => { try{ const d = await navigator.storage.getDirectory(), x = await d.getFileHandle('probe', { create: true }); if (!('showDirectoryPicker' in window) || !x.createWritable) return false; const w = await x.createWritable(); await w.write('t'); await w.close(); return true; }catch{ return false; } });
  if (!canWrite){ console.log(`SKIP FotoKit-Teil (${browserName}): kein schreibbarer Ordnerzugriff`); assert.deepEqual(errors, []); await browser.close(); server.close(); return; }
  await page.evaluate(async a => {
    const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(a, { create: true }), d = await p.getDirectoryHandle('Fotos', { create: true });
    const c = document.createElement('canvas'); c.width = 80; c.height = 60; c.getContext('2d').fillRect(0, 0, 80, 60);
    const w = await (await d.getFileHandle('IMG_0001.jpg', { create: true })).createWritable(); await w.write(await new Promise(r => c.toBlob(r, 'image/jpeg'))); await w.close();
    window.showDirectoryPicker = async () => p;
  }, A);
  const oeffnen = async n => { await page.evaluate(async a => { const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(a); window.showDirectoryPicker = async () => p; }, A); await ui.oeffnen(page); await page.waitForFunction(n => document.querySelectorAll('#list .row').length === n && !document.body.inert, n); };
  await oeffnen(1);
  const datei = aendere => page.evaluate(async ([a, weg]) => {
    const d = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle(a)).getDirectoryHandle('_Spektron')).getDirectoryHandle('FotoKit'), f = await d.getFileHandle('_Bildumbenenner.json');
    const o = JSON.parse(await (await f.getFile()).text());
    if (weg){ for (const b of Object.values(o.bilder)) delete b.handy; const w = await f.createWritable(); await w.write(JSON.stringify(o)); await w.close(); }
    return o;
  }, [A, aendere]);
  const bilder = async () => Object.entries((await datei()).bilder).filter(([n]) => n.startsWith('Handy ')).sort(([a], [b]) => a.localeCompare(b)).map(([, b]) => b);
  const bis = async (f, t) => { const t0 = Date.now(); let e; do { try{ if (f(await bilder())) return; }catch(x){ e = x; } await page.waitForTimeout(150); } while (Date.now() - t0 < 10000); assert.fail(t + ' ' + JSON.stringify(await bilder()) + (e || '')); };
  const dialog = async zip => {
    await page.click('#btnMehr');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#mosaikMehrPop #mehrHandy').click()]);
    await chooser.setFiles({ name: zip.name, mimeType: 'application/zip', buffer: zip.buffer }); await page.locator('#dlgHandy').waitFor();
    return { knopf: await page.locator('#hzLos').textContent(), l: await page.locator('#hzAend label').evaluateAll(l => l.map(x => [x.querySelector('input').checked, x.querySelector('span').innerText.split('\n').slice(1).join(' | ')])) };
  };
  const los = async () => { await page.evaluate(() => { document.getElementById('banner').textContent = ''; }); await page.locator('#hzLos').click(); await page.waitForFunction(() => /eingelesen in|Keine neuen Fotos/.test(document.getElementById('banner').textContent) && !document.body.inert); return page.locator('#banner').textContent(); };
  const beschreiben = async (i, text) => { await ui.foto(page, i); await page.locator('#fDesc').fill(text); await page.locator('#fDesc').press('Tab'); };

  let D = await dialog(zip1); assert.deepEqual(D, { knopf: '3 Fotos einlesen', l: [] }); assert.equal(await page.locator('#hzAend').isHidden(), true); await los();
  await bis(b => b.length === 3 && b[0].beschreibung === 'Decke' && b.every(x => x.handy && x.handy.stand), 'gemerkt');
  const namen = await page.locator('#list .row').evaluateAll(l => l.map(r => r.getAttribute('aria-label'))), handyNamen = namen.filter(n => n.startsWith('Handy ')).sort();
  // im Büro berichtigt: Foto 2 (am Handy auch geändert) und Foto 3 (nur hier)
  await beschreiben(namen.indexOf(handyNamen[1]), 'Wand, Putz'); await beschreiben(namen.indexOf(handyNamen[2]), 'Boden, Estrich');
  await bis(b => b[1].beschreibung === 'Wand, Putz' && b[2].beschreibung === 'Boden, Estrich', 'Büro');

  D = await dialog(zip2);
  assert.deepEqual(D, { knopf: '1 Foto einlesen, 1 Änderung übernehmen', l: [[true, 'Beschreibung: „Decke“ → „Decke, Wasserfleck“'], [false, 'Beschreibung: „Wand, Putz“ → „Wand, nass“ | Auch hier in FotoKit geändert – bitte wählen.']] });
  await shot(page, '4-fotokit-geaendert.png');
  assert.match(await los(), /1 Foto vom Handy eingelesen .* 1 am Handy geänderte Angabe übernommen\./);
  await bis(b => b.length === 4 && b.map(x => x.beschreibung).join('|') === 'Decke, Wasserfleck|Wand, Putz|Boden, Estrich|Tür', 'zweite ZIP');
  ok('Änderung vom Handy übernommen, Berichtigung im Büro bleibt');

  D = await dialog(zip2); assert.deepEqual(D, { knopf: 'Beschreibungen ergänzen', l: [] }, 'dieselbe ZIP noch einmal: nichts offen'); await los();
  D = await dialog(zip1); assert.deepEqual(D.l, [], 'ältere ZIP bietet nichts an'); await los();
  assert.equal((await bilder())[0].beschreibung, 'Decke, Wasserfleck');
  D = await dialog(zip3);
  assert.deepEqual(D, { knopf: '2 Änderungen übernehmen', l: [[true, 'Probe-Nr.: „P1“ → (leer)'], [true, 'Beschreibung: „Tür“ → „Tür, Zarge“']] });
  await page.locator('#hzAbbrechen').click(); D = await dialog(zip3);
  await page.locator('#hzAend input').first().uncheck(); assert.equal(await page.locator('#hzLos').textContent(), '1 Änderung übernehmen');
  await los(); await bis(b => b[0].probe === 'P1' && b[3].beschreibung === 'Tür, Zarge' && b[3].abschnitt === 'Whg. 2', 'dritte ZIP');
  D = await dialog(zip3); assert.deepEqual(D.l, [], 'Abgewähltes kommt mit derselben ZIP nicht wieder'); await page.locator('#hzAbbrechen').click();
  ok('gleiche und ältere ZIP bieten nichts an, abwählen geht');

  // vor 2.18.0 eingelesen: kein gemerkter Stand → zeigen, aber nicht ankreuzen
  await page.goto('about:blank'); await page.goto(basis + 'index.html'); await datei(true); await oeffnen(5);
  D = await dialog(zip3);
  assert.deepEqual(D.l.map(x => x[0]), [false, false]); assert.match(D.l[0][1], /„Wand, Putz“ → „Wand, nass“ \| Unklar, wo zuletzt geändert/); assert.equal(D.knopf, 'So lassen');
  await los(); await bis(b => b[1].beschreibung === 'Wand, Putz' && b[1].handy, 'ohne Häkchen bleibt alles');
  D = await dialog(zip3); assert.deepEqual(D.l, []); await page.locator('#hzAbbrechen').click();
  ok('früher eingelesene Fotos: Unterschied zeigen, nichts vorwählen');
  // am Handy entfernte Probe-Nr. übernommen, danach eine ältere ZIP: sie kommt nicht zurück (Codex #116)
  D = await dialog(zip4); assert.deepEqual(D.l, [[true, 'Probe-Nr.: „P2“ → (leer)']]); await los(); await bis(b => !b[1].probe, 'Probe entfernt');
  D = await dialog(zip1); assert.deepEqual(D.l, []); await los(); await page.waitForTimeout(800); assert.ok(!(await bilder())[1].probe, 'ältere ZIP füllt nichts auf');
  ok('ältere ZIP füllt bewusst geleerte Felder nicht wieder auf');
  assert.deepEqual(errors, []);
  await browser.close(); server.close();
})().catch(async e => { console.error(e); try{ await browser.close(); }catch{} process.exit(1); });
