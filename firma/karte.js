'use strict';
/**
 * One firm of the reader's output -> the export for its company page. Format: README.md in this folder.
 *
 * Every figure is proved a second time, without the reader: each amount it consists of must stand in the report the reader names, under the
 * official name, period, currency and sign the reader gives, and the calculation is done again here. What fails is empty with its reason.
 * Fields are written one by one; nothing of a reader's cell is copied as a whole, because emptied cells keep the amount they lost.
 */
const { grundZu, SAETZE, ALLGEMEIN } = require('./gruende.js');
const FORMAT = 1, QUARTALE = 8, QUARTAL = [75, 120], JAHR = [350, 380];
const ZEILEN = { umsatz: 'revenue', bruttogewinn: 'grossProfit', betriebsergebnis: 'operatingIncome', nettogewinn: 'netIncome' };
const MARGEN = { bruttomarge: ['gross', 'bruttogewinn'], betriebsmarge: ['operating', 'betriebsergebnis'], nettomarge: ['net', 'nettogewinn'] };
const ACCN = /^\d{10}-\d\d-\d{6}$/, TAG = /^\d{4}-\d\d-\d\d$/, FORM = /^10-(Q|K|KT|QT)(\/A)?$/;
const LINK = /^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/(\d{18})\/[\w.-]+\.html?$/;
const tage = (von, bis) => (Date.parse(bis) - Date.parse(von)) / 86400000;
const num = (x) => typeof x === 'number' && Number.isFinite(x);
const istTag = (t) => TAG.test(t) && new Date(`${t}T00:00:00Z`).toISOString().slice(0, 10) === t;
const nah = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b), 1);

/** The printed amounts behind a reader's cell, each with the sign it counts with; null for a shape this program does not know. */
function posten(z) {
  const eins = (vorzeichen, name, von, bis, wert, bericht) => ({ vorzeichen, name, von, bis, wert, bericht });
  if (z.derivation === 'revenue-less-cost-of-revenue' || z.derivation === 'calculated-year') {
    if (z.terms?.length !== 2) return null;
    return z.terms.flatMap((t, i) => (t.parts ?? [{ ...t, val: t.value }]).map((p, j) => eins((i ? -1 : 1) * (j ? -1 : 1), t.concept, p.start, p.end, p.val, p.accn)));
  }
  if (z.terms || (z.rows && z.parts) || (!z.rows && / [+-] /.test(z.concept))) return null; // a sum of rows the reader does not list cannot be looked up
  if (['year-minus-9M', 'YTD-minus-YTD', 'year-minus-three-quarters'].includes(z.derivation)) return z.parts?.length > 1 ? z.parts.map((p, j) => eins(j ? -1 : 1, z.concept, p.start, p.end, p.val, p.accn)) : null;
  if (!['reported-3M', 'reported-year', 'printed-year'].includes(z.derivation) || z.parts) return null;
  // The reader gives a subtracted row as what it contributes: a loss of others printed as -81 stands there as 81.
  return z.rows ? z.rows.map((r) => eins(r.subtracted ? -1 : 1, r.concept, z.start, z.end, r.subtracted ? -r.value : r.value, z.accn)) : [eins(1, z.concept, z.start, z.end, z.value, z.accn)];
}

/** own:Name is a name the firm made up itself, every other one is official. */
const gleicherName = (amtlich, name) => { const [raum, wort] = String(amtlich).split(':'), eigen = String(name).startsWith('own:'); return wort === (eigen ? name.slice(4) : name) && (raum === 'us-gaap') !== eigen; };

/**
 * @param {object} berichte { liste: [{ bericht, form, eingereicht, link }] every 10-Q and 10-K of the firm since the oldest one used, seiten: { [bericht]: liesBericht(page) } }
 * @returns {string|object} code of what speaks against the amount, or what proves it
 */
