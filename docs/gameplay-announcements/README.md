# Gameplay announcements and loop finish policy

The 28 October 2026 UTC change removes loop-based exit requirements globally.
A loop completion produces no title or unlock announcement. Old imported loop
flags are discarded, while physical riding and competition loop scoring remain.

Only explicit debug actions can request the shared announcement plate while
**M / Show Debug Menus** is visible. Cup out-of-bounds returns stay silent
with debug shown or hidden. Competition and race countdowns share the corner
clock HUD. Closing debug clears the active notice, timer and saved snapshots.

`tools/test-gameplay-announcements-browser.mjs` drives Chrome at native
1600×1000 by default. It checks a real checkpoint skip, both debug states on
a missed Cup landing, the two start clocks, legacy loop import and editor
controls, and an ordinary finish with zero loops. The captures below record
the original October pass.

- [Lite report](lite.json) and [packaged full-render report](full.json): empty error consoles, hidden announcements, explicit Canvas rejection, debug-only rendering, immediate clearing, no queued replay, working Pause and normal results.
- [Normal play](normal-play.png): clear view after disabling debug.
- [Debug-only notice](debug-only.png): diagnostic style enabled deliberately.
- [Ordinary results](ordinary-results.png): finish accepted with zero completed loops. This fixture begins on the final supported deck and tests admission, not a full traversal.

The separate native loop regression verifies a real complete turn without any
announcement, gravity/pressure failure and retry, and legacy save migration.
The existing Skystream traversal still reaches all three loops, four gaps, seven
checkpoints and 67 main-course boxes without bails or deaths.

The old performance lifecycle JSON files point here for current finish behavior;
their other historical measurements have not been rerun or rewritten.
