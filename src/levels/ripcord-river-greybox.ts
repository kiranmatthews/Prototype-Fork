// Ripcord River (Grey Box): a development copy of the Ripcord River course and of its bonus room,
// for reworking their layouts, and the reference for porting those layouts to Unreal.
//
// ripcord-river-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up, the course running toward negative Z at first. ripcord-river-greybox-bonus.json
// holds its bonus room the same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The room is still
// that copy, stripped to flat grey. The course is not: later that month its layout was thrown away and
// drawn again as a 2.6 km ride in eleven scenes, in flat colours that say what a thing is for.
// docs/RIPCORD_RIVER_GREYBOX.md has the scenes, the colours and the rules the layout keeps.
//
// The JSON was first written by tools/ripcord-river-greybox/build.mjs. It is the source from here on:
// edit it by hand or replace it with an export from the in-game editor. The build script sees such an
// edit and refuses to write over it. Never regenerate either file from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, the crystal, the gate, the rider) keep their own
// look. The boulder is recoloured by the level's own data (boulderChase.look). Scenery models draw in
// one grey because the level sets jungleStyle 'greybox'; a surface is a flat colour because its own
// data says tex "solid" with that colour, so new pieces need the same two fields.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
import type { CustomLevelData } from '../level';
import level from './ripcord-river-greybox.json';
import bonus from './ripcord-river-greybox-bonus.json?raw';

export const RIPCORD_RIVER_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const RIPCORD_RIVER_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
