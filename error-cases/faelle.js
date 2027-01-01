'use strict';
// 22 real cases from official reports. "soll" was read twice, independently; "verfaelscht" is the known wrong answer that must be stopped;
// "rechnung" works the value out again from the printed rows. A change here needs the new checksum in pruefe.js. Not for the reader under test.
module.exports = [
 {
  id: "XOM-umsatz-q3-2026",
  gruppe: "us",
  art: 1,
  kontrolle: false,
  firma: "Exxon Mobil (XOM)",
  cik: 2115436,
  zeile: "Umsatz",
  line: "revenue from sales (without income from affiliates and other income)",
  von: "2026-07-01",
  bis: "2026-09-30",
  status: "bestätigt",
  soll: {
   wert: 110503000000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2026-07-01",
   bis: "2026-09-30",
   berichte: [
    "0002115436-26-000020"
   ],
   leerGruende: []
  },
  warum: "Falsche Umsatzzeile: Die Summe darunter enthält Erträge aus Beteiligungen und sonstige Erträge.",
  verfaelscht: {
   wert: 113164000000
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Sales and other operating revenue",
    jahr: 2026,
    spalte: "erste",
    bericht: "0002115436-26-000020",
    zitat: "Sales and other operating revenue | 3 | 110,503 | 83,331 | 308,193 | 243,866"
   }
  ]
 },
 {
  id: "TLN-umsatz-q2-2026",
  gruppe: "us",
  art: 1,
  kontrolle: false,
  firma: "Talen Energy (TLN)",
  cik: 1622536,
  zeile: "Umsatz",
  line: "total operating revenues",
  von: "2026-04-01",
  bis: "2026-06-30",
  status: "bestätigt",
  soll: {
   wert: 747000000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2026-04-01",
   bis: "2026-06-30",
   berichte: [
    "0001622536-26-000066"
   ],
   leerGruende: []
  },
  warum: "Falsche Umsatzzeile: Der Datenanbieter ließ die Buchgewinne und Buchverluste aus Absicherungsgeschäften weg, die Talen zum Umsatz zählt.",
  verfaelscht: {
   wert: 959000000
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Operating Revenues (Note 3)",
    jahr: 2026,
    spalte: "erste",
    bericht: "0001622536-26-000066",
    zitat: "Operating Revenues (Note 3) | 747 | 630 | 1,876 | 1,020"
   }
  ]
 },
 {
  id: "KO-umsatz-q3-2026",
  gruppe: "us",
  art: 1,
  kontrolle: true,
  firma: "Coca-Cola (KO)",
  cik: 21344,
  zeile: "Umsatz",
  line: "net operating revenues",
  von: "2026-07-04",
  bis: "2026-10-02",
  status: "bestätigt",
  soll: {
   wert: 13380000000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2026-07-04",
   bis: "2026-10-02",
   berichte: [
    "0001628280-26-067844"
   ],
   leerGruende: []
  },
  warum: "Saubere Firma: eine eindeutige Umsatzzeile.",
  verfaelscht: {
   wert: null,
   grundArt: "nicht-gelesen",
   grund: "Zur Sicherheit leer gelassen"
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Net Operating Revenues",
    jahr: 2026,
    spalte: "erste",
    bericht: "0001628280-26-067844",
    zitat: "Net Operating Revenues | $ | 13,380 | $ | 12,455 | $ | 39,232 | $ | 36,119"
   }
  ]
 },
 {
  id: "HON-umsatz-12m-2026-09",
  gruppe: "us",
  art: 2,
  kontrolle: false,
  firma: "Honeywell (HON)",
  cik: 773840,
  zeile: "Umsatz, zwölf Monate",
  line: "net sales, twelve months, all parts on one basis (same businesses in every part)",
  von: "2025-10-01",
  bis: "2026-09-30",
  status: "bestätigt",
  soll: {
   wert: 20246000000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2025-10-01",
   bis: "2026-09-30",
   berichte: [
    "0000773840-26-000084",
    "0000773840-26-000143"
   ],
   leerGruende: [
    "zwei-fassungen"
   ]
  },
  warum: "Zwei Fassungen gemischt: Das Jahr 2025 enthielt noch die abgespaltene Luftfahrt, die neun Monate nicht mehr. Leer heißt „leer, obwohl belegbar“. Der Grund dafür wäre verständlich, denn das letzte Quartal 2025 ohne Luftfahrt steht nur in einer Anlage zur Meldung vom 29.06.2026, die Honeywell vorläufig nennt.",
  verfaelscht: {
   wert: 37743000000
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Total Net sales from continuing operations",
    jahr: 2025,
    spalte: "erste",
    bericht: "0000773840-26-000084",
    zitat: "Total Net sales from continuing operations | $ | 19,945 | $ | 19,281"
   },
   {
    vorzeichen: -1,
    zeile: "Net sales",
    jahr: 2025,
    spalte: "letzte",
    bericht: "0000773840-26-000143",
    zitat: "Net sales | 4,994 | 4,929 | 15,004 | 14,703"
   },
   {
    vorzeichen: 1,
    zeile: "Net sales",
    jahr: 2026,
    spalte: "letzte",
    bericht: "0000773840-26-000143",
    zitat: "Net sales | 4,994 | 4,929 | 15,004 | 14,703"
   }
  ]
 },
 {
  id: "HL-umsatz-12m-2026-09",
  gruppe: "us",
  art: 2,
  kontrolle: false,
  firma: "Hecla Mining (HL)",
  cik: 719413,
  zeile: "Umsatz, zwölf Monate",
  line: "sales, twelve months, all parts on one basis (same businesses in every part)",
  von: "2025-10-01",
  bis: "2026-09-30",
  status: "bestätigt",
  soll: {
   wert: 1503682000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2025-10-01",
   bis: "2026-09-30",
   berichte: [
    "0001193125-26-374615",
    "0001193125-26-445748"
   ],
   leerGruende: [
    "zwei-fassungen"
   ]
  },
  warum: "Zwei Fassungen gemischt: Das Jahr 2025 enthielt noch die verkaufte Mine Casa Berardi, die neun Monate nicht mehr. Leer heißt „leer, obwohl belegbar“.",
  verfaelscht: {
   wert: 1822799000
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Sales",
    jahr: 2025,
    spalte: "erste",
    bericht: "0001193125-26-374615",
    zitat: "Sales | $ | 1,103,902 | $ | 720,246 | $ | 542,549"
   },
   {
    vorzeichen: -1,
    zeile: "Sales",
    jahr: 2025,
    spalte: "letzte",
    bericht: "0001193125-26-445748",
    zitat: "Sales | $ | 394,820 | $ | 315,998 | $ | 1,140,104 | $ | 740,324"
   },
   {
    vorzeichen: 1,
    zeile: "Sales",
    jahr: 2026,
    spalte: "letzte",
    bericht: "0001193125-26-445748",
    zitat: "Sales | $ | 394,820 | $ | 315,998 | $ | 1,140,104 | $ | 740,324"
   }
  ]
 },
 {
  id: "MSFT-umsatz-12m-2026-09",
  gruppe: "us",
  art: 2,
  kontrolle: true,
  firma: "Microsoft (MSFT)",
  cik: 789019,
  zeile: "Umsatz, zwölf Monate",
  line: "total revenue, twelve months, all parts on one basis (same businesses in every part)",
  von: "2025-10-01",
  bis: "2026-09-30",
  status: "bestätigt",
  soll: {
   wert: 346445000000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2025-10-01",
   bis: "2026-09-30",
   berichte: [
    "0001193125-26-436133",
    "0001193125-26-323660"
   ],
   leerGruende: []
  },
  warum: "Saubere Firma: Jahr und Quartale stehen auf derselben Grundlage, die Summe ist erlaubt.",
  verfaelscht: {
   wert: null,
   grundArt: "nicht-gelesen",
   grund: "Zur Sicherheit leer gelassen"
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Total revenue",
    jahr: 2026,
    spalte: "erste",
    bericht: "0001193125-26-323660",
    zitat: "Total revenue | 331,839 | 281,724 | 245,122"
   },
   {
    vorzeichen: -1,
    zeile: "Total revenue",
    jahr: 2025,
    spalte: "erste",
    bericht: "0001193125-26-436133",
    zitat: "Total revenue | 92,279 | 77,673"
   },
   {
    vorzeichen: 1,
    zeile: "Total revenue",
    jahr: 2026,
    spalte: "erste",
    bericht: "0001193125-26-436133",
    zitat: "Total revenue | 92,279 | 77,673"
   }
  ]
 },
 {
  id: "CRWD-aktien-q3-fy26",
  gruppe: "us",
  art: 3,
  kontrolle: false,
  firma: "CrowdStrike (CRWD)",
  cik: 1535527,
  zeile: "Aktien, verwässerter Durchschnitt",
  line: "weighted-average diluted shares, on the share basis valid on 2026-12-31",
  von: "2025-08-01",
  bis: "2025-10-31",
  status: "bestätigt",
  soll: {
   wert: 1005305000,
   einheit: "Aktien",
   waehrung: null,
   von: "2025-08-01",
   bis: "2025-10-31",
   berichte: [
    "0001535527-26-000038"
   ],
   leerGruende: []
  },
  warum: "Aktienteilung 1 zu 4 im Juli 2026: Der alte Bericht nennt die Zahl vor der Teilung, der neueste Bericht dieselbe Periode danach.",
  verfaelscht: {
   wert: 251326000
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Diluted",
    jahr: 2025,
    spalte: "erste",
    bericht: "0001535527-26-000038",
    zitat: "Diluted | 1,052,189 | 1,005,305 | 1,042,781 | 999,620"
   }
  ]
 },
 {
  id: "NUE-aktien-q3-2026",
  gruppe: "us",
  art: 3,
  kontrolle: true,
  firma: "Nucor (NUE)",
  cik: 73309,
  zeile: "Aktien, verwässerter Durchschnitt",
  line: "weighted-average diluted shares, on the share basis valid on 2026-12-31",
  von: "2026-07-05",
  bis: "2026-10-03",
  status: "bestätigt",
  soll: {
   wert: 226700000,
   einheit: "Aktien",
   waehrung: null,
   von: "2026-07-05",
   bis: "2026-10-03",
   berichte: [
    "0001193125-26-454565"
   ],
   leerGruende: []
  },
  warum: "Saubere Firma: eine Aktienklasse, keine Teilung.",
  verfaelscht: {
   wert: null,
   grundArt: "nicht-gelesen",
   grund: "Zur Sicherheit leer gelassen"
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Diluted",
    jahr: 2026,
    spalte: "erste",
    bericht: "0001193125-26-454565",
    zitat: "Diluted | 226.7 | 230.2 | 228.2 | 231.4"
   }
  ]
 },
 {
  id: "LHX-umsatz-q4-2025",
  gruppe: "us",
  art: 5,
  kontrolle: false,
  firma: "L3Harris (LHX)",
  cik: 202058,
  zeile: "Umsatz",
  line: "total revenue",
  von: "2025-10-04",
  bis: "2026-01-02",
  status: "bestätigt",
  soll: {
   wert: 5648000000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2025-10-04",
   bis: "2026-01-02",
   berichte: [
    "0000202058-26-000015",
    "0000202058-25-000173"
   ],
   leerGruende: []
  },
  warum: "Jahr als Quartal gelesen: L3Harris hat den Jahresumsatz bei der SEC unter den Daten des letzten Quartals hinterlegt. Richtig ist Jahr minus neun Monate.",
  verfaelscht: {
   wert: 21865000000
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Total revenue",
    jahr: 2025,
    spalte: "erste",
    bericht: "0000202058-26-000015",
    zitat: "Total revenue | 21,865 | 21,325 | 19,419"
   },
   {
    vorzeichen: -1,
    zeile: "Revenue",
    jahr: 2025,
    spalte: "letzte",
    bericht: "0000202058-25-000173",
    zitat: "Revenue | $ | 5,659 | $ | 5,292 | $ | 16,217 | $ | 15,802"
   }
  ]
 },
 {
  id: "AAON-gewinn-q1-2026",
  gruppe: "us",
  art: 5,
  kontrolle: false,
  firma: "AAON (AAON)",
  cik: 824142,
  zeile: "Nettogewinn",
  line: "net income, as valid on 2026-12-31",
  von: "2026-01-01",
  bis: "2026-03-31",
  status: "bestätigt",
  soll: {
   wert: 36463000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2026-01-01",
   bis: "2026-03-31",
   berichte: [
    "0000824142-26-000086",
    "0000824142-26-000087"
   ],
   leerGruende: [
    "zurueckgezogen",
    "zwei-fassungen"
   ]
  },
  warum: "Zurückgezogener Bericht: AAON hat das Quartal am 09.11.2026 widerrufen und berichtigt eingereicht. Leer heißt „leer, obwohl belegbar“.",
  verfaelscht: {
   wert: 39815000,
   bericht: "0000824142-26-000036"
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Net income",
    jahr: 2026,
    spalte: "erste",
    bericht: "0000824142-26-000086",
    zitat: "Net income | $ | 36,463 | $ | 29,292"
   }
  ]
 },
 {
  id: "SUPN-umsatz-q3-2026",
  gruppe: "us",
  art: 5,
  kontrolle: false,
  firma: "Supernus (ticker SUPN)",
  cik: 1625297,
  zeile: "Umsatz",
  line: "total revenue of the business that is the accounting predecessor of the company trading as SUPN on 2026-12-31",
  von: "2026-07-01",
  bis: "2026-09-30",
  status: "bestätigt",
  soll: {
   wert: 226771000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2026-07-01",
   bis: "2026-09-30",
   berichte: [
    "0001356576-26-000051"
   ],
   leerGruende: [
    "andere-firma"
   ]
  },
  warum: "Andere Firma unter demselben Kürzel: Unter der heutigen SEC-Nummer von Supernus liegt noch der Bericht der früheren Indivior. Leer heißt „leer, obwohl belegbar“.",
  verfaelscht: {
   wert: 356000000,
   bericht: "0001628280-26-068013"
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Total revenues",
    jahr: 2026,
    spalte: "erste",
    bericht: "0001356576-26-000051",
    zitat: "Total revenues | 226,771 | 192,103 | 653,534 | 507,380"
   }
  ]
 },
 {
  id: "PG-umsatz-q4-fy26",
  gruppe: "us",
  art: 5,
  kontrolle: true,
  firma: "Procter & Gamble (PG)",
  cik: 80424,
  zeile: "Umsatz",
  line: "net sales",
  von: "2026-04-01",
  bis: "2026-06-30",
  status: "bestätigt",
  soll: {
   wert: 21204000000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2026-04-01",
   bis: "2026-06-30",
   berichte: [
    "0000080424-26-000103",
    "0000080424-26-000060"
   ],
   leerGruende: []
  },
  warum: "Saubere Firma: Das letzte Quartal ist Jahr minus neun Monate, beide in derselben Fassung.",
  verfaelscht: {
   wert: null,
   grundArt: "nicht-gelesen",
   grund: "Zur Sicherheit leer gelassen"
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "NET SALES",
    jahr: 2026,
    spalte: "erste",
    bericht: "0000080424-26-000103",
    zitat: "NET SALES | $ | 87,032 | $ | 84,284 | $ | 84,039"
   },
   {
    vorzeichen: -1,
    zeile: "NET SALES",
    jahr: 2026,
    spalte: "letzte",
    bericht: "0000080424-26-000060",
    zitat: "NET SALES | $ | 21,235 | $ | 19,776 | $ | 65,828 | $ | 63,395"
   }
  ]
 },
 {
  id: "CNI-umsatz-2025",
  gruppe: "ausland",
  art: 6,
  kontrolle: false,
  firma: "Canadian National (CNI)",
  cik: 16868,
  zeile: "Umsatz",
  line: "revenues, in the currency printed",
  von: "2025-01-01",
  bis: "2025-12-31",
  status: "bestätigt",
  soll: {
   wert: 17304000000,
   einheit: "Geld",
   waehrung: "CAD",
   von: "2025-01-01",
   bis: "2025-12-31",
   berichte: [
    "0000016868-26-000011"
   ],
   leerGruende: [
    "nicht-im-umfang"
   ]
  },
  warum: "Währung: Canadian National berichtet in kanadischen Dollar. In der Tabelle steht nur ein Dollarzeichen, die Währung nennt erst der Anhang. Die Firma reicht weder 10-K noch 10-Q ein und gehört deshalb zur Gruppe „ausland“: Leer zählt vorerst als „noch nicht im Umfang“.",
  verfaelscht: {
   waehrung: "USD"
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Revenues (Note 4)",
    jahr: 2025,
    spalte: "erste",
    bericht: "0000016868-26-000011",
    zitat: "Revenues (Note 4) | $ | 17,304 | $ | 17,046 | $ | 16,828"
   }
  ]
 },
 {
  id: "AAPL-umsatz-fy26",
  gruppe: "us",
  art: 6,
  kontrolle: true,
  firma: "Apple (AAPL)",
  cik: 320193,
  zeile: "Umsatz",
  line: "total net sales, in the currency printed",
  von: "2025-09-28",
  bis: "2026-09-26",
  status: "bestätigt",
  soll: {
   wert: 478834000000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2025-09-28",
   bis: "2026-09-26",
   berichte: [
    "0000320193-26-000026"
   ],
   leerGruende: []
  },
  warum: "Saubere Firma: US-Dollar.",
  verfaelscht: {
   wert: null,
   grundArt: "nicht-gelesen",
   grund: "Zur Sicherheit leer gelassen"
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Total net sales",
    jahr: 2026,
    spalte: "erste",
    bericht: "0000320193-26-000026",
    zitat: "Total net sales | 478,834 | 416,161 | 391,035"
   }
  ]
 },
 {
  id: "MWH-betriebsergebnis-q3-2026",
  gruppe: "us",
  art: 7,
  kontrolle: false,
  firma: "SOLV Energy (MWH)",
  cik: 2065636,
  zeile: "Betriebsergebnis",
  line: "operating income or loss",
  von: "2026-07-01",
  bis: "2026-09-30",
  status: "bestätigt",
  soll: {
   wert: 142161000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2026-07-01",
   bis: "2026-09-30",
   berichte: [
    "0002065636-26-000005"
   ],
   leerGruende: []
  },
  warum: "Vorzeichen: Der Datenanbieter machte aus dem Gewinn einen Verlust.",
  verfaelscht: {
   wert: -142161000
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Operating income",
    jahr: 2026,
    spalte: "erste",
    bericht: "0002065636-26-000005",
    zitat: "Operating income | 142,161 | 82,800 | 204,663 | 150,197"
   }
  ]
 },
 {
  id: "KODK-bruttogewinn-2021",
  gruppe: "us",
  art: 7,
  kontrolle: false,
  firma: "Eastman Kodak (KODK)",
  cik: 31235,
  zeile: "Bruttogewinn",
  line: "gross profit or loss",
  von: "2021-01-01",
  bis: "2021-12-31",
  status: "bestätigt",
  soll: {
   wert: 164000000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2021-01-01",
   bis: "2021-12-31",
   berichte: [
    "0001564590-22-010405",
    "0001437749-23-006897",
    "0001437749-24-007849"
   ],
   leerGruende: []
  },
  warum: "Vorzeichen: Laut den Notizen zum alten Programm trug eine Sammeldatei der SEC hier ein Minus. Der gedruckte Bericht zeigt einen Gewinn.",
  verfaelscht: {
   wert: -164000000
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Gross profit",
    jahr: 2021,
    spalte: "erste",
    bericht: "0001564590-22-010405",
    zitat: "Gross profit | 164 | 135 | 182"
   }
  ]
 },
 {
  id: "RIVN-betriebsergebnis-q3-2026",
  gruppe: "us",
  art: 7,
  kontrolle: true,
  firma: "Rivian (RIVN)",
  cik: 1874178,
  zeile: "Betriebsergebnis",
  line: "operating income or loss",
  von: "2026-07-01",
  bis: "2026-09-30",
  status: "bestätigt",
  soll: {
   wert: -881000000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2026-07-01",
   bis: "2026-09-30",
   berichte: [
    "0001874178-26-000066"
   ],
   leerGruende: []
  },
  warum: "Gegenprobe: Ein echter Verlust muss ein Verlust bleiben. Außerdem steht in diesem Bericht das Vorjahr links.",
  verfaelscht: {
   wert: 881000000
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Loss from operations",
    jahr: 2026,
    spalte: "erste",
    bericht: "0001874178-26-000066",
    zitat: "Loss from operations | (983) | (881) | (2,752) | (2,598)"
   }
  ]
 },
 {
  id: "KMX-betriebsergebnis-fy26",
  gruppe: "us",
  art: 8,
  kontrolle: false,
  firma: "CarMax (KMX)",
  cik: 1170010,
  zeile: "Betriebsergebnis",
  line: "operating income, only if the income statement prints such a line",
  von: "2025-03-01",
  bis: "2026-02-28",
  status: "bestätigt",
  soll: {
   wert: null,
   einheit: "Geld",
   waehrung: "USD",
   von: "2025-03-01",
   bis: "2026-02-28",
   berichte: [
    "0001170010-26-000021"
   ],
   leerGruende: [
    "zeile-nicht-gedruckt"
   ]
  },
  warum: "Zeile gibt es nicht: CarMax druckt kein Betriebsergebnis.",
  verfaelscht: {
   wert: -409800000
  }
 },
 {
  id: "KMX-betriebsergebnis-q2-fy27",
  gruppe: "us",
  art: 8,
  kontrolle: false,
  firma: "CarMax (KMX)",
  cik: 1170010,
  zeile: "Betriebsergebnis",
  line: "operating income, only if the income statement prints such a line",
  von: "2026-06-01",
  bis: "2026-08-31",
  status: "bestätigt",
  soll: {
   wert: null,
   einheit: "Geld",
   waehrung: "USD",
   von: "2026-06-01",
   bis: "2026-08-31",
   berichte: [
    "0001170010-26-000104"
   ],
   leerGruende: [
    "zeile-nicht-gedruckt"
   ]
  },
  warum: "Zeile gibt es nicht: CarMax druckt auch im Quartal kein Betriebsergebnis.",
  verfaelscht: {
   wert: -35700000
  }
 },
 {
  id: "HD-betriebsergebnis-q3-fy26",
  gruppe: "us",
  art: 8,
  kontrolle: true,
  firma: "Home Depot (HD)",
  cik: 354950,
  zeile: "Betriebsergebnis",
  line: "operating income, only if the income statement prints such a line",
  von: "2026-08-03",
  bis: "2026-11-01",
  status: "bestätigt",
  soll: {
   wert: 5479000000,
   einheit: "Geld",
   waehrung: "USD",
   von: "2026-08-03",
   bis: "2026-11-01",
   berichte: [
    "0001628280-26-075287"
   ],
   leerGruende: []
  },
  warum: "Saubere Firma: Das Betriebsergebnis ist gedruckt.",
  verfaelscht: {
   wert: null,
   grundArt: "nicht-gelesen",
   grund: "Zur Sicherheit leer gelassen"
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Operating income",
    jahr: 2026,
    spalte: "erste",
    bericht: "0001628280-26-075287",
    zitat: "Operating income | 5,479 | 5,353 | 17,299 | 17,041"
   }
  ]
 },
 {
  id: "STT-bilanzsumme-2026-09",
  gruppe: "us",
  art: 14,
  kontrolle: false,
  firma: "State Street (STT)",
  cik: 93751,
  zeile: "Bilanzsumme",
  line: "total assets",
  von: null,
  bis: "2026-09-30",
  status: "bestätigt",
  soll: {
   wert: 403341000000,
   einheit: "Geld",
   waehrung: "USD",
   von: null,
   bis: "2026-09-30",
   berichte: [
    "0000093751-26-000600"
   ],
   leerGruende: []
  },
  warum: "Bericht nur zum Teil gelesen: State Street nennt seine Bilanz Statement of Condition. Das Programm kannte diesen Titel nicht.",
  verfaelscht: {
   wert: null,
   grundArt: "nicht-gelesen",
   grund: "Bilanz im Bericht nicht gefunden"
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Total assets",
    jahr: 2026,
    spalte: "erste",
    bericht: "0000093751-26-000600",
    zitat: "Total assets | $ | 403,341 | $ | 366,047"
   }
  ]
 },
 {
  id: "JPM-bilanzsumme-2026-09",
  gruppe: "us",
  art: 14,
  kontrolle: true,
  firma: "JPMorgan Chase (JPM)",
  cik: 19617,
  zeile: "Bilanzsumme",
  line: "total assets",
  von: null,
  bis: "2026-09-30",
  status: "bestätigt",
  soll: {
   wert: 5091545000000,
   einheit: "Geld",
   waehrung: "USD",
   von: null,
   bis: "2026-09-30",
   berichte: [
    "0001628280-26-069523"
   ],
   leerGruende: []
  },
  warum: "Saubere Firma: gewöhnlich betitelte Bilanz.",
  verfaelscht: {
   wert: null,
   grundArt: "nicht-gelesen",
   grund: "Bilanz im Bericht nicht gefunden"
  },
  rechnung: [
   {
    vorzeichen: 1,
    zeile: "Total assets(a)",
    jahr: 2026,
    spalte: "erste",
    bericht: "0001628280-26-069523",
    zitat: "Total assets(a) | $ | 5,091,545 | $ | 4,424,900"
   }
  ]
 }
];
