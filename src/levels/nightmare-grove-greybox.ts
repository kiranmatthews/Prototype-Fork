// Nightmare Grove (Grey Box): a development copy of the Nightmare Grove course (level id
// jungle-minefield, data name No-Man’s Grove) and of the bonus room behind its pad, for reworking
// their layouts, and the reference for porting those layouts to Unreal.
//
// nightmare-grove-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up, the corridor running toward negative Z from the entrance tunnel to the exit
// tunnel. Its ten minefields are the top-level "minefields" block, unchanged.
// nightmare-grove-greybox-bonus.json holds its bonus room the same way: a side-on course along X,
// played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies. The course lost its plants and trees (undergrowth,
// ferns, bamboo walls, canopy trunks and boughs, hanging lianas), the expedition tents at its
// refuges and every torch and fire basket, and its rails lost their Blockworks rail models and posts.
// Night became a plain grey day. The ten clue canvases keep their pictures: they are the puzzle's
// only safe-path information. The cardboard markers keep their light and dark contrast (pale start
// and end bands, dark edge stripes, grid cells in two alternating greys, the field-6 decoys in a
// grey of their own), so the grid and the field boundaries still read. The earth banks now stand as
// tall as their 12 m colliders, so no unseen wall rises above them. The tunnel bores stay and draw
// flat grey, with no lamps, around the unseen tunnel colliders. Every other surface became flat
// untextured grey.
//
// The published course has no room of its own: its pad, placed in code, opens Willowmill Cache. The
// copy places its pad itself (the "bonusplatform" component), where the published course's stands,
// and its room is a copy of the Sunset Safari grey box room (Willowmill Cache, every surface grey,
// its creek a flat sheet). The room's water sheet lost its lethal flag, which did nothing on a sheet
// with no collision and kept the in-game editor from opening the room; its two water-contact pits
// still end a fall. Nothing connects either file to its original any more: edit the JSON by hand
// (or replace it with an export from the in-game editor) and never regenerate it from the published
// sources.
//
// Shared game objects (crates, checkpoints, the clock, the crystal, the gate, the rider) keep their
// own look. Scenery models draw in one grey because the level sets jungleStyle 'greybox'; a surface
// is grey because its own data says tex "solid" with a grey colour, so new pieces need the same two
// fields.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
//
// Both files are imported as text and parsed when the copy loads, which keeps the release build's
// memory down (see src/levels/uga-ambush-greybox.ts).
import type { CustomLevelData } from '../level';
import level from './nightmare-grove-greybox.json?raw';
import bonus from './nightmare-grove-greybox-bonus.json?raw';

export const NIGHTMARE_GROVE_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const NIGHTMARE_GROVE_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
