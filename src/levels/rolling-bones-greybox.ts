// Rolling Bones (Grey Box): a development copy of the Rolling Bones course and of its bonus room,
// Moonbone Vault, for reworking their layouts, and the reference for porting those layouts to Unreal.
//
// rolling-bones-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up, the course running toward negative Z at first. rolling-bones-greybox-bonus.json
// holds its bonus room the same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The room is still
// that copy, stripped to flat grey. The course is not: later that month its layout was thrown away and
// drawn again as a 2.9 km ride through a thunderstorm at night, the last and hardest boulder chase, in
// flat colours that say what a thing is for. docs/ROLLING_BONES_GREYBOX.md has the scenes, the colours
// and the rules the layout keeps.
//
// The JSON was first written by tools/rolling-bones-greybox/build.mjs. It is the source from here on:
// edit it by hand or replace it with an export from the in-game editor. The build script sees such an
// edit and refuses to write over it. Never regenerate either file from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, the crystal, the gate, the rider, torch flames) keep
// their own look. The boulders are recoloured by the level's own data (boulderChase.look and the look of
// each release), and its light and weather change along the road (boulderChase.light). Scenery models
// draw in one grey because the level sets jungleStyle 'greybox'; a surface is a flat colour because its
// own data says tex "solid" with that colour, so new pieces need the same two fields.
//
// The course places its bonus pad itself (the "bonusplatform" component); the room behind it is the
// second file.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
//
// Both files are imported as text and parsed when the copy loads. A plain JSON import turns a
// course this size into one JavaScript object literal, and the release build then holds a
// syntax-tree node for every number in it.
import type { CustomLevelData } from '../level';
import level from './rolling-bones-greybox.json?raw';
import bonus from './rolling-bones-greybox-bonus.json?raw';

export const ROLLING_BONES_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const ROLLING_BONES_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
