# Skater motion and interaction reference

Start in **Side Pipe Lab**. Go left on foot for the two ladders. Go right for the wall yard and the pipe course. **Side Platform Lab**, station 6, has two strips of sticky ground. **Bone Yard** has an open pit where the camera can see the fall.

## What to match

Use the final drawn rider and deck as the reference. A source clip alone omits the rider's proportions, segment stretch, board placement, hand and foot contacts, and the blend from the previous action. The game steps at 60 Hz. Distances below are in metres.

| Action | What to look for | First source to inspect |
| --- | --- | --- |
| Ollie and hang | The leading knee comes up first. The back foot gathers as the nose levels. Both knees open before landing. The pose follows the rise and fall even if the jump height changes. | [Air pose](../src/skateReferenceLab/airMotion.ts) and [segment lengths](../src/skateOllieMotion.ts) |
| Flip or grab | Start from a moving ollie. Follow the physical ends of the deck through a flip. The catching foot waits for the deck to come back. The hand has to reach its named grip before the hold. | [Trick definitions](../src/skateTricks.ts) and [contact solve](../src/skateAnimation.ts) |
| Grind, slide or stall | Follow the loaded truck with the shoulder. The other elbow folds. The deck stays on its support during the rider's balance corrections. | [Balance and spring](../src/skateBodyMotion.ts) and [contact table](SKATE_POSE_CONTACTS.md) |
| Spine transfer | In the hang, tap Jump with the stick held across the ridge. Try it immediately, then wait near the top. The pose continues out of the held frame, folds, reaches and absorbs the opposite wall. A player trick takes priority over the automatic reach. | [Vert motion](../src/vertSkateMotion.ts), [transfer timing](CHARACTER_ELASTICITY.md#vert-air-and-spine-transfer) and [projected ridges](../src/shopifySkate/spineTransfer.ts) |
| Pop out of a pipe | Try High Chief's Caldera Vert. Without an opposite wall, the same input carries the shortened hang proportions onto the deck. | [Pipe controls and geometry](SIDE_ON_PIPES.md) |
| Wallride | Hold Grind while airborne and facing the wall. The chest stays toward the wall. The eyes follow travel. Changing the leading end of the deck changes which foot leads without reversing the gaze. | [Catch and release](../src/player.ts) and [pose handover](../src/skateReferenceLab/playableMotion.ts) |
| Sticky floor | Run in and out with either foot leading. On entry the plant holds. On exit the legs resume running under the last part of the upper-body recoil. | [Sticky keys](../src/animation/stickyWalk.ts) and [stride matching](../src/characterAnimationRuntime.ts) |
| Pit fall | A fatal airborne pit decision releases the board. The rider looks down, kicks faster, compresses, stretches and drops below the held view. The sequence lasts 1.5 s. Ordinary recoverable falls retain control. | [Death keys and lift](../src/animation/pitFall.ts) and [camera hold](../src/corridorCamera.ts) |
| Ladder | Hold Up or Down to climb. Neutral holds the rung. Release Jump to leap. The fixed frame blocks movement through it. Both rope rails and all four limb targets share the same moving curve. | [Ladder and grip](../src/ladder.ts), [limb placement](../src/animation/ladderPose.ts) and [authoring](SIDE_ON_PIPES.md#ladders-beside-the-start) |

## Editable poses

Use the **Skate** studies in Animation Lab to scrub a move. [Catalogue revision 33](../src/animation/skateCatalog.ts) records the final gameplay poses for S05–S40, including the entries and exits. The five other studies keep their existing tracks. The importer recognises unedited defaults by their animation data and preserves edited keys, custom names and playback speeds.

All eight deck flips use 60 Hz inputs and 240 Hz capture. Check the arc of the nose as it passes the knees and the instant the sole catches the grip. On Method and Japan, watch the deck sweep past the thigh before the hand closes. During a blend, measure the length of each visible limb segment from the blended joints so the sleeves and shorts stay connected.

Ollie (S05) and Tornado Twist (S39) record the controller at 60 Hz. In S05, watch the charge, tail pop, forward slide of the leading shoe and impact. S39 launches from a 3 m pipe. Follow the leading shoulder and elbow as the hand reaches past the knee. The toe edge rises into the glove even with the tail leading after a shove-it. The rider looks toward the landing while leaning back. Finish the gaze before applying the [head offset](../src/character/proportionLayer.ts) in neck space. Otherwise a saved pose can shift the head when played back.

## Crate decisions

The [player controller](../src/player.ts) decides the outcome from contact, material and input. The five [board reactions](../src/skateCrateMotion.ts) use that decision's clock. The editable defaults live in [tuning](../src/tuning.ts).

| Contact | Result at the default settings |
| --- | --- |
| Side of a suspended crate meets the skull | Ragdoll away from the face. The box survives. A crate supported by an unbroken stack can still be driven through from its base. |
| Stomp, upward headbutt, spin, grind or slam | Keep the attack or vertical hit. Wood breaks according to its kind. A lid bounce and the jump taken from it have separate poses. |
| Ride at wood with a direction held, or coast at 12.5 m/s or faster | Break through and follow the impact with the shoulder. Checkpoints bank. |
| Coast squarely into wood below 12.5 m/s | Rock back, bob away and turn. Wood cannot cause a trip. |
| Ride squarely into low metal at 6 m/s or faster | Trip. A slower contact stops at the face. |
| Jump into low metal | Lift the leading truck, bring the rear foot through and clear the edge. An ollie that already clears the lid keeps its trajectory. |
| Hit metal too high to step, or try to step under a blocked ceiling | Take the wall impact. The step cannot pull the rider through a second crate or through the ceiling. |

Explosives, switches and multi-hit boxes retain their own rules. Reference the [crate design table](GAMEPLAY_DESIGN_BIBLE.md) when authoring those combinations.

## Timing for the port

Use the event that started each action as time zero. Sample in seconds, then interpolate the result for display. A second render of the same tick must give the same pose. Apply the editable [segment elasticity](CHARACTER_ELASTICITY.md) before fitting the feet and hands.

| Action | Timing and contacts |
| --- | --- |
| Ollie | Compare the low and high ollies in the motion bank. Gameplay samples `OLLIE_LOW_A`. The [air clock](../src/skateReferenceLab/airMotion.ts) gives 76% weight to the fraction of upward velocity spent and 24% to elapsed time over 0.38 s. Resume that clock after a trick. |
| Flip and grab | Start the deck on the input tick. Blend the rider into the flip over 0.25 s or into the grab over 0.15 s. During an Impossible, the trailing shoe rolls onto the rounded end as it turns over. Test the [drawn deck](../src/skateAnimation.ts) between ticks. The straight path between two clear positions can cut through a turning shoe. |
| Spine transfer | Keep the flight time from the controller. Gather the knees over the first quarter of the crossing, up to 0.16 s. Ease the turn in and out over the first and last fifth. Keep the board under the feet through the 0.22 s landing rebound. |
| Wallride | Blend the air pose into the wall solve over 0.15 s. Use the wall normal and actual velocity, including vertical motion at the apex. Check the orientation of the hips after the animation has been applied. |
| Lip stall | Rotate onto the coping over 0.18 s. Bring the deck around the outside of the tube before settling on the named support. At drop-in, preserve the rider's world position as the controller moves inside the pipe. Check the tip between physics ticks as well as on them. |
| Sticky ground | Match the planted foot. The entry clip lasts 0.42 s and the release lasts 0.44 s. The walk cycle takes 1.22 s at its reference pace and each foot stays down for 62% of a stride. |
| Mounted crate contact | The bump lasts 0.38 s, smash 0.29 s, step 0.40 s, bounce 0.50 s and follow-up jump 0.44 s. The metal step supplies any missing rise over 0.10 s. A jump from a bounce starts its own clock. |
| Fatal pit fall | Start `player.pit-fall` only once the falling rider has lost the life. Look down at 0.075 s, kick from 0.335 to 0.91 s, hold the split, compress at 1.09 s and stretch at 1.23 s. Hold the camera through the exit. The steep chase view adds a [render-only offset](../src/player.ts) after the stretch. |
| Ladders | Both grip solvers sample the visible rungs. The default 5.6 m ladder has 0.4 m rung spacing and a full-stick climb speed of 2.4 m/s. A bare top holds until the player climbs down or jumps. |

## Reproduce the checks

- `npm run check:skate-motion` covers tricks, animation handovers, grind posture and the stall approach between ticks.
- `npm run check:skate-review` checks saved edits, playback, captured contacts and Tornado Twist clearance.
- `npm run check:vert-air` covers transfers and authored lip contact. `npm run check:side-pipe` adds both routes through the lab.
- `npm run check:wallride` covers the approach, hold and release in both animation systems.
- `npm run check:goo` exercises the walk cycle and both surface crossings.
- `npm run check:crate-types` covers material decisions and the five mounted reactions.
- `node tools/test-pit-fall.mjs` and `node tools/test-ladders.mjs` exercise the fall and both ladder types.
