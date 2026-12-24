// FotoKit 2.13.0 – Sicherung aus AsbestKit („Sichern (ZIP)“) einlesen: node tests/asbestkit-zip-browser.cjs [chromium]
// „Mehr …“ › „Fotos vom Handy einlesen …“ nimmt auch die AsbestKit-ZIP: Fotos in „Fotos/Handy TT.MM.JJJJ“ (Aufnahmedatum aus dem Foto,
// sonst Datum der Probenahme) – derselbe Ordner wie bei „FotoKit Vor Ort“. Beschreibung „Raum, Bauteil“, Probe-Nr. aus LabelKit (sonst
// später über #akZeile), nur leere Felder, nichts doppelt, fremdes Projekt abgelehnt. Synthetisches OPFS-Projekt, nur erfundene Werte.
// Mit ASBESTKIT_ZIP=<Datei> wird statt der nachgebauten eine echte Sicherung aus AsbestKit eingelesen (Projekt 99.9002, nur Kurzprüfung).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const zlib = require('node:zlib');
const playwright = require('playwright');
const ui = require('./fk-ui.cjs');
const browserName = process.argv[2] || 'chromium';
const root = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS;
const A = '99.9002 Musterweg Teststadt Abc', B = '99.9003 Beispielallee Teststadt Abc';
const ID = 'ak-mabc12-q7x2k';

