# Board Platformer Prototype

This is the Codex/sol browser game prototype. It combines corridor platforming with skateboarding.

## Fast path

1. Use the geometry brief to choose which level to create or edit.
2. For layout work, consult the passages in `docs/GAMEPLAY_DESIGN_BIBLE.md` that apply to the requested feature, including the corresponding laws and review checks. Read, cite or apply gap-design principles only when the user explicitly asks you to create a new section or level from scratch. Skip those principles during edits, fixes and reviews of existing layouts. Read the `CustomComponent` contract in `src/level.ts` before introducing a component shape. Prefer existing primitives (`platform`, `ramp`, `terrain`, `vertramp`, `rail`, `wall`, `pit`, `crate`, `checkpoint`, `gate`, `camnode`, and `decor`) over new engine systems.
   When placing or reviewing a level crystal, follow [the BONE MAN crystal placement rules](docs/CRYSTAL_DESIGN_BIBLE.md).
3. Put geometry in level data when possible. Change `src/level.ts` only when the shared toolkit cannot express the brief. Level sources in `src/levels/` are the only published copy: the game no longer downloads or syncs a level pack. `public/levels.json` is a frozen snapshot that some older tools still read as test data; do not update it, and point new tools at the level sources.
4. Run only focused checks relevant to the change (`npm run check:levels` after editing level data) and `npm run build` before handoff. Build type-checks, bundles and prepares the release assets. Normal Pages publishing runs install → build → release-size check → deploy; keep specialized regression suites out of that path. Run the full suite (`npm run check:all`) only when the user explicitly asks. Smoke-test the affected feature in a real browser and check the console for errors; do not rerun unrelated level or system audits for each release.
5. Record each completed brief in `docs/LEVEL_ITERATIONS.md`, including elapsed prompt-to-playable time. Do not include unrelated cleanup in a timed iteration. Keep review screenshots and capture galleries out of the repository unless a page or tool reads them (see README, Archived pictures).
6. By default, commit and publish completed, validated changes through `origin/main` and the existing GitHub Pages workflow. Verify the deployment before handoff. Stage only task-owned changes and preserve unrelated work; follow any explicit request to keep a change local or use a different delivery workflow.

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

- **Use Tripo or Meshy for modelling and rigging.** Follow the tool named in the brief. When either tool is suitable, use the one available on the owner’s account. On Tripo, use Smart Mesh and the web app’s plan credits. On Meshy, select smart topology and set the target polygon budget. Generate complex props, architecture pieces, enemy skins and characters as separate assets. Build simple rectangles, walls, frames, transparent doors and glass by hand. Use a Crash 4 aesthetic imagegen pass for each modelling reference. Set the budget before generation and check the exported triangle count before integration. **30,000 triangles is the maximum per model.** A small prop such as a pizza slice should use about 5,000 or fewer. Keep the approved geometry at every viewing distance.

- World units are approximately metres; Three.js is right-handed, Y-up, and the normal corridor direction is negative Z.
- `platform.p` is its centre; its top is `p.y + s.y / 2`. Spawn slightly above supported ground. Ramps rise from +Z toward -Z before yaw, and a rail at yaw `0` runs along Z.
- Every published level needs one `gate`, a reachable spawn, and `killY` below its playable geometry.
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
- Verify supported spawn, intended traversal, collision, pit respawn, checkpoint, and finish-gate behaviour with no console errors.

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
