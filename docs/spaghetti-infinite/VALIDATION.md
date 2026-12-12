# Forward spaghetti / periodic vertical corridor — 2 November 2026

The Spaghetti Rails platformer uses one authored vertical cell,
288 metres tall, repeated visually through fog. Crossing either vertical seam
rebases the rider, camera and render history together. Velocity,
score, lives, pickups and checkpoints keep their state. Only the canonical cell
simulates collision and rewards; neighbouring cells share the native render
assets. Static geometry is batched by material and corridor section, without
simplifying meshes. Dynamic crate/enemy visibility follows the live source.

The platformer uses six 96 m sections. Three
forward rail choices cross at different heights, between broad decision decks.
Every rounded rail advances along negative Z. Staggered catch terraces cover
the complete corridor, including seams between tiles, and continuous walls
keep falls inside that coverage. All routes converge on the supported finish.

The course includes three optional kicker/receiver routes, two longitudinal
halfpipe sections, two descending three-pipe spine cascades, and two Carlisle
springs with elevated reward receivers. The cascades rotate the halfpipes 90°
across the direction of travel, share their lip stations and descend 7 m per
receiver. They use the existing native transfer: after the vert launch, press
and release Jump again while holding toward the next pipe. The platformer adds
five checkpoints, lower-terrace patrols, fruit, boxes and the finish crystal.

The older `docs/spaghetti-rails/` geometry snapshots and validation remain
historical records. Authored user edits and the shared published level pack are
preserved. No `src/tuning.ts` changes and no full `check:all` run.

## Results

Spring launches reached 23.91 m and
landed on both 22 m reward tiers. Both spine cascades recorded the actual native
pipe changes and physical landings on all three bowls.

Chrome full/native 1440×900 measured average/p95 frame times of 16.80/18.00 ms.
Camera movement
at the seam was under one metre after removing the 288 m coordinate shift.
These local samples include the full existing character/render pipeline; they
are not a frame-rate promise for other hardware. All browser consoles were
clean, and the packaged platformer collected its crystal and entered the real
finished state.

The combined production build passed at 803,483,131 bytes. Its local stamp is
`Codex/sol fork · build 11-02 01:28 UTC`; source validation is based on runtime
commit `94ffa727`, integrated over `81615d2c`. Publication has its own build stamp.
Compact reports and reviewed screenshots are in [evidence/](evidence/).
