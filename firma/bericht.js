'use strict';
/**
 * Reads the amounts a filed report marks itself: in reports of the SEC every printed amount of a statement carries its official name, period,
 * currency, scale and sign (inline XBRL). Nothing is taken from the reader under test, so its figures can be held against the page.
 */
const SUCHE = /<ix:nonfraction\b([^>]*)>(.*?)<\/ix:nonfraction>/gis;
const angabe = (text, name) => text.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1];
const glatt = (html) => html.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[\s\u00a0\u200b]+/g, ' ').trim();

/** One amount as printed -> number, or null. A form that is not understood is null, never a guess. */
function zahl(roh, marke) {
  const form = (angabe(marke, 'format') ?? '').split(':').pop().toLowerCase(), druck = glatt(roh).replace(/[$\s]/g, '');
  if (/^(fixed-zero|zerodash|numdash|num-dash)$/.test(form)) return 0;
  if (!/^(|num-dot-decimal|numdotdecimal)$/.test(form) || !/^(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$|^\.\d+$/.test(druck)) return null;
  const stellen = Number(angabe(marke, 'scale') ?? 0);
  // moved by the decimal point as text, so that 17.304 with scale 9 is exactly 17304000000
  return Number(`${druck.replace(/,/g, '')}e${stellen}`) * (angabe(marke, 'sign') === '-' ? -1 : 1);
}

/** Whether a page without marked amounts has a table row that could be one of the figures. Rather one too many: the older figure is then left empty. */
const ZEILE = /\b(sales|revenues?|gross (profit|margin|loss)|(operating|net) (income|loss|profit|earnings|\(loss\))|(income|loss|profit|earnings) (\(loss\) )?(from|before|attributable))/i;
const zahlenOhneMarke = (html) => [...html.matchAll(/<tr\b.*?<\/tr>/gis)].some(([z]) => { const t = glatt(z.replace(/<\/t[dh]>/gi, ' ')); return ZEILE.test(t) && /\d/.test(t.replace(/\(?note \d+\)?/gi, '')); });

/** @returns {{ciks: string[], form: string|null, betraege: {name, von, bis, waehrung, wert, genau, zeile}[], offen: object[], ungelesen: boolean}} only amounts of the whole firm, over a period; offen = marked in a form this program does not know, ungelesen = figures without any mark */
function liesBericht(html) {
  const zeiten = new Map(), einheiten = new Map();
  for (const [, marke, inhalt] of html.matchAll(/<(?:xbrli:)?context\b([^>]*)>(.*?)<\/(?:xbrli:)?context>/gis)) {
    const tag = (n) => inhalt.match(new RegExp(`<(?:xbrli:)?${n}>\\s*(\\d{4}-\\d\\d-\\d\\d)`, 'i'))?.[1];
    if (!/<(?:xbrli:)?(segment|scenario)\b/i.test(inhalt) && tag('startDate') && tag('endDate')) zeiten.set(angabe(marke, 'id'), { von: tag('startDate'), bis: tag('endDate') });
  }
  for (const [, marke, inhalt] of html.matchAll(/<(?:xbrli:)?unit\b([^>]*)>(.*?)<\/(?:xbrli:)?unit>/gis)) {
    const masse = [...inhalt.matchAll(/<(?:xbrli:)?measure>\s*([^<\s]+)/gi)].map((m) => m[1]);
    if (masse.length === 1 && /^iso4217:[A-Z]{3}$/.test(masse[0])) einheiten.set(angabe(marke, 'id'), masse[0].slice(8));
  }
  const betraege = [], offen = [];
  for (const m of html.matchAll(SUCHE)) {
    const zeit = zeiten.get(angabe(m[1], 'contextRef')), waehrung = einheiten.get(angabe(m[1], 'unitRef')), wert = zeit && waehrung ? zahl(m[2], m[1]) : null;
    if (wert === null) { if (zeit && waehrung) offen.push({ name: angabe(m[1], 'name'), ...zeit, waehrung }); continue; }
    const anfang = html.lastIndexOf('<tr', m.index), zelle = anfang < 0 || html.slice(anfang, m.index).includes('</tr') ? '' : html.slice(anfang, m.index).split(/<\/t[dh]>/i).map(glatt).find((z) => /[a-z]{3}/i.test(z)) ?? '';
    betraege.push({ name: angabe(m[1], 'name'), ...zeit, waehrung, wert, genau: Number(angabe(m[1], 'decimals') ?? NaN), zeile: zelle });
  }
  const worte = (name) => [...new Set([...html.matchAll(new RegExp(`<ix:nonnumeric\\b[^>]*name=["']dei:${name}["'][^>]*>(.*?)</ix:nonnumeric>`, 'gis'))].map((x) => glatt(x[1])))];
  const formen = worte('DocumentType');
  return { ciks: worte('EntityCentralIndexKey').map((c) => c.padStart(10, '0')), form: formen.length === 1 ? formen[0] : null, betraege, offen, ungelesen: !betraege.length && zahlenOhneMarke(html) };
}

module.exports = { liesBericht };
