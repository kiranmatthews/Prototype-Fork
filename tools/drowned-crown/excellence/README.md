# Drowned Crown asset production

The original **400-credit** continuation is exhausted. The user then explicitly requested more Meshy credit and higher polygon counts for the treasure. That follow-up allocates **115 more credits**, bringing this ledger's local batch ceiling to **515**. The coin-mound work totals **155 credits**, including rejected drafts; the earlier 435-credit pass is recorded separately in `../tasks.json`. No credit purchase or plan change was made. The task ledger records actual provider states and charges.

| Job | Credits | Result |
| --- | ---: | --- |
| Smart Topology headland | 15 | Rejected on visual inspection; not shipped |
| Meshy 7 headland | 30 | Fitted coast and fort foundations with open mine passages |
| Meshy 7 cavern buttress | 30 | Sea-gate shoulders, alcove rockwork and foundations |
| Meshy 7 royal hull | 30 | Fitted decks, cabin and traversal openings |
| Meshy 7 Crash 4 cavern rock | 30 | Painted rock masses, derived canopy and mine shell |
| Meshy 7 Crash 4 skylight ring | 30 | Actual openings through the cavern roof |
| Original-UV royal hull retexture | 10 | Warm oak, burgundy trim and gold on both original fitted LODs |
| Complete Crash 4 boardwalk section | 30 | Imagegen-guided complete deck, piles, beams, lashings and rail remnants |
| Provider quad remesh and rebake | 5 | 30,705 triangles; original generated appearance retained |
| Existing deck plank retexture | 10 | Original paid plank and UVs retained |
| Exterior ship and provider remesh | 35 | Complete exterior ship |
| Coastal headland and provider remesh | 35 | Authored harbour coastline |
| Oak arch and provider remesh | 35 | Complete oak arch |
| Stern gallery and provider remesh | 35 | Complete ship gallery |
| Treasure mound drafts and selected variants | 155 | Three complete heaps; four rejected drafts |

`tasks.json` retains provider task IDs, actual consumed credits, reference hashes and the direct approval. The official Meshy CLI owns authentication, submission journaling and provider status. The wrapper reserves credit before submission, refuses duplicate named jobs and requires uncertain submissions to be reconciled by operation ID. An early unsupported-parameter request was rejected without a task or charge.

## References and provenance

The built-in **imagegen** tool produced the reference images; no API or CLI Imagegen fallback was used. Exact prompts and original storyboard references are retained in [imagegen-prompts.json](imagegen-prompts.json) and [crash4-asset-prompts.json](crash4-asset-prompts.json). The latter includes the painted hull guide, derived from the existing hull reference and the new moonpool storyboard.

- [Headland reference](references/headland.png)
- [Cavern reference](references/cavern-buttress.png)
- [Original royal hull reference](references/galleon-hull.png)
- [Painted hull guide](references/crash-galleon-painted.png)
- [Measured runtime asset manifest](asset-manifest.json)
- [Exported model audit](model-audit.json)
- [Hull texture-transfer proof](crash-galleon-painted-transfer.json)

Source downloads and unfitted authoring meshes remain in the attached worktree’s ignored `<local-authoring-cache>/drowned-crown/excellence/` directory. Keep that directory when archiving the worktree. Original paid assets remain available alongside the selected derivatives.

## Geometry and textures

`prepare_models.py` welds coincident glTF seam vertices before reducing meshes in Blender, while preserving per-corner UVs. `pack_models.py` compacts textures and writes measured registrations. Hero models retain 4K base-colour atlases and near/far meshes. The runtime uses original UVs instead of applying repeating rock tiles.

`fit_headland.py` shapes the coast, measures the fort footprints and clears the mine and grotto. Its wider interior clearance sits behind the painted mine shell; the sea-gate mouth, exterior bounds and measured fort anchors are preserved. `fit_royal_hull.py` retains the hold ceiling and opens the boarding, descent, bow and powder-room passages. UV-aware clipping removes original triangles without inventing Boolean caps. It is used for passage cuts, not for slicing the visible mine lining.

`fit_crash_mine.py` bends twelve **closed** rock masses around the authored mine and grotto. It fits their stepped upper envelope to the tunnel height, joins UV-seam positions before recalculating winding, and leaves the junction open. Both LODs remain closed. The initial cut-rock experiment was rejected after native 4K review exposed torn surfaces. The corrected shell uses no additional provider credits.

`prepare_retexture_input.py` submits only the fitted near hull to Meshy with original UVs enabled. `apply_retexture_maps.py` verifies normalized position/UV correspondence, then transfers only the resulting maps and material onto the original near and far hulls. Positions, UVs, normals and indices remain byte-identical. The packed runtime dimensions also match the original hull exactly, preserving its placement and passage clearances.

`fit_crash_canopy.py` assembles the rock kit into a ceiling with two round skylights aligned to the rings and light shafts. Its lowest surface clears the tallest 51 m mast. Large surrounding wall masses extend below water. The enclosure continues behind the scenery. The grotto and vault floors reuse original repository meshes and provide matching support surfaces. Coin spills reuse complete connected coins and gems from the paid treasure asset.

