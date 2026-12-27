# Sunset Safari (Grey Box)

Open **Grey Box** beside **Sunset Safari** on the Island Map, use the M menu,
or [play the course directly](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=sunset-safari-greybox).

The first jump offers a choice. Land on the drifting raft and jump again for
the boxes on Heron Island, or drop into the lagoon and swim out. This is the
question the river keeps asking. When is it worth staying dry?

The main course is an independent layout with about 2.1 km of travel. It
uses the existing Sunset Safari greybox slot and its own **Willowmill Cache**
bonus room. The campaign course, its bonus, saves and totals are separate.

## Reading the river

- **Turquoise** water has depth and a sloping way out. There are seven such
  pools. **Deep blue** below a fall costs an attempt.
- **Gold** carries you. The pale caps of the water jets work the same way.
  Board a jet near the bottom of its stroke. Walk to the outgoing edge
  during the rise and jump across near the top.
- **Orange diamonds** throw you. Walk off the cream lip to take the ordinary
  bounce. For a high bounce, hold Jump **after leaving the lip and before
  touching the spring**. Look for the double chevron and the higher fruit.
- **Mint** marks optional perches. **Orange strips** mark deliberate
  takeoffs. **Red** footing shakes before it goes.

## Following the water

The numbered groups in the editor are the sections below. Each new section
after the first has a checkpoint on solid ground. In playtest, with debug
controls visible, K and L move between them.

| Sections | Passage | What to try |
| --- | --- | --- |
| 1–3 | Watering hole and split millrace | Learn to recover in water. Skirt the wake of the skimmer or jump to its island. Cross the pulse on the sandbar. Try a held bounce to the high left bank for a life. The right bank takes a moving spring downstream. |
| 4–6 | White Falls | Watch the ferry from the side, bounce off a turtle to reach the overhead row, then ride a 23.4 m column of water. For the nest above the entrance, leave the column to the **left** halfway up. Catch it again and leave to the right. |
| 7–8 | Sun crown and the hidden cove | The held bounce now opens a route across three uneven jumps to the crystal. A miss puts you back on the lower path. Watch the falling water lift at the next brink. Jump for the island it reveals or swim straight out. |
| 9–10 | The migration | Footprints cross the whole mud flat. Run the wide shoulders or jump off the raised banks over the backs for the cache between the two animals. Ride onto the river, steer for the reed island, then carry speed across the flying fish. |
| 11–12 | Drawdown | As the river falls, fruit lines resolve into stepping stones. The second drawdown exposes two ways round a boulder. On the right the mud gives way. On the left a hunter guards the supplies. The bonus pad sits outside the turn into the mill. |
| 13–14 | Willowmill and the locks | Ride the first wheel and bounce off the second. Land on the TNT and leave it behind. Its fuse sets off the yellow switch so the waiting boxes over the spring become solid. Cross the locks as they unfold. |
| 15–16 | The spillway | The current brings a stack towards you. Jump the rolling millstone, climb the slope, then ride a jet that moves sideways as the falls part. |
| 17–19 | The waterfall descent | Catch a ledge between throws, cross loose shale, choose the high nest or the low flying line, then follow one long bend over four springs. Watch the receivers move underneath the fruit. |
| 20 | Through the sun | Three last throws end on a broad rock. Stop and look down. A step off the lip drops 42.3 m into the reflection. Swim ashore, hit the green switch and take the gate. |

## The optional route

The [crystal](CRYSTAL_DESIGN_BIBLE.md) is on the fourth mint perch inside
the sun, at `[315.6, 45.2, -296]`. Practise the launch at the split
millrace. The checkpoint at the crown gives another run-up, and the two
lines share an exit before the cove.

There are **187 counted boxes on the river** including the 19 checkpoints,
plus **27 in Willowmill Cache**. All four river life crates are off the
direct line. Four Nitro boxes separate the central animal crossing from its
shoulders. Two more divide the dry fork. The switch on the home bank clears
all six. Neither the crystal nor a box count locks the exit.

The [gameplay bible](GAMEPLAY_DESIGN_BIBLE.md) informed the two routes and
their rewards (laws 1–8 and 10), the warning before the mud goes, and the
use of a moving enemy as a spring (laws 12–16). The camera changes on
sheltered ground. The two side views show timing and height. The forward
views leave room to read the river across its width (parts IX, XI and XIV).

## Editing and checking

The [course JSON](../src/levels/sunset-safari-greybox.json) is authoritative.
The [bonus](../src/levels/sunset-safari-greybox-bonus.json) is a separate
editable level. A stored edit of the previous monochrome layout moves to
**Old Sunset Safari** on opening the new level outside the editor.

The [layout tools](../tools/sunset-safari-greybox/) describe this iteration
in metres along five reaches. They never read the campaign course. Use an
output path to inspect a scratch build. Without one the builder checks the
last published file's digest and refuses to overwrite a later hand edit.

```sh
node tools/sunset-safari-greybox/build.mjs /tmp/safari-study.json
node tools/sunset-safari-greybox/play.mjs
node tools/sunset-safari-greybox/play.mjs --all
node tools/sunset-safari-greybox/play.mjs --from=9 --to=9 --all --delay=120 --early=1.1
```

The traversal check loads the editable source through the game registry and
steps the real Player and Level at 60 Hz. It sends stick and button inputs.
A section start uses the game's checkpoint warp and respawn. Delay is in
frames and early is the jump release distance in metres before a marked
takeoff. The all-box check also plays the linked room and resumes at its
return point. The browser owns the presentation and inventory transfer.
