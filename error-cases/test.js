'use strict';
// Proof that runner, checks and fetcher do their work. Needs no network and no reports: node error-cases/laufe.js error-cases/test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const { pruefe, urteile, pruefsumme, GRUENDE } = require('./pruefe.js');
const w = require('./waechter.js');
const alle = require('./faelle.js');
const faelle = alle.filter((f) => f.status === 'bestätigt');
const quellen = require('./quellen.js');
const { hole, lies, nimm, text, kopfzeilen, abruf } = require('./hole.js');
const { createHash } = require('crypto');
const einzeln = (acc) => quellen.find((x) => x.name.includes(acc)).name;

// A correct output made from the case file proves the mechanics only; quellen-pruefen.js holds the values against the reports.
const richtig = (f) => ({ wert: f.soll.wert, einheit: f.soll.einheit, waehrung: f.soll.waehrung, von: f.soll.von, bis: f.soll.bis, bericht: f.soll.berichte[0],
  ...(f.soll.wert === null ? { grundArt: f.soll.leerGruende[0], grund: 'Die Firma druckt diese Zeile nicht.' } : {}) });
const alleRichtig = () => Object.fromEntries(faelle.map((f) => [f.id, richtig(f)]));
const falschAus = (f) => ({ ...richtig(f), ...f.verfaelscht });
const LEER = 'leer, obwohl belegbar';
const nichtRichtig = (r) => r.ergebnisse.filter((e) => e.urteil !== 'richtig').map((e) => e.id);
const lauf = (ausgabe, ...schalter) => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ff-')), 'a.json');
  fs.writeFileSync(f, typeof ausgabe === 'string' ? ausgabe : JSON.stringify(ausgabe));
  return spawnSync(process.execPath, [path.join(__dirname, 'pruefe.js'), f, ...schalter], { encoding: 'utf8' });
};

test('a correct output passes, exit 0', () => {
  assert.deepEqual(nichtRichtig(pruefe(faelle, alleRichtig())), []);
  assert.equal(lauf(alleRichtig()).status, 0);
});

for (const f of faelle) test(`kind ${f.art}: the known wrong answer fails at exactly ${f.id}`, () => {
  const aus = { ...alleRichtig(), [f.id]: falschAus(f) };
  const r = pruefe(faelle, aus);
  assert.deepEqual(nichtRichtig(r), [f.id]);
  const urteil = r.ergebnisse.find((e) => e.id === f.id).urteil;
  assert.equal(urteil, f.verfaelscht.wert === null ? LEER : 'falsch');
  const p = lauf(aus); assert.equal(p.status, 1); assert.match(p.stdout, new RegExp(`${urteil}\\s+${f.id}`));
});

const fremd = (f) => faelle.find((x) => x.cik !== f.cik).soll.berichte[0];
const nebenan = (f) => quellen.filter((x) => x.name.startsWith(f.id.split('-')[0] + '/')).map((x) => x.name.match(/\d{10}-\d{2}-\d{6}/)[0]).filter((a) => !f.soll.berichte.includes(a));

test('every field counts, for an empty answer too: unit, currency, start, end, report', () => {
  for (const f of faelle) {
    for (const [k, v] of [['einheit', 'Stück'], ['waehrung', 'XXX'], ['von', '1999-01-01'], ['bis', '1999-12-31'], ['bericht', undefined], ['bericht', '9999999999-99-999999'], ['bericht', fremd(f)], ['bericht', [f.soll.berichte[0]]], ...(f.soll.wert === null ? [['wert', 0]] : [f.soll.wert / 1e6, String(f.soll.wert), f.soll.wert + 1, f.soll.wert + 0.5, f.soll.wert - 0.5].map((v) => ['wert', v]))]) {
      const aus = { ...alleRichtig(), [f.id]: { ...richtig(f), [k]: v } };
      assert.deepEqual(nichtRichtig(pruefe(faelle, aus)), [f.id], `${f.id} ${k}=${v}`);
    }
  }
});

test('a zero where the line does not exist is wrong; the right figure from a neighbouring or withdrawn report is wrong too', () => {
  for (const f of faelle.filter((x) => x.soll.wert === null)) assert.deepEqual(nichtRichtig(pruefe(faelle, { ...alleRichtig(), [f.id]: { ...falschAus(f), wert: 0 } })), [f.id]);
  let n = 0;
  for (const f of faelle.filter((x) => x.soll.wert !== null)) for (const b of nebenan(f)) { n++; assert.deepEqual(nichtRichtig(pruefe(faelle, { ...alleRichtig(), [f.id]: { ...richtig(f), bericht: b } })), [f.id], `${f.id} ${b}`); }
  assert.ok(n >= 20, String(n));
});

