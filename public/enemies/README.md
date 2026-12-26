# Enemy roster and source assets

The game offers 22 regular enemy types, the Tribal Guardian appearance and two skating opponents. The motion studio uses the same full-resolution assets as the game.

## Asset families

- The original eight surfaces came from Meshy T2 using individual ImageGen references. The game keeps the painted surfaces and UVs, with model-specific fitting, cleanup, skin weights and joint mapping. The four walkers follow the foot paths from a user-owned Meshy quadruped walk, retargeted with two-bone IK. The frog, drone, turret and spinner use custom joint animation.
- The Moa uses the cleaned Meshy rig. The Tribal Guardian and Trail Hunter use the Tripo Guardian rig. A pursuing hunter adds shoulder, arm and hand poses for the swipe. The contact point follows the animated hand.
- Cargo Bot uses the park’s GroundCargoBot shells, combined with its working parts and articulated by `src/enemies/carrierVisual.ts`. Harbour Marlin uses a fish extracted from the beach park, closed, recoloured and skinned by `tools/enemies/extract_marlin.mjs`. Ripplefin uses that skeleton for a swimming cycle.
- The Ember Idol uses the Temple Night carving. The rolling Angry Ball uses the Moonbone skull. The rail on Grindosaurus moves with a larger instance of the Mossback rig.
- Shared rigs have independent playback, pose, attack sockets and materials. Elasticity acts on individual segments. Variant markings and light cues preserve the authored detail at every viewing distance.

## Inventory

`manifest.json` records regular enemy roles, final hashes and motion provenance. It counts each shared asset once. The thumbnails in `icons/` cover all 25 editor choices. See `tools/enemies/` for design references, authoring tools and rig specifications. Raw provider files, account details and signed download links stay outside the release.

Run `npm run check:enemies` for catalogue, runtime and gameplay checks. See `docs/ENEMY_ENCOUNTERS.md` for the playable training wharf, reference study and individual counters.
