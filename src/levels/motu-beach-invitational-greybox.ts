// Motu Beach Invitational (Grey Box): the park of the Motu Beach competition, drawn again from nothing.
//
// It is the development slot of that park: reworked here freely, and the reference for porting its layout to
// Unreal. It began in December 2026 as a one-time grey copy of the published park; later that month the copy's
// layout was thrown away and this park sculpted in its place. Nothing connects it to the published park
// (src/levels/jungle-cup.ts), and neither is ever brought in step with the other.
//
// The park is written in code, district by district, in src/levels/motu-beach-park/ with the park kit
// (src/parkKit/, docs/PARK_KIT.md). docs/MOTU_BEACH_PARK.md has its districts, its lines and the rules it keeps. What
// comes out is ordinary level data: painted meshes, rails, plants. The in-game editor opens it like any level.
//
// It carries `toonPark`: it is ridden by the rules of the archived Shopify parks and drawn in their toon light and
// ink, with paints, pictures, sky, sea and plants of its own (docs/LEVEL_FILE_FORMAT.md).
//
// It plays as a free skate park: the competition runs only on the published park's id, and it has no bonus room.
// It is registered in src/greyboxLevels.ts, which also explains how it is opened and why it records no campaign
// progress.
import { motuBeachPark } from './motu-beach-park/park';

export const MOTU_BEACH_INVITATIONAL_GREYBOX_LEVEL = motuBeachPark();
