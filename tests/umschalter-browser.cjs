// Umschalter „Fotos | Asbest“ zwischen FotoKit Vor Ort und AsbestKit (Wunsch Dr. S 22.12.2026). Diese Datei liegt gleich in beiden Repos.
// node tests/umschalter-browser.cjs [chromium|firefox|webkit]   SHOTS=<Ordner> legt Bilder ab.   (nur erfundene Werte – die Repos sind öffentlich)
// Liegt das andere Repo daneben (../asbestkit, ../bildumbenenner oder Umgebungsvariable ASBESTKIT / FOTOKIT), laufen beide echten Apps, sonst steht für die andere eine leere Seite.
const assert = require('node:assert/strict');
const fs = require('node:fs'), http = require('node:http'), os = require('node:os'), path = require('node:path');
const playwright = require('playwright');
const name = process.argv[2] || 'chromium', HIER = path.join(__dirname, '..');
const finde = (datei, env, ...namen) => [HIER, env, ...namen.map(n => path.join(HIER, '..', n))].find(d => d && fs.existsSync(path.join(d, datei)) && (datei === 'vorort.html' || !fs.existsSync(path.join(d, 'vorort.html'))));
const FOTOS = finde('vorort.html', process.env.FOTOKIT, 'bildumbenenner', 'Bildumbenenner'), ASBEST = finde('index.html', process.env.ASBESTKIT, 'asbestkit');
const TYP = {html: 'text/html; charset=utf-8', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml'};
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const VK = 'asbestkit-vorort-v1', SK = 'spektron-vorort';
let KAPUTT = '';
const starte = () => new Promise(ok => {
  const s = http.createServer((q, r) => {
    const p = decodeURIComponent(q.url.split('?')[0]), m = p.match(/^\/(Bildumbenenner|asbestkit)\/(.*)$/), dir = m && (m[1] === 'asbestkit' ? ASBEST : FOTOS);
    if (!m || (KAPUTT && p.startsWith(KAPUTT))) { r.writeHead(p === '/leer' ? 200 : 404, {'content-type': TYP.html}); return r.end(p === '/leer' ? '<h1>leer</h1>' : '<h1>404</h1>'); }
    if (!dir) { r.writeHead(/\.js$/.test(p) ? 404 : 200, {'content-type': TYP.html}); return r.end('<h1 id="ersatz">andere App</h1>'); }
    const f = path.join(dir, m[2] || 'index.html'); if (!f.startsWith(dir) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, {'content-type': TYP[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store'}); r.end(fs.readFileSync(f));
  });
  s.listen(0, '127.0.0.1', () => ok(s));
});
const HANDY = {viewport: {width: 390, height: 844}, hasTouch: true, isMobile: name !== 'firefox', deviceScaleFactor: process.env.SHOTS ? 2 : 1};
const bild = (p, n) => process.env.SHOTS ? p.screenshot({path: path.join(process.env.SHOTS, n + '.png')}) : null;
const errors = [], hoere = p => { p.on('pageerror', e => errors.push(e.message)); return p; };
const sw = (p, app) => p.locator(`.sw a[data-app="${app}"]`);
const da = {fotos: p => p.locator('#kameraKnopf').waitFor(), asbest: p => p.locator('#voneu button').first().waitFor()};
const zu = async (p, app) => { await sw(p, app).click(); await p.waitForURL(app === 'fotos' ? '**/Bildumbenenner/vorort.html' : '**/asbestkit/'); await da[app](p); };
const kopfAuf = async p => { const k = p.locator('#vokopfknopf[aria-expanded=false]'); if (await k.isVisible()) await k.click(); };   // AsbestKit ab 1.32.0: Projekt ist zugeklappt, sobald Proben da sind
const frage = p => p.locator('.sw-frage');
/* die Frage liegt ganz im Bild und nicht hinter dem festen Kopfband */
const sichtbar = async p => { await p.waitForTimeout(150); const [f, k, h] = await p.evaluate(() => [document.querySelector('.sw-frage').getBoundingClientRect(), document.querySelector('header').getBoundingClientRect(), innerHeight].map(r => r.top === undefined ? r : {top: r.top, bottom: r.bottom})); assert.ok(f.top >= k.bottom - 1 && f.bottom <= h, `Frage verdeckt: ${JSON.stringify([f, k])}`); };
const nichts = async p => { await p.waitForTimeout(150); assert.equal(await frage(p).count(), 0, 'keine Frage erwartet'); };
const merk = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), SK);
const fotoDazu = async p => { await p.locator('#kamera').setInputFiles({name: 'a.png', mimeType: 'image/png', buffer: PNG}); await p.waitForFunction(() => AKT >= 0); await p.keyboard.press('Escape'); await p.locator('#blatt').waitFor({state: 'hidden'}).catch(() => {}); };

/* FotoKit Vor Ort allein: Kopf, Frage, Start über das Symbol */
async function fotosAllein(browser, U) {
  const c = await browser.newContext({...HANDY, serviceWorkers: 'block'}), p = hoere(await c.newPage()), F = U + '/Bildumbenenner/vorort.html';
  const mit = async o => { await p.goto(U + '/leer'); await p.evaluate(([k, o]) => { sessionStorage.clear(); localStorage.setItem(k, JSON.stringify(o)); }, [SK, o]); await p.goto(F); await da.fotos(p); };
  await p.goto(F); await da.fotos(p);
  assert.equal(await sw(p, 'fotos').getAttribute('aria-current'), 'page'); assert.equal(await sw(p, 'asbest').getAttribute('aria-current'), null);
  assert.equal(await p.locator('.vo-kopf').evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(31, 101, 128)');
  for (const a of ['fotos', 'asbest']) { const b = await sw(p, a).boundingBox(); assert.ok(b.height >= 44 && b.width >= 150, 'Antippfläche ' + a); }
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390); await nichts(p); assert.equal((await merk(p)).app, 'fotos');
  // Fotos ohne Nummer + „Ja“: sie gehören zu diesem Projekt
  await fotoDazu(p); await mit({app: 'asbest', nr: '99.9001'});
  assert.match(await frage(p).textContent(), /Gleiches Projekt\?Bei Asbest ist 99\.9001 offen\. Hier: 1 Foto ohne Projekt-Nr\. Mit „Ja“ kommt es zu diesem Projekt\./);
  await frage(p).locator('.ja').click(); assert.equal(await p.locator('#projekt').textContent(), '99.9001'); assert.equal(await p.locator('.zeile').count(), 1);
  await mit({app: 'asbest', nr: '99.9001'}); await nichts(p);
  // anderes Projekt: „Nein“ wird für dieses Paar gemerkt, „Ja“ öffnet eine eigene Liste
  await mit({app: 'asbest', nr: '99.9002'}); assert.match(await frage(p).textContent(), /Hier ist es 99\.9001 \(1 Foto, bleibt gespeichert\)\./); await sichtbar(p); await bild(p, 'frage-fotos');
  await frage(p).locator('.nein').click(); assert.equal(await p.locator('#projekt').textContent(), '99.9001');
  await mit({...await merk(p), app: 'asbest', nr: '99.9002'}); await nichts(p);
  // Speicher voll: Die letzte Änderung steht nur im Arbeitsspeicher, dann wird nicht gewechselt und die Meldung kommt (Codex #112)
  await p.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (String(k).startsWith('fotokit-vorort')) throw new DOMException('voll', 'QuotaExceededError'); return window.__set.call(this, k, v); }; V.fotos[0].beschreibung = 'Decke'; sichere(); document.getElementById('hinweis').hidden = true; });
  await sw(p, 'asbest').click(); await p.waitForTimeout(300); assert.match(p.url(), /vorort\.html/); assert.match(await p.locator('#hinweis').textContent(), /Speichern auf dem Handy ging nicht/);
  await p.evaluate(() => { Storage.prototype.setItem = window.__set; }); await p.locator('#hinweis button').click(); await sw(p, 'asbest').click(); await p.waitForURL('**/asbestkit/'); await p.goto(F); await da.fotos(p); assert.equal(await p.evaluate(() => V.fotos[0].beschreibung), 'Decke');
  // Galerie-Import läuft noch: „Ja“ und der Umschalter warten, bis alle Fotos im bisherigen Projekt gespeichert sind (Codex #112)
  await mit({app: 'asbest', nr: '99.9009'}); await p.evaluate(() => { NIMMT_AUF++; }); await frage(p).locator('.ja').click(); await p.waitForTimeout(400);
  assert.equal(await p.locator('#projekt').textContent(), '99.9001'); assert.match(await frage(p).locator('.ja').textContent(), /Foto wird noch gespeichert/);
  await p.evaluate(() => { NIMMT_AUF--; }); await frage(p).waitFor({state: 'detached'}); assert.equal(await p.locator('#projekt').textContent(), '99.9009');
  await p.evaluate(() => { projektOeffnen('99.9001'); setTimeout = (s => (f, ms, ...r) => s(f, Math.min(ms || 0, 5), ...r))(setTimeout); NIMMT_AUF++; }); await sw(p, 'asbest').click(); await p.waitForTimeout(1500);   // 300 Wartetakte: kein Abbruch nach fester Zeit
  assert.match(p.url(), /vorort\.html/); assert.match(await sw(p, 'asbest').textContent(), /Foto wird noch gespeichert/); await p.evaluate(() => { NIMMT_AUF--; }); await p.waitForURL('**/asbestkit/');
  await mit({app: 'asbest', nr: '99.9002'}); await frage(p).locator('.ja').click(); assert.equal(await p.locator('#projekt').textContent(), '99.9002'); assert.equal(await p.locator('.zeile').count(), 0);
  // die Frage kommt nur beim Umschalten, nicht bei jedem Öffnen; Text ohne gültige Nummer wird nicht angeboten
  await mit({app: 'asbest', nr: ''}); await nichts(p); await mit({app: 'asbest', nr: 'Musterweg'}); await nichts(p);
  await c.close();
  // Symbol auf dem Startbildschirm: zuletzt benutzte App, einmal je Start; im Browser-Tab und mit ?nr= bleibt es bei den Fotos
  const c2 = await browser.newContext({...HANDY, serviceWorkers: 'block'});
  await c2.addInitScript(() => { if (sessionStorage.getItem('alsApp')) Object.defineProperty(navigator, 'standalone', {value: true}); });
  const q = await c2.newPage(), start = async (o, app, adr) => { await q.goto(U + '/leer'); await q.evaluate(([k, o, app]) => { sessionStorage.clear(); if (app) sessionStorage.setItem('alsApp', '1'); if (o) localStorage.setItem(k, JSON.stringify(o)); }, [SK, o, app]); await q.goto(adr || F).catch(() => {}); await q.waitForTimeout(400); return new URL(q.url()).pathname; };
  assert.equal(await start({app: 'asbest'}, true), '/asbestkit/'); assert.equal(await start({app: 'asbest'}, false), '/Bildumbenenner/vorort.html');
  assert.equal(await start({app: 'fotos'}, true), '/Bildumbenenner/vorort.html'); assert.equal(await start({app: 'asbest'}, true, F + '?nr=99.9001'), '/Bildumbenenner/vorort.html');
  KAPUTT = '/asbestkit/'; assert.equal(await start({app: 'asbest'}, true), '/asbestkit/'); assert.equal(await start(null, true), '/Bildumbenenner/vorort.html', 'AsbestKit kaputt: nächster Start wieder bei den Fotos'); KAPUTT = '';
  await c2.close();
}

