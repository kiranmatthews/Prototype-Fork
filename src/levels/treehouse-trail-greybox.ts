// Treehouse Trail (Grey Box): a development copy of the Treehouse Trail course and of its bonus
// room, for reworking their layouts, and the reference for porting those layouts to Unreal.
//
// treehouse-trail-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up, the course running toward negative Z. treehouse-trail-greybox-bonus.json
// holds its bonus room the same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// its enemies, the treehouse, the huts, the painted backdrops, the small foliage and the
// rope-and-batten dressing; the room lost all of its background scenery; every surface became flat
// untextured grey. Nothing connects either file to its original any more: edit the JSON by hand (or
// replace it with an export from the in-game editor) and never regenerate it from the published
// sources.
//
// Shared game objects (crates, fruit, checkpoints, the crystal, the gate, the rider) keep their own
// look. Scenery models draw in one grey because the level sets jungleStyle 'greybox'; a surface is
// grey because its own data says tex "solid" with a grey colour, so new pieces need the same two fields.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
import type { CustomLevelData } from '../level';
import level from './treehouse-trail-greybox.json';
import bonus from './treehouse-trail-greybox-bonus.json';

export const TREEHOUSE_TRAIL_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const TREEHOUSE_TRAIL_GREYBOX_BONUS = bonus as unknown as CustomLevelData;