function belege(p, zeile, waehrung, { liste, seiten }) {
  const gemeint = (b) => gleicherName(b.name, p.name) && b.von === p.von && b.bis === p.bis && b.waehrung === waehrung;
  // What an amendment changes is never asked: no figure up to its period (ten days for a year printed as ending with the month) rests on a report filed before or with it.
  const seit = liste.filter((b) => b.form.endsWith('/A') && !(tage(b.periode, p.bis) >= 10)).map((b) => b.eingereicht).sort().at(-1);
  const gilt = (b) => !seit || (!b.form.endsWith('/A') && b.eingereicht > seit && seiten[b.bericht].betraege.some(gemeint));
  const genannt = liste.find((b) => b.bericht === p.bericht);
  if (!genannt || !num(p.wert)) return 'nicht-im-bericht';
  const quelle = [genannt, ...liste].find(gilt), seite = seiten[quelle?.bericht];
  if (!quelle) return 'later-amendment';
  const stellen = seite.betraege.filter(gemeint), treffer = stellen.filter((b) => b.wert === p.wert);
  if (!treffer.length) return quelle === genannt ? 'nicht-im-bericht' : 'later-filing-prints-another-figure';
  const einheit = (b) => (num(b.genau) ? 10 ** -b.genau : 0);
  // Another amount is another version, unless one of the two is only rounded more; then half its unit is no difference.
  const anders = (b) => Math.abs(b.wert - p.wert) > (einheit(b) === einheit(treffer[0]) ? 0 : Math.max(einheit(b), einheit(treffer[0])) / 2);
  if (stellen.some(anders)) return 'printed-and-filed-figure-differ';
  // An annual report that marks a year's amount as the last quarter: the year itself is then missing on the page.
  if (/^10-K/.test(quelle.form) && tage(p.von, p.bis) < 120 && !seite.betraege.some((b) => gleicherName(b.name, p.name) && b.bis === p.bis && tage(b.von, b.bis) > 300 && b.wert !== p.wert)) return 'year-printed-as-a-quarter';
  // Any later report counts, also one the reader does not name.
  const spaeter = liste.filter((b) => b.eingereicht > quelle.eingereicht);
  if (spaeter.some((b) => seiten[b.bericht].betraege.filter(gemeint).some(anders))) return 'later-filing-prints-another-figure';
  // A later report whose amounts cannot be read could hold another figure, and nobody would see it.
  if (spaeter.some((b) => seiten[b.bericht].offen.some(gemeint) || (!b.form.endsWith('/A') && !seiten[b.bericht].betraege.length))) return 'later-filing-not-understood';
  const gedruckt = treffer.map((b) => b.zeile).find(Boolean) ?? '';
  if (zeile === 'umsatz' && p.vorzeichen > 0 && /other income/i.test(gedruckt)) return 'total-includes-other-income';
  return { rechenzeichen: p.vorzeichen > 0 ? '+' : '-', wert: p.wert, waehrung, von: p.von, bis: p.bis, zeile: gedruckt, name: treffer[0].name, bericht: quelle.bericht, form: quelle.form, eingereicht: quelle.eingereicht, link: quelle.link };
}

const summe = (liste) => liste.reduce((s, b) => s + (b.rechenzeichen === '+' ? b.wert : -b.wert), 0);