function baueZip(eintraege){   // ungepackt, wie AsbestKit
  const teile = [], zentral = []; let ofs = 0;
  for (const e of eintraege){
    const nm = Buffer.from(e.name, 'utf8'), roh = Buffer.from(e.daten), crc = zlib.crc32(roh);
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(0x0800, 6); l.writeUInt32LE(crc, 14); l.writeUInt32LE(roh.length, 18); l.writeUInt32LE(roh.length, 22); l.writeUInt16LE(nm.length, 26);
    const z = Buffer.alloc(46); z.writeUInt32LE(0x02014b50, 0); z.writeUInt16LE(20, 4); z.writeUInt16LE(20, 6); z.writeUInt16LE(0x0800, 8); z.writeUInt32LE(crc, 16); z.writeUInt32LE(roh.length, 20); z.writeUInt32LE(roh.length, 24); z.writeUInt16LE(nm.length, 28); z.writeUInt32LE(ofs, 42);
    teile.push(l, nm, roh); zentral.push(z, nm); ofs += 30 + nm.length + roh.length;
  }
  const cd = Buffer.concat(zentral), ende = Buffer.alloc(22);
  ende.writeUInt32LE(0x06054b50, 0); ende.writeUInt16LE(eintraege.length, 8); ende.writeUInt16LE(eintraege.length, 10); ende.writeUInt32LE(cd.length, 12); ende.writeUInt32LE(ofs, 16);
  return Buffer.concat([...teile, cd, ende]);
}
/** JPG mit Aufnahmedatum (EXIF DateTime): APP1 direkt hinter dem Dateianfang */
function mitExif(jpg, datum){
  const t = Buffer.alloc(8 + 2 + 12 + 4 + 20); t.write('MM', 0); t.writeUInt16BE(42, 2); t.writeUInt32BE(8, 4);
  t.writeUInt16BE(1, 8); t.writeUInt16BE(0x0132, 10); t.writeUInt16BE(2, 12); t.writeUInt32BE(20, 14); t.writeUInt32BE(26, 18); t.write(datum + '\0', 26, 'latin1');
  const k = Buffer.alloc(4); k.writeUInt16BE(0xFFE1, 0); k.writeUInt16BE(2 + 6 + t.length, 2);
  return Buffer.concat([jpg.subarray(0, 2), k, Buffer.from('Exif\0\0', 'latin1'), t, jpg.subarray(2)]);
}
let browser, server;
const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(300); await page.screenshot({ path: path.join(SHOTS, name) }); } };
(async () => {
  server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  browser = await playwright[browserName].launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  const canWrite = await page.evaluate(async () => {
    try { const d = await navigator.storage.getDirectory(), h = await d.getFileHandle('probe', { create: true });
      if (!('showDirectoryPicker' in window) || !h.createWritable) return false;
      const w = await h.createWritable(); await w.write('test'); await w.close(); return true;
    } catch { return false; }
  });
  if (!canWrite) { console.log(`SKIP (${browserName}): kein schreibbarer Ordnerzugriff`); assert.deepEqual(errors, []); await browser.close(); server.close(); return; }

  const jpeg = i => page.evaluate(async i => {
    const c = document.createElement('canvas'); c.width = 400 + i * 40; c.height = 300;
    const g = c.getContext('2d'); g.fillStyle = `hsl(${30 + i * 60},25%,${45 + i * 6}%)`; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = 'rgba(20,20,20,.5)'; g.fillRect(60 + i * 30, 80, 140, 110);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); return [...new Uint8Array(await b.arrayBuffer())];
  }, i).then(a => Buffer.from(a));
  const schreiben = (proj, ordner, name, daten) => page.evaluate(async ([proj, ordner, name, d]) => {
    let h = await (await navigator.storage.getDirectory()).getDirectoryHandle(proj, { create: true });
    for (const o of ordner) h = await h.getDirectoryHandle(o, { create: true });
    const w = await (await h.getFileHandle(name, { create: true })).createWritable(); await w.write(typeof d === 'string' ? d : new Uint8Array(d)); await w.close();
  }, [proj, ordner, name, typeof daten === 'string' ? daten : [...daten]]);
  const dateien = (proj, ordner) => page.evaluate(async ([proj, ordner]) => {
    let h = await (await navigator.storage.getDirectory()).getDirectoryHandle(proj); const out = {};
    try { for (const o of ordner) h = await h.getDirectoryHandle(o); } catch { return null; }
    for await (const x of h.values()) out[x.name] = x.kind === 'file' ? [...new Uint8Array(await (await x.getFile()).arrayBuffer())] : null;
    return out;
  }, [proj, ordner]);
  const oeffnen = async (proj, n) => {
    await page.evaluate(async a => { const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(a); window.showDirectoryPicker = async () => p; }, proj);
    await ui.oeffnen(page);
    await page.waitForFunction(([nr, n]) => !document.body.inert && document.querySelectorAll('#list .row').length === n && (document.querySelector('#mosaikLeiste .ml-proj strong') || {}).textContent.includes(nr), [proj.slice(0, 7), n]);
  };
  const einlesen = async (buffer, name) => {
    await page.click('#btnMehr');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#mosaikMehrPop #mehrHandy').click()]);
    await chooser.setFiles({ name, mimeType: 'application/zip', buffer });
  };
  const uebernehmen = async () => {
    await page.locator('#hzLos').click();
    await page.waitForFunction(() => /vom Handy eingelesen|schon da/.test(document.getElementById('banner').textContent) && !document.body.inert, null, { timeout: 15000 });
    return page.locator('#banner').textContent();
  };
  const werte = async () => {
    const out = {}, n = await page.locator('#list .row').count();
    for (let i = 0; i < n; i++) { const t = await ui.foto(page, i); out[await t.getAttribute('aria-label')] = [await page.locator('#fDesc').inputValue(), await page.locator('#fProbe').inputValue()]; }
    return out;
  };
  const abgelehnt = async (buffer, name, muster) => {
    await einlesen(buffer, name);
    await page.waitForFunction(m => new RegExp(m).test(document.getElementById('banner').textContent), muster.source);
    assert.equal(await page.locator('#dlgHandy').evaluate(d => d.open), false);
  };

  const N = (nr, e, f) => `${nr}_AsbestKit_q7x2k_E${e}_Foto_${f}.jpg`;
  const uebergabe = nr => ({ format: 'asbestkit-probenahme', fassung: 1, id: ID, erstellt: '2026-12-23T07:00:00.000Z', app: 'AsbestKit 1.25.0',
    kopf: { projektNr: nr, objekt: 'Musterweg', datum: '22.12.2026' },
    einheiten: [{ id: 1, bauteil: 'Wandputz', raum: 'EG Flur', foto: '1, 2', stufe: 80 }, { id: 2, bauteil: 'Floor-Flex-Platten', raum: 'KG', foto: '3', stufe: 50 }] });   // Einheit 3: ohne Stufe → fehlt in der Datei
  const bilder = [mitExif(await jpeg(0), '2026:12:21 16:30:00'), await jpeg(1), await jpeg(2), await jpeg(3)];
  const sicherung = (nr, d = uebergabe(nr), basis = '') => baueZip([{ name: `${basis}${nr}_AsbestKit_Probenahme.json`, daten: Buffer.from(JSON.stringify(d, null, 1)) }, { name: `${basis}${nr}_AsbestKit_Liste.txt`, daten: Buffer.from('Probenliste') },
    ...[[1, '01'], [1, '02'], [2, '03'], [3, '04']].map(([e, f], i) => ({ name: `${basis}Fotos/${N(nr, e, f)}`, daten: bilder[i] }))]);

  if (process.env.ASBESTKIT_ZIP){   // Durchlauf mit einer echten Sicherung
    await schreiben(A, ['Fotos'], 'IMG_0001.jpg', await jpeg(5)); await oeffnen(A, 1);
    await einlesen(fs.readFileSync(process.env.ASBESTKIT_ZIP), path.basename(process.env.ASBESTKIT_ZIP));
    await page.locator('#dlgHandy').waitFor(); await shot(page, 'echt-1-vorschau.png');
    console.log(await page.locator('#hzPruef').innerText()); console.log(await uebernehmen()); console.log(await werte());
    await shot(page, 'echt-2-eingelesen.png'); assert.deepEqual(errors, []); await browser.close(); server.close(); return;
  }

  /* ---------- Projekt A: LabelKit hat die Probenahme noch nicht ---------- */
  await schreiben(A, ['Fotos'], 'IMG_0001.jpg', await jpeg(5));
  await schreiben(A, ['Fotos'], N('99.9002', 1, '02'), bilder[1]);   // schon einzeln geteilt („Nur Fotos teilen“)
  await oeffnen(A, 2);
  await abgelehnt(sicherung('99.9009'), 'fremd.zip', /Die Fotos gehören zu Projekt 99\.9009, geöffnet ist Projekt 99\.9002/);
  await abgelehnt(sicherung('99.9002', { ...uebergabe('99.9002'), fassung: 3 }), 'neu.zip', /neueren Fassung von AsbestKit \(Format 3\)/);
  await abgelehnt(baueZip([{ name: '99.9002_AsbestKit_Probenahme.json', daten: JSON.stringify(uebergabe('99.9002')) }]), 'ohne.zip', /In dieser Sicherung aus AsbestKit sind keine Fotos/);
  await abgelehnt(baueZip([{ name: 'irgendwas.txt', daten: 'x' }]), 'andere.zip', /weder aus „FotoKit Vor Ort“ noch aus AsbestKit/);
  assert.deepEqual(Object.keys(await dateien(A, ['Fotos'])).sort(), [N('99.9002', 1, '02'), 'IMG_0001.jpg'].sort(), 'abgelehnt: nichts geschrieben');
  // ohne Projekt-Nr.: deutlicher Hinweis statt „passt“
  await einlesen(sicherung('Projekt', { ...uebergabe('') }), 'ohne-nr.zip');
  await page.locator('#dlgHandy').waitFor();
  assert.match(await page.locator('#hzPruef').textContent(), /In der ZIP steht keine Projekt-Nr\. – bitte prüfen, ob die Fotos zu Projekt 99\.9002 gehören/);
  assert.doesNotMatch(await page.locator('#hzPruef').textContent(), /passt zum offenen Projekt/);
  await page.locator('#hzAbbrechen').click();

  // 2.19.2: Fassung 2 (AsbestKit ab 1.29.0, Nummern der Aufkleber) – für die Fotos gleich
  await einlesen(sicherung('99.9002', { ...uebergabe('99.9002'), fassung: 2, nummern: [{ einheit: 1, ep: 1, nr: 'A1', geklebt: true }, { einheit: 2, ep: 1, nr: 'A2', geklebt: true }] }), '99.9002_AsbestKit_Sicherung_2026-12-22_1700.zip');
  await page.locator('#dlgHandy').waitFor();
  let t = await page.locator('#hzPruef').textContent();
  assert.match(t, /Sicherung aus AsbestKit/); assert.match(t, /✓ Projekt 99\.9002 passt/); assert.match(t, /✓ 4 Fotos/); assert.match(t, /1 Foto ist schon im Projekt/);
  assert.match(t, /1 Foto ohne Beschreibung, weil die Einheit in AsbestKit noch keine Stufe hat/); assert.match(t, /3 Fotos noch ohne Probe-Nr\. – sobald LabelKit/);
  assert.match(t, /Fotos\/Handy 21\.12\.2026/, 'Aufnahmedatum aus dem Foto'); assert.match(t, /Fotos\/Handy 22\.12\.2026/, 'sonst Datum der Probenahme');
  assert.equal(await page.locator('#hzLos').textContent(), '3 Fotos einlesen');
  await shot(page, '1-vorschau-ohne-labelkit.png');
  t = await uebernehmen();
  assert.match(t, /✓ 3 Fotos vom Handy eingelesen/); assert.match(t, /Eingetragen: 3 Beschreibungen \(nur leere Felder\)/); assert.match(t, /3 Fotos noch ohne Probe-Nr\. – sobald LabelKit/);
  await page.waitForFunction(() => document.querySelectorAll('#list .row').length === 5);
  const d21 = await dateien(A, ['Fotos', 'Handy 21.12.2026']), d22 = await dateien(A, ['Fotos', 'Handy 22.12.2026']);
  assert.deepEqual(Object.keys(d21), [N('99.9002', 1, '01')]); assert.ok(Buffer.from(d21[N('99.9002', 1, '01')]).equals(bilder[0]), 'Originalbytes');
  assert.deepEqual(Object.keys(d22).sort(), [N('99.9002', 2, '03'), N('99.9002', 3, '04')]);
  assert.deepEqual(await werte(), { 'IMG_0001.jpg': ['', ''], [N('99.9002', 1, '02')]: ['EG Flur, Wandputz', ''], ['Handy 21.12.2026/' + N('99.9002', 1, '01')]: ['EG Flur, Wandputz', ''],
    ['Handy 22.12.2026/' + N('99.9002', 2, '03')]: ['KG, Floor-Flex-Platten', ''], ['Handy 22.12.2026/' + N('99.9002', 3, '04')]: ['', ''] });

  // ZIP aus „FotoKit Vor Ort“ vom selben Tag → derselbe Ordner
  const vo = '99.9002_Handy_20261222_0900_ab12c_01.jpg', mittag = new Date(2026, 11, 22, 12).toISOString();
  await einlesen(baueZip([{ name: 'fotokit-handy.json', daten: JSON.stringify({ app: 'FotoKit Vor Ort', art: 'fotokit-handy', fassung: 1, projektNr: '99.9002', erstellt: mittag, fotos: [{ datei: 'Fotos/' + vo, nr: 1, raum: 'EG Flur', beschreibung: 'Übersicht', probe: '', aufgenommen: mittag }] }) },
    { name: 'Fotos/' + vo, daten: await jpeg(4) }]), 'vorort.zip');
  await page.locator('#dlgHandy').waitFor();
  assert.doesNotMatch(await page.locator('#hzPruef').textContent(), /AsbestKit|Probe-Nr\. –/, 'Vor-Ort-ZIP wie bisher');
  assert.match(await uebernehmen(), /✓ 1 Foto vom Handy eingelesen in „Fotos\/Handy 22\.12\.2026“/);
  assert.deepEqual(Object.keys(await dateien(A, ['Fotos', 'Handy 22.12.2026'])).sort(), [N('99.9002', 2, '03'), N('99.9002', 3, '04'), vo].sort(), 'alle Fotos des Tages in einem Ordner');
  await page.waitForFunction(() => document.querySelectorAll('#list .row').length === 6);
  await shot(page, '2-ein-ordner.png');

  // LabelKit übernimmt die Probenahme danach (Raum im Büro berichtigt) → beim erneuten Einlesen neu gelesen: Probe-Nr. in leere Felder, Beschreibung bleibt, nichts doppelt
  const labelkit = nr => JSON.stringify({ version: '5.18.1', projekt: { nr }, probenStartNr: 1, proben: [], chloridProben: [], asbestNummern: 'A', sonstigeProben: [], asbestProben: [
    { id: 11, _nr: 1, z2: 'EG Diele', z3: 'Wandputz', asbestKit: { datei: ID, einheit: 1, mp: 1, von: 1 } }, { id: 12, _nr: 2, z2: 'EG Diele', z3: 'Wandputz', asbestKit: { datei: ID, einheit: 1, mp: 1, von: 1 } },
    { id: 13, _nr: 3, z2: 'KG', z3: 'Floor-Flex-Platten', asbestKit: { datei: ID, einheit: 2, mp: 1, von: 1 } }] });
  await schreiben(A, ['_Spektron', 'LabelKit'], '99.9002_Daten.json', labelkit('99.9002'));
  await einlesen(sicherung('99.9002'), 'nochmal.zip');
  await page.locator('#dlgHandy').waitFor();
  assert.match(await page.locator('#hzPruef').textContent(), /Alle Fotos sind schon im Projekt/);
  t = await uebernehmen();
  assert.match(t, /Keine neuen Fotos/); assert.match(t, /Eingetragen: 0 Beschreibungen, 3 Probe-Nr\./); assert.doesNotMatch(t, /noch ohne Probe-Nr\./);
  const w = await werte();
  assert.equal(Object.keys(w).length, 6);
  assert.deepEqual(w['Handy 21.12.2026/' + N('99.9002', 1, '01')], ['EG Flur, Wandputz', 'A1, A2']);
  assert.deepEqual(w['Handy 22.12.2026/' + N('99.9002', 2, '03')], ['KG, Floor-Flex-Platten', 'A3']);
  assert.deepEqual(w['Handy 22.12.2026/' + vo], ['EG Flur, Übersicht', '']);

  /* ---------- Projekt B: LabelKit war zuerst da, ZIP am PC in einem Ordner neu gezippt ---------- */
  await schreiben(B, ['Fotos'], 'IMG_0001.jpg', await jpeg(5));
  await schreiben(B, ['_Spektron', 'LabelKit'], '99.9003_Daten.json', labelkit('99.9003'));
  await oeffnen(B, 1);
  await page.waitForFunction(() => document.getElementById('lkZeile').hidden && document.querySelectorAll('#probeList option').length > 0, null, { timeout: 8000 });
  await einlesen(sicherung('99.9003', uebergabe('99.9003'), 'Sicherung/'), 'b.zip');
  await page.locator('#dlgHandy').waitFor();
  t = await page.locator('#hzTabelle').textContent();
  assert.match(t, /EG Diele, Wandputz/, 'Text aus LabelKit (im Büro berichtigt)'); assert.match(t, /A1, A2/);
  assert.doesNotMatch(await page.locator('#hzPruef').textContent(), /noch ohne Probe-Nr\./);
  await shot(page, '3-vorschau-mit-labelkit.png');
  assert.match(await uebernehmen(), /✓ 4 Fotos vom Handy eingelesen .*Eingetragen: 3 Beschreibungen, 3 Probe-Nr\./);
  assert.deepEqual((await werte())['Handy 21.12.2026/' + N('99.9003', 1, '01')], ['EG Diele, Wandputz', 'A1, A2']);
  await shot(page, '4-eingelesen.png');
  assert.equal(await page.locator('#akZeile').isHidden(), true, 'nichts mehr anzubieten');
  // LabelKit-Text gemerkt (E2)
  const t0 = Date.now(); let o;
  while (Date.now() - t0 < 10000) { try { o = JSON.parse(Buffer.from((await dateien(B, ['_Spektron', 'FotoKit']))['_Bildumbenenner.json']).toString('utf8')); if (o.bilder['Handy 22.12.2026/' + N('99.9003', 2, '03')].probe === 'A3') break; } catch {} await page.waitForTimeout(150); }
  assert.deepEqual(o.bilder['Handy 22.12.2026/' + N('99.9003', 2, '03')].probeLabelKit, { A3: 'KG Floor-Flex-Platten' });
  // gleicher Dateiname, anderer Inhalt im Zielordner → „…_Foto_03_2.jpg“; auch dieses Foto erkennt die Zeile über den Fotos später wieder (Codex #105)
  await schreiben(B, ['Fotos', 'Handy 22.12.2026'], N('99.9003', 2, '03'), await jpeg(6));
  await ui.mehr(page, 'mehrReload');
  await page.waitForFunction(() => !document.body.inert && document.querySelectorAll('#list .row').length === 5);
  await einlesen(sicherung('99.9003'), 'c.zip');
  await page.locator('#dlgHandy').waitFor();
  assert.equal(await page.locator('#hzLos').textContent(), '1 Foto einlesen');
  await uebernehmen();
  const doppelt = 'Handy 22.12.2026/' + N('99.9003', 2, '03_2');
  assert.deepEqual((await werte())[doppelt], ['KG, Floor-Flex-Platten', 'A3']);
  await page.locator(`#list .row[aria-label="${doppelt}"] .tinfo`).click();
  await page.locator('#fProbe').fill(''); await page.locator('#fProbe').press('Tab');
  await page.waitForFunction(() => !document.getElementById('akZeile').hidden);
  assert.equal(await page.locator('#akZeile span').textContent(), '📷 1 Foto aus AsbestKit gehört zu Probe A3 in LabelKit.');
  assert.deepEqual(errors, []);
  console.log(`OK (${browserName}): Sicherung aus AsbestKit eingelesen – ein Ordner je Tag mit „FotoKit Vor Ort“, Raum/Bauteil und Probe-Nr. nur in leere Felder, nichts doppelt, falsche ZIP abgelehnt`);
  await browser.close(); server.close();
})().catch(async e => { console.error(e); try { await browser?.close(); } catch {} server?.close(); process.exit(1); });
