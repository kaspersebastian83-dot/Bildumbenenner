// FotoKit 1.30.0 – Deckblatt und Probenübersicht der Bilddokumentation nach dem Testlauf 26.0512 (30.10.2026):
//  • „zum Untersuchungsbericht <Nr>“ statt „zum Gutachten <Nr>“ (Deckblatt und KI-Anweisung im ZIP)
//  • Schadendatum leer oder „nicht bekannt“ (gespeichert „unbekannt“) → Zeile entfällt
//  • Rubrik „Bearbeitung“ statt „Sachverständiger“ – passt auch, wenn die Person im Bericht als Messtechniker unterschreibt
//  • Probenübersicht ohne Spalte „Abschnitt“, wenn keine Probe einen Abschnitt hat
const assert = require('node:assert/strict'), vm = require('node:vm');
const { parse, check, meta, items, html, start, end } = require('./pdf-layout.cjs');

// wie pdf-layout.cjs, aber mit dem echten deDate aus index.html (dort gilt „unbekannt“ → „nicht bekannt“)
const deDateSrc = /const deDate = iso => \{.*\};/.exec(html)[0];
function harness(renderJpeg){
  const c = { Blob, TextEncoder, Uint8Array, atob, APP_NAME: 'FotoKit', APP_VERSION: 'test', store: { get: () => ({}) }, docBaseName: () => 'Muster',
    fmtDate: () => '22.10.2026', fmtTime: () => '09:30', canRotate: () => true, rotOf: () => 0, markZeigen: () => [],
    renderJpeg: renderJpeg || (async () => ({ data: Buffer.from([255, 216, 255, 217]), w: 1200, h: 800 })) };
  vm.runInNewContext(deDateSrc + '\nthis.deDate=deDate;\n' + html.slice(start, end) + '\nthis.build=buildAnnex;', c);
  return c.build;
}
const build = harness();
// Text einer Seite ohne Silben-/Laufweiten-Zerlegung (Rubriken werden zeichenweise gesetzt)
const seite = p => p.text.join('').replace(/\x96/g, '–'); // WinAnsi 0x96 = Gedankenstrich
const pdfOf = async (m, its) => { const r = await build(m, its, () => {}); return check(await r.parts[0].blob.arrayBuffer(), its.map(i => i.docNr)); };
// Probenübersicht = Seite mit dem Tabellenkopf „Probe-Nr.“ (das Deckblatt nennt „Probenahmestellen“ nur im Inhalt)
const probenSeite = pdf => pdf.pages.find(p => seite(p).includes('PROBE-NR.'));

let n = 0;
const test = async (title, fn) => { await fn(); n++; console.log('OK Deckblatt: ' + title); };

