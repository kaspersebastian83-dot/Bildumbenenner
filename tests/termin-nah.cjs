// FotoKit 2.7.2 – Fehlersuche Dezember 2026, Lauf 1: die reinen Rechen-Hilfen zu F1 und F8 aus index.html (echter Code, ohne Browser).
//  F1 naheTermine: höchstens TERMIN_NAH_TAGE (3) Tage daneben, nicht am selben Tag, nächster zuerst, bei Gleichstand die kleinere
//     Nummer; über den Jahreswechsel; Termine ohne gültiges Datum zählen nicht.
//  F8 lkDatumIso / andererTerminProben: beide Schreibweisen des Probenahmedatums; Hinweis nur bei mehreren Terminen, Foto mit Termin
//     und Probendatum, das zu einem Termin passt; zwei Termine am selben Tag gelten als derselbe Tag (wie PlanKit T13).
// node tests/termin-nah.cjs
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Ortstermine = require('../ortstermine.js');
const source = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const teil = (a, b) => { const i = source.indexOf(a), j = source.indexOf(b, i); assert.ok(i >= 0 && j > i, 'Abschnitt fehlt: ' + a); return source.slice(i, j); };

function mit(pj){
  const ctx = { OT: Ortstermine, S: { proj: { nr: '26.9999' } }, PJ: { data: pj } };
  vm.createContext(ctx);
  vm.runInContext(teil('/** Ortstermine des Projekts:', '/** O8:') +
    '\nthis.api = { termine, naheTermine, lkDatumIso, andererTerminProben, TERMIN_NAH_TAGE };', ctx);
  return ctx.api;
}
const pj = (t1, ...weitere) => ({ ortstermin: t1, weitereOrtstermine: weitere.map((datum, i) => ({ id: 't' + (i + 2), datum, bezeichnung: '', wer: '' })) });
const ids = l => JSON.parse(JSON.stringify(l.map(t => t.id)));   // Arrays aus dem vm-Kontext (anderer Realm)
let n = 0; const test = (name, fn) => { fn(); n++; console.log('OK Termin nah:', name); };

test('die Grenze ist eine Zahl an einer Stelle: 3 Tage', () => {
  assert.equal(mit(pj('2026-11-18')).TERMIN_NAH_TAGE, 3);
  assert.equal((source.match(/TERMIN_NAH_TAGE\s*=/g) || []).length, 1, 'nur eine Zuweisung');
});

test('F1: 1 Tag neben Termin 2 → Termin 2; 3 Tage → ja; 4 Tage → nein; gleicher Tag zählt nicht', () => {
  const a = mit(pj('2026-11-18', '2026-11-27'));
  assert.deepEqual(ids(a.naheTermine('2026-11-28')), ['t2']);
  assert.deepEqual(ids(a.naheTermine('2026-11-30')), ['t2'], '3 Tage');
  assert.deepEqual(ids(a.naheTermine('2026-12-01')), [], '4 Tage');
  assert.deepEqual(ids(a.naheTermine('2026-11-23')), [], '5 bzw. 4 Tage');
  assert.deepEqual(ids(a.naheTermine('2026-11-27')), [], 'passt genau – kein „nah“');
  assert.deepEqual(ids(a.naheTermine('2026-11-15')), ['t1'], 'auch vor dem Termin');
  assert.deepEqual(ids(a.naheTermine('kein Datum')), []);
});

test('F1: mehrere nah → nächster zuerst, Gleichstand nach Nummer; Jahreswechsel; Termin ohne Datum zählt nicht', () => {
  assert.deepEqual(ids(mit(pj('2026-11-25', '2026-11-27')).naheTermine('2026-11-28')), ['t2', 't1']);
  assert.deepEqual(ids(mit(pj('2026-11-30', '2026-11-26')).naheTermine('2026-11-28')), ['t1', 't2'], 'gleich weit: kleinere Nummer zuerst');
  assert.deepEqual(ids(mit(pj('2026-12-30')).naheTermine('2027-01-02')), ['t1'], '3 Tage über den Jahreswechsel');
  assert.deepEqual(ids(mit(pj('', '2026-11-27')).naheTermine('2026-11-28')), ['t2'], 'Termin 1 ohne Datum');
});

test('F8: Probenahmedatum in beiden Schreibweisen', () => {
  const a = mit(pj('2026-11-18'));
  assert.equal(a.lkDatumIso('2026-11-18'), '2026-11-18');
  assert.equal(a.lkDatumIso('18.11.2026'), '2026-11-18');
  assert.equal(a.lkDatumIso('8.1.2027'), '2027-01-08');
  assert.equal(a.lkDatumIso(' 18.11.2026 '), '2026-11-18');
  for (const x of ['', null, undefined, '31.11.2026', '18.11.26', '2026-13-01', 'unbekannt', 20261118]) assert.equal(a.lkDatumIso(x), '', String(x));
});

test('F8: Hinweis nur, wenn beide Seiten bekannt sind und die Termine verschieden', () => {
  const a = mit(pj('2026-11-18', '2026-11-27'));
  const daten = new Map([['P1', '2026-11-18'], ['P2', '18.11.2026'], ['P3', '2026-11-27'], ['P4', '2026-11-23'], ['P5', '']]);
  const r = (ft, nrs) => [...a.andererTerminProben(ft, nrs, daten).map(x => `${x.nr}:${x.datum}:${x.termin.id}`)];
  assert.deepEqual(r('t2', ['P1', 'P2', 'P3', 'P4', 'P5', 'P9']), ['P1:2026-11-18:t1', 'P2:2026-11-18:t1']);
  assert.deepEqual(r('t1', ['P3']), ['P3:2026-11-27:t2']);
  assert.deepEqual(r('t1', ['P1', 'P2']), [], 'gleicher Termin');
  assert.deepEqual(r(null, ['P1']), [], 'Foto ohne Termin');
  assert.deepEqual(r('t7', ['P1']), [], 'Termin gibt es nicht (mehr)');
  assert.equal(mit(pj('2026-11-18')).andererTerminProben('t1', ['P3'], daten).length, 0, 'ein Termin: nie');
  // zwei Termine am selben Tag: Foto an t3 (27.11.), Probe vom 27.11. → derselbe Tag, kein Hinweis
  const b = mit(pj('2026-11-18', '2026-11-27', '2026-11-27'));
  assert.equal(b.andererTerminProben('t3', ['P3'], daten).length, 0);
});

console.log(`OK Termin nah: ${n} Fälle bestanden.`);
