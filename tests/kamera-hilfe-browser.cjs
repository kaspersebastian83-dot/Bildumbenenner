// FotoKit Vor Ort 1.4.1 – „Die Kamera ging nicht auf“: node tests/kamera-hilfe-browser.cjs [chromium]
// Chrome für Android bricht ohne Kamera-Berechtigung still ab (input feuert nur „cancel“), eingebaute Browser anderer Apps melden gar nichts.
// Die Seite sagt dann, was zu tun ist – aber nicht, wenn die Kamera offen war und nur abgebrochen wurde, und nicht am iPhone. Nur erfundene Werte.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const playwright = require('playwright'), browserName = process.argv[2] || 'chromium', root = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS;
const UA = {
  chrome: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36',
  eingebaut: 'Mozilla/5.0 (Linux; Android 15; SM-S921B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
};
let browser, server;
(async () => {
  server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  browser = await playwright[browserName].launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
  const errors = [];
  const oeffne = async art => {
    const ctx = await browser.newContext({ userAgent: UA[art], viewport: { width: 360, height: 640 }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: browserName === 'chromium', hasTouch: true });
    const h = await ctx.newPage(); h.on('pageerror', e => errors.push(e.message)); h.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    h.on('filechooser', () => {});   // Dateiwahl abfangen: für die Seite „passiert nichts“
    await h.goto(`http://127.0.0.1:${server.address().port}/vorort.html`); await h.locator('#kameraKnopf').waitFor();
    return h;
  };
  const cancel = (h, id) => h.evaluate(id => document.getElementById(id).dispatchEvent(new Event('cancel', { bubbles: true })), id);
  const sicht = (h, zustand) => h.evaluate(z => { Object.defineProperty(document, 'visibilityState', { value: z, configurable: true }); Object.defineProperty(document, 'hidden', { value: z === 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, zustand);
  const hilfe = h => h.locator('#kamHilfe');

  // Berechtigung fehlt: „cancel“, ohne dass die Seite je verdeckt war → Hilfe mit dem Weg in die Einstellungen
  const h = await oeffne('chrome');
  await h.locator('#kameraKnopf').tap(); await cancel(h, 'kamera'); await hilfe(h).waitFor({ timeout: 1000 });
  assert.match(await hilfe(h).textContent(), /Einstellungen.*Apps.*Chrome.*Berechtigungen.*Kamera/s);
  assert.ok(await h.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (SHOTS) await h.waitForTimeout(600), await h.screenshot({ path: path.join(SHOTS, '1-kamera-gesperrt.png') });
  // Ersatzweg: Foto aus der Galerie, wie mit der Kamera aufgenommen
  const jpeg = Buffer.from(await h.evaluate(async () => { const c = document.createElement('canvas'); c.width = 40; c.height = 30; c.getContext('2d').fillRect(0, 0, 20, 20); return [...new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg'))).arrayBuffer())]; }));
  const datei = { name: 'image.jpg', mimeType: 'image/jpeg', buffer: jpeg };
  assert.equal(await h.locator('#kamErsatz').getAttribute('capture'), null);
  await h.setInputFiles('#kamErsatz', datei); await h.waitForFunction(() => V.fotos.length === 1 && !document.getElementById('blatt').hidden); assert.equal(await hilfe(h).isVisible(), false);
  // auch bei „Nächstes Foto“; liegt über dem Blatt, der Raum wird übernommen
  await h.evaluate(() => { V.fotos[0].raum = 'EG Küche'; });
  await h.locator('#naechstesKnopf').tap(); await cancel(h, 'naechstes'); await hilfe(h).waitFor();
  await h.setInputFiles('#kamErsatz', datei); await h.waitForFunction(() => V.fotos.length === 2 && document.getElementById('blattT').textContent === 'Foto 2');
  assert.equal(await h.evaluate(() => V.fotos[1].raum), 'EG Küche');
  // Kamera war offen (Seite verdeckt) und wurde abgebrochen → keine Hilfe
  await h.locator('#naechstesKnopf').tap(); await sicht(h, 'hidden'); await sicht(h, 'visible'); await cancel(h, 'naechstes');
  await h.waitForTimeout(3200); assert.equal(await hilfe(h).isVisible(), false, 'nur abgebrochen');
  // geht die Kamera doch noch auf, verschwindet die Hilfe
  await h.locator('#naechstesKnopf').tap(); await hilfe(h).waitFor({ timeout: 5000 }); await sicht(h, 'hidden'); assert.equal(await h.evaluate(() => document.getElementById('kamHilfe').hidden), true); await sicht(h, 'visible');
  // schließen und über die Anleitung wieder öffnen
  await h.locator('#naechstesKnopf').tap(); await cancel(h, 'naechstes'); await h.keyboard.press('Escape'); assert.equal(await hilfe(h).isVisible(), false); assert.equal(await h.locator('#blatt').isVisible(), true, 'Esc schließt nur die Hilfe');
  await h.locator('#fertig').tap(); await h.locator('#hilfeAuf').tap(); await h.locator('#kamHilfeAuf').tap(); await hilfe(h).waitFor(); await h.locator('#kamHilfeZu').tap(); assert.equal(await hilfe(h).isVisible(), false);

  const [s, w, i] = await Promise.all(['samsung', 'eingebaut', 'iphone'].map(oeffne));
  await Promise.all([
    (async () => { await s.locator('#kameraKnopf').tap(); await cancel(s, 'kamera'); await hilfe(s).waitFor(); assert.match(await hilfe(s).textContent(), /Samsung Internet/); })(),
    // eingebauter Browser: es kommt gar keine Meldung → nach kurzer Zeit „in Chrome öffnen“, auch für die Galerie
    (async () => { await w.locator('#galerieKnopf').tap(); await hilfe(w).waitFor({ timeout: 5000 }); assert.match(await hilfe(w).textContent(), /in Chrome öffnen/i); assert.equal(await w.locator('#kamErsatzKnopf').isVisible(), false);
      if (SHOTS) await w.screenshot({ path: path.join(SHOTS, '2-eingebauter-browser.png') }); })(),
    // iPhone: die Kamera verdeckt die Seite dort nicht → keine Vermutung
    (async () => { await i.locator('#kameraKnopf').tap(); await cancel(i, 'kamera'); await i.waitForTimeout(3200); assert.equal(await hilfe(i).isVisible(), false); })()
  ]);
  assert.deepEqual(errors, []);
  console.log(`OK Kamera-Hilfe (${browserName}): gesperrt, eingebauter Browser, abgebrochen, iPhone, Ersatz über die Galerie`);
  await browser.close(); server.close();
})().catch(async e => { console.error(e); if (browser) await browser.close(); if (server) server.close(); process.exit(1); });
