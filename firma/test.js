'use strict';
// Proof that no wrong or unproven figure gets into the export. Needs no network and no reports: node error-cases/laufe.js firma/test.js
// The firm is MADE UP. Real amounts appear only in the error cases and come from error-cases/faelle.js, where they are quoted from public reports.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { karte, pruefeKarte } = require('./karte.js');
const { liesBericht } = require('./bericht.js');
const { grundZu, SAETZE, ALLGEMEIN } = require('./gruende.js');
const { verzeichnis, seiten, abruf } = require('./hole.js');
const { ausgeben } = require('./ausgeben.js');
const { seite: zeige, main: seitenProgramm } = require('./seite.js');
const { urteile, GRUENDE } = require('../error-cases/pruefe.js');
const faelle = require('../error-cases/faelle.js');
const fall = (id) => faelle.find((f) => f.id === id);
const kopie = (x) => JSON.parse(JSON.stringify(x));

const CIK = '0009999999', STAND = '2026-12-19';
const NAMEN = { revenue: 'Revenues', grossProfit: 'GrossProfit', operatingIncome: 'OperatingIncomeLoss', netIncome: 'NetIncomeLoss' };
const ZEILE = { revenue: 'Net sales', grossProfit: 'Gross profit', operatingIncome: 'Operating income', netIncome: 'Net income' };
const DE = { umsatz: 'revenue', bruttogewinn: 'grossProfit', betriebsergebnis: 'operatingIncome', nettogewinn: 'netIncome' };
const link = (accn, cik = CIK) => `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accn.replace(/-/g, '')}/bericht.htm`;

/** A page as the SEC stores it: every amount marked with name, period, currency and scale. */
function seite(betraege, { cik = CIK, form = '10-Q' } = {}) {
  const zeit = [...new Set(betraege.map((b) => `${b.von}|${b.bis}`))], geld = [...new Set(betraege.map((b) => b.waehrung ?? 'USD'))];
  return `<html><body><ix:header>${zeit.map((z, i) => `<xbrli:context id="c${i}"><xbrli:entity><xbrli:identifier>x</xbrli:identifier></xbrli:entity><xbrli:period><xbrli:startDate>${z.split('|')[0]}</xbrli:startDate><xbrli:endDate>${z.split('|')[1]}</xbrli:endDate></xbrli:period></xbrli:context>`).join('')}${geld.map((g) => `<xbrli:unit id="${g}"><xbrli:measure>iso4217:${g}</xbrli:measure></xbrli:unit>`).join('')}</ix:header>
<ix:nonNumeric name="dei:EntityCentralIndexKey" contextRef="c0">${cik}</ix:nonNumeric><ix:nonNumeric name="dei:DocumentType" contextRef="c0">${form}</ix:nonNumeric><table>
${betraege.map((b) => `<tr><td><span>${b.zeile}</span></td><td>$</td><td><ix:nonFraction name="${b.name.includes(':') ? b.name : `us-gaap:${b.name}`}" contextRef="c${zeit.indexOf(`${b.von}|${b.bis}`)}" unitRef="${b.waehrung ?? 'USD'}" decimals="${b.genau ?? -3}" scale="${-(b.genau ?? -3)}"${b.wert < 0 ? ' sign="-"' : ''} format="ixt:num-dot-decimal">${(Math.abs(b.wert) / 10 ** -(b.genau ?? -3)).toLocaleString('en-US')}</ix:nonFraction></td></tr>`).join('\n')}</table></body></html>`;
}

const ENDEN = ['03-31', '06-30', '09-30', '12-31'], ANFANG = ['01-01', '04-01', '07-01', '10-01'];
const accnVon = (j, q) => `${CIK}-${String(j + (q === 3 ? 1 : 0)).slice(2)}-${String(j * 10 + q).padStart(6, '0')}`;
const eingereicht = (j, q) => (q === 3 ? `${j + 1}-02-15` : `${j}-${['05', '08', '11'][q]}-05`);
const betrag = (l, j, q) => 1000 * ({ revenue: 50000, grossProfit: 21000, operatingIncome: 9000, netIncome: -9700 }[l] + (j - 2023) * 1313 + q * 217);
const lang = (l, j, q) => Array.from({ length: q + 1 }, (_, i) => betrag(l, j, i)).reduce((a, b) => a + b);

/** The made-up firm: reports of 2024 to September 2026 and what a reader would take from them, in the reader's shape. */
function beispiel() {
  const L = Object.keys(NAMEN), liste = [], html = {};
  for (let j = 2024; j <= 2026; j++) for (let q = 0; q < (j === 2026 ? 3 : 4); q++) {
    const accn = accnVon(j, q), aus = [], drucke = (l, von, bis, wert) => aus.push({ name: NAMEN[l], zeile: ZEILE[l], von, bis, wert });
    for (const l of L) for (const k of [j, j - 1]) { if (q < 3) drucke(l, `${k}-${ANFANG[q]}`, `${k}-${ENDEN[q]}`, betrag(l, k, q)); if (q > 0) drucke(l, `${k}-01-01`, `${k}-${ENDEN[q]}`, lang(l, k, q)); }
    html[accn] = aus; liste.push({ bericht: accn, form: q === 3 ? '10-K' : '10-Q', eingereicht: eingereicht(j, q), link: link(accn) });
  }
  const gemeinsam = { unit: 'USD', uncertainty: 1000, accuracy: 'filed' };
  const zelle = (l, j, q) => ({ value: betrag(l, j, q), start: `${j}-${ANFANG[q]}`, end: `${j}-${ENDEN[q]}`, concept: NAMEN[l], label: ZEILE[l], accn: accnVon(j, q), form: q === 3 ? '10-K' : '10-Q', filed: eingereicht(j, q), derivation: q === 3 ? 'year-minus-9M' : 'reported-3M', ...gemeinsam,
    ...(q === 3 && { parts: [{ start: `${j}-01-01`, end: `${j}-12-31`, accn: accnVon(j, 3), val: lang(l, j, 3) }, { start: `${j}-01-01`, end: `${j}-09-30`, accn: accnVon(j, 2), val: lang(l, j, 2) }] }) });
  const quarters = [];
  for (let j = 2026; j >= 2024; j--) for (let q = j === 2026 ? 2 : 3; q >= 0; q--) quarters.push({ end: `${j}-${ENDEN[q]}`, ...Object.fromEntries(L.map((l) => [l, zelle(l, j, q)])) });
  const firma = { cik: CIK, name: 'Beispiel Inc. (erfunden)', status: 'ok', asOf: STAND, currency: 'USD', quarters, derived: {} };
  rechne(firma);
  return { lauf: { usable: true, whole: true, red: [], asOf: STAND }, firma, aktien: { cik: CIK, classes: [{ symbols: ['BSPL'] }] }, html, liste };
}
/** What the reader calculates from the quarters. */
function rechne(firma) {
  const q = firma.quarters, zeit = { start: q[3].revenue.start, end: q[0].end }, ttm = {};
  for (const l of Object.keys(NAMEN)) ttm[l] = { value: q.slice(0, 4).reduce((s, x) => s + x[l].value, 0), ...zeit, unit: 'USD', derivation: 'sum-of-four-quarters', accuracy: 'filed' };
  const marge = (l) => ({ value: (ttm[l].value / ttm.revenue.value) * 100, ...zeit, unit: '%', derivation: 'ratio' });
  firma.derived = { ttm, margins: { gross: marge('grossProfit'), operating: marge('operatingIncome'), net: marge('netIncome') },
    growthYoY: { value: (q[0].revenue.value / q[4].revenue.value - 1) * 100, start: q[0].revenue.start, end: q[0].end, priorEnd: q[4].end, unit: '%', derivation: 'against-year-ago' } };
}
const lies = (html, liste) => ({ liste, seiten: Object.fromEntries(liste.map((b) => [b.bericht, liesBericht(typeof html[b.bericht] === 'string' ? html[b.bericht] : seite(html[b.bericht], { form: b.form }))])) });
const baue = (b) => karte({ lauf: b.lauf, firma: b.firma, aktien: b.aktien, berichte: lies(b.html, b.liste) });
const felder = (k) => [...k.quartale.flatMap((q) => Object.entries(q).slice(1).map(([n, f]) => [`${q.bis} ${n}`, f])), ...Object.entries(k.zwoelfMonate), ['wachstum', k.umsatzwachstum]];
const fuellung = (k) => felder(k).filter(([, f]) => f.wert !== null).length;
const enthaelt = (k, zahl) => new RegExp(`(?<![\\d.])${Math.abs(zahl)}(?![\\d.])`).test(JSON.stringify(k));
/** Runs the made-up firm after a change. */
const nach = (aendere, neuRechnen = false) => { const b = beispiel(); aendere(b); if (neuRechnen) rechne(b.firma); return baue(b); };

