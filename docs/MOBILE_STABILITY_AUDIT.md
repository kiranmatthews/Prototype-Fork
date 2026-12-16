# Mobile stability audit — 21 September 2026

This pass audited automatic offline installation/update, cache misses, image
residency, decoder concurrency/lifetime, level retirement, repeated results,
audio, and gameplay CPU work. CRT, resolution and filter ablations were excluded.
The desktop browser tests exercise touch layouts and WebKit; they cannot identify
an OS kill on a physical iPhone/iPad or establish that device's crash rate.

## Findings and changes

### Font images were a large allocation outside the game's resolution settings

Both font palettes eagerly retained three 2048 × 4046 PNGs each. Their decoded
RGBA source pixels total **189.66 MiB** before canvas intermediates, GPU copies,
scenery, character assets or offline work. Compressed download sizes obscure this.

The runtime now chooses one source set from the physical viewport's short edge,
independently of graphics settings. Phone-sized displays (up to 1440 physical
pixels) use cap-128 atlases; displays up to 2048 use cap-256; larger displays use
the unchanged cap-512 masters. A 3840 × 2160 TV receives the masters, as does a
1920 × 1080 viewport at DPR 2. Rotating a display preserves its tier. Resizing
across tiers loads and publishes a complete replacement set and updates SVG and
Canvas sources together.

| Source set | Decoded RGBA budget, six images |
| --- | ---: |
| Previous, every device / current 4K | 189.66 MiB |
| Current phone | 11.86 MiB |
| Current iPad (1024 × 1366, DPR 2) | 47.41 MiB |

All original PNGs and layout/kerning metrics remain unchanged. Derived PNGs use
premultiplied-alpha Lanczos resampling; only source sampling coordinates scale.
`tools/roo-type/build-runtime-atlases.py` reproduces them with Pillow. Images load
serially, and each painter's label cache has a byte budget (4 MiB on smaller
displays, 16 MiB at full size), in addition to its 32-entry limit. Browser checks
confirm phones request no master PNGs, iPads choose 256, and 4K chooses 512.
These figures describe decoded source pixels, not a claim about total OS RSS.

### Whole-release saving was still competing with play

Waiting for startup before calling `register()` did not isolate installation:
browsers also check worker updates on navigation. A complete release was still
downloaded, hashed, and copied through Cache Storage while a live game could be
using most of a mobile process's available memory. The previous serial download
fix bounded individual files, but not this overlap.

Home now offers **Save Offline**. It replaces the game with a small standalone
HTML screen containing no game bundle, canvas, WebGL context or decoded game
art. The game only reads existing offline status. The worker refuses full
installation unless a save screen is present and no other game window is open.
It checks again before each file, stopping at the next boundary if play begins.
Automatic update attempts cannot allocate a release cache alongside gameplay.

The complete versioned cache, hash validation, interrupted-save reuse, original
saves/settings, atomic activation and byte-range audio support remain. Online
runtime misses now go directly through ordinary HTTP: neither a full Cache
Storage quota nor a Cache API exception can prevent an online asset loading.
They do not enter the installer buffer/hash/write queue. The complete offline
pack is approximately 213.7 MiB on disk, including every font tier for offline
use on a different display; disk storage is distinct from decoded image memory.

Existing old cache-first workers can still serve old game code. Use
`update-game.html` once to adopt this release; it preserves saved games, custom
levels and settings. Then use Save Offline if an offline copy is wanted. Merely
reloading an old controlled game is not a reliable update mechanism.

Reference: [MDN service-worker lifecycle](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers).
The diagnosis of overlap comes from this repository's worker and startup code,
not from assuming a universal Safari memory limit.

### Duplicate decoder pools retained idle WebAssembly heaps

Jungle/Treehouse and Carlisle each constructed a KTX2 loader with two workers.
Three r166 explicitly warns about multiple active loaders. Both families now
share one loader with one worker, and its worker pool is terminated after five
seconds with no jobs. The loader's source URL/creator remains valid for later
loads. Busy and queued jobs prevent retirement; failed jobs release ownership.

Actual browser worker instrumentation observed a peak of one and zero idle
workers after every tested level, including returns to compressed Treehouse and
Carlisle assets. GPU compression, source textures and scenery fidelity remain.

### Idle ropes repeatedly rebuilt geometry and grind paths

Sky Bridge rewrote every braided rope vertex, recomputed bounds and rebuilt rail
segments every fixed tick, even with every rope at rest. A CPU profile attributed
about 1.47 seconds of a five-second sample to `BraidedRope.update`, plus rail
sampling and bounds work. The old level update averaged approximately 5.95–6.01
ms per tick on this desktop; the new production route measured 0.03–0.05 ms.
These are desktop timings, not an iPhone FPS prediction.

