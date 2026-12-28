// FotoKit 2.10.0 – eigene Asbest-Nummern A1, A2 … (LabelKit 5.12.0: asbestNummern "A"). Ohne das Feld alles wie bisher (storno-proben.cjs,
// bohrkern-fotos.cjs). Nur erfundene Daten. node tests/asbest-nummern.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const a = html.indexOf('const normProbe = '), b = html.indexOf('const geisterAktiv = ');
assert.ok(a > 0 && b > a, 'Block normProbe … probeAusBeschreibung in index.html');
const ctx = { S: { view: [] }, cfg: { probe: true } };
vm.runInNewContext(html.slice(a, b) + `
this.normProbe = normProbe; this.labelkitProben = labelkitProben; this.bohrkernNummern = bohrkernNummern; this.fotoProben = fotoProben;
this.vorschlagFuer = vorschlagFuer; this.unbekannteProben = unbekannteProben; this.lkNummern = lkNummern; this.LK = LK; this.asbestAuto = typeof asbestAuto === 'function' ? asbestAuto : () => undefined;
this.setLK = d => { LK.storniert = new Set(); LK.proben = labelkitProben(d, LK.storniert); LK.datei = 'x_Daten.json'; };`, ctx);
const { normProbe, fotoProben, vorschlagFuer, unbekannteProben, lkNummern, setLK, LK, asbestAuto } = ctx;
const P = x => JSON.parse(JSON.stringify(x));
let n = 0; const ok = (t, fn) => { fn(); n++; console.log('OK Asbest-Nummern: ' + t); };
const FEST = { am: '2026-12-10T08:00:00.000Z', anlass: 'Etiketten' };
const lk = o => Object.assign({ projekt: { nr: '99.9001' }, asbestNummern: 'A', chloridProben: [], sonstigeProben: [],
  proben: [{ _nr: 1, z2: 'EG Küche', z3: 'Decke', nrFest: FEST }, { _nr: 2, z2: 'EG Flur', z3: 'Wand', nrFest: FEST }],
  asbestProben: [{ _nr: 1, z2: 'Keller', z3: 'Putz', nrFest: FEST }, { _nr: 2, z2: 'Bad', z3: 'Fliesenkleber', nrFest: FEST, storniert: { am: '2026-12-11', kuerzel: 'Tst', grund: 'doppelt' } }] }, o);

