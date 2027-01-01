# Debug menu names and order

Press **M** to show the debug tabs and choose **MENU** to play or edit a level.
If you choose several destinations during loading, the last choice opens when
loading ends. You can press **M** during startup.

The numbered courses follow the [Island Map](../CAMPAIGN_ISLANDS.md).
Keys **1–9** open those courses. Each authored bonus sits immediately below
its course with the same number and the course name plus **Bonus**. Some
layouts download on first use. The order stays the same after loading.

Practice levels, tools and user-created levels come next. The final rows
are earlier courses and their bonuses, labelled **-old version**. These
rows are unnumbered and play outside campaign progression. A saved override
of a retired built-in stays out of the picker. A user-created copy with its
own ID remains editable.

The live list comes from [the picker](../../src/debugLevelMenu.ts),
[the registry](../../src/builtinLevels.ts) and [current versions](../../src/courseVersions.ts).
The JSON reports in this directory record earlier reviews. Use the live
list for current IDs, names and ordering.

Use `node tools/test-debug-shortcuts.mjs` for keyboard and gamepad changes.
For registry changes, `node tools/test-level-retirement.mjs` checks saved
copies and bonus placement. Confirm the affected destination in the browser.
