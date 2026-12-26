# On-foot balance at an edge

## How it should play

Let go near a drop. Bone Man looks down, bends his knees, rises onto both toes and swings one arm past the other. A long pause settles into smaller corrections and an occasional second look. Approach from the opposite angle to see the lead hand switch.

Walk slowly over a dangerous edge. The feet stop at the last supported point and the arms make a quicker save. **Let go to stay, steer back to leave, or keep pushing out for a quarter of a second to step off.** A walk-off gets a short airborne reach. The normal late jump still works.

| Situation | Expected result |
| --- | --- |
| Standing still or coasting towards a drop below 4 m/s | With the stick at rest, look over the lip within the warning distance, normally 35 cm. An extra 4 cm on release prevents flickering at the threshold. |
| Moving along the lip, backing away, turning around or gliding on ice | Keep the locomotion animation. A grounded warning can ease out while the next stride starts. |
| Steering sideways after a save | A sideways input above 0.35 with at most 0.35 outwards keeps the part of the step along the lip. Running out of floor at the next corner ends that support. |
| A step within 80 cm, a seam up to 20 cm across, a wall in front of the drop, or equal exposure on opposite sides of a beam | Skip the standing warning. An overhead slab beyond the lip cannot hide the drop. |
| Convex corner or slope | Face the exposed side, leave room for both toes and solve the uphill leg separately. The visual adjustment never moves the physics position. |
| Slow step over a void, pit, lethal water or hazardous floor | Stop below the catch speed, normally 6 m/s. Count only the stick component pointing over the lip, above 0.35. Releasing or turning cancels the count. |
| Ordinary lower landing, wet floor within the 12 cm water tolerance, or swimmable pool | Allow the descent, even when the lower floor is beyond the normal ground ray. |
| Fast departure, disabled catch, or support that disappears underfoot | Let the character fall. A vanishing platform cannot leave the character standing on air. |
| Moving or rotating platform | Preserve the platform's motion when undoing the step. A conveyor can carry the character to its edge. The player can turn back against the belt or step sideways at its end. |

The two existing controls are **Teeter Edge Distance** and **Teeter Catch Speed**. Setting the catch speed to zero leaves the standing warning available. Mounted riding retains its own probe and pose. Geometry policy 13 records the new foot contacts. Earlier takes use the previous movement, catch and pressure rules.

## Animation handoffs

The [motion sampler](../src/teeterMotion.ts) supplies a look, a save and a reach. It uses the [shared elasticity profile](../src/animation/elasticity.ts) for chest and arm length. The legs use the live rig lengths. Each fixed step samples from the underlying pose, so repeating a drawing pass with zero elapsed time cannot build up rotation or stretch.

The [player](../src/player.ts) measures the flat idle stance before raising the heels. Jump charge, crouch and spin can take control immediately. On a hard interruption, the visible joints ease out of the previous drawing. On touchdown, the feet and pelvis belong to the landing immediately while the arms finish reaching. A ledge grip takes both hands. A normal skid can finish near the edge, but a save can interrupt the skid.

The [animation runtime](../src/characterAnimationRuntime.ts) reports when an authored one-shot or manual preview still owns the character. The standing pose waits for active contacts and recoveries, including slide, slam, roll, hang, rail, wall plant, mount, grab and bail. A restart clears the balance phase and outward pressure.

## What changed in the audit

The comparison used the same starting points and inputs at 60 Hz.

| Test | Before | After |
| --- | --- | --- |
| Charge a jump from a long hold | The teeter stayed at full strength during the charge and restarted during the landing. | The charge takes over on the first press. The landing finishes before another warning. |
| Walk out from 8 cm inside the lip | The warning played over the first stride. Walking speed kept building while the feet were stopped. | The first nine ticks are ordinary walking. The save holds ticks 10 through 24. Tick 25 starts the reach. |
| Release while sliding to a stop at the edge | The warning could hide the skid. | A skid that stays on top finishes. A skid that crosses the lip can turn into a save. |
| Stand on a conveyor over a void | The support check looked beyond the end of the belt. | The belt carries the player to its last supported point. Without outward input the player stays there. |

## Regression checks

Run `npm run check:teeter`. The [probe and pose checks](../tools/test-teeter.mjs) use every whole-degree orientation, distances across the tuner range, raised heels, actual sole vertices, downward gaze and mirrored arm motion. They also check that the mounted pose leaves the deck transform intact.

The [gameplay checks](../tools/teeter-gameplay.mjs) play the default animation set at the fixed simulation rate. They cover these cases together.

- A save lasts 15 ticks at 60 Hz across four approach speeds. A light outward press cannot build running speed against the lip. Steering sideways for 70 ticks moves along it. The same checks on a platform turned 27° cover both directions, a release and running past the next corner.
- A rotating support carries the player for two seconds, through a save and a hold. Four more starting angles test a stop on the triangle boundary. Removing the support starts a fall. A separate walk-off catches a moving ledge and measures both glove sockets against its motion.
- Spawning at an edge and immediately charging a jump keeps the feet flat. The landing controls both feet on contact. Crouch, spin, skid, grab release, recovery, preview, results, map, death and respawn clear or defer the pose.
- An input recording reproduces position, state, variant, blend weight and pressure frame by frame. The same inputs with geometry policy 12 retain the old sliding velocity.

The [skid check](../tools/test-jak-skid.mjs) measures the speed before braking. Half stick now means a coast. Half running speed still triggers a skid. The [animation lifecycle check](../tools/test-gameplay-animation-lifecycle.mjs) covers the last rebound from a bail, active saves, fading balance poses and the step onto a board.

The [Gouraud Vortex ride check](../tools/test-gouraud-vortex.mjs) covers the shared departure code. Losing contact above vertical skips the edge save. The integrated run completed a kilometre of skating, both wall rides, a wall ollie and a restart.

## In the game

For a manual check at MAX/native, open **MENU → Flats & Pipes**. The broad starting platform has a clear side edge at X = 42 m, Z = 54 m. Stand 20 cm inside it, then try a jump, a parallel run, a slow step and a held walk-off. Warp with L, L and K and check that a fall returns to the selected checkpoint with the heels down.

In Chromium at 1440 × 900, a 70-tick sidestep with 0.94 along the platform and 0.25 outwards moved Bone Man 5.74 m along the edge. He coasted another 1.63 m and looked down again. Holding straight out let him leave, then jump during the grace period. A separate fall took the reserve count from four to three and returned him to the selected checkpoint. The finish gate cleared the course with the pose off. The browser reported no console errors.
