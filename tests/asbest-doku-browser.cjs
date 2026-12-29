// FotoKit 2.20.0 – normale Fotos und Asbest-Fotos getrennt: node tests/asbest-doku-browser.cjs [chromium]
// Wunsch Dr. S 28.12.2026: aus einem Projekt zwei Bilddokumentationen. Asbest-Fotos erkennt FotoKit an der Probe (A1 …), am Namen aus AsbestKit
// und am Ordner „Asbest …“; jedes Foto und jeder Ordner lässt sich von Hand umstellen. Auswahl „Alle · Normale Fotos · Asbest-Fotos“ über den
// Fotos und im PDF-Dialog, eigene Bildnummern, Dateiname „…_Asbest.pdf“, beide PDFs für BerichtKit vermerkt. Synthetisches OPFS-Projekt.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const playwright = require('playwright');
const ui = require('./fk-ui.cjs');
const browserName = process.argv[2] || 'chromium';
const root = path.join(__dirname, '..');
const A = '99.9002 Musterweg Teststadt Abc';
const daten = { version: '5.18.0', projekt: { nr: '99.9002' }, asbestNummern: 'A', probenStartNr: 1, chloridProben: [], sonstigeProben: [],
  proben: [{ id: 1, _nr: 1, z2: 'EG Küche', z3: 'Decke', z4: '' }], asbestProben: [{ id: 11, _nr: 1, z2: 'KG', z3: 'Floor-Flex-Platten' }] };