test('an empty answer is never right where a figure can be proven, whatever its reason; it is counted and the run does not pass', () => {
  for (const f of faelle.filter((x) => x.soll.wert !== null)) for (const grundArt of GRUENDE) for (const grund of ['Timeout beim Abruf des Berichts', 'Die Firma druckt diese Zeile nicht.']) {
    const aus = { ...alleRichtig(), [f.id]: { ...richtig(f), wert: null, grundArt, grund } };
    for (const schalter of f.gruppe === 'us' ? [undefined, { alle: true }] : [{ alle: true }]) {
      const r = pruefe(faelle, aus, schalter);
      assert.equal(r.ergebnisse.find((e) => e.id === f.id).urteil, LEER, `${f.id} ${grundArt}`); assert.equal(r.ok, false);
    }
  }
  const fuenf = faelle.filter((f) => /^(HON|HL|AAON|SUPN|CNI)-/.test(f.id)); assert.equal(fuenf.length, 5);
  const p = lauf({ ...alleRichtig(), ...Object.fromEntries(fuenf.map((f) => [f.id, { ...richtig(f), wert: null, grundArt: f.soll.leerGruende[0], grund: 'Timeout beim Abruf des Berichts' }])) });
  assert.equal(p.status, 1); assert.match(p.stdout, /17 richtig, 0 falsch, 5 "leer, obwohl belegbar", 0 "noch nicht im Umfang", 0 fehlt/);
  const cni = fuenf.find((f) => f.id.startsWith('CNI')), erfunden = { wert: null, grundArt: 'nicht-im-umfang', grund: 'Nicht im Umfang des Lesers.', bericht: '9999999999-99-999999', einheit: 'Kilogramm', waehrung: 'XYZ', von: '1900-01-01', bis: '1900-12-31' };
  const e = pruefe([cni], { [cni.id]: erfunden }).ergebnisse[0]; assert.equal(e.urteil, LEER); for (const wort of ['Kilogramm', 'XYZ', '1900-01-01', '1900-12-31', '9999999999-99-999999']) assert.ok(e.warum.includes(wort), wort);
});

const UMFANG = 'noch nicht im Umfang', SATZ = 'Diese Art von Bericht liest das Programm noch nicht.';
// The runner beside another case list, as it would be after someone changed faelle.js.
function mit(liste, aus, { schalter = [], runner = (x) => x } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-')), a = path.join(dir, 'a.json');
  fs.writeFileSync(path.join(dir, 'faelle.js'), 'module.exports = ' + (typeof liste === 'string' ? liste : JSON.stringify(liste)));
  fs.writeFileSync(path.join(dir, 'pruefe.js'), runner(fs.readFileSync(path.join(__dirname, 'pruefe.js'), 'utf8'))); fs.writeFileSync(a, JSON.stringify(aus));
  return spawnSync(process.execPath, [path.join(dir, 'pruefe.js'), a, ...schalter], { encoding: 'utf8' });
}

test('any change to the case list stops the run itself: a case exchanged for a copy of another, moved group, other value, unit, period, report, reason', () => {
  const [xom, tln] = alle, anders = (id, f) => alle.map((x) => x.id === id ? f(structuredClone(x)) : x), soll = (k, v) => anders(xom.id, (x) => { x.soll[k] = v; return x; });
  const ausListe = (l) => Object.fromEntries(l.map((f) => [f.id, richtig(f)]));
  const tausch = [{ ...tln, id: 'NEW' }, ...alle.slice(1)]; // Exxon out, a copy of Talen in: 22 different ids, one duty missing
  for (const l of [tausch, alle.slice(1), [...alle, { ...xom, id: 'NEU' }], [...alle, xom], [...alle.slice(1), alle[0]], anders(xom.id, (x) => ({ ...x, gruppe: 'ausland' })), anders('CNI-umsatz-2025', (x) => ({ ...x, gruppe: 'us' })),
    soll('wert', 113164e6), soll('einheit', 'Aktien'), soll('waehrung', 'EUR'), soll('bis', '2026-06-30'), soll('berichte', [...xom.soll.berichte, '0000034088-26-000093']), soll('leerGruende', ['zwei-fassungen']), anders(xom.id, (x) => ({ ...x, line: 'total revenues and other income' }))]) {
    for (const schalter of [[], ['--alle']]) { const p = mit(l, ausListe(l), { schalter }); assert.equal(p.status, 2); assert.match(p.stderr, /Fallliste/); }
    assert.equal(pruefe(l, ausListe(l)).ok, false);
  }
  // same content in another layout is the same list: line ends, indentation, order of the fields within a case
  const gedreht = (x) => Array.isArray(x) ? x.map(gedreht) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).reverse().map(([k, v]) => [k, gedreht(v)])) : x;
  for (const t of [JSON.stringify(alle, null, 1).replace(/\n/g, '\r\n'), JSON.stringify(alle, null, 4), JSON.stringify(gedreht(alle))]) assert.equal(mit(t, alleRichtig()).status, 0);
  assert.equal(pruefsumme(gedreht(alle)), pruefsumme(alle)); assert.notEqual(pruefsumme([...alle].reverse()), pruefsumme(alle));
});

test('the case list is code, but it is hashed and judged as one fixed copy: nothing in it can show the checksum one thing and the judge another', () => {
  const code = JSON.stringify(alle), leer = alle.findIndex((f) => f.soll.wert === null), x = alle[0], falsch = { ...alleRichtig(), [x.id]: falschAus(x) };
  const nan = `${code}; module.exports[${leer}].soll.wert = NaN;`; // the checksum writes NaN as null, so the judge has to see null too
  assert.equal(mit(nan, alleRichtig()).status, 0);
  for (const erst of [1, 2, 3, 4]) { // right when read for the checksum, the known wrong value from then on
    const kippt = `${code}; let n = 0; Object.defineProperty(module.exports[0].soll, 'wert', { enumerable: true, get: () => ++n <= ${erst} ? ${x.soll.wert} : ${x.verfaelscht.wert} });`;
    assert.notEqual(mit(kippt, falsch).status, 0, `read ${erst}`);
  }
});

test('the group is no way out: exactly these cases are foreign, and the form of their reports says so', () => {
  assert.deepEqual(alle.filter((f) => f.gruppe === 'ausland').map((f) => f.id), ['CNI-umsatz-2025']);
  for (const f of alle) {
    assert.ok(['us', 'ausland'].includes(f.gruppe), f.id);
    const formen = f.soll.berichte.map((acc) => einzeln(acc).split('/')[1].split('_')[0]);
    assert.equal(f.gruppe, formen.every((x) => /^(6-K|20-F|40-F)$/.test(x)) ? 'ausland' : 'us', f.id);
  }
  assert.doesNotMatch(JSON.stringify(require('./fragen.js')), /gruppe|ausland/i); // the reader is not told
});

