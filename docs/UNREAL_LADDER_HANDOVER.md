# Unreal handover for ladders, rigging and vert

[Prototype-Fork at 307580f36](https://github.com/kiranmatthews/Prototype-Fork/commit/307580f3681e48b276486e77753571297dc5a53d) is the playable reference. The [14 practice takes and two flat landings](UNREAL_LADDER_REFERENCE.json) are measured from that revision. They include the commands and contact positions needed for a first comparison without the videos. Preserve the approved trick clips.

Start with **take 3** on steel. Match the controller and the two planted limbs. Then try **take 2** for a late catch, **take 5** for a crossing with the board and **take 8** for a reversal on the net. The [route and controls](SIDE_ON_PIPES.md#ladders-beside-the-start) and [motion timings](SKATER_MOTION.md#timing-for-the-port) cover the other cases.

- In [Side Pipe Lab](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=side-pipe-lab), go left from spawn. The steel frame is 4 m away.
- In [Side Pipe Lab (Forward)](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=side-pipe-lab-forward), move back toward the camera through the aisle. Turn around to climb steel on the left or rope on the right. Continue back for the net.

## Reproduce a take

1. Reset the named lab, time and swing phase. Start on foot at `start` or the level spawn, heading along game +X. Use a 60 Hz simulation. Each take has its own tick zero. Feed **all** command intervals from tick zero, including those before the matching film chapter.
2. Read the arrays using `commandColumns`. Hold the two axes for `count` ticks. On the first tick of a Jump or Spin hold, also send its pressed edge. Send Jump release once at the start of a release interval. Leave unlisted actions up. In the live build F spins and Space jumps.
3. Step the player, advance the level, commit the pose and read the end of that tick. Compare `expected` at the event and the ticks either side. Compare the controller first, then subtract its position from both sets of joints. This separates a trajectory error from a pose error. The `rope` state includes all ladder types. Use `gripColumns` and `surface` to distinguish them. A null grip means the player has left the ladder.
4. Compare glove and shoe **sockets** against the moving rungs. The wrist is a joint, the grip is the contact point. A null deck is hidden. The board flag in the grip records that the player owns the board through this action. The hand or back can still be carrying it.

The full `Prototype-Fork-climb-cues.json` comes with the offline motion review. Open **Controls, locations and recording notes** and save the frame data. `films[0]` has the new practice runs, `films[1]` compares the submitted replay, and `films[2]` compares the two ladder builds. For a chapter, sample index `i` maps to simulation tick `firstTick + i * tickStep` and video frame `startFrame + i`. The practice runs include 2,600 frames of joint and board transforms, moving rung centres, controller paths and review cameras. The review close-ups use a 33° vertical field of view. Use the game camera for sightlines.

## Map the scene once

Follow [threePointToUnrealCm](../src/cutscene/unrealExport.ts). With column vectors and `C(x,y,z) = (-z,x,y)` use `100 C(p)` for world points in centimetres, `100 C(v)` for velocity in cm/s and `C(d)` for unit directions. The side steel anchor `(-104, 27.1, -0.46)` becomes `(46, -10400, 2710)`. Its outward normal becomes Unreal −X. The forward lab's steel anchor `(-112, 27.1, -1.84)` becomes `(184, -11200, 2710)`.

The full data stores each affine transform as three world basis columns and the origin, 12 numbers. In the same column convention change the linear basis with `C A Cᵀ`. Convert the translation separately. Rebuild locals against the target skeleton's bind axes. The source can contain shear from stretched parents. Keep the measured socket positions, solve bone lengths and pole directions, then check the result after UE decomposes the transform. Keep the deck rigid. The optional isolated test lane uses `(x,z,y)` to point down Unreal +X. Use that rotation for the entire test scene only.

## Movement and pose ownership

A practical UE split is a custom Character Movement mode for the grip and an AnimInstance with a final Control Rig pass for the visible contacts. Pass one fixed-step snapshot from movement to animation. Capture the last displayed pose before accepting a catch, leap, spin or exit. Advance timers once per game tick. Redrawing the contact frame or interpolating between ticks must preserve the same holds.

| Owner in the prototype | What to carry over |
| --- | --- |
| [Level](../src/levels/side-pipe-lab.ts), [ladder](../src/ladder.ts) and [flexible line](../src/ropeGeometry.ts) | Anchor at the top rung. The default 5.6 m frame has eight bars, 0.70 m apart, with the bottom bar one interval above the floor. Sample steel, moving rope and rigging from the same clock as the grip. The recorded rungs are top first. |
| [Player](../src/player.ts) and `LadderGrip.catch` | Use `tryLadderGrab` and `stepLadder`. Project velocity and distance onto the frame's right and outward axes before the old movement mode releases them. Grounded Up requests a mount. Down at a supported lip descends. Down in free flight bypasses the automatic catch. Check reach on the climbing face. |
| [Approach](../src/animation/ladderApproach.ts) and [catch](../src/animation/ladderCatch.ts) | Retain the leading hand selected in flight. A normal catch takes 0.23 s to absorb momentum, a save 0.34 s. On a save, plant one glove first, let the hips swing through and bring in the trailing hand. Query the floor so a low catch can use the shoes. |
| [Traverse](../src/animation/ladderTraverse.ts), [climb](../src/animation/ladderClimb.ts) and [net](../src/animation/ladderRigging.ts) | Move vertically at 1.4 m/s and across the grid at 2.35 m/s. Normalize the input pair before applying speeds. Clamp sideways reach to half-width minus 0.46 m. Preserve the planted diagonal pair through pauses and reversals. Use the actual cell width for the moving foot's path past a knot. |
| [Spin](../src/animation/ladderSpin.ts) and [charge](../src/animation/ladderCharge.ts) | The 0.48 s spin hits during normalized progress 0.16–0.78. Regrip after braking. Require a fresh Jump hold after catching. Full charge takes 0.40 s at default tuning. Stop traversal, keep the holds and lower the hips about 30 cm. |
| [Launch](../src/animation/ladderLaunch.ts), [deck](../src/animation/ladderBoard.ts) and [contacts](../src/animation/ladderBoardContacts.ts) | Up on foot can recatch a higher bar. Steer away to leave. During a mounted catch lift the near rail into the free hand and sweep the board round the hip. Let a quick spin or jump release that wrist early. Keep one board slung on a short crossing. Return it under both shoes on an open jump. |
| [Landings](../src/animation/ladderLandings.ts) and [side lip](../src/animation/airLedge.ts) | Probe the actual support. Resolve a front vault, side step, reversal or a real fall when the deck is absent. Clear the upper post along the lip only where both hands have support. Tuck the trailing heel past the last rung and carry the turn into the floor stride. |

Apply [elasticity](CHARACTER_ELASTICITY.md) before the final [reach solve](../src/animation/ladderReach.ts). Derive the board's placement from the displayed skater. Keep collision travel independent of visual recoil. Test short taps and immediate reversals as well as complete cycles.

## Vert and replay checks

[VertAirMotion](../src/vertSkateMotion.ts) keeps a variant for the whole air. Vary the knee lead, deck bank and elbow spread across airs. Keep the hands open on the neutral arc. Give an explicit grab or trick priority. Preserve the separate paired-spine turn.

On an unpaired lip use [the exit state](../src/skateOllieMotion.ts) and [flat transfer pose](../src/flatTransferMotion.ts). Gather the rear truck, open the knees before contact and use the downward speed at impact. The flat support threshold is an upward normal component of 0.985. Let the chest follow the knees by 18 ms and the arm by 40 ms. Settle within 0.40 s. Measure hip height above the deck along world up. The bounce is in the rider.

| Recorded exit | Contact | Deepest bend | First rebound | Rise from bend |
| --- | ---: | ---: | ---: | ---: |
| Low | 7,612 | 7,619 | 7,625 | 6.3 cm |
| High | 8,897 | 8,904 | 8,910 | 8.1 cm |

For `replay-SidePipeLab-2026-12-22T03-08-23.json`, preserve [policy versions](../src/replay.ts) for an exact playback. Missing ladder policy uses the legacy rules. Version 1 enables airborne catches and rigging. Version 2 gives a reachable ladder priority over an Up spin on an ollie. The recorded run matched all 20,029 ticks of movement, stance, surfaces and bails. The first two replay comparison shots re-simulate the inputs with the new rules and fresh bail decisions. The lift shot uses the updated floor contact. Keep these tests separate.

Check the steel corner at tick 879 and the moving rope at 5,869. The head moved 4.3 cm and 1.5 cm respectively on the catch frames. Also inspect the push at 2,489, spring at 16,948, lift around 17,517, wallplant at 18,780 and interrupted mount at 19,742.

Run `npm run check:rope`, `node tools/test-air-catches.mjs`, `npm run check:vert-air` and `npm run check:side-pipe` in the prototype for the matching tests. In Unreal, compare the same actions at 30, 60 and 120 display fps with the 60 Hz simulation. Watch the contact frame from the side, then check the gameplay camera through the release.
