// FotoKit 2.21.0 – „Anlagenname“ statt „Anlagen-Nr.“ (Wunsch Dr. S 29.12.2026): node tests/anlagenname-browser.cjs [chromium]
// Altes Projekt mit „Anlage 2“ und fertiger PDF: Dialog öffnen macht sie nicht veraltet; Name vorausgefüllt, änderbar, falscher Name gesperrt,
// „(2)“ steht auch in der PDF; zwei Termine; ZIP. Synthetisches OPFS-Projekt.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const playwright = require('playwright');
const ui = require('./fk-ui.cjs');
const { parse } = require('./pdf-layout.cjs');
const browserName = process.argv[2] || 'chromium';
const root = path.join(__dirname, '..');
const A = '99.9003 Musterweg Teststadt Abc';
const HEUTE = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
const N = `Bilddokumentation_99.9003_${HEUTE}`, ALT = 'Bilddokumentation_99.9003_2026-12-01';
(async () => {
  const server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await playwright[browserName].launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
  const page = await (await browser.newContext({ viewport: { width: 1100, height: 1000 } })).newPage(), errors = [];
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
  const schreiben = (ordner, name, t) => page.evaluate(async ([proj, ordner, name, t]) => {
    let d = await (await navigator.storage.getDirectory()).getDirectoryHandle(proj, { create: true });
    for (const o of ordner) d = await d.getDirectoryHandle(o, { create: true });
    const w = await (await d.getFileHandle(name, { create: true })).createWritable(); await w.write(t); await w.close();
  }, [A, ordner, name, typeof t === 'string' ? t : JSON.stringify(t)]);
  await page.evaluate(async A => {
    const d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle(A, { create: true })).getDirectoryHandle('Fotos', { create: true });
    const c = document.createElement('canvas'); c.width = 64; c.height = 48; c.getContext('2d').fillRect(0, 0, 64, 48);
    for (const n of ['IMG_1.jpg', 'IMG_2.jpg']) { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(await new Promise(r => c.toBlob(r, 'image/jpeg'))); await w.close(); }
  }, A);
  await schreiben(['Fotos'], ALT + '.pdf', '%PDF-1.4');
  await schreiben(['_Spektron', 'FotoKit'], '_Bildumbenenner.json', { app: 'Bildumbenenner', format: 1, version: '2.20.0',
    projekt: { proj: '99.9003', anlage: 'Anlage 2', anlageAsbest: 'Anlage 4', objekt: 'EFH, Musterweg 1', ereignis: '', sdatum: 'unbekannt', ort: '2026-12-01', notes: '' },
    bilder: { 'IMG_1.jpg': { beschreibung: 'Decke' }, 'IMG_2.jpg': { beschreibung: 'Wand' } }, dokuGeaendert: '2026-12-01T09:00:00.000Z',
    bilddoku: { dateien: [ALT + '.pdf'], erstellt: '2026-12-01T10:00:00.000Z', anlage: 'Anlage 2', version: '2.20.0', bestand: ['IMG_1.jpg', 'IMG_2.jpg'] } });
  const datei = () => page.evaluate(async A => { const d = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle(A)).getDirectoryHandle('_Spektron')).getDirectoryHandle('FotoKit');
    return JSON.parse(await (await (await d.getFileHandle('_Bildumbenenner.json')).getFile()).text()); }, A);
  const pdf = async n => parse(Buffer.from(await page.evaluate(async ([A, n]) => { const d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle(A)).getDirectoryHandle('Fotos');
    return [...new Uint8Array(await (await (await d.getFileHandle(n)).getFile()).arrayBuffer())]; }, [A, n])));
  await page.evaluate(async A => { const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(A); window.showDirectoryPicker = async () => p; }, A);
  await ui.oeffnen(page);
  await page.waitForFunction(() => !document.body.inert && document.querySelectorAll('#list .row').length === 2);
  const dialog = async () => { await page.click('#btnPdf'); await page.locator('#zOk').waitFor(); };
  const erstellen = async () => { await page.click('#zOk'); await page.waitForFunction(() => /✓ PDF erstellt/.test(document.getElementById('banner').textContent) && !document.getElementById('overlay').classList.contains('show'), null, { timeout: 60000 }); };
  const feld = () => page.inputValue('#m_anlage'), info = () => page.locator('#zInfo').textContent();

  // 1) Vorschlag statt „Anlage 2“, keine Pflichtangabe; Ansehen ändert nichts – die fertige PDF bleibt aktuell
  await dialog();
  assert.equal(await feld(), N);
  assert.equal(await page.locator('#m_anlage').evaluate(e => e.closest('label').classList.contains('pflicht')), false);
  assert.doesNotMatch(await page.locator('#dialog').textContent(), /Anlagen-Nr|Anlage 2/);
  await page.click('#zCancel'); await page.waitForTimeout(1500);
  const vorher = await datei();
  assert.ok(vorher.dokuGeaendert < vorher.bilddoku.erstellt, 'Dialog nur angesehen: PDF nicht veraltet');

  // 2) falscher Name: gesperrt, Knopf holt den Vorschlag zurück; „.pdf“ am Ende und verbotene Zeichen stören nicht
  await dialog();
  await page.fill('#m_anlage', 'Fotos Keller'); assert.match(await info(), /mit „Bilddokumentation“ anfangen/); assert.equal(await page.isDisabled('#zOk'), true);
  await page.click('#m_anlage_vor'); assert.equal(await feld(), N); assert.equal(await page.isDisabled('#zOk'), false);
  await page.fill('#m_anlage', N + '_Keller/Flur.pdf'); assert.ok((await info()).includes(`Dateiname: ${N}_Keller-Flur.pdf`), await info());
  await erstellen();
  let p = await pdf(N + '_Keller-Flur.pdf'); for (const s of p.pages) assert.ok(s.text.includes(N + '_Keller-Flur'));
  assert.ok(!p.pages.some(s => /Anlage 2/i.test(s.text.join(''))));

  // 3) die Änderung galt nur für diese PDF; zweimal am selben Tag: „(2)“ in Datei und Aufdruck
  await dialog(); assert.equal(await feld(), N); await erstellen();
  await dialog(); await erstellen();
  p = await pdf(N + ' (2).pdf'); for (const s of p.pages) assert.ok(s.text.includes(N + ' (2)'), s.text.join('|'));
  const t0 = Date.now(); let o; do { await page.waitForTimeout(150); o = await datei(); } while (Date.now() - t0 < 10000 && !(o.bilddoku.dateien[0] === N + ' (2).pdf'));
  assert.deepEqual(o.bilddoku.dateien, [N + ' (2).pdf']); assert.ok(!(o.dokuGeaendert > o.bilddoku.erstellt), 'aktuell');
  assert.equal(o.projekt.anlage, 'Anlage 2', 'alte Nummer bleibt unbenutzt stehen');
  const bk = path.join(root, '..', 'berichtkit', 'anlagen.js');
  if (fs.existsSync(bk)) { const k = require(bk).bilddokuFinden([N + ' (2).pdf', N + '.pdf'].map(name => ({ name, t: Date.now() })), o, '99.9003'); assert.deepEqual(k.dateien, ['Fotos/' + N + ' (2).pdf']); assert.equal(k.veraltet, false, k.grund); }

  // 4) ZIP: gleicher Name, die Anweisung für die KI nennt ihn; eigene Anweisung mit altem Platzhalter {Anlage} geht weiter
  await page.evaluate(() => document.getElementById('btnZip').click()); await page.locator('#zOk').waitFor();
  assert.equal(await feld(), N); assert.ok((await info()).includes(`Dateiname: ${N}.zip`));
  await page.click('#m_prev'); let v = await page.locator('#m_preview').textContent();
  assert.ok(v.includes(`Dateiname ohne Aufteilung: ${N}.pdf`), v.slice(0, 3000)); assert.match(v, new RegExp(`Anlagenname:\\s+${N}`)); assert.doesNotMatch(v, /\{Anlage|fehlt\]_|Anlage 2/);
  await page.locator('#m_template').evaluate(e => { e.value = 'Sie ist {Anlage} zu {Projektnummer}'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  assert.match(await page.locator('#m_preview').textContent(), /Sie ist Anlage zu 99\.9003/);
  await page.click('#zCancel');

  assert.deepEqual(errors, []);
  console.log(`OK (${browserName}): Anlagenname – Vorschlag, alte Nummer, Sperre, „(2)“ im Aufdruck, ZIP`);
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
