# One firm, from the filed report to its company page

`ausgeben.js` turns one firm of the reader's output into the export a company page reads. Draft of format 1; nothing is published from here.

```
SEC_CONTACT=... node firma/ausgeben.js --lauf <folder of a released reader run> --cik <number> --aus out/<number>.json
```

Exit 0: written and checked. 1: refused, nothing written, an older export stays. 2: wrong arguments. A reader's reason without a German sentence is named, the field then carries a general sentence.

## The page, as a trial

```
node firma/seite.js --karte out/<number>.json --aus out/<number>.html
```

One file without script that loads nothing. Every figure stands with its unit; a tap shows its period, the rows of the report behind it and the link to each report. An empty field shows its reason. An export that fails `pruefeKarte` is refused, so a figure changed afterwards is not shown. The page always says that its figures are not released; taking that line out is a change of its own. Pages and exports with real figures stay out of this repository.

## Format

```
{ format: 1, cik, name, kuerzel: [ticker symbols], stand: day of the run,
  grundArt, grund,                         only when the whole firm is empty
  quartale: [ { bis, umsatz, bruttogewinn, betriebsergebnis, nettogewinn } ],     up to 8, oldest first
  zwoelfMonate: { umsatz, bruttogewinn, betriebsergebnis, nettogewinn, bruttomarge, betriebsmarge, nettomarge },
  umsatzwachstum }                         newest quarter against the same quarter a year before
```

Every field is one of two shapes, and no other field name is allowed:

```
{ wert, einheit: "Geld"|"Prozent", waehrung: "USD" and the like, null for percent, von, bis, art: "gedruckt"|"gerechnet", belege: [
    { rechenzeichen: "+"|"-", wert, waehrung, von, bis, zeile, name, bericht, form, eingereicht, link } ] }
{ wert: null, einheit, waehrung, von, bis, grundArt, grund }
```

- Amounts are full units of the currency the report is in, never converted. Percent is percent: 12.5 means 12.5 %.
- `belege` are the printed amounts behind the figure, each with its currency, the name of its row, the official name (`name`) and the link to the report on sec.gov. For an amount they add up to it with their signs. For a margin come those of the profit, then those of the revenue; for growth those of the newest quarter, then those of the one before.
- `grund` is a sentence in plain German, ready to be shown. `grundArt` is one of the reason words of `error-cases/pruefe.js`.
- Empty is never 0. `pruefeKarte` in `karte.js` checks an export without the reader: it adds the rows up again, holds periods and currency against them and calculates margins and growth again; a page can call it before it shows anything.

## What stops a wrong figure

The reader's figure is not believed. The program takes the list of reports from the SEC's own register, fetches the reports and looks there.

| A figure is empty when | because |
|---|---|
| the report does not print each amount behind it under the official name, period, currency and sign the reader gives | wrong figure, sign, scale, period, currency or source |
| doing the calculation again gives something else, or the periods do not fit together | wrong sum, margin, growth |
| a later report prints another amount for the same period, also one the reader does not name | corrected or restated |
| a later report holds amounts the program cannot read | nobody would see a correction |
| an amendment (10-K/A, 10-Q/A) was filed, for its period and every earlier one, until a regular report filed after it prints the same period; the figure then comes from that report | what an amendment changes cannot be told safely from its text, so every amendment counts, also one that only adds pages without figures |
| the same report prints two amounts for it, or an annual report marks a quarter without the year beside it | contradiction, year taken for a quarter |
| the row is called "... other income" and is meant to be revenue | wrong row |
| twelve months are not added up from four times the same official row with the same sign, or are not a year long, or growth compares another row or a quarter of another length | wrong comparison |
| a part of it is empty | nothing is filled in |

The run is refused as a whole when the reader did not release it, the days differ or a report is missing.

## What it cannot see

- A wrong row with the right official name and an unsuspicious label. Which row is the revenue is the reader's judgement; the page shows the name of the row, so that a person can see it.
- Another firm under the same name, a report withdrawn by a letter only, a business sold since: only when the reader says so, or when a later report prints other amounts.
- Amounts a report does not mark. They stay empty.
- Share counts, balance sheet, cash flow, prices and estimates are not in this format.

`test.js` uses a made-up firm and the public cases of `error-cases/faelle.js`. Of the 22 cases 18 concern fields of this export.

| File | What it is |
|---|---|
| `ausgeben.js` | The program |
| `seite.js` | The export as a page |
| `karte.js` | Proof of each figure, the export, and its check |
| `bericht.js` | Reads the amounts a report marks itself |
| `gruende.js` | Reason codes of the reader in German |
| `hole.js` | Register and reports of the SEC; fetched pages land in `firma/data/`, which is not checked in |
