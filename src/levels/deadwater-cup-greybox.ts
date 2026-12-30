// Deadwater Cup (Grey Box): the park of the Deadwater competition, drawn again from nothing.
//
// A pleasure pier that was shut in the fifties, burnt from its sea end one night years ago, and has belonged to the gulls and
// the skaters since. A plaster kraken lies in its deck with an arm round every ride. Nothing burns there now: the fire is long
// cold. What it left gives way under a board, comes down, swings and bites, and almost whatever has fallen is a line
// from then on.
//
// It is the development slot of that park, as Motu Beach's is (src/levels/motu-beach-invitational-greybox.ts): nothing connects
// it to the published park (src/levels/waterpark-cup.ts), and neither is ever brought in step with the other.
//
// The park is written in code, district by district, in src/levels/deadwater-cup-park/ with the park kit (src/parkKit/,
// docs/PARK_KIT.md). docs/DEADWATER_CUP_PARK.md has its districts, its lines, what breaks in it and the rules it keeps. What comes
// out is ordinary level data: painted meshes and rails. The in-game editor opens it like any level.
//
// It carries `toonPark`: it is ridden by the rules of the archived Shopify parks and drawn in their toon light and ink, with
// paints, weather, sky and sea of its own (docs/LEVEL_FILE_FORMAT.md).
//
// It plays as a free skate park: the competition runs only on the published park's id. It is registered in src/greyboxLevels.ts,
// which also explains how it is opened and why it records no campaign progress.
import { deadwaterCupPark } from './deadwater-cup-park/park';

export const DEADWATER_CUP_GREYBOX_LEVEL = deadwaterCupPark();
