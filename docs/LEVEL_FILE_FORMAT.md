# Shared level JSON format

A level file contains data for the app's existing level builders. It cannot add scripts, HTML, URLs, shaders, asset paths, or new component implementations. Treat every imported file, published pack, and browser-storage entry as untrusted input. The authoritative contract is `CustomLevelData` / `CustomComponent` in `src/level.ts`; validation is implemented there alongside the builders.

## File shapes and versions

The editor exports a bare version-1 level:

```json
{
  "v": 1,
  "name": "My shared course",
  "spawn": [0, 1, 8],
  "killY": -20,
  "components": [
    { "t": "platform", "p": [0, 0, 0], "s": [20, 1, 30] },
    { "t": "gate", "p": [0, 0.5, -10] }
  ]
}
```

A single-file import also accepts `{ "id": "u1", "name": "My course", "data": <level> }`. Only `data` is required in this wrapper. The optional name overrides the level name; the imported ID does not replace an existing local level. Normal menu import assigns a fresh local ID. The editor also creates a new library entry and switches to it; the previous level remains available in the menu. Import starts a fresh undo history for the new level.

Published packs use `{ "v": 2, "levels": [<entry>, ...] }`; each entry requires a unique `id`, `name`, and version-1 `data`. A pack version is distinct from a level version. Unknown versions and unknown fields are rejected, including nested fields. Introduce a new field by updating the contract, validation, editor controls, runtime capture/build behavior, and regression fixtures together. A breaking format change needs explicit versioning and migration. Newer unsupported files should fail visibly rather than silently lose content.

## Closed course boundaries

A `wallpath` may set `containment: true` to act as a course boundary. Its contacts
resolve together after ordinary collisions, including adjoining corner faces.
Containment walls cannot be grabbed or acquired as wallrides, and nobody who jumps
up into a wide floor is drawn through one to the floor's far side. Use `closed: true`
for a complete perimeter, and `invisible: true` to keep the collision shell out
of gameplay rendering. The editor displays such a shell as a wireframe ghost;
its **contain player** checkbox controls this field. The wall still uses the
normal `pts`, `w`, `rise`, `collisionHeight` and `solid` fields.

A boundary takes from a rider the part of their speed that runs against it, and does so
again on every step of the contact: along a slanted one they soon stand still.
`glide: true` (**leads riders** in the editor, accepted only together with
`containment`) moves them over and takes nothing for it, unless they meet it head-on.
Use it for an unseen funnel that brings a runner or a rider to the line of a side
view, and give each side of the funnel one path from end to end: a seam between two
walls can push whoever stands at it. A runner keeps the pace that points along it, as
at any wall, so keep the angles shallow where the funnel is narrow.

A box `wall` may set `containment: true` too (**no wallrides** in the editor). It
stays the ordinary collider it is, but no wallride takes hold of it. Use it for
the unseen walls that hold a side view to its line: beside a plain `invisible`
one, a rider who holds Grind and faces it rides along thin air.

A wallride starts on the face he has met. Only a wall less than 2.2 m thick is
ridden along its long side whichever part of it he meets. In a side view, a `zone`
with `sideOn`, no face that stands across the line is ridden, since the ride would
lead out of the picture.

## Steep ground met at speed

At 23 m/s he moves 0.38 m in one step, and a face of 55 degrees rises 0.55 m in that. The ordinary landing check can find him
under it then, and he goes through. A solid `mesh` may set `sweptLanding: true`: each step of a flight is then swept against its
slopes (10 to 78 degrees), and he comes down where he meets one, on his way up as well, and in the middle of a fall. Use it for
carved banks, steep ramps and the ends of a pipe. A `vertramp` does this without being asked, unless it has `vert: false`.

## Side-on pipes

A straight, axis-aligned, 90-degree `vertramp` may set `sideOn: true` for a vert the course crosses
(a side-scrolling stretch looks across it; a forward one meets it head-on): the ride is locked to its
cross axis, a walker who reaches a decked coping is put on his board there and waits (Jump or the stick
pressed on drops in), and Jump in the hang with the stick held
out over a lip pops the air out across it (onto a deck, landing on the board, or into the next pipe
over a shared ridge). A plain half takes the flag on either axis; a quarter (one wall), or any vert
with a straight face above its curve (`lipRise`), takes it at `yaw` 0 or 180 only. Inside an
east/west side-on `zone` such a vert rides this way without the flag. A rider who rolls up to a decked coping along the deck waits on it or
rolls off it with a little air, by his speed (`docs/SIDE_ON_PIPES.md`). Such a pipe may give
each wall its own radius with `wallRise: [a, b]` (0–60; a non-zero radius is at least 0.5, and 0
leaves that side open) and each coping its own deck depth with `wallDeck: [a, b]` (0–60). Both
pairs are rejected on any other part. An east/west `zone` may also set `sideOn: true` to mark a
stretch played on one line, where the board brakes instead of carving back. See
[SIDE_ON_PIPES.md](SIDE_ON_PIPES.md).

A side-on vert can ride a vertical lift. Give the `vertramp` an explicit
`sideOn: true`, `axis: "y"`, an `amp` of up to 60 metres, positive
`speed` in radians per second and a `phase` in radians. Leave off the
built-in coping rails. Matching motion on adjacent pipes keeps the shared
lip together. Decks, contact surfaces and exterior slabs travel with it.

A rectangular east/west `zone` with `laneTurn: true` marks a single-track
corner between side and chase play. The camera lane still defines travel.
While riding the bend, either Up or the zone’s side direction drives forward.
A diagonal keeps the same input magnitude, capped at one. Leave `sideOn`
off this rectangle and end the straight zone where the road begins to turn.
The view, track and edges are still authored separately.

## Kite tows

`kiteTow: true` puts him under a kite that pulls him down -Z. `kiteRoute` makes it follow a path
instead, with flights, camera shots and moving scenery, and lets it go at `release` for a finish on foot.
With `kiteRoute.pickup` the kite waits for him partway, and the course before that point and after the
release is an ordinary one. `src/kiteRoute.ts` lists the fields and validates them;
[GREYBOX_ROUTE.md](beach-street/GREYBOX_ROUTE.md) explains how to author them. A `kiteRoute` without
`kiteTow: true` is rejected.

## Authored values

Coordinates use metres in Three.js's right-handed, Y-up world. The normal corridor travels toward negative Z. Component `p` is its authored anchor; anchors vary by primitive, so consult the comments on `CustomComponent` before generating files. For a box platform, `p` is its centre and the supported top is `p[1] + s[1] / 2`.

Every component has an allowlisted `t` and a three-number `p`. Optional fields are validated with their declared types. Numbers must be finite; strings are not coerced into numbers, and booleans must be JSON `true`/`false`. Surface `color` is exactly `#rrggbb`; `tex`, `dkind`, crate/enemy/trick types, axes, curves, and directions use built-in enums. Palette fields are bounded identifiers for existing fitted-mesh selection, with no URL fetching or executable behavior.

Path points use `[dx, dz, radius?, dy?, bankDegrees?]` relative to `p`. Per-node woodpath widths use `widths`; omitted widths inherit `w`. Polygon platforms, walls and pits require a simple, nonzero-area boundary. Crossing edges, repeated adjacent points, and collapsed polygons are rejected. A repeated final point closing the first point is accepted. Open and closed paths include their actual closing segment in the work budget.

An `enemy` names a [roster kind](ENEMY_ENCOUNTERS.md) in `foe`. A lane uses `range` metres to either side of `p` at `speed` metres per second. For `striker`, `pounce`, `swoop` and `orbit`, range is a radius. For `skimmer` it is the half-length of the loop across a swimming surface. A stationary post ignores the patrol range. Place `railRider` directly on a grindable rail. It follows that rail’s height and direction.

The `wake` distance (above 0 m), `phase` (0–60 s) and `cycle` (above 0 s) control when the round begins and how long it lasts. Use `aloft: true` to keep the authored height. Only `sentry` and `burst` accept `omni: true`, enabling full-circle aim for direct fire and laser beams respectively. Only `carrier` accepts `carry`. Its box counts like any other and can be `wood`, `empty`, `multihit`, `life`, `bouncy`, `metalbounce`, `metal` or `tnt`.

Only a `speedpad` or `checkpoint` accepts `boards: true`. A speed pad boosts only a mounted rider. This flag turns a rider back around when crossing in reverse. A runner mounts with the usual Jump and direction hold. The checkpoint respawns the player on a board.

