# Jungle Ruins — modular Sunstone kit

Twenty-two textured Meshy models created from original references generated
with Codex’s built-in OpenAI image generation tool. The supplied game screenshots
guided the stylized art direction; their model and texture data is not included.

The temple is assembled from sixteen individual stone modules: bonded masonry,
separate column bases/shafts/capitals, carved lintels and accents, cornices,
roof wedges, corner hips, ridge stones, stair treads and paving slabs. There is
no whole-temple or facade GLB in the runtime. Gateways and temples are named
editor groups whose blocks can be picked and edited independently. The reusable
wall, platform, arch and pavilion palette entries expand into the same kit.

The walking path has a lighter sandy dirt centre that blends into grass at its
edges. The blend follows the curved terrain and rounded shoulders. Soil remains
visible on steep banks and between surviving paving patches. Simplified broadleaf plants, palms and ferns use a small number of
large leaves. A new canopy tree supplies the upper enclosure; foreground
plantings are spaced into larger clusters. Leaves and hanging vines sway in
wind, with matching shadow deformation and animated canopy shade.

| Meshy asset | Near triangles | Far triangles | Base colour |
| --- | ---: | ---: | --- |
| broadleaf | 1,324 | — | 512² JPEG |
| palm | 1,752 | — | 512² JPEG |
| fern | 1,718 | — | 512² JPEG |
| log | 1,655 | — | 1024² JPEG |
| thorns | 1,496 | — | 512² JPEG |
| cut stone block | 708 | 198 | 2048² KTX2 / 1024² JPEG fallback |
| worn stone block | 662 | 198 | 2048² KTX2 / 1024² JPEG fallback |
| fractured stone block | 940 | 282 | 2048² KTX2 / 1024² JPEG fallback |
| stone paving slab | 552 | 154 | 2048² KTX2 / 1024² JPEG fallback |
| column base | 1,139 | 341 | 2048² KTX2 / 1024² JPEG fallback |
| column shaft block | 662 | 264 | 2048² KTX2 / 1024² JPEG fallback |
| column capital | 1,161 | 406 | 2048² KTX2 / 1024² JPEG fallback |
| straight cornice | 919 | 294 | 2048² KTX2 / 1024² JPEG fallback |
| corner cornice | 1,150 | 402 | 2048² KTX2 / 1024² JPEG fallback |
| carved lintel | 1,403 | 561 | 2048² KTX2 / 1024² JPEG fallback |
| spiral relief block | 1,288 | 515 | 2048² KTX2 / 1024² JPEG fallback |
| sloping roof block | 766 | 228 | 2048² KTX2 / 1024² JPEG fallback |
| roof ridge block | 854 | 256 | 2048² KTX2 / 1024² JPEG fallback |
| arch wedge stone | 754 | 226 | 2048² KTX2 / 1024² JPEG fallback |
| stone stair tread | 1,510 | 453 | 2048² KTX2 / 1024² JPEG fallback |
| hip roof corner | 740 | 221 | 2048² KTX2 / 1024² JPEG fallback |
| jungle canopy tree | 2,025 | 546 | 2048² KTX2 / 1024² JPEG fallback |

The twenty-two GLBs total **19.98 MiB**, including fallback textures.
`manifest.json` and `modular/manifest.json` record dimensions, source/packed
SHA-256 hashes, byte sizes and triangle counts. Modular albedo maps use ETC1S
KTX2 with mipmaps; 512² normal and 256² roughness maps remain separate. The
Khronos/Basis transcoder’s Apache notice is retained in `basis/`. `dirt.jpg`
is the new 1024² generated earth texture. Raw authoring PBR models and signed
download records remain local under `<local-authoring-cache>/jungle-kit/`.

Runtime templates share geometry and maps. Modular instances use 20 m cells
and near/far geometry with a 32 m stone / 48 m canopy transition; other plants use 32 m cells.
Assets and shaders warm behind the loading transition. The measured full
Jungle kit used 17 compressed albedo textures and approximately 134 MiB of
estimated texture memory on the tested browser/device. This does not include
other level, character, shadow or post-processing resources.