test('a proved firm fills every field, each with period, unit and links to its reports', () => {
  const b = beispiel(), { karte: k, unbekannt } = baue(b);
  assert.equal(felder(k).length, 40); assert.equal(fuellung(k), 40); assert.deepEqual(unbekannt, []); assert.deepEqual(pruefeKarte(k), []);
  assert.deepEqual([k.quartale.length, k.quartale[0].bis, k.quartale.at(-1).bis, k.kuerzel, k.stand], [8, '2024-12-31', '2026-09-30', ['BSPL'], STAND]);
  for (const q of k.quartale) for (const [n, l] of Object.entries(DE)) assert.equal(q[n].wert, b.firma.quarters.find((x) => x.end === q.bis)[l].value);
  const q4 = k.quartale[4].umsatz, q3 = k.quartale.at(-1).umsatz;
  assert.deepEqual([q3.art, q3.belege.length, q3.belege[0].zeile, q3.belege[0].link], ['gedruckt', 1, 'Net sales', link(accnVon(2026, 2))]);
  assert.deepEqual([q4.art, q4.belege.map((x) => x.rechenzeichen + x.von + x.bis)], ['gerechnet', ['+2025-01-012025-12-31', '-2025-01-012025-09-30']]);
  assert.equal(k.zwoelfMonate.umsatz.belege.length, 5); assert.equal(k.zwoelfMonate.nettomarge.waehrung, null); assert.ok(k.zwoelfMonate.nettomarge.wert < 0);
});

test('a falsified figure of the reader never gets through, whichever field it is in', () => {
  let versuche = 0;
  for (let i = 0; i < 8; i++) for (const [n, l] of Object.entries(DE)) for (const faktor of [1.1, -1, 1000]) {
    const falsch = (w) => Math.round(w * faktor) + (faktor === 1.1 ? 1 : 0);
    let zahl;
    const { karte: k } = nach((b) => { const z = b.firma.quarters[i][l]; zahl = falsch(z.value); z.value = zahl; if (z.parts) z.parts[0].val = zahl + z.parts[1].val; }, true); // the reader is wrong and consistent in itself
    const q = k.quartale.find((x) => x.bis === beispiel().firma.quarters[i].end);
    assert.equal(q[n].wert, null, `${q.bis} ${n}`); assert.ok(faktor === -1 || !enthaelt(k, zahl));
    if (i < 4) assert.equal(k.zwoelfMonate[n].wert, null);
    if (l === 'revenue' && (i === 0 || i === 4)) assert.equal(k.umsatzwachstum.wert, null);
    if (l === 'revenue' && i < 4) assert.ok(['bruttomarge', 'betriebsmarge', 'nettomarge'].every((m) => k.zwoelfMonate[m].wert === null));
    versuche++;
  }
  assert.equal(versuche, 96);
});

test('falsified sums, margins and growth are empty while their parts stay', () => {
  for (const [pfad, feld] of [[['ttm', 'revenue'], 'umsatz'], [['ttm', 'netIncome'], 'nettogewinn'], [['margins', 'gross'], 'bruttomarge'], [['margins', 'operating'], 'betriebsmarge'], [['margins', 'net'], 'nettomarge']]) {
    const { karte: k } = nach((b) => { b.firma.derived[pfad[0]][pfad[1]].value *= 1.001; });
    assert.equal(k.zwoelfMonate[feld].wert, null, feld); assert.equal(k.quartale.at(-1).umsatz.wert !== null, true);
  }
  assert.equal(nach((b) => { b.firma.derived.growthYoY.value += 0.01; }).karte.umsatzwachstum.wert, null);
  assert.equal(nach((b) => { b.firma.derived.growthYoY.priorEnd = '2025-06-30'; }).karte.umsatzwachstum.wert, null);
  assert.equal(nach((b) => { b.firma.derived.ttm.revenue.start = '2025-07-01'; }).karte.zwoelfMonate.umsatz.wert, null);
});

test('a wrong source is as bad as a wrong figure', () => {
  const erste = (b) => b.firma.quarters[0].revenue, vierte = (b) => b.firma.quarters[3].revenue;
  const faelschungen = {
    'other report': (b) => { erste(b).accn = accnVon(2026, 1); }, 'no report': (b) => { delete erste(b).accn; }, 'report outside the list': (b) => { erste(b).accn = '0001234567-26-000001'; },
    'other official name': (b) => { erste(b).concept = 'SalesRevenueNet'; }, 'name of the firm taken for an official one': (b) => { erste(b).concept = 'own:Revenues'; },
    'other currency': (b) => { erste(b).unit = 'CAD'; }, 'start a day off': (b) => { erste(b).start = '2026-07-02'; }, 'end of another quarter': (b) => { erste(b).end = '2026-06-30'; },
    'nine months as a quarter': (b) => { Object.assign(erste(b), { value: lang('revenue', 2026, 2), start: '2026-01-01' }); },
    'accuracy not checked': (b) => { delete erste(b).accuracy; }, 'unknown way of calculating': (b) => { erste(b).derivation = 'estimated'; }, 'text instead of a number': (b) => { erste(b).value = String(erste(b).value); },
    'infinite': (b) => { erste(b).value = Infinity; },
    'page in another currency': (b) => { for (const x of b.html[erste(b).accn]) x.waehrung = 'CAD'; }, 'quarter under the name of the next one': (b) => { Object.assign(erste(b), kopie(b.firma.quarters[1].revenue)); },
  };
  for (const [name, f] of Object.entries(faelschungen)) { const f0 = nach(f).karte.quartale.at(-1).umsatz; assert.equal(f0.wert, null, name); assert.ok(f0.grund.length > 20, name); }
  const teile = { 'six months taken off the year': (b) => { Object.assign(vierte(b).parts[1], { end: '2025-06-30', accn: accnVon(2025, 1), val: lang('revenue', 2025, 1) }); }, 'part missing': (b) => { vierte(b).parts.pop(); }, 'parts swapped': (b) => { vierte(b).parts.reverse(); },
    'nine months of the year before': (b) => { const p = vierte(b).parts[1]; Object.assign(p, { start: '2024-01-01', end: '2024-09-30', accn: accnVon(2024, 2), val: lang('revenue', 2024, 2) }); vierte(b).value = vierte(b).parts[0].val - p.val; } };
  for (const [name, f] of Object.entries(teile)) assert.equal(nach((b) => { f(b); if (name.startsWith('six')) vierte(b).value = vierte(b).parts[0].val - vierte(b).parts[1].val; }).karte.quartale.at(-4).umsatz.wert, null, name);
});

test('an emptied cell keeps its amounts in the reader, none of them reaches the export', () => {
  const geheim = 987654321;
  const { karte: k } = nach((b) => {
    Object.assign(b.firma.quarters[1].revenue, { value: null, reason: 'rounding:quarters-do-not-add-up-to-the-year', derived: geheim, other: geheim, newestPrinted: geheim, parts: [{ val: geheim }] });
    b.firma.derived.ttm.revenue = { value: null, reason: 'quarter-2:rounding', derived: geheim, from: geheim }; b.firma.derived.margins.gross = { value: null, reason: 'x', derived: geheim };
    b.firma.quarters[0].neueZeile = { value: geheim }; b.firma.extra = geheim;
  });
  assert.ok(!enthaelt(k, geheim)); assert.equal(k.quartale.at(-2).umsatz.grund, SAETZE['quarters-do-not-add-up-to-the-year'][1]);
});

test('the reader is taken at its word nowhere: sums over a gap, over an empty part, over other months', () => {
  // the part stays proved, only the claimed result differs
  const k1 = nach((b) => { b.firma.quarters[3].revenue.value += 5000; }).karte; assert.equal(k1.quartale.at(-4).umsatz.grund, SAETZE['rechnung-falsch'][1]);
  // one quarter left out: four quarters, each proved, but not twelve months in a row
  const k2 = nach((b) => { b.firma.quarters.splice(1, 1); }, true).karte; assert.ok(k2.quartale.slice(-4).every((q) => q.umsatz.wert !== null)); assert.deepEqual([k2.zwoelfMonate.umsatz.wert, k2.umsatzwachstum.wert], [null, null]);
  // the reader empties a quarter and still claims sum, margin and growth
  const leer = (i) => nach((b) => { b.firma.quarters[i].revenue = { value: null, reason: 'not-on-statement' }; }).karte;
  const k3 = leer(2); assert.deepEqual([k3.zwoelfMonate.umsatz, k3.zwoelfMonate.bruttomarge, k3.zwoelfMonate.nettomarge].map((f) => [f.wert, f.grund]), Array(3).fill([null, SAETZE['teil-nicht-belegt'][1]])); assert.ok(k3.umsatzwachstum.wert > 0);
  for (const i of [0, 4]) assert.equal(leer(i).umsatzwachstum.grund, SAETZE['teil-nicht-belegt'][1]);
  // growth against the wrong quarter, calculated without a slip
  const k4 = nach((b) => { const q = b.firma.quarters; Object.assign(b.firma.derived.growthYoY, { priorEnd: q[3].end, value: (q[0].revenue.value / q[3].revenue.value - 1) * 100 }); }).karte; assert.equal(k4.umsatzwachstum.grund, SAETZE['rechnung-falsch'][1]);
});

