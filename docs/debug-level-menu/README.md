# Debug menu names and order

Press **M** to show the debug tabs and choose **MENU** to play or edit a level.
If you choose several destinations during loading, the last choice opens when
loading ends. You can press **M** during startup.

The picker follows the campaign order. Keys **1–9** open the corresponding
numbered parent courses. An authored bonus uses its parent's number and
current name plus **Bonus**. When a course has an independently editable
greybox, its copy appears after the course and its bonus follows the original
bonus. Selecting a greybox downloads that copy on demand.

Practice levels, tools and user-created levels stay unnumbered. A saved
override of a retired built-in stays out of the picker. A user-created copy
with its own ID remains editable.

The live list comes from [the picker](../../src/debugLevelMenu.ts),
[the registry](../../src/builtinLevels.ts) and [greybox definitions](../../src/greyboxLevels.ts).
The JSON reports in this directory record earlier reviews. Use the live
list for current IDs, names and ordering.

Use `node tools/test-debug-shortcuts.mjs` for keyboard and gamepad changes.
For registry changes, `node tools/test-level-retirement.mjs` checks saved
copies and bonus placement. Confirm the affected destination in the browser.