The generation ledger and complete image prompts are in `tools/jungle-kit/`.
The first pass used 150 Meshy credits. This revision used 255 for seventeen
additional T2 generations and 10 for clean roof UVs/texturing: **415 of 650
authorized credits total**. Verified account balance: 676 → 261. Four superseded
whole/facade meshes and one discarded plant study remain listed for honest
accounting but do not ship. Credentials and signed download URLs are not shipped.

Authoring and validation:

1. Generate references with the built-in image tool using the recorded prompts.
2. Submit selected references through `generate.py`, then download with `fetch.py`.
3. Fit modules and create far geometry with Blender: `bake_modular.py`.
4. Pack with `pack_modular.py` (Pillow and Khronos toktx 4.4.2; set `JUNGLE_TOKTX`
   to its executable). `pack.py` handles the five retained original assets.
5. Run `npm run check:levels -- jungle`, `node tools/jungle-kit/playtest.mjs` and `npm run build`.
6. Review actual gameplay through `/tools/jungle-kit/review.html` and individual
   modules/assemblies through `/tools/jungle-kit/gallery.html` under Vite.

The neutral assembly render in `docs/art-reviews/jungle-ruins-modular-temple.png`
shows the 182-piece pavilion under studio lighting, not the gameplay renderer.
Reproduce it with `node tools/jungle-kit/export_assembly.mjs`, then run Blender
in background mode with `--python tools/jungle-kit/render_assembly.py`.

The regression checks inspect real packed geometry, finite attributes, UVs,
LOD reduction, compression/fallbacks, roof/arch coverage, instancing and wind,
async editor picking, capture/rebuild, dirt terrain and supported traversal.
Original collision surfaces, checkpoints, pits and movement tuning are retained.
The forty death volumes still work, but their thorn geometry is hidden. Deep
scenery fades to black after fog is applied, so pit bottoms stay a black void.

## Optional editor models

Five additional Meshy studies live in `editor/`: smooth clay brick, worn clay
brick, fractured clay brick, clay paving slab and aged earthen brick. They are
separate SCENERY palette choices and are not placed in the approved Jungle
Ruins build. All seventeen original module files and the temple assembly
recipes remain unchanged. The optional models total 4.55 MiB and load only
when used. `editor/manifest.json` records their hashes, sizes and two LODs.

These studies used 50 credits during the preceding material experiment, bringing
the recorded cumulative spend to **465/650**, with last verified balance 211.
This path/pit/editor integration consumed no new Meshy generation credits.
`tools/jungle-kit/tasks.json` retains both the selected editor studies and the
zero-credit rejected prompt.

Rebuild optional models using `bake_modular.py -- --spec tools/jungle-kit/editor-specs.json`
under Blender, followed by `python3 tools/jungle-kit/pack_editor_assets.py`.

## Outer enclosure

The original foreground planting and temple modules are retained. A second
layer adds 72 broad, code-built cliff placements (80 triangles per template)
and 36 enlarged canopy placements using the existing tree's 546-triangle far
mesh. Both backdrop types use inexpensive diffuse materials and cast no new
shadows onto the path. They share existing texture resources; the complete
new layer adds 25,416 triangles before view culling and no model downloads.

A closed editor-owned perimeter follows the actual floor widths, including
the narrower descent, the start cap and the wall beyond the finish. The
2.4 m thick shell spans Y=-18 to Y=64. It preserves the visible berms and their
grind rails while preventing jumps, corner approaches and end-wall escapes
from reaching unsupported scenery. Its dedicated collision pass resolves
adjacent faces together, without changing movement tuning or ordinary wall
ride/ledge behavior. The intentional gaps and black death pits remain open.

`node tools/test-jungle-enclosure.mjs` tests the closed shell, imported copies,
low-detail background meshes, and 112 actual-player side, air, fast-skate,
width-transition, start-corner and finish-corner probes. The existing traversal
harness separately checks all four gaps, the log grind, respawn and finish.