/** @returns {{karte: object, unbekannt: string[]}} the export and every reader's code without a German sentence. Throws when the run or the list of reports may not be used. */
function karte({ lauf, firma, aktien, berichte }) {
  if (lauf?.usable !== true || lauf.whole !== true || lauf.red?.length !== 0) throw new Error('Der Lauf des Lesers ist nicht freigegeben');
  if (!istTag(lauf.asOf) || firma?.asOf !== lauf.asOf) throw new Error('Firma und Lauf haben nicht denselben Stand');
  if (!/^\d{10}$/.test(firma.cik)) throw new Error('Nummer der Firma fehlt');
  const unbekannt = [], waehrung = /^[A-Z]{3}$/.test(firma.currency ?? '') ? firma.currency : null;
  const leer = (code, einheit, von, bis) => { const g = grundZu(code); if (g.unbekannt) unbekannt.push(g.unbekannt); return { wert: null, einheit, waehrung: einheit === 'Geld' ? waehrung : null, von: von ?? null, bis: bis ?? null, grundArt: g.grundArt, grund: g.grund }; };
  const voll = (wert, einheit, von, bis, liste) => ({ wert, einheit, waehrung: einheit === 'Geld' ? waehrung : null, von, bis, art: liste.length === 1 ? 'gedruckt' : 'gerechnet', belege: liste });
  const fertig = (quartale, zwoelfMonate, wachstum, grund) => {
    const symbole = [...new Set((aktien?.cik === firma.cik ? aktien.classes ?? [] : []).flatMap((k) => k.symbols ?? []))].filter((s) => /^[A-Z][A-Z0-9.-]{0,9}$/.test(s));
    const k = { format: FORMAT, cik: firma.cik, name: String(firma.name), kuerzel: symbole, stand: lauf.asOf, ...(grund && { grundArt: grund.grundArt, grund: grund.grund }), quartale, zwoelfMonate, umsatzwachstum: wachstum };
    const klagen = pruefeKarte(k); if (klagen.length) throw new Error(`Die Ausgabe ist fehlerhaft: ${klagen[0]}`);
    return { karte: k, unbekannt: [...new Set(unbekannt)] };
  };
  const alleLeer = (code) => ({ ...Object.fromEntries(Object.keys(ZEILEN).map((n) => [n, leer(code, 'Geld')])), ...Object.fromEntries(Object.keys(MARGEN).map((n) => [n, leer(code, 'Prozent')])) });
  if (firma.status !== 'ok' || !waehrung) return fertig([], alleLeer(firma.status), leer(firma.status, 'Prozent'), leer(firma.status, 'Geld'));

  const { liste, seiten } = berichte, nummern = liste.map((b) => b.bericht);
  if (new Set(nummern).size !== nummern.length || liste.some((b) => !ACCN.test(b.bericht) || !FORM.test(b.form) || !istTag(b.eingereicht) || LINK.exec(b.link)?.[1] !== b.bericht.replace(/-/g, ''))) throw new Error('Die Liste der Berichte ist fehlerhaft');
  for (const b of liste) if (!Array.isArray(seiten[b.bericht]?.betraege)) throw new Error(`Bericht ${b.bericht} fehlt`);

  /** A reader's cell, held against the reports. */
  const geld = (z, name, von, bis, laenge) => {
    if (!z || z.value === null || z.value === undefined) return leer(z?.reason, 'Geld', von, bis);
    const teile = posten(z);
    if (!num(z.value) || z.unit !== waehrung || !['filed', 'printed-unit', 'unknown'].includes(z.accuracy) || !teile) return leer(`form:${z.derivation}`, 'Geld', von, bis);
    if (z.end !== bis || !istTag(z.start) || tage(z.start, z.end) < laenge[0] || tage(z.start, z.end) > laenge[1]) return leer('quarter-not-derivable', 'Geld', von, bis);
    const liste2 = teile.map((p) => belege(p, name, waehrung, berichte)), fehler = liste2.find((b) => typeof b === 'string');
    if (fehler) return leer(fehler, 'Geld', z.start, bis);
    return zeitraumPasst(liste2, z.start, z.end, laenge) && nah(summe(liste2), z.value) ? voll(z.value, 'Geld', z.start, z.end, liste2) : leer('rechnung-falsch', 'Geld', z.start, bis);
  };
  const quelle = firma.quarters.slice(0, QUARTALE);
  if (quelle.some((q, i) => !istTag(q.end) || (i && q.end >= quelle[i - 1].end))) throw new Error('Die Quartale stehen nicht in der erwarteten Reihenfolge');
  const quartal = (q) => { const von = Object.values(ZEILEN).map((l) => q[l]?.start).find(Boolean) ?? null; return { bis: q.end, ...Object.fromEntries(Object.entries(ZEILEN).map(([n, l]) => [n, geld(q[l], n, von, q.end, QUARTAL)])) }; };
  const neueste = quelle.map(quartal), ende = neueste[0]?.bis ?? null;

  const zwoelf = Object.fromEntries(Object.entries(ZEILEN).map(([n, l]) => {
    const z = firma.derived?.ttm?.[l];
    if (!z || z.value === null || z.value === undefined || z.derivation !== 'sum-of-four-quarters') return [n, geld(z, n, null, ende, JAHR)];
    const vier = neueste.slice(0, 4).map((q) => q[n]);
    if (vier.length < 4 || vier.some((v) => v.wert === null)) return [n, leer('teil-nicht-belegt', 'Geld', null, ende)];
    if (!gleicheZeilen(vier) || !dauert(vier[3].von, ende, JAHR)) return [n, leer('nicht-vergleichbar', 'Geld', null, ende)];
    const schliesst = vier.every((v, i) => !i || tage(v.bis, vier[i - 1].von) === 1);
    return [n, schliesst && z.end === ende && z.start === vier[3].von && z.unit === waehrung && nah(vier.reduce((s, v) => s + v.wert, 0), z.value) ? voll(z.value, 'Geld', z.start, z.end, vier.flatMap((v) => v.belege)) : leer('rechnung-falsch', 'Geld', null, ende)];
  }));
  for (const [n, [l, zaehler]] of Object.entries(MARGEN)) {
    const z = firma.derived?.margins?.[l], oben = zwoelf[zaehler], unten = zwoelf.umsatz;
    if (!num(z?.value)) zwoelf[n] = leer(z?.reason, 'Prozent', null, ende);
    else if (oben.wert === null || unten.wert === null) zwoelf[n] = leer('teil-nicht-belegt', 'Prozent', null, ende);
    else zwoelf[n] = unten.wert > 0 && oben.von === unten.von && z.unit === '%' && nah((oben.wert / unten.wert) * 100, z.value) ? voll(z.value, 'Prozent', unten.von, ende, [...oben.belege, ...unten.belege]) : leer('rechnung-falsch', 'Prozent', null, ende);
  }

  const g = firma.derived?.growthYoY, jetzt = neueste[0]?.umsatz;
  const vorjahr = () => {
    if (g.derivation === 'against-year-ago') return neueste.find((q) => q.bis === g.priorEnd)?.umsatz;
    const [a, b] = g.parts ?? [], v = firma.comparison?.revenue; // both quarters as the newest report prints them side by side
    return g.derivation === 'against-own-comparison' && a?.val === jetzt.wert && v?.value === b?.val && v?.end === b?.end ? geld(v, 'umsatz', v.start, v.end, QUARTAL) : undefined;
  };
  const wachstum = () => {
    if (!num(g?.value)) return leer(g?.reason, 'Prozent', null, ende);
    const davor = vorjahr();
    if (!davor || davor.wert === null || jetzt.wert === null) return leer('teil-nicht-belegt', 'Prozent', null, ende);
    if (!wieVorjahr(jetzt, davor)) return leer('nicht-vergleichbar', 'Prozent', null, ende);
    const abstand = tage(davor.bis, jetzt.bis);
    return davor.wert > 0 && abstand > 340 && abstand < 390 && g.unit === '%' && g.end === ende && nah((jetzt.wert / davor.wert - 1) * 100, g.value) ? voll(g.value, 'Prozent', jetzt.von, ende, [...jetzt.belege, ...davor.belege]) : leer('rechnung-falsch', 'Prozent', null, ende);
  };
  return fertig(neueste.reverse(), zwoelf, wachstum());
}

