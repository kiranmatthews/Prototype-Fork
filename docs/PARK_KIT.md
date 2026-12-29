# Park kit: sculpted skateparks from code

`src/parkKit/` draws the ground a skatepark is made of: bowls, gullies, spines, terraces, stairs, ledges, waves. Its output is
ordinary level components, so the level editor, the validators and the exporter read such a park like any other course.
Its users are the grey boxes of the Motu Beach Invitational (`src/levels/motu-beach-park/`) and of the Deadwater Cup
(`src/levels/deadwater-cup-park/`).

A level built with it carries `toonPark` ([level file format](LEVEL_FILE_FORMAT.md)). Then it is ridden by the rules of the
archived Shopify parks and drawn in their toon light and ink, with paints, sky, sea and plants of our own.

## Files

| File | What it holds |
|---|---|
| `curves.ts` | Lines: splines, straights joined by arcs, circles, offsets, slices |
| `fill.ts` | Ground between lines, cut into triangles |
| `shore.ts` | One wall under a lip that goes on for hundreds of metres, with mouths; ground in several paints; stripes |
| `surfaces.ts` | Walls under a lip, sections carried along a line, faces, tubes, turned posts |
| `plan.ts` | `ParkPlan` and its zones: names, paints, groups, plants, things that stand in many places; writes the components |
| `copies.ts` | A part and the other places it stands in |
| `parts.ts` | Bowl, trough, ramp, spine, mound, stairs, ledge, pad, kicker, handrail, hubba, strip |
| `wave.ts`, `arcade.ts` | A shell that stands on a lip and curls over like a wave, a road on arches |
| `letters.ts` | Letters as solid bodies, for signs |
| `field.ts` | A lip drawn by a field: limbs that grow together into one smooth outline, for a pool in the shape of an animal |
| `shapes.ts` | Small solids for props: block, ball, ring, disc, beam, flat cut-out; lines that hang or wind freely (`sagging`, `space`); and `moved` to size, turn and shift any surface |
| `boards.ts` | Single planks, floors of loose boards, boards nailed over an opening |
| `wreck.ts` | What gives way, moves or hurts: the rules, as a level writes them down |
| `ride.ts` | Hands a level's painted meshes and rails to the park rules |

The look: `src/toonPark.ts` builds the picture, `src/motuBeachLook.ts` and `src/deadwaterLook.ts` name the paints, cloths, sky and sea. A paint is
one colour, with joints or boards where it has any. There are no pictures: what is to be read is built from letters. A paint may be
`worn` (flaked, grimy, rusty), and a level may say where it once burnt (`toonPark.burns`): whatever stands there, in whatever paint, is singed, charred
or coal, and washed silver in places since (`src/toonSurface.ts`). A paint marked `fresh` is newer than the fire and is never singed: new plywood, a sheet.
Boards marked `pure` keep their very colour (otherwise the warm
ground of timber lies under it); `glow` gives a paint light of its own. `src/toonWrecks.ts` plays what gives way and moves.

## Frame

Level metres. X is east, Y up, Z south, so north is −Z. A bearing is 0 north, 90 east. A side is `left` or `right` as one
travels a curve seen from above, `in` or `out` for a closed one. The rider is 2.72 m tall.

```ts
const plan = new ParkPlan(), z = plan.zone('Pool');
const lip = C.spline([[-40, -10], [-34, -26], [0, -30], [10, -14], [6, 6], [-14, 14]], { closed: true, step: 1.6, y: 0 });
P.bowl(z, 'Pool', { paint: 'pool', bands: [[.6, 'tile']] }, lip, { to: -3.2, foot: 2.9, mouths: [{ at: [-14, 14], width: 10 }] });
z.ground('Plaza', 'plaza', outline, [lip], { spacing: 6 });
```

- **A name is a body.** What shares a zone and a name is one body to the board; what shares the paint too is one shape to
  the ink, with one outline. Give a bowl's wall, bands and floor one name (the parts do).
