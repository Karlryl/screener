'use strict';
// Holds every case against the official reports in data/ (fetch them first: node error-cases/hole.js). Not part of test.sh, because it needs the reports.
//   node error-cases/laufe.js error-cases/quellen-pruefen.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { execFileSync } = require('child_process');
const faelle = JSON.parse(JSON.stringify(require('./faelle.js'))); // the same fixed copy the runner judges by
const { pruefe } = require('./pruefe.js');
const quellen = require('./quellen.js');
const { lies } = require('./hole.js');
const gelesen = new Map(); // every report is checked against its checksum when it is read, and read once
const inhalt = (x) => { if (!gelesen.has(x.name)) gelesen.set(x.name, lies(x).toString('utf8')); return gelesen.get(x.name); };
const quelle = (acc) => { const x = quellen.find((y) => y.name.includes(acc)); assert.ok(x, acc); return x; };

// "rechnung" in the case was set down apart from the readers: label of the row, year, first or last column of that year, sign.
// Column and unit come from the printed heading, so the value is worked out again from the stored report alone.
const bericht = (acc) => inhalt(quelle(acc)).split('\n');
const zahl = (c) => /^\(?[\d,]+(\.\d+)?\)?$/.test(c) ? (c.startsWith('(') ? -1 : 1) * Number(c.replace(/[(),]/g, '')) : null;
const zellen = (z) => z.split('|').map((c) => zahl(c.replace(/\$/g, '').trim())).filter((x) => x !== null);
function gedruckt({ bericht: acc, zitat, zeile, jahr, spalte }) {
  assert.equal(zitat.split(' | ')[0], zeile);
  const t = bericht(acc), nr = t.indexOf(zitat); assert.ok(nr >= 0, 'row not in the report: ' + zitat);
  const davor = t.slice(Math.max(0, nr - 60), nr).reverse();
  const kopf = davor.find((z) => z.length < 260 && (z.match(/\b20\d\d\b/g) || []).length >= 2 && !/outstanding|issued|Statements/i.test(z));
  const einheit = davor.map((z) => z.match(/\b(millions|thousands)\b/i)).find(Boolean); assert.ok(kopf && einheit, 'no heading: ' + zitat);
  const jahre = kopf.match(/\b20\d\d\b/g), werte = zellen(zitat).slice(-jahre.length); assert.equal(werte.length, jahre.length, zitat);
  const s = spalte === 'erste' ? jahre.indexOf(String(jahr)) : jahre.lastIndexOf(String(jahr)); assert.ok(s >= 0, kopf);
  return werte[s] * (/mill/i.test(einheit[1]) ? 1e6 : 1e3);
}
function belege(f) {
  for (const r of f.rechnung) assert.ok(f.soll.berichte.includes(r.bericht), `${f.id}: another report than the case allows`);
  const wert = f.rechnung.reduce((s, r) => s + r.vorzeichen * gedruckt(r), 0);
  assert.ok(Math.abs(wert - f.soll.wert) < 0.01, `${f.id}: expected ${f.soll.wert}, the report gives ${wert}`);
}

test('no case is open, and every expected value stands in the right column of the stored report or adds up', () => {
  assert.ok(pruefe(faelle, {}).listeStimmt); assert.equal(faelle.length, 22); assert.deepEqual(faelle.filter((f) => f.status !== 'bestätigt').map((f) => f.id), []);
  for (const f of faelle.filter((x) => x.soll.wert !== null)) belege(f);
});

