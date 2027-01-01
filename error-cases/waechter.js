'use strict';
/**
 * One small check for each kind of error that is no reading error.
 * Every check returns a list of complaints in plain German; an empty list means fine. Nothing here changes a figure.
 * Input that is missing or unreadable is a complaint, never "fine".
 */
const DAY = 86400000;
// calendar day only, the time of day is cut off; a day that does not exist (31 February) is no day
const day = (s) => {
  const d = typeof s === 'string' && /^\d{4}-\d{2}-\d{2}([T ]|$)/.test(s) ? s.slice(0, 10) : null, t = d ? Date.parse(d) : NaN;
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === d ? t : null;
};
const num = (x) => typeof x === 'number' && Number.isFinite(x);
const text = (x) => typeof x === 'string' && x.trim() !== '';

/**
 * Kind 3: market value of a firm with several listings = sum of each class at ITS OWN price, all from one day, in one currency.
 * Each class carries what the answers themselves name: kursVon (listing), waehrung (of the price), umrechnung { von, nach, kurs }.
 * lautBericht = { heute, zielwaehrung, aktien: { listing: count } }
 * from the firm's own share count: exactly these listings, each with exactly its count.
 * antworten = { kurse: [{ notierung, kurs, waehrung, tag }], wechselkurse: [{ von, nach, kurs }] }: what the price vendor really answered, each
 * answer under the listing or pair it names itself. Every price and rate used must be the one answered. A rate the vendor itself turned round is not seen.
 */
function boersenwert(klassen, lautBericht, antworten) {
  const faults = [];
  if (!Array.isArray(klassen) || !klassen.length) return { wert: null, klagen: ['keine Aktienklasse angegeben'] };
  const tage = new Set(), namen = new Set();
  const eine = (liste, passt) => { const l = (Array.isArray(liste) ? liste : []).filter(passt); return l.length === 1 ? l[0] : null; }; // none or two answers: none
  for (const k of klassen) {
    const a = eine(antworten?.kurse, (x) => x.notierung === k.notierung);
    if (!a || a.kurs !== k.kurs || a.waehrung !== k.waehrung || day(a.tag) !== day(k.tag)) faults.push(`${k.notierung}: Kurs ${k.kurs} ${k.waehrung} ist nicht der gelesene (${a ? `${a.kurs} ${a.waehrung}` : 'keiner oder mehrere'})`);
    if (!num(k.aktien) || k.aktien <= 0) faults.push(`${k.notierung}: keine Aktienzahl der Klasse`);
    if (k.kursVon !== k.notierung) faults.push(`${k.notierung}: Kurs gehört zu ${k.kursVon ?? 'unbekannt'}`);
    if (!num(k.kurs) || k.kurs <= 0) faults.push(`${k.notierung}: kein eigener Kurs`);
    const r = k.umrechnung, ziel = lautBericht?.zielwaehrung;
    if (!r || !num(r.kurs) || r.kurs <= 0) faults.push(`${k.notierung}: kein Umrechnungskurs`);
    else if (!k.waehrung || !ziel || r.von !== k.waehrung || r.nach !== ziel) faults.push(`${k.notierung}: Umrechnung ${r.von} in ${r.nach} passt nicht zu ${k.waehrung} in ${ziel}`);
    else if (r.von === r.nach && r.kurs !== 1) faults.push(`${k.notierung}: gleiche Währung, aber Umrechnungskurs ${r.kurs}`);
    else if (r.von !== r.nach && eine(antworten?.wechselkurse, (x) => x.von === r.von && x.nach === r.nach)?.kurs !== r.kurs) faults.push(`${k.notierung}: Umrechnungskurs ${r.kurs} ist nicht der gelesene`);
    if (day(k.tag) === null) faults.push(`${k.notierung}: kein Kurstag`);
    if (namen.has(k.notierung)) faults.push(`${k.notierung}: doppelt`);
    tage.add(String(k.tag).slice(0, 10)); namen.add(k.notierung);
  }
  if (tage.size > 1) faults.push('Kurse stammen von verschiedenen Tagen');
  const soll = lautBericht?.aktien || {}, heute = day(lautBericht?.heute);
  if (!Object.keys(soll).length || heute === null) return { wert: null, klagen: [...faults, 'Aktienzahl laut Bericht oder heutiges Datum fehlt'] };
  for (const n of Object.keys(soll)) if (!namen.has(n)) faults.push(`${n}: Aktienklasse fehlt`);
  for (const k of klassen) {
    if (k.aktien !== soll[k.notierung]) faults.push(`${k.notierung}: ${k.aktien} Aktien, laut Bericht ${soll[k.notierung] ?? 'keine'}`);
    const d = day(k.tag); if (d !== null && (d > heute || (heute - d) / DAY > 14)) faults.push(`${k.notierung}: Kurs ist nicht aktuell`);
  }
  const wert = faults.length ? null : klassen.reduce((s, k) => s + k.aktien * k.kurs * k.umrechnung.kurs, 0);
  if (wert !== null && !num(wert)) return { wert: null, klagen: ['Börsenwert ist keine Zahl'] };
  return { wert, klagen: faults };
}

