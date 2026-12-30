# Audio production register

**12 December 2026 · Prototype Fork** · [Listening guide](PLAYER_FOLEY.md) · [Trace audio on Flats & Pipes](https://kiranmatthews.github.io/Prototype-Fork/?playtest&soundTrace=1&level=flats) · [Runtime calls](PLAYER_SOUND_MAP.md)

**Hold production release of the current audio.** The current inventory covers 158 audio files under `public/`, including the opt-in study and four unused takes. A mute, hidden menu or unused ID still leaves a downloadable file. The audit does not change playback or approve a replacement.

The 432 recordings of the friend's voice in [Shore Thing](SHORE_THING.md) were added on 23 December 2026 and come on top of these numbers. They have their own rows in `current.csv` and are blocked on the same evidence as the Storm dialogue. [How they are recorded](#the-friends-voice-in-shore-thing).

## What to open

| Question | Authoritative table | What a row means |
| --- | --- | --- |
| Can this file stay? | [current.csv](audio/current.csv) | One physical file with SHA-256, scope, ID, rights evidence, disposition, test location, dependencies and next action. Includes two masters and two audio-only review captures outside the game. |
| What would play, and what is silent? | [requests.csv](audio/requests.csv) | One logical request or channel override. Direct mixer calls are in the [generated index](PLAYER_SOUND_MAP.md). |
| What should we record on each floor? | [surfaces.csv](audio/surfaces.csv) | One row per surface material. Each cell lists exact candidate codes. A blank option means no convincing free lead made the cut. |
| Where are the other board and voice takes? | [park-slices.csv](audio/park-slices.csv) | One archived cue take with its position and duration in seconds. Each pair of codec files carries the same bank. |
| What should we audition? | [candidates.csv](audio/candidates.csv) | One unchanged file as retrieved, with author, original page, evidence, exact distribution source, edits, hash, duration and listening judgement. Candidate codes join the tables. |

Read **decision** as a release instruction. **Block** means remove, replace or secure a documented grant. **Credit** means keep the attribution and change notices with the distributed game. **Retain** has a recorded CC0 basis. **Review** identifies project synthesis that still needs creative sign-off. **Archive** is outside the active mixer and should stay out of shipping builds. The classification reflects the evidence on file. A credit, a download link or an open-source code license alone cannot clear a recording.

## Current exposure

| Mixer disposition | IDs | Evidence and next step |
| --- | ---: | --- |
| Block | **62** | 35 unverified uploads, 18 [Shopify extracts](../src/audio.ts), 3 Crash cues, 3 Jak cues and 3 dependent boulder hits. |
| Review | 29 | 24 [enemy placeholders](../public/sfx/enemies/manifest.json), two slides, rain, thunder and the boulder rush. No borrowed recording found in these generators. |
| Retain | 7 | Two [harbour loops](../public/sfx/carlisle/CREDITS.md), three [trashcan cuts](../public/sfx/trashcan/CREDITS.md) and two [moa cuts](../public/sfx/moa-caw-license.json) have CC0 receipts. Preserve the parent sources and edits. |
| **Mixer total** | **98** | These are registrations. Four more archived takes under `public/sfx` have no mixer ID. |

The other **56** public files are blocked pending removal or evidence. That brings the total to **118 blocked files out of 158**. The outside groups are 42 park effects containers, seven park music tracks, six optional Jak jumps and the Storm dialogue. The 192 park slices are inside the 42 containers. Do not add the slice count to the file count.

### Evidence that changes the work

* The owner identified THPS, Jak and Daxter and Crash Bandicoot placeholders. The [initial import](https://github.com/kiranmatthews/Prototype-Fork/commit/59d79222) calls them temporary uploads. No per-take THPS mapping was established. Treat all 35 unresolved uploads as blocked, including the supplied SPECIAL sting. A THPS-style feature is insufficient evidence of a specific recording.
* History names the Crash [crystal](https://github.com/kiranmatthews/Prototype-Fork/commit/71d8c89a), [detonation](https://github.com/kiranmatthews/Prototype-Fork/commit/c59f82fe) and [Aku Aku theme](https://github.com/kiranmatthews/Prototype-Fork/commit/6a6d10ab). The [bridge manifest](../public/sfx/rope-bridge/manifest.json) identifies three Jak bank effects. The [study extractor](../tools/extract-jak-jump-audio.py) identifies six more. Retire the references from the public build even if the study is normally off.
* The [camera generator](../tools/boulder-camera/generate-sfx.py) writes the rolling rush before loading `crunch.wav`. All three impacts contain that texture. Rebuild all three from a clean source when retiring `crunch`. Replacing the direct registration leaves the old mix intact.
* `wumpa1` and `wumpa3` share identical bytes. So do `ledgeGrab` and `woosh3`. The 98 IDs resolve to 96 distinct file hashes.
* [Shopify Skate](SKATE_ARCHIVE.md) has 101 named cues across 21 banks. Its 18 copied push, flick and board-down takes also live in the main mixer. Retire both copies. If the archive stays, clear its voice performances and both composition and master rights for each music track. No such grant was located here.
* The [Storm notice](../public/characters/storm-head/NOTICE.txt) names ElevenLabs “Jerry B - California Surfer Dude”. Keep the [source hash](../tools/storm-head/README.md) and obtain generation-date commercial plan and voice-use evidence or recast. The head model's CC BY license covers the model. Check all three face performances after any timing change.
* [Water death and competition countdown](../src/audio.ts) already generate a plop and beep at runtime. These two events have no sample file. Do not count them as missing recordings or as new candidate variants.

## Which free recordings to test first

I compared peak-matched listening excerpts to the restored library, including full passes of the key wheel beds. This is a subjective shortlist. Levels, repeated triggers, loop seams, animation timing and the final in-game mix still need testing. There are **109 distinct candidate files** from 12 repositories. **48 Try first** files matched the control well or made the relevant action easier to hear. **26 Alternate** files are useful comparisons. **29 Source only** files need selection, editing or another recorded element. **6 Direction only** files illustrate a shortfall. A good sound can still need rights verification.

| Priority | Play these codes | Compare and decide |
| --- | --- | --- |
| 1 · Rail and board | RAIL1–3, POP1–3, DECK5–6, LAND1–2 | [Bruno_Garcez's rail](https://freesound.org/s/243766/) has a clear ring and quick attack. [mbezzola's pop](https://freesound.org/s/105075/) leaves space for a separate catch. Compare at stops 01 and 18 and in park mode. |
| 2 · Wheels | PLANK, PAVE, ROAD, SMOOTH, GUTTER | [Wood bridge](https://freesound.org/s/243762/) has an audible board rhythm. Use PAVE on jointed stone only. ROAD has audible pushes, SMOOTH changes speed, GUTTER repeats a distinct ping. Capture cleaner steady passes for those three. |
| 3 · Steps | CON1–3 vs TIM1–3, then TAR, STL, SOIL, TURF, SAND, SNOW and ICE groups | Blind-test concrete and timber on the same animation first. Metal rings and ice snaps. The ICE cuts require attribution. ROCK and WADE contain multiple plants. MUD is a texture source. None of these proves a full walk and run set. |
| 4 · Bridge and props | SPAN, GROAN1–2, BEAM1–2, BOX, GLASS, THUD | The wood flex is convincing but needs a separate physical attack. [Crate Break 4](https://freesound.org/s/66780/) has a sharp crack and individual pieces. Record a second complete break. Give glass and sign their own events. |
| 5 · Movement and rewards | SWISH1–3, TURN1–3, FRUIT1–2, DING, LIFE | Ben Burnes supplies three different air strikes. Edit real rotational passes to picture. The bright reward cuts lack the current character voice and musical identity. Commission original cues for those moments. |
| 6 · Detonation | BLAST1–2 | Compare the attack and low tail against the current detonation. |

Use the file comparison ID as a listening control. A similar control does not imply a route exists. An empty control means no matching current file. Individual cuts from one source recording count as alternatives only when they contain different performances. The 37 shortlisted board cuts have no overlapping source windows within any one recording.

## What is actually missing

The [routing map](../src/soundRoutes.ts) has 201 aliases. **131** reuse sounds and **70** resolve to silence. Checkpoint is intentionally quiet because the level already plays `lifeGet`. That leaves 69 silent requests to evaluate plus two muted channels, **71 potential gaps**. A silent extra layer does not imply silence for the whole action.

* All 14 materials share the same three shoes for both gaits, one rolling bed and one scrape bed. Each bay has four empty slots for alternating palms, light impact and heavy fall. These 56 slots need decisions. [Discarded boards](../src/level.ts) also request `.palm1`. Separate that use before assigning a hand sound. The [landing layer](../src/playerSound.ts) should add weight without doubling the shoe attack.
* Thirteen other empty requests cover dash, dismount, flip, catch, get-up, splash, swim exit, two strokes, wind rush, swim wake and two grips. `body-drag` and `mud-rev` override otherwise audible requests with silence. Wallride overrides the normal roll with its own file. Keep intentionally quiet components in the [component index](PLAYER_SOUND_MAP.md) quiet.
* Six effort and pain requests reuse one damage recording. Other shared sounds hide missing identities for rope, steel, tail braking, gates, portals, springs, manuals, crumbling platforms and breakable scenery. The physical surface of the contact matters. A steel rail over a wood deck still needs steel.
* **12 bays have shoe or texture leads. No bay has a complete independent set.** Rubber needs a real mat and sole. Cloud needs designed airy, cushioned contacts. Distinguish the material of a rail or ledge from the ground. Capture only actions that can occur on the surface.

## Acquisition order

| Who | Work to do | Acceptance test |
| --- | --- | --- |
| Editor, first | Clear source evidence for RAIL, POP, DECK, PLANK, CON, TIM, BOX and SWISH. Retrieve the original files where a mirror used a preview. | A/B against the control at matched perceived loudness. Keep the old timing, grip attack and release. Check for room tails, background speech, clipping and false contacts. |
| Owner, shoes and body | Record the same shoes on dry concrete and planks first. Aim for at least three independent walking and three running contacts per surface, alternating sides. Get two palms and light and heavy landings. Extend only after the pilot. Record cloth slides, get-up, hand-on-ledge, rope tension, loose chain and body hits. | At steady speed the first audible plant must coincide with the visible sole. Retest backing up, turns, crouch, jumps and a fast material change. Re-measure trims for each new take. |
| Owner or field recordist, board | Separate shoe push, grip pivot and set-down performances. Get six of each for the existing pools. Record clean coasts without pushes, joint clicks, tail drag, wall contact, sustained truck-on-steel, concrete coping and deck slides. Capture starts, steady sections and releases separately. | Listen to three consecutive loop passes and speed changes without regular bumps, accelerating by itself or a seam click. TRUCK and COPING are short passes. A sustained grind is still missing. |
| Owner, water and props | Record paired arm pulls, wake, full entry and exit, loaded bridge steps and landing, an intact crate breaking twice, actual spring return and stone impacts. Obtain separate wet and dry performances. | Test stops 15, 21, 24 and 25. Distinguish a splash from a death plop. Preserve the bridge's alternating strikes. |
| Composer and performer or specialist audio tool | Create original fruit, crystal, life, power gain and loss, SPECIAL, transition, spring, cloud and failure identities. Direct three efforts, three hurt reactions and a distinct death cry. Commission a looping invincibility cue and ending. | No imitation of the old melodies, character voices or syllables. Deliver stems, usage rights, prompt or session records, dated terms, voice permission where applicable, and exact output hashes. |
| Buy only after the pilot | Seek a multitrack skate library for missing grind beds, long coasts, wallrides and transitions. If live water or specialty materials remain weak, license a dedicated foley session. [A Sound Effect](https://www.asoundeffect.com/) and [Pro Sound Effects](https://www.prosoundeffects.com/) are procurement leads. Confirm availability, price and terms directly. | Require commercial interactive, trailer and platform rights. Check whether raw files may live in a public repository or be served as loose web assets. If restricted, keep masters private and agree on an allowed distribution method before purchase. |

Record dry 48 kHz / 24-bit WAV where feasible, with room tone and headroom. Capture a close mic and a more distant perspective separately. Map takes to the actual actions and surfaces. Use a DAW for cuts and seams, or a specialist tool such as [ElevenLabs Sound Effects](https://elevenlabs.io/sound-effects) for genuinely new performances. Check the [applicable terms](https://elevenlabs.io/terms-of-use) and generation plan at the time. Do not upload franchise samples as prompts. Filtering, changing playback speed or re-pitching the same file cannot supply another surface. No candidate in this pass was generated from a game sample.

## The friend's voice in Shore Thing

| | |
| --- | --- |
| Voice | ElevenLabs “Jerry B - California Surfer Dude”, voice ID `rHWSYoq8UlV0YIBKMryp`, model Eleven v4 |
| Words | [`src/coach/shore-thing-lines.ts`](../src/coach/shore-thing-lines.ts). A line that names a button is recorded once for each kind of controls |
| Files | `public/voice/shore-thing/`, mono AAC, each line brought to −16 LUFS |
| Origin | [NOTICE.txt](../public/voice/shore-thing/NOTICE.txt) |

1. Change the line, then run `node tools/coach-voice.mjs --script`. It prints what has to be recorded, as names and the words the voice is given.
2. Generate each of them in ElevenLabs and save it as `<name>.mp3` in a folder outside the repository. The words in square brackets at the start direct the performance: `[relaxed, upbeat]` for what to do, `[happy, excited]` for a cheer, `[warm, encouraging]` for a correction.
3. Listen for the button names. The button A is written `“A”`, or it is read as an article. Take a line again if it sounds sarcastic or bored: he means what he says.
4. Run `node tools/coach-voice.mjs --take <folder>`. It trims, levels and encodes the takes, writes their lengths for the captions and updates the register.

`npm run check:shore-thing` fails if a line has no recording of its present words. He speaks English everywhere. The captions of the other languages are in `src/coach/captions/shore-thing/` and change with the line.

## Evidence and maintenance

The search used public GitHub repository trees, artist pack notices, release files and downstream credits. Direct access to Freesound, OpenGameArt, Kenney, Pixabay and Sonniss was unavailable from this workspace. The original links in the table are follow-up sources. They have not been independently reverified on those sites. No paid service, account creation, model training or audio generation was used.

* **19 pack licenses** are supported by included creator notices, including [Kenney](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/f2b6264f9ab89fabc266914c3654685d68c5a39b/kenney_impactsounds/License.txt) and [Ben Burnes](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds/blob/f2b6264f9ab89fabc266914c3654685d68c5a39b/Micro%20Pack%20-%20Organic%20Wooshes/_README.txt). Keep the notice and hash.
* **74 per-file credits** identify recordings and licenses in downstream projects. **16 pack listings** have weaker or collection-level evidence. Verify the canonical page, uploader, exact source and permission for the supplied edit. If a cut's license is unclear, take a fresh cut from the cleared original. A repo license does not substitute for audio evidence.
* **106 listed CC0 1.0 and 3 CC BY 3.0 candidates**. For [InspectorJ's ice recording](https://freesound.org/s/416967/), keep the author, source, [Luanti edit record](https://github.com/luanti-org/minetest_game/blob/9e895af6e9feb98332fa1a778001442f5669bc20/mods/default/README.md), [license](https://creativecommons.org/licenses/by/3.0/) and modifications. Preserve provenance even under [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
* The 37 [Every Skater cuts](https://github.com/baynk/every-skater/blob/7542863243f80025469e328afd8a5f8ae8a54058/game/audio/sfx_manifest.json) come from 26 credited recordings. The release [asset archive](https://github.com/baynk/every-skater/releases/tag/v1.0.0) has SHA-256 `1e78e117422ecdd9bc4c3f67ad2789c6f3eaa1d0a644173fe72719275cbb1d0f`. The URL fragment in the table gives the path inside the tar. Its manifest identifies the source span, loop and whether the cut used a preview or a lossless [FSD50K](https://doi.org/10.5281/zenodo.4060432) recording. Retain the dataset attribution where applicable (Fonseca, Favory, Pons, Font and Serra, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Check each underlying clip separately.
* Rejected leads include a controller project [crediting THPS3 samples](https://github.com/kirbycope/godot-3d-player-controller/blob/HEAD/credits.md), pitch-derived variants, synthetic skateboard packs, bike sounds used as skateboard substitutes, and files without a usable audio grant.

For a change, update the affected records, source URLs, permissions, SHA-256, dependency links, routing decisions and listening notes together. Keep dated proof of the original terms and any required credits. Keep private contracts and restricted masters outside the repository. Use [the listening guide](PLAYER_FOLEY.md) to validate replacements before changing the approved baseline. The historical rollback receipt should never be refreshed merely to silence a failed check.

Run `node tools/player-foley/coverage.mjs` then `python3 tools/player-foley/check-rights.py`. The second command checks the indexed files, route outputs, park slice timings and cross-references. Add `--samples /path/to/Samples` to verify a local review pack. These checks cannot establish ownership, prove a negative about embedded data, or approve a sound by ear.
