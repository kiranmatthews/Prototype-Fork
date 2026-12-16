// Sunset Safari (Grey Box): a development copy of the Sunset Safari course (data name Custard Creek)
// and of its bonus room, Willowmill Cache, for reworking their layouts, and the reference for
// porting those layouts to Unreal.
//
// sunset-safari-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up. sunset-safari-greybox-bonus.json holds its bonus room the same way: a
// side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// its trees and plant scenery, the painted image mattes and sky, the rolling stones, the animated
// waterfall curtains with their foam and pool beds, and every level texture: its creek water is a
// flat untextured sheet and every other surface is flat grey. The room lost all of its background
// scenery, and its three sculpted sandstone shelves became plain blocks. Nothing connects either
// file to its original any more: edit the JSON by hand (or replace it with an export from the
// in-game editor) and never regenerate it from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, enemies, the crystal, the gate, the rider) keep
// their own look. Scenery models draw in one grey because the level sets jungleStyle 'greybox'; a
// surface is grey because its own data says tex "solid" with a grey colour, so new pieces need the
// same two fields.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
import type { CustomLevelData } from '../level';
import level from './sunset-safari-greybox.json';
import bonus from './sunset-safari-greybox-bonus.json';

export const SUNSET_SAFARI_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const SUNSET_SAFARI_GREYBOX_BONUS = bonus as unknown as CustomLevelData;
