'use strict';
/**
 * Fetches the official reports named in quellen.js into data/ (not checked in) and refuses every deviation.
 *   SEC_CONTACT=... node error-cases/hole.js
 * The contact the SEC asks for is sent to www.sec.gov only, in the header, and is never printed or stored.
 * A report is kept only when the bytes that arrived have the noted checksum and the text made from them has too.
 */
const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');
const ZIEL = path.join(__dirname, 'data');
const sha = (x) => createHash('sha256').update(x).digest('hex');

const NAMEN = { nbsp: '\u00a0', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
/** Filing as text: one table row per line, cells split by " | ". */
function text(bytes) {
  let s = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
  s = s.replace(/<(ix:header|style|script)\b.*?<\/\1>/gis, '').replace(/\s+/g, ' ');
  s = s.replace(/(<t[dh]\b[^>]*>)(.*?)(?=<\/t[dh]>)/gis, (_, auf, zelle) => auf + zelle.replace(/<\/?(p|div|h\d)\b[^>]*>|<br\s*\/?>/gi, ' '));
  s = s.replace(/<\/t[dh]>/gi, ' | ').replace(/<\/(tr|p|div|h\d|table)>|<br\s*\/?>|<hr[^>]*>/gi, '\n').replace(/<[^>]+>/g, '');
  s = s.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (ganz, dez, hex, name) => name ? NAMEN[name] ?? ganz : String.fromCodePoint(dez ? Number(dez) : parseInt(hex, 16)));
  return s.split('\n').map((z) => z.replace(/[ \u00a0\u200b]+/g, ' ').replace(/(\| )+/g, '| ').replace(/^[ |]+|[ |]+$/g, '')).filter(Boolean).join('\n');
}

/** The stored report, checked again each time it is read. Never returns something else than the noted content. */
function lies(quelle, ziel = ZIEL) {
  const datei = path.join(ziel, quelle.name);
  if (!fs.existsSync(datei)) throw new Error(`${quelle.name} fehlt, zuerst node error-cases/hole.js`);
  const inhalt = fs.readFileSync(datei);
  if (sha(inhalt) !== (quelle.sha256Text ?? quelle.sha256)) throw new Error(`${quelle.name} weicht von der Prüfsumme ab`);
  return inhalt;
}

/** Takes what was fetched, or throws. Writes only what fits. */
function nimm(quelle, bytes, ziel = ZIEL) {
  if (bytes.length !== quelle.bytes || sha(bytes) !== quelle.sha256) throw new Error(`${quelle.name}: Der abgerufene Bericht weicht von der Prüfsumme ab`);
  const inhalt = quelle.sha256Text ? Buffer.from(text(bytes)) : bytes;
  if (quelle.sha256Text && sha(inhalt) !== quelle.sha256Text) throw new Error(`${quelle.name}: Der Text aus dem Bericht weicht von der Prüfsumme ab`);
  const datei = path.join(ziel, quelle.name);
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  fs.writeFileSync(datei, inhalt);
}

/** What is sent along with a request: the contact goes to the SEC and nowhere else. */
function kopfzeilen(url, kontakt) {
  if (new URL(url).origin !== 'https://www.sec.gov') return { 'User-Agent': 'Mozilla/5.0' };
  if (!/\S@\S/.test(kontakt ?? '')) throw new Error('SEC_CONTACT fehlt');
  return { 'User-Agent': kontakt.trim() };
}

async function abruf(url, kontakt) {
  const headers = kopfzeilen(url, kontakt);
  let r;
  // No redirect: the contact must not travel to another address. The reason of a failure is not repeated, it could hold the header.
  try { r = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(60000) }); } catch { throw new Error(`nicht erreichbar: ${url}`); }
  if (r.status !== 200) throw new Error(`Antwort ${r.status}: ${url}`);
  return Buffer.from(await r.arrayBuffer());
}

/** Fetches what is missing or damaged. Returns the list of faults; empty means every report is there and right. */
async function hole(quellen, { ziel = ZIEL, laden = (url) => abruf(url, process.env.SEC_CONTACT), pause = 400 } = {}) {
  const klagen = [];
  for (const q of quellen) {
    try { lies(q, ziel); continue; } catch { /* not there or not right: fetch it */ }
    try { nimm(q, await laden(q.url), ziel); } catch (e) { klagen.push(e.message); fs.rmSync(path.join(ziel, q.name), { force: true }); }
    await new Promise((fertig) => setTimeout(fertig, pause)); // the SEC allows ten requests a second, this stays far below
  }
  return klagen;
}

module.exports = { hole, lies, nimm, text, kopfzeilen, abruf };
if (require.main === module) {
  const quellen = require('./quellen.js');
  hole(quellen).then((klagen) => {
    for (const k of klagen) console.error(k);
    console.log(`${quellen.length - klagen.length} von ${quellen.length} Berichten liegen geprüft in error-cases/data`);
    process.exitCode = klagen.length ? 1 : 0;
  });
}
