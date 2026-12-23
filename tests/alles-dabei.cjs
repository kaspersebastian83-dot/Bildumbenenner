// FotoKit Vor Ort 1.4.0 – „Alles dabei?“: node tests/alles-dabei.cjs
// Die reine Prüfung aus vorort.html (Block ALLES DABEI): Lücken bei Probe-Nummern, Räume ohne Übersichtsfoto, Fotos ohne Beschreibung/Raum.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'vorort.html'), 'utf8'), m = /\/\* ALLES DABEI [\s\S]*?\/\* Ende ALLES DABEI \*\//.exec(html); assert.ok(m, 'Block ALLES DABEI');
const c = {}; vm.runInNewContext(m[0] + '\nObject.assign(this, { probenAus, dabeiPruefen });', c);
let n = 0; const test = (name, f) => { f(); n++; console.log('OK Alles dabei: ' + name); };
const roh = x => JSON.parse(JSON.stringify(x)), foto = (raum, beschreibung, probe = '') => ({ raum, beschreibung, probe });
const texte = l => roh(c.dabeiPruefen(l)).map(h => h.text), mitProben = (...p) => p.map(x => foto('EG Küche', 'Übersicht', x));

test('Alles vollständig oder keine Fotos → kein Hinweis', () => {
  assert.deepEqual(texte([]), []);
  assert.deepEqual(texte([foto('EG Küche', 'Übersicht'), foto('EG Küche', 'Decke, verrußt', 'P1'), foto('EG Küche', 'Wand', 'P2')]), []);
});
test('Probe-Feld lesen', () => {
  const p = t => roh(c.probenAus(t)).map(x => [x.vor, x.a, x.b]);
  assert.deepEqual(p('P3'), [['P', 3, 3]]); assert.deepEqual(p(' p 3 '), [['P', 3, 3]]); assert.deepEqual(p('7'), [['', 7, 7]]);
  for (const t of ['P1, P2', 'P1;P2', 'P1 und P2', 'P1 & P2', 'P1+P2', 'P1 P2', 'P1,P2,']) assert.deepEqual(p(t), [['P', 1, 1], ['P', 2, 2]], t);
  for (const t of ['P1-P4', 'P1–4', 'P1 bis P4', 'P1 bis 4']) assert.deepEqual(p(t), [['P', 1, 4]], t);
  for (const t of ['', null, undefined, 'P', 'P1.2', 'P1/3a', 'P3a', 'LAB-2026-00012345', 'P5-P2', 'P1-A4', '1234567']) assert.deepEqual(p(t), [], String(t));
});
test('Lücken: zwischen kleinster und größter Nummer, je Kürzel', () => {
  assert.deepEqual(texte(mitProben('P3', 'P5')), ['Probe P4 fehlt']);
  assert.deepEqual(texte(mitProben('P5', 'P3', 'P4', 'P3')), [], 'Reihenfolge und Doppelte egal');
  assert.deepEqual(texte(mitProben('P1', 'A3', 'P2', 'A1')), ['Probe A2 fehlt']);
  assert.deepEqual(texte(mitProben('P1', 'P4')), ['Proben P2, P3 fehlen']);
  assert.deepEqual(texte(mitProben('P1', 'P9')), ['Proben P2–P8 fehlen']);
  assert.deepEqual(texte(mitProben('P1', 'P3', 'P6')), ['Proben P2, P4, P5 fehlen']);
  assert.deepEqual(texte(mitProben('P1–P4', 'P5, P7')), ['Probe P6 fehlt']);
  assert.deepEqual(texte(mitProben('P1–P9', 'P2')), [], 'Bereich deckt auch spätere kleinere Nummern ab');
  assert.deepEqual(texte(mitProben('P01', 'P03')), ['Probe P02 fehlt'], 'führende Null wie eingetragen');
  assert.deepEqual(texte(mitProben('P5')), [], 'eine Nummer allein ist keine Reihe');
  assert.equal(texte(mitProben('P1', 'P3', 'P5', 'P7', 'P9', 'P11'))[0], 'Proben P2, P4, P6, P8 … fehlen');
});
test('Lücke: Stelle ist das Foto davor, mit Vorschlag', () => {
  const l = mitProben('P5', 'P3', 'P1', 'P2'), h = c.dabeiPruefen(l)[0];
  assert.equal(h.fotos[0], l[1]); assert.equal(h.nummer, 'P4'); assert.equal(h.klein, 'zwischen P3 und P5');
  const g = performance.now(); c.dabeiPruefen(mitProben('P1', 'P999999')); assert.ok(performance.now() - g < 200, 'große Lücke zählt nicht einzeln');
});
test('Räume ohne Übersicht: Schreibweise egal, ohne Raum zählt nicht', () => {
  const l = [foto('EG Küche', 'Decke'), foto('eg  küche ', 'übersicht vom Fenster'), foto('KG Heizung', 'Kessel'), foto('KG Heizung', 'Wand'), foto('OG Bad', 'Gesamtansicht')];
  const h = c.dabeiPruefen(l); assert.deepEqual(h.map(x => x.text).join(), 'KG Heizung: kein Übersichtsfoto'); assert.equal(h[0].klein, '2 Fotos in diesem Raum'); assert.equal(h[0].fotos[0], l[3], 'zuletzt fotografiertes zuerst');
});
test('Ohne Beschreibung und ohne Raum, mit Foto-Nummern', () => {
  const h = roh(c.dabeiPruefen([foto('', ''), foto('EG Küche', 'Übersicht'), foto('EG Küche', '  ')]));
  assert.deepEqual(h.map(x => [x.text, x.klein]), [['2 Fotos noch ohne Beschreibung', 'Foto 1, 3'], ['1 Foto noch ohne Raum', 'Foto 1']]);
});
test('Abschnitte (1.5.0): je Wohnung getrennt, Treppenhaus braucht keinen Raum', () => {
  const ab = (abschnitt, ...x) => ({ abschnitt, ...foto(...x) });
  const l = [ab('Whg. 1', 'Küche', 'Übersicht'), ab('Whg. 2', 'Küche', 'Decke'), ab('whg. 1 ', 'küche', 'Wand')];
  assert.deepEqual(texte(l), ['Whg. 2, Küche: kein Übersichtsfoto']); assert.equal(c.dabeiPruefen(l)[0].blaettern, 'Whg. 2, Küche');
  const h = roh(c.dabeiPruefen([ab('Treppenhaus', '', 'Wand'), ab('Außen Nord', '', 'Übersicht'), ab('Whg. 1', '', 'Übersicht'), foto('EG Flur', 'Übersicht')]));
  assert.deepEqual(h.map(x => [x.text, x.klein]), [['Treppenhaus: kein Übersichtsfoto', '1 Foto in diesem Abschnitt'], ['1 Foto noch ohne Raum', 'Foto 3'], ['1 Foto noch ohne Abschnitt', 'Foto 4']]);
  assert.deepEqual(texte([foto('EG Flur', 'Übersicht')]), [], 'ohne Abschnitte im Projekt kein Hinweis darauf');
});
test('Nummern aus einer gelöschten Liste (1.9.0)', () => {
  const l = mitProben('P5', 'P2', 'P2', ''), h = roh(c.dabeiPruefen(l, p => p === 'P2')).filter(x => x.art === 'doppelt');
  assert.equal(h.length, 1); assert.equal(h[0].text, 'P2 gab es hier schon'); assert.match(h[0].klein, /Foto 2, 3$/); assert.equal(h[0].fotos.length, 2);
  assert.deepEqual(texte(mitProben('P5', 'P6')), [], 'weitergezählt: keine Lücke davor');
});
console.log(n + ' Prüfungen bestanden');
