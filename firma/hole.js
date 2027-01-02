'use strict';
/**
 * Fetches the quarterly and annual reports of one firm from the SEC, for holding the reader's figures against them.
 * The list comes from the SEC's own register, not from the reader, so a later report the reader missed is seen. The contact goes to the SEC only
 * and is never printed or stored. Pages are kept in an ignored folder, each with its checksum.
 */
const fs = require('fs'), path = require('path');
const { createHash } = require('crypto');
const FORM = /^10-(Q|K|KT|QT)(\/A)?$/, HOSTS = ['https://www.sec.gov', 'https://data.sec.gov'];
const sha = (x) => createHash('sha256').update(x).digest('hex');

async function abruf(url, kontakt = process.env.SEC_CONTACT) {
  if (!HOSTS.includes(new URL(url).origin)) throw new Error('Nur Adressen der US-Börsenaufsicht');
  if (!/\S@\S/.test(kontakt ?? '')) throw new Error('SEC_CONTACT fehlt');
  await new Promise((fertig) => setTimeout(fertig, 400)); // ten a second are allowed
  let r;
  // No redirect: the contact must not travel on. The cause of a failure is not repeated, it could hold the header.
  try { r = await fetch(url, { headers: { 'User-Agent': kontakt.trim() }, redirect: 'error', signal: AbortSignal.timeout(60000) }); } catch { throw new Error(`nicht erreichbar: ${url}`); }
  if (r.status !== 200) throw new Error(`Antwort ${r.status}: ${url}`);
  return Buffer.from(await r.arrayBuffer());
}

/** One block of the register -> reports of the wanted kind. */
function ausVerzeichnis(block, cik, seit, bis) {
  const n = block?.accessionNumber?.length;
  if (!n || ['form', 'filingDate', 'primaryDocument', 'reportDate'].some((f) => block[f]?.length !== n)) throw new Error('Das Verzeichnis der Berichte hat eine andere Form');
  return block.accessionNumber.map((bericht, i) => ({ bericht, form: block.form[i], eingereicht: block.filingDate[i], periode: block.reportDate[i], link: `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${bericht.replace(/-/g, '')}/${block.primaryDocument[i]}` }))
    .filter((b) => FORM.test(b.form) && b.eingereicht >= seit && b.eingereicht <= bis);
}

/** Every 10-Q and 10-K filed under these numbers from one day to another, oldest first. */
async function verzeichnis(ciks, seit, bis, laden = abruf) {
  const alle = new Map();
  for (const cik of ciks) {
    const s = JSON.parse(await laden(`https://data.sec.gov/submissions/CIK${cik}.json`));
    const bloecke = [s.filings.recent];
    for (const f of s.filings.files ?? []) if (f.filingTo >= seit && f.filingFrom <= bis) bloecke.push(JSON.parse(await laden(`https://data.sec.gov/submissions/${f.name}`)));
    for (const b of bloecke.flatMap((x) => ausVerzeichnis(x, cik, seit, bis))) if (!alle.has(b.bericht)) alle.set(b.bericht, b);
  }
  return [...alle.values()].sort((a, b) => a.eingereicht.localeCompare(b.eingereicht) || a.bericht.localeCompare(b.bericht));
}

/** The pages of a list, from the folder or fetched into it. */
async function seiten(liste, ordner, laden = abruf) {
  const aus = {};
  fs.mkdirSync(ordner, { recursive: true });
  for (const b of liste) {
    const datei = path.join(ordner, `${b.bericht}.htm`), summe = `${datei}.sha256`;
    if (!(fs.existsSync(datei) && fs.existsSync(summe) && sha(fs.readFileSync(datei)) === fs.readFileSync(summe, 'utf8'))) {
      const bytes = await laden(b.link);
      if (!/<\/html>/i.test(bytes.subarray(-400).toString('utf8'))) throw new Error(`Bericht ${b.bericht} ist unvollständig angekommen`);
      fs.writeFileSync(datei, bytes); fs.writeFileSync(summe, sha(bytes));
    }
    aus[b.bericht] = fs.readFileSync(datei, 'utf8');
  }
  return aus;
}

module.exports = { verzeichnis, seiten, ausVerzeichnis, abruf };