/* beide echten Apps, offline */
async function beide(U, server) {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'sw-')), offline = name === 'chromium';
  const c = await playwright[name].launchPersistentContext(prof, HANDY), p = hoere(c.pages()[0] || await c.newPage());
  try {
    await p.goto(U + '/Bildumbenenner/vorort.html'); await da.fotos(p);
    if (offline) {   // nur die Foto-App war je offen; danach Netz weg
      await p.waitForFunction(async () => !!(await caches.match('/asbestkit/index.html')) && !!(await caches.match('/Bildumbenenner/vorort.html')) && (await navigator.serviceWorker.getRegistrations()).filter(r => r.active).length === 2);
      await c.setOffline(true); server.closeAllConnections(); await new Promise(r => server.close(r));
    }
    await p.evaluate(() => projektOeffnen('99.9001')); await fotoDazu(p); await bild(p, 'fotos');
    // leere Asbest-Liste: Projekt anbieten, nicht still übernehmen
    await zu(p, 'asbest'); assert.equal(await p.locator('#vonr').inputValue(), ''); assert.match(await frage(p).textContent(), /Bei den Fotos ist 99\.9001 offen\./);
    assert.equal(await p.locator('.band').evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(179, 71, 11)');
    await frage(p).locator('.ja').click(); assert.equal(await p.locator('#vonr').inputValue(), '99.9001');
    await p.locator('#voneu button').first().click(); await p.locator('input[data-foto="galerie"]').setInputFiles({name: 'b.png', mimeType: 'image/png', buffer: PNG});
    await p.waitForFunction(k => (JSON.parse(localStorage.getItem(k)).e[0].fotos || []).length === 1, VK); await p.keyboard.press('Escape'); await bild(p, 'asbest');
    // gleiches Projekt: keine Frage, Daten getrennt
    await zu(p, 'fotos'); await nichts(p); assert.equal(await p.locator('.zeile').count(), 1);
    // anderes Projekt bei den Fotos → Frage in Asbest; „Nein“ gilt in beide Richtungen
    await p.evaluate(() => projektOeffnen('99.9002')); await zu(p, 'asbest');
    assert.match(await frage(p).textContent(), /Bei den Fotos ist 99\.9002 offen\. Hier ist es 99\.9001 \(1 Einheit, 1 Foto, bleibt gespeichert\)\./); await sichtbar(p); await bild(p, 'frage-asbest');
    await p.evaluate(k => localStorage.setItem(k, JSON.stringify({app: 'fotos', nr: '99.9002'})), SK); await p.evaluate(() => scrollTo(0, 300)); await p.reload(); await da.asbest(p); await sichtbar(p);
    await frage(p).locator('.nein').click(); await zu(p, 'fotos'); await nichts(p); await zu(p, 'asbest'); await nichts(p); assert.equal(await p.locator('.vz').count(), 1);
    // „Ja“ → eigene Liste; zurück zu 99.9001 → Einheit und Foto wieder da
    await zu(p, 'fotos'); await p.evaluate(() => projektOeffnen('99.9003')); await zu(p, 'asbest');
    await Promise.all([p.waitForEvent('load'), frage(p).locator('.ja').click()]); await da.asbest(p); await nichts(p);
    assert.equal(await p.locator('#vonr').inputValue(), '99.9003'); assert.equal(await p.locator('.vz').count(), 0); assert.match(await p.locator('#voprojekte summary').textContent(), /Andere Projekte \(1\)/);
    await zu(p, 'fotos'); await p.evaluate(() => projektOeffnen('99.9001')); await zu(p, 'asbest');
    await Promise.all([p.waitForEvent('load'), frage(p).locator('.ja').click()]); await da.asbest(p); assert.equal(await p.locator('.vz').count(), 1);
    await p.locator('.vz-auf').click(); await p.waitForFunction(() => { const i = document.querySelector('img[data-fkey]'); return i && i.src.startsWith('blob:'); }); await p.keyboard.press('Escape');
    // Raum mitnehmen: vorgeschlagen wird der Raum, in dem drüben zuletzt gearbeitet wurde; eingetragen wird er erst auf Antippen
    const raum = r => p.evaluate(r => { V.fotos[V.fotos.length - 1].raum = r; sichere(); ortMerken(); }, r), einheiten = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)).e.map(e => e.raum), VK);
    await zu(p, 'fotos'); await p.evaluate(() => projektOeffnen('99.9001')); await p.evaluate(() => { V.abschnitt = V.fotos[V.fotos.length - 1].abschnitt = 'Whg. 1'; }); await raum('5. OG Küche');
    await zu(p, 'asbest'); assert.equal((await einheiten()).length, 1); assert.equal((await einheiten()).includes('5. OG Küche, Whg. 1'), false, 'nichts still übernommen');
    assert.equal(await p.locator('#voneu [data-neu="ort"]').textContent(), '+ wie bei Fotos5. OG Küche, Whg. 1'); await bild(p, 'raum-asbest');
    await p.locator('.vz-auf').first().click(); assert.equal(await p.locator('[data-ug]').first().textContent(), '5. OG Küche, Whg. 1'); assert.equal(await p.locator('[data-ugs]', {hasText: '5. OG'}).count(), 0); await p.keyboard.press('Escape');
    await p.locator('#voneu [data-neu="ort"]').click(); assert.deepEqual((await einheiten()).slice(-1), ['5. OG Küche, Whg. 1']); assert.equal(await p.locator('[data-ugs][aria-pressed="true"]').textContent(), '5. OG'); await bild(p, 'raum-asbest-einheit');
    await p.keyboard.press('Escape'); assert.equal(await p.locator('#voneu [data-neu="ort"]').count(), 0, 'hier gewählt: kein Vorschlag mehr'); assert.equal(await p.locator('#voneu [data-neu="raum"]').count(), 1);
    // zurück: gleicher Raum → kein Vorschlag bei den Fotos; anderer Raum → Vorschlag nur für neue Fotos, der Abschnitt wird wieder getrennt
    await zu(p, 'fotos'); await fotoDazu(p); await p.locator('.zeile').first().click(); assert.equal(await p.locator('#raumT').textContent(), '5. OG Küche'); assert.equal(await p.locator('#ortVor').isVisible(), false); await p.keyboard.press('Escape');
    await zu(p, 'asbest'); await p.locator('#voneu button').first().click(); await p.locator('[data-f="raum"]').fill('KG Heizung, Whg. 1'); await p.locator('[data-f="raum"]').press('Tab'); await p.keyboard.press('Escape');
    await zu(p, 'fotos'); await p.locator('.zeile').first().click(); assert.equal(await p.locator('#ortVor').isVisible(), false, 'altes Foto'); await p.keyboard.press('Escape');
    await p.locator('#kamera').setInputFiles({name: 'c.png', mimeType: 'image/png', buffer: PNG}); await p.waitForFunction(() => AKT >= 0); await p.locator('#ortVor').waitFor(); assert.equal(await p.locator('#ortVor').textContent(), 'KG Heizung, Whg. 1 – wie bei Asbest'); assert.equal(await p.locator('#raumT').textContent(), '5. OG Küche');
    const b = await p.locator('#ortVor').boundingBox(); assert.ok(b.height >= 40); await bild(p, 'raum-fotos');
    await p.locator('#ortVor').click(); assert.deepEqual(await p.evaluate(() => { const f = V.fotos[V.fotos.length - 1]; return [f.raum, f.abschnitt, V.abschnitt]; }), ['KG Heizung', 'Whg. 1', 'Whg. 1']); assert.equal(await p.locator('#ortVor').isVisible(), false); await p.keyboard.press('Escape');
    // nicht genommen: gilt als entschieden; anderes Projekt oder zu lange her: kein Vorschlag
    await zu(p, 'asbest'); await p.locator('#voneu button').first().click(); await p.locator('[data-f="raum"]').fill('DG Speicher'); await p.locator('[data-f="raum"]').press('Tab'); await p.keyboard.press('Escape'); await zu(p, 'fotos');
    await p.locator('#kamera').setInputFiles({name: 'd.png', mimeType: 'image/png', buffer: PNG}); await p.waitForFunction(() => AKT >= 0); await p.locator('#ortVor').waitFor(); await p.keyboard.press('Escape'); await p.locator('#blatt').waitFor({state: 'hidden'});
    assert.deepEqual(await merk(p).then(m => [m.ort.app, m.ort.nr, m.ort.raum, m.ort.ab]), ['fotos', '99.9001', 'KG Heizung', 'Whg. 1']);
    await p.evaluate(k => { const m = JSON.parse(localStorage.getItem(k)); m.ort.zeit -= 13 * 36e5; localStorage.setItem(k, JSON.stringify(m)); }, SK); await zu(p, 'asbest'); assert.equal(await p.locator('#voneu [data-neu="ort"]').count(), 0, 'nicht vom Vortag');
    await zu(p, 'fotos'); await raum('EG Bad'); await p.evaluate(k => { const m = JSON.parse(localStorage.getItem(k)); m.ort.nr = '99.9008'; m.ort.liste = 'andere|1'; localStorage.setItem(k, JSON.stringify(m)); }, SK); await zu(p, 'asbest'); assert.equal(await p.locator('#voneu [data-neu="ort"]').count(), 0, 'anderes Projekt');
    // Raum aus einer Liste ohne Nummer: gehört nicht zum nächsten Projekt, auch wenn dort erst später eine Nummer steht (Codex #34); in derselben Liste schon
    const neuesProjekt = async () => { await kopfAuf(p); if (await p.locator('#voprojekte').evaluate(d => !d.open)) await p.locator('#voprojekte summary').click(); await Promise.all([p.waitForEvent('load'), p.locator('#voneuprojekt').click()]); await da.asbest(p); };
    const ohneNr = async r => { await p.locator('#voneu button').first().click(); await p.locator('[data-f="raum"]').fill(r); await p.locator('[data-f="raum"]').press('Tab'); await p.keyboard.press('Escape'); };
    await neuesProjekt(); await ohneNr('EG Laden'); assert.equal((await merk(p)).ort.raum, 'EG Laden'); await neuesProjekt(); await p.fill('#vonr', '99.9011'); await zu(p, 'fotos'); assert.equal((await merk(p)).ort, null);
    await zu(p, 'asbest'); await neuesProjekt(); await ohneNr('EG Flur'); await p.fill('#vonr', '99.9012'); await zu(p, 'fotos'); assert.deepEqual(await merk(p).then(m => [m.ort.nr, m.ort.raum]), ['99.9012', 'EG Flur']); await zu(p, 'asbest');
    // „Rückgängig“ nach dem gemeinsamen Beschreiben nimmt auch den Raum für die andere App zurück (Codex #113)
    await zu(p, 'fotos'); await p.evaluate(() => projektOeffnen('99.9001')); await raum('EG Bad'); const ort = (await merk(p)).ort;
    await p.evaluate(() => { AUSWAHL = new Set(V.fotos.map(f => f.nr)); zeichne(); sammelAuf(); SAMMEL.raum = 'KG Heizung'; sammelNehmen(); }); assert.equal((await merk(p)).ort.raum, 'KG Heizung');
    await p.locator('#getan button').click(); assert.deepEqual((await merk(p)).ort, ort); await zu(p, 'asbest'); await frage(p).locator('.nein').click();
    // Abschnitt am neuesten Foto berichtigt: der Vorschlag geht mit; oben zur nächsten Wohnung gewechselt oder Raum abgewählt: kein Vorschlag (Codex #113)
    const ab = (foto, t) => p.evaluate(([foto, t]) => { AB_FOTO = foto ? V.fotos[V.fotos.length - 1] : null; abSetzen(t); }, [foto, t]);
    await zu(p, 'fotos'); await raum('EG Bad'); await ab(true, 'Whg. 2'); assert.deepEqual(await merk(p).then(m => [m.ort.raum, m.ort.ab]), ['EG Bad', 'Whg. 2']);
    await p.evaluate(() => { AB_FOTO = null; abUmbenennen('Whg. 2 links'); }); assert.equal((await merk(p)).ort.ab, 'Whg. 2 links');
    await ab(false, 'Whg. 3'); assert.equal((await merk(p)).ort, null); await ab(false, 'Whg. 2 links'); assert.equal((await merk(p)).ort.raum, 'EG Bad'); await raum(''); assert.equal((await merk(p)).ort, null);
    // Projekt-Nr. berichtigt: der Ort gehört zur neuen Nummer
    await raum('EG Bad'); await p.evaluate(() => nummerSetzen('99.9013')); await zu(p, 'asbest'); assert.equal((await merk(p)).ort.nr, '99.9013'); await zu(p, 'fotos');
    // beide ohne Projekt-Nr.: niemand weiß, ob es dasselbe Projekt ist (Codex #34)
    await zu(p, 'asbest'); await neuesProjekt(); await p.evaluate(k => localStorage.setItem(k, JSON.stringify({app: 'fotos', nr: '', ort: {app: 'fotos', nr: '', liste: 'x', raum: 'EG Bad', ab: '', zeit: Date.now()}})), SK); await p.reload(); await da.asbest(p); assert.equal(await p.locator('#voneu [data-neu="ort"]').count(), 0);
    // Einheiten ohne Nummer bekommen sie mit „Ja“
    await kopfAuf(p); await p.locator('#voprojekte summary').click(); await Promise.all([p.waitForEvent('load'), p.locator('#voneuprojekt').click()]); await da.asbest(p);
    await p.locator('#voneu button').first().click(); await p.keyboard.press('Escape'); await zu(p, 'fotos'); await nichts(p); await p.evaluate(() => projektOeffnen('99.9004')); await zu(p, 'asbest');
    assert.match(await frage(p).textContent(), /Hier: 1 Einheit ohne Projekt-Nr\. Mit „Ja“ gilt dafür diese Nummer\./); await frage(p).locator('.ja').click();
    assert.equal(await p.locator('#vonr').inputValue(), '99.9004'); assert.equal(await p.locator('.vz').count(), 1); assert.equal(await p.locator('#vofremd').isVisible(), false);
    // Asbest, Speicher voll: kein Wechsel, Meldung in „Vor Ort“; mit Platz geht es weiter und die Eingabe ist da
    await p.evaluate(k => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function (a, b) { if (a === k) throw new DOMException('voll', 'QuotaExceededError'); return window.__set.call(this, a, b); }; }, VK);
    await kopfAuf(p); await p.fill('#voobjekt', 'Musterweg 4'); await p.locator('#tabbtn-cl').click(); await sw(p, 'fotos').click(); await p.waitForTimeout(300); assert.match(p.url(), /asbestkit/); assert.equal(await p.locator('#vowmeld').isVisible(), true); assert.match(await p.locator('#vowmeld').textContent(), /Speicher ist voll/);
    await p.evaluate(() => { Storage.prototype.setItem = window.__set; }); await zu(p, 'fotos'); await zu(p, 'asbest'); assert.equal(await p.locator('#voobjekt').inputValue(), 'Musterweg 4');
    // Reiter und Stelle bleiben; „Zurück“ sammelt keine Wechsel
    await p.locator('#tabbtn-cl').click(); await p.locator('#tab-cl .typen button').first().click(); await p.evaluate(() => scrollTo(0, 400));
    const h = await p.evaluate(() => history.length); await zu(p, 'fotos'); await sw(p, 'asbest').click(); await p.waitForURL('**/asbestkit/'); await p.locator('#tab-cl').waitFor();
    await p.waitForFunction(() => scrollY === 400); assert.equal(await p.evaluate(() => history.length), h);
    // Umschalten, während das Foto noch gespeichert wird: es wird gewartet, nicht abgebrochen
    await p.evaluate(() => scrollTo(0, 0)); await zu(p, 'fotos'); const n = await p.locator('.zeile').count();
    await p.evaluate(() => { NIMMT_AUF++; setTimeout(() => { NIMMT_AUF--; }, 700); }); await sw(p, 'asbest').click(); await p.waitForTimeout(300); assert.match(p.url(), /vorort\.html/); await p.waitForURL('**/asbestkit/');
    await p.locator('#tabbtn-vorort').click(); await zu(p, 'fotos'); assert.equal(await p.locator('.zeile').count(), n);
  } finally { await c.close(); fs.rmSync(prof, {recursive: true, force: true}); }
}

