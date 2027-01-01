# Coconut Joe

Joe is a floating coconut head. Both sockets and the mouth are empty.
His brows, lips and the tilt of his shell carry the performance. Bone Man
is the skater in both scenes.

- [BUMBA Man!](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=utu-boys&cutscene=bumba-man) · Joe winds up Bone Man, then laughs as the skater scoops up his board.
- [One Little Pop](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=beachfront&cutscene=coconut-joe) · Joe's lesson goes a little too well.
- [Face Lab](https://kiranmatthews.github.io/Prototype-Fork/coconut-joe.html?take=challenge) · Watch the entire delivery on Joe alone.

Find all three in Character Lab under **Coconut Joe**. Enter **The Utu Boys**
on Quagmire Caverns to see **BUMBA Man!** before the fight. On Motu Motu,
**Banana Bay** opens with [Storm's boilene line](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=banana-bay-greybox&cutscene=storm).
The Island Map and Level Select use the same openings. Finishing or skipping
returns control to the player. **One Little Pop** stays on the original beach.

## Direct a performance

Start the local game with `npm run dev`. Use the following paths under the
server's base URL.

| Path | What to look for |
| --- | --- |
| `?playtest&level=utu-boys&cutscene=bumba-man` | The five-shot challenge. The board taps the slab at 6.30 s and reaches Bone Man's glove at 6.70 s. |
| `coconut-joe.html?take=challenge` | **Bumba** plays the 10.6 s Denzel take. Try **Play in game** to see it in context. |
| `coconut-joe.html?take=challenge&t=3.84&yaw=40` | Step from the held B through the release and the second lip seal. |
| `?playtest&level=beachfront&cutscene=coconut-joe` | Listen for the board hitting the ground just as Bone Man takes off. |
| `coconut-joe.html` | **Dialogue** plays the 16.6 s lesson. **Reactions** plays the 9.2 s silent double take. |
| `coconut-joe.html?t=9.1&yaw=40` | Step through the two closures in “pop”. |
| `coconut-joe.html?take=reactions&t=3.4&yaw=90` | Check the projection of the rounded lips in profile. |
| `coconut-joe.html?clean&t=12.4` | The laugh with all controls hidden. |

In Face Lab, press **Space** to play, **←** or **→** to step one frame,
**L** to loop and **C** for captions. Use the speed menu to slow playback.
Drag to orbit and pinch or scroll to zoom. **1**, **2** and **3** show
front, 40° and 90°. **0** fits the head. **H** hides or restores the UI.
Double-click the clean view to bring the controls back.

### BUMBA Man!

**Spoken**
“Mi thought yuh name was Bone Man, not BUMBA Man! Pick up yuh board an’ show dem Utu boys who run tings!”

**Caption**
“Me thought your name was Bone Man, not BUMBA Man! Pick up your board and show them Utu boys who run things!”

The uploaded recording begins 450 ms into the take. Its tempo and pitch
stay intact. The five caption cues follow the two clauses, the pause for
laughter and the much faster second sentence. Compare the held B at 3.64 s,
the release at 3.95 s and the short M at 4.39 s. The last chuckle ends
in a wink. [Speech and gesture keys](../src/character/coconutJoe/bumbaMan.ts)
are in seconds, measured from the start of the scene.

### Pose Joe

Open **Face controls** and try **Listening**. Turn on **Handles** and drag a
brow, opening, lip, corner or jaw. The link button moves paired handles
together. With a handle focused, use the arrows for 5% steps or hold
**Shift** for 1%. Choose **Live take** to work over a performance. A changed
slider holds its value through the take. Double-click it to release it.
Play or scrub to leave an isolated expression. Undo and redo work on pose
edits. Use the camera for a transparent PNG or save the face as JSON before
closing the tab. A pose contains facial weights. A take also carries motion,
elasticity and optional audio.

### Animate in Blender

Open [Coconut-Joe.blend](../art/coconut-joe/Coconut-Joe.blend) in Blender 4.3.
Both voices, ink, coir grain and two design sheets are packed. The viewport
filters fine grain for scrubbing. **F12** uses the full 4K textures.
The face evaluates with Python auto-execution disabled. The **START HERE**
text inside the file lists the controls.

| Workspace | Use |
| --- | --- |
| Acting | In Pose Mode on **Animate Joe**, select a coloured handle and press **G**. Slide it along its rail. **Alt G** releases a selected handle. |
| Timing | Check the profile and front together against the audio waveform. |
| Portrait | Check the camera. **F12** renders with ink, contact shading and rim lights. Disable Compositing for alpha. |

The three takes run at 60 fps. One Little Pop occupies frames 1–996, Double
Take 997–1548 and BUMBA Man! 1549–2184. The frame after each strip is its resting endpoint. In the
NLA Editor, enter the matching **Acting** and **Drift** strips to edit
their keys. For a new performance, save a copy, disable Preview Range and
start at 2197. Key locations on the control bones and the transform of the
**Coconut Joe** mesh for nods and turns. Use **Place Joe** for scene
placement. Left and right always refer to Joe's sides.

Both rigs accept [the 65 named channels](../src/character/coconutJoe/controls.ts),
including all 48 names from Storm. The amber expression handles combine
several channels at once. Regular rails run from 0 to 1. The four
secondary-motion controls run from −1 to +1. Try a short compression,
a smaller spring back and a delayed tip bend. Bring all four to zero
to settle. The game amplitudes live in the `coconut-joe` profile in
[elasticity.ts](../src/animation/elasticity.ts).

| Speech | Use |
| --- | --- |
| A | Seal for M, B or P. Lead the sound slightly and hold until the release. |
| B / C | Narrow for S or Z, then spread for E. |
| D | Open the jaw for Ah. |
| E / F | Round for Oh, then narrow and push forward for Oo. |
| G / H | Tuck the lower cushion for F or V, or lift the upper edge for L. |

Joe's three coconut holes stay empty. At rest, the sockets are about
nine tenths as tall as they are wide, with a slightly flatter lower edge.
Keep that outline through ordinary speech. Lead questions with a raised brow.
Use both lids for a blink or laugh. In BUMBA Man! the wink is Joe's
answer after the last line. The gaze channels steer the cuts.

Rounded speech rolls the corners forward. On a stop, the two cushions
meet at the same depth. Keep the black linings and the lips together
when editing the surface. The crest bends independently above the rigid
bone pin.

### Exchange takes and poses

Run these examples from the repository root. Use new output filenames.
The bridge never saves over the master. Its explicit script runs locally.

```sh
blender -b --factory-startup --disable-autoexec art/coconut-joe/Coconut-Joe.blend \
  --python-exit-code 1 -P tools/coconut-joe/transfer.py -- \
  --frames 1 997 --name "One Little Pop" --sound --output /tmp/pop.json
```

Load the result in Face Lab with **Load pose or take**. **Custom** plays the
take through the live solver. Supply both endpoints, up to 60 seconds at
60 fps. For Double Take use `--frames 997 1549` and omit `--sound`.
For BUMBA Man! use `--frames 1549 2185 --name "BUMBA Man!" --sound`.
Sound is an opt-in 48 kHz mono mix. No external audio URLs are loaded.

To go the other way, save two expressions from Face Lab as
`/tmp/listen.json` and `/tmp/wink.json`. Key both in a new copy.

```sh
blender -b --factory-startup --disable-autoexec art/coconut-joe/Coconut-Joe.blend \
  --python-exit-code 1 -P tools/coconut-joe/transfer.py -- \
  --put 2197 /tmp/listen.json --put 2227 /tmp/wink.json --output /tmp/reply.blend
```

The browser and the Blender master have separate implementations of the
same surface. The bridge transfers animation values. If a rig formula,
rest mesh, elasticity default or published performance changes, update
both implementations and run the master comparison below.

## Runtime

- [CoconutJoe](../src/character/coconutJoe/index.ts) owns the material and
  one indexed surface of 29,902 triangles. The outer ink pass reuses that
  geometry. There is no distance swap. Attach `root` to the scene and
  let `performJoe(joe, 'dialogue', seconds)` animate `pivot`. For direct
  posing, use `joe.apply(weights, flex)`. Call `joe.dispose()` on removal.
- [Facial geometry](../src/character/coconutJoe/features.ts) builds the
  three openings on the shell. A signed-area test keeps the face from
  folding when the lip gets squeezed against a raised cheek. [The ink
  shader](../src/character/coconutJoe/ink.ts) draws the grain across
  moving charts. Normal sharing across texture seams keeps the silhouette
  stable. The game uses four samples for this scene on supported desktop
  render targets up to 2.5 megapixels. Larger and touch views keep their
  native pixel dimensions and the full geometry.
- [One Little Pop](../public/characters/coconut-joe/one-little-pop.json) and
  [BUMBA Man!](../public/characters/coconut-joe/bumba-man.json)
  use a spawnable with `appearance.head` set to `coconut-joe` and
  `appearance.joeTake` set to `dialogue`, `challenge` or `reactions`. The sequencer loads the
  character on demand. Use the head pitch, yaw and roll in a procedural
  acting beat to aim Joe at a scene partner while preserving his nods.
  [The performance](../src/character/coconutJoe/performance.ts)
  and [speech keys](../src/character/coconutJoe/oneLittlePop.ts) are
  sampled from absolute time. The mix with quiet surf and the board cue
  is the scene clock. The lab uses the same voice alone.
- [DeckStance](../src/cutscene/deckStance.ts) fits the board to the ground,
  the soles to the curved grip and the tail strike to the rear axle. The
  preview borrows the skater. Its fitted shoes and shorts use temporary
  geometry and are released on exit. The animation leaves skating physics,
  saves and the level source alone.
- [BoardPickup](../src/cutscene/boardPickup.ts) is for the primary skater.
  Set `deckStance` and give `pickupAt` in seconds. The skater steps on the
  tail, the board pivots and the arm reaches ahead of the catch. The
  fingers wrap around the nose at staggered times. Joe's actor owns only
  the coconut head.

## Checks

```sh
node tools/coconut-joe/test-joe.mjs
node tools/coconut-joe/test-stance.mjs
node tools/coconut-joe/test-master.mjs
node tools/coconut-joe/test-browser.mjs http://localhost:5173/
```

Use the actual running server URL including its base path for the last
command. Set `CHROME_BIN` if needed. The master check needs Blender on
PATH or `BLENDER_BIN`. It opens a copy in a clean folder, compares evaluated
vertices, inserts two poses and plays back exported data through the
browser rig. Set `JOE_FRAME_STEP=1` to compare every frame. The regular
face check covers all three clips, seam continuity, lip and eye closures,
the Storm mapping and paired controls. The stance test uses the game
skater and checks contacts through the jump and pickup, seeking and cleanup.

## Asset record

[Key art](../art/coconut-joe/joe-key.webp) and
[expressions](../art/coconut-joe/joe-poses.webp) are original ImageGen
modelling studies. The palette combines surf-skate ink, a warm side light
and a cool edge. [The painted coir](../public/characters/coconut-joe/coir.webp)
is also from ImageGen. **BUMBA Man!** uses the supplied ElevenLabs Denzel
recording. Sound supplied the voice for **One Little Pop**, the surf and
the board effects. The two scenes have separate audio masters.

The shell starts with the largest connected pod of the project's Tripo
Studio Smart Mesh [barrel cactus](../public/desert-canyon/plants/barrel-cactus.glb).
[Its manifest](../public/desert-canyon/plants/manifest.json) records task
`5e59e45d-1797-4d94-83f4-5fadbf5e7b3b`, 4,341 source triangles and
100 mesh plus 10 texture credits on the original job. The Tripo web app
was inaccessible during this brief. Reusing that source cost zero new
Tripo credits. [fit_husk.py](../tools/coconut-joe/fit_husk.py) resculpts
the pod as a 96 × 49 radial field. Run it from the root with Python 3,
NumPy and SciPy to rebuild `husk.bin`. The facial loops, topknot, rig,
drawn surface and animation were authored for Joe. No new provider rig
was generated. The master and studies stay in `art/`, outside Pages.

| File | SHA-256 |
| --- | --- |
| Tripo source GLB | `50e11a7afd0603ce30e186cbb9ffabc258a8fa9c3984f2eb2ad68a0eceff52a0` |
| husk.bin | `dee58f667cbed1ee40d6247d4841a9333aab2b879c01da153b1b5161f2f1e4da` |
| Coconut-Joe.blend | `6dbdda18788afff3e6ef630826673c48ec7f911364721d5cffb4b7a4c5c06a5f` |