(async () => {
  await test('„zum Untersuchungsbericht“ statt „zum Gutachten“', async () => {
    const pdf = await pdfOf(meta(), items(2)), d = seite(pdf.pages[0]);
    assert.ok(d.includes('zum Untersuchungsbericht 26.0101'), d);
    assert.ok(!pdf.pages.some(p => seite(p).includes('Gutachten')), 'nirgends „Gutachten“');
  });

  await test('Schadendatum bekannt → steht da; leer oder „unbekannt“ → Zeile entfällt', async () => {
    const mit = seite((await pdfOf(meta(), items(2))).pages[0]);
    assert.ok(mit.includes('SCHADENDATUM') && mit.includes('12.10.2026'), mit);
    for (const v of ['unbekannt', ' Unbekannt ', '']) {
      const m = meta(); m.sdatum = v;
      const d = seite((await pdfOf(m, items(2))).pages[0]);
      assert.ok(!d.includes('SCHADENDATUM'), `Rubrik fehlt bei „${v}“`);
      assert.ok(!d.includes('nicht bekannt'), `kein „nicht bekannt“ bei „${v}“`);
      assert.ok(d.includes('ORTSTERMIN') && d.includes('22.10.2026'), 'übrige Angaben bleiben');
    }
  });

  await test('Rubrik „Bearbeitung“ statt „Sachverständiger“, Name bleibt', async () => {
    const d = seite((await pdfOf(meta(), items(2))).pages[0]);
    assert.ok(d.includes('BEARBEITUNG') && d.includes('Dipl.-Ing. Beispiel'), d);
    assert.ok(!/SACHVERST/i.test(d), 'keine Rolle „Sachverständiger“ auf dem Deckblatt');
    const m = meta(); m.sv = '';
    assert.ok(!seite((await pdfOf(m, items(2))).pages[0]).includes('BEARBEITUNG'), 'ohne Namen keine leere Rubrik');
  });

  await test('2.20.0: Doku nur mit Asbest-Fotos heißt auf Deckblatt, Seitenkopf und im PDF-Titel „Bilddokumentation Asbest“', async () => {
    const m = meta(); m.fotoArt = 'asbest';
    const r = await build(m, items(3), () => {}), pdf = parse(await r.parts[0].blob.arrayBuffer());   // check() erwartet den Titel ohne Zusatz
    for (const p of pdf.pages) assert.ok(seite(p).includes('Bilddokumentation Asbest'), seite(p));
    m.fotoArt = 'normal'; const n = await pdfOf(m, items(3));
    assert.ok(!n.pages.some(p => seite(p).includes('Asbest')), 'normale Fotos: Titel wie bisher');
  });

  await test('Probenübersicht: Spalte „Abschnitt“ nur, wenn eine Probe einen Abschnitt hat', async () => {
    const ohne = items(3); ohne.forEach((it, i) => { it.secEff = ''; it.probe = 'P' + (i + 1); });
    const s1 = seite(probenSeite(await pdfOf(meta(), ohne)));
    assert.ok(s1.includes('PROBE-NR.') && s1.includes('BESCHREIBUNG'), s1);
    assert.ok(!s1.includes('ABSCHNITT'), 'keine Spalte Abschnitt');
    assert.ok(!s1.includes('–'), 'keine „–“-Platzhalter');
    for (let i = 1; i <= 3; i++) assert.ok(s1.includes('P' + i) && s1.includes(`Motiv ${i}`), 'jede Probe mit Beschreibung');

    const teils = items(3); teils.forEach((it, i) => { it.secEff = i === 1 ? 'Küche' : ''; it.probe = 'P' + (i + 1); });
    const s2 = seite(probenSeite(await pdfOf(meta(), teils)));
    assert.ok(s2.includes('ABSCHNITT') && s2.includes('Küche'), 'Spalte bleibt, sobald ein Abschnitt da ist');
    assert.ok(s2.includes('–'), 'Proben ohne Abschnitt behalten „–“');
  });

  await test('Lange Beschreibung ohne Abschnittsspalte nutzt die freie Breite und geht nicht verloren', async () => {
    const a = items(1); a[0].secEff = ''; a[0].probe = 'P1'; a[0].desc = 'Wort '.repeat(300) + 'ENDEPROBE';
    const pdf = await pdfOf(meta(), a), s = pdf.pages.filter(p => !/\/Im\d+ Do/.test(p.ops)).map(seite).join(' ');
    assert.ok(s.includes('ENDEPROBE'));
    // Beschreibung beginnt dort, wo sonst „Abschnitt“ stand (x ≈ 56.69 + 114 + 4)
    const ops = probenSeite(pdf).ops;
    assert.match(ops, /174\.69 [\d.]+ Td \(Wort/, 'Beschreibung rückt in die dritte Spalte');
  });

  await test('2.21.0: Deckblatt und Seitenkopf nennen den Dateinamen (Anlagenname), keine Anlagen-Nummer', async () => {
    const m = meta(); m.anlage = 'Bilddokumentation_26.0101_2026-10-22';
    let pdf = await pdfOf(m, items(3));
    for (const p of pdf.pages) assert.ok(p.text.includes(m.anlage), 'Seitenkopf: ' + seite(p));
    let d = seite(pdf.pages[0]); assert.ok(d.includes('ANLAGENNAME') && pdf.pages[0].text.filter(t => t === m.anlage).length === 2, d); assert.ok(!/Anlage \d/i.test(d), d);
    delete m.anlage; assert.ok((await pdfOf(m, items(2))).pages[0].text.includes('Muster'), 'ohne Eintrag: Vorschlag');
    // Name, unter dem wirklich gespeichert wird („(2)“), und ein langer Name in einer Zeile über die ganze Breite
    m.anlage = 'Bilddokumentation_26.0101_2026-10-22_Asbest_Heizungskeller - alle Termine';
    const r = await build(m, items(2), () => {}, async n => { assert.equal(n, 1); return m.anlage + ' (2)'; });
    assert.equal(r.parts[0].name, m.anlage + ' (2).pdf');
    pdf = parse(await r.parts[0].blob.arrayBuffer()); assert.ok(pdf.pages[0].text.includes(m.anlage + ' (2)'), 'nicht umbrochen');
  });

  await test('2.21.0: geteilte PDF – jeder Teil nennt seinen eigenen Dateinamen', async () => {
    const c = { data: Buffer.alloc(240000), w: 800, h: 600 }, m = meta(); m.pdf.maxMB = 1; m.anlage = 'Bilddokumentation_26.0101_2026-10-22';
    const r = await harness(async () => c)(m, items(8), () => {}); assert.ok(r.parts.length > 1);
    for (const t of r.parts){ const n = t.name.replace('.pdf', ''); assert.match(n, /_Teil_\d_von_\d$/); for (const p of parse(await t.blob.arrayBuffer()).pages) assert.ok(p.text.includes(n), n); }
  });

  await test('2.21.0: Anlagenname, den BerichtKit nicht fände, wird gemeldet', async () => {
    const c = { S: { proj: { nr: '99.9001' } } };
    vm.runInNewContext(/function anlagennameFehler\(name\)\{[\s\S]*?\n\}/.exec(html)[0] + '\nthis.f=anlagennameFehler;', c);
    for (const n of ['Bilddokumentation_99.9001_2026-12-29', 'Bilddokumentation_99.9001_2026-12-29_Keller', 'Bilddokumentation Keller', 'Bilddokumentation']) assert.equal(c.f(n), '', n);
    assert.match(c.f('Fotos Keller 99.9001'), /anfangen/); assert.match(c.f('Bilddokumentationen'), /anfangen/);
    assert.match(c.f('Bilddokumentation_99.9002_2026-12-29'), /99\.9002.*99\.9001/); assert.match(c.f('Bilddokumentation 29.12.2026'), /Projektnummer/);
    assert.match(c.f('Bilddokumentation_99.9001_Teil_1_von_2'), /Teil/);
  });

  // KI-Anweisung im ZIP (DEFAULT_TEMPLATE)
  await test('KI-Anweisung: Untersuchungsbericht, „Bearbeitung“, fehlende/unbekannte Angaben weglassen', async () => {
    const tpl = /const DEFAULT_TEMPLATE = `([\s\S]*?)`;/.exec(html)[1];
    assert.ok(tpl.includes('dem Untersuchungsbericht {Projektnummer} als Anlage beigefügt'));
    assert.ok(tpl.includes('Dateiname ohne Aufteilung: {Anlagenname}.pdf') && tpl.includes('{Anlagenname}_Teil_1_von_N.pdf')); assert.ok(!tpl.includes('{Anlage}'), 'keine Anlagen-Nr.');
    assert.ok(!tpl.includes('Gutachten'));
    assert.ok(tpl.includes('Bearbeitung = {Sachverständiger}'));
    assert.ok(tpl.includes('"nicht bekannt" sind, weglassen'));
  });

  console.log(n + ' Deckblatt-Tests bestanden');
})().catch(e => { console.error(e); process.exitCode = 1; });