Optional level metadata includes atmosphere/sky, ocean, sand blocks and shoreline foam, medal targets, ledge assist, and HUD mode. Shoreline foam direction vectors must be approximately orthonormal. An ocean may retain its authored `shore` as 2–4,096 local `[x,z,normalX,normalZ]` samples with bounded nonzero normals; `extendTails` preserves source shoreline tails. The full shoreline, including 400 m tails at each end when enabled, shares the 20,000 m path limit. Runtime-authored `allBalanceCrates`, `perfectGrindBoost`, and `keepPlayFog` flags survive editing. `gasTorches: true` burns every `torch` and every lit mover of the level with the simulated flame of the [Fire Lab](fire-sprite-lab/README.md#torches-in-a-level) and without smoke. A torch with a `fire` of its own keeps that one. A level that omits it keeps the older torches. `batchedBlocks: true` draws the plain blocks (`platform` and `wall` with `tex: "solid"`) by the cell instead of one by one, for far fewer draw calls. It changes the order of drawing, which decides wherever depth cannot. So a level that sets it must not have two colours in one plane, nor anything less than 15 cm in front of a block that is seen from 300 m or more: there the other colour may show. `bonusplatform` describes a movable bonus-stage entrance with an optional `to` return point. `worldmap` owns a movable campaign map and its ocean; it cannot coexist with a separate level ocean. Its optional points correspond to the fixed campaign hub order, so files cannot introduce arbitrary navigation targets. Hub local X/Z coordinates are limited to ±256 and height to ±128, and hubs must remain at least 0.05 m apart. At most one bonus platform and one world map are accepted. `tumblezone` retains a movable roadside death/recovery volume; `coastwall` retains an editable coastal boundary using bounded swept-path data. Cars are retired: validated legacy `enemy` components with `foe: "car"` and legacy `trafficRoad` flags are removed during migration; their road geometry and other components remain. A bounded `mesh` stores native ground that cannot be represented exactly by other primitives: local XYZ `vertices`, optional triangle `indices`, and optional matching `normals`, `uvs`, and RGB `colors`. It uses existing materials and collision behavior; it cannot carry external asset references. `doubleSided` and `beachSand` preserve the corresponding surface flags. `solid: false` makes a mesh visual-only; it stays pickable in the editor but does not add support, wall or grind collision. `emissive` uses `#rrggbb` on implemented surface types: mesh, platform, ramp, wall, wallpath, rock, terrain, vertramp and crumble. Mesh-only `opacity` is finite 0–1, and `fog` is a boolean. Procedural `pine` scenery retains its native geometry through position/yaw/scale edits.

`shopifyPark` builds a `skatepark` level from a park of the archived Shopify skate build. Its value is one
of the built-in park names (`"beach"` or `"atlantis"`), never a path or URL, and a level without `skatepark: true` that
carries it is rejected. The park's ground, walls, rails, copings and Beach's sea come from the packed copy under
`public/shopify-park/` and its picture from the archive's own level model; they arrive after the level is
built, and the rider is held where he stands until they have. The file's own components add to the park:
its spawn and a `zone` for the way he faces at the start. Like any `skatepark` it needs no `gate`. Such a
level also takes the board rules that only a Shopify park's meshes need (`docs/SKATE_PARK_TUNING.md`), and
is drawn the archive's way while it is played (`docs/SKATE_ARCHIVE.md`).

`toonPark` makes a `skatepark` level of our own ride by those same park rules and wear the same toon light and ink,
with none of the archive's art: `{ "look": "motu-beach", "water": [{ "minX", "maxX", "minZ", "maxZ", "y" }], "land": [{ "minX",
"maxX", "minZ", "maxZ" }], "burns": [[x, z, radius, how badly]] }`. `look` names a built-in set of paints, cloths, sky and sea: `motu-beach` (`src/motuBeachLook.ts`) or `deadwater` (`src/deadwaterLook.ts`); an archived park's look, `motu-volcano`, comes with its level;
`water` lists up to 16 sheets that are swum, of which the first is drawn, to the horizon, at its `y`; `land` lists up to 16
boxes in which the ground is hollow over that water: nobody swims there, and whoever comes in under the ground, through a gap or
from the sea, is taken back to where he last stood safely. (Keep them a few metres inside the shore.) `burns` lists up to 96 rounds on the
map where it once burnt, the last number of each from 0 to 2 (1 is coal in its middle): whatever stands there, in whatever paint, is drawn singed,
charred or coal, long cold and weathered; only paints the look calls newer than the fire (`fresh`) are not. A level that carries
`toonPark` without `skatepark: true`, or beside `shopifyPark` or `shopifySet`, is rejected. Its parts stay ordinary components,
picked, moved, saved and exported like any others:

- **Ground** is every `mesh` with a `paint` (lower-case letters, digits and hyphens: a name of the look's; an unknown one
  is drawn as plain stone). What shares a group and a name is one body to the board, whatever its paints; what shares all three
  is one shape to the ink, with a line round it. `vert: true` marks a transition; `vert: false` marks rock, in which none is ever
  measured (whatever climbs in a hollow curve is taken for one otherwise). `solid: false` is only seen, `invisible: true`
  only felt. A mesh with `outOfBounds` or `lethal` is no ground: it is drawn if it is to be seen, and does to a rider what it
  does in any level. (With `outOfBounds` it is the land round a park: whoever touches it is taken back to where he last stood safely.)
- **Copies.** A painted mesh may stand in many places: `copies` lists up to 1,000 of them as `[east, up, south, turn]` or
  `[east, up, south, turn, size]`: metres from its own `p`, degrees added to its `yaw`, and how many times its own size it has there.
  A copy is seen and ridden like the first, and outlined as a shape of its own. `copies` on any other part, or beside
  `outOfBounds` or `lethal`, is rejected, and so is a level whose meshes, every copy counted, have more than 400,000 corners or
  triangles. The editor moves, turns and scales the copies with their part, and makes parts of their own out of them on request.
- **Lines** are its `rail`s. Nothing else is ground on: a mesh has no edges of its own. A `coping: true` rail is listed so
  that its wall lies to the right of its direction. A rail is drawn as a pipe unless it is `invisible` (an edge that something
  else shows).
- **What gives way, moves or hurts.** A painted mesh or a rail may carry `wreck: { "of": "name" }`: all parts of a group that name the same
  thing are one thing, and one of its meshes adds `"rule": { "does": …, "pivot": [x, y, z], … }`, which says what it does (`gives`, `smashes`,
  `topples`, `turns`, `circles`, `swings`, `slams`, `blows`, `floats` or `watches`; the fields of each are in [`src/parkKit/wreck.ts`](../src/parkKit/wreck.ts), and
  [the park kit](PARK_KIT.md) tells how to use them). The pivot is counted from that mesh's own `p`; a `zone` or a `hub` from the pivot. A thing whose
  meshes have `copies` is a thing of its own in each place; a rail then says which with `copy` (0 is the first). It is drawn where it comes to lie or
  to land, and a part of it is ground, wall or line only while it is there. Not on a coping, a `vert: true` wall, or anything `outOfBounds` or `lethal`, and
  only in a level with a `toonPark`. A copy `s` times as large has a zone, a hub and a pose `s` times as large. A part whose thing has lost its `rule`
  is an ordinary part, and stands where it is. In the editor its parts stand still and are edited like any others.
- A paint may be a **cloth** of the look's: a mesh of four corners in it moves in the wind, in the shape its corners give it (lying
  flat, with one corner given twice, it is a three-cornered sail). Or it may be **water**: a level sheet of it is drawn like the sea,
  moving, for a pond above the sea's own height. (It is only seen: put an unseen sheet with `outOfBounds` under one nobody may enter.)
- A `decor` palm, jungletree (a wide shade tree), pine (a Norfolk pine), tree (a small round one), fern, broadleaf or flowers is drawn
  as one of the look's own. Riders pass through them.

`platform`, `ramp` and `vertramp` are built as everywhere else and do not get the park rules: do not mix them into the
lines of such a park. Its light, its fog and its missing backdrop come from the level's own `atmosphere`. Ground a skater
rides must lie above the first sheet of water: the sea is drawn at its height under the whole park, and a floor 1.4 m or
more below it is swum. `src/parkKit/` sculpts such parks from code (`docs/PARK_KIT.md`), and
`tools/check-toon-park.mjs` measures one: limits, copings without a wall, trip wires, holes, traps.


`materialStyle: "unity-sand"` on a mesh selects the built-in MatrixRex shoreline
material with its color, normal and AO maps. It accepts absent `tex` or
`tex: "sand"`; other combinations and material-style identifiers are rejected.
The three maps are shared across styled meshes and environment sand patches
within the Level, while tint, glow and transparency remain
editable. Captured metric UVs and normals survive transforms. `tex: "solid"`
explicitly requests an untextured surface; leaving `tex` absent retains each
primitive's existing default.

`tex: "grove-earth"` on a mesh is ground painted by the shader, with no picture
([`ground.ts`](../src/nightmareGrove/ground.ts)). Its `uvs` are not places on a
texture: they say what lies at each corner. The first is how much is grown over
(0–1), the second what is under it: 0 an old road, 1 trodden mud, 2 dug red
earth, 3 the soil of a bank, 4 the floor of the jungle, 6 land under water. From
corner to corner the number runs through what lies between, so keep neighbours
next to each other. `tex: "grove-painted"` is a mesh whose `colors` are all there
is to it. Both are lit by the lamps of the grove
([`lamplight.ts`](../src/nightmareGrove/lamplight.ts)): every `torch` with `fire`
and every `grove…` piece with a lamp lights what is about it, however many there
are, and `dkind: "groveshine"` is light with no lamp to be seen (`w` how strong,
`rise` how far it reaches, 1 to 60 m, `color`). That light is worked out for a course that runs along the Z axis:
30 m to the left of X = 0 and 37 m to the right of it, over the height of its `grove-earth` (height 0 without any). Pieces that
stand elsewhere are still lit by the scene. `dkind: "grovesky"` is Nightmare Grove's own night: a range of mountains with a volcano, black before
smoke, and far lightning behind them. `p` is the height of its horizon; `pts` (`[from, to]`, metres down the course) are the stretches where the
leaves are open and it is to be seen.

`outOfBounds: true` on a solid mesh turns it into a surface that returns the
player: touching it ends the combo and puts him back on the last safe ground,
with no life and no score lost. By default that is a place he stood on a moment
before, close to the lip he came from. `to` (a feet point) names a fixed spot
instead, and `exitYaw` (degrees, 0 = -Z) the way he then faces: for a pool under
a gap that needs a run-up.

A `rail` that draws its own tube and stands 0.3 m or more over the ground is a bar: a body does not
pass through it. Met across his travel it is clambered over, up to 1.15 m high and only with somewhere to
come down past it: a vault with a hand on the bar that takes about 0.9 s (a gather, up and over, down, and
a landing that gives and comes back up). He crosses the bar slower than he came and has his own pace back
as he lands. On the board it is the same vault with the deck taken up in his other hand and put back
under his feet once the whole of it is past the bar: still on the board, and no slower after it. Leave
about 3 m of clear ground past such a bar for the landing. Met along his travel or end-on he has run into
it, and an ollie that does not clear it is a fall. `trip: true` sets a rail as a trip hazard (a crash yard's crossbar): it is never clambered and
keeps the older rule, so a fast skate into it goes over the bars. `coping: true`, `invisible: true`,
ropes, kerbs and lips are grind lines and keep the older rule as well.

A ledge met on the board that is too high to roll onto is gone up with the board, and he is skating
before, during and after it (`BOARD_LEDGE` in `src/player.ts`). No level data asks for it: it is read
from the geometry, wherever on-foot ledge grabs are allowed.

- **Clamber.** A top 0.27–1.25 m over his wheels. Ridden into from the ground (within about 53° of
  square to its face, closing on it at 2.5 m/s or more) or met in a board air (an ollie that came up
  short). He steps off onto one foot with a hand on the top and the deck in the other hand, goes over,
  and the deck is back under his feet as he tops out: about 0.4–0.5 s. He is let go at the pace he
  came with, within 6–16 m/s.
- **Ledge grab.** A lip more than 1.25 m over his wheels, up to 0.25 m past the on-foot ledge-catch
  reach (2.65 m at the default `ledgeReach`; `ledgeAssist` widens it as it does on foot). In a board
  air only: from the ground a face that high is a wall, and needs an ollie first. One hand catches the
  lip, his feet kick up the face, and he pulls over with the deck in his other hand: about 0.5–0.7 s,
  and he is let go at 85% of his pace.
- **What the top must be.** Level, standable and still, at least about 0.8 m deep along his line, with
  nothing standing on it in his way and no bar along its lip (that is the rail rule above). Leave 2–3 m
  of clear top past the lip at speed. A box's straight face is read, and an edge with no wall under it
  the way a ledge catch finds one; `wallpath` and invisible walls are not gone up, and neither are
  crates, moving platforms, slot steps or vert.
- **Where it does not happen.** In levels with `ledgeGrabs: false`, under a kite, in boss levels, the hub
  and always-skate parks; while Grind is held (that asks for the wallride or the lip's own grind), a
  wall plant has been pressed, or he is in a grab (held, or still being let go), in a manual, on vert
  or in a pipe. There the older rule holds: a slow ride into a face stops against it and a fast one is
  a fall.
- **In the middle of a trick.** A flip or a spin in progress ends as the ledge takes him (the deck is
  caught in his hand), and no trick of that air is landed through the move: a grab let go in time pays
  no speed burst on the top.

A top lower than 0.27 m is rolled or ollied onto as before, and an ollie that clears a top lands on it.

Moving platforms, moving rails and rope ferries accept `travelSign: -1` to
reverse their axis direction without changing their clock. Omitted or `1`
means the positive axis. Group quarter-turns rotate that signed direction along
with the geometry. A ropeswing's optional `travelPhase` controls the anchor's
ferry cycle independently of swing `phase`; absent values follow `phase` for
older files. Natural rope speed remains `speed: 0`, so length edits continue to
recompute the natural swing frequency.

The optional `atmosphere` object contains partial overrides of the **resolved**
fog, lighting, backdrop and draw-distance settings. Overrides apply after sky,
jungle and map defaults. Supported keys and bounds are defined in
`src/levelAtmosphere.ts`; unknown keys are rejected. Fog distances are bounded
by 5,000 m, intensities by 0–8, shadow strength by 0–1, and draw distance by
25–2,000 m. Colors are `#rrggbb` or three finite linear RGB values in 0–1; tuples
preserve native blended colors without quantization. Both authored fog
endpoints must be ordered. `backdrop` is `"sky"` (the default), `"painted sky"`
(distant ground fades into the painting itself, not into a flat fog color) or
`"fog"`. `hazeElevation` (0.02–1) works with `"painted sky"` while fog is on, in a level
without an `ocean`: it is how high the haze over the horizon reaches, as the sine of the angle where the
painting is clear, 0.26 unless the sky has a height of its own. `fogEnabled` and
`fallbackStars` are booleans. Fallback sky colors and sun placement apply only
when a painted sky is unavailable. `fallbackSunColor: null` removes its disc.
These settings contain no external assets or executable material definitions.

