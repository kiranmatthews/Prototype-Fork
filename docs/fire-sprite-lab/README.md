# Fire Sprite Lab / Ember Court

Open **Labs → Fire Sprite Lab**, or use `/?playtest&level=ember-court`. This now opens **Ember Court · Fire Lab** in the normal Bone Man game. The old lab URL redirects into that level; there is no separate movement controller on the published route.

Run, jump, double jump, spin and use the board with the normal game controls. The existing character, movement tuning, camera, input, checkpoint/respawn and finish systems own gameplay. A broad courtyard and low side terraces give room to move around torches, the basin, altar, ritual circle, trap, lantern, offering bowl and hearth. An open entrance, tall temple archway and roofless sanctuary keep the game camera clear. The lab omits the automatic time-trial pickup so exploring cannot accidentally start a timed run. This is an inspection arena, not a campaign challenge or crate collection course.

Press **M** to show/hide the ordinary debug tabs. **LOOK** controls Unity bloom/color treatment, **CRT** controls the display effect, and **RENDER** controls resolution (including MAX/native). **TUNER**, **SPIN**, **BOARD** and **TEXT** remain available. The normal game pause menu also offers **Show Debug Menus**. Existing saved effects settings apply.

## How the live fire works

[Ember Court](../../src/levels/ember-court.ts) owns the gameplay geometry. [The court presentation](../../src/fire-lab/game-court.ts) places the eight studies and seven extra torches. Each fire starts immediately and needs no video, flame textures or network requests.

[The burners](../../src/fire-lab/procedural-fire.ts) run 38 plumes. The basin has one shared volume with eleven inlets. Each of the ten cups in the ring has its own wick. The altar and rose hearth use wider, steadier flames. The jet expands as it leaves the nozzle and curves up under buoyancy. Five rising strands twist around the offering bowl.

### Gas motion and emission

[The solver](../../src/fire-lab/plume.ts) tracks 132 parcels of gas per plume. The units are local burner lengths and seconds. Every 50 ms a wick releases a fuel-rich centre and five samples of the surrounding shear layer. In the basin, the eleven coal inlets fire on staggered ticks, with shorter burn times at the outer coals.

- The buoyant part of the rising speed follows `u² = u₀² + 2ay`. Ambient air is drawn inward in proportion to the resulting velocity gradient. Two scales of vortices travel up the boundary. Each contributes a regularised Biot–Savart velocity with a spreading core. Faster gas overtakes these rolls and folds over.
- Near the coals, fine eddies turn back towards the inlets. Above the point where the basin flames merge, the tips pull apart faster. The model adds `(10 max(0, y − 0.292))²` to the squared speed up to extinction. The transition height and strain rate are fitted to motion at different heights in the source, in local burner units.
- A wick's central stream initially feels about a quarter of the turbulent velocity. Higher up, the rolls penetrate to the centre. Fuel fluctuations balance out over three releases. This keeps the bright foot anchored when the outer sheets tear away.
- A second-order Adams–Bashforth step advances positions at 60 Hz. The renderer evaluates the fractional step at the requested level time. Releases and vortices are keyed by index. A seek or restart only needs the last 1.1 seconds of motion, or 0.6 seconds for the basin.
- Each parcel heats up and cools down with the impulse response of successive mixing, burning and cooling stages. For age divided by time to peak, `s`, the normalised response is `(s exp(1 − s))²`. Gas from solid coals has an extra heating stage. Fuel exhaustion and entrainment thin the tips.

This is a reduced model for animation. The burner prescribes the flow, including vortex shedding. It does not solve pressure, detailed combustion chemistry or airflow around the player.

### Drawing the volume

Each parcel stretches along its trajectory while conserving volume. [The shader](../../src/fire-lab/flame-shader.ts) integrates these ellipsoids along the viewing ray. A compact radial kernel `max(0, 1 − r²)^(5/2)` has a closed-form line integral. This gives a continuous projected density, energy, mean depth and depth variance without fixed slices. Four bands of fine eddies wrinkle the gas below the parcel scale. Only current parcel parameters, bounds, phases and colours go to the GPU.

At closest approach in the ellipsoid's coordinates, let `w = max(0, 1 − distance²)`. Integrating the kernel gives a column proportional to `w³` times the stretch along the ray. The variance about the chord centre is the squared half-length of the chord divided by eight. The shader adds these contributions before shading, so overlapping parcels form continuous tongues. For optical depth `τ`, the mean transmission of a uniformly emitting column is `(1 − exp(−τ)) / τ`. This limits the brightness of thick folds.