test('a later report with another figure for the same period empties the field, also when the reader does not name that report', () => {
  const spaeter = (wert, genau, mehr = {}) => nach((b) => {
    const accn = `${CIK}-26-000999`; b.html[accn] = [{ name: 'Revenues', zeile: 'Net sales', von: '2026-04-01', bis: '2026-06-30', wert, genau }];
    b.liste.push({ bericht: accn, form: '10-Q', eingereicht: '2026-12-01', link: link(accn), ...mehr });
  }).karte;
  const echt = betrag('revenue', 2026, 1), k = spaeter(echt - 2000);
  assert.deepEqual([k.quartale.at(-2).umsatz.wert, k.quartale.at(-2).umsatz.grundArt, k.zwoelfMonate.umsatz.wert], [null, 'zwei-fassungen', null]);
  assert.equal(k.quartale.at(-2).nettogewinn.wert !== null, true);
  assert.equal(spaeter(echt - 2000, -3, { eingereicht: '2026-08-05', form: '10-Q/A' }).quartale.at(-2).umsatz.wert, null); // corrected on the same day
  assert.equal(spaeter(echt - 1000).quartale.at(-2).umsatz.wert, null); // one printed unit is a difference too
  assert.equal(spaeter(Math.round(echt / 1e6) * 1e6 + 1e6, -6).quartale.at(-2).umsatz.wert, null);
  assert.equal(spaeter(Math.round(echt / 1e6) * 1e6, -6).quartale.at(-2).umsatz.wert, echt); // the same, only rounded more
  assert.equal(spaeter(echt - 2000, -3, { eingereicht: '2026-08-04', form: '10-Q' }).quartale.at(-2).umsatz.wert, echt); // an older report does not overrule a newer one
});

test('a later regular report that marks the same amount in an unknown form leaves it open, the others stay', () => {
  const k = nach((b) => { const accn = `${CIK}-26-000999`, zeit = { von: '2026-04-01', bis: '2026-06-30' }; b.liste.push({ bericht: accn, form: '10-Q', eingereicht: '2026-12-01', link: link(accn) });
    b.html[accn] = seite([{ name: 'Revenues', zeile: 'Net sales', ...zeit, wert: J }, { name: 'NetIncomeLoss', zeile: 'Net income', ...zeit, wert: betrag('netIncome', 2026, 1) }]).replace('num-dot-decimal', 'num-comma-decimal'); }).karte.quartale.at(-2);
  assert.deepEqual([k.umsatz.wert, k.umsatz.grund], [null, SAETZE['later-filing-not-understood'][1]]); assert.ok(k.nettogewinn.wert !== null);
});

test('a report that contradicts itself proves nothing', () => {
  const k = nach((b) => { b.html[accnVon(2026, 2)].push({ name: 'Revenues', zeile: 'Net sales', von: '2026-07-01', bis: '2026-09-30', wert: 1e6 }); }).karte;
  assert.equal(k.quartale.at(-1).umsatz.wert, null);
});

test('gross profit as revenue less cost is calculated again from both rows', () => {
  const mit = (kosten, umsatz = 0) => nach((b) => {
    const z = b.firma.quarters[0].grossProfit, r = b.firma.quarters[0].revenue, wert = r.value - z.value, t = { start: r.start, end: r.end, accn: r.accn };
    b.html[r.accn] = b.html[r.accn].filter((x) => x.name !== 'GrossProfit').concat({ name: 'CostOfRevenue', zeile: 'Cost of sales', von: r.start, bis: r.end, wert });
    Object.assign(z, { derivation: 'revenue-less-cost-of-revenue', concept: 'Revenues - CostOfRevenue', terms: [{ ...t, concept: 'Revenues', value: r.value + umsatz }, { ...t, concept: 'CostOfRevenue', value: wert + kosten }] });
  }).karte.quartale.at(-1).bruttogewinn;
  assert.deepEqual([mit(0).wert, mit(0).art, mit(0).belege.map((b) => b.rechenzeichen)], [betrag('grossProfit', 2026, 2), 'gerechnet', ['+', '-']]);
  assert.equal(mit(1000).wert, null); assert.equal(mit(0, 1000).wert, null);
});

test('profit less the share of others is added up from the rows, a loss of others counts up', () => {
  const mit = (aendere = () => {}) => nach((b) => {
    const z = b.firma.quarters[0].netIncome, anteil = -81000, seiteB = b.html[z.accn], zeit = { von: z.start, bis: z.end };
    b.html[z.accn] = seiteB.filter((x) => !(x.name === 'NetIncomeLoss' && x.von === z.start && x.bis === z.end)).concat({ name: 'ProfitLoss', zeile: 'Net loss', ...zeit, wert: z.value + anteil }, { name: 'NetIncomeLossAttributableToNoncontrollingInterest', zeile: 'Share of others', ...zeit, wert: anteil });
    Object.assign(z, { concept: 'ProfitLoss + share-of-others', rows: [{ concept: 'ProfitLoss', value: z.value + anteil }, { concept: 'NetIncomeLossAttributableToNoncontrollingInterest', value: -anteil, subtracted: true }] }); aendere(z);
  }).karte.quartale.at(-1).nettogewinn;
  assert.deepEqual([mit().wert, mit().belege.map((b) => [b.rechenzeichen, b.wert])], [betrag('netIncome', 2026, 2), [['+', betrag('netIncome', 2026, 2) - 81000], ['-', -81000]]]);
  assert.equal(mit((z) => { delete z.rows; }).grund, ALLGEMEIN[1]); // the report is not to blame
  assert.equal(mit((z) => { z.rows[1].value *= -1; }).wert, null); assert.equal(mit((z) => { delete z.rows[1].subtracted; }).wert, null);
});

test('growth against the comparison the newest report prints itself', () => {
  const mit = (aendere = () => {}) => nach((b) => {
    const jetzt = b.firma.quarters[0].revenue, accn = jetzt.accn, neu = 47000000, v = { start: '2025-07-01', end: '2025-09-30' };
    b.html[accn].find((x) => x.name === 'Revenues' && x.von === v.start && x.bis === v.end).wert = neu;
    b.firma.comparison = { ...v, revenue: { ...kopie(jetzt), ...v, value: neu } };
    b.firma.derived.growthYoY = { value: (jetzt.value / neu - 1) * 100, start: jetzt.start, end: jetzt.end, priorEnd: v.end, unit: '%', derivation: 'against-own-comparison', parts: [{ start: jetzt.start, end: jetzt.end, accn, val: jetzt.value }, { ...v, accn, val: neu }] };
    aendere(b.firma);
  }).karte;
  const k = mit(); assert.equal(k.umsatzwachstum.belege.length, 2); assert.ok(k.umsatzwachstum.wert > 0);
  assert.deepEqual([k.quartale.at(-5).umsatz.wert, k.quartale.at(-5).umsatz.grundArt], [null, 'zwei-fassungen']); // the quarter itself has two versions now
  assert.equal(mit((f) => { f.comparison.revenue.value = 48000000; f.derived.growthYoY.parts[1].val = 48000000; }).umsatzwachstum.wert, null);
  assert.equal(mit((f) => { delete f.comparison; }).umsatzwachstum.wert, null);
});

test('a run that is not released, half a list or a missing page stops everything', () => {
  for (const f of [(b) => { b.lauf.usable = false; }, (b) => { b.lauf.whole = false; }, (b) => { b.lauf.red = ['x']; }, (b) => { delete b.lauf.red; }, (b) => { b.lauf.asOf = '2026-12-18'; }, (b) => { b.firma.quarters.reverse(); },
    (b) => { b.firma.quarters[2].end = b.firma.quarters[1].end; }, (b) => { b.liste[0].link = 'https://example.com/x.htm'; }, (b) => { b.liste[0].link = b.liste[1].link; }, (b) => { b.liste.push(b.liste[0]); }, (b) => { b.liste[0].form = '8-K'; }]) assert.throws(() => nach(f), /nicht|fehl/);
  assert.throws(() => nach((b) => { b.liste.at(-1).eingereicht = '2026-12-25'; }), /Die Ausgabe ist fehlerhaft/); // a report from after the day of the run: only the last check sees it
});

test('a page that is missing stops everything, one that marks no amounts proves nothing and leaves earlier reports open', () => {
  const b = beispiel(), berichte = lies(b.html, b.liste); delete berichte.seiten[accnVon(2024, 1)];
  assert.throws(() => karte({ lauf: b.lauf, firma: b.firma, aktien: b.aktien, berichte }), /fehlt/);
  const k = nach((x) => { x.html[accnVon(2025, 1)] = '<html><body>Net sales 51,530</body></html>'; }).karte, wert = (bis) => k.quartale.find((q) => q.bis === bis).umsatz;
  assert.deepEqual([wert('2025-06-30').wert, wert('2025-03-31').wert, wert('2025-03-31').grund], [null, null, SAETZE['later-filing-not-understood'][1]]);
  assert.ok(wert('2025-09-30').wert > 0 && k.zwoelfMonate.umsatz.wert > 0);
});

test('firms the reader gives no figures for are empty throughout, in German', () => {
  for (const [status, art] of [['files-20-F', 'nicht-im-umfang'], ['files-40-F', 'nicht-im-umfang'], ['registrant-history-unclear', 'andere-firma'], ['withdrawn-by-issuer', 'zurueckgezogen'], ['no-periodic-report', 'nicht-gelesen'], ['something-new', 'nicht-gelesen']]) {
    const { karte: k, unbekannt } = nach((b) => { b.firma.status = status; b.firma.currency = status === 'something-new' ? 'USD' : null; }); // even if figures are left in the record
    assert.equal(k.grundArt, art); assert.equal(fuellung(k), 0); assert.deepEqual(k.quartale, []); assert.deepEqual(unbekannt, status === 'something-new' ? [status] : []);
  }
});

