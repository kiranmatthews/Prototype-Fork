# Skateboard physics and tuning

The platforming board is the movement baseline for every level. The same rider on the same surface with the same movement intent should reach the same speed, follow the same ollie arc, and enter and leave a grind the same way in a campaign corridor, a skate park or a competition.

## Board controls

Open **M → TUNER → SKATING · ALL LEVELS** to tune the board. A single edit applies everywhere the rider mounts it.

| Control | Factory value |
| --- | ---: |
| Board Cruise Speed | 12 m/s |
| Board Charged Speed | 23 m/s |
| Board Cruise Pickup | 10 m/s² |
| Board Charge Acceleration | 9 m/s² |
| Board Tap Ollie Pop | 6.5 m/s |
| Board Charged Ollie Pop | 11 m/s |

| Board Double Jump Pop | 8.5 m/s |
| Abandon Ship Double Tap | 0.3 s |

**JUMPS & AIR** also applies across venues. Full charge takes 0.4 seconds. Board rise gravity starts at 33 m/s² and ordinary board fall gravity at 70 m/s². Apex float, ramp launches and the approach speed and angle affect the resulting arc. On-foot jumps have their own pop and gravity controls.

**X in an ollie's air.** One tap of X (a press of under 0.2 s) pops the board a second time and leaves it under him: the board's double jump. It pops at 8.5 m/s, replaces his rise or fall as the on-foot double jump does, keeps all his travel, and comes once per air. It shares the on-foot double jump's switch and window (Double Jump Window, 0.7 s on a full-charge ollie, shorter on a smaller one), so it covers an ollie over flat ground and closes during a long fall. Tapped at the apex of a full ollie it raises the apex from 1.78 m to 2.84 m; tapped just before touchdown it carries a full ollie about 1.8 times as far.

Two presses of X within 0.3 s (Abandon Ship Double Tap, press to press) throw the board: Abandon Ship, the emergency eject. The second press's release throws it, and holding that press for up to 0.4 s charges the throw as before. The first tap of the pair is still a tap, so the board pops once before it is thrown. A press held longer than a tap loads the landing's ollie, and a press a wall has claimed is its wall plant. A mounted trampoline flight has no double jump: one tap there does nothing, and the double tap abandons the board. On foot a trampoline flight's air jump is one press and release, as it was. A vert air keeps its own release sequence.

Use the same steering, braking, rollout, slope response, air control, landing rules and grind balance in every mode. Build different challenges through actual geometry, surface materials and placed features such as boost pads. The editor preserves historical rider measurements in imported levels. The live board always uses the shared tuning.

## Board rules in every level

The board rules BoneMan plays under in the Shopify skate park (`src/boardRideRules.ts`) apply wherever he rides: campaign corridors, side-scrolling stretches, parks and competitions.

- **A board that stops is still stood on.** He waits with one foot down. Nothing dismounts him for standing still.
- **Hold the stick opposite the direction of travel to brake.** When skating toward the camera, hold up. When skating down and right, hold up and left. Free skating gives you about 25° of leeway either side of the opposite direction. The chase camera keeps its wider allowance for pulling down while riding away. Release and press again to push off.
- **Hold forward to climb a hill.** Push more than 35% along the board within 50° of travel to maintain `climbHoldSpeed` anywhere the rider has running grip (`footGrip`). At pushing speed, straight forward in the chase camera gently lines up climbs already within 12° of uphill on a steep bank. Lateral input keeps control of steering. X alone sustains a gentle uphill cruise. Ease off on a steep hill or run out of grip and the board coasts until it stalls, then retraces its line. Regular rolls back fakie and fakie rolls back regular. Authored vert and halfpipes keep their pump rules.
- **The stick turns a stood board where it stands**, and then pushes off. Behind a park's chase camera the stick is read against the camera. On a linear course the board turns on the spot until it points within about 25° of the stick, then pushes. On a side-scrolling stretch the board only ever points up the line or down it: pulling back brakes to a stop, and a fresh press against the way it points turns him right round where he stands (through facing the camera) before he pushes back along the line.
- **Circle steps off.** Rolling, Circle is the brake. Held for 0.35 s on a stopped board it puts the board away, on any slope. L2 is a second brake.
- **Green chevrons boost a mounted rider.** A runner can cross any strip on foot. A timed mount on the strip gets the boost once the wheels are down. A floor marked `feetOnly` excludes a board-assisted climb up its edge and still accepts a manual mount on top.
- **Hold X with a direction to mount.** On a bank, tapping X or holding it with a neutral stick charges a foot jump. Release X to jump. The slope still determines whether the rider can grip the ground or slips downhill.
- A wall glances him off instead of stopping him dead, and only a near head-on hit at 21.6 m/s or more wipes him out. A climb that runs out of speed on a transition rolls back down it fakie. A stick still held up the wall is left out of that roll until it is let go or moved, so it neither brakes him nor carves him back up; on a pipe that a course crosses from lip to lip (`sideOn`) it stays in, because held there it is the pump that carries him out.
- A board air is lined up with its flight and its landing. The chase rig that films a `skateCamera` surface outside a park, and the tuner's chase camera, are not pitched with it: through such an air they stand on the lie the engine's own easing draws, which comes level from the ground he left. An unspun vert air of 0.3 s or more comes round to ride out forwards, except on a pipe that a side-scrolling stretch looks across and during a spine transfer.
- A press in a board air reaches for a wall from 0.6 s out.

