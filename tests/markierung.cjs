// FotoKit 2.12.0 / Vor Ort 1.3.0 – Markieren im Foto: node tests/markierung.cjs
// Der Block „MARKIERUNG v1“ (prüfen, zeichnen) muss in vorort.html und index.html byte-gleich sein; dazu die Regeln für die Daten aus der ZIP
// (fremde Eingabe) und die Lage der gezeichneten Formen. Nur erfundene Werte.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const lies = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const block = (html, f) => { const m = html.match(/\/\* MARKIERUNG v1[\s\S]*?\/\* Ende MARKIERUNG v1 \*\//g); assert.equal(m && m.length, 1, f + ': genau ein Block'); return m[0]; };
const a = block(lies('vorort.html'), 'vorort.html'), b = block(lies('index.html'), 'index.html');
let n = 0; const test = (name, f) => { f(); n++; console.log('OK Markierung: ' + name); };
const c = {}; vm.runInNewContext(a + '\nObject.assign(this, { markSauber, markPfad, markSvg, MARK_MAX, MARK_ROT });', c);
const roh = x => JSON.parse(JSON.stringify(x));
const kreis = { art: 'oval', x: .5, y: .25, rx: .1, ry: .2 }, pfeil = { art: 'pfeil', x1: .1, y1: .9, x2: .6, y2: .4 };

test('Block in beiden Apps byte-gleich', () => assert.equal(a, b));
test('Gültige Formen bleiben, fremde Felder fallen weg', () =>
  assert.deepEqual(roh(c.markSauber([kreis, { ...pfeil, farbe: '"><script>' }])), [kreis, pfeil]));
test('Unbrauchbares wird verworfen, Zahlen werden begrenzt und gerundet', () => {
  for (const x of [undefined, null, 'x', {}, 7]) assert.deepEqual(roh(c.markSauber(x)), []);
  assert.deepEqual(roh(c.markSauber([null, 1, {}, { art: 'text', x: 1 }, { art: '__proto__' }, { ...kreis, x: '0.5' }, { ...kreis, rx: 0 }, { ...kreis, ry: -1 }, { ...kreis, x: NaN }, { ...pfeil, y2: undefined }, { ...pfeil, x2: .1, y2: .9 }])), []);
  assert.deepEqual(roh(c.markSauber([{ ...kreis, x: 7, y: -3, rx: .123456 }])), [{ art: 'oval', x: 1, y: 0, rx: .1235, ry: .2 }]);
});
test('Höchstens MARK_MAX Formen', () => assert.equal(c.markSauber(Array(500).fill(kreis)).length, c.MARK_MAX));
test('Oval und Pfeil liegen an der richtigen Stelle', () => {
  assert.match(c.markPfad(kreis, 1000, 400), /^M400 100a100 80 0 1 0 200 0a100 80 0 1 0 -200 0Z$/);
  assert.match(c.markPfad(pfeil, 1000, 500), /^M100 450L600 200M[\d.e-]+ [\d.e-]+L600 200L[\d.e-]+ [\d.e-]+$/, 'Spitze am Ende');
});
test('Gezeichnet wird weiß unter rot, im SVG steht nur Berechnetes', () => {
  const s = c.markSvg(c.markSauber([kreis]), 1000, 400);
  assert.match(s, new RegExp(`^<path d="[^"<>]+" fill="none" stroke="#fff" stroke-width="[\\d.]+"[^>]*/><path [^>]*stroke="${c.MARK_ROT}"[^>]*/>$`));
});
console.log(n + ' Markierungs-Tests bestanden');