test('every reason is a German sentence and no code of the reader reaches the export', () => {
  for (const [art, satz] of [...Object.values(SAETZE), ALLGEMEIN]) { assert.ok(GRUENDE.includes(art)); assert.match(satz, /^[A-ZÄÖÜ][^:_]{20,}\.$/); assert.doesNotMatch(satz, /\b(the|of|not|quarter|statement|filing|restatement)\b|[a-z]-[a-z]+-[a-z]/); }
  assert.equal(grundZu('quarter-3:restatement-conflict:two-versions-of-one-period').grundArt, 'zwei-fassungen');
  assert.equal(grundZu('rounding:precision-unknown:rows-not-carried (capex)').grund, ALLGEMEIN[1]); assert.equal(grundZu(undefined).unbekannt, 'ohne Grund'); assert.equal(grundZu('withdrawn-by-issuer:quarter-2:not-on-statement').grundArt, 'zeile-nicht-gedruckt'); assert.equal(grundZu('constructor').grund, ALLGEMEIN[1]);
  const { karte: k, unbekannt } = nach((b) => { b.firma.quarters[0].netIncome = { value: null, reason: 'brand-new-code:more' }; });
  assert.ok(!JSON.stringify(k).includes('brand-new')); assert.deepEqual(unbekannt, ['brand-new-code:more']);
});

test('no amount is taken off twice, nor put in twice', () => {
  const mit = (f) => nach((b) => { const z = b.firma.quarters[3].revenue; f(z); z.value = z.parts.reduce((s, p, i) => s + (i ? -p.val : p.val), 0); }, true).karte.quartale.at(-4).umsatz;
  assert.ok(mit(() => {}).wert > 0);
  assert.equal(mit((z) => { z.parts.push({ ...z.parts[1] }); }).wert, null); assert.equal(mit((z) => { z.parts.push({ ...z.parts[0] }); }).wert, null);
  const doppelt = nach((b) => { const z = b.firma.quarters[0].netIncome; z.rows = [1, 2].map(() => ({ concept: 'NetIncomeLoss', value: z.value })); z.value *= 2; }, true).karte;
  assert.equal(doppelt.quartale.at(-1).nettogewinn.wert, null);
});

test('only the same row is held against a year ago or added up to twelve months, in every field', () => {
  const satz = SAETZE['nicht-vergleichbar'][1], ANDERS = { revenue: 'SalesRevenueNet', grossProfit: 'GrossProfitOther', operatingIncome: 'OperatingProfit', netIncome: 'ProfitLoss' };
  // the firm gives the row another official name: the quarter stays, what joins it with others is empty
  const umbenannt = (l, i) => nach((b) => { const z = b.firma.quarters[i][l]; z.concept = ANDERS[l]; for (const x of b.html[z.accn]) if (x.name === NAMEN[l] && x.von === z.start && x.bis === z.end) x.name = ANDERS[l]; for (const [a, h] of Object.entries(b.html)) if (a !== z.accn) b.html[a] = h.filter((x) => !(x.name === NAMEN[l] && x.von === z.start && x.bis === z.end)); }).karte;
  for (const [n, l] of Object.entries(DE)) { const k = umbenannt(l, 1); assert.ok(k.quartale.at(-2)[n].wert !== null, n); assert.deepEqual([k.zwoelfMonate[n].wert, k.zwoelfMonate[n].grund], [null, satz], n); assert.ok(k.umsatzwachstum.wert !== null); }
  const w = umbenannt('revenue', 4); assert.ok(w.quartale[3].umsatz.wert !== null); assert.deepEqual([w.umsatzwachstum.wert, w.umsatzwachstum.grund], [null, satz]); assert.ok(w.zwoelfMonate.umsatz.wert !== null);
  // fourteen weeks against thirteen
  const lang14 = nach((b) => { const z = b.firma.quarters[4].revenue; for (const h of Object.values(b.html)) for (const x of h) if (x.name === 'Revenues' && x.von === z.start && x.bis === z.end) x.von = '2025-06-24'; z.start = '2025-06-24'; }, false).karte;
  assert.ok(lang14.quartale[3].umsatz.wert !== null); assert.deepEqual([lang14.umsatzwachstum.wert, lang14.umsatzwachstum.grund], [null, satz]);
  // the same in the finished export, each other field put in the place of last year's revenue
  const gut = baue(beispiel()).karte, klage = (f) => { const k = kopie(gut); f(k); return pruefeKarte(k).join(' | '); };
  for (const n of ['bruttogewinn', 'betriebsergebnis', 'nettogewinn']) assert.match(klage((k) => { const a = k.quartale.at(-1).umsatz, f = k.quartale[3][n]; f.wert = Math.abs(f.wert); for (const b of f.belege) b.wert = Math.abs(b.wert); k.umsatzwachstum.belege = [...a.belege, ...f.belege]; k.umsatzwachstum.wert = (a.wert / f.wert - 1) * 100; }), /^Umsatzwachstum: [^|]*$/, n);
  for (const n of Object.keys(DE)) assert.match(klage((k) => { for (const f of [k.quartale.at(-1)[n], k.zwoelfMonate[n], ...Object.entries(k.zwoelfMonate).filter(([m]) => /marge/.test(m)).map(([, f]) => f), k.umsatzwachstum]) for (const b of f.belege) if (b.bericht === k.quartale.at(-1)[n].belege[0].bericht && b.von === '2026-07-01' && b.name === `us-gaap:${NAMEN[DE[n]]}`) b.name = 'us-gaap:Other'; }), new RegExp(`zwölf Monate ${n}`), n);
});

test('a row that is taken off in one quarter and added in another is not the same row, in every field', () => {
  // each quarter is a row of 100 million less a row of 20; in the turned quarter the second row is added
  const mit = (l, gedreht) => nach((b) => b.firma.quarters.slice(0, 8).forEach((q, i) => {
    const z = q[l], ab = i !== gedreht, zeit = { von: z.start, bis: z.end }; delete z.parts;
    Object.assign(z, { derivation: 'reported-3M', concept: 'RowA + RowB', value: (ab ? 80 : 120) * J, rows: [{ concept: 'RowA', value: 100 * J }, { concept: 'RowB', value: (ab ? -20 : 20) * J, subtracted: ab }] });
    for (const [name, wert] of [['RowA', 100 * J], ['RowB', 20 * J]]) b.html[z.accn].push({ name, zeile: name, ...zeit, wert }, ...(z.form === '10-K' ? [{ name, zeile: name, von: `${z.end.slice(0, 4)}-01-01`, bis: z.end, wert: wert * 4 }] : []));
  }), true).karte;
  const satz = SAETZE['nicht-vergleichbar'][1];
  for (const [n, l] of Object.entries(DE)) {
    const gut = mit(l, -1); assert.equal(gut.zwoelfMonate[n].wert, 320 * J, n); assert.ok(gut.umsatzwachstum.wert !== null);
    for (const i of [0, 3]) { const k = mit(l, i); assert.equal(k.quartale.at(-1 - i)[n].wert, 120 * J); assert.deepEqual([k.zwoelfMonate[n].wert, k.zwoelfMonate[n].grund], [null, satz], n); }
    // the same turned in the finished export, with every sum right
    const q = gut.quartale.at(-1)[n]; q.belege[1].rechenzeichen = '+'; q.wert = 120 * J;
    const z = gut.zwoelfMonate[n]; z.belege[1].rechenzeichen = '+'; z.wert = 360 * J;
    assert.match(pruefeKarte(gut).join(' | '), new RegExp(`zwölf Monate ${n}: nicht viermal dieselbe Zeile`)); assert.throws(() => zeige(gut), /zwölf Monate/);
  }
  for (const i of [0, 4]) assert.deepEqual([mit('revenue', i).umsatzwachstum.wert, mit('revenue', i).umsatzwachstum.grund], [null, satz]);
  const k = kopie(mit('revenue', -1)), w = k.umsatzwachstum; w.belege[3].rechenzeichen = '+'; w.wert = (80 / 120 - 1) * 100; assert.match(pruefeKarte(k).join(), /^Umsatzwachstum: [^,]*$/); assert.throws(() => zeige(k), /Umsatzwachstum/);
});

test('four quarters that are together longer than a year are not twelve months', () => {
  const tag = (n) => new Date(Date.parse('2026-09-30') - n * 86400000).toISOString().slice(0, 10), mit = (laenge) => nach((b) => {
    b.firma.quarters = b.firma.quarters.slice(0, 4); b.firma.quarters.forEach((q, i) => { q.end = tag(i * laenge); for (const l of Object.keys(NAMEN)) { const z = q[l]; delete z.parts; Object.assign(z, { derivation: 'reported-3M', start: tag((i + 1) * laenge - 1), end: q.end, accn: accnVon(2026, 2) }); b.html[z.accn] = b.html[z.accn].filter((x) => !(x.name === NAMEN[l] && x.bis === z.end)).concat({ name: NAMEN[l], zeile: ZEILE[l], von: z.start, bis: z.end, wert: z.value }); } });
    b.firma.derived = { ttm: Object.fromEntries(Object.keys(NAMEN).map((l) => [l, { value: b.firma.quarters.reduce((s, q) => s + q[l].value, 0), start: b.firma.quarters[3][l].start, end: b.firma.quarters[0].end, unit: 'USD', derivation: 'sum-of-four-quarters' }])) };
  }).karte;
  const gut = mit(91), lang = mit(100);
  for (const n of Object.keys(DE)) { assert.ok(gut.zwoelfMonate[n].wert !== null, n); assert.equal(lang.quartale.filter((q) => q[n].wert !== null).length, 4); assert.equal(lang.zwoelfMonate[n].wert, null, n); }
  const q = lang.quartale, n = 'umsatz'; lang.zwoelfMonate[n] = { ...q[3][n], wert: q.reduce((s, x) => s + x[n].wert, 0), von: q[0][n].von, art: 'gerechnet', belege: [3, 2, 1, 0].flatMap((i) => q[i][n].belege) };
  assert.match(pruefeKarte(lang).join(), /^zwölf Monate umsatz: Zeitraum/);
});

