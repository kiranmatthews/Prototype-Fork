# Guptus Eruptus (Grey Box) · Hop the fire

[Play Guptus Eruptus](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=guptus-eruptus-greybox) or pick **Grey Box** beside Guptus Eruptus on the Island Map.

A volcano at night, climbed from left to right in the manner of [Pier Pressure](PIER_PRESSURE.md) and the two side labs, until a kite pulls you into the picture, straight at the mountain. It was laid out from scratch at the end of December 2026, for the second time: the first version was thrown away whole. It stays out of the campaign, so its prizes and times are shown and then dropped.

The whole course is one figure:

> **Drop in. Hop the fire. Out over the brim. Be caught.**

A crater is a half pipe with a strip of fire across its floor. Press Jump at the lip to drop in, tap Jump at the bottom to hop the fire, ride up the far wall, and press Jump at the top with the stick to the right. Something catches you: a floor, a rope, a chimney, a net, the next crater, and at the end of the climb the kite.

[![The climb row by row, the kite from above, and the ending](GUPTUS_ERUPTUS_GREYBOX.svg)](GUPTUS_ERUPTUS_GREYBOX.svg)

## What you see is what it does

| Colour | Meaning |
| --- | --- |
| Pale stone | You stand on it, ride it, kick off it |
| Glowing orange | Fire. It kills, always, and nothing else glows orange |
| Green | A net. It throws you |
| Dark blue | Rock and mountain. You never touch it |

Planks, ropes, ladders, rails, boxes and enemies look and behave as they do everywhere in the game. The camera looks the same way from the first step to the last crater, so right is always right. Nothing has to be switched on, and nothing pushes, slows or steers you.

## The climb

Each verse is that figure once more with one thing added, doubled, turned round or stretched upward. A verse takes 5 to 10 seconds, has its checkpoint at the start, and a death costs that verse and no more. The numbers are those on the map.

| Verse | What is new | If it goes wrong |
| --- | --- | --- |
| **1 On foot** | The figure with corners: down a step, hop the fire, off the brink onto a floor. Then again, and a net throws you up | You start two seconds from the first fire |
| **2 The first crater** | On the board, twice the same pipe. In the first, two boxes lie where the fire will be. In the second it is there, and a rope catches you | Too slow for the far lip: swing back, hop the fire again, come back |
| **3 The crust** | Planks that fall. The first lie over stone, three over lava; then a stone with an enemy on it, and three shorter ones | On the first planks nothing can happen |
| **4 The throat** | What catches you is a chimney: a kick a beat, 12 m straight up | |
| **5 The broken rail** | Grind down over the lava, hop where the rail breaks off, grind on. Off its end into a net, which throws you at a rope | Press Grind again after the hop |
| **6 The stamp mill** | On foot. A rock comes down at the end of every floor, each two beats after the last: go when the first one lifts and you run under all five | A rock that is down is a wall and hurts nobody |
| **7 Uphill** | Three craters that share their brims, each a step higher and faster | Hold Jump up the wall for the boxes high over the brim |
| **8 The hanging stones** | Rope, planks, rope, planks, and steel arrows that throw you onto the far shore | At the top of the second rope is the way into the bonus room |
| **9 The mirror** | A far wall too high to leave by. Roll back, hop the same fire the other way, and go out where you came in: a ladder hangs there, and beside it begins a crater above the crater | Miss the ladder and you land where the verse began |
| **10 Bounce** | A stair of boxes over the lava. Each throws you on to the next, without a button | |
| **11 The cliff** | Ladder, wall, ladder, wall: 23 m straight up | A fall ends on the floor below, unhurt |
| **12 The plunge** | A rail runs down into the crater itself. Over the fire on the speed it gave you, out higher than ever, into a net | |
| **13 All of it** | Crater, rope, planks, rail, crater, chimney, without a rest | A stone in the middle holds a second checkpoint |
| **14 To the kite** | The figure once more, and the kite takes you out of the hang | Fall short of the bar and you swing again |

## The kite

Hold **Left** or **Right** and you swing out to that side; hold **Jump** and you swing higher. A swing from side to side takes about a second. The kite flies on by itself and always at the same speed.

One slab of fire at a time comes up from below. It shuts one side, and **its bright edge shows where it ends: swing past that edge.** A line of fruit hangs in the gap. A low slab right across the picture means: hold Jump. When you are through, the slab drops away and the next one comes.

