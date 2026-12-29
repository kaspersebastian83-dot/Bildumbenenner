// FotoKit 2.24.0: drei kurze Bewegungen – gespeichert leuchtet auf, Verschobenes gleitet, Aussortiertes verschwindet zur Seite
// („ausblenden“ unten neben „2 weg“, anfangs aus). Nur Anzeige: der neue Stand gilt sofort. node tests/bewegung-browser.cjs [chromium|webkit]
// Ordner im Origin Private File System, showDirectoryPicker wird ersetzt. WebKit kann keine Ordner beschreiben – dort nur Laden.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const playwright = require('playwright');
const ui = require('./fk-ui.cjs');

const name = process.argv[2] || 'chromium';
const root = path.join(__dirname, '..');

(async () => {
  const server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await playwright[name].launch();
  const errors = [];

  /** Neues Fenster mit 10 Fotos; jede Bewegung wird mitgeschrieben (Art, Foto, Dauer) */
  async function fenster(opt = {}){
    const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, ...opt });
    await ctx.addInitScript(() => {
      try { localStorage.setItem('willkommen-gelesen', '1'); } catch (e) {}
      window.bewegt = [];
      const alt = Element.prototype.animate;
      Element.prototype.animate = function(k, o){
        const erst = k[0], art = 'backgroundColor' in erst ? 'leuchten' : 'opacity' in erst ? 'weg' : 'gleiten';
        window.bewegt.push({ art, foto: this.getAttribute('aria-label') || this.querySelector('.tsub')?.textContent || '', dauer: o.duration, easing: o.easing, von: erst.transform || '' });
        return alt.call(this, k, o);
      };
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('dialog', d => d.accept());
    await page.goto(base);
    await page.waitForSelector('#btnOpen2');
    const kann = await page.evaluate(async () => {
      if (!('showDirectoryPicker' in window) || !navigator.storage || !navigator.storage.getDirectory) return false;
      try{ const r = await navigator.storage.getDirectory(); const h = await r.getFileHandle('probe', { create: true }); if (!h.createWritable) return false; await r.removeEntry('probe'); return true; }catch(e){ return false; }
    });
    if (!kann) return null;
    await page.evaluate(async () => {
      const r = await navigator.storage.getDirectory();
      for await (const [n] of r.entries()) await r.removeEntry(n, { recursive: true });
      const fotos = await (await r.getDirectoryHandle('99.9002 Teststadt', { create: true })).getDirectoryHandle('Fotos', { create: true });
      const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
      for (let i = 1; i <= 10; i++){ const w = await (await fotos.getFileHandle(`IMG_${String(i).padStart(4, '0')}.png`, { create: true })).createWritable(); await w.write(png); await w.close(); }
      window.showDirectoryPicker = async () => (await (await navigator.storage.getDirectory()).getDirectoryHandle('99.9002 Teststadt'));
    });
    await ui.oeffnen(page);
    await page.waitForFunction(() => document.querySelectorAll('#list .row').length === 10, null, { timeout: 15000 });
    await page.waitForFunction(() => /bereit/.test(document.getElementById('recoveryStatus').textContent));
    return { ctx, page };
  }
  const f = await fenster();
  if (!f){ assert.deepEqual(errors, []); await browser.close(); server.close(); console.log(`OK (${name}, ohne Ordnerzugriff: nur Laden geprüft)`); return; }
  const { page } = f;
  const rows = page.locator('#list .row');
  const bewegt = art => page.evaluate(a => window.bewegt.filter(b => b.art === a), art);
  const leeren = () => page.evaluate(() => { window.bewegt.length = 0; });
  const reihe = () => page.$$eval('#list .row', es => es.map(e => e.getAttribute('aria-label').slice(4, 8)).join(' '));
  const zuSehen = () => page.$$eval('#list .row', es => es.filter(e => e.offsetParent).map(e => e.getAttribute('aria-label').slice(4, 8)).join(' '));
  const aktiv = () => page.locator('#list .row.active').getAttribute('aria-label');
  const nr = i => `IMG_${String(i).padStart(4, '0')}.png`;

  // Öffnen bewegt nichts
  assert.deepEqual(await page.evaluate(() => window.bewegt), [], 'beim Öffnen bewegt sich nichts');

  // 1) Gespeichert: Beim Tippen leuchtet nichts; nach Enter (nächstes Foto) einmal die Kachel des beschriebenen Fotos
  await ui.foto(page, 0);
  await page.locator('#fDesc').fill('Küche, Übersicht');
  await page.waitForFunction(() => /gespeichert ✓/.test(document.getElementById('recoveryStatus').textContent));
  assert.deepEqual(await bewegt('leuchten'), [], 'solange man im Foto schreibt, leuchtet nichts');
  await page.locator('#fDesc').press('Enter');
  assert.deepEqual((await bewegt('leuchten')).map(b => [b.foto, b.dauer]), [[nr(1), 900]], 'schon gespeichert: leuchtet beim Verlassen');
  // sofort weiter: leuchtet erst, wenn wirklich geschrieben ist
  await leeren();
  await page.locator('#fDesc').fill('Küche, Decke'); await page.locator('#fDesc').press('Enter');
  assert.deepEqual(await bewegt('leuchten'), [], 'noch nicht geschrieben: leuchtet noch nicht');
  await page.waitForFunction(() => window.bewegt.some(b => b.art === 'leuchten'));
  assert.deepEqual((await bewegt('leuchten')).map(b => b.foto), [nr(2)]);
  // nur durchgeblättert: nichts gespeichert, nichts leuchtet
  await leeren();
  await page.locator('#fDesc').press('Enter'); await page.locator('#fDesc').press('Enter');
  await page.waitForTimeout(1200);
  assert.deepEqual(await bewegt('leuchten'), [], 'nur geblättert: leuchtet nicht');
  // Speichern schlägt fehl: kein Aufleuchten; danach geht es wieder
  await page.evaluate(() => {
    window.altSchreiben = FileSystemFileHandle.prototype.createWritable;
    FileSystemFileHandle.prototype.createWritable = async function(...a){ if (/_Bildumbenenner/.test(this.name)) throw new DOMException('Netzlaufwerk weg', 'NotAllowedError'); return window.altSchreiben.apply(this, a); };
  });
  await ui.foto(page, 4); await page.locator('#fDesc').fill('Flur'); await page.locator('#fDesc').press('Enter');
  await page.waitForSelector('#banner.err, #banner .err, #banner[class*=err]', { timeout: 8000 });
  assert.deepEqual(await bewegt('leuchten'), [], 'nicht gespeichert: leuchtet nicht');
  await page.evaluate(() => { FileSystemFileHandle.prototype.createWritable = window.altSchreiben; });
  await ui.foto(page, 5); await page.locator('#fDesc').fill('Bad'); await page.locator('#fDesc').press('Enter');
  await page.waitForFunction(() => window.bewegt.filter(b => b.art === 'leuchten').length === 2);
  assert.deepEqual((await bewegt('leuchten')).map(b => b.foto).sort(), [nr(5), nr(6)], 'beim nächsten Speichern leuchten beide');

  // 2) Verschoben: Nachbarn tauschen, nur diese zwei gleiten; der neue Stand gilt sofort
  await leeren();
  await ui.foto(page, 0); await page.click('#pvLater');
  assert.match(await reihe(), /^0002 0001 0003/);
  const g = await bewegt('gleiten');
  assert.deepEqual(g.map(b => b.foto).sort(), [nr(1), nr(2)], 'nur die zwei getauschten');
  assert.ok(g.every(b => b.dauer === 260 && /^translate\(-?\d/.test(b.von)));
  await page.click('#pvEarlier');
  assert.match(await reihe(), /^0001 0002 0003/);
  // Wer sofort das nächste Foto greift, zieht über ein fertiges Raster und nicht über noch gleitende Kacheln
  assert.deepEqual(await page.evaluate(() => {
    const laufend = () => [...document.querySelectorAll('#list .row')].flatMap(r => r.getAnimations()).filter(a => a.effect.getKeyframes().some(k => 'transform' in k)).length;
    document.getElementById('pvLater').click(); const vorher = laufend(), r = document.querySelectorAll('#list .row')[2];
    r.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: new DataTransfer() })); const nachher = laufend();
    r.dispatchEvent(new DragEvent('dragend', { bubbles: true })); document.getElementById('pvEarlier').click();
    return [vorher, nachher];
  }), [2, 0]);
  assert.match(await reihe(), /^0001 0002 0003/);
  // Ziehen mit der Maus: Foto 1 hinter Foto 4
  await page.waitForTimeout(400); await leeren();
  await rows.nth(0).locator('.tinfo').dragTo(rows.nth(3).locator('.tinfo'), { targetPosition: { x: 150, y: 10 } });
  assert.match(await reihe(), /^0002 0003 0004 0001 0005/);
  assert.deepEqual((await bewegt('gleiten')).map(b => b.foto).sort(), [1, 2, 3, 4].map(nr));

  // 3) Aussortiert. Anfangs aus: Weg-Fotos bleiben an ihrem Platz, nichts bewegt sich
  await page.waitForTimeout(400); await leeren();
  assert.equal(await page.locator('#wegAus').count(), 0, 'ohne Weg-Foto nichts auszublenden');
  await ui.inDoku(page, 1, false);
  assert.deepEqual(await page.evaluate(() => window.bewegt.filter(b => b.art !== 'leuchten')), []);
  assert.equal(await zuSehen(), await reihe());
  // an: das Foto ist sofort weg, ein Abbild verschwindet zur Seite, die anderen rücken nach
  await page.click('#wegAus');
  assert.equal(await page.locator('#wegAus').textContent(), 'zeigen');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'wegAus', 'Tastatur bleibt auf dem Knopf');
  assert.equal(await zuSehen(), '0002 0004 0001 0005 0006 0007 0008 0009 0010');
  await leeren();
  await rows.nth(3).locator('.pick input').click();
  assert.equal(await zuSehen(), '0002 0004 0005 0006 0007 0008 0009 0010');
  assert.deepEqual((await bewegt('weg')).map(b => b.dauer), [180]);
  assert.deepEqual((await bewegt('gleiten')).map(b => b.foto).sort(), [5, 6, 7, 8, 9, 10].map(nr), 'die dahinter rücken nach');
  await page.waitForFunction(() => !document.querySelector('.fk-geist'));
  assert.match(await page.locator('#pickCount').textContent(), /In der Doku: 8 von 10/);
  // Tastatur: Leertaste nimmt weg und geht zum nächsten sichtbaren Foto; Pfeile, Pos1/Ende und Enter überspringen ausgeblendete
  await ui.foto(page, 0); await rows.nth(0).focus();
  await page.keyboard.press('ArrowRight'); assert.equal(await aktiv(), nr(4), '0003 übersprungen');
  await page.keyboard.press('Space');
  assert.equal(await zuSehen(), '0002 0005 0006 0007 0008 0009 0010');
  assert.equal(await aktiv(), nr(5)); assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), nr(5), 'Tastatur bleibt auf einer Kachel');
  await page.keyboard.press('ArrowLeft'); assert.equal(await aktiv(), nr(2));
  await page.keyboard.press('ArrowLeft'); assert.equal(await aktiv(), nr(2), 'am Rand bleibt es beim Foto');
  await page.keyboard.press('End'); assert.equal(await aktiv(), nr(10));
  await page.keyboard.press('Home'); assert.equal(await aktiv(), nr(2));
  await page.locator('#fDesc').press('Enter'); assert.equal(await aktiv(), nr(5));
  await page.click('#pvDiscard'); assert.equal(await aktiv(), nr(6), '„Weg“ in der Fotokarte: weiter mit dem nächsten');
  // Auswahl von … bis nimmt ausgeblendete Fotos nicht mit
  await rows.nth(0).locator('.tinfo').click(); await rows.nth(5).locator('.tinfo').click({ modifiers: ['Shift'] });
  assert.equal(await page.locator('#wahlZahl').textContent(), '2 Fotos ausgewählt');
  await page.keyboard.press('Escape');
  // Vollbild zeigt weiter alle Fotos; nach dem Schließen ist ein sichtbares gewählt
  await rows.nth(5).focus(); await page.keyboard.press('v'); await page.waitForSelector('#lightbox.show');
  await page.keyboard.press('Space'); assert.match(await page.locator('#lbNr').textContent(), /^Weg/);
  await page.keyboard.press('Escape'); assert.equal(await aktiv(), nr(7));
  // alle weg: Hinweis statt leerer Fläche, „Wieder zeigen“
  await page.click('#pickNone');
  assert.equal(await zuSehen(), ''); assert.equal(await page.locator('#wegLeer').isVisible(), true);
  await page.click('#bPickUndo'); assert.equal(await page.locator('#wegLeer').isVisible(), false);
  assert.equal(await zuSehen(), '0002 0007 0008 0009 0010');
  await page.click('#pickNone'); await page.click('#wegZeigen');
  assert.equal(await zuSehen(), await reihe()); assert.equal(await page.locator('#wegAus').textContent(), 'ausblenden');
  await f.ctx.close();

  // Animationen in Windows abgeschaltet: nichts gleitet, nichts verschwindet zur Seite; das Aufleuchten ohne Verlauf
  const r = await fenster({ reducedMotion: 'reduce' });
  await ui.foto(r.page, 0); await r.page.locator('#fDesc').fill('Küche'); await r.page.locator('#fDesc').press('Enter');
  await r.page.waitForFunction(() => window.bewegt.length === 1);
  await ui.foto(r.page, 0); await r.page.click('#pvLater');
  await ui.inDoku(r.page, 0, false); await r.page.click('#wegAus'); await ui.inDoku(r.page, 1, false);
  assert.deepEqual(await r.page.evaluate(() => window.bewegt.map(b => [b.art, b.easing])), [['leuchten', 'steps(1, end)']]);
  assert.equal(await r.page.$$eval('#list .row', es => es.filter(e => e.offsetParent).length), 8);

  assert.deepEqual(errors, []);
  await browser.close(); server.close();
  console.log(`OK (${name})`);
})().catch(e => { console.error(e); process.exit(1); });
