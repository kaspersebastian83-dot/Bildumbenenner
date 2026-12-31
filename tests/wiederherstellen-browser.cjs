// FotoKit Vor Ort 1.8.1 – Fotoliste verloren, Fotos noch da: node tests/wiederherstellen-browser.cjs [chromium]
// Die berichtigte Projekt-Nr. gilt auch nach der Wiederherstellung (Meldung Dr. S 22.12.2026). Sind nur widersprüchliche
// Nummern übrig, fragt die App nach, statt zu raten. Kein Foto geht verloren. Nur erfundene Werte.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const playwright = require('playwright');
const browserName = process.argv[2] || 'chromium';
const root = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS;
let browser, server;
(async () => {
  server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, 'localhost', r));
  const seite = `http://localhost:${server.address().port}/vorort.html`;
  browser = await playwright[browserName].launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
  const errors = [], handy = { viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: browserName === 'chromium', hasTouch: true, serviceWorkers: 'block' };
  let h, bilder;
  /** frisches Handy je Fall */
  const neu = async () => {
    if (h) await h.context().close();
    h = await (await browser.newContext(handy)).newPage(); h.setDefaultTimeout(10000); h.on('pageerror', e => errors.push(e.message)); await h.goto(seite);
    if (!bilder) bilder = (await h.evaluate(async () => { const l = []; for (const farbe of ['#a43', '#36a', '#4a6', '#cb4']){ const c = document.createElement('canvas'); c.width = 320; c.height = 240; const g = c.getContext('2d'); g.fillStyle = farbe; g.fillRect(0, 0, 320, 240); l.push([...new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .9))).arrayBuffer())]); } return l; })).map(a => Buffer.from(a));
  };
  const foto = async i => {
    const n = await h.evaluate(() => V.fotos.length);
    await h.setInputFiles('#kamera', { name: 'image.jpg', mimeType: 'image/jpeg', buffer: bilder[i] });
    await h.waitForFunction(n => V.fotos.length === n + 1 && !document.getElementById('blatt').hidden, n);
    await h.locator('#fertig').click();
  };
  const projekt = async nr => { await h.locator('#projekt').click(); await h.locator('#nr').fill(nr); await h.locator('#nrOkKnopf').click(); await h.locator('#projektBlatt').waitFor({ state: 'hidden' }); };
  const berichtigen = async nr => { await h.locator('#projekt').click(); await h.locator('#nrArt').click(); await h.locator('#nr').fill(nr); await h.locator('#nrOkKnopf').click(); await h.locator('#projektBlatt').waitFor({ state: 'hidden' }); };
  const gemerkt = () => h.waitForFunction(async () => { const m = new Map((await tx('readonly', s => s.getAll(), NUMMERN)).map(x => [x.uid, x.nr])); return alleListen().every(P => !P.nr || m.get(P.uid) === P.nr); });
  const listeWeg = () => h.evaluate(() => localStorage.clear());
  /** so sieht ein Handy aus, auf dem vor 1.8.1 berichtigt wurde: die zweite Ablage der Nummern gibt es nicht */
  const nummernWeg = () => h.evaluate(async () => { if (typeof NUMMERN !== 'undefined') await tx('readwrite', s => s.clear(), NUMMERN); });
  const neustart = async n => { await h.reload(); if (n) await h.waitForFunction(n => new RegExp(`^${n} Fotos? war`).test(document.querySelector('#hinweis span').textContent), n); };
  /** alle Listen: Nummer → Originale als Nummer der Testbilder */
  const listen = async () => {
    const l = await h.evaluate(async () => { const l = []; for (const P of alleListen()){ const b = []; for (const f of P.fotos){ const o = await tx('readonly', s => s.get(fKey(f, P))); b.push(o ? [...new Uint8Array(await o.blob.arrayBuffer())].join() : 'fehlt'); } l.push([P.nr, b]); } return l; });
    return l.map(([nr, b]) => [nr, b.map(x => bilder.findIndex(y => [...y].join() === x)).sort()]).sort((a, b) => a[0].localeCompare(b[0]));
  };

  /* ---------- Meldung Dr. S: Foto unter A, Nummer auf B berichtigt, zweites Foto, Liste weg → beide unter B ---------- */
  await neu(); await projekt('99.9001'); await foto(0); await berichtigen('99.9002'); await foto(1);
  await gemerkt(); await listeWeg(); await neustart(2);
  assert.deepEqual(await listen(), [['99.9002', [0, 1]]], 'die berichtigte Nummer gilt');
  assert.match(await h.locator('#hinweis').textContent(), /2 Fotos waren.*\(99\.9002\)/);
  assert.equal(await h.locator('#schutzNr').count(), 0, 'nichts zu fragen');
  // auch ohne zweites Foto: alle Originale tragen noch A
  await neu(); await projekt('99.9001'); await foto(0); await berichtigen('99.9002');
  await gemerkt(); await listeWeg(); await neustart(1); assert.deepEqual(await listen(), [['99.9002', [0]]]);
  // zweimal verloren, dazwischen noch einmal berichtigt: die letzte Nummer gilt
  await h.locator('#hinweis button').click(); await h.locator('#projekt').click(); await h.locator('#projekte .p[data-nr="99.9002"]').click(); await berichtigen('99.9003');
  await gemerkt(); await listeWeg(); await neustart(1); assert.deepEqual(await listen(), [['99.9003', [0]]]);
  // Nummer erst nach dem Foto eingetragen
  await neu(); await foto(0); await projekt('99.9002'); await gemerkt(); await listeWeg(); await neustart(1); assert.deepEqual(await listen(), [['99.9002', [0]]]);

  /* ---------- Fotos in ein anderes Projekt gelegt, danach dieses berichtigt ---------- */
  await neu(); await projekt('99.9002'); await foto(0); await projekt('99.9001'); await foto(1); await berichtigen('99.9002');
  assert.deepEqual(await listen(), [['99.9002', [0, 1]]]);
  await berichtigen('99.9004'); await projekt('99.9005'); await foto(2);
  await gemerkt(); await listeWeg(); await neustart(3);
  assert.deepEqual(await listen(), [['99.9004', [0, 1]], ['99.9005', [2]]], 'dazugelegte Fotos wandern mit, das andere Projekt bleibt für sich');

  /* ---------- vor 1.8.1 berichtigt, Liste noch da: die Nummer wird beim Öffnen nachgetragen ---------- */
  await neu(); await projekt('99.9001'); await foto(0); await berichtigen('99.9002'); await foto(1); await nummernWeg(); await neustart();
  await h.waitForFunction(async () => { const l = await tx('readonly', s => s.getAll(), NUMMERN); return l.length === 1 && l[0].nr === '99.9002'; });
  await gemerkt(); await listeWeg(); await neustart(2); assert.deepEqual(await listen(), [['99.9002', [0, 1]]]);

  /* ---------- nur widersprüchliche Nummern übrig: nachfragen ---------- */
  const widerspruch = async () => { await neu(); await projekt('99.9001'); await foto(0); await berichtigen('99.9002'); await foto(1); await foto(2); await nummernWeg(); await listeWeg(); await neustart(3); };
  await widerspruch();
  assert.deepEqual(await listen(), [['', [0, 1, 2]]], 'alle Fotos da, keine Nummer geraten');
  assert.equal(await h.locator('#liste .zeile').count(), 3, 'die Fotos stehen gleich zum Ansehen da');
  assert.match(await h.locator('#hinweis').textContent(), /ohne Projekt-Nr\..*richtige Projekt-Nr\. wählen/);
  if (SHOTS) await h.screenshot({ path: path.join(SHOTS, 'nachfrage-1-meldung.png') });
  await h.locator('#hinweis button').click();
  assert.match(await h.locator('#schutzNr').textContent(), /Welche Projekt-Nr\. stimmt\?/);
  assert.deepEqual(await h.locator('#schutzNr button').allTextContents(), ['99.9002 (zuletzt benutzt, 2 Fotos) ›', '99.9001 (1 Foto) ›', 'Andere Nummer eintragen ›']);
  assert.equal(await h.locator('#nrHin').isHidden(), true, 'nicht zweimal dasselbe sagen');
  if (SHOTS) await h.screenshot({ path: path.join(SHOTS, 'nachfrage-2-frage.png') });
  await neustart(); assert.equal(await h.locator('#schutzNr button').count(), 3, 'die Frage bleibt nach dem Neustart stehen');
  await h.locator('#schutzNr button').first().click();
  assert.deepEqual(await listen(), [['99.9002', [0, 1, 2]]]); assert.equal(await h.locator('#projekt').textContent(), '99.9002'); assert.equal(await h.locator('#schutzNr').count(), 0);
  await neustart(); assert.equal(await h.locator('#schutzNr').count(), 0); await gemerkt(); await listeWeg(); await neustart(3);
  assert.deepEqual(await listen(), [['99.9002', [0, 1, 2]]], 'die Antwort ist gespeichert');
  // andere Nummer
  await widerspruch(); await h.locator('#hinweis button').click(); await h.locator('#schutzNr button').last().click();
  await h.locator('#nr').fill('99.9007'); await h.locator('#nrOkKnopf').click();
  assert.deepEqual(await listen(), [['99.9007', [0, 1, 2]]]); assert.equal(await h.locator('#schutzNr').count(), 0);

  /* ---------- Frage, während ein anderes Projekt offen ist: das offene bleibt offen; gewählte Nummer gibt es schon ---------- */
  await neu(); await projekt('99.9001'); await foto(0); await berichtigen('99.9002'); await foto(1); await nummernWeg(); await listeWeg();
  await h.evaluate(() => { V = leereListe(); }); await projekt('99.9001'); await foto(2); await nummernWeg(); await neustart(2);
  assert.equal(await h.locator('#projekt').textContent(), '99.9001'); assert.deepEqual(await listen(), [['', [0, 1]], ['99.9001', [2]]]);
  await h.locator('#hinweis button').click();
  assert.deepEqual(await h.locator('#schutzNr button').allTextContents(), ['Fotos ansehen und Nummer wählen ›']); await h.locator('#schutzNr button').click();
  assert.equal(await h.locator('#liste .zeile').count(), 2);
  assert.deepEqual(await h.locator('#schutzNr button').allTextContents(), ['99.9002 (zuletzt benutzt, 1 Foto) ›', '99.9001 (1 Foto) ›', 'Andere Nummer eintragen ›']);
  await h.locator('#schutzNr button').nth(1).click();
  assert.deepEqual(await listen(), [['99.9001', [0, 1, 2]]], 'kommt zum vorhandenen Projekt dazu');

  /* ---------- wie bisher: eine Nummer, keine Nummer; gelöschtes Projekt hinterlässt nichts ---------- */
  await neu(); await projekt('99.9001'); await foto(0); await foto(1); await nummernWeg(); await listeWeg(); await neustart(2); assert.deepEqual(await listen(), [['99.9001', [0, 1]]]);
  await neu(); await foto(0); await gemerkt(); await listeWeg(); await neustart(1); assert.deepEqual(await listen(), [['', [0]]]); assert.equal(await h.locator('#schutzNr').count(), 0);
  await neu(); await foto(0); await projekt('99.9001'); await foto(1); await nummernWeg(); await listeWeg(); await neustart(2); assert.deepEqual(await listen(), [['99.9001', [0, 1]]], 'ohne Nummer ist kein Widerspruch');
  await h.locator('#hinweis button').click(); await h.locator('#projekt').click(); await h.locator('#projekte .p').click();
  await h.locator('#zipAuf').click(); await h.locator('#leeren').click(); await h.waitForTimeout(750); await h.locator('#leeren').click();
  await h.waitForFunction(async () => !(await tx('readonly', s => s.getAll(), NUMMERN)).length && !(await tx('readonly', s => s.getAllKeys())).length);
  await neustart(); assert.deepEqual(await listen(), []);
  assert.deepEqual(errors, []);
  console.log(`OK (${browserName}): verlorene Liste – berichtigte Nummer gilt, bei Widerspruch wird gefragt, kein Foto verloren`);
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); if (server) { server.close(); server.closeAllConnections(); } });