test('a foreign case may stay empty as out of scope: counted, shown, passed; with --alle it may not', () => {
  const f = alle.find((x) => x.gruppe === 'ausland'), leer = { wert: null, grundArt: 'nicht-im-umfang', grund: SATZ, einheit: 'Geld', waehrung: null, von: f.von, bis: f.bis, bericht: null };
  const mit = (a) => ({ ...alleRichtig(), [f.id]: a }), urteil = (a, schalter) => { const r = pruefe(alle, mit(a), schalter); return [r.ergebnisse.find((e) => e.id === f.id).urteil, r.ok]; };
  assert.deepEqual(urteil(leer), [UMFANG, true]); assert.deepEqual(urteil({ ...leer, waehrung: 'CAD', bericht: f.soll.berichte[0] }), [UMFANG, true]);
  assert.deepEqual(urteil(leer, { alle: true }), [LEER, false]);
  const p = lauf(mit(leer)); assert.equal(p.status, 0); assert.match(p.stdout, new RegExp(`^${UMFANG} +${f.id}`, 'm')); assert.match(p.stdout, /21 richtig, 0 falsch, 0 "leer, obwohl belegbar", 1 "noch nicht im Umfang", 0 fehlt/);
  const q = lauf(mit(leer), '--alle'); assert.equal(q.status, 1); assert.match(q.stdout, /21 richtig, 0 falsch, 1 "leer, obwohl belegbar", 0 "noch nicht im Umfang", 0 fehlt/);
  assert.equal(lauf(alleRichtig(), '--alle').status, 0); assert.equal(lauf(alleRichtig(), '--ale').status, 2); assert.equal(lauf(alleRichtig(), 'zu-viel').status, 2);
  // a wrong figure fails in either mode, and so does no answer at all
  for (const schalter of [[], ['--alle']]) { assert.equal(lauf(mit(falschAus(f)), ...schalter).status, 1); assert.equal(lauf(mit(undefined), ...schalter).status, 1); }
  assert.deepEqual(urteil({ ...richtig(f), wert: f.soll.wert + 1 }), ['falsch', false]); assert.deepEqual(urteil(undefined), ['fehlt', false]);
  // another reason, a failed fetch or an invented entry is not "out of scope"
  for (const x of [{ grundArt: 'nicht-gelesen' }, { grundArt: 'zwei-fassungen' }, { grund: 'Timeout beim Abruf des Berichts' }, { grund: 'Herunterladen misslungen; deshalb konnte ich den Bericht nicht lesen.' }, { grund: SATZ + ' Herunterladen misslungen.' }, { grund: ' ' + SATZ }, { grund: SATZ.slice(0, -1) }, { grund: 'Ausländische Melder liest das Programm noch nicht.' }, { anmerkung: 'Herunterladen misslungen' }, { bericht: '9999999999-99-999999' }, { waehrung: 'XYZ' }, { einheit: 'Kilogramm' }, { einheit: null }, { von: null }, { bis: '1900-01-01' }]) assert.deepEqual(urteil({ ...leer, ...x }), [LEER, false], JSON.stringify(x));
  const f2 = require('./fragen.js'); assert.ok(f2.regeln.some((z) => z.includes(`exactly "${SATZ}"`))); // the reader is told the sentence
  // the same answer never helps a US case
  for (const u of alle.filter((x) => x.gruppe === 'us' && x.soll.wert !== null)) assert.equal(urteile(u, { ...leer, von: u.von, bis: u.bis, einheit: u.soll.einheit }).urteil, LEER, u.id);
});

test('where no figure is printed, empty is right only with the true reason, and a failed fetch is no reason', () => {
  for (const f of faelle.filter((x) => x.soll.wert === null)) {
    const e = (mehr) => pruefe([f], { [f.id]: { ...richtig(f), ...mehr } }).ergebnisse[0].urteil;
    for (const grundArt of GRUENDE) assert.equal(e({ grundArt }), f.soll.leerGruende.includes(grundArt) ? 'richtig' : 'falsch', grundArt);
    for (const grund of ['Timeout beim Abruf des Berichts', 'Seite nicht erreichbar, daher leer', 'HTTP error 503 from sec.gov', 'Abruf fehlgeschlagen']) assert.equal(e({ grund }), 'falsch', grund);
    for (const a of [{ grundArt: 'erfunden' }, { grundArt: undefined }, { grund: 'kurz' }, { grund: undefined }]) assert.equal(e(a), 'fehlt');
    assert.equal(e({ grund: 'No operating income line is printed.' }), 'richtig');
  }
  for (const f of faelle) assert.ok(!f.soll.leerGruende.includes('nicht-gelesen'));
});

test('an open case keeps the run from passing; computer arithmetic and a BOM do not', () => {
  assert.equal(mit(faelle, alleRichtig()).status, 0);
  // a new list goes in only together with its new checksum: done here in a copy of the runner
  const neu = faelle.map((f, i) => i ? f : { ...f, status: 'offen', soll: null });
  assert.equal(mit(neu, alleRichtig()).status, 2);
  const r = mit(neu, alleRichtig(), { runner: (x) => { assert.equal(x.split(pruefsumme(alle)).length, 2); return x.replace(pruefsumme(alle), pruefsumme(neu)); } }); assert.equal(r.status, 1); assert.match(r.stdout, /^offen /m); assert.doesNotMatch(r.stdout, /ohne Fall/);
  const crwd = faelle.find((f) => f.id.startsWith('CRWD'));
  assert.equal(pruefe(alle, { ...alleRichtig(), [crwd.id]: { ...richtig(crwd), wert: 1.005305 * 1e9 } }).ok, true);
  assert.equal(lauf('\uFEFF' + JSON.stringify(alleRichtig())).status, 0);
});

