// Uga Ambush has an archived course and a current bonus in these two files.
// Edit the main campaign course separately from this layout.
//
// uga-ambush-greybox.json holds the whole course as plain data: one component per line, world units
// in metres, Y up, the course running toward negative Z (it turns east near z = -1720).
// uga-ambush-greybox-bonus.json holds Quayside Cargo the same way: a side-on course along X, played
// on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// its plants and trees (turf tufts, ferns, leaf clusters, hanging leaves and the distant canopy) and
// its five rolling boulders. The room lost all of its background scenery, its plants, its image
// mattes (canyon skyline, distant ruins, trailing moss) and its painted sky; the eroded roots under
// its courts stay. Unlike the other grey box copies, both keep their textures: surfaces keep their
// stone, earth and turf, and rock models keep their painted look. Edit each JSON file by hand
// or export it from the editor. Keep the two course versions independent.
//
// The course here is Uga Ambush-old version. Its pad opens the earlier room.
// The campaign uses the depot and docks layout (id test) with Quayside Cargo from
// uga-ambush-greybox-bonus.json. See themed-bonuses.ts for the two pairings.
//
// Import the data as text and parse it at runtime. A plain JSON import turns the
// 6 MB course into one JavaScript object literal: the release build then holds a syntax-tree node for
// every number in it, and ran out of memory.
import type { CustomLevelData } from '../level';
import level from './uga-ambush-greybox.json?raw';
import bonus from './uga-ambush-greybox-bonus.json?raw';

export const UGA_AMBUSH_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The current Uga Ambush bonus room. */
export const UGA_AMBUSH_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
