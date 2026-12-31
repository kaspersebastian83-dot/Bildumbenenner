// FotoKit Vor Ort 1.2.0 – eigene Fotoliste je Projekt, Schutz vor Fotoverlust: node tests/handy-projekte-browser.cjs [chromium]
// Übernahme der Liste aus 1.1.0, Projekt wechseln/anfangen/berichtigen/dazulegen/löschen (Fotos landen nie im falschen Projekt),
// Hinweise auf ungesicherte Fotos, iPhone ohne Startbildschirm, „Bereit für offline“ (Chromium: mit abgeschaltetem Server),
// verwaiste Fotos kommen ins richtige Projekt zurück. Nur erfundene Werte.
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
const verbindungen = new Set();
const shot = async (p, name) => { if (SHOTS) { await p.waitForTimeout(250); await p.screenshot({ path: path.join(SHOTS, name) }); } };
(async () => {
  server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  server.on('connection', s => { verbindungen.add(s); s.on('close', () => verbindungen.delete(s)); });
  await new Promise(r => server.listen(0, 'localhost', r));
  const seite = `http://localhost:${server.address().port}/vorort.html`;
  browser = await playwright[browserName].launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
  const errors = [], handy = { viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: browserName === 'chromium', hasTouch: true, acceptDownloads: true };
  const neu = async (ctx, url = seite) => { const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.on('pageerror', e => errors.push(e.message)); await p.goto(url); return p; };
  const ctx = await browser.newContext(handy);
  let h = await neu(ctx);
  const bild = farbe => h.evaluate(async farbe => { const c = document.createElement('canvas'); c.width = 320; c.height = 240; const g = c.getContext('2d'); g.fillStyle = farbe; g.fillRect(0, 0, 320, 240);
    return [...new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .9))).arrayBuffer())]; }, farbe).then(a => Buffer.from(a));
  const B = { rot: await bild('#a43'), blau: await bild('#36a'), gruen: await bild('#4a6'), gelb: await bild('#cb4') };
  const foto = async (b, wort) => {
    const n = await h.evaluate(() => V.fotos.length);
    await h.setInputFiles('#kamera', { name: 'image.jpg', mimeType: 'image/jpeg', buffer: b });
    await h.waitForFunction(n => V.fotos.length === n + 1 && !document.getElementById('blatt').hidden, n);
    if (wort) await h.locator('#was').getByRole('button', { name: wort, exact: true }).click();
    await h.locator('#fertig').click();
  };
  const projekt = async nr => { await h.locator('#projekt').click(); await h.locator('#nr').fill(nr); await h.locator('#nrOkKnopf').click(); await h.locator('#projektBlatt').waitFor({ state: 'hidden' }); };
  const kopf = () => h.locator('#projekt').textContent();
  const titel = () => h.locator('#liste .zeile b').allTextContents();
  /** Inhalt der offenen Liste: Beschreibung + Originalbytes aus der IndexedDB */
  const inhalt = () => h.evaluate(async () => { const l = []; for (const f of V.fotos){ const o = await tx('readonly', s => s.get(fKey(f))); l.push([f.beschreibung, o ? [...new Uint8Array(await o.blob.arrayBuffer())].join() : null]); } return l; });
  const erwarte = async soll => assert.deepEqual(await inhalt(), soll.map(([t, b]) => [t, [...b].join()]));

  /* ---------- Übernahme der einen Liste aus 1.1.0 ---------- */
  await h.evaluate(async b => {
    localStorage.clear();
    localStorage.setItem('fotokit-vorort', JSON.stringify({ nr: '99.9001', uid: 'fh-alt-aaaaa', zaehler: 1, gesichert: '', fotos: [{ nr: 1, typ: 'image/jpeg', aufgenommen: new Date().toISOString(), raum: 'EG Küche', beschreibung: 'Decke', probe: '' }] }));
    await tx('readwrite', s => s.put({ key: 'fh-alt-aaaaa#1', uid: 'fh-alt-aaaaa', nr: 1, typ: 'image/jpeg', blob: new Blob([new Uint8Array(b)], { type: 'image/jpeg' }), klein: null, zeit: new Date().toISOString() }));
  }, [...B.rot]);
  await h.reload();
  assert.equal(await kopf(), '99.9001'); assert.deepEqual(await titel(), ['Decke']); await erwarte([['Decke', B.rot]]);
  assert.deepEqual(await h.evaluate(() => JSON.parse(localStorage.getItem('fotokit-vorort'))), { fassung: 2, aktiv: 'fh-alt-aaaaa' });
  assert.equal(await h.locator('#schutz').textContent(), '', 'heutige Fotos: keine Mahnung');

  /* ---------- zweites Projekt: die Fotos vom ersten bleiben dort ---------- */
  await h.locator('#projekt').click();
  assert.equal(await h.locator('#nrOkKnopf').isDisabled(), true);
  await h.locator('#nr').fill('99.9');
  assert.match(await h.locator('#nrErkl').textContent(), /wie im Projektordner/); assert.equal(await h.locator('#nrOkKnopf').isDisabled(), true);
  await h.locator('#nr').fill('99,9002');
  assert.match(await h.locator('#nrErkl').textContent(), /eigene Liste\. Das Foto von 99\.9001 bleibt/);
  await h.locator('#nr').press('Enter');
  assert.equal(await kopf(), '99.9002'); assert.equal(await h.locator('#liste .zeile').count(), 0); assert.equal(await h.locator('#zipAuf').isDisabled(), true);
  await foto(B.blau, 'Wand'); await foto(B.gruen, 'Boden');
  await erwarte([['Wand', B.blau], ['Boden', B.gruen]]);
  await h.locator('#liste .zeile').first().click();
  assert.match(await h.locator('#blattU').textContent(), /^99\.9002 · 2 von 2/, 'Projekt steht auch beim Beschreiben da');
  await h.locator('#fertig').click();
  await h.locator('#projekt').click();
  assert.deepEqual(await h.locator('#projekte .p').evaluateAll(l => l.map(b => [b.dataset.nr, b.querySelector('small').textContent, b.querySelector('.st').textContent, b.getAttribute('aria-current')])),
    [['99.9002', '2 Fotos · heute', 'nicht gesichert', 'true'], ['99.9001', '1 Foto · heute', 'nicht gesichert', null]]);
  await shot(h, 'projekte-1-wechseln.png');
  await h.locator('#projekte .p[data-nr="99.9001"]').click();
  assert.equal(await kopf(), '99.9001'); await erwarte([['Decke', B.rot]]);
  await h.reload(); assert.equal(await kopf(), '99.9001', 'nach dem Neustart dasselbe Projekt');
  // schon vorhandene Nummer eintippen = öffnen, keine zweite Liste
  await h.locator('#projekt').click(); await h.locator('#nr').fill('99.9002');
  assert.equal(await h.locator('#nrOkKnopf').textContent(), 'Öffnen'); await h.locator('#nrOkKnopf').click();
  await erwarte([['Wand', B.blau], ['Boden', B.gruen]]); assert.equal(await h.evaluate(() => alleListen().length), 2);

  /* ---------- ZIP nur mit den Fotos des offenen Projekts; „gesichert“ gilt nur dafür ---------- */
  await h.locator('#zipAuf').click(); await h.waitForFunction(() => !document.getElementById('laden').disabled);
  const [dl] = await Promise.all([h.waitForEvent('download'), h.locator('#laden').click()]);
  assert.match(dl.suggestedFilename(), /^99\.9002_/);
  const zip = fs.readFileSync(await dl.path());
  assert.ok(zip.includes(B.blau) && zip.includes(B.gruen) && !zip.includes(B.rot));
  await h.locator('#sichernZu').click();
  assert.deepEqual(await h.evaluate(() => alleListen().map(P => [P.nr, ungesichert(P)]).sort()), [['99.9001', true], ['99.9002', false]]);

  /* ---------- Tippfehler berichtigen; Fotos ohne Nummer zuordnen; zu vorhandenem Projekt dazulegen ---------- */
  await h.locator('#projekt').click(); await h.locator('#nrArt').click();
  assert.equal(await h.locator('#nr').inputValue(), '99.9002');
  await h.locator('#nr').fill('99.9003'); await h.locator('#nrOkKnopf').click();
  assert.equal(await kopf(), '99.9003'); await erwarte([['Wand', B.blau], ['Boden', B.gruen]]);
  assert.equal(await h.evaluate(() => ungesichert(V)), true, 'neue Nummer = neuer Stand, wieder zu sichern');
  await h.evaluate(() => projektWechseln(leereListe()));
  await foto(B.gelb, 'Tür');
  assert.match(await h.locator('#nrHin').textContent(), /noch zu keinem Projekt/);
  await h.locator('#projekt').click();
  assert.equal(await h.locator('#nrLab').textContent(), 'Projekt-Nr. für dieses Foto');
  await h.locator('#nr').fill('99.9001');
  assert.match(await h.locator('#nrErkl').textContent(), /99\.9001 gibt es schon.*Das Foto kommt dort dazu/);
  await h.locator('#nrOkKnopf').click();
  assert.equal(await kopf(), '99.9001'); await erwarte([['Decke', B.rot], ['Tür', B.gelb]]);
  assert.equal(await h.evaluate(() => new Set(V.fotos.map(dateiName)).size), 2, 'Dateinamen bleiben eindeutig');
  await h.reload(); await erwarte([['Decke', B.rot], ['Tür', B.gelb]]);
  assert.equal(await h.locator('#hinweis').isHidden(), true, 'dazugelegte Fotos gelten nicht als verwaist');
  assert.equal(await h.evaluate(() => alleListen().length), 2);
  // Fotos ohne Nummer liegen lassen und ein anderes Projekt anfangen
  await h.evaluate(() => projektWechseln(leereListe())); await foto(B.gruen, 'Detail');
  await h.locator('#projekt').click(); await h.locator('#nrArt').click(); await h.locator('#nr').fill('99.9004'); await h.locator('#nrOkKnopf').click();
  assert.equal(await h.locator('#liste .zeile').count(), 0);
  await h.locator('#projekt').click();
  assert.equal(await h.locator('#projekte .p', { hasText: 'Ohne Projekt-Nr.' }).count(), 1);
  await h.locator('#projekte .weg').click();   // leeres Projekt 99.9004 entfernen
  assert.equal(await h.locator('#projekte .p[data-nr="99.9004"]').count(), 0);
  await h.locator('#projekte .p', { hasText: 'Ohne Projekt-Nr.' }).click(); await erwarte([['Detail', B.gruen]]);

  /* ---------- Link mit ?nr=: öffnet das Projekt, rührt die offene Liste nicht an ---------- */
  await h.goto(seite + '?nr=99.9003');
  assert.equal(await kopf(), '99.9003'); assert.equal(new URL(h.url()).search, ''); await erwarte([['Wand', B.blau], ['Boden', B.gruen]]);
  assert.equal(await h.evaluate(() => alleListen().length), 3);

  /* ---------- löschen: erst nach Rückfrage und nur dieses Projekt ---------- */
  await h.locator('#zipAuf').click(); await h.locator('#leeren').click();
  assert.match(await h.locator('#leeren').textContent(), /Nicht gesichert! 99\.9003 mit 2 Fotos wirklich löschen/);
  await h.waitForTimeout(750); await h.locator('#leeren').click(); await h.locator('#projektBlatt').waitFor();
  assert.equal(await kopf(), 'Projekt');
  await h.locator('#projekte .p[data-nr="99.9001"]').click(); await erwarte([['Decke', B.rot], ['Tür', B.gelb]]);
  assert.equal(await h.evaluate(() => tx('readonly', s => s.getAllKeys()).then(k => k.length)), 3, 'Fotos der anderen Listen sind noch da');

  /* ---------- Fotos ohne Listeneintrag kommen ins richtige Projekt zurück ---------- */
  await h.evaluate(async b => { await tx('readwrite', s => s.put({ key: 'fh-weg-zzzzz#7', uid: 'fh-weg-zzzzz', projekt: '99.9001', nr: 7, typ: 'image/jpeg', blob: new Blob([new Uint8Array(b)]), klein: null, zeit: new Date().toISOString() }));
    await tx('readwrite', s => s.put({ key: 'fh-weg-yyyyy#1', uid: 'fh-weg-yyyyy', projekt: '99.9005', nr: 1, typ: 'image/jpeg', blob: new Blob([new Uint8Array(b)]), klein: null, zeit: new Date().toISOString() })); }, [...B.blau]);
  await h.reload(); await h.locator('#hinweis').waitFor();
  assert.match(await h.locator('#hinweis').textContent(), /2 Fotos waren noch auf dem Handy/);
  await erwarte([['Decke', B.rot], ['Tür', B.gelb], ['', B.blau]]);
  assert.equal(await h.evaluate(() => alleListen().find(P => P.nr === '99.9005').fotos.length), 1);
  await h.reload(); assert.equal(await h.evaluate(() => V.fotos.length), 3); assert.equal(await h.locator('#hinweis').isHidden(), true);

  /* ---------- am nächsten Tag: ungesicherte Fotos und falsches Projekt fallen auf ---------- */
  await h.evaluate(() => { for (const P of alleListen()) if (P.nr === '99.9001' || P.nr === '99.9005'){ P.fotos.forEach(f => { f.dazu = f.aufgenommen = new Date(Date.now() - 3 * 864e5).toISOString(); }); sichere(P); } });
  await h.reload();
  assert.equal(await h.locator('#schutzAlt button').count(), 2);
  assert.match(await h.locator('#schutzProjekt').textContent(), /Noch im Projekt 99\.9001/);
  await shot(h, 'projekte-2-hinweise.png');
  await h.locator('#schutzAlt button', { hasText: '99.9005' }).click();
  assert.match(await h.locator('#sichernU').textContent(), /99\.9005 · 1 Foto/);
  await h.waitForFunction(() => !document.getElementById('laden').disabled);
  await Promise.all([h.waitForEvent('download'), h.locator('#laden').click()]); await h.locator('#sichernZu').click();
  assert.deepEqual(await h.locator('#schutzAlt button').evaluateAll(l => l.map(b => b.textContent.slice(0, 7))), ['99.9001'], 'gesichert: Mahnung weg');
  await h.locator('#schutzProjekt button').click(); await h.locator('#projektBlatt').waitFor(); await h.locator('#projektGrau').click({ position: { x: 20, y: 20 } });

  /* ---------- offline: Anzeige stimmt, Kaltstart ohne Server ---------- */
  if (browserName === 'chromium'){
    await h.waitForFunction(() => /Bereit für offline/.test(document.getElementById('offline').textContent));
    await h.close(); for (const s of verbindungen) s.destroy(); await new Promise(r => { server.close(r); for (const s of verbindungen) s.destroy(); }); await ctx.setOffline(true);
    h = await neu(ctx);
    await h.waitForFunction(() => /Bereit für offline/.test(document.getElementById('offline').textContent));
    assert.equal(await kopf(), '99.9005');
    await projekt('99.9006'); await foto(B.rot, 'Fenster'); await h.reload();
    assert.equal(await kopf(), '99.9006'); await erwarte([['Fenster', B.rot]]);
    assert.equal(await h.locator('#schutzProjekt').count(), 0);
    await shot(h, 'projekte-3-offline.png');
    await ctx.setOffline(false);
    await new Promise(r => server.listen(+new URL(seite).port, 'localhost', r));
  }
  /* ---------- iPhone im Safari-Tab: Warnung; als App vom Startbildschirm nicht ---------- */
  const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  const tab = await browser.newContext({ ...handy, userAgent: ua });
  h = await neu(tab);
  assert.match(await h.locator('#schutzIos').textContent(), /Startbildschirm.*In Safari: Teilen.*7 Tage/);
  await shot(h, 'projekte-4-iphone-tab.png');
  await projekt('99.9001'); await foto(B.rot, 'Decke');
  assert.match(await h.locator('#schutzIos').textContent(), /Zuerst die Fotos hier mit „ZIP ↗“ sichern/);
  const app = await browser.newContext({ ...handy, userAgent: ua });
  await app.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  h = await neu(app); assert.equal(await h.locator('#schutzIos').count(), 0);
  // Speicher voll beim Anlegen: rote Meldung, die offene Liste bleibt
  await projekt('99.9001'); await foto(B.rot, 'Decke');
  await h.evaluate(() => { const alt = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.startsWith('fotokit-vorort:') && v.includes('99.9009')) throw new Error('voll'); return alt.call(this, k, v); }; });
  await projekt('99.9009'); assert.equal(await h.locator('#hinweis').isVisible(), true); assert.equal(await kopf(), '99.9001');
  // Speicher voll beim Beschreiben (Codex #103): Projektwechsel verliert nichts, die ZIP enthält den letzten Stand, danach wird er nachgespeichert
  await h.evaluate(() => { document.getElementById('hinweis').hidden = true; }); await projekt('99.9007'); await foto(B.gelb, 'Boden');
  await h.evaluate(() => { const alt = Storage.prototype.setItem; window.VOLL = true; Storage.prototype.setItem = function (k, v) { if (window.VOLL && k.startsWith('fotokit-vorort:') && v.includes('99.9007')) throw new Error('voll'); return alt.call(this, k, v); }; });
  await foto(B.gruen, 'Fenster');
  assert.equal(await h.locator('#hinweis').isVisible(), true);
  const waehle = async nr => { if (await h.locator('#hinweis').isVisible()) await h.locator('#hinweis button').click(); await h.locator('#projekt').click(); await h.locator(`#projekte .p[data-nr="${nr}"]`).click(); };
  await waehle('99.9001'); await erwarte([['Decke', B.rot]]);
  await waehle('99.9007'); await erwarte([['Boden', B.gelb], ['Fenster', B.gruen]]);
  assert.equal(await h.evaluate(() => austausch(V.fotos.map(dateiName)).fotos.map(f => f.beschreibung).join()), 'Boden,Fenster');
  // Dazulegen scheitert: beide Listen bleiben unverändert
  await waehle('99.9001'); await h.locator('#projekt').click(); await h.locator('#nrArt').click(); await h.locator('#nr').fill('99.9007'); await h.locator('#nrOkKnopf').click();
  assert.equal(await kopf(), '99.9001'); await erwarte([['Decke', B.rot]]);
  await waehle('99.9007'); await erwarte([['Boden', B.gelb], ['Fenster', B.gruen]]);
  await waehle('99.9001'); await h.evaluate(() => { window.VOLL = false; });   // wieder Platz: Projekt löschen speichert den Rest nach
  await h.locator('#zipAuf').click(); await h.locator('#leeren').click(); await h.waitForTimeout(750); await h.locator('#leeren').click(); await h.locator('#projektBlatt').waitFor();
  await h.reload(); await waehle('99.9007'); await erwarte([['Boden', B.gelb], ['Fenster', B.gruen]]);
  // Speicher voll schon bei der Übernahme aus 1.1.0 (Codex #103): die alte Liste bleibt im alten Eintrag, auch wenn daneben ein neues Projekt anfängt
  const eng = await browser.newContext(handy); h = await neu(eng);
  await h.evaluate(async b => {
    localStorage.clear();
    localStorage.setItem('fotokit-vorort', JSON.stringify({ nr: '99.9001', uid: 'fh-alt-bbbbb', zaehler: 1, gesichert: '', fotos: [{ nr: 1, typ: 'image/jpeg', aufgenommen: new Date().toISOString(), raum: 'EG Küche', beschreibung: 'Decke', probe: 'P1' }] }));
    await tx('readwrite', s => s.put({ key: 'fh-alt-bbbbb#1', uid: 'fh-alt-bbbbb', nr: 1, typ: 'image/jpeg', blob: new Blob([new Uint8Array(b)]), klein: null, zeit: new Date().toISOString() }));
  }, [...B.rot]);
  await eng.addInitScript(() => { const alt = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (!sessionStorage.getItem('platz') && k === 'fotokit-vorort:fh-alt-bbbbb') throw new Error('voll'); return alt.call(this, k, v); }; });
  await h.reload(); assert.equal(await kopf(), '99.9001');
  await projekt('99.9002'); await foto(B.blau, 'Wand');
  await waehle('99.9001'); await erwarte([['Decke', B.rot]]);
  await h.locator('#liste .zeile').first().click(); await h.locator('#was').getByRole('button', { name: 'Boden', exact: true }).click(); await h.locator('#fertig').click();
  await waehle('99.9002'); await h.reload();
  assert.deepEqual(await h.evaluate(() => alleListen().map(P => [P.nr, P.fotos.map(f => [f.raum, f.beschreibung, f.probe].join('|')).join()]).sort()), [['99.9001', 'EG Küche|Decke, Boden|P1'], ['99.9002', '|Wand|']]);
  assert.equal(await h.locator('#hinweis').isHidden(), true, 'nichts verwaist');
  await h.evaluate(() => sessionStorage.setItem('platz', '1')); await h.reload();   // wieder Platz: Übernahme gelingt
  assert.equal(await h.evaluate(() => JSON.parse(localStorage.getItem('fotokit-vorort')).aktiv), 'fh-alt-bbbbb');
  await erwarte([['Decke, Boden', B.rot]]); assert.equal(await h.evaluate(() => alleListen().length), 2);
  // mehrere verwaiste Fotos bei vollem Speicher (Codex #103): alle kommen zurück und sind in der ZIP, nicht nur das erste
  await h.evaluate(async l => { sessionStorage.removeItem('platz'); let i = 2; for (const b of l){ const nr = i++; await tx('readwrite', s => s.put({ key: 'fh-alt-bbbbb#' + nr, uid: 'fh-alt-bbbbb', projekt: '99.9001', nr, typ: 'image/jpeg', blob: new Blob([new Uint8Array(b)]), klein: null, zeit: new Date().toISOString() })); } }, [[...B.gruen], [...B.gelb], [...B.blau]]);
  await h.reload(); await h.waitForFunction(() => /3 Fotos waren noch auf dem Handy.*Speicher des Handys ist voll/.test(document.getElementById('hinweis').textContent));
  await erwarte([['Decke, Boden', B.rot], ['', B.gruen], ['', B.gelb], ['', B.blau]]);
  await h.locator('#hinweis button').click(); await h.locator('#zipAuf').click(); await h.waitForFunction(() => !document.getElementById('laden').disabled);
  const [dl2] = await Promise.all([h.waitForEvent('download'), h.locator('#laden').click()]); const zip2 = fs.readFileSync(await dl2.path());
  assert.ok([B.rot, B.gruen, B.gelb, B.blau].every(b => zip2.includes(b)));
  assert.deepEqual(errors, []);
  console.log(`OK (${browserName}): eigene Liste je Projekt, Übernahme aus 1.1.0, Hinweise auf ungesicherte Fotos, iPhone-Tab, offline`);
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); if (server) server.close(); for (const s of verbindungen) s.destroy(); });
