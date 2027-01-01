// FotoKit 2.28.0 – Feinschliff am PC (Wunsch Dr. S 31.12.2026): node tests/feinschliff-pc-browser.cjs [chromium|firefox|webkit]
// Doppelklick auf „Weg“ nimmt nur ein Foto; beim Anhaken rutscht nichts und „Rückgängig“ bleibt; Enter behält das Getippte, Tab übernimmt den Vorschlag,
// „P7“ + Enter holt weiter den LabelKit-Text; Sortieren und Ziehen lassen sich zurücknehmen; lange Beschreibungen stehen ganz da.
// Ordner im Browser-Dateisystem (OPFS), gezeichnete Bilder; alle Räume, Proben und Nummern sind erfunden. SHOTS=<Ordner> speichert Bilder.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http'), playwright = require('playwright');
const ui = require('./fk-ui.cjs');
const browserName = process.argv[2] || 'chromium', root = path.resolve(__dirname, '..'), SHOTS = process.env.SHOTS || '';
const TEXTE = ['EG Küche, Übersicht', 'EG Küche, Decke, verrußt', 'EG Küche, Wand', 'EG Flur, Übersicht', 'EG Wohnzimmer, Außenwand links vom Fenster, verrußt', 'EG Wohnzimmer, Außenwand links vom Fenster, gereinigt',
  'OG Bad, Decke', 'OG Bad, Boden', 'OG Bad, Fliesen', 'OG Flur, Treppe', '', ''];
