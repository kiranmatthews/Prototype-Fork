# Haunted Hassle · the last train

[Play the grey box](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=haunted-hassle-greybox)
or choose **Haunted Hassle (Grey Box)** in the side menu. The park is an
editable port reference. Its prizes and times stay out of the campaign.

![The park map, from the ticket windows at bottom left to the train at the top](HAUNTED_HASSLE_GREYBOX.svg)

## First ride

You can stay on the board all the way to the station. There are **133**
main course crates on that ride. Step off for three tills of three crates
each to bring the total to **142**. The separate bonus adds **29** for a
full tally of **171**. The station opens even if you skip the prizes.

| Move | Default keyboard controls |
| --- | --- |
| Get moving | Hold **Right** and **Space** to mount and charge. Two thin red stripes count down to the wide release mark. |
| Turn with the boardwalk | Roll from **Right** to **Up** on the first and third bends. Reverse the sequence on the return to profile. A diagonal works through the bend. |
| Wall jump | Release on the single red stripe. Let go of the direction and tap **Space** at each striped face, starting on the right. Follow the mint arrows. Ride right off the last rebound. |
| Transfer | Hold **Right** and pump through the bottom with **Space**. Let go as you rise. Tap **Space** again while hanging above the right lip to cross the spine. |
| Grind | Hold **E**, steer against the balance needle and release to roll out. **F** spins a rival off a rail. |
| Raid a till | On foot, run left and tap **Q** just before the opening. The slide settles into a crawl. Spin low with **F**, then crawl right to stand up. You can also hold **Q** and crawl in. |

## A ride round the park

Distances follow the centre of the boardwalk from spawn.

### 0–510 m · ticket windows

Look left for the first till. Two wooden crates hide a life. The trial
clock is on the roof. For the second till, hold **Q** to brake and step
off ahead of the **46 m** drop. Release it, walk off the right edge, then
slide back under the counter. Use the spring to leave. The mounted line
jumps straight over this well.

The **first bell** takes two kicks. Come down on the **!** plunger to
reveal three boxes. Let the rebound carry you over the Nitro. Miss a
kick and you can roll back out under the left plate for another try.

The **second bell** takes four kicks. Reach for **E** as you clear the last
plate. The wire rises and falls between the two gauges. A net gives you a
second shot. On the grandstand, spin the usher into the pins.

At **Double Dip**, transfer across the fixed spine. Pop out of the second
bowl onto the speed pad, jump to the lift and use the stripes on its moving
face to jump off again.

### 510–1490 m · dodgems, flume and carousel

Turn up the boardwalk. Ride the left roofs for six crates or drop into the
dodgem pit on the right. The next split reverses the high line. Take the
right ramp and straighten the board before releasing on the balcony
stripe. Land on the TNT and let the fuse clear the live fence and the
stack beside it. Aim left as you come down. A hard right carve at
takeoff carries you past the stack on the left bank after the next jump.
The low left lane skirts the bumper. Cross right on the three ramps to
the ice.

The right rail stays high round the flume. Spin the other rider and grind
through four crates. A spiked turnstile patrols the trough below. At the
carousel, ride the raised organ keys **right, left, right** for three stacks.

Take the left rail after the **ticket exchange** checkpoint. Spin **!**
on the gold pedestal to your left to light six crates on the return curve.
The boost comes after the rail. Follow the fruit out to the right and jump from the ticket queue
onto the bonus pad. The room returns you on foot to the broad deck.
The main road turns right into the arcade.

### 1490–2120 m · swinging ship and hour wheel

The fortune teller at **1564 m** hides the last till. As at the first
well, drop off the counter and turn left. Ride out onto the orange net
below the mast. Let it launch you into the first face, then kick twice.
The approach brings the swinging ship down to meet you. Jump aboard,
cross the deck and release on the moving stripes for the opposite quay.

Climb **six kicks** at the hour wheel. The last two faces shift to the
right. Come down on the TNT, ride the rebound over the two Nitros and
keep moving. Hold Jump through the next net to reach the crystal inside
the gold ring. The lower bounce still makes the checkpoint.

