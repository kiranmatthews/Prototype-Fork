# Haunted Hassle · the last train

[Play the grey box](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=haunted-hassle-greybox)
or open **Haunted Hassle → Grey Box** on the Island Map. In the M menu, pick
**Haunted Hassle (Grey Box)**. This course is the editable port reference.
Its prizes and times stay out of the campaign.

![Plan of the four stretches of boardwalk, from the ticket windows to the station](HAUNTED_HASSLE_GREYBOX.svg)

## First ride

Follow the boardwalk right. Hold **Space** with a direction to get on the
board and charge an ollie. Two thin red stripes count down to a wide one.
Release on the wide stripe. The first jump has a prize well and a spring
under it. The water beyond the next one is real.

At the high striker, ride in under the left wall. Release on the **single**
red stripe, let go of the direction and tap **Space** as the board meets
each striped face. Start on the right. The mint arrows point to the next
contact. Ride right out of the top. If a kick goes missing, fall to the mat,
roll back out to the left and take another run. Ease off the direction and
press again after the board turns.

The camera pulls behind the skater twice. Change from **Right** to **Up**
as it turns, then steer left and right. Spin with **F**. A spun usher can
clear a whole stack farther down the pier. Hold **E** for a brass rail,
steer against the balance needle and let go to return to the road.

It is possible to ride from the first two crates to the station without
stepping off. The three tills under the counters and the bonus room are
detours for the crate gem. Neither the gem, the crystal nor a loop locks
the station.

## A walk round the park

The numbers below are metres along the centre of the boardwalk, measured
from the spawn. They still increase as the road doubles back. The sketch
in [route.mjs](../tools/haunted-hassle-greybox/route.mjs) converts a distance
and an offset to world X and Z. Positive offsets are on the rider's right in
chase view and closer to the viewer in profile.

### 0–510 m · the ticket windows

* **Look left before rolling out.** On foot, hold **Q**, crawl left under
  the counter and spin low. The two wooden boxes hide a life. For a timed
  ride, leave the prizes alone and double-jump left onto the counter for
  the clock instead.
* **Drop at 46 m** to reach the second till. Brake with **Q** in advance,
  keep it down to step off, then release it. Walk off the lip, hold **Q**
  again and crawl left. Spin through to the multi-hit crate. Come back right
  and use the orange spring. The upper ride crosses the entire well.
* The first bell takes **two kicks**. The second takes **four**. Each time
  the last rebound goes over the right rim, a diamond shoots up the scale
  to ring the bell. The rubber mat settles the approach speed. The narrow
  rim leaves room to kick without grabbing a ledge through the wall.
* The high wire teaches the hour wheel's trick. Roll onto the net for a low
  bounce or keep Jump held through contact to follow the higher fruit.
  The drop leads into the first loop. Look for the widening deck after it.

### 510–1490 m · dodgems, flume and carousel

The train rattles across the track overhead at the bumper cars. Straighten
through the three fruit under the arch. There are three crates to the left
of the first barrier, three more opposite the live bumper and a stack to the
right of the marshal. Set up for that stack before the ice.

The **right** brass rail runs the length of the flume. Spin the other rider
out of the way to take four boxes. The lower line banks round a spiked
turnstile. At the carousel, pass the organ blocks **right, left, right**.
The stacks sit on the open sides.

Take the **left** rail out of the next checkpoint. Hit the exclamation
crate to stamp six outlined boxes onto the same rail around the bend. Drop
back to the centre or cross right with the fruit to a blue ticket queue.
Jump from its red mark onto the bonus pad. The separate 29-crate room
returns the player on foot to the broad deck. Mount again or spin the
checkpoint on the way into the arcade.

### 1490–2120 m · the ship and the hour wheel

The fortune teller at **1564 m** has the last three crawl prizes. Drop off
the right end of the counter and turn left as at the first well. A life
sits at the back. The exit spring feeds directly into the four-kick climb
up the mast.