- **Two surfaces that meet share the same curve.** The lip above is also the hole in the plaza, so there is no crack.
- **Every line that can be ground is a rail or a coping.** A mesh has no edges of its own.
- **Rock is `{ rock: true }`.** The board measures whatever climbs in a hollow curve as a wall to ride, and stops a slow rider
  at its upper edge to drop in, even where that edge lies half a metre under the ground he is on. A cliff, a mountain or a
  boulder says that it is none. Walls to ride (`wall` from 60° up, `bowl`, `trough`, `spine`, `shore`) say so themselves.
- **`C.plot(...)` closes an outline** from lines and single corners. Each line is turned by itself to go on from where the last
  one ended.
- **A section that stands says where it faces.** `z.loft` turns an open section up; one that stands upright takes
  `faces: 'left' | 'right'`. A closed section faces out.
- **Paint on the ground lies low.** A stripe or a floor in another colour is a sheet with `solid: false`. Two coats lie two centimetres
  apart: closer ones flicker. The top one stays under ten: a wheel is ten high and would look sunk in it. (Level ground and
  whatever belongs to a ridden wall is kept to the millimetre, everything else to the centimetre.)
- **A grind ends with its rail.** The board does not pass from one rail to the next, so what is meant as one grind is one line.
- **A road on arches keeps its parapets free.** Where a wall or a deck lies over a parapet, `arcade` takes
  `covered: { right: [[x, z], [x, z]] }` and lays no grind line there.
  Where its end stands free, `nose: [3, 0]` lets them climb out of the ground over three metres: a blunt end stops a board.

## Lips that grow together

```ts
const FIELD = grown([limb([[0, 34], [0, 8]], 13), limb([[-6, 4], [-32, 14], [-50, -2]], t => C.lerp(6.4, 4.7, t))], 7);  // a body, an arm; rounded into each other over 7 m
const LIP = edgeOf(FIELD, [-80, -90, 80, 60]);                                                                              // the one closed line round them
```

A limb is a line with half its width. `grown` rounds every inner corner where two of them meet, so no inner corner of the wall under it folds over itself. Round the tip of
an arm the wall may be no deeper than half the arm's width less 2 m.
`without(whole, gone)` takes a piece out. The lip is an ordinary closed curve: give it to `shore` and to the deck round it.

`piecesOf(field, box, { grid, thin, least, y })` gives every piece of ground a field encloses, each with the holes in it: a deck of which a fire left
islands, with ragged edges. Lay each with `z.ground(name, paint, outer, holes)`.

## What gives way, moves and hurts

```ts
z.wreck('Rotten span', { does: 'gives', hold: .5 }, w => {           // everything put down on `w` belongs to the thing
  looseBoards(w, 'Span', C.curve([[0, 0, -12], [0, 0, -27]]), 6);     // crooked single boards over one unseen slab: it looks rough and rides smooth
  w.rail(C.straight([2.6, .55, -13], [2.6, .55, -27]));
});
z.wreck('Boarded door', { does: 'smashes', speed: 7 }, w => nailedBoards(w, 'Boards', [24, 0, -20], [30, 0, -20], 4, { crossed: true }));
z.wreck('Mast', { does: 'topples', pivot: [-44, 0, -34], from: { turn: 82 }, zone: [-44, 1.5, -20, 10, 4, 6] }, w => …);   // drawn where it comes to LIE
```