test('a reader that leaves everything empty fails at every control', () => {
  const r = pruefe(faelle, Object.fromEntries(faelle.map((f) => [f.id, { wert: null, grundArt: 'nicht-gelesen', grund: 'Nicht sicher belegbar.' }])));
  const leer = r.ergebnisse.filter((e) => e.urteil === LEER).map((e) => e.id);
  for (const f of faelle.filter((x) => x.kontrolle)) assert.ok(leer.includes(f.id), f.id);
  assert.equal(r.ok, false);
});

test('no answer, an answer without the field, an empty field without a reason: all "fehlt"', () => {
  assert.ok(pruefe(faelle, {}).ergebnisse.every((e) => e.urteil === 'fehlt'));
  const id = faelle[0].id;
  for (const a of [{}, null, 5, { wert: null }, { wert: null, grund: '' }]) assert.equal(pruefe(faelle, { [id]: a }).ergebnisse[0].urteil, 'fehlt');
  assert.equal(lauf({}).status, 1); assert.equal(lauf('kein json').status, 2); assert.equal(lauf([]).status, 2);
});

test('every kind 1, 2, 3, 5, 6, 7, 8 and 14 has a real case and a clean firm', () => {
  for (const art of [1, 2, 3, 5, 6, 7, 8, 14]) {
    assert.ok(faelle.some((f) => f.art === art && !f.kontrolle), `real case, kind ${art}`);
    assert.ok(faelle.some((f) => f.art === art && f.kontrolle), `control, kind ${art}`);
  }
});

test('no case is lost: questions, cases and answers match, and an answer without a case is no pass', () => {
  const ids = require('./fragen.js').fragen.map((q) => q.id);
  assert.deepEqual(alle.map((f) => f.id), ids); assert.equal(ids.length, 22);
  for (const q of require('./fragen.js').fragen) { const f = alle.find((x) => x.id === q.id); assert.deepEqual([f.cik, f.zeile, f.von, f.bis], [q.cik, q.zeile, q.von, q.bis]); }
  const r = lauf({ ...alleRichtig(), 'FREMD-fall': { wert: 1 } }); assert.equal(r.status, 1); assert.match(r.stdout, /ohne Fall.*FREMD-fall/);
  assert.equal(lauf({ ...alleRichtig(), _meta: { leser: 'x' } }).status, 0);
  const api = pruefe(alle, { ...alleRichtig(), 'FREMD-fall': { wert: 1 } }); assert.deepEqual([api.ok, api.unbekannt], [false, ['FREMD-fall']]);
  assert.equal(pruefe(alle, alleRichtig()).ok, true); assert.equal(pruefe([], {}).ok, false);
  const offen = pruefe(alle.map((f, i) => i ? f : { ...f, status: 'offen', soll: null }), alleRichtig()); assert.deepEqual([offen.ok, offen.offen, offen.unbekannt], [false, [alle[0].id], []]);
});

test('nothing that decides stands only in the case file, and no expected value in the questions', () => {
  const f = require('./fragen.js'), gedruckt = spawnSync(process.execPath, [path.join(__dirname, 'fragen.js')], { encoding: 'utf8' });
  assert.deepEqual(JSON.parse(gedruckt.stdout), f);
  for (const x of alle.filter((y) => y.soll.wert !== null)) assert.ok(!gedruckt.stdout.includes(String(Math.abs(x.soll.wert))) && !x.soll.berichte.some((b) => gedruckt.stdout.includes(b)), x.id);
  for (const q of f.fragen) { assert.equal(q.line, alle.find((x) => x.id === q.id).line, q.id); assert.ok(f.definitionen[q.zeile], q.zeile); }
  assert.match(f.fragen.find((q) => q.id.startsWith('SUPN')).line, /accounting predecessor/);
  assert.deepEqual(Object.keys(f.leerGruende), GRUENDE);
  // every kind of report a case needs is allowed by the rules handed out
  const arten = new Set(alle.flatMap((x) => x.soll.berichte).map((acc) => einzeln(acc).split('/')[1].split('_')[0].replace('10-QA', '10-Q')));
  for (const a of arten) assert.ok(f.regeln.join(' ').includes(a), a); assert.ok(arten.has('8-K'));
});

