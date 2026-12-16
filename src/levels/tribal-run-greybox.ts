// Tribal Run (Grey Box): a development copy of the Tribal Run course and of its bonus room, The
// Resonance Vault, for reworking their layouts, and the reference for porting those layouts to Unreal.
//
// tribal-run-greybox.json holds the whole course as plain data: one component per line, world units
// in metres, Y up, the course running toward negative Z. tribal-run-greybox-bonus.json holds its bonus
// room the same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// every plant and tree (the thickets, ground cover, forest trees and canopy boughs of its bush
// corridor), the painted understory mattes and the painted fresco behind the bonus stone (with the
// two capitals that framed it), and its island guardian patrols. Its translucent shader lagoon is one
// flat, opaque blue sheet named "Flat river" with no collision: the course's invisible pit still
// catches a fall into the water. The room lost all of its background scenery (columns, lintels,
// planters, ferns, painted walls, banners, lanterns and its great drum) and the drum bodies, rims and
// skins dressed around its decks, which are now plain blocks; its pool is a flat blue sheet. Every
// surface became flat untextured grey, the wet slides a cooler grey than the dry path. Nothing
// connects either file to its original any more: edit the JSON by hand (or replace it with an export
// from the in-game editor) and never regenerate it from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, the crystal, the clock, the bonus pad, the gate,
// the fire-head ambushes, the room's rope trampoline, the rider) keep their own look. The stone and
// timber scenery models that remain draw in one grey because the level sets jungleStyle 'greybox'; a
// surface is grey because its own data says tex "solid" with a grey colour, so new pieces need the
// same two fields. A moving piece also needs geometry of its own: the engine draws a mover without
// vertices as its riveted metal plate whatever its tex says, so every mover here carries its box.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course and its room are
// opened and why they record no campaign progress.
import type { CustomLevelData } from '../level';
import level from './tribal-run-greybox.json';
import bonus from './tribal-run-greybox-bonus.json';

export const TRIBAL_RUN_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const TRIBAL_RUN_GREYBOX_BONUS = bonus as unknown as CustomLevelData;
