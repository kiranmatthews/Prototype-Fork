// Motu Beach Invitational: the park of the Motu Beach competition, drawn again from nothing.
//
// This park is the reference for the Unreal port. It replaced the first grey copy in December 2026.
// Keep it independent of the earlier park in src/levels/jungle-cup.ts.
//
// The park is written in code, district by district, in src/levels/motu-beach-park/ with the park kit
// (src/parkKit/, docs/PARK_KIT.md). docs/MOTU_BEACH_PARK.md has its districts, its lines and the rules it keeps. What
// comes out is ordinary level data: painted meshes, rails, plants. The in-game editor opens it like any level.
//
// It carries `toonPark`: it is ridden by the rules of the archived Shopify parks and drawn in their toon light and
// ink, with paints, sky, sea and plants of its own (docs/LEVEL_FILE_FORMAT.md).
//
// The Motu Motu competition runs here. Its cup opens Jungle Ruins.
import { motuBeachPark } from './motu-beach-park/park';

export const MOTU_BEACH_INVITATIONAL_GREYBOX_LEVEL = motuBeachPark();
