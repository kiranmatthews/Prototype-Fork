# Banana Bay (Grey Box): the layout

A 3 km run along one coast, one way, sea on the right and cliffs on the left. It is a low-stakes boardwalk-gap level:
half of the way is on planks, and what changes from place to place is what the planks are tied to and the one new thing
that happens on them. Play it at `/?playtest&level=banana-bay-greybox`.

The data is [`src/levels/banana-bay-greybox.json`](../src/levels/banana-bay-greybox.json). Each place is an editor group.

An edit of an earlier layout that a browser still keeps moves aside as a level of its own, *Old Banana Bay*. It would hide
this one otherwise. An edit of this layout stays where it is.

## What a player can rely on

- **Short, short, LONG.** Decks and gaps come in bars: two easy gaps of about 3 m, then one that asks for more, then a
  rest. The fruit over a gap says how much: one piece is an easy hop, three a full jump, five a second press in the air.
- **Pennants say the same from afar.** One orange pennant on each pole: a long jump. Two red ones on each pole: it needs
  the second press. Red ones stand in five places only, the first of them over shallow water. Pennants stand nowhere else.
- **The colour of the water is the price of a fall.** Bright turquoise: he swims, and one tap lifts him out within about
  ten metres. Dark blue with black rocks: a life. Over the dark sea a jump that starts straight from the edge still gets
  his hands onto the next deck.
- **Steering is asked before the jump, never in it.** Where decks stand left and right of each other, he sees the next one
  from the one he stands on.
- **A rope ladder or net on the far side of a gap** means that whoever misses can swim on and climb there.
- **There is something behind every white fall.**
- **White water throws him up.** It is the same jet everywhere: in the tide pools, on the whale and in the Chimney.
- **Orange pipe means the board.** Five passages, each a different ride: one crossing pipe, a long flume, a beach run, a
  tunnel with holes in it, and the ride home. Everywhere else the level is on foot.
- **A bend, a cave, a hull or a rock closes the road** after the next few landings. Long views are kept for things he is
  going to: the red crab, the wreck, the lagoon under the cliff, the castle.

## The places

| From | Place | What it is about |
|---:|---|---|
| 0 m | Landing Cove | Jetties over turquoise shallows, a fallen palm to run up, the first white fall with something behind it, and a beach with a stranded boat. |
| 130 m | The Breathing Rocks | Blowholes throw him from pool to pool and up onto a terrace. Stones to the left and right lead over the last pool. |
| 290 m | The Blue Grotto | A dark cave: an island in a shaft of light, two rafts, boards that stand left and right, out through a bright window. |
| 395 m | Crab Town | A street on stilts, run above and below: market, an awning that throws everybody onto the roofs, the crab's street, a net, a barge that swings. |
| 583 m | The Boatyard | A half-built hull is the first pipe. He crosses her belly on the board, then walks the bare keel of the next ship. |
| 667 m | The Veil | A green gorge of falling water: a cargo net, a spring net and a ladder, and leaps through the falls between them. |
| 762 m | The Gull Road | Boards pinned to a white cliff, 17 m over black rocks: a ladder at a gull's nest, two ropes, loose boards, a hole in the stone to run through. |
| 1000 m | Banana Meadow | A breather. Planks or path, and the two change sides at a log. The bonus pad is here. |
| 1122 m | The Flume | Hold Jump and a direction to mount before the green pad. The old log flume takes him through a cleft, along the cliff's edge, over a broken stretch and through the hill. |
| 1300 m | The Strand | Still on the board, down the beach: a wave that throws him, ollies, a rail. A rope over the channel takes him off it. |
| 1434 m | The Boneyard | Up a whale's backbone, through her ribs, over the first jump of two presses, and out by her skull between her teeth. |
| 1590 m | The Broken Galleon | Up her stern by a net, down through her decks, by rope over the open hold, out along the fallen mast. |
| 1720 m | The Three Sisters | Three stacks in the open sea: round the green one on boards, up the white one on bare rock, through the red one on loose boards. |
| 1879 m | The Chimney | A shaft the sea breathes in. White jets throw him up twice, and nobody dies in it. |
| 1974 m | The Nose | A giant's face over the open sea. He swings past its mouth on two ropes, climbs a net and leaves over loose boards. |
| 2114 m | The High Dive | A springboard, and 25 m down through three rings of fruit into a lagoon. |
| 2188 m | The Tide Tunnel | On the board through a tunnel with the sea in its windows: trunks that close one side at a time, and two boiling pots. |
| 2336 m | The Mangroves | Stumps, an old tree's island, up into the crowns, a rope bridge, down through a sail. |
| 2460 m | Skull Rock | Down white steps and over teeth in the water, in through a giant's mouth, and out on its cracked crown. The other way in is by the pirates' stages and the lit eye, where the crystal is. |
| 2666 m | The Long Ride Home | One breath on the board down a brook's valley, over the longest leap of the level, and round a bend on the wall. |
| 2949 m | The Sandcastle | Boards round a lagoon, over the front wall, from tower to tower, and over a drawbridge to the gate. |

## Worth knowing before you move something

Measured while the level was built. All of it is how the game works today, not a wish.

- **Distances on foot:** a tap carries 4.95 m, a full jump 5.85 m, two presses 9.15 m. On the board it is 4.66, 9.36 and
  13.83 m with a full charge. A jump leaves the ground when the button is let go; in the air a press counts at once.
- **A `platform` drawn from points is only a top.** Whoever comes from below or from the side goes through it. Put a box
  or a mesh with `solidSides` under it, a hand's width inside its edge.
- **Boards beside sand or turf:** let the ground meet the boards or fall well away. A ledge of .1 to 1.3 m beside them
  jolts whoever steps off. Keep sand flatter than about 27°, or he sinks in where it ends at a wall.
- **Boardwalks that climb** more than 8 % need `s: [width, .65, length]`. Under thinner boards the slab along the edge
  stands up out of them and stops a runner.
- **A `trampoline` throws only who falls onto it.** Lay it about 1 m below the deck before it.
- **Ladders and nets** catch him .4 to 1 m beside their middle, and need something solid behind them. They do not take him
  off the board; a rope does.
- **Two ropes in a row** need 6 m between them, or half a swing between their phases: for half a second after he lets go,
  no rope within 1.7 m takes him.
- **A pipe's lip works along the world's axes only,** so the way must run at a multiple of 90° there.
- **A `speedpad` with `boards: true`** turns a returning rider towards the chevrons. A runner stays on foot.
- **Railings:** begin the wall he leans on a metre after the brink. Otherwise whoever hangs there cannot climb up.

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
