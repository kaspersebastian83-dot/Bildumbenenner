// FotoKit 2.7.2 – Fehlersuche Dezember 2026, Lauf 1 (Feld und Proben), im echten Browser: node tests/termin-nah-browser.cjs [chromium]
// F1 (Entscheidung 1): Datum im Ordnernamen passt zu keinem Termin, ein vorhandener Termin liegt aber höchstens 3 Tage daneben
//    (TERMIN_NAH_TAGE) → zuerst „Termin 2 war am 27.11.2026 – gehören die Fotos dazu?“ mit „Ja, Termin 2“ (vorn, hervorgehoben),
//    danach „Neuen Termin am 28.11.2026 anlegen“. „Ja, Termin 2“ ordnet nur zu – _Projekt.json bleibt byte-gleich, kein t3.
//    Mehrere nahe Termine: je einer ein Knopf, der nächste zuerst. „Neuen Termin … anlegen“ legt an wie bisher (t3, Zähler 3).
//    Kein Termin in der Nähe (23.11. bei 18.11./27.11.) → genau wie bisher „Neuer Ortstermin am …? … Anlegen“.
// F8 (Entscheidung 6): Foto von Termin 2 einer Probe mit Probenahmedatum von Termin 1 zugeordnet → ruhiger Hinweis auf der Kachel
//    „P2 ist vom 18.11.2026 (Termin 1), das Foto gehört zu Termin 2“; beide Schreibweisen des Datums (JJJJ-MM-TT, T.M.JJJJ). Kein
//    Hinweis bei passendem Termin, bei einem Datum ohne Termin, bei einem Foto ohne Termin, bei „Weg“ und bei nur einem Termin.
//    Nichts davon landet in der Projektdatei.
// Erfundene Projekte im privaten Dateisystem des Browsers (OPFS), keine echten Daten. LabelKit-Datei wird nur gelesen.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const playwright = require('playwright');
const browserName = process.argv[2] || 'chromium';
const root = path.join(__dirname, '..');
const A = '26.9999 Musterstraße Musterstadt Dr.Ka', B = '26.9998 Nebenweg Musterstadt Ric', C = '26.9997 Einweg Musterstadt Ben', D = '26.9996 Jahresweg Musterstadt Nad', E = '26.9995 Dateiweg Musterstadt Ste';
const PJ = (ortstermin, weitere) => ({ format: 'mosaik-projekt', version: 1, hinweis: 'Gemeinsame Projektdaten', objekt: 'EFH, Musterstraße 1', ortstermin,
  ...(weitere ? { weitereOrtstermine: weitere.map((datum, i) => ({ id: 't' + (i + 2), datum, bezeichnung: '', wer: '' })), ortsterminZaehler: weitere.length + 1 } : {}) });
