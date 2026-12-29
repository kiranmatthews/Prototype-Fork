import {COLOURED_GEMS,colouredGemCollection,isColouredGemColour,type ColouredGemColour} from './colouredGems';
import {createDesertMaterial} from './desertMaterials';
import {attachFlameHeat} from './flameHeatSource';
import {writeTorchHeat} from './torchHeat';
import {TorchFire} from './torchFire';
import './releaseImageUrls';
import { createCloudRoad, type CloudRoadSection } from './cloudRoad';
import { SKYSTREAM_SUN } from './skystreamSun';
import { createCloudPlatform } from './cloudPlatform';
import { isSideLoopShape, sampleLoop } from './loopRide';
import { dressSideLoop } from './sideLoopVisual';
import { roundCorners } from './pathNodes';
import type { AuthoredLaunchCamera } from './launchCamera';
export { roundCorners } from './pathNodes';
import {createRallyDirt,createRallyCloth,createRallySponsorMaterial} from './rallyMaterials';
import { authoredMovingGeometry } from './authoredMovingSurface';
import {RainWeather} from './rainWeather';
import {addWetRooftopLook} from './wetRooftop';

import {Minefields,validMinefields,type MinefieldData} from './minefields';
import {validDesertHeat,type DesertHeatPatch} from './desertHeatData';
import {addWaterparkDeckLook} from './waterparkDeck';
import {createWaterparkPortal,WATERPARK_PORTAL_WORK} from './waterparkPortal';
import {addWaterparkFlumeLook, createShallowSlideWater} from './waterparkFlume';
import { isGraphicsReset } from './lostGraphicsResources';
import { createTurfSurface } from './countryClubMaterials';
import { CoursePath, validRailNavigation, type RailNavigationData } from './coursePath';
import { RailChoices, type RailChoiceCursor } from './railChoices';
import {custardPoolMaterial,custardFoamMaterial,addCustardPoolBedLook,attachCustardPoolReflection,CustardFinalePresentation} from './custardPool';
import { NightworksBackdrop } from './nightworksBackdrop';
import { NightworksLighting } from './nightworksLighting';
import { MotuBeachPresentation } from './motuBeachPresentation';
import { GreenEcoFire, type GreenEcoVent } from './greenEcoFire';
import { NightworksPlume } from './nightworksPlume';
import { NightworksFogVisibility } from './nightworksFog';
import { addNightworksStoneLook, createNightworksMagma, NIGHTWORKS_VOLCANO_TEXTURES } from './nightworksMagma';
import { levelSources, onLevelSources } from './levelSources';
import type { GouraudVortex } from './levels/gouraud-vortex';
// Node (Vite's SSR loader, which every tool uses) attaches the built-in level
// sources here; in a browser this resolves to ./levelSources and does nothing.
import '#level-sources';
import { ICE_SURFACE, FALL_AWAY_SURFACE, SLIPPERY_COMPONENT_TYPES } from './surfaceBehavior';
import { createIceMaterial } from './surfacePresentation';
import { addMasonryLook, isMasonryTexture } from './masonryMaterial';
import {BoulderLightning} from './boulderLightning';
import {BoulderChase,validBoulderChase,type BoulderChaseData} from './boulderChase';
import { DownhillRoad, validDownhill, type DownhillData } from './downhill/road';
import { obstaclesOn } from './downhill/traffic';
import { RoadTrafficView } from './downhill/trafficView';
import {HollowwakeTunnels} from './hollowwakeTunnels';
import { validSkateReference, type SkateReferenceData } from './skateReferenceData';
import { BreakableScenery, type BreakableKind } from './breakableScenery';
import { SkullShow } from './skullBoulder';
import { stageSound } from './stageSounds';
import { Storm, validBolt, validFlashName, type BoltData, type StormBolt } from './storm';
import { crackle, thunder } from './thunder';
import { SetPieces, Trigger, validCue, validTurning, type RollingBody, type SetPieceCue, type Turning } from './setPieces';
import { Trashcan } from './trashcan';
import { kineticPose } from './kineticPlatforms';
import { conveyorTravel, fitConveyorChutes, type ConveyorChutes, type ConveyorLoad } from './conveyorChutes';
import { custardWaterfallMaterial } from './custardWaterfall';
import {createWaterfallClimbCurtain} from './waterfallClimbMaterials';
import { HazardVisuals } from './hazardVisuals';
import { createCarlisleCones, isCarlisleConeRow } from './carlisleCone';
import { createCarlisleShipyard, isCarlisleShipyard, isCarlisleMassing } from './carlisleShipyard';
import { marineNetBounds, trampolineBounce } from './trampolineSurface';
import {createTribalTrampolines,isTribalTrampoline} from './tribalTrampolines';
import { createRopeTrampolines } from './ropeTrampolines';
import { createShopifyTrampolines } from './shopifyTrampolines';
import { AncientGatesMechanisms } from './ancientGatesMechanisms';
import { isOriginalTestCourse } from "./levels/carlisleLegacy";
import { upgradeKnownEdgeDefaults } from './edgeGrindingMigration';
import { isPublishedStockLevel } from './stockLevelArchive';
import { CityAssetKit, CITY_ASSETS, CITY_ASSET_KINDS, CITY_ASSET_LABELS, isCityAsset, cityMatrix, cityCollisionGeometry, cityRailVisual, accelerateCityGround } from "./cityAssets";
import { updateExplosiveBundle, disposeExplosiveBundle, type ExplosiveBundle } from "./explosiveBundle";
import { setWoodCrateState, disposeWoodCrate, woodCrateTexture, type WoodCrate } from "./woodCrate";
import {attachBonusStone,BonusJumpGate,BONUS_PLATFORM_HEIGHT,BONUS_PLATFORM_RADIUS,BONUS_LANDING_RADIUS} from './bonusPlatform';
import {KiteRoute,validKiteRoute,type KiteRouteData} from './kiteRoute';
import {KiteSetPieces} from './kiteSetPieces';
import {KITE_BONUS_TILT,kiteBonusFrame,type KiteBonusFrame} from './kiteBonus';
import { DECK_TRICKS, deckTrickInfo, type DeckTrickKind } from './skateTricks';
import { createJungleCupTrophy } from "./competition/trophy";
import { isCompetitionLevel } from './competition/courses';
import { cameraViewDirection, type CameraView } from "./cameraViews";
import { SpinBridge } from './spinBridge';
import { SpeedPadLook } from './speedPadVisual';
// The level registry and the toolkit every level is assembled from; the
// built-in entries and their sources are in builtinLevels.ts.
// Built-ins are hand-coded builders picked by id; user levels carry component
// data and build through the same pipeline the editor writes. Courses run
// along -Z: a corridor of decks, gaps, rails, crates and set pieces, with a
// finish gate at the far end.

import * as THREE from "three";
import { createTreehouseStairPath, type TreehouseStairPath } from './treehouseStairGuide';
import { attachTrialClockModel, type TrialClockVisual } from "./trialClockModel";
import { createEnemyVisual } from "./enemies/runtime";
import { stepShutters } from './enemies/shutters';
import { stepBounder } from './enemies/bounder';
import { reclipLaserCover } from './enemies/laser';
import { stepSideswipe } from './enemies/sideswipe';
import { stepRailRider } from './enemies/railRider';
import { stepRoadblock } from './enemies/roadblock';
import { stepStriker } from './enemies/highPunch';
import { stepSentry } from './enemies/sentry';
import { stepSweeper, reclipSweeperCrates } from './enemies/sweeper';
import { stepSpinner } from './enemies/spinner';
import { stepPulse } from './enemies/pulse';
import { stepDropper } from './enemies/dropper';
import { stepAirlane } from './enemies/airlane';
import { stepStompOnly } from './enemies/stompOnly';
import { stepDuelist } from './enemies/duelist';
import { stepFuse } from './enemies/fuse';
import { stepNest, reclipNestCrates } from './enemies/nest';
import { reclipCableCrates, stepCable } from './enemies/cable';
import { stepSeeker, createSeeker, steerSeeker } from './enemies/seeker';
import { stepDisc, createDisc, returnDisc } from './enemies/disc';
import { stepPounce } from './enemies/pounce';
import { stepIntercept } from './enemies/intercept';
import { stepGuard } from './enemies/guard';
import { stepSwoop } from './enemies/swoop';
import { stepRunner } from './enemies/runner';
import { stepPress } from './enemies/press';
import { stepOrbit } from './enemies/orbit';
import { stepAntiAir } from './enemies/antiAir';
import { stepCrossing } from './enemies/crossing';
import { reclipJetCrates, reclipJetCover, stepJet } from './enemies/jet';
import { Grindosaurus } from "./enemies/board";
import { TempleFireTiki } from "./templeFireTiki";
import { SentryFireball, SENTRY_FIREBALL_SPEED } from "./enemies/fireball";
import { stepSkimmer } from "./enemies/skimmer";
import {playEnemySound,prepareEnemySounds,resetEnemySounds,updateEnemySounds} from "./enemies/sounds";
import { CARRIER, type CarrierState, carryBox, dropBox, newCarrier, stepCarrier } from "./enemies/carrier";
import {BlockworksSurfaces,BLOCKWORKS_SURFACE_KINDS,BLOCKWORKS_SURFACE_LABELS,isBlockworksSurface} from './blockworksSurfaces';
import { BlockworksAssetKit, BLOCKWORKS_ASSET_KINDS, BLOCKWORKS_ASSET_LABELS, isBlockworksAsset } from './blockworksAssets';
import { BlockworksMattes, BLOCKWORKS_MATTE_KINDS, BLOCKWORKS_MATTE_LABELS } from './blockworksMattes';
import { COASTAL_TOWN_TEXTURES } from './coastalTownPalette';
import { ROOFTOP_KOOK_TEXTURES, applyKookPolygonUVs } from './rooftopKookAssets';
import {HeightFog} from './heightFog';
import { ENEMY_KINDS, type EnemyKind, type EnemyVisual } from "./enemies/types";
import { ENEMY_ROSTER } from "./enemies/catalog";
import { enemyQuarter, isDirectionalEnemy } from "./enemies/direction";
import { stepFlungEnemy } from "./enemies/bowling";
import { clipMeleeToCover, updateCombatBoxes } from "./enemies/combat";
import { EnemySignal } from "./enemies/signals";
import { EnemyMind, enter, faceYaw, stepReach } from "./enemies/tactics";
import { LOB_GRAVITY, aimLob, stepMortar, mortarLands } from "./enemies/mortar";
export type { EnemyKind } from "./enemies/types";
import { resolveLevelAtmosphere, validAtmosphere, CUSTOM_LEVEL_THEME, JUNGLE_THEME_OVERRIDES, NIGHTWORKS_THEME_OVERRIDES,
  SKY_BRIDGE_FOG_NEAR, SKY_BRIDGE_FOG_FAR, type CustomAtmosphereData } from "./levelAtmosphere";
export type { CustomAtmosphereData } from "./levelAtmosphere";
export { SKY_BRIDGE_FOG_NEAR, SKY_BRIDGE_FOG_FAR } from "./levelAtmosphere";
import { createCollectibleShell, CollectibleSpecularMaterial } from "./collectibleSpecular";
import { createTimeMedal, timeMedalGeometry } from "./timeMedalModel";
import { trackPresentationImage } from "./presentationLoading";
import { Rail, batchRailVisuals } from "./rails";
import { DiscardedBoards } from "./skateboard/discarded";
import { LostBoard } from "./lostBoard";
import {
  PROP_SCALE,
  PropFamily,
  PropRoleName,
  propRoll,
  propSurfaces,
  propTint,
} from "./props";
import { Halfpipe } from "./halfpipe";
import { ParkSurfaceIndex } from "./parkSurfaceIndex";
import type { ParkRideSources } from "./boardRideRules";
import { ShopifyParkLevel, SHOPIFY_PARKS } from "./shopifyParkLevel";
import { ShopifySet, validShopifyPaint, validShopifySet, wearsShopifyPaint, type ShopifySetData } from "./shopifySet";
import { isPlant, toonParkTakes, validToonPaint, validToonPark, wearToonPark, type ToonParkData, type WornPark } from "./toonPark";
import { validCopies, type PartCopy } from "./parkKit/copies";
import { legacyBoardRulesReplay, legacyCheckpointFuseReplay } from "./boardRulesPolicy";
import type { MeshCopings } from "./meshCopings";
import { VerticalLoopView, validVerticalLoop, type VerticalLoopData } from "./verticalLoop";
import {
  createWarpPad,
  WarpPad,
  WARP_PAD_TOP,
  WARP_PAD_GLOW_RADIUS,
  WARP_PAD_GLOW_BASE,
  WARP_PAD_GLOW_TOP,
} from "./warpPad";
import { CONST, TUNING } from "./tuning";
import {WorldSolids} from "./worldSolids";
import {DesertContacts,hasDesertContacts,isDesertRock} from './desertContacts';
import {MeshSideCollisions} from "./meshSideCollisions";
import {WorldSurfaceBinding,meshScenerySolid} from "./worldSurfaceBinding";
import { sfx } from "./audio";
import { contactMaterial } from "./playerSound";
import { TRASHCAN_SOUNDS } from "./trashcanSounds";
import { rooReady, rooLoaded } from "./roofont"; // crate stencils are set in Roo
import { puffs, PUFF_PRESETS } from "./puffs";
import { swirls, SWIRL_PRESETS, type Swirl } from "./swirls";
import { CoastWater, type ShoreSample } from "./water";
import { createPoolFalls, createStandingWaterMaterial, createTideSides, isStandingWater, refineStandingWater } from './standingWater';
import { PoolFlow, PoolTide, validPoolTide, validCrateDrift, type PoolTideSpec, type CrateDrift } from './poolTide';
import { createJungleStreamMaterial, JungleStreamReflectionOwner, JungleStreamSkyReflection } from './jungleStream';
import { addTreehouseTrialsMaterialLook } from './treehouseTrialsPresentation';
import {addCarlisleTerrainLook,applyCarlisleChannelUV} from './carlislePresentation';
import {CarlisleSceneryCollision} from './carlisleSceneryCollision';
import {CarlisleBonusBridgeVisual} from './carlisleBonusBridge';
import {dressCarlisleTimberDeck,dressCarlisleTimberBeam,disposeCarlisleTimberDeck,estimateCarlisleTimberWork} from './carlisleTimber';
import { createUnityBeachfrontReference } from "./beachfront";
import {
  BEACHFRONT_COURSE_LENGTH,
  beachfrontPointAtDistance,
} from "./beachfrontCourse";
import { Ladder, LADDER, RIGGING } from "./ladder";
import { PickupLift } from "./pickupLift";
import { BraidedRope, ropeLocalPoint, drawnRopeLocalPoint, flexibleRopePoint, flexibleRopeVelocity, closestRopeDistance, type FlexibleRopeState } from "./ropeGeometry";
import {RopeBridges,type RopeBridgeSpan,type BridgeAnchors} from './ropeBridges';
import { NightworksRocks, nightworksGeometry, isNightworksSurface } from "./nightworksRocks";
import { nightworksArt, NIGHTWORKS_TEXTURE_KINDS } from './levels/nightworks-bonus';
import { migrateDrownedCamera } from "./levels/pirate-camera";
import { CROWN_TEXTURE_KINDS, isCrownTexture, crownTextureFile, createCrownSurface, createCrownQuartz, isCrownWater, crownWaterReflectionFile, createCrownWater, createDrownedHarbourOceanLook } from './drownedCrownAssets';
import { TRIBAL_RUN_TEXTURES } from './levels/tribal-run-textures';
import { SkateCollectathon } from './skateCollectathon';
import type { BossEncounter } from './boss/encounter';
import { TitanEncounter } from './boss/titanEncounter';
import { UtuEncounter } from './boss/utuEncounter';
import { GorgonEncounter } from './boss/gorgonEncounter';
import { EmberCourtPresentation } from './fire-lab/game-court';
import { TropicalPlantKit, TROPICAL_PLANT_KINDS, TROPICAL_PLANT_LABELS } from "./tropicalPlants";
import { JungleAssetKit, JUNGLE_ASSET_KINDS, JUNGLE_ASSET_LABELS, isJungleAsset, addJungleDapple, jungleAssetMatrix, GREYBOX_SCENERY_COLOUR } from "./jungleAssets";
import { createHoldShadowOccluder, type PlanarShadowOccluder } from "./planarShadowOcclusion";
import { isJungleAssembly, jungleAssemblyWork } from "./jungleAssemblies";
import { createJungleShoulder, addJungleDepthFade } from "./jungleGround";
import {
  CAMPAIGN_LEVELS,
  CAMPAIGN_MAP_HUBS,
  migrateCampaignMapPoints,
  CAMPAIGN_START_LEVEL_KEY,
  CAMPAIGN_TIME_RELIC_TARGET_SECONDS,
  resolveRelicTime,
  validRelicTime,
  resolveMedalTimes, validMedalTimes, defaultMedalTimes,
  type MedalTimes, type TimeMedal,
  isCampaignLevel, campaignLevelById, levelAllowsBonus, levelAllowsCrystal,
  type CampaignLevelProgress,
} from "./campaign";
import {
  createCampaignWorldMap,
  type CampaignMapPose,
  type CampaignMapTravelSample,
  type CampaignWorldMapRuntime,
} from "./worldMap";
import {
  createProceduralThornCluster,
  type ProceduralThornCluster,
} from "./proceduralThorns";
import {
  accelerateGroundMeshes,
  disposeGroundAcceleration,
  groundRaycastWork,
  type GroundAccelerationStats,
} from "./groundAcceleration";
import { boxIntersectsMeshTriangles } from "./meshIntersections";
import {
  MAX_TERRAIN_SUPPORT_TRIANGLE_TESTS,
  MAX_TERRAIN_SUPPORT_RAW_TRIANGLES,
  terrainSupportGroundTriangles,
  terrainSupportMeshOverlap,
  terrainSupportProbeCount,
  vertRampProfileVertexCount,
  woodPathProfileForComponent,
} from "./terrainSupportBudget";
import { selectCrateRestSurface } from "./crateRestSurface";
import { createCrateArt, setCrateArtState, updateCrateArt, pulseCrateArt, type CrateArt, type CrateArtKind } from "./crateArt";
import { CrateEffects } from "./crateEffects";
import { CRATE_SIZE, CRATE_SCALE, LEGACY_CRATE_SIZE, enlargedCrateLayout, migrateCrateLayout } from "./crateDimensions";
import { surfaceBoundaryEdges, surfaceRidgeEdges, joinSurfaceBoundaryEdges, type SurfaceBoundaryEdge } from "./surfaceEdges";
import {
  buildWoodPathLayout,
  WOOD_PATH_CARPENTRY_MEMBERS_PER_BAY,
  type WoodPathFrame,
  type WoodPathProfile,
} from "./woodPathKit";
import {
  buildWoodPathMeshes,
  WOOD_PATH_PLANK_WEIGHTS,
  WOOD_PATH_POLE_WEIGHTS,
} from "./woodPathMeshes";
import {
  createIslandShoreFoam,
  type IslandShoreFoam,
  type IslandShoreFoamOval,
} from "./islandShoreFoam";
import { buildIslandShelfGeometry } from "./islandShelf";
import {
  applyUnitySandMetricUvs,
  createUnitySandMaterial,
  UNITY_SAND_TILE_METRES,
  unitySandAssetUrls,
  type UnitySandMaps,
  type UnitySandMaterialOwner,
} from "./unitySandMaterial";

import { milkBlob, updateMilkMotion, MILK_SIZE } from "./milk";
import { PickupVisualBatch } from "./pickupVisualBatch";
import { CrateShellBatch } from "./crateShellBatch";
import { PlainBlockBatch } from "./plainBlockBatch";
import { isPackedLibrary, libraryText, packLibrary } from "./levelLibraryText";
import { pressMilkCarton, renderMilkCarton, setCartonExpansion, updateMilkCarton, CARTON_TOP_HEIGHT, type MilkCarton } from "./milkCarton";
/** What the on-foot box clamber asks of a level's fixed surfaces. */
export type ClamberSurfaces = Pick<ParkSurfaceIndex, "nearby" | "blocksBody">;

export interface Crate {
  mesh: THREE.Mesh;
  art?: CrateArt;
  explosiveBundle?: ExplosiveBundle; // TNT/Nitro visual; the original cube owns contacts
  woodCrate?: WoodCrate; // shared Meshy art; the original cube still owns contact
  carton?: MilkCarton; // plain wood's visual replacement; the existing box owns all contact
  box: THREE.Box3;
  alive: boolean;
  empty?: boolean;
  nitro?: boolean; // green, bobbing, touch = instant detonation
  concealed?: boolean; // buried nitro: authored below ground, revealed only in the editor
  bouncy?: boolean; // WOOD arrow crate: stomp = super bounce; spin/slam breaks it
  metalBounce?: boolean; // METAL arrow crate: same bounce, never breaks, uncounted
  metal?: boolean; // plain METAL box: never breaks, uncounted, LETHAL if it lands on you
  strapped?: boolean; // WOOD box in iron straps: steel to everything (`metal` is on) except to a body slam, which takes every box strapped beside it too
  tnt?: boolean; // red TNT: solid box; stomp lights the 3-2-1 fuse, spin/slam detonates
  fuse?: number; // seconds left on a lit TNT
  life?: boolean; // extra-life crate: breaking it grants one life
  multiHit?: boolean; // wood crate: five stomps/head-bumps, two fruit each
  hitsRemaining?: number; // live multi-hit counter (starts at five)
  hitPulse?: number; // presentation squash after a non-breaking hit
  bang?: boolean; // metal '!' SWITCH: hitting it materializes its group's outline crates; never breaks, uncounted
  bangUsed?: boolean; // the switch fires once, then dims
  fallVel?: number; // >0 while the crate is settling down a smashed stack
  homeX?: number; // authored X, so a respawn restores conveyor-carried crates
  homeY?: number; // authored height, so a respawn can undo settleCrates
  homeZ?: number; // authored Z, so a respawn restores conveyor-carried crates
  lastDelta?: THREE.Vector3; // rider displacement this tick, excluding the enclosed return
  chute?: ConveyorLoad; // position on the curved track shared by a column
  drift?: CrateDrift;
  afloat?: boolean;
  nitroBang?: boolean; // green '!' crate: breaking it detonates every nitro on the map
  systemicEndNitroBang?: boolean; // derived finish switch: never captured as authored level data
  pending?: boolean; // OUTLINE state: ghost visual, no collision, no interactions — until a '!' fires
  wasOutline?: boolean; // authored as an outline: resets re-ghost it
  groupIds?: number[]; // editor group chain: wires '!' switches to their outlines
  realMat?: THREE.Material | THREE.Material[]; // the true face (kept while ghosted)
  ghostMat?: THREE.Material; // the translucent shell (kept for resets)
  ghostEdges?: THREE.LineSegments; // outline wireframe, hidden on materialize
  timeSecs?: number; // TIME TRIAL: breaking this crate freezes the clock this many seconds
  boost?: "speed" | "balance"; // COMBO RUN: breaking this crate = a speed burst / a perfect-balance window
  ttOrigMap?: THREE.Texture | null; // the normal-mode face, restored when the trial ends
  // Its last break was a Nitro's or a TNT's blast: it counts toward the box total, but whatever was in it went up
  // with it (no fruit or life). Set by the blast; every break clears it first (breakCrate).
  lostToBlast?: boolean;
  cargo?: boolean; // authored in the arms of a cargo bot (part of the enemy's own component, never saved as a crate)
  held?: boolean; // it is in those arms now: it goes where they go, and does not fall
}

/** A box behind a conveyor curtain is still alive for counts, fuses and checkpoint saves. */
export function crateTouchable(crate: Crate): boolean {
  return crate.alive && !crate.pending && !crate.chute?.inside;
}

const NO_BROKEN_CRATES: Crate[] = [];

/** Two iron bands each way round a wooden box. Slabs through it: only their rims stand proud. */
let strapParts: { flat: THREE.BoxGeometry; upright: THREE.BoxGeometry; iron: THREE.MeshStandardMaterial } | null = null;
function crateStraps(size: number): THREE.Group {
  strapParts ??= { flat: new THREE.BoxGeometry(1.035, .1, 1.035), upright: new THREE.BoxGeometry(.1, 1.03, 1.03),
    iron: new THREE.MeshStandardMaterial({ color: 0x59616d, roughness: .5, metalness: .55 }) };
  const straps = new THREE.Group(); straps.name = 'crate-straps'; straps.scale.setScalar(size);
  for (const at of [-.27, .27]) for (const upright of [false, true]) {
    const band = new THREE.Mesh(upright ? strapParts.upright : strapParts.flat, strapParts.iron);
    band.position.set(upright ? at : 0, upright ? 0 : at, 0); band.castShadow = band.receiveShadow = true; straps.add(band);
  }
  return straps;
}

// Functionally distinct foes. Defeat rules and movement differ per kind —
// the level's update owns each FSM and publishes per-frame combat flags
// (spinKill/stompKill/...) that the player's collision simply reads.

export const FOLLOWS_LANE_FLOOR: ReadonlySet<EnemyKind> = new Set<EnemyKind>([
  'grunt','spiker','stompOnly','slider','turtle','carrier','shutters','press',
]);

export interface Enemy {
  group: THREE.Group;
  box: THREE.Box3;
  attackBox?: THREE.Box3; // live weapon or ground strike, empty between attacks
  mind: EnemyMind;
  signal?: EnemySignal;
  shell?: { box: THREE.Box3; lastSpin?: object; lastSlam?: object; bounceT?: number };
  alive: boolean;
  x0: number; // patrol bounds — x for corridor levels, z for side-scroll levels
  x1: number;
  dir: number;
  speed: number;
  axis?: "x" | "z";
  omni?: boolean;
  attackSign?: 1 | -1; // authored heading for an asymmetric attack
  // Spun enemies ping away ballistically and can smash what they hit.
  flungVel?: THREE.Vector3;
  flungT?: number;
  homeX?: number; // authored world position, so a respawn can undo a fling
  homeZ?: number; // (the patrol axis is re-derived from x0/x1 as before)
  homePosition?: THREE.Vector3; // immutable full spawn transform for every reset
  // ---- typed foes ----
  kind: EnemyKind;
  state: string; // per-kind FSM state
  stateT: number; // seconds accumulated in the current state / cycle
  baseY: number; // deck level; hop/float/dash offsets work from here
  terrainSupports?: boolean; // opt-in patrol support on curved/sloping ground
  cross: number; // fixed cross-axis coordinate (facing / aim reference)
  body: THREE.Object3D; // stable aiming pivot; presentation owns segment deformation
  visual: EnemyVisual;
  vy: number; // vertical velocity
  // per-frame combat flags the player's collision reads (set each update):
  spinKill: boolean; // a spin attack defeats it now
  stompKill: boolean; // a jump-stomp defeats it now
  meleeKill: boolean; // slide through the body
  slamKill: boolean; // slam or its ground shock
  touchHurt: boolean; // plain body contact hurts the player now
  spinRecoil: boolean; // spinning into it (when !spinKill) is SAFE + knocks it back
  // ---- when its round begins, and how long it is ----
  windup?: number; // seconds before a committed melee strike
  recovery?: number; // seconds exposed after the strike
  wake?: number; // metres: until the player has come this near to its post, its round has not begun
  asleep?: boolean; // still waiting for that
  headStart?: number; // seconds of its round that are already gone when it begins
  cycle?: number; // seconds: the length of its round, where that is a time (rotor, turret, breach)
  roundT?: number; // sentry with a cycle: seconds since its last shot, or since its round began
  // ---- the ones with something of their own to remember ----
  aloft?: boolean; // it was not seated on a floor
  cargo?: Crate; // cargo bot: the level's own box, held out in front of it
  bot?: CarrierState;
}
/** What the authored data may say about an enemy besides its patrol. */
interface EnemyOptions {
  omni?: boolean;
  attackSign?: 1 | -1;
  terrainSupports?: boolean;
  aloft?: boolean; // stays at its authored height: no floor is looked for
  windup?: number; // seconds before a committed melee strike
  recovery?: number; // seconds exposed after the strike
  wake?: number;
  phase?: number;
  cycle?: number;
  carry?: CarriedKind;
}
/** What a cargo bot can hold. */
export const CARRIED_KINDS = ["wood", "empty", "multihit", "life", "bouncy", "metalbounce", "metal", "tnt"] as const;
export type CarriedKind = typeof CARRIED_KINDS[number];
const carriedKind = (c: Crate): CarriedKind => c.tnt ? "tnt" : c.metal ? "metal" : c.metalBounce ? "metalbounce" : c.bouncy ? "bouncy"
  : c.life ? "life" : c.multiHit ? "multihit" : c.empty ? "empty" : "wood";

/**
 * A corridor centreline: how far the path has drifted sideways and risen or
 * fallen by a given world z. One function drives the floor mesh, the kerbs
 * along it, the dressing on both banks and the camera lane, so they can never
 * disagree about where the path actually goes.
 */
type Spine = (wz: number) => { dx: number; dy: number };

export interface Projectile {
  mesh: THREE.Object3D & {update(dt:number):void;dispose():void};
  vel: THREE.Vector3;
  life: number;
  box: THREE.Box3;
  readonly owner: Enemy;
  previous: THREE.Vector3;
  mode?: 'disc'|'return'|'seeker'|'straight';
  lob?: boolean;
}

const MILK_IDLE_VELOCITY = new THREE.Vector3();
const PROJECTILE_PATH_DIR = new THREE.Vector3();
const COAST_PLACE = new THREE.Vector3();
const PROJECTILE_PATH_HIT = new THREE.Vector3();

const PROJECTILE_PATH_RAY = new THREE.Ray();
const PROJECTILE_PATH_RAYCASTER = new THREE.Raycaster();
const SENTRY_MUZZLE = new THREE.Vector3(), SENTRY_ORIGIN = new THREE.Vector3();
const SHOT_FORWARD = new THREE.Vector3(0, 0, 1);
const SHOT_DIRECTION = new THREE.Vector3();
const DRONE_OFFSET = new THREE.Vector3();
const SHOT_SIZE = new THREE.Vector3().setScalar(.7);

interface ContinuousCoastSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  dx: number;
  dz: number;
  tx: number;
  tz: number;
  length: number;
  lengthSq: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  fallbackNx: number;
  fallbackNz: number;
}

interface ContinuousCoastBoundary {
  segments: ContinuousCoastSegment[];
  halfThickness: number;
  minY: number;
  maxY: number;
}

export interface CoastBoundaryHit {
  x: number;
  z: number;
  nx: number;
  nz: number;
  frontal: boolean;
}

export interface WallPathRuntime {
  spine: VertRampNode[];
  stations: number[];
  length: number;
  halfThickness: number;
  height: number;
  heights?: number[];
  closed: boolean;
  /** A collider only (`invisible`): no mesh of it is drawn, so `worldSolids` holds no surface of it either. */
  colliderOnly?: boolean;
  /** A boundary that only leads (CustomComponent.glide): it takes no pace from a rider who meets it at a slant. */
  glide?: boolean;
}

export interface WallPathSample {
  s: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  distance: number;
  crossDistance: number;
  cap: boolean;
  height: number;
}

// Moving platform: slides along one axis on a sine, carrying the rider.
interface Mover {
  mesh: THREE.Mesh;
  base: THREE.Vector3;
  axisV: THREE.Vector3;
  amp: number;
  speed: number;
  phase: number;
  lastDelta: THREE.Vector3;
  orbit?: [number, number];
  spin?: number;
  restYaw?: number;
  carry?: THREE.Matrix4;
  lastSpinYaw?: number;
  torch?: Torch; // a brazier riding the deck — the mover IS a moving light in a dark level
}

// Conveyor belt: translates boxes sitting on it (and stacked boxes above them,
// never boxes floating clear above it) and carries BoneMan whenever he is in
// contact with the belt while still allowing him to move freely on it.
export interface Conveyor {
  mesh: THREE.Mesh;
  top: THREE.Mesh;
  carryCrates: boolean;
  chutes?: ConveyorChutes;
  beltTexture: THREE.CanvasTexture;
  center: THREE.Vector3; // center of top surface (x, topY, z)
  dir: THREE.Vector3; // unit horizontal travel direction in XZ
  right: THREE.Vector3; // unit horizontal perpendicular in XZ
  axis: "x" | "z";
  yaw: number; // radians
  width: number;
  height: number;
  depth: number;
  halfLen: number;
  halfWidth: number;
  topY: number;
  speed: number; // m/s along dir
  uvOffset: number;
  uvAxis: "x" | "y";
  uvRepeatPerMeter: number;
  lastDelta: THREE.Vector3;
}

// A CYCLE: the sine every moving thing in a dark level runs on. Shared by the
// travelling rails and the travelling rope anchors so "moves like that platform
// over there" is one set of numbers everywhere.
interface Cycle {
  base: THREE.Vector3;
  axisV: THREE.Vector3;
  amp: number;
  speed: number;
  phase: number;
}
function cycleOffset(c: Pick<Cycle, "amp" | "speed" | "phase">, time: number): number {
  return Math.sin(time * c.speed + c.phase) * c.amp;
}

// FIRE. The light source of a dark level: a post, a bowl, and a flame that
// never stops moving. The flame meshes are UNLIT (basic material), so a torch
// reads as bright no matter how black the scene lighting is; the real
// illumination it throws comes from the shared light pool (see torchLights),
// which is a fixed set of point lights re-aimed at whichever torches are
// nearest the player. Fixed count = no per-frame shader recompiles.
const PUFF_TORCH = PUFF_PRESETS.torchSmoke;
const PUFF_TORCH_RATE: [number, number] = Array.isArray(PUFF_TORCH.rate)
  ? PUFF_TORCH.rate
  : [PUFF_TORCH.rate ?? 8, PUFF_TORCH.rate ?? 8];

interface Torch {
  group: THREE.Group; // post + bowl + flame, parked at the torch's base
  flames: THREE.Mesh[]; // the licking cones, scaled + spun on their own phase (none where torchFire burns)
  lightAt: THREE.Vector3; // world point the pooled light sits at (the flame's heart)
  rim: number; // height of the bowl's rim over the base
  scale: number; // flame size
  cool: boolean; // burns cold blue instead of orange
  seed: number; // per-torch offset so no two flicker in step
  burn: number; // 0..1 — eased; a phase pad's torch dies as the pad goes ghost
  wantBurn: number; // what it's easing TOWARD (1 lit, 0 out)
  smokeT: number; // countdown to this torch's next puff (its own irregular clock)
  cue?: { data: SetPieceCue; trigger: Trigger; cold: boolean; time: number }; // goes out at its cue, or stands dark until then
}

// A TIMED STEP that flips between real and not. Active: solid. Inactive: a
// ghost of itself you fall straight through. The flip is a membership change
// in groundMeshes — three.js raycasts do NOT skip invisible meshes, so hiding
// one would leave an invisible floor in mid-air.
interface PhasePad {
  mesh: THREE.Mesh;
  cycle: number; // seconds for one full round of its clock
  clockPhase: number; // the authored `phase`: shifts the whole clock (shared by every step that hands over to this one)
  beats: number; // the round is cut into this many equal turns
  beat: number; // ...and this pad is solid for this one
  /** A custom on-share (authored `amp`), for a pad that never hands over; null = exactly one turn. */
  share: number | null;
  // Derived for tools: solid while frac(time / cycle + phase) < duty.
  phase: number;
  duty: number;
  on: boolean;
  litMat: THREE.Material;
  ghostMat: THREE.MeshBasicMaterial;
  /** The ghost's edges: its outline while off, gathering over the solid deck as it is about to go. */
  outline: THREE.LineSegments;
  outlineMat: THREE.LineBasicMaterial;
}
// A STEP THAT RECEDES INTO A SLOT (`slotstep`): it slides along its own depth
// into the wall behind it as the next turn's step slides out, so a body close
// to the wall keeps its footing on the last sliver. The step's mesh IS its
// floor: what is out of the wall can be stood on, and what is in the slot is
// inside the wall. It never carries a rider (no moverId): the deck slides out
// from under him and he stays where he stood.
interface SlotStep {
  holder: THREE.Group; // origin at the slot's mouth, level with the deck top; +Z comes out of the wall
  mesh: THREE.Mesh; // the step: floor and look, slid along the holder's Z
  depth: number; // how far it reaches out of the wall
  cycle: number;
  clockPhase: number;
  beats: number;
  beat: number;
  slide: number; // seconds for a full journey in, or out
  out: number; // share of `depth` out of the wall this frame (0..1)
  moving: -1 | 0 | 1; // receding / still / emerging, so a slide's sound plays as it starts
  /** How far it moved this step (world): what a body HANGING from it is carried by. A body standing on it is not. */
  lastDelta: THREE.Vector3;
}
const SLOT_STEP = { gap: 0.08, frame: 0.16, solidFrom: 0.02, inset: 0.015 };
/** Radians per second a loose fruit turns about its upright: gentle, a full turn in about 4.5 s. */
const LOOSE_FRUIT_SPIN = 1.4;

// GHOST LOOK, shared by every timed step. The fill and edge opacities rise as
// the pad's turn comes round (over the warning), so the one due next reads
// first; the outline gathers over a solid deck in its own last moments. Both
// ramps are smooth: nothing strobes, and the flip itself is one frame.
// The blue is saturated rather than pale so a ghost reads against a bright
// sky as well as a night.
// `crease` keeps only the edges a shape is drawn by (a rock's small facets would
// make its outline a cage).
const PHASE_GHOST = { fill: 0.2, fillDue: 0.42, edge: 0.75, edgeDue: 1, edgeGoing: 0.85, warn: 0.9, fillColor: 0x3a9bff, edgeColor: 0x2b8cff, crease: 40 };

// A grind line that travels. Rail geometry (segment directions, lengths, arc
// length) is baked at construction and never recomputed, so the ONE motion
// that stays correct is a rigid translation: every node moves by the same
// delta, which leaves directions and lengths untouched. Rotating or stretching
// a rail would desync the grind from the bar.
interface MovingRail extends Cycle {
  rail: Rail;
  object: THREE.Group; // the visual, whose children are baked at world coords
  lastDelta: THREE.Vector3;
}

// All fallaway pads return ten seconds after dropping, including editor levels.
const CRUMBLE_RESPAWN_SECONDS = 10;
const CRUMBLE_RETURN_SECONDS = 0.8;

// Crumble pad: stand on it and it shakes, drops away, then rises back into place.
interface Crumble {
  mesh: THREE.Mesh;
  base: THREE.Vector3;
  state: "idle" | "shake" | "fall" | "gone";
  t: number; // shake age, then continuous time since the drop (fall + gone)
  shakeTime: number; // seconds of shaking before it drops (near-0 = breaks on landing)
  fallSpeed: number; // how hard it drops once it goes (accel, world units/s²) — 30 is the classic tumble
  yaw: number; // resting spin (radians) — restored after the tumble-and-regrow animation
  lastDelta: THREE.Vector3; // per-tick displacement during shake & fall, used to carry ledge hangs
}

// Sky-bridge side rope: a grindable rail that SAGS + wobbles under a grinder
// and, if you linger, snaps and drops you into the void. Eases back to taut
// if you hop off in time.
interface SkyRope {
  bridge: RopeBridgeSpan;
  visual: BraidedRope;
  rail: Rail;
  segs: THREE.Mesh[]; // visual rope segments, repositioned each frame to the live nodes
  rest: THREE.Vector3[]; // taut rest positions of the N+1 nodes
  state: "idle" | "sag" | "break" | "gone";
  t: number; // time in the current state / grind-load timer
  active: boolean; // being ground THIS frame (set by grindRope, cleared each update)
  breakTime: number; // seconds of continuous grinding before it snaps
  regen: number | null; // seconds to restring after it's gone; null = only on reset
  sagAmt: number; // how far the middle dips
}

// Timed crusher block: hangs, slams, rests, rises. Solid except when falling.
interface Crusher {
  crushed?:boolean;
  frame?:THREE.Group;
  cables?:THREE.Mesh[];
  cableTop?:number;
  mesh: THREE.Mesh;
  box: THREE.Box3;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  restY: number; // block center when it sits on the deck
  raise: number; // how far above rest it hangs
  cycle: number;
  phase: number;
  crushing: boolean;
  slammed: boolean; // edge flag for the impact thud
}

/**
 * How far up its chain from a swinging ball's centre the lowest hold is, metres along the chain.
 *
 * A body holding a chain hangs straight down from its hands, feet 1.85 m below them, a metre wide; the ball's
 * touch-kill box is 2 m wide and 2 m high about its centre. With the hold L up the chain, and the chain swung
 * to an angle a, the ball is L sin a to the side of the hands and L cos a below them. The two overlap only if
 * L sin a < 1.5 (side by side) AND L cos a < 2.85 (the box's top above the feet); the worst angle is the one
 * where the ball has only just come under the body, sin a = 1.5 / L, and there L cos a = sqrt(L^2 - 2.25).
 * That is 2.85 or more for L >= 3.22. So at 3.25 m no swing of the chain brings the ball's box to a body on it;
 * and drawn along the chain, as a hanging body is, his shoes are a quarter of a metre off the top of the ball.
 */
export const CHAIN_HOLD_CLEAR = 3.3;
/** The highest hold on a chain, metres below its pivot (a rope's is the same); and the least length of chain
 * between the two for it to be held at all. A shorter chain is a ball on a hook: there is nowhere on it to hang. */
export const CHAIN_HOLD_TOP = 1.0, CHAIN_HOLD_LEAST = 0.4;
/** A swinging ball's chain runs from its pivot to the eye of the weight, this far short of the ball's centre. */
export const CHAIN_EYE = 1.08;

/**
 * The chain of a swinging ball, as a line a body can catch, hold, climb, swing with and leap off: the state of a
 * swing rope, following its pendulum's angle. It is caught and held by the same code as a rope (the player's
 * `tryRopeGrab` and `stepRope`), with three differences. It can be held only between `CHAIN_HOLD_TOP` and
 * `maxGrip`. It is rigid: drawn by the pendulum, not pushed aside by a body. And the ball on the end of it is as
 * deadly as it was: a body on a chain is still tested against every swinging ball, its own included.
 *
 * These live in `Level.chainGrabs`, never in `ropeSwings`: a level's rope swings are the ropes it was given.
 */
export interface ChainGrab extends FlexibleRopeState {
  rigid: true;
  maxGrip: number;
  /** False while its pendulum is gone (crushed by a chase boulder): it cannot be caught, and lets go of a holder. */
  live: boolean;
  amp: number; speed: number; phase: number;
}
/** What the player's rope code holds: a swing rope, or a swinging ball's chain. */
export type GrabLine = RopeSwing | ChainGrab;

// Swinging grab-rope: jump at it to hang on, climb its length, leap off with
// the swing's momentum. Pure driven pendulum — the player rides it, never
// adds a small secondary flex without changing endpoint timing.
export interface RopeSwing extends FlexibleRopeState {
  visual: BraidedRope;
  bend: number; bendV: number; sway: number; swayV: number;
  shove?: THREE.Vector3; shoveD?: number; // presentation only: the drawn rope pushed aside by a passing body
  pivot: THREE.Group; // at the anchor; rotation.y = yaw, rotation.z = the swing
  anchor: THREE.Vector3;
  anchorVel: THREE.Vector3; // analytic travelling-anchor velocity at the sampled level time
  len: number;
  amp: number; // max swing angle (radians)
  speed: number; // drive frequency (rad/s)
  naturalSpeed?: boolean; // keep length-dependent authored speed=0 when capturing a native rope
  phase: number;
  yaw: number; // radians: spins the swing plane
  theta: number; // current angle (animated)
  thetaV: number; // current angular velocity (jump-off momentum)
  // Optional TRAVELLING anchor: the whole rope slides along a cycle, so a
  // swing can ferry you across a gap as well as across its own arc. Both
  // `anchor` and `pivot.position` are moved in lockstep — everything
  // downstream (grab, ride, jump-off) is computed off `anchor`.
  travel?: Cycle;
}

// Swinging pendulum blade across the corridor.
interface Pendulum {
  crushed?:boolean;
  frame?:THREE.Group;
  pivot: THREE.Group;
  len: number;
  amp: number;
  speed: number;
  phase: number;
  yaw: number; // radians: spins the swing plane (and the gallows frame)
  box: THREE.Box3;
  lastSign: number;
  /** Its chain, where there is enough of it to hold (see ChainGrab). */
  chain?: ChainGrab;
}

// Per-level look: sky gradient, fog, lights.
export interface Theme {
  skyTop: string;
  skyBottom: string;
  sunColorHex: string; // sky-dome sun disc tint ('' = no disc)
  sunU: number; // disc position on the dome (0..1 around, 0..1 down from top)
  sunV: number;
  stars: boolean;
  fog: number;
  fogNear: number;
  fogFar: number;
  hemiSky: number;
  hemiGround: number;
  hemiI: number;
  sunColor: number;
  sunI: number;
}


// Rolling stone hazard: patrols along the course, flattens careless riders.
export interface Stone {
  crushed?:boolean;
  mesh: THREE.Mesh;
  box: THREE.Box3;
  x: number;
  z0: number;
  z1: number;
  dir: number;
  speed: number;
  r: number;
  axis?: "x" | "z";
  x0?: number;
  x1?: number;
  z?: number;
  chase?: boolean; // boulder-chase mode: rolls after the player instead of patrolling
}

// Shared gameplay/editor vocabulary; keep authored trick IDs stable.
export { DECK_TRICKS, deckTrickInfo, deckTrickFromInput, type DeckTrickKind } from './skateTricks';

export interface TrickGate {
  center: THREE.Vector3;
  normal: THREE.Vector3;
  radius: number;
  outerRadius: number;
  halfWidth: number;
  halfHeight: number;
  halfDepth: number;
  trick: DeckTrickKind;
  unlocked: boolean;
  seal: THREE.Object3D;
  ring: THREE.Object3D;
}

export interface TrickRail {
  rail: Rail;
  trick: DeckTrickKind;
  unlocked: boolean;
  styled: boolean;
  presentation: THREE.Object3D;
}

export interface ReturnPortal {
  box: THREE.Box3;
  localBox: THREE.Box3;
  center: THREE.Vector3;
  yaw: number;
  destination: THREE.Vector3;
  heading: THREE.Vector3;
  airOnly: boolean;
  visual: THREE.Object3D;
}

export type { Grindosaurus } from "./enemies/board";

// Floating wumpa, Crash-style: touch to collect (side-scroll levels).
export interface Pickup {
  // A Group, not a Mesh: the fruit is an authored model handed out by
  // src/wumpa.ts, which wraps it so the idle spin turns about its centre.
  mesh: THREE.Object3D;
  box: THREE.Box3;
  alive: boolean;
  /** Runtime reservation while a player draws this still-unearned fruit in. */
  magnetOwner?: object;
}

/** What of a cargo bot meets a wall, and a look ahead of it for the side of a higher floor (Level.stopsCarrier). */
const CARRIER_BODY = { box: new THREE.Box3(), size: new THREE.Vector3(CARRIER.width - .04, 1, CARRIER.width - .04), ahead: new THREE.Raycaster() };

/** How far (m) a TNT has to be from a checkpoint to go on burning over a respawn there: well out of its blast. */
const CHECKPOINT_FUSE_CLEAR = 7;

export interface CheckpointSnapshot {
  boards?: boolean; // he comes back to it on his board
  spawnPos: THREE.Vector3;
  savedAlive: boolean[]; // crate alive-states captured when this was broken
  savedPending: boolean[]; // outline-ghost states captured alongside
  savedBangUsed: boolean[]; // '!' switch states captured alongside
  savedHitsRemaining: (number | undefined)[]; // partial multi-hit progress
  savedFuse?: (number | undefined)[]; // seconds left on a TNT that was burning just then
  savedSpinBridges: boolean[]; // banked one-shot timber bridge latches
  savedSetPieces?: boolean[]; // set pieces that had already happened
  savedCratesBroken: number; // crate counter captured when this was broken
  savedFruit: number; // wumpa counter captured when this was broken
  savedPoints: number;
}

export interface Checkpoint extends CheckpointSnapshot {
  mesh: THREE.Mesh;
  art?: CrateArt;
  box: THREE.Box3;
  active: boolean;
}

interface BonusCourseRoute {
  points: THREE.Vector3[];
  arc: number[];
  startS: number;
  endS: number;
}

// ---- CUSTOM LEVEL: a data-driven course the in-game editor builds ----------
// Every component maps onto an existing primitive. Positions are centers
// (except where noted); pits are simply where you DON'T put floor — anything
// falling below killY dies.
export interface CustomComponent {
  t:
    | "platform" // solid box: p = center, s = [w,h,d], yaw degrees, slip = icy
    | "ramp" // slope along Z (low end at +Z): p = center of the base line, len along z, rise = height gained, w = width, yaw
    | "wall" // solid barrier: p = base center, s = [w,h,d]; invisible = collider only (ghost in the editor)
    | "wallpath" // swept/bendy wall: pts = relative X/Z knots (optional radius/Y offset), w = thickness, rise = visual height, collisionHeight may differ, curve/closed control the spine
    | "rail" // grind rail: p = center (at rail height), len, yaw degrees (0 = along Z). Give it amp/speed/axis and the whole line TRAVELS on that cycle — a grind that ferries you across a gap
    | "pipe" // LEGACY straight halfpipe (old saves) — migration folds it into 'vertramp'
    | "vertramp" // THE VERT PART: one swept transition profile that covers quarter pipes, half pipes, bowl corners, whole pools and banked slide troughs. Straight along `len`/`yaw`, or drawn along `pts` (rail node convention, plus an optional 5th number = bank degrees). rise = transition radius, w = flat half-width, arc = degrees round the transition, deck = platform past the lip, closed = loop the spine, curve picks filleted corners or a spline, bank auto-leans into turns. Faces carry userData.vert unless `vert` is false.
    | "crumble" // breakaway pad: p = top center, s = [w,thickness,d], shake = warning seconds (default .85), speed = fall acceleration (default 30); returns 10s after dropping
    | "pit" // death zone: touch = wipeout; p = center of the dark pool, s = [w,-,d], invisible = collider-only
    | "crate" // p = [x, deckY, z], kind picks the crate; outline = ghost until a '!' in its group is hit
    | "metal" // unbreakable steel crate: solid terrain, spin/slam-proof
    | "rock" // low-poly boulder: p = center, s = [w,h,d] bounds, seed shapes it; solid + walkable
    | "camnode" // camera-lane node: nodes chain in order into the lane the camera + controls steer along. On downhill roads w is the full riding width here.
    | "outline" // LEGACY ghost crate (old saves) — loads as a wood crate with outline: true
    | "checkpoint"
    | "bonusplatform" // bonus-stage entrance: p = ground/base point, enter on the raised deck, to = return feet point
    | "worldmap" // campaign diorama: p/yaw move its frame; pts are local hub feet coordinates in campaign order
    | "tumblezone" // invisible ragdoll trigger: p center, s bounds
    | "bolt" // lightning that strikes p, set off by its cue or on a beat (storm.ts)
    | "coastwall" // invisible continuous safety wall: p base, pts XZ path, w thickness, rise height
    | "mesh" // bounded authored triangle surface: local metre vertices, optional indices/normals/uvs/colors; s is a scale factor
    | "enemy" // patrols along X around p, range each way
    | "crusher" // stomping block: p = [x, deckY, z], s = [w,-,d], cycle seconds, phase
    | "mover" // moving platform: p = [x, topY, z], s = [w,-,d], axis x/y/z, amp = travel each way, speed, phase
    | "conveyor" // conveyor belt: p = [x, topY, z], s = [w,h,d], axis = 'x'|'z' (default 'x'), yaw degrees, speed m/s (default 4); carries resting boxes & BoneMan without moving boxes floating above it
    | "spinbridge" // spin-deployed timber: p = hinge/deployed deck height, s = [span,thickness,width], local +X before yaw, cycle = opening seconds; hold = optional deployed seconds before folding, otherwise latches until reset
    | "firetiki" // turning carved head: yaw base direction, amp sweep degrees, range fire reach, cycle/phase seconds
    | "torch" // fire on a bracket: p = base of the post, rise = post height, w = flame scale. THE light source in a dark level — it burns, flickers, throws embers and lights what's around it
    | "phasepad" // TIMED STEP that flips between solid and a ghost you fall through: p = top center, s = [w,-,d]. Pads TAKE TURNS on one clock: `cycle` seconds is cut into `beats` equal turns (default 2) and the pad is solid for turn `beat` (default 0); `phase` (a fraction of the cycle) shifts the whole clock. Pads that share cycle and phase hand over in the same frame: one appears exactly as the other vanishes. `amp` (an on-share other than one turn) is for a pad that never hands over (alone, or a set all on one turn). While off it shows a ghost; the pad due next brightens, the pad about to go gathers an outline
    | "slotstep" // STEP THAT RECEDES INTO A SLOT in the wall behind it, instead of vanishing: p = top centre of the step when fully out, s = [w, thickness, depth out of the wall]; the slot is on its -Z side (before yaw). It takes turns like a phasepad (`cycle`, `beats`, `beat`, `phase`): out for its turn, then it slides into the slot over `slide` seconds (default half a turn) as the next turn's step slides out. The floor is only the part still out of the wall, so a body standing (or landing) close enough to the wall keeps its footing on the last sliver; a body standing on it is never carried. Its edges are ledges: a hang rides the step, and when the step goes in, the wall at the slot knocks the hanging body off. Solid sides; no edge grinds. Leave an opening in the wall for its frame
    | "stone" // rolling boulder: p = [x, floorY, z] (patrol center), range = half the travel along Z, speed, radius
    | "pendulum" // swinging bob: p = [x, pivotY, z], len arm, amp radians, speed
    | "ladder" // fixed ladder: p = top rung at landing height, len down, yaw degrees (face toward local +Z). Provide a deck behind or beside it.
    | "ropeladder" // same anchors and controls, with two swinging cords: amp radians, speed rad/s (0 = natural), phase radians
    | "rigging" // ship's climbing net: rope ladder controls plus sideways travel. w spans the outer ropes, amp 0 pins it in place.
    | "ropeswing" // swinging grab-rope: p = [x, anchorY, z], len rope, amp radians, speed (0 = natural pendulum), phase, yaw = swing plane. `range` + `cycle` send the whole anchor TRAVELLING along `axis` — a swing that also ferries
    | "gate" // finish gate: crossing its plane ends the run; p = [x, deckY, z], yaw turns it with the course. One per level.
    | "clock" // time-trial activator: the stopwatch near the start; p = [x, deckY, z]. One per level.
    | "colouredgem" // hidden exploration prize; p is supported ground, gemColour chooses its identity
    | "comboorb" // optional secret combo-gem activator; p = [x, deckY, z]. At most one per level.
    | "zone" // travel zone: inside its rect the course runs dir 'E'/'W' (side-scroll) or 'N' (run AT the camera); p = center, s = [w,-,d]
    | "rope" // sagging grindable rope: p = center (rope height), len along yaw, amp = sag, shake = grind-seconds before it snaps
    | "terrain" // DISPLACED GROUND STRIP: a rolling, winding, bumpy floor. p = the near end (highest z), pts = centreline nodes in the rail convention ([dx, dz, corner radius, dy]) relative to p, w = width across, amp = bump height, berms = mossy kerbs + grindable lips down both sides, curve:'spline' eases the whole cross-section through its nodes. The one component that is not a flat box.
    | "woodpath" // CURVED TIMBER/BAMBOO ROAD: pts = 3D centreline nodes, widths = per-node deck widths, 5th point value = bank degrees. One closed swept mesh owns seamless collision; planks/scaffold are visual.
    | "trampoline" // broad bounce deck: p = top centre, s = [w,h,d], bounce = launch velocity, amp = held-Jump multiplier
    | "speedpad" // board boost deck: p = top centre, s = [w,h,d], speed = target speed, cycle = hold seconds
    | "trickgate" // circular trick lock: p = aperture centre, yaw = plane heading, trick selects the required deck trick, radius = opening
    | "trickrail" // grind path locked until its required deck trick starts; straight or pts like rail
    | "returnportal" // one-way in-level portal: p/s = entrance volume, to = destination feet point, exitYaw = outgoing heading, airOnly optionally requires air
    | "grindosaurus" // patrolling lethal body with a moving grindable spine; range/speed patrol, coverage is required ride fraction
    | "thorn" // visual-only pulsing procedural thorn cluster; pair with a deliberately smaller pit for lethal collision
    | "decor" // scenery prop: p = base point, dkind picks it, w = scale, rise = height/length, amp = lean, yaw. Visual only, except the idol and the log, which are solid.
    | "wumpa"
    | "crystal"; // one per ordinary level; crystalTrials permits independent goals
  gemColour?: ColouredGemColour; // colouredgem only; distinct from box/combo rewards
  minefieldTrap?: number; // rail: detonate this pressure field on contact
  checkpointTrip?: boolean; // tumblezone: mandatory forward board-ejecting threshold
  openFloor?: boolean; // roofedtemple: retain authored floor; hollowcavebore: physical floor break
  cameraEaseSteps?: boolean; // presentation view: when hands close on a rope or a bar and set him over in one step, the picture follows within a quarter of a second
  cameraCutaway?: boolean; // scenery-only: hide foreground obstruction during an E/W camera view
  p: [number, number, number];
  bridgeSpan?: BridgeAnchors; // shared pinned ends for rope, suspended deck and attached scenery; preserves each component's unloaded geometry
  s?: [number, number, number];
  collisionHeight?: number; // wall/wallpath: optional collider height when visual height differs
  wallHeights?: [number, number]; // straight two-knot wallpath: exact height at each end, including triangular caps
  slip?: boolean; // supported ground primitive: shared ice visuals and vector inertia
  // Slip only, 0.02..1: fraction of dry steering/braking/drive. Omitted = ICE_SURFACE.grip.
  iceGrip?: number;
  slipGravity?: number; // slippery surface only, 0..2: gravity-driven vector slide; omitted retains legacy ice
  edgeGrinding?: boolean; // enable travel-aligned boundary grinds, or opt out for this surface
  ridgeGrinding?: boolean; // mesh: convex creases in the designated top are safe surface grinds
  flatShading?: boolean; // mesh: preserve crisp faces when untextured render vertices are shared
  grindTopTriangles?: number; // mesh / authored moving surface: leading triangles that form the actual deck; excludes decorative body strata from derived edges
  trafficRoad?: boolean; // LEGACY only: removed by migration along with retired car enemies
  vertices?: number[]; // mesh, mover, crumble: metre-space geometry; dynamic origin is the slab centre
  indices?: number[];
  normals?: number[];
  smoothCollision?: boolean; // mesh: interpolate authored ride normals across triangle seams
  uvs?: number[];
  colors?: number[];
  doubleSided?: boolean;
  solidSides?: boolean; // mesh: swept player contact on vertical faces; native top support stays unchanged
  sweptLanding?: boolean; // solid mesh: a flight into its slope lands where it meets it, however steep or fast
  breakable?: BreakableKind; // non-solid mesh: shatter on swept body contact
  breakGroup?: number; // positive ID joining separate visual meshes into one breakable object
  cloudRoad?: boolean; // platform or paired ribbon mesh/vertramp: cloud volume over separate smooth contact
  loopKind?: 'vertical' | 'wall'; // loop orientation; wall is a banked horizontal band
  loopRadius?: number; // mesh: analytic loop matching createLoopMeshData, p = entry feet
  loopOffset?: number; // loop: entry/exit separation, local +X for vertical or Y for wall loops
  loopSide?: boolean; // upright loop stood across a side-scrolling line (yaw ±90, its offset across the line, more than its width): ridden from either foot, run at on foot like a vert, its two lanes kept by the game (sideLoop.ts)
  gravityTrack?: boolean; // authored ride surface: retain gravity-earned speed above the ordinary cap; never adds speed
  skateCamera?: boolean; // authored mesh/vert surface: use the existing competition vert camera, including its outgoing air
  outOfBounds?: boolean; // solid mesh: break the combo and return to safe ground without a score/death penalty
  lethal?: boolean; // solid surface or authored water: contact causes a death instead of a safe landing
  swimDepth?: number; // non-solid authored water: bounded swimming volume below the surface
  tide?: PoolTideSpec; // flat swimming water, authored at the low mark
  drift?: CrateDrift; // a wood, TNT or Nitro crate with successive landings in a tidal pool
  groundSpeedLimit?: number; // solid mesh/platform: deep soft ground pace in m/s; absent preserves normal movement. With tex 'goo' it is a sticky floor: the same pace, the peeling walk, and strands off whatever leaves it
  feetOnly?: boolean; // exclude a board-assisted ledge climb onto this surface. A manual mount still works on top.
  crawlUnder?: boolean; // raised rectangular platform: check stand, crawl and slide clearance at the underside
  beachSand?: boolean;
  len?: number;
  rise?: number;
  w?: number;
  yaw?: number;
  axis?: "z" | "x" | "y"; // mover: which way it slides ("y" = a lift)
  travelSign?: 1 | -1; // mover/rail/ropeswing: signed axis direction; absent preserves positive-axis motion
  travelPhase?: number; // ropeswing: independent anchor cycle phase; absent follows phase for legacy files
  orbit?: [number, number]; // mover: ellipse radii in the plane normal to axis; p is its centre
  spin?: number; // mover: continuous yaw in degrees per second, independent of translation
  bounce?: number; // trampoline or sprung mover: launch m/s. Old static pads used speed.
  legacyBounce?: number; // pre-conversion impulse for playback of older runs only
  vkind?: "quarter" | "half"; // vertramp: one wall, or two facing each other with a flat between
  arc?: number; // vertramp: degrees round the transition (90 = vertical lip, ~60 = a crestable bowl wall)
  arcSteps?: number; // vertramp: bounded authored profile resolution; absent preserves the course default
  lipRise?: number; // vertramp: straight vertical section above the curved transition
  outerBank?: number; // vertramp: horizontal run of a rideable outside bank from deck to base
  deck?: number; // vertramp: flat platform past the lip, with a skirt to the floor (0 = bare coping)
  closed?: boolean; // vertramp/rail: loop the authored path end to end
  bank?: number; // vertramp: auto-lean into turns, in world units of curvature gain (0 = never lean)
  curve?: "corner" | "spline"; // path primitive: filleted/linear corners or Catmull-Rom; terrain uses linear or spline
  vert?: boolean; // vertramp: carry the vert surface flag (default true; false = an ordinary banked road)
  hangLock?: boolean; // swept vertramp: retain airborne coping-plane contact around bends (default: on in skateparks, off elsewhere; false opts a park vert out)
  // SIDE-ON PIPE: a straight, axis-aligned 90° vert that the course CROSSES, in over one lip and out over the other (a side-scrolling stretch looks across it; a forward one meets it head-on). It keeps the analytic pipe ride and adds what crossing it needs: the ride is locked to the cross axis (the stick pumps; seen from behind, left and right carve along the pipe beside the swing), a walker who reaches a decked coping along its deck is put on his board there and waits to be told (Jump or the stick pressed on drops in, the stick pressed back steps him off again; a rider who rolls up to it slowly waits on it too, and from a medium roll up leaves the edge with a little air), Jump in the hang with the stick held out over a lip pops the air out across it (onto that wall's deck, where he lands on the board like any other air, or into the pipe mouth beyond a shared ridge), and the open ends show a filled section to the camera. `deck` then reads as the depth of the deck behind each coping.
  // In a side-on zone a vert does not need the flag to be one: ANY straight vertramp standing in it with its section along the line (yaw 0 or 180, arc 90, no outerBank) is seen across its section and rides the same analytic profile, a quarter (one wall, the flat open on the other side) as much as a half, with its `lipRise` and its `deck`. Outside such a zone the flag is what says so, on the same shapes; and it is what lets a half carry a per-wall shape (`wallRise`, `wallDeck`).
  // SIDE-ON ZONE (east/west `zone`): the stretch is played on ONE line. A board there cannot carve a U-turn in depth, so its heading stays on the travel axis and the stick held against travel is the pull-back brake.
  sideOn?: boolean;
  wallRise?: [number, number]; // side-on vertramp: transition radius of the wall on the -cross / +cross side (yaw 0: west / east), overriding `rise` per wall; 0 leaves that side open so the flat rolls straight out
  wallDeck?: [number, number]; // side-on vertramp: deck depth behind the -cross / +cross coping, overriding `deck` per wall
  depthBias?: number; // render-only coplanar layering; positive values put an underlay behind ride surfaces
  shake?: number;
  kind?:
    | "empty"
    | "wood"
    | "bouncy"
    | "metalbounce"
    | "metal"
    | "nitro"
    | "tnt"
    | "life"
    | "multihit"
    | "bang"
    | "nitrobang";
  dkind?: DecorKind; // decor: which prop (see DECOR_KINDS)
  // The library families (tree/plants/boulder/rocks/trunk/slab) are one kind
  // holding many models: `vr` picks the model, `tn` picks the colour set. Both
  // wrap, so a stale index from an old save still draws something.
  vr?: number; // decor: which model within the family (see props.ts)
  tn?: number; // decor: which tint within the family

  lit?: boolean; // mover: carries a burning brazier (warm-iron deck, a moving light in the dark)
  cold?: boolean; // torch with a cue: stands dark until the cue lights it (otherwise the cue blows it out)
  chutes?: boolean; // conveyor only. False leaves crates stationary at their authored heights.
  pickupLift?: boolean; // vertical box lift over a recessed floor. The two leaves open to collect a waiting rider.
  berms?: boolean; // terrain: kerbs + grindable lips down both edges
  n?: number; // decor: strand/piece count (hanging vines)
  outline?: boolean; // crate/solid mesh starts as a pass-through ghost; a grouped '!' makes it real
  strapped?: boolean; // wood crate: held shut by iron straps, so that only a body slam breaks it (and the ones strapped beside it)
  range?: number;
  speed?: number;
  omni?: boolean; // acquire a target behind the gun as well as ahead
  foe?: EnemyKind; // behaviour type
  windup?: number; // seconds before a committed melee strike
  recovery?: number; // seconds exposed after the strike
  wake?: number; // enemy: its round begins when the player comes this near to its post (metres), and not before
  aloft?: boolean; // enemy: stays at its authored height instead of being seated on the nearest floor
  boards?: boolean; // speedpad: redirect a returning rider along the chevrons. Only riders get boosted. Checkpoint: respawn mounted.
  carry?: CarriedKind; // cargo bot only: the box in its arms (a real one: counted, broken, bounced on; default wood)
  kookRole?: 'lookout' | 'gunner'; // Legacy import only; retired pig actors are removed during migration.
  alertGroup?: number; // Legacy pig encounter field, accepted only to migrate old saves.
  artProxy?: boolean; // keep native collision/camera geometry while Meshy modules own its rendering
  invisible?: boolean; // wall/pit/ramp: collider only; nitro crate: concealed at its exact authored burial height
  containment?: boolean; // wallpath: course boundary resolved after ordinary contacts; cannot be ridden or grabbed. wall: an ordinary box, but no wallride takes hold of it
  glide?: boolean; // wallpath with containment: it only leads him to a line. A rider who meets it at a slant slides along it and keeps his pace
  scenerySolid?: boolean; // explicit hard/soft override for rendered scenery; native gameplay support remains authored
  solid?: boolean; // wallpath: false makes a visual-only scenery sweep (earth banks/backdrops)
  cycle?: number;
  beats?: number; // phasepad/slotstep: how many equal turns the cycle is cut into (2..8, default 2)
  beat?: number; // phasepad/slotstep: the turn (0-based) this step is solid/out for (default 0)
  slide?: number; // slotstep: seconds to travel all the way into its slot, or back out (default half a turn)
  hold?: number; // spinbridge only: deployed seconds before it folds closed; absent keeps a permanent latch
  phase?: number;
  // Axis y + amp on a side-on vert lifts the whole section with the
  // travelling rail clock (speed in radians/s, phase in radians).
  amp?: number;
  seed?: number; // rock: shapes the jitter deterministically
  // VECTOR SHAPE: node outline in XZ relative to p. 3+ points turns
  // platform/wall/pit into a polygon; 2+ points turns a rail into a
  // multi-node path. Each node's optional 3rd number is a CORNER RADIUS
  // (world units, Figma-style) — the corner gets filleted in the visual,
  // the collision, the kill footprint, and the grind line alike. The
  // optional 4th number is a HEIGHT OFFSET from p[1] — rails and wallpaths
  // climb and dive node to node; polygons stay planar. WOODPATH reserves its
  // third slot, uses fourth for height and fifth for bank degrees; the editor
  // hides corner-radius controls for those knots. Hollowwake cave decor uses
  // the fifth value for the measured plan heading at a seam (degrees).
  pts?: (
    | [number, number]
    | [number, number, number]
    | [number, number, number, number]
    | [number, number, number, number, number]
  )[];
  widths?: number[]; // woodpath: per-node deck width; absent entries use w
  scaffold?: boolean; // woodpath: bamboo posts/braces/handrails beneath and beside the deck
  supports?: boolean; // woodpath: generate terrain-reaching/fixed-depth support posts (default follows scaffold)
  coping?: boolean; // rail: flush lip, not a freestanding street barrier
  floating?: boolean; // rail: ride a one-way current between ±amp, then submerge and repeat. speed/phase in radians as on a normal travelling rail. Set p.y 1 m above the water.
  wobble?: number; // rail: how restless the balance needle is on it, 0..1 (default 1, a bare bar). A fat log is steadier
  trip?: boolean; // rail: a bar set as a trip hazard. It is never clambered over: it catches a skater's trucks as a rail always did
  rails?: boolean; // woodpath: handrails; vertramp: automatic coping rails (default true)
  spacing?: number; // woodpath: decorative plank spacing
  baySpacing?: number; // woodpath: distance between bamboo support/X-brace bays
  supportDepth?: number; // woodpath: fixed post depth below the deck
  supportBaseY?: number; // woodpath: absolute fallback foot height when a terrain probe misses
  terrainSupports?: boolean; // woodpath: ground posts; enemy: follow real floor during patrol
  structureStyle?: "light" | "island" | "beach"; // woodpath topology/plank profile
  plankPalette?: string; // fitted plank palette; legacy placeholder IDs resolve to the rustic Meshy kit
  polePalette?: string; // scaffold timber and rope palette; visuals are independent of collision
  shoreProfile?: boolean; // polygon platform: Unity four-ring island shelf instead of a flat extrusion
  shoreSeaLevel?: number; // shoreProfile waterline; defaults to centerY - 1.41
  shorePhase?: number; // deterministic organic outline/height phase
  trick?: DeckTrickKind; // trickgate / trickrail requirement
  to?: [number, number, number]; // returnportal destination feet point; on an outOfBounds mesh, the spot the player comes back to instead of the last safe ground
  exitYaw?: number; // returnportal outgoing heading in degrees (0 = -Z); on an outOfBounds mesh with `to`, the way the player then faces
  airOnly?: boolean; // returnportal only accepts an airborne player
  coverage?: number; // grindosaurus: fraction of spine that must be ridden to defeat it
  cameraPresentationOnly?: boolean; // camnode: framing without changing movement/input axes
  cameraView?: boolean; // camnode: s/yaw define a fixed-view volume; radius feathers its boundary
  cameraPosition?: [number, number, number]; // cameraView: optional world-space eye (paired with cameraTarget)
  cameraTarget?: [number, number, number]; // cameraView: optional world-space look target
  cameraFov?: number; // cameraView: optional vertical field of view in degrees
  cameraAspect?: number; // cameraView: keep the authored horizontal composition in narrower viewports
  cameraFollowTargetHeight?: number; // cameraView: follow look-target height above the subject, 0..8m
  cameraFollowLead?: number; // cameraView: look-ahead. The subject stands this share of half the picture's width left of centre, 0..0.7
  cameraFollowDistance?: number; // cameraView: follow subject at this distance, preserving authored direction
  cameraFollowCourse?: boolean; // presentation only: tilt while keeping the smoothed gameplay heading
  cameraKeepDistance?: boolean; // cameraView: retain the authored distance through side-scrolling turns
  cameraTelephoto?: boolean; // cameraView: a long lens. The kept follow distance may pass the close rig's 18 m limit (up to 100 m), so a narrow cameraFov holds its framing from far back and the picture flattens. Needs cameraKeepDistance.
  cameraIntroDistance?: number; // legacy authoring value; gameplay starts in close follow
  radius?: number; // camnode: lane corner radius · stone: the boulder's radius
  cue?: SetPieceCue; // mesh: one scripted move or burst, set off by the runner or a boulder · stone: rolls its `pts` (floor points) once at `speed`
  turning?: Turning; // mesh with solid:false: machinery that turns for ever about an axis through `p`
  bolt?: BoltData; // bolt: its light, its height, the ring it burns into the road
  seen?: string; // mesh with solid:false: in sight only while a bolt that `shows` this name lights the picture
  materialStyle?: "unity-sand" | "water" | "jungle-stream" | "crown-quartz"; // mesh only: registered material factory
  castShadow?: boolean; // mesh: visual overlays can receive light without casting onto their support
  emissive?: string; // bounded surface emission on EMISSIVE_COMPONENT_TYPES
  opacity?: number; // mesh: 0..1; lower values enable transparency
  fog?: boolean; // mesh: explicit material fog participation
  color?: string; // '#rrggbb' tint for surfaces, rocks, pits and procedural thorns
  tex?: string; // surface texture kind (see TEX_KINDS) for paintable surfaces — tinted by color
  paint?: string; // in a level with a `shopifySet`: what a platform, ramp, wall, vertramp or loop mesh is clad in, `ride|face|deck|edge` by the names in shopifySet.ts. Picture only: sound, grip and collision stay `tex`'s. In a level with a `toonPark`: the paint of one of its meshes, by the names in its look
  copies?: PartCopy[]; // a painted mesh of a level with a `toonPark`: where the same part stands again, seen and ridden like the first (parkKit/copies.ts)
  laneTurn?: boolean; // E/W zone: accept both travel inputs on a single-lane bend without overriding the lane
  dir?: "E" | "W" | "N" | "S"; // zone: travel direction — E/W turn the course sideways (side-scroll), N runs it INTO the camera, S = the normal corridor (still overrides a camera lane)
  layer?: number; // LEGACY editor layer id (folded into lk by migration)
  grp?: number; // innermost editor group id — groups wire '!' crates to their outlines
  lk?: boolean; // editor lock: click-through, marquee-proof, edit-proof
  nm?: string; // editor display name (outliner rename)
}

/** Only surfaces whose builders implement this material property expose it. */
export const EMISSIVE_COMPONENT_TYPES: readonly CustomComponent["t"][] = Object.freeze([
  "mesh", "platform", "ramp", "wall", "wallpath", "rock", "terrain", "vertramp", "crumble", "spinbridge",
]);

// EDITOR BUILD MODE. Scenery batches into one mesh per shape for play, which
// is what keeps a jungle inside a phone's draw-call budget — but a batch has
// no per-plant object, so nothing in it can be clicked. The editor flips this
// on and rebuilds, trading the batching back for a pickable mesh per prop; on
// exit it flips off and rebuilds again. Set by main.ts, which can see both.
let EDITOR_BUILD = false;
export function setEditorBuild(on: boolean): boolean {
  const changed = EDITOR_BUILD !== on;
  EDITOR_BUILD = on;
  return changed;
}

// EVERY PIECE OF SCENERY IS A COMPONENT. Decor used to be drawn straight into
// the scene and recorded nowhere, so capturing a level threw all of it away —
// edit the jungle and the jungle vanished. These are the placeable props; the
// editor builds its FOLIAGE palette straight off this list, so a new one shows
// up in the add panel the moment it is added here and wired in decorProp().
export const DECOR_KINDS = [
  ...BLOCKWORKS_SURFACE_KINDS,
  ...BLOCKWORKS_ASSET_KINDS,
  ...BLOCKWORKS_MATTE_KINDS,
  ...JUNGLE_ASSET_KINDS,
  ...CITY_ASSET_KINDS,
  ...TROPICAL_PLANT_KINDS,
  "fern",
  "broadleaf",
  "flowers",
  "toadstool",
  "toadstools",
  "mossrock",
  "jungletree",
  "pine",
  "palm",
  "vines",
  "planter",
  "idol",
  "junglecup",
  "ruinblock",
  "log",
  "block", // plain textured hard massing; scenerySolid:false for painted backdrops
  "coastalhouse", // batched Coastal Street facade module
  "waterparkportal", // beveled visual arch: w = clear width, rise = height, bank = half foot-height difference
  "trashcan", // ground-based crushable metal prop, w = uniform scale
  "braidedrope", // static decorative rope: s = diameter X/Y and length Z, p = centre
  "roadarrow", // graded three-piece route arrow; visual only
  "greenecovent", // green eco vent (greenEcoFire.ts): visual-only particles at p; w = scale, seed = particle stream
  // THE LIBRARY FAMILIES. Six kinds backed by fifty-five external meshes (see
  // props.ts). Each one is a whole species rather than a single shape: pick a
  // model, a tint, a size, a spin and a lean and no two placings match.
  "tree",
  "plants",
  "boulder",
  "rocks",
  "trunk",
  "slab",
] as const;
export type DecorKind = (typeof DECOR_KINDS)[number];
/** Human labels for the palette + the props dropdown. */
export const DECOR_LABELS: Record<DecorKind, string> = {
  ...BLOCKWORKS_SURFACE_LABELS,
  ...BLOCKWORKS_ASSET_LABELS,
  ...BLOCKWORKS_MATTE_LABELS,
  ...JUNGLE_ASSET_LABELS,
  ...CITY_ASSET_LABELS,
  ...TROPICAL_PLANT_LABELS,
  fern: "fern",
  broadleaf: "broadleaf",
  flowers: "flowers",
  toadstool: "toadstool",
  toadstools: "toadstool cluster",
  mossrock: "mossy rock",
  jungletree: "canopy tree",
  pine: "roadside pine",
  palm: "palm",
  vines: "hanging vines",
  planter: "planter",
  idol: "carved idol",
  junglecup: "Jungle Cup trophy",
  ruinblock: "ruin block",
  log: "fallen log",
  block: "scenery block",
  coastalhouse: "coastal house",
  roadarrow: "road arrow",
  greenecovent: "green eco vent",
  trashcan: "crushable trashcan",
  braidedrope: "braided support rope",
  waterparkportal: "weathered waterpark portal",
  tree: "tree (library)",
  plants: "plant (library)",
  boulder: "boulder (library)",
  rocks: "rocks (library)",
  trunk: "trunk (library)",
  slab: "temple slab (library)",
};

// Every paintable surface kind the texture system offers. The editor's
// texture dropdown is built from this list; 'checker' is the classic default.
export const TEX_KINDS = [
  'goo', // sticky floor: with a `groundSpeedLimit` it holds what stands on it (see stickyGoo.ts)
  ...Object.keys(TRIBAL_RUN_TEXTURES),
  'skystream-marble',
  'cardboard',
  'desert-trail','desert-sandstone','country-turf','waterslide-fiberglass','rally-mud','rally-sponsors','rally-cloth',
  'waterslide-shallows',
  'sunny-sand',
  ...CROWN_TEXTURE_KINDS,
  ...NIGHTWORKS_TEXTURE_KINDS,

  "custard-sandstone",
  "custard-water",
  "custard-pool",
  "custard-pool-bed",
  "custard-foam",
  "custard-cascade",
  "waterfall-basalt",
  "waterfall-timber",
  "waterfall-cascade",
  "waterfall-bark",

  ...NIGHTWORKS_VOLCANO_TEXTURES,
  ...Object.keys(COASTAL_TOWN_TEXTURES),
  ...Object.keys(ROOFTOP_KOOK_TEXTURES),
  "checker",
  "grass",
  "jungle",
  "moss",
  "dirt",
  "sand",
  "snow",
  "sunsoil",
  "stone",
  "wood",
  "coast-terrain",
  "coast-turf",
  "coast-bedrock",
  "coast-timber",
  "creek-raft",
  "bridge-timber",
  "bridge-ice",
  "ice",
  "coast-moss",
  "coast-stone",
  "treehouse-timber",
  "treehouse-stone",
  "treehouse-loam",
  "treehouse-beach",
  "treehouse-canvas",
  "plank",
  "pavement",
  "asphalt",
  "rubber",
  "solid",
  "metal",
] as const;

// Mayfield Mall's texture tags, retired with the course (17 December 2026).
const RETIRED_MALL_TEXTURES = [
  '0151aa01 015c1907 01fbfe94 05494124 0678ad6f 076653df 0878c8e8 0a0dabb9 0cb0ea28 0e223e8a 0e48b628 0f3c57e4',
  '10a83241 14f8a2ff 18d1b68e 1bb48d5c 24f3b77d 2518a77d 268efedc 26b8126a 28c476bd 29722e2f 2973cf9a 2ba14e09',
  '2e5470ed 2f07da63 2f12b415 30695e4a 33ea832b 34271a53 35d9bcdd 370f3ac3 3ab69b83 3d75acb5 3fcfdb94 40b9752d',
  '41e88f61 4419904b 44855513 49f80df8 4bcaad65 4cf3c716 523e79fa 54bb3cd9 55531809 5c637d8b 5d4f051c 5e6d5aee',
  '5ef65936 5f1cd912 66c6b5b6 68555eed 68728fca 6a2f90c8 6a84888f 6add97ee 7024cab5 734e2433 7d7ae129 7e39ab80',
  '7ee4594c 803e1095 8248b6ae 83418a6a 83c656c1 83d566a1 906665eb 90e926f0 95feb5f6 96a3cbea 97907a6a 9c851878',
  '9d0a982a 9db64e1e 9deb2f6f 9e254f1f 9f3175c0 9ff4294c a21aad0f a6af69f0 a72a1d04 a789246f a7bfcb6e a8118fcf',
  'ac3b40e1 b00fbdd9 b5d33734 b65597c7 b7c8c492 beb26e92 c8341b23 ca37278c d0a122ba d1de3b39 d80576f4 dc73ac38',
  'dc89a365 df75f2f1 df9b98d8 e073f8e1 e68d52ab e6e8778e e7eb5a18 ea2e412e ea727b6d eaf1edd9 f707c419 f85eb3f1',
  'f9823f9f fbf5e4ce fca15f2c ff16097f',
].join(' ').split(' ').map(hash => `mall-${hash}`);
// Import-only material substitutions keep old editor geometry readable.
// Limit them to the exact retired tags so unknown textures still fail validation.
const RETIRED_SURFACES = new Map<string, string>([
  ['mall-56fd7f01', 'solid'], ['mall-1bfadb74', 'solid'], ['mall-03e4af1e', 'solid'],
  ['mall-a171dc1f', 'solid'], ['mall-46ee94c0', 'solid'], ['mall-7d5a192d', 'solid'],
  ['mall-18074f78', 'solid'], ['mall-a9fc9d94', 'solid'], ['mall-d90da7ba', 'solid'],
  ['mall-2610c854', 'solid'], ['mall-d053bae1', 'solid'], ['mall-e8c4f7c6', 'solid'],
  ['mall-74e398f1', 'solid'], ['mall-5de068e2', 'solid'], ['mall-box-870d565c', 'solid'],
  ['mall-box-e53d8f03', 'solid'],
  ['spaghetti-basalt', 'stone'], ['spaghetti-cavern', 'stone'],
  ['room-timber', 'wood'], ['room-bark', 'waterfall-bark'], ['room-rug', 'solid'],
  // Ghost Train's castle surfaces, retired with the course (17 December 2026).
  ['castle-stone', 'solid'], ['castle-floor', 'solid'], ['castle-timber', 'solid'], ['castle-bath', 'solid'],
  ...RETIRED_MALL_TEXTURES.map(kind => [kind, 'solid'] as [string, string]),
]);
// Ghost Train's props, rides and enemy skins, retired with the course (17 December 2026).
// Old editor copies import: decor of these kinds is removed, and a mover, pendulum
// or enemy that carried one as its skin keeps its gameplay as the stock version.
const RETIRED_GHOST_KINDS = new Set<string>([
  'ghostcart', 'ghostaxe', 'ghostknight', 'ghostfood', 'ghostcake', 'ghostarch', 'ghostshowlight', 'ghostclockwork',
  'ghostwallbay', 'ghostbanquettable', 'ghostchandelier', 'ghosttrestle', 'ghostmonsterportal', 'ghostflagstone',
  'ghostbathwall', 'ghostbatharch', 'ghostjunk', 'ghostboiler',
  'ghoststeam', 'ghostgraffiti', 'ghostneon', 'ghostslime',
]);
// Factory Fuss's derelict-warehouse props, retired with the course (17 December 2026).
// Old editor copies import without them; their invisible contact hulls went too.
const RETIRED_WAREHOUSE_KINDS = new Set<string>([
  'warehousewindow', 'warehousehoist', 'warehouselight', 'warehousepipes', 'warehouseshutter', 'warehousecabinet',
  'warehousedumpster', 'warehousefan', 'warehousejunk', 'warehouseboiler', 'warehousecrate', 'warehousegraffiti',
  'warehousepuddle', 'warehousetoken', 'warehouseplaster', 'warehousestain', 'warehousependant', 'warehouseivy',
  'warehousewalllower', 'warehousewallupper',
]);
const RETIRED_ROOM_PICTURES = new Set<string>([
  'room-poster-coast', 'room-poster-canopy', 'room-poster-orbit',
  'room-shore', 'room-jungle', 'room-balustrade',
  // The Nightworks Fuse Store's two image mattes, retired with its scenery (17 December 2026).
  'night-quarry-moon', 'night-quarry-dispatch',
]);

// LEGACY: the old named-layer containers. Migration folds their locks into
// per-component lk flags; the outliner (items + groups) replaced them.
export interface CustomLayer {
  id: number;
  name: string;
  locked?: boolean;
}

export interface CustomGroup {
  id: number;
  parent?: number; // nesting: groups can live inside groups
  nm?: string; // editor display name (outliner rename)
  editorOnly?: boolean; // migrated legacy folder: organization, never '!' wiring
}

// ---- TIME OF DAY ----------------------------------------------------------
// Authored sky selection and shared lighting presets. Each painting declares
// its own horizon geometry in levelAtmosphere.ts.
export const SKY_PRESETS = ["day", "sunset", "night", "coast", "tropical-clouds", "clouds", "carlisle", "haunted", "coastal-town", "pirate", "country-club", "waterslide-island", "coastal-storm", "bryce-golden-hour"] as const;
export type SkyPreset = (typeof SKY_PRESETS)[number];
export const DEFAULT_SKY: SkyPreset = "sunset";
export function asSkyPreset(v: unknown): SkyPreset {
  return (SKY_PRESETS as readonly string[]).includes(v as string)
    ? (v as SkyPreset)
    : DEFAULT_SKY;
}

export interface CustomLevelData {
  v: 1;
  /** An explicit editor save that reproduces a legacy edge policy stays authored. */
  edgeGrindingRevision?: 1;
  /** Crate coordinates already use the global 20% enlargement. */
  crateLayoutRevision?: 1;
  name: string;
  minefields?: MinefieldData[];
  boulderChase?: BoulderChaseData;
  /** Branch-aware camera and input guide for platforming. */
  railNavigation?: RailNavigationData;
  spawn: [number, number, number];
  /** False keeps an authored arrival on its own supported floor, without a warp pad. */
  startWarpPad?: boolean;
  killY: number;
  /** Tall courses may end a fall this far below its apex once no lower road is reachable. */
  fallRecoveryDrop?: number;
  /** Periodic vertical cell; authored collision stays clear of its seam. */
  verticalLoop?: VerticalLoopData;
  /** Source-authored boss, retained by editor copy/export/import. 'titan': the side-on fight on a stage
   * that the titan tilts, lifts and throws (src/boss/titanEncounter.ts). 'gorgon': the chase down a railway
   * after a gorgon's wagon, all of it ground (src/boss/gorgonEncounter.ts). 'utu-boys': the side-on fight on a slab
   * three bikers drag down a highway (src/boss/utuEncounter.ts). A boss's rounds start at the level's checkpoints,
   * in order. */
  encounter?: 'titan' | 'gorgon' | 'utu-boys';
  /** Continuous park with chase-camera framing and its own pickup and mounting rules. */
  skatepark?: boolean;
  /** Parks default to mounted skating; false enables normal walking, mounting and dismounting. */
  alwaysSkate?: boolean;
  /** A park of the archived Shopify skate build (shopifyParkLevel.ts): its own ground, rails, copings and
   * picture arrive after the level is built, and the components here only add to them. */
  shopifyPark?: string;
  /** A course of its own drawn as one of those parks (shopifySet.ts): that park's picture stands beside it, its sky, sea,
   * toon light and ink are the whole level's, and every component with a `paint` is clad in its surfaces. Picture only. */
  shopifySet?: ShopifySetData;
  /** A skatepark of our own, ridden by the rules of those parks and drawn in their toon light and ink, in paints of its own
   * (toonPark.ts). Its ground is this level's painted `mesh` parts and its lines are its `rail`s: both stay ordinary parts. */
  toonPark?: ToonParkData;
  /** Beach Street: a forward-pulling kite, steering and floating jumps. */
  kiteTow?: boolean;
  /** A road ridden downhill at speed: a forward stick tucks, the board's brakes slide, and past the edge the
   * wheels catch (src/downhill). The road is the line through the level's ordered camera nodes. */
  downhill?: DownhillData;
  /** With kiteTow: the kite follows this path through bends, flights and set pieces, then lets go for a
   * finish on foot (kiteRoute.ts). Absent keeps the straight -Z tow. */
  kiteRoute?: KiteRouteData;
  /** Fire exhibition art; geometry and movement use the ordinary level pipeline. */
  emberCourt?: boolean;
  /** Torches and lit movers burn with the Fire Lab's gas flame (torchFire.ts) instead of three cones and puffs of smoke. */
  gasTorches?: boolean;
  /** A first-steps course: no trial clock, a death costs nothing in either play mode, and a few rules are easier (docs/LEVEL_FILE_FORMAT.md). */
  gentle?: boolean;
  /** Where his board lies waiting: until he reaches it he has none to ride (src/lostBoard.ts). */
  lostBoard?: [number, number, number];
  /** Park-only objective: authored wumpa markers become exploration tokens. */
  skateCollectathon?: boolean;
  /** Independent crystals in one practice park; archive keeps the exit open. */
  crystalTrials?: "challenge" | "archive";
  /** Imported course measurements. Historical rider stats round-trip as metadata. */
  skateReference?: SkateReferenceData;
  /** Bonus stages opt into their distinct persistent collection HUD. */
  hudMode?: "bonus" | "hub";
  /** Explicit opt-in for an authored secret combo-gem challenge. */
  secretComboGem?: boolean;
  allBalanceCrates?: boolean;
  perfectGrindBoost?: boolean;
  /** False permits authored large drops; trick, wall and rail landing judgement still applies. */
  hugeDropBail?: boolean;
  keepPlayFog?: boolean;
  /** 0..1 camera-only airborne vertical follow; absent preserves shared camera tuning. */
  cameraAirLift?: number;
  /** Presentation-only distance along the camera lane to keep the next bend visible. */
  cameraLookAhead?: number;
  /** One persistent native follow rig; avoids composing a course from fixed shots. */
  cameraRig?: { camDist:number; camHeight:number; camPitch:number; camFov:number; holdJumpHeight?:boolean };
  /** The trampoline camera on this course's own terms: how much of it at the least (0..1), and how far a side view is lifted (degrees). */
  trampolineCamera?: AuthoredLaunchCamera;
  /** 0..1 level-authored widening of ledge reach/timing; absent keeps global feel. */
  ledgeAssist?: number;
  /** False disables automatic wall/mesh ledge catches in this course. */
  ledgeGrabs?: boolean;
  /** False disables the timed wall plant (wall kick / wallplant) in this course. */
  wallPlants?: boolean;
  /** Legacy gold-medal benchmark; retained for existing level JSON. */
  relicTime?: number;
  /** Ordered, independently authored gold/silver/bronze targets in seconds. */
  medalTimes?: MedalTimes;
  ocean?: CustomOceanData;
  unitySand?: CustomUnitySandData[];
  shoreFoam?: IslandShoreFoamOval[];
  sky?: SkyPreset; // time of day; absent = sunset (what every level was before)
  jungleAtmosphere?: boolean; // authored enclosed jungle lighting + canopy shade
  /** Legacy Jungle death-pit darkening; false permits sunlit scenery below Y=-10. */
  jungleDepthFade?: boolean;
  /** Scoped scenery materials; native Jungle rendering remains the default. 'greybox' draws every
   * scenery model in one flat untextured grey, for a development copy of a course. */
  jungleStyle?: 'painterly' | 'greybox';
  /** A coloured grey box: scenery, boardwalks and cave bores that name a `color` are drawn flat in it. */
  greyboxColours?: boolean;
  /** Draw the plain blocks (`platform` and `wall` with `tex: "solid"`) by the cell instead of one by one: the same picture for far
   * fewer draw calls. Only the order of drawing changes, and that decides wherever depth cannot. So it asks for a level without two
   * colours in one plane, and without anything less than 15 cm in front of a block that is seen from 300 m or more. */
  batchedBlocks?: boolean;
  atmosphere?: CustomAtmosphereData; // bounded final fog/light/backdrop overrides
  /** Authored distant hot-air pockets; runtime restricted to Dusty Road and its bonus. */
  desertHeat?: DesertHeatPatch[];
  components: CustomComponent[];
  layers?: CustomLayer[];
  groups?: CustomGroup[];
}

export interface CustomOceanData {
  /** Source-authored visual baseline; editor overrides remain independent. */
  look?: "pirate-harbour" | "sunny-beach" | "waterpark-island";
  /** Piers and freestanding props must not create artificial surf contours. */
  shoreGeometry?: "ground";
  /** Move the distant sea start beyond an indoor basin, along the shore normal. */
  horizonOffset?: number;
  /** Limit the far sea to the authored coast when inland terrain lies below it. */
  horizonMode?: "surround" | "shoreline";
  /** Local XZ extrusion for a continuous ocean along a wide concave shoreline. */
  ribbonDirection?: [number, number];
  /** Detail interval projected onto ribbonDirection in local XZ coordinates. */
  ribbonFocus?: [number, number];
  /** Outside that interval the rows drift apart: never further than this, in metres. (A sea with waves all along the course.) */
  ribbonStep?: number;
  /** Optional playable water extent in world XZ: minX, minZ, maxX, maxZ. */
  swimBounds?: [number, number, number, number];
  /** Version 2 uses the editor's world Three positions and positive-Y yaw. */
  geometryVersion?: 2;
  /** Nominal shoreline midpoint and sea level. */
  p: [number, number, number];
  length: number;
  yaw?: number;
  /** -1 = left of travel, +1 = right of travel. */
  seaward: -1 | 1;
  width: number;
  overlap?: number;
  longitudinalSegments?: number;
  lateralSegments?: number;
  sourceCoordinates?: "unity" | "three";
  /** Local Three-space shoreline positions and outward XZ normals. */
  shore?: [number, number, number, number][];
  extendTails?: boolean;
  /** [x0, x1, before, after]: a sea with waves `before` times as high seen from world X up to x0, and `after` times from x1 on. */
  swell?: [number, number, number, number];
}

export interface CustomUnitySandData {
  p: [number, number, number];
  s: [number, number, number];
  yaw?: number;
}

/** Stable hub order and local feet positions for the editor's world-map knots. */
export function worldMapComponentPoints(): NonNullable<CustomComponent["pts"]> {
  return CAMPAIGN_MAP_HUBS.map(({ mapPosition: [x, y, z] }) => [x, z, 0, y]);
}

// the full ancestor chain of group ids for a component (innermost first)
const GROUP_INDEX = new WeakMap<
  CustomLevelData,
  { source: CustomGroup[] | undefined; length: number; map: Map<number, CustomGroup> }
>();
function groupIndex(data: CustomLevelData): Map<number, CustomGroup> {
  const source = data.groups;
  const cached = GROUP_INDEX.get(data);
  if (cached && cached.source === source && cached.length === (source?.length ?? 0))
    return cached.map;
  const map = new Map((source ?? []).map((group) => [group.id, group]));
  GROUP_INDEX.set(data, { source, length: source?.length ?? 0, map });
  return map;
}

export function groupChainOf(
  c: CustomComponent,
  data: CustomLevelData,
): number[] {
  const chain: number[] = [];
  const groups = groupIndex(data);
  let id = c.grp;
  while (id !== undefined) {
    if (chain.includes(id)) break;
    chain.push(id);
    id = groups.get(id)?.parent;
  }
  return chain;
}

function gameplayGroupChainOf(
  c: CustomComponent,
  data: CustomLevelData,
): number[] {
  const groups = groupIndex(data);
  return groupChainOf(c, data).filter((id) => !groups.get(id)?.editorOnly);
}

// Where a finish gate lands when a level never had one: the deck of the
// furthest down-course (-z) platform — guaranteed solid ground. Falls back
// to just past spawn on a level with no platforms at all.
function defaultGateFor(d: CustomLevelData): CustomComponent {
  let best: CustomComponent | null = null;
  for (const c of d.components) {
    if (c.t !== "platform") continue;
    if (!best || c.p[2] < best.p[2]) best = c;
  }
  if (!best)
    return {
      t: "gate",
      p: [d.spawn[0], Math.max(d.spawn[1] - 1, 0), d.spawn[2] - 12],
    };
  const top = best.p[1] + (best.s?.[1] ?? 1) / 2;
  // box decks: near the far (-z) edge; drawn blobs: their anchor point
  const gz = best.pts ? best.p[2] : best.p[2] - (best.s?.[2] ?? 8) / 2 + 2.5;
  return {
    t: "gate",
    p: [+best.p[0].toFixed(2), +top.toFixed(2), +gz.toFixed(2)],
  };
}

// LEGACY MIGRATION + structural normalization. This is idempotent: opening an
// already-current level cannot keep rewriting it, while old organizational
// metadata remains visible in the modern group outliner.
// Old editor saves still need their stacks, bridges and completion counts.
function migrateRetiredCrate(c: CustomComponent): void {
  if (c.t !== 'crate') return;
  const kind: string | undefined = c.kind;
  if (kind === 'mask' || kind === 'mystery')
    c.kind = 'wood';
}

const REMOVED_FOES = ['car','charger','hopper','floater','diver','pouncer','shade','keeper','hunter','leaper','burrower','pursuer','heavy','ram','clamps'];
const RENAMED_FOES = new Map<string,EnemyKind>([['moa','striker'],['snapper','guard'],['ironback','stompOnly']]);

export function migrateCustomLevel(d: CustomLevelData, { crateLayout = true } = {}): CustomLevelData {
  migrateDrownedCamera(d);
  // Bonus attempts restart from the entrance; saved rooms cannot add checkpoints.
  if (d.hudMode === 'bonus')
    d.components = d.components.filter(component => component.t !== 'checkpoint');
  // Keep old saves loadable without spawning a replacement at a deleted post.
  d.components = d.components.filter(c => {
    if ((c.t as string) === 'angryball') return false;
    if (c.t !== 'enemy') return true;
    if (c.tex === 'tribal-weave') delete c.tex;
    if (c.foe && RENAMED_FOES.has(c.foe)) c.foe = RENAMED_FOES.get(c.foe);
    return !REMOVED_FOES.includes(c.foe ?? '');
  });
  // Retire pig actors from old editor/offline saves without discarding their levels.
  d.components = d.components.filter(c => c.t !== "enemy" || c.kookRole === undefined);
  // Old courtyard visuals carried no collision. The separate ride hulls stay editable.
  d.components = d.components.filter(c => (c.dkind as string | undefined) !== 'meshycourtyard');
  // Ghost Train scenery goes; its cart, axe and enemy skins revert to the stock pieces.
  d.components = d.components.filter(c => c.t !== 'decor' || !RETIRED_GHOST_KINDS.has(c.dkind as string));
  d.components = d.components.filter(c => c.t !== 'decor' || !RETIRED_WAREHOUSE_KINDS.has(c.dkind as string));
  for (const c of d.components) {
    if (c.dkind === undefined || !RETIRED_GHOST_KINDS.has(c.dkind as string)) continue;
    delete c.dkind;
    if (c.t === 'enemy') { delete c.s; delete c.vr; }
  }
  // Substitute stock materials for retired textures in editor copies.
  if (d.components.some(c => c.tex !== undefined && (RETIRED_ROOM_PICTURES.has(c.tex) || RETIRED_SURFACES.has(c.tex)))) {
    d.components = d.components.filter(c => c.tex === undefined || !RETIRED_ROOM_PICTURES.has(c.tex));
    for (const c of d.components) {
      const stock = c.tex === undefined ? undefined : RETIRED_SURFACES.get(c.tex);
      if (stock) c.tex = stock;
    }
  }
  const ocean = d.ocean;
  if (ocean && ocean.geometryVersion !== 2) {
    // The first ocean format used clockwise yaw for straight coasts and
    // reflected the complete world Z coordinate of authored Unity curves.
    // Preserve their rendered positions once, then use the editor's ordinary
    // Three-space transforms for every subsequent move and shape conversion.
    if (ocean.shore && ocean.sourceCoordinates === "unity") {
      ocean.p[2] = -ocean.p[2] || 0;
      ocean.shore = ocean.shore.map(([x, z, nx, nz]) => [x, -z || 0, nx, -nz || 0]);
      if (ocean.yaw !== undefined) ocean.yaw = -ocean.yaw || 0;
    } else if (!ocean.shore && ocean.yaw !== undefined) ocean.yaw = -ocean.yaw || 0;
    ocean.geometryVersion = 2;
  }
  d.components = d.components.map((c) => {
    migrateRetiredCrate(c);
    delete c.trafficRoad;
    if (c.t === 'worldmap' && c.pts) c.pts = migrateCampaignMapPoints(c.pts) as typeof c.pts;
    if(isStandingWater(c))c.materialStyle='water';
    if(c.t==='worldmap'&&c.pts&&c.pts.length>=15&&c.pts.length<=CAMPAIGN_MAP_HUBS.length){
      // Move only an untouched old map's optional Deadwater branch to Coastal.
      // Keep the retired Island Hopper slot and every deliberately edited knot.
      const defaults=worldMapComponentPoints();
      const previous=defaults.slice(0,c.pts.length).map(p=>[...p]);
      previous[13]=[86,4,0,6];previous[14]=[109,4,0,12];
      if(c.pts.every((p,i)=>p.length===4&&p.every((v,j)=>v===previous[i][j])))return {...c,pts:defaults};
    }
    if(c.t==='worldmap'&&c.pts&&c.pts.length>=14&&c.pts.length<CAMPAIGN_MAP_HUBS.length){
      const defaults=worldMapComponentPoints();
      if(c.pts.every((p,i)=>p.length===4&&p.every((v,j)=>v===defaults[i][j])))return {...c,pts:defaults};
    }
    if (c.t === "worldmap" && c.pts && (c.pts.length === 12 || c.pts.length === 13)) {
      // Blockworks moved before the Island 2 finale. Its append-only identity
      // is unchanged; untouched captures adopt the route, custom knots stay put.
      const defaults = worldMapComponentPoints();
      const previousDefaults = defaults.slice(0, c.pts.length).map(p => [...p]);
      previousDefaults[8] = [104, 14, 0, 3.1];
      previousDefaults[9] = [-71, -1, 0, 11];
      // Also recognize the earlier Nightworks/Slipstream slot exchange.
      const previousNightworksOrder = previousDefaults.map(p => [...p]);
      [previousNightworksOrder[3], previousNightworksOrder[4]] = [previousNightworksOrder[4], previousNightworksOrder[3]];
      const swappedDefaults = defaults.slice(0, c.pts.length).map(p => [...p]);
      [swappedDefaults[3], swappedDefaults[4]] = [swappedDefaults[4], swappedDefaults[3]];
      if ([previousDefaults, previousNightworksOrder, swappedDefaults].some(prior =>
        c.pts!.every((p, i) => p.length === 4 && p.every((v, j) => v === prior[i][j]))))
        return { ...c, pts: defaults };
    }
    if(c.t==='worldmap'&&c.pts?.length===11) {
      const prior=[[-63,18,0,1.35],[-44,18,0,1.75],[-26,18,0,2.1],[-44,-3,0,2.55],[-9,18,0,2.85],[23,16,0,1.35],[42,14,0,1.75],[61,14,0,2.4],[79,14,0,3.1],[-26,-3,0,2.85],[42,26,0,2.3]];
      if(c.pts.every((p,i)=>p.length===4&&p.every((v,j)=>v===prior[i][j])))return {...c,pts:worldMapComponentPoints()};
    }
    if (c.t === "worldmap" && c.pts?.length === 11) {
      const defaults = worldMapComponentPoints();
      const previousDefaults = defaults.slice(0, 11).map(p => [...p]);
      previousDefaults[8] = [104, 14, 0, 3.1];
      previousDefaults[9] = [-71, -1, 0, 11];
      previousDefaults[4][0] = -31; // Nightworks' old island-end slot becomes the cup.
      if (c.pts.every((p,i) => p.length === 4 && p.every((v,j) => v === previousDefaults[i][j])))
        return {...c,pts:defaults};
      const points = c.pts.map(p => [...p] as typeof p);
      const added = [...worldMapComponentPoints()[11]] as typeof points[number];
      while (points.some(p => Math.hypot(p[0]-added[0],p[1]-added[1]) < 10)) added[1] += 12;
      return {...c,pts:[...points,added]};
    }
    if (c.t === "worldmap" && c.pts?.length === 9) {
      // Pre-branch map files keep the first nine stable hub identities.
      const oldDefaults = [[-45,27,0,1.35],[-30,18,0,1.75],[-14,28,0,3.1],[-13,7,0,2.55],
        [-29,-3,0,5.25],[13,2,0,1.35],[27,16,0,1.75],[46,5,0,3.05],[32,-13,0,5.1]];
      const unchanged = c.pts.every((point,i) => point.length === 4 && point.every((value,j) => value === oldDefaults[i][j]));
      const defaults = worldMapComponentPoints();
      if (unchanged) return { ...c, pts: defaults };
      const points = [...c.pts];
      for (const point of defaults.slice(9)) {
        // A custom old hub may already occupy the new default spot. Preserve
        // it and place only the newly added hub in the next clear slot.
        while (points.some(other => Math.hypot(point[0]-other[0], point[1]-other[1], (point[3]??0)-(other[3]??0)) < 0.05)) point[1] += 4;
        points.push(point);
      }
      return { ...c, pts: points };
    }
    if (c.t === "outline")
      return {
        ...c,
        t: "crate" as const,
        kind: "wood" as const,
        outline: true,
      };
    // ONE VERT COMPONENT. The old 'pipe' was a straight axis-aligned halfpipe,
    // which is exactly what a straight 90° 'vertramp' half is — and the build
    // still puts it on the same analytic backing, so nothing about the ride
    // changes. Old saves fold into the new part on load.
    if (c.t === "pipe") {
      const { axis, ...rest } = c;
      return {
        ...rest,
        t: "vertramp" as const,
        vkind: "half" as const,
        yaw: axis === "x" ? 90 : (c.yaw ?? 0),
      };
    }
    return c;
  });
  // The map owns hub behavior. Removing it restores the ordinary playable
  // level contract instead of leaving an invisible hub with no finish gate.
  if (d.components.some(component => component.t === "worldmap")) d.hudMode = "hub";
  else if (d.hudMode === "hub") delete d.hudMode;
  // A historical Test Course section move translated the rendered enemy
  // groups by -22m but left their reset baseY scalars behind. The next editor
  // capture baked those stale heights into the shared JSON. Two older calls
  // also passed (deckY, z) in the opposite order. Exact-signature migration
  // heals the published pack and already-cached browser copies idempotently.
  if (d.name === "Test Course") {
    const fixes = new Map<string, [number, number, number]>([
      ["0,-252,4", [0, -8.69, -252]],
      ["0,-556,5", [0, -13, -556]],
      ["0,0.5,-1150", [0, -21.5, -1150]],
      ["0,0,-1180", [0, -22, -1180]],
      ["0,3,-1293", [0, -19, -1293]],
      ["0,6,-1365", [0, -16, -1365]],
      ["0,9,-1527", [0, -13, -1527]],
      ["0,3,-1605", [0, -19, -1605]],
      ["109,6,-1720", [109, -16, -1720]],
      ["152,-4,-1847", [152, -26, -1847]],
      ["152,-4,-1963.5", [152, -26, -1963.5]],
      ["152,-4,-1972.5", [152, -26, -1972.5]],
      ["152,-4,-1961.5", [152, -26, -1961.5]],
      ["152,-4,-1967.5", [152, -26, -1967.5]],
      ["152,-4,-1973.5", [152, -26, -1973.5]],
      ["157.75,-4,-2002", [157.75, -26, -2002]],
      ["146.25,-4,-2017", [146.25, -26, -2017]],
      ["152,-4,-2255", [152, -26, -2255]],
      ["152,-4,-2270", [152, -26, -2270]],
    ]);
    for (const component of d.components) {
      if (component.t !== "enemy") continue;
      const fixed = fixes.get(component.p.join(","));
      if (fixed) component.p = [...fixed];
    }
  }
  // These two Flats slabs were deliberately authored with grindEdges=false.
  // Old capture had no schema field for that exception, so preserve it when
  // adopting the new default-on systemic edge behavior.
  if (d.name === "Flats & Pipes") {
    for (const component of d.components) {
      if (component.t !== "platform" || component.edgeGrinding !== undefined)
        continue;
      const key = component.p.join(",");
      if (key === "0,89.5,-75" || key === "0,89.5,-340")
        component.edgeGrinding = false;
    }
  }
  for (const component of d.components) {
    if (
      component.t === "woodpath" &&
      component.pts &&
      component.widths
    )
      component.widths = component.pts.map(
        (_, index) => component.widths![index] ?? component.w ?? 6,
      );
  }
  if (!d.groups) d.groups = [];
  if (d.layers && d.layers.length > 0) {
    const used = new Set(d.groups.map((group) => group.id));
    const groups = new Map(d.groups.map((group) => [group.id, group]));
    const layerGroups = new Map<
      number,
      { groupId: number; locked: boolean }
    >();
    let next = Math.max(0, ...used) + 1;
    for (const layer of d.layers) {
      // Sparse legacy ids near the format ceiling must not create an
      // out-of-range id (or lose integer precision during a later migration).
      if (next > 1_000_000) next = 1;
      while (used.has(next)) next++;
      const groupId = next++;
      used.add(groupId);
      const group = { id: groupId, nm: layer.name, editorOnly: true };
      d.groups.push(group);
      groups.set(groupId, group);
      layerGroups.set(layer.id, { groupId, locked: layer.locked === true });
    }
    for (const component of d.components) {
      const layer =
        component.layer === undefined
          ? undefined
          : layerGroups.get(component.layer);
      if (!layer) {
        delete component.layer;
        continue;
      }
      if (layer.locked) component.lk = true;
      if (component.grp === undefined) component.grp = layer.groupId;
      else {
        // Preserve an existing nested group by hanging its root beneath the
        // migrated layer, rather than flattening either organization.
        const seen = new Set<number>();
        let current = groups.get(component.grp);
        while (current?.parent !== undefined && !seen.has(current.parent)) {
          seen.add(current.id);
          const parent = groups.get(current.parent);
          if (!parent) break;
          current = parent;
        }
        if (
          current &&
          current.id !== layer.groupId &&
          current.parent === undefined
        )
          current.parent = layer.groupId;
      }
      delete component.layer;
    }
    delete d.layers;
  }

  // Keep the first declaration of each finite integer id, preserve order and
  // names, drop dangling parents, then cut every cycle at the edge that closes
  // it. Components pointing nowhere become loose rows instead of vanishing.
  const groupIds = new Set<number>();
  d.groups = d.groups.filter(
    (group) =>
      Number.isInteger(group.id) &&
      !groupIds.has(group.id) &&
      (groupIds.add(group.id), true),
  );
  const groupById = new Map(d.groups.map((group) => [group.id, group]));
  for (const group of d.groups)
    if (
      group.parent !== undefined &&
      (group.parent === group.id || !groupById.has(group.parent))
    )
      delete group.parent;
  for (const start of d.groups) {
    const visited = new Set<number>([start.id]);
    let current = start;
    while (current.parent !== undefined) {
      if (visited.has(current.parent)) {
        delete current.parent;
        break;
      }
      visited.add(current.parent);
      const parent = groupById.get(current.parent);
      if (!parent) break;
      current = parent;
    }
  }
  for (const component of d.components)
    if (component.grp !== undefined && !groupById.has(component.grp))
      delete component.grp;
  // TIME TRIAL PARADIGM: every level carries a finish gate the same way it
  // carries a spawn point — without one a run could never end. Saves from
  // before gates existed get one on their furthest down-course deck (move it
  // wherever afterwards); duplicate gates collapse to the last one placed.
  const lastGate = d.components.map((c) => c.t).lastIndexOf("gate");
  if (lastGate === -1 && d.hudMode !== "hub" && !d.skatepark) d.components.push(defaultGateFor(d));
  else
    d.components = d.components.filter(
      (c, i) => c.t !== "gate" || i === lastGate,
    );
  // Ordinary courses gain a trial stopwatch. Secret combo challenges require
  // an explicitly authored activator; migration must never invent one.
  // Old editor snapshots contain the former compulsory plus: retire it unless
  // the author has explicitly opted this level into a secret challenge.
  if (d.secretComboGem !== true)
    d.components = d.components.filter(component => component.t !== "comboorb");
  if (d.hudMode !== "bonus" && d.hudMode !== "hub" && !d.skatepark) {
    const sideSpawn = d.components.some(c => c.t === "zone" && (c.dir === "E" || c.dir === "W") && c.s &&
      Math.abs(d.spawn[0] - c.p[0]) <= c.s[0] / 2 && Math.abs(d.spawn[2] - c.p[2]) <= c.s[2] / 2);
    for (const t of ["clock", "comboorb"] as const) {
      const last = d.components.map((c) => c.t).lastIndexOf(t);
      if (last === -1 && t === "clock")
        d.components.push({
          t,
          p: [d.spawn[0] + 2, d.spawn[1], d.spawn[2] - (sideSpawn ? 0 : 5)],
        });
      else d.components = d.components.filter((c, i) => c.t !== t || i === last);
    }
  } else {
    d.components = d.components.filter((component) =>
      component.t !== "clock" && component.t !== "comboorb");
  }
  const lastCrystal = d.components.map((component) => component.t).lastIndexOf("crystal");
  if (lastCrystal >= 0 && !d.crystalTrials)
    d.components = d.components.filter(
      (component, index) => component.t !== "crystal" || index === lastCrystal,
    );
  if (crateLayout) migrateCrateLayout(d);
  return d;
}

export function starterCustomLevel(): CustomLevelData {
  return {
    v: 1,
    name: "My Level",
    spawn: [0, 0.6, 20],
    killY: -12,
    components: [
      { t: "platform", p: [0, 0, 12], s: [26, 1, 32] }, // home deck
      { t: "platform", p: [0, 0, -18], s: [26, 1, 20] }, // across the first pit
      { t: "rail", p: [6, 1.0, -2], len: 16, yaw: 0 },
      {
        t: "vertramp",
        p: [-24, -0.5, -8],
        len: 36,
        w: 3,
        rise: 6,
        vkind: "half",
      },
      { t: "crate", p: [-4, 0.5, 4], kind: "wood" },
      { t: "crate", p: [-4, 0.5, 0], kind: "bouncy" },
      { t: "wumpa", p: [0, 1.2, 4] },
      { t: "wumpa", p: [0, 1.2, 0] },
      { t: "wumpa", p: [0, 1.2, -4] },
      { t: "enemy", p: [4, 0.5, -20], range: 5, speed: 3 },
      { t: "crystal", p: [0, 0.5, -24] },
      { t: "gate", p: [0, 0.5, -26] },
      { t: "clock", p: [2, 0.6, 15] },
    ],
  };
}

// The four corners of a w×d rectangle spun by yaw degrees (relative offsets)
// — matches mesh.rotation.y = yaw applied to a BoxGeometry footprint.

// ---------------------------------------------------------------- vert ramp --
// Sweep a skatepark transition profile along a spine. This is the AUTHORED vert
// primitive: unlike the analytic Halfpipe (which is axis-aligned and owns its
// own ride physics), this is plain geometry that carries userData.vert, so it
// can follow any path and the tracked-wall physics handles it.
//
//   cross-section, lateral to the right:
//        y=R  ___                      lip (surface vertical)
//            /
//           |   quarter arc, radius R
//    y=0 ___|________                  flat half-width F
//         F      F+R
//
// phi runs 0 (flat, tangent horizontal) -> arc (the lip; 90 = surface vertical):
//   lateral = F + R*sin(phi)      y = R*(1 - cos(phi))
// so the concave side faces the flat — you ride INTO it, exactly like a real
// quarter pipe. 'half' mirrors it across the spine with the flat between.
//
// Four knobs turn that one profile into the whole skatepark vocabulary:
//   arc     how far round the transition goes. 90 = vertical lip; the bowls
//           use ~60, because a wall that goes past vertical is a dead end at
//           this game's speeds (you can never crest it).
//   deck    a flat platform past the lip plus a thin outer skirt to the floor.
//           THPS pool rules: roll over the lip un-popped and you land ON the
//           deck. A bare knife edge fails both ways — the short drop behind it
//           sits inside the ground-snap window, so cresting glues you down the
//           outside instead of letting you ride the deck.
//   closed  loop the spine, so a rounded-rect or circular path becomes a pool.
//   roll    per-sample bank about the spine tangent. Zero for park transitions;
//           the slide ribbons lean on it hard (a corkscrew is just roll).
export interface VertRampNode {
  x: number;
  y: number;
  z: number;
  roll?: number; // radians, banked about the spine tangent
}
export interface VertRampOpts {
  smoothNormals?: boolean; // analytic profile/frame normals for a seamless contact ribbon
  /** Optional metric stone projection, including arc distance up each bank. */
  uvTileMetres?: number;
  radius: number; // transition radius
  flatHalf: number; // half-width of the flat (a quarter's run-up, a half's trough)
  kind: "quarter" | "half";
  arcDeg?: number; // default 90
  deck?: number; // flat deck past the lip (0 = bare coping edge)
  closed?: boolean; // loop the spine end-to-end
  arcSteps?: number;
  lipRise?: number;
  outerBank?: number;
}
export interface VertRampResult {
  geometry: THREE.BufferGeometry;
  copings: THREE.Vector3[][]; // lip polylines (one per wall) — grindable
  lipY: number; // coping height above the spine
  lipLat: number; // coping distance from the spine, laterally
}

export interface VertRampFrame {
  rx: number; // lateral (across the profile)
  ry: number;
  rz: number;
  ux: number; // surface up
  uy: number;
  uz: number;
}

// Per-sample orthonormal frame along a spine. The tangent is TRUE 3D — a
// ribbon diving down a hillside stays perpendicular to its own slope, not to
// the ground plane — and `roll` spins the frame about that tangent.
export function vertRampFrames(
  P: readonly VertRampNode[],
  closed: boolean,
): VertRampFrame[] {
  const N = P.length;
  const wrap = (i: number): number =>
    closed ? ((i % N) + N) % N : THREE.MathUtils.clamp(i, 0, N - 1);
  return P.map((_, i) => {
    const a = P[wrap(i - 1)];
    const b = P[wrap(i + 1)];
    let tx = b.x - a.x;
    let ty = b.y - a.y;
    let tz = b.z - a.z;
    let tl = Math.hypot(tx, ty, tz);
    if (tl < 1e-6) {
      tx = 0;
      ty = 0;
      tz = 1;
      tl = 1;
    }
    tx /= tl;
    ty /= tl;
    tz /= tl;
    // lateral: the tangent's ground heading turned -90
    let rx = tz;
    let rz = -tx;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl;
    rz /= rl;
    // up = tangent x lateral (right-handed, so it points skyward on the flat)
    let ux = ty * rz;
    let uy = tz * rx - tx * rz;
    let uz = -ty * rx;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul;
    uy /= ul;
    uz /= ul;
    const th = P[i].roll ?? 0;
    if (th === 0) return { rx, ry: 0, rz, ux, uy, uz };
    // Rodrigues about the tangent: both axes are already perpendicular to it,
    // and tangent x lateral = up, so the rotation collapses to a 2D spin.
    const co = Math.cos(th);
    const si = Math.sin(th);
    return {
      rx: rx * co + ux * si,
      ry: uy * si,
      rz: rz * co + uz * si,
      ux: ux * co - rx * si,
      uy: uy * co,
      uz: uz * co - rz * si,
    };
  });
}

// A sampler over a finished spine: `frame(t, lat, h)` is the world point `lat`
// across the swept surface and `h` above it, at arc-length fraction t. This is
// the ONE source of truth a level uses to hang things on a swept part — edge
// rails, crates, fruit all sit exactly on the surface the mesh was built from.
export interface VertRampPath {
  spine: VertRampNode[];
  len: number;
  frame(t: number, lat: number, h: number): THREE.Vector3;
}
export function vertRampPath(
  spine: VertRampNode[],
  closed = false,
): VertRampPath {
  const F = vertRampFrames(spine, closed);
  const s: number[] = [0];
  for (let i = 1; i < spine.length; i++) {
    s.push(
      s[i - 1] +
        Math.hypot(
          spine[i].x - spine[i - 1].x,
          spine[i].y - spine[i - 1].y,
          spine[i].z - spine[i - 1].z,
        ),
    );
  }
  const len = s[s.length - 1] || 1;
  return {
    spine,
    len,
    frame(t: number, lat: number, h: number): THREE.Vector3 {
      const target = THREE.MathUtils.clamp(t, 0, 1) * len;
      let i = 0;
      while (i < s.length - 2 && s[i + 1] < target) i++;
      const span = s[i + 1] - s[i];
      const u = span > 1e-6 ? (target - s[i]) / span : 0;
      const a = spine[i];
      const b = spine[i + 1];
      const fa = F[i];
      const fb = F[i + 1];
      const L = (p: number, q: number): number => p + (q - p) * u;
      return new THREE.Vector3(
        L(a.x, b.x) + L(fa.rx, fb.rx) * lat + L(fa.ux, fb.ux) * h,
        L(a.y, b.y) + L(fa.ry, fb.ry) * lat + L(fa.uy, fb.uy) * h,
        L(a.z, b.z) + L(fa.rz, fb.rz) * lat + L(fa.uz, fb.uz) * h,
      );
    },
  };
}
export function buildVertRampGeometry(
  spine: readonly VertRampNode[],
  o: VertRampOpts,
): VertRampResult {
  const { radius, flatHalf, kind } = o;
  const arcSteps = o.arcSteps ?? 8;
  const deck = Math.max(0, o.deck ?? 0);
  const closed = o.closed === true && spine.length > 2;
  const arcRad = THREE.MathUtils.degToRad(
    THREE.MathUtils.clamp(o.arcDeg ?? 90, 5, 90),
  );
  const lipLat = flatHalf + radius * Math.sin(arcRad);
  const arcY = radius * (1 - Math.cos(arcRad));
  const lipRise = Math.max(0, Math.min(8, o.lipRise ?? 0));
  const outerBank = Math.max(0, Math.min(40, o.outerBank ?? 0));
  const lipY = arcY + lipRise;

  // Half the cross-section, centre outward: transition arc, then deck + skirt.
  const half: { lat: number; y: number }[] = [];
  for (let j = 0; j <= arcSteps; j++) {
    const phi = (j / arcSteps) * arcRad;
    half.push({
      lat: flatHalf + radius * Math.sin(phi),
      y: radius * (1 - Math.cos(phi)),
    });
  }
  if (lipRise > 0) half.push({ lat: lipLat, y: lipY });
  const lipK = half.length - 1; // the coping, within `half`
  if (outerBank > 0) {
    if (deck > 0) half.push({ lat: lipLat + deck, y: lipY });
    // A raised bowl can be entered from every outside approach. Keeping the
    // return bank in the same profile removes overlapping backs and seams.
    half.push({ lat: lipLat + deck + outerBank, y: 0 });
  } else if (deck > 0) {
    half.push({ lat: lipLat + deck, y: lipY }); // deck out to its edge
    half.push({ lat: lipLat + deck + 0.1, y: lipY }); // knife the edge
    half.push({ lat: lipLat + deck + 0.1, y: 0 }); // skirt down to the floor
  }
  let prof: { lat: number; y: number }[];
  let copK: number[]; // profile indices that are copings
  if (kind === "half") {
    const left = half.map((p) => ({ lat: -p.lat, y: p.y })).reverse();
    prof = [...left, ...half];
    copK = [left.length - 1 - lipK, left.length + lipK];
  } else {
    prof = [{ lat: 0, y: 0 }, ...half]; // flat run-up from the spine out
    copK = [1 + lipK];
  }

  const P = spine;
  const N = P.length;
  const wrap = (i: number): number =>
    closed ? ((i % N) + N) % N : THREE.MathUtils.clamp(i, 0, N - 1);
  const frames = vertRampFrames(P, closed);
  const world = (i: number, k: number): THREE.Vector3 => {
    const f = frames[i];
    const lat = prof[k].lat;
    const h = prof[k].y;
    return new THREE.Vector3(
      P[i].x + f.rx * lat + f.ux * h,
      P[i].y + f.ry * lat + f.uy * h,
      P[i].z + f.rz * lat + f.uz * h,
    );
  };

  const pos: number[] = [];
  const uv: number[] = [], smoothNormals:number[]=[];
  const surfaceNormal=(i:number,k:number):number[]=>{
    const f=frames[i],lat=prof[k].lat;
    const phi=Math.asin(Math.min(1,Math.max(0,Math.abs(lat)-flatHalf)/radius));
    const co=Math.cos(phi),si=-Math.sign(lat)*Math.sin(phi);
    return [f.ux*co+f.rx*si,f.uy*co+f.ry*si,f.uz*co+f.rz*si];
  };
  const profileArc=[0];for(let k=1;k<prof.length;k++)profileArc.push(profileArc[k-1]+Math.hypot(prof[k].lat-prof[k-1].lat,prof[k].y-prof[k-1].y));
  // arc length along the spine, so a repeating texture doesn't stretch on bends
  let s = 0;
  const sAt: number[] = [0];
  for (let i = 1; i < N; i++) {
    s += Math.hypot(
      P[i].x - P[i - 1].x,
      P[i].y - P[i - 1].y,
      P[i].z - P[i - 1].z,
    );
    sAt.push(s);
  }
  const segs = closed ? N : N - 1;
  for (let i = 0; i < segs; i++) {
    const j = wrap(i + 1);
    const s0 = sAt[i];
    const s1 = j === 0 ? s + 1 : sAt[j];
    for (let k = 0; k < prof.length - 1; k++) {
      const a = world(i, k);
      const b = world(i, k + 1);
      const c = world(j, k + 1);
      const d = world(j, k);
      // two triangles, wound so the normal faces the concave (rideable) side
      pos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
      pos.push(a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z);
      if(o.smoothNormals)smoothNormals.push(...surfaceNormal(i,k),...surfaceNormal(j,k+1),...surfaceNormal(i,k+1),
        ...surfaceNormal(i,k),...surfaceNormal(j,k),...surfaceNormal(j,k+1));
      const u0 = prof[k].lat / 6;
      const u1 = prof[k + 1].lat / 6;
      const v0 = s0 / 6;
      const v1 = s1 / 6;
      if(o.uvTileMetres){
        const tile=o.uvTileMetres,a=profileArc[k]/tile,b=profileArc[k+1]/tile;
        uv.push(s0/tile,a,s1/tile,b,s0/tile,b,s0/tile,a,s1/tile,a,s1/tile,b);
      }else{
        uv.push(u0, v0, u1, v1, u1, v0);
        uv.push(u0, v0, u0, v1, u1, v1);
      }
    }
  }
  const copings = copK.map((k) => {
    const line: THREE.Vector3[] = [];
    for (let i = 0; i < N; i++) line.push(world(i, k));
    if (closed) line.push(world(0, k));
    return line;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  if(o.smoothNormals)geometry.setAttribute("normal",new THREE.Float32BufferAttribute(smoothNormals,3));
  else geometry.computeVertexNormals();
  return { geometry, copings, lipY, lipLat };
}

// The dense world-space spine a vertramp sweeps along, built from its editor
// nodes. Nodes are the rail convention — [x, z, cornerRadius, yOffset, bankDeg]
// relative to p — turned by `yaw` like every other component's footprint. Two
// path modes: 'corner' fillets the bends (parks want straight runs and crisp
// corners), 'spline' runs one Catmull-Rom through the lot (a slide is a single
// flowing curve). Bank comes from the per-node value plus an optional automatic
// lean into the turn, and is interpolated so the roll never steps.
export function vertRampSpine(c: CustomComponent): VertRampNode[] {
  const yaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
  const cs = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const place = (
    x: number,
    y: number,
    z: number,
    roll: number,
  ): VertRampNode => ({
    x: c.p[0] + x * cs + z * sn,
    y: c.p[1] + y,
    z: c.p[2] - x * sn + z * cs,
    roll,
  });
  // node list: explicit path, or the two ends of a straight run along +Z
  let nodes: number[][];
  if (c.pts && c.pts.length >= 2) {
    nodes = c.pts.map((q) => [...q]);
  } else {
    const len = c.len ?? 30;
    nodes = [
      [0, -len / 2],
      [0, len / 2],
    ];
  }
  const closed = c.closed === true && nodes.length > 2;
  const roll = nodes.map((q) => THREE.MathUtils.degToRad(q[4] ?? 0));
  const out: VertRampNode[] = [];

  if (c.curve === "spline") {
    const N = nodes.length;
    const pts3 = nodes.map((q) => new THREE.Vector3(q[0], q[3] ?? 0, q[1]));
    const cv = new THREE.CatmullRomCurve3(pts3, closed, "centripetal", 0.5);
    const steps = Math.max(8, Math.round(cv.getLength() / 1.6));
    const span = closed ? N : N - 1;
    for (let i = 0; i <= steps; i++) {
      if (closed && i === steps) break; // the loop closes itself
      const u = i / steps;
      const p = cv.getPointAt(u);
      // getUtoTmapping undoes the arc-length reparametrisation, so the node
      // index (and its bank) tracks the SAME point the position came from
      const t = cv.getUtoTmapping(u, 0); // 0 is falsy inside, so `u` still drives it
      const f = t * span;
      const k = Math.min(span - 1, Math.floor(f));
      const r = THREE.MathUtils.lerp(roll[k % N], roll[(k + 1) % N], f - k);
      out.push(place(p.x, p.y, p.z, r));
    }
  } else {
    const dense = roundCorners(nodes, closed);
    if (dense.length === 0) return [];
    // Bank anchors at the MIDDLE of each node's run of samples, then a straight
    // lerp between anchors — a filleted corner banks in and out of its turn
    // instead of snapping to the node's value the instant the fillet starts.
    const anchor: { at: number; roll: number }[] = [];
    for (let i = 0, run = 0; i <= dense.length; i++) {
      if (i === dense.length || dense[i].i !== dense[run].i) {
        anchor.push({ at: (run + i - 1) / 2, roll: roll[dense[run].i] ?? 0 });
        run = i;
      }
    }
    let a = 0;
    for (let i = 0; i < dense.length; i++) {
      while (a < anchor.length - 2 && anchor[a + 1].at < i) a++;
      const lo = anchor[a];
      const hi = anchor[Math.min(anchor.length - 1, a + 1)];
      const t =
        hi.at > lo.at
          ? THREE.MathUtils.clamp((i - lo.at) / (hi.at - lo.at), 0, 1)
          : 0;
      out.push(
        place(
          dense[i].x,
          dense[i].y,
          dense[i].z,
          THREE.MathUtils.lerp(lo.roll, hi.roll, t),
        ),
      );
    }
  }

  // AUTO LEAN: signed curvature of the finished spine, smoothed, added on top.
  // This is what makes a sweeping road feel like a road — the deck rolls into
  // the bend without anyone authoring a number for it.
  const gain = c.bank ?? 0;
  if (gain !== 0 && out.length > 2) {
    const n = out.length;
    const wrap = (i: number): number =>
      closed ? ((i % n) + n) % n : THREE.MathUtils.clamp(i, 0, n - 1);
    const auto = out.map((_, i) => {
      const a = out[wrap(i - 1)];
      const b = out[i];
      const d = out[wrap(i + 1)];
      const ax = b.x - a.x;
      const az = b.z - a.z;
      const bx = d.x - b.x;
      const bz = d.z - b.z;
      const la = Math.hypot(ax, az);
      const lb = Math.hypot(bx, bz);
      if (la < 1e-5 || lb < 1e-5) return 0;
      const turn = Math.atan2(ax * bz - az * bx, ax * bx + az * bz); // signed
      return THREE.MathUtils.clamp(
        (gain * turn) / ((la + lb) / 2),
        -0.28,
        0.28,
      );
    });
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < n; i++)
        auto[i] = (auto[wrap(i - 1)] + 2 * auto[i] + auto[wrap(i + 1)]) / 4;
    }
    for (let i = 0; i < n; i++) out[i].roll = (out[i].roll ?? 0) + auto[i];
  }
  return out;
}

export interface BendyWallResult {
  geometry: THREE.BufferGeometry;
  collision: THREE.Box3[];
  collisionSegments: number[];
  spine: VertRampNode[];
  length: number;
  closed: boolean;
  heights?: number[];
}

/**
 * Build one continuous wall prism along the same editor path convention as a
 * vert spine. Rendering is genuinely swept; collision is an overlapping chain
 * of hidden AABBs because the shared player collision vocabulary is Box3.
 */
export function buildBendyWallGeometry(c: CustomComponent): BendyWallResult {
  let inputPoints = c.pts?.map((point) => [...point] as typeof point);
  if (c.closed === true && inputPoints && inputPoints.length > 2) {
    const first = inputPoints[0];
    const last = inputPoints[inputPoints.length - 1];
    if (
      Math.hypot(
        last[0] - first[0],
        last[1] - first[1],
        0,
      ) < 1e-5
    )
      inputPoints.pop();
  }
  if (inputPoints) {
    const collapsed: typeof inputPoints = [];
    for (const point of inputPoints) {
      const previous = collapsed[collapsed.length - 1];
      if (previous && Math.hypot(point[0] - previous[0], point[1] - previous[1]) < 1e-5)
        collapsed[collapsed.length - 1] = point;
      else collapsed.push(point);
    }
    inputPoints = collapsed;
  }
  const distinct = new Set(
    (inputPoints ?? []).map(
      (point) => `${point[0].toFixed(5)}:${point[1].toFixed(5)}`,
    ),
  ).size;
  const closed = c.closed === true && (inputPoints?.length ?? 0) >= 3 && distinct >= 3;
  // Editor path knots are already in component/world XZ like woodpath. `yaw`
  // remains useful only for the sparse straight fallback.
  const source = vertRampSpine({
    ...c,
    pts: inputPoints,
    closed,
    yaw: inputPoints && inputPoints.length >= 2 ? 0 : c.yaw,
  });
  const spine = source.filter(
    (node, index) =>
      index === 0 ||
      Math.hypot(node.x - source[index - 1].x, node.z - source[index - 1].z) > 1e-5,
  );
  if (spine.length < 2) {
    const x = c.p[0];
    const y = c.p[1];
    const z = c.p[2];
    spine.splice(
      0,
      spine.length,
      { x, y, z: z - 0.5 },
      { x, y, z: z + 0.5 },
    );
  }
  const thickness = Math.max(0.1, c.w ?? 1.2);
  const visualHeight = Math.max(0.2, c.rise ?? c.s?.[1] ?? 5);
  const collisionHeight = Math.max(0.2, c.collisionHeight ?? visualHeight);
  const heights = c.wallHeights && spine.length === 2 ? [...c.wallHeights] : undefined;
  const wrap = (index: number): number =>
    closed
      ? ((index % spine.length) + spine.length) % spine.length
      : THREE.MathUtils.clamp(index, 0, spine.length - 1);
  const segmentRight = (a: VertRampNode, b: VertRampNode): THREE.Vector2 => {
    const tx = b.x - a.x;
    const tz = b.z - a.z;
    const length = Math.hypot(tx, tz) || 1;
    return new THREE.Vector2(tz / length, -tx / length);
  };
  const rightAt = (index: number): THREE.Vector2 => {
    if (!closed && index === 0) return segmentRight(spine[0], spine[1]);
    if (!closed && index === spine.length - 1)
      return segmentRight(spine[index - 1], spine[index]);
    const before = segmentRight(spine[wrap(index - 1)], spine[index]);
    const after = segmentRight(spine[index], spine[wrap(index + 1)]);
    const miter = before.add(after);
    if (miter.lengthSq() < 1e-8) return after;
    miter.normalize();
    // Bevel the join on the averaged normal. A mathematical miter reaches past
    // the constant-radius path collision at sharp corners (metres for a thick
    // enclosure); the bevel keeps rendered and playable reach identical.
    return miter;
  };
  interface WallSection {
    leftBottom: THREE.Vector3;
    leftTop: THREE.Vector3;
    rightBottom: THREE.Vector3;
    rightTop: THREE.Vector3;
    center: THREE.Vector3;
    right: THREE.Vector2;
    arc: number;
  }
  const sections: WallSection[] = [];
  let arc = 0;
  for (let index = 0; index < spine.length; index++) {
    const node = spine[index];
    const center = new THREE.Vector3(node.x, node.y, node.z);
    if (index > 0) arc += center.distanceTo(sections[index - 1].center);
    const right = rightAt(index);
    const hx = right.x * thickness * 0.5;
    const hz = right.y * thickness * 0.5;
    sections.push({
      leftBottom: new THREE.Vector3(node.x - hx, node.y, node.z - hz),
      leftTop: new THREE.Vector3(node.x - hx, node.y + (heights?.[index] ?? visualHeight), node.z - hz),
      rightBottom: new THREE.Vector3(node.x + hx, node.y, node.z + hz),
      rightTop: new THREE.Vector3(node.x + hx, node.y + (heights?.[index] ?? visualHeight), node.z + hz),
      center,
      right,
      arc,
    });
  }
  const closeLength = closed
    ? sections[sections.length - 1].center.distanceTo(sections[0].center)
    : 0;
  const totalLength = Math.max(0.001, arc + closeLength);
  const renderSections = [...sections];
  if (closed) {
    const first = sections[0];
    renderSections.push({
      leftBottom: first.leftBottom.clone(),
      leftTop: first.leftTop.clone(),
      rightBottom: first.rightBottom.clone(),
      rightTop: first.rightTop.clone(),
      center: first.center.clone(),
      right: first.right.clone(),
      arc: totalLength,
    });
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  type SectionKey = "leftBottom" | "leftTop" | "rightBottom" | "rightTop";
  const addStrip = (
    first: SectionKey,
    second: SectionKey,
    desiredNormal: (index: number) => THREE.Vector3,
    crossUv = 1,
  ): void => {
    const base = positions.length / 3;
    for (const section of renderSections) {
      for (const [v, key] of [
        [0, first],
        [1, second],
      ] as const) {
        const point = section[key];
        positions.push(point.x, point.y, point.z);
        uvs.push(section.arc / totalLength, v * crossUv);
      }
    }
    const ab = new THREE.Vector3();
    const ac = new THREE.Vector3();
    for (let index = 0; index < renderSections.length - 1; index++) {
      const a = base + index * 2;
      const d = a + 1;
      const b = a + 2;
      const cc = a + 3;
      const pa = new THREE.Vector3(
        positions[a * 3],
        positions[a * 3 + 1],
        positions[a * 3 + 2],
      );
      const pb = new THREE.Vector3(
        positions[b * 3],
        positions[b * 3 + 1],
        positions[b * 3 + 2],
      );
      const pc = new THREE.Vector3(
        positions[cc * 3],
        positions[cc * 3 + 1],
        positions[cc * 3 + 2],
      );
      const normal = ab.subVectors(pb, pa).cross(ac.subVectors(pc, pa));
      if (normal.dot(desiredNormal(index)) >= 0)
        indices.push(a, b, cc, a, cc, d);
      else indices.push(a, cc, b, a, d, cc);
    }
  };
  addStrip("leftBottom", "leftTop", (index) => {
    const right = renderSections[index].right;
    return new THREE.Vector3(-right.x, 0, -right.y);
  });
  addStrip("rightBottom", "rightTop", (index) => {
    const right = renderSections[index].right;
    return new THREE.Vector3(right.x, 0, right.y);
  });
  const thicknessUv = thickness / visualHeight;
  addStrip(
    "leftTop",
    "rightTop",
    () => new THREE.Vector3(0, 1, 0),
    thicknessUv,
  );
  addStrip(
    "leftBottom",
    "rightBottom",
    () => new THREE.Vector3(0, -1, 0),
    thicknessUv,
  );

  if (!closed) {
    const addCap = (section: WallSection, reverse: boolean): void => {
      const keys: SectionKey[] = reverse
        ? ["rightBottom", "leftBottom", "leftTop", "rightTop"]
        : ["leftBottom", "rightBottom", "rightTop", "leftTop"];
      const base = positions.length / 3;
      for (const [index, key] of keys.entries()) {
        const point = section[key];
        positions.push(point.x, point.y, point.z);
        uvs.push(
          index === 0 || index === 3 ? 0 : thickness / totalLength,
          index < 2 ? 0 : 1,
        );
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    addCap(sections[0], true);
    addCap(sections[sections.length - 1], false);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  const collision: THREE.Box3[] = [];
  const collisionSegments: number[] = [];
  if (c.solid !== false) {
    const segmentCount = closed ? spine.length : spine.length - 1;
    const TOP_INSET = 0.2;
    for (let index = 0; index < segmentCount; index++) {
      const sourceA = spine[index];
      const sourceB = spine[(index + 1) % spine.length];
      const fullDx = sourceB.x - sourceA.x;
      const fullDz = sourceB.z - sourceA.z;
      const horizontal = Math.hypot(fullDx, fullDz);
      // A cardinal straight can remain one exact Box3 however long it is. Any
      // diagonal/curved run is subdivided so its bounding rectangle never grows
      // into a broad invisible blocker beside the rendered strip.
      const heightA = heights?.[index] ?? collisionHeight;
      const heightB = heights?.[(index + 1) % spine.length] ?? collisionHeight;
      const verticalDelta = heights
        ? Math.max(Math.abs(sourceB.y - sourceA.y), Math.abs(sourceB.y + heightB - sourceA.y - heightA))
        : Math.abs(sourceB.y - sourceA.y);
      const cardinal = Math.abs(fullDx) < 1e-5 || Math.abs(fullDz) < 1e-5;
      const steps = cardinal && verticalDelta < 0.05
        ? 1
        : Math.max(1, Math.ceil(horizontal / 1.5), Math.ceil(verticalDelta / 0.6));
      for (let step = 0; step < steps; step++) {
        const t0 = step / steps;
        const t1 = (step + 1) / steps;
        const a = new THREE.Vector3(
          THREE.MathUtils.lerp(sourceA.x, sourceB.x, t0),
          THREE.MathUtils.lerp(sourceA.y, sourceB.y, t0),
          THREE.MathUtils.lerp(sourceA.z, sourceB.z, t0),
        );
        const b = new THREE.Vector3(
          THREE.MathUtils.lerp(sourceA.x, sourceB.x, t1),
          THREE.MathUtils.lerp(sourceA.y, sourceB.y, t1),
          THREE.MathUtils.lerp(sourceA.z, sourceB.z, t1),
        );
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const length = Math.hypot(dx, dz) || 1;
        const nx = -dz / length;
        const nz = dx / length;
        const minY = Math.min(a.y, b.y);
        const maxY = Math.max(
          minY + 0.05,
          heights
            ? Math.max(a.y + THREE.MathUtils.lerp(heightA, heightB, t0), b.y + THREE.MathUtils.lerp(heightA, heightB, t1)) - TOP_INSET
            : Math.max(a.y, b.y) + collisionHeight - TOP_INSET,
        );
        collision.push(
          new THREE.Box3().setFromCenterAndSize(
            new THREE.Vector3((a.x + b.x) / 2, (minY + maxY) / 2, (a.z + b.z) / 2),
            new THREE.Vector3(
              Math.abs(dx) + Math.abs(nx) * thickness + 0.08,
              maxY - minY,
              Math.abs(dz) + Math.abs(nz) * thickness + 0.08,
            ),
          ),
        );
        collisionSegments.push(index);
      }
    }
  }
  return { geometry, collision, collisionSegments, spine, length: totalLength, closed, heights };
}

// Fillet the corners of a polyline/polygon (Figma corner radius). Each
// vertex is [x, z, radius?, y?]; a radiused corner is replaced by a
// quadratic fillet trimmed to just under half of the shorter adjacent edge.
// The optional per-node HEIGHT rides the same bezier, so a rounded bend on
// a climbing rail rises smoothly through the turn. Returns dense points
// tagged with the source vertex index `i` (aux data can follow the tag).
// Open paths never round their endpoints. Consecutive near-duplicates are
// dropped (zero-length rail segments would blow up direction math).
// Ramer-Douglas-Peucker: drop points that sit within `eps` of the straight
// line between their neighbours. A hand-authored camera lane is sampled every
// few units, which is right for the maths and useless in the editor — a
// hundred draggable diamonds down one road. Simplifying keeps the curve and
// hands back a chain you can actually grab.
// How far a camera-lane node may drift from the straight line between its
// neighbours before capture keeps it. Kept TIGHT on purpose: a long chord
// across a curve is not the curve, and the steering follows the chain. Every
// value below was measured on a continuously curving course by rebuilding
// the level and comparing its steering vector against the hand-coded spine at all 170 sample points:
//   eps 0.5 ->  85 nodes, 0.7deg mean /  3.6deg worst  <- here
//   eps 1   ->  55 nodes, 1.6deg mean / 11.4deg worst
//   eps 2   ->  36 nodes, 3.0deg mean / 26.2deg worst  (visibly wrong mid-sweep)
// So the count is not freely compressible. Grouping the nodes is what makes
// them tolerable in the outliner — thinning past this bends the camera.
export const LANE_SIMPLIFY_EPS = 0.5;

/** The combo prize is the same gem cut, run through green glass. Shared so the
 *  HUD's copy of it can't drift from the one standing at the gate. */
export const COMBO_GEM_TINT = 0x46e882;

/**
 * Where a rider was on the camera lane last frame, in metres along the spine.
 * `s < 0` means "no history — take the global best and adopt it", which is
 * what a respawn or a level change wants. Keep one cursor per rider.
 */
export interface LaneCursor extends RailChoiceCursor {
  s: number;
}

/** Safe hub placement authored alongside a campaign gate, never by row index. */
export interface CampaignPortalReturnPose {
  position: THREE.Vector3;
  /** Unit world heading pointing out of the gate and into the Warp Room. */
  heading: THREE.Vector3;
}

const CAMPAIGN_PORTAL_RETURN_DOWN = new THREE.Vector3(0, -1, 0);

interface CampaignPortalRuntime {
  progressKey: string;
  targetId: string;
  gate: THREE.Group;
  localBox: THREE.Box3;
  /** Current world AABB retained for diagnostics/editor validation. */
  box: THREE.Box3;
  transformInitialized: boolean;
  worldMatrix: THREE.Matrix4;
  inverseWorldMatrix: THREE.Matrix4;
  swirl: Swirl;
  swirlLocalPosition: THREE.Vector3;
  swirlScale: number;
  returnObstacleFront: number;
}
export function newLaneCursor(): LaneCursor {
  return { s: -1 };
}
// How far along the spine the match may travel between queries for free. A
// rider covers under a metre per frame even at full tilt; the slack is for
// frames dropped to a level load or a pause.
// scratch for the per-frame translation of travelling rails and rope anchors
// (update runs every frame — allocating a Vector3 in there is garbage churn)
const MR_DELTA = new THREE.Vector3();
const SLOT_OUT = new THREE.Vector3(), SLOT_GAP = new THREE.Vector3();
const CROSSWISE_EDGE_DOT = Math.sin(Math.PI / 12); // within 15° of perpendicular in XZ
const LANE_FREE_TRAVEL = 40;
// What a bigger leap costs, per metre squared. For a loop 26m
// above a deck 188m away along the spine, (188-40)^2 * 0.25 is
// worth ~74m of distance, so the lower deck can never win — while a real
// relocation, which lands hundreds of metres from the cursor, still does.
const LANE_LEAP_COST = 0.25;

export function simplifyPath<T extends { x: number; y: number; z: number }>(
  pts: readonly T[],
  eps: number,
): T[] {
  if (pts.length <= 2) return pts.slice();
  const keep = new Array<boolean>(pts.length).fill(false);
  keep[0] = keep[pts.length - 1] = true;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    if (b - a < 2) continue;
    const ax = pts[a].x;
    const ay = pts[a].y;
    const az = pts[a].z;
    const dx = pts[b].x - ax;
    const dy = pts[b].y - ay;
    const dz = pts[b].z - az;
    const len = Math.hypot(dx, dy, dz);
    let worst = -1;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      // perpendicular distance to the chord in 3D (cross product / |chord|),
      // or to the point itself if the chord degenerates
      const vx = pts[i].x - ax;
      const vy = pts[i].y - ay;
      const vz = pts[i].z - az;
      const d =
        len < 1e-6
          ? Math.hypot(vx, vy, vz)
          : Math.hypot(
              vy * dz - vz * dy,
              vz * dx - vx * dz,
              vx * dy - vy * dx,
            ) / len;
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (worst > eps && at > 0) {
      keep[at] = true;
      stack.push([a, at], [at, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

export function rectCorners(
  w: number,
  d: number,
  yawDeg: number,
): [number, number][] {
  const r = (yawDeg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const base: [number, number][] = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [w / 2, d / 2],
    [-w / 2, d / 2],
  ];
  return base.map(
    ([x, z]) => [x * cos + z * sin, -x * sin + z * cos] as [number, number],
  );
}

// Even-odd point-in-polygon test (pts relative to the same origin as x/z).
export function pointInPoly(
  x: number,
  z: number,
  pts: [number, number][],
): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i];
    const [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi)
      inside = !inside;
  }
  return inside;
}

// ---- LEVEL REGISTRY -------------------------------------------------------
// Every level the menu offers is an entry here. Built-ins run a hand-coded
// builder chosen by their id; user levels carry `data` and build through the
// component pipeline — the same pipeline the editor writes, so anything in the
// list is directly editable. Ids are stable SLUGS, never list indices: adding
// or deleting a level can no longer silently re-point a saved best time, a
// replay, or a saved editor target at somebody else's course.
export interface LevelEntry {
  id: string; // "jungle"/"flats"/... for built-ins, "uN" for user levels
  name: string; // what the menu row shows; user levels can rename it
  data?: CustomLevelData; // user levels only — built-ins have none
}

// The entries themselves, with every level source they import, live in
// builtinLevels.ts, so importing the toolkit alone (the Shopify fork's BoneMan
// runtime does) no longer downloads or builds every level. This list fills
// when a page attaches those sources (see levelSources.ts): the main game
// before it reads the registry, Node tools as they load the toolkit.
export const BUILTIN_LEVELS: LevelEntry[] = [];
export const DEFAULT_LEVEL_ID = "treehouse-trail";
const BUILTIN_IDS = new Set<string>();
const RETIRED_PUZZLE_IDS = new Set<string>();
onLevelSources(sources => {
  BUILTIN_LEVELS.push(...sources.BUILTIN_LEVELS);
  for (const { id } of BUILTIN_LEVELS) BUILTIN_IDS.add(id);
  for (const { id } of sources.PUZZLE_LEVELS) RETIRED_PUZZLE_IDS.add(id).add(`bonus-${id}`);
});
/** Adds a level source that arrived after launch (a greybox copy is downloaded only when opened).
 * From then on it is found, listed and built like every other built-in. */
export function registerLevelSource(entry: LevelEntry): void {
  if (BUILTIN_IDS.has(entry.id)) return;
  BUILTIN_LEVELS.push(entry);
  BUILTIN_IDS.add(entry.id);
}
/** The built-in entries; throws on a page that has not loaded the level sources. */
function builtins(): LevelEntry[] {
  levelSources();
  return BUILTIN_LEVELS;
}
const RETIRED_ISLAND_HOPPER_IDS = new Set(['island-hopper', 'bonus-island-hopper']);
const RETIRED_DESCENT_IDS = new Set(['descent', 'bonus-descent']);
// Old editor entries can coexist with active projects in a local library.
// Never register an inactive slot or its former aliases as a playable copy.
const RETIRED_COURSE_ALIASES = new Set([
  'slip', 'slipstream', 'slipstream-2', 'astra-chimeworks', 'slipstream-continuous', 'slipstream-race',
  'bonus-slipstream', 'bonus-chimeworks',
  'inside-your-room', 'backport-lab', 'warehouse-reference', 'mall', 'cave-collapse',
  'meshylook-thorns', 'bonus-level', 'bonus-easy', 'spaghetti-rails-platforming',
  'crab-chief', 'bonus-crab-chief',
  // Deleted courses whose campaign slots stay as placeholders (17 December 2026).
  'ghost-train', 'mayfield-mall', 'bonus-mayfield-mall',
  // Deleted courses whose campaign slots went too (17 December 2026): Factory Fuss,
  // Temple of Embers with its Ember Reliquary bonus, and the Temple Skyline route
  // that had merged into Temple of Embers.
  'warehouse', 'jungle-terraces', 'bonus-jungle-terraces', 'jungle-skyline', 'bonus-jungle-skyline',
]);
function isRetiredCourse(id: string): boolean {
  return campaignLevelById(id)?.inactive === true || RETIRED_COURSE_ALIASES.has(id);
}
export function isBuiltin(id: string): boolean {
  levelSources();
  return BUILTIN_IDS.has(id);
}

// ---- USER LEVELS: the editable, syncable half of the list ------------------
// One localStorage key holds the whole list, in menu order, data and all.
const USER_KEY = "solProtoUserLevels";
let USER_CACHE: LevelEntry[] | null = null;
/** Packed libraries that came back below. Each key goes once the library that holds its levels is stored. */
let returnedLibraries: string[] = [];
/** A page from before libraries were packed (a rolled back release, a page out of the cache) cannot read one. With its
 * first save it moves the text aside. The levels in it come back here; one that has been edited since comes back beside it. */
function takeBackPackedLibraries(list: LevelEntry[]): void {
  const keys = Array.from({ length: localStorage.length ?? 0 }, (_, i) => localStorage.key(i) ?? '').filter(key => key.startsWith(`${USER_KEY}Recovery.v1:`));
  for (const key of keys) try {
    const stored = localStorage.getItem(key) ?? ''; if (!isPackedLibrary(stored)) continue;
    const text = libraryText(stored), raw: unknown = levelJsonTextWithinLimits(text, MAX_LEVEL_PACK_BYTES, 14) ? JSON.parse(text) : null;
    const entries = Array.isArray(raw) ? raw.map(item => normalizeUserLevelEntries([item])?.[0]) : [];
    const back: (LevelEntry | undefined)[] = [], taken = new Set([...list, ...entries].map(entry => entry?.id));
    for (const entry of entries) {
      const there = entry && list.find(other => other.id === entry.id);
      if (!entry || !there) back.push(entry);
      else if (JSON.stringify(there) !== JSON.stringify(entry)) {
        let n = 1; while (taken.has(`u${n}`)) n++; taken.add(`u${n}`);
        const name = cleanLevelName(`Recovered: ${entry.name}`);
        back.push(normalizeUserLevelEntries([{ id: `u${n}`, name, data: { ...entry.data, name } }])?.[0]);
      }
    }
    // (All of it or nothing: a text with a level that this page cannot read either stays where it is, whole.)
    if (!entries.length || !back.every(entry => entry !== undefined) || list.length + back.length > MAX_USER_LEVELS) continue;
    list.push(...back as LevelEntry[]); returnedLibraries.push(key);
  } catch { /* not readable: it stays where it is */ }
}

let LAST_USER_WRITE_OK = true;
let unreadUserLibrary: string | null = null;
// Only entry trees cloned/validated and retained by this registry are trusted.
// Their immutable identity lets edits avoid revalidating unrelated levels.
const CANONICAL_USER_ENTRIES = new WeakMap<LevelEntry, { bytes: number; json: string }>();
const CANONICAL_USER_DATA = new WeakSet<CustomLevelData>();
// A proven historical release is kept as an archive, even when newer import
// rules reject its old geometry. Only its current source may be constructed.
const SOURCE_STOCK_ARCHIVES = new WeakSet<LevelEntry>();

/** Borrow only a registry-owned immutable validation result for construction.
 * Callers that need an editable copy must use normalizeCustomLevelData. */
export function borrowedValidatedLevelData(value: CustomLevelData): CustomLevelData | null {
  return CANONICAL_USER_DATA.has(value) ? value : null;
}

export interface PreparedUserLevelChange {
  readonly entry: LevelEntry & { data: CustomLevelData };
  readonly json: string;
}
const PREPARED_USER_CHANGES = new WeakMap<PreparedUserLevelChange, LevelEntry | undefined>();

function retainUserLevelEntry(entry: LevelEntry): LevelEntry {
  if (CANONICAL_USER_ENTRIES.has(entry)) return entry;
  const freeze = (value: object): void => {
    for (const child of Object.values(value))
      if (child && typeof child === "object") freeze(child);
    Object.freeze(value);
  };
  // This helper receives only the bounded plain-data output of normalization,
  // never caller-owned objects, proxies, accessors or arbitrary frozen values.
  freeze(entry);
  if (entry.data && !SOURCE_STOCK_ARCHIVES.has(entry)) CANONICAL_USER_DATA.add(entry.data);
  const json = JSON.stringify(entry);
  CANONICAL_USER_ENTRIES.set(entry, {
    bytes: new TextEncoder().encode(json).byteLength, json,
  });
  return entry;
}

export const CUSTOM_COMPONENT_TYPES = new Set<CustomComponent["t"]>([
  "platform", "ramp", "wall", "wallpath", "rail", "pipe", "vertramp", "crumble",
  "pit", "crate", "metal", "rock", "camnode", "outline", "checkpoint",
  "enemy", "crusher", "mover", "conveyor", "spinbridge", "firetiki", "torch", "phasepad", "slotstep", "stone", "pendulum",
  "ladder", "ropeladder", "rigging", "ropeswing", "gate", "clock", "comboorb", "colouredgem", "zone", "rope", "terrain",
  "woodpath", "trampoline", "speedpad", "trickgate", "trickrail",
  "returnportal", "grindosaurus", "thorn", "decor", "wumpa", "crystal",
  "bonusplatform", "worldmap", "tumblezone", "coastwall", "mesh", "bolt",
]);
const VALID_CRATE_KINDS = new Set<NonNullable<CustomComponent["kind"]>>([
  "wood", "bouncy", "metalbounce", "metal", "nitro", "tnt",
  "life", "multihit", "bang", "nitrobang", "empty",
]);

const finiteTuple = (
  value: unknown,
  minimum: number,
  maximum = minimum,
): value is number[] =>
  Array.isArray(value) &&
  value.length >= minimum &&
  value.length <= maximum &&
  value.every((number) => typeof number === "number" && Number.isFinite(number));

/** Public interchange limits apply before parsing, migration or geometry work. */
export const MAX_LEVEL_FILE_BYTES = 32 * 1024 * 1024;
export const MAX_LEVEL_PACK_BYTES = 96 * 1024 * 1024;
export const MAX_USER_LEVELS = 128;
const MAX_LEVEL_LABEL_LENGTH = 120;
const FORBIDDEN_JSON_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const LEVEL_DATA_KEYS = new Set([
  'crystalTrials',
  'encounter', 'kiteTow', 'kiteRoute', 'downhill',
  "minefields", "v", "railNavigation", "edgeGrindingRevision", "crateLayoutRevision", "name", "spawn", "startWarpPad", "killY", "fallRecoveryDrop", "verticalLoop", "hudMode", "ledgeAssist", "ledgeGrabs", "wallPlants", "relicTime",
  "medalTimes", "ocean", "unitySand", "shoreFoam", "sky", "jungleAtmosphere", "jungleDepthFade", "jungleStyle", "greyboxColours", "batchedBlocks", "atmosphere", "desertHeat",
  "components", "layers", "groups", "allBalanceCrates", "perfectGrindBoost", "keepPlayFog", "skatepark", "skateReference", "hugeDropBail", "alwaysSkate", "shopifyPark", "shopifySet", "toonPark", "emberCourt", "gasTorches", "gentle", "lostBoard", "skateCollectathon", "cameraAirLift", "secretComboGem", "cameraLookAhead", "cameraRig", "trampolineCamera", "boulderChase",
]);
const COMPONENT_DATA_KEYS = new Set([
  "tide", "drift", "crawlUnder", "laneTurn",
  "orbit", "spin", "bounce", "legacyBounce",
  "minefieldTrap", "t", "p", "s", "to", "bridgeSpan", "pts", "widths", "artProxy", "checkpointTrip", "openFloor", "collisionHeight", "wallHeights", "slip", "iceGrip", "slipGravity", "groundSpeedLimit", "feetOnly", "containment", "glide",
  "edgeGrinding", "ridgeGrinding", "flatShading", "grindTopTriangles", "cameraView", "cameraPresentationOnly", "cameraPosition", "cameraTarget", "cameraFov", "cameraAspect", "cameraFollowDistance", "cameraKeepDistance", "cameraFollowCourse", "cameraTelephoto", "cameraEaseSteps", "cameraFollowTargetHeight", "cameraFollowLead", "cameraIntroDistance", "cameraCutaway", "len", "rise", "w", "yaw", "axis", "travelSign", "travelPhase", "vkind", "arc", "arcSteps", "deck",
  "closed", "bank", "curve", "vert", "lipRise", "outerBank", "depthBias", "shake", "kind", "dkind", "vr", "tn",
  "lit", "cold", "pickupLift", "chutes", "berms", "n", "outline", "strapped", "range", "speed", "foe", "omni", "wake", "windup", "recovery", "aloft", "boards", "carry", "kookRole", "alertGroup", "invisible", "solid", "scenerySolid", "solidSides", "sweptLanding", "hangLock", "sideOn", "wallRise", "wallDeck",
  "cycle", "beats", "beat", "slide", "hold", "phase", "amp", "seed", "scaffold", "supports", "rails", "coping", "trip", "wobble", "floating", "spacing",
  "baySpacing", "supportDepth", "supportBaseY", "terrainSupports", "structureStyle",
  "plankPalette", "polePalette", "shoreProfile", "shoreSeaLevel", "shorePhase",
  "trick", "exitYaw", "airOnly", "coverage", "radius", "color", "tex", "paint", "copies", "dir", "gemColour",
  "cue", "turning", "bolt", "seen", "layer", "grp", "lk", "nm", "trafficRoad", "materialStyle", "castShadow", "emissive", "opacity", "fog", "vertices", "indices", "normals", "uvs", "colors", "doubleSided", "smoothCollision", "breakable", "breakGroup", "beachSand", "loopRadius", "loopOffset", "loopKind", "loopSide", "cloudRoad", "gravityTrack", "lethal", "skateCamera", "outOfBounds", "swimDepth",
]);
const hasOnlyKeys = (value: object, keys: ReadonlySet<string>): boolean =>
  Object.keys(value).every((key) => keys.has(key));

/** A timed step's turns: `beats` whole turns (2..8) and a `beat` that is one of them. */
const validTurns = (c: Pick<CustomComponent, "beat" | "beats">): boolean => {
  const beats = c.beats ?? 2, beat = c.beat ?? 0;
  return Number.isInteger(beats) && beats >= 2 && beats <= 8 && Number.isInteger(beat) && beat >= 0 && beat < beats;
};
/** The longest slide a slot step can make: within its own turn, and back in before the turn comes round again. */
export const slotStepMaxSlide = (cycle: number, beats: number): number => Math.min(cycle / beats, cycle * (1 - 1 / beats));

/**
 * WHERE A TIMED STEP'S ROUND STANDS. Every step on one clock (the same `cycle`
 * and `phase`) reads the same `u` from the same arithmetic, so whole-turn steps
 * hand over in one frame: the turn index is a single integer, and exactly one
 * turn holds it. `u` is how far through the round the clock is (0..1); `x` is
 * how far past the start of this step's own turn.
 */
export function timedStepClock(time: number, cycle: number, phase: number, beat: number, beats: number): { u: number; turn: number; x: number } {
  const v = time / cycle + phase;
  const u = v - Math.floor(v);
  const turn = Math.min(beats - 1, Math.floor(u * beats));
  const w = u - beat / beats;
  return { u, turn, x: w - Math.floor(w) };
}

const WALL_SLAB_MAX_DEPTH = 1;
const WALL_SLAB_MAX_SHIFT = 0.25;
/** Upper bound for fillWallSlabs, including narrow diagonals and vertex cuts. */
function wallSlabWork(points: readonly (readonly number[])[]): number {
  let minZ = Infinity, maxZ = -Infinity, horizontalTravel = 0;
  for (let i = 0; i < points.length; i++) {
    const point = points[i], next = points[(i + 1) % points.length];
    minZ = Math.min(minZ, point[1]); maxZ = Math.max(maxZ, point[1]);
    horizontalTravel += Math.abs(next[0] - point[0]);
  }
  const rows = Math.ceil((maxZ - minZ) / WALL_SLAB_MAX_DEPTH) + points.length +
    Math.ceil(horizontalTravel / WALL_SLAB_MAX_SHIFT);
  return rows * points.length;
}

/** Count emitted boxes separately from edge scans, after the scan-work guard. */
function wallSlabAllocation(points: readonly (readonly number[])[]): number {
  const zs = points.map(point => point[1]);
  const minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const cuts = new Set(zs);
  for (let z = minZ + WALL_SLAB_MAX_DEPTH; z < maxZ; z += WALL_SLAB_MAX_DEPTH) cuts.add(z);
  const rows = [...cuts].sort((a, b) => a - b);
  let slabs = 0;
  for (let row = 1; row < rows.length; row++) {
    const near = rows[row - 1], far = rows[row], z = (near + far) / 2;
    let edges = 0, shift = 0;
    for (let k = 0, j = points.length - 1; k < points.length; j = k++) {
      const [xa, za] = points[k], [xb, zb] = points[j];
      if (za > z !== zb > z) {
        edges++;
        shift = Math.max(shift, Math.abs((xb - xa) / (zb - za) * (far - near)));
      }
    }
    slabs += Math.max(1, Math.ceil(shift / WALL_SLAB_MAX_SHIFT)) * Math.floor(edges / 2);
  }
  return slabs;
}

/** Polygon imports must describe one simple, nonzero-area boundary. */
function simpleLevelPolygon(points: readonly (readonly number[])[]): boolean {
  let count = points.length;
  const same = (a: readonly number[], b: readonly number[]): boolean =>
    Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
  if (count > 3 && same(points[0], points[count - 1])) count--;
  const cross = (a: readonly number[], b: readonly number[], c: readonly number[]): number =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const on = (a: readonly number[], b: readonly number[], p: readonly number[]): boolean =>
    p[0] >= Math.min(a[0], b[0]) - 1e-8 && p[0] <= Math.max(a[0], b[0]) + 1e-8 &&
    p[1] >= Math.min(a[1], b[1]) - 1e-8 && p[1] <= Math.max(a[1], b[1]) + 1e-8;
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % count];
    if (same(a, b)) return false;
    for (let j = i + 2; j < count; j++) {
      if (i === 0 && j === count - 1) continue;
      const c = points[j];
      const d = points[(j + 1) % count];
      const ac = cross(a, b, c), ad = cross(a, b, d);
      const ca = cross(c, d, a), cb = cross(c, d, b);
      if ((ac * ad < 0 && ca * cb < 0) ||
          (Math.abs(ac) < 1e-8 && on(a, b, c)) ||
          (Math.abs(ad) < 1e-8 && on(a, b, d)) ||
          (Math.abs(ca) < 1e-8 && on(c, d, a)) ||
          (Math.abs(cb) < 1e-8 && on(c, d, b))) return false;
    }
  }
  return count >= 3;
}

/**
 * Copy JSON data without invoking accessors/toJSON, accepting prototype-bearing
 * objects, recursing without a bound, or retaining opaque payloads in saves.
 * Undefined object properties are omitted just as JSON.stringify omits them in
 * source-authored levels; holes/undefined array elements are invalid.
 */
function cloneBoundedLevelJson(value: unknown): unknown {
  const active = new WeakSet<object>();
  // Bound the full attribute payload without decimating geometry.
  // Per-mesh, depth, key, string and procedural-generation limits stay separate.
  let nodes = 0;
  let bytes = 0;
  const copy = (input: unknown, depth: number): unknown => {
    if (++nodes > 6_000_000 || depth > 12) throw new Error("Level JSON is too complex");
    if (input === null || typeof input === "boolean") return input;
    if (typeof input === "number") {
      if (!Number.isFinite(input)) throw new Error("Non-finite level number");
      bytes += 24;
      return input;
    }
    if (typeof input === "string") {
      if (input.length > 256) throw new Error("Level string is too long");
      bytes += input.length * 3 + 2;
      return input;
    }
    if (!input || typeof input !== "object") throw new Error("Expected plain JSON");
    const array = Array.isArray(input);
    const prototype = Object.getPrototypeOf(input);
    if (prototype !== (array ? Array.prototype : Object.prototype) && prototype !== null)
      throw new Error("Expected plain JSON object");
    if (active.has(input)) throw new Error("Cyclic level JSON");
    active.add(input);
    const keys = Reflect.ownKeys(input);
    if (keys.length > (array ? 50_001 : 128)) throw new Error("Too many JSON fields");
    if (array && input.length > 50_000) throw new Error("Level array is too long");
    const out: unknown[] | Record<string, unknown> = array ? [] : {};
    let arrayItems = 0;
    for (const key of keys) {
      if (array && key === "length") continue;
      if (typeof key !== "string" || FORBIDDEN_JSON_KEYS.has(key) || key.length > 80)
        throw new Error("Unsafe JSON key");
      if (array && (!/^(0|[1-9]\d*)$/.test(key) || Number(key) >= input.length))
        throw new Error("Unexpected array property");
      const property = Object.getOwnPropertyDescriptor(input, key)!;
      if (!("value" in property) || !property.enumerable)
        throw new Error("Expected JSON data property");
      if (property.value === undefined && !array) continue;
      bytes += key.length * 3 + 4;
      if (bytes > 256 * 1024 * 1024) throw new Error("Level JSON allocation is too large");
      (out as Record<string, unknown>)[key] = copy(property.value, depth + 1);
      arrayItems++;
    }
    if (array && arrayItems !== input.length) throw new Error("Sparse level array");
    active.delete(input);
    return out;
  };
  const result = copy(value, 0);
  if (new TextEncoder().encode(JSON.stringify(result)).byteLength > MAX_LEVEL_FILE_BYTES)
    throw new Error("Level JSON is too large");
  return result;
}

/** Bound parser allocation as well as the decoded object's later work budget. */
export function levelJsonTextWithinLimits(
  text: string,
  maxBytes = MAX_LEVEL_FILE_BYTES,
  maxDepth = 12,
): boolean {
  if (typeof text !== "string" || text.length > maxBytes ||
      new TextEncoder().encode(text).byteLength > maxBytes) return false;
  // Packs contain several independently bounded full-geometry courses.
  const pack = maxBytes > MAX_LEVEL_FILE_BYTES;
  const maxSeparators = pack ? 18_000_000 : 6_000_000;
  let depth = 0, containers = 0, separators = 0, stringLength = 0;
  let quoted = false, escaped = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (!escaped && char === '"') { quoted = false; continue; }
      if (++stringLength > 1536) return false; // 256 fully escaped JSON characters
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      continue;
    }
    if (char === '"') { quoted = true; stringLength = 0; }
    else if (char === "{" || char === "[") {
      if (++depth > maxDepth || ++containers > (pack ? 600_000 : 100_000)) return false;
    } else if (char === "}" || char === "]") {
      if (--depth < 0) return false;
    } else if ((char === "," || char === ":") && ++separators > maxSeparators) return false;
  }
  return !quoted && depth === 0;
}

/** Accept a bare level or a strict shared-file entry wrapper, never its identity. */
export function parseCustomLevelJson(text: string): CustomLevelData | null {
  if (!levelJsonTextWithinLimits(text)) return null;
  try {
    const value = cloneBoundedLevelJson(JSON.parse(text));
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    if (!("data" in value)) return normalizeLevelDataFields(value);
    if (!hasOnlyKeys(value, new Set(["id", "name", "data"]))) return null;
    const entry = value as Partial<LevelEntry>;
    if ((entry.id !== undefined && !validLevelId(entry.id)) ||
        (entry.name !== undefined && (typeof entry.name !== "string" ||
          entry.name.length > MAX_LEVEL_LABEL_LENGTH))) return null;
    const data = normalizeLevelDataFields(entry.data);
    if (!data || entry.name === undefined) return data;
    const name = cleanLevelName(entry.name);
    if (data.name === name) return data;
    // Name-specific legacy repairs must also run for an exported wrapper's
    // title, so a successful import cannot change again on its next open.
    data.name = name;
    return normalizeLevelDataFields(data);
  } catch {
    return null;
  }
}

export function normalizeCustomLevelData(value: unknown): CustomLevelData | null {
  try {
    return normalizeLevelDataFields(cloneBoundedLevelJson(value));
  } catch {
    return null;
  }
}

function normalizeLevelDataFields(value: unknown, migrate = true, options: { crateLayout?: boolean } = {}): CustomLevelData | null {
  const MAX_ABS = 100_000;
  const MAX_COMPONENTS = 10_000;
  const MAX_POINTS = 4_096;
  const MAX_GROUPS = 512;
  const MAX_EDITOR_ID = 1_000_000;
  const MAX_AGGREGATE_NODES = 50_000;
  const MAX_GENERATED_SAMPLES = 500_000;
  const MAX_PATH_LENGTH = 20_000;
  const source = value as CustomLevelData | null;
  // Keep the editable geometry when a saved course used a retired effect.
  if (source && typeof source === 'object' && !Array.isArray(source)) {
    const legacy = source as CustomLevelData & { splatScenery?: unknown; caveCollapse?: unknown; warehouseArt?: unknown };
    delete legacy.splatScenery;
    delete legacy.caveCollapse;
    delete legacy.warehouseArt; // Factory Fuss's art owner, deleted with the course (17 December 2026)
    // The retired lava-lake boss (18 December 2026): a saved copy of its level keeps its geometry as a plain
    // course. (Retired here, before the encounter is validated, or the copy would be rejected whole.)
    if ((legacy as { encounter?: unknown }).encounter === 'caldera-colossus') delete (legacy as { encounter?: unknown }).encounter;
  }
  if (
    !source ||
    source.v !== 1 ||
    Array.isArray(source) ||
    !hasOnlyKeys(source, LEVEL_DATA_KEYS) ||
    typeof source.name !== "string" ||
    source.name.length > MAX_LEVEL_LABEL_LENGTH ||
    !finiteTuple(source.spawn, 3) ||
    typeof source.killY !== "number" ||
    !Number.isFinite(source.killY) ||
    !Array.isArray(source.components) ||
    source.components.length > MAX_COMPONENTS ||
    source.spawn.some((number) => Math.abs(number) > MAX_ABS) ||
    Math.abs(source.killY) > MAX_ABS
  )
    return null;
  const numericKeys: (keyof CustomComponent)[] = [
    "spin", "bounce", "legacyBounce",
    "minefieldTrap", "loopRadius", "loopOffset",
    "len", "rise", "w", "yaw", "arc", "arcSteps", "deck", "lipRise", "outerBank", "depthBias", "bank", "shake", "range", "wake", "windup", "recovery",
    "speed", "cycle", "beats", "beat", "slide", "hold", "phase", "travelPhase", "amp", "seed", "n", "vr", "tn", "spacing", "wobble",
    "baySpacing", "supportDepth", "exitYaw", "coverage", "radius",
    "collisionHeight", "supportBaseY", "shoreSeaLevel", "shorePhase", "cameraFollowDistance", "cameraFollowTargetHeight", "cameraFollowLead", "cameraIntroDistance", "iceGrip", "slipGravity", "groundSpeedLimit",
  ];
  if (source.sky !== undefined && !SKY_PRESETS.includes(source.sky)) return null;
  if (source.edgeGrindingRevision !== undefined && source.edgeGrindingRevision !== 1) return null;
  if (source.crateLayoutRevision !== undefined && source.crateLayoutRevision !== 1) return null;
  if (source.encounter !== undefined && source.encounter !== 'titan' && source.encounter !== 'gorgon' && source.encounter !== 'utu-boys') return null;
  if (source.atmosphere !== undefined && !validAtmosphere(source.atmosphere)) return null;
  if (source.desertHeat !== undefined && !validDesertHeat(source.desertHeat)) return null;
  if (source.jungleAtmosphere !== undefined && typeof source.jungleAtmosphere !== "boolean")
    return null;
  if(source.jungleStyle!==undefined&&source.jungleStyle!=='painterly'&&source.jungleStyle!=='greybox')return null;
  if (source.medalTimes !== undefined &&
      (!source.medalTimes || !hasOnlyKeys(source.medalTimes, new Set(["gold", "silver", "bronze"]))))
    return null;
  if (source.hudMode !== undefined && source.hudMode !== "bonus" && source.hudMode !== "hub") return null;
  if (source.skateReference !== undefined && (!source.skatepark || !validSkateReference(source.skateReference))) return null;
  if (source.shopifyPark !== undefined &&
      (typeof source.shopifyPark !== "string" || !SHOPIFY_PARKS.has(source.shopifyPark) || !source.skatepark)) return null;
  // (a park and a set are two ways to wear the same picture: a level has one or the other)
  if (source.shopifySet !== undefined && (source.shopifyPark !== undefined || !validShopifySet(source.shopifySet))) return null;
  if (source.toonPark !== undefined && (source.shopifyPark !== undefined || source.shopifySet !== undefined || !source.skatepark || !validToonPark(source.toonPark))) return null;
  for (const key of ["kiteTow", "allBalanceCrates", "perfectGrindBoost", "hugeDropBail", "keepPlayFog", "skatepark", "alwaysSkate", "emberCourt", "gasTorches", "gentle", "skateCollectathon", "secretComboGem", "jungleDepthFade", "greyboxColours", "batchedBlocks", "startWarpPad", "ledgeGrabs", "wallPlants"] as const)
    if (source[key] !== undefined && typeof source[key] !== "boolean") return null;
  if (source.lostBoard !== undefined && (!Array.isArray(source.lostBoard) || source.lostBoard.length !== 3 ||
      source.lostBoard.some(value => typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > MAX_ABS))) return null;
  if (source.skateCollectathon && (!source.skatepark || !source.components.some(c => c?.t === 'wumpa'))) return null;
  if (source.crystalTrials !== undefined &&
      (source.crystalTrials !== 'challenge' && source.crystalTrials !== 'archive' ||
       source.skateCollectathon ||
       source.crystalTrials === 'challenge' && !source.components.some(c => c?.t === 'crystal'))) return null;
  if (source.cameraLookAhead !== undefined && (typeof source.cameraLookAhead !== "number" ||
      !Number.isFinite(source.cameraLookAhead) || source.cameraLookAhead < 0 || source.cameraLookAhead > 30)) return null;
  if(source.minefields!==undefined&&!validMinefields(source.minefields))return null;
  if(source.railNavigation!==undefined&&!validRailNavigation(source.railNavigation))return null;
  if(source.verticalLoop!==undefined&&!validVerticalLoop(source.verticalLoop))return null;
  if (source.downhill !== undefined && (!validDownhill(source.downhill) ||
      source.components.filter(c => c?.t === 'camnode' && !c.cameraView).length < 3)) return null;
  if(source.kiteRoute!==undefined&&(source.kiteTow!==true||!validKiteRoute(source.kiteRoute)))return null;
  if(source.boulderChase!==undefined&&!validBoulderChase(source.boulderChase))return null;
  if(source.cameraRig!==undefined){
    const rig=source.cameraRig;
    if(!rig||!hasOnlyKeys(rig,new Set(['camDist','camHeight','camPitch','camFov','holdJumpHeight']))||
      (rig.holdJumpHeight!==undefined&&typeof rig.holdJumpHeight!=='boolean')||
      ![rig.camDist,rig.camHeight,rig.camPitch,rig.camFov].every(n=>typeof n==='number'&&Number.isFinite(n))||
      rig.camDist<2||rig.camDist>18||rig.camHeight<.5||rig.camHeight>12||
      rig.camPitch<-10||rig.camPitch>45||rig.camFov<35||rig.camFov>75)return null;
  }
  if (source.trampolineCamera !== undefined) {
    const shot = source.trampolineCamera;
    if (!shot || !hasOnlyKeys(shot, new Set(['weight', 'sideTilt'])) || !Number.isFinite(shot.weight) || shot.weight < 0 || shot.weight > 1 ||
      shot.sideTilt !== undefined && (!Number.isFinite(shot.sideTilt) || shot.sideTilt < 0 || shot.sideTilt > 60)) return null;
  }
  if (source.cameraAirLift !== undefined && (typeof source.cameraAirLift !== "number" ||
      !Number.isFinite(source.cameraAirLift) || source.cameraAirLift < 0 || source.cameraAirLift > 1)) return null;
  if (source.fallRecoveryDrop !== undefined && (typeof source.fallRecoveryDrop !== "number" ||
      !Number.isFinite(source.fallRecoveryDrop) || source.fallRecoveryDrop < 8 || source.fallRecoveryDrop > 120)) return null;
  if (source.relicTime !== undefined && !validRelicTime(source.relicTime)) return null;
  if (source.medalTimes !== undefined && !validMedalTimes(source.medalTimes)) return null;
  if (
    source.ledgeAssist !== undefined &&
    (typeof source.ledgeAssist !== "number" ||
      !Number.isFinite(source.ledgeAssist) ||
      source.ledgeAssist < 0 ||
      source.ledgeAssist > 1)
  )
    return null;
  if (source.ocean !== undefined) {
    const ocean = source.ocean;
    if (
      !ocean ||
      !hasOnlyKeys(ocean, new Set(["p", "length", "yaw", "seaward", "width", "overlap",
        "longitudinalSegments", "lateralSegments", "sourceCoordinates", "shore", "extendTails", "geometryVersion", "swimBounds", "horizonMode", "look", "shoreGeometry", "horizonOffset", "ribbonDirection", "ribbonFocus", "ribbonStep", "swell"])) ||
      (ocean.look !== undefined && ocean.look !== "pirate-harbour" && ocean.look !== 'sunny-beach' && ocean.look !== 'waterpark-island') ||
      (ocean.shoreGeometry !== undefined && ocean.shoreGeometry !== "ground") ||
      (ocean.horizonOffset !== undefined && (!Number.isFinite(ocean.horizonOffset) || ocean.horizonOffset < 0 || ocean.horizonOffset > MAX_ABS || ocean.horizonMode !== "shoreline")) ||
      (ocean.horizonMode !== undefined && ocean.horizonMode !== "surround" && ocean.horizonMode !== "shoreline") ||
      (ocean.ribbonDirection !== undefined && (!finiteTuple(ocean.ribbonDirection,2) || Math.hypot(...ocean.ribbonDirection)<1e-6 || ocean.ribbonDirection.some(n=>Math.abs(n)>MAX_ABS))) ||
      (ocean.ribbonFocus !== undefined && (!ocean.ribbonDirection || !finiteTuple(ocean.ribbonFocus,2) || ocean.ribbonFocus[0]>=ocean.ribbonFocus[1] || ocean.ribbonFocus.some(n=>Math.abs(n)>MAX_ABS))) ||
      (ocean.ribbonStep !== undefined && (!ocean.ribbonFocus || !(ocean.ribbonStep >= 4 && ocean.ribbonStep <= 1000))) ||
      (ocean.swell !== undefined && (!finiteTuple(ocean.swell, 4) || ocean.swell.some(n => Math.abs(n) > MAX_ABS) ||
        ocean.swell[0] >= ocean.swell[1] || ocean.swell.slice(2).some(n => n < 0 || n > 4))) ||
      (ocean.swimBounds !== undefined && (!finiteTuple(ocean.swimBounds, 4) ||
        ocean.swimBounds.some((n) => Math.abs(n) > MAX_ABS) ||
        ocean.swimBounds[0] >= ocean.swimBounds[2] || ocean.swimBounds[1] >= ocean.swimBounds[3])) ||
      (ocean.geometryVersion !== undefined && ocean.geometryVersion !== 2) ||
      !finiteTuple(ocean.p, 3) ||
      ocean.p.some((number) => Math.abs(number) > MAX_ABS) ||
      !Number.isFinite(ocean.length) ||
      ocean.length < 1 ||
      ocean.length > MAX_PATH_LENGTH ||
      !Number.isFinite(ocean.width) ||
      ocean.width < 1 ||
      ocean.width > MAX_ABS ||
      (ocean.yaw !== undefined && (!Number.isFinite(ocean.yaw) || Math.abs(ocean.yaw) > MAX_ABS)) ||
      (ocean.seaward !== -1 && ocean.seaward !== 1) ||
      (ocean.overlap !== undefined &&
        (!Number.isFinite(ocean.overlap) || ocean.overlap < 0 || ocean.overlap > MAX_ABS)) ||
      (ocean.longitudinalSegments !== undefined &&
        (!Number.isSafeInteger(ocean.longitudinalSegments) ||
          ocean.longitudinalSegments < 1 ||
          ocean.longitudinalSegments > 1024)) ||
      (ocean.lateralSegments !== undefined &&
        (!Number.isSafeInteger(ocean.lateralSegments) ||
          ocean.lateralSegments < 1 ||
          ocean.lateralSegments > 512)) ||
      ((ocean.longitudinalSegments ?? 128) + 1) *
          ((ocean.lateralSegments ?? 128) + 1) >
        MAX_GENERATED_SAMPLES ||
      (ocean.extendTails !== undefined && typeof ocean.extendTails !== "boolean") ||
      (ocean.shore !== undefined &&
        (!Array.isArray(ocean.shore) || ocean.shore.length < 2 || ocean.shore.length > MAX_POINTS ||
          ocean.shore.some(point => !finiteTuple(point, 4) ||
            Math.abs(point[0]) > MAX_ABS || Math.abs(point[1]) > MAX_ABS ||
            Math.abs(point[2]) > 1 || Math.abs(point[3]) > 1 || Math.hypot(point[2], point[3]) < 1e-6))) ||
      (ocean.sourceCoordinates !== undefined &&
        ocean.sourceCoordinates !== "unity" &&
        ocean.sourceCoordinates !== "three")
    )
      return null;
    if (ocean.shore) {
      let shoreLength = 0;
      for (let i = 1; i < ocean.shore.length; i++)
        shoreLength += Math.hypot(ocean.shore[i][0] - ocean.shore[i - 1][0],
          ocean.shore[i][1] - ocean.shore[i - 1][1]);
      if (shoreLength < 0.02 || shoreLength + (ocean.extendTails ? 800 : 0) > MAX_PATH_LENGTH) return null;
    }
  }
  if (
    source.unitySand !== undefined &&
    (!Array.isArray(source.unitySand) ||
      source.unitySand.length < 1 ||
      source.unitySand.length > 256 ||
      !source.unitySand.every(
        (sand) =>
          sand &&
          hasOnlyKeys(sand, new Set(["p", "s", "yaw"])) &&
          finiteTuple(sand.p, 3) &&
          finiteTuple(sand.s, 3) &&
          sand.s.every((value) => value > 0) &&
          [...sand.p, ...sand.s].every((value) => Math.abs(value) <= MAX_ABS) &&
          (sand.yaw === undefined || (Number.isFinite(sand.yaw) && Math.abs(sand.yaw) <= MAX_ABS)),
      ))
  )
    return null;
  if (
    source.shoreFoam !== undefined &&
    (!Array.isArray(source.shoreFoam) ||
      source.shoreFoam.length < 1 ||
      source.shoreFoam.length > 512 ||
      !source.shoreFoam.every(
        (oval) =>
          oval &&
          hasOnlyKeys(oval, new Set(["center", "right", "forward", "axes", "phase"])) &&
          finiteTuple(oval.center, 3) &&
          finiteTuple(oval.right, 3) &&
          finiteTuple(oval.forward, 3) &&
          finiteTuple(oval.axes, 2) &&
          oval.axes.every((value) => value > 0) &&
          [...oval.center, ...oval.right, ...oval.forward, ...oval.axes].every(
            (value) => Math.abs(value) <= MAX_ABS,
          ) &&
          typeof oval.phase === "number" &&
          Number.isFinite(oval.phase) && Math.abs(oval.phase) <= MAX_ABS &&
          Math.abs(Math.hypot(...oval.right) - 1) <= 0.02 &&
          Math.abs(Math.hypot(...oval.forward) - 1) <= 0.02 &&
          Math.abs(oval.right.reduce((dot, value, i) => dot + value * oval.forward[i], 0)) <= 0.02,
      ))
  )
    return null;
  const axes = new Set(["x", "y", "z"]);
  const curves = new Set(["corner", "spline"]);
  const vertKinds = new Set(["quarter", "half"]);
  const kinds = VALID_CRATE_KINDS;
  const decorKinds = new Set<string>(DECOR_KINDS);
  if (migrate) for (const kind of ['meshycourtyard', ...RETIRED_GHOST_KINDS, ...RETIRED_WAREHOUSE_KINDS]) decorKinds.add(kind); // import only, removed below
  const foes = new Set<string>([
    ...ENEMY_KINDS, ...(migrate ? [...REMOVED_FOES,...RENAMED_FOES.keys()] : []),
  ]);
  const tricks = new Set<DeckTrickKind>(DECK_TRICKS.map((entry) => entry.kind));
  const directions = new Set(["E", "W", "N", "S"]);
  const structureStyles = new Set(["light", "island", "beach"]);
  const textureKinds = new Set<string>([
    ...TEX_KINDS, // retired art is accepted only for legacy removal
    ...(migrate ? [...RETIRED_SURFACES.keys(), ...RETIRED_ROOM_PICTURES] : []),
  ]);
  const booleanKeys: (keyof CustomComponent)[] = [
    "artProxy", "fog", "hangLock", "sideOn", "laneTurn", "checkpointTrip", "openFloor", "flatShading", "crawlUnder",
    "slip", "closed", "vert", "lit", "cold", "pickupLift", "chutes", "berms", "outline", "strapped", "feetOnly", "invisible", "containment", "glide",
    "scaffold", "supports", "rails", "terrainSupports", "aloft", "omni", "boards", "airOnly", "solid", "scenerySolid", "solidSides", "sweptLanding", "lk",
    "shoreProfile", "cameraView", "cameraPresentationOnly", "cameraKeepDistance", "cameraFollowCourse", "cameraTelephoto", "cameraEaseSteps", "cameraCutaway", "edgeGrinding", "ridgeGrinding", "trafficRoad", "doubleSided", "smoothCollision", "castShadow", "beachSand", "cloudRoad", "gravityTrack", "lethal", "skateCamera", "outOfBounds", "loopSide",
  ];
  let aggregateNodes = source.ocean?.shore?.length ?? 0;
  let aggregateSamples = source.ocean
    ? ((source.ocean.longitudinalSegments ?? 128) + 1) *
      ((source.ocean.lateralSegments ?? 128) + 1)
    : 0;
  aggregateSamples += (source.ocean?.shore?.length ?? 0) * 4;
  aggregateSamples += (source.unitySand?.length ?? 0) * 24 + (source.shoreFoam?.length ?? 0) * 64;
  let polygonWork = 0;
  let wallScanWork = 0;
  let dynamicCount = 0;
  let fittedCaveBores = 0;
  let checkpointCount = 0;
  let crateCount = 0;
  let supportProbeCount = 0;
  let supportGroundTriangles = 0;
  let supportOverlapTriangles = 0;
  const hasTerrainSupports = source.components.some(c => c?.t === "woodpath" && c.terrainSupports);
  let masonryWork = 0;
  let meshVertices = 0;
  let meshTriangles = 0;
  const singletonKinds = new Set<string>();
  const breakGroups = new Map<number, BreakableKind>();
  const tideIds = new Set<number>();
  const driftPools = new Set<number>();
  let breakableCount = 0;
  const dynamicKinds = new Set(["enemy", "crusher", "mover", "conveyor", "firetiki", "torch", "phasepad", "slotstep",
    "stone", "pendulum", "ladder", "ropeladder", "rigging", "ropeswing", "grindosaurus", "crumble",
    "rope", "trickgate", "returnportal", "thorn", "spinbridge", "bolt"]);
  for (const component of source.components) {
    // Keep ordinary meshes in older editor copies of the loose box stacks.
    if (component?.t === 'mesh' && 'sourceBox' in component) delete component.sourceBox;
    if (migrate && component) migrateRetiredCrate(component);
    if (source.downhill && component?.t === 'camnode' && !component.cameraView && component.w !== undefined &&
        (!Number.isFinite(component.w) || component.w < 3 || component.w > 40)) return null;
    // Older editor saves may carry the retired loop-unlocks-exit flag. Keep
    // their riding geometry, but never retain that rule in normalized data.
    if (component && typeof component === 'object' && 'loopRequired' in component) {
      if (typeof component.loopRequired !== 'boolean' || component.t !== 'mesh' || component.loopRadius === undefined) return null;
      delete component.loopRequired;
    }
    if (
      !component ||
      !hasOnlyKeys(component, COMPONENT_DATA_KEYS) ||
      (!CUSTOM_COMPONENT_TYPES.has(component.t) && !(migrate && (component.t as string) === "angryball")) ||
      !finiteTuple(component.p, 3) ||
      (component.s !== undefined && !finiteTuple(component.s, 3)) ||
      (component.to !== undefined && !finiteTuple(component.to, 3)) ||
      (component.cameraPosition !== undefined && !finiteTuple(component.cameraPosition, 3)) ||
      (component.cameraTarget !== undefined && !finiteTuple(component.cameraTarget, 3)) ||
      (component.widths !== undefined && !finiteTuple(component.widths, 0, MAX_POINTS)) ||
      (component.pts !== undefined &&
        (!Array.isArray(component.pts) ||
          component.pts.length < 2 || component.pts.length > MAX_POINTS ||
          !component.pts.every((point) => finiteTuple(point, 2, 5))))
    )
      return null;
    if(component.bridgeSpan!==undefined){
      const anchors=component.bridgeSpan;
      if(!['platform','ice','crumble','mesh','decor','rope'].includes(component.t)||
        !Array.isArray(anchors)||anchors.length!==2||!anchors.every(a=>finiteTuple(a,3)&&a.every(n=>Math.abs(n)<=MAX_ABS)))return null;
      const length=Math.hypot(anchors[1][0]-anchors[0][0],anchors[1][2]-anchors[0][2]);
      if(length<.1||length>2000)return null;
      aggregateNodes+=2;
    }
    if((component.t==='colouredgem'&&!isColouredGemColour(component.gemColour))||
      (component.gemColour!==undefined&&component.t!=='colouredgem'))return null;
    if(component.t!=='enemy'&&(component.kookRole!==undefined||component.alertGroup!==undefined))return null;
    if (component.wallHeights !== undefined && (
      component.t !== 'wallpath' || !finiteTuple(component.wallHeights, 2) ||
      component.wallHeights.some(h => h < 0 || h > MAX_ABS) || Math.max(...component.wallHeights) < .2 ||
      component.pts?.length !== 2 || component.closed === true || component.curve === 'spline' ||
      component.pts.some(p => (p[2] ?? 0) !== 0) || component.collisionHeight !== undefined ||
      Math.hypot(component.pts[1][0] - component.pts[0][0], component.pts[1][1] - component.pts[0][1]) < .02
    )) return null;
    if (component.hold !== undefined && (component.t !== 'spinbridge' || component.hold < 1 || component.hold > 60)) return null;
    if (component.t === 'spinbridge' && (component.s?.some(value => value <= 0) ||
      component.outline || component.solid === false ||
      (component.cycle !== undefined && component.cycle <= 0))) return null;
    if (component.orbit !== undefined && (component.t !== 'mover' || !finiteTuple(component.orbit, 2) || component.orbit.some(r => r < 0 || r > 120))) return null;
    if (component.spin !== undefined && (component.t !== 'mover' || Math.abs(component.spin) > 180)) return null;
    if (component.bounce !== undefined && ((component.t !== 'mover' && component.t !== 'trampoline') ||
        component.bounce < .1 || component.bounce > 160)) return null;
    if (component.legacyBounce !== undefined && (component.bounce === undefined ||
        component.legacyBounce < .1 || component.legacyBounce > 160)) return null;
    aggregateNodes +=
      (component.pts?.length ?? 0) + (component.widths?.length ?? 0) + (component.wallHeights?.length ?? 0);
    if (aggregateNodes > MAX_AGGREGATE_NODES) return null;
    if (
      component.p.some((number) => Math.abs(number) > MAX_ABS) ||
      component.s?.some((number) => Math.abs(number) > MAX_ABS) ||
      component.to?.some((number) => Math.abs(number) > MAX_ABS) ||
      component.cameraPosition?.some((number) => Math.abs(number) > MAX_ABS) ||
      component.cameraTarget?.some((number) => Math.abs(number) > MAX_ABS) ||
      component.widths?.some((number) => Math.abs(number) > MAX_ABS) ||
      component.pts?.some((point) =>
        point.some((number) => Math.abs(number) > MAX_ABS),
      )
    )
      return null;
    for (const key of numericKeys) {
      const number = component[key];
      if (number !== undefined && (typeof number !== "number" || !Number.isFinite(number)))
        return null;
      if (typeof number === "number" && Math.abs(number) > MAX_ABS) return null;
    }
    if (
      (component.slip === true && (!SLIPPERY_COMPONENT_TYPES.includes(component.t) ||
        component.solid === false || component.materialStyle !== undefined)) ||
      (component.t === "crumble" && ((component.shake ?? 0) < 0 || (component.speed ?? 30) <= 0)) ||
      (component.iceGrip !== undefined &&
        (component.iceGrip < 0.02 || component.iceGrip > 1 || component.slip !== true ||
          !SLIPPERY_COMPONENT_TYPES.includes(component.t))) ||
      (component.slipGravity !== undefined &&
        (component.slipGravity < 0 || component.slipGravity > 2 || component.slip !== true ||
          !SLIPPERY_COMPONENT_TYPES.includes(component.t))) ||
      (component.groundSpeedLimit !== undefined &&
        (component.groundSpeedLimit < .25 || component.groundSpeedLimit > 12 ||
          !["mesh", "platform"].includes(component.t) || component.solid === false || component.slip === true)) ||
      (component.axis !== undefined && !axes.has(component.axis)) ||
      (component.travelSign !== undefined &&
        ((component.travelSign !== 1 && component.travelSign !== -1) ||
          !["mover", "rail", "ropeswing"].includes(component.t))) ||
      (component.floating !== undefined &&
        (typeof component.floating !== "boolean" || component.t !== "rail" ||
          (component.floating && (component.axis === "y" || (component.amp ?? 0) <= 0 || (component.speed ?? .6) <= 0)))) ||
      (component.travelPhase !== undefined && component.t !== "ropeswing") ||
      (component.curve !== undefined && !curves.has(component.curve)) ||
      (component.vkind !== undefined && !vertKinds.has(component.vkind)) ||
      (component.kind !== undefined && !kinds.has(component.kind)) ||
      (component.dkind !== undefined && !decorKinds.has(component.dkind)) ||
      (component.omni !== undefined && (component.t !== "enemy" || (component.foe !== "sentry" && component.foe !== "burst"))) ||
      (component.foe !== undefined && !foes.has(component.foe)) ||
      (component.carry !== undefined && (component.foe !== "carrier" || !CARRIED_KINDS.includes(component.carry))) ||
      ((component.wake !== undefined || component.aloft !== undefined || component.windup !== undefined || component.recovery !== undefined) && component.t !== "enemy") ||
      (component.boards !== undefined && component.t !== "speedpad" && component.t !== "checkpoint") ||
      (component.glide !== undefined && (component.t !== "wallpath" || component.containment !== true)) ||
      (component.trick !== undefined && !tricks.has(component.trick)) ||
      (component.dir !== undefined && !directions.has(component.dir)) ||
      (component.structureStyle !== undefined &&
        !structureStyles.has(component.structureStyle))
    )
      return null;
    if (
      (component.tex !== undefined &&
        (typeof component.tex !== "string" || !textureKinds.has(component.tex))) ||
      (component.t !== "mesh" && (component.opacity !== undefined || component.fog !== undefined || component.materialStyle !== undefined || (component.castShadow !== undefined && component.t!=="decor"))) ||
      (component.materialStyle !== undefined && !(
        (component.materialStyle === "crown-quartz" && (component.tex === undefined || component.tex === "solid")) ||
        (component.materialStyle === "unity-sand" && (component.tex === undefined || component.tex === "sand" || component.tex === 'sunny-sand')) ||
        ((component.materialStyle === "water" || component.materialStyle === "jungle-stream") && component.solid === false && (component.tex === undefined || component.tex === "solid" || component.tex === 'custard-water' || component.tex === 'custard-pool' || component.tex === 'waterslide-shallows')))) ||
      (component.emissive !== undefined && !EMISSIVE_COMPONENT_TYPES.includes(component.t) &&
        !(component.t === 'decor' && isNightworksSurface(component.dkind) && component.tex)) ||
      (component.emissive !== undefined &&
        (typeof component.emissive !== "string" || !/^#[0-9a-f]{6}$/i.test(component.emissive))) ||
      (component.opacity !== undefined &&
        (typeof component.opacity !== "number" || !Number.isFinite(component.opacity) || component.opacity < 0 || component.opacity > 1)) ||
      (component.color !== undefined &&
        (typeof component.color !== "string" ||
          !/^#[0-9a-f]{6}$/i.test(component.color))) ||
      (component.nm !== undefined &&
        (typeof component.nm !== "string" || component.nm.length > MAX_LEVEL_LABEL_LENGTH)) ||
      (component.plankPalette !== undefined &&
        (typeof component.plankPalette !== "string" || !/^[a-z0-9_-]{1,80}$/i.test(component.plankPalette))) ||
      (component.polePalette !== undefined &&
        (typeof component.polePalette !== "string" || !/^[a-z0-9_-]{1,80}$/i.test(component.polePalette))) ||
      (component.grp !== undefined &&
        (!Number.isSafeInteger(component.grp) || component.grp < 0 || component.grp > MAX_EDITOR_ID))
    )
      return null;
    if (
      component.layer !== undefined &&
      (!Number.isSafeInteger(component.layer) || component.layer < 0 || component.layer > MAX_EDITOR_ID)
    )
      return null;
    if (component.paint !== undefined && (source.toonPark !== undefined ? component.t !== "mesh" || !validToonPaint(component.paint)
      : !wearsShopifyPaint(component.t) || !validShopifyPaint(component.paint))) return null;
    if (component.copies !== undefined && (source.toonPark === undefined || component.t !== "mesh" || component.paint === undefined || component.outOfBounds || component.lethal ||
      !validCopies(component.copies))) return null;
    if (component.gravityTrack !== undefined && (!['mesh','vertramp'].includes(component.t) || component.solid === false || component.loopRadius !== undefined)) return null;
    if (component.coping !== undefined && (component.t !== 'rail' || typeof component.coping !== 'boolean')) return null;
    if (component.trip !== undefined && (component.t !== 'rail' || typeof component.trip !== 'boolean')) return null;
    if (component.smoothCollision !== undefined && (component.t !== 'mesh' || !component.normals)) return null;
    if (component.skateCamera !== undefined && (!['mesh','vertramp'].includes(component.t) || component.solid === false)) return null;
    if (component.breakable !== undefined) {
      if (component.t !== 'mesh' || component.solid !== false || component.invisible || component.outline ||
          component.materialStyle || !['glass', 'sign'].includes(component.breakable) || ++breakableCount > 128) return null;
    }
    if (component.breakGroup !== undefined) {
      if (!component.breakable || !Number.isSafeInteger(component.breakGroup) || component.breakGroup < 1 || component.breakGroup > MAX_EDITOR_ID) return null;
      const previous = breakGroups.get(component.breakGroup);
      if (previous && previous !== component.breakable) return null;
      breakGroups.set(component.breakGroup, component.breakable);
    }
    // A route belongs to a stone that waits for its cue; a patrolling stone has none.
    if (component.t === 'stone' && (component.cue !== undefined) !== (component.pts !== undefined)) return null;
    if (component.turning !== undefined && (component.t !== 'mesh' || component.solid !== false || !validTurning(component.turning) || component.breakable || component.outline ||
      source.toonPark !== undefined && component.paint !== undefined)) return null;
    // A bolt is set off like a stone, or strikes on a beat. A body that only its light shows is scenery that nothing else moves or batches.
    if ((component.t === 'bolt') !== (component.bolt !== undefined) || component.t === 'bolt' && !validBolt(component.bolt, component.cue)) return null;
    if (component.seen !== undefined && (component.t !== 'mesh' || component.solid !== false || !validFlashName(component.seen) ||
      component.cue || component.turning || component.breakable || component.outline || component.invisible || component.swimDepth !== undefined)) return null;
    if (component.cue !== undefined) {
      if (component.t === 'bolt' || component.t === 'torch') {
        if (!validCue(component.cue, true) || component.cue.hidden !== undefined || component.cue.holds) return null;
      } else if (component.t === 'stone') {
        if (!validCue(component.cue, true) || component.cue.holds || component.cue.visit || component.pts!.some((point, i) => point.length !== 3 ||
            i > 0 && Math.hypot(...point.map((value, k) => value - component.pts![i - 1][k])) < .01) || (component.speed ?? 20) <= 0) return null;
      // (an unseen wall may stand in his way for a moment, if it goes)
      } else if (component.t !== 'mesh' || !validCue(component.cue) || component.breakable || component.outline || component.invisible && (!(component.cue.to && component.cue.gone) || component.cue.holds) ||
        component.loopRadius !== undefined || component.cloudRoad || component.swimDepth !== undefined || component.bridgeSpan ||
        source.toonPark !== undefined && component.paint !== undefined ||
        component.cue.hidden && component.solid !== false && !component.cue.from) return null; // (a wall that nobody can see)
    }
    if (component.outOfBounds !== undefined && (component.t !== 'mesh' || component.solid === false || component.lethal === true)) return null;
    if (component.lethal !== undefined && (component.t !== 'mesh' || (component.solid === false&&
      component.materialStyle!=='water'&&component.materialStyle!=='jungle-stream'))) return null;
    if(component.swimDepth!==undefined&&(component.t!=='mesh'||component.solid!==false||component.lethal===true||
      !['water','jungle-stream'].includes(component.materialStyle??'')||!Number.isFinite(component.swimDepth)||component.swimDepth<2||component.swimDepth>100))return null;
    if (component.tide !== undefined) {
      if (component.swimDepth === undefined || component.materialStyle !== 'water' ||
          (component.tex ?? 'solid') !== 'solid' || component.turning || component.bridgeSpan ||
          component.invisible || component.outline || !validPoolTide(component.tide) ||
          tideIds.has(component.tide.id) || !Array.isArray(component.vertices) ||
          component.vertices.some((v, i, a) => i % 3 === 1 && v !== a[1])) return null;
      tideIds.add(component.tide.id);
    }
    if (component.drift !== undefined) {
      if (component.t !== 'crate' || !['wood', 'nitro', 'tnt'].includes(component.kind ?? 'wood') ||
          component.strapped || component.outline || component.invisible || component.bridgeSpan ||
          !validCrateDrift(component.drift)) return null;
      driftPools.add(component.drift.pool);
    }
    if(component.minefieldTrap!==undefined&&(component.t!=='rail'||!source.minefields?.some(f=>f.id===component.minefieldTrap)))return null;
    if(component.checkpointTrip!==undefined&&component.t!=='tumblezone')return null;
    if(component.openFloor!==undefined&&(component.t!=='decor'||!['roofedtemple','hollowcavebore'].includes(component.dkind??'')))return null;
    if(component.t==='decor'&&component.dkind==='hollowcavebore'&&component.pts!==undefined){
      if(++fittedCaveBores>512||!Array.isArray(component.pts)||component.pts.length<2||component.pts.length>32||
        (component.len??24)<=0||(component.len??24)>24.001||(component.phase??0)<0||
        (component.phase??0)+(component.len??24)/24>1.0001||![0,1,2].includes(component.vr??0)||
        component.pts.some(p=>!finiteTuple(p,2,5)))return null;
    }
    if(component.hangLock!==undefined&&(component.t!=='vertramp'||component.vert===false))return null;
    if (component.laneTurn !== undefined &&
        (component.t !== 'zone' || component.sideOn || !component.s ||
         (component.dir !== 'E' && component.dir !== 'W'))) return null;
    // A side-on vert is the analytic profile only: one straight axis-aligned
    // run with vertical lips. Its per-wall shape means nothing on any other part.
    if(component.sideOn!==undefined&&component.t==='zone'){
      // ...and a side-on ZONE is an east/west stretch played on one line.
      if(component.dir==='N'||component.dir==='S')return null;
    }else if(component.sideOn!==undefined){
      if(component.t!=='vertramp'||component.vert===false||component.pts!==undefined||
        (component.arc??90)!==90||(component.outerBank??0)!==0)return null;
      // The plain half lies along either axis. One wall, or a straight face
      // above the curve, is crossed east-west (as it is in a side-on zone).
      const turn=(component.vkind??'quarter')==='half'&&(component.lipRise??0)===0?90:180;
      if((((component.yaw??0)%turn)+turn)%turn!==0)return null;
    }
    for(const key of ['wallRise','wallDeck'] as const){
      const pair=component[key];
      if(pair===undefined)continue;
      if(component.sideOn!==true||!finiteTuple(pair,2)||pair.some(value=>value<0||value>60))return null;
    }
    if (component.t === 'vertramp' && component.axis === 'y' && component.amp !== undefined &&
        (!component.sideOn || component.rails || component.amp < 0 || component.amp > 60 ||
          (component.speed ?? .6) <= 0)) return null;
    if(component.wallRise&&(component.wallRise.some(value=>value>0&&value<.5)||Math.max(...component.wallRise)<=0))return null;
    if (component.loopKind !== undefined && (!['vertical','wall'].includes(component.loopKind) || component.loopRadius===undefined)) return null;
    if (component.loopSide !== undefined && (component.loopRadius === undefined ||
        !isSideLoopShape({ offset: component.loopOffset ?? 0, width: component.w ?? 0, kind: component.loopKind }))) return null;
    if (component.cloudRoad !== undefined && (!['platform','mesh','vertramp'].includes(component.t) ||
        component.solid===false&&component.t!=='platform' ||
        component.t==='platform'&&(!component.s||component.pts||component.s[0]<2||component.s[0]>32||component.s[2]<2||component.s[2]>24) ||
        component.t==='mesh'&&(!component.vertices||component.vertices.length<12||component.vertices.length%6!==0))) return null;
    if (component.loopRadius !== undefined || component.loopOffset !== undefined) {
      if (component.t !== "mesh" || !Number.isFinite(component.loopRadius) ||
          component.loopRadius! < 4 || component.loopRadius! > 80 ||
          !Number.isFinite(component.loopOffset) || Math.abs(component.loopOffset!) > 80 ||
          !Number.isFinite(component.w) || component.w! < 2 || component.w! > 40 ||
          component.solid === false || component.outline || component.vert === true ||
          (component.s !== undefined && component.s.some(scale => scale !== 1))) return null;
    }
    const meshFields = ["vertices", "indices", "normals", "uvs", "colors", "grindTopTriangles"] as const;
    const authoredMoving = (component.t === "mover" || component.t === "crumble") && meshFields.some(key => component[key] !== undefined);
    if (component.chutes !== undefined && component.t !== "conveyor") return null;
    if (component.pickupLift !== undefined && (component.t !== "mover" || authoredMoving)) return null;
    if (component.t !== "mesh" && !authoredMoving && meshFields.some(key => component[key] !== undefined)) return null;
    if (component.t === "mesh" || authoredMoving) {
      if (!finiteTuple(component.vertices, 9, 12_288) || component.vertices.length % 3 !== 0 ||
          component.vertices.some(value => Math.abs(value) > MAX_ABS)) return null;
      const vertexCount = component.vertices.length / 3;
      if (component.indices !== undefined &&
          (!finiteTuple(component.indices, 3, 12_288) || component.indices.length % 3 !== 0 ||
            component.indices.some(index => !Number.isSafeInteger(index) || index < 0 || index >= vertexCount)))
        return null;
      if (component.indices === undefined && component.vertices.length % 9 !== 0) return null;
      if (component.normals !== undefined &&
          (!finiteTuple(component.normals, component.vertices.length) || component.normals.some(value => Math.abs(value) > 1))) return null;
      if (component.uvs !== undefined &&
          (!finiteTuple(component.uvs, vertexCount * 2) || component.uvs.some(value => Math.abs(value) > MAX_ABS))) return null;
      if (component.colors !== undefined &&
          (!finiteTuple(component.colors, component.vertices.length) || component.colors.some(value => value < 0 || value > 1))) return null;
      const triangles = (component.indices?.length ?? vertexCount) / 3;
      if (component.grindTopTriangles !== undefined && (!Number.isSafeInteger(component.grindTopTriangles) ||
          component.grindTopTriangles < 0 || component.grindTopTriangles > triangles)) return null;
      const times = 1 + (component.copies?.length ?? 0);
      meshVertices += vertexCount * times;
      meshTriangles += triangles * times;
      if (meshVertices > 400_000 || meshTriangles > 400_000) return null;
      // Explicit buffers have their own vertex/face cap. Procedural expansion
      // is still charged to MAX_GENERATED_SAMPLES below.
      // AO UV channels share the bounded mesh-vertex allocation
      // (at most 6.4 MB for both extra Float32 buffers). Budget the three map
      // bindings per styled owner; the actual maps are shared once per Level.
      if (component.materialStyle === "unity-sand") aggregateSamples += 3;
    }
    if (component.trafficRoad !== undefined && (!migrate || component.t !== "vertramp")) return null;
    if (component.t === "worldmap" || component.t === "bonusplatform") {
      if (singletonKinds.has(component.t)) return null;
      singletonKinds.add(component.t);
      if (component.t === "worldmap") {
        if (source.ocean || (component.pts &&
            (!(component.pts.length===9||(component.pts.length>=11&&component.pts.length<=CAMPAIGN_MAP_HUBS.length)) || component.pts.some(point =>
              // The six-island route extends to x=1246, and the elevated
              // secret island reaches y=129. Keep editable hubs bounded.
              Math.abs(point[0]) > 1536 || Math.abs(point[1]) > 512 || Math.abs(point[3] ?? 0) > 256))))
          return null;
        if (component.pts) for (let i = 0; i < component.pts.length; i++) {
          for (let j = i + 1; j < component.pts.length; j++) {
            const a = component.pts[i], b = component.pts[j];
            if (Math.hypot(a[0] - b[0], a[1] - b[1], (a[3] ?? 0) - (b[3] ?? 0)) < 0.05)
              return null;
          }
        }
        aggregateSamples += 10_000;
      }
    }
    if (component.lipRise !== undefined &&
        (component.t !== 'vertramp' || component.lipRise < 0 || component.lipRise > 8)) return null;
    if (component.depthBias !== undefined && Math.abs(component.depthBias) > 8) return null;
    if (component.outerBank !== undefined &&
        (component.t !== 'vertramp' || component.outerBank < 0 || component.outerBank > 40)) return null;
    if(component.bridgeSpan){
      const length=Math.hypot(component.bridgeSpan[1][0]-component.bridgeSpan[0][0],component.bridgeSpan[1][2]-component.bridgeSpan[0][2]);
      aggregateSamples+=Math.min(320,Math.ceil(length/.58))*Math.max(12,(component.indices?.length??(component.vertices?.length??0)/3)/3);
    }
    const dynamic = !!component.tide || !!component.drift || !!component.bridgeSpan || dynamicKinds.has(component.t) ||
      (component.t === "rail" && (component.amp ?? 0) > 0) || component.cue !== undefined || component.turning !== undefined;
    if (dynamic && ++dynamicCount > 1024) return null;
    if (component.t === "checkpoint" && ++checkpointCount > 128) return null;
    if (["crate", "outline", "metal"].includes(component.t) && ++crateCount > 2048) return null;
    if (checkpointCount * crateCount > 250_000) return null;
    const decorKind = component.dkind;
    // Cached visual assets share both geometry and materials. A placement
    // transforms eight bounds corners, then bounds/spheres for at most two
    // LOD instances (26 samples). Keep 32 units; procedural or colliding
    // decorations retain the original charge and assembly-specific bounds.
    const cachedVisual = component.t === "decor" && component.scenerySolid === false &&
      !!decorKind && isJungleAsset(decorKind) && !isJungleAssembly(decorKind);
    aggregateSamples += cachedVisual ? 32 : component.t === "decor" ? 64 : dynamic
      ? 128 : ["crate", "outline", "metal"].includes(component.t) ? 32 : 8;
    if (component.t === "decor" && decorKind === "junglecup") aggregateSamples += 1100;
    // Each crushable shell owns its vertices so dents stay local to that can.
    if (component.t === "decor" && decorKind === "trashcan") aggregateSamples += 7_300;
    if (component.t === "decor" && decorKind === "waterparkportal") {
      if ((component.w??22)<2 || (component.w??22)>120 || (component.rise??12)<1 ||
          (component.rise??12)>80 || Math.abs(component.bank??0)>30 ||
          component.solid===true || component.scenerySolid===true) return null;
      aggregateSamples += WATERPARK_PORTAL_WORK;
    }
    if (component.t === "decor" && decorKind && isJungleAssembly(decorKind)) {
      const work = jungleAssemblyWork({
        dkind: decorKind,
        s: component.s,
        openFloor: component.openFloor,
      });
      // Masonry instances share geometry; their layout work is bounded
      // separately from standalone prop meshes. The native Jungle Ruins
      // capture emits 6,822 parts (7,460 conservative layout units).
      masonryWork += work;
      if (masonryWork > 12_000) return null;
      aggregateSamples += work * 8;
    }

    const pathKind = ["woodpath", "terrain", "vertramp", "wallpath", "rail", "trickrail", "pipe", "coastwall"].includes(component.t);
    let length = 0;
    let denseNodes = component.pts?.length ?? 2;
    if (component.pts) {
      for (let index = 1; index < component.pts.length; index++) {
        const before = component.pts[index - 1];
        const point = component.pts[index];
        length += Math.hypot(point[0] - before[0], point[1] - before[1],
          (point[3] ?? 0) - (before[3] ?? 0));
      }
      if (component.closed && component.pts.length > 2) {
        const first = component.pts[0];
        const last = component.pts[component.pts.length - 1];
        length += Math.hypot(first[0] - last[0], first[1] - last[1],
          (first[3] ?? 0) - (last[3] ?? 0));
      }
      if (pathKind && (length < 0.02 || length > MAX_PATH_LENGTH)) return null;
      // Every component currently evaluates its filleted outline during build,
      // and polygon triangulation can be quadratic for adversarial outlines.
      denseNodes = component.pts.reduce((sum, point) => sum + ((point[2] ?? 0) > 0.01 ? 7 : 1), 0);
      aggregateSamples += denseNodes;
      if (["platform", "wall", "pit"].includes(component.t)) {
        if (component.pts.length < 3 || component.pts.length > (component.t === "pit" ? MAX_POINTS : 512)) return null;
        polygonWork += denseNodes * denseNodes;
        if (polygonWork > 20_000_000) return null;
        const area = component.pts.reduce((sum, point, index, points) => {
          const next = points[(index + 1) % points.length];
          return sum + point[0] * next[1] - next[0] * point[1];
        }, 0);
        if (Math.abs(area) < 1e-6 || !simpleLevelPolygon(component.pts)) return null;
        aggregateSamples += denseNodes * (component.t === "pit" ? 4 : 16);
      }
    } else if (pathKind) {
      length = component.t === "woodpath" ? 24
        : component.t === "terrain" ? 40 : component.len ?? 30;
      if (length > MAX_PATH_LENGTH) return null;
    }
    // Match the actual generators, including fallback paths, spline overshoot,
    // closing edges, both berms, scaffold pieces and collision subdivisions.
    if (pathKind) {
      const curvedLength = length * (component.curve === "spline" ? 2 : 1);
      const nodes = component.pts?.length ?? 2;
      if (component.t === "woodpath") {
        aggregateSamples += Math.min(8192, Math.ceil(length / 0.35)) * 8;
        aggregateSamples += Math.ceil(curvedLength / Math.max(0.18, component.spacing ?? 0.55)) * 2;
        if (component.supports ?? component.scaffold) {
          const bays = Math.ceil(curvedLength / Math.max(1.5, component.baySpacing ?? 3.8));
          // (a path of n bays has n + 1 bents: one more charge covers the first of them)
          aggregateSamples += (bays + 1) * WOOD_PATH_CARPENTRY_MEMBERS_PER_BAY;
        }
        supportProbeCount += terrainSupportProbeCount(component, curvedLength);
        if (component.rails ?? component.scaffold) aggregateSamples += Math.ceil(curvedLength / 0.35) * 6;
      } else if (component.t === "terrain") {
        aggregateSamples += Math.max(8, Math.ceil(length / 1.5)) * 5;
        if (component.berms) aggregateSamples += Math.ceil(length / 0.25) * 8;
      } else if (component.t === "vertramp" || component.t === "pipe") {
        // Charge the authored resolution and lip/deck/outside-bank profile,
        // including the park's denser default, before geometry allocation.
        const profileVertices = vertRampProfileVertexCount(component, source.skatepark === true);
        aggregateSamples += Math.max(nodes * 7, Math.ceil(curvedLength / 1.6)) *
          Math.max(24 * (source.skatepark ? 3 : 1), profileVertices);
      } else if (component.t === "wallpath" || component.t === "coastwall") {
        const profileWork = component.wallHeights && component.pts ? Math.ceil(Math.max(
          Math.abs((component.pts[1][3] ?? 0) - (component.pts[0][3] ?? 0)),
          Math.abs((component.pts[1][3] ?? 0) + component.wallHeights[1] - (component.pts[0][3] ?? 0) - component.wallHeights[0]),
        ) / .6) : 0;
        aggregateSamples += Math.max(nodes * 7, Math.ceil(curvedLength / 0.6), profileWork) * 8;
      } else {
        aggregateSamples += nodes * 7 * 8;
      }
    }
    if (hasTerrainSupports) {
      const triangles = terrainSupportGroundTriangles(component, length, denseNodes, source.skatepark === true);
      supportGroundTriangles += triangles;
      supportOverlapTriangles += component.t === "mesh" ? terrainSupportMeshOverlap(component) : triangles;
      if (supportProbeCount * supportOverlapTriangles > MAX_TERRAIN_SUPPORT_TRIANGLE_TESTS ||
          supportProbeCount * supportGroundTriangles > MAX_TERRAIN_SUPPORT_RAW_TRIANGLES) return null;
    }
    if((['coast-timber','creek-raft','bridge-timber','bridge-ice'].includes(component.tex??'')||
      (component.t==='crumble'&&(!component.tex||component.tex==='wood'||component.tex==='plank')))&&
      ['platform','crumble','mover'].includes(component.t)&&!component.pts){
      const depth=component.s?.[2]??(component.t==='platform'?8:component.t==='mover'?6:3);
      if(depth>MAX_PATH_LENGTH)return null;
      aggregateSamples+=estimateCarlisleTimberWork(depth,component.t!=='platform'||component.tex==='bridge-timber'||component.tex==='bridge-ice',component.s?.[0]??8)*(component.tex==='bridge-ice'?2:1);
    }
    if (aggregateSamples > MAX_GENERATED_SAMPLES) return null;
    // Polygon walls and spun slabs use the complete scanline collider below.
    // Charge every tested edge and generated interval, even when a footprint
    // is so thin that the old builder skipped all its spans.
    let wallFootprint: [number, number][] | undefined;
    if (component.t === "wall" && component.pts)
      wallFootprint = roundCorners(component.pts, true).map(point => [point.x, point.z]);
    else if (!component.pts && (
        (["platform", "wall"].includes(component.t) && (component.yaw ?? 0) % 90 !== 0) ||
        (["trampoline", "speedpad"].includes(component.t) && Math.abs((component.yaw ?? 0) % 180) >= 0.001))) {
      const size = component.s ?? (component.t === "wall" ? [8, 4, 1] :
        component.t === "platform" ? [8, 1, 8] : [5, 0.45, 5]);
      wallFootprint = rectCorners(size[0], size[2], component.yaw ?? 0);
    }
    if (wallFootprint) {
      wallScanWork += wallSlabWork(wallFootprint);
      if (wallScanWork > 2_000_000) return null;
      aggregateSamples += wallSlabAllocation(wallFootprint) * 4;
      if (aggregateSamples > MAX_GENERATED_SAMPLES) return null;
    }
    for (const key of booleanKeys)
      if (component[key] !== undefined && typeof component[key] !== "boolean")
        return null;
    if (
      (component.s && component.s.some((number) => number < 0.0001)) ||
      (component.widths && component.widths.some((number) => number <= 0)) ||
      (component.radius !== undefined && component.radius < 0) ||
      (component.coverage !== undefined &&
        (component.coverage < 0.1 || component.coverage > 1))
    )
      return null;
    if(component.cameraPresentationOnly!==undefined&&(component.t!=="camnode"||!component.cameraView))return null;
    if (component.cameraView && (component.t !== "camnode" || !component.s)) return null;
    if (component.solidSides !== undefined && (component.t !== "mesh" || component.solid === false)) return null;
    if (component.sweptLanding !== undefined && (component.t !== "mesh" || component.solid === false)) return null;
    if (component.crawlUnder !== undefined && (component.t !== "platform" || component.pts || component.bridgeSpan ||
        component.dkind || component.cloudRoad || (component.yaw ?? 0) % 90 !== 0 || (component.s?.[1] ?? 1) <= .25)) return null;
    if (component.arcSteps !== undefined && (component.t !== "vertramp" ||
        !Number.isInteger(component.arcSteps) || component.arcSteps < 8 || component.arcSteps > 48)) return null;
    if (component.cameraPosition !== undefined || component.cameraTarget !== undefined || component.cameraFov !== undefined || component.cameraAspect !== undefined || component.cameraFollowDistance !== undefined || component.cameraKeepDistance !== undefined || component.cameraFollowCourse !== undefined || component.cameraTelephoto !== undefined || component.cameraEaseSteps !== undefined || component.cameraIntroDistance !== undefined || component.cameraFollowTargetHeight !== undefined || component.cameraFollowLead !== undefined) {
      if (component.t !== "camnode" || !component.cameraView || !component.s) return null;
      if (!!component.cameraPosition !== !!component.cameraTarget) return null;
      if (component.cameraFollowDistance !== undefined && (!component.cameraPosition || component.cameraFollowDistance < 2 || component.cameraFollowDistance > 100)) return null;
      if (component.cameraKeepDistance && component.cameraFollowDistance === undefined) return null;
      if (component.cameraFollowCourse && (!component.cameraPresentationOnly || !component.cameraPosition)) return null;
      if (component.cameraTelephoto && !component.cameraKeepDistance) return null;
      if (component.cameraEaseSteps && component.cameraFollowDistance === undefined) return null;
      if (component.cameraFollowTargetHeight !== undefined && (component.cameraFollowDistance === undefined || component.cameraFollowTargetHeight < 0 || component.cameraFollowTargetHeight > 8)) return null;
      if (component.cameraFollowLead !== undefined && (component.cameraFollowDistance === undefined || component.cameraFollowLead < 0 || component.cameraFollowLead > .7)) return null;
      if (component.cameraIntroDistance !== undefined && (component.cameraFollowDistance === undefined || component.cameraIntroDistance < 0 || component.cameraIntroDistance > 100)) return null;
      if (component.cameraPosition && component.cameraTarget &&
          Math.hypot(...component.cameraPosition.map((v, i) => v - component.cameraTarget![i])) < 0.01) return null;
      if (component.cameraFov !== undefined && (!Number.isFinite(component.cameraFov) || component.cameraFov < 10 || component.cameraFov > 120)) return null;
      if (component.cameraAspect !== undefined && (!Number.isFinite(component.cameraAspect) || component.cameraAspect < 0.5 || component.cameraAspect > 3 || component.cameraFov === undefined)) return null;
    }
    switch (component.t) {
      case "ramp":
        if ((component.len ?? 10) < 1 || (component.w ?? 8) < 1) return null;
        break;
      case "pipe":
      case "vertramp":
        if (
          (!component.pts && (component.len ?? 30) < 4) ||
          (component.rise ?? 6) < (component.vert === false ? 0.1 : 0.5) ||
          (component.w ?? 3) < 0 ||
          (component.arc !== undefined &&
            (component.arc < 5 || component.arc > 90)) ||
          (component.deck ?? 0) < 0 ||
          (component.bank ?? 0) < 0
        )
          return null;
        break;
      case "coastwall":
      case "wallpath":
        if (
          (component.pts !== undefined && component.pts.length < 2) ||
          (!component.pts && (component.len ?? 30) < 1) ||
          (component.w ?? 1.2) < 0.1 ||
          (component.rise ?? 5) < 0.2 ||
          (component.collisionHeight ?? component.rise ?? 5) < 0.2
        )
          return null;
        break;
      case "crumble":
        if ((component.shake ?? 0.7) < 0 || (component.speed ?? 30) < 2)
          return null;
        break;
      case "enemy":
        if ((component.range ?? 5) < 0 || (component.speed ?? 3) < 0 ||
            (component.windup ?? 1) < .25 || (component.windup ?? 1) > 5 ||
            (component.recovery ?? 1) < .25 || (component.recovery ?? 1) > 8 ||
            (component.wake ?? 1) <= 0 || (component.cycle ?? 1) <= 0 || (component.amp ?? 1) <= 0 ||
            (component.phase ?? 0) < 0 || (component.phase ?? 0) > 60)
          return null;
        if(component.kookRole!==undefined&&(!['lookout','gunner'].includes(component.kookRole)||
          component.foe!==(component.kookRole==='lookout'?'grunt':'sentry')))return null;
        if(component.alertGroup!==undefined&&(!Number.isSafeInteger(component.alertGroup)||component.alertGroup<0||component.alertGroup>9999||!component.kookRole))return null;
        break;
      case "mover":
        // On an ellipse a negative speed goes round the other way.
        if ((component.amp ?? 4) < 0 || (component.speed ?? 0.6) < 0 && !component.orbit)
          return null;
        if (component.pickupLift && (component.axis !== "y" || component.orbit || component.spin ||
            component.bounce !== undefined || component.pts || component.dkind || component.lit ||
            (component.s && (component.s[0] < 2.4 || component.s[1] > 1 || component.s[2] < 2.4))))
          return null;
        break;
      case "conveyor": {
        const size = component.s ?? [8, 0.5, 4];
        if (size.some((v) => !(v > 0)) || size[0] > 200 || size[1] > 16 || size[2] > 200)
          return null;
        if (component.speed !== undefined && !Number.isFinite(component.speed))
          return null;
        break;
      }
      case "phasepad":
        if (
          (component.cycle ?? 4) < 0.5 ||
          !validTurns(component) ||
          (component.amp ?? 0.5) < 0.1 ||
          (component.amp ?? 0.5) > 0.9
        )
          return null;
        break;
      case "slotstep": {
        const size = component.s ?? [3, 0.5, 5], cycle = component.cycle ?? 4;
        if (cycle < 0.5 || !validTurns(component) || component.amp !== undefined ||
            size.some((v) => !(v > 0)) || size[0] > 40 || size[1] > 4 || size[2] > 24 ||
            (component.slide !== undefined && !(component.slide > 0 && component.slide <= slotStepMaxSlide(cycle, component.beats ?? 2))))
          return null;
        break;
      }
      case "crusher":
        if ((component.cycle ?? 3.2) < 0.5) return null;
        break;
      case "rail":
        if (
          (!component.pts && (component.len ?? 12) < 1) ||
          (component.amp ?? 0) < 0 ||
          (component.speed ?? 0.6) < 0 ||
          (component.wobble ?? 1) < 0 || (component.wobble ?? 1) > 1
        )
          return null;
        break;
      case "trickrail":
        if (!component.pts && (component.len ?? 12) < 1) return null;
        break;
      case "rope":
        if (
          (component.len ?? 12) < 2 ||
          (component.amp ?? 1.2) < 0.1 ||
          (component.shake ?? 3) < 0.2
        )
          return null;
        break;
      case "ladder":
      case "ropeladder":
      case "rigging": {
        const length = component.len ?? LADDER.length;
        if (length < LADDER.min || length > LADDER.max) return null;
        if (component.t === "ladder") break;
        const net = component.t === "rigging";
        const amp = component.amp ?? (net ? RIGGING.swing : LADDER.swing);
        if (amp < 0 || (!net && amp === 0) || amp > LADDER.maxSwing ||
            (component.speed ?? 0) < 0 || (component.speed ?? 0) > LADDER.maxSpeed) return null;
        if (net) {
          const width = component.w ?? RIGGING.width;
          if (width < RIGGING.minWidth || width > RIGGING.maxWidth) return null;
          // One braided tube, a single lashed row and a short banded yard.
          // The other rows and columns reuse those vertices.
          aggregateSamples += (Math.max(24, Math.ceil(length * 2)) + 1) * 9 +
            Math.round(width / RIGGING.cell) * 14 + 640;
          if (aggregateSamples > MAX_GENERATED_SAMPLES) return null;
        }
        break;
      }
      case "ropeswing":
        if (
          (component.len ?? 6) < 2 ||
          (component.amp ?? 0.85) < 0.1 ||
          (component.range ?? 0) < 0 ||
          (component.cycle ?? 0.5) < 0
        )
          return null;
        break;
      case "stone":
        if (
          (component.range ?? 20) < 1 ||
          (component.speed ?? 6) < 0 ||
          (component.radius ?? 0.9) < 0.2
        )
          return null;
        break;
      case "pendulum":
        if (
          (component.len ?? 5) < 1 ||
          (component.amp ?? 1) < 0.1 ||
          (component.speed ?? 1.6) < 0.2
        )
          return null;
        break;
      case "firetiki":
        if ((component.range ?? 7.1) < 1 || (component.range ?? 7.1) > 16 ||
            (component.cycle ?? 7.8) < 4 || (component.cycle ?? 7.8) > 30 ||
            (component.amp ?? 28) < 0 || (component.amp ?? 28) > 60 ||
            (component.w ?? 1) < .4 || (component.w ?? 1) > 3) return null;
        break;
      case "torch":
        if ((component.rise ?? 2.2) < 0 || (component.w ?? 1) < 0.2 || component.cold !== undefined && (typeof component.cold !== 'boolean' || !component.cue))
          return null;
        break;
      case "terrain":
        if ((component.w ?? 12) < 1 || (component.amp ?? 0.45) < 0)
          return null;
        break;
      case "woodpath":
        if (
          (component.w ?? 6) < 0.8 ||
          (component.spacing ?? 0.55) < 0.18 ||
          (component.baySpacing ?? 3.8) < 1.5 ||
          (component.supportDepth ?? component.rise ?? 3) < 0.8
        )
          return null;
        break;
      case "trampoline":
        if ((component.speed !== undefined && component.speed <= 0) || (component.amp ?? 1.25) < 1)
          return null;
        break;
      case "speedpad":
        if ((component.speed ?? 48) <= 0 || (component.cycle ?? 3.9) <= 0)
          return null;
        break;
      case "trickgate":
        if ((component.radius ?? 2.2) < 0.8) return null;
        break;
      case "grindosaurus":
        if ((component.range ?? 4) < 0 || (component.speed ?? 1.5) < 0)
          return null;
        break;
      case "camnode":
        if ((component.radius ?? 0) < 0) return null;
        break;
    }
    if (component.t === 'decor' && component.dkind === 'braidedrope') {
      const size=component.s??[.24,.24,8];
      if(size[0]<.02||size[0]>4||size[1]<.02||size[1]>4||size[2]<.1||size[2]>2000)return null;
      aggregateSamples+=(Math.min(96,Math.max(24,Math.ceil(size[2]*2)))+1)*9;
      if(aggregateSamples>MAX_GENERATED_SAMPLES)return null;
    }
    if (component.t === "decor" && component.dkind === "vines") {
      const strands = component.n ?? 3;
      if (strands < 1 || strands > 64) return null;
      aggregateSamples += Math.ceil(strands);
      if (aggregateSamples > MAX_GENERATED_SAMPLES) return null;
    }
  }
  for (const pool of driftPools) if (!tideIds.has(pool)) return null;
  if (
    source.groups !== undefined &&
    (!Array.isArray(source.groups) ||
      source.groups.length > MAX_GROUPS ||
      !source.groups.every(
        (group) =>
          group &&
          hasOnlyKeys(group, new Set(["id", "parent", "nm", "editorOnly"])) &&
          Number.isSafeInteger(group.id) &&
          group.id >= 0 && group.id <= MAX_EDITOR_ID &&
          (group.parent === undefined ||
            (Number.isSafeInteger(group.parent) && group.parent >= 0 && group.parent <= MAX_EDITOR_ID)) &&
          (group.nm === undefined ||
            (typeof group.nm === "string" && group.nm.length <= MAX_LEVEL_LABEL_LENGTH)) &&
          (group.editorOnly === undefined || typeof group.editorOnly === "boolean"),
      ))
  )
    return null;
  if (
    source.layers !== undefined &&
    (!Array.isArray(source.layers) ||
      source.layers.length > MAX_GROUPS ||
      !source.layers.every(
        (layer) =>
          layer &&
          hasOnlyKeys(layer, new Set(["id", "name", "locked"])) &&
          Number.isSafeInteger(layer.id) &&
          layer.id >= 0 && layer.id <= MAX_EDITOR_ID &&
          typeof layer.name === "string" && layer.name.length <= MAX_LEVEL_LABEL_LENGTH &&
          (layer.locked === undefined || typeof layer.locked === "boolean"),
      ))
  )
    return null;
  if (
    (source.layers?.length ?? 0) + (source.groups?.length ?? 0) > MAX_GROUPS ||
    (source.layers &&
      new Set(source.layers.map((layer) => layer.id)).size !== source.layers.length)
  )
    return null;
  try {
    // A legal legacy input can grow during migration (required furniture,
    // layer groups and per-node widths) or generate coordinates outside the
    // format bounds. The canonical result must satisfy the same complete
    // contract as the next import, including serialized size and clone work.
    if (migrate)
      return normalizeLevelDataFields(cloneBoundedLevelJson(migrateCustomLevel(source, options)), false);
    const normalized = source;
    const groups = groupIndex(normalized);
    for (const start of normalized.groups ?? []) {
      let depth = 0;
      let current: CustomGroup | undefined = start;
      while (current?.parent !== undefined) {
        if (++depth > 64) return null;
        current = groups.get(current.parent);
      }
    }
    return normalized;
  } catch {
    return null;
  }
}

const validLevelId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-z0-9_-]{1,80}$/i.test(id) &&
  !FORBIDDEN_JSON_KEYS.has(id);

/** Validate the entire replacement first; invalid packs never erase local work. */
export function normalizeUserLevelEntries(value: unknown): LevelEntry[] | null {
  if (!Array.isArray(value) || value.length > MAX_USER_LEVELS ||
      Object.getPrototypeOf(value) !== Array.prototype) return null;
  const ownKeys = Reflect.ownKeys(value);
  if (ownKeys.length !== value.length + 1) return null;
  for (let i = 0; i < value.length; i++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
    if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) return null;
  }
  const out: LevelEntry[] = [];
  const ids = new Set<string>();
  let bytes = 2; // JSON array brackets, plus separators below
  try {
    for (const input of value) {
      let normalized: LevelEntry;
      let entryBytes: number;
      const retained = CANONICAL_USER_ENTRIES.get(input);
      if (retained) {
        // A caller can reuse an immutable registry snapshot, but cannot forge
        // this identity by freezing an unchecked object or sharing its data.
        if (ids.has(input.id)) return null;
        normalized = input;
        entryBytes = retained.bytes;
      } else {
        const entry = cloneBoundedLevelJson(input) as LevelEntry | null;
        if (!entry || Array.isArray(entry) ||
            !hasOnlyKeys(entry, new Set(["id", "name", "data"])) ||
            !validLevelId(entry.id) || typeof entry.name !== "string" ||
            entry.name.length > MAX_LEVEL_LABEL_LENGTH || ids.has(entry.id)) return null;
        // Compare stock fingerprints before changing crate coordinates or
        // their revision. The chosen runtime/editor copy expands afterwards;
        // registry reads and saves keep the recoverable authoring archive.
        const stock = builtins().some(builtin => builtin.id === entry.id && builtin.data) &&
          isPublishedStockLevel(entry);
        const data = stock ? entry.data : normalizeLevelDataFields(entry.data, true, { crateLayout: false });
        if (!data) return null;
        // Preserve stock crate data for its exact archive fingerprint. The
        // resolved source and editable copies use the current crate types.
        if (stock) for (const component of data.components) {
          if ('loopRequired' in component) delete component.loopRequired;
        }
        normalized = { id: entry.id, name: cleanLevelName(entry.name), data };
        if (stock) SOURCE_STOCK_ARCHIVES.add(normalized);
        entryBytes = new TextEncoder().encode(JSON.stringify(normalized)).byteLength;
      }
      bytes += entryBytes + (out.length ? 1 : 0);
      if (bytes > MAX_LEVEL_PACK_BYTES) return null;
      ids.add(normalized.id);
      out.push(normalized);
    }
    return out;
  } catch {
    return null;
  }
}

/** A list snapshot of immutable registry entries. Use getEditData to obtain
 * an editable level copy; use saveUserLevel/setUserLevels to publish changes. */
export function getUserLevels(): LevelEntry[] {
  if (USER_CACHE) return [...USER_CACHE];
  let list: LevelEntry[] = [];
  let original: string | null = null;
  let incomplete = false;
  try {
    const text = libraryText(original = localStorage.getItem(USER_KEY) ?? "[]");
    if (levelJsonTextWithinLimits(text, MAX_LEVEL_PACK_BYTES, 14)) {
      const raw: unknown = JSON.parse(text);
      if (Array.isArray(raw) && raw.length <= MAX_USER_LEVELS) {
        // Recover valid entries from older/corrupt local stores individually.
        // Whole-pack imports use the atomic path below instead.
        const ids = new Set<string>();
        for (const item of raw) {
          const entry = normalizeUserLevelEntries([item])?.[0];
          if (entry && !ids.has(entry.id)) {
            ids.add(entry.id);
            list.push(entry);
          } else incomplete = true;
        }
      } else incomplete = true;
    } else incomplete = true;
  } catch {
    /* corrupt/unavailable store cannot break boot */
    incomplete = true;
  }
  if (incomplete && original !== null) unreadUserLibrary = original;
  try { takeBackPackedLibraries(list); } catch { /* no storage: nothing was moved aside */ }
  USER_CACHE = list.map(retainUserLevelEntry);
  return [...USER_CACHE];
}

export function setUserLevels(list: LevelEntry[]): boolean {
  return writeUserLevels(list, false);
}

/** A remote replacement is atomic even when browser storage is full. Editor
 * saves still retain an exportable session copy through setUserLevels. */
export function restoreUserLevels(list: LevelEntry[]): boolean {
  return writeUserLevels(list, true);
}

function storeUserLibrary(json: string): void {
  const store = () => {
    try { localStorage.setItem(USER_KEY, json); }
    catch {
      // (More detail than getUserLevels accepts would be stored and never come back: no better than no room.)
      if (!levelJsonTextWithinLimits(json, MAX_LEVEL_PACK_BYTES, 14)) throw new Error('Too much detail to be read back');
      localStorage.setItem(USER_KEY, packLibrary(json));
    }
  };
  const returned = returnedLibraries.map(key => [key, localStorage.getItem(key)] as const);
  try { store(); }
  catch (error) {
    // Where the store has no room for both, the new text takes the place of the one whose levels it now holds.
    if (!returned.length) throw error;
    for (const [key] of returned) localStorage.removeItem(key);
    try { store(); } catch { for (const [key, text] of returned) if (text !== null) localStorage.setItem(key, text); throw error; }
  }
  for (const key of returnedLibraries.splice(0)) localStorage.removeItem(key);
}

function writeUserLevels(list: LevelEntry[], requirePersistence: boolean): boolean {
  if (USER_CACHE === null) getUserLevels();
  const normalized = normalizeUserLevelEntries(list);
  if (!normalized) {
    if (!requirePersistence) LAST_USER_WRITE_OK = false;
    return false;
  }
  const replacement = normalized.map(retainUserLevelEntry);
  try {
    // Never overwrite the only copy of entries a newer parser cannot read.
    // A failed backup leaves the original library on disk and the new edit
    // exportable in this session, following the existing quota-failure rules.
    if (unreadUserLibrary !== null) {
      let a = 2166136261, b = 2246822519;
      for (let i = 0; i < unreadUserLibrary.length; i++) {
        a = Math.imul(a ^ unreadUserLibrary.charCodeAt(i), 16777619);
        b = Math.imul(b ^ unreadUserLibrary.charCodeAt(i), 3266489917);
      }
      const recoveryKey = `${USER_KEY}Recovery.v1:${unreadUserLibrary.length}:${a >>> 0}:${b >>> 0}`;
      const existing = localStorage.getItem(recoveryKey);
      if (existing !== null && existing !== unreadUserLibrary) throw new Error('Recovery archive key collision');
      if (existing === null) localStorage.setItem(recoveryKey, unreadUserLibrary);
    }
    // Frozen entries have stable serialization as well as stable validation.
    // Assemble the bounded pack without traversing every untouched scene.
    const json = `[${replacement.map(entry => CANONICAL_USER_ENTRIES.get(entry)!.json).join(",")}]`;
    storeUserLibrary(json);
    unreadUserLibrary = null;
    USER_CACHE = replacement;
    LAST_USER_WRITE_OK = true;
  } catch {
    if (requirePersistence) return false;
    // An edit remains available to export; a failed restore keeps the prior library.
    USER_CACHE = replacement;
    LAST_USER_WRITE_OK = false;
  }
  return LAST_USER_WRITE_OK;
}

export function userLevelStorageHealthy(): boolean {
  return LAST_USER_WRITE_OK;
}

// Only exact published Custard snapshots follow the
// current source. The second v1 signature includes parser water tags.
// Names, component metadata and every coordinate are part of both hashes;
// an edited or renamed local copy remains the player's authored level.
const CUSTARD_CARVING_SNAPSHOTS = [
  { length: 3111245, a: 0x56d3de51, b: 0x9e9d8f25 },
  { length: 3111533, a: 0xe38da879, b: 0x9bcdbc1d },
  { length: 1208879, a: 0x1f403b53, b: 0x72a1667b },
  { length: 1508766, a: 0x83f4c9bc, b: 0x440d0304 },
  { length: 6077529, a: 0x474a5f5c, b: 0x690291e6 },
  { length: 6216783, a: 0x7b132118, b: 0x929a7a02 },
  // Exact Chrome captures differ only at three V8 atan2 rounding boundaries.
  { length: 6216783, a: 0x54f4953a, b: 0x9b8e3468 },
  { length: 6216791, a: 0xcdaeb9d, b: 0x950b14ed },
  { length: 6216791, a: 0xebc32513, b: 0x962c7dc7 },
] as const;
const CUSTARD_SNAPSHOT_CACHE = new WeakMap<object, boolean>();
export function isOriginalCustardCreek(entry: LevelEntry): boolean {
  if (entry.id !== "custard-creek" || entry.name !== "Custard Creek" ||
      entry.data?.name !== "Custard Creek") return false;
  const cacheable = CANONICAL_USER_DATA.has(entry.data);
  const cached = cacheable ? CUSTARD_SNAPSHOT_CACHE.get(entry.data) : undefined;
  if (cached !== undefined) return cached;
  const json = JSON.stringify(entry.data);
  let a = 2166136261, b = 2246822519;
  if (CUSTARD_CARVING_SNAPSHOTS.some(snapshot => snapshot.length === json.length))
    for (let i = 0; i < json.length; i++) {
      const code = json.charCodeAt(i);
      a = Math.imul(a ^ code, 16777619);
      b = Math.imul(b ^ code, 3266489917);
    }
  const pristine = CUSTARD_CARVING_SNAPSHOTS.some(snapshot =>
    snapshot.length === json.length && snapshot.a === (a >>> 0) && snapshot.b === (b >>> 0));
  if (cacheable) CUSTARD_SNAPSHOT_CACHE.set(entry.data, pristine);
  return pristine;
}

// Only exact previously published snapshots follow the new source. Any
// authored geometry, metadata or name change keeps the player's local copy.
const SKY_BRIDGE_SNAPSHOTS = [
  [3560, 2625946987, 4006427273], [3602, 3548812583, 3344214389],
  [295314, 2571905729, 1013289071], [212031, 3376620613, 487422001],
  [211525, 1134995033, 2498548093],
  // The crate-size release could persist these exact stock copies with its
  // revision marker. Recognize the complete migrated values too; never strip
  // arbitrary metadata or round positions to make an edited level match.
  [3584, 3553980668, 163324630], [3626, 3704334736, 2171666218],
  [295338, 851369126, 2368776784], [212055, 3828061170, 1256867982],
  [211549, 1211357326, 989712354],
] as const;
export function isOriginalSkyBridge(entry: LevelEntry): boolean {
  if (entry.id !== 'sky' || entry.name !== 'Sky Bridge' || ![48,211,304].includes(entry.data?.components.length ?? 0)) return false;
  const json = JSON.stringify(entry.data);
  if (!SKY_BRIDGE_SNAPSHOTS.some(([length]) => length === json.length)) return false;
  let a = 2166136261, b = 2246822519;
  for (let i=0; i<json.length; i++) {
    a = Math.imul(a ^ json.charCodeAt(i), 16777619);
    b = Math.imul(b ^ json.charCodeAt(i), 3266489917);
  }
  return SKY_BRIDGE_SNAPSHOTS.some(([length, x, y]) =>
    length === json.length && x === (a >>> 0) && y === (b >>> 0));
}

const originalRipcordSnapshots = new Map<boolean, string>();
const ORIGINAL_RIPCORD_CACHE = new WeakMap<CustomLevelData, boolean>();
/** Only an exact untouched former river follows the easier source in its slot. */
export function isOriginalRipcordRiver(entry: LevelEntry): boolean {
  if (entry.id !== 'rumblewater-run' || entry.name !== levelSources().RUMBLEWATER_RUN_LEVEL.name || !entry.data) return false;
  const cacheable = CANONICAL_USER_DATA.has(entry.data), cached = ORIGINAL_RIPCORD_CACHE.get(entry.data);
  if (cacheable && cached !== undefined) return cached;
  const crateLayout = entry.data.crateLayoutRevision === 1;
  if (!originalRipcordSnapshots.has(crateLayout)) originalRipcordSnapshots.set(crateLayout,
    JSON.stringify(normalizeLevelDataFields(cloneBoundedLevelJson(levelSources().RUMBLEWATER_RUN_LEVEL), true, { crateLayout })));
  const pristine = JSON.stringify(entry.data) === originalRipcordSnapshots.get(crateLayout);
  if (cacheable) ORIGINAL_RIPCORD_CACHE.set(entry.data, pristine);
  return pristine;
}

const EDGE_DEFAULT_UPGRADES = new WeakMap<CustomLevelData, {id:string;name:string;value:LevelEntry|null}>();
function edgeDefaultUpgrade(entry: LevelEntry): LevelEntry | null {
  const builtin = builtins().find(level => level.id === entry.id);
  if (!builtin || !entry.data) return null;
  const cacheable = CANONICAL_USER_DATA.has(entry.data), cached = EDGE_DEFAULT_UPGRADES.get(entry.data);
  if (cacheable && cached?.id === entry.id && cached.name === entry.name) return cached.value;
  const value = upgradeKnownEdgeDefaults(entry, builtin);
  if (cacheable) EDGE_DEFAULT_UPGRADES.set(entry.data, {id:entry.id,name:entry.name,value});
  return value;
}

function followsBuiltinSource(entry: LevelEntry, builtin: LevelEntry): boolean {
  if (entry.data?.edgeGrindingRevision === 1) return false;
  return !!builtin.data && SOURCE_STOCK_ARCHIVES.has(entry) ||
    isOriginalRipcordRiver(entry) ||
    isOriginalTestCourse(entry) || isOriginalCustardCreek(entry) || isOriginalSkyBridge(entry);
}

/**
 * Built-ins first (in their fixed order), then user levels in the order they
 * were added. A built-in that has been EDITED is stored under its own id, and
 * replaces itself in place — same row, same slot, so editing Jungle Ruins
 * gives you back Jungle Ruins and not a second thing beside it. The hand-coded
 * builder is still there underneath: drop the entry and the original returns.
 */
export function levelList(): LevelEntry[] {
  const user = getUserLevels();
  const edited = new Map(user.map((l) => [l.id, l]));
  const out = builtins().map((builtin) => {
    let override = edited.get(builtin.id);
    if (!override || followsBuiltinSource(override, builtin)) return builtin;
    // Rename the stock title on older editor overrides while keeping their geometry.
    if (builtin.id==='jungle-gate-run' && override.name==='Jungle Gate Run')
      override = {...override,name:builtin.name,data:override.data?{...override.data,name:builtin.name}:undefined};
    const edgeUpgrade = edgeDefaultUpgrade(override);
    if (edgeUpgrade) return edgeUpgrade;
    // Old edited copies predate semantic HUD metadata. Inherit only a missing
    // built-in presentation tag without mutating the saved object; an explicit
    // tag on the override remains authoritative.
    if (builtin.data?.hudMode && override.data && !override.data.hudMode)
      return {
        ...override,
        data: { ...override.data, hudMode: builtin.data.hudMode },
      };
    return override;
  });
  // Retired built-in overrides may remain in local/exported editor archives,
  // but must not resurrect a deleted game level as a new custom menu row.
  for (const u of user) {
    if (!isBuiltin(u.id) && !isRetiredCourse(u.id) && !RETIRED_PUZZLE_IDS.has(u.id) && !RETIRED_ISLAND_HOPPER_IDS.has(u.id) && !RETIRED_DESCENT_IDS.has(u.id) && u.id !== "jungle-cliff" && u.id !== "splat-valley") out.push(u);
  }
  return out;
}

/** True when this built-in has been edited and is building from data. */
export function isOverridden(id: string): boolean {
  const builtin = builtins().find(entry => entry.id === id);
  return !!builtin && getUserLevels().some(entry => entry.id === id &&
    !followsBuiltinSource(entry, builtin) && edgeDefaultUpgrade(entry) !== builtin);
}

export function findLevel(id: string): LevelEntry | null {
  const levels = levelList();
  const exact = levels.find((level) => level.id === id);
  if (exact) return exact;
  // Archived beach/island selections now open the combined Beachside course.
  return id === "beachside-run" || id === 'island-hopper'
    ? levels.find((level) => level.id === "beachfront") ?? null
    : null;
}

/** Lowest free "uN" — stable across sessions, never reuses a live id. */
export function newLevelId(): string {
  const taken = new Set(levelList().map((l) => l.id));
  for (let n = 1; ; n++) if (!taken.has(`u${n}`)) return `u${n}`;
}

/** A menu-safe name: non-empty, whitespace-collapsed, length-capped. */
export function cleanLevelName(name: string): string {
  const t = String(name ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48); // (the longest of the game's own has 43)
  return t || "Untitled";
}

/** Validate one transaction snapshot; no caller-owned object is trusted or
 * retained. Names undergo existing-data migration before requested-title
 * migration, matching the exported-wrapper import ordering. */
export function prepareUserLevelChange(entry: LevelEntry): PreparedUserLevelChange | null {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
  const prototype = Object.getPrototypeOf(entry);
  if (prototype !== Object.prototype && prototype !== null) return null;
  const keys = Reflect.ownKeys(entry);
  if (keys.length !== 3 || keys.some(key => !["id", "name", "data"].includes(String(key)))) return null;
  const fields = Object.getOwnPropertyDescriptors(entry);
  if (["id", "name", "data"].some(key => !fields[key] || !("value" in fields[key]) || !fields[key].enumerable)) return null;
  const requestedId: unknown = fields.id.value;
  if (requestedId !== "" && !validLevelId(requestedId)) return null;
  const id = requestedId || newLevelId();
  const normalized = normalizeUserLevelEntries([{ id, name: fields.name.value, data: fields.data!.value }])?.[0];
  if (!normalized?.data) return null;
  const preservesLegacyEdges = !!edgeDefaultUpgrade(normalized);
  const preservesStockChoice = SOURCE_STOCK_ARCHIVES.has(normalized);
  if (normalized.data.name !== normalized.name || preservesLegacyEdges || preservesStockChoice) {
    normalized.data.name = normalized.name;
    // A deliberate author save may reproduce an old default byte for byte.
    // Mark that choice before retaining it so it is never migrated away again.
    if (preservesLegacyEdges || preservesStockChoice) normalized.data.edgeGrindingRevision = 1;
    const renamed = normalizeCustomLevelData(normalized.data);
    if (!renamed) return null;
    normalized.data = renamed;
  }
  const owned = retainUserLevelEntry(normalized) as LevelEntry & { data: CustomLevelData };
  const entries = getUserLevels();
  const at = entries.findIndex(item => item.id === id);
  const previous = at >= 0 ? entries[at] : undefined;
  if (at < 0) entries.push(owned); else entries[at] = owned;
  if (!normalizeUserLevelEntries(entries)) return null;
  const change = Object.freeze({ entry: owned, json: JSON.stringify(owned.data) });
  PREPARED_USER_CHANGES.set(change, previous);
  return change;
}

/** Recheck the live registry before accepting a prepared immutable snapshot.
 * Quota failure is an accepted session edit; stale/capacity failure is not. */
export function commitPreparedUserLevelChange(change: PreparedUserLevelChange): { accepted: boolean; persisted: boolean } {
  if (!PREPARED_USER_CHANGES.has(change)) {
    LAST_USER_WRITE_OK = false;
    return { accepted: false, persisted: false };
  }
  const entries = getUserLevels();
  const at = entries.findIndex(item => item.id === change.entry.id);
  if ((at >= 0 ? entries[at] : undefined) !== PREPARED_USER_CHANGES.get(change)) {
    LAST_USER_WRITE_OK = false;
    return { accepted: false, persisted: false };
  }
  if (at < 0) entries.push(change.entry); else entries[at] = change.entry;
  if (!normalizeUserLevelEntries(entries)) {
    LAST_USER_WRITE_OK = false;
    return { accepted: false, persisted: false };
  }
  return { accepted: true, persisted: setUserLevels(entries) };
}

/** Insert or replace a user level. Returns the id actually stored. */
export function saveUserLevel(entry: LevelEntry): string {
  const prepared = prepareUserLevelChange(entry);
  if (!prepared) { LAST_USER_WRITE_OK = false; return entry.id; }
  const result = commitPreparedUserLevelChange(prepared);
  return result.accepted ? prepared.entry.id : entry.id;
}

/**
 * Drop a built-in's edits and hand the hand-coded design back. The level does
 * not leave the menu — it just stops building from data. Best times are kept:
 * it is the same course either way.
 */
export function restoreBuiltin(id: string): void {
  if (!isBuiltin(id)) return;
  setUserLevels(getUserLevels().filter((l) => l.id !== id));
}

export function deleteUserLevel(id: string): void {
  if (isBuiltin(id)) return restoreBuiltin(id); // a built-in can't leave the menu
  const entries = getUserLevels();
  setUserLevels(entries.filter(l => l.id !== id));
  try {
    // the level is gone, so its best times are unreachable — drop them with it
    const all = JSON.parse(
      localStorage.getItem("solProtoTTtimes") ?? "{}",
    ) as Record<string, number[]>;
    if (all && typeof all === "object" && id in all) {
      delete all[id];
      localStorage.setItem("solProtoTTtimes", JSON.stringify(all));
    }
  } catch {
    /* nothing persisted, nothing to drop */
  }
}

export function renameUserLevel(id: string, name: string): boolean {
  const entry = getUserLevels().find(item => item.id === id);
  if (!entry) return false;
  const wanted = cleanLevelName(name);
  if (entry.name === wanted && entry.data?.name === wanted) return true;
  const prepared = prepareUserLevelChange({ ...entry, name: wanted });
  return !!prepared && commitPreparedUserLevelChange(prepared).accepted;
}

/** The editor's working copy for a level: its own data, else a blank slate. */
export function getEditData(id: string): CustomLevelData {
  const e = findLevel(id);
  if (e?.data)
    return migrateCustomLevel(
      JSON.parse(JSON.stringify(e.data)) as CustomLevelData,
    );
  return migrateCustomLevel(starterCustomLevel());
}

/** Editor save: write the working JSON back into the level's list entry. */
export function persistEditData(id: string, json: string): boolean {
  const e = findLevel(id);
  if (!e) return false;
  try {
    const previous = e.data ? JSON.stringify(e.data) : null;
    if (json === previous) return LAST_USER_WRITE_OK;
    const data = parseCustomLevelJson(json);
    if (!data) return false;
    // Older entries may intentionally retain a distinct menu title. Opening
    // and autosaving unchanged data must not turn that into a rename.
    if (JSON.stringify(data) === previous) return LAST_USER_WRITE_OK;
    saveUserLevel({ ...e, data });
    return LAST_USER_WRITE_OK;
  } catch {
    return false;
  }
}

// ---- ONE-TIME ADOPTION of the old single-slot storage ----------------------
// Before the registry there was one "Custom" sandbox plus a per-level override
// slot keyed by the level's INDEX. Both are gone, but a device that used them
// still holds real work, so on first boot each surviving slot becomes a proper
// named user level. Runs once; the marker means a later delete stays deleted.
const LEGACY_NAMES: Record<string, string> = {
  "0": "Test Course",
  "1": "Random",
  "2": "Boulder Dash",
  "3": "Flats & Pipes",
  "4": "Sky Bridge",
};
// Which old list index was which SURVIVING level. 0 (the test course) is
// deliberately absent now that it is gone: re-keying its best times onto the
// jungle would credit an unrelated course with a time nobody set on it. The
// old slot-0 EDIT still adopts, as a named user level (see LEGACY_NAMES).
const LEGACY_SLUGS: Record<string, string> = {
  "3": "flats",
  "4": "sky",
};
export function adoptLegacyLevels(): number {
  let n = 0;
  try {
    if (localStorage.getItem("solProtoLevelsAdopted") === "1") return 0;
    const read = (k: string): CustomLevelData | null => {
      try {
        return parseCustomLevelJson(localStorage.getItem(k) ?? "null");
      } catch {
        return null;
      }
    };
    const legacy: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("solProtoLevelEdit:")) legacy.push(k);
    }
    legacy.sort();
    for (const k of legacy) {
      const d = read(k);
      const old = k.slice("solProtoLevelEdit:".length);
      if (old === "6" || isRetiredCourse(old)) continue;
      if (d) {
        saveUserLevel({
          id: "",
          name: `${LEGACY_NAMES[old] ?? `Level ${old}`} (saved)`,
          data: migrateCustomLevel(d),
        });
        if (LAST_USER_WRITE_OK) {
          n++;
          localStorage.removeItem(k);
        }
      }
    }
    const sandbox = read("solProtoCustomLevel");
    if (sandbox) {
      saveUserLevel({
        id: "",
        name: "Custom (saved)",
        data: migrateCustomLevel(sandbox),
      });
      if (LAST_USER_WRITE_OK) {
        n++;
        localStorage.removeItem("solProtoCustomLevel");
        localStorage.removeItem("solProtoCustomLevelBackup");
        localStorage.removeItem("solProtoLevelDirty");
      }
    }
    // Best times were keyed by list INDEX. Re-key the ones whose level still
    // exists; without this every recorded time is silently unreachable.
    try {
      const times = JSON.parse(
        localStorage.getItem("solProtoTTtimes") ?? "{}",
      ) as Record<string, number[]>;
      const out: Record<string, number[]> = {};
      let moved = false;
      for (const [k, v] of Object.entries(times ?? {})) {
        const slug = LEGACY_SLUGS[k];
        if (slug) {
          out[slug] = v;
          moved = true;
        } else if (!/^\d+$/.test(k)) out[k] = v; // already a slug: keep
      }
      if (moved) localStorage.setItem("solProtoTTtimes", JSON.stringify(out));
    } catch {
      /* unreadable times: not worth failing the adoption over */
    }
    // and the numeric last-played becomes its slug
    const lastNum = localStorage.getItem("solProtoLevel");
    if (lastNum && LEGACY_SLUGS[lastNum])
      localStorage.setItem("solProtoLevelId", LEGACY_SLUGS[lastNum]);
    localStorage.removeItem("solProtoLevel");
    localStorage.setItem("solProtoLevelsAdopted", "1");
  } catch {
    /* private mode: nothing persisted, nothing to adopt */
  }
  return n;
}

export class Level {
  vortex: GouraudVortex | null = null;
  minefields: Minefields | null = null;
  readonly isBossLevel: boolean;
  readonly allowsCrystal: boolean;
  readonly railNavigation: RailNavigationData | null;
  private railChoiceNavigation:RailChoices|null=null;
  get railChoices():RailChoices|null {
    const authored=this.railNavigation;
    if(!authored?.railChoices?.length)return null;
    // A twisted repeat can contain P1's folded, vertically separated knots.
    // Their native 3D navigation must not collapse onto the horizontal plane.
    const planar=!!this.verticalLoop&&!this.verticalLoop.twist;
    return this.railChoiceNavigation??=new RailChoices(new CoursePath(authored.line,planar),authored,this.rails,planar);
  }
  readonly allowsBonus: boolean;
  boss: BossEncounter | null = null;
  groundMeshes: THREE.Mesh[] = [];
  parkSurfaces?: ParkSurfaceIndex;
  private standingSurfaces: { meshes: number; surfaces: ClamberSurfaces } | null = null;
  /** The fixed surfaces the on-foot box clamber reads (shopifySkate/boxClamber.ts), so a box plays the same on
   * every level: a Shopify park's own, or else this level's ground, boxes and walls that do not move, indexed
   * when first asked for and again when the ground changes. */
  get clamberSurfaces(): ClamberSurfaces {
    if (this.parkSurfaces) return this.parkSurfaces;
    if (this.standingSurfaces?.meshes !== this.groundMeshes.length) {
      const still = this.groundMeshes.filter(mesh => mesh.userData.moverId === undefined && mesh.userData.bridgeBoard !== true &&
        mesh.userData.slotStepId === undefined && mesh.userData.solidDynamic !== true &&
        mesh.userData.crumbleId === undefined && mesh.userData.phasePad !== true &&
        !this.spinBridgeMeshes.has(mesh));
      for (const mesh of still) mesh.updateWorldMatrix(true, false);
      const index = new ParkSurfaceIndex(still, true), clear = new THREE.Box3();
      this.standingSurfaces = { meshes: this.groundMeshes.length, surfaces: {
        nearby: (x, z, radius) => index.nearby(x, z, radius),
        // (an invisible wall has no mesh: its box stands in the way all the same)
        blocksBody: (body, supportY) => index.blocksBody(body, supportY) || this.walls.some(wall => {
          clear.copy(body); clear.min.y = Math.max(body.min.y, supportY + .2);
          return !clear.isEmpty() && wall.intersectsBox(clear);
        }),
      } };
    }
    return this.standingSurfaces.surfaces;
  }
  /** A Shopify park's own copings and sea, read by the board rules that only such a park has (boardRideRules.ts). */
  parkRideSources?: ParkRideSources;
  /** Counts each park handed to the level after it was built: whoever read its surfaces before reads them again. */
  parkRevision = 0;
  /** The Shopify park this level is built from, where its data names one. */
  shopifyPark: ShopifyParkLevel | null = null;
  /** The Shopify park this course is dressed as, where its data asks for one. */
  shopifySet: ShopifySet | null = null;
  /** The skatepark of our own this level is, where its data says so. */
  toonPark: WornPark | null = null;
  /** Whether the frame is drawn in the archived build's toon light and ink. */
  get shopifyLook(): boolean { return !!this.shopifyPark || !!this.shopifySet || !!this.toonPark; }
  /** The park's ground has not arrived yet: nothing may be stepped over the hole where it will be. */
  get parkPending(): boolean { return this.shopifyPark?.pending === true; }
  meshCopings: MeshCopings | null = null;
  readonly carlisleScenery=new CarlisleSceneryCollision();
  readonly worldSolids=new WorldSolids();
  readonly desertContacts:DesertContacts|null;
  readonly meshSideCollisions=new MeshSideCollisions();
  private readonly worldWallSources=new WeakMap<THREE.Box3,CustomComponent|THREE.Mesh>();
  private worldSurfaceBinding:WorldSurfaceBinding|null=null;
  prepareWorldSolids():void{this.worldSurfaceBinding?.prepare();}
  raycastGround(ray:THREE.Raycaster):THREE.Intersection[]{return this.worldSurfaceBinding?.raycastGround(ray)??ray.intersectObjects(this.groundMeshes,false);}
  get worldSolidDiagnostics(){return this.worldSurfaceBinding?.diagnostics??null;}
  readonly loopMeshes: THREE.Mesh[] = []; // explicit analytic contacts; empty on ordinary courses
  private obstacleEdgeMeshes: THREE.Mesh[] = [];
  groundAccelerationStats!: GroundAccelerationStats;
  private acceleratedGroundGeometries = new Set<THREE.BufferGeometry>();
  private groundAccelerationBuildMs = 0;
  private terrainSupportTriangleTests = 0;
  private terrainSupportRayWork = 0;
  crates: Crate[] = [];
  /** The ones a body slam alone gets through: the player drops their `metal` while he is in one. */
  readonly strappedCrates: Crate[] = [];
  readonly spinBridges: SpinBridge[] = [];
  private speedPadLook?: SpeedPadLook;
  private readonly spinBridgeMeshes=new WeakMap<THREE.Object3D,SpinBridge>();
  private readonly spinBridgeFloors = new Set<SpinBridge>();
  enemies: Enemy[] = [];
  projectiles: Projectile[] = []; // sentry orbs in flight
  stones: Stone[] = [];
  checkpoints: Checkpoint[] = [];
  pickups: Pickup[] = [];
  private pickupVisualBatch: PickupVisualBatch | null = null;
  private crateShellBatch: CrateShellBatch | null = null;
  /** Play builds instance repeated crate shells once their sculpts settle. */
  private crateShellBatchWanted = false;
  /** Settles once the batch exists; covered warm-up waits for it. */
  private crateShellBatchReady: Promise<void> = Promise.resolve();
  private plainBlockBatch: PlainBlockBatch | null = null;
  /** Batched blocks whose shader the covered warm-up has to prepare, in view or not. */
  get plainBlockSamples(): THREE.Mesh[] { return this.plainBlockBatch?.samples ?? []; }
  rails: Rail[] = [];
  halfpipes: Halfpipe[] = []; // dedicated smooth transitions ridden by the pipe physics
  // Travel zones: rectangular regions where the course itself runs along X
  // instead of -Z (a real right-angle turn in the path). The camera never
  // yaws — the turned path is what makes those stretches side-scrolling.
  zones: {
    xMin: number;
    xMax: number;
    zMin: number;
    zMax: number;
    dir: "E" | "W" | "N" | "S";
    /** Side-on stretch played on ONE line: the board neither carves nor U-turns in depth here. */
    line?: boolean;
  }[] = [];
  // An input handover follows the camera lane. Keep these rectangles
  // separate from the cardinal zones, which suspend the lane completely.
  readonly laneTurns: Level["zones"] = [];
  /** The side-on stretches of the level being built, known before any of its parts is. */
  private sideViewZones: { xMin: number; xMax: number; zMin: number; zMax: number }[] = [];
  finishBox = new THREE.Box3();
  // The pad's plasma column. Jumping through this ends the run too — you do
  // not have to touch down on the masonry.
  finishGlow = new THREE.Box3();
  finishZ = -1005; // fallback: every builder authors its own
  gateYaw = 0; // finish-gate turn in degrees — sideways courses spin the whole gate
  endWallZ = -1021; // authored hard stop after the finish gate
  spawnPos = new THREE.Vector3(0, 0.1, 0);
  currentSpawn = new THREE.Vector3(0, 0.1, 0); // last activated checkpoint
  activeCheckpoint: CheckpointSnapshot | null = null; // crate or completed bonus
  walls: THREE.Box3[] = []; // solid barriers: bump = full stop, never break
  readonly crawlRoofs: THREE.Box3[] = [];
  readonly invisibleWalls = new WeakSet<THREE.Box3>();
  isInvisibleWall(box: THREE.Box3): boolean { return this.invisibleWalls.has(box); }
  /** A long, invisible containment slab on each side of a side view
   * keeps the rider on the line. Targets can sit just beyond that line. */
  isLaneGuide(box: THREE.Box3): boolean {
    if (!this.invisibleWalls.has(box) || !this.boundaryWalls.has(box)) return false;
    const zone = this.zoneAt((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2);
    if (!zone?.line) return false;
    const runsAlongX = box.max.x - box.min.x > box.max.z - box.min.z;
    return runsAlongX === (zone.dir === "E" || zone.dir === "W");
  }
  /** A solid that an encounter puts in the rider's way and moves itself (a head that has come down on the stage). It stops
   * him; there is nothing to kick off, and its top is no ledge. */
  addEncounterWall(box: THREE.Box3): void { this.walls.push(box); this.invisibleWalls.add(box); this.unplantableWalls.add(box); }
  containmentWalls: THREE.Box3[] = []; // closed-course safety barriers; resolved together at corners
  vertBacks: THREE.Box3[] = []; // accepted analytic-pipe backing slabs
  vertBacksSkipped = 0; // exact swept-transition intersections rejected at build time
  private wallPathByBox = new Map<THREE.Box3, WallPathRuntime>();
  private wallPathSegmentByBox = new Map<THREE.Box3, number>();
  killY = -48; // per-level death height (every builder authors its own)
  fallRecoveryDrop?: number;
  verticalLoop?: VerticalLoopData;
  private verticalLoopView:VerticalLoopView|null=null;
  get verticalLoopDiagnostics(){return this.verticalLoopView?.diagnostics??null;}
  private fallRecoveryCourse?: CoursePath;
  private surfaceEdgePath?: CoursePath;

  /** The lane proposes candidates; live floor collision confirms each catch.
   * A generous corridor includes banked road edges and wide landing courts. */
  hasReachableFallLanding(position: THREE.Vector3, verticalSpeed: number, travelSpeed: number, gravity: number, terminal: number): boolean {
    if(this.railChoices?.hasReachableRail(position,verticalSpeed,travelSpeed,gravity))return true;
    if(this.railChoices?.paths.some(path=>path.course.hasReachableLanding(this,position,verticalSpeed,travelSpeed,gravity,terminal)))return true;
    if (this.lanePts.length < 2) return true;
    this.fallRecoveryCourse ??= new CoursePath(this.lanePts.map(p => [p.x, p.y, p.z, 32]));
    return this.fallRecoveryCourse.hasReachableLanding(this, position, verticalSpeed, travelSpeed, gravity, terminal);
  }
  // Authored per-level accessibility without changing the shared movement
  // tuning. One source course can widen its ledge catch envelope while every
  // other level retains the exact global grab feel.
  ledgeAssist = 0;
  ledgeGrabs = true;
  wallPlants = true; // timed wall kicks / wallplants; a course may opt out
  // Collider-only walls: nothing is drawn there, so nothing can be kicked off.
  private readonly unplantableWalls = new WeakSet<THREE.Box3>();
  /** May a timed wall plant push off this collider? */
  wallPlantSurface(box: THREE.Box3): boolean { return !this.unplantableWalls.has(box); }
  // Box walls that only hold a course together (`containment`), such as the unseen ones along a side view's line.
  private readonly boundaryWalls = new WeakSet<THREE.Box3>();
  /** May a wallride take hold of this collider? */
  wallRideSurface(box: THREE.Box3): boolean { return !this.boundaryWalls.has(box); }
  cameraLookAhead: number | undefined; // presentation only; lane/input direction stays local
  cameraRig: CustomLevelData["cameraRig"];
  trampolineCamera: CustomLevelData["trampolineCamera"];
  cameraAirLift: number | undefined; // presentation only; does not change lane/input frames
  skatepark = false;
  /** Shopify skate's board rules (boardRulesPolicy): a stopped board stays
   * under BoneMan, he turns it on the spot and pushes off, and parks let him
   * off it. A Shopify park always has them; a take recorded before the main
   * game took them replays without. */
  get boardRules(): boolean { return this.parkSurfaces !== undefined || !legacyBoardRulesReplay(); }
  /** A first-steps course (CustomLevelData.gentle): no trial clock, and deaths are free. */
  get gentle(): boolean { return this.builtFromData?.gentle === true; }
  /** A park of our own, laid with parkKit/. Its many cut ledges, and its stairs with rails, showed where the board's
   * contacts were too coarse; they are finer here (player.ts). Every level built before it is ridden as it was. */
  get kitPark(): boolean { return this.toonPark !== null; }
  /** A course that holds its rider on the board. Parks let him off it now, so
   * this reads true only in a take recorded before they did. */
  get alwaysSkate(): boolean { return this.mountedStart && !this.boardRules; }
  /** A park (or an explicit `alwaysSkate: true` course) puts its rider on the board at the start,
   * and hands the board back after a wipeout taken on it. */
  get mountedStart(): boolean { return this.builtFromData?.alwaysSkate === true || (this.skatepark && this.builtFromData?.alwaysSkate !== false); }
  /** Park and competition levels (and any non-boulder level while Chase Camera is enabled) are filmed
   * by the Shopify park camera: its chase arm on the flat and on foot, BoneMan's wall frame on banks and vert. */
  get parkCamera(): boolean { return (this.skatepark || TUNING.chaseCam > 0.5) && this.boardRules && !this.boulder; }
  /** Built with the level from its kiteRoute data. */
  kiteRoute: KiteRoute | null = null;
  kiteSetPieces: KiteSetPieces | null = null;
  /** The rider's place along the route, published by the player each step. */
  kiteDistance = 0;
  /** A kite route is finished on foot, so its bonus stone is the ordinary one: landed on, not docked with. */
  get kiteDocksBonus(): boolean { return this.kiteTow && !this.kiteRoute; }
  syncKiteRoute(at: THREE.Vector3): number {
    if (!this.kiteRoute) return -1;
    this.kiteDistance = this.kiteRoute.project(at.x, at.z).d;
    this.kiteSetPieces?.reset(this.kiteDistance);
    return this.kiteDistance;
  }
  get kiteTow(): boolean { return this.builtFromData?.kiteTow === true; }
  /** The road of a downhill course, read from its camera nodes. Null everywhere else. */
  get downhillRoad(): DownhillRoad | null {
    const data = this.builtFromData?.downhill;
    if (!data || this.lanePts.length < 3) return null;
    if (this.downhillLine?.nodes !== this.lanePts) {
      const road = new DownhillRoad(this.lanePts, data), gate = this.builtFromData!.components.find(c => c.t === 'gate');
      if (gate) road.finish = road.locate(gate.p[0], gate.p[2], -1, { s: 0, u: 0 }).s;
      this.downhillLine = { nodes: this.lanePts, road };
    }
    return this.downhillLine.road;
  }
  private downhillLine: { nodes: object; road: DownhillRoad } | null = null;
  /** Whatever else is on that road: carts, fallen stones, cones. */
  roadTraffic: RoadTrafficView | null = null;
  private readonly roadRay = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 60);
  skateCollectathon: SkateCollectathon | null = null;
  skateReference: SkateReferenceData | undefined;
  // Presentation semantics are authored with data so edited/copied bonus
  // stages retain their HUD without relying on a special registry id.
  hudMode: "standard" | "bonus" | "hub" = "standard";
  readonly id: string;
  name = "";
  // Boulder-chase machinery (Boulder Dash). player.step reports its position
  // here each step so the chase can trigger, rubber-band, and reset fairly.
  playerPos = new THREE.Vector3(0, 0, -1e9);
  // In motion review a manually positioned probe is the live target.
  enemyTargetLive = true;
  // The free inspection probe has no controller to report a landing.
  enemyTargetGrounded?: boolean;
  /** Practice retries keep their stance until a checkpoint or a fresh start. */
  enemyLessonMounted=false;
  enemyTargetBoard=false;
  enemyGrindRail: Rail | null=null;
  readonly enemyBoardVelocity=new THREE.Vector3();
  chaseCam = false; // high, pulled-back framing: the player runs AT the lens
  boulder: {
    course?: BoulderChase;
    cradles?: (Crumble|undefined)[];
    st: Stone;
    active: boolean;
    falling: boolean;
    fallV: number;
    endZ: number; // where the floor runs out — the boulder tips into the pit
    triggerZ: number; // player crossing this line starts the roll
    h0: number; // ground-height profile sampled at build time
    hStep: number;
    heights: number[];
  } | null = null;

  // --- motion toolkit ---
  movers: Mover[] = [];
  pickupLifts: PickupLift[] = [];
  conveyors: Conveyor[] = [];
  crumbles: Crumble[] = [];
  ropes: SkyRope[] = [];
  readonly ropeBridges = new RopeBridges();
  crushers: Crusher[] = [];
  pendulums: Pendulum[] = [];
  private blockworksSurfaces: BlockworksSurfaces | null = null;
  private blockworksAssets: BlockworksAssetKit | null = null;
  private blockworksMattes: BlockworksMattes | null = null;
  readonly ladders: Ladder[] = [];
  ropeSwings: RopeSwing[] = [];
  /** The chains of the swinging balls, as lines to catch and hold (see ChainGrab). */
  chainGrabs: ChainGrab[] = [];
  torches: Torch[] = [];
  fireTikis: TempleFireTiki[] = [];
  phasePads: PhasePad[] = [];
  slotSteps: SlotStep[] = [];
  movingRails: MovingRail[] = [];
  readonly pipeLifts: { pipe: Halfpipe; amp: number; speed: number; phase: number }[] = [];
  trickGates: TrickGate[] = [];
  trickRails: TrickRail[] = [];
  private trickPrimitiveSources = new Map<
    object,
    { tricks: Set<DeckTrickKind>; comboLive: boolean }
  >();
  returnPortals: ReturnPortal[] = [];
  hasOutOfBoundsSurfaces = false;
  grindosauri: Grindosaurus[] = [];
  private grindosaurusByRail = new Map<Rail, Grindosaurus>();
  // Point lights are EXPENSIVE here: every world material is Lambert/Phong
  // forward-lit, so each light multiplies shader cost across the whole scene
  // and adding one recompiles materials. So the pool is built ONCE at a fixed
  // size and re-aimed at the nearest torches every frame — dozens of fires,
  // a handful of lights, no recompiles.
  private torchLights: THREE.PointLight[] = [];
  private torchLightIntensity = 7.2;
  /** The flames of a `gasTorches` level; null where torches keep their cones. */
  private torchFire: TorchFire | null = null;
  killBoxes: THREE.Box3[] = []; // touch-kill hazard volumes, rebuilt each update
  pitBoxes: THREE.Box3[] = []; // static death-pit volumes (custom levels), re-fed into killBoxes
  private lethalWater: {mesh:THREE.Mesh;bounds:THREE.Box3}[]=[];
  // Visual shallows can cover a solid floor without ever putting the player
  // into swim mode. Keep these out of ground and camera collision queries.
  private readonly foleyWater: {mesh: THREE.Mesh; bounds: THREE.Box3}[] = [];
  private swimmingPools: {mesh:THREE.Mesh;bounds:THREE.Box3;depth:number;tide?:PoolTide}[]=[];
  private readonly tides: PoolTide[] = [];
  private poolRay=new THREE.Raycaster();
  private poolHits:THREE.Intersection[]=[];
  private poolWater={heightAt:(x:number,z:number)=>this.swimmingSurfaceAt(x,z)??0};
  private lethalWaterRay=new THREE.Raycaster();
  private lethalWaterHits:THREE.Intersection[]=[];
  /** Query the actual sloping/curved water triangles, not a world-wide sea plane. */
  lethalWaterSurfaceAt(x:number,z:number):number|null {
    let y:number|null=null;
    for(const {mesh,bounds} of this.lethalWater){
      if(x<bounds.min.x||x>bounds.max.x||z<bounds.min.z||z>bounds.max.z)continue;
      this.lethalWaterRay.ray.origin.set(x,bounds.max.y+1,z);
      this.lethalWaterRay.ray.direction.set(0,-1,0);this.lethalWaterRay.far=bounds.max.y-bounds.min.y+2;
      this.lethalWaterHits.length=0;this.lethalWaterRay.intersectObject(mesh,false,this.lethalWaterHits);
      const hit=this.lethalWaterHits[0];if(hit&&(y===null||hit.point.y>y))y=hit.point.y;
    }
    return y;
  }
  checkpointTrips:{center:THREE.Vector3;forward:THREE.Vector3;width:number;minY:number;maxY:number}[]=[];
  tumbleBoxes: THREE.Box3[] = []; // ragdoll-on-touch volumes (the coast bluffs): bail + tumble down the face, not an instant kill

  // --- visual pass ---
  // combo-mode dress: true = EVERY convertible crate becomes a balance crate
  // (levels built around one long grind line); false = every third
  private allBalanceCrates = false;
  // Ride a rail end to end here and popping off launches you past every normal
  // speed ceiling. Only set on the level built around one long grind line —
  // elsewhere it would quietly rewrite the speed balance of the whole park.
  perfectGrindBoost = false;
  hugeDropBail = true;
  // Time of day for THIS level. Hand-coded levels are all sunset (the look the
  // game shipped with); a data-built level takes it from its authored data.
  skyPreset: SkyPreset = DEFAULT_SKY;
  skyBackdrop: "sky" | "fog" = "sky";
  atmosphere?: CustomAtmosphereData;
  // Keep the fog ON the course surfaces (see clearPlayFog): the dark level's
  // sightline discipline depends on the haze eating its own geometry.
  private keepPlayFog = false;
  // Fallback look only — every hand-coded builder assigns its own theme, and a
  // data-built level inherits whichever one its builder set. Kept as a sane
  // lagoon default so a level that forgets still renders like a place.
  theme: Theme = {
    skyTop: "#0fa3c2",
    skyBottom: "#ffe6ae",
    sunColorHex: "#fff0b8",
    sunU: 0.3,
    sunV: 0.4,
    stars: false,
    fog: 0xbfe0cd, // warm aqua haze so distance melts into the lagoon
    fogNear: 24,
    fogFar: 150,
    hemiSky: 0x9fdfe4,
    hemiGround: 0x8a6a3a,
    hemiI: 1.1,
    sunColor: 0xffe0a0,
    sunI: 1.45,
  };
  private scrollTexes: { tex: THREE.CanvasTexture; su: number; sv: number }[] =
    [];
  private warpPads: WarpPad[] = []; // end-of-level warp platforms: rings rise, plume flickers
  startWarpPosition: THREE.Vector3 | null = null;
  private startWarpOriginalSpawn: THREE.Vector3 | null = null;
  private campaignPortals: CampaignPortalRuntime[] = [];
  private campaignPortalPoint = new THREE.Vector3();
  private campaignPortalWorld = new THREE.Vector3();
  private campaignPortalScale = new THREE.Vector3();
  private campaignPortalRotation = new THREE.Quaternion();
  private campaignPortalSupportRay = new THREE.Raycaster();
  private campaignPortalAwardMeshes: Record<
    "crystal" | "boxGem" | "comboGem" | "timeRelic",
    THREE.InstancedMesh
  > | null = null;
  private campaignPortalAwardMatrices = new Map<
    string,
    Record<"crystal" | "boxGem" | "comboGem" | "timeRelic", THREE.Matrix4>
  >();
  private campaignWorldMap: CampaignWorldMapRuntime | null = null;
  private worldMapSpec: CustomComponent | null = null;
  private capturedOceanSpec: CustomOceanData | null = null;
  private capturedCollisionComponents: CustomComponent[] = [];
  private bonusPlatform: {
    basePoint: THREE.Vector3;
    group: THREE.Group;
    ground: THREE.Mesh;
    groundIndex: number;
    box: THREE.Box3;
    returnPoint: THREE.Vector3;
    locked: boolean;
    laneFraction: number;
    entry: BonusJumpGate;
    setSpent: (spent: boolean) => void;
  } | null = null;
  private kiteBonusEntry = false;
  /** Main-level tally extension supplied by its linked bonus stage. */
  bonusCrateTotal = 0;
  /** Completion lock also serves competition cards, which have no walk-up pad. */
  bonusRoundCompleted = false;
  relicTime = CAMPAIGN_TIME_RELIC_TARGET_SECONDS;
  medalTimes: MedalTimes = defaultMedalTimes();

  // safe = triggered by the player's own spin/slam: breaks the world, not them
  explosions: {
    center: THREE.Vector3;
    t: number;
    radius: number;
    safe: boolean;
  }[] = [];

  private scene: THREE.Scene;
  private chaseLightning?:BoulderLightning;
  private root = new THREE.Group(); // everything the level owns, for disposal
  readonly discardedBoards = new DiscardedBoards();
  readonly crateEffects = new CrateEffects();
  readonly breakableScenery = new BreakableScenery();
  /** Scripted world changes: toppling, leaving and bursting bodies, and boulders that roll one route. */
  readonly setPieces = new SetPieces({
    solid: (mesh, solid) => {
      const at = this.groundMeshes.indexOf(mesh);
      if (solid && at < 0) this.groundMeshes.push(mesh); else if (!solid && at >= 0) this.groundMeshes.splice(at, 1);
    },
    road: block => {
      const course = this.boulder?.course; if (!course) return undefined;
      const road = course.sample(course.projectNear(block.position, block), this.setPieceRoad);
      return Math.hypot(block.position.x - road.x, block.position.z - road.z) < 14 ? road.y : null;
    },
    ground: (point, above, below) => {
      const ray = this.setPieceRay; ray.ray.origin.set(point.x, point.y + above, point.z); ray.far = above + below;
      return this.raycastGround(ray)[0]?.point.y ?? null;
    },
    impact: (at, size, dust, quake, kind, sound) => { this.setPieceImpact(at, size, dust, quake, kind); if (sound) stageSound(sound, THREE.MathUtils.clamp(1.15 - at.distanceTo(this.playerPos) / 130, .12, 1)); },
  });
  /** Lightning placed by the level: strokes, the light they throw, rings on the road, bodies seen only by them. */
  private skullShow:SkullShow|undefined;
  readonly storm = new Storm({
    struck: bolt => this.boltStruck(bolt),
    ground: (around, reach) => {
      const box = new THREE.Box3(), near = this.groundMeshes.filter(mesh => {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
        return box.min.x <= around.x + reach && box.max.x >= around.x - reach && box.min.z <= around.z + reach && box.max.z >= around.z - reach;
      });
      return point => {
        // (from just over the road: the roof or the arch above it is not the ground)
        const ray = this.setPieceRay; ray.ray.origin.set(point.x, point.y + 1.5, point.z); ray.far = 9.5;
        const hit = ray.intersectObjects(near, false)[0]; if (!hit?.face) return null;
        return { y: hit.point.y, normal: hit.face.normal.clone().transformDirection(hit.object.matrixWorld) };
      };
    },
  });
  /** Share of the level's rain that falls where the rider is (roadLight.ts). */
  rainShare = 1;
  private readonly setPieceRoad = new THREE.Vector3();
  private readonly setPieceRay = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  private cameraQuake = 0;
  /** The strongest jolt since the last frame, 0 to 1, for the camera's rumble. */
  takeCameraQuake(): number { const hit = this.cameraQuake; this.cameraQuake = 0; return hit; }
  readonly trashcans: Trashcan[] = [];
  /** One particle system for every 'greenecovent' decor in the level; main.ts updates it each rendered frame. */
  greenEco: GreenEcoFire | null = null;
  private readonly greenEcoVents: GreenEcoVent[] = [];
  private pops: { obj: THREE.Object3D; t: number }[] = [];
  private time = 0;
  get enemyTime():number { return this.time; }
  private thornClusters: ProceduralThornCluster[] = [];
  private tropicalPlants: TropicalPlantKit | null = null;
  private jungleAssets: JungleAssetKit | null = null;
  private holdShadowOccluder?: PlanarShadowOccluder;
  private hollowwakeTunnels: HollowwakeTunnels | null = null;
  private hazardVisuals:HazardVisuals|null=null;
  private carlisleCones:ReturnType<typeof createCarlisleCones>=null;
  private carlisleShipyard:ReturnType<typeof createCarlisleShipyard>=null;
  private tribalTrampolines:ReturnType<typeof createTribalTrampolines>=null;
  private ropeTrampolines:ReturnType<typeof createRopeTrampolines>=null;
  private shopifyTrampolines:ReturnType<typeof createShopifyTrampolines>=null;
  private ancientMechanisms:AncientGatesMechanisms|null=null;
  private cityAssets: CityAssetKit | null = null;
  private cityCutawayObjects:{object:THREE.Object3D;visible:boolean}[]=[];
  nightworksRocks: NightworksRocks | null = null;
  jungleAtmosphere = false;
  jungleDepthFade = true;
  jungleStyle:'painterly'|'greybox'|undefined;
  greyboxColours = false;
  private jungleTime = { value: 0 };
  private sceneryCaptureGroups: CustomGroup[] = [];
  private arrowTex: THREE.CanvasTexture | null = null;
  private tntTexCache = new Map<string, THREE.CanvasTexture>();
  private lifeTex: THREE.CanvasTexture | null = null;
  private plainTex: THREE.CanvasTexture | null = null;
  private nitroTex: THREE.CanvasTexture | null = null;
  private cpTex: THREE.CanvasTexture | null = null;

  // ---- warp-room VFX + collectathon relics (demoscene math, PS1 budget) ----
  crystalPickup: {
    group: THREE.Group;
    box: THREE.Box3;
    collected: boolean;
  } | null = null;
  readonly colouredGemPickups:{colour:ColouredGemColour;group:THREE.Group;box:THREE.Box3;collected:boolean;collectedThisRun:boolean}[]=[];
  private committedCrystal = false;
  private committedBoxGem = false;
  // TIME TRIAL: the stopwatch near spawn — touch it to start the clock.
  clockPickup: {
    group: THREE.Group;
    box: THREE.Box3;
    collected: boolean;
  } | null = null;
  private clockVisual: TrialClockVisual | null = null;
  clockLocked = false; // death or a pickup prevents starting a trial until a fresh run
  timeTrial = false; // trial live: checkpoints/fruit dormant, time crates active
  // COMBO RUN: the green orb near spawn — touch it and the green gem appears
  // at the finish gate; reach it in ONE combo and it's yours.
  // PLAYTEST SWITCH (see setRunModesEnabled): with this off, the trial
  // stopwatch and the combo orb are hidden and cannot be picked up, so a plain
  // platforming pass is never interrupted by a mode starting.
  runModesOn = true;
  comboOrb: { group: THREE.Group; box: THREE.Box3; collected: boolean } | null =
    null;
  comboRun = false;
  comboGem: { group: THREE.Group; box: THREE.Box3 } | null = null;
  private gateSpec: { x: number; y: number; z: number } | null = null; // where finishGate stood (capture + clock placement)
  // authored activator spots (custom levels) — idx ties the built pickup back
  // to its component so the editor can pick and drag it
  private clockSpot: { x: number; y: number; z: number; idx: number } | null =
    null;
  private orbSpot: { x: number; y: number; z: number; idx: number } | null =
    null;

  // either special play mode: checkpoints/fruit/crystal sit out, boxes go empty
  get runMode(): boolean {
    return this.timeTrial || this.comboRun;
  }
  private gemG: THREE.Group | null = null; // materializes when every box breaks
  // ...and it is a PICKUP, not an award: it hangs there until you touch it
  gemPickup: {
    group: THREE.Group;
    box: THREE.Box3;
    collected: boolean;
  } | null = null;
  private vfxT = 0; // animation clock for all the procedural magic
  private glintTex: THREE.CanvasTexture | null = null;
  private flareTex: THREE.CanvasTexture | null = null; // big collection starburst
  private static glowTex: THREE.CanvasTexture | null = null; // soft radial halo
  // sparkle/burst billboards: outward drift (vx/vz), spin, per-sprite tint, and
  // an optional grow-then-shrink pop for the big collection flare.
  private glints: {
    spr: THREE.Sprite;
    life: number;
    max: number;
    vx: number;
    vy: number;
    vz: number;
    spin: number;
    scale: number;
    pop: boolean;
  }[] = [];
  private glintT = 0;
  private bowlingHits = 0;
  private blastBroken: Crate[] = []; // crates broken by blasts, for the player to tally
  private checkerTex: THREE.CanvasTexture | null = null;

  // THE DEFAULT SURFACE. This used to be a literal white/grey checkerboard with
  // a black outline round every tile — the universal "this is placeholder"
  // texture, and the loudest grey-box tell left in the game. It is now sealed
  // panel: fine tonal grain, a soft seam every panel, and a light wear pass.
  // It keeps the job the checker was actually there for (ground movement has
  // to read even with no landmarks, which the side-scroll camera depends on)
  // without announcing itself as a placeholder. Near-white, so each deck's
  // colour still tints it. The 'checker' KEY stays — saved levels reference it.
  private checkerTexture(): THREE.CanvasTexture {
    if (this.checkerTex) return this.checkerTex;
    const SS = Level.TEX_SS;
    const canvas = document.createElement("canvas");
    canvas.width = 64 * SS;
    canvas.height = 64 * SS;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(SS, SS);
    ctx.fillStyle = "#f2f1ee";
    ctx.fillRect(0, 0, 64, 64);
    // tonal drift: broad soft pools so a big deck never reads as dead flat
    for (let i = 0; i < 14; i++) {
      const x = Math.random() * 64;
      const y = Math.random() * 64;
      const r = 9 + Math.random() * 15;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const v = Math.random() < 0.5 ? "226,224,218" : "255,255,252";
      g.addColorStop(0, `rgba(${v},0.5)`);
      g.addColorStop(1, `rgba(${v},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // panel seams: one soft groove each way, with a hairline highlight on the
    // far side so the joint reads cut rather than drawn on
    ctx.strokeStyle = "rgba(150,146,138,0.5)";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, 0.35);
    ctx.lineTo(64, 0.35);
    ctx.moveTo(0.35, 0);
    ctx.lineTo(0.35, 64);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(0, 1.1);
    ctx.lineTo(64, 1.1);
    ctx.moveTo(1.1, 0);
    ctx.lineTo(1.1, 64);
    ctx.stroke();
    // wear: faint scuffs, denser toward the seams where feet land
    ctx.strokeStyle = "rgba(168,164,155,0.20)";
    ctx.lineWidth = 0.45;
    for (let i = 0; i < 22; i++) {
      const x = Math.random() * 64;
      const y = Math.random() * 64;
      const a = Math.random() * Math.PI;
      const l = 2 + Math.random() * 7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
    this.checkerTex = Level.finishTex(new THREE.CanvasTexture(canvas));
    return this.checkerTex;
  }

  // Light-toned surface textures — near-white so each deck's material color
  // tints them. Every kind is PAINTED in a 64/128 unit coordinate space, which
  // is what all the blob radii and stripe widths below are written against,
  // but the canvas underneath is SS times bigger and the context is scaled to
  // match. Same art, four times the texels: the pattern keeps its designed
  // scale on the surface while the edges resolve instead of staircasing.
  private static readonly TEX_SS = 4;
  private surfTexCache = new Map<string, THREE.Texture>();
  private surfaceImageJobs=new Set<Promise<void>>();
  /** Preserve the texture object used by existing materials while a dropped
   * image request recovers. Late loads never resurrect a disposed level. */
  private surfaceImage(file:string):THREE.Texture {
    const canvas=document.createElement('canvas');canvas.width=canvas.height=1;
    const ctx=canvas.getContext('2d')!;
    ctx.fillStyle=/timber/.test(file)?'#a47a4d':/stone/.test(file)?'#88907d':'#ac793f';ctx.fillRect(0,0,1,1);
    const texture=new THREE.Texture(canvas);texture.needsUpdate=true;
    let stopped=false,resettingUpload=false,failures=0,timer:ReturnType<typeof setTimeout>|undefined;
    const load=()=>new Promise<void>((resolve,reject)=>{
      new THREE.ImageLoader().load(import.meta.env.BASE_URL+file,image=>{
        if(!stopped){
          const copies=new Set<THREE.Texture>([texture]);
          this.root.traverse(object=>{
            const mesh=object as THREE.Mesh;if(!mesh.isMesh)return;
            for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
              const map=(material as THREE.MeshStandardMaterial).map;
              if(map?.source===texture.source)copies.add(map);
            }
          });
          // Immutable GPU storage cannot grow from the one-pixel fallback.
          // Retire its allocations, preserving each live texture object and
          // UV transform, before uploading the real full-resolution image.
          resettingUpload=true;for(const copy of copies)copy.dispose();resettingUpload=false;
          texture.image=image;
          for(const copy of copies){copy.needsUpdate=true;copy.userData.surfaceImageReady=true;}
        }
        resolve();
      },undefined,reject);
    });
    const begin=()=>{
      const job=(async()=>{
        for(let attempt=0;attempt<3&&!stopped;attempt++){
          try{await load();failures=0;return;}catch{
            if(stopped)return;
            if(attempt<2)await new Promise(resolve=>setTimeout(resolve,attempt===0?300:900));
          }
        }
        if(!stopped)timer=setTimeout(begin,Math.min(30000,2000*2**failures++));
      })();
      this.surfaceImageJobs.add(job);job.finally(()=>this.surfaceImageJobs.delete(job));
    };
    texture.addEventListener('dispose',event=>{if(resettingUpload||isGraphicsReset(event))return;stopped=true;clearTimeout(timer);});begin();return texture;
  }
  async prepareSurfaceImages():Promise<void>{await Promise.all([...this.surfaceImageJobs]);}

  private trickGateTexCache = new Map<DeckTrickKind, THREE.CanvasTexture>();
  private surfaceTexture(kind: string): THREE.Texture {
    if (kind === "checker") return this.checkerTexture();
    if(kind==='nightworks-caldera-rim'||kind==='nightworks-caldera-terraces')return this.surfaceTexture('nightworks-caldera');
    if(kind==='rally-mud')return this.surfaceTexture('dirt');
    const cached = this.surfTexCache.get(kind);
    if (cached) return cached;
    const tribal=TRIBAL_RUN_TEXTURES[kind];
    if(tribal){const texture=Level.finishTex(this.surfaceImage(tribal.file),tribal.repeat);this.surfTexCache.set(kind,texture);return texture;}
    if(kind==='rally-sponsors'){const t=Level.finishTex(this.surfaceImage('rally/sponsors-v3.webp'));t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;this.surfTexCache.set(kind,t);return t;}
    if(kind==='skystream-marble'){
      const texture=Level.finishTex(this.surfaceImage('skystream/ivory-marble.webp'));
      this.surfTexCache.set(kind,texture);return texture;
    }
    if (kind === 'country-turf' || kind === 'country-sand') {
      const texture = Level.finishTex(this.surfaceImage(`country-club-art/${kind === 'country-turf' ? 'turf' : 'sand'}.webp`), true);
      this.surfTexCache.set(kind, texture);
      return texture;
    }
    if(kind==='waterslide-fiberglass'){const texture=Level.finishTex(this.surfaceImage('waterslide/fiberglass-polished.webp'),true);this.surfTexCache.set(kind,texture);return texture;}
    if (isCrownTexture(kind)) {
      const texture=Level.finishTex(this.surfaceImage(crownTextureFile(kind)),kind!=="crown-canvas");
      this.surfTexCache.set(kind,texture);return texture;
    }
    const quarry = nightworksArt(kind);
    if (quarry) {
      const texture = Level.finishTex(this.surfaceImage(quarry.file), quarry.repeat === true);
      this.surfTexCache.set(kind, texture);
      return texture;
    }
    if (['nightworks-quarry','nightworks-path','nightworks-basalt','nightworks-magma','nightworks-caldera'].includes(kind)) {
      const file=kind==='nightworks-basalt'?'nightworks-bonus/slate.webp':kind==='nightworks-caldera'?'nightworks-kit/caldera-panorama.webp':kind==='nightworks-magma'?'nightworks-kit/caldera-lake.webp':'nightworks-kit/quarry-albedo.webp';
      const texture = Level.finishTex(this.surfaceImage(file),kind!=='nightworks-caldera');
      this.surfTexCache.set(kind, texture); return texture;
    }
    if(['coast-timber','creek-raft','bridge-timber','bridge-ice'].includes(kind))return this.surfaceTexture('wood');
    if (Object.prototype.hasOwnProperty.call(ROOFTOP_KOOK_TEXTURES, kind)) {
      const file = ROOFTOP_KOOK_TEXTURES[kind as keyof typeof ROOFTOP_KOOK_TEXTURES];
      const texture = Level.finishTex(this.surfaceImage(file));
      this.surfTexCache.set(kind, texture);
      return texture;
    }
    if (Object.prototype.hasOwnProperty.call(COASTAL_TOWN_TEXTURES, kind)) {
      const file = COASTAL_TOWN_TEXTURES[kind as keyof typeof COASTAL_TOWN_TEXTURES];
      const texture = Level.finishTex(this.surfaceImage(`coastal-town/${file}`));
      this.surfTexCache.set(kind, texture);
      return texture;
    }
    if(kind==='sunny-sand'){
      const texture=Level.finishTex(this.surfaceImage('sunny-beach/sand.webp'));
      this.surfTexCache.set(kind,texture);return texture;
    }
    if(kind==='coast-terrain')return this.surfaceTexture('coast-bedrock');
    if(kind==='waterfall-basalt'||kind==='waterfall-timber'||kind==='waterfall-cascade'||kind==='waterfall-bark'){
      const file=kind==='waterfall-basalt'?'wet-basalt-v2':kind==='waterfall-timber'?'sluice-timber':kind==='waterfall-bark'?'cedar-bark-v2':'flowing-water';
      const texture=Level.finishTex(this.surfaceImage(`waterfall-climb/${file}.webp`));
      this.surfTexCache.set(kind,texture);return texture;
    }
    if(kind==='custard-sandstone'){
      const texture=Level.finishTex(this.surfaceImage('custard-creek/sandstone-albedo.webp'));
      this.surfTexCache.set(kind,texture);return texture;
    }
    if(kind==='coast-turf'||kind==='coast-bedrock'){
      const file=kind==='coast-turf'?'turf':'sandstone';
      const texture=Level.finishTex(new THREE.TextureLoader().load(import.meta.env.BASE_URL+`carlisle-coast-fidelity/${file}-albedo.webp`));
      this.surfTexCache.set(kind,texture);return texture;
    }
    if(kind==='coast-moss'||kind==='coast-stone'){
      const file=kind==='coast-moss'?'moss':'stone';
      const texture=Level.finishTex(new THREE.TextureLoader().load(import.meta.env.BASE_URL+`carlisle-coast/${file}-albedo.webp`));
      this.surfTexCache.set(kind,texture);return texture;
    }
    if(kind==='treehouse-canvas'){
      const texture=Level.finishTex(this.surfaceImage('treehouse-trials-v4/sail-canvas.webp'));
      this.surfTexCache.set(kind,texture);return texture;
    }
    if(kind==='treehouse-beach'){
      const texture=Level.finishTex(this.surfaceImage('treehouse-trials-v4/beach-sand.webp'));
      this.surfTexCache.set(kind,texture);return texture;
    }
    if(kind==='treehouse-loam'){
      const texture=Level.finishTex(this.surfaceImage('treehouse-trials-v2/loam-albedo.webp'));
      this.surfTexCache.set(kind,texture);return texture;
    }
    if (kind === "treehouse-timber" || kind === "treehouse-stone") {
      const name = kind === "treehouse-timber" ? "timber" : "stone";
      const texture = Level.finishTex(this.surfaceImage(`treehouse-trials/${name}-albedo.webp`));
      this.surfTexCache.set(kind, texture);
      return texture;
    }
    if (kind === "sunsoil" || (this.jungleAtmosphere && kind === "dirt")) {
      const texture = Level.finishTex(this.surfaceImage(`jungle-kit/${this.jungleAtmosphere ? "dirt" : "sunsoil"}.jpg`));
      this.surfTexCache.set(kind, texture);
      return texture;
    }
    const soft =
      kind === "grass" ||
      kind === "jungle" ||
      kind === "dirt" ||
      kind === "sand" ||
      kind === "snow" ||
      kind === "wood" ||
      kind === "goo" ||
      kind === "moss";
    const S = soft ? 128 : 64;
    const SS = Level.TEX_SS;
    const canvas = document.createElement("canvas");
    canvas.width = S * SS;
    canvas.height = S * SS;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(SS, SS);
    // Soft gradient blob, stamped at every wrapped position so tiles seam.
    const blob = (x: number, y: number, r: number, color: string): void => {
      for (const ox of [-S, 0, S]) {
        for (const oy of [-S, 0, S]) {
          const bx = x + ox;
          const by = y + oy;
          if (bx < -r || bx > S + r || by < -r || by > S + r) continue;
          const g = ctx.createRadialGradient(bx, by, r * 0.15, bx, by, r);
          g.addColorStop(0, color);
          g.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = g;
          ctx.fillRect(bx - r, by - r, r * 2, r * 2);
        }
      }
    };
    if (kind === "solid") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, S, S);
    } else if (kind === "cardboard") {
      ctx.fillStyle = "#d9c29a";ctx.fillRect(0,0,S,S);
      for(let i=0;i<64;i++){
        ctx.fillStyle=i%3?'rgba(92,65,37,.08)':'rgba(255,240,205,.12)';
        ctx.fillRect(0,i,S,.45);
      }
      ctx.fillStyle='rgba(92,65,37,.22)';ctx.fillRect(0,0,S,1.5);ctx.fillRect(0,0,1.5,S);
      ctx.fillStyle='rgba(245,222,174,.24)';ctx.fillRect(S*.43,0,S*.14,S);
    } else if (kind === "grass") {
      // meadow wash: overlapping green pools, shade, sun patches — painterly
      ctx.fillStyle = "#e6eed8";
      ctx.fillRect(0, 0, S, S);
      for (let i = 0; i < 26; i++) {
        const g = 205 + Math.floor(Math.random() * 34);
        const r = g - 24 - Math.floor(Math.random() * 14);
        blob(
          Math.random() * S,
          Math.random() * S,
          14 + Math.random() * 16,
          `rgba(${r},${g},${g - 36},0.5)`,
        );
      }
      for (let i = 0; i < 10; i++)
        blob(
          Math.random() * S,
          Math.random() * S,
          10 + Math.random() * 12,
          "rgba(112,138,88,0.2)",
        );
      for (let i = 0; i < 12; i++)
        blob(
          Math.random() * S,
          Math.random() * S,
          5 + Math.random() * 8,
          "rgba(255,255,236,0.3)",
        );
    } else if (kind === "stone") {
      ctx.fillStyle = "#9a9a9a";
      ctx.fillRect(0, 0, 64, 64);
      for (let row = 0; row < 2; row++) {
        const off = row % 2 === 0 ? 0 : 16;
        for (let cx = -1; cx < 3; cx++) {
          const v = 215 + Math.floor(Math.random() * 25);
          ctx.fillStyle = `rgb(${v},${v},${v + 4})`;
          ctx.fillRect(cx * 32 + off + 2, row * 32 + 2, 28, 28);
          ctx.fillStyle = "rgba(120,120,120,0.35)";
          ctx.fillRect(cx * 32 + off + 2, row * 32 + 26, 28, 4); // bottom shade
        }
      }
    } else if (kind === "wood") {
      // sun-warmed timber: per-plank tonal wash, soft grain, shaded seams
      for (let p = 0; p < 4; p++) {
        const v = 218 + Math.floor(Math.random() * 24);
        const gr = ctx.createLinearGradient(p * 32, 0, p * 32 + 32, 0);
        gr.addColorStop(0, `rgb(${v - 10},${v - 26},${v - 46})`);
        gr.addColorStop(0.5, `rgb(${v},${v - 14},${v - 34})`);
        gr.addColorStop(1, `rgb(${v - 12},${v - 28},${v - 48})`);
        ctx.fillStyle = gr;
        ctx.fillRect(p * 32, 0, 32, S);
        ctx.strokeStyle = "rgba(126,94,60,0.35)";
        ctx.lineWidth = 2;
        for (let g = 0; g < 3; g++) {
          const gx = p * 32 + 7 + g * 9;
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.bezierCurveTo(gx + 4, S * 0.3, gx - 4, S * 0.65, gx, S);
          ctx.stroke();
        }
        blob(
          p * 32 + 8 + Math.random() * 16,
          Math.random() * S,
          4 + Math.random() * 3,
          "rgba(122,88,52,0.45)",
        ); // knot
        ctx.fillStyle = "rgba(96,72,48,0.5)";
        ctx.fillRect(p * 32, 0, 2, S); // seam
      }
    } else if (kind === "jungle") {
      // canopy floor: deep leaf pools under sunlit tops, all soft-edged
      ctx.fillStyle = "#dbe6c4";
      ctx.fillRect(0, 0, S, S);
      for (let i = 0; i < 30; i++) {
        const g = 196 + Math.floor(Math.random() * 44);
        const b = g - 48 + Math.floor(Math.random() * 16);
        blob(
          Math.random() * S,
          Math.random() * S,
          10 + Math.random() * 14,
          `rgba(${g - 40},${g},${b},0.55)`,
        );
      }
      for (let i = 0; i < 14; i++)
        blob(
          Math.random() * S,
          Math.random() * S,
          8 + Math.random() * 12,
          "rgba(74,102,60,0.24)",
        );
      for (let i = 0; i < 12; i++)
        blob(
          Math.random() * S,
          Math.random() * S,
          4 + Math.random() * 7,
          "rgba(255,255,232,0.32)",
        );
    } else if (kind === "dirt") {
      // trodden earth: warm soft blotches, moss creep, dry sunlit patches
      ctx.fillStyle = "#e5dabd";
      ctx.fillRect(0, 0, S, S);
      for (let i = 0; i < 16; i++) {
        const v = 198 + Math.floor(Math.random() * 36);
        blob(
          Math.random() * S,
          Math.random() * S,
          12 + Math.random() * 18,
          `rgba(${v},${v - 20},${v - 52},0.5)`,
        );
      }
      for (let i = 0; i < 8; i++)
        blob(
          Math.random() * S,
          Math.random() * S,
          8 + Math.random() * 10,
          "rgba(140,132,86,0.2)",
        );
      for (let i = 0; i < 14; i++)
        blob(
          Math.random() * S,
          Math.random() * S,
          2.5 + Math.random() * 3.5,
          "rgba(122,96,62,0.4)",
        ); // pebbles
      for (let i = 0; i < 8; i++)
        blob(
          Math.random() * S,
          Math.random() * S,
          6 + Math.random() * 9,
          "rgba(255,246,220,0.32)",
        );
    } else if (kind === "goo") {
      // sticky goo: a wet pink that carries its own colour (tint it white), pooled darker in its hollows,
      // with the round bright skins of bubbles and the long highlights of something that has not set
      ctx.fillStyle = "#ff4fa8";
      ctx.fillRect(0, 0, S, S);
      for (let i = 0; i < 20; i++) blob(Math.random() * S, Math.random() * S, 12 + Math.random() * 18, "rgba(196,24,112,0.55)");
      for (let i = 0; i < 14; i++) blob(Math.random() * S, Math.random() * S, 9 + Math.random() * 12, "rgba(255,130,196,0.5)");
      for (let i = 0; i < 22; i++) { // bubbles: a dark rim, a lit dome, a glint
        const x = Math.random() * S, y = Math.random() * S, r = 1.6 + Math.random() * 3.4;
        blob(x, y, r * 1.5, "rgba(150,10,84,0.55)");
        blob(x - r * 0.12, y - r * 0.12, r, "rgba(255,156,210,0.9)");
        blob(x - r * 0.38, y - r * 0.38, r * 0.34, "rgba(255,246,252,0.95)");
      }
      for (let i = 0; i < 9; i++) blob(Math.random() * S, Math.random() * S, 3 + Math.random() * 5, "rgba(255,232,246,0.42)");
    } else if (kind === "snow") {
      // wind-packed snow: near-white ground, cold hollows, bright crusts, a
      // scatter of ice glints. Pale enough that vertex paint and tint own the hue.
      ctx.fillStyle = "#f3f6fb";
      ctx.fillRect(0, 0, S, S);
      for (let i = 0; i < 22; i++) {
        const v = 214 + Math.floor(Math.random() * 16);
        blob(Math.random() * S, Math.random() * S, 10 + Math.random() * 16, `rgba(${v - 12},${v},${v + 22},0.34)`);
      }
      for (let i = 0; i < 16; i++)
        blob(Math.random() * S, Math.random() * S, 6 + Math.random() * 10, "rgba(255,255,255,0.55)");
      for (let i = 0; i < 9; i++) {
        // sastrugi: long soft drift streaks, all on one wind heading
        const x = Math.random() * S, y = Math.random() * S;
        for (let k = 0; k < 6; k++) blob(x + k * 5, y + k * 1.4, 4.5, "rgba(190,206,232,0.2)");
      }
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      for (let i = 0; i < 70; i++) ctx.fillRect(Math.random() * S, Math.random() * S, 0.6, 0.6);
    } else if (kind === "moss") {
      // grown-over stonework: pale block courses drowning under soft green
      // creep — the lush-ruin wall the jungle levels want
      ctx.fillStyle = "#c9cfbe";
      ctx.fillRect(0, 0, S, S);
      for (let row = 0; row < 4; row++) {
        const off = row % 2 === 0 ? 0 : 16;
        for (let cx = -1; cx < 5; cx++) {
          const v = 200 + Math.floor(Math.random() * 26);
          ctx.fillStyle = `rgb(${v - 6},${v},${v - 14})`;
          ctx.fillRect(cx * 32 + off + 2, row * 32 + 2, 28, 28);
          ctx.fillStyle = "rgba(96,108,88,0.4)";
          ctx.fillRect(cx * 32 + off + 2, row * 32 + 26, 28, 4);
        }
      }
      for (let i = 0; i < 22; i++) {
        const g = 170 + Math.floor(Math.random() * 46);
        blob(
          Math.random() * S,
          Math.random() * S,
          9 + Math.random() * 14,
          `rgba(${g - 62},${g},${g - 78},0.5)`,
        );
      }
      for (let i = 0; i < 8; i++)
        blob(
          Math.random() * S,
          Math.random() * S,
          6 + Math.random() * 9,
          "rgba(70,96,58,0.3)",
        );
      for (let i = 0; i < 6; i++)
        blob(
          Math.random() * S,
          Math.random() * S,
          4 + Math.random() * 6,
          "rgba(240,248,220,0.28)",
        );
    } else if (kind === "pavement") {
      // concrete: 32px slabs, expansion lines, speckle so aprons don't band
      for (let py = 0; py < 2; py++) {
        for (let px = 0; px < 2; px++) {
          const v = 214 + Math.floor(Math.random() * 22);
          ctx.fillStyle = `rgb(${v},${v},${v - 6})`;
          ctx.fillRect(px * 32, py * 32, 32, 32);
        }
      }
      ctx.fillStyle = "rgba(150,150,145,0.5)";
      for (let i = 0; i < 44; i++)
        ctx.fillRect(Math.random() * 63, Math.random() * 63, 1.5, 1.5);
      ctx.fillStyle = "rgba(105,105,100,0.65)"; // expansion joints
      ctx.fillRect(0, 31, 64, 2);
      ctx.fillRect(31, 0, 2, 64);
      ctx.fillRect(0, 0, 64, 1);
      ctx.fillRect(0, 0, 1, 64);
      ctx.fillStyle = "rgba(255,255,250,0.5)"; // sun-bleached slab lips
      ctx.fillRect(0, 33, 64, 1);
      ctx.fillRect(33, 0, 1, 64);
    } else if (kind === "asphalt") {
      // FULL-COLOUR (pair with a white material): blacktop + painted lane
      // line along one tile edge — tiled, it reads as parking-lot bays.
      ctx.fillStyle = "#3e4046";
      ctx.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 120; i++) {
        const v = 44 + Math.floor(Math.random() * 46);
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
        ctx.fillRect(Math.random() * 63, Math.random() * 63, 1.5, 1.5);
      }
      ctx.strokeStyle = "rgba(22,22,26,0.7)"; // hairline cracks
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        let px = Math.random() * 64;
        ctx.moveTo(px, 0);
        for (let s = 1; s <= 4; s++) {
          px += (Math.random() - 0.5) * 14;
          ctx.lineTo(px, s * 16);
        }
        ctx.stroke();
      }
      ctx.fillStyle = "#e8e2c8"; // worn paint stripe
      ctx.fillRect(0, 0, 64, 3);
      ctx.fillStyle = "rgba(62,64,70,0.5)"; // scuff it back
      for (let i = 0; i < 10; i++) ctx.fillRect(Math.random() * 62, 0, 3, 2);
    } else if (kind === "metal") {
      // brushed deck plate: lengthwise strokes, panel seams, corner rivets
      ctx.fillStyle = "#dde0e4";
      ctx.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 40; i++) {
        const v = 200 + Math.floor(Math.random() * 46);
        ctx.fillStyle = `rgba(${v},${v + 2},${v + 8},0.7)`;
        ctx.fillRect(0, Math.random() * 63, 34 + Math.random() * 30, 1);
      }
      ctx.fillStyle = "rgba(110,116,128,0.8)"; // seams
      ctx.fillRect(0, 0, 64, 2);
      ctx.fillRect(0, 0, 2, 64);
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.fillRect(0, 2, 64, 1);
      ctx.fillStyle = "rgba(90,96,108,0.9)"; // rivets
      for (const [rx, ry] of [
        [6, 6],
        [58, 6],
        [6, 58],
        [58, 58],
        [32, 6],
        [32, 58],
      ] as const) {
        ctx.fillRect(rx - 1, ry - 1, 3, 3);
      }
    } else if (kind === "plank") {
      // boardwalk: 8px cross-planks, staggered butt joints, worn grain
      for (let p = 0; p < 8; p++) {
        const v = 216 + Math.floor(Math.random() * 26);
        ctx.fillStyle = `rgb(${v},${v - 18},${v - 40})`;
        ctx.fillRect(0, p * 8, 64, 8);
        ctx.fillStyle = "rgba(110,80,50,0.8)";
        ctx.fillRect(0, p * 8, 64, 1); // seam
        ctx.fillRect(((p * 29) % 61) + 2, p * 8, 1, 8); // butt joint
        ctx.fillStyle = "rgba(140,105,65,0.5)"; // grain scratch
        ctx.fillRect(
          Math.random() * 40,
          p * 8 + 2 + Math.random() * 4,
          14 + Math.random() * 18,
          1,
        );
      }
      ctx.fillStyle = "rgba(255,240,210,0.35)";
      for (let i = 0; i < 12; i++)
        ctx.fillRect(Math.random() * 60, Math.random() * 62, 3, 1);
    } else {
      // sand: warm tonal pools under soft ripple shadows
      ctx.fillStyle = "#f3ecd6";
      ctx.fillRect(0, 0, S, S);
      for (let i = 0; i < 18; i++) {
        const v = 205 + Math.floor(Math.random() * 34);
        blob(
          Math.random() * S,
          Math.random() * S,
          16 + Math.random() * 20,
          `rgba(${v},${v - 12},${v - 40},0.35)`,
        );
      }
      for (let i = 0; i < 8; i++)
        blob(
          Math.random() * S,
          Math.random() * S,
          10 + Math.random() * 12,
          "rgba(255,250,232,0.35)",
        );
      ctx.strokeStyle = "rgba(186,164,120,0.22)";
      ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        const y = 12 + i * 24;
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(S * 0.3, y + 7, S * 0.7, y - 7, S, y);
        ctx.stroke();
      }
    }
    const tex = Level.finishTex(new THREE.CanvasTexture(canvas));
    this.surfTexCache.set(kind, tex);
    return tex;
  }

  // ONE place that finishes a painted texture, so no surface in the game is
  // accidentally left raw. Three things matter and all three were missing:
  //   colorSpace  — a canvas holds sRGB values. Left unset, three samples them
  //                 as if they were already linear and the output pass
  //                 brightens them again, which is why every deck read washed
  //                 out and chalky no matter what colour it was tinted.
  //   anisotropy  — floors are viewed at grazing angles almost all the time,
  //                 which is exactly where isotropic mipmaps smear to mush.
  //   filtering   — trilinear both ways. Nearest was a deliberate era choice.
  private static maxAniso = 8;
  static finishTex<T extends THREE.Texture>(tex: T, repeatWrap = true): T {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Level.maxAniso;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    if (repeatWrap) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    tex.needsUpdate = true;
    return tex;
  }
  // The renderer knows the real cap; main calls this once at boot.
  static setMaxAnisotropy(n: number): void {
    Level.maxAniso = Math.max(1, Math.min(16, Math.floor(n)));
  }

  // How a surface catches the light. Lambert has no specular term at all,
  // which is why every deck read like matte paper no matter what it was made
  // of. These are deliberately restrained — a sealed concrete floor has a
  // sheen, it is not a mirror — but it is the difference between a shape and
  // a silhouette when the sun is low.
  private static readonly SHEEN: Record<
    string,
    { spec: number; shine: number }
  > = {
    metal: { spec: 0x6e7784, shine: 60 },
    goo: { spec: 0xb89aa8, shine: 96 }, // wet
    'kook-metal': { spec: 0x52646b, shine: 62 },
    'kook-branch-metal': { spec: 0x52646b, shine: 62 },
    pavement: { spec: 0x2e3238, shine: 22 },
    asphalt: { spec: 0x24262a, shine: 14 },
    stone: { spec: 0x2a2c30, shine: 18 },
    'skystream-marble': { spec: 0x727c85, shine: 74 },
    checker: { spec: 0x34383e, shine: 26 },
    plank: { spec: 0x22201c, shine: 12 },
    wood: { spec: 0x1e1c18, shine: 10 },
    "coast-terrain": { spec: 0x24251d, shine: 7 },
    "coast-turf": { spec: 0x101a10, shine: 3 },
    "coast-bedrock": { spec: 0x24251d, shine: 7 },
    "custard-sandstone": { spec: 0x29271d, shine: 9 },
    "coast-moss": { spec: 0x101a10, shine: 3 },
    "coast-stone": { spec: 0x24251d, shine: 7 },
    "treehouse-timber": { spec: 0x1e1c18, shine: 10 },
    "treehouse-stone": { spec: 0x202620, shine: 8 },
    "treehouse-loam": { spec: 0x0d100e, shine: 3 },
    "treehouse-beach": { spec: 0x141410, shine: 4 },
    "treehouse-canvas": { spec: 0x101010, shine: 3 },
    sand: { spec: 0x141414, shine: 4 },
    sunsoil: { spec: 0x10100b, shine: 3 },
    dirt: { spec: 0x121212, shine: 3 },
    grass: { spec: 0x101410, shine: 3 },
    jungle: { spec: 0x101410, shine: 3 },
    moss: { spec: 0x0e120e, shine: 3 },
  };
  // Rebuild a source material as a lit surface with a tiled texture on it,
  // keeping whatever the caller had set (tint, emissive, side, transparency).
  private surfaceMat(
    src: THREE.Material,
    kind: string,
  ): THREE.MeshPhongMaterial {
    const l = src as THREE.MeshLambertMaterial;
    const sheen = Level.SHEEN[kind] ?? { spec: 0x1a1c20, shine: 12 };
    const m = new THREE.MeshPhongMaterial({
      color: l.color ? l.color.clone() : new THREE.Color(0xffffff),
      emissive: l.emissive ? l.emissive.clone() : new THREE.Color(0x000000),
      specular: new THREE.Color(sheen.spec),
      shininess: sheen.shine,
      side: src.side,
      transparent: src.transparent,
      opacity: src.opacity,
      depthWrite: src.depthWrite,
      alphaTest: src.alphaTest,
      flatShading:
        (l as unknown as { flatShading?: boolean }).flatShading ?? false,
    });
    m.userData = { ...src.userData };
    m.userData.junglePainterly=this.jungleStyle==='painterly';
    return m;
  }

  // Per-deck copy of a base material with a surface texture tiled on it.
  private kookRoofBump():THREE.Texture {
    const key='kook-metal-height';let texture=this.surfTexCache.get(key);
    if(!texture){texture=this.surfaceImage('rooftop-kook/metal-height.webp');texture.colorSpace=THREE.NoColorSpace;this.surfTexCache.set(key,texture);}
    return texture;
  }
  private patterned(
    mat: THREE.Material,
    w: number,
    d: number,
    kind = "checker",
  ): THREE.MeshPhongMaterial {
    if (kind === "ice") return createIceMaterial(mat);
    const m = this.surfaceMat(mat, kind);
    if (kind === "solid" || kind === "rubber") {
      m.map = null;
      m.userData.texKind = kind;
      return m;
    }
    const tex = this.surfaceTexture(kind).clone();
    const density =
      kind === "grass"
        ? 8.5 // soft 128px kinds tile larger so blobs read
        : kind === "jungle"
          ? 8
          : kind === "wood" || kind === "treehouse-timber"
            ? 3.2
            : kind === "plank"
              ? 3.4
              : kind === "sand" || kind === "sunsoil" || kind === "snow"
                ? 7.5
                  : kind === "dirt"
                    ? 7
                    : kind === "treehouse-loam"
                      ? 6.5
                  : kind === "moss"
                    ? 6
                    : kind === "pavement"
                      ? 6
                      : kind === "asphalt"
                        ? 8 // one paint stripe per 8u = parking bays
                        : kind === "metal"
                          ? 3
                          : 4;
    tex.repeat.set(
      Math.max(1, Math.round(w / density)),
      Math.max(1, Math.round(d / density)),
    );
    tex.needsUpdate = true;
    m.map = tex;
    m.userData.texKind = kind; // capture: editing a copy of a level reads this back
    if(kind==='kook-metal'||kind==='kook-branch-metal'){
      m.bumpMap=this.kookRoofBump().clone();m.bumpMap.repeat.copy(tex.repeat);m.bumpScale=.085;
    }
    // Optional roof routes intentionally cross courtyard edges at the same
    // height. Resolve their visual priority without moving either collider.
    if(kind==='kook-branch-metal'){m.polygonOffset=true;m.polygonOffsetFactor=-2;m.polygonOffsetUnits=-4;}
    addMasonryLook(m, kind);
    if (this.jungleAtmosphere && (kind === "dirt" || kind === "sunsoil")) {
      m.userData.jungleDapple = true;
      m.userData.jungleDirt = true;
      addJungleDapple(m, this.jungleTime);
    }
    return m;
  }

  // Shared structural materials — one per role per level (walls, blocks,
  // curbs, logs, rocks...), fixed texture repeat. Box UVs run 0..1 per face,
  // so most textures follow the authored repeats; masonry uses metric projection.
  // kind '' = no map (flat painted accents). Builders re-tint via *Tint fields
  // BEFORE placing geometry.
  private baseMats = new Map<string, THREE.MeshPhongMaterial>();
  private baseMat(
    key: string,
    color: number,
    kind = "",
    rx = 2,
    ry = 2,
  ): THREE.MeshPhongMaterial {
    let m = this.baseMats.get(key);
    if (m) return m;
    const sheen = Level.SHEEN[kind] ?? { spec: 0x1a1c20, shine: 12 };
    m = new THREE.MeshPhongMaterial({
      color,
      specular: sheen.spec,
      shininess: sheen.shine,
    });
    m.userData.junglePainterly=this.jungleStyle==='painterly';
    if (kind !== "") {
      const tex = this.surfaceTexture(kind).clone();
      tex.repeat.set(rx, ry);
      tex.needsUpdate = true;
      m.map = tex;
      m.userData.texKind = kind; // capture reads this back
    }
    addMasonryLook(m, kind);
    this.baseMats.set(key, m);
    if (this.jungleAtmosphere && (kind === "dirt" || kind === "sunsoil")) {
      m.userData.jungleDapple = true;
      m.userData.jungleDirt = true;
      addJungleDapple(m, this.jungleTime);
    }
    return m;
  }

  // A greybox level draws hazard frames and rolling stones in the scenery's one flat grey, with no texture.
  private hazardFrameMat(key: string, color: number, kind: string, rx = 2, ry = 2): THREE.MeshPhongMaterial {
    return this.jungleStyle === "greybox" ? this.baseMat(`greybox ${key}`, GREYBOX_SCENERY_COLOUR) : this.baseMat(key, color, kind, rx, ry);
  }

  // Per-level structural palette. Builders re-tint these before placing.
  private wallTint = 0xb89a70; // perimeter walls / end wall
  private blockTint = 0xc0a878; // step blocks, stair climbs
  private curbTint = 0xe8a84e; // painted deck-edge strips
  private bermTint = 0x3f8a34; // jungle strip shoulders
  private bermTexture(kind: string): string { return this.jungleStyle === "greybox" ? "" : kind; }

  // Rails come out of rails.ts plain grey; reskin every segment in light steel
  // and the posts in dark iron. They used to carry a drifting violet chrome
  // texture, which read as a magic effect rather than as something to grind —
  // a rail wants to look like metal and get out of the way. Shared materials.
  // Visual only: rail snap logic never looks at these meshes.
  private dressRails(): void {
    const railMat = new THREE.MeshPhongMaterial({
      color: 0xc9d0d8,
      specular: 0x6a727c,
      shininess: 40,
    });
    const postMat = new THREE.MeshLambertMaterial({
      color: 0x3c424e,
      emissive: 0x11141a,
    });
    let rockCopingMat:THREE.MeshStandardMaterial|undefined;
    for (const rail of this.rails) {
      if (rail.floating) {
        if (!EDITOR_BUILD) batchRailVisuals(rail.object);
        continue; // keep the waterline floats and jump bands
      }
      if (rail.object.userData.nightworksRock || rail.object.userData.cityRail) continue;
      rail.object.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.material = rail.object.userData.carlisleRockCoping
          ? (rockCopingMat??=new THREE.MeshStandardMaterial({color:0x968c72,roughness:.94,metalness:0}))
          : m.geometry.type === "CylinderGeometry" ? railMat : postMat;
      });
      if(!EDITOR_BUILD)batchRailVisuals(rail.object);
    }
  }

  constructor(
    scene: THREE.Scene,
    entry: LevelEntry = builtins()[0],
    preserveResourcesOnFailure?: Level,
  ) {
    if (isRetiredCourse(entry.id)) throw new Error("Inactive campaign slot");
    this.scene = scene;
    this.desertContacts=hasDesertContacts(entry.id)?new DesertContacts(this.worldSolids,entry.id==='bryce-canyon'):null;
    scene.add(this.root);
    this.root.add(this.discardedBoards.root, this.breakableScenery.root, this.crateEffects.root, this.setPieces.root, this.storm.root);
    this.discardedBoards.onImpact = (broken, speed, floor) => {
      const volume = Math.min(broken ? .4 : .28, .07 + speed * .012);
      sfx.play(broken ? 'crateBreak1' : 'crateBounce', volume, broken ? 1.15 : 1.3);
      if (floor) {
        const material = contactMaterial(floor, this.wetsFeet(floor.x, floor.y, floor.z));
        sfx.play(material + '.palm1', volume * .7, 1.18);
      }
    };
    this.breakableScenery.onBreak = kind => sfx.play(kind === 'glass' ? 'crateBreak2' : 'crateBreak1', .4, kind === 'glass' ? 1.65 : 1.15);
    this.discardedBoards.onSpinHit = (position, removed) => {
      puffs.burst(removed ? 'dustLand' : 'crateSmash', position.x, position.y, position.z,
        { surface: 'wood', groundY: position.y - 0.1, strength: removed ? 0.8 : 0.55 });
      sfx.play(removed ? 'crateBounce' : 'crateBreak1', removed ? .18 : .35, removed ? 1.5 : 1.15);
    };
    this.name = entry.name;
    this.id = entry.id;
    this.railNavigation = entry.data?.railNavigation ?? null;
    const campaignDefinition = campaignLevelById(entry.id);
    this.isBossLevel = !!campaignDefinition?.placeholder || !!campaignDefinition?.boss || !!entry.data?.encounter || isCompetitionLevel(entry.id);
    this.allowsCrystal = !this.isBossLevel && levelAllowsCrystal(entry.id);
    this.allowsBonus = !this.isBossLevel && levelAllowsBonus(entry.id);
    this.relicTime = resolveRelicTime(entry.id, entry.data);
    this.medalTimes = resolveMedalTimes(entry.id, entry.data);
    // A user level carries its own component data and builds through the same
    // pipeline the editor writes. A built-in has none, so its id picks the
    // hand-coded builder — built-ins stay pristine, editing one forks a copy.
    try {
      this.buildEntry(entry);
    } catch (error) {
      // A rejected runtime workload can happen after ordinary terrain and its
      // BVHs exist. Constructors have no returned Level for the editor to free.
      this.dispose(preserveResourcesOnFailure);
      throw error;
    }
  }

  private buildEntry(entry: LevelEntry): void {
    if (entry.data)
      this.buildCustom(
        migrateCustomLevel(
          JSON.parse(JSON.stringify(entry.data)) as CustomLevelData,
        ),
      );
    else if (entry.id === "gouraud-vortex") {
      const { GouraudVortex } = levelSources();
      const vortex = this.vortex = new GouraudVortex();
      this.root.add(vortex.mesh);
      this.groundMeshes.push(vortex.mesh);
      vortex.contact(this.spawnPos);
      this.spawnPos.y += .1;
      this.finishZ = this.endWallZ = -1e9;
      this.killY = -12;
      this.cameraRig = vortex.cameraRig;
      this.atmosphere = vortex.atmosphere;
    }
    else if (entry.id === "flats") this.buildFlats();
    else if (entry.id === "sky") this.buildSkyBridge();
    else if (entry.id === "dark") this.buildNightworks();
    else if (entry.id === "warproom") this.buildWarpRoom();
    else if (entry.id === "beachfront") this.buildUnityBeachfront();
    else this.buildJungle(); // "jungle": the enclosed corridor course
    if (this.builtFromData?.encounter === 'titan') this.boss = new TitanEncounter(this, this.root, this.builtFromData);
    else if (this.builtFromData?.encounter === 'gorgon') this.boss = new GorgonEncounter(this, this.root, this.builtFromData);
    else if (this.builtFromData?.encounter === 'utu-boys') this.boss = new UtuEncounter(this, this.root);
    // Older published Sky Bridge data inherits the native sightline defaults.
    // Explicit atmosphere/material-fog fields can override them; copy/export
    // materializes the effective defaults before assigning a different ID.
    if (entry.id === "sky") {
      this.skyBackdrop = "fog";
      if (this.builtFromData?.keepPlayFog === undefined) this.keepPlayFog = true;
      this.theme.fogNear = SKY_BRIDGE_FOG_NEAR;
      this.theme.fogFar = SKY_BRIDGE_FOG_FAR;
    }
    if (isCampaignLevel(entry.id) && !isCompetitionLevel(entry.id)) {
      if (this.allowsCrystal && !this.crystalPickup) this.placeCampaignCrystal();
      if (this.allowsBonus && !this.bonusPlatform) this.placeDefaultBonusPlatform();
    }
    // The entrance and the parent gem tally resolve the same authored room.
    // Explicit editor entrances use the fallback when their parent is unknown.
    if (this.bonusPlatform) this.bonusCrateTotal = levelSources().bonusCrateCount(entry.id);
    // Nitro belongs to the Level instance that owns it. Derive its clear
    // switch after every builder has finished so ordinary courses, published
    // replacements, user levels, and the separately-constructed bonus stage
    // all get the same rule without hard-coded level lists.
    this.placeSystemicEndNitroBang();
    if(!EDITOR_BUILD&&this.builtFromData)this.ropeBridges.bind(this.builtFromData,this.root,this.groundMeshes);
    for(const bearer of this.ropeBridges.bearerRopes)this.rails.push(bearer.rail);
    this.sealVertBacks(); // every pipe is placed by now, so shared ridges are known
    for (const lift of this.pipeLifts) lift.pipe.liftTo(cycleOffset(lift, this.time), false);
    // Legacy native slabs add inset curbs before the whole course is known.
    // Apply the same travel test here once all zones and camera nodes exist.
    // Terrain berm lips carry the automaticCurb tag too, but only so nobody
    // tightrope-walks them. They are authored with their strip and run along
    // it, so they stay grindable whichever way the strip is turned.
    this.rails = this.rails.filter(rail => !rail.object.userData.automaticCurb || this.terrainRails.has(rail) ||
      this.edgeFollowsTravel(rail.points[0], rail.points[rail.points.length - 1]));
    this.buildSystemicSurfaceEdgeRails();
    for(const edge of this.ropeBridges.edges){this.surfaceEdgeRails.push(edge.rail);this.surfaceEdgeOwners.set(edge.rail,edge.owner);}
    this.dressRails(); // every builder is done adding rails by now
    this.syncTrickPrimitives(new Set<DeckTrickKind>(), false);
    if (this.skateCollectathon && this.gateSpec)
      this.skateCollectathon.entrance(this.root, new THREE.Vector3(this.gateSpec.x, this.gateSpec.y, this.gateSpec.z));
    if (this.hudMode !== "bonus" && this.hudMode !== "hub" && !this.skatepark && !this.boss && !isCompetitionLevel(entry.id)) {
      if(entry.id !== 'enemy-lab' && !this.builtFromData?.emberCourt&&!this.gentle)this.placeClock(); // no trial watch on the practice wharf
      this.placeComboOrb(); // optional, explicitly authored secret challenge
    }
    if((isCampaignLevel(entry.id)||entry.id==='codex-lab')&&this.hudMode!=='bonus'&&this.hudMode!=='hub'&&!this.isBossLevel&&!this.skatepark)
      this.placeStartWarpPad();
    this.bakeDecor(); // any batched decor the builder didn't flush itself
    this.jungleAssets?.flush();
    this.cityAssets?.flush();
    if(this.builtFromData?.emberCourt)this.emberCourt=new EmberCourtPresentation(this.root);
    if(this.builtFromData?.lostBoard)this.lostBoard=new LostBoard(this.root,this.builtFromData.lostBoard);
    if(this.builtFromData?.components.some(c=>c.nm==='Motu / continuous concrete apron'))
      this.motuBeach=new MotuBeachPresentation(this.root,this.builtFromData.components);
    if (this.jungleAtmosphere) {
      if (this.builtFromData?.keepPlayFog === undefined) this.keepPlayFog = true;
      Object.assign(this.theme, JUNGLE_THEME_OVERRIDES);
      for (const mesh of this.groundMeshes) {
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          if (material.userData.jungleDapple) continue;
          material.userData.jungleDapple = true;
          material.userData.junglePainterly=this.jungleStyle==='painterly';
          material.userData.jungleDirt = material.userData.texKind === "dirt" || material.userData.texKind === "sunsoil";
          addJungleDapple(material, this.jungleTime);
        }
      }
      if(this.jungleDepthFade)this.root.traverse(object=>{
        const mesh=object as THREE.Mesh;
        if(mesh.isMesh)for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])addJungleDepthFade(material);
      });
    }
    if (this.nightworksRocks) {
      if (this.builtFromData?.keepPlayFog === undefined) this.keepPlayFog = true;
      Object.assign(this.theme, NIGHTWORKS_THEME_OVERRIDES);
    }
    if (this.noFogLevel) this.stripFog();
    this.buildTorchLights(); // every torch is placed by now — the pool is sized once
    this.clearPlayFog(); // ...and the course you run on comes back out of it
    this.enlargeNativeCrateLayout();
    this.reconcileCrateColumnGrounds(); // support floors cannot depend on component order
    this.refreshCartonTops(true);
    if (!EDITOR_BUILD && this.enemies.length) void prepareEnemySounds(this.enemies);
    this.snapshotHome(); // reset needs the authored positions before fitting the crate tracks
    this.updateConveyors(0);
    for (const tide of this.tides) tide.bind(this.crates);
    this.ropeBridges.bindCrates(this.crates);
    this.rebuildCrateRails(); // every crate is placed: derive the grind lines
    // All geometry and authoring transforms are now final. Build local-space
    // BVHs before the first gameplay tick so every ground consumer—landing,
    // teeter, shadows, ledges, crates and editor picking—uses the same
    // accelerated Mesh.raycast contract with no first-query hitch.
    this.root.updateMatrixWorld(true);
    this.installGroundAcceleration(this.groundMeshes);
    // Register after component transforms. Ghost wedges share the existing
    // ground-membership switch/checkpoint lifecycle, including hard resets.
    this.root.traverse(object=>{
      const mesh=object as THREE.Mesh;
      const moving=mesh.userData.moverId!==undefined||mesh.userData.bridgeBoard===true||mesh.userData.slotStepId!==undefined;
      if(mesh.isMesh && (mesh.userData.solidSides || moving) && !mesh.userData.carlisleScenery)
        this.meshSideCollisions.add(mesh,()=>this.groundMeshes.includes(mesh),moving);
    });
    if(!this.isCampaignMap){
      this.worldSurfaceBinding=new WorldSurfaceBinding(this.root,this.worldSolids,{
        // Keep the pre-session player support set globally. Shared scenery
        // geometry remains available to debris, without becoming new floors
        // that compete with authored walking and skating surfaces.
        sceneryGround:false,
        sceneryGroundFor:this.desertContacts?isDesertRock:undefined,
        ground:()=>this.groundMeshes,active:mesh=>{
          // Spin activation already retires the authored upright wall. The
          // swinging leaf becomes physical support only after it settles.
          const bridge=this.spinBridges.length?this.spinBridgeMeshes.get(mesh):undefined;
          if(bridge?.activated&&!bridge.deployed)return false;
          const c=this.crumbles[mesh.userData.crumbleId];return !c||c.state!=='fall'&&c.state!=='gone';
        },walls:()=>this.walls,wallPath:box=>this.wallPathForBox(box),wallSource:box=>this.worldWallSources.get(box),
        component:object=>{for(let at:THREE.Object3D|null=object;at&&at!==this.root;at=at.parent){if(at.userData.assetBatchRoot)return undefined;const index=at.userData.editorIdx;if(Number.isInteger(index))return this.builtFromData?.components[index];}return undefined;},
      });
      this.worldSurfaceBinding.prepare();
    }else this.worldSolids.enabled=false;
    if (this.water && !this.campaignWorldMap) {
      const shorelineMeshes:THREE.Mesh[]=[];
      if(this.capturedOceanSpec?.shoreGeometry==='ground')shorelineMeshes.push(...this.groundMeshes.filter(mesh=>!mesh.userData.noWaterShore));
      else this.root.traverse(object=>{
        const mesh=object as THREE.Mesh;
        if(mesh.isMesh && !mesh.userData.editorGhost && mesh.visible && !mesh.userData.noWaterShore)shorelineMeshes.push(mesh);
      });
      this.water.setShoreGeometry(shorelineMeshes);
      this.islandShoreFoam?.bindSurf(this.water.surfUniforms);
    }
    // Every play build draws its floating fruit through spatial instance cells
    // (first validated on Drowned Crown). Editor builds keep one pickable mesh
    // per pickup; pickups spawned later stay native.
    if (!EDITOR_BUILD)
      this.pickupVisualBatch = new PickupVisualBatch(this.root, this.pickups);
    // Only the original plate should be registered for ground or side hits.
    if (!EDITOR_BUILD) for (const { mesh } of this.movers) {
      if (mesh.userData.pickupLift) this.pickupLifts.push(new PickupLift(mesh));
    }
    // Repeated crate shells are instanced once their sculpts have settled, so
    // the batch normally exists before the covered warm-up frame. Editor
    // builds keep one pickable crate per component.
    if (!EDITOR_BUILD && this.crates.some(c => c.art)) {
      this.crateShellBatchWanted = true;
      this.crateShellBatchReady = Promise.allSettled(this.crates.map(c => c.art?.ready)).then(() => {
        if (!this.crateShellBatchWanted) return; // disposed while sculpts loaded
        this.crateShellBatchWanted = false;
        this.crateShellBatch = new CrateShellBatch(this.root, this.crates);
      });
    }
    // A large grey box is a thousand flat-coloured blocks. One that asks for it has
    // them drawn by the cell; they stay in place for everything that reads them.
    if (!EDITOR_BUILD && this.builtFromData?.batchedBlocks)
      this.plainBlockBatch = new PlainBlockBatch(this.root, this.builtFromData.components);
    // Every collider and grind edge was built in its authored place. Only now
    // may the bodies that arrive later step out to where they wait.
    this.resetSetPieces(true);
    this.storm.settle();
  }

  /** The boulders that can set off a cue: the pursuers, wherever their mass is moving or parked. */
  private rollingBodies(parked = false): RollingBody[] {
    const course = this.boulder?.course; if (!course) return [];
    return course.actors.filter(a => parked ? a.phase === 'jammed' : ['chasing', 'dropping', 'retiring', 'falling'].includes(a.phase))
      .map(a => ({ position: a.stone.mesh.position, radius: a.stone.r,
        velocity: course.tangentBoulder(a.progress).multiplyScalar(a.speed || a.pace) }));
  }
  /** In the editor every piece stands where it is authored; back in play each waits for its cue again. */
  stageSetPieces(editing: boolean): void {
    for (const t of this.torches) if (t.cue) { t.cue.time = -1; t.wantBurn = editing || !t.cue.cold ? 1 : 0; }
    if (!this.setPieces.active && !this.storm.active) return;
    if (editing) this.setPieces.display(); else { this.setPieces.visited = false; this.resetSetPieces(true); }
    if (editing) this.storm.stage(true); else { this.storm.stage(false); this.storm.reset(null); }
  }
  resetSetPieces(hard: boolean, passed = false): void {
    this.cameraQuake = 0;
    const course = this.boulder?.course, start = course && !hard ? course.project(this.currentSpawn) : null;
    // The boulder waiting behind the rider rolls that stretch again, so what it smashes, strikes and blows out there is whole again too.
    const next = course?.actors[course.stage], rolls = next?.phase === 'waiting' ? next.progress : Infinity;
    const behind = course && start !== null ? (point: THREE.Vector3, by: SetPieceCue['by']): boolean => course.project(point) < Math.min(start - 1, by === 'boulder' ? rolls : Infinity) : null;
    this.setPieces.visited ||= this.setPieces.begun || this.storm.begun || this.torches.some(t => t.cue?.data.visit === 'first' && t.cue.time >= (t.cue.data.delay ?? 0));
    this.storm.reset(behind, this.setPieces.visited);
    // A fire that was blown out, or lit, behind the restart stays so.
    for (const t of this.torches) if (t.cue) {
      const { data, trigger } = t.cue, past = this.setPieces.visited && data.visit === 'first' || (t.cue.time >= 0 || passed && data.by === 'runner') && behind?.(trigger.centre, data.by) === true;
      t.cue.time = past ? Math.max(0, t.cue.time) : -1; t.wantBurn = past === t.cue.cold ? 1 : 0; t.burn = t.wantBurn;
    }
    if (!this.setPieces.active) return;
    // Without a chase there is no road to measure along: what had happened when he took his checkpoint stays.
    const banked = this.activeCheckpoint?.savedSetPieces;
    this.setPieces.reset(hard ? null : behind ?? ((_point, _by, i) => banked?.[i] === true), this.rollingBodies(true), passed, banked);
    this.syncSurfaceEdgeRails();
  }
  private boltStruck(bolt: StormBolt): void {
    const { at, data, cue } = bolt, away = at.distanceTo(this.playerPos), quake = cue?.quake ?? 0;
    this.cameraQuake = Math.max(this.cameraQuake, quake);
    thunder(away, data.thunder ?? 1);
    const clouds = Math.min(6, Math.round((cue?.dust ?? (data.mark ? 1 : 0)) * 2));
    for (let i = 0; i < clouds; i++) {
      const turn = i * 2.39996, reach = (data.mark ?? 3) * Math.sqrt((i + .5) / clouds);
      puffs.burst('dustLandHeavy', at.x + Math.cos(turn) * reach, at.y + .3, at.z + Math.sin(turn) * reach, { strength: 5, count: 10, groundY: at.y, surface: 'stone', tint: 0xb8e7ff, ambient: true });
    }
  }
  private setPieceImpact(at: THREE.Vector3, size: number, dust: number, quake: number, kind: 'leave' | 'land' | 'burst' | 'roll'): void {
    this.cameraQuake = Math.max(this.cameraQuake, quake);
    const near = THREE.MathUtils.clamp(1.15 - at.distanceTo(this.playerPos) / 130, .12, 1);
    if (dust > 0 || quake > 0) {
      if (kind === 'burst' && quake >= .5) sfx.play('tntBoom', .7 * near, .58);
      sfx.play('crunch', near, kind === 'leave' ? .62 : size > 24 ? .4 : .5);
    }
    const clouds = Math.min(10, Math.round(dust * (kind === 'leave' ? 1 : 2)));
    for (let i = 0; i < clouds; i++) {
      const turn = i * 2.39996, reach = Math.min(12, size * .3) * Math.sqrt((i + .5) / clouds);
      const x = at.x + Math.cos(turn) * reach, z = at.z + Math.sin(turn) * reach, y = at.y - (kind === 'land' ? Math.min(3, size * .12) : 0) + (kind === 'burst' ? (i % 3 - 1) * size * .1 : 0);
      puffs.burst('dustLandHeavy', x, y, z, { strength: 5, count: 9, groundY: y - 1, surface: 'stone', tint: 0xb9b2a6, ambient: true });
    }
  }

  private installGroundAcceleration(meshes: readonly THREE.Mesh[]): void {
    const acceleration = accelerateGroundMeshes(meshes);
    for(const mesh of meshes)accelerateCityGround(mesh);
    for (const geometry of acceleration.ownedGeometries)
      this.acceleratedGroundGeometries.add(geometry);
    this.groundAccelerationBuildMs += acceleration.stats.buildMs;
    // The final pass supplies unduplicated mesh/triangle/memory totals, while
    // build time includes the early support-query pass.
    this.groundAccelerationStats = {
      ...acceleration.stats, buildMs: this.groundAccelerationBuildMs,
    };
  }

  // WHERE EVERYTHING STARTED.
  //
  // Two systems move authored objects at runtime and neither can be undone
  // from the level data. settleCrates drops a crate whose support was smashed,
  // rewriting mesh.position.y, userData.baseY and the collision box in place. A
  // spin kill flings an enemy ballistically on ALL THREE axes for 1.4s before
  // hiding it. reset() put back `alive`, the pose, and the enemy's PATROL axis
  // — and nothing else. So a stack you collapsed came back collapsed, two live
  // crates sharing one cube and z-fighting where a two-high tower used to
  // stand; and a grunt you spun came back metres off its strip, at the wrong
  // deck height, hovering over the drop with a live hit box on it.
  //
  // One snapshot, taken after every builder has run, is all reset() needs.
  // ==== CRATE RUNS ARE RAILS ================================================
  //
  // Two or more crates sitting side by side make a ledge, and a ledge is
  // something you grind. Every maximal run of touching crates that share a top
  // height gets a rail down the middle of that top surface, and grinding one
  // smashes the box you step off over.
  //
  // The runs are DERIVED, never authored. Nothing asks a level to declare a
  // grindable row and nothing enforces that crates line up: the scan simply
  // reports whatever happens to be adjacent right now. A level that stacks its
  // boxes on a grid — which is how they are laid out anyway — gets grind lines
  // for free, and one that scatters them gets none, with no rule to obey
  // either way. Crates that move (a stack settling after its support is
  // smashed) or vanish re-run the scan, so the lines always match the boxes.
  //
  // These rails live OUTSIDE this.rails on purpose. That list is also what the
  // on-foot rail block and the fall-onto-a-bar smack read, and a crate already
  // has its own solid box for both jobs — a crate must not also fence you like
  // a handrail or fold you over like a pole. Only the grind attach path, which
  // reads grindRails, sees them.
  crateRails: Rail[] = [];
  readonly surfaceEdgeRails: Rail[] = [];
  private surfaceEdgeOwners = new Map<Rail, THREE.Mesh>();
  private dynamicSurfaceEdges: {
    mesh: THREE.Mesh; active: () => boolean; matrix: THREE.Matrix4;
    paths: { rail: Rail; local: THREE.Vector3[] }[];
    boundaries: { local: SurfaceBoundaryEdge; eligible: boolean }[];
    ridges: SurfaceBoundaryEdge[];
  }[] = [];
  private crateRunOf = new Map<Rail, Crate[]>();
  private crateRailsDirty = true;
  private grindRailList: Rail[] = [];

  /** Every rail a grind may ATTACH to: the authored ones plus the crate runs. */
  get grindRails(): Rail[] {
    return this.grindRailList;
  }

  /** Adopt an external map's exact collision surfaces and authored rails.
   * Rendering stays with the importing scene; all normal player contact and
   * grind queries still go through the shared level systems. */
  addCollisionSurfaces(meshes: THREE.Mesh[], rails: Rail[]): void {
    for (const mesh of meshes) {
      this.root.add(mesh);
      this.groundMeshes.push(mesh);
      mesh.updateWorldMatrix(true, false);
      if (mesh.userData.solidSides)
        this.meshSideCollisions.add(mesh, () => this.groundMeshes.includes(mesh), mesh.userData.solidDynamic === true);
    }
    this.installGroundAcceleration(meshes);
    this.rails.push(...rails);
    this.crateRailsDirty = true;
    this.rebuildCrateRails();
    this.worldSurfaceBinding?.prepare();
  }

  /** True if this rail is the top of a crate run rather than an authored bar. */
  isCrateRail(rail: Rail): boolean {
    return this.crateRunOf.has(rail);
  }

  /** The boxes that make up this rail's ledge, or null if it is an authored bar. */
  crateRunFor(rail: Rail): readonly Crate[] | null {
    return this.crateRunOf.get(rail) ?? null;
  }

  private componentEdgeGrinding(c: CustomComponent | undefined): boolean {
    if (!c) return true;
    // A rail's collision/support hull is not another platform. Its authored
    // crest owns the grind, including when the hull travels as a mover.
    if (c.t === 'rail' || c.t === 'trickrail') return false;
    if (c.edgeGrinding !== undefined) return c.edgeGrinding;
    if (c.invisible) return false;
    // True vert and swept walls provide their own coping paths. Shore shelves
    // fade into the seabed, rather than ending at a hard platform lip.
    if (
      (c.t === "vertramp" && c.vert !== false) ||
      c.t === "wallpath" ||
      (c.t === "platform" && c.shoreProfile === true)
    )
      return false;
    return true;
  }

  private edgeFollowsTravel(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const dx = b.x - a.x, dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    if (length < 1e-6) return false;
    const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
    const zone = this.zoneAt(x, z);
    let along = dz;
    if (zone) {
      if (zone.dir === 'E' || zone.dir === 'W') along = dx;
    } else {
      const lane = this.laneDirAt(x, (a.y + b.y) / 2, z);
      if (lane) along = dx * lane.x + dz * lane.z;
      else {
        const line = this.railNavigation?.line;
        if (line && line.length >= 2) {
          const course = this.surfaceEdgePath ??= new CoursePath(line);
          const at = this.edgeCourseScratch.set(x, (a.y + b.y) / 2, z);
          const tangent = course.tangent(course.project(at).s, at);
          const horizontal = Math.hypot(tangent.x, tangent.z);
          if (horizontal > 1e-6) along = (dx * tangent.x + dz * tangent.z) / horizontal;
        }
      }
    }
    return Math.abs(along) > length * (CROSSWISE_EDGE_DOT + 1e-8);
  }

  /** Down a hill road a guardrail stands over the edge of the asphalt, and the rail is what he means to catch there. */
  private edgeUnderGuardrail(a: THREE.Vector3, b: THREE.Vector3): boolean {
    if (!this.builtFromData?.downhill) return false;
    const middle = a.clone().add(b).multiplyScalar(.5);
    return this.rails.some(rail => {
      const { distXZ, point } = rail.closestXZ(middle);
      return distXZ < .5 && point.y > middle.y + .4 && point.y < middle.y + 1.4;
    });
  }

  private systemicEdgeAlreadyAuthored(
    start: THREE.Vector3,
    end: THREE.Vector3,
    authoredRails: readonly Rail[],
  ): boolean {
    const edgeDir = end.clone().sub(start).normalize();
    for (const rail of authoredRails) {
      // Most authored edges are far away. Keep the exact baked distance,
      // allocating a point/tangent only when both endpoints can be covered.
      if (rail.closestDistance(start) > 0.2 || rail.closestDistance(end) > 0.2) continue;
      const first = rail.closest(start);
      if (Math.abs(first.tangent.dot(edgeDir)) < 0.98) continue;
      if (rail.points.length > 2) {
        const steps = Math.min(64, Math.max(4, Math.ceil(start.distanceTo(end) / .5)));
        const point = new THREE.Vector3();
        let covered = true;
        for (let i = 1; i < steps; i++) {
          point.copy(start).lerp(end, i / steps);
          if (rail.closestDistance(point) > .2) { covered = false; break; }
        }
        if (!covered) continue;
      }
      return true;
    }
    return false;
  }

  private buildSystemicSurfaceEdgeRails(): void {
    this.surfaceEdgeRails.length = 0;
    this.surfaceEdgeOwners.clear();
    this.dynamicSurfaceEdges.length = 0;
    this.root.updateMatrixWorld(true);
    // Preserve authored-first order as each static surface contributes paths.
    // Reuse one list instead of copying every prior rail for every boundary.
    const authoredRails = [...this.rails];
    const excluded = new Set<THREE.Mesh>();
    for (const halfpipe of this.halfpipes)
      for (const wall of halfpipe.walls) if (wall.userData.vert !== false) excluded.add(wall);
    for (const warp of this.warpPads)
      for (const solid of warp.solids) excluded.add(solid);
    const dynamic = new Map<THREE.Mesh, () => boolean>();
    for (const mover of this.movers) dynamic.set(mover.mesh, () => true);
    for (const crumble of this.crumbles)
      dynamic.set(crumble.mesh, () => crumble.state === 'idle' || crumble.state === 'shake');
    for (const pad of this.phasePads) dynamic.set(pad.mesh, () => pad.on);
    for (const bridge of this.spinBridges) dynamic.set(bridge.mesh, () => bridge.deployed);
    for (const surface of this.outlinedSurfaces) dynamic.set(surface.mesh, () => surface.active);
    for (const body of this.setPieces.bodies) if (body.physical) dynamic.set(body.mesh, () => body.solid);
    const meshes = new Set<THREE.Mesh>([
      ...this.groundMeshes,
      ...this.obstacleEdgeMeshes,
      ...dynamic.keys(),
    ]);
    // Coincident dock and moving-deck edges are independent: a platform must
    // keep all its edges when it leaves the dock. Static deduplication runs first.
    for (const mesh of [...meshes].filter(mesh => !dynamic.has(mesh)).concat([...dynamic.keys()])) {
      if (excluded.has(mesh) || mesh.userData.edgeGrinding === false) continue;
      const componentIndex = mesh.userData.editorIdx as number | undefined;
      const component =
        componentIndex === undefined
          ? ((mesh.userData.woodPathComp ??
              mesh.userData.terrainComp ??
              mesh.userData.vertComp) as CustomComponent | undefined)
          : this.builtFromData?.components[componentIndex];
      if (!this.componentEdgeGrinding(component)) continue;
      const boundaries = surfaceBoundaryEdges(mesh);
      const ridges = component?.ridgeGrinding ? surfaceRidgeEdges(mesh) : [];
      const eligible = boundaries.map(([a, b]) => this.edgeFollowsTravel(a, b) && !this.edgeUnderGuardrail(a, b));
      const edges: SurfaceBoundaryEdge[] = [];
      for (const [rawStart, rawEnd] of [...boundaries.filter((_, i) => eligible[i]), ...ridges]) {
        const start = rawStart.clone();
        const end = rawEnd.clone();
        start.y += 0.05;
        end.y += 0.05;
        if (!dynamic.has(mesh) && this.systemicEdgeAlreadyAuthored(start, end, authoredRails)) continue;
        edges.push([start, end]);
      }
      // A curved deck is tessellated into short triangles. Their boundary
      // segments form one rideable edge, not a separate pop-off every metre.
      const paths = joinSurfaceBoundaryEdges(edges).map(points => {
        const rail = new Rail(points, false);
        this.surfaceEdgeRails.push(rail);
        authoredRails.push(rail);
        this.surfaceEdgeOwners.set(rail, mesh);
        return rail;
      });
      const active = dynamic.get(mesh);
      if (active && (boundaries.length || paths.length)) {
        const inverse = mesh.matrixWorld.clone().invert();
        const localEdge = ([a,b]: SurfaceBoundaryEdge): SurfaceBoundaryEdge =>
          [a.clone().applyMatrix4(inverse), b.clone().applyMatrix4(inverse)];
        this.dynamicSurfaceEdges.push({ mesh, active, matrix: mesh.matrixWorld.clone(),
          boundaries: boundaries.map((edge, i) => ({ local: localEdge(edge), eligible: eligible[i] })),
          ridges: ridges.map(localEdge), paths: paths.map(rail => {
          rail.grindable = active();
          return { rail, local: rail.points.map(point => {
            const local = point.clone(); local.y -= .05; return local.applyMatrix4(inverse);
          }) };
        }) });
      }
    }
    if (this.builtFromData?.downhill) this.joinRoadEdges(dynamic);
  }

  /** A hill road is laid in pieces, and the edge of its asphalt is one line all the way down: a grind along it runs on
   * over every joint. */
  private joinRoadEdges(moving: ReadonlyMap<THREE.Mesh, unknown>): void {
    const key = (p: THREE.Vector3) => `${p.x},${p.y},${p.z}`, owner = (rail: Rail) => this.surfaceEdgeOwners.get(rail)!;
    const still = this.surfaceEdgeRails.filter(rail => !moving.has(owner(rail))), laid = new Map<string, THREE.Mesh>();
    for (const rail of still) for (const p of rail.points) laid.set(key(p), owner(rail));
    const joined = joinSurfaceBoundaryEdges(still.flatMap(rail => rail.points.slice(1).map((p, i): SurfaceBoundaryEdge => [rail.points[i], p])));
    const others = this.surfaceEdgeRails.filter(rail => moving.has(owner(rail)));
    for (const rail of still) this.surfaceEdgeOwners.delete(rail);
    this.surfaceEdgeRails.length = 0;
    for (const points of joined) {
      const rail = new Rail(points, false);
      this.surfaceEdgeRails.push(rail);
      this.surfaceEdgeOwners.set(rail, laid.get(key(points[0]))!);
    }
    this.surfaceEdgeRails.push(...others);
  }

  edgeSupport(rail: Rail): THREE.Mesh | undefined { return this.surfaceEdgeOwners.get(rail); }
  wallSupport(box: THREE.Box3) { return this.worldWallSources.get(box); }
  isSurfaceEdgeRail(rail: Rail): boolean { return this.surfaceEdgeOwners.has(rail); }

  grindSurfaceEdge(rail: Rail,position=this.playerPos,rider:object=rail): void {
    this.ropeBridges.pressEdge(rail,position,rider);
    this.grindosaurusByRail.get(rail)?.loadRail();
    const id = this.surfaceEdgeOwners.get(rail)?.userData.crumbleId;
    if (typeof id === 'number') this.touchCrumble(id);
  }

  private syncSurfaceEdgeRails(): void {
    let topologyChanged = false;
    for (const binding of this.dynamicSurfaceEdges) {
      binding.mesh.updateWorldMatrix(true, false);
      const world = binding.mesh.matrixWorld;
      const moved = !binding.matrix.equals(world), active = binding.active();
      if (moved && binding.boundaries.length) {
        const a = this.edgeStartScratch, b = this.edgeEndScratch;
        let changed = false;
        for (const boundary of binding.boundaries) {
          const eligible = this.edgeFollowsTravel(
            a.copy(boundary.local[0]).applyMatrix4(world), b.copy(boundary.local[1]).applyMatrix4(world));
          if (eligible !== boundary.eligible) { boundary.eligible = eligible; changed = true; }
        }
        if (changed) {
          const edges = binding.boundaries.filter(edge => edge.eligible).map(edge => edge.local);
          const previous = new Set(binding.paths);
          binding.paths = joinSurfaceBoundaryEdges([...edges, ...binding.ridges]).map(local => {
            // A mover can cross into a different travel zone. Keep riders on
            // surviving paths when a different part of the rim changes.
            const kept = binding.paths.find(path => path.local.length === local.length &&
              path.local.every((p, i) => p.distanceToSquared(local[i]) < 1e-12));
            if (kept) { previous.delete(kept); return kept; }
            const rail = new Rail(local.map(p => p.clone().applyMatrix4(world)), false);
            this.surfaceEdgeRails.push(rail);
            this.surfaceEdgeOwners.set(rail, binding.mesh);
            return { rail, local };
          });
          for (const { rail } of previous) {
            rail.grindable = false;
            this.surfaceEdgeOwners.delete(rail);
            this.surfaceEdgeRails.splice(this.surfaceEdgeRails.indexOf(rail), 1);
          }
          topologyChanged = true;
        }
      }
      for (const { rail, local } of binding.paths) {
        rail.grindable = active;
        if (!moved) continue;
        rail.points.forEach((point, i) => {
          point.copy(local[i]).applyMatrix4(binding.mesh.matrixWorld); point.y += .05;
        });
        rail.rebake();
      }
      if (moved) binding.matrix.copy(binding.mesh.matrixWorld);
    }
    if (topologyChanged) this.refreshGrindRailList();
  }

  private readonly edgeStartScratch = new THREE.Vector3();
  private readonly edgeEndScratch = new THREE.Vector3();
  private readonly edgeCourseScratch = new THREE.Vector3();

  private rebuildCrateRails(): void {
    this.crateRailsDirty = false;
    // Orphan the old lines. A rider mid-grind keeps their reference and rides
    // the same geometry out; they simply cannot be re-attached to.
    for (const r of this.crateRails) r.grindable = false;
    this.crateRails.length = 0;
    this.crateRunOf.clear();

    const S = CRATE_SIZE;
    // EVERY solid box counts, explosives included. A nitro sitting in a row is
    // part of that ledge and reads as one, so leaving it out would break the
    // line in half around a box you can plainly see — and worse, hide the
    // hazard. Riding onto one sets it off (see the grindRun branch in the
    // player's crate loop). Metal and '!' switches are in for the opposite
    // reason: they read as a ledge and simply refuse to break.
    const live: Crate[] = [];
    for (const c of this.crates) if (crateTouchable(c) && !c.held && !c.afloat) live.push(c);
    const stableOrder = new Map<Crate, number>();
    for (let i = 0; i < this.crates.length; i++) stableOrder.set(this.crates[i], i);

    // A BOX WITH SOMETHING ON TOP OF IT HAS NO LEDGE. Only the crates whose
    // lids are open to the sky can be ridden, which is why a solid cube offers
    // its top rim and nothing else, and why chewing into a stack opens new
    // lines as it goes.
    const open: Crate[] = [];
    for (const c of live) {
      const p = c.mesh.position;
      const covered = live.some((other) => {
        if (other === c) return false;
        const q = other.mesh.position;
        return (
          Math.abs(q.x - p.x) <= CRATE_SIZE * .625 &&
          Math.abs(q.z - p.z) <= CRATE_SIZE * .625 &&
          Math.abs(other.box.min.y - c.box.max.y) <= 0.02
        );
      });
      if (!covered) open.push(c);
    }

    for (const axis of ["x", "z"] as const) {
      const cross = axis === "x" ? "z" : "x";
      const g = open.slice().sort((a, b) => {
        const along = a.mesh.position[axis] - b.mesh.position[axis];
        if (along !== 0) return along;
        const crosswise = a.mesh.position[cross] - b.mesh.position[cross];
        if (crosswise !== 0) return crosswise;
        const height = a.box.max.y - b.box.max.y;
        return height !== 0
          ? height
          : (stableOrder.get(a) ?? 0) - (stableOrder.get(b) ?? 0);
      });
      if (g.length < 2) continue;

      // Extract local-height/cross-axis chains directly. Explicit distance
      // tests avoid the .049/.051 rounded-bucket split while the fit ordering
      // keeps two close parallel rows from cross-wiring.
      const assigned = new Array<boolean>(g.length).fill(false);
      for (let seed = 0; seed < g.length; seed++) {
        if (assigned[seed]) continue;
        const run: Crate[] = [g[seed]];
        assigned[seed] = true;
        let current = seed;
        for (;;) {
          let best = -1;
          let bestAxisError = Infinity;
          let bestCrossError = Infinity;
          let bestHeightDelta = Infinity;
          const currentAxis = g[current].mesh.position[axis];
          const currentCross = g[current].mesh.position[cross];
          const currentTop = g[current].box.max.y;
          for (let candidate = 0; candidate < g.length; candidate++) {
            if (assigned[candidate]) continue;
            const axisError = Math.abs(
              g[candidate].mesh.position[axis] - currentAxis - S,
            );
            const crossError = Math.abs(
              g[candidate].mesh.position[cross] - currentCross,
            );
            const heightDelta = Math.abs(g[candidate].box.max.y - currentTop);
            if (
              axisError >= 0.15 ||
              crossError >= 0.15 ||
              heightDelta >= 0.15
            )
              continue;
            if (
              best >= 0 &&
              (axisError > bestAxisError ||
                (axisError === bestAxisError &&
                  (crossError > bestCrossError ||
                    (crossError === bestCrossError &&
                      heightDelta >= bestHeightDelta))))
            )
              continue;
            best = candidate;
            bestAxisError = axisError;
            bestCrossError = crossError;
            bestHeightDelta = heightDelta;
          }
          if (best < 0) break;
          assigned[best] = true;
          run.push(g[best]);
          current = best;
        }
        if (run.length >= 2)
          this.addCrateRails(run, axis, cross, S, live);
      }
    }
    this.refreshGrindRailList();
  }

  private refreshGrindRailList(): void {
    this.grindRailList = this.rails.concat(
      this.surfaceEdgeRails,
      this.crateRails,
    );
  }

  /**
   * THE LINE IS THE EDGE, NOT THE MIDDLE. You grind the lip of a ledge, so a
   * run gets a rail down each of its two long sides — and only the sides that
   * are actually open. An edge with another box against it is buried inside
   * the stack, and offering it would put the rider inside the geometry.
   */
  private addCrateRails(
    run: Crate[],
    axis: "x" | "z",
    cross: "x" | "z",
    S: number,
    live: readonly Crate[],
  ): void {
    const a = run[0];
    const b = run[run.length - 1];
    for (const side of [-1, 1]) {
      // open if ANY box along the run has nothing beside it on this side —
      // a partly buried edge still has the exposed part worth riding
      let exposed = false;
      for (const c of run) {
        const p = c.mesh.position;
        const neighbor = live.some((other) => {
          if (other === c) return false;
          const q = other.mesh.position;
          return (
            Math.abs(q[axis] - p[axis]) < 0.15 &&
            Math.abs(q[cross] - p[cross] - side * S) < 0.15 &&
            Math.abs(other.box.max.y - c.box.max.y) < 0.15
          );
        });
        if (!neighbor) {
          exposed = true;
          break;
        }
      }
      if (!exposed) continue;
      const off = (side * S) / 2; // half a box out: the lip itself
      // Follow every lid, with half-crate endpoint extensions. One flat chord
      // through a shallow bridge can dip into boxes or float over them.
      const edgePoint = (c: Crate, longitudinalOffset: number): THREE.Vector3 => {
        const p = c.mesh.position;
        return axis === "x"
          ? new THREE.Vector3(p.x + longitudinalOffset, c.box.max.y, p.z + off)
          : new THREE.Vector3(p.x + off, c.box.max.y, p.z + longitudinalOffset);
      };
      const points: THREE.Vector3[] = [edgePoint(a, -S / 2)];
      for (const c of run) points.push(edgePoint(c, 0));
      points.push(edgePoint(b, S / 2));
      const rail = new Rail(points, false); // no bar drawn: the boxes ARE the rail
      this.crateRails.push(rail);
      this.crateRunOf.set(rail, run.slice());
    }
  }

  /**
   * ONE BOX, SMASHED. Routed through blastBroken so the player tallies, scores
   * and — this is the point — hands over the CONTENTS exactly as if it had
   * been spun, including fruit and extra lives. Explosives detonate
   * instead of being quietly deleted; metal and '!' switches survive, as ever.
   */
  smashGrindCrate(c: Crate): void {
    if (!crateTouchable(c)) return;
    if (c.nitro || c.tnt) {
      this.detonate(c);
      return;
    }
    this.breakCrate(c);
    if (!c.alive) this.blastBroken.push(c);
    this.crateRailsDirty = true;
  }

  private snapshotHome(): void {
    for (const c of this.crates) {
      c.homeX = c.mesh.position.x;
      c.homeY = c.mesh.position.y;
      c.homeZ = c.mesh.position.z;
    }
    for (const e of this.enemies) {
      e.homePosition = e.group.position.clone();
      // Historical section shifts sometimes changed the group without these
      // parallel fields. Reset from the final authored transform.
      e.baseY = e.group.position.y;
      e.cross = e.axis === "z" ? e.group.position.x : e.group.position.z;
      e.homeX = e.group.position.x;
      e.homeZ = e.group.position.z;
      if (e.bot) e.bot.floor = this.laneFloor(e);
      this.startEnemyRound(e);
    }
  }

  /**
   * Resolve each complete crate column after authoring finishes. `crate()` has
   * to preserve component/runtime order, so a top-first imported stack cannot
   * inherit its floor from a lower crate that has not been built yet. The
   * lowest physically touching member's already-resolved floor is the same
   * answer a bottom-first build propagated. Disconnected upper decks sharing
   * X/Z remain independent, as do intentional floating bridges.
   */
  private reconcileCrateColumnGrounds(): void {
    for (const c of this.crates) {
      if (c.cargo) continue; // (in somebody's arms)
      let bottom = c;
      const visited = new Set<Crate>();
      for (;;) {
        if (visited.has(bottom)) break;
        visited.add(bottom);
        let support: Crate | null = null;
        let supportTop = -Infinity;
        const base = bottom.box.min.y;
        for (const candidate of this.crates) {
          if (candidate === bottom || candidate.cargo || visited.has(candidate)) continue;
          const p = bottom.mesh.position;
          const q = candidate.mesh.position;
          if (Math.abs(q.x - p.x) > CRATE_SIZE * .625 || Math.abs(q.z - p.z) > CRATE_SIZE * .625)
            continue;
          const top = candidate.box.max.y;
          // Only a physically touching lower member belongs to this stack.
          // A crate on an independent upper deck at the same X/Z must retain
          // that deck as its floor rather than inherit the world below it.
          if (Math.abs(top - base) > 0.02 || top <= supportTop) continue;
          support = candidate;
          supportTop = top;
        }
        if (support === null) break;
        bottom = support;
      }
      c.mesh.userData.groundBaseY =
        (bottom.mesh.userData.groundBaseY as number | undefined) ??
        bottom.box.min.y;
    }
  }

  /** Hand-built courses retain their original authoring coordinates. Apply
   * the same migration as saved data after all of their boxes are present. */
  private enlargeNativeCrateLayout(): void {
    const boxes = [...this.crates, ...this.checkpoints].filter(c => c.mesh.userData.crateLayoutRevision !== 1);
    const placements = boxes.map(c => ({
      p: [c.mesh.position.x, c.box.min.y, c.mesh.position.z] as [number, number, number],
      size: (c.box.max.y - c.box.min.y) / CRATE_SCALE,
      concealed: 'concealed' in c && c.concealed,
    }));
    const positions = enlargedCrateLayout(placements);
    boxes.forEach((c, i) => {
      const [x, y, z] = positions[i], size = c.box.getSize(new THREE.Vector3());
      c.mesh.position.set(x, y + size.y / 2, z);
      c.mesh.userData.crateLayoutRevision = 1;
      c.mesh.userData.baseY = c.mesh.position.y;
      c.box.setFromCenterAndSize(c.mesh.position, size);
      if ('spawnPos' in c) c.spawnPos.set(x, y + .1, z);
    });
  }

  // Undo settleCrates for one crate. The box is rebuilt from its own current
  // extent so odd-sized crates keep their size.
  private restoreCrateHome(c: Crate): void {
    c.fallVel = undefined;
    c.chute = undefined;
    const hx = c.homeX ?? c.mesh.position.x;
    const hy = c.homeY ?? c.mesh.position.y;
    const hz = c.homeZ ?? c.mesh.position.z;
    if (c.mesh.position.x === hx && c.mesh.position.y === hy && c.mesh.position.z === hz) return;
    c.mesh.position.set(hx, hy, hz);
    c.mesh.userData.baseY = hy;
    const sx = c.box.max.x - c.box.min.x || CRATE_SIZE;
    const sy = c.box.max.y - c.box.min.y || CRATE_SIZE;
    const sz = c.box.max.z - c.box.min.z || CRATE_SIZE;
    c.box.setFromCenterAndSize(
      c.mesh.position.clone(),
      new THREE.Vector3(sx, sy, sz),
    );
  }

  // FOG OFF THE COURSE ITSELF.
  //
  // The haze is there to make distance read and to hide where the world ends,
  // and it does that job on the scenery and the backdrop. On the surfaces you
  // are actually playing — the path under your feet, the platform you are
  // aiming at, the wall you are about to ride — it just washes them out and
  // takes the edges off the things you need to judge. So the fog flag comes
  // off every ground mesh and every structural material, and stays on for
  // everything else. Same scene fog, applied where it helps and not where it
  // hurts.
  private clearPlayFog(): void {
    // A DARK level opts out: there the haze is a design tool — the course
    // ahead is supposed to vanish into the black and arrive as firelight,
    // not sit fully readable across the void. Everywhere else the course
    // stays fog-free so it never washes out at distance.
    if (this.keepPlayFog) return;
    const off = (m: THREE.Material | THREE.Material[]): void => {
      for (const one of Array.isArray(m) ? m : [m]) {
        const f = one as THREE.Material & { fog?: boolean };
        if (f.fog === false) continue;
        f.fog = false;
        f.needsUpdate = true; // the flag is compiled into the shader
      }
    };
    for (const g of this.groundMeshes) if (g.userData.authoredFog === undefined) off(g.material);
    for (const m of this.baseMats.values()) off(m); // walls, blocks, ramps
  }

  // SOLID BACKS. A transition is a one-sided sheet: from behind you'd ride up
  // its convex face, or drop straight through into the pipe. A thin collision
  // slab just outside each coping line stops that, ending 0.4 short of the lip
  // so lip play stays clear. Skipped where ANOTHER analytic mouth opens across
  // that line, or where the slab would physically cut a swept transition —
  // shared/adjacent park geometry must stay open and must never hide a solid
  // box inside a visible pool. Runs once after every builder is done.
  private sealVertBacks(): void {
    const sweptTransitions = this.groundMeshes.filter(
      (mesh) => mesh.userData.vertRampMesh === true,
    );
    for (const hp of this.halfpipes) {
      const along = (hp.l0 + hp.l1) / 2;
      const len = Math.abs(hp.l1 - hp.l0);
      for (const side of [-1, 1]) {
        if (hp.isOpen(side)) continue; // no wall, so no back to seal: the flat rolls out
        const lipC = hp.cross + side * hp.lipXOf(side);
        const probe = lipC + side * 1.0;
        const shared = this.halfpipes.some((o) => {
          if (o === hp || o.axis !== hp.axis) return false;
          const oAlong = (o.l0 + o.l1) / 2;
          if (Math.abs(oAlong - along) > (Math.abs(o.l1 - o.l0) + len) / 2)
            return false;
          return Math.abs(probe - o.cross) <= o.lipXOf(probe - o.cross) - 0.3; // inside its mouth
        });
        if (shared) continue;
        const h = hp.lipYOf(side) - hp.yBottom - 0.4;
        const cy = hp.yBottom + h / 2;
        // 1.45 clear of the lip line: a rider hugging the INSIDE face at the
        // coping reaches within a player-half of it, and the back slab must
        // never clip that climb
        const bc = lipC + side * 1.45;
        const backing = new THREE.Box3().setFromCenterAndSize(
          hp.axis === "z"
            ? new THREE.Vector3(bc, cy, along)
            : new THREE.Vector3(along, cy, bc),
          hp.axis === "z"
            ? new THREE.Vector3(1.3, h, len)
            : new THREE.Vector3(len, h, 1.3),
        );
        // A backing wall may seal empty exterior space, never cut through a
        // neighboring swept pool/quarter-pipe. Exact triangles—not broad
        // bounds—decide, so curved meshes do not open unrelated pipe backs.
        if (
          sweptTransitions.some((mesh) =>
            boxIntersectsMeshTriangles(backing, mesh),
          )
        ) {
          this.vertBacksSkipped++;
          continue;
        }
        hp.backWalls[side < 0 ? 0 : 1] = backing;
        this.vertBacks.push(backing);
        this.walls.push(backing);
      }
    }
  }

  // The editor raycasts level geometry for picking; everything a component
  // creates is tagged with userData.editorIdx (see buildCustom).
  get pickRoot(): THREE.Group {
    return this.root;
  }

  // ---- CAPTURE: any level -> editor components -----------------------------
  // Levels built from data return their own data verbatim. Hand-coded levels
  // are HARVESTED from the live scene after building — positions are read off
  // the final meshes/entities, so anything a builder moved after creating it
  // comes through correct by construction. Authored geometry, scenery and
  // motion retain their component identities so an edit rebuilds their logic.
  private builtFromData: CustomLevelData | null = null;
  /** His board, while a course has it lying in wait (CustomLevelData.lostBoard). */
  lostBoard: LostBoard | null = null;
  get desertHeat():readonly DesertHeatPatch[]|undefined {return this.builtFromData?.desertHeat;}
  treehouseStairPath: TreehouseStairPath | null = null;
  private capturedSceneryMeshes: THREE.Mesh[] = [];
  private meshSandMaterials = new Map<string, THREE.MeshStandardMaterial>();
  private sharedUnitySandMaps: UnitySandMaps | null = null;
  private ownedUnitySandTextures = new Set<THREE.Texture>();

  /** Three registered texture objects for this entire Level, independent of
   * the number of patch owners or editable shoreline material variants. */
  private createLevelSandMaterial(name?: string): UnitySandMaterialOwner {
    const maps = this.sharedUnitySandMaps;
    const urls = unitySandAssetUrls();
    const loader = maps ? null : new THREE.TextureLoader();
    const owner = createUnitySandMaterial({
      name,
      ownsTextures: false,
      loadTexture: (url: string): THREE.Texture => {
        for (const role of ["color", "normal", "mask"] as const) if (url === urls[role]) {
          if (maps) return maps[role];
          const texture = loader!.load(url);
          // Retain each returned wrapper immediately: a later synchronous
          // image-loader failure must also clean up this incomplete pool.
          this.ownedUnitySandTextures.add(texture);
          return texture;
        }
        throw new Error("Unregistered Unity sand texture");
      },
    });
    if (!maps) this.sharedUnitySandMaps = owner.maps;
    return owner;
  }

  private captureSurfaceMesh(m: THREE.Mesh, style: Partial<CustomComponent>): CustomComponent[] {
    m.updateWorldMatrix(true, false);
    const geometry = m.geometry;
    const position = geometry.getAttribute("position");
    if (!position || position.count < 3) return [];
    const index = geometry.index;
    const grindIndices = geometry.userData.grindIndices as number[] | undefined;
    const triangleKey = (ids: number[]) => [...ids].sort((a, b) => a - b).join(':');
    const grindTriangles = grindIndices ? new Set(Array.from({ length: grindIndices.length / 3 },
      (_, i) => triangleKey(grindIndices.slice(i * 3, i * 3 + 3)))) : null;
    const normal = geometry.getAttribute("normal");
    const material = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshLambertMaterial;
    // Procedural untextured scenery needs no UV payload. Retain authored
    // normals (e.g. analytic cone shading), while omitting unused attributes.
    const uv = style.solid === false && !material.map ? undefined : geometry.getAttribute("uv");
    const reverseWinding = (m.matrixWorld.determinant() < 0) !== (material.side === THREE.BackSide);
    const color = material.vertexColors ? geometry.getAttribute("color") : undefined;
    const center = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
    const chunks: CustomComponent[] = [];
    let component: CustomComponent;
    let remap = new Map<number, number>();
    const precise = (value: number): number => Math.round(value * 1e6) / 1e6;
    const begin = (): void => {
      component = { t: "mesh", p: center.toArray() as [number, number, number],
        vertices: [], indices: [], ...(normal ? { normals: [] } : {}),
        ...(uv ? { uvs: [] } : {}), ...(color ? { colors: [] } : {}),
        ...style,
        ...(grindTriangles ? { grindTopTriangles: 0 } : {}),
        ...(material.emissive && material.emissive.getHex() !== 0 ? { emissive: `#${material.emissive.getHexString()}` } : {}),
        ...(material.opacity !== 1 ? { opacity: material.opacity } : {}),
        // Capture both states: a fog-enabled native surface must stay fogged
        // when copied into a course whose default policy clears play-surface fog.
        ...(typeof material.fog === "boolean" ? { fog: material.fog } : {}),
        ...(m.name ? { nm: m.name.slice(0, 100) } : {}),
        ...(material.side === THREE.DoubleSide ? { doubleSided: true } : {}),
        ...(m.userData.beachSandFriction ? { beachSand: true } : {}),
        ...(m.userData.groundSpeedLimit !== undefined ? { groundSpeedLimit: m.userData.groundSpeedLimit as number } : {}),
        ...(m.userData.feetOnly ? { feetOnly: true } : {}),
        ...(material.userData.unitySandTileMetres === UNITY_SAND_TILE_METRES ? { materialStyle: "unity-sand", tex: material.userData.texKind ?? "sand" } : {}),
        ...(material.userData.crownQuartz ? { materialStyle: "crown-quartz", tex: "solid" } : {}),
        ...(material.userData.waterSurface ? { materialStyle: material.userData.jungleStream ? "jungle-stream" : "water", tex: ["custard-pool", "waterslide-shallows"].includes(material.userData.texKind) ? material.userData.texKind : "solid", solid: false } : {}),
        ...(typeof m.userData.castShadow==='boolean'?{castShadow:m.userData.castShadow as boolean}:{}),
        ...(m.userData.slippy ? { slip: true } : {}),
        ...(m.userData.iceGrip !== undefined ? { iceGrip: m.userData.iceGrip as number } : {}),
        ...(m.userData.slipGravity !== undefined ? { slipGravity: m.userData.slipGravity as number } : {}),
        ...(m.userData.gravityTrack ? { gravityTrack: true } : {}),
        ...(m.userData.lethal ? { lethal: true } : {}),
        ...(m.userData.swimDepth !== undefined ? { swimDepth: m.userData.swimDepth as number } : {}),
        ...(m.userData.skateCamera ? { skateCamera: true } : {}),
        ...(m.userData.smoothCollision ? { smoothCollision: true } : {}),
        ...(m.userData.outOfBounds ? { outOfBounds: true } : {}),
      };
      remap = new Map();
      chunks.push(component);
    };
    begin();
    const count = index?.count ?? position.count;
    const vertex = new THREE.Vector3();
    const offsets = Array.from({ length: Math.floor(count / 3) }, (_, i) => i * 3);
    const selected = (offset: number) => grindTriangles?.has(triangleKey([0, 1, 2].map(i => index ? index.getX(offset + i) : offset + i))) ?? false;
    // BVH construction may reorder indices. Re-establish the authored top
    // prefix in each captured chunk, so editor reconstruction keeps the rim.
    if (grindTriangles) offsets.sort((a, b) => Number(selected(b)) - Number(selected(a)));
    for (const offset of offsets) {
      const ids = [0, 1, 2].map((corner) => index ? index.getX(offset + corner) : offset + corner);
      if (reverseWinding) [ids[1], ids[2]] = [ids[2], ids[1]];
      if (remap.size + ids.filter((id) => !remap.has(id)).length > 4096 || component!.indices!.length >= 4096 * 3) begin();
      if (selected(offset)) component!.grindTopTriangles!++;
      for (const id of ids) {
        let mapped = remap.get(id);
        if (mapped === undefined) {
          mapped = remap.size;
          remap.set(id, mapped);
          vertex.fromBufferAttribute(position, id).applyMatrix4(m.matrixWorld).sub(center);
          component!.vertices!.push(...vertex.toArray().map(precise));
          if (normal) {
            vertex.fromBufferAttribute(normal, id).applyNormalMatrix(normalMatrix);
            if (material.side === THREE.BackSide) vertex.negate();
            component!.normals!.push(...vertex.toArray().map(precise));
          }
          if (uv) component!.uvs!.push(precise(uv.getX(id)), precise(uv.getY(id)));
          if (color) component!.colors!.push(precise(color.getX(id)), precise(color.getY(id)), precise(color.getZ(id)));
        }
        component!.indices!.push(mapped);
      }
    }
    if (chunks.length > 1) for (const chunk of chunks) {
      const bounds = new THREE.Box3();
      for (let offset = 0; offset < chunk.vertices!.length; offset += 3)
        bounds.expandByPoint(new THREE.Vector3(...chunk.vertices!.slice(offset, offset + 3) as [number, number, number]));
      const offset = bounds.getCenter(new THREE.Vector3());
      chunk.p = [chunk.p[0] + offset.x, chunk.p[1] + offset.y, chunk.p[2] + offset.z];
      for (let vertex = 0; vertex < chunk.vertices!.length; vertex += 3) {
        chunk.vertices![vertex] = precise(chunk.vertices![vertex] - offset.x);
        chunk.vertices![vertex + 1] = precise(chunk.vertices![vertex + 1] - offset.y);
        chunk.vertices![vertex + 2] = precise(chunk.vertices![vertex + 2] - offset.z);
      }
    }
    return chunks;
  }

  private outlinedSurfaces:{mesh:THREE.Mesh;component:CustomComponent;groups:number[];active:boolean;opacity:number;color:THREE.Color;bridge?:CarlisleBonusBridgeVisual}[]=[];
  private readonly carlisleBridgeVisuals:CarlisleBonusBridgeVisual[]=[];
  private syncOutlinedSurfaces():void {
    for(const surface of this.outlinedSurfaces){
      const active=this.crates.some(c=>c.bang&&c.bangUsed&&!c.pending&&
        (surface.groups.length?c.groupIds?.some(id=>surface.groups.includes(id)):!c.groupIds?.length));
      if(active===surface.active)continue;
      const material=surface.mesh.material as THREE.MeshLambertMaterial;
      material.wireframe=!active;material.opacity=active?surface.opacity:.22;
      material.transparent=material.opacity<1;material.depthWrite=active;
      material.color.copy(active?surface.color:new THREE.Color('#e8c86c'));material.needsUpdate=true;
      if(active&&!surface.active)this.groundMeshes.push(surface.mesh);
      if(!active&&surface.active){const i=this.groundMeshes.indexOf(surface.mesh);if(i>=0)this.groundMeshes.splice(i,1);}
      surface.active=active;
      surface.bridge?.setActive(active);
    }
    this.syncSurfaceEdgeRails();
  }
  private staticSurfaceMaterials=new Map<string,THREE.MeshLambertMaterial|THREE.MeshStandardMaterial|THREE.MeshPhongMaterial|THREE.MeshBasicMaterial>();
  private replacedSurfaceMaterials: THREE.Material[] = [];
  private readonly standingWaterClock={value:0};
  private jungleStreamReflections:JungleStreamReflectionOwner|null=null;
  private jungleStreamSkyReflection:JungleStreamSkyReflection|null=null;
  setStreamSkyReflection(map:THREE.Texture|null,tint:THREE.Color):void {
    this.jungleStreamSkyReflection?.setSky(map,tint);
  }
  private custardFinale:CustardFinalePresentation|undefined;
  private buildSurfaceMesh(c: CustomComponent, outlineGroups:number[]=[]): void {
    let geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(c.vertices ?? [0, 0, 0, 4, 0, 0, 0, 0, -4], 3));
    if (c.indices) geometry.setIndex(c.indices);
    if (c.grindTopTriangles !== undefined) {
      // Preserve vertex IDs before the ground BVH reorders its index buffer.
      geometry.userData.grindIndices = Array.from({ length: c.grindTopTriangles * 3 },
        (_, i) => geometry.index ? geometry.index.getX(i) : i);
    }
    if (c.normals) geometry.setAttribute("normal", new THREE.Float32BufferAttribute(c.normals, 3));
    else geometry.computeVertexNormals();
    if (c.uvs) geometry.setAttribute("uv", new THREE.Float32BufferAttribute(c.uvs, 2));
    else if (c.materialStyle === "unity-sand")
      applyUnitySandMetricUvs(geometry, { offsetMetres: [c.p[0], -c.p[2]] });
    else {
      const vertices = geometry.getAttribute("position");
      const uvs: number[] = [];
      for (let index = 0; index < vertices.count; index++) uvs.push(vertices.getX(index) / 4, vertices.getZ(index) / 4);
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    }
    if (c.colors) geometry.setAttribute("color", new THREE.Float32BufferAttribute(c.colors, 3));
    const canvasCloth=c.tex==='treehouse-canvas'&&this.jungleStyle==='painterly';
    if(canvasCloth){
      const uv=geometry.attributes.uv,flex=new Float32Array(uv.count);
      for(let i=0;i<uv.count;i++){
        const u=uv.getX(i),v=uv.getY(i);
        flex[i]=Math.max(0,Math.sin(Math.PI*u)*Math.sin(Math.PI*v))*Math.min(1,Math.abs(u-.5)*5);
      }
      geometry.setAttribute('aJungleFlex',new THREE.BufferAttribute(flex,1));
    }
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    if(canvasCloth){geometry.boundingBox?.expandByScalar(.3);if(geometry.boundingSphere)geometry.boundingSphere.radius+=.3;}
    if(c.tex==='rally-cloth'){geometry.boundingBox?.expandByScalar(1);if(geometry.boundingSphere)geometry.boundingSphere.radius+=1;}
    let material: THREE.MeshLambertMaterial | THREE.MeshStandardMaterial | THREE.MeshPhongMaterial | THREE.MeshBasicMaterial;
    const standingWater=isStandingWater(c);
    const tideFoam = c.tide && !EDITOR_BUILD ? new THREE.Vector4() : undefined;
    const overflow = tideFoam && c.tide?.spill !== undefined ? new THREE.Vector4() : undefined;
    const flow = tideFoam && c.tide?.channels ? new PoolFlow(c.tide.channels, c.p, c.tide.current) : undefined;
    const tideSides = tideFoam && c.swimDepth ?
      createTideSides(geometry, c.color ?? '#476c63', c.swimDepth / (c.s?.[1] ?? 1), overflow) : undefined;
    const jungleStream=c.materialStyle==='jungle-stream';
    if(c.tex==='waterslide-shallows'&&standingWater)material=createShallowSlideWater(this.standingWaterClock,c);
    else if(c.tex==='custard-pool')material=custardPoolMaterial(this.standingWaterClock,c,this.builtFromData?.components??[]);
    else if(jungleStream){
      // The Moonbone room replaces the dome with a painted lunar backdrop.
      // Its pool must borrow that same image rather than the hidden night dome.
      if(this.builtFromData?.components.some(c=>c.dkind==='moonbonesky'))
        this.jungleStreamReflections??=new JungleStreamReflectionOwner('moonbonesky');
      else if(this.skyPreset==='night'||this.skyPreset==='coastal-storm')this.jungleStreamSkyReflection??=new JungleStreamSkyReflection();
      else this.jungleStreamReflections??=new JungleStreamReflectionOwner(c.tex==='custard-water'?'custardwaterreflection':undefined);
      material=createJungleStreamMaterial(this.standingWaterClock,c,geometry,this.builtFromData?.components??[],
        this.jungleStreamReflections??undefined,this.jungleStreamSkyReflection??undefined);
      if(this.jungleStyle==='painterly'){material.userData.junglePainterly=true;addTreehouseTrialsMaterialLook(material);}
    }
    else if(standingWater) {
      const flowingWater=c.nm==='Custard Creek water ribbon'||c.swimDepth!==undefined;
      if(flowingWater)geometry=refineStandingWater(geometry);
      if(isCrownWater(c)){
        const file=crownWaterReflectionFile(c),key='crown-reflection:'+file;
        let reflection=this.surfTexCache.get(key);
        if(!reflection){reflection=this.surfaceImage(file);this.surfTexCache.set(key,reflection);}
        material=createCrownWater(this.standingWaterClock,c,reflection);
      }else material=createStandingWaterMaterial(this.standingWaterClock,c.color??'#476c63',c.emissive,geometry,flowingWater,tideFoam,flow);
      material.vertexColors=!!c.colors;material.fog=c.fog!==false;material.opacity=c.opacity??1;material.transparent=material.opacity<1;
      material.side=c.doubleSided===false?THREE.FrontSide:THREE.DoubleSide;
    } else if (c.materialStyle === "unity-sand") {
      const uv = geometry.getAttribute("uv");
      geometry.setAttribute("uv1", uv.clone());
      geometry.setAttribute("uv2", uv.clone());
      if (geometry.index) geometry.computeTangents();
      const key = JSON.stringify([c.tex, c.color, c.emissive, c.opacity, c.fog, !!c.colors, !!c.doubleSided]);
      const cached = this.meshSandMaterials.get(key);
      if (cached) material = cached;
      else {
        const base = this.meshSandMaterials.values().next().value;
        const sand = base ? base.clone() : this.createLevelSandMaterial().material;
        if (base) {
          // Three's clone copies PBR values/maps but deliberately omits hooks.
          sand.onBeforeCompile = base.onBeforeCompile;
          sand.customProgramCacheKey = base.customProgramCacheKey;
        }
        sand.color.set(c.color ?? "#ffffff");
        if(c.tex==='sunny-sand'){sand.map=this.surfaceTexture('sunny-sand');sand.normalScale.set(.16,.16);}
        else if(base){sand.map=this.sharedUnitySandMaps?.color??sand.map;sand.normalScale.set(.5,.5);}
        sand.emissive.set(c.emissive ?? "#000000");
        sand.emissiveIntensity = c.emissive ? 1 : 0;
        sand.vertexColors = !!c.colors;
        sand.opacity = c.opacity ?? 1;
        sand.transparent = (c.opacity ?? 1) < 1;
        sand.fog = c.fog !== false;
        sand.side = c.doubleSided ? THREE.DoubleSide : THREE.FrontSide;
        sand.userData.texKind = "sand";
        this.meshSandMaterials.set(key, sand);
        material = sand;
      }
    } else if (c.materialStyle === "crown-quartz") {
      material=createCrownQuartz(c,geometry);
    } else if (nightworksArt(c.tex)?.unlit) {
      material = new THREE.MeshBasicMaterial({
        map: this.surfaceTexture(c.tex!), color: c.color ?? '#ffffff',
        side: c.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
        transparent: nightworksArt(c.tex)?.cutout === true,
        depthWrite: !nightworksArt(c.tex)?.cutout,
        alphaTest: nightworksArt(c.tex)?.cutout ? .015 : 0, fog: c.fog !== false,
      });
    } else if (c.tex === 'nightworks-magma' || c.tex?.startsWith('nightworks-caldera') || c.tex === 'nightworks-heat' || c.tex === 'nightworks-ash') {
      material = createNightworksMagma(this.standingWaterClock, c, c.tex === 'nightworks-magma' || c.tex?.startsWith('nightworks-caldera') ? this.surfaceTexture(c.tex) : null);
    } else if(c.tex==='desert-trail'||c.tex==='desert-sandstone'){material=createDesertMaterial(c.tex==='desert-trail'?'trail':'sandstone',!!c.colors);if(c.color)material.color.set(c.color);}
    else if(c.tex==='country-turf')material=createTurfSurface(c,this.surfaceTexture(c.tex),this.surfaceTexture('country-sand'));
    else if(c.tex==='rally-mud')material=createRallyDirt(this.surfaceTexture('dirt'),c.color??'#a07c52',!!c.colors);
    else if(c.tex==='rally-cloth')material=createRallyCloth(this.standingWaterClock);
    else if(c.tex==='rally-sponsors')material=createRallySponsorMaterial(this.surfaceTexture(c.tex));
    else if(c.tex==='waterslide-fiberglass')material=new THREE.MeshStandardMaterial({map:this.surfaceTexture(c.tex),color:c.color??'#ffffff',emissive:c.emissive??'#000000',vertexColors:!!c.colors,roughness:.58,metalness:.02,side:c.doubleSided?THREE.DoubleSide:THREE.FrontSide,fog:c.fog!==false});
    else if(isCrownTexture(c.tex))material=createCrownSurface(c,this.surfaceTexture(c.tex));
    else if(c.tex==='ice')material=createIceMaterial();
    else if(c.tex==='custard-foam')material=custardFoamMaterial(this.standingWaterClock,c);
    else if(c.tex==='waterfall-cascade')material=createWaterfallClimbCurtain(this.standingWaterClock,this.surfaceTexture(c.tex),c.color??'#ccefe5');
    else if(c.tex==='custard-cascade')material=custardWaterfallMaterial(this.standingWaterClock,c.color??'#91c5b1');
    else if(c.tex==='tribal-sunstone'||c.tex==='tribal-wet-moss')material=new THREE.MeshStandardMaterial({
      color:c.color??'#ffffff',vertexColors:!!c.colors,roughness:c.tex==='tribal-wet-moss'?.25:.88,metalness:0,
      map:this.surfaceTexture(c.tex),bumpMap:this.surfaceTexture(c.tex),bumpScale:.025,
      side:c.doubleSided?THREE.DoubleSide:THREE.FrontSide,fog:c.fog!==false,
    });
    else if(c.tex==='custard-sandstone'||c.tex==='custard-pool-bed')material=new THREE.MeshStandardMaterial({
      color:c.color??'#ffffff',vertexColors:!!c.colors,roughness:.87,metalness:0,
      map:this.surfaceTexture('custard-sandstone'),bumpMap:this.surfaceTexture('custard-sandstone'),bumpScale:.045,
      side:c.doubleSided?THREE.DoubleSide:THREE.FrontSide,fog:c.fog!==false,
    });
    else {
      const SurfaceMaterial = isMasonryTexture(c.tex) || c.tex === 'skystream-marble' || c.tex==='kook-metal' || c.tex==='kook-branch-metal' ? THREE.MeshPhongMaterial : THREE.MeshLambertMaterial;
      material = new SurfaceMaterial({
        color: c.color ?? "#ffffff", vertexColors: !!c.colors,
        emissive: c.emissive ?? "#000000", opacity: c.opacity ?? 1,
        transparent: (c.opacity ?? 1) < 1, fog: c.fog !== false,
        side: c.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
        map: c.tex === "solid" || c.tex === "rubber" ? null : this.surfaceTexture(c.tex ?? "checker"),
      });
      if (material instanceof THREE.MeshPhongMaterial) {
        const sheen = Level.SHEEN[c.tex!]!;
        material.specular.setHex(sheen.spec);
        material.shininess = sheen.shine;
        if(c.tex==='kook-metal'||c.tex==='kook-branch-metal'){material.bumpMap=this.kookRoofBump();material.bumpScale=.085;}
        addMasonryLook(material, c.tex!);
      }
    }
    if((c.tex==='nightworks-basalt'||c.tex==='nightworks-path')&&material instanceof THREE.MeshLambertMaterial)addNightworksStoneLook(material,c.tex==='nightworks-path'?this.surfaceTexture(c.tex):undefined);
    material.userData.texKind = c.materialStyle === "unity-sand" ? c.tex ?? "sand" : c.tex ?? "checker";
    if(c.tex==='kook-branch-metal'){material.polygonOffset=true;material.polygonOffsetFactor=-2;material.polygonOffsetUnits=-4;}
    if(c.flatShading!==undefined&&'flatShading' in material)material.flatShading=c.flatShading;
    if(this.jungleStyle==='painterly'&&!standingWater&&!jungleStream&&!material.userData.jungleDapple){
      material.userData.junglePainterly=true;material.userData.jungleDapple=true;
      addJungleDapple(material,this.jungleTime,canvasCloth,canvasCloth);
    }
    if(c.tex==='custard-pool-bed')addCustardPoolBedLook(material,this.standingWaterClock);
    if(c.tex==='waterslide-fiberglass'&&material instanceof THREE.MeshStandardMaterial)addWaterparkFlumeLook(material,this.standingWaterClock);
    if(c.tex==='treehouse-beach'&&this.jungleStyle==='painterly'){
      const previous=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material);
      const forestLoam=this.surfaceTexture('treehouse-loam');
      material.onBeforeCompile=(shader,renderer)=>{
        previous.call(material,shader,renderer);
        shader.uniforms.uTreehouseForestLoam={value:forestLoam};
        shader.fragmentShader='uniform sampler2D uTreehouseForestLoam;\n'+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          #ifdef USE_MAP
            vec4 beachColor=texture2D(map,vMapUv);
            vec4 forestColor=texture2D(uTreehouseForestLoam,vJungleWorld.xz/6.5);
            diffuseColor*=mix(forestColor,beachColor,smoothstep(-16.0,4.0,vJungleWorld.z));
          #endif
        `);
      };
      material.customProgramCacheKey=()=>key()+'|treehouse-beach-transition-v1';
    }
    if(c.tex==='coast-terrain')addCarlisleTerrainLook(material,this.surfaceTexture('coast-turf'));
    // These remain separate authoring components. Runtime-only visual pieces
    // can share one draw per material/cell instead of one draw per rope/post.
    // Keep Carlisle's cone placeholders individually replaceable after their
    // animated skin loads; their separate contact volumes are unchanged.
    const coneRow=this.builtFromData?.name==='Carlisle Coast'&&isCarlisleConeRow(c);
    if(!EDITOR_BUILD&&this.batchDecor&&!c.cue&&!c.turning&&!c.seen&&!c.bridgeSpan&&!coneRow&&!canvasCloth&&c.solid===false&&!c.invisible&&!c.breakable&&!c.materialStyle&&!standingWater&&
      !c.colors&&!c.depthBias&&!c.cameraCutaway&&!c.slip&&c.iceGrip===undefined&&c.castShadow===undefined&&(c.s??[1,1,1]).every(scale=>scale>0)&&
      c.vert===undefined&&(c.opacity??1)===1){
      const key=JSON.stringify([c.color??'#ffffff',c.emissive??'#000000',c.tex??'checker',!!c.doubleSided,!!c.flatShading,c.fog??null]);
      if(c.fog!==undefined)material.userData.authoredFog=c.fog;
      let shared=this.staticSurfaceMaterials.get(key);
      if(shared)material.dispose();else{shared=material;this.staticSurfaceMaterials.set(key,shared);}
      const matrix=new THREE.Matrix4().compose(new THREE.Vector3(...c.p),
        new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP,THREE.MathUtils.degToRad(c.yaw??0)),new THREE.Vector3(...(c.s??[1,1,1])));
      this.putDecor(`static surface ${key}:${Math.floor(c.p[0]/16)}:${Math.floor(c.p[2]/16)}`,geometry,shared,matrix,undefined,false,undefined,meshScenerySolid(c)?'mesh':'none',
        this.holdShadowOccluder?.matches(c) ? this.holdShadowOccluder : undefined);
      return;
    }
    if(c.outline&&c.materialStyle==='unity-sand')material=material.clone();
    const mesh = new THREE.Mesh(geometry, material);
    if (tideSides) mesh.add(tideSides);
    mesh.position.set(...c.p);
    mesh.rotation.y = THREE.MathUtils.degToRad(c.yaw ?? 0);
    mesh.scale.set(...(c.s ?? [1, 1, 1]));
    mesh.name = c.nm ?? "triangle surface";
    if(c.tex==='custard-foam')mesh.renderOrder=3;
    if(c.tex?.startsWith('nightworks-caldera')){
      this.nightworksBackdrop??=new NightworksBackdrop();this.nightworksBackdrop.add(mesh);
    }
    if(c.tex==='nightworks-caldera'&&c.to){
      this.nightworksPlume=new NightworksPlume(new THREE.Vector3(...c.to),(c.w??80)/80);
      this.root.add(this.nightworksPlume.root);
      this.nightworksLighting=new NightworksLighting(this.builtFromData?.components??[],this.standingWaterClock);
      this.root.add(this.nightworksLighting.root);
    }
    if(canvasCloth){
      const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:material.side});
      depth.userData.junglePainterly=true;
      addJungleDapple(depth,this.jungleTime,true,true);
      mesh.customDepthMaterial=depth;
      (material as THREE.Material).addEventListener('dispose',()=>depth.dispose());
    }
    if(c.castShadow!==undefined)mesh.userData.castShadow=c.castShadow;
    if(standingWater||jungleStream)mesh.userData.noWaterShore=true;
    if(jungleStream){mesh.userData.castShadow=false;mesh.userData.receiveShadow=true;}
    if (c.vert !== undefined) mesh.userData.vert = c.vert;
    if (c.vert === true) mesh.userData.authoredVertMesh = true;
    if (c.smoothCollision && c.normals) mesh.userData.smoothCollision = true;
    // A rider thrown off a hill road meets the bank at speed: what of him goes through it is brought back up.
    if (c.smoothCollision && this.builtFromData?.downhill) geometry.userData.solidBelow = true;
    if (c.gravityTrack) mesh.userData.gravityTrack = true;
    if (c.lethal) mesh.userData.lethal = true;
    if (c.skateCamera) mesh.userData.skateCamera = true;
    if (c.outOfBounds) {
      mesh.userData.outOfBounds = true; this.hasOutOfBoundsSurfaces = true;
      if (c.to) mesh.userData.returnSpot = { at: new THREE.Vector3(...c.to), yaw: c.exitYaw };
    }
    if (c.loopRadius !== undefined) {
      this.loopMeshes.push(mesh);
      mesh.userData.loopKind = c.loopKind;
      mesh.userData.loopRadius = c.loopRadius;
      mesh.userData.loopOffset = c.loopOffset ?? 0;
      mesh.userData.loopWidth = c.w;
      mesh.userData.vert = false;
      mesh.userData.edgeGrinding = false;
      // A side loop (stood across a side-scrolling line) is seen edge-on wherever its ribbon is level: it is
      // given a body that reads from the side. Its ribbon is a floor, as every loop's is.
      if (c.loopSide) {
        mesh.userData.sideLoop = true;
        if (!c.cloudRoad && !c.invisible) dressSideLoop(mesh, { radius: c.loopRadius, width: c.w!, offset: c.loopOffset ?? 0 });
      }
    }
    if(c.cloudRoad){
      const sections:CloudRoadSection[]=[];
      if(c.loopRadius!==undefined){
        const shape={radius:c.loopRadius,width:c.w!,offset:c.loopOffset??0,kind:c.loopKind};
        for(let i=0;i<=256;i++){
          const q=sampleLoop(shape,i/256*Math.PI*2),left=sampleLoop(shape,i/256*Math.PI*2,-shape.width/2),right=sampleLoop(shape,i/256*Math.PI*2,shape.width/2);
          sections.push({point:new THREE.Vector3(...q.point),normal:new THREE.Vector3(...q.normal),
            across:new THREE.Vector3(...right.point).sub(new THREE.Vector3(...left.point)).normalize(),halfWidth:shape.width/2});
        }
      }else for(let i=0;i<(c.vertices?.length??0);i+=6){
        const a=new THREE.Vector3(...c.vertices!.slice(i,i+3) as [number,number,number]),b=new THREE.Vector3(...c.vertices!.slice(i+3,i+6) as [number,number,number]);
        sections.push({point:a.clone().add(b).multiplyScalar(.5),normal:c.normals?new THREE.Vector3(...c.normals.slice(i,i+3) as [number,number,number]):new THREE.Vector3(0,1,0),across:b.clone().sub(a).normalize(),halfWidth:a.distanceTo(b)/2});
      }
      const clouds=createCloudRoad(sections,undefined,2.4,SKYSTREAM_SUN.clone().applyQuaternion(mesh.quaternion.clone().invert()));clouds.position.copy(mesh.position);clouds.quaternion.copy(mesh.quaternion);this.root.add(clouds);
      mesh.visible=false;mesh.userData.cloudRoad=true;
    }
    if (c.fog !== undefined) mesh.userData.authoredFog = c.fog;
    if (c.solid === false) { mesh.userData.visualOnly = true; mesh.userData.edgeGrinding = false; }
    if (c.beachSand) mesh.userData.beachSandFriction = true;
    if (c.edgeGrinding === false) mesh.userData.edgeGrinding = false;
    if (c.solidSides) mesh.userData.solidSides = true;
    if (c.sweptLanding) mesh.userData.sweptLanding = true;
    if (c.invisible || (c.paint !== undefined && this.builtFromData?.toonPark)) { // (toonPark.ts draws what is painted)
      mesh.visible = false;
      mesh.userData.editorGhost = true;
    }
    this.root.add(mesh);
    if(c.tex==='custard-pool'){
      attachCustardPoolReflection(mesh,this.standingWaterClock,this.liteDecor,draw=>{
        if(this.jungleAssets)this.jungleAssets.withSceneryCapture(draw);else draw();
      });
      if(!this.custardFinale){this.custardFinale=new CustardFinalePresentation(mesh,this.scene);this.root.add(this.custardFinale.root);}
    }
    const bridge=c.dkind==='coastbonusbridge'?new CarlisleBonusBridgeVisual(mesh,c):undefined;
    if(bridge)this.carlisleBridgeVisuals.push(bridge);
    if (!c.lethal && c.swimDepth === undefined && (standingWater || jungleStream)) {
      mesh.updateWorldMatrix(true, false);
      geometry.computeBoundingBox();
      this.foleyWater.push({mesh, bounds:geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld)});
    }
    if(c.swimDepth!==undefined&&(standingWater||jungleStream)){
      mesh.userData.swimDepth=c.swimDepth;mesh.updateMatrixWorld(true);
      const bounds = geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
      if (flow) this.root.add(createPoolFalls(flow, bounds.max.y, this.standingWaterClock, this.playerPos));
      const tide = c.tide && tideFoam ? new PoolTide(c.tide, mesh, bounds, tideFoam, overflow, flow) : undefined;
      if (tide) this.tides.push(tide);
      this.swimmingPools.push({mesh, bounds, depth:c.swimDepth, tide});
    }
    if(c.lethal&&(standingWater||jungleStream)){
      mesh.updateMatrixWorld(true);
      this.lethalWater.push({mesh,bounds:geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld)});
    }
    if(c.breakable)this.breakableScenery.add(mesh,c.breakable,c.breakGroup);
    if(c.outline&&c.solid!==false){
      mesh.userData.outlinedSurface=true;
      this.outlinedSurfaces.push({mesh,component:JSON.parse(JSON.stringify(c)),groups:outlineGroups,
        active:false,opacity:material.opacity,color:material.color.clone(),bridge});
      material.wireframe=true;material.opacity=.22;material.transparent=true;material.depthWrite=false;material.color.set('#e8c86c');
    }else if (c.solid !== false) this.groundMeshes.push(mesh);
    if(c.cue)this.setPieces.add(mesh,c.cue,c.solid!==false);
    if(c.turning)this.setPieces.addTurning(mesh,c.turning);
    if(c.seen)this.storm.hide(c.seen,mesh);
  }

  captureData(): CustomLevelData {
    this.enlargeNativeCrateLayout();
    if (this.builtFromData) {
      return migrateCustomLevel(
        JSON.parse(JSON.stringify(this.builtFromData)) as CustomLevelData,
      );
    }
    const r2 = (n: number): number => Math.round(n * 100) / 100;
    const r5 = (n: number): number => Math.round(n * 100000) / 100000;
    if (this.worldMapSpec) {
      return {
        v: 1, crateLayoutRevision: 1, name: `${this.name} (copy)`,
        spawn: this.spawnPos.toArray() as [number, number, number],
        killY: this.killY, hudMode: "hub", sky: this.skyPreset,
        atmosphere: resolveLevelAtmosphere(this),
        components: [JSON.parse(JSON.stringify(this.worldMapSpec)) as CustomComponent],
      };
    }
    const C: CustomComponent[] = [];
    const groups: CustomGroup[] = this.sceneryCaptureGroups.map(group => ({...group}));
    let nextCaptureGroup = Math.max(0, ...groups.map((group) => group.id),
      ...this.crates.flatMap((crate) => crate.groupIds ?? [])) + 1;
    const matInfo = (m: THREE.Mesh): Pick<CustomComponent, "color" | "tex" | "emissive"> => {
      const mat = m.material as THREE.MeshLambertMaterial;
      const color = mat?.color ? "#" + mat.color.getHexString() : undefined;
      const tex = (mat?.userData?.texKind as string) || undefined;
      return {
        color: color === "#ffffff" ? undefined : color,
        tex: !mat.map ? "solid" : tex === "checker" ? undefined : tex,
        ...(mat.emissive?.getHex() ? { emissive: `#${mat.emissive.getHexString()}` } : {}),
      };
    };
    const edgeInfo = (m: THREE.Mesh): { edgeGrinding?: boolean; invisible?: boolean } => ({
      ...(m.userData.edgeGrinding === false ? { edgeGrinding: false } : {}),
      ...(m.userData.jungleSupport ? { invisible: true, edgeGrinding: true } : {}),
    });
    const hpWalls = new Set(this.halfpipes.flatMap((hp) => [...hp.walls, ...hp.decks]));
    const crumbleMeshes = new Set(this.crumbles.map((c) => c.mesh));
    // The warp pad's masonry stands in groundMeshes so you can ride onto it,
    // but it is NOT level geometry — the gate component rebuilds it. Without
    // this the drum's cylinders fell through to the exotic-standable branch
    // below, were captured as three bounding-box platforms, and the gate then
    // built a real pad on top of them: three phantom slabs at the finish, and
    // three more with every further edit.
    const padSolids = new Set(this.warpPads.flatMap((w) => w.solids));
    // a moving platform IS a groundMesh, but its own 'mover' component rebuilds
    // it — capturing it here too would leave a static slab at its rest spot
    const moverMeshes = new Set(this.movers.map((mv) => mv.mesh));
    const phasePadMeshes = new Set(this.phasePads.map((pad) => pad.mesh));
    // decks, ramps, step blocks, metal crates — everything standable
    for (const m of this.groundMeshes) {
      if(m.userData.outlinedSurface)continue;
      if (
        hpWalls.has(m) ||
        crumbleMeshes.has(m) ||
        padSolids.has(m) ||
        moverMeshes.has(m) ||
        phasePadMeshes.has(m) ||
        m === this.bonusPlatform?.ground ||
        m.userData.decorComponent === true
      )
        continue;
      // A displaced ground strip carries its own component (see jungle()).
      // Without this it fell through to the bounding-box branch below and an
      // edited level traded its rolling floor for a slab.
      const tc = m.userData.terrainComp as CustomComponent | undefined;
      if (tc) {
        C.push(JSON.parse(JSON.stringify(tc)) as CustomComponent);
        continue;
      }
      const wc = m.userData.woodPathComp as CustomComponent | undefined;
      if (wc) {
        C.push(JSON.parse(JSON.stringify(wc)) as CustomComponent);
        continue;
      }
      // Transition surfaces belong to their vertramp component, which rebuilds
      // them. hpWalls only covers the ANALYTIC pipes; a swept one is a plain
      // mesh, so it used to be captured as a bounding-box platform AND rebuilt
      // by its component — a flat slab buried in the bowl, one more per edit.
      // The flag catches every sweep, including the non-vert 'slide deck'
      // variant the name check missed.
      if (m.userData.vertRampMesh || m.name === "halfpipe") continue;
      m.updateWorldMatrix(true, false);
      const worldPosition = m.getWorldPosition(new THREE.Vector3());
      const worldQuaternion = m.getWorldQuaternion(new THREE.Quaternion());
      const worldScale = m.getWorldScale(new THREE.Vector3());
      const worldEuler = new THREE.Euler().setFromQuaternion(
        worldQuaternion,
        "YXZ",
      );
      if (m.userData.metalCrate) {
        C.push({
          t: "metal",
          p: [
            r2(worldPosition.x),
            r2(worldPosition.y - CRATE_SIZE / 2 * Math.abs(worldScale.y)),
            r2(worldPosition.z),
          ],
          ...edgeInfo(m),
        });
        continue;
      }
      const geo = m.geometry as THREE.BoxGeometry;
      const { color, tex, emissive } = matInfo(m);
      if (geo.type === "BoxGeometry" && (geo as THREE.BoxGeometry).parameters) {
        const gp = (geo as THREE.BoxGeometry).parameters;
        if (Math.abs(worldEuler.x) > 0.01) {
          // a slope built by ramp(): invert its construction — recover the two
          // top-surface edge lines from the rotation and the surface normal
          const len = gp.depth * Math.abs(worldScale.z);
          const dy = Math.sin(worldEuler.x) * len;
          const dz = -Math.cos(worldEuler.x) * len;
          const cy = worldPosition.y - (dz / len) * 0.5;
          const cz = worldPosition.z + (dy / len) * 0.5;
          let z0 = cz - dz / 2,
            z1 = cz + dz / 2,
            y0 = cy - dy / 2,
            y1 = cy + dy / 2;
          if (z0 < z1) {
            [z0, z1] = [z1, z0];
            [y0, y1] = [y1, y0];
          }
          C.push({
            t: "ramp",
            p: [r2(worldPosition.x), r2(y0), r2((z0 + z1) / 2)],
            len: r2(z0 - z1),
            rise: r2(y1 - y0),
            w: r2(gp.width * Math.abs(worldScale.x)),
            yaw:
              Math.abs(worldEuler.y) > 1e-6
                ? r2(THREE.MathUtils.radToDeg(worldEuler.y))
                : undefined,
            color,
            tex,
            emissive,
            ...edgeInfo(m),
          });
        } else {
          const yaw = Math.round(THREE.MathUtils.radToDeg(worldEuler.y)) % 360;
          C.push({
            t: "platform",
            p: [r2(worldPosition.x), r2(worldPosition.y), r2(worldPosition.z)],
            s: [
              r2(gp.width * Math.abs(worldScale.x)),
              r2(gp.height * Math.abs(worldScale.y)),
              r2(gp.depth * Math.abs(worldScale.z)),
            ],
            yaw: yaw !== 0 ? yaw : undefined,
            color,
            tex,
            emissive,
            // the Sky Bridge's icy planks are a HAZARD, not a colour: without
            // this a captured copy of that level turned every slippy plank
            // into ordinary wood and the level lost its whole point
            slip: m.userData.slippy === true ? true : undefined,
            iceGrip: m.userData.iceGrip as number | undefined,
            slipGravity: m.userData.slipGravity as number | undefined,
            groundSpeedLimit: m.userData.groundSpeedLimit as number | undefined,
            feetOnly: m.userData.feetOnly === true ? true : undefined,
            crawlUnder: m.userData.crawlUnder === true ? true : undefined,
            ...edgeInfo(m),
          });
        }
      } else {
        // Keep the actual triangles of bespoke standable geometry. A bounding
        // slab filled valleys, bridged gaps and erased the coastline gradient.
        const chunks = this.captureSurfaceMesh(m, { color, tex, ...edgeInfo(m) });
        if (chunks.length > 1) {
          const id = nextCaptureGroup++;
          groups.push({ id, nm: (m.name || "surface mesh").slice(0, 100), editorOnly: true });
          for (const chunk of chunks) chunk.grp = id;
        }
        C.push(...chunks);
      }
    }
    // Native scenery retains exact triangles, appearance and hard/soft policy.
    // Its cosmetic edges never become automatic grind rails after capture.
    for (const mesh of this.capturedSceneryMeshes) {
      const style = matInfo(mesh);
      const chunks = this.captureSurfaceMesh(mesh, { ...style, tex: style.tex ?? "solid", solid: false, ...(mesh.userData.solidSurface?{scenerySolid:mesh.userData.solidSurface!=='none'}:{}), edgeGrinding: false });
      const authored = mesh.userData.captureGroup as number | undefined;
      const id = authored !== undefined && groups.some(group => group.id === authored) ? authored : nextCaptureGroup++;
      if (!groups.some(group => group.id === id)) groups.push({ id, nm: (mesh.name || "scenery").slice(0, 100), editorOnly: true });
      for (const chunk of chunks) chunk.grp = id;
      C.push(...chunks);
    }
    // SCENERY. Logged by the decor helpers as they draw (see noteDecor), so
    // capturing a hand-coded level keeps its foliage instead of stripping the
    // world back to grey boxes.
    for (const d of this.decorLog) C.push(JSON.parse(JSON.stringify(d)) as CustomComponent);
    // Continuous bendy walls keep one component identity on their root mesh.
    // Capture them before generic wall/ground fallbacks; their collision chain
    // is deliberately untagged, so it can never explode back into many boxes.
    this.root.traverse((object) => {
      const wallPath = object.userData?.wallPathComp as CustomComponent | undefined;
      if (wallPath)
        C.push(JSON.parse(JSON.stringify(wallPath)) as CustomComponent);
    });
    // visible walls (built by wall(); positions live off the meshes)
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      const spec = m.userData?.wallSpec as
        | { w: number; d: number; h: number; visH: number }
        | undefined;
      if (!spec) return;
      m.updateWorldMatrix(true, false);
      const worldPosition = m.getWorldPosition(new THREE.Vector3());
      const worldQuaternion = m.getWorldQuaternion(new THREE.Quaternion());
      const worldScale = m.getWorldScale(new THREE.Vector3());
      const worldEuler = new THREE.Euler().setFromQuaternion(
        worldQuaternion,
        "YXZ",
      );
      const yaw = r2(THREE.MathUtils.radToDeg(worldEuler.y));
      C.push({
        t: "wall",
        p: [
          r2(worldPosition.x),
          r2(worldPosition.y - (spec.visH * Math.abs(worldScale.y)) / 2),
          r2(worldPosition.z),
        ],
        s: [
          r2(spec.w * Math.abs(worldScale.x)),
          r2(spec.visH * Math.abs(worldScale.y)),
          r2(spec.d * Math.abs(worldScale.z)),
        ],
        collisionHeight:
          Math.abs(spec.h - spec.visH) > 1e-6
            ? r2(spec.h * Math.abs(worldScale.y))
            : undefined,
        yaw: Math.abs(yaw) > 1e-6 ? yaw : undefined,
        ...edgeInfo(m),
        ...matInfo(m),
      });
    });
    for(const surface of this.outlinedSurfaces)C.push({...surface.component,
      p:surface.mesh.position.toArray() as [number,number,number],yaw:r2(THREE.MathUtils.radToDeg(surface.mesh.rotation.y)),
      s:surface.mesh.scale.toArray() as [number,number,number]});
    // halfpipes, with their true profile (flat half + radius). They come back
    // as the vert part, straight and 90°, which rebuilds on the same backing.
    for (const hp of this.halfpipes) {
      const along = (hp.l0 + hp.l1) / 2;
      // A shaped side-on pipe hands back the component that drew it: its two
      // wall radii and decks are not recoverable from one nominal profile.
      // (it is collected below, with every other part that carries its component)
      if (hp.object.userData.vertComp) continue;
      C.push({
        t: "vertramp",
        p:
          hp.axis === "z"
            ? [r2(hp.cross), r2(hp.yBottom), r2(along)]
            : [r2(along), r2(hp.yBottom), r2(hp.cross)],
        len: r2(Math.abs(hp.l1 - hp.l0)),
        yaw: hp.axis === "x" ? 90 : 0,
        w: r2(hp.flatHalf),
        rise: r2(hp.radius),
        vkind: "half",
        ...(hp.object.userData.rails === false ? { rails: false } : {}),
      });
    }
    // swept vert parts (bowls, corners, spines, banked troughs) come back as
    // the component that drew them — they carry it on the mesh
    const sweptCopings: THREE.Vector3[][] = [];
    const capturedSweeps = new Set<CustomComponent>();
    for (const o of this.root.children) {
      const vc = o.userData.vertComp as CustomComponent | undefined;
      if (!vc || capturedSweeps.has(vc)) continue;
      capturedSweeps.add(vc);
      C.push(JSON.parse(JSON.stringify(vc)) as CustomComponent);
      if (vc.rails === false) continue;
      for (const line of (o.userData.vertCopings as
        | THREE.Vector3[][]
        | undefined) ?? [])
        sweptCopings.push(line);
    }
    // rails — skipping coping lines, which the vert parts regrow themselves
    const isCoping = (pts: THREE.Vector3[]): boolean =>
      sweptCopings.some(
        (line) =>
          line.length === pts.length &&
          line.every((q, i) => q.distanceToSquared(pts[i]) < 0.05),
      ) ||
      this.halfpipes.some((hp) => {
        if (hp.object.userData.rails === false) return false;
        return pts.every((p) => {
          const crossV = hp.axis === "z" ? p.x : p.z;
          const alongV = hp.axis === "z" ? p.z : p.x;
          const side = crossV - hp.cross;
          return (
            Math.abs(p.y - (hp.lipYOf(side) + 0.05)) < 0.2 &&
            Math.abs(Math.abs(side) - hp.lipXOf(side)) < 0.3 &&
            alongV > Math.min(hp.l0, hp.l1) - 1 &&
            alongV < Math.max(hp.l0, hp.l1) + 1
          );
        });
      });
    const ropeRails = new Set(this.ropes.map((r) => r.rail));
    // A TRAVELLING rail is captured from its BUILD position (the live nodes
    // are wherever the cycle has carried them this frame) plus its motion.
    const movingRailSet = new Set(this.movingRails.map((m) => m.rail));
    for (const mr of this.movingRails) {
      const off = mr.object.position;
      const a = mr.rail.points[0];
      const b = mr.rail.points[mr.rail.points.length - 1];
      C.push({
        t: "rail",
        p: [
          r2((a.x + b.x) / 2 - off.x),
          r2((a.y + b.y) / 2 - off.y),
          r2((a.z + b.z) / 2 - off.z),
        ],
        len: r2(Math.hypot(b.x - a.x, b.z - a.z)),
        yaw: r2(THREE.MathUtils.radToDeg(Math.atan2(b.x - a.x, b.z - a.z))),
        axis:
          Math.abs(mr.axisV.x) > 0.5
            ? "x"
            : Math.abs(mr.axisV.y) > 0.5
              ? "y"
              : "z",
        amp: r2(mr.amp),
        speed: mr.speed,
        phase: mr.phase,
        ...(mr.axisV.x + mr.axisV.y + mr.axisV.z < 0 ? { travelSign: -1 as const } : {}),
        ...(mr.rail.points.length > 2 || Math.abs(a.y - b.y) > 1e-6
          ? { pts: mr.rail.points.map((point) => [
              r2(point.x - (a.x + b.x) / 2),
              r2(point.z - (a.z + b.z) / 2),
              0,
              r2(point.y - (a.y + b.y) / 2),
            ] as [number, number, number, number]) }
          : {}),
        invisible: mr.rail.object.children.length === 0 ? true : undefined,
        ...(mr.rail.coping ? { coping: true } : {}),
        ...(mr.rail.floating ? { floating: true, wobble: mr.rail.wobble } : {}),
      });
    }
    for (const rail of this.rails) {
      const pts = rail.points;
      if (
        pts.length < 2 ||
        isCoping(pts) ||
        ropeRails.has(rail) ||
        this.isBearerRopeRail(rail) ||
        movingRailSet.has(rail) ||
        this.terrainRails.has(rail)
      )
        continue;
      const p0 = pts[0];
      C.push({
        t: "rail",
        p: [r2(p0.x), r2(p0.y), r2(p0.z)],
        pts: pts.map(
          (p) =>
            [r2(p.x - p0.x), r2(p.z - p0.z), 0, r2(p.y - p0.y)] as [
              number,
              number,
              number,
              number,
            ],
        ),
        invisible: rail.object.children.length === 0 ? true : undefined,
        ...(rail.coping ? { coping: true } : {}),
        grp: rail.object.userData.captureGroup as number | undefined,
      });
    }
    // finish gate (where the run ends) + the run-mode activators beside spawn
    if (this.gateSpec) {
      C.push({
        t: "gate",
        p: [r2(this.gateSpec.x), r2(this.gateSpec.y), r2(this.gateSpec.z)],
        yaw: this.gateYaw ? r2(this.gateYaw) : undefined,
      });
    }
    if (this.clockPickup) {
      const g = this.clockPickup.group; // baseY, not live y — the bob animation is mid-flight
      C.push({
        t: "clock",
        p: [
          r2(g.position.x),
          r2((g.userData.baseY as number) - 1.35),
          r2(g.position.z),
        ],
      });
    }
    if (this.comboOrb) {
      const g = this.comboOrb.group;
      C.push({
        t: "comboorb",
        p: [
          r2(g.position.x),
          r2((g.userData.baseY as number) - 1.3),
          r2(g.position.z),
        ],
      });
    }
    // crumble pads
    for (const cr of this.crumbles) {
      const gp = (cr.mesh.geometry as THREE.BoxGeometry).parameters;
      C.push({
        t: "crumble",
        p: [r2(cr.base.x), r2(cr.base.y + gp.height / 2), r2(cr.base.z)],
        s: [r2(gp.width), r2(gp.height), r2(gp.depth)],
        shake: r2(cr.shakeTime),
        speed: cr.fallSpeed !== 30 ? r2(cr.fallSpeed) : undefined,
        yaw: cr.yaw ? Math.round(THREE.MathUtils.radToDeg(cr.yaw)) : undefined,
        ...matInfo(cr.mesh),
      });
    }
    // crates (kind read back off the entity flags; outline wiring keeps its groups)
    const seenGroups = new Set<number>();
    for (const cr of this.crates) {
      // This switch is a gameplay invariant derived from the Nitro set and
      // finish gate. Capturing it would freeze an old gate-relative position
      // into a hand-built level copy, then leave stale duplicates after edits.
      if (cr.systemicEndNitroBang || cr.cargo) continue; // (a cargo bot's box is part of the bot)
      const kind = cr.empty ? "empty" : cr.nitroBang
        ? "nitrobang"
        : cr.nitro
          ? "nitro"
          : cr.bouncy
            ? "bouncy"
            : cr.metalBounce
              ? "metalbounce"
              : cr.metal && !cr.strapped
                ? "metal"
                : cr.tnt
                  ? "tnt"
                  : cr.life
                    ? "life"
                    : cr.multiHit
                      ? "multihit"
                      : cr.bang
                        ? "bang"
                        : "wood";
      const gids = cr.groupIds ?? [];
      for (let gi = 0; gi < gids.length; gi++) {
        if (!seenGroups.has(gids[gi])) {
          seenGroups.add(gids[gi]);
          groups.push({ id: gids[gi], parent: gids[gi + 1] });
        }
      }
      C.push({
        t: "crate",
        p: [
          r5(cr.mesh.position.x),
          r5((cr.homeY ?? cr.mesh.position.y) - (cr.box.max.y - cr.box.min.y) / 2),
          r5(cr.mesh.position.z),
        ],
        kind: kind === "wood" ? "wood" : (kind as CustomComponent["kind"]),
        outline: cr.wasOutline || undefined,
        strapped: cr.strapped || undefined,
        invisible: cr.concealed || undefined,
        grp: gids[0],
      });
    }
    for (const e of this.enemies) {
      const range = r2(Math.abs((e.x1 - e.x0) / 2));
      const foe = e.kind !== "grunt" ? e.kind : undefined;
      const round = {
        windup: e.windup, recovery: e.recovery, wake: e.wake, phase: e.headStart, cycle: e.cycle, aloft: e.aloft || undefined, omni:e.omni || undefined,
        carry: e.cargo ? carriedKind(e.cargo) : undefined,
      };
      C.push(
        e.axis === "z"
          ? {
              t: "enemy",
              p: [
                r2(e.homeX ?? e.group.position.x),
                r2(e.homePosition?.y ?? e.baseY),
                r2((e.x0 + e.x1) / 2),
              ],
              range,
              speed: r2(e.speed),
              terrainSupports: e.terrainSupports || undefined,
              foe,
              yaw: e.attackSign === -1 ? 270 : 90,
              ...round,
            }
          : {
              t: "enemy",
              p: [
                r2((e.x0 + e.x1) / 2),
                r2(e.homePosition?.y ?? e.baseY),
                r2(e.homeZ ?? e.group.position.z),
              ],
              range,
              speed: r2(e.speed),
              terrainSupports: e.terrainSupports || undefined,
              foe,
              yaw: e.attackSign === -1 ? 180 : undefined,
              ...round,
            },
      );
    }
    for (const cp of this.checkpoints) {
      C.push({
        t: "checkpoint",
        p: [r2(cp.spawnPos.x), r2(cp.spawnPos.y - 0.1), r2(cp.spawnPos.z)],
      });
    }
    if (this.bonusPlatform) {
      const bonus = this.bonusPlatform;
      C.push({
        t: "bonusplatform",
        p: bonus.basePoint.toArray() as [number, number, number],
        to: bonus.returnPoint.toArray() as [number, number, number],
      });
    }
    for (const component of this.capturedCollisionComponents)
      C.push(JSON.parse(JSON.stringify(component)) as CustomComponent);
    for (const box of this.tumbleBoxes) {
      C.push({ t: "tumblezone",
        p: box.getCenter(new THREE.Vector3()).toArray() as [number, number, number],
        s: box.getSize(new THREE.Vector3()).toArray() as [number, number, number],
      });
    }
    if (this.coastBoundary) {
      const boundary = this.coastBoundary;
      let current: CustomComponent | null = null;
      let last: ContinuousCoastSegment | null = null;
      for (const segment of boundary.segments) {
        if (!current || !last || Math.hypot(last.bx - segment.ax, last.bz - segment.az) > 1e-4) {
          current = { t: "coastwall", p: [segment.ax, boundary.minY, segment.az],
            pts: [[0, 0]], w: boundary.halfThickness * 2,
            rise: boundary.maxY - boundary.minY };
          C.push(current);
        }
        current.pts!.push([segment.bx - current.p[0], segment.bz - current.p[2]]);
        last = segment;
      }
    }
    for (const pk of this.pickups) {
      const y = (pk.mesh.userData.baseY as number) ?? pk.mesh.position.y;
      C.push({
        t: "wumpa",
        p: [r2(pk.mesh.position.x), r2(y), r2(pk.mesh.position.z)],
      });
    }
    for (const mv of this.movers) {
      const par = (mv.mesh.geometry as THREE.BoxGeometry).parameters;
      C.push({
        t: "mover",
        p: [
          r2(mv.base.x),
          r2(mv.base.y + par.height / 2),
          r2(mv.base.z),
        ], // base is the deck CENTER; p is its top
        s: [r2(par.width), r2(par.height), r2(par.depth)],
        axis:
          Math.abs(mv.axisV.x) > 0.5
            ? "x"
            : Math.abs(mv.axisV.y) > 0.5
              ? "y"
              : "z",
        ...(mv.orbit ? { orbit: mv.orbit } : {}),
        ...(mv.spin !== undefined ? { spin: mv.spin } : {}),
        ...(mv.mesh.userData.trampolineBounce !== undefined ? { bounce: mv.mesh.userData.trampolineBounce } : {}),
        ...(mv.mesh.userData.pickupLift ? { pickupLift: true } : {}),
        amp: r2(mv.amp),
        speed: mv.speed,
        phase: mv.phase,
        ...(mv.axisV.x + mv.axisV.y + mv.axisV.z < 0 ? { travelSign: -1 as const } : {}),
        lit: mv.torch ? true : undefined,
        yaw: mv.restYaw !== undefined ? THREE.MathUtils.radToDeg(mv.restYaw) : undefined,
      });
    }
    for (const cv of this.conveyors) {
      C.push({
        t: "conveyor",
        p: [r2(cv.center.x), r2(cv.topY), r2(cv.center.z)],
        s: [r2(cv.width), r2(cv.height), r2(cv.depth)],
        axis: cv.axis,
        speed: r2(cv.speed),
        ...(!cv.carryCrates ? { chutes: false } : {}),
        yaw: cv.yaw ? Math.round(THREE.MathUtils.radToDeg(cv.yaw)) : undefined,
      });
    }
    // Torches riding a mover are that component's own dressing — it rebuilds
    // them, so capturing them again would double them up.
    const carriedTorches = new Set([
      ...this.movers.flatMap((m) => (m.torch ? [m.torch] : [])),
    ]);
    for (const tiki of this.fireTikis) C.push(JSON.parse(JSON.stringify(tiki.spec)));
    for (const t of this.torches) {
      if (carriedTorches.has(t) || t.group.userData.tikiCrown) continue;
      const spec = t.group.userData.torchSpec as
        | { h: number; scale: number }
        | undefined;
      C.push({
        t: "torch",
        p: [r2(t.group.position.x), r2(t.group.position.y), r2(t.group.position.z)],
        rise: spec ? r2(spec.h) : undefined,
        w: spec ? r2(spec.scale) : undefined,
        ...(t.cue ? { cue: JSON.parse(JSON.stringify(t.cue.data)), ...(t.cue.cold ? { cold: true } : {}) } : {}),
      });
    }
    for (const pad of this.phasePads) {
      const par = (pad.mesh.geometry as THREE.BoxGeometry).parameters;
      C.push({
        t: "phasepad",
        p: [
          r2(pad.mesh.position.x),
          r2(
            pad.mesh.position.y +
              ((pad.mesh.geometry as THREE.BoxGeometry).parameters.height ?? 0.6) /
                2,
          ), // mesh centre -> the top surface p means
          r2(pad.mesh.position.z),
        ],
        s: [r2(par.width), r2(par.height), r2(par.depth)],
        cycle: r2(pad.cycle),
        phase: pad.clockPhase,
        ...(pad.beats !== 2 ? { beats: pad.beats } : {}),
        ...(pad.beat !== 0 ? { beat: pad.beat } : {}),
        ...(pad.share !== null ? { amp: r2(pad.share) } : {}),
      });
    }
    for (const st of this.stones) {
      const alongX = st.axis === "x";
      C.push({
        t: "stone",
        // the mesh sits r above the floor it found; hand that floor back as
        // the y hint so a rebuild lands the boulder on the same deck
        p: alongX
          ? [
              r2(((st.x0 ?? st.x) + (st.x1 ?? st.x)) / 2),
              r2(
                (st.mesh.userData.authoredFloorY as number | undefined) ??
                  st.mesh.position.y - st.r,
              ),
              r2(st.z ?? st.mesh.position.z),
            ]
          : [
              r2(st.x),
              r2(
                (st.mesh.userData.authoredFloorY as number | undefined) ??
                  st.mesh.position.y - st.r,
              ),
              r2((st.z0 + st.z1) / 2),
            ],
        range: alongX
          ? r2(((st.x0 ?? st.x) - (st.x1 ?? st.x)) / 2)
          : r2((st.z0 - st.z1) / 2),
        axis: alongX ? "x" : undefined,
        speed: r2(st.speed),
        radius: r2(st.r),
      });
    }
    for (const cu of this.crushers) {
      C.push({
        t: "crusher",
        p: [r2(cu.x), r2(cu.restY - cu.h / 2 + 0.1), r2(cu.z)],
        s: [r2(cu.w), r2(cu.h), r2(cu.d)],
        cycle: r2(cu.cycle),
        phase: r2(cu.phase),
      });
    }
    for (const pe of this.pendulums) {
      C.push({
        t: "pendulum",
        p: [
          r2(pe.pivot.position.x),
          r2(pe.pivot.position.y),
          r2(pe.pivot.position.z),
        ],
        len: r2(pe.len),
        amp: r2(pe.amp),
        speed: r2(pe.speed),
        phase: r2(pe.phase),
        yaw: pe.yaw ? Math.round(THREE.MathUtils.radToDeg(pe.yaw)) : undefined,
      });
    }
    for (const rs of this.ropeSwings) {
      C.push({
        t: "ropeswing",
        // a TRAVELLING rope is captured at the base of its run, not wherever
        // the cycle has carried the anchor this frame
        p: rs.travel
          ? [r2(rs.travel.base.x), r2(rs.travel.base.y), r2(rs.travel.base.z)]
          : [r2(rs.anchor.x), r2(rs.anchor.y), r2(rs.anchor.z)],
        len: r2(rs.len),
        amp: r2(rs.amp),
        speed: rs.naturalSpeed ? 0 : rs.speed,
        phase: rs.phase,
        yaw: rs.yaw ? Math.round(THREE.MathUtils.radToDeg(rs.yaw)) : undefined,
        // `range` + `axis` + `cycle` are the anchor's own travel
        range: rs.travel ? r2(rs.travel.amp) : undefined,
        axis: rs.travel
          ? Math.abs(rs.travel.axisV.x) > 0.5
            ? "x"
            : Math.abs(rs.travel.axisV.y) > 0.5
              ? "y"
              : "z"
          : undefined,
        cycle: rs.travel?.speed,
        ...(rs.travel && rs.travel.axisV.x + rs.travel.axisV.y + rs.travel.axisV.z < 0
          ? { travelSign: -1 as const } : {}),
        ...(rs.travel && Math.abs(rs.travel.phase - rs.phase) > 1e-6
          ? { travelPhase: rs.travel.phase } : {}),
      });
    }
    // sagging ropes: endpoints off the taut rest nodes
    for (const rope of this.ropes) {
      const a = rope.rest[0];
      const bnd = rope.rest[rope.rest.length - 1];
      const len = Math.hypot(bnd.x - a.x, bnd.z - a.z);
      const yaw = Math.round(
        THREE.MathUtils.radToDeg(Math.atan2(bnd.x - a.x, bnd.z - a.z)),
      );
      C.push({
        t: "rope",
        p: [r2((a.x + bnd.x) / 2), r2(a.y), r2((a.z + bnd.z) / 2)],
        len: r2(len),
        yaw: yaw !== 0 ? yaw : undefined,
        amp: r2(rope.sagAmt),
        shake: r2(rope.breakTime),
      });
    }
    // travel zones: side-scroll stretches / run-at-camera regions
    for (const zn of [...this.zones, ...this.laneTurns]) {
      C.push({
        t: "zone",
        p: [r2((zn.xMin + zn.xMax) / 2), 0.5, r2((zn.zMin + zn.zMax) / 2)],
        s: [r2(zn.xMax - zn.xMin), 1, r2(zn.zMax - zn.zMin)],
        dir: zn.dir,
        ...(zn.line ? { sideOn: true } : {}),
        ...(this.laneTurns.includes(zn) ? { laneTurn: true } : {}),
      });
    }
    if (this.crystalPickup) {
      const group = this.crystalPickup.group;
      const baseY =
        (group.userData.baseY as number | undefined) ?? group.position.y;
      C.push({
        t: "crystal",
        p: [r2(group.position.x), r2(baseY - 1.75), r2(group.position.z)],
      });
    }
    for (const view of [...this.cameraViews,...this.cameraPresentationViews]) C.push({
      t: "camnode", cameraView: true,
      ...(this.cameraPresentationViews.includes(view)?{cameraPresentationOnly:true}:{}),
      p: [...view.p] as [number, number, number], s: [...view.s] as [number, number, number],
      yaw: view.yaw, radius: view.feather,
      ...(view.cameraPosition ? { cameraPosition: [...view.cameraPosition] as [number, number, number] } : {}),
      ...(view.cameraTarget ? { cameraTarget: [...view.cameraTarget] as [number, number, number] } : {}),
      ...(view.cameraFov !== undefined ? { cameraFov: view.cameraFov } : {}),
      ...(view.cameraAspect !== undefined ? { cameraAspect: view.cameraAspect } : {}),
      ...(view.cameraFollowDistance !== undefined ? { cameraFollowDistance: view.cameraFollowDistance } : {}),
      ...(view.cameraKeepDistance !== undefined ? { cameraKeepDistance: view.cameraKeepDistance } : {}),
      ...(view.cameraFollowCourse ? { cameraFollowCourse: true } : {}),
      ...(view.cameraTelephoto ? { cameraTelephoto: true } : {}),
      ...(view.cameraEaseSteps ? { cameraEaseSteps: true } : {}),
      ...(view.cameraFollowTargetHeight !== undefined ? { cameraFollowTargetHeight: view.cameraFollowTargetHeight } : {}),
      ...(view.cameraFollowLead !== undefined ? { cameraFollowLead: view.cameraFollowLead } : {}),
      ...(view.cameraIntroDistance !== undefined ? { cameraIntroDistance: view.cameraIntroDistance } : {}),
    });
    // CAMERA LANE. The rig and the control frame ease along this spine, so a
    // level that loses it stops steering with the course. (A level
    // built FROM data returns that data verbatim at the top of this method,
    // camnodes included; this is the hand-coded path, which holds a dense
    // centreline sample instead.) Hand it back in the editor's own language:
    // exact camnodes gathered into one group.
    if (this.lanePts.length >= 2) {
      // A node's HEIGHT is load-bearing, not decoration: laneDirAt picks the
      // nearest segment in 3D so a course that passes over itself steers by
      // the deck you are actually on. Emit the spine's own y — lifting the
      // nodes to make them prettier in the editor would move the lane off the
      // road and hand the steering back to the wrong deck.
      // one collapsible outliner row instead of a hundred loose diamonds
      const laneGrp = groups.reduce((m, g) => Math.max(m, g.id), 0) + 1;
      groups.push({ id: laneGrp, nm: "camera lane" });
      // Editor safety beats file compactness here: every authored sample is
      // retained, so opening/copying a winding or self-crossing course cannot
      // introduce even a small steering-angle or nearest-segment change.
      for (const p of this.lanePts)
        C.push({
          t: "camnode",
          p: [r2(p.x), r2(p.y), r2(p.z)],
          grp: laneGrp,
        });
    }
    return {
      v: 1, crateLayoutRevision: 1,
      name: `${this.name} (copy)`,
      spawn: (this.startWarpOriginalSpawn??this.spawnPos).toArray().map(r2) as [number,number,number],
      killY: r2(this.killY),
      fallRecoveryDrop: this.fallRecoveryDrop,
      verticalLoop: this.verticalLoop,
      hudMode: this.hudMode === "bonus" ? "bonus" : undefined,
      allBalanceCrates: this.allBalanceCrates || undefined,
      perfectGrindBoost: this.perfectGrindBoost || undefined,
      hugeDropBail: this.hugeDropBail ? undefined : false,
      ...(this.skateReference ? {skatepark: true, skateReference: {...this.skateReference, stats: {...this.skateReference.stats}}} : {}),
      keepPlayFog: this.keepPlayFog || undefined,
      gasTorches: this.torchFire ? true : undefined,
      minefields: this.minefields?.data,
      cameraAirLift: this.cameraAirLift,
      cameraLookAhead: this.cameraLookAhead,
      ...(this.cameraRig ? {cameraRig:{...this.cameraRig}} : {}),
      ...(this.trampolineCamera ? {trampolineCamera:{...this.trampolineCamera}} : {}),
      ...(this.capturedOceanSpec ? { ocean: JSON.parse(JSON.stringify(this.capturedOceanSpec)) as CustomOceanData } : {}),
      ...(this.capturedShoreFoam ? {shoreFoam:structuredClone(this.capturedShoreFoam)} : {}),
      ledgeAssist: this.ledgeAssist > 0 ? r2(this.ledgeAssist) : undefined,
      ledgeGrabs: this.ledgeGrabs ? undefined : false,
      wallPlants: this.wallPlants ? undefined : false,
      relicTime: this.relicTime !== CAMPAIGN_TIME_RELIC_TARGET_SECONDS ? this.relicTime : undefined,
      ...(JSON.stringify(this.medalTimes) !== JSON.stringify(defaultMedalTimes(this.relicTime)) ? { medalTimes: { ...this.medalTimes } } : {}),
      // only when it isn't the default, so the saved JSON stays quiet
      sky: this.skyPreset === DEFAULT_SKY ? undefined : this.skyPreset,
      jungleAtmosphere: this.jungleAtmosphere || undefined,
      jungleDepthFade: this.jungleDepthFade ? undefined : false,
      jungleStyle:this.jungleStyle,
      greyboxColours:this.greyboxColours||undefined,
      atmosphere: resolveLevelAtmosphere(this),
      components: C,
      groups,
    };
  }

  // CUSTOM: build the editor's level from data. Two passes so entities that
  // seat themselves on the ground (crates, enemies, checkpoints) see the
  // geometry pass's floors. Every scene object a component creates gets
  // tagged with its component index for editor picking.
  private rememberSourceOcean(shore: readonly ShoreSample[], seaLevel: number, coordinates: "three" | "unity"): void {
    let length = 0;
    for (let index = 1; index < shore.length; index++)
      length += Math.hypot(shore[index].x - shore[index - 1].x, shore[index].z - shore[index - 1].z);
    const longitudinalSegments = Math.min(900, Math.max(1, Math.ceil(length / 2)));
    this.capturedOceanSpec = {
      geometryVersion: 2,
      // Native shores sample every two metres. Keep that exact interval:
      // rounding only the segment count subtly resampled captured curves.
      p: [0, seaLevel, 0], length: longitudinalSegments * 2, width: 120, overlap: 6, seaward: 1,
      longitudinalSegments,
      sourceCoordinates: coordinates, extendTails: true,
      shore: shore.map((point) => [point.x, point.z, point.sx, point.sz]),
    };
  }

  private buildCustomWaterPresentation(data: CustomLevelData): void {
    const spec = data.ocean;
    if (spec) {
      this.capturedOceanSpec = JSON.parse(JSON.stringify(spec));
      const yaw = THREE.MathUtils.degToRad(spec.yaw ?? 0);
      const cosine = Math.cos(yaw), sine = Math.sin(yaw);
      const sx = cosine * spec.seaward;
      const sz = -sine * spec.seaward;
      // All authored geometry is world Three space. sourceCoordinates changes
      // only the literal ocean shader's wave/texture/reflection convention.
      const knots = spec.shore ?? [
        [0, spec.length / 2, spec.seaward, 0],
        [0, -spec.length / 2, spec.seaward, 0],
      ];
      const shore: ShoreSample[] = knots.map(([x, z, nx, nz]) => ({
        x: spec.p[0] + x * cosine + z * sine,
        z: spec.p[2] - x * sine + z * cosine,
        sx: nx * cosine + nz * sine,
        sz: -nx * sine + nz * cosine,
        beachSlope: 0, bedSlope: 0,
      }));
      const longitudinalSegments = Math.max(
        1,
        Math.round(spec.longitudinalSegments ?? 128),
      );
      // Both secondary water captures can reuse the Crown's existing distant
      // scenery meshes. The primary colour view and collision retain native detail.
      const waterSceneryCapture = spec.look === "pirate-harbour" ? (draw: () => void) => {
        if (this.jungleAssets) this.jungleAssets.withSceneryCapture(draw);
        else draw();
      } : undefined;
      this.water = new CoastWater({
        shore,
        seaLevel: spec.p[1],
        shoreDirX: sx,
        shoreDirZ: sz,
        course: [],
        terrainHeight: () => spec.p[1],
        sourceCoordinates: spec.sourceCoordinates ?? "three",
        oceanWidth: spec.width,
        shoreOverlap: spec.overlap ?? 6,
        shoreSampleMetres: spec.length / longitudinalSegments,
        lateralSegments: spec.lateralSegments ?? 128,
        extendUnityTails: spec.extendTails,
        horizonMode: spec.horizonMode,
        horizonOffset: spec.horizonOffset,
        swell: spec.swell,
        ribbonDirection: spec.ribbonDirection && [spec.ribbonDirection[0]*cosine+spec.ribbonDirection[1]*sine,
          -spec.ribbonDirection[0]*sine+spec.ribbonDirection[1]*cosine],
        ribbonStep: spec.ribbonStep,
        ribbonFocus: spec.ribbonFocus && spec.ribbonDirection && spec.ribbonFocus.map(n=>n+
          (spec.p[0]*(spec.ribbonDirection![0]*cosine+spec.ribbonDirection![1]*sine)+
           spec.p[2]*(-spec.ribbonDirection![0]*sine+spec.ribbonDirection![1]*cosine))/Math.hypot(...spec.ribbonDirection!)) as [number,number] | undefined,
        // This deep harbour needs a bounded refraction capture at native 4K;
        // the primary scene and planar reflection retain their own resolution.
        prepassMaxHeight: spec.look === "pirate-harbour" ? 1080 : undefined,
        withReflectionScene: waterSceneryCapture,
        withRefractionScene: waterSceneryCapture,
      });
      if(spec.look === "pirate-harbour"){
        Object.assign(this.water.params,createDrownedHarbourOceanLook());
        this.water.markWavesDirty();
      }
      if(spec.look==='sunny-beach')Object.assign(this.water.params,structuredClone(levelSources().SUNNY_BEACH_OCEAN_LOOK));
      if(spec.look==='waterpark-island')Object.assign(this.water.params,structuredClone(levelSources().WATERPARK_ISLAND_OCEAN_LOOK));
      // Authored coast order and side are independent of shader coordinates.
      // Orient each water triangle upwards so either seaward side remains
      // visible, including winding changes along an edited shoreline.
      for (const mesh of this.water.group.children) {
        if (!(mesh instanceof THREE.Mesh)) continue;
        const position = mesh.geometry.getAttribute("position");
        const indices = mesh.geometry.getIndex()!;
        for (let i = 0; i < indices.count; i += 3) {
          const a = indices.getX(i), b = indices.getX(i + 1), c = indices.getX(i + 2);
          const facing = (position.getZ(b) - position.getZ(a)) * (position.getX(c) - position.getX(a))
            - (position.getX(b) - position.getX(a)) * (position.getZ(c) - position.getZ(a));
          if (facing < 0) { indices.setX(i + 1, c); indices.setX(i + 2, b); }
        }
        indices.needsUpdate = true;
      }
      this.root.add(this.water.group);
    }
    for (const [index, sand] of (data.unitySand ?? []).entries()) {
      const geometry = applyUnitySandMetricUvs(
        new THREE.BoxGeometry(sand.s[0], sand.s[1], sand.s[2]),
        { offsetMetres: [sand.p[0], -sand.p[2]] },
      );
      const owner = this.createLevelSandMaterial(`Custom MatrixRex sand ${index + 1}`);
      const mesh = new THREE.Mesh(geometry, owner.material);
      mesh.name = `Custom MatrixRex sand ${index + 1}`;
      mesh.position.set(sand.p[0], sand.p[1], sand.p[2]);
      mesh.rotation.y = THREE.MathUtils.degToRad(sand.yaw ?? 0);
      mesh.userData.visualOnly = true;
      mesh.userData.noShadow = true;
      this.customUnitySand.push({ mesh, owner });
      this.root.add(mesh);
    }
    if (data.shoreFoam?.length) {
      this.capturedShoreFoam=structuredClone(data.shoreFoam);
      this.islandShoreFoam = createIslandShoreFoam(data.shoreFoam, {
        sourceZSign: (data.ocean??this.capturedOceanSpec)?.sourceCoordinates === "unity" ? -1 : 1,
      });
      this.root.add(this.islandShoreFoam.group);
    }
  }

  private buildCustom(data: CustomLevelData): void {
    // Native wrappers also enter here directly, without buildEntry migration.
    if (data.crateLayoutRevision !== 1) {
      data = JSON.parse(JSON.stringify(data)) as CustomLevelData;
      migrateCrateLayout(data);
    }
    // Atmosphere controls lighting. Native Jungle already authors its dirt
    // explicitly; never overwrite a material the editor or a shared file chose.
    this.builtFromData = data; // captureData: a data-built level IS its own capture
    this.treehouseStairPath = createTreehouseStairPath(data.components);
    this.holdShadowOccluder = !EDITOR_BUILD && !this.liteDecor ? createHoldShadowOccluder(data) : undefined;
    this.jungleAtmosphere = data.jungleAtmosphere === true;
    this.jungleDepthFade = data.jungleDepthFade !== false;
    this.jungleStyle=data.jungleStyle;
    this.greyboxColours=data.greyboxColours===true;
    if (this.jungleAtmosphere) this.bermTint = 0xd9c5a6;
    // A grey box draws its terrain kerbs like its scenery: one flat, untextured grey.
    if (this.jungleStyle === "greybox") this.bermTint = GREYBOX_SCENERY_COLOUR;
    this.skyPreset = asSkyPreset(data.sky); // unknown/absent -> sunset
    this.hudMode = data.hudMode ?? "standard";
    this.skatepark = data.skatepark === true;
    this.skateCollectathon = data.crystalTrials
      ? new SkateCollectathon(data.crystalTrials === 'archive' ? 'archive' : 'crystals', data.name)
      : data.skateCollectathon ? new SkateCollectathon('tokens', data.name) : null;
    this.skateReference = this.skatepark && data.skateReference ? {...data.skateReference, stats: {...data.skateReference.stats}} : undefined;
    this.allBalanceCrates = data.allBalanceCrates === true;
    this.perfectGrindBoost = data.perfectGrindBoost === true;
    this.hugeDropBail = data.hugeDropBail !== false;
    this.keepPlayFog = data.keepPlayFog === true;
    this.torchFire = data.gasTorches === true ? new TorchFire() : null; // before the first torch is built
    this.cameraAirLift = data.cameraAirLift;
    this.cameraLookAhead = data.cameraLookAhead;
    this.cameraRig = data.cameraRig ? {...data.cameraRig} : undefined;
    this.trampolineCamera = data.trampolineCamera ? {...data.trampolineCamera} : undefined;
    this.kiteRoute = data.kiteTow && data.kiteRoute ? new KiteRoute(data.kiteRoute) : null;
    this.kiteSetPieces = null;
    this.kiteDistance = this.kiteRoute?.project(data.spawn[0], data.spawn[2]).d ?? 0;
    this.minefields = data.minefields?.length ? new Minefields(data.minefields) : null;
    this.killY = data.killY;
    this.fallRecoveryDrop = data.fallRecoveryDrop;
    this.verticalLoop = data.verticalLoop;
    this.ledgeAssist = data.ledgeAssist ?? 0;
    this.ledgeGrabs = data.ledgeGrabs !== false;
    this.wallPlants = data.wallPlants !== false;
    this.finishZ = -1e9; // endless playground: no finish gate
    this.endWallZ = -1e9;
    this.theme = { ...CUSTOM_LEVEL_THEME };
    this.atmosphere = data.atmosphere;

    this.spawnPos.set(data.spawn[0], data.spawn[1], data.spawn[2]);
    this.currentSpawn.copy(this.spawnPos);
    this.buildCustomWaterPresentation(data);
    // Bake the scenery for PLAY (hundreds of one-plant meshes is the whole
    // frame budget on a phone); leave it loose for the EDITOR, which has to
    // be able to click an individual fern.
    this.batchDecor = !EDITOR_BUILD;

    this.buildCustomComponents(data);
    if (data.shopifyPark) this.shopifyPark = new ShopifyParkLevel(this, this.root, data.shopifyPark);
    if (data.shopifySet) this.shopifySet = new ShopifySet(this.root, data, data.shopifySet);
    if (data.toonPark) this.toonPark = wearToonPark(this, this.root, data, data.toonPark, EDITOR_BUILD);
    if (!EDITOR_BUILD) {
      this.carlisleCones=createCarlisleCones(this.root,data);
      this.carlisleShipyard=createCarlisleShipyard(this.root,data,this.groundMeshes);
      this.tribalTrampolines=createTribalTrampolines(data,this.groundMeshes);
      // A park of the archived Shopify build draws its trampolines in its own toon look.
      this.shopifyTrampolines=createShopifyTrampolines(data,this.groundMeshes);
      // Every trampoline none of those dressed is the rope one: a knotted net in a timber frame.
      // A greybox level leaves its trampolines as their own plain pads.
      if(this.jungleStyle!=='greybox')this.ropeTrampolines=createRopeTrampolines(data,this.groundMeshes,()=>this.patterned(new THREE.MeshLambertMaterial({color:0xa9794d}),1,1,'wood'));
    }
  }

  /** Shared component builder, also used by source-owned native extensions. */
  private buildCustomComponents(data: CustomLevelData): void {
    const deck = new THREE.MeshLambertMaterial({ color: 0xffffff });
    // tag every root child a component adds with that component's index
    const buildTagged = (idx: number, fn: () => void): void => {
      const before = this.root.children.length;
      const groundBefore = this.groundMeshes.length,wallBefore=this.walls.length;
      const sceneryPolicy=this.decorScenerySolid;this.decorScenerySolid=data.components[idx].scenerySolid;
      try{fn();}finally{this.decorScenerySolid=sceneryPolicy;}
      const surface = data.components[idx];
      // A custom shader or hidden collision proxy need not carry texKind.
      // Preserve the authored material separately without changing friction.
      if (surface.tex) for (let g=groundBefore;g<this.groundMeshes.length;g++)
        this.groundMeshes[g].userData.soundTexture ??= surface.tex;
      const nativeTimber=surface.dkind==='trialsv2plank'&&['spinbridge','mover','crumble','phasepad','ramp'].includes(surface.t);
      const nativeMasonry=surface.dkind==='stonepaver'&&surface.t==='mesh'&&surface.outline;
      const nativeHammer=surface.t==='crusher'&&surface.dkind==='ancientcanyonrock';
      if(nativeTimber||nativeMasonry||nativeHammer){
        const bridge=surface.t==='spinbridge'?this.spinBridges[this.spinBridges.length-1]:undefined;
        const pad=surface.t==='phasepad'?this.phasePads[this.phasePads.length-1]:undefined;
        const crumble=surface.t==='crumble'?this.crumbles[this.crumbles.length-1]:undefined;
        const body=bridge?.mesh??pad?.mesh??crumble?.mesh??this.root.children.slice(before).find(o=>o instanceof THREE.Mesh) as THREE.Mesh|undefined;
        if(body){
          // Only this proxy's fallback is hidden; shared materials stay untouched.
          const originals=Array.isArray(body.material)?body.material:[body.material];
          this.replacedSurfaceMaterials.push(...originals);
          body.material=Array.isArray(body.material)?originals.map(m=>m.clone()):originals[0].clone();
          if(pad)pad.litMat=body.material as THREE.MeshLambertMaterial;
          (this.ancientMechanisms??=new AncientGatesMechanisms(this.root)).bind(body,surface,{
            active:pad?()=>pad.on:nativeMasonry?()=>!(body.material as THREE.MeshLambertMaterial).wireframe:undefined,
            attached:crumble?()=>crumble.state==='idle'||crumble.state==='shake':undefined,
          });
        }
      }
      if (surface.feetOnly) for (let g=groundBefore;g<this.groundMeshes.length;g++) this.groundMeshes[g].userData.feetOnly=true;
      if (surface.groundSpeedLimit !== undefined) for (let g=groundBefore;g<this.groundMeshes.length;g++) {
        this.groundMeshes[g].userData.groundSpeedLimit=surface.groundSpeedLimit;
        // Slow ground painted as goo is STICKY: the same pace, and it holds on to what leaves it (stickyGoo.ts).
        if (surface.tex === 'goo') this.groundMeshes[g].userData.sticky = true;
      }
      if(!surface.invisible)for(let w=wallBefore;w<this.walls.length;w++)this.worldWallSources.set(this.walls[w],surface);
      else for(let w=wallBefore;w<this.walls.length;w++)this.unplantableWalls.add(this.walls[w]);
      if(surface.containment)for(let w=wallBefore;w<this.walls.length;w++)this.boundaryWalls.add(this.walls[w]);
      if(surface.t==='decor'&&surface.scenerySolid===false){this.groundMeshes.splice(groundBefore);this.walls.splice(wallBefore);}
      if (surface.tex === 'waterslide-fiberglass' && ['platform','crumble','mover'].includes(surface.t) && !surface.pts && !surface.dkind) {
        for (let g=groundBefore;g<this.groundMeshes.length;g++) {
          const mesh=this.groundMeshes[g];
          if(mesh.geometry.type!=='BoxGeometry'||!(mesh.material instanceof THREE.MeshPhongMaterial))continue;
          // Movers begin with the shared metal fallback. Honour this authored
          // pool finish while retaining their original support and motion.
          let material=mesh.material;
          if(material.userData.texKind!==surface.tex){
            const previous=material,size=surface.s??[6,.8,6];
            material=this.patterned(deck,size[0],size[2],surface.tex);
            material.color.set(surface.color??'#ffffff');
            material.emissive.set(surface.emissive??'#000000');
            mesh.material=material;
            this.replacedSurfaceMaterials.push(previous);
          }
          addWaterparkDeckLook(material,mesh.geometry,surface.p[0]*.17+surface.p[2]*.31);
        }
      }
      const frozenDeck = surface.tex === 'bridge-ice' && ['platform','crumble','mover'].includes(surface.t) && !surface.pts;
      if (frozenDeck) for (let g=groundBefore;g<this.groundMeshes.length;g++)
        dressCarlisleTimberDeck(this.groundMeshes[g],surface,true);
      if (surface.slip || ((surface.tex === 'ice' || surface.tex === 'bridge-ice') && !surface.materialStyle)) for (let g = groundBefore; g < this.groundMeshes.length; g++) {
        const mesh = this.groundMeshes[g];
        if (surface.slip) {
          mesh.userData.slippy = true;
          mesh.userData.iceGrip = surface.iceGrip ?? ICE_SURFACE.grip;
          mesh.userData.slipGravity = surface.slipGravity;
          // Wet roofs and other explicitly painted slicks share traction,
          // but only ice owns the scrabbling on-foot animation.
          mesh.userData.iceWalk = surface.tex === undefined || surface.tex === 'ice' || surface.tex === 'bridge-ice';
        }
        const old = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        if(this.atmosphere?.rain&&surface.tex?.startsWith('kook-'))
          for(const material of old)addWetRooftopLook(material,this.standingWaterClock);
        // Ice is the default appearance. An explicit alternate material can
        // describe oil or another slick without changing the shared physics.
        if (surface.tex === undefined || surface.tex === 'ice' || (surface.tex === 'bridge-ice' && !frozenDeck)) {
          mesh.geometry.computeBoundingBox();
          mesh.material = createIceMaterial(old[0], mesh.geometry.boundingBox ?? undefined);
          this.replacedSurfaceMaterials.push(...old);
        }
      }
      for (let c = before; c < this.root.children.length; c++) {
        this.root.children[c].traverse((o) => {
          o.userData.editorIdx = idx;
          if(data.components[idx].artProxy&&(o as THREE.Mesh).isMesh){
            const mesh=o as THREE.Mesh;
            for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material])mat.visible=false;
          }
          const bias = data.components[idx].depthBias;
          if (!bias || !(o instanceof THREE.Mesh)) return;
          // A shared material must not move other components' depth. Keep
          // actual support, collision and adjoining ramp toes at their
          // authored height; only resolve the coincident rendered layers.
          const offset = (material: THREE.Material): THREE.Material => {
            const own = material.clone();
            own.onBeforeCompile = material.onBeforeCompile;
            own.customProgramCacheKey = material.customProgramCacheKey;
            own.polygonOffset = true;
            own.polygonOffsetFactor = own.polygonOffsetUnits = bias;
            return own;
          };
          o.material = Array.isArray(o.material) ? o.material.map(offset) : offset(o.material);
        });
        const component=data.components[idx],native=this.root.children[c];
        if(component.t!=='decor'&&isBlockworksSurface(component.dkind)&&native instanceof THREE.Mesh&&(this.groundMeshes.includes(native)||native.userData.outlinedSurface)){
          (this.blockworksSurfaces??=new BlockworksSurfaces(this.root,!EDITOR_BUILD)).fitNative(component,native);
        }
        this.root.children[c].userData.editorIdx = idx;
        if (data.components[idx].invisible && data.components[idx].t === "platform") {
          this.root.children[c].visible = false;
          this.root.children[c].userData.editorGhost = true;
        }
        if (data.components[idx].cameraCutaway && this.root.children[c] !== this.cityAssets?.root && this.root.children[c] !== this.jungleAssets?.root)
          {this.root.children[c].userData.cameraCutaway=true;this.cityCutawayObjects.push({object:this.root.children[c],visible:this.root.children[c].visible});}
      }
    };
    const geomPass = new Set([
      "terrain",
      "woodpath",
      "wallpath",
      "platform",
      "ramp",
      "wall",
      "vertramp",
      "rail",
      "trickrail",
      "rope",
      "crumble",
      "pit",
      "metal",
      "rock",
      "gate",
      "mover", // a moving platform is terrain: crates seat on it
      "trampoline",
      "speedpad",
      "grindosaurus",
      "worldmap",
      "bonusplatform",
      "coastwall",
      "mesh",
    ]);
    geomPass.add('spinbridge');
    const laneVis: THREE.Vector3[] = []; // camnode positions, in chain order
    const laneRaw: [number, number, number, number][] = []; // [x, z, corner radius, y] per node
    const laneWidths: (number | undefined)[] = [];
    // '!' WIRING IS THE GROUPING: every group that holds (or contains, via
    // nesting) a '!' switch. Breakable crates in these groups start as
    // outline ghosts automatically — no per-crate flag to remember.
    const bangGroups = new Set<number>();
    for (const c of data.components) {
      if (c.t === "crate" && c.kind === "bang")
        for (const id of gameplayGroupChainOf(c, data)) bangGroups.add(id);
    }
    // Geometry is split once more around wood paths. Their terrain-seeking
    // scaffold posts must see every ordinary floor no matter where either
    // component appears in the authored array, then entities need to see the
    // finished wood deck in turn.
    // Side-on stretches first: a vert standing in one is seen across its
    // section whichever of the two was authored before the other.
    this.sideViewZones = data.components
      .filter((c) => c.t === "zone" && c.sideOn === true && c.dir !== "N" && c.dir !== "S")
      .map((c) => {
        const s = c.s ?? [14, 1, 10];
        return { xMin: c.p[0] - s[0] / 2, xMax: c.p[0] + s[0] / 2, zMin: c.p[2] - s[2] / 2, zMax: c.p[2] + s[2] / 2 };
      });
    for (const phase of [0, 1, 2] as const) {
      if (phase > 0) this.root.updateMatrixWorld(true);
      data.components.forEach((c, i) => {
        const geometry = geomPass.has(c.t);
        const wood = c.t === "woodpath";
        const belongs =
          phase === 0 ? geometry && !wood : phase === 1 ? wood : !geometry;
        if (!belongs) return;
        buildTagged(i, () => {
          if (!EDITOR_BUILD && isCarlisleShipyard(data) && isCarlisleMassing(c)) return;
          if (data.toonPark && (EDITOR_BUILD ? c.t === "mesh" && c.paint !== undefined || isPlant(c) : toonParkTakes(c))) return; // (toonPark.ts builds these)
          const tinted = (
            fallback: THREE.MeshLambertMaterial,
          ): THREE.MeshLambertMaterial =>
            c.color || c.emissive
              ? new THREE.MeshLambertMaterial({
                  color: c.color ? new THREE.Color(c.color) : fallback.color.clone(),
                  emissive: c.emissive ?? fallback.emissive,
                })
              : fallback;
          if (isNightworksSurface(c.dkind) && (c.t === "platform" || c.t === "mover" || c.t === "phasepad")) {
            this.buildNightworksRock(c);
            return;
          }
          if (isNightworksSurface(c.dkind) && c.t === "decor" && c.tex) {
            // Reuse the authored quarry GLB with a source-owned surface map.
            // Decorative roots keep no collider above or below the puzzle.
            this.nightworksRocks ??= new NightworksRocks();
            const holder=new THREE.Group();holder.name=c.nm??"Textured quarry scenery";
            holder.position.fromArray(c.p);holder.userData.visualOnly=true;this.root.add(holder);
            this.nightworksRocks.attach(holder,c.dkind,c.s??[5,4,5],new THREE.Vector3(),c.yaw??0,undefined,
              {color:c.color,emissive:c.emissive,map:this.surfaceTexture(c.tex),tex:c.tex});
            return;
          }
          if (isCityAsset(c.dkind) && (c.t === "platform" || c.t === "decor")) {
            this.buildCityAsset(c);return;
          }
          // VECTOR SHAPES: a 3+ point outline turns platform/wall/pit into a
          // drawn polygon. Shape points are authored in XZ around p; three.js
          // Shapes live in XY, so (x, -z) + rotateX(-90°) lands them flat.
          // corner radii fillet the outline BEFORE any geometry/collision is
          // derived, so the rounding is real everywhere (edits stay on the
          // raw nodes — handles and saves never see the fillet points)
          const polyPts =
            c.pts && c.pts.length >= 3
              ? roundCorners(c.pts, true).map(
                  (q) => [q.x, q.z] as [number, number],
                )
              : null;
          const polyShape = (): THREE.Shape => {
            const sh = new THREE.Shape();
            sh.moveTo(polyPts![0][0], -polyPts![0][1]);
            for (let k = 1; k < polyPts!.length; k++)
              sh.lineTo(polyPts![k][0], -polyPts![k][1]);
            sh.closePath();
            return sh;
          };
          // texture tiling for drawn polygons follows the outline's bounds
          const polySpan = (): [number, number] => {
            let nx = Infinity,
              xx = -Infinity,
              nz = Infinity,
              xz = -Infinity;
            for (const [px, pz] of polyPts!) {
              nx = Math.min(nx, px);
              xx = Math.max(xx, px);
              nz = Math.min(nz, pz);
              xz = Math.max(xz, pz);
            }
            return [xx - nx, xz - nz];
          };
          if (c.t === 'platform' && c.cloudRoad) {
            const s=c.s!,cloud=createCloudPlatform(s[0],s[2],c.seed??i*7919,c.solid!==false);
            cloud.position.set(c.p[0],c.p[1]+s[1]/2,c.p[2]);
            cloud.rotation.y=THREE.MathUtils.degToRad(c.yaw??0);this.root.add(cloud);
            if(c.solid!==false){
              const contact=new THREE.Mesh(new THREE.BoxGeometry(...s),new THREE.MeshBasicMaterial());
              contact.position.fromArray(c.p);contact.quaternion.copy(cloud.quaternion);
              contact.name=c.nm??'Cloud landing';contact.visible=false;contact.userData.cloudRoad=true;
              this.root.add(contact);this.groundMeshes.push(contact);
            }
          } else if (c.t === "platform" && polyPts) {
            const th = c.s?.[1] ?? 1;
            const [pw, pd] = polySpan();
            // Shore-profile polygons use the Unity center + four radial sand
            // rings. Ordinary drawn decks retain the extruded slab contract.
            const geo = c.shoreProfile
              ? buildIslandShelfGeometry(polyPts, {
                  centerY: c.p[1],
                  seaLevel: c.shoreSeaLevel ?? c.p[1] - 1.41,
                  phase: c.shorePhase ?? 0,
                })
              : new THREE.ExtrudeGeometry(polyShape(), {
                  depth: th,
                  bevelEnabled: false,
                });
            if (!c.shoreProfile) geo.rotateX(-Math.PI / 2);
            // Extruded polygon UVs are in metres; patterned() supplies the
            // width/depth repeat. Normalize once so masonry is not tiled twice.
            if (c.tex === 'coast-stone' && !c.shoreProfile) {
              const uv = geo.getAttribute('uv');
              for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/pw,uv.getY(i)/pd);
            }
            if(c.tex?.startsWith('kook-')&&!c.shoreProfile)applyKookPolygonUVs(geo,polyPts,pw,pd);
            const mesh = new THREE.Mesh(
              geo,
              this.patterned(tinted(deck), pw, pd, c.tex ?? "checker"),
            );
            mesh.position.set(
              c.p[0],
              c.shoreProfile ? c.p[1] : c.p[1] - th / 2,
              c.p[2],
            );
            mesh.name = c.slip ? "slippy plank" : "platform";
            if (c.shoreProfile) {
              mesh.userData.shoreProfile = true;
              // Island Hopper's authored shore shelves are real beach sand.
              // Ordinary Test Course platforms merely painted sand stay on
              // the universal non-Beach movement baseline.
              if (c.tex === "sand" || c.tex === 'sunny-sand') mesh.userData.beachSandFriction = true;
            }
            this.root.add(mesh);
            this.groundMeshes.push(mesh);
          } else if (c.t === "wall" && polyPts) {
            // drawn wall/blocker: extruded up from the base; the solid inside
            // is filled with 1-unit scanline slabs so the AABB engine pushes
            // back everywhere, including diagonal faces (coarsely).
            const h = c.s?.[1] ?? 4;
            const collisionHeight = Math.max(
              0.2,
              c.collisionHeight ?? h,
            );
            const geo = new THREE.ExtrudeGeometry(polyShape(), {
              depth: h,
              bevelEnabled: false,
            });
            geo.rotateX(-Math.PI / 2);
            const wallBase = c.invisible
              ? new THREE.MeshBasicMaterial({
                  color: 0x64d8ff,
                  transparent: true,
                  opacity: 0.22,
                  depthWrite: false,
                })
              : tinted(new THREE.MeshLambertMaterial({ color: 0x9a8a7a }));
            const [ww, wd] = polySpan();
            // Image-authored shingles use metre UVs. Normalize once before
            // patterned() applies the ordinary four-metre texture repeat.
            if(c.tex?.startsWith('kook-'))applyKookPolygonUVs(geo,polyPts,Math.max(ww,wd),h+2,true);
            const mesh = new THREE.Mesh(
              geo,
              !c.invisible && c.tex
                ? this.patterned(
                    wallBase as THREE.MeshLambertMaterial,
                    Math.max(ww, wd),
                    h + 2,
                    c.tex,
                  )
                : wallBase,
            );
            mesh.position.set(c.p[0], c.p[1], c.p[2]); // extrude spans local y 0..h; p is the base centre
            if (c.invisible) {
              mesh.visible = false;
              mesh.userData.editorGhost = true;
            }
            this.root.add(mesh);
            this.obstacleEdgeMeshes.push(mesh);
            if (!c.invisible) this.groundMeshes.push(mesh); // visible wall top is standable
            const wallBefore = this.walls.length;
            this.fillWallSlabs(
              polyPts,
              c.p[0],
              c.p[2],
              c.p[1],
              collisionHeight,
            );
            if (c.invisible) {
              for (let wi = wallBefore; wi < this.walls.length; wi++) this.invisibleWalls.add(this.walls[wi]);
            }
          } else if (c.t === "pit" && polyPts) {
            // drawn death pool: dark polygon visual; the kill volume is the
            // bounding box gated by a true point-in-polygon test (see
            // pitMissesPoly) so only the drawn shape burns.
            const geo = new THREE.ShapeGeometry(polyShape());
            geo.rotateX(-Math.PI / 2);
            const pool = new THREE.Mesh(
              geo,
              new THREE.MeshBasicMaterial({
                color: 0x0a0a10,
                side: THREE.DoubleSide,
              }),
            );
            pool.position.set(c.p[0], c.p[1] + 0.02, c.p[2]);
            if (c.invisible) {
              pool.visible = false;
              pool.userData.editorGhost = true;
            }
            this.root.add(pool);
            let minX = Infinity;
            let maxX = -Infinity;
            let minZ = Infinity;
            let maxZ = -Infinity;
            for (const [px, pz] of polyPts) {
              minX = Math.min(minX, px);
              maxX = Math.max(maxX, px);
              minZ = Math.min(minZ, pz);
              maxZ = Math.max(maxZ, pz);
            }
            const box = new THREE.Box3().setFromCenterAndSize(
              new THREE.Vector3(
                c.p[0] + (minX + maxX) / 2,
                c.p[1] - 0.75,
                c.p[2] + (minZ + maxZ) / 2,
              ),
              new THREE.Vector3(maxX - minX, 2.0, maxZ - minZ),
            );
            this.pitBoxes.push(box);
            this.pitPolyByBox.set(box, {
              cx: c.p[0],
              cz: c.p[2],
              pts: polyPts,
            });
          } else if (c.t === "platform") {
            const s = c.s ?? [8, 1, 8];
            const mesh = new THREE.Mesh(
              new THREE.BoxGeometry(s[0], s[1], s[2]),
              this.patterned(tinted(deck), s[0], s[2], c.tex ?? "checker"),
            );
            mesh.position.set(c.p[0], c.p[1], c.p[2]);
            mesh.rotation.y = THREE.MathUtils.degToRad(c.yaw ?? 0); // ride surface is raycast: free spin is fine
            mesh.name = c.slip ? "slippy plank" : "platform";
            if(!c.slip&&(c.tex==='coast-timber'||c.tex==='bridge-timber'))dressCarlisleTimberDeck(mesh,c,c.tex==='bridge-timber');
            this.root.add(mesh);
            this.groundMeshes.push(mesh);
            // SIDE COLLISION: without it you clip into a thick platform's
            // face, and from inside the box the ground raycast sees only
            // backfaces — you fall through the map. The collider's top is
            // tucked UNDER the walk surface (wall pushes are XZ-only and the
            // boxes are boundary-inclusive, so a full-height box would shove
            // anyone standing on top). Axis-aligned yaws only — the collision
            // engine is AABB; free-spun platforms stay raycast-only.
            const yawQ = (((c.yaw ?? 0) % 360) + 360) % 360;
            {
              const top = c.p[1] + s[1] / 2 - 0.25;
              const bottom = c.p[1] - s[1] / 2;
              if (top > bottom && !c.bridgeSpan) {
                if (yawQ % 90 === 0) {
                  const swapped = yawQ % 180 !== 0;
                  const w = swapped ? s[2] : s[0];
                  const d = swapped ? s[0] : s[2];
                  const wall = new THREE.Box3().setFromCenterAndSize(
                    new THREE.Vector3(c.p[0], (top + bottom) / 2, c.p[2]),
                    new THREE.Vector3(w, top - bottom, d),
                  );
                  this.walls.push(wall);
                  if (c.crawlUnder) {
                    mesh.userData.crawlUnder = true;
                    this.crawlRoofs.push(wall);
                  }
                } else {
                  // free-spun: fill the rotated footprint with slabs (slight
                  // inset — the walk surface must win at the rim)
                  this.fillWallSlabs(
                    rectCorners(s[0] * 0.96, s[2] * 0.96, yawQ),
                    c.p[0],
                    c.p[2],
                    bottom,
                    top - bottom,
                  );
                }
              }
            }
          } else if (c.t === "rock") {
            // Low-poly boulder: a seeded, jittered dodecahedron squeezed into
            // the s-box. Walkable via the ground raycast; sides push like a
            // slightly-inset wall so the round face doesn't feel like glass.
            const s = c.s ?? [3, 2, 3];
            const seed = c.seed ?? i * 7919;
            let rng = (seed | 0) + 0x6d2b79f5;
            const rand = (): number => {
              rng = Math.imul(rng ^ (rng >>> 15), rng | 1);
              rng ^= rng + Math.imul(rng ^ (rng >>> 7), rng | 61);
              return ((rng ^ (rng >>> 14)) >>> 0) / 4294967296;
            };
            const geo = new THREE.DodecahedronGeometry(0.5, 0);
            const pos = geo.getAttribute("position") as THREE.BufferAttribute;
            // jitter shared corners identically (keyed by rounded position)
            // so the faceted shell stays watertight
            const jit = new Map<string, number>();
            for (let v = 0; v < pos.count; v++) {
              const key = `${pos.getX(v).toFixed(3)},${pos.getY(v).toFixed(3)},${pos.getZ(v).toFixed(3)}`;
              if (!jit.has(key)) jit.set(key, 0.78 + rand() * 0.42);
              const k = jit.get(key)!;
              pos.setXYZ(v, pos.getX(v) * k, pos.getY(v) * k, pos.getZ(v) * k);
            }
            geo.scale(s[0], s[1], s[2]);
            // bake the seed spin AND the editor yaw into the geometry, so the
            // collider below reads the rock's REAL world-space extents — the
            // old fixed 0.8-inset box sat inside the jitter bulges (up to
            // 1.2×) and let you wade straight through the fat sides.
            geo.rotateY(
              (seed % 7) * 0.9 + THREE.MathUtils.degToRad(c.yaw ?? 0),
            );
            geo.computeVertexNormals(); // non-indexed = flat faceted shading
            geo.computeBoundingBox();
            const bb = geo.boundingBox!;
            const rockColor = c.color
              ? new THREE.Color(c.color).getHex()
              : 0x8d8678;
            const rockKind = c.tex ?? "stone";
            const RockMaterial = isMasonryTexture(rockKind) ? THREE.MeshPhongMaterial : THREE.MeshLambertMaterial;
            const rockMaterial = new RockMaterial({
              color: rockColor, emissive: c.emissive ?? "#000000",
              map: rockKind === "solid" ? null : this.surfaceTexture(rockKind),
            });
            rockMaterial.userData.texKind = rockKind;
            if (rockMaterial instanceof THREE.MeshPhongMaterial) {
              rockMaterial.specular.setHex(Level.SHEEN[rockKind]!.spec);
              rockMaterial.shininess = Level.SHEEN[rockKind]!.shine;
              addMasonryLook(rockMaterial, rockKind);
            }
            const mesh = new THREE.Mesh(geo, rockMaterial);
            mesh.position.set(c.p[0], c.p[1], c.p[2]);
            mesh.name = "rock";
            this.root.add(mesh);
            this.groundMeshes.push(mesh);
            const top = c.p[1] + bb.max.y - 0.25; // tucked under the walk surface
            const bottom = c.p[1] + bb.min.y;
            if (top > bottom) {
              this.walls.push(
                new THREE.Box3().setFromCenterAndSize(
                  new THREE.Vector3(
                    c.p[0] + (bb.min.x + bb.max.x) / 2,
                    (top + bottom) / 2,
                    c.p[2] + (bb.min.z + bb.max.z) / 2,
                  ),
                  new THREE.Vector3(
                    (bb.max.x - bb.min.x) * 0.94,
                    top - bottom,
                    (bb.max.z - bb.min.z) * 0.94,
                  ),
                ),
              );
            }
          } else if (c.t === "ramp") {
            const len = c.len ?? 10;
            const rise = c.rise ?? 4;
            const w = c.w ?? 8;
            this.ramp(
              "ramp",
              c.p[2] + len / 2,
              c.p[1],
              c.p[2] - len / 2,
              c.p[1] + rise,
              w,
              tinted(deck),
              c.p[0],
              c.tex ?? "stone",
            );
            const m = this.root.children[this.root.children.length - 1];
            const rad = THREE.MathUtils.degToRad(c.yaw ?? 0);
            if (rad) {
              // spin the built slope around the component centre: orbit its
              // offset position and compose the yaw BEFORE the slope pitch
              const dx = m.position.x - c.p[0];
              const dz = m.position.z - c.p[2];
              m.position.x = c.p[0] + dx * Math.cos(rad) + dz * Math.sin(rad);
              m.position.z = c.p[2] - dx * Math.sin(rad) + dz * Math.cos(rad);
              m.rotation.order = "YXZ";
              m.rotation.y = rad;
            }
            if (c.invisible) {
              m.visible = false;
              m.userData.editorGhost = true;
            }
          } else if (c.t === "wall") {
            const s = c.s ?? [8, 4, 1];
            const collisionHeight = Math.max(
              0.2,
              c.collisionHeight ?? s[1],
            );
            const yawQ = (((c.yaw ?? 0) % 360) + 360) % 360;
            const yawRad = THREE.MathUtils.degToRad(yawQ);
            // one collider recipe for every wall flavor: exact box when the
            // yaw is axis-aligned, rotated-footprint slabs otherwise
            const wallCollider = (): void => {
              if (yawQ % 90 === 0) {
                const swapped = yawQ % 180 !== 0;
                this.walls.push(
                  new THREE.Box3().setFromCenterAndSize(
                    new THREE.Vector3(
                      c.p[0],
                      c.p[1] + collisionHeight / 2,
                      c.p[2],
                    ),
                    new THREE.Vector3(
                      swapped ? s[2] : s[0],
                      collisionHeight,
                      swapped ? s[0] : s[2],
                    ),
                  ),
                );
              } else {
                this.fillWallSlabs(
                  rectCorners(s[0], s[2], yawQ),
                  c.p[0],
                  c.p[2],
                  c.p[1],
                  collisionHeight,
                );
              }
            };
            if (c.invisible) {
              // collider only + an editor-mode ghost so it stays selectable
              const wallBefore = this.walls.length;
              wallCollider();
              for (let wi = wallBefore; wi < this.walls.length; wi++) this.invisibleWalls.add(this.walls[wi]);
              const ghost = new THREE.Mesh(
                new THREE.BoxGeometry(s[0], s[1], s[2]),
                new THREE.MeshBasicMaterial({
                  color: 0x64d8ff,
                  transparent: true,
                  opacity: 0.22,
                  depthWrite: false,
                }),
              );
              ghost.position.set(c.p[0], c.p[1] + s[1] / 2, c.p[2]);
              ghost.rotation.y = yawRad;
              ghost.visible = false; // the editor reveals it while editing
              ghost.userData.editorGhost = true;
              this.root.add(ghost);
              this.obstacleEdgeMeshes.push(ghost);
            } else if (c.color || c.tex || c.emissive || yawQ % 90 !== 0) {
              // tinted / textured / spun wall: own mesh so the yaw can rotate it
              const mesh = new THREE.Mesh(
                new THREE.BoxGeometry(s[0], s[1], s[2]),
                this.patterned(
                  new THREE.MeshLambertMaterial({
                    color: c.color
                      ? new THREE.Color(c.color)
                      : new THREE.Color(0x9a8a7a),
                    emissive: c.emissive ?? "#000000",
                  }),
                  s[0],
                  s[1],
                  c.tex ?? "stone",
                ),
              );
              mesh.position.set(c.p[0], c.p[1] + s[1] / 2, c.p[2]);
              mesh.rotation.y = yawRad;
              this.root.add(mesh);
              this.obstacleEdgeMeshes.push(mesh);
              wallCollider();
            } else {
              // axis-aligned default texture path; 90/270 swaps footprint
              const swapped = yawQ % 180 !== 0;
              this.wall(
                c.p[0],
                c.p[2],
                swapped ? s[2] : s[0],
                swapped ? s[0] : s[2],
                c.p[1],
                collisionHeight,
                s[1],
              );
            }
          } else if (c.t === "pit") {
            const s = c.s ?? [6, 1, 6];
            const yawQ = (((c.yaw ?? 0) % 360) + 360) % 360;
            const yawRad = THREE.MathUtils.degToRad(yawQ);
            // dark pool + faint ember rim; the volume is a touch-kill box
            const pool = new THREE.Mesh(
              new THREE.BoxGeometry(s[0], 0.18, s[2]),
              new THREE.MeshLambertMaterial({
                color: 0x07070c,
                emissive: 0x1a0406,
              }),
            );
            pool.position.set(c.p[0], c.p[1] + 0.02, c.p[2]);
            pool.rotation.y = yawRad;
            if (c.invisible) {
              pool.visible = false;
              pool.userData.editorGhost = true;
            }
            this.root.add(pool);
            const rim = new THREE.Mesh(
              new THREE.BoxGeometry(s[0] + 0.5, 0.06, s[2] + 0.5),
              new THREE.MeshBasicMaterial({
                color: 0xb0402a,
                transparent: true,
                opacity: 0.5,
              }),
            );
            rim.position.set(c.p[0], c.p[1] + 0.001, c.p[2]);
            rim.rotation.y = yawRad;
            if (c.invisible) {
              rim.visible = false;
              rim.userData.editorGhost = true;
            }
            this.root.add(rim);
            // Kill volume hugs the pool: only 0.25 above the surface (feet must
            // actually touch the lava — landing on a crate seated over the pit
            // is safe), and 2.0 deep so a max-gravity fall can't step past it.
            // A spun pit kills through the rotated-corner polygon; the box is
            // just its broad phase (same machinery as drawn pits).
            const corners =
              yawQ % 180 === 0 ? null : rectCorners(s[0], s[2], yawQ);
            if (corners) {
              let minX = Infinity;
              let maxX = -Infinity;
              let minZ = Infinity;
              let maxZ = -Infinity;
              for (const [px, pz] of corners) {
                minX = Math.min(minX, px);
                maxX = Math.max(maxX, px);
                minZ = Math.min(minZ, pz);
                maxZ = Math.max(maxZ, pz);
              }
              const box = new THREE.Box3().setFromCenterAndSize(
                new THREE.Vector3(c.p[0], c.p[1] - 0.75, c.p[2]),
                new THREE.Vector3(maxX - minX, 2.0, maxZ - minZ),
              );
              this.pitBoxes.push(box);
              this.pitPolyByBox.set(box, {
                cx: c.p[0],
                cz: c.p[2],
                pts: corners,
              });
            } else {
              this.pitBoxes.push(
                new THREE.Box3().setFromCenterAndSize(
                  new THREE.Vector3(c.p[0], c.p[1] - 0.75, c.p[2]),
                  new THREE.Vector3(s[0], 2.0, s[2]),
                ),
              );
            }
          } else if (c.t === "metal") {
            // unbreakable steel box: stand on it, bonk off it, never break it
            const size = CRATE_SIZE;
            const mesh = new THREE.Mesh(
              new THREE.BoxGeometry(size, size, size),
              new THREE.MeshLambertMaterial({
                color: 0xffffff,
                map: this.metalTexture(),
              }),
            );
            mesh.userData.metalCrate = true; // capture tag
            mesh.position.set(c.p[0], c.p[1] + size / 2, c.p[2]);
            this.root.add(mesh);
            this.groundMeshes.push(mesh);
            // side collider stops under the top face — standing on the box
            // must not trigger the XZ push-out (see the platform note)
            this.walls.push(
              new THREE.Box3().setFromCenterAndSize(
                new THREE.Vector3(
                  mesh.position.x,
                  mesh.position.y - 0.125,
                  mesh.position.z,
                ),
                new THREE.Vector3(size, size - 0.25, size),
              ),
            );
          } else if (c.t === "rail") {
            // invisible = a bare grind line (captured deck-edge ledges): full
            // physics, no chrome — the editor still shows its node handles
            let points: THREE.Vector3[];
            if (c.pts && c.pts.length >= 2) {
              // multi-node rail: pen-drawn path — corner radii round the
              // bends, per-node height offsets climb and dive
              points = roundCorners(c.pts, c.closed === true).map(
                (q) => new THREE.Vector3(c.p[0] + q.x, c.p[1] + q.y, c.p[2] + q.z),
              );
            } else {
              const len = c.len ?? 12;
              const a = THREE.MathUtils.degToRad(c.yaw ?? 0);
              const dx = (Math.sin(a) * len) / 2;
              const dz = (Math.cos(a) * len) / 2;
              points = [
                new THREE.Vector3(c.p[0] - dx, c.p[1], c.p[2] - dz),
                new THREE.Vector3(c.p[0] + dx, c.p[1], c.p[2] + dz),
              ];
            }
            const rail = new Rail(points, !c.invisible, !!c.pts && c.closed === true,
              c.floating ? { inset: .48, height: .9, floating: true } : undefined);
            this.rails.push(rail);
            this.root.add(rail.object);
            if (c.amp) this.attachRailMotion(
              rail, c.axis ?? "x", c.amp, c.speed ?? .6, c.phase ?? 0, c.travelSign ?? 1,
            );
            if(c.dkind==='bw-grind-rail'&&!c.invisible){
              const rail=this.rails[this.rails.length-1],ray=new THREE.Raycaster();
              for(const mesh of this.groundMeshes)mesh.updateWorldMatrix(true,false);
              const postHeights=[rail.points[0],rail.points[rail.points.length-1]].map(p=>{
                ray.set(p.clone().add(new THREE.Vector3(0,.1,0)),new THREE.Vector3(0,-1,0));ray.far=5.1;
                const hit=ray.intersectObjects(this.groundMeshes,false).find(h=>h.object.visible&&h.point.y<p.y-.1&&h.face&&h.face.normal.clone().transformDirection(h.object.matrixWorld).y>.45);
                return hit?p.y-hit.point.y+.025:0;
              });
              (this.blockworksSurfaces??=new BlockworksSurfaces(this.root,!EDITOR_BUILD)).fitRail(rail.points,rail.object,postHeights);
            }
            this.rails[this.rails.length-1].coping = c.coping === true;
            this.rails[this.rails.length-1].trip = c.trip === true;
            if (c.wobble !== undefined) this.rails[this.rails.length-1].wobble = c.wobble;
            this.rails[this.rails.length-1].object.userData.sourceName = c.nm;
            if(c.dkind === "citydeck" || c.dkind === "cityutilitypole"){const rail=this.rails[this.rails.length-1];rail.object.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.isMesh){mesh.geometry.dispose();}});rail.object.clear();rail.object.userData.cityRail=true;rail.object.add(cityRailVisual(rail.points,c.dkind === "cityutilitypole"));}
            if (c.dkind === "nightrockridge") {
              const rail = this.rails[this.rails.length-1];
              rail.object.clear();rail.object.userData.nightworksRock=true;
              // The thin stone crest remains grindable, and its hanging body
              // is a real moving solid. Both sample the same authored cycle.
              // Rails run (sin(yaw), cos(yaw)); a long-X hull at yaw+90
              // shares that line. 90-yaw only aligned at quarter turns and
              // sent an edited 45-degree crest across its own collision hull.
              this.buildNightworksRock({...c,t:"mover",s:[c.len??12,2.4,.48],yaw:(c.yaw??0)+90,lit:false});
            }
          } else if (c.t === "vertramp") {
            this.buildVertRamp(c);
          } else if (c.t === "rope") {
            // sagging grindable rope strung between two posts: len along yaw
            const len = c.len ?? 12;
            const a = THREE.MathUtils.degToRad(c.yaw ?? 0);
            const dx = (Math.sin(a) * len) / 2;
            const dz = (Math.cos(a) * len) / 2;
            this.skyRope(
              c.p[0] - dx,
              c.p[2] - dz,
              c.p[0] + dx,
              c.p[2] + dz,
              c.p[1],
              c.shake ?? 3,
              c.amp ?? 1.2,
              4,
              c.bridgeSpan,
            );
          } else if (c.t === "gate") {
            // finish gate: crossing its plane ends the run (and the time trial)
            this.finishZ = c.p[2];
            this.finishGate(c.p[1], c.p[2], c.p[0], c.yaw ?? 0);
            // An authored doorway can finish across its full opening. The
            // ordinary warp pad keeps its existing contact-only behaviour.
            if (c.invisible && c.w !== undefined) {
              const a = THREE.MathUtils.degToRad(c.yaw ?? 0), width = Math.max(1, c.w);
              this.finishGlow.setFromCenterAndSize(
                new THREE.Vector3(c.p[0], c.p[1] + 2, c.p[2]),
                new THREE.Vector3(Math.abs(Math.cos(a))*width + Math.abs(Math.sin(a))*.8, 4,
                  Math.abs(Math.sin(a))*width + Math.abs(Math.cos(a))*.8));
            }
            if(c.invisible){const pad=this.warpPads[this.warpPads.length-1];if(pad){pad.group.visible=false;pad.group.userData.editorGhost=true;}}
          } else if (c.t === "bonusplatform" && this.allowsBonus) {
            this.buildBonusPlatform(c);
          } else if (c.t === "worldmap") {
            this.buildWorldMapComponent(c);
          } else if (c.t === "tumblezone") {
            this.buildTumbleZone(c);
          } else if (c.t === "coastwall") {
            this.buildCoastWall(c);
          } else if (c.t === "bolt") {
            this.storm.add(c.p, c.bolt!, c.cue);
            // (in the editor a cyan spike marks the place)
            const marker = new THREE.Mesh(new THREE.ConeGeometry(.7, 6, 5).rotateX(Math.PI).translate(0, 3, 0), new THREE.MeshBasicMaterial({ color: 0x74ecff, transparent: true, opacity: .8, depthWrite: false }));
            marker.position.set(c.p[0], c.p[1], c.p[2]); marker.visible = false; marker.userData.editorGhost = true; this.root.add(marker);
          } else if (c.t === "spinbridge") {
            const size = c.s ?? [5, .36, 1.2];
            const material = this.patterned(new THREE.MeshLambertMaterial({
              color: c.color ?? '#a77c4b', emissive: c.emissive ?? '#000000',
            }), size[0], size[2], c.tex ?? 'wood');
            const bridge = new SpinBridge(this.root, c, material);
            bridge.pivot.traverse(object=>{if((object as THREE.Mesh).isMesh)this.spinBridgeMeshes.set(object,bridge);});
            this.spinBridges.push(bridge); this.walls.push(bridge.wallBox);
          } else if (c.t === "mesh") {
            this.buildSurfaceMesh(c,gameplayGroupChainOf(c,data));
          } else if (c.t === 'colouredgem' && c.gemColour) {
            const colour=c.gemColour,group=Level.colouredGemMesh(1.35,colour);
            group.name=`${COLOURED_GEMS[colour].label} hidden gem`;
            group.position.set(c.p[0],c.p[1]+1.65,c.p[2]);group.userData.baseY=group.position.y;
            const collected=colouredGemCollection.has(this.id,colour);
            group.visible=!collected;this.root.add(group);
            this.colouredGemPickups.push({colour,group,collected,collectedThisRun:false,box:new THREE.Box3().setFromCenterAndSize(
              group.position,new THREE.Vector3(2.8,3.5,2.8))});
          } else if (c.t === "clock" || c.t === "comboorb") {
            // run-mode activators: just remember the authored spot — the
            // pickups build after every level's geometry (placeClock /
            // placeComboOrb), which tags them back to this component
            const spot = { x: c.p[0], y: c.p[1], z: c.p[2], idx: i };
            if (c.t === "clock") this.clockSpot = spot;
            else this.orbSpot = spot;
          } else if (c.t === "zone") {
            // travel zone: a region that turns the course sideways (E/W) or
            // runs it straight AT the camera (N). Invisible in play; the
            // editor reveals a tinted slab ghost with a direction arrow.
            const s = c.s ?? [14, 1, 10];
            (c.laneTurn ? this.laneTurns : this.zones).push({
              xMin: c.p[0] - s[0] / 2,
              xMax: c.p[0] + s[0] / 2,
              zMin: c.p[2] - s[2] / 2,
              zMax: c.p[2] + s[2] / 2,
              dir: c.dir ?? "E",
              ...(c.sideOn === true && (c.dir ?? "E") !== "N" && c.dir !== "S" ? { line: true } : {}),
            });
            const ghost = new THREE.Mesh(
              new THREE.BoxGeometry(s[0], 0.3, s[2]),
              new THREE.MeshBasicMaterial({
                color: c.dir === "N" ? 0xffb060 : 0x9a6cff,
                transparent: true,
                opacity: 0.2,
                depthWrite: false,
              }),
            );
            ghost.position.set(c.p[0], c.p[1] + 0.3, c.p[2]);
            ghost.visible = false;
            ghost.userData.editorGhost = true;
            this.root.add(ghost);
            const arrow = new THREE.Mesh(
              new THREE.ConeGeometry(0.9, 2.6, 5),
              new THREE.MeshBasicMaterial({
                color: c.dir === "N" ? 0xffb060 : 0x9a6cff,
                transparent: true,
                opacity: 0.65,
                depthWrite: false,
              }),
            );
            arrow.position.set(c.p[0], c.p[1] + 1.4, c.p[2]);
            arrow.rotation.z =
              c.dir === "E" ? -Math.PI / 2 : c.dir === "W" ? Math.PI / 2 : 0;
            if (c.dir === "N") arrow.rotation.x = Math.PI / 2; // points at the lens
            if (c.dir === "S") arrow.rotation.x = -Math.PI / 2; // points down-course
            arrow.visible = false;
            arrow.userData.editorGhost = true;
            this.root.add(arrow);
          } else if (c.t === "crumble") {
            const s = c.s ?? [3, 1, 3];
            const col = c.color ? new THREE.Color(c.color).getHex() : undefined;
            this.crumblePad(
              c.p[0],
              c.p[1],
              c.p[2],
              s[0],
              s[2],
              c.shake ?? FALL_AWAY_SURFACE.delay,
              col,
              c.yaw ?? 0,
              c.tex ?? "wood",
              c.speed ?? FALL_AWAY_SURFACE.acceleration,
              c.emissive,
              s[1],
            );
            this.applyAuthoredMovingSurface(this.crumbles[this.crumbles.length-1].mesh,c);
            if(c.dkind==="citydeck")this.dressCityMovingDeck(this.crumbles[this.crumbles.length-1].mesh,c,s[1]);
            if(!c.slip&&c.dkind!=='citydeck'&&c.dkind!=='trialsv2plank'&&(!c.tex||['wood','plank','coast-timber','bridge-timber'].includes(c.tex)))dressCarlisleTimberDeck(this.crumbles[this.crumbles.length-1].mesh,c,true);
          } else if (c.t === "crate") {
            const gids = gameplayGroupChainOf(c, data);
            // sharing a group with a '!' switch ghosts the crate until the
            // switch fires (switches themselves stay solid)
            const wiredToBang =
              c.kind !== "bang" &&
              c.kind !== "nitrobang" &&
              gids.some((id) => bangGroups.has(id));
            this.crate(
              c.p[0],
              c.p[1],
              c.p[2],
              c.kind === "wood" ? undefined : c.kind,
              {
                outline: c.outline || wiredToBang,
                groupIds: gids,
                concealed: c.kind === "nitro" && c.invisible === true,
                currentLayout: data.crateLayoutRevision === 1,
                noAuto: true, // the data already carries the fruit crate
                strapped: c.strapped && (c.kind ?? 'wood') === 'wood',
              },
            );
            if (c.drift && !EDITOR_BUILD) this.crates[this.crates.length - 1].drift = c.drift;
            if(c.dkind==='bw-steel-block'&&c.kind==='metal'){
              const crate=this.crates[this.crates.length-1];
              (this.blockworksAssets??=new BlockworksAssetKit(this.root,!EDITOR_BUILD,this.standingWaterClock)).bindNative(c,crate.mesh,()=>crate.alive&&!crate.pending,crate.ghostMat);
            }
            if(c.dkind==='bw-steel-switch'&&c.kind==='bang'){
              const crate=this.crates[this.crates.length-1],kit=this.blockworksAssets??=new BlockworksAssetKit(this.root,!EDITOR_BUILD,this.standingWaterClock);
              kit.bindNative(c,crate.mesh,()=>crate.alive&&!crate.pending&&!crate.bangUsed);
              kit.bindNative({...c,dkind:'bw-steel-block'},crate.mesh,()=>crate.alive&&!crate.pending&&!!crate.bangUsed);
            }
          } else if (c.t === "outline") {
            // LEGACY saves: build as a wood crate in the outline state
            this.crate(c.p[0], c.p[1], c.p[2], undefined, {
              outline: true,
              groupIds: gameplayGroupChainOf(c, data),
            });
          } else if (c.t === "checkpoint") {
            this.checkpoint(c.p[1], c.p[2], c.p[0], data.crateLayoutRevision === 1);
            this.checkpoints[this.checkpoints.length - 1].boards = c.boards === true;
          } else if (c.t === "enemy") {
            if (c.kookRole !== undefined) return; // Also reject retired actors in direct source fixtures.
            const foe = RENAMED_FOES.get(c.foe ?? '') ?? c.foe ?? "grunt";
            if (REMOVED_FOES.includes(foe)) return;
            const r = c.range ?? ENEMY_ROSTER[foe].range;
            const quarter = enemyQuarter(c.yaw);
            const options: EnemyOptions = {
              attackSign: isDirectionalEnemy(foe) && quarter >= 2 ? -1 : 1,
              terrainSupports: c.terrainSupports, aloft: c.aloft, omni:c.omni,
              windup: c.windup, recovery: c.recovery, wake: c.wake, phase: c.phase, cycle: c.cycle, carry: c.carry,
            };
            if (quarter % 2) {
              this.enemy(
                c.p[2] - r,
                c.p[2] + r,
                c.p[1],
                c.p[0],
                c.speed ?? ENEMY_ROSTER[foe].speed,
                "z",
                foe,
                options,
              );
            } else {
              this.enemy(
                c.p[0] - r,
                c.p[0] + r,
                c.p[1],
                c.p[2],
                c.speed ?? ENEMY_ROSTER[foe].speed,
                "x",
                foe,
                options,
              );
            }
          } else if (c.t === "grindosaurus") {
            this.buildGrindosaurus(c);
          } else if (c.t === "mover") {
            const s = c.s ?? [6, 0.8, 6];
            this.mover(
              c.p[0],
              c.p[1],
              c.p[2],
              s[0],
              s[2],
              c.axis ?? "x",
              c.amp ?? 4,
              c.speed ?? 0.6,
              c.phase ?? 0,
              !!c.lit,
              s[1],
              c.travelSign ?? 1,
            );
            const moving = this.movers[this.movers.length-1];
            if (c.pickupLift) moving.mesh.userData.pickupLift = true;
            moving.orbit = c.orbit; moving.spin = c.spin;
            moving.restYaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
            moving.mesh.rotation.y = moving.restYaw;
            if (c.orbit || c.spin) moving.carry = new THREE.Matrix4();
            if (c.bounce !== undefined) {
              this.configureTrampoline(moving.mesh, c);
              if (isCarlisleShipyard(data)) moving.mesh.userData.trampolineNetBounds = marineNetBounds(s[0], s[2]);
            }
            this.applyAuthoredMovingSurface(moving.mesh,c);
            if(c.dkind==="citydeck")this.dressCityMovingDeck(this.movers[this.movers.length-1].mesh,c,s[1]);
            if(!c.slip&&c.dkind!=='trialsv2plank'&&['coast-timber','creek-raft','bridge-timber','bridge-ice'].includes(c.tex??''))dressCarlisleTimberDeck(this.movers[this.movers.length-1].mesh,c,true);
          } else if (c.t === "firetiki") {
            const tiki = new TempleFireTiki(c, this.jungleStyle==='greybox');
            this.fireTikis.push(tiki); this.root.add(tiki.group);
            // A greybox tiki keeps its fire breath but has no burning crown.
            if(this.jungleStyle!=='greybox')this.torch(c.p[0], c.p[1]+2.85*(c.w??1), c.p[2], 0, 1.4*(c.w??1)).group.userData.tikiCrown=true;
          } else if (c.t === "torch") {
            const torch = this.torch(c.p[0], c.p[1], c.p[2], c.rise ?? 2.2, c.w ?? 1);
            if (c.cue) { torch.cue = { data: c.cue, trigger: new Trigger(c.cue.zone), cold: c.cold === true, time: -1 }; torch.group.userData.torchCue = c.cue; if (c.cold) torch.burn = torch.wantBurn = 0; }
          } else if (c.t === "phasepad") {
            const s = c.s ?? [5, 0.6, 5];
            this.phasePad(c.p[0], c.p[1], c.p[2], s[0], s[2],
              { cycle: c.cycle, phase: c.phase, beat: c.beat, beats: c.beats, amp: c.amp }, s[1]);
          } else if (c.t === "slotstep") {
            this.slotStep(c);
          } else if (c.t === "conveyor") {
            const s = c.s ?? [8, 0.5, 4];
            this.conveyor(
              c.p[0],
              c.p[1],
              c.p[2],
              s[0],
              s[1],
              s[2],
              c.axis === "z" ? "z" : "x",
              c.yaw ?? 0,
              c.speed ?? 4,
              c.color,
              c.chutes,
            );
          } else if (c.t === "stone" && c.cue && c.pts) {
            const route = c.pts as [number, number, number][], [x, y, z] = route[0], radius = c.radius ?? 4;
            this.stone(x, y, z, z, c.speed ?? 20, radius);
            const st = this.stones[this.stones.length - 1]; st.mesh.name = c.nm ?? 'set piece boulder';
            (this.hazardVisuals ??= new HazardVisuals(this.jungleStyle === 'greybox')).rollingBoulder(st.mesh, radius, data.boulderChase?.look);
            this.setPieces.addStone(st, route, c.speed ?? 20, c.cue);
          } else if (c.t === "stone") {
            const half = Math.abs(c.range ?? 20);
            if (c.axis === "x")
              this.stoneX(
                c.p[0] + half,
                c.p[0] - half,
                c.p[1],
                c.p[2],
                c.speed ?? 6,
                c.radius ?? 0.9,
              );
            else
              this.stone(
                c.p[0],
                c.p[1],
                c.p[2] + half,
                c.p[2] - half,
                c.speed ?? 6,
                c.radius ?? 0.9,
              );
            // Authored surface: `color`/`tex` repaint the boulder (a snowball, a painted barrel). Motion and contact are unchanged.
            if (c.color !== undefined || c.tex !== undefined) {
              const tint = c.color ?? "#a08a70", kind = c.tex ?? "dirt";
              this.stones[this.stones.length - 1].mesh.material = this.baseMat(`stone ${kind} ${tint}`, new THREE.Color(tint).getHex(), kind, 2, 2);
            }
          } else if (c.t === "crusher") {
            const s = c.s ?? [4, 3, 3];
            this.crusher(
              c.p[0],
              c.p[1],
              c.p[2],
              s[0],
              s[2],
              c.cycle ?? 3.2,
              c.phase ?? 0,
              s[1],
              undefined,
              c,
            );
          } else if (c.t === "ladder" || c.t === "ropeladder" || c.t === "rigging") {
            const ladder = new Ladder(c);
            this.ladders.push(ladder);
            this.root.add(ladder.root);
            if (!ladder.rope) {
              // A rigid frame stops a walker in depth. Use the existing
              // oriented wall solver at the back of the rails, clear of
              // the climbing line and of side-on traffic passing in front.
              const base = ladder.anchor.clone().addScaledVector(ladder.out, -.1);
              base.y -= ladder.len;
              const spine = [-1, 1].map(sign => base.clone().addScaledVector(ladder.right, sign * ladder.halfWidth));
              const bounds = new THREE.Box3().setFromPoints(spine).expandByScalar(.03);
              bounds.max.y = ladder.anchor.y;
              const path = this.makeWallPathRuntime(spine, .03, ladder.len, false);
              path.colliderOnly = true;
              this.wallPathByBox.set(bounds, path);
              this.unplantableWalls.add(bounds);
              this.walls.push(bounds);
            }
          } else if (c.t === "ropeswing") {
            this.ropeSwing(
              c.p[0],
              c.p[1],
              c.p[2],
              c.len ?? 6,
              c.amp ?? 0.85,
              c.speed ?? 0,
              c.phase ?? 0,
              c.yaw ?? 0,
              // `range` travels the anchor along `axis` on its own `cycle`
              c.range ? (c.axis ?? "x") : null,
              c.range ?? 0,
              c.cycle ?? 0.5,
              c.travelPhase ?? c.phase ?? 0,
              c.travelSign ?? 1,
            );
            if (c.dkind === "nightanchorrock") {
              const rope=this.ropeSwings[this.ropeSwings.length-1];
              this.nightworksRocks ??= new NightworksRocks();
              this.nightworksRocks.attach(rope.pivot,"nightanchorrock",[3.8,2.8,3],new THREE.Vector3(0,-.08,0));
            }
          } else if (c.t === "pendulum") {
            this.pendulum(
              c.p[0],
              c.p[1],
              c.p[2],
              c.len ?? 5,
              c.amp ?? 1.0,
              c.speed ?? 1.6,
              c.phase ?? 0,
              c.yaw ?? 0,
              c.tex==='coast-timber',
            );
          } else if (c.t === "wumpa") {
            if (this.skateCollectathon?.mode === 'tokens') this.skateCollectathon.add(this.root, c.p, c.nm ?? 'Park token');
            else this.pickup(c.p[0], c.p[1], c.p[2]);
          } else if (c.t === "camnode" && c.cameraView && c.s) {
            (c.cameraPresentationOnly?this.cameraPresentationViews:this.cameraViews).push({p:[...c.p],s:[...c.s],yaw:c.yaw??0,feather:c.radius??4,
              ...(c.cameraPosition ? {cameraPosition:[...c.cameraPosition] as [number,number,number]} : {}),
              ...(c.cameraTarget ? {cameraTarget:[...c.cameraTarget] as [number,number,number]} : {}),
              ...(c.cameraFov !== undefined ? {cameraFov:c.cameraFov} : {}),
              ...(c.cameraAspect !== undefined ? {cameraAspect:c.cameraAspect} : {}),
              ...(c.cameraFollowDistance !== undefined ? {cameraFollowDistance:c.cameraFollowDistance} : {}),
              ...(c.cameraFollowCourse ? { cameraFollowCourse: true } : {}),
              ...(c.cameraKeepDistance !== undefined ? {cameraKeepDistance:c.cameraKeepDistance} : {}),
              ...(c.cameraTelephoto ? {cameraTelephoto:true} : {}),
              ...(c.cameraEaseSteps ? {cameraEaseSteps:true} : {}),
              ...(c.cameraFollowTargetHeight !== undefined ? {cameraFollowTargetHeight:c.cameraFollowTargetHeight} : {}),
              ...(c.cameraFollowLead !== undefined ? {cameraFollowLead:c.cameraFollowLead} : {}),
              ...(c.cameraIntroDistance !== undefined ? {cameraIntroDistance:c.cameraIntroDistance} : {})});
            const marker=new THREE.Mesh(new THREE.BoxGeometry(...c.s),new THREE.MeshBasicMaterial({color:0x52d7ed,wireframe:true,transparent:true,opacity:.3}));
            marker.position.fromArray(c.p);marker.rotation.y=THREE.MathUtils.degToRad(c.yaw??0);
            marker.visible=false;marker.userData.editorGhost=true;this.root.add(marker);
          } else if (c.t === "camnode") {
            // camera-lane node: pure editor object — a floating diamond you
            // drag around; invisible (and non-physical) in play. lanePts is
            // built AFTER the loop so per-node corner radii can round the
            // whole path at once.
            laneRaw.push([c.p[0], c.p[2], c.radius ?? 0, c.p[1]]);
            if (data.downhill) laneWidths.push(c.w);
            laneVis.push(new THREE.Vector3(c.p[0], c.p[1], c.p[2]));
            const marker = new THREE.Mesh(
              new THREE.OctahedronGeometry(0.5, 0),
              new THREE.MeshBasicMaterial({
                color: 0xff5ad2,
                transparent: true,
                opacity: 0.85,
                depthWrite: false,
              }),
            );
            marker.position.set(c.p[0], c.p[1], c.p[2]);
            marker.visible = false;
            marker.userData.editorGhost = true;
            this.root.add(marker);
          } else if (c.t === "crystal") {
            if (data.crystalTrials && this.skateCollectathon)
              this.skateCollectathon.add(this.root, [c.p[0], c.p[1] + 1.3, c.p[2]], c.nm ?? 'Crystal', Level.crystalMesh(.7));
            else this.crystal(c.p[0], c.p[1], c.p[2]);
          } else if (c.t === "trampoline") {
            const pad = this.buildMechanicPad(c, 0xff8a2b, 0x4a1600);
            this.configureTrampoline(pad, c);
            if (isCarlisleShipyard(data)||isTribalTrampoline(c)) pad.userData.trampolineNetBounds = marineNetBounds(c.s?.[0] ?? 5, c.s?.[2] ?? 5);
          } else if (c.t === "speedpad") {
            const pad = this.buildMechanicPad(c, 0x2bdfff, 0x00334a);
            // Black and green chevrons that run the way the pad sends a rider (its local -Z), and a green glow.
            this.speedPadLook ??= new SpeedPadLook(texture => Level.finishTex(texture), Level.glowTexture());
            this.speedPadLook.dress(pad, c.s ?? [5, 0.45, 5]);
            pad.userData.speedPadSpeed = Math.max(0.1, c.speed ?? 48);
            pad.userData.speedPadHold = Math.max(0.05, c.cycle ?? 3.9);
            pad.userData.speedPadId = i + 1;
            pad.userData.speedPadBoards = c.boards === true;
            pad.userData.speedPadYaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
          } else if (c.t === "trickgate") {
            this.buildTrickGate(c);
          } else if (c.t === "trickrail") {
            this.buildTrickRail(c);
          } else if (c.t === "returnportal") {
            this.buildReturnPortal(c);
          } else if (c.t === "woodpath") {
            this.buildWoodPath(c);
          } else if (c.t === "wallpath") {
            this.buildBendyWall(c);
          } else if (c.t === "thorn") {
            const thorn = createProceduralThornCluster({
              size: c.s,
              color: c.color,
              seed: c.seed,
            });
            thorn.group.position.set(c.p[0], c.p[1], c.p[2]);
            thorn.group.rotation.y = THREE.MathUtils.degToRad(c.yaw ?? 0);
            this.thornClusters.push(thorn);
            this.root.add(thorn.group);
          } else if (c.t === "decor") {
            this.decorProp(c);
          } else if (c.t === "terrain") {
            this.buildTerrain(c);
          }
        });
      });
      this.bakeDecor(); // one mesh per shape per pass, when batching is on
      if (this.greenEcoVents.length && !this.greenEco) this.greenEco = new GreenEcoFire(this.root, this.greenEcoVents);
      // the lane itself: a ghost line with direction cones, editor-only and
      // unpickable (no editorIdx — the NODES are the editable things).
      // Corner radii round the STEERING path — the camera and controls sweep
      // through the bend instead of pivoting at the node.
      if (laneVis.length >= 2) {
        const laneRound = roundCorners(laneRaw, false);
        this.lanePts = laneRound.map(q => ({ x: q.x, y: q.y, z: q.z, w: laneWidths[q.i] }));
        this.measureLane();
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(
            laneRound.map((q) => new THREE.Vector3(q.x, q.y, q.z)),
          ),
          new THREE.LineBasicMaterial({ color: 0xff5ad2 }),
        );
        line.visible = false;
        line.userData.editorGhost = true;
        this.root.add(line);
        const up = new THREE.Vector3(0, 1, 0);
        for (let i = 0; i < laneVis.length - 1; i++) {
          const dir = laneVis[i + 1].clone().sub(laneVis[i]);
          if (dir.lengthSq() < 1e-4) continue;
          const cone = new THREE.Mesh(
            new THREE.ConeGeometry(0.32, 0.85, 6),
            new THREE.MeshBasicMaterial({
              color: 0xff8ae0,
              transparent: true,
              opacity: 0.8,
              depthWrite: false,
            }),
          );
          cone.position.copy(laneVis[i]).addScaledVector(dir, 0.5);
          cone.quaternion.setFromUnitVectors(up, dir.clone().normalize());
          cone.visible = false;
          cone.userData.editorGhost = true;
          this.root.add(cone);
        }
      }
    }
    if(this.minefields)for(const rail of this.rails){
      const id=data.components[rail.object.userData.editorIdx]?.minefieldTrap;
      if(id!==undefined)this.minefields.trappedRails.push({rail,id});
    }
    if (data.downhill?.traffic?.length && this.downhillRoad) {
      this.roadTraffic = new RoadTrafficView(this.downhillRoad, data.downhill.traffic, obstaclesOn(this.downhillRoad, data.components), (x, y, z) => {
        this.roadRay.ray.origin.set(x, y, z);
        return this.raycastGround(this.roadRay)[0]?.point.y ?? null;
      });
      this.root.add(this.roadTraffic.group);
    }
    if(data.kiteRoute?.setPieces?.length&&!EDITOR_BUILD){
      this.kiteSetPieces=new KiteSetPieces(this.root,data.kiteRoute.setPieces,
        object=>data.components[object.userData.editorIdx as number]?.grp,()=>!this.root.parent);
      this.kiteSetPieces.reset(this.kiteDistance);
    }
    if(data.boulderChase){
      const spec=data.boulderChase,start=spec.path[0],stones:Stone[]=[];
      for(let i=0;i<1+(spec.shelters?.length??0);i++){
        const own=spec.releases?.[i],radius=own?.radius??spec.radius;
        this.stone(start[0],start[1],start[2],start[2],spec.speed,radius);
        const st=this.stones[this.stones.length-1];st.mesh.name=`Rumblewater pursuit boulder ${i+1}`;stones.push(st);
        (this.hazardVisuals??=new HazardVisuals(this.jungleStyle==='greybox')).rollingBoulder(st.mesh,radius,own?.look??spec.look);
      }
      const course=new BoulderChase(spec,stones,this.spawnPos);
      if([spec.look,...(spec.releases??[]).map(release=>release?.look)].some(look=>look?.face==='skull'))this.skullShow=new SkullShow(this.root);
      this.chaseLightning=new BoulderLightning(!data.components.some(component=>component.t==='bolt'));this.root.add(this.chaseLightning.group);
      this.walls.push(...course.actors.map(a=>a.jamBox));
      const cradles=course.actors.map(a=>{
        const p=course.sample(a.start);
        return this.crumbles.find(c=>Math.hypot(c.base.x-p.x,c.base.z-p.z)<2&&Math.abs(c.base.y+((c.mesh.geometry as THREE.BoxGeometry).parameters?.height??1)/2-p.y-13)<1);
      });
      this.boulder={st:course.stone,active:false,falling:false,fallV:0,endZ:0,triggerZ:0,h0:0,hStep:1,heights:[0,0],course,cradles};
      this.chaseCam=true;
    }
    // Timed steps begin in their state for the clock, not all solid and
    // flipping on the first frame.
    this.syncPhasePads(false);
    this.updateSlotSteps(false);
  }

  strikeChaseLightning(at:THREE.Vector3):void {
    this.chaseLightning?.strike(at);sfx.play('tntBoom',.8,.65);
    puffs.burst('dustLandHeavy',at.x,at.y+.2,at.z,{strength:2,count:12,groundY:at.y,surface:'stone',tint:0xb8e7ff,ambient:true});
  }

  dispose(preserveResourcesFrom?: Level): void {
    this.ropeBridges.dispose();
    this.verticalLoopView?.dispose();this.verticalLoopView=null;
    this.pickupVisualBatch?.dispose();this.pickupVisualBatch=null;
    this.crateShellBatchWanted=false;this.crateShellBatch?.dispose();this.crateShellBatch=null;
    this.plainBlockBatch?.dispose();this.plainBlockBatch=null;
    this.chaseLightning?.dispose();this.chaseLightning=undefined;
    for (const tiki of this.fireTikis) tiki.dispose();
    this.clockVisual?.dispose();
    this.clockVisual = null;
    this.meshSideCollisions.dispose();
    this.carlisleScenery.dispose();
    this.worldSurfaceBinding?.dispose();this.worldSurfaceBinding=null;
    this.breakableScenery.dispose();
    this.setPieces.dispose(); this.storm.dispose();
    for (const can of this.trashcans) can.stopSounds();
    this.trashcans.length = 0;
    this.boss?.dispose();
    this.boss = null; // the encounter frees its own world before the ordinary root traversal
    if(this.bonusPlatform)this.bonusPlatform.group.userData.bonusStoneDisposed=true;
    for (const crate of this.crates) {
      crate.art?.contents?.dispose();
      if (crate.woodCrate) disposeWoodCrate(crate.woodCrate);
      if (crate.explosiveBundle) disposeExplosiveBundle(crate.explosiveBundle);
    }
    this.nightworksRocks?.dispose();
    this.nightworksRocks = null;
    this.cityAssets?.dispose();this.cityAssets=null;this.cityCutawayObjects.length=0;
    for(const bridge of this.carlisleBridgeVisuals)bridge.dispose();this.carlisleBridgeVisuals.length=0;
    this.nightworksBackdrop?.dispose();this.nightworksBackdrop=undefined;
    this.nightworksPlume?.dispose();this.nightworksPlume=undefined;
    this.nightworksLighting?.dispose();this.nightworksLighting=undefined;
    this.motuBeach?.dispose();this.motuBeach=undefined;
    this.greenEco?.dispose();this.greenEco=null;this.greenEcoVents.length=0;
    this.heightFog?.dispose();this.heightFog=undefined;
    this.rainWeather?.dispose();this.rainWeather=undefined;
    this.hollowwakeTunnels?.dispose();this.hollowwakeTunnels=null;
    this.jungleAssets?.dispose();
    this.jungleAssets = null;
    this.carlisleCones?.dispose();this.carlisleCones=null;
    this.roadTraffic?.dispose(); this.roadTraffic = null;
    this.carlisleShipyard?.dispose();this.carlisleShipyard=null;
    this.shopifyPark?.dispose();this.shopifyPark=null;
    this.shopifySet?.dispose();this.shopifySet=null;
    this.toonPark?.dispose();this.toonPark=null;
    this.tribalTrampolines?.dispose();this.tribalTrampolines=null;
    this.ropeTrampolines?.dispose();this.ropeTrampolines=null;
    this.shopifyTrampolines?.dispose();this.shopifyTrampolines=null;
    this.ancientMechanisms?.dispose();this.ancientMechanisms=null;
    this.hazardVisuals?.dispose();this.hazardVisuals=null;
    this.foleyWater.length=0;
    this.lethalWater.length=0;this.swimmingPools.length=0;this.tides.length=0;
    this.jungleStreamReflections?.dispose();this.jungleStreamReflections=null;
    this.jungleStreamSkyReflection?.clear();this.jungleStreamSkyReflection=null;
    this.custardFinale?.dispose();this.custardFinale=undefined;
    this.campaignWorldMap?.dispose();
    this.campaignWorldMap = null;
    this.tropicalPlants?.dispose();
    this.tropicalPlants = null;
    for (const crate of this.crates) crate.art?.fuseFX?.sparks.dispose();
    this.crateEffects.dispose();
    this.discardedBoards.dispose(); // remove borrowed board resources before the level traversal
    this.clearProjectiles();
    for (const enemy of this.enemies) { enemy.signal?.dispose(); enemy.visual.dispose(); }
    for (const saur of this.grindosauri) saur.visual.dispose();
    this.blockworksSurfaces?.dispose();this.blockworksSurfaces=null;
    this.blockworksAssets?.dispose();this.blockworksAssets=null;
    this.blockworksMattes?.dispose();this.blockworksMattes=null;
    this.lostBoard = null;
    this.emberCourt?.dispose();this.emberCourt=null;
    this.torchFire?.dispose();this.torchFire=null;
    const preservedGeometry = new Set<THREE.BufferGeometry>();
    const preservedMaterials = new Set<THREE.Material>();
    const preservedTextures = new Set<THREE.Texture>();
    if (preserveResourcesFrom) {
      const preserveMaterial=(material:THREE.Material):void=>{
        preservedMaterials.add(material);
        const grass=material.userData.jungleGrassTexture as THREE.Texture|undefined;
        if(grass?.isTexture)preservedTextures.add(grass);
        for(const value of Object.values(material)){
          const texture=value as THREE.Texture|null;
          if(texture?.isTexture)preservedTextures.add(texture);
        }
      };
      preserveResourcesFrom.root.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.geometry) preservedGeometry.add(mesh.geometry);
        const materials = Array.isArray(mesh.material)
          ? mesh.material
          : mesh.material
            ? [mesh.material]
            : [];
        materials.forEach(preserveMaterial);
      });
      for(const pad of preserveResourcesFrom.phasePads){preserveMaterial(pad.litMat);preserveMaterial(pad.ghostMat);preserveMaterial(pad.outlineMat);}
    }
    if (this.water) {
      this.root.remove(this.water.group);
      this.water.dispose();
      this.water = null;
    }
    if (this.beachfrontReferenceDispose) {
      this.beachfrontReferenceDispose();
      this.beachfrontReferenceDispose = null;
    }
    if (this.islandShoreFoam) {
      this.root.remove(this.islandShoreFoam.group);
      this.islandShoreFoam.dispose();
      this.islandShoreFoam = null;
      this.capturedShoreFoam = null;
    }
    for (const sand of this.customUnitySand) {
      this.root.remove(sand.mesh);
      if (!preservedGeometry.has(sand.mesh.geometry)) sand.mesh.geometry.dispose();
      if (!preservedMaterials.has(sand.owner.material)) sand.owner.dispose();
    }
    this.customUnitySand.length = 0;
    // Preserved trees now belong to the successor; skipping disposal without
    // transferring ownership strands them after the original Level is gone.
    if (preserveResourcesFrom)
      for (const geometry of this.acceleratedGroundGeometries)
        if (preservedGeometry.has(geometry))
          preserveResourcesFrom.acceleratedGroundGeometries.add(geometry);
    disposeGroundAcceleration(
      this.acceleratedGroundGeometries,
      preservedGeometry,
    );
    this.acceleratedGroundGeometries.clear();
    // Anything flagged `shared` is a process-wide singleton that outlives this
    // level, including the milk shapes/material also used by the player's
    // collection pool. Freeing those here would invalidate live pickups.
    const disposedTextures = new Set<THREE.Texture>();
    const disposedMaterials = new Set<THREE.Material>();
    const disposeMat = (x: THREE.Material): void => {
      if (x.userData.shared || preservedMaterials.has(x) || disposedMaterials.has(x)) return;
      disposedMaterials.add(x);
      // Standard/physical shoreline materials own more than `map` (normal,
      // AO, roughness). Dispose every direct texture slot once; water shader
      // uniforms and render targets are owned by its explicit dispose above.
      for (const value of Object.values(x)) {
        const texture = value as THREE.Texture | null;
        if (
          !texture?.isTexture ||
          texture.userData.shared ||
          preservedTextures.has(texture) ||
          disposedTextures.has(texture)
        )
          continue;
        disposedTextures.add(texture);
        texture.userData.disposed = true;
        texture.dispose();
      }
      x.dispose();
    };
    this.replacedSurfaceMaterials.forEach(disposeMat);
    this.replacedSurfaceMaterials.length = 0;
    for (const ladder of this.ladders) ladder.dispose();
    // Both states own programs once prepared or used, even when only one is
    // attached to the scene. The shared disposal set prevents double release.
    for(const pad of this.phasePads){disposeMat(pad.litMat);disposeMat(pad.ghostMat);disposeMat(pad.outlineMat);pad.outline.geometry.dispose();}
    this.root.traverse((o) => {
      if((o as THREE.Mesh).isMesh)disposeCarlisleTimberDeck(o as THREE.Mesh);
    });
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.userData.woodPathMeshFamily && (m as THREE.InstancedMesh).isInstancedMesh)
        (m as THREE.InstancedMesh).dispose();
      if (
        m.geometry &&
        !(o as THREE.Sprite).isSprite &&
        !m.geometry.userData.shared &&
        !preservedGeometry.has(m.geometry)
      )
        m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach(disposeMat);
      else if (mat) disposeMat(mat);
    });
    // Environment owners were removed before generic traversal; styled meshes
    // may already have released these same maps through their texture slots.
    // A retained successor keeps them alive and releases them on its own turn.
    // Shader-only maps (notably the trail grass blend) have no material.map
    // slot. Include the level's caches, including textures on removed props.
    for (const texture of new Set([...this.ownedUnitySandTextures,...this.surfTexCache.values(),...this.decorTexCache.values(),...this.trickGateTexCache.values()])) {
      if (preservedTextures.has(texture) || disposedTextures.has(texture) || texture.userData.shared) continue;
      disposedTextures.add(texture);
      texture.userData.disposed = true;
      texture.dispose();
    }
    this.ownedUnitySandTextures.clear();
    this.surfTexCache.clear();this.decorTexCache.clear();this.trickGateTexCache.clear();
    this.sharedUnitySandMaps = null;
    this.meshSandMaterials.clear();
    this.scene.remove(this.root);
  }

  get totalCrates(): number {
    // THE GEM TALLY: every box you can actually clear off the level.
    //
    // Explosives are in it. A nitro or a TNT is a box you have to deal with —
    // detonating one is clearing it, exactly as it is in Crash — so leaving
    // them out meant a level could read 48/48 with live nitros still standing.
    // Checkpoint crates are in it for the same reason: banking one is what
    // breaks it, and it stays broken.
    //
    // Still out: the two '!' switches and the metal arrow crate, because they
    // genuinely never break — counting them would put the gem out of reach.
    // Run modes strip the checkpoints out of the level, so they leave the
    // tally too or the gem could never be earned in a trial. A boss fight's
    // checkpoints are its rounds' starts, banked by the encounter and never
    // broken, so they stay out of it as well.
    const boxes = this.crates.filter(
      (c) => !c.bang && !c.nitroBang && !c.metalBounce && (!c.metal || c.strapped),
    ).length;
    return boxes + (this.runMode ? 0 : (this.boss ? 0 : this.checkpoints.length) + this.bonusCrateTotal);
  }

  get nitroClearDiagnostics(): {
    nitros: number;
    switches: number;
    generated: number;
    gateDistance: number | null;
  } {
    const switches = this.crates.filter((crate) => crate.nitroBang);
    const generated = switches.filter((crate) => crate.systemicEndNitroBang);
    const gate = this.gateSpec;
    return {
      nitros: this.crates.filter((crate) => crate.nitro).length,
      switches: switches.length,
      generated: generated.length,
      gateDistance:
        gate && generated[0]
          ? Math.hypot(
              generated[0].mesh.position.x - gate.x,
              generated[0].mesh.position.z - gate.z,
            )
          : null,
    };
  }

  setActive(active: boolean): void {
    if (active) {
      if (this.root.parent !== this.scene) this.scene.add(this.root);
      this.root.visible = true;
      return;
    }
    // Bonus rooms retain the parent Level object for exact checkpoint/crate
    // restoration, but a merely invisible group is still walked by the scene
    // matrix pass. Detach it and release recreatable ocean render targets.
    this.root.visible = false;
    this.scene.remove(this.root);
    // A suspended rooftop still owns shared crate/pickup shader uniforms.
    // Release its haze before a ground-level bonus borrows those materials.
    this.heightFog?.disable();
    this.water?.setQuality("lite");
  }

  campaignPortalAt(position: THREE.Vector3): string | null {
    for (const portal of this.campaignPortals) {
      this.syncCampaignPortalTransform(portal);
      const localPoint = this.campaignPortalPoint
        .copy(position)
        .applyMatrix4(portal.inverseWorldMatrix);
      if (portal.localBox.containsPoint(localPoint)) return portal.targetId;
    }
    return null;
  }

  get isCampaignMap(): boolean {
    return this.campaignWorldMap !== null;
  }

  get titleIsland() { return this.campaignWorldMap?.titleIsland; }

  campaignMapHas(progressKey: string): boolean {
    return this.campaignWorldMap?.has(progressKey) ?? false;
  }

  campaignMapPose(progressKey: string): CampaignMapPose | null {
    return this.campaignWorldMap?.pose(progressKey) ?? null;
  }

  campaignMapTravel(
    fromProgressKey: string,
    toProgressKey: string,
    progress: number,
  ): CampaignMapTravelSample | null {
    return this.campaignWorldMap?.route(
      fromProgressKey,
      toProgressKey,
      progress,
    ) ?? null;
  }

  campaignMapIslandCentre(key:string):THREE.Vector3|null {
    return this.campaignWorldMap?.islandCentre(key)??null;
  }

  campaignMapNeighbor(
    progressKey: string,
    screenX: number,
    screenY: number,
    unlockedAt: (key: string) => boolean,
  ): string | null {
    return this.campaignWorldMap?.neighbor(
      progressKey,
      screenX,
      screenY,
      unlockedAt,
    ) ?? null;
  }

  setCampaignMapProgress(
    selectedKey: string,
    progressAt: (levelId: string) => CampaignLevelProgress | null,
    unlockedAt: (key: string) => boolean,
  ): void {
    this.campaignWorldMap?.sync(selectedKey, progressAt, unlockedAt);
  }

  revealCampaignMapNodes(progressKeys: readonly string[]): void {
    this.campaignWorldMap?.reveal(progressKeys);
  }

  campaignPortalReturnPose(progressKey: string): CampaignPortalReturnPose | null {
    const mapPose = this.campaignWorldMap?.pose(progressKey);
    if (mapPose) return mapPose;
    const portal = this.campaignPortals.find(
      (candidate) => candidate.progressKey === progressKey,
    );
    if (!portal) return null;
    this.syncCampaignPortalTransform(portal);
    const heading = new THREE.Vector3(0, 0, 1)
      .transformDirection(portal.worldMatrix);
    // Gameplay gate roots are Y-up/yaw-only; decorative pitch belongs on a
    // child mesh. Flatten defensively so authored facing never tilts movement.
    heading.y = 0;
    if (heading.lengthSq() < 1e-8) heading.set(0, 0, 1);
    else heading.normalize();
    const worldBodyRadius =
      Math.abs(heading.x) * CONST.playerHalf.x +
      Math.abs(heading.z) * CONST.playerHalf.z;
    const worldOrigin = new THREE.Vector3().applyMatrix4(portal.worldMatrix);
    const worldForward = new THREE.Vector3(0, 0, 1)
      .applyMatrix4(portal.worldMatrix);
    const forwardScale = Math.max(1e-6, worldOrigin.distanceTo(worldForward));
    const returnDistance =
      portal.returnObstacleFront + (worldBodyRadius + 0.15) / forwardScale;
    const position = new THREE.Vector3(0, 0.1, returnDistance)
      .applyMatrix4(portal.worldMatrix);

    // Seat the return pose on whatever real hub support lives beneath this
    // gate. Today this is the gallery floor; future raised/repositioned portals
    // do not need to duplicate their floor height in the campaign table.
    const ray = this.campaignPortalSupportRay;
    ray.set(
      this.campaignPortalWorld.set(position.x, position.y + 40, position.z),
      CAMPAIGN_PORTAL_RETURN_DOWN,
    );
    ray.near = 0;
    ray.far = 80;
    const support = ray.intersectObjects(this.groundMeshes, false)[0];
    if (support) position.y = support.point.y + 0.1;

    return {
      position,
      heading,
    };
  }

  setCampaignPortalProgress(
    progressAt: (levelId: string) => {
      crystal: boolean;
      boxGem: boolean;
      comboGem: boolean;
      timeRelic: boolean;
    } | null,
  ): void {
    if (this.campaignWorldMap) {
      this.campaignWorldMap.sync(
        CAMPAIGN_START_LEVEL_KEY,
        (levelId) => {
          const progress = progressAt(levelId);
          return progress ? { cleared: false, ...progress } : null;
        },
        (key) => key === CAMPAIGN_START_LEVEL_KEY,
      );
      return;
    }
    const meshes = this.campaignPortalAwardMeshes;
    if (!meshes) return;
    const counts = { crystal: 0, boxGem: 0, comboGem: 0, timeRelic: 0 };
    for (const portal of this.campaignPortals) {
      const progress = progressAt(portal.targetId);
      const matrices = this.campaignPortalAwardMatrices.get(portal.targetId);
      if (!progress || !matrices) continue;
      for (const kind of Object.keys(counts) as (keyof typeof counts)[]) {
        if (!progress[kind]) continue;
        meshes[kind].setMatrixAt(counts[kind]++, matrices[kind]);
      }
    }
    for (const kind of Object.keys(counts) as (keyof typeof counts)[]) {
      const mesh = meshes[kind];
      mesh.count = counts[kind];
      mesh.visible = counts[kind] > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }

  bonusPlatformAt(position: THREE.Vector3): boolean {
    const platform = this.bonusPlatform;
    return !this.timeTrial && !!platform && platform.group.visible && !platform.locked && platform.box.containsPoint(position)
      && Math.hypot(position.x-platform.group.position.x,position.z-platform.group.position.z)<=BONUS_LANDING_RADIUS;
  }

  consumeBonusLanding(position:THREE.Vector3,state:{enabled:boolean;grounded:boolean;jump:boolean;rising:boolean}):boolean {
    const platform=this.bonusPlatform;if(!platform)return false;
    if(this.kiteDocksBonus){
      const enter=this.kiteBonusEntry&&state.enabled&&!this.timeTrial&&!platform.locked&&platform.group.visible;
      this.kiteBonusEntry=false;return enter;
    }
    return platform.entry.step({...state,enabled:state.enabled&&!this.timeTrial&&!platform.locked&&platform.group.visible,
      near:Math.hypot(position.x-platform.group.position.x,position.z-platform.group.position.z)<7,
      landing:{x:position.x-platform.group.position.x,z:position.z-platform.group.position.z,height:position.y-platform.group.position.y-BONUS_PLATFORM_HEIGHT},
      onTop:this.bonusPlatformAt(position)});
  }

  cancelBonusEntry():void {this.bonusPlatform?.entry.reset();this.kiteBonusEntry=false;}

  get kiteBonusPad():KiteBonusFrame|null {
    const p=this.bonusPlatform;
    return this.kiteDocksBonus&&p&&!p.locked&&!this.timeTrial&&p.group.visible?kiteBonusFrame(p.group):null;
  }
  catchKiteBonus(previous:THREE.Vector3,position:THREE.Vector3):KiteBonusFrame|null {
    const pad=this.kiteBonusPad,p=this.bonusPlatform;if(!pad||!p)return null;
    if(previous.z<pad.body.z||position.z>pad.body.z)return null;
    const t=(previous.z-pad.body.z)/Math.max(.0001,previous.z-position.z);
    const x=THREE.MathUtils.lerp(previous.x,position.x,t),y=THREE.MathUtils.lerp(previous.y,position.y,t);
    return Math.abs(x-pad.center.x)<1.5&&y>=p.basePoint.y-.3&&y<=p.basePoint.y+2.1?pad:null;
  }
  armKiteBonusEntry():void {if(this.kiteBonusPad)this.kiteBonusEntry=true;}

  /** Steep circular sides block running without adding square invisible corners. */
  resolveBonusPlatformContact(previous:THREE.Vector3,position:THREE.Vector3,half:{x:number;y:number;z:number},normal:THREE.Vector3):boolean {
    const p=this.bonusPlatform;if(!p||this.timeTrial||!p.group.visible)return false;
    if(this.kiteDocksBonus)return false; // automatic front contact is owned by the dock
    const center=p.group.position,top=center.y+BONUS_PLATFORM_HEIGHT;
    if(position.y>=top-.025||position.y+half.y*2<center.y)return false;
    let dx=position.x-center.x,dz=position.z-center.z,d=Math.hypot(dx,dz);
    const radius=BONUS_PLATFORM_RADIUS+Math.max(half.x,half.z);
    if(d>=radius)return false;
    if(d<.0001){dx=previous.x-center.x;dz=previous.z-center.z;d=Math.hypot(dx,dz);if(d<.0001){dx=1;dz=0;d=1;}}
    normal.set(dx/d,0,dz/d);position.x=center.x+normal.x*(radius+.002);position.z=center.z+normal.z*(radius+.002);return true;
  }

  bonusReturnPoint(completed = true): THREE.Vector3 {
    // Forward-only kite travel needs a new approach after a failed bonus.
    // Align with the pad, with room to start the tow or steer around it again.
    if (!completed && this.kiteDocksBonus && this.bonusPlatform)
      return this.bonusPlatform.basePoint.clone().add(new THREE.Vector3(0, .1, 16));
    return this.bonusPlatform?.returnPoint.clone() ?? this.spawnPos.clone();
  }

  get bonusPlatformDiagnostics(): {
    x: number;
    y: number;
    z: number;
    laneFraction: number;
    topY: number;
    radius: number;
    modelReady: boolean;
    tilt: number;
  } | null {
    const platform = this.bonusPlatform;
    if (!platform) return null;
    return {
      x: platform.group.position.x,
      y: platform.group.position.y,
      z: platform.group.position.z,
      laneFraction: platform.laneFraction,
      topY: platform.group.position.y+BONUS_PLATFORM_HEIGHT,
      radius: BONUS_PLATFORM_RADIUS,
      modelReady:platform.group.userData.bonusStoneReady===true,
      tilt:platform.group.rotation.x,
    };
  }

  setBonusPlatformLocked(locked: boolean): void {
    this.bonusRoundCompleted = locked;
    const platform = this.bonusPlatform;
    if (!platform || platform.locked === locked) return;
    platform.locked = locked;
    this.kiteBonusEntry=false;
    platform.entry.reset();
    platform.setSpent(locked);
    platform.group.name = locked ? "bonus platform locked" : "bonus platform";
  }

  zoneAt(x: number, z: number): { dir: "E" | "W" | "N" | "S"; line?: boolean } | null {
    for (const zn of this.zones) {
      if (x >= zn.xMin && x <= zn.xMax && z >= zn.zMin && z <= zn.zMax)
        return zn;
    }
    return null;
  }

  // Cover the whole footprint with bounded scanline slabs. Rows stop at every
  // polygon vertex and subdivide steep diagonals, so thin branches survive
  // without giant false-positive boxes. pts are relative to cx/cz.
  private fillWallSlabs(
    pts: [number, number][],
    cx: number,
    cz: number,
    y0: number,
    h: number,
  ): void {
    if (pts.length < 3 || h <= 0) return;
    if (wallSlabWork(pts) > 2_000_000)
      throw new Error("Wall footprint exceeds the collision work limit");
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [, pz] of pts) {
      minZ = Math.min(minZ, pz);
      maxZ = Math.max(maxZ, pz);
    }
    if (maxZ <= minZ) return;
    const cuts = new Set(pts.map(point => point[1]));
    for (let z = minZ + WALL_SLAB_MAX_DEPTH; z < maxZ; z += WALL_SLAB_MAX_DEPTH) cuts.add(z);
    const rows = [...cuts].sort((a, b) => a - b);
    for (let row = 1; row < rows.length; row++) {
      const near = rows[row - 1], far = rows[row], z = (near + far) / 2;
      const edges: { near: number; far: number }[] = [];
      for (let k = 0, j = pts.length - 1; k < pts.length; j = k++) {
        const [xa, za] = pts[k];
        const [xb, zb] = pts[j];
        if (za > z !== zb > z) {
          const slope = (xb - xa) / (zb - za);
          edges.push({ near: xa + slope * (near - za), far: xa + slope * (far - za) });
        }
      }
      edges.sort((a, b) => a.near + a.far - b.near - b.far);
      const shift = edges.reduce((max, edge) => Math.max(max, Math.abs(edge.far - edge.near)), 0);
      const steps = Math.max(1, Math.ceil(shift / WALL_SLAB_MAX_SHIFT));
      for (let step = 0; step < steps; step++) {
        const t0 = step / steps, t1 = (step + 1) / steps;
        const z0 = near + (far - near) * t0, z1 = near + (far - near) * t1;
        for (let k = 0; k + 1 < edges.length; k += 2) {
          const left = edges[k], right = edges[k + 1];
          const minX = Math.min(THREE.MathUtils.lerp(left.near, left.far, t0), THREE.MathUtils.lerp(left.near, left.far, t1));
          const maxX = Math.max(THREE.MathUtils.lerp(right.near, right.far, t0), THREE.MathUtils.lerp(right.near, right.far, t1));
          if (maxX <= minX) continue;
          this.walls.push(new THREE.Box3(
            new THREE.Vector3(cx + minX, y0, cz + z0),
            new THREE.Vector3(cx + maxX, y0 + h, cz + z1),
          ));
        }
      }
    }
  }

  // POLYGON death pits: the coarse Box3 lives in pitBoxes like any pit; the
  // actual shape is tested here. Returns true when the box HAS a polygon and
  // the point falls outside it — the kill should be skipped.
  private pitPolyByBox = new Map<
    THREE.Box3,
    { cx: number; cz: number; pts: [number, number][] }
  >();
  pitMissesPoly(box: THREE.Box3, x: number, z: number): boolean {
    const poly = this.pitPolyByBox.get(box);
    if (!poly) return false;
    return !pointInPoly(x - poly.cx, z - poly.cz, poly.pts);
  }

  // Unity's OceanEdge_Invisible is one swept vertical MeshCollider, not a
  // picket fence of axis-aligned boxes. The browser player is an AABB, so the
  // equivalent narrow phase sweeps the player capsule prev->current against
  // every oriented span and resolves along the true curve normal. Grazes
  // slide around the beach instead of catching on cardinal seams, while a
  // fast frame cannot tunnel through.
  private coastBoundary: ContinuousCoastBoundary | null = null;
  private customCoastBoundaries: ContinuousCoastBoundary[] = [];

  private buildTumbleZone(c: CustomComponent): void {
    const size = c.s ?? [6, 4, 6];
    if(c.checkpointTrip){
      const angle=THREE.MathUtils.degToRad(c.yaw??0);
      this.checkpointTrips.push({center:new THREE.Vector3(...c.p),forward:new THREE.Vector3(-Math.sin(angle),0,-Math.cos(angle)),width:size[0],minY:c.p[1]-size[1]/2,maxY:c.p[1]+size[1]/2});
    }else this.tumbleBoxes.push(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(...c.p),new THREE.Vector3(...size)));
    const ghost = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({
      color: 0xffb54b, transparent: true, opacity: 0.18, depthWrite: false,
    }));
    ghost.position.set(...c.p);
    ghost.visible = false;
    ghost.userData.editorGhost = true;
    this.root.add(ghost);
  }

  private buildCoastWall(c: CustomComponent): void {
    const points = roundCorners(c.pts ?? [[0, 0], [0, -12]], false);
    const segments: ContinuousCoastSegment[] = [];
    const width = c.w ?? 0.5;
    const height = c.rise ?? 12;
    const parts: { geo: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
    for (let index = 1; index < points.length; index++) {
      const a = points[index - 1];
      const b = points[index];
      const ax = c.p[0] + a.x, az = c.p[2] + a.z;
      const bx = c.p[0] + b.x, bz = c.p[2] + b.z;
      const dx = bx - ax, dz = bz - az;
      const length = Math.hypot(dx, dz);
      if (length < 1e-6) continue;
      const tx = dx / length, tz = dz / length;
      segments.push({ ax, az, bx, bz, dx, dz, tx, tz, length, lengthSq: length * length,
        minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz),
        fallbackNx: -tz, fallbackNz: tx });
      parts.push({ geo: new THREE.BoxGeometry(width, height, length),
        m: Level.trs((ax + bx) / 2, c.p[1] + height / 2, (az + bz) / 2, Math.atan2(dx, dz)) });
    }
    const ghost = new THREE.Mesh(Level.mergeGeos(parts), new THREE.MeshBasicMaterial({
      color: 0x64d8ff, transparent: true, opacity: 0.18, depthWrite: false,
    }));
    for (const part of parts) part.geo.dispose();
    ghost.visible = false;
    ghost.userData.editorGhost = true;
    this.root.add(ghost);
    this.customCoastBoundaries.push({ segments, halfThickness: width / 2,
      minY: c.p[1], maxY: c.p[1] + height });
  }

  private registerSourcePit(box: THREE.Box3): void {
    this.pitBoxes.push(box);
    const polygon = this.pitPolyByBox.get(box);
    const center = box.getCenter(new THREE.Vector3());
    this.capturedCollisionComponents.push({
      t: "pit", invisible: true,
      p: [polygon?.cx ?? center.x, box.max.y - 0.25, polygon?.cz ?? center.z],
      s: [box.max.x - box.min.x, 1, box.max.z - box.min.z],
      ...(polygon ? { pts: polygon.pts.map(([x, z]) => [x, z] as [number, number]) } : {}),
    });
  }

  /** Does anything here hold him with a hidden shore wall? */
  get hasShoreWalls(): boolean { return !!this.coastBoundary || this.customCoastBoundaries.length > 0; }

  resolveCoastBoundary(
    previous: THREE.Vector3,
    current: THREE.Vector3,
    halfX: number,
    halfY: number,
    halfZ: number,
  ): CoastBoundaryHit | null {
    let best: CoastBoundaryHit | null = null;
    let holding: ContinuousCoastBoundary | null = null;
    // The nearest correction any wall asks for on the way to `place`.
    const ask = (place: THREE.Vector3): CoastBoundaryHit | null => {
      let nearest: CoastBoundaryHit | null = null;
      let wall = holding;
      for (const boundary of [this.coastBoundary, ...this.customCoastBoundaries]) {
        if (!boundary || boundary === holding) continue;
        const hit = this.resolveOneCoastBoundary(boundary, previous, place, halfX, halfY, halfZ);
        if (hit && (!nearest || Math.hypot(hit.x - previous.x, hit.z - previous.z) < Math.hypot(nearest.x - previous.x, nearest.z - previous.z))) {
          nearest = hit;
          wall = boundary;
        }
      }
      holding = wall;
      return nearest;
    };
    // Every wall is solved on its own, so giving way to one may lead into the
    // next where two of them meet: ask the others about the corrected place.
    for (let pass = 0; pass < 5; pass++) {
      const hit = ask(best ? COAST_PLACE.set(best.x, current.y, best.z) : current);
      if (!hit) return best;
      best = best ? { ...hit, nx: best.nx, nz: best.nz, frontal: best.frontal || hit.frontal } : hit;
    }
    // Pressed into a corner, where no step suits them all: he stays.
    return best && { ...best, x: previous.x, z: previous.z };
  }

  /** Hanging from a ledge he is moved by his hands, not by the ordinary step: does this reach take him (further) into a hidden shore wall? Along one that runs beside the ledge he may go. */
  coastBoundaryCloses(from: THREE.Vector3, to: THREE.Vector3, halfX: number, halfY: number, halfZ: number): boolean {
    return [this.coastBoundary, ...this.customCoastBoundaries].some(boundary => {
      if (!boundary || to.y > boundary.maxY || to.y + halfY * 2 < boundary.minY) return false;
      const distance = (place: THREE.Vector3) => Math.sqrt(boundary.segments.reduce((least, { ax, az, dx, dz, lengthSq }) => {
        const u = THREE.MathUtils.clamp(((place.x - ax) * dx + (place.z - az) * dz) / lengthSq, 0, 1);
        return Math.min(least, (place.x - ax - dx * u) ** 2 + (place.z - az - dz * u) ** 2);
      }, Infinity)), left = distance(to);
      return left < boundary.halfThickness + Math.max(halfX, halfZ) + 0.02 && left < distance(from) - Math.hypot(to.x - from.x, to.z - from.z) * 0.1;
    });
  }

  private resolveOneCoastBoundary(
    boundary: ContinuousCoastBoundary,
    previous: THREE.Vector3,
    current: THREE.Vector3,
    halfX: number,
    halfY: number,
    halfZ: number,
  ): CoastBoundaryHit | null {
    if (
      current.y > boundary.maxY ||
      current.y + halfY * 2 < boundary.minY
    )
      return null;

    // Unity casts its 0.5m-radius player capsule against the 0.25m half-width
    // mesh. In XZ that is exactly a moving point against segment capsules.
    const radius = boundary.halfThickness + Math.max(halfX, halfZ) + 0.02;
    const radiusSq = radius * radius;
    const originalMoveX = current.x - previous.x;
    const originalMoveZ = current.z - previous.z;
    const originalLength = Math.hypot(originalMoveX, originalMoveZ);

    const nearest = (x: number, z: number): {
      distance: number;
      nx: number;
      nz: number;
    } => {
      let bestDistanceSq = Infinity;
      let bestNx = 0;
      let bestNz = 0;
      for (const segment of boundary.segments) {
        const u = THREE.MathUtils.clamp(
          ((x - segment.ax) * segment.dx + (z - segment.az) * segment.dz) /
            segment.lengthSq,
          0,
          1,
        );
        const qx = segment.ax + segment.dx * u;
        const qz = segment.az + segment.dz * u;
        const rx = x - qx;
        const rz = z - qz;
        const distanceSq = rx * rx + rz * rz;
        if (distanceSq >= bestDistanceSq) continue;
        bestDistanceSq = distanceSq;
        if (distanceSq > 1e-12) {
          const inverse = 1 / Math.sqrt(distanceSq);
          bestNx = rx * inverse;
          bestNz = rz * inverse;
        } else {
          bestNx = segment.fallbackNx;
          bestNz = segment.fallbackNz;
        }
      }
      return {
        distance: Math.sqrt(bestDistanceSq),
        nx: bestNx,
        nz: bestNz,
      };
    };

    /** Does the way from one place to the other cross the middle of the wall? */
    const leadsThrough = (x0: number, z0: number, x1: number, z1: number): boolean =>
      boundary.segments.some(({ ax, az, bx, bz }) => {
        const side = (x: number, z: number) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
        const end = (x: number, z: number) => (x1 - x0) * (z - z0) - (z1 - z0) * (x - x0);
        return side(x0, z0) * side(x1, z1) < 0 && end(ax, az) * end(bx, bz) <= 0;
      });

    type SweepHit = {
      t: number;
      nx: number;
      nz: number;
      segmentIndex: number;
      feature: number;
    };
    const firstSweepHit = (
      startX: number,
      startZ: number,
      moveX: number,
      moveZ: number,
    ): SweepHit | null => {
      const moveSq = moveX * moveX + moveZ * moveZ;
      if (moveSq < 1e-12) return null;
      const sweepMinX = Math.min(startX, startX + moveX) - radius;
      const sweepMaxX = Math.max(startX, startX + moveX) + radius;
      const sweepMinZ = Math.min(startZ, startZ + moveZ) - radius;
      const sweepMaxZ = Math.max(startZ, startZ + moveZ) + radius;
      let best: SweepHit | null = null;
      const consider = (
        t: number,
        nx: number,
        nz: number,
        segmentIndex: number,
        feature: number,
      ): void => {
        if (t < -1e-7 || t > 1 + 1e-7) return;
        if (moveX * nx + moveZ * nz >= -1e-7) return;
        const clampedT = THREE.MathUtils.clamp(t, 0, 1);
        if (
          !best ||
          clampedT < best.t - 1e-7 ||
          (Math.abs(clampedT - best.t) <= 1e-7 &&
            (segmentIndex < best.segmentIndex ||
              (segmentIndex === best.segmentIndex && feature < best.feature)))
        )
          best = { t: clampedT, nx, nz, segmentIndex, feature };
      };

      for (let index = 0; index < boundary.segments.length; index++) {
        const segment = boundary.segments[index];
        if (
          sweepMaxX < segment.minX ||
          sweepMinX > segment.maxX ||
          sweepMaxZ < segment.minZ ||
          sweepMinZ > segment.maxZ
        )
          continue;

        // Both infinite offset faces, clipped back to the finite segment.
        const perpendicularX = -segment.tz;
        const perpendicularZ = segment.tx;
        for (let sign = -1; sign <= 1; sign += 2) {
          const nx = perpendicularX * sign;
          const nz = perpendicularZ * sign;
          const denominator = moveX * nx + moveZ * nz;
          if (denominator >= -1e-7) continue;
          const startDistance =
            (startX - segment.ax) * nx + (startZ - segment.az) * nz;
          const t = (radius - startDistance) / denominator;
          if (t < -1e-7 || t > 1 + 1e-7) continue;
          const hitX = startX + moveX * t - segment.ax;
          const hitZ = startZ + moveZ * t - segment.az;
          const along = hitX * segment.tx + hitZ * segment.tz;
          if (along < -1e-7 || along > segment.length + 1e-7) continue;
          consider(t, nx, nz, index, sign < 0 ? 0 : 1);
        }

        // Rounded endpoint features complete the segment capsule and remove
        // every crack at a spline joint or end-cap corner.
        for (let endpoint = 0; endpoint < 2; endpoint++) {
          const endpointX = endpoint === 0 ? segment.ax : segment.bx;
          const endpointZ = endpoint === 0 ? segment.az : segment.bz;
          const rx = startX - endpointX;
          const rz = startZ - endpointZ;
          const b = 2 * (rx * moveX + rz * moveZ);
          const c = rx * rx + rz * rz - radiusSq;
          const discriminant = b * b - 4 * moveSq * c;
          if (discriminant < 0) continue;
          const t = (-b - Math.sqrt(discriminant)) / (2 * moveSq);
          if (t < -1e-7 || t > 1 + 1e-7) continue;
          const normalX = startX + moveX * t - endpointX;
          const normalZ = startZ + moveZ * t - endpointZ;
          const normalLength = Math.hypot(normalX, normalZ);
          if (normalLength < 1e-7) continue;
          consider(
            t,
            normalX / normalLength,
            normalZ / normalLength,
            index,
            endpoint + 2,
          );
        }
      }
      return best;
    };

    let resolvedX = previous.x;
    let resolvedZ = previous.z;
    let remainingX = originalMoveX;
    let remainingZ = originalMoveZ;
    let hitNx = 0;
    let hitNz = 0;
    let frontal = false;
    let hit = false;

    // Match Unity's iterative wall solver: earliest time of impact, remove
    // only inward remainder, add a tiny separation, then continue tangentially.
    for (let pass = 0; pass < 3; pass++) {
      const startNearest = nearest(resolvedX, resolvedZ);
      if (startNearest.distance < radius - 1e-6) {
        const desiredX = resolvedX + remainingX;
        const desiredZ = resolvedZ + remainingZ;
        const desiredNearest = nearest(desiredX, desiredZ);
        if (leadsThrough(resolvedX, resolvedZ, desiredX, desiredZ)) {
          // An edge grind can end inside the wall. Whatever throws him off it,
          // he comes out on the side he was on.
          const inward = remainingX * startNearest.nx + remainingZ * startNearest.nz;
          const repair = Math.min(radius - startNearest.distance + 0.01, 0.5);
          resolvedX = desiredX + startNearest.nx * (repair - inward);
          resolvedZ = desiredZ + startNearest.nz * (repair - inward);
          hitNx = startNearest.nx;
          hitNz = startNearest.nz;
          hit = true;
          break;
        }
        if (desiredNearest.distance >= radius) {
          // An already-overlapping body may always leave the collider.
          resolvedX = desiredX;
          resolvedZ = desiredZ;
          remainingX = 0;
          remainingZ = 0;
          break;
        }
        const repair = Math.min(radius - desiredNearest.distance + 0.01, 0.5);
        resolvedX = desiredX + desiredNearest.nx * repair;
        resolvedZ = desiredZ + desiredNearest.nz * repair;
        remainingX = 0;
        remainingZ = 0;
        hitNx = desiredNearest.nx;
        hitNz = desiredNearest.nz;
        hit = true;
        break;
      }

      const sweep = firstSweepHit(resolvedX, resolvedZ, remainingX, remainingZ);
      if (!sweep) {
        resolvedX += remainingX;
        resolvedZ += remainingZ;
        remainingX = 0;
        remainingZ = 0;
        break;
      }

      const contactX = resolvedX + remainingX * sweep.t;
      const contactZ = resolvedZ + remainingZ * sweep.t;
      let restX = remainingX * (1 - sweep.t);
      let restZ = remainingZ * (1 - sweep.t);
      const inward = restX * sweep.nx + restZ * sweep.nz;
      if (inward < 0) {
        restX -= sweep.nx * inward;
        restZ -= sweep.nz * inward;
      }
      if (!hit) {
        hitNx = sweep.nx;
        hitNz = sweep.nz;
      }
      if (originalLength > 1e-7) {
        const approach = -(
          (originalMoveX / originalLength) * sweep.nx +
          (originalMoveZ / originalLength) * sweep.nz
        );
        frontal ||= approach > 0.6;
      }
      resolvedX = contactX + sweep.nx * 0.01;
      resolvedZ = contactZ + sweep.nz * 0.01;
      remainingX = restX;
      remainingZ = restZ;
      hit = true;
    }

    return hit
      ? { x: resolvedX, z: resolvedZ, nx: hitNx, nz: hitNz, frontal }
      : null;
  }

  // CAMERA LANE (Crash 3 camera rails): camnode components chain into a
  // polyline; the tangent of the nearest segment is the local "down-course"
  // direction the camera and the controls steer along.
  readonly cameraViews: CameraView[] = [];
  readonly cameraPresentationViews: CameraView[] = [];
  private lanePts: { x: number; y: number; z: number; w?: number }[] = [];
  get hasAuthoredOcean(): boolean { return this.capturedOceanSpec !== null; }
  get hasSwimmableWater(): boolean { return !!this.capturedOceanSpec?.swimBounds||this.swimmingPools.length>0; }
  /** Water swum like an authored pool, added after the level is built (a Shopify park's sea). Its surface is the
   * mesh, and `depth` how far below that the swimming reaches; the mesh stays the caller's to dispose. */
  addSwimmingWater(mesh: THREE.Mesh, depth: number): void {
    mesh.updateMatrixWorld(true);
    mesh.geometry.computeBoundingBox();
    this.swimmingPools.push({mesh, bounds: mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld), depth});
  }
  get swimmingWater(): Pick<CoastWater,'heightAt'>|null {return this.swimmingPools.length?this.poolWater:this.water;}

  /** Audio only. Feet on bridges and on the dry banks between triangles stay dry.
   * Build the same indirect acceleration as ground only for water we actually touch. */
  wetsFeet(x: number, y: number, z: number): boolean {
    const pool = this.swimmingSurfaceAt(x,z,y);
    if (pool !== null && pool >= y-.015 && pool < y+1.45) return true;
    for (const {mesh,bounds} of this.foleyWater) {
      if (x<bounds.min.x || x>bounds.max.x || z<bounds.min.z || z>bounds.max.z ||
          y>bounds.max.y+.015 || y<bounds.min.y-1.45) continue;
      if (!mesh.userData.foleyIndexed) {
        const index = accelerateGroundMeshes([mesh]);
        for(const geometry of index.ownedGeometries)this.acceleratedGroundGeometries.add(geometry);
        mesh.userData.foleyIndexed = true;
      }
      this.poolRay.ray.origin.set(x,y+1.45,z);
      this.poolRay.ray.direction.set(0,-1,0);
      this.poolRay.far=1.465;
      this.poolHits.length=0;
      this.poolRay.intersectObject(mesh,false,this.poolHits);
      if (this.poolHits.length) return true;
    }
    return false;
  }

  /** Explicit water triangles own their footprint and depth; oceans retain their bounds. */
  swimmingSurfaceAt(x: number, z: number, feetY=Infinity, volume?: {bottom:number; current?: THREE.Vector3}): number | null {
    // A deep plunge must stay inside the selected water volume, even if
    // an authored pool has no solid floor at its lower boundary.
    if (volume) { volume.bottom = -Infinity; volume.current = undefined; }
    let surface:number|null=null;
    for(const {mesh,bounds,depth,tide} of this.swimmingPools){
      if(x<bounds.min.x||x>bounds.max.x||z<bounds.min.z||z>bounds.max.z||feetY<bounds.min.y-depth-.5)continue;
      this.poolRay.ray.origin.set(x,bounds.max.y+1,z);this.poolRay.ray.direction.set(0,-1,0);
      this.poolRay.far=bounds.max.y-bounds.min.y+2;this.poolHits.length=0;
      this.poolRay.intersectObject(mesh,false,this.poolHits);
      const hit=this.poolHits[0];
      if(hit&&feetY>=hit.point.y-depth-.5&&(surface===null||hit.point.y>surface)){
        surface=hit.point.y;
        if (volume) { volume.bottom = surface - depth; volume.current = tide?.currentAt(x, z); }
      }
    }
    const b = this.capturedOceanSpec?.swimBounds;
    if(this.water&&b&&x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]){
      const ocean=this.water.heightAt(x,z);
      if(surface===null||ocean>surface){
        surface=ocean;
        if (volume) { volume.bottom = -Infinity; volume.current = undefined; }
      }
    }
    return surface;
  }

  water: CoastWater | null = null; // the coast's procedural sea (main drives its update with the camera)
  private beachfrontReferenceDispose: (() => void) | null = null;
  private islandShoreFoam: IslandShoreFoam | null = null;
  private capturedShoreFoam: IslandShoreFoamOval[] | null = null;
  private customUnitySand: Array<{
    mesh: THREE.Mesh;
    owner: UnitySandMaterialOwner;
  }> = [];
  get shoreFoamDiagnostics() {
    return this.islandShoreFoam?.diagnostics ?? null;
  }
  private noFogLevel = false; // coast: fog is stripped from everything but the sea
  // arc length to each lane point, so "how far along the course" is metres
  private laneArc: number[] = [];
  get laneActive(): boolean {
    return this.lanePts.length >= 2;
  }

  /** Rebuild the arc-length table. Called wherever lanePts is assigned. */
  private measureLane(): void {
    this.fallRecoveryCourse = undefined;
    this.railChoiceNavigation = null;
    this.laneArc = [0];
    for (let i = 1; i < this.lanePts.length; i++) {
      const a = this.lanePts[i - 1];
      const b = this.lanePts[i];
      this.laneArc.push(
        this.laneArc[i - 1] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z),
      );
    }
  }

  /**
   * Local "down-course" direction at a world position.
   *
   * Two things stop this handing back the wrong stretch of a course that
   * passes over itself, even with high clearance above the lower deck:
   *
   *  1. the search is in FULL 3D. A plan-view lookup cannot tell those two
   *     decks apart at all — they sit within 3m of each other in x/z.
   *  2. it prefers to stay WHERE IT WAS along the spine. 3D alone is enough
   *     while you are on the road, but a big air puts you far from every
   *     segment, and then the branch below can win on raw distance and point
   *     "forward" across the gap — turning the loop into a shortcut the game
   *     steers you into. `cursor` carries the last match's arc position; a
   *     candidate far from it has to be dramatically closer to take over, so
   *     the frame follows the road you are actually riding. Pass a cursor per
   *     player; omit it for one-off queries that have no history.
   */
  cameraDirAt(x:number,y:number,z:number,cursor?:LaneCursor):{x:number;z:number}|null {
    const base=this.laneDirAt(x,y,z,cursor);
    return this.cameraViews.length?cameraViewDirection(this.cameraViews,x,y,z,base??{x:0,z:-1}):base;
  }

  laneDirAt(
    x: number,
    y: number,
    z: number,
    cursor?: LaneCursor,
  ): { x: number; z: number } | null {
    // a travel ZONE is a deliberate LOCAL override of the camera spine:
    // inside its rectangle the zone owns the course frame (side-scroll /
    // run-at-camera), and the lane resumes where the zone ends
    if (this.zoneAt(x, z)) {
      // The lane is suspended here. Carrying its entry station through
      // a long side view biases the first free frame toward a bend the
      // rider has already passed. Reacquire by position on the way out.
      if (cursor && !this.railChoices) cursor.s = -1;
      return null;
    }
    if(this.railChoices){
      const at=cursor??{s:-1},point=new THREE.Vector3(x,y,z);
      this.railChoices.update(point,at);
      const direction=this.railChoices.tangent(at),length=Math.hypot(direction.x,direction.z)||1;
      return {x:direction.x/length,z:direction.z/length};
    }
    const pts = this.lanePts;
    if (pts.length < 2) return null;
    let best = Infinity;
    let bi = -1;
    let bt = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i].x;
      const az = pts[i].z;
      const ay = pts[i].y;
      const dx = pts[i + 1].x - ax;
      const dy = pts[i + 1].y - ay;
      const dz = pts[i + 1].z - az;
      const len2 = dx * dx + dy * dy + dz * dz;
      if (len2 < 1e-6) continue;
      let t = ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / len2;
      t = Math.max(0, Math.min(1, t));
      const px = ax + dx * t;
      const py = ay + dy * t;
      const pz = az + dz * t;
      let d2 =
        (x - px) * (x - px) + (y - py) * (y - py) + (z - pz) * (z - pz);
      // continuity: leaving the stretch you were on costs, and the cost grows
      // with the size of the leap. Sized against the measured geometry — the
      // loop's two decks are 26m apart and 188m apart along the spine, so the
      // near branch can never buy its way past this; a genuine relocation
      // (checkpoint respawn hundreds of metres on) still wins easily.
      if (cursor && cursor.s >= 0) {
        const at =
          this.laneArc[i] + t * (this.laneArc[i + 1] - this.laneArc[i]);
        const leap = Math.abs(at - cursor.s) - LANE_FREE_TRAVEL;
        if (leap > 0) d2 += leap * leap * LANE_LEAP_COST;
      }
      if (d2 < best) {
        best = d2;
        bi = i;
        bt = t;
      }
    }
    if (bi < 0) return null;
    if (cursor) cursor.s = this.laneArc[bi] + bt * (this.laneArc[bi + 1] - this.laneArc[bi]);
    // the heading itself is flattened to the ground plane — the camera yaws,
    // it does not pitch with the road
    const dirOf = (i: number): { x: number; z: number } | null => {
      if (i < 0 || i >= pts.length - 1) return null;
      const dx = pts[i + 1].x - pts[i].x;
      const dz = pts[i + 1].z - pts[i].z;
      const l = Math.hypot(dx, dz);
      return l > 1e-4 ? { x: dx / l, z: dz / l } : null;
    };
    const cur = dirOf(bi);
    if (!cur) return null;
    // Blend ACROSS the vertex rather than snapping to one segment. Two
    // segments meeting at a corner point in different directions, so taking
    // the nearest one alone makes the steering jump as you cross the joint —
    // fine when the chain is a dense sample of a curve, badly wrong on a
    // hand-drawn camnode chain with long spans. Weighting toward whichever
    // neighbour the closest point leans to makes the direction continuous
    // along the whole lane, at any node spacing.
    const lean = bt < 0.5 ? dirOf(bi - 1) : dirOf(bi + 1);
    const w = Math.abs(bt - 0.5);
    if (!lean) return cur;
    const rx = cur.x * (1 - w) + lean.x * w;
    const rz = cur.z * (1 - w) + lean.z * w;
    const rl = Math.hypot(rx, rz);
    return rl > 1e-4 ? { x: rx / rl, z: rz / rl } : cur;
  }

  /** Sample the same ordered branch selected by the camera, without moving its cursor. */
  cameraLanePointAhead(cursor: LaneCursor, distance: number, target: THREE.Vector3): THREE.Vector3 | null {
    if(this.railChoices&&cursor.s>=0)return this.railChoices.ahead(cursor,distance,target);
    if (cursor.s < 0 || this.lanePts.length < 2) return null;
    const last = this.laneArc.length - 1;
    const s = THREE.MathUtils.clamp(cursor.s + distance, 0, this.laneArc[last]);
    let lo = 0, hi = last;
    while (hi - lo > 1) {
      const mid = (lo + hi) >>> 1;
      if (this.laneArc[mid] <= s) lo = mid;
      else hi = mid;
    }
    const a = this.lanePts[lo], b = this.lanePts[hi];
    const span = this.laneArc[hi] - this.laneArc[lo];
    const t = span > 1e-6 ? (s - this.laneArc[lo]) / span : 0;
    return target.set(a.x + (b.x-a.x)*t, a.y + (b.y-a.y)*t, a.z + (b.z-a.z)*t);
  }

  /** Map scenery only: no actors, crates, discarded-board physics or run clock. */
  updateCampaignMapPresentation(dt: number): void {
    this.campaignWorldMap?.update(dt);
  }

  /** The spin bridge a ground mesh is the leaf of, if it is one. */
  spinBridgeOf(mesh: THREE.Object3D | null | undefined): SpinBridge | null {
    return mesh && this.spinBridges.length ? this.spinBridgeMeshes.get(mesh) ?? null : null;
  }

  /** Ordinary player-spin contact is the only route-changing trigger. */
  triggerSpinBridges(hitBox: THREE.Box3): boolean {
    let triggered = false;
    for (const bridge of this.spinBridges) if (bridge.trigger(hitBox)) {
      triggered = true; sfx.play('woosh2', .7, .9);
    }
    return triggered;
  }

  private syncSpinBridgeFloors(): void {
    for (const bridge of this.spinBridges) {
      const registered = this.spinBridgeFloors.has(bridge);
      if (bridge.deployed && !registered) {
        this.groundMeshes.push(bridge.mesh); this.spinBridgeFloors.add(bridge);
      } else if (!bridge.deployed && registered) {
        const index = this.groundMeshes.indexOf(bridge.mesh);
        if (index >= 0) this.groundMeshes.splice(index, 1);
        this.spinBridgeFloors.delete(bridge);
      }
    }
  }

  // Player.step runs before Level.update. Sample ahead for the active grip
  // so both the planted pose and the drawn rungs belong to this same tick.
  syncLadders(): void {
    for (const ladder of this.ladders) if (ladder.rope) ladder.update(this.time);
  }

  update(dt: number): void {
    this.motuBeach?.update(this.standingWaterClock.value);
    this.lostBoard?.update(dt, this.playerPos);
    this.rainWeather?.update(dt);
    this.minefields?.update(dt);
    this.kiteSetPieces?.update(dt,this.kiteDistance);
    this.carlisleCones?.update(dt,this.playerPos);
    this.roadTraffic?.update(dt);
    this.carlisleShipyard?.update(dt,this.playerPos);
    this.shopifyPark?.update(dt);
    this.shopifySet?.update(dt);
    this.toonPark?.update(dt);
    this.tribalTrampolines?.update(dt);
    this.ropeTrampolines?.update(dt);
    this.shopifyTrampolines?.update(dt);
    this.skateCollectathon?.update(this.time);
    this.worldSurfaceBinding?.beginStep();
    this.meshSideCollisions.beginStep();
    this.standingWaterClock.value+=Math.max(0,Math.min(dt,0.1));
    this.nightworksPlume?.advance(dt);
    this.breakableScenery.update(dt);
    for (const can of this.trashcans) can.update(dt, this);
    for (const bridge of this.spinBridges) bridge.update(dt);
    this.syncSpinBridgeFloors();
    this.boss?.update(dt);
    this.tropicalPlants?.update(dt);
    this.jungleAssets?.update(dt);for(const bridge of this.carlisleBridgeVisuals)bridge.update(dt);
    this.jungleTime.value += Math.max(0, Math.min(dt, 0.1));
    this.discardedBoards.update(dt, this);
    this.crateEffects.update(dt, this);
    this.updateCampaignMapPresentation(dt);
    this.updateCampaignPortalAnimation();
    this.updateVfx(dt);
    this.islandShoreFoam?.update(dt);
    for (const gate of this.trickGates) {
      gate.ring.rotation.z += dt * (gate.unlocked ? 1.8 : 0.55);
      if (!gate.unlocked)
        gate.seal.scale.setScalar(0.96 + Math.sin(this.time * 5.5) * 0.04);
    }
    for (const portal of this.returnPortals) {
      portal.visual.rotation.z += dt * 0.7;
    }
    for (const value of this.grindosauri) value.step(dt, this.time, this.playerPos);
    // Lift or beach the rows before updating the rails, so a grind never
    // targets a box that has already left the beach.
    for (const tide of this.tides) if (tide.step(dt, this.playerPos)) this.crateRailsDirty = true;
    // Re-derive the crate grind lines only when the boxes actually changed —
    // one broke, one finished settling somewhere new, or a respawn put them
    // all back. Nothing recomputes this per frame.
    if (this.crateRailsDirty) this.rebuildCrateRails();
    for (const e of this.enemies) {
      if (stepFlungEnemy(this, e, dt, this.blastBroken)) this.bowlingHits++;
    }

    // Rolling stones: back and forth along the course, always turning.
    for (const st of this.stones) {
      if (st.chase || st.crushed) continue; // chase stones and demolished traps have their own lifecycle
      if (st.axis === "x") {
        st.mesh.position.x += st.dir * st.speed * dt;
        if (st.mesh.position.x < (st.x1 ?? st.x)) {
          st.mesh.position.x = st.x1 ?? st.x;
          st.dir = 1;
        } else if (st.mesh.position.x > (st.x0 ?? st.x)) {
          st.mesh.position.x = st.x0 ?? st.x;
          st.dir = -1;
        }
        st.mesh.rotation.z += (st.dir * st.speed * dt) / st.r;
      } else {
        st.mesh.position.z += st.dir * st.speed * dt;
        if (st.mesh.position.z < st.z1) {
          st.mesh.position.z = st.z1;
          st.dir = 1;
        } else if (st.mesh.position.z > st.z0) {
          st.mesh.position.z = st.z0;
          st.dir = -1;
        }
        st.mesh.rotation.x -= (st.dir * st.speed * dt) / st.r;
      }
      st.box.setFromCenterAndSize(
        st.mesh.position,
        new THREE.Vector3(st.r * 1.7, st.r * 2, st.r * 1.7),
      );
    }

    // THE BOULDER. Waits behind the spawn until the player bolts, then rolls
    // +Z after them. Authored courses use independent, committed-speed runs. It fills
    // the corridor wall to wall (no dodging sideways), crushes crates, sets
    // off explosives, flattens enemies, and finally tips into the end pit.
    const b = this.boulder;
    if(b?.course){
      this.chaseLightning?.update(dt);
      const priorProgress=b.course.progress;
      if(b.course.update(dt,this.playerPos)){
        const a=b.course.actors[b.course.stage];sfx.play('crunch',.9,.55);
        if(b.course.burstsOut(a))this.cameraQuake=Math.max(this.cameraQuake,a.quake);
      }
      this.skullShow?.update(b.course);
      b.st=b.course.stone;
      for(const event of b.course.events){
        const a=event.actor,floor=b.course.sampleBoulder(a.progress);
        if(event.kind==='release'){
          const c=b.cradles?.[a.index];if(c){c.mesh.userData.chaseCradleReleased=true;this.touchCrumble(this.crumbles.indexOf(c));}
        }else{
          if(event.kind==='gate'){const tangent=b.course.tangentBoulder(a.progress);floor.addScaledVector(tangent,a.stone.r-.7);}
          sfx.play('crunch',1,event.kind==='gate'?.4:.5);
          this.cameraQuake=Math.max(this.cameraQuake,a.quake*(event.kind==='gate'?.8:1));
          puffs.burst('dustLandHeavy',floor.x,floor.y+(event.kind==='gate'?5:.3),floor.z,{strength:5,count:18,groundY:floor.y,surface:'stone',tint:0xb79b75,ambient:true});
        }
      }
      for(let i=0;i<b.course.actors.length;i++){
        const c=b.cradles?.[i];if(!c)continue;
        const actor=b.course.actors[i];
        if(i>=b.course.stage&&actor.phase==='waiting'&&actor.drop>0&&c.mesh.userData.chaseCradleReleased)this.restoreCrumble(c);
        if(i<b.course.stage&&c.state!=='gone'){
          c.state='gone';c.mesh.visible=false;c.mesh.position.y=c.base.y-400;c.mesh.userData.chaseCradleReleased=true;
          const floor=this.groundMeshes.indexOf(c.mesh);if(floor!==-1)this.groundMeshes.splice(floor,1);
        }
      }
      b.active=b.course.active;b.falling=b.course.falling;
      if(b.active){
        if(Math.floor(priorProgress/3)!==Math.floor(b.course.progress/3)){
          const floor=b.course.sampleBoulder(b.course.progress),tangent=b.course.tangentBoulder(b.course.progress);
          for(const side of [-1,1])puffs.burst('dustLandHeavy',floor.x-tangent.z*side*b.st.r*.55,floor.y+.25,floor.z+tangent.x*side*b.st.r*.55,{strength:3,count:2,groundY:floor.y,surface:'stone',tint:0xb79b75,ambient:true});
        }
      }
      // Use the full swept rock footprint, including its final rush into the gate.
      for(const actor of b.course.actors){
        if(actor.crushBox.isEmpty())continue;
        for(const c of this.crates)if(crateTouchable(c)&&b.course.crushes(actor,c.box))this.crushCrate(c);
        for(const enemy of this.enemies)if(enemy.alive&&actor.crushBox.intersectsBox(enemy.box))this.killEnemy(enemy);
        for(const stone of this.stones)if(!stone.chase&&!stone.crushed&&actor.crushBox.intersectsBox(stone.box)){
          this.smashChaseHazard(stone.mesh,stone.box);stone.crushed=true;
        }
        for(const crusher of this.crushers)if(!crusher.crushed&&actor.crushBox.intersectsBox(crusher.box)){
          this.smashChaseHazard(crusher.mesh,crusher.box);if(crusher.frame)crusher.frame.visible=false;crusher.crushed=true;crusher.crushing=false;
        }
        for(const pendulum of this.pendulums)if(!pendulum.crushed&&actor.crushBox.intersectsBox(pendulum.box)){
          this.smashChaseHazard(pendulum.pivot,pendulum.box);if(pendulum.frame)pendulum.frame.visible=false;pendulum.crushed=true;
        }
        for(let i=0;i<this.crumbles.length;i++){
          const c=this.crumbles[i];if(c.state==='idle'&&actor.crushBox.containsPoint(c.base))this.touchCrumble(i);
        }
      }
    } else if (b) {
      const st = b.st;
      const p = st.mesh.position;
      if (!b.active && !b.falling && this.playerPos.z > b.triggerZ) {
        b.active = true;
        sfx.play("crunch", 0.9, 0.55);
      }
      if (b.active) {
        const gap = this.playerPos.z - p.z; // how far ahead the runner is
        // Rubber-band around the tunable base speed (ratios preserved).
        const base = TUNING.boulderSpeed;
        let sp = base;
        if (gap < -2)
          sp = base * 1.36; // it already passed you: let it thunder off
        else if (gap < 14)
          sp = base * 0.84; // right on your heels: a sliver of mercy
        else if (gap > 50) sp = base * 1.28; // never let it fall out of frame
        st.speed = sp;
        p.z += sp * dt;
        p.y = this.boulderGroundY(p.z) + st.r * 0.92;
        st.mesh.rotation.x += (sp * dt) / st.r;
        // Wall-to-wall kill box: you outrun a boulder, you don't sidestep it.
        st.box.setFromCenterAndSize(
          p,
          new THREE.Vector3(12.5, st.r * 1.9, st.r * 1.4),
        );
        for (const c of this.crates) {
          if (!crateTouchable(c) || c.metalBounce) continue; // the boulder can still slam a '!' switch
          const cp = c.mesh.position;
          if (
            Math.abs(cp.z - p.z) < st.r + 0.8 &&
            Math.abs(cp.x - p.x) < st.r + 0.8
          ) {
            if (c.nitro || c.tnt) this.detonate(c);
            else {
              const wasAlive = c.alive;
              this.breakCrate(c);
              // The player owns tally/rewards. Route boulder debris through
              // the same drain as explosions and flung enemies; switches and
              // metal remain alive and therefore never enter it.
              if (wasAlive && !c.alive) this.blastBroken.push(c);
            }
          }
        }
        for (const e of this.enemies) {
          if (e.alive && Math.abs(e.group.position.z - p.z) < st.r + 0.8)
            this.killEnemy(e);
        }
        if (p.z >= b.endZ) {
          b.active = false;
          b.falling = true;
          st.box.makeEmpty();
        }
      } else if (b.falling) {
        b.fallV += 32 * dt;
        p.y -= b.fallV * dt;
        p.z += 5 * dt; // tips forward into the pit
        st.mesh.rotation.x += 2 * dt;
        if (p.y < this.killY - 20) b.falling = false;
      }
    }

    { const rolling = this.rollingBodies(); this.setPieces.update(dt, this.playerPos, rolling, this.time);
      if (this.storm.active) { this.storm.update(dt, this.playerPos, this.setPieces.rolling(rolling), this.time); crackle(dt, this.storm.burning); } }

    // Keep adjacent spines and their moving deck/rail catches on one clock.
    for (const lift of this.pipeLifts) lift.pipe.liftTo(cycleOffset(lift, this.time), dt > 0);

    // Moving platforms: sine slide along one axis; the player reads lastDelta
    // at the top of their step so they ride along.
    for (const m of this.movers) {
      const prevYaw = m.mesh.rotation.y;
      m.carry?.copy(m.mesh.matrixWorld).invert();
      kineticPose(m.base, m.axisV, m.amp, m.speed, m.phase, this.time, m.orbit, MR_DELTA);
      m.lastDelta.copy(MR_DELTA).sub(m.mesh.position);
      m.mesh.position.copy(MR_DELTA);
      if (m.spin) m.mesh.rotation.y = (m.restYaw ?? 0) + THREE.MathUtils.degToRad(m.spin) * this.time;
      m.lastSpinYaw = m.mesh.rotation.y - prevYaw;
      // Player.step can run several fixed ticks before the renderer gets a
      // chance to update matrices. Keep collision on the transform authored
      // by this tick; a local-space BVH itself needs no refit for rigid motion.
      m.mesh.updateWorldMatrix(true, false);
      m.carry?.premultiply(m.mesh.matrixWorld);
      if (m.torch) {
        // the brazier rides the deck: flame AND its pooled light follow
        if (m.carry) { m.torch.group.position.applyMatrix4(m.carry); m.torch.lightAt.applyMatrix4(m.carry); }
        else { m.torch.group.position.add(m.lastDelta); m.torch.lightAt.add(m.lastDelta); }
      }
    }
    this.updateConveyors(dt);

    // TRAVELLING RAILS: rigid translation only. The rail baked its segment
    // directions and arc length at construction, and translation leaves both
    // untouched — so nodes and visual move by the SAME delta and the grind
    // line stays exactly under the bar.
    for (const mr of this.movingRails) {
      if (mr.rail.floating) {
        // Stagger copies by phase to feed a stream. The whole bar sinks
        // before it recycles upstream, including its grind target.
        const turn = 2 * Math.PI;
        const angle = THREE.MathUtils.euclideanModulo(this.time * mr.speed + mr.phase, turn);
        const surfacing = THREE.MathUtils.smoothstep(Math.min(angle, turn - angle), 0, .5 * mr.speed);
        MR_DELTA.copy(mr.axisV).multiplyScalar(mr.amp * (2 * angle / turn - 1));
        MR_DELTA.y = -1.6 * (1 - surfacing) + .055 * Math.sin(4 * angle);
        mr.rail.grindable = MR_DELTA.y > -.85;
        mr.rail.signalArrival((angle > Math.PI ? angle - turn : angle) / mr.speed, -mr.amp, mr.axisV, MR_DELTA);
      } else {
        MR_DELTA.copy(mr.axisV).multiplyScalar(cycleOffset(mr, this.time));
      }
      MR_DELTA.sub(mr.object.position); // object.position IS the accumulated offset
      if (MR_DELTA.lengthSq() < 1e-12) {
        mr.lastDelta.set(0, 0, 0);
        continue;
      }
      // A wrap is never a launch velocity.
      if (mr.rail.floating && (dt === 0 || MR_DELTA.dot(mr.axisV) < 0)) mr.lastDelta.set(0, 0, 0);
      else mr.lastDelta.copy(MR_DELTA);
      mr.object.position.add(MR_DELTA);
      mr.rail.translate(MR_DELTA);
    }

    // TRAVELLING SWING ROPES: anchor and pivot move together.
    for (const rs of this.ropeSwings) {
      rs.anchorVel.set(0, 0, 0);
      if (!rs.travel) continue;
      const phase = this.time * rs.travel.speed + rs.travel.phase;
      const s = Math.sin(phase) * rs.travel.amp;
      rs.anchorVel
        .copy(rs.travel.axisV)
        .multiplyScalar(Math.cos(phase) * rs.travel.amp * rs.travel.speed);
      MR_DELTA.copy(rs.travel.base)
        .addScaledVector(rs.travel.axisV, s)
        .sub(rs.anchor);
      rs.anchor.add(MR_DELTA);
      rs.pivot.position.add(MR_DELTA);
    }

    // PHASE PADS: solid, then a ghost, on their turn of the clock.
    this.syncPhasePads(true);
    this.updateSlotSteps(true);

    // TORCHES: flicker every fire, then aim the small pool of real lights at
    // whichever ones are nearest the skater.
    for (const t of this.torches) {
      if (t.cue) this.torchCue(t, dt);
      t.burn += (t.wantBurn - t.burn) * Math.min(1, 9 * dt);
      const lick = 0.82 + 0.18 * Math.sin(this.time * 11 + t.seed * 3.1);
      const sway = Math.sin(this.time * 7 + t.seed) * 0.12;
      for (let i = 0; i < t.flames.length; i++) {
        const f = t.flames[i];
        const k = t.burn * (lick + i * 0.04);
        f.scale.set(0.85 + 0.15 * k, Math.max(0.02, k), 0.85 + 0.15 * k);
        f.rotation.z = sway * (i + 1) * 0.5;
        f.visible = t.burn > 0.03;
      }
    }
    if (this.torchLights.length > 0) {
      // nearest-N by squared distance: a partial selection sort over a handful
      // of slots, cheap enough to run every frame with dozens of fires
      const px = this.playerPos.x;
      const py = this.playerPos.y;
      const pz = this.playerPos.z;
      const taken = new Set<number>();
      for (const light of this.torchLights) {
        let best = -1;
        let bestD = Infinity;
        for (let i = 0; i < this.torches.length; i++) {
          if (taken.has(i)) continue;
          const t = this.torches[i];
          if (t.burn <= 0.03) continue;
          const dx = t.lightAt.x - px;
          const dy = t.lightAt.y - py;
          const dz = t.lightAt.z - pz;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < bestD) {
            bestD = d2;
            best = i;
          }
        }
        if (best === -1) {
          light.intensity = 0;
          continue;
        }
        taken.add(best);
        const t = this.torches[best];
        light.position.copy(t.lightAt);
        // flicker the pool too, or the fires dance over a dead-still pool of
        // light and the whole effect reads as a decal
        const flick = 0.85 + (this.torchFire ? 2 * (this.torchFire.light(best) - 1) // in step with the gas itself
          : 0.15 * Math.sin(this.time * 13 + t.seed * 2.3));
        light.intensity = this.torchLightIntensity * t.burn * flick;
        light.userData.reach = Math.sqrt(bestD);
      }
      if (this.torchFire) {
        // A light that goes from one fire to another does it in the dark: each
        // is dimmed as its fire comes level with the nearest one that has none.
        let next = Infinity;
        for (let i = 0; i < this.torches.length; i++) {
          const t = this.torches[i];
          if (!taken.has(i) && t.burn > 0.03) next = Math.min(next, Math.hypot(t.lightAt.x - px, t.lightAt.y - py, t.lightAt.z - pz));
        }
        for (const light of this.torchLights) if (light.intensity > 0) light.intensity *= THREE.MathUtils.smoothstep(next - light.userData.reach, 0, 3);
      }
    }

    // Crumble pads warn through physical shaking only, then drop and return
    // on one shared ten-second clock. Their authored surfaces stay untouched.
    for (const c of this.crumbles) {
      c.lastDelta.set(0, 0, 0);
      if (c.state === "idle" || c.state === "gone" && c.mesh.userData.chaseCradleReleased) continue;
      const prevX = c.mesh.position.x, prevY = c.mesh.position.y, prevZ = c.mesh.position.z;
      c.t += dt;
      if (c.state === "shake") {
        c.mesh.position.x = c.base.x + Math.sin(c.t * 55) * 0.06;
        c.mesh.position.y = c.base.y - c.t * 0.25;
        c.lastDelta.set(c.mesh.position.x - prevX, c.mesh.position.y - prevY, c.mesh.position.z - prevZ);
        if (c.t > c.shakeTime) {
          c.state = "fall";
          c.t = 0;
          const floor = this.groundMeshes.indexOf(c.mesh);
          if (floor !== -1) this.groundMeshes.splice(floor, 1);
          this.playNearbySound("crunch", c.base, 0.45, 0.9, 45);
        }
      } else if (c.state === "fall") {
        c.mesh.position.y -= c.fallSpeed * c.t * dt;
        c.mesh.rotation.x += 1.6 * dt;
        c.mesh.rotation.z += 0.9 * dt;
        c.lastDelta.set(c.mesh.position.x - prevX, c.mesh.position.y - prevY, c.mesh.position.z - prevZ);
        // vanish once it has tumbled well out of sight (distance-based so a
        // slow faller stays visible all the way down); time cap catches speed ~0
        if (c.base.y - c.mesh.position.y > 18 || c.t > 8) {
          c.state = "gone";
          c.mesh.visible = false;
          c.mesh.position.y = c.base.y - 400; // park far below any raycast
        }
      } else if (c.state === "gone") {
        if (c.t >= CRUMBLE_RESPAWN_SECONDS) {
          this.restoreCrumble(c);
        } else if (c.t > CRUMBLE_RESPAWN_SECONDS - CRUMBLE_RETURN_SECONDS) {
          // A small upward unfurl with a finite, gentle overshoot. The whole
          // dressed deck follows; materials stay untouched. Keep it non-solid
          // until the animation has landed exactly on its authored pose.
          const u = (c.t - CRUMBLE_RESPAWN_SECONDS + CRUMBLE_RETURN_SECONDS) / CRUMBLE_RETURN_SECONDS;
          const remaining = 1 - u;
          const scale = 1 - 2.2 * remaining ** 3 + 1.2 * remaining ** 2;
          c.mesh.visible = true;
          c.mesh.position.copy(c.base);
          c.mesh.position.y -= 0.75 * remaining ** 3;
          c.mesh.rotation.set(-0.12 * remaining ** 2, c.yaw, 0.06 * remaining ** 2);
          c.mesh.scale.setScalar(Math.max(0.001, scale));
        }
      }
      c.mesh.updateWorldMatrix(true, false);
    }

    this.ropeBridges.update(dt);
    this.syncSurfaceEdgeRails();

    this.ancientMechanisms?.update();

    // Suspension ropes share the loaded spring chain with their deck. Keep
    // the authored grind time limit, falling rope and restring lifecycle.
    for (const r of this.ropes) {
      const N = r.rest.length - 1;
      if (r.state === "break") {
        r.t += dt;
        for (let i = 1; i < N; i++) r.rail.points[i].y -= 34 * r.t * dt; // the span plunges — a grinder rides it into the void
        // A FALLING/FALLEN ROPE IS NOT A RAIL. The Rail object stays in
        // this.rails forever (nothing ever splices it out), and the plunge
        // only moves nodes 1..N-1 — node 0 keeps its rest height, so segment 0
        // survives as a taut stub hanging in mid-air at deck level. Within
        // railSnapDistance of the near post you could grind that stub with
        // nothing drawn there, ride it out onto the plunged nodes and be
        // teleported below killY. Rebake so the line at least matches the
        // nodes, and clear grindable so nothing can attach to it at all.
        r.rail.rebake();
        r.rail.grindable = false;
        this.syncRope(r);
        if (r.t > 1.2) {
          r.state = "gone";
          r.t = 0;
          for (const s of r.segs) s.visible = false;
        }
        r.active = false;
        continue;
      }
      if (r.state === "gone") {
        r.t += dt;
        if (r.regen !== null && r.t > r.regen) {
          r.state = "idle";
          r.t = 0;
          for (let i = 0; i <= N; i++) r.rail.points[i].copy(r.rest[i]);
          r.rail.rebake();
          r.rail.grindable = true; // restrung: grindable again
          for (const s of r.segs) s.visible = true;
          this.syncRope(r);
        }
        r.active = false;
        continue;
      }
      if (r.active) {
        if (r.state === "idle") {
          r.state = "sag";
          r.t = 0;
        }
        r.t += dt;
        if (r.t > r.breakTime) {
          r.state = "break";
          r.t = 0;
          r.active = false;
          r.rail.grindable = false; // it is falling as of now, not next frame
          this.playNearbySound("crunch", r.rest[0], 0.5, 1.15, 55);
          continue;
        }
      } else if (r.state === "sag") {
        r.t = Math.max(0, r.t - dt * 1.6); // hopped off: recover toward taut
        if (r.t <= 0) r.state = "idle";
      } else if(!r.bridge.physics.awake&&r.bridge.physics.diagnostics.maxDisplacement===0) {
        // A finite settle restores the exact authored curve once, then sleeps.
        if(r.rail.points.some((point,i)=>!point.equals(r.rest[i]))){
          r.rail.points.forEach((point,i)=>point.copy(r.rest[i]));r.rail.rebake();this.syncRope(r);
        }
        continue;
      }
      for (let i = 1; i < N; i++) {
        const s=r.bridge.distance(r.rest[i]),sample=r.bridge.physics.sample(s);
        r.rail.points[i].copy(r.rest[i]).addScaledVector(r.bridge.direction,sample.along*r.bridge.gain);
        r.rail.points[i].y+=sample.height*r.bridge.gain;
      }
      // The sag is a STRETCH, not the rigid translation a live rail is allowed
      // (see the MovingRail note above). Without a re-bake the grind keeps
      // running the taut line: a flat step across each 3u segment and a hard
      // vertical pop of up to 0.44u at every node — three times the ride
      // height — with the board floating above the drawn rope on the way in
      // and sunk through it on the way out. Re-baking makes the path the rope.
      r.rail.rebake();
      this.syncRope(r);
      r.active = false;
    }

    // Crushers: hang -> slam -> rest -> rise, on a loop.
    for (const cr of this.crushers) {
      if(cr.crushed){cr.box.makeEmpty();cr.crushing=false;continue;}
      const t = (this.time + cr.phase) % cr.cycle;
      const f = t / cr.cycle;
      let y: number;
      cr.crushing = false;
      if (f < 0.38) {
        y = cr.restY + cr.raise; // hanging, shadow of doom below
        cr.slammed = false;
      } else if (f < 0.46) {
        y = cr.restY + cr.raise * (1 - (f - 0.38) / 0.08); // the slam
        cr.crushing = true;
      } else if (f < 0.7) {
        y = cr.restY; // resting: a solid wall
        if (!cr.slammed) {
          cr.slammed = true;
          this.playNearbySound("crunch", {x:cr.x,y:cr.restY,z:cr.z}, 0.4, 0.5, 45);
        }
      } else {
        y = cr.restY + cr.raise * ((f - 0.7) / 0.3); // slow menacing rise
      }
      cr.mesh.position.y = y;
      if(cr.cables&&cr.cableTop!==undefined)for(const cable of cr.cables){
        const bottom=y+cr.h/2-.1;cable.position.y=(cr.cableTop+bottom)/2;cable.scale.y=Math.max(.01,cr.cableTop-bottom);
      }
      cr.box.setFromCenterAndSize(
        new THREE.Vector3(cr.x, y, cr.z),
        new THREE.Vector3(cr.w, cr.h, cr.d),
      );
    }

    // Pendulum blades: swing across the corridor; the bob is a kill box.
    this.killBoxes.length = 0;
    // static death pits (editor component): always-on touch-kill volumes
    for (const b of this.pitBoxes) this.killBoxes.push(b);
    for (const tiki of this.fireTikis) {
      tiki.update(this.time, this.playerPos);
      for (const box of tiki.boxes) if (!box.isEmpty()) this.killBoxes.push(box);
    }
    for (const pd of this.pendulums) {
      if(pd.chain)pd.chain.live=!pd.crushed;
      if(pd.crushed){pd.box.makeEmpty();continue;}
      const a = Math.sin(this.time * pd.speed + pd.phase) * pd.amp;
      pd.pivot.rotation.z = a;
      // (its chain, as a line to hold, is at the same angle and turning as fast)
      if(pd.chain){pd.chain.theta=a;pd.chain.thetaV=Math.cos(this.time*pd.speed+pd.phase)*pd.amp*pd.speed;}
      // bob world offset: the local x-swing spun by the pendulum's yaw
      const swing = Math.sin(a) * pd.len;
      const cos = Math.cos(pd.yaw);
      const sin = Math.sin(pd.yaw);
      const bx = pd.pivot.position.x + swing * cos;
      const bz = pd.pivot.position.z - swing * sin;
      const by = pd.pivot.position.y - Math.cos(a) * pd.len;
      pd.box.setFromCenterAndSize(
        new THREE.Vector3(bx, by, bz),
        new THREE.Vector3(
          2.0 * Math.abs(cos) + 1.6 * Math.abs(sin),
          2.0,
          2.0 * Math.abs(sin) + 1.6 * Math.abs(cos),
        ),
      );
      this.killBoxes.push(pd.box);
      const sign = Math.sign(a) || 1;
      if (sign !== pd.lastSign) {
        pd.lastSign = sign;
        const dz = Math.abs(pd.pivot.position.z - this.playerPos.z);
        const dx = Math.abs(pd.pivot.position.x - this.playerPos.x);
        if (dz < 26 && dx < 26) sfx.play("woosh", 0.28, 1.25);
      }
    }

    this.syncLadders();

    // Swing ropes: driven pendulums (the player attaches via player code —
    // here they just keep swinging).
    for (const rs of this.ropeSwings) {
      rs.theta = Math.sin(this.time * rs.speed + rs.phase) * rs.amp;
      rs.thetaV = Math.cos(this.time * rs.speed + rs.phase) * rs.amp * rs.speed;
      const phase=this.time*rs.speed+rs.phase;
      const flex=rs.len*.045*rs.amp;
      rs.bend=Math.sin(phase*2-.7)*flex;
      rs.bendV=Math.cos(phase*2-.7)*flex*rs.speed*2;
      rs.sway=Math.sin(phase*1.6+1.1)*flex*.24;
      rs.swayV=Math.cos(phase*1.6+1.1)*flex*.24*rs.speed*1.6;
      rs.pivot.rotation.z=0;
      rs.visual.update((d,out)=>drawnRopeLocalPoint(rs,d,out));
    }

    // Scrolling pit textures (lava/void) drift forever.
    for (const s of this.scrollTexes) {
      s.tex.offset.x = (s.tex.offset.x + s.su * dt) % 1;
      s.tex.offset.y = (s.tex.offset.y + s.sv * dt) % 1;
    }
    for (const p of this.warpPads) p.update(dt);
    this.speedPadLook?.update(dt);

    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    // Complete fruit sculpts retain independent squash, rebound and idle clocks.
    // Loose fruit also turns gently about its upright, about once every 4.5 s.
    for (const p of this.pickups) {
      if (!p.alive) continue;
      p.mesh.position.y =
        (p.mesh.userData.baseY as number) +
        Math.sin(this.time * 3 + p.mesh.position.z * 0.7) * 0.12;
      p.mesh.rotation.y = this.time * LOOSE_FRUIT_SPIN + ((p.mesh.userData.spinPhase as number | undefined) ?? 0);
      updateMilkMotion(p.mesh, MILK_IDLE_VELOCITY, dt);
    }
    // The intact checkpoint stays aligned with its real collider.
    for (const c of this.checkpoints) {
      if (c.art && !c.active) updateCrateArt(c.art, dt, this.time);
    }
    this.settleCrates(dt);
    this.refreshCartonTops();
    for (const c of this.crates)
      if (c.carton) updateMilkCarton(c.carton, dt, c.alive, c.pending);
    // Five-hit milk crates squash and rebound in place on partial hits. Their
    // collision box stays authoritative and full-sized; this is presentation
    // only, so stacked crates never inherit a moving support plane.
    for (const c of this.crates) {
      if (c.art || !c.alive || !c.multiHit || !c.hitPulse || c.hitPulse <= 0) continue;
      c.hitPulse = Math.max(0, c.hitPulse - dt);
      const hit = Math.sin((c.hitPulse / 0.14) * Math.PI);
      c.mesh.scale.set(1 + hit * 0.08, 1 - hit * 0.18, 1 + hit * 0.08);
      if (c.hitPulse <= 0) c.mesh.scale.setScalar(1);
    }
    // Legacy Nitro boxes bob; dynamite bundles stay seated at their authored height.
    this.time += dt;
    for (const thorn of this.thornClusters) thorn.update(this.time);
    for (const c of this.crates) {
      if (!c.nitro || c.concealed || c.drift) continue;
      c.mesh.position.y = (c.mesh.userData.baseY as number) + (c.explosiveBundle || c.art ? 0 :
        Math.sin(this.time * 4 + c.mesh.position.z) * 0.12);
    }
    // Lit TNT keeps the 3/2/1 audio; bundles use that clock for rope burn and colour beats.
    for (const c of this.crates) {
      if (!c.tnt || !c.alive || c.fuse === undefined) continue;
      c.fuse -= dt;
      const digit = Math.max(1, Math.ceil(c.fuse - 1e-9));
      if (c.mesh.userData.digit !== digit) {
        c.mesh.userData.digit = digit;
        if (c.art) this.syncCrateArt(c);
        else if (!c.explosiveBundle) (c.mesh.material as THREE.MeshLambertMaterial).map = this.tntTexture(String(digit));
        sfx.play(digit % 2 === 0 ? "tntCount2" : "tntCount", 0.7);
      }
      const urgency = 6 + (CONST.tntFuse - c.fuse) * 6;
      c.mesh.scale.setScalar(c.explosiveBundle || c.art ? 1 : 1 + Math.abs(Math.sin(this.time * urgency)) * 0.06);
      if (c.fuse <= 1e-9) this.detonate(c);
    }

    for (const c of this.crates) if (c.explosiveBundle && c.alive)
      updateExplosiveBundle(c.explosiveBundle, c.fuse, this.time, !!c.pending);

    for (const c of this.crates) if (c.art && c.alive) {
      c.art.state.fuse = c.fuse;
      updateCrateArt(c.art, dt, this.time);
    }

    this.ropeBridges.updateCrates();
    // Newly settled cargo may have entered a live line after the enemy tick.
    if(this.crates.length)for(const e of this.enemies){
      if(e.kind==='sweeper'&&reclipSweeperCrates(e,this))this.updateEnemyVisual(e,0,0);
      if(e.kind==='cable'&&reclipCableCrates(e,this))this.updateEnemyVisual(e,0,0);
      if(e.kind==='burst'&&reclipLaserCover(e,this,true))e.signal?.update(e,this);
      if(e.kind==='jet'&&reclipJetCrates(e,this)){
        this.updateEnemyVisual(e,0,0);
        e.signal?.update(e,this);
      }
      if(e.kind==='nest'&&reclipNestCrates(e,this))this.updateEnemyVisual(e,0,0);
    }

    // Expanding blasts: chain explosives, break crates, kill enemies.
    for (const ex of this.explosions) {
      ex.t += dt;
      if (ex.t <= CONST.blastGrow + 0.05) {
        const r = ex.radius * Math.min(1, ex.t / CONST.blastGrow);
        for (const c of this.crates) {
          if (!crateTouchable(c) || c.bouncy || c.metalBounce) continue;
          if (c.mesh.position.distanceTo(ex.center) < r + 0.6) {
            if (c.nitro || c.tnt) this.detonate(c);
            else if (c.bang || c.nitroBang)
              this.triggerBang(c); // a blast can flip either switch
            else {
              this.breakCrate(c);
              // Plain steel survives a blast. Only a box actually cleared
              // belongs in the tally queue; otherwise every growing blast
              // tick could count the same intact steel again. It counts, but
              // its contents went up with it: no fruit or life.
              if (!c.alive) {
                c.lostToBlast = true;
                this.blastBroken.push(c);
              }
            }
          }
        }
        for (const e of this.enemies) {
          if (e.alive && e.group.position.distanceTo(ex.center) < r + 0.8)
            this.killEnemy(e);
        }
      }
    }
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      if (this.explosions[i].t > 0.7) this.explosions.splice(i, 1);
    }

    // Quick scale-pop for broken crates; enemies deform their own segments.
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i];
      p.t -= dt;
      const s = Math.min(1, Math.max(p.t / 0.12, 0.001));
      p.obj.scale.setScalar(s);
      if (p.t <= 0) {
        p.obj.visible = false;
        this.pops.splice(i, 1);
      }
    }
  }

  // ---- stacks settle ----
  // Smash the bottom of a tower and the boxes above it have nothing under them.
  // Leaving them hanging in the air is the read that a stack is scenery; they
  // should come down. Each unsupported crate falls under gravity onto whatever
  // is now the top of its column (another crate, or the floor the column was
  // built on), so a tower you eat from the bottom repacks itself downward.
  // Nitros are exempt — they bob on their own baseY and touching one is death,
  // so a nitro dropping on your head is not a fair thing to build.
  private settleLiveCrates = -1;
  private settleFalling = 0;
  private cartonLiveCount = -1;
  private cartonStacksDirty = true;

  /** Only the highest solid crate in a support column can unfold its gable. */
  private refreshCartonTops(reset = false): void {
    let live = 0;
    for (const c of this.crates) if (c.alive && !c.pending) live++;
    if (!reset && !this.cartonStacksDirty && live === this.cartonLiveCount && this.settleFalling === 0) return;
    this.cartonLiveCount = live;
    this.cartonStacksDirty = false;
    for (const c of this.crates) {
      if (!c.carton) continue;
      const p = c.mesh.position;
      c.carton.covered = this.crates.some(other => other !== c && other.alive && !other.pending &&
        other.mesh.position.y > p.y + .02 && Math.abs(other.mesh.position.x-p.x) <= CRATE_SIZE * .625 && Math.abs(other.mesh.position.z-p.z) <= CRATE_SIZE * .625);
      if (reset) {
        c.carton.velocity = c.carton.pressTime = 0;
        c.carton.pressTarget = 1;
        setCartonExpansion(c.carton, c.alive && !c.pending && !c.carton.covered ? 1 : 0);
        c.carton.previousExpansion = c.carton.lastExpansion = c.carton.expansion;
      }
      updateMilkCarton(c.carton, 0, c.alive, c.pending);
    }
  }

  applyCartonRenderInterpolation(alpha: number): void {
    for (const c of this.crates) if (c.carton) renderMilkCarton(c.carton, alpha);
  }

  restoreCartonRenderPose(): void {
    for (const c of this.crates) if (c.carton) renderMilkCarton(c.carton, 1);
  }

  /** The existing stomp snaps feet to the lid; its visual fold ends there too. */
  landOnCarton(crate: Crate): void {
    if (crate.carton) pressMilkCarton(crate.carton);
  }

  /** Visual sole contact starts above the immutable cube's physical lid. */
  pressCartonTops(feet: THREE.Vector3, sole: { x: number; z: number }, verticalSpeed: number): void {
    if (verticalSpeed > 0) return;
    for (const c of this.crates) {
      if (!c.carton || !c.alive || c.pending || c.carton.covered) continue;
      const clearance = feet.y - c.box.max.y;
      const overlapX = Math.min(feet.x+sole.x,c.box.max.x)-Math.max(feet.x-sole.x,c.box.min.x);
      const overlapZ = Math.min(feet.z+sole.z,c.box.max.z)-Math.max(feet.z-sole.z,c.box.min.z);
      // Match the existing 8 cm sole-support margin: merely grazing a
      // neighbouring carton with the broad movement box is not weight on it.
      if (clearance < -.08 || clearance > CRATE_SIZE*CARTON_TOP_HEIGHT || overlapX < .08 || overlapZ < .08) continue;
      // Account for the gable hinge sitting 0.007 body-heights inside the
      // bevel. Its highest point follows the sole, with only 2 mm clearance.
      pressMilkCarton(c.carton, Math.max(0,clearance+CRATE_SIZE*.007-.002));
    }
  }

  private settleCrates(dt: number): void {
    // Nothing can START falling unless a crate has just left the stack, so the
    // footprint scan below (every crate against every other) only runs on the
    // frames that can matter: the count changed, or something is still on its
    // way down. A level with a few hundred crates would otherwise pay for the
    // whole n^2 sweep every frame to discover that nothing moved.
    let live = 0;
    for (const c of this.crates) if (c.alive && !c.pending && !c.held) live++;
    const changed = live !== this.settleLiveCrates;
    this.settleLiveCrates = live;
    if (!changed && this.settleFalling === 0) return;
    // Solve from one immutable tick snapshot. Mutating a lower crate before a
    // later upper crate inspected it made top-first and bottom-first component
    // arrays start falling on different ticks, diverging replays and rail
    // rebuild timing even though their authored geometry was identical.
    const snapshot = this.crates.map((crate) => ({
      crate,
      x: crate.mesh.position.x,
      y: crate.mesh.position.y,
      z: crate.mesh.position.z,
      base: crate.box.min.y,
      top: crate.box.max.y,
      fallVel: crate.fallVel,
      solid: crate.alive && !crate.pending && !crate.held,
    }));
    const plans: {
      crate: Crate;
      y: number;
      fallVel: number | undefined;
      moving: boolean;
      sound: "bounce" | "land" | null;
    }[] = [];
    let falling = 0;
    for (const state of snapshot) {
      const c = state.crate;
      if (!state.solid || c.nitro || c.drift) continue;
      const myBase = state.base;
      const halfHeight = (c.box.max.y - c.box.min.y) / 2;
      // the highest thing under this crate's footprint, and WHAT it is
      let rest = (c.mesh.userData.groundBaseY as number | undefined) ?? myBase;
      if (c.chute) rest = c.chute.belt.topY;
      let restOn: Crate | null = null;
      for (const support of snapshot) {
        if (support.crate === c || !support.solid) continue;
        if (
          Math.abs(support.x - state.x) > CRATE_SIZE * .625 ||
          Math.abs(support.z - state.z) > CRATE_SIZE * .625
        )
          continue;
        const top = support.top;
        if (top <= myBase + 0.02 && top > rest) {
          rest = top;
          restOn = support.crate;
        }
      }
      // Rising off a bounce: skip the landing test entirely, or the box would
      // re-land on the very frame it launched and never get off the pad.
      const rising = state.fallVel !== undefined && state.fallVel < 0;
      if (!rising && myBase <= rest + 0.01) {
        if (state.fallVel === undefined) continue; // already seated: nothing to do
        if (restOn && (restOn.bouncy || restOn.metalBounce)) {
          // AN ARROW CRATE THROWS BACK WHATEVER LANDS ON IT. The launch is a
          // FIXED speed rather than the speed it arrived at, so the hop is the
          // same height every time: the box neither damps out nor runs away,
          // it just bounces there. Which is what an arrow crate is for.
          const seatedY = rest + halfHeight;
          // TUNING.crateHopSpeed sets the height, and with it the PERIOD —
          // the window you time a jump through. 0 parks the box on the pad.
          if (TUNING.crateHopSpeed <= 0) {
            plans.push({
              crate: c,
              y: seatedY,
              fallVel: undefined,
              moving: false,
              sound: null,
            });
            continue;
          }
          const velocity = -TUNING.crateHopSpeed + TUNING.crateHopGravity * dt;
          plans.push({
            crate: c,
            y: Math.max(rest + halfHeight, seatedY - velocity * dt),
            fallVel: velocity,
            moving: true,
            sound: "bounce",
          });
          falling++;
          // this plan integrates the first airborne sample immediately
        } else {
          // touchdown: seat it exactly, and let the tally know it moved
          plans.push({
            crate: c,
            y: rest + halfHeight,
            fallVel: undefined,
            moving: false,
            sound: "land",
          });
          continue;
        }
        continue;
      }
      // in the air with a gap under it: fall
      falling++;
      const velocity = (state.fallVel ?? 0) + TUNING.crateHopGravity * dt;
      plans.push({
        crate: c,
        y: Math.max(rest + halfHeight, state.y - velocity * dt),
        fallVel: velocity,
        moving: true,
        sound: null,
      });
    }
    for (const plan of plans) {
      const p = plan.crate.mesh.position;
      const moved = Math.abs(p.y - plan.y) > 1e-9;
      p.y = plan.y;
      plan.crate.fallVel = plan.fallVel;
      plan.crate.mesh.userData.baseY = p.y;
      plan.crate.box.setFromCenterAndSize(
        p.clone(),
        plan.crate.box.getSize(new THREE.Vector3()),
      );
      if (moved) this.cartonStacksDirty = true;
      if (moved || plan.moving || plan.sound !== null)
        this.crateRailsDirty = true;
      if (plan.sound === "bounce") sfx.play("crateBounce", 0.5, 0.95);
      else if (plan.sound === "land") sfx.play("crateBounce", 0.35, 1.15);
    }
    this.settleFalling = falling;
  }

  private playNearbySound(name:string,at:{x:number;y:number;z:number},volume:number,rate:number,range:number):void {
    // Courses can run along any axis. Fade local mechanisms to silence in 3D
    // before they reach the normal SFX bus and its user volume setting.
    const listener=this.playerPos;
    const distance=Math.hypot(at.x-listener.x,at.y-listener.y,at.z-listener.z);
    const gain=Math.max(0,1-distance/range)**2;
    if(gain>0)sfx.play(name,volume*gain,rate);
  }

  breakCrate(crate: Crate, force = false): void {
    crate.lostToBlast = undefined; // (what breaks it this time says how; only a blast marks it so)
    this.crateRailsDirty = true; // the ledge this box was part of just changed
    // Ordinary attacks leave metal-family crates intact: the '!' switch fires instead, the
    // metal arrow crate just shrugs it off. Outline ghosts aren't there yet.
    if (crate.bang) {
      this.triggerBang(crate);
      if(!force)return;
    }
    if (crate.nitroBang) {
      this.triggerBang(crate);
      if(!force)return;
    }
    if (crate.pending || !force && (crate.metalBounce || crate.metal)) return;
    if (!crate.alive) return;
    crate.alive = false;
    this.cartonStacksDirty = true;
    if (crate.carton) {
      crate.carton.pressTarget = 0;
      crate.carton.pressTime = .12;
      crate.carton.velocity = -10;
    }
    // Keep the body at full size for the impact render interval, allowing
    // the gable and interpolated feet to reach the lid together before pop.
    if (crate.art) {
      this.shatterCrateArt(crate.art, crate.mesh, crate.box);
    } else this.pops.push({ obj: crate.mesh, t: 0.12 + (crate.carton ? CONST.fixedStep : 0) });
    if(force&&(crate.metal||crate.metalBounce||crate.bang||crate.nitroBang)){
      sfx.play('crunch',.9,.65);const p=crate.mesh.position;
      puffs.burst('dustLandHeavy',p.x,p.y+.3,p.z,{surface:'metal',strength:1.4,count:8});
    }else sfx.play(Math.random() < 0.5 ? "crateBreak1" : "crateBreak2", 0.8);
  }

  private shatterCrateArt(art: CrateArt, mesh: THREE.Mesh, box: THREE.Box3): void {
    mesh.visible = false;
    const at = box.getCenter(new THREE.Vector3());
    this.crateEffects.emit(art.kind, at, art.size, mesh.userData.groundBaseY ?? box.min.y,
      false, art.shell.material as THREE.MeshStandardMaterial);
  }

  private smashChaseHazard(object:THREE.Object3D,box:THREE.Box3):void {
    const at=box.getCenter(new THREE.Vector3());
    object.visible=false;box.makeEmpty();sfx.play('crunch',1,.55);
    puffs.burst('dustLandHeavy',at.x,at.y,at.z,{surface:'stone',strength:4,count:16,ambient:true});
  }

  /** A boulder crushes all material crate families; uncounted metal stays uncounted. */
  crushCrate(crate:Crate):boolean {
    if(!crate.alive||crate.pending)return false;
    if(crate.nitro||crate.tnt){this.detonate(crate);return true;}
    const counted=!crate.metal&&!crate.metalBounce&&!crate.bang&&!crate.nitroBang;
    this.breakCrate(crate,true);
    if(!crate.alive&&counted)this.blastBroken.push(crate);
    return !crate.alive;
  }

  /** One non-destructive stomp/head-bump on a five-hit wood crate. */
  hitMultiCrate(crate: Crate): number {
    if (!crate.alive || !crate.multiHit || crate.pending)
      return crate.hitsRemaining ?? 0;
    const remaining = Math.max(0, (crate.hitsRemaining ?? 5) - 1);
    crate.hitsRemaining = remaining;
    crate.hitPulse = 0.14;
    if (crate.art) { this.syncCrateArt(crate); pulseCrateArt(crate.art); }
    if (crate.woodCrate) setWoodCrateState(crate.woodCrate, remaining, !!crate.pending, crate.ttOrigMap !== undefined);
    return remaining;
  }

  private syncCrateArt(c: Crate): void {
    if (c.art) setCrateArtState(c.art, { pending: c.pending, used: c.bangUsed,
      hits: c.hitsRemaining, fuse: c.fuse, timeSecs: c.timeSecs, boost: c.boost, run: c.ttOrigMap !== undefined });
  }

  /** Presentation-only contact response; never moves the collision cube. */
  bounceCrateArt(c: Crate, strength = 1): void {
    if (c.art && c.alive && !c.pending) pulseCrateArt(c.art, strength);
  }

  // Repaint a crate's face in place (both '!' switches when they go spent).
  // Handles the per-face material list the arrow crates carry.
  private setCrateFace(
    crate: Crate,
    map: THREE.CanvasTexture,
    shade: number,
  ): void {
    this.syncCrateArt(crate);
    const face = crate.pending && crate.realMat ? crate.realMat : crate.mesh.material;
    const mats = Array.isArray(face) ? face : [face];
    for (const m of mats as THREE.MeshLambertMaterial[]) {
      m.map = map;
      m.emissive?.setScalar(0);
      m.color.setScalar(shade);
      m.needsUpdate = true;
    }
  }

  // '!' SWITCH — either colour, one-shot. The METAL one materializes the
  // outline crates wired to it (those sharing an editor group anywhere up its
  // chain; a switch with no group fires every ungrouped outline). The GREEN one
  // sets off every nitro on the map, safely, classic rules.
  //
  // Neither one BREAKS. The box stays where it is, still solid, still something
  // you can land on, and its face goes blank metal so a spent switch reads as
  // spent at a glance. The green one used to pop like a wooden crate, which
  // meant using it also deleted whatever you were standing on.
  triggerBang(crate: Crate): void {
    if (!crate.alive || crate.bangUsed || crate.pending) return;
    if (!crate.bang && !crate.nitroBang) return;
    crate.bangUsed = true;
    this.bounceCrateArt(crate, .7);
    this.setCrateFace(crate, this.metalPlainTexture(), 0.8);
    if (crate.nitroBang) {
      for (const c of this.crates) if (c.alive && c.nitro) this.detonate(c, true);
      sfx.play("crateBreak1", 0.6, 1.2);
      return;
    }
    this.activateOutlines(
      crate.groupIds && crate.groupIds.length > 0 ? crate.groupIds : null,
    );
    sfx.play("crateBreak1", 0.6, 1.4);
  }

  // Swap outline ghosts for the real crates. `filter` = group ids that count
  // as wired; null = only outlines with no group of their own.
  private activateOutlines(filter: number[] | null): void {
    for (const c of this.crates) {
      if (!c.pending) continue;
      const ids = c.groupIds ?? [];
      const wired =
        filter === null
          ? ids.length === 0
          : ids.some((id) => filter.includes(id));
      if (wired) this.setCratePending(c, false);
    }
    this.syncOutlinedSurfaces();
  }

  // Flip a crate between ghost (outline) and real — both faces are kept so
  // level resets and checkpoint restores can flip it back.
  private setCratePending(c: Crate, pending: boolean): void {
    if (c.pending !== pending) this.cartonStacksDirty = true;
    c.pending = pending;
    this.syncCrateArt(c);
    if (!c.wasOutline) return;
    if (c.realMat && c.ghostMat)
      c.mesh.material = pending ? c.ghostMat : c.realMat;
    if (c.ghostEdges) c.ghostEdges.visible = pending;
    if (c.woodCrate) setWoodCrateState(c.woodCrate, c.hitsRemaining ?? 5, pending, c.ttOrigMap !== undefined);
    if (c.explosiveBundle) updateExplosiveBundle(c.explosiveBundle, c.fuse, this.time, pending);
  }

  lightFuse(c: Crate): void {
    if (c.alive && c.tnt && !c.pending && c.fuse === undefined) {
      c.fuse = CONST.tntFuse;
      this.syncCrateArt(c); this.bounceCrateArt(c, .65);
      if (c.art) updateCrateArt(c.art, 0, this.time);
      if (c.explosiveBundle) updateExplosiveBundle(c.explosiveBundle, c.fuse, this.time);
    }
  }

  // Blow up a nitro/TNT box: expanding blast that chains neighbors, breaks
  // normal crates, kills enemies, and (checked player-side) kills the rider.
  // safe=true (the player spun/slammed it themselves) spares the rider — but
  // anything it CHAINS detonates unsafe, so popping a stack up close is a risk.
  detonate(c: Crate, safe = false): void {
    if (!c.alive) return;
    this.minefields?.triggerAt(c.mesh.position);
    this.crateRailsDirty = true;
    this.cartonStacksDirty = true;
    c.alive = false;
    c.fuse = undefined;
    c.mesh.visible = false;
    const center = c.mesh.position.clone();
    if (c.concealed) center.y = c.box.max.y; // throw the soil burst above the ground
    const radius = c.tnt ? TUNING.tntRadius : TUNING.nitroRadius;
    const ex = { center, t: 0, radius, safe };
    this.explosions.push(ex);
    sfx.play("tntBoom", 0.9);
    // The puff cloud carries the crate's temperament: TNT goes up fiery
    // yellow-into-red, nitro in the same bang gone radioactive green. Chained
    // crates each fire their own burst, so a stack reads as a rolling series.
    // Strength 1 on purpose: the studio previews at 1, so the numbers that
    // were dialled by eye are the numbers that play. Anything above it would
    // quietly inflate the throw and the count past what was approved.
    // Keep the original Gouraud fire/smoke behind the newer painted burst.
    puffs.burst(c.tnt || c.concealed ? "boomTnt" : "boomNitro", center.x, center.y + 0.2, center.z, {});
    if (c.art) this.crateEffects.emit(c.art.kind, center, c.art.size, c.mesh.userData.groundBaseY ?? c.box.min.y, true, c.art.shell.material as THREE.MeshStandardMaterial);
    // It counts. The player drains this list every step and tallies it the
    // same way it tallies blast debris (crateReward pays nothing for an
    // explosive, so this is a count and a score, not a prize).
    this.blastBroken.push(c);
  }

  consumeBowlingHits(): number {
    const count = this.bowlingHits;
    this.bowlingHits = 0;
    return count;
  }

  consumeBlastBroken(): Crate[] {
    if (this.blastBroken.length === 0) return NO_BROKEN_CRATES;
    const b = this.blastBroken;
    this.blastBroken = [];
    return b;
  }

  killEnemy(enemy: Enemy, fling?: THREE.Vector3, spinToken?: object, slamToken?: object, cause?: "stomp" | "slide"): boolean {
    if(!enemy.alive || enemy.kind==='crossing' || (enemy.kind === 'press' && !slamToken))return false;
    if (enemy.kind==='shutters' && enemy.state==='sealed')return false;
    // The guard also stops thrown foes, blasts and environmental crushes.
    if (enemy.kind==='guard' && (slamToken || (cause!=='stomp' && cause!=='slide'))) return false;
    enemy.alive = false;
    enemy.touchHurt=enemy.spinRecoil=enemy.slamKill=enemy.spinKill=enemy.meleeKill=enemy.stompKill=false;
    enemy.box.makeEmpty();
    enemy.mind.targetBox.makeEmpty();
    enemy.mind.previousBox.makeEmpty();
    enemy.mind.contactBox.makeEmpty();
    enemy.attackBox?.makeEmpty();
    enemy.mind.otherHand.makeEmpty();
    enemy.signal?.hide();
    const held = dropBox(enemy);
    if (held) {
      // What it held falls from where it is; over nothing it falls where the bot stood, so that nobody loses it. Dropped, a TNT burns.
      const at = held.mesh.position, under = this.nearbyFloorY(at.x, at.z, enemy.baseY);
      if (under === null || Math.abs(under - enemy.baseY) > .3) {
        at.x = enemy.group.position.x; at.z = enemy.group.position.z;
        held.box.setFromCenterAndSize(at, new THREE.Vector3(CRATE_SIZE, CRATE_SIZE, CRATE_SIZE));
      }
      this.settleLiveCrates = -1; this.lightFuse(held);
    }
    // A defeated turret is no longer a visible/legible source. Its already-
    // fired orange orbs must not keep attacking from nowhere for 3.4 seconds.
    this.clearProjectilesFrom(enemy);
    playEnemySound(enemy, "defeat", this.playerPos);
    if (enemy.kind === "turtle") {
      // The spring is a reusable gameplay surface with a fixed landing plane.
      enter(enemy,"shell");
      const box = new THREE.Box3().setFromCenterAndSize(
        new THREE.Vector3(0,.7,0), new THREE.Vector3(1.65,1.4,2));
      box.applyMatrix4(new THREE.Matrix4().makeRotationY(enemy.group.rotation.y).setPosition(enemy.group.position));
      enemy.shell = {box,lastSpin:spinToken,lastSlam:slamToken};
      this.updateEnemyVisual(enemy,0,0);
      return true;
    }
    enter(enemy, enemy.state==="overboard" ? "overboard" : cause === "stomp" ? "stomped" : "removed");
    enemy.mind.warning=enemy.mind.radius=0;
    enemy.mind.locked=enemy.mind.sweeping=false;
    if (enemy.kind==='sweeper'||enemy.kind==='spinner'||enemy.kind==='pulse'||enemy.kind==='cable'||
        enemy.kind==='jet'||enemy.kind==='nest'||enemy.kind==='fuse'){
      this.updateEnemyVisual(enemy,0,0);
    }
    // Only a live secondary projectile keeps interacting after the hit.
    enemy.group.visible = !!fling || !!enemy.bot;
    if (enemy.bot && !fling) puffs.burst("enemyPoof",enemy.group.position.x,enemy.baseY+.35,enemy.group.position.z,{});
    if (fling) {
      enemy.mind.bowling = spinToken !== undefined;
      enemy.flungVel = fling.clone();
      enemy.flungT = 0;
      sfx.play("fruitSpun", .8);
    }
    return true;
  }
  /** A fresh attack removes the trampoline and reuses ordinary enemy debris. */
  flingTurtleShell(enemy: Enemy, velocity: THREE.Vector3): void {
    if (enemy.alive || !enemy.shell) return;
    enemy.shell = undefined;
    enemy.state = "shell-flung";
    enemy.mind.bowling = true;
    enemy.flungVel = velocity.clone(); enemy.flungT = 0;
    sfx.play("fruitSpun", .8);
  }


  // Broken (spun/stomped) like a normal box; banks the respawn point and a
  // snapshot of exactly which crates are broken + the counter at this moment.
  activateCheckpoint(
    cp: Checkpoint,
    cratesBroken: number,
    fruit = 0,
    points = 0,
    impact: 'pop' | 'smash' | 'silent' = 'pop',
  ): void {
    const firstHit = !cp.active;
    cp.active = true;
    Object.assign(cp, this.bankCheckpointSnapshot(cp.spawnPos, cratesBroken, fruit, points));
    this.enemyLessonMounted=false;
    this.activeCheckpoint = cp;
    if (impact === 'silent') return; // Lab navigation is not a physical contact.
    if (firstHit && impact === 'smash' && cp.art) {
      this.shatterCrateArt(cp.art, cp.mesh, cp.box);
    } else if (firstHit) {
      cp.mesh.scale.setScalar(1);
      this.pops.push({ obj: cp.mesh, t: 0.12 });
    }
    sfx.play("lifeGet", 0.8);
  }

  /** A cleared bonus banks the supported return point without adding a box. */
  activateBonusCheckpoint(
    position: THREE.Vector3,
    cratesBroken: number,
    fruit: number,
    points: number,
  ): void {
    this.setBonusPlatformLocked(true);
    this.bankCheckpointSnapshot(position, cratesBroken, fruit, points);
  }

  private bankCheckpointSnapshot(
    position: THREE.Vector3,
    cratesBroken: number,
    fruit: number,
    points: number,
  ): CheckpointSnapshot {
    const snapshot: CheckpointSnapshot = {
      spawnPos: position.clone(),
      savedAlive: this.crates.map(c => c.alive),
      savedPending: this.crates.map(c => !!c.pending),
      savedBangUsed: this.crates.map(c => !!c.bangUsed),
      savedHitsRemaining: this.crates.map(c => c.hitsRemaining),
      savedFuse: legacyCheckpointFuseReplay() ? undefined : this.crates.map(c => c.fuse),
      savedSpinBridges: this.spinBridges.map(bridge => bridge.activated),
      savedSetPieces: this.setPieces.happened(),
      savedCratesBroken: cratesBroken,
      savedFruit: fruit,
      savedPoints: points,
    };
    this.currentSpawn.copy(position);
    this.activeCheckpoint = snapshot;
    return snapshot;
  }

  // A '!' switch's face follows its bangUsed flag — both colours of switch, and
  // the green one carries an emissive glow that has to come back with it.
  private restoreBangFace(c: Crate): void {
    if (!c.bang && !c.nitroBang) return;
    if (c.bangUsed) {
      this.setCrateFace(c, this.metalPlainTexture(), 0.8);
      return;
    }
    this.setCrateFace(
      c,
      c.bang ? this.bangTexture() : this.nitroBangTexture(),
      1,
    );
    if (c.nitroBang)
      for (const m of (
        Array.isArray(c.mesh.material) ? c.mesh.material : [c.mesh.material]
      ) as THREE.MeshLambertMaterial[])
        m.emissive?.setHex(0x0c3a16);
  }

  private restoreTntFace(c: Crate): void {
    this.syncCrateArt(c);
    if (c.explosiveBundle) {
      c.mesh.userData.digit = undefined;
      updateExplosiveBundle(c.explosiveBundle, c.fuse, this.time, !!c.pending);
      return;
    }
    if (c.tnt && c.mesh.userData.digit !== undefined) {
      c.mesh.userData.digit = undefined;
      (c.mesh.material as THREE.MeshLambertMaterial).map =
        this.tntTexture("TNT");
    }
  }

  private restoreMultiHitFace(c: Crate): void {
    if (!c.multiHit) return;
    c.hitPulse = 0;
    if (c.art) { c.art.pulse = 0; this.syncCrateArt(c); updateCrateArt(c.art, 0, this.time); }
    c.mesh.scale.setScalar(1);
    if (c.woodCrate) setWoodCrateState(c.woodCrate, c.hitsRemaining ?? 5, !!c.pending, c.ttOrigMap !== undefined);
  }

  // Soft reset (death): restore the crate world to the last checkpoint's
  // snapshot — boxes broken before it stay broken, boxes broken after it come
  // back; banked checkpoints stay consumed. Hard reset (R / new run) revives
  // everything and relights every checkpoint box.
  reset(hard: boolean): void {
    this.vortex?.reset();
    this.minefields?.reset();
    if (this.roadTraffic) {
      const from = hard ? this.spawnPos : this.currentSpawn;
      this.roadTraffic.reset(this.downhillRoad!.locate(from.x, from.z, -1, { s: 0, u: 0 }).s);
    }
    this.skateCollectathon?.reset(hard);
    this.spinBridges.forEach((bridge, index) => bridge.restore(
      !hard && this.activeCheckpoint ? this.activeCheckpoint.savedSpinBridges?.[index] ?? false : false));
    this.syncSpinBridgeFloors();
    this.boss?.reset(hard);
    this.cancelBonusEntry();
    this.discardedBoards.clear(); // no debris from the previous life/run
    this.crateEffects.clear();
    this.breakableScenery.reset(hard);
    if (hard) for (const can of this.trashcans) can.reset();
    if (hard) this.lostBoard?.reset();
    // Hard reset restores the committed crystal baseline and clears any
    // materialized run-local gem; a soft death keeps current-run pickups.
    if (hard) {
      this.clockLocked = false;
      for (const gem of this.colouredGemPickups) gem.collectedThisRun = false;
      if (this.crystalPickup) {
        // A fresh run restores the durable campaign baseline. An uncommitted
        // crystal comes back; one already banked in a previous run remains
        // absent, including when a second player hard-resets this same Level.
        this.crystalPickup.collected = this.committedCrystal;
        this.crystalPickup.group.visible = !this.committedCrystal;
      }
      // the trial stopwatch reappears — a fresh run can opt in again
      if (this.clockPickup && !this.timeTrial) {
        this.clockPickup.collected = false;
        this.clockPickup.group.visible = this.runModesOn;
      }
      // ...and so does the combo orb
      if (this.comboOrb && !this.comboRun) {
        this.comboOrb.collected = false;
        this.comboOrb.group.visible = this.runModesOn;
      }
      if (this.gemG) {
        Level.disposeCollectible(this.gemG);
        this.gemG = null;
        this.gemPickup = null;
      }
    }
    this.pops.length = 0;
    this.explosions.length = 0;
    this.blastBroken.length = 0;
    this.bowlingHits = 0;
    for (const gate of this.trickGates) {
      gate.unlocked = false;
      gate.seal.visible = true;
      gate.ring.scale.setScalar(1);
    }
    for (const value of this.trickRails) {
      value.unlocked = false;
      value.styled = false;
      value.rail.grindable = false;
    }
    this.syncTrickPrimitives(new Set<DeckTrickKind>(), false);

    if (!hard && this.activeCheckpoint) {
      const cpSnap = this.activeCheckpoint;
      this.crates.forEach((c, i) => {
        c.alive = cpSnap.savedAlive[i];
        c.mesh.visible = cpSnap.savedAlive[i] && (!c.concealed || EDITOR_BUILD);
        c.mesh.scale.setScalar(1);
        c.fuse = undefined;
        c.hitsRemaining = c.multiHit
          ? (cpSnap.savedHitsRemaining?.[i] ?? 5)
          : undefined;
        this.restoreCrateHome(c);
        // A TNT he had lit before he banked goes on burning, and takes what it would have taken: it was his already.
        // (Not one beside the place he comes back to, nor one that is in a robot's arms again.)
        if (c.alive && !c.cargo && c.mesh.position.distanceTo(cpSnap.spawnPos) > CHECKPOINT_FUSE_CLEAR) c.fuse = cpSnap.savedFuse?.[i];
        this.restoreTntFace(c);
        this.restoreMultiHitFace(c);
        this.setCratePending(c, cpSnap.savedPending?.[i] ?? !!c.pending);
        c.bangUsed = cpSnap.savedBangUsed?.[i] ?? c.bangUsed;
        this.restoreBangFace(c);
      });
    } else {
      for (const c of this.crates) {
        c.alive = true;
        c.mesh.visible = !c.concealed || EDITOR_BUILD;
        c.mesh.scale.setScalar(1);
        c.fuse = undefined;
        c.hitsRemaining = c.multiHit ? 5 : undefined;
        this.restoreCrateHome(c);
        this.restoreTntFace(c);
        this.restoreMultiHitFace(c);
        // outlines return to ghosts, switches re-arm
        this.setCratePending(c, !!c.wasOutline);
        c.bangUsed = false;
        this.restoreBangFace(c);
      }
    }

    for (const tide of this.tides) tide.reset();
    for (const c of this.crates) if (c.art) {
      c.art.pulse = 0; this.syncCrateArt(c); updateCrateArt(c.art, 0, this.time);
    }
    this.syncOutlinedSurfaces();

    // the settle gate is a live COUNT — force the next scan so a restored
    // stack is re-evaluated rather than compared against a stale tally
    this.settleLiveCrates = -1;
    this.settleFalling = 0;
    this.refreshCartonTops(true);
    this.crateRailsDirty = true; // every box is back where it started

    for (const e of this.enemies) {
      e.alive = true;
      e.group.visible = e.alive;
      e.flungT = undefined;
      e.flungVel = undefined;
      // Restore one immutable full spawn point. Reconstructing it from live
      // patrol values alone loses the authored height and cross-axis offset.
      if (e.homePosition) e.group.position.copy(e.homePosition);
      else {
        if (e.homeX !== undefined) e.group.position.x = e.homeX;
        if (e.homeZ !== undefined) e.group.position.z = e.homeZ;
        if (e.axis === "z") e.group.position.z = (e.x0 + e.x1) / 2;
        else e.group.position.x = (e.x0 + e.x1) / 2;
      }
      this.resetEnemyVisual(e); // pose + FSM back to start (handles y/rotation/scale)
    }
    this.clearProjectiles();

    for (const st of this.stones) {
      st.crushed=false;st.mesh.visible=true;
      if (st.axis === "x")
        st.mesh.position.set(
          ((st.x0 ?? st.x) + (st.x1 ?? st.x)) / 2,
          st.mesh.position.y,
          st.z ?? st.mesh.position.z,
        );
      else
        st.mesh.position.set(st.x, st.mesh.position.y, (st.z0 + st.z1) / 2);
      st.dir = 1;
    }
    for (const value of this.grindosauri) value.reset();

    // Floating wumpa always comes back (the fruit counter reverts with the
    // checkpoint snapshot, so it stays collectable).
    for (const p of this.pickups) {
      p.alive = true;
      p.magnetOwner = undefined;
      p.mesh.visible = true;
    }

    for (const cp of this.checkpoints) {
      cp.mesh.scale.setScalar(1);
      if (cp.art) { cp.art.pulse = 0; updateCrateArt(cp.art, 0, 0); }
      if (hard) {
        cp.active = false;
        cp.mesh.visible = true;
      } else {
        cp.mesh.visible = !cp.active; // consumed checkpoints stay broken
      }
    }

    if (hard) {
      this.activeCheckpoint = null;
      this.enemyLessonMounted=false;
      this.currentSpawn.copy(this.spawnPos);
      this.setBonusPlatformLocked(false);
    }

    for(const crusher of this.crushers){crusher.crushed=false;crusher.mesh.visible=true;if(crusher.frame)crusher.frame.visible=true;}
    for(const pendulum of this.pendulums){pendulum.crushed=false;pendulum.pivot.visible=true;if(pendulum.frame)pendulum.frame.visible=true;}

    // Crumble pads grow back whole.
    for (const c of this.crumbles) this.restoreCrumble(c);
    for (const cv of this.conveyors) cv.uvOffset = 0;
    this.updateConveyors(0);
    // Timed steps run on the level clock, which a reset does not stop: put
    // each back in its state for this moment at once, quietly.
    this.syncPhasePads(false);
    this.updateSlotSteps(false);
    // Travelling rails back to their build position (nodes AND visual).
    for (const mr of this.movingRails) {
      // The river clock continues through a checkpoint retry. Preserve
      // the current spacing instead of stacking every float at its centre.
      if (mr.rail.floating) {
        mr.lastDelta.set(0, 0, 0);
        continue;
      }
      MR_DELTA.copy(mr.object.position).negate();
      if (MR_DELTA.lengthSq() > 1e-12) {
        mr.object.position.set(0, 0, 0);
        mr.rail.translate(MR_DELTA);
      }
    }
    // ...and travelling rope anchors.
    for (const rs of this.ropeSwings) {
      rs.anchorVel.set(0, 0, 0);
      if (!rs.travel) continue;
      MR_DELTA.copy(rs.travel.base).sub(rs.anchor);
      rs.anchor.add(MR_DELTA);
      rs.pivot.position.add(MR_DELTA);
    }

    // Sky-bridge ropes restring taut.
    for (const r of this.ropes) {
      r.state = "idle";
      r.t = 0;
      r.active = false;
      for (let i = 0; i < r.rest.length; i++) r.rail.points[i].copy(r.rest[i]);
      r.rail.invalidateQueryBounds();
      for (const s of r.segs) s.visible = true;
      this.syncRope(r);
    }

    // Boulder: back to its mark a fair headstart behind wherever you respawn,
    // waiting for you to move before it rolls again.
    if(this.boulder?.course){
      this.chaseLightning?.reset();this.boulder.course.reset(this.currentSpawn,hard);this.boulder.st=this.boulder.course.stone;this.boulder.active=false;this.boulder.falling=false;
    } else if (this.boulder) {
      const b = this.boulder;
      b.active = false;
      b.falling = false;
      b.fallV = 0;
      b.triggerZ = this.currentSpawn.z + 5;
      const bz = this.currentSpawn.z - 39;
      b.st.mesh.position.set(0, this.boulderGroundY(bz) + b.st.r * 0.92, bz);
      b.st.mesh.rotation.set(0, 0, 0);
      b.st.mesh.visible = true;
      b.st.box.makeEmpty();
    }
    this.resetSetPieces(hard);
    // Reset can run inside a catch-up fixed step, before any renderer pass.
    // Publish restored mover/crumble/phase transforms immediately so every
    // subsequent ground ray sees the reset world rather than stale matrices.
    this.root.updateMatrixWorld(true);
    this.ropeBridges.reset();
    this.syncSurfaceEdgeRails();
    this.meshSideCollisions.resetMotion();
  }

  // ---------------------------------------------------------------- build --

  // ---- "JUNGLE RUINS" ------------------------------------------------------
  // The corridor level, and the one every other level's furniture came from.
  // One route, walled the whole way: mossy berms at the path edge, a solid
  // earth bank behind them, a standing wall of canopy above that. You can see
  // out; you can never leave.
  //
  // The floor is never flat and never straight. Every walkable strip is a
  // displaced plane riding a SPINE — one shared centreline that drifts left and
  // right and rolls up and down across the whole level, with faster local bumps
  // on top of it. Strips, berms, earth bank, planting, and the camera lane all
  // read that same spine, so they bend together and every join stays flush.
  // Through the temple the spine relaxes to dead straight, because built
  // masonry takes over from ground, and again at the finish landing.
  //
  // Three beats, in the order the reference art suggests: undergrowth pit hops,
  // a fallen trunk grind over a ravine, then a stepped temple climb onto a ruin
  // terrace and back down. About a third the length of the course it replaces.

  /**
   * Keep the original 740 m sand/depth surface and native coastal boundary,
   * then build the extended sunny route through the shared component toolkit.
   */
  private buildBeachsideGameplayOverlay(): void {
    const { SUNNY_BEACH_LEVEL } = levelSources();
    this.buildCustom(SUNNY_BEACH_LEVEL);
    // This native course also owns the exact source sand and coastal boundary.
    // Native capture includes those surfaces alongside every editable prop.
    this.builtFromData = null;
    this.decorLog.push(...structuredClone(SUNNY_BEACH_LEVEL.components.filter(c=>c.t==='decor')));
    this.sceneryCaptureGroups.push(...structuredClone((SUNNY_BEACH_LEVEL.groups??[]).filter(g=>g.id===80)));
  }

  private buildBeachsideCliffCollision(): void {
    // Stonecliff is presentation-only in Unity. One continuous invisible
    // authored face at lateral 8.42m owns gameplay; short overlapping AABBs
    // retain that curved boundary without ever raycasting the source mesh.
    const lateral = 8.42;
    const halfThickness = 0.38;
    const step = 4;
    for (let distance = 0; distance < BEACHFRONT_COURSE_LENGTH; distance += step) {
      const end = Math.min(BEACHFRONT_COURSE_LENGTH, distance + step);
      const a = beachfrontPointAtDistance(distance, lateral);
      const b = beachfrontPointAtDistance(end, lateral);
      a[0] = -a[0];
      b[0] = -b[0];
      this.walls.push(
        new THREE.Box3(
          new THREE.Vector3(
            Math.min(a[0], b[0]) - halfThickness,
            -12,
            Math.min(a[2], b[2]) - halfThickness,
          ),
          new THREE.Vector3(
            Math.max(a[0], b[0]) + halfThickness,
            12,
            Math.max(a[2], b[2]) + halfThickness,
          ),
        ),
      );
    }
  }

  private buildBeachsideCoastContainment(
    shore: readonly ShoreSample[],
  ): void {
    if (shore.length < 2) return;
    const coastPoint = (
      index: number,
      nextIndex: number,
      fraction: number,
      seaward: number,
    ): THREE.Vector3 => {
      const a = shore[index];
      const b = shore[nextIndex];
      let sx = THREE.MathUtils.lerp(a.sx, b.sx, fraction);
      let sz = THREE.MathUtils.lerp(a.sz, b.sz, fraction);
      const length = Math.hypot(sx, sz) || 1;
      sx /= length;
      sz /= length;
      return new THREE.Vector3(
        THREE.MathUtils.lerp(a.x, b.x, fraction) + sx * seaward,
        0,
        THREE.MathUtils.lerp(a.z, b.z, fraction) + sz * seaward,
      );
    };
    const segments: ContinuousCoastSegment[] = [];
    const addSegment = (
      a: THREE.Vector3,
      b: THREE.Vector3,
      outwardX: number,
      outwardZ: number,
    ): void => {
      let tx = b.x - a.x;
      let tz = b.z - a.z;
      const length = Math.hypot(tx, tz);
      if (length < 1e-5) return;
      tx /= length;
      tz /= length;
      let nx = -tz;
      let nz = tx;
      if (nx * outwardX + nz * outwardZ < 0) {
        nx = -nx;
        nz = -nz;
      }
      segments.push({
        ax: a.x,
        az: a.z,
        bx: b.x,
        bz: b.z,
        dx: b.x - a.x,
        dz: b.z - a.z,
        tx,
        tz,
        length,
        lengthSq: length * length,
        minX: Math.min(a.x, b.x),
        maxX: Math.max(a.x, b.x),
        minZ: Math.min(a.z, b.z),
        maxZ: Math.max(a.z, b.z),
        fallbackNx: -nx,
        fallbackNz: -nz,
      });
    };

    const hazardNear: THREE.Vector3[] = [];
    const hazardFar: THREE.Vector3[] = [];
    for (let index = 0; index < shore.length - 1; index++) {
      const span = Math.hypot(
        shore[index + 1].x - shore[index].x,
        shore[index + 1].z - shore[index].z,
      );
      const steps = Math.max(1, Math.ceil(span / 0.5));
      for (let stepIndex = 0; stepIndex < steps; stepIndex++) {
        const u0 = stepIndex / steps;
        const u1 = (stepIndex + 1) / steps;
        const edge0 = coastPoint(index, index + 1, u0, 3.5);
        const edge1 = coastPoint(index, index + 1, u1, 3.5);
        const middle = (u0 + u1) * 0.5;
        addSegment(
          edge0,
          edge1,
          THREE.MathUtils.lerp(shore[index].sx, shore[index + 1].sx, middle),
          THREE.MathUtils.lerp(shore[index].sz, shore[index + 1].sz, middle),
        );
        hazardNear.push(coastPoint(index, index + 1, u0, 5.75));
        hazardFar.push(coastPoint(index, index + 1, u0, 33.75));
        if (index === shore.length - 2 && stepIndex === steps - 1) {
          hazardNear.push(coastPoint(index, index + 1, u1, 5.75));
          hazardFar.push(coastPoint(index, index + 1, u1, 33.75));
        }
      }
    }
    const hazardFootprint = [...hazardNear, ...hazardFar.slice().reverse()];
    const deepWater = new THREE.Box3().setFromPoints(hazardFootprint);
    deepWater.min.y = -2.81;
    deepWater.max.y = -0.81;
    const center = deepWater.getCenter(new THREE.Vector3());
    this.pitPolyByBox.set(deepWater, {
      cx: center.x,
      cz: center.z,
      pts: hazardFootprint.map((point) => [
        point.x - center.x,
        point.z - center.z,
      ]),
    });
    this.registerSourcePit(deepWater);

    for (const [index, nextIndex] of [
      [0, 1],
    ] as const) {
      const a = shore[index];
      const b = shore[nextIndex];
      let tx = b.x - a.x;
      let tz = b.z - a.z;
      const length = Math.hypot(tx, tz) || 1;
      tx /= length;
      tz /= length;
      addSegment(
        new THREE.Vector3(a.x - a.sx * 32, 0, a.z - a.sz * 32),
        new THREE.Vector3(a.x + a.sx * 3.5, 0, a.z + a.sz * 3.5),
        -tx,
        -tz,
      );
    }
    this.coastBoundary = {
      segments,
      halfThickness: 0.25,
      minY: -12,
      maxY: 16,
    };
  }

  private buildUnityBeachfront(): void {
    const { bananaBayWaterShore, extendBananaBayBeachSand, BANANA_BAY_OCEAN_WIDTH, BEACHFRONT_RUN_LEVEL,
      SUNNY_BEACH_END_Z, SUNNY_BEACH_OCEAN_LOOK } = levelSources();
    this.killY = -12;
    this.skyPreset = "coast";
    this.noFogLevel = false;
    this.theme = {
      skyTop: "#3f8fd8",
      skyBottom: "#94c9e0",
      sunColorHex: "#fff8e0",
      sunU: 0.55,
      sunV: 0.26,
      stars: false,
      fog: 0x94c9e0,
      fogNear: 190,
      fogFar: 780,
      hemiSky: 0x7ab0d1,
      hemiGround: 0x3d4d57,
      hemiI: 1,
      sunColor: 0xffe8bd,
      sunI: 1.12,
    };

    const reference = createUnityBeachfrontReference({ mirrorX: true, cliffs: false });
    const shore = bananaBayWaterShore(reference.sand.geometry,SUNNY_BEACH_END_Z);
    extendBananaBayBeachSand(reference.sand.geometry);
    this.beachfrontReferenceDispose = reference.dispose;
    this.root.add(reference.group);
    reference.sand.userData.edgeGrinding = false;
    reference.sand.userData.noShadow = false;
    reference.sand.receiveShadow = true;
    const beachSand=reference.sand.material as THREE.MeshStandardMaterial;
    beachSand.map=this.surfaceTexture('sunny-sand');
    beachSand.normalScale.set(.16,.16);
    beachSand.userData.texKind='sunny-sand';
    this.groundMeshes.push(reference.sand);
    this.lanePts = reference.lane;
    this.measureLane();
    this.spawnPos.fromArray(BEACHFRONT_RUN_LEVEL.spawn);
    this.currentSpawn.copy(this.spawnPos);
    this.buildBeachsideCliffCollision();
    this.buildBeachsideCoastContainment(reference.shore);
    this.rememberSourceOcean(reference.shore,-.36,'unity');

    // Seven joined procedural boardwalk sequences plus the Unity actor rhythm
    // now live on the literal Beachfront terrain instead of beside it as a
    // second, approximate menu level. Build decks before actors so every
    // authored crate/checkpoint rests on the continuous swept collision.
    this.buildBeachsideGameplayOverlay();

    // Ease the water's landward edge behind the new archipelago, keeping one
    // continuous ocean rather than overlapping two independently rendered seas.
    const firstShore = shore[0];
    this.rememberSourceOcean(shore, -0.36, "unity");
    if(this.capturedOceanSpec)Object.assign(this.capturedOceanSpec,{width:BANANA_BAY_OCEAN_WIDTH,overlap:0,
      ribbonDirection:[1,0],ribbonFocus:[-80,80],shoreGeometry:'ground',look:'sunny-beach'});
    this.water = new CoastWater({
      shore,
      seaLevel: -0.36,
      shoreDirX: firstShore?.sx ?? -1,
      shoreDirZ: firstShore?.sz ?? 0,
      course: this.lanePts.map(({ x, z }) => ({ x, z })),
      terrainHeight: () => -0.36,
      extendUnityTails: true,
      sourceCoordinates: "unity",
      oceanWidth:BANANA_BAY_OCEAN_WIDTH,
      shoreOverlap:0,
      ribbonDirection:[1,0],
      ribbonFocus:[-80,80],
    });
    // Bright, gently rippled lagoon: keep the literal wave simulation and
    // shoreline depth response, with less mirror glare obscuring the islands.
    Object.assign(this.water.params,structuredClone(SUNNY_BEACH_OCEAN_LOOK));
    this.root.add(this.water.group);
  }

  private worldRooLabel(text: string, width = 8.5): THREE.Sprite {
    const canvas = document.createElement("canvas");
    // These labels occupy only a small slice of the screen. The old 1024x256
    // backing cost roughly 18 MiB across the nine CPU+GPU portal copies.
    canvas.width = 512;
    canvas.height = 128;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    const paint = (): void => {
      if (texture.userData.disposed) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = `400 59px ${rooLoaded ? "Roo" : "Impact"}, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = 13;
      ctx.strokeStyle = "#2b1007";
      ctx.strokeText(text.toUpperCase(), 256, 63, 475);
      const face = ctx.createLinearGradient(0, 29, 0, 98);
      face.addColorStop(0, "#fff36a");
      face.addColorStop(0.52, "#ffad26");
      face.addColorStop(1, "#e2461f");
      ctx.fillStyle = face;
      ctx.fillText(text.toUpperCase(), 256, 63, 475);
      texture.needsUpdate = true;
    };
    paint();
    if (!rooLoaded) void rooReady.then(paint);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        depthTest: true,
      }),
    );
    sprite.scale.set(width, width * 0.25, 1);
    sprite.userData.noShadow = true;
    return sprite;
  }

  private placeCampaignCrystal(): void {
    const gate = this.gateSpec;
    if (!gate) return;
    this.root.updateMatrixWorld(true);
    const lane = this.laneDirAt(gate.x, gate.y, gate.z) ?? {
      x: Math.sin(THREE.MathUtils.degToRad(this.gateYaw)),
      z: -Math.cos(THREE.MathUtils.degToRad(this.gateYaw)),
    };
    const length = Math.hypot(lane.x, lane.z) || 1;
    const x = gate.x - (lane.x / length) * 6;
    const z = gate.z - (lane.z / length) * 6;
    const y = this.floorY(x, z, gate.y);
    this.crystal(x, y + 0.65, z);
  }

  private bonusCourseRoute(): BonusCourseRoute | null {
    const gate = this.gateSpec;
    if (!gate) return null;
    const source = this.lanePts.length >= 2
      ? this.lanePts.map((point) => new THREE.Vector3(point.x, point.y, point.z))
      : [
          this.spawnPos.clone(),
          ...this.checkpoints.map((checkpoint) => checkpoint.spawnPos.clone()),
          new THREE.Vector3(gate.x, gate.y, gate.z),
        ];
    const points = source.filter(
      (point, index) => index === 0 || point.distanceToSquared(source[index - 1]) > 1e-4,
    );
    if (points.length < 2) return null;
    const arc = [0];
    for (let index = 1; index < points.length; index++)
      arc.push(arc[index - 1] + points[index].distanceTo(points[index - 1]));

    const project = (target: THREE.Vector3): number => {
      let bestDistance = Infinity;
      let bestS = 0;
      const closest = new THREE.Vector3();
      for (let index = 0; index < points.length - 1; index++) {
        const segment = points[index + 1].clone().sub(points[index]);
        const lengthSq = segment.lengthSq();
        if (lengthSq < 1e-6) continue;
        const t = THREE.MathUtils.clamp(
          target.clone().sub(points[index]).dot(segment) / lengthSq,
          0,
          1,
        );
        closest.copy(points[index]).addScaledVector(segment, t);
        const distance = closest.distanceToSquared(target);
        if (distance >= bestDistance) continue;
        bestDistance = distance;
        bestS = THREE.MathUtils.lerp(arc[index], arc[index + 1], t);
      }
      return bestS;
    };
    let startS = project(this.spawnPos);
    let endS = project(new THREE.Vector3(gate.x, gate.y, gate.z));
    if (Math.abs(endS - startS) < 4) {
      startS = 0;
      endS = arc[arc.length - 1];
    }
    return { points, arc, startS, endS };
  }

  private sampleBonusRoute(
    route: BonusCourseRoute,
    s: number,
  ): { point: THREE.Vector3; forward: THREE.Vector3 } {
    const clamped = THREE.MathUtils.clamp(s, 0, route.arc[route.arc.length - 1]);
    let index = route.arc.length - 2;
    for (let candidate = 0; candidate < route.arc.length - 1; candidate++) {
      if (clamped <= route.arc[candidate + 1]) {
        index = candidate;
        break;
      }
    }
    const span = Math.max(1e-6, route.arc[index + 1] - route.arc[index]);
    const t = (clamped - route.arc[index]) / span;
    const point = route.points[index].clone().lerp(route.points[index + 1], t);
    const direction = Math.sign(route.endS - route.startS) || 1;
    const forward = route.points[index + 1].clone().sub(route.points[index]);
    forward.y = 0;
    if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1);
    else forward.normalize();
    forward.multiplyScalar(direction);
    return { point, forward };
  }

  private bonusRouteGroundY(x: number, z: number, referenceY: number): number | null {
    const ray = new THREE.Raycaster(
      new THREE.Vector3(x, referenceY + 40, z),
      new THREE.Vector3(0, -1, 0),
      0,
      80,
    );
    const hits = ray.intersectObjects(this.groundMeshes, false);
    let best: number | null = null;
    let bestDistance = 32;
    for (const hit of hits) {
      const distance = Math.abs(hit.point.y - referenceY);
      if (distance >= bestDistance) continue;
      best = hit.point.y;
      bestDistance = distance;
    }
    return best;
  }

  private bonusSiteClear(x: number, y: number, z: number): boolean {
    const feet = new THREE.Vector3(x, y + 0.1, z);
    for (const box of this.walls)
      if (box.containsPoint(feet)) return false;
    // Coarse gap volumes often meet the edge of their support deck. Reject a
    // site only when the platform centre itself is lethal; the new platform
    // is valid support over an adjacent edge.
    for (const box of [...this.pitBoxes, ...this.tumbleBoxes])
      if (box.containsPoint(feet)) return false;
    for (const entity of [
      ...this.crates,
      ...this.checkpoints,
      ...this.enemies,
    ])
      if (entity.box.distanceToPoint(feet) < 0.8) return false;
    for (const pickup of [this.crystalPickup, this.clockPickup, this.comboOrb])
      if (pickup && pickup.box.distanceToPoint(feet) < 0.8) return false;
    return true;
  }

  private raisedBonusSiteClear(x:number,y:number,z:number):boolean {
    const space=new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x,y+1.65,z),new THREE.Vector3(3.7,3.1,3.7));
    if(this.walls.some(w=>w.intersectsBox(space)))return false;
    for(const entity of [...this.crates,...this.checkpoints,...this.enemies])if(entity.box.intersectsBox(space))return false;
    for(const rail of this.rails)for(let i=1;i<rail.points.length;i++)if(new THREE.Box3().setFromPoints([rail.points[i-1],rail.points[i]]).expandByScalar(.2).intersectsBox(space))return false;
    return true;
  }

  // A derived Nitro clear switch belongs to this Level only. That distinction
  // is load-bearing for bonus stages: the parent level is merely suspended,
  // so its Nitro set and its switch must never be reachable from the bonus
  // instance (or vice versa).
  private placeSystemicEndNitroBang(): void {
    if (
      this.hudMode === "hub" ||
      !this.gateSpec ||
      !this.crates.some((crate) => crate.nitro) ||
      this.crates.some((crate) => crate.nitroBang)
    )
      return;

    this.root.updateMatrixWorld(true);
    const route = this.bonusCourseRoute();
    if (!route) {
      console.warn(`[nitro] no finish approach for ${this.name}`);
      return;
    }
    const courseLength = Math.abs(route.endS - route.startS);
    const courseDirection = Math.sign(route.endS - route.startS) || 1;
    // Four metres is unmistakably "at the end" but clears the warp pad's
    // masonry/glow. Search backward when a narrow deck, collectible, or other
    // crate occupies the first choice. Centre-line first keeps the switch
    // obvious; lateral alternatives stop it becoming an accidental roadblock.
    const finishDistances = [4, 6, 8, 10, 12, 16, 20, 24];
    const lateralOffsets = [0, 2, -2, 1, -1, 3, -3];
    let placement: { x: number; z: number; deckY: number } | null = null;
    for (const requestedDistance of finishDistances) {
      if (requestedDistance >= courseLength - 1) continue;
      const s = route.endS - courseDirection * requestedDistance;
      const sample = this.sampleBonusRoute(route, s);
      const rightX = -sample.forward.z;
      const rightZ = sample.forward.x;
      for (const lateral of lateralOffsets) {
        const x = sample.point.x + rightX * lateral;
        const z = sample.point.z + rightZ * lateral;
        const deckY = this.endNitroBangGroundY(x, z, sample.point.y);
        if (deckY === null || !this.endNitroBangSiteClear(x, deckY, z))
          continue;
        placement = { x, z, deckY };
        break;
      }
      if (placement) break;
    }
    if (!placement) {
      console.warn(`[nitro] no supported finish switch site in ${this.name}`);
      return;
    }

    const before = this.crates.length;
    this.crate(
      placement.x,
      placement.deckY,
      placement.z,
      "nitrobang",
      { noAuto: true },
    );
    const clearSwitch = this.crates[before];
    clearSwitch.systemicEndNitroBang = true;
    clearSwitch.mesh.name = "systemic end Nitro ! crate";
    clearSwitch.mesh.userData.systemicEndNitroBang = true;
  }

  // A crate needs a complete footprint, not merely one ray under its centre.
  // This prevents an automatic switch balancing half off a narrow bridge or
  // finding a lower floor through a gap in the intended finish deck.
  private endNitroBangGroundY(
    x: number,
    z: number,
    referenceY: number,
  ): number | null {
    const footprint = 0.4;
    const probes = [
      [0, 0],
      [-footprint, -footprint],
      [-footprint, footprint],
      [footprint, -footprint],
      [footprint, footprint],
    ] as const;
    const heights: number[] = [];
    for (const [dx, dz] of probes) {
      const y = this.bonusRouteGroundY(x + dx, z + dz, referenceY);
      if (y === null || Math.abs(y - referenceY) > 2.5) return null;
      heights.push(y);
    }
    if (Math.max(...heights) - Math.min(...heights) > 0.75) return null;
    return heights[0];
  }

  private endNitroBangSiteClear(x: number, y: number, z: number): boolean {
    if (!this.bonusSiteClear(x, y, z)) return false;
    const candidate = new THREE.Box3().setFromCenterAndSize(
      new THREE.Vector3(x, y + CRATE_SIZE / 2, z),
      new THREE.Vector3().setScalar(CRATE_SIZE + .2),
    );
    if (candidate.intersectsBox(this.finishGlow)) return false;
    if (this.bonusPlatform?.box.intersectsBox(candidate)) return false;
    for (const wall of this.walls)
      if (wall.intersectsBox(candidate)) return false;
    for (const entity of [
      ...this.crates,
      ...this.checkpoints,
      ...this.enemies,
    ])
      if (entity.box.intersectsBox(candidate)) return false;
    for (const pickup of [this.crystalPickup, this.clockPickup, this.comboOrb])
      if (pickup?.box.intersectsBox(candidate)) return false;
    return true;
  }

  private placeDefaultBonusPlatform(): void {
    this.root.updateMatrixWorld(true);
    const route = this.bonusCourseRoute();
    if (!route) return;
    const courseLength = Math.abs(route.endS - route.startS);
    const courseDirection = Math.sign(route.endS - route.startS) || 1;
    const searchLimit = Math.min(40, courseLength * 0.1);
    const alongOffsets = [0];
    for (let distance = 4; distance <= searchLimit; distance += 4)
      alongOffsets.push(-distance, distance);
    const lateralOffsets = [2.7, -2.7, 3.1, -3.1, 2.2, -2.2, 3.8, -3.8, 4.4, -4.4];
    let placement: {
      x: number;
      z: number;
      deckY: number;
      s: number;
      laneFraction: number;
      lateral: number;
      approach:THREE.Vector3;
    } | null = null;
    for (const along of alongOffsets) {
      const courseDistance = THREE.MathUtils.clamp(
        courseLength * 0.5 + along,
        0,
        courseLength,
      );
      const s = route.startS + courseDirection * courseDistance;
      const sample = this.sampleBonusRoute(route, s);
      const deckY = this.bonusRouteGroundY(
        sample.point.x,
        sample.point.z,
        sample.point.y,
      );
      if (deckY === null) continue;
      const rightX = -sample.forward.z;
      const rightZ = sample.forward.x;
      for (const lateral of lateralOffsets) {
        const x = sample.point.x + rightX * lateral;
        const z = sample.point.z + rightZ * lateral;
        if (!this.bonusSiteClear(x, deckY, z)||!this.raisedBonusSiteClear(x,deckY,z)) continue;
        placement = {
          x,
          z,
          deckY,
          s,
          laneFraction: courseLength > 0 ? courseDistance / courseLength : 0.5,
          lateral,
          approach:sample.point.clone(),
        };
        break;
      }
      if (placement) break;
    }
    if (!placement) {
      console.warn(`[campaign] no supported midpoint bonus site in ${this.name}`);
      return;
    }
    const { x, z, deckY } = placement;
    const returnDistance = Math.abs(placement.lateral) > 0.1 ? 2.4 : 3.4;
    const returnSample = this.sampleBonusRoute(
      route,
      placement.s + courseDirection * returnDistance,
    );
    let returnX = returnSample.point.x;
    let returnZ = returnSample.point.z;
    let returnDeckY = this.bonusRouteGroundY(
      returnX, returnZ, returnSample.point.y,
    );
    if(returnDeckY===null){returnX=placement.approach.x;returnZ=placement.approach.z;returnDeckY=deckY;}
    this.buildBonusPlatform({
      t: "bonusplatform", p: [x, deckY, z],
      to: [returnX, returnDeckY + 0.1, returnZ],
    }, placement.laneFraction);
  }

  private buildBonusPlatform(c: CustomComponent, laneFraction = 0.5): void {
    if (!this.allowsBonus) return;
    const [x, deckY, z] = c.p;
    const group = new THREE.Group();
    group.name = "bonus platform";
    group.position.set(x, deckY, z);
    if(this.kiteDocksBonus){group.position.y+=1.8;group.rotation.x=KITE_BONUS_TILT;}
    const baseMaterial = new THREE.MeshLambertMaterial({visible:false});
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.52,1.52,.12,32),
      baseMaterial,
    );
    base.position.y = BONUS_PLATFORM_HEIGHT-.06;
    base.name = "bonus platform deck";
    base.userData.edgeGrinding = false;
    group.add(base);
    if(!this.kiteDocksBonus)this.groundMeshes.push(base);
    this.root.add(group);
    this.bonusPlatform = {
      basePoint:new THREE.Vector3(x,deckY,z),
      group,
      ground: base,
      groundIndex: this.groundMeshes.indexOf(base),
      box: new THREE.Box3().setFromCenterAndSize(
        new THREE.Vector3(x,deckY+BONUS_PLATFORM_HEIGHT,z),
        new THREE.Vector3(BONUS_LANDING_RADIUS*2,.28,BONUS_LANDING_RADIUS*2),
      ),
      returnPoint: new THREE.Vector3(...(c.to ?? [x, deckY + 0.1, z + 3.4])),
      locked: false,
      laneFraction,
      entry:new BonusJumpGate(),
      setSpent:attachBonusStone(group),
    };
  }

  // THE WORLD MAP. The public level id remains `warproom` so old saves and
  // tools continue to resolve, but the runtime is a graph-driven island
  // diorama rather than a free-roam portal gallery.
  private buildWorldMapComponent(c: CustomComponent): void {
    this.worldMapSpec = JSON.parse(JSON.stringify(c)) as CustomComponent;
    const points = c.pts ?? worldMapComponentPoints();
    const built = createCampaignWorldMap(this.root, {
      p: c.p,
      yaw: c.yaw,
      hubs: points.map((point) => [point[0], point[3] ?? 0, point[1]]),
    });
    this.campaignWorldMap = built.runtime;
    this.water = built.water;
    this.groundMeshes.push(...built.groundMeshes);
    this.hudMode = "hub";
  }

  private buildWarpRoom(): void {
    this.skyPreset = "coast";
    this.hudMode = "hub";
    this.killY = -30;
    this.finishZ = -1e9;
    this.noFogLevel = false;
    this.theme = {
      skyTop: "#49a8cf",
      skyBottom: "#d8f3dc",
      sunColorHex: "#fff2bf",
      sunU: 0.34,
      sunV: 0.26,
      stars: false,
      fog: 0x9ddacb,
      fogNear: 105,
      fogFar: 310,
      hemiSky: 0xb9eff0,
      hemiGround: 0x6d8454,
      hemiI: 1.34,
      sunColor: 0xffdd9d,
      sunI: 1.62,
    };
    const built = createCampaignWorldMap(this.root);
    this.worldMapSpec = { t: "worldmap", p: [0, 0, 0], pts: worldMapComponentPoints() };
    this.campaignWorldMap = built.runtime;
    this.water = built.water;
    this.groundMeshes.push(...built.groundMeshes);
    const start = built.runtime.pose(CAMPAIGN_START_LEVEL_KEY);
    if (start) {
      this.spawnPos.copy(start.position);
      this.currentSpawn.copy(start.position);
    }
    this.lanePts = CAMPAIGN_LEVELS.map((destination) => ({
      x: destination.mapPosition[0],
      y: destination.mapPosition[1],
      z: destination.mapPosition[2],
    }));
    this.measureLane();
    return;

    // Legacy gallery implementation retained below as migration-readable
    // source until downstream tools stop naming its historical portal fields.
    this.skyPreset = "night";
    this.hudMode = "hub";
    this.killY = -30;
    this.finishZ = -1e9;
    this.theme = {
      skyTop: "#0a1230",
      skyBottom: "#253a68",
      sunColorHex: "", // no sun down here — the gates are the light
      sunU: 0.5,
      sunV: 0.5,
      stars: true,
      fog: 0x1b2a50,
      fogNear: 26,
      fogFar: 120,
      hemiSky: 0x9db9ff,
      hemiGround: 0x354565,
      hemiI: 1.8,
      sunColor: 0xd4e0ff,
      sunI: 1.55,
    };

    const stone = new THREE.MeshLambertMaterial({
      color: 0x6579a3,
      emissive: 0x182443,
    });
    const frameMat = new THREE.MeshLambertMaterial({
      color: 0x7587ad,
      emissive: 0x18203a,
    });
    const boltMat = new THREE.MeshLambertMaterial({
      color: 0x8b93a8,
      emissive: 0x14161e,
    });
    const collarMat = new THREE.MeshLambertMaterial({
      color: 0x2a3040,
      emissive: 0x080a12,
      side: THREE.DoubleSide,
    });

    // A broad gallery rather than the old circular dais. The back wall frames
    // the row while invisible side walls keep the hub non-lethal.
    const floor = new THREE.Mesh(new THREE.BoxGeometry(118, 2, 30), stone);
    floor.position.y = -1;
    floor.name = "warp gallery floor";
    this.root.add(floor);
    this.groundMeshes.push(floor);
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(118, 19, 2),
      new THREE.MeshLambertMaterial({
        color: 0x33466f,
        emissive: 0x111a36,
      }),
    );
    wall.position.set(0, 8.5, -15);
    wall.name = "warp gallery back wall";
    this.root.add(wall);
    for (const x of [-59, 59]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(2, 18, 30), frameMat);
      side.position.set(x, 8, 0);
      this.root.add(side);
    }
    this.walls.push(
      new THREE.Box3(new THREE.Vector3(-61, -4, -16), new THREE.Vector3(-57.8, 18, 16)),
      new THREE.Box3(new THREE.Vector3(57.8, -4, -16), new THREE.Vector3(61, 18, 16)),
      new THREE.Box3(new THREE.Vector3(-61, -4, -16), new THREE.Vector3(61, 18, -13.8)),
      new THREE.Box3(new THREE.Vector3(-61, -4, 14), new THREE.Vector3(61, 18, 17)),
    );
    this.zones.push({ xMin: -58, xMax: 58, zMin: -14, zMax: 14, dir: "E" });
    this.lanePts = [
      { x: -54, y: 0, z: 4 },
      { x: 54, y: 0, z: 4 },
    ];
    this.spawnPos.set(-52, 0.1, 6);
    this.currentSpawn.copy(this.spawnPos);

    const RS = 3.35;
    // Preserve all five rings but use the swirl renderer's intended PS1
    // segment budget. Far portals hold a complete frame instead of vanishing.
    const portalPreset = {
      ...SWIRL_PRESETS.warpPortal,
      segs: 24,
      billboard: false,
    };
    const spacing = 12.5;
    const firstX = -((CAMPAIGN_LEVELS.length - 1) * spacing) / 2;

    // Four instanced trophy rails cover every gate in four draw calls total.
    // Dark sockets stay visible so missing awards read as intentional slots.
    const awardCapacity = CAMPAIGN_LEVELS.length;
    const makeAwardBatch = (
      geometry: THREE.BufferGeometry,
      color: number,
      emissive: number,
    ): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(
        geometry,
        new THREE.MeshPhongMaterial({
          color,
          emissive,
          shininess: 72,
          flatShading: true,
        }),
        awardCapacity,
      );
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      mesh.userData.noShadow = true;
      this.root.add(mesh);
      return mesh;
    };
    this.campaignPortalAwardMeshes = {
      crystal: makeAwardBatch(
        new THREE.OctahedronGeometry(0.43, 0),
        0xd66cff,
        0x4e164f,
      ),
      boxGem: makeAwardBatch(
        new THREE.OctahedronGeometry(0.42, 0),
        0xe8f7ff,
        0x39566c,
      ),
      comboGem: makeAwardBatch(
        new THREE.OctahedronGeometry(0.42, 0),
        COMBO_GEM_TINT,
        0x164c2a,
      ),
      timeRelic: makeAwardBatch(
        Level.timeRelicGeometry(),
        0xf8c64e,
        0x3a2708,
      ),
    };
    const sockets = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.43, 0.43, 0.12, 10),
      new THREE.MeshLambertMaterial({
        color: 0x20283b,
        emissive: 0x080b12,
      }),
      awardCapacity * 4,
    );
    sockets.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    sockets.userData.noShadow = true;
    this.root.add(sockets);
    const awardKinds = [
      "crystal",
      "boxGem",
      "comboGem",
      "timeRelic",
    ] as const;
    const awardX = [-2.05, -0.69, 0.69, 2.05] as const;
    const awardRotation = new THREE.Quaternion();
    const socketRotation = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(Math.PI / 2, 0, 0),
    );
    let socketIndex = 0;
    CAMPAIGN_LEVELS.forEach((destination, i) => {
      const gx = firstX + i * spacing;
      const gz = -10.8;
      const cy = 4.05;
      const stepCenterZ = 2.1;
      const stepDepth = 3.1;
      const triggerCenterZ = 0.25;
      const triggerDepth = 3.2;
      const gate = new THREE.Group();
      gate.position.set(gx, 0, gz);
      this.root.add(gate);

      // the collar that hides the seam: a deep annulus over the disc's outer
      // band, one plate each side, plus masonry blocks with studs
      const collarGeo = new THREE.RingGeometry(RS * 0.73, RS * 1.26, 24);
      for (const zs of [0.55, -0.55]) {
        const collar = new THREE.Mesh(collarGeo, collarMat);
        collar.position.set(0, cy, zs);
        gate.add(collar);
      }
      for (let b = 0; b < 9; b++) {
        const sa = (b / 9) * Math.PI * 2 + (i % 2 === 0 ? 0 : 0.31);
        const bx = Math.cos(sa) * RS * 1.06;
        const by = cy + Math.sin(sa) * RS * 1.06;
        const block = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.42, 1.25), frameMat);
        block.position.set(bx, by, 0);
        block.rotation.z = sa + Math.PI / 2;
        gate.add(block);
        if (b % 2 === 0) {
          const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 1.7), boltMat);
          bolt.position.set(bx, by, 0);
          bolt.rotation.z = sa;
          gate.add(bolt);
        }
      }
      for (const fx of [-1, 1]) {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 2.25), frameMat);
        foot.position.set(fx * RS * 0.98, 0.9, 0);
        gate.add(foot);
      }
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 0.62, stepDepth),
        stone,
      );
      step.position.set(0, 0.31, stepCenterZ);
      step.name = "gate step";
      gate.add(step);
      this.groundMeshes.push(step);

      // the wormhole itself — fixed facing (no billboard), phase-offset per
      // gate so the five swallows never sync up
      const sw = swirls.spawn(portalPreset, gx, cy, gz, { seed: 11 + i * 7 });
      sw.group.scale.setScalar(RS / 4.4);
      const label = this.worldRooLabel(destination.name, 9.7);
      label.position.set(0, 8.45, 0.1);
      gate.add(label);
      gate.updateMatrix();
      const awardMatrices = {} as Record<
        (typeof awardKinds)[number],
        THREE.Matrix4
      >;
      for (let award = 0; award < awardKinds.length; award++) {
        const socketLocal = new THREE.Matrix4().compose(
          new THREE.Vector3(awardX[award], 0.88, 2.76),
          socketRotation,
          new THREE.Vector3(1, 1, 1),
        );
        sockets.setMatrixAt(
          socketIndex++,
          gate.matrix.clone().multiply(socketLocal),
        );
        const kind = awardKinds[award];
        const scale = kind === "crystal"
          ? new THREE.Vector3(0.78, 1.35, 0.78)
          : kind === "timeRelic"
            ? new THREE.Vector3(1.05, 1.18, 1.05)
            : new THREE.Vector3(1.05, 0.92, 1.05);
        const awardLocal = new THREE.Matrix4().compose(
          new THREE.Vector3(awardX[award], 1.08, 2.88),
          awardRotation,
          scale,
        );
        awardMatrices[kind] = gate.matrix.clone().multiply(awardLocal);
      }
      this.campaignPortalAwardMatrices.set(destination.levelId, awardMatrices);
      // Returning players clear whichever gate-local obstacle reaches furthest
      // into the room. Player projection/scale and floor height resolve live in
      // campaignPortalReturnPose, from this same transform owner.
      const returnObstacleFront = Math.max(
        triggerCenterZ + triggerDepth * 0.5,
        stepCenterZ + stepDepth * 0.5,
      );
      const localBox = new THREE.Box3().setFromCenterAndSize(
        new THREE.Vector3(0, 3.5, triggerCenterZ),
        new THREE.Vector3(5.7, 7.1, triggerDepth),
      );
      gate.updateWorldMatrix(true, false);
      this.campaignPortals.push({
        progressKey: destination.progressKey,
        targetId: destination.levelId,
        gate,
        localBox,
        transformInitialized: false,
        worldMatrix: new THREE.Matrix4(),
        inverseWorldMatrix: new THREE.Matrix4(),
        swirl: sw,
        swirlLocalPosition: new THREE.Vector3(0, cy, 0),
        swirlScale: RS / 4.4,
        returnObstacleFront,
        box: new THREE.Box3(),
      });
    });
    sockets.count = socketIndex;
    sockets.instanceMatrix.needsUpdate = true;
    sockets.computeBoundingSphere();
    this.setCampaignPortalProgress(() => null);
    this.updateCampaignPortalAnimation(this.spawnPos.x, this.spawnPos.z);
  }

  private updateCampaignPortalAnimation(
    playerX = this.playerPos.x,
    playerZ = this.playerPos.z,
  ): void {
    // Nothing disappears: hardware, labels and a fully painted portal frame
    // remain renderable. Only distant vertex deformation sleeps, with
    // hysteresis so walking around the threshold cannot flicker the workload.
    for (const portal of this.campaignPortals) {
      this.syncCampaignPortalTransform(portal);
      const distance = Math.hypot(
        portal.swirl.group.position.x - playerX,
        portal.swirl.group.position.z - playerZ,
      );
      if (portal.swirl.paused) {
        if (distance < 30) portal.swirl.paused = false;
      } else if (distance > 38) {
        portal.swirl.paused = true;
      }
    }
  }

  private syncCampaignPortalTransform(portal: CampaignPortalRuntime): void {
    portal.gate.updateWorldMatrix(true, false);
    if (
      portal.transformInitialized &&
      portal.worldMatrix.equals(portal.gate.matrixWorld)
    )
      return;
    portal.transformInitialized = true;
    portal.worldMatrix.copy(portal.gate.matrixWorld);
    portal.inverseWorldMatrix.copy(portal.worldMatrix).invert();
    portal.swirl.group.position
      .copy(portal.swirlLocalPosition)
      .applyMatrix4(portal.worldMatrix);
    portal.gate.getWorldQuaternion(this.campaignPortalRotation);
    portal.swirl.group.quaternion.copy(this.campaignPortalRotation);
    portal.gate.getWorldScale(this.campaignPortalScale);
    portal.swirl.group.scale
      .copy(this.campaignPortalScale)
      .multiplyScalar(portal.swirlScale);
    portal.box.copy(portal.localBox).applyMatrix4(portal.worldMatrix);
  }

  private buildJungle(): void {
    const { jungleRuinsDressing, jungleShore, jungleFruitClusters, jungleRuinsFinale } = levelSources();
    this.jungleAtmosphere = true;
    this.keepPlayFog = true;
    this.wallTint = 0xa79f7e; // ruin masonry, sandstone rather than slate
    this.blockTint = 0xb3ab89; // temple courses
    this.curbTint = 0xd8b45c; // painted lips
    this.bermTint = 0xd9c5a6; // brown soil map supplies the bank's colour
    this.batchDecor = true; // hundreds of plants, baked one stretch at a time
    // Full daylight. Under the sunset dome the corridor's greens fought a pink
    // horizon and the canopy read as silhouette; the day painting puts the
    // light where a jungle floor wants it.
    this.skyPreset = "day";
    this.killY = -12; // well under the lowest strip, well over the ravine floor
    this.finishZ = -1360;
    this.endWallZ = -1e9;
    // Late morning under a closed canopy: green humid haze, warm shafts.
    this.theme = {
      skyTop: "#1f6f86",
      skyBottom: "#ffe0a4",
      sunColorHex: "#fff2c4",
      sunU: 0.36,
      sunV: 0.34,
      stars: false,
      fog: 0x6fae7e, // the jungle closes the distance, so the haze is green
      fogNear: 26,
      fogFar: 155,
      hemiSky: 0xa6e2b4,
      hemiGround: 0x54401e,
      hemiI: 1.2,
      sunColor: 0xffeab0,
      sunI: 1.5,
    };

    const matA = new THREE.MeshLambertMaterial({ color: 0xfff0cf });
    const matB = new THREE.MeshLambertMaterial({ color: 0xf4e8c7 });
    const matStone = new THREE.MeshLambertMaterial({ color: 0xaea684 });
    const matRamp = new THREE.MeshLambertMaterial({ color: 0x9e9678 });
    const matFinish = new THREE.MeshLambertMaterial({ color: 0xa9b072 });

    // ---- THE SPINE ---------------------------------------------------------
    // The forward corridor and its control spine share one straight X axis.
    // The old gentle sideways wave also steered held-forward input sideways
    // against the axis-aligned logs/crate faces, creeping into the undergrowth.
    // Keep the rolling height profile, cuts and temple transitions unchanged.
    const straight = (z: number): number =>
      1 -
      THREE.MathUtils.smoothstep(-z, 276, 300) + // into the temple
      THREE.MathUtils.smoothstep(-z, 486, 510) - // back out of it
      THREE.MathUtils.smoothstep(-z, 640, 664); // into the finish landing
    const gx = (_z: number): number => 0;
    // Hollows in the jungle floor: shallow dished bowls you run down into and
    // back out of. They live in the SPINE rather than in jungle()'s own `dips`
    // option, because a dip that only moves the walking surface leaves the
    // berms, the earth bank and the camera lane hanging in the air above it —
    // a hole in the corridor wall you can walk out through. In the spine the
    // whole cross-section drops together.
    const DIPS = [-74, -148, -268, -618, -652];
    const dip = (z: number): number => {
      let d = 0;
      for (const c of DIPS) {
        const t = z - c;
        d -= 2.2 * Math.exp(-(t * t) / (2 * 3.2 * 3.2));
      }
      return d;
    };
    const gy = (z: number): number =>
      (Math.sin(z * 0.0155 + 0.6) * 2.2 + Math.sin(z * 0.034 + 2.4) * 0.8) *
        straight(z) +
      dip(z);
    const spine: Spine = (z) => ({ dx: gx(z), dy: gy(z) });
    // ---- THE EARTH BANK ----------------------------------------------------
    // Solid ground either side of the path and under it, so a gap reads as a
    // cut THROUGH the jungle instead of a hole in the sky, and so the wall of
    // trees has something to stand on. Each flank is one swept wallpath; only
    // the under-path mass stays chunked. Pure scenery, never gameplay collision.
    const BANK_H = 14;
    const bank = (
      zNear: number,
      zFar: number,
      base = 0,
      inset = 5.1, // inner face — sits flush behind the berm, so no daylight
      underW = 10.4, // 0 = the structure below is solid already (the temple)
    ): void => {
      const depth = Math.abs(zNear - zFar);
      const n = Math.max(2, Math.round(depth / 7));
      const d = depth / n;
      // The old shoulders were 7m decor boxes: even batched into one draw call,
      // their inner face was a visible staircase wherever gx curved. Each side
      // is now one visual-only wallpath with the exact same 34×14 cross-section.
      for (const side of [-1, 1] as const) {
        const anchorZ = zNear;
        const anchorX = gx(anchorZ) + side * (inset + 17);
        const anchorY = base + gy(anchorZ) + 0.35 - BANK_H;
        const points: NonNullable<CustomComponent["pts"]> = [];
        for (let index = 0; index <= n; index++) {
          const z = zNear - (depth * index) / n;
          points.push([
            gx(z) + side * (inset + 17) - anchorX,
            z - anchorZ,
            0,
            base + gy(z) + 0.35 - BANK_H - anchorY,
          ]);
        }
        this.buildBendyWall({
          t: "wallpath",
          p: [anchorX, anchorY, anchorZ],
          pts: points,
          w: 34,
          rise: BANK_H,
          curve: "spline",
          solid: false,
          color: "#d9bf9f",
          tex: "dirt",
          nm: `${side < 0 ? "left" : "right"} earth bank ${zNear}..${zFar}`,
        });
      }
      for (let i = 0; i < n; i++) {
        const zm = zNear - d * (i + 0.5);
        const cy = base + gy(zm);
        // Scenery BLOCKS, not a bespoke merged mesh. It used to be one baked
        // mesh, which meant capturing the level dropped the whole bank on the
        // floor — you edited the jungle and the ground it stood in vanished.
        // As components they survive a capture, and the decor batcher merges
        // them right back into one draw call for play.
        const push = (w: number, ox: number, top: number): void =>
          this.decorBlock(
            gx(zm) + ox,
            top - BANK_H / 2,
            zm,
            w,
            BANK_H,
            d + 0.15,
          );
        // and the mass under the path, capped below its deepest bump
        if (underW > 0) push(underW, 0, cy - 0.62);
      }
    };

    // ---- GROUND ------------------------------------------------------------
    // A. the clearing you wake up in — wide, soft, nothing to fall off
    this.jungle("clearing", 14, -34, 0, 14, matB, {
      amp: 0.3,
      spine,
      tex: "dirt",
    });
    bank(14, -34);
    this.spawnPos.set(gx(6), gy(6) + 0.2, 6);
    this.currentSpawn.copy(this.spawnPos);

    // B. undergrowth corridors, split by two hops over cuts in the jungle
    //    floor (5.5 and 6.0 — clearable at a walk, comfortable at a cruise)
    this.jungle("corridor A", -39.5, -104, 0, 12, matA, {
      amp: 0.45,
      spine,
      tex: "dirt",
    });
    bank(-39.5, -104);
    bank(-34, -39.5, 0, 5.1, 0);
    this.jungle("corridor B", -110, -176, 0, 12, matB, {
      amp: 0.45,
      spine,
      tex: "dirt",
    });
    bank(-110, -176);
    bank(-104, -110, 0, 5.1, 0);

    // C. THE RAVINE: 60 units of nothing, one fallen trunk laid across it
    // the ravine keeps its SIDES — the walls of the cut are what make it read
    // as 60 units of missing jungle floor rather than a hole in the world
    bank(-176, -236, 0, 5.1, 0);
    this.jungle("corridor C", -236, -300, 0, 12, matA, {
      amp: 0.45,
      spine,
      tex: "dirt",
    });
    bank(-236, -300);

    // D. THE TEMPLE: the spine is straight here, so everything below is
    //    plain masonry at x 0 and the corridors meet it dead flush
    this.slab("temple floor", -300, -390, 0, 16, matStone, true, 0, "stone");
    const TIER = 2.3; // one course under the 2.97 jump apex, so each is a hop
    const tierX = [-2.6, 2.6, -2.6, 2.6, 0];
    for (let i = 0; i < 5; i++) {
      const top = TIER * (i + 1);
      const z = -332 - i * 12;
      const d = i === 4 ? 14 : 10; // the last course runs into the terrace
      this.stepBlock(tierX[i], z, 8, d, Math.max(-0.8, top - 5), top);
    }
    this.slab("ruin terrace", -386, -444, 11.5, 16, matStone, true, 0, "stone");
    this.ramp("temple descent", -444, 11.5, -486, 0.4, 14, matRamp, 0, "stone");
    // ruin walls hold the whole temple in — 16 tall, so the terrace has a
    // parapet you cannot hop
    for (const side of [-1, 1] as const)
      this.buildBendyWall({
        t: "wallpath",
        p: [side * 9, 0, -300],
        pts: [[0, 0], [0, -186]],
        w: 1.2,
        rise: 16,
        collisionHeight: 16,
        invisible: true,
        color: "#a79f7e",
        tex: "stone",
        nm: `${side < 0 ? "left" : "right"} ruin wall`,
      });
    // Behind the walls the jungle floor stands HIGH — the temple is a cutting
    // through it, which is why the climb exists. Planting up there is also the
    // only way the canopy clears a 16-tall parapet; at ground level you look
    // off the terrace into blank sky.
    bank(-300, -486, 16, 9.6, 0); // no under-mass: the temple floor is solid

    // E. back into the jungle, two more cuts, then the landing
    this.jungle("corridor D", -492.5, -566, 0, 12, matB, { amp: 0.45, spine, tex: "dirt" });
    bank(-492.5, -566);
    bank(-486, -492.5, 0, 5.1, 0);
    this.jungle("corridor E", -572, -676, 0, 12, matA, {
      amp: 0.45,
      spine,
      tex: "dirt",
    });
    bank(-572, -676);
    bank(-566, -572, 0, 5.1, 0);
    this.slab("sanctuary approach", -676, -718, 0, 14, matFinish, true, 0, "stone");
    bank(-676, -718);
    // the landing is straight masonry, so it gets masonry sides rather than
    // berms — but it still has to be closed, same as everywhere else
    for (const side of [-1, 1] as const)
      this.buildBendyWall({
        t: "wallpath",
        p: [side * 7.6, 0, -676],
        pts: [[0, 0], [0, -42]],
        w: 1.2,
        rise: 6,
        collisionHeight: 6,
        invisible: true,
        color: "#a79f7e",
        tex: "stone",
        nm: `${side < 0 ? "left" : "right"} finish wall`,
      });

    // the ravine floor, far enough down to be scenery: killY catches you 1.2
    // above it, so it is something to look into and never something to land on
    this.decorBlock(0, -13.7, -352, 140, 1, 940, 0x000000, "solid");

    // ---- HARD PIT INTERIORS ------------------------------------------------
    // Every cut used to be open air between two displaced planes: nothing to
    // hit, nothing to bounce off, and a short jump just vanished under the
    // lip. The gaps are lined with MASONRY now — real wall() components
    // (captured to the editor like any other), faces flush with the strip
    // ends and bodies tucked UNDER the strips so the pit mouth stays fully
    // open. Collider tops sit 0.5 under the wavy floor (no phantom curb);
    // the visual runs a little higher and reads as a stone pit edging.
    // Smack into them, wallride them, ledge-grab their lips — the inside of
    // a pit is a place now, not an absence.
    const pitWalls = (
      z0: number, // near strip's END (less negative z)
      z1: number, // far strip's START
      sideX: number, // half-width of the visible cut (the scenery walls' line)
      lip0 = gy(z0),
      lip1 = gy(z1),
    ): void => {
      const base = -12.5;
      const hN = lip0 - 0.5 - base;
      const hF = lip1 - 0.5 - base;
      this.wall(gx(z0), z0 + 0.6, 15, 1.2, base, hN, hN + 0.45, -1);
      this.wall(gx(z1), z1 - 0.6, 15, 1.2, base, hF, hF + 0.45, 1);
      const zm = (z0 + z1) / 2;
      const d = Math.abs(z0 - z1);
      const hS = Math.min(hN, hF);
      this.wall(gx(zm) - sideX - 0.6, zm, 1.2, d, base, hS, hS + 0.45);
      this.wall(gx(zm) + sideX + 0.6, zm, 1.2, d, base, hS, hS + 0.45);
    };
    pitWalls(-34, -39.5, 6.1);
    pitWalls(-104, -110, 5.2); // hop 1
    pitWalls(-176, -236, 5.1); // THE RAVINE: 60 units of pit with real walls
    pitWalls(-486, -492.5, 5.2, 0.4); // below the temple descent (ramp ends at y 0.4)
    pitWalls(-566, -572, 5.2); // hop 2 on the run home

    for (const [near, far] of [[-34, -39.5], [-104, -110], [-176, -236], [-486, -492.5], [-566, -572]]) {
      const count = Math.max(1, Math.ceil((near - far) / 5));
      for (let i = 0; i < count; i++) {
        const z = near - (i + 0.5) * (near - far) / count;
        for (const side of [-1, 1]) this.jungleAsset({ t: "decor", dkind: "thornroots",
          p: [gx(z) + side * 2.25, -10.4, z], s: [5, 3, (near - far) / count + 0.25],
          yaw: (i % 2) * 180, solid: true, invisible: true, nm: "Death volume inside black pit" });
      }
    }

    // ---- THE FALLEN TRUNK --------------------------------------------------
    // The ravine crossing. The trunk IS the rail: the grind line is sampled
    // off the spine and the bark segments are hung underneath it, so the ride
    // follows the corridor's own bend instead of cutting the corner. Visual
    // only — no collider on the wood, so nothing can snag you mid-grind.
    {
      const N = 6;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= N; i++) {
        const z = THREE.MathUtils.lerp(-172, -240, i / N);
        pts.push(new THREE.Vector3(gx(z), gy(z) + 0.62, z));
      }
      for (let i = 0; i < N; i++) {
        const a = pts[i], b = pts[i + 1];
        const delta = b.clone().sub(a);
        const horizontal = Math.hypot(delta.x, delta.z);
        this.jungleAsset({ t: "decor", dkind: "carvedlog", solid: false,
          p: [(a.x + b.x) / 2, (a.y + b.y) / 2 - 1.24, (a.z + b.z) / 2],
          s: [a.distanceTo(b) + 0.18, 1.24, 1.4],
          yaw: THREE.MathUtils.radToDeg(Math.atan2(-delta.z, delta.x)),
          amp: THREE.MathUtils.radToDeg(Math.atan2(delta.y, horizontal)),
          nm: "Ravine trunk segment",
        });
      }
      this.rails.push(new Rail(pts, false)); // the trunk is the visual
      // Sit on an actual rail node so the grind collects it without a side
      // jump; using gy alone would put it below the carved-log riding line.
      const crystalSeat = pts[N / 2];
      this.crystal(crystalSeat.x, crystalSeat.y, crystalSeat.z);
      // the stump it fell from, and the root plate at the far side
      this.jungleAsset({t:"decor",dkind:"junglepalmtree",p:[gx(-168)-9,gy(-168),-168],s:[13,16,13]});

    }

    // a grind line down the temple descent, for anyone who would rather ride
    // the ramp than run it
    const rampRail = new Rail([
      new THREE.Vector3(3.7, 11.7, -444),
      new THREE.Vector3(3.7, 0.6, -486),
    ]);
    this.rails.push(rampRail);
    this.root.add(rampRail.object);

    // Source-owned placements are also ordinary editor components.
    const jungleArt=jungleRuinsDressing(gx,gy);
    this.sceneryCaptureGroups=jungleArt.groups;
    for (const c of jungleArt.components) {
      if (c.t === "wallpath") this.buildBendyWall(c);
      else if (c.t === "wall" && c.s) {
        this.buildBendyWall({t:"wallpath",p:[c.p[0],c.p[1],c.p[2]-c.s[2]/2],
          pts:[[0,0],[0,c.s[2]]],w:c.s[0],rise:c.s[1],collisionHeight:c.s[1],
          invisible:true,tex:"solid",nm:c.nm,grp:c.grp});
      } else this.decorProp(c);
    }

    const cove = jungleShore(gx, gy);
    this.sceneryCaptureGroups.push(cove.group);
    for (const c of cove.components) {
      if (c.t === "mesh") this.buildSurfaceMesh(c);
      else this.decorProp(c);
    }
    this.buildCustomWaterPresentation({ v: 1, name: this.name,
      spawn: this.spawnPos.toArray(), killY: this.killY, ocean: cove.ocean, components: [] });

    // ---- FURNITURE ---------------------------------------------------------
    // Every seat below raycasts the terrain through floorY, and a mesh built
    // this frame still carries an identity world matrix until something asks
    // for one. Without this every crate would sit at its nominal height and
    // hover over (or sink into) the bumps.
    this.root.updateMatrixWorld(true);
    // Legacy-grid harvests become touching native 1.152 m formations. Groups
    // sit on shoulders; the clear route and all-box route remain distinct.
    const cargo = (z:number,off:number,count:number,job:string,y=gy(z)):void => {
      for(let i=0;i<count;i++){
        this.crate(gx(z)+off+(i%2-.5)*.96,y+Math.floor(i/2)*.96,z);
        this.crates[this.crates.length-1].mesh.name=job;
      }
    };
    const fruitAt = (z:number,off=0,h=1.25):void => this.pickup(gx(z)+off,gy(z)+h,z);
    for (const fruit of jungleFruitClusters(gx,gy)) this.pickup(...fruit.p);

    // Ten crates to the first bank: spin, a crab lesson, then an
    // isolated TNT decision with a clear retreat across the broad corridor.
    cargo(-8,-2.2,4,'TEACH / clearing harvest wall');
    cargo(-52,2.4,3,'PREPARE / crab lesson shelter');
    this.crate(-2.2,gy(-88),-88,'tnt');this.crates[this.crates.length-1].mesh.name='TEACH / side fuse with open right refuge';
    this.crate(-1.24,gy(-88),-88);this.crates[this.crates.length-1].mesh.name='TOOL / fuse-cleared stock';
    this.crate(-1.24,gy(-88)+.96,-88);this.crates[this.crates.length-1].mesh.name='REWARD / fuse stock lid';
    fruitAt(-13,-1.5);fruitAt(-13,1.5);
    this.log(gx(-28)-6.5,gx(-28)+6.5,gy(-28),-28);
    for(let i=0;i<5;i++)fruitAt(-33-i*2.6,0,1.6);
    this.enemy(-3.4,-.2,gy(-64),-64,1.8,'x','grunt'); // roomy debut; pass on the right
    for(let i=0;i<4;i++)fruitAt(-70-i*2.4,0,1.5);
    this.log(gx(-96)-6.5,gx(-96)+6.5,gy(-96),-96);
    for(let i=0;i<5;i++)fruitAt(-103-i*2.4,0,1.6);

    this.checkpoint(gy(-116),-116,gx(-116));
    cargo(-124,-2.4,3,'COUNT / stock just after the checkpoint');
    this.enemy(.3,2.9,gy(-140),-140,1.6,'x','turtle'); // shell lesson; clear left opt-out
    cargo(-146,2.4,3,'TEST / harvest beyond the shell patrol');
    for(let i=0;i<4;i++)fruitAt(-146-i*2.4,0,1.5);
    cargo(-164,-2.5,4,'PREPARE / trunk departure harvest');
    for(let i=0;i<9;i++){const z=-178-i*7;this.pickup(gx(z),gy(z)+1.5,z);}

    this.checkpoint(gy(-246),-246,gx(-246));
    cargo(-254,2.4,4,'REST / ravine receiving court');
    this.enemy(-3.4,-1.4,gy(-266),-266,1.8,'x','grunt'); // repeat beside the optional left harvest
    cargo(-278,-2.4,3,'PREPARE / temple climb stock');
    this.enemy(.4,2.8,0,-314,1.6,'x','turtle'); // right shoulder; first left stair remains clear
    cargo(-354,-3.5,3,'COUNT / third temple course harvest',6.9);
    this.pickup(-2.6,3.6,-334);this.pickup(2.6,5.9,-346);
    this.pickup(-2.6,8.2,-358);this.pickup(2.6,10.5,-370);

    this.checkpoint(11.5,-396,0);
    this.enemy(2.8,5.2,11.5,-404,2.1,'x','grunt'); // guarded shoulder, passing lane on the left
    cargo(-414,-3.4,4,'REST / temple terrace harvest',11.5);
    this.fruitRow(-394,-424,12.8,7,0);
    cargo(-428,3.4,3,'PREPARE / long-peck lesson refuge',11.5);
    this.enemy(-2.2,2.2,11.5,-439,1.45,'x','striker'); // broad debut before the descent
    // The descent and rail stay clear of the former stationary blade enemy.
    this.crate(2.4,gy(-500),-500);this.crates[this.crates.length-1].mesh.name='LANDING / far-bank marker';
    for(let i=0;i<5;i++)fruitAt(-508-i*2.6,0,1.5);
    this.enemy(.5,2.9,gy(-512),-512,1.45,'x','striker'); // reach reprise after a generous receiving bank
    cargo(-546,-2.4,2,'TEST / guarded last straight harvest');
    this.enemy(-3.4,-1.4,gy(-548),-548,2,'x','grunt');
    for(let i=0;i<5;i++)fruitAt(-565-i*2.4,0,1.6);

    this.checkpoint(gy(-580),-580,gx(-580));
    this.log(gx(-592)-6.5,gx(-592)+6.5,gy(-592),-592);
    cargo(-604,2.4,4,'COUNT / harvest behind the log');
    this.enemy(-3,-.6,gy(-616),-616,1.8,'x','turtle'); // shell reprise; right-hand clear route
    for(let i=0;i<4;i++)fruitAt(-622-i*2.4,0,1.5);
    // A visible Nitro frame on the left. The centre/right route stays open;
    // the final green switch credits this optional stock after checkpoint retry.
    for(const [x,up,kind]of [[-3.2,0,'nitro'],[-2.24,0,undefined],[-1.28,0,'nitro'],[-2.24,.96,undefined]] as const){
      this.crate(x,gy(-636)+up,-636,kind);this.crates[this.crates.length-1].mesh.name='FRAME / deferred Nitro-side cache';
    }
    cargo(-668,2.4,2,'REST / sanctuary approach stock');
    for(let i=0;i<4;i++)fruitAt(-656-i*2.4,0,1.6);

    // ---- CAMERA LANE -------------------------------------------------------
    // Share the ground centreline: screen-up stays straight along the main
    // corridor. Height still follows the hollows and temple climb, and the
    // finale appends its own ordered turn into the side-view ascent.
    const laneY = (z: number): number => {
      if (z > -300 || z < -486) return gy(z);
      if (z > -324) return 0; // temple approach
      if (z > -386)
        return THREE.MathUtils.clamp((-324 - z) / 62, 0, 1) * 11.5; // the climb
      if (z > -444) return 11.5; // terrace
      return THREE.MathUtils.mapLinear(z, -444, -486, 11.5, 0.4); // descent
    };
    const lane: { x: number; y: number; z: number }[] = [];
    for (let z = 20; z >= -718; z -= 6)
      lane.push({ x: gx(z), y: laneY(z), z });
    this.lanePts = lane;
    this.measureLane();
    const finale = jungleRuinsFinale();
    // Preserve exact source components for editor copies (notably boost
    // stones). A legacy mesh capture alone cannot retain their mechanics.
    const original = this.captureData();
    original.components.filter(c=>c.t==='crate').forEach((c,i)=>{c.nm=this.crates[i]?.mesh.name||c.nm;});
    // The constructor applies the native jungle palette after this builder.
    // Capture that final palette, so editor copies do not keep the earlier
    // construction-time fog and lighting while the live course uses another.
    original.atmosphere = resolveLevelAtmosphere({
      theme: {...this.theme,...JUNGLE_THEME_OVERRIDES}, skyPreset:this.skyPreset,
      jungleAtmosphere:true, isCampaignMap:false, skyBackdrop:this.skyBackdrop,
    });
    migrateCrateLayout({ v: 1, name: this.name, spawn: this.spawnPos.toArray(), killY: this.killY, components: finale.components });
    this.sceneryCaptureGroups.push(...finale.groups);
    this.buildCustomComponents({ v: 1, crateLayoutRevision: 1, name: this.name, spawn: this.spawnPos.toArray(), killY: this.killY,
      components: [
        ...lane.map(({x,y,z}): CustomComponent => ({t:'camnode',p:[x,y,z]})),
        ...finale.components,
      ] });
    this.builtFromData = { ...original, name: this.name,
      groups: [...(original.groups ?? []), ...finale.groups],
      components: [...original.components, ...finale.components] };
  }

  // Build-time ground probe: what the terrain actually is at (x, z). Used to
  // seat crates/enemies/checkpoints on wavy floors. Falls back to the given y.
  // COAST FOG POLICY: everything the player can reach or ride past stays
  // crisp at any distance — only the sea (the water group) keeps scene fog
  // and melts into the horizon. Runs after the final decor bake so batched
  // meshes are covered too.
  private stripFog(): void {
    const keep = this.water ? this.water.group : null;
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!(mesh as unknown as { isMesh?: boolean }).isMesh) return;
      for (let p: THREE.Object3D | null = o; p; p = p.parent)
        if (p === keep) return; // the sea is exactly the part that SHOULD fog
      const mats = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      for (const m of mats) {
        const fm = m as THREE.Material & { fog?: boolean };
        if (fm.fog === false) continue;
        fm.fog = false;
        fm.needsUpdate = true;
      }
    });
  }

  private floorY(x: number, z: number, fallback: number): number {
    return this.nearbyFloorY(x, z, fallback) ?? fallback;
  }

  nearbyFloorY(x: number, z: number, fallback: number): number | null {
    const ray = new THREE.Raycaster(
      new THREE.Vector3(x, fallback + 6, z),
      new THREE.Vector3(0, -1, 0),
      0,
      14,
    );
    const hits = ray.intersectObjects(this.groundMeshes, false);
    if (hits.length === 0) return null;
    return Math.abs(hits[0].point.y - fallback) <= 1.1
      ? hits[0].point.y
      : null;
  }

  // Enemies are grounded actors (aerial lanes add their height above this base).
  // Unlike ordinary hand-authored placement, stale editor captures can be an
  // entire relocated section away from their support: Test Course shipped an
  // old +22 Y offset. Choose the vertically nearest real floor at this X/Z so
  // one bad scalar cannot become an immutable mid-air reset home.
  private enemyRestSurface(x: number, z: number, authoredY: number): number {
    this.root.updateMatrixWorld(true);
    const originY = Math.max(512, authoredY + 256, this.spawnPos.y + 256);
    const ray = new THREE.Raycaster(
      new THREE.Vector3(x, originY, z),
      new THREE.Vector3(0, -1, 0),
      0,
      4096,
    );
    const hits = ray.intersectObjects(this.groundMeshes, false);
    let best = authoredY;
    let bestDistance = Infinity;
    for (const hit of hits) {
      const distance = Math.abs(hit.point.y - authoredY);
      if (distance >= bestDistance) continue;
      best = hit.point.y;
      bestDistance = distance;
    }
    return best;
  }

  // Ground a data-authored crate should rest on. The authored deckY is the
  // primary support hint: choose the highest surface meeting/below it, so a
  // boardwalk over sand does not bury its crate in the lower island. If no
  // ordinary support exists, the selector retains the legacy upward repair
  // for captures whose replacement terrain moved above their recorded base.
  private crateRestSurface(x: number, z: number, deckY: number): number | null {
    const ray = new THREE.Raycaster(
      new THREE.Vector3(x, deckY + 8, z),
      new THREE.Vector3(0, -1, 0),
      0,
      400,
    );
    const hits = ray.intersectObjects(this.groundMeshes, false);
    return selectCrateRestSurface(
      hits.map((hit) => hit.point.y),
      deckY,
    );
  }

  // Wavy jungle floor strip: a heightfield with rolling bumps, and firm berm
  // walls (with grindable lips) along both sides so you can't fall off
  // sideways. Deterministic per strip. Anything that has to move the whole
  // cross-section — a bend, a climb, a hollow — belongs in the SPINE, not
  // here, so the berms and the bank move with it.
  private jungle(
    name: string,
    z0: number,
    z1: number,
    baseY: number,
    width: number,
    mat: THREE.Material,
    opts: {
      amp?: number;
      berms?: boolean;
      tex?: string;
      spine?: Spine;
      curve?: CustomComponent["curve"];
    } = {},
    cx = 0,
  ): void {
    const depth = Math.abs(z1 - z0);
    const cz = (z0 + z1) / 2;
    const amp = opts.amp ?? 0.35;
    // A spline needs enough longitudinal rows for its silhouette to remain a
    // curve at ground level. Straight/legacy strips keep their old density.
    const segZ = Math.max(
      8,
      Math.round(depth / (opts.curve === "spline" ? 1.5 : 3)),
    );
    const segX = 4;
    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const trail = this.jungleAtmosphere ? new Float32Array(pos.count*2) : null;
    const phase = (Math.abs(z0) * 0.37) % (Math.PI * 2); // deterministic
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      if(trail){trail[i*2]=lx;trail[i*2+1]=width/2;}
      const lz = pos.getZ(i);
      const wz = cz + lz;
      // fade the wave to zero near both strip ends: flush joins, clean jumps
      const edge = Math.min(1, (depth / 2 - Math.abs(lz)) / 5);
      let h =
        amp *
        edge *
        (Math.sin(wz * 0.55 + phase) * 0.55 +
          Math.sin(wz * 0.21 + lx * 0.45 + phase * 1.7) * 0.45 +
          Math.sin(lx * 0.9 + wz * 0.13 + phase * 0.6) * 0.3);
      // The SPINE bends and rolls the whole strip. Unlike the surface noise it
      // is NOT faded at the ends — neighbouring strips have to meet flush, and
      // they only do that if both evaluate the same centreline at the join.
      if (opts.spine) {
        const sp = opts.spine(wz);
        pos.setX(i, lx + sp.dx);
        h += sp.dy;
      }
      pos.setY(i, h);
    }
    geo.computeVertexNormals();
    if(trail)geo.setAttribute('aJungleTrail',new THREE.BufferAttribute(trail,2));
    const mesh = new THREE.Mesh(
      geo,
      this.patterned(mat, width, depth, opts.tex ?? "jungle"),
    );
    mesh.position.set(cx, baseY, cz);
    if(this.jungleAtmosphere){
      mesh.material.userData.jungleTrail=true;
      mesh.material.userData.jungleGrassTexture=this.surfaceTexture('grass');
    }
    mesh.name = name;
    // THE STRIP IS ITS OWN COMPONENT. Capture used to flatten a displaced
    // plane to its bounding box, so editing a level traded every roll, bend
    // and bump for one dead-level slab. The centreline is sampled off the
    // spine here and rides on the mesh; captureData ships it instead of the
    // box, and buildTerrain plays it back through this same function.
    //
    // BERMS BELONG TO THE STRIP. They used to capture separately, as chunk
    // walls plus lip rails, which round-tripped but came back grey and
    // straight-edged — a generic wall has no idea it was a mossy kerb bending
    // along a path. As a property of the strip they rebuild from the same
    // spine, in the same material, and a level sheds ~330 components.
    const nearZ = Math.max(z0, z1);
    const r2 = (n: number): number => Math.round(n * 100) / 100;
    const nodes: [number, number, number, number][] = [];
    const steps = Math.max(2, Math.round(depth / 6));
    for (let i = 0; i <= steps; i++) {
      const wz = nearZ - (depth * i) / steps;
      const sp = opts.spine ? opts.spine(wz) : { dx: 0, dy: 0 };
      nodes.push([r2(sp.dx), r2(wz - nearZ), 0, r2(sp.dy)]);
    }
    mesh.userData.terrainComp = {
      t: "terrain",
      p: [r2(cx), r2(baseY), r2(nearZ)],
      w: r2(width),
      amp: r2(amp),
      berms: opts.berms !== false,
      tex: opts.tex ?? "jungle",
      color:
        "#" +
        (mat as THREE.MeshLambertMaterial).color.getHexString(),
      ...((mat as THREE.MeshLambertMaterial).emissive?.getHex()
        ? { emissive: `#${(mat as THREE.MeshLambertMaterial).emissive.getHexString()}` } : {}),
      pts: nodes,
      curve: opts.curve,
      nm: name,
    } as CustomComponent;
    this.root.add(mesh);
    this.groundMeshes.push(mesh);
    if (opts.berms !== false)
      this.berms(z0, z1, baseY, width, cx, opts.spine);
  }

  /** Build one terrain component — the other half of the stamp in jungle(). */
  private buildTerrain(c: CustomComponent): void {
    // nodes are [dx, dz, corner radius, dy] from p, the rail convention, so
    // the pen tool and the per-node fields work on a floor the same way they
    // work on a grind line. Sorted near-to-far, because a dragged node can
    // cross its neighbour and the strip must not turn inside out.
    const raw = (c.pts && c.pts.length >= 2 ? c.pts : [[0, 0], [0, -40]]) as (
      | [number, number]
      | [number, number, number]
      | [number, number, number, number]
    )[];
    const nodes = raw
      .map((q) => ({ dx: q[0] ?? 0, z: c.p[2] + (q[1] ?? 0), dy: q[3] ?? 0 }))
      .sort((a, b) => b.z - a.z);
    const linearSpine: Spine = (wz) => {
      if (wz >= nodes[0].z) return { dx: nodes[0].dx, dy: nodes[0].dy };
      const last = nodes[nodes.length - 1];
      if (wz <= last.z) return { dx: last.dx, dy: last.dy };
      for (let i = 0; i < nodes.length - 1; i++) {
        const a = nodes[i];
        const b = nodes[i + 1];
        if (wz <= a.z && wz >= b.z) {
          const t = a.z === b.z ? 0 : (a.z - wz) / (a.z - b.z);
          return {
            dx: a.dx + (b.dx - a.dx) * t,
            dy: a.dy + (b.dy - a.dy) * t,
          };
        }
      }
      return { dx: 0, dy: 0 };
    };
    // Terrain used to accept the shared `curve` field but ignore it. A
    // shape-preserving cubic gives the floor, walls and lip one C1-continuous
    // centreline while avoiding the wide overshoots a free Catmull-Rom can
    // produce beside a narrow road. Stations increase down-course even though
    // world Z decreases.
    const stations = nodes.map((node) => nodes[0].z - node.z);
    const cubicReady =
      c.curve === "spline" &&
      nodes.length >= 3 &&
      stations.every(
        (station, index) => index === 0 || station > stations[index - 1],
      );
    const monotoneTangents = (values: number[]): number[] => {
      const secants: number[] = [];
      for (let i = 0; i < values.length - 1; i++) {
        secants.push(
          (values[i + 1] - values[i]) / (stations[i + 1] - stations[i]),
        );
      }
      const tangents = new Array<number>(values.length);
      tangents[0] = secants[0];
      tangents[tangents.length - 1] = secants[secants.length - 1];
      for (let i = 1; i < values.length - 1; i++) {
        const before = secants[i - 1];
        const after = secants[i];
        if (before === 0 || after === 0 || before * after <= 0) {
          tangents[i] = 0;
          continue;
        }
        const hBefore = stations[i] - stations[i - 1];
        const hAfter = stations[i + 1] - stations[i];
        const w1 = 2 * hAfter + hBefore;
        const w2 = hAfter + 2 * hBefore;
        tangents[i] = (w1 + w2) / (w1 / before + w2 / after);
      }
      return tangents;
    };
    const dxValues = nodes.map((node) => node.dx);
    const dyValues = nodes.map((node) => node.dy);
    const dxTangents = cubicReady ? monotoneTangents(dxValues) : [];
    const dyTangents = cubicReady ? monotoneTangents(dyValues) : [];
    const hermite = (
      values: number[],
      tangents: number[],
      index: number,
      t: number,
    ): number => {
      const h = stations[index + 1] - stations[index];
      const t2 = t * t;
      const t3 = t2 * t;
      return (
        (2 * t3 - 3 * t2 + 1) * values[index] +
        (t3 - 2 * t2 + t) * h * tangents[index] +
        (-2 * t3 + 3 * t2) * values[index + 1] +
        (t3 - t2) * h * tangents[index + 1]
      );
    };
    const splineSpine: Spine = (wz) => {
      if (!cubicReady) return linearSpine(wz);
      const station = THREE.MathUtils.clamp(
        nodes[0].z - wz,
        stations[0],
        stations[stations.length - 1],
      );
      let index = 0;
      while (
        index < stations.length - 2 &&
        station > stations[index + 1]
      )
        index++;
      const span = stations[index + 1] - stations[index];
      const t = span > 1e-6 ? (station - stations[index]) / span : 0;
      return {
        dx: hermite(dxValues, dxTangents, index, t),
        dy: hermite(dyValues, dyTangents, index, t),
      };
    };
    const spine = cubicReady ? splineSpine : linearSpine;
    const z0 = nodes[0].z;
    const z1 = nodes[nodes.length - 1].z;
    if (Math.abs(z0 - z1) < 1) return; // degenerate: nothing to sweep
    const firstChild = this.root.children.length;
    const firstWall = this.walls.length;
    const firstRail = this.rails.length;
    this.jungle(
      c.nm ?? "terrain",
      z0,
      z1,
      c.p[1],
      Math.max(1, c.w ?? 12),
      new THREE.MeshLambertMaterial({
        color: c.color ? new THREE.Color(c.color) : 0x4f9a42,
        emissive: c.emissive ?? "#000000",
      }),
      {
        amp: c.amp ?? 0.45,
        tex: c.tex ?? "jungle",
        spine,
        berms: c.berms === true,
        curve: c.curve,
      },
      c.p[0],
    );
    // Terrain is a strip in its authored local Z direction. Rotate the
    // completed strip as a unit so a course turn cannot collapse its stations
    // to one world-Z coordinate. Rendering, support rays, grind paths and
    // precise berm collision must all share this transform.
    const yaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
    const transform = new THREE.Matrix4()
      .makeTranslation(...c.p)
      .multiply(new THREE.Matrix4().makeRotationY(yaw))
      .multiply(new THREE.Matrix4().makeTranslation(-c.p[0], -c.p[1], -c.p[2]));
    for (const child of this.root.children.slice(firstChild)) {
      if (child.userData.terrainComp)
        child.userData.terrainComp = JSON.parse(JSON.stringify(c)) as CustomComponent;
      if (yaw !== 0) child.applyMatrix4(transform);
    }
    if (yaw !== 0) {
      const paths = new Set<WallPathRuntime>();
      for (const box of this.walls.slice(firstWall)) {
        box.applyMatrix4(transform);
        const path = this.wallPathByBox.get(box);
        if (path) paths.add(path);
      }
      for (const path of paths)
        for (const point of path.spine) {
          const world = new THREE.Vector3(point.x, point.y, point.z).applyMatrix4(transform);
          point.x = world.x; point.y = world.y; point.z = world.z;
        }
      for (const rail of this.rails.slice(firstRail)) {
        for (const point of rail.points) point.applyMatrix4(transform);
        rail.rebake();
      }
    }
  }

  wallPathForBox(box: THREE.Box3): WallPathRuntime | null {
    return this.wallPathByBox.get(box) ?? null;
  }

  wallPathSegmentForBox(box: THREE.Box3): number | undefined {
    return this.wallPathSegmentByBox.get(box);
  }

  /** Whether an unseen boundary of the course (a `wallpath` with `containment`) stands between two places, seen from above. */
  boundaryBetween(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }): boolean {
    const dx = to.x - from.x, dz = to.z - from.z, y = Math.max(from.y, to.y);
    for (const box of this.containmentWalls) {
      const path = this.wallPathForBox(box), segment = this.wallPathSegmentForBox(box);
      if (!path || segment === undefined || y < box.min.y || y > box.max.y) continue;
      const a = path.spine[segment], b = path.spine[(segment + 1) % path.spine.length];
      const ex = b.x - a.x, ez = b.z - a.z, across = dx * ez - dz * ex;
      if (Math.abs(across) < 1e-9) continue; // (side by side)
      const way = ((a.x - from.x) * ez - (a.z - from.z) * ex) / across, along = ((a.x - from.x) * dz - (a.z - from.z) * dx) / across;
      if (way > 0 && way < 1 && along >= 0 && along <= 1) return true;
    }
    return false;
  }

  private makeWallPathRuntime(
    spine: VertRampNode[],
    halfThickness: number,
    height: number,
    closed: boolean,
    heights?: number[],
  ): WallPathRuntime {
    const stations = [0];
    for (let index = 1; index < spine.length; index++)
      stations.push(
        stations[index - 1] +
          Math.hypot(
            spine[index].x - spine[index - 1].x,
            spine[index].z - spine[index - 1].z,
          ),
      );
    if (closed && spine.length > 2)
      stations.push(
        stations[stations.length - 1] +
          Math.hypot(
            spine[0].x - spine[spine.length - 1].x,
            spine[0].z - spine[spine.length - 1].z,
          ),
      );
    return {
      spine,
      stations,
      length: Math.max(0.001, stations[stations.length - 1]),
      halfThickness,
      height,
      heights,
      closed: closed && stations.length === spine.length + 1,
    };
  }

  wallPathSample(path: WallPathRuntime, distance: number, side = 1): WallPathSample {
    const s = path.closed
      ? ((distance % path.length) + path.length) % path.length
      : THREE.MathUtils.clamp(distance, 0, path.length);
    let segment = 0;
    while (
      segment < path.stations.length - 2 &&
      path.stations[segment + 1] < s
    )
      segment++;
    const next = (segment + 1) % path.spine.length;
    const a = path.spine[segment];
    const b = path.spine[next];
    const span = Math.max(1e-6, path.stations[segment + 1] - path.stations[segment]);
    const t = THREE.MathUtils.clamp((s - path.stations[segment]) / span, 0, 1);
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz) || 1;
    const tx = dx / length;
    const tz = dz / length;
    return {
      s,
      x: THREE.MathUtils.lerp(a.x, b.x, t),
      y: THREE.MathUtils.lerp(a.y, b.y, t),
      z: THREE.MathUtils.lerp(a.z, b.z, t),
      tx,
      tz,
      nx: -tz * side,
      nz: tx * side,
      distance: 0,
      crossDistance: 0,
      cap: false,
      height: THREE.MathUtils.lerp(path.heights?.[segment] ?? path.height, path.heights?.[next] ?? path.height, t),
    };
  }

  closestWallPath(
    path: WallPathRuntime,
    x: number,
    z: number,
    segmentHint?: number,
  ): WallPathSample {
    let best: WallPathSample | null = null;
    let bestMetric = Infinity;
    const count = path.closed ? path.spine.length : path.spine.length - 1;
    const first = segmentHint === undefined ? 0 : THREE.MathUtils.clamp(segmentHint, 0, count - 1);
    const end = segmentHint === undefined ? count : first + 1;
    for (let segment = first; segment < end; segment++) {
      const a = path.spine[segment];
      const b = path.spine[(segment + 1) % path.spine.length];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const lengthSq = dx * dx + dz * dz;
      if (lengthSq < 1e-10) continue;
      const rawT = ((x - a.x) * dx + (z - a.z) * dz) / lengthSq;
      const t = THREE.MathUtils.clamp(rawT, 0, 1);
      const px = a.x + dx * t;
      const pz = a.z + dz * t;
      const ox = x - px;
      const oz = z - pz;
      const distance = Math.hypot(ox, oz);
      if (distance >= bestMetric) continue;
      const length = Math.sqrt(lengthSq);
      const tx = dx / length;
      const tz = dz / length;
      let nx = -tz;
      let nz = tx;
      const startCap = !path.closed && segment === 0 && rawT < 0;
      const endCap = !path.closed && segment === count - 1 && rawT > 1;
      if (startCap) {
        nx = -tx;
        nz = -tz;
      } else if (endCap) {
        nx = tx;
        nz = tz;
      }
      if (ox * nx + oz * nz < 0) {
        nx = -nx;
        nz = -nz;
      }
      const cap = startCap || endCap;
      const contactDistance = cap ? Math.abs(ox * nx + oz * nz) : distance;
      const crossDistance = cap
        ? Math.abs(ox * -nz + oz * nx)
        : 0;
      best = {
        s: path.stations[segment] + length * t,
        x: px,
        y: THREE.MathUtils.lerp(a.y, b.y, t),
        z: pz,
        tx,
        tz,
        nx,
        nz,
        distance: contactDistance,
        crossDistance,
        cap,
        height: THREE.MathUtils.lerp(path.heights?.[segment] ?? path.height, path.heights?.[(segment + 1) % path.spine.length] ?? path.height, t),
      };
      bestMetric = distance;
    }
    return best ?? this.wallPathSample(path, 0);
  }

  /**
   * Editor-native continuous masonry/earth wall. Unlike `wall + pts` (a filled
   * polygon), this is an ordered open centreline whose one mesh owns the whole
   * silhouette and UV run. Hidden Box3 slabs remain the shared collision form.
   */
  private buildBendyWall(c: CustomComponent): THREE.Mesh {
    const built = buildBendyWallGeometry(c);
    const visualHeight = Math.max(0.2, c.rise ?? c.s?.[1] ?? 5);
    const invisible = c.invisible === true;
    const base = invisible
      ? new THREE.MeshBasicMaterial({
          color: 0x64d8ff,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
          wireframe: c.containment === true,
        })
      : new THREE.MeshLambertMaterial({
          color: c.color ? new THREE.Color(c.color) : 0x9a8a7a,
          emissive: c.emissive ?? "#000000",
        });
    // Geometry UVs run 0..1 over the whole path/height. patterned() turns that
    // into world-density repeats, so stone courses stay one size without a seam
    // or restart at any knot.
    const material =
      invisible
        ? base
        : this.patterned(base, built.length, visualHeight, c.tex ?? "stone");
    const mesh = new THREE.Mesh(built.geometry, material);
    mesh.name = c.nm ?? "bendy wall";
    mesh.userData.wallPathComp = JSON.parse(JSON.stringify(c)) as CustomComponent;
    mesh.userData.wallPathCollision = built.collision.length;
    mesh.userData.wallPathLength = built.length;
    if (invisible) {
      mesh.visible = false;
      mesh.userData.editorGhost = true;
    }
    this.root.add(mesh);
    const runtime = this.makeWallPathRuntime(
      built.spine,
      Math.max(0.05, c.w ?? 1.2) / 2,
      Math.max(0.2, c.collisionHeight ?? c.rise ?? c.s?.[1] ?? 5),
      built.closed,
      built.heights,
    );
    if (invisible) runtime.colliderOnly = true;
    if (c.glide) runtime.glide = true;
    for (const [index, box] of built.collision.entries()) {
      (c.containment === true ? this.containmentWalls : this.walls).push(box);
      this.wallPathByBox.set(box, runtime);
      this.wallPathSegmentByBox.set(box, built.collisionSegments[index]);
    }
    if (this.jungleAtmosphere && !this.builtFromData && c.tex === "stone" && c.solid !== false) {
      const a = built.spine[0], b = built.spine[built.spine.length - 1];
      this.cladJungleWall((a.x + b.x) / 2, c.p[1], (a.z + b.z) / 2,
        Math.abs(b.x - a.x) + (c.w ?? 1.2), visualHeight, Math.abs(b.z - a.z) + (c.w ?? 1.2));
    }
    return mesh;
  }

  /**
   * Curve-authored timber road / bamboo scaffold. The decorative planks are
   * deliberately not gameplay colliders: one closed swept prism owns support,
   * underside and ledge geometry, so a fast board never catches a plank seam.
   */
  private buildWoodPath(c: CustomComponent): void {
    const wallBefore=this.walls.length;
    const raw = c.pts && c.pts.length >= 2 ? c.pts : [[0, 0], [0, -24]];
    const knots = raw.map(
      (q) =>
        new THREE.Vector3(
          c.p[0] + (q[0] ?? 0),
          c.p[1] + (q[3] ?? 0),
          c.p[2] + (q[1] ?? 0),
        ),
    );
    const nodeWidths = knots.map((_, index) =>
      Math.max(0.8, c.widths?.[index] ?? c.w ?? 6),
    );
    const nodeBanks = raw.map((q) => THREE.MathUtils.degToRad(q[4] ?? 0));
    let polyLength = 0;
    for (let index = 1; index < knots.length; index++)
      polyLength += knots[index].distanceTo(knots[index - 1]);
    if (polyLength < 1) return;

    const sourceProfile = woodPathProfileForComponent(c);
    const profile: WoodPathProfile = {
      ...sourceProfile,
      deckThickness: c.s?.[1] ?? sourceProfile.deckThickness,
      plankSpacing: c.spacing ?? sourceProfile.plankSpacing,
      bentSpacing: c.baySpacing ?? sourceProfile.bentSpacing,
    };

    const sampleCount = THREE.MathUtils.clamp(
      Math.ceil(polyLength / profile.pathSampleSpacing),
      2,
      8192,
    );
    const spline =
      c.curve === "spline" && knots.length >= 3
        ? new THREE.CatmullRomCurve3(knots, false, "centripetal", 0.35)
        : null;
    type WoodFrame = {
      center: THREE.Vector3;
      forward: THREE.Vector3;
      right: THREE.Vector3;
      up: THREE.Vector3;
      width: number;
      arc: number;
    };
    const frames: WoodFrame[] = [];
    let arc = 0;
    for (let index = 0; index <= sampleCount; index++) {
      const t = index / sampleCount;
      let center: THREE.Vector3;
      let forward: THREE.Vector3;
      if (spline) {
        center = spline.getPoint(t);
        forward = spline.getTangent(t).normalize();
      } else {
        const f = t * (knots.length - 1);
        const segment = Math.min(knots.length - 2, Math.floor(f));
        const local = Math.min(1, f - segment);
        center = knots[segment].clone().lerp(knots[segment + 1], local);
        forward = knots[segment + 1].clone().sub(knots[segment]).normalize();
      }
      if (Math.abs(forward.y) > 0.98) forward.z += 0.02;
      forward.normalize();
      const nodeF = t * (knots.length - 1);
      const node = Math.min(knots.length - 2, Math.floor(nodeF));
      const nodeT = Math.min(1, nodeF - node);
      const width = THREE.MathUtils.lerp(
        nodeWidths[node],
        nodeWidths[node + 1],
        nodeT,
      );
      const bank = THREE.MathUtils.lerp(
        nodeBanks[node],
        nodeBanks[node + 1],
        nodeT,
      );
      const flatRight = new THREE.Vector3()
        .crossVectors(new THREE.Vector3(0, 1, 0), forward)
        .normalize();
      const flatUp = new THREE.Vector3().crossVectors(forward, flatRight).normalize();
      const right = flatRight
        .clone()
        .multiplyScalar(Math.cos(bank))
        .addScaledVector(flatUp, Math.sin(bank))
        .normalize();
      const up = new THREE.Vector3().crossVectors(forward, right).normalize();
      if (frames.length) arc += center.distanceTo(frames[frames.length - 1].center);
      frames.push({ center, forward, right, up, width, arc });
    }

    const supportMeshes = c.terrainSupports
      ? this.groundMeshes.filter(mesh => !mesh.userData.woodPathComp)
      : [];
    const probeCount = terrainSupportProbeCount(c, arc);
    if (probeCount > 0 && supportMeshes.length > 0) {
      const triangles = supportMeshes.reduce((sum, mesh) => sum + Math.floor(
        (mesh.geometry.index?.count ?? mesh.geometry.getAttribute("position")?.count ?? 0) / 3,
      ), 0);
      const work = probeCount * triangles;
      if (!Number.isFinite(work) || this.terrainSupportTriangleTests + work > MAX_TERRAIN_SUPPORT_RAW_TRIANGLES)
        throw new RangeError("Terrain support probing exceeds the level triangle-work limit.");
      this.terrainSupportTriangleTests += work;
      this.root.updateMatrixWorld(true);
      this.installGroundAcceleration(supportMeshes);
    }

    const thickness = profile.deckThickness;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (const frame of frames) {
      const left = frame.center.clone().addScaledVector(frame.right, -frame.width / 2);
      const right = frame.center.clone().addScaledVector(frame.right, frame.width / 2);
      const leftBottom = left.clone().addScaledVector(frame.up, -thickness);
      const rightBottom = right.clone().addScaledVector(frame.up, -thickness);
      for (const point of [left, right, leftBottom, rightBottom])
        positions.push(point.x, point.y, point.z);
      uvs.push(0, frame.arc / 3, 1, frame.arc / 3, 0, frame.arc / 3, 1, frame.arc / 3);
    }
    for (let index = 0; index < frames.length - 1; index++) {
      const a = index * 4;
      const b = a + 4;
      // top, bottom, left side, right side
      indices.push(a, b, b + 1, a, b + 1, a + 1);
      indices.push(a + 2, b + 3, b + 2, a + 2, a + 3, b + 3);
      indices.push(a, a + 2, b + 2, a, b + 2, b);
      indices.push(a + 1, b + 1, b + 3, a + 1, b + 3, a + 3);
    }
    const last = (frames.length - 1) * 4;
    indices.push(0, 1, 3, 0, 3, 2);
    indices.push(last, last + 3, last + 1, last, last + 2, last + 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const deckHex = c.color ? new THREE.Color(c.color).getHex() : 0x8b5a2b;
    const deckTexture = c.tex ?? "plank";
    const deckMaterial = this.baseMat(
      `woodpath-deck:${deckHex.toString(16)}:${deckTexture}`,
      deckHex,
      deckTexture,
      1,
      1,
    );
    // Unity's swept deck is collision-only; individual boards own every
    // visible top/side pixel. Rendering both surfaces coplanar caused the
    // Island Hopper sand/boardwalk shimmer and defeats future board palettes.
    deckMaterial.colorWrite = false;
    deckMaterial.depthWrite = false;
    const deck = new THREE.Mesh(geometry, deckMaterial);
    deck.name = c.nm ?? "procedural wood path";
    deck.userData.woodPathComp = JSON.parse(JSON.stringify(c)) as CustomComponent;
    deck.userData.surfaceName = "wood";
    deck.userData.vert = false;
    deck.userData.undersideThickness = thickness;
    deck.userData.collisionOnly = true;
    this.root.add(deck);
    this.groundMeshes.push(deck);
    const sideInset = Math.min(0.25, thickness * 0.4);
    for (let index = 1; index < frames.length; index++) {
      const before = frames[index - 1];
      const after = frames[index];
      // Collision is split into narrow edge slabs. A single AABB spanning the
      // whole cross-section reaches from the high bank edge to the low one and
      // puts an invisible wall above the low riding surface. Per-edge boxes
      // keep the swept deck seamless without filling that banked air space.
      for (const side of [-1, 1]) {
        const beforeTop = before.center
          .clone()
          .addScaledVector(before.right, (side * before.width) / 2);
        const afterTop = after.center
          .clone()
          .addScaledVector(after.right, (side * after.width) / 2);
        const solid = new THREE.Box3().setFromPoints([
          beforeTop,
          afterTop,
          beforeTop.clone().addScaledVector(before.up, -thickness),
          afterTop.clone().addScaledVector(after.up, -thickness),
        ]);
        solid.max.y -= sideInset;
        if (solid.max.y > solid.min.y + 0.02) {
          solid.expandByVector(new THREE.Vector3(0.03, 0, 0.03));
          this.walls.push(solid);
        }
      }
    }

    const scaffold = c.scaffold === true;
    const makeRails = c.rails ?? scaffold;
    const makeSupports = c.supports ?? scaffold;
    const frameAtArc = (distance: number): WoodFrame => {
      const target = THREE.MathUtils.clamp(distance, 0, arc);
      let low = 0;
      let high = frames.length - 1;
      while (low + 1 < high) {
        const middle = (low + high) >> 1;
        if (frames[middle].arc < target) low = middle;
        else high = middle;
      }
      const before = frames[low];
      const after = frames[Math.min(frames.length - 1, high)];
      const span = after.arc - before.arc;
      const t = span > 1e-6 ? (target - before.arc) / span : 0;
      return {
        center: before.center.clone().lerp(after.center, t),
        forward: before.forward.clone().lerp(after.forward, t).normalize(),
        right: before.right.clone().lerp(after.right, t).normalize(),
        up: before.up.clone().lerp(after.up, t).normalize(),
        width: THREE.MathUtils.lerp(before.width, after.width, t),
        arc: target,
      };
    };
    const asKitFrame = (frame: WoodFrame): WoodPathFrame => ({
      center: frame.center.toArray() as [number, number, number],
      forward: frame.forward.toArray() as [number, number, number],
      right: frame.right.toArray() as [number, number, number],
      up: frame.up.toArray() as [number, number, number],
      width: frame.width,
    });
    const supportRay = new THREE.Raycaster();
    // Only this private height lookup needs the closest face per mesh. Keep
    // the all-hit contract intact for gameplay, picking and collision callers.
    supportRay.firstHitOnly = true;
    const layout = buildWoodPathLayout(
      {
        length: arc,
        sampleAtDistance: (distance) => asKitFrame(frameAtArc(distance)),
      },
      {
        profile,
        plankSeed: c.seed ?? 7319,
        poleSeed: (c.seed ?? 7319) ^ 0x6f2b,
        plankVariantWeights: WOOD_PATH_PLANK_WEIGHTS,
        poleVariantWeights: WOOD_PATH_POLE_WEIGHTS,
        fallbackBaseY: c.supportBaseY,
        fallbackSupportDepth: c.supportDepth ?? c.rise ?? 3.5,
        includeSupports: makeSupports,
        includeHandrails: makeRails,
        supportBottom:
          supportMeshes.length > 0
            ? (request) => {
                supportRay.set(
                  new THREE.Vector3().fromArray(request.probeOrigin),
                  new THREE.Vector3(0, -1, 0),
                );
                supportRay.far = Math.max(
                  80,
                  Math.abs(request.probeOrigin[1] - request.fallback[1]) * 4,
                );
                const work = groundRaycastWork(supportMeshes, supportRay.ray,
                  MAX_TERRAIN_SUPPORT_TRIANGLE_TESTS - this.terrainSupportRayWork);
                if (this.terrainSupportRayWork + work > MAX_TERRAIN_SUPPORT_TRIANGLE_TESTS)
                  throw new RangeError("Terrain support probing exceeds the level triangle-work limit.");
                this.terrainSupportRayWork += work;
                const hit = supportRay.intersectObjects(supportMeshes, false)[0];
                return hit
                  ? [request.top[0], hit.point.y, request.top[2]]
                  : null;
              }
            : undefined,
      },
    );

    // A complete Meshy section may replace this path's presentation while
    // its native support, rail and barrier data stays available to the editor.
    if(!c.artProxy){
      const [planks,poles]=buildWoodPathMeshes(layout,c.seed??7319,c.plankPalette,c.polePalette);
      // A greybox level draws a walkway's boards and posts in the scenery's one flat grey.
      if(this.jungleStyle==='greybox'){
        const timber=this.greyboxColours&&c.color?new THREE.Color(c.color):null;
        const boards=new THREE.MeshLambertMaterial({color:timber??GREYBOX_SCENERY_COLOUR}),posts=timber?new THREE.MeshLambertMaterial({color:timber.clone().multiplyScalar(.55)}):boards;
        for(const [part,flat] of [[planks,boards],[poles,posts]] as const)part.traverse(object=>{if(object instanceof THREE.Mesh)object.material=flat;});
      }
      this.root.add(planks,poles);
    }

    if (makeRails) {
      for (const railLayout of layout.rails) {
        const rail = new Rail(
          railLayout.points.map((point) => new THREE.Vector3().fromArray(point)),
          false,
        );
        this.rails.push(rail);
        // These rails are regenerated by their woodpath component on import.
        // Capturing them again duplicates the handrails and their work budget.
        this.terrainRails.add(rail);
      }
    }

    const addOrientedBarrier = (
      center: readonly number[],
      memberBasis: { right: readonly number[]; up: readonly number[]; forward: readonly number[] },
      size: readonly number[],
    ): void => {
      const box = new THREE.Box3().makeEmpty();
      const c0 = new THREE.Vector3().fromArray(center);
      const right = new THREE.Vector3().fromArray(memberBasis.right);
      const up = new THREE.Vector3().fromArray(memberBasis.up);
      const forward = new THREE.Vector3().fromArray(memberBasis.forward);
      for (const sx of [-1, 1])
        for (const sy of [-1, 1])
          for (const sz of [-1, 1])
            box.expandByPoint(
              c0
                .clone()
                .addScaledVector(right, (sx * size[0]) / 2)
                .addScaledVector(up, (sy * size[1]) / 2)
                .addScaledVector(forward, (sz * size[2]) / 2),
            );
      this.walls.push(box);
    };
    for (const barrier of layout.balustradeBarriers)
      addOrientedBarrier(barrier.center, barrier.basis, barrier.size);

    // What a body meets under the deck is a plumb column under each end of
    // every bent, as it always was. The carpentry drawn round it (thicker
    // posts in two or three logs, leaning a little) is not collision.
    if (makeSupports)
      for (const bent of layout.bents)
        for (const [base, top] of [[bent.leftBase, bent.leftTop], [bent.rightBase, bent.rightTop]] as const) {
          const foot = new THREE.Vector3().fromArray(base), head = new THREE.Vector3().fromArray(top);
          if (foot.distanceTo(head) < 1e-5) continue;
          this.walls.push(new THREE.Box3().setFromPoints([foot, head]).expandByScalar(layout.profile.postRadius + 0.015));
        }
    for(let i=wallBefore;i<this.walls.length;i++)this.worldWallSources.set(this.walls[i],deck);
  }

  private configureTrampoline(mesh: THREE.Mesh, c: CustomComponent): void {
    const pad = mesh.userData;
    pad.trampolineBounce = Math.max(.1, trampolineBounce(c));
    pad.trampolineHeldMult = c.t === 'mover' ? 1.25 : Math.max(1, c.amp ?? 1.25);
    pad.trampolineLegacyBounce = c.legacyBounce ?? (c.bounce === undefined ? c.speed ?? 16 : pad.trampolineBounce);
    // Only converted pads received the 1.2× increase. Recover their first
    // authored speeds exactly for runs recorded between the two releases.
    if (c.legacyBounce !== undefined) pad.trampolineFirstConversion = Number((pad.trampolineBounce / 1.2).toFixed(2));
  }

  private buildMechanicPad(
    c: CustomComponent,
    color: number,
    emissive: number,
  ): THREE.Mesh {
    const size = c.s ?? [5, 0.45, 5];
    const material = new THREE.MeshLambertMaterial({ color: c.color ?? color, emissive });
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(size[0], Math.max(0.08, size[1]), size[2]),
      material,
    );
    mesh.position.set(c.p[0], c.p[1] - Math.max(0.08, size[1]) / 2, c.p[2]);
    mesh.rotation.y = THREE.MathUtils.degToRad(c.yaw ?? 0);
    mesh.name = c.nm ?? c.t;
    mesh.userData.undersideThickness = Math.max(0.08, size[1]);
    if (c.edgeGrinding !== undefined) mesh.userData.edgeGrinding = c.edgeGrinding;
    this.root.add(mesh);
    this.groundMeshes.push(mesh);
    // Only the body below the top is a wall. The top remains a valid landing.
    const bodyHeight = Math.max(0.02, size[1] - 0.16);
    const yaw = c.yaw ?? 0;
    if (Math.abs(yaw % 180) < 0.001) {
      this.walls.push(
        new THREE.Box3().setFromCenterAndSize(
          new THREE.Vector3(mesh.position.x, c.p[1] - 0.16 - bodyHeight / 2, mesh.position.z),
          new THREE.Vector3(size[0] * 0.96, bodyHeight, size[2] * 0.96),
        ),
      );
    } else {
      this.fillWallSlabs(
        rectCorners(size[0] * 0.96, size[2] * 0.96, yaw),
        c.p[0],
        c.p[2],
        c.p[1] - 0.16 - bodyHeight,
        bodyHeight,
      );
    }
    return mesh;
  }

  private trickGateSealTexture(trick: DeckTrickKind): THREE.CanvasTexture {
    const cached = this.trickGateTexCache.get(trick);
    if (cached) return cached;
    const info = deckTrickInfo(trick);
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d")!;
    const paint = (): void => {
      ctx.clearRect(0, 0, 512, 512);
      const glow = ctx.createRadialGradient(256, 230, 20, 256, 256, 256);
      glow.addColorStop(0, "rgba(255,126,183,0.98)");
      glow.addColorStop(0.72, "rgba(255,55,126,0.92)");
      glow.addColorStop(1, "rgba(92,8,51,0.96)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 512, 512);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      const titleSize = info.label.length > 10 ? 48 : 60;
      ctx.font = `900 ${titleSize}px "Roo", sans-serif`;
      ctx.lineWidth = 12;
      ctx.strokeStyle = "rgba(37,13,48,0.92)";
      ctx.strokeText(info.label.toUpperCase(), 256, 205);
      ctx.fillStyle = "#fff6ca";
      ctx.fillText(info.label.toUpperCase(), 256, 205);
      ctx.font = '800 30px "Roo", sans-serif';
      ctx.lineWidth = 8;
      ctx.strokeText("BOARD AIR", 256, 285);
      ctx.fillStyle = "#8ff7ff";
      ctx.fillText("BOARD AIR", 256, 285);
      ctx.font = '800 25px "Roo", sans-serif';
      ctx.lineWidth = 7;
      ctx.strokeText(info.recipe, 256, 340);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(info.recipe, 256, 340);
    };
    paint();
    const texture = Level.finishTex(new THREE.CanvasTexture(canvas), false);
    if (!rooLoaded) {
      void rooReady.then(() => {
        if (texture.userData.disposed) return;
        paint();
        texture.needsUpdate = true;
      });
    }
    this.trickGateTexCache.set(trick, texture);
    return texture;
  }

  private buildTrickGate(c: CustomComponent): void {
    const trick = c.trick ?? "kick";
    const radius = Math.max(0.8, c.radius ?? 2.2);
    const authoredFrame = c.s ?? [12, 8, 0.6];
    const frameSize: [number, number, number] = [
      Math.max(authoredFrame[0], radius * 2 + 0.4),
      Math.max(authoredFrame[1], radius * 2 + 0.4),
      Math.max(0.1, authoredFrame[2]),
    ];
    const yaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
    const normal = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).normalize();
    const group = new THREE.Group();
    group.position.set(c.p[0], c.p[1], c.p[2]);
    group.rotation.y = yaw;
    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x54dfff });
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius + 0.45, 0.32, 6, 28),
      ringMaterial,
    );
    const seal = new THREE.Group();
    const sealGeometry = new THREE.CircleGeometry(radius, 28);
    const sealMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.trickGateSealTexture(trick),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const sealFront = new THREE.Mesh(sealGeometry, sealMaterial);
    sealFront.position.z = 0.03;
    const sealBack = new THREE.Mesh(sealGeometry, sealMaterial);
    sealBack.position.z = -0.03;
    sealBack.rotation.y = Math.PI; // readable, not mirrored, from the far side
    seal.add(sealFront, sealBack);
    group.add(ring, seal);
    const frameMaterial = new THREE.MeshLambertMaterial({ color: 0x273044 });
    const sideWidth = Math.max(0.2, (frameSize[0] - radius * 2) / 2);
    const capHeight = Math.max(0.2, (frameSize[1] - radius * 2) / 2);
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(sideWidth, frameSize[1], frameSize[2]),
        frameMaterial,
      );
      pillar.position.x = side * (radius + sideWidth / 2);
      group.add(pillar);
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(radius * 2, capHeight, frameSize[2]),
        frameMaterial,
      );
      cap.position.y = side * (radius + capHeight / 2);
      group.add(cap);
    }
    group.name = `${deckTrickInfo(trick).label} trick gate`;
    this.root.add(group);
    this.trickGates.push({
      center: group.position.clone(),
      normal,
      radius,
      outerRadius: radius + 0.9,
      halfWidth: frameSize[0] / 2,
      halfHeight: frameSize[1] / 2,
      halfDepth: frameSize[2] / 2,
      trick,
      unlocked: false,
      seal,
      ring,
    });
  }

  private buildTrickRail(c: CustomComponent): void {
    let points: THREE.Vector3[];
    if (c.pts && c.pts.length >= 2) {
      points = roundCorners(c.pts, false).map(
        (q) => new THREE.Vector3(c.p[0] + q.x, c.p[1] + q.y, c.p[2] + q.z),
      );
    } else {
      const length = c.len ?? 12;
      const yaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
      const dx = (Math.sin(yaw) * length) / 2;
      const dz = (Math.cos(yaw) * length) / 2;
      points = [
        new THREE.Vector3(c.p[0] - dx, c.p[1], c.p[2] - dz),
        new THREE.Vector3(c.p[0] + dx, c.p[1], c.p[2] + dz),
      ];
    }
    const rail = new Rail(points, true);
    rail.grindable = false;
    rail.object.traverse((object) => {
      const material = (object as THREE.Mesh).material;
      if (!material) return;
      for (const value of Array.isArray(material) ? material : [material]) {
        value.transparent = true;
        value.opacity = 0.2;
      }
    });
    this.rails.push(rail);
    this.root.add(rail.object);
    this.trickRails.push({
      rail,
      trick: c.trick ?? "kick",
      unlocked: false,
      styled: false,
      presentation: rail.object,
    });
  }

  private buildReturnPortal(c: CustomComponent): void {
    const size = c.s ?? [3, 4, 1.2];
    const yaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
    const footprint = rectCorners(size[0], size[2], c.yaw ?? 0);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [x, z] of footprint) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    const box = new THREE.Box3().setFromCenterAndSize(
      new THREE.Vector3(c.p[0], c.p[1] + size[1] / 2, c.p[2]),
      new THREE.Vector3(maxX - minX, size[1], maxZ - minZ),
    );
    const group = new THREE.Group();
    group.position.set(c.p[0], c.p[1] + size[1] / 2, c.p[2]);
    group.rotation.y = yaw;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(Math.min(size[0], size[1]) * 0.38, 0.18, 6, 24),
      new THREE.MeshBasicMaterial({ color: 0x9f72ff }),
    );
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(Math.min(size[0], size[1]) * 0.34, 24),
      new THREE.MeshBasicMaterial({
        color: 0x4a20aa,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    glow.position.z = 0.02;
    group.add(ring, glow);
    group.name = "return portal";
    this.root.add(group);
    const exitYaw = THREE.MathUtils.degToRad(c.exitYaw ?? 0);
    this.returnPortals.push({
      box,
      localBox: new THREE.Box3().setFromCenterAndSize(
        new THREE.Vector3(),
        new THREE.Vector3(size[0], size[1], size[2]),
      ),
      center: group.position.clone(),
      yaw,
      destination: new THREE.Vector3(...(c.to ?? c.p)),
      heading: new THREE.Vector3(Math.sin(exitYaw), 0, -Math.cos(exitYaw)),
      airOnly: c.airOnly === true,
      visual: group,
    });
  }

  private buildGrindosaurus(c: CustomComponent): void {
    const yaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
    const value = new Grindosaurus(new THREE.Vector3(...c.p), new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
      Math.max(0,c.range ?? 4), Math.max(0,c.speed ?? 1.5), c.coverage ?? .65);
    this.root.add(value.group, value.rail.object);
    this.rails.push(value.rail);
    this.grindosauri.push(value);
    this.grindosaurusByRail.set(value.rail, value);
  }


  grindosaurusFor(rail: Rail): Grindosaurus | null {
    return this.grindosaurusByRail.get(rail) ?? null;
  }

  isTrickRail(rail: Rail): boolean {
    return this.trickRails.some((value) => value.rail === rail);
  }

  defeatGrindosaurus(value: Grindosaurus): void {
    if (!value.alive) return;
    value.defeat();
    puffs.burst("spark",value.position.x,value.position.y+2.14,value.position.z,{count:10,strength:1.1});
    sfx.play("enemyDown", 0.8, 0.75);
  }

  syncTrickPrimitives(
    tricks: ReadonlySet<DeckTrickKind>,
    comboLive: boolean,
    source?: object,
  ): void {
    if (source) {
      if (comboLive || tricks.size > 0)
        this.trickPrimitiveSources.set(source, {
          tricks: new Set(tricks),
          comboLive,
        });
      else this.trickPrimitiveSources.delete(source);
    } else {
      // Constructor/reset calls own the whole level and intentionally retire
      // every rider's previous combo evidence.
      this.trickPrimitiveSources.clear();
    }
    const combined = source
      ? this.combinedTrickPrimitiveState()
      : { tricks, comboLive };
    this.applyTrickPrimitiveState(combined.tricks, combined.comboLive);
  }

  private combinedTrickPrimitiveState(): {
    tricks: Set<DeckTrickKind>;
    comboLive: boolean;
  } {
    const tricks = new Set<DeckTrickKind>();
    let comboLive = false;
    for (const state of this.trickPrimitiveSources.values()) {
      if (!state.comboLive) continue;
      comboLive = true;
      for (const trick of state.tricks) tricks.add(trick);
    }
    return { tricks, comboLive };
  }

  private applyTrickPrimitiveState(
    tricks: ReadonlySet<DeckTrickKind>,
    comboLive: boolean,
  ): void {
    for (const gate of this.trickGates) {
      gate.seal.visible = !gate.unlocked;
      gate.ring.scale.setScalar(gate.unlocked ? 1.08 : 1);
    }
    for (const value of this.trickRails) {
      const unlocked = comboLive && tricks.has(value.trick);
      if (unlocked === value.unlocked && value.styled) continue;
      value.unlocked = unlocked;
      value.styled = true;
      value.rail.grindable = unlocked;
      value.presentation.traverse((object) => {
        const mesh = object as THREE.Mesh;
        let material = mesh.material;
        if (!material) return;
        // dressRails shares one material across every authored rail. A trick
        // rail needs its own copy or ghosting it would fade every normal rail
        // in the level as collateral damage.
        if (!mesh.userData.trickRailMaterialOwned) {
          material = Array.isArray(material)
            ? material.map((entry) => entry.clone())
            : material.clone();
          mesh.material = material;
          mesh.userData.trickRailMaterialOwned = true;
        }
        for (const entry of Array.isArray(material) ? material : [material]) {
          entry.transparent = !unlocked;
          entry.opacity = unlocked ? 1 : 0.2;
          entry.needsUpdate = true;
        }
      });
    }
  }

  clearTrickPrimitiveSource(source: object): void {
    this.trickPrimitiveSources.delete(source);
    const combined = this.combinedTrickPrimitiveState();
    this.applyTrickPrimitiveState(combined.tricks, combined.comboLive);
  }

  resolveTrickGateCrossing(
    from: THREE.Vector3,
    to: THREE.Vector3,
    tricks: ReadonlySet<DeckTrickKind>,
    apertureClearance = 0,
    planeHalfExtent = 0,
  ): {
    gate: TrickGate;
    rejected: boolean;
    reason?: "lock" | "frame";
    normal: THREE.Vector3;
    separation: number;
  } | null {
    for (const gate of this.trickGates) {
      const before = from.clone().sub(gate.center).dot(gate.normal);
      const after = to.clone().sub(gate.center).dot(gate.normal);
      const sideSign = Math.sign(Math.abs(before) > 1e-8 ? before : -after) || 1;
      // Plane contact and aperture fit are different measurements. The old
      // spherical `clearance` shrank the opening correctly, but also seated a
      // rejected body only 0.68u from the zero-thickness centre plane even
      // though the visible frame itself is 0.6u deep. Include that half-depth
      // plus a skin so the resolved body can never remain visibly embedded.
      const separation = Math.max(0, planeHalfExtent) + gate.halfDepth + 0.04;
      const delta = after - before;
      const movingToward = delta * sideSign < -1e-8;
      const overlappingNow = Math.abs(after) < separation;
      if (!movingToward && !overlappingNow) continue;

      let crossing: THREE.Vector3 | null = null;
      if (movingToward) {
        const beforeContact = before - sideSign * separation;
        const afterContact = after - sideSign * separation;
        const span = beforeContact - afterContact;
        if (Math.abs(span) > 1e-8 && beforeContact * afterContact <= 0) {
          const t = beforeContact / span;
          if (t >= 0 && t <= 1) {
            crossing = from.clone().lerp(to, t);
          }
        }
      }
      // Recovery path for a body already straddling the frame (for example a
      // lateral entry or an old replay captured before exact separation).
      // Project the current centre onto the plane so the same aperture/frame
      // classification applies, then return an outward normal below.
      if (!crossing && overlappingNow)
        crossing = to.clone().addScaledVector(gate.normal, -after);
      if (!crossing) continue;
      const radial = crossing.clone().sub(gate.center);
      radial.addScaledVector(gate.normal, -radial.dot(gate.normal));
      const distance = radial.length();
      const tangent = new THREE.Vector3(gate.normal.z, 0, -gate.normal.x);
      const side = Math.abs(radial.dot(tangent));
      const vertical = Math.abs(radial.y);
      if (
        side > gate.halfWidth + apertureClearance ||
        vertical > gate.halfHeight + apertureClearance
      )
        continue;
      const clearRadius = Math.max(0.1, gate.radius - apertureClearance);
      if (distance <= clearRadius) {
        // Unlock is a false→true event, not a toll booth. Every later crossing
        // through the open aperture passes silently; otherwise backtracking
        // through it would replay the success sparks and chime forever.
        if (gate.unlocked) continue;
        if (!tricks.has(gate.trick))
          return {
            gate,
            rejected: true,
            reason: "lock",
            normal: gate.normal.clone().multiplyScalar(sideSign),
            separation,
          };
        gate.unlocked = true;
        gate.seal.visible = false;
        return {
          gate,
          rejected: false,
          normal: gate.normal.clone(),
          separation,
        };
      }
      return {
        gate,
        rejected: true,
        reason: "frame",
        normal: gate.normal.clone().multiplyScalar(sideSign),
        separation,
      };
    }
    return null;
  }

  returnPortalAt(
    from: THREE.Vector3,
    to: THREE.Vector3,
    airborne: boolean,
  ): ReturnPortal | null {
    for (const portal of this.returnPortals) {
      if (portal.airOnly && !airborne) continue;
      const localPoint = (value: THREE.Vector3): THREE.Vector3 => {
        const dx = value.x - portal.center.x;
        const dz = value.z - portal.center.z;
        const cos = Math.cos(portal.yaw);
        const sin = Math.sin(portal.yaw);
        return new THREE.Vector3(
          dx * cos - dz * sin,
          value.y - portal.center.y,
          dx * sin + dz * cos,
        );
      };
      const localTo = localPoint(to);
      if (portal.localBox.containsPoint(localTo)) return portal;
      const localFrom = localPoint(from);
      const direction = localTo.clone().sub(localFrom);
      if (direction.lengthSq() <= 1e-10) continue;
      const ray = new THREE.Ray(localFrom, direction.clone().normalize());
      const hit = ray.intersectBox(portal.localBox, new THREE.Vector3());
      if (hit && hit.distanceTo(localFrom) <= direction.length() + 1e-5)
        return portal;
    }
    return null;
  }

  // Firm raised edges: one continuous swept visible wall, a hidden forgiving
  // collision chain, and a grindable top lip. The visible wall follows the
  // exact terrain spine; collision can stay segmented without showing its
  // boxes or restarting the surface texture at every segment.
  private berms(
    z0: number,
    z1: number,
    baseY: number,
    width: number,
    cx = 0,
    spine?: Spine,
  ): void {
    const depth = Math.abs(z1 - z0);
    if (spine) {
      const zNear = Math.max(z0, z1);
      const RENDER_STEP = 1.5;
      const RAIL_STEP = 3;
      // Two metres keeps endpoint-bounded AABBs close to the visible loft
      // without quadrupling the old per-frame wall scan on a kilometre course.
      // Tight curves subdivide only when their lateral shift needs it.
      const COLLISION_MAX_STEP = 2;
      const COLLISION_MAX_SHIFT = 0.75;
      const n = Math.max(2, Math.ceil(depth / RENDER_STEP));
      // The old visible berm was these same short collision boxes merged into
      // one draw call. The draw call was cheap, but the silhouette was still a
      // row of teeth and every box restarted its UVs. Build one true swept
      // prism instead; collision remains the forgiving invisible slab chain.
      const curveMat = this.baseMat("bermCurve", this.bermTint, this.bermTexture(this.jungleAtmosphere ? "dirt" : "jungle"), 1, 1);
      if(this.jungleAtmosphere){
        curveMat.userData.jungleTrail=true;
        curveMat.userData.jungleGrassTexture=this.surfaceTexture('grass');
      }
      for (const side of [-1, 1] as const) {
        const pts: THREE.Vector3[] = [];
        const sections: {
          innerBottom: THREE.Vector3;
          innerTop: THREE.Vector3;
          outerBottom: THREE.Vector3;
          outerTop: THREE.Vector3;
          arc: number;
          center: THREE.Vector3;
        }[] = [];
        let arc = 0;
        for (let i = 0; i <= n; i++) {
          const z = zNear - (depth * i) / n;
          const sp = spine(z);
          const innerX = cx + sp.dx + side * (width / 2 - 0.9);
          const outerX = cx + sp.dx + side * (width / 2);
          const bottomY = baseY + sp.dy - 0.2;
          const topY = baseY + sp.dy + 1.3;
          const center = new THREE.Vector3(
            (innerX + outerX) / 2,
            (bottomY + topY) / 2,
            z,
          );
          if (sections.length) arc += center.distanceTo(sections[sections.length - 1].center);
          sections.push({
            innerBottom: new THREE.Vector3(innerX, bottomY, z),
            innerTop: new THREE.Vector3(innerX, topY, z),
            outerBottom: new THREE.Vector3(outerX, bottomY, z),
            outerTop: new THREE.Vector3(outerX, topY, z),
            arc,
            center,
          });
        }

        // Grinding does not need the render mesh's 1.5m tessellation. A
        // separate 3m path follows the same spline while keeping nearest-rail
        // searches close to the previous segmented-berm cost.
        const railCount = Math.max(2, Math.ceil(depth / RAIL_STEP));
        for (let i = 0; i <= railCount; i++) {
          const z = zNear - (depth * i) / railCount;
          const sp = spine(z);
          pts.push(
            new THREE.Vector3(
              cx + sp.dx + side * (width / 2 - 0.45),
              baseY + sp.dy + 1.35,
              z,
            ),
          );
        }

        const positions: number[] = [];
        const uvs: number[] = [];
        const indices: number[] = [];
        const ab = new THREE.Vector3();
        const ac = new THREE.Vector3();
        const faceNormal = new THREE.Vector3();
        const position = (index: number): THREE.Vector3 =>
          new THREE.Vector3(
            positions[index * 3],
            positions[index * 3 + 1],
            positions[index * 3 + 2],
          );
        const pushQuadIndices = (
          a: number,
          b: number,
          c: number,
          d: number,
          desiredNormal: THREE.Vector3,
        ): void => {
          const pa = position(a);
          faceNormal
            .copy(ab.subVectors(position(b), pa))
            .cross(ac.subVectors(position(c), pa));
          if (faceNormal.dot(desiredNormal) >= 0) {
            indices.push(a, b, c, a, c, d);
          } else {
            indices.push(a, c, b, a, d, c);
          }
        };
        type SectionKey =
          | "innerBottom"
          | "innerTop"
          | "outerBottom"
          | "outerTop";
        const addStrip = (
          left: SectionKey,
          right: SectionKey,
          desiredNormal: (index: number) => THREE.Vector3,
        ): void => {
          const base = positions.length / 3;
          for (const section of sections) {
            for (const [u, key] of [
              [0, left],
              [1, right],
            ] as const) {
              const point = section[key];
              positions.push(point.x, point.y, point.z);
              uvs.push(u, section.arc / 4);
            }
          }
          for (let i = 0; i < sections.length - 1; i++) {
            const a = base + i * 2;
            const d = a + 1;
            const b = a + 2;
            const cIndex = a + 3;
            pushQuadIndices(a, b, cIndex, d, desiredNormal(i));
          }
        };
        const outwardAt = (index: number): THREE.Vector3 => {
          const tangent = new THREE.Vector3()
            .subVectors(
              sections[index + 1].center,
              sections[index].center,
            )
            .setY(0)
            .normalize();
          return new THREE.Vector3(
            -tangent.z * side,
            0,
            tangent.x * side,
          );
        };
        // Vertices are shared down each face, so lighting is smooth through a
        // bend. Each face owns a separate pair per section, retaining a crisp
        // masonry edge between the wall's top, sides and underside.
        addStrip("innerBottom", "innerTop", (index) =>
          outwardAt(index).negate(),
        );
        addStrip("outerBottom", "outerTop", outwardAt);
        addStrip("innerTop", "outerTop", () => new THREE.Vector3(0, 1, 0));
        addStrip("innerBottom", "outerBottom", () =>
          new THREE.Vector3(0, -1, 0),
        );

        // Keep collision independent from the render tessellation. Short AABB
        // slabs cover their endpoints exactly, so curves have no cracks but a
        // diagonal cannot grow into a multi-metre invisible blocker.
        const collisionCount = Math.max(
          2,
          Math.ceil(depth / COLLISION_MAX_STEP),
        );
        const collisionCenter = (z: number): THREE.Vector3 => {
          const sp = spine(z);
          return new THREE.Vector3(
            cx + sp.dx + side * (width / 2 - 0.45),
            baseY + sp.dy + 0.55,
            z,
          );
        };
        const pathBoxes: THREE.Box3[] = [];
        const addCollisionSlab = (za: number, zb: number): void => {
          const a = collisionCenter(za);
          const b = collisionCenter(zb);
          if (
            Math.abs(za - zb) > 0.35 &&
            (Math.abs(b.x - a.x) > COLLISION_MAX_SHIFT ||
              Math.abs(b.y - a.y) > COLLISION_MAX_SHIFT)
          ) {
            const middle = (za + zb) / 2;
            addCollisionSlab(za, middle);
            addCollisionSlab(middle, zb);
            return;
          }
          const box = new THREE.Box3().setFromCenterAndSize(
              a.clone().add(b).multiplyScalar(0.5),
              new THREE.Vector3(
                0.9 + Math.abs(b.x - a.x),
                1.5 + Math.abs(b.y - a.y),
                Math.abs(b.z - a.z) + 0.15,
              ),
            );
          this.walls.push(box);
          pathBoxes.push(box);
        };
        for (let i = 0; i < collisionCount; i++) {
          const za = zNear - (depth * i) / collisionCount;
          const zb = zNear - (depth * (i + 1)) / collisionCount;
          addCollisionSlab(za, zb);
        }
        const bermPath = this.makeWallPathRuntime(
          sections.map((section) => ({
            x: section.center.x,
            y: section.innerBottom.y,
            z: section.center.z,
          })),
          0.45,
          1.5,
          false,
        );
        for (const box of pathBoxes) this.wallPathByBox.set(box, bermPath);

        const first = sections[0];
        const last = sections[sections.length - 1];
        const startOut = new THREE.Vector3().subVectors(first.center, sections[1].center).setY(0).normalize();
        const endOut = new THREE.Vector3().subVectors(last.center, sections[sections.length - 2].center).setY(0).normalize();
        const capUv: readonly [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
        const addCap = (
          points: readonly [
            THREE.Vector3,
            THREE.Vector3,
            THREE.Vector3,
            THREE.Vector3,
          ],
          desiredNormal: THREE.Vector3,
        ): void => {
          const base = positions.length / 3;
          for (const point of points)
            positions.push(point.x, point.y, point.z);
          for (const [u, v] of capUv) uvs.push(u, v);
          pushQuadIndices(
            base,
            base + 1,
            base + 2,
            base + 3,
            desiredNormal,
          );
        };
        addCap(
          [
            first.innerBottom,
            first.outerBottom,
            first.outerTop,
            first.innerTop,
          ],
          startOut,
        );
        addCap(
          [
            last.innerBottom,
            last.outerBottom,
            last.outerTop,
            last.innerTop,
          ],
          endOut,
        );

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        geometry.computeBoundingSphere();
        const renderGeometry = this.jungleAtmosphere ? createJungleShoulder(z0,z1,baseY,width,cx,spine,side) : geometry;
        if (renderGeometry !== geometry) geometry.dispose();
        const kerb = new THREE.Mesh(renderGeometry, curveMat);
        kerb.name = "continuous berm";
        this.root.add(kerb);
        const lip = new Rail(pts, false); // the grindable lip, bent to match
        lip.object.userData.automaticCurb = true;
        this.rails.push(lip);
        this.terrainRails.add(lip); // the strip regrows it; capture must not
      }
      return;
    }
    const mat = this.baseMat("berm", this.bermTint, this.bermTexture("jungle"), 1, 8);
    for (const side of [-1, 1]) {
      const x = cx + side * (width / 2 - 0.45);
      const berm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.5, depth), mat);
      berm.position.set(x, baseY + 0.55, (z0 + z1) / 2);
      this.root.add(berm);
      // Collider matches the VISUAL (1.5 tall). It used to be 3 tall — an
      // invisible extension that swallowed the lip rail above it, so grinding
      // the lip fought the wall push every frame and glitched you off.
      this.walls.push(
        new THREE.Box3().setFromCenterAndSize(
          berm.position.clone(),
          new THREE.Vector3(0.9, 1.5, depth),
        ),
      );
      const lip = new Rail(
        [
          new THREE.Vector3(x, baseY + 1.35, z0),
          new THREE.Vector3(x, baseY + 1.35, z1),
        ],
        false,
      );
      lip.object.userData.automaticCurb = true;
      this.rails.push(lip);
      this.terrainRails.add(lip); // ...same for a straight strip's lip
    }
  }

  // ---------------------------------------------------------- motion kit --

  moverDelta(id: number, at?: THREE.Vector3): THREE.Vector3 {
    const mover = this.movers[id];
    if (mover?.carry && at) return MR_DELTA.copy(at).applyMatrix4(mover.carry).sub(at);
    return mover?.lastDelta ?? MR_DELTA.set(0, 0, 0);
  }

  moverCarryTransform(id: number): { matrix: THREE.Matrix4 | null; delta: THREE.Vector3; yawDelta: number } | null {
    const mover = this.movers[id];
    if (!mover) return null;
    return {
      matrix: mover.carry ?? null,
      delta: mover.lastDelta,
      yawDelta: mover.lastSpinYaw ?? 0,
    };
  }

  conveyorDelta(id: number): THREE.Vector3 {
    return this.conveyors[id]?.lastDelta ?? MR_DELTA.set(0, 0, 0);
  }

  conveyorAtPoint(x: number, y: number, z: number): number | undefined {
    for (let i = 0; i < this.conveyors.length; i++) {
      const cv = this.conveyors[i];
      if (Math.abs(y - cv.topY) > 0.16) continue;
      const dx = x - cv.center.x, dz = z - cv.center.z;
      const along = dx * cv.dir.x + dz * cv.dir.z;
      const across = dx * cv.right.x + dz * cv.right.z;
      if (Math.abs(along) <= cv.halfLen + 0.05 && Math.abs(across) <= cv.halfWidth + 0.05) return i;
    }
    return undefined;
  }

  crumbleCarry(id: number): { delta: THREE.Vector3; state: Crumble["state"] } | null {
    const c = this.crumbles[id];
    if (!c) return null;
    return { delta: c.lastDelta, state: c.state };
  }

  touchCrumble(id: number): void {
    const c = this.crumbles[id];
    if (c && c.state === "idle") {
      c.state = "shake";
      c.t = 0;
    }
  }

  private restoreCrumble(c: Crumble): void {
    delete c.mesh.userData.chaseCradleReleased;
    c.state = "idle";
    c.t = 0;
    c.lastDelta.set(0, 0, 0);
    c.mesh.visible = true;
    c.mesh.position.copy(c.base);
    c.mesh.rotation.set(0, c.yaw, 0);
    c.mesh.scale.setScalar(1);
    if (!this.groundMeshes.includes(c.mesh)) this.groundMeshes.push(c.mesh);
  }

  // The player grinds a rope this frame — flag its rope so the update loop sags
  // it and counts down to the snap. Bearer ropes under bridge boards share the
  // bridge's live suspension physics without breaking away. No-op for ordinary rails.
  grindRope(rail: Rail,position=this.playerPos,rider:object=rail): void {
    this.shopifyPark?.grindRope(rail);
    for (const r of this.ropes) {
      if (r.rail === rail && (r.state === "idle" || r.state === "sag")) {
        r.active = true;
        r.bridge.press(rider,position);
        return;
      }
    }
    const bearer = this.ropeBridges.bearerRopeFor(rail);
    if (bearer) bearer.span.press(rider, position);
  }

  /** True when `rail` belongs to a rope bridge's lower boardwalk bearer rope. */
  isBearerRopeRail(rail: Rail): boolean {
    return !!this.ropeBridges.bearerRopeFor(rail);
  }

  /** Visual crest radius of a rope-bridge bearer rope rail, or null for non-bearers. */
  bearerRopeRadius(rail: Rail): number | null {
    return this.ropeBridges.bearerRopeFor(rail)?.radius ?? null;
  }

  /** True when `rail` belongs to an active rope bridge rope (hand or bearer) or standalone rope. */
  isRopeRail(rail: Rail): boolean {
    if (this.shopifyPark?.isRopeRail(rail)) return true;
    for (const r of this.ropes) if (r.rail === rail) return true;
    return !!this.ropeBridges.bearerRopeFor(rail);
  }

  /** Load a suspension rope's spring chain during on-foot tightrope walking
   * (or bearer-rope landing impact) without triggering the grind-only snap
   * timer, and report live rope sway. */
  pressTightropeRope(
    rail: Rail,
    position: THREE.Vector3,
    impactSpeed = 0,
    rider: object = rail,
  ): { isRope: boolean; moving: boolean; motion: number } {
    const shopifyRope = this.shopifyPark?.pressTightropeRope(rail, position, impactSpeed);
    if (shopifyRope) return shopifyRope;
    for (const r of this.ropes) {
      if (r.rail !== rail) continue;
      if (r.state === "idle" || r.state === "sag") {
        r.bridge.press(rider, position);
        const dist = r.bridge.distance(position);
        if (impactSpeed > 0.4) r.bridge.physics.impact(dist, impactSpeed, false);
        const s = r.bridge.physics.sample(dist);
        const motion = THREE.MathUtils.clamp(
          Math.abs(s.velocity) * Math.abs(r.bridge.gain) * 0.45 +
            Math.abs(s.height) * Math.abs(r.bridge.gain) * 1.4,
          0,
          1,
        );
        const moving = r.sagAmt > 0.02 || r.bridge.physics.awake || motion > 0.03;
        return { isRope: true, moving, motion };
      }
      return { isRope: true, moving: true, motion: 1 };
    }
    const bearer = this.ropeBridges.bearerRopeFor(rail);
    if (bearer) {
      bearer.span.press(rider, position);
      const dist = bearer.span.distance(position);
      if (impactSpeed > 0.4) bearer.span.physics.impact(dist, impactSpeed, false);
      const s = bearer.span.physics.sample(dist);
      const motion = THREE.MathUtils.clamp(
        Math.abs(s.velocity) * Math.abs(bearer.span.gain) * 0.45 +
          Math.abs(s.height) * Math.abs(bearer.span.gain) * 1.4,
        0,
        1,
      );
      return { isRope: true, moving: true, motion };
    }
    return { isRope: false, moving: false, motion: 0 };
  }

  /** Instantaneous velocity of a travelling rail (for tightrope carry and motion instability). */
  movingRailVelocity(rail: Rail, out: THREE.Vector3, dt = 1 / 60): boolean {
    for (const mr of this.movingRails) {
      if (mr.rail !== rail) continue;
      if (dt > 1e-6) out.copy(mr.lastDelta).divideScalar(dt);
      else out.set(0, 0, 0);
      return true;
    }
    out.set(0, 0, 0);
    return false;
  }

  // Repoint a rope's visual segments onto its live (sagged) grind nodes.
  private syncRope(r: SkyRope): void {
    r.visual.update((d,out)=>out.copy(r.rail.pointAt(d/r.visual.len*r.rail.totalLength)));
  }

  // Sky-bridge side rope: a grindable, saggable, breakable rope running along Z.
  private ropePostKeys = new Set<string>();

  private skyRope(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    y: number,
    breakTime = 3,
    sagAmt = 1.2,
    regen: number | null = 4,
    bridgeSpan?: BridgeAnchors,
  ): void {
    const N = 24;
    const rest: THREE.Vector3[] = [];
    for (let i = 0; i <= N; i++) {
      rest.push(
        new THREE.Vector3(
          THREE.MathUtils.lerp(x0, x1, i / N),
          y,
          THREE.MathUtils.lerp(z0, z1, i / N),
        ),
      );
    }
    const rail = new Rail(
      rest.map((p) => p.clone()),
      false, // grindable, but we draw our own dynamic rope
    );
    this.rails.push(rail);
    const group = new THREE.Group();
    const visual=new BraidedRope(Math.hypot(x1-x0,z1-z0),.11,false);
    group.add(visual.root);
    const segs=[visual.mesh];
    const postMat = new THREE.MeshLambertMaterial({ color: 0x6b4a2a });
    for (const [px, pz] of [
      [x0, z0],
      [x1, z1],
    ]) {
      const key = `${px.toFixed(4)}:${y.toFixed(4)}:${pz.toFixed(4)}`;
      if (this.ropePostKeys.has(key)) continue;
      this.ropePostKeys.add(key);
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.3, 1.8, 7),
        postMat,
      );
      post.position.set(px, y - 0.5, pz);
      post.name = "Rope anchor post";
      group.add(post);
      const fitting = new THREE.MeshLambertMaterial({color:0x645742});
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(.34,.36,.2,8),fitting);
      socket.name = 'Rope post socket on landing';socket.position.set(px,y-1.3,pz);group.add(socket);
      const binding = new THREE.Mesh(new THREE.TorusGeometry(.278,.03,5,14),fitting);
      binding.name = 'Hand-rope binding at post';binding.rotation.x=Math.PI/2;
      binding.position.set(px,y,pz);group.add(binding);
    }
    this.root.add(group);
    const rope: SkyRope = {
      bridge:this.ropeBridges.span(bridgeSpan??[[x0,y,z0],[x1,y,z1]],bridgeSpan?1:sagAmt/.65),
      visual,
      rail,
      segs,
      rest,
      state: "idle",
      t: 0,
      active: false,
      breakTime,
      regen,
      sagAmt,
    };
    this.ropes.push(rope);
    this.syncRope(rope);
  }

  private applyAuthoredMovingSurface(mesh: THREE.Mesh, c: CustomComponent): void {
    const geometry = authoredMovingGeometry(c);
    if (!geometry) return;
    mesh.geometry.dispose(); mesh.geometry = geometry;
    const previous = mesh.material as THREE.MeshPhongMaterial;
    const material = this.surfaceMat(previous,c.tex ?? 'stone');
    // Native slab builders own this patterned clone; the replacement borrows
    // the level's shared metric texture and must retire the old clone here.
    previous.map?.dispose(); previous.dispose(); mesh.material=material;
    // A flat colour carries no texture, as on a static surface.
    const kind = c.tex ?? 'stone';
    material.map = kind === 'solid' || kind === 'rubber' ? null : this.surfaceTexture(kind);
    material.userData.texKind=kind;
    material.color.set(c.color ?? '#ffffff'); material.emissive.set(c.emissive ?? '#000000');
    material.vertexColors = !!c.colors; material.needsUpdate = true;
    mesh.name = c.nm ?? mesh.name;
    mesh.rotation.y = THREE.MathUtils.degToRad(c.yaw ?? 0);
  }

  // Moving platform sliding along one axis on a sine.
  private mover(
    x: number,
    topY: number,
    z: number,
    w: number,
    d: number,
    axis: "x" | "y" | "z",
    amp: number,
    speed: number,
    phase = 0,
    // FIRE-LIT variant (the dark level): warm iron deck + a brazier riding a
    // corner, so the platform is its own light — a pale hover-plate against a
    // navy sky is invisible exactly when you need to land on it.
    fire = false,
    height = 0.8,
    travelSign = 1,
  ): void {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, height, d),
      this.patterned(
        fire
          ? new THREE.MeshLambertMaterial({ color: 0x5a4632, emissive: 0x5a2c0c })
          : new THREE.MeshLambertMaterial({ color: 0x8a96c8, emissive: 0x141c38 }),
        w,
        d,
        "metal", // riveted hover-plate
      ),
    );
    mesh.position.set(x, topY - height / 2, z);
    mesh.name = "moving platform";
    mesh.userData.moverId = this.movers.length;
    this.root.add(mesh);
    this.groundMeshes.push(mesh);
    const axisV =
      axis === "x"
        ? new THREE.Vector3(1, 0, 0)
        : axis === "y"
          ? new THREE.Vector3(0, 1, 0)
          : new THREE.Vector3(0, 0, 1);
    axisV.multiplyScalar(travelSign);
    this.movers.push({
      mesh,
      base: mesh.position.clone(),
      axisV,
      amp,
      speed,
      phase,
      lastDelta: new THREE.Vector3(),
      torch: fire
        ? this.torch(x + w / 2 - 0.55, topY, z + d / 2 - 0.55, 0.32, 0.7)
        : undefined,
    });
  }

  private conveyorTexture(axis: "x" | "z", speed: number, colorHex?: string): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = colorHex || "#2b3036";
      ctx.fillRect(0, 0, 128, 128);
      // Dark ribbed rubber slats + bright directional chevrons so travel direction reads at a glance.
      ctx.fillStyle = "#1c2025";
      if (axis === "x") {
        for (let x = 0; x < 128; x += 32) ctx.fillRect(x, 0, 6, 128);
      } else {
        for (let y = 0; y < 128; y += 32) ctx.fillRect(0, y, 128, 6);
      }
      const forward = speed >= 0;
      ctx.strokeStyle = "#f2b830";
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const offset of [32, 96]) {
        ctx.beginPath();
        if (axis === "x") {
          const tip = forward ? offset + 14 : offset - 14;
          const tail = forward ? offset - 12 : offset + 12;
          ctx.moveTo(tail, 28);
          ctx.lineTo(tip, 64);
          ctx.lineTo(tail, 100);
        } else {
          const tip = forward ? offset + 14 : offset - 14;
          const tail = forward ? offset - 12 : offset + 12;
          ctx.moveTo(28, tail);
          ctx.lineTo(64, tip);
          ctx.lineTo(100, tail);
        }
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  private conveyor(
    x: number,
    topY: number,
    z: number,
    w: number,
    h: number,
    d: number,
    axis: "x" | "z" = "x",
    yawDeg = 0,
    speed = 4,
    colorHex?: string,
    carryCrates = true,
  ): void {
    const yaw = THREE.MathUtils.degToRad(yawDeg);
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    // Match Three.js rotation.y: local +X -> (cos, 0, -sin), local +Z -> (sin, 0, cos).
    const dir = axis === "z" ? new THREE.Vector3(sin, 0, cos) : new THREE.Vector3(cos, 0, -sin);
    const right = new THREE.Vector3(-dir.z, 0, dir.x);
    const len = axis === "z" ? d : w;
    const wid = axis === "z" ? w : d;
    const edgeGap = 0.008;
    const railThick = 0.16;
    const railGap = 0.008;
    const railHeight = Math.min(h + 0.06, 0.54);
    const beltLen = Math.max(0.2, len - edgeGap * 2);
    const beltWid = Math.max(0.2, wid - (railThick + edgeGap + railGap) * 2);
    const repeatPerMeter = 0.5;
    const repeatAlong = Math.max(1, beltLen * repeatPerMeter);
    const repeatAcross = Math.max(1, beltWid * repeatPerMeter);
    const actualRepeatPerMeter = repeatAlong / beltLen;
    const beltTexture = this.conveyorTexture(axis, speed, colorHex);
    beltTexture.repeat.set(
      axis === "x" ? repeatAlong : repeatAcross,
      axis === "x" ? repeatAcross : repeatAlong,
    );
    const topMat = new THREE.MeshLambertMaterial({ map: beltTexture });
    const sideMat = new THREE.MeshLambertMaterial({ color: 0x3b424c });
    // Keep the exact BoxGeometry(w, h, d) as an invisible collision collider so
    // physics/raycasts stay untouched, and build clean non-overlapping visual
    // sub-meshes (top belt strip, inset chassis, guard rails, end rollers) so
    // arrows only render on the belt top and never Z-fight rails or stone walls.
    const colliderMat = new THREE.MeshBasicMaterial({ visible: false });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), colliderMat);
    mesh.position.set(x, topY - h / 2, z);
    mesh.rotation.y = yaw;
    mesh.name = "conveyor belt";
    const id = this.conveyors.length;
    mesh.userData.conveyorId = id;
    mesh.userData.surfaceName = "metal";
    mesh.userData.collisionOnly = true;
    this.root.add(mesh);
    mesh.updateMatrixWorld(true);
    this.groundMeshes.push(mesh);

    const visualPart = (geo: THREE.BufferGeometry, material: THREE.Material, px: number, py: number, pz: number, name: string): THREE.Mesh => {
      const part = new THREE.Mesh(geo, material);
      part.position.set(px, py, pz);
      part.receiveShadow = true;
      part.castShadow = true;
      part.name = name;
      part.userData.visualOnly = true;
      part.raycast = () => {};
      mesh.add(part);
      return part;
    };

    // Dedicated top belt strip (only mesh using beltTexture, exact world-speed UV scroll).
    const beltGeo = new THREE.PlaneGeometry(axis === "x" ? beltLen : beltWid, axis === "x" ? beltWid : beltLen);
    beltGeo.rotateX(-Math.PI / 2);
    const beltMesh = visualPart(beltGeo, topMat, 0, h / 2, 0, "conveyor belt top");
    beltMesh.castShadow = false;

    // Inset dark metal chassis strictly clear of footing bottom, belt top, rails, and abutting floors.
    const chassisH = Math.max(0.05, h - 0.024);
    visualPart(
      new THREE.BoxGeometry(axis === "x" ? beltLen : beltWid, chassisH, axis === "x" ? beltWid : beltLen),
      sideMat,
      0,
      -0.004,
      0,
      "conveyor chassis",
    );

    // Side guard rails & end rollers (inset clear of abutting walls/floors and rail inner faces).
    const railMat = new THREE.MeshLambertMaterial({ color: 0xd99b26 });
    const rollerMat = new THREE.MeshLambertMaterial({ color: 0x7a8490 });
    const railY = -h / 2 + railHeight / 2 + 0.01;
    const rollerR = Math.min(h * 0.42, 0.21);
    const rollerLen = Math.max(0.1, beltWid - 0.016);
    if (axis === "x") {
      for (const s of [-1, 1]) {
        visualPart(
          new THREE.BoxGeometry(beltLen, railHeight, railThick),
          railMat,
          0,
          railY,
          s * (d / 2 - railThick / 2 - edgeGap),
          "conveyor rail",
        );
      }
      const rollerGeo = new THREE.CylinderGeometry(rollerR, rollerR, rollerLen, 10);
      rollerGeo.rotateX(Math.PI / 2);
      for (const s of [-1, 1]) {
        visualPart(rollerGeo, rollerMat, s * (w / 2 - rollerR - edgeGap), 0, 0, "conveyor roller");
      }
    } else {
      for (const s of [-1, 1]) {
        visualPart(
          new THREE.BoxGeometry(railThick, railHeight, beltLen),
          railMat,
          s * (w / 2 - railThick / 2 - edgeGap),
          railY,
          0,
          "conveyor rail",
        );
      }
      const rollerGeo = new THREE.CylinderGeometry(rollerR, rollerR, rollerLen, 10);
      rollerGeo.rotateZ(Math.PI / 2);
      for (const s of [-1, 1]) {
        visualPart(rollerGeo, rollerMat, 0, 0, s * (d / 2 - rollerR - edgeGap), "conveyor roller");
      }
    }

    this.conveyors.push({
      mesh,
      top: beltMesh,
      carryCrates,
      beltTexture,
      center: new THREE.Vector3(x, topY, z),
      dir,
      right,
      axis,
      yaw,
      width: w,
      height: h,
      depth: d,
      halfLen: len / 2,
      halfWidth: wid / 2,
      topY,
      speed,
      uvOffset: 0,
      uvAxis: axis === "x" ? "x" : "y",
      uvRepeatPerMeter: actualRepeatPerMeter,
      lastDelta: new THREE.Vector3(),
    });
  }

  private updateConveyors(dt: number): void {
    if (this.conveyors.length === 0) return;
    for (const cr of this.crates) if (!cr.drift) cr.lastDelta?.set(0, 0, 0);
    let movedAnyCrate = false;
    for (const cv of this.conveyors) {
      cv.lastDelta.copy(cv.dir).multiplyScalar(cv.speed * dt);
      cv.uvOffset = (((cv.uvOffset + cv.speed * dt * cv.uvRepeatPerMeter) % 1) + 1) % 1;
      if (cv.uvAxis === "x") cv.beltTexture.offset.x = -cv.uvOffset;
      else cv.beltTexture.offset.y = cv.uvOffset;
      if (!cv.carryCrates || Math.abs(cv.speed) < 1e-4) continue;

      // Identify crates resting directly on the belt (NOT floating above it),
      // plus stacked crates resting on top of carried crates.
      const baseCrateOf = new Map<Crate, Crate>();
      for (const cr of this.crates) {
        if (!cr.alive || cr.pending || cr.concealed || cr.held || cr.drift) continue;
        if (cr.chute && cr.chute.belt !== cv) continue;
        if (Math.abs(cr.box.min.y - cv.topY) > 0.14) continue;
        const dx = cr.mesh.position.x - cv.center.x;
        const dz = cr.mesh.position.z - cv.center.z;
        const along = dx * cv.dir.x + dz * cv.dir.z;
        const across = dx * cv.right.x + dz * cv.right.z;
        if (cr.chute || (Math.abs(along) <= cv.halfLen + 0.05 && Math.abs(across) <= cv.halfWidth + 0.05)) {
          baseCrateOf.set(cr, cr);
        }
      }
      if (!baseCrateOf.size && !cv.chutes) continue;
      let grew = true;
      while (grew) {
        grew = false;
        for (const top of this.crates) {
          if (!top.alive || top.pending || top.concealed || top.held || top.drift || baseCrateOf.has(top)) continue;
          if (top.chute && top.chute.belt !== cv) continue;
          for (const [bot, root] of baseCrateOf) {
            if (Math.abs(top.box.min.y - bot.box.max.y) > 0.10) continue;
            if (Math.abs(top.mesh.position.x - bot.mesh.position.x) > CRATE_SIZE * 0.65) continue;
            if (Math.abs(top.mesh.position.z - bot.mesh.position.z) > CRATE_SIZE * 0.65) continue;
            baseCrateOf.set(top, root);
            grew = true;
            break;
          }
        }
      }

      // Keep a falling cap on its path if its support breaks on a turn.
      for (const cr of this.crates) {
        if (cr.alive && !cr.held && cr.chute?.belt === cv && !baseCrateOf.has(cr)) baseCrateOf.set(cr, cr);
      }
      if (!baseCrateOf.size) continue;

      const firstLoad = !cv.chutes;
      const chutes = fitConveyorChutes(cv, baseCrateOf);
      if (!chutes) continue;
      if (firstLoad) for (const solid of chutes.solids) {
        this.groundMeshes.push(solid);
        this.meshSideCollisions.add(solid, () => true, true);
      }
      // Measure each column before moving any of its members. A stack turns
      // and crosses the concealed seam as a unit, independent of crate order.
      const travel = new Map<Crate, ReturnType<typeof conveyorTravel>>();
      for (const [cr, root] of baseCrateOf) {
        if (cr === root) travel.set(root, conveyorTravel(cv, chutes, root, dt));
      }
      for (const [cr, root] of baseCrateOf) {
        const { load, dx, dz, carry } = travel.get(root)!;
        cr.chute = load;
        MR_DELTA.set(dx, 0, dz);
        cr.mesh.position.add(MR_DELTA);
        cr.box.translate(MR_DELTA);
        if (!cr.lastDelta) cr.lastDelta = new THREE.Vector3();
        if (carry) cr.lastDelta.copy(MR_DELTA);
        movedAnyCrate = true;
      }
    }
    if (movedAnyCrate) {
      this.cartonStacksDirty = true;
      this.crateRailsDirty = true;
    }
  }

  // ------------------------------------------------------- fire and phase --

  // A TORCH. Post, iron bowl, and three licking flames. The flames are
  // MeshBasic — unlit — so a fire stays the brightest thing on screen however
  // black the level's lighting is; the warm pool it casts on the deck around
  // it comes from the shared point-light pool. `h` is post height, `scale`
  // sizes the fire. Returns it so a phase pad can douse its own.
  private torch(
    x: number,
    baseY: number,
    z: number,
    h = 2.2,
    scale = 1,
    cool = false, // burns cold blue instead of orange (the metronome's other team)
  ): Torch {
    const group = new THREE.Group();
    group.position.set(x, baseY, z);
    if (h > 0.05) {
      const girth = this.torchFire ? Math.max(1, 0.75 * scale) : 1; // (a bowl two metres wide does not stand on a broomstick)
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08 * girth, 0.13 * girth, h, 6),
        new THREE.MeshLambertMaterial({ color: 0x2e2a26, emissive: 0x140d08 }),
      );
      post.position.y = h / 2;
      group.add(post);
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3 * scale, 0.16 * scale, 0.26 * scale, 7),
        new THREE.MeshLambertMaterial({ color: 0x4a4038, emissive: 0x2a1206 }),
      );
      bowl.position.y = h + 0.1 * scale;
      group.add(bowl);
    }
    // Three nested cones, hot core outward to a smoky tip. Basic material: a
    // fire is not lit BY the scene, it IS the light in it.
    const coneCols = cool
      ? [0xe4f4ff, 0x5cc8ff, 0x1a63d8] // cold-burning: the metronome's blue team
      : [0xfff0b0, 0xffa32c, 0xd8410e];
    const flames: THREE.Mesh[] = [];
    if (!this.torchFire) for (let i = 0; i < 3; i++) {
      const r = (0.3 - i * 0.07) * scale;
      const fh = (0.55 + i * 0.42) * scale;
      const f = new THREE.Mesh(
        new THREE.ConeGeometry(r, fh, 6),
        new THREE.MeshBasicMaterial({
          color: coneCols[i],
          transparent: true,
          opacity: i === 0 ? 1 : 0.55 - i * 0.12,
          depthWrite: i === 0,
          // fires DO fog: a flame two sections over dims into the black
          // instead of drawing a torch-line to the horizon. Near fires (the
          // ones you play by) sit inside fogNear and stay bright.
        }),
      );
      f.position.y = h + 0.2 * scale + fh * 0.42;
      f.renderOrder = 4 + i;
      group.add(f);
      flames.push(f);
    }
    group.userData.torchSpec = { h, scale }; // capture: position is read live off the group
    this.root.add(group);
    const t: Torch = {
      group,
      flames,
      lightAt: new THREE.Vector3(x, baseY + h + 0.55 * scale, z),
      rim: h + 0.23 * scale,
      scale,
      cool,
      seed: this.torches.length * 1.7,
      burn: 1,
      wantBurn: 1,
      // Stagger the first puff across the pool so a room full of torches does
      // not cough in unison the moment the level loads.
      smokeT: (this.torches.length % 7) * 0.31,
    };
    attachFlameHeat(group,emit=>writeTorchHeat(emit,this.vfxT,h,scale,t.burn,t.seed),this.torchFire?.sprites??flames);
    this.torches.push(t);
    return t;
  }

  /** Something blows a fire out, or lights it: the rider or a boulder coming by. */
  private torchCue(t: Torch, dt: number): void {
    const cue = t.cue!, idle = cue.data.visit !== undefined && (cue.data.visit === 'first') === this.setPieces.visited;
    if (cue.time < 0 && !idle) {
      if ((cue.data.by === 'runner' ? cue.trigger.touches(this.playerPos, .5) : this.setPieces.rolling(this.rollingBodies()).some(ball => cue.trigger.touches(ball.position, ball.radius)))) cue.time = 0;
    }
    if (cue.time < 0) return;
    cue.time += dt; if (cue.time >= (cue.data.delay ?? 0)) t.wantBurn = cue.cold ? 1 : 0;
  }
  // The light pool. Built once, at a fixed size, AFTER the builder has placed
  // every torch — adding a light later would recompile every material in the
  // scene. Aimed each frame at whichever fires are nearest the skater.
  private buildTorchLights(): void {
    if (this.torches.length === 0) return;
    this.torchFire?.build(this.root, this.torches);
    this.torchLightIntensity=this.atmosphere?.profile==='drowned-crown'?18:this.builtFromData?.components.some(c=>c.tex==='nightworks-caldera')?24:7.2;
    const n = Math.min(6, this.torches.length);
    for (let i = 0; i < n; i++) {
      const l = new THREE.PointLight(0xffa542, 0, 21, 1.6);
      this.root.add(l);
      this.torchLights.push(l);
    }
  }

  // A PHASE PAD: solid for its turn of the clock, a ghost of itself you drop
  // through for the rest. Collision is membership in groundMeshes — three.js
  // raycasts ignore `visible`, so a hidden pad would still be a floor.
  private phasePad(
    x: number,
    topY: number,
    z: number,
    w: number,
    d: number,
    timing: { cycle?: number; phase?: number; beat?: number; beats?: number; amp?: number } = {},
    height = 0.6,
  ): void {
    // ONE lit look for every pad: solid warm stone means STAND HERE, full stop.
    // Which pads trade with which is told by the ghosts, not by colour: in a
    // set, the pads you see solid are one turn and the ghosts are the others,
    // and the ghost due next brightens before it arrives.
    const litMat = this.patterned(
      new THREE.MeshLambertMaterial({ color: 0x9a7f5c, emissive: 0x3a2008 }),
      w,
      d,
      "wood",
    );
    const ghostMat = new THREE.MeshBasicMaterial({
      color: PHASE_GHOST.fillColor,
      transparent: true,
      opacity: PHASE_GHOST.fill,
      // It writes depth: with nothing solid behind it, the sky and the
      // depth-read passes after it would otherwise paint straight over a ghost
      // that left the depth buffer empty, and it would vanish against open sky.
      depthWrite: true,
      // fogs like everything else: the ghost reads where you judge the next stand
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), litMat);
    mesh.position.set(x, topY - height / 2, z);
    mesh.name = "phase pad";
    mesh.userData.phasePad = true;
    this.root.add(mesh);
    this.groundMeshes.push(mesh); // starts solid; syncPhasePads() sets the real state
    const outlineMat = new THREE.LineBasicMaterial({ color: PHASE_GHOST.edgeColor, transparent: true, opacity: 0, depthWrite: true });
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, PHASE_GHOST.crease), outlineMat);
    Level.standOffOutline(outline, mesh.geometry);
    outline.name = "phase pad ghost outline";
    outline.userData.visualOnly = true;
    outline.raycast = () => {}; // a drawing, never a floor, a wall or a pick
    mesh.add(outline);
    const beats = timing.beats ?? 2, beat = timing.beat ?? 0;
    const share = timing.amp === undefined ? null : THREE.MathUtils.clamp(timing.amp, 0.1, 0.9);
    const clockPhase = timing.phase ?? 0, offset = clockPhase - beat / beats;
    const pad: PhasePad = {
      mesh,
      cycle: Math.max(0.5, timing.cycle ?? 4),
      clockPhase,
      beats,
      beat,
      share,
      phase: offset - Math.floor(offset),
      duty: share ?? 1 / beats,
      on: true,
      litMat,
      ghostMat,
      outline,
      outlineMat,
    };
    this.phasePads.push(pad);
  }

  /** The ghost outline follows the pad's shape (a dressed pad swaps in its own geometry after it is built). */
  private refreshPhaseGhost(pad: PhasePad): void {
    pad.outline.geometry.dispose();
    pad.outline.geometry = new THREE.EdgesGeometry(pad.mesh.geometry, PHASE_GHOST.crease);
    Level.standOffOutline(pad.outline, pad.mesh.geometry);
  }

  /** Lines drawn exactly on a face fight it for depth and shimmer: stand them 3 cm off every face. */
  private static standOffOutline(outline: THREE.LineSegments, geometry: THREE.BufferGeometry): void {
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!, size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
    const k = (v: number): number => 1 + 0.06 / Math.max(v, 0.1);
    outline.scale.set(k(size.x), k(size.y), k(size.z));
    outline.position.copy(centre).multiply(new THREE.Vector3(1 - outline.scale.x, 1 - outline.scale.y, 1 - outline.scale.z));
  }

  /** Is this pad solid at `time`, and how many seconds until it flips? */
  private phasePadState(pad: PhasePad, time: number): { on: boolean; untilFlip: number } {
    const { turn, x } = timedStepClock(time, pad.cycle, pad.clockPhase, pad.beat, pad.beats);
    if (pad.share === null) {
      // Whole turns: the turn index is one integer for the whole clock, so the
      // pad going and the pad arriving flip on the same frame.
      const on = turn === pad.beat;
      const turnLength = 1 / pad.beats;
      return { on, untilFlip: (on ? turnLength - x : 1 - x) * pad.cycle };
    }
    const on = x < pad.share;
    return { on, untilFlip: (on ? pad.share - x : 1 - x) * pad.cycle };
  }

  /** Put a pad in its state: floor or not, its dressing shown or hidden, and the ghost's look for this moment. */
  private showPhasePad(pad: PhasePad, on: boolean, untilFlip: number, sound: boolean): void {
    if (on !== pad.on) {
      pad.on = on;
      pad.mesh.material = on ? pad.litMat : pad.ghostMat;
      // A dressed pad (a rock model, carved timber) shows its dressing only
      // while solid; while off the pad's own shape is the ghost.
      for (const child of pad.mesh.children) if (child !== pad.outline) child.visible = on;
      const at = this.groundMeshes.indexOf(pad.mesh);
      if (on) {
        if (at === -1) this.groundMeshes.push(pad.mesh);
      } else if (at !== -1) {
        this.groundMeshes.splice(at, 1);
      }
      if (sound) this.playNearbySound(on ? "woosh2" : "crunch", pad.mesh.position, 0.32, on ? 1.5 : 1.2, 40);
    }
    // The warning is a smooth gathering, never a strobe: the ghost due next
    // fills in, and a solid pad's outline rises over its deck as it goes.
    const t = THREE.MathUtils.smoothstep(PHASE_GHOST.warn - untilFlip, 0, PHASE_GHOST.warn);
    if (on) {
      pad.outlineMat.opacity = PHASE_GHOST.edgeGoing * t;
    } else {
      pad.ghostMat.opacity = PHASE_GHOST.fill + (PHASE_GHOST.fillDue - PHASE_GHOST.fill) * t;
      pad.outlineMat.opacity = PHASE_GHOST.edge + (PHASE_GHOST.edgeDue - PHASE_GHOST.edge) * t;
    }
  }

  /** Every timed step to the level clock. `sound` is off for a reset or a build, which are not flips anyone saw. */
  private syncPhasePads(sound: boolean): void {
    for (const pad of this.phasePads) {
      const { on, untilFlip } = this.phasePadState(pad, this.time);
      this.showPhasePad(pad, on, untilFlip, sound);
    }
  }

  // A SLOT STEP. `p` is the top centre of the step when it is all the way
  // out; its slot is on its -Z side before yaw. The sleeve and frame are
  // drawings only: the wall the level stands it in is what keeps a body out
  // of the slot.
  private slotStep(c: CustomComponent): void {
    const [w, th, depth] = c.s ?? [3, 0.5, 5];
    const beats = c.beats ?? 2, cycle = Math.max(0.5, c.cycle ?? 4);
    const slide = Math.min(c.slide ?? cycle / beats / 2, slotStepMaxSlide(cycle, beats));
    const yaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
    const holder = new THREE.Group();
    holder.name = c.nm ?? "slot step";
    const mouth = new THREE.Vector3(0, 0, -depth / 2).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
    holder.position.set(c.p[0] + mouth.x, c.p[1], c.p[2] + mouth.z);
    holder.rotation.y = yaw;
    this.root.add(holder);
    const deck = this.patterned(new THREE.MeshLambertMaterial({ color: 0xb48a58 }), w, depth, c.tex ?? "wood");
    deck.color.set(c.color ?? (c.tex === undefined ? "#b48a58" : "#ffffff"));
    // The leading edge is the box's own front face in dark iron (a material
    // group, not a second box laid over it: two faces in one plane fight for
    // the pixel and flicker).
    const iron = new THREE.MeshLambertMaterial({ color: 0x2c2a2a, emissive: 0x0d0b0a });
    const geometry = new THREE.BoxGeometry(w, th, depth);
    geometry.translate(0, -th / 2, depth / 2);
    const mesh = new THREE.Mesh(geometry, [deck, deck, deck, deck, iron, deck]); // +x -x +y -y +z(front) -z
    mesh.name = "slot step";
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.edgeGrinding = false; // its rim slides into a wall: no edge to grind
    mesh.userData.solidDynamic = true;
    mesh.userData.slotStepId = this.slotSteps.length; // a hang from it rides it (see slotStepDelta)
    holder.add(mesh);
    const drawing = (geo: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh => {
      const part = new THREE.Mesh(geo, material);
      part.position.set(x, y, z);
      part.userData.visualOnly = true;
      part.raycast = () => {}; // a drawing: never a floor, a wall or a pick
      parent.add(part);
      return part;
    };
    // The slot: a dark sleeve behind the mouth (seen from inside only, so the
    // open mouth shows its depth) and an iron frame round the opening. Both
    // stand a little inside the wall's opening (the size of the step plus
    // `gap` all round), so no face of theirs lies in the plane of one of the
    // wall's and flickers against it.
    const { gap, frame, inset } = SLOT_STEP, sleeveDepth = depth + 0.3;
    // Open-front 5-sided sleeve (omit +Z mouth face, group 4 = indices 24..29)
    // so the mouth never places a coplanar quad at z=0 in TwoSided renderers.
    const sleeveGeo = new THREE.BoxGeometry(w + 2 * (gap - inset), th + 2 * (gap - inset), sleeveDepth);
    const sleeveIdx = sleeveGeo.getIndex();
    if (sleeveIdx) {
      const kept: number[] = [];
      for (let i = 0; i < sleeveIdx.count; i++) {
        if (i < 24 || i >= 30) kept.push(sleeveIdx.getX(i));
      }
      sleeveGeo.setIndex(kept);
      sleeveGeo.clearGroups();
    }
    drawing(sleeveGeo,
      new THREE.MeshLambertMaterial({ color: 0x15120f, side: THREE.BackSide }), holder, 0, -th / 2, -sleeveDepth / 2);
    const lip = gap - 2 * inset, outerW = w + 2 * lip + 2 * frame, frameDepth = 0.42;
    for (const y of [lip + frame / 2, -th - lip - frame / 2])
      drawing(new THREE.BoxGeometry(outerW, frame, frameDepth), iron, holder, 0, y, 0.12 - frameDepth / 2);
    for (const x of [-(w / 2 + lip + frame / 2), w / 2 + lip + frame / 2])
      drawing(new THREE.BoxGeometry(frame, th + 2 * lip, frameDepth), iron, holder, x, -th / 2, 0.12 - frameDepth / 2);
    this.groundMeshes.push(mesh); // updateSlotSteps() sets how much of it is out
    this.slotSteps.push({ holder, mesh, depth, cycle, clockPhase: c.phase ?? 0, beats, beat: c.beat ?? 0, slide, out: 1, moving: 0,
      lastDelta: new THREE.Vector3() });
  }

  /** How far out of its slot a step is at `time` (0..1), and which way it is moving. */
  slotStepOut(step: Pick<SlotStep, "cycle" | "clockPhase" | "beat" | "beats" | "slide">, time: number): { out: number; moving: -1 | 0 | 1 } {
    const { x } = timedStepClock(time, step.cycle, step.clockPhase, step.beat, step.beats);
    const turn = 1 / step.beats, s = step.slide / step.cycle;
    // Out for its turn; in as the next turn's step comes out. The two slides
    // are one motion mirrored, so the depth out between them never changes.
    if (x < s) return { out: THREE.MathUtils.smoothstep(x / s, 0, 1), moving: 1 };
    if (x < turn) return { out: 1, moving: 0 };
    if (x < turn + s) return { out: 1 - THREE.MathUtils.smoothstep((x - turn) / s, 0, 1), moving: -1 };
    return { out: 0, moving: 0 };
  }

  /** How far slot step `id` moved this step: what a body hanging from its edge is carried by. */
  slotStepDelta(id: number): THREE.Vector3 {
    return this.slotSteps[id]?.lastDelta ?? MR_DELTA.set(0, 0, 0);
  }

  /** The direction slot step `id` comes out of its wall (world, unit), written into `out`. */
  slotStepOutward(id: number, out: THREE.Vector3): THREE.Vector3 {
    const step = this.slotSteps[id];
    return step ? out.set(0, 0, 1).applyQuaternion(step.holder.quaternion) : out.set(0, 0, 1);
  }

  /** How far `at` stands out from the face of the wall slot step `id` slides into (+ = in front of it). */
  slotStepWallGap(id: number, at: THREE.Vector3): number {
    const step = this.slotSteps[id];
    if (!step) return Infinity;
    SLOT_OUT.set(0, 0, 1).applyQuaternion(step.holder.quaternion);
    return SLOT_GAP.copy(at).sub(step.holder.position).dot(SLOT_OUT);
  }

  /** Every slot step to the level clock: slid to its depth out, and a floor only while some of it is out. */
  private updateSlotSteps(sound: boolean): void {
    for (const step of this.slotSteps) {
      const { out, moving } = this.slotStepOut(step, this.time);
      if (sound && moving !== 0 && moving !== step.moving)
        this.playNearbySound("woosh2", step.holder.position, 0.26, moving > 0 ? 1.15 : 0.8, 40);
      step.moving = moving;
      const z = -(1 - out) * step.depth;
      // (a reset or a build moves it without carrying anyone: only a live step does)
      step.lastDelta.set(0, 0, sound ? z - step.mesh.position.z : 0).applyQuaternion(step.holder.quaternion);
      step.out = out;
      step.mesh.position.z = z;
      step.mesh.updateWorldMatrix(true, false);
      const solid = out > SLOT_STEP.solidFrom, at = this.groundMeshes.indexOf(step.mesh);
      if (solid && at === -1) this.groundMeshes.push(step.mesh);
      else if (!solid && at !== -1) this.groundMeshes.splice(at, 1);
    }
  }

  // A grind line that TRAVELS. Only a rigid translation is safe (the rail
  // bakes its segment directions and arc length at construction), so every
  // node and the whole visual move by the same delta.
  private attachRailMotion(
    rail: Rail,
    axis: "x" | "y" | "z",
    amp: number,
    speed: number,
    phase: number,
    travelSign = 1,
  ): void {
    this.movingRails.push({
      rail,
      object: rail.object,
      lastDelta: new THREE.Vector3(),
      base: new THREE.Vector3(0, 0, 0), // offsets are tracked from zero
      axisV: new THREE.Vector3(
        axis === "x" ? travelSign : 0,
        axis === "y" ? travelSign : 0,
        axis === "z" ? travelSign : 0,
      ),
      amp,
      speed,
      phase,
    });
  }

  // Crumble pad: plank that shakes and drops when stood on. shakeTime near 0
  // breaks on landing; a longer shakeTime gives you a beat before it goes.
  private crumblePad(
    x: number,
    topY: number,
    z: number,
    w: number,
    d: number,
    shakeTime: number = FALL_AWAY_SURFACE.delay,
    color = 0xa8845c,
    yawDeg = 0,
    tex = "wood",
    fallSpeed: number = FALL_AWAY_SURFACE.acceleration,
    emissive = "#000000",
    thickness: number = FALL_AWAY_SURFACE.thickness,
  ): Crumble {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, thickness, d),
      this.patterned(new THREE.MeshLambertMaterial({ color, emissive }), w, d, tex),
    );
    mesh.position.set(x, topY - thickness / 2, z);
    mesh.rotation.y = THREE.MathUtils.degToRad(yawDeg); // stand-detection is the ground raycast: free spin is fine
    mesh.name = "crumble pad";
    mesh.userData.crumbleId = this.crumbles.length;
    this.root.add(mesh);
    this.groundMeshes.push(mesh);
    const c: Crumble = {
      mesh,
      base: mesh.position.clone(),
      state: "idle",
      t: 0,
      shakeTime,
      fallSpeed,
      yaw: mesh.rotation.y,
      lastDelta: new THREE.Vector3(),
    };
    this.crumbles.push(c);
    return c;
  }

  // Timed crusher block over the path.
  private crusher(
    x: number,
    deckY: number,
    z: number,
    w: number,
    d: number,
    cycle = 3.2,
    phase = 0,
    h = 3,
    raise = 4.4,
    appearance?:Pick<CustomComponent,'dkind'|'color'|'supports'|'tex'>,
  ): void {
    // An authored `tex` keeps the cut block itself (an ice block, a timber ram) painted in that surface and tint.
    const cutBlock = appearance?.tex !== undefined;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      this.patterned(
        new THREE.MeshLambertMaterial({ color: cutBlock && appearance?.color ? appearance.color : 0x8f8f98 }),
        w,
        h,
        appearance?.tex ?? "stone",
      ),
    );
    const restY = deckY + h / 2 - 0.1;
    mesh.position.set(x, restY + raise, z);
    mesh.name = "crusher";
    this.root.add(mesh);
    if(!cutBlock&&appearance?.dkind!=='ancientcanyonrock')(this.hazardVisuals??=new HazardVisuals(this.jungleStyle==='greybox')).crusher(mesh,[w,h,d],
      isJungleAsset(appearance?.dkind)?appearance.dkind:'custardboulder',appearance?.color);
    let frame:THREE.Group|undefined,cables:THREE.Mesh[]|undefined,cableTop:number|undefined;
    if(appearance?.supports){
      frame=new THREE.Group();frame.name='Sluice crusher winch frame';this.root.add(frame);
      cableTop=restY+raise+h/2+1.3;cables=[];
      const material=this.hazardFrameMat('sluice winch',0x8a6a48,'wood',1,2);
      const timber=(sx:number,sy:number,sz:number,px:number,py:number,pz:number,seed:number)=>{
        const beam=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),material);beam.position.set(px,py,pz);
        if(this.jungleStyle!=='greybox')dressCarlisleTimberBeam(beam,seed);frame!.add(beam);
      };
      const base=deckY-1,postH=cableTop-base;
      for(const side of [-1,1])timber(.7,postH,.85,x+side*(w/2+.85),base+postH/2,z,610+side);
      timber(w+2.4,.8,1.3,x,cableTop+.3,z,614);
      for(const side of [-1,1]){
        const cable=new THREE.Mesh(new THREE.CylinderGeometry(.065,.065,1,6),new THREE.MeshStandardMaterial({color:0x41483c,roughness:.7,metalness:.7}));
        cable.position.x=x+side*w*.32;cable.position.z=z;frame.add(cable);cables.push(cable);
      }
    }
    this.crushers.push({
      frame,cables,cableTop,mesh,
      box: new THREE.Box3(),
      x,
      z,
      w,
      d,
      h,
      restY,
      raise,
      cycle,
      phase,
      crushing: false,
      slammed: false,
    });
  }

  // Pendulum blade swinging across the corridor between two posts.
  private pendulum(
    x: number,
    pivotY: number,
    z: number,
    len: number,
    amp = 1.0,
    speed = 1.6,
    phase = 0,
    yawDeg = 0,
    coastTimber = false,
  ): void {
    const yaw = THREE.MathUtils.degToRad(yawDeg);
    const mat = new THREE.MeshLambertMaterial({ color: 0x6a7078 });
    const pivot = new THREE.Group();
    pivot.position.set(x, pivotY, z);
    pivot.rotation.order = "YZX"; // yaw FIRST, then the animated z-swing lives in the spun frame
    pivot.rotation.y = yaw;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, len, 0.22), mat);
    arm.position.y = -len / 2;
    pivot.add(arm);
    const bob = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 10, 8),
      new THREE.MeshLambertMaterial({ color: 0x565c66, emissive: 0x16181c }),
    );
    bob.position.y = -len;
    pivot.add(bob);
    (this.hazardVisuals??=new HazardVisuals(this.jungleStyle==='greybox')).pendulum(pivot,len,[arm,bob]);
    this.root.add(pivot);
    // gallows: two posts + a crossbeam so the thing reads at speed — the
    // whole frame spins with the swing plane
    const postMat = this.hazardFrameMat("gallows", 0x8a6a48, "wood", 1, 2);
    const frame=new THREE.Group();frame.name='Pendulum gallows';this.root.add(frame);
    const postH = len + 2.5;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, postH, 0.6),
        postMat,
      );
      const dx = side * (len + 1.2);
      post.position.set(x + dx * cos, pivotY - postH / 2 + 0.8, z - dx * sin);
      post.rotation.y = yaw;
      if(coastTimber&&this.jungleStyle!=='greybox')dressCarlisleTimberBeam(post,503+side);
      frame.add(post);
    }
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry((len + 1.2) * 2 + 0.6, 0.5, 0.7),
      postMat,
    );
    beam.position.set(x, pivotY + 0.3, z);
    beam.rotation.y = yaw;
    if(coastTimber&&this.jungleStyle!=='greybox')dressCarlisleTimberBeam(beam,504);
    frame.add(beam);
    // Its chain can be held, where there is chain enough above the ball to hang from clear of it.
    const maxGrip = len - CHAIN_HOLD_CLEAR;
    const chain: ChainGrab | undefined = maxGrip < CHAIN_HOLD_TOP + CHAIN_HOLD_LEAST ? undefined : {
      anchor: pivot.position, anchorVel: new THREE.Vector3(), len: len - CHAIN_EYE, yaw, theta: 0, thetaV: 0, bend: 0, sway: 0,
      rigid: true, maxGrip, live: true, amp, speed, phase,
    };
    if (chain) this.chainGrabs.push(chain);
    this.pendulums.push({
      frame,pivot,
      len,
      amp,
      speed,
      phase,
      yaw,
      box: new THREE.Box3(),
      lastSign: 1,
      chain,
    });
  }

  // ROUNDED-RECTANGLE BOWL: a quarter-pipe profile swept around a rounded-rect
  // path — four straight vert walls joined by curved corners, THPS pool
  // style. Built as MESH geometry: the transition is ridden by the ordinary
  // surface-tangent physics and airs off the lip use the tracked vert hang,
  // which is exactly what lets hang time follow the corners. An entry CHANNEL
  // (a smooth dip of the wall to floor level) on the +Z side lets riders roll
  // in; a coping rail runs the rest of the rim.
  // A grindable lip, unless that exact lip is already there. Two pipes butted
  // together SHARE a ridge — that's the classic park shape, and each of them
  // wants a coping rail on it. Two rails on one line make the grind attach
  // flicker between them, so the second one is dropped.
  private copingRail(pts: THREE.Vector3[], visual = true): void {
    const same = (a: THREE.Vector3[], b: THREE.Vector3[]): boolean => {
      if (a.length !== b.length) return false;
      const fwd = a.every((p, i) => p.distanceToSquared(b[i]) < 0.04);
      const rev = a.every(
        (p, i) => p.distanceToSquared(b[b.length - 1 - i]) < 0.04,
      );
      return fwd || rev;
    };
    for (const r of this.rails) if (same(r.points, pts)) { r.coping = true; return; }
    // A collider-only pipe draws nothing of its own, its lip included.
    const rail = new Rail(pts, visual);
    rail.coping = true;
    this.rails.push(rail);
    this.root.add(rail.object);
  }

  // THE VERT PART. Every transition in the game comes through here: straight
  // quarter and half pipes, bowl corners, whole pools, and the slide troughs.
  //
  // One special case, and it earns its keep. A straight, axis-aligned, 90°
  // half pipe with no deck is backed by the analytic Halfpipe instead of a
  // swept mesh, because that class owns the mature ride physics — the arc-length
  // pendulum, coping launches, lip stalls and spine transfers all key off a
  // Halfpipe instance. Everything the swept mesh can't be axis-aligned about
  // (corners, spines, banks, sub-vertical walls) rides the tracked-wall
  // physics, exactly as the hand-built pool always did. Same component, same
  // fields, same editor handles either way. Returns the dense spine (null on
  // the analytic path) so a hand-built level can hang rails and crates on the
  // exact surface it just swept.
  buildVertRamp(c: CustomComponent): VertRampNode[] | null {
    const R = Math.max(0.5, c.rise ?? 6);
    const F = Math.max(0, c.w ?? 3);
    const vkind = c.vkind ?? "quarter";
    const arc = THREE.MathUtils.clamp(c.arc ?? 90, 5, 90);
    const deck = Math.max(0, c.deck ?? 0);
    const lipRise = Math.max(0, Math.min(8, c.lipRise ?? 0));
    const outerBank = Math.max(0, Math.min(40, c.outerBank ?? 0));
    const closed = c.closed === true;
    const yawQ = (((c.yaw ?? 0) % 360) + 360) % 360;
    const straight = !c.pts || c.pts.length < 2;
    const col = c.color ? new THREE.Color(c.color).getHex() : 0xaab4ba;
    const mat = this.patterned(
      new THREE.MeshLambertMaterial({ color: col, emissive: c.emissive ?? "#000000", side: THREE.DoubleSide }),
      6,
      6,
      c.tex ?? "pavement",
    );
    if(c.tex==='nightworks-path')addNightworksStoneLook(mat,this.surfaceTexture(c.tex));

    // SEEN ACROSS ITS SECTION. A straight vert whose section lies along a
    // side-on stretch is one line to the player there, and that is decided by
    // where it stands and what shape it is, never by what kind of part it was
    // authored as: a quarter as much as a half, with or without a straight
    // face above its curve or a deck behind its lip. Every such vert rides the
    // one analytic profile, so the drop-in over its lip, the pendulum, the air
    // above its coping and the transfer out of it are the same on all of them.
    // (`sideOn` on the part says the same thing without a side-on stretch
    // round it: the course crosses this vert, whichever way the camera looks.)
    const acrossSection = straight && arc === 90 && outerBank === 0 && c.vert !== false && yawQ % 180 === 0 &&
      (c.sideOn === true ||
        this.sideViewZones.some((z) => c.p[0] >= z.xMin && c.p[0] <= z.xMax && c.p[2] >= z.zMin && c.p[2] <= z.zMax));
    const sideOn = acrossSection || (c.sideOn === true && straight && vkind === "half" && arc === 90 &&
      lipRise === 0 && outerBank === 0 && yawQ % 90 === 0);
    if (
      straight &&
      arc === 90 &&
      outerBank === 0 &&
      yawQ % 90 === 0 &&
      (sideOn || (vkind === "half" && deck === 0 && lipRise === 0))
    ) {
      // ---- analytic backing: full lip-trick / pendulum / transfer physics ----
      const len = c.len ?? 30;
      const axis: "z" | "x" = yawQ === 90 || yawQ === 270 ? "x" : "z";
      const along = axis === "z" ? c.p[2] : c.p[0];
      // A quarter is the half with one side left open: its flat runs from the
      // spine out to the foot of its one wall, which yaw 0 stands to the east.
      const quarter = vkind !== "half";
      const wallSide = yawQ === 180 ? -1 : 1;
      const perWall = (value: number): [number, number] => (quarter ? (wallSide < 0 ? [value, 0] : [0, value]) : [value, value]);
      const cross = (axis === "z" ? c.p[0] : c.p[2]) + (quarter ? (wallSide * F) / 2 : 0);
      const hp = new Halfpipe(
        along + len / 2,
        along - len / 2,
        c.p[1],
        quarter ? F / 2 : F,
        R,
        mat,
        cross,
        axis,
        sideOn ? {
          sideOn: true,
          wallRadius: quarter ? perWall(R) : c.wallRise ? [c.wallRise[0], c.wallRise[1]] : undefined,
          deck: !quarter && c.wallDeck ? [c.wallDeck[0], c.wallDeck[1]] : perWall(deck),
          lipRise: perWall(lipRise),
        } : undefined,
      );
      hp.object.userData.vertComp = sideOn ? (JSON.parse(JSON.stringify(c)) as CustomComponent) : undefined;
      if(c.tex==='coast-bedrock')applyCarlisleChannelUV(hp);
      // A side-on coping runs INTO the picture: nothing can be ground along it,
      // and a rail there is a curb across the very edge a walker drops in over.
      const copingRails = sideOn ? c.rails === true : c.rails !== false;
      hp.object.userData.rails = copingRails;
      hp.object.userData.gravityTrack = c.gravityTrack === true;
      hp.object.userData.skateCamera = c.skateCamera === true;
      if(c.invisible){hp.object.visible=false;hp.object.userData.editorGhost=true;}
      if (sideOn && c.axis === "y" && c.amp) {
        this.pipeLifts.push({ pipe: hp, amp: c.amp, speed: c.speed ?? .6, phase: c.phase ?? 0 });
        hp.object.traverse(part => { part.userData.solidDynamic = true; });
      }
      this.halfpipes.push(hp);
      this.root.add(hp.object);
      for (const wm of hp.walls) {
        wm.userData.vert = c.vert !== false; // the flag rides the analytic path too
        wm.userData.gravityTrack = c.gravityTrack === true;
        wm.userData.skateCamera = c.skateCamera === true;
        this.groundMeshes.push(wm);
      }
      for (const deckMesh of hp.decks) this.groundMeshes.push(deckMesh);
      for (const side of copingRails ? [-1, 1] : []) {
        if (hp.isOpen(side)) continue; // an open side has no lip to rail
        const lipC = cross + side * hp.lipXOf(side);
        const y = hp.lipYOf(side) + 0.05;
        const a =
          axis === "z"
            ? new THREE.Vector3(lipC, y, along + len / 2)
            : new THREE.Vector3(along + len / 2, y, lipC);
        const b =
          axis === "z"
            ? new THREE.Vector3(lipC, y, along - len / 2)
            : new THREE.Vector3(along - len / 2, y, lipC);
        const before=this.rails.length;
        this.copingRail([a, b], !c.invisible);
        if(c.tex==='coast-bedrock')for(const rail of this.rails.slice(before))rail.object.userData.carlisleRockCoping=true;
      }
      return null;
    }

    // ---- swept mesh: any path, any bank, any arc ----
    const spine = vertRampSpine(c);
    if (spine.length < 2) return null;
    if((c.tex==='coast-bedrock'||c.tex==='custard-sandstone'||c.tex==='tribal-sunstone'||c.tex==='crown-bilge-paint'||c.tex==='waterslide-fiberglass')&&mat.map)mat.map.repeat.set(1,1);
    if(c.tex==='waterslide-fiberglass')addWaterparkFlumeLook(mat,this.standingWaterClock);
    if(c.tex==='custard-sandstone'){mat.bumpMap=mat.map;mat.bumpScale=.045;}
    if(c.tex==='skystream-marble'&&mat.map){mat.map.repeat.set(1,1);mat.bumpMap=mat.map;mat.bumpScale=.025;}
    const vr = buildVertRampGeometry(spine, {
      smoothNormals:c.cloudRoad,
      uvTileMetres:c.tex==='crown-bilge-paint'?6:c.tex==='waterslide-fiberglass'?5:c.tex==='coast-bedrock'||c.tex==='custard-sandstone'||c.tex==='tribal-sunstone'?3.1:undefined,
      radius: R,
      flatHalf: F,
      kind: vkind,
      arcDeg: arc,
      deck,
      closed,
      arcSteps: c.arcSteps ?? (this.skatepark ? 24 : 8),
      lipRise,
      outerBank,
    });
    if(c.cloudRoad){
      const frames=vertRampFrames(spine,closed);
      const sections=spine.map((q,i)=>({point:new THREE.Vector3(q.x,q.y,q.z),normal:new THREE.Vector3(frames[i].ux,frames[i].uy,frames[i].uz),
        across:new THREE.Vector3(-frames[i].rx,-frames[i].ry,-frames[i].rz),halfWidth:F+R*Math.sin(arc*Math.PI/180)}));
      this.root.add(createCloudRoad(sections,F,R));
    }
    const mesh = new THREE.Mesh(vr.geometry, mat);
    if(c.cloudRoad){mesh.visible=false;mesh.userData.smoothCollision=true;mesh.userData.cloudRoad=true;}
    mesh.name = c.vert === false ? "slide deck" : "vertramp";
    mesh.userData.vertRampMesh = true; // capture: its vertramp component rebuilds it
    mesh.userData.hangLock=c.hangLock===true;
    // Hang time stays on THIS coping, bends included. Courses opt a part in;
    // a skatepark keeps every swept vert's hang on its coping unless the part
    // opts out — the curve-following its own vert tracker gave every park air
    // before one board physics served every venue. (The authored flag alone
    // still decides the earlier crest and which copings receive a transfer.)
    mesh.userData.copingHang=c.vert!==false&&(c.hangLock??this.skatepark);
    mesh.userData.gravityTrack = c.gravityTrack === true;
    mesh.userData.skateCamera = c.skateCamera === true;
    if(c.invisible){mesh.visible=false;mesh.userData.editorGhost=true;}
    // THE POINT OF ALL THIS: the level DECLARES what this is, so the physics
    // stops guessing from normal.y. And it declares it BOTH ways — `false` is
    // not "unflagged", it is "this is a ROAD", which is what keeps a slide's
    // banked gutters from being tracked as vert walls and gluing riders to
    // them. The player reads all three states (see Player.onTransition).
    mesh.userData.vert = c.vert !== false;
    // the component that drew this, so CAPTURE can hand it straight back
    mesh.userData.vertComp = JSON.parse(JSON.stringify(c)) as CustomComponent;
    mesh.userData.vertCopings = vr.copings.map((cop) =>
      cop.map((q) => new THREE.Vector3(q.x, q.y + 0.05, q.z)),
    );
    this.root.add(mesh); // = pickRoot, so the editor can select and box it
    this.groundMeshes.push(mesh);
    // Copings are grindable — but only on a real transition. A banked road's
    // gutter lip is a kerb, not a coping; auto-railing every slide edge would
    // hijack the whole course.
    if (c.vert !== false && c.rails !== false) {
      for (const cop of vr.copings) {
        if (cop.length < 2) continue;
        this.copingRail(
          cop.map((q) => new THREE.Vector3(q.x, q.y + 0.05, q.z)),
        );
      }
    }
    return spine;
  }

  // Swinging grab-rope: a driven pendulum the player can hang from. speed 0 =
  // natural pendulum frequency for the length (long ropes swing slow).
  private ropeSwing(
    x: number,
    anchorY: number,
    z: number,
    len = 6,
    amp = 0.85,
    speed = 0,
    phase = 0,
    yawDeg = 0,
    // optional TRAVEL: the anchor itself slides on this cycle, so the swing
    // ferries you across as well as swinging you
    travelAxis: "x" | "y" | "z" | null = null,
    travelAmp = 0,
    travelSpeed = 0.5,
    travelPhase = 0,
    travelSign = 1,
  ): void {
    len=Math.max(1.2,len);
    const yaw = THREE.MathUtils.degToRad(yawDeg);
    const pivot = new THREE.Group();
    pivot.position.set(x, anchorY, z);
    pivot.rotation.order = "YZX"; // yaw FIRST, the animated z-swing lives in the spun frame
    pivot.rotation.y = yaw;
    const visual = new BraidedRope(len,.105);
    pivot.add(visual.root);
    // anchor mount so a floating anchor still reads attached to SOMETHING
    const mount = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.35, 0.8),
      new THREE.MeshLambertMaterial({ color: 0x6a5138 }),
    );
    mount.position.y = 0.18;
    pivot.add(mount);
    this.root.add(pivot);
    const rs: RopeSwing = {
      visual,bend:0,bendV:0,sway:0,swayV:0,
      pivot,
      anchor: new THREE.Vector3(x, anchorY, z),
      anchorVel: new THREE.Vector3(),
      len,
      amp,
      speed: speed > 0 ? speed : Math.sqrt(11 / Math.max(1, len)),
      naturalSpeed: speed <= 0,
      phase,
      yaw,
      theta: 0,
      thetaV: 0,
      travel:
        travelAxis && travelAmp !== 0
          ? {
              base: new THREE.Vector3(x, anchorY, z),
              axisV: new THREE.Vector3(
                travelAxis === "x" ? travelSign : 0,
                travelAxis === "y" ? travelSign : 0,
                travelAxis === "z" ? travelSign : 0,
              ),
              amp: travelAmp,
              speed: travelSpeed,
              phase: travelPhase,
            }
          : undefined,
    };
    this.ropeSwings.push(rs);
    visual.update((d,out)=>ropeLocalPoint(rs,d,out));
  }

  ropePointAt(rs: FlexibleRopeState, d: number, out: THREE.Vector3): THREE.Vector3 {
    return flexibleRopePoint(rs,d,out);
  }
  ropeVelAt(rs: FlexibleRopeState, d: number, out: THREE.Vector3): THREE.Vector3 {
    return flexibleRopeVelocity(rs,d,out);
  }
  ropeClosestDistance(rs:FlexibleRopeState,point:THREE.Vector3):number {
    return closestRopeDistance(rs,point);
  }

  // ---------------------------------------------------------- visual kit --


  // A fallen log across (part of) the path: hop it. Solid, never breaks.
  private log(x0: number, x1: number, y: number, z: number, yawDeg = 0): void {
    if (this.jungleAtmosphere) {
      this.jungleAsset({ t: "decor", dkind: "carvedlog", p: [(x0 + x1) / 2, this.floorY((x0 + x1) / 2, z, y), z],
        s: [Math.abs(x1 - x0), 1.1, 1.1], yaw: yawDeg });
      return;
    }
    this.noteDecor("log", (x0 + x1) / 2, y, z, {
      len: Math.abs(x1 - x0),
      yaw: yawDeg || undefined,
    });
    const len = Math.abs(x1 - x0);
    const geo = new THREE.CylinderGeometry(0.55, 0.55, len, 8);
    geo.rotateZ(Math.PI / 2);
    const mesh = new THREE.Mesh(
      geo,
      this.baseMat("log", 0x96683c, "wood", 2, 1),
    );
    const gy = this.floorY((x0 + x1) / 2, z, y);
    mesh.position.set((x0 + x1) / 2, gy + 0.55, z);
    mesh.rotation.y = THREE.MathUtils.degToRad(yawDeg);
    this.root.add(mesh);
    mesh.updateWorldMatrix(true, false);
    this.walls.push(new THREE.Box3().setFromObject(mesh));
  }

  // ------------------------------------------------------- tropical decor --
  // Everything below is pure dressing: added to root only, never a collider,
  // never a groundMesh, so it cannot touch physics or floorY probes. Blades
  // and clusters bake into one buffer each — a whole palm is three meshes.

  // Bake transformed copies of a geometry into one smooth-shaded buffer.
  // A part may carry a TINT, which is baked in as a vertex colour rather than
  // set on a material. That is what makes the library props' colour variety
  // free: six shades of the same plant still merge into one mesh, where six
  // materials would have been six draw calls. Parts without a tint get white,
  // so a batch can mix tinted and untinted geometry.
  private static mergeGeos(
    parts: { geo: THREE.BufferGeometry; m: THREE.Matrix4; tint?: THREE.Color }[],
  ): THREE.BufferGeometry {
    const pos: number[] = [];
    const norm: number[] = [];
    const uv: number[] = [];
    const col: number[] = [];
    const tinted = parts.some((p) => p.tint);
    const v = new THREE.Vector3();
    const nm = new THREE.Matrix3();
    for (const part of parts) {
      const g = part.geo.index ? part.geo.toNonIndexed() : part.geo;
      nm.getNormalMatrix(part.m);
      const p = g.attributes.position as THREE.BufferAttribute;
      const n = g.attributes.normal as THREE.BufferAttribute;
      const u = g.attributes.uv as THREE.BufferAttribute;
      const t = part.tint;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(part.m);
        pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).applyNormalMatrix(nm).normalize();
        norm.push(v.x, v.y, v.z);
        uv.push(u.getX(i), u.getY(i));
        if (tinted) col.push(t ? t.r : 1, t ? t.g : 1, t ? t.b : 1);
      }
      if (g !== part.geo) g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
    out.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    if (tinted)
      out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return out;
  }

  // One leaf blade: a narrow plane arched up then drooped, tapered to the
  // tip, running +X from the origin. Smooth vertex normals do the shading.
  private static bladeGeo(
    len: number,
    wid: number,
    droop: number,
  ): THREE.BufferGeometry {
    const g = new THREE.PlaneGeometry(len, wid, 4, 1);
    g.rotateX(-Math.PI / 2);
    g.translate(len / 2, 0, 0);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const t = p.getX(i) / len;
      p.setY(i, len * (0.32 * Math.sin(t * 2.2) - droop * t * t));
      p.setZ(i, p.getZ(i) * (1 - 0.7 * t));
    }
    g.computeVertexNormals();
    return g;
  }

  // Fan `count` copies of a blade around the origin; consumes the blade.
  private static fanGeo(
    blade: THREE.BufferGeometry,
    count: number,
    tilt: number,
  ): THREE.BufferGeometry {
    const parts: { geo: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
    const e = new THREE.Euler();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < count; i++) {
      e.set(0, (i / count) * Math.PI * 2 + i * 0.7, tilt + (i % 2) * 0.16);
      q.setFromEuler(e);
      parts.push({
        geo: blade,
        m: new THREE.Matrix4().compose(
          new THREE.Vector3(0, (i % 3) * 0.05, 0),
          q,
          one,
        ),
      });
    }
    const out = Level.mergeGeos(parts);
    blade.dispose();
    return out;
  }

  // Soft-painted decor canvases (128px, LinearFilter). Per level, like
  // surfTexCache, so dispose() frees them with everything else level-owned.
  private decorTexCache = new Map<string, THREE.CanvasTexture>();
  private decorTexture(kind: "leaf" | "moss"): THREE.CanvasTexture {
    const cached = this.decorTexCache.get(kind);
    if (cached) return cached;
    const S = 128;
    const canvas = document.createElement("canvas");
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext("2d")!;
    const blob = (x: number, y: number, r: number, color: string): void => {
      const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    if (kind === "leaf") {
      // two-tone frond: lit rib band shading darker toward both edges
      const gr = ctx.createLinearGradient(0, 0, 0, S);
      gr.addColorStop(0, "#c6dda2");
      gr.addColorStop(0.5, "#f0f7d6");
      gr.addColorStop(1, "#b9d494");
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, S, S);
      ctx.strokeStyle = "rgba(120,150,80,0.35)"; // veins sweeping tipward
      ctx.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        const y0 = 8 + i * 14;
        ctx.beginPath();
        ctx.moveTo(0, y0);
        ctx.quadraticCurveTo(S * 0.55, y0 + (i % 2 === 0 ? 9 : -9), S, y0);
        ctx.stroke();
      }
      for (let i = 0; i < 6; i++)
        blob(
          Math.random() * S,
          Math.random() * S,
          12 + Math.random() * 14,
          "rgba(255,255,238,0.22)",
        );
    } else {
      // moss: grey-green stone under soft growth pads (near-white, tintable)
      ctx.fillStyle = "#e2e4d6";
      ctx.fillRect(0, 0, S, S);
      for (let i = 0; i < 14; i++) {
        const v = 200 + Math.floor(Math.random() * 30);
        blob(
          Math.random() * S,
          Math.random() * S,
          12 + Math.random() * 16,
          `rgba(${v - 26},${v},${v - 40},0.45)`,
        );
      }
      for (let i = 0; i < 8; i++)
        blob(
          Math.random() * S,
          Math.random() * S,
          8 + Math.random() * 10,
          "rgba(128,132,118,0.3)",
        );
      for (let i = 0; i < 6; i++)
        blob(
          Math.random() * S,
          Math.random() * S,
          5 + Math.random() * 7,
          "rgba(255,255,240,0.3)",
        );
    }
    const tex = new THREE.CanvasTexture(canvas);
    this.decorTexCache.set(kind, tex);
    return tex;
  }

  // Shared decor materials — one per role per level, tinted at first call.
  private decorMats = new Map<string, THREE.MeshLambertMaterial>();
  private decorMat(
    key: string,
    color: number,
    tex: "leaf" | "moss" | "" = "",
    double = false,
  ): THREE.MeshLambertMaterial {
    let m = this.decorMats.get(key);
    if (m) return m;
    m = new THREE.MeshLambertMaterial({ color });
    if (tex !== "") m.map = this.decorTexture(tex);
    if (double) m.side = THREE.DoubleSide;
    this.decorMats.set(key, m);
    return m;
  }

  // ---- DECOR AS DATA -------------------------------------------------------
  // Every scenery helper logs its own placement here, captureData ships the
  // log, and buildCustom feeds it back through the same helper. Logged at the
  // TOP of each helper, before the '?lite' early-outs, so a headless capture
  // still carries the foliage it is deliberately not drawing. Skipped when the
  // level was built FROM data — that capture returns its own components.
  private decorLog: CustomComponent[] = [];
  // Grind lips that a terrain strip grows itself. They are real rails to
  // play against, but capturing them would hand the rebuild a second set on
  // top of the ones the strip regrows.
  private terrainRails = new Set<Rail>();
  // Set while a COMPOSITE prop draws its members (a toadstool family, a
  // planter's fern): the members belong to the parent component and must not
  // log themselves, or a captured cluster comes back as four loose props.
  private decorQuiet = false;
  private decorScenerySolid:boolean|undefined;
  private noteDecor(
    dkind: DecorKind,
    x: number,
    y: number,
    z: number,
    extra: Partial<CustomComponent> = {},
  ): void {
    if (this.builtFromData || this.decorQuiet) return;
    const r = (n: number): number => Math.round(n * 100) / 100;
    const c: CustomComponent = {
      t: "decor",
      dkind,
      p: [r(x), r(y), r(z)],
      ...extra,
    };
    for (const k of ["w", "rise", "amp", "yaw", "len"] as const)
      if (c[k] !== undefined) c[k] = r(c[k] as number);
    if (c.s) c.s = [r(c.s[0]), r(c.s[1]), r(c.s[2])];
    this.decorLog.push(c);
  }

  // Opaque earth/stone massing shares the physical scenery path. Batching
  // changes draw ownership, never whether the visible mass is solid.
  private decorBlock(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color = 0x6b5232,
    tex = "dirt",
    yaw = 0,
  ): void {
    this.noteDecor("block", x, y, z, {
      s: [w, h, d],
      yaw: THREE.MathUtils.radToDeg(yaw),
      color: "#" + color.toString(16).padStart(6, "0"),
      tex,
    });
    this.putDecor(
      `block:${color.toString(16)}:${tex}`,
      new THREE.BoxGeometry(w, h, d),
      this.baseMat(`block:${color.toString(16)}:${tex}`, color, tex, 3, 3),
      Level.trs(x, y, z, yaw),
    );
  }

  private coastalMaterials = new Map<string, THREE.Material>();
  private coastalMaterial(
    key: string,
    color: number,
    unlit = false,
  ): THREE.Material {
    let material = this.coastalMaterials.get(key);
    if (material) return material;
    material = unlit
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshLambertMaterial({ color });
    material.name = `coastal:${key}`;
    this.coastalMaterials.set(key, material);
    return material;
  }

  private coastalVisualBox(
    key: string,
    size: readonly [number, number, number],
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
    color: number,
    unlit = false,
  ): void {
    this.putDecor(
      `coastal:${key}`,
      new THREE.BoxGeometry(size[0], size[1], size[2]),
      this.coastalMaterial(key, color, unlit),
      new THREE.Matrix4().compose(
        position,
        quaternion,
        new THREE.Vector3(1, 1, 1),
      ),
    );
  }

  /** Source-faithful, visual-only left-side Coastal Street facade module. */
  private coastalHouse(c: CustomComponent): void {
    const [x, baseY, z] = c.p;
    const size = c.s ?? [11.5, 8, 39];
    const district = Math.max(0, Math.min(6, Math.round(c.tn ?? 0)));
    const index = Math.max(0, Math.round(c.vr ?? 0));
    const palette = [
      0xf57030, 0x1aa3b0, 0x597aab, 0xb847b3, 0xf2a81f, 0xccc7a8,
      0x52b8a1,
    ];
    const identity = new THREE.Quaternion();
    this.coastalVisualBox(
      `house-body-${district}`,
      size,
      new THREE.Vector3(x, baseY + size[1] * 0.5, z),
      identity,
      palette[district],
    );
    this.coastalVisualBox(
      "house-roof",
      [12.3, 0.84, size[2] + 1.2],
      new THREE.Vector3(x, baseY + size[1] + 0.42, z),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(
          0,
          0,
          THREE.MathUtils.degToRad(index % 2 === 0 ? 3.5 : -3.5),
        ),
      ),
      0x591c14,
    );
    const facadeX = x + 5.81;
    for (const offset of [-7.2, 0, 7.2])
      this.coastalVisualBox(
        "house-window",
        [0.12, 2.15, 3.4],
        new THREE.Vector3(facadeX, baseY + size[1] * 0.61, z - offset),
        identity,
        0x093852,
        true,
      );
    this.coastalVisualBox(
      `house-awning-${(district + 2) % palette.length}`,
      [1.25, 0.23, 9],
      new THREE.Vector3(facadeX + 0.55, baseY + 3, z + 2),
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0, 0, THREE.MathUtils.degToRad(-6)),
      ),
      palette[(district + 2) % palette.length],
    );
    this.coastalVisualBox(
      "house-door",
      [0.13, 3.1, 1.7],
      new THREE.Vector3(facadeX, baseY + 1.55, z - 11.5),
      identity,
      0xffc754,
    );
  }

  /** One source three-piece painted arrow, fitted to the current road grade. */
  private coastalRoadArrow(c: CustomComponent): void {
    const root = new THREE.Vector3().fromArray(c.p);
    const pitch = THREE.MathUtils.degToRad(c.amp ?? 0);
    const yaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
    const rootRotation = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(pitch, yaw, 0, "YXZ"),
    );
    const part = (
      center: THREE.Vector3,
      size: [number, number, number],
      partYaw = 0,
    ): void => {
      const localRotation = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        THREE.MathUtils.degToRad(partYaw),
      );
      this.coastalVisualBox(
        "route-arrow",
        size,
        center.applyQuaternion(rootRotation).add(root),
        rootRotation.clone().multiply(localRotation),
        0xffb314,
        true,
      );
    };
    // Source +Z arrow reflected into the browser's -Z course direction.
    part(new THREE.Vector3(0, 0, 0.2), [0.31, 0.028, 1.25]);
    part(new THREE.Vector3(-0.25, 0, -0.44), [0.27, 0.028, 0.82], 43);
    part(new THREE.Vector3(0.25, 0, -0.44), [0.27, 0.028, 0.82], -43);
  }

  // ---- THE PROP LIBRARY ----------------------------------------------------
  // Six families of external mesh (see props.ts) placed through the same decor
  // pipeline as everything else, so they capture, round-trip and batch exactly
  // like a hand-built fern does.
  //
  // One material per SURFACE, not per prop and not per colour: every tree in
  // the level shares the bark material and the leaf material, and the colour
  // that makes one tree olive and the next one emerald rides in as a vertex
  // attribute. Fifty-five models across six tint palettes still costs five
  // draw calls a section.
  private propMats = new Map<string, THREE.MeshLambertMaterial | THREE.MeshPhongMaterial>();
  private propMat(role: PropRoleName): THREE.MeshLambertMaterial | THREE.MeshPhongMaterial {
    let m = this.propMats.get(role);
    if (m) return m;
    m = role === "stone"
      ? new THREE.MeshPhongMaterial({ color: 0xffffff, vertexColors: true, specular: Level.SHEEN.stone!.spec, shininess: Level.SHEEN.stone!.shine })
      : new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
    const kind =
      role === "leaf"
        ? "leaf"
        : role === "bark"
          ? "wood"
          : role === "sawn"
            ? "plank"
            : role === "stone"
              ? "stone"
              : "dirt";
    const tex =
      role === "leaf" ? this.decorTexture("leaf") : this.surfaceTexture(kind);
    // Keep the prop library's UVs for organic surfaces; repeatable masonry
    // uses the same metric projection as the level's decks and walls.
    m.map = tex;
    if (m instanceof THREE.MeshPhongMaterial) addMasonryLook(m, kind);
    // fronds and blade planes are single-sided in the source meshes
    if (role === "leaf") m.side = THREE.DoubleSide;
    this.propMats.set(role, m);
    return m;
  }

  private static PROP_TINT = new THREE.Color();
  /**
   * Plant one library prop. Everything that makes it look unlike its
   * neighbours — model, colour, size, spin, lean — comes in through the
   * component, and anything left out is rolled from the seed.
   */
  private prop(family: PropFamily, c: CustomComponent): void {
    const [x, y, z] = c.p;
    const roll = propRoll(family, c.seed ?? Math.round(x * 71 + z * 131));
    const vr = c.vr ?? roll.variant;
    const tn = c.tn ?? roll.tint;
    const w = c.w ?? 1;
    const yaw = c.yaw ?? 0;
    const tilt = c.amp ?? 0;
    this.noteDecor(family, x, y, z, { vr, tn, w, yaw, amp: tilt, seed: c.seed });
    if (this.liteDecor&&family==='plants'&&c.scenerySolid!==true)return;
    const surfaces = propSurfaces(family, vr);
    if (!surfaces.length) return;
    const tint = propTint(family, tn);
    const s = (PROP_SCALE[family] ?? 1) * w;
    // ZXY, so the yaw spins the model about its OWN axis and the lean is then
    // applied about world Z — a fixed direction across the course. Under the
    // old order the lean axis rode along with a random yaw, which is fine for
    // a wobble but useless for the thing that actually dresses a corridor:
    // a frond up on the bank hanging IN over the path. Positive leans toward
    // -x, so a prop on the right flank wants a positive lean to reach in.
    const e = new THREE.Euler(
      0,
      THREE.MathUtils.degToRad(yaw),
      THREE.MathUtils.degToRad(tilt),
      "ZXY",
    );
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(e),
      new THREE.Vector3(s, s, s),
    );
    for (const surf of surfaces) {
      if(this.liteDecor&&surf.role==='leaf'&&c.scenerySolid!==true)continue;
      const hex = tint?.roles[surf.role];
      this.putDecor(
        `prop:${surf.role}`,
        surf.geo,
        this.propMat(surf.role),
        m,
        hex === undefined
          ? undefined
          : Level.PROP_TINT.setHex(hex, THREE.SRGBColorSpace).clone(),
      );
    }
  }

  /**
   * Plant one library prop at (x, y, z) with everything else rolled from a
   * seed. Builders call this rather than prop() directly: it is the whole
   * point of the library that a scatter does not have to choose a model, a
   * colour, a size, a spin and a lean for every single plant.
   */
  private dressCityMovingDeck(mesh:THREE.Mesh,c:CustomComponent,height:number):void {
    if(!this.cityAssets){this.cityAssets=new CityAssetKit(!EDITOR_BUILD);this.root.add(this.cityAssets.root);}
    for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])material.visible=false;
    this.cityAssets.attach(mesh,{dkind:'citydeck',p:[0,-height/2,0],s:[c.s?.[0]??4,height,c.s?.[2]??4]});
  }
  updateCityVisibility(position:THREE.Vector3,sideScroll=false):void {this.cityAssets?.updateVisibility(position,sideScroll);this.jungleAssets?.setCutaway(sideScroll);for(const entry of this.cityCutawayObjects)entry.object.visible=entry.visible&&!sideScroll;}
  get cityAssetDiagnostics(){return this.cityAssets?.diagnostics??null;}
  private buildCityAsset(c:CustomComponent):void {
    if(!isCityAsset(c.dkind))return;
    const spec=CITY_ASSETS[c.dkind],placement={...c,dkind:c.dkind};
    if(!this.cityAssets){this.cityAssets=new CityAssetKit(!EDITOR_BUILD);this.root.add(this.cityAssets.root);}
    const holder=this.cityAssets.add(placement,c.t==="platform");if(holder)this.root.add(holder);
    const matrix=cityMatrix(placement,c.t==="platform");
    if(spec.ground&&c.solid!==false){
      const material=new THREE.MeshBasicMaterial();material.visible=false;
      const mesh=new THREE.Mesh(cityCollisionGeometry(c.dkind),material);mesh.matrix.copy(matrix);mesh.matrixAutoUpdate=false;
      mesh.name=spec.label;mesh.userData.cityAsset=c.dkind;mesh.userData.edgeGrinding=c.edgeGrinding??false;
      this.root.add(mesh);this.groundMeshes.push(mesh);
      if(c.dkind==='citydeck'){const box=new THREE.Box3(new THREE.Vector3(-2.25,0,-2.25),new THREE.Vector3(2.25,.3,2.25)).applyMatrix4(matrix);this.walls.push(box);}
    }
    if(!spec.ground&&((spec.building&&c.solid!==false)||c.solid===true)){
      const lo=spec.bounds[0],hi=spec.bounds[1],centerX=(lo[0]+hi[0])/2,centerZ=(lo[2]+hi[2])/2;
      const f=spec.footprint??[lo[0],lo[2],hi[0],hi[2]];
      const box=new THREE.Box3(new THREE.Vector3(f[0]-centerX,0,f[1]-centerZ),new THREE.Vector3(f[2]-centerX,hi[1]-lo[1],f[3]-centerZ));
      box.applyMatrix4(matrix);this.walls.push(box);
    }
  }

  get jungleAssetDiagnostics() { return this.jungleAssets?.diagnostics ?? null; }
  get carlisleShipyardDiagnostics() { return this.carlisleShipyard?.diagnostics ?? null; }
  get tribalTrampolineDiagnostics() { return this.tribalTrampolines?.diagnostics ?? null; }
  get ropeTrampolineDiagnostics() { return this.ropeTrampolines?.diagnostics ?? null; }
  get shopifyTrampolineDiagnostics() { return this.shopifyTrampolines?.diagnostics ?? null; }
  get carlisleConeDiagnostics() { return this.carlisleCones?.diagnostics ?? null; }
  get ancientMechanismDiagnostics(){return this.ancientMechanisms?.diagnostics??null;}
  get hazardAssetDiagnostics() { return this.hazardVisuals?.diagnostics ?? null; }
  get carlisleBonusBridgeDiagnostics(){return this.carlisleBridgeVisuals.map(bridge=>bridge.diagnostics);}
  updateSceneryPresentation(dt:number):void {
    this.rainWeather?.update(dt);
    this.jungleAssets?.update(dt);for(const bridge of this.carlisleBridgeVisuals)bridge.update(dt);
    this.ancientMechanisms?.update();
    // Keep exit light alive during a reward receipt without advancing crates,
    // hazards, collision, checkpoints or any gameplay clock.
    for(const pad of this.warpPads)pad.update(dt);
  }
  private nightworksFog:NightworksFogVisibility|null|undefined;
  private heightFog:HeightFog|undefined;
  private rainWeather:RainWeather|undefined;
  get rainPresentation(){return {amount:this.rainWeather?.group.visible?(this.atmosphere?.rain?.lens??0)*this.rainShare:0,time:this.rainWeather?.uniforms.uTime.value??0};}
  get rainDiagnostics(){return this.rainWeather?.diagnostics??null;}
  private nightworksPlume:NightworksPlume|undefined;
  private nightworksLighting:NightworksLighting|undefined;
  private motuBeach:MotuBeachPresentation|undefined;
  get motuBeachDiagnostics(){return this.motuBeach?.diagnostics??null;}
  setMotuHeat(runNumber:number):void {this.motuBeach?.setHeat(runNumber);}
  motuSkyTexture(source:THREE.Texture):THREE.Texture {return this.motuBeach?.skyTexture(source)??source;}
  applyMotuOceanLook():void {if(this.water)this.motuBeach?.applyOcean(this.water);}
  private nightworksBackdrop:NightworksBackdrop|undefined;
  /** Keep native colour/collision geometry while opted-in scenery fills shadows. */
  withLowDetailShadows(draw:()=>void,lights?:readonly THREE.Light[]):void {
    if(this.jungleAssets)this.jungleAssets.withLowDetailShadows(draw,lights);else draw();
  }
  updateSceneryView(camera:THREE.Camera,clearInspectionView=false):void {
    this.emberCourt?.view(this.time,this.playerPos);
    this.torchFire?.view(this.time,camera,this.playerPos);
    if(this.verticalLoop){
      this.verticalLoopView??=new VerticalLoopView(this.root,this.verticalLoop,index=>{
        const c=this.builtFromData?.components[index];
        return !!c&&!c.amp&&!c.outline&&['platform','ramp','vertramp','rail','wall','mesh'].includes(c.t);
      },this.atmosphere?.fogFar??300);
      this.verticalLoopView.update(camera,clearInspectionView?0:this.atmosphere?.fogFar??300);
    }
    if(this.atmosphere?.rain){
      if(!this.rainWeather){this.rainWeather=new RainWeather(ray=>this.raycastGround(ray));this.root.add(this.rainWeather.group);}
      this.rainWeather.setView(camera,this.rainShare<1?{...this.atmosphere.rain,intensity:this.atmosphere.rain.intensity*this.rainShare}:this.atmosphere.rain,!clearInspectionView);
    }else if(this.rainWeather)this.rainWeather.group.visible=false;
    this.jungleAssets?.setWeatherWind(clearInspectionView?undefined:this.atmosphere?.rain,this.rainWeather?.uniforms.uTime.value??0);
    if(this.atmosphere?.heightFog){
      const atmosphere=resolveLevelAtmosphere(this),color=Array.isArray(atmosphere.fogColor)?new THREE.Color().setRGB(...atmosphere.fogColor):new THREE.Color(atmosphere.fogColor);
      (this.heightFog??=new HeightFog()).update(this.root,camera.position,this.atmosphere.heightFog,color,atmosphere.fogEnabled&&!clearInspectionView);
    }else this.heightFog?.disable();
    this.pickupVisualBatch?.sync();
    this.crateShellBatch?.sync();
    this.plainBlockBatch?.sync();
    this.storm.face(camera,this.time);
    this.hollowwakeTunnels?.setView(camera.position);
    this.custardFinale?.update(camera);
    if(!clearInspectionView)this.tribalTrampolines?.view(camera,this.scene);
    this.nightworksPlume?.render(camera);
    this.nightworksLighting?.update(camera);
    this.motuBeach?.view(camera);
    if(this.nightworksBackdrop)this.jungleAssets?.setCalderaBackdrop(this.nightworksBackdrop.texture,this.nightworksBackdrop.viewport);
    const far=(camera as THREE.PerspectiveCamera).far??400;
    // Use the authored fog horizon; the theme's inherited 150 m jungle limit
    // can be much closer than the actual atmosphere rendered by the camera.
    const fogFar=this.tribalTrampolines&&this.scene.fog instanceof THREE.Fog?this.scene.fog.far:this.atmosphere?.fogFar??this.theme.fogFar;
    const fogLimited=this.keepPlayFog&&!clearInspectionView&&this.atmosphere?.fogEnabled!==false;
    this.blockworksSurfaces?.setView(camera.position,fogLimited?Math.min(far,fogFar):far);
    this.blockworksAssets?.setView(camera.position,fogLimited?Math.min(far,fogFar):far);
    this.jungleAssets?.setView(camera.position,fogLimited?Math.min(far,fogFar):far);
    if(this.nightworksFog===undefined){
      const data=this.builtFromData,island=data?.ocean?.look==='waterpark-island';
      this.nightworksFog=data&&(island||data.components.some(c=>c.dkind==='nightvolcano'||c.tex==='nightworks-caldera'))
        ?new NightworksFogVisibility(this.root,data.components,island?'Waterpark fog visibility':'Quarry fog visibility',island):null;
    }
    // Fog is measured along view depth. Keep every corner of a wide camera's
    // fog plane inside the island's radial visibility range before culling.
    let visibilityFar=fogFar;
    if(this.builtFromData?.ocean?.look==='waterpark-island'){
      if(camera instanceof THREE.PerspectiveCamera){
        const tangent=Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV())/2);
        visibilityFar*=Math.hypot(1,tangent,tangent*camera.aspect);
      }
    }
    this.nightworksFog?.update(camera.position,fogLimited?visibilityFar:Infinity);
  }
  async prepareJungleAssets(): Promise<void> { await Promise.all([this.shopifyPark?.ready,this.shopifySet?.ready,this.toonPark?.ready,this.tribalTrampolines?.ready,this.carlisleShipyard?.ready,this.carlisleCones?.ready,this.roadTraffic?.ready,...this.warpPads.map(pad=>pad.ready),this.hollowwakeTunnels?.ready(),...this.fireTikis.map(tiki=>tiki.ready),this.blockworksSurfaces?.ready(),this.blockworksAssets?.ready(),this.blockworksMattes?.ready(),...this.carlisleBridgeVisuals.map(bridge=>bridge.ready),this.clockVisual?.ready,this.jungleAssets?.ready(),this.hazardVisuals?.ready(),this.ancientMechanisms?.ready(),this.jungleStreamReflections?.ready(),this.cityAssets?.ready(),this.nightworksRocks?.ready(),this.campaignWorldMap?.prepareAssets(), ...this.crates.flatMap(crate => [crate.woodCrate?.ready,crate.explosiveBundle?.ready,crate.art?.ready]), this.crateShellBatchReady, ...this.checkpoints.map(cp => cp.art?.ready), ...this.enemies.map(enemy => enemy.visual.ready),
    ...this.grindosauri.map(saur => saur.visual.ready), this.boss?.ready]); }
  get blockworksArtDiagnostics(){return {surfaces:this.blockworksSurfaces?.diagnostics??null,scenery:this.blockworksAssets?.diagnostics??null,mattes:this.blockworksMattes?.diagnostics??null};}
  private emberCourt:EmberCourtPresentation|null=null;

  get hollowwakeDiagnostics(){return this.hollowwakeTunnels?.diagnostics??null;}
  private hollowwakeKit(){if(!this.hollowwakeTunnels){this.hollowwakeTunnels=new HollowwakeTunnels(this.jungleStyle==='greybox',this.greyboxColours);this.root.add(this.hollowwakeTunnels.root);}return this.hollowwakeTunnels;}
  private jungleAsset(c: CustomComponent): void {
    if (!isJungleAsset(c.dkind)) return;
    const { t: _type, p: _position, dkind, ...extra } = c;
    this.noteDecor(dkind, ...c.p, extra);
    if(dkind==='hollowcavebore'&&c.pts?.length){this.hollowwakeKit().add(c);return;}
    if(dkind==='hollowglowfungus')this.hollowwakeKit().addGlow(c);
    if (!this.jungleAssets && !c.invisible) {
      this.jungleAssets = new JungleAssetKit(!EDITOR_BUILD, this.liteDecor, this.jungleAtmosphere && this.jungleDepthFade, !EDITOR_BUILD,this.jungleStyle,this.greyboxColours);
      this.jungleAssets.setShadowOccluder(this.holdShadowOccluder);
      this.root.add(this.jungleAssets.root);
    }
    const placement = { ...c, dkind, s: c.s ?? (dkind === "carvedlog" && c.len ? [c.len, 1.1, 1.3] as [number, number, number] : undefined) };
    const holder = c.invisible ? null : this.jungleAssets!.add(placement);
    // Individual editor props belong directly to root so buildTagged can
    // attach their index before the asynchronous GLB children arrive.
    if (holder) this.root.add(holder);
    const contact=this.carlisleScenery.add(c);
    if(contact){this.root.add(contact);this.groundMeshes.push(contact);}
    if (dkind === "carvedlog" && c.solid !== false) {
      const box = new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
      box.applyMatrix4(jungleAssetMatrix(placement));
      this.walls.push(box);
    }
    if (dkind === "thornroots" && c.solid === true) {
      this.pitBoxes.push(new THREE.Box3(new THREE.Vector3(-0.47, 0, -0.47), new THREE.Vector3(0.47, 1, 0.47))
        .applyMatrix4(jungleAssetMatrix(placement)));
    }
  }

  /** Retain the authored collider; the generated cladding supplies its picture. */
  private hideJungleSupport(mesh: THREE.Mesh): void {
    mesh.visible = false;
    mesh.userData.editorGhost = true;
    mesh.userData.jungleSupport = true;
    mesh.userData.edgeGrinding = true;
  }

  private cladJunglePlatform(mesh: THREE.Mesh): void {
    this.hideJungleSupport(mesh);
    const { width, height, depth } = (mesh.geometry as THREE.BoxGeometry).parameters;
    const local = new THREE.Vector3(0,-height/2,0).applyEuler(mesh.rotation).add(mesh.position);
    const ramp = Math.abs(mesh.rotation.x) > .001;
    this.jungleAsset({t:"decor",dkind:"templeplatform",p:[local.x,local.y,local.z],
      s:ramp?[depth,height,width]:[width,height,depth],yaw:ramp?90:0,
      amp:ramp?THREE.MathUtils.radToDeg(mesh.rotation.x):0,solid:false,nm:mesh.name+" masonry"});
  }

  private cladJungleWall(x:number,y:number,z:number,w:number,h:number,d:number,facing=0):void {
    const alongZ=d>w,length=Math.max(w,d),thickness=Math.min(w,d);
    this.jungleAsset({t:"decor",dkind:"templewall",
      p:[x+(alongZ?-Math.sign(x)*.2:0),y,z+(alongZ?0:facing*.52)],s:[length,h,thickness],
      yaw:alongZ?(x<0?90:-90):facing>0?180:0,solid:false});
  }

  /** Build one decor component — the other half of noteDecor. */
  private decorProp(c: CustomComponent): void {
    // These older helpers draw directly in world space and predate authored
    // yaw. Apply the missing component transform to both loose editor meshes
    // and pending play batches, about the same base point the editor moves.
    const legacy = [
      "fern", "broadleaf", "flowers", "toadstool", "toadstools", "mossrock",
      "jungletree", "palm", "vines", "planter", "coastalhouse",
    ].includes(c.dkind ?? "");
    const yaw = legacy ? c.yaw ?? 0 : 0;
    const scale = c.dkind === "flowers" || c.dkind === "planter" ? c.w ?? 1 : 1;
    const dimensions = c.dkind === "coastalhouse" ? c.s ?? [11.5, 8, 39] : null;
    const scale3 = dimensions
      ? new THREE.Vector3(dimensions[0] / 11.5, dimensions[1] / 8, dimensions[2] / 39)
      : new THREE.Vector3(scale, scale, scale);
    if (yaw === 0 && scale3.equals(new THREE.Vector3(1, 1, 1))) return this.buildDecorProp(c);
    const firstChild = this.root.children.length;
    const firstLog = this.decorLog.length;
    const firstParts = new Map(
      [...this.decorParts].map(([key, batch]) => [key, batch.parts.length]),
    );
    this.buildDecorProp(dimensions ? { ...c, s: [11.5, 8, 39] } : c);
    const transform = new THREE.Matrix4()
      .makeTranslation(...c.p)
      .multiply(new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(yaw)))
      .multiply(new THREE.Matrix4().makeScale(scale3.x, scale3.y, scale3.z))
      .multiply(new THREE.Matrix4().makeTranslation(-c.p[0], -c.p[1], -c.p[2]));
    for (const child of this.root.children.slice(firstChild)) child.applyMatrix4(transform);
    for (const [key, batch] of this.decorParts)
      for (let index = firstParts.get(key) ?? 0; index < batch.parts.length; index++)
        // A multi-part prop can share its source matrix: never mutate it twice.
        batch.parts[index].m = transform.clone().multiply(batch.parts[index].m);
    if (this.decorLog.length === firstLog + 1) {
      if (c.yaw !== undefined) this.decorLog[firstLog].yaw = c.yaw;
      if (c.w !== undefined) this.decorLog[firstLog].w = c.w;
    }
  }

  private buildDecorProp(c: CustomComponent): void {
    if (c.dkind === 'greenecovent') {
      // Visual only, like the Jump lab's vents: no collision, pickup or force.
      this.noteDecor(c.dkind, ...c.p, { w: c.w, seed: c.seed });
      this.greenEcoVents.push({ position: [c.p[0], c.p[1], c.p[2]], scale: c.w ?? 1, seed: c.seed });
      return;
    }
    if (c.dkind === 'trashcan') {
      const can = new Trashcan(c.p, c.w ?? 1, c.yaw ?? 0, (cue, gain, rate) => sfx.play(cue, gain, rate, .025));
      this.root.add(can.root);
      this.trashcans.push(can);
      this.noteDecor(c.dkind, ...c.p, { w: c.w, yaw: c.yaw });
      if (!EDITOR_BUILD) void sfx.prepare(TRASHCAN_SOUNDS);
      return;
    }
    if(c.dkind==='waterparkportal') {
      this.noteDecor(c.dkind,...c.p,{w:c.w,rise:c.rise,bank:c.bank,yaw:c.yaw,s:c.s,seed:c.seed,color:c.color,castShadow:c.castShadow,solid:false,scenerySolid:false});
      this.root.add(createWaterparkPortal(c));return;
    }
    if(c.dkind==='braidedrope') {
      const size=c.s??[.24,.24,8];
      const length=THREE.MathUtils.clamp(size[2],.1,2000),width=THREE.MathUtils.clamp(size[0],.02,4);
      // BraidedRope renders at 90% of its nominal radius. Match the authored
      // envelope so its crest actually touches the board undersides.
      const rope=new BraidedRope(length,width/1.8,false);
      rope.update((d,out)=>out.set(0,0,length/2-d));
      rope.root.position.set(...c.p);rope.root.rotation.y=THREE.MathUtils.degToRad(c.yaw??0);
      rope.root.scale.y=THREE.MathUtils.clamp(size[1],.02,4)/width;
      rope.root.name=c.nm??'Static braided support rope';rope.root.userData.visualOnly=true;
      rope.root.userData.supportRope=true;rope.mesh.userData.visualOnly=true;rope.mesh.userData.edgeGrinding=false;
      this.root.add(rope.root);this.noteDecor('braidedrope',...c.p,{s:size,yaw:c.yaw});return;
    }
    if(isBlockworksSurface(c.dkind)){this.noteDecor(c.dkind,...c.p,{s:c.s,pts:c.pts,widths:c.widths,w:c.w,rise:c.rise,deck:c.deck});(this.blockworksSurfaces??=new BlockworksSurfaces(this.root,!EDITOR_BUILD)).decorate(c);return;}
    if(isBlockworksAsset(c.dkind)){this.noteDecor(c.dkind,...c.p,{s:c.s,w:c.w,rise:c.rise,yaw:c.yaw});(this.blockworksAssets??=new BlockworksAssetKit(this.root,!EDITOR_BUILD,this.standingWaterClock)).decorate(c);return;}
    if(BLOCKWORKS_MATTE_KINDS.includes(c.dkind as typeof BLOCKWORKS_MATTE_KINDS[number])){this.noteDecor(c.dkind!,...c.p,{s:c.s,yaw:c.yaw});(this.blockworksMattes??=new BlockworksMattes(this.root)).decorate(c);return;}
    if (isJungleAsset(c.dkind)) return this.jungleAsset(c);
    const [x, y, z] = c.p;
    const s = c.w ?? 1;
    switch (c.dkind) {
      case "junglecup": {
        this.noteDecor("junglecup",x,y,z,{s:c.s,w:c.w,yaw:c.yaw});
        const cup = createJungleCupTrophy();
        cup.position.set(x,y,z);
        cup.scale.set(...(c.s ?? [1,1,1])).multiplyScalar(s);
        cup.rotation.y = THREE.MathUtils.degToRad(c.yaw ?? 0);
        this.root.add(cup);
        return;
      }
      case "pine": return this.pine(x, y, z, s, c.yaw ?? 0);
      case "fanpalm":
      case "bananatree":
      case "seagrape":
      case "monstera":
      case "birdofparadise": {
        this.noteDecor(c.dkind,x,y,z,{w:s,yaw:c.yaw,amp:c.amp});
        this.tropicalPlants ??= new TropicalPlantKit(this.root);
        const plant=this.tropicalPlants.create(c.dkind);
        plant.position.set(x,y,z);
        plant.scale.setScalar(s);
        plant.rotation.set(0,THREE.MathUtils.degToRad(c.yaw??0),THREE.MathUtils.degToRad(c.amp??0));
        this.root.add(plant);
        return;
      }
      case "fern":
        return this.fern(x, y, z, s);
      case "broadleaf":
        return this.broadleaf(x, y, z, s);
      case "flowers":
        return this.flowers(x, y, z);
      case "toadstool":
        return this.toadstool(x, y, z, s);
      case "toadstools":
        return this.toadstools(x, y, z, s);
      case "mossrock":
        return this.rock(x, y, z, c.w ?? 1.6);
      case "jungletree":
        return this.jungleTree(x, y, z, c.rise ?? 9, c.amp ?? 0);
      case "palm":
        return this.palm(x, y, z, c.rise ?? 4.8, c.amp ?? 0.12);
      case "vines":
        return this.vines(x, y, z, c.rise ?? 4, Math.max(1, Math.round(c.n ?? 3)));
      case "planter":
        return this.planter(x, y, z);
      case "idol":
        return this.idol(x, y, z, s, THREE.MathUtils.degToRad(c.yaw ?? 0));
      case "ruinblock":
        return this.ruinBlock(
          x,
          y,
          z,
          c.s?.[0] ?? 2.4,
          c.s?.[1] ?? 1.6,
          c.s?.[2] ?? 2.4,
          THREE.MathUtils.degToRad(c.yaw ?? 0),
          c.color,
          c.tex,
        );
      case "log": {
        const half = (c.len ?? 13) / 2;
        return this.log(x - half, x + half, y, z, c.yaw ?? 0);
      }
      case "tree":
      case "plants":
      case "boulder":
      case "rocks":
      case "trunk":
      case "slab":
        return this.prop(c.dkind, c);
      case "block":
        return this.decorBlock(
          x,
          y,
          z,
          c.s?.[0] ?? 6,
          c.s?.[1] ?? 6,
          c.s?.[2] ?? 6,
          c.color ? new THREE.Color(c.color).getHex() : 0x6b5232,
          c.tex ?? "dirt",
          THREE.MathUtils.degToRad(c.yaw ?? 0),
        );
      case "coastalhouse":
        return this.coastalHouse(c);
      case "roadarrow":
        return this.coastalRoadArrow(c);
    }
  }

  // Tropical dressing is pure garnish: '?lite' (headless smoke) skips ALL of
  // it — software rendering can't afford the fill rate, and slow frames
  // desync the suite's wall-clock input scripting.
  private readonly liteDecor = window.location.search.includes("lite");

  // ---- DECOR BATCHING ------------------------------------------------------
  // A wall of jungle is hundreds of copies of a handful of shapes, and hundreds
  // of one-shape meshes is the most expensive thing a level can do — on a phone
  // the draw calls ARE the frame budget. So every scattered plant registers a
  // TRANSFORM here instead of a mesh, and each (shape, material) pair bakes
  // into one mesh when the section is done. The baked vertices land exactly
  // where the loose meshes would have, and nothing in the game ever looked up
  // a decor mesh, so this is invisible to everything but the profiler.
  //
  // OPT-IN, and per SECTION. One merged mesh spanning a whole level would have
  // a level-sized bounding sphere and never cull, so a course that plants
  // heavily flushes every stretch (see buildJungle's thicket), and a course
  // with a dozen palms leaves the flag off and keeps per-instance culling.
  private batchDecor = false;
  private decorParts = new Map<
    string,
    {
      mat: THREE.Material;
      captureScenery?: boolean;
      captureGroup?: number;
      solidSurface?: 'mesh'|'none';
      shadowOccluder?: PlanarShadowOccluder;
      parts: { geo: THREE.BufferGeometry; m: THREE.Matrix4; tint?: THREE.Color }[];
    }
  >();
  private putDecor(
    key: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    m: THREE.Matrix4,
    tint?: THREE.Color,
    captureScenery = false,
    captureGroup?: number,
    solidSurface?: 'mesh'|'none',
    shadowOccluder?: PlanarShadowOccluder,
  ): void {
    if(this.decorScenerySolid!==undefined)solidSurface=this.decorScenerySolid?'mesh':'none';
    solidSurface??=/block:|trunk|stone|rock|boulder|wall|beam|pillar|bark|sawn|kerb|curb|barrier|fence|scaffold|building|house|facade|column|pier|post|masonry|concrete|brick|roof|deck|step|plank|floor|bridge|bench|ledge|platform|pole/i.test(key)&&!/leaf|frond|crown|grass|fern|glow|shadow|foam/i.test(key)?'mesh':'none';
    if (!this.batchDecor) {
      // Unbatched (the editor's pickable-mesh mode): the shared geometry has
      // no room for this copy's tint, so give this one its own colour attribute
      // over a clone. One prop, one mesh — the cost is already being paid.
      let g = geo;
      if (tint) {
        g = geo.clone();
        const n = g.attributes.position.count;
        const col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          col[i * 3] = tint.r;
          col[i * 3 + 1] = tint.g;
          col[i * 3 + 2] = tint.b;
        }
        g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      }
      const mesh = new THREE.Mesh(g, mat);mesh.userData.solidSurface=solidSurface;
      m.decompose(mesh.position, mesh.quaternion, mesh.scale);
      shadowOccluder?.bind(mesh);
      this.root.add(mesh);
      if (captureGroup !== undefined) mesh.userData.captureGroup = captureGroup;
      if (captureScenery) this.capturedSceneryMeshes.push(mesh);
      return;
    }
    if (captureScenery) key += ` scenery${captureGroup === undefined ? "" : ` ${captureGroup}`}`;
    key+=` physical:${solidSurface}`;
    let b = this.decorParts.get(key);
    if (!b) {
      b = { mat, parts: [], captureScenery, captureGroup, solidSurface };
      this.decorParts.set(key, b);
    }
    if (shadowOccluder) b.shadowOccluder = shadowOccluder;
    b.parts.push({ geo, m, tint });
  }
  /** Bake everything scattered since the last call into one mesh per shape. */
  private bakeDecor(): void {
    for (const [key, b] of this.decorParts) {
      if (b.parts.length === 0) continue;
      const mesh = new THREE.Mesh(Level.mergeGeos(b.parts), b.mat);mesh.userData.solidSurface=b.solidSurface;
      if(b.mat.userData.authoredFog!==undefined)mesh.userData.authoredFog=b.mat.userData.authoredFog;
      b.shadowOccluder?.bind(mesh);
      const label=key.replace(/ physical:(mesh|none)$/, "");
      mesh.name = b.captureGroup === undefined ? label : label.replace(/ \d+$/, "");
      if (b.captureGroup !== undefined) mesh.userData.captureGroup = b.captureGroup;
      this.root.add(mesh);
      if (b.captureScenery) this.capturedSceneryMeshes.push(mesh);
    }
    this.decorParts.clear();
  }
  /** The transform a loose decor mesh would have had (three's XYZ euler). */
  private static trs(
    px: number,
    py: number,
    pz: number,
    ry = 0,
    s = 1,
    rz = 0,
    sy = s,
    sz = s,
  ): THREE.Matrix4 {
    return new THREE.Matrix4().compose(
      new THREE.Vector3(px, py, pz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)),
      new THREE.Vector3(s, sy, sz),
    );
  }

  private pineGeometry: { trunk: THREE.BufferGeometry; crown: THREE.BufferGeometry } | null = null;
  private pine(x: number, y: number, z: number, scale = 1, yaw = 0): void {
    // Retain the procedural owner even in lite captures. Full precision keeps
    // these native roadside placements on their authored rock ledges.
    if (!this.builtFromData && !this.decorQuiet)
      this.decorLog.push({ t: "decor", dkind: "pine", p: [x, y, z], w: scale, yaw });
    const geometry = this.pineGeometry ??= {
      trunk: new THREE.CylinderGeometry(0.22, 0.32, 2.6, 5),
      crown: new THREE.ConeGeometry(1.7, 3.8, 6),
    };
    const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(yaw));
    const matrix = (height: number, width: number): THREE.Matrix4 => new THREE.Matrix4().compose(
      new THREE.Vector3(x, y + height * scale, z), rotation, new THREE.Vector3(scale * width, scale, scale * width));
    this.putDecor("pine trunk", geometry.trunk, this.decorMat("pine trunk", 0x6b4a2e), matrix(1.3, 1));
    for (let tier = 0; tier < 2; tier++)
      this.putDecor("pine crown", geometry.crown, this.decorMat("pine crown", 0x2e6b34), matrix(2.6 + tier * 2.1, 1 - tier * .28));
  }

  // Jak-era palm: bowed trunk, merged frond crown, coconut cluster — three
  // meshes on shared geometry. h scales the whole tree; lean > 0 tips the
  // top toward -x (the trunk's baked bow runs +x, so leans read as S-curves).
  private static palmTrunkGeo: THREE.BufferGeometry | null = null;
  private static palmCrownGeo: THREE.BufferGeometry | null = null;
  private static coconutGeo: THREE.BufferGeometry | null = null;
  private palm(x: number, y: number, z: number, h = 4.8, lean = 0.12): void {
    this.noteDecor("palm", x, y, z, { rise: h, amp: lean });
    if (!Level.palmTrunkGeo) {
      const g = new THREE.CylinderGeometry(0.13, 0.3, 4.8, 7, 6);
      g.translate(0, 2.4, 0);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const t = p.getY(i) / 4.8;
        p.setX(i, p.getX(i) + 0.85 * t * t); // bow toward +x
      }
      Level.palmTrunkGeo = g;
    }
    if (!Level.palmCrownGeo)
      Level.palmCrownGeo = Level.fanGeo(
        Level.bladeGeo(2.7, 0.62, 0.72),
        8,
        0.08,
      );
    if (!Level.coconutGeo) {
      const nut = new THREE.SphereGeometry(0.17, 7, 5);
      Level.coconutGeo = Level.mergeGeos([
        { geo: nut, m: new THREE.Matrix4().makeTranslation(0.17, 0, 0.03) },
        { geo: nut, m: new THREE.Matrix4().makeTranslation(-0.1, 0.05, 0.15) },
        {
          geo: nut,
          m: new THREE.Matrix4().makeTranslation(-0.06, -0.03, -0.15),
        },
      ]);
      nut.dispose();
    }
    const g = new THREE.Group();
    g.add(
      new THREE.Mesh(
        Level.palmTrunkGeo,
        this.baseMat("palmTrunk", 0xb08556, "wood", 1, 3),
      ),
    );
    g.children[0].userData.solidSurface='mesh';
    const two = Math.abs(Math.round(x + z)) % 2 === 0;
    const crown = new THREE.Mesh(
      Level.palmCrownGeo,
      this.decorMat(
        two ? "frondA" : "frondB",
        two ? 0x3fa04a : 0x5cae3c,
        "leaf",
        true,
      ),
    );
    crown.position.set(0.85, 4.72, 0);
    crown.rotation.y = x * 1.7 + z * 0.4; // deterministic twist per tree
    crown.userData.solidSurface='none';crown.visible=!this.liteDecor;g.add(crown);
    const nuts = new THREE.Mesh(
      Level.coconutGeo,
      this.decorMat("coconut", 0x7a5a34),
    );
    nuts.position.set(0.85, 4.45, 0);
    nuts.userData.solidSurface='none';nuts.visible=!this.liteDecor;g.add(nuts);
    g.scale.setScalar(h / 4.8);
    g.position.set(x, y, z);
    g.rotation.z = lean;
    this.root.add(g);
  }

  // Fern tuft: six arcing blades in one buffer.
  private static fernGeoCache: THREE.BufferGeometry | null = null;
  private fern(x: number, y: number, z: number, s = 1): void {
    this.noteDecor("fern", x, y, z, { w: s });
    if (this.liteDecor) return;
    if (!Level.fernGeoCache)
      Level.fernGeoCache = Level.fanGeo(
        Level.bladeGeo(1.15, 0.3, 0.95),
        6,
        0.7,
      );
    this.putDecor(
      "fern",
      Level.fernGeoCache,
      this.decorMat("fern", 0x4a9a40, "leaf", true),
      Level.trs(x, y + 0.02, z, x * 2.1 + z * 0.6, s),
    );
  }

  // Broadleaf plant: five wide paddles. Key/color per role (jungle, succulent).
  private static leafGeoCache: THREE.BufferGeometry | null = null;
  private broadleaf(
    x: number,
    y: number,
    z: number,
    s = 1,
    key = "leafy",
    color = 0x3e8e46,
  ): void {
    this.noteDecor("broadleaf", x, y, z, { w: s });
    if (this.liteDecor) return;
    if (!Level.leafGeoCache)
      Level.leafGeoCache = Level.fanGeo(Level.bladeGeo(1.5, 0.95, 0.5), 5, 0.5);
    this.putDecor(
      key,
      Level.leafGeoCache,
      this.decorMat(key, color, "leaf", true),
      Level.trs(x, y + 0.02, z, x * 1.9 + z * 0.8, s),
    );
  }

  // Flower dots: a bright six-berry cluster, one buffer, coral/orange/pink.
  private static flowerGeoCache: THREE.BufferGeometry | null = null;
  private flowers(x: number, y: number, z: number): void {
    this.noteDecor("flowers", x, y, z);
    if (this.liteDecor) return;
    if (!Level.flowerGeoCache) {
      const bud = new THREE.SphereGeometry(0.09, 6, 5);
      const parts: { geo: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        parts.push({
          geo: bud,
          m: new THREE.Matrix4().makeTranslation(
            Math.cos(a) * (0.12 + (i % 3) * 0.09),
            0.1 + (i % 3) * 0.09,
            Math.sin(a) * (0.12 + (i % 2) * 0.11),
          ),
        });
      }
      Level.flowerGeoCache = Level.mergeGeos(parts);
      bud.dispose();
    }
    const keys = [
      ["bloomA", 0xff5a48],
      ["bloomB", 0xff9a2e],
      ["bloomC", 0xf84a8e],
    ] as const;
    const [key, color] = keys[Math.abs(Math.round(x * 3 + z * 5)) % 3];
    this.putDecor(
      key,
      Level.flowerGeoCache!,
      this.decorMat(key, color),
      Level.trs(x, y, z),
    );
  }

  // Deck planter: terracotta pot with a fern spilling out.
  private static potGeo: THREE.CylinderGeometry | null = null;
  private planter(x: number, y: number, z: number): void {
    this.noteDecor("planter", x, y, z);
    this.decorQuiet = true; // the fern spilling out is part of the pot
    if (!Level.potGeo)
      Level.potGeo = new THREE.CylinderGeometry(0.52, 0.38, 0.6, 9);
    const pot = new THREE.Mesh(Level.potGeo, this.decorMat("pot", 0xc86a42));
    pot.position.set(x, y + 0.3, z);pot.userData.solidSurface=this.decorScenerySolid===false?'none':'mesh';
    this.root.add(pot);
    this.fern(x, y + 0.55, z, 0.9);
    this.decorQuiet = false;
  }

  // Rounded mossy boulder: squashed sphere, soft shading. Visual only.
  private static rockGeo: THREE.SphereGeometry | null = null;
  private rock(x: number, y: number, z: number, s = 1.6): void {
    this.noteDecor("mossrock", x, y, z, { w: s });
    if (!Level.rockGeo) Level.rockGeo = new THREE.SphereGeometry(1, 10, 8);
    this.putDecor(
      "mossRock",
      Level.rockGeo,
      this.decorMat("mossRock", 0xa8b090, "moss"),
      // deterministic tumble, then squashed on two axes
      Level.trs(x, y + s * 0.4, z, x * 1.3 + z * 0.7, s, 0, s * 0.6, s * 0.82),
    );
  }

  // ------------------------------------------------------ jungle dressing --
  // The pieces the corridor jungle needs that the tropical set didn't have:
  // spotted toadstools, canopy trees with vines, carved idols and mossy ruin
  // masonry. Same rules as the rest of the decor — geometry cached on the
  // class, materials shared through decorMat, added to root only, so none of
  // it can touch physics or a floorY probe. '?lite' skips the lot.

  // Spotted toadstool: cream stem, domed red cap, white blobs sunk into it.
  // The single most recognisable thing in the reference art, so it gets its
  // own cluster helper below rather than being sprinkled one at a time.
  private static toadStemGeo: THREE.BufferGeometry | null = null;
  private static toadCapGeo: THREE.BufferGeometry | null = null;
  private static toadSpotGeo: THREE.BufferGeometry | null = null;
  private toadstool(x: number, y: number, z: number, s = 1): void {
    this.noteDecor("toadstool", x, y, z, { w: s });
    if (this.liteDecor) return;
    if (!Level.toadStemGeo) {
      const g = new THREE.CylinderGeometry(0.13, 0.19, 0.62, 7);
      g.translate(0, 0.31, 0);
      Level.toadStemGeo = g;
      // cap: a squashed hemisphere with a slight lip, flat underneath
      const cap = new THREE.SphereGeometry(0.46, 10, 6, 0, Math.PI * 2, 0, 1.35);
      cap.scale(1, 0.72, 1);
      cap.translate(0, 0.6, 0);
      Level.toadCapGeo = cap;
      // spots ride ON the dome, so each one is placed by spherical angle
      // 4x3, not 6x5. This is an eight-centimetre dot on a mushroom cap seen
      // from five metres, and at 6x5 the seven of them were forty-eight
      // triangles each — a hundred and thirty THOUSAND triangles of mushroom
      // spot across the jungle, more than every tree in the level put
      // together. At 4x3 they are indistinguishable and cost a twentieth.
      const dot = new THREE.SphereGeometry(0.085, 4, 3);
      const parts: { geo: THREE.BufferGeometry; m: THREE.Matrix4 }[] = [];
      for (let i = 0; i < 7; i++) {
        const th = (i / 7) * Math.PI * 2 + 0.6;
        const ph = 0.35 + (i % 3) * 0.33; // ring them down the dome
        const r = 0.44;
        parts.push({
          geo: dot,
          m: new THREE.Matrix4()
            .makeTranslation(
              Math.sin(ph) * Math.cos(th) * r,
              0.6 + Math.cos(ph) * r * 0.72,
              Math.sin(ph) * Math.sin(th) * r,
            )
            .scale(new THREE.Vector3(1, 0.6, 1)),
        });
      }
      Level.toadSpotGeo = Level.mergeGeos(parts);
      dot.dispose();
    }
    // stem, cap and spots share one transform, so they go in as three parts
    const t = Level.trs(x, y, z, x * 2.7 + z * 1.3, s);
    this.putDecor("toadStem", Level.toadStemGeo!, this.decorMat("toadStem", 0xf0e4c8), t);
    this.putDecor("toadCap", Level.toadCapGeo!, this.decorMat("toadCap", 0xd2402f), t);
    this.putDecor("toadSpot", Level.toadSpotGeo!, this.decorMat("toadSpot", 0xfff4e2), t);
  }

  // Toadstools grow in families in the reference, never alone: one big cap
  // with two or three smaller ones leaning around its foot.
  private toadstools(x: number, y: number, z: number, s = 1): void {
    this.noteDecor("toadstools", x, y, z, { w: s });
    if (this.liteDecor) return;
    this.decorQuiet = true; // the family is one component, not four
    this.toadstool(x, y, z, s);
    const n = 2 + (Math.abs(Math.round(x * 3 + z)) % 2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + x * 0.7;
      const r = 0.55 * s + (i % 2) * 0.3 * s;
      this.toadstool(
        x + Math.cos(a) * r,
        y,
        z + Math.sin(a) * r,
        s * (0.42 + (i % 3) * 0.13),
      );
    }
    this.decorQuiet = false;
  }

  // Canopy tree: straight dark trunk with a buttressed foot and a broad
  // drooping crown, sized to close the corridor overhead. Nothing like the
  // beach palm — this is the wall-of-jungle tree.
  private static jTrunkGeo: THREE.BufferGeometry | null = null;
  private static jCrownGeo: THREE.BufferGeometry | null = null;
  private jungleTree(x: number, y: number, z: number, h = 9, lean = 0): void {
    this.noteDecor("jungletree", x, y, z, { rise: h, amp: lean });
    if (!Level.jTrunkGeo) {
      // taper hard at the base so it reads as a buttress root flare
      const g = new THREE.CylinderGeometry(0.34, 0.95, 9, 8, 5);
      g.translate(0, 4.5, 0);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const t = p.getY(i) / 9;
        // a lazy S so a stand of them never looks like a row of posts
        p.setX(i, p.getX(i) + Math.sin(t * 2.3) * 0.5 * t);
      }
      g.computeVertexNormals();
      Level.jTrunkGeo = g;
    }
    if (!Level.jCrownGeo) {
      // two stacked fans of long drooping paddles = a closed canopy blob
      const lower = Level.fanGeo(Level.bladeGeo(3.4, 1.5, 1.15), 9, 0.34);
      const upper = Level.fanGeo(Level.bladeGeo(2.5, 1.2, 0.9), 7, 0.62);
      Level.jCrownGeo = Level.mergeGeos([
        { geo: lower, m: new THREE.Matrix4() },
        { geo: upper, m: new THREE.Matrix4().makeTranslation(0, 0.85, 0) },
      ]);
      lower.dispose();
      upper.dispose();
    }
    // the tree's own frame: h/9 tall, leaning by `lean`
    const g = Level.trs(x, y, z, 0, h / 9, lean);
    this.putDecor(
      "jTrunk",
      Level.jTrunkGeo!,
      this.baseMat("jTrunk", 0x6b4a2f, "wood", 1, 4),
      g,
    );
    this.putDecor(
      "jCanopy",
      Level.jCrownGeo!,
      this.decorMat("jCanopy", 0x2f7a38, "leaf", true),
      // crown sits at the top of the trunk, twisted so no two stands match
      g.clone().multiply(Level.trs(0, 8.6, 0, x * 1.3 + z * 0.9)),
    );
  }

  // Hanging vines: a few tapered strands dropping out of the canopy. Read as
  // depth cues across the top of frame in an enclosed corridor.
  private static vineGeo: THREE.BufferGeometry | null = null;
  private vines(x: number, y: number, z: number, drop = 4, n = 3): void {
    this.noteDecor("vines", x, y, z, { rise: drop, n });
    if (this.liteDecor) return;
    if (!Level.vineGeo) {
      const g = new THREE.CylinderGeometry(0.045, 0.09, 1, 5);
      g.translate(0, -0.5, 0); // hangs DOWN from its anchor
      Level.vineGeo = g;
    }
    const mat = this.decorMat("vine", 0x3d7a33);
    for (let i = 0; i < n; i++) {
      const a = x * 1.7 + z * 0.9 + i * 2.1;
      const len = drop * (0.6 + ((i * 37) % 40) / 100);
      this.putDecor(
        "vine",
        Level.vineGeo,
        mat,
        // a lazy sway, baked
        Level.trs(
          x + Math.cos(a) * 0.7,
          y,
          z + Math.sin(a) * 0.7,
          0,
          1,
          Math.sin(a) * 0.1,
          len,
          1,
        ),
      );
    }
  }

  // Carved idol: the stacked tiki head from the reference. Stone blocks with
  // sunken eyes and a mouth slot — dark recesses do all the work at this
  // poly count. Solid: it blocks, so it can frame a doorway.
  private idol(x: number, y: number, z: number, s = 1, yaw = 0): void {
    this.noteDecor("idol", x, y, z, { w: s, yaw: THREE.MathUtils.radToDeg(yaw) });
    const stone = this.baseMat("idolStone", 0x9aa093, "stone", 1, 1);
    const dark = this.decorMat("idolCut", 0x2b2f2c);
    const g = new THREE.Group();
    const box = (
      w: number,
      hh: number,
      d: number,
      px: number,
      py: number,
      pz: number,
      mat: THREE.Material,
    ): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat);
      m.position.set(px, py, pz);
      g.add(m);
    };
    box(2.2, 0.5, 1.9, 0, 0.25, 0, stone); // plinth
    box(1.8, 2.0, 1.6, 0, 1.5, 0, stone); // head
    box(2.05, 0.34, 1.75, 0, 2.05, 0, stone); // brow ridge
    box(0.42, 0.3, 0.2, -0.42, 1.72, 0.82, dark); // eyes
    box(0.42, 0.3, 0.2, 0.42, 1.72, 0.82, dark);
    box(1.15, 0.34, 0.2, 0, 1.0, 0.82, dark); // mouth slot
    box(0.3, 0.9, 0.5, -0.98, 1.45, 0, stone); // ears
    box(0.3, 0.9, 0.5, 0.98, 1.45, 0, stone);
    g.scale.setScalar(s);
    g.rotation.y = yaw;
    g.position.set(x, y, z);
    this.root.add(g);
    this.walls.push(
      new THREE.Box3().setFromCenterAndSize(
        new THREE.Vector3(x, y + 1.3 * s, z),
        new THREE.Vector3(2.2 * s, 2.6 * s, 1.9 * s),
      ),
    );
  }

  // Mossy ruin block: masonry the temple is dressed with. Visual only by
  // default — the climb's collision comes from real slabs underneath, so a
  // decorative block can overhang without becoming a snag.
  private ruinBlock(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    color?: string,
    tex = 'stone',
  ): void {
    this.noteDecor("ruinblock", x, y, z, {
      s: [w, h, d],
      yaw: THREE.MathUtils.radToDeg(yaw),
      ...(color?{color}:{}),
      ...(tex!=='stone'?{tex}:{}),
    });
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      this.baseMat(`ruin:${color??'default'}:${tex}`, color?new THREE.Color(color).getHex():0x8f9488, tex, Math.max(1, w / 3), Math.max(1, h / 3)),
    );
    m.position.set(x, y + h / 2, z);
    m.rotation.y = yaw;
    this.root.add(m);
    // SOLID. Masonry you can see at knee height is masonry you can stand on —
    // these used to be scenery-only, so a hop onto a toppled course floated
    // straight through to the floor. Walkable top for the ground ray, a wall
    // box for pushes and ledge grabs. (The yawed AABB runs a little proud at
    // the corners; at these sizes and small yaws that reads as forgiveness.)
    m.updateWorldMatrix(true, false);
    m.userData.decorComponent = true;
    this.groundMeshes.push(m);
    this.walls.push(new THREE.Box3().setFromObject(m));
    // a moss cap on top: the reference's ruins are all green-shouldered
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.98, 0.12, d * 0.98),
      this.decorMat("ruinMoss", 0x4e7a3e, "moss"),
    );
    cap.position.set(x, y + h + 0.05, z);
    cap.rotation.y = yaw;
    this.root.add(cap);
  }

  // Rolling stone hazard patrolling the course between z0 (near) and z1 (far).
  private stone(
    x: number,
    y: number,
    z0: number,
    z1: number,
    speed: number,
    r = 0.9,
  ): void {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(r, 10, 8),
      this.hazardFrameMat("rock", 0xa08a70, "dirt", 2, 2),
    );
    mesh.position.set(x, this.floorY(x, (z0 + z1) / 2, y) + r, (z0 + z1) / 2);
    mesh.userData.authoredFloorY = mesh.position.y - r;
    this.root.add(mesh);
    this.stones.push({
      mesh,
      box: new THREE.Box3(),
      x,
      z0: Math.max(z0, z1),
      z1: Math.min(z0, z1),
      dir: 1,
      speed,
      r,
      axis: "z",
    });
  }

  private stoneX(
    x0: number,
    x1: number,
    y: number,
    z: number,
    speed: number,
    r = 0.9,
  ): void {
    const centerX = (x0 + x1) / 2;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(r, 10, 8),
      this.hazardFrameMat("rock", 0xa08a70, "dirt", 2, 2),
    );
    mesh.position.set(centerX, this.floorY(centerX, z, y) + r, z);
    mesh.userData.authoredFloorY = mesh.position.y - r;
    this.root.add(mesh);
    this.stones.push({
      mesh,
      box: new THREE.Box3(),
      x: centerX,
      z0: z,
      z1: z,
      dir: 1,
      speed,
      r,
      axis: "x",
      x0: Math.max(x0, x1),
      x1: Math.min(x0, x1),
      z,
    });
  }

  // Flat deck. z0 is the near (higher z) edge, z1 the far edge, topY the
  // surface height the player rides on. cx offsets the deck laterally.
  private slab(
    name: string,
    z0: number,
    z1: number,
    topY: number,
    width: number,
    mat: THREE.Material,
    grindEdges = true,
    cx = 0,
    tex = "checker",
  ): THREE.Mesh {
    const depth = Math.abs(z1 - z0);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, 1, depth),
      this.patterned(mat, width, depth, tex),
    );
    mesh.position.set(cx, topY - 0.5, (z0 + z1) / 2);
    mesh.name = name;
    mesh.userData.edgeGrinding = grindEdges;
    this.root.add(mesh);
    this.groundMeshes.push(mesh);
    // Deck edges are solid + ledge-grabbable: the collider is the slab's own
    // volume (top tucked 0.2 under the walk surface so standing never shoves),
    // so an undershot gap jump bonks the face and the hands can catch the lip
    // instead of clipping through the 1u-thin edge into the pit.
    this.walls.push(
      new THREE.Box3(
        new THREE.Vector3(cx - width / 2, topY - 1, Math.min(z0, z1)),
        new THREE.Vector3(cx + width / 2, topY - 0.2, Math.max(z0, z1)),
      ),
    );
    if (this.jungleAtmosphere && !this.builtFromData) this.cladJunglePlatform(mesh);
    else this.curbs(z0, z1, topY, width, cx);
    if (grindEdges) this.edgeRails(z0, topY, z1, topY, width, cx);
    return mesh;
  }

  // The curb lines themselves are grindable: invisible rails along both deck
  // edges, THPS ledge-style.
  private edgeRails(
    z0: number,
    y0: number,
    z1: number,
    y1: number,
    width: number,
    cx = 0,
  ): void {
    for (const side of [-1, 1]) {
      const x = cx + side * (width / 2 - 0.15);
      const rail = new Rail(
        [
          new THREE.Vector3(x, y0 + 0.05, z0),
          new THREE.Vector3(x, y1 + 0.05, z1),
        ],
        false,
      );
      rail.object.userData.automaticCurb = true;
      this.rails.push(rail);
    }
  }

  // Sloped deck between two top-surface edge lines (z0,y0) -> (z1,y1).
  private ramp(
    name: string,
    z0: number,
    y0: number,
    z1: number,
    y1: number,
    width: number,
    mat: THREE.Material,
    cx = 0,
    tex = "stone",
  ): void {
    const dy = y1 - y0;
    const dz = z1 - z0;
    const len = Math.hypot(dy, dz);
    const dyn = dy / len;
    const dzn = dz / len;
    // Box local +Z under rotation.x = a maps to (0, -sin a, cos a). The course
    // runs toward -Z, so align local +Z with the *reverse* travel direction.
    const alpha = Math.atan2(dyn, -dzn);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, 1, len),
      this.patterned(mat, width, len, tex),
    );
    mesh.rotation.x = alpha;
    const normal = new THREE.Vector3(0, -dzn, dyn);
    mesh.position
      .set(cx, (y0 + y1) / 2, (z0 + z1) / 2)
      .addScaledVector(normal, -0.5);
    mesh.name = name;
    // An authored ramp is a KICKER, never a transition, however steep it is.
    // Without this the angle test alone decides, so anything past steepStand
    // (40.5 degrees) got the halfpipe treatment: the board popped out and
    // pipeCarve + pipePumpGain handed back the entire climb, so a 62-degree
    // ramp cost nothing to go up. Transitions are authored deliberately, as
    // vertramp components or the analytic Halfpipe — not by a slope being steep.
    mesh.userData.vert = false;
    mesh.userData.nativeRampDeck = true;
    this.root.add(mesh);
    this.groundMeshes.push(mesh);
    if (this.jungleAtmosphere && !this.builtFromData) this.cladJunglePlatform(mesh);
  }

  // Solid barrier: visual box + collider. Bump = full stop, never breaks.
  // visH: the VISIBLE wall height — the collider always stands the full h.
  // Spawn-side back walls use a low visH curb so the trailing camera sees
  // over them instead of eating a face full of bricks.
  private wall(
    cx: number,
    cz: number,
    w: number,
    d: number,
    baseY: number,
    h = 5,
    visH = h,
    jungleFacing = 0,
  ): void {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, visH, d),
      this.baseMat("wall", this.wallTint, "stone", 3, 1),
    );
    mesh.userData.wallSpec = { w, d, h, visH }; // capture: position is read live off the mesh
    mesh.position.set(cx, baseY + visH / 2, cz);
    this.root.add(mesh);
    this.obstacleEdgeMeshes.push(mesh);
    this.walls.push(
      new THREE.Box3().setFromCenterAndSize(
        new THREE.Vector3(cx, baseY + h / 2, cz),
        new THREE.Vector3(w, h, d),
      ),
    );
    this.worldWallSources.set(this.walls[this.walls.length-1],mesh);
    if (this.jungleAtmosphere && !this.builtFromData) {
      this.hideJungleSupport(mesh);
      this.cladJungleWall(cx, baseY, cz, w, visH, d, jungleFacing);
    }
  }

  // Solid raised platform: walkable top, solid sides (jump up onto it).
  private stepBlock(
    x: number,
    z: number,
    w: number,
    d: number,
    baseY: number,
    topY: number,
  ): void {
    const h = topY - baseY;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      this.baseMat("step", this.blockTint, "stone", 2, 2),
    );
    mesh.position.set(x, baseY + h / 2, z);
    mesh.name = "step block";
    this.root.add(mesh);
    this.groundMeshes.push(mesh);
    if (this.jungleAtmosphere && !this.builtFromData) this.cladJunglePlatform(mesh);
    // Side collider stops a hair below the top so standing on it doesn't shove.
    this.walls.push(
      new THREE.Box3(
        new THREE.Vector3(x - w / 2, baseY - 1, z - d / 2),
        new THREE.Vector3(x + w / 2, topY - 0.2, z + d / 2),
      ),
    );
  }

  // Painted edge strips so deck borders read at speed. Visual only — the
  // per-level accent tint (THPS painted-curb energy) is set by each builder.
  private curbs(
    z0: number,
    z1: number,
    topY: number,
    width: number,
    cx = 0,
  ): void {
    const mat = this.baseMat("curb", this.curbTint);
    const depth = Math.abs(z1 - z0);
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.22, depth),
        mat,
      );
      curb.position.set(
        cx + side * (width / 2 - 0.2),
        topY + 0.11,
        (z0 + z1) / 2,
      );
      this.root.add(curb);
    }
  }

  private crate(
    x: number,
    deckY: number,
    z: number,
    kind?:
      | "nitro"
      | "bouncy"
      | "metalbounce"
      | "metal"
      | "tnt"
      | "life"
      | "multihit"
      | "empty"
      | "bang"
      | "nitrobang",
    opts?: { outline?: boolean; groupIds?: number[]; noAuto?: boolean; concealed?: boolean; currentLayout?: boolean; strapped?: boolean },
  ): void {
    const concealed = kind === "nitro" && opts?.concealed === true;
    const size = CRATE_SIZE;
    // ARROW CRATES get a per-face material list: the arrow reads on the four
    // SIDES and the lid/floor stay blank. An arrow drawn on the top face is
    // pointing at the player who is already standing on it, and the one on the
    // bottom is never seen at all. BoxGeometry group order is +X, -X, +Y, -Y,
    // +Z, -Z, so indices 2 and 3 are the two that lose it.
    const art = !concealed ? createCrateArt((kind ?? 'wood') as CrateArtKind, size) : undefined;
    let mat: THREE.Material | THREE.Material[];
    if (concealed) {
      mat = new THREE.MeshBasicMaterial({ color: 0xd79a42, wireframe: true });
    } else if (kind === "bouncy" || kind === "metalbounce") {
      const wood = kind === "bouncy";
      const side = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: wood ? this.arrowTexture() : this.metalArrowTexture(),
      });
      const lid = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: wood ? this.woodPlainTexture() : this.metalPlainTexture(),
      });
      mat = [side, side, lid, lid, side, side];
    } else if (kind === "metal") {
      // Blank metal: the arrow crate's lid on every face, no marking. It is a
      // slab, and its whole job is to be unbreakable and heavy.
      mat = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: this.metalPlainTexture(),
      });
    } else if (kind === "nitro") {
      mat = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        emissive: 0x0c3a16,
        map: this.nitroTexture(),
      });
    } else if (kind === "tnt") {
      mat = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: this.tntTexture("TNT"),
      });
    } else if (kind === "life") {
      mat = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: this.lifeTexture(),
      });
    } else if (kind === "bang") {
      mat = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: this.bangTexture(),
      });
    } else if (kind === "nitrobang") {
      mat = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        emissive: 0x0c3a16,
        map: this.nitroBangTexture(),
      });
    } else {
      mat = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        map: this.plainTexture(),
      });
    }
    // Seat the box: on top of an existing crate at this spot (stacks), else
    // on the actual terrain (wavy jungle floors), else at the given height.
    let base = deckY;
    let onStack = false;
    let stackGround: number | undefined; // column floor, inherited from below
    const columnReach = (opts?.currentLayout ? CRATE_SIZE : LEGACY_CRATE_SIZE) * .625;
    for (const other of this.crates) {
      if (other.cargo) continue;
      const p = other.mesh.position;
      if (Math.abs(p.x - x) < columnReach && Math.abs(p.z - z) < columnReach) {
        const top = other.box.max.y - (other.mesh.userData.crateLayoutRevision === 1 ? 0 : CRATE_SIZE - LEGACY_CRATE_SIZE);
        if (Math.abs(deckY - top) < 0.9) {
          base = top;
          onStack = true;
          stackGround = other.mesh.userData.groundBaseY as number | undefined;
        }
      }
    }
    let groundBase = base;
    if (!onStack) {
      if (this.builtFromData) {
        // captured/edited level: rest on the surface beneath (see crateRestSurface)
        const surf = this.crateRestSurface(x, z, deckY);
        base = surf !== null ? surf : deckY;
      } else {
        base = this.floorY(x, z, deckY);
      }
      groundBase = base;
    } else {
      // Stacked: remember the FLOOR under the column too, so that if everything
      // below is smashed this crate knows where it is finally going to land.
      // INHERIT it from the crate underneath rather than probing again from
      // this crate's own stacked height — that probe cannot succeed. floorY
      // only accepts a hit within 1.1 of the height you hand it and
      // crateRestSurface only accepts one at or above deckY - 0.6, so from the
      // third box of a column (or the second, in a captured level) the real
      // deck is out of band and both just hand the height straight back.
      // groundBaseY then equalled the crate's own base, settleCrates read
      // "already seated", and the box hung in the air when its support was
      // smashed — the exact stack-is-scenery read settleCrates exists to fix.
      // The crate below has already resolved the floor once; take its answer.
      groundBase =
        stackGround ??
        (this.builtFromData
          ? (this.crateRestSurface(x, z, deckY) ?? deckY)
          : this.floorY(x, z, deckY));
    }
    // Buried pressure hazards must never be repaired onto the surface or stacked.
    if (concealed) base = groundBase = deckY;
    // Item boxes hover clear of steep road faces and are collected on contact.
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mat);
    if (art) {
      for (const material of Array.isArray(mat) ? mat : [mat]) material.visible = false;
      mesh.add(art.root); art.seed = Math.abs(x * .37 + z * .19) % 2.7;
    }
    mesh.position.set(x, base + size / 2, z);
    mesh.userData.crateLayoutRevision = opts?.currentLayout ? 1 : 0;
    mesh.userData.baseY = mesh.position.y;
    mesh.userData.groundBaseY = groundBase; // the floor of this crate's column
    // NO PER-CRATE YAW. Plain boxes used to be turned 0.15 rad for a
    // hand-placed look, which is fine for one on its own and wrong the moment
    // there are two: a row came out visibly crooked, and a grid of them read
    // as a pile of jumbled boxes rather than a stack. Crates share the world
    // axes now, so any arrangement lines up with itself.
    this.root.add(mesh);
    const box = new THREE.Box3().setFromCenterAndSize(
      mesh.position.clone(),
      new THREE.Vector3(size, size, size),
    );
    const entry: Crate = {
      mesh,
      art,
      box,
      alive: true,
      empty: kind === "empty",
      nitro: kind === "nitro",
      concealed: concealed || undefined,
      bouncy: kind === "bouncy",
      metalBounce: kind === "metalbounce",
      metal: kind === "metal",
      tnt: kind === "tnt",
      life: kind === "life",
      multiHit: kind === "multihit",
      hitsRemaining: kind === "multihit" ? 5 : undefined,
      bang: kind === "bang",
      nitroBang: kind === "nitrobang",
      groupIds: opts?.groupIds,
    };
    if (opts?.strapped) {
      entry.strapped = entry.metal = true;
      mesh.add(crateStraps(size));
      this.strappedCrates.push(entry);
    }
    mesh.visible = !concealed || EDITOR_BUILD;
    // OUTLINE state: keep the true face stashed and show a pass-through ghost
    // shell. A grouped '!' switch swaps the real thing in; resets re-ghost it.
    if (opts?.outline) {
      entry.wasOutline = true;
      entry.pending = true;
      entry.realMat = mesh.material;
      entry.ghostMat = new THREE.MeshBasicMaterial({
        color: 0xe8d9a8,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });
      (mesh as THREE.Mesh).material = entry.ghostMat;
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(mesh.geometry as THREE.BufferGeometry),
        new THREE.LineBasicMaterial({ color: 0xf2e2b0 }),
      );
      mesh.add(edges);
      entry.ghostEdges = edges;
      this.syncCrateArt(entry);
    }
    this.crates.push(entry);
    this.cartonStacksDirty = true;
    // Classic Crash formation: every arrow crate carries a breakable fruit
    // crate floating above it — bounce off the arrow, headbutt the reward.
    // AUTHORING ONLY. Data-built levels pass noAuto, because their partner is
    // already an explicit crate in the data: capture recorded it, so spawning
    // another here stacked a second fruit crate on every arrow crate, one more
    // per edit. It also has to stay explicit so the editor obeys you when you
    // move or delete that crate.
    if (kind === "bouncy" && !opts?.outline && !opts?.noAuto) {
      this.crate(x, base + size + 3.2, z);
    }
  }

  // A light metal plate face for the unbreakable arrow crate: same green
  // bounce arrow, riveted steel instead of planks.
  private metalArrowTex: THREE.CanvasTexture | null = null;
  private metalArrowTexture(): THREE.CanvasTexture {
    if (!this.metalArrowTex)
      this.metalArrowTex = Level.makeTex((ctx) => {
        this.crateMetalBase(ctx);
        ctx.fillStyle = "#3a9a4a";
        ctx.beginPath();
        ctx.moveTo(16, 5);
        ctx.lineTo(25, 15);
        ctx.lineTo(20, 15);
        ctx.lineTo(20, 26);
        ctx.lineTo(12, 26);
        ctx.lineTo(12, 15);
        ctx.lineTo(7, 15);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#1c5a28";
        ctx.lineWidth = 1;
        ctx.stroke();
      });
    return this.metalArrowTex;
  }

  // Brushed plate + rivets, shared by the metal-family crate faces.
  private crateMetalBase(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#9aa2ac";
    ctx.fillRect(0, 0, 32, 32);
    ctx.fillStyle = "#8a929c";
    ctx.fillRect(0, 8, 32, 2);
    ctx.fillRect(0, 22, 32, 2);
    ctx.fillStyle = "#666e78";
    ctx.fillRect(0, 0, 32, 2);
    ctx.fillRect(0, 30, 32, 2);
    ctx.fillRect(0, 0, 2, 32);
    ctx.fillRect(30, 0, 2, 32);
    ctx.fillStyle = "#b8c0ca";
    ctx.fillRect(0, 0, 32, 1);
    ctx.fillRect(0, 0, 1, 32);
    ctx.fillStyle = "#565e68";
    for (const [rx, ry] of [
      [4, 4],
      [26, 4],
      [4, 26],
      [26, 26],
    ] as const) {
      ctx.fillRect(rx, ry, 3, 3);
    }
  }

  // Classic PSX crate face: light planked wood, beveled frame, corner studs.
  // Every crate variant draws its icon over this base (drawn per reference
  // rips of the original series' crate sheet, recreated by hand).
  private static crateWood(ctx: CanvasRenderingContext2D, brace: boolean): void {
    ctx.fillStyle = "#b5762f";
    ctx.fillRect(0, 0, 32, 32);
    // plank seams + grain flecks
    ctx.fillStyle = "#94601f";
    ctx.fillRect(0, 10, 32, 1);
    ctx.fillRect(0, 21, 32, 1);
    ctx.fillRect(6, 5, 4, 1);
    ctx.fillRect(20, 15, 5, 1);
    ctx.fillRect(9, 26, 5, 1);
    if (brace) {
      // X brace
      ctx.strokeStyle = "#8a5a22";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(3, 3);
      ctx.lineTo(29, 29);
      ctx.moveTo(29, 3);
      ctx.lineTo(3, 29);
      ctx.stroke();
    }
    // beveled frame + corner studs
    ctx.fillStyle = "#8a5a22";
    ctx.fillRect(0, 0, 32, 3);
    ctx.fillRect(0, 29, 32, 3);
    ctx.fillRect(0, 0, 3, 32);
    ctx.fillRect(29, 0, 3, 32);
    ctx.fillStyle = "#d19b4a";
    ctx.fillRect(0, 0, 32, 1);
    ctx.fillRect(0, 0, 1, 32);
    ctx.fillStyle = "#6e4517";
    for (const [cx, cy] of [
      [1, 1],
      [27, 1],
      [1, 27],
      [27, 27],
    ] as const) {
      ctx.fillRect(cx, cy, 4, 4);
    }
  }

  // Outlined icon text, chunky PSX style — the Roo face, painted flat. The
  // HUD's gradient / bevel / extrusion chrome is deliberately NOT here: a
  // crate stencil is read at a glance from across a room, so it stays a
  // solid fill with a hard keyline. (Roo is loaded before the first texture
  // is baked and every canvas is re-painted if it lands late — see makeTex.)
  private crateLabel(
    ctx: CanvasRenderingContext2D,
    text: string,
    px: number,
    fill: string,
    outline: string,
    x = 16,
    y = 18,
  ): void {
    // Family LIST, not two shorthands: `24px Roo, bold 24px monospace` is not
    // valid CSS font and the canvas silently keeps 10px sans-serif.
    ctx.font = `${px}px "Roo", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = outline;
    for (const [ox, oy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const) {
      ctx.fillText(text, x + ox, y + oy);
    }
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  }

  // Painted in a 32-unit space (every draw call below is written against it)
  // onto an 8x canvas, so the crate faces keep their layout and lose their
  // staircase.
  private static makeTex(
    draw: (ctx: CanvasRenderingContext2D) => void,
  ): THREE.CanvasTexture {
    const SS = 8;
    const canvas = document.createElement("canvas");
    canvas.width = 32 * SS;
    canvas.height = 32 * SS;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(SS, SS);
    draw(ctx);
    const tex = Level.finishTex(new THREE.CanvasTexture(canvas), false);
    // A level can be built before Roo finishes loading (the first one always
    // is — it is constructed at module scope). Rather than bake a fallback
    // font into the atlas, every face keeps its draw call and paints itself
    // again the moment the real face arrives.
    if (!rooLoaded) {
      void rooReady.then(() => {
        if (tex.userData.disposed) return;
        ctx.clearRect(0, 0, 32, 32);
        draw(ctx);
        tex.needsUpdate = true;
      });
    }
    return tex;
  }

  // Wood faces also serve the run-mode proxy; special crate faces remain distinct.
  private plainTexture(): THREE.CanvasTexture {
    if (!this.plainTex) this.plainTex = Level.plainCrateTexture();
    return this.plainTex;
  }

  /** The plain crate face, owned by the class so the HUD can have one too. */
  static plainCrateTexture(): THREE.CanvasTexture {
    return woodCrateTexture();
  }

  /**
   * A standalone plain crate, for the HUD counter icon — the SAME box and the
   * SAME painted face the level builds, so the thing you are counting and the
   * thing you are smashing are visibly one object. Centred on its own origin
   * so it turns on the spot.
   */
  static crateMesh(size = 1): THREE.Group {
    const g = new THREE.Group();
    g.add(createCrateArt('wood', size).root);
    return g;
  }

  // Yellow '!' on METAL: the switch that materializes its group's outline
  // crates. Never breaks, never counts toward the box tally.
  private bangTex: THREE.CanvasTexture | null = null;
  private bangTexture(): THREE.CanvasTexture {
    if (!this.bangTex)
      this.bangTex = Level.makeTex((ctx) => {
        this.crateMetalBase(ctx);
        this.crateLabel(ctx, "!", 24, "#ffd934", "#3a3f46", 16, 18);
      });
    return this.bangTex;
  }

  // A BLANK metal face. Three jobs: a fired '!' switch (metal or nitro) keeps
  // its box and loses its mark, and the arrow crates wear it on their lid and
  // floor — an arrow you can only see from above tells you nothing, since the
  // bounce is a thing you land ON.
  private spentBangTex: THREE.CanvasTexture | null = null;
  private metalPlainTexture(): THREE.CanvasTexture {
    if (!this.spentBangTex)
      this.spentBangTex = Level.makeTex((ctx) => this.crateMetalBase(ctx));
    return this.spentBangTex;
  }

  // ...and the same for wood: the arrow crate's own plank base, no arrow.
  private woodPlainTex: THREE.CanvasTexture | null = null;
  private woodPlainTexture(): THREE.CanvasTexture {
    if (!this.woodPlainTex)
      this.woodPlainTex = Level.makeTex((ctx) => Level.crateWood(ctx, false));
    return this.woodPlainTex;
  }

  // White '!' on a green inset plate, with the same brushed/riveted shell as
  // the other indestructible switches: visibly a METAL Nitro detonator rather
  // than another green wooden box.
  private nitroBangTex: THREE.CanvasTexture | null = null;
  private nitroBangTexture(): THREE.CanvasTexture {
    if (!this.nitroBangTex)
      this.nitroBangTex = Level.makeTex((ctx) => {
        this.crateMetalBase(ctx);
        ctx.fillStyle = "#1c7a2c";
        ctx.fillRect(5, 5, 22, 22);
        ctx.fillStyle = "#2fae44";
        ctx.fillRect(6, 6, 20, 20);
        ctx.fillStyle = "#51cf62";
        ctx.fillRect(6, 6, 20, 2);
        ctx.fillRect(6, 6, 2, 20);
        this.crateLabel(ctx, "!", 24, "#eafff0", "#0e4a18", 16, 18);
      });
    return this.nitroBangTex;
  }

  // Riveted steel: the UNBREAKABLE crate (solid terrain, spin/slam-proof).
  private metalTex: THREE.CanvasTexture | null = null;
  private metalTexture(): THREE.CanvasTexture {
    if (!this.metalTex)
      this.metalTex = Level.makeTex((ctx) => {
        ctx.fillStyle = "#9aa2ac";
        ctx.fillRect(0, 0, 32, 32);
        ctx.fillStyle = "#7d8590";
        ctx.fillRect(0, 0, 32, 4);
        ctx.fillRect(0, 28, 32, 4);
        ctx.fillRect(0, 0, 4, 32);
        ctx.fillRect(28, 0, 4, 32);
        ctx.fillStyle = "#b8c0ca";
        ctx.fillRect(4, 4, 24, 2); // top sheen
        ctx.fillStyle = "#666e78";
        for (const [rx, ry] of [
          [6, 6],
          [24, 6],
          [6, 24],
          [24, 24],
        ] as const) {
          ctx.fillRect(rx, ry, 3, 3); // corner rivets
        }
        ctx.fillStyle = "#8a929c";
        ctx.fillRect(14, 8, 4, 16); // center brace
        ctx.fillRect(8, 14, 16, 4);
      });
    return this.metalTex;
  }


  // Extra-life crate: the same authored Roo portrait used by the lives HUD,
  // composited over a plain wood face so the reward reads before it is hit.
  private lifeTexture(): THREE.CanvasTexture {
    if (this.lifeTex) return this.lifeTex;
    const S = 128;
    const canvas = document.createElement("canvas");
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.scale(S / 32, S / 32);
    Level.crateWood(ctx, false);
    ctx.restore();
    const tex = new THREE.CanvasTexture(canvas);
    this.lifeTex = tex;
    const img = new Image();
    img.onload = () => {
      const pad = Math.round(S * 0.07);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, pad, pad, S - pad * 2, S - pad * 2);
      tex.needsUpdate = true;
    };
    const url = import.meta.env.BASE_URL + "roo.png";
    trackPresentationImage(img, url);
    img.src = url;
    return tex;
  }

  // Classic red TNT face; lit fuses swap it for big 3 / 2 / 1 digits.
  private tntTexture(label: string): THREE.CanvasTexture {
    const cached = this.tntTexCache.get(label);
    if (cached) return cached;
    const tex = Level.makeTex((ctx) => {
      ctx.fillStyle = "#c23a30";
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = "#8f2018";
      ctx.fillRect(0, 10, 32, 1);
      ctx.fillRect(0, 21, 32, 1);
      ctx.fillRect(0, 0, 32, 3);
      ctx.fillRect(0, 29, 32, 3);
      ctx.fillRect(0, 0, 3, 32);
      ctx.fillRect(29, 0, 3, 32);
      ctx.fillStyle = "#e06a52";
      ctx.fillRect(0, 0, 32, 1);
      ctx.fillRect(0, 0, 1, 32);
      if (label.length > 1)
        this.crateLabel(ctx, label, 12, "#ffffff", "#3a0c08", 16, 17);
      else this.crateLabel(ctx, label, 24, "#ffe84a", "#3a0c08", 16, 17);
    });
    this.tntTexCache.set(label, tex);
    return tex;
  }

  // Green NITRO: jittery goo crate, hazard-striped frame.
  private nitroTexture(): THREE.CanvasTexture {
    if (!this.nitroTex)
      this.nitroTex = Level.makeTex((ctx) => {
        ctx.fillStyle = "#2fae44";
        ctx.fillRect(0, 0, 32, 32);
        ctx.fillStyle = "#1c7a2c";
        ctx.fillRect(0, 0, 32, 3);
        ctx.fillRect(0, 29, 32, 3);
        ctx.fillRect(0, 0, 3, 32);
        ctx.fillRect(29, 0, 3, 32);
        // hazard notches on the frame
        ctx.fillStyle = "#0e4a18";
        for (let x = 0; x < 32; x += 8) {
          ctx.fillRect(x, 0, 4, 3);
          ctx.fillRect(x + 4, 29, 4, 3);
        }
        ctx.fillStyle = "#7ce890";
        ctx.fillRect(0, 0, 32, 1);
        ctx.fillRect(0, 0, 1, 32);
        this.crateLabel(ctx, "NITRO", 9, "#eafff0", "#0e4a18", 16, 16);
        this.crateLabel(ctx, "!", 12, "#ffe84a", "#0e4a18", 16, 25);
      });
    return this.nitroTex;
  }

  // Chunky green up-arrow on wood (the super-bounce crate).
  private arrowTexture(): THREE.CanvasTexture {
    if (!this.arrowTex)
      this.arrowTex = Level.makeTex((ctx) => {
        Level.crateWood(ctx, false);
        ctx.fillStyle = "#1c6a28";
        ctx.beginPath();
        ctx.moveTo(16, 4);
        ctx.lineTo(28, 17);
        ctx.lineTo(21, 17);
        ctx.lineTo(21, 29);
        ctx.lineTo(11, 29);
        ctx.lineTo(11, 17);
        ctx.lineTo(4, 17);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#3fae4a";
        ctx.beginPath();
        ctx.moveTo(16, 6);
        ctx.lineTo(26, 16);
        ctx.lineTo(20, 16);
        ctx.lineTo(20, 28);
        ctx.lineTo(12, 28);
        ctx.lineTo(12, 16);
        ctx.lineTo(6, 16);
        ctx.closePath();
        ctx.fill();
      });
    return this.arrowTex;
  }

  // Blue checkpoint crate with the classic 'C'.
  private cpTexture(): THREE.CanvasTexture {
    if (!this.cpTex)
      this.cpTex = Level.makeTex((ctx) => {
        ctx.fillStyle = "#4aa0e0";
        ctx.fillRect(0, 0, 32, 32);
        ctx.fillStyle = "#2a6ba0";
        ctx.fillRect(0, 10, 32, 1);
        ctx.fillRect(0, 21, 32, 1);
        ctx.fillRect(0, 0, 32, 3);
        ctx.fillRect(0, 29, 32, 3);
        ctx.fillRect(0, 0, 3, 32);
        ctx.fillRect(29, 0, 3, 32);
        ctx.fillStyle = "#9fd4ff";
        ctx.fillRect(0, 0, 32, 1);
        ctx.fillRect(0, 0, 1, 32);
        this.crateLabel(ctx, "C", 22, "#ffffff", "#123049", 16, 17);
      });
    return this.cpTex;
  }

  // -------------------------------------------------- warp-room VFX --

  // Sharp 4-point twinkle for the additive sparkle billboards. Drawn WHITE so
  // a per-sprite material colour tints it (purple crystal glints, cyan gem).
  private glintTexture(): THREE.CanvasTexture {
    if (this.glintTex) return this.glintTex;
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, 64, 64);
    // long thin diamond arms: taper from the hot centre to sharp points
    const arm = (len: number, w: number, a: number) => {
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.beginPath(); // vertical spindle
      ctx.moveTo(32, 32 - len);
      ctx.lineTo(32 + w, 32);
      ctx.lineTo(32, 32 + len);
      ctx.lineTo(32 - w, 32);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath(); // horizontal spindle
      ctx.moveTo(32 - len, 32);
      ctx.lineTo(32, 32 - w);
      ctx.lineTo(32 + len, 32);
      ctx.lineTo(32, 32 + w);
      ctx.closePath();
      ctx.fill();
    };
    arm(30, 6, 0.5);
    arm(30, 2.5, 0.9);
    // white-hot core
    const cg = ctx.createRadialGradient(32, 32, 0, 32, 32, 9);
    cg.addColorStop(0, "rgba(255,255,255,1)");
    cg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = cg;
    ctx.fillRect(20, 20, 24, 24);
    this.glintTex = Level.finishTex(new THREE.CanvasTexture(canvas), false);
    return this.glintTex;
  }

  // The big collection flash: a blazing white core with long anamorphic rays
  // (the lens-flare starbursts in the reference). White; tinted per burst.
  private flareTexture(): THREE.CanvasTexture {
    if (this.flareTex) return this.flareTex;
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, 128, 128);
    ctx.translate(64, 64);
    // eight rays, cardinals long, diagonals shorter — additive so they streak
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let k = 0; k < 8; k++) {
      const len = k % 2 === 0 ? 62 : 34;
      const w = k % 2 === 0 ? 3.5 : 2;
      ctx.save();
      ctx.rotate((k * Math.PI) / 4);
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(w, 0);
      ctx.lineTo(0, len);
      ctx.lineTo(-w, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // fat radial core
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.4, "rgba(255,255,255,0.7)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();
    this.flareTex = new THREE.CanvasTexture(canvas);
    this.flareTex.magFilter = THREE.LinearFilter;
    return this.flareTex;
  }


  // Soft round halo — the pink/cyan glow that hangs around the pickups. White,
  // tinted by the sprite material.
  private static glowTexture(): THREE.CanvasTexture {
    if (Level.glowTex) return Level.glowTex;
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,0.62)");
    g.addColorStop(0.3, "rgba(255,255,255,0.3)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    Level.glowTex = new THREE.CanvasTexture(canvas);
    Level.glowTex.magFilter = THREE.LinearFilter;
    Level.glowTex.userData.shared = true;
    return Level.glowTex;
  }


  private spawnGlint(
    x: number,
    y: number,
    z: number,
    scale = 1,
    opts: {
      tex?: THREE.CanvasTexture;
      color?: number;
      vx?: number;
      vy?: number;
      vz?: number;
      life?: number;
      pop?: boolean;
    } = {},
  ): void {
    let slot = this.glints.find((g) => g.life <= 0);
    if (!slot && this.glints.length < 48) {
      const spr = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glintTexture(),
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      spr.visible = false;
      this.root.add(spr);
      slot = {
        spr,
        life: 0,
        max: 0.6,
        vx: 0,
        vy: 0,
        vz: 0,
        spin: 0,
        scale: 1,
        pop: false,
      };
      this.glints.push(slot);
    }
    if (!slot) return;
    const mat = slot.spr.material as THREE.SpriteMaterial;
    mat.map = opts.tex ?? this.glintTexture();
    mat.color.setHex(opts.color ?? 0xffffff);
    mat.needsUpdate = true;
    slot.max = opts.life ?? 0.4 + Math.random() * 0.45;
    slot.life = slot.max;
    slot.vx = opts.vx ?? 0;
    slot.vy = opts.vy ?? 0.4 + Math.random() * 0.8;
    slot.vz = opts.vz ?? 0;
    slot.spin = (Math.random() - 0.5) * 4;
    slot.scale = scale;
    slot.pop = opts.pop ?? false;
    slot.spr.position.set(x, y, z);
    slot.spr.visible = true;
  }

  // COLLECTION GLIMMER (Crash relic pickup): a blazing white-cored starburst at
  // the pickup, then a shower of small purple/cyan twinkles that fan outward
  // and fade — recreated from the reference capture.
  private glimmerBurst(pos: THREE.Vector3, hue: number): void {
    // central flares: big flash that pops up then shrinks fast
    for (let i = 0; i < 3; i++) {
      this.spawnGlint(
        pos.x + (Math.random() - 0.5) * 0.8,
        pos.y + (Math.random() - 0.5) * 0.8,
        pos.z + (Math.random() - 0.5) * 0.8,
        7 + Math.random() * 3,
        {
          tex: this.flareTexture(),
          color: i === 0 ? 0xffffff : hue,
          vy: 0.3,
          life: 0.45,
          pop: true,
        },
      );
    }
    // dispersing sparkle shower: fan outward across a wide radius, staggered
    for (let i = 0; i < 26; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 6;
      this.spawnGlint(
        pos.x + (Math.random() - 0.5) * 1.5,
        pos.y + (Math.random() - 0.2) * 1.5,
        pos.z + (Math.random() - 0.5) * 1.5,
        1.1 + Math.random() * 1.4,
        {
          color: hue,
          vx: Math.cos(ang) * spd,
          vz: Math.sin(ang) * spd,
          vy: 1 + Math.random() * 3,
          life: 0.5 + Math.random() * 0.7,
        },
      );
    }
  }

  // ---- shared world/HUD collectible geometry -------------------------------

  // One low-poly asymmetric shell with vertex-lit facet sweeps. Halo sprites stay
  // world-only; HUD/map consumers remove them and use the same shell material.
  static crystalMesh(scale = 1): THREE.Group {
    const g = new THREE.Group();
    const HBOT = 1.5 * scale;
    g.add(createCollectibleShell("crystal", scale));
    // pink glow halo (billboard), taller and offset DOWN so it blazes at the
    // long bottom tip like the reference
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: Level.glowTexture(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    (halo.material as THREE.SpriteMaterial).color.setHex(0xe24cf0);
    halo.scale.set(3.0 * scale, 4.4 * scale, 1);
    halo.position.y = -0.55 * scale;
    halo.userData.pulse = true;
    g.add(halo);
    // a second hot pink glow concentrated at the bottom point
    const tipGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: Level.glowTexture(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    (tipGlow.material as THREE.SpriteMaterial).color.setHex(0xff6ae0);
    tipGlow.scale.set(1.6 * scale, 1.6 * scale, 1);
    tipGlow.position.y = -HBOT * 0.95;
    tipGlow.userData.pulse = true;
    g.add(tipGlow);
    return g;
  }

  // Clear or coloured octagonal gem; untinted highlights sweep its cut facets.
  static gemMesh(scale = 1, tint?: number): THREE.Group {
    const g = new THREE.Group();
    g.add(createCollectibleShell("gem", scale, tint));
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: Level.glowTexture(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    // faint cool aura only — the reference gem is clean silver, no glow blob
    (halo.material as THREE.SpriteMaterial).color.setHex(0x5c86a8);
    halo.scale.set(1.7 * scale, 1.6 * scale, 1);
    g.add(halo);
    return g;
  }

  /** Special gems share the crystal material and the same world/HUD art. */
  static colouredGemMesh(scale=1,colour:ColouredGemColour='yellow'):THREE.Group {
    const tint=COLOURED_GEMS[colour].tint,group=Level.gemMesh(scale,tint);
    for(const child of group.children){
      if((child as THREE.Mesh).isMesh){
        const shell=child as THREE.Mesh;(shell.material as THREE.Material).dispose();
        shell.material=new CollectibleSpecularMaterial(tint,'colouredCrystal');shell.name=`${colour} crystal gem`;
      }else if((child as THREE.Sprite).isSprite){
        const material=(child as THREE.Sprite).material as THREE.SpriteMaterial;
        material.color.setHex(tint);material.opacity=.08;
      }
    }
    return group;
  }

  /** Prize shells/materials are per pickup; halo maps and Sprite's quad are shared. */
  private static disposeCollectible(group: THREE.Group): void {
    group.removeFromParent();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    group.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh && !mesh.geometry.userData.shared) geometries.add(mesh.geometry);
      const material = (object as THREE.Mesh | THREE.Sprite).material;
      for (const value of material ? (Array.isArray(material) ? material : [material]) : [])
        if (!value.userData.shared) materials.add(value);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    group.clear();
  }

  static timeRelicGeometry(): THREE.BufferGeometry {
    return timeMedalGeometry();
  }

  /** Legacy factory name retained for old tooling; trophies are now medals. */
  static timeRelicMesh(tier: TimeMedal = 'gold'): THREE.Group {
    return createTimeMedal(tier);
  }

  /** Hide only finish-pad art and find real support below the results skater. */
  prepareResultsBackdrop(fallback: THREE.Vector3): {
    position: THREE.Vector3; forward: THREE.Vector3; rise: number; restore: () => void;
  } {
    // The systemic finish switch sits directly between the lens and the rider.
    // This is a reversible art-only hide, never a crate break or inventory edit.
    const hidden = [
      ...this.warpPads.map((pad) => pad.group),
      ...this.crates.filter((crate) => crate.systemicEndNitroBang).map((crate) => crate.mesh),
    ];
    const visibility = hidden.map((object) => object.visible);
    hidden.forEach((object) => { object.visible = false; });
    this.root.updateMatrixWorld(true);
    const gate = this.gateSpec ?? fallback;
    const lane = this.laneDirAt(gate.x, gate.y, gate.z);
    const yaw = THREE.MathUtils.degToRad(this.gateYaw);
    const forward = new THREE.Vector3(lane?.x ?? Math.sin(yaw), 0, lane?.z ?? -Math.cos(yaw)).normalize();
    const position = new THREE.Vector3(gate.x, gate.y, gate.z);
    const supports = this.groundMeshes.filter((mesh) => !mesh.userData.finishPad);
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 14);
    // The approach keeps the camera on the playable side of an end wall.
    for (const offset of [1.8, 0, 3.2]) {
      const candidate = new THREE.Vector3(gate.x, gate.y, gate.z).addScaledVector(forward, -offset);
      ray.ray.origin.copy(candidate).add(new THREE.Vector3(0, 6, 0));
      const support = ray.intersectObjects(supports, false).find((hit) => Math.abs(hit.point.y - gate.y) <= 1.1);
      if (support) { position.copy(candidate); position.y = support.point.y; break; }
    }
    // Down a hill road the ground behind the lens stands higher than he does: metres of it for each metre back.
    const road = this.downhillRoad, rise = road ? Math.max(0, road.fall(road.locate(gate.x, gate.z, -1, { s: 0, u: 0 }).s)) : 0;
    return {
      position, forward, rise,
      restore: () => hidden.forEach((object, i) => { object.visible = visibility[i]; }),
    };
  }

  // Main-route crystal: faceted specular shell, with pickup glints in update.
  private crystal(x: number, y: number, z: number): void {
    if (!this.allowsCrystal) return;
    const g = Level.crystalMesh(1);
    // belt sits at the group origin; the long bottom point reaches ~1.5 below,
    // so float the group up to keep the tip hovering just above the ground
    g.position.set(x, y + 1.75, z);
    g.userData.baseY = y + 1.75;
    this.root.add(g);
    this.crystalPickup = {
      group: g,
      box: new THREE.Box3().setFromCenterAndSize(
        new THREE.Vector3(x, y + 1.3, z),
        new THREE.Vector3(2.0, 3.4, 2.0),
      ),
      collected: false,
    };
  }

  collectCrystal(): void {
    const c = this.crystalPickup;
    if (!c || c.collected) return;
    this.lockTrialClock();
    c.collected = true;
    c.group.visible = false;
    this.glimmerBurst(c.group.position, 0xc83af0);
  }

  /** He has his board back. */
  takeLostBoard(): void {
    if (!this.lostBoard?.waiting) return;
    this.glimmerBurst(this.lostBoard.position.clone().setY(this.lostBoard.position.y + .9), 0xffd76a);
    this.lostBoard.take();
  }

  /**
   * Project durable campaign ownership into this live Level without pickup
   * VFX, sound, or score. Main calls this after hard run setup; reset() then
   * keeps the same baseline for every player sharing the Level.
   */
  setCommittedCollectibles(rewards: {
    crystal: boolean;
    boxGem: boolean;
  }): void {
    this.committedCrystal = this.allowsCrystal && rewards.crystal;
    this.committedBoxGem = rewards.boxGem;
    if (this.crystalPickup) {
      this.crystalPickup.collected = rewards.crystal;
      this.crystalPickup.group.visible = !rewards.crystal && !this.runMode;
    }
    // Normally adoption happens before an all-box gem can exist. This guard
    // also makes save-slot swaps and test harness projection idempotent.
    if (rewards.boxGem && this.gemPickup) {
      this.gemPickup.collected = true;
      this.gemPickup.group.visible = false;
    }
  }

  get committedCollectibleDiagnostics(): {
    crystal: boolean;
    boxGem: boolean;
  } {
    return {
      crystal: this.committedCrystal,
      boxGem: this.committedBoxGem,
    };
  }

  // ------------------------------------------------------------ time trial --
  // The stopwatch floats just off the racing line at spawn. Touching it
  // starts the trial; skirting it is a normal run. Only levels with a finish
  // gate get one — a trial with no line to cross could never end.
  // Tag everything a placer added to root since `before` with an editor
  // component index — the activators build outside buildCustom's tagged loop.
  private tagFrom(before: number, idx: number): void {
    for (let k = before; k < this.root.children.length; k++) {
      this.root.children[k].traverse((o) => (o.userData.editorIdx = idx));
      this.root.children[k].userData.editorIdx = idx;
    }
  }

  private placeClock(): void {
    if (this.finishZ < -1e8 || !this.gateSpec) return;
    this.root.updateMatrixWorld(true); // floorY raycasts — fresh builder meshes still hold identity matrices
    const spot = this.clockSpot; // authored spot (custom levels) beats the spawn-side default
    const dir = this.chaseCam ? 1 : -1; // boulder chases run AT +z; everything else runs -z
    // 3 out, not 2. Both activators sat close enough to the spawn line that
    // running straight off the start tripped one of them by accident, and a
    // time trial you did not mean to begin is a run you have to restart.
    const x = spot ? spot.x : this.spawnPos.x + 3;
    const z = spot ? spot.z : this.spawnPos.z + dir * 5;
    const y = this.floorY(x, z, spot ? spot.y : this.spawnPos.y);
    const before = this.root.children.length;

    const g = new THREE.Group();
    const gold = new THREE.MeshLambertMaterial({
      color: 0xe8b53a,
      emissive: 0x40300a,
    });
    // face: white dial, gold rim, hands at ten-past-ten
    const faceTex = Level.makeTex((ctx) => {
      ctx.fillStyle = "#f4efdf";
      ctx.fillRect(0, 0, 32, 32);
      ctx.strokeStyle = "#c79a2e";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(16, 16, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#3a3020";
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.fillRect(
          16 + Math.cos(a) * 11 - 1,
          16 + Math.sin(a) * 11 - 1,
          2,
          2,
        );
      }
      ctx.strokeStyle = "#20242c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(16, 16);
      ctx.lineTo(16 + 7, 16 - 4);
      ctx.moveTo(16, 16);
      ctx.lineTo(16 - 3, 16 - 8);
      ctx.stroke();
    });
    const faceMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: faceTex,
    });
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.3, 14),
      [gold, faceMat, faceMat],
    );
    body.rotation.x = Math.PI / 2; // dial fronts the corridor
    g.add(body);
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.18, 8),
      gold,
    );
    crown.position.y = 0.72;
    g.add(crown);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.05, 6, 10),
      gold,
    );
    ring.position.y = 0.92;
    g.add(ring);
    g.position.set(x, y + 1.35, z);
    g.userData.baseY = y + 1.35;
    this.root.add(g);
    if (spot) this.tagFrom(before, spot.idx);
    this.clockVisual = attachTrialClockModel(g);
    this.clockPickup = {
      group: g,
      box: new THREE.Box3().setFromCenterAndSize(
        new THREE.Vector3(x, y + 1.2, z),
        new THREE.Vector3(2.0, 2.8, 2.0),
      ),
      collected: false,
    };
  }

  // Show or hide the two run-mode activators. The pickups keep their boxes and
  // their collected flags either way — the player's touch checks read
  // runModesOn — so flipping this back on mid-level restores them exactly as
  // they were rather than handing out a second stopwatch.
  setRunModesEnabled(on: boolean): void {
    this.runModesOn = on;
    if (this.clockPickup)
      this.clockPickup.group.visible = on && !this.clockLocked && !this.clockPickup.collected;
    if (this.comboOrb)
      this.comboOrb.group.visible = on && !this.comboOrb.collected;
  }

  /** A playthrough stays ineligible through checkpoints, bonus visits and deaths. */
  lockTrialClock(): void {
    this.clockLocked = true;
    if (this.clockPickup) this.clockPickup.group.visible = false;
  }

  collectClock(): void {
    const c = this.clockPickup;
    if (!c || this.clockLocked || !this.runModesOn || c.collected) return;
    c.collected = true;
    c.group.visible = false;
    this.glimmerBurst(c.group.position, 0xffd75e);
  }

  // ------------------------------------------------------------ combo run --
  // An authored secret challenge may place a green plus. Touch it and the
  // green gem appears at the finish gate — yours if you reach it in ONE combo.
  private placeComboOrb(): void {
    if (!this.orbSpot || this.finishZ < -1e8 || !this.gateSpec) return;
    this.root.updateMatrixWorld(true);
    const spot = this.orbSpot;
    const x = spot.x;
    const z = spot.z;
    const y = this.floorY(x, z, spot.y);
    const before = this.root.children.length;
    const g = new THREE.Group();
    // a chunky 3D plus, spinning on the spot (bobSpin drives the turn)
    const plusMat = new THREE.MeshLambertMaterial({
      color: 0x46e882,
      emissive: 0x0e5c2c,
      flatShading: true,
    });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 0.36), plusMat));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.36, 0.36), plusMat));
    // a soft translucent plus around it reads "glowy" at PS1 fidelity
    const shellMat = new THREE.MeshBasicMaterial({
      color: 0x46e882,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.38, 0.56), shellMat));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.56, 0.56), shellMat));
    g.position.set(x, y + 1.3, z);
    g.userData.baseY = y + 1.3;
    this.root.add(g);
    if (spot) this.tagFrom(before, spot.idx);
    this.comboOrb = {
      group: g,
      box: new THREE.Box3().setFromCenterAndSize(
        new THREE.Vector3(x, y + 1.2, z),
        new THREE.Vector3(2.0, 2.8, 2.0),
      ),
      collected: false,
    };
  }

  collectComboOrb(): void {
    const o = this.comboOrb;
    if (!o || o.collected) return;
    this.lockTrialClock();
    o.collected = true;
    o.group.visible = false;
    this.glimmerBurst(o.group.position, 0x46e882);
  }

  // The prize materializes just before the gate the moment the run starts,
  // and stays exactly as long as the combo does.
  spawnComboGem(): void {
    if (!this.gateSpec || this.comboGem) return;
    const dir = this.chaseCam ? -1 : 1; // a couple units on the NEAR side of the gate plane
    const { x, y, z } = this.gateSpec;
    // the near-side offset turns with the gate, so rotated gates still park
    // the prize on the approach side
    const yawR = THREE.MathUtils.degToRad(this.gateYaw);
    const gx = x + Math.sin(yawR) * dir * 2.5;
    const gz = z + Math.cos(yawR) * dir * 2.5;
    const g = Level.gemMesh(1.1, COMBO_GEM_TINT);
    g.position.set(gx, y + 1.7, gz);
    g.userData.baseY = y + 1.7;
    this.root.add(g);
    this.comboGem = {
      group: g,
      box: new THREE.Box3().setFromCenterAndSize(
        new THREE.Vector3(gx, y + 1.5, gz),
        new THREE.Vector3(2.2, 3.2, 2.2),
      ),
    };
  }

  // The combo broke (or was cashed in): the prize evaporates.
  removeComboGem(burst = false): void {
    if (!this.comboGem) return;
    if (burst) this.glimmerBurst(this.comboGem.group.position, 0x46e882);
    Level.disposeCollectible(this.comboGem.group);
    this.comboGem = null;
  }

  setComboRun(on: boolean): void {
    if (this.comboRun === on) return;
    this.comboRun = on;
    this.applyRunDress(on, false);
    if (!on) this.removeComboGem();
  }

  // Flip the whole level in/out of trial dress: checkpoints + wumpa vanish,
  // and the breakable boxes reshuffle — every third plain box becomes
  // a numbered TIME crate (breaking it freezes the clock that many seconds),
  // the rest turn into plain boxes with nothing inside. Arrows, nitros,
  // TNTs, switches, and metal keep their jobs. Fully reversible.
  setTimeTrial(on: boolean): void {
    if (this.timeTrial === on) return;
    this.timeTrial = on;
    this.kiteBonusEntry=false;
    const bonus = this.bonusPlatform;
    if (bonus) {
      bonus.entry.reset();
      bonus.group.visible = !on;
      const index = this.groundMeshes.indexOf(bonus.ground);
      if (on && index >= 0) {
        bonus.groundIndex = index;
        this.groundMeshes.splice(index, 1);
      } else if (!on && index < 0 && !this.kiteDocksBonus) {
        this.groundMeshes.splice(Math.min(bonus.groundIndex, this.groundMeshes.length), 0, bonus.ground);
      }
    }
    this.applyRunDress(on, true);
  }

  private applyRunDress(on: boolean, withTimeCrates: boolean): void {
    for (const cp of this.checkpoints) cp.mesh.visible = !on && !cp.active;
    for (const p of this.pickups) p.mesh.visible = !on && p.alive && !p.magnetOwner;
    // the crystal sits the trial out too — pure racing, no collectathon
    if (this.crystalPickup && !this.crystalPickup.collected)
      this.crystalPickup.group.visible = !on;
    const secsPattern = [2, 1, 3, 1, 2, 4]; // mostly small freezes, the odd jackpot
    let i = 0;
    for (const c of this.crates) {
      const convertible =
        !c.nitro &&
        !c.bouncy &&
        !c.metalBounce &&
        !c.metal &&
        !c.tnt &&
        !c.bang &&
        !c.nitroBang;
      if (!convertible) continue;
      // pending outlines keep their ghost shell — repaint the REAL face under it
      const mat = (
        c.pending && c.realMat ? c.realMat : c.mesh.material
      ) as THREE.MeshLambertMaterial;
      if (on) {
        c.ttOrigMap = mat.map;
        c.timeSecs = undefined;
        c.boost = undefined;
        if (!withTimeCrates && this.allBalanceCrates) {
          // levels built around one long grind line: EVERY
          // crate is a stacking perfect-balance window in combo mode
          c.boost = "balance";
          mat.map = this.boostTexture("balance");
        } else if (i % 3 === 2) {
          if (withTimeCrates) {
            c.timeSecs = secsPattern[Math.floor(i / 3) % secsPattern.length];
            mat.map = this.timeTexture(c.timeSecs);
          } else {
            // combo run: perfect-balance crates — the windows STACK
            c.boost = "balance";
            mat.map = this.boostTexture("balance");
          }
        } else {
          mat.map = this.plainTexture();
        }
        mat.needsUpdate = true;
      } else {
        if (c.ttOrigMap !== undefined) {
          mat.map = c.ttOrigMap;
          mat.needsUpdate = true;
          c.ttOrigMap = undefined;
        }
        c.timeSecs = undefined;
        c.boost = undefined;
      }
      if (c.woodCrate) setWoodCrateState(c.woodCrate, c.hitsRemaining ?? 5, !!c.pending, on);
      this.syncCrateArt(c);
      i++;
    }
  }

  // Yellow numbered box: the Crash 3 time crate.
  private timeTexCache = new Map<number, THREE.CanvasTexture>();
  private timeTexture(n: number): THREE.CanvasTexture {
    const cached = this.timeTexCache.get(n);
    if (cached) return cached;
    const tex = Level.makeTex((ctx) => {
      ctx.fillStyle = "#e8c33a";
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = "#b08a1c";
      ctx.fillRect(0, 10, 32, 1);
      ctx.fillRect(0, 21, 32, 1);
      ctx.fillRect(0, 0, 32, 3);
      ctx.fillRect(0, 29, 32, 3);
      ctx.fillRect(0, 0, 3, 32);
      ctx.fillRect(29, 0, 3, 32);
      ctx.fillStyle = "#ffe89a";
      ctx.fillRect(0, 0, 32, 1);
      ctx.fillRect(0, 0, 1, 32);
      this.crateLabel(ctx, String(n), 24, "#ffffff", "#5a4008", 16, 17);
    });
    this.timeTexCache.set(n, tex);
    return tex;
  }

  // Combo-run boost crates: orange chevrons = speed burst, cyan needle =
  // perfect balance for a few seconds.
  private boostTexCache = new Map<string, THREE.CanvasTexture>();
  private boostTexture(kind: "speed" | "balance"): THREE.CanvasTexture {
    const cached = this.boostTexCache.get(kind);
    if (cached) return cached;
    const tex = Level.makeTex((ctx) => {
      const base = kind === "speed" ? "#e8763a" : "#3ac2e8";
      const dark = kind === "speed" ? "#a8481c" : "#1c7ea8";
      const light = kind === "speed" ? "#ffb98a" : "#a8e8ff";
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = dark;
      ctx.fillRect(0, 10, 32, 1);
      ctx.fillRect(0, 21, 32, 1);
      ctx.fillRect(0, 0, 32, 3);
      ctx.fillRect(0, 29, 32, 3);
      ctx.fillRect(0, 0, 3, 32);
      ctx.fillRect(29, 0, 3, 32);
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, 32, 1);
      ctx.fillRect(0, 0, 1, 32);
      if (kind === "speed") {
        // double chevron pointing right
        ctx.fillStyle = "#ffffff";
        for (const ox of [8, 15]) {
          ctx.beginPath();
          ctx.moveTo(ox, 9);
          ctx.lineTo(ox + 6, 16);
          ctx.lineTo(ox, 23);
          ctx.lineTo(ox + 3, 23);
          ctx.lineTo(ox + 9, 16);
          ctx.lineTo(ox + 3, 9);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        // balance needle: beam + centered pivot triangle
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(7, 12, 18, 3);
        ctx.beginPath();
        ctx.moveTo(16, 15);
        ctx.lineTo(11, 23);
        ctx.lineTo(21, 23);
        ctx.closePath();
        ctx.fill();
      }
    });
    this.boostTexCache.set(kind, tex);
    return tex;
  }

  // All boxes broken: the gem MATERIALIZES. It used to appear three metres
  // over your head and be yours the same instant, which made it a trophy that
  // announced itself rather than a thing you got — you never actually touched
  // it. Now it appears and waits to be collected, so breaking the last box is
  // the moment it exists and picking it up is the reward.
  //
  // WHERE it appears is the finish platform, not wherever the last box
  // happened to be. Dropping it on the spot parked it under the box you had
  // just smashed — often mid-course, sometimes right under the wreckage —
  // which made the prize something you tripped over rather than something you
  // went to. It waits at the gate now, off to one side of the combo gem so the
  // two can stand together. Levels with no finish gate keep the old on-the-
  // spot behaviour, seated on the floor under you so it stays reachable.
  //
  // Returns where it went, so the caller can say so.
  awardGem(pos: THREE.Vector3): "gate" | "here" {
    if (this.gemPickup) return "here";
    const g = Level.gemMesh(1);
    let x = pos.x;
    let z = pos.z;
    let y: number;
    let placed: "gate" | "here" = "here";
    if (this.gateSpec) {
      // one gem-width along the gate's own tangent, so it stands beside the
      // combo prize (which parks on the gate's normal) instead of inside it
      const finishDir = this.zoneAt(this.gateSpec.x, this.gateSpec.z)?.dir;
      if (this.kiteTow || this.hudMode === 'bonus' || finishDir === 'E' || finishDir === 'W') {
        // Side-view courses confine depth; the kite cannot stop and turn back.
        // Keep their earned prize on the approach before the finish pad.
        let dx = pos.x - this.gateSpec.x, dz = pos.z - this.gateSpec.z;
        if (Math.hypot(dx, dz) < .01) {
          dx = this.spawnPos.x - this.gateSpec.x;
          dz = this.spawnPos.z - this.gateSpec.z;
        }
        const distance = Math.hypot(dx, dz) || 1;
        x = this.gateSpec.x + dx / distance * 3.4;
        z = this.gateSpec.z + dz / distance * 3.4;
      } else {
        const yawR = THREE.MathUtils.degToRad(this.gateYaw);
        x = this.gateSpec.x + Math.cos(yawR) * 2.6;
        z = this.gateSpec.z - Math.sin(yawR) * 2.6;
      }
      y = this.gateSpec.y + 1.5;
      placed = "gate";
    } else {
      // Seat it on the FLOOR under you, not at your own height: the last box
      // can perfectly well break while you are airborne over a pit. No floor
      // under there = leave it where you were.
      const ground = this.floorY(pos.x, pos.z, NaN);
      y = (Number.isNaN(ground) ? pos.y : Math.min(pos.y, ground)) + 1.5;
    }
    g.position.set(x, y, z);
    g.userData.baseY = y;
    this.root.add(g);
    this.gemG = g;
    this.gemPickup = {
      group: g,
      // generous: it can materialize mid-air off a ramp, and chasing your own
      // gem back down a corridor is not the game
      box: new THREE.Box3().setFromCenterAndSize(
        new THREE.Vector3(x, y, z),
        new THREE.Vector3(2.4, 3.0, 2.4),
      ),
      collected: false,
    };
    // no magic ring on the gem — the reference is a clean spinning diamond
    this.glimmerBurst(g.position, 0x9fe0ff);
    return placed;
  }

  collectColouredGem(pickup:(typeof this.colouredGemPickups)[number]):boolean {
    if(pickup.collected||!this.colouredGemPickups.includes(pickup)||this.runMode)return false;
    const fresh=colouredGemCollection.collect(this.id,pickup.colour);
    pickup.collected=true;pickup.collectedThisRun=fresh;pickup.group.visible=false;this.lockTrialClock();
    if(fresh)this.glimmerBurst(pickup.group.position,COLOURED_GEMS[pickup.colour].tint);
    return fresh;
  }

  /** Touched the materialized gem: it's yours. */
  collectGem(): void {
    if (!this.gemPickup || this.gemPickup.collected) return;
    this.lockTrialClock();
    this.gemPickup.collected = true;
    this.gemPickup.group.visible = false;
    this.glimmerBurst(this.gemPickup.group.position, 0xaee6ff);
  }

  // Per-frame VFX tick: bobs, spins, glints.
  // Every lit torch trails smoke. It is the same PS1 puff system the skater's
  // trail uses, on the same two-ring falloff — an ember-white core cooling into
  // the dark as the plume climbs, which is what gives the hall depth instead of
  // a row of flames floating in black.
  //
  // A torch only smokes when it is BURNING and when the skater is near enough
  // to see it: the level has dozens of fires and a plume each would spend the
  // whole particle pool on scenery nobody is looking at, starving the effects
  // that are actually about play.
  private smokeTorches(dt: number): void {
    if (this.torchFire) return; // the gas burns clean: glowing puffs over it read as pink blobs
    const px = this.playerPos.x, py = this.playerPos.y, pz = this.playerPos.z;
    for (const t of this.torches) {
      if (t.burn < 0.35) continue; // a dying or dead fire stops smoking
      const flameScale=(t.group.userData.torchSpec?.scale as number|undefined)??1;
      if(flameScale<.3)continue; // enclosed candle-sized flames do not emit torch plumes
      const at = t.lightAt;
      const dx = at.x - px, dy = at.y - py, dz = at.z - pz;
      if (dx * dx + dy * dy + dz * dz > 46 * 46) continue;
      t.smokeT -= dt * t.burn;
      if (t.smokeT > 0) continue;
      const r = Math.abs(Math.sin(this.vfxT * 12.9898 + t.seed * 78.233)) % 1;
      // The interval comes from the PRESET's own rate, so a rate dialled in
      // the smoke studio is the rate the torches actually run at — a hardcoded
      // clock here would silently ignore it. Irregular around that rate by
      // design: a fixed interval reads as a machine, and real smoke comes in
      // uneven clumps with the odd pause and the odd double.
      const rate = PUFF_TORCH_RATE[0] + r * (PUFF_TORCH_RATE[1] - PUFF_TORCH_RATE[0]);
      const j = PUFF_TORCH.jitter ?? 0.5;
      t.smokeT = (1 / rate) * (1 - j * 0.5 + r * j);
      puffs.spawn(PUFF_TORCH, at.x, at.y + 0.35, at.z, {
        strength: 0.8 + r * 0.5,
        ambient: true, // scenery: yields the pool to landings, crates and trails
      });
    }
  }

  private updateVfx(dt: number): void {
    this.vfxT += dt;
    this.smokeTorches(dt);
    const pulse = 0.75 + 0.25 * Math.sin(this.vfxT * 3.3); // shared glow breathe
    const bobSpin = (g: THREE.Group | null, rate: number): void => {
      if (!g || !g.visible) return;
      g.position.y =
        (g.userData.baseY as number) + Math.sin(this.vfxT * 2.1) * 0.22;
      g.rotation.y += rate * dt;
      // breathe the glow halos so the lighting loop lives even at rest
      for (const child of g.children) {
        if (child.userData.pulse) {
          ((child as THREE.Sprite).material as THREE.SpriteMaterial).opacity =
            pulse;
        }
      }
    };
    if (this.crystalPickup && !this.crystalPickup.collected)
      bobSpin(this.crystalPickup.group, 1.7);
    if (this.clockPickup && !this.clockPickup.collected)
      bobSpin(this.clockPickup.group, 1.3);
    if (this.comboOrb && !this.comboOrb.collected)
      bobSpin(this.comboOrb.group, 1.6);
    for(const gem of this.colouredGemPickups){gem.group.visible=!gem.collected&&!this.runMode;if(gem.group.visible)bobSpin(gem.group,1.35);}
    if (this.comboGem) bobSpin(this.comboGem.group, 2.0);
    bobSpin(this.gemG, 2.4);
    // ambient glints drip off whatever magic is live (tinted to the pickup)
    this.glintT -= dt;
    if (this.glintT <= 0) {
      this.glintT = 0.2;
      const anchors: { p: THREE.Vector3; c: number }[] = [];
      for(const gem of this.colouredGemPickups)if(!gem.collected)anchors.push({p:gem.group.position,c:COLOURED_GEMS[gem.colour].tint});
      if (
        this.crystalPickup &&
        !this.crystalPickup.collected &&
        !this.timeTrial
      )
        anchors.push({ p: this.crystalPickup.group.position, c: 0xd863f2 });
      if (this.gemG) anchors.push({ p: this.gemG.position, c: 0xaee6ff });
      if (anchors.length > 0) {
        const a = anchors[Math.floor(Math.random() * anchors.length)];
        this.spawnGlint(
          a.p.x + (Math.random() - 0.5) * 1.6,
          a.p.y + (Math.random() - 0.5) * 1.9,
          a.p.z + (Math.random() - 0.5) * 1.6,
          0.9 + Math.random() * 0.5,
          { color: a.c, vy: 0.5 + Math.random() * 0.7 },
        );
      }
    }
    for (const g of this.glints) {
      if (g.life <= 0) continue;
      g.life -= dt;
      if (g.life <= 0) {
        g.spr.visible = false;
        continue;
      }
      // drift outward + up; the shower decelerates as it fans (air drag feel)
      g.spr.position.x += g.vx * dt;
      g.spr.position.y += g.vy * dt;
      g.spr.position.z += g.vz * dt;
      const drag = Math.max(0, 1 - 2.2 * dt);
      g.vx *= drag;
      g.vz *= drag;
      const prog = 1 - g.life / g.max;
      // pop flares grow fast then shrink; sparkles ease in-out; both fade at end
      const k = g.pop
        ? prog < 0.25
          ? prog / 0.25
          : 1 - (prog - 0.25) / 0.75
        : Math.sin(prog * Math.PI);
      const s = g.scale * k;
      g.spr.scale.set(s, s, 1);
      (g.spr.material as THREE.SpriteMaterial).rotation += g.spin * dt;
    }
  }

  private enemyGroup(kind: EnemyKind): EnemyVisual {
    const visual = createEnemyVisual(kind);
    this.root.add(visual.group);
    return visual;
  }

  // Patrols a0..a1 along `axis` at the given cross coordinate (the Enemy
  // struct's x0/x1 are axis-generic bounds — see its comment). `kind` picks
  // the foe's look, movement pattern, and which attacks defeat it.
  private enemy(
    a0: number,
    a1: number,
    deckY: number,
    cross: number,
    speed: number,
    axis: "x" | "z" = "x",
    kind: EnemyKind = "grunt",
    options: EnemyOptions = {},
  ): void {
    const { terrainSupports = false } = options;
    const visual = this.enemyGroup(kind);
    const { group, body } = visual;
    // snap to real ground (wavy jungle floors), then remember it for resets
    const mid = (a0 + a1) / 2;
    const gx = axis === "z" ? cross : mid;
    const gz = axis === "z" ? mid : cross;
    const aloft = options.aloft === true || kind==="railRider";
    const gy = kind === "skimmer" ? this.swimmingSurfaceAt(gx, gz) ?? deckY :
      aloft ? deckY : this.enemyRestSurface(gx, gz, deckY);
    group.position.set(gx, gy, gz);
    group.userData.baseY = gy;
    if (ENEMY_ROSTER[kind].movement === "post") {
      a0 = a1 = mid;
    }
    const enemy: Enemy = {
      group,
      box: new THREE.Box3(),
      alive: true,
      x0: a0,
      x1: a1,
      dir: 1,
      speed,
      axis,
      kind,
      attackSign: options.attackSign, omni:options.omni,
      mind: new EnemyMind(),
      signal: ["mortar","pulse","dropper","skimmer","bounder","pounce","swoop","fuse","intercept","disc","seeker","nest","duelist","spinner","sentry","burst","shover","striker","airlane","jet","roadblock","sideswipe","railRider"].includes(kind) ? new EnemySignal(this.root) : undefined,
      slamKill: true,
      state: ENEMY_ROSTER[kind].start,
      stateT: 0,
      baseY: gy,
      terrainSupports,
      cross,
      body,
      visual,
      vy: 0,
      spinKill: true,
      stompKill: true,
      meleeKill: true,
      touchHurt: true,
      spinRecoil: false,
      windup: options.windup, recovery: options.recovery,
      wake: options.wake,
      asleep: options.wake !== undefined,
      headStart: options.phase,
      cycle: options.cycle,
      aloft: options.aloft,
    };
    this.enemies.push(enemy);
    if (kind === "carrier") {
      enemy.bot = newCarrier([a0, a1]);
      const carry = options.carry ?? "wood";
      this.crate(gx, gy + CARRIER.lift, gz, carry === "wood" ? undefined : carry, { noAuto: true, currentLayout: true });
      enemy.cargo = this.crates[this.crates.length - 1];
      enemy.cargo.cargo = enemy.cargo.held = true;
      enemy.group.rotation.y = axis === "z" ? 0 : Math.PI / 2;
      carryBox(enemy, true);
    }
  }

  /** Shoved back, a cargo bot goes no further than the next wall, box or step up. */
  private stopsCarrier(e: Enemy): boolean {
    const {box, size, ahead} = CARRIER_BODY, middle = ahead.ray.origin.copy(e.group.position).setY(e.baseY + .9);
    box.setFromCenterAndSize(middle, size);
    if (this.walls.some(wall => wall.intersectsBox(box))) return true;
    if (this.crates.some(c => c.alive && !c.pending && !c.held && c.box.intersectsBox(box))) return true;
    ahead.ray.direction.set(0, 0, 0)[e.axis === "z" ? "z" : "x"] = Math.sign(e.bot!.away) || 1;
    ahead.far = size.x / 2 + .03;
    return ahead.intersectObjects(this.groundMeshes, false).length > 0;
  }
  /** How far a cargo bot could be shoved along its lane before the floor ends (m, along its axis). */
  private laneFloor(e: Enemy): [number, number] {
    const key = e.axis === "z" ? "z" : "x", at = e.group.position.clone(), ends: [number, number] = [e.x0, e.x1];
    for (const side of [0, 1]) for (let far = .25; far <= 12; far += .25) {
      at[key] = ends[side] + (side ? .25 : -.25);
      const floor = this.nearbyFloorY(at.x, at.z, e.baseY);
      if (floor === null || Math.abs(floor - e.baseY) > .3) break;
      ends[side] = at[key];
    }
    return ends;
  }

  // Restore a foe's pose + FSM to its starting state (respawn / checkpoint).
  private resetEnemyVisual(e: Enemy): void {
    e.state = ENEMY_ROSTER[e.kind].start;
    e.mind = new EnemyMind();
    // Never sweep a landing lid from its last location before a reset.
    e.box.makeEmpty();
    e.signal?.hide();
    e.stateT = 0;
    e.vy = 0;
    e.dir = 1;
    if (e.homePosition) e.baseY = e.homePosition.y;
    e.group.position.y = e.baseY;
    e.group.rotation.set(0, 0, 0);
    e.group.scale.setScalar(1);
    e.shell = undefined;
    e.attackBox?.makeEmpty();
    e.visual.reset();
    resetEnemySounds(e);
    e.spinKill = e.stompKill = e.meleeKill = e.touchHurt = true;
    e.spinRecoil = false;
    this.startEnemyRound(e);
  }

  /** Puts an enemy at the start of its round: asleep, if it waits for him, and otherwise as far into it as it was authored. */
  private startEnemyRound(e: Enemy): void {
    e.asleep = e.wake !== undefined;
    if (ENEMY_ROSTER[e.kind].movement === 'lane') this.faceDir(e,1);
    e.roundT = e.cycle && (e.kind === "sentry" || e.kind === "burst") ? 0 : undefined;
    if (e.bot) {
      e.bot = newCarrier(e.bot.floor);
      e.group.rotation.y = e.axis === "z" ? 0 : Math.PI / 2;
      if (e.cargo) { e.cargo.held = true; e.bot.had = e.cargo.alive; }
      carryBox(e, true);
    }
    if (e.headStart) {
      // What it has behind it when the round begins it did with nobody near: so it begins alike wherever he has fallen.
      const he = this.playerPos.clone();
      this.playerPos.set(e.group.position.x, e.group.position.y + 1000, e.group.position.z);
      // Phase describes the pose at which it waits. Advance on the live
      // support path, then freeze at that position until the first wake.
      e.asleep = false;
      try {
        for (let n = Math.round(e.headStart / CONST.fixedStep); n > 0; n--)
          this.advanceEnemy(e, CONST.fixedStep);
      } finally {
        this.playerPos.copy(he);
        e.asleep = e.wake !== undefined;
      }
    }
    this.stepEnemy(e,0);
    carryBox(e, true);
    this.updateEnemyVisual(e,0,0);
    updateCombatBoxes(e);
    clipMeleeToCover(e,this);
    e.signal?.update(e,this);
  }

  // Facing yaw for an axis-bound walker given travel direction.
  private faceDir(e: Enemy, d: number): void {
    e.group.rotation.y =
      e.axis === "z"
        ? d > 0
          ? 0
          : Math.PI
        : d > 0
          ? Math.PI / 2
          : -Math.PI / 2;
  }

  private patrolStep(e: Enemy, dt: number): boolean {
    const key = e.axis === "z" ? "z" : "x";
    e.group.position[key] += e.dir * e.speed * dt;
    let bounced = false;
    if (e.group.position[key] > e.x1) {
      e.group.position[key] = e.x1;
      e.dir = -1;
      bounced = true;
    } else if (e.group.position[key] < e.x0) {
      e.group.position[key] = e.x0;
      e.dir = 1;
      bounced = true;
    }
    if (e.x0 === e.x1) e.dir = 1;
    // Facing eases independently of travel. A patrol still returns on the
    // authored step and keeps its exact period on either axis.
    const yaw = key === "z" ? (e.dir > 0 ? 0 : Math.PI) : e.dir * Math.PI / 2;
    if (dt) faceYaw(e, yaw, dt, e.kind === "turtle" || e.kind === "stompOnly" ? 8 : 14);
    return bounced;
  }

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (!e.alive) {
        if (e.bot && e.group.visible) {
          // The original robot squashes for seven ticks, or tumbles for
          // as long as its existing bowling flight remains in the world.
          e.stateT+=dt;
          this.updateEnemyVisual(e,dt,0);
          if(e.flungT===undefined&&e.stateT>=.12)e.group.visible=false;
        }
        if (e.shell?.bounceT !== undefined) {
          e.shell.bounceT += dt;
          this.updateEnemyVisual(e,dt,0);
          if (e.shell.bounceT >= .45) e.shell.bounceT = undefined;
        }
        continue;
      }
      if (e.asleep) {
        if (!this.enemyTargetLive || e.homePosition!.distanceToSquared(this.playerPos) >= e.wake! ** 2) continue;
        e.asleep = false;
      }
      const speed = this.advanceEnemy(e, dt);
      this.updateEnemyVisual(e,dt,speed);
      updateCombatBoxes(e);
      clipMeleeToCover(e,this);
      e.signal?.update(e,this);
      // Shoved out over the edge with its last strength, a cargo bot goes overboard.
      if (e.state === "overboard") {
        const over = new THREE.Vector3(0, 2.5, 0);
        over[e.axis === "z" ? "z" : "x"] = e.bot!.away * 5;
        this.killEnemy(e, over);
      }
    }
  }

  /** Shared by authored phase and live play so even a patrol starting
   * halfway up a slope is seated on the same floor on every retry. */
  private advanceEnemy(e: Enemy, dt: number): number {
    const p = e.group.position, x = p.x, z = p.z;
    this.stepEnemy(e, dt);
    if (e.terrainSupports && !e.aloft && FOLLOWS_LANE_FLOOR.has(e.kind) &&
        (x !== p.x || z !== p.z)) {
      const lift = p.y - e.baseY;
      const floor = this.nearbyFloorY(p.x, p.z, e.baseY);
      if (floor === null || Math.abs(floor - e.baseY) > .48) {
        p.x = x;
        p.z = z;
        e.dir *= -1;
      } else e.baseY = floor;
      p.y = e.baseY + lift;
    }
    // Seat cargo once, after accepting or rejecting the move. Its delta
    // carries a rider standing on the crate through this same step.
    if (e.bot) carryBox(e);
    return dt > 0 ? Math.hypot(p.x - x, p.z - z) / dt : 0;
  }

  /** The final state on this step owns the flags, including the very first
   * frame of an attack or recovery. Combat shapes follow the resulting pose. */
  private stepEnemy(e: Enemy, dt: number): void {
    const attacks = ENEMY_ROSTER[e.kind].attacks;
    e.spinKill = attacks.includes('spin');
    e.stompKill = attacks.includes('stomp');
    e.meleeKill = attacks.includes('slide');
    e.touchHurt = true;
    e.spinRecoil = false;
    e.mind.observe(this.playerPos,dt);
    switch (e.kind) {
      case 'stompOnly': if(stepStompOnly(e,dt))this.patrolStep(e,dt); break;
      case 'airlane': stepAirlane(e,this,dt); break;
      case 'grunt': case 'turtle': case 'spiker': case 'slider':
        e.stateT+=dt;
        this.patrolStep(e,dt);
        break;
      case 'guard': stepGuard(e,this,dt); break;
      case 'sideswipe': stepSideswipe(e,this,dt); break;
      case 'railRider': stepRailRider(e,this,dt); break;
      case 'roadblock': stepRoadblock(e,this,dt); break;
      case 'striker': stepStriker(e,this,dt); break;
      case 'shover':
        stepReach(e,this,dt);
        break;
      case 'dropper': stepDropper(e,this,dt); break;
      case 'shutters': this.patrolStep(e,dt); stepShutters(e,dt); break;
      case 'bounder': stepBounder(e,this,dt); break;
      case 'fuse': stepFuse(e,this,dt); break;
      case 'duelist': stepDuelist(e,this,dt); break;
      case 'nest': stepNest(e,this,dt); break;
      case 'cable': stepCable(e,this,dt); break;
      case 'pounce': stepPounce(e,this,dt); break;
      case 'intercept': stepIntercept(e,this,dt); break;
      case 'swoop': stepSwoop(e,this,dt); break;
      case 'runner': stepRunner(e,this,dt); break;
      case 'orbit': stepOrbit(e,this,dt); break;
      case 'crossing': stepCrossing(e,this,dt); break;
      case 'antiAir': stepAntiAir(e,this,dt); break;
      case 'jet': stepJet(e,this,dt); break;
      case 'press': this.patrolStep(e,dt); stepPress(e,dt); break;
      case 'pulse': stepPulse(e,this,dt); break;
      case 'sentry': case 'burst':
        if(stepSentry(e,this,dt,this.enemyCanAim(e),this.labRearReach(e)))this.spawnProjectile(e,e.mind.origin,e.mind.target);
        break;
      case 'disc': if (stepDisc(e,this,dt)) this.fireCounterShot(e); break;
      case 'seeker': if (stepSeeker(e,this,dt)) this.fireCounterShot(e); break;
      case 'spinner': stepSpinner(e,dt); break;
      case "carrier": {
        const key = e.axis === "z" ? "z" : "x", was = e.group.position[key];
        stepCarrier(e, dt, this.playerPos);
        if (e.state === "reel" && e.group.position[key] !== was && this.stopsCarrier(e)) e.group.position[key] = was;
        break;
      }
      case "skimmer": stepSkimmer(e, this, dt); break;
      case 'sweeper': stepSweeper(e,this,dt); break;
      case "mortar": {
        const duration = stepMortar(e, this, dt, this.enemyCanAim(e));
        if (duration) this.spawnProjectile(e, e.mind.origin, e.mind.target, duration);
        break;
      }
    }
    e.slamKill = attacks.includes('slam') && (e.kind === 'press' || e.meleeKill);
  }

  // The wharf gives a 360° post twelve metres of live space after the
  // player passes it. Its warned line and released orbs must end before
  // the next lesson, even when approached without a respawn.
  private labRearReach(e:Enemy):number {
    return this.id==='enemy-lab'?(e.omni?12:0):Infinity;
  }
  private enemyCanAim(e:Enemy):boolean {
    return this.playerPos.z>e.group.position.z-this.labRearReach(e);
  }

  /** Inspector walls can move while the timeline is paused. Refit only the
   * projection and its rendered stream, preserving the current combat tick. */
  refreshJetCover(e: Enemy): void {
    if(e.kind==='burst')reclipLaserCover(e,this);
    else if(e.kind==='jet')reclipJetCover(e,this);
    else return;
    this.updateEnemyVisual(e,0,0);
    e.signal?.update(e,this);
  }

  private updateEnemyVisual(e: Enemy, dt: number, speed: number): void {
    const m=e.mind;
    e.visual.update(dt,{
      state:e.state,stateTime:e.shell?.bounceT ?? (e.shell ? 1 : e.stateT),time:this.time,
      speed,verticalVelocity:e.vy,warning:m.warning,omni:e.omni,aimPitch:m.pitch,blades:m.blades,
      guardRecoil:m.recoil,holding:e.cargo?.held && e.cargo.alive,aloft:e.aloft,
      alive:e.alive,flung:e.flungT!==undefined,burning:e.cargo?.fuse!==undefined,
      drone:e.kind==='nest'?DRONE_OFFSET.subVectors(m.origin,e.group.position):undefined,droneYaw:m.pathDirection,
      windup:e.windup,recovery:e.recovery,cycle:e.cycle,locked:m.locked,volley:m.volley,flight:m.pathPhase,
      lookYaw:Math.atan2(this.playerPos.x-e.group.position.x,this.playerPos.z-e.group.position.z)-e.group.rotation.y,
      alert:e.asleep ? 0 : Math.max(0,1-e.group.position.distanceTo(this.playerPos)/7),
    });
    updateEnemySounds(e,dt,speed,this.playerPos);
  }
  /** Sample the launch socket at the simulation pose, including recoil. */
  enemyMuzzle(e: Enemy): THREE.Vector3 {
    this.updateEnemyVisual(e, 0, 0);
    const muzzle = SENTRY_MUZZLE;
    if (!e.visual.getMuzzlePosition(muzzle)) muzzle.set(
      e.group.position.x + Math.sin(e.body.rotation.y) * .8, e.group.position.y + .72,
      e.group.position.z + Math.cos(e.body.rotation.y) * .8);
    return muzzle;
  }

  private fireCounterShot(e:Enemy):void {
    const muzzle=this.enemyMuzzle(e), m=e.mind;
    // An animated muzzle must clear both sides of any crate or wall
    // that arrived after lock. No phantom shot, discharge or recoil.
    if (!this.enemyTargetLive || this.projectilePathBlocked(SENTRY_ORIGIN.copy(e.group.position).setY(muzzle.y),muzzle) ||
        this.projectilePathBlocked(muzzle,m.target)) {
      enter(e,'cooldown');
      m.locked=false;
      m.volley=0;
      return;
    }
    this.spawnProjectile(e,muzzle,m.target);
  }

  projectilePathBlocked(
    from: THREE.Vector3,
    to: THREE.Vector3,
  ): boolean {
    PROJECTILE_PATH_DIR.subVectors(to, from);
    const distance = PROJECTILE_PATH_DIR.length();
    if (distance <= 1e-6) return false;
    PROJECTILE_PATH_DIR.multiplyScalar(1 / distance);
    PROJECTILE_PATH_RAY.set(from, PROJECTILE_PATH_DIR);
    for (const wall of this.walls) {
      const hit = PROJECTILE_PATH_RAY.intersectBox(wall, PROJECTILE_PATH_HIT);
      if (hit && hit.distanceTo(from) <= distance + 0.28) return true;
    }
    for(const crate of this.crates){
      if(!crate.alive||crate.pending)continue;
      const hit=PROJECTILE_PATH_RAY.intersectBox(crate.box,PROJECTILE_PATH_HIT);
      if(hit&&hit.distanceTo(from)<=distance+.12)return true;
    }
    PROJECTILE_PATH_RAYCASTER.set(from, PROJECTILE_PATH_DIR);
    PROJECTILE_PATH_RAYCASTER.near = 0.05;
    PROJECTILE_PATH_RAYCASTER.far = distance + 0.28;
    return PROJECTILE_PATH_RAYCASTER.intersectObjects(this.groundMeshes, false)
      .length > 0;
  }

  private spawnProjectile(
    owner: Enemy,
    from: THREE.Vector3,
    target: THREE.Vector3,
    lobTime?: number,
  ): void {
    const dir = target.clone().sub(from);
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
    if (lobTime) aimLob(dir, from, target, lobTime);
    else dir.normalize().multiplyScalar(SENTRY_FIREBALL_SPEED);
    const mode = owner.kind==='disc'||owner.kind==='seeker'?owner.kind:undefined;
    const mesh = mode==='disc'?createDisc(dir):mode==='seeker'?createSeeker(dir):new SentryFireball(dir, this.time * 3.7);
    mesh.position.copy(from);
    this.root.add(mesh);
    this.projectiles.push({
      mesh, previous:from.clone(),
      vel: dir,
      life: mode==='disc'?2.4:mode==='seeker'?2.6:lobTime ??
        (owner.omni&&dir.z<0?Math.min(3.4,(owner.group.position.z-this.labRearReach(owner)-from.z)/dir.z):3.4),
      lob: !!lobTime, mode,
      box: new THREE.Box3(),
      owner,
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      const step = Math.min(pr.life, dt);
      pr.life -= step;
      pr.previous.copy(pr.mesh.position);
      if (pr.mode==='seeker')steerSeeker(pr,this,step);
      pr.mesh.position.addScaledVector(pr.vel, step);
      if (pr.lob) {
        pr.mesh.position.y -= .5 * LOB_GRAVITY * step ** 2;
        pr.vel.y -= LOB_GRAVITY * step;
        pr.mesh.quaternion.setFromUnitVectors(SHOT_FORWARD, SHOT_DIRECTION.copy(pr.vel).normalize());
      }
      pr.mesh.update(step);
      pr.box.setFromCenterAndSize(pr.mesh.position, SHOT_SIZE);
      const blocked = pr.mesh.position.y < this.killY - 4 ||
        this.projectilePathBlocked(pr.previous, pr.mesh.position);
      if (pr.mode==='return' && !blocked && pr.owner.alive && this.enemyTargetLive &&
          pr.owner.box.distanceToPoint(pr.mesh.position)<=.3) {
        // Only a real arrival scores. Removing the owner disposes its
        // one in-flight disc, including this entry, exactly once.
        if (this.killEnemy(pr.owner)) this.bowlingHits++;
        continue;
      }
      if (blocked || pr.life <= 1e-6 || ((pr.mode || pr.lob) && !this.enemyTargetLive)) {
        if (pr.lob && !blocked && mortarLands(pr,this)) {
          enter(pr.owner, "burst");
          const at = pr.mesh.position;
          puffs.burst("enemyPoof", at.x, at.y, at.z, {});
        }
        this.removeProjectile(i);
      }
    }
  }

  /** The solid wheel reverses once. A guided ring breaks on interception. */
  parryProjectile(index:number):void {
    const pr=this.projectiles[index];
    if(pr.mode==='disc')returnDisc(pr);
    else if(pr.mode==='seeker'||pr.mode==='straight')this.removeProjectile(index);
  }

  // Clear every in-flight sentry orb (respawn / level switch).
  clearProjectiles(): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--)
      this.removeProjectile(i);
  }

  private clearProjectilesFrom(owner: Enemy): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--)
      if (this.projectiles[i].owner === owner) this.removeProjectile(i);
  }

  private removeProjectile(index: number): void {
    const pr = this.projectiles[index];
    if (!pr) return;
    if (pr.owner.alive && (pr.owner.state === "flight" || pr.owner.state === "fire")) {
      if (pr.lob) {
        pr.owner.mind.locked=false;
        pr.owner.signal?.hide();
        enter(pr.owner, "cooldown");
      }
    }
    pr.mesh.dispose();
    this.projectiles.splice(index, 1);
  }

  // Remove a single orb by index (the player caught it — see player collision).
  popProjectile(index: number): void {
    this.removeProjectile(index);
  }

  // Complete fruit asset; collection rules retain their existing data IDs.
  pickup(x: number, y: number, z: number): void {
    // The legacy editor proxy is retained for capture; live contact uses the
    // character silhouette and MILK_SIZE in Player.
    const mesh = milkBlob(MILK_SIZE, this.pickups.length);
    mesh.position.set(x, y, z);
    mesh.userData.baseY = y;
    // Each turns on its own beat (the golden angle apart), so a row never spins in step.
    mesh.userData.spinPhase = this.pickups.length * 2.39996;
    this.root.add(mesh);
    this.pickups.push({
      mesh,
      alive: true,
      box: new THREE.Box3().setFromCenterAndSize(
        mesh.position.clone(),
        new THREE.Vector3(1.2, 1.5, 1.2),
      ),
    });
  }

  private fruitRow(z0: number, z1: number, y: number, n: number, x = 0): void {
    for (let i = 0; i < n; i++) {
      this.pickup(
        x,
        y,
        THREE.MathUtils.lerp(z0, z1, n === 1 ? 0 : i / (n - 1)),
      );
    }
  }

  // A distinct blue box that sits on the deck like a normal crate. Spin or
  // stomp it (bumping is a wall) to bank the checkpoint; its trigger matches
  // the box, so it can be dodged rather than being an unmissable gate.
  private checkpoint(deckY: number, z: number, x = 0, currentLayout = false): void {
    const size = CRATE_SIZE; // same footprint as every other crate now
    const gy = this.floorY(x, z, deckY);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(size, size, size),
      new THREE.MeshLambertMaterial({
        color: 0xffffff,
        emissive: 0x123049,
        map: this.cpTexture(),
      }),
    );
    const art = createCrateArt('checkpoint', size);
    (mesh.material as THREE.Material).visible = false; mesh.add(art.root);
    mesh.position.set(x, gy + size / 2, z);
    mesh.userData.crateLayoutRevision = currentLayout ? 1 : 0;
    this.root.add(mesh);
    const box = new THREE.Box3().setFromCenterAndSize(
      mesh.position.clone(),
      new THREE.Vector3(size, size, size),
    );
    this.checkpoints.push({
      mesh,
      art,
      box,
      active: false,
      spawnPos: new THREE.Vector3(x, gy + 0.1, z),
      savedAlive: [],
      savedPending: [],
      savedBangUsed: [],
      savedHitsRemaining: [],
      savedSpinBridges: [],
      savedCratesBroken: 0,
      savedFruit: 0,
      savedPoints: 0,
    });
  }

  // Level 6, "The Flats": a gigantic featureless slab for movement testing.
  // No gaps, no hazards, no finish — walls only at the far perimeter, so
  // there is nothing to fall off. Marker posts along the axes give bearings.
  private buildFlats(): void {
    this.skyPreset = "day"; // the test course reads best in full light
    // Tropical resort noon over an endless blacktop lot: high sun, turquoise
    // horizon haze, parking-bay stripes to give the eye a texel scale.
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff }); // asphalt is full-colour
    // The Flats now floats as an elevated SKY-DECK over the sunset cloud sea:
    // a narrow-ish runway lifted to y=E, so past the deck edges you look DOWN
    // onto the below-horizon cloud detail instead of endless asphalt. Skate off
    // an edge and you drop into the sea (respawn).
    const E = 90; // deck elevation over the sea
    this.spawnPos.set(0, E + 0.1, 40);
    this.killY = E - 28; // below the deck: skate off the edge and you splash in
    // The run does not stop at the rail garden any more: the deck opens out
    // into the pipe park at its far end, and the line is drawn past THAT.
    this.finishZ = -420;
    this.endWallZ = -450;
    this.theme = {
      skyTop: "#159ecd",
      skyBottom: "#c9f0e4",
      sunColorHex: "#fff8dc",
      sunU: 0.68,
      sunV: 0.14,
      stars: false,
      fog: 0xbee8dd, // turquoise haze
      // The run is 460 units end to end now, so the haze has to reach: at the
      // old 320 the pipe park was a ghost from halfway down the runway. 400 is
      // the play draw distance, so this fades things out exactly as they clip.
      fogNear: 110,
      fogFar: 400,
      hemiSky: 0xeafcff,
      hemiGround: 0x94a294,
      hemiI: 1.2,
      sunColor: 0xfff6dc,
      sunI: 1.55,
    };
    // a finite runway deck (was a 4km lot); no 2km perimeter walls — the edges
    // just drop away to the sea on both sides.
    this.slab("the flats", 100, -250, E, 84, mat, false, 0, "asphalt");
    // --- wallride walls: tall faces just west of spawn. Skate at one, ollie (X)
    // and HOLD GRIND (E) to stick and ride along it, jump to kick off. Two
    // parallel walls let you transfer wall-to-wall. Doubled height (10) so the
    // wallie pop has room to climb the face.
    this.wall(-16, 0, 1.2, 70, E, 10);
    this.wall(-32, 0, 1.2, 70, E, 10);
    // a cross wall to the NE, for wallriding along the other axis
    this.wall(12, 28, 34, 1.2, E, 10);

    // --- rail garden: practice lines just south of spawn -------------------
    const V = (x: number, y: number, z: number): THREE.Vector3 =>
      new THREE.Vector3(x, y, z);
    // flat starter rail (0.9 above the deck: crates on the line DO clip a
    // grinder)
    const flatRail = new Rail([V(5, E + 0.9, -25), V(5, E + 0.9, -85)]);
    // sloped rail: grind it up to a high dismount (or bomb it back down)
    const slopeRail = new Rail([V(12, E + 0.9, -25), V(12, E + 6.5, -95)]);
    // three staggered parallel rails — hop rail-to-rail without touching down
    const parA = new Rail([V(-6, E + 0.9, -25), V(-6, E + 0.9, -110)]);
    const parB = new Rail([V(-10, E + 0.9, -40), V(-10, E + 0.9, -125)]);
    const parC = new Rail([V(-14, E + 0.9, -55), V(-14, E + 0.9, -140)]);
    for (const r of [flatRail, slopeRail, parA, parB, parC]) {
      this.rails.push(r);
      this.root.add(r.object);
    }
    // crates in the lanes between the parallel rails (smash practice)
    for (let z = -48; z >= -108; z -= 12) {
      this.crate(-8, E, z);
      this.crate(-12, E, z + 6);
    }
    // Plain crates on the center rail punish slow grinds.
    this.crate(-10, E, -70);
    this.crate(-10, E, -100);
    // arrow crates with their classic floating fruit crate above
    this.crate(9, E, -40, "bouncy");
    this.crate(-2, E, -60, "bouncy");
    // a TNT and a nitro for blast testing, well apart
    this.crate(16, E, -60, "tnt");
    this.crate(20, E, -75, "nitro");

    // --- 6x6x6 CRATE CUBE: the stacking test rig ---------------------------
    // Six by six by six, on the flat so nothing else is in the way. Smash
    // anywhere into the base and the columns above collapse into the hole,
    // which is the settle path end to end — including the third-box-up case
    // that used to hang in the air. Every row on every face is also a
    // six-crate run, so every exposed edge is a grind line, and the ones you
    // open up by chewing into it become lines too.
    const CS = 0.96;
    const CUBE_X = 30; // clear of the rails, the ramps and the blast pair
    const CUBE_Z = -40;
    // Bottom layer FIRST: each crate seats on the one already under it.
    for (let row = 0; row < 6; row++)
      for (let col = 0; col < 6; col++)
        for (let dep = 0; dep < 6; dep++)
          this.crate(
            CUBE_X + (col - 2.5) * CS,
            E + row * CS,
            CUBE_Z + (dep - 2.5) * CS,
          );

    // --- LONG GRIND ROW: one box high, 24 long, nothing else near it -------
    // A clean line to actually ride, long enough to hold a grind through the
    // whole balance ramp rather than popping off two beats in.
    const ROW_X = 24;
    for (let i = 0; i < 24; i++) this.crate(ROW_X, E, -95 - i * CS);

    // --- BOUNCE TOWER: metal-bouncy base, wood middle, blank metal lid -----
    // Spin the wood box out of the middle and the metal slab on top drops onto
    // the arrow crate under it, which throws it straight back — and keeps
    // throwing it, at the same height, indefinitely. Standing under the slab
    // while it comes down is fatal: metal does not break and cannot be
    // stomped away.
    const TOWER_X = 16;
    const TOWER_Z = -100;
    this.crate(TOWER_X, E, TOWER_Z, "metalbounce");
    this.crate(TOWER_X, E + CS, TOWER_Z);
    this.crate(TOWER_X, E + CS * 2, TOWER_Z, "metal");

    // --- HAZARD ROW: the same idea with bombs in it ------------------------
    // Eight boxes with a nitro at 5 and a TNT at 7. It grinds like any other
    // ledge right up until it doesn't — riding onto either sets it off under
    // your feet with no fuse, so the line is a decision, not a freebie.
    const HAZ_X = 20;
    for (let i = 0; i < 8; i++)
      this.crate(
        HAZ_X,
        E,
        -95 - i * CS,
        i === 5 ? "nitro" : i === 7 ? "tnt" : undefined,
      );

    // --- ramp staircase: seven ramps of increasing steepness ---------------
    // grades 0.15 (8.5 deg) up to 1.9 (62 deg): walk, roll, and pump tests.
    const matRampF = new THREE.MeshLambertMaterial({ color: 0xaab4ba }); // skatepark concrete
    const grades = [0.15, 0.3, 0.5, 0.75, 1.0, 1.4, 1.9];
    for (let i = 0; i < grades.length; i++) {
      const x = -36 + i * 12; // spread ACROSS the narrow deck, not far off to the side
      const len = 8;
      this.ramp(
        `test ramp ${i + 1}`,
        -148,
        E,
        -148 - len,
        E + grades[i] * len,
        5,
        matRampF,
        x,
        "pavement",
      );
    }

    // --- dressing: palms lining the deck edges (elevated with the lot) ------
    for (let i = 0; i < 6; i++) {
      const z = 40 - i * 55;
      this.palm(-38, E, z, 5 + (i % 3) * 0.6, i % 2 === 0 ? 0.12 : -0.1);
      this.palm(38, E, z - 20, 5.3 - (i % 2) * 0.5, i % 2 === 0 ? -0.1 : 0.12);
    }
    for (let i = 0; i < 5; i++) {
      this.palm(-32 + i * 16, E, 70, 4.8 + (i % 2) * 0.7, 0.1 - (i % 3) * 0.08);
    }
    // Bank the rail garden and then the runway before entering the pipe yard.
    // The three side-yard enemies below provide readable separate encounters.
    this.checkpoint(E, -136);
    this.checkpoint(E, -270, 22);
    // planter islands, tucked at the deck corners (elevated with the lot)
    for (const [ix, iz] of [
      [-36, -30],
      [36, -110],
      [-34, 84],
    ] as const) {
      this.rock(ix, E, iz, 2.2);
      this.palm(ix + 2.5, E, iz + 2, 5.8, -0.12);
      this.fern(ix - 2.2, E, iz - 1.5, 1.3);
      this.fern(ix + 1.8, E, iz - 2.6, 1.1);
      this.flowers(ix - 1.5, E, iz + 2.2);
      this.planter(ix + 4, E, iz - 1);
    }
    // ...and the runway opens out into the pipe park, flush with the deck end.
    this.pipePark(E, -310);
  }

  // THE PIPE PARK: the far end of the runway opens out into a transition yard —
  // two halfpipes right up against each other (a shared coping ridge, a "W" you
  // can pump one side and drop the other), a neighbouring pair rotated 90° so
  // you can transfer between orientations, and a deep pool.
  //
  // This used to be its own level at ground height. It is the same yard, lifted
  // onto the sky-deck (baseY) and pushed down-course (dz) so it sits flush with
  // the end of the flats runway — one place instead of two. Its north perimeter
  // wall is gone: that edge is now the doorway you skate in through.
  private pipePark(baseY: number, dz: number): void {
    const ground = new THREE.MeshLambertMaterial({ color: 0xffffff }); // full-colour asphalt
    this.slab(
      "pipe park floor",
      60 + dz,
      -120 + dz,
      baseY,
      130,
      ground,
      false,
      0,
      "asphalt",
    );
    this.wall(0, -118 + dz, 130, 4, baseY, 6); // south backstop
    this.wall(64, -30 + dz, 4, 180, baseY, 6); // side rails keep you out of the sea
    this.wall(-64, -30 + dz, 4, 180, baseY, 6);

    const F = 3;
    const R = 6; // lipX = 9, coping at y = 6, each pipe 18 wide
    const lipY = R;
    // Every transition in the park is the same editor component. A straight,
    // axis-aligned, 90° half comes up on the analytic backing — full lip-trick,
    // pendulum and spine-transfer physics — and brings its own coping rails.
    const addPipe = (
      len: number,
      cross: number,
      alongZ: boolean,
      mid = 0,
    ): void => {
      this.buildVertRamp({
        t: "vertramp",
        p: alongZ ? [cross, baseY, mid + dz] : [mid, baseY, cross + dz],
        len,
        w: F,
        rise: R,
        vkind: "half",
        yaw: alongZ ? 0 : 90,
        color: "#aab4ba",
      });
    };

    // --- PAIR 1: two pipes running along Z, right up against each other -------
    // A centred at x -9, B at x +9 → their inner copings meet at x 0 (a shared
    // ridge). Troughs at x -9 and x +9.
    addPipe(40, -9, true);
    addPipe(40, 9, true);
    // fruit lines down each trough, and the level's crystal on the shared ridge
    for (const cx of [-9, 9])
      for (let z = 14; z >= -14; z -= 7) this.pickup(cx, baseY + 0.4, z + dz);
    this.crystal(0, baseY + lipY + 0.6, dz);

    // --- PAIR 2: two more pipes rotated 90° (running along X), neighbouring ----
    // C centred at z -38, D at z -56 → shared ridge at z -47. Length x -18 → 18.
    addPipe(36, -38, false);
    addPipe(36, -56, false);
    for (const cz of [-38, -56])
      for (let x = -14; x <= 14; x += 7) this.pickup(x, baseY + 0.4, cz + dz);

    // --- a few foes on the SIDE flats, clear of the pipe runs (|x| < 18) ------
    this.enemy(26, 44, baseY, -10 + dz, 4, "x", "grunt"); // patrols the east flat
    this.enemy(38, 38, baseY, -47 + dz, 0, "x", "spinner"); // blades parked off the ridge

    // --- THE POOL: the same vert part, drawn as one spine round a rounded
    // rectangle — four walls joined by curved corners, which is what "bowl
    // parts like corners" means here: a corner is just a quarter swept along a
    // filleted bend. Airs ride the TRACKED vert hang around the bends (the
    // analytic pipes can't corner; a swept spine can). The path stops 3 units
    // either side of x=0 on the north rim, and THAT GAP IS THE CHANNEL you
    // roll in through — no special-case taper, just where the spine ends.
    // R 10 to 60 degrees (lip ~5): a DEEP pool. Cresting from a flat run-up is
    // out of reach; the loop is pump the walls, pop X at the lip for the
    // tracked hang, land rolling, pump again.
    this.buildVertRamp({
      t: "vertramp",
      p: [0, baseY + 0.01, -87 + dz],
      // ordered so the sweep's lateral points OUT of the bowl
      pts: [
        [-3, 8],
        [-13, 8, 5],
        [-13, -8, 5],
        [13, -8, 5],
        [13, 8, 5],
        [3, 8],
      ],
      w: 0, // the transition starts right at the floor edge
      rise: 10,
      arc: 60,
      deck: 2.3, // pool rules: crest un-popped and you land ON the rim
      vkind: "quarter",
      color: "#aab4ba",
    });
    for (let a = 0; a < 8; a++) {
      const th = (a / 8) * Math.PI * 2;
      this.pickup(Math.cos(th) * 7, baseY + 0.4, -87 + dz + Math.sin(th) * 4.5);
    }

    // x 36, not 0. The line still lands past the pool at the south wall, but
    // NOT on the centre line: the pool's south rim stands 5 proud of the deck
    // and the backstop wall is only 10 further on, so a centred pad sat in a
    // slot too tight to even get a camera into — you met it with a wall in your
    // face. The old gate got away with it by being tall enough to see over the
    // rim; a pad a third that height cannot. 36 is on the open asphalt outside
    // the pool's ±24 footprint, with a clear sightline the length of the park.
    this.finishGate(baseY, this.finishZ, 36);
  }

  // Sky Bridge uses the same editable component and surface pipeline as every
  // source-authored course. Keep this fallback for native callers and tools.
  private buildSkyBridge(): void {
    this.buildCustom(JSON.parse(JSON.stringify(levelSources().SKY_BRIDGE_LEVEL)) as CustomLevelData);
  }

  // ---- THE NIGHTWORKS' ROCKS ----------------------------------------------
  //
  // Islands, moving stones, rocks that take turns and ridges under a rail, each
  // with its own outline as its collision. The courses built of them are level
  // data: Torchlight Trouble (docs/TORCHLIGHT_TROUBLE.md) and Guptus Eruptus.
  private buildNightworksRock(c: CustomComponent): void {
    if (!isNightworksSurface(c.dkind)) return;
    this.nightworksRocks ??= new NightworksRocks();
    const s=c.s??[5,4,5],top=c.t==="platform"?c.p[1]+s[1]/2:c.p[1];
    const yaw=THREE.MathUtils.degToRad(c.yaw??0),origin=new THREE.Vector3(c.p[0],top,c.p[2]);
    const rotateTorch=(torch:Torch):void=>{
      torch.group.position.sub(origin).applyAxisAngle(THREE.Object3D.DEFAULT_UP,yaw).add(origin);
      torch.group.rotation.y+=yaw;
      torch.lightAt.sub(origin).applyAxisAngle(THREE.Object3D.DEFAULT_UP,yaw).add(origin);
    };
    let mesh:THREE.Mesh,delta=new THREE.Vector3(),active=()=>true,nightPad:PhasePad|undefined;
    if(c.t==="mover") {
      this.mover(c.p[0],top,c.p[2],s[0],s[2],c.axis??"x",c.amp??4,c.speed??.6,c.phase??0,!!c.lit,s[1],c.travelSign??1);
      const mover=this.movers[this.movers.length-1];mesh=mover.mesh;delta=mover.lastDelta;
      mover.orbit=c.orbit; // (a rock may go round like any other deck)
      const previous=mesh.material as THREE.MeshLambertMaterial;previous.map?.dispose();previous.dispose();
      mesh.material=new THREE.MeshLambertMaterial({color:0xa98258,emissive:0x1e2638});
      if(mover.torch){const shift=new THREE.Vector3(-s[0]*.24+.55,0,-s[2]*.24+.55);mover.torch.group.position.add(shift);mover.torch.lightAt.add(shift);rotateTorch(mover.torch);}
    } else if(c.t==="phasepad") {
      this.phasePad(c.p[0],top,c.p[2],s[0],s[2],{cycle:c.cycle,phase:c.phase,beat:c.beat,beats:c.beats,amp:c.amp},s[1]);
      const pad=this.phasePads[this.phasePads.length-1];mesh=pad.mesh;active=()=>pad.on;nightPad=pad;
      const lit=pad.litMat as THREE.MeshLambertMaterial;lit.map=null;lit.color.setHex(0xa98258);lit.emissive.setHex(0x1e2638);
    } else {
      mesh=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshLambertMaterial({color:0xa98258,emissive:0x1e2638}));
      mesh.position.set(c.p[0],top-s[1]/2,c.p[2]);this.root.add(mesh);this.groundMeshes.push(mesh);
    }
    mesh.geometry.dispose();mesh.geometry=nightworksGeometry(c.dkind,s,c.yaw??0);
    if(nightPad)this.refreshPhaseGhost(nightPad); // its ghost is the rock's own shape
    mesh.name="floating rock island";mesh.userData.nightworksRock=c.dkind;
    const fallback=mesh.material as THREE.MeshLambertMaterial;
    if(c.color!==undefined)fallback.color.set(c.color);
    if(c.emissive!==undefined){fallback.emissive.set(c.emissive);fallback.emissiveIntensity=1;}
    const map=c.tex===undefined?undefined:c.tex==="solid"?null:this.surfaceTexture(c.tex);
    if(map!==undefined){
      fallback.map=map;fallback.userData.texKind=c.tex;
      if(map){const position=mesh.geometry.getAttribute("position"),uv=new Float32Array(position.count*2);
        for(let i=0;i<position.count;i++){uv[i*2]=position.getX(i)/4;uv[i*2+1]=position.getZ(i)/4;}
        mesh.geometry.setAttribute("uv",new THREE.BufferAttribute(uv,2));}
    }
    this.nightworksRocks.addSolid(mesh,delta,active);
    this.nightworksRocks.attach(mesh,c.dkind,s,new THREE.Vector3(0,-s[1]/2,0),c.yaw??0,mesh,
      {color:c.color,emissive:c.emissive,map,tex:c.tex});
  }

  private buildNightworks(): void {
    this.buildCustom(JSON.parse(JSON.stringify(levelSources().NIGHTWORKS_LEVEL)) as CustomLevelData);
  }

  private boulderGroundY(z: number): number {
    const b = this.boulder;
    if (!b) return 0;
    const t = (z - b.h0) / b.hStep;
    const i = Math.max(0, Math.min(b.heights.length - 2, Math.floor(t)));
    const f = Math.max(0, Math.min(1, t - i));
    return b.heights[i] * (1 - f) + b.heights[i + 1] * f;
  }

  private placeStartWarpPad():void {
    if(!this.gateSpec||this.startWarpPosition||this.builtFromData?.startWarpPad===false)return;
    this.root.updateMatrixWorld(true);
    const spawn=this.spawnPos, floor=this.nearbyFloorY(spawn.x,spawn.z,spawn.y);
    // Do not manufacture a platform across an intentionally unsupported spawn.
    if(floor===null||!Number.isFinite(floor)||Math.abs(floor-spawn.y)>2)return;
    const pad=createWarpPad({quiet:true,arrival:true});
    pad.group.position.set(spawn.x,floor,spawn.z);pad.group.name='level start warp pad';
    this.root.add(pad.group);this.warpPads.push(pad);
    for(const mesh of pad.solids){mesh.userData.startWarpPad=true;mesh.userData.edgeGrinding=false;mesh.userData.vert=false;this.groundMeshes.push(mesh);}
    this.startWarpOriginalSpawn=spawn.clone();
    this.startWarpPosition=new THREE.Vector3(spawn.x,floor+WARP_PAD_TOP,spawn.z);
    spawn.copy(this.startWarpPosition).y+=.12;
    this.currentSpawn.copy(spawn);
  }

  /** A chase ends wherever it got to: the finish, and the results' stage with it, are brought to that spot. Returns
   * where it stood. */
  moveFinish(x: number, y: number, z: number): { x: number; y: number; z: number } | null {
    const gate = this.gateSpec; if (!gate) return null;
    this.finishBox.translate(new THREE.Vector3(x - gate.x, y - gate.y, z - gate.z));
    this.gateSpec = { x, y, z };
    return gate;
  }

  private finishGate(deckY: number, z: number, cx = 0, yawDeg = 0): void {
    this.gateSpec = { x: cx, y: deckY, z };
    this.gateYaw = yawDeg;
    const yawR = THREE.MathUtils.degToRad(yawDeg);
    // the trigger slab (14 across the posts, 2 through) turns with the gate;
    // its AABB is exact at the cardinal angles, a safe cover in between
    const hx = Math.abs(Math.cos(yawR)) * 7 + Math.abs(Math.sin(yawR)) * 1;
    const hz = Math.abs(Math.sin(yawR)) * 7 + Math.abs(Math.cos(yawR)) * 1;
    this.finishBox.setFromCenterAndSize(
      new THREE.Vector3(cx, deckY + 15, z),
      new THREE.Vector3(hx * 2, 30, hz * 2),
    );
    if (this.isBossLevel) {
      // Encounter bosses finish on defeat. Legacy boss-labelled courses keep
      // an invisible end boundary, with no warp artwork or pad collision.
      if (!this.builtFromData?.encounter) this.finishGlow.setFromCenterAndSize(
        new THREE.Vector3(cx,deckY+1.5,z),new THREE.Vector3(hx*2,3,hz*2));
      return;
    }
    // every piece hangs off one group in gate-local space, so yaw is one turn
    const gate = new THREE.Group();
    gate.position.set(cx, deckY, z);
    gate.rotation.y = yawR;
    this.root.add(gate);
    // The quiet stone stays visible beneath the skater. The shared travel
    // presentation owns activation light and departure; finish eligibility
    // retains the authored surface/glow envelope and location.
    this.finishGlow.setFromCenterAndSize(
      new THREE.Vector3(
        cx,
        deckY + (WARP_PAD_GLOW_BASE + WARP_PAD_GLOW_TOP) / 2,
        z,
      ),
      new THREE.Vector3(
        WARP_PAD_GLOW_RADIUS * 2,
        WARP_PAD_GLOW_TOP - WARP_PAD_GLOW_BASE,
        WARP_PAD_GLOW_RADIUS * 2,
      ),
    );
    const pad = createWarpPad({quiet:true});
    gate.add(pad.group);
    this.warpPads.push(pad);
    for (const m of pad.solids) {
      m.userData.vert = false; // masonry, never a transition
      m.userData.finishPad = true; // standing on THIS is what ends the run
      // (the finish of a hill road is a line across it: there is no stone under the asphalt for him to ride up onto)
      if (!this.builtFromData?.downhill) this.groundMeshes.push(m);
    }
    // No relic scoreboard here. The floating crystal/gem pair belonged to the
    // old checkered gate — they hung off its crossbar. The warp pad is the
    // whole marker now, and the haul is already read off the HUD counters.
  }
}
