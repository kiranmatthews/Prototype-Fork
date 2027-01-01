// Banana Bay (Grey Box): a development copy of the Banana Bay course and of its bonus room, for
// reworking their layouts, and the reference for porting those layouts to Unreal.
//
// banana-bay-greybox.json holds the whole course as plain data: one component per line, world units
// in metres, Y up. banana-bay-greybox-bonus.json holds its bonus room the same way: a side-on course
// along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The room is still
// that copy, in the bay's colours. The course is not: later that month it was drawn again as a 3 km run along one coast,
// sea on the right and cliffs on the left, in 21 places. docs/BANANA_BAY_GREYBOX.md has the places,
// the rules a player can rely on, and the tools.
//
// The JSON was written by tools/banana-bay-greybox/build.mjs, which draws each place from a file of
// its own. Work in whichever suits the change, but not in both: once the JSON has been edited by hand
// or replaced by an export from the in-game editor, it is the source, and the build script refuses to
// write over it. Never regenerate either file from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, the crystal, the gate, the rider) keep their own
// look. The level is a coloured grey box: jungleStyle 'greybox' draws scenery models flat and without
// textures, and greyboxColours lets each of them, and each boardwalk, take the `color` its data names.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
import type { CustomLevelData } from '../level';
import level from './banana-bay-greybox.json';
import bonus from './banana-bay-greybox-bonus.json?raw';

export const BANANA_BAY_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const BANANA_BAY_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