test('the finished export: currency, periods and growth are held against the rows behind them', () => {
  const gut = baue(beispiel()).karte, klage = (f) => { const k = kopie(gut); f(k); return pruefeKarte(k).join(' | '); }, neu = (k) => k.quartale.at(-1);
  assert.match(klage((k) => { k.umsatzwachstum.wert = 999; }), /Umsatzwachstum/); assert.match(klage((k) => { k.umsatzwachstum.belege.pop(); }), /Umsatzwachstum/); assert.match(klage((k) => { k.umsatzwachstum.von = '2026-06-01'; }), /Umsatzwachstum/);
  assert.match(klage((k) => { Object.assign(k.umsatzwachstum, { wert: (neu(k).umsatz.wert / k.quartale[4].umsatz.wert - 1) * 100, belege: [...neu(k).umsatz.belege, ...k.quartale[4].umsatz.belege] }); }), /Umsatzwachstum/); // correct sum, but not the quarter of a year ago
  assert.match(klage((k) => { neu(k).umsatz.waehrung = 'CAD'; }), /Währung/); assert.match(klage((k) => { for (const q of k.quartale) for (const n of Object.keys(DE)) q[n].waehrung = 'CAD'; for (const n of Object.keys(DE)) k.zwoelfMonate[n].waehrung = 'CAD'; }), /Währung/);
  assert.match(klage((k) => { neu(k).umsatz.waehrung = 'CAD'; neu(k).umsatz.belege[0].waehrung = 'CAD'; }), /Währung/);
  assert.match(klage((k) => { neu(k).umsatz.von = '2020-01-01'; }), /Zeitraum/); assert.match(klage((k) => { neu(k).umsatz.von = '2026-07-02'; }), /Zeitraum/); assert.match(klage((k) => { k.zwoelfMonate.umsatz.von = '2025-09-30'; }), /Zeitraum/); assert.match(klage((k) => { k.zwoelfMonate.bruttomarge.von = '2025-09-30'; }), /Zeitraum|Marge/);
  assert.match(klage((k) => { const f = k.quartale[4].umsatz; f.belege[1].bis = '2025-06-30'; }), /Zeitraum/); assert.match(klage((k) => { k.zwoelfMonate.nettomarge.belege.reverse(); }), /Marge/);
  // the oldest quarter is in no sum, so only its own check can speak
  const alt = (f) => klage((k) => { const z = k.quartale[0].umsatz; f(z); z.wert = z.belege.reduce((x, b) => x + (b.rechenzeichen === '+' ? b.wert : -b.wert), 0); }), nurAlt = /^2024-12-31 umsatz: Zeitraum passt nicht zu den Belegen$/;
  assert.match(alt((z) => { z.von = '2024-10-02'; }), nurAlt); assert.match(alt((z) => { z.belege[1].rechenzeichen = '+'; }), nurAlt); assert.match(alt((z) => { z.belege.push({ ...z.belege[1], name: 'us-gaap:CostOfRevenue' }); }), nurAlt); // nine months of cost against three of revenue
  assert.match(klage((k) => { k.umsatzwachstum.belege[0].zeile = 'Other row'; }), /^Umsatzwachstum/);
  assert.match(klage((k) => { const f = k.quartale[4].umsatz; f.belege.push({ ...f.belege[1] }); f.wert -= f.belege[1].wert; }), /Zeitraum/);
});

test('the check of the finished export finds every later change', () => {
  const gut = baue(beispiel()).karte, schlecht = (f) => { const k = kopie(gut); f(k); return pruefeKarte(k).length > 0; };
  const z = (k) => k.quartale.at(-1).umsatz, m = (k) => k.zwoelfMonate.bruttomarge;
  const aenderungen = [(k) => { z(k).wert += 1000; }, (k) => { z(k).belege[0].wert += 1000; }, (k) => { z(k).belege = []; }, (k) => { delete z(k).belege; }, (k) => { z(k).waehrung = null; }, (k) => { z(k).einheit = 'Prozent'; }, (k) => { z(k).von = null; }, (k) => { z(k).bis = '2026-06-30'; },
    (k) => { z(k).belege[0].link = z(k).belege[0].link.replace('www.sec.gov', 'example.com'); }, (k) => { z(k).belege[0].link = k.quartale[0].umsatz.belege[0].link; }, (k) => { z(k).belege[0].eingereicht = '2027-01-01'; }, (k) => { z(k).belege[0].form = '8-K'; }, (k) => { z(k).art = 'gerechnet'; }, (k) => { z(k).label = 'x'; },
    (k) => { m(k).wert += 1; }, (k) => { m(k).waehrung = 'USD'; }, (k) => { k.zwoelfMonate.umsatz = { wert: null, einheit: 'Geld', waehrung: 'USD', von: null, bis: '2026-09-30', grundArt: 'nicht-gelesen', grund: 'timeout' }; }, (k) => { k.quartale.reverse(); }, (k) => { k.quartale.pop(); }, (k) => { k.format = 2; }, (k) => { k.stand = 'heute'; }, (k) => { k.grund = ALLGEMEIN[1]; k.grundArt = ALLGEMEIN[0]; }, (k) => { delete k.umsatzwachstum; }];
  const genau = (f) => { const k = kopie(gut); f(k); return pruefeKarte(k).join(' | '); }; // each rule on its own, not by luck of another one
  const leer = (grundArt, grund) => ({ wert: null, einheit: 'Geld', waehrung: 'USD', von: null, bis: '2024-12-31', grundArt, grund });
  assert.equal(genau((k) => { k.quartale[0].umsatz = leer('nicht-gelesen', ALLGEMEIN[1]); }), ''); assert.match(genau((k) => { k.quartale[0].umsatz = leer('nicht-gelesen', 'rounding:timeout'); }), /ohne gültigen Grund/); assert.match(genau((k) => { k.quartale[0].umsatz = leer('zwei-fassungen', ALLGEMEIN[1]); }), /ohne gültigen Grund/);
  assert.match(genau((k) => { Object.assign(k.quartale[0].nettogewinn, { belege: [], wert: 0, art: 'gerechnet' }); }), /ohne Beleg/); assert.match(genau((k) => { k.quartale[0].nettogewinn.wert += 1000; }), /ergibt sich nicht aus den Belegen/);
  aenderungen.forEach((f, i) => assert.ok(schlecht(f), `change ${i}`)); assert.ok(pruefeKarte(null).length && pruefeKarte({}).length);
});