const HEUTE = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
const NORMAL = `Bilddokumentation_99.9002_${HEUTE}.pdf`, ASBEST = `Bilddokumentation_99.9002_${HEUTE}_Asbest.pdf`;
let browser, server;
(async () => {
  server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  browser = await playwright[browserName].launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  const canWrite = await page.evaluate(async () => {
    try { const d = await navigator.storage.getDirectory(), h = await d.getFileHandle('probe', { create: true });
      if (!('showDirectoryPicker' in window) || !h.createWritable) return false;
      const w = await h.createWritable(); await w.write('test'); await w.close(); return true;
    } catch { return false; }
  });
  if (!canWrite) { console.log(`SKIP (${browserName}): kein schreibbarer Ordnerzugriff`); assert.deepEqual(errors, []); await browser.close(); server.close(); return; }
  const bild = (name, i) => page.evaluate(async ([proj, name, i]) => {
    const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(proj, { create: true });
    let d = await p.getDirectoryHandle('Fotos', { create: true });
    if (name.includes('/')){ d = await d.getDirectoryHandle(name.split('/')[0], { create: true }); name = name.split('/')[1]; }
    const c = document.createElement('canvas'); c.width = 64 + i; c.height = 48;
    const g = c.getContext('2d'); g.fillStyle = `hsl(${i * 67},40%,50%)`; g.fillRect(0, 0, c.width, c.height);
    const w = await (await d.getFileHandle(name, { create: true })).createWritable(); await w.write(await new Promise(r => c.toBlob(r, 'image/jpeg'))); await w.close();
  }, [A, name, i]);
  const schreiben = (ordner, name, o) => page.evaluate(async ([proj, ordner, name, t]) => {
    let d = await (await navigator.storage.getDirectory()).getDirectoryHandle(proj, { create: true });
    for (const o of ordner) d = await d.getDirectoryHandle(o, { create: true });
    const w = await (await d.getFileHandle(name, { create: true })).createWritable(); await w.write(t); await w.close();
  }, [A, ordner, name, JSON.stringify(o)]);
  const projektdatei = () => page.evaluate(async proj => {
    const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(proj);
    const d = await (await p.getDirectoryHandle('_Spektron')).getDirectoryHandle('FotoKit');
    return JSON.parse(await (await (await d.getFileHandle('_Bildumbenenner.json')).getFile()).text());
  }, A);
  const gespeichert = async (pruefen, was) => { const t0 = Date.now(); let o;
    while (Date.now() - t0 < 10000) { try { o = await projektdatei(); if (pruefen(o)) return o; } catch {} await page.waitForTimeout(150); }
    assert.fail(`${was} – nicht gespeichert: ${JSON.stringify(o && o.bilder)}`); };

  const oeffnen = async (projekt, zahl) => {
    await page.evaluate(async a => { const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(a); window.showDirectoryPicker = async () => p; }, projekt);
    await ui.oeffnen(page);
    await page.waitForFunction(n => !document.body.inert && document.querySelectorAll('#list .row').length === n, zahl);
  };
  const wahl = () => page.locator('#artWahl button').allTextContents().then(l => l.map(x => x.replace(/\s+/g, ' ').trim()));
  const klick = art => page.click(`#artWahl [data-art="${art}"]`);
  const kacheln = () => page.locator('#list .row').evaluateAll(l => l.map(r => [r.getAttribute('aria-label').split(' ')[0], r.querySelector('.bildnr').textContent]));
  const waehle = async n => { const r = page.locator(`#list .row[aria-label^="${n}"]`); if (!(await r.evaluate(e => e.classList.contains('active')))) await r.locator('.tinfo').click(); return r; };
  const dialog = async () => { await page.click('#btnPdf'); await page.locator('#zOk').waitFor(); };
  const erstellen = async () => { await page.click('#zOk'); await page.waitForFunction(() => /✓ PDF erstellt/.test(document.getElementById('banner').textContent) && !document.getElementById('overlay').classList.contains('show'), null, { timeout: 60000 }); };
  const aktuell = o => !(o.dokuGeaendert && o.dokuGeaendert > o.bilddoku.erstellt);
  const shot = async n => { if (process.env.SHOTS) { await page.waitForTimeout(350); await page.screenshot({ path: path.join(process.env.SHOTS, n + '.png') }); } };

  const AK = '99.9002_AsbestKit_q7x2k_E1_Foto_01.jpg';
  const namen = ['IMG_1.jpg', 'IMG_2.jpg', 'IMG_3.jpg', 'IMG_4.jpg', AK, 'Keller/IMG_6.jpg', 'Keller/IMG_7.jpg'];
  for (let i = 0; i < namen.length; i++) await bild(namen[i], i);
  await schreiben(['_Spektron', 'FotoKit'], '_Bildumbenenner.json', { app: 'Bildumbenenner', format: 1, version: '2.19.0', projekt: { proj: '99.9002' }, benennung: { sort: 'manual' }, reihenfolge: namen,
    bilder: { 'IMG_1.jpg': { beschreibung: 'Küche Decke', abschnitt: 'Küche', probe: 'P1' }, 'IMG_2.jpg': { beschreibung: 'Bodenplatten', abschnitt: 'Keller', probe: 'A1' },
      'IMG_3.jpg': { beschreibung: 'Kellerflur' }, 'IMG_4.jpg': { beschreibung: 'Rohrisolierung' }, [AK]: { beschreibung: 'Kleber' }, 'Keller/IMG_6.jpg': { beschreibung: 'Tür' }, 'Keller/IMG_7.jpg': { beschreibung: 'Fenster' } } });
  await schreiben(['_Spektron', 'LabelKit'], '99.9002_Daten.json', daten);
  await oeffnen(A, namen.length);

  // 1) erkannt: Probe A1 und Name aus AsbestKit; „Alle“ ist vorgewählt, nichts ändert sich ungefragt
  await page.waitForFunction(() => /\(2\)/.test(document.querySelector('#artWahl [data-art="asbest"]')?.textContent || ''));
  assert.deepEqual(await wahl(), ['Alle (7)', 'Normale Fotos (5)', 'Asbest-Fotos (2)']);
  assert.equal(await page.locator('#artWahl [aria-pressed="true"]').getAttribute('data-art'), 'alle');

  // 2) von Hand: ein Foto (Haken in der Fotokarte), dann ein ganzer Ordner (Haken in der Kopfzeile) und zurück
  await waehle('IMG_4');
  assert.equal(await page.isChecked('#fAsbest'), false);
  await page.check('#fAsbest');
  assert.deepEqual(await wahl(), ['Alle (7)', 'Normale Fotos (4)', 'Asbest-Fotos (3)']);
  await waehle('IMG_2'); assert.equal(await page.isChecked('#fAsbest'), true, 'erkannt über Probe A1');
  await waehle('IMG_1'); assert.equal(await page.isChecked('#fAsbest'), false);
  await page.keyboard.press('Alt+a'); assert.equal(await page.isChecked('#fAsbest'), true, 'Alt+A');
  await page.keyboard.press('Alt+a'); assert.equal(await page.isChecked('#fAsbest'), false);
  const ordner = page.locator('#list .fk-ordner').filter({ has: page.locator('.o-name', { hasText: /^Keller$/ }) }).locator('[data-asbest]');
  await ordner.check(); assert.deepEqual(await wahl(), ['Alle (7)', 'Normale Fotos (2)', 'Asbest-Fotos (5)']);
  await ordner.uncheck(); assert.deepEqual(await wahl(), ['Alle (7)', 'Normale Fotos (4)', 'Asbest-Fotos (3)']);
  let o = await gespeichert(o => o.bilder['IMG_4.jpg'].asbest === true, 'Asbest-Foto von Hand');
  assert.equal(o.bilder['IMG_1.jpg'].asbest, undefined, 'wieder wie erkannt: nichts gemerkt'); assert.equal(o.bilder['Keller/IMG_6.jpg'].asbest, undefined);
  assert.equal(await page.locator('#list .row .tnote.asbest:not([hidden])').count(), 3, 'Hinweis auf der Kachel');
  await shot('1-alle');

  // 3) Auswahl „Normale Fotos“: eigene Bildnummern; geerbter Abschnitt bleibt wie in der ganzen Liste
  await klick('normal');
  assert.deepEqual(await kacheln(), [['IMG_1', 'Bild 1'], ['IMG_3', 'Bild 2'], ['Keller/IMG_6', 'Bild 3'], ['Keller/IMG_7', 'Bild 4']].map(([n, b]) => [n + '.jpg', b]));
  await waehle('IMG_3'); assert.match(await page.locator('#fSecStatus').textContent(), /Keller/, 'Abschnitt vom ausgeblendeten Asbest-Foto davor');

  // 4) Doku der normalen Fotos: Name wie bisher; danach führt ein Knopf zu den Asbest-Fotos
  await dialog();
  assert.equal(await page.locator('#pArt').inputValue(), 'normal');
  assert.match(await page.locator('#pArtInfo').textContent(), /Normale Fotos: fehlt noch.*Asbest-Fotos: fehlt noch/);
  assert.match(await page.locator('#zInfo').textContent(), new RegExp('4 Bilder')); assert.ok((await page.locator('#zInfo').textContent()).includes('Dateiname: ' + NORMAL));
  await shot('2-dialog-normal');
  await erstellen();
  await shot('3-fertig-normal');
  await page.click('#bAndereDoku'); await page.locator('#zOk').waitFor();
  assert.equal(await page.locator('#pArt').inputValue(), 'asbest');
  assert.match(await page.locator('#pArtInfo').textContent(), /Normale Fotos: ✓ aktuell.*Asbest-Fotos: fehlt noch/);
  assert.ok((await page.locator('#zInfo').textContent()).includes('Dateiname: ' + ASBEST)); assert.match(await page.locator('#zInfo').textContent(), /3 Bilder/);
  // 2.21.0: Anlagenname vorausgefüllt, folgt der Auswahl; von Hand Geschriebenes gilt nur für diese Doku
  const ohne = n => n.replace('.pdf', '');
  assert.equal(await page.inputValue('#m_anlage'), ohne(ASBEST));
  await page.fill('#m_anlage', ohne(ASBEST) + '_Keller');
  await page.selectOption('#pArt', 'normal'); assert.equal(await page.inputValue('#m_anlage'), ohne(NORMAL));
  await page.selectOption('#pArt', 'asbest'); assert.equal(await page.inputValue('#m_anlage'), ohne(ASBEST) + '_Keller');
  await page.fill('#m_anlage', ''); await page.locator('#m_anlage').press('Tab'); assert.equal(await page.inputValue('#m_anlage'), ohne(ASBEST), 'leer = Vorschlag');
  await shot('4-dialog-asbest');
  await erstellen();
  await shot('5-beide-fertig');
  assert.equal(await page.locator('#bAndereDoku').count(), 0, 'beide fertig: kein Knopf mehr');
  assert.deepEqual(await kacheln(), [['IMG_2.jpg', 'Bild 1'], ['IMG_4.jpg', 'Bild 2'], [AK, 'Bild 3']]);

  // 5) beide PDFs liegen da und sind vermerkt; BerichtKit nimmt beide als eine Anlage
  const dateien = () => page.evaluate(async proj => { const d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle(proj)).getDirectoryHandle('Fotos'); const l = [];
    for await (const h of d.values()) if (/\.pdf$/.test(h.name)) l.push({ name: h.name, t: (await h.getFile()).lastModified }); return l.sort((a, b) => a.name < b.name ? -1 : 1); }, A);
  assert.deepEqual((await dateien()).map(f => f.name).sort(), [NORMAL, ASBEST].sort());
  o = await gespeichert(o => o.bilddoku && o.bilddoku.dateien.length === 2, 'beide PDFs');
  assert.deepEqual(o.bilddoku.dateien, [NORMAL, ASBEST]); assert.ok(aktuell(o)); assert.equal(o.projekt.anlage, undefined, 'Anlagenname steht nicht in den Projektdaten');
  assert.equal(o.projekt.fotoArt, undefined, 'Auswahl steht nicht in den Projektdaten');
  const bk = path.join(root, '..', 'berichtkit', 'anlagen.js'), AN = fs.existsSync(bk) ? require(bk) : null;
  const beide = async o => { if (!AN) return console.log('  (berichtkit nicht daneben – Übergabe nicht geprüft)');
    const k = AN.bilddokuFinden(await dateien(), o, '99.9002'); assert.deepEqual(k.dateien, o.bilddoku.dateien.map(n => 'Fotos/' + n)); assert.equal(k.veraltet, false, k.grund); };
  await beide(o);

  // 6) ein Asbest-Foto geändert: nur diese Doku ist veraltet, der Dialog schlägt sie vor; danach ist wieder alles aktuell
  await klick('alle'); await waehle('IMG_4'); await page.fill('#fDesc', 'Rohrisolierung Heizkeller'); await page.locator('#fDesc').press('Tab');
  await gespeichert(o => !aktuell(o), 'veraltet');
  await dialog();
  assert.equal(await page.locator('#pArt').inputValue(), 'asbest');
  assert.match(await page.locator('#pArtInfo').textContent(), /Normale Fotos: ✓ aktuell.*Asbest-Fotos: veraltet/);
  await erstellen();
  o = await gespeichert(o => aktuell(o) && /\(2\)/.test(o.bilddoku.dateien[1]), 'neu erstellt');
  assert.deepEqual(o.bilddoku.dateien, [NORMAL, ASBEST.replace('.pdf', ' (2).pdf')]); await beide(o);

  // 7) ein normales Foto wird von Hand zum Asbest-Foto: beide Dokus betroffen
  await klick('alle'); await waehle('IMG_3'); await page.check('#fAsbest');
  await gespeichert(o => !aktuell(o), 'umgestellt'); await dialog();
  assert.match(await page.locator('#pArtInfo').textContent(), /Normale Fotos: veraltet.*Asbest-Fotos: veraltet/);
  await erstellen(); await page.locator('#bAndereDoku').waitFor();
  o = await gespeichert(o => o.bilddoku.dateien.length === 2 && !aktuell(o), 'die andere fehlt noch');
  // „Alle Fotos in einer Doku“ geht weiter und ersetzt beide
  await dialog(); await page.selectOption('#pArt', 'alle'); assert.match(await page.locator('#zInfo').textContent(), /7 Bilder/); assert.match(await page.locator('#pArtInfo').textContent(), /Ersetzt/); await erstellen();
  o = await gespeichert(o => o.bilddoku.dateien.length === 1, 'eine Doku'); assert.equal(o.bilddoku.teile, undefined);

  // 8) Projekt ohne Asbest: keine Auswahl, Dialog wie bisher
  await page.evaluate(async () => { const p = await (await navigator.storage.getDirectory()).getDirectoryHandle('99.9001 Beispielweg Teststadt Abc', { create: true }), d = await p.getDirectoryHandle('Fotos', { create: true });
    const c = document.createElement('canvas'); c.width = 64; c.height = 48; c.getContext('2d').fillRect(0, 0, 64, 48);
    for (const n of ['IMG_1.jpg', 'IMG_2.jpg']) { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(await new Promise(r => c.toBlob(r, 'image/jpeg'))); await w.close(); } });
  await oeffnen('99.9001 Beispielweg Teststadt Abc', 2);
  assert.equal(await page.locator('#artWahl').isVisible(), false);
  await dialog(); assert.equal(await page.locator('#pArt').isVisible(), false); await page.click('#zCancel');
  assert.deepEqual(errors, []);
  console.log(`OK (${browserName}): normale Fotos und Asbest-Fotos getrennt – Erkennung, von Hand, eigene Nummern, zwei PDFs, Vermerk für BerichtKit, Stand je Doku`);
  await browser.close(); server.close();
})().catch(async e => { console.error(e); try { await browser?.close(); } catch {} server?.close(); process.exit(1); });
