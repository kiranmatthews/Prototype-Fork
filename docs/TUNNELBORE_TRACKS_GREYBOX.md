# Tunnelbore Tracks (Grey Box)

[Play the greybox](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=tunnelbore-tracks-greybox)
or choose **Tunnelbore Tracks (Grey Box)** in the development MENU.

A stone sun seals the old railway. When the seal breaks, ride down to the
winding house, climb through the flooded works and get off the last bridge
before the span gives way. The route covers 1,403 m along the track from
the start to the gate. It has three pursuits and eight checkpoints.

## Playing the route

- **Hold Down** on the railway. The camera is in front of you. Steer around
  the dark blocks in the direction of the gold arrows. The fruit marks a
  clear line. Ride straight off white edges. All three descents work at
  ordinary board speed without a compulsory ollie or grind. For a higher
  line, hold **E** or **Triangle** near a raised rail and balance left or right.
- **Move Right** when the camera swings to the side. The stone threshold
  knocks you off the board. Spin through the checkpoint and supply boxes
  with **F** on a keyboard or **Square** on a controller.
- **Jump** at the red bars with **Space** or **Cross**. You grab ropes in
  the air. Release the button after the catch. On the forward swing press
  again, aim right and release to jump across. You can wait for another
  swing or climb higher on the rope.
- **Hold Up** at the foot of a ladder. Keep holding to climb onto a side
  landing. At the double arrows, jump sideways to the next ladder or rope.
  The first two climbs have a floor underneath them for repeat attempts.

## Along the line

Distances follow the track in plan from the playable start. The twelve
numbered groups in the editor follow the same order.

| From | Group | What to look for |
| ---: | --- | --- |
| 0 m | The buried sun | The first ball splits the stone seal and tears the roof timbers out behind you. |
| 76 m | The runaway line | Two broken piers teach alternate steering on a sweeping bend. Both leave the centre free. |
| 296 m | The winding house | Checkpoint 1, a practice swing over a shallow tray, then a jump between two long ladders. |
| 373 m | The broken hoist | Checkpoint 2, a fixed ladder, a swinging cable and a suspended ladder. A counterweight lowers the way across to checkpoint 3. |
| 476 m | The flooded cutting | Shutters slam across the track behind you. The second ball breaks through into the waterwheels. |
| 631 m | The sluice | Follow the fruit through two wider changes of lane. Carry speed across the washed-out track. |
| 794 m | The hanging stair | Checkpoint 4. Swing to the long ladder above the flood. A loose stone runs down a separate line behind the crossing. |
| 879 m | The sun well | Checkpoint 5. The shutters part on a fourteen-metre ascent. Jump to a swaying ladder, a rope and a rigid ladder. |
| 922 m | The split bridge | From checkpoint 6, use both tow ropes as the bridge comes apart. Cross the red sleepers to checkpoint 7. |
| 1,022 m | The last train | A boulder drops down a chute. The first pillars fall across the railway as you pass. |
| 1,172 m | The falling viaduct | Change sides one last time. The outer walkways peel away behind you. The boulder brings down the four remaining sections of track. |
| 1,316 m | Daybreak | Checkpoint 8, one last swing and a climb into daylight. The sun gate is at 1,403 m. |

## Two detours

**The crown.** At the top of the sun well, look back to the left before
checkpoint 6. Jump from the lip to the short suspended ladder above the
swing. Climb left onto the turquoise shelf for the crystal. Jump right
from the end of the shelf to land beside the same lip. The main route
continues straight to the checkpoint.

**Willowmill Cache.** Past checkpoint 7, follow the camera round to face
downhill. Angle towards the bonus stone on the left of the screen.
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
galleries. The launch line follows negative Z. Each gallery gains height
at fixed positions, so its side camera follows the rider up the shaft.

Edit the JSON directly or use the game editor. The drawing refuses to
overwrite a hand edit. To try a variation, pass the drawing the path of a
new file outside the repository. Neither the drawing nor the controller
runs during a build.

Run `node tools/tunnelbore-tracks-greybox/play.mjs` for an input-only
playthrough of the source with the gameplay animation rig. Add `--trace`
to print time, station, lateral offset, elevation, speed and contacts.
Use `--boxes --crystal` for the collection route, `--keys --cruise` for
digital steering at ordinary speed, or `--recover --crystal` to retry the
second pursuit, flooded ladder and red sleepers. The optional `--sweep`
combines these with different approach lines, entry times and releases.
Use `--rails` for all three raised rails at full speed. Run `--trial`
separately to pick up the station clock and check the time at the gate
with checkpoints disabled.