Idle ropes now reuse their existing buffers/path. Occupied sag, recovery's final
rest tick, breaking, collision disablement and restring still update normally.
Behavioral tests exercise all those transitions. No physics/tuning changed.

### Audio requests and graph nodes needed explicit lifetime boundaries

Startup now fetches/decodes two sounds at a time instead of every sound together.
Finished one-shots and stopped loops disconnect both source and gain. WebKit
caught queued requests continuing in the detached game document after navigating
to the offline saver; `pagehide` now cancels the queue and suspends audio.
Back/forward restoration loads missing sounds while retaining completed buffers.
The offline navigation also waits for already-requested scenery/image jobs to
settle before detaching their document. It never waits on Safari's gesture-gated
audio suspension promise and never starts bulk saving while those jobs finish.
Tests cover the concurrency bound, cancellation, restored loading, loop behavior,
full-length one-shots and disconnection.

### Milk props do not justify an art rollback

Cartons share their body/gable geometries and one 512² print texture. Milk drops
share geometry and morph buffers; only weights/orientation change per object.
The Treehouse desktop baseline spent about 0.25 ms per tick in the entire level
update and about 0.02 ms in the player's fruit update. Jungle's complete level
update was about 0.12 ms in the same initial profile. These costs do not explain
the widespread reloads. The milk art stays; idle drops now skip an unnecessary
parent-world-quaternion lookup when their velocity cannot affect orientation.

The bottle HUD has 101 × 256² CPU images (25.25 MiB) and one GPU texture per HUD,
not 101 GPU textures. Its source image pool is finite and shared. The balance
art is approximately 7 MiB. These were audited and retained; font residency was
the much larger avoidable allocation.

## Validation and limits

- Build: complete TypeScript check plus Vite production build, both in the shared
  workspace and an isolated release copy excluding unrelated local character work.
- Focused checks: offline installation/update/resume/hash/quota/ranges; foreground
  Cache API failure; prevention of installation beside a game; interruption when
  a game opens; font dimensions/glyph bounds/tier budgets; decoder busy/idle/error
  restart; audio lifetime; idle/sag/break/restring ropes; milk/carton contact and
  shading; asset retirement; graphics memory; loading gates; level transactions;
  Treehouse traversal/stairs/pits/checkpoints/finish; map locomotion; `check:levels`
  pipeline. The full suite was not run.
- Chrome production browser: initial lite traversal/movement/checkpoint, then 12
  real full-render transitions through Treehouse, Jungle, Cup, Sky, Carlisle and
  map, including four Treehouse result presentations. No page/console errors or
  context loss. After the first visits, three consecutive Sky returns each held
  **159 geometries / 62 textures**; Treehouse held **150 / 90**. Sky array-buffer
  backing storage remained approximately **23.33 MiB** on these returns. Counts
  after the first visit include lazily initialized presentation/reward resources;
  comparing a cold scene against a warmed scene is not a leak test.
- Phone source selection and dynamic changes pass; iPad and 4K menu screenshots
  were inspected. Menu actions remain in bounds. Display profiles simulate size
  and touch; they are not real device hardware.
- Chrome offline browser: full save in the lightweight screen, durable-profile
  browser restart with the HTTP origin stopped, uncached browser HTTP path,
  unvisited levels, movement, checkpoints, saved data, range audio and final full
  rendering pass; no console or asset errors.
- WebKit 26.5 with the iPhone 13 browser profile passes the same complete offline
  save, durable cold restart against a stopped origin, unvisited-level traversal,
  movement/checkpoints/save preservation, range audio and final full-render pass,
  with no console or asset errors after the navigation cleanup fixes.

Reproduction: `tools/test-mobile-stability-browser.mjs <production-preview-url>`
and `tools/test-offline-browser.mjs` (set `OFFLINE_BROWSER=webkit` for WebKit).
`PLAYWRIGHT_MODULE` can identify an installed Playwright module. Diagnostics are
available through `window.__game.getFontDiagnostics()` and
`window.__game.getSceneryDecoderDiagnostics()` alongside the existing renderer,
loading and context-recovery diagnostics.

A physical-device retest is still necessary. Without an iOS crash/jetsam log,
this audit supports specific allocation and CPU fixes, not a claim that every
reported restart had one proven cause.

## Follow-up, 16 December 2026: decoded model pictures are freed after upload