/** The amounts by the official name of their row, in each row the longest period first: its sign is the sign the whole row counts with. */
const zeilen = (liste) => [...new Set(liste.map((b) => b.name))].map((name) => liste.filter((b) => b.name === name).sort((a, b) => a.von.localeCompare(b.von) || b.bis.localeCompare(a.bis)));
const dauert = (von, bis, laenge) => tage(von, bis) >= laenge[0] && tage(von, bis) <= laenge[1];

/**
 * The one period the amounts add up to, or null. Each row of the report (by its official name) counts by itself and has to give the same period:
 * either one amount, or a long period less shorter ones that begin with it and follow each other without a gap. No amount counts twice.
 */
function zeitraum(liste) {
  const ergebnis = new Set();
  for (const [lang, ...kurz] of zeilen(liste)) {
    let von = lang.von;
    for (const k of kurz) { if (k.rechenzeichen === lang.rechenzeichen || k.von !== von || k.bis >= lang.bis) return null; von = new Date(Date.parse(k.bis) + 86400000).toISOString().slice(0, 10); }
    ergebnis.add(`${von}/${lang.bis}`);
  }
  const [von, bis] = ergebnis.size === 1 ? [...ergebnis][0].split('/') : [];
  return von ? { von, bis } : null;
}
const zeitraumPasst = (liste, von, bis, laenge) => { const z = zeitraum(liste); return z?.von === von && z.bis === bis && dauert(von, bis, laenge); };