// Unit, currency and period from the stored text alone: heading of the column, heading of the section, the report's own words on its currency.
const MONATE = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const TAG = new RegExp(`(${MONATE.join('|')}) (\\d{1,2})(?:, (20\\d\\d))?`, 'gi');
const tage = (text) => [...text.matchAll(TAG)].map((m) => [MONATE.findIndex((x) => x.toLowerCase() === m[1].toLowerCase()), Number(m[2]), m[3] && Number(m[3])]);
const utc = ([m, d, j]) => Date.UTC(j, m, d), T = 86400000, iso = (t) => new Date(t).toISOString().slice(0, 10);
// ends of periods the firm's stored reports name ("ended October 2, 2026 and September 26, 2025")
const enden = (firma) => [...new Set(quellen.filter((x) => x.name.startsWith(firma + '/')).flatMap((x) => [...inhalt(x).matchAll(/\bended ([^|;.(“]{0,90})/gi)].flatMap((m) => tage(m[1]).filter((x) => x[2]).map(utc))))];
function kopfVon(t, nr) {
  for (let i = nr - 1; i > nr - 60; i--) if (t[i].length < 260 && (t[i].match(/\b20\d\d\b/g) || []).length >= 2 && !/outstanding|issued|Statements/i.test(t[i])) return i;
  throw new Error('no heading');
}
function zeitraum(firma, t, nr, { jahr, spalte }) {
  const k = kopfVon(t, nr), kopf = t[k], jahre = kopf.match(/\b20\d\d\b/g).map(Number), ueber = t[k - 1] + ' | ' + kopf;
  const s = spalte === 'erste' ? jahre.indexOf(jahr) : jahre.lastIndexOf(jahr), daten = tage(kopf).filter((x) => x[2]);
  const laengen = [...ueber.matchAll(/(three|six|nine) months|year to date|third quarter|fiscal years?|years? ended/gi)].map((m) => ({ three: 3, third: 3, six: 6, nine: 9 })[m[0].split(' ')[0].toLowerCase()] ?? (/to date/i.test(m[0]) ? 9 : 12));
  const ohneJahr = tage(ueber).filter((x) => !x[2]), deckblatt = tage((t.slice(0, 80).join(' ').match(/(?:period|year) ended ([A-Z][a-z]+ \d+, 20\d\d)/i) || [])[1] || '');
  const ende = daten.length ? daten[s] : ohneJahr.length ? [...(spalte === 'erste' ? ohneJahr[0] : ohneJahr.at(-1)).slice(0, 2), jahr] : deckblatt[0];
  const bis = utc(ende);
  if (!laengen.length) return { von: null, bis };
  const n = spalte === 'erste' ? laengen[0] : laengen.at(-1);
  if (new Date(bis + T).getUTCDate() === 1) return { von: Date.UTC(ende[2], ende[0] - n + 1, 1), bis };
  // firms that count in weeks: the period starts the day after the one before it ended
  const vor = enden(firma).filter((e) => Math.abs((bis - e) / T - n * 30.4) < 9); assert.equal(vor.length, 1, `${firma}: ${vor.map(iso)}`);
  return { von: vor[0] + T, bis };
}
function ausQuelle(f) {
  const teile = f.rechnung ?? [{ bericht: f.soll.berichte[0] }], firma = f.id.split('-')[0];
  const grenzen = new Map(); let einheit, waehrung, zeitpunkt;
  teile.forEach((x) => {
    const t = bericht(x.bericht), nr = x.zitat ? t.indexOf(x.zitat) : t.findIndex((z) => /^Earnings before income taxes \|/.test(z)), k = kopfVon(t, nr);
    const r = f.rechnung ? x : { vorzeichen: 1, jahr: Number(t[k].match(/\b20\d\d\b/)[0]), spalte: 'erste' }; // no such row: the newest period of that report
    const p = zeitraum(firma, t, nr, r); if (p.von === null) zeitpunkt = p.bis;
    for (const [tag, v] of [[p.von, r.vorzeichen], [p.bis + T, -r.vorzeichen]]) grenzen.set(tag, (grenzen.get(tag) || 0) + v);
    const abschnitt = t.slice(k, nr).reverse().find((z) => !zellen(z).length) ?? '';
    einheit = /average shares|shares used/i.test(abschnitt) ? 'Aktien' : 'Geld';
    const worte = t.join(' ').match(/statements are expressed in (\w+) dollars/i)?.[1], form = quelle(x.bericht).name.split('/')[1].split('_')[0];
    waehrung = einheit === 'Aktien' ? null : worte ? { canadian: 'CAD', us: 'USD' }[worte.toLowerCase()] : /^(10-K|10-Q|10-QA|8-K)$/.test(form) && t.slice(k, nr + 60).some((z) => z.includes('$')) ? 'USD' : 'unbekannt';
  });
  if (zeitpunkt) return { einheit, waehrung, von: null, bis: iso(zeitpunkt) };
  const rest = [...grenzen].filter(([, v]) => v).sort((a, b) => a[0] - b[0]); assert.deepEqual(rest.map((x) => x[1]), [1, -1], f.id + ': the parts do not add up to one period');
  return { einheit, waehrung, von: iso(rest[0][0]), bis: iso(rest[1][0] - T) };
}
const felder = ({ einheit, waehrung, von, bis }) => ({ einheit, waehrung, von, bis });

test('unit, currency, start and end of every case follow from the stored reports alone; changed in the case file they no longer do', () => {
  for (const f of faelle) {
    const q = ausQuelle(f); assert.deepEqual(felder(f.soll), q, f.id); assert.deepEqual([f.von, f.bis], [q.von, q.bis], f.id);
    for (const [k, v] of [['waehrung', 'EUR'], ['bis', '1900-01-01'], ['von', '1900-01-01'], ['einheit', q.einheit === 'Geld' ? 'Aktien' : 'Geld']]) {
      const m = structuredClone(f); m.soll[k] = v; if (k in m) m[k] = v;
      assert.notDeepEqual(felder(m.soll), ausQuelle(m), `${f.id} ${k}`);
    }
  }
});

// Share counts of CNOOC from the stored return to the exchange (pdftotext comes with Git for Windows and with poppler-utils): section by stock code, balance at the end of the month.
function cnoocAusQuelle() {
  lies(quelle('cnooc.pdf')); // the checksum first
  const t = execFileSync('pdftotext', ['-layout', path.join(__dirname, 'data', 'cnooc.pdf'), '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split(/\r?\n/).map((z) => z.trim().replace(/\s+/g, ' '));
  return Object.fromEntries([['0883.HK', /^Stock code \(if listed\) 00883\b/], ['600938.SS', /^Stock code \(if listed\) 600938\b/]].map(([n, code]) => {
    const i = t.findIndex((z) => code.test(z)); assert.ok(i >= 0, n);
    const z = t.slice(i).find((x) => x.startsWith('Balance at close of the month')); return [n, { zitat: z, aktien: zahl(z.match(/[\d,]{6,}/)[0]) }];
  }));
}
test('the CNOOC share counts stand in the stored return; changed together with the quote they no longer do', () => {
  const c = require('./cnooc.js'), q = cnoocAusQuelle();
  const nur = (x) => Object.fromEntries(['0883.HK', '600938.SS'].map((n) => [n, { zitat: x[n].zitat, aktien: x[n].aktien }]));
  assert.deepEqual(nur(c), q);
  const m = structuredClone(c); for (const n of ['0883.HK', '600938.SS']) { const a = m[n].aktien + 123; m[n] = { aktien: a, zitat: m[n].zitat.replaceAll(m[n].aktien.toLocaleString('en-US'), a.toLocaleString('en-US')) }; }
  assert.notDeepEqual(nur(m), q);
});

test('that proof itself can fail: wrong column, wrong sum, withdrawn or older report, a quote that is not there', () => {
  const anders = (id, wert, mehr = {}, berichte) => { const f = structuredClone(faelle.find((x) => x.id.startsWith(id))); f.soll.wert = wert; f.rechnung.forEach((r) => Object.assign(r, mehr)); if (berichte) f.soll.berichte = berichte; return f; };
  belege(anders('RIVN', -881e6));
  const zeile = (acc, passt) => { const z = bericht(acc).find(passt); assert.ok(z, acc); return { bericht: acc, zitat: z, zeile: z.split(' | ')[0] }; };
  for (const f of [anders('RIVN', -983e6), anders('RIVN', 881e6), anders('CRWD', 999620e3), anders('CRWD', 1005305), anders('AAON', 36463e6), anders('LHX', 6063e6), anders('PG', 23637e6), anders('MSFT', 317233e6), anders('HL', 1182.426e6), anders('HON', 19945e6),
    anders('AAON', 39815e3, zeile('0000824142-26-000036', (z) => z === 'Net income | $ | 39,815 | $ | 29,292')), anders('XOM', 114529e6, zeile('0000034088-26-000093', (z) => z.startsWith('Sales and other operating revenue | 3 | 114,529'))),
    anders('KO', 13380e6, { zitat: 'Net Operating Revenues | 13,380' }), anders('TLN', 722e6, { zitat: bericht('0001622536-26-000066').find((z) => z.split(' | ').includes('722')) })]) assert.throws(() => belege(f), { name: 'AssertionError' }, `${f.id} ${f.soll.wert}`);
});

test('a line said to be missing really is not printed in the stored report', () => {
  for (const f of faelle.filter((x) => x.soll.wert === null)) for (const acc of f.soll.berichte) {
    const text = inhalt(quelle(acc));
    assert.match(text, /^Earnings before income taxes \|/m, f.id); // the income statement is in the file
    assert.doesNotMatch(text, /^(total )?(operating (income|profit|loss|earnings)|(income|earnings|loss|profit) from operations)[^|]*\|/im, f.id);
  }
});
