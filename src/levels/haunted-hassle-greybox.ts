// Haunted Hassle (Grey Box): a development copy of the Haunted Hassle course and of its bonus room,
// for reworking their layouts, and the reference for porting those layouts to Unreal.
//
// haunted-hassle-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up, the course running toward negative Z along the Blockworks route
// (src/levels/blockworks-geometry.ts), which swings east and west as it goes.
// haunted-hassle-greybox-bonus.json holds its bonus room the same way: a side-on course along X,
// played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// all of its decoration (parapets, wall bays, viaducts, plants, cliffs, lanterns, spires, rides,
// sludge, the castle and the image mattes behind it) and the roof modules that dressed its jump
// blocks; its decks, wedges, rails, lifts and switch blocks lost their Blockworks models and draw as
// the plain blocks they always collided as. Some joins were reshaped so that rolling over them does
// not stop the board: the entry shelf, courtyard, crown and relay wedges are wider and point along
// the line a rider takes, the east gallery and both relay roads widen to meet their wedges, the vert
// vault's entry and exit blend into its walls, the switch bridge is one continuous deck instead of
// ten lids, and the 3-4 cm steps at foundations, galleries and the foundry lids are gone. The room
// lost all of its background scenery and its image mattes. Every surface became flat untextured
// grey except the course's slippery floors, which keep the ice they need. Nothing connects either
// file to its original any more: edit the JSON by hand (or replace it with an export from the
// in-game editor) and never regenerate it from the published sources.
//
// The course keeps seven vents of the green eco from the Jump lab, as "greenecovent" decor: visual
// particles only, with no collision, pickup or force (src/greenEcoFire.ts).
//
// Shared game objects (crates, fruit, checkpoints, the crystal, the gate, the rider, the enemies)
// keep their own look. A surface is grey because its own data says tex "solid" with a grey colour,
// so new pieces need the same two fields.
//
// The course places its bonus pad itself (the "bonusplatform" component), where the published
// course's pad stood; the room behind it is the second file.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
//
// Both files are imported as text and parsed when the copy loads, as the other large grey box
// copies are: a plain JSON import turns the course into one JavaScript object literal, which the
// release build holds as a syntax-tree node per number.
import type { CustomLevelData } from '../level';
import level from './haunted-hassle-greybox.json?raw';
import bonus from './haunted-hassle-greybox-bonus.json?raw';

export const HAUNTED_HASSLE_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const HAUNTED_HASSLE_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