/** Figures of several periods may be held against each other or added up only when the same official rows stand behind each, with the same sign and in one currency. For every field. */
const gleicheZeilen = (felder) => new Set(felder.map((f) => JSON.stringify(zeilen(f.belege).map(([b]) => `${b.rechenzeichen} ${b.name} ${b.waehrung}`).sort()))).size === 1;
/** Against a year ago also the length has to be the same: 90 and 92 days are, thirteen and fourteen weeks are not. */
const wieVorjahr = (jetzt, davor) => gleicheZeilen([jetzt, davor]) && Math.abs(tage(jetzt.von, jetzt.bis) - tage(davor.von, davor.bis)) <= 3;

const FELD_LEER = ['wert', 'einheit', 'waehrung', 'von', 'bis', 'grundArt', 'grund'], FELD_VOLL = ['wert', 'einheit', 'waehrung', 'von', 'bis', 'art', 'belege'];
const BELEG = ['rechenzeichen', 'wert', 'waehrung', 'von', 'bis', 'zeile', 'name', 'bericht', 'form', 'eingereicht', 'link'];
const KOPF = ['format', 'cik', 'name', 'kuerzel', 'stand', 'quartale', 'zwoelfMonate', 'umsatzwachstum'];
const genau = (x, felder) => x !== null && typeof x === 'object' && JSON.stringify(Object.keys(x).sort()) === JSON.stringify([...felder].sort());
const DEUTSCH = new Map([...Object.values(SAETZE), ALLGEMEIN].map(([art, satz]) => [satz, art]));