/* Gemeinsam sichern: jede App zeigt beim Sichern, was in der anderen noch nicht gesichert ist */
async function gemeinsam(browser, U) {
  const c = await browser.newContext({...HANDY, serviceWorkers: 'block', acceptDownloads: true}), p = hoere(await c.newPage()), box = p.locator('.sw-stand'), F = U + '/Bildumbenenner/vorort.html';
  const einheit = async raum => { await p.locator('#voneu button').first().click(); await p.locator('[data-f="raum"]').fill(raum); await p.locator('[data-f="raum"]').press('Tab'); await p.keyboard.press('Escape'); };
  const lid = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)).lid, VK), offen = async app => ((await merk(p)).stand[app] || {offen: []}).offen.map(o => [o.nr, o.was]);
  const zip = async knopf => { const d = p.waitForEvent('download'); await p.locator(knopf).click(); await d; await p.waitForTimeout(520); };   // AsbestKit ab 1.31.0: Klick an derselben Stelle binnen 0,5 s wäre ein Doppeltipp
  const sichernAuf = async () => { await p.locator('#zipAuf').click(); await p.locator('#sichern').waitFor(); };
  // Asbest nie geöffnet: nichts zu melden
  await p.goto(F); await da.fotos(p); await p.evaluate(() => projektOeffnen('99.9001')); await fotoDazu(p); await sichernAuf(); assert.equal(await box.count(), 0); await p.keyboard.press('Escape');
  // Asbest geöffnet, aber leer: auch nichts
  await zu(p, 'asbest'); await frage(p).locator('.ja').click(); await zu(p, 'fotos'); await sichernAuf(); assert.equal(await box.count(), 0); await p.keyboard.press('Escape');
  // eine Einheit: Hinweis beim Sichern der Fotos; Tipp führt zu „Sichern (ZIP)“ in Asbest, ohne Frage
  await zu(p, 'asbest'); await einheit('EG Küche'); assert.deepEqual(await offen('fotos'), [['99.9001', '1 Foto']]); assert.equal(await box.textContent(), 'Bei den Fotos ist noch etwas nicht gesichert:99.9001 sichern1 Foto›'); await zu(p, 'fotos');
  assert.deepEqual(await offen('asbest'), [['99.9001', '1 Einheit']]); await sichernAuf(); assert.equal(await box.textContent(), 'Bei Asbest ist noch etwas nicht gesichert:99.9001 sichern1 Einheit›');
  await p.waitForFunction(() => !document.getElementById('laden').disabled); await zip('#laden'); await p.waitForTimeout(150);
  const imBild = async () => { const b = await box.boundingBox(); assert.ok(b.y >= 0 && b.y + b.height <= 844, 'nach dem Sichern im Bild: ' + JSON.stringify(b)); }; await imBild(); await bild(p, 'sichern-1-fotos');
  await box.locator('button').click(); await p.waitForURL('**/asbestkit/'); await da.asbest(p); await nichts(p); await p.waitForFunction(() => document.activeElement.id === 'vosichern'); assert.equal((await merk(p)).ziel, '');
  assert.equal(await box.textContent(), '✓ Bei den Fotos ist alles gesichert.'); await zip('#vosichern'); await p.locator('#volkinfo', {hasText: 'Gesichert (ZIP)'}).waitFor(); assert.doesNotMatch(await p.locator('#volkinfo').textContent(), /neu sichern/); await p.waitForTimeout(150); await imBild(); await bild(p, 'sichern-2-asbest');
  // Neuladen und Umschalten ändern den Stand nicht; eine Eingabe schon
  await p.reload(); await da.asbest(p); assert.deepEqual(await offen('asbest'), []); await zu(p, 'fotos'); await sichernAuf(); assert.equal(await box.textContent(), '✓ Bei Asbest ist alles gesichert.'); await p.keyboard.press('Escape');
  await zu(p, 'asbest'); assert.deepEqual(await offen('asbest'), []); await p.locator('.vz').first().click(); await p.locator('[data-f="raum"]').fill('EG Bad'); await p.locator('[data-f="raum"]').press('Tab'); await p.keyboard.press('Escape'); assert.match(await p.locator('#volkinfo').textContent(), /seitdem geändert – bitte neu sichern/);
  // auch das Protokoll steht in der ZIP: Tippen und Antippen dort sagen es sofort (Codex asbestkit#35)
  const info = p.locator('#volkinfo'); await zip('#vosichern'); await info.filter({hasNotText: 'geändert'}).waitFor(); if (!await p.locator('#voprotfelder').isVisible()) await p.locator('#voprotstand').click();
  await p.locator('#voprotfelder [data-kk="labor"]').fill('Testlabor'); assert.match(await info.textContent(), /seitdem geändert – bitte neu sichern/); await zip('#vosichern'); await info.filter({hasNotText: 'geändert'}).waitFor();
  await p.locator('#voprotfelder button[data-o]').first().click(); await info.filter({hasText: 'seitdem geändert'}).waitFor();
  // drei weitere Asbest-Listen, eine ohne Nummer: dieses Projekt zuerst, höchstens drei; Tipp öffnet eine abgelegte Liste ohne Rückfrage
  const neuesProjekt = async nr => { await kopfAuf(p); if (await p.locator('#voprojekte').evaluate(d => !d.open)) await p.locator('#voprojekte summary').click(); await Promise.all([p.waitForEvent('load'), p.locator('#voneuprojekt').click()]); await da.asbest(p); if (nr) await p.fill('#vonr', nr); };
  const erste = await lid(); await neuesProjekt('99.9002'); await einheit('DG Flur'); const zweite = await lid(); await neuesProjekt(''); await einheit('KG Flur'); await neuesProjekt('99.9003'); await einheit('EG Flur');
  await zu(p, 'fotos'); await frage(p).locator('.nein').click(); await sichernAuf(); assert.equal(await box.locator('button').count(), 3); assert.match(await box.locator('button').first().textContent(), /^99\.9001 sichern/); assert.match(await box.textContent(), /und 1 weitere$/); assert.match(await box.textContent(), /Ohne Projekt-Nr\. sichern|99\.9002 sichern/); await bild(p, 'sichern-3-mehrere');
  await box.locator('button').first().click(); await p.waitForURL('**/asbestkit/'); await p.waitForFunction(([k, l]) => { const o = JSON.parse(localStorage.getItem(k)); return o.lid === l && document.activeElement && document.activeElement.id === 'vosichern'; }, [VK, erste]); await nichts(p); assert.equal(await p.locator('#vonr').inputValue(), '99.9001'); assert.equal((await merk(p)).ziel, '');
  assert.ok(await p.evaluate(l => !!localStorage.getItem('asbestkit-liste:' + l), zweite), 'die anderen Listen bleiben');
  // zurück: ein anderes Foto-Projekt zum Sichern öffnen
  await zu(p, 'fotos'); await p.evaluate(() => projektOeffnen('99.9005')); await fotoDazu(p); await p.evaluate(() => projektOeffnen('99.9001')); await zu(p, 'asbest'); assert.equal(await box.locator('button').count(), 1); await box.locator('button').click(); await p.waitForURL('**/vorort.html'); await p.locator('#sichern').waitFor(); assert.equal(await p.locator('#projekt').textContent(), '99.9005');
  // die Liste gibt es nicht mehr; Hinweis, solange die andere App ihren Stand noch nie aufgeschrieben hat (vor 1.8.0 / 1.28.0)
  await p.evaluate(k => { const m = JSON.parse(localStorage.getItem(k)); m.ziel = 'weg'; delete m.stand.asbest; localStorage.setItem(k, JSON.stringify(m)); }, SK); await p.goto(F); await da.fotos(p); assert.equal((await merk(p)).ziel, ''); assert.equal(await p.locator('#sichern').isVisible(), false);
  await sichernAuf(); assert.equal(await box.textContent(), 'Ob bei Asbest alles gesichert ist, weiß die App hier noch nicht.Asbest einmal öffnen›'); await box.locator('button').click(); await p.waitForURL('**/asbestkit/'); await da.asbest(p); assert.equal((await merk(p)).stand.asbest.n, 4);
  // vor 1.28.0 gesichert (ohne Fingerabdruck): zählt als ungesichert, die App sagt es auch
  await p.evaluate(k => { const o = JSON.parse(localStorage.getItem(k)); o.gesichert = new Date().toISOString(); delete o.gesichertS; localStorage.setItem(k, JSON.stringify(o)); }, VK); await p.reload(); await da.asbest(p); assert.match(await p.locator('#volkinfo').textContent(), /bitte einmal neu sichern/); assert.equal((await offen('asbest')).length, 4);
  // an LabelKit übergeben zählt als gesichert, aber nur, wenn alles in der Datei steht: eine Einheit ohne Stufe fehlt dort
  await p.evaluate(k => { const o = JSON.parse(localStorage.getItem(k)); delete o.gesichert; o.e[0].p = 'A'; o.e = o.e.slice(0, 1); localStorage.setItem(k, JSON.stringify(o)); }, VK); await p.reload(); await da.asbest(p); assert.equal((await offen('asbest')).length, 4);
  await zip('#volabelkit'); await p.locator('#volkinfo', {hasText: 'Zuletzt übergeben'}).waitFor(); await p.reload(); await da.asbest(p); assert.equal((await offen('asbest')).length, 3); await einheit('EG Diele'); await zip('#volabelkit'); await p.waitForTimeout(100); await p.reload(); await da.asbest(p); assert.equal((await offen('asbest')).length, 4);
  // App geht in den Hintergrund (Kamera, Home): Stand steht da, auch ohne Umschalten
  await p.goto(F); await da.fotos(p); await fotoDazu(p); await p.evaluate(() => { Object.defineProperty(document, 'hidden', {configurable: true, value: true}); document.dispatchEvent(new Event('visibilitychange')); }); assert.ok((await offen('fotos')).some(([, was]) => was === '2 Fotos'));
  await c.close();
}

(async () => {
  const server = await starte(), U = `http://localhost:${server.address().port}`, browser = await playwright[name].launch();
  try {
    assert.equal(JSON.parse(fs.readFileSync(path.join(HIER, HIER === FOTOS ? 'vorort.webmanifest' : 'manifest.webmanifest'), 'utf8')).scope, '/', 'ohne gemeinsamen Bereich zeigt die App nach dem Wechsel eine Adressleiste');
    if (FOTOS) await fotosAllein(browser, U);
    if (FOTOS && ASBEST) await gemeinsam(browser, U);
    if (FOTOS && ASBEST) await beide(U, server);
    assert.deepEqual(errors, []);
    console.log(`umschalter-browser (${name}): OK – ${FOTOS && ASBEST ? 'beide Apps' : 'nur diese App, die andere liegt nicht daneben'}`);
  } finally { await browser.close(); server.closeAllConnections(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
