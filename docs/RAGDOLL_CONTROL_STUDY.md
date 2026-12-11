# Skater balance, impacts and recovery

## The Beachside rope holds him again, and Replay can be pressed during a fall, 11 December 2026

The lab's **Beachside rope rail** incident had stopped showing what it was added for (see 7 December, below), and pressing **Replay incident** during its fall could kill the next take.

**The rope no longer held him.** On 9 December the board began to be drawn at 0.74 of its old size (`overallScale` in `src/skateboard/settings.ts`, `4fe4d6e8`). With that one value put back, that commit plays the 7 December take step for step. The smaller board changes his stance, and so the pose the rag-doll is released from. On the study's line he tripped flat onto the planks and got up the ordinary way in 1.88 s. Turned 2° to the right, the line pins him again. Of 24 headings tried, from 8° left to 8° right, all nine between 0.5° and 2.5° to the right hold him, and only two of the fifteen outside that range do. The rise now begins on step 99 and steering returns on step 162. That is 2.65 s from the trip, as the lab reads it. His hips are held 33 cm above standing height, and the largest vertical handoff step is 0.9 cm.

**Replay during a fall killed the next take.** There were two causes. First, a replay started his eased crouch, lean and idle sway (`chargePose`, `lean`, `idleAmp`) from wherever the interrupted fall had left them. The ride animation reads the first two, so the next take released the rag-doll from a slightly different pose, and the fall that followed was different. A respawn or reset now starts all three at rest. A take that follows a replay at any step is now the fresh take, step for step. Second, that different fall could reach the tapered end of a rope lashing, where some triangles have two corners in one place. The rag-doll's narrowphase divided by such a triangle's zero edge length. The one NaN contact turned every multiplier in the solve into NaN, and with them the rider and his bounds. A NaN box overlaps everything, so the blast box of a Nitro crate 375 m away killed him. A triangle without area is now tested by its edges, and a distance that is not a number makes no contact (`tools/test-bail-degenerate-triangles.mjs`).

## SkaterRagdoll performance pass on latest rail tightrope (`perf/skater-ragdoll`), 9 December 2026

Branched cleanly from `origin/main` (`4e4c9fc2`, including skinny-rail tightrope walking, zero-bounce live-ragdoll rail nutshots, rail Body Slams, and Shopify Skate sync) to optimize the production Cannon-es `New` / `Previous` ragdoll (`SkaterRagdoll`, `BailScenery`, `SkaterRagdollRig`) with zero visual, joint-limit, or rail-bail behavior regressions.

### Key optimizations

- **Flat CSR 3D spatial grid & static patch cache** (`src/character/bailScenery.ts`): Replaced Cannon's recursive `Trimesh.updateTree()` octree build inside exported `BailPatchMesh` with a flat CSR 3D uniform spatial grid (keeping `[0..triCount-1]` in `tree.data` and ascending order in `tree.aabbQuery` so `tools/test-bail-scenery-pruning.mjs` matches 900 rays and 2,036 ordered contacts bit-for-bit at 1.9% retained candidates), added scratch vertex/index reuse, and added a bounded LRU static patch cache (`STATIC_CACHE_MAX = 24`, invalidated on `WorldSolids` change, restoring `BAIL_SCENERY` collision masks after `passThrough()` and excluding `BAIL_RAIL_BODIES` and moving patches).
- **Zero-allocation scalar ragdoll narrowphase** (`src/character/fastRagdollNarrowphase.ts`, `src/character/skaterRagdoll.ts`): Installed a specialized scalar narrowphase for `Sphere-Sphere`, `Sphere-Box` (identity + rotated), and `Sphere-BailPatchMesh` (direct flat-grid traversal, Ericson closest-point-on-triangle, and coplanar contact merging at `dot > 0.96`), pre-transforming ragdoll sphere world centers once per substep and delegating thin steel rail bars (`BAIL_RAIL_BODIES`) and non-standard shapes to Cannon's stock narrowphase to preserve exact zero-bounce rail nutshot tuning. Replaced `SkaterRagdoll.begin()`'s `.some()`/`.vadd()` self-collision mask pass with a zero-allocation scalar loop.
- **Exact pose-accurate `captureBulk` & top-down `poseRig`** (`src/character/skaterRagdollRig.ts`): Precomputed bone-to-hips skinning matrices with exact scalar morph-target evaluation and an O(1) rigid-vertex box cache (keyed on bone0 matrix and morph influences) for shorts bulk capture, unrolled scalar world-space skull support scanning, added non-null-only socket lookup caching (`getCachedSocket`), and replaced 16 scene-root-walking `updateWorldMatrix(true, false)` calls per frame in `begin()`, `poseRig()`, and `seatJoints()` with top-down `updateMatrixWorldToStop(node, rider)`.

### Measured CPU speedups (headless Node benchmark, `origin/main` `4e4c9fc2` → `perf/skater-ragdoll`)

