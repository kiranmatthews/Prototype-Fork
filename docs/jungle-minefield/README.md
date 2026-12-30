# Nightmare Grove

About 1968, at night, under curfew: an old road into Saigon that the jungle has closed over, and that somebody has mined from end to end. It is black. What is seen of it is what a few fires and lamps show. Clues hang on paper beside the road, and the paper tells the truth. Play `/?playtest&level=jungle-minefield`.

The course is about 910 m long, always forward, with 15 checkpoints. It was rebuilt twice in December 2026: [why](#why-it-was-rebuilt).

## Two rules of the picture

The puzzle hangs on them, so every change to the level has to keep them. `tools/test-nightmare-grove.mjs` checks both, and also that each clue is whole in the picture where he needs it and that nothing stands before it.

1. **Clues hang.** A clue is one kind of object and nothing else looks like it: a torn sheet of pale paper in a bamboo frame, upright, on his left, three metres up, with a lamp of its own. Two inks, black and red. Only one is ever lit, the one he needs; the next takes over as he comes up to it. Over a field the lens keeps to its line and he moves across the picture (`cameraFollowAcross`), so that the paper stays in it on whichever side of the lane he is. The foot of a sheet is where he stands, and a firefly sits on it where he is. After two deaths in a field its right marks light up one after another.
2. **Ground is things.** Nothing on the ground is printed, painted, chalked, laid out or lit up as a mark. Covers are real objects with outlines of their own. That is how one knows the puzzle from its clue.

The yellow cross that shows where a jump will end is a soft pool of light in this level (`landingMark: "pool"`), because on the paper a cross means "not here".

## The rules of the ground

1. **Round logs are safe.** They lie across the lane where the mines begin and where they end, a pair of torches beside each. The rafts are round logs too.
2. **Between them everything is mined**, unless the paper has boots on it.
3. **A click lights the whole patch of wrong ground from below**, and it rattles. All that does so is about to go up, and nothing else is: a hand's breadth beside it he is safe. In the clue fields he has 1.8 seconds to step off it. More than 7 m on over it, on foot or through the air, sets it off at once, and so does coming down on it from a jump. (Bundles that lie singly, in the first field, are better run away from than turned back over.) (Among the rafts a hop that falls short costs him nothing but the way back up.)
4. **Green is Nitro.** It kills at a touch, it always glows, and it never lies under a clue.
5. **A black crater is spent.** Right ground gives a little under his foot and knocks like bamboo. The cover that killed him last time lies there burnt.

A slip is forgiven: at a full run he has more than half a second to notice and turn round. Ignoring the paper is not. Every straight line over a clue field has more wrong ground on it in one piece than two jumps go (10.4 m with the button held), down the seams between the covers and along the edge too. Two ways past the paper are left open on purpose: a slide, two held jumps and a spin go 15 m for whoever has them in his fingers; and whoever sets wrong ground off, steps back and waits can walk over the craters. That takes as long as reading, and nobody is ever stuck. The earth is too soft for wheels as far as the bridge, so the board does not help either; the hill after it is there to be ridden.

## The covers

| | What | Outline |
|---|---|---|
| `hatch` | planks over a hole, all alike; the first broken ones show what is under them | square |
| `tray` | the round basket rice is dried in | disc |
| `iron` | a corrugated sheet, one corner bent up | ribbed square |
| `leaves` | banana leaves laid round a middle | star |
| `slab` | cast concrete of a drying yard | square, stone |

## The course

| Where (m) | What he does | Where it is |
|---|---|---|
| 0 | The dig: TNT and Nitro sink into the ground step by step. A limb falls on a heap and shows what is in it. Between two walls of sandbags everybody hears the click, and runs on over it: behind it is firm ground. | The road's last houses, banyan roots down their fronts. A taxi with one lamp. SÀI GÒN 18. |
| 66 | 1. Watch your step. Everything is in sight, and the paper shows just that. | The jungle closes over the road. |
| 130 | 2. Row by row. Plank hatches; a plan. A notice on the way there says that from now on he turns back from what glows. | Banyan, bamboo, banana. |
| 197 | 3. Light it and run. A belt of Nitro too deep to jump; one red box clears it. | A rubber plantation. |
| 256 | 4. The right cover. A key: the tray, wherever it lies. | The plantation. |
| 303 | Rest, and the bonus round. Nothing here is mined. | A pagoda, whole, its lamps lit. |
| 341 | 5. Trust the map. Five by eighteen slabs, all alike, and four things standing on them. | The drying yard of a planter's villa. |
| 416 | 6. The rafts. A dry way over mined water, and the easy one: a hop that falls short is forgiven. | A flooded paddy. |
| 498 | **The lost load.** A pallet of ordinary TNT under a net, no higher than his chest. The crystal hangs over it. Standing on it lights it, and then there are six seconds to be somewhere else. | A torn parachute in the trees. |
| 522 | 7. Do not stop. Every row clicks; what goes off is behind him for as long as he runs. | The dyke road. |
| 627 | 8. Read each row. A list: which cover is right in each. | A market street. |
| 671 | 9. Which cord. Three red boxes, three cords in a tangle overhead. One runs to the Nitro, one to a pile of boxes, one was cut. On the paper as overhead one is thick, one banded, one double. | The ramp of the bridge. |
| 707 | 10. Last dash. | The ramp. |
| 750 | The last camp, and the only sky: Saigon in lines of small lamps, two spires, flares sinking behind it. | The bridge. SÀI GÒN 1. |
| 776 | The way down, on the board. Buried charges go up on either hand. | The far embankment. |
| 913 | The gate. | In a twin-rotor transport, its ramp down and its lamp on. |

A checkpoint stands a few metres before each field, out of reach of everything, and another at the near end of each of the three long camps.

## Light

The mood of the first No-Man's Grove was measured and is the target: 19 to 24 of 255 on average, half of the picture under 16, its foot the darkest part. What may be bright is small and means something.

`src/nightmareGrove/lamplight.ts` works out the light of all that burns (some 230 lamps) once, into a field over the course, and every material of the level reads it. So a torch forty metres ahead lights the leaves about it as well as the nearest one does. Behind him the night closes again (three paces back everything is a third as light): the foot of the picture stays black, and what is lit is what he is coming to. `groveshine` pieces are light without a lamp: they even out what falls on a field, so that a cover in one corner is as light as in another. The air ends the view at about sixty metres; from the bridge on it opens (`light` in the level's data). There is no sun to throw a shadow, so a soft dark spot lies under everything that stands on the ground, or it would seem to hang over it.

## What is left out

The setting is a war that people remember. There are no people, bodies, flags, insignia or slogans, no helmet or boots standing alone (a soldier's memorial), and no upright cross. Homes, the pagoda and its forecourt, the altar before a house, boats and planted trees are never blown up, and nothing explosive lies at anybody's door. Explosives stay toys: red sticks and a green glow, never a real mine. Letters appear only on kilometre stones and five shop boards (PHỞ, CÀ PHÊ, HỚT TÓC, SỬA XE, THUỐC TÂY), never near a clue; TNT carries none. A Vietnamese reader should still look at them once.

## Where things are

| File | What it owns |
|---|---|
| `src/levels/nightmare-grove/fields.ts` | The ten fields. One table for each makes what is buried, what lies over it and what is drawn, so they cannot disagree. |
| `src/levels/nightmare-grove/land.ts` | The lie of the land, and what kind of country each stretch is. |
| `src/levels/nightmare-grove/dress.ts` | Jungle, houses, the road's own things, and the bundles along the banks. |
| `src/levels/jungle-minefield.ts` | Fields, camps, boxes, cameras, lamps, the dig, the lost load and the way out. |
| `src/buriedCharges.ts` | The rule of the charges. No picture depends on it and it depends on none. |
| `src/nightmareGrove/prints.ts` | The clues, drawn from the field table onto canvas, and their frames. |
| `src/nightmareGrove/{covers,bundle,chargeArt}.ts` | What lies on the ground, the one size of bundle there is, and what is seen of a charge. |
| `src/nightmareGrove/{lamplight,ground}.ts` | The light, and the ground it falls on: road, mud, red earth, paddy. |
| `src/nightmareGrove/{jungle,undergrowth,gear,town,vehicles,places,air,sky}.ts` | The models, all of code, and the night over the city. |
| `src/nightmareGrove/nightSounds.ts` | Crickets, frogs, a far dog, the rotors at the end. |
| `src/nightmareGrove/kit.ts` | Sets all of it down, and lights the clues. Every piece is an ordinary `decor` kind (`grove…`) and can be placed in the editor. |

The data format is in [LEVEL_FILE_FORMAT.md](../LEVEL_FILE_FORMAT.md#mined-ground).

**To change a field**, change its table in `fields.ts`. The charges, covers, clue and landmarks follow. For a clue field keep ten metres of wrong ground in one piece somewhere on every straight line, seams included, or it can be crossed blind. Where its paper hangs is `HANGS` in the same file. A sheet is whole in the picture until he is a step or two from it, so it stands where the ground it explains ends for him. Nothing may stand between the lens and a clue; `dress.ts` keeps plants under that line and `land.ts` keeps the bank low there. Part 12 of the test casts the rays. Everything behind a field moves with its length.

No picture and no model file is loaded for the level's own scenery. The fires are the Fire Lab's own, unchanged. `src/groveAssets.ts` and `public/grove/` belong to the old course; the greybox and the Banana Bay greybox still use them.

## Checks

```sh
node tools/test-minefields.mjs             # the rules on small fixtures, both kinds of minefield
node tools/test-nightmare-grove.mjs        # the level, played: who reads gets across, who does not is blown up
node tools/test-nightmare-grove.mjs 4 5    # only those fields (11: the lost load and the dig; 12: what the lens sees of the clues; 13: the landing ground)
node tools/test-grove-bonus-entrance.mjs
node tools/test-nightmare-grove-browser.mjs http://127.0.0.1:5259    # how dark it is, and that one clue is lit
```

## Why it was rebuilt

**First rebuild, 29 December 2026.** The owner liked the idea and not the level: "borderline unplayable because the terrain is hard to read and you die too easily". Any wrong step set off a whole field, safe ground was 8% of the footstep fields and looked like the rest, and the clues of the last three fields were torn away. The rules of the ground above come from that pass.

**Second, the same evening**, after the owner had played it: "I need the overly dark mood of the original and I can't have clues painted on the floor, that's too confusing because it doesn't differentiate puzzle clue from puzzle surface, it reads as part of the puzzle. Giant TNT is too big, and can't have TNT written on it. The inspiration was vietnam war era saigon." The first rebuild was a moonlit wood of trees with faces, four times as bright as the original, with its clues pegged flat to the lane. Distances and rules stayed; everything that is seen was made anew.

## Earlier versions

The JSON files in this folder record the two courses before these: `validation.json` the 252 m winding trail of 18 October 2026, the others the ten 44 m fields of November. They are history, not results for this course.
