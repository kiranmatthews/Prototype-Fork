// Tunnelbore Tracks (Grey Box): a development copy of the Tunnelbore Tracks course (whose published
// data is named Hollowwake Descent) and of the room its bonus pad opens, for reworking their layouts,
// and the reference for porting those layouts to Unreal.
//
// tunnelbore-tracks-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up, the tunnels descending toward negative Z; the boulder chase's track, camera
// path, forks and shelters are in its settings. tunnelbore-tracks-greybox-bonus.json holds its bonus
// room the same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies. The course is a copy of the published course. It
// lost its small and detailed scenery models: the glowing cave fungus and their lamps, the timber
// ribs and drains, the floodgates, the roof skylights and their light shafts, the slate outcrops at
// the wall feet, the rock bed under the flooded breaks, the slate formations packed outside the bore
// walls and the distant wreck silhouette. Its grind rails lost their modelled rail and posts, its
// collapsing catwalk is plain grey, the water under its floor breaks is a flat blue sheet (the pits
// there still kill), and its dark fog became grey. The fitted tunnel bores stay and draw in flat grey
// with no lamps, because the level sets jungleStyle 'greybox'; the invisible collision tubes inside
// them are the riding surface. The fork spines, the refuge shoulders and lintels, the release-chute
// lintels and the wreck cavern cliffs stay as grey rock models; the spines are all that shows the
// invisible walls that split each fork. The published course has no room of its own: its pad opens
// Sunset Safari's room, Willowmill Cache. The copy's room is a standalone copy of that room's grey box
// (sunset-safari-greybox-bonus.json) under its own name. Nothing connects either file to its original
// any more: edit the JSON by hand (or replace it with an export from the in-game editor) and never
// regenerate it from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, the clock, the crystal, the gate, the rider, the
// chase boulders and the enemies) keep their own look. Scenery models draw in one grey because the
// level sets jungleStyle 'greybox'; a surface is grey because its own data says tex "solid" with a
// grey colour, so new pieces need the same two fields.
//
// The campaign places the published course's crystal and bonus pad in code. The copy places them
// itself (the "crystal" and "bonusplatform" components), where the published course's stand; the
// crystal sits 6 m past the gate, as it does there.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
//
// Both files are imported as text and parsed when the copy loads. A plain JSON import turns the
// 5 MB course (most of it the collision tubes) into one JavaScript object literal: the release build
// then holds a syntax-tree node for every number in it, which runs it out of memory.
import type { CustomLevelData } from '../level';
import level from './tunnelbore-tracks-greybox.json?raw';
import bonus from './tunnelbore-tracks-greybox-bonus.json?raw';

export const TUNNELBORE_TRACKS_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const TUNNELBORE_TRACKS_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
