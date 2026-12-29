// FotoKit 2.23.0 – Bilddokumentation kürzen (Wunsch Dr. S 29.12.2026): node tests/wesentlich-browser.cjs [chromium]
// A: unten steht neben „n in der Doku“, wie viele Bildseiten das werden; die Kopfzeile je Ordner nennt, wie viele seiner Fotos in der Doku sind.
// B: „Nur das Wesentliche“ lässt Übersichtsfotos, Fotos mit Probe und Fotos mit Markierung in der Doku, alles andere wird „Weg“ –
//    Asbest-Fotos bleiben, wie sie sind; kennt FotoKit bei keinem Foto einen Grund, ändert der Knopf nichts. Rückgängig wie bei Alle/Keine.
// D: Im Vollbild schaltet die Leertaste „in der Doku“ / Weg (wie auf der Kachel); auf einem Knopf mit Tastaturfokus drückt sie weiter den Knopf.
// Ordner im Origin Private File System, showDirectoryPicker wird ersetzt. Nur erfundene Werte.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const playwright = require('playwright');
const ui = require('./fk-ui.cjs');

const name = process.argv[2] || 'chromium';
const root = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS;

(async () => {
  const server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await playwright[name].launch();
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('willkommen-gelesen', '1'); } catch (e) {} });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(base);
  await page.waitForSelector('#btnOpen2');
  const kann = await page.evaluate(async () => {
    if (!('showDirectoryPicker' in window) || !navigator.storage || !navigator.storage.getDirectory) return false;
    try{ const r = await navigator.storage.getDirectory(); const h = await r.getFileHandle('probe', { create: true }); if (!h.createWritable) return false; await r.removeEntry('probe'); return true; }catch(e){ return false; }
  });
  if (!kann){ assert.deepEqual(errors, []); await browser.close(); server.close(); console.log(`OK (${name}, ohne Ordnerzugriff: nur Laden geprüft)`); return; }

  // Projekt 1: 2 Fotos, nichts beschrieben. Projekt 2: 8 Fotos direkt in „Fotos“, 2 im Unterordner „Bilder Kollege“; Foto 6 trägt eine
  // Markierung, wie sie mit der ZIP vom Handy kommt (FotoKit Vor Ort).
  await page.evaluate(async () => {
    const r = await navigator.storage.getDirectory();
    for await (const [n] of r.entries()) await r.removeEntry(n, { recursive: true });
    const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
    const schreibe = async (dir, n, inhalt) => { const w = await (await dir.getFileHandle(n, { create: true })).createWritable(); await w.write(inhalt); await w.close(); };
    const leer = await (await r.getDirectoryHandle('99.9001 Leerdorf', { create: true })).getDirectoryHandle('Fotos', { create: true });
    for (let i = 1; i <= 2; i++) await schreibe(leer, `IMG_000${i}.png`, png);
    const proj = await r.getDirectoryHandle('99.9002 Musterstadt', { create: true }), fotos = await proj.getDirectoryHandle('Fotos', { create: true });
    const unter = await fotos.getDirectoryHandle('Bilder Kollege', { create: true });
    for (let i = 1; i <= 10; i++) await schreibe(i > 8 ? unter : fotos, `IMG_${String(i).padStart(4, '0')}.png`, png);
    await schreibe(await (await proj.getDirectoryHandle('_Spektron', { create: true })).getDirectoryHandle('FotoKit', { create: true }), '_Bildumbenenner.json', JSON.stringify({ app: 'Bildumbenenner', format: 1, version: '2.22.0',
      projekt: { proj: '99.9002' }, bilder: { 'IMG_0006.png': { markierung: { formen: [{ art: 'oval', x: .5, y: .5, rx: .1, ry: .1 }], stand: '2026-12-01T10:00:00.000Z' } } } }));
    window.testProjekt = '99.9001 Leerdorf';
    window.showDirectoryPicker = async () => (await (await navigator.storage.getDirectory()).getDirectoryHandle(window.testProjekt));
  });
  const banner = () => page.locator('#banner').textContent();
  const muster = () => page.$$eval('#list .row', es => es.map(e => e.classList.contains('discarded') ? '-' : '+').join(''));

  // ---------- B: ohne Beschreibung, Probe oder Markierung schlägt der Knopf nichts vor ----------
  await ui.oeffnen(page);
  await page.waitForFunction(() => document.querySelectorAll('#list .row').length === 2, null, { timeout: 15000 });
  assert.equal(await page.locator('#pickKern').textContent(), 'Nur das Wesentliche');
  await page.click('#pickKern');
  assert.equal(await muster(), '++', 'nichts geändert');
  assert.match(await banner(), /Nur das Wesentliche: .*erkennt .*kein Foto/);
  assert.equal(await page.locator('#bPickUndo').count(), 0, 'nichts rückgängig zu machen');

  await page.evaluate(() => { window.testProjekt = '99.9002 Musterstadt'; });
  await ui.oeffnen(page);
  await page.waitForFunction(() => document.querySelectorAll('#list .row').length === 10, null, { timeout: 15000 });

  const rows = page.locator('#list .row');
  const namen = await page.$$eval('#list .row', es => es.map(e => e.getAttribute('aria-label')));
  assert.deepEqual(namen.map(n => n.replace(/^.*IMG_0*/, '').replace('.png', '')), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], 'Reihenfolge: erst „Fotos“, dann der Unterordner');
  const count = () => page.locator('#pickCount').textContent();
  const stats = () => page.locator('#stats').textContent();
  const ordner = () => page.$$eval('#list .fk-ordner', es => es.map(e => e.querySelector('.o-name').textContent + ' ' + e.querySelector('.o-zahl').textContent));
  const shot = async n => { if (SHOTS){ fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
  const gespeichertWeg = n => page.evaluate(async n => {
    for (let i = 0; i < 40; i++){
      const such = async d => { for await (const [nm, h] of d.entries()){ if (h.kind === 'file' && nm === '_Bildumbenenner.json') return h; if (h.kind === 'directory'){ const x = await such(h); if (x) return x; } } return null; };
      try{ const f = await such(await navigator.storage.getDirectory());
        if (f){ const t = await (await f.getFile()).text(); const k = (t.match(/"aussortiert":\s*true/g) || []).length; if (k === n) return k; } }catch(e){}
      await new Promise(r => setTimeout(r, 100));
    }
    return -1;
  }, n);

  // Der neue Knopf kostet keine Zeile: bei 1440 px stehen Zahl, Knöpfe und „Kacheln“ weiter in einer Reihe (der Satz „Haken = …“ steht
  // nur noch im geschützten Modus dort – er sagt dasselbe wie der Haken „in der Doku“ auf jeder Kachel)
  await page.setViewportSize({ width: 1440, height: 900 });
  const oben = sel => page.locator(sel).evaluate(e => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2));
  assert.ok(Math.abs(await oben('#kachelGroesse') - await oben('#pickKern')) < 6, '„Kacheln“ in derselben Reihe wie die Knöpfe');
  assert.equal(await page.locator('#pickBar .hint').isVisible(), false);
  await page.setViewportSize({ width: 1300, height: 900 });

  // ---------- A: Bildseiten unten neben der Hauptaktion, Zahl je Ordner ----------
  assert.match(await stats(), /10 in der Doku auf 5 Bildseiten/);
  assert.deepEqual(await ordner(), ['direkt in „Fotos“ · 8 Fotos', 'Bilder Kollege · 2 Fotos'], 'alle in der Doku: Kopfzeile wie bisher');
  // Die Fußzeile springt nicht, wenn nur der Speicherstand wechselt (kurzer ↔ langer Text) – mit dem längeren Text „auf … Bildseiten“
  // brach sie sonst je nach Speicherstand in eine zweite Zeile um, und ein Klick auf „Mehr …“ traf den Knopf nicht mehr.
  // Jede Fensterbreite, weil die Schrift auf jedem Rechner anders läuft (Segoe UI, DejaVu Sans …).
  const springt = [];
  for (let w = 900; w <= 1500; w += 20){
    await page.setViewportSize({ width: w, height: 900 });
    if (await page.evaluate(() => {
      const s = document.getElementById('recoveryStatus'), alt = s.textContent, hoch = () => document.getElementById('foot').getBoundingClientRect().height;
      s.textContent = 'Projekt gespeichert'; const kurz = hoch();
      s.textContent = 'Eingaben gesichert – Speichern ins Projekt läuft noch …'; const lang = hoch();
      s.textContent = alt; return kurz !== lang;
    })) springt.push(w);
  }
  assert.deepEqual(springt, [], 'Fußzeile gleich hoch, egal was der Speicherstand meldet');
  await page.setViewportSize({ width: 1300, height: 900 });
  await ui.inDoku(page, 3, false);
  assert.match(await stats(), /9 in der Doku auf 5 Bildseiten · 1 weg/, '9 Bilder brauchen noch 5 Seiten');
  await ui.inDoku(page, 9, false);
  assert.match(await stats(), /8 in der Doku auf 4 Bildseiten · 2 weg/);
  assert.deepEqual(await ordner(), ['direkt in „Fotos“ · 8 Fotos · 7 in der Doku', 'Bilder Kollege · 2 Fotos · 1 in der Doku']);
  await ui.inDoku(page, 3, true); await ui.inDoku(page, 9, true);
  await page.click('#pickNone');
  assert.match(await stats(), /0 in der Doku · 10 weg/, 'ohne Bilder keine Seitenzahl');
  await page.click('#bPickUndo');
  assert.match(await stats(), /10 in der Doku auf 5 Bildseiten/);

  // ---------- B: der Vorschlag ----------
  // Beschreibungen, eine Probe, die Markierung von Foto 6, zwei Asbest-Fotos – eines davon schon Weg
  const texte = ['EG Küche, Übersicht', 'EG Küche, Decke', 'EG Küche, Wand', '', 'EG Flur, Gesamtansicht', 'EG Flur, Riss', 'Fensterkitt', 'Bodenbelag', '', 'OG Bad, Boden'];
  for (let i = 0; i < texte.length; i++) if (texte[i]){ const f = ui.feld(page, 'desc', i); await f.fill(texte[i]); await f.press('Tab'); }
  { const f = ui.feld(page, 'probe', 1); await f.fill('P1'); await f.press('Tab'); }
  for (const i of [6, 7]){ await ui.foto(page, i); await page.locator('#fAsbest').check(); }
  await ui.inDoku(page, 7, false);
  await ui.inDoku(page, 0, false);   // ein Übersichtsfoto, das gerade Weg ist: der Vorschlag holt es zurück
  assert.equal(await muster(), '-++++++-++');
  await shot('1-vorher');

  await page.click('#pickKern');
  assert.equal(await muster(), '++--+++---', 'Übersicht, Probe, Markierung bleiben; Asbest-Fotos (7, 8) wie vorher; der Rest ist Weg');
  assert.match(await count(), /In der Doku: 5 von 10/);
  const b = await banner();
  assert.match(b, /Nur das Wesentliche: In der Doku jetzt 5 von 10 Fotos\./);
  assert.match(b, /2 Übersichtsfotos, 1 Foto mit Probe und 1 markiertes Foto/);
  assert.match(b, /2 der abgewählten Fotos haben noch keine Beschreibung/);
  assert.match(b, /Asbest-Fotos bleiben, wie sie sind/);
  assert.match(b, /Nichts wird gelöscht/);
  assert.match(await stats(), /5 in der Doku auf 3 Bildseiten · 5 weg/);
  assert.deepEqual(await ordner(), ['direkt in „Fotos“ · 8 Fotos · 5 in der Doku', 'Bilder Kollege · 2 Fotos · 0 in der Doku']);
  assert.equal(await gespeichertWeg(5), 5, 'gespeichert wie jedes „Weg“');
  await shot('2-nur-das-wesentliche');

  // Rückgängig stellt den Stand vor dem Klick wieder her; ein zweiter Klick auf denselben Stand ändert nichts mehr
  await page.click('#bPickUndo');
  assert.equal(await muster(), '-++++++-++');
  await page.click('#pickKern');
  assert.equal(await muster(), '++--+++---');
  await page.click('#pickKern');
  assert.equal(await muster(), '++--+++---');
  assert.match(await banner(), /Nur das Wesentliche: .*schon/);
  assert.equal(await page.locator('#bPickUndo').count(), 0);

  // Nur Asbest-Fotos gezeigt: dort gibt es nichts vorzuschlagen
  await page.click('#artWahl [data-art="asbest"]');
  await page.waitForFunction(() => document.querySelectorAll('#list .row').length === 2);
  assert.equal(await page.locator('#pickKern').isDisabled(), true);
  await page.click('#artWahl [data-art="alle"]');
  await page.waitForFunction(() => document.querySelectorAll('#list .row').length === 10);
  assert.equal(await page.locator('#pickKern').isDisabled(), false);

  // ---------- D: Leertaste im Vollbild ----------
  const lbNr = () => page.locator('#lbNr').textContent();
  const istWeg = i => rows.nth(i).evaluate(e => e.classList.contains('discarded'));
  await rows.nth(2).hover();
  await rows.nth(2).locator('.vb-knopf').click();
  await page.waitForFunction(() => document.getElementById('lightbox').classList.contains('show'));
  assert.match(await page.locator('#lightbox .lb-hinweis').textContent(), /Leertaste: in der Doku \/ Weg/);
  assert.match(await lbNr(), /^Weg \(Foto 3 von 10\)/);
  assert.equal(await page.locator('#lbMarkL').isVisible(), false, 'Foto ohne Markierung: kein Haken „Markierung“ im Vollbild');
  await page.keyboard.press('Space');
  assert.equal(await istWeg(2), false, 'Leertaste holt Foto 3 in die Doku');
  assert.equal(await page.locator('#lbDoku').isChecked(), true);
  assert.match(await lbNr(), /^Bild 3 \(Foto 3 von 10\)/, 'bleibt beim Foto');
  await page.keyboard.press('Space');
  assert.equal(await istWeg(2), true, 'noch einmal: wieder Weg');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Space');
  assert.match(await lbNr(), /\(Foto 4 von 10\)/);
  assert.equal(await istWeg(3), false, 'Pfeil, Leertaste: Foto 4 in der Doku');
  await shot('3-vollbild-leertaste');
  // mit der Maus geblättert: die Leertaste gilt weiter dem Foto, nicht dem eben geklickten Knopf
  await page.click('#lbNach');
  assert.match(await lbNr(), /\(Foto 5 von 10\)/);
  await page.keyboard.press('Space');
  assert.match(await lbNr(), /^Weg \(Foto 5 von 10\)/, 'Foto 5 ist Weg, nicht weitergeblättert');
  await page.keyboard.press('Space');
  assert.equal(await istWeg(4), false);
  // mit der Tastatur auf einem Knopf: die Leertaste drückt den Knopf (wie überall)
  await page.locator('#lbNach').focus(); await page.keyboard.press('Space');
  assert.match(await lbNr(), /^Weg \(Foto 6 von 10\)|^Bild \d+ \(Foto 6 von 10\)/, 'weitergeblättert');
  assert.equal(await istWeg(4), false, 'Foto 5 unverändert');
  assert.equal(await istWeg(5), false, 'Foto 6 unverändert');
  assert.equal(await page.locator('#lbMarkL').isVisible(), true, 'Foto 6 hat eine Markierung');
  await page.keyboard.press('Escape');
  assert.equal(await muster(), '++-++++---');

  // ---------- 2.23.1: Weg-Fotos behalten den geerbten Abschnitt; „Nach Abschnitt“ erbt nicht über die Ordnergrenze ----------
  const kopf = () => page.$$eval('#list > *', es => es.filter(e => e.classList.contains('fk-abschnitt')).map(e => e.innerText.replace(/\s+/g, ' ').trim()));
  const sec = async i => { await ui.foto(page, i); return page.locator('#fSec').inputValue(); };
  await page.click('#pickAll');
  for (const [i, t] of [[0, 'Küche'], [4, 'Bad']]){ const f = ui.feld(page, 'sec', i); await f.fill(t); await f.press('Tab'); }
  const abschnitte = await kopf(), reihe = await page.$$eval('#list .row', es => es.map(e => e.getAttribute('aria-label')));
  await ui.inDoku(page, 7, false); await ui.inDoku(page, 9, false);
  assert.match(await stats(), /8 in der Doku auf 5 Bildseiten/, '7 Fotos mit Abschnitt auf 4 Seiten, das eine ohne Abschnitt (Unterordner) auf eigener Seite');
  await ui.inDoku(page, 7, true); await ui.inDoku(page, 9, true);
  assert.equal(abschnitte.length, 3, abschnitte.join(' | '));   // Küche, Bad, im Unterordner „ohne Abschnitt“
  await page.click('#pickNone');
  await ui.inDoku(page, 1, true); await ui.inDoku(page, 5, true);
  assert.deepEqual((await kopf()).map(t => t.split(' ')[0]), ['Küche', 'Bad'], 'Foto 2 und 6 stehen weiter in ihrem Abschnitt');
  await page.click('#pickAll');
  assert.deepEqual(await kopf(), abschnitte, 'alle wieder an: Abschnitte wie zuvor');
  assert.deepEqual(await page.$$eval('#list .row', es => es.map(e => e.getAttribute('aria-label'))), reihe, 'Reihenfolge wie zuvor');
  await page.click('#pickNone'); await page.click('#bPickUndo');
  assert.deepEqual(await kopf(), abschnitte, 'Rückgängig: Abschnitte wie zuvor');
  await ui.sortieren(page, 'section');
  await page.waitForFunction(() => /Nach Abschnitt sortiert/.test(document.getElementById('banner').textContent));
  assert.match(await banner(), /: 2 Abschnitte/, '„ohne Abschnitt“ zählt nicht');
  assert.equal(await sec(8), '', 'Foto im Unterordner bleibt ohne Abschnitt');
  { const f = ui.feld(page, 'sec', 9); await f.fill('Flur'); await f.press('Tab'); }
  await page.click('#bUndoSec');
  assert.equal(await sec(9), 'Flur', 'danach Eingetragenes übersteht „Rückgängig“');

  assert.deepEqual(errors, []);
  await browser.close(); server.close();
  console.log(`OK (${name})`);
})().catch(e => { console.error(e); process.exit(1); });
