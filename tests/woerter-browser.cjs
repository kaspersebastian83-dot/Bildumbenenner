// FotoKit Vor Ort: eigene Wörter bei „Was ist zu sehen?“ – selbst anlegen, benutzen, ordnen, weitergeben (Wunsch Dr. S 22.12.2026)
// node tests/woerter-browser.cjs [chromium|firefox|webkit]   SHOTS=<Ordner> legt Bilder ab.   (nur erfundene Werte – das Repo ist öffentlich)
const assert = require('node:assert/strict');
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const playwright = require('playwright');
const name = process.argv[2] || 'chromium', HIER = path.join(__dirname, '..');
const TYP = { html: 'text/html; charset=utf-8', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png' };
const server = http.createServer((q, r) => { const p = path.join(HIER, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(HIER) || !fs.existsSync(p) || fs.statSync(p).isDirectory()){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYP[p.split('.').pop()] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
(async () => {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const browser = await playwright[name].launch(), errors = [], U = `http://127.0.0.1:${server.address().port}/vorort.html`;
  const neu = async () => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: name !== 'firefox', deviceScaleFactor: process.env.SHOTS ? 2 : 1, serviceWorkers: 'block' }), h = await c.newPage(); h.on('pageerror', e => errors.push(e.message));
    await h.addInitScript(() => { window.__geteilt = []; Object.defineProperty(navigator, 'share', { configurable: true, value: d => { window.__geteilt.push(d.text); return Promise.resolve(); } }); });
    await h.goto(U); return h;
  };
  try {
    const h = await neu(), shot = n => process.env.SHOTS ? h.screenshot({ path: path.join(process.env.SHOTS, n + '.png') }) : null;
    const foto = async () => { const n = await h.evaluate(() => V.fotos.length); await h.setInputFiles('#kamera', { name: 'a.png', mimeType: 'image/png', buffer: PNG }); await h.waitForFunction(n => V.fotos.length === n, n + 1); await h.locator('#blatt').waitFor(); };
    const liste = () => h.evaluate(() => JSON.parse(localStorage.getItem('fotokit-vorort-woerter'))), chip = (wo, w) => h.locator(wo).getByRole('button', { name: w, exact: true }), text = () => h.evaluate(() => V.fotos[AKT].beschreibung);
    const dazu = async w => { await h.locator('#wort').fill(w); await h.locator('#wortOk').click(); };
    // ohne eigene Wörter: „＋ Eigene“ gleich sichtbar, leeres Feld
    await h.evaluate(() => projektOeffnen('99.9001')); await foto();
    await h.locator('#was .eigene').click(); await h.locator('#wortBlatt').waitFor(); assert.equal(await h.locator('#wort').inputValue(), ''); assert.equal(await h.evaluate(() => document.activeElement.id), 'wort');
    assert.equal(await h.locator('#wortBox').isVisible(), false); assert.equal(await h.locator('#wortTeilen').isVisible(), false); assert.equal(await h.locator('#wortEinAuf').isVisible(), true);
    await h.locator('#wortOk').click(); assert.equal(await h.locator('#wortHin').textContent(), 'Bitte ein Wort eintippen.');
    // ein Wort, mehrere mit Komma, vorhandene und zu lange; „1,5 m“ bleibt ganz
    await dazu('  Rußniederschlag '); assert.equal(await h.locator('#wortHin').textContent(), '✓ „Rußniederschlag“ ist dabei.'); assert.equal(await h.locator('#wort').inputValue(), '');
    await dazu('Kabeltrasse, Höhe 1,5 m; kabeltrasse'); assert.deepEqual(await liste(), ['Rußniederschlag', 'Kabeltrasse', 'Höhe 1,5 m']);
    await dazu('decke'); assert.equal(await h.locator('#wortHin').textContent(), '„decke“ gibt es schon.');
    await dazu('x'.repeat(41)); assert.match(await h.locator('#wortHin').textContent(), /^Zu lang \(höchstens 40 Zeichen\)/); assert.equal((await h.locator('#wort').inputValue()).length, 41, 'zum Kürzen stehen lassen'); assert.equal((await liste()).length, 3);
    await dazu('<b>Fett</b>'); assert.equal(await h.locator('#woerter b').count(), 0, 'nie als HTML');
    // ordnen, entfernen
    await h.getByRole('button', { name: '<b>Fett</b> entfernen' }).click(); await h.getByRole('button', { name: 'Kabeltrasse nach vorn' }).click(); assert.deepEqual(await liste(), ['Kabeltrasse', 'Rußniederschlag', 'Höhe 1,5 m']);
    for (const b of await h.locator('#wortBlatt button:visible').all()) assert.ok((await b.boundingBox()).height >= 44, 'Antippfläche ' + await b.textContent());
    await h.locator('#wort').blur(); await shot('woerter-1-anlegen'); await h.locator('#wortZu').click(); assert.equal(await h.locator('#wortBlatt').isVisible(), false); assert.equal(await h.locator('#blatt').isVisible(), true); assert.equal(await h.evaluate(() => document.body.style.overflow), 'hidden');
    // benutzen: an, aus, vor dem freien Text; der Platz reicht ohne Scrollen
    await chip('#was', 'Kabeltrasse').click(); assert.equal(await text(), 'Kabeltrasse'); assert.equal(await chip('#was', 'Kabeltrasse').getAttribute('aria-pressed'), 'true');
    await h.locator('#fText').click(); await h.locator('#fText').pressSequentially('links'); await h.locator('#fText').blur(); await chip('#was', 'Decke').click(); assert.equal(await text(), 'Kabeltrasse, Decke, links'); await chip('#was', 'Kabeltrasse').click(); assert.equal(await text(), 'Decke, links');
    await chip('#was', 'Rußniederschlag').click(); await shot('woerter-2-foto');
    assert.equal(await h.locator('#was .eigene').count(), 0); assert.equal(await h.evaluate(() => { const i = document.querySelector('#blatt .blatt-inhalt'); return i.scrollHeight <= i.clientHeight + 1; }), true, 'ohne Scrollen');
    assert.ok(await h.evaluate(() => document.documentElement.scrollWidth) <= 390);
    await h.keyboard.press('Escape');
    // nächstes Projekt: dieselben Wörter; nur Schnellwörter ergeben kein „↺“
    await h.evaluate(() => { V.fotos[0].beschreibung = 'Rußniederschlag, Decke'; sichere(); }); await foto(); assert.equal(await h.locator('#was .zul').count(), 0); await h.keyboard.press('Escape');
    // mehrere zusammen beschreiben
    await h.locator('#mehrere').click(); await h.locator('.raumk .alle').first().click(); await h.locator('#wahlLos').click(); await chip('#sWas', 'Kabeltrasse').click(); assert.equal(await h.locator('#sText').inputValue(), 'Kabeltrasse');
    await chip('#sWas', 'mehr …').click(); await h.locator('#sWas .eigene').click(); await dazu('Sockelleiste'); await h.keyboard.press('Escape'); assert.equal(await h.locator('#sammel').isVisible(), true, 'Escape schließt nur die Wörter'); await chip('#sWas', 'Sockelleiste').click();
    await h.locator('#sammelOk').click(); assert.deepEqual(await h.evaluate(() => V.fotos.map(f => f.beschreibung)), ['Rußniederschlag, Decke, Kabeltrasse, Sockelleiste', 'Kabeltrasse, Sockelleiste']);
    await h.evaluate(() => projektOeffnen('99.9002')); await foto(); assert.equal(await chip('#was', 'Kabeltrasse').count(), 1);
    // mehr als sechs: der Rest unter „mehr …“, ein gewähltes bleibt sichtbar
    await chip('#was', 'mehr …').click(); await h.locator('#was .eigene').click(); await dazu('Wort 5, Wort 6, Wort 7, Wort 8'); await h.locator('#wortZu').click(); await chip('#was', 'Wort 8').click(); await h.keyboard.press('Escape');
    await h.locator('.zeile').first().click(); assert.deepEqual([await chip('#was', 'Wort 6').count(), await chip('#was', 'Wort 7').count(), await chip('#was', 'Wort 8').count()], [1, 0, 1]); await h.keyboard.press('Escape');
    // weitergeben: Text teilen, beim Kollegen einfügen (auch als Zitat aus einer Mail); eigene bleiben, nichts doppelt
    await h.locator('#hilfeAuf').click(); await h.locator('#hilfeWort').click(); await h.locator('#wortTeilen').click(); const t = await h.evaluate(() => window.__geteilt[0]);
    assert.match(t, /^Eigene Wörter für die Foto-App[^\n]*:\n• Kabeltrasse\n• Rußniederschlag\n• Höhe 1,5 m\n/); assert.equal(await h.locator('#wortHin').textContent(), '✓ Wörter geteilt.'); await h.locator('#wortZu').click(); assert.equal(await h.locator('#hilfe').isVisible(), true); await h.keyboard.press('Escape');
    const k = await neu(); await k.locator('#hilfeAuf').click(); await k.locator('#hilfeWort').click(); await k.locator('#wort').fill('Estrich, Kabeltrasse'); await k.locator('#wortOk').click();
    await k.locator('#wortEinAuf').click(); assert.equal(await k.locator('#wortEinOk').isDisabled(), true); await k.locator('#wortText').fill('Hallo, hier unsere Wörter:\n' + t.split('\n').map(z => '> ' + z).join('\r\n'));
    assert.equal(await k.locator('#wortEinOk').textContent(), '7 neue Wörter übernehmen'); if (process.env.SHOTS){ await k.locator('#wortEinOk').scrollIntoViewIfNeeded(); await k.screenshot({ path: path.join(process.env.SHOTS, 'woerter-3-einfuegen.png') }); }
    await k.locator('#wortEinOk').click(); assert.equal(await k.locator('#wortHin').textContent(), '✓ 7 Wörter sind dabei. „Kabeltrasse“ gibt es schon.');
    assert.deepEqual(await k.evaluate(() => JSON.parse(localStorage.getItem('fotokit-vorort-woerter'))), ['Estrich', 'Kabeltrasse', 'Rußniederschlag', 'Höhe 1,5 m', 'Sockelleiste', 'Wort 5', 'Wort 6', 'Wort 7', 'Wort 8']);
    // höchstens 40; kaputter Speicher stört nicht; Speicher voll: Meldung, nichts verloren
    await k.evaluate(() => { document.getElementById('wort').value = Array.from({ length: 40 }, (_, i) => 'Neu ' + i).join(', '); }); await k.locator('#wortOk').click(); assert.match(await k.locator('#wortHin').textContent(), /31 Wörter sind dabei\. Mehr als 40 Wörter gehen nicht, 9 fehlen\./);
    await k.evaluate(() => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (a, b) { if (a === 'fotokit-vorort-woerter') throw new DOMException('voll', 'QuotaExceededError'); return s.call(this, a, b); }; });
    await k.getByRole('button', { name: 'Estrich entfernen' }).click(); assert.match(await k.locator('#hinweis').textContent(), /ließ sich nicht speichern/); assert.equal(await k.locator('.wortz').count(), 40);
    await k.evaluate(() => { localStorage.clear(); localStorage.setItem = undefined; }); await k.goto(U); await k.evaluate(() => Storage.prototype.setItem.call(localStorage, 'fotokit-vorort-woerter', '{kaputt')); await k.reload(); assert.deepEqual(await k.evaluate(() => EIGENE), []);
    // Teilen fehlt: kopieren
    await k.evaluate(() => { eigeneSetzen(['Estrich']); Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }); Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('nein')) } }); wortAuf(); });
    await k.locator('#wortTeilen').click(); await k.waitForFunction(() => /• Estrich/.test(document.getElementById('wortText').value));
    assert.deepEqual(errors, []); console.log(`woerter-browser (${name}): OK`);
  } finally { await browser.close(); server.closeAllConnections(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
