// Ripcord River (Grey Box): a development copy of the Ripcord River course and of its bonus room,
// for reworking their layouts, and the reference for porting those layouts to Unreal.
//
// ripcord-river-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up, the course running toward negative Z. ripcord-river-greybox-bonus.json
// holds its bonus room the same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// its plants and trees, its torches, the posts beside its jump take-offs, bowl ends and sluice bank,
// the carved aqueduct shells over its bowls (the bowls themselves now show), and its waterfall,
// foam, riverbed and the rock outcrops that framed the falls; the river is a flat blue surface that
// nothing stands on, and the pits under the water end a fall. The room lost all of its background
// scenery, its decks and stepping stones are plain blocks, and its millpond is a flat blue sheet.
// Every surface became flat untextured grey. Nothing connects either file to its original any more:
// edit the JSON by hand (or replace it with an export from the in-game editor) and never regenerate
// it from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, the crystal, the gate, the rider, the boulder)
// keep their own look. Scenery models draw in one grey because the level sets jungleStyle
// 'greybox'; a surface is grey because its own data says tex "solid" with a grey colour, so new
// pieces need the same two fields.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
import type { CustomLevelData } from '../level';
import level from './ripcord-river-greybox.json';
import bonus from './ripcord-river-greybox-bonus.json';

export const RIPCORD_RIVER_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const RIPCORD_RIVER_GREYBOX_BONUS = bonus as unknown as CustomLevelData;
