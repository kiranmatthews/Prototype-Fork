# Treehouse Trail (Grey Box): the layout

A 2.0 km loop in 17 sections: along a beach seen from the side, round a bend into the forest, up a cascade to a village in
the treetops, and home on the board. It is the first course after the tutorial, so it is kept fairly easy. Play it at
`/?playtest&level=treehouse-trail-greybox`.

The data is [`src/levels/treehouse-trail-greybox.json`](../src/levels/treehouse-trail-greybox.json). Edit that file, by hand
or with the in-game editor. Each section is an editor group.

An edit of the earlier copy that a browser still keeps moves aside as a level of its own, *Old Treehouse Trail*. It would hide
this layout otherwise. Next to an edit of this one it nearly fills the room a browser has for levels, so delete it once it has
served.

## The idea

**The first picture shows the last place.** From the beach where he starts he sees a giant golden tree with a stair winding
round it. The trail takes the long way there. The last thing he does is climb that stair, and from its top he looks down on
the beach.

**Climb on foot, fly on wheels.** Climbs and rides take turns. Every climb ends on a timber porch with a view; from there
the ground falls away and the road runs at an orange ramp.

**No pit shape comes twice.** Each asks its own question: where do I cross, which side, now or later?

**The tutorial's lessons, for real.** [Shore Thing](SHORE_THING.md) shows how to get on the board, hold Jump for speed, let go
at a kick and grind. Here those carry him over gaps that nothing else crosses, first over water, later over black. Body slams
and ramp transfers are left out.

## What colours and signs mean

| Sign | Meaning |
|---|---|
| Blue pit | Shallow water, never fatal. Under a board leap it puts him back before the ramp |
| Brown pit | Earth or wood close below, never fatal |
| Black pit | Costs a life. There is none before section 8 |
| Pale strip across the road | Start holding Jump |
| Orange ramp | Let go of Jump at its top edge |
| Two posts with an orange band | He comes down between them |
| Road climbing after a landing | The ride is ending |
| Row of crates, then a rock step of 1.5 m or more | Step off and climb |
| Timber porch | Get on the board |
| Yellow line | Grind |

Two enemies (Coral Crab, Mossback) and two kinds of moving ground (drifting log slices, crumbling planks). Everything
else in the toolkit is left out on purpose.

## Sections

| At | Section | What he does there |
|---:|---|---|
| 0 m | **Landfall** | Seen from the side, the sea along the bottom of the picture. A runnel to wade, a gap to step over, a gap to jump |
| 60 | **Tide Teeth** | One crab on open sand, then four rock teeth in the surf: low, high, low, high |
| 145 | **The Swell** | On the board. The sand rolls in three waves, and behind each one the sea has cut a wider gap: 4, 6, 8 m |
| 270 | **Shark Fins** | Three rocks that slope up away from him and break off sheer: run up, leap off, land low |
| 340 | **First Flight** | The first pale strip and orange ramp, drawn from the side like a diagram. 14 m over a river mouth |
| 445 | **The Turn** | One long carve. The view swings from his side to behind him; the forest opens |
| 510 | **Mill Pool** | *For the board.* An hourglass of water whose waist lies exactly where the ramp points. The bonus lift stands beside the road behind it |
| 645 | **Moon Meadow** | Pits in the phases of the moon: round the crescent, across the half moon, over the full moon on drifting log slices |
| 780 | **Stump Stair** | Three stumps climb out of a hollow, left, right, left; then two broken rock steps up to a ridge |
| 860 | **Split Lip** | *Only on the board.* The road splits: the wide ramp lands low and easy, the narrow one lands on a shelf with six crates |
| 1,005 | **Cascade Stair** | Eight steps up through pools and white falls, one held jump each. A slip costs one step |
| 1,095 | **Crown Village** | Decks in the treetops bent round a clearing: loose planks, a checkerboard, round decks that nearly touch, a balcony with pieces missing |
| 1,255 | **Crown Drop** | *Only on the board.* A timber chute, the longest leap, then a winding road with a hole of a different shape in every bend: a teardrop pool, a leaf-shaped hollow, a black bite |
| 1,435 | **Long Root** | *Only on the board.* One yellow root is the way over the ravine. Under its far end a ledge catches whoever hops off too soon, and he climbs out there |
| 1,560 | **Fallen Giant** | A giant trunk split from end to end. The black crack runs *along* the path, and he changes sides as the halves break off |
| 1,710 | **Homeward** | *Only on the board.* Hop, leap, fly: three gaps, each wider and each landing lower, then a long curve down to the golden tree |
| 1,965 | **Home Tree** | Nine treads round the trunk up to the gate. The crystal stands at the end of a line of stumps beside it |

