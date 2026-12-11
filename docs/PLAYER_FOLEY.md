# Boneman player sound inventory

A surface answers **what the player touched**. The action answers **what the player did**. For example, a bail off a steel rail onto sand can have a rail strike, a yelp, a sand body impact and a sand drag. The loose board can land on a completely different surface. The deck, body and voice have separate triggers.

The library contains **231 cues**. Fourteen materials each have eleven sounds. The other banks contain 70 actions and seven vocal reactions. Of the 231 cues, 199 play once and 32 loop. All IDs and exact Web Audio regions are in [the bank index](../src/playerFoley.json). The master export has one file per ID and a separate frame count manifest.

## What is under the player

Run `node tools/player-foley/inventory.mjs` for counts by component, flags, texture IDs and example levels. The scan here covered 85 registered levels. 81 contain component lists with 24,714 potentially relevant components after excluding explicitly non-solid surfaces. That includes 15,889 without a texture ID, often crates and rails, and 57 named textures. The other four entries (`jungle`, `dark`, `warproom`, `beachfront`) rely on runtime geometry. This is an authoring inventory. It does not claim that every face is reachable or that every level was played.

| Bank | Authored textures and other sources | Contact character |
| --- | --- | --- |
| `concrete` | pavement, bay-paving, kook-paving, checker, castle-bath, waterslide-fiberglass, bay-stucco, bahia-plaster | Short hard tap with a fine grit tail |
| `asphalt` | asphalt, tarmac, blacktop | Duller thud, coarse wheel vibration |
| `stone` | stone, castle-stone, spaghetti-basalt, waterfall-basalt, nightworks-basalt, crown-limestone, tribal-sunstone, custard-sandstone, desert-sandstone, bay-terracotta, coast-bedrock, coast-stone, treehouse-stone, night-quarry-slate, named rock and masonry | Sharp chips, longer reflected knock |
| `dirt` | dirt, desert-trail, country-gravel, treehouse-loam, nightworks-path | Packed earth and loose grit |
| `sand` | sand, country-sand, treehouse-beach, sunny-sand, beachSand | Soft impact with delayed sifting |
| `grass` | country-turf, jungle, tribal-wet-moss | Low body and an uneven layer of leaves |
| `wood` | wood, plank, bridge-timber, kook-cedar, treehouse-timber, tribal-weave, coast-timber, castle-timber, creek-raft, waterfall-timber, crown-timber, waterfall-bark, standard crate tops | Hollow knock with a second board resonance |
| `metal` | metal, kook-metal, kook-branch-metal, steel rails, rigid chains, metal and explosive crate tops, trampoline rim | Bright, inharmonic ringing |
| `ice` | ice, bridge-ice, ice-walk support | Fine fractures, high skate hiss |
| `snow` | snow, powder | Muted compression and a granular tail |
| `mud` | rally-mud, goo, sticky supports | Soft low impact and suction on release |
| `cloud` | cloudRoad supports, named clouds | Air cushion and quiet pitched particles |
| `water` | Shallow river and pool triangles above the support, swimmable ocean bounds | Displaced water and rising droplets |
| `rubber` | Trampoline bed, named rubber or cushioned surfaces | Damped spring and short squeak |

The two neutral tags `solid` and `coast-terrain` need more context. [The resolver](../src/playerSound.ts) checks actual wet contact, then cloud, crate, sticky, beach, ice and trampoline flags. Next it reads mesh classification, material texture, original authored texture, support name and existing particle surface. Unidentified supports use concrete. One sand family covers all beaches. Sandstone remains stone and a trail stays dirt. Slip and speed-limit flags alone do not select a material.

There are 56 cloud-road tags, 19 beach sand tags, 98 slip tags, 271 jungle-stream effects, 28 water surfaces and 14 swim depths. These counts overlap. [Level](../src/level.ts) bounds-checks nonlethal water sheets and tests their triangles only at a potential overlap. It uses the existing pool query for swimmable water. Water more than 1.5 cm below a deck or 1.45 m above the support does not count as a shallow foot contact. Submerged riverbeds sound wet while dry corners of the same bounding box and bridges above it stay dry. No extra solid is added.

## Surface cues

Substitute any bank name above for `material`. The take numbers in the asset names start at zero. The review page numbers takes from one.

