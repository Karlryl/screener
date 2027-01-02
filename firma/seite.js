'use strict';
/**
 * The export of one firm -> one HTML page that stands alone: every figure with period and unit, a tap shows the rows of the report behind it with their
 * links, an empty field shows its reason. No script, nothing is loaded. Trial: the page always says that its figures are not released.
 *   node firma/seite.js --karte <export.json> --aus <page.html>
 * Exit 0: written. 1: refused, an export that fails its own check is never shown, nothing is written. 2: wrong arguments.
 */
const fs = require('fs');
const { pruefeKarte } = require('./karte.js');
const BETRAEGE = { umsatz: 'Umsatz', bruttogewinn: 'Bruttogewinn', betriebsergebnis: 'Betriebsergebnis', nettogewinn: 'Nettogewinn' };
const MARGEN = { bruttomarge: ['Bruttomarge', 'bruttogewinn'], betriebsmarge: ['Betriebsmarge', 'betriebsergebnis'], nettomarge: ['Nettomarge', 'nettogewinn'] };
const html = (x) => String(x).replace(/[&<>"']/g, (z) => `&#${z.charCodeAt(0)};`);
const zahl = (x, stellen) => x.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen }).replace('-', '\u2212');
const genau = (x) => x.toLocaleString('de-DE', { maximumFractionDigits: 20 }).replace('-', '\u2212'); // the exact figure of the export, nothing rounded
const datum = (t) => t.split('-').reverse().join('.');
const zeit = (f) => (f.von ? `${datum(f.von)} bis ${datum(f.bis)}` : f.bis ? `bis ${datum(f.bis)}` : 'Zeitraum offen');

/** Short form for the page; the full amount stands behind the tap. */
function kurz(f) {
  if (f.einheit === 'Prozent') return `${zahl(f.wert, 1)} %`;
  const [teiler, wort] = [[1e9, 'Mrd.'], [1e6, 'Mio.'], [1e3, 'Tsd.']].find(([t]) => Math.abs(f.wert) >= t) ?? [1, ''];
  return `${zahl(f.wert / teiler, teiler === 1 ? 0 : 2)}${wort && ` ${wort}`} ${f.waehrung}`;
}

function beleg(b) {
  return `<li><p class="zeile"><b>${b.rechenzeichen === '-' ? 'abzüglich ' : ''}${genau(b.wert)} ${html(b.waehrung)}</b></p><p>Zeile „${html(b.zeile || 'ohne Namen')}“, ${zeit(b)}</p>
<p><a href="${html(b.link)}" target="_blank" rel="noopener noreferrer">${html(b.form)} vom ${datum(b.eingereicht)} öffnen</a></p></li>`;
}
const liste = (belege) => `<ul>${belege.map(beleg).join('')}</ul>`;

/** One figure: the button, and what a tap shows. teile = for a percentage, the two amounts it is made of: [name, field] each. */
function feld(id, name, f, teile) {
  const knopf = (text, klasse) => `<button type="button" class="${klasse}" popovertarget="${id}">${text}</button>`;
  const tafel = (inhalt) => `<div id="${id}" class="tafel" popover><p class="marke">Probe, nicht freigegeben</p><h3>${html(name)}</h3><p>${zeit(f)}</p>${inhalt}<button type="button" class="zu" popovertarget="${id}" popovertargetaction="hide">Schließen</button></div>`;
  if (f.wert === null) return knopf('leer', 'leer') + tafel(`<p class="grund">${html(f.grund)}</p>`);
  const ganz = `${genau(f.wert)} ${f.einheit === 'Prozent' ? '%' : html(f.waehrung)}`;
  const woher = f.art === 'gedruckt' ? 'So steht es im Bericht.' : 'Berechnet aus diesen Beträgen:';
  const inhalt = teile ? teile.map(([n, t]) => `<h4>${html(n)}: ${genau(t.wert)} ${html(t.waehrung)}</h4><p>${zeit(t)}</p>${liste(t.belege)}`).join('') : liste(f.belege);
  return knopf(html(kurz(f)), 'wert') + tafel(`<p class="ganz">${ganz}</p><p>${woher}</p>${inhalt}`);
}

