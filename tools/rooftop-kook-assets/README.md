# Rooftop Relay coastal art kit

Original scenery and enemies for the affluent Outer Banks rooftop brief. Built-in ImageGen supplied six original scenery references, two surface textures, three expansion references, a registered metal height map, two screenshot studies, two new wet-weather outfits and an heirloom weapon reference. Exact prompts are retained in prompts.json, expansion-prompts.json, metal-height-prompt.json, rain-outfit-prompts.json, heirloom-shotgun-prompt.json and docs/rooftop-kook/studies/prompts.json.

The official Meshy CLI 0.3.1 owns provider calls, authentication, submission journaling and waits. [tasks.json](tasks.json) records IDs, source hashes and actual credit consumption. Credentials and signed download URLs are never shipped.

| Generation | Credits |
| --- | ---: |
| Six original scenery models, meshy-t2 | 90 |
| Karen, Kook and clubhouse, meshy-7.1 / 4K PBR | 105 |
| Two character rigs | 10 |
| Six imported gesture/idle/weapon clips | 18 |
| Two new wet-weather characters, two rigs and four clips | 92 |
| Native heirloom shotgun, Meshy 7.1 / 2K PBR | 35 |
| Total | 350 |

The verified balance after these jobs is 261 credits, from an initial 611. All twelve commissioned model jobs succeeded. The two original summer character models are retained in authoring history and replaced in the runtime by the wet-weather models. Imported animation candidates remain available for later refinement; the current gunner uses native idle motion with fitted two-handed aiming and recoil.

## Native geometry

| Module | Triangles at every visible distance |
| --- | ---: |
| Cedar estate | 14,762 |
| Turret manor | 14,003 |
| Yacht-club cupola | 8,114 |
| Parasol terrace | 10,243 |
| Hydrangea planter | 7,262 |
| Cedar dormer | 6,861 |
| Columned clubhouse | 77,950 |
| Wet-weather Karen lookout | 41,331 |
| Wet-weather Kook gunner | 41,318 |
| Yacht-club heirloom weapon | 19,835 |

prepare.py preserves geometry and UVs, measures scenery and renders multiple review angles. It creates no reduced mesh. pack.py retains the original six meshes with 2K atlases. pack_expansion.py preserves PBR, skinning and UVs with 4K character base colour and 2K normal/roughness maps; the smaller weapon uses 2K colour and 1K PBR maps.

compress_native.mjs uses lossless Meshopt geometry compression and high-quality WebP colour/roughness packing. It verifies every vertex and skin value plus every oriented triangle after decoding; no simplification or quantization is applied. Normal maps are retained. Public manifests record hashes, sizes and verification. extract_clips.py exports animation tracks without six duplicate character meshes into animation-clips/; pack_clips.py publishes deterministic gzip .bin files with exact byte-for-byte round trips. The original JSON stays in this authoring directory, and runtime animation values, timing and interpolation remain unchanged.

For the optional packing step, install @gltf-transform/core, @gltf-transform/extensions and @gltf-transform/functions 4.2.1 with sharp and meshoptimizer in a tooling directory. Set ROOFTOP_GLTF_PACKAGE to that directory's absolute package.json path, or install the tooling packages beside the script. This runtime does not ship those authoring dependencies.

Roof grain is source-aligned, and metal-height.webp supplies simulated seam depth through bump mapping. The skyline uses full Meshy buildings and existing coastal-town/country-club windows, balconies and trees. Added scenery is visual-only; native components own traversal and collision.

Original downloads and Blender renders remain in the local rooftop-kook authoring cache. Runtime assets live in public/rooftop-kook/; placements are in src/levels/rooftop-kook-art.ts. The ledger refuses duplicate submission of an existing job name.

## Wet-weather character integration

The outfits, faces, bodies and weapon are actual Meshy models derived from the saved ImageGen references. No procedural clothing or replacement character surfaces are used. The native Meshy auto-rigs succeeded for both characters. Official Meshy idle, shout and angry tracks drive the lookout; the gunner uses the imported idle with a braced torso, two-handed weapon IK, planted boots and finite recoil. Shared segment elasticity remains active.

The stock rig lacks finger joints. `src/enemies/kookGrip.ts` adds four measured knuckle/tip joints to the existing gunner hand skin. It preserves all vertex positions, normals, UVs and triangles, leaves 41,926 vertices with their original weights, and only reweights 2,229 hand vertices. The browser check compares the complete deformed rest surface before/after, verifies normalized finite weights and a reversible curl, and continuous front/40-degree/side motion review checks contact stability on a translated, rotated rooftop fixture. The generated jackets and cuffs retain their original weights.

## Cyclone sound and cloud illumination

`thunder_sound.py` synthesizes the original 6.4-second distant roll from seeded, filtered noise, with a soft attack and zero-ended tail. Run it with Python and NumPy to reproduce `public/sfx/weather/rooftop-thunder.wav`; `thunder-sound.json` records the waveform measurements. No sampled or licensed recording is used.

`src/stormSquall.ts` schedules sparse single cloud glows and delayed finite thunder on the existing rain clock. Only the rainy `coastal-storm` sky opts in. The sky shader lights an upper cloud region; the lower fog and gameplay lighting remain unchanged. Pause, navigation and background-tab cleanup cancel the audio voice, and resume never replays skipped cues. Focused verification lives in `tools/test-rooftop-storm.mjs`, `tools/test-audio-loops.mjs` and `tools/rooftop-squall-browser.mjs`.


## Water on the roof surfaces

`src/wetRooftop.ts` retains the authored metal seam bump and adds a thin animated lighting normal. Gravity projected onto the rendered plane sets downhill flow; flatter surfaces use expanding rain rings. World-oriented coordinates are anchored to each roof for stable precision on the late course. Vertical faces and undersides receive no rain-film deformation. No support mesh, texture UV, collision, traction or visible model detail changes.

`tools/rooftop-wet-film-browser.mjs` checks the actual GPU output under rotated/scaled placements, UV rotation and distant translation, verifies downhill advection and bounded normals, and renders material comparisons and native/CRT course views. The previous shader is retained only as a review fixture in `docs/rooftop-kook/wet-runoff/before-source.ts`.

## Withdrawn case study

The custom flight case was removed at the user's request. Rooftop Relay uses its standard metal crates and their original collision/cover behavior. The ImageGen reference, exact prompt, completed Meshy job and prior review evidence remain as authoring records only; the case has no runtime code or published GLB. The job consumed 35 credits.

The independent lossless packing remains: `compress_native.mjs --geometry-only estate cupola terrace hydrangea manor dormer` preserves every geometry value, oriented triangle and encoded texture byte. `pack_roof_height.mjs` verifies every height-map pixel while encoding the authoring PNG as lossless WebP. Neither operation changes visible detail.

## Ground-level Storm Parlour bonus

`storm-veranda` and `storm-balustrade` are new Meshy 7.1 architecture commissioned from the saved ImageGen references and prompts. Both jobs succeeded for 35 credits each. Total recorded spend is now 455 credits and the verified balance is 156. The bay retains 77,130 triangles and the balustrade 23,828 at every distance. Blender only prepares the native meshes and review views; it does not simplify or replace their surfaces. The bay uses 4K colour / 2K PBR maps; the balustrade uses 2K colour / 1K PBR. `src/levels/rooftop-porch-art.ts` uniformly places the complete models around the new 23-crate waterfront porch course. See `docs/rooftop-kook/porch/README.md` for full-resolution review and gameplay checks.