- **A road ridden downhill has rules of its own at speed.** A level with a `downhill` field ([Low Road](LOW_ROAD.md)) keeps all of the above up to 6 m/s. From 10 m/s the grade, the wind, the tuck and the slide in [`src/downhill/ride.ts`](../src/downhill/ride.ts) pace and steer the board instead. Their numbers are their own. Only X's push and the pull of a held stick still come from the tuner, and nothing in it is changed. They let go in the air, on a rail, on foot and when he turns up the hill.

- **Box clambering and slow-entry rail slide-back work in every level.** On foot, pushing into a box or ledge too high to step onto and too low to hang from clambers up it. Catching a sloped rail slower than `grindSlideBackEntry` (2.5 m/s) can stall and slide back down it fakie, while catching at ordinary speed still keeps the engine's grind floor (3.5 m/s) so rail climbs on courses stay climbs.

Shopify Beach and Shopify Atlantis (`shopifyPark` in level data) support crossings and exits over their copings and treat freestanding rails as bars.

Rail grinds strike Shopify's continuous sparks from the board (`src/grindSparks.ts`) on top of the game's own bursts. Ropes strike none.

## Tucks and powerslides at speed

Hold the stick along the moving board to tuck. Tap a brake and steer to tighten a turn. Hold it longer to shed speed. Circle (Q) still steps off at a stop. L2 (I) holds the stopped board. X (Space) still pushes, charges and releases the ollie. The arrow keys and WASD follow the same directions as the stick.

| Direction of travel on screen | Tuck | Straight brake |
| --- | --- | --- |
| Away from the camera | Up | Down |
| Toward the camera in a chase | Down | Up |
| Side view, traveling right | Right | Left |
| Side view, traveling left | Left | Right |
| Diagonal | Along the diagonal | Opposite diagonal |

The stick passes through the same course or camera frame as a regular carve, including a held direction through a boulder camera cut. The forward component along the nose controls the tuck. The component across it determines the sliding side. Either brake button leaves the stick free to aim a turn. Braking straight keeps the heading. A locked side view keeps the rider on the line.

### When it engages

[FastSkate](../src/downhill/fastSkate.ts) reads the speed at the wheels on each supported step. It needs no course setting. Powderkeg Peak's First Tracks and Powderkeg Run both use this path.

| At factory settings | What changes |
| --- | --- |
| 12 m/s cruise | Ordinary pushes, stops and carves |
| Reach 22.08 m/s | Enable the two gestures at 96% of Board Charged Speed |
| Stay above 18.86 m/s | Keep them available through a runout or small speed dip, down to 82% |
| Fall below that band | A slide in progress can continue down to 6.5 m/s. The ordinary brake finishes the stop |

The lower bound for both thresholds is the greater of 8.5 m/s and 2 m/s above the effective cruise speed. This keeps a slow custom tune from turning every push into a tuck. The thresholds are separate so crossing one seam repeatedly won't pump the arms. A steep drop, a long push in a chase or a boost can all qualify. A slope requirement would lose the turn just as the hill flattens out.

- **Tuck.** Between 60% and 94% forward stick, the rider folds progressively. At full tuck the two quadratic drag terms fall to about 41% of normal, the same wind ratio as [Low Road](LOW_ROAD.md). The wheels retain their rolling resistance. Gravity, push speed, the earned X overdrive and surface speed limits still apply. The tuck alone never accelerates a board on the flat. Pushing uphill uses the climb rules.
- **Slide.** A release within 0.24 s completes a light 0.4 s flick. A hold blends into full braking over the existing brake ramp. The initial bite and board angle can increase the tuner's turn rate by up to 5/3, stopping at the requested heading. The glove side stays fixed during a slide. The pose, glove contact, skid marks and wind use the same code as the hill roads.
- **Other controls.** Walking, balancing a manual, grinding, jumping, bailing, wall riding, loops, vert and the pipe landing grace keep their own controls. So do ice, sticky ground, deep sand, conveyors, moving supports and trampolines. A quick up/down manual flick still wins. Landing requires a fresh speed check. A spin, manual or rail can take the rider out of the pose immediately. The next tuck or slide starts from the visible pose. After a slide both shoes stay planted until the board straightens, even if the stick is already asking for another push.
- **Dedicated descents.** A [downhill run](../src/downhill/run.ts) keeps its own handling at its existing speeds. A free board never receives road following, a road camera, road checkpoints, traffic or road fall rules. Neither gesture awards points or starts a combo. The score and trick plates stay in scoring events.

