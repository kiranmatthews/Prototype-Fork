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

**JUMPS & AIR** also applies across venues. Full charge takes 0.4 seconds. Board rise gravity starts at 33 m/s² and ordinary board fall gravity at 70 m/s². Apex float, ramp launches and the approach speed and angle affect the resulting arc. On-foot jumps have their own pop and gravity controls.

Use the same steering, braking, rollout, slope response, air control, landing rules and grind balance in every mode. Build different challenges through actual geometry, surface materials and placed features such as boost pads. Imported School and Mall measurements describe the reference courses. They supply no alternate drive, ollie or rail physics.

## Park camera and mounting

**SKATE PARK · CAMERA** controls framing. Its defaults are 5.1 m height, 5.05 m distance, 25.35° tilt, 49° field of view and up to 6° additional field of view with speed. The camera reads the shared cruise and charged speeds for that effect. Parks can also start the rider on the board and return them to it after a recovery.

## Vert hang time and Abandon Ship in parks

Hang time off a park's vert stays on that vert, round its curves as well as along its straights. Every swept vertramp in a skate park holds the hang on its own coping, the same coping lock a course gives a part with `hangLock`; `hangLock: false` opts a park vert out. Park pools built as plain meshes have no coping line, so the hang re-finds their wall every step instead. A coping that runs out ends the hold, not the air.

Abandon Ship is a course move. In a skate park or competition, a second X in a board air stays an ordinary skate input, and a vert air's third release is spent without throwing the board.

## Existing saves and recordings

An edited platforming value takes precedence when an old save contains conflicting drive settings. If only the former park slider was edited, its value becomes the shared setting. Old recordings also map changes to those four sliders onto the shared controls. Recordings made with the former park motor can follow a different route under the shared physics.