Two depth tests per ray, at the mean plus and minus one standard deviation, let a bowl rim, log or character pass through the fire. The depths approximate the distribution of gas. Each contributes `1 − sqrt(1 − C)` for premultiplied colour `C`, so screen blending the two gives the original colour.

### Colour inside the flames

The plume sets coverage and depth before the shader paints the gas. Each burner uses the fringe, body and core colours of the first procedural study. For the torch and basin these are red, orange and ivory. The colours blend continuously in linear light. The burner’s `grade` controls the temperature range and brightness of this paint independently of the heat and light cast into the court.

Five bands of warped waves fold the colours together. Their vertical coordinate measures travel time in the local flow, including along the horizontal jet. The same change in travel time covers more distance higher up the plume, so the folds stretch as the gas accelerates. The CPU wraps each wave phase before sending it to the GPU to preserve fine motion after long play sessions.

Where two tongues cross, a colour sample at the mean depth alone can jump between them, drawing thin stripes. Instead, the shader evaluates the folds at three fixed offsets along the ray around its closest approach to the plume. The mean and spread of gas depth control the weights of those samples. Column density and heat set the underlying colour at each point. A cooler layer tints the brightest folds towards the body colour. This takes place in the existing draw, with no extra texture or render target.

The existing heat pass refracts the scenery before the gas and sparks are drawn. Integrated emission modulates the six permanent lights and two nearby lights. The latter fade out before switching between the lantern, hearth and perimeter torches. Heat at the base of the flames lights the [cracks in the coals](../../src/fire-lab/coal-glow.ts) in both bowls, the altar and the hearth. The cracks stay anchored to the underlying geometry as the gas moves.

### Torches in a level

A level with `gasTorches: true` burns its `torch` components and lit movers with the golden torch of the lab. [`src/torchFire.ts`](../../src/torchFire.ts) simulates five plumes and draws every torch from one of them, turned its own way, in a few instanced draws. The same shader, compiled with `SHARED`, reads each torch's placement and lean, dims it with its burn and sinks it into the level's fog. A flame trails behind a moving deck. These torches send up no smoke. A level's nearest torches share a small set of lights, each of which fades out before it goes to another fire.

The lab's screen blend adds whatever lies behind the gas, which suits a wall in firelight. In a level the flame covers what is behind it instead, so it keeps its colour before a bright blue rock. [Torchlight Trouble](../TORCHLIGHT_TROUBLE.md#the-fire) is the first course to use it. `node tools/test-torch-fire.mjs` (part of `npm run check:flame-heat`) checks the placement, lean, burn and sharing.

### Checking a change

Run `npm run check:flame-heat` for the shader material, alignment, replay and refraction checks. Run `npm run build` and `npm run check:release`. With the build running under `npm run preview`, run `node tools/test-ember-court-browser.mjs http://127.0.0.1:4173/` with Playwright and Chromium available. This test enters from the debug level picker and checks motion, native heat, input and the absence of flame sheet requests.

For a visual check, walk around the basin to see the changing overlap of the flames with the bowl. Look across the jet at the masonry for heat shimmer. Stand beside the rose hearth to see the light on the character and logs. Pause and resume to check continuity.

### Comparing motion with the source material

With `npm run dev` running, use `node tools/fire-sprite-lab/measure-flow.mjs http://127.0.0.1:5173/`. This optional Chromium check is the only step here that loads the archived sheets. It renders both materials at the same scale and playback cadence, with no lighting or post effects. For the broad source, it isolates the middle burner of the altar and applies the torch's spectrum and grade. It also checks that turning gas brightness down to zero preserves the alpha channel pixel for pixel, then draws an opaque wall behind, through and in front of the simulated gas. Three views of the bare hearth check for flicker where the glowing cracks meet the coal surface.

One burner length is 256 pixels at the fuel source. Area is in squared burner lengths. Height is the median position of the highest row at least four pixels wide. In 8-bit sRGB over black, the silhouette includes pixels with red above 115. The hot region and core are the fractions of the silhouette with green above 148 and 218 respectively.

Turnover is the total number of pixels changing silhouette membership divided by the total union across consecutive frame pairs. Variation measures the standard deviation of the hot pixel count. Flicker measures the root mean square of its frame-to-frame change. Both are expressed as fractions of the mean hot pixel count. These checks help separate a slow change in the size of a bright patch from the quick movement of its edge.

