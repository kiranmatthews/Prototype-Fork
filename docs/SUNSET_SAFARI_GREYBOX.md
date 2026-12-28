# Sunset Safari (Grey Box)

[Play Sunset Safari](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=sunset-safari-greybox) or pick **Grey Box** beside Sunset Safari on the Island Map.

Look up from the first footprint. The stone elephant is the last stretch of the level. You go between its feet now and cross the same ford on its back on the way home.

[![The course plan and its elevation profile](SUNSET_SAFARI_GREYBOX.svg)](SUNSET_SAFARI_GREYBOX.svg)

## Reading a bend

Follow the fruit into a turn. Where the trail divides, look at the surface on the other side of the gap before jumping. The camera looks ahead into the bend. Forward follows the path under your feet even as the view moves.

- **Turquoise water** lets you swim. Striped poles mark the reach of a flood. White ripples point downstream. A fall into the dark channel costs an attempt.
- **Red** footholds break away. Look for the narrow rails along the horns, the whisker and the tusks.
- **Orange** marks a takeoff. On a board, charge on the approach and release at the edge. On foot, if the orange tray is **below** the lip, walk off to bounce.
- **Mint** marks a detour. The three small chevrons at the falls and on the elephant point to a high landing. Hold Jump **after stepping off the lip and before touching the tray** to reach it.

## Places to try

The numbers in the plan are checkpoints. Press **M** to show the debug controls if they're hidden. Use **L** for the next checkpoint and **K** for the previous one.

| Start at | Look for | Try this |
| --- | --- | --- |
| Spawn | Two flooded footprints | Skip across the toes. For the life, follow the right bank down into the second print and back up to the mint ledge. If you miss, swim past the last toe and walk up the shallows. |
| 1 | The stamping feet | Cross diagonally between the falling feet. The lower shelf under the left ankle is a second way across. |
| 2 | Split trunk | Take the left branch over the lower path to the nest. The right branch passes underneath and ends at a spring. Spin the bridge open or jump along the loose bark. |
| 3–4 | The oxbow and dam | Jump up the water jets on the inside of the bend, or follow the long ledge into the waterfall. Try the held bounce to the fig on the right. |
| 5–6 | Giraffe gate | Grind the inside horn across a missing piece of riverbank. The road around it banks up the outside. Keep right at the giraffes and jump the gap in the high shoulder, or duck between their knees. A retry at 6 starts on the board. The bonus pad is on the left at the jetty. |
| 7–8 | Willowmill | Hold forward around the first wheel. Jump off at the narrow waist and catch the faster wheel turning the other way. For the boxes, cut inside both rims on the fixed shelves. |
| 9 | Sluices | Bounce off the TNT, give it time to set off the switch, then spin through the newly solid boxes above the jet. The lock doors come down one at a time around the bend. |
| 10–12 | The migration | Vault the crossing herd or run up the outer bank. Double jump to the green switch behind the hippos. Take a board across the lagoon and cut left from the jump bank to land on the moving raft. |
| 13–14 | The water draws back | As the footprint drains, swing wide around the left rim or jump across the five exposed toes. Double jump to the high third toe for the life. After the crossing, get onto a rib to let the stone roll by. |
| 15–16 | Acacia crowns | Cross from crown to crown via a swinging bough. The narrow branch on the right takes you to a crumbling nest. |
| 17–18 | Baobab | The path wraps all the way around the tree. Jump inside the first curve for a life, then look outside the next bend for the three knots. Finish directly above the entrance. |
| 19–20 | The last board run | Ride the whisker on the left, launch over the cut, or stay low on the right for the boxes. If you take the jump, steer left after landing to line up with the checkpoint. Follow the tail back over the ford. |
| 21–22 | Sunback | Use the bounce you learned at the dam, this time to the **left**. Jump along the ear to the crystal. If you land in the saddle, circle back on the right. Balance to the tip of a tusk to skim out on the board. For the last boxes take the trunk and swim out. |

## Riding the flood

All three pools sit below the trail. You can wait on the dry approach and watch the water climb the striped poles. White ripples show which way the current will carry you. When the water rises, it lifts the remaining boxes. They drift across at the crest, then settle as the water drains. Each pool cycles through three arrangements. A box you broke stays broken. A retry starts the wave over and keeps the boxes you banked.

