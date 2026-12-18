// Powderkeg Peak (Grey Box): a development copy of the Powderkeg Peak course and of its bonus room,
// for reworking their layouts, and the reference for porting those layouts to Unreal.
//
// powderkeg-peak-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up. The course climbs the gully toward negative Z, rides First Tracks down to
// the tarn, climbs the Headwall's side-on ledge rows to the summit and rides Powderkeg Run back down
// to the powder works; the Old Adit is a side-on tunnel far to the east (x 490 to 600) that portals
// lead into and out of. powderkeg-peak-greybox-bonus.json holds its bonus room, Cold Storage, the
// same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// every scenery model (pines, groves, slate, huts, arches, lamps and cargo), its braziers and adit
// lamps, the cliff faces, ice columns and snow caps over its rock, the painted insides of its four
// piste crevasses, and the timber dressing (pit props, rail posts, stamper frames, boulder-track ice
// and piste signs). The rock bodies, headwall blocks and crevasse lips that art hid are drawn now,
// and the way into the Old Adit shows its portal ring. The mountain slopes stay as plain grey ground:
// they carry no collision, but they are the banks the unseen piste fences stand on. So do the piste
// marker poles and the paddock fences, the east landing's rails and the hoist tower, in plain grey,
// because they mark where the course's unseen fences stand; those fences are 9 to 54 m tall and stay
// unseen. Snow, timber and stone lost their textures. The five slippery floors keep their ice: the
// ice look is procedural, and ice is what gives slippery ground its on-foot behaviour. Stampers,
// crumbling shelves and boulders are plain grey; the boulders' own material still carries a faint
// painted pattern. The rock hearts are the same grey as the bodies round them, so faces the two
// share do not flicker. The room lost its lamps, its ice and rock cladding, its timber framing, its
// blue back wall and the cut-ice blocks behind the lane, and its ledges are plain blocks; its slick
// floor keeps its ice. Both became a plain grey day.
// Nothing connects either file to its original any more: edit the JSON by hand (or replace it with
// an export from the in-game editor) and never regenerate it from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, the crystal, the blue gem, the clock, the gate,
// the portals, the rider and the enemies) keep their own look. Scenery models draw in one grey
// because the level sets jungleStyle 'greybox'; a surface is grey because its own data says tex
// "solid" with a grey colour, so new pieces need the same two fields. The hoist carries its own
// plain box, because a moving deck with no geometry of its own draws as a riveted metal plate.
//
// The course places its crystal and its bonus pad itself (the "crystal" and "bonusplatform"
// components), where the published course's stand; the room behind the pad is the second file.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
//
// Both files are imported as text and parsed when the copy loads, which keeps the release build's
// memory down (see src/levels/uga-ambush-greybox.ts).
import type { CustomLevelData } from '../level';
import level from './powderkeg-peak-greybox.json?raw';
import bonus from './powderkeg-peak-greybox-bonus.json?raw';

export const POWDERKEG_PEAK_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const POWDERKEG_PEAK_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