// The real error cases. Each one that concerns a field of this export is put in as a reader would deliver it, next to a page that prints the quoted rows.
const J = 1e6, T = 1e3;
const gedruckt = (name, zeile, genau = -6) => (f) => ({ seiten: [[f.soll.berichte[0], [{ name, zeile, genau, von: f.soll.von, bis: f.soll.bis, wert: f.soll.wert }]]], zelle: { concept: name, accn: f.soll.berichte[0], derivation: 'reported-3M' } });
const ausJahr = (name, zeile, jahr, neun, genau = -6) => (f) => ({ seiten: [[f.soll.berichte[0], [{ name, zeile, genau, ...jahr }], '10-K'], [f.soll.berichte[1], [{ name, zeile, genau, ...neun }]]], zelle: { concept: name, accn: f.soll.berichte[0], derivation: 'year-minus-9M', parts: [jahr, neun].map((p, i) => ({ start: p.von, end: p.bis, val: p.wert, accn: f.soll.berichte[i] })) } });
const FAELLE = {
  'XOM-umsatz-q3-2026': ['umsatz', gedruckt('RevenueFromContractWithCustomerExcludingAssessedTax', 'Sales and other operating revenue')], 'TLN-umsatz-q2-2026': ['umsatz', gedruckt('Revenues', 'Operating Revenues (Note 3)')], 'KO-umsatz-q3-2026': ['umsatz', gedruckt('Revenues', 'Net Operating Revenues')],
  'LHX-umsatz-q4-2025': ['umsatz', ausJahr('Revenues', 'Total revenue', { von: '2025-01-04', bis: '2026-01-02', wert: 21865 * J }, { von: '2025-01-04', bis: '2025-10-03', wert: 16217 * J })],
  'PG-umsatz-q4-fy26': ['umsatz', ausJahr('Revenues', 'NET SALES', { von: '2025-07-01', bis: '2026-06-30', wert: 87032 * J }, { von: '2025-07-01', bis: '2026-03-31', wert: 65828 * J })],
  'AAON-gewinn-q1-2026': ['nettogewinn', gedruckt('NetIncomeLoss', 'Net income', -3)], 'MWH-betriebsergebnis-q3-2026': ['betriebsergebnis', gedruckt('OperatingIncomeLoss', 'Operating income', -3)],
  'RIVN-betriebsergebnis-q3-2026': ['betriebsergebnis', gedruckt('OperatingIncomeLoss', 'Loss from operations')], 'HD-betriebsergebnis-q3-fy26': ['betriebsergebnis', gedruckt('OperatingIncomeLoss', 'Operating income')],
  'KMX-betriebsergebnis-q2-fy27': ['betriebsergebnis', null],
  'AAPL-umsatz-fy26': ['umsatz', gedruckt('Revenues', 'Total net sales')], 'KODK-bruttogewinn-2021': ['bruttogewinn', gedruckt('GrossProfit', 'Gross profit')], 'KMX-betriebsergebnis-fy26': ['betriebsergebnis', null],
  'HON-umsatz-12m-2026-09': ['umsatz', 'zwölf'], 'HL-umsatz-12m-2026-09': ['umsatz', 'zwölf'], 'MSFT-umsatz-12m-2026-09': ['umsatz', 'zwölf'],
  'SUPN-umsatz-q3-2026': ['umsatz', 'registrant-history-unclear'], 'CNI-umsatz-2025': ['umsatz', 'files-40-F'],
};
/** One case as a run of the reader. wert: what the reader claims. */
function alsLauf(f, [feld, bau], wert, mehr = {}) {
  const l = DE[feld], bericht = mehr.bericht ?? f.soll.berichte[0], jahr = (Date.parse(f.soll.bis) - Date.parse(f.soll.von)) / 864e5 > 300, cik = String(f.cik).padStart(10, '0');
  const gebaut = typeof bau === 'function' ? bau(f) : { seiten: [[f.soll.berichte[0], [{ name: 'IncomeLossBeforeIncomeTaxes', zeile: 'Earnings before income taxes', genau: -3, von: f.soll.von, bis: f.soll.bis, wert: 1000 * T }]]], zelle: { concept: 'OperatingIncomeLoss', accn: f.soll.berichte[0], derivation: 'reported-3M' } };
  mehr.seiten?.(gebaut.seiten);
  const zelle = { value: wert, unit: f.soll.waehrung, start: f.soll.von, end: f.soll.bis, accuracy: 'filed', ...gebaut.zelle, ...mehr.zelle, ...(mehr.bericht && { accn: bericht }) };
  const leer = { value: null, reason: 'not-on-statement' }, zeilen = (x) => ({ ...Object.fromEntries(Object.values(DE).map((n) => [n, leer])), ...(x && { [l]: x }) });
  const firma = { cik, name: f.firma, asOf: '2026-12-31', status: mehr.status ?? 'ok', currency: mehr.status ? null : f.soll.waehrung, quarters: [{ end: f.soll.bis, ...zeilen(jahr ? null : zelle) }], derived: { ttm: zeilen(jahr ? { ...zelle, derivation: 'printed-year' } : null), margins: {}, growthYoY: leer } };
  const liste = gebaut.seiten.map(([accn, , form = '10-Q', eingereicht = '2026-12-01']) => ({ bericht: accn, form, eingereicht, link: link(accn, cik) }));
  const k = karte({ lauf: { usable: true, whole: true, red: [], asOf: '2026-12-31' }, firma, aktien: null, berichte: { liste, seiten: Object.fromEntries(gebaut.seiten.map(([accn, b, form]) => [accn, liesBericht(seite(b, { cik, form }))])) } }).karte;
  return { k, feld: jahr || mehr.status ? k.zwoelfMonate[feld] : k.quartale[0][feld] };
}
/** An export field as an answer to pruefe.js: the only differences are the name of the report and the fields an empty answer names as well. */
const antwort = (f, x) => ({ wert: x.wert, einheit: x.einheit, waehrung: x.waehrung, von: x.von ?? f.soll.von, bis: x.bis ?? f.soll.bis, bericht: x.belege?.[0].bericht ?? f.soll.berichte[0], ...(x.wert === null && { grundArt: x.grundArt, grund: x.grund }) });

test('error cases: the right figure passes, judged by pruefe.js', () => {
  const ohne = faelle.filter((f) => !FAELLE[f.id]).map((f) => f.zeile);
  assert.deepEqual([...new Set(ohne)].sort(), ['Aktien, verwässerter Durchschnitt', 'Bilanzsumme']); // this export has no such fields
  let n = 0;
  for (const [id, plan] of Object.entries(FAELLE)) if (typeof plan[1] === 'function') { const f = fall(id), { feld } = alsLauf(f, plan, f.soll.wert); assert.equal(feld.wert, f.soll.wert, id); assert.equal(urteile(f, antwort(f, feld)).urteil, 'richtig', id); n++; }
  assert.equal(n, 11);
});

test('error cases: the known wrong figure is stopped', () => {
  let n = 0;
  for (const [id, plan] of Object.entries(FAELLE)) {
    const f = fall(id), v = f.verfaelscht; if (typeof v.wert !== 'number' || (plan[1] && typeof plan[1] !== 'function')) continue;
    const { k, feld } = alsLauf(f, plan, v.wert, { zelle: { parts: undefined, derivation: 'reported-3M' }, bericht: v.bericht });
    assert.equal(feld.wert, null, id); assert.ok(!felder(k).some(([, x]) => x.wert !== null)); n++;
  }
  assert.equal(n, 9);
});

test('error cases: the traps the real pages hold', () => {
  const [xom, lhx, aaon] = ['XOM-umsatz-q3-2026', 'LHX-umsatz-q4-2025', 'AAON-gewinn-q1-2026'].map(fall), zeit = (f) => ({ von: f.soll.von, bis: f.soll.bis });
  // the report marks "Total revenues and other income" with the official name of revenue
  const x = alsLauf(xom, FAELLE[xom.id], xom.verfaelscht.wert, { zelle: { concept: 'Revenues' }, seiten: (s) => s[0][1].push({ name: 'Revenues', zeile: 'Total revenues and other income', genau: -6, ...zeit(xom), wert: xom.verfaelscht.wert }) }).feld;
  assert.deepEqual([x.wert, x.grundArt], [null, 'zeile-nicht-gedruckt']);
  // the annual report marks the year's revenue as the last quarter
  const l = alsLauf(lhx, FAELLE[lhx.id], lhx.verfaelscht.wert, { zelle: { parts: undefined, derivation: 'reported-3M' }, seiten: (s) => { s[0][1] = [{ name: 'Revenues', zeile: 'Total revenue', genau: -6, ...zeit(lhx), wert: lhx.verfaelscht.wert }]; } }).feld;
  assert.deepEqual([l.wert, l.grund], [null, SAETZE['year-printed-as-a-quarter'][1]]);
  // the first report was replaced by a corrected one
  const a = alsLauf(aaon, FAELLE[aaon.id], aaon.verfaelscht.wert, { bericht: aaon.verfaelscht.bericht, seiten: (s) => { s[0][2] = '10-Q/A'; s[0][3] = '2026-11-09'; s.push([aaon.verfaelscht.bericht, [{ name: 'NetIncomeLoss', zeile: 'Net income', genau: -3, ...zeit(aaon), wert: aaon.verfaelscht.wert }], '10-Q', '2026-05-07']); } }).feld;
  assert.equal(a.grundArt, 'zwei-fassungen'); assert.equal(urteile({ ...aaon, soll: { ...aaon.soll, wert: null } }, antwort(aaon, a)).urteil, 'richtig');
});

test('error cases: twelve months out of two versions are stopped, out of one they pass', () => {
  // HL and HON: the business sold since is in the old nine months and no longer in the new ones. Same pattern, made-up amounts.
  const k = nach((b) => { b.html[accnVon(2026, 1)].find((x) => x.name === 'Revenues' && x.bis === '2025-06-30' && x.von === '2025-01-01').wert -= 9 * J; b.html[accnVon(2026, 2)].find((x) => x.name === 'Revenues' && x.bis === '2025-09-30' && x.von === '2025-01-01').wert -= 9 * J; }).karte;
  assert.deepEqual([k.zwoelfMonate.umsatz.wert, k.zwoelfMonate.nettomarge.wert, k.quartale.find((q) => q.bis === '2025-12-31').umsatz.grundArt], [null, null, 'zwei-fassungen']);
  for (const id of ['HON-umsatz-12m-2026-09', 'HL-umsatz-12m-2026-09']) { const f = fall(id); const r = alsLauf(f, ['umsatz', gedruckt('Revenues', 'Sales')], f.verfaelscht.wert).feld; assert.equal(r.wert, null, id); }
});

test('error cases: another firm under the same name and a foreign report are empty', () => {
  for (const id of ['SUPN-umsatz-q3-2026', 'CNI-umsatz-2025']) { const f = fall(id), { k, feld } = alsLauf(f, FAELLE[id], f.verfaelscht.wert ?? f.soll.wert, { status: FAELLE[id][1] }); assert.equal(fuellung(k), 0); assert.ok(f.soll.leerGruende.includes(feld.grundArt), id); }
  const f = fall('CNI-umsatz-2025'); assert.equal(urteile(f, antwort(f, alsLauf(f, FAELLE[f.id], null, { status: 'files-40-F' }).feld)).urteil, 'noch nicht im Umfang');
});