| Pool | One cycle | What to watch |
| --- | ---: | --- |
| Second footprint, before checkpoint 1 | 10.1 s | The first wave takes the three wooden boxes from the toe to the right bank. The next splits them across both paths. Follow the first load to the extra life. |
| Hippos, checkpoint 11 | 12 s | Two floating Nitros cross the swim lanes. Pull left against the current to swim behind the first charge and climb out beside the green switch. Or use the diagonal of wooden boxes to jump there. The switch clears the charges here and downstream. The first wave leaves two boxes beside it. The right channel lets you swim past both charges. |
| Outside bend, checkpoint 13 | 12.85 s | The water drops 6.35 m, exposing the left rim and the toes on the right. The next flood carries the boxes onto the rim. If it catches you there, **swim right**. The current spills through the notch in the left bank into the gorge. Miss the high toe and you can follow the fruit up the slope beside it to the fourth toe. |

Miss the jump off the moving hippo? Swim right around the next back or press and release Jump again once you are in the water. Just beyond checkpoint 13, stop at the lip above the water to watch the crossing change. After the second wave, one box sits on the rim and the other two are back on the first toe.

## How the camera follows the route

The [gameplay bible](GAMEPLAY_DESIGN_BIBLE.md#part-xiv--section-beats-camera-and-level-flow) calls for the next decision to be visible. At the dam you can see both the left bank and the high fig on the right before you step off. The ear repeats that choice in reverse. At Willowmill the view rises over the first wheel so you can pick your exit. The second wheel turns the other way and brings the view down to running height.

The camera aims eight metres ahead on the path. The controls use the tangent at the player. On the way up the baobab the camera makes one full turn, and the branch you started on comes back into view underneath you.

## Editing

The [course JSON](../src/levels/sunset-safari-greybox.json) and [Willowmill Cache](../src/levels/sunset-safari-greybox-bonus.json) are separate editable levels. The campaign level and progress are independent. An older browser edit of the riverbank layout moves to **Old Sunset Safari** when the level is next loaded outside the editor.

Groups 01–21 contain the playable sections. Groups 22–28 hold the landmarks. Group 29 contains the surface marks and group 30 contains the steering lane and most of the camera views. The powder switch and its outline boxes share group 51.

Select the water mesh to edit the rise, timing and current. Keep the highest mark below both ends of the crossing. The solid bed slopes up to meet the exit. Only the low notch beside the outside rim should overflow. Its lip is at 8.25 m, so the spillway starts 3.9 m above low water (4.35 m).

Select a floating box to edit its second and third stops. The offsets use world X and Z from the first position, which you can move with the box. Duplicate the pool and boxes together to give the copy its own clock. See [playable water](LEVEL_FILE_FORMAT.md#playable-water) for the data format.

The layout in [the course tools](../tools/sunset-safari-greybox/) uses metres along the route, height and offset to the right. The horizontal plan is 2,343 m long. Heights distinguish the two passes through the ford and those around the tree. The lane samples the path at intervals of at most 2.75 m. Fourteen local views blend in and out without changing the controls. The camera rises over the first print so a swimmer stays visible behind the toes. A lower view in the second print looks up the bank towards the exit. At the hippos the view dips to face the approaching Nitro, then rises around the bend so you can see behind the switch island.

To build a separate copy and inspect the routes, run these commands from the repository root.

```sh
node tools/sunset-safari-greybox/build.mjs /tmp/safari.json
node tools/sunset-safari-greybox/play.mjs
node tools/sunset-safari-greybox/play.mjs --all
node tools/sunset-safari-greybox/play.mjs --tides
node tools/sunset-safari-greybox/play.mjs --from=8 --to=9 --delay=30
node tools/sunset-safari-greybox/play.mjs --rail=right
node tools/sunset-safari-greybox/map.mjs > docs/SUNSET_SAFARI_GREYBOX.svg
```

With no output path the builder checks the last generated file’s hash before writing to the editable course. The map reads the saved course. The pilot uses the game’s Level and Player, supplies stick and button inputs, and runs at the fixed physics rate. `--from` and `--to` select stretches **1–23**. Stretch 1 starts at spawn and stretch 23 starts at checkpoint 22. `--delay` waits a number of frames before moving.

The ordinary run takes the low fork and the moving paddles at Willowmill. `--early` sets how many metres before a marked lip the pilot releases a charged jump. The default is 0.52 m. `--all` also visits Willowmill Cache, breaks all 206 counted boxes including checkpoints and bonus boxes, and collects the crystal. `--tides` traces the banks at high water and checks the spillway, all nine layouts, swimming against the current, washout, the switch and a checkpoint retry. `--rail=horn`, `--rail=whisker`, `--rail=left` and `--rail=right` each start at the checkpoint before a grind. The last two runs also check that the board lands in water and reaches the gate.

The camera test samples the heading, local views and spring camera every four frames. It measures rotation between checkpoints 17 and 19, checks for abrupt turns and casts rays to the runner’s chest and head. During a washout, `--tides` checks the view on every step of the fall past the left bank. Moving actors, the animated pose and browser presentation effects still need visual playtesting.
