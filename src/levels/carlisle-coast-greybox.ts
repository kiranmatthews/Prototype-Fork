// Carlisle Coast (Grey Box): a development copy of the Carlisle Coast course and of its bonus room,
// Springtide Skippers, for reworking their layouts, and the reference for porting those layouts to
// Unreal.
//
// carlisle-coast-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up. The course runs 4 km toward negative Z along a winding coastline and drops
// about 221 m from its start to the harbour. carlisle-coast-greybox-bonus.json holds its bonus room
// the same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// its whole harbour dressing (boardwalks, pier timbers, steel decks and deck machinery, fishing
// boats, rigging, the market and repair sheds and the coastal banks), its timber and painted-steel
// surface looks, its lanterns, harbour lights and lighthouse haze, its animated sea, its harbour
// water and wind sounds and its night sky, and the cliffs, sea stacks and coastal strata that massed
// the shore. Its sea is one flat, opaque blue ribbon named "Flat sea" that steps down with the course
// and has no collision: the course's invisible "Sea reset" pits still catch a fall into the sea. The
// animated road-cone guys are gone with the red teeth they stood on and the instant-kill strips under
// them; each of the 78 cones is now a plain standing grunt where it stood, so a crossing guard can be
// stomped, spun or hit, and touching one costs a hit. The springs bounce across their whole top: the
// published course's marine nets limited the bounce to the net. The room lost its quay pilings, its
// spring buoys and its breakwaters, its boats are plain boxes that keep their travel and timing, and
// its harbour is a flat blue sheet; its invisible pit still catches a fall into the water. Every
// surface became flat untextured grey: decks and quays light grey, spring posts darker, springs and
// moving springs lightest, the eighteen slippery slicks a cooler grey and the two route chevrons dark.
// Both became a plain grey day. Nothing connects either file to its original any more: edit the JSON
// by hand (or replace it with an export from the in-game editor) and never regenerate it from the
// published sources.
//
// Shared game objects (crates, fruit, checkpoints, the crystal, the clock, the bonus pad, the gate,
// the grunts, the rope trampolines, the rider) keep their own look. A surface is grey because its own
// data says tex "solid" with a grey colour, so new pieces need the same two fields; scenery models
// added later draw in one grey because the level sets jungleStyle 'greybox'. A moving piece also needs
// geometry of its own: the engine draws a mover without vertices as its riveted metal plate whatever
// its tex says, so every mover here carries its shape. The published course's harbour presentation
// attaches by the published data names; the copies' own names keep it away.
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
import level from './carlisle-coast-greybox.json?raw';
import bonus from './carlisle-coast-greybox-bonus.json?raw';

export const CARLISLE_COAST_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const CARLISLE_COAST_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