## Existing Meshy timber reuse

The ship deck, ramps and bridge now place the existing Meshy `plank-split`, `plank-worn` and `plank-chipped` models. `beam-hewn` supplies lamp mounts. `../reuse_meshy_boards.py` verifies the original boardwalk manifest hashes and adds only a root axis rotation. Original mesh data, UVs, texture bytes and material definitions are unchanged. The runtime uses ordinary non-solid decor instances over the unchanged authored support meshes. No new Meshy job was submitted. Provenance is in `../meshy-board-reuse.json`; byte and gameplay parity evidence is in `docs/drowned-crown/excellence/meshy-board-check.json`.

One pending built-in Imagegen board-atlas request completed before it could be stopped. Its result was rejected after the user required existing Meshy boards. It is recorded as `discarded-deck-atlas` in `crash4-asset-prompts.json`, is not copied into public assets, and has no game consumer. No board texture or board geometry was authored for the accepted replacement.

The enclosed treasury uses complete Meshy treasure mounds, original treasure chests and warm room lighting. The former 1,277 stacked flat coin-spill instances were removed. Its central approach remains clear.

## Verification

Player-view reviews use native **3840 × 2160**, Max quality, with both world and output buffers checked. Imagegen art is inspected at its own native resolution, without upscaling. The gallery labels game captures and concept art separately.

`audit_models.py` checks ten exported models, verifies both LODs of four uncut rock/ring/shell models are closed, tests body-height mine centre lines, confirms the hull geometry is unchanged and checks both skylights remain open with ceiling geometry between them. Focused route and browser checks establish traversal and safety; they do not establish full storyboard parity. Cabin materials, deck surfaces, water and prop staging still need visual refinement.

## Complete boardwalk section proof

