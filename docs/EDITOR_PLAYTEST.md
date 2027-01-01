# Edit while playing

Open **Level editor** with the pencil on an ordinary course. The player
keeps moving and jumping with the controller even when a field has focus.
Use **Player camera** beside **X**, **Y**, **Z** and **3D** to follow the
rider with the level's normal gameplay camera. Press it again to return to
your work view. The same selection, tools, undo history and run stay active.
**TEST** saves and closes the tools while you keep playing.

**MENU → Level editor · Player camera**, **R3** and the existing
`/?playtest&level=wallplant-lab&tool=editor&section=playtest` link open
that same editor directly on the rider. The pencil starts in the work view.

## Point, place and change

- **Point** at the game with a mouse. The ring shows the cursor and the number
  of the piece under it. Click to hold that selection as the camera moves.
  **R3** picks a piece ahead or the rider's support. While hanging or grinding
  it picks the support. In a normal game, show the developer controls with **M**
  first. **Find component during play** accepts names, types, numbers,
  `pointer`, `here` and `ahead`. Press Enter to take the nearest match.
- **ADD → Find a piece** also searches Project tools. For a board pickup,
  kite tow, downhill road, chase, mined ground or vertical wrap, follow the arrow to
  the corresponding section. These settings belong to the course and stay
  out of the layers list. Under **PROJECT**, expand **Traversal, hazards & environment**
  and use **Jump to section** to reach any of these controls.
- **Add object** starts a stationary, collision-free preview near the rider.
  Choose a kind. Click a surface in the game, use **At pointer** or **Near
  rider**, or type X, Y and Z. Grid snapping rounds suggested X and Z to half
  metres. **Place** adds the object to the running course. **Cancel** or Escape
  discards the preview. It never enters the saved level or history by itself.
- **Edit** the numbered selection using its fields. In 3D and axis views
  drag pieces and handles as usual. In Player camera, clicking selects
  without moving the shot. Shift-click in a work view to select several
  independent crates and change **Crate kind** together. Press **F** to frame a selected object in a work view. Type a value and press
  Enter, or drag a field vertically and release. **Undo** and **Redo** work
  during play. With focus outside a field, Ctrl/Cmd+Z undoes and
  Ctrl/Cmd+Shift+Z redoes. **M** hides the panel and keeps the draft and history.
- **Save level** validates the course and writes the local browser library.
  Closing the inspector or switching courses also saves applied edits.
  Save before refreshing. Refreshing an ordinary playtest reopens visible
  tools on the saved course, including Player camera if it was selected.
  Hidden tools stay hidden. An explicit tool link opens its requested view.
  Validation can briefly stall a large course.
  Rejected changes remain open for undo. **Session only** means browser storage
  failed. Retry Save or export from **PROJECT** before reloading.

## Skydive

