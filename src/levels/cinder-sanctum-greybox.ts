// Cinder Sanctum (Grey Box): a development copy of the Cinder Sanctum course and of its bonus room,
// for reworking their layouts, and the reference for porting those layouts to Unreal.
//
// cinder-sanctum-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up. The course winds: down the ravine toward negative Z, west through the
// courts, east up the broken stair, back north along the aqueduct and south over the terraces to
// the sanctuary; its camera nodes carry it round the turns. cinder-sanctum-greybox-bonus.json holds
// its bonus room, Cinder Vault, the same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// every scenery model (the temple masonry kit, columns, arches, roofs, cave walls, river stones,
// trees, ferns and ground cover) and all of its torches and braziers. The masonry floors those
// models dressed are now plain blocks, and the parapets, column cores, shrine walls, gateway piers
// and ravine walls they hid are drawn, so every wall the rider can touch can be seen; those walls
// never were grind edges, and still are not. The sentinels' head cores stay unseen inside the fire
// tikis' own heads. The stone slab over the top flight is a plain block, and the ravine floor lost
// its painted earth. The room lost all of its background scenery (temple fronts, roofs, ferns,
// vines and lamps), and its courts are plain blocks. Night became a plain grey day. Nothing connects
// either file to its original any more: edit the JSON by hand (or replace it with an export from
// the in-game editor) and never regenerate it from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, the crystal, the clock, the gate, the rider, the
// enemies, the fire tikis and the censer) keep their own look. Scenery models draw in one grey
// because the level sets jungleStyle 'greybox'; a surface is grey because its own data says tex
// "solid" with a grey colour, so new pieces need the same two fields.
//
// The course places its crystal and its bonus pad itself (the "crystal" and "bonusplatform"
// components), where the published course's stand; the room behind the pad is the second file.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
//
// Both files are imported as text and parsed when the copy loads, which keeps the release build's
// memory down (see src/levels/uga-ambush-greybox.ts).
import type { CustomLevelData } from '../level';
import level from './cinder-sanctum-greybox.json?raw';
import bonus from './cinder-sanctum-greybox-bonus.json?raw';

export const CINDER_SANCTUM_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const CINDER_SANCTUM_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