| Rule | What it does |
|---|---|
| `gives` | Creaks for `hold` seconds after he first stands on it or grinds it, then falls board by board. Every third of its boards drops out ahead of him before he is on it, so that he sees what it is; it holds him all the same, and they come back if he turns away. `sheds: false` keeps that a secret (a trapdoor). `back` seconds later, when he is 11 m away, it rises again in ghost green, and holds whoever comes while it rises |
| `smashes` | He bursts through at `speed` or more and loses none, also through what only his head would meet. To anyone slower it is a wall. The camera looks ahead through it, so it does not climb over boards that will be gone |
| `topples` | Stands as `from` says until he is in its `zone`, trembles for `hold`, comes down in `seconds`, and is solid from then on; its rails can be ground only while it lies. It stands up again after `back` seconds, when he is 48 m away, and comes down again if he rides in under it. How loud and how hard it lands goes by its size |
| `turns`, `swings`, `floats` | Carry whoever is on them. A swing that `knocks` throws whoever it meets off his board, and then goes through him for three seconds, so that he can get away |
| `circles` | Goes round its `hub` once in `every` seconds and stays upright: a tub of a big wheel, which is a lift. Tubs that follow one another are things of their own with a `late` each. Its walls stop whoever comes up against their faces and nobody who comes from behind: put down one plate for each side, looking inwards, and whoever stands in its way gets in and does not roll out. Keep its floor a kerb's height or less over the ground it sweeps, and let it fall two degrees towards its back |
| `slams` | Hangs as `from` says, trembles for `warn` seconds, comes down in `fall` seconds just as its `beat` begins, lies there while the beat is on (then it is a floor), stirs for the last .8 seconds, and is lifted in `lift` seconds. A large one takes 1 to 1.5 s to fall |
| `blows` | A blowhole: on its beat the swell comes up through it as a spout and throws him up: 18 m/s lifts a board 4.8 m, 24 some 8.7, 30 some 13.6. `aside` pushes whoever only stands on it, so that he does not fall back down the hole he came up through: that hole's rim has to be more than half a second and less than one of that push away |
| `watches` | Eyes that follow him: a pupil that turns about the middle of its ball, or slides over a flat one. It is only seen |

- Things are made of decks, slopes, boxes and rails: no transitions, no copings. Pivot and zone are given where they are in the level.
- What of a thing is only seen (`solid: false`) meets nobody and hurts nobody. A thing that swings, slams or topples hurts with what is felt of it.
- **What is loose must look loose**: boards of its own, crooked, pale. A sound deck is one flat surface with its boards painted on.
- **Give it the time it needs.** At 12 m/s he crosses 6 m in half a second. `hold` says who gets over: a span of 15 m with .5 lets a rider at 28 across and drops one at 12.
- Whatever one falls into needs a way out, as every place does. Nobody is ever put back on what may be gone.
- An upright edge of more than .25 m stops a board here too: a carousel's floor lies .2 m or less over the deck round it.
- Everything runs on the level's fixed steps and by nothing else: the same ride breaks the same boards. A new start puts all of it back.
- `tools/toon-wreck-yard.ts` has one of each, `npm run check:toon-wrecks` rides them.

## Round the ridden ground

```ts
z.repeat([[4, .6, 0, 90], [4, .6, 9, 90], [4, .6, 18, 90, 1.2]], z => lamp(z, [4, .6, 0]));   // built once, kept as one part and its places
z.ground('Hill', 'hill', outline, [], { spacing: 11, ward: true });
z.palm([4, .6, 12], 14); z.round([9, .6, 12], 8); z.pine([20, .6, 30], 34); z.tree([-6, .6, 20], 16);
```

- **`repeat` is for whatever stands more than once.** `make` builds the thing at the first place; a place is x, y, z, the bearing it
  faces (south, if left out) and how many times its size it has. The level keeps the thing once and each other place in some 30
  characters for each paint the thing has. Its rails and plants are written out for every place. A repeat within a repeat keeps its
  copies too (posts of a fence that stands in six places are one post and its places); one part stands in at most 1,001 places. A copy
  costs the graphics card what the first one does: count the triangles of all of them. With a third argument, its `home`, a thing is built there and stands only
  at its places: a prop modelled about the origin, looking south, has its home at `[0, 0, 0]`. A thing that breaks (`wreck`) may be repeated: each stands and falls by itself, and its zone, hub and pose are as many times larger as it is.
