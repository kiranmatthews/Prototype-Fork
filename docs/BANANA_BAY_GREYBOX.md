# Banana Bay (Grey Box): the layout

A 2.9 km loop round a bay, in 23 short scenes. It is a low-stakes boardwalk course: small gaps in a steady rhythm, over
sand and shallows more often than over deep water. Play it at `/?playtest&level=banana-bay-greybox`.

The data is [`src/levels/banana-bay-greybox.json`](../src/levels/banana-bay-greybox.json). Edit that file, by hand or with
the in-game editor. Each scene is an editor group.

## Colours

| Colour | Meaning |
|---|---|
| Tan sand, orange planks | Safe ground |
| Pale turquoise | Shallows: slow wading, never fatal |
| Dark blue | Deep water: costs a life |
| Red boards | Fall away after he stands on them |
| Yellow rafts and lifts | They move (the game draws them as blue metal plates) |
| Orange or teal half-pipe | Skate line |

## Scenes

| At | Scene | What he does there |
|---:|---|---|
| 0 m | 01 Driftwood Cove | Walled in. Hops two logs, spins a crab, leaves through an arch |
| 68 m | 02 First Planks | Boardwalk gaps of 2.6 to 3.4 m over dry sand; a low road beside them |
| 188 m | 03 The Keyhole | Dog-leg cave: a ledge, then round two pillars |
| 240 m | 04 Tide Pools | Twelve stones, swapping sides, over shallows |
| 346 m | 05 Lifeguard Run | Boardwalk with towers to go round; a parasol to bounce off |
| 458 m | 06 Dune Gully | Up a dune, down a winding half-pipe |
| 614 m | 07 The Ladders | Three storeys and three ladders up a rock wall |
| 680 m | 08 Headland Catwalk | Round the outside of a cliff: gaps, loose boards, a swinging stone, a rail |
| 888 m | 09 Waterfall Hollow | Two lifts behind waterfalls |
| 962 m | 10 Rope Gorge | One rope, a rock to rest on, then two ropes in a row |
| 1,042 m | 11 Smugglers' Cave | Pillars, stores, two ferries; the bonus room |
| 1,174 m | 12 The Flume | Half-pipe out of the dark into daylight |
| 1,358 m | 13 Stilt Village | Square corners between houses, a raft, moored boats, a roof walk |
| 1,580 m | 14 Rafts and Reef | Two rafts, three stones, two sinking floats, pontoons |
| 1,722 m | 15 The Wreck | The one crossing pipe, the hold, a ladder through the hatch, a rope; the crystal |
| 1,842 m | 16 Banana Rock | Once round the landmark, climbing |
| 1,974 m | 17 Broken Bridge | Quick steps over a sagging bridge, a ladder, a long rope |
| 2,064 m | 18 Blowhole Cave | Spouts throw him up to the next shelf |
| 2,174 m | 19 The Long Drop | Six ramps down, a gap after each: best on the board |
| 2,374 m | 20 Low Tide | Rolling sand, nothing fatal on it |
| 2,534 m | 21 The Sandcastle | Between the towers and along the broken ramparts; falling off only means the low way round |
| 2,630 m | 22 The Promenade | The first boardwalk again with 4.4 m gaps, and a rail over all of them |
| 2,814 m | 23 Beach Party | One last pipe and the gate |

## Rules the layout keeps

- **Close the road, show the place.** A bend, cave, wall or hull hides the course after a few landings. Long views are
  kept for landmarks: Banana Rock and the wreck's mast are in sight long before he reaches them.
- **One place, one idea.** Three to six obstacles, then a checkpoint and somewhere new.
- **Teach over sand, test over water.** The first catwalk gap has a shelf and a ladder under it.
- **Four pipes in 2.9 km**, each a different job, with climbing or platforming between them. Only one is a transfer.
- **Every required gap can be jumped on foot.** The board is faster, never needed.
- **The crystal** hangs across from the crow's nest: up the mast ladder, then a jump over the deck.

## Tools

```bash
node tools/banana-bay-greybox/bot.mjs
```

A scripted player runs the whole course with the real `Player` and `Level`. Name scenes to run only those
(`bot.mjs gorge,cave`), add `--late=4` for late button presses, or `--extras` for the crystal and the recovery ladder.
It follows the route in `layout.mjs`, so it stops matching once the JSON is edited by hand.

```bash
node tools/banana-bay-greybox/sightlines.mjs
```

Measures how much of the road ahead the play camera sees. It reads the JSON itself and takes any level file.

`build.mjs` wrote the first version of the JSON from `layout.mjs`. It refuses to overwrite a file edited since then.
