# FirmStyle

FirmStyle is a Node CLI for checking an Excel workbook against an approved, versioned firm policy. ExcelJS reads and writes the workbook. The rule engine checks the saved file and returns structured findings for an agent or CI job.

## Run it

Download [firmstyle.mjs](https://raw.githubusercontent.com/shaggy8871/FirmStyle/main/dist/firmstyle.mjs) and run it with Node 20.10 or later. The file includes the dependencies and ruleset schema. Checking a workbook requires no npm installation or build step.

```sh
node firmstyle.mjs --workbook workbook.xlsx --rules rules.yaml
```

If your pack uses reporting inputs, add `--inputs inputs.json`. To try the included US-dollar P&L, run this from the repository root:

```sh
node dist/firmstyle.mjs --workbook fixtures/monthly.xlsx --rules packs/monthly.yaml --inputs packs/year.json
```

## Developing and generating examples

Install development dependencies with `npm ci`. Run `node scripts/examples.js` to generate the specimens and `node scripts/build.js` to rebuild the standalone script after source or schema changes. The examples command generates 29 independent examples under `examples/generated/`, each with a workbook, YAML pack and JSON inputs. Run any example with the same CLI.

```sh
node dist/firmstyle.mjs --workbook examples/generated/ar-KW/workbook.xlsx --rules examples/generated/ar-KW/rules.yaml --inputs examples/generated/ar-KW/inputs.json
node dist/firmstyle.mjs --workbook examples/generated/uk-treasury/workbook.xlsx --rules examples/generated/uk-treasury/rules.yaml
```

Ten small regression workbooks are checked in under `fixtures/`. For example, `node dist/firmstyle.mjs --workbook fixtures/border.xlsx --rules packs/monthly.yaml --inputs packs/year.json` exits 1 and points to the missing border at D5, even though that cell is blank. Regenerate these regression files with `node scripts/fixtures.js`.

## Regional and multicurrency examples

The regional catalogue is in `examples/regions.json`. Each entry specifies the locale, currency, decimal places, printed currency label, its position and the first column heading. The generator also produces localised Gregorian month labels and configures right-to-left sheets for the Arabic examples. The specimen P&L line items remain in English. The US sample chooses whole dollars while the Canadian sample chooses cents. Both choices belong to the example firm.

| Example group | Locale/currency profiles |
| --- | --- |
| Americas | US USD, English and French Canada CAD, Mexico MXN, Brazil BRL, Argentina ARS |
| Europe | UK GBP, France and Germany EUR, Switzerland CHF, Sweden SEK, Poland PLN |
| Africa | South Africa ZAR, Kenya KES, Nigeria NGN |
| Middle East | Kuwait KWD, UAE AED |
| Asia and Pacific | India INR, Japan JPY, Korea KRW, mainland China CNY, Taiwan TWD, Singapore SGD, Indonesia IDR, Australia AUD, New Zealand NZD |

The three FX workpapers separately check the currency code, source amount format, six-decimal rate, reporting-currency format and presence of a conversion formula. The rate heading states the quotation direction. A JPY transaction can use zero decimal places beside a KWD transaction with three. The reporting column uses the base currency throughout. The examples use synthetic rates.

| Workpaper | Reporting currency | Source currencies |
| --- | --- | --- |
| UK treasury | GBP | USD, JPY, KWD |
| European intercompany | EUR | GBP, CHF, USD |
| US payables | USD | CAD, EUR, JPY |

### Rolling out a firm policy

1. Have the local reviewer supply an approved workbook and describe the reporting period, accounting language, base currency, currency placement, grouping, decimal precision, negatives, zero values and print layout. Record reporting currency independently of locale. One office can use multiple currencies and languages.
2. Save a passing example and isolated defects, including a changed currency code, wrong precision and a shifted total. Choose a calendar and periods explicitly. Pin the reviewed input labels and XLSX number-format strings in the pack.
3. Review actual Excel output in the intended locale. These examples check stored format codes. Excel and user regional settings influence the rendered separators, digits and grouping. Decide whether the firm needs local digit shapes, Indian grouping, translated headings, alternative calendars or a particular paper size.
4. Version the workbook-specific pack and run it on every saved file. For FX schedules also decide which currencies are required, which are optional, how to handle missing references and which reconciliations require an independent source. The examples select referenced rows within a declared template range and expect every configured sample currency to appear. A formula-presence check establishes only that a formula exists.

## Selectors and assertions

The machine-readable grammar is in `packs/schema.json`. Define a scope for each required department. Scope ranges use local A1 addresses. Selectors can match normalised text, offset from a label, scan a bounded range, span two anchors, combine sets or intersect selected rows and columns. Positions include blank cells. Exact and minimum counts make missing or ambiguous anchors visible. Coverage compares the nonblank headers with a multiset of expected reporting periods.

Rules assert cell kinds, allowed values, formula presence, number formats, fonts, fills, alignment or individual border edges. Style checks on sheets with conditional formatting or inherited row/column styling are conservatively marked unverified. Formula-result checks use the workbook's stored cache. Recalculate before validating a workbook whose results may be stale.

## Print checks without LibreOffice

Check the configured print area and hidden rows/columns directly from the XLSX. To verify the actual page count, export the target sheet to PDF in the firm's approved Excel or reporting environment, then give that existing file to FirmStyle.

```sh
node dist/firmstyle.mjs --workbook fixtures/monthly.xlsx --rules packs/print.yaml --printed-pdf exported-statement.pdf
```

The print check fails if the configured print area excludes required cells or the supplied PDF has the wrong page count. Without an export, actual pagination remains unverified. For a one-page export, inspect the PDF for clipping and confirm it belongs to the selected worksheet and workbook. Record approval in a trusted JSON file with the returned review key as its property name and true as its value. Rerun with the same PDF and `--review approval.json`. The key binds the workbook, pack, selected cells and PDF bytes. Keep write access to approvals with the human reviewer. The CLI consumes an existing PDF. The earlier `--pdf` export option is retired in 0.2.

## Agent skills

Repository skills live under `.agents/skills/`. Use `author-firmstyle-pack` to develop examples with a reviewer and `check-firmstyle-workbook` to validate and repair generated workbooks. Exit 0 means all required checks passed, 1 means a failed, blocked or unverified check, and 2 means a CLI, input or schema error.
