# Sound Check listening guide

[Play Sound Check](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=sound-check) · [Station, component, file and trigger index](PLAYER_SOUND_MAP.md) · [Surface catalogue](SOUND_SURFACES.md) · [Foot contact timing](FOOTSTEP_AUDIO.md) · [Original file hashes](../tools/player-foley/originals.json) · [Production rights, missing cues and replacement candidates](AUDIO_PRODUCTION.md)

## Start a take

1. Pick a station in the top menu. Select a blue or amber lane to restart facing that action. The circular arrow restores the props for the same take. These are fresh runs. K and L move between entrances without a reward sound and keep the current run. R restarts the entire course.
2. Use W or the up arrow to run. Tap Space to jump, hold it to ride, use E for a grind and F for a spin. I brakes the board. For a clean run, use the middle lane. The time-trial clock is behind the start on the right. During trials, reset before switching stations.
3. Watch the contact label and the latest sound. Open **Audio** for the last twelve events, their audio-clock times and channels. Freeze history after a quick sequence. A request such as `wood.run1 → footstep2` tells you exactly which recording played. **Planned · silent** means no approved recording exists for that layer. **Unavailable** means a requested sound could not start. One-shot debounce and voice limits can still suppress repeats.
4. Select an original file in **Audio**. Play starts one pass at normal speed through the mixer, with the usual user volume and shoe start offsets. Stop cancels that audition. The file picker includes deferred files. Music follows its own volume. Gameplay continues, so use a quiet station to compare files.
5. Use **Other test levels** for the fixtures owned by other game modes. The event display follows these links. **Lab** returns here. To inspect a different ordinary playtest URL, append `&soundTrace=1`. A normal game opens without this overlay.

## First listening pass

| Stop | How to trigger it | What to listen for |
| --- | --- | --- |
| 01–14 | Run, walk slowly, strafe, back up, reverse, jump, crouch, crawl, spin and stop. Repeat while mounted. Skim each wall, air over the lip, revert and brake. Grind the inner left rail. Ride into the outer left trip bar. Ollie, grab, flip and manual on the right. | Shoe attacks alternate with actual plants. One rolling bed survives a material change. A rail is metal even on a wooden floor. A raised dry pad stays dry above water. Released boards can land, bounce and break separately. |
| 08, 10, 12, 13 | Drive through the sticky strip on the far right, wade, glide on ice and land on the outer net. | Check the contact readout. Ice scuffs use the stroke. A net bounce uses `crateBounce`. Mud rev and a separate drag layer are pending. |
| 15 | Left lane, run across the suspended deck twice. On the second pass jump just before the deck. Try the hand ropes. Right lane, spin alongside the upright hinge and cross before it folds. | Alternate `bridgeStepLeft` and `bridgeStepRight` in place of regular shoes. One `bridgeLand` accompanies the return to the flexing boards. The hinged bridge uses `woosh2`. There is no independent continuous creak. |
| 16–17 | Jump at the yellow stripe toward the rope, raised chain or tall lip. Climb, hang still, drop, jump out and retry. Take the lower lip on the board. | Catch uses `ledgeGrab`. The chain and flexible rope have separate catch and grip requests. Look for the separate pendulum pass, vault and climb beats. Holding still should not repeatedly trigger a grip. |
| 18–19 | Balance, reverse, grind until the line breaks, then vault the low rail and try the high bar. Wallride and kick away. Take the boosted jump and drop the board. | Check rail lock, foot and rail taps, rope snap, grind exit, wall loop, kick and touchdown. The boost uses one transition. The extra dash layer is quiet. |
| 20–21 | Ride both impact lanes. Retry after recovery. Spin through the wooden box first, then compare empty, multi-hit, spring and steel boxes. | Bail routes to the old `takeDamage`. Death has its own file. A plain wood break chooses `crateBreak1` or `crateBreak2`. Compare both files in isolation. The pickups, released board and UI rewards have their own triggers. |
| 22–23 | Collect a life. Follow the fruit up the ramp, jump near the end of the pad for the crystal. Spin fruit away. Jump on TNT, wait, and test both switches and nitro. | Distinguish the life pickup, thrown fruit, the crystal jingle, the two countdown ticks and the explosion. Retry restores the fixture. |
| 24–25 | Enter the deep pool, swim, turn and exit. Use the lethal pool separately. Knock a can over, let its lid settle, then ride through glass and a sign. | Live swimming layers are pending. Water death retains the original procedural plop. Check crush, fall and lid separately. Glass and sign reuse different original breaks. |
| 26–28 | Wait on the crumbling floor, lift, timed pads and sliding step. Pass the trick gate and walk through the return ring. Approach the crusher, rolling stone, fire and pit individually. | Listen for warning, drop, timed change, portal, impact and death. Nearby mechanisms can be audible from the next lane. Use the history to identify them. |
| 29–31 | Approach each enemy, wait through an idle and a full attack, retreat then return. Compare a successful defeat and taking damage. Watch the moa's beak. | All nine base enemy kinds are present. Check foot motion, anticipation, attack, cooldown, defeat, listener distance and the two moa beats. Follow the variant and state tables in the source index. |
| Finish | Stay on the centre line past the last station. Separately hit a physical checkpoint on the board and fall off the side. | Verify finish, one physical checkpoint reward, death and recovery. A developer skip must not masquerade as a checkpoint hit. |

