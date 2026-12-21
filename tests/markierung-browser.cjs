// FotoKit 2.12.0 / Vor Ort 1.3.0 – Markieren im Foto, Ende zu Ende: node tests/markierung-browser.cjs [chromium]
// Handy: Foto antippen → Vollbild; tippen = Kreis, ziehen = Pfeil, umfahren = Oval, „Letzte weg“, zweiter Finger zählt nicht, bleibt nach dem Neuladen.
// ZIP: Fotos byte-gleich, Markierung nur in fotokit-handy.json. FotoKit: auf Kachel, Fotokarte und Vollbild, je Foto ausblendbar, beim Umbenennen
// dabei, in Bilddokumentation und ZIP für die KI eingezeichnet (auch bei EXIF-gedrehtem und in FotoKit gedrehtem Foto), Dateien unverändert;
// spätere Markierung kommt beim erneuten Einlesen dazu, eine ältere ZIP ersetzt sie nicht. Nur erfundene Werte.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const playwright = require('playwright'), ui = require('./fk-ui.cjs');
const browserName = process.argv[2] || 'chromium', root = path.join(__dirname, '..'), A = '99.9001 Musterstraße Teststadt Abc';
const SHOTS = process.env.SHOTS, FOTOS = process.env.FOTOS ? process.env.FOTOS.split(',') : [];
let browser, server;
/** Zugriff auf den Stand der App für die Prüfungen (sie läuft in einer eigenen Funktion) */
const hook = s => { const t = 'async function doPdf(meta)'; assert.ok(s.includes(t)); return s.replace(t, 'Object.assign(window, { hideBanner, S, P, dokuInhalt, markFormen, markZeigen, markSetzen });\n' + t); };
const shot = async (page, name) => { if (SHOTS){ await page.waitForTimeout(300); await page.screenshot({ path: path.join(SHOTS, name) }); } };
/** EXIF-Drehung 6 (hochkant gehaltenes Handy) in eine JPEG einsetzen */
const hochkant = b => { const t = Buffer.from('45786966 0000 4d4d002a00000008 0001 0112 0003 00000001 00060000 00000000'.replace(/ /g, ''), 'hex'), k = Buffer.from([0xff, 0xe1, 0, 0]); k.writeUInt16BE(t.length + 2, 2); return Buffer.concat([b.subarray(0, 2), k, t, b.subarray(2)]); };
const zipInhalt = zip => { const o = new Map(); for (let p = 0; zip.readUInt32LE(p) === 0x04034b50;){ const n = zip.readUInt32LE(p + 18), nl = zip.readUInt16LE(p + 26), x = zip.readUInt16LE(p + 28); o.set(zip.toString('utf8', p + 30, p + 30 + nl), zip.subarray(p + 30 + nl + x, p + 30 + nl + x + n)); p += 30 + nl + x + n; } return o; };
/** JPEG im Browser öffnen: Maße und ob an den Stellen (Anteile) Rot liegt */
const rotAn = (page, buf, stellen) => page.evaluate(async ([d, st]) => {
  const b = await createImageBitmap(new Blob([new Uint8Array(d)], { type: 'image/jpeg' })), c = document.createElement('canvas'); c.width = b.width; c.height = b.height;
  const g = c.getContext('2d'); g.drawImage(b, 0, 0); const px = g.getImageData(0, 0, b.width, b.height).data;
  const rot = i => px[i] > 170 && px[i + 1] < 95 && px[i + 2] < 95;
  let n = 0; for (let i = 0; i < px.length; i += 4) if (rot(i)) n++;
  return { w: b.width, h: b.height, n, an: st.map(([x, y]) => rot(4 * (Math.min(b.height - 1, Math.round(y * b.height)) * b.width + Math.min(b.width - 1, Math.round(x * b.width))))) };
}, [[...buf], stellen]);
(async () => {
  server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(f.endsWith('index.html') ? Buffer.from(hook(fs.readFileSync(f, 'utf8'))) : fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const basis = `http://127.0.0.1:${server.address().port}/`, errors = [];
  browser = await playwright[browserName].launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
  const beobachten = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); };

  /* ---------- Handy ---------- */
  const handy = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: browserName === 'chromium', hasTouch: true, acceptDownloads: true });
  const h = await handy.newPage(); beobachten(h);
  await h.goto(basis + 'vorort.html');
  const jpeg = i => FOTOS[i] ? fs.readFileSync(FOTOS[i]) : h.evaluate(async i => {
    const c = document.createElement('canvas'); c.width = 800; c.height = 600; const g = c.getContext('2d');
    g.fillStyle = ['#8a9aa5', '#5d6f7c', '#b9c4cc'][i]; g.fillRect(0, 0, 800, 600); g.fillStyle = '#2b3a44'; g.fillRect(0, 0, 300 + i, 200);
    return [...new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .95))).arrayBuffer())];
  }, i).then(a => Buffer.from(a));
  const bilder = [await jpeg(0), hochkant(await jpeg(1)), await jpeg(2)];
  await h.locator('#projekt').click(); await h.locator('#nr').fill('99.9001'); await h.locator('#nrOkKnopf').click(); await h.locator('#projektBlatt').waitFor({ state: 'hidden' });
  const cdp = browserName === 'chromium' ? await handy.newCDPSession(h) : null;
  /** Fingerbewegung über das große Foto; Punkte als Anteile des gezeigten Fotos */
  const finger = async (punkte, zweiter) => {
    const o = await h.evaluate(() => { const r = document.getElementById('buehne').getBoundingClientRect(), b = document.getElementById('markBild'), k = Math.min(r.width / b.naturalWidth, r.height / b.naturalHeight), w = b.naturalWidth * k, h = b.naturalHeight * k; return { x: r.left + (r.width - w) / 2, y: r.top + (r.height - h) / 2, w, h }; });
    const p = punkte.map(([x, y]) => ({ x: o.x + x * o.w, y: o.y + y * o.h }));
    if (!cdp){ await h.mouse.move(p[0].x, p[0].y); await h.mouse.down(); for (const q of p.slice(1)) await h.mouse.move(q.x, q.y, { steps: 6 }); await h.mouse.up(); return; }
    const t = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map((q, id) => ({ ...q, id })) });
    await t('touchStart', [p[0]]);
    for (let i = 1; i < p.length; i++) for (let s = 1; s <= 6; s++) await t('touchMove', [{ x: p[i - 1].x + (p[i].x - p[i - 1].x) * s / 6, y: p[i - 1].y + (p[i].y - p[i - 1].y) * s / 6 }]);
    if (zweiter) await t('touchStart', [p[p.length - 1], { x: p[0].x + 40, y: p[0].y + 40 }]);
    if (finger.halt) await finger.halt();
    await t('touchEnd', []);
  };
  const runde = (x, y, rx, ry) => Array.from({ length: 13 }, (_, i) => [x + rx * Math.cos(i / 12 * 2 * Math.PI), y + ry * Math.sin(i / 12 * 2 * Math.PI)]);
  const marken = i => h.evaluate(i => JSON.parse(JSON.stringify(V.fotos[i].markierung || [])), i);
  const nah = (a, b, t = .03) => assert.ok(Math.abs(a - b) < t, `${a} ≈ ${b}`);
  const aufnehmen = async (b, i) => { await h.setInputFiles('#kamera', { name: 'image.jpg', mimeType: 'image/jpeg', buffer: b }); await h.waitForFunction(n => V.fotos.length === n && !document.getElementById('blatt').hidden && document.getElementById('blattBild').naturalWidth > 0 && !document.getElementById('markAuf').hidden, i); };

  await aufnehmen(bilder[0], 1);
  assert.equal(await h.locator('#markT').textContent(), 'Markieren');
  await h.locator('#blattBild').tap({ position: { x: 60, y: 60 } });   // aufs Foto tippen genügt
  await h.locator('#mark').waitFor();
  assert.equal(await h.locator('#markWeg').isDisabled(), true);
  await finger([[.5, .5]]);
  let m = await marken(0); assert.equal(m.length, 1); assert.equal(m[0].art, 'oval'); nah(m[0].x, .5); nah(m[0].y, .5); const [bw, bh] = await h.evaluate(() => bildMasse()); nah(m[0].rx * bw / Math.min(bw, bh), m[0].ry * bh / Math.min(bw, bh), .005);   // Kreis, nicht verzerrt
  if (cdp) finger.halt = async () => { finger.halt = null; assert.equal(await h.locator('#lupe').isVisible(), true, 'Lupe beim Ziehen'); await shot(h, '2-ziehen-lupe.png'); };
  await finger([[.8, .85], [.55, .3]]);
  m = await marken(0); assert.equal(m.length, 2); assert.equal(m[1].art, 'pfeil'); nah(m[1].x1, .8); nah(m[1].x2, .55); nah(m[1].y2, .3);
  assert.equal(await h.locator('#lupe').isVisible(), false);
  await finger(runde(.25, .4, .15, .2));
  m = await marken(0); assert.equal(m.length, 3); assert.equal(m[2].art, 'oval'); nah(m[2].x, .25); nah(m[2].rx, .15); nah(m[2].ry, .2);
  if (cdp){ await finger([[.2, .2], [.4, .4]], true); assert.equal((await marken(0)).length, 3, 'zweiter Finger: keine Markierung'); }
  await h.locator('#markWeg').tap(); await h.locator('#markWeg').tap();
  assert.deepEqual((await marken(0)).map(x => x.art), ['oval'], '„Letzte weg“ nimmt eine nach der anderen');
  await finger([[.8, .85], [.55, .3]]);
  await shot(h, '1-markieren.png');
  await h.locator('#markOk').tap();   // direkt nach dem Ziehen
  await h.locator('#mark').waitFor({ state: 'hidden' });
  assert.equal(await h.locator('#blatt').isVisible(), true, 'zurück beim Beschreiben');
  assert.equal(await h.locator('#markT').textContent(), 'Markiert');
  assert.equal(await h.locator('#blattMk path').count(), 4);
  await h.locator('#fText').click(); await h.locator('#fText').pressSequentially('Decke verrußt');
  await shot(h, '3-beschreiben.png');
  await h.locator('#fertig').click();
  // hochkant aufgenommen (EXIF 6): Stellen gelten für das aufrecht gezeigte Foto
  await aufnehmen(bilder[1], 2);
  await h.locator('#markAuf').tap(); await h.locator('#mark').waitFor();
  assert.deepEqual(await h.evaluate(() => { const b = document.getElementById('markBild'); return b.naturalWidth < b.naturalHeight; }), true);
  await finger([[.7, .8], [.2, .15]]);
  await h.keyboard.press('Escape'); await h.locator('#mark').waitFor({ state: 'hidden' });
  assert.equal(await h.locator('#blatt').isVisible(), true, 'Escape schließt nur das große Foto');
  await h.locator('#fertig').click();
  await aufnehmen(bilder[2], 3); await h.locator('#fertig').click();
  assert.equal(await h.locator('#liste .bild u').count(), 2, 'Liste zeigt, welche Fotos markiert sind');
  await h.reload(); await h.waitForFunction(() => document.querySelectorAll('#liste .zeile').length === 3);
  assert.deepEqual((await marken(0)).map(x => x.art), ['oval', 'pfeil'], 'nach dem Neuladen noch da');
  const alsZip = async () => {
    await h.locator('#zipAuf').click(); await h.locator('#sichern').waitFor(); await h.waitForFunction(() => !document.getElementById('laden').disabled);
    const [dl] = await Promise.all([h.waitForEvent('download'), h.locator('#laden').click()]);
    const b = fs.readFileSync(await dl.path()); await h.locator('#sichernZu').click(); return b;
  };
  const zip = await alsZip(), inhalt = zipInhalt(zip), j = JSON.parse(inhalt.get('fotokit-handy.json').toString('utf8'));
  assert.equal(j.fassung, 1); assert.deepEqual(j.fotos.map(f => f.markierung.map(x => x.art)), [['oval', 'pfeil'], ['pfeil'], []]);
  j.fotos.forEach((f, i) => assert.ok(inhalt.get(f.datei).equals(bilder[i]), 'Foto in der ZIP unverändert'));
  assert.equal(await h.locator('#zipAuf').evaluate(b => b.classList.contains('offen')), false, 'gesichert');
  // später am Handy: Foto 3 markiert, bei Foto 1 alles weggenommen → wieder ungesichert, neue ZIP
  await h.evaluate(() => { V.fotos[2].markierung = [{ art: 'oval', x: .5, y: .5, rx: .1, ry: .1 }]; V.fotos[0].markierung = []; sichere(); zeichne(); });
  assert.equal(await h.locator('#zipAuf').evaluate(b => b.classList.contains('offen')), true, 'neue Markierung = noch nicht gesichert');
  const zip2 = await alsZip();
  /** dieselbe ZIP mit geänderter Austauschdatei neu gepackt */
  const neuePackung = (zip, aendere) => {
    const teile = [], zentral = []; let ofs = 0; const crc = require('node:zlib').crc32;
    for (const [name, alt] of zipInhalt(zip)){
      let d = alt; if (name === 'fotokit-handy.json'){ const x = JSON.parse(alt.toString('utf8')); aendere(x); d = Buffer.from(JSON.stringify(x)); }
      const nm = Buffer.from(name), l = Buffer.alloc(30), z = Buffer.alloc(46);
      l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(0x0800, 6); l.writeUInt32LE(crc(d), 14); l.writeUInt32LE(d.length, 18); l.writeUInt32LE(d.length, 22); l.writeUInt16LE(nm.length, 26);
      z.writeUInt32LE(0x02014b50, 0); z.writeUInt16LE(20, 4); z.writeUInt16LE(20, 6); z.writeUInt16LE(0x0800, 8); z.writeUInt32LE(crc(d), 16); z.writeUInt32LE(d.length, 20); z.writeUInt32LE(d.length, 24); z.writeUInt16LE(nm.length, 28); z.writeUInt32LE(ofs, 42);
      teile.push(l, nm, d); zentral.push(z, nm); ofs += 30 + nm.length + d.length;
    }
    const cd = Buffer.concat(zentral), e = Buffer.alloc(22), n = zentral.length / 2; e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(n, 8); e.writeUInt16LE(n, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(ofs, 16);
    return Buffer.concat([...teile, cd, e]);
  };

  /* ---------- FotoKit ---------- */
  const pc = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1, acceptDownloads: true });
  const page = await pc.newPage(); beobachten(page); page.on('dialog', d => d.accept());
  await page.goto(basis + 'index.html');
  const canWrite = await page.evaluate(async () => { try{ const d = await navigator.storage.getDirectory(), x = await d.getFileHandle('probe', { create: true }); if (!('showDirectoryPicker' in window) || !x.createWritable) return false; const w = await x.createWritable(); await w.write('t'); await w.close(); return true; }catch{ return false; } });
  if (!canWrite){ console.log(`SKIP FotoKit-Teil (${browserName}): kein schreibbarer Ordnerzugriff`); assert.deepEqual(errors, []); await browser.close(); server.close(); return; }
  await page.evaluate(async a => {
    const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(a, { create: true }), d = await p.getDirectoryHandle('Fotos', { create: true });
    const c = document.createElement('canvas'); c.width = 80; c.height = 60; c.getContext('2d').fillRect(0, 0, 80, 60);
    const w = await (await d.getFileHandle('IMG_0001.jpg', { create: true })).createWritable(); await w.write(await new Promise(r => c.toBlob(r, 'image/jpeg'))); await w.close();
    window.showDirectoryPicker = async () => p;
  }, A);
  await ui.oeffnen(page);
  await page.waitForFunction(() => !document.body.inert && document.querySelectorAll('#list .row').length === 1);
  const einlesen = async (buffer, erwartet) => {
    await page.click('#btnMehr');
    const [ch] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#mosaikMehrPop #mehrHandy').click()]);
    await ch.setFiles({ name: 'x.zip', mimeType: 'application/zip', buffer });
    await page.locator('#dlgHandy').waitFor(); const t = await page.locator('#dlgHandy').textContent();
    if (erwartet) await shot(page, erwartet);
    await page.evaluate(() => hideBanner());
    await page.locator('#hzLos').click();
    await page.waitForFunction(() => /eingelesen in|schon da/.test(document.getElementById('banner').textContent) && !document.body.inert, null, { timeout: 15000 });
    return [t, await page.locator('#banner').textContent()];
  };
  let [dlg, ban] = await einlesen(zip, '4-einlesen.png');
  assert.equal((dlg.match(/markiert/g) || []).length, 2); assert.match(ban, /✓ 3 Fotos vom Handy eingelesen .* 2 Fotos mit Markierung\./);
  await page.waitForFunction(() => document.querySelectorAll('#list .row').length === 4 && document.querySelectorAll('#list .thumb svg.mk').length === 2);
  const namen = j.fotos.map(f => f.datei.slice(6)), idx = i => page.evaluate(n => S.view.findIndex(it => it.name.endsWith('/' + n)), namen[i]);
  const projektdatei = () => page.evaluate(async a => { const d = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle(a)).getDirectoryHandle('_Spektron')).getDirectoryHandle('FotoKit'); return JSON.parse(await (await (await d.getFileHandle('_Bildumbenenner.json')).getFile()).text()); }, A);
  const bis = async (f, was) => { const t0 = Date.now(); let o; while (Date.now() - t0 < 10000){ try{ o = await projektdatei(); if (f(o)) return o; }catch{} await page.waitForTimeout(100); } assert.fail('Projektdatei: ' + was + ' ' + JSON.stringify(o && o.bilder)); };
  const eintrag = (o, i) => (Object.entries(o.bilder).find(([k]) => k.endsWith('/' + namen[i])) || [])[1];
  let o = await bis(o => eintrag(o, 1) && eintrag(o, 1).markierung, 'Markierung gespeichert');
  assert.deepEqual(eintrag(o, 0).markierung.formen, j.fotos[0].markierung); assert.equal(eintrag(o, 0).markierung.stand, j.erstellt);
  assert.deepEqual(eintrag(o, 2).markierung, { formen: [], stand: j.erstellt }, 'ohne Markierung: Zeitstempel gemerkt (Codex #104)');
  // Fotokarte und Vollbild: Zeichnung liegt genau auf dem Foto
  const deckt = async (bild, box) => page.evaluate(([b, x]) => { const i = document.querySelector(b).getBoundingClientRect(), s = document.querySelector(x + ' svg.mk').getBoundingClientRect(); return Math.max(Math.abs(i.left - s.left), Math.abs(i.top - s.top), Math.abs(i.width - s.width), Math.abs(i.height - s.height)); }, [bild, box]);
  await ui.foto(page, await idx(0));
  await page.waitForFunction(() => document.querySelector('#pvImgWrap svg.mk'));
  assert.ok(await deckt('#pvImg', '#pvImgWrap') < 2);
  assert.equal(await page.locator('#pvMark').getAttribute('aria-pressed'), 'true');
  await shot(page, '5-fotokit.png');
  await ui.foto(page, 0); assert.equal(await page.locator('#pvMark').isVisible(), false, 'ohne Markierung kein Knopf'); assert.equal(await page.locator('#pvImgWrap svg.mk').count(), 0);
  await ui.foto(page, await idx(0));
  await page.locator('#pvRotR').click(); await page.waitForFunction(() => /rotate\(90deg\)/.test((document.querySelector('#pvImgWrap svg.mk') || { style: {} }).style.transform || ''));
  assert.ok(await deckt('#pvImg', '#pvImgWrap') < 2, 'dreht sich mit');
  assert.match(await page.locator('#list .row').nth(await idx(0)).locator('svg.mk').evaluate(e => e.style.transform), /rotate\(90deg\)/);
  await page.locator('#pvImg').dblclick().catch(() => {}); if (!(await page.locator('#lightbox.show').count())) await page.locator('#list .row').nth(await idx(0)).dblclick();
  await page.waitForFunction(() => document.querySelector('#lightbox.show #lbRahmen svg.mk'));
  assert.ok(await deckt('#lbImg', '#lbRahmen') < 3);
  await shot(page, '6-vollbild.png');
  await page.locator('#lbMark').uncheck();
  assert.equal(await page.locator('svg.mk').evaluateAll(l => l.filter(e => e.closest('#lbRahmen')).length), 0);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#pvImgWrap svg.mk').count(), 0); assert.equal(await page.locator('#pvMark').getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('#list .thumb svg.mk').count(), 1);
  o = await bis(o => eintrag(o, 0).markierung.aus === true, 'ausgeblendet'); assert.equal(eintrag(o, 0).markierung.formen.length, 2, 'nichts gelöscht');
  await page.locator('#pvMark').click(); await bis(o => !eintrag(o, 0).markierung.aus, 'wieder eingeblendet');
  assert.equal(await page.locator('#list .thumb svg.mk').count(), 2);

  // Bilddokumentation: im PDF eingezeichnet
  const ordner = () => page.evaluate(async a => { const d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle(a)).getDirectoryHandle('Fotos'), out = []; const lies = async (h, p) => { for await (const x of h.values()) if (x.kind === 'directory') await lies(x, p + x.name + '/'); else out.push([p + x.name, [...new Uint8Array(await (await x.getFile()).arrayBuffer())]]); }; await lies(d, ''); return out; }, A);
  const dokus = new Set();
  const pdf = async () => {
    await page.evaluate(() => hideBanner());
    await page.click('#btnPdf'); await page.locator('#zOk').waitFor();
    for (const id of ['m_objekt', 'm_ereignis']) if (await page.locator('#' + id).count() && !(await page.locator('#' + id).inputValue())) await page.locator('#' + id).fill('Test');
    if (await page.locator('#zOnly').count() && await page.locator('#zOnly').isChecked()){ await page.locator('#pEinst summary').click(); await page.locator('#zOnly').uncheck(); }
    await page.locator('#zOk').click();
    const t0 = Date.now(); let neu;
    while (!neu && Date.now() - t0 < 25000){
      await page.waitForTimeout(250);
      const ja = page.locator('#dialog button', { hasText: /Trotzdem|Weiter|Ohne/ }); if (await ja.count() && await ja.first().isVisible()) await ja.first().click();
      neu = (await ordner()).find(([n, b]) => /Bilddokumentation.*\.pdf$/.test(n) && !dokus.has(n) && Buffer.from(b).includes('%%EOF'));
    }
    assert.ok(neu, 'PDF erstellt: ' + await page.locator('body').innerText().then(t => t.slice(0, 600))); dokus.add(neu[0]);
    const b = Buffer.from(neu[1]), s = b.toString('latin1'), l = [];
    for (const x of s.matchAll(/<<[^]*?>>\s*stream\r?\n/g)) if (/\/DCTDecode/.test(x[0])){ const n = +/\/Length (\d+)/.exec(x[0].slice(x[0].lastIndexOf('<<')))[1]; l.push(b.subarray(x.index + x[0].length, x.index + x[0].length + n)); }
    if (SHOTS) fs.writeFileSync(path.join(SHOTS, `doku-${dokus.size}.pdf`), b);
    return l;
  };
  /* Stellen im Foto → im gedrehten Bild (90° im Uhrzeigersinn: x' = 1 − y, y' = x) */
  const mitte = p => [(p.x1 + p.x2) / 2, (p.y1 + p.y2) / 2], [P1, P2] = [mitte(j.fotos[0].markierung[1]), mitte(j.fotos[1].markierung[0])], dreh = ([x, y]) => [1 - y, x];
  let b = await pdf(); assert.equal(b.length, 4, 'vier Fotos im PDF');
  const erg = []; for (const x of b) erg.push(x);
  const reihe = await page.evaluate(() => S.view.map(it => it.name)), an = i => erg[reihe.findIndex(n => n.endsWith('/' + namen[i]))];
  let r = await rotAn(page, an(0), [dreh(P1), P1]); assert.ok(r.h > r.w, 'gedreht'); assert.equal(r.an[0], true, 'Pfeil dreht sich mit');
  r = await rotAn(page, an(1), [P2]); assert.ok(r.h > r.w); assert.deepEqual(r.an, [true], 'hochkant: Pfeil an der richtigen Stelle');
  if (!FOTOS.length) assert.equal((await rotAn(page, an(2), [])).n, 0, 'ohne Markierung kein Rot');
  // ausblenden → Hinweis „nicht aktuell“, neues PDF ohne Rot
  const vorher = await page.evaluate(() => dokuInhalt(P.data));
  await ui.foto(page, await idx(1)); await page.locator('#pvMark').click();
  assert.notEqual(await page.evaluate(() => dokuInhalt(P.data)), vorher, 'Ausblenden zählt als Änderung der Bilddokumentation');
  erg.length = 0; erg.push(...await pdf());
  if (!FOTOS.length) assert.equal((await rotAn(page, an(1), [])).n, 0, 'ausgeblendet: nicht im PDF');
  // ZIP für die KI: eingezeichnet, Rest unverändert
  await ui.mehr(page, 'mehrZip'); await page.locator('#zOk').waitFor(); if (await page.locator('#zOnly').count()) await page.locator('#zOnly').uncheck(); if (await page.locator('#zShrink').count()) await page.locator('#zShrink').uncheck();
  await page.evaluate(async a => { const d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle(a)).getDirectoryHandle('Fotos'); window.showSaveFilePicker = async o => d.getFileHandle(o.suggestedName, { create: true }); }, A);
  await page.locator('#zOk').click();
  await page.waitForFunction(() => /ZIP gespeichert/.test(document.getElementById('banner').textContent), null, { timeout: 30000 });
  const ki = Buffer.from((await ordner()).find(([n]) => n.endsWith('.zip'))[1]);
  const kiI = zipInhalt(ki), kiBilder = [...kiI].filter(([n]) => /\.jpe?g$/i.test(n));
  assert.equal(kiBilder.length, 4);
  const k0 = kiBilder.find(([n]) => n.endsWith('/' + namen[0])); assert.equal((await rotAn(page, k0[1], [dreh(P1)])).an[0], true, 'Markierung in der KI-ZIP');
  assert.ok(kiBilder.some(([, d]) => d.equals(bilder[1])) && kiBilder.some(([, d]) => d.equals(bilder[2])), 'ohne sichtbare Markierung Originalbytes');
  assert.equal([...kiI].filter(([n]) => /\.txt$/i.test(n)).map(([, d]) => d.toString('utf8')).join('').match(/Markierung: +rote/g).length, 1);
  // Fotodateien im Projekt sind unverändert
  let dateien = await ordner(); namen.forEach((n, i) => assert.ok(Buffer.from(dateien.find(([p]) => p.endsWith('/' + n))[1]).equals(bilder[i]), 'Originalbytes im Projekt'));

  // eine noch ältere ZIP mit Markierung bei Foto 3 kommt nach der ohne: ändert nichts (Codex #104)
  await page.evaluate(() => hideBanner());
  const stand = () => page.evaluate(l => l.map(n => { const it = S.items.find(x => x.name.endsWith('/' + n)); return [markFormen(it).length, markZeigen(it).length]; }), namen);
  const kreise = n => Array.from({ length: n }, () => ({ art: 'oval', x: .3, y: .3, rx: .1, ry: .1 })), zeit = ms => new Date(Date.parse(j.erstellt) + ms).toISOString();
  await einlesen(neuePackung(zip, x => { x.erstellt = zeit(-60000); x.fotos[2].markierung = kreise(1); }));
  assert.deepEqual(await stand(), [[2, 2], [1, 0], [0, 0]], 'ältere ZIP holt keine weggenommene Markierung zurück');
  // jüngere ZIP: Foto 3 bekommt seine Markierung, Foto 1 verliert sie; danach die ältere ZIP → ändert nichts
  await page.evaluate(() => hideBanner());
  [dlg, ban] = await einlesen(zip2); assert.match(dlg, /neue Markierungen übernommen/); assert.match(ban, /schon da.* 1 Foto mit Markierung\./);
  assert.deepEqual(await stand(), [[0, 0], [1, 0], [1, 1]], 'Foto 2 bleibt ausgeblendet');
  await einlesen(zip); assert.deepEqual(await stand(), [[0, 0], [1, 0], [1, 1]], 'ältere ZIP ersetzt nichts');
  // jüngste ZIP mit unveränderter Markierung, danach eine von dazwischen mit anderer: die jüngste gilt weiter
  const j2 = JSON.parse(zipInhalt(zip2).get('fotokit-handy.json').toString('utf8')), zeit2 = ms => new Date(Date.parse(j2.erstellt) + ms).toISOString();
  [, ban] = await einlesen(neuePackung(zip2, x => { x.erstellt = zeit2(120000); })); assert.doesNotMatch(ban, /mit Markierung/, 'nichts Neues gemeldet');
  await einlesen(neuePackung(zip2, x => { x.erstellt = zeit2(60000); x.fotos[2].markierung = kreise(3); }));
  assert.deepEqual(await stand(), [[0, 0], [1, 0], [1, 1]], 'ZIP von dazwischen ersetzt nichts');
  // Umbenennen (nur Fotos direkt in „Fotos“, darum hier das vorhandene Foto markiert): Markierung wandert mit; Neuladen: noch da
  await bis(o => eintrag(o, 2).markierung && !eintrag(o, 0).markierung.formen.length, 'neuer Stand gespeichert');
  await ui.foto(page, 0); await page.evaluate(() => markSetzen(S.view[0], { formen: [{ art: 'oval', x: .5, y: .5, rx: .2, ry: .2 }], stand: '' })); await page.locator('#fDesc').fill('Wand Nord'); await page.locator('#fDesc').press('Tab');
  await ui.mehr(page, 'mehrUmbenennen'); await page.locator('#dialog button', { hasText: /ausführen/ }).click();
  await page.waitForFunction(() => S.items.some(it => /Wand.Nord/.test(it.name)) && !document.body.inert && !S.busy, null, { timeout: 15000 });
  const wand = () => page.evaluate(() => { const it = S.items.find(x => /Wand.Nord/.test(x.name)); return markZeigen(it).length; });
  assert.equal(await wand(), 1, 'nach dem Umbenennen noch markiert');
  await bis(o => Object.entries(o.bilder).some(([n, v]) => /Wand.Nord/.test(n) && v.markierung), 'unter neuem Namen gespeichert');
  await page.reload(); await page.evaluate(async a => { const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(a); window.showDirectoryPicker = async () => p; }, A);
  await ui.oeffnen(page); await page.waitForFunction(() => !document.body.inert && document.querySelectorAll('#list .thumb svg.mk').length === 2);
  assert.equal(await wand(), 1); assert.deepEqual(await stand(), [[0, 0], [1, 0], [1, 1]], 'nach dem Neuladen wie vorher');
  assert.deepEqual(errors, []);
  console.log(`OK Markierung (${browserName}): Handy → ZIP → FotoKit → PDF/ZIP`);
  await browser.close(); server.close();
})().catch(async e => { console.error(e); if (browser) await browser.close(); if (server) server.close(); process.exit(1); });