**Use `window.__game.editorApi` first** in the game tab for every supported
operation. The API works with the tools hidden. Keep the current view unless
the player asks to switch. Read `window.__game.editorApi.help()` for the
installed version, targets, placement and verification. The
[platform controls](#platform-controls-for-skydive) extend version 2.
Check `editor.help().platforms` for support on the current build. Check
the build stamp and the active course before editing. For traversal pieces,
check [`editor.help().elements`](#climbing-surfaces-and-skate-lines).
For operations outside the API, use the labeled controls in
`#level-editor-inspector[data-playtest]`. Numeric inputs have
`data-property` attributes matching their API keys.

Read `context()` when the player indicates a target. It leaves the selection
alone. For “this”, use the live mouse hit or a held selection. The player's
support, the piece ahead and nearby candidates can resolve a request when
the mouse is elsewhere. If the target is ambiguous, show the candidate with
`await editor.inspect("pointer", true)` and confirm its number, or ask for a
click. Pass the chosen number and course ID back to keep the target stable
during movement.

```js
const editor = window.__game.editorApi
const view = await editor.context()
console.log(view.course, view.level, view.view)
const hit = view.pointer
if (hit?.overCanvas && hit.editable) {
  await editor.edit({ y: "+=0.25" }, hit.index, view.level)
}
```

For “here”, preview immediately to pin the indicated spot. A later
`create()` accepts that preview even if the player or mouse has moved.

```js
const draft = await editor.preview({ type: "crate", at: "pointer" }, view.level)
console.log(draft.preview.position)
const placed = await editor.create(undefined, draft.level)
await editor.edit({ x: "-=0.5" }, placed.index, placed.level)
```

The camera can move while you clarify a request. To reuse the original
surface point, take `const [x, y, z] = hit.point` from the earlier snapshot
if it has a hit and pass `{ type: "crate", x, y, z }`. Using `at: "pointer"`
reads the pointer at call time. Moving onto the controls retains the last
game hit and sets `overCanvas` to false.

When the location is unambiguous, create in one call with
`await editor.create({ type: "crate", kind: "wood", at: "near" }, view.level)`.
Use `at: "rider"` for the rider's X/Z, or give explicit world coordinates
such as `{ type: "crate", kind: "nitro", x: 0, y: 0.5, z: 3 }`. Explosives
become active immediately, including directly under the rider.

To change a stack in one undo step, check the course and review the matches
before submitting the IDs. Numbers are local to each course. For example,
the same index can refer to a gallery crate in a bonus room and scenery in
its parent. Avoid inferring the active level from the menu row alone.

```js
const matches = await editor.nearby("crate", 100)
console.table(matches.pieces)
// Use the indices the player confirmed, in the order they were selected.
const change = await editor.edit({ kind: "tnt" }, confirmedIndices, matches.level)
await new Promise(requestAnimationFrame)
console.table((await editor.context()).selectedPieces)
const result = await editor.save()
console.log(result.saved, result.storageHealthy)
```

| Method | Result |
| --- | --- |
| `editor.help()` | API version, guidance, methods and supported fields. |
| `await editor.context()` | Held selection, pointer, camera, rider, support, ahead, neighboring pieces and current preview. |
| `await editor.view(view)` | Reveal the same editor in `"player"`, `"3d"`, `"x"`, `"y"` or `"z"` without restarting. |
| `await editor.pointer()` | Current cursor in viewport CSS pixels, the last game-canvas hit and its piece, or null before any pointer input. |
| `await editor.inspect(target?, reveal = false)` | Select a target or ordered array of indices, read the held selection or get an initial suggestion. Pass true to show the panel. |
| `await editor.nearby(search = "", limit = 12)` | Up to 100 editable matches ordered by distance in play. Each includes an index and projected `screen` centre, or null outside the view. A centre can be occluded. |
| `await editor.duplicate(indices, [dx, dy, dz], expectedLevel)` | [Copy a piece or assembly](#copy-or-remove-a-crossing) in world metres. Read the returned `selection` for the new indices. |
| `await editor.remove(indices, expectedLevel)` | Remove the specified pieces in one undo step. Recheck indices before a subsequent edit. |
| `await editor.group(indices, expectedLevel?)` | Group two or more unlocked pieces. To nest an existing group, include all its `groupIndices`. |
| `await editor.ungroup(indices, expectedLevel?)` | Dissolve one outer group level. Include every member of each group. |
| `await editor.preview(spec, expectedLevel?)` | Show a temporary preview without committing. |
| `await editor.create(spec?, expectedLevel?)` | Add and select a piece, or place the current preview when spec is omitted. |
| `await editor.cancelPreview()` | Remove the preview. |
| `await editor.editCourse(values, expectedLevel?)` | Change spawn, traversal, the exit goal or follow camera in one undo step. Keeps the component selection. |
| `await editor.railForks(expectedLevel?)` | Read a copy of the [rail forks](#rail-forks) and their shared camera line, or `null`. |
| `await editor.editRailFork(change, expectedLevel?)` | Bind alternate paths to real grind rails, change the split and merge, or unlink one fork. |
| `await editor.downhill(expectedLevel?)` | Read a copy of the downhill road rules, traffic and free skate areas, or `null`. |
| `await editor.editDownhill(change, expectedLevel?)` | Set up a [downhill road](#downhill-roads-and-traffic), change traffic or return to ordinary steering. |
| `await editor.kite(expectedLevel?)` | Read the route, `{straight:true}` for a straight tow, or `null` for no kite. |
| `await editor.editKite(change, expectedLevel?)` | Add, change or remove a [kite tow](#kite-tow) in one undo step. |
| `await editor.chase(expectedLevel?)` | Read a copy of the course's pursuit route and staging, or `null`. |
| `await editor.editChase(change, expectedLevel?)` | Create or patch the pursuit, or use `{remove:true}` alone. |
| `await editor.copyAsPark(expectedLevel)` | Save the course and open a separate skatepark. Requires the source ID. Read the returned `level` before editing. |
| `await editor.minefields(expectedLevel?)` | Read an independent copy of the course's [mined ground](#mined-ground). |
| `await editor.editMinefield(change, expectedLevel?)` | Create, update or remove one field. Returns the current selection and `minefieldId`. |
| `await editor.editPath(path, target = "selected", expectedLevel?)` | Reshape one route or outline. Read `path` from the selection first. |
| `await editor.edit(values, target = "selected", expectedLevel?)` | Set numbers, switches and travel axis together. With an array, pass one action alone using `{ kind }` for crates, `{ convertTo }` or `{ sequence }`. |
| `await editor.convert(type, target = "selected", expectedLevel?)` | Convert one block or an ordered array of blocks. See `options.convertTo` for compatible presets. |
| `await editor.sequence(mode, indices = "selected", expectedLevel?)` | Set one clock for two or more pieces. See `options.sequence` for compatible modes. |
| `await editor.undo()`, `await editor.redo()` | Restore a transform, type change, placement or structural edit in the current session. |
| `await editor.save()` | Validate and save. Check `saved` and `storageHealthy`. |
| `editor.close()` | Save and close. Returns false on rejection. |

### Copy or remove a crossing

Select the pieces together. **Duplicate** offsets them 3 m on X and Z.
Skydive can specify any non-zero offset, including a change in height.
Pass the current level ID and a single component index or list of indices.
Include every member of each group. Inspect `groupIndices` first.

```js
const editor = window.__game.editorApi
const {level, selection} = await editor.context()
const copy = await editor.duplicate(selection, [8, 2, 0], level)
await new Promise(requestAnimationFrame)
console.table(copy.selection)
```

A copied yellow switch and its grouped targets get a separate circuit.
Copy a pool together with its floating crates for a separate tide.
A return portal takes its destination with it. Unique pieces, such as
the finish gate, stay in place and prevent the whole duplication.

Use `await editor.remove(copy.selection, copy.level)` to remove that copy
while its indices are current. This rejects a partial group, a locked
piece, a gate, clock or map, the last required goal, or a rail still used
by a fork. Use `await editor.undo()` to recover the entire deletion.

### Targets and status

- Targets are a component index, `"selected"`, `"pointer"`, `"here"` for the
  actual support, `"ahead"` along the rider's heading, or `{ x, y }` in viewport
  CSS pixels. The pointer's `x` and `y` are the latest cursor coordinates.
  `overCanvas` distinguishes a live aim from a pointer over the controls.
  `canvas` retains the last game coordinates. `point` and `normal` describe
  the surface in world space. A miss gives `point: null` and `index: -1`.
  A pointer placement with no hit rejects. It never falls back to the rider.
- The response includes the level ID (`level`), `course` name, `view`,
  `selection` IDs, primary `index`, `name`, `type`, `kind`, `preset`, authored `position`,
  live `bounds`, `fields`, `aliases`, `options`, `canUndo` and `canRedo`. For a
  group, `selectedPieces` gives each member's type, coordinates, draw status
  and `timing` for movers, vanishing pads and retracting steps.
  The rider's `position`, `heading`, `state` and `grounded` describe that instant.
  An unsupported contact can have a `support.reason`. Use `expectedLevel` to
  reject a course change. Invalid targets, fields and numbers reject.
- `applied` reports a selection in the running course. `renderState` starts
  at `pending` after an edit. Read `context()` after a gameplay frame.
  `rendered` means the visible shell, mesh or instance batch was submitted
  by the world pass in the active camera frustum. Later effects passes are
  ignored. It cannot rule out occlusion by other scenery. Other states are
  `off screen`, `not drawn`, `broken` and `none` (no tracked draw).
  `pending` reports changes awaiting a save. `saved` requires a healthy
  browser write and no pending changes. `preview.applied` is always false.

### Platform controls for Skydive

Use `const editor = window.__game.editorApi`. Inspect the chosen piece or
list first. Use the returned `level` and indices for the write. A single
piece's `fields` contains editable numbers, switches and the current travel
axis when it can change. Switches take JSON booleans. `aliases` maps short
input names to the original v2 keys. For example, a conveyor accepts
`speed` and reports its value under `fields["speedM/s"]`. Use one name per
field in a call.

| Setting | Behavior |
| --- | --- |
| `axis` | Choose from `options.axis`. Movers use `x`, `y` or `z`. Belts use `x` or `z`. |
| `orbit` | Enables the two radii perpendicular to the travel axis. For Y, set `radiusX` and `radiusZ`. Disabling an orbit makes a negative speed positive. |
| `reverseTravel`, `lit` | Reverse the straight part of a mover's path or toggle its brazier. |
| `pickupLift` | Toggle split pickup panels on an eligible vertical lift. `pickupPanels` is an alias. Set `pickupFloorY` to the waiting floor. Disable the panels to change the route. |
| `walkableTop` | Toggle landing support on a visible, solid wall or bendy wall. Walls also expose `invisible`. Bendy walls expose `solid`. |
| `invisible` | Keep the contact volume while hiding the art in play. Available on blocks, ramps, pits, walls, rails and eligible meshes. |
| `fullWallContact` | Use on a hidden wall or block behind scenery. Its sides accept wall plants and stop falls from rails like the visible geometry. Invisible lane guides leave this off. |
| `containment`, `glide` | On a wall, `containment` prevents wallrides. On a bendy wall it creates a course boundary. Enable `glide` there to keep speed when approaching at an angle. |
| `chutes` | Toggle crate movement on a conveyor. |
| `customLitShare` | Enable `litShare` on a vanishing pad. Set false to resume the ordinary turn length. |
| `autoSlide` | Set true to follow half a turn on a retracting step. Setting `slide` explicitly chooses a fixed duration. |

Combine switches and the numbers they reveal in one undo step. For
example, given a confirmed mover index, change its route without showing
the inspector or switching cameras.

```js
const mover = await editor.inspect(moverIndex)
await editor.edit({
  axis: "y", orbit: true, radiusX: 6, radiusZ: 3, travel: 0, speed: -0.5
}, mover.index, mover.level)
await new Promise(requestAnimationFrame)
console.log((await editor.context()).fields)
```

For group actions, supply distinct, unlocked indices in route order.
The **first** sets the clock. The **last** is the primary selection.
Conversion preserves the size, top elevation, yaw, name and group of
compatible blocks. One incompatible member rejects the whole action.

```js
const blocks = await editor.inspect(confirmedIndices)
if (blocks.options.convertTo.includes("slotstep")) {
  const steps = await editor.convert("slotstep", blocks.selection, blocks.level)
  if (steps.options.sequence.includes("takeTurns")) {
    await editor.sequence("takeTurns", steps.selection, steps.level)
    await new Promise(requestAnimationFrame)
    console.table((await editor.context()).selectedPieces.map(p => p.timing))
  }
}
const saved = await editor.save()
console.log(saved.saved, saved.storageHealthy)
```

- `syncTravel` copies speed and phase from the first mover. `spacePhases`
  spaces the starts evenly around one trip. Routes and spins are preserved.
- `inSync` shares the first timed piece's cycle, phase, turn count and turn.
  `takeTurns` assigns consecutive turns to two through eight pieces. Mix
  vanishing pads and retracting steps in either mode. Both reset custom lit
  shares and slide durations.

### Exit goals and beginner rules

Open **PROJECT → Jump to section → Course goal** on a course with a finish gate.
Skydive can read `state.courseOptions.objective` for the available choices
and pass one to `editCourse`, for example
`await editor.editCourse({objective: "archive", gentle: true}, level)`.

| Choose | API value | How it plays |
| --- | --- | --- |
| Standard | `standard` | Adding a crystal moves the single crystal. |
| Open practice | `archive` | Place multiple crystals and leave the exit open. |
| All crystals | `challenge` | The exit opens when the player collects every crystal. Place at least one first. |
| All park tokens | `tokens` | In a skatepark, each placed Wumpa marker becomes a token. Collect them all to open the exit. |

For a multi-crystal route, choose **Open practice**, place the crystals,
then choose **All crystals**. Change the goal before deleting the last
required pickup. To return to **Standard**, leave at most one crystal.
The editor keeps the extra pickups until you choose which to remove.

**Copy as skatepark** saves the course and opens a separate park.
Parks omit trial clocks, combo orbs and arrival pads. The original keeps
them. If `state.courseOptions.copyAsPark` is true and the author wants a
new park, call `const park = await editor.copyAsPark(state.level)`.
Use `park.level` for subsequent edits. The new course has its own history.

**Traversal → Beginner rules** (`gentle`) enables free retries and easier
encounters. The trial clock and the box gem are inactive. Disable this
option to get the course's clock back.

**Medal times** are seconds, from 0.01 to 86,400. Try
`await editor.editCourse({goldTime:36, silverTime:45, bronzeTime:53}, level)`.
A change to one target moves neighbouring times as needed. Supplying
conflicting targets in one call rejects the whole edit. Use
`{customMedals:false}` to restore the defaults. The same method takes
`sky` from `courseOptions.sky` and the switches `gasTorches`, `keepPlayFog`
and `jungleAtmosphere`.

### Climbing, surfaces and skate lines

Under **PROJECT → Jump to section → Traversal**, set **Start on board** for a
skating line. It takes effect on a fresh start. **Arrival pad at spawn**
puts a warp pad on supported ground at the start of a course with a finish
gate. Custom courses start with it off. Campaign courses use it by default.
The pad raises the player's starting position without moving the spawn marker.
Automatic ledge grabs and
wall plants are separate switches. Turn on ledge grabs for the course
and use **Allow ledge grabs** on individual blocks. Ledge assist ranges
from 0 to 1. Existing parks keep their mounted start by default.

For a route that starts on foot, put a **Board pickup** on a supported
floor. Click **Add board at focus** in the work view or **Add board at
rider** while playing. Each course has one board. Move it with the three
position fields, then restart to try collecting it. A mounted start and
board checkpoints wait until the player reaches the light. A regular death
keeps the board. Removing the pickup restores the previous start setting.
Skydive can place it with
`await editor.editCourse({boardX: 0, boardY: 0, boardZ: -12}, level)`.
Use all three coordinates to add it, one or more to move it, and
`{boardPickup: false}` to remove it.

Skydive can read `(await editor.context()).courseSettings` and use
`await editor.editCourse({startOnBoard: true, wallPlants: false}, level)`.
The other switches are `startWarpPad`, `ledgeGrabs`, `allBalanceCrates` and
`perfectGrindBoost`. Turn off **Bail on huge spring drops** with
`{hugeDropBail: false}` to allow a long flight off a trampoline. Ordinary
drops keep their usual landing rules. The pad is unavailable in hubs, bonuses, boss fights
and skateparks. A duplicate or export keeps the arrival pad even after the
course gets a new ID.
The numeric keys are `spawnX`, `spawnY`, `spawnZ`, `killY`, `ledgeAssist`
and `fallRecoveryDrop`. Spawn coordinates refer to the rider's feet.
Changing the spawn keeps the current rider in place. On a tall course,
**End void falls** can end a fall early when there is no reachable landing
below the rider. Set 8–120 metres from the highest point of the jump.
Set the API value to 0 or switch the option off to keep just the normal kill plane.

Use **Find a piece** in ADD or choose a group under **Add object**. Pick a
surface to place a preview. Its hint tells you where the native origin sits.
You can also enter that origin directly. Click the named shortcut at the top
of the inspector to jump to a piece's settings. Work views show cyan guides.

| Activity | Placement keys | How to line it up |
| --- | --- | --- |
| Climb | `ladder`, `ropeladder`, `rigging` | Click the lower floor. XYZ is the top centre. The arrow points toward the approach. Put the landing immediately behind the top rung. Drag the bottom rung to change length. Set the net's width for sideways traversal. |
| Swing | `ropeswing`, `ferryRope`, `pendulum` | XYZ is the pivot. Yaw rotates the swing plane. The dashed arcs show reach at the anchor stops. Leave enough clearance under the chain for the lethal ball. |
| Cross a gap | `rope`, `suspensionBridge` | A grind rope starts at post height and sags under load. Its break timer applies during grinds. A suspended deck aligns its top with the clicked bank. Both span local Z at yaw 0. |
| Set traction | `sticky`, `slowFloor`, `ice` | XYZ is the block centre. On an existing solid platform or ordinary solid mesh, choose **Floor type**. Sticky goo adds the sticking gait and trails. Slow ground only limits pace. Ice exposes grip and downhill slide. |
| Build stairs | `raisedStep` | Click the base of each step. Stack another on the first landing to rise 2.3 m per step. The cyan guide shows how far solid sides extend below the visible block. |
| Duck or swim | `crawlRoof`, `water`, `tidalPool` | Click a floor to leave a 1.7 m crawling gap. Water starts at the waterline and extends down by its swimming depth. Leave space underneath it and provide banks to exit. |
| Wire a bridge | `switchCrate`, `switchPlatform`, `nitroSwitch` | Place a switch at its base and an outline platform at its centre. The yellow switch controls outlines. The green switch detonates Nitro. |
| Ride downhill | [Downhill road](#downhill-roads-and-traffic) in Project | Set the steering line at surface height. Add carts, rockfalls, road cones and free skate areas along it. |
| Fly a gap | [Kite tow](#kite-tow) in Project | Choose the pickup and release on a route and set which sections lift the rider. |
| Build a track | `terrain`, `woodpath` | XYZ is the start of the path. Double-click to move its nodes. Adjust berms, supports, scaffolding or side rails in the inspector. |
| Loop | `loop`, `sideLoop`, `wallLoop` | XYZ is the entry at floor height. Follow the direction arrows. Double-click to drag radius, width or exit offset. The offset runs across an upright loop and vertically on a banked wall loop. |
| Curve resolution | Set `arcSteps` on a vert ramp | Use 8–48 segments. The default is 24 in a skatepark and 8 elsewhere. |
| Skate vert | `quarterpipe`, `halfpipe`, `sidePipe`, `liftPipe`, `bowlCorner`, `bowl` | XYZ is floor height, at mid-travel for a lifting pipe. Click the low stop for that preset. Use the drawn spine for a curved run or bowl. |
| Grind | `rail`, `movingRail`, `floatingRail`, `turningRail`, `trickrail`, `trickgate` | Place the rail centre at grind height. Use yaw to point a straight rail and the travel axis for motion. A floating log travels downstream and sinks as it cycles. |
| Guide the route | `zone`, `sideZone`, `camnode`, `returnportal` | A zone covers its footprint. Choose E or W for a side-on line. Camera nodes link in course order. A return portal has a separate destination. |
| Taper a wall | `slopedWall` | Click the first foot and set the height at each end. Set one end to zero for a triangle. The top follows the taper. Turn off **Independent end heights** to make a bendy wall. |
| Set a fall penalty | `deathFloor`, `deepWater`, `lava`, `returnFloor` | Click to place a lethal or safe return floor 3 cm above the surface. An explicit Y sets its exact height. Leave space under a drowning or burning pool. A safe return floor ends the combo without a death. Check **Choose the return spot** and set the destination on safe ground. |
| Break through | `glass`, `breakableSign` | Place the base on the floor. Set width, height and yaw. The player can shatter the panel from either side. Broken pieces stay broken through unrelated edits until the run restarts. |
| Contain the route | `coastwall`, `metalBlock` | The continuous safety wall starts at its first point and stays invisible during play. Double-click to shape it. A steel block stands on its base and uses the native crate dimensions. |
| Set a challenge | `grindosaurus`, `enemy`, `bolt`, `thorn` | The Grindosaurus has a rideable spine and a lethal body. The lightning marker sits at impact. Thorns are visual. Place a smaller pit inside to make a lethal core. |
| Open a floor | Select a modular roofed temple or a fitted Hollowwake bore | Toggle `openFloor` to omit the temple base and steps or leave the tunnel floor open. Provide separate ground wherever the player should land. |
| Hide a secret | `colouredgem`, `bonusplatform` | Click the floor. The game remembers gem discoveries by course and colour. A course has one bonus entrance. Position the return point on safe ground. |
| Trip a board | `boardTrip` | The arrow marks the direction of the crossing. Riding, jumping or grinding through it in that direction ejects the board. Walking or crossing back is safe. Turn off **One-way board trip** to use a ragdoll volume. |
| Add hazards and rewards | `pit`, `crusher`, `stone`, `firetiki`, `torch`, `tumblezone`, `wumpa`, `crystal`, `comboorb`, `clock`, `gate`, `checkpoint` | Read each placement hint for its pivot. Leave a hole above a death pit. Placing another finish gate or clock moves the existing one. A checkpoint can respawn the rider on a board. |

For a side loop, put a **Side-scrolling zone** over the approach, both feet
and the run-out. For example, place the zone at Z = 0 and the loop at Z = −1.6
with yaw −90° and exit offset 3.2 m. Its entry and exit then straddle the line.
Yaw 90° enters west. Keep the offset magnitude larger than the width. The
editor separates overlapping lanes when you change the profile or dimensions.
Leave a clear board run-up and a landing at the exit. A speed pad can provide
the approach speed. The normal gravity and contact rules still apply.

**Try a loop from a standing start.** In a new skate course, put the
vertical loop at the origin with yaw 0°. Make a 6 m wide approach with
its top at Y = 0, from Z = 20 to Z = 0. Spawn on the board at
`[0, 0.06, 16]`. Put a speed pad at `[0, 0.055, 7]`, just above the deck.
Centre a 6 × 1 × 36 m landing platform at `[7, -0.5, -17]` to catch the
default exit. Hold forward from spawn through the turn. For the banked
wall loop, move the landing to `[0, -5.5, -17]` to catch the 5 m drop.
If you change the offset or yaw, line up the landing with the exit arrow.

**Skydive** can read `editor.help().elements` for labels, groups, hints and
`floorOffset`. `editor.help().elementAliases` lists alternate placement names.
The `type` field reports the file component, such as `mesh` for loops and
`platform` for sticky floors. `preset` describes the selected variant when
recognized. Re-inspect after changing an option to see the available fields.
The API accepts switches and dependent numbers in one edit, in either order.

```js
const editor = window.__game.editorApi
const { level } = await editor.context()
await editor.preview({type: "ferryRope", at: "pointer"}, level)
// After checking the preview, place that exact piece.
const swing = await editor.create(undefined, level)
await editor.edit({length: 7, swingAmp: .65, speed: 0,
  axis: "z", ferryRange: 5, ferrySpeed: .5, ferryPhase: 1}, swing.index, level)
await new Promise(requestAnimationFrame)
const result = await editor.inspect(swing.index)
```

| Target | Controls for `edit` |
| --- | --- |
| Ladder or net | `length`, `yaw`, net `width`. Flexible variants add `swingAmp`, `speed`, `phase`. A net with amplitude 0 stays still. |
| Swing | `length`, `yaw`, `swingAmp`, `speed`, `phase`, `axis`, `reverseTravel`, `ferryRange`, `ferrySpeed`, `ferryPhase`. Amplitude and phase are radians. Swing speed 0 uses the natural pendulum. Ferry range 0 fixes the anchor. |
| Rope or suspended deck | `length`, `sag`, `breakSeconds` on a grind rope. On an eligible block, `suspended` pins the two depth ends. Change `depth`, `height`, `width` and `yaw` to resize and turn the whole span. |
| Surface | `surface` takes `normal`, `slow`, `sticky` or `ice`. Set `pace` in m/s for slow or sticky ground. Set `iceGrip` and `slipGravity` for ice. Use `ledgeGrab`, `feetOnly`, `crawlUnder` or `edgeGrinding` where offered. |
| Boardwalk | Set `structureStyle` to `light`, `island` or `beach`. Choose `terrainSupports` to follow terrain. Give `supportBaseY` for a common foot height. Turn off `fixedFoot` to go back to relative depth. |
| Mesh | Where available, change `cameraCutaway`, `fog`, `castShadow`, `doubleSided` or `beachSand`. Use `invisible` for hidden geometry that retains its contact. |
| Finish | Choose `finishStyle` from `pad`, `hiddenPad` and `doorway`. A doorway accepts `openingWidth` (alias `width`) in metres and turns with `yaw`. The guide shows the trigger. All three styles keep a landing on the pad. Downhill roads and encounters use their own finish rules. |
| Raised step | On an axis-aligned block taller than 0.25 m, use `stepBlock` to switch the foundation on or off. `stepDepth` sets the depth below the block in metres. Zero keeps a flush base. The landing stays fixed. Use multiples of 90° for yaw. |
| Tapered wall | Set `length`, `yaw`, `thickness`, `startHeight`, `endHeight` and `walkableTop`. A straight two-node wall with no separate collision height can enable `slopedTop`. |
| Board trip | Enable `checkpointTrip` on a `tumblezone` to switch to a one-way trigger. Set `width`, `height` and `yaw`. Yaw 0 faces −Z and −90 faces east. |
| Fall penalties | Set `lethal` or `outOfBounds` on a solid mesh. Use `{outOfBounds:true, fixedReturn:true, returnX:2, returnY:0, returnZ:4, returnYaw:90}` for a specific recovery point. Leave `fixedReturn` off to use the last safe ground. |
| Breakable panels | Set `width`, `height` and `yaw`. On a single panel, `breakable` selects `glass` or `sign`. |
| Water | Use `waterUse` to choose `swim`, `deadly` or `scenery`. Changing away from swimming removes the tide and depth. Linked tides keep their swimming volume. Set `depth` for swimming. A rectangular pool also has `width` and `length` in metres. For eligible flat water set `waterMotion` to `still`, `low`, `crest` or `drain`. A tide adds `tideRise`, `wake`, `low`, `high`, `travel`, `flowX` and `flowZ`. Linked channels and floating crates need their tide. |
| Loop | `loopKind` takes `vertical`, `side` or `wall`. Set `radius`, `width`, `offset` and `yaw`. The editor regenerates the ribbon, normals and ride dimensions together. |
| Zone and pipe | Set `dir` and `sideOn` for a zone. Straight, axis-aligned pipes with a 90° arc can use `sideOn`. Enable `pipeLift` for `liftTravel`, `liftSpeed` and `liftPhase`. On a side-on halfpipe, enable `separateWalls` for `leftRadius`, `rightRadius`, `leftDeck` and `rightDeck`. One radius can be zero. `fatalOnFoot` requires the board below the coping. |
| Rail | `length`, `yaw`, `axis`, `travel`, `speed`, `phase`, `reverseTravel`, `floating`, `carvedLog`, `drive`, `settle`, `wobble`, `trip` where offered. Rotating bars use `turnAxis` and signed `turnSpeed` in degrees per second. Trick rails and gates list `options.trick`. |
| Enemy guides | `enemyReview` reports `reach`, `scale` and `approach` for a single enemy or Grindosaurus. Resolve these two links relative to the game URL. Approach tests copy the settings onto a flat lane. Check footing, cover and height on the actual course. |
| Moving spine | Set `range`, `speed`, `yaw` and `coverage`. Coverage is the fraction of the spine the player must grind to defeat it. |
| Enemy | Preview `{type:"enemy", foe:"railRider", at:"pointer"}` on a rail. `help().foes` lists names and placement heights. `options.foe` lets you change type after placement. Patrols can expose `range`, `speed`, `yaw`, `aloft` or `terrainSupports`. Cargo bots offer `carry`. Sentries and burst shooters offer `omni` and `fireRange` from 8 to 32 m. Use zero to restore the default. |
| Hazards | Lightning uses `mark`, `flash`, `seconds`. Thorns use `width`, `height`, `depth`, `yaw`, `color` in #rrggbb and an integer `seed`. Set `seed` to an empty string to restore the original variation. |
| Boundary and rewards | Use `height` and `thickness` for a coast wall. A gem lists `options.gemColour`. The bonus return point travels with the entrance until you adjust it separately. |

On solid meshes, **Solid vertical sides** (`solidSides`) blocks the
player at upright faces. **Catch fast landings** (`sweptLanding`)
checks the flight between frames for contact with steep slopes. With
**Grindable edges** on, **Grind convex ridges** (`ridgeGrinding`) also
lets the rider grind along raised creases in the deck.

### Rail forks

To offer a choice of grind lines, select two or more stationary open
rails and choose **PROJECT → Rail forks → Fork selected rails**.
Each rail starts as one branch. In a work view, the pale arrows trace the
shared camera line and the coloured arrows trace the choices. Skate either
branch to steer and frame the camera along that line. A fork leaves the
rails, their grind direction and the gaps between them intact.

- Choose **Branch** and **Show branch rails** to select an existing line.
  To connect several rails in sequence, select them in travel order and
  click **Use selection for branch**. A rail can belong to one branch.
- **Fit fork to rails** positions the split and merge around both ends.
  Move those points to the junctions on the ground. Keep the merge after
  the split. **Refresh camera line** copies the ordered camera nodes or,
  without two nodes, draws the line from spawn to the finish.
- **Unlink fork** keeps the physical rails. Unlink before giving a linked
  rail a motor, closing its path or deleting it. Forks use ordinary course
  steering. Unlink them before setting up a downhill road, kite or park.

For Skydive, use current component indices for `left`, `right` and `exit`.
The second line below takes two rails in succession.

```js
await editor.editRailFork({paths:[[left], [right, exit]]}, level)
const {forks} = await editor.railForks(level)
const index = forks.length - 1
await editor.editRailFork({index, from:[0,0,1], to:[0,0,-26]}, level)
```

Omit `index` to add a fork. Include it to edit a fork. `paths` replaces
all its branches. Use `{index, fit:true}`, `{index, line:"course"}` or
`{index, remove:true}` to refit, refresh or unlink. A custom `line` is
an ordered list of `[x,y,z,width]` guide points, shared by all forks.
The limits are 16 forks per course, 2 to 12 branches per fork and
1 to 12 rails per branch.

### Downhill roads and traffic

Search **traffic** or **downhill** in ADD. **Add downhill road** uses
three or more camera nodes in course order. With no nodes it creates
three from the spawn toward the exit. **Use selection for road** can
instead copy a terrain, wood path or triggered boulder into an empty
lane. Remove downhill rules to keep those camera nodes for ordinary
play. Undo the creation to remove both in one step.

The course still needs its own riding surface. At each **Camera node**,
set Y to the road height, round off bends with **Corner radius**, and
use **Road width** for the full width at that point. Zero uses twice the
course half width. Green guides mark the wheel limits. Ride the board
downhill to tuck and slide. The road options include launch framing,
manuals, fatal edges and assistance through early bends. Purple areas
return the rider to ordinary skating and camera rules.

**Add golf cart**, **Add rockfall** and **Add road cones** set up
encounters. Select one under **Traffic**. Set **Meet at** in metres
along the lane or use **Place on road here**. A cart needs over 20 m
from the start or checkpoint. Its marker shows the intended lane.
Traffic can steer around obstacles. The other guides show the path of
each stone and the position of each road cone.

```js
const road = await editor.editDownhill({
  halfWidth: 6, surface: "dirt", manuals: true, forgiving: [20, 90],
  traffic: [
    {kind: "cart", at: 75, way: "up", speed: 8, lane: -3},
    {kind: "stones", at: 125, from: 1},
    {kind: "cones", at: 165, side: -1, length: 25}
  ]
}, level)
const corner = road.roadNodes[1]
await editor.edit({roadWidth: 16, cornerRadius: 10}, corner, road.level)
```

Use a long enough lane for all the meetings. Right is positive and
left negative as you ride downhill. `freeSkate` contains world rectangles
`[minX,minZ,maxX,maxZ]`. Read `downhill(level)` before replacing a list.
Optional fields accept `null` to clear them. Use `{remove:true}` alone
to disable the road. As for a kite, `{fromSelection:true}` starts a road
along a selected path.

### Kite tow

Search **kite** in ADD, or open **PROJECT → Jump to section → Kite tow**.
**Add kite route** starts with a line from the spawn toward the exit.
**Use selection for kite** copies the nodes of a terrain, wood path or
triggered boulder. Editing the original afterwards leaves the tow alone.

Set node heights at the rider's feet. The cyan box shows the reach of
the moored bar. Riding or running into it mounts the board. Use **Wait
for beat** to time takeoff to the same clock as the platforms. The normal
steering controls work again after the gold release line. Keep a landing
under the end of a flight. The kite adds no floor.

- Measure pickup, release and flight sections along the horizontal path,
  in metres from the first node. Shorten these distances before shortening
  the path. Each speed key sets the cruise speed at one distance. The
  game interpolates between keys.
- **Add flight** lifts the rider over a gap. Set the start, end, rope
  length and maximum swing. The pink arc shows the swing at mid-flight.
  Leave room above it for jumps. Add another flight for a second gap.
- **Straight tow from spawn** is the legacy course-wide tow along −Z.
  Use a route for turns, a moored pickup and a finish on foot.

For Skydive, read `await editor.kite(level)` first. A new route has a
pickup by default. Supply `pickup:null` to start under tow. An array
replaces the entire list. Use `null` for an optional field to clear it,
including the pulse when removing a timed pickup.

```js
await editor.editKite({
  path: [[0,0,0], [0,0,-42], [12,1,-84]],
  pickup: 8, release: 74, pulse: [3, .5], wind: .2, fall: 8,
  speeds: [[0,14], [60,18]],
  flights: [{at:[10,50], rope:9, swing:45}]
}, level)
```

Use `{fromSelection:true}` to copy the selected course path,
`{straight:true}` to replace the route with a straight tow or
`{remove:true}` to remove the kite. Speed and wind changes preserve the
current flight. Changing the path, pickup or launch clock places the
kite again using the rider's position.

### Follow camera

Open **PROJECT → Jump to section → Follow camera** or search ADD for
**Follow camera**. Turn on **Custom framing** to adjust the camera for
this course. Disabling it returns to the player's own tuner. Camera path
nodes, local view zones and special moves can still change the shot.

Set these values together through `editCourse`. Editing a number enables
its group. Use the switch on its own to restore automatic framing.

| Control | Fields | Reset |
| --- | --- | --- |
| Custom framing | `camDist` (2–18 m), `camHeight` (0.5–12 m), `camPitch` (−10° to 45° down), `camFov` (35°–75°), `holdJumpHeight` | `cameraRig:false` |
| Look ahead on a camera path | `cameraLookAhead` (0–30 m) | `cameraLookAhead:0` |
| Rise with the rider in the air | `cameraAirLift` (0–1) | `airLiftOverride:false` |
| Trampoline view | `trampolineWeight` (0–1 minimum strength), `trampolineSideTilt` (0°–60°) | `trampolineCamera:false` |

### Camera volumes and triggers

Use **Follow camera volume** (`cameraView`) to frame a jump, ladder or
rope catch. The line from the eye to the target sets the angle. Both points
move with the box. **Smooth rope and bar catches** eases sudden steps in
the picture. The rider still takes hold on the same frame.

**Camera turn volume** (`cameraTurn`) turns both the view and steering.
Yaw −90° faces east and 90° faces west. The blend distance runs inward
from every face. For full influence at the centre, keep each dimension
greater than twice that distance. A `camnode` still adds a lane point.

| Piece | Skydive fields |
| --- | --- |
| Either volume | `width`, `height`, `depth`, `yaw`, `blendDistance` |
| Follow volume | `eyeX`, `eyeY`, `eyeZ`, `targetX`, `targetY`, `targetZ`, `followDistance`, `targetHeight`, `lookAhead`, `followAcross`, `cameraFov`, `cameraAspect`, `cameraEaseSteps` |
| Steering and lens | `changeMovement` lets yaw steer the rider. Otherwise `cameraFollowCourse` preserves the live heading. Enable `cameraKeepDistance` and `cameraTelephoto` together for distances above 18 m, up to 100 m. |

For a **continuous pursuit**, open **PROJECT → Jump to section → Boulder chase**.
**Add chase** starts a stone behind spawn and aims it toward the gate.
**Use selected path** copies the nodes of a terrain, wood path or triggered
boulder. Later edits to the original path leave the chase independent.
The orange arrows in a work view follow the chase. Teal marks the refuges.
Match each node to the height of the road under the stone. A chase supplies
no ground of its own.

Adjust the opening drop, radius (1–12 m), speed (2–35 m/s) and head start
(up to 100 m and at least two radii plus 4 m). The flat length of the route
must exceed twice the head start. The last stone rolls off the end.
**Add refuge** appears when the route has room for a safe interval and a
new run. A rock stops before the refuge. Another waits beyond it. Select
**Pace per run** for independent speeds.

```js
const editor = window.__game.editorApi
const {level} = await editor.context()
await editor.editChase({
  path: [[0,0,12], [0,0,-60], [8,-2,-150]],
  radius: 3, headStart: 14, speed: 9,
  shelters: [{entry: [0,0,-40], exit: [0,0,-60]}],
  paces: [8, 11]
}, level)
```

Read `await editor.chase(level)` before patching an existing route.
Use `{fromSelection:true}` instead of a path to copy the selected line.
An array replaces its entire list. Set an optional field to `null` to
remove it. Omitted fields keep their existing values, including authored
release, shot and lighting keys. See [the native file format](LEVEL_FILE_FORMAT.md)
for advanced staging. Editing the route restarts the pursuit at the rider.
Editing unrelated geometry keeps the current run and moving stone.

Use **Triggered boulder** (`routedStone`) to roll once along an editable
path of floor points. Shift the whole route with XYZ. Double-click and
adjust individual nodes, or supply world `{x,y,z}` points via `editPath`.
For a continuous patrol, choose `stone` and set `patrolAxis`, `range` and
`speed`.

For a rider crossing, use `trigger: "runner"`. For a rolling boulder, use
`trigger: "boulder"`. Place the cyan box with `triggerX`, `triggerY`,
`triggerZ`, `triggerWidth`, `triggerHeight`, `triggerDepth` and
`triggerYaw`. Box dimensions start at 1 m. The box follows the piece.
Set `delay` in seconds. A routed boulder may be visible on its perch
with `hiddenUntilTriggered: false`. Contact starts when it rolls.

- On a `torch`, turn on `cold` to light it on arrival. Otherwise the trigger
  puts it out. Use `trigger: "always"` for a steady flame.
- On a `bolt`, turn on `stayInZone` to cancel the strike if the rider
  leaves before the delay ends. For a repeating storm, set
  `{trigger: "beat", every: 4, phase: 1.5, warn: 1}`. A positive `reach`
  starts a local timer on approach. Zero uses the course clock.
- For either triggered light, `visit` accepts `"every"`, `"first"` or
  `"again"` for every try, only the first try, or only on retries.

### Triggered platforms

Use **Triggered platforms** for a change that happens once per attempt.
The solid position is the one you edit. All four sides, the landing and
the underside activate together. A deck supports the rider once it
settles, and releases them when it starts to leave.

| Placement | `deckAction` | What to configure |
| --- | --- | --- |
| `arrivalPlatform` | `arrive` | Set `fromX`, `fromY`, `fromZ` as offsets in metres. Use `hiddenUntilTriggered` to hide the waiting deck. |
| `withdrawWall` | `withdraw` | Set `toX`, `toY`, `toZ` for the departure. Use `gone` to hide the block once it leaves. |
| `temporaryPlatform` | `temporary` | Combine both moves. Set `lasts` in seconds and `back` for departure time. With `timedExit: false`, the deck waits for a boulder to knock it away. |
| `burstFloor` | `burst` | `delay` precedes the break, `shake` uses the last part of the delay, and `burst` sets debris speed. |

Change the action in place with `deckAction`. Set `width`, `height`,
`depth` and `yaw` to fit the gap. Use the same trigger box controls as
the hazards above. Additional triggers are `blast` for an explosion
and `checkpoint` for an activated checkpoint in the box. Set `seconds`
for the first move. The `ease` and `leaves` options take `slide`, `fall`,
`launch` or `linear`. Use the time-based pads below for repeated cycles.

### Mined ground

Open **ADD**, search for **pressure plates** and choose **Mined ground →**.
You can also use **PROJECT → Jump to section → Mined ground**. Start with a
supporting floor. New fields sit at the camera focus in a work view, or on
the ground about 7 m ahead of the rider in Player camera. Set Y to the top
of the floor. Moving the field carries its safe areas, charges and lamps.

- **Add pressure field** marks a rectangle in red. Add safe circles or
  rectangles and position them with world X and Z. Mint outlines mark
  safe areas. Feet can cross a safe lane or jump across a gap. A step
  anywhere else inside the field detonates the whole area. The outlines
  are editing guides. Put visible clues on the ground for players.
- **Add explosive plate** starts a group of buried charges. Use **Add
  charge here** for more. The amber field boundary tracks nearby deaths.
  In this mode each charge has its own contact area. Work views show
  the live footprint, including the safe margin at a plate edge. Covers
  are visual. They need a floor or a block underneath them.
- Select **TNT** for a fuse, **nitro** for an instant blast or **dud**
  for a harmless plate. **Point** removes the plate and uses a 0.78 m
  contact radius. Exposed fraction sets how far the bundle sticks out.
  **Wake** ignites a charge on approach. Zero disables it. Give several
  TNT charges the same positive **patch ID** to ignite them together.
- Set the group's fuse, landing time, stride, chain delay, blast radius
  and shove. Set landing to −1 to use the normal fuse and stride to 0 to
  use time alone. Lit charges keep burning across unrelated edits.
- On a stationary or moving rail, set **Wired minefield**. A pressure
  field fires when the rider touches the rail. A charge group lights
  charges within 2.4 m of a grind. Unlink the rail before removing its
  field. Turning rails cannot be wired.

For Skydive, read `(await editor.context()).minefieldIds` and
`await editor.minefields(level)`. Returned data is a copy. In this example
the floor is at Y = 0. Each change is one undo step.

```js
const editor = window.__game.editorApi
const { level } = await editor.context()
const pressure = await editor.editMinefield({
  p: [0, 0, -12], s: [10, 8],
  spots: [[0, -12, 1.5]], rectangles: [[3, -12, 2, 8]]
}, level)
const plates = await editor.editMinefield({
  p: [0, 0, -24], s: [8, 6], fuse: 1.2, ripple: .15,
  charges: [
    {p: [-2, 0, -24], plate: [3, 3], cover: "hatch", patch: 7},
    {p: [2, 0, -24], plate: [3, 3], cover: "iron", patch: 7}
  ]
}, level)
await editor.editMinefield({id: pressure.minefieldId, p: [0, 0, -14]}, level)
```

Omit `id` to add a field. Use `{id, remove: true}` to remove one.
Pass a complete `charges`, `spots` or `rectangles` list to replace it.
Array coordinates are absolute, even when the same patch moves the field.
Each field accepts safe areas or individual charges. Use a separate field
for the other type. Select a rail and use
`await editor.edit({minefieldTrap: plates.minefieldId}, railIndex, level)`.
Use `"off"` to unlink. The file supports up to 32 fields, 50,000 m² of
pressure fields and 1,600 individual charges per course.

### Repeating a course vertically

Use **Vertical wrap → Repeat vertically** to build an endless drop or climb.
Keep the spawn and solid surfaces between the bottom and top, with empty
space at both edges. Crossing either edge places the rider in the adjoining
copy with momentum intact. The course keeps one set of pickups and hazards.
Normal fall limits resume when you turn wrapping off. **Rotate copies**
turns each lower copy around the chosen X and Z. **Spring camera** enables
the high-jump camera. **Traversal → Soft landing marker** changes the
landing cross to a pool of light.

Skydive can use `editCourse` with `wrapHeight` (32–2,048 m), `wrapBottom`
(Y), `wrapCamera`, `wrapYaw` (−45° to 45°), `wrapCenterX`, `wrapCenterZ`
and `landingPool`. For example, use
`await editor.editCourse({wrapHeight: 96, wrapBottom: -48, wrapYaw: 15}, level)`.
Use `{wrapYaw: 0}` for straight copies or `{wrapHeight: 0}` to stop repeating.
For a track the board can ride all the way around, use the
[rideable loop pieces](#climbing-surfaces-and-skate-lines).

### Switches and outline platforms

Place a **Yellow ! switch** and a **Switch platform**. Hit the switch to
materialize the platform. It gains a top, sides, underside and grindable
edges. Set `width`, `height`, `depth`, `yaw` and `surface` as you would on a
normal deck. Double-click a switch or triggered platform in a work view
to drag any of its six faces. The opposite face stays put. Double-click a
doorway finish to change its width around the pad centre.
An eligible solid mesh or crate can also start as an
`outline`. Turning off `solidCollision` on a mesh removes its physical
contact and outline. **Converting a loop into an outline or scenery
keeps the triangles and removes its automatic ride profile.** Use Undo
to restore the loop.

A loose yellow switch controls all ungrouped outlines. To build two
independent bridges, select each switch with its own pieces and use
**Group** (Ctrl/⌘ G). Select a switch in a work view to see dashed lines
to its targets. **Select linked targets** in the inspector selects both
the switch and its pieces. An ordinary crate grouped with a yellow switch
automatically starts as an outline. Platforms must have **Starts as
!-switch outline** checked. Nested groups share a switch if they share an
outer gameplay group. Use **Ungroup** (Ctrl/⌘ Shift G) to separate them.

```js
const course = await editor.context()
const button = await editor.create({type: "switchCrate", x: 2, y: 0, z: 0}, course.level)
const bridge = await editor.create({type: "switchPlatform", x: 2, y: -0.5, z: -6}, button.level)
await editor.edit({width: 5, depth: 8, surface: "sticky", pace: 2}, bridge.index, bridge.level)
const pair = await editor.group([button.index, bridge.index], bridge.level)
const wired = await editor.inspect(button.index)
console.log(wired.switchLinks.targets, pair.groupIndices)
```

Inspect the target for `switchLinks.switches`. Call
`await editor.ungroup(pair.groupIndices, pair.level)` to dissolve the pair.
The API rejects incomplete groups, duplicate indices and locked pieces.
A live edit keeps a fired switch active. Returning to a checkpoint
restores its saved switches. A fresh run starts with the outlines empty.

A **Nitro ! switch** affects the whole course, regardless of grouping.
Use `strapped: true` on wood to require a body slam. For a hidden Nitro
crate use `concealed: true` and give its exact bottom Y. Clear these
flags before changing crate kind or linking a crate to a tide.

### Floating crates

Place a **Tidal pool** or give a swimming pool a water cycle. Place a wood,
TNT or Nitro crate on a dry landing at low water. Select **Float on tide**
on the crate and choose the pool by its number. Set **Landings** to 2–8.
The first landing is the crate's position. Double-click the crate in a work
view and use the cyan handles to change the remaining stops. Each X and Z
offset is measured from the first landing. Keep the stops on level ground
within 96 m of the start. Leave room for the crossing at high water.

Skydive can read `tideId` on the pool and link one crate in a single edit.
The following three-stop route returns to the first landing on the third tide.

```js
const editor = window.__game.editorApi
const pool = await editor.inspect(poolIndex)
await editor.edit({
  tidePool: pool.tideId, landings: 3,
  stop2X: 3, stop2Z: 0, stop3X: 2, stop3Z: -2
}, crateIndex, pool.level)
```

Moving the crate moves every stop with it. While it floats, `bounds`
tracks its current position and `fields.y` edits the dry landing. A linked
crate can change between the three supported kinds on its own. Re-linking
keeps the stops. Choose **Off** or `{tidePool: "off"}` to remove the route
before removing its pool.

### Shaping a route

Select a straight rail, trick rail, bendy wall or ordinary pipe. **Edit
path nodes** keeps the ends at the same world positions. **Edit outline
nodes** starts a polygon from the four corners of an ordinary platform,
wall or pit. Double-click an existing path to show its handles. Select
a node, then **+ insert node** to split the next segment. With the last
point selected, that button extends an open path. A rail with at least
three points can become a **Closed grind loop**.

Skydive can edit these paths, coast walls, terrain strips, bowls and
timber roads. Inspect a single piece and check for `path`. This example
bends a straight rail by raising the middle one metre and shifting it
two metres sideways. Use the index from the current course.

```js
const editor = window.__game.editorApi
const rail = await editor.inspect(railIndex)
const [a, b] = rail.path.nodes
const length = Math.hypot(b.x - a.x, b.z - a.z)
const bend = {
  x: (a.x + b.x) / 2 + 2 * (b.z - a.z) / length,
  y: (a.y + b.y) / 2 + 1,
  z: (a.z + b.z) / 2 - 2 * (b.x - a.x) / length,
  radius: 1
}
await editor.editPath({nodes: [a, bend, b]}, rail.index, rail.level)
await new Promise(requestAnimationFrame)
const result = await editor.inspect(rail.index)
```

- Each `nodes` list replaces the whole path in one undo step. Use absolute
  world metres for X, Y and Z, even on a rotated pipe. On a moving piece
  these are the positions at rest. Keep the fields returned on each node.
  Omitting Y uses the piece's base height. Radius and bank default to zero.
  Bank is in degrees. Timber widths default to the piece's width.
- Pass `{closed: true}` to join the ends or `{curve: "spline"}` to smooth
  a path where those keys appear. Use `"corner"` for straight segments.
  Closing needs at least three points. Supply each corner once.
- Tapered walls keep two ends. Side-on and lifting pipes need straight
  spines. Turn those options off before bending the pipe.

### Placement and values

The **Add object** menu and the API use the same presets. Placement creates an
ordinary editable component. Its inspector and saved file use the native type.
See [Climbing, surfaces and skate lines](#climbing-surfaces-and-skate-lines) for traversal presets.

| Placement `type` | Native type | What XYZ marks |
| --- | --- | --- |
| `platform`, `ice` | platform | Block centre |
| `wall`, `invisibleWall` | wall | Base centre |
| `wallpath` | wallpath | Base of the curved wall, with editable nodes |
| `ramp` | ramp | Base line centre |
| `mover`, `lift`, `orbit`, `turntable`, `movingWall`, `fireLift`, `fireFerry` | mover | Top at the centre of travel |
| `pickupLift` | mover with pickup panels | Top at the centre of travel. Point placement uses the loading floor |
| `phasepad`, `crumble`, `conveyor`, `trampoline`, `speedpad` | Same as placement | Deck top |
| `slotstep` | slotstep | Fully extended top centre |
| `spinbridge` | spinbridge | Hinge at deployed deck height |
| `crate` | crate | Bottom |

For a crate choose
`wood` (default), `tnt`, `nitro`, `life`, `multihit`, `bouncy`, `metalbounce`,
`metal`, `empty`, `bang` (yellow switch) or `nitrobang` (Nitro switch).
Check `options.kind` before changing an existing crate. Convert one loose
crate at a time when changing to or from a switch. The optional `at` is `near` (default, ahead of the rider),
`rider` or `pointer`. Explicit `x`, `y` and `z` override the corresponding
suggestion. If Y is omitted, placement uses the pointed surface or the
ground below the suggested spot. `snap: false` disables X/Z rounding and
automatic crate seating. Edit dimensions after placement.

Numbers are absolute, including negatives. Relative values include `+=0.25`,
`-=2`, `*=1.2` and `/=2`. Signed percentages such as `+15%` and `-5%` change
the current value proportionally. `125%` sets it to 1.25 times its current
value. Units are metres and degrees unless the field says otherwise.

**Y** translates. **Height** resizes. A platform's Y is its centre, a
wall's Y is its base and a moving platform's Y is its resting top. Crates
normally seat on nearby ground or another crate. During play the **y (base)**
field and `fields.y` use the real bottom, `bounds.min[1]`. For example, a
crate authored at Y = 0.5 can sit at 0. Raising it by 0.25 moves its base
to 0.25. The original seating hint is in `position[1]` until edited.
A deliberate Y edit that would otherwise snap back keeps its exact height
on reload. These crates use the
optional `exactCrateY` flag. Open exports containing that flag in an updated
editor because older versions reject unknown fields. A ramp has `rise` and
`length`. General meshes have `scaleY`. Check the selected piece's available fields.

The fast path covers independent crates, platforms, walls, ramps, meshes
and ordinary moving and vanishing platforms. `liveFields` lists numeric fields that update
the existing object. Changing crate kind also keeps its collider and support.
Use the same editor's palette, layers and properties for special objects.
Structural changes can rebuild the level. Unchanged decks keep their
motion clock, active crumble or bridge countdown, and rider contact.
Unchanged ladders, swings, grind ropes, rails and loops can keep their
active grip or ride across a rebuild, even when an earlier index changes.
An unchanged moving spine keeps its patrol position and defeat state.
Removing the support releases the rider. Other dynamic actors can reset.
The player keeps the current camera while editing.
Locked pieces stay protected. Boss levels, the tutorial and cutscenes are
excluded. The API suspends while paused, dead or on a results screen.
Load the saved level afresh before recording an input replay or a time-trial best.

### Designing moving and timed obstacles

- **Convert to** replaces the behaviour of one or more rectangular
  blocks in place. It preserves size, top height, yaw, name and group.
  Each new type starts with its preset settings. Use Undo to bring back
  the old behaviour and settings. The menu only offers types that fit
  the selection. Drawn shapes and special scripted pieces keep their
  own inspectors.
- **Moving platforms** use metres of travel **each way** around the marked
  centre. Choose X, Y for a lift, or Z. Path yaw turns the route horizontally.
  Deck yaw and spin (degrees per second) turn the deck. Speed is in radians
  per second, so a round trip takes 2π divided by the absolute speed. Phase
  is in radians. With orbit enabled the two radii add an ellipse on the
  other axes. Set travel to zero for a flat orbit. Floor snapping uses
  the lowest point on the route, so the deck stays above the floor
  regardless of the position of the lift when you grab it. The dashed cyan guide
  in work views shows travel and the sweep of a spinning deck.
  Double-click a mover and drag the cyan handles to set its travel or
  ellipse radii. The centre stays put as the two ends move apart. Gold
  handles size the deck. Press Escape to bring back the move arrows.
  Shift-select movers in order. **Sync travel** matches the speed and
  phase of the first mover. **Space phases** gives the selection the
  same speed and evenly spaced starts around the cycle. Both keep the
  individual routes and spins. A negative orbit speed reverses the orbit.
  **Reverse axial travel** flips the straight part of a combined route.
- **Pickup lift** opens two panels around a waiting rider. Click a solid
  floor to put the low stop 0.5 m above it. In the inspector, **Pickup
  floor Y** (`pickupFloorY`) sets the height of that floor. Drag the upper
  cyan handle to change the high stop while the low stop stays fixed.
  Travel is half the rise. On a plain vertical lift at least 2.4 m wide
  and deep and up to 1 m thick, **Pickup panels** turns the split deck
  on or off. For a lift that stays solid underneath, leave the panels off.
- **Fire lift** and **Fire ferry** carry a lit brazier. **Burning** toggles
  the light on a regular moving platform.
- **Vanishing platforms** are solid during their turn. A ghost has no
  floor, sides, ceiling or active grind edges. Lit share gives a lone pad
  its own fraction of the cycle. **Retracting steps** slide toward local
  −Z. Their frame marks the opening. Only the exposed deck is solid. Set
  slide seconds explicitly or leave it at half a turn.
- **Crumbling platforms** start shaking on contact. Set fall delay and
  acceleration, then choose the seconds from the drop to the return of
  solid ground. The default is 10 seconds. Use 0 for a one-use landing
  that comes back on reset. A returning piece stays non-solid until the
  animation finishes.
- **Sequencing** uses a cycle in seconds, 2–8 turns numbered from 0 and
  a phase measured in fractions of the cycle. The green bar marks the
  selected step's turn and the white tick follows its clock. Nearby steps
  of the same type take successive turns on placement. Shift-select up to
  eight pads or steps in route order and press **Take turns** to sequence
  them in one undo step. **In sync** gives them all the first selected
  piece's turn. Both use its clock and reset slide and lit-share overrides.
- **Walkable top** adds landing support to a visible wall or a bendy
  wall. Collision height controls the sides. New visible walls start with
  a walkable cap. Old barriers keep their previous defaults. For a mesh
  with solid collision, **solid vertical sides** adds swept contact.
- **Spin bridge** lowers toward local +X when the rider spins against
  the raised leaf. Set how long it takes to open and how long it stays
  down. A duration of 0 leaves it latched. Resize it along the deployed
  guide to keep the hinge in place.
- **Conveyor belt** uses local X or Z and a speed in metres per second.
  Negative speed reverses the belt. Choose **Crate chutes** to move
  supported crates as well as the rider.
- Double-click in a work view for handles. The lower gold handle changes
  a deck's thickness while the top stays fixed.

Run `npm run check:editor-traversal` for placement, file round trips and
native traversal. With Playwright and Chrome available, use
`npm run check:editor-traversal-browser -- http://localhost:5173/` for a
new course, inspector edits, Skydive, save, import and reload.

Run `npm run check:editor-platforms` for native contacts. With Playwright
and Chrome available, run `npm run check:editor-platforms-browser -- http://localhost:5173/`
against a running game for placement, route handles, rider carry, history
and the file round trip. Run
`npm run check:editor-platform-api-browser -- http://localhost:5173/` for
Skydive controls, grouped actions, failure handling and reload with the
inspector hidden. These checks use their own test courses.
For the first edit of a built-in course, run
`npm run check:editor-native-copies-browser -- http://localhost:5173/`.
The test compares walls and grind lines in the original, the saved
copy and the original after undo in a fresh browser profile.

Run `npm run check:editor-playtest` for contact and history tests. With
Playwright and Chrome available, run
`npm run check:editor-playtest-browser -- http://localhost:5173/`
against a running game. This uses a fresh browser context and a simulated
standard gamepad with the normal input polling and physics.
