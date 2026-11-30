# Skater balance, impacts and recovery

## Ordinary skating spills

A rear-manual rider tips behind the deck while both can still travel forward. A nose-manual rider pitches ahead of a board that drops behind. The rider retains a share of the incoming world velocity. The ejected board's speed is relative to the rider. During the fall the near hip and knee fold first. Contact pressure bends the supporting elbow while the other arm can stay clear. A hard impact can still settle into the authored laid-out pose.

Recovery on a supported deck begins after the fall, subject to speed and impact severity. The earlier version also waited for the prerecorded collapse to reach a particular animation frame. Across six matched trials that entered a rear manual at 12 m/s with three seeds and two headings, control returned on simulation tick 65. The previous release took 83–87 ticks. The free leg and the head can finish settling after the player regains control. These runs use the 60 Hz simulation and no recovery button presses.

## Source study and reuse

The project owner authorized study of the NaturalMotion implementation and explicitly prohibited verbatim reuse of any NaturalMotion code. The game changes are independently written TypeScript. The controller uses Prototype-Fork’s rider, fixed-step collisions, joint springs, and inverse kinematics. The study used a pinned community archive of Morpheme Runtime 5.2 with Euphoria behavior modules. The archive carries NaturalMotion’s rights notice. Endorphin Learning Edition was a separate animation authoring product. [Archive revision](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/tree/fd7601312486e4b68c6be039c9c79a09a2e34063) · [Source notice](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCore/include/euphoria/erBody.h#L1-L9) · [Endorphin Learning Edition announcement](https://www.awn.com/news/endorphin-25-learning-edition-now-available)

For studying GTA IV falls, Delirium's Playroom and SDK list PC builds 1.2.0.59 and 1.0.8.0 and the original Xbox 360 disc. Its loader does not support PS3 disc images. Gameplay recorded from a PS3 can still supply a visual reference for contact order, timing and recovery. This iteration used Prototype-Fork playback. [Delirium compatibility](https://github.com/PVCPC/delirium-physics#readme)

| Observation from the implementation | Independent decision for this game | Source |
| --- | --- | --- |
| Stepping depends on whether another limb can support the body. | A small manual loss gives the rider two chances in succession to put a foot down. Every foothold must be on a live, grippy surface. | [Body balance](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCoreBehaviours/Implementation/BodyBalanceImpl.cpp#L514-L535) |
| Impact prediction accounts for relative approach and can identify hazards arriving from different directions. The arm brace uses a reachable point on finite geometry. | Estimate contact time from the rider’s gravity and velocity. Remember the specific floor or straight wall face that was approaching. Reach for a nearby face or cover the head when floor and wall arrive together. | [Impact prediction](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCoreBehaviours/Implementation/ImpactPredictorImpl.cpp#L350-L386) · [Arm bracing](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCoreBehaviours/Implementation/ArmBraceImpl.cpp#L92-L130) |
| Free-fall management uses support and anticipated contact. Shielding has a duration, and head avoidance depends on closing motion. | Draw the knees in and raise the forearms during an unsupported fall. Allow an anticipated, survivable hit to change the rebound. A late, slippery or overwhelming contact gets little or no reduction. Successive impacts can delay the rise. | [Free fall](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCoreBehaviours/Implementation/FreeFallManagementImpl.cpp#L417-L439) · [Shielding](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCoreBehaviours/Implementation/ShieldManagementImpl.cpp#L29-L63) · [Head avoidance](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCoreBehaviours/Implementation/HeadDodgeImpl.cpp#L89-L110) |
| The spine can aim the upper body relative to the pelvis. | Capture the rider’s actual orientation at rest. Blend a two-arm push when face down, a single-elbow roll and knee gather when face up, and the existing shoulder roll when on one side. | [Spine support](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCoreBehaviours/Implementation/SpineSupportImpl.cpp#L39-L56) |

The impact solver uses six regions of the existing rig. The lowest point on each limb, head and trunk contributes a share of one impulse according to its depth. The weighted contact point turns the body. Each loaded joint chain receives its own share at the place and time of contact. Two wrists that meet the ground together can absorb load on the same spring tick. These contact weights, timing choices and skating outcomes were developed and tested in this game.

## What changes during play

| Test incident | Observed result |
| --- | --- |
| Lose a manual at 5 m/s on a flat deck | The board slips away. Both soles come within 2 cm of their respective footholds. The rider completes two alternating steps in about 0.42 seconds and returns to control on foot. |
| Lose the same manual at 15 m/s | The rider tumbles, makes ground contact and gets up. |
| Remove the deck after the first step above a pit | The second foot finds no support. The rider tumbles and the pit costs one life. |
| Knock the rider toward a deck with enough time to prepare | At the same first impact, vertical rebound is 1.80 m/s with preparation and 4.01 m/s with its physical effect disabled. Along-deck travel is 5.54 and 4.75 m/s respectively. |
| Knock the rider toward a straight wall | At the same first impact, speed back from the face is 1.39 m/s with preparation and 3.47 m/s with its physical effect disabled. |
| Raise one of two supporting hands | The load shifts progressively to the lower hand. Once the higher hand clears the contact band its load reaches zero. |

Run `node tools/test-bail-response.mjs` for the paired collisions, runouts, two-hand loading and face-dependent get-ups. The comparison changes the physical benefit of preparation while retaining the same rider, seed, input and collision. These are individual incidents at default tuning. The two-step runout currently applies to unmasked manual slips on a supported deck. A future foothold across a gap and the approach to a curved wall are outside the current predictor. Root collision and supported recovery still use the game’s existing character controller.

## What NaturalMotion demonstrated

At SIGGRAPH 2006, NaturalMotion demonstrated a character pushed backwards. It tried to keep its balance, then reached behind itself as the fall developed. A block behind it changed the response. In a later interview, engineer Peter Cavanagh gave a rider thrown from a skateboard as an example of where Euphoria made sense. The transferable idea is that the character can pursue a goal during a fall, and the available support and current pose determine what it can do. [SIGGRAPH demonstration and interview](https://gamedev.net/tutorials/industry/event-coverage/siggraph-2006-report-r2326) · [NaturalMotion's 2013 interview](https://mcvuk.com/development-news/ecstatic-movement-naturalmotion-on-euphoria/)

Yin, Loken and van de Panne published a concrete way to choose a corrective step in SIMBICON. The swing-leg target responds to the centre of mass's position relative to the stance ankle and its velocity. Their examples include pushes from several directions, slopes and unexpected steps. This independent locomotion research supplies a testable principle for the skater. NaturalMotion's interviews describe the behavior without specifying its balance equations. [SIMBICON paper, §3.3](https://www.cs.ubc.ca/~van/papers/2007-siggraph-simbicon.pdf) · [Authors' code and demonstrations](https://www.cs.ubc.ca/~van/papers/simbicon.htm)

## First iteration in Prototype-Fork

The existing skater already carries momentum off the board, tumbles on contact and waits for stable support before rising. Two cases called for a response earlier in the fall.

| Situation | What the first iteration added |
| --- | --- |
| Upright and losing balance on grippy ground | Estimate where the torso is moving from the posed hips, shoulders, linear speed and spin. When that estimate falls outside the stance, move one foot toward it. Keep the other foot available to bear weight. |
| Tipping toward a nearby surface | Reach with the arm on the falling side. A forward fall can use both arms. Limit the reach so the elbows have room to absorb the landing. |
| Skating off an edge | Check each proposed hand or foot position against the actual support mesh or live crate lid. A target over a gap receives no drive. Foot placement also requires traction. |
| Rising, high above the floor, or getting up | Release protective targets. An approaching floor within 0.24 seconds and two metres can trigger an airborne brace. The supported get-up takes over on recovery. |

The predictor uses a torso mass proxy and 0.16 seconds of projected motion. It expresses a reachable target in the existing shoulder/elbow or hip/knee spring coordinates. The player samples the posed rider in the fixed simulation step, accounting for the height correction that seats the body on the floor. This first iteration tested the support beneath the rider. The collision system still decides whether the skater actually lands, bounces, recovers or loses a life.

## First-iteration measurements

Run `node tools/test-bail-protection.mjs` in the repository after `npm ci`. The test runs each gameplay incident twice with the same seed, entry pose and speed. One run disables just the new feedback. Distances below are the largest paired differences during the first 22 fixed steps of a balance bail and the first 32 of an airborne knockdown. Wrist depth is measured vertically from the wrist's own shoulder, so moving the whole body down cannot count as a reach.

| Initial heading on a flat deck | Extra distance between ankles | Extra downward wrist reach |
| --- | ---: | ---: |
| Down the corridor | 2.1 cm | 11.5 cm |
| A quarter turn across the corridor | 11.9 cm | 22.6 cm |

In both knockdowns the arms started responding while airborne, before the first impact. Each rider returned to skating on supported ground and released the protective drives. Additional cases check left/right selection, an inclined surface, slick ground, a narrow ledge, ghost and removed crate lids, and rising and distant falls. Removing the entire deck during a live catch step releases the limbs and the pit costs one life. These measurements describe the posed joints in the two tested falls.
