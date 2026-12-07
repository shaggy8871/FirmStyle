---
name: check-firmstyle-workbook
description: Validate an agent-generated Excel workbook against an approved FirmStyle pack and repair reported defects.
---
Read the approved pack and reporting inputs before generation. Apply required formats to the intended positions, including blank totals. Preserve numeric values and formulas when repairing display formats.

Run node dist/firmstyle.mjs --workbook WORKBOOK --rules PACK --inputs INPUTS against the saved file. For print packs supply the existing worksheet export with --printed-pdf and inspect the report. Fix missing or ambiguous anchors first. Use reported rule IDs, sheets and cells to repair the workbook. Reopen and rerun after saving. Preserve the approved rules and fixtures during repair.

Report readiness only after every applicable pack exits 0. Exit 1 identifies failures, blocked or unverified checks. Exit 2 identifies invalid inputs or configuration. For a pending visibility check, give the reviewer the exported PDF and the review key. Only record approval following explicit human review of that rendering.
