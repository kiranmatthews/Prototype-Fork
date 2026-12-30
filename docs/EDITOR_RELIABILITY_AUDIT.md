# Editor reliability audit

This records completed hardening passes against the requirement that authored
level content can be moved and edited without losing behavior. The latest pass
was requested on 2026-10-05 to cover features added since the earlier audit.
Passing the normal build is a release gate, not proof that every possible
fidelity or resource issue is solved.

## Verified hardening after a03db25

- Shared files validate both their input and fully migrated form. Canonical
  additions and wrapper names cannot defer an invalid change until reopening.
- Modular masonry is bounded before generation; 144 builder comparisons and
  the native Jungle capture check the estimate against actual output.
- Long and thin polygon walls retain complete collision. Diagonal subdivisions
  bound AABB overreach, and excessive scan work is rejected before construction.
- Library limits preserve draft/registry/history consistency; quota failures keep
  a valid session copy. Fifteen behavioral transaction cases cover acceptance,
  rejection, retry, selection, locks and interrupted moves.
- Old/new ocean data preserves its rendered geometry across migration. Tests
  compare actual full/lite vertices for both source coordinate modes, both sea
  sides, straight/curved conversion, translation and native coastal capture.
- Narrow docks avoid panel overlap and expose the canvas via EDIT. The inspector
  keeps TEST reachable while scrolling. Reentrant capture loss cannot roll back
  a completed numeric scrub.

## Verified hardening after 71893a3

- Support probes use early BVHs and private nearest-hit queries. A normal-grid
  regression drops from 458,752 to 2,048 triangle tests. Imported overlap is
  estimated before construction; exact cumulative BVH work is bounded before
  each ray, including coincident faces. Editor support-bearing commits get an
  exact disposable build before persistence. Rejected builds dispose their
  early acceleration trees and partial resources; successor ownership is tested.
  Level switching constructs a candidate before retiring the current run; ten
  actual main-handler regressions verify failed selection preserves world,
  editor/replay, pause, inventory, bonus sessions and VFX. Explicit cloud restore
  may still replace the requested library while retaining/reporting the old run
  if its selected replacement cannot build.
- Immutable owned registry entries cache their canonical JSON. At 128 levels /
  16.6 MB, a small transaction dropped from seconds to single-digit milliseconds
  in the non-rendering/in-memory-storage harness. Prepared transactions reuse
  exactly one validated active snapshot, reject forged/stale tokens, and still
  check live library limits before writing. Active Descent transaction work
  drops to roughly 0.4 s; its construction/rendering are separate costs.
- Twenty synthetic pointer cases exercise the real Editor and OrbitControls.
  A separate browser DOM harness passes six touch/pen/cancel/scrub/view cases,
  reports no browser errors, and leaves saved storage unchanged. Synthetic
  capture is modeled explicitly; this is not a physical-device claim.
- Descent retains road paint, barriers, mountain strips, bay islands and 214
  procedural pine owners. Visual mesh data carries material opacity/emission/
  fog without becoming phantom ground. Unused UV payloads are omitted while
  authored normals are preserved. All 294 geometry/material/collision/movement
  checks pass in lite and full modes without raising interchange limits.
  Mountain groups link their visible strips to collision walls; guardrail
  groups link their beams/posts to grind paths. Explicit terrain material edits
  are no longer overwritten by the jungle atmosphere setting.

## Verified hardening after c902b81

- Native atmosphere is represented by bounded final fog/light/backdrop values;
  copied IDs retain Sky Bridge's whiteout and Nightworks/coastal lighting.
  Legacy data-backed Sky exports/duplicates preserve their effective defaults
  without saving a no-op editor open. Explicit custom settings apply after
  sky/jungle/map defaults, with honest fallback-sky controls. 442 actual
  renderer/security/history checks compare against the pre-change native
  baseline and exercise every override; control tests preserve exact data
  behind rounded numeric/color displays.
- Native Beachfront sand meshes retain the trusted Standard material, normal/AO
  maps, metric UVs and regenerated tangent frames. Descent oil remains
  untextured, and Nightworks static platforms retain glow. Nine implemented
  surface types support bounded emission. Material styles cannot load user URLs.
  All 256 allowed environment sand patches and styled meshes share three maps
  per Level, preventing small files from multiplying the 2K textures per patch.
