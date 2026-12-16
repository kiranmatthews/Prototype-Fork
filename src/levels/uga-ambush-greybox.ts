// Uga Ambush (Grey Box): a development copy of the Uga Ambush course and of its bonus room, for
// reworking their layouts, and the reference for porting those layouts to Unreal.
//
// uga-ambush-greybox.json holds the whole course as plain data: one component per line, world units
// in metres, Y up, the course running toward negative Z (it turns east near z = -1720).
// uga-ambush-greybox-bonus.json holds its bonus room the same way: a side-on course along X, played
// on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// its plants and trees (turf tufts, ferns, leaf clusters, hanging leaves and the distant canopy) and
// its five rolling boulders. The room lost all of its background scenery, its plants, its image
// mattes (canyon skyline, distant ruins, trailing moss) and its painted sky; the eroded roots under
// its courts stay. Unlike the other grey box copies, both keep their textures: surfaces keep their
// stone, earth and turf, and rock models keep their painted look. Nothing connects either file to
// its original any more: edit the JSON by hand (or replace it with an export from the in-game
// editor) and never regenerate it from the published sources.
//
// The course places its bonus pad itself (the "bonusplatform" component), where the published
// course's pad stood; the room behind it is the second file.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
//
// Both files are imported as text and parsed when the copy loads. A plain JSON import turns the
// 6 MB course into one JavaScript object literal: the release build then holds a syntax-tree node for
// every number in it, and ran out of memory.
import type { CustomLevelData } from '../level';
import level from './uga-ambush-greybox.json?raw';
import bonus from './uga-ambush-greybox-bonus.json?raw';

export const UGA_AMBUSH_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const UGA_AMBUSH_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
