# Smaller islands, connected rails and visible falls — 2 November 2026

The platformer now spreads smaller catch islands across four height
tiers. Five broad decision decks become three separate islands each; the start,
midpoint and finish retain generous shared platforms. Average platform area is
491 m², down from 918 m²
(about 46% smaller). Catch islands are approximately 24 × 18 m. This increases
the number of individual pieces while opening more space at each height.

The course has 40 authored rails. Four continuous descending recovery threads
visit every lower island, four drop links join the upper start to these threads,
and decision crosslinks, spring returns and final descents connect the remaining
platforms. All 170 platformer platforms belong to one
connected rail network. Every rounded rail still advances toward negative Z.
The full corridor retains catch coverage; misses cost travel time without
requiring a reset. The original springs, kicker jumps and spine transfers remain.

One forward travel zone removes branch-dependent camera and control turns.
The level uses the normal camera settings and omits the spring cinematic camera.
The fall camera rebases its remembered departure height across vertical wraps.
A small presentation layer lowers a blocked trailing eye beneath a platform
underside, then restores it; the existing minimal pose framing continues through
touchdown. It preserves heading and lens and uses the level's existing ground
raycasting. Both player views use the same correction. Movement tuning is unchanged.

## Checks and evidence

Native checks covered connected rails, recovery landings, spring rewards,
kicker jumps, seam rebasing and sightline correction. Chrome checks covered
ordinary traversal in lite and full-render modes.

The full/native platformer sample averaged 16.73 ms (p95 18.40 ms). Geometry
retains its full authored silhouette at every viewing distance.

Compact reports and inspected native-resolution images are in
[sparse-evidence/](sparse-evidence/). Browser placements isolate specific fall
and finish cases; they are not presented as an unassisted complete playthrough.
The earlier [validation](VALIDATION.md) describes the preceding broad-deck
iteration. No full suite was requested or run. Prompt to playable and confirmed
feature traversal: approximately **31 minutes** (01:59–02:30 UTC).

The final production build and release-size check passed: 803,486,314 bytes,
offline version `929adf41b0eb5ba0c2f2`.
