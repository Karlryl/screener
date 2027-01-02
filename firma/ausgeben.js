'use strict';
/**
 * One firm from the reader's output to the export for its company page.
 *   SEC_CONTACT=... node firma/ausgeben.js --lauf <folder of a released reader run> --cik <number> --aus <file.json> [--berichte <folder for fetched reports>]
 * Exit 0: written and checked. 1: refused, nothing written, an older export stays as it is. 2: wrong arguments.
 */
const fs = require('fs'), path = require('path');
const { karte } = require('./karte.js'), { liesBericht } = require('./bericht.js'), hole = require('./hole.js');
const TAG = 86400000;

/** The single line of a firm in one of the reader's files. */
function zeileVon(datei, cik) {
  const treffer = fs.readFileSync(datei, 'utf8').split('\n').filter((z) => z.includes(`"${cik}"`)).map((z) => JSON.parse(z)).filter((f) => f.cik === cik);
  if (treffer.length > 1) throw new Error('Die Firma steht im Lauf doppelt');
  return treffer[0];
}

/** Numbers under which the firm filed what the reader used: its own and those of predecessors. */
const nummern = (firma) => [...new Set([firma.cik, ...JSON.stringify(firma.quarters ?? []).matchAll(/"cik":"(\d{10})"/g)].map((m) => (Array.isArray(m) ? m[1] : m)))];

async function ausgeben({ lauf: ordner, cik, berichte: ablage = path.join(__dirname, 'data') }, laden = hole.abruf) {
  const nr = String(cik).padStart(10, '0'), lauf = JSON.parse(fs.readFileSync(path.join(ordner, 'run.json'), 'utf8'));
  const firma = zeileVon(path.join(ordner, 'statements.ndjson'), nr), aktien = zeileVon(path.join(ordner, 'shares.ndjson'), nr);
  if (!firma) throw new Error('Die Firma steht nicht im Lauf');
  let berichte = { liste: [], seiten: {} };
  if (firma.status === 'ok' && lauf.usable === true) {
    const aeltestes = firma.quarters.slice(0, 8).at(-1).end, seit = new Date(Date.parse(aeltestes) - 300 * TAG).toISOString().slice(0, 10); // the nine months taken off a year were filed before it
    const liste = await hole.verzeichnis(nummern(firma), seit, lauf.asOf, laden), texte = await hole.seiten(liste, ablage, laden);
    // an amendment that only adds pages without figures marks no amount; it cannot contradict one either
    const gelesen = liste.map((b) => [b, liesBericht(texte[b.bericht])]).filter(([b, s]) => s.betraege.length || !b.form.endsWith('/A'));
    const fremd = gelesen.find(([, s]) => s.betraege.length && !s.ciks.some((c) => nummern(firma).includes(c)));
    if (fremd) throw new Error(`Bericht ${fremd[0].bericht} gehört laut Deckblatt einer anderen Firma`);
    berichte = { liste: gelesen.map(([b]) => b), seiten: Object.fromEntries(gelesen.map(([b, s]) => [b.bericht, s])) };
  }
  return karte({ lauf, firma, aktien, berichte });
}

async function main(argv) {
  const o = {}, NAMEN = ['--lauf', '--cik', '--aus', '--berichte'];
  for (let i = 0; i < argv.length; i += 2) { if (!NAMEN.includes(argv[i]) || argv[i + 1] === undefined) return 2; o[argv[i].slice(2)] = argv[i + 1]; }
  if (!o.lauf || !/^\d{1,10}$/.test(o.cik ?? '') || !o.aus) return 2;
  const { karte: k, unbekannt } = await ausgeben(o);
  fs.writeFileSync(`${o.aus}.neu`, `${JSON.stringify(k, null, 1)}\n`); fs.renameSync(`${o.aus}.neu`, o.aus); // never half a file
  const felder = [...k.quartale.flatMap((q) => Object.values(q).slice(1)), ...Object.values(k.zwoelfMonate), k.umsatzwachstum];
  console.log(`${felder.filter((f) => f.wert !== null).length} Felder mit Beleg, ${felder.filter((f) => f.wert === null).length} leer mit Grund`);
  for (const u of unbekannt) console.log(`Grund ohne deutschen Satz: ${u}`);
  return 0;
}

module.exports = { ausgeben };
if (require.main === module) main(process.argv.slice(2)).then((c) => { if (c === 2) console.error('Aufruf siehe Kopf von firma/ausgeben.js'); process.exitCode = c; }, (e) => { console.error(`abgelehnt: ${e.message}`); process.exitCode = 1; });
