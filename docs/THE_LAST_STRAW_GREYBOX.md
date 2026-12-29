# The Last Straw: Hank Haywire (Grey Box)

Open it with `?playtest&level=the-last-straw`, or from Maynard Quay on the Island Map. `K` and `L` step through its four starts. Check: `npm run check:hank-haywire` (or one part at a time: `rules`, `hands`, `fight`, `stops`, `deaths`, `verbs`, `look`), and `node tools/test-hank-rig.mjs` for the rigs.

Two kites over the wheat at Mayfield, and somebody hanging from each. Hank is a scarecrow, a head taller than the rider. Every one of his ten points is taken by swinging into him.

## The fight

| Stop | Health | What it asks of the swing | What happens |
|---|---|---|---|
| 1 The reap | 10 to 7 | Lean | A ramp throws the rider up. Hank draws back and comes through one half of the air with his scythe. The other half is clear. The scythe takes him round and round until he hangs wound up in his own wire, and the swing back is the blow. One pass, then two, then three. |
| Road | | Hop or spin | Crows skim up the road. They knock him about and do no worse. |
| 2 The patch | 7 to 4 | There and back | Strings of pumpkins at the side the rider is on, each lit as he tops out there, so leaving it is a push at the right moment. Hank winds himself up at 66 degrees, then at 87. The last pumpkin is green and is sent back three times, from 60, 76 and 86 degrees. It hangs there for 1.6, 1.4 and 1.3 seconds, whether he comes or not. |
| Road | | Jump | Two rows of bales in hot wire, which kill, then a ramp of them. |
| 3 The live wire | 4 to 1 | Up | Two crows bring a wire. The first one is cold and only trips him. The next is live. It hangs in front of the rider and spits until he falls back from the top of his swing, then comes at him to meet him at the bottom. Jump is the way over. When it has gone by, Hank comes down on the other side in a tractor tyre, and the same move, with a whole swing behind it, carries the rider over its edge. |
| 4 Two sticks and a rag | 1 to 0 | Over the top | Hank cuts the rider's four lines, and his own with the same sweep. The rider hangs from the end of his wire and Hank is the kite. Lightning on the side the rider tops out on, crows to step on, then five times over the top, faster each time as the wire winds in. |
| The pole | | | Hank lands where he came from. The rider comes down on his board and rolls up to him. |

The rider stays in the air for a whole round. Each blow sends Hank out past the lens, and for about two seconds nothing is asked while he counts what is left of him where it can be seen. A good run takes a little over two minutes, three quarters of it in the swing.

The stick is a push. Held, it carries the rider out to 40 degrees and leaves him leaning at 23. Turned at the end of a swing it gives 60, 78 and 100. Let go, he stops in under a second. A stick pushed off level, or a key held forward with it, gives the whole push. Jump hauls him 3.4 m up the lines for as long as his gloves hold, which is 0.9 s for a tap and 1.7 s at the most. Pressed again up there it only keeps him there for what is left of that, and he has to be down for a moment before the next one.

A blow falls as the rider tops out on the clear side, so a quick rider has a quick fight, but never before he has had time to see it. Whoever leaves the red as he sees it and holds is never struck, from any state of the swing and more than half a second late. `rules` checks that for every attack and every run of them. Each death in a round makes its warnings 11 per cent longer, up to a third, and after two chances let go by the next is easier. An opening does not shut while the rider is on his way up to it. In the last act the wind takes him under the arms, a little more with every bolt after the third.

To make all of it harder or easier, change `long` in `hankFight.ts`: every warning goes through it. To make one round harder, change its tells (`reaps`, `patch`) or its table (`WOUND`, `TYRE`). `LAPS` is how often he goes over the top.

## Colour key

