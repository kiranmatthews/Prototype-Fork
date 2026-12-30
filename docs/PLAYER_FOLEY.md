# Player audio listening guide

Open [Flats & Pipes with live audio](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=flats&soundTrace=1) or add `&soundTrace=1` to a level playtest URL. The inspector stays available when switching levels. Pick the place that exercises the change from the [surface catalogue](SOUND_SURFACES.md) or [component and trigger index](PLAYER_SOUND_MAP.md).

## Listen to a change

1. Run, jump, skate or grind on the surface under test. Compare takeoff, steady contact, landing and stopping. Try the same action on a second material if it should sound different.
2. Watch the contact label and the latest request. Open **Audio** to see the last twelve events, their audio-clock times and channels. Freeze the history to inspect a quick sequence. A request marked **planned** is silent.
3. Choose an original recording and press **Play** to audition it in isolation. Use **Stop** before returning to gameplay. Compare the sound to the actual on-screen contact.
4. Use **Other test levels** or the developer menu to switch to the relevant encounter. Repeat after a checkpoint restart when testing a reset.

## Playtest locations

| Owner | Repeatable checks |
| --- | --- |
| Side Platform Lab | Compare ice, sticky ground, hanging bridges, springs, breakable crates, deep water and the lethal pool. Try the grind rail, trick gate and portal. |
| Side Pipe Lab | Test steps on the moving belt, climbing the steel ladder, rope catches and landings on the transition. |
| Enemy Lab | Approach the enemy, wait through an attack, retreat and retry. Compare defeat and damage. |
| Motu Beach Invitational and park skating | Countdown, trick streak, special, bail, reset and results. Push, put the board down, pivot both ways, stop, drop in and transfer a spine. The park has its own mute switch and media. |
| Beach Street, Rolling Bones and Nightmare Grove | Kite release, scrape and grab. Let the boulder catch the camera. Check the rolling bed, camera rush and three impacts separately. Test debris, mine alarm and detonation. |
| Hogsworth Harbour and Carlisle Coast | Wait for a storm, pause mid-thunder and change level. Approach and leave the water, climb high, drop and teleport. Listen for distance and height changes, stopped tails and resumed beds. |
| Monkey Luke, Nightworks and Side Platform Lab | Compare boss warning, fist slam, see-saw kick, pillar crack, the flick and its lens hit, the imps' release, hops, spin-offs and squashes, inhale and bite, toss and catch, hand stomp (his sting), the finale's roar, rock spit, spin-back and blast, laugh, round change and defeat. Check guardians, moving rails, special hazards and locked trick rails in context. |
| Rusty Rails · Madame Petra Fye | Keep a long grind going and check that every warning still reads over it: the rising windup before a strike, the charge before her stare, and the swoop and hurl of what she throws. Compare the strike, bite and strain of a stuck head; the brood's rattle, the climbing pops along a back and the cork at the end; flare, petrify and crumble; her hair fraying, parting and tearing; the wagon's wheels, whistle and brakes; and the mirror's bulbs. In the last beat, hear the hush, her gasp, the final note and the stone spreading, then the head's roll, thud and splash. |
| The Utu Boys | Compare the three engines (twin, eight and the slab's drag), the two hot windups (low for a wave, high for a dip), the plain cold one, the spin's return and the hit. Listen for the string's tightening, its chords rising with the loops, the rope's whup and slap, and its creak before a stop. Check the Hog's double rev and reversing beep, the nitro bottle, backfire and running fire, the flail's low and high call, the slam, the bonk on the head, the hammer's whirl and the last blast. |
| King Tide | Count his pats with the picture covered: one, two, three and four, each a step higher. Compare the two-handed boom over sand and over water, the ring that runs out from it, and the five booms of the finale, each deeper than the last. Listen for the staff's heave, slam and wedge, his tugging at it, the sweep's wind-up, and the squeeze between two stools and its pop. Check the whistle of a leap, the landing, the neighbours' kick and the throw, his wheeze while his crown is open, and the chime that climbs with each piece lost. Then the groms: hop, the call before a lunge, dizzy, spun, squashed, and the urchin's yelp. In the last round, the coconuts singly and in pairs, the log's cork and skips, the three thuds, the bubbles over him while he is under, the band rolling to a stop and the small pip at the end. |
| The Last Straw · Hank Haywire | Swing without doing anything else: the line hums higher and louder the faster you go, with a soft note at the top of each swing that steps up the wider it is. Before every blow Hank's strain climbs, stops dead and is followed by one dry knock of wood. Check that it is the same knock for the scythe, the pumpkins, the live wire and the lightning, and that the wind drops behind it. Compare the scythe's whoosh and ring from either side, the whup of the whirled pumpkins and their passing left or right, the green one's three rising tocks and the splat, the live wire as it nears, the tyre's boing and the bales' rumble. Boot him nine times: each squawk is different and there is less of him in it, over the same straw thump and ring of wire. In the last act hear four cut lines fall in pitch and his own below them, the coat filling, thunder with its roll, three lashes each a step higher, terror turning to joy, the thunk and quiver of the pole, the sigh, and crickets. Pause in mid-swing, die, and leave the level: nothing may go on sounding. |
| Campaign, map, bonus and UI | Walk, board, turn and arrive on the map. Enter and exit a bonus, bank crates, collect gems, start a trial or combo and watch the results count up. Check touch feedback on a touch device, fast transitions, menu pause and page hide. Use a campaign save for gated rewards. |
| Other audio owners | The Storm dialogue track follows cutscene playback. The optional study jump bank is opt-in. Its three jumps and three double jumps load as a unit. The standard game retains its pitched shoe fallback. The standalone trash-can review uses its own Web Audio context. |

## Original recordings

The [receipt](../tools/player-foley/originals.json) records the library at
`3ff71526`. The sound map checks the original hashes for recordings still
in use and lists current assignments, including later additions. Updating
the map leaves the receipt and rights records unchanged.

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
| `node tools/player-foley/coverage.mjs` | Current files, surviving original assignments, component types, direct sound calls and aliases. Add `--check` to compare the generated index. |
| `npm run check:audio` | Mixer lifecycle, bounded load and retry, deterministic movement replay, contact gaps and rendered foot and hand motion. |
| `node tools/test-jump-audio.mjs` and `node tools/test-discarded-boards.mjs` | Reference bank opt-in, original fallback, dropped-board lifetime, collisions and breakage. |
| `node tools/player-foley/inventory.mjs` | Registered levels, generated exceptions, authored component counts, flags, textures and examples. Use `--write` to refresh the surface catalogue and `--check` to detect drift. |
| `node tools/player-foley/coverage.mjs --write` | Refresh the human-readable map after review. A new component or unregistered literal requires a deliberate decision. |
| `node tools/player-foley/browser.mjs` | With Vite running, decode the library in Chromium, measure attacks and verify three loop periods at 44.1 and 48 kHz against decoded PCM. |
| `node tools/player-foley/game.mjs` | Check keyboard-to-buffer timing against the production preview on port 4173. |
| `node tools/player-foley/coverage.mjs --release` | After a build, compare each registered recording with its source file and reject retired banks. |
