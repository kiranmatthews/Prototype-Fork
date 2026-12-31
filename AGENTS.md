# Board Platformer Prototype

Use this browser game to prototype and playtest level designs, gameplay and UI quickly. The team ports successful ideas to the C++ Unreal project in a separate repository. After the game reaches gold master (GM), the level editor will be packaged for community modders to create new levels. Protect their work through reliable editing, saves, imports, exports and migrations.

## Skydive in the running level editor

Use the game tab's `window.__game.editorApi` first for every supported edit.
Read `help()` and await `context()` to check the current level, selection, mouse
hit and rider. Pass the chosen index and level ID back to the API. If more
than one target fits, highlight it with `inspect(index, true)` and clarify
before changing it. Keep the player's view, controller input and current run
intact. Verify the result after a frame and check `saved` when saving.
See [the editor API](docs/EDITOR_PLAYTEST.md) for placement, history and
the remaining UI-only controls.

## Fast path

1. Use the geometry brief to choose which level to create or edit.
2. For layout work, consult the passages in `docs/GAMEPLAY_DESIGN_BIBLE.md` that apply to the requested feature, including the corresponding laws and review checks. Read, cite or apply gap-design principles only when the user explicitly asks you to create a new section or level from scratch. Skip those principles during edits, fixes and reviews of existing layouts. Read the `CustomComponent` contract in `src/level.ts` before introducing a component shape. Prefer existing primitives (`platform`, `ramp`, `terrain`, `vertramp`, `rail`, `wall`, `pit`, `crate`, `checkpoint`, `gate`, `camnode`, and `decor`) over new engine systems.
   When placing or reviewing a level crystal, follow [the BONE MAN crystal placement rules](docs/CRYSTAL_DESIGN_BIBLE.md).
