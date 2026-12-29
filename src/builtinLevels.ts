// Every built-in level the menu offers, in menu order, with the level sources
// the toolkit and the presentation of individual built-ins read. Built-ins run
// a hand-coded builder chosen by their id (see Level.buildEntry in level.ts) or
// carry their source data; ids are stable slugs, never list indices.
//
// Importing this module attaches the sources to the registry in level.ts (see
// levelSources.ts). The main game imports it before anything reads the
// registry; a page that only needs the toolkit leaves it out and never
// downloads or builds these levels.

// The toolkit and its engine evaluate first, as they did when level.ts
// imported these sources itself.
import './level';
import { SOUND_CHECK_ID, SOUND_CHECK_LEVEL } from './levels/sound-check';
import { GOURAUD_VORTEX, GouraudVortex } from './levels/gouraud-vortex';
import type { LevelEntry } from './level';
import { attachLevelSources } from './levelSources';
import { SKY_BRIDGE_LEVEL } from './levels/sky-bridge';
import { SKYSTREAM_LEVEL } from './levels/skystream';
import { SLIPSTREAM_LEVEL } from './levels/slipstream';
import {HOLLOWWAKE_LEVEL} from './levels/hollowwake-descent';
import {RIPCORD_RIVER_LEVEL,ROLLING_BONES_LEVEL} from './levels/ripcord-river';
import {RUMBLEWATER_RUN_LEVEL} from './levels/rumblewater-run';
import { CARLISLE_COAST_LEVEL } from "./levels/carlisle-coast";
import { CARLISLE_TIDAL_RELAY_LEVEL } from './levels/codex-lab';
import { CUSTARD_CREEK_LEVEL } from "./levels/custard-creek";
import { FLATS_LEVEL } from './levels/flats';
import { NIGHTWORKS_LEVEL } from "./levels/nightworks";
import { NIGHTWORKS_AFTER_HOURS_LEVEL } from "./levels/nightworks-after-hours";
import { JUNGLE_CUP_LEVEL } from "./levels/jungle-cup";
import { CINDER_SANCTUM_LEVEL } from './levels/cinder-sanctum';
import { PIRATE_WRECK_LEVEL } from './levels/pirate-wreck';
import { DESERT_CANYON_LEVEL, CODEX_LAB_LEVEL, TRIBAL_RUN_LEVEL, SCHOOL_MIAMI_LEVEL, ROOFTOP_RELAY_LEVEL, WATERFALL_CLIMB_LEVEL } from "./levels/codex-lab";
import { POWDERKEG_PEAK_LEVEL } from './levels/powderkeg-peak';
import { JUNGLE_MINEFIELD_LEVEL } from "./levels/jungle-minefield";
import { CRYSTAL_TRIALS_LEVEL, CRYSTAL_REJECTS_LEVEL, REJECTED_GRID } from './levels/crystal-trials';
import { SHOPIFY_BEACH_LEVEL } from './levels/shopify-beach';
import { SHOPIFY_ATLANTIS_LEVEL } from './levels/shopify-atlantis';
import { PUZZLE_LEVELS } from './levels/puzzle-trilogy';
import { CALDERA_VERT_LEVEL } from './levels/caldera-vert';
import { UTU_BOYS_LEVEL } from './levels/utu-boys';
import { RUSTY_RAILS_LEVEL } from './levels/rusty-rails';
import { KING_TIDE_LEVEL } from './levels/king-tide';
import { LAST_STRAW_LEVEL } from './levels/the-last-straw';
import { WATERPARK_LEVEL, WATERPARK_ISLAND_OCEAN_LOOK } from "./levels/waterpark";
import { WATERPARK_CUP_LEVEL } from './levels/waterpark-cup';
import { BONE_YARD_LEVEL } from "./levels/bone-yard";
import { TREEHOUSE_TRAIL_LEVEL } from "./levels/treehouse-trail";
import { WALLPLANT_LAB_LEVEL } from "./levels/wallplant-lab";
import { SPIN_GLIDE_LAB_LEVEL } from "./levels/spin-glide-lab";
import { EMBER_COURT_LEVEL } from './levels/ember-court';
import { SIDE_PIPE_LAB_FORWARD_LEVEL, SIDE_PIPE_LAB_LEVEL } from './levels/side-pipe-lab';
import { ENEMY_LAB_LEVEL, LAB_APPROACHES } from './levels/enemy-lab';
import { SIDE_PLATFORM_LAB_LEVEL } from './levels/side-platform-lab';
import { PIER_PRESSURE_LEVEL } from './levels/pier-pressure';
import { LOW_ROAD_COAST_LEVEL } from './levels/low-road-coast';
import { LOW_ROAD_CANYON_LEVEL } from './levels/low-road-canyon';
import { LOW_ROAD_FOREST_LEVEL } from './levels/low-road-forest';
import { SHORE_THING_LEVEL } from './levels/shore-thing';
import { BEACHFRONT_RUN_LEVEL } from "./levels/beachfront-run";
import { SUNNY_BEACH_LEVEL, SUNNY_BEACH_OCEAN_LOOK, SUNNY_BEACH_END_Z } from './levels/sunny-beach';
import { bananaBayWaterShore, extendBananaBayBeachSand, BANANA_BAY_OCEAN_WIDTH } from './levels/banana-bay-water';
import { UNITY_PORT_LEVELS } from "./levels/unity-ports";
import { BONUS_LEVEL_ENTRIES, bonusCrateCount } from "./levels/themed-bonuses";
import { jungleShore } from "./levels/jungle-shore";
import { jungleRuinsDressing } from "./levels/jungle-ruins-art";
import { jungleRuinsFinale } from "./levels/jungle-ruins-finale";
import { jungleFruitClusters } from "./levels/fruit-clusters";
// Read by the presentation of individual built-ins.
import { carlislePoint, CARLISLE_RELAY_SECTIONS, CARLISLE_RELAY_STOPS } from './levels/carlisle-tidal-relay';
import { elevationAtZ } from './levels/desert-canyon';
import { MOTU_STANDS, MOTU_SUN, motuStandPoint } from './levels/motu-beach-art';
import { MOTU_SIGNS, MOTU_PALETTE } from './levels/motu-festival';