- **What several districts share is asked for, not built.** A class like `props/stock.ts` of the Motu Beach park collects the places of its
  houses, lamps and parked cars while the districts are laid, and builds each kind once at the end.
- **`ward: true` is ground nobody skates on.** It looks like any ground, and whoever comes down on it is taken back to where he last
  stood safely. Its corners are kept to the decimetre only, which is right for hills, lawns and roads round a park.
- **Plants are the look's own**, all of them 130 to 600 triangles. A palm (about 600) and a shade tree (about 500) are dear, a pine (about
  280) and a round tree (about 170) are not: a wood is made of the last two. A palm of more than 13 m is slimmer than a low one. Riders pass through plants: where a trunk stands in
  their way, an unseen post stops them.

The kit stops with a message where a shape cannot be right: a lip or a foot that folds over itself because its bend is tighter
than its wall is deep, the two walls of a gully that meet, two lines of an outline that cross, an upright section that does not
say where it faces, a corner that is no number.

## Long shores

A river, a bay or a chain of bowls is one lip and one `shore`: one body to the board, whose height, steepness and paint change on
the way. `shore` puts copings where the wall stands up and leaves them away where it lies back.

```ts
const made = shore(z, 'Baths', LIP, {
  down: 'right', to: (_, p) => bed(p[0], p[2]), foot: (_, p) => depth(p) * .9,       // the lip's own heights make the wall high or low
  mouths: [{ at: [58, 23], width: 9, steepest: 38, foot: 5, crown: 3.2 }],            // here one rides in and out
  gaps: [{ at: [23, -9], width: 9 }],                                                 // here a bridge lands: no coping
  paint: (p) => p[0] > 42 ? ['tile', 'concrete'] : ['tile', 'pool'],
});
painted(z, 'Baths', made.foot, islands, { spacing: 3, lines: [cut] }, (x, q) => x > 44 ? 'pool-deep' : 'pool-floor');
```

- `lead` and `tail` join its first and last coping to those of a gully that runs into it.
- `crest` (`wave.ts`) stands a wave's back behind a stretch of the lip and throws it over where it breaks.
- `stripe` paints a line on the ground. `roomy` moves such a line to where it keeps clear of the walls.
- `lid` says where something lies over the wall, a floor or another wall, and how high (`ramp` and `z.wall` take it too). What is
  under it is cut away, and the wall ends in it. On a ridden wall the board feels that wall alone: one that runs on underneath takes
  him through the floor, or in behind the other wall, where he falls under the land. Say two centimetres less than its height and
  let it reach in under the wall: then the edge is hidden.
- `C.reach(LIP, x, z)` gives the distance to a lip and its height there: ground that rises towards a high lip is
  `relief: (x, q) => C.lerp(e.y, level, C.ramp(e.distance, flat, flat + long))`.

## How the board meets it

`ride.ts` hands the painted meshes to the engine as the archived parks do, with these differences. Their own maps are untouched.

- **Landings are swept.** A park of the kit says so in its header (`swept`). A rider who comes down on a slope is met on the way
  he flew during the step, so that nobody drops through a thin bank at speed. Walls to ride keep the engine's own rule.
