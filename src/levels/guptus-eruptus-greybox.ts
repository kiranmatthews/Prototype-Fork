// Guptus Eruptus (Grey Box): a development copy of the Guptus Eruptus course (level id
// nightworks-after-hours, data name Nightworks: After Hours) and of its bonus room, Caldera
// Counterweights, for reworking their layouts, and the reference for porting those layouts to Unreal.
//
// guptus-eruptus-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up. The course climbs from the freight docks toward negative Z, turns east over
// the counterweight ridges and runs on to the summit; its camera nodes carry it round the turns.
// guptus-eruptus-greybox-bonus.json holds its bonus room the same way: a side-on course along X,
// played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// everything that is not played on: the basalt formations, stone bank edging, distant arches and the
// rock bodies under its roads, the chipped-stone caps over its ramps, the caldera panorama, rim,
// terraces and lava lake (and with them the plume, smoke, embers, backdrop and fog culling), the
// fissure lights, every torch, the delivery rocks' braziers and the four goblins. Its six ramps,
// which the caps drew, are drawn themselves. The rock islands, delivery rocks, shift-station phase
// rocks and moving ridges keep their rock shapes and exact rock collision, now flat untextured grey;
// the islands float over the void, as authored. Night became a plain grey day. The room lost the
// same caldera scenery, its basalt, its braziers and the ferry's brazier; its shelves, ferry and
// breathing rock are grey rock too. Nothing connects either file to its original any more: edit the
// JSON by hand (or replace it with an export from the in-game editor) and never regenerate it from
// the published sources.
//
// Shared game objects (crates, fruit, checkpoints, the clock, the crystal, the gate, the bonus pad,
// the counterweight pendulums, the rider) keep their own look. A surface is grey because its own
// data says tex "solid" with a grey colour, so new pieces need the same two fields. A rock island
// (a platform with a night* dkind) also needs emissive "#000000", or its rock model glows navy. The
// level format allows emissive on platforms only, so the moving and phasing rocks and the ridges
// keep the model's faint default glow.
//
// The course places its bonus pad itself (the "bonusplatform" component, Summit bonus dock), where
// the published course's stands; the room behind it is the second file.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
//
// Both files are imported as text and parsed when the copy loads, which keeps the release build's
// memory down (see src/levels/uga-ambush-greybox.ts).
import type { CustomLevelData } from '../level';
import level from './guptus-eruptus-greybox.json?raw';
import bonus from './guptus-eruptus-greybox-bonus.json?raw';

export const GUPTUS_ERUPTUS_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const GUPTUS_ERUPTUS_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