A `thorn` is visual warning artwork with a base anchor `p`, nominal `s` dimensions
(default `[2.14, 1.01, 2.26]`), `yaw`, glow `color`, and optional deterministic
`seed`. Its inspector and handles edit those values without inserting defaults
on selection. Clearing the seed restores the original variation. A separate,
smaller `pit` owns lethal collision; select both when moving or rotating the
whole hazard. Rotations preserve the thorn's variation and pulse timing.

Legacy `outline` and `pipe` primitives migrate to modern crate/vertramp data before building. Legacy layers migrate into named groups while preserving locks. Group duplicates, dangling parents, and cycles are normalized safely; nesting beyond 64 levels is rejected. Migration is idempotent. Ordinary courses gain a missing finish gate and trial stopwatch; bonus and hub HUD modes omit run-mode activators, and hubs do not gain an automatic finish gate. The optional `secretComboGem: true` metadata enables an explicitly authored `comboorb` for a secret challenge. Without that opt-in, migration removes the retired compulsory combo activators from old snapshots; it never adds one. Editor placement opts in automatically, and deleting the activator stays deleted. See [SECRET_COMBO_GEMS.md](SECRET_COMBO_GEMS.md).

Ocean `geometryVersion: 2` uses world Three coordinates and editor yaw consistently. Older ocean data migrates once while preserving its rendered footprint; changing between straight and node-based shorelines preserves the endpoint positions and sea side.

## Resource limits

These are upper ceilings; combined work limits can reject a file below an individual ceiling. They are defensive bounds, not a promise of smooth performance on every device.