export const BUILTIN_LEVELS: LevelEntry[] = [
  { id: "treehouse-trail", name: TREEHOUSE_TRAIL_LEVEL.name, data: TREEHOUSE_TRAIL_LEVEL },
  { id: "jungle", name: "Jungle Ruins" }, // enclosed corridor: pit hops, a trunk grind, a temple climb
  { id: 'cinder-sanctum', name: CINDER_SANCTUM_LEVEL.name, data: CINDER_SANCTUM_LEVEL },
  { id: "flats", name: "Flats & Pipes", data: FLATS_LEVEL }, // sky-deck runway opening into the transition yard
  { id: "sky", name: "Sky Bridge", data: SKY_BRIDGE_LEVEL },
  { id: 'skystream', name: SKYSTREAM_LEVEL.name, data: SKYSTREAM_LEVEL },
  { id: 'slipstream-descent', name: SLIPSTREAM_LEVEL.name, data: SLIPSTREAM_LEVEL }, // forest dirt road under the original ribbon loop
  {id:"test",name:CARLISLE_COAST_LEVEL.name,data:CARLISLE_COAST_LEVEL},
  {id:'carlisle-coast',name:CARLISLE_TIDAL_RELAY_LEVEL.name,data:CARLISLE_TIDAL_RELAY_LEVEL},
  {id:"custard-creek",name:CUSTARD_CREEK_LEVEL.name,data:CUSTARD_CREEK_LEVEL},
  {id:'tribal-run',name:TRIBAL_RUN_LEVEL.name,data:TRIBAL_RUN_LEVEL},
  {id:"rumblewater-run",name:RIPCORD_RIVER_LEVEL.name,data:RIPCORD_RIVER_LEVEL},
  {id:"rolling-bones",name:ROLLING_BONES_LEVEL.name,data:ROLLING_BONES_LEVEL},
  {id:"hollowwake-descent",name:HOLLOWWAKE_LEVEL.name,data:HOLLOWWAKE_LEVEL},
  { id: "dark", name: "The Nightworks" }, // cycling platforms, phase rocks and torch-lit ferries
  { id: "nightworks-after-hours", name: NIGHTWORKS_AFTER_HOURS_LEVEL.name, data: NIGHTWORKS_AFTER_HOURS_LEVEL },
  { id: "warproom", name: "Island World Map" }, // legacy id, graph-driven map runtime
  { id: "beachfront", name: "Beachside Run" },
  { id: "bryce-canyon", name: DESERT_CANYON_LEVEL.name, data: DESERT_CANYON_LEVEL },
  ...UNITY_PORT_LEVELS,
  { id: 'drowned-crown', name: PIRATE_WRECK_LEVEL.name, data: PIRATE_WRECK_LEVEL },
  ...BONUS_LEVEL_ENTRIES,
  { id: 'caldera-vert', name: CALDERA_VERT_LEVEL.name, data: CALDERA_VERT_LEVEL },
  { id: 'utu-boys', name: UTU_BOYS_LEVEL.name, data: UTU_BOYS_LEVEL },
  { id: 'rusty-rails', name: RUSTY_RAILS_LEVEL.name, data: RUSTY_RAILS_LEVEL },
  { id: 'king-tide', name: KING_TIDE_LEVEL.name, data: KING_TIDE_LEVEL },
  { id: 'the-last-straw', name: LAST_STRAW_LEVEL.name, data: LAST_STRAW_LEVEL },
  {
    id: "codex-lab",
    name: CODEX_LAB_LEVEL.name,
    data: CODEX_LAB_LEVEL,
  }, // source-owned long course for fast, isolated geometry iterations
  { id: 'side-pipe-lab', name: SIDE_PIPE_LAB_LEVEL.name, data: SIDE_PIPE_LAB_LEVEL }, // side-scrolling course through halfpipes seen across their section
  { id: 'side-pipe-lab-forward', name: SIDE_PIPE_LAB_FORWARD_LEVEL.name, data: SIDE_PIPE_LAB_FORWARD_LEVEL }, // the same course met head-on, the camera behind the rider
  { id: 'enemy-lab', name: ENEMY_LAB_LEVEL.name, data: ENEMY_LAB_LEVEL },
  { id: 'side-platform-lab', name: SIDE_PLATFORM_LAB_LEVEL.name, data: SIDE_PLATFORM_LAB_LEVEL }, // side-scrolling bench for every platforming object the pipe lab does not carry
  { id: 'pier-pressure', name: PIER_PRESSURE_LEVEL.name, data: PIER_PRESSURE_LEVEL }, // side view, then into the screen, then a side-view climb: pipes strung together by nets, ropes, rails and ladders
  { id: 'low-road-coast', name: LOW_ROAD_COAST_LEVEL.name, data: LOW_ROAD_COAST_LEVEL }, // experiment: downhill at speed, tucked or sliding, on a road above the sea
  { id: 'low-road-canyon', name: LOW_ROAD_CANYON_LEVEL.name, data: LOW_ROAD_CANYON_LEVEL }, // the same experiment, down through red rock
  { id: 'low-road-forest', name: LOW_ROAD_FOREST_LEVEL.name, data: LOW_ROAD_FOREST_LEVEL }, // the same experiment, down through a wood
  { id: 'shore-thing', name: SHORE_THING_LEVEL.name, data: SHORE_THING_LEVEL }, // the first level anybody should play: up a beach, then along the shore from the side, with a friend talking you through it (src/coach/)
  {id:'ember-court',name:EMBER_COURT_LEVEL.name,data:EMBER_COURT_LEVEL},
  { id: 'waterfall-climb', name: WATERFALL_CLIMB_LEVEL.name, data: WATERFALL_CLIMB_LEVEL },
  { id: 'powderkeg-peak', name: POWDERKEG_PEAK_LEVEL.name, data: POWDERKEG_PEAK_LEVEL },
  { id: "jungle-minefield", name: JUNGLE_MINEFIELD_LEVEL.name, data: JUNGLE_MINEFIELD_LEVEL },
  { id: "rooftop-relay", name: ROOFTOP_RELAY_LEVEL.name, data: ROOFTOP_RELAY_LEVEL },
  { id: "school-miami", name: SCHOOL_MIAMI_LEVEL.name, data: SCHOOL_MIAMI_LEVEL },
  { id: "shopify-beach", name: SHOPIFY_BEACH_LEVEL.name, data: SHOPIFY_BEACH_LEVEL }, // the archived Shopify skate build's beach park, with none of its goals
  { id: "shopify-atlantis", name: SHOPIFY_ATLANTIS_LEVEL.name, data: SHOPIFY_ATLANTIS_LEVEL },
  { id: "jungle-cup", name: JUNGLE_CUP_LEVEL.name, data: JUNGLE_CUP_LEVEL },
  { id: 'crystal-trials', name: CRYSTAL_TRIALS_LEVEL.name, data: CRYSTAL_TRIALS_LEVEL },
  { id: 'crystal-trials-rejects', name: CRYSTAL_REJECTS_LEVEL.name, data: CRYSTAL_REJECTS_LEVEL },
  { id: 'crystal-trials-grid-reject', name: REJECTED_GRID.name, data: REJECTED_GRID },
  { id: "bone-yard", name: BONE_YARD_LEVEL.name, data: BONE_YARD_LEVEL },
  { id: "waterpark", name: WATERPARK_LEVEL.name, data: WATERPARK_LEVEL },
  { id: 'waterpark-cup', name: WATERPARK_CUP_LEVEL.name, data: WATERPARK_CUP_LEVEL },
  { id: "wallplant-lab", name: WALLPLANT_LAB_LEVEL.name, data: WALLPLANT_LAB_LEVEL }, // wall kick / wallplant practice stations
  { id: "spin-glide-lab", name: SPIN_GLIDE_LAB_LEVEL.name, data: SPIN_GLIDE_LAB_LEVEL }, // on-foot mid-air spin glide practice & showcase stations
  { id: SOUND_CHECK_ID, name: SOUND_CHECK_LEVEL.name, data: SOUND_CHECK_LEVEL },
  GOURAUD_VORTEX,
];