## Sizes

| Move | On the main line |
|---|---|
| Gap on foot | 2 to 4.5 m |
| Step up on foot | 0.4 to 2 m |
| Gap for the board | 20 to 20.7 m, landing 3 m lower, off a ramp 1.25 to 2 m high |

On foot, a running double jump with a glide and a grab at the far edge can just cross 20.0 m when the landing lies 3 m lower,
and never crosses 20.5 m. So the gaps over black are 20.5 m and wider; the 20.0 m one is the first pool, where a miss costs
nothing. On the board, hold Jump from the pale strip and let go on the orange. Letting go up to about 5 m early still lands.

The ravine of Long Root is 30 m wide. No single jump clears it. A fully charged board with a second press of Jump at the right
moment can (5 of 24 tries, two of them tumbling); that is left in for whoever finds it.

## Rules the layout keeps

- **Harmless first.** Every new move is tried over water or earth before it is tried over black.
- **A miss leads forward.** Shore pits and climbs have a ledge on the far side, so he climbs out where he was going.
- **The hard way is never the only way.** Longer jumps pay crates; the plain line passes them.
- **Trees and houses stand off the path.** They frame it and give it depth, and nothing hangs between him and the camera.
- **The crystal** stands on the last of a line of stumps beside the golden tree: he sees it before he reaches the stair.
- **Hidden edges** (`coastwall`) run 14 cm outside every bank, so he can slide along and grind the edges of the road. They
  stop above the pits. Keep anything with a flat top at least 3 m behind one: he can catch a ledge across it.
- **Edges that do not grind** (`edgeGrinding: false`), each for a reason. Every other edge grinds, the long halves of the
  fallen trunk among them.
  - The ground of the beach and the bend behind it: the side view runs on a narrow line, and a snap to the edge would leave
    it.
  - Crown Drop's round nose and winding road, Long Root's run-up and the crater's rim in Homeward: he steers close to holes
    or reaches for the root with Grind, and the road's own edge would catch him first.
  - Whatever ends in something higher: the last stretch of road before a ramp, a step below the next step, a deck with a
    tree or a porch at its rim. A grind does not stop at a wall. It goes through, and inside the block nothing holds him up.
    The bot looks for such edges on every run.
  - The home deck behind its railing, and the beds of pools and pits.
- **A fall is over quickly.** `fallRecoveryDrop` 14 brings him back once he has fallen 14 m with nothing below to land on.

## Tools

```bash
node tools/treehouse-trail-greybox/bot.mjs
```

A scripted player runs the course from the beach to the gate with the real `Player` and `Level`, in about a minute. Before
that it checks that no edge he can grind runs into a wall. That check stays right for ground that has been moved by hand.

Name sections to test what they promise instead (`bot.mjs s07 s10`): other lines, early and late jumps, ways out of the pits,
and board gaps tried on foot, which have to fail. `--beginner` runs every section twelve times with clumsy take-offs.

`build.mjs` in the same folder wrote the first version of the JSON from `route.mjs` and `sections/`. It refuses to overwrite
a file that has been edited since. Once a section has been moved by hand, the bot's results for it mean nothing.
