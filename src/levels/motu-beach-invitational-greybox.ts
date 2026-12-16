// Motu Beach Invitational (Grey Box): a development copy of the Motu Beach Invitational skate park,
// for reworking its layout, and the reference for porting that layout to Unreal.
//
// motu-beach-invitational-greybox.json holds the whole park as plain data: one component per line,
// world units in metres, Y up.
//
// It began in December 2026 as a one-time copy of the published park. It lost its plant models
// (hibiscus bushes, flower vines and flower pots), the spectator stands (grandstands, their back
// fascias and front sponsor barriers, shade sails and canopy columns), the sponsor logos and
// stickers, the painted floor graphic, the animated ocean (a flat blue sheet named "Flat sea"
// stands in, with no collision: a fall into the water reaches killY and respawns the rider) and the
// painted sky; every surface, the sand included, became flat untextured grey, and the billboards
// became blank boards. Names lost their "Motu / " prefix, so none of the published park's
// presentation (the crowd, its sky and sun, the sign pictures and the floodlight glow) attaches to
// the copy. Each palm crown was moved onto the tip of its leaning trunk.
// Nothing connects the file to its original any more: edit the JSON by hand (or replace it with an
// export from the in-game editor) and never regenerate it from the published sources.
//
// The copy plays as a free skate park: the competition runs only on the published park's id, and
// it has no bonus room.
//
// The rider keeps its own look. Scenery models draw in one grey because the level sets jungleStyle
// 'greybox'; a surface is grey because its own data says tex "solid" with a grey colour, so new
// pieces need the same two fields.
//
// It is registered in src/greyboxLevels.ts, which also explains how the park is opened and why it
// records no campaign progress.
import type { CustomLevelData } from '../level';
import level from './motu-beach-invitational-greybox.json';

export const MOTU_BEACH_INVITATIONAL_GREYBOX_LEVEL = level as unknown as CustomLevelData;
