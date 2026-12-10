// FotoKit 2.8.0 – Fotos groß ansehen: Knopf ⛶ auf der Kachel öffnet das Vollbild (blättern, zoomen, verschieben, drehen,
// „in der Doku“), Taste V, Esc; Kachelgröße Klein · Mittel · Groß. node tests/vollbild-browser.cjs [chromium|webkit]
// Ordner im Origin Private File System, showDirectoryPicker wird ersetzt (wie auswahl-browser.cjs).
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

  // 4 Fotos 2400 × 1600 (größer als die Bühne → eingepasst unter 100 %) und eins 200 × 150 (kleiner → eingepasst = 100 %)
  await page.evaluate(async () => {
    const r = await navigator.storage.getDirectory();
    for await (const [n] of r.entries()) await r.removeEntry(n, { recursive: true });
    const fotos = await (await r.getDirectoryHandle('26.0998 Vollbildstadt', { create: true })).getDirectoryHandle('Fotos', { create: true });
    const bild = async (w, h, farbe) => { const c = new OffscreenCanvas(w, h), g = c.getContext('2d'); g.fillStyle = farbe; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w / 4, h / 4, w / 2, h / 2); return c.convertToBlob({ type: 'image/png' }); };
    const liste = [[2400, 1600, '#a33'], [2400, 1600, '#3a3'], [2400, 1600, '#33a'], [200, 150, '#aa3'], [2400, 1600, '#3aa']];
    for (let i = 0; i < liste.length; i++){ const w = await (await fotos.getFileHandle(`IMG_${String(i + 1).padStart(4, '0')}.png`, { create: true })).createWritable(); await w.write(await bild(...liste[i])); await w.close(); }
    window.showDirectoryPicker = async () => (await (await navigator.storage.getDirectory()).getDirectoryHandle('26.0998 Vollbildstadt'));
  });
  await ui.oeffnen(page);
  await page.waitForFunction(() => document.querySelectorAll('#list .row').length === 5, null, { timeout: 15000 });
  const rows = page.locator('#list .row');
  const offen = () => page.locator('#lightbox').evaluate(e => e.classList.contains('show'));
  const prozent = async () => parseInt(await page.locator('#lbProzent').textContent(), 10);
  const geladen = () => page.waitForFunction(() => /%/.test(document.getElementById('lbProzent').textContent) && document.getElementById('lbLeer').hidden);
  const lage = () => page.locator('#lbRahmen').evaluate(e => e.style.transform);

  // Knopf ⛶ auf jeder Kachel; Klick auf den von Foto 2 wählt es und öffnet das Vollbild
  assert.equal(await page.locator('#list .row .vb-knopf').count(), 5, 'Knopf auf jeder Kachel');
  await rows.nth(1).hover();
  await rows.nth(1).locator('.vb-knopf').click();
  assert.equal(await offen(), true, 'Vollbild offen');
  await geladen();
  assert.equal(await rows.nth(1).evaluate(e => e.classList.contains('active')), true, 'Foto 2 ist gewählt');
  assert.match(await page.locator('#lbNr').textContent(), /^Bild 2 \(Foto 2 von 5\)/);
  assert.match(await page.locator('#lbText').textContent(), /Beschreibung fehlt · IMG_0002\.png/);
  assert.equal(await page.locator('#lbImg').evaluate(e => e.naturalWidth), 2400, 'volle Auflösung, nicht das Vorschaubild der Kachel');
  const fit = await prozent();
  assert.ok(fit > 10 && fit < 100, 'großes Foto eingepasst: ' + fit + ' %');
  assert.equal(await page.locator('#lbFit').isDisabled(), true);
  assert.equal(await page.locator('#lbMinus').isDisabled(), true);
  assert.equal(await page.locator('#lbVor').isDisabled(), false);

  // Blättern mit Knopf und Pfeiltasten – die Fotokarte zieht mit
  await page.click('#lbNach'); await geladen();
  assert.equal(await page.locator('#pvName').textContent(), 'IMG_0003.png');
  assert.match(await page.locator('#lbNr').textContent(), /^Bild 3/);
  await page.keyboard.press('ArrowRight'); await geladen();
  assert.equal(await page.locator('#pvName').textContent(), 'IMG_0004.png');
  assert.equal(await prozent(), 100, 'kleines Foto wird nicht über 100 % aufgeblasen');
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await geladen();
  assert.equal(await page.locator('#pvName').textContent(), 'IMG_0002.png');

  // Zoomen: 100 %, +, Mausrad, Ziehen verschiebt, Einpassen
  await page.click('#lb100'); assert.equal(await prozent(), 100);
  await page.keyboard.press('+'); assert.equal(await prozent(), 125);
  await page.keyboard.press('-'); assert.equal(await prozent(), 100);
  const vorher = await lage();
  const b = await page.locator('#lbBuehne').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 120, b.y + b.height / 2 + 60, { steps: 5 }); await page.mouse.up();
  assert.notEqual(await lage(), vorher, 'Ziehen verschiebt den Ausschnitt');
  assert.equal(await offen(), true, 'Ziehen schließt nicht');
  assert.equal(await prozent(), 100, 'Ziehen zoomt nicht');
  await page.keyboard.press('0'); assert.equal(await prozent(), fit, 'Taste 0 passt ein');
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.wheel(0, -300);
  assert.ok(await prozent() > fit, 'Mausrad zoomt hinein');
  await page.click('#lbFit'); assert.equal(await prozent(), fit);
  // Klick ins Foto: hinein (mindestens 100 %), noch ein Klick: zurück aufs ganze Foto
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  assert.equal(await prozent(), 100); assert.equal(await offen(), true);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  assert.equal(await prozent(), fit);

  // „in der Doku“ und Drehen wirken wie in der Fotokarte; Kopfzeile zieht mit
  await page.locator('#lbDoku').uncheck();
  assert.equal(await rows.nth(1).evaluate(e => e.classList.contains('discarded')), true, 'Foto 2 ist Weg');
  assert.match(await page.locator('#lbNr').textContent(), /^Weg/);
  assert.equal(await page.locator('#pvName').textContent(), 'IMG_0002.png', 'bleibt beim Foto (springt nicht weiter)');
  await page.locator('#lbDoku').check();
  assert.equal(await rows.nth(1).evaluate(e => e.classList.contains('discarded')), false);
  await page.click('#lbDreh');
  assert.equal(await rows.nth(1).evaluate(e => e.classList.contains('rotated')), true, 'gedreht wie mit „Drehen“');
  assert.equal(await page.locator('#lbImg').evaluate(e => e.style.transform), 'rotate(90deg)');
  await page.keyboard.press('r'); await page.keyboard.press('r'); await page.keyboard.press('r');
  assert.equal(await rows.nth(1).evaluate(e => e.classList.contains('rotated')), false, 'viermal gedreht = wie vorher');

  // Tastatur im Vollbild: Enter und Alt+X ändern nichts im Hintergrund, Tab bleibt im Vollbild
  await page.locator('#lightbox').focus();
  await page.keyboard.press('Enter'); await page.keyboard.press('Alt+x');
  assert.equal(await page.locator('#list .row.discarded').count(), 0);
  assert.equal(await offen(), true);
  for (let i = 0; i < 14; i++) await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => !!document.activeElement.closest('#lightbox')), true, 'Tab bleibt im Vollbild');

  // Esc schließt, die Kachel des Fotos hat den Fokus; Taste V öffnet wieder
  await page.keyboard.press('Escape');
  assert.equal(await offen(), false);
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'IMG_0002.png');
  await page.keyboard.press('v'); assert.equal(await offen(), true, 'Taste V öffnet');
  await geladen();
  // Klick neben das eingepasste Foto schließt
  const r = await page.locator('#lbRahmen').boundingBox();
  await page.mouse.click(b.x + 8, r.y + r.height / 2);
  assert.equal(await offen(), false, 'Klick neben das Foto schließt');
  // Doppelklick auf eine Kachel und Klick auf das Foto der Fotokarte öffnen weiter
  await rows.nth(2).locator('.tinfo').dblclick(); assert.equal(await offen(), true);
  await page.keyboard.press('Escape');
  await page.locator('#pvImgWrap').click(); assert.equal(await offen(), true);
  await page.keyboard.press('Escape');

  // Kachelgröße: Mittel wie bisher, Groß etwa doppelt so breit, Klein schmaler; gemerkt im Browser
  const breite = () => rows.nth(0).evaluate(e => e.getBoundingClientRect().width);
  assert.equal(await page.locator('#kachelGroesse [data-kg="m"]').getAttribute('aria-pressed'), 'true');
  const mittel = await breite();
  await page.click('#kachelGroesse [data-kg="g"]');
  const gross = await breite();
  assert.ok(gross >= 300 && gross > mittel * 1.5, `Groß ${gross} px gegen Mittel ${mittel} px`);
  await page.click('#kachelGroesse [data-kg="k"]');
  assert.ok(await breite() < mittel, 'Klein ist schmaler');
  await page.click('#kachelGroesse [data-kg="g"]');
  assert.equal(await page.evaluate(() => localStorage.getItem('fk-kachelgroesse')), '"g"');
  await page.reload();
  await page.waitForSelector('#btnOpen2');
  assert.equal(await page.locator('#list').evaluate(e => e.classList.contains('kachel-g')), true, 'nach dem Neuladen wieder Groß');
  await page.evaluate(() => { window.showDirectoryPicker = async () => (await (await navigator.storage.getDirectory()).getDirectoryHandle('26.0998 Vollbildstadt')); });
  await ui.oeffnen(page);
  await page.waitForFunction(() => document.querySelectorAll('#list .row').length === 5, null, { timeout: 15000 });
  // Vorschaubilder der Kacheln schärfer gerechnet (640 px breit statt 320)
  await page.waitForFunction(() => { const i = document.querySelector('#list .row .thumb img'); return i && i.complete && i.naturalWidth > 0; });
  assert.equal(await page.locator('#list .row .thumb img').first().evaluate(e => e.naturalWidth), 640);

  assert.deepEqual(errors, []);
  await browser.close(); server.close();
  console.log(`OK (${name})`);
})().catch(e => { console.error(e); process.exit(1); });
