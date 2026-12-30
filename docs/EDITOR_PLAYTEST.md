# Edit while playing

[Open Wall Plant Lab with the inspector](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=wallplant-lab&tool=editor&section=playtest)
or open a course and select **MENU → Inspect during play**. From the full editor,
select one piece and choose **Inspect during play** to bring that selection into
the game. The regular **Test** button still starts a playtest without the inspector.

1. In a playtest, press the right stick **R3** to pick a landing ahead or the
   piece supporting the rider. While hanging or grinding, R3 picks the support.
   In a normal game, expose the debug controls with **M** first.
2. Check the green outline and the piece number. Click another piece, or use
   **Find component during play** and press **Enter**. Enter a name, type,
   component number, `here` or `ahead`. A text search picks the nearest match.
   The selection stays put as you move and jump.
3. Type a value and press **Enter**, or drag a field up or down and release.
   **Escape** cancels field entry. **Undo** and **Redo** work while playing.
   With the inspector open and focus outside a field, use Ctrl/Cmd+Z or
   Ctrl/Cmd+Shift+Z.
4. **M** hides the tools and keeps the draft and undo history. **Save level**
   validates and writes the course to the browser library. **Close inspector**
   and switching courses also save. Save before refreshing the page. The full
   check can briefly stall a large course, so keep the session open while
   trying changes. A rejected save leaves the draft open for undo. If the
   browser runs out of space, export the session copy from the full editor.
   Edits stay in this browser until exported and integrated into the source.

## Skydive

Use `window.__game.editorApi` in the game tab when the client can execute
page JavaScript. The game provides the editing actions. Voice recognition and
interpreting the player's request belong to the client. There is no network
listener or sign-in. With UI access alone, use the labeled fields under
`#level-editor-inspector[data-playtest]`. Each numeric field has a
`data-property` matching its API key.

For a moving player, read the target once and edit by its returned number.
Check the piece name, world bounds and field list before deciding what to
change. If the target is ambiguous, use the player's R3 selection or ask.

```js
const editor = window.__game.editorApi
const piece = await editor.inspect("selected")
if (piece.index >= 0 && "width" in piece.fields) {
  const result = await editor.edit({ width: "+=0.5", y: "+=0.25" }, piece.index, piece.level)
  console.log(result.fields)
}
```

For a known target a single call suffices, for example
`await editor.edit({ speed: "*=0.8" }, ferryIndex, levelId)`.
Editing several fields together makes one undo step. The response reports
the actual inspector values, including any normal field limits.

| Method | Result |
| --- | --- |
| `await editor.inspect(target?, reveal = false)` | Current selection or an initial suggestion. Pass `true` to reveal the controls. |
| `await editor.nearby(search = "", limit = 12)` | Course ID and matching editable pieces, up to 100. During play these are ordered by distance. `screen` is the projected centre in CSS pixels or null outside the view. It can be occluded. |
| `await editor.edit(values, target = "selected", expectedLevel?)` | Apply the fields to one target and return the updated selection. Supply the level ID from inspection to reject a course change. |
| `await editor.undo()`, `await editor.redo()` | Restore the previous or next edit, keeping the same live course. |
| `await editor.save()` | Perform full validation and save. Check `storageHealthy` for a quota failure. |
| `editor.close()` | Save and close the playtest inspector. Returns false on rejection. |

Targets are an editor component index, `"selected"`, `"here"` for the current
support, `"ahead"` for a nearby candidate along the rider's heading, or
`{ x, y }` in viewport CSS pixels. An index of −1 means no matching target.
The response includes `level`, `mode`, `index`, `name`, `type`, `fields`,
`pending`, `canUndo` and `canRedo`. During play it also reports `rider`,
`support`, `here`, `ahead` and the selected piece's world-space `bounds`.
An unsupported contact can have a `support.reason` even with no selection.
Invalid targets, unknown fields, invalid numbers and stale levels reject the
request. API calls respect hidden controls. In the full editor, inspection
and editing use its normal paused preview and commit behaviour.

## Values and limits

Numbers are absolute, including negatives. Use `+=0.25`, `-=2`, `*=1.2`
or `/=2` for relative changes. Signed percentages such as `+15%` or `-5%`
change the current value proportionally. `125%` sets it to 1.25 times its
current value. Units are metres and degrees unless a field says otherwise.

**Y** moves a piece. **Height** resizes it. A box platform's Y is its centre,
a wall's Y is its base and a moving platform's Y is its resting top. Use the
actual `fields` returned for a piece. For example, a ramp has `rise` and
`length`, and a mesh has `scaleY`. A percentage of a coordinate is relative
to the world origin. For an upward translation, add a distance to Y.

Live fields cover independently mounted platforms, walls, ramps, meshes and
simple moving platforms. Locked pieces, separate invisible collision shapes,
complex scripted objects and structural edits stay outside this workflow.
Use the full editor for changes that require rebuilding a course. Boss levels,
the tutorial and cutscenes are excluded. Inspection suspends during a pause,
death or results screen. Load the saved level afresh before recording an input
replay or a time-trial best.

Run `npm run check:editor-playtest` for contact and history tests. With
Playwright and Chrome available, run
`npm run check:editor-playtest-browser -- http://localhost:5173/`
against a running game. This uses a fresh browser context and a simulated
standard gamepad with the normal input polling and physics.
