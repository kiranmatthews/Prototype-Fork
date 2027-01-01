# Level-editor round-trip contract

The pencil and [Player camera](EDITOR_PLAYTEST.md) open the same editor.
On ordinary courses the simulation, controller and gameplay camera advance in
every view, including while an editor field has focus. The orbit and axis
views keep their own camera pose and use a temporary clear lens. Switching
the camera preserves the working copy, selection and undo history.

Opening, inspecting, changing views, exporting and closing without edits
leave the live `Level` in place and the saved source untouched. The editor
uses native raycast targets where possible. Legacy captures and complex
gesture previews may need a disposable proxy. Only borrowed, initially
hidden editor guides are toggled. Real crate art, checkpoints and instance
batches can carry a picking exclusion flag and must retain their visibility.
Isolated authoring sessions outside live play retain the older frozen
simulation and restore the original timer, lens, fog and message on exit.

Fast changes update authored data, collision and presentation together.
Save, TEST and switching courses validate the draft and write the browser
library. A rejected save keeps the draft and its history available. Undo
and redo can cross between in-place changes and whole-level transactions.
Closing a live editor never restarts the run just to show the edited world.

Data-backed levels promote their working copy only on a real commit. Hand-built
legacy courses contain bespoke systems that cannot be represented completely by
`CustomComponent`; their first committed change therefore creates a separate
`<name> edit` user level. The shipped course is never silently replaced by a
lossy capture. Undoing the first change back to the opening baseline removes
that new override/copy relationship and restores the pristine source entry.

Editor property getters must be pure. Runtime defaults are displayed without
being inserted into JSON; a concrete field is materialized only when the user
changes or transforms it. Pointer cancellation, Escape, window blur, and editor
exit roll back every live move/scale/resize gesture.

The level registry is part of the transaction. If a fork, paste, edit or history
operation would exceed the library count/byte limits, neither the current draft
nor its undo/redo stacks advance. A storage quota failure is different: the
validated session copy remains accepted and exportable, and the editor reports
that it is unsaved. Locked components are excluded from selection and protected
from indirect replacement or group rewiring.

The inspector and palette use exclusive docks below 720 pixels of viewport
width. The EDIT toggle reveals the canvas without changing the working level.
The active inspector pane scrolls independently while history, status and TEST
remain accessible. Non-editor side tools are hidden only while editing.

Pointer gestures belong to one pointer ID. A second touch cancels a geometry
preview before handing camera control to OrbitControls; foreign pen/mouse
contacts cannot mutate or commit it. Capture loss, blur, resize, view changes,
framing and keyboard nudges terminate old gestures before applying new work.
Synthetic pointer behavior is tested in Node and a real browser DOM harness;
physical-device coverage is reported separately.

Committed rebuilds borrow only the immutable snapshot just accepted by the
registry. Uncommitted preview builds continue to read the mutable working copy.
The public normalization API still returns an isolated editable copy. Prepared
changes cannot be forged, reused after intervening edits, or accepted at stale
library capacity. Support-bearing edits additionally build disposable geometry
before acceptance so exact ray-work rejection cannot leave saved data diverged
from the visible course.

Non-uniform group transforms use the runtime's own component axes. Procedural
wood paths mirror the runtime's linear/Catmull-Rom tangents, banked frames, arc
sampling density, and sample cap when scaling widths and plank/support spacing.

Surface appearance travels with authored geometry: captured shoreline meshes
retain the trusted sand material, untextured native surfaces stay untextured,
and implemented surface types retain editable emission. Native captures carry
resolved atmosphere settings so a new user ID preserves the playable view.
Environment overrides apply after sky/map/jungle defaults; the editor still
uses its temporary clear inspection view.

Motion transforms preserve time as well as spatial extent. A group quarter-turn
rotates signed default/explicit travel axes for moving platforms, rails and rope
ferries. Independent rope swing/ferry clocks and natural length-dependent swing
speed survive capture. Collider movement, grind points and rider release
velocities are compared through actual runtime updates.

Repeated real-browser rebuilds are measured separately from headless tests; see
[the browser performance report](EDITOR_BROWSER_PERFORMANCE.md). The ocean's
shader samplers refer directly to owned textures so disposing a rebuilt level
releases the GPU allocations that were actually rendered.

Thorn rotation and scaling use the same component-local axes as their visible
geometry. A selected thorn and pit remain separate owners transformed together;
no extra lethal volume is inferred from the warning artwork. Sparse defaults,
optional variation seeds, base-anchored height handles and paired undo/redo are
covered by the editor UX and actual geometry tests. Retired cars and their route
metadata are removed by migration before any build or re-export.

