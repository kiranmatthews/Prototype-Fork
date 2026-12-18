// Hogsworth Harbour (Grey Box): a development copy of the Hogsworth Harbour course (data name Rooftop
// Relay) and of its bonus room, The Storm Parlour, for reworking their layouts, and the reference for
// porting those layouts to Unreal.
//
// hogsworth-harbour-greybox.json holds the whole course as plain data: one component per line, world
// units in metres, Y up, the rooftop chain running toward negative Z through six districts.
// hogsworth-harbour-greybox-bonus.json holds its bonus room the same way: a side-on course along X,
// played on the z = 0 plane.
//
// Both began in December 2026 as one-time copies of the published course and room. The course lost
// every scenery model (bay windows, window boxes, awnings, balconies, dormers, cupolas, lamps, the
// manors, estates and clubhouse, hydrangeas, pines and oaks), the fitted rooftop architecture drawn
// over its roofs (fascia, flashing, belvederes, estate foundations, compass roses and pennants), its
// painted storm sky, its rain with the rain and thunder sounds, its height fog and the wet-roof look.
// The building masses under the roofs now show all the way down to the street. The district
// wayfinding stays, in one dark grey: the stripe at the end of each roof, the posts beside the loose
// construction deck and the atrium's lower floor. Every surface lost its cedar, metal and paving
// textures and became flat grey: roofs light, building masses dark, and parapets, planters, vents and
// freight blocks in between. The roofs keep their slip and grip, so they ride as before. The room
// lost all of its scenery (the veranda, balustrades, manor and estates, trees, planters, pots, vines
// and rocks), its lawns and the side gardens that killed on contact, the far riverbank and the estate
// foundations under its porch. Its porch floors, shelves, benches, fold-down bridge and revealed
// boards are plain grey blocks, and its river is a flat blue sheet with no collision: the invisible
// pit under it still catches a fall into the water, or off either end of the porch. Both became a
// plain grey day. Nothing connects either file to its original any more: edit the JSON by hand (or
// replace it with an export from the in-game editor) and never regenerate it from the published
// sources.
//
// Shared game objects (crates, fruit, checkpoints, the crystal, the clock, the bonus pad, the gate,
// the rider) keep their own look. A surface is grey because its own data says tex "solid" with a grey
// colour, so new pieces need the same two fields; scenery models added later draw in one grey because
// the level sets jungleStyle 'greybox'.
//
// The course places its crystal and its bonus pad itself (the "crystal" and "bonusplatform"
// components). The published course's pad is placed by the campaign code, which a copy does not get,
// so the copy's pad is authored where the published build puts it; the room behind it is the second
// file.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why
// it records no campaign progress.
//
// Both files are imported as text and parsed when the copy loads, which keeps the release build's
// memory down (see src/levels/uga-ambush-greybox.ts).
import type { CustomLevelData } from '../level';
import level from './hogsworth-harbour-greybox.json?raw';
import bonus from './hogsworth-harbour-greybox-bonus.json?raw';

export const HOGSWORTH_HARBOUR_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const HOGSWORTH_HARBOUR_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