| Cue IDs | Events and control |
| --- | --- |
| `material.walk0…2` | Walking, sticky walking, ice strokes, dismount steps, ledge, clamber, vault and tightrope beats. The map's ordinary travel selection uses a stone step. |
| `material.run0…2` | Running and the short contact layer on pushes, takeoffs, normal touchdowns, reverts, wall contacts and nonmetallic grind entries. Impact force sets the gain. |
| `material.palm0…1` | Crawling hands, rope and chain grips, and the light surface tap underneath an independently falling deck. |
| `material.fall` | Heavy and rolled landings, slam touchdown, first ragdoll impact and subsequent energetic rebounds. Stronger impacts sound lower. |
| `material.roll` | Moving wheels and wall riding. Preserve the last wheel surface through the short fixed-step floor gaps. True flight stops the wheels. |
| `material.scrape` | Sliding, braking on the board tail, sliding downhill on foot, moving bail, gliding on ice, nonmetallic edge grinds, mud wheel spin and kite contact. Speed controls pitch and gain. |

[Footstep timing](FOOTSTEP_AUDIO.md) uses the final rendered pose. Crouching, idle, resting hands and paused clips do not run a contact timer. Rope bridge planks retain their dedicated left, right and landing sounds, with the same contact detector. This avoids doubling each bridge step. Board movement, crawl and bail still resolve the support independently.

## Action and voice cues

| Gameplay event | Cue IDs and variations |
| --- | --- |
| Ground jump, double jump, slide jump, wall plant and launch | `jump`, `doubleJump`, `slideJump`, `wallKick`. A ground launch adds the supporting material. Air jumps have no ground layer. |
| Slide start, slam, hit and recovery | `slide`, `bodySlam`, `crunch`, `getUp`. A continuing slide or tumble uses the current surface underneath the initial gesture. |
| Spins, vaults, ledge leaps, rope releases, kite and aerial movements | `spin1…3`, `woosh`, `woosh2`, `woosh3` and the speed-dependent `windRush` loop |
| Ledge catch, clamber, bar vault and hold | `ledgeGrab` and timed support contacts. A stationary hang is quiet. |
| Rope swing, chain, tightrope and rope grind | `ropeCatch`, grip and balance contacts, `ropeSlide` loop. A completed hand transfer increments the rope animation's hold count. Rigid links use metal palms. |
| Mount, push, pivot, set down, dismount, eject and airborne deck | `boardDown1…6`, `boardPush1…6`, `boardScuff1…6`, `dismount`. Loose decks use their own impact edge, speed, floor and break state. Sleeping decks stay quiet. |
| Ollie, pipe entries and exits, fast touchdown and halt | `ollie`, `skateTransition`, `skateHalt` with wheel and surface layers where supported |
| Manual, nose manual, revert, flip, grab, catch and special | `manual`, `revert`, `flip`, `boardCatch`, `specialTrick` plus air movement |
| Rail catch, coping, grind and rail impact | `railLand`, `truckGrind` loop, with `crunch` on collisions. Edge grinds use the owner's material and rope grinds use fibre. |
| Spring, trampoline and speed pad | `bouncyBounce`, `trampoline`, `pad`, `dash` |
| Crate bounce, box breaks and snapping boards | `crateBounce`, `crateBreak1`, `crateBreak2`. A snapping board uses the wood fracture layer. |
| Water entry, swimming, exit and water death | `splash`, `stroke1…2`, `swimWake` loop and `swimExit`. Idle floating has no stroke. Water deaths use the splash. |
| Fruit pickup and spin-away | `wumpa1…3`, `fruitSpun` |
| Lives, mask gain or loss, crystal and gems | `lifeGet`, `maskGet`, `maskLoss`, `crystalGet` |
| Checkpoint, warp and finish | `checkpoint`, `portal`, `gate` |
| Balance loss, trips, damage, bails, hard rail hits and non-water death | `grunt1…3`, `yelp1…3`, `death`. Severity selects the group, with high energy and rail impacts using yelps. The body impact waits for actual contact. |

The scope is player feedback. Kart driving owns its existing engine, skid and crash audio while the hidden rider's continuous sounds and steps are suppressed. Music, ambient beds, scenery and enemy-specific banks stay separate. Other systems that request a shared event such as a crate break hear its replacement. Original files used by older tools and unrelated emitters are preserved.

## Rendering and playback

The [offline renderer](../tools/player-foley/render.mjs) combines seeded modal resonances, filtered noise, granular contacts, pitch sweeps and staggered transients at 44.1 kHz. A hand, wheel and falling body excite different parts of a material. Loop tails wrap back to the start before DC removal and gain staging. Ten milliseconds of periodic extension protect each loop edge during resampling. One-shots have silent guards outside their playback regions.

The reaction generator uses short pitch-synchronous vowel grains from the owner's [Rusty Rails dialogue](../public/characters/storm-head/NOTICE.txt), the ElevenLabs Jerry B California Surfer Dude performance. It draws new pitch and intensity contours and adds breath noise. All seven nonverbal calls use that resynthesized voice. Preserve the source attribution and review the voice rights for any separate distribution.

