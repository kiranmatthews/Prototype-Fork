# Banana Bay (Grey Box): the layout

A 3 km run along one coast, one way, sea on the right and cliffs on the left. It is a low-stakes boardwalk-gap level:
half of the way is on planks, and what changes from place to place is what the planks are tied to and the one new thing
that happens on them. Play it at `/?playtest&level=banana-bay-greybox`.

The data is [`src/levels/banana-bay-greybox.json`](../src/levels/banana-bay-greybox.json). Each place is an editor group.

An edit of an earlier layout that a browser still keeps moves aside as a level of its own, *Old Banana Bay*. It would hide
this one otherwise. An edit of this layout stays where it is.

## What a player can rely on

- **Short, short, LONG.** Decks and gaps come in bars: two easy gaps of about 3 m, then one that needs a full jump. The
  long one always starts between two orange pennants, and there is a rest after it. Pennants stand nowhere else.
- **The colour of the water is the price of a fall.** Bright turquoise: he swims, and one tap lifts him out within about
  ten metres. Dark blue with black rocks: a life.
- **A rope ladder or net on the far side of a gap** means that whoever misses can swim on and climb there.
- **There is something behind every white fall.**
- **Orange pipe means the board.** Five passages, each a different ride: one crossing pipe, a long flume, a beach run, a
  tunnel with holes in it, and the ride home. Everywhere else the level is on foot.
- **A bend, a cave, a hull or a rock closes the road** after the next few landings. Long views are kept for things he is
  going to: the red crab, the wreck, the lagoon under the cliff.

## The places

| From | Place | What it is about |
|---:|---|---|
| 0 m | Landing Cove | Jetties over turquoise shallows, a fallen palm to run up, and the first white fall with something behind it. |
| 130 m | The Breathing Rocks | Blowholes throw him from pool to pool and up onto a terrace. |
| 290 m | The Blue Grotto | A dark cave: an island under a skylight, two rafts, out through a bright window. |
| 395 m | Crab Town | A street on stilts, run above and below: market, three roofs, the crab's street, a net, floats. |
| 583 m | The Boatyard | A half-built hull is the first pipe. He crosses her belly on the board. |
| 667 m | The Veil | A green gorge of falling water: three climbs, and two leaps through the falls between them. |
| 762 m | The Gull Road | Boards pinned to a white cliff, 17 m over black rocks. Two ropes, one of them through a hole in the stone. |
| 1000 m | Banana Meadow | A breather. Planks or path, and the two change sides at a log. The bonus pad is here. |
| 1122 m | The Flume | An old log flume on the board: through a cleft, along the cliff's edge, over a broken stretch, through the hill. |
| 1300 m | The Strand | Still on the board, down the beach: a wave that throws him, ollies, a rail. |
| 1434 m | The Boneyard | Up a whale's backbone, through her ribs and out by her skull. |
| 1590 m | The Broken Galleon | Up her stern by a net, down through her decks, by rope over the open hold, out along the fallen mast. |
| 1720 m | The Three Sisters | Three stacks in the open sea: boards round the first, bare rock up the second, loose boards through the third. |
| 1879 m | The Chimney | A shaft the sea breathes in. It throws him up twice, and nobody dies in it. |
| 1974 m | The Nose | A giant's face over the open sea. He swings past on the ropes that hang from it. |
| 2114 m | The High Dive | A springboard, and 25 m down through three rings of fruit into a lagoon. |
| 2188 m | The Tide Tunnel | On the board through a tunnel, past two boiling pots. |
| 2336 m | The Mangroves | Stumps, an old tree's island, up into the crowns, a rope bridge, down through a sail. |
| 2460 m | Skull Rock | In through a giant's mouth and out on its crown. The other way in is by the pirates' stages and the lit eye, where the crystal is. |
| 2666 m | The Long Ride Home | One breath on the board down a brook's valley, leaping the brook three times. |
| 2906 m | The Sandcastle | Boards round a lagoon, over the front wall, from tower to tower, and over a drawbridge to the gate. |

## Tools

The JSON is drawn by `tools/banana-bay-greybox/build.mjs` from one file per place in `tools/banana-bay-greybox/places/`.
A place is written along the course: metres on, metres to the right (sea) or left (land), height. Once the JSON has been
edited by hand or in the editor it is the source, and the build refuses to write over it.

```bash
node tools/banana-bay-greybox/build.mjs
```

A scripted player runs the whole course with the real `Player` and `Level` and names every move that fails. `--late=4`
presses every button four frames late, `--sides` plays the optional ways, and `--roam=14` leaves the way on purpose every
14 m to look for places he cannot get back from.

```bash
node tools/banana-bay-greybox/bot.mjs
```

`look.mjs` takes pictures from the play camera, plans from above, and measures how much of the road ahead can be seen. It
needs a dev server on port 5199; its first lines say how it is used.

```bash
npx vite --port 5199 --host 127.0.0.1
```

```bash
node tools/banana-bay-greybox/look.mjs src/levels/banana-bay-greybox.json sight.jpg --sight
```