Pass the checkpoint to bring the swinging ship down. Jump **onto the ship**,
ride along its deck, then jump again to the opposite quay. The second
set of launch stripes swings with the deck. The ship starts in response
to the rider, so there is no need to wait for a cycle.

Climb **six kicks** at the hour wheel. Charge across the observation
balcony after the last pair of crates and stay on Jump through the orange
net. The crystal hangs inside the gold ring in front of the highest car.
The ordinary bounce passes below it. Both arcs lead to a checkpoint, the
second loop and a long descent.

### 2120–2987 m · the train yard

Pass the raised barrier on its right. The marked rail on the **left** climbs
the chain lift. Release Grind and ollie over the live insulator. Catch the
rail again for four more boxes. The open road runs all the way beside it.

The pink awning carries wood on the right and Nitro on the left. Beyond
it, cut left behind the crossing car. Grind the parapet through five boxes
or jump the break in the roof. A short ice run ends on dry ground before
the last climb. The three gables have stacks on the **left, right, left**.

The conductor can knock down the last three pins. Make the final jump or
ride the **right** rail through four fare dodgers. Cross back to the green
switch on the left and spin it to clear the five remaining Nitros. Empty
cars race past on either side. The teeth lift as you approach. The gate is
right at the entrance to the ghost train.

## Editing and testing

The [main JSON](../src/levels/haunted-hassle-greybox.json) and
[bonus JSON](../src/levels/haunted-hassle-greybox-bonus.json) are independent.
Only the main course changed here. Edit either one directly or replace it
with an editor export. A saved local edit of the previous plain layout moves
to **Old Haunted Hassle** when the game opens this one outside the editor.

The main file groups each stretch by name. The camera, lagoon and rides
also have their own groups. The flat sets have no collision. The ship hull,
spring beds, launch decks and walls do. The only new component option is
[`crawlUnder`](LEVEL_FILE_FORMAT.md) on the three rectangular counter
decks. They have 1.74 m of headroom. The ordinary short movement hull let a
standing player walk right in, so these three undersides check stance height.
Releasing Crouch or pressing Jump inside keeps the player low until clear.

The [initial drawing](../tools/haunted-hassle-greybox/build.mjs) has no
campaign input and never runs during a build. It checks a digest before
writing to the level source. To study a variation after hand edits, pass a
new output filename. That leaves the edited source alone.

```sh
node tools/haunted-hassle-greybox/build.mjs /tmp/haunted-study.json
node tools/haunted-hassle-greybox/play.mjs --verify
node tools/haunted-hassle-greybox/play.mjs --restarts --keys
node tools/haunted-hassle-greybox/play.mjs --keys --prizes --events
node tools/haunted-hassle-greybox/play.mjs --trial --keys
```

The pilot sends ordinary inputs to the production controller at 60 Hz.
Each full run begins at spawn. The restart check begins at each of the 14
actual checkpoint spawns in turn. Use `--from=1802 --to=1911 --miss=6`
to see the recovery after missing the last kick, or
`--from=1649 --skip=1673 --to=1805` to drop into the lagoon and retry the
ship. The driver aims at the original stripe locations. It is a reference
for future playtests and does not follow hand edits automatically.

| Ride | Time | Main crates | Crystal |
| --- | ---: | ---: | --- |
| Keyboard, road | 3:04.15 | 82 | No |
| Continuous charge, road | 2:20.03 | 77 | Yes |
| Keyboard, five rails | 2:53.12 | 117 | Yes |
| Rails and all three tills | 3:29.85 | 126 | Yes |

All four rides cleared both loops and the 16 wall jumps. The first three
kept the board throughout. Only the three tills cost time on foot on the
fourth ride. The full collection adds 29 in the bonus room for **155**.
The times above exclude that room. The trial clock, with time crates, read
**1:41.48** on the charged ride and **2:22.68** on the keyboard ride.
Gold, silver and bronze are 2:00, 2:36 and 3:30.