| Flight | What it asks |
| --- | --- |
| **First** | A long swing out to the right and one to the left, with nothing in the way. Then right, left, right |
| **Second** | From a ledge: over a low wall with a short Jump. Left; right, with fire below as well, so hold Jump through the swing; and both once more |
| **Third** | Faster. Left, right, left; a corner, right and up at once; left under a roof, so let go of Jump; right, left, right with half a beat between two swings; last a gate, through the middle and up |

A checkpoint hangs behind nearly every slab, and it counts when you fly past it: a death costs one to four seconds. After a restart in the air the kite waits for your first press.

## The end

The kite lets go of you over the crater's rim, and you see everything from the side again, right is right. Planks go down into the volcano like a stair (**15 The rim**). Then the figure comes one last time, deeper and wider than ever, and what catches you is the gate (**16 The great crater**).

## Boxes, crystal, bonus room, times

- **153 boxes**, the 33 checkpoints among them. Most lie on the line; the others ask for Jump held up a wall, or for a Spin at the end of a swing. The bonus room has 25 of its own.
- **The crystal** stands on a perch to the left of the topmost ladder of the cliff: a leap the wrong way over 22 m of nothing, and one back.
- **The bonus room** is the original grey Caldera Counterweights. Climb the second rope of verse 8 and leap to the ledge.
- **The stopwatch** stands behind the start, to the left. Gold 1:50, silver 2:15, bronze 2:50. Numbered boxes stop it for a while: a clean ride of 2:43 shows 1:34.

A clean ride without a stop takes 2:43.

## Working on it

The level is `src/levels/guptus-eruptus-greybox.json`; its bonus room is the second file beside it. Edit it in the game's editor, or change what draws it: in `tools/guptus-eruptus-greybox/verses/` every verse is one short file with its own coordinates (x: metres to the right of where the verse begins, y: metres over the floor it begins on). It says what stands there, and what a scripted player does in it.

```bash
node tools/guptus-eruptus-greybox/play.mjs --from=07 --to=08
```

rides verses 7 and 8 in the real game code, and says what went wrong and where. With `--late=8`, `--late=-5` or `--shaky=7` the hands are late, early or unsteady; `--all` takes every box; without `--from` it rides the whole course (about two minutes).

```bash
node tools/guptus-eruptus-greybox/browser.mjs --from=07 --to=08 --out=/tmp/uphill --every=0.5
```

does the same in the real page and takes a picture every half second. `roam.mjs` lets random players loose on it and reports where they get stuck, `map.mjs` draws the map above, and `write.mjs --real` writes the level. That refuses to overwrite a hand edit.

Whoever moves something in the verses, keep these:

- **A beat is 28 steps (0.47 s),** as in Pier Pressure. A running jump and the run to the next one take two: 8.4 m. A kick between two walls takes one.
- **On the board a tap over the fire carries 5 m at walking pace and 8.4 m at full speed.** A fire of 2.1 m leaves a window of a quarter of a second.
- **Every gap needs its lava in the picture,** at most 7 m below the floor beside it.
- **A crater's far wall is at most a metre higher than the near one,** unless he comes in faster than from a standstill.
- **The kite needs two beats to swing across.** Slabs two and a half beats apart are the fastest anyone can still read.

What is left to do, and the ideas for it, are in the [handover note](GUPTUS_ERUPTUS_HANDOVER.md).

## For the port

| Part | Built from |
| --- | --- |
| Floors, faces | `platform` |
| Craters | `vertramp`, side on, decks at both lips; the fire is a `platform` a finger above the floor with a `pit` in it |
| Lava | flat `mesh`es, only seen; a `pit` in every gap kills |
| Planks, nets, arrows | `crumble`, `trampoline`, boxes `metalbounce` |
| Falling rocks | `crusher`, six beats a round, each two beats after the last |
| Ropes, ladders | `ropeswing`, three beats from side to side; `ladder` |
| Kite | `kiteRoute` with `pickup`: he hangs on when he comes near the bar. Three `flights` |
| Slabs of fire | meshes in one group each, raised by the line's `setPieces` when he passes a metre of it; `pit`s inside them kill |
| Camera | one `zone` with `sideOn` and two `cameraView` nodes, one for the climb and one for the end |