/** Kind 4: distance to the 52-week high only when price and high come from the same answer. Percent, 0 = at the high. */
function abstandZumHoch({ kurs, hoch, kursAntwort, hochAntwort }) {
  if (!num(kurs) || !num(hoch) || kurs <= 0 || hoch <= 0) return { wert: null, grund: 'Kurs oder Hoch fehlt' };
  if (!kursAntwort || kursAntwort !== hochAntwort) return { wert: null, grund: 'Kurs und Hoch stammen nicht aus derselben Abfrage' };
  if (kurs > hoch) return { wert: null, grund: 'Der Kurs liegt über dem Hoch, das Hoch ist also veraltet' };
  return { wert: (kurs / hoch - 1) * 100, grund: null };
}

/** Kind 9: the age of a figure is measured against today's date, never against its own source. One limit per field. */
function alter(felder, heute) {
  const now = day(heute), faults = [];
  if (now === null) return ['heutiges Datum fehlt'];
  if (!Array.isArray(felder) || !felder.length) return ['keine Felder zum Prüfen'];
  for (const f of felder) {
    const d = day(f.datenstand);
    if (d === null) faults.push(`${f.name}: kein eigenes Datum`);
    else if (!num(f.hoechstalterTage)) faults.push(`${f.name}: keine Altersgrenze`);
    else if (d > now) faults.push(`${f.name}: Datum liegt in der Zukunft`);
    else if ((now - d) / DAY > f.hoechstalterTage) faults.push(`${f.name}: ${Math.floor((now - d) / DAY)} Tage alt, erlaubt ${f.hoechstalterTage}`);
  }
  return faults;
}

/** Kind 10: "done" counts only when the version the page serves is the merged one; and at most two open changes. */
function wirklichLive({ zusammengefuehrt, aufDerSeite, offeneAenderungen }) {
  const faults = [];
  if (!aufDerSeite) faults.push('Stand der Seite nicht gelesen');
  else if (!zusammengefuehrt || zusammengefuehrt !== aufDerSeite) faults.push(`Auf der Seite läuft ${aufDerSeite}, fertig ist ${zusammengefuehrt || 'nichts'}`);
  if (!Number.isInteger(offeneAenderungen) || offeneAenderungen < 0) faults.push('Zahl offener Änderungen unbekannt');
  else if (offeneAenderungen > 2) faults.push(`${offeneAenderungen} offene Änderungen, erlaubt sind 2`);
  return faults;
}

/**
 * Kind 11: no company figure typed in by hand. Every published figure must name a report that was really read (geleseneBerichte),
 * and it must be the figure the reader took from it (gelesen). The search for telling names in files is only a second net.
 */