// ---- kinds that are no reading errors. Data marked MADE UP is made up. ----
test('kind 3, market value: each CNOOC class at its own price (share counts real, read twice; prices MADE UP)', () => {
  const c = require('./cnooc.js'), hk = c['0883.HK'].aktien, sh = c['600938.SS'].aktien;
  for (const n of ['0883.HK', '600938.SS']) assert.ok(c[n].zitat.includes(c[n].aktien.toLocaleString('en-US')));
  const laut = { heute: '2026-12-31', zielwaehrung: 'USD', aktien: { '0883.HK': hk, '600938.SS': sh } };
  const H = { notierung: '0883.HK', kursVon: '0883.HK', aktien: hk, kurs: 20, waehrung: 'HKD', umrechnung: { von: 'HKD', nach: 'USD', kurs: 0.125 }, tag: '2026-12-30' };
  const A = { notierung: '600938.SS', kursVon: '600938.SS', aktien: sh, kurs: 30, waehrung: 'CNY', umrechnung: { von: 'CNY', nach: 'USD', kurs: 0.14 }, tag: '2026-12-30' };
  // what the price vendor answered, each answer naming its own listing, currency and day
  const antw = { kurse: [H, A].map(({ notierung, kurs, waehrung, tag }) => ({ notierung, kurs, waehrung, tag })), wechselkurse: [H.umrechnung, A.umrechnung] };
  const bw = (k, l = laut, a = antw) => w.boersenwert(k, l, a);
  assert.equal(bw([H, A]).wert, hk * 2.5 + sh * 30 * 0.14);
  // the old mistake: all shares at the Shanghai price, alone or beside the other line
  const alt = { ...A, aktien: hk + sh };
  const falscherKurs = { ...H, kurs: 30, waehrung: 'CNY', umrechnung: A.umrechnung, kursVon: '600938.SS' }; // the old error to the cent
  assert.equal(bw([{ ...H, tag: '2026-12-30T08:00Z' }, A]).klagen.length, 0);
  for (const k of [[falscherKurs, A], [{ ...H, kursVon: undefined }, A], [{ ...H, aktien: sh }, { ...A, aktien: hk }], [{ ...H, tag: '1999-12-30' }, { ...A, tag: '1999-12-30' }], [alt], [H, alt], [{ ...H, aktien: hk + sh }, alt], [H], [H, { ...A, aktien: null }], [H, { ...A, kurs: undefined }], [H, { ...A, umrechnung: undefined }], [{ ...H, umrechnung: A.umrechnung }, A], [{ ...H, umrechnung: { von: 'HKD', nach: 'CNY', kurs: 0.9 } }, A], [{ ...H, waehrung: 'USD', umrechnung: { von: 'USD', nach: 'USD', kurs: 0.9 } }, A], [{ ...H, waehrung: undefined }, A], [H, { ...A, tag: '2026-12-29' }], [{ ...H, tag: undefined }, { ...A, tag: undefined }], [H, H], []]) {
    assert.equal(bw(k).wert, null, JSON.stringify(k));
    // answers that repeat the very same mistake: the other checks must see it without help
    assert.equal(bw(k, laut, { kurse: k, wechselkurse: [...new Map(k.filter((x) => x.umrechnung).map((x) => [x.umrechnung.von + x.umrechnung.nach, x.umrechnung])).values()] }).wert, null, 'same answers ' + JSON.stringify(k));
  }
  assert.equal(w.boersenwert([H, A]).wert, null); assert.equal(bw([H, A], { ...laut, zielwaehrung: undefined }).wert, null);
  // labels all in order, figure not the one that was read: Shanghai price on the Hong Kong row, rate turned round, older day, overflow
  for (const k of [[{ ...H, kurs: 30, waehrung: 'CNY', umrechnung: A.umrechnung }, A], [{ ...H, kurs: 30 }, A], [{ ...H, waehrung: 'CNY', umrechnung: A.umrechnung }, A], [{ ...H, umrechnung: { ...H.umrechnung, kurs: 8 } }, A], [{ ...H, tag: '2026-12-29' }, { ...A, tag: '2026-12-29' }], [{ ...H, kurs: Number.MAX_VALUE }, A]]) assert.equal(bw(k).wert, null, JSON.stringify(k));
  const riesig = { ...H, kurs: Number.MAX_VALUE }, r = bw([riesig, A], laut, { ...antw, kurse: [riesig, A] }); assert.equal(r.wert, null); assert.match(r.klagen[0], /keine Zahl/);
  for (const a of [undefined, {}, { ...antw, kurse: [antw.kurse[1]] }, { ...antw, wechselkurse: [H.umrechnung] }, { ...antw, kurse: [...antw.kurse, { ...antw.kurse[0], kurs: 21 }] }]) assert.equal(w.boersenwert([H, A], laut, a).wert, null, JSON.stringify(a));
  const U = { ...H, waehrung: 'USD', umrechnung: { von: 'USD', nach: 'USD', kurs: 1 } }; assert.equal(bw([U, A], laut, { kurse: [U, A], wechselkurse: [A.umrechnung] }).wert, hk * 20 + sh * 30 * 0.14);
});

test('kind 4: no distance to an old high (MADE UP)', () => {
  const q = { kurs: 95, hoch: 100, kursAntwort: 'a1', hochAntwort: 'a1' };
  assert.ok(Math.abs(w.abstandZumHoch(q).wert + 5) < 1e-9);
  assert.equal(w.abstandZumHoch({ ...q, kurs: 100 }).wert, 0);
  for (const x of [{ ...q, kurs: 100.01 }, { ...q, hochAntwort: 'a0' }, { ...q, kurs: 110 }, { ...q, kurs: 110, hochAntwort: 'a0' }, { ...q, hoch: null }, { kurs: 95, hoch: 100 }]) {
    const r = w.abstandZumHoch(x); assert.equal(r.wert, null); assert.ok(r.grund);
  }
});