**Rise** tracks the apparent upward motion of bright features in burner lengths per second. The test sums `0.4R + 0.6G` across groups of four adjacent columns and subtracts each location’s average over time. Between 15% and 55% of the burner length it finds the vertical shift that best aligns these fluctuations across consecutive frames, interpolating the peak to subpixel precision. **Coherence** is the normalised correlation at that peak. A value near one means the pattern is carried almost intact to the next frame. Both measures describe the rendered light. The individual gas parcels have a range of velocities.

The motion check flags downward or absent motion and compares area, typical height and turnover with V5. The respective tolerances are 8%, 10% and three percentage points. Review the rise, coherence and flicker values alongside the animated result. An outline can move quickly while the bright centre barely moves.

The colour targets come from the first procedural pass (`b904b63e3`) sampled at the same times. Its hot region and core covered 31.6% and 11.2% of the torch, and 33.9% and 9.4% of the basin. Allow three percentage points for the hot region and 2.5 for the core. The isolated broad inlet uses the torch targets. To catch banding, `peakShade` measures the share of the silhouette at the most common green value. It should stay under 5%.

The December 26 comparison sampled the middle of each frame for one complete V5 cycle per source and at least four seconds of live motion. Values are rounded from Chromium with software WebGL2. The samples measure appearance and motion, independent of rendering throughput.

| Burner | Source | Frames | Hz | Area | Height | Hot region | Core |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Torch | V5 | 64 | 48 | 0.1619 | 0.7305 | 25.68% | 16.01% |
| Torch | Simulation | 192 | 48 | 0.1611 | 0.7188 | 31.85% | 10.88% |
| Broad | V5 | 64 | 48 | 0.2076 | 0.8438 | 22.02% | 14.48% |
| Broad | Simulation | 192 | 48 | 0.2039 | 0.8633 | 29.31% | 11.52% |
| Basin | V5 | 200 | 30 | 0.1122 | 0.4961 | 21.47% | 0.44% |
| Basin | Simulation | 200 | 30 | 0.1101 | 0.4961 | 32.88% | 10.38% |

| Burner | Source | Turnover | Variation | Flicker | Rise | Coherence |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Torch | V5 | 13.53% | 5.49% | 2.50% | 0.7741 | 0.9679 |
| Torch | Simulation | 13.00% | 16.33% | 2.81% | 0.8620 | 0.9860 |
| Broad | V5 | 11.53% | 10.96% | 4.00% | 0.9037 | 0.9714 |
| Broad | Simulation | 10.87% | 18.19% | 2.30% | 0.9321 | 0.9896 |
| Basin | V5 | 23.89% | 13.85% | 9.20% | 0.4938 | 0.5457 |
| Basin | Simulation | 25.07% | 16.55% | 6.36% | 0.4376 | 0.6681 |

In these samples the mean flame areas differ from V5 by less than 2%. The torch and basin are within 1.1 percentage points of the first procedural pass for both the hot region and the core. The torch’s bright area swells and contracts more than in V5. The broad flame flickers less and the basin holds its shape a little longer as it rises. These measurements use a single viewing angle. The red threshold is sensitive to shading, so use the alpha channel to check for actual changes to the outline.

## Archived V5 source comparison

The old viewer and its assets remain available in the source checkout for comparisons. The published build omits `public/fire-sprites/`. The following notes describe that archived version.

V4's 144 independently generated cels were rejected for flickering and inconsistent repainting. Further tests using clean input frames still changed neighbouring contours and detail. The user explicitly authorized preserving the source sequence's motion and using imagegen for shared artwork instead of generating every cel independently.