/** Checks an export on its own, without the reader: for this program before it writes and for the page before it shows. @returns {string[]} complaints, empty means fine */
function pruefeKarte(k) {
  if (!genau(k, k?.grund === undefined ? KOPF : [...KOPF, 'grundArt', 'grund'])) return ['Die Karte hat nicht die vereinbarten Felder'];
  const klagen = [], waehrungen = new Set(), sag = (wo, was) => klagen.push(`${wo}: ${was}`);
  if (k.format !== FORMAT || !/^\d{10}$/.test(k.cik) || !k.name.trim() || !istTag(k.stand) || !Array.isArray(k.kuerzel)) sag('Kopf', 'unvollständig');
  if (k.grund !== undefined && (DEUTSCH.get(k.grund) !== k.grundArt || k.quartale.length)) sag('Kopf', 'Grund passt nicht');
  const feld = (wo, f, einheit, bis) => {
    if (!genau(f, f?.wert === null ? FELD_LEER : FELD_VOLL)) return sag(wo, 'nicht die vereinbarten Felder');
    if (f.einheit !== einheit || (einheit === 'Geld' ? f.waehrung !== null && !/^[A-Z]{3}$/.test(f.waehrung) : f.waehrung !== null)) sag(wo, 'Einheit oder Währung falsch');
    if (f.bis !== bis || (f.von !== null && !(istTag(f.von) && f.von < f.bis))) sag(wo, 'Zeitraum falsch');
    if (f.waehrung) waehrungen.add(f.waehrung);
    if (f.wert === null) { if (DEUTSCH.get(f.grund) !== f.grundArt) sag(wo, 'leer ohne gültigen Grund'); return undefined; }
    if (!num(f.wert) || f.von === null || (einheit === 'Geld' && !f.waehrung) || !Array.isArray(f.belege) || !f.belege.length) return sag(wo, 'Zahl ohne Beleg, Zeitraum oder Währung');
    for (const b of f.belege) {
      if (!genau(b, BELEG) || !num(b.wert) || !/^[A-Z]{3}$/.test(b.waehrung) || !/^[\w.-]+:\w+$/.test(b.name) || !['+', '-'].includes(b.rechenzeichen) || !istTag(b.von) || !istTag(b.bis) || !FORM.test(b.form) || !istTag(b.eingereicht) || b.eingereicht <= b.bis || b.eingereicht > k.stand || !ACCN.test(b.bericht) || LINK.exec(b.link)?.[1] !== b.bericht.replace(/-/g, '')) return sag(wo, 'Beleg unvollständig');
    }
    for (const b of f.belege) waehrungen.add(b.waehrung);
    if (f.art !== (f.belege.length === 1 ? 'gedruckt' : 'gerechnet')) sag(wo, 'gedruckt oder gerechnet stimmt nicht');
    if (einheit === 'Geld' && !nah(summe(f.belege), f.wert)) sag(wo, 'Zahl ergibt sich nicht aus den Belegen');
    return undefined;
  };
  if (!Array.isArray(k.quartale) || k.quartale.length > QUARTALE || k.quartale.some((q, i) => !genau(q, ['bis', ...Object.keys(ZEILEN)]) || !istTag(q.bis) || (i && q.bis <= k.quartale[i - 1].bis))) return [...klagen, 'Quartale: falsch aufgebaut'];
  for (const q of k.quartale) for (const n of Object.keys(ZEILEN)) { feld(`${q.bis} ${n}`, q[n], 'Geld', q.bis); if (q[n]?.belege?.length && !zeitraumPasst(q[n].belege, q[n].von, q.bis, QUARTAL)) sag(`${q.bis} ${n}`, 'Zeitraum passt nicht zu den Belegen'); }
  const ende = k.quartale.at(-1)?.bis ?? null, z = k.zwoelfMonate;
  if (!genau(z, [...Object.keys(ZEILEN), ...Object.keys(MARGEN)])) return [...klagen, 'Zwölf Monate: falsch aufgebaut'];
  const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const n of Object.keys(ZEILEN)) {
    feld(`zwölf Monate ${n}`, z[n], 'Geld', ende);
    if (!z[n]?.belege?.length) continue;
    // either the four newest quarters of this page, or amounts of a whole year
    const vier = k.quartale.slice(-4).map((q) => q[n]), ausVier = vier.length === 4 && vier.every((v, i) => v.belege && (!i || tage(vier[i - 1].bis, v.von) === 1)) && gleich(z[n].belege, [...vier].reverse().flatMap((v) => v.belege));
    if (ausVier && !gleicheZeilen(vier)) sag(`zwölf Monate ${n}`, 'nicht viermal dieselbe Zeile');
    if (ausVier ? z[n].von !== vier[0].von || !dauert(z[n].von, ende, JAHR) : !zeitraumPasst(z[n].belege, z[n].von, z[n].bis, JAHR)) sag(`zwölf Monate ${n}`, 'Zeitraum passt nicht zu den Belegen');
  }
  for (const [n, [, zaehler]] of Object.entries(MARGEN)) {
    feld(`zwölf Monate ${n}`, z[n], 'Prozent', ende);
    const oben = z[zaehler], unten = z.umsatz;
    if (z[n]?.wert != null && !(unten.wert > 0 && num(oben.wert) && oben.von === unten.von && z[n].von === unten.von && gleich(z[n].belege, [...oben.belege, ...unten.belege]) && nah((oben.wert / unten.wert) * 100, z[n].wert))) sag(n, 'Marge ergibt sich nicht aus den Beträgen');
  }
  const w = k.umsatzwachstum, jetzt = k.quartale.at(-1)?.umsatz;
  feld('Umsatzwachstum', w, 'Prozent', ende);
  if (w?.wert != null) {
    const n = jetzt?.belege?.length ?? 0, davor = w.belege?.slice(n) ?? [], zeit = davor.length ? zeitraum(davor) : null, abstand = zeit ? tage(zeit.bis, ende) : 0;
    if (!(n && w.von === jetzt.von && gleich(w.belege.slice(0, n), jetzt.belege) && zeit && zeitraumPasst(davor, zeit.von, zeit.bis, QUARTAL) && wieVorjahr(jetzt, { ...zeit, belege: davor }) && abstand > 340 && abstand < 390 && summe(davor) > 0 && nah((jetzt.wert / summe(davor) - 1) * 100, w.wert))) sag('Umsatzwachstum', 'ergibt sich nicht aus den Beträgen');
  }
  if (waehrungen.size > 1) sag('Karte', 'Währung nicht einheitlich');
  return klagen;
}

module.exports = { karte, pruefeKarte, posten, belege };