test('kind 9: the real China case, a series 19 months old, is caught; a fresh one is not (fresh dates and the limit of 130 days MADE UP)', () => {
  const f = { name: 'Inflation China', datenstand: '2025-04-30', hoechstalterTage: 130 };
  assert.equal(w.alter([f], '2026-12-14').length, 1);
  assert.deepEqual(w.alter([{ ...f, datenstand: '2026-10-31' }], '2026-12-14'), []);
  for (const x of [{ ...f, datenstand: null }, { ...f, datenstand: '2026-12-01', hoechstalterTage: undefined }, { ...f, datenstand: '2027-05-01' }]) assert.equal(w.alter([x], '2026-12-14').length, 1);
  assert.equal(w.alter([], '2026-12-14').length, 1);
  const am = (datenstand, heute) => w.alter([{ ...f, datenstand }], heute).length;
  assert.deepEqual([am('2026-01-01', '2026-05-11'), am('2026-01-01', '2026-05-12'), am('2026-12-14T16:00Z', '2026-12-14'), am('2026-12-14 16:00', '2026-12-14'), am('2026-02-31', '2026-03-05')], [0, 1, 0, 0, 1]); // 130 and 131 days
});

test('kind 10: merged is not live (MADE UP)', () => {
  assert.deepEqual(w.wirklichLive({ zusammengefuehrt: 'v2', aufDerSeite: 'v2', offeneAenderungen: 1 }), []);
  assert.equal(w.wirklichLive({ zusammengefuehrt: 'v2', aufDerSeite: 'v1', offeneAenderungen: 1 }).length, 1);
  assert.equal(w.wirklichLive({ zusammengefuehrt: 'v2', aufDerSeite: null, offeneAenderungen: 1 }).length, 1);
  assert.equal(w.wirklichLive({ zusammengefuehrt: 'v2', aufDerSeite: 'v2', offeneAenderungen: 44 }).length, 1);
  const offen = (n) => w.wirklichLive({ zusammengefuehrt: 'v2', aufDerSeite: 'v2', offeneAenderungen: n }).length;
  assert.deepEqual([offen(2), offen(3), offen(undefined), offen(-1)], [0, 1, 1, 1]);
});

test('kind 11: a figure replaced by hand is caught (row shape of the old table, figures MADE UP)', () => {
  const B = '0000000000-26-000001', z = { name: 'Umsatz', wert: 5, gelesen: 5, bericht: B }, gut = { dateien: { 'a.json': '{"grenze": 3, "replacementCost": 4}' }, zahlen: [z, { name: 'x', wert: null }], geleseneBerichte: [B] };
  assert.deepEqual(w.keineHandwerte(gut), []);
  for (const k of ['replacementValue', 'expectedBadValue', 'correctedValue', 'override', 'manualValue', 'korrekturwert', 'ersatzwert', 'handwert']) assert.equal(w.keineHandwerte({ ...gut, dateien: { 'h.json': `{"${k}": 747}` } }).length, 1, k);
  for (const x of [{ ...z, bericht: null }, { ...z, bericht: '0000000000-26-000002' }, { ...z, wert: 6 }, { ...z, gelesen: undefined }, { ...z, wert: undefined, gelesen: undefined }, { ...z, wert: '5', gelesen: '5' }, { ...z, wert: NaN, gelesen: NaN }]) assert.equal(w.keineHandwerte({ ...gut, zahlen: [x] }).length, 1);
  for (const x of [undefined, {}, { ...gut, zahlen: [] }, { ...gut, dateien: {} }, { ...gut, geleseneBerichte: [] }, { ...gut, geleseneBerichte: B + '0' }, { ...gut, dateien: { 'a.json': null } }]) assert.equal(w.keineHandwerte(x).length, 1);
});

test('kind 12: a side check never turns the run red, a failed or skipped duty always does (MADE UP)', () => {
  const s = (...rot) => ['holen', 'pruefen', 'veroeffentlichen', 'nebenpruefung'].map((name) => ({ name, ok: !rot.includes(name) }));
  assert.deepEqual(w.laufstand(s()), { rot: false, klagen: [], hinweise: [] });
  assert.deepEqual([w.laufstand(s('nebenpruefung')).rot, w.laufstand(s('nebenpruefung')).hinweise], [false, ['nebenpruefung']]);
  for (const p of ['holen', 'pruefen', 'veroeffentlichen']) { assert.equal(w.laufstand(s(p)).rot, true); assert.equal(w.laufstand(s().filter((x) => x.name !== p)).rot, true); }
  assert.equal(w.laufstand([]).rot, true);
  assert.equal(w.laufstand([{ name: 'pruefen', ok: false }, ...s()]).rot, true);
});

test('kind 12: a duty without a result is no success: ok missing, null, a number, a text; also beside a good entry of the same duty (MADE UP)', () => {
  const gut = ['holen', 'pruefen', 'veroeffentlichen'].map((name) => ({ name, ok: true }));
  assert.equal(w.laufstand(gut).rot, false);
  for (const p of gut) for (const ohne of [{}, { ok: undefined }, { ok: null }, { ok: 0 }, { ok: 1 }, { ok: '' }, { ok: 'skipped' }, { ok: 'true' }]) {
    const leer = { name: p.name, ...ohne }, klage = [`${p.name}: fehlgeschlagen`], text = `${p.name} ${JSON.stringify(ohne)}`;
    assert.deepEqual(w.laufstand(gut.map((x) => x === p ? leer : x)), { rot: true, klagen: klage, hinweise: [] }, text);
    for (const doppelt of [[leer, ...gut], [...gut, leer]]) assert.deepEqual(w.laufstand(doppelt).klagen, klage, 'twice, ' + text);
  }
});

