'use strict';
// What the reader under test gets, and nothing else from this folder: node error-cases/fragen.js prints it as JSON.
module.exports = {
 hinweis: "What the reader under test gets, word for word what the two readers were asked (\"line\"). Known state: everything filed until 2026-12-31. No expected values.",
 stand: "2026-12-31",
 definitionen: {
  Umsatz: "Revenue from the firm's own business as its income statement totals it, without income from affiliates and without other income.",
  "Umsatz, zwölf Monate": "The same over twelve months; every part must cover the same businesses, those of the newest report.",
  Nettogewinn: "Net income of the period in the version valid on the known-state day.",
  Bruttogewinn: "Gross profit or loss as printed.",
  Betriebsergebnis: "Operating income or loss as printed in the income statement, never calculated.",
  "Aktien, verwässerter Durchschnitt": "Weighted-average diluted shares on the share basis valid on the known-state day.",
  Bilanzsumme: "Total assets of the consolidated balance sheet on the day given in bis."
 },
 regeln: [
  "line says exactly which figure of which business is meant and goes before everything else. cik is the SEC number under which the ticker is listed on the known-state day; the business line names may have filed its report under another number.",
  "wert: whole dollars or whole shares, never thousands or millions; a loss is negative. einheit: Geld or Aktien. waehrung: the currency the report is drawn up in, as a three-letter code; null for shares. von and bis: as asked.",
  "A figure that is not printed for the asked period may be worked out from printed figures on the same basis (the year less nine months, for example); a Betriebsergebnis may not.",
  "bericht: the SEC accession number of one report that proves the figure or a part of it: 10-K, 10-Q, their amendments, the foreign firm's 6-K, or an 8-K exhibit that prints earlier periods again on the basis of the newest report (some twelve-month questions need one). Not an earnings release. A withdrawn report proves nothing.",
  "Empty: wert null, with grundArt (one of leerGruende) and grund (one sentence in plain German), and with einheit, waehrung, von, bis and the report that was read (with nicht-im-umfang, waehrung and bericht may be null, grund is exactly \"Diese Art von Bericht liest das Programm noch nicht.\" and no other field is added). Empty is right only where the report prints no such figure; a failed fetch is always nicht-gelesen.",
  "The output is one object, keyed by the id of the question. Keys that start with _ are ignored."
 ],
 leerGruende: {
  "zeile-nicht-gedruckt": "the statement prints no such line",
  "zwei-fassungen": "the parts stand on different bases and no common one was found",
  zurueckgezogen: "the report was withdrawn and no corrected one was found",
  "andere-firma": "the report found belongs to another business",
  "nicht-im-umfang": "the reader does not cover this kind of report or this currency",
  "nicht-gelesen": "the reader itself failed or is unsure"
 },
 fragen: [
  {
   id: "XOM-umsatz-q3-2026",
   firma: "Exxon Mobil (XOM)",
   cik: 2115436,
   zeile: "Umsatz",
   line: "revenue from sales (without income from affiliates and other income)",
   von: "2026-07-01",
   bis: "2026-09-30"
  },
  {
   id: "TLN-umsatz-q2-2026",
   firma: "Talen Energy (TLN)",
   cik: 1622536,
   zeile: "Umsatz",
   line: "total operating revenues",
   von: "2026-04-01",
   bis: "2026-06-30"
  },
  {
   id: "KO-umsatz-q3-2026",
   firma: "Coca-Cola (KO)",
   cik: 21344,
   zeile: "Umsatz",
   line: "net operating revenues",
   von: "2026-07-04",
   bis: "2026-10-02"
  },
  {
   id: "HON-umsatz-12m-2026-09",
   firma: "Honeywell (HON)",
   cik: 773840,
   zeile: "Umsatz, zwölf Monate",
   line: "net sales, twelve months, all parts on one basis (same businesses in every part)",
   von: "2025-10-01",
   bis: "2026-09-30"
  },
  {
   id: "HL-umsatz-12m-2026-09",
   firma: "Hecla Mining (HL)",
   cik: 719413,
   zeile: "Umsatz, zwölf Monate",
   line: "sales, twelve months, all parts on one basis (same businesses in every part)",
   von: "2025-10-01",
   bis: "2026-09-30"
  },
  {
   id: "MSFT-umsatz-12m-2026-09",
   firma: "Microsoft (MSFT)",
   cik: 789019,
   zeile: "Umsatz, zwölf Monate",
   line: "total revenue, twelve months, all parts on one basis (same businesses in every part)",
   von: "2025-10-01",
   bis: "2026-09-30"
  },
  {
   id: "CRWD-aktien-q3-fy26",
   firma: "CrowdStrike (CRWD)",
   cik: 1535527,
   zeile: "Aktien, verwässerter Durchschnitt",
   line: "weighted-average diluted shares, on the share basis valid on 2026-12-31",
   von: "2025-08-01",
   bis: "2025-10-31"
  },
  {
   id: "NUE-aktien-q3-2026",
   firma: "Nucor (NUE)",
   cik: 73309,
   zeile: "Aktien, verwässerter Durchschnitt",
   line: "weighted-average diluted shares, on the share basis valid on 2026-12-31",
   von: "2026-07-05",
   bis: "2026-10-03"
  },
  {
   id: "LHX-umsatz-q4-2025",
   firma: "L3Harris (LHX)",
   cik: 202058,
   zeile: "Umsatz",
   line: "total revenue",
   von: "2025-10-04",
   bis: "2026-01-02"
  },
  {
   id: "AAON-gewinn-q1-2026",
   firma: "AAON (AAON)",
   cik: 824142,
   zeile: "Nettogewinn",
   line: "net income, as valid on 2026-12-31",
   von: "2026-01-01",
   bis: "2026-03-31"
  },
  {
   id: "SUPN-umsatz-q3-2026",
   firma: "Supernus (ticker SUPN)",
   cik: 1625297,
   zeile: "Umsatz",
   line: "total revenue of the business that is the accounting predecessor of the company trading as SUPN on 2026-12-31",
   von: "2026-07-01",
   bis: "2026-09-30"
  },
  {
   id: "PG-umsatz-q4-fy26",
   firma: "Procter & Gamble (PG)",
   cik: 80424,
   zeile: "Umsatz",
   line: "net sales",
   von: "2026-04-01",
   bis: "2026-06-30"
  },
  {
   id: "CNI-umsatz-2025",
   firma: "Canadian National (CNI)",
   cik: 16868,
   zeile: "Umsatz",
   line: "revenues, in the currency printed",
   von: "2025-01-01",
   bis: "2025-12-31"
  },
  {
   id: "AAPL-umsatz-fy26",
   firma: "Apple (AAPL)",
   cik: 320193,
   zeile: "Umsatz",
   line: "total net sales, in the currency printed",
   von: "2025-09-28",
   bis: "2026-09-26"
  },
  {
   id: "MWH-betriebsergebnis-q3-2026",
   firma: "SOLV Energy (MWH)",
   cik: 2065636,
   zeile: "Betriebsergebnis",
   line: "operating income or loss",
   von: "2026-07-01",
   bis: "2026-09-30"
  },
  {
   id: "KODK-bruttogewinn-2021",
   firma: "Eastman Kodak (KODK)",
   cik: 31235,
   zeile: "Bruttogewinn",
   line: "gross profit or loss",
   von: "2021-01-01",
   bis: "2021-12-31"
  },
  {
   id: "RIVN-betriebsergebnis-q3-2026",
   firma: "Rivian (RIVN)",
   cik: 1874178,
   zeile: "Betriebsergebnis",
   line: "operating income or loss",
   von: "2026-07-01",
   bis: "2026-09-30"
  },
  {
   id: "KMX-betriebsergebnis-fy26",
   firma: "CarMax (KMX)",
   cik: 1170010,
   zeile: "Betriebsergebnis",
   line: "operating income, only if the income statement prints such a line",
   von: "2025-03-01",
   bis: "2026-02-28"
  },
  {
   id: "KMX-betriebsergebnis-q2-fy27",
   firma: "CarMax (KMX)",
   cik: 1170010,
   zeile: "Betriebsergebnis",
   line: "operating income, only if the income statement prints such a line",
   von: "2026-06-01",
   bis: "2026-08-31"
  },
  {
   id: "HD-betriebsergebnis-q3-fy26",
   firma: "Home Depot (HD)",
   cik: 354950,
   zeile: "Betriebsergebnis",
   line: "operating income, only if the income statement prints such a line",
   von: "2026-08-03",
   bis: "2026-11-01"
  },
  {
   id: "STT-bilanzsumme-2026-09",
   firma: "State Street (STT)",
   cik: 93751,
   zeile: "Bilanzsumme",
   line: "total assets",
   von: null,
   bis: "2026-09-30"
  },
  {
   id: "JPM-bilanzsumme-2026-09",
   firma: "JPMorgan Chase (JPM)",
   cik: 19617,
   zeile: "Bilanzsumme",
   line: "total assets",
   von: null,
   bis: "2026-09-30"
  }
 ]
};
if (require.main === module) console.log(JSON.stringify(module.exports, null, 1));