| Input | Limit |
| --- | ---: |
| Single file, UTF-8 bytes before parsing | 32 MiB |
| Published pack / local store | 96 MiB |
| What a browser keeps for the whole site (every edited level is in there whole) | about 5.2 million characters. A library that does not fit is stored packed, which takes a tenth to a fifth of that |
| Levels in a pack | 128 |
| Components in one level | 10,000 |
| Dynamic hazard/enemy/animated mechanism components combined, pieces with `cue` or `turning` included | 1,024 |
| Crates / legacy outlines / metal crates combined | 2,048 |
| Checkpoints | 128 |
| Crate × checkpoint snapshots | 250,000 entries |
| Points or widths on one component | 4,096 |
| Points and widths across the level | 50,000 |
| Polygon points | 512 (4,096 for pit footprints) |
| Combined triangulation work estimate | 20,000,000 squared filleted points |
| Generated geometry/collision/decor work estimate | 500,000 units |
| Masonry assembly layout work across the level | 12,000 units |
| Polygon/rotated-slab collision scan estimate | 2,000,000 edge visits; also charged at 4 units per visit to the combined work budget |
| Vertices / triangles on one native mesh component | 4,096 / 4,096 |
| Native mesh vertices / triangles across the level | 400,000 / 400,000 |
| Commas and colons in one file | 6,000,000 |
| Terrain-support ray probes × component count | 2,000,000 |
| Terrain-support coarse raw triangle candidates | 32,000,000 |
| Terrain-support overlap estimate / cumulative actual BVH work | 2,000,000 |
| Authored path length, including closure | 20,000 m |
| Coordinate, size and ordinary numeric magnitude | 100,000 |
| Box dimension minimum | 0.0001 m |
| Combined groups and legacy layers | 512 |
| Group/layer IDs | Integer, 0–1,000,000 |
| Level/component/group/layer labels | 120 UTF-16 code units |
| Pack/import IDs | 1–80 ASCII letters, digits, `_`, `-` |
| Palette strings | 80 code units |
| Ocean longitudinal/lateral segments | 1,024 / 512, also limited by their product |
| Sand blocks / shoreline foam ovals | 256 / 512 |
| Unity sand texture maps across all styled meshes and sand blocks | 3 per Level |
| Vine strands per component | 64 |

Additional primitive-specific minima prevent invalid geometry and zero/negative timing periods. Spline estimates allow for overshoot; fallback paths, both terrain berms, scaffold planks/supports/rails, wall collision subdivisions and ocean vertex products contribute to the combined budget. A lexical preflight rejects nesting deeper than 12 (14 for packs), more than 100,000 containers or 6,000,000 separators (600,000 and 18,000,000 for packs), and raw string bodies beyond 1,536 characters before parser allocation. Braces and escaped quotes inside strings do not affect nesting counts. The plain-data copier separately bounds depth (12), visited values (6,000,000), object fields (128), and estimated memory (256 MiB), followed by an exact serialized 32 MiB limit. Names in the menu are trimmed and limited to 28 characters after validation.

The dynamic cap also includes crumbling platforms, sagging ropes, moving rails, trick gates, return portals and thorn clusters because these have per-frame runtime updates. Stationary rails retain their ordinary path budget.

`templeplatform`, `templewall`, `roofedtemple` and `hangingarch` expand their `s` dimensions into individual masonry parts. A constant-time conservative estimator beside those builders accounts for every wall course, paving cell, column and roof member, including damaged paving cells visited but omitted. Each layout unit also costs 8 units in the combined budget; the final `w` scale does not add parts. The native Jungle Ruins capture was measured at 48 assemblies, 6,822 emitted parts and 7,460 estimated layout units. Regression tests compare the estimator against actual builder output over 144 combinations of dimensions, damage and floor options, and the complete native capture remains importable.

For a `crumble`, optional `cycle` sets the seconds from the drop to the
return of solid ground. Omit for 10 seconds, use a value of at least 1
for a custom interval, or 0 to wait for a reset. The shake delay comes
before this interval. The deck has no collision during its return animation.

`pickupLift: true` on a rectangular Y-axis mover opens the deck around a
rider waiting on a solid floor. Width and depth must each be at least 2.4 m
and thickness at most 1 m. The top at the low stop is `p[1] - amp`, with
an intended floor 0.5 m below it. The floor is a separate piece. The
pickup panels are incompatible with orbit, spin, bounce and a brazier.

The optional mover field `pathYaw` rotates the entire travel path around
world Y in degrees after applying axis travel and orbit. The default is 0.
Deck `yaw` and `spin` remain independent. A plain `phasepad` also accepts
`yaw` in degrees. For `wall` and `wallpath`, `walkableTop` enables landing
on the visible cap. It defaults on for polygon walls and off for box and
path walls. Invisible and scenery-only walls have no landing surface.
Older editors that reject unknown fields require an update to import
files containing `pathYaw` or `walkableTop`.

Drawn walls and rotated slabs generate collision across their entire footprint. The old 240-slab cutoff and omission of spans narrower than 0.2 m are removed. Scan strips stop at polygon vertex heights, have at most 1 m of Z depth, and subdivide diagonal edges to at most 0.25 m of X movement. Their AABBs cover both strip endpoints, preserving thin branches without broad boxes across empty diagonal space. The import budget accounts for all strips, subdivisions and edge visits before construction; excessive footprints fail validation instead of silently losing collision.

Terrain support queries have three independent bounds. The coarse triangle count permits spatially separated native sand meshes while a fixed 8×8 triangle-bound occupancy estimate rejects coincident-face amplification. Before each real query, BVH bounds and leaf ranges are counted against a cumulative 2,000,000-unit budget. Dense fallback queries use exact buffer triangle counts. Nearest-only applies to the private support raycaster, not gameplay consumers. Source Island Hopper and Beachfront support generation remains valid. Exact runtime rejection is checked in disposable editor preflight before a changed draft enters history or the saved registry; imports already build a probe before adoption. Selecting a saved course also constructs a candidate before tearing down the current run. A failed selection leaves the old world active and reports failure. Explicit cloud-library restoration retains its requested registry replacement even when the selected replacement cannot build, and reports that the previous run was retained.

## Trust boundaries and failure behavior

`parseCustomLevelJson` is the single-file parsing entry point. It checks encoded byte size and lexically bounds nesting, container count, separators and string length before `JSON.parse`, then makes a bounded plain-data copy and validates the schema before migration or geometry construction. Reserved keys `__proto__`, `prototype`, and `constructor` are rejected anywhere. Non-plain objects, accessors, `toJSON` functions, cycles, sparse arrays, hidden properties and arbitrary metadata are rejected by the object-level API. Validation does not evaluate imported code or fetch imported URLs.

Migration is followed by a second complete validation of the canonical result, including clone work and serialized size. Added gates/mode objects, layer groups and expanded per-node widths cannot push an accepted file beyond its component, coordinate or resource ceilings. A shared-file wrapper title is normalized through the same migration path, including historical name-specific repairs, so importing and reopening it does not defer another data change.

`normalizeUserLevelEntries` validates a complete pack before replacement. Its serialized byte budget includes array brackets and separators. Invalid entries, duplicate IDs or oversized packs reject the entire operation and keep existing local work. Prepared changes contain opaque internally owned immutable snapshots; forged tokens, intervening target changes and changed library capacity cannot reuse acceptance. Save/copy/rename align the exported title after applying legacy migration in the original name context; unchanged autosaves retain old byte-equivalent data. Startup recovery can salvage individually valid entries from an older/corrupt local store. Legacy single-slot adoption uses the same parser and retains invalid or unpersisted source slots for recovery. A browser storage quota failure retains the validated session copy so it can still be exported; it must be surfaced as unsaved by the UI.

The in-memory registry owns deeply frozen, validated entry trees. `getUserLevels()` returns a shallow list snapshot; `findLevel()` and `levelList()` may expose the same immutable entries. Use `getEditData()` or `normalizeCustomLevelData()` for an isolated editable copy and save changes through the registry APIs. Only exact registry-owned frozen identities reuse validation, canonical JSON and cached UTF-8 byte counts; arbitrary frozen objects, copied wrappers and replacement entries still receive full validation. Every replacement still checks duplicate IDs, count and total serialized bytes, including reused entries. Unrelated levels therefore avoid repeated copying during an edit while retained snapshots cannot mutate newer revisions.

Published pack downloads are streamed with a byte cap, a timeout and strict UTF-8 decoding before parsing. Restore applies only a completely validated version-2 pack. Single-file UI reads also check `File.size` before loading the file into memory. Level names and labels remain text: display them through `textContent` or escaped markup, never as raw HTML.

These checks cover the format and resource-expansion paths exercised by the regression suite; they do not constitute a guarantee against every browser, renderer, or dependency vulnerability. Keep Three.js/browser dependencies reviewed, and update work accounting when adding any builder that expands authored input into meshes, colliders, lights, particles, paths, or network requests.

## Editor audit and conversion limits