| Benchmark metric | Before (`origin/main`) | After (`perf/skater-ragdoll`) | Speedup |
| --- | ---: | ---: | ---: |
| Bail Yard `narrow` (per substep median / sum) | 0.265 ms / 507.3 ms | 0.027 ms / 120.7 ms | **9.8× med / 4.2× sum** |
| Bail Yard `worldStep` (median / p95 / max) | 0.569 / 1.628 / 48.25 ms | 0.299 / 0.808 / 6.76 ms | **1.90× / 2.01× / 7.1×** |
| Bail Yard `bodyStep` (median / p95 / max) | 1.434 / 3.687 / 53.25 ms | 0.902 / 2.168 / 9.60 ms | **1.59× / 1.70× / 5.5×** |
| Bail Yard `captureBulk` (median / max) | 1.677 / 10.47 ms | 0.701 / 2.50 ms | **2.39× / 4.2×** |
| Bail Yard `poseRig` (p95 / max) | 0.419 / 38.25 ms | 0.325 / 4.40 ms | **1.29× / 8.7×** |
| Beachside Run (19,932 solids) `firstImpact` tick | 92.29 ms | 36.25 ms | **2.55×** |
| Beachside Run `firstImpact` `rigBegin` | 25.79 ms | 6.18 ms | **4.17×** |
| Beachside Run `captureBulk` (cold bail #1) | 14.76 ms | 4.87 ms | **3.03×** |
| Beachside Run `bodyBegin` | 10.48 ms | 0.99 ms | **10.6×** |
| Beachside Run `bodyStep` (p95 / max) | 2.520 / 15.24 ms | 1.277 / 6.50 ms | **1.97× / 2.34×** |
| Beachside Run `playerStep` (median / max) | 6.66 / 92.29 ms | 4.93 / 41.64 ms | **1.35× / 2.22×** |

All 13 focused regression suites (`test-rail-tightrope`, `test-bail-scenery-pruning`, `test-skater-ragdoll`, `test-ragdoll-proportions`, `test-bail-smoothness`, `test-bail-obstruction`, `test-skater-joint-limits`, `test-bail-support-pruning`, `test-ragdoll-recovery`, `test-bail-recovery-interruption` 120/120 cases, `test-break-apart`, `test-wipeout-policy`, `validate-ledge-traversal`), `tsc --noEmit`, `vite build`, `check-release-size.mjs` (`996,270,503 / 1,000,000,000` bytes), and MAX/native Chrome smoke tests on `/bail-lab.html` (`New` mode) and `/skate/` passed with zero console errors.

## Beachside rope-rail recovery and joint limits, 7 December 2026

The Beachside Run recording contains 5,204 input frames. On a fresh load both wooden-boardwalk crashes recovered. A change of less than a metre at the second approach reproduced the reported lock on the seaward rope. The rider hung head-down, with his torso carrying the load and his feet off the planks. His root travelled less than three centimetres while the solver reported over four metres per second. The previous active solver was still refusing to get up after 720 steps (12 seconds).

New measures the motion of the gameplay hull and the physical centre of mass relative to the supporting surface. A sustained load with little displacement or change in posture starts the existing get-up. Steering or recovery input shortens the wait. Leaving the floor or continuing to roll resets it. Replaying the previous solver’s captured entry pose and momentum, the rider stood on the same planks in about 2.3 seconds, kept his life and could steer inland and back. The hips now lower as the feet take weight even when the hips start above full standing height. The vertical jump at the handoff to locomotion fell from 63 cm to about 1 cm.

The permanent test also drives a fresh collision into the rope with the production animation and its bone axes. With the rider’s hips 32 cm above standing height and controls released, the rise began on step 105. Full steering returned on step 168, 2.75 seconds after impact. The largest vertical handoff shift among the pelvis, head and both ankles was 0.9 cm. Disabling obstruction recovery leaves this rider pinned. Removing only the elevated-hip correction makes the ankle miss the handoff limit. The rope can still pass through the right hand briefly during the push-off.

Knees and elbows now fold around the posed joint’s anatomical axis. For joints that move in several directions, the solver measures bend, sideways movement and axial twist separately in the parent bone’s frame. A backward or deeply folded entry pose converges toward the stop under load. The fall retargeter also measures a forearm or shin along its own bone, so turning a hand or shoe preserves the limb’s length.

| Joint | Measured travel under opposing test impulses |
| --- | --- |
| Knee and elbow | Knee −2° to 144°. Elbow −3° to 148°. Off-axis yield about 1°. |
| Hip and shoulder | Hip flexion 122°, extension 22°, inward/outward spread 29°/50°, axial twist 38°. Shoulder axial twist 81°. |
| Wrist and ankle | Wrist flexion/extension 76°, sideways 25°/35°, twist 38°. Ankle pitch 30°/54°, yaw 23°, roll 26°. |
| Spine and neck | Lower and upper spine swing 19° and 23°, twist 13° and 19°. Neck pitch 55°, sideways 41°, twist 66°. |

These are the results of 160 isolated two-body trials at 120 Hz. Whole-body collisions can briefly push a joint past those angles. The solver corrects it over subsequent steps. The smoothness and proportion checks also measure the drawn skeleton through manual, grind, rail and wall bails.

### CPU cost on Beachside Run

Chrome rendered at the native 2,880 × 1,462 game resolution with the production rider and all 19,932 registered course solids. Across 96 common falling ticks in the recording’s two boardwalk incidents, median player-update time fell from 10.15 to 3.15 ms and p95 from 20.3 to 5.4 ms. The first post-impact tick fell from 108.0 to 41.1 ms. Those timings cover the CPU time in `Player.step`. The first impact can still miss a 60 Hz frame.

The detached board now clips the triangles crossing its fracture plane directly, retaining its vertex data and material groups. Nearby collision meshes build their edges in one pass. Queries skip disjoint subtrees and triangles before the narrow-phase solve. The comparison matched 900 ray casts and 2,036 ordered contacts while reducing candidate triangles from 402,496 to 19,304. Finite foot, glove and head clearance checks reject geometry entirely above the plane. On 64 glove poses this avoided 222,658 skin samples and preserved the contact results.

The playable lab includes the rope from the production Beachside course. Select **Beachside rope rail** and switch between **Classic** and **New** to repeat the approach. The normal rolling, manual, stair, airborne and other trials remain in the small yard. [Play the rope rail](https://kiranmatthews.github.io/Prototype-Fork/bail-lab.html?incident=boardwalk&camera=side)

## Falls and get-ups without throws, pops or flicker, 2 to 3 December 2026

Feedback: bails could still use significant tidying, "especially glitching and sudden flickery movement". This
pass measured what is drawn, a step at a time and at the poses the renderer draws between two steps, over the
eleven bail-lab incidents, and removed what the measurements found. The measures are now a regression test,
`tools/test-bail-smoothness.mjs` (part of `check:skater-bails`).

| Worst over the eleven lab incidents | Last release | Now |
|---|---|---|
| what is drawn between two steps, off the straight line between them | 20 to 70 cm | 0.6 to 11 cm |
| the whole of him thrown in one step | 9 to 44 cm | 2 to 17 cm |
| the whole of him raised to keep his skin out of the floor | 26 to 48 cm | 1 to 6 cm |
| that raise arriving or leaving in one step | 13 to 35 cm | 1 to 5 cm |
| getting up, a joint thrown in one step | 23 to 88 cm | 6 to 19 cm |
| his trunk drawn away from where it is solved | 11 to 60 cm | 0 |
| a hand, foot or head turned one way and back the next step | 12 to 40 times in five of the incidents | 0 or 1 |

(The 17 cm is the run-out's step-off, a stumble drawn by the game's own poses: the second foot going down. In New
its first steps are eased from the pose he rode in; that was 44 cm. Between steps, the 9 to 11 cm are the first
step of a hard hit: a fast arc, not a miss.)

What was wrong, and what was done about it:

- **He was drawn a step ahead of his own limbs.** His turn is carried in a matrix written once a step, and the
  renderer moves everything else part of the way between steps. In every frame between two steps the whole of
  him was where the next step had him and his limbs were not. His turn is now drawn part of the way as well.
- **He was thrown when the game moved its point.** A stair's riser or a wall puts the game's own point somewhere
  else in a step. He no longer goes with it as one piece: it reaches him through the solver, in his own time.
- **The whole of him was raised to clear whatever was lowest**, without limit: a hand and a half over the floor
  when he sat, because his shorts hang that far. The raise is now a hand's breadth at the most and is eased. His
  shorts are cloth that the floor hides. A hand or a foot in the floor is brought out by that arm or leg alone
  (a shoe on its toe or a glove on its fingertips is laid over about its own joint first), and his head by his
  neck.
- **One shoe shook through the whole of every fall.** The foot's turn about its own length was held by the
  solver library's twist limit, which reads ankle swing as twist. That foot turned faster than 40 radians a
  second (up to 105), there and back, in 300 steps of the lab's falls; his other foot in 11. No joint moves when
  a shoe does that, so a test of joints did not see it. The foot now has a soft stop of its own (8 steps now,
  and those are landings).
- **A limb's twist stop turned the two bodies about different lines.** It took the parent's axis from the pose
  he was let go in. Once the limb had swung the stop pushed on one body and did not take it from the other, and
  a foot knocked out of line was spun off its shin. Both are now turned about the limb's own length as it lies.
- **Getting up, a held limb changed its mind.** The pose under the get-up is the game's own, and a limb's joints
  are turned from that to where its hand or foot is held. There are two ways round, and which was the short one
  changed from step to step: an elbow or a knee went half way round in a step, and a hand let go by degrees went
  most of half a turn in one. Each held limb is now solved from how it was solved last, weighed afterwards, and
  the weighing follows the same way round. A turn read back from a joint in his frame is not quite a turn (it is
  a twentieth short for a foot); it is made one before it is written back.
- **Getting up, things went into the floor on the way.** Feet were taken hold of a tenth of the way in and
  dipped before that. A knee pointed at the floor went into it when his leg folded. His head went a hand's
  breadth under when his trunk was laid square. Feet are held from the first step, knees and elbows are turned
  up clear of the floor about the line of their limb, and the bulk of his head counts when his trunk is laid.
- **A planted hand passed its own shoulder.** His wrist came within a hand's breadth of the joint, the line of
  his arm swung a quarter turn in three steps, and his elbow went with it. It is his wrist that is kept clear of
  his shoulder now (it was his palm, which is a hand's length away), and his elbow is aimed off his arm's true
  line.
- **A straight arm with its fingers in the floor swung a foot sideways** to lift them a hand's breadth. A
  straight limb is now bent the way an elbow or a knee bends.
- **A fall taken up again out of a get-up lagged the solver.** Every drawn joint was held to 15 radians a second
  for the whole of such a fall, so limbs were drawn a forearm's length from where the solver had them whenever
  they moved fast, which is when they land. That limit now lasts the first third of a second.
- **Stopped for good, he kept his pace.** The game's point runs into a wall low enough for him to go over the top
  of, and he is held where it is. He tumbled on the spot at fifteen metres a second, bounced as high as a room
  and took over four seconds to lie still (323 steps for the low wall of `tools/test-break-apart.mjs`, which
  allows 300; 190 in the last release). Once the game's point has made less than a third of his travel for a
  tenth of a second, his pace that way is taken from him: 135 steps.
- **A floor that had gone was still there for the solver.** Dropped through a pad that vanished, he was left
  hanging from it by whatever had not got through, and never came to rest. What the game's point has fallen
  through is no floor of his.

Interrupted get-ups (the 120 cases of `tools/test-bail-recovery-interruption.mjs`, measured with the same probe
on both builds):

| | Last release | Now |
|---|---|---|
| the solver's joints more than 25 cm apart | 60 cases | 3 |
| a foot turning faster than 100 rad/s | 60 cases | 3 |
| frames to control again, mean and longest | 110 and 232 | 93 and 163 |
| anything of him more than 1.2 cm in the floor (the game's own measure) | none, by hanging over it | 2 cases, 3.5 cm at most |

That test used to pass because the unlimited raise kept everything out of the floor. It now measures with the
game's own skin clearance (`Player.bailSkinClearance`: cloth is not counted), asks that nothing of him is more
than 2 cm in the floor while he gets up again (0.6 cm at the worst), allows a hard landing a hand or a knee
through the floor in a tenth of the cases, and holds the solver's joints together.

Not changed: at the end of a get-up at speed the game drops its run lean in one frame (9 to 11 cm of the whole
of him, in Classic too); the run-out is still a stumble drawn by the game's own poses.

### The comparison is kept

The [bail lab](https://kiranmatthews.github.io/Prototype-Fork/bail-lab.html) switches the same falls between
**Classic** (the bails as they were before the GTA IV and Delirium study) and **New** (the latest), at the top of
its page. The game's MENU panel links to it (BAIL COMPARISON) under the labs directory.

It opens on the game's own camera, so either side is seen as it is in play: the course camera, kept for labs in
`src/corridorCamera.ts` and matched to the game's frame for frame. The Camera menu keeps the lab's closer views
(trackside, front quarter, chase) for looking at a limb.

Classic has to stay what it was for that to mean anything, so it was measured: every lab incident in Classic,
step by step (the root and thirteen joints), on this build against the last release, with the same random
numbers. This pass had changed one thing in it, the run-out's first steps (the step-off was eased from the pose
he rode in, and its foot put down over four frames). That is now New's only, and Classic is the same in every
step of all eleven incidents.

It was also measured against the game as it stood before the study: the last commit before the articulated
skater and the lab were built (1 December, 2e6c7951), driven by the first lab's own nine incidents, each run on
its own in a fresh game.

| Incident | The comparison release's Classic (d7aee3d1) | Classic today |
|---|---|---|
| Rear manual, nose manual, slow step-off, rolling release | the same in every step | the same in every step |
| Low rail trip | the same in every step | the same in every step (the lab's bar is set as a trip hazard) |
| Wall impact, tall drop, bridge fling | the same in every step | the same in every step |
| Grind slip | the same in every step | the same from its ninth step on, the whole fall included |

The grind's first eight steps (0.13 s, as he is put on the rail) differ by 37 cm at the most: the
fixture stands him under the grind rail for a step before it puts him on it, a rail has always put him out from
under it, and by how far changed with the rails release (72 cm then, 35 cm now). That is the rail's rule, in
both modes, and not the bail. The same goes for the low rail under the old fixture: without the trip setting he
vaults the bar, in both modes.

Two things to know when repeating this. Run one after another in one game, the wall, the drop and the fling
come out different (65 to 86 cm) once an earlier incident has differed: what a fall leaves behind carries into
the next, so each is compared on its own. And today's lab hands its rolling release a measured speed and spin
(5.811 m/s, where the first lab had 5.8 and none), in both modes: an input of the incident, not the bail.

## His own proportions, whichever way up he is, 2 December 2026

Feedback on the fall repair: better, but limbs still deformed beyond what a body shows. Measured, it was not the
joints. It was the frame he is drawn in.

The rider sits under a node that carries the character's proportions as a scale, and that scale is not square:
1.18 across, 1.36 up. Every turn of the rider or of a joint is made inside it. A turn made inside a frame like
that is not a turn of what is seen, it is a shear. Standing, nothing shows. In a fall it was most of what was
wrong with the picture:

| What was drawn, against the same segment stood still | Before | After |
|---|---|---|
| a thigh or a shin through a fall | 0.81 to 1.03 | 0.90 to 1.06 |
| an upper arm or a forearm through a fall | 0.85 to 1.05 | 0.93 to 1.11 |
| any of them through the get-up | 0.76 to 1.09 | 0.87 to 1.14 |
| his hips apart, falling off a deck | 1.30 to 1.50, for the whole fall | 1.30 as he lets go; 1.08 at most from 0.4 s on |

(Before and after over the eleven bail-lab incidents, with a scratch probe; `tools/test-ragdoll-proportions.mjs`
now holds four of them to it. What is left is the squash of a landing and the get-up pose's own. The forearm's
high figure is its length hanging straight, against a resting pose in which it is bent.)

Laid flat he was a seventh shorter and as much thicker than he stands, and each limb grew and shrank as it
swung. Three things are changed, all in the drawing (`SkaterRagdollRig`); the solver and gameplay are untouched.

- **The turn of the whole of him is made outside the frame.** His own matrix is the turn carried through the
  scale (inverse scale, turn, scale), so what is seen is his standing shape, turned. It is set wherever the
  rig poses him, through the fall and the get-up, and he has his ordinary matrix back when the rig is restored.
- **Each segment keeps the length it stands with**, whichever way it lies in his own frame: its length control
  makes up what the frame would take or add (`standing`). In the fall that is part of `strain`; in the get-up
  it is a factor on the pose's own lengths, measured at the end of each frame as his hands and feet have his
  limbs and applied in the next pose's length pass, and it is handed back to the game's pose over the last
  fifth of the rise.
- **What the pose he fell from had done to him is let go.** The skating stance sets his hip sockets a third
  further apart and can leave a segment stretched or squashed. Those were held for the whole fall. They now go
  back to the rig's own in its first quarter of a second.

The squash of a hit and the stretch of its recoil are kept, at about half what they were (`STRAIN`): at most a
twentieth of a segment.

## Joints that bend one way, and a get-up in beats, 2 December 2026

Two faults in the articulated skater were plain at normal speed: limbs bent the wrong way, and the rise from
the floor swung the body from lying to standing as one stiff piece. Both are fixed in the New (default) mode;
Classic is untouched.

### Joints

| Joint | Before | Now |
| --- | --- | --- |
| Hip | a round cone of 95° about wherever the thigh pointed at release: as far behind him as in front | a cone that belongs to the pelvis: 120° forward of standing, 20° back; its swing out to the side (50°) and in across the other leg (29°) and its turn about the thigh's own length (34° each way) each have a stop of their own |
| Shoulder | a round cone of 142° about the arm's direction at release | a cone that belongs to the chest, centred out to the side, forward and down: straight up and straight down are in it, through the ribs and across the back are not; 75° of turn each way |
| Knee, elbow | the hinge's direction was read off the pose at release, so a limb released straight, or reading as folded a few degrees backwards, got a mirrored hinge and bent the wrong way for the whole fall | a clearly bent limb (20° or more) still shows its own hinge; a straight one takes the body's (a heel goes back to the seat, a hand comes up to the chest), and the pose's bend is measured about that with its sign |

A limb released outside its joint's range (a leg kicked out in a trick) is brought inside it at 5.5 rad/s, not
at once. Through all eleven lab incidents the hips now stay within 22° behind the body and 123° in front of
it, 52° out and 30° in; they reached 95° behind it before.

### The get-up

The rise was a blend: the whole body turned from its landed orientation to upright while the limbs faded to
the standing pose, in 0.43 to 0.68 s. It is now staged, in 0.55 s (already on his knees or his seat) to 1.1 s
(flat on the floor), and the mash still shortens it:

- **Face down:** both palms go down beside the chest; he presses his chest up off them; his feet come in under
  his hips; he comes off his hands onto his feet, and stands.
- **Face up:** his heels draw in; he sits up off a hand posted behind each hip; he rocks forward over his
  feet, and stands.
- **On his knees or his seat:** his feet come under him and he stands.

He comes up facing along the body as it lay, and turns to where the game faces him as he stands. His trunk's
lean and his hips' height follow a keyed curve for each of the three; each foot is held where it landed and
then brought in under him to where the standing pose has it, and each palm is held on the floor while it bears
weight, by two-bone IK solved after the pose. The game's own crouch, press and stride layer (`BailGetUpPose`)
still bends his back, head and limbs through it, with its editable squash and stretch. The timing table is
`RISE` in `src/character/skaterRagdollRig.ts`.

`npm run check:skater-bails` holds the fall and the rise; its bound on a manual's whole spill moved from 165
to 195 ticks for the longer get-up. The rolling release is held over twelve starting moments, from a rider who
has done nothing else: he always goes over within 1.25 s, in at least ten of the twelve within 0.83 s, and has
never gone on round by 0.5 s (his trunk is at 27° to 84° at 0.5 s over twenty-four starting moments). It is no
longer held for the one release that follows the other trials: that fall turns on the smallest difference at
release, and the same release has run from 26 to 59 ticks with what those trials left behind (the rails change
of 2 December moved it, with nothing in the fall itself changed).

## Skater motion revision, 1 December 2026

The [rolling release](https://kiranmatthews.github.io/Prototype-Fork/bail-lab.html?incident=rolling) and [airborne flip](https://kiranmatthews.github.io/Prototype-Fork/bail-lab.html?incident=flick) open at 1×. **Classic** selects the original bail system. **New** runs the revised controller used in the game. Replay either incident, then switch physics to repeat the same approach. Free skate also accepts ordinary controls.

### What changed after the playtest

The last release matched some travel and contact times while the rider still rotated the wrong way. We compared the visible shoulder-to-hip line, both bent knees, and the direction and height of the limbs at 60 Hz against two measured releases from the local Playroom. The reference was Delirium v0.9.3 running its Skate 3 host, character agent and environment, with both owner-supplied disc images recognized. The host hands position, linear velocity and angular velocity to the physics agent. Its task updates recruit only the joints needed for the current action. Hand placement draws on the approaching surface, while trunk orientation in flight depends on pelvis torque and the time left before contact. The packaged Metal renderer failed on this M1 Pro, so these measurements used the same local simulation headlessly. [Skate host](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/delirium-room/src/skate.rs) · [Ragdoll handoff](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/delirium-room/src/main.rs#L2791) · [CatchFall](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/delirium/src/nmcf.rs) · [HighFall](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/delirium/src/nmhf.rs)

| Visible motion at 1× | Playroom | Previous New (d86fe7fb) | Revised New |
| --- | ---: | ---: | ---: |
| Rolling trunk angle from upright, 0.40 s | 60° | 27° | 55° |
| Rolling trunk angle from upright, 0.50 s | 83° | 70° | 83° |
| Rolling trunk RMS error through 0.75 s | reference | 17.8° | 12.0° |
| Airborne trunk RMS error through 1.30 s | reference | 93.4° | 8.4° |
| Peak airborne inclination before landing | 169° | 39° | 177° |

The matched rolling entry has 5.81 m/s forward speed. The flip has 3.98 m/s forward and 5.90 m/s upward speed, with the measured rotation mapped to the game's world axes. These are release conditions only. The game still uses its own charged ollie and trick animation for the approach. The active solver runs freely after separation. It uses the rider's measured torso rotation in ordinary gameplay. The detached deck has its own rotation and momentum. A low rail checks the shins against the rail geometry, a wall takes momentum out of the approaching rider, and a lost grind carries the rider along the rail.

The solver limits joint effort using the two connected bodies' directional inertia and limits friction using the normal impulse at each contact. A rolling foot can slide under a falling rider's weight while the elbows, knees and hips yield independently. Airborne muscles preserve the rotation already underway. The renderer transfers twist down to the hands and shoes. During a prone rise the rider gathers the knees under a low trunk before extending the hips. The animation system receives the pose back when support holds. Neutral input lets the rider get up in place. [Solver](../src/character/skaterRagdoll.ts) · [Motor control](../src/character/bailMotorControl.ts) · [Skin and recovery](../src/character/skaterRagdollRig.ts) · [Game integration](../src/player.ts)

In native Chrome at 1×, the rolling rider touched with a foot, the opposite knee, then a hand. The cross-rail trip struck a knee first, the wall struck an elbow first, and the bridge throw landed on a hand. In this run, full control returned in 1.62 s for the rolling release, 2.47 s for the flip and 0.35 s for a successful slow step-off.

The rolling sole first contacts the ground on frame 5 in both runs. The revised hand lands on frame 24 versus frame 29 in Playroom, and the head lands on frame 31 versus frame 54. The flip lands on the left foot on frame 77, while the reference lands on the right shin and foot on frame 79. The revised roll travels 3.88 m along the approach by one second versus 3.32 m in Playroom. The game and the reference have different skeletons and starting stances. Matching release momentum and trunk angle does not reproduce every knee and wrist path. At 2880 × 1462 on this M1 Pro, three cycles of rolling, rear manual and bridge fling took 6.1 ms of main-thread frame time and 2.16 ms of GPU time at the 95th percentile, with a 16.8 ms display interval. The game releases control earlier than the skating host so a fallen player can act once the rise is supported. The published implementation is independently written and uses the project's existing Three.js and Cannon dependencies. The disc images and reference data stayed local.

## Previous active rigid-body release, 1 December 2026 (d86fe7fb)

The lab opens on the matched rolling release at normal speed. **Classic** selects the original game physics. **New** selects the production articulated skater. Each switch restarts the selected entry. The camera, time scale and frame step operate on the same simulation in both modes. [Rolling release](https://kiranmatthews.github.io/Prototype-Fork/bail-lab.html?incident=rolling) · [Airborne flip](https://kiranmatthews.github.io/Prototype-Fork/bail-lab.html?incident=flick) · [Steps](https://kiranmatthews.github.io/Prototype-Fork/bail-lab.html?incident=stairs)

### What the reference code does

In Delirium's reconstruction, the skating host hands a moving rider to a behaviour agent. The agent runs tasks before the articulated solve. Effectors set joint targets, strengths and damping. The physics step resolves contacts and linked inertia, and the next task update reads the result. The public skating and world recordings show this sequence at normal speed. [Skating handoff](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/delirium-room/src/main.rs#L2791) · [Agent update](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/delirium/src/nm.rs#L1262) · [Effectors](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/delirium/src/nmrs.rs#L475) · [Skating recording](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/docs/skate.gif)

Dynamic balance predicts where body mass is going relative to the feet. CatchFall evaluates the approaching surface and recruits the arms. HighFall coordinates the limbs in flight and can apply an orientation torque to the pelvis. Losing support during a get-up returns the rider to simulation with the velocity of the moving pose. [Dynamic balance](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/delirium/src/nmdbm.rs#L1263) · [CatchFall](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/delirium/src/nmcf.rs#L158) · [HighFall orientation](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/delirium/src/nmhf.rs#L184)

### Local reference measurements

The Apple Silicon Playroom recognized the owner's local Xbox 360 GTA IV and Skate 3 images. The packaged graphical room encountered Metal validation errors on the M1 Pro. The reference runs used v0.9.3's skating host, agent, collision world and dynamics in a local headless Playroom. A measurement hook recorded each part's first scenery contact directly at the collision point. The Playroom's general touch flags also include contact between parts of the same rider. All disc data, reference binaries, source modifications and reference captures stayed local. [Playroom release](https://github.com/PVCPC/delirium-physics/releases/tag/v0.9.3) · [Reference collision pass](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/delirium/src/ragdoll.rs)

- **Rolling.** The reference released at 5.8 m/s and 0.4 rad/s. Both feet touched at ticks 5–6, the legs at 18–20, forearms and hands at 29, the spine at 37–38, the seat at 41 and the head at 54. The centre of mass travelled 1.38 m by tick 15, 2.54 m by tick 30, and 3.32 m by tick 60.
- **Flick.** The Skate 3 host selected a no-comply. The reference release had 7.1 m/s total speed and 4.3 rad/s angular speed. It covered 1.00 m horizontally in the first quarter-second. The early seat/hand events in the aggregate stream occurred in midair. The right shin and foot first struck the skatepark floor at tick 79, followed by the opposite leg and seat at 80 and the right hand at 81.

### Independent implementation

The portable code builds 16 rigid segments and 15 anatomical joints from the current pose of the game's rider. Cannon supplies inertia, collision equations and constraints. The skater supplies its own segment masses and shapes, hinge limits, angular muscle controllers, hand targeting, high-fall assistance and behaviour transitions. The Three.js adapter maps solved joints onto the editable skeleton, applies localized stretch, and binds finite level geometry, including slopes, moving platforms, rail segments and step edges. The runtime requires the project and its npm dependencies. [Rigid bodies and motors](../src/character/skaterRagdoll.ts) · [Behaviour controller](../src/character/bailMotorControl.ts) · [Scene collision](../src/character/bailScenery.ts) · [Rig adapter](../src/character/skaterRagdollRig.ts)

The rider and deck take separate linear and angular velocities at release. A low-speed step-off can still succeed on two planted steps. During a fall, the controller projects mass beyond the loaded soles, probes each shoulder's approach to finite geometry, flexes a loaded joint, and recruits the opposite side as weight transfers. In an airborne trick it predicts ground arrival and spends a limited torque budget to bring the trunk around. A fast inverted throw can still land on an arm or shoulder. While the rider is down, the gameplay collision sweep uses the body's measured horizontal speed. A supported rise transfers load from a reachable palm to a gathering foot. Movement or mash input can start the push when the rider can support it.

### Normal-speed comparison

The rolling fixture releases a mounted rider at 5.8 m/s. The following distances are measured along the approach from the release frame. The previous release column is the first comparison build's New mode. Classic remains a separate option in the live lab.

| Time after release | Local Playroom | Previous release (`d7aee3d1`) | Articulated skater |
| --- | ---: | ---: | ---: |
| 0.25 s | 1.38 m | 0.23 m | 1.42 m |
| 0.50 s | 2.54 m | 0.48 m | 2.59 m |

Four rolling replays in native-resolution Chrome gave the same trajectory and returned full control in 1.25 s. The soles loaded at 0.17 s, the first knee at 0.33 s, and the pelvis and leading hand at 0.44 s. The head touched at 0.63 s. Playroom reached the hands before the seat and touched the head at 0.90 s. The game rig starts with a higher centre of mass and these parts still arrive in a different order. In the airborne flip the first sole touched at 1.29 s, the second at 1.30 s, and a knee at about 1.32 s. Playroom's first shin and foot contact was at 1.32 s.

The 1× browser pass exercised all eleven incidents under both physics modes and free skating. The full game's manual crash detached the deck, transferred to walking, and preserved checkpoint, pit respawn and finish behavior. A separate run interrupted 120 rises across the recovery phases and checked the visible handoff and floor clearance.

On an M1 Pro, Chrome rendered the lab at 2880 × 1462. Across three cycles of rolling, rear manual and bridge fling, the previous release's 95th-percentile GPU frame cost was 8.55 ms and the articulated version's was 6.21 ms. The corresponding main-thread frame costs were 7.4 ms and 7.1 ms. Both runs had a 16.8 ms 95th-percentile display interval. The render loop interpolates both the skeleton and the detached deck between fixed steps. Frame stepping exposes each solved pose and its contacts.

## First comparison release, 1 December 2026 (d7aee3d1)

[Open the skater bail lab](https://kiranmatthews.github.io/Prototype-Fork/bail-lab.html). Switch **Classic** and **New** to restart a matched entry at 1×. Rear manual, nose manual, slow step-off, neutral rolling release, grind slip, low rail trip, wall impact, on-foot high drop and bridge fling all use the production player and collisions. Free skate accepts ordinary game input. The readout times the first frame of the wipeout through the first frame of full locomotion. Movement intent can already influence the supported rise. Pause, step and the three cameras make the order of contact visible.

### What the reference did

Delirium Playroom v0.9.3 for Apple Silicon recognized the owner's local Xbox 360 GTA IV image and ran the 160-step headless test. Its Skate 3 setup recognized the separately authorized local Skate 3 image. The packaged graphical Playroom hit a Metal sampler limit on the M1 Pro. A local build with a smaller renderer table also hit Metal shader validation. The skating studies below used the release's skating host, the Playroom simulation driven headlessly, and the upstream skating recording. The disc images, extracted data, binaries and recorded reference transforms stayed outside this repository. [Playroom v0.9.3](https://github.com/PVCPC/delirium-physics/releases/tag/v0.9.3) · [Skating recording](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/docs/skate.gif)

- In the combined Playroom trial the rider left a rolling board at 8.1 m/s. The room selected its grounded catch, carried the rider forward, then shed speed through contact. Centre-of-mass speed measured 7.4 m/s at tick 15 and 2.9 m/s at tick 45. These are measurements from the reference. [Playroom handoff](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/delirium-room/src/main.rs#L2791-L2816)
- The first instrumentation logged the aggregate touch flags. The repeat study above distinguishes body-to-body touch from contact with the skatepark. Its per-part times supersede the initial interpretation of the no-comply landing.
- In a separate Skate 3 host trial a skater rode off a six-metre pad at 8.1 m/s on tick 130 and landed on the wheels on tick 194. A blocked approach reduced the board to about 0.3 m/s. The Playroom distinguishes a lost grind, a stopped board at a wall, a missed landing and a high fall, and uses the rider's live pose and motion as inputs to the release. A clean drop remained rideable in the host trial. [Skater pose and motion](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/delirium-room/src/skate.rs) · [Skating incident selection](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/delirium-room/src/main.rs#L2867-L2895)
- The host's wipeout state follows supported body parts and movement after contact. A rail exit carries travel along the rail while the rider can fall across it. In Prototype-Fork the grind slip and the low crossbar use different board and rider velocities. The airborne, contact and get-up phases of a hard fling remain visible longer than a two-foot runout. [Wipeout updates](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/skate-host/src/physics/wipeout_states/update.rs) · [Grind exits](https://github.com/PVCPC/delirium-physics/blob/v0.9.3/crates/skate-host/src/physics/grind/involuntary.rs)

### Implementation and verification

The new default uses an independently written fifteen-point body in metres and seconds. Each release samples the posed pelvis, shoulders, wrists, soles and head, limb lengths, incoming velocity and board rotation. A virtual pelvis landmark supplies twist. A leading hand reaches for support, knees and elbows bend in their anatomical directions, and impacts load the parts that reach the surface. On a feet-first landing the legs slow before the chest. The get-up starts from the landed pelvis and restores the authored pose on a supported arc. Losing the foothold carries the visible pose and its motion into a fresh fall. Existing mask, loose-board, life, checkpoint and race rules own their respective game outcomes.

The numeric solver has no imports. A port supplies the fixed-step root trajectory and finite support and obstacle planes. The Three.js adapter binds the game's existing rig, board sockets and editable bail elasticity profile. The solver uses reusable typed arrays, two substeps at 60 Hz and five constraint passes per substep. It samples surfaces once per part per gameplay tick and restricts rail checks to segments near the rider. The player allocates the solver on first use. [Portable solver](../src/character/skaterRagdoll.ts) · [Three.js rig adapter](../src/character/skaterRagdollRig.ts)

Run `npm run check:skater-bails` for the matched collisions, contact order, board separation, feet-first landing and simulation timing. Run `node tools/test-bail-recovery-interruption.mjs` for support loss during the rise. The latter supports `--classic` to exercise the earlier spring rig.

### A/B at normal speed

This native-resolution Chrome run used the live animation suite, a 60 Hz simulation, neutral recovery input and the same trial setup for both modes. Full control time is measured from the bail trigger, so the drop row begins on impact and the bridge row begins at launch. The New readout uses physical contact events. Classic estimates contact from visible joints and its impact region.

| Incident | Classic | New | First new contacts shown in this run |
| --- | ---: | ---: | --- |
| Rear manual | 1.08 s | 0.60 s | Right hand, right knee, right foot |
| Nose manual | 1.08 s | 0.67 s | Left hand, left knee, left foot |
| Slow step-off | 0.43 s | 0.35 s | Right foot, left foot |
| Rolling release | 0.93 s | 0.60 s | Left foot, left hand, left knee |
| Grind slip | 1.12 s | 0.77 s | Right hand, head, right shoulder |
| Low rail trip | 1.37 s | 0.83 s | Left hand, head |
| Wall impact | 0.95 s | 0.72 s | Left hand, right hand, right elbow |
| On-foot high drop | 3.53 s | 0.78 s | Right foot, left foot, right knee |
| Bridge fling | 1.90 s | 1.58 s | Left shoulder, left elbow, head |

A separate fixed-step run measured 0.035 ms median and 0.106 ms at the 95th percentile across 206 ticks of articulated simulation and surface sampling on the study machine. That timing excludes character skinning and rendering. A full-game browser run verified dismount, contact, return to walking, checkpoint, pit respawn and finish on the new default.

### Classic baseline

The earlier releases and their measurements are retained below for the comparison.


## Ordinary skating spills

A rear-manual rider tips behind the deck while both can still travel forward. A nose-manual rider pitches ahead of a board that drops behind. The rider retains a share of the incoming world velocity. The ejected board's speed is relative to the rider. During the fall the near hip and knee fold first. Contact pressure bends the supporting elbow while the other arm can stay clear. A hard impact can still settle into the authored laid-out pose.

Recovery on a supported deck begins after the fall, subject to speed and impact severity. The earlier version also waited for the prerecorded collapse to reach a particular animation frame. Across six matched trials that entered a rear manual at 12 m/s with three seeds and two headings, control returned on simulation tick 65. The previous release took 83–87 ticks. The free leg and the head can finish settling after the player regains control. These runs use the 60 Hz simulation and no recovery button presses.

## Source study and reuse

The project owner authorized study of the NaturalMotion implementation and explicitly prohibited verbatim reuse of any NaturalMotion code. The game changes are independently written TypeScript. The controller uses Prototype-Fork’s rider, fixed-step collisions, joint springs, and inverse kinematics. The study used a pinned community archive of Morpheme Runtime 5.2 with Euphoria behavior modules. The archive carries NaturalMotion’s rights notice. Endorphin Learning Edition was a separate animation authoring product. [Archive revision](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/tree/fd7601312486e4b68c6be039c9c79a09a2e34063) · [Source notice](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCore/include/euphoria/erBody.h#L1-L9) · [Endorphin Learning Edition announcement](https://www.awn.com/news/endorphin-25-learning-edition-now-available)

For studying GTA IV falls, Delirium's Playroom and SDK list PC builds 1.2.0.59 and 1.0.8.0 and the original Xbox 360 disc. Its loader does not support PS3 disc images. Gameplay recorded from a PS3 can still supply a visual reference for contact order, timing and recovery. This iteration used Prototype-Fork playback. [Delirium compatibility](https://github.com/PVCPC/delirium-physics#readme)

| Observation from the implementation | Independent decision for this game | Source |
| --- | --- | --- |
| Stepping depends on whether another limb can support the body. | A small manual loss gives the rider two chances in succession to put a foot down. Every foothold must be on a live, grippy surface. | [Body balance](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCoreBehaviours/Implementation/BodyBalanceImpl.cpp#L514-L535) |
| Impact prediction accounts for relative approach and can identify hazards arriving from different directions. The arm brace uses a reachable point on finite geometry. | Estimate contact time from the rider’s gravity and velocity. Remember the specific floor or straight wall face that was approaching. Reach for a nearby face or cover the head when floor and wall arrive together. | [Impact prediction](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCoreBehaviours/Implementation/ImpactPredictorImpl.cpp#L350-L386) · [Arm bracing](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCoreBehaviours/Implementation/ArmBraceImpl.cpp#L92-L130) |
| Free-fall management uses support and anticipated contact. Shielding has a duration, and head avoidance depends on closing motion. | Draw the knees in and raise the forearms during an unsupported fall. Allow an anticipated, survivable hit to change the rebound. A late, slippery or overwhelming contact gets little or no reduction. Successive impacts can delay the rise. | [Free fall](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCoreBehaviours/Implementation/FreeFallManagementImpl.cpp#L417-L439) · [Shielding](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCoreBehaviours/Implementation/ShieldManagementImpl.cpp#L29-L63) · [Head avoidance](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCoreBehaviours/Implementation/HeadDodgeImpl.cpp#L89-L110) |
| The spine can aim the upper body relative to the pelvis. | Capture the rider’s actual orientation at rest. Blend a two-arm push when face down, a single-elbow roll and knee gather when face up, and the existing shoulder roll when on one side. | [Spine support](https://github.com/CoolMiddleware/NaturalMotion-MorphemeRuntime-5.2/blob/fd7601312486e4b68c6be039c9c79a09a2e34063/morpheme/SDK/euphoriaCoreBehaviours/Implementation/SpineSupportImpl.cpp#L39-L56) |

The impact solver uses six regions of the existing rig. The lowest point on each limb, head and trunk contributes a share of one impulse according to its depth. The weighted contact point turns the body. Each loaded joint chain receives its own share at the place and time of contact. Two wrists that meet the ground together can absorb load on the same spring tick. These contact weights, timing choices and skating outcomes were developed and tested in this game.

## What changes during play

| Test incident | Observed result |
| --- | --- |
| Lose a manual at 5 m/s on a flat deck | The board slips away. Both soles come within 2 cm of their respective footholds. The rider completes two alternating steps in about 0.42 seconds and returns to control on foot. |
| Lose the same manual at 15 m/s | The rider tumbles, makes ground contact and gets up. |
| Remove the deck after the first step above a pit | The second foot finds no support. The rider tumbles and the pit costs one life. |
| Knock the rider toward a deck with enough time to prepare | At the same first impact, vertical rebound is 1.80 m/s with preparation and 4.01 m/s with its physical effect disabled. Along-deck travel is 5.54 and 4.75 m/s respectively. |
| Knock the rider toward a straight wall | At the same first impact, speed back from the face is 1.39 m/s with preparation and 3.47 m/s with its physical effect disabled. |
| Raise one of two supporting hands | The load shifts progressively to the lower hand. Once the higher hand clears the contact band its load reaches zero. |

Run `node tools/test-bail-response.mjs` for the paired collisions, runouts, two-hand loading and face-dependent get-ups. The comparison changes the physical benefit of preparation while retaining the same rider, seed, input and collision. These are individual incidents at default tuning. The two-step runout currently applies to unmasked manual slips on a supported deck. A future foothold across a gap and the approach to a curved wall are outside the current predictor. Root collision and supported recovery still use the game’s existing character controller.

## What NaturalMotion demonstrated

At SIGGRAPH 2006, NaturalMotion demonstrated a character pushed backwards. It tried to keep its balance, then reached behind itself as the fall developed. A block behind it changed the response. In a later interview, engineer Peter Cavanagh gave a rider thrown from a skateboard as an example of where Euphoria made sense. The transferable idea is that the character can pursue a goal during a fall, and the available support and current pose determine what it can do. [SIGGRAPH demonstration and interview](https://gamedev.net/tutorials/industry/event-coverage/siggraph-2006-report-r2326) · [NaturalMotion's 2013 interview](https://mcvuk.com/development-news/ecstatic-movement-naturalmotion-on-euphoria/)

Yin, Loken and van de Panne published a concrete way to choose a corrective step in SIMBICON. The swing-leg target responds to the centre of mass's position relative to the stance ankle and its velocity. Their examples include pushes from several directions, slopes and unexpected steps. This independent locomotion research supplies a testable principle for the skater. NaturalMotion's interviews describe the behavior without specifying its balance equations. [SIMBICON paper, §3.3](https://www.cs.ubc.ca/~van/papers/2007-siggraph-simbicon.pdf) · [Authors' code and demonstrations](https://www.cs.ubc.ca/~van/papers/simbicon.htm)

## First iteration in Prototype-Fork

The existing skater already carries momentum off the board, tumbles on contact and waits for stable support before rising. Two cases called for a response earlier in the fall.

| Situation | What the first iteration added |
| --- | --- |
| Upright and losing balance on grippy ground | Estimate where the torso is moving from the posed hips, shoulders, linear speed and spin. When that estimate falls outside the stance, move one foot toward it. Keep the other foot available to bear weight. |
| Tipping toward a nearby surface | Reach with the arm on the falling side. A forward fall can use both arms. Limit the reach so the elbows have room to absorb the landing. |
| Skating off an edge | Check each proposed hand or foot position against the actual support mesh or live crate lid. A target over a gap receives no drive. Foot placement also requires traction. |
| Rising, high above the floor, or getting up | Release protective targets. An approaching floor within 0.24 seconds and two metres can trigger an airborne brace. The supported get-up takes over on recovery. |

The predictor uses a torso mass proxy and 0.16 seconds of projected motion. It expresses a reachable target in the existing shoulder/elbow or hip/knee spring coordinates. The player samples the posed rider in the fixed simulation step, accounting for the height correction that seats the body on the floor. This first iteration tested the support beneath the rider. The collision system still decides whether the skater actually lands, bounces, recovers or loses a life.

## First-iteration measurements

Run `node tools/test-bail-protection.mjs` in the repository after `npm ci`. The test runs each gameplay incident twice with the same seed, entry pose and speed. One run disables just the new feedback. Distances below are the largest paired differences during the first 22 fixed steps of a balance bail and the first 32 of an airborne knockdown. Wrist depth is measured vertically from the wrist's own shoulder, so moving the whole body down cannot count as a reach.

| Initial heading on a flat deck | Extra distance between ankles | Extra downward wrist reach |
| --- | ---: | ---: |
| Down the corridor | 2.1 cm | 11.5 cm |
| A quarter turn across the corridor | 11.9 cm | 22.6 cm |

In both knockdowns the arms started responding while airborne, before the first impact. Each rider returned to skating on supported ground and released the protective drives. Additional cases check left/right selection, an inclined surface, slick ground, a narrow ledge, ghost and removed crate lids, and rising and distant falls. Removing the entire deck during a live catch step releases the limbs and the pit costs one life. These measurements describe the posed joints in the two tested falls.