const LK = (nr, proben, sonst = {}) => ({ version: '5.7.2', projekt: { nr }, probenStartNr: 1, proben, chloridProben: [], asbestProben: [], sonstigeProben: [], ...sonst });
let browser, server;
(async () => {
  server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' });
    res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  browser = await playwright[browserName].launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('willkommen-gelesen', '1'); } catch (_) {}
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(sessionStorage.getItem('testProjekt'));
  });
  const errors = [];
  const seite = async projekt => {
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(projekt + ': ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(projekt + ': ' + m.text()); });
    page.on('dialog', d => { errors.push('natives Dialogfenster: ' + d.message()); d.dismiss(); });
    await page.addInitScript(n => sessionStorage.setItem('testProjekt', n), projekt);
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
    return page;
  };
  const erste = await seite(A);
  const canWrite = await erste.evaluate(async () => {
    try { const d = await navigator.storage.getDirectory(), h = await d.getFileHandle('probe', { create: true });
      if (!h.createWritable) return false; const w = await h.createWritable(); await w.write('test'); await w.close(); await d.removeEntry('probe'); return true;
    } catch { return false; }
  });
  if (!canWrite) { console.log(`SKIP (${browserName}): kein schreibbarer Ordnerzugriff`); await browser.close(); server.close(); return; }

  // ---------- Erfundene Projekte ----------
  // A: Termine 18.11. und 27.11.; Ordner 28.11. (Tippfehler/Kopierdatum, 1 Tag neben Termin 2), 27.11. (passt), 23.11. (4 bzw. 5 Tage daneben)
  // B: Termine 25.11. und 27.11.; Ordner 28.11. → beide nah (3 bzw. 1 Tag), Termin 2 zuerst
  // C: ein Termin; Probe mit anderem Datum → nie ein Hinweis
  // D: Termine 18.08. (Erstbegehung) und 30.12.2026 (Nachbeprobung); „Bilder Stefan“ ohne Datum im Namen, Aufnahmedatum (EXIF) 20.08.
  //    → nah an Termin 1; „fotos Ka 02.01“ (Fotos vom 30.12.2026, Ordner ohne Jahr) → 02.01.2027, nah an Termin 2 (nicht 02.01.2026)
  await erste.evaluate(async ([A, B, C, D, E, pjA, pjB, pjC, pjD, lkA, lkC]) => {
    const r = await navigator.storage.getDirectory();
    for await (const [n] of r.entries()) await r.removeEntry(n, { recursive: true });
    const sub = async (d, ...ns) => { for (const n of ns) d = await d.getDirectoryHandle(n, { create: true }); return d; };
    const put = async (d, n, x) => { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(x); await w.close(); };
    const jpg = async i => { const c = document.createElement('canvas'); c.width = 40 + i; c.height = 30; const g = c.getContext('2d'); g.fillStyle = `hsl(${i * 47},70%,50%)`; g.fillRect(0, 0, c.width, c.height); return new Promise(res => c.toBlob(res, 'image/jpeg')); };
    let i = 0;
    const projekt = async (name, pj, lk, nr, ordner) => {
      const p = await sub(r, name);
      await put(await sub(p, '_Spektron'), '_Projekt.json', JSON.stringify(pj, null, 2) + '\n');
      if (lk) await put(await sub(p, '_Spektron', 'LabelKit'), nr + '_Daten.json', JSON.stringify(lk));
      for (const [o, ns] of ordner){ const d = o ? await sub(p, 'Fotos', o) : await sub(p, 'Fotos'); for (const n of ns) await put(d, n, await jpg(++i)); }
    };
    await projekt(A, pjA, lkA, '26.9999', [['fotos Ka 28.11', ['IMG_2001.jpg', 'IMG_2002.jpg']], ['fotos Ben 27.11', ['IMG_3001.jpg']], ['fotos Ric 23.11', ['IMG_4001.jpg']]]);
    await projekt(B, pjB, null, '26.9998', [['fotos 28.11', ['IMG_5001.jpg']]]);
    await projekt(C, pjC, lkC, '26.9997', [['', ['IMG_6001.jpg']]]);
    // erfundenes EXIF-Testfoto (tests/fixtures), Aufnahmedatum je Foto umgeschrieben wie in ortstermine-browser.cjs
    const vorlage = new Uint8Array(await (await fetch('/tests/fixtures/exif-aufnahme-2026-08-20.jpg')).arrayBuffer());
    let sek = 0;
    const exif = tag => { const b = vorlage.slice(), alt = new TextEncoder().encode('2026:08:20 10:42:17'), neu = new TextEncoder().encode(tag.replace(/-/g, ':') + ' 10:42:' + String(++sek).padStart(2, '0'));
      for (let k = 0; k + alt.length <= b.length; k++) if (alt.every((x, j) => b[k + j] === x)) b.set(neu, k); return new Blob([b], { type: 'image/jpeg' }); };
    const pd = await sub(r, D);
    await put(await sub(pd, '_Spektron'), '_Projekt.json', JSON.stringify(pjD, null, 2) + '\n');
    for (const [o, tag, ns] of [['Bilder Stefan', '2026-08-20', ['IMG_7001.jpg', 'IMG_7002.jpg']], ['fotos Ka 02.01', '2026-12-30', ['IMG_8001.jpg']]]){
      const d = await sub(pd, 'Fotos', o); for (const n of ns) await put(d, n, exif(tag)); }
    // E: Termin 2 vor zwei Tagen (im Browser gerechnet, Zeitzone des Tests); Foto ohne EXIF → nur Dateidatum (heute)
    const t = new Date(); t.setDate(t.getDate() - 2);
    const iso = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    await projekt(E, { format: 'mosaik-projekt', version: 1, ortstermin: '2020-01-15', weitereOrtstermine: [{ id: 't2', datum: iso, bezeichnung: '', wer: '' }], ortsterminZaehler: 2 }, null, '26.9995', [['Bilder Ben', ['IMG_9001.jpg']]]);
  }, [A, B, C, D, E, PJ('2026-11-18', ['2026-11-27']), PJ('2026-11-25', ['2026-11-27']), PJ('2026-11-18'),
    { ...PJ('2026-08-18', ['2026-12-30']), ortsterminBezeichnung: 'Erstbegehung', weitereOrtstermine: [{ id: 't2', datum: '2026-12-30', bezeichnung: 'Nachbeprobung', wer: '' }] },
    // P1 JJJJ-MM-TT, P2 T.M.JJJJ (ältere LabelKit-Datei) – beide Termin 1; P3 Termin 2; P4 Datum ohne Termin; P5 ohne Datum
    LK('26.9999', [{ _nr: 1, z2: 'EG Küche', z3: 'verrußt', z4: 'Wand', datum: '2026-11-18' }, { _nr: 2, z2: 'EG Flur', z3: 'verrußt', z4: 'Wand', datum: '18.11.2026' }],
      { chloridProben: [{ _nr: 3, z2: 'OG Bad', z3: 'Heizkörper', z4: 'Aufsicht', datum: '2026-11-27' }], sonstigeProben: [{ _nr: 4, z2: 'Keller', z3: 'Boden', z4: '', datum: '2026-11-23' }, { _nr: 5, z2: 'Garage', z3: 'Boden', z4: '' }] }),
    LK('26.9997', [{ _nr: 1, z2: 'EG Küche', z3: 'verrußt', z4: 'Wand', datum: '2026-11-20' }])]);

  // ---------- Hilfen ----------
  const lies = (pg, projekt, ...weg) => pg.evaluate(async ([projekt, weg]) => {
    let d = await (await navigator.storage.getDirectory()).getDirectoryHandle(projekt);
    for (const n of weg.slice(0, -1)) d = await d.getDirectoryHandle(n);
    return await (await (await d.getFileHandle(weg[weg.length - 1])).getFile()).text(); }, [projekt, weg]);
  const pjText = (pg, p) => lies(pg, p, '_Spektron', '_Projekt.json');
  const fkDatei = async (pg, p) => { try { return JSON.parse(await lies(pg, p, '_Spektron', 'FotoKit', '_Bildumbenenner.json')); } catch (e) { if (/NotFound|JSON/.test(e.message)) return null; throw e; } };
  const bis = async (pg, fn, was) => { for (let i = 0; i < 100; i++){ const v = await fn(); if (v) return v; await pg.waitForTimeout(100); } assert.fail('zu lange gewartet: ' + was); };
  const oeffnen = async (pg, n) => { await pg.click('#btnOpen2'); await pg.waitForFunction(n => !document.body.inert && document.querySelectorAll('#list .row').length === n, n); };
  const kopf = (pg, name) => pg.locator('#list .fk-ordner').filter({ has: pg.locator('.o-name', { hasText: new RegExp('^' + name.replace(/[.]/g, '\\.') + '$') }) });
  const frage = async (pg, name) => (await kopf(pg, name).locator('.o-frage').textContent()).replace(/\s+/g, ' ').trim();
  const knoepfe = (pg, name) => kopf(pg, name).locator('.o-frage button').evaluateAll(bs => bs.map(b => (b.classList.contains('primary') ? '*' : '') + b.textContent.trim()));
  const gelb = (pg, name) => kopf(pg, name).evaluate(e => e.classList.contains('offen'));
  const row = (pg, key) => pg.locator(`#list .row[aria-label="${key}"]`);
  const hinweis = (pg, key) => row(pg, key).locator('.tnote.termin').evaluate(e => e.hidden ? '' : e.textContent);
  const zuordnen = async (pg, key, p) => {
    const r = row(pg, key); if (!(await r.evaluate(e => e.classList.contains('active')))) await r.locator('.tinfo').click();
    await pg.locator('#fProbe').fill(p); await pg.locator('#fProbe').press('Tab');
    await bis(pg, async () => (await r.locator('.tsub').textContent()).startsWith(p ? 'Probe' : 'fotos') || !p, 'Probe ' + p + ' an ' + key);
  };

  // =============== F1 – Projekt A ===============
  const a = erste;
  await oeffnen(a, 4);
  await a.waitForFunction(() => document.querySelectorAll('#probeList option').length >= 4);   // LabelKit-Datei gelesen
  const pjVorher = await pjText(a, A);
  // nah (1 Tag neben Termin 2): erst fragen, „Ja, Termin 2“ vorn und hervorgehoben
  assert.equal(await frage(a, 'fotos Ka 28.11'), '– Termin 2 war am 27.11.2026 – gehören die Fotos dazu? (Datum im Ordnernamen: 28.11.2026) Ja, Termin 2 Neuen Termin am 28.11.2026 anlegen');
  assert.deepEqual(await knoepfe(a, 'fotos Ka 28.11'), ['*Ja, Termin 2', 'Neuen Termin am 28.11.2026 anlegen']);
  assert.equal(await gelb(a, 'fotos Ka 28.11'), true);
  // weit (4 bzw. 5 Tage): genau wie bisher
  assert.equal(await frage(a, 'fotos Ric 23.11'), '– Neuer Ortstermin am 23.11.2026? (Datum im Ordnernamen – passt zu keinem Termin des Projekts) Anlegen');
  assert.deepEqual(await knoepfe(a, 'fotos Ric 23.11'), ['Anlegen']);
  // passendes Datum: wie bisher
  assert.equal(await frage(a, 'fotos Ben 27.11'), '– Ortstermin am 27.11.2026? (Datum im Ordnernamen) Ja');
  console.log('OK F1: naher Termin → Rückfrage, „Ja, Termin 2“ vorn; ferner Termin und passendes Datum wie bisher');

  await kopf(a, 'fotos Ka 28.11').locator('button', { hasText: 'Ja, Termin 2' }).click();
  let o = await bis(a, async () => { const d = await fkDatei(a, A); return d && d.ordnerTermine && d.ordnerTermine['fotos Ka 28.11'] && d; }, 'Zuordnung gespeichert');
  assert.equal(o.ordnerTermine['fotos Ka 28.11'].termin, 't2');
  assert.equal(o.ordnerTermine['fotos Ka 28.11'].vorschlag, 'hand');
  assert.equal(await pjText(a, A), pjVorher, '_Projekt.json byte-gleich: kein neuer Termin, Zähler unverändert');
  assert.equal(await gelb(a, 'fotos Ka 28.11'), false);
  assert.equal(await kopf(a, 'fotos Ka 28.11').locator('select').inputValue(), 't2');
  assert.equal(await a.locator('#terminWahl button').count(), 3, 'Termin 1 · Termin 2 · Alle – kein Termin 3');
  console.log('OK F1: „Ja, Termin 2“ ordnet den Ordner Termin 2 zu, _Projekt.json unverändert (kein t3)');

  // =============== F8 – Projekt A ===============
  await kopf(a, 'fotos Ben 27.11').locator('button', { hasText: 'Ja' }).click();
  await bis(a, async () => !(await gelb(a, 'fotos Ben 27.11')), 'fotos Ben 27.11 zugeordnet');
  const ben = 'fotos Ben 27.11/IMG_3001.jpg';
  await zuordnen(a, ben, 'P2');   // T.M.JJJJ
  await bis(a, async () => await hinweis(a, ben), 'Hinweis P2');
  assert.equal(await hinweis(a, ben), 'P2 ist vom 18.11.2026 (Termin 1), das Foto gehört zu Termin 2');
  assert.equal(await row(a, ben).locator('.tnote.termin').evaluate(e => getComputedStyle(e).color === getComputedStyle(e.closest('.row').querySelector('.tnote.storno')).color), false, 'ruhig, nicht in Warnfarbe');
  await zuordnen(a, ben, 'P1');   // JJJJ-MM-TT
  assert.equal(await hinweis(a, ben), 'P1 ist vom 18.11.2026 (Termin 1), das Foto gehört zu Termin 2');
  await zuordnen(a, ben, 'P1, P3, P2');
  assert.equal(await hinweis(a, ben), 'P1 und P2 sind vom 18.11.2026 (Termin 1), das Foto gehört zu Termin 2', 'gleiches Datum zusammengefasst');
  await zuordnen(a, ben, 'P3');   // gleicher Termin
  assert.equal(await hinweis(a, ben), '');
  await zuordnen(a, ben, 'P4');   // Datum ohne Termin
  assert.equal(await hinweis(a, ben), '');
  await zuordnen(a, ben, 'P5');   // ohne Datum
  assert.equal(await hinweis(a, ben), '');
  // Foto ohne Termin (Ordner 23.11. noch gelb) → kein Hinweis
  await zuordnen(a, 'fotos Ric 23.11/IMG_4001.jpg', 'P3');
  assert.equal(await hinweis(a, 'fotos Ric 23.11/IMG_4001.jpg'), '');
  // Termin des Ordners wechselt → Hinweis folgt
  await zuordnen(a, ben, 'P3');
  await kopf(a, 'fotos Ben 27.11').locator('select').selectOption('t1');
  await bis(a, async () => (await hinweis(a, ben)) === 'P3 ist vom 27.11.2026 (Termin 2), das Foto gehört zu Termin 1', 'Hinweis nach Terminwechsel');
  // „Weg“ → kein Hinweis
  await row(a, ben).locator('.pick input').uncheck();
  await bis(a, async () => (await hinweis(a, ben)) === '', 'Weg ohne Hinweis');
  await row(a, ben).locator('.pick input').check();
  await bis(a, async () => (await hinweis(a, ben)) !== '', 'zurück in der Doku');
  // nichts davon in der Projektdatei
  o = await bis(a, async () => { const d = await fkDatei(a, A); return d && d.bilder && d.bilder[ben] && d.bilder[ben].probe === 'P3' && d; }, 'Probe P3 gespeichert');
  assert.equal(JSON.stringify(o).includes('vom 27.11.2026'), false);
  assert.deepEqual(Object.keys(o.bilder[ben]).sort(), ['probe', 'probeLabelKit']);
  console.log('OK F8: ruhiger Hinweis bei Probe aus anderem Termin (beide Datumsschreibweisen), sonst keiner; nichts in der Projektdatei');

  // „Neuen Termin … anlegen“ (zweiter Knopf) legt an wie bisher – Projekt B, zwei nahe Termine
  const b = await seite(B);
  await oeffnen(b, 1);
  assert.equal(await frage(b, 'fotos 28.11'), '– Termin 2 war am 27.11.2026, Termin 1 am 25.11.2026 – gehören die Fotos zu einem davon? (Datum im Ordnernamen: 28.11.2026) Ja, Termin 2 Ja, Termin 1 Neuen Termin am 28.11.2026 anlegen');
  assert.deepEqual(await knoepfe(b, 'fotos 28.11'), ['*Ja, Termin 2', 'Ja, Termin 1', 'Neuen Termin am 28.11.2026 anlegen']);
  console.log('OK F1: mehrere nahe Termine → je ein Knopf, der nächste zuerst');
  await kopf(b, 'fotos 28.11').locator('button', { hasText: 'Neuen Termin am 28.11.2026 anlegen' }).click();
  await bis(b, async () => /angelegt und „fotos 28\.11“ zugeordnet/.test(await b.locator('#banner').textContent()), 'Anlegen fertig');
  const pjB = JSON.parse(await pjText(b, B));
  assert.deepEqual(pjB.weitereOrtstermine.map(t => [t.id, t.datum]), [['t2', '2026-11-27'], ['t3', '2026-11-28']]);
  assert.equal(pjB.ortsterminZaehler, 3);
  o = await bis(b, async () => { const d = await fkDatei(b, B); return d && d.ordnerTermine && d.ordnerTermine['fotos 28.11'] && d; }, 'Zuordnung B');
  assert.equal(o.ordnerTermine['fotos 28.11'].termin, 't3');
  assert.equal(o.ordnerTermine['fotos 28.11'].vorschlag, 'datum-im-namen');
  console.log('OK F1: „Neuen Termin … anlegen“ legt t3 an (Zähler 3) und ordnet zu – wie „Anlegen“ bisher');

  // ein Termin: keine Frage, kein Hinweis
  const c = await seite(C);
  await oeffnen(c, 1);
  await c.waitForFunction(() => document.querySelectorAll('#probeList option').length >= 1);
  assert.equal(await c.locator('#list .fk-ordner').count(), 0);
  await zuordnen(c, 'IMG_6001.jpg', 'P1');
  assert.equal(await hinweis(c, 'IMG_6001.jpg'), '');
  console.log('OK F8: ein Termin → kein Hinweis, keine Ordnerzeile');

  // Aufnahmedatum statt Ordnername, Bezeichnung im Satz; Ordnername ohne Jahr um Neujahr – Projekt D
  const d = await seite(D);
  await oeffnen(d, 3);
  const erwartet = async (name, text) => { await bis(d, async () => (await frage(d, name).catch(() => '')) === text, name); };
  await erwartet('Bilder Stefan', '– Termin 1 war am 18.08.2026 (Erstbegehung) – gehören die Fotos dazu? (Aufnahmedatum der Fotos: 20.08.2026) Ja, Termin 1 Neuen Termin am 20.08.2026 anlegen');
  assert.deepEqual(await knoepfe(d, 'Bilder Stefan'), ['Ja, Termin 1', 'Neuen Termin am 20.08.2026 anlegen'], 'echtes Aufnahmedatum: Frage ja, aber kein Knopf hervorgehoben');
  assert.deepEqual(await knoepfe(d, 'fotos Ka 02.01'), ['*Ja, Termin 2', 'Neuen Termin am 02.01.2027 anlegen'], 'Ordnername: hervorgehoben');
  await erwartet('fotos Ka 02.01', '– Termin 2 war am 30.12.2026 (Nachbeprobung) – gehören die Fotos dazu? (Datum im Ordnernamen: 02.01.2027) Ja, Termin 2 Neuen Termin am 02.01.2027 anlegen');
  const pjD = await pjText(d, D);
  await kopf(d, 'fotos Ka 02.01').locator('button', { hasText: 'Ja, Termin 2' }).click();
  o = await bis(d, async () => { const x = await fkDatei(d, D); return x && x.ordnerTermine && x.ordnerTermine['fotos Ka 02.01'] && x; }, 'Zuordnung D');
  assert.equal(o.ordnerTermine['fotos Ka 02.01'].termin, 't2');
  assert.equal(await pjText(d, D), pjD, '_Projekt.json unverändert');
  console.log('OK F1: Aufnahmedatum (EXIF, ohne Hervorhebung) und Ordnername ohne Jahr um Neujahr → Frage nach dem nahen Termin, Bezeichnung im Satz');

  // Nur Dateidatum (Fotos ohne EXIF, eben geschrieben = heute), Termin 2 vor zwei Tagen → Frage mit Hervorhebung (Dateidatum = meist Kopierdatum)
  const e = await seite(E);
  await oeffnen(e, 1);
  await bis(e, async () => (await knoepfe(e, 'Bilder Ben').catch(() => [])).length === 2, 'Frage Projekt E');
  assert.match(await frage(e, 'Bilder Ben'), /^– Termin 2 war am \d\d\.\d\d\.\d{4} – gehören die Fotos dazu\? \(Dateidatum der Fotos: \d\d\.\d\d\.\d{4} – unsicher\) Ja, Termin 2 Neuen Termin am /);
  assert.equal((await knoepfe(e, 'Bilder Ben'))[0], '*Ja, Termin 2');
  console.log('OK F1: nur Dateidatum → Frage mit „unsicher“, „Ja, Termin 2“ hervorgehoben');

  assert.deepEqual(errors, []);
  await browser.close(); server.close();
  console.log(`OK termin-nah-browser (${browserName})`);
})().catch(async e => { console.error(e); try { await browser?.close(); } catch {} server?.close(); process.exit(1); });