- **Upright sides come in strips.** The engine takes a wall to be as high along each of its triangles as that triangle's highest
  corner. The side of a bank or of a flight of steps runs down to nothing, so a flat upright face whose top climbs is cut into
  strips of 0.2 m of height. Then it stops a board only where it is as high as it looks. That helps whoever rolls off over it. Who rides up close to its edge is still
  stopped: see [What rides](#what-rides).
- **Walls to ride are told, not guessed.** The engine measures which faces climb like a quarter, and misses single triangles where
  a lip rises or falls: there a wall was ground, and stopped a board. A body's ridden faces now come first in its collider, with
  their number (`walls`).
- **Seven rules of the board hold in a park of the kit only** (`level.kitPark`), so that other levels and recorded rides keep
  theirs. The line of an edge ends where its ledge does. A bar met too flat to throw him glances him off at any speed. When he
  hops over a handrail, the treads under it are ground. A leaning side that he is already leaving does not take his speed. A seam
  between two floors, or between a floor and the lip of a wall, carries him, though it stands open by a few millimetres (`SEAM` in
  `src/player.ts`). A ride along a wall ends in front of the wall that stands across its end. Between two walls that stand closer
  together than he is wide he falls to the ground, instead of hanging there.
- **A body says what it is made of.** The look lists its paints by material (`made` in `src/motuBeachLook.ts`), and a body is what
  most of its floor is. So sand throws sand, a deck throws splinters, and a sound for each material has a place to go.

An upright front of more than 0.25 m stops a board dead. Where people ride, give a block a sloping nose.

## What rides

Measured on the real `Player` and `Level`.

| Thing | Rule |
|---|---|
| Wall to air from | 90° at the lip, `crown` 0, `foot` 0.85 to 1 × its height, a coping on the lip |
| Wall to ride out of | 40° or less at the lip, or `crown` 2 to 3.5; no coping |
| Never | A lip of 46–54° (he rolls out or hangs, at random); anything past vertical |
| Coping or rail on a bank's sharp crest | Trips the board from 20° up. Use `crown` 2, or lay the line 0.5 m back in the deck |
| Spine | Copings 0.5–1.5 m apart, at one height. He crosses with a tap of X in the hang, stick over the lip |
| Deck behind a wall to air from | 8 m deep, if people are meant to land on it |
| Closed lip | Radius at least the wall's height + 2 m |
| Coping where a wall runs out | Ends where the wall is lower than 1 m |
| Kerb, step | 0.25 m is rolled over. More is a wall |
| Stairs | Down at any speed. Up on the board only with treads of 0.8 m or more |
| Kicker | Lip of 35° or less. Leave the top 0.7 m of its end panel unfelt where people take off at 30 and more: now and then its back stops them. An end cut off aslant turns them to the side at any speed |
| Kicker without an end panel | Let it fall away behind its lip at 40°, in strips of 0.3 m that are bodies of their own. From about 18 m/s he flies, slower he rolls down it. On one body he always rolls |
| Sheet that bends upwards (a springboard, a long kicker) | Put it down with `rock: true`, or the board takes it for a wall to hang from |
| Side of a slope | Seen only (`solid: false`), or leaned out by 12° or more: see below |
| Landing zones | No grind line within 2 m of where people land without grinding |
| Rail or ledge | Caught from up to 1.7 m to the side. 12 to 15 m of clear ground behind its end |
| Ledge under a metre wide that climbs | Lean its sides out wherever its top rises: upright they stop whoever rides on top of it, from 4° on |
| Pad to land on | 3 m wide or more |
| Upright wall ahead | Met at more than 50° he falls from about 22 m/s |
| Deck across a lip | Less than 0.6 m over the coping it takes a slow rider through: stand an unseen plank before the lip, or lay it 1 m over it |
| Lip under a floor of loose boards | A metre or more below it. A lip that ends level with the floor stops whoever rides over the boards |
| Unseen slope that goes down into water | `rock: true`, or a rider perches on its upper edge |
| Roof over a line | The height of his jump and 2.5 m more |
| Gap between two bodies | A metre or more, or none. Narrower ones hold whoever falls in |
| Hollow body one can get into | An unseen floor in it with `ward: true`: it takes him back |

| Wall | Speed at its foot that coasts to its lip | Pumped from 12: metres over the lip | From 19 |
|---|---:|---:|---:|
| 2.4 m | 14 | 2.3 | 5.9 |
| 3.6 m | 17 | 1.9 | 5.6 |
| 5 m | 20 | 1.2 | 5.2 |
| 7 m | 25 | 0.9 | 5.0 |
| 9 m | 29 | 0.5 | 4.7 |

| Speed | Metres per second |
|---|---|
| Pushing on the flat | 12 |
| Holding X | 19 after 12 m, 23 after 22 m |
| Foot of a roll-in | 3 m drop: 20; 6 m: 25; 9 m: 29; 12 m: 30 |
| Lost on the flat | With the stick held forward 0.5 every 10 m up to 23, 2 every 10 m above that. With the stick let go 2 to 2.5 in the first 10 m from 19 to 23, 4 from 30 |

**A face steeper than about 78° is a wall as high as its highest corner**, all along each of its triangles. So the upright side of a ramp, a strip
of ply or a plate that lies on a slope stops whoever rides close to its edge wherever that triangle's far corner is more than 0.25 m over his
wheels, even if the side is hidden under the surface he is on. What lies on a slope has a felt top and a felt underside; its sides are for the eye.

A full ollie is 1.78 m high and reaches 7.5 m at 12, 9.9 at 16, 11.8 at 19. Rolling off an edge gives no height. A drop of up
to 22 m is landed. Turning right round takes 7 m of width at 12, 11 at 16, 17 at 19 and 32 at 23.

## Limits

One mesh holds 4,096 corners and 4,096 triangles; the plan cuts larger ones by itself. A triangle costs about 30 characters of
level data; `tools/check-toon-park.mjs` complains from 6 million characters, 4,000 parts and 275,000 triangles (copies counted). Both parks come close to the last.  The browser keeps the owner's edited
levels packed when they do not fit (a park to about a seventh of its size), but every edit writes all of it out. Floors need few
triangles: `spacing` 5 to 8 on the flat, 2 to 3 in bowls.

Keep every ridden floor above the sea. The sea is drawn at its height under the whole park, bowls included.
A park's ground is a skin, hollow underneath. List where it is hollow over the water as `toonPark.land`, a few metres inside
the shore: whoever gets under it is then taken back up. That is a net, not a floor: close every gap all the same
(`tools/check-toon-park.mjs` names them). A pond nobody may swim in is a sheet in the look's `water`, which is only seen, and an
unseen one with `outOfBounds: true` just under it.

## Checking

```bash
node tools/check-toon-park.mjs
```

It measures a park in a minute, without a browser: copings without a wall, trip wires, lips at a bad angle, grind lines that run
into a body, cracks, holes, gaps a rider falls through, faces seen from behind, two surfaces in one plane, floating pieces, and
places one cannot walk out of. Name a level id or a file to check another park. Copies count wherever they stand, but only the first of
them is examined; ground out of bounds is looked at for backs and flicker, not walked. `--only cracks,traps` runs a part of the checks (holes come with the traps), `--box`
with four numbers (west, north, east, south) walks a part of the map.

`npm run check:toon-wrecks` rides over, into and under one of everything that gives way or moves.

`tools/park-rider.mjs` rides a line through a park with the real player: `withPark`, then `rideLine` with waypoints and
what he does on the way (`pump`, `pop`, `grind`, `cross`). A ride is clean when he reaches the end on his board without a fall or a
stop, and everything he was told to do came off: a grind that never caught or a crossing that never came counts against it. A line
may say what he must have under him (`on: 'Baths'`). With `park.film = true` before the ride, `frames(ride)` are the chase
camera's views along it, so that a line can be judged by what the player sees.

A park's named lines are kept in a file and ridden by its test. For the Motu Beach grey box: `tools/motu-beach-lines.mjs` for the
whole park, `tools/motu-beach-district-lines.mjs` for each district, and `npm run check:motu-greybox`. For Deadwater's: a file for each
district in `tools/deadwater-cup-lines/`, `main.mjs` for the whole park, and `npm run check:deadwater-cup-greybox`, which also sends a rider
into everything that breaks.
