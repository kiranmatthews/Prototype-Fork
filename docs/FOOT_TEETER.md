# On-foot balance at an edge

## How it should play

Let go near a drop. Bone Man looks down first, eases a foot back and bends the front knee. Both heels settle. The hips move between the planted shoes while the shoulders and hands counterbalance. A long pause brings a smaller second look. Approach from the other side to see the stance and the leading hand switch.

Walk slowly over a dangerous edge. The nearer shoe braces, the trailing foot takes a wider step back and the arms flare at different times. **Let go to stay, steer back to leave, or keep pushing out for a quarter of a second to step off.** A walk-off gets a short airborne reach. The normal late jump still works.

| Situation | Expected result |
| --- | --- |
| Standing still or coasting towards a drop below 4 m/s | With the stick at rest, look over the lip within the warning distance, normally 35 cm. An extra 4 cm on release prevents flickering at the threshold. |
| Moving along the lip, backing away, turning around or gliding on ice | Keep the locomotion animation. A grounded warning can ease out while the next stride starts. |
| Steering sideways after a save | A sideways input above 0.35 with at most 0.35 outwards keeps the part of the step along the lip. Running out of floor at the next corner ends that support. |
| A step within 80 cm, a seam up to 20 cm across, a wall in front of the drop, or equal exposure on opposite sides of a beam | Skip the standing warning. An overhead slab beyond the lip cannot hide the drop. |
| Narrow strip with one edge closer | Shorten the backward step. When the strip is shorter across than a shoe, turn both feet along its length. Let the shoulders turn while the eyes follow the drop. |
| Convex corner or slope | Make room for the outer edges of both shoes, including when one foot reaches a second edge first. Match the soles to the support plane and solve the uphill leg separately. The slanted end of a ramp is outside its standing surface. |
| Slow step over a void, pit, lethal water or hazardous floor | Stop below the catch speed, normally 6 m/s. Count only the stick component pointing over the lip, above 0.35. Releasing or turning cancels the count. |
| Ordinary lower landing, wet floor within the 12 cm water tolerance, or swimmable pool | Allow the descent, even when the lower floor is beyond the normal ground ray. |
| Fast departure, disabled catch, or support that disappears underfoot | Let the character fall. A vanishing platform cannot leave the character standing on air. |
| Moving or rotating platform | Preserve the platform's motion when undoing the step. A conveyor can carry the character to its edge. The player can turn back against the belt or step sideways at its end. |

The two existing controls are **Teeter Edge Distance** and **Teeter Catch Speed**. Setting the catch speed to zero leaves the standing warning available. Mounted riding retains its own probe and pose. Geometry policy 13 records the new foot contacts. Earlier takes use the previous movement, catch and pressure rules.

## What the motion studies changed

