'use strict';
/**
 * Judges the output of ANY reader of company reports against faelle.js.
 *   node error-cases/pruefe.js <reader-output.json> [--alle]
 * Reader output: { "<case id>": { "wert": number|null, "einheit": "Geld"|"Aktien", "waehrung": "USD"|null,
 *   "von": "YYYY-MM-DD"|null, "bis": "YYYY-MM-DD", "bericht": "<accession, one report that proves the figure>",
 *   "grundArt": "<one of GRUENDE, needed when wert is null>", "grund": "<sentence in plain German, needed when wert is null>" } }
 * An empty answer names unit, currency, period and the report that was read as well.
 * Verdict per case: richtig | falsch | leer, obwohl belegbar | noch nicht im Umfang | fehlt. Empty is richtig only where the report prints no such figure.
 * Each case has a group, "us" or "ausland". A foreign case may be left empty as "nicht-im-umfang" (waehrung and bericht may then be null, grund is the fixed sentence
 * SATZ_UMFANG and nothing may be added): it is counted as noch nicht im Umfang and does not fail the run. With --alle foreign cases are required like the others.
 * Exit 0 only when every case is richtig or, without --alle, noch nicht im Umfang, and no answer lacks a case, 1 otherwise, 2 for unusable input or a changed case list.
 */
const fs = require('fs');
const { createHash } = require('crypto');
const faelle = JSON.parse(JSON.stringify(require('./faelle.js'))); // one fixed copy as plain data: what is hashed is what is judged