// What the toolkit and the presentation modules read once this is attached.
const sources = {
  BUILTIN_LEVELS, LAB_APPROACHES,
  // src/level.ts
  GouraudVortex,
  PUZZLE_LEVELS, RUMBLEWATER_RUN_LEVEL, SKY_BRIDGE_LEVEL, NIGHTWORKS_LEVEL, bonusCrateCount,
  BEACHFRONT_RUN_LEVEL, SUNNY_BEACH_LEVEL, SUNNY_BEACH_OCEAN_LOOK, SUNNY_BEACH_END_Z, WATERPARK_ISLAND_OCEAN_LOOK,
  bananaBayWaterShore, extendBananaBayBeachSand, BANANA_BAY_OCEAN_WIDTH,
  jungleShore, jungleRuinsDressing, jungleRuinsFinale, jungleFruitClusters,
  // src/carlisleShipyard.ts, src/carlisleCoastalBanks.ts, src/carlisleBeaconLights.ts
  carlislePoint, CARLISLE_RELAY_SECTIONS, CARLISLE_RELAY_STOPS,
  // src/desertContacts.ts
  elevationAtZ,
  // src/motuBeachPresentation.ts
  MOTU_STANDS, MOTU_SUN, motuStandPoint, MOTU_SIGNS, MOTU_PALETTE,
};
export type LevelSources = typeof sources;
attachLevelSources(sources);