I reviewed 25 takes from the [Carnegie Mellon Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/) using [Bruce Hahne’s BVH conversion](https://github.com/una-dinosauria/cmu-mocap). I sampled the joints at 30 Hz and measured the movement in a frame that follows the hips and turns with the pelvis. These observations describe the selected samples. The game uses original curves and its own rig, with no motion capture files in the build.

| [CMU takes](https://github.com/una-dinosauria/cmu-mocap/blob/master/cmu-mocap-index-text.txt) | Observation | Application |
| --- | --- | --- |
| 15_06 and 15_07 | During the slow forward reach the median torso lean was 32° and the feet stayed close to their resting angle. When both heels rose to reach high, the torso was nearly upright. | Lean from the hips and let the knees yield. Keep the full length of each shoe on the ground during the hold. |
| 82_02, 4.0–6.8 s | The ankles were staggered by about 26% of a leg length. Median knee flexion was 30° in front and 13° behind. | Start with a shorter step for a look and a longer brace for a save. Weight the front knee more. |
| 83_09 and 76_06 | A look down preceded the step. In the cautious stop one foot changed position while the other carried the weight. | Lead a quiet look with the head. Lift the rear shoe once, then let the body move over the planted feet. |
| 104_13 | The shoulders and elbows reacted at different times during the stumble. | Stagger the arm sweeps. Let the wrists finish the correction after the shoulders. |

The lean measurement follows the line from the hip midpoint to the shoulder midpoint relative to vertical. The slow reach sample uses frames above 28° of lean with horizontal hip speed below 0.35 leg lengths per second. Foot angles use the line from ankle to toe base, which already slopes down in the resting pose. The high reach sample uses frames where both angles exceed 35°. Leg length is the combined thigh and shin length.

The other takes were 02_04, 16_08, 16_57, 22_12, 23_12, 49_18, 76_08, 76_11, 82_14, 82_15, 83_02, 83_14, 83_15, 83_33, 89_06, 90_17, 104_09, 131_01 and 131_07.

> The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

## Animation handoffs

The [motion sampler](../src/teeterMotion.ts) supplies a look, a save and a reach. It uses the [shared elasticity profile](../src/animation/elasticity.ts) for chest and arm length. The legs use the live rig lengths. Each fixed step samples from the underlying pose, so repeating a drawing pass with zero elapsed time cannot build up rotation or stretch.

The [player](../src/player.ts) measures the neutral stance before placing either shoe. On the default rig the front and back toes settle about 24 cm apart along the approach for the look and 31 cm for the save. The soles have the usual 6 mm clearance. Weight shifts use the live thigh and shin lengths with a separate ankle rotation for each foot.

A jump charge bends over the same staggered footprints. Even if it starts during the step, the shoe finishes flat. On an uphill lip the rear foot may be too low for the leg to reach. The hips drop to bring it into reach while the front knee bends. The regular idle and skid keep their own foot placement.

Crouch and spin take control immediately. The rider keeps enough room for both shoes, measured after applying the character’s hip width, leg lengths and shoe size. The visual offset eases out on takeoff without changing the collision point or launch velocity. The last part of a grounded spin brings the lower shoe back to the surface. On touchdown, the feet and pelvis belong to the landing immediately while the arms finish reaching. A ledge grip takes both hands. A normal skid can finish near the edge, but a save can interrupt the skid.

The [animation runtime](../src/characterAnimationRuntime.ts) reports when an authored one-shot or manual preview still owns the character. The standing pose waits for active contacts and recoveries, including slide, slam, roll, hang, rail, wall plant, mount, grab and bail. A restart clears the balance phase and outward pressure.

### Poses and transitions

Watch the shoes first. Turning to a drop at the side or behind takes two steps. The near shoe opens into the turn while the other leg carries the weight. When it lands, the far foot can step back. A look straight ahead only needs that second step. A short push towards the edge from this stance transfers weight onto the forward leg. Releasing the stick lets him settle over the same footprints.

The eyes lead the quiet look. On a save, the knees compress at about 180 ms, the chest reaches its deepest lean at 210 ms and the high counterbalancing arm crests at 275 ms. The other arm takes over as he rocks back. The hands open with the effort and relax as the elbows come in. A quieter look follows about three seconds later. The pose uses absolute rotations through the torso, neck and shoulders so the underlying stride cannot twist the hands back down.

The last stride shortens when a walk is about to reach a dangerous drop. The visual check uses the gait curve, current stick and the same floor, water and pit rules as the stop. It does not start the 15-tick pressure timer. On retreat, the gaze turns first and the lead foot pivots while the other steps around. Walking off continues the stride into the air. The trailing knee bends, then the fall takes over both legs. A short drop can land during the reach. Its landing controls the hips and feet on contact, while the spine and arms finish moving together.

A short sidestep used to leave Bone Man balancing on the toe of his supporting shoe as the walk took over. The ankle now rolls a little as he pushes off. The hips lower to keep the sole in contact. The regular stride returns as he picks up speed or moves away from the edge.

The measurements below compare the previous flat-footed pose with this revision. Both use the default gameplay rig at 60 Hz on the ten-metre test platform. For the save, start 8 cm inside the lip and walk straight out. Measure ticks 10–24, including the change into the first contacted frame. For the sidestep, release after tick 16 and press right on tick 64. Measure the next 14 ticks. On each tick, select the lowest sole and measure the angle from its toe to its heel above the floor.

| Measurement | Previous | Revised |
| --- | ---: | ---: |
| Largest hip movement in one frame of the save | 12.7 cm | 2.2 cm |
| Greatest distance of the lead toe from its first contact mark during the save | 15.4 cm | 0.1 cm |
| Largest wrist movement in one frame of the save | 17.8 cm | 8.3 cm |
| Largest hip movement in one frame of the sidestep | 12.0 cm | 4.0 cm |
| Steepest supporting shoe angle in the sidestep | 74.8° | 5.6° |

## What changed in the audit

The comparison used the same starting points and inputs at 60 Hz.

| Test | Before | After |
| --- | --- | --- |
| Look down at rest | Both heels stayed high and the feet stood in one row. | The nearer foot braces while the rear shoe steps back and turns out. Both soles settle against the floor. |
| Catch on a 48 cm strip | The back of the trailing shoe could sit 33 cm beyond the other edge. | The turned shoes have about 2 cm of space at both ends on the default character. |
| Charge a jump at a corner | The neutral stance could place a shoe over the adjacent edge. | Both shoes keep their places, including at a corner where the second face is outside the first probe ring. |
| Jump before the initial idle settles | The charge could leave a shoe about 7 cm above the ground. | The charge uses the places where the feet braced, even without a recorded idle. |
| Redraw an interrupted look in the same simulation tick | The hands could advance one frame during a collision redraw. | The handoff clock stays on the frame being drawn. |
| Charge a jump from a long hold | The teeter stayed at full strength during the charge and restarted during the landing. | The charge takes over on the first press. The landing finishes before another warning. |
| Walk out from 8 cm inside the lip | The warning played over the first stride. Walking speed kept building while the feet were stopped. | The last walking stride shortens over nine ticks. The save holds ticks 10 through 24. Tick 25 starts the reach. |
| Release while sliding to a stop at the edge | The warning could hide the skid. | A skid that stays on top finishes. A skid that crosses the lip can turn into a save. |
| Stand on a conveyor over a void | The support check looked beyond the end of the belt. | The belt carries the player to its last supported point. Without outward input the player stays there. |

## Regression checks

Run `npm run check:teeter`. The [probe and pose checks](../tools/test-teeter.mjs) use every whole-degree orientation, distances across the tuner range, a 1 cm grid around a corner, both lead feet, actual sole vertices, downward gaze and mirrored arm motion. They also check that the mounted pose leaves the deck transform intact.

The [gameplay checks](../tools/teeter-gameplay.mjs) play the default animation set at the fixed simulation rate. They cover these cases together.

- Side and rear entries must put the feet down in order. The checked stride limits the distance the hips can move per frame and the drift of the leading toe through the catch. Approaches from 73 cm and 1.38 m check the last step before a save. From 1.9 m the rider reaches running speed and leaves without bracing.
- From a settled look, tap forward repeatedly, break off a retreat, release a sidestep or keep pressing out. Check both shoe outlines, the hip path and zero-time redraws. Interrupting even the first frame with a jump charge or crouch must carry the last visible pose into the action.
- A save lasts 15 ticks at 60 Hz across four approach speeds. A light outward press cannot build running speed against the lip. Steering sideways for 70 ticks moves along it. The same checks on a platform turned 27° cover both directions, a release and running past the next corner.
- A rotating support carries the player for two seconds, through a save and a hold. Four more starting angles test a stop on the triangle boundary. Removing the support starts a fall. A separate walk-off catches a moving ledge and measures both glove sockets against its motion.
- The compact stance checks cover strips 25, 32, 48 and 60 cm across. They measure the whole outline of both shoes during a look or a save, then during charge. A separate check leaves the player free to walk along the centre of a beam.
- On a slope, a ramp crest, a square corner and an offset corner, both heels stay down and every sole vertex stays inside the platform during a settled look. The charge checks measure toe travel and sole height, including on the ramp crest. Wider hips, longer legs, larger shoes and a smaller body test the fit on an offset corner. Other checks interrupt a save with a charge or a crouch before the rear foot lands and redraw the charge, takeoff, crouch and spin with zero elapsed time. The landing controls both feet on contact. Crouch, spin, skid, grab release, recovery, preview, results, map, death and respawn clear or defer the pose.
- An input recording reproduces position, state, variant, blend weight and pressure frame by frame. The same inputs with geometry policy 12 retain the old sliding velocity.

The [skid check](../tools/test-jak-skid.mjs) measures the speed before braking. Half stick now means a coast. Half running speed still triggers a skid. The [animation lifecycle check](../tools/test-gameplay-animation-lifecycle.mjs) covers the last rebound from a bail, active saves, fading balance poses and the step onto a board.

The [Gouraud Vortex ride check](../tools/test-gouraud-vortex.mjs) covers the shared departure code. Losing contact above vertical skips the edge save. The integrated run completed a kilometre of skating, both wall rides, a wall ollie and a restart.

## In the game

For a manual check at MAX/native, open **MENU → Flats & Pipes**. The broad starting platform has a clear side edge at X = 42 m, Z = 54 m. Stand 20 cm inside it, then try a jump, a parallel run, a slow step and a held walk-off. Warp with L, L and K and check that a fall returns to the selected checkpoint with the heels down.

In Chromium at 1440 × 900, a 70-tick sidestep with 0.94 along the platform and 0.25 outwards moved Bone Man 5.74 m along the edge. He coasted another 1.63 m and looked down again. Holding straight out let him leave, then jump during the grace period. A separate fall took the reserve count from four to three and returned him to the selected checkpoint. The finish gate cleared the course with the pose off. The browser reported no console errors.