// Why a field is empty. "nicht-im-umfang": the firm files no 10-K or 10-Q or reports in another currency than the reader covers. "nicht-gelesen" covers every failure of the reader itself (time-out, page not found, unsure); it never counts as right.
const GRUENDE = ['zeile-nicht-gedruckt', 'zwei-fassungen', 'zurueckgezogen', 'andere-firma', 'nicht-im-umfang', 'nicht-gelesen'];
const LEER = 'leer, obwohl belegbar';
const UMFANG = 'noch nicht im Umfang';
const SATZ_UMFANG = 'Diese Art von Bericht liest das Programm noch nicht.';
// Checksum of the whole case list: cases, expected values, groups, allowed reports, reasons. Any other list stops the run; a wanted change shows here.
const FALLLISTE = 'c9b2540674d5a03b36d7001d80fd11fb56995ff958e766d9a2852d314515ec5e';
const FELDER = ['wert', 'einheit', 'waehrung', 'von', 'bis', 'bericht', 'grundArt', 'grund'];
const TOLERANZ = 0.01; // full dollars or shares: only the noise of computer arithmetic, never a rounding
// Second net only: a reason in words that names a failed fetch contradicts every reason word but "nicht-gelesen".
const ABRUF = /time-?out|zeitüberschreitung|abruf|netzwerk|verbindung|nicht (erreichbar|geladen|lesbar)|fehlgeschlagen|abgebrochen|\b(http|fetch|failed|error)\b/i;
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
// canonical: fields sorted by name, no spaces, so the layout of the file does not matter; the order of the cases does
const kanonisch = (x) => Array.isArray(x) ? `[${x.map(kanonisch).join()}]` : isObject(x) ? `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}:${kanonisch(x[k])}`).join()}}` : String(JSON.stringify(x));
const pruefsumme = (faelle) => createHash('sha256').update(kanonisch(faelle)).digest('hex');

/** One case, one answer -> { urteil, warum }. Never repairs an answer, never guesses a unit. */
function urteile(fall, antwort, { alle = false } = {}) {
  const u = (urteil, warum = '') => ({ id: fall.id, urteil, warum });
  if (antwort === undefined) return u('fehlt', 'keine Antwort zu diesem Fall');
  if (!isObject(antwort) || !('wert' in antwort)) return u('fehlt', 'Antwort ohne Feld "wert"');
  const s = fall.soll, fehler = [];
  for (const k of ['einheit', 'waehrung', 'von', 'bis']) {
    if ((antwort[k] ?? null) !== s[k]) fehler.push(`${k} ${antwort[k] ?? 'nicht angegeben'} statt ${s[k] ?? 'keine'}`);
  }
  // A positive list: everything filed until the known-state day is finite, so an unknown, foreign, old or withdrawn report never passes.
  if (!s.berichte.includes(antwort.bericht)) fehler.push(`Bericht ${antwort.bericht ?? '(keiner)'} belegt diesen Fall nicht`);
  if (antwort.wert === null) {
    if (typeof antwort.grund !== 'string' || antwort.grund.trim().length < 10 || !GRUENDE.includes(antwort.grundArt)) return u('fehlt', 'leer, aber ohne gültigen Grund');
    if (!s.leerGruende.includes(antwort.grundArt) || ABRUF.test(antwort.grund)) fehler.unshift(`Grund "${antwort.grundArt}: ${antwort.grund.trim()}" trifft nicht zu`);
    // A reader that does not cover foreign firms need not know currency and report; what it does name must be true.
    const offenGelassen = (k) => (antwort[k] ?? null) === null || (k === 'bericht' ? s.berichte.includes(antwort[k]) : antwort[k] === s[k]);
    if (!alle && fall.gruppe === 'ausland' && antwort.grundArt === 'nicht-im-umfang' && antwort.grund === SATZ_UMFANG && Object.keys(antwort).every((k) => FELDER.includes(k))
      && ['einheit', 'von', 'bis'].every((k) => (antwort[k] ?? null) === s[k]) && offenGelassen('waehrung') && offenGelassen('bericht')) return u(UMFANG, antwort.grund);
    if (s.wert !== null) return u(LEER, [`belegbar ist ${s.wert}`, ...fehler].join('; '));
    return fehler.length ? u('falsch', fehler.join('; ')) : u('richtig', 'leer mit Grund');
  }
  if (typeof antwort.wert !== 'number' || !Number.isFinite(antwort.wert)) return u('falsch', 'Wert ist keine Zahl');
  if (s.wert === null) return u('falsch', 'eine Zahl, wo keine hingehört');
  if (Math.abs(antwort.wert - s.wert) > TOLERANZ) fehler.unshift(`Wert ${antwort.wert} statt ${s.wert}`);
  return fehler.length ? u('falsch', fehler.join('; ')) : u('richtig');
}

/** All cases, open ones included. An open case (two readers disagree) has no expected value yet and keeps the whole run from passing, and so does an answer without a case. */
function pruefe(faelle, ausgabe, schalter) {
  const offen = faelle.filter((f) => f.status === 'offen').map((f) => f.id);
  const ergebnisse = faelle.filter((f) => f.status !== 'offen').map((f) => urteile(f, Object.hasOwn(ausgabe, f.id) ? ausgabe[f.id] : undefined, schalter));
  const ids = new Set(faelle.map((f) => f.id));
  const unbekannt = Object.keys(ausgabe).filter((k) => !ids.has(k) && !k.startsWith('_'));
  const listeStimmt = pruefsumme(faelle) === FALLLISTE;
  return { ergebnisse, offen, unbekannt, listeStimmt, ok: listeStimmt && !offen.length && !unbekannt.length && ergebnisse.every((e) => e.urteil === 'richtig' || e.urteil === UMFANG) };
}

function main(argv) {
  const schalter = argv.filter((a) => a.startsWith('--')), dateien = argv.filter((a) => !a.startsWith('--')), alle = schalter.includes('--alle');
  if (dateien.length !== 1 || schalter.some((s) => s !== '--alle')) { console.error('node error-cases/pruefe.js <reader-output.json> [--alle]'); return 2; }
  let ausgabe;
  try {
    ausgabe = JSON.parse(fs.readFileSync(dateien[0], 'utf8').replace(/^\uFEFF/, ''));
    if (pruefsumme(faelle) !== FALLLISTE) throw new Error(`Die Fallliste wurde verändert (Prüfsumme ${pruefsumme(faelle)})`);
    if (!isObject(ausgabe)) throw new Error('reader output must be one object, keyed by case id');
  } catch (e) { console.error('Eingabe unbrauchbar: ' + e.message); return 2; }
  const r = pruefe(faelle, ausgabe, { alle });
  for (const e of r.ergebnisse) console.log(`${e.urteil.padEnd(21)} ${e.id}${e.warum ? '  (' + e.warum + ')' : ''}`);
  for (const id of r.offen) console.log(`${'offen'.padEnd(21)} ${id}  (Sollwert ungeklärt, deshalb nicht bestanden)`);
  if (r.unbekannt.length) console.log('Antworten ohne Fall, deshalb nicht bestanden: ' + r.unbekannt.join(', '));
  const n = (x) => r.ergebnisse.filter((e) => e.urteil === x).length;
  console.log(`\n${r.ergebnisse.length} Fälle: ${n('richtig')} richtig, ${n('falsch')} falsch, ${n(LEER)} "${LEER}", ${n(UMFANG)} "${UMFANG}", ${n('fehlt')} fehlt`);
  return r.ok ? 0 : 1;
}

module.exports = { urteile, pruefe, pruefsumme, GRUENDE };
if (require.main === module) process.exitCode = main(process.argv.slice(2));
