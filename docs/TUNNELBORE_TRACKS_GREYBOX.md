# Tunnelbore Tracks (Grey Box)

[Play the greybox](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=tunnelbore-tracks-greybox)
or choose **Tunnelbore Tracks (Grey Box)** in the development MENU.

A stone sun seals the old railway. When the seal breaks, ride down to the
winding house, climb through the flooded works and grind round the ore
sink as the last boulder plunges between the rails. The route covers
2,206.5 m along the centreline from the start to the gate. It has three
pursuits, five quarter turns and eight checkpoints.

## Playing the route

- **Hold Down** on the railway. The camera is in front of you. Steer around
  the dark blocks in the direction of the gold arrows. The fruit marks a
  clear line. Ride straight off white edges. The first three raised rails
  give you optional routes around broken machinery.
- **Hold E or Triangle** as the side walks break away on the last viaduct.
  Aim between the gold arrows and stay on either rail until it brings you
  back to stone. Balance with small left or right corrections. The rails
  begin 32 m before the edge. The 98 m crossing requires a grind.
- **Steer through the turns.** Follow the rails from Down through Down-Right
  to Right as you enter a gallery. Reverse that sequence on the way out.
  The camera keeps looking north as the track bends under you.
- **Ride or walk** in the galleries. Hold **Space** or **Cross** with a
  direction to mount. Hold **Q** or **Circle** to brake and step off.
  Spin through the checkpoint and supply boxes with **F** or **Square**.
- **Jump** at the red bars with **Space** or **Cross**. You grab ropes in
  the air. Release the button after the catch. On the forward swing press
  again, aim right and release to jump across. You can wait for another
  swing or climb higher on the rope.
- **Hold Up** at the foot of a ladder to climb steadily. For a faster
  ascent, jump straight up, let go of Up and tap it again near the peak
  to catch a higher rung. At the double arrows, jump sideways to the
  next ladder or rope. The early climbs have a floor for repeat attempts.

## Along the line

Distances follow the track in plan from the playable start. The thirteen
numbered groups in the editor follow the same order.

| From | Group | What to look for |
| ---: | --- | --- |
| 0 m | The buried sun | The first ball rolls out of a blind bore, splits the stone seal and tears out the roof timbers. |
| 76 m | The runaway line | Take the sweeping bend past three broken piers. The centre stays clear. |
| 444 m | The winding house | Doors catch the boulder behind you. Round the bend to checkpoint 1, a practice swing over a shallow tray, then a jump between long ladders. |
| 571 m | The broken hoist | Checkpoint 2, a fixed ladder, a swinging cable and a suspended ladder. A counterweight lowers the way across to checkpoint 3. |
| 724 m | The flooded cutting | The sluice hopper opens behind you. The stone smashes through the shutters and the timber kicker. |
| 940 m | The sluice | Follow the fruit through the changes of lane. Carry speed across the washed-out track. |
| 1,201 m | The hanging stair | Doors stop the second stone before the bend to checkpoint 4. Swing to the ladder above the flood. A smaller stone runs down a chute behind the crossing. |
| 1,336 m | The sun well | Checkpoint 5. The shutters part on a fourteen-metre ascent. Jump to a swaying ladder, a rope and a rigid ladder. |
| 1,379 m | The split bridge | From checkpoint 6, use both tow ropes as the bridge comes apart. Cross the red sleepers to checkpoint 7. |
| 1,529 m | The last train | The counterweight tower drops the third stone onto the railway. The pillars topple as you pass. |
| 1,755 m | The falling viaduct | Change sides one last time. The outer walks peel away. The centre spans fall after the stone clears them. |
| 1,925 m | The ore sink | Grind the gold rails. They fork away from the dead-end iron beams carrying the boulder. |
| 2,088.5 m | Daybreak | Carve right to checkpoint 8, one last swing and a climb into daylight. The sun gate is at 2,206.5 m. |

## Pursuit marks

Each run starts when you pass the release mark. The first two end at
the shelter threshold. The last ends where the iron beams run out, 30 m
into the grind crossing. The gold rails continue for another 68 m over
the open shaft before reaching the landing.

| Run | Release | End | Chase distance |
| --- | ---: | ---: | ---: |
| Bore | 55.5 m | 444 m | 388.5 m |
| Sluice | 754 m | 1,201 m | 447 m |
| Counterweight | 1,553 m | 1,998.5 m | 445.5 m |

## Two detours

**The crown.** At the top of the sun well, look back to the left before
checkpoint 6. Jump from the lip to the short suspended ladder above the
swing. Climb left onto the turquoise shelf for the crystal. Jump right
from the end of the shelf to land beside the same lip. The main route
continues straight to the checkpoint.

**Willowmill Cache.** Past checkpoint 7, follow the track around the bend.
Angle towards the bonus stone on the left of the screen.
At a run, jump about six metres before the stone and land on top.
The return is on the upper siding before the last chase.

## Editing and checking

[The main JSON](../src/levels/tunnelbore-tracks-greybox.json) and
[its bonus room](../src/levels/tunnelbore-tracks-greybox-bonus.json) are
independent editor sources. The campaign course, its progress and its totals
are separate. An old browser edit of the original grey bores moves aside as
its own level. Edits of the colour layout keep their slot.

The [drawing](../tools/tunnelbore-tracks-greybox/build.mjs) shares the plain
geometry helpers from Ripcord River. It reads no other course. The survey
starts 44 m behind spawn. Its station increases down the track and the
cross-track coordinate points towards the camera in the three eastbound
galleries. The launch line runs east. Each downhill run arrives heading
south. A single camera volume covers both sides of each turn, with the
handover to the chase camera on straight track.

Edit the JSON directly or use the game editor. The drawing refuses to
overwrite a hand edit. To try a variation, pass the drawing the path of a
new file outside the repository. Neither the drawing nor the controller
runs during a build.

Run `node tools/tunnelbore-tracks-greybox/staging.mjs` to check the
track and camera headings across the full width of each bend, the
stone releases, a 20-second wait at each threshold and the final fall.
This includes a sustained maximum downhill speed case. A fast skater
can open a lead of over 160 m, so this course keeps stones visible out
to its 370 m scenery range.

Run `node tools/tunnelbore-tracks-greybox/play.mjs` for an input-only
playthrough of the source with the gameplay animation rig. Add `--trace`
to print time, station, lateral offset, elevation, speed and contacts.
Use `--boxes --crystal` for the collection route, `--keys --cruise` for
digital steering at ordinary speed, or `--recover --crystal` to retry the
second pursuit, flooded ladder, red sleepers and a failed jump across the
ore sink. The optional `--sweep` combines these with different approach
lines, entry times and releases. Use `--ride --hops` to keep the board
through all five turns, remount on the bridges and tap Up near the
peak of each jump on the long ladders. Add `--keys --boxes --crystal` to
make the same run with keyboard steering and take the detour to the crown.
Use `--bypass=-1` or `--bypass=1`
to pick a side at the sink, or `--rails` for all three optional rails
and the required grind at full speed. Run `--trial` separately to pick
up the station clock and check the time at the gate with checkpoints
disabled.
