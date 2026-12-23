// Banana Bay (Grey Box): a development copy of the Banana Bay course and of its bonus room, for
// reworking their layouts, and the reference for porting those layouts to Unreal.
//
// banana-bay-greybox.json holds the whole course as plain data: one component per line, world units
// in metres, Y up. banana-bay-greybox-bonus.json holds its bonus room the same way: a side-on course
// along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The room is still
// that copy. The course is not: later that month its layout was thrown away and drawn again as a
// 2.9 km loop round a bay in 23 short scenes, in flat colours that say what a surface does.
// docs/BANANA_BAY_GREYBOX.md has the scenes, the colours and the rules the layout keeps.
//
// The JSON was first written by tools/banana-bay-greybox/build.mjs. It is the source from here on:
// edit it by hand or replace it with an export from the in-game editor. The build script sees such an
// edit and refuses to write over it. Never regenerate either file from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, the crystal, the gate, the rider) keep their own
// look. Scenery models draw in one grey because the level sets jungleStyle 'greybox'; a surface is a
// flat colour because its own data says tex "solid" with that colour, so new pieces need the same two fields.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
import type { CustomLevelData } from '../level';
import level from './banana-bay-greybox.json';
import bonus from './banana-bay-greybox-bonus.json';

export const BANANA_BAY_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const BANANA_BAY_GREYBOX_BONUS = bonus as unknown as CustomLevelData;
