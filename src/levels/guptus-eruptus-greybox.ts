// Guptus Eruptus (Grey Box) — One tune, three turns. A night climb of a volcano, laid out from scratch in
// December 2026: a standalone course, and the reference for the Unreal port. The mountain knocks three times
// and rests, once a bar, and a stone is as long as its note. docs/GUPTUS_ERUPTUS_GREYBOX.md has the route, the
// map, the colours and the clock.
//
// Edit the JSON directly, or replace it with an export from the in-game editor. The drawing in
// tools/guptus-eruptus-greybox refuses to overwrite a hand edit. Never regenerate either file from the campaign
// course (id nightworks-after-hours, data name Nightworks: After Hours).
//
// Halfway up a mooring hands him a kite (kiteRoute.pickup): four flights of mid-air swings round the mountain and
// down into its crater. The bonus pad in the miners' alcove opens the original grey Caldera Counterweights, the
// second file: a side-on room along X, played on the z = 0 plane.
//
// Both entries load on demand via src/greyboxLevels.ts and record no campaign progress. The files are imported as
// text and parsed when the course opens, which keeps the release build's memory down.
import type { CustomLevelData } from '../level';
import level from './guptus-eruptus-greybox.json?raw';
import bonus from './guptus-eruptus-greybox-bonus.json?raw';

export const GUPTUS_ERUPTUS_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const GUPTUS_ERUPTUS_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