## Tests that need their own level or mode

The course uses real objects. Different simulations need their own actors, cameras, course rules or environment owners. The inspector links open those contexts. A file preview verifies the recording alone.

| Owner | Repeatable checks |
| --- | --- |
| Jungle Cup and park skating | Countdown, trick streak, special, bail, reset and results. Push, put the board down, pivot both ways, stop, drop in and transfer a spine. The park has its own mute switch and media. |
| Coastal Street, Rolling Bones and Jungle Minefield | Kite release, scrape and grab. Let the boulder catch the camera. Check the rolling bed, camera rush and three impacts separately. Test debris, mine alarm and detonation. |
| Rooftop Relay and Carlisle harbour | Wait for a storm, pause mid-thunder and change level. Approach and leave the water, climb high, drop and teleport. Listen for distance and height changes, stopped tails and resumed beds. |
| Monkey Luke, Nightworks and Side Platform Lab | Compare boss warning, fist slam, see-saw kick, pillar crack, the flick and its lens hit, the imps' release, hops, spin-offs and squashes, inhale and bite, toss and catch, hand stomp (his sting), the finale's roar, rock spit, spin-back and blast, laugh, round change and defeat. Check guardians, moving rails, special hazards and locked trick rails in context. |
| Rusty Rails · Madame Petra Fye | Keep a long grind going and check that every warning still reads over it: the rising windup before a strike, the charge before her stare, and the swoop and hurl of what she throws. Compare the strike, bite and strain of a stuck head; the brood's rattle, the climbing pops along a back and the cork at the end; flare, petrify and crumble; her hair fraying, parting and tearing; the wagon's wheels, whistle and brakes; and the mirror's bulbs. In the last beat, hear the hush, her gasp, the final note and the stone spreading, then the head's roll, thud and splash. |
| The Utu Boys | Compare the three engines (twin, eight and the slab's drag), the two hot windups (low for a wave, high for a dip), the plain cold one, the spin's return and the hit. Listen for the string's tightening, its chords rising with the loops, the rope's whup and slap, and its creak before a stop. Check the Hog's double rev and reversing beep, the nitro bottle, backfire and running fire, the flail's low and high call, the slam, the bonk on the head, the hammer's whirl and the last blast. |
| King Tide | Count his pats with the picture covered: one, two, three and four, each a step higher. Compare the two-handed boom over sand and over water, the ring that runs out from it, and the three booms of the finale, each deeper than the last. Listen for the staff's heave, slam and wedge, his tugging at it, the sweep's wind-up, and the squeeze between two stools and its pop. Check the whistle of a leap, the landing, the neighbours' kick and the throw, his wheeze while his crown is open, and the chime that climbs with each piece lost. Then the groms: hop, the call before a lunge, dizzy, spun, squashed, and the urchin's yelp. In the last round, the coconuts singly and in pairs, the log's cork and skips, the three thuds, the bubbles over him while he is under, the band rolling to a stop and the small pip at the end. |
| Campaign, map, bonus and UI | Walk, board, turn and arrive on the map. Enter and exit a bonus, bank crates, collect gems, start a trial or combo and watch the results count up. Check touch feedback on a touch device, fast transitions, menu pause and page hide. Use a campaign save for gated rewards. |
| Other audio owners | The Storm dialogue track follows cutscene playback. The optional study jump bank is opt-in. Its three jumps and three double jumps load as a unit. The standard game retains its pitched shoe fallback. The standalone trash-can review uses its own Web Audio context. |

## What the rollback protects

The baseline is `3ff71526`. All 96 remaining registered IDs point to their original paths. Four previously unassigned recordings and six credit or manifest files remain in place. The independent receipt also checks 56 files outside `public/sfx`, including dialogue, reference jumps and the embedded skate game. Regenerating the index never updates these hashes.

The replacement banks, their region list and the renderer that made them were removed. The engine still supports regions, actor gain, separate debounce channels, voice priority, bounded playback, material selection, loop continuity, deferred loading and optional reference jumps. The 14 surface names are test inputs. They currently share the original three shoe files, skate bed and grind bed. Wallrides keep their own original bed. A hanging bridge owns its own contact events. No replacement recording has been approved.

The [generated index](PLAYER_SOUND_MAP.md) distinguishes library IDs, logical requests, conditional loop routes, component decisions and call sites. It lists wrapper and stop calls as well as emitters. Only the live trace proves a given branch ran. Static coverage cannot certify subjective quality or device latency.

## Recording plan

| Priority | Record or evaluate | Acceptance gate |
| --- | --- | --- |
| 1. Timing and clarity | Keep the original three shoes as controls. Compare a small set of real dry shoe recordings on concrete and wood, with separate walks, runs and left/right plants. | Compare the rendered sole and audible attack at slow and full speed in every direction. No double plants, pitch-driven cadence or leading silence. Approve the pair of surfaces before extending to the remaining twelve. |
| 2. Continuous sounds | Capture steady wheel, grind, wall and rope passes at several speeds. Test body drag, ice slide, mud wheel spin, wind and swimming independently. | Listen to at least ten wraps at low, normal and high speed. Match gain, check stereo and mono, test stop/start and change support mid-pass. Reject static, frozen tails, hard seams and rapid beating. |
| 3. Props and movement | Separate dry wood splinter, steel, TNT, cans, boards, net, bridge flex, rope tension, chain links, grips, feet, hands, catches, scrapes, climb and release. Record isolated light and heavy variations. | Replay each station with its reward and voice isolated. Air, palms, extra impacts, dismount, board catch, recovery and strokes remain quiet until each layer is approved. Never substitute a music sting for contact. |
| 4. Reactions | Keep the original voice. Review directed, consented short exertion, pain, heavy bail and death performances separately. | Match the character, language, intensity and mic distance. Check priority against death and repeated falls. Reject clipping, long tails and comic or musical delivery that changes the character. |
| 5. World, enemies, UI and music | Review the specialist contexts above against their existing palette before proposing changes. Preserve dialogue, rights records, music and optional study assets. | Compare blind, level-matched takes with gameplay running. Check mix buses, distance falloff, pause, navigation and two actors in one frame. |

Keep candidates outside the shipped library. For every take log its source and rights, unprocessed master, alternate number, onset in milliseconds, loop points in samples, channel count, peak, loudness, playback range and reviewer decision. Record the level, lane, input, visible contact, audio-clock time, output device and build for each defect. Review a small set in isolation and in motion. Change a route only after approval and keep an independent original to revert to.

## Verification

| Command | What it checks |
| --- | --- |
| `npm run check:sound-check` | File hashes, stable assignments, every component kind, direct sound calls, aliases, source map drift and production-physics station probes. |
| `npm run check:audio` | Mixer lifecycle, bounded load and retry, deterministic movement replay, contact gaps and rendered foot and hand motion. |
| `node tools/test-jump-audio.mjs` and `node tools/test-discarded-boards.mjs` | Reference bank opt-in, original fallback, dropped-board lifetime, collisions and breakage. |
| `node tools/player-foley/inventory.mjs` | Registered levels, generated exceptions, authored component counts, flags, textures and examples. Use `--write` to refresh the surface catalogue and `--check` to detect drift. |
| `node tools/player-foley/coverage.mjs --write` | Refresh the human-readable map after review. A new component or unregistered literal requires a deliberate decision. |
| `node tools/player-foley/browser.mjs` | With Vite running, decode the library in Chromium, measure attacks and verify three loop periods at 44.1 and 48 kHz against decoded PCM. |
| `node tools/player-foley/game.mjs` and `node tools/player-foley/lab-browser.mjs` | With the production preview on port 4173, test keyboard-to-buffer timing and visit the lab through the menu. Set `CHROMIUM` to the browser executable if needed. |
| `node tools/player-foley/coverage.mjs --release` | After a build, compare every registered recording in the output with the original hash and reject any retired bank. |
| `npm run check:levels`, `npm run build` and `npm run check:release` | Validate the level registry, compile and check the deployment size. |
