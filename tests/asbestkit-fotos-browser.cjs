// FotoKit 2.9.0 – Fotos aus AsbestKit zuordnen: node tests/asbestkit-fotos-browser.cjs [chromium]
// AsbestKit 1.14.0 nennt seine Fotos <Nr>_AsbestKit_<Kennung>_E<Einheit>_Foto_<NN>.jpg (Kennung = letzte 5 Zeichen der id der Übergabedatei).
// LabelKit merkt sich je übernommener Asbestprobe asbestKit = {datei, einheit, mp, von}. FotoKit zeigt dann „n Fotos aus AsbestKit gehören zu …“
// und trägt erst auf Klick Beschreibung (Raum, Bauteil ohne „(Mischprobe 1/3)“) und Probe-Nr. ein – nur in leere Felder.
// Stornierte Proben zählen nicht, fremde Kennung und andere Fotos bleiben unberührt. Synthetisches OPFS-Projekt, nur erfundene Namen.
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
const ID = 'ak-mabc12-q7x2k', ak = (einheit, mp, von) => ({ datei: ID, einheit, mp, von });
const daten = { version: '5.10.1', projekt: { nr: '99.9002' }, probenStartNr: 1, proben: [], chloridProben: [],
  asbestProben: [
    { id: 11, _nr: 1, z2: 'EG Flur', z3: 'Wandputz', z4: 'fest gebunden', asbestKit: ak(1, 1, 1) },
    { id: 12, _nr: 2, z2: 'KG', z3: 'Floor-Flex-Platten (Mischprobe 1/3)', asbestKit: ak(2, 1, 3) },
    { id: 13, _nr: 3, z2: 'KG', z3: 'Floor-Flex-Platten (Mischprobe 2/3)', asbestKit: ak(2, 2, 3) },
    { id: 14, _nr: 4, z2: 'KG', z3: 'Floor-Flex-Platten (Mischprobe 3/3)', asbestKit: ak(2, 3, 3), storniert: { am: '2026-12-15T10:00:00.000Z', kuerzel: 'Abc', grund: 'Test' } },
    { id: 15, _nr: 5, z2: 'OG Bad', z3: 'Fliesenkleber', asbestKit: { datei: 'ak-zzzzz-other', einheit: 3, mp: 1, von: 1 } }],
  sonstigeProben: [] };
const N = e => `99.9002_AsbestKit_q7x2k_E${e}`;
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
    const d = await p.getDirectoryHandle('Fotos', { create: true });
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

  const namen = [`${N(1)}_Foto_01.jpg`, `${N(1)}_Foto_02.jpg`, `${N(2)}_Foto_03.jpg`, '99.9002_AsbestKit_zzzzx_E3_Foto_04.jpg', 'IMG_2001.jpg', `${N(2)}_Foto_05.jpg`];
  for (let i = 0; i < namen.length; i++) await bild(namen[i], i);
  // ein Foto ist schon beschrieben (von Hand): nur die leere Probe-Nr. wird ergänzt
  await schreiben(['_Spektron', 'FotoKit'], '_Bildumbenenner.json', { app: 'Bildumbenenner', format: 1, version: '2.8.0', projekt: {}, benennung: {}, reihenfolge: [],
    bilder: { [`${N(2)}_Foto_05.jpg`]: { beschreibung: 'Detail Kante' } } });
  await schreiben(['_Spektron', 'LabelKit'], '99.9002_Daten.json', daten);
  await page.evaluate(async a => { const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(a); window.showDirectoryPicker = async () => p; }, A);
  await ui.oeffnen(page);
  await page.waitForFunction(n => !document.body.inert && document.querySelectorAll('#list .row').length === n, namen.length);
  await page.waitForFunction(() => !document.getElementById('akZeile').hidden, null, { timeout: 8000 });
  const zeile = () => page.locator('#akZeile span').textContent();
  assert.equal(await zeile(), '📷 4 Fotos aus AsbestKit gehören zu den Proben P1, P2 und P3 in LabelKit.');
  // ohne Klick ist nichts eingetragen
  const feld = async n => { const r = page.locator(`#list .row[aria-label^="${n.replace(/\.jpg$/, '')}"]`);
    if (!(await r.evaluate(e => e.classList.contains('active')))) await r.locator('.tinfo').click();
    return [await page.locator('#fDesc').inputValue(), await page.locator('#fProbe').inputValue()]; };
  const werte = async () => { const out = []; for (const n of namen) out.push([n, ...(await feld(n))]); return out; };
  let w = Object.fromEntries((await werte()).map(([n, d, p]) => [n, [d, p]]));
  assert.deepEqual(w[`${N(1)}_Foto_01.jpg`], ['', '']);
  assert.equal(w[`${N(2)}_Foto_05.jpg`][0], 'Detail Kante');
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'fotokit-asbestkit-zeile.png') });
  await page.locator('#bAkUebernehmen').click();
  if (process.env.SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: path.join(process.env.SHOTS, 'fotokit-asbestkit-uebernommen.png') }); }
  await page.waitForFunction(() => document.getElementById('akZeile').hidden);
  w = Object.fromEntries((await werte()).map(([n, d, p]) => [n, [d, p]]));
  assert.deepEqual(w[`${N(1)}_Foto_01.jpg`], ['EG Flur Wandputz', 'P1']);
  assert.deepEqual(w[`${N(1)}_Foto_02.jpg`], ['EG Flur Wandputz', 'P1']);
  assert.deepEqual(w[`${N(2)}_Foto_03.jpg`], ['KG Floor-Flex-Platten', 'P2, P3'], 'alle nicht stornierten Mischproben, ohne „(Mischprobe 1/3)“');
  assert.deepEqual(w[`${N(2)}_Foto_05.jpg`], ['Detail Kante', 'P2, P3'], 'Beschreibung von Hand bleibt');
  assert.deepEqual(w['99.9002_AsbestKit_zzzzx_E3_Foto_04.jpg'], ['', ''], 'andere Kennung: keine Zuordnung');
  assert.deepEqual(w['IMG_2001.jpg'], ['', '']);
  const o = await gespeichert(o => o.bilder[`${N(2)}_Foto_03.jpg`] && o.bilder[`${N(2)}_Foto_03.jpg`].probe === 'P2, P3', 'Übernahme');
  assert.deepEqual(o.bilder[`${N(2)}_Foto_03.jpg`].probeLabelKit, { P2: 'KG Floor-Flex-Platten (Mischprobe 1/3)', P3: 'KG Floor-Flex-Platten (Mischprobe 2/3)' }, 'E2: LabelKit-Text gemerkt');
  assert.equal(o.bilder[`${N(1)}_Foto_01.jpg`].beschreibung, 'EG Flur Wandputz');
  // nach dem Leeren eines Felds von Hand bietet die Zeile das Foto wieder an (nur Vorschlag)
  await page.locator(`#list .row[aria-label^="${N(1)}_Foto_02"] .tinfo`).click();
  await page.locator('#fProbe').fill(''); await page.locator('#fProbe').press('Tab');
  await page.waitForFunction(() => !document.getElementById('akZeile').hidden);
  assert.equal(await zeile(), '📷 1 Foto aus AsbestKit gehört zu Probe P1 in LabelKit.');
  assert.deepEqual(errors, []);
  console.log(`OK (${browserName}): Fotos aus AsbestKit erkannt, Beschreibung und Probe nur auf Klick und nur in leere Felder, Storno und fremde Kennung beachtet`);
  await browser.close(); server.close();
})().catch(async e => { console.error(e); try { await browser?.close(); } catch {} server?.close(); process.exit(1); });