const STIL = `:root{color-scheme:light dark;--grund:#f6f5f1;--flaeche:#fff;--text:#1d2420;--leise:#59635d;--linie:#d9dbd3;--akzent:#0b6650;--warn:#7a4300;--warnflaeche:#fff1da}
@media(prefers-color-scheme:dark){:root{--grund:#131715;--flaeche:#1c211e;--text:#e9ece8;--leise:#a3ada6;--linie:#343b36;--akzent:#7bd3b6;--warn:#ffd699;--warnflaeche:#3a2a10}}
*{box-sizing:border-box}body{margin:0;background:var(--grund);color:var(--text);font:16px/1.5 system-ui,sans-serif}main{max-width:60rem;margin:auto;padding:1.25rem 1rem 3rem}
h1{font-size:1.6rem;line-height:1.2;margin:1rem 0 .2rem}h2{font-size:1.1rem;margin:2rem 0 .6rem}h3{font-size:1.1rem;margin:0}h4{font-size:1rem;margin:1rem 0 0}p{margin:.2rem 0}.leise{color:var(--leise);font-size:.9rem}
.probe{position:sticky;top:0;z-index:2;background:var(--warnflaeche);color:var(--warn);padding:.6rem .8rem;border-radius:.4rem;font-weight:600}
.kacheln{display:grid;grid-template-columns:repeat(auto-fill,minmax(9.5rem,1fr));gap:.6rem;margin:0}.kacheln div.k{background:var(--flaeche);border:1px solid var(--linie);border-radius:.4rem;padding:.6rem .8rem}
dt{color:var(--leise);font-size:.9rem}dd{margin:0}dd .grund{font-size:.85rem;color:var(--leise)}
button{font:inherit;color:inherit;cursor:pointer}button:focus-visible,a:focus-visible{outline:2px solid var(--akzent);outline-offset:2px}
.wert,.leer{background:none;border:0;padding:.45rem 0;min-height:2.75rem;font-variant-numeric:tabular-nums;text-decoration:underline dotted var(--akzent);text-underline-offset:.3em;white-space:nowrap}.wert{font-weight:600}dd .wert{font-size:1.05rem}.leer{color:var(--leise)}
.tabelle{overflow-x:auto;background:var(--flaeche);border:1px solid var(--linie);border-radius:.4rem}table{border-collapse:collapse;width:100%}th,td{padding:.1rem .8rem;text-align:right;border-top:1px solid var(--linie)}thead th{border-top:0;padding-block:.5rem;color:var(--leise);font-size:.9rem;font-weight:400}th:first-child{text-align:left;white-space:nowrap;font-weight:400}
@media(max-width:52rem){thead{display:none}tr{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid var(--linie);padding:.5rem 0}th,td{text-align:left;border:0}th:first-child{grid-column:1/-1;font-weight:600}td::before{content:attr(data-name);display:block;color:var(--leise);font-size:.9rem}}
.tafel{width:min(32rem,calc(100vw - 2rem));max-height:80vh;overflow:auto;margin:auto;padding:1rem;color:var(--text);background:var(--flaeche);border:1px solid var(--linie);border-radius:.5rem;text-align:left;white-space:normal;font-weight:400}.tafel::backdrop{background:#0008}.tafel ul{list-style:none;margin:.5rem 0;padding:0}.tafel li{border-top:1px solid var(--linie);padding:.5rem 0}.tafel .ganz{font-size:1.3rem;font-weight:600}.tafel a{color:var(--akzent);display:inline-block;padding:.35rem 0}
.tafel .marke{position:sticky;top:-1rem;margin:-1rem -1rem .8rem;padding:.4rem 1rem;background:var(--warnflaeche);color:var(--warn);font-weight:600}
.zu{margin-top:.6rem;padding:.5rem 1rem;background:none;border:1px solid var(--linie);border-radius:.4rem}.gruende{padding-left:1.1rem;margin:0}.gruende li{margin:.5rem 0}`;