The user redirected the work toward larger cohesive sections after the individual-board pass. The new reference uses the foreground bridge in [this actual Crash 4 production render](https://www.romaindurand.com/crash). The external render is retained privately for style reference, not shipped. The exact built-in Imagegen prompt and selected 1536 × 1024 output are recorded in `crash4-asset-prompts.json` and `references/crash-boardwalk-section.png`.

The first local reduction from Meshy’s 1,117,392-triangle original produced triangular shading artifacts. It was rejected. The accepted asset uses Meshy’s own quad remesh and texture rebake (14,000 requested quad faces, 30,705 GLB triangles), with no local near-mesh simplification. `pack_boardwalk_section.py` preserves every remeshed geometry, UV and normal accessor, rotates the root to the route axis and packs the provider’s maps. The retained base-colour atlas is 4K. There is no self-authored visible board geometry or board paint.

The complete section now supplies 15 harbour modules and 14 upper-catwalk modules. Walking proxies sample the generated deck, and attachment uses the measured deck ends instead of protruding beam bounds. The contact dimensions are baked into the invisible support vertices so runtime ground normals retain the actual plank slopes.


## Reflection-only boardwalk copy

`prepare_boardwalk_reflection.py` runs locally in Blender after `pack_boardwalk_section.py`. It imports a disposable copy of the native packed asset, welds duplicate seam positions while retaining per-corner UVs, and reduces only that copy to 8,595 triangles. It appends the result as a separate `LOD1` scene root. All original binary bytes, geometry accessors, normals, UVs, nodes, materials and image definitions remain exact. The complete native 30,705-triangle model remains the gameplay, refraction and shadow source at every distance.

The new `reflectionLod` registry flag creates the smaller mesh only for the existing synchronous low-detail water capture. It does not enable primary-view distance replacement or change material roughness. No new textures are added; the GLB grows by 390,440 bytes. `boardwalk-section-manifest.json` records the native packing stage; `boardwalk-reflection-manifest.json` records the derived shipped asset and its exact native hash. Regenerate the native packing stage before running the reflection step again; the script rejects accidental double appends.

`check-reflections.mjs --boardwalk-only` compares this copy while retaining the already-established reflection policy for every other asset. Native 4K tests verify exact unchanged controls, exact gameplay scenery without water, and exact recovery after an injected reflected draw failure. Review evidence is in `docs/drowned-crown/boardwalk-reflection-check.json`. All preparation and review remain local during the slow-network workflow.


## Complete treasure mounds

The user requested whole Meshy treasure piles, then explicitly authorized more credit and higher polygon counts. Three variants are selected: an uneven **70K-target bank**, a **60K-target hero mound** and a **45K-target broad lower mound**. Each is a complete provider-generated volume with its own PBR material. All three use Meshy 7.1 Ultra geometry; each preview costs 25 credits and its texture pass costs 10. Four rejected drafts cost 50: one bare rocky cap, two low-resolution heaps with dark exposed cores and an older ridge with oversized chunky coins. Only accepted models enter the release.

`pack_treasure_mounds.py` checks finite attributes and triangle budgets, and preserves every original position, triangle, normal and UV accessor exactly. All three heaps retain 2K colour atlases, vector-filtered 512px normal maps and 256px packed material maps. Colour filtering uses linear-light Lanczos3 with mild sharpening; WebP colour compression must pass measured error gates, with lossless fallback. Data maps use lossless WebP. Physical scaling is uniform. The existing instanced scenery loader reuses the packed material map's blue channel for metalness without allocating a duplicate texture. The hero uses a reviewed constant gold metalness factor because its provider map incorrectly makes the gold mostly dielectric; its original texture data and mapped roughness remain intact.

Fourteen floor-supported whole heaps replace 1,277 old flat coin-spill layers. Rotation, uniform scale and overlapping footprints form the banks. The royal chest rests in front of the central mound. The rest of the authored level, collision, harbour, boardwalk, bay and ship remains unchanged. Source downloads, rejected drafts and signed provider responses stay in the ignored authoring directory; three accepted GLBs are shipped. Integration and validation remain local during the slow-network workflow.


## Shadow-only treasure copies

`prepare_treasure_shadows.py` runs locally in Blender after `pack_treasure_mounds.py`. It appends a separate shadow mesh to each accepted heap while preserving every original binary byte, position, triangle, normal, UV, material and texture definition. The visible models remain **46,223 / 71,278 / 60,763 triangles** at all distances and in water captures. Only the existing synchronous shadow pass uses the new **9,244 / 18,377 / 15,502-triangle** copies.

The disposable copies weld duplicate positions and request a 20% collapse ratio. Disconnected coin surfaces limit the achieved ratio on two models; the script records actual triangle counts and rejects copies above 40%. Zero-area faces and unused vertices are removed from these copies. A small number of cancelled vertex normals use their largest incident face for shadow normal bias. Native source geometry is never rewritten. Every output is staged and validated before replacing the packed assets, and regeneration rejects already-appended models.

The copies share the original opaque material and add **no textures**. Combined release growth is **1,033,416 bytes**. `treasure-mounds-manifest.json` identifies the native packing stage; `treasure-shadow-manifest.json` identifies the derived shipped files and exact native hashes. Regenerate the packing stage before the shadow stage. Run `node tools/drowned-crown/check-shadows.mjs <preview-url> --treasure` for four paired native-4K treasury viewpoints, unchanged controls, fixed-shadow colour comparisons and injected-failure recovery. Keep preparation and review local while the slow-network workflow applies.


## Full-resolution treasure GPU colour

Run `pack_treasure_mounds.py`, then `prepare_treasure_shadows.py`, then `prepare_treasure_gpu.py`. Set `CROWN_TOKTX` to the existing official **toktx 4.4.2** executable. The last stage appends 2K UASTC quality-4 colour maps with Zstd 18 and a complete Lanczos4 mip chain; no RDO or further colour downsizing. The original WebP colour, 512px normal and 256px material maps remain byte-identical, together with every visible and shadow geometry accessor. GPU colour is optional, and the existing loader retries the retained portable images if decoding fails. No network job or new dependency is required.

The preparation script stages all three models, rejects double appends and records the results in `treasure-gpu-manifest.json`. It preserves the original shadow-stage GLBs and encoder cache in the ignored `treasure-gpu-candidates/` authoring folder. Retain that folder with the worktree: `../check-treasure-gpu.mjs` verifies those original hashes before its frozen 4K comparisons, even after the current preview starts using GPU images. `../check-treasure-gpu-fallback.mjs` injects corrupt optional GPU payloads only into a disposable browser, then checks the exact original image dimensions, native geometry and material policy across two level loads.

The selected colour maps use **5,592,432 GPU bytes each** on the tested ASTC 4×4 path. The measured scenery texture payload falls **444.33 → 396.33 MiB** in all four treasury views. All three retain 2048×2048 colour, twelve mip levels and the full **46,223 / 71,278 / 60,763** visible triangles. Paired visible-gold comparisons pass **50.3–52.9 dB PSNR**, with a 99th-percentile RGB difference of **2/255** and exact unchanged controls. These are memory and image-quality measurements, not an FPS claim.

## Exact repeated release textures

The extra GPU payload is paid for by eliminating duplicate encoded images in the generated release. After the existing reviewed-image stage, `tools/release-shared-textures.mjs` stores **23 byte-identical images once for 20 models**, saving **15,826,892 bytes** net of its provenance. Authoring GLBs stay self-contained. The generated GLBs use relative, content-addressed image paths; all other buffer bytes, accessor indices, UVs, materials and node data remain exact. Models with virtual buffers or compressed geometry offsets stay intact. This stage does not lower image resolution or recompress any pixels.

`npm run check:release-shared-textures` covers exact data preservation, source retention, repeated builds and unsupported buffer layouts. `tools/test-release-shared-textures-browser.mjs --release=<completed build>` renders every affected model before and after at overview and detail scales under a nested `/Prototype-Fork/` path, including both GPU and portable treehouse decoders. It then uses the real service worker with a **47-file, 32.7 MB subset fixture**, explicitly saves it and repeats the renders offline. This establishes the new image paths and decoders offline; it is not a claim that this check downloads the whole game. The existing `test-release-textures-browser.mjs --built` also verifies the shared stage's hashes.
