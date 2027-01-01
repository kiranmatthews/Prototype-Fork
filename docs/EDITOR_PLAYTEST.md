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
- **Add object** starts a stationary, collision-free preview near the rider.
  Choose a kind. Click a surface in the game, use **At pointer** or **Near
  rider**, or type X, Y and Z. Grid snapping rounds suggested X and Z to half
  metres. **Place** adds the object to the running course. **Cancel** or Escape
  discards the preview. It never enters the saved level or history by itself.
- **Edit** the numbered selection using its fields. In 3D and axis views
  drag pieces and handles as usual. In Player camera, clicking selects
  without moving the shot. Shift-click in a work view to select several
  independent crates and change **Crate kind** together. Type a value and press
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
the build stamp and the active course before editing.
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
| `await editor.preview(spec, expectedLevel?)` | Show a temporary preview without committing. |
| `await editor.create(spec?, expectedLevel?)` | Add and select a piece, or place the current preview when spec is omitted. |
| `await editor.cancelPreview()` | Remove the preview. |
| `await editor.edit(values, target = "selected", expectedLevel?)` | Set numbers, switches and travel axis together. With an array, pass one action alone using `{ kind }` for crates, `{ convertTo }` or `{ sequence }`. |
| `await editor.convert(type, target = "selected", expectedLevel?)` | Convert one block or an ordered array of blocks. See `options.convertTo` for compatible presets. |
| `await editor.sequence(mode, indices = "selected", expectedLevel?)` | Set one clock for two or more pieces. See `options.sequence` for compatible modes. |
| `await editor.undo()`, `await editor.redo()` | Restore a transform, type change, placement or structural edit in the current session. |
| `await editor.save()` | Validate and save. Check `saved` and `storageHealthy`. |
| `editor.close()` | Save and close. Returns false on rejection. |

### Targets and status

- Targets are a component index, `"selected"`, `"pointer"`, `"here"` for the
  actual support, `"ahead"` along the rider's heading, or `{ x, y }` in viewport
  CSS pixels. The pointer's `x` and `y` are the latest cursor coordinates.
  `overCanvas` distinguishes a live aim from a pointer over the controls.
  `canvas` retains the last game coordinates. `point` and `normal` describe
  the surface in world space. A miss gives `point: null` and `index: -1`.
  A pointer placement with no hit rejects. It never falls back to the rider.
- The response includes the level ID (`level`), `course` name, `view`,
  `selection` IDs, primary `index`, `name`, `type`, `kind`, authored `position`,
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

### Placement and values

The **Add object** menu and the API use the same presets. Placement creates an
ordinary editable component. Its inspector and saved file use the native type.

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
`metal` or `empty`. The optional `at` is `near` (default, ahead of the rider),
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
`length`. A mesh has `scaleY`. Check the selected piece's available fields.

The fast path covers independent crates, platforms, walls, ramps, meshes
and ordinary moving and vanishing platforms. `liveFields` lists numeric fields that update
the existing object. Changing crate kind also keeps its collider and support.
Use the same editor's palette, layers and properties for special objects.
Structural changes can rebuild the level. Unchanged decks keep their
motion clock, active crumble or bridge countdown, and rider contact.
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

Run `npm run check:editor-platforms` for native contacts. With Playwright
and Chrome available, run `npm run check:editor-platforms-browser -- http://localhost:5173/`
against a running game for placement, route handles, rider carry, history
and the file round trip. Run
`npm run check:editor-platform-api-browser -- http://localhost:5173/` for
Skydive controls, grouped actions, failure handling and reload with the
inspector hidden. These checks use their own test courses.

Run `npm run check:editor-playtest` for contact and history tests. With
Playwright and Chrome available, run
`npm run check:editor-playtest-browser -- http://localhost:5173/`
against a running game. This uses a fresh browser context and a simulated
standard gamepad with the normal input polling and physics.
