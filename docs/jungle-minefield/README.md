# Nightmare Grove

A place that everybody has left. Nobody says where it is, or when: a road that the jungle has closed over, a town with nobody in it, a bridge, and behind that a quarry with its light railway at the foot of a volcano. Somebody has mined it from end to end. It is black, and a storm goes over it. What is seen is what a few fires and lamps show, and for a moment what lightning does. Clues hang on paper beside the road, and the paper tells the truth. Play `/?playtest&level=jungle-minefield`.

The road runs 3,746 metres through nineteen fields and 38 checkpoints. Eleven stretches of broken road separate the puzzles. Each has two chasms with a patrol on the bank between them. The camera looks straight ahead all the way. The road does not: it winds up to 29 m to the left and 15 m to the right of where he started, most of it between the fields, so that each puzzle lies more or less straight before him. It was rebuilt three times in December 2026: [why](#why-it-was-rebuilt).

## Two rules of the picture

The puzzle hangs on them, so every change to the level has to keep them. `tools/test-nightmare-grove.mjs` checks both, and also that each clue is whole in the picture where he needs it and that nothing stands before it.

1. **Clues hang.** A clue is one kind of object and nothing else looks like it: a torn sheet of pale paper in a bamboo frame, upright, three metres up, with a lamp of its own. It hangs on his left, or, where he comes riding, right across the road over what it is about. Two inks, black and red. Only one is ever lit, the one he needs; the next takes over as he comes up to it, and begins where he then is. Over a field the lens keeps to its line and he moves across the picture (`cameraFollowAcross`), so that the paper stays in it on whichever side of the lane he is. The foot of a sheet is where he stands, and a firefly sits on it where he is. After two deaths in a field its right marks light up one after another.
2. **Ground is things.** Nothing on the ground is printed, painted, chalked, laid out or lit up as a mark. Covers are real objects with outlines of their own. That is how one knows the puzzle from its clue.

The yellow cross that shows where a jump will end is a soft pool of light in this level (`landingMark: "pool"`), because on the paper a cross means "not here".

## The rules of the ground

1. **Round logs are safe.** They lie across the lane where the mines begin and where they end, a pair of torches beside each. The rafts are round logs too.
2. **Between them everything is mined**, unless the paper has boots on it.
3. **A click lights the whole patch of wrong ground from below**, and it rattles. All that does so is about to go up, and nothing else is: a hand's breadth beside it he is safe. In the clue fields he has 1.8 seconds to step off it, and 1.5 once he knows the rule. More than 7 m on over it, on foot or through the air, sets it off at once, and so does coming down on it from a jump. (Bundles that lie singly, in the first field, are better run away from than turned back over. Among the rafts a hop that falls short costs him nothing but the way back up.)
4. **Green is Nitro.** It kills at a touch, with no click before it, and it always glows. In the first half it only stands in the way. Behind the bridge most puzzles stand in it, and there a mistake is the end.
5. **Rotten wood breaks.** A wrong stump goes to pieces under him and he is in the green below. What he has found once stays split on every later try.
6. **A black crater is spent.** Right ground gives a little under his foot and knocks like bamboo. The cover that killed him last time lies there burnt.

A slip on TNT is forgiven: at a full run he has more than half a second to notice and turn round. Ignoring the paper is not. Every straight line over a clue field has more wrong ground on it in one piece than two jumps go (10.4 m with the button held), down the seams between the covers and along the edge too. Two ways past the paper are left open on purpose in the first half: a slide, two held jumps and a spin go 15 m for whoever has them in his fingers; and whoever sets wrong ground off, steps back and waits can walk over the craters. That takes as long as reading, and nobody is ever stuck.

The board is available from the first step to the gate, including the camps, the lost load and every puzzle. Hold Jump with a direction to mount. A rider can brake to read the paper and push off again. The same pressure plates and wired rails answer to feet and wheels.

## The covers

| | What | Outline |
|---|---|---|
| `hatch` | planks over a hole, all alike; the first broken ones show what is under them | square |
| `tray` | the round basket rice is dried in | disc |
| `iron` | a corrugated sheet, one corner bent up | ribbed square |
| `leaves` | banana leaves laid round a middle | star |
| `slab` | cast concrete of a drying yard | square, stone |
| `stump` | a round log on end, to stand on | disc, knee-high |
| `pallet` | boards on three bearers, over the green | oblong |

## The course

| Where (m) | What he does | Where it is |
|---|---|---|
| 0 | The dig: TNT and Nitro sink into the ground step by step. A limb falls on a heap and shows what is in it. Between two walls of sandbags everybody hears the click, and runs on over it: behind it is firm ground. | The road's last houses, roots down their fronts. An old car with one lamp still on. |
| 66 | 1. Watch your step. Everything is in sight, and the paper shows just that. | The jungle closes over the road. |
| 137 | **Broken footbridge.** Jump to a broad landing, get past a grunt and climb three staggered decks. | Above a cut through the jungle. |
| 257 | 2. Row by row. Plank hatches; a plan. A notice on the way there says that from now on he turns back from what glows. | Banyan, bamboo, banana. |
| 328 | **The cane bridge.** Grind the bamboo or jump across the broken walkway on the left. A turtle guards the far bank. | Where the plantation starts. |
| 486 | 3. Light it and run. A belt of Nitro too deep to jump; one red box clears it. | An old plantation. |
| 549 | **Plantation steps.** Climb to the right, cross back above the hole and jump through a second flight past two guards. | Among rows of rubber trees. |
| 708 | 4. The right cover. A key: the tray, wherever it lies. | The plantation. |
| 751 | Rest, and the entrance to Tripwire Crossing. Nothing here is mined. | Two torches at the mouth of a side tunnel opposite the old hall. |
| 795 | 5. Trust the map. Five by eighteen slabs, all alike, and four things standing on them. | The yard of a villa. |
| 874 | **Floodgates.** Three jumps to a spiker. Two curved poles cross the spikes beyond it. The outside line carries more fruit. | The flooded fields. |
| 1028 | 6. The rafts. A dry way over mined water, and the easy one: a hop that falls short is forgiven. | Flooded land. |
| 1110 | **The lost load.** A pallet of ordinary TNT under a net, no higher than his chest. The crystal hangs over it. Standing on it lights it, and then there are six seconds to be somewhere else. | A pocket in the jungle, a torn sheet in the trees. |
| 1135 | 7. Do not stop. Every row clicks; what goes off is behind him for as long as he runs. | The dyke road. |
| 1240 | **The breach.** Ride a single winding pole and cross the bank to four rising and falling platforms. | The flooded dyke before the town. |
| 1427 | 8. Read each row. A list: which cover is right in each. | An empty street. |
| 1471 | 9. Which cord. Three red boxes, three cords in a tangle overhead. One runs to the Nitro, one to a pile of boxes, one was cut. On the paper as overhead one is thick, one banded, one double. | The ramp of the bridge. |
| 1507 | 10. Last dash. | The ramp. |
| 1550 | A camp with a sky: a range of mountains with a volcano, black before its own smoke. | The bridge. |
| 1576 | The way down, on the board. | The far embankment. |
| 1680 | Practise on the two pipes over bare ground. Jump towards the other pipe, release Grind and press it again in the air to catch the next pipe. | The quarry yard, its derrick and light railway. |
| 1742 | 11. The right rail. Ten pipes in five lanes over TNT, six of them wired. Walking a wired pipe sets it ticking just as grinding it does. Hop off before it goes up. The paper shows three hops from pipe to pipe. | Pipes for water, out of the pit. |
| 1831 | **Drowned quarry.** Double jump off the loading dock, bounce off the turtle and grind the long S above the stakes. | Behind the mains. |
| 1998 | 12. Stepping stones. Stumps in Nitro, a natural hop apart. The rotten ones break. | The flooded pit. |
| 2083 | **Loading docks.** Change direction on the decks and carry a second jump over the long gaps. | The edge of the flooded pit. |
| 2249 | 13. The torn page. Hatches over TNT, and a third of the plan is burnt away: what is left of it is enough. | The magazine. |
| 2333 | **The millpond.** Pick a pole, dodge or fight a grunt and a turtle, then jump back and forth over the cut. | Beside the pond. |
| 2520 | 14. Red is right. Pallets in Nitro; those with a red box on them bear him, the others are wired. Bounce from box to box, or step round them. | A pond, lilies on it. |
| 2607 | **Charred trestles.** Climb to the narrow high deck and jump from one side of the road to the other. | Dead trees below the burnt wood. |
| 2761 | 15. By lightning. A flash reveals the route across the stumps every 4.2 seconds. Between flashes the firefly still shows where he stands. | A burnt wood. |
| 2843 | **The causeway.** Jump from the third deck to the patrol, then balance round two bends above the spikes. | On the way into the drowned wood. |
| 3017 | 16. The long line. Two winding pipes, eighty metres of green under them. Lightning fells a dead giant, and that is the last of his way. | A wood in the water. |
| 3146 | 17. Put out the light. Lids, all alike; under the wrong ones it is green. Two big lamps drown that. As he passes under one it goes out. | The ground before the store. |
| 3232 | **The blast cut.** Climb four decks. Take either of two 56 m bamboo lines and build speed on the bank for the doors. | The last cut through the basalt. |
| 3417 | 18. The doors. Ride through the door under the ring on each of three walls. Nitro stands two bundles high behind the others. The blast chasing him leaves three pairs of boxes to collect along the edges. | A gorge of basalt. |
| 3577 | 19. The jump. A tilted slab and twenty-one metres of nothing, Nitro at the bottom of it. He has the speed. | The ravine. |
| 3642 | Spin the green switch just inside the tunnel on the right to clear the Nitro crate left on the long line. The way to the gate stays open either way. | Round the foot of the mountain. |
| 3746 | The gate. | Some steps inside the tunnel. |

Break the checkpoint box before a crossing to retry from solid ground. Land on the planks or grind the bamboo. The posts underneath give no foothold and the cuts reach both banks. A lantern catches the light at the corner of the highest steps. The fruit over a long gap marks the second jump. The new bamboo has no wires. At a fork either pole is safe.

The shorter camp challenges remain. Jump the sandbags, bounce off a turtle to reach the fruit, or take the two steps by the water and the three above the quarry pipes. There is room beside them to collect boxes. The tunnel entrance opposite the hall, the lost load and the burning page have the road to themselves.

The right rail can be crossed on foot. Follow the same arrows, but jump earlier than on the board. A double jump buys enough distance to get to the next pipe before he loses his balance. Jump off the last one to the bank.

A clean route over the decks and bamboo takes about 7 minutes and 5 seconds, including the patrols. The medal targets are 7:20 for gold, 9:00 for silver and 11:30 for bronze.

Keep TNT and Nitro inside the playable road. Even a bundle laid out as scenery beyond the bank looks like a box he should be able to reach.

### Tripwire Crossing

At the camp after field 4, jump onto the question stone in the torchlit arch on the right. [Tripwire Crossing](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=bonus-jungle-minefield) runs east under the hill. Read the four sheets in the light of the railway lamps. Here each patch of pressure plates goes up as a whole.

Grind the first switch to build the takeoff. Jump at the first double arrow to reach the upper railway. Jump again at the second arrow, clear the Nitro and land on the centre switch with Grind released. The rebound breaks two boxes overhead. Grind the six on the high line, drop onto the lower rail, ride through the green switch and jump the last field for 37. Catching the lower rail early still brings him home with a partial count.

The return is on the road past the arch. A death leaves the stone available. A finish banks only the crates broken and closes the entrance for the run.

## The puzzles of the first course

The ten fields of No-Man's Grove, as this level was called until its first rebuild, come back behind the bridge one after another, each on top of what the course has taught by then. Their ideas were good. What made them unplayable was that a wrong step set off the whole field, that right ground looked like wrong, and that the last three had no clue at all.

| Then | Now |
|---|---|
| 1. Two banks of three rails, one of them right in each | 11. The right rail: ten pipes in five lanes. A wrong one clicks and leaves him time to hop off, and two harmless ones before the field are there to try it on. |
| 2. Five right spots in bare ground | 12. Stepping stones: things to stand on, in green that he can see. |
| 3. One winding rail | 16. The long line: twice as long, two pipes, and a tree that comes down as the last of the way. |
| 4. Five right spots, half of the clue torn away | 13. The torn page: what is missing can be worked out from what is left. |
| 5. A grid, TNT boxes on some of its right squares | 14. Red is right: the boxes say where to stand, and are the quick way across. |
| 6. The second of four columns, for 132 m (X O X X) | 18. The doors: the same four columns, three times, on the board and chased, the clue over each wall. |
| 7. A jump at speed over 18 m | 19. The jump: 21 m, with the run-up that the doors gave him. |
| 8. Right spots, the clue gone | 15. By lightning: the clue is there, and its lamp is dead. |
| 9 and 10. Blank grids and Nitro, the clue gone | 17. Put out the light: the dark is the clue. |

## The road

`bendAt(s)` in `fields.ts` is where the middle of the road lies `s` metres down the course. Everything in the level is written down in the road's own measure, `x` metres to the right of that middle, as if it ran straight; `add` in the level file puts it where the road is, and turns what lies along it. The lens never turns. Most of a bend lies in the camps. Three fields wind themselves: the running field, the long line and the doors.

## Light

No-Man's Grove averaged 19 to 24 out of 255, with half the picture under 16. Across 44 views of Nightmare Grove at MAX/native, the average between flashes is 15, with about three quarters of the picture under 16. The darkest approach is the ride to the doors at 6. Even there the ring and crosses stand out. A flash brings the average of each view up to between 27 and 54, enough to see the cliffs and the trees beyond the road.

`src/nightmareGrove/lamplight.ts` works out the light of all that burns once, into a field over the course, and every material of the level reads it. So a torch forty metres ahead lights the leaves about it as well as the nearest one does. Behind him the night closes again (three paces back everything is a third as light): the foot of the picture stays black, and what is lit is what he is coming to. `groveshine` pieces are light without a lamp: they even out what falls on a field, so that a cover in one corner is as light as in another. The air ends the view at about sixty metres; at the bridge and at the ravine it opens (`light` in the level's data). There is no sun to throw a shadow, so a soft dark spot lies under everything that stands on the ground, or it would seem to hang over it.

**Lightning** (`storm.ts`) strikes to one side of the road, one stretch of some fifty metres at a time, and the beat of each counts from when he comes to it (`reach`). It shows the whole place for a moment, down to the mountain. In three fields it is part of the puzzle and strikes on a beat of its own. There are never more than three pulses of light in a second.

## What is left out

The place is nobody's. Nothing says which country it is or which year: no words, no numbers, no flags, insignia or slogans, no uniform or weapon, nothing that flies. There are no people and no bodies, and no upright cross. Homes and the old hall are never blown up, and nothing explosive lies at anybody's door. Explosives stay toys: red sticks and a green glow, never a real mine; TNT carries no letters.

## Where things are

| File | What it owns |
|---|---|
| `src/levels/nightmare-grove/tripwire.json` and `tripwire.ts` | The bonus layout, crosscuts, torches, timber bays and rail surfaces. |
| `src/levels/nightmare-grove/fields.ts` | The nineteen fields, and the line of the road. One table for each field makes what is buried, what lies over it and what is drawn, so they cannot disagree. |
| `src/levels/nightmare-grove/land.ts` | The lie of the land, and what kind of country each stretch is. |
| `src/levels/jungle-minefield.ts` | Fields, camps, boxes, cameras, lamps, the dig and the lost load. |
| `src/levels/nightmare-grove/crossings.ts` | Placement after each field, deck spacing, pole shapes and patrols. |
| `src/levels/nightmare-grove/paths.ts` | Pits, trestles, bamboo, stakes, checkpoints and lighting for those crossings. |
| `src/levels/nightmare-grove/camps.ts` | Patrols, hurdles and raised duckboards between fields. |
| `src/levels/nightmare-grove/second.ts` | The bodies of the second half: pipes, stumps, pallets, the giant, lamps, doors, the slab and the hole, and its camps. |
| `src/levels/nightmare-grove/storm.ts` | Where lightning strikes, and when. |
| `src/levels/nightmare-grove/{dress,dress2}.ts` | Jungle, houses, quarry and roadside scenery on either side of the bridge. |
| `src/buriedCharges.ts` | The rule of the charges. No picture depends on it and it depends on none. |
| `src/nightmareGrove/prints.ts` | The clues, drawn from the field table onto canvas, and their frames. |
| `src/nightmareGrove/{covers,bundle,chargeArt}.ts` | What lies on the ground, the one size of bundle there is, and what is seen of a charge. |
| `src/nightmareGrove/{lamplight,ground}.ts` | The light, and the ground it falls on. |
| `src/nightmareGrove/{jungle,undergrowth,gear,town,vehicles,places,air,ruins,mine,yard,sky}.ts` | The models, all of code, and the night over the mountains. |
| `src/nightmareGrove/nightSounds.ts` | Crickets, frogs, wind, dripping, iron that works in the cold. |
| `src/nightmareGrove/kit.ts` | Sets all of it down, and lights the clues. Every piece is an ordinary `decor` kind (`grove…`) and can be placed in the editor. |

The data format is in [LEVEL_FILE_FORMAT.md](../LEVEL_FILE_FORMAT.md#mined-ground).

**To change a crossing**, edit its entry in `CROSSINGS`. Jump runs use the lengths of their gaps and boards. Bamboo runs use offsets from the road centre. The field stations, ground cuts, camera, checkpoints and storm follow those lengths. Run `crossings` for retries and alternate routes, then `whole` for the full ride.

**To change a field**, change its table in `fields.ts`. The charges, covers, clue and landmarks follow. For a clue field keep ten metres of wrong ground in one piece somewhere on every straight line, seams included, or it can be crossed blind. Where its paper hangs is `HANGS` in the same file. A sheet is whole in the picture until he is a step or two from it, so it stands where the ground it explains ends for him. Nothing may stand between the lens and a clue; the dressing keeps plants under that line and `land.ts` keeps the bank low there. Everything behind a field moves with its length.

**Distances are his own.** A hop from a stand with the stick held comes down 5.1 m on, so stumps stand 5.35 m apart in field 12 and 4.6 m in field 15, where he has to wait for light. A bounce off a red box goes 5.7 m, and so far apart are the rows of field 14. Old wood holds his feet (`groundSpeedLimit`), or he would slide off it: letting go of the stick as he lands costs him nothing there.

The course builds its scenery in code and uses the Fire Lab flames. The Banana Bay grey box still uses the original grove assets in `src/groveAssets.ts` and `public/grove/`.

## Checks

```sh
node tools/test-minefields.mjs                 # the rules on small fixtures, both kinds of minefield
node tools/test-storm.mjs                      # lightning, its beats included
node tools/test-nightmare-grove.mjs            # the first ten fields, played: who reads gets across, who does not is blown up
node tools/test-nightmare-grove.mjs 4 5 lens   # only those parts (load: the lost load, the dig and the way down; lens: what the lens sees of all the clues)
node tools/test-nightmare-grove-second.mjs     # yard, 11 to 19, crossings, end, whole
node tools/nightmare-grove-ride.mjs            # from the first step to the gate in one go, by input alone, with split times
node tools/test-grove-bonus-entrance.mjs       # one landing, linked room, return and old playtest links
BONUS_PARENTS=jungle-minefield node tools/test-themed-bonus-flow.mjs
node tools/test-nightmare-grove-browser.mjs http://127.0.0.1:5259    # how dark it is, and that one clue is lit
```

Each of the two long ones takes several minutes whole. Run their parts a few side by side.

## Why it was rebuilt

**First rebuild, 29 December 2026.** The owner liked the idea and not the level: "borderline unplayable because the terrain is hard to read and you die too easily". Any wrong step set off a whole field, safe ground was 8% of the footstep fields and looked like the rest, and the clues of the last three fields were torn away. The rules of the ground above come from that pass.

**Second, the same evening**, after the owner had played it: "I need the overly dark mood of the original and I can't have clues painted on the floor, that's too confusing because it doesn't differentiate puzzle clue from puzzle surface, it reads as part of the puzzle. Giant TNT is too big, and can't have TNT written on it." The first rebuild was a moonlit wood, four times as bright as the original, with its clues pegged flat to the lane. Distances and rules stayed; everything that is seen was made anew, as the edge of a town of about 1968.

**Third, 30 December 2026**, after the owner had played that: the references to a country and a war were to go, the place to be a "nondescript abandoned place", a mountain range with a volcano to stand where the city had been. "The level is too easy and short, append the level with better versions of the puzzles from the original version of the level, using some instant explosion green nitro as the hazard in the later puzzles." The road was to wind, the whole to be darker, with flashes of lightning. The first ten fields kept their puzzles. The signs, the city, the landing ground and all that told of a place went, the road got its bends, and nine fields, a quarry and a storm were added behind the bridge.

## Earlier versions

The JSON files in this folder record the two courses before these: `validation.json` the 252 m winding trail of 18 October 2026, the others the ten 44 m fields of November. They are history, not results for this course.
