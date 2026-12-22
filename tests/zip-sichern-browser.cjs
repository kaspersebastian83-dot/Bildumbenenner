// FotoKit Vor Ort 1.5.3 – ZIP sichern: node tests/zip-sichern-browser.cjs [chromium]
// Chrome auf Android lehnt ZIP bei navigator.share ab, obwohl canShare() ja sagt → dort speichern und die Schritte für OneDrive zeigen.
// iPhone: „In OneDrive sichern“ gibt genau die ZIP-Datei weiter, keine Adresse und keinen Text. Nur erfundene Werte.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const playwright = require('playwright'), browserName = process.argv[2] || 'chromium', root = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS;
const UA = {
  android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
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
    const ctx = await browser.newContext({ userAgent: UA[art], viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: browserName === 'chromium', hasTouch: true, acceptDownloads: true });
    // wie im echten Browser: canShare() sagt überall ja; Chrome auf Android lehnt share() mit einer ZIP ab
    await ctx.addInitScript(android => {
      window.__geteilt = [];
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
      Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { window.__geteilt.push({ felder: Object.keys(d), dateien: (d.files || []).map(f => [f.name, f.type, f.size]) }); if (android) throw new DOMException('Permission denied', 'NotAllowedError'); } });
    }, art === 'android');
    const h = await ctx.newPage(); h.on('pageerror', e => errors.push(e.message)); h.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await h.goto(`http://127.0.0.1:${server.address().port}/vorort.html?nr=99.9001`); await h.locator('#kameraKnopf').waitFor();
    const jpeg = Buffer.from(await h.evaluate(async () => { const c = document.createElement('canvas'); c.width = 40; c.height = 30; c.getContext('2d').fillRect(0, 0, 20, 20); return [...new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg'))).arrayBuffer())]; }));
    await h.setInputFiles('#kamera', { name: 'image.jpg', mimeType: 'image/jpeg', buffer: jpeg }); await h.locator('#blatt').waitFor(); await h.locator('#fertig').click();
    await h.locator('#zipAuf').click(); await h.waitForFunction(() => !document.getElementById('laden').disabled);
    return h;
  };
  const [a, i] = await Promise.all(['android', 'iphone'].map(oeffne));

  // Android: kein Teilen-Knopf, der nie gehen kann; speichern und die Schritte für OneDrive
  assert.equal(await a.locator('#teilen').isVisible(), false); assert.equal(await a.locator('#teilenHin').isVisible(), false);
  assert.equal((await a.locator('#laden').textContent()).trim(), '⬇ ZIP auf dem Handy speichern');
  assert.match(await a.locator('#odWeg').innerText(), /OneDrive.*Projektordner.*Hochladen.*Downloads.*nur diese Seite/s);
  const [dl] = await Promise.all([a.waitForEvent('download'), a.locator('#laden').click()]);
  assert.match(dl.suggestedFilename(), /^99\.9001_FotoKit_Handy_.*\.zip$/); assert.equal(fs.readFileSync(await dl.path()).readUInt32LE(0), 0x04034b50);
  assert.match(await a.locator('#sichernMeldung').textContent(), /Gespeichert in „Downloads“: 99\.9001_FotoKit_Handy_.*\.zip\. Jetzt noch in OneDrive hochladen/);
  assert.deepEqual(await a.evaluate(() => window.__geteilt), []);
  assert.ok(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (SHOTS) await a.screenshot({ path: path.join(SHOTS, 'zip-android.png') });
  assert.match(await a.locator('#hilfeSichern').textContent(), /ZIP auf dem Handy speichern/);

  // iPhone: geteilt wird genau eine ZIP-Datei
  assert.equal(await i.locator('#odWeg').isVisible(), false); assert.match(await i.locator('#laden').textContent(), /Nur auf dem Handy/);
  await i.locator('#teilen').click(); await i.waitForFunction(() => /✓ Geteilt/.test(document.getElementById('sichernMeldung').textContent));
  const g = await i.evaluate(() => window.__geteilt); assert.equal(g.length, 1); assert.deepEqual(g[0].felder.sort(), ['files', 'title']);
  assert.equal(g[0].dateien.length, 1); assert.match(g[0].dateien[0][0], /^99\.9001_FotoKit_Handy_.*\.zip$/); assert.equal(g[0].dateien[0][1], 'application/zip'); assert.ok(g[0].dateien[0][2] > 300);
  if (SHOTS) await i.screenshot({ path: path.join(SHOTS, 'zip-iphone.png') });

  assert.deepEqual(errors, []);
  console.log(`OK ZIP sichern (${browserName}): Android speichert mit Schritten für OneDrive, iPhone teilt genau die ZIP`);
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { await browser?.close(); server?.close(); });