### Reproducing the checks

`node tools/test-fast-skate.mjs` drives a plain ramp, a runout, eight directions under two camera frames, both side views and a chase facing the rider. At 26 m/s a 0.1 s tap into a right turn covers 43° in half a second, compared with 30° carving. Starting at 30 m/s on the flat, a second of forward stick leaves 26.77 m/s tucked and 24.74 m/s upright. The upright comparison replays the same inputs under the previous rules.

`POWDERKEG_START=summit node tools/test-powderkeg-journey.mjs` rides the final descent, brakes into the works yard, steps off, opens the gate and finishes. `npm run check:low-road` covers the dedicated runs, both stances, the two sliding hands and wheel contact.

## Park camera and mounting

Park and competition levels (and any non-boulder level with Chase Camera enabled) are filmed by the Shopify park camera (`src/parkChaseCamera.ts`): Shopify's chase arm on the flat and on foot, its orbit on the right stick or mouse drag, and BoneMan's own wall frame blended over both on banks and in vert air by how steep he stands. Boulder chases keep their own camera, and linear levels keep the course camera.

The lens there defaults to Shopify's 66.67° (`parkCamLens`), on the flat, on banks and in vert air alike. **SKATE PARK · CAMERA** live-drives the park camera through its distance, height, elevation, aim, tilt, follow, turn, swing, rolling-look, strafe-hold, phone-lens and wall-frame controls, and a level's own camera rig takes precedence over distance and height. The former park camera still films takes recorded before these rules.

A surface that asks for the vert camera (`skateCamera` on a part) gets the park camera's wall frame on these levels. The separate vert rig and its own lens (Park Camera FOV, 49° from the factory) would cut in wherever such a surface begins, so it stands down wherever the park camera films; it still films those surfaces on a level the park camera does not film and in a take recorded before these rules.

A park starts its rider on the board unless its data says `alwaysSkate: false`, and hands the board back after a wipeout taken on it. It no longer holds him there: he can step off, walk, climb and catch ledges in any park or competition, and mount again with X and the stick. A start that stands in a turned travel zone faces him, and points his board, along that zone; after that his frame on foot is the camera's.

## Vert hang time and Abandon Ship in parks

Hang time off a park's vert stays on that vert, round its curves as well as along its straights. Every swept vertramp in a skate park holds the hang on its own coping, the same coping lock a course gives a part with `hangLock`; `hangLock: false` opts a park vert out. Park pools built as plain meshes have no coping line, so the hang re-finds their wall every step instead. A coping that runs out ends the hold, not the air.

Abandon Ship (a rapid double tap of X in an ollie's air) works in a free-roam park and in a judged competition run as it does on a course; the pair's first tap is the board's double jump, as one tap is in every level. A vert air's third release throws the board there too. A take recorded before the board rules keeps a competition rider on the board through both: there the double tap's second press is spent, and so is a vert air's third release.

## Existing saves and recordings

New recordings carry `fastSkatePolicy` version 1. An older recording plays with its original free-board drag, steering and braking, independently of its overdrive version.

An edited platforming value takes precedence when an old save contains conflicting drive settings. If only the former park slider was edited, its value becomes the shared setting. Old recordings also map changes to those four sliders onto the shared controls. Recordings made with the former park motor can follow a different route under the shared physics.

A take recorded before the board rules plays back without them (`setLegacyBoardRulesReplay` in `src/boardRulesPolicy.ts`): its parks keep him on the board, a stopped board dismounts as it did, and the former park camera films it.

New recordings use `boardRulesPolicy: 7` for manual mounts. Version 6 keeps the automatic mounts on selected speed strips and the floor veto on marked surfaces in playback. From version 6, a board at a medium roll or faster leaves a vert lip in the air, and left and right carve along a crossed pipe seen from behind. Versions before 6 keep the drop-in or the wall contact those lips had. Version 5 brought hill pushes, straight rollbacks and covered ramp edges; earlier recordings keep their original slope and collision behavior. Versions before 4 keep the original braking and carving decisions. Versions before 3 also keep the previous vert and catch behavior. Versions before 2 retain the automatic mount that could occur on the second tick of a jump charge on a steep bank.

A take recorded before the board's double jump plays back with the gesture it was played with (`setLegacyBoardEjectReplay` in `src/boardEjectPolicy.ts`): one press and release of X in an ollie's air throws the board, and the board has no double jump. New takes carry `boardEjectPolicy: 1`.