### Traversal in a live edit

The work palette, Add object and Skydive use the same gameplay presets.
The file keeps native components, including a loop's generated mesh,
a plank's bridge endpoints, the timing cues on a moving deck and a
crate's tide ID. A path edit uses world points and replaces the route
in one transaction. A structural edit matches unchanged owners across
the rebuild, including the player's climbing surface, grind rail,
moving support, pressure fields, charges and their checkpoint records.
An inserted charge starts armed even if its new index used to be spent.
A hard restart clears that progress.

The board pickup, repeating vertical space and mined ground belong to
the course. Search ADD to reach their Project controls. Wiring uses a
stable minefield ID. A field with links cannot be removed. Safe zones,
plates and lamps use world coordinates and move with their parent.
The minefield guides are visual aids. For controls and example calls
see [Mined ground](EDITOR_PLAYTEST.md#mined-ground).

A [switch platform](EDITOR_PLAYTEST.md#switches-and-outline-platforms)
is a native outlined mesh. Its group links, dimensions and contact
settings survive export. A used switch stays active across a live
rebuild and reveals new targets connected to it. The checkpoint stores
the switches for that run. Reloading the course starts them unused.
The work view draws the same links that Skydive reports and the game
evaluates. Groups marked `editorOnly` never connect a switch.

## Choosing a regression check

Community creators will use this editor after the game reaches gold master.
For an editor change, try a user level through the affected operation. Check
that a save survives reload and that a rejected change leaves the previous
level usable. Use the smallest matching test, for example
`node tools/test-editor-transactions.mjs` for an edit or undo change.

`npm run check:editor-traversal` compares live placement with the native
component list and tests the resulting geometry with the player. Scenery
has its own library. The campaign owns the map table. The old `pipe`,
`outline` and faceted `rock` records stay readable for existing levels.
`npm run check:editor-traversal-browser -- <url>` exercises the two
placement menus and Skydive together, then exports the course, imports
the file and reopens the edited copy.
`npm run check:editor-goals-browser -- <url>` switches between crystal
objectives, tests a two-run boulder chase, a kite pickup and a downhill
lane with all three traffic types. It verifies that a new skatepark and
its source reopen independently with their own goals and trial objects.
`npm run check:editor-rides-browser -- <url>` uses a virtual gamepad
to walk from sticky ground onto a rope ladder, climb to a landing,
jump to a swing and skate a loop from a standing start. It also checks
live edits while the player holds a rope or rides the loop.
`npm run check:editor-native-copies-browser -- <url>` places a rope
ladder in Jungle and Beachfront. It compares live wall boxes, plant and
ride flags, invisible barriers and rail paths before the edit, after
the first save and after undo. The full hand-built levels can take
several minutes to load. `EDITOR_READY_TIMEOUT_MS` sets the wait for
a playable rider in the editor browser checks.

For a browser check, pass the running game URL to
`node tools/test-editor-compatibility-browser.mjs <url> --level=flats`.
Repeat `--level=<id>` to inspect more built-ins. The default is Flats & Pipes.
Use `--production` on a preview build to skip the dev-only pointer page.

The broader suites are available for changes that span several systems.
`npm run check:editor-security` covers untrusted data and editor behaviour.
`npm run check:editor-roundtrip` exercises gameplay, storage, migration,
capture, transforms and materials across source and starter fixtures in both
render modes. Its frozen pack is a compatibility fixture. Current layouts
come from `src/levels/`. For the shared `test` ID, the audit compares
Uga Ambush patrols with the current course and checks their homes through
repeated resets. The old Test Course in the frozen pack retains the checks
for misplaced enemies and sentry projectiles.

**The Last Straw** uses a 34 km kite tow. Its two-point Hank encounter
can import and export a straight run up to 40 km when it has no scripted
events. All other kite routes retain the 20 km limit. The editor security
tests reopen the built-in course and reject oversized and scripted variants.

`check:editor-capture` is the deliberately strict audit of legacy hand-built
conversion fidelity. Those courses are protected by the automatic-copy
rule. The regular round trip independently checks Jungle and Beachfront
wall bounds, visibility, wall rides, wall plants, rail paths, foundations
and support.

The current-component checks exercise real inspector callbacks, loop and bridge
geometry, fitted asset transforms and thin dimensions. Runtime integration
checks cover Cup events, no-op sessions, unavailable storage and scenery views.
Both run as part of `check:editor-security`. The browser compatibility harness
also checks import, transform/history, supported play, checkpoint, pit respawn
and finish behavior, with a full-render editor pass.