GLTFLoader decodes every picture in a model to four bytes a pixel and keeps that
copy for the life of the texture, although the graphics chip has its own from
the first frame the texture is drawn. That was 170 MiB of page memory on the
world map and 500 MiB in Drowned Crown.

`src/decodedImageRelease.ts` frees those copies. After a texture's first upload
it loads an `<img>` from the same file, makes that the texture's picture and
closes the decoded copy. An `<img>` that is never drawn holds only the file's
bytes, and Three can still upload from it: after a graphics reset, or for a
clone with its own sampling, the browser decodes the picture again when the
texture is next sent. `src/main.ts` imports the module first, so that it is
watching before any other module creates a texture.

Only pictures decoded the way GLTFLoader decodes them are released: straight
alpha, no colour conversion, not flipped or resized. A picture keeps its decoded
copy when a texture using it sets `flipY` or `premultiplyAlpha`, when two
texture sources hold it, or when its replacement fails to load. Pictures the
game decodes itself in another way are left alone, such as the four Blockworks
mattes in Codex Lab.

Page memory once each scene had settled, as a Pixel 7 in Chromium against a
local copy of the release (MiB):

| Scene | Pictures freed | Without | With | Graphics process |
|---|---|---|---|---|
| World map | 187 (170 MiB) | 1,013 | 844 | 792 and 789 |
| Drowned Crown | 63 (500 MiB) | 1,359 | 863 | 1,184 both |
| Codex Lab | 11 (92 MiB) | 1,350 | 1,261 | 844 both |

Leaving and returning (Drowned Crown, world map, Drowned Crown, Codex Lab,
Drowned Crown, world map, Drowned Crown) raised no page errors or texture
warnings with or without the release. A level's models are decoded afresh on
each return, so no released picture had to be decoded again. Page memory in
Drowned Crown on the three returns was 1,009, 1,004 and 996 MiB with the release
and 1,513, 1,558 and 1,559 MiB without it: the world map's pictures also stay
freed while a level is played. Graphics-process memory rose the same way in
both runs, from 1,183 MiB on the first visit to 1,411 MiB on the fourth, so that
growth predates this change and remains to be looked at.

Limits:

- The peak while a level loads is unchanged (1,841 MiB in Drowned Crown either
  way). A copy is freed after its upload, and uploads happen as loading ends.
- A picture that has not been drawn stays decoded until it is. The world map
  built behind the title keeps its decoded pictures until the map is shown.
- After a graphics reset the browser decodes each released picture again on the
  main thread as it is redrawn, so the first frames after a reset take longer.
- Checked in Chromium only. WebKit was not available for this pass and no
  physical phone was tested.

`?keepimages` in the address turns the release off, for comparing memory.
`window.__game.getDecodedImageDiagnostics()` reports `tracked`, `released`,
`releasedBytes`, `kept`, `pending` and `redecoded`, and every presentation-stage
entry in `stability-report.html` carries `released`, megabytes, `kept` and
`redecoded` as `images`.

`node tools/test-decoded-image-release.mjs` covers the rules against Three's
real texture classes and is part of `npm run check:renderer`.
`node tools/test-decoded-image-release-browser.mjs <base URL> <level id>` loads
a level, compares every released picture's re-upload with its first upload byte
for byte, resets the graphics context, compares again and requires a clean
console. It passes on the release build for `drowned-crown`, `warproom`,
`codex-lab` and `shopify-beach`.

## Follow-up, 16 December 2026: graphics memory after leaving a level

The previous follow-up left one thing open: graphics-process memory rose on
each return to Drowned Crown, from 1,183 to 1,411 MiB over three returns. Most
of that was the game's, and it is now freed. What remains comes from the
software renderer the test browser uses.

How it was measured: the release build served locally, and headless Chromium
as a Pixel 7 in landscape at its full resolution. That browser draws with
SwiftShader (ANGLE on Vulkan, in software). The route was the earlier one
(Drowned Crown, world map, Drowned Crown, Codex Lab, Drowned Crown, world map,
Drowned Crown), with Codex Lab and Drowned Crown once more after the fix. Each
change goes through `gameFlow.transition` and `switchLevel`, as the menu does.
After each arrival the tool waits for loading and picture release to finish,
collects garbage and reads each browser process's proportional memory (PSS)
from `/proc`. An init script counts the page's live WebGL textures, buffers,
renderbuffers, framebuffers, programs and vertex arrays, and roughly what each
holds. It keeps none of them alive: the browser deletes a WebGL object the page
drops once it is garbage-collected. `tools/measure-level-return-memory.mjs`
does all of this.

Before the fix:

| Arrival | Graphics process | Live programs | Live textures | Vertex arrays |
| --- | ---: | ---: | ---: | ---: |
| Drowned Crown | 1,181 MiB | 174 | 149 (807 MiB) | 1,037 |
| World map | 930 MiB | 210 | 295 (482 MiB) | 1,376 |
| Drowned Crown | 1,258 MiB | 242 | 160 (833 MiB) | 1,136 |
| Codex Lab | 1,266 MiB | 284 | 160 (362 MiB) | 968 |
| Drowned Crown | 1,370 MiB | 301 | 164 (898 MiB) | 1,231 |
| World map | 1,047 MiB | 254 | 299 (546 MiB) | 1,439 |
| Drowned Crown | 1,393 MiB | 285 | 164 (898 MiB) | 1,199 |

Renderbuffers (2) and framebuffers (4) in Drowned Crown, and the buffer total
(about 2,990 buffers, 34 MiB), did not change between returns. Render targets,
shadow maps, post-processing and reflections were not growing. Two things were:

- **Shader programs.** Three keeps every program a material has compiled until
  the material is disposed. Materials that outlive a level (the rider's, the sky
  backdrop, the cloud puffs, the shared crates, fruit and enemies, the passes)
  compile another program wherever a level's fog, lights or shadows differ, and
  kept the old one. By its third visit Drowned Crown held 301 programs, and
  each brings vertex arrays of its own (1,231 by then).
- **Shared art of levels left behind.** Art several levels share is built once
  and kept for the session (`userData.shared`), so `Level.dispose` leaves it
  alone, and its copy on the graphics chip stayed too. After Codex Lab the
  riveted metal crate's three 2048-pixel pictures (21.3 MiB each) and its
  painted marks stayed resident in every later level: 64.7 MiB.

The world map's first visit also leaves the rider's skateboard pictures and a
few smaller ones (26 MiB) for the next map visit. They are held once, not per
visit, and were left alone. Three's `renderer.info.memory.geometries` climbs on
every return (617, 651, 664, 676), with or without the fix, but that count
overstates what is held. Some
level geometry is dropped without `dispose()`, so Three never subtracts it. The
browser deletes its buffers when they are garbage-collected (62 such buffers by
the end of the route), and the live buffer count does not grow.

The software renderer's own share was checked on a blank page in the same
browser. 24 mipmapped 2048-pixel textures took the graphics process from 53 to
596 MiB, and deleting them brought it back to 83 MiB, the same over three
rounds: SwiftShader gives texture memory back. Programs are different. The same
100 programs, compiled, drawn and deleted in each round, left the process
76, 85, 92, 98, 106, 115, 123, 131, 139, 145, 150, 152, 156, 159, 160 and
164 MiB after sixteen rounds. SwiftShader keeps about 0.08 MiB for every program
the page compiles, even an identical one already deleted, slowing to 0.01 to
0.04 MiB after about a thousand compiles. The page holds nothing for it.

**The fix.** `src/graphicsResidency.ts` sweeps once after each `switchLevel`,
when the new level has been drawn outside loading for at least 12 frames and
1.5 seconds:

- A material in use (in the scene now, or drawn since the change) keeps the
  program it is on, every program drawn since the change and any compiled since
  it, such as the loading warm-up's. Its other programs are released as Three's
  own `releaseProgram` releases them. A program no material holds any more is
  deleted, eight per frame.
- A material that was in the scene at the change and is gone from it now, and
  was not drawn since, gives up all its programs. Its next draw compiles again.
- Such a material's shared textures lose their copy on the chip. A texture is
  kept if something in use refers to it, if it was bound since the change (the
  warm-up's uploads count) or if it cannot be uploaded again (a closed picture,
  a render target, a video). The texture gets the `dispose` event a graphics
  reset uses, marked `graphicsReset`: Three frees its copy, and the game keeps
  the texture and its picture. On a return the loading warm-up uploads it again
  before the level is shown.

The sweep takes about 2 ms of each frame until it is done, so its work is
spread over several frames instead of costing one frame. Anything drawn or bound
before it ends counts as in use. A transition or another level change finishes
it at once, behind the loading screen. A graphics reset part-way stops it, and
the lost context's programs are not deleted. If the sweep ever fails, it turns
itself off, says so once in the console, and the game carries on.

After the fix, same route:

| Arrival | Graphics process | Live programs | Live textures | Vertex arrays | Sweep freed |
| --- | ---: | ---: | ---: | ---: | --- |
| Drowned Crown | 1,181 MiB | 174 | 149 (807 MiB) | 1,037 | |
| World map | 866 MiB | 140 | 286 (426 MiB) | 1,255 | 70 programs, 9 textures (55 MiB) |
| Drowned Crown | 1,251 MiB | 194 | 160 (833 MiB) | 1,049 | 47 programs |
| Codex Lab | 1,201 MiB | 152 | 158 (335 MiB) | 732 | 87 programs, 2 textures (27 MiB) |
| Drowned Crown | 1,291 MiB | 194 | 160 (833 MiB) | 1,049 | 58 programs, 4 textures (65 MiB) |
| World map | 903 MiB | 140 | 286 (426 MiB) | 1,254 | 72 programs, 9 textures (55 MiB) |
| Drowned Crown | 1,297 MiB | 194 | 160 (833 MiB) | 1,049 | 46 programs |
| Codex Lab | 1,221 MiB | 152 | 158 (335 MiB) | 732 | 87 programs, 2 textures (27 MiB) |
| Drowned Crown | 1,300 MiB | 194 | 160 (833 MiB) | 1,049 | 58 programs, 4 textures (65 MiB) |

The live WebGL objects no longer grow on returns: four times in Drowned Crown,
twice on the map and twice in Codex Lab. Programs, textures and their bytes,
renderbuffers and framebuffers were identical on each return. Buffers and
vertex arrays moved by at most four and one: Drowned Crown held 2,987 buffers on
its first return and 2,991 on the next three, all 34 MiB, and the map 1,255 then
1,254 vertex arrays. The graphics process in Drowned Crown read 1,251, 1,291,
1,297 and 1,300 MiB, against 1,258, 1,370 and 1,393 before. Most of that rise
came in the first round through Codex Lab (40 MiB); the next two rounds added 6
and 3 MiB. It is not the page's: its objects were the same each time. Between
two Drowned Crown visits the page compiled 289 to 312 programs, and the
blank-page check shows SwiftShader keeping memory for every program compiled,
less and less as compiles add up. A run of the earlier build that took the sweep
in one frame read 1,251, 1,290, 1,296 and 1,301 MiB. The console stayed clean.

Returning to Codex Lab after the sweep had dropped its crate art was also
checked on its own. Every metal crate picture and painted mark was back on the
chip when the transition ended, and read back byte for byte the same as on the
first visit. Checkpoint warps through the course raised no errors.

Limits:

- Returning costs compile work instead. On each return the long-lived
  materials compile their programs for the level again, during the loading
  warm-up: about 170 compiles on arriving in Drowned Crown instead of about 100.
  With a hardware GPU, Chrome's program cache usually makes a repeated compile
  cheap. In SwiftShader each one also adds the renderer's own memory above.
- A dropped picture is an `<img>` since the previous follow-up. Uploading it
  again decodes it on the main thread, behind the loading screen; the
  `redecoded` count reports it (7 over this route).
- A program first needed after the first moments in a level, such as an effect
  used later, compiles on first use, as it would on a first visit.
- The sweep's own work took 3 to 22 ms on this machine, where SwiftShader also
  draws on the processor, most of it checking materials: about 4,100 after
  Codex Lab. At about 2 ms a frame it was spread over 2 to 11 frames. Taken in
  one frame, as first built, it had cost up to 35 ms. Program deletions follow,
  eight per frame.
- Only `switchLevel` starts a sweep. Bonus rooms and editor rebuilds do not.
  A material that is never in the game scene and was not drawn since the change
  (another scene's, or a hidden HUD piece) is left alone.
- Checked in Chromium with SwiftShader only. No phone or hardware GPU was
  available for this pass.

`?keepgraphics` in the address turns the sweep off, for comparing memory.
`window.__game.getGraphicsResidencyDiagnostics()` reports `pending`, `sweeps`,
programs released and deleted, textures released and their bytes, and the last
sweep's counts, time and frames. A measurement should wait for `pending` to clear before
reading memory. In SwiftShader at a phone's full resolution a frame can take
seconds, so the sweep can end a minute or more after arrival.

`node tools/test-graphics-residency.mjs` covers the rules, and checks that the
Three internals they rely on are unchanged. It is part of
`npm run check:renderer` and fails for each of thirty-four deliberate faults.
`node tools/test-graphics-residency-browser.mjs <base URL>` runs a sweep on a
real WebGL context. It checks that the old program is deleted on the chip, that
a dropped texture leaves it and comes back with the same pixels, that no GL
error occurs and that the console stays clean.
`node tools/measure-level-return-memory.mjs <base URL> <route>` produces the
tables above. It needs Linux for `/proc`.
