# Skinning King Tide

The king, his groms and everything they stand on, wear and throw are finished rigs in plain grey bodies. A skin takes the place of a grey body by one line in a table. Nothing of the fight, its timing or its hits depends on what is worn.

Work from the [rig review](https://kiranmatthews.github.io/Prototype-Fork/tools/king-tide/rig-review.html). It shows every rig in its bind pose and in every act, gives out bind poses and reference pictures, and takes a model in. A model without bones is turned, brought to size, bent into the pose and weighted there. That is the usual way for Tripo and Meshy, so **do not rig what they make**.

## The rigs

Sizes are width × height × depth in metres. **Ask for** is the triangle budget to give a generator. No model may have more than 30,000. **At once** is how many of it are in the picture at the most.

| Rig | Size | Ask for | At once | What is special about it |
|---|---|---|---|---|
| `king` | 7.00 × 5.90 × 3.55 | 28,000 | 1 | Hips, chest, belly and skull squash, the belly most. Model him bare-headed and empty-handed: crown, band and staff are rigs of their own. Keep the skull close to ours, for the band lies round it and the player lands on it. Seen from the front and well above. In the last round he floats on his back, and his soles show. |
| `staff` | 1.16 × 5.39 × 1.14 | 5,000 | 1 | A pole that bends, with a bell in a cage. His fists take it anywhere in the lower 3.3 m: keep that round and slim. The bell swings if it is a separate thing. |
| `band` | 1.63 × 0.35 × 1.63 | 2,000 | 1 | The lifebelt of his crown. A grom wears it at the end. |
| `crown_01` | 0.62 × 1.62 × 0.27 | 1,500 | 1 | The nose of a longboard. The lowest hand's breadth of all nine pieces is hidden in the band. Each flies off at a hit and lies about for a while: both faces are seen. |
| `crown_02` | 0.50 × 1.54 × 0.11 | 1,200 | 1 | A paddle. |
| `crown_03` | 0.65 × 1.21 × 0.28 | 1,500 | 1 | A swim fin. |
| `crown_04` | 0.50 × 1.12 × 0.31 | 1,500 | 1 | Half a skateboard. |
| `crown_05` | 0.63 × 0.86 × 0.09 | 800 | 1 | A little fin, over his nose. The last to go. |
| `crown_06` | 0.62 × 0.95 × 0.12 | 1,200 | 1 | A corner of a bodyboard. |
| `crown_07` | 0.31 × 1.35 × 0.17 | 1,200 | 1 | An oar. |
| `crown_08` | 0.34 × 1.50 × 0.38 | 1,200 | 1 | A water ski. |
| `crown_09` | 0.60 × 1.58 × 0.57 | 1,500 | 1 | The tail of a surfboard. |
| `heap` | 4.65 × 5.36 × 6.49 | 8,000 | 1 | What he sleeps under. Every thing on it falls by itself, so model them apart. Seen for five seconds: do it last, or leave it grey. |
| `grom` | 1.49 × 1.12 × 1.22 | 5,000 | 3 | Squashes more than anything else: stamped flat it is a third as high. The eyes light up orange before it lunges, at the place where ours are. Keep them there and no bigger. Model it bare-headed. |
| `hat_bucket` | 1.13 × 0.40 × 1.13 | 1,500 | 3 | Says "jump on me". Round, soft, nothing sharp. The brim flaps. |
| `hat_urchin` | 1.58 × 0.77 × 1.61 | 2,500 | 3 | Says "not on me". Spines all over. They bristle. |
| `stool` | 5.01 × 3.60 × 5.00 | 4,000 | 9 | The middle of its top is the origin and is stood on: keep the top level and 2.4 m round. Only the upper 1.6 m shows. It breaks into six wedges. A model of one piece is cut up for it. |
| `throne_log` | 4.61 × 1.60 × 4.60 | 3,500 | 3 | The same, lower. His throne is three of them. |
| `coconut` | 1.00 × 1.16 × 1.00 | 1,200 | 3 | Bursts into four quarters, white inside. |

Under **What to know of it** the page says the same of each, and which parts squash. **Show** draws bones, leaves (the joints that squash) and sockets over the rig, or paints each point in the colour of the joint it belongs to.

## With Tripo or Meshy

1. Choose the rig. Take **Pictures · ZIP** with *arms up*. It holds the front, left, back, right and three-quarter view at one scale, and a sheet of four of them.
2. Put the sheet through the Crash 4 ImageGen pass. Ask for the same creature in the same pose with the same proportions. Leave the daylight under the arms. An arm that touches the belly in the picture grows on to it in the model, and is drawn out into a wing whenever he lifts it.
3. Make the model from the four side views. On Tripo use Smart Mesh, on Meshy smart topology, and set the number under **Ask for**. One picture of 2048 pixels is plenty. Do not rig it. Export a GLB.
4. Drop the GLB on the page while its rig is chosen. After about ten seconds the king wears it and goes on with what he was doing.
5. Read the list. A red point has to be put right. An amber one is worth a look, and **Show me** goes to the act and the moment it is about.
6. The king and the groms act with their eyes. A generator makes eyes of one piece with the head, and those can neither look nor blink. Tick **Put our eyes in**: the model's own are pressed in behind ours, and our lids take its colour.
7. If it lies wrong, or the list says that it lies on hardly any of the grey body, tick **Bind pose** and move the sliders until it fills our see-through body. Then press **Settle from here**. If only its size is off, leave it at that: it is fitted again as soon as you let go.
8. **Download the skin**. Save it as `public/enemies/king-tide/king.glb` and write its line into `TIDE_SKINS` in `src/boss/tideSkin.ts`:

   ```ts
   king: 'enemies/king-tide/king.glb',
   ```

9. Run `npm run check:tide-rigs` and play the fight. Record provider, task and source with the asset as the [asset pipeline](CHARACTER_ASSET_PIPELINE.md) asks.

A small thing that touches nothing else (a float, a buckle, a tooth) is kept stiff. Eyes, lids, the floats round his neck, the knot of his sail and the bell move by themselves only if they are such things.

## With Blender

1. Take **Bind pose · GLB**, or **All rigs · ZIP** with `rigs.json`, which lists every joint with its parent and place.
2. Import it and leave the armature as it is. Fit the model to the grey body, not the bones to the model.
3. Take over the weights with Data Transfer from the grey body (*nearest face interpolated*), then paint. Trunk and head belong to the leaves `pelvis_vol`, `chest_vol`, `belly_vol` and `head_vol`, not to the bones above them. Only leaves squash. Arms and legs belong to their `twist` leaves, and to `elbow` and `knee` in the hinge.
4. Give every hinge three loops, and the belly 28 points round.
5. Four joints to a point at the most. Nothing on a socket.
6. Remove the grey body and export a GLB: skinning on, animation off, no Draco. The order and the roll of the joints, the units and the way up do not matter.
7. Drop it on the page. It says that it is rigged to these joints and fits, or which joint is not where it was. Then go on with step 8 above, with your own file.

## What to look at in motion

Look at each act from the game's own lens first and then close by, at half speed. **Then …** puts acts in a row: most faults show where one runs into the next.

| Skin | Acts | Look for |
|---|---|---|
| King | `boomUp`, `slamUp`, `lobUp` | Wings under the arms |
| | `crouch`, `sit`, `throne` | Knees and belly through the sail |
| | `wedged`, `sweep` | Both fists round the staff |
| | `crowned`, `winded` | The band on the skull, and the top of the head as the player lands |
| | `afloat`, `topple` | Soles, chin, the back of the sail |
| Staff | `slamUp` → `slam` → `wedged` | The bend, and the tip in the log |
| Grom | `flat`, `crouch`, `lunge`, `cheer` | The eyes orange, the hat on, the feet whole |
| Stool | `struck`, `breaks` | A level top, six closed wedges |

In the game look for him wet after `flounder`, white for a moment at a hit, and lit up where he is open. All three work on any skin.

## Never change

- A joint's name or place. `tools/king-tide/rigs.json` pins them and `npm run check:tide-rigs` compares. A rig that has to change needs a new `TIDE_CONTRACT`, and its skins have to be made again.
- The scale of a bone, or keys on one. The game moves them.
- Orange and cyan. Orange hurts and cyan is a chance, everywhere in this fight. Keep both off every skin.
- What he is: a blue-grey sea ogre who wears what the tide has washed up. No feathers, no leaves or grass, no paint or lines on his face, no masks, skulls or carved faces, and no human skin.
- The geometry for the distance. A skin is drawn whole from everywhere.

## Where it is

`src/boss/tideSkin.ts` hangs a file on the bones by name and keeps the grey body on if it does not fit. Metal in a material is ignored, for there is nothing on this beach to mirror. The rigs are in `tideKingRig.ts`, `tideRegalia.ts`, `tideGromRig.ts` and `tidePropRigs.ts`. The page is `tideReview.ts`, with the fitting in `tideFit.ts` and `tideStance.ts` and what is said of each rig in `tideRigNotes.ts`. None of the page's code is in the game.