test('amounts are read as marked; what is not understood is left out', () => {
  const zeig = (marke, inhalt, kontext = '') => liesBericht(`<xbrli:context id="a">${kontext}<xbrli:period><xbrli:startDate>2026-01-01</xbrli:startDate><xbrli:endDate>2026-03-31</xbrli:endDate></xbrli:period></xbrli:context><xbrli:unit id="u"><xbrli:measure>iso4217:USD</xbrli:measure></xbrli:unit><table><tr><td>Net&#160;sales</td><td>(<ix:nonFraction name="us-gaap:Revenues" contextRef="a" unitRef="u" ${marke}>${inhalt}</ix:nonFraction>)</td></tr></table>`).betraege[0];
  assert.deepEqual(zeig('scale="6" decimals="-6" format="ixt:num-dot-decimal"', '17,304.1'), { name: 'us-gaap:Revenues', von: '2026-01-01', bis: '2026-03-31', waehrung: 'USD', wert: 17304100000, genau: -6, zeile: 'Net sales' });
  assert.equal(zeig('scale="3" sign="-"', '<span>983</span>').wert, -983000); assert.equal(zeig('scale="6" format="ixt:fixed-zero"', '—').wert, 0);
  for (const [m, i] of [['format="ixt:num-comma-decimal"', '1.234,5'], ['', '12 or 13'], ['', '1,23'], ['', ''], ['format="ixt:num-comma-decimal"', '1,234'], ['format="ixt:date-monthname-day-year-en"', '2026']]) assert.equal(zeig(m, i), undefined);
  assert.equal(zeig('', '5', '<xbrli:segment>part of the firm</xbrli:segment>'), undefined);
});

// Fetching, with a stand-in for the SEC.
function netz(b = beispiel()) {
  const gefragt = [], html = Object.fromEntries(b.liste.map((x) => [x.link, seite(b.html[x.bericht], { form: x.form })]));
  const recent = { accessionNumber: [], form: [], filingDate: [], primaryDocument: [], reportDate: [] };
  for (const x of [...b.liste, { bericht: `${CIK}-26-000500`, form: '8-K', eingereicht: '2026-09-01' }]) { recent.accessionNumber.push(x.bericht); recent.form.push(x.form); recent.filingDate.push(x.eingereicht); recent.primaryDocument.push('bericht.htm'); recent.reportDate.push(x.periode ?? ''); }
  return { b, html, gefragt, laden: async (url) => { gefragt.push(url); return Buffer.from(url.startsWith('https://data.sec.gov/') ? JSON.stringify({ filings: { recent, files: [] } }) : html[url]); } };
}
const ordner = () => fs.mkdtempSync(path.join(os.tmpdir(), 'firma-'));
function laufOrdner(b) { const o = ordner(), z = (x) => `${JSON.stringify(x)}\n`; fs.writeFileSync(path.join(o, 'run.json'), JSON.stringify(b.lauf)); fs.writeFileSync(path.join(o, 'statements.ndjson'), z(b.firma) + z({ ...b.firma, cik: '0000000001' })); fs.writeFileSync(path.join(o, 'shares.ndjson'), z(b.aktien)); return o; }

test('from the files of a run to the export', async () => {
  const n = netz(), o = { lauf: laufOrdner(n.b), cik: '9999999', berichte: ordner() };
  const { karte: k } = await ausgeben(o, n.laden); assert.equal(fuellung(k), 40);
  const vorher = n.gefragt.length; await ausgeben(o, n.laden); assert.equal(n.gefragt.length, vorher + 1); // stored pages are not fetched again, the list is
  await assert.rejects(ausgeben({ ...o, cik: '5' }, n.laden), /nicht im Lauf/);
  const doppelt = laufOrdner(n.b); fs.appendFileSync(path.join(doppelt, 'statements.ndjson'), `${JSON.stringify(n.b.firma)}\n`); await assert.rejects(ausgeben({ ...o, lauf: doppelt }, n.laden), /doppelt/);
  const fremd = netz(); fremd.html[fremd.b.liste.at(-1).link] = seite(fremd.b.html[fremd.b.liste.at(-1).bericht], { cik: '0000000005' });
  await assert.rejects(ausgeben({ ...o, berichte: ordner() }, fremd.laden), /anderen Firma/);
  const gesperrt = netz(); gesperrt.b.lauf.usable = false; await assert.rejects(ausgeben({ lauf: laufOrdner(gesperrt.b), cik: CIK, berichte: ordner() }, gesperrt.laden), /nicht freigegeben/); assert.equal(gesperrt.gefragt.length, 0);
});

test('an amendment leaves every older figure empty, until a regular report filed after it prints the period again', async () => {
  const mit = async (mehr = {}, seiteVon = (h) => h, welches = 0) => {
    const b = beispiel(), z = b.firma.quarters[welches].revenue, accn = `${CIK}-26-000999`; b.liste.push({ bericht: accn, form: '10-Q/A', eingereicht: '2026-12-01', periode: '2026-09-30', link: link(accn), ...mehr });
    b.html[accn] = [{ name: 'Revenues', zeile: 'Net sales', von: z.start, bis: z.end, wert: z.value - J }, { name: 'NetIncomeLoss', zeile: 'Net income', von: '2026-07-01', bis: '2026-09-30', wert: b.firma.quarters[0].netIncome.value }];
    const n = netz(b); n.html[link(accn)] = seiteVon(n.html[link(accn)]); return (await ausgeben({ lauf: laufOrdner(b), cik: CIK, berichte: ordner() }, n.laden)).karte;
  };
  const satz = SAETZE['later-amendment'][1], ohneMarken = (h) => h.replace(/<\/?ix:nonFraction\b[^>]*>/gi, '');
  // what it changes is not asked: readable, unreadable, one row without its mark, in a sentence, an older quarter, no figure at all
  const formen = [[], [ohneMarken], [(h) => h.replace('num-dot-decimal', 'num-comma-decimal')], [(h) => h.replace(/<ix:nonFraction\b[^>]*us-gaap:Revenues[^>]*>(.*?)<\/ix:nonFraction>/gis, '$1')], [(h) => h.replace(/<table>.*?<\/table>/s, '<p>Net sales are corrected to $53,639,000.</p>')], [(h) => h, 1], [ohneMarken, 1], [() => '<html><body><p>Item 11. Executive Compensation</p></body></html>']];
  for (const f of formen) { const k = await mit({}, ...f); assert.equal(fuellung(k), 0); for (const q of k.quartale) assert.equal(q.umsatz.grund, satz); }
  for (const mehr of [{ periode: '' }, { form: '10-K/A' }, { eingereicht: eingereicht(2026, 2) }]) assert.equal(fuellung(await mit(mehr)), 0); // period unknown; the same day is not after
  // the June report amended in August: the September report prints its quarter and that of a year before once more, nothing else
  const k = await mit({ periode: '2026-06-30', eingereicht: '2026-08-20' }, ohneMarken), da = k.quartale.filter((q) => q.umsatz.wert !== null);
  assert.deepEqual(da.map((q) => q.bis), ['2025-09-30', '2026-09-30']); for (const q of da) for (const n of Object.keys(DE)) assert.deepEqual(q[n].belege.map((b) => b.bericht), [accnVon(2026, 2)]);
  assert.ok(k.umsatzwachstum.wert !== null); assert.equal(k.zwoelfMonate.umsatz.wert, null); assert.equal(fuellung(k), 9);
  assert.deepEqual(k.quartale.filter((q) => q.umsatz.wert === null).map((q) => q.umsatz.grund), Array(6).fill(satz)); // the September report is there, but does not print them
  const nachtrag = (nr, eingereicht, periode) => ({ bericht: `${CIK}-26-00099${nr}`, form: '10-Q/A', eingereicht, periode, link: link(`${CIK}-26-00099${nr}`) });
  for (const zwei of [[nachtrag(1, '2026-08-20', '2026-06-30'), nachtrag(2, '2026-12-01', '2026-09-30')], [nachtrag(2, '2026-12-01', '2026-09-30'), nachtrag(1, '2026-08-20', '2026-06-30')]]) assert.equal(fuellung(nach((b) => { for (const a of zwei) { b.liste.push(a); b.html[a.bericht] = []; } }).karte), 0); // the last one counts
  const anders = nach((b) => { b.liste.push({ bericht: `${CIK}-26-000999`, form: '10-Q/A', eingereicht: '2026-08-20', periode: '2026-06-30', link: link(`${CIK}-26-000999`) }); b.html[`${CIK}-26-000999`] = []; b.html[accnVon(2026, 2)].find((x) => x.name === 'Revenues' && x.von === '2025-07-01').wert -= J; }).karte;
  assert.deepEqual([anders.quartale[3].umsatz.wert, anders.quartale[3].umsatz.grund], [null, SAETZE['later-filing-prints-another-figure'][1]]); // printed again, but not as the reader has it
  assert.equal(fuellung(await mit({ periode: '2024-03-31', eingereicht: '2024-06-01' })), 40); // long ago: nothing shown rests on it
});

test('the list of reports comes whole or not at all', async () => {
  const n = netz(), l = await verzeichnis([CIK], '2024-01-01', STAND, n.laden);
  assert.equal(l.length, 11); assert.ok(l.every((b) => /^10-/.test(b.form)));
  assert.ok((await verzeichnis([CIK], '2024-01-01', '2026-10-01', n.laden)).every((b) => b.eingereicht <= '2026-10-01'));
  await assert.rejects(verzeichnis([CIK], '2024-01-01', STAND, async () => '{"filings":{"recent":{"accessionNumber":["x"],"form":[]}}}'), /andere Form/);
  const aeltere = async (url) => Buffer.from(JSON.stringify(url.includes('submissions-001') ? { accessionNumber: [accnVon(2024, 0)], form: ['10-Q'], filingDate: ['2024-05-05'], primaryDocument: ['a.htm'], reportDate: [''] } : { filings: { recent: { accessionNumber: [accnVon(2026, 0)], form: ['10-Q'], filingDate: ['2026-05-05'], primaryDocument: ['a.htm'], reportDate: [''] }, files: [{ name: 'CIK1-submissions-001.json', filingFrom: '2020-01-01', filingTo: '2025-01-01' }] } }));
  assert.equal((await verzeichnis([CIK], '2024-01-01', STAND, aeltere)).length, 2);
});

