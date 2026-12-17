// Rolling Bones (Grey Box): a development copy of the Rolling Bones course and of its bonus room,
// Moonbone Vault, for reworking their layouts, and the reference for porting those layouts to Unreal.
//
// rolling-bones-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up, the course running toward negative Z. rolling-bones-greybox-bonus.json
// holds its bonus room the same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room, with the same
// removals as the Ripcord River copy. The course lost its plants and trees, its torches (the refuge
// wall torches and the roadside vigils), the posts beside its jump take-offs and bowl ends, the
// carved aqueduct shells over its bowls and their bronze coping (the bowls themselves now show), and
// its waterfall, foam, riverbed, plunge basin and the rock outcrops that framed the falls. The river
// is a flat blue surface; the invisible contact pits under it still kill. Its refuges, ruins,
// aqueduct piers and remnants and its eleven bone landmarks stay as grey shapes, and its stamping
// stones are plain grey blocks of the same size. The room lost all of its background scenery (bone
// monuments, rock shelves, plants and its three painted sky and valley cards) and its torches; its
// rock decks and jawbone perches are plain blocks, its breakaway vertebrae and rising sarcophagus
// are plain grey slabs of the same size, and its blackwater is a flat blue sheet over the pit that
// kills. Nothing connects either file to its original any more: edit the JSON by hand (or replace
// it with an export from the in-game editor) and never regenerate it from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, the crystal, the gate, the rider, the pursuit
// boulder, the rolling stone, and the timber frames the game draws for pendulums and stamping
// stones) keep their own look. Scenery models draw in one grey because the level sets jungleStyle
// 'greybox'; a surface is grey because its own data says tex "solid" with a grey colour, so new
// pieces need the same two fields.
//
// The course places its bonus pad itself (the "bonusplatform" component), where the published
// course's pad stands; the room behind it is the second file.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
//
// Both files are imported as text and parsed when the copy loads. A plain JSON import turns a
// course this size into one JavaScript object literal, and the release build then holds a
// syntax-tree node for every number in it.
import type { CustomLevelData } from '../level';
import level from './rolling-bones-greybox.json?raw';
import bonus from './rolling-bones-greybox-bonus.json?raw';

export const ROLLING_BONES_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const ROLLING_BONES_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