| Colour | Meaning |
|---|---|
| Red | What kills: air about to be struck, a live wire, a bale. What is marked is what is struck |
| Pale cream | What only knocks the rider about: the cold wire, the eyes and beak of a crow about to be flown into |
| Black arrowheads on the road | A crow is coming along here |
| Green sight | Put your feet here. Round Hank's middle it is a ring with nothing in it: boots anywhere on him count. Over the wire and over the edge of the tyre it has arrows climbing up to it: be higher than this. A pale one on the other side: swing back there first. It blinks in the last second |
| Green arrows round the circle | Over the top once, and on over it |
| Amber | The ramp that throws him up |
| Everything else | Safe |

Keep red and green off everything else, grass and shirts included.

## Where things are

| File | What it holds |
|---|---|
| `src/boss/hankFight.ts` | The rules: every place, time and act as numbers. No drawing and no sound. Tune here |
| `src/boss/hankEncounter.ts` | Where the rules meet the game: the rider, the kite, the lens |
| `src/boss/hankStage.ts` | What every part is given and has to do |
| `src/boss/skinRig.ts` | How a rig is made: joint table, sockets, grey box, dress |
| `src/boss/hankWardrobe.ts` | Which finished model goes on which rig. Empty for now |
| `src/boss/hankRig.ts`, `hankProps.ts` | Hank and his things, as rigs |
| `src/boss/hankActor.ts` | His acting |
| `src/boss/hankKite.ts`, `hankCrows.ts`, `hankThrows.ts` | His kite and all that is wire, the crows, what is thrown and rolled |
| `src/boss/mayfield.ts` | The land, the sky and the light |
| `src/boss/hankFx.ts`, `kiteFx.ts` | The marks, the green sight, straw and dust |
| `src/boss/hankRelics.ts` | What each end leaves on the rider: a pumpkin over his head, current, soot and smoke |
| `src/boss/hankVoice.ts` | What is heard |
| `src/kiteRoute.ts` (`KitePendulum`) | The swing itself. Nothing but an encounter can ask for it, and the kite's own courses fly as they did |

## Putting a skin on it

Everything that has to be modelled is a rig already: bones with names, sockets where things meet, and a grey box at final size. The fight only ever moves bones and asks for sockets, so a finished model changes nothing but the look.

1. `npm run export:hank-rigs` plays the fight and writes each rig as a `.glb` into `art/hank-haywire/rigs/` (not committed, half a minute to make again), and `rigs.json` with what the files cannot say: both ends and the front of every bone and how far the fight takes it, what each socket is for, budgets and notes.
2. Model over the grey box, on the bones it came with. Metres, Y up, face to +Z, his own left on +X. Keep the bones where they are and called what they are called. Any order will do, and so will a frame around them that is turned or scaled, a mesh used many times, and a part that is mirrored. Leave the grey box (`Proxy ...`) out of what you save.
3. Put the file in `public/enemies/hank-haywire/` and its name against the rig in `src/boss/hankWardrobe.ts`.

**Try the weights in your own program.** `hank.glb`, `hank-kite.glb` and `crow.glb` have clips in them. `rest`, `empty`, `sail`, `arms up`, `elbows shut`, `head round`, `folded`, `seated` and `eyes shut, mouth open` each go from rest into the pose within a second. The rest are the fight as it was played: every act of Hank's by its name in `hankFight.ts` (`struck` with a full body and an empty one), the crow by what it is about, and the kite. Where a thing goes, and how it is turned as a whole, is not in them.

**What the game says of a file.** It keeps the grey box, and the console says why, if there is weight on a bone it has not got or on none at all, if a joint is further out than a fifth of its own bone (10 cm at the most), if it is under half or over twice the size, if it has half as many triangles again as the budget, or more than 30,000. It wears it, and says so all the same, if a joint is more than 2 cm out, the size is off by a quarter, the budget is passed, or a grey box was left in it and has been passed over. A thing on one bone needs no skin at all, so a hat can be a plain mesh.

