# Error cases for a reader of company reports

22 real cases in which an earlier reader went wrong or could go wrong, each with the answer the official report proves. Two readers read every value independently; a third reading by another AI confirmed all 22.

| File | What it is |
|---|---|
| `fragen.js` | The only thing the reader under test gets: `node error-cases/fragen.js > out/questions.json` |
| `pruefe.js` | Judges its answers: `node error-cases/pruefe.js ANSWERS.json [--alle]`; the format stands at its top |
| `faelle.js` | Cases: expected value, allowed reports, known wrong answer, and how the value follows from the printed rows |
| `waechter.js` | One check for each kind of error that is no reading error (market value, age of a figure, hand-typed figures, publishing and others). Patterns with tests; the program has to call them |
| `quellen.js`, `hole.js` | Addresses and checksums of the 60 official reports, and the fetcher |
| `cnooc.js` | Two share counts, real, for the market value check |
| `test.js`, `quellen-pruefen.js`, `laufe.js` | Tests without reports, tests against the reports, and the runner that refuses an empty or skipped test run |

Everything here needs Node.js, no npm packages. `NODE` names another interpreter for `test.sh`.

## Judging

Verdicts: `richtig`, `falsch`, `leer, obwohl belegbar`, `noch nicht im Umfang`, `fehlt`, each counted. Exit 0 only when every case is right or not yet in scope.

- Empty is right only where the report prints no such figure (two CarMax cases).
- `us` cases are always required. The one `ausland` case, Canadian National, may stay empty with exactly the sentence given in `fragen.js`; with `--alle` it may not.
- `pruefe.js` carries the checksum of the whole case list. Any change to a case stops the run with exit 2 until the checksum is changed too, where a reader of the change sees it.
- The required check `gate` does not hold the expected values against the reports. A changed value with a matching new checksum passes there; only `quellen-pruefen.js` notices it, and that is run by hand.

## Against the reports

```
node error-cases/hole.js
node error-cases/laufe.js error-cases/quellen-pruefen.js
```

The fetcher needs `SEC_CONTACT` (name and mail address, as the SEC asks). It is sent to www.sec.gov only and never printed or stored. The reports land in `error-cases/data/`, which is not checked in; what differs from its checksum is refused. The second command works out every value, unit, currency and period from the stored reports. It needs `pdftotext` and is not part of `test.sh`, because the gate runs without the reports: run it after every change to a case.

## Limits

- Known state: reports filed until 2026-12-31.
- In the two CarMax cases a failed fetch hidden behind another reason is recognised by telling words only.
- The market value check holds price and rate against the answers that were read; a mistake inside those answers it cannot see.
- US dollars are taken from the form (10-K, 10-Q, 8-K) where a report does not state its currency.
