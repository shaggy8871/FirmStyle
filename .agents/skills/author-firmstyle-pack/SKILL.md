---
name: author-firmstyle-pack
description: Translate a firm's approved Excel examples into versioned FirmStyle rules and acceptance tests.
---
Read packs/monthly.yaml and packs/schema.json. For each requirement, identify the intended scope, anchor, expected result and failure location. Show the reviewer a passing specimen, one isolated defect and a layout change that should still pass. Include absent and ambiguous anchors, blank totals and missing periods when applicable.

Record the reviewer's verdicts. Make rules reference named selectors. Use offset for a physical neighbour, scan for a bounded search and intersect for semantic row and column membership. Derive expected periods from the reporting brief. Give each department its own scope. Label synthetic examples as proposals until reviewed.

Add the regression to tests and run node --test tests/*.test.js. For pagination also run node --test tests/print.integration.js. Version the changed pack and preserve prior approvals through Git history. Human approval determines when a draft becomes an approved pack.