const HANDWERT = /"[^"]*(replacementValue|expectedBad|corrected|override|manual|korrekturwert|ersatzwert|handwert)[^"]*"\s*:/i;
function keineHandwerte({ dateien, zahlen, geleseneBerichte } = {}) {
  if (!dateien || !Object.keys(dateien).length || !Array.isArray(zahlen) || !zahlen.length || !Array.isArray(geleseneBerichte) || !geleseneBerichte.length) return ['Dateien, Zahlen oder Liste der gelesenen Berichte fehlen'];
  const faults = [];
  for (const [name, text] of Object.entries(dateien)) {
    if (typeof text !== 'string') faults.push(`${name}: nicht lesbar`);
    else if (HANDWERT.test(text)) faults.push(`${name}: von Hand ersetzte Zahl`);
  }
  for (const z of zahlen) {
    if (z.wert === null) continue; // deliberately empty; a missing field is not
    if (!num(z.wert) || !num(z.gelesen)) { faults.push(`${z.name}: veröffentlichte oder gelesene Zahl fehlt`); continue; }
    if (!geleseneBerichte.includes(z.bericht)) faults.push(`${z.name}: Zahl ohne gelesenen Bericht`);
    if (z.wert !== z.gelesen) faults.push(`${z.name}: veröffentlicht ${z.wert}, gelesen ${z.gelesen}`);
  }
  return faults;
}

/** Kind 12: the run is red only when fetching, the check before publishing, or publishing failed. A side check is a remark. */
const PFLICHT = ['holen', 'pruefen', 'veroeffentlichen'];
function laufstand(schritte) {
  // a duty named twice counts as failed when any of its entries failed
  const klagen = PFLICHT.map((p) => [p, (schritte || []).filter((s) => s.name === p)]).filter(([, l]) => !l.length || l.some((s) => s.ok === false))
    .map(([p, l]) => `${p}: ${l.length ? 'fehlgeschlagen' : 'nicht gelaufen'}`);
  const hinweise = (schritte || []).filter((s) => !PFLICHT.includes(s.name) && s.ok !== true).map((s) => s.name);
  return { rot: klagen.length > 0, klagen, hinweise };
}

/** Kind 13: an expected value proves something only when two readers who are not the program read it in a stored original. Meant to be empty: wert null and a leerGrund. */
function sollwertBelegt(fall) {
  const l = fall.lesungen || [], faults = [];
  if (l.length < 2) faults.push('weniger als zwei Lesungen');
  if (new Set(l.map((x) => x.leser)).size < l.length) faults.push('derselbe Leser zweimal');
  if (l.some((x) => x.istDasProgramm !== false)) faults.push('ein Sollwert stammt vom geprüften Programm');
  if (l.some((x) => x.wert !== fall.wert)) faults.push('die Lesungen weichen vom Sollwert ab');
  if (!num(fall.wert) && !(fall.wert === null && text(fall.leerGrund))) faults.push('kein Sollwert angegeben');
  if (!text(fall.beleg)) faults.push('keine gedruckte Zeile als Beleg');
  return faults;
}

/**
 * Kind 14: refuse to publish when firms or filled fields drop sharply, or a report was read in part only. Yesterday's state stays.
 * teile = list of the parts read, each by its exact name.
 * bisher = the published states of the last 30 days; today is held against the best of them, so a slow shrinking is seen too.
 */
function vorVeroeffentlichung(bisher, heute, { hoechsterRueckgang = 0.05 } = {}) {
  const faults = [];
  if (!num(hoechsterRueckgang) || hoechsterRueckgang < 0 || hoechsterRueckgang >= 1) return ['Grenze für den Rückgang ist keine Zahl zwischen 0 und 1'];
  if (!Array.isArray(bisher) || !bisher.length || bisher.some((s) => !num(s?.firmen) || s.firmen <= 0 || !Object.keys(s.gefuellt || {}).length || !Object.values(s.gefuellt).every(num))) return ['kein brauchbarer Vergleichsstand'];
  if (!heute || !num(heute.firmen)) return ['heutiger Stand nicht lesbar'];
  const bester = { firmen: Math.max(...bisher.map((s) => s.firmen)), gefuellt: {} };
  for (const s of bisher) for (const [k, v] of Object.entries(s.gefuellt)) bester.gefuellt[k] = Math.max(bester.gefuellt[k] ?? 0, v);
  const mitAngabe = new Set((Array.isArray(heute.neuesteBerichte) ? heute.neuesteBerichte : []).map((r) => r.firma)).size;
  if (mitAngabe < heute.firmen || !mitAngabe) faults.push(`nur für ${mitAngabe} von ${heute.firmen} Firmen steht fest, welche Teile des neuesten Berichts gelesen wurden`);
  const drop = (a, b) => (a - b) / a;
  if (drop(bester.firmen, heute.firmen) > hoechsterRueckgang) faults.push(`Firmen: ${bester.firmen} auf ${heute.firmen}`);
  for (const [feld, a] of Object.entries(bester.gefuellt)) {
    const b = heute.gefuellt?.[feld];
    if (!num(b)) faults.push(`${feld}: fehlt ganz`);
    else if (a > 0 && drop(a, b) > hoechsterRueckgang) faults.push(`${feld}: ${a} auf ${b} gefüllt`);
  }
  for (const r of heute.neuesteBerichte || []) {
    const fehlt = ['gewinnrechnung', 'bilanz', 'geldfluss'].filter((t) => !(Array.isArray(r.teile) ? r.teile : []).includes(t));
    if (fehlt.length) faults.push(`${r.firma}: neuester Bericht nur zum Teil gelesen, es fehlt ${fehlt.join(', ')}`);
  }
  return faults;
}

module.exports = { boersenwert, abstandZumHoch, alter, wirklichLive, keineHandwerte, laufstand, sollwertBelegt, vorVeroeffentlichung };