- Signed-axis transforms preserve moving platform/rail/ferry direction at each
  point in time. Independent rope swing/ferry clocks and natural rope speed
  survive native capture; actual collider, grind and release velocities are
  tested through rotations and nonuniform group transforms. The merged
  floating-rock Nightworks retains its flexible rope grips and gains accurate
  rock size/yaw controls, signed movement and diagonal ridge alignment. The
  corrected ridge mapping turns native 90-degree asymmetric hulls by 180
  degrees from the prior inconsistent mapping; native support/landing and
  loaded visual/collision checks pass. Explicit rock color/glow/texture/fog
  overrides reach both fallback and asynchronously loaded materials.
- A real-browser large-draft fixture exposed six leaked ocean textures per
  rebuild: uniform merging cloned rendered textures while disposal released
  originals. Owned sampler bindings fix the leak. Nine repeated operations in
  lite/full geometry modes hold 13–14 textures and return to one shared texture
  after cleanup. See [browser measurements](EDITOR_BROWSER_PERFORMANCE.md) for
  timings and the distinction between this fixture and the full game pipeline.

## Requested follow-up completed

- Thorn visuals and selected pit cores now share the same rotation. The thorn
  inspector includes dimensions, yaw, glow color and optional variation seed;
  six resize handles respect its base anchor. Runtime checks compare actual
  vertices, pit membership and glow phase through 24 turn scenarios in lite/
  full and play/editor builds, plus repeated turns, scaling and movement.
  Real editor transactions verify paired undo/redo and pure sparse defaults.
- Cars were removed rather than extending their controls: native traffic,
  parked models, enemy runtime/contact code and editor options are gone.
  Shared/local legacy files migrate out car entries and traffic-route flags
  after safe input validation, preserving the course and other enemy types.
- Beachfront's six-degree gameplay lens adjustment was removed for both
  cameras. Original and copied courses now use the same global lens setting;
  unrelated Jungle and boulder framing and speed-FOV behavior remain intact.

## Current component and runtime compatibility, 2026-10-05

- Deployable timber bridges now have palette, dimensions, opening-time and yaw
  controls. Rotation follows the hinge; sparse dimensions scale using the
  runtime defaults. Closed wall paths retain at least three knots.
- Ice grip, gravity tracks, skate cameras, lethal surfaces and safe-ground
  surfaces have relevant controls. Switching collision or water material clears
  dependent flags before validation; disabling ice clears its custom grip.
  Water honors explicit single-sided rendering.
- Analytic loops edit their radius, width and exit offset together with their
  mesh. Compatible scaling regenerates the same ride profile; a transform that
  would distort the circle is rejected before any selected component changes.
- Castle spotlight targets follow moves, duplicates, turns and group scaling.
  Castle props expose their effective runtime dimensions. Imported city/jungle
  props scale once rather than twice, and editing thin slabs no longer inflates
  their authored thickness.
- Committed Cup playtests restart their event; imported/duplicated ordinary
  courses release the previous Cup state. A no-op editor session retains the
  original event. Storage refusal still permits an accepted session copy to
  finish its rebuild and remain exportable.
- The editor camera updates both retained and preview scenery using the clear
  inspection distance. Exit restores the gameplay streaming view.
- Hiding Debug menus no longer hides an active editor's inspector, palette or
  TEST button. Opening the editor leaves the saved Debug preference unchanged.
- Geometry guards account for halfpipe floors, raised bonus decks, authored
  transition resolution, lip and bank profiles, and skatepark defaults. Runtime
  measurements are excluded from deterministic round-trip comparisons while
  structural counts remain checked. Legacy scenery checks distinguish editable
  owners from actual play batches and verify both geometry and collision.

The regression coverage includes current mesh flags, loops, spin bridges,
containment walls, camera views, thorns, park/HUD settings and environment values.
Native hand-built capture warnings remain diagnostic: their first edit still
forks an explicit user copy and preserves the shipped course. This pass does
not change that established conversion policy.

See [choosing a regression check](EDITOR_ROUNDTRIP.md#choosing-a-regression-check)
for the current editor workflow. The optional browser harness is
`tools/test-editor-compatibility-browser.mjs`; set `PLAYWRIGHT_MODULE` when
Playwright is provided outside this repository and pass the local base URL.
Use `--production` against a build or public site to omit the dev-only pointer
review page.

## Remaining scope from the earlier closeout

- **Large-level responsiveness:** previous validated wins are already applied.
  The remaining construction cost has no additional established optimization
  ready to use, so this follow-up adds no speculative performance work.
- **Physical touch/pen QA:** ultra-low priority; no additional device work.

Use `npm run check:editor-security`, `npm run check:editor-roundtrip`, and
`npm run build`, followed by real-browser lite/full checks. The dev-only
`/tools/editor-pointer-review.html` page provides the synthetic browser harness.
These findings describe the limits of this closed pass and can guide a future
user-requested iteration. They are not scheduled background work.
