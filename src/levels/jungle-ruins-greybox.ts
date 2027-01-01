// Jungle Ruins (Grey Box): a development copy of the Jungle Ruins course and of its bonus room,
// Fern Reliquary, for reworking their layouts, and the reference for porting those layouts to Unreal.
//
// jungle-ruins-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up. jungle-ruins-greybox-bonus.json holds its bonus room the same way: a side-on
// course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The room is still
// that copy, in flat grey. The course is not: later that month its layout was thrown away and drawn
// again as a 3.7 km loop from the beach to the top of a temple and back, in flat colours that say
// what a surface does. docs/JUNGLE_RUINS_GREYBOX.md has the places, the colours and the rules the
// layout keeps.
//
// The JSON was first written by tools/jungle-ruins-greybox/build.mjs. It is the source from here on:
// edit it by hand or replace it with an export from the in-game editor. The build script sees such an
// edit and refuses to write over it. Never regenerate either file from the published sources.
//
// The campaign course places its bonus pad in code; this copy carries its own bonusplatform.
//
// Shared game objects (crates, fruit, enemies, checkpoints, the crystal, the clock, the gate, the
// rider) keep their own look. Scenery models draw in one grey because the level sets jungleStyle
// 'greybox'; a surface is a flat colour because its own data says tex "solid" with that colour, so
// new pieces need the same two fields.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
import type { CustomLevelData } from '../level';
import level from './jungle-ruins-greybox.json';
import bonus from './jungle-ruins-greybox-bonus.json?raw';

export const JUNGLE_RUINS_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const JUNGLE_RUINS_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