The editor exposes native components, indexed mesh vertices, path knots and level-owned ocean/sand/foam controls. Moving an owner also moves its return point (portal, bonus lift or returning surface), timber support floor and shelf waterline. Search, responsive exclusive docks, persistent save/error feedback, bounded history and canonical working data keep editing state aligned with the preview and export. Numeric edits commit on change, blur or Enter; Escape and pointer interruption cancel unfinished gestures.

The audit adds gameplay-preserving representations for campaign maps, bonus entrances, traffic roads, continuous coast blockers, tumble volumes, irregular ground triangles and curved oceans. Runtime tests cover collisions, gaps, transforms and the supported gameplay relationships. The diagnostic `--strict-hand-built` object comparison still reports differences for legacy hand-coded scenes: some custom material/theme effects and manually emitted visual-only scenery do not have complete capture parity. Opening and closing without editing retains the original built level exactly. Do not interpret the ordinary round-trip suite as proof of pixel-identical conversion of every legacy scene.

## Validation

For a layout edit run `npm run check:levels -- <level-id>` and play the changed path.
When the format changes, check the [editor contract](EDITOR_ROUNDTRIP.md) and choose a test that uses the affected path.
For example, `node tools/test-level-security.mjs` tests rejection of unsafe imports and atomic pack replacement.
Try a user-created level in the browser and confirm that its data survives the change.

## A first-steps course

These fields came with [Shore Thing](SHORE_THING.md), the first level anybody should play. All are optional, and leaving one out changes nothing.

| Field | On | Meaning |
| --- | --- | --- |
| `gentle: true` | the level | No trial clock, no gem for the boxes, and no life lost in either play mode. An enemy knocks him back the way he came, and he has another go. Holding Jump with the stick gets him on the board at any pace, also where he has run into something meanwhile; before he has a board he walks on with Jump held. A trick that is finished too late is a wobble and not a fall, and over a pool the board cannot be thrown away. There are no wallrides and no stalls on a pool's lip, and a board steered into a containment wall goes on beside it. On a rail seen from the side only a push against the tip counts, so that a thumb already on the stick does no harm. Whoever hangs from an edge climbs it with a push up or toward it, and is never moved along it |
| `lostBoard: [x, y, z]` | the level | Where his board lies waiting, in a shaft of light. He has none to ride until he comes through that light, running or jumping. Restarting the level puts it back; skipping to a checkpoint beyond it gives it to him |
| `ledgeGrab: false` | `platform` | Keeps the platform solid but excludes its rim from automatic ledge grabs. Use this for an overhang when nearby halfpipes still need their on-foot run-up moves. |
| `feetOnly: true` | `platform`, `trampoline` | Prevents a board-assisted ledge climb onto the surface. Riders can roll onto it and runners can mount manually on top |
| `crawlUnder: true` | rectangular `platform` | The underside checks headroom. Leave 1.35 to less than 2.55 m above a lower floor for a crawl passage. The rider has to step off. An on-foot slide needs 1.78 m. It finishes in a crawl under the roof. Letting go of Crouch or pressing Jump keeps the player low until clear. The top is a normal deck. Use a multiple of 90° for yaw and a thickness greater than 0.25 m. |
| `strapped: true` | `crate` (wood) | A body slam breaks each reinforced crate whose centre lies within `slamRadius` of the player in XZ (default 3.41526 m), from 3 m below to 0.6 m above the struck lid or landing. Crates do not relay the hit. |
| `wobble` | `rail` | How restless the balance needle is on it, 0 to 1. The default is 1, a bare bar |
| `drive`, `settle` | `rail` | The pace (m/s, 0–30) up to which it draws a slower grind, and how hard (m/s², 0–60) it lets a faster one fall back to that. With both, everybody rides it at one pace, on foot and on the board: for a puzzle on pipes that is timed |
| `cameraFollowLead` | `camnode` with `cameraFollowDistance` | He stands this share of half the picture's width left of the centre, 0 to 0.7, so that more of what is coming is in view |
| `cameraFollowAcross` | `camnode` with `cameraFollowDistance` | How much of his way to either side of the volume's middle line the lens goes along with, 0 to 1 (default all of it). On a narrow lane with something to read beside it: he moves across the picture and the picture stays |
| `swell: [x0, x1, before, after]` | `ocean` | Waves `before` times as high seen from world X up to `x0`, and `after` times from `x1` on |
| `ribbonStep` | `ocean` with `ribbonFocus` | Outside that interval the rows of the sea are at most this far apart, 4 to 1000 metres. For a sea with waves all along a course |

## Floating rock terrain and flexible ropes

Nightworks uses existing `platform`, `mover`, `phasepad`, `rail`, `ropeswing` and `decor` components. The built-in `dkind` values `nightplateau`, `nightlongisland`, `nightsteppingrock`, `nightphaserock` and `nightrockridge` select fitted rock surfaces. Platforms retain centre-based `p`; mover and phase-pad `p` remains the top. Their `s` gives width, hanging depth and length. Collision and visible geometry share the fitted mesh, including the irregular planar rim. A `rail` with `nightrockridge` has a physical moving rock body along its grind path. A `mover` with one of these rocks may go round a ring with `orbit`, like any other mover: the rock stays level and carries whoever stands on it. `nightanchorrock` and `nightdistantarch` are decorative assets.

`ropeswing.travelPhase` optionally sets the travelling anchor's phase in radians independently of its swing `phase`. Omission retains the existing shared-phase behavior. The editor exposes this as “ferry phase”. Flexible rope rendering is global; no additional generated scripts, URLs or material definitions enter level data.

A `rigging` net can carry TNT, Nitro and fruit. Put the net and each item in the
same group. Place a charge with its back face touching the net at rest, within
8 cm of the ropes. Crate positions mark the bottom of the box. Keep the centre
between the outer ropes and within the height of the net. Place fruit up to
0.8 m in front of the ropes. The fruit, explosives and their contact boxes follow
the rungs as the net swings. Ungrouped items stay independent. The two nets in
`src/levels/ancient-gates-puzzles.ts` show both climbing routes.

In a `shopifySet` or `shopifyPark`, a plain `trampoline` with `tex: "wood"` keeps
the timber frame and knotted rope bed. Its `bounce` still controls the launch.

A `camnode` with `cameraView: true` is a fixed-view volume rather than a point in the camera spine. `p` is its centre; `s` gives local width/height/depth; `yaw` rotates the volume and view using Three.js Y rotation (0 looks toward -Z, -90 toward +X). `radius` is the boundary blend distance. Ordinary camnodes retain their existing meaning. View volumes do not create collision or travel-zone input remaps. Within levels using these volumes, continuously held directional input retains its camera frame through camera turns; releasing or deliberately changing direction adopts the current view. The editor exposes the volume's dimensions, view yaw and blend distance.

