# Nightmare Grove

A haunted wood that a demolition crew mined and never came back to. Their printed safety sheets are still pegged out at every field. The way across is on the sheet, and the sheet tells the truth. Play `/?playtest&level=jungle-minefield`.

The course is about 910 m long, always forward, with 15 checkpoints. It was rebuilt from nothing in December 2026: [why](#why-it-was-rebuilt).

## The rules of the ground

The player learns five things, and every field keeps to them.

1. **Pale ground is safe.**
2. **Dark dug earth is mined**, unless the sheet has boots on it.
3. **A click lights the whole patch of wrong ground red.** All that is red is about to go up, and nothing else is: a hand's breadth beside it he is safe. In the clue fields he has 1.8 seconds to step off it. Running on over it for more than 5.5 m, or coming down on it from a jump, sets it off at once. (Among the logs a hop that falls short costs him nothing but the way back up, and on the wood he is safe whatever goes up beside it.)
4. **Green is Nitro.** It kills at a touch, it always glows, and it never lies under a clue.
5. **A black crater is spent.**

Right beds ring and turn gold under his feet. The charge that killed him last time carries a red pennant. After two deaths in a field, small lights hover over its right beds.

The third rule is what makes the sheets matter. A slip is forgiven: at a full run he has about half a second to notice and turn round. Ignoring the sheet is not. Every straight line over a clue field has more wrong ground on it in one piece than the longest double jump, down the seams between the beds and along the kerb too. The earth is too soft for wheels as far as the last bank, so the board does not help either; the hill after it is there to be ridden.

## The course

| Where (m) | What | What it adds |
|---|---|---|
| 0 | The dig | TNT sinks into the ground box by box: whole, half in, only the tips, a bare heap. Nitro does the same on the other side. A bough falls on a heap and shows what is in it. Between two walls of sandbags everybody hears the click, with time to spare. |
| 66 | 1. Watch your step | Everything is in sight. The sheet shows just that, with the way between. |
| 130 | 2. Row by row | The ground stops telling. The sheet does not. |
| 197 | 3. Light it and run | A belt of Nitro too deep to jump. One red box clears it. |
| 256 | 4. Moon beds | A key instead of a plan: one sign is right, wherever it lies. |
| 303 | The big clearing | Rest, and the bonus round. |
| 341 | 5. Trust the map | Nothing on the ground but squares of white cord and four landmarks. |
| 416 | 6. The logs | A dry way over it all, from trunk to trunk. |
| 498 | **The Big One** | A bundle twelve metres across. The crystal hangs over its highest stick, which is a trigger. Then there are six seconds to be somewhere else. |
| 522 | 7. Do not stop | Every row clicks. What goes off is behind him for as long as he runs. Half a second of doubt is forgiven, a whole one is not. |
| 627 | 8. Read each row | A sign for every row. |
| 671 | 9. Which cord | Three red boxes, three cords in a tangle. One runs to the Nitro, one to a pile of boxes, one only fizzes. |
| 707 | 10. Last dash | The run again, shorter. |
| 750 | Over the wood | The last fire, and the first sight of Old Nightmare. |
| 776 | The way down | Buried charges go up on either hand ahead of him. |
| 913 | The gate | Between the great tree's teeth. |

Every sheet is shown three times: on a notice board on the way to it, flat on the ground at the lip, and on the bank at the far end, where it faces him for the whole of the crossing. (The last two fields lie on short islands and have no board.) The lens rises over each field so that the sheet and the ground are in one picture, and sinks again in the camps. A checkpoint stands a few metres before each sheet, out of reach of everything, and another at the near end of each of the three long camps, so that a gamble there never costs the field before it.

## Where things are

| File | What it owns |
|---|---|
| `src/levels/nightmare-grove/fields.ts` | The ten fields. One table for each makes both what is buried and what is printed, so they cannot disagree. |
| `src/levels/jungle-minefield.ts` | The land, camps, boxes, cameras, the dig, the Big One and the way out. |
| `src/buriedCharges.ts` | The rule of the charges. No picture depends on it and it depends on none. |
| `src/nightmareGrove/prints.ts` | The sheets, drawn from the field table onto canvas. |
| `src/nightmareGrove/ground.ts` | The earth, painted by the shader. The level only says how much turf lies at a place and what is under it; the line between pale and dark is always a sharp one. |
| `src/nightmareGrove/chargeArt.ts` | What is seen of an explosive in the ground. |
| `src/nightmareGrove/{trees,growth,works,landmarks,sky}.ts` | Trees, plants, camp gear, the giants and the night. |
| `src/nightmareGrove/kit.ts` | Sets all of it down. Every piece is an ordinary `decor` kind (`grove…`) and can be placed in the editor. |
| `src/labFires.ts` | The Fire Lab's flames, burning in a level (`torch` with `fire`). |

The data format is in [LEVEL_FILE_FORMAT.md](../LEVEL_FILE_FORMAT.md#mined-ground).

**To change a field**, change its table in `fields.ts`. The charges, the red patches, the sheet, the squares of cord and the landmarks follow. For a clue field keep ten metres of wrong ground in one piece somewhere on every straight line, seams included, or it can be crossed blind. `tools/test-nightmare-grove.mjs` measures and runs every line and says so. Everything behind a field moves with its length: the camps are placed from the top of the bank before them.

## Made in code

No picture and no model file is loaded for the level's own scenery. The ground, the trees and their faces, the sheets, the explosives, the camps, the moon and the sky are all built by the files above when the level starts, in about a second. The fires are the Fire Lab's own, unchanged. The boxes, the checkpoints, the crystal, the bonus stone, the gate and the hero are the game's.

`src/groveAssets.ts` and `public/grove/` belong to the old course. The greybox and the Banana Bay greybox still use them.

## Checks

```sh
node tools/test-minefields.mjs             # the rules on small fixtures, both kinds of minefield
node tools/test-nightmare-grove.mjs        # the level, played: who reads gets across, who does not is blown up
node tools/test-nightmare-grove.mjs 4 5    # only those fields
node tools/test-grove-bonus-entrance.mjs
node tools/test-nightmare-grove-browser.mjs http://127.0.0.1:5259
```

## Why it was rebuilt

The owner liked the idea and not the level: "borderline unplayable because the terrain is hard to read and you die too easily". Measured from the play camera, the ground ahead of him averaged 22 of 255 in the old fields; it is 70 to 131 now. Safe ground was 8% of the footstep fields and looked like all the rest. Any wrong step set off the whole field at once. The clues of the last three fields were torn away, so that nobody could do better than guess: about 190 deaths to get across one of them by chance and 1,370 for another. A death in the third field replayed 280 m.

## Earlier versions

The JSON files in this folder record the two courses before this one: `validation.json` the 252 m winding trail of 18 October 2026, the others the ten 44 m fields of November. They are history, not results for this course.
