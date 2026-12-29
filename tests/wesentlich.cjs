// FotoKit 2.23.0 – Bilddokumentation kürzen: node tests/wesentlich.cjs
// Die reinen Regeln aus index.html (Block WESENTLICH): Bildseiten wie im PDF und der Vorschlag „Nur das Wesentliche“
// (Übersicht, Probe, Markierung bleiben in der Doku – alles andere wird „Weg“). Nur erfundene Werte.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), m = html.match(/\/\* WESENTLICH [\s\S]*?\/\* Ende WESENTLICH \*\//g);
assert.equal(m && m.length, 1, 'genau ein Block WESENTLICH');
const c = {}; vm.runInNewContext(m[0] + '\nObject.assign(this, { bildSeiten, fotoGrund, wesentlichPlan });', c);
let n = 0; const test = (name, f) => { f(); n++; console.log('OK Wesentlich: ' + name); };
const roh = x => JSON.parse(JSON.stringify(x));
const foto = (desc, probe = '', mehr = {}) => ({ desc, probe, markiert: false, fest: false, ...mehr });
const seiten = (secs, opt) => roh(c.bildSeiten(secs, { perPage: 2, secPage: false, ...opt }));

test('Bildseiten: zwei Bilder je Seite, ein einzelnes letztes steht allein', () => {
  assert.equal(seiten([]).length, 0);
  assert.equal(seiten(['']).length, 1);
  assert.equal(seiten(['', '', '', '']).length, 2);
  assert.equal(seiten(['', '', '', '', '']).length, 3);
  assert.deepEqual(seiten(['', '', '']).map(s => s.map(x => x.i)), [[0, 1], [2]]);
});
test('Bildseiten: ein Bild je Seite', () => {
  assert.equal(seiten(['', '', ''], { perPage: 1 }).length, 3);
});
test('Bildseiten: Abschnitt bekommt eine Zwischenüberschrift, aber keine neue Seite', () => {
  const s = seiten(['Whg. 1', 'Whg. 1', 'Whg. 1', 'Whg. 2']);
  assert.deepEqual(s.map(p => p.map(x => x.heading)), [['Whg. 1', null], [null, 'Whg. 2']]);
});
test('Bildseiten: „jeder Abschnitt auf neuer Seite“ bricht vor dem neuen Abschnitt um', () => {
  const s = seiten(['Whg. 1', 'Whg. 2', 'Whg. 2', 'Whg. 2', 'Whg. 3'], { secPage: true });
  assert.deepEqual(s.map(p => p.map(x => x.i)), [[0], [1, 2], [3], [4]]);
  assert.equal(seiten(['', 'Whg. 1', 'Whg. 1'], { secPage: true }).length, 2, 'Fotos ohne Abschnitt vorn, dann neuer Abschnitt');
});
test('Bildseiten: nach einem Abschnitt wieder ohne (nächster Ordner) – neue Seite ohne Überschrift (Dr. S, 2.23.2)', () => {
  for (const secPage of [false, true]) assert.deepEqual(seiten(['Whg. 1', '', '', '', 'Whg. 1'], { secPage }).map(p => p.map(x => x.i)), secPage ? [[0], [1, 2], [3], [4]] : [[0], [1, 2], [3, 4]]);
  assert.deepEqual(seiten(['Whg. 1', '', ''], { secPage: true }).map(p => p.map(x => x.heading)), [['Whg. 1'], [null, null]]);
  assert.equal(seiten(['', '', '']).length, 2, 'ganz ohne Abschnitte unverändert');
});

test('Grund: Probe, Übersicht, Markierung – sonst keiner', () => {
  assert.equal(c.fotoGrund(foto('EG Küche, Decke', 'P3')), 'probe');
  assert.equal(c.fotoGrund(foto('EG Küche, Übersicht')), 'uebersicht');
  assert.equal(c.fotoGrund(foto('EG Küche, Decke', '', { markiert: true })), 'markiert');
  assert.equal(c.fotoGrund(foto('EG Küche, Decke, verrußt')), '');
  assert.equal(c.fotoGrund(foto('')), '');
  assert.equal(c.fotoGrund({}), '', 'fehlende Felder');
});
test('Grund Übersicht: Schreibweise egal, auch „Gesamtansicht“ (wie „Alles dabei?“ am Handy)', () => {
  for (const t of ['übersicht vom Fenster', 'ÜBERSICHT', 'Flur – Übersichtsfoto', 'Gesamtansicht Halle', 'U\u0308bersicht']) assert.equal(c.fotoGrund(foto(t)), 'uebersicht', t);
  for (const t of ['Übersee-Kiste', 'Ansicht von Norden', 'Decke']) assert.equal(c.fotoGrund(foto(t)), '', t);
});
test('Grund: Probe geht vor Übersicht, Übersicht vor Markierung; Leerzeichen sind keine Probe', () => {
  assert.equal(c.fotoGrund(foto('Übersicht', 'P1', { markiert: true })), 'probe');
  assert.equal(c.fotoGrund(foto('Übersicht', '', { markiert: true })), 'uebersicht');
  assert.equal(c.fotoGrund(foto('Decke', '   ')), '');
});

test('Vorschlag: Fotos mit Grund bleiben, alle anderen werden „Weg“', () => {
  const p = roh(c.wesentlichPlan([foto('EG Küche, Übersicht'), foto('EG Küche, Decke', 'P1'), foto('EG Küche, Wand'), foto(''), foto('Riss', '', { markiert: true }), foto('EG Flur, Übersicht')]));
  assert.deepEqual(p.weg, [false, false, true, true, false, false]);
  assert.deepEqual(p.zahl, { probe: 1, uebersicht: 2, markiert: 1 });
  assert.equal(p.ohneText, 1, 'ein abgewähltes Foto hat noch keine Beschreibung');
  assert.equal(p.keins, false);
});
test('Vorschlag: feste Fotos (Asbest) bleiben, wie sie sind, und zählen nicht mit', () => {
  const p = roh(c.wesentlichPlan([foto('Übersicht'), foto('Fensterkitt', '', { fest: true }), foto('Bodenbelag', 'A1', { fest: true }), foto('Wand')]));
  assert.deepEqual(p.weg, [false, null, null, true]);
  assert.deepEqual(p.zahl, { probe: 0, uebersicht: 1, markiert: 0 });
});
test('Vorschlag: kennt FotoKit bei keinem Foto einen Grund, schlägt es nichts vor', () => {
  const p = roh(c.wesentlichPlan([foto(''), foto('Decke'), foto('Bodenbelag', 'A1', { fest: true })]));
  assert.equal(p.keins, true);
  assert.equal(roh(c.wesentlichPlan([])).keins, true);
});

console.log(`OK (${n} Tests)`);