Two supplied **64-frame** flipbooks from [Thomas Iché / Unity Labs](https://unity.com/blog/engine-platform/free-vfx-image-sequences-flipbooks), released under CC0, supply the existing torch, altar and other arrangements. The basin uses a separate **200-frame Small Camp Fire simulation from [JangaFX](https://jangafx.com/software/embergen/download/free-vdb-animations)**, also CC0. There are **328 unique source frames across three motions**. The Unity raw 480-frame exports have unsuitable end joins; their packaged 64-frame flipbooks remain in use. The JangaFX source includes a continuous 200-frame cycle.

Unity source pixels remain unchanged. The campfire volumes are projected into sprites with one fixed orthographic camera and a uniform scale, using only their flames channel. One native 1254×1254 built-in imagegen painting supplies six sampled colours, shared by every frame. The material maps source intensity through this fixed palette and alpha curve, keeping colour bands consistent throughout the motion. Screen compositing prevents overlapping flames from washing out to white. Hue transforms reuse this material across the collection.

The Unity cycles play at 48 fps (1⅓ seconds); the basin plays all 200 frames at 30 fps (6⅔ seconds), matching the cadence of its supplied preview. These are not claims about Crash 4's asset rate. Varied phases and rates separate the neighbouring flames. There is no time-varying procedural shape deformation, frame-by-frame exposure adjustment, imagegen inbetweening, optical flow or default crossfade.

### Native assets and arrangements

The supplied Flame02 sheet is 2048×1024, with 128×256 frames. Flame03 is 1024×512, with 64×128 frames. These are their native packaged resolutions; no upscaling or downscaling is performed. Enlarging them exposes the source's limited detail. Original TGAs, converted PNG sheets and individual native cells are retained under `art/fire-sprites/v5/source/`.

`pack-source-cycles.mjs` verifies the complete TGA-to-PNG conversion, then losslessly packs the unchanged sheets as WebP. It decodes the result and checks exact alpha and every visible RGB value. Each cycle uses one constant foot anchor, avoiding per-frame registration jitter. Every sprite retains its source aspect, including the basin. Its width is always height × source width / source height. World scale also scales the heat source. There are no distance-based substitutions.

The collection has 32 anchored body instances: 1 torch, 1 basin flame, 7 altar tongues, 10 ring flames, 2 outlet-rooted jet tongues, 1 spirit flame, 5 spiral flames and 5 hearth tongues. The courtyard adds 7 torches, for 39 instances. The miniature whole-flame particle emitter is removed. Small natural fragments inside the recorded source frames remain. The jet is rooted at its outlet instead of moving copies of a whole flame through space.

The temple basin uses one billboard of a genuinely broad campfire simulation. Interacting tongues emerge from the source’s broad fuel bed; no existing torch is widened, repeated, or given a flared mesh. The sprite is an ordinary four-vertex plane, and the same native aspect applies in the game and source review. The 512×512 orthographic renders retain one camera, origin and material throughout. Packing removes only a constant rectangle of transparent padding, without resampling or geometric changes. The original VDB archive is retained locally; all 200 rendered PNGs, source hashes, render recipe and archived atlas are retained in the repository. See [basin source notes](basin-source/README.md).

The shared `FlameHeatDistortion`, `writeTorchHeat`, heat attachment and Jak distortion implementations are unchanged. Their existing framebuffer refraction retains foreground depth protection. Game pause freezes fire and heat on the level clock. Fixed coloured lights illuminate the study contexts.

### Files and reproduction

- Native shared painting: `art/fire-sprites/v5/clean-pilot/120.png`.
- Exact built-in imagegen prompt: [clean-120.txt](v5/prompts/clean-120.txt).
- Selected/rejected imagegen records: [generation.json](v5/generation.json).
- Archived sheets, manifest, painting and attribution at `public/fire-sprites/v5/`.
- Unity source pixel audit: [native-audit.json](v5/native-audit.json).
- Basin source render/loop audit: [motion-audit.json](basin-source/motion-audit.json).
- Work, visual findings and validation: [WORK.md](v5/WORK.md).

With `sharp` available, or `SHARP_MODULE` pointing to its module entry:

```sh
node tools/fire-sprite-lab/pack-source-cycles.mjs
node tools/fire-sprite-lab/pack-basin-source.mjs
```

The local [basin source review](basin-source/review.html) compares the uncoloured projection with the archived game material and supports exact stepping across the 200-frame join. The earlier [motion comparison](v5/review.html) shows the user's torch recording beside rejected v4 and the actual v5 material, with normal/slow playback and exact frame stepping. The recording is a style and motion target; its phase does not match the new source. Reference footage and comparison captures stay in the ignored `v5/reference-media/` directory and are not shipped. The review page is a local authoring bench, not part of the published site.

Rejected v4 and superseded v2/v3 assets are retained under `art/fire-sprites/`, outside the published runtime. Historical provenance records retain their original path names. Source fidelity checks, frame counts and performance are technical evidence; they are not substitutes for visual motion review.
