# Monkey Luke

Monkey Luke is a copper-maned ape who guards the sun temple. The browser loads
these ten pieces onto the original 56 joints of the Titan encounter. The eyes,
the strike targets and the lime glow inside his mouth follow the same controls
as the fight. His temple, the lagoon and all the vegetation belong to the level.

## Credit

The four source models were created with [Meshy](https://www.meshy.ai/) and
provided by the owner of Prototype Fork under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

| Original model | Changes for this character |
| --- | --- |
| [Crowned Inferno Skull](../../characters/meshy-head/README.md) | Reshaped the skull and crown line, fitted sockets and a hinged muzzle, added eyelids, a nose, teeth, ears, swept hair, cheek whiskers and a diadem. |
| [Skeleton Tank Top](../../characters/meshy-torso/README.md) | Resampled the shell around the spine, widened the shoulders, closed the arm openings and fitted a layered coat. |
| [Ivory Rattle](../../characters/meshy-limb-bones/README.md) | Joined the three sections, adapted the profile for each limb and digit, blended the pads into the palms and added fitted nails and cuffs. |
| [Midnight Chain Denim](../../characters/meshy-shorts/README.md) | Recut the shell, gathered it under a sash and added a woven border, a sunstone clasp and fur below the hem. |

All four adaptations have new weights, surface colours, texture coordinates
and baked contact shading. The sky, masonry, carvings and moss on the
pipe use original ImageGen artwork. The [HUD portraits](../../../art/boss-hud/README.md) use a render
of this rig for his likeness and [Bone Head](../../bone-head.png) for style.

The islands reuse the project's Ancient Gates ruins, Carlisle Coast cliffs,
Drowned Crown palms and Treehouse Trials vegetation. The seeded layout and
the plant placement on the rock surfaces live in `src/boss/lukeIsland.ts`.
The lagoon and its shoreline, cascades and impact spray are in
`src/boss/lukeLagoon.ts`.

The green minions reuse the encounter's imp bodies, eyes and grins. Their
wet shader and the drops that stretch between Luke's nose and fingertips
are in `src/boss/lukeSlime.ts`.

The tooth groups at the end of the face index buffer are ordered by hit.
The GLB stores each group's index count, side and hit number in `extras.teeth`.
`src/boss/lukeTeeth.ts` uses the jaw or skull transform on impact to launch
those same teeth. The curled end of the tongue follows the jaw. Its last
five rings form the rounded tip that bobs after the splash.

`reactions.mp3` contains original ape calls, laughter and wet sound effects.
`sneezes.mp3` adds the inhale and two sizes of sneeze. Both were made with
Sound. The cut times and jaw animation in `src/boss/lukeActing.ts`
share the same clock. Preserve the gaps between clips when editing the file.

## Rebuilding the skins

The first `npm run build` or `npm run dev` on a clean checkout prepares the
assets. Use Python 3.10–3.14 with pip and Chrome or Chromium. Set `PYTHON`
and `CHROME_PATH` if they are outside the usual search paths. If NumPy and
SciPy are unavailable, the exporter installs their wheels in a private cache
under `node_modules`. The hosted game needs none of these tools.

Run `node tools/monkey-luke/prepare.mjs --force` to fit the meshes again.
The exporter queries the live bind pose, reads the owner's imported Meshy
surfaces and writes the GLBs here. A local browser encodes the texture
masters, then advances the encounter 159 steps to photograph the island
for the level selector. The artwork uses the same GPU shaders as play.

The release build packs all ten GLBs with the project's lossless Meshopt
step. It verifies the decoded buffers against the originals. If a piece is
renamed, update both the loader in `src/boss/monkeyLuke.ts` and the list in
`tools/release-native-geometry.mjs`.

| Piece | Triangles |
| --- | ---: |
| Face | 29,955 |
| Mane | 29,458 |
| Diadem | 4,228 |
| Torso and arms | 20,280 |
| Coat | 29,640 |
| Sash, shorts and legs | 18,117 |
| Left hand | 29,616 |
| Right hand | 29,580 |
| Left cuff | 2,864 |
| Right cuff | 2,864 |

The wearer shares one skeleton palette across all ten pieces. The second UV
set carries the material and deformation masks. The final index range on each
fur piece contains the fine, translucent hairs.
