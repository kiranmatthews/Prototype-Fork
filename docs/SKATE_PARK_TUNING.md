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

Use the same steering, braking, rollout, slope response, air control, landing rules and grind balance in every mode. Build different challenges through actual geometry, surface materials and placed features such as boost pads. Imported School and Mall measurements describe the reference courses. They supply no alternate drive, ollie or rail physics.

## Board rules in every level

The board rules BoneMan plays under in the Shopify skate park (`src/boardRideRules.ts`) apply wherever he rides: campaign corridors, side-scrolling stretches, parks and competitions.

- **A board that stops is still stood on.** He waits with one foot down. Nothing dismounts him for standing still.
- **A hill the board cannot take is walked, on a course.** Two stops there are still stepped off, as every stop on a course used to be: a climb the board's own roll cannot make while the stick still asks for it (from about 13°, where the slope beats the cruise pick-up), and ground too steep to stand a board on (over about 20°). Held X still drives the board up an ordinary hill. A park keeps him on his board on its banks, as it always has, and a transition rolls him back down it.
- **The stick turns a stood board where it stands**, and then pushes off. Behind a park's chase camera the stick is read against the camera. On a linear course the board turns on the spot until it points within about 25° of the stick, then pushes. On a side-scrolling stretch the board only ever points up the line or down it: pulling back brakes to a stop, and a fresh press against the way it points turns him right round where he stands (through facing the camera) before he pushes back along the line.
- **Circle steps off.** Rolling, Circle is the brake. Held for 0.35 s on a stopped board it puts the board away, on any slope. L2 is a second brake outside races, where it stays the item button.
- **X held with the stick mounts** from foot, as before.
- A wall glances him off instead of stopping him dead, and only a near head-on hit at 21.6 m/s or more wipes him out. A climb that runs out of speed on a transition rolls back down it fakie. A stick still held up the wall is left out of that roll until it is let go or moved, so it neither brakes him nor carves him back up; on a pipe that a course crosses from lip to lip (`sideOn`) it stays in, because held there it is the pump that carries him out.
- A board air is lined up with its flight and its landing. The chase rig that films a `skateCamera` surface outside a park, and the tuner's chase camera, are not pitched with it: through such an air they stand on the lie the engine's own easing draws, which comes level from the ground he left. An unspun vert air of 0.3 s or more comes round to ride out forwards, except on a pipe that a side-scrolling stretch looks across and during a spine transfer.
- A press in a board air reaches for a wall from 0.6 s out.

A level built from a Shopify park's own meshes (`shopifyPark` in level data, the Shopify Beach) adds what those meshes need: crossings and exits over its copings, its freestanding rails as bars, the clamber onto its boxes, and the grind that runs out of speed up a rail and slides back down it. BoneMan's own levels keep the engine's grind floor (3.5 m/s) on a climb: their rails are built on it and carry him up climbs no grind's speed would last, such as the 10 m between the terraces of the Temple of Embers and the 15 m up to the Deadwater Cup's deck.

Rail grinds strike Shopify's continuous sparks from the board (`src/grindSparks.ts`) on top of the game's own bursts. Ropes strike none.

## Park camera and mounting

Park and competition levels are filmed by the Shopify park camera (`src/parkChaseCamera.ts`): Shopify's chase arm on the flat and on foot, its orbit on the right stick while he stands still, and BoneMan's own wall frame blended over both on banks and in vert air by how steep he stands. Boulder chases keep their own camera, and linear levels keep the course camera.

The lens there is Shopify's 66.67°, on the flat, on banks and in vert air alike. **SKATE PARK · CAMERA** still sets how far the arm stands from him through Park Camera Height and Park Camera Distance, and a level's own camera rig takes precedence over both. Park Camera Tilt, FOV and Speed FOV now shape only the former park camera, which still films takes recorded before these rules. The wall frame keeps its own calibrated swing.

A surface that asks for the vert camera (`skateCamera` on a part: Kona's pools and basin, the School's and the Mall's transitions) gets the park camera's wall frame on these levels. The separate vert rig and its own lens (Park Camera FOV, 49° from the factory) would cut in wherever such a surface begins, so it stands down wherever the park camera films; it still films those surfaces on a level the park camera does not film and in a take recorded before these rules.

A park starts its rider on the board unless its data says `alwaysSkate: false`, and hands the board back after a wipeout taken on it. It no longer holds him there: he can step off, walk, climb and catch ledges in any park or competition, and mount again with X and the stick. A start that stands in a turned travel zone faces him, and points his board, along that zone; after that his frame on foot is the camera's.

## Vert hang time and Abandon Ship in parks

Hang time off a park's vert stays on that vert, round its curves as well as along its straights. Every swept vertramp in a skate park holds the hang on its own coping, the same coping lock a course gives a part with `hangLock`; `hangLock: false` opts a park vert out. Park pools built as plain meshes have no coping line, so the hang re-finds their wall every step instead. A coping that runs out ends the hold, not the air.

Abandon Ship (a rapid double tap of X in an ollie's air) works in a free-roam park and in a judged competition run as it does on a course; the pair's first tap is the board's double jump, as one tap is in every level. A vert air's third release throws the board there too. A take recorded before the board rules keeps a competition rider on the board through both: there the double tap's second press is spent, and so is a vert air's third release.

## Existing saves and recordings

An edited platforming value takes precedence when an old save contains conflicting drive settings. If only the former park slider was edited, its value becomes the shared setting. Old recordings also map changes to those four sliders onto the shared controls. Recordings made with the former park motor can follow a different route under the shared physics.

A take recorded before the board rules plays back without them (`setLegacyBoardRulesReplay` in `src/boardRulesPolicy.ts`): its parks keep him on the board, a stopped board dismounts as it did, and the former park camera films it.

A take recorded before the board's double jump plays back with the gesture it was played with (`setLegacyBoardEjectReplay` in `src/boardEjectPolicy.ts`): one press and release of X in an ollie's air throws the board, and the board has no double jump. New takes carry `boardEjectPolicy: 1`.
