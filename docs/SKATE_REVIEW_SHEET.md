# Skate pose contact sheet

Open [the published sheet](https://kiranmatthews.github.io/Prototype-Fork/skate-pose-review.html). It is a production build entry, not a development-only TypeScript page. Opening the local `skate-pose-review.html` file redirects to that hosted page.

The sheet presents 41 numbered poses in three columns. All loop at half speed by default. Global controls pause, change speed/view, filter a category, scrub normalized phases and restart. Each card can pause independently, change its camera and copy a repair prompt containing its stable number, name and playhead. Off-screen poses retain their clocks; only visible cards render. A single WebGL renderer and character are shared across all viewports.

| Numbers | Contents |
| --- | --- |
| S01–S09 | Skate idle, roll, charge idle, charge transition, ollie, manuals, wallride, revert |
| S10–S17 | Eight flips |
| S18–S25 | Eight grabs |
| S26–S33 | Eight grinds |
| S34–S37 | Axle, rock, nose and tail stalls |
| S38–S40 | Backflip, Tornado Twist and Darkslide |
| S41 | Skate mount |

Review the whole motion, including the approach and exit. The [live motion guide](SKATER_MOTION.md) lists the inputs and locations for checking each contact in the game.

## Mount and basic ride studies

S41 used to start with both feet on the board and play a short hop. The game already had a running mount. The five-second study now plays the actual run, board outline, pickup, charge, braking and step off. Scrub it near 1.15 s to follow the trailing shoe past the tail. The chalk reveal uses the same timed strokes as the live mount.

S01–S04 also play the rider’s live poses. At rest, one shoe is on the floor. On the roll, check the shoes against the curved nose and tail of the deck. Compare the held charge in S03 with the press and cancel in S04. The front camera stays on the chest side throughout the take.

Revision 34 also updates S08. Watch the wheels meet the wall, the knees load and the hands follow. Compare the gaze with the travel direction as the skater lifts away. The other 35 studies keep their revision 33 animation data.

## Working in the Animation Lab

Every card's **Edit in Lab** link opens its named `Skate · Sxx · …` clip. Opening the Lab explicitly shows its panels even when game debug chrome is hidden. The ordinary Animation Lab also imports the complete list and provides a return link to the contact sheet. The board, its scale-compensation frame and the character presentation parent are exposed as authoring joints, alongside the existing limb and independent length controls. Review framing accounts for the editor panels and timeline; rail, wall and quarter-pipe references appear for the relevant captures. The camera follows captured translation during playback and scrubbing so entries and landings stay visible.

These are editable **study clips**. Their keys and playback settings save with the animation document; they do not automatically replace the game's procedural controller. Use **Use Lab edits** on the sheet to load the saved studies and compare them. Use **Use game captures** to return to the source baseline. Applying an accepted repair to gameplay remains an explicit implementation step.

Imports are additive and versioned. Unedited source captures upgrade to include new transitions; fingerprints are compared after draft normalization. Authored pose changes, custom names, playback speeds and intentional deletions survive upgrades. The main authoring binding retains the additional board/presentation joints when restoring saved documents. A supplied reconciled document wins over a late asynchronous draft read, so a deep link cannot lose its selected skate clip while opening.

## Capture and regeneration

Run `node tools/bake-skate-review.mjs` to regenerate `public/animations/skate-review/catalog.json`. `src/animation/skateCatalog.ts` owns the names and stable IDs. The generator drives the current Player pose path with the normal CharacterAnimationRuntime and shared elasticity profiles. It records the final contact-corrected rotations and translations, removes presentation/proportion layers, and stores independent deformation controls separately. Reapplying those controls and appearance reconstructs the captured joints; the generator checks this before writing.

To reproduce the six updated captures against revision 33 and retain the approved tracks, run

```sh
SKATE_REVIEW_ONLY='basic:Skate idle,basic:Rolling,basic:Charge idle,basic:Idle to charge,basic:Wallride,basic:Skate mount' node tools/bake-skate-review.mjs
npm run check:skate-review
```

Held grinds (including Darkslide), manuals, wallrides, lip stalls, Kickflip, Heelflip, Pop Shove-It, Impossible, both Varials, Hardflip, Inward Heelflip, Indy and Backflip capture real `Player.step` input sequences through entry, trick, exit and landing. S10–S17 capture native flatground charge, pop, foot-driven trick, catch and landing. S38 starts from a native vert launch, with the Backflip command completing 0.05 seconds after takeoff while the ollie is still rising. Along-rail travel is centered for the card; vertical motion and cross-rail/ramp travel are retained. Other clips capture the gameplay presentation at controlled trick/flight phases. No input-cue overlays are needed to judge the motion.

The board frame is created at rig construction with its original identity transform, so binding it does not change the live stance. Captures include the board transform and use a separate authoring presentation root to retain body motion without deforming the whole skeleton. Existing gameplay clip IDs and routing remain intact.

Keys are reduced against the 30 fps capture (60 fps for Revert, Indy, lip stalls, Kickflip, Heelflip, Pop Shove-It and Backflip) with 0.0002 local-unit/scalar tolerance and 0.0009 radian quaternion tolerance, then written to six decimals. S13–S17 use 240 Hz native stepping with 60 Hz input edges, and tighter 0.00005 position/scalar and 0.0002-radian quaternion tolerances to preserve the rolling shoe contact and combined rotations. The 41-clip file is fetched only by the sheet or when opening the Lab. The renderer reuses the same character surfaces; it does not allocate a WebGL context per card.

`node tools/test-skate-review.mjs` checks all entries, schema/rig references, sampled playback frames, independent deformation bounds, board tracks/visibility, native transition evidence, source upgrades, preserved edits/deletions and complete preview restoration. Preview cleanup restores the deformation-control values as well as bone transforms, preventing garment length from inheriting a study frame after closing. Existing animation suite/runtime and skate contact checks cover the shared integration. Browser QA must cover scrolling, loops, pause/scrub/restart, category and camera controls, a Lab deep link, saved study loading, and the deployed file-link redirect. Run the production build; no full repository suite is required for this change.

Validated the packaged sheet and Lab in a real browser: 42 clips, a three-column grid, S42 hang/return/drop/landing views, native ramp exits, visible authoring panels with debug chrome hidden, and preview close. Lite and full rendering were checked with no console errors.

Revision 5 repairs S40 and S42 in gameplay and the study captures. The hang includes continuous stretched arm shafts and two truck grips; the Darkslide uses a narrow upright stance. Camera framing accommodates the longer hang and the Darkslide exit.

Revision 5 browser QA covered the held truck grip from opposite and rail-end views, the board handoff on release, Darkslide hold/exit, and full-render Animation Lab playback with clean close and no console errors.

Revision 6 stages S42 as a foot-driven quarter turn, hop off the board and late truck catch, with shorter elongated arms and minimal clear headroom. S08 captures the new wallride rule: the character must face the wall independently of travel direction. The local `wallride-facing-review.html` developer page exercises actual eligibility; it is not a production catalogue entry.

Revision 7 repairs S39 with a higher pelvis, shallow knees, backward lean and an elastic leading-arm reach, preserving the pose through release and landing. The move is renamed **Tornado Twist**, retaining S39 and its existing clip ID. The old automatic Lab label migrates even when motion keys were edited; custom names and authored keys remain intact. Native and captured garment-surface checks find at least 15.7 cm of sampled board clearance through the complete move.

The catalogue request includes its revision in the URL. Public release verification caught an old cached JSON response paired with the newly deployed page, which correctly failed the revision check but prevented the sheet and Lab from loading. Revision-specific requests keep that cached response separate from the current captures.

Revision 8 replaces S38 with **Backflip**: raised-nose ollie, one full backward body/board rotation and an upright landing. S34–S37 have shallower knees, narrower foot spacing, forward knee bends and a smooth coping catch. S36/S37 preserve incoming normal/fakie orientation, which selects the contacting nose or tail. S37's native capture therefore starts with the physical tail leading. The deck clears the rounded coping through catch and release, and the lip clips retain 60 Hz samples to preserve those transitions during playback. Stable IDs, saved edits, custom names and intentional deletions remain supported.

`node tools/test-skate-review-clearance.mjs` checks the actual S34–S38 captures at 605 times, using skinned garment vertices and the complete deck mesh. It covers the approach, held pose, release and landing, including the gaps between recorded keyframes.

Revision 9 raises the S26–S33 grinds with shallower knees and deck-aligned hips. Boardslide and Lipslide now use opposing 10° offsets from crosswise. Their complete native entry/hold/exit captures are refreshed; unedited Lab studies upgrade while authored repairs remain preserved. The captured garment-clearance check now covers S26–S38 at 1,573 times.

Revision 10 rebuilds S09 from native revert inputs. Each move is a 180° normal/fakie switch with a small hop, slight knee load, an extended balancing arm and a wrist that follows the forearm. The loop contains two separate reverts with rolling beats between them, ending in its original stance. Post-landing availability is supplied by the capture fixture; the original gameplay eligibility remains in place. The clearance audit now includes S09 as well as S26–S38, for 1,694 playback samples.

Revision 11 makes S42 a faster continuous vertical drop with an overlapping board turn/reach and a springy bottom catch. Its loop shrinks from 7.2 to 4.2 seconds and keeps one complete entry/hold/exit. It also corrects S09 to a grounded crouch-driven slide, with the balancing arm reaching down and out. Both retain their stable IDs, editable captures and safe source upgrades. The clearance audit now includes S42, for 1,815 samples.


Revision 12 gives S38 a simultaneous eased ollie/backflip, pronounced shortening of the torso and limbs at inversion, a planted leading hand, and a finite extension rebound. Its 60 Hz native capture includes the ramp launch, complete flip, landing and settle. The stable Backflip ID and authored Lab repairs remain preserved. Native contact/garment checks, the 1,815-sample capture clearance audit and all 42 playback/migration checks pass.


Revision 13 rebuilds S10 from the supplied SkatePhysics reference. A front-foot sweep supplies the visible flick; the board rolls around its own deck centre with an angular coasting phase. Its centre follows the gameplay flight path, and the feet descend onto it for a rear-foot-first catch. The 60 Hz native capture replaces the old controlled flight, and includes the complete charge/pop/flip/landing loop. The expanded clearance audit includes S10, for 1,936 playback samples, with additional shoe and deck-flight checks. Stable IDs and authored Lab repairs remain preserved.


Revision 14 extends the independent flight and downward catch to S11 Heelflip. The leading leg reaches farther outward through the opposite edge, with the toes raised to present the heel. The deck rolls in the opposite direction, coasts around its own centre and is caught without lifting toward the shoes. S11 now has a native 60 Hz entry/flip/catch/landing study; the S10 motion tracks remain unchanged. The captured clearance audit covers 2,057 samples, including both flips' shoes and flight paths. Authored Lab repairs and stable IDs remain preserved.


Revision 15 makes S12 a rear-foot-driven Pop Shove-It. A tail load and sideways scoop start a pitched 180-degree board turn, with a small bank and rock that settle before the front foot catches. The rider keeps the incoming stance; the board's nose and tail swap. Its centre stays on the gameplay flight path while the feet come down to meet it. The 60 Hz native study shows charge, pop, scoop, flight, front-foot catch and landing. S10/S11 motion tracks are unchanged. The captured audit now includes S12, for 2,178 samples, and authored Lab repairs remain preserved.


Revision 16 rebuilds S13 Impossible with a moving rear-ankle loop, sliding shoe/deck contact, tucked free leg and broad balancing arm sweeps. The complete native study includes the scoop, wrap, catch and landing. Its denser capture preserves shoe and shin clearance between keys. The audit now covers S09–S13/S26–S38/S42 at 2,299 times. S10–S12 tracks are unchanged; stable IDs and authored Lab repairs remain preserved.


Revision 17 rebuilds S14 Varial Kickflip and S15 Varial Heelflip with opposing rear-foot scoops and toe/heel flicks, combined half-shove/full-roll flight and asymmetric balancing arms. Both native flatground studies include the pop, free rotation, downward catch and landing. S10–S13 tracks are unchanged. The captured audit covers 2,541 samples and 20,881,938 garment vertices, including both varials’ shoes and shins between keys. Stable IDs and authored Lab repairs remain preserved.


Revision 18 gives S16 Hardflip a frontside scoop, fast leading toe flick and near-vertical nose passage. Its feet clear the rotating board and return downward; the arms counter the scoop and settle into the catch. The complete native flatground study uses dense capture to preserve shoe clearance during the steep passage. Stable IDs and authored Lab repairs remain preserved.

The revision 18 audit covers 2,662 samples and 21,876,316 garment vertices. S10–S15 and S17 capture tracks remain unchanged.


Revision 19 gives S17 Inward Heelflip a backside rear-foot scoop, toe-up heel kick and tilted board flight. Its legs gather clear and descend for the catch; the trailing arm reaches higher while the leading arm opens forward. The native dense study includes the complete pop, flip, catch and landing. Stable IDs and authored Lab repairs remain preserved.

The revision 19 audit covers 2,783 samples and 22,870,694 garment vertices, including S17’s shoes and shins between keys. S10–S16 capture tracks remain unchanged.


Revision 20 deepens S09 into a charge-like crouch, corrects the balancing elbow to bend downward while the upper arm lengthens, and adds quintic easing with a finite body/limb rebound. Both native grounded 180-degree turns retain their stance alternation and now capture at 60 Hz. The board stays planted, the wrists follow the forearms, and authored Lab repairs remain preserved.

The 2,783-sample clearance audit now explicitly checks S09’s downward elbow between keys. All other 41 capture tracks are unchanged.


Revision 21 raises S18 Indy out of its low squat and supplies the toe-edge hand reach through the waist. Its 60 Hz native flatground study includes entry, hold, release, landing and settle. The legs remain upright while the torso folds and unfolds; authored Lab changes and stable IDs remain preserved.

Use `SKATE_REVIEW_ONLY=grab:indy node tools/bake-skate-review.mjs` to rebuild only Indy while preserving every other existing capture. The filter accepts source IDs, validates them, and requires a previous capture for each preserved entry.

The revision 21 audit covers 2,904 samples and 23,865,072 garment vertices, with S18 hip/knee/grip checks between keys. The other 41 motion tracks are unchanged.

Revision 22 synchronizes the seated-back, waist-driven S19 Melon gameplay fix. Other 41 motion tracks are unchanged; no review interface changes were needed.

Revision 23 synchronizes the seated S20 Nosegrab and forward nose reach from gameplay. Other 41 motion tracks remain unchanged.

Revision 24 synchronizes the seated S21 Tailgrab and back-arm tail reach from gameplay. Its native capture uses park controls, where down + grab selects Tailgrab. Other 41 motions remain unchanged.

Revision 25 synchronizes Method’s extended legs, head-clear arm placement and inward-facing palm from gameplay. Other 41 motion tracks remain unchanged.

Revision 26 synchronizes Mute’s seated stance, upper-body fold and clear release path from gameplay. Other 41 motion tracks remain unchanged.

Revision 27 synchronizes Stalefish’s knee load, side fold and trailing heel-edge grip from gameplay. Other 41 motion tracks remain unchanged.

Revision 28 synchronizes Japan’s knees-forward/down tuck, raised board behind the hips and leading toe-edge grip from gameplay. Other 41 motion tracks remain unchanged.

Revision 29 synchronizes S09’s continuous whole-arm entry and return from gameplay. The other 41 captured motions remain unchanged.

Revision 30 synchronizes the conventional Melon, Method, Stalefish and Japan gameplay silhouettes. The other 38 motion tracks and the review UI are unchanged.


## Revision 31: native grind exits

S26–S33 and S40 now capture a deliberate side hop followed by a clean landing beside the rail. The previous fixture first pressed sideways after takeoff; under the current controls that spins along the same line and correctly crashes into the solid rail on descent. The fixture now holds the direction for two input frames before release. Gameplay physics, movement tuning, character contacts and the under-rail drop are unchanged.

The capture trace records lateral launch velocity and landing position. Each of the nine refreshed studies leaves at 2.30 seconds with 4.32 m/s of lateral velocity and lands 2.808 metres from the rail at 2.95 seconds. The other 33 clips are unchanged except their revision metadata. All prior source fingerprints remain available: a real revision-30 migration preserves authored pose edits, custom names, playback speeds and intentional deletions while upgrading untouched source studies.

The repaired native fixtures pass 64 ordinary grind cases (9,200 controller frames and 75,605,600 skinned vertex positions), including both stances, directions, slopes and balance excursions. Maximum sole error is 3.78 mm and minimum shorts/deck clearance is 15.67 cm. The 2,744-frame under-rail/Darkslide check also passes, with truck grips within 1 mm and no head/rail intersections. Catalogue validation passes all 42 clips and 1,890 finite playback samples; the broader captured-clearance check passes 3,751 samples and 30,825,718 vertex positions. The regenerated ordinary grind captures retain at least 16.89 cm shorts clearance.

The built review sheet passes looping, individual pause, restart, category filtering, scrubbing and three camera views across hold/exit/landing phases. Its Boardslide link opens the correct editable clip in the Animation Lab. No full suite was run.

This pass also identified a separate existing review-scene issue in S38: the quarter-pipe reference can obscure Backflip in front/nose views late in the clip (for example, Board nose at phase .97). That capture is unchanged. Evidence and exact checks: `docs/waterslide-island/evidence/grind-capture-exits-validation.json`.


## Review scene visibility (catalogue revision 31 unchanged)

The standalone contact sheet now cuts away the outer faces of its wall and halfpipe references. Their ride surfaces remain visible from inside, while exterior views can see Wallride and Backflip. The two halfpipe ribbons have opposite winding, so the viewer selects the inward/upward face independently without changing the gameplay component.

Ramp cards now follow the center of the posed body and deck at their existing viewing distance. This keeps the early tilted approach and inverted Backflip in frame; the previous presentation-root target cropped those poses. The viewer reuses its bounds and vector storage. All 42 captures, saved Lab edits, gameplay and movement tuning are unchanged.

Across 726 sampled poses and 12 camera angles, obstructed joint rays fall from 10,120 to 70. The remaining rays are initial sole/ramp contacts; no sampled upper-body targets are blocked. The sampled joint positions outside the inner 95% of the frame fall from 122 to zero. Real-browser review covers four fixed views, continuous orbit playback, exact problem frames and the 720-pixel-wide layout. Playback controls and the Animation Lab link pass with no console or external-request errors. The production build and existing 42-clip/1,890-frame check pass. No full-suite run.

Evidence: `docs/waterslide-island/evidence/review-scene-visibility-validation.json`. Changes remain local under the slow-network hold.
