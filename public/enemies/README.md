# Generated enemy roster

All eight surfaces were generated with Meshy T2 from original built-in imagegen
design references. The final assets retain the generated texture/UV surfaces,
with model-specific fitting, cleanup, skin weights and mechanical articulation.
No API credentials or expiring provider URLs are shipped.

The four walkers use a genuine Meshy quadruped walk from an existing user-owned
export, retargeted through sampled foot paths and two-bone IK. These are custom
skins with Meshy-derived motion, not untouched provider auto-rigs. The frog,
drone, turret and spinner use custom state animation. Runtime elasticity is
applied to individual segments and preserves planted contacts.

Two later enemies came without a generator. The Cargo Bot is built and moved in
code (`src/enemies/carrierVisual.ts`). The Harbour Marlin is the marlin of the
beach park (`public/skate/assets/`), taken out of its scene, closed, recoloured
and put on bones of its own by `tools/enemies/extract_marlin.mjs`; code lays it
on the curve of its leap.

`manifest.json` records final artifact hashes, generation task IDs and motion
provenance. Full references, prompts, authoring tools and rig specifications are
in `tools/enemies/`; raw provider and FBX source files remain local authoring
inputs. `npm run check:enemies` validates the complete published roster.
