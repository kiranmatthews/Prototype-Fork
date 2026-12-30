// Carlisle Coast (Grey Box): a coloured grey box of the Carlisle Coast course, laid out anew in December 2026, and the
// plain grey copy of its bonus room, Springtide Skippers. It is the reference for porting the layout to Unreal.
//
// carlisle-coast-greybox.json holds the whole course as plain data: one component per line, world units in metres, Y up.
// Eighteen sections run north along a winding coast, all of them over one sea at y 0: nets lift the rider, slippery slides
// spend the height again. The straights stand square to the world and carry the nets and the machines; every bend is a slide.
// The names and the ideas of the sections are those of the published course. Nothing connects the file to it any more, nor to
// the first grey copy that stood here before: edit the JSON by hand (or replace it with an export from the in-game editor) and
// never regenerate it from the published sources. docs/CARLISLE_COAST_GREYBOX.md explains the layout, how it is ridden and
// which numbers hold it together; tools/carlisle-coast-greybox/ drew it once, and stops when the file has been edited since.
//
// One colour, one meaning: stone is for standing on (paler where there is time to rest), ice blue is slippery, orange throws,
// teal travels, violet turns, gold is for grinding, red bars ask for a jump and a white bar for none, red and white pushes or
// hurts. A surface is coloured because its own data says so (tex "solid" and a colour, or vertex colours), so new pieces need
// the same. The level does not set jungleStyle: with 'greybox' there every net would be a flat slab, and this course keeps the
// game's rope nets, which give under him (src/ropeTrampolines.ts hangs them in orange rope with a pale ring to aim at because
// the level says greyboxColours). A moving piece needs geometry of its own to have a colour, except a moving net, which must
// have none to get its ropes.
//
// carlisle-coast-greybox-bonus.json holds the bonus room the same way: a side-on course along X, played on the z = 0 plane. It
// began in December 2026 as a one-time copy of the published room, in flat untextured grey, without its quay pilings, spring
// buoys and breakwaters; its boats are plain boxes that keep their travel and timing.
//
// Both are registered in src/greyboxLevels.ts, which also explains how the course is opened and why it records no campaign
// progress. Both files are imported as text and parsed when the copy loads, which keeps the release build's memory down (see
// src/levels/uga-ambush-greybox.ts).
import type { CustomLevelData } from '../level';
import level from './carlisle-coast-greybox.json?raw';
import bonus from './carlisle-coast-greybox-bonus.json?raw';

export const CARLISLE_COAST_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const CARLISLE_COAST_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
