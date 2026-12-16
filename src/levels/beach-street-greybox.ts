// Beach Street (Grey Box): a development copy of the Beach Street course and of its bonus room,
// Rooftop Deliveries, for reworking their layouts, and the reference for porting those layouts to
// Unreal.
//
// beach-street-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up, the course running toward negative Z. beach-street-greybox-bonus.json holds
// its bonus room the same way: a side-on course along X, played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room, as the game built
// them. Every town building became one plain grey block (the shops on the left of the street, the
// buildings around them); the hand-set stone sea wall and its piers became one block for each bay
// and pier. The palms, flowers and flower pots, lampposts, lighthouse, clock, festival bunting, painted
// route arrows, offshore islands, the animated ocean and its shore (a flat blue sheet named "Flat
// sea" stands in, with no collision: the pits and killY still catch a fall), the painted sky and the
// bonus room's painted backdrops (its rooftop town, palms, lighthouse and bay mattes) were removed.
// Every surface became flat untextured grey. The bonus room's decks were already plain boxes.
// Nothing connects either file to its original any more: edit the JSON by hand (or replace it with
// an export from the in-game editor) and never regenerate it from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, enemies, the crystal, the gate, the rider and the
// tow kite, which the level's kiteTow flag brings) keep their own look. Scenery models draw in one
// grey because the level sets jungleStyle 'greybox'; a surface is grey because its own data says
// tex "solid" with a grey colour, so new pieces need the same two fields.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
import type { CustomLevelData } from '../level';
import level from './beach-street-greybox.json';
import bonus from './beach-street-greybox-bonus.json';

export const BEACH_STREET_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const BEACH_STREET_GREYBOX_BONUS = bonus as unknown as CustomLevelData;
