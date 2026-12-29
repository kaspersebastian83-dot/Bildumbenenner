// FotoKit 2.22.0 – Leiste „Abschnitte“, mehrere Fotos auswählen und hineinziehen: node tests/abschnitte-leiste-browser.cjs [chromium]
// Rückmeldung VD, Entscheidung Dr. S (29.12.2026): Abschnitte wie „1. OG, Wohnung links“ vorab anlegen, Fotos auswählen (Strg/Umschalt + Klick,
// Kreis auf der Kachel) und hineinziehen oder per „In Abschnitt …“ zuweisen. Dazu: Kommt das erste Foto eines Abschnitts weg (Ziehen, „Weg“,
// Früher/Später, Sortieren), bleiben die übrigen, die ihn nur geerbt haben, in ihrem Abschnitt. Nur erfundene Werte.  SHOTS=<Ordner> legt Bilder ab.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const playwright = require('playwright'), ui = require('./fk-ui.cjs'), browserName = process.argv[2] || 'chromium', root = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS;
const L1 = '1. OG, Wohnung links', R1 = '1. OG, Wohnung rechts', L2 = '2. OG, Wohnung links';
let browser, server;
(async () => {
  server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const basis = `http://127.0.0.1:${server.address().port}/index.html`;
  browser = await playwright[browserName].launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
  // hohes Fenster: alle Kacheln sichtbar, sonst rollt Playwright die Liste mitten im Ziehen
  const errors = [], ctx = await browser.newContext({ viewport: { width: 1500, height: 1700 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const neueSeite = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); p.on('dialog', d => d.accept()); await p.goto(basis); return p; };
  const page = await neueSeite();
  if (!await page.evaluate(async () => { try{ const d = await navigator.storage.getDirectory(), x = await d.getFileHandle('probe', { create: true }); if (!('showDirectoryPicker' in window) || !x.createWritable) return false; await d.removeEntry('probe'); return true; }catch(e){ return false; } })){
    console.log(`SKIP (${browserName}): kein schreibbarer Ordnerzugriff`); return; }
  /** Projekt mit den Fotos unter `wege` (z. B. „IMG_0001.jpg“, „Bilder A/IMG_0001.jpg“) und fertiger Projektdatei anlegen und öffnen */
  const projekt = async (p, name, wege, daten) => {
    await p.evaluate(async ({ name, wege, daten }) => {
      const P = await (await navigator.storage.getDirectory()).getDirectoryHandle(name, { create: true }), F = await P.getDirectoryHandle('Fotos', { create: true });
      const schreibe = async (d, n, inhalt) => { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(inhalt); await w.close(); };
      for (const [i, weg] of wege.entries()){
        const t = weg.split('/'), d = t.length > 1 ? await F.getDirectoryHandle(t[0], { create: true }) : F, c = document.createElement('canvas'); c.width = 400; c.height = 300;
        const g = c.getContext('2d'); g.fillStyle = `hsl(${i * 47} 25% 72%)`; g.fillRect(0, 0, 400, 300); g.fillStyle = `hsl(${i * 47} 25% 45%)`; g.fillRect(0, 210, 400, 90);
        await schreibe(d, t.at(-1), await new Promise(r => c.toBlob(r, 'image/jpeg')));
      }
      if (daten) await schreibe(await (await P.getDirectoryHandle('_Spektron', { create: true })).getDirectoryHandle('FotoKit', { create: true }), '_Bildumbenenner.json', JSON.stringify(daten));
      window.showDirectoryPicker = async () => P;
    }, { name, wege, daten });
    await ui.oeffnen(p); for (let i = 0; !(await ui.projekt(p)).startsWith(name.slice(0, 7)) && i < 100; i++) await p.waitForTimeout(100);
    await p.waitForFunction(n => !document.body.inert && document.querySelectorAll('#list .row').length === n, wege.length);
  };
  const datei = name => page.evaluate(async name => { const d = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle(name)).getDirectoryHandle('_Spektron')).getDirectoryHandle('FotoKit'); return JSON.parse(await (await (await d.getFileHandle('_Bildumbenenner.json')).getFile()).text()); }, name);
  const gespeichert = p => p.waitForFunction(() => /Projekt gespeichert/.test(document.getElementById('recoveryStatus').textContent), null, { timeout: 10000 });
  /** Raster als [Abschnitt, [Bild-Nummern aus dem Dateinamen]] */
  const raster = (p = page) => p.evaluate(() => { const o = []; for (const e of document.querySelectorAll('#list > .fk-abschnitt, #list > .row')){ if (e.classList.contains('row')){ if (e.classList.contains('discarded')) continue; if (!o.length) o.push(['', []]); o.at(-1)[1].push(+/_(\d+)/.exec(e.querySelector('.tsub').title)[1]); } else o.push([e.dataset.ab, []]); } return o; });
  const leiste = (p = page) => p.locator('#abListe .ab-zeile .ab-name').evaluateAll(l => l.map(b => b.children[0].textContent + ' · ' + parseInt(b.children[1].textContent, 10)));
  const kachel = (nr, p = page) => p.locator(`#list .row[aria-label*="_${String(nr).padStart(4, '0')}."]`);
  const klick = (nr, ...modifiers) => kachel(nr).locator('.tinfo').click({ modifiers });
  const gewaehlt = () => page.locator('#list .row.gewaehlt').evaluateAll(l => l.map(e => +/_(\d+)/.exec(e.getAttribute('aria-label'))[1]));
  const zeile = (name, p = page) => p.locator('#abListe .ab-zeile').filter({ has: p.locator('.ab-name span').getByText(name, { exact: true }) });
  const shot = async n => { if (SHOTS){ await page.setViewportSize({ width: 1500, height: 1000 }); await page.waitForTimeout(700); await page.screenshot({ path: path.join(SHOTS, n) }); await page.setViewportSize({ width: 1500, height: 1700 }); } };
  const bilder = n => Array.from({ length: n }, (_, i) => `IMG_${String(i + 1).padStart(4, '0')}.jpg`);
  const A = '99.9001 Musterstraße Teststadt Abc';

  /* ---------- ohne Abschnitte: alles wie bisher, die Leiste kommt erst auf Klick ---------- */
  await projekt(page, A, bilder(10));
  assert.equal(await page.locator('#abLeiste').isVisible(), false); assert.equal(await page.locator('#wahlLeiste').isVisible(), false);
  assert.deepEqual(await raster(), [['', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]]]);
  await page.click('#btnAb'); assert.equal(await page.locator('#btnAb').getAttribute('aria-expanded'), 'true'); assert.deepEqual(await leiste(), ['ohne Abschnitt · 10']);

  /* ---------- Abschnitte vorab anlegen: Enter legt an, das Feld bleibt für den nächsten offen ---------- */
  await page.fill('#fDesc', 'Übersicht'); await page.waitForTimeout(1500); await gespeichert(page); const dokuVorher = (await datei(A)).dokuGeaendert; assert.ok(dokuVorher);
  await page.click('#abNeu');
  for (const n of [L1, R1, '  2. OG,   Wohnung links ']){ await page.fill('#abName', n); await page.keyboard.press('Enter'); assert.equal(await page.inputValue('#abName'), ''); }
  await page.fill('#abName', '1. og, wohnung LINKS'); await page.keyboard.press('Enter'); assert.match(await page.textContent('#abMeldung'), /„1\. OG, Wohnung links“ gibt es schon/);
  await page.keyboard.press('Escape'); assert.equal(await page.locator('#abForm').isVisible(), false);
  assert.deepEqual(await leiste(), [L1 + ' · 0', R1 + ' · 0', L2 + ' · 0', 'ohne Abschnitt · 10']);
  await page.waitForTimeout(1200); await gespeichert(page); let d = await datei(A); assert.deepEqual(d.abschnitte, [L1, R1, L2]); assert.equal(d.dokuGeaendert, dokuVorher, 'leere Abschnitte ändern die Bilddokumentation nicht'); assert.equal(d.format, 1);

  /* ---------- auswählen ---------- */
  await klick(2); assert.deepEqual(await gewaehlt(), []); await klick(5, 'Shift'); assert.deepEqual(await gewaehlt(), [2, 3, 4, 5]);
  assert.equal(await page.textContent('#wahlZahl'), '4 Fotos ausgewählt');
  await klick(4, 'Control'); await klick(8, 'Control'); assert.deepEqual(await gewaehlt(), [2, 3, 5, 8]);
  await page.keyboard.press('Escape'); assert.deepEqual(await gewaehlt(), []); assert.equal(await page.locator('#wahlLeiste').isVisible(), false);
  await klick(1); await klick(3, 'Control'); assert.deepEqual(await gewaehlt(), [1, 3], 'Strg + Klick nimmt das zuvor angeklickte Foto mit');
  await page.keyboard.press('Control+a'); assert.equal((await gewaehlt()).length, 10); await klick(6); assert.deepEqual(await gewaehlt(), [], 'Klick ohne Taste hebt die Auswahl auf');
  await kachel(5).hover(); await kachel(5).locator('.wahl-knopf').click(); await kachel(7).hover(); await kachel(7).locator('.wahl-knopf').click(); assert.deepEqual(await gewaehlt(), [5, 7], 'Kreis auf der Kachel, ohne Tastatur');
  assert.equal(await page.locator('#list .row.discarded').count(), 0, 'Auswählen ist nicht „Weg“');

  /* ---------- hineinziehen ---------- */
  await kachel(7).dragTo(zeile(R1)); assert.deepEqual(await raster(), [['', [1, 2, 3, 4, 6, 8, 9, 10]], [R1, [5, 7]]]);
  assert.match(await page.textContent('#banner'), /2 Fotos jetzt in „1\. OG, Wohnung rechts“/); assert.deepEqual(await gewaehlt(), []);
  await klick(1); await klick(3, 'Shift'); await kachel(2).dragTo(zeile(L1));
  assert.deepEqual(await raster(), [['', [4, 6, 8, 9, 10]], [L1, [1, 2, 3]], [R1, [5, 7]]], 'leerer Abschnitt kommt an seinen Platz in der Leiste');
  assert.deepEqual(await leiste(), [L1 + ' · 3', R1 + ' · 2', L2 + ' · 0', 'ohne Abschnitt · 5']);
  await kachel(9).dragTo(zeile(L2)); assert.deepEqual((await raster()).at(-1), [L2, [9]], 'einzelnes Foto ohne Auswahl');
  await page.click('#bAbUndo'); assert.deepEqual(await raster(), [['', [4, 6, 8, 9, 10]], [L1, [1, 2, 3]], [R1, [5, 7]]], 'Rückgängig');
  // nach dem Verschieben Eingetragenes überlebt „Rückgängig“: Abschnitt eines anderen Fotos und ein neu angelegter leerer Abschnitt
  await kachel(9).dragTo(zeile(R1)); await ui.feld(page, 'sec', (await raster()).flatMap(x => x[1]).indexOf(3)).fill('Flur'); await page.click('#abNeu'); await page.fill('#abName', 'Dach'); await page.keyboard.press('Enter'); await page.keyboard.press('Escape');
  await page.click('#bAbUndo'); assert.deepEqual(await raster(), [['', [4, 6, 8, 9, 10]], [L1, [1, 2]], ['Flur', [3]], [R1, [5, 7]]]); assert.ok((await leiste()).includes('Dach · 0'));
  await zeile('Dach').locator('.ab-weg').click(); await kachel(3).dragTo(zeile(L1)); assert.deepEqual(await raster(), [['', [4, 6, 8, 9, 10]], [L1, [1, 2, 3]], [R1, [5, 7]]]);
  await klick(9); await page.keyboard.press('Alt+x'); assert.equal(await page.locator('#bAbUndo').count(), 0, 'nach „Weg“ passt „Rückgängig“ nicht mehr'); await klick(9); await page.keyboard.press('Alt+x');
  // per Liste statt Ziehen, auf die Zwischenzeile im Raster, zurück nach „ohne Abschnitt“
  await klick(8); await klick(9, 'Control'); await page.selectOption('#wahlZiel', { label: L2 }); await kachel(4).dragTo(page.locator('.fk-abschnitt', { hasText: L1 }));
  assert.deepEqual(await raster(), [['', [6, 10]], [L1, [1, 2, 3, 4]], [R1, [5, 7]], [L2, [8, 9]]]);
  await klick(1); await klick(2, 'Shift'); await shot('1-auswahl.png'); await kachel(1).dragTo(zeile('ohne Abschnitt')); assert.deepEqual(await raster(), [['', [6, 10, 1, 2]], [L1, [3, 4]], [R1, [5, 7]], [L2, [8, 9]]]);
  // „＋ Neuer Abschnitt“ mit Fotos
  await klick(6); await klick(10, 'Control'); await kachel(6).dragTo(page.locator('#abNeu')); assert.equal(await page.textContent('#abFormT'), 'Neuer Abschnitt für 2 Fotos');
  await page.fill('#abName', 'Keller'); await page.click('#abOk'); assert.deepEqual((await raster()).at(-1), ['Keller', [6, 10]]); assert.equal(await page.locator('#abForm').isVisible(), false);
  // zwischen zwei Fotos eines anderen Abschnitts: das gezogene gehört dorthin, dessen Fotos bleiben zusammen
  await kachel(6).dragTo(kachel(4), { targetPosition: { x: 5, y: 60 } }); assert.deepEqual(await raster(), [['', [1, 2]], [L1, [3, 6, 4]], [R1, [5, 7]], [L2, [8, 9]], ['Keller', [10]]]);
  assert.match(await page.textContent('#banner'), /1 Foto jetzt in „1\. OG, Wohnung links“/);
  // umbenennen, leeren entfernen, springen
  await zeile('Keller').locator('.ab-um').click(); await page.fill('#abName', 'KG'); await page.keyboard.press('Enter'); assert.equal((await raster()).at(-1)[0], 'KG');
  await kachel(10).dragTo(zeile('ohne Abschnitt')); assert.equal(await zeile('KG').locator('.ab-weg').count(), 1); assert.equal(await zeile(L1).locator('.ab-weg').count(), 0); await zeile('KG').locator('.ab-weg').click();
  assert.deepEqual(await leiste(), [L1 + ' · 3', R1 + ' · 2', L2 + ' · 2', 'ohne Abschnitt · 3']);
  await zeile(R1).locator('.ab-name').click(); assert.match(await page.locator('#list .row.active').getAttribute('aria-label'), /_0005/); await shot('2-leiste.png');
  const soll = await raster(); await gespeichert(page); d = await datei(A);
  assert.deepEqual(d.abschnitte, [L1, R1, L2]); assert.ok(d.dokuGeaendert > dokuVorher); assert.equal(d.bilder['IMG_0008.jpg'].abschnitt, L2);
  // Handbewegte Reihenfolge und Abschnitte nach dem Neuladen gleich; „Dateiname“ reißt nichts auseinander: Fotos ohne Abschnitt bleiben vorn
  await ui.mehr(page, 'mehrReload'); await page.waitForFunction(() => !document.body.inert && document.querySelectorAll('#list .row').length === 10); assert.deepEqual(await raster(), soll);
  await ui.sortieren(page, 'name'); const abschnittVon = r => new Map(r.flatMap(([a, l]) => l.map(n => [n, a]))), vorher = abschnittVon(soll);
  for (const [n, a] of abschnittVon(await raster())) assert.equal(a, vorher.get(n), `Foto ${n} bleibt in seinem Abschnitt`);

  /* ---------- Die Falle bis 2.21.0: nur das erste Foto trägt den Abschnitt, die anderen erben ---------- */
  const erbe = { app: 'Bildumbenenner', format: 1, version: '2.21.0', projekt: {}, benennung: { sort: 'manual' }, reihenfolge: bilder(9), bilder: { 'IMG_0001.jpg': { abschnitt: L1 }, 'IMG_0004.jpg': { abschnitt: R1 }, 'IMG_0007.jpg': { abschnitt: L2 } } };
  const start = [[L1, [1, 2, 3]], [R1, [4, 5, 6]], [L2, [7, 8, 9]]];
  const frisch = async nr => { await projekt(page, `99.90${nr} Beispielweg Teststadt Abc`, bilder(9), erbe); assert.deepEqual(await raster(), start); };
  await frisch(11); assert.equal(await page.locator('#abLeiste').isVisible(), true, 'Projekt mit Abschnitten: Leiste ist da');
  await kachel(4).dragTo(kachel(8), { targetPosition: { x: 5, y: 60 } }); assert.deepEqual(await raster(), [[L1, [1, 2, 3]], [R1, [5, 6]], [L2, [7, 4, 8, 9]]], 'erstes Foto weggezogen: die übrigen bleiben');
  await page.click('#bAbUndo'); assert.deepEqual(await raster(), start);
  await klick(4); await page.keyboard.press('Alt+x'); assert.deepEqual(await raster(), [[L1, [1, 2, 3]], [R1, [5, 6]], [L2, [7, 8, 9]]], '„Weg“ beim ersten Foto');
  await page.click('#pickInvert'); assert.deepEqual(await raster(), [[R1, [4]]]); await page.click('#bPickUndo'); assert.deepEqual(await raster(), [[L1, [1, 2, 3]], [R1, [5, 6]], [L2, [7, 8, 9]]]);
  await frisch(12); await klick(4); await page.click('#pvEarlier'); assert.deepEqual(await raster(), [[L1, [1, 2, 4, 3]], [R1, [5, 6]], [L2, [7, 8, 9]]], '„◂ Früher“ über die Grenze');

  /* ---------- mehrere Foto-Ordner: jedes Foto bleibt in seinem Ordner ---------- */
  const wege = [1, 2, 3].map(n => `Bilder A/IMG_000${n}.jpg`).concat([4, 5, 6].map(n => `Bilder B/IMG_000${n}.jpg`));
  await projekt(page, '99.9013 Probeallee Teststadt Abc', wege, { app: 'Bildumbenenner', format: 1, version: '2.21.0', abschnitte: [L1], bilder: {} });
  await klick(2); await klick(5, 'Control'); await kachel(5).dragTo(zeile(L1)); assert.deepEqual(await raster(), [['', [1, 3]], [L1, [2]], ['', [4, 6]], [L1, [5]]]); assert.deepEqual(await leiste(), [L1 + ' · 2', 'ohne Abschnitt · 4']);

  /* ---------- zwei Fenster legen gleichzeitig Abschnitte an: beide bleiben, kein Widerspruch ---------- */
  const Z = '99.9014 Zweitweg Teststadt Abc'; await projekt(page, Z, bilder(3), { app: 'Bildumbenenner', format: 1, version: '2.21.0', abschnitte: ['Alt'], bilder: {} });
  const zwei = await neueSeite(); await projekt(zwei, Z, bilder(3));
  await page.click('#abNeu'); await page.fill('#abName', 'Links'); await page.keyboard.press('Enter'); await page.waitForTimeout(1200);
  await zeile('Alt', zwei).locator('.ab-weg').click(); await zwei.click('#abNeu'); await zwei.fill('#abName', 'Rechts'); await zwei.keyboard.press('Enter');
  for (let t = Date.now(); Date.now() - t < 10000 && JSON.stringify((await datei(Z)).abschnitte) !== JSON.stringify(['Rechts', 'Links']);) await page.waitForTimeout(150);
  assert.deepEqual((await datei(Z)).abschnitte, ['Rechts', 'Links']); assert.doesNotMatch(await zwei.textContent('#banner'), /Widersprüchlich/);

  assert.deepEqual(errors, []);
  console.log(`OK Leiste „Abschnitte“ (${browserName}): anlegen, auswählen, hineinziehen, zuweisen, umbenennen, Rückgängig, Geerbtes bleibt, Ordner, zwei Fenster`);
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); if (server) server.close(); });
