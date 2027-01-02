'use strict';
/**
 * Why a field is empty: the reader's code -> one of the reason words of error-cases/pruefe.js and a sentence in plain German.
 * The reader chains codes ("quarter-3:restatement-conflict:two-versions-of-one-period"); the last known part counts. A code nobody has translated
 * yet gets the general sentence and is reported by the program, so that no code ever reaches the page and none is missed.
 */
const Z = 'zeile-nicht-gedruckt', F = 'zwei-fassungen', W = 'zurueckgezogen', A = 'andere-firma', U = 'nicht-im-umfang', N = 'nicht-gelesen';
const ALLGEMEIN = [N, 'Das Programm konnte diese Zahl nicht sicher belegen und lässt das Feld deshalb leer.'];
const UMFANG = 'Diese Art von Bericht liest das Programm noch nicht.';
const SAETZE = {
  // whole firm
  'files-20-F': [U, UMFANG], 'files-40-F': [U, UMFANG],
  'registrant-history-unclear': [A, 'Hinter diesem Namen stand früher eine andere Firma. Welche Berichte zur heutigen gehören, ist nicht sicher.'],
  'no-periodic-report': [N, 'Von dieser Firma liegt kein Quartals- oder Jahresbericht vor.'],
  'no-companyfacts': [N, 'Zu dieser Firma stellt die US-Börsenaufsicht keine lesbaren Zahlen bereit.'],
  'withdrawn-by-issuer': [W, 'Die Firma hat diese Zahlen selbst zurückgezogen.'],
  // the line
  'not-on-statement': [Z, 'Diese Zeile druckt die Firma in ihrem Bericht nicht.'],
  'only-profit-before-minorities-on-statement': [Z, 'Der Bericht nennt nur den Gewinn einschließlich des Anteils fremder Miteigentümer.'],
  'profit-before-minorities': [Z, 'Der Bericht nennt nur den Gewinn einschließlich des Anteils fremder Miteigentümer.'],
  'net-income-includes-minorities': [Z, 'Der Bericht nennt nur den Gewinn einschließlich des Anteils fremder Miteigentümer.'],
  'only-profit-after-preferred-dividends-on-statement': [Z, 'Der Bericht nennt nur den Gewinn nach Abzug der Vorzugsdividende.'],
  'total-includes-other-income': [Z, 'Die Summe im Bericht enthält neben dem Umsatz auch andere Erträge.'],
  'several-revenue-rows-without-a-total': [Z, 'Der Bericht nennt mehrere Umsatzzeilen, aber keine Summe.'],
  'two-revenue-totals-on-the-statement': [N, 'Der Bericht nennt zwei verschiedene Umsatzsummen.'],
  'revenue-after-credit-losses': [Z, 'Der Bericht nennt den Umsatz nur nach Abzug von Kreditausfällen.'],
  'revenue-not-at-the-head-of-the-statement': [N, 'Welche Zeile des Berichts der Umsatz ist, ist nicht eindeutig.'],
  'label-names-another-line': [N, 'Die Zeile im Bericht heißt anders, als es ihr amtlicher Name sagt.'],
  'larger-total-on-the-statement': [N, 'Im Bericht steht eine größere Summe. Welche gilt, ist nicht eindeutig.'],
  'larger-revenue-row-on-the-statement': [N, 'Im Bericht steht eine größere Umsatzzeile. Welche gilt, ist nicht eindeutig.'],
  'rows-above-do-not-add-up-to-it': [N, 'Die Zeilen im Bericht ergeben zusammen nicht die gedruckte Summe.'],
  'negative-revenue': [N, 'Der Umsatz wäre negativ. Das ist nicht sicher belegt.'],
  'zero-revenue': [N, 'Die Firma weist keinen Umsatz aus, deshalb lässt sich dieser Wert nicht berechnen.'],
  'margin-out-of-range': [N, 'Der Umsatz ist im Vergleich zu klein, um daraus eine sinnvolle Marge zu berechnen.'],
  // versions
  'two-versions-of-one-period': [F, 'Für diesen Zeitraum hat die Firma zwei verschiedene Zahlen gemeldet.'],
  'more-than-rounding': [F, 'Für diesen Zeitraum hat die Firma zwei verschiedene Zahlen gemeldet.'],
  'later-filing-prints-another-figure': [F, 'Ein späterer Bericht nennt für denselben Zeitraum eine andere Zahl.'],
  'later-filing-gives-another-sum': [F, 'Ein späterer Bericht ergibt für denselben Zeitraum eine andere Summe.'],
  'later-amendment': [F, 'Die Firma hat einen Bericht nachträglich geändert. Erst wenn ein späterer regulärer Bericht diese Zahl wieder nennt, steht sie hier.'],
  'basis-changed-between-filings': [F, 'Die Firma hat ihre Zahlen umgestellt. Die Zeiträume passen nicht mehr zusammen.'],
  'later-filing-not-understood': [N, 'Ein späterer Bericht ändert womöglich diese Zahl, und das Programm versteht ihn nicht sicher.'],
  'business-left-after-the-report': [F, 'Seit dem Bericht hat die Firma einen Teil ihres Geschäfts abgegeben.'],
  'deal-not-read-yet': [N, 'Die Firma hat einen Kauf oder Verkauf abgeschlossen, der noch nicht gelesen ist.'],
  // periods
  'no-filing-for-this-quarter': [N, 'Für dieses Quartal liegt kein Bericht vor.'],
  'quarter-not-derivable': [N, 'Dieses Quartal steht in keinem Bericht einzeln und lässt sich nicht berechnen.'],
  'year-printed-as-a-quarter': [N, 'Der Bericht gibt eine Jahreszahl als Quartalszahl aus.'],
  'quarter-of-sixteen-weeks': [N, 'Dieses Quartal ist länger als drei Monate und nicht vergleichbar.'],
  'quarters-do-not-adjoin': [N, 'Zwischen den Quartalen ist eine Lücke.'],
  'fewer-than-four-quarters': [N, 'Es liegen noch keine vier Quartale vor.'],
  'no-year-ago-period': [N, 'Zum Vorjahr gibt es keinen vergleichbaren Zeitraum.'],
  'quarters-do-not-add-up-to-the-year': [N, 'Die vier Quartale ergeben zusammen nicht das Jahr.'],
  'period-not-on-statement': [N, 'Dieser Zeitraum steht im Bericht nicht.'],
  // accuracy and source
  'rounding-uncertainty-too-large': [N, 'Die Zahlen im Bericht sind zu grob gerundet, um damit sicher zu rechnen.'],
  'statement-not-read': [N, 'Das Programm konnte die Tabelle im Bericht nicht sicher lesen.'],
  'filing-not-in-companyfacts': [N, 'Dieser Bericht fehlt noch in den amtlichen Daten.'],
  'printed-and-filed-sign-differ': [N, 'Im Bericht widersprechen sich Gewinn und Verlust bei dieser Zahl.'],
  'printed-and-filed-figure-differ': [N, 'Im Bericht stehen für diese Zeile zwei verschiedene Zahlen.'],
  // found by this program when it holds the figure against the report
  'nicht-im-bericht': [N, 'Der genannte Bericht druckt diese Zahl so nicht.'],
  'rechnung-falsch': [N, 'Die Zahl ergibt sich nicht aus den Beträgen, aus denen sie berechnet sein soll.'],
  'nicht-vergleichbar': [N, 'Die Berichte nennen dafür nicht dieselbe Zeile oder nicht gleich lange Zeiträume. Der Vergleich wäre nicht sicher.'],
  'teil-nicht-belegt': [N, 'Ein Betrag, aus dem diese Zahl berechnet wird, ist nicht belegt.'],
};

/** @returns {{grundArt: string, grund: string, unbekannt: string|null}} */
function grundZu(code) {
  const kern = String(code ?? '').split(':').map((t) => t.replace(/ \(.*/, '')).reverse().find((t) => Object.hasOwn(SAETZE, t));
  const [grundArt, grund] = kern ? SAETZE[kern] : ALLGEMEIN;
  return { grundArt, grund, unbekannt: kern ? null : String(code ?? 'ohne Grund') };
}

module.exports = { grundZu, SAETZE, ALLGEMEIN };