/** @returns {string} the page. Throws when the export does not pass its own check. */
function seite(k) {
  const klagen = pruefeKarte(k);
  if (klagen.length) throw new Error(`Die Karte ist fehlerhaft: ${klagen[0]}`);
  const z = k.zwoelfMonate, neu = k.quartale.at(-1), w = k.umsatzwachstum;
  const kachel = (id, name, f, teile) => `<div class="k"><dt>${html(name)}</dt><dd>${feld(id, name, f, teile)}${f.wert === null ? `<p class="grund">${html(f.grund)}</p>` : ''}</dd></div>`;
  const vorjahr = w.wert === null ? null : w.belege.slice(neu.umsatz.belege.length); // growth lists the newest quarter first, then the one before
  const davor = vorjahr && { wert: vorjahr.reduce((s, b) => s + (b.rechenzeichen === '+' ? b.wert : -b.wert), 0), waehrung: neu.umsatz.waehrung, von: null, bis: vorjahr[0].bis, belege: vorjahr };
  const kacheln = [...Object.entries(BETRAEGE).map(([n, name]) => kachel(`z-${n}`, name, z[n])), ...Object.entries(MARGEN).map(([n, [name, zaehler]]) => kachel(`z-${n}`, name, z[n], [[BETRAEGE[zaehler], z[zaehler]], ['geteilt durch Umsatz', z.umsatz]])),
    kachel('wachstum', 'Umsatzwachstum zum Vorjahresquartal', w, davor && [['Neuestes Quartal', neu.umsatz], ['Vorjahresquartal', davor]])];
  const zeilen = [...k.quartale].reverse().map((q) => `<tr><th scope="row">bis ${datum(q.bis)}</th>${Object.entries(BETRAEGE).map(([n, name]) => `<td data-name="${name}">${feld(`q-${q.bis}-${n}`, `${name}, Quartal`, q[n])}</td>`).join('')}</tr>`).join('\n');
  const leere = new Map();
  for (const q of [...k.quartale].reverse()) for (const [n, name] of Object.entries(BETRAEGE)) if (q[n].wert === null) leere.set(`${name}|${q[n].grund}`, [...(leere.get(`${name}|${q[n].grund}`) ?? []), datum(q.bis)]);
  const gruende = [...leere].map(([s, tage]) => { const [name, grund] = s.split('|'); return `<li><b>${name}</b>, Quartal bis ${tage.join(', ')}: ${html(grund)}</li>`; }).join('');
  const wann = z.umsatz.bis ? `Zwölf Monate bis ${datum(z.umsatz.bis)}` : 'Zwölf Monate';
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>${html(k.name)}: Zahlen aus den Berichten</title><style>${STIL}</style></head><body><main>
<p class="probe">Probe: Diese Zahlen sind noch nicht freigegeben.</p>
<h1>${html(k.name)}</h1><p class="leise">${k.kuerzel.length ? `${html(k.kuerzel.join(', '))} · ` : ''}Berichte bis ${datum(k.stand)}${k.grund ? '' : ' · Tippe eine Zahl an, um zu sehen, woher sie kommt.'}</p>
${k.grund ? `<p class="firma">${html(k.grund)}</p>` : `<h2>${wann}</h2><dl class="kacheln">${kacheln.join('\n')}</dl>
<h2>Quartale</h2><div class="tabelle" tabindex="0" role="region" aria-label="Quartale"><table><thead><tr><th scope="col">Quartal</th>${Object.values(BETRAEGE).map((n) => `<th scope="col">${n}</th>`).join('')}</tr></thead><tbody>
${zeilen}</tbody></table></div>${gruende && `<h2>Warum Felder leer sind</h2><ul class="gruende">${gruende}</ul>`}`}
<p class="leise">Quelle: Berichte der Firma bei der US-Börsenaufsicht SEC. Keine Anlageberatung.</p>
</main></body></html>
`;
}

function main(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i += 2) { if (!['--karte', '--aus'].includes(argv[i]) || argv[i + 1] === undefined) { console.error('Aufruf siehe Kopf von firma/seite.js'); return 2; } o[argv[i].slice(2)] = argv[i + 1]; }
  if (!o.karte || !o.aus) { console.error('Aufruf siehe Kopf von firma/seite.js'); return 2; }
  try {
    const s = seite(JSON.parse(fs.readFileSync(o.karte, 'utf8')));
    fs.writeFileSync(`${o.aus}.neu`, s); fs.renameSync(`${o.aus}.neu`, o.aus);
    return 0;
  } catch (e) { console.error(`abgelehnt: ${e.message}`); return 1; }
}

module.exports = { seite, main };
if (require.main === module) process.exitCode = main(process.argv.slice(2));
