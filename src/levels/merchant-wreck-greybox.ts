// The Merchant Wreck (Grey Box): a development copy of The Merchant Wreck course (level id
// drowned-crown) and of its bonus room, The Captain's Last Ledger, for reworking their layouts, and
// the reference for porting those layouts to Unreal.
//
// merchant-wreck-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up, the course running toward negative Z. merchant-wreck-greybox-bonus.json
// holds its bonus room the same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// its palms, potted plants and hanging boughs; the wooden mine arches that ringed the first rope
// bridge like a tunnel; the turquoise crystal clusters, treasure chests, hoards and gold mounds; every
// lantern, lamp cord and torch; the cargo stacks, lighter, cannon, awnings and hanging tackle; the
// skull arch at the treasury (and its masonry collision); the two painted harbour mattes, the
// moonpool light shafts and the painted sky. The reflective sea became a flat blue sheet over the
// deep-water pits, which still kill. The room lost all of its background scenery (hull planking,
// gallery frames, lanterns, cargo and the cabin backing). Every surface became flat untextured grey.
// Nothing connects either file to its original any more: edit the JSON by hand (or replace it with an
// export from the in-game editor) and never regenerate it from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, the level crystal, the gate, enemies, crushers,
// the rider) keep their own look. Scenery models and walkway boards draw in one grey because the
// level sets jungleStyle 'greybox'; a surface is grey because its own data says tex "solid" with a
// grey colour, so new pieces need the same two fields.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
import type { CustomLevelData } from '../level';
import level from './merchant-wreck-greybox.json';
import bonus from './merchant-wreck-greybox-bonus.json';

export const MERCHANT_WRECK_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const MERCHANT_WRECK_GREYBOX_BONUS = bonus as unknown as CustomLevelData;
