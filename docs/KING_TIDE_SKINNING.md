# Skinning King Tide

The king, his groms and everything they stand on, wear and throw are finished rigs in plain grey bodies. A skin takes the place of a grey body by one line in a table. Nothing of the fight, its timing or its hits depends on what is worn.

You need an account at Tripo or at Meshy, and ImageGen or another image model that takes a picture and gives one back. You need no modelling program. Everything else is done on one page, the **rig review**: [on the web](https://kiranmatthews.github.io/Prototype-Fork/tools/king-tide/rig-review.html), or with `npm run dev` at `http://localhost:5173/tools/king-tide/rig-review.html`. It shows every rig bound and in every act, gives out the pictures a model is made from, and takes the model in: turned upright, brought to size, bent into the pose and weighted there. So **do not rig what Tripo or Meshy make**.

Begin with the king and the stool. Those two are most of what is seen.

## With Tripo or Meshy

### 1. Take its pictures

Choose the rig in the list at the top of the page. Under **Take it out** press **Pictures · ZIP**; the box beside that button stays on *for a generator: arms up, no eyes*. For the king that gives `king-pictures.zip`:

| In it | What it is for |
|---|---|
| `king-sheet.png` | His front, left, back and right side on one sheet, at one scale. It goes to ImageGen |
| `king-words.txt` | What to say to ImageGen with it |
| `king-three-quarter.png` | Him at a slant. Only Meshy needs it (step 4) |
| `king-front.png` and so on | The four sides one by one, for whoever models by hand |

What is looked down on (the band, both hats, the logs, the coconut) has no sheet. One picture is enough for those, and it goes to ImageGen instead of the sheet: `stool-three-quarter.png` shows the top and the side at once. `stool-top.png` is the same from straight above, for whoever models by hand.

**They have no eyes, and that is meant so.** The king and the groms act with their eyes: they follow the player, they blink, and a grom's go orange before it lunges. A generator makes eyes of one piece with the head, and those can do none of it. So the picture has none, the model gets none, and the page puts ours in.

### 2. Have it drawn

Give ImageGen `king-sheet.png`, paste the text of `king-words.txt`, and ask for a square picture, as large as it makes them. The same sheet comes back as a finished creature in the look of Crash Bandicoot 4.

Look at it before you go on. A picture costs next to nothing, a model does not.

- All four sides show the same creature, and stand where they stood.
- **It has no eyes.** If it was given some, say: *Take the eyes away. Smooth skin there, nothing else changed.* Eyes in the picture are eyes in the model, and are seen beside ours.
- The background shows between the arms and the body. An arm that touches the belly in the picture grows on to it in the model, and is drawn out into a wing whenever he lifts it.
- No orange, no cyan, and nothing on his head or in his hands.

### 3. Cut the sheet

With the same rig chosen, press **Cut a finished sheet into its views · ZIP** and give it the finished sheet, or drop the picture on the page. Out come `king-front.png`, `king-left.png`, `king-back.png` and `king-right.png` in `king-views.zip`, all at one scale. A single picture (step 1) needs no cutting.

The page says how large they are. Under 900 pixels a face is a blur: give ImageGen each view once more, with the whole sheet beside it, and say: *The same picture, larger and sharper. Nothing else changed.*

### 4. Have the model made

**Set the number of triangles before you generate**: it stands under *Ask for* in the table below, and on the page beside *Triangles*. No model may have more than 30,000, and both generators give up to a tenth more than they are asked for. (The buttons are named here as they were in December 2026.)

**Tripo.** In the *3D Workspace* choose *Smart Mesh* (or *Smart Topology Mesh*), version P2.0, and the input *Multi-view*. Put the four pictures from step 3 into front, left, back and right; *left* is his own left there too. Topology *Triangle*, and the number as the polycount. (*Quad* gives an FBX, which the page cannot read.) Generate. Then give it its texture, 2K. Export it as **GLB**.

**Meshy.** Under *Model*, *Image to 3D* choose *Smart Topology*. It takes one picture and makes up the rest, so give it a good one: put `king-three-quarter.png` through step 2 as well, with the finished sheet beside it and the words *the same creature as on the sheet*. *Poly count* is the number. Leave *Pose* alone, and *Image Enhancement* off if it is offered. Texture on, 2K. Download it as **GLB**.

What has only one picture gets that one, at Tripo too. Do not rig anything.

### 5. Put it on

Drop the GLB on the page while its rig is chosen. After ten or twenty seconds the king wears it, and goes on with what he was doing. If his face has no eyes, ours are in it now and our lids have the colour of its skin. Crumbs that hung in the air beside the model are left out.

### 6. Read the list

A **red** point has to be put right. An **amber** one is worth a look: **Show me** goes to the act, the moment and the place it is about.

| It says | What to do |
|---|---|
| *30,644 triangles, 1,344 of them our eyes* | Make it again and ask for as many as it says. Our eyes count |
| *It lies on hardly any of the grey body* | Is the right rig chosen? Otherwise step 7 |
| *It would lie nearly as well turned another way* | Look at it from *Front*. If that is not its front: step 7 |
| *6 % stands well off it, mostly at the left hand* | It has another shape than ours there. Look at it in the bind pose: a hand that lies beside our hand has to be moved (step 7), a bigger ear is only a bigger ear |
| *Pulled out to 1.9 times its height* | The model was flatter than ours, and what is painted on it is drawn out with it. If that shows: back to step 4, with the pictures as they are |
| *Ours are in the place of its own eyes* | It was made from a picture with eyes. If any of them shows beside ours, go back to step 2 |
| *Drawn out … between the trunk and the left upper arm* | The arm had grown on to the body. There was no daylight under it in the picture: back to step 2 |
| *More than it is worth* | It works, but the same will do with fewer triangles |

A small thing that touches nothing else (a float, a buckle, a tooth) is kept stiff. The floats round his neck, the knot of his sail and the bell in his staff swing only if they are such things.

### 7. If it lies wrong

Tick **Bind pose**. Our grey body stands there, to be seen through, with the model in it. Move the sliders until the model fills it. Then press **Settle from here**. If only its size is off, leave it at that: it is fitted again as soon as you let go of the slider.

### 8. See it move

Untick **Bind pose** and go through the acts under *What to look at in motion*, first with *The game's own lens* and then *Close by*, at half speed.

### 9. Take it into the game

1. Press **Download the skin**. That is a file the game takes as it is.
2. Save it as `public/enemies/king-tide/king.glb` (the rig's name, `.glb`).
3. Write its line into `TIDE_SKINS` in `src/boss/tideSkin.ts`; **Copy the line** gives it to you:

   ```ts
   king: 'enemies/king-tide/king.glb',
   ```

4. **Only for the king:** take the faces in his health bar again. They are pictures of him, and without this a blue king keeps a grey face. If his head is bigger than the grey one they are taken from further off, all alike. With `npm run dev` running in one window, run in another:

   ```sh
   node tools/king-tide/portraits.mjs
   node tools/test-boss-hud.mjs
   ```

   The first writes `public/boss-hud/tide.png`, the second checks it. If the game runs at another address than `http://localhost:5173`, add it: `--url http://localhost:5174`.
5. Run `npm run check:tide-rigs`. It looks at every skin in the table and says what is wrong with one.
6. Play the fight. Then record provider, task and source with the asset as the [asset pipeline](CHARACTER_ASSET_PIPELINE.md) asks.

## The rigs

Sizes are width × height × depth in metres. **Ask for** is the triangle budget to give a generator. **At once** is how many of it are in the picture at the most.

| Rig | Size | Ask for | At once | What is special about it |
|---|---|---|---|---|
| `king` | 7.00 × 5.90 × 3.55 | 26,000 | 1 | Hips, chest, belly and skull squash, the belly most. Bare-headed, empty-handed and without eyes: crown, band and staff are rigs of their own, and the eyes are ours. Keep the skull close to ours, for the band lies round it and the player lands on it. Seen from the front and well above. In the last round he floats on his back, and his soles show. |
| `staff` | 1.16 × 5.39 × 1.14 | 5,000 | 1 | A pole that bends, with a bell in a cage. His fists take it anywhere in the lower 3.3 m: keep that round and slim. The bell swings if it is a separate thing. |
| `band` | 1.63 × 0.35 × 1.63 | 2,000 | 1 | The lifebelt of his crown. One picture. A grom wears it at the end. |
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
| `grom` | 1.49 × 1.12 × 1.22 | 5,000 | 3 | Squashes more than anything else: stamped flat it is a third as high. Bare-headed and without eyes: ours light up orange before it lunges, and what stands out before them would hide that. |
| `hat_bucket` | 1.13 × 0.40 × 1.13 | 1,500 | 3 | Says "jump on me". Round, soft, nothing sharp. The brim flaps. One picture. |
| `hat_urchin` | 1.58 × 0.77 × 1.61 | 2,500 | 3 | Says "not on me". Spines all over. They bristle. One picture. |
| `stool` | 5.01 × 3.60 × 5.00 | 4,000 | 9 | The middle of its top is the origin and is stood on: keep the top level and 2.4 m round. Only the upper 1.6 m shows. It breaks into six wedges: a model of one piece is cut up for it, and the raw faces inside are ours. One picture. |
| `throne_log` | 4.61 × 1.60 × 4.60 | 3,500 | 3 | The same, lower. His throne is three of them. One picture. |
| `coconut` | 1.00 × 1.16 × 1.00 | 1,200 | 3 | Bursts into four quarters. The white inside is ours. One picture. |

Under **What to know of it** the page says the same of each, and which parts squash. **Show** draws bones, leaves (the joints that squash or turn by halves) and sockets over the rig, or paints each point in the colour of the joint it belongs to.

## What has no bones

The rock with his throne on it, the boulders, dead trees, planks and the net on the beach, the sandbank he ends on and the buoy are no rigs and are not on the page. Each is a piece by itself, and a plain GLB takes its place by a line in `TIDE_SET` in `src/boss/tideSet.ts`. A model has to keep to the measurements of the grey one wherever that would be seen: one that does not is refused, and says why. What each piece is, those measurements and how many triangles to ask for are in `src/boss/tideSetNotes.ts`; `node tools/test-tide-set.mjs table` tries whatever is in the table. The sand, the sea, the fins and the fish are drawn by the game and take no skin.

## With Blender

For whoever would rather paint the weights himself. The eyes need no modelling here either: those of the grey body are weighted already.

1. Press **Bind pose · GLB**, or **All 19 rigs · ZIP** for all of them with `rigs.json`, which lists every joint with its parent and place.
2. Import it. There is an armature and one mesh on it, the grey body. Leave the armature as it is. Fit your model to the grey body, not the bones to the model.
3. Take the eyes out of the grey body. In its Edit Mode point at each part of an eye and press L: the ball, the pupil, both lids (a grom has a glint as well). The same on the other side, then P, *Selection*. They are a mesh of their own now, weights and all, and stay in your file. Colour the lids like your skin, and leave plain skin on your model behind them. Do this before step 5: otherwise the face takes over weights of the lids, and tears when he blinks.
4. Bind your model: select it, then the armature, Ctrl+P, *Armature Deform*, *With Empty Groups*. Every mesh in the file has to be bound. One that is not is left out.
5. Take over the weights: a *Data Transfer* modifier on your model, the grey body as its source, *Vertex Data*, *Vertex Groups*, *Nearest Face Interpolated*, and apply it. Then paint, and look here first:
   - Under the arms: the nearest face there is often one of the body. The inner side of an arm belongs to the arm alone.
   - Trunk and head belong to the leaves `pelvis_vol`, `chest_vol`, `belly_vol` and `head_vol`, not to the bones above them. Only leaves squash.
   - Arms and legs belong to their `twist` leaves, and in the hinges to `shoulder`, `elbow`, `wrist` and `knee`. Those turn half as far as the hinge does, which keeps it thick.
   - Behind whatever swings: the floats of his necklace alone belong to `floats_*` and the knot to `knot`. The belly behind them does not, or it is drawn out in sheets when they fly up.
   - Nothing of the head belongs to `eye_*`, `lid_*` or `squint_*`. Those are for the eyes of step 3.
6. Give every hinge three loops, and the belly 28 points round.
7. Every point belongs to a joint, to four at the most, and none to `root` or to a socket.
8. Delete what is left of the grey body and export a GLB: *Skinning* on, *Animation* off, no compression. The order and the roll of the joints, the units and the way up do not matter.
9. Drop it on the page. It says that it is rigged to these joints and fits, or what is wrong: joints renamed or moved, points without weights or on the root, a mesh that is not bound, too big, out of its place or inside out, left for right, the grey body still in it. Then go on with step 9 above, with your own file.

## What to look at in motion

**Then …** puts acts in a row: most faults show where one runs into the next. Without *The sea, the logs and all the rest* nothing stands in the way.

| Skin | Acts | Look for |
|---|---|---|
| King | `boomUp`, `slamUp`, `lobUp` | Wings under the arms, shoulders and wrists |
| | `idle`, `giveUp`, `winded`, `laugh` | His face: no second eye beside ours, lids that shut clean, tusks whole |
| | `crouch`, `sit`, `throne` | Knees and belly through the sail |
| | `wedged`, `sweep` | Both fists round the staff |
| | `crowned`, `winded` | The band on the skull, and the top of the head as the player lands |
| | `afloat`, `topple` | Soles, chin, the back of the sail |
| Staff | `slamUp` → `slam` → `wedged` | The bend, and the tip in the log |
| Grom | `flat`, `crouch`, `lunge`, `cheer` | The eyes orange, the hat on, the feet whole |
| Stool | `struck`, `breaks` | A level top, six closed wedges |
| Coconut | `coconut` | No white before it bursts |

In the game look for him wet after `flounder`, white for a moment at a hit, and lit up where he is open. Where he stands before the player he is full of small holes, so that one never loses the player: that is meant so, and no fault of the model. All four work on any skin.

## Never change

- A joint's name or place. `tools/king-tide/rigs.json` pins them and `npm run check:tide-rigs` compares. A rig that has to change needs a new `TIDE_CONTRACT`, and its skins have to be made again.
- The scale of a bone, or keys on one. The game moves them.
- Orange and cyan. Orange hurts and cyan is a chance, everywhere in this fight. Keep both off every skin.
- What he is: a blue-grey sea ogre who wears what the tide has washed up. No feathers, no leaves or grass, no paint or lines on his face, no masks, skulls or carved faces, and no human skin.
- The geometry for the distance. A skin is drawn whole from everywhere.

## Where it is

`src/boss/tideSkin.ts` hangs a file on the bones by name and keeps the grey body on if it does not fit. Metal in a material is ignored, for there is nothing on this beach to mirror. The rigs are in `tideKingRig.ts`, `tideRegalia.ts`, `tideGromRig.ts` and `tidePropRigs.ts`. The page is `tideReview.ts` and `tideReviewStage.ts`. The fitting is in `tideFit.ts` and `tideStance.ts`, what will tear and what is wrong with a rigged file in `tideStrain.ts`, the pictures, the sheet and the files that go out in `tideHandoff.ts`, and what is said of each rig in `tideRigNotes.ts`. None of the page's code is in the game.