test('half a page is refused, a changed stored page is fetched again, the contact goes to the SEC only', async () => {
  const n = netz(), eine = [n.b.liste[0]], o = ordner();
  await assert.rejects(seiten(eine, o, async () => Buffer.from('<html><body>')), /unvollständig/); assert.deepEqual(fs.readdirSync(o), []);
  await seiten(eine, o, n.laden); fs.appendFileSync(path.join(o, `${eine[0].bericht}.htm`), 'x'); await seiten(eine, o, n.laden); assert.equal(n.gefragt.length, 2);
  await assert.rejects(abruf('https://example.com/', 'a@example.com'), (e) => /Nur Adressen/.test(e.message) && !e.message.includes('a@example.com'));
  await assert.rejects(abruf('https://www.sec.gov/', ''), /SEC_CONTACT fehlt/);
});

// The page.
const MARGEN3 = { bruttomarge: 1, betriebsmarge: 1, nettomarge: 1 };
const tafeln = (s) => Object.fromEntries([...s.matchAll(/<div id="([^"]+)" class="tafel" popover>(.*?)<\/div>/gs)].map((m) => [m[1], m[2]]));
const ohneZeichen = (x) => x.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const voll = (x) => x.toLocaleString('de-DE').replace('-', '\u2212');

test('the page shows every figure with period, unit and the links to its reports', () => {
  const k = baue(beispiel()).karte, s = zeige(k), t = tafeln(s);
  assert.equal(Object.keys(t).length, 40); assert.equal((s.match(/class="wert"/g) ?? []).length, 40); assert.ok(!s.includes('class="leer"'));
  for (const [id] of Object.entries(t)) assert.ok(s.includes(`popovertarget="${id}">`), id);
  const pruefe = (id, f, belege = f.belege) => {
    const text = ohneZeichen(t[id]); assert.deepEqual([...t[id].matchAll(/href="([^"]+)"/g)].map((m) => ohneZeichen(m[1])), belege.map((b) => b.link), id);
    assert.ok(text.includes(`${f.von.split('-').reverse().join('.')} bis ${f.bis.split('-').reverse().join('.')}`), id); assert.ok(text.includes(f.einheit === 'Geld' ? `${voll(f.wert)} USD` : ' %'), id);
    for (const b of belege) assert.ok(text.includes(`${voll(b.wert)} USD Zeile „${b.zeile}“`) && text.includes(`${b.form} vom ${b.eingereicht.split('-').reverse().join('.')}`), id);
  };
  for (const q of k.quartale) for (const n of Object.keys(DE)) pruefe(`q-${q.bis}-${n}`, q[n]);
  for (const [n, f] of Object.entries(k.zwoelfMonate)) pruefe(`z-${n}`, f);
  pruefe('wachstum', k.umsatzwachstum); assert.match(ohneZeichen(t.wachstum), /Neuestes Quartal: [\d.]+ USD .*Vorjahresquartal: [\d.]+ USD/);
  assert.ok(ohneZeichen(t['z-nettomarge']).includes(`Nettogewinn: ${voll(k.zwoelfMonate.nettogewinn.wert)} USD`) && ohneZeichen(t['z-nettomarge']).includes(`geteilt durch Umsatz: ${voll(k.zwoelfMonate.umsatz.wert)} USD`));
  assert.ok(ohneZeichen(t['q-2025-12-31-umsatz']).includes(`abzüglich ${voll(k.quartale[4].umsatz.belege[1].wert)} USD`)); // the nine months taken off the year
  assert.ok(ohneZeichen(s).includes('Probe: Diese Zahlen sind noch nicht freigegeben.'));
});

test('behind the tap stands the exact amount of the export, and every view says that it is a trial', () => {
  const k = nach((b) => { const z = b.firma.quarters[0].revenue; b.firma.quarters = [b.firma.quarters[0]]; b.firma.derived = {}; z.value = 123.45; Object.assign(b.html[z.accn].find((x) => x.name === 'Revenues' && x.von === z.start && x.bis === z.end), { wert: 123.45, genau: 2 }); }).karte;
  const t = tafeln(zeige(k)); assert.equal(k.quartale[0].umsatz.wert, 123.45); assert.equal(ohneZeichen(t['q-2026-09-30-umsatz']).match(/123,45 USD/g).length, 2); // the figure and the row behind it
  const g = baue(beispiel()).karte, s = zeige(g), tg = tafeln(s);
  for (const [id, f] of [...Object.keys(MARGEN3).map((n) => [`z-${n}`, g.zwoelfMonate[n]]), ['wachstum', g.umsatzwachstum]]) assert.equal(Number(ohneZeichen(tg[id]).match(/(\u2212?[\d.]+,\d+) %/)[1].replace(/\./g, '').replace(',', '.').replace('\u2212', '-')), f.wert, id);
  for (const [id, x] of Object.entries(tg)) assert.ok(x.includes('Probe, nicht freigegeben'), id);
  for (const klasse of ['.probe', '.tafel .marke']) assert.match(s, new RegExp(`\\${klasse}\\{[^}]*position:sticky;top:`)); // stays in sight while scrolling
});

test('a loss stands with its minus already before the tap', () => {
  const k = baue(beispiel()).karte, s = zeige(k), knopf = (id) => ohneZeichen(s.match(new RegExp(`<button[^>]*popovertarget="${id}"[^>]*>(.*?)</button>`, 's'))[1]);
  assert.ok(k.quartale.at(-1).nettogewinn.wert < 0 && k.zwoelfMonate.nettomarge.wert < 0);
  for (const id of ['q-2026-09-30-nettogewinn', 'z-nettogewinn', 'z-nettomarge']) assert.match(knopf(id), /^\u2212\d/, id);
  assert.match(knopf('q-2026-09-30-umsatz'), /^\d/);
});

test('no column lies over a figure: half a number would read as another one', () => {
  const s = zeige(baue(beispiel()).karte); assert.doesNotMatch(s, /position:sticky;left/);
  assert.match(s, /@media\(max-width:52rem\)\{thead\{display:none\}tr\{display:grid;/); // on a phone each quarter is a block, with the name over each figure
  for (const n of ['Umsatz', 'Bruttogewinn', 'Betriebsergebnis', 'Nettogewinn']) assert.equal(s.split(`<td data-name="${n}">`).length - 1, 8);
});

test('an empty field shows its reason and never a zero or a figure', () => {
  const k = nach((b) => { for (const q of b.firma.quarters) q.operatingIncome = { value: null, reason: 'not-on-statement' }; for (const o of [b.firma.derived.ttm, b.firma.derived.margins]) o[o === b.firma.derived.ttm ? 'operatingIncome' : 'operating'] = { value: null, reason: 'not-on-statement' }; }).karte;
  const s = zeige(k), t = tafeln(s), satz = SAETZE['not-on-statement'][1];
  assert.equal((s.match(/class="leer"/g) ?? []).length, 10);
  for (const id of ['z-betriebsergebnis', 'z-betriebsmarge', ...k.quartale.map((q) => `q-${q.bis}-betriebsergebnis`)]) { assert.ok(ohneZeichen(t[id]).includes(satz), id); assert.ok(!/USD|%|href/.test(t[id]), id); }
  assert.equal(ohneZeichen(s).split(satz).length - 1, 10 + 2 + 1); // behind the tap, on the two tiles and once in the list below the quarters
  const fremd = ohneZeichen(zeige(nach((b) => { b.firma.status = 'files-40-F'; b.firma.currency = null; }).karte)); assert.ok(fremd.includes(SAETZE['files-40-F'][1])); assert.ok(!/USD|Quartal/.test(fremd));
});

test('a figure changed in the finished export is not shown, and text from a report stays text', () => {
  const k = baue(beispiel()).karte, falsch = kopie(k); falsch.quartale[7].umsatz.wert += 1000; assert.throws(() => zeige(falsch), /fehlerhaft/);
  const boese = '<script>alert(1)</script>"\'&'; const b = beispiel(); b.firma.name = boese; const m = kopie(baue(b).karte); for (const [, f] of felder(m)) for (const x of f.belege) x.zeile = boese;
  const s = zeige(m); assert.ok(!/<script/i.test(s)); assert.ok(ohneZeichen(s.replace(/<[a-z/][^>]*>/g, '')).includes('alert(1)')); assert.match(s, /default-src 'none'/);
  const o = ordner(), aus = path.join(o, 'k.html'), ruf = (x) => { fs.writeFileSync(path.join(o, 'k.json'), JSON.stringify(x)); return seitenProgramm(['--karte', path.join(o, 'k.json'), '--aus', aus]); };
  assert.equal(ruf(falsch), 1); assert.ok(!fs.existsSync(aus)); assert.equal(ruf(k), 0); assert.equal(fs.readFileSync(aus, 'utf8'), zeige(k)); assert.equal(seitenProgramm([]), 2);
});
