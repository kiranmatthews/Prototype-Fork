// Banana Bay (Grey Box): a development copy of the Banana Bay course and of its bonus room, for
// reworking their layouts, and the reference for porting those layouts to Unreal.
//
// banana-bay-greybox.json holds the whole course as plain data: one component per line, world units
// in metres, Y up, the course running toward negative Z. banana-bay-greybox-bonus.json holds its
// bonus room the same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course (captured from the
// hand-built beach with the editor's copy) and room. They lost their enemies, the repeating hibiscus
// bush and broadleaf plant, the animated ocean and its shore foam (a flat blue sheet named "Flat
// sea" stands in, with no collision: the course's invisible pit still catches a fall into the water)
// and the painted sky; every surface, the sand included, became flat untextured grey. Each
// plank boardwalk became plain boxes: one deck platform for each straight level run, one ramp for
// each climb, and a thin solid wall along each edge (only the far edge in the side-on bonus room).
// A boardwalk's pieces share an editor group named "Boardwalk · <name>", so a run is moved,
// lengthened or shortened together. Each palm crown was moved onto the tip of its leaning trunk.
// Nothing connects either file to its original any more: edit the JSON by hand (or replace it with
// an export from the in-game editor) and never regenerate it from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, the crystal, the gate, the rider) keep their own
// look. Scenery models draw in one grey because the level sets jungleStyle 'greybox'; a surface is
// grey because its own data says tex "solid" with a grey colour, so new pieces need the same two fields.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
import type { CustomLevelData } from '../level';
import level from './banana-bay-greybox.json';
import bonus from './banana-bay-greybox-bonus.json';

export const BANANA_BAY_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const BANANA_BAY_GREYBOX_BONUS = bonus as unknown as CustomLevelData;