ok('normProbe: „A5“, „a05“, „Probe A5“ → A5; P-Formen unverändert', () => {
  assert.equal(normProbe('A5'), 'A5'); assert.equal(normProbe('a05'), 'A5'); assert.equal(normProbe('Probe A5'), 'A5');
  assert.equal(normProbe('P 3a'), 'P3a'); assert.equal(normProbe('Probe 4'), 'P4'); assert.equal(normProbe('EG-WZ-B-7'), 'EG-WZ-B-7');
});
ok('LabelKit mit A-Nummern: P1/P2 und A1 angeboten, A2 storniert, eigener Kreis', () => {
  setLK(lk());
  assert.deepEqual(P([...LK.proben.keys()]), ['P1', 'P2', 'A1']);
  assert.deepEqual(P([...LK.storniert]), ['A2']);
  assert.deepEqual(P([...LK.nummern].sort()), ['A1', 'A2', 'P1', 'P2']);
  assert.equal(LK.asbestA, true);
});
ok('Foto „A1“: Vorschlag mit LabelKit-Text, bekannte Nummer, gemerkt wie P-Nummern', () => {
  setLK(lk());
  assert.equal(vorschlagFuer({ desc: '' }, 'A1'), 'A1 Keller Putz');
  assert.equal(vorschlagFuer({ desc: '' }, 'P1'), 'P1 EG Küche Decke');
  assert.deepEqual(P(unbekannteProben('A1, P2')), []);
  assert.deepEqual(P(unbekannteProben('A7')), ['A7'], 'A7 gibt es nicht');
  assert.deepEqual(P(lkNummern('P1, A1')), ['P1', 'A1']);
  assert.deepEqual(P(fotoProben('Probe A1; P2')), ['A1', 'P2']);
});
ok('ohne asbestNummern: wie bisher (Asbest im P-Kreis), „A1“ ist keine bekannte Nummer', () => {
  setLK(lk({ asbestNummern: undefined, asbestProben: [{ _nr: 3, z2: 'Keller', z3: 'Putz' }] }));
  assert.deepEqual(P([...LK.proben.keys()]), ['P1', 'P2', 'P3']);
  assert.equal(LK.asbestA, false);
  assert.deepEqual(P(unbekannteProben('A1')), [], 'A1 wird ohne A-Nummern nicht geprüft (wie bisher)');
  assert.equal(vorschlagFuer({ desc: '' }, 'A1'), '');
});
ok('Bohrkern-ID „A1“ bleibt Bohrkern, solange LabelKit keine A-Nummern hat', () => {
  const bk = new Map([['A1', ['P9']]]);
  setLK(lk({ asbestNummern: undefined }));
  assert.deepEqual(P(fotoProben('A1', bk)), ['P9']);
  setLK(lk());
  assert.deepEqual(P(fotoProben('A1', bk)), ['A1'], 'mit A-Nummern ist „A1“ die Asbestprobe');
});
ok('ohne A-Nummern: Bohrkern „A01“ und „A1“ bleiben verschieden (wie bis 2.9.0)', () => {
  const bk = new Map([['A1', ['P9']], ['A01', ['P10']]]);
  setLK(lk({ asbestNummern: undefined }));
  assert.deepEqual(P(fotoProben('A01', bk)), ['P10']);
  assert.deepEqual(P(fotoProben('A1', bk)), ['P9']);
  assert.deepEqual(P(fotoProben('a01')), ['A01'], 'unbekannt: Text wie geschrieben');
});
/* 2.20.0: Welche Fotos sind Asbest-Fotos? (eigene Bilddokumentation) */
const AF = (name, o) => asbestAuto(Object.assign({ name, ordner: '', probe: '', orig: '' }, o));
ok('Asbest-Foto: Probe A1, Asbestprobe mit P-Nummer, storniert, mehrere Proben', () => {
  setLK(lk());
  assert.equal(AF('x.jpg', { probe: 'A1' }), true); assert.equal(AF('x.jpg', { probe: 'P1' }), false); assert.equal(AF('x.jpg'), false);
  assert.equal(AF('x.jpg', { probe: 'A2' }), true, 'storniert: bleibt ein Asbest-Foto');
  assert.equal(AF('x.jpg', { probe: 'P1, A1' }), true);
  setLK(lk({ asbestNummern: undefined, asbestProben: [{ _nr: 3, z2: 'Keller', z3: 'Putz' }] }));
  assert.equal(AF('x.jpg', { probe: 'P3' }), true, 'Asbestprobe im P-Kreis'); assert.equal(AF('x.jpg', { probe: 'P2' }), false);
  assert.equal(AF('x.jpg', { probe: 'A1' }), false, 'LabelKit ohne A-Nummern: „A1“ ist ein Bohrkern');
});
ok('Asbest-Foto: aus AsbestKit (Dateiname, auch nach dem Umbenennen), Ordner „Asbest“, ohne LabelKit-Datei', () => {
  setLK(null); LK.datei = '';
  assert.equal(AF('99.9001_AsbestKit_q7x2k_E1_Foto_01.jpg'), true);
  assert.equal(AF('Fotos/Handy 28.12.2026/99.9001_AsbestKit_q7x2k_E1_Foto_01.jpg'), true);
  assert.equal(AF('03_Keller Putz.jpg', { orig: '99.9001_AsbestKit_q7x2k_E1_Foto_01.jpg' }), true);
  assert.equal(AF('Asbest Bilder/IMG_1.jpg', { ordner: 'Asbest Bilder' }), true); assert.equal(AF('Küche/IMG_1.jpg', { ordner: 'Küche' }), false);
  assert.equal(AF('asbestverdacht.jpg'), false, 'nur der Ordnername zählt, nicht die Beschreibung im Dateinamen');
  assert.equal(AF('x.jpg', { probe: 'A4' }), true, 'ohne LabelKit: A-Nummer = Asbest');
});
console.log(`${n} Prüfungen eigene Asbest-Nummern bestanden`);