test('kind 13: an expected value taken from the program itself is no proof (MADE UP)', () => {
  const l = (leser, wert = 7, istDasProgramm = false) => ({ leser, wert, istDasProgramm });
  const f = { wert: 7, beleg: 'Revenue 7', lesungen: [l('A'), l('B')] };
  assert.deepEqual(w.sollwertBelegt(f), []);
  assert.deepEqual(w.sollwertBelegt({ ...f, wert: null, leerGrund: 'zeile-nicht-gedruckt', lesungen: [l('A', null), l('B', null)] }), []); // meant to be empty, and says why
  for (const x of [{ ...f, lesungen: [l('A')] }, { ...f, lesungen: [l('A'), l('A')] }, { ...f, lesungen: [l('A'), l('B', 7, true)] }, { ...f, lesungen: [l('A'), l('B', 8)] }, { ...f, beleg: null }, { ...f, beleg: true }, { ...f, beleg: ' ' }, { ...f, wert: undefined, lesungen: [l('A', undefined), l('B', undefined)].map((x) => ({ ...x, wert: undefined })) }, { ...f, wert: NaN }, { ...f, wert: null, lesungen: [l('A', null), l('B', null)] }]) assert.ok(w.sollwertBelegt(x).length, JSON.stringify(x));
});

test('kind 14: the real drop from 180 to 13 rows, a vanished field and a report read in part are stopped (rest MADE UP)', () => {
  const voll = ['gewinnrechnung', 'bilanz', 'geldfluss'];
  const g = [{ firmen: 180, gefuellt: { umsatz: 170, gewinn: 160 } }], gut = { firmen: 178, gefuellt: { umsatz: 169, gewinn: 158 }, neuesteBerichte: Array.from({ length: 178 }, (_, i) => ({ firma: 'F' + i, teile: voll })) };
  const mit = (x) => [...gut.neuesteBerichte.slice(1), x];
  assert.deepEqual(w.vorVeroeffentlichung(g, gut), []);
  assert.ok(w.vorVeroeffentlichung(g, { ...gut, firmen: 13 }).length);
  assert.ok(w.vorVeroeffentlichung(g, { ...gut, gefuellt: { umsatz: 169 } }).length);
  assert.ok(w.vorVeroeffentlichung(g, { ...gut, gefuellt: { umsatz: 100, gewinn: 158 } }).length);
  assert.match(w.vorVeroeffentlichung(g, { ...gut, neuesteBerichte: mit({ firma: 'State Street', teile: ['gewinnrechnung', 'geldfluss'] }) })[0], /State Street.*bilanz/);
  for (const t of voll) assert.equal(w.vorVeroeffentlichung(g, { ...gut, neuesteBerichte: mit({ firma: 'A', teile: voll.filter((x) => x !== t) }) }).length, 1);
  for (const teile of ['Nicht gelesen: gewinnrechnung, bilanz, geldfluss', voll.join(), ['Nicht gelesen: gewinnrechnung, bilanz, geldfluss'], undefined]) assert.equal(w.vorVeroeffentlichung(g, { ...gut, neuesteBerichte: mit({ firma: 'A', teile }) }).length, 1, String(teile));
  for (const hoechsterRueckgang of ['invalid', '0.05', NaN, null, -0.1, 1, Infinity]) assert.match(w.vorVeroeffentlichung(g, { ...gut, gefuellt: { umsatz: 0, gewinn: 0 } }, { hoechsterRueckgang })[0], /Grenze/, String(hoechsterRueckgang));
  for (const x of [undefined, [], [{ firma: 'A', teile: voll }]]) assert.equal(w.vorVeroeffentlichung(g, { ...gut, neuesteBerichte: x }).length, 1);
  assert.deepEqual([w.vorVeroeffentlichung(g, { ...gut, firmen: 171 }).length, w.vorVeroeffentlichung(g, { ...gut, firmen: 170 }).length], [0, 1]); // 5 % and a little more
  assert.ok(w.vorVeroeffentlichung([...g, { firmen: 175, gefuellt: { umsatz: 168, gewinn: 158 } }], { ...gut, firmen: 168 }).length, 'slow shrinking is held against the best state');
  for (const [a, b] of [[null, gut], [[], gut], [g, null], [[{ firmen: 0 }], gut], [[{ firmen: 180 }], gut], [[{ firmen: 180, gefuellt: { umsatz: null } }], gut]]) assert.equal(w.vorVeroeffentlichung(a, b).length, 1);
});

// ---- fetching and the test run itself. Everything MADE UP, nothing leaves the computer. ----
const sha = (x) => createHash('sha256').update(x).digest('hex');
const SEITE = '<html><style>p{}</style><table><tr><td>Net&nbsp;sales</td><td>$</td><td><p>1,0<br>0</p></td></tr></table><p>A &amp; B&#8217;s &#x2014; 5&euro;</p></html>', TEXT = 'Net sales | $ | 1,0 0\nA & B\u2019s \u2014 5&euro;';
const quelle = (mehr = {}) => ({ name: 'X/10-Q_a.txt', url: 'https://www.sec.gov/x.htm', sha256: sha(SEITE), bytes: Buffer.byteLength(SEITE), sha256Text: sha(TEXT), ...mehr });
const ordner = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ff-'));