A view volume may also author the shot: `cameraPosition` and `cameraTarget` give its eye line, `cameraFov` its lens (never wider than the rig's own), `cameraFollowDistance` how far the eye stands from the player and `cameraKeepDistance: true` holds that distance instead of letting the side-scroll rig pull in. The close rig stops at 18 m. `cameraTelephoto: true` (only accepted together with `cameraKeepDistance`) lifts that limit to 100 m, for a **long lens**: the same frame taken from far back through a narrow `cameraFov`, so depth behind the play plane barely changes scale and the picture reads flat. Side Pipe Lab frames its whole course this way (52 m through 18°, the frame an 18 m view has through 49°). The normaliser rejects the flag on a view that does not keep its distance. `cameraEaseSteps: true` (only with `cameraFollowDistance`) is for a view over ropes and bars: hands that close on one set him over by up to a metre in a single step, and the picture takes that in over a quarter of a second instead of jolting. Up to 13 m/s it follows him to the step; whoever rides faster than that is followed a little behind.

### Set pieces and directed chases

Ripcord River (Grey Box) is the worked example by day, Rolling Bones (Grey Box) the one by night: between them they use all of this
except `courseCamera` and the `delay` of a release. Points are
`[x, y, z]` in world metres. A point that names a place on the road is projected onto `boulderChase.path`. Set pieces work in a level
without a chase too, but there `quake` is only felt where there is mined ground, and only a loose `stone` counts as a boulder.

**`cue`** makes a `mesh` move or break once. It is authored where it matters: where it lands (`from`) or where it
stands until it goes (`to`, `burst`).

| Field | Meaning |
| --- | --- |
| `by` | `"runner"`: the rider enters `zone`. `"boulder"`: a boulder touches the piece, or enters `zone`. `"blast"`: the fire of an explosion reaches the piece, or `zone` (not for a stone, a bolt or a lamp). `"checkpoint"`: he takes the checkpoint box that stands in `zone` (not for a stone, a bolt or a lamp). In a time trial there are no boxes, so it never goes off; after a death at that box it plays again from the start. Good for a sign that says *saved*, not for ground he needs |
| `zone` | `[x, y, z, width, height, depth, yaw?]`, centred, each side at least 1 m. Required for the runner, for a checkpoint, for `from`, for a stone, and for a boulder that is to set off a bolt or a lamp |
| `visit` | `"first"`: plays once a visit to the level; on every later try it has already happened. `"again"`: only on those later tries. A long opening and a short one can so share a place |
| `holds` | `true`, with `by: "runner"` and `to` or `burst`, for a piece in sight: from its trigger until it leaves or breaks it has hold of the rider. He stands still, and can jump |
| `delay`, `shake` | Seconds before it starts (0–30), and how many of them it trembles (never more than `delay`) |
| `from` / `to` | `{move?, turn?, axis?, pivot?}`: a shift in metres (±400) and a turn in degrees (±3600) about an `axis` (three numbers from −1 to 1) through a world point |
| `seconds`, `ease` | Length of the move (0.05–30, default 1.2); `"fall"` (default), `"slide"`, `"launch"` or `"linear"` |
| `burst` | Breaks into the mesh's separate blocks, thrown at this speed (0–60 m/s). With `from`: whole once it has landed, until a boulder or an explosion reaches it |
| `lasts` | With `from` and `burst` or `to`: seconds it stays after it has arrived (0–60). Then it breaks, or leaves, by itself |
| `back`, `leaves` | With `from` and `to`: seconds (0.05–30) and ease of the way out (default: as it came) |
| `hidden`, `gone` | Out of sight before the cue (a solid piece only if it arrives, with `from`); out of sight after the move (`gone` needs a `to`) |
| `quake`, `dust` | Camera rumble (0–1); clouds of dust (0–12, default 1 for a solid piece) |
| `sound` | `"bell"`, `"knock"` (bone or wood) or `"groan"` (stone turning on stone), heard where the piece lands, breaks or starts to leave |

A piece has exactly one of `from`, `to` and `burst`, except that `from` may add `burst` or `to`. With `from` and `to` it comes, carries
whoever is on it, and leaves when a boulder reaches it or its time is up. A solid piece that arrives turns solid when
it has landed; one that leaves stops being solid when it goes. The blocks of a `burst` fall to whatever ground is really below them.
He runs, rides, lands, grinds and hangs on a solid piece as on any other, and lets go of it when it goes. But a step of more than
about half a metre up onto it stops him on foot, and his board does not come to rest on it: a jump gets him up. Boxes on a piece that
goes stay in the air. A solid block that lands on him takes him in unhurt, and he can walk out of it.
`cue` cannot be combined with `breakable`, `outline`, `loopRadius`, `cloudRoad`, `swimDepth` or `bridgeSpan`, with `invisible` only on a
piece that leaves (`to` and `gone`: an unseen wall may stand in his way for a moment), and neither
`cue` nor `turning` with the painted parts (`paint`) of a `toonPark`.

A `stone` with `pts` (points on the floor) needs a `cue`, and a stone with a `cue` needs `pts`: it rolls that route once at `speed`.
Its cue takes `by`, `zone`, `delay`, `hidden`, `quake` and `dust`. Set `hidden: false` to show it perched at the first point
through the delay. It is harmless until it rolls. Omitting `hidden` keeps it out of sight until it moves. Its default radius is 4 m.

A `torch` may have a `cue` with `by`, `zone`, `delay` and `visit`: it goes out then. With `cold: true` it stands dark until its cue
lights it.

**`turning`** on a `mesh` with `solid: false` keeps it turning for ever: `{axis, speed}`, degrees a second (±1080) about an axis
through `p`. A `mover` with `orbit` may turn the other way with a negative `speed`: that is how a wheel carries its buckets.

A `rail` accepts the same `turning` field. For example,
`"turning": { "axis": [0, 0, 1], "speed": 23 }` turns the bar in the XY plane about
its `p` at 23 degrees per second. The drawn tube and grind path turn together.
A rider dropping straight down can catch either tip. A positive `drive` pulls the rider through
the rising part of the turn without losing speed to gravity. Keep `amp` at zero.
Leave `floating`, `dkind`, `wreck`, `bridgeSpan` and `minefieldTrap` off the
turning rail. Turning rails are unavailable inside `toonPark`.

**After a death** the course looks as it did where he starts again. What the rider himself set off behind that place stays as it
fell. Everything a boulder breaks is whole again from where the next boulder waits. In a level without a chase, whatever had happened
when he took his checkpoint stays. L, the key that skips ahead, sets off what the rider would have passed; in a level without a chase
it leaves the pieces as they are, but for those along the flights of a kite that the course hands him (`kiteRoute.pickup`). K, the key
that steps back, puts everything as it was when he took that checkpoint; at one he only ran past, as at the last one he took before it.

**In the editor** a set piece stands where it is authored, whole and in sight. Moving, turning, scaling or copying it takes its zone,
hinge and route along.

**`boulderChase`** also takes:

| Field | Meaning |
| --- | --- |
| `releases` | One per chase (shelters + 1), or `null` for the ordinary one. `{from, at, drop?, rolling?, delay?, quake?}`: the boulder waits at `from`, and the rider passing `at` sets it off, `delay` seconds later (0–10). `from` comes before `at` on the road. `at` lies between the exit of the shelter before this chase and the entry of the one after it, and `from` no further back than the entry of the one before and at least the boulder's radius and 0.75 m short of the entry of the one after. It falls from `drop` metres (0–90, default 13), or with `rolling` appears already at full pace, out of sight until then (its `drop` is 0 unless given) |
| `paceKeys` | Up to 256 `{at, pace}` in the order of the road (2–35 m/s), eased from one to the next: the boulder hangs back where the road asks for most and closes up where he is fast. A chase without keys keeps its pace from `paces` |
| `shots` | Up to 256 keyframes `{at, distance, height, fov, orbit, lead, lift}` for one continuous camera, eased from one to the next along the road. `orbit` is degrees anticlockwise seen from above: 0 is ahead of the rider looking back at him, 180 is behind him. `lead` and `lift` move the point it looks at, down the road and up. In a `sideOn` zone film from the +Z side (the way runs to the right in the picture): the stick is read in the picture there |
| `courseCamera` | Up to 16 stretches `{from, to}` filmed by the course's own cameras, such as a side-on `zone` |
| `brink` | Where the last boulder rolls off an edge. The road may go on beyond it, out of danger |
| `look` | Grey boxes only. `{color, band?, face?, glow?}`, colours as `#rrggbb`: the boulder's colour, and a ring round it that shows how it rolls. `face: "holes"` drills three finger holes into it, as into a bowling ball; `face: "skull"` makes it a skull with burning eyes (`glow`), of at least 2 m radius; `band` is then the colour of its hollows. A release may have a `look` of its own |
| `light` | 1 to 128 keyframes `{at, …}` in the order of the road for its light, eased from one to the next. Every field may be left out and is then the level's own `atmosphere`: `fogNear`, `fogFar`, `fogColor`, `ambientSky`, `ambientGround`, `ambientIntensity`, `sunColor`, `sunIntensity`, `fillColor`, `fillIntensity`; `sky` (brightness of the sky, 0–3, default 1), `flashColor` (what lightning gives it, default a middle lilac), `rain` (share of the level's rain, 0–1, default 1), `distant` (how often and how brightly it lightens by itself far away, 0–1, default 0), `rider` (a soft light that goes with the rider, 0–1, default 0: for places as dark behind him as he is), `far` (metres to where nothing is drawn any more, 20–12,000, default the level's `drawDistance`) |
| `facing` | `"road"`: wherever the rider is put back, he looks along the road. Without it he looks north, whichever way the road runs |

A shot leaves out what is ordinary:

| | `distance` | `height` | `fov` | `orbit` | `lead` | `lift` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Range | 3–90 m | −20–80 m | 20–85° | ±360° | −60–80 m | −30–60 m |
| Default | 32 | 9.5 | 48 | 0 | 3.5 | 1.6 |

A release may also have:

| Field | Meaning |
| --- | --- |
| `thrown` | `{hand, seconds}` instead of `drop` or `rolling`: the boulder is out of sight until it leaves the hand (`[x, y, z]`, its middle), flies in an arc for so long (0.5–8 s) and lands at `from`, which may then lie up to `9 × seconds − 4` m beyond `at` and before the end of its chase |
| `radius` | Metres from its middle to its rim (2–14), where this run's boulder is not like the others. The course's `headStart` must be at least twice that and 4 m |
| `roll` | Degrees a stone with a face has already rolled forward where it sets out (±360), so that it looks at the rider where it should. It turns once in every 2π × radius metres |
| `turns` | Seconds a skull that has got stuck in its shelter takes to turn over until it looks at the rider (0.1–10, default 0.5) |
| `breaks` | Seconds after it has got stuck until it is gone (0–60; with 0 it hits no door and makes no sound). What flies is a set piece of its own: `by: "boulder"`, `hidden: true`, `burst` |

`shots` replace the automatic framing of shelters and releases. A shelter may be 18 to 480 m long. The boulder breaks only the
crates that its own body reaches.

**A held stick keeps its meaning.** In a chase with `shots` the picture may swing round him while he rides. A direction held through a turn
of about 70° or more goes on meaning what it meant until he lets go or pushes another way.

**Lightning.** A `bolt` strikes the place `p` when its `cue` fires (`by`, `zone`, `delay`, `visit`, `quake`, `dust`), or again and
again on a beat. `src/storm.ts` runs it on the fixed step. Its settings stand in `bolt: {…}`; all are optional:

| Field | Meaning |
| --- | --- |
| `every`, `phase` | Instead of a `cue`: strikes every so many seconds of the level's clock (1.5–60), starting so many seconds later (0–60), while the rider is within 600 m |
| `reach` | With `every`: only while the rider is within so many metres of `p` (10–600). The beat then counts from when he comes, also after a restart: the first stroke falls `phase` seconds later. For a beat that belongs to one place of a long course |
| `shows` | A name of 1 to 40 letters, digits, spaces, `_` or `-`. Meshes with `solid: false` and `seen: "that name"` are in sight only in the light of this bolt. Such a mesh is scenery: it has no `cue`, `turning`, `breakable`, `outline`, `invisible` or `swimDepth` of its own, and nobody falls against it |
| `flash` | How much of the night it lights, 0–1. Default 1; a ring that shows nothing lights the road around itself and the rest only by 0.22 |
| `seconds` | Until it is dark again (0.3–2, default 0.62). The light has two pulses |
| `mark` | Radius of a burning ring on the road (0.5–12 m). Whoever is inside when it strikes is thrown, also in the air; it reaches 0.3 m past its radius. It leaves a scorch that glows and cools |
| `wire` | With `mark`: 2 to 64 points in the world: a thin line of the same light that leads to the ring and is seen before it |
| `warn` | With `mark`: seconds in which the ring burns up before the strike (0–5): on a beat (default 1), or during the `delay` of the cue; there it is out of sight until then |
| `high`, `lean` | Height of the cloud it comes from (10–600 m, default 130), and how far aside that is along X and Z |
| `thunder` | How loud, 0–1. It arrives later the further away the bolt is |
| `still` | `true`, with a cue `by: "runner"` that has a `delay`: it strikes only if he is still in the zone when the delay is over; if he has left, it waits for him anew. Something to see for whoever stands still |

For 1.2 s after a flash has begun no other bolt lights the night, except that one with `shows` takes the light over, without a second
pulse of its own; and a flash that begins within a second of the last pulse has no second one either: never more than three pulses of
the whole picture in a second. The far light of `distant` keeps out of the way as well. After a death in a
chase, what struck behind the place where he starts again has struck, unless the next boulder rolls there again; in a level without
a chase all bolts and lamps wait again.

A targeted level check validates the requested greybox with the in-game editor.
The optional `npm run check:greyboxes` audit checks every greybox JSON file and identifies rejected parts.

### Mined ground

`minefields` on the level is a list of fields: `{id, p, s, …}`, `p` the middle of the ground and `s` its width and depth. A field is of one of
two kinds. At most 32 fields, ids 1–1000, sides up to 500 m, and 50,000 m² of pressure fields in all.

**A pressure field** (no `charges`) is one trap: a step anywhere outside its `spots` (`[x, z, radius]`) and `rectangles` (`[x, z, width, depth]`)
sets the whole of it off at once, and so does a rail whose `minefieldTrap` is its id.

**A field with `charges`** holds explosives buried one by one, 1,600 at most in a level. Only the one stepped on goes off, after a click and a
fuse, and takes along what its blast reaches. A rail whose `minefieldTrap` is its id is wired to what lies within 2.4 m of it: that clicks when he
takes hold and goes as one, after the `fuse`, or as soon as he is `stride` metres on along it. In time off it again, and he lives.

| Field | Meaning (default) |
| --- | --- |
| `fuse` | Seconds from the click to the blast, 0.2–8 (0.9) |
| `stride` | So many metres on from the click over the same lit ground, on foot or through the air, and it goes off at once, 0–40 (0: only time counts) |
| `land` | Seconds left to whoever comes down on it from a jump, 0–8 (as for a step) |
| `ripple` | Seconds a charge takes to answer a blast that reaches it, 0–2 (0.1): the pace of a chain |
| `blast`, `shove` | Radius of one blast, 0.5–7 (1.7), and how far beyond it a body is thrown over unhurt, 0–4 (1.6). TNT under a plate kills whoever is on the plate and nobody beside it; there `blast` is only what it takes along |
| `soft` | Legacy `true` values round-trip with saved charge fields. This flag has no effect on mounting or riding. |
| `lamps` | Up to 8 lamps over the field, `[x, y, z]` with `y` the ground under them. Each burns until he has come past it, and burns again on the next try (see `veil`) |

A charge is `{p, …}`, `p` the point of the ground over it:

| Field | Meaning |
| --- | --- |
| `kind` | Absent: TNT. `"nitro"`: kills at a touch, and always glows. `"dud"`: nothing is under its plate; it gives a little under a foot, knocks and stays down. `"rotten"`: nothing explosive, and nothing that bears him: it breaks at a touch and he goes through it to whatever is below. Neither of these takes `patch` or `wake` |
| `show` | How much of the bundle stands out of the ground, 0–1. 0: only the heap of earth over it |
| `plate` | `[width, depth]`, 1.2–14 m: a bed of dug earth it lies under. A foot well inside sets it off. The edge forgives 0.4 m where there is good ground beside it, and nothing where another wrong bed lies against it |
| `patch` | Charges of a field with the same number are wired together: one click lights them all, and they go as one |
| `cover` | What lies over the bed in place of dug earth: `"hatch"` (planks), `"tray"` (a round rice basket), `"iron"` (corrugated sheet), `"leaves"` (a star of banana leaves), `"slab"` (cast concrete), `"stump"` (a round log on end) and `"pallet"`. With `show` a hatch is broken, and the bundle is seen through it. Picture only: what bears him on a stump or a pallet is a body of the level |
| `lid` | `[to the right of p, width, depth]` of the cover itself, where it is smaller than the ground it answers for |
| `wake` | Goes off by itself, once, when the player first comes this near (metres) |
| `bare` | No bed is drawn for its plate: the level's own ground lies over it |
| `deep` | Too deep for a foot and never drawn: it goes with a blast that reaches it, and then its whole patch goes too. A cord under the ground |
| `drawn` | `false`: nothing is drawn for it at all; the level shows by its own means what lies there. Nitro of this kind goes off where his foot met it, not in the middle of its plate |
| `veil` | Nitro with a `cover`: the number (from 1) of one of the field's `lamps`. As long as that burns its light drowns the green that comes from under the cover |
| `tilt` | `[about X, about Z]` in degrees: how the ground lies there. Picture only |

What had gone off when a checkpoint was taken stays spent on a retry, and so does all that was bound to go in the same chain. A piece of grove scenery (`decor`, `dkind` `grove…`) with `minefieldTrap`
stands until every charge of that field has gone. Nightmare Grove is the worked example: [its own page](jungle-minefield/README.md).

**`torch`** with `fire` (`"torch"`, `"bonfire"` or another arrangement of the Fire Lab) burns one of the lab's living flames in place of the three
cones. `w` 1 is a torch 1.4 m tall. Put about a dozen in one view at most.

**`light`** on a level that runs toward -Z is its light written along it: up to 64 keyframes `{at: [x, y, z], …}`, each further toward -Z than the one before, with
the fields of a chase's `light` ([above](#set-pieces-and-directed-chases)). `rider` is the soft light that goes with him, and `far` how many metres off
anything is drawn at all (default the level's `drawDistance`): a course that is closed in for most of its length and opens on a view in
one place need not draw all of itself in the others. **`landingMark: "pool"`** shows where he will come down by a soft pool of light
instead of the game's yellow cross, for a level whose clues use a cross to say "not here".

### Roads ridden downhill

`downhill` makes a level's course a road that is ridden at speed ([LOW_ROAD.md](LOW_ROAD.md)). The road is read from the level's own ordered `camnode`s, which must run along its middle on its surface. At least three are required, not counting nodes that carry a camera view. `halfWidth` (1.5–20 m) is the distance from the middle to where the riding surface ends. Optional `forgiving: [until, gone]` names two metres along the road: a tuck held through a bend is forgiven up to the first, less and less after it, and not at all from the second. Optional `traffic` is a list of at most 64 meetings, each placed by `at`, the metre where the rider meets it: `{kind: "cart", at, way: "up" | "down", speed, lane?}` with a `speed` of at most 25 m/s, `{kind: "stones", at, from: 1 | -1}` and `{kind: "cones", at, side: 1 | -1, length}` with a `length` of 10–200 m. Sides are 1 for the right of a rider going down and -1 for the left. Carts keep to the right as they drive. They steer round roadworks, stones that have come down, every `crate` or `checkpoint` on the road and any `rail` that comes in over it, so leave 2.6 m of asphalt free beside each. Where a thing leaves room for only one cart at a time (roadworks, stones, a `crate` less than 2.3 m from the middle that a cart cannot pass in its own lane), one waits for the other: keep 80 m of free road between two such places, and 130 m where `halfWidth` is over 5, or both may wait for good. Where carts drive both ways, do not set crates on both sides within 30 m of each other, unless they stand 3.1 m or more from the middle. Optional `earth` (`#rrggbb`) is the colour of the stones that come down and of the dust; the ground itself is not painted by it, so give it the colour the ground has there. The level is filmed by [the road's own camera](../src/downhill/camera.ts), and its other camera fields have no effect, except a camera view (`cameraView`), which still takes the shot inside its volume. The clock stops at the `gate`'s distance down the road, across the asphalt and 20 m of the ground on either side. Then he slides to a stand, up to 30 m farther on, or some 70 m after the longest jump over the line, and the run is over: leave 80 m of clear road behind the gate. A level without the field is ridden exactly as before.

A downhill lane node can set `w` to the **full** riding width in metres (3–40).
The width interpolates between nodes. An omitted width uses twice `halfWidth`.
Keep each node at the height of its road so landings on stacked roads pick the correct leg.

The following `downhill` settings also apply to campaign courses.

| Field | Effect |
| --- | --- |
| `surface` | Pavement by default. Use `"dirt"` for gravel and dust or `"cloud"` for mist without tyre marks or grit. |
| `manuals` | Set to `true` to allow up/down flicks for manuals at speed. |
| `fatalEdges` | Set to `true` for roads with no shoulder. Rolling off costs an attempt. The finish spans only the road and excludes active falls. |
| `freeSkate` | Up to 32 rectangles in the form `[minX, minZ, maxX, maxZ]`. Inside one, the regular board and course camera take over at the rider's current speed. Place the boundaries on straight, supported ground. A fall or finish in progress runs to completion. |

### Lava that rises

A mesh with `lethal: true`, `solid: false` and `burns: true` is a sheet of lava. It burns a player whose feet are more than 12 cm under its surface, whatever floor lies between, and needs no water style. A `cue` with `from` may bring it up, along or round a bend: draw it where it ends. The highest sheet over a player counts, so keep its outline clear of anything he may still stand on, ride or fly over below its last height. Leave no checkpoint between the trigger and that height, because a restart there finds the sheet at its end. The game checks the sheet on every step of play. Run `node tools/test-rising-lava.mjs` after a change to it. A sheet that is out of sight burns nobody: before a `hidden` cue, once it is `gone`, after a `burst`.

### Playable water

For a swimming pool, give a non-solid, non-lethal mesh the material style `water` or `jungle-stream` and a `swimDepth` of 2–100 metres. The water triangles define the shoreline.

A flat `water` mesh with a solid colour can also have a `tide`. Draw it at low water. A nearby player starts the clock, which the renderer, swimming surface, current and moving crates share. The [second footprint in Sunset Safari](SUNSET_SAFARI_GREYBOX.md#riding-the-flood) starts at high water.

```json
{
  "tide": {
    "id": 1, "rise": 3.85, "low": 3.3, "travel": 1.9, "high": 3,
    "current": [2.55, -0.3], "wake": 21, "start": "crest"
  }
}
```

- Give each pool a unique integer `id` from 1 to 1,000,000. The trigger distance `wake` is 0–200 m from the initial bounds. The surface travels up by `rise` metres (greater than zero, at most 20). Set `swimDepth` deep enough to cover the rise and the intended dive below the low mark.
- The `low` and `high` holds and each one-way `travel` take 0.5–120 seconds each. Omit `start` to begin at low water. Use `"crest"` to start carrying crates immediately, or `"drain"` to lower the water onto the original layout first.
- `current` gives world X and Z velocities in m/s, with a combined speed of up to 6. Foam shows the downstream direction. The current only moves swimmers and fades with the water height.
- If the bank has a low notch, set `spill` to its height above low water in metres (0–20). When the water clears the notch, the visible sheet falls just outside the edge. Bury the other edges in the banks. For an unchanging stream, point the current out through the notch.
- For alternating feeds, add `channels` to the tide and keep `spill` below `rise`. The outlet always drains in its own direction. The approach to the outlet pulls swimmers towards it over the last 5.8 m. Put the actual drop and lower lethal water or pit in the course geometry.

```json
{
  "channels": {
    "falls": [[-13, 0, 14, 5, 6], [13, 0, 12, 4, 5]],
    "outlet": [13, -8, 3, 0],
    "waves": [1, -0.9, -0.82]
  }
}
```

- Each waterfall entry gives world X and Z offsets from the mesh origin, the height of the lip above low water, the width of the lip and the horizontal distance the jet travels to low water. Author two lips above the crest, each 0.25–40 m wide, with a positive throw of up to 60 m. The first fall follows `current`, the second goes the other way. Check the full arc for obstructions. The sheet and its foam meet at the actual water height.
- `outlet` gives the centre of the opening as world X and Z offsets from the same origin, then the outward X and Z normal scaled to half the opening width (at least 0.5 m). Mark the two ends visibly.
- `waves` gives 2–8 nonzero multipliers from −1 to 1. Positive values run the first fall, negative values run the second. The first wave carries boxes from the first layout to the second. Match every crossing, including the return to the original positions, to its wave. Use a nonzero current.
- For a visible wood, Nitro or TNT crate, `"drift": {"pool": 1, "stops": [[3, 5], [2, -1]]}` gives three landings. The first is the authored position. Each of the 1–7 additional stops gives an XZ offset from that same position, up to 96 m away. The last layout leads back to the first. Use the same number of stops on all crates that move together. Keep dry landings level with the original one, and leave the crossing clear at high water.
- A lit TNT keeps its fuse and detonates at its current position. A wave moves only surviving crates. A retry keeps banked crates broken, restores switches to their checkpoint state and restarts each pool in its authored phase.

An `ocean` may opt into swimming with `swimBounds: [minX, minZ, maxX, maxZ]` in world Three XZ coordinates. The four finite values must be ordered and within the existing coordinate limits. The bounds describe playable water, independently of the longer visual horizon. Actual surface height uses the ocean wave sample. Omit this property to retain a presentation-only ocean. See [SWIMMING.md](SWIMMING.md).

`cameraRig.holdJumpHeight` optionally anchors a jump to the takeoff, easing the rig into the next landing. Set `cameraAirLift` to choose how much of the jump the camera follows. A value of 0.35 works on Sunset Safari. The same height drives authored follow views, including over moving water. A presentation-only camera node with an authored eye and target can set `cameraFollowCourse: true` to follow the live rig’s smoothed heading while keeping the authored pitch and distance.

`cameraLookAhead` is an optional level-wide presentation distance in metres (0–30). A positive value keeps that point ahead on the ordered camera lane in view, using the same branch cursor through crossings. It changes the shot’s yaw and trailing position without changing local course input, replay heading, pitch, lens, or physics. Omitting it keeps the existing camera. Native capture, copies, imports and saved-level migrations retain it.

`trampolineCamera: { weight, sideTilt }` is an optional level-wide setting of the trampoline camera (`src/launchCamera.ts`). Without it the shot comes in with the height of a launch: about a tenth of it under 12 m, all of it from 55 m, so a course of small nets hardly shows it. `weight` (0 to 1) is the least of it any trampoline of the level gets. `sideTilt` (0 to 60 degrees, optional) is for side views, which otherwise keep their angle: the shot is lifted over the rider by that much at full weight and looks down at him and his landing, still square to the line he is on, at the same distance and through the same lens. Input, physics and replays are untouched. Pier Pressure uses both.
