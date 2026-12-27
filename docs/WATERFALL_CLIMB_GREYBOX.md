# Waterfall Climb (Grey Box)

Play [Waterfall Climb](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=waterfall-climb-greybox)
or choose **Waterfall Climb (Grey Box)** in MENU. The 1,717 m route climbs 160.7 m from the first
stone to the gate. The view follows the river twice and turns sideways for each climb.
With debug controls visible, K and L move between checkpoints.

The first slide ends on dry ground. Try letting go of the stick on the moss, then on the stone.
By the time the player reaches the mill, the place to brake is another moving leaf.

## Reading the water

| Look for | How to use it |
|---|---|
| Lime stripes | Slippery moss. Set up a turn on the stone before it. A low bank pulls the slide sideways. |
| Green leaf | Ride it. Broken lines on the water show the ferry's path. Arrows round an island show the current. |
| Pink leaf with a gold centre | It springs on contact. For extra height, press Jump again on the way down and hold through contact. |
| Sandstone | Dry footing. Look for the next boat, line up a jump or brake the board here. |
| Orange door | Spin by the hinge to drop a bridge. Jump and spin for a raised hinge. |
| Blue pool | A fall costs a life in Classic. The pale vertical sheets behind the ledges mark the falls. |

## Four stretches of river

Each numbered scene has an editor group. The distances below follow the centre of the course
and start at spawn or the scene's checkpoint. The route bends at 470, 875 and 1,317 m.

| Metres | Scene | Line through it |
|---:|---|---|
| 0 | 1. First drift | One broad leaf, then two moving in different directions. Step off to the left islet for a life and get back on the second one. |
| 101 | 2. Counterbank | Slip past the keeper to the left jetty. Let the leaf carry you right. Meet the first fish and the first flower separately. |
| 216 | 3. Running upstream | Jump onto the approaching leaf. Let it turn under you. The next two leaves follow each other across the channel. |
| 307 | 4. The sluice | Spin through the boxes at the hinge. This bridge stays down. Face a keeper on the slick and a fish just before a spring. |
| 399 | 5. The water clock | Four leaves circle the life on the island. Ride past a missed exit and it comes round again. Beyond the arch the waterfall parts. Go left for **The Hidden Spillway**, right for the climb. |
| 492 | 6. Petal steps | Bounce up one terrace, then try a held bounce on the second for the two high boxes. |
| 571 | 7. The spill stair | Drop a timed bridge, cross to the flower and work back up to a short slick shelf. Spin past the fish on the drop. |
| 666 | 8. On the lip | A spring lands you on a moving green leaf in the next pool. Jump to the second spring. A keeper guards the rest before the two fins. |
| 747 | 9. Mill slide | Carry speed down the chute. The long green leaf gives room to slow before the spring and the raised lock. |
| 839 | 10. Window in the falls | One tall flight onto a broad sill. Turn upstream at the gold arrow. |
| 889 | 11. The comb | Carve left, then right round the teeth on foot or on the board. Stay right for speed or cross left for five boxes. Brake on the landing stage. |
| 1,032 | 12. Two boats | The boats run in opposite phases. The fish and four boxes are on the left. Either boat leads to the same landing. |
| 1,111 | 13. Figure eight | Two currents turn opposite ways. Ride the outside for a quick crossing. For the boxes, leave both orbits and visit their centres. |
| 1,186 | 14. Underflow | Drop the lock, slide left to a drifting leaf and take the opposite bank right into the light. |
| 1,339 | 15. Salmon run | Two fish leap between three leaves. Spin across the seams, then let the last flower throw you to the overlook. |
| 1,401 | 16. Eye of the falls | Look for the crystal above the steps before descending. A normal bounce carries you right. The upper branch of fruit curves back left. |
| 1,482 | 17. Two falling doors | Knock the first door down in the air. The second falls into place as a moss slide while you rise. Brake on the long leaf for a shot at the high life. |
| 1,585 | 18. The fountain | One jump starts three consecutive launches. Keep moving right. Both normal and boosted bounces clear the cascade. |
| 1,645 | 19. The source | The highest spring throws you over the river's lip. Spin through the hanging three, slide home and take the last four on the stone. |

## Three optional lines

**The comb.** Hold Jump and steer as you pass the checkpoint to mount. Aim left through
the first four boxes. Start turning right as you pass the first tooth, then aim back left
as the second stretch of moss starts. Momentum carries you through the three boxes on the
right before the board cuts across to the five on the left. Hold Circle on the wide dry
bank to brake and step off. The next checkpoint is between the two jetties.

**Figure eight.** The water clock teaches the trip to the centre and back. In the lower circle
of the eight, jump in and hit the `!` to fill the outlines on the upper island. Catch the next
leaf out. Check the left side of the stone between the circles for another three boxes.
The switch and its five targets share group 113. Falling before the next checkpoint resets them.

**Eye of the falls.** From the overlook, walk down three steps under the gold balcony.
Jump to the pink leaf, boost and steer back left in the air to land on the balcony.
For the return, drop right onto the same flower and ride the bounce to the far bank.
Both routes feed into the narrow moss shelf beyond it.

The course has 82 breakable boxes in 23 clusters plus 18 checkpoint boxes. The switch does
not count. The original greybox bonus adds 46 for **146 total**. All pickups and times
stay outside campaign progress.

## Racing for gold

Turn back left at the start to touch the stopwatch. Spin through numbered boxes to freeze
the clock. Take the right lane out of the comb on the board and brake on the stone for the
right-hand ferry. Ride the outside of both eddies and keep going right at the eye.
That line clocked **2:58.02** against a **3:10** gold target.

## Editing and testing

Edit [the level data](../src/levels/waterfall-climb-greybox.json) directly or export it from
the editor. Earlier local copies move aside as **Old Waterfall Climb**. The
[bonus room](../src/levels/waterfall-climb-greybox-bonus.json) is a separate file.
Groups 101–104 hold the riverbanks and the curtains behind the two climbs.

Keep a leaf's top 0.52 m above the pool. A mover takes its top height in `p.y`.
The 0.68 m skirt sits 0.16 m below the waterline. The water sheet is level with the
top of its pit, 0.25 m above the pit's `p.y`. Check both ends of the leaf's travel
before raising the next pool.

The [original drawing](../tools/waterfall-climb-greybox/draw.mjs) records the dimensions and
timings for the port. It prints to stdout and has no part in the build. Keep subsequent hand
edits in the level data. The tests read that data through the game.

From the repository root, run `node tools/waterfall-climb-greybox/bot.mjs` with any of these options.

| Options | Check |
|---|---|
| No options | Direct route from spawn to gate, skipping the crystal |
| `--all` | All 100 main boxes and the crystal |
| `--all --board` | The same full route with all three downhill clusters taken on the board |
| `--trial` | Touch the stopwatch, ride the board down the right lane and beat the gold time |
| `--bonus` | All 46 boxes and the return gate in the separate room |
| `--from=11 --to=12 --board` | Board carve into the right lane, dismount and ferries. Add `--all` for the cargo lane. |
| `--keys --high --clock=1.4` | Digital directions, a held fountain chain and a different starting phase |

Use `--from` and `--to` for individual scenes, `--late` to vary jump release by −4 to +5 frames
and `--trace` for the ground under each landing. A partial run places the player at the first
selected checkpoint before play starts. From then on the pilot drives the normal controller.
