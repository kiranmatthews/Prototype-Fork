# Skater motion and interaction reference

Start in **Side Pipe Lab**. Go left for the ladders and rigging or right for the wall yard and pipe course. In **Side Pipe Lab (Forward)** the climbing area is behind the start. **Side Platform Lab**, station 6, has two strips of sticky ground. **Bone Yard** has an open pit where the camera can see the fall.

## What to match

Use the final drawn rider and deck as the reference. A source clip alone omits the rider's proportions, segment stretch, board placement, hand and foot contacts, and the blend from the previous action. The game steps at 60 Hz. Distances below are in metres.

| Action | What to look for | First source to inspect |
| --- | --- | --- |
| Street ollie | The leading knee comes up first. The back foot gathers as the nose levels. Both knees open before landing. | [Air pose](../src/skateReferenceLab/airMotion.ts) and [segment lengths](../src/skateOllieMotion.ts) |
| Halfpipe hang | Pump out over the lip without a trick. The high knee folds first. The arms open for balance as the deck banks. Across successive airs watch which elbow folds and which arm extends. The eyes find the return before the board drops. | [Hang, bank and gaze](../src/vertSkateMotion.ts) |
| Flip or grab | Start from a moving ollie. Follow the physical ends of the deck through a flip. The catching foot waits for the deck to come back. The hand has to reach its named grip before the hold. | [Trick definitions](../src/skateTricks.ts) and [contact solve](../src/skateAnimation.ts) |
| Grind, slide or stall | Follow the loaded truck with the shoulder. The other elbow folds. The deck stays on its support during the rider's balance corrections. | [Balance and spring](../src/skateBodyMotion.ts) and [contact table](SKATE_POSE_CONTACTS.md) |
| Spine transfer | In the hang, tap Jump with the stick held across the ridge. Try it immediately, then wait near the top. The pose continues out of the held frame, folds, reaches and absorbs the opposite wall. A player trick takes priority over the automatic reach. | [Vert motion](../src/vertSkateMotion.ts), [transfer timing](CHARACTER_ELASTICITY.md#vert-air-and-spine-transfer) and [projected ridges](../src/shopifySkate/spineTransfer.ts) |
| Pop out of a pipe | Try a low exit and then a high one. Lift the back truck over the lip, extend the legs, then let the knees absorb the landing. The shoulders trail the knees through the small rebound. Keep the wheels rolling on the flat. | [Flat landing](../src/flatTransferMotion.ts) and [pipe controls](SIDE_ON_PIPES.md) |
| Wallride | Hold Grind while airborne and facing the wall. The chest stays toward the wall. The eyes follow travel. Changing the leading end of the deck changes which foot leads without reversing the gaze. | [Catch and release](../src/player.ts) and [pose handover](../src/skateReferenceLab/playableMotion.ts) |
| Tuck and slide down a road | On a [Low Road](LOW_ROAD.md) hold the stick forward, then hold a brake in a bend. In the tuck the back lies along the road, both gloves at the small of it, eyes up. Into the slide he looks first, the inside shoulder dips, the glove is down, and only then does the board come round. The other arm goes up against it. Throw one slide straight over into the other: he passes through the middle. | [The pose](../src/downhill/pose.ts), drawn over the riding pose, and [the ride it reads](../src/downhill/ride.ts) |
| Sticky floor | Run in and out with either foot leading. On entry the plant holds. On exit the legs resume running under the last part of the upper-body recoil. | [Sticky keys](../src/animation/stickyWalk.ts) and [stride matching](../src/characterAnimationRuntime.ts) |
| Pit fall | The rider loses the board, looks down, scrambles for three kicks and drops below the held view. Watch the belt line. It keeps the incoming heading, even when the rider comes in sideways on the board. A recoverable fall stays playable. | [Death keys and lift](../src/animation/pitFall.ts) and [camera hold](../src/corridorCamera.ts) |
| Catch after a spring or double jump | Try a normal bounce under the perch. The skater spots the lip, opens both hands and keeps the knees outside it. Hold Jump for the high arc and the full turn. | [Ledge reach](../src/animation/airLedge.ts) and [contact checks](../tools/test-air-catches.mjs) |
| Ladder and rigging | Compare a two-handed catch with a one-glove save. Traverse, pause, spin, charge, then jump between the steel and rope ladders. Watch the same deck swing clear of the shoes and settle diagonally on the back. | [Climbing](../src/ladder.ts), [limb placement](../src/animation/ladderPose.ts), [deck path](../src/animation/ladderBoard.ts), [jump between ladders](../src/animation/ladderLeap.ts) and [routes and authoring](SIDE_ON_PIPES.md#ladders-beside-the-start) |

## Reading the float

At the first lip in Side Pipe Lab, follow the climb, the apex and the return from a fixed side view. The board travels inward about 24 cm relative to the rider. At the apex, flexion measured from straight is about 102° in the forward knee and 133° in the other. The chest inclines about 30° toward the deck. The bank continues from about 19° at the apex to 23° just after it, then unwinds for the catch. These are measurements of one flight. Drive the pose from velocity, stance and the actual wall frame on other lines.

The [Steve Caballero air](https://github.com/christopherforsythe/four-wheels/blob/2b1682d567c91e1646a380bd8cff64a798ef412e/images/cab-trick.jpg) shows how high the legs can gather while the free arm counterbalances. Compare the open elbows of [Godot Skateboarding Game](https://github.com/3deric/godot-skateboarding-game/tree/4fad39ecfb21e79ca4799b90e77ef6c1edfa7928) in `Air_Olli` with the staggered knees in Shopify Skate’s `Tuck Knee` and its exit. For an unassisted float, keep the glove open and clear of the deck. Reserve an actual grip for the grab or transfer.

These reference measurements use the angle between successive limb segments, with zero at full extension. Pairs are left and right in each source rig. Mirror the line of action for the other stance. For the torso, read the pelvis-to-neck line against the rig’s up axis.

| Reference sample | Knees | Elbows | Torso lean | What to look for |
| --- | --- | --- | --- | --- |
| Godot `Air_Olli` | 99° / 84° | 66° / 59° | 16° | Relaxed elbows separate the hands from the torso. |
| Godot `Grab_IndyGrab` | 126° / 134° | 51° / 28° | 49° | The chest closes over the board to reach the rail. |
| Shopify Skate `Tuck Knee` at 0.367 s | 108° / 131° | 30° / 53° | 30° | The higher knee brings the deck toward the hips. |
| Shopify Skate `Tuck Knee Outro` at 0.185 s | 100° / 112° | 51° / 64° | 30° | The legs open while the trunk stays folded for a beat. |

When a neutral air comes back fakie, track the physical nose through touchdown. It stays under the same shoe as the wheels reverse direction. A half turn in the air also swaps the leading end. If both happen, the two changes cancel. Use the same rule for the next nose or tail stall.

In the lab, pause on the way up and again at the same height on the way down. Look for a different deck bank and a change in the gaze between those frames. On a late transfer, the hand should start from its current swing, take the rail and open out for the catch without losing that bank.

## Editable poses

Use the **Skate** studies in Animation Lab to scrub a move. [Catalogue revision 34](../src/animation/skateCatalog.ts) updates S01–S04 with the stopped, rolling and charging poses, S08 with the wallride and S41 with the live run-on. The other 35 studies keep their approved animation data from revision 33. The importer recognises unedited defaults by their animation data and preserves edited keys, custom names, playback speeds and deletions.

The old S41 hop only played on the review sheet and in the Lab. Follow the [running mount](../src/skateReferenceLab/playableMotion.ts) from the first chalk line through the trailing foot crossing the tail. The fully drawn deck and the shoes must stay clear between simulation samples too. Compare that pickup with the exit from S04, where the rider cancels a charge on the ground.

All eight deck flips use 60 Hz inputs and 240 Hz capture. Check the arc of the nose as it passes the knees and the instant the sole catches the grip. On Method and Japan, watch the deck sweep past the thigh before the hand closes. During a blend, measure the length of each visible limb segment from the blended joints so the sleeves and shorts stay connected.

Ollie (S05) and Tornado Twist (S39) record the controller at 60 Hz. In S05, watch the charge, tail pop, forward slide of the leading shoe and impact. S39 launches from a 3 m pipe. Follow the leading shoulder and elbow as the hand reaches past the knee. The toe edge rises into the glove even with the tail leading after a shove-it. The rider looks toward the landing while leaning back. Finish the gaze before applying the [head offset](../src/character/proportionLayer.ts) in neck space. Otherwise a saved pose can shift the head when played back.

## Crate decisions

The [player controller](../src/player.ts) decides the outcome from contact, material and input. The five [board reactions](../src/skateCrateMotion.ts) use that decision's clock. The editable defaults live in [tuning](../src/tuning.ts).

| Contact | Result at the default settings |
| --- | --- |
| Run into the side of a suspended crate on foot | The head recoils and the rider falls. The box survives. Holding forward stops the rider at the face after getting up. Move away to start another approach. |
| Stomp, upward headbutt, spin, grind or slam | Keep the attack or vertical hit. Wood breaks according to its kind. A lid bounce and the jump taken from it have separate poses. |
| Ride at wood with a direction held, or coast at 8.5 m/s or faster | Break through, even at head height. Checkpoints bank once. A slow steered hit keeps the existing arm swing. |
| Coast squarely into wood below 8.5 m/s | Bend the knees, bob away and turn on the board. Wood cannot cause a trip. |
| Ride squarely into low metal at 6 m/s or faster | Trip. A slower contact stops at the face. |
| Jump into low metal | A short jump can reach the rim. Brace with one glove, carry the deck in the other and plant a shoe on the lid. Bring the board back beneath the feet. An ollie that clears the lid keeps its trajectory. |
| Hit metal too high to step, or try to step under a blocked ceiling | Take the wall impact. The step cannot pull the rider through a second crate or through the ceiling. |

Explosives, switches and multi-hit boxes retain their own rules. A side or grind hit on TNT still needs 12.5 m/s for direct detonation. The tuner now separates `smashSpeed` from `tntSmashSpeed`. An earlier custom value initializes both. See the [crate design table](GAMEPLAY_DESIGN_BIBLE.md).

## Timing for the port

Use the event that started each action as time zero. Sample in seconds, then interpolate the result for display. A second render of the same tick must give the same pose. Apply the editable [segment elasticity](CHARACTER_ELASTICITY.md) before fitting the feet and hands.

| Action | Timing and contacts |
| --- | --- |
| Ollie | Compare the low and high ollies in the motion bank. Gameplay samples `OLLIE_LOW_A`. The [air clock](../src/skateReferenceLab/airMotion.ts) gives 76% weight to the fraction of upward velocity spent and 24% to elapsed time over 0.38 s. Resume that clock after a trick. |
| Flip and grab | Start the deck on the input tick. Blend the rider into the flip over 0.25 s or into the grab over 0.15 s. During an Impossible, the trailing shoe rolls onto the rounded end as it turns over. Test the [drawn deck](../src/skateAnimation.ts) between ticks. The straight path between two clear positions can cut through a turning shoe. |
| [Spine transfer](../src/vertSkateMotion.ts) | Let the head lead the tuck. Gather the knees over the first quarter of the crossing, up to 0.16 s. Ease the turn in and out over the first and last fifth. Shorten the cosmetic reach on late commands. Fold the hand and board together over at most 0.18 s, release over at most 0.20 s and keep the shoes with the board through the 0.22 s landing rebound. A player grab keeps its input timing. |
| [Wallride](../src/skateWallrideMotion.ts) | Ease onto the wall over 0.20 s and peel off over 0.24 s. If pose control changes during the exit, blend for just 0.15 s. The wheels load first and the forearms follow 35 ms later. Keep the air pose running under the blend so the rider can jump away early. Use the wall normal for the chest and the actual velocity for the eyes, including vertical motion at the apex. |
| Lip stall | Rotate onto the coping over 0.18 s. Bring the deck around the outside of the tube before settling on the named support. At drop-in, preserve the rider's world position as the controller moves inside the pipe. Check the tip between physics ticks as well as on them. |
| [Sticky ground](../src/animation/stickyWalk.ts) | Match the planted foot through the 0.42 s catch and into the first stride. The walk cycle takes 1.22 s at its reference pace and each foot stays down for 62% of a stride. During the 0.44 s release, recover running cadence in the legs while the shoulders finish their recoil. At full speed the first dry footfall lands 10–14 ticks after exit. |
| Wood side | Keep the ride, push or turn running. A bump lasts 0.42 s. A fast smash loads the legs and torso, then settles in 0.29 s. Use the speed at the hit so a slow break never adds a late reaction. |
| [Lid bounce](../src/skateCrateRebound.ts) | Brace up to 0.145 s before a predicted contact. Fit the loaded truck to the moving lid and check the trailing truck against adjacent boxes. Follow the launch through its apex for 0.45–0.72 s. A second jump inherits the current bend and adds a 0.44 s push and catch. |
| [Metal clamber](../src/skateMetalClamber.ts) | Allow 34–40 ticks at 60 Hz for the assisted step, according to entry speed and missing rise. Find the rim across adjacent lids. Place the supporting palm and sole there. Turn the carried deck clear of the corner before bringing the wheels down. On leaving the far edge, let the knees absorb the drop before balancing again. On the 1.15 m test box, the hips sink another 19 cm in the first five ticks after landing. The short truck lift remains for special lids and active tricks. |
| [Crate impact](../src/character/crateImpact.ts) | Drive the first 17–24 ticks from the incoming pose and actual box face. A low trip rolls over the hands. A high wall stops the palms and throws the deck back. A head strike starts from the skull. Pass each segment’s last position, rotation and measured speeds to the ragdoll. |
| [Getting up on a bank](WIPEOUT_BEHAVIOR.md) | Measure the push of the hips along the slope normal. On a steep bank start bringing the body into its walking alignment with the first step. On shallower ground wait for the second. Follow each toe around the curve and carry the turn into the first free stride. |
| [Pushing up on a hand](../tools/test-bail-human-getup.mjs) | Take the lean from the current fall. A spread glove may extend below the floor while the wrist is still above it. Check the wrist against the support plane, then fold the elbow until the fingertips clear. Repeat after a knockdown from the other side. |
| Timed bridge throw | The bridge launches the rider over its hinge. Match the rotation to the distance along the leaf. The first rebound uses the full bounce setting. At impact, [seat the first glove, shoe or shoulder on the bank](WIPEOUT_BEHAVIOR.md) before the other limbs follow. |
| [Tuck and hand-down slide](../src/downhill/pose.ts) | Take a breath up for the first 0.1 s of a tuck, then fold: the head comes from 2.1 m to 0.8 m and the hips from 1.1 m to 0.6 m. In a slide the glove is on the road by 0.15 s and the board passes 40° at 0.37 s, then works between about 70° and 82° for as long as it is held. Slide the glove along the real surface under it. Let go, and the deck is within 12° of the line after 0.32 s. In the air both let go at once. |
| Fatal pit fall | Start `player.pit-fall` on the fatal tick. Carry the last pose for 0.08 s. Look down at 0.075 s, kick at 0.335, 0.445 and 0.54 s, squash at 0.72 s and stretch at 0.86 s. Hold the view through the exit at 1.05 s. The fade starts at 1.13 s. A steep chase view adds a [render-only offset](../src/player.ts) after the stretch. |
| Ladders | The default 5.6 m frame has eight rungs 0.70 m apart. Take 0.32 s to shift off the floor. At full stick, climb at 1.4 m/s or one rung every 30 ticks. Anchor opposite limbs on the visible rungs, including their swing. A bare top holds until the player climbs down or jumps. |
| Rigging and catches | Traverse at 2.35 m/s. Carry incoming momentum into a normal jump catch for 0.23 s or a last-glove save for 0.34 s. A spin lasts 0.48 s. Fit the deck over 0.36 s on entry, 0.29 s on a leap and 0.34 s when stepping off onto a landing. |
| Flat transfer | Scale the impact with downward speed. Load the legs over the first 0.10 s, delay the shoulders by 18 ms and the trailing arm by 40 ms. Let the first rebound peak around 0.23 s and finish the settle by 0.40 s. |

### Climbing contacts for the port

Use the [Unreal handover](UNREAL_LADDER_HANDOVER.md) for scene units, input playback and ownership of the board and contacts. The [reference data](UNREAL_LADDER_REFERENCE.json) gives inputs and expected positions on three consecutive ticks around each of 14 events.

- [Approach](../src/animation/ladderApproach.ts) looks ahead about twelve ticks in the forward view and fifteen in the side view on foot. Sample the same gravity, regrab timer and rung positions as the controller. When the rider turns away, carry the displayed shoulder and wrist angles into the jump or landing.
- On a [save](../src/animation/ladderCatch.ts), let the far shoulder and hips swing past the first glove. Check for a floor under the shoes before extending the legs. Feed climbing input back in from 0.23 to 0.44 s on a save and from 0.075 to 0.22 s on an ordinary catch.
- Drive the [climb](../src/animation/ladderClimb.ts) from the loaded leg. On [rigging](../src/animation/ladderRigging.ts), choose a side of the next vertical rope before planting the shoe. A diagonal change of direction must leave the supporting pair on the moving grid.
- A [spin](../src/animation/ladderSpin.ts) takes 0.48 s. Start wound up, extend through the hit halfway around, brake against the returning hands, then rebound. A [charge](../src/animation/ladderCharge.ts) loads the legs and turns the gaze while the hands and feet keep their holds.
- At [release](../src/animation/ladderLaunch.ts), start from the four displayed contacts. An upward jump on foot drives a knee and the opposite hand toward a higher rung. For a crossing, lead the catch with the near shoulder. A carried board stays slung through a short crossing and returns to the shoes if the target goes out of reach.
- When a jump reaches a [ledge beside the top post](../src/animation/airLedge.ts), verify that the edge can support both gloves. Aim the hips and hands along that edge as the body rises. Preserve the height of a double jump. For a sideways leap under an overhang, tuck the knees until the shoulders clear the corner. [Check the post and lip together](../tools/test-air-catches.mjs) from a camera looking along the rungs.
- For a [landing](../src/animation/ladderLandings.ts), use the support point to distinguish a turn onto a side platform from a step straight over a lip. Check the reverse movement from the top as well as the last step down to the floor. On a board, track both [truck and shoe contacts](../src/animation/ladderBoardContacts.ts) until the new stance takes over.

## Reproduce the checks

- `npm run check:skate-motion` covers tricks, animation handovers, grind posture and the stall approach between ticks.
- `npm run check:skate-review` checks saved edits, playback, captured contacts and Tornado Twist clearance.
- `npm run check:vert-air` covers transfers and authored lip contact. `npm run check:side-pipe` adds both routes through the lab.
- `npm run check:wallride` covers the approach, hold and release in both animation systems.
- `npm run check:bail-recovery` includes both Jungle Cup exits, uphill and cross-slope recoveries, the first strides under held input and repeated hand plants after different knockdowns.
- `npm run check:goo` exercises the walk cycle and both surface crossings.
- `npm run check:crate-types` covers material decisions, shoe and truck clearance, the carried board and the transition to ragdoll.
- `node tools/test-pit-fall.mjs` checks the pit fall.
- `npm run check:rope` checks the ladders and rigging, including the approach, moving contacts, spin, charged jumps, board clearance and camera sightlines.
