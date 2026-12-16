// Waterfall Climb (Grey Box): a development copy of the Waterfall Climb course and of its bonus room,
// for reworking their layouts, and the reference for porting those layouts to Unreal.
//
// waterfall-climb-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up, the river running toward negative Z and the falls climbed side-on along X.
// waterfall-climb-greybox-bonus.json holds its bonus room the same way: a side-on course along X,
// played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// its plants and trees, its gorge banks, cliffs and escarpment, the carved arches, pillars, buttresses
// and corbels under its landings, its sluice wheels and drum brackets, and its painted river, cascades
// and foam. Each bevelled stone landing is now a plain block with the same crown (standing in the water
// on the river, 3 m deep on the falls); the two straight beams on the falls are plain blocks too; the
// curved rides and aqueducts keep their shape. The river, plunge pool and falls are flat blue sheets;
// the river and pool still kill on contact (their pits). The room lost all of its background scenery,
// its decks are plain blocks and its pond is a flat blue sheet. Every surface became flat untextured
// grey. Nothing connects either file to its original any more: edit the JSON by hand (or replace it
// with an export from the in-game editor) and never regenerate it from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, enemies, the crystal, the gate, the rider) keep
// their own look. A surface is grey because its own data says tex "solid" with a grey colour, and the
// level sets jungleStyle 'greybox', so new pieces need the same two fields.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
import type { CustomLevelData } from '../level';
import level from './waterfall-climb-greybox.json';
import bonus from './waterfall-climb-greybox-bonus.json';

export const WATERFALL_CLIMB_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const WATERFALL_CLIMB_GREYBOX_BONUS = bonus as unknown as CustomLevelData;
