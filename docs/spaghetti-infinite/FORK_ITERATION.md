# Branching rail choices — local preview

The platformer keeps all 608 islands, including recovery platforms. This
iteration adds choices on 30 primary platforms and many recovery islands.

## Route design

- Platforming: 99 optional fork rails, connecting 84 junction platforms. Jump
  courts retain their open centres; left-hand mouths lead to lower threads or
  cargo balconies. Three balconies now hold five-box caches.
- Recovery: three interleaved forward threads per height replace the short,
  sideways-heavy zigzags. Forks offer level express lines, one-tier descents or
  two different downhill grades. Ten-metre straight platform approaches give
  native grind capture enough distance at span junctions.
- Three existing kicker approaches become closed sloping meshes. Each loses
  four metres over fourteen metres, using native gravity to earn speed. The
  platforming kickers sit farther forward so their entry rails are useful
  diagonals. No platforms are added to fill the gaps.
- Small departure arrows distinguish level, shallow and steep routes. The
  two platforming spine chains move into a clear transfer lane. Their existing
  three halfpipes and ordinary forward spine-transfer controls are retained.

All new forks and the revised recovery/jump-stitch rails keep a forward
component, with no 90-degree lateral traverse. The six recovery heights and
complete X/Z fall coverage are preserved. Rail mouths remain selectable on
supported platforms; extra rails do not replace the foot-jump takeoffs.

## Runtime scope

Rendering uses smaller Y/Z groups for periodic neighbour meshes. Complete
triangles and all attributes are partitioned without decimation or changed
silhouettes. Native-resolution review submits 40–53% fewer triangles than the
initial branching version, at the cost of additional small draw groups.
The source meshes and physics remain unchanged. A focused test verifies exact
triangle/UV/normal/normalized-color preservation across all six neighbours.

## Validation

- The 84 junction platforms have at least two forward departures. Native fork
  riders catch the next rail and reach its landing.
- All fifty foot jumps pass. Both springs, all three platforming downhill
  kicker jumps, both pairs of forward spine transfers, checkpoint, crystal
  and finish pass with ordinary input. The sloped run-ins accelerate a
  12 m/s entry to approximately 20.58 m/s before the kicker.
- All 608 islands remain connected. Coverage samples and collision rays find
  support. Deep falls wrap and land safely.
- Chrome lite and full/native review checks falls,
  visible rider bounds, unchanged forward yaw, and clean browser consoles.
- `npm run check:levels`, `npm run build`, the focused render partition test,
  and the focused gameplay checks pass. No full suite ran. Final offline
  build: `b147751e2b21ab7186aa`.

Prompt to validated local preview: approximately **43 minutes**. Evidence is in
[fork-evidence](fork-evidence/). The first run exposed five obstructed foot
launch points, a spine/shelf interaction and short rail handoff tangents. The
affected checks ran again after repairs.

Kept local on port 5248 at the user's request. No push or publication.
