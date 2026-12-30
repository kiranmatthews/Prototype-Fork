// Guptus Eruptus (Grey Box) — Hop the fire. A night climb of a volcano as a side-scroll, laid out from scratch at the
// end of December 2026: a standalone course, and the reference for the Unreal port. It runs from left to right on one
// line (z = 0) in the manner of Pier Pressure, and every verse of it is one figure: drop in, hop the fire, out over the
// brim, be caught. docs/GUPTUS_ERUPTUS_GREYBOX.md has the route, the map and the colours.
//
// Edit the JSON directly, or replace it with an export from the in-game editor. Or change its verses in
// tools/guptus-eruptus-greybox and write it anew, which refuses to overwrite a hand edit. Never regenerate either file
// from the campaign course (id nightworks-after-hours, data name Nightworks: After Hours).
//
// Out of the last crater of the climb a kite catches him (kiteRoute.pickup) and carries him into the picture: three
// flights between slabs of fire, then the side view again over the rim, and the gate. The bonus pad over the second rope
// of verse 8 opens the original grey Caldera Counterweights, the second file: a side-on room along X, played on the
// z = 0 plane.
//
// Both entries load on demand via src/greyboxLevels.ts and record no campaign progress. The files are imported as
// text and parsed when the course opens, which keeps the release build's memory down.
import type { CustomLevelData } from '../level';
import level from './guptus-eruptus-greybox.json?raw';
import bonus from './guptus-eruptus-greybox-bonus.json?raw';

export const GUPTUS_ERUPTUS_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const GUPTUS_ERUPTUS_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
