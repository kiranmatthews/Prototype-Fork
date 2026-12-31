# Edit while playing

Open **MENU → Inspect during play** on an ordinary course. For Wall Plant Lab
the route is `/?playtest&level=wallplant-lab&tool=editor&section=playtest`.
The regular gameplay camera follows the rider. Controller movement and jumps
continue while a field has focus and while Skydive edits the level.

The full Level Editor keeps its orbit and 2D views. From there, **Inspect
during play** brings a selected piece into the running game. **TEST** starts
play without the panel. Entering the full editor still freezes the simulation.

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
- **Edit** the numbered selection using its fields. Type a value and press
  Enter, or drag a field vertically and release. **Undo** and **Redo** work
  during play. With focus outside a field, Ctrl/Cmd+Z undoes and
  Ctrl/Cmd+Shift+Z redoes. **M** hides the panel and keeps the draft and history.
- **Save level** validates the course and writes the local browser library.
  Closing the inspector or switching courses also saves applied edits.
  Save before refreshing. Validation can briefly stall a large course.
  Rejected changes remain open for undo. **Session only** means browser storage
  failed. Retry Save or export from the full editor before reloading.

## Skydive

Use `window.__game.editorApi` in the game tab. Skydive interprets the request
and calls the page API. No network listener, microphone access or extra
camera is required. With UI access alone, use the labeled controls in
`#level-editor-inspector[data-playtest]`. Selection fields have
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

| Method | Result |
| --- | --- |
| `await editor.context()` | Held selection, pointer, camera, rider, support, ahead, neighboring pieces and current preview. |
| `await editor.pointer()` | Current cursor in viewport CSS pixels, the last game-canvas hit and its piece, or null before any pointer input. |
| `await editor.inspect(target?, reveal = false)` | Select a target, read the held selection or get an initial suggestion. Pass true to show the panel. |
| `await editor.nearby(search = "", limit = 12)` | Up to 100 editable matches ordered by distance in play. Each includes an index and projected `screen` centre, or null outside the view. A centre can be occluded. |
| `await editor.preview(spec, expectedLevel?)` | Show a temporary preview without committing. |
| `await editor.create(spec?, expectedLevel?)` | Add and select a piece, or place the current preview when spec is omitted. |
| `await editor.cancelPreview()` | Remove the preview. |
| `await editor.edit(values, target = "selected", expectedLevel?)` | Apply several numeric fields in one undo step and return the resulting selection. |
| `await editor.undo()`, `await editor.redo()` | Restore a transform or placement in the same running level. |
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
- The selection response includes `level`, `mode`, `index`, `name`, `type`,
  `kind`, authored `position`, live `bounds`, `fields`, `canUndo` and `canRedo`.
  The rider's `position`, `heading`, `state` and `grounded` describe that instant.
  An unsupported contact can have a `support.reason`. Use `expectedLevel` to
  reject a course change. Invalid targets, fields and numbers reject.
- `applied` reports a selection in the running course. `renderState` starts
  at `pending` after an edit. Read `context()` after a gameplay frame.
  `rendered` means the visible shell, mesh or instance batch was submitted
  in the camera frustum. It cannot rule out occlusion by other scenery.
  Other states are `off screen`, `not drawn`, `broken` and `none`.
  `pending` reports changes awaiting a save. `saved` requires a healthy
  browser write and no pending changes. `preview.applied` is always false.

### Placement and values

`type` can be `crate`, `platform`, `wall` or `ramp`. For a crate choose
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

Live editing covers independent crates, platforms, walls, ramps, meshes
and simple moving platforms. Use the full editor for wired, concealed,
scripted or complex objects. Locked pieces stay protected. Boss levels,
the tutorial and cutscenes are excluded. Inspection suspends while paused,
dead or on a results screen. Load the saved level afresh before recording
an input replay or a time-trial best.

Run `npm run check:editor-playtest` for contact and history tests. With
Playwright and Chrome available, run
`npm run check:editor-playtest-browser -- http://localhost:5173/`
against a running game. This uses a fresh browser context and a simulated
standard gamepad with the normal input polling and physics.
