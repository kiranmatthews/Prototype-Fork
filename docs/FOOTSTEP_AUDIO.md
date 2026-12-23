# Foot, hand and bridge contact timing

The player samples contacts once per rendered frame after interpolation. The collision, animation keys, stride length and simulation tick remain unchanged. See [Sound Check](PLAYER_FOLEY.md) for the listening procedure and [the source index](PLAYER_SOUND_MAP.md) for direct cues and aliases.

## Regular steps

1. `Player.updateFootstepAudio` measures both rendered outsole meshes against the current ground normal. Only grounded, eligible walking and running clips contribute. Sliding, bailing, board riding, ledge hangs, results, steep invalid normals and ineligible clips clear the pending foot observations.
2. Each side arms after a distinct lift. A downstroke can end at floor contact or at the local minimum of a floating stride. A fast full run can also trigger on the final decelerating sample when the foot is low, lower than its partner and already well down from its peak. The starter suite's run also bounces the whole body, about four times a second and on a clock of its own. Where the bounce turns upward under a leg still swinging down, the sole slows in the same way two frames or more before its low, so the leg must have slowed with the bounce taken off as well. The game's own scheme has no such bounce. The first rising sample remains a fallback. There is no independent footstep clock. At low frame rates the visual sample interval still limits precision.
3. Speed magnitude selects walk or run and controls gain. Every player and side has a separate debounce key. Pitch variation is small and independent of cadence. Extra landing, palm, slide and board-impact layers must never create a second running step. Idle, paused clips and frozen feet do not keep ticking.
4. `contactMaterial` resolves wet feet, cloud decks, crates, sticky mud, sand, ice, trampoline rim or net, then painted, collision and surface metadata. Concrete is the default. Raised obstacles over shallow water stay dry. A material name expresses what was contacted, even where the original samples are shared.

| Original ID | File | Source start | Approximate time from playback to 10% of channel peak |
| --- | --- | ---: | ---: |
| `footstep1` | `foot-step.wav` | 8.17 ms | 1.04 ms |
| `footstep2` | `foot-step-2.wav` | 10.25 ms | 1.07 ms |
| `footstep3` | `foot-step-3.wav` | 0 ms | 0.05 ms |

Offsets are seconds into the decoded source, immediately before the attack. They apply at playback, including original uses of these IDs outside locomotion. Source files are unchanged. Measurements are from Chromium's decoded first channel at normal speed. Audio output buffers, wireless devices and display latency add their own delay. No automatic device compensation is applied.

## Exceptions

- **Swinging bridge** uses the actual moving board collider. `ropeBridgeContacts` takes ownership of a step and dispatches `bridgeStepLeft` or `bridgeStepRight`. A physical landing loads the deck and can play `bridgeLand`. A regular plank floor or a hinged spin bridge does not inherit these contacts.
- **Ice** uses the end of each sliding stroke along the direction of travel. **Sticky ground** retains ordinary shoe lift and contact.
- **Crawling and swimming** compare the wrists along the support normal or world up. Switching motion clears the hand detector. The events remain visible as planned and silent until recorded.
- **Vaults, clamber, tightrope, wall kicks, jumps and map travel** have explicit animation beats or game events. Their original individual sounds remain. These should be checked separately from the steady walk/run test.

## Regression checks

`node tools/test-footstep-audio.mjs` checks 20 motion cases and planted jitter, invalid poses, pauses and teleport resets. Three of the cases run for 29 strides at full speed, which takes the body's bounce through every meeting with the stride. The cases play the starter suite, not the [scheme the game ships with](D_ANIMATION_AUDIT.md), so they say nothing about the timing of that run. The steady-stride test inspects the pose before, during and after the callback, allowing contact at the floor, the observed low point or its first subsequent rendered sample. Changing animation playback speed must move the contact cadence with it.

`node tools/player-foley/browser.mjs` measures decoded attack times and rejects negative or 3 ms and longer remaining lead-ins. `node tools/player-foley/game.mjs` compares the actual buffer start and offset with the rendered callback frame. `node tools/player-foley/course.mjs` takes the suspended deck, verifies both sides and one landing, and rejects simultaneous ordinary shoe cues on that deck.

For a listening check, capture the character side-on with both feet visible and game sound on the same recording. Compare heel or sole contact against the first transient, frame by frame. Include 30 and 60 Hz, diagonal and backwards travel, an abrupt stop, a change of surface and the hanging deck. Report device, display rate and any consistent offset separately from missing or doubled steps.
