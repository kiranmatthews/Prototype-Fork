// Beach Street (Grey Box): a level of its own that reworks Beach Street's layout, with its bonus room,
// Rooftop Deliveries. It is the reference for porting the layout to Unreal and for dressing it later.
//
// beach-street-greybox.json holds the whole course as plain data: one component per line, world units
// in metres, Y up. beach-street-greybox-bonus.json holds its bonus room the same way: a side-on course
// along X, played on the z = 0 plane.
//
// Both began in December 2026 as copies of the published course and room. Later that month the course
// was laid out afresh: it no longer shares geometry with Beach Street. The kite now follows a path that
// turns, climbs over roofs, flies across a harbour, rides a pier coaster and lets go for a finish on
// foot. That path, the flights, camera shots and moving set pieces are the level's `kiteRoute` (see
// src/kiteRoute.ts). docs/beach-street/GREYBOX_ROUTE.md has the map, the colour key, the names to dress
// by and how a set piece is rigged. The bonus uses the big wheel for a crate puzzle on foot.
//
// Nothing connects either file to the published course: edit the JSON by hand (or replace it with an
// export from the in-game editor) and never regenerate it from the published sources.
//
// Shared game objects (crates, fruit, checkpoints, enemies, the crystal, the gate, the rider and the
// tow kite) keep their own look. Surfaces are flat because their own data says tex "solid" with a
// colour, so new pieces need the same two fields.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
import type { CustomLevelData } from '../level';
import level from './beach-street-greybox.json';
import bonus from './beach-street-greybox-bonus.json?raw';

export const BEACH_STREET_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const BEACH_STREET_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