At **the Waltzer** all three bowls rise together. Cross two spines, then
watch the end of the trapeze. Pop as the rail slides left towards the
mint diamond and hold **E**. If the rail is moving away, ride back down
and take another pass. The two short decks after the rail lead into the
last bend away from the camera.

### 2120–2987 m · train yard

Ride the signal box roof on the right for four lockers or race the
crossing car down in the cutting. Aim for the centre as the routes
rejoin. Hit the checkpoint, then edge right on the kicker over the
points. Go past the right fender for three boxes and cut left onto
the chain lift. Release Grind, ollie over the live insulator and catch
the rail again for four more boxes. There is room to take the hill by road.

Take the stack on the left before the pair of moving awnings. Pick a
descending roof. Beyond it, the high left parapet carries a speed pad
and a rail through five crates. The low right gutter has a crossing car
and a jump. The three gables carry stacks on the **left, right, left**.

Spin the conductor into the last three pins. Jump over the last car or
take the right rail through four fare dodgers. Cross back to the green
switch on the left and spin it to clear the remaining Nitros. The jaws
open as you approach the ghost train entrance. With all 171 crates,
steer just right of centre to pick up the box gem beside the exit pad.

## Editing and testing

The [main JSON](../src/levels/haunted-hassle-greybox.json) and
[bonus JSON](../src/levels/haunted-hassle-greybox-bonus.json) are independent.
This pass changes the main course. If a local edit masks the source,
back up the edit before using Restore Original in the Project panel.

The [route](../tools/haunted-hassle-greybox/route.mjs) converts metres and
lateral offsets to world X and Z. Positive offsets go right in chase view
and towards the viewer in profile. Three physical 44 m bends connect the
two promenades to the roads. A fixed view spans each bend. The camera
blends to the chase distance and pitch on straight track.

The counters have 2.2 m of clearance. The [component notes](LEVEL_FILE_FORMAT.md)
describe the `crawlUnder` height checks and the `laneTurn` zones. The [side-on pipe
notes](SIDE_ON_PIPES.md) describe how to keep lifting spines joined.
The bowls, decks and carriages share a vertical cycle. The rail has
its own horizontal cycle.

The [drawing script](../tools/haunted-hassle-greybox/build.mjs) has no
campaign input and never runs during a game build. It checks a digest
before writing to the level source. Pass a new filename to try a variation
after hand edits.

```sh
node tools/haunted-hassle-greybox/build.mjs /tmp/haunted-study.json
node tools/haunted-hassle-greybox/play.mjs --verify
node tools/haunted-hassle-greybox/play.mjs --restarts --keys
node tools/haunted-hassle-greybox/play.mjs --keys --prizes
node tools/haunted-hassle-greybox/play.mjs --all --slide
node tools/haunted-hassle-greybox/play.mjs --all --slide --bonus
node tools/haunted-hassle-greybox/play.mjs --trial --charged
```

The driver sends inputs to the production controller at 60 Hz. It aims
at the authored stripes and will need revisiting if you move them.
`--restarts` uses the 14 actual checkpoint spawns. Try
`--from=1802 --to=1911 --miss=6` for the last missed kick or
`--from=1910 --to=2040 --phase=6 --skip=1988` for an early pop,
a fall and a timed retry on the trapeze. `--phase` sets the initial
motion clock in seconds. It keeps running through a death.

| Ride | Main crates | Wall kicks | Transfers | Grinds | Crystal |
| --- | ---: | ---: | ---: | ---: | --- |
| Keyboard, road | 88 | 14 | 3 | 2 | No |
| Continuous charge, road | 71 | 14 | 3 | 2 | Yes |
| Keyboard, all seven rails | 133 | 14 | 3 | 8 | Yes |
| Rails and three till slides | 142 | 14 | 3 | 8 | Yes |

These are sample rides. Crates hit by an usher can vary with timing.
The rail hop counts as two grinds. The first three rides stay mounted
after getting on the board. All four runs exclude the bonus room.
Adding `--bonus` to `--all --slide` plays the linked room on the same
rider, checks the remount and requires the box gem and all 171 crates.
Gold, silver and bronze on the trial clock are 2:05, 2:36 and 3:30.
