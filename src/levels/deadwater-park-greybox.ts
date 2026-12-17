// Deadwater Park (Grey Box): a development copy of the Deadwater Park course and of its bonus room,
// for reworking their layouts, and the reference for porting those layouts to Unreal.
//
// deadwater-park-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up, the course running downhill toward negative Z (from the admission deck at
// y = 130 to the finish court at y = -165). deadwater-park-greybox-bonus.json holds its bonus room
// the same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course kept
// every piece and lost only its look: every surface and every art piece (signs, kiosks, rims, piers,
// lattice, palms) became flat untextured grey. Art pieces take a grey as light as their old colour,
// so sign lettering still reads against its face, and the painted route arrows are a darker grey so
// they still show on the decks. The three service-well pools are flat blue sheets, renamed so the
// standing-water shader no longer attaches to them by name; the pits beneath them still kill. The
// painted sky became grey fog, kept long because the course drops about 300 m over 1.3 km. The room
// lost all of its background scenery (the rear pool basins, tiled walls, flume outlets and
// maintenance kiosks), and its courts are plain grey. Nothing connects either file to its original
// any more: edit the JSON by hand (or replace it with an export from the in-game editor) and never
// regenerate it from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, the clock, the crystal, the gate, the rider) keep
// their own look. A surface is grey because its own data says tex "solid" with a grey colour, so new
// pieces need the same two fields. The palm fronds keep the name "Palm frond", which is what keeps
// them from colliding.
//
// The course places its crystal and its bonus pad itself (the "crystal" and "bonusplatform"
// components), where the published course's stand; the room behind the pad is the second file.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
//
// Both files are imported as text and parsed when the copy loads. A plain JSON import turns the
// course into one JavaScript object literal: the release build then holds a syntax-tree node for
// every number in it, which runs it out of memory.
import type { CustomLevelData } from '../level';
import level from './deadwater-park-greybox.json?raw';
import bonus from './deadwater-park-greybox-bonus.json?raw';

export const DEADWATER_PARK_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const DEADWATER_PARK_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
