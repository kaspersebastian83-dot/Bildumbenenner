// FotoKit Vor Ort 1.10.0 / FotoKit 2.25.0 – Fotos mit dem Finger sortieren (Wunsch Dr. S 29.12.2026): node tests/sortieren-browser.cjs [chromium|firefox|webkit]
// Handy: eigener Modus „⇅ Sortieren“ mit Griff; Tippen, Wischen und „Mehrere“ in der normalen Liste bleiben, wie sie sind. Mit echten Berührungen nur in Chromium.
// FotoKit: Reihenfolge aus der ZIP, andere Fotos im Ordner behalten ihre Plätze; zweite ZIP mit Häkchen. SHOTS=<Ordner> legt Bilder ab. Nur erfundene Werte.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const playwright = require('playwright'), ui = require('./fk-ui.cjs');
const browserName = process.argv[2] || 'chromium', root = path.join(__dirname, '..'), SHOTS = process.env.SHOTS, A = '99.9001 Musterstraße Teststadt Abc';
let browser, server;
(async () => {
  server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const basis = `http://127.0.0.1:${server.address().port}/`;
  browser = await playwright[browserName].launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
  const errors = [], ok = t => console.log('OK Sortieren: ' + t);
  const beobachten = p => { p.setDefaultTimeout(15000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); };
  const shot = async (p, name) => { if (SHOTS){ await p.waitForTimeout(250); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); } };

  /* ---------- Handy ---------- */
  const B = 390, H = 844, c = await browser.newContext({ viewport: { width: B, height: H }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: browserName !== 'firefox', hasTouch: true, acceptDownloads: true, serviceWorkers: 'block' });
  const h = await c.newPage(); beobachten(h); await h.goto(basis + 'vorort.html');
  const jpeg = i => h.evaluate(async i => {
    const c = document.createElement('canvas'); c.width = 400 + i * 4; c.height = 300; const g = c.getContext('2d'); g.fillStyle = `hsl(${i * 40},30%,50%)`; g.fillRect(0, 0, c.width, 300);
    return [...new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .9))).arrayBuffer())];
  }, i).then(a => Buffer.from(a));
  const aufnehmen = async i => { const n = await h.evaluate(() => V.fotos.length); await h.setInputFiles('#kamera', { name: 'image.jpg', mimeType: 'image/jpeg', buffer: await jpeg(i) }); await h.waitForFunction(n => V.fotos.length === n + 1 && !document.getElementById('blatt').hidden, n); };
  const reihe = () => h.evaluate(() => V.fotos.map(f => f.nr).join()), gespeichert = () => h.evaluate(() => lies(LISTE(V.uid)).fotos.map(f => f.nr).join());
  const Zeile = nr => h.locator(`.zeile[data-foto="${nr}"]`), griff = nr => Zeile(nr).locator('.sgriff'), mitte = async l => { const q = await l.boundingBox(); return [q.x + q.width / 2, q.y + q.height / 2]; };
  await h.locator('#projekt').click(); await h.locator('#nr').fill('99.9001'); await h.locator('#nrOkKnopf').click();
  await aufnehmen(1); await h.locator('#fertig').click(); assert.equal(await h.locator('#sortieren').count(), 0, 'ein Foto: kein Knopf');
  for (let i = 2; i <= 9; i++){ await aufnehmen(i); await h.locator('#fertig').click(); }
  // Foto 1–5 im Bad, 6–8 im Keller, 9 allein
  await h.evaluate(() => { V.fotos.forEach((f, i) => { f.raum = i < 5 ? 'EG Bad' : i < 8 ? 'KG Keller' : 'DG Flur'; f.beschreibung = 'Bild ' + (i + 1); }); sichere(); zeichne(); });
  const START = '1,2,3,4,5,6,7,8,9'; assert.equal(await reihe(), START);
  // normale Liste: kein Griff, Antippen öffnet das Foto, „Mehrere“ geht
  assert.equal(await h.locator('.sgriff').count(), 0); await Zeile(9).count().then(n => assert.equal(n, 0, 'data-foto nur im Modus'));
  await h.locator('.zeile').first().click(); assert.equal(await h.locator('#blatt').isVisible(), true); await h.locator('#fertig').click();
  await h.locator('#mehrere').click(); assert.equal(await h.locator('#sortieren').count(), 0); assert.ok(await h.locator('.haken').count()); await h.locator('#wahlZu').click();
  // Modus: Griff nur, wo es etwas zu tauschen gibt; Tippen neben den Griff öffnet nichts
  await h.locator('#sortieren').click(); assert.equal(await h.locator('#sortFuss').isVisible(), true); assert.equal(await h.locator('#fuss').isVisible(), false); assert.equal(await h.locator('.sgriff').count(), 8); assert.equal(await h.locator('#sortZurueck').isDisabled(), true);
  assert.equal(await h.locator('.zeile').first().getAttribute('data-foto'), '1', 'Foto 1 oben'); await h.evaluate(() => scrollTo(0, 0)); await h.waitForTimeout(80); await shot(h, '1-sortieren');
  const g = await griff(1).boundingBox(); assert.ok(g.width >= 48 && g.height >= 48, 'Griff groß genug'); assert.ok(await h.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await Zeile(1).locator('.txt').click(); assert.equal(await h.locator('#blatt').isVisible(), false);
  // Pfeiltasten: am Rand des Raums ist Schluss, der Griff bleibt angewählt
  await griff(3).focus(); await h.keyboard.press('ArrowUp'); await h.keyboard.press('ArrowUp'); await h.keyboard.press('ArrowUp'); assert.equal(await reihe(), '3,1,2,4,5,6,7,8,9'); assert.equal(await gespeichert(), await reihe());
  assert.equal(await h.evaluate(() => document.activeElement.closest('.zeile').dataset.foto), '3'); assert.match(await h.locator('#sortSagt').textContent(), /^Bild 3 steht jetzt auf Platz 1 von 5\.$/);
  await h.locator('#sortZurueck').click(); assert.equal(await reihe(), '1,3,2,4,5,6,7,8,9'); await h.locator('#sortZurueck').click(); assert.equal(await reihe(), START); assert.equal(await h.locator('#sortZurueck').isDisabled(), true);
  ok('Modus, Pfeiltasten, Rückgängig; normale Liste unverändert');
  if (browserName === 'chromium'){
    const cdp = await c.newCDPSession(h), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y }] });
    const ziehe = async (x, y, y2, ende = 'touchEnd', bild) => { await T('touchStart', x, y); for (let i = 1; i <= 10; i++){ await T('touchMove', x, y + (y2 - y) * i / 10); await h.waitForTimeout(16); } if (bild) await shot(h, bild); if (ende){ await T(ende); await h.waitForTimeout(260); } };
    await h.evaluate(() => scrollTo(0, 0)); let [x, y] = await mitte(griff(4)), y1 = (await mitte(griff(1)))[1];
    await ziehe(x, y, y1, 'touchEnd', '2-ziehen'); assert.equal(await reihe(), '4,1,2,3,5,6,7,8,9'); assert.equal(await gespeichert(), await reihe()); assert.deepEqual(await h.evaluate(() => V.fotos.map(f => f.raum).join()), [...Array(5).fill('EG Bad'), ...Array(3).fill('KG Keller'), 'DG Flur'].join());
    await h.locator('#sortZurueck').click(); assert.equal(await reihe(), START);
    // über den Raum hinaus: bleibt an dessen Rand; Abbruch durch das Handy (Anruf) ändert nichts
    await h.evaluate(() => scrollTo(0, 0)); [x, y] = await mitte(griff(4)); await ziehe(x, y, H - 130); assert.equal(await reihe(), '1,2,3,5,4,6,7,8,9'); await h.locator('#sortZurueck').click();
    await h.evaluate(() => scrollTo(0, 0)); [x, y] = await mitte(griff(1)); await ziehe(x, y, y + 100, 'touchCancel'); assert.equal(await reihe(), START);
    // Wischen neben dem Griff rollt
    await ziehe(120, H - 220, H - 480); assert.ok(await h.evaluate(() => scrollY) > 100, 'rollt'); assert.equal(await reihe(), START);
    // loslassen und sofort Fertig: der letzte Schritt gilt
    await h.evaluate(() => scrollTo(0, 0)); [x, y] = await mitte(griff(1)); await T('touchStart', x, y); await T('touchMove', x, y + 40); await T('touchMove', x, y + 92); await T('touchEnd'); await h.locator('#sortFertig').click(); await h.waitForTimeout(250);
    assert.equal(await reihe(), '2,1,3,4,5,6,7,8,9'); assert.equal(await h.locator('#fuss').isVisible(), true); assert.equal(await h.locator('.sgriff').count(), 0);
    await h.locator('#sortieren').click(); await griff(1).focus(); await h.keyboard.press('ArrowUp'); assert.equal(await reihe(), START);
    await h.locator('#sortFertig').click(); await h.evaluate(() => scrollTo(0, 0)); await ziehe(B - 40, H - 200, H - 460); assert.ok(await h.evaluate(() => scrollY) > 100, 'normale Liste: Wischen am rechten Rand rollt'); assert.equal(await h.locator('#blatt').isVisible(), false); assert.equal(await reihe(), START);
    await h.evaluate(() => scrollTo(0, 0)); ok('mit dem Finger: ziehen, Raumgrenze, Abbruch, Wischen');
  } else await h.locator('#sortFertig').click();

  /* ---------- ZIP 1: sortiert ---------- */
  const alsZip = async () => {
    await h.locator('#zipAuf').click(); await h.waitForFunction(() => !document.getElementById('laden').disabled);
    const [dl] = await Promise.all([h.waitForEvent('download'), h.locator('#laden').click()]), z = { name: dl.suggestedFilename(), buffer: fs.readFileSync(await dl.path()) };
    await h.locator('#sichernZu').click(); return z;
  };
  const hoch = async (nr, n) => { await h.locator('#sortieren').click(); await griff(nr).focus(); for (let i = 0; i < Math.abs(n); i++) await h.keyboard.press(n > 0 ? 'ArrowUp' : 'ArrowDown'); await h.locator('#sortFertig').click(); };
  const zip0 = await alsZip(); assert.equal(await h.evaluate(() => V.gesichert === stand()), true);
  await hoch(3, 2); assert.equal(await reihe(), '3,1,2,4,5,6,7,8,9'); assert.equal(await h.evaluate(() => V.gesichert === stand()), false, 'umsortiert heißt: noch nicht gesichert');
  const zip1 = await alsZip();
  // neu laden: Reihenfolge bleibt; ein neues Foto erbt den Raum des zuletzt aufgenommenen. Umsortiert wird auch der letzte Raum
  await h.reload(); assert.equal(await reihe(), '3,1,2,4,5,6,7,8,9');
  await aufnehmen(10); assert.equal(await h.evaluate(() => V.fotos[9].raum), 'DG Flur'); await h.locator('#fText').fill('Bild 10'); await h.locator('#fertig').click();
  await hoch(10, 1); await hoch(8, 1); await hoch(5, 1); assert.equal(await reihe(), '3,1,2,5,4,6,8,7,10,9');
  assert.equal(await h.evaluate(() => neuestes().nr), 10, 'zuletzt aufgenommen, nicht zuletzt in der Liste');
  assert.equal(await h.evaluate(() => { const v = V; V = { ...v, fotos: v.fotos.map(f => ({ ...f, probe: f.nr === 10 ? 'A7' : f.nr === 9 ? 'P3' : '' })) }; const p = naechsteProbe(); V = v; return p; }), 'A8', 'Kürzel wie beim zuletzt aufgenommenen Foto');
  const zip2 = await alsZip();
  await hoch(1, 1); await aufnehmen(11); await h.locator('#fText').fill('Bild 11'); await h.locator('#fertig').click(); await hoch(11, 2); assert.equal(await reihe(), '1,3,2,5,4,6,8,7,11,10,9'); const zip3 = await alsZip();
  // Escape verlässt den Modus; Projektwechsel beendet ihn
  await h.locator('#sortieren').click(); await h.keyboard.press('Escape'); assert.equal(await h.locator('#sortFuss').isVisible(), false);
  await h.locator('#sortieren').click(); await h.evaluate(() => projektOeffnen('99.9002')); assert.equal(await h.locator('#sortFuss').isVisible(), false); assert.equal(await h.locator('#fuss').isVisible(), true); await h.evaluate(() => projektOeffnen('99.9001')); assert.equal(await h.locator('.sgriff').count(), 0);
  // verwaistes Foto (Liste kennt es nicht mehr): Die Reihenfolge von Hand bleibt, das Foto kommt ans Ende
  await h.evaluate(() => { const i = V.fotos.findIndex(f => f.nr === 4); V.fotos.splice(i, 1); sichere(); }); await h.reload(); await h.waitForFunction(() => V.fotos.length === 11); assert.equal(await reihe(), '1,3,2,5,6,8,7,11,10,9,4');
  ok('Reihenfolge bleibt nach Neuladen, ZIP trägt sie');

  /* ---------- FotoKit ---------- */
  const page = await (await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: 'block' })).newPage(); beobachten(page); page.on('dialog', d => d.accept());
  await page.goto(basis + 'index.html');
  const canWrite = await page.evaluate(async () => { try{ const d = await navigator.storage.getDirectory(), x = await d.getFileHandle('probe', { create: true }); if (!('showDirectoryPicker' in window) || !x.createWritable) return false; const w = await x.createWritable(); await w.write('t'); await w.close(); return true; }catch{ return false; } });
  if (!canWrite){ console.log(`SKIP FotoKit-Teil (${browserName}): kein schreibbarer Ordnerzugriff`); assert.deepEqual(errors, []); await browser.close(); server.close(); return; }
  const TAG = await h.evaluate(() => { const d = new Date(V.fotos[0].aufgenommen), z = n => String(n).padStart(2, '0'); return `${z(d.getDate())}.${z(d.getMonth() + 1)}.${d.getFullYear()}`; });
  // im Handy-Ordner liegen schon zwei Kamerafotos: eines vorn (A…), eines hinten (Z…)
  const anlegen = async a => { await page.evaluate(async ([a, tag]) => {
    const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(a, { create: true }), d = await (await p.getDirectoryHandle('Fotos', { create: true })).getDirectoryHandle('Handy ' + tag, { create: true });
    for (const [i, n] of ['00_Kamera.jpg', 'Z_Kamera.jpg'].entries()){ const c = document.createElement('canvas'); c.width = 80 + i; c.height = 60; c.getContext('2d').fillRect(0, 0, 80, 60);
      const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(await new Promise(r => c.toBlob(r, 'image/jpeg'))); await w.close(); }
  }, [a, TAG]); };
  const oeffnen = async (n, a = A) => { await page.evaluate(async a => { const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(a); window.showDirectoryPicker = async () => p; }, a); await ui.oeffnen(page); await page.waitForFunction(n => document.querySelectorAll('#list .row').length === n && !document.body.inert, n); };
  const folge = () => page.locator('#list .row').evaluateAll(l => l.map(r => (/Bild (\d+)/.exec(r.querySelector('.tdesc').textContent) || [, r.getAttribute('aria-label').split('/').pop()[0]])[1]).join());
  // Alt + ← auf der Kachel, auch hinter dem offenen Dialog (steht für eine Änderung in der Zwischenzeit)
  const frueher = async (text, n) => { for (let i = 0; i < n; i++) await page.locator('#list .row').filter({ has: page.locator('.tdesc', { hasText: text }) }).evaluate(r => { r.querySelector('.tinfo').click(); r.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true, cancelable: true })); }); };
  const dialog = async zip => {
    await page.click('#btnMehr'); const [f] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#mosaikMehrPop #mehrHandy').click()]);
    await f.setFiles({ name: zip.name, mimeType: 'application/zip', buffer: zip.buffer }); await page.locator('#dlgHandy').waitFor();
    return { knopf: await page.locator('#hzLos').textContent(), l: await page.locator('#hzAend label').evaluateAll(l => l.map(x => [x.querySelector('input').checked, x.querySelector('span').innerText.split('\n').slice(1).join(' | ')])) };
  };
  const los = async () => { await page.evaluate(() => { document.getElementById('banner').textContent = ''; }); await page.locator('#hzLos').click(); await page.waitForFunction(() => /eingelesen in|Keine neuen Fotos/.test(document.getElementById('banner').textContent) && !document.body.inert); return page.locator('#banner').textContent(); };
  const neuOeffnen = async n => { await page.waitForTimeout(900); await page.goto('about:blank'); await page.goto(basis + 'index.html'); await oeffnen(n); };
  const nichts = async (zip, was) => { const D = await dialog(zip); assert.deepEqual(D.l, [], was); await page.locator('#hzAbbrechen').click(); };

  // erste ZIP, am Handy sortiert: gleich in dieser Reihenfolge, Kamerafotos behalten ihre Plätze
  await anlegen(A); await oeffnen(2); assert.equal(await folge(), '0,Z');
  let D = await dialog(zip1); assert.deepEqual(D, { knopf: '9 Fotos einlesen', l: [] }); assert.match(await page.locator('#hzPruef').textContent(), /Am Handy sortiert/); await shot(page, '3-erste-zip');
  assert.match(await los(), /9 Fotos vom Handy eingelesen .* Reihenfolge wie am Handy, sie gilt jetzt „von Hand“\./); assert.equal(await folge(), '0,3,1,2,4,5,6,7,8,9,Z'); assert.equal(await page.locator('#sort').inputValue(), 'manual');
  await neuOeffnen(11); assert.equal(await folge(), '0,3,1,2,4,5,6,7,8,9,Z', 'gespeichert'); await nichts(zip1, 'dieselbe ZIP'); await nichts(zip0, 'ältere ZIP');
  ok('erste ZIP: Reihenfolge vom Handy übernommen');
  // zweite ZIP: nur am Handy weiter sortiert → Häkchen gesetzt; das neue Foto steht gleich richtig
  D = await dialog(zip2); assert.deepEqual(D, { knopf: '1 Foto einlesen, Reihenfolge übernehmen', l: [[true, 'Reihenfolge der Fotos: wie am Handy (4 Fotos stehen dort an anderer Stelle)']] });
  assert.match(await page.locator('#hzAend').textContent(), /Mit Häkchen gilt die Reihenfolge vom Handy/); await shot(page, '4-zweite-zip');
  await los(); assert.equal(await folge(), '0,3,1,2,5,4,6,8,7,10,9,Z'); ok('zweite ZIP: am Handy weiter sortiert, vorgewählt');
  // hier umsortiert, am Handy auch → bewusst wählen; ohne Häkchen bleibt alles, das neue Foto kommt hinter seinen Vorgänger
  await frueher('Bild 8', 6); assert.equal(await folge(), '0,8,3,1,2,5,4,6,7,10,9,Z');
  await nichts(zip2, 'nur hier umsortiert'); D = await dialog(zip3); assert.equal(D.l.length, 1); assert.equal(D.l[0][0], false); assert.match(D.l[0][1], /Auch hier in FotoKit umsortiert – bitte wählen\./); assert.equal(D.knopf, '1 Foto einlesen');
  assert.doesNotMatch(await los(), /Reihenfolge/); assert.equal(await folge(), '0,8,3,1,2,5,4,6,7,11,10,9,Z'); await nichts(zip3, 'abgewählt kommt mit derselben ZIP nicht wieder');
  ok('auch hier umsortiert: nichts vorgewählt, die Reihenfolge bleibt');

  // am Handy nicht sortiert: wie bisher nach Dateiname, die Sortierung bleibt; später am Handy sortiert → vorgewählt. Zwischendurch hier geändert → bleibt, die ZIP bietet es noch einmal an
  await page.evaluate(() => { localStorage.clear(); }); await page.goto('about:blank'); await page.goto(basis + 'index.html'); const A2 = '99.9001 Zweiter Ordner Abc'; await anlegen(A2); await oeffnen(2, A2);
  D = await dialog(zip0); assert.doesNotMatch(await page.locator('#hzPruef').textContent(), /sortiert/); assert.doesNotMatch(await los(), /Reihenfolge/); assert.equal(await folge(), '0,1,2,3,4,5,6,7,8,9,Z'); assert.equal(await page.locator('#sort').inputValue(), 'name');
  D = await dialog(zip1); assert.equal(D.knopf, 'Reihenfolge übernehmen'); assert.equal(D.l[0][0], true);
  await frueher('Bild 9', 1); const hier = await folge(); assert.match(await los(), /Die Reihenfolge wurde hier inzwischen geändert und bleibt so/); assert.equal(await folge(), hier);
  D = await dialog(zip1); assert.equal(D.l[0][0], false, 'noch einmal angeboten'); await page.locator('#hzAend input').check(); assert.equal(await page.locator('#hzLos').textContent(), 'Reihenfolge übernehmen'); await los(); assert.equal(await folge(), '0,3,1,2,4,5,6,7,8,9,Z');
  ok('unsortiert wie bisher, später sortiert übernommen');
  assert.deepEqual(errors, []); await browser.close(); server.close();
})().catch(async e => { console.error(e); try{ await browser.close(); }catch{} process.exit(1); });
