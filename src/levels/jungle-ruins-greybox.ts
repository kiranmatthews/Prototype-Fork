// Jungle Ruins (Grey Box): a development copy of the Jungle Ruins course and of its bonus room,
// Fern Reliquary, for reworking their layouts, and the reference for porting those layouts to Unreal.
//
// jungle-ruins-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up, the course running toward negative Z. jungle-ruins-greybox-bonus.json holds
// its bonus room the same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// its plant models, its temple models and its painted backdrops, and its sea became one flat plane
// with an invisible swimming volume over the cove; the floors those temple models used to dress are
// now drawn as plain blocks. The room lost all of its background scenery, and its terraces became
// plain platforms. Every surface became flat untextured grey. The rocks, cave walls, pit walls and
// the trunk grind log stay, drawn grey. Nothing connects either file to its original any more: edit
// the JSON by hand (or replace it with an export from the in-game editor) and never regenerate it
// from the published sources.
//
// The campaign course places its bonus pad in code; this copy carries its own bonusplatform.
//
// Shared game objects (crates, fruit, enemies, checkpoints, the crystal, the clock, the gate, the
// rider) keep their own look. Scenery models draw in one grey because the level sets jungleStyle
// 'greybox'; a surface is grey because its own data says tex "solid" with a grey colour, so new
// pieces need the same two fields.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
import type { CustomLevelData } from '../level';
import level from './jungle-ruins-greybox.json';
import bonus from './jungle-ruins-greybox-bonus.json';

export const JUNGLE_RUINS_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const JUNGLE_RUINS_GREYBOX_BONUS = bonus as unknown as CustomLevelData;