| Rig | Bones | Triangles, now and at most | What to know |
|---|---|---|---|
| `hank` | 72 | 23,373 / 30,000 | 3 m tall. See below |
| `hank hat`, `hank cap` | 1 each | 2,324 / 3,000 and 1,700 / 3,000 | Sit on his `crown`. The cap is the green pumpkin after it lands on him |
| `hank scythe` | 1 | 1,648 / 4,000 | The shaft runs through `grip_a` and `grip_b`, the blade ends on `tip` |
| `hank plank` | 1 | 1,988 / 2,000 | What he rides over the wheat |
| `hank reel` | 1 | 1,276 / 1,500 | Baling wire, on his belt at his right hip |
| `hank tyre` | 1 | 4,868 / 5,000 | Slung flat. He sits on `seat`, and `rim` is what has to be cleared |
| `hank kite` | 45 | 3,045 / 8,000 | Two poles, a quilt and a suit of long johns. See below |
| `crow` | 44 | 2,508 / 3,000 | One model for all six. Their builds come from the bones |
| `hank pumpkins` | 10 | 6,051 / 20,000 | Five, each with its own face |
| `hank green one` | 2 | 960 / 5,000 | The one that is sent back |
| `hank bales` | 6 | 11,016 / 12,000 | Four on an axle, three axles, and a metre past the road on both sides |
| `hank ramp` | 1 | 2,828 / 8,000 | The boards end on `lip` |
| `hank lantern` | 2 | 1,589 / 5,000 | The pumpkin that comes down over the rider's head |

**Bones with `_vol` in their name are bulk** (`belly_vol`, `lowerarm_vol_l`). Nothing hangs from them. The fight squashes, stretches and flattens them, and that is how Hank loses his straw: a leg each at the first two hits, his arms at the fourth and fifth, belly and chest at the seventh and eighth, and his head a little at the third and nearly all of it at the ninth. Weight sleeves, trouser legs, shirt and sack to them, and gloves, boots, stake and coat to the plain bones. No other bone is ever scaled. A limb that has to be longer has its next joint moved, so let the weights run smoothly across elbows and knees.

**A sleeve turns with the hand.** `lowerarm_twist_*` takes half of the hand's roll and has `lowerarm_vol_*` under it, so a cuff on that leaf and a glove on `hand_*` share it out. `upperarm_twist_*` does not turn. It only carries its leaf along as the arm grows longer.

**His coat is a kite.** `coat_*` and `tail_*` hang at rest. In the last act they swing outward, his arms go out along the cross, and the two halves have to meet the stake and make a diamond. Try it with the clip `sail` before painting.

**His face is sewn on.** Two odd buttons for eyes, a stitched mouth. `jaw` opens about its own X. `lid_*` comes up from below, is shut at 1.2 radians and goes on to 1.4. `brow_*` tilts about its own Z, and the straw of it is on `brow_vol_*`: at the third hit the left one is drawn in to nothing where it is, so it may be blended into his face.

**The kite's cloth is seen from both sides**, and is weighted to several bones at once. A patch that comes off is there twice. As cloth it is a mesh of its own called `tear_01` and so on, weighted as the rest of the cloth is, and it is hidden once it is off. As a scrap it is whole on the leaf `tear_01_vol`, which is nothing until then.

**What shines has a material called `Lamp`** (or `Lamp 2`, `Lamp 3`), and its emissive colour is what is seen: the faces of the pumpkins, the wire round the bales, the edges of the ramp. The fight turns it up and down. **What goes hot on a crow has one called `Hot`**: beak, feet and eyes. Any other material is kept as it comes.

**Red and green are taken.** Red is air about to be struck, bright green is where feet go. No shirt, patch or leaf in either.

The wires, the marks, the straw and the lightning are drawn by the fight and need no model. The fields are plain instanced meshes in `src/boss/mayfieldFarm.ts` and `mayfieldWheat.ts`; the crows sit on `Telegraph`, `Fences` and `Hedges` by name.