let browser, server;
(async () => {
  server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': /\.html$/.test(f) ? 'text/html; charset=utf-8' : /\.js$/.test(f) ? 'text/javascript' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  browser = await playwright[browserName].launch();
  const errors = [];
  /** Projekt mit 12 Fotos öffnen; hand = gespeicherte Reihenfolge „von Hand“ (Fotonummern) */
  const neu = async ({ hand, breite = 1366, hoehe = 768 } = {}) => {
    const c = await browser.newContext({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: 'block', locale: 'de-DE', timezoneId: 'Europe/Berlin' });
    const p = await c.newPage(); p.setDefaultTimeout(10000); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    await p.evaluate(async ({ texte, hand }) => {
      localStorage.setItem('willkommen-gelesen', '1');
      const r = await navigator.storage.getDirectory(), proj = await r.getDirectoryHandle('99.9002 Musterstadt', { create: true }), dir = n => proj.getDirectoryHandle(n, { create: true }), fotos = await dir('Fotos');
      const schreibe = async (d, n, t) => { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(t); await w.close(); };
      const name = i => `IMG_${String(i).padStart(4, '0')}.jpg`, bilder = {};
      for (let i = 1; i <= texte.length; i++) {
        const k = document.createElement('canvas'); k.width = 400; k.height = 300; const g = k.getContext('2d'); g.fillStyle = ['#d9d2c4', '#c9d3d6', '#d8cdbd'][i % 3]; g.fillRect(0, 0, 400, 300); g.fillStyle = '#8c7a63'; g.fillRect(0, 210, 400, 90); g.fillStyle = '#a07850'; g.fillRect(40 + i * 20, 110, 50, 100);
        await schreibe(fotos, name(i), await new Promise(ok => k.toBlob(ok, 'image/jpeg', .8))); if (texte[i - 1]) bilder[name(i)] = { beschreibung: texte[i - 1] };
      }
      await schreibe(await dir('Laboraufträge'), '99.9002_30.12.2026_Daten.json', JSON.stringify({ version: '4.39.1', projekt: { nr: '99.9002' }, probenStartNr: 7, proben: [{ id: 1, z2: 'KG Heizraum', z3: 'verrußt', z4: 'Untersicht' }], chloridProben: [], asbestProben: [], sonstigeProben: [] }));
      await schreibe(await (await dir('_Spektron')).getDirectoryHandle('FotoKit', { create: true }), '_Bildumbenenner.json', JSON.stringify({ app: 'Bildumbenenner', format: 1, version: '2.27.0', projekt: { proj: '99.9002' }, ...(hand ? { benennung: { sort: 'manual' }, reihenfolge: hand.map(name) } : {}), bilder }));
      window.showDirectoryPicker = async () => proj;
    }, { texte: TEXTE, hand });
    await ui.oeffnen(p); await p.waitForFunction(n => document.querySelectorAll('#list .row').length === n, TEXTE.length, { timeout: 15000 }); await p.waitForTimeout(500);
    return p;
  };
  const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  const reihe = p => p.$$eval('#list .row', es => es.map(e => +/(\d+)\.jpg$/.exec(e.getAttribute('aria-label'))[1]));
  const weg = p => p.$$eval('#list .row', es => es.filter(e => e.classList.contains('discarded')).map(e => +/(\d+)\.jpg$/.exec(e.getAttribute('aria-label'))[1]));
  const oben = p => p.$$eval('#list .row', es => es.map(e => Math.round(e.getBoundingClientRect().top)));
  const gleich = (a, b, was = 'nichts rutscht') => assert.ok(a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= 1), `${was}: ${b} → ${a}`);   // Rundung
  const meldung = p => p.locator('#banner').textContent();
  const mitte = async l => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const datei = p => p.evaluate(async () => JSON.parse(await (await (await (await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('99.9002 Musterstadt')).getDirectoryHandle('_Spektron')).getDirectoryHandle('FotoKit')).getFileHandle('_Bildumbenenner.json')).getFile()).text()));
  const bis = async (fn, was) => { for (let i = 0; i < 80; i++) { if (await fn()) return; await new Promise(r => setTimeout(r, 100)); } assert.fail(was); };
  const bildNr = d => d.reihenfolge.map(n => +/(\d+)\.jpg$/.exec(n)[1]);

  /* ---------- 1 „Weg“: ein schneller zweiter Klick zählt nicht ---------- */
  const wegKnopf = async () => {
    const p = await neu(), b = p.locator('#pvDiscard'); await ui.foto(p, 2);
    const [x, y] = await mitte(b); await p.mouse.click(x, y); await p.waitForTimeout(150); await p.mouse.click(x, y); await p.waitForTimeout(100);
    assert.deepEqual(await weg(p), [3], 'Doppelklick nimmt nur ein Foto'); assert.equal(await p.locator('#pvName').textContent(), 'IMG_0004.jpg');
    await p.waitForTimeout(600); await p.mouse.click(x, y); assert.deepEqual(await weg(p), [3, 4], 'ein späterer Klick zählt');
    await b.focus(); await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); assert.deepEqual(await weg(p), [3, 4, 5, 6], 'Tastatur zählt jedes Mal');
    await ui.foto(p, 6); await p.keyboard.down('Alt'); for (let i = 0; i < 4; i++) await p.keyboard.down('x'); await p.keyboard.up('x'); await p.keyboard.up('Alt');
    assert.deepEqual(await weg(p), [3, 4, 5, 6, 7], 'Alt+X gehalten nimmt ein Foto');
    // bewusst zurück zum Foto und gleich noch einmal auf den Knopf: zählt, weil ein anderer Klick dazwischen war
    await ui.foto(p, 7); await b.click(); await ui.foto(p, 7); await b.click(); assert.deepEqual(await weg(p), [3, 4, 5, 6, 7]);
    // am letzten Foto bleibt die Karte stehen: Doppelklick holt es nicht gleich zurück
    await ui.foto(p, 11); const [a, c] = await mitte(b); await p.mouse.click(a, c); await p.waitForTimeout(150); await p.mouse.click(a, c); assert.ok((await weg(p)).includes(12));
    await p.context().close();
  };

  /* ---------- 2 Beim Anhaken rutscht nichts, „Rückgängig“ bleibt ---------- */
  const ruhigeKacheln = async (breite, hoehe) => {
    const p = await neu({ breite, hoehe }), start = await oben(p), haken = i => p.locator('#list .row').nth(i).locator('.pick input');
    await ui.inDoku(p, 5, false); gleich(await oben(p), start, 'Abhaken ändert keine Zeilenhöhe');
    await p.click('#pickNone'); gleich(await oben(p), start, 'die Meldung liegt auf der Titelzeile');
    const zwei = await mitte(haken(1)), drei = await mitte(haken(2)); await p.mouse.click(...zwei); await p.waitForTimeout(100); await p.mouse.click(...drei);
    assert.deepEqual(await weg(p), [1, 4, 5, 6, 7, 8, 9, 10, 11, 12], 'beide Haken zählen'); gleich(await oben(p), start);
    assert.match(await meldung(p), /In der Doku jetzt 2 von 12 Fotos/); assert.equal(await p.locator('#bPickUndo').isVisible(), true, '„Rückgängig“ bleibt');
    await shot(p, `2-anhaken-${breite}`);
    // zurück auf den Stand vor „Keine“ – und die einzelnen Haken lassen sich doch behalten
    await p.click('#bPickUndo'); assert.deepEqual(await weg(p), [6]); assert.match(await meldung(p), /wieder wie vorher/);
    await p.click('#bPickDoch'); assert.deepEqual(await weg(p), [1, 4, 5, 6, 7, 8, 9, 10, 11, 12]); assert.equal(await p.locator('#banner').isVisible(), false);
    // Auswahl-Leiste ebenso; ein Fehler bleibt daneben lesbar
    await p.locator('#list .row').nth(1).locator('.tinfo').click({ modifiers: ['Control'] }); assert.equal(await p.locator('#wahlLeiste').isVisible(), true); gleich(await oben(p), start, 'Auswahl-Leiste');
    await p.evaluate(() => { const b = document.getElementById('banner'); b.className = 'show err'; b.textContent = 'Testfehler'; }); const f = await p.locator('#banner').boundingBox(), l = await p.locator('#wahlLeiste').boundingBox(); assert.ok(l.y >= f.y + f.height - 1, 'Fehler und Auswahl-Leiste untereinander');
    await p.context().close();
  };

  /* ---------- 3 Enter behält das Getippte ---------- */
  const enter = async () => {
    const p = await neu(), d = p.locator('#fDesc'), taste = p.locator('#fDescTaste'), kachel = i => p.locator('#list .row').nth(i).locator('.tdesc').textContent();
    await p.waitForFunction(() => document.querySelector('#probeList option[value="P7"]'));
    await ui.foto(p, 10); await d.pressSequentially('EG Küche, Decke'); assert.equal(await d.inputValue(), 'EG Küche, Decke, verrußt', 'Vorschlag steht da'); assert.equal(await taste.textContent(), 'Tab übernimmt');
    await shot(p, '3-vorschlag');
    await p.keyboard.press('Enter'); assert.equal(await kachel(10), 'EG Küche, Decke'); assert.equal(await p.locator('#pvName').textContent(), 'IMG_0012.jpg'); assert.equal(await taste.textContent(), '');
    await d.pressSequentially('EG Küche, Decke, v'); await p.keyboard.press('Tab'); assert.equal(await taste.textContent(), ''); await p.keyboard.press('Enter'); assert.equal(await kachel(11), 'EG Küche, Decke, verrußt', 'Tab übernimmt');
    await ui.foto(p, 10); await d.fill(''); await d.pressSequentially('p7'); assert.equal(await taste.textContent(), 'Enter übernimmt'); await p.keyboard.press('Enter');
    await ui.foto(p, 10); assert.match(await d.inputValue(), /KG Heizraum/); assert.equal(await p.locator('#fProbe').inputValue(), 'P7', '„P7“ + Enter wie bisher');
    await p.context().close();
  };

  /* ---------- 4 Reihenfolge: Meldung und „Rückgängig“ ---------- */
  const reihenfolge = async () => {
    const hand = [3, 1, 2, 5, 4, 6, 7, 8, 9, 10, 11, 12], p = await neu({ hand }), sortiert = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]; assert.deepEqual(await reihe(p), hand);
    await ui.sortieren(p, 'name'); assert.deepEqual(await reihe(p), sortiert); assert.match(await meldung(p), /^Nach Dateiname sortiert, Bildnummern angepasst\. Vorher galt die Reihenfolge „von Hand“\./); await shot(p, '4-sortiert');
    await p.click('#bAbUndo'); assert.deepEqual(await reihe(p), hand); assert.equal(await p.locator('#sort').inputValue(), 'manual');
    await bis(async () => { const x = await datei(p); return x.benennung.sort === 'manual' && String(bildNr(x)) === String(hand); }, 'Reihenfolge von Hand wieder gespeichert');
    await ui.sortieren(p, 'name'); const ziehen = async (a, b) => { await p.locator('#list .row').nth(a).locator('.tinfo').dragTo(p.locator('#list .row').nth(b).locator('.tinfo'), { targetPosition: { x: 5, y: 10 } }); };
    await ziehen(3, 0); assert.deepEqual((await reihe(p)).slice(0, 4), [4, 1, 2, 3]); assert.match(await meldung(p), /^1 Foto verschoben, jetzt Bild 1\./);
    await p.click('#bAbUndo'); assert.deepEqual(await reihe(p), sortiert); assert.equal(await p.locator('#sort').inputValue(), 'name', 'auch die Sortierung ist wieder die von vorher');
    await ui.sortieren(p, 'name'); assert.equal(await p.locator('#banner').isVisible(), false, 'nichts geändert, keine Meldung');
    await p.context().close();
  };

  /* ---------- 5 Lange Beschreibungen ganz zu sehen ---------- */
  const lang = async () => {
    const p = await neu();
    for (const g of ['k', 'm', 'g']) { await p.click(`#kachelGroesse [data-kg="${g}"]`); assert.equal(await p.locator('#list .row .tdesc').evaluateAll(es => es.every(e => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1)), true, 'Kachel ' + g); }
    await p.click('#kachelGroesse [data-kg="m"]'); const d = p.locator('#fDesc'), knopf = async () => (await p.locator('#pvDiscard').boundingBox()).y;
    await ui.foto(p, 0); const kurz = await knopf(); await ui.foto(p, 4); assert.equal(await d.evaluate(e => e.scrollHeight <= e.clientHeight + 1), true, 'Feld zeigt den ganzen Text'); await shot(p, '5-lang');
    assert.equal(await knopf(), kurz, 'die Knöpfe bleiben beim Blättern stehen');
    // eine Zeile im Inhalt: Enter und Einfügen machen keinen Umbruch
    await ui.foto(p, 10); await d.evaluate(e => { e.focus(); document.execCommand('insertText', false, 'KG Flur,\nBoden'); }); assert.equal(await d.inputValue(), 'KG Flur, Boden'); await p.keyboard.press('Control+Enter'); assert.equal(await d.inputValue(), 'KG Flur, Boden');
    await d.fill('Sehr lange Beschreibung '.repeat(8)); assert.equal(await d.evaluate(e => e.scrollHeight <= e.clientHeight + 1), true, 'wächst bei noch längerem Text');
    await p.context().close();
  };

  await Promise.all([wegKnopf(), ruhigeKacheln(1366, 768), ruhigeKacheln(1100, 700)]); await Promise.all([enter(), reihenfolge(), lang()]);
  assert.deepEqual(errors, []);
  console.log('Feinschliff am PC: ok');
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server?.close(); });