The web build ships 16 mono FLAC banks at 32 kHz and 16 bits, totalling 5,640,226 bytes. The browser decodes at most two files concurrently. A 44.1 kHz context used 29,655,492 bytes of PCM for the new banks alone. Decoded memory varies with device rate. The game creates a source for a slice of an existing buffer, with no synthesis or per-contact fetch. Each [index](../src/playerFoley.json) entry holds source start in seconds, duration in seconds and a numeric loop flag.

The player mix uses nine persistent channel IDs. An unchanged loop retains phase. Volume and rate targets follow speed with 24 ms and 45 ms time constants. A surface switch fades the outgoing source toward zero and stops it after 65 ms while bringing in its replacement. There are at most six retiring channels, 16 simultaneous ordinary bank one-shots and one reserved reaction. Reactions have a 360 ms cooldown, bypassed by death. Each player and each limb has its own contact debounce. Pause and navigation tear down loops. Audio settings and the independent music bus remain in force.

## Rebuild, listen and port

Use Node 22, project dependencies and FFmpeg for rendering. The committed banks work without FFmpeg in the browser or the normal build.

```sh
node tools/player-foley/inventory.mjs > /tmp/boneman-surfaces.json
node tools/player-foley/render.mjs
node tools/player-foley/render.mjs --export /tmp/Boneman-Player-SFX
node tools/player-foley/audition.mjs /tmp/Boneman.html
```

The standalone listening page embeds the release FLACs and plays them at source pitch. Choose a movement, then use the arrow keys to change surface. Space starts or stops playback. Use the Actions and Voice tabs to audition the other banks. Listen for repeating textures, wet/dry separation, attack clarity at low volume, and whether the vocal register fits the cutscene.

The export contains 24-bit, 44.1 kHz mono WAV files and `cues.json`. The manifest maps each stable ID to a filename, frame count, sample rate and loop flag. A loop uses the complete interval from frame zero to the exclusive end at `frames`. No Web Audio guard samples are in the masters. Dots in IDs become underscores in filenames.

For an Unreal port, import each WAV as a Sound Wave. Map physical surfaces to the same 14 names and retain a separate shallow-water query for nonblocking water. Emit left/right contacts through Animation Notifies or the final animated foot and wrist transforms. Keep speed, impact, movement state, surface, and limb as independent inputs. Use the loop flag and speed parameters in MetaSounds, crossfade changing materials and reserve separate Sound Concurrency for voice. Keep simulation events independent of random take choice. The export is engine-neutral and has not been tested inside Unreal.

## Sound Check

[Play Sound Check](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=sound-check) to hear every material in one pass. Run or skate down the centre, or use **K** and **L** to repeat a pair of sections. The on-screen arrows work too. The label shows the section and reports a different contact when you grind or leave the water.

- Follow the blue arrows to a steel rail. Grind the raised ledge on the right to compare the local material.
- Follow the yellow arrows up the kicker. Turn across the open stretch after the ledge to ride the halfpipe.
- Aim at the red cross on the far left to trip and hear a fall.
- Try the sticky strip on the far right of Mud. Jump onto the net in Rubber for a bounce. In Shallow water the floor is wet and the raised concrete is dry.

## Verification

- `node tools/player-foley/course.mjs` checks every Sound Check section, the obstacle lanes, checkpoint skips, respawn and the finish gate on foot and on the board.
- `npm run check:audio` exercises decoder limits and retries, level replay, gait and support changes, wrist contacts and water boundaries. The replay compares its first 2,228 movement samples with the independently replayed unedited controller at `95bf6924`.
- `node tools/test-jump-audio.mjs` checks launch slices and opt-in reference banks. `node tools/test-discarded-boards.mjs` checks separated decks, impulse gating and sleeping boards.
- With Playwright available and Vite running, `node tools/player-foley/browser.mjs http://127.0.0.1:5173/` checks real decoding, attack onset, loop boundaries, all 32 loops at both 44.1 and 48 kHz, voice priority, mute, channel limits, and rapid material changes.
- After `npm run build` and `npm run check:release`, run `npm run preview` and `node tools/player-foley/game.mjs http://127.0.0.1:4173/`. This checks keyboard-driven contacts on Flats & Pipes against actual audio source starts at MAX/native. Set `CHROMIUM` to the browser executable for either browser check if Playwright has no bundled Chromium.

Automated checks measure timing and signal integrity. Hardware latency, mobile output and the final artistic balance need a listening pass on target devices.
