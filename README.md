# FirmStyle

FirmStyle checks a saved Excel workbook against a versioned set of firm-specific rules. The selector and assertion engine runs in JavaScript. A Python adapter reads XLSX styles, cached formula values and YAML. LibreOffice renders workbooks for optional pagination checks. The runtime uses no LLM.

## Try it

Use Node 20+, Python 3.10+ and these commands from the repository root. The repo includes synthetic workbooks ready to use.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
npm test
npm run demo
npm run check -- fixtures/border.xlsx packs/monthly.yaml --inputs packs/year.json
```

The demo passes. The last command deliberately exits 1 and reports the missing double bottom border on the blank March total at D5. The amount beneath the whole-dollar format retains its pennies. Regenerate the synthetic files with `npm run fixtures`. These sample requirements are proposals for human review.

## Rule packs

Each XLSX pack has a version, named scopes, selectors and rules. The machine-readable grammar is in `packs/schema.json`. Each scope binds an explicit sheet and named rectangular A1 ranges. List a scope for each required department. The same rules run separately in each scope.

| Operator | Result |
| --- | --- |
| range | All positions in a scope range, including blanks |
| match | Cells matching one predicate in a source, subject to an exact or minimum count |
| offset | The cell a fixed distance up, down, left or right of each anchor |
| scan | First match along that direction inside a bounded range |
| span | Inclusive rectangle between two single-cell selectors, top-left to bottom-right |
| union | Distinct positions from the named selections |
| intersect | Product of the selected row indices and column indices within one scope |

Text comparisons trim and lowercase both operands. Ranges use local aliases declared in the pack. Workbook-defined names and discovery of repeating sections are future extensions. Use explicit bounds appropriate to the approved template. Missing required selectors fail dependent checks. A per-range limit of 250,000 cells keeps accidental whole-sheet selections manageable.

Cell checks cover kinds, allowed text values, formula presence, number-format codes, font, fill, alignment and each border edge. Rules assert only the named properties. Kinds and styles are independent checks so numeric-looking text cannot hide behind a formatting filter. Coverage compares nonblank headings as a multiset against an independent JSON input. The example uses 12 text month headings and YTD. Dates are exposed as ISO strings. Order checks compare the positions of individually resolved labels.

## Print review

Install LibreOffice with `soffice` on PATH. Run the print suite with `npm run test:print`. Pin the LibreOffice build and installed fonts in your delivery environment. The print adapter supports one visible sheet per workbook in this release. Use both the structural and print packs for the sample P&L.

```sh
mkdir -p review-output
npm run check -- fixtures/monthly.xlsx packs/print.yaml --pdf review-output/monthly.pdf
```

The adapter renders the original workbook with its actual print settings, counts pages and checks whether hidden rows, hidden columns or a narrowed print area exclude required cells. The first run on an otherwise valid file exits 1 with a review key. Open the PDF and compare the full required table against the workbook, including the rightmost period and final total. Record a successful human review in a trusted JSON file with the returned key as its property name and true as its value. Supply that file with `--review path/to/review.json` on a subsequent run. The key binds workbook bytes, pack bytes, selected cells and rendered pixels. Review files are local attestations; restrict who can write them in a production workflow. Any changed rendering requires a new review. Use a fresh output path for each PDF export.

Examples include a real two-page statement and a one-page print area that crops YTD. Both fail. Missing renderer support leaves the check unverified. Conditional formatting or row/column style inheritance also leaves style checks unverified in this release. Theme colours are represented by theme index and tint. Formula values rely on Excel's saved cache; recalculate before validating a workbook that depends on fresh results.

## Agent integration

Repository skills live under `.agents/skills`. Use `author-firmstyle-pack` to turn approved examples into rules. Use `check-firmstyle-workbook` to generate and repair work against an existing pack. The CLI writes JSON with the pack version, scope, rule, cell and observed discrepancy where applicable. Exit codes are 0 for pass, 1 for an incomplete or failed validation, and 2 for CLI, adapter or schema errors. Set FIRMSTYLE_PYTHON to choose a Python interpreter.

The sample packs cover Excel only. Accounting reconciliation and Word, slide and standalone PDF validation require separate implementations.