3. Put geometry in level data when possible. Change `src/level.ts` only when the shared toolkit cannot express the brief. Level sources in `src/levels/` are the only published copy: the game no longer downloads or syncs a level pack. `public/levels.json` is a frozen snapshot that some older tools still read as test data; do not update it, and point new tools at the level sources.
4. [Check the change](#choosing-checks). For a level edit, run `npm run check:levels -- <level-id>` with the IDs you changed. Play the affected path in a real browser at MAX/native and check the console. Check TypeScript changes once for the finished batch.
5. Record each completed brief in `docs/LEVEL_ITERATIONS.md`, including elapsed prompt-to-playable time. Do not include unrelated cleanup in a timed iteration. Keep review screenshots and capture galleries out of the repository unless a page or tool reads them (see README, Archived pictures).
6. By default, commit and publish completed, validated changes through `origin/main` and the existing GitHub Pages workflow. Verify the deployment before handoff. Stage only task-owned changes and preserve unrelated work; follow any explicit request to keep a change local or use a different delivery workflow.

## Choosing checks

- Start with the behaviour the brief changes. For gameplay or UI, use the relevant playtest and the smallest existing test that exercises the change. Skip unrelated suites, galleries and historical review checklists. Documentation-only edits need a link and command check.
- For editor, format or storage changes, verify the affected save, reload, import/export or undo path with a user-created level. Preserve existing work on a failed import or save. See the [editor contract](docs/EDITOR_ROUNDTRIP.md).
- Keep regression tests for reusable behaviour and data safety. Avoid pinning provisional coordinates, tuning values, menu copy or exact rosters to one prototype. Remove tests for cut features with the feature. Keep coverage of live mechanics on small fixtures.
- Investigate failures caused by the change. Flag unrelated failures separately and keep the brief moving. Never change gameplay to satisfy a superseded test.
- For routine TypeScript edits use `npx tsc --noEmit` locally. Let Pages do the production build on push and verify that it passed. Run `npm run build` locally when changing the build pipeline, module imports, entry points or packaged assets, or when the change needs a production preview. That build includes type checking. Avoid running both commands for the same revision.
- Normal Pages publishing runs install → build → release-size check → deploy. Keep specialist audits out of that path. `check:greyboxes` and `check:level-audits` are optional broad checks. Only run `npm run check:all` when the user explicitly asks for the full suite. Local dev reviews in Labs are tools to open when relevant.

## Working alongside other chats

Several Codex and Claude chats may work on this repository at the same time.
There is no standing release coordinator: each chat publishes its own validated
work through `origin/main` (Fast path, step 6). Coordinate releases through a
single chat only when the user explicitly sets that up for a batch, and treat it
as ended when that batch is done.

- Work in a task worktree or branch. Never build concurrently in the same
  checkout, reset or stash another chat's changes, or stage a shared checkout
  wholesale.
- Before pushing, fetch `origin/main` and rebase or merge onto it; rerun only the
  checks the integration invalidated. Never force-push `main`.
- Shared runtime files change often. Merge level sources with care; never
  overwrite another chat's level edits with an older branch's copy.
- Respect any publication hold the user places on a branch until they lift it.
- `docs/RELEASE_COORDINATION.md` records two one-off coordinated batches
  (October and November 2026). It is history, not current instructions.

## Guardrails

- Keep solid characters and scenery opaque when they pass between the camera and Boneman. Do not cut or fade a window around him, change fragment depth to reveal him, or draw him through solid objects. Improve the sightline with camera framing, animation or placement.

- **Use Tripo or Meshy for modelling and rigging.** Follow the tool named in the brief. When either tool is suitable, use the one available on the owner’s account. On Tripo, use Smart Mesh and the web app’s plan credits. On Meshy, select smart topology and set the target polygon budget. Generate complex props, architecture pieces, enemy skins and characters as separate assets. Build simple rectangles, walls, frames, transparent doors and glass by hand. Use a Crash 4 aesthetic imagegen pass for each modelling reference. Set the budget before generation and check the exported triangle count before integration. **30,000 triangles is the maximum per model.** A small prop such as a pizza slice should use about 5,000 or fewer. Keep the approved geometry at every viewing distance.

- World units are approximately metres; Three.js is right-handed, Y-up, and the normal corridor direction is negative Z.
- `platform.p` is its centre; its top is `p.y + s.y / 2`. Spawn slightly above supported ground. Ramps rise from +Z toward -Z before yaw, and a rail at yaw `0` runs along Z.
- Give each course a supported spawn and put `killY` below playable geometry. Finish-based courses need one `gate`. Hubs and skateparks can use their own exit rules.
- Courses that turn or cross themselves need ordered `camnode` components or explicit travel `zone`s.
- A greybox copy (`src/levels/*-greybox*.json`, listed in `src/greyboxLevels.ts`) is a level of its own that the owner reworks by hand as a port reference. Never regenerate it from the course it was cloned from, and never bring the two back in step. It stays out of the campaign: no progress, crystals, times or totals.
- Preserve the authored movement model. Level-geometry tasks should not retune `src/tuning.ts` unless the brief explicitly asks for feel changes. All mounted skating uses the platforming board physics and shared tuner in every level. See [skateboard physics and tuning](docs/SKATE_PARK_TUNING.md).
- Ordinary platform and road edges that follow the local level spine or travel direction are grindable in either direction. Exclude edges within 15° of perpendicular in the horizontal (XZ) plane. Reserve `edgeGrinding: false` for a deliberate whole-surface exception. Slippery traction does not affect grind eligibility.
- Keep the complete authored asset geometry at every viewing distance, including reflections. Never introduce camera-distance low-poly swaps or mesh-decimation substitutes. Use culling, streaming and instancing without changing visible silhouettes.
- Use MAX/native, the normal game resolution, for development, playtesting, captures and visual review. Use a lower resolution only when the task specifically calls for it.
- The fork uses `solProto*` browser-storage keys so it cannot overwrite the original demo's saved levels or tuning.
- Deployment is automatic from `main`; the build stamp must say `Codex/sol fork` when verifying the public page.

## Smoke test

- Smoke-test the full game at MAX/native. Use `/?lite` only for tasks that specifically require reduced resolution.
- Open the MENU and select the level under test. `K` and `L` warp between checkpoints during play.
- If an in-browser edit masks the source version, use the PROJECT panel's restore-original action before judging a code change.
- Check the interactions affected by the edit, such as spawn support, traversal, collisions, pit respawn, checkpoint recovery or finishing. Inspect the console for errors.

## Character asset pipeline

- Stretch, compression and rebound are core principles for every character animation, not optional final polish. Use the shared editable elasticity profiles for new/adapted clips; preserve authored deformation, planted hands/feet and finite settles. Deform segments independently, never by scaling the whole skeleton or changing movement physics.
- Follow the [character asset pipeline](docs/CHARACTER_ASSET_PIPELINE.md) for a Tripo or Meshy character. Check the model’s joint mapping, weights, planted contacts and clearance through the full animation cycle from multiple angles.
- Keep provider credentials, signed download URLs and local account profiles out of the browser, logs, screenshots, commits and GitHub Pages.

## Player-facing menus

Follow `docs/MENU_DESIGN.md`: fixed TV-screen segments, no whole-menu scrolling, prompt-kit/comic control hints, and visual collectible ownership (empty sockets or actual earned models). Pause and Level Select are full-screen compositions. Keep game-owned menu artwork below CRT.

Localize only production-bound game UI. Debug menus, editors, labs, tuners, browser diagnostics and other development controls always use English, including controls embedded in a player menu.

Preserve Classic's final attempt at **0 lives** in gameplay, tests and menu copy. The HUD counts reserves. Dying at 1 respawns the player at 0. Only a death that costs a life while already at 0 triggers Game Over. See [Play modes](docs/PLAY_MODES.md).

For new Boneman lettering, give each character and regional form its own full-resolution ImageGen drawing. Use the original 1,254-pixel masters for the bevels and gradients. Paint each colour and lighting state from that individual glyph. Preserve the native stroke structure when adding Boneman’s pointed terminals and curved edges to kana and Han characters.

Reserve centre-screen and full-screen announcement plates for explicit debug actions such as checkpoint skips while debug controls are visible. Keep ordinary gameplay feedback in the HUD or world, including competition returns. Keep exits independent of loop completion and discard legacy loop-lock flags during level import.
