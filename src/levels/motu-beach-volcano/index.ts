// ARCHIVE: Motu Beach Invitational's grey box as it was first published, on 23 December 2026: a painted volcano with its fire
// running down to the sea, a turtle, a carved temple, murals and tapa patterns. The park that took its place is a town's
// waterfront on the same ground (src/levels/motu-beach-park/, docs/MOTU_BEACH_PARK.md).
//
// It is kept so that the two can be ridden side by side and things picked out of the old one. It is not worked on: the editor
// changes nothing in it, and copies parts out of it. level.json is
// what the park's code made that day; that code is in the history (commit 3a3677c1, src/levels/motu-beach-park/). The other files
// here are how it was drawn: patterns, pictures and paints that the toon look has since lost.
//
// To drop it: delete this folder and its entry in src/greyboxLevels.ts. Its name stays in KEPT_LOOKS (src/toonPark.ts): a browser
// may hold a level that was imported from an export of it, and could save nothing any more if that look were unknown.
import type { CustomLevelData } from '../../level';
import { keepToonLook } from '../../toonPark';
import level from './level.json?raw';
import { VOLCANO_LOOK } from './look';
import { VolcanoPark } from './park';

const { paints, cloths, pictures } = VOLCANO_LOOK;
keepToonLook('motu-volcano', { paints: Object.keys(paints), sheets: [cloths, pictures].flatMap(Object.keys), wear: (...park) => new VolcanoPark(...park) });

export const MOTU_BEACH_VOLCANO_LEVEL = JSON.parse(level) as CustomLevelData;