test('a report is stored only when it is exactly the noted one; a damaged file is fetched again, a missing one is no silent gap', async () => {
  assert.equal(text(Buffer.from(SEITE)), TEXT);
  const ziel = ordner(), q = quelle(), datei = path.join(ziel, q.name); let abrufe = 0;
  const von = (inhalt) => ({ ziel, pause: 0, laden: async () => { abrufe++; return Buffer.from(inhalt); } });
  for (const falsch of [SEITE + ' ', SEITE.replace('p{}', 'q{}'), SEITE.replace('1,0', '1,1'), '', '<html>Request Rate Threshold Exceeded</html>']) { assert.equal((await hole([q], von(falsch))).length, 1); assert.ok(!fs.existsSync(datei)); }
  assert.throws(() => lies(q, ziel), /fehlt/);
  assert.deepEqual(await hole([q], von(SEITE)), []); assert.equal(lies(q, ziel).toString(), TEXT);
  abrufe = 0; assert.deepEqual(await hole([q], von(SEITE)), []); assert.equal(abrufe, 0); // already there
  fs.writeFileSync(datei, TEXT.replace('1,0', '9,0')); assert.throws(() => lies(q, ziel), /weicht/);
  assert.equal((await hole([q], von('anders'))).length, 1); assert.ok(!fs.existsSync(datei)); // a wrong file does not stay either
  fs.mkdirSync(path.dirname(datei), { recursive: true }); fs.writeFileSync(datei, 'kaputt'); assert.deepEqual(await hole([q], von(SEITE)), []); assert.equal(lies(q, ziel).toString(), TEXT);
  assert.throws(() => nimm(quelle({ sha256Text: sha('anders') }), Buffer.from(SEITE), ziel), /Text/); // the same page, but made into another text
  assert.throws(() => nimm(quelle({ bytes: 1 }), Buffer.from(SEITE), ziel), /weicht/);
  const zwei = [quelle({ name: 'X/b.txt' }), q]; assert.equal((await hole(zwei, { ziel: ordner(), pause: 0, laden: async (u) => { if (abrufe++ % 2) return Buffer.from(SEITE); throw new Error('nicht erreichbar'); } })).length, 1); // one fault does not hide the next report
  const pdf = quelle({ name: 'x.pdf' }); delete pdf.sha256Text; assert.deepEqual(await hole([pdf], von(SEITE)), []); assert.equal(lies(pdf, ziel).toString(), SEITE);
});

test('the contact goes to the SEC only, and its absence is a fault', () => {
  const kontakt = 'test@example.com';
  assert.equal(kopfzeilen('https://www.sec.gov/x', kontakt)['User-Agent'], kontakt);
  for (const u of ['https://www1.hkexnews.hk/x', 'http://www.sec.gov/x', 'https://www.sec.gov.example.com/x', 'https://example.com/www.sec.gov']) assert.ok(!JSON.stringify(kopfzeilen(u, kontakt)).includes(kontakt), u);
  for (const k of [undefined, '', '   ', 'ohne Adresse']) assert.throws(() => kopfzeilen('https://www.sec.gov/x', k), (e) => e.message === 'SEC_CONTACT fehlt');
});

test('an answer that is no report, or leads to another address, is a fault', async () => {
  const server = http.createServer((q, a) => { if (q.url === '/gut') a.end('Bericht'); else if (q.url === '/weiter') { a.writeHead(302, { Location: '/gut' }); a.end(); } else { a.writeHead(Number(q.url.slice(1))); a.end('Bericht'); } });
  await new Promise((da) => server.listen(0, '127.0.0.1', da)); // on this computer only
  const u = (x) => `http://127.0.0.1:${server.address().port}/${x}`;
  try {
    assert.equal((await abruf(u('gut'))).toString(), 'Bericht');
    for (const x of ['weiter', '403', '404', '429', '500', '206']) await assert.rejects(abruf(u(x)), /nicht erreichbar|Antwort/, x);
  } finally { server.closeAllConnections(); server.close(); }
});

test('the list of reports is complete: official address, checksum, no report twice, every report a case names', () => {
  for (const q of quellen) {
    assert.match(q.url, /^https:\/\/(www\.sec\.gov\/Archives\/edgar\/data|www1\.hkexnews\.hk\/listedco)\//); assert.match(q.sha256, /^[0-9a-f]{64}$/); assert.ok(q.bytes > 1000, q.name);
    if (q.url.includes('sec.gov')) { assert.match(q.sha256Text, /^[0-9a-f]{64}$/); assert.ok(q.url.includes('/' + q.name.match(/\d{10}-\d\d-\d{6}/)[0].replace(/-/g, '') + '/'), q.name); } else assert.equal(q.name, 'cnooc.pdf');
  }
  for (const k of ['name', 'url', 'sha256']) assert.equal(new Set(quellen.map((q) => q[k])).size, quellen.length, k);
  for (const f of alle) for (const acc of [...f.soll.berichte, ...(f.rechnung || []).map((x) => x.bericht)]) assert.equal(quellen.filter((q) => q.name.includes(acc)).length, 1, acc);
});

test('a test run counts only when a test ran and none failed, was skipped or left for later', () => {
  const dir = ordner(), kopf = "const { test } = require('node:test');\n", lauf1 = (inhalt) => { const f = path.join(dir, 'probe.js'); fs.writeFileSync(f, inhalt); return spawnSync(process.execPath, [path.join(__dirname, 'laufe.js'), f], { encoding: 'utf8' }).status; };
  assert.equal(lauf1(kopf + "test('a', () => {});"), 0);
  for (const s of ['', kopf, kopf + "test('a', () => {}); test.skip('b', () => {});", kopf + "test('a', () => {}); test('b', (t) => t.skip());", kopf + "test('a', () => {}); test.todo('b');", kopf + "test('a', () => { throw new Error('x'); });", kopf + "test('a', () => {}); process.exit(0);", kopf + "test('a', () => {}); process.exitCode = 3;", kopf + "test('a', () => {}); throw new Error('x');", 'kein Code(']) assert.equal(lauf1(s), 1, s);
  assert.equal(spawnSync(process.execPath, [path.join(__dirname, 'laufe.js')]).status, 1); assert.equal(spawnSync(process.execPath, [path.join(__dirname, 'laufe.js'), path.join(dir, 'gibt-es-nicht.js')]).status, 1);
});
