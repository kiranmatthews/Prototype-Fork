# The jump that misses by one tick

**Try a one-tick look ahead for a shallow, committed approach. Keep the deep catch.** In a running jump at a flat block, moving the start back just 2 cm cost 50 ticks of forward progress. The difference came from which move took the jump. Speeding up every pull-up would also change the hangs where the player wants time to shimmy or drop.

This is a comparison of [Florence’s The Floor Is Lava](https://flxrnc.github.io/the-floor-is-lava/) and [Bone Man at bf79173f6](https://github.com/kiranmatthews/Prototype-Fork/tree/bf79173f6f048d32b08080d9999fe7b39dca508d). The trials ran only in the capture session. Game code, controls, levels and tuning are unchanged.

## The same run, two centimetres apart

At 60 Hz, run straight down −Z at 9 m/s into the same 3.6 m block. Hold forward throughout. Press Jump on tick 12 and release on tick 34. At the end of tick 63 both jumps are 1.045 m below the top and descending at 6.42 m/s. Only the horizontal position differs.

| Run | Distance to face at tick 63 | First move | Grounded on top | Time from tick 63 |
| --- | ---: | --- | ---: | ---: |
| Current, nearer start | 83 cm | Waist-high clamber on 64 | 97 | 567 ms |
| Current, farther start | 85 cm | Catch on 65, pull on 111 | 147 | 1,400 ms |
| Farther start, fresh Jump on 68 | 85 cm | Catch on 65, pull on 73 | 109 | 767 ms |
| Farther start, experimental look ahead | 85 cm | Waist-high clamber on 64 | 97 | 567 ms |

On this face the [box probe](../src/shopifySkate/boxClamber.ts) requires the centre to be within 84 cm, the 50 cm half-width plus 34 cm. The farther run misses that test by **1 cm**. By the next check the face is only 70 cm away, but the player is descending at **8.40 m/s**. The short-hop route requires vertical velocity above −6.5 m/s. The regular ledge catch takes over.

Bone Man already has several automatic routes. The box probe accepts a rise above 0.53 m through 1.90 m, checks the landing and leaves a jump that can clear the block alone. At up to 1.12 m it selects the low family. Within that family [the planner](../src/vertRunUp.ts) keeps the run for a wall rise up to 0.92 m above the run-out. Above the low family it can use a two-hand climb. The generic [grip and pull-up](../src/ledgeTraversal.ts) has its own controls. The internal state name `hang` covers both grip and automatic traversal. Check the phase and active clip when measuring.

A fresh Jump, Spin or inward direction can queue the pull during the 120 ms catch. Inherited forward input qualifies after 750 ms. At the default presentation speed, the pull takes 36 ticks (0.38 s × 1.55, rounded up). In this run **a fresh press recovers 38 of the 50 ticks**. The trial gains 200 ms over that active response and 833 ms over a continuous hold.

Watch the hips as well as the controller. In the farther run the hip joint drops from 3.79 m at tick 63 to 1.73 m at tick 74 as the arms extend overhead. The controller never descends that far. In the trial the front knee lifts and the hips travel up over the lead foot. Both poses make sense individually. It is the sudden change of outcome over 2 cm that deserves attention.

### What the trial changed

In this straight approach, the test allowed one tick of travel, capped at 15 cm, in the distance check while descending between 4.8 and 6.5 m/s. It reused the real face, shoulder, deck and headroom tests, the existing clamber animation and the normal 4.4 m/s exit. It did not shorten the clip. The trial demonstrates the effect of choosing earlier. It does not establish 15 cm as a general reach bonus.

For a game implementation, project **closing speed along the face normal**. Require a crossing during the next tick and continuing inward intent. Revalidate the same face, the route and the foothold before committing. A glancing pass, a reversal or another face appearing first should cancel the prediction. Test both sides of the speed and distance limits, both lead feet, diagonal approaches, narrow tops, corners, overhangs, stairs, moving and crumbling supports, ladders and drop regrabs. Protect clean jumps, authored assists, double jumps, spins, board transitions, legacy replays and the [planted edge stance](FOOT_TEETER.md).

## Check the shoes before changing the trigger

The earlier check also exposed a pose problem. The current short clamber aims a contact socket at the top while the rest of the tilted shoe can pass through the face. A close view showed this on both the first step and the trailing leg.

In a second pass on the same trial, the lead knee comes up outside the wall. The shoe clears the corner, lands almost level and stays on its mark while the other foot swings across. The leg solve returns to the authored stride as the weight changes feet. The capture used two-bone IK with separate targets for each sole. The controller and hip path stayed the same.

Across the 47 displayed ticks (62–108), at least one shoe vertex entered the block by more than 1 cm on **40 ticks with the original footwork and zero with the revised targets**. For each vertex under the ankle, measure the smaller of its depth below the top and its depth beyond the front face. Only positive depths on both axes count. The deepest sample was 35.2 cm on tick 71. This vertex test covers one flat block at 60 Hz. It can miss collisions between frames. The targets were staged for this jump. A general solver needs the actual toe, heel and sole outline, the leading leg from the incoming stride and a support-relative plant that follows the surface.

## What Florence’s controller does

The measurements below come from the published browser bundle. They describe the control and mixing rules. The social clip and hosted demo were unavailable for visual review. Game units and avatar proportions differ between projects.

| Moment | The Floor Is Lava | What transfers to Bone Man |
| --- | --- | --- |
| Face contact | The horizontal solver resolves a circle against boxes in each box’s local coordinates. An airborne collision with an object can start a mantle if inward speed exceeds 0.15, the top is strictly 0.06–1.00 units above the feet and vertical velocity is below +2.6. There is no fast-fall cutoff. A rejected inward push loses its normal component and can slide along the face. | Closing speed separates an actual approach from skimming along a wall. Retain our landing validation and fast-fall protection. |
| Up and over | A successful contact faces the obstacle and directly starts a 340 ms mantle. Velocity is zeroed during it. On a fixed top the rise eases to completion by 255 ms. Inward motion starts at 119 ms and covers 0.30 units. Halfway through, the body has gained 74% of its height and only 14% of its inward travel. The first complete 120 Hz tick is 41, about 342 ms. | Our [flat pull-up path](../src/ledgeTraversal.ts) already starts moving in at 35% and finishes rising at 65%. Focus on the decision and pose at contact. The apparent flow in the reference does not imply conserved momentum. |
| Hands and shoulders | The mantle samples frames 2–16 with an 80 ms entry blend and separate grip smoothing. The chandelier uses a different state. It anchors the pose around the midpoint of both hands, decays the catch offset, then carries swing velocity into release. | Keep Bone Man’s independent hand targets and shimmy. Use a decaying offset for remaining chest and shoulder motion, and release the palms as the knee clears. |
| Running and flight | Jog and sprint share a distance-driven phase with per-clip offsets. The air sample follows vertical speed, reaching the midpoint at the apex. On a state change the last composed pose fades away while itself moving toward the new target. | Match the lead foot when control returns to the run. Let descent drive a wrist reach or knee tuck. Preserve the somersault’s full rotation and the authored contact solver. |
| Balance | After play starts, speed below 0.5 and missing support 0.24 units ahead drive a damped arm, chest and head adjustment over the base pose. | A useful model for the small residual arm motion when moving away. Keep our heel contacts, corner checks, support tests and deliberate walk-off. |
| Touchdown | Fall speed is recorded before vertical speed is cleared. A 340 ms sine pulse layers the landing over locomotion. Its nominal peak is 80% for a hard stationary landing and 32% at speed 4 or higher. The support also receives an impact value. | Scale how strongly the body folds while the feet return to the run. Trigger a true impact from descent. Check whether a supported clamber exit needs a second landing accent at all. |

The reference runs at 120 Hz and interpolates for display. It has a 140 ms press buffer and a 130 ms period on losing support, plus a separate early-air allowance for a walk-off. These timings interact with its short jumps, asymmetric gravity and held glide. Carrying them across wholesale would change which jumps are possible here.

## A speed-weighted landing

At the same 9 m/s run, clear the jump on level ground. The measured impact was 26.25 m/s. The [animation runtime](../src/characterAnimationRuntime.ts) already distinguishes moving and stationary landings, chooses a strong moving take above impact 15 and blends the legs back toward a matched stride separately from the torso.

In a capture-only mix, sample the existing light and strong takes at equal **normalized** time. Let the strong share rise smoothly across impacts 9–21 and reduce it by up to 58% as running speed rises from 3 to 9 m/s. At this speed the mix is 42% strong. That percentage describes two Bone Man clips. Florence’s 32% describes an overlay on locomotion. They measure different things.

| Measurement | Current | Speed-weighted trial |
| --- | ---: | ---: |
| Lowest hip joint, 100 ms after contact | 82 cm | 92 cm |
| Lowest head joint, 133 ms after contact | 138 cm | 155 cm |
| Contact / return to run clip | 73 / 94 | 73 / 94 |

The trial carries the gaze higher at the same pace. The original gives the hard hit more weight. Start by testing a continuous mix around the 15 m/s switch. Keep full compression for heavy stops. Check shoe drift and time to the next jump before changing the strongest running impact.

## Evidence and reproduction

- Florence’s [README](https://github.com/flxrnc/the-floor-is-lava/blob/413525e51dde3364ae583b0fe2883d3afcce884c/README.md#the-files) identifies the repository as the finished build and points elsewhere for source. The [credits](https://github.com/flxrnc/the-floor-is-lava/blob/413525e51dde3364ae583b0fe2883d3afcce884c/docs/CREDITS.txt) name adapted Carnegie Mellon motion for several moves. No blanket reuse licence was apparent. The study uses measurements and independent trials on Bone Man’s rig.
- In the pinned [game.js](https://github.com/flxrnc/the-floor-is-lava/blob/413525e51dde3364ae583b0fe2883d3afcce884c/docs/game.js#L3682) search for `support(` and `slide(` near line 3682. The long [line 3771](https://github.com/flxrnc/the-floor-is-lava/blob/413525e51dde3364ae583b0fe2883d3afcce884c/docs/game.js#L3771) contains the character mixer and controller. Useful search terms include `edge01`, `landT<.34`, `this.climb=`, `mantle(t,` and `this.noGrab=.7`.
- Use a flat 80 × 80 m floor at Y = 0 and a 20 × 3.6 × 25 m block centred at (0, 1.8, −14). Start at X = 0 and Z = 8.78 or 8.80 with a full run, camera and heading down −Z. For the landing use Z = 20. Count the first input step as tick 1. Capture the default gameplay animation document and read world joints after the render step. Compare at equal ticks. A clip transition alone is not proof of contact.
- Focused checks include [box clambers](../tools/test-box-clamber-anywhere.mjs) and [catch, input and recovery](../tools/test-ledge-catch-recovery.mjs). The trial still needs playtesting beyond this straight approach before adoption.
