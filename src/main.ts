// First, so its upload watch is in place before any module creates a texture.
import { decodedImageDiagnostics, standsInForDecodedImage } from './decodedImageRelease';
import { t as gameText } from './i18n';
import { makeSkyTexture } from './proceduralSky';
import { releaseImageUrl } from './releaseImageUrls';
import {GameplayAnimationPresentation,gameplayAnimationDocument,prepareGameplayAnimationAssets} from './gameplayAnimationScheme';
import { createSkystreamSun } from './skystreamSun';
import { installBananaBaySkySun } from './bananaBaySkySun';
import { takeStartupDebugToggle, presentStartupFrame, finishStartup, failStartup, startupFailed } from "./startupScreen";
// Every built-in level's source: the game reads the registry from here on.
// Keep it ahead of the imports that reach the toolkit (src/levelSources.ts).
import './builtinLevels';
import { createSoundTraceHud } from './soundTraceHud';
import {BoulderChaseCamera} from './boulderChase';
import { DownhillCamera } from './downhill/camera';
import { DownhillEffects } from './downhill/effects';
import { DownhillSound } from './downhill/sound';
import {CameraHandOver,CameraQuake} from './cameraHandOver';
import {CrackedDisplay} from './crackedDisplay';
import {CarlisleSceneryCamera} from './carlisleSceneryCollision';
import {LaunchCamera} from './launchCamera';
import { requestedTool } from "./toolRoutes";
import { debugLevelMenu } from './debugLevelMenu';
import { createSecondaryTextPanel } from "./secondaryTextPanel";
import { startGameUpdateChecks } from "./gameUpdate";
import { stabilityReport } from './stabilityReport';
import { rooAtlasDiagnostics } from './roo-type/atlas';
import { menuAssetsReady } from './roo-type/menuAssets';
import { holdSceneryLoads, releaseSceneryLoads, sceneryLoadsHeld, whenSceneryLoadsMayStart } from './sceneryLoadHold';
import { sceneryDecoderDiagnostics } from './sceneryTextureLoader';
import { installShadowTextureCleanup } from "./shadowTextureCleanup";
import { installHomeScreen } from "./homeScreen";
import { resizeRendererSurface } from "./render-quality/surfaceSize";
import { prepareWorldFrame, finishWorldFrame } from "./render-quality/worldFrame";
import { releaseLostGraphicsResources } from './lostGraphicsResources';
import { GraphicsResidency } from './graphicsResidency';
import { GraphicsRecovery } from "./graphicsRecovery";
import { installContextResourceRecovery } from "./contextResourceRecovery";
import { warmSkinBoundsKernel, skinBoundsKernelDiagnostics } from './character/skinBoundsKernel';
import { configureCityAssetRenderer } from "./cityAssets";
import {configureWarehouseAssetRenderer} from './warehouseTextureLoader';
import { addSkateReviewClips, loadSkateReviewCatalog, skateBoardVisibleAt, withSkatePresentationRig } from './animation/skateCatalog';
import { BoardScribblePreview } from './skateReferenceLab/boardScribble';
import { Halfpipe } from './halfpipe';
import { MenuRewardsPresentation } from "./menuPresentation";
import { mapSkateboardSettings } from "./skateboard/mapSettings";
import { isCompetitionLevel, competitionCourse } from './competition/courses';
import { JungleCupEvent, COMPETITION_TUNING, COMPETITORS, JUDGES } from "./competition/event";
import { CompetitionPresentation, type CompetitionAction } from "./competition/presentation";
// Entry point: renderer, Crash-style corridor camera, and the deterministic
// fixed-step game loop.

import * as THREE from "three";
import { StormReplayHint } from './stormDialogue/replayHint';
import { DEFAULT_STORM_TAKE, stormTake, type StormTake } from './stormDialogue/takes';
import { installSkyProjection } from "./skyProjection";
import { CloudPathPass } from "./cloudPathPass";
import {DesertHeatMirage} from './desertHeatMirage';
import {FlameHeatDistortion} from './flameHeatDistortion';
import {DESERT_SHADOW_HALF,isDesertCanyonLevel,snapDesertShadowFocus} from './desertLighting';
import {StormSquall} from './stormSquall';
import { SEA_SKY_ART, SEA_SKY_CONTENT_FRACTION } from "./seaBackdrop";
import { SKY_PRESETS, resolveLevelAtmosphere, atmosphereColor, atmosphereColorHex } from "./levelAtmosphere";
import { DrownedCrownLighting } from "./drownedCrownLighting";
import { RoadLight } from "./roadLight";
import { hushThunder } from "./thunder";
import { MapIslandLighting } from "./mapIslandLighting";
import {motuHeatLook} from "./motuLighting";
import {configureBlockworksAssetRenderer} from './blockworksModelLoader';
import { configureJungleAssetRenderer } from "./jungleAssets";
import { installSceneryShadowPass } from "./sceneryShadowPass";
import { afterPresentationPaint, presentationAssets, warmPresentationTextures, warmPresentationScene, waitForPresentationGpu } from "./presentationLoading";
import { LoadingVortexPresentation } from './loadingVortex';
import { loadingTitleAtlasUrl } from './loadingTitle';
import { forgetRetiredFeatureData, installLocalResetListener } from "./localGameStorage";
import { FIRST_LEVEL_ID, OPENS_NEW_GAME, firstSteps } from "./firstSteps";
import type { Coach } from "./coach/coach";
import { coachFor } from "./coach/courses";
import { CoachScreen } from "./coach/screen";
import { Input } from "./input";
import { requiresTerrainSupportBuildCheck } from "./terrainSupportBudget";
import {
  Level,
  LevelEntry,
  CustomLevelData,
  DEFAULT_LEVEL_ID,
  defaultLevel,
  setEditorBuild,
  levelList,
  isOverridden,
  findLevel,
  saveUserLevel,
  deleteUserLevel,
  isBuiltin,
  restoreBuiltin,
  adoptLegacyLevels,
  starterCustomLevel,
  normalizeCustomLevelData,
  borrowedValidatedLevelData,
  parseCustomLevelJson,
  registerLevelSource,
  newLaneCursor,
  userLevelStorageHealthy,
  DEFAULT_SKY,
  type SkyPreset,
} from "./level";
import {
  Player,
  type PlayerRunState,
  type PlayerWorldFruitSnapshot,
} from "./player";
import { UI, type HudState } from "./ui";
import type { Opponent } from "./enemies/labHud";
import { GameFlowUI, type ResultsScreenState } from "./gameFlowUI";
import {
  WorldMapController,
  type WorldMapSection,
} from "./worldMapController";
import { WorldMapUI } from "./worldMapUI";
import { oceanTuning } from "./oceanTuning";
import type { WaterStudioHandle } from "./waterstudio";
import { inputPrompts } from "./inputPrompts";
import { GameInterfaceSurface } from "./gameInterfaceSurface";
import { BossPresentation } from './boss/presentation';
import { ColossusCamera } from './boss/colossusCamera';
import { ResultsPresentation } from "./resultsPresentation";
import { GameFlowVortexHost } from "./gameFlowVortex";
import { TitleScreen } from "./title/titleScreen";
import {
  CampaignStore,
  CAMPAIGN_LEVELS,
  resolveRelicTime,
  resolveMedalTimes, defaultMedalTimes, medalForTime,
  DEFAULT_CAMPAIGN_LIVES,
  campaignLevelById,
  isCampaignLevel,
  loadGameAudioOptions,
  loadGamePlayMode,
  mergeCompletedBonusInventory,
  saveGameAudioOptions,
  saveGamePlayMode,
  type GameAudioOptions,
  type GamePlayMode,
} from "./campaign";
import { greyboxParentKey, isArchivedLevel, isGreyboxLevel, loadGreyboxLevel } from './greyboxLevels';
import { registerBonusLevel, resolveBonusLevel } from "./levels/themed-bonuses";
import { bonusDeparturePose, bonusAlignmentPose } from "./bonusDeparture";
import {BonusWarpEffect} from './bonusWarp';
import {bonusTransferFrame,BONUS_TRANSFER_SECONDS,type BonusReceipt} from './bonusTransfer';
import {WARP_PAD_TOP} from './warpPad';
import { TUNING, CONST } from "./tuning";
import {
  speedSkateFovTarget,
  stepSpeedSkateFov,
} from "./cameraSpeedEffect";
import { CameraLookOffset } from "./cameraLook";
import { cameraViewAt, cameraViewDirection, cameraSideWeight, CameraViewFraming, BONUS_PRESENTATION_VIEW } from "./cameraViews";
import { cameraRigFraming, setCameraRigAim, CourseCameraHeading, fitCameraRigHorizontal, CameraFallHold, CameraJumpAnchor } from "./cameraRig";
import {CameraSightline} from './cameraSightline';
import {verticalLoopTransform,verticalLoopYaw} from './verticalLoop';
import { LoopCameraFraming } from "./loopCamera";
import { CameraHeroFraming } from "./cameraHeroFraming";
import { CameraPortraitFraming } from "./cameraPortraitFraming";
import { ParkChaseCamera } from "./parkChaseCamera";
import { ParkRiderPose } from "./shopifySkate/riderPose";
import { loadParkRiderStock } from "./parkRiderStock";
import { GrindSparks } from "./grindSparks";
import { sfx } from "./audio";
import { Recorder, Replayer, ReplayFile, camYawOf, isReplayFile } from "./replay";
import type { Editor } from "./editor";
import { elementAliases, elementPresets, enemyOffset } from "./editorElements";
import { ENEMY_KINDS } from "./enemies/types";
import { ENEMY_NAMES } from "./enemies/catalog";
import { deckVariants, platformFlags, platformPresets, sequenceLabels, type DeckVariant, type PlatformSequence } from "./editorPlatforms";
import type { EditorTarget, EditorValues, EditorView, Placement, PointerSample } from "./editorPlaytest";
import type { EditorPath } from "./editorPaths";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { puffs, PUFF_PRESETS } from "./puffs";
import { swirls } from "./swirls";
import { fieldSwirls } from "./swirlfield";
import {
  CoastPostRenderer,
  type CoastPostPreCrtOverlay,
} from "./coastpost";
import { crtGuestSettings } from "./crt-guest/settings";
import { createCrtGuestTuningPanel } from "./crt-guest/panel";
import {
  renderQualitySettings,
  type RenderQualitySizes,
} from "./render-quality/settings";
import {
  createRenderQualityPanel,
  type RenderQualityPanel,
} from "./render-quality/panel";
import { PresentationFrameLimiter } from "./render-quality/frameLimiter";
import { vertexLightingSettings } from './render-quality/vertexLightingSettings';
import { GlobalVertexLighting } from './vertexLighting';
import { ShopifyToonPipeline } from './shopifyToon';
import { createSkateboardTuningPanel } from "./skateboard/panel";
import { skateboardSettings } from "./skateboard/settings";
import { createSpinTuningPanel } from "./spin-effects/panel";
import {
  groundedSkateSpinRingSettings,
  spinRingSettings,
} from "./spin-effects/settings";
import { sourceComboLabelLine } from "./comboHud";
import { createVisualTreatmentPanel } from "./visual-treatment/panel";
import {
  visualTreatmentActivity,
  visualTreatmentSettings,
} from "./visual-treatment/settings";
import { touchControlsRequested } from "./touch";
import {
  RigBinding,
  UNITY_CRAWL_CONTACT_ADAPTATION,
  QUATERNIUS_CRAWL_PALMS,
  createLocalDraftStore,
  createPreferredDraftStore,
  createPlayerStarterAnimationSuite,
  reconcilePlayerStarterAnimationSuite,
  type AnimationSuiteDocument,
} from "./animation";
import {
  createCharacterAnimationRuntime,
  type CharacterAnimationRuntime,
} from "./characterAnimationRuntime";

const app = document.getElementById("app")!;
installLocalResetListener();
const TOUCH_PRESENTATION = touchControlsRequested();
// '?lite' (headless smoke) renders in software: no AA, and resize() caps the
// internal resolution — slow frames desync the suite's wall-clock scripting.
const LITE_RENDER = window.location.search.includes("lite");
const NO_COAST_POST = window.location.search.includes("nopost");
const NO_OCEAN_PASSES = window.location.search.includes("nopasses");
// '?notoon' draws a Shopify park the main game's own way, for comparing the two.
const NO_SHOPIFY_TOON = window.location.search.includes("notoon");
const renderer = new THREE.WebGLRenderer({ antialias: !LITE_RENDER });
const globalVertexLighting = new GlobalVertexLighting(renderer);
// A park of the archived Shopify skate build is drawn that build's way (shopifyToon.ts); every other level is untouched.
const shopifyToon = new ShopifyToonPipeline(renderer, TOUCH_PRESENTATION);
const contextResourceRecovery = installContextResourceRecovery(renderer.domElement, renderer.getContext());
// Count the complete presentation (world, shadows, ocean, post and HUD).
// Three's default reset-per-render reports only the final fullscreen triangle.
renderer.info.autoReset = false;
configureJungleAssetRenderer(renderer);
configureBlockworksAssetRenderer(renderer);
configureCityAssetRenderer(renderer);
configureWarehouseAssetRenderer(renderer);
// A zero-resource host. The actual Gouraud scene/render target exists only
// while the menu subpages, loading or Game Over own the framebuffer.
const gameFlowVortex = new GameFlowVortexHost();
let titleScreen: TitleScreen | null = null;
let titleIntroPlayed = false;
function releaseTitleScreen(): void {
  titleScreen?.dispose();
  titleScreen = null;
}
const loadingVortex = new LoadingVortexPresentation(() => {
  const fixed = fixedResolutionActive();
  const crt = !LITE_RENDER && !new URLSearchParams(location.search).has('nocrt') && crtGuestSettings.enabled;
  const preset = { ...crtGuestSettings.exportPreset(), enabled: crt };
  return {
    context: gameFlow?.loadingPhase ? 'warp' : gameFlow?.vortexContext === 'menu' ? 'menu' : 'warp',
    inputWidth: fixed ? renderQualitySizes.inputWidth : renderer.domElement.width,
    inputHeight: fixed ? renderQualitySizes.inputHeight : renderer.domElement.height,
    outputWidth: renderer.domElement.width, outputHeight: renderer.domElement.height,
    antialias: !LITE_RENDER, post: fixed || crt, crt: JSON.stringify(preset),
    lutBaseUrl: new URL(import.meta.env.BASE_URL + 'crt-guest/lut/', document.baseURI).href,
    titleText: gameText('LOADING'),
    titleAtlasUrl: new URL(loadingTitleAtlasUrl(renderer.domElement.width, renderer.domElement.height, gameText('LOADING')), document.baseURI).href,
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, hidden: document.hidden,
  };
});
window.addEventListener('pagehide', () => loadingVortex.release());
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => loadingVortex.resize());
// Fixed presets own physical pixels. Only MAX/native follows display DPR,
// capped at 2 to retain the existing native fill-rate budget.
renderer.setPixelRatio(
  renderQualitySettings.enabled && !LITE_RENDER
    ? 1
    : Math.min(window.devicePixelRatio || 1, 2),
);
// No tone curve. Every colour in this game was authored by eye against a raw
// output, and ACES/AgX/Neutral all pull the saturation out of it — the sky
// goes milky and the greens go grey. Shot side by side, untouched wins.
// Soft shadows. This is what stops everything reading as a lit grey box:
// contact between the skater, the props and the ground.
renderer.shadowMap.enabled = !LITE_RENDER;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
installShadowTextureCleanup(renderer);
Level.setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// After a level change, frees the shader programs and shared textures only
// the levels left behind used (graphicsResidency.ts). '?keepgraphics' keeps them.
const graphicsResidency = new URLSearchParams(window.location.search).has('keepgraphics')
  ? null : new GraphicsResidency(renderer, { roots: () => [scene] });
// The world root stays at identity. Avoid marking every descendant dirty on
// every render; animated children still update their own transforms normally.
scene.matrixAutoUpdate = false;
scene.background = new THREE.Color(0x232634);
scene.fog = new THREE.Fog(0x232634, 30, 170);

const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x8a6b46, 1.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe4ae, 1.55);
sun.position.set(30, 60, 20);
scene.add(sun);
scene.add(sun.target);
// SHADOWS. A directional light shadows the whole world through one ortho
// frustum that follows the skater (see updateSunShadow). Cover distant scenery
// as well as nearby obstacles: 192 metres across. Touch presentation uses a
// 2048 map to reduce storage; desktop retains its detailed 4096 map. Coverage
// and contact offsets are shared, independent of the map's pixel count.
sun.castShadow = true;
const SUN_SHADOW_MAP_SIZE = TOUCH_PRESENTATION ? 2048 : 4096;
sun.shadow.mapSize.set(SUN_SHADOW_MAP_SIZE, SUN_SHADOW_MAP_SIZE);
const SHADOW_HALF = 96;
const MAP_SHADOW_HALF = 116;
// A Shopify park keeps its archive's shadows: they reach twenty of the park's
// metres (thirty-two of the rider's) from him and no further, in a map half the
// size each way, and the box moves a whole texel at a time. What is drawn into
// that map is the park's own business (shopifyParkVisual.ts).
const PARK_SHADOW_HALF = 32;
const PARK_SHADOW_MAP_SIZE = SUN_SHADOW_MAP_SIZE / 2;
sun.shadow.camera.left = -SHADOW_HALF;
sun.shadow.camera.right = SHADOW_HALF;
sun.shadow.camera.top = SHADOW_HALF;
sun.shadow.camera.bottom = -SHADOW_HALF;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 600;
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0002; // preserve the world-space bias with the deeper frustum
sun.shadow.normalBias = 0.035;
// The sun rides a fixed offset from whatever it is lighting, so the frustum
// travels with play and the light direction never changes. Triple its distance
// in updateSunShadow so tall/distant casters remain ahead of the near plane.
const SUN_OFFSET = new THREE.Vector3(38, 74, 26);
// Unity Beachfront directional light rotation (40.1, 98.9, 0), converted to
// a Three light-position offset opposite its forward ray.
const COAST_SUN_OFFSET = new THREE.Vector3(-68, 58, -11);
const MAP_SUN_OFFSET = new THREE.Vector3(-45, 74, 46);
const mapSunOffset = new THREE.Vector3();
const JUNGLE_SUN_OFFSET = new THREE.Vector3(-36, 62, 28);
const PAINTERLY_JUNGLE_SUN_OFFSET = new THREE.Vector3(-36, 62, -16);
const authoredSunOffset = new THREE.Vector3();
const bossGlowDirection = new THREE.Vector3(.15,-1,.4).normalize();
let bossLighting = false;
const desertShadowFocus = new THREE.Vector3();
let drownedCrownLighting:DrownedCrownLighting|undefined;
/** The light of a chase course along its road, and what lightning does to it. */
let roadLight:RoadLight|undefined;
let roadLightAt=0;
const riderLight=new THREE.PointLight('#ffeedd',0,14,1.6);riderLight.name='light that goes with the rider';
const stormMist=new THREE.Color();
function updateRoadLight():void{
  if(!roadLight)return;
  const still=gameFlow.blocksGameplay,now=performance.now(),dt=paused||still?0:Math.min(.1,Math.max(0,(now-roadLightAt)/1000));roadLightAt=now;
  roadLight.update(level.boulder?.course?.playerProgress??-player.renderPosition.z,still?0:level.storm.flash,camera,dt,player.renderPosition);level.rainShare=roadLight.rain;
  level.riderLamp.at.copy(riderLight.position);level.riderLamp.power=roadLight.lightsRider?riderLight.intensity:0;level.airReach=scene.fog instanceof THREE.Fog?scene.fog.far:Infinity;
}
let mapIslandLighting:MapIslandLighting|undefined;
function updateSunShadow(focusX: number, focusY: number, focusZ: number): void {
  updateRoadLight();
  drownedCrownLighting?.update(focusX,focusY+1,focusZ);
  const desert=isDesertCanyonLevel(current.id);
  const park=!desert&&level.shopifyLook;
  const shadowHalf = desert ? DESERT_SHADOW_HALF : document.body.classList.contains("game-world-map")
    ? MAP_SHADOW_HALF
    : park ? PARK_SHADOW_HALF : SHADOW_HALF;
  const shadowMapSize = park ? PARK_SHADOW_MAP_SIZE : SUN_SHADOW_MAP_SIZE;
  if (sun.shadow.mapSize.x !== shadowMapSize) {
    // (the renderer makes the map again, at its new size)
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  }
  if (sun.shadow.camera.right !== shadowHalf) {
    sun.shadow.camera.left = -shadowHalf;
    sun.shadow.camera.right = shadowHalf;
    sun.shadow.camera.top = shadowHalf;
    sun.shadow.camera.bottom = -shadowHalf;
    sun.shadow.camera.far=desert?2600:600;
    sun.shadow.camera.updateProjectionMatrix();
  }
  sun.shadow.bias=desert?-.000045:-.0002;
  let offset = document.body.classList.contains("game-world-map")
    ? MAP_SUN_OFFSET
    : level.jungleStyle === 'painterly' ? PAINTERLY_JUNGLE_SUN_OFFSET
      : level.jungleAtmosphere ? JUNGLE_SUN_OFFSET : activeSky === "coast" ? COAST_SUN_OFFSET : SUN_OFFSET;
  if(level.isCampaignMap){
    // Light the island from the upper left of the orbiting camera. Keep the
    // shadow volume on its centre, including the mountain behind the rider.
    const centre=level.campaignMapIslandCentre(campaign.recommendedMapLevelKey());
    if(centre){
      focusX=centre.x;focusY=centre.y+12;focusZ=centre.z;
      const angle=Math.atan2(camera.position.x-centre.x,camera.position.z-centre.z);
      offset=mapSunOffset.copy(MAP_SUN_OFFSET).applyAxisAngle(THREE.Object3D.DEFAULT_UP,angle);
    }
  }
  if(!level.isCampaignMap&&level.atmosphere?.sunDirection)
    offset=authoredSunOffset.fromArray(level.atmosphere.sunDirection).normalize().multiplyScalar(desert?400:90);
  // A boss stage turns under the lights: its level space is the stage's, so the
  // world's sun, sky and glow are carried into it every frame.
  if(level.boss){
    offset=level.boss.worldDirectionToLevel(authoredSunOffset.fromArray(level.atmosphere?.sunDirection??[.3,.8,.5]).normalize(),authoredSunOffset).multiplyScalar(90);
    level.boss.worldDirectionToLevel(THREE.Object3D.DEFAULT_UP,hemi.position);
    level.boss.worldDirectionToLevel(bossGlowDirection,fill.position).multiplyScalar(40);
    bossLighting=true;
    // An encounter that travels brings its own light with it.
    const mood=level.boss.lighting;
    if(mood&&!editorViewActive){
      offset=authoredSunOffset.copy(mood.keyFrom).normalize().multiplyScalar(90);fill.position.copy(mood.fillFrom).multiplyScalar(40);
      hemi.color.copy(mood.sky);hemi.groundColor.copy(mood.ground);hemi.intensity=mood.ambient;
      sun.color.copy(mood.key);sun.intensity=mood.keyed;fill.color.copy(mood.fill);fill.intensity=mood.filled;
      if(scene.fog instanceof THREE.Fog){scene.fog.color.copy(mood.fog);scene.fog.near=mood.near;scene.fog.far=mood.far;}
      if(scene.background instanceof THREE.Color)scene.background.copy(mood.fog);
    }
  }else if(bossLighting){hemi.position.set(0,1,0);bossLighting=false;}
  const heatSun = competition && isCompetitionLevel(current.id) && !editorViewActive
    ? (current.id==='jungle-cup'?motuHeatLook(competition.runNumber):competition.heatLook).sunOffset : null;
  if(desert||park||level.downhillRoad){
    desertShadowFocus.set(focusX,focusY,focusZ);
    snapDesertShadowFocus(desertShadowFocus,offset,sun.shadow.mapSize.x,shadowHalf);
    [focusX,focusY,focusZ]=desertShadowFocus.toArray();
  }
  sun.target.position.set(focusX, focusY, focusZ);
  sun.target.updateMatrixWorld();
  sun.position.set(
    focusX + (heatSun?.[0] ?? offset.x) * 3,
    focusY + (heatSun?.[1] ?? offset.y) * 3,
    focusZ + (heatSun?.[2] ?? offset.z) * 3,
  );
}
// Cool fill from opposite the sun: faint sky-colored bounce so the faces the
// key misses keep a hint of shape instead of going dead flat. No shadows.
const fill = new THREE.DirectionalLight(0xbfd4ff, 0.25);
fill.position.set(-30, 25, -20);
scene.add(fill);

// '?lite' strips the pure-visual layers (sky dome, ambient particles) — used
// by the headless smoke autopilot, where software rendering can't afford the
// fill rate and slow frames desync its wall-clock input scripting.
const LITE = window.location.search.includes("lite");

// A painted horizon shares the world's haze so fogged silhouettes dissolve
// into the same colour instead of cutting beige holes in the distant painting.
const skyHazeColor={value:new THREE.Color()};
const skyHazeStrength={value:0};
const skyOpaqueBackdrop={value:0};
const skySeaBackdrop={value:0};
// Directional background: one screen-filling draw behind all world geometry.
// Its rays use each rendering camera, including ocean reflections and split view.
const sky = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.MeshBasicMaterial({
    side: THREE.FrontSide,
    fog: false,
    depthWrite: false,
  }),
);
const skyProjection = installSkyProjection(sky, skyHazeColor, skyHazeStrength, skyOpaqueBackdrop, skySeaBackdrop);
const stormSquall=new StormSquall((gain,rate)=>sfx.playManaged('rooftop-thunder','rooftopThunder',gain,rate));
function suspendStormSquall(){stormSquall.stop();hushThunder();skyProjection.setStormGlow(0,Math.PI);}
sky.frustumCulled = false;
sky.visible = !LITE;
// Unity's Camera Opaque Texture includes the skybox. Keep this backdrop in the
// ocean opaque/depth prepass even though its display material is transparent.
sky.userData.oceanOpaqueBackdrop = true;
scene.add(sky);

// Photographic skybox: a painted backdrop mapped onto the dome. It is NOT a
// full 360 wrap — it's scaled down so a good slice of the composition sits
// above the horizon, the image's own horizon (600px of 887) is pinned to the
// world horizon (the dome's equator), and its alpha-faded bottom melts into
// the retinted fog. Repeats horizontally, clamps top/bottom.
//
// THREE paintings share this geometry — day, sunset, night — same size, same
// horizon row, so switching between them is a texture swap plus colour. Which
// one is on the dome is authored per level (Level.skyPreset).
const SKY_K = 2.15; // vertical scale: >1 shrinks the image so more of it shows
// Horizontal wrap count MUST be an integer. The dome is a sphere with a UV seam
// at one longitude; a non-integer repeat (e.g. 2.15) makes the texture coord jump
// by its fractional part (0.15) across that seam — a hard vertical seam locked to
// a fixed world direction, no matter how seamless the image itself is. An integer
// count wraps the (made-seamless) image continuously across the geometry seam.
const SKY_WRAP = 2;
const SKY_IMG_H = 887;
const SKY_HORIZON_PX = 600; // the painting's own horizon, in image pixels
const SKY_HORIZON_V = 1 - SKY_HORIZON_PX / SKY_IMG_H; // ...as a texture-V coord

// ---- TIME OF DAY -----------------------------------------------------------
// Preset lighting and fallback colors resolve in levelAtmosphere.ts. Painted
// sky geometry still uses each preset's authored horizon row below.
// a preset's painted-horizon row as a texture-V coordinate
const presetHorizonV = (p: SkyPreset): number => {
  const d = SKY_PRESETS[p];
  return 1 - (d.horizonPx ?? SKY_HORIZON_PX) / (d.imgH ?? SKY_IMG_H);
};

// Both layers built from one painting (see the loader below).
interface SkyLayers {
  bg: THREE.CanvasTexture; // the dome backdrop
  mist: THREE.CanvasTexture | null; // absent for a real sea panorama
  ocean: boolean;
}
// One painted sky is enough: only one Level renders at a time, and a bonus
// deliberately replaces the parent's backdrop. Keeping every visited pair
// retained two full-size canvas copies plus both GPU textures per preset.
const skyCache = new Map<SkyPreset, SkyLayers>();
interface PendingSkyLoad {
  ocean: boolean;
  image: HTMLImageElement;
  promise: Promise<void>;
  settle: () => void;
}
const skyPending = new Map<SkyPreset, PendingSkyLoad>();
const skyMissing = new Set<string>(); // 404 / decode failure — use the gradient
let activeSky: SkyPreset = DEFAULT_SKY;

function disposeSkyLayers(layers: SkyLayers): void {
  for (const texture of [layers.bg, layers.mist]) {
    if (!texture) continue;
    texture.dispose();
    // CanvasTexture keeps its source canvas strongly reachable. Shrinking it
    // releases the decoded RGBA backing store as well as the WebGL texture.
    const canvas = texture.source.data;
    if (
      typeof HTMLCanvasElement !== "undefined" &&
      canvas instanceof HTMLCanvasElement
    ) {
      canvas.width = 1;
      canvas.height = 1;
    }
  }
}

function retainOnlyActiveSky(): void {
  for (const [preset, layers] of skyCache) {
    if (preset === activeSky) continue;
    skyCache.delete(preset);
    disposeSkyLayers(layers);
  }
  for (const [preset, request] of skyPending) {
    if (preset === activeSky) continue;
    request.image.onload = null;
    request.image.onerror = null;
    request.image.src = "";
    request.settle();
    skyPending.delete(preset);
  }
}

// Foreground horizon mist: created up front (empty), textured by applyTheme.
// Drawn OVER the level with depth-test ON, so only geometry farther than the
// dome radius — the far horizon — sits behind it; the walkable level and the
// skater are closer, so they stay in front.
const skyMist = new THREE.Mesh(
  new THREE.SphereGeometry(370, 24, 12), // non-ocean cloud layer
  new THREE.MeshBasicMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    fog: false,
  }),
);
skyMist.renderOrder = 6; // after the world
skyMist.frustumCulled = false;
skyMist.visible = false; // until a painting is actually on it
scene.add(skyMist);

const cfgSkyTex = (
  t: THREE.Texture,
  hv = SKY_HORIZON_V,
  unityCoast = false,
): void => {
  t.colorSpace = THREE.SRGBColorSpace;
  if (unityCoast) {
    // Retain the authored mirrored panorama and longitude. Pin its actual
    // shoreline row to elevation zero; the sea layer owns everything below.
    t.wrapS = THREE.MirroredRepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(2, 1);
    t.offset.set(0.25, hv - 0.5);
    return;
  }
  // Plain repeat on a made-seamless image (see makeSeamless): a continuous wrap
  // with no hard seam AND — unlike a mirrored wrap — no bilateral fold axis.
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping; // clamp sky above / faded clouds below
  t.repeat.set(SKY_WRAP, SKY_K); // x: integer wrap (seam-free at the dome UV seam); y: vertical framing
  t.offset.set(0, hv - 0.5 * SKY_K); // horizon -> dome equator
};
// The panorama's left and right edges don't match, so tiling it shows a seam.
// A mirrored wrap hides the jump but leaves an obvious reflection axis. Instead
// make the image genuinely tileable: cross-blend a band straddling the wrap so
// both edges converge to the same average at the seam. Plain repeat is then
// continuous with no fold. (Runs once per painting, on load.)
const makeSeamless = (img: HTMLImageElement, height = img.naturalHeight): HTMLCanvasElement => {
  const W = img.naturalWidth;
  const H = height;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  x.drawImage(img, 0, 0);
  const bw = Math.max(1, Math.round(W * 0.09)); // blend band width each side of the seam
  for (let d = 0; d < bw; d++) {
    x.globalAlpha = 0.5 * (1 - d / bw); // 0.5 at the seam, easing to 0 inward
    // pull each edge column toward its partner on the far edge (read from the
    // untouched source, so at the seam both sides become the same average)
    x.drawImage(img, d, 0, 1, H, W - 1 - d, 0, 1, H); // left col -> right band
    x.drawImage(img, W - 1 - d, 0, 1, H, d, 0, 1, H); // right col -> left band
  }
  x.globalAlpha = 1;
  return c;
};
// Build BOTH layers from one painting:
//  1) the dome backdrop (behind the level) — mountains + sky.
//  2) a foreground MIST layer — only the rich stuff BELOW the 600px horizon
//     (cloud sea, lower islands), fading out toward your feet via the
//     painting's own alpha so it never buries anything close.
function buildSkyLayers(img: HTMLImageElement, p: SkyPreset, ocean: boolean): SkyLayers {
  if (ocean) {
    const base = makeSeamless(img, Math.round(img.naturalHeight * (SKY_PRESETS[p].oceanContentFraction ?? SEA_SKY_CONTENT_FRACTION)));
    const bg = new THREE.CanvasTexture(base);
    bg.colorSpace = THREE.SRGBColorSpace;
    bg.wrapS = THREE.RepeatWrapping; bg.wrapT = THREE.ClampToEdgeWrapping;
    // The last artwork row is the physical cut edge, with no water/footer.
    bg.repeat.set(2, 2); bg.offset.set(0, -1); bg.updateMatrix();
    return { bg, mist: null, ocean: true };
  }
  const W = img.naturalWidth,
    H = img.naturalHeight;
  const hv = presetHorizonV(p);
  const hpx = SKY_PRESETS[p].horizonPx ?? SKY_HORIZON_PX;
  const unityCoast = p === "coast";
  const base = unityCoast
    ? (() => {
        const canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = H;
        canvas.getContext("2d")!.drawImage(img, 0, 0);
        return canvas;
      })()
    : makeSeamless(img); // tileable ONCE, both layers share it
  const bg = new THREE.CanvasTexture(base);
  cfgSkyTex(bg, hv, unityCoast);
  if(SKY_PRESETS[p].equirectangular){bg.repeat.set(1,1);bg.offset.set(SKY_PRESETS[p].longitudeOffset??0,hv-.5);}
  if (SKY_PRESETS[p].seaHorizon || SKY_PRESETS[p].equirectangular) return { bg, mist: null, ocean: false };

  const cFg = document.createElement("canvas");
  cFg.width = W;
  cFg.height = H;
  const fx = cFg.getContext("2d")!;
  fx.drawImage(base, 0, 0);
  const ramp = fx.createLinearGradient(0, 0, 0, H);
  ramp.addColorStop(0, "rgba(0,0,0,1)"); // erase the sky
  ramp.addColorStop((hpx - 30) / H, "rgba(0,0,0,1)");
  ramp.addColorStop(Math.min(1, (hpx + 40) / H), "rgba(0,0,0,0)"); // keep the clouds
  ramp.addColorStop(1, "rgba(0,0,0,0)");
  fx.globalCompositeOperation = "destination-out";
  fx.fillStyle = ramp;
  fx.fillRect(0, 0, W, H);
  fx.globalCompositeOperation = "source-over";
  const mist = new THREE.CanvasTexture(cFg);
  cfgSkyTex(mist, hv, unityCoast); // mist sits at its natural below-horizon position
  return { bg, mist, ocean: false };
}

// Fetch a preset's painting once and cache it. Missing files are remembered as
// missing, so a level authored for a time of day whose art hasn't landed yet
// falls back to the procedural gradient instead of retrying every rebuild.
// Open-ocean levels keep the painted island shoreline fully visible.
// The dome cut and the water meet at the same world-space sea level.
function updateSeaHorizon(): void {
  skyProjection.setSeaLevel(level.water?.seaLevel ?? null);
  level.setStreamSkyReflection(sky.material.map,sky.material.color);
  if (level.water) {
    skyMist.visible = false;
    level.water.setHorizonSky(sky.visible ? sky.material.map : null);
  }
}

function loadSky(p: SkyPreset): Promise<void> {
  const ocean = !!level.water;
  const file = ocean ? SEA_SKY_ART[p] : SKY_PRESETS[p].file;
  const missingKey = `${p}:${ocean ? 'sea' : 'sky'}`;
  const cached = skyCache.get(p);
  if (cached?.ocean === ocean || skyMissing.has(missingKey)) return Promise.resolve();
  if (cached) { skyCache.delete(p); disposeSkyLayers(cached); }
  const pending = skyPending.get(p);
  if (pending?.ocean === ocean) return pending.promise;
  if (pending) {
    pending.image.onload = pending.image.onerror = null; pending.image.src = '';
    pending.settle(); skyPending.delete(p);
  }
  const img = new Image();
  let resolveLoad!: () => void;
  const promise = new Promise<void>((resolve) => {
    resolveLoad = resolve;
  });
  let settled = false;
  const settle = (): void => {
    if (settled) return;
    settled = true;
    resolveLoad();
  };
  skyPending.set(p, { image: img, promise, settle, ocean });
  img.crossOrigin = "anonymous";
  img.onload = () => {
    skyPending.delete(p);
    try {
      // A level change can beat image decode. Do not build/cache two large
      // canvases for a painting that is no longer the active destination.
      if (activeSky !== p || !!level.water !== ocean) return;
      skyCache.set(p, buildSkyLayers(img, p, ocean));
      retainOnlyActiveSky();
      // A slow load that lands after the player moved on must not yank the sky
      // out from under the level they're actually looking at.
      if (activeSky === p) applyTheme();
    } finally {
      settle();
    }
  };
  img.onerror = () => {
    skyPending.delete(p);
    skyMissing.add(missingKey);
    if (activeSky === p) applyTheme(); // repaint with the gradient fallback
    if (activeSky === p)
      console.warn(`Missing sky art for ${p}: public/${file}. Using gradient fallback.`);
    settle();
  };
  img.src = releaseImageUrl(import.meta.env.BASE_URL + file);
  return promise;
}

// --- sky painting ------------------------------------------------------------
// Theme colors arrive as both '#rrggbb' strings and 0xrrggbb numbers; the
// painter mixes everything in plain [r, g, b] so it works for every level
// without touching the theme shape.

// The editor wants to SEE the whole level — no fog swallowing the far end, no
// draw-distance cull. Entering drops the fog and pushes the far plane way out;
// exiting restores the level's atmosphere. The flag survives edit rebuilds
// (applyTheme runs on every commit), so fog stays off the whole session.
let editorViewActive = false;
let editorPlayFog: THREE.Scene["fog"] = null;
function syncSkyBackdropVisibility(): void {
  const fogBackdrop = resolveLevelAtmosphere(level).backdrop === "fog" && !editorViewActive;
  const preset = SKY_PRESETS[activeSky] ?? SKY_PRESETS[DEFAULT_SKY];
  sky.visible = !LITE && !fogBackdrop;
  skyMist.visible =
    skyCache.has(activeSky) &&
    !level.groundMeshes.some(mesh=>mesh.userData.cloudRoad) &&
    !level.water &&
    !LITE &&
    !preset.seaHorizon &&
    !preset.equirectangular &&
    level.jungleStyle !== 'painterly' &&
    !fogBackdrop;
}
function setEditorView(editing: boolean, changed = false): void {
  editorViewActive = editing;
  syncSkyBackdropVisibility();
  if (editing) {
    if (level.ownSky) void loadSky(activeSky); // (the dome is seen from here)
    // Light written along a road, and any lightning in it, belong to the ride.
    if (roadLight) applyTheme();
    // Keep the live atmosphere object intact. The editor only borrows a
    // fog-free, long-distance lens; Editor restores the exact play camera.
    editorPlayFog = scene.fog;
    scene.fog = null;
    camera.far = 12000;
    camera.updateProjectionMatrix();
    return;
  }
  if (changed || themedForEditor) applyTheme();
  else {
    scene.fog = editorPlayFog;
    syncSkyBackdropVisibility();
  }
  editorPlayFog = null;
  // The editor may have streamed distant scenery for its clear inspection
  // lens. Restore the retained play view alongside its camera and fog.
  level.updateSceneryView(camera);
}

let proceduralSky: THREE.CanvasTexture | null = null; // the gradient fallback, ours to dispose
const skystreamSun=createSkystreamSun();scene.add(skystreamSun);
const bananaBaySunDirection=new THREE.Vector3(...SKY_PRESETS['tropical-clouds'].bloomSun!).normalize();
const bananaBaySun=createSkystreamSun(bananaBaySunDirection);bananaBaySun.name='Banana Bay sun · occluded lens flare';scene.add(bananaBaySun);
const setBananaBaySkySun=installBananaBaySkySun(sky.material,bananaBaySunDirection);
let proceduralSkyKey = "";
let levelPostEnabled = false;

/** The theme was last applied for the editor's view, which has no light of its own: play needs it again. */
let themedForEditor = false;
function applyTheme(): void {
  themedForEditor = editorViewActive;
  const t = level.theme;
  // Motu's three coastal looks keep the sun/moon, actual light and venue lamps
  // synchronized with the heat. Other competitions retain their existing looks.
  const heat = competition && isCompetitionLevel(current.id) && !editorViewActive
    ? (current.id==='jungle-cup'?motuHeatLook(competition.runNumber):competition.heatLook) : null;
  level.setMotuHeat(current.id==='jungle-cup'&&!editorViewActive?competition?.runNumber??1:1);
  const skyPreset = heat?.sky ?? level.skyPreset;
  const atmosphere = resolveLevelAtmosphere(heat ? { theme: level.theme, skyPreset,
    jungleAtmosphere: level.jungleAtmosphere, isCampaignMap: level.isCampaignMap, skyBackdrop: level.skyBackdrop,
    atmosphere: { ...level.atmosphere, ...heat.lighting, fogColor: heat.fogColor } } : level);
  activeSky = skyPreset;
  // Cloud platforms are reusable scenery; only Skystream owns this sky tint
  // and sun. Inheriting them from a collider also recoloured Sky Bridge.
  const skystreamSkyActive=current.id==='skystream'||current.id==='bonus:skystream'||current.id==='bonus-skystream';
  skyProjection.setCloudRoadSky(skystreamSkyActive);
  skyProjection.setDesertSun(isDesertCanyonLevel(current.id)&&skyPreset==='bryce-golden-hour' ? atmosphere.sunDirection??null : null);
  skystreamSun.visible=skystreamSkyActive&&!LITE;
  const bananaBaySkyActive=current.id==='beachfront'&&skyPreset==='tropical-clouds';
  setBananaBaySkySun(bananaBaySkyActive);
  bananaBaySun.visible=bananaBaySkyActive&&!LITE;
  retainOnlyActiveSky();
  // Sky Bridge is a true whiteout: its distance is the fog-coloured scene
  // background, not a fog-immune painted dome visible behind the last plank.
  // The editor deliberately restores the dome alongside its fog-free lens.
  syncSkyBackdropVisibility();
  levelPostEnabled = (skyPreset === "coast" || bananaBaySkyActive || current.id==='jungle-cup') && !NO_COAST_POST;
  // On initial campaign boot and during fade-backed level travel, the private
  // game-flow renderer owns the framebuffer. Do not allocate the much larger
  // gameplay composer behind it; renderPrimaryScene creates that scope for the
  // first destination frame under the still-opaque curtain.
  const deferGameplayPost =
    !shellBypass &&
    (typeof gameFlow === "undefined" || gameFlow.vortexBackgroundActive);
  if (!deferGameplayPost)
    configureCoastPost(
      levelPostEnabled ||
        (visualTreatmentActivity(visualTreatmentSettings.value).any &&
          !NO_COAST_POST),
    );
  if (editorViewActive || !level.ownSky) void loadSky(activeSky); // no-op once cached or known missing

  // The resolver applies authored values after preset, map and jungle
  // defaults. The editor keeps its temporary fog-free inspection lens.
  const sceneFogColor = atmosphereColor(atmosphere.fogColor);
  skyHazeColor.value.copy(sceneFogColor);
  skyHazeStrength.value=(!level.water||level.isCampaignMap)&&atmosphere.backdrop==='painted sky'&&atmosphere.fogEnabled?(level.isCampaignMap ? .78 : 1):0;
  skyOpaqueBackdrop.value=atmosphere.backdrop==='painted sky'?1:0;
  if (skyPreset === 'clouds' && !skystreamSkyActive && !level.water && atmosphere.backdrop === 'sky' && atmosphere.fogEnabled) {
    // Looking down the descent stretches the panorama's clamped last row
    // into spokes. Use the existing haze across the bottom 6% of the image.
    // Invert cfgSkyTex so every mip meets the fog at the same angle.
    const horizon = presetHorizonV(skyPreset);
    const elevation = (v: number) => Math.sin((v - horizon) * Math.PI / SKY_K);
    skyHazeStrength.value = 1;
    skyProjection.setHazeElevation(elevation(.06), elevation(0));
  } else {
    skyProjection.setHazeElevation(atmosphere.hazeElevation??SKY_PRESETS[skyPreset].hazeElevation??.26);
  }
  skyProjection.setStormGlow(0,Math.PI);stormSquall.stop();
  scene.fog = editorViewActive || !atmosphere.fogEnabled ? null :
    new THREE.Fog(sceneFogColor, atmosphere.fogNear, atmosphere.fogFar);
  scene.background = sceneFogColor.clone();
  if (!editorViewActive && camera.far !== atmosphere.drawDistance) {
    camera.far = atmosphere.drawDistance;
    camera.updateProjectionMatrix();
  }
  // A short authored draw distance must still contain the camera-centred sky.
  // Scaling the backdrop preserves its angular painting and the world's
  // culling/streaming budget instead of exposing the flat fog clear colour.
  const skyScale = Math.min(1, camera.far * 0.94 / 370);
  sky.scale.setScalar(skyScale);
  skyMist.scale.setScalar(skyScale);
  hemi.color.copy(atmosphereColor(atmosphere.ambientSky));
  hemi.groundColor.copy(atmosphereColor(atmosphere.ambientGround));
  hemi.intensity = atmosphere.ambientIntensity;
  sun.color.copy(atmosphereColor(atmosphere.sunColor));
  sun.intensity = atmosphere.sunIntensity;
  sun.shadow.intensity = atmosphere.shadowStrength;
  // The opted-in scenery shader uses the existing shadowRadius uniform for
  // its fixed disk kernel. Scale with map density for the same metre softness.
  sun.shadow.radius = level.jungleStyle === 'painterly' ? 6 * SUN_SHADOW_MAP_SIZE / 4096 : 1;
  fill.color.copy(atmosphereColor(atmosphere.fillColor));
  fill.intensity = atmosphere.fillIntensity;
  drownedCrownLighting=atmosphere.profile==='drowned-crown'&&!editorViewActive?new DrownedCrownLighting({hemi,sun,fill,fog:scene.fog instanceof THREE.Fog?scene.fog:null,sky,mist:skyMist,background:scene.background instanceof THREE.Color?scene.background:undefined},atmosphere):undefined;
  // (a chase knows its own road; another course that writes its light along it runs toward -Z)
  const chase=level.boulder?.course,along=chase?chase.data.light:level.light;level.rainShare=1;level.airReach=Infinity;level.riderLamp.power=0;
  roadLight=(along||level.storm.active)&&!editorViewActive?new RoadLight({hemi,sun,fill,fog:scene.fog instanceof THREE.Fog?scene.fog:null,
    background:scene.background instanceof THREE.Color?scene.background:undefined,haze:skyHazeColor.value,rider:riderLight,
    sky(brightness,flash,amount,glow,azimuth){
      (sky.material as THREE.MeshBasicMaterial).color.set(SKY_PRESETS[activeSky].tint??'#ffffff').multiplyScalar(brightness);
      // (the painted mist is as dark as the night: it thins out in a flash, or it would stand before the lit sky as a black band)
      const mist=skyMist.material as THREE.MeshBasicMaterial;mist.color.setScalar(brightness).lerp(stormMist.copy(flash).multiplyScalar(3.2),amount);mist.opacity=1-.92*amount;
      skyProjection.setStormFlash(flash,amount);skyProjection.setStormGlow(glow,azimuth);
    },
    thunder(gain,rate){sfx.playManaged('storm-distance','rooftopThunder',gain,rate);},
  },atmosphere,(along??[]).map(key=>({at:chase?chase.project({x:key.at[0],z:key.at[2]}):-key.at[2],key}))):undefined;
  if(roadLight?.lightsRider)scene.add(riderLight);else riderLight.removeFromParent();
  if(!roadLight){(skyMist.material as THREE.MeshBasicMaterial).color.set('#ffffff');(skyMist.material as THREE.MeshBasicMaterial).opacity=1;skyProjection.setStormFlash(stormMist.setRGB(0,0,0),0);}
  mapIslandLighting=level.isCampaignMap&&!editorViewActive?new MapIslandLighting({hemi,sun,fill,
    fog:scene.fog instanceof THREE.Fog?scene.fog:null,background:scene.background as THREE.Color,haze:skyHazeColor.value},atmosphere,level.atmosphere):undefined;
  if(mapIslandLighting){skyHazeStrength.value=atmosphere.fogEnabled?1:0;mapIslandLighting.update(campaign.recommendedMapLevelKey(),0);}
  fill.position.set(activeSky === 'haunted' ? 36 : level.jungleStyle === 'painterly' ? 34 : -30,
    level.jungleStyle === 'painterly' ? 30 : 25,
    level.jungleStyle === 'painterly' ? 22 : -20);

  // THE DOME. A loaded painting wins; otherwise the procedural gradient, painted
  // in the preset's colours so day and night still read right without the art.
  const mat = sky.material as THREE.MeshBasicMaterial;
  const mistMat = skyMist.material as THREE.MeshBasicMaterial;
  mat.color.set(SKY_PRESETS[activeSky].tint??'#ffffff');
  // Painterly jungle references have an open blue sky, without the stock
  // floating-island cloud sea. Their world layers own the distant canopy.
  // An explicit painted sky is independent of the foliage/material style.
  const layers = level.jungleStyle === 'painterly' && atmosphere.backdrop !== 'painted sky' && activeSky !== 'carlisle' && activeSky !== 'pirate' ? undefined : skyCache.get(activeSky);
  if (layers) {
    // Explicit paintings render as a real background before the opaque world.
    // Precompose their alpha over the fog colour in the shader, so the small
    // camera-centred dome cannot cover distant editor or gameplay geometry.
    const transparent=atmosphere.backdrop!=='painted sky';
    if(mat.transparent!==transparent)mat.needsUpdate=true;
    mat.transparent = transparent;
    mat.depthTest = mat.transparent;
    mat.userData.skyArtwork='painted';
    const backdrop=level.motuSkyTexture(layers.bg);
    if (mat.map !== backdrop) {
      mat.map = backdrop;
      mat.needsUpdate = true;
    }
    if (mistMat.map !== layers.mist) {
      mistMat.map = layers.mist;
      mistMat.needsUpdate = true;
    }
    // seaHorizon presets skip the mist layer: it repaints the below-horizon
    // band IN FRONT of everything past the dome radius, and the coast now
    // draws REAL water out to 1000m that must not be painted over.
    syncSkyBackdropVisibility();
    // cached textures are shared across levels — never dispose them here; only
    // the gradient we painted ourselves is ours to free
    if (proceduralSky) {
      proceduralSky.dispose();
      proceduralSky = null;
      proceduralSkyKey = "";
    }
    return;
  }
  mat.transparent = false;mat.depthTest=false;mat.userData.skyArtwork='procedural';
  skyMist.visible = false; // no painting, no cloud sea to hang in front
  const gradientTheme = {
    ...t,
    skyTop: atmosphereColorHex(atmosphere.fallbackTop),
    skyBottom: atmosphereColorHex(atmosphere.fallbackBottom),
    fog: atmosphereColor(atmosphere.fallbackFog).getHex(),
    stars: atmosphere.fallbackStars,
    sunU: atmosphere.fallbackSunU,
    sunV: atmosphere.fallbackSunV,
    // sunset keeps the level's own sun; day swaps in a white noon one; night
    // has none, or the sky ends up with a noon sun blazing in it
    // "" reads falsy in makeSkyTexture, which is its "no disc" test
    sunColorHex: atmosphere.fallbackSunColor === null ? "" : atmosphereColorHex(atmosphere.fallbackSunColor),
  };
  const gradientKey = JSON.stringify([gradientTheme,atmosphere.fallbackRidges]);
  if (proceduralSky && proceduralSkyKey === gradientKey) {
    if (mat.map !== proceduralSky) {
      mat.map = proceduralSky;
      mat.needsUpdate = true;
    }
    return;
  }
  const grad = makeSkyTexture(gradientTheme,atmosphere.fallbackRidges);
  mat.map = grad;
  mat.needsUpdate = true;
  if (proceduralSky) proceduralSky.dispose();
  proceduralSky = grad;
  proceduralSkyKey = gradientKey;
}

// Slightly wide lens: exaggerates depth so corridors read longer, while the
// close rig below keeps the skater big in frame. The boulder chase swaps to a
// tighter, telephoto lens (updateCamera lerps toward it) — narrowing the FOV
// compresses depth so the runway lays out flat and readable instead of
// crushing to a foreshortened sliver at the horizon.
const BOULDER_FOV = 27;
const camera = new THREE.PerspectiveCamera(TUNING.camFov, 1, 0.1, 400);
const cameraPortraitFraming = new CameraPortraitFraming();
function frameResults(shot: ResultsPresentation): void {
  const { viewportWidth, viewportHeight } = renderQualitySizes;
  shot.frameCamera(camera, viewportWidth, viewportHeight,
    gameFlow.resultsSceneViewport(viewportWidth, viewportHeight));
}
async function prepareActivePresentationAssets(): Promise<void> {
  if (resultsPresentation) frameResults(resultsPresentation);
  else updateCamera(1);
  if(competitionOverview())frameCompetitionOverview();
  level.updateSceneryView(camera);
  // Ocean reflection art is normally requested by the first gameplay frame.
  // Start it here so that first visible frame never owns network loading.
  updateWaterPresentation(0);
  await Promise.all([
    warmSkinBoundsKernel(),
    level.ownSky ? undefined : loadSky(activeSky),
    player.preparePresentationAssets(),
    worldMapController?.preparePresentation(),
    level.prepareJungleAssets(),
    level.prepareSurfaceImages(),
    document.fonts?.ready,
    sfx.prepare(),
    animationPreparation,
    level.mountedStart ? parkRiderPreparation : undefined,
    menuAssetsReady,
  ]);
  await presentationAssets.waitUntilSettled();
  await graphicsRecovery.ready();
  settleParkArrival();
  // As the archive does behind its loader: every shader the park's frame will use is made ready before it is shown.
  if (shopifyToonActive()) { shopifyToon.setCharacter(player.group); await shopifyToon.warm(scene, camera); }
}

/** Whether the frame is drawn the archived Shopify build's way: in its parks, outside the editor's clear view. */
function shopifyToonActive(): boolean {
  return level.shopifyLook && !editorViewActive && !LITE_RENDER && !NO_SHOPIFY_TOON && shopifyToon.supported;
}

/** A Shopify park's ground arrives after its level is built (shopifyParkLevel.ts). Its rider was stood over the
 * hole where it would be and nothing was stepped meanwhile: he is stood again, now that there is ground to find. */
function settleParkArrival(): void {
  if (!level.shopifyPark?.consumeArrival()) return;
  player.respawn(level, true, true);
  updateCamera(1);
}

function updateWaterPresentation(dt: number): void {
  if (!level.water) return;
  if (fixedResolutionActive()) {
    level.water.setPreCrtRenderSize(renderQualitySizes.inputWidth, renderQualitySizes.inputHeight);
  } else {
    level.water.clearPreCrtRenderSize();
  }
  level.water.setQuality((level.skyPreset === "coast" || level.hasAuthoredOcean || (level.hasSwimmableWater && player.pos.z > -12)) && !LITE_RENDER && !NO_OCEAN_PASSES ? "full" : "lite");
  oceanTuning.apply(level.water, (current.id === "warproom" || level.isCampaignMap) ? "map" : "level");
  level.applyMotuOceanLook();
  level.water.setSkyUrl(import.meta.env.BASE_URL + SEA_SKY_ART[activeSky],
    scene.background as THREE.Color, presetHorizonV(activeSky));
  level.water.update(dt, camera);
}
let coastPost: CoastPostRenderer | null = null;
let coastPostCreateCount = 0;
let coastPostSuspendCount = 0;
let coastPostResumeCount = 0;
let renderQualityPanel: RenderQualityPanel | null = null;
const initialViewportReady=window.innerWidth>0&&window.innerHeight>0;
let renderQualitySizes: RenderQualitySizes =
  renderQualitySettings.computeSizes(
    initialViewportReady?window.innerWidth:16,
    initialViewportReady?window.innerHeight:9,
  );
function configureCoastPost(enabled: boolean): void {
  if (coastPost) {
    coastPost.setLevelBloom(current.id==='jungle-cup'&&!editorViewActive?motuHeatLook(competition?.runNumber??1).bloom:null);
    coastPost.setEnabled(enabled);
    syncPostResolution();
    return;
  }
  // The composer is now shared: the coast owns Unity neutral grading/dither,
  // while CRT Guest can remain active on every level. Its heavy render targets
  // are lazy, so retaining this shell also makes live CRT enable/disable and
  // variant changes immediate without rebuilding the renderer.
  coastPost = new CoastPostRenderer(renderer, scene, camera, {
    enabled,
    lite: LITE_RENDER,
    crtSettings: crtGuestSettings,
    resolutionMode: fixedResolutionActive() ? "fixed" : "native",
    inputWidth: renderQualitySizes.inputWidth,
    inputHeight: renderQualitySizes.inputHeight,
    outputWidth: renderQualitySizes.outputWidth,
    outputHeight: renderQualitySizes.outputHeight,
    // Unity operates on actual camera pixels. The browser drawing buffer is
    // the equivalent target, including device pixel ratio.
    pixelRatio: renderer.getPixelRatio(),
    multisample: false,
  });
  coastPost.setLevelBloom(current.id==='jungle-cup'&&!editorViewActive?motuHeatLook(competition?.runNumber??1).bloom:null);
  coastPostCreateCount++;
}

// The game-flow stage and gameplay post chain are mutually exclusive users of
// the same renderer. Drop the large composer/SMAA/Bloom/CRT targets before the
// full-resolution loading vortex is allocated; the first destination frame
// rebuilds and compiles them while the transition curtain is still opaque.
function releaseGameplayPostForGameFlow(): void {
  cloudPathPass.release();
  flameHeat.release();
  shopifyToon.release();
  if (!coastPost || coastPost.suspended) return;
  coastPost.suspendForGameFlow();
  coastPostSuspendCount++;
  renderer.renderLists.dispose();
}

const cloudPathPass=new CloudPathPass();
const desertHeat=new DesertHeatMirage();
const flameHeat=new FlameHeatDistortion();

function renderCloudPrimaryScene(
  activeRenderer:THREE.WebGLRenderer,
  activeScene:THREE.Scene,
  activeCamera:THREE.Camera,
  target:THREE.WebGLRenderTarget|null,
):boolean {
  const drawWorld=()=>{
    desertHeat.configure(current.id,level.desertHeat);
    if(desertHeat.render(activeRenderer,activeScene,activeCamera,target,!paused&&!gameFlow.blocksGameplay))return true;
    return cloudPathPass.render(activeRenderer,activeScene,activeCamera,target);
  };
  return flameHeat.render(activeRenderer,activeScene,activeCamera,target,drawWorld,!paused&&!gameFlow.blocksGameplay)||drawWorld();
}

function renderOceanPrimaryScene(
  activeRenderer: THREE.WebGLRenderer,
  activeScene: THREE.Scene,
  activeCamera: THREE.Camera,
  target: THREE.WebGLRenderTarget | null,
): boolean {
  const water = level.water;
  if (!water) return false;
  if (water.renderPrimary(activeRenderer, activeScene, activeCamera, target, renderCloudPrimaryScene)) return true;
  // Reduced-resolution water and direct/scissored presentation retain their
  // original passes when the opaque surface cannot be reused exactly.
  water.renderPasses(activeRenderer, activeScene, activeCamera);
  return renderCloudPrimaryScene(activeRenderer, activeScene, activeCamera, target);
}

function updateSceneryForCurrentView(): void {
  const inspecting = editorViewActive;
  level.updateSceneryView(camera, inspecting);
  if (inspecting) editorPreviewLevel?.updateSceneryView(camera, true);
}

function renderPrimaryScene(
  dt = 0,
  prepareOcean = true,
  preCrtOverlay?: CoastPostPreCrtOverlay,
): void {
  // Fit only the rendered gameplay view, after every shared/level camera
  // layer. Restore before simulation, editor snapshots, and the next frame.
  const gameplay = !level.isCampaignMap && current.id !== "warproom" && !editorViewActive &&
    !characterLab && !animationStudio && !stormCutscene && !(resultsPresentation && gameFlow.currentScreen === "results");
  cameraPortraitFraming.apply(camera, TOUCH_PRESENTATION && gameplay);
  try {
    drawPrimaryScene(dt, prepareOcean, preCrtOverlay);
  } finally {
    cameraPortraitFraming.restore(camera);
  }
}

function drawPrimaryScene(
  dt = 0,
  prepareOcean = true,
  preCrtOverlay?: CoastPostPreCrtOverlay,
): void {
  if(renderer.getContext().isContextLost())return;
  updateSceneryForCurrentView();
  if (!preCrtOverlay) gameInterface.setComposited(false);
  configureCoastPost(
    levelPostEnabled ||
      (visualTreatmentActivity(visualTreatmentSettings.value).any &&
        !NO_COAST_POST),
  );
  if (coastPost?.suspended) {
    coastPost.resumeFromGameFlow();
    coastPostResumeCount++;
  }
  const rain=level.rainPresentation;
  coastPost?.setRain(editorViewActive||gameFlow.blocksGameplay?0:rain.amount,rain.time);
  const storm=stormSquall.update(level,rain.time,
    !editorViewActive&&!gameFlow.blocksGameplay&&!paused&&!characterLab&&!animationStudio&&level.skyPreset==='coastal-storm'?(level.atmosphere?.rain?.intensity??0):0);
  if(!roadLight||storm.glow>0)skyProjection.setStormGlow(storm.glow,storm.azimuth);
  const automaticWorldMatrices = prepareWorldFrame(scene);
  const originalTone=renderer.toneMapping,originalExposure=renderer.toneMappingExposure;
  try {
    const toon = shopifyToonActive();
    if (toon) shopifyToon.setCharacter(player.group); else shopifyToon.release();
    const sceneRender = toon ? shopifyToon.render : prepareOcean && level.water ? renderOceanPrimaryScene : renderCloudPrimaryScene;
    if (coastPost) {
      const frozenCup=competition&&!competition.simulating&&competition.phase!=="countdown"&&
        (!gameFlow.blocksGameplay||preparingCompetitionPresentation())&&!gameFlow.developerChromeVisible&&!editor.active;
      coastPost.setFrozenScene(frozenCup?`${level.pickRoot.uuid}:${competition!.phase}:${competition!.runNumber}`:null);
      coastPost.setPortraitInk(!TOUCH_PRESENTATION && !!stormCutscene && isJoeScene(lastStormSequence));
      coastPost.render(dt, preCrtOverlay, sceneRender);
    }
    else if (!sceneRender?.(renderer, scene, camera, renderer.getRenderTarget()))
      renderer.render(scene, camera);
  } finally {
    finishWorldFrame(scene, automaticWorldMatrices);
    renderer.toneMapping=originalTone;renderer.toneMappingExposure=originalExposure;
  }
}

/**
 * The single-player presentation path, including every game-owned overlay.
 * Developer/tool DOM stays outside this function and therefore remains sharp.
 */
function renderGameplayScene(dt = 0, prepareOcean = true, showHud = true): void {
  gameplayAnimation?.prepareRender(camera);
  // His board is posed for this frame: the rail sparks are struck from where it rides.
  grindSparks.update(camera, dt, player.renderSnapVersion, gameplayAnimation?.skate.retarget.board ?? null,
    player.grindSparkRail);
  if (level.downhillRoad || player.fastSkate.active) downhillEffects ??= new DownhillEffects(scene);
  downhillEffects?.update(camera, dt, player, gameplayAnimation?.skate.retarget ?? null, sun, level.downhillRoad);
  if (renderer.getContext().isContextLost()) return;
  // Game-owned UI shares the world resolution on every device.
  const wantsPreCrtUi = coastPost?.active ?? false;
  const wantsPreCrtHud = showHud && wantsPreCrtUi;
  let overlayRan = false;
  ui.setGameHudComposited(wantsPreCrtHud);
  bossUI.setComposited(wantsPreCrtHud);
  gameInterface.setComposited(wantsPreCrtUi);
  renderPrimaryScene(
    dt,
    prepareOcean,
    wantsPreCrtUi
      ? (context) => {
          const size = {
            width: context.inputWidth,
            height: context.inputHeight,
          };
          // Preserve the old visual stack: collected fruit behind the 3D
          // counter models, with all 2D HUD furniture on top of both.
          if (showHud) {
            player.drawFlyingFruit(context.renderer);
            ui.drawIcons(context.renderer, dt, size);
            // The glass and death curtain must cover both health and lives.
            if (level.boss) bossUI.draw(context.renderer, size, context.target);
            ui.drawGameHud(context.renderer, size, context.target, crackedDisplay.paintFrame);
          }
          worldMapUI?.draw(context.renderer, dt, size, context.target);
          gameInterface.draw(context.renderer, size, context.target);
          overlayRan = true;
        }
      : undefined,
  );
  graphicsResidency?.frameDrawn(loadingVortex.active || (gameFlow?.loadingPhase ?? null) !== null);
  if (overlayRan) return;

  // Direct/lite fallback: the DOM copy remains visible, while the two
  // pre-existing WebGL overlay helpers still draw over the world.
  ui.setGameHudComposited(false);
  bossUI.setComposited(false);
  gameInterface.setComposited(false);
  worldMapUI?.draw(renderer, dt);
  if (!showHud) return;
  player.drawFlyingFruit(renderer);
  ui.drawIcons(renderer, dt);
  if(crackedDisplay.paintFrame){
    // Direct/lite also captures world + cracks + curtain as one image.
    ui.setGameHudComposited(true);
    const size=renderer.getSize(new THREE.Vector2());
    const targetSize = { width: size.x, height: size.y };
    if (level.boss) bossUI.draw(renderer, targetSize, null);
    ui.drawGameHud(renderer, targetSize, null, crackedDisplay.paintFrame);
  }
}

function fixedResolutionActive(): boolean {
  // Split screen owns two scissored cameras and deliberately remains on its
  // direct renderer path until it gets two independent pre-CRT surfaces.
  // Its canvas still obeys the preset, even while the composer is bypassed.
  return (
    renderQualitySettings.enabled &&
    !LITE_RENDER
  );
}

function syncPostResolution(): void {
  if (!coastPost) return;
  const optimized = fixedResolutionActive();
  coastPost.setResolutionMode(optimized ? "fixed" : "native");
  coastPost.setPixelRatio(renderer.getPixelRatio());
  const rendererSize = renderer.getSize(new THREE.Vector2());
  coastPost.setSize(rendererSize.x, rendererSize.y);
  if (optimized) {
    coastPost.setInputSize(
      renderQualitySizes.inputWidth,
      renderQualitySizes.inputHeight,
    );
    coastPost.setOutputSize(
      renderQualitySizes.outputWidth,
      renderQualitySizes.outputHeight,
    );
  } else {
    coastPost.syncOutputSizeFromRenderer();
  }
}

let gameFlow!: GameFlowUI;
const menuRewards = new MenuRewardsPresentation();

function drawGameFlowPreCrt(context: Parameters<CoastPostPreCrtOverlay>[0]): void {
  gameFlow.drawPreCrt(
    context.renderer,
    { width: context.inputWidth, height: context.inputHeight },
    context.target,
  );
  menuRewards.draw(context.renderer, { width: context.inputWidth, height: context.inputHeight }, context.target);
  gameInterface.setComposited(true);
  gameInterface.draw(context.renderer, { width: context.inputWidth, height: context.inputHeight }, context.target, gameFlow.menuOpacity);
}

/**
 * Gameplay-backed pause/results screens keep the world's normal LOOK pass,
 * then insert only the game-owned menu at the shared pre-CRT seam.
 */
function renderGameplayWithGameFlow(dt: number): void {
  if (renderer.getContext().isContextLost()) return;
  configureCoastPost(
    levelPostEnabled ||
      (visualTreatmentActivity(visualTreatmentSettings.value).any &&
        !NO_COAST_POST),
  );
  // Capture the clean world once before hiding the semantic DOM and drawing
  // the menu into it; the capture then requests one corrected composited frame.
  const composited =
    gameFlow.currentScreen !== null &&
    !gameFlow.needsPauseThumbnail;
  gameFlow.setPreCrtComposited(composited);
  renderPrimaryScene(
    dt,
    true,
    composited && coastPost?.gameFlowPostActive ? drawGameFlowPreCrt : undefined,
  );
  if (composited && !coastPost?.gameFlowPostActive) {
    const size = renderer.getSize(new THREE.Vector2());
    gameFlow.drawPreCrt(renderer, {width:size.x,height:size.y}, null);
    menuRewards.draw(renderer,{width:size.x,height:size.y},null);
    gameInterface.setComposited(true);gameInterface.draw(renderer,{width:size.x,height:size.y},null);
  }
}

/**
 * Title/loading/Game Over use one dedicated LOOK-free source target while the
 * gameplay composer is collapsed. The existing CRT and Output owners present
 * the scenic title or Gouraud stage, then the cached menu surface.
 */
function renderVortexWithGameFlow(
  dt: number,
  nowMs: number,
  context: NonNullable<GameFlowUI["vortexContext"]>,
): void {
  if(renderer.getContext().isContextLost())return;
  const island = context === 'menu' && gameFlow.currentScreen === 'launch' && !gameFlow.loadingArtworkVisible
    ? level.titleIsland : undefined;
  if (island && !titleScreen) {
    titleScreen = new TitleScreen(island, !titleIntroPlayed);
    titleIntroPlayed = true;
  }
  const title = island ? titleScreen : null;
  if (title?.deferWhileStreaming(dt, nowMs)) return;
  if (title) gameFlowVortex.deactivate();
  const postRequested =
    !LITE_RENDER && (fixedResolutionActive() || crtGuestSettings.enabled);
  if (postRequested) configureCoastPost(false);
  const composited = coastPost?.gameFlowPostActive ?? false;
  gameFlow.setPreCrtComposited(composited || !!title);
  if (composited && coastPost) {
    const path = coastPost.renderGameFlow(
      dt,
      (overlay) => {
        if (title) title.render(overlay.renderer, overlay.target, gameFlow, sky.material.map, dt);
        else gameFlowVortex.render(
          overlay.renderer,
          dt,
          nowMs,
          context,
          overlay.target,
          gameFlow.loadingArtworkVisible,
        );
        drawGameFlowPreCrt(overlay);
      },
      title ? 'title' : context,
    );
    if (path === "post") {
      presentStartupFrame();
      return;
    }
  }

  if (title) title.render(renderer, null, gameFlow, sky.material.map, dt);
  else {
    gameFlow.setPreCrtComposited(false);
    gameInterface.setComposited(false);
    if (!gameFlowVortex.resident) releaseGameplayPostForGameFlow();
    gameFlowVortex.render(renderer, dt, nowMs, context, null, gameFlow.loadingArtworkVisible);
  }
  gameFlow.setPreCrtComposited(true);
  const size = renderer.getSize(new THREE.Vector2());
  gameFlow.drawPreCrt(renderer,{width:size.x,height:size.y},null);
  menuRewards.draw(renderer,{width:size.x,height:size.y},null);
  gameInterface.setComposited(true);gameInterface.draw(renderer,{width:size.x,height:size.y},null,gameFlow.menuOpacity);
  presentStartupFrame();
}

const homeScreenSize = installHomeScreen(resize);

function resize(): void {
  let w = window.innerWidth;
  let h = window.innerHeight;
  // A detached/background iOS viewport may briefly report zero. Treating its
  // height as one would turn a fixed-height preset into an enormous texture.
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return;
  if (homeScreenSize) {
    const size = homeScreenSize(w, h);
    const page = document.documentElement;
    page.style.setProperty("--game-extra-width", size.extraWidth + "px");
    page.toggleAttribute("data-status-column", size.statusColumn);
    w = size.w;
    h = size.h;
  }
  document.documentElement.style.setProperty("--vw", w + "px");
  document.documentElement.style.setProperty("--vh", h + "px");
  // Presets name physical short-edge pixels, independent of DPR or input type.
  renderQualitySizes = renderQualitySettings.computeSizes(
    w,
    h,
  );
  const optimized = fixedResolutionActive();
  const fixedSurface = renderQualitySettings.enabled && !LITE_RENDER;
  // Optimized mode owns exact physical pixels: the world/post composer renders
  // at inputWidth×inputHeight, while the canvas is the CRT's 1×/2×/3× output.
  // Pixel ratio must be one or the browser would multiply that output again.
  // Native/lite retain the original DPR contract for a trustworthy A/B path.
  const pixelRatio = fixedSurface ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  const nativeScale = LITE_RENDER ? 0.5 : 1;
  const renderW = fixedSurface
    ? renderQualitySizes.outputWidth
    : Math.round(w * nativeScale);
  const renderH = fixedSurface
    ? renderQualitySizes.outputHeight
    : Math.round(h * nativeScale);
  resizeRendererSurface(renderer, renderW, renderH, pixelRatio);
  syncPostResolution();
  renderQualityPanel?.setMetrics(renderQualitySizes, optimized, fixedSurface);
  renderer.domElement.style.imageRendering = "";
  const playAspect = w / h;
  // The editor's saved play lens tracks resizes separately so closing cannot
  // restore a stale pre-rotation aspect ratio.
  camera.aspect = playAspect;
  camera.updateProjectionMatrix();
  if (editorViewActive) editor.syncPlayAspect(playAspect);
  gameFlowVortex.invalidate();
  if (gameFlow?.loadingArtworkVisible && gameFlow.vortexContext && gameFlowVortex.diagnostics.loadingTitle) {
    void gameFlowVortex.prepareLoadingTitle(gameFlow.vortexContext, loadingTitleAtlasUrl(renderer.domElement.width, renderer.domElement.height, gameText('LOADING')), gameText('LOADING'));
  }
  loadingVortex.resize();
  gameFlow?.requestGameplayFrame();
}

/** Compile and paint the actual loading path while the curtain is opaque. */
async function prepareLoadingVortexPresentation(): Promise<void> {
  releaseTitleScreen();
  await graphicsRecovery.ready();
  if (await loadingVortex.prepare()) {
    gameFlowVortex.deactivate();
    releaseGameplayPostForGameFlow();
    coastPost?.suspendForLoadingWorker();
    presentStartupFrame();
    return;
  }
  const context = gameFlow.loadingPhase ? 'warp' : gameFlow.vortexContext ?? 'warp';
  await gameFlowVortex.prepareLoadingTitle(context, loadingTitleAtlasUrl(renderer.domElement.width, renderer.domElement.height, gameText('LOADING')), gameText('LOADING'));
  renderVortexWithGameFlow(0, performance.now(), context);
  await afterPresentationPaint();
  renderVortexWithGameFlow(0, performance.now(), context);
}

/** What a fight hides until it wants it, and what he has not used yet, shown while the curtain is down; and put away again. */
function showHidden(on: boolean): void {
  level.storm.warm(on);
  if(!level.boss?.warm)return;
  level.boss.warm(on);player.warmSpin(on);
  if(level.boss.straight){player.warmBoard(on);grindSparks.mesh.visible=on;}
}

/** Warm costly destination resources while the animated loading scene stays visible. */
async function warmDestinationPresentation(): Promise<void> {
  await graphicsRecovery.ready();
  recordPresentationStage('destination:warm');
  await gameFlow.prepareMenuPresentation();
  await presentationAssets.waitUntilSettled();
  if (!gameFlow.destinationVortexContext) {
    if (resultsPresentation) {
      resultsPresentation.update(0);
      frameResults(resultsPresentation);
    } else {
      poseBeforePlay(1/60);
      updateCamera(1);
    }
    if(!gameFlow.currentScreen&&!bonusArrival&&level.startWarpPosition&&player.runTime===0&&
      player.pos.distanceTo(level.startWarpPosition)<1)beginBonusArrival();
    if(competitionOverview())frameCompetitionOverview();
    sky.position.copy(camera.position);
    skyMist.position.copy(camera.position);
    updateSeaHorizon();
    updateWaterPresentation(0);
    if(competitionOverview())updateSunShadow(0,0,-35);
    else updateSunShadow(player.pos.x, player.pos.y - 1, player.pos.z);
    ui.setHUD(currentHudState(), 0);
    recordPresentationStage('destination:texture-upload');
    showHidden(true);
    await warmPresentationTextures(renderer,scene);
    recordPresentationStage('destination:scene-warmup');
    const puffPreparation = (['alpha','add'] as const).map(style=>puffs.createPresentationProxy(style));
    scene.add(...puffPreparation);
    try {
      await warmPresentationScene(renderer,scene,camera,
        [...level.phasePads.map(pad=>({mesh:pad.mesh,material:pad.ghostMat})),
          // every ghost outline shares one line program: warming one is enough
          ...level.phasePads.slice(0,1).map(pad=>({mesh:pad.outline as unknown as THREE.Mesh,material:pad.outlineMat})),
          ...level.plainBlockSamples.map(mesh=>({mesh,material:mesh.material as THREE.Material})),
          // what the first stroke of lightning needs, wherever it stands
          ...(level.storm.active?level.storm.unseen:[]).map(mesh=>({mesh,material:mesh.material}))],
        !LITE_RENDER&&coastPost?.active?[]:level.boss?.straight?'all':[...puffPreparation,...(level.storm.active?level.storm.unseen:[])]);
    } finally { for(const proxy of puffPreparation)proxy.removeFromParent(); showHidden(false); }
  }
}

/** Retain the last loader frame over first-use post/HUD work, then fade to ready pixels. */
function captureLoadingPresentation(): HTMLCanvasElement | null {
  renderVortexWithGameFlow(0,performance.now(),'warp');
  const held = document.createElement('canvas');
  held.width = renderer.domElement.width; held.height = renderer.domElement.height;
  const context = held.getContext('2d');
  if (!context) return null;
  context.drawImage(renderer.domElement,0,0);
  return held;
}

/** Establish and complete the final output path while the loading frame covers it. */
async function prepareDestinationPresentation(): Promise<void> {
  await graphicsRecovery.ready();
  recordPresentationStage('destination:prepare');
  configureCoastPost(levelPostEnabled||
    (visualTreatmentActivity(visualTreatmentSettings.value).any&&!NO_COAST_POST));
  gameInterface.setComposited(coastPost?.active??false);
  competitionUI.setInputBlocked(gameFlow.blocksGameplay);
  competitionUI.render(competition,competitionPresentationSuppressed());
  await gameFlow.prepareMenuPresentation();
  const draw = (): void => {
    const context = gameFlow.vortexContext;
    if (context) renderVortexWithGameFlow(0, performance.now(), context);
    else if (gameFlow.currentScreen) renderGameplayWithGameFlow(0);
    else renderGameplayScene(0, true, level.hudMode !== "hub");
  };
  recordPresentationStage('destination:first-frame');
  draw();
  await waitForPresentationGpu(renderer);
  // The first post/HUD draw can lazily request its own textures or models.
  await presentationAssets.waitUntilSettled();
  await graphicsRecovery.ready();
  draw();
  await waitForPresentationGpu(renderer);
  await afterPresentationPaint();
  recordPresentationStage('destination:ready');
}
window.addEventListener("resize", resize);
// iOS standalone launches don't reliably fire 'resize' once the viewport
// settles behind the Dynamic Island / home indicator — catch the stragglers.
window.visualViewport?.addEventListener("resize", resize);
window.addEventListener("orientationchange", () => setTimeout(resize, 250));
setTimeout(resize, 400);
setTimeout(resize, 1200);
resize();

const input = new Input(false, () => gameFlow?.developerChromeVisible ?? false);
const ui = new UI();
const soundTraceEnabled = new URLSearchParams(location.search).get('soundTrace') === '1';
let soundTraceHud: ReturnType<typeof createSoundTraceHud> | undefined;
// Side-by-side park camera playtests: ?strafe=1 or ?strafe=0 sets Strafe Holds Camera, and
// ?phonelens=1 or ?phonelens=0 Shopify Phone Lens, over any saved tuning (the rows show it).
{
  const params = new URLSearchParams(location.search);
  for (const [param, key] of [["strafe", "parkCamStrafeHold"], ["phonelens", "parkCamPhoneLens"]] as const) {
    const value = params.get(param);
    if (value === "0" || value === "1") TUNING[key] = Number(value);
  }
  ui.syncTuningReadouts();
}
const crackedDisplay=new CrackedDisplay(TOUCH_PRESENTATION);
let competition: JungleCupEvent | null = null;
const competitionUI = new CompetitionPresentation(handleCompetitionAction, {
  bonusAvailable: () => level.allowsBonus && !level.bonusRoundCompleted,
});
const bossUI = new BossPresentation();
const gameInterface = new GameInterfaceSurface(competitionUI);
/** The friend beside you on the first level (src/coach/). He belongs to one built Level, and every other has none. */
let coach: Coach | null = null;
// A boss can borrow the tutorial's device-aware button cues without its lessons or input assistance.
let bossHints: CoachScreen | null = null;
const hintSpot = new THREE.Vector3();
function syncCoach(): void {
  if (coach?.level === level) return;
  coach?.dispose();
  coach = coachFor(level, firstSteps, import.meta.env.BASE_URL);
  if (!coach && level.boss?.cue !== undefined) {
    if (!bossHints) {
      bossHints = new CoachScreen();
      bossHints.prepare(['jump', 'grab']);
    }
  } else if (bossHints) {
    bossHints.dispose();
    bossHints = null;
  }
  gameInterface.coach = coach?.screen ?? bossHints;
}
const campaign = new CampaignStore();
let worldMapController: WorldMapController | null = null;
let worldMapUI: WorldMapUI | null = null;
let gameAudioOptions: GameAudioOptions = loadGameAudioOptions();
sfx.setVolumes(gameAudioOptions);
const crtGuestPanel = createCrtGuestTuningPanel({
  settings: crtGuestSettings,
  bindToggle: (toggle) => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.code !== "F10" || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      )
        return;
      event.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  },
});
renderQualityPanel = createRenderQualityPanel({
  settings: renderQualitySettings,
});
renderQualityPanel.setMetrics(renderQualitySizes, fixedResolutionActive());
renderQualitySettings.subscribe(() => {
  resetRenderFrameLimiter();
  resize();
  gameFlow?.refreshRenderResolution();
});
const skateboardPanel = createSkateboardTuningPanel({
  settings: skateboardSettings,
});
const spinPanel = createSpinTuningPanel({
  settings: spinRingSettings,
  groundedSkateSettings: groundedSkateSpinRingSettings,
});
const visualTreatmentPanel = createVisualTreatmentPanel(
  visualTreatmentSettings,
);
const textPanel = createSecondaryTextPanel();
ui.addDebugPanel({ id: 'text', label: 'TEXT', element: textPanel, width: 330,
  openAttribute: 'open', setOpen: open => { textPanel.open = open; } });
for (const [id, label, panel, width] of [
  ['crt', 'CRT', crtGuestPanel, 620],
  ['render', 'RENDER', renderQualityPanel, 420],
  ['board', 'BOARD', skateboardPanel, 424],
  ['spin', 'SPIN', spinPanel, 424],
  ['look', 'LOOK', visualTreatmentPanel, 470],
] as const) ui.addDebugPanel({ id, label, element: panel.element, width, setOpen: open => panel.setOpen(open) });
const presentationPanelHosts = [
  crtGuestPanel.element, renderQualityPanel.element, skateboardPanel.element,
  spinPanel.element, visualTreatmentPanel.element, textPanel,
];
const closePresentationPanels = (): void => ui.closeDebugPanels();
const toggleCharacterTailVisibility = (): void => {
  player.toggleCharacterTailVisibility();
  const state = player.characterTailVisibilityState;
  ui.showDebugMessage("debug-control", 'CHARACTER TAIL', state.detail, 1800);
};
// Full authoring studios remain available inside TUNER; inline debug controls
// now use the same right-hand tabs on mouse, keyboard and touch devices.
ui.setPresentationTools([
  { label: 'WATER', open: () => void openWaterStudioTool() },
  { label: 'ANIMATION', open: () => void openAnimationStudioTool() },
  { label: 'CHARACTER', open: () => void openCharacterLabTool() },
  { label: 'TAIL', open: toggleCharacterTailVisibility },
]);
const syncToolPanelState = (): void => {
  const open = !document.body.classList.contains('game-debug-hidden')
    && presentationPanelHosts.some(host => host.hasAttribute('data-open') || host.hasAttribute('open'));
  if (document.body.classList.contains('tool-panel-open') !== open)
    document.body.classList.toggle('tool-panel-open', open);
};
const panelObserver = new MutationObserver(syncToolPanelState);
for (const host of presentationPanelHosts)
  panelObserver.observe(host, { attributes: true, attributeFilter: ['data-open', 'open'] });
panelObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
syncToolPanelState();
visualTreatmentSettings.subscribe((value) => {
  configureCoastPost(
    levelPostEnabled || (visualTreatmentActivity(value).any && !NO_COAST_POST),
  );
});
const recorder = new Recorder();
const replayer = new Replayer(() => ui.syncTuningReadouts());
adoptLegacyLevels(); // one-shot: old single-slot edits become real user levels
forgetRetiredFeatureData(window.localStorage); // level sync and its token are retired
const oceanReview = new URLSearchParams(window.location.search).has(
  "oceanreview",
);
const oceanOverview = new URLSearchParams(window.location.search).has(
  "oceanoverview",
);
const coastPhysicsReview = new URLSearchParams(window.location.search).has(
  "coastphysics",
);
const linkedTool = requestedTool(location.search, location.hash);
const playtestParams = new URLSearchParams(window.location.search);
// Local review page only: time controls and deterministic native-input replay.
const launchReview = import.meta.env.DEV && playtestParams.has('launchReview')
  ? {rate:1,advance:0,beforeStep:null as (()=>void)|null,
    restoreCamera:null as (()=>void)|null,afterCamera:null as (()=>void)|null} : null;
const playtestRequested = playtestParams.has("playtest");
let requestedEnemy=playtestRequested&&playtestParams.get('level')==='enemy-lab'?playtestParams.get('foe'):null;
// Local playtests are an inspection sandbox; durable campaigns keep their unlocks.
const playtestUnlockAll = playtestRequested && !playtestParams.has("lockedProgression")
  && ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
const shellBypass =
  LITE_RENDER ||
  oceanReview ||
  oceanOverview ||
  coastPhysicsReview ||
  linkedTool !== null ||
  playtestRequested ||
  localStorage.getItem("solProtoEditorOpen") === "1";
ui.setLifeCheatEnabled(shellBypass);
// Resolve the destination before constructing any world. Even a locally edited
// greybox needs its source registered first for migrations and Restore Original.
const linkedLevelId = playtestRequested ? playtestParams.get("level") : null;
// A separate placement practice tab should neither resume nor clear the
// editor the designer still has open in the original tab.
const practiceKey = linkedLevelId && playtestParams.get('encounter');
const reopenEditor = !linkedTool && !practiceKey && localStorage.getItem("solProtoEditorOpen") === "1";
const editorTarget = reopenEditor ? localStorage.getItem("solProtoEditorTarget") : null;
async function resolveStartupLevel(): Promise<LevelEntry> {
  const candidates = [
    linkedLevelId,
    linkedLevelId === null ? editorTarget : null,
    oceanReview || coastPhysicsReview ? "beachfront" : null,
    shellBypass ? localStorage.getItem("solProtoLevelId") : null,
  ];
  for (const id of candidates) {
    if (!id) continue;
    if (isGreyboxLevel(id)) {
      try {
        await downloadGreyboxLevel(id);
      } catch (error) {
        console.error(`Could not download the greybox level ${id}.`, error);
        // A saved edit can still be played offline. Never silently open a
        // different remembered course in place of a known destination.
        return findLevel(id) ?? defaultLevel();
      }
    }
    const entry = findLevel(id);
    if (entry) return entry;
  }
  return findLevel(DEFAULT_LEVEL_ID)!;
}
let current = await resolveStartupLevel();
let level: Level;
const initialSceneChildren = new Set(scene.children);
// Show the menu over open water first. The island streams into the shot
// without blocking New Game or Continue (sceneryLoadHold.ts).
if (!shellBypass) holdSceneryLoads();
try {
  level = new Level(scene, current);
} catch (error) {
  console.error("Stored level failed to build; loading the safe default.", error);
  for (const child of [...scene.children])
    if (!initialSceneChildren.has(child)) scene.remove(child);
  current = defaultLevel();
  localStorage.setItem("solProtoLevelId", current.id);
  level = new Level(scene, current);
}
installSceneryShadowPass(renderer, () => level);
let loadedLevelId = current.id;
let acc = 0;
const frameStats = {
  frame: 0,
  rawDt: 0,
  dt: 0,
  simSteps: 0,
  totalFixedSteps: 0,
  replayFrame: 0,
  accumulator: 0,
  alpha: 0,
  snapVersion: 0,
  simX: 0,
  simY: 0,
  simZ: 0,
  renderX: 0,
  renderY: 0,
  renderZ: 0,
  speed: 0,
  vVel: 0,
  state: "ride",
  grounded: false,
  bailTime: 0,
  bailRecovery: 0,
  specialMeter: 0,
  specialReady: false,
  specialName: null as string | null,
  specialSequence: 0,
  cameraTargetX: 0,
  cameraTargetY: 0,
  cameraTargetZ: 0,
  cameraX: 0,
  cameraY: 0,
  cameraZ: 0,
  cameraFov: TUNING.camFov,
  cameraSpeedFovBoost: 0,
  cameraLookYaw: 0,
  cameraLookPitch: 0,
};
const frameProbe = new URLSearchParams(window.location.search).has("frameprobe")
  ? document.createElement("pre")
  : null;
if (frameProbe) {
  frameProbe.id = "frame-probe";
  frameProbe.style.display = "none";
  document.body.appendChild(frameProbe);
}
const crtDiagnosticsProbe = new URLSearchParams(window.location.search).has(
  "crtdiag",
)
  ? document.createElement("pre")
  : null;
if (crtDiagnosticsProbe) {
  crtDiagnosticsProbe.id = "crt-diagnostics";
  crtDiagnosticsProbe.style.display = "none";
  document.body.appendChild(crtDiagnosticsProbe);
}
const renderDiagnosticsProbe = new URLSearchParams(window.location.search).has(
  "renderdiag",
)
  ? document.createElement("pre")
  : null;
const renderDiagnosticsSize = new THREE.Vector2();
if (renderDiagnosticsProbe) {
  renderDiagnosticsProbe.id = "render-diagnostics";
  renderDiagnosticsProbe.style.display = "none";
  document.body.appendChild(renderDiagnosticsProbe);
}
const lookDiagnosticsProbe = new URLSearchParams(window.location.search).has(
  "lookdiag",
)
  ? document.createElement("pre")
  : null;
if (lookDiagnosticsProbe) {
  lookDiagnosticsProbe.id = "look-diagnostics";
  lookDiagnosticsProbe.style.display = "none";
  document.body.appendChild(lookDiagnosticsProbe);
}
let editorSavedAcc: number | null = null;
let editorSavedMessage: ReturnType<UI["captureMessage"]> = null;
// A pristine hand-coded built-in keeps rendering from its exact original
// builder when first opened. Its captured data is built as a hidden,
// raycastable editor proxy; the proxy becomes the real level only after an
// actual mutation. This makes selection possible without a destructive open.
let editorPreviewLevel: Level | null = null;
// PS1 smoke and dust. One system for every soft effect; it owns its own pooled
// buffers and adds a handful of meshes to the scene that outlive level swaps
// (they carry userData.shared, so Level.dispose() leaves them alone).
puffs.attach(scene);
// ?lite is the low-end path everywhere else in this file, so it is here too:
// fewer puffs, simpler rings, no child layers.
puffs.setQuality(LITE_RENDER ? "low" : "high");
// Swirls: the band-based wormhole discs (src/swirls.ts) and the preserved
// sine-field visualizer discs (src/swirlfield.ts) — separate systems.
swirls.attach(scene);
fieldSwirls.attach(scene);
// The first HUD projection also runs during startup, before campaign adoption.
let runStartRewards = {
  crystal: false,
  boxGem: false,
  comboGem: false,
};
const player = new Player(scene);
let runStartInventory = { lives: player.lives, fruit: player.fruit };
player.onWipeout = () => competition?.bail();
player.onPresentationRestart(() => recorder.forgetStartPoses());
player.onPresentationRestart(() => coach?.restart());
const playerAnimationBinding = RigBinding.fromDefinition(player.animationRig.root,
  withSkatePresentationRig(RigBinding.fromSculptRuntime(player.animationRig.root, { strict: false }).definition), { strict: false });
const playerAnimationStarter = createPlayerStarterAnimationSuite(
  playerAnimationBinding.definition,
);
let playerAnimationDocument: AnimationSuiteDocument = playerAnimationStarter;
try {
  const savedAnimationDocument = createLocalDraftStore().load(playerAnimationStarter.id);
  playerAnimationDocument = savedAnimationDocument
    ? reconcilePlayerStarterAnimationSuite(savedAnimationDocument, playerAnimationBinding.definition)
    : playerAnimationStarter;
} catch {
  // Private browsing/storage policy: the source-owned starter suite remains
  // fully usable, but the current session will not resume a previous draft.
}
const characterAnimationRuntime: CharacterAnimationRuntime =
  createCharacterAnimationRuntime(player, playerAnimationDocument);
let gameplayAnimation:GameplayAnimationPresentation|null=null;
// The standing board's footwork, as the Shopify park draws it: the slow stop,
// the stand, the pivot, the step off and on, and the board's wall kick.
// Load alongside the base animation. Only mounted starts need the standing
// clip installed before the loading screen reveals the first pose.
let parkRiderPose:ParkRiderPose|null=null;
let parkRiderPreparation:Promise<void>|undefined;
// The comparison lab owns A/B/C/D selection. Every ordinary game entry uses D.
const comparisonAnimation=/\/(jump-review|skate-playtest)\.html$/.test(location.pathname);
let animationPreparation: Promise<void> = Promise.resolve();
try {
  const preferredAnimationDrafts = createPreferredDraftStore();
  animationPreparation = preferredAnimationDrafts
    .load(playerAnimationStarter.id)
    .then((document) => {
      if (!document || animationStudio) return;
      const reconciled = reconcilePlayerStarterAnimationSuite(
        document,
        playerAnimationBinding.definition,
      );
      playerAnimationDocument = reconciled;
      characterAnimationRuntime.setDocument(reconciled);
    })
    .catch(() => {
      // The synchronous local draft or source starter remains authoritative.
    });
} catch {
  // IndexedDB can be disabled independently of localStorage.
}
if(!comparisonAnimation){
  animationPreparation=Promise.all([animationPreparation,prepareGameplayAnimationAssets()]).then(([,assets])=>{
    playerAnimationDocument=gameplayAnimationDocument(playerAnimationDocument,playerAnimationBinding.definition,assets.jak);
    characterAnimationRuntime.setDocument(playerAnimationDocument);
    gameplayAnimation=new GameplayAnimationPresentation(player,scene,assets);
  });
  // Only a park's standing-board footwork reads this stock; it need not delay the title.
  parkRiderPreparation=Promise.all([animationPreparation,whenSceneryLoadsMayStart().then(loadParkRiderStock)]).then(([,stock])=>{
    const skate=gameplayAnimation!.skate,pose=new ParkRiderPose(player,skate.retarget.board,stock);
    pose.install(skate);
    parkRiderPose=pose;
  }).catch(error=>console.warn('The standing board footwork could not be loaded.',error));
}

// RUN MODES: the time trial and the combo run. Both start by walking into a
// pickup that sits near the spawn, which is exactly wrong when you are testing
// plain platforming — hence the MENU switch.
// Called on every level load and whenever either input to it changes, so the
// world, the player and the button label can never disagree.
let runModesOn = localStorage.getItem("solProtoRunModes") !== "off";
let endlessDeathsOn = loadGamePlayMode() === 'modern';
let replaySavedEndlessDeaths: boolean | null = null;
function applyEndlessDeaths(): void {
  const active = endlessDeathsOn && !player.bonusMode;
  player.endlessDeaths = active;
  ui.setEndlessDeaths(active);
}
function restoreReplayRunRule(): void {
  if (replaySavedEndlessDeaths === null) return;
  endlessDeathsOn = replaySavedEndlessDeaths;
  replaySavedEndlessDeaths = null;
  applyEndlessDeaths();
}
function applyRunModes(): void {
  // Editor previews show every authored activator even when the gameplay
  // preference normally hides run modes. The sim is frozen,
  // so visibility cannot accidentally start one.
  const campaignUnlocked =
    !isCampaignLevel(current.id) ||
    campaign.runModesUnlocked(current.id);
  const campaignRunModesOn = shellBypass ? runModesOn : true;
  const on =
    editorViewActive ||
    (campaignRunModesOn &&
      campaignUnlocked &&
      level.hudMode === "standard");
  level.setRunModesEnabled(on);
  ui.setRunModes(campaignRunModesOn && campaignUnlocked);
  if (on) return;
  // switching off mid-run cancels it rather than freezing a live clock on screen
  level.setTimeTrial(false);
  level.setComboRun(false);
  player.ttActive = false;
  player.comboRun = false;
  ui.setTimeTrial(false);
  ui.comboHalo("off");
  ui.setRunRows(false);
}

const cameraLoopMatrix=new THREE.Matrix4(),cameraLoopRotation=new THREE.Quaternion();
player.cam = camera; // collected wumpa fly to the HUD counter — the flight needs the lens
// ...and it needs to know where the counter IS. Read live off the icon's own
// box rather than a guessed corner: the HUD is sized in vh and the counter
// hides entirely during a run mode.
player.hudFruitAt = () => ui.fruitIconAt();
ui.onBonusFruitFlight = (count) => player.showBonusFruitPayout(count);
if (shellBypass) campaign.startEphemeral({ unlockAll: playtestUnlockAll });
player.enterLevel(current.id);
player.hubMode = (current.id === "warproom" || level.isCampaignMap);
applyEndlessDeaths();
player.respawn(level, true);
applyRunModes(); // the saved MENU switch decides whether the pickups are there
applyTheme();
applyShadowFlags();
syncCampaignPortalProgress();
recorder.start(current.id, endlessDeathsOn, level.setPieces.visited); // the take always runs: level load -> now

gameFlow = new GameFlowUI(
  campaign,
  {
    onDeveloperChromeChange: (visible) => ui.setDebugMessagesEnabled(visible),
    onNewGame: startFirstAdventure,
    onLoadGame: loadCampaign,
    onSaveGame: saveCampaignFromWarp,
    onAutosaveChange: setCampaignAutosave,
    onQuitToMain: quitCampaignToMain,
    onResume: resumeFromPause,
    onRestart: restartCurrentRun,
    onQuitLevel: quitCurrentLevel,
    onLevelSelect: selectLevelFromMenu,
    getLevelSelectFocus: () => (current.id === "warproom" || level.isCampaignMap)
      ? worldMapController?.selectedKey ?? campaign.recommendedMapLevelKey()
      : campaignLevelById(bonusSession?.parentEntry.id ?? current.id)?.progressKey
        ?? greyboxParentKey(bonusSession?.parentEntry.id ?? current.id) ?? campaign.recommendedMapLevelKey(),
    onGameOverRetry: retryAfterGameOver,
    onGameOverQuit: quitAfterGameOver,
    onResultsRetry: retryFromResults,
    onResultsContinue: continueFromResults,
    onAudioOptions: applyGameAudioOptions,
    getCrtEnabled: () => crtGuestSettings.enabled,
    onCrtEnabled: (enabled) => {
      crtGuestSettings.setEnabled(enabled);
      gameFlow.requestGameplayFrame();
    },
    getRenderResolution: () => renderQualitySettings.regularResolution,
    onRenderResolution: (resolution) => {
      renderQualitySettings.setRegularResolution(
        resolution === "max" ? null : resolution,
      );
    },
    getPlayMode: () => endlessDeathsOn ? 'modern' : 'classic',
    getRelicTarget: (id) => resolveRelicTime(id, findLevel(id)?.data),
    getMedalTargets: (id) => resolveMedalTimes(id, findLevel(id)?.data),
    onPlayMode: applyGamePlayMode,
    prepareLoadingVortex: prepareLoadingVortexPresentation,
    independentLoadingVortex: () => loadingVortex.active,
    revealLoadingVortex: () => loadingVortex.reveal(),
    waitForDestinationAssets: prepareActivePresentationAssets,
    warmDestinationFrame: warmDestinationPresentation,
    captureLoadingFrame: captureLoadingPresentation,
    prepareDestinationFrame: prepareDestinationPresentation,
    onTransitionComplete: () => {
      guardGameplayFromMenu();
      clearBonusArrival();
      loadingVortex.release();
      applyQueuedDebugLevel();
    },
  },
  gameAudioOptions,
);
gameFlow.setStartupLoading(true);
if (takeStartupDebugToggle()) gameFlow.toggleDeveloperChrome();
worldMapUI = new WorldMapUI(campaign, {
  getRelicTarget: (id) => resolveRelicTime(id, findLevel(id)?.data),
  getMedalTargets: (id) => resolveMedalTimes(id, findLevel(id)?.data),
  onMapTap: (clientX, clientY) => {
    if (editor.active || gameFlow.blocksGameplay || (current.id !== "warproom" && !level.isCampaignMap)) return;
    const rect = renderer.domElement.getBoundingClientRect();
    worldMapController?.touchMap(clientX - rect.left, clientY - rect.top, rect.width, rect.height, camera);
  },
  onEnter: () => {
    worldMapController?.enterSelected();
  },
  onOpenSection: (section) => {
    worldMapController?.openSection(section);
  },
});
worldMapController = new WorldMapController(campaign, player, {
  onSelection: (progressKey, moving, directions) => {
    worldMapUI?.setSelection(progressKey, moving, directions);
  },
  onEnterLevel: enterCampaignLevel,
  onOpenSection: openWorldMapSection,
});
if ((current.id === "warproom" || level.isCampaignMap)) {
  worldMapController.activate(level, null);
  worldMapUI.show(worldMapController.selectedKey);
}
ui.setLevel(
  current.id,
  level.hudMode,
  player.fruitCollectionRevision,
  input.inventoryHeld,
);
ui.setHUD(currentHudState(), 0);
gameFlow.setWarpRoom((current.id === "warproom" || level.isCampaignMap));
if (shellBypass) gameFlow.hide();
else gameFlow.showLaunch();
syncCompetitionLevel(false);

let practice: { level: Level; focus: Opponent; stop: number; pending: boolean } | undefined;
if (practiceKey && linkedLevelId === current.id && isCampaignLevel(current.id) &&
    !level.boss && !level.runMode && !linkedTool && !playtestParams.has('cutscene')) {
  const edited = isOverridden(current.id);
  if (!edited) {
    try {
      const { coursePractice } = await import('./enemies/coursePlacements');
      const { practiceOpponent } = await import('./enemies/practice');
      const post = (await coursePractice(current.id)).find(p => p.key === practiceKey);
      const focus = post && practiceOpponent(level, post);
      if (post && focus) practice = { level, focus, stop: post.stop, pending: true };
    } catch (error) {
      console.warn('Could not match the practice placement.', error);
    }
  }
  if (!practice) ui.showDebugMessage('debug-control', 'COURSE START',
    edited ? 'Playing your local edit. Practice links use the published course.' :
      'This placement changed. Choose it again in the Enemy Lab.', 4500);
}

// Every solid mesh in the world both casts and receives. It's a whole-scene
// traverse rather than per-builder flags because the builders are hundreds of
// call sites and a missed one reads as a hole in the lighting. Things that are
// not surfaces opt out with userData.noShadow: the sky dome, the water/lava
// planes, the blob shadow and landing X, particle sprites, editor ghosts.
function applyShadowFlags(root: THREE.Object3D = scene): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    let skip = false;
    let n: THREE.Object3D | null = m;
    while (n) {
      if (n.userData.noShadow || n.userData.editorGhost) skip = true;
      n = n.parent;
    }
    const mat = m.material as THREE.Material | THREE.Material[];
    const one = Array.isArray(mat) ? mat[0] : mat;
    // Unlit basic materials are effects (glows, markers, sky), not surfaces.
    if (one && (one as THREE.MeshBasicMaterial).isMeshBasicMaterial)
      skip = true;
    m.castShadow = !skip && m.userData.castShadow !== false;
    m.receiveShadow = !skip && m.userData.receiveShadow !== false;
  });
}

interface BonusSession {
  parentLevel: Level;
  parentEntry: LevelEntry;
  parentState: PlayerRunState;
  returnPoint: THREE.Vector3;
  parentFruit: PlayerWorldFruitSnapshot[];
  parentCompetition: JungleCupEvent | null;
  parentBonusMode: boolean;
  parentHubMode: boolean;
  parentCompetitionMode: boolean;
}

let bonusSession: BonusSession | null = null;
let resultsPresentation: ResultsPresentation | null = null;

function clearResultsPresentation(): void {
  resultsPresentation?.dispose();
  resultsPresentation = null;
  camera.clearViewOffset();
}
let currentRunBonusBoxes = 0;
let pendingCompletion:
  | { kind: "normal" | "bonus" }
  | { kind: "time-trial"; time: number }
  | null = null;
let pendingMapUnlockReveal: string[] = [];
let campaignMapOriginId = "warproom";

function syncCampaignPortalProgress(): void {
  if ((current.id !== "warproom" && !level.isCampaignMap)) return;
  if (worldMapController?.active) {
    worldMapController.refresh();
    return;
  }
  level.setCampaignMapProgress(
    campaign.recommendedMapLevelKey(),
    (levelId) => campaign.levelProgress(levelId),
    (key) => campaign.levelUnlocked(key),
  );
}

function adoptCommittedCampaignProgress(levelId: string): void {
  level.setBonusPlatformLocked(false);
  currentRunBonusBoxes = 0;
  player.bonusCrates = 0;
  const progress = campaign.levelProgress(levelId);
  level.setCommittedCollectibles({
    crystal: progress?.crystal ?? false,
    boxGem: progress?.boxGem ?? false,
  });
  if (!progress) {
    runStartRewards = {
      crystal: false,
      boxGem: false,
      comboGem: false,
    };
    return;
  }
  player.setCampaignRelics({
    crystal: progress.crystal,
    gem: progress.boxGem,
    combo: progress.comboGem,
  });
  runStartRewards = {
    crystal: progress.crystal,
    boxGem: progress.boxGem,
    comboGem: progress.comboGem,
  };
}

// A playtest link takes precedence over the remembered course on reload.
// Keep that link in sync when the user changes courses in the same tab.
function rememberLevel(id: string): void {
  try { localStorage.setItem("solProtoLevelId", id); }
  catch { /* A session-only edit stays playable even if storage is full. */ }
  if (!window.location?.href) return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("playtest") || !url.searchParams.has("level") || url.searchParams.get("level") === id) return;
  url.searchParams.set("level", id);
  url.searchParams.delete("encounter");
  try { history.replaceState(history.state, "", url); }
  catch { /* Embedded previews can restrict history writes. */ }
}

function switchLevel(
  id: string,
  preserveEditor = false,
  preserveInventory = false,
  warpReturnFromKey: string | null = null,
  beforeSwitch?: () => void,
): boolean {
  // An id that no longer exists — a deleted user level, a replay or saved
  // editor target from an older list — resolves to the default course rather
  // than taking the whole game down on entry.name.toUpperCase().
  const campaignTarget = campaignLevelById(id);
  if (campaignTarget?.inactive) return false;
  if (editor.inspectingPlaytest && !preserveEditor && !editor.finishEdits()) return false;
  const entry =
    findLevel(id) ??
    (campaignTarget?.fallbackLevelId
      ? findLevel(campaignTarget.fallbackLevelId)
      : null) ??
    findLevel(DEFAULT_LEVEL_ID)!;
  // A schema-valid library entry can still exceed the exact construction
  // workload limit. Build before changing the active run or releasing any of
  // its resources, so selecting/restoring that entry cannot blank the world.
  let candidate: Level;
  const buildForEditor = preserveEditor && editor.active && !editor.inspectingPlaytest;
  const changedBuildMode = setEditorBuild(buildForEditor);
  try {
    candidate = new Level(scene, entry, level);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "invalid level data";
    console.warn(`Could not load level ${entry.name}: ${detail}`);
    return false;
  } finally {
    if (changedBuildMode) setEditorBuild(!buildForEditor);
  }
  // Note what the level being left drew while it is still in the scene.
  graphicsResidency?.levelChanged();
  // Menu inventory/pause changes must precede respawn, but only after the
  // destination exists. A refused load leaves that live run state untouched.
  beforeSwitch?.();
  stormCutscene?.close(false);
  ui.hideMessage();
  if (bonusSession) discardSuspendedBonus();
  clearResultsPresentation();
  current = entry;
  rememberLevel(entry.id);
  if (replayer.active) {
    // a manual level switch cancels a running replay (and restores tuning)
    replayer.end();
    restoreReplayRunRule();
    ui.setReplayBadge(false);
  }
  // Gameplay/replay switches always close the editor, even for the same id.
  // The sole exception is the editor's own duplicate/import retarget flow.
  if (editor.active && !preserveEditor) {
    editor.exit();
    editorSavedAcc = null;
    editorSavedMessage = null;
  }
  if (editorPreviewLevel) {
    editorPreviewLevel.dispose(level);
    editorPreviewLevel = null;
  }
  worldMapController?.deactivate();
  worldMapUI?.hide();
  cloudPathPass.release();
  desertHeat.release();
  flameHeat.release();
  shopifyToon.release();
  parkChaseCamera.reset();
  releaseTitleScreen();
  level.dispose(candidate);
  puffs.clear(); // no cloud from the level you just left hanging over the new one
  swirls.clear();
  fieldSwirls.clear();
  level = candidate;
  loadedLevelId = entry.id;
  puffs.attach(scene);
  const warpReturnPose =
    (entry.id === "warproom" || level.isCampaignMap) && warpReturnFromKey
      ? level.campaignPortalReturnPose(warpReturnFromKey)
      : null;
  // Bank the old shelf and select the target before resetting its run state.
  player.enterLevel(entry.id);
  player.bonusMode = false;
  player.hubMode = (entry.id === "warproom" || level.isCampaignMap);
  player.competitionMode = isCompetitionLevel(entry.id);
  currentRunBonusBoxes = 0;
  player.respawn(level, true, preserveInventory, warpReturnPose ?? undefined);
  syncCampaignPortalProgress();
  // Save data wins after the rider's hard reset. Level stores the crystal
  // baseline too, so a later reset cannot resurrect it.
  adoptCommittedCampaignProgress(entry.id);
  runStartInventory = { lives: player.lives, fruit: player.fruit };
  applyRunModes(); // the new level's pickups obey the switch too
  applyTheme();
  applyShadowFlags();
  ui.setLevel(
    entry.id,
    level.hudMode,
    player.fruitCollectionRevision,
    input.inventoryHeld,
  );
  ui.setHUD(currentHudState(), 0);
  gameFlow?.setWarpRoom((entry.id === "warproom" || level.isCampaignMap));
  if ((entry.id === "warproom" || level.isCampaignMap) && worldMapController && worldMapUI) {
    const focusKey = warpReturnFromKey ?? campaign.recommendedMapLevelKey();
    worldMapController.activate(level, focusKey);
    worldMapUI.show(worldMapController.selectedKey);
  }
  recorder.start(entry.id, endlessDeathsOn); // fresh take from this load
  (window as unknown as Record<string, unknown>).__game &&
    ((
      (window as unknown as Record<string, unknown>).__game as Record<
        string,
        unknown
      >
    ).level = level);
  if (preserveEditor) editor.onLevelRebuilt();
  syncCompetitionLevel(preserveEditor);
  return true;
}

function syncCompetitionLevel(editing = false): void {
  player.competitionMode = isCompetitionLevel(current.id) && !editing;
  competition = player.competitionMode ? new JungleCupEvent(Math.random, () => sfx.countdownBeep(),competitionCourse(current.id)) : null;
  competitionUI.render(competition, gameFlow.blocksGameplay || editing);
  if (competition) {
    ui.setLevel(current.id, "competition", player.fruitCollectionRevision, input.inventoryHeld);
    applyTheme();
  }
}

function competitionOverview():boolean {
  return !!competition&&!competition.simulating&&competition.phase!=="countdown"&&!editor.active;
}
function frameCompetitionOverview():void {
  const forward=camF.clone();forward.y=0;forward.normalize();
  camera.up.set(0,1,0);
  camera.position.copy(player.pos).addScaledVector(forward,-TUNING.camDist);camera.position.y+=TUNING.camHeight;
  const aim=new THREE.Vector3();setCameraRigAim(aim,camera.position,forward,TUNING.camPitch);camera.lookAt(aim);
  camera.fov=TUNING.camFov;camera.updateProjectionMatrix();
}
function preparingCompetitionPresentation():boolean {
  return !!competition&&!gameFlow.currentScreen&&
    (gameFlow.loadingPhase==='prepare-destination'||gameFlow.loadingPhase==='reveal');
}
function competitionPresentationSuppressed():boolean {
  return editor.active||(gameFlow.blocksGameplay&&!preparingCompetitionPresentation());
}

function commitCompetitionVictory(): void {
  if (!competition?.won || competition.resultCommitted) return;
  competition.resultCommitted = true;
  const unlockedBefore = new Set(CAMPAIGN_LEVELS.filter(d => campaign.levelUnlocked(d.progressKey)).map(d => d.progressKey));
  competition.cupAwarded = campaign.commitCompetitionWin(current.id);
  pendingMapUnlockReveal = CAMPAIGN_LEVELS.filter(d => !unlockedBefore.has(d.progressKey) && campaign.levelUnlocked(d.progressKey)).map(d => d.progressKey);
}

function handleCompetitionAction(action: CompetitionAction): void {
  if(gameFlow.loadingPhase)return;
  recordPresentationStage('competition:'+action);
  if (!competition || !isCompetitionLevel(current.id)) return;
  if (action === "bonus") {
    if (!competition.simulating && competition.phase !== "countdown") enterBonusRound();
    return;
  }
  if (action === "retry") {
    competition = new JungleCupEvent(Math.random, () => sfx.countdownBeep(),competitionCourse(current.id));
    adoptCommittedCampaignProgress(current.id);
    action = "start";
  }
  if (action === "start" && competition.startRun()) {
    applyTheme();
    parkChaseCamera.reset();
    player.respawn(level, true, true);
    player.competitionMode = true;
    scene.updateMatrixWorld(true);
    player.commitRenderStep(level);
    ui.deathFade(false);
    ui.resetHudTransients(player.fruitCollectionRevision, false);
    input.consumeEdges(true); acc = 0;
  } else if (action === "standings" && competition.showStandings()) {
    if (competition.phase === 'final') campaign.recordLevelFinished(current.id);
    commitCompetitionVictory();
  } else if (action === "exit") {
    // The successful level switch retires the event. A rejected map build
    // must leave this scorecard available, just like other level transitions.
    continueFromResults();
  }
  competitionUI.render(competition);
}

function currentCampaignName(): string {
  const entry = bonusSession?.parentEntry ?? current;
  return campaignLevelById(entry.id)?.name ?? entry.name;
}

function applyGameAudioOptions(options: GameAudioOptions): void {
  gameAudioOptions = { ...options };
  saveGameAudioOptions(gameAudioOptions);
  sfx.setVolumes(gameAudioOptions);
}

function applyGamePlayMode(mode: GamePlayMode): void {
  // A home/hub option, never a mid-course rules/economy switch. Applying it must
  // not respawn the player, reset progress, or consume/replenish stored lives.
  const homeOptions = gameFlow.currentScreen === 'options' && gameFlow.vortexContext === 'menu';
  if (!homeOptions && current.id !== 'warproom' && !level.isCampaignMap) return;
  if (replayer.active) {
    replayer.end();
    restoreReplayRunRule();
    ui.setReplayBadge(false);
  }
  endlessDeathsOn = mode === 'modern';
  saveGamePlayMode(mode);
  applyEndlessDeaths();
  ui.setHUD(currentHudState(), 0);
}

function guardGameplayFromMenu(): void {
  input.armMenuReleaseGuard();
}

/** A first New Game on this device can open on the beach (OPENS_NEW_GAME); later ones go straight to the map. */
function startFirstAdventure(slot: number): void {
  if (!OPENS_NEW_GAME || firstSteps.done) { startNewCampaign(slot); return; }
  campaignMapOriginId = "warproom";
  pendingMapUnlockReveal = [];
  guardGameplayFromMenu();
  void gameFlow.transition(async () => {
    const save = campaign.newGame(slot);
    player.lives = save.lives;
    player.fruit = save.fruit;
    // A first level that will not build must never block New Game: the map opens instead.
    if (!switchLevel(FIRST_LEVEL_ID, false, true) && !switchLevel("warproom", false, true)) return;
    paused = false;
    try {
      await prepareActivePresentationAssets();
    } catch (error) {
      console.error("Could not prepare the first level; opening the Island Map.", error);
      if (!switchLevel("warproom", false, true)) throw error;
      await prepareActivePresentationAssets();
    }
    gameFlow.hide();
  });
}

/** The gate leads straight onto the map: no score sheet for a first walk on the beach. */
function finishFirstAdventure(): void {
  player.bankFlyingFruit();
  const firstClear = !campaign.levelProgress(current.id)?.cleared;
  campaign.commitClear(current.id, { crystal: false, boxGem: false, comboGem: false });
  if (firstClear) {
    const next = CAMPAIGN_LEVELS.find(level => level.unlockAfter.includes(FIRST_LEVEL_ID));
    if (next) campaign.setMapFocus(next.progressKey);
  }
  campaign.updateInventory(player.lives, player.fruit);
  if (!shellBypass) firstSteps.finish(); // an inspection run leaves the player's own record alone
  guardGameplayFromMenu();
  void gameFlow.transition(async () => {
    if (!switchLevel("warproom", false, true)) return;
    paused = false;
    await prepareActivePresentationAssets();
    gameFlow.hide();
  });
}

function startNewCampaign(slot: number): void {
  campaignMapOriginId = "warproom";
  pendingMapUnlockReveal = [];
  guardGameplayFromMenu();
  void gameFlow.transition(async () => {
    const save = campaign.newGame(slot);
    player.lives = save.lives;
    player.fruit = save.fruit;
    if (!switchLevel("warproom", false, true)) return;
    await prepareActivePresentationAssets();
    gameFlow.hide();
  });
}

function loadCampaign(slot: number): void {
  campaignMapOriginId = "warproom";
  pendingMapUnlockReveal = [];
  guardGameplayFromMenu();
  void gameFlow.transition(async () => {
    // Warp-origin loads have already passed through the explicit destructive
    // confirmation; title-origin loads have no working session to discard.
    const save = campaign.load(slot, { discardDirty: true });
    if (!save) return;
    player.lives = save.lives;
    player.fruit = save.fruit;
    if (!switchLevel("warproom", false, true)) return;
    await prepareActivePresentationAssets();
    gameFlow.hide();
  });
}

function syncCampaignInventoryForSave(): void {
  if (bonusSession) return;
  player.bankFlyingFruit();
  campaign.updateInventory(player.lives, player.fruit);
}

function saveCampaignFromWarp(): boolean {
  if ((current.id !== "warproom" && !level.isCampaignMap) || campaign.activeSlot === null) return false;
  syncCampaignInventoryForSave();
  return campaign.saveActive().ok;
}

function setCampaignAutosave(enabled: boolean): boolean {
  if ((current.id !== "warproom" && !level.isCampaignMap)) return false;
  // With autosave currently off this marks the final live inventory dirty,
  // then enabling flushes it. Disabling preserves the already-synced baseline.
  syncCampaignInventoryForSave();
  return campaign.setAutosave(enabled);
}

function quitCampaignToMain(saveFirst: boolean): boolean {
  if ((current.id !== "warproom" && !level.isCampaignMap)) return false;
  if (saveFirst && !saveCampaignFromWarp()) return false;
  if (!campaign.closeActive({ discardDirty: !saveFirst })) return false;

  guardGameplayFromMenu();
  void gameFlow.transition(() => {
    paused = false;
    clearResultsPresentation();
    ui.hideMessage();
    gameFlow.showLaunch();
  });
  return true;
}

function resumeFromPause(): void {
  paused = false;
  gameFlow.hide();
  ui.hideMessage();
  input.armMenuReleaseGuard();
}

function openWorldMapSection(section: WorldMapSection): void {
  if (
    editor.active ||
    (current.id !== "warproom" && !level.isCampaignMap) ||
    !worldMapController?.active ||
    gameFlow.blocksGameplay
  )
    return;
  paused = true;
  player.collapseRenderInterpolation();
  ui.hideMessage();
  gameFlow.showMapSection(section);
}

function restoreCommittedRunRewards(): void {
  const levelId = bonusSession?.parentEntry.id ?? current.id;
  const progress = campaign.levelProgress(levelId);
  if (!progress) return;
  player.setCampaignRelics({
    crystal: progress.crystal,
    gem: progress.boxGem,
    combo: progress.comboGem,
  });
}

function restartCurrentRun(): void {
  guardGameplayFromMenu();
  if (!bonusSession) player.bankFlyingFruit();
  void gameFlow.transition(async () => {
    paused = false;
    if (bonusSession) {
      player.lives = bonusSession.parentState.lives;
      player.fruit = bonusSession.parentState.fruit;
      restoreCommittedRunRewards();
      discardSuspendedBonus();
      puffs.clear();
      swirls.clear();
      fieldSwirls.clear();
      puffs.attach(scene);
      parkChaseCamera.reset();
      player.respawn(level, true, true);
      adoptCommittedCampaignProgress(current.id);
      applyRunModes();
      applyTheme();
      applyShadowFlags();
      ui.setLevel(
        current.id,
        level.hudMode,
        player.fruitCollectionRevision,
        input.inventoryHeld,
      );
      ui.setHUD(currentHudState(), 0);
      recorder.start(current.id, endlessDeathsOn, level.setPieces.visited);
      gameFlow.setWarpRoom(false);
    } else {
      restoreCommittedRunRewards();
      parkChaseCamera.reset();
      player.respawn(level, true, true);
      adoptCommittedCampaignProgress(current.id);
      applyRunModes();
      ui.setHUD(currentHudState(), 0);
    }
    if (isCompetitionLevel(current.id)) syncCompetitionLevel(false);
    await prepareActivePresentationAssets();
    gameFlow.hide();
  });
}

function discardSuspendedBonus(): void {
  const session = bonusSession;
  if (!session) return;
  const bonusLevel = level;
  bonusSession = null;
  bonusLevel.dispose(session.parentLevel);
  session.parentLevel.setActive(true);
  level = session.parentLevel;
  current = session.parentEntry;
  loadedLevelId = current.id;
  competition = session.parentCompetition ?? null;
  player.bonusMode = session.parentBonusMode ?? false;
  player.hubMode = session.parentHubMode ?? false;
  player.competitionMode = session.parentCompetitionMode ?? false;
  applyEndlessDeaths();
}

function returnToWarpRoom(originLevelId: string): boolean {
  const returnFromKey = campaignLevelById(originLevelId)?.progressKey ?? greyboxParentKey(originLevelId);
  const target = findLevel(campaignMapOriginId) ? campaignMapOriginId : "warproom";
  return switchLevel(target, false, true, returnFromKey);
}

function quitCurrentLevel(): void {
  const originLevelId = bonusSession?.parentEntry.id ?? current.id;
  guardGameplayFromMenu();
  if (!bonusSession) player.bankFlyingFruit();
  if (bonusSession) {
    player.lives = bonusSession.parentState.lives;
    player.fruit = bonusSession.parentState.fruit;
  }
  campaign.updateInventory(player.lives, player.fruit);
  restoreCommittedRunRewards();
  void gameFlow.transition(async () => {
    if (!returnToWarpRoom(originLevelId)) return;
    paused = false;
    await prepareActivePresentationAssets();
    gameFlow.hide();
  });
}

function retryAfterGameOver(): void {
  guardGameplayFromMenu();
  campaign.resetInventory();
  player.lives = DEFAULT_CAMPAIGN_LIVES;
  player.fruit = 0;
  restoreCommittedRunRewards();
  void gameFlow.transition(() => {
    paused = false;
    player.respawn(level, true);
    adoptCommittedCampaignProgress(current.id);
    applyRunModes();
    ui.showDeathScreen(false);
    ui.deathFade(false);
    gameFlow.hide();
  });
}

function quitAfterGameOver(): void {
  const originLevelId = current.id;
  guardGameplayFromMenu();
  campaign.resetInventory();
  player.lives = DEFAULT_CAMPAIGN_LIVES;
  player.fruit = 0;
  restoreCommittedRunRewards();
  void gameFlow.transition(async () => {
    if (!returnToWarpRoom(originLevelId)) return;
    paused = false;
    await prepareActivePresentationAssets();
    ui.showDeathScreen(false);
    gameFlow.hide();
  });
}

function retryFromResults(): void {
  guardGameplayFromMenu();
  campaign.updateInventory(player.lives, player.fruit);
  void gameFlow.transition(async () => {
    if (!switchLevel(current.id, false, true)) return;
    await prepareActivePresentationAssets();
    gameFlow.hide();
  });
}

function continueFromResults(): void {
  const originLevelId = current.id;
  const unlockReveal = pendingMapUnlockReveal;
  let returned = false;
  guardGameplayFromMenu();
  campaign.updateInventory(player.lives, player.fruit);
  void gameFlow.transition(async () => {
    if (!returnToWarpRoom(originLevelId)) return;
    pendingMapUnlockReveal = [];
    returned = true;
    await prepareActivePresentationAssets();
    gameFlow.hide();
  }).then(() => {
    if (returned) worldMapController?.revealUnlocks(unlockReveal);
  });
}

function presentCampaignResults(result: ResultsScreenState): void {
  void gameFlow.transition(() => {
    ui.hideMessage();
    ui.hideTTResults();
    ui.resetHudTransients(player.fruitCollectionRevision, input.inventoryHeld);
    clearResultsPresentation();
    resultsPresentation = new ResultsPresentation(scene, player, level, result);
    gameFlow.showResults(result);
  }, { vortex: false, ...(!level.isBossLevel ? {beforeCover:()=>startBonusDeparture('level-exit')} : {}) })
    .finally(()=>{clearBonusDeparture();clearBonusArrival();});
}

function showCampaignResults(): void {
  player.bankFlyingFruit();
  const definition = campaignLevelById(current.id);
  const before = definition ? campaign.levelProgress(current.id) : null;
  const firstClear = definition !== null && !before?.cleared;
  const trialWasUnlocked = campaign.runModesUnlocked(current.id);
  const unlockedBefore = new Set(
    CAMPAIGN_LEVELS
      .filter((candidate) => campaign.levelUnlocked(candidate.progressKey))
      .map((candidate) => candidate.progressKey),
  );
  const boxes = player.cratesBroken + (level.runMode ? 0 : player.bonusCrates);
  if (!level.runMode && level.totalCrates > 0 && boxes >= level.totalCrates)
    player.gemEarned = true;
  // Source-owned labs and editor courses share the polished results flow,
  // without manufacturing a canonical save/progress entry for a debug level.
  if (definition?.competition) return;
  if (definition)
    campaign.commitClear(current.id, {
      crystal: level.allowsCrystal && player.hasCrystal,
      boxGem: player.gemEarned,
      comboGem: player.comboGemEarned,
    });
  if (definition && firstClear)
    pendingMapUnlockReveal = CAMPAIGN_LEVELS
      .filter(
        (candidate) =>
          !unlockedBefore.has(candidate.progressKey) &&
          campaign.levelUnlocked(candidate.progressKey),
      )
      .map((candidate) => candidate.progressKey);
  campaign.updateInventory(player.lives, player.fruit);
  const result: ResultsScreenState = {
    kind: "normal", ...(level.boss ? { boss: true } : {}),
    levelName: definition?.name ?? current.name,
    boxes,
    totalBoxes: level.totalCrates,
    crystal: level.allowsCrystal && player.hasCrystal && !runStartRewards.crystal,
    boxGem: player.gemEarned && !runStartRewards.boxGem,
    comboGem: player.comboGemEarned && !runStartRewards.comboGem,
    firstClear,
    ...(definition
      ? {
          timeTrialUnlocked: !trialWasUnlocked && campaign.runModesUnlocked(current.id) && !!level.clockPickup,
          relicTarget: level.relicTime,
          medalTimes: level.medalTimes,
        }
      : {}),
  };
  presentCampaignResults(result);
}

function showTimeTrialResults(time: number): void {
  player.bankFlyingFruit();
  const definition = campaignLevelById(current.id);
  const standalone = !definition && isGreyboxLevel(current.id);
  const { list: bestTimes } = standalone || editedPlaytests.has(level) ? { list: [time] } : recordTT(current.id, time);
  const savedBest = campaign.levelProgress(current.id)?.bestTime;
  if (savedBest != null && !bestTimes.includes(savedBest)) bestTimes.push(savedBest);
  const relicTarget = level.relicTime;
  const medalTimes = { ...(level.medalTimes ?? defaultMedalTimes(relicTarget)) };
  const medal = medalForTime(time, medalTimes);
  if (!editedPlaytests.has(level)) campaign.commitTimeTrial(current.id, {
    time,
    medal,
  });
  campaign.updateInventory(player.lives, player.fruit);
  presentCampaignResults({
    kind: "time-trial",
    levelName: definition?.name ?? current.name,
    actualTime: time,
    relicTarget,
    medalTimes, medal,
    boxes: player.cratesBroken,
    totalBoxes: level.totalCrates,
    bestTimes,
  });
}

function selectLevelFromMenu(targetId: string): void {
  const destination = campaignLevelById(targetId);
  if (!destination || !campaign.levelPlayable(destination.progressKey)) return;
  guardGameplayFromMenu();
  enterCampaignLevel(targetId, !level.isCampaignMap && current.id !== 'warproom');
}

function enterCampaignLevel(targetId: string, forfeitCurrentRun = false): void {
  const destination = campaignLevelById(targetId);
  if (!destination || !campaign.levelPlayable(destination.progressKey)) return;
  if (level.isCampaignMap) campaignMapOriginId = current.id;
  if (!forfeitCurrentRun) campaign.updateInventory(player.lives, player.fruit);
  let introLevel: Level | undefined;
  void gameFlow.transition(async () => {
    // Both the map and Level Select open the same current course. Load its
    // room before building the parent so its crate count is included.
    if (isGreyboxLevel(targetId)) {
      try {
        await downloadGreyboxLevel(targetId);
      } catch (error) {
        console.error(`Could not load ${destination.name}.`, error);
        return;
      }
    }
    if (!switchLevel(targetId, false, true, null, () => {
      // Commit the forfeiture only after the destination successfully builds.
      if (forfeitCurrentRun) {
        player.lives = runStartInventory.lives;
        player.fruit = runStartInventory.fruit;
        restoreCommittedRunRewards();
        campaign.updateInventory(player.lives, player.fruit);
      }
    })) return;
    campaign.setMapFocus(destination.progressKey);
    paused = false;
    try {
      await prepareActivePresentationAssets();
      if (destination.openingScene) introLevel = level;
    } catch (error) {
      // The destination is already live beneath the menu. A failed asset or
      // lazy-module load must not
      // leave the confirmation over it, where every retry fails the same way.
      console.error(`Could not prepare ${destination.name}; returning to the Island Map.`, error);
      if (!returnToWarpRoom(targetId)) throw error;
      await prepareActivePresentationAssets();
    }
    gameFlow.hide();
  }).then(() => {
    if (level === introLevel && destination.openingScene) {
      return openStormDialogue(DEFAULT_STORM_TAKE, false, destination.openingScene);
    }
  });
}

/** Downloads a greybox copy (once) and makes it a level like any other: its bonus room is linked
 * first, because building the course counts that room's crates. */
async function downloadGreyboxLevel(id: string): Promise<void> {
  if (isBuiltin(id)) return;
  const { entry, bonus, bonusEntry, outdated } = await loadGreyboxLevel(id);
  if (bonus) registerBonusLevel(entry.id, bonus);
  // An edit kept in this browser wins over a level's own data. Where the slot's layout has been replaced since, an edit of
  // the one before would hide it: it is kept as a level of its own instead. (Not while the editor is open on it: that would
  // save it right back. It moves at the next launch.)
  const edit = isBuiltin(entry.id) ? null : findLevel(entry.id);
  const editing = localStorage.getItem("solProtoEditorOpen") === "1" && localStorage.getItem("solProtoEditorTarget") === entry.id;
  registerLevelSource(entry);
  if (edit?.data && !editing && outdated(edit.data)) {
    const kept = saveUserLevel({ id: '', name: `Old ${entry.name.replace(' (Grey Box)', '')}`, data: edit.data });
    if (findLevel(kept)?.data) restoreBuiltin(entry.id);
  }
  if (bonusEntry) registerLevelSource(bonusEntry);
}

let bonusTravelReviewRate=1;
let bonusArrival:{elapsed:number;effect:BonusWarpEffect;reduced:boolean;revealed:boolean}|null=null;
let bonusDeparture: { elapsed:number; reducedMotion:boolean; finish:()=>void; effect:BonusWarpEffect;
  origin:THREE.Vector3; alignmentDistance:number; alignmentHeight:number;
  eye:THREE.Vector3; targetEye:THREE.Vector3; kind:'enter'|'exit'|'level-exit'; receipt?:BonusReceipt; sounded:boolean } | null = null;

function clearBonusDeparture():void {
  bonusDeparture?.effect.dispose();bonusDeparture=null;ui.setBonusTransfer(null);
  document.body.classList.remove('bonus-travel-active');
}
function clearBonusArrival():void {bonusArrival?.effect.dispose();bonusArrival=null;}
function beginBonusArrival():void {
  clearBonusArrival();
  bonusArrival={elapsed:0,revealed:false,reduced:window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    effect:new BonusWarpEffect(scene,player.pos)};
}
/** Pose the rider on a frame that steps nothing: the course reveal and its
 * warm-up. Those before a take's first step are part of where it starts, so
 * the take keeps each one and playback poses him the same (see loadReplay). */
function poseBeforePlay(dt:number):void {
  player.prepareStartPresentation(level,dt);
  if(!replayer.active)recorder.notePose(dt);
}
function renderWarpArrival(dt:number):void {
  poseBeforePlay(dt);
  level.updateSceneryPresentation(dt);updateWaterPresentation(dt);
  const arrival=bonusArrival,baseY=player.group.position.y;
  if(arrival){
    if(!arrival.revealed){arrival.revealed=true;ui.beginBonusReveal();sfx.play('woosh2',.5,.9,0);}
    arrival.elapsed+=dt;
    const t=Math.min(1,arrival.elapsed/.44);
    arrival.effect.update(arrival.elapsed,1-t,arrival.reduced);
    arrival.effect.group.scale.setScalar(1-t*.2);
    if(!arrival.reduced)player.group.position.y+=1.6*Math.pow(1-t,3);
  }
  try{renderGameplayScene(dt,true,level.hudMode!=="hub");}
  finally{player.group.position.y=baseY;}
  if(arrival&&arrival.elapsed>=.5)clearBonusArrival();
}
function startBonusDeparture(kind:'enter'|'exit'|'level-exit',receipt?:BonusReceipt):Promise<void>{
  return new Promise(finish=>{
    player.collapseRenderInterpolation();
    // (behind the line of a hill road the shot has come to rest on him already)
    if(kind==='level-exit'&&!level.finishOnRoad)updateCamera(1);
    document.body.classList.add('bonus-travel-active');
    const pad=level.bonusPlatformDiagnostics;
    // (behind the line of a hill road he is taken from where he came to a stand)
    const origin=kind==='enter'&&player.kiteBonusDocked||kind==='level-exit'&&level.finishOnRoad?player.pos.clone():kind==='enter'&&pad?new THREE.Vector3(pad.x,pad.topY,pad.z)
      :new THREE.Vector3((level.finishBox.min.x+level.finishBox.max.x)/2,level.finishBox.min.y+WARP_PAD_TOP,(level.finishBox.min.z+level.finishBox.max.z)/2);
    const eye=camera.position.clone(),direction=camera.getWorldDirection(new THREE.Vector3()).negate();
    const focus=origin.clone().add(new THREE.Vector3(0,1.6,0));
    const targetEye=focus.clone().addScaledVector(direction,Math.min(11.8,eye.distanceTo(focus)));
    bonusDeparture={elapsed:0,finish,kind,receipt,origin,eye,targetEye,sounded:false,
      alignmentDistance:Math.hypot(origin.x-player.pos.x,origin.z-player.pos.z),alignmentHeight:origin.y-player.pos.y,
      reducedMotion:window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      effect:new BonusWarpEffect(scene,origin,kind!=='enter',kind==='level-exit')};
    if(receipt)ui.setBonusTransfer(bonusTransferFrame(receipt,-1));
  });
}

function renderBonusDeparture(dt:number):void {
  if(!bonusDeparture)return;
  const travel=bonusDeparture;
  travel.elapsed += dt * bonusTravelReviewRate;
  const pose = bonusDeparturePose(travel.elapsed, travel.reducedMotion);
  const align=travel.kind!=='exit';
  if(align&&!travel.reducedMotion)camera.position.lerpVectors(travel.eye,travel.targetEye,THREE.MathUtils.smoothstep(travel.elapsed,0,.5));
  const charge=Math.max(0,Math.min(1,(travel.elapsed-.4)/.65));
  travel.effect.update(travel.elapsed,charge,travel.reducedMotion);
  if(travel.elapsed>=.62&&!travel.sounded){sfx.play('woosh2',.75,1.1,0);travel.sounded=true;}
  if(travel.receipt)ui.setBonusTransfer(bonusTransferFrame(travel.receipt,travel.elapsed-1.3,travel.reducedMotion));
  const alignment=bonusAlignmentPose(travel.elapsed,travel.alignmentDistance,travel.alignmentHeight,travel.reducedMotion);
  const kiteDock=travel.kind==='enter'&&player.kiteBonusDocked;
  if(kiteDock)player.prepareKiteBonusDeparture(level,dt);
  else if(align)player.prepareBonusAlignmentPresentation(level,dt,alignment);
  else player.prepareStartPresentation(level, dt);
  const base=player.group.position.clone(),visible=player.group.visible;
  const center=align?alignment.progress:THREE.MathUtils.smoothstep(travel.elapsed,0,.3);
  if(!kiteDock){
    player.group.position.lerp(travel.origin,center);
    player.group.position.y+=pose.offsetY+(align?alignment.offsetY:0);
  }
  player.group.visible=visible&&(!pose.complete||travel.reducedMotion&&travel.elapsed<1.15);
  try {
    level.updateSceneryPresentation(dt);
    updateWaterPresentation(dt);
    ui.setHUD(currentHudState(), 0);
    renderGameplayScene(dt, true, true);
  } finally {
    player.group.position.copy(base);player.group.visible=visible;
  }
  if (travel.kind==='exit' ? travel.elapsed>=1.3+BONUS_TRANSFER_SECONDS : pose.complete) travel.finish();
}

function enterBonusRound(fromLanding = false): void {
  if (bonusDeparture || gameFlow.loadingPhase || !level.allowsBonus || bonusSession || level.bonusRoundCompleted || player.ttActive || level.timeTrial ||
      (competition && (competition.simulating || competition.phase === "countdown")) ||
      (!isCampaignLevel(current.id) && !level.bonusPlatformDiagnostics)) return;
  ui.hideMessage();
  player.bankFlyingFruit();
  const parentEntry = current;
  const parentLevel = level;
  const parentState = player.captureRunState();
  const parentFruit = player.captureIdleFruit();
  const returnPoint = parentLevel.bonusReturnPoint();
  const parentCompetition = competition;
  const parentBonusMode = player.bonusMode;
  const parentHubMode = player.hubMode;
  const parentCompetitionMode = player.competitionMode;
  void gameFlow.transition(async () => {
    clearBonusDeparture();
    bonusSession = {
      parentLevel,
      parentEntry,
      parentState,
      returnPoint,
      parentFruit,
      parentCompetition,
      parentBonusMode,
      parentHubMode,
      parentCompetitionMode,
    };
    competition = null;
    player.competitionMode = false;
    competitionUI.render(null, true);
    parentLevel.setActive(false);
    puffs.clear();
    swirls.clear();
    fieldSwirls.clear();
    const parentName = campaignLevelById(parentEntry.id)?.name ?? parentEntry.name;
    current = {
      id: `bonus:${parentEntry.id}`,
      name: parentName,
      data: resolveBonusLevel(parentEntry.id),
    };
    level = new Level(scene, current);
    loadedLevelId = current.id;
    puffs.attach(scene);
    player.respawn(level, true, true);
    player.bonusMode = true;
    player.uberTimer = parentState.uberTimer ?? 0;
    player.hubMode = false;
    // Crash-style bonus economy: the parent inventory is suspended. The
    // bonus HUD starts at zero lives/fruit and banks its purse only on clear.
    player.lives = 0;
    player.fruit = 0;
    player.endlessDeaths = false;
    ui.setEndlessDeaths(false);
    player.bonusCrates = 0;
    applyRunModes();
    applyTheme();
    // The selected room stays behind black until its scenery and assets are ready.
    await prepareActivePresentationAssets();
    applyShadowFlags();
    ui.setLevel(
      current.id,
      level.hudMode,
      player.fruitCollectionRevision,
      input.inventoryHeld,
    );
    ui.setHUD(currentHudState(), 0);
    recorder.start(current.id, endlessDeathsOn, level.setPieces.visited);
    gameFlow.setWarpRoom(false);
    beginBonusArrival();
    gameFlow.hide();
  }, { vortex: false, ...(fromLanding ? { beforeCover: () => startBonusDeparture('enter') } : {}) }).finally(()=>{clearBonusDeparture();clearBonusArrival();});
}

function returnFromBonus(completed: boolean): void {
  const session = bonusSession;
  if (!session || bonusDeparture || gameFlow.loadingPhase) return;
  const bonusLevel = level;
  const returnPoint = completed ? session.returnPoint : session.parentLevel.bonusReturnPoint(false);
  if (completed) player.bankFlyingFruit();
  if (bonusLevel.clockLocked) session.parentLevel.lockTrialClock();
  const bonusBoxes = completed ? Math.min(bonusLevel.totalCrates, player.cratesBroken) : 0;
  const bonusLives = completed ? Math.max(0, player.lives) : 0;
  const bonusFruit = completed ? Math.max(0, player.fruit) : 0;
  const inventory = completed
    ? mergeCompletedBonusInventory(
        { lives: session.parentState.lives, fruit: session.parentState.fruit },
        { lives: bonusLives, fruit: bonusFruit },
      )
    : { lives: session.parentState.lives, fruit: session.parentState.fruit };
  const state: Omit<PlayerRunState, 'uberTimer'> = {
    ...session.parentState,
    lives: endlessDeathsOn ? session.parentState.lives : inventory.lives,
    fruit: inventory.fruit,
    totalDeaths: endlessDeathsOn
      ? Math.max(0, (session.parentState.totalDeaths ?? 0) - (inventory.lives - session.parentState.lives))
      : session.parentState.totalDeaths,
    bonusCrates: completed ? bonusBoxes : session.parentState.bonusCrates,
  };
  void gameFlow.transition(async () => {
    clearBonusDeparture();
    bonusSession = null;
    bonusLevel.dispose(session.parentLevel);
    session.parentLevel.setActive(true);
    current = session.parentEntry;
    level = session.parentLevel;
    loadedLevelId = current.id;
    puffs.clear();
    puffs.attach(scene);
    if (completed) {
      currentRunBonusBoxes = bonusBoxes;
    } else {
      // A bonus death also ends the parent's current debris lifetime, even
      // though its crate/checkpoint state is resumed rather than reset.
      level.discardedBoards.clear();
      level.crateEffects.clear();
    }
    player.resumeSuspendedLevel(level, returnPoint, state);
    competition = session.parentCompetition;
    player.bonusMode = session.parentBonusMode;
    player.hubMode = session.parentHubMode;
    player.competitionMode = session.parentCompetitionMode;
    applyEndlessDeaths();
    player.restoreIdleFruit(session.parentFruit);
    if (completed) {
      level.activateBonusCheckpoint(session.returnPoint, state.cratesBroken, state.fruit, state.points);
      campaign.updateInventory(state.lives, state.fruit);
    }
    applyRunModes();
    applyTheme();
    competitionUI.render(competition, gameFlow.blocksGameplay);
    await prepareActivePresentationAssets();
    applyShadowFlags();
    ui.setLevel(
      current.id,
      competition ? "competition" : level.hudMode,
      player.fruitCollectionRevision,
      input.inventoryHeld,
    );
    ui.setHUD(currentHudState(), 0);
    recorder.start(current.id, endlessDeathsOn, level.setPieces.visited);
    beginBonusArrival();
    gameFlow.hide();
  }, { vortex: false, ...(completed ? {beforeCover:()=>startBonusDeparture('exit',{
    parent:{fruit:session.parentState.fruit,lives:session.parentState.lives,boxes:session.parentState.cratesBroken,
      totalBoxes:session.parentLevel.totalCrates,deaths:session.parentState.totalDeaths??0,modern:endlessDeathsOn},
    bonus:{fruit:bonusFruit,lives:bonusLives,boxes:bonusBoxes,totalBoxes:bonusLevel.totalCrates},
  })} : {}) }).finally(()=>{clearBonusDeparture();clearBonusArrival();});
}

function checkCampaignEntrances(): void {
  if (isCompetitionLevel(current.id)) return;
  if(player.state === "dead" || player.state === "gameover" || player.state === "finished") {level.cancelBonusEntry();return;}
  if (gameFlow.blocksGameplay || paused || editor.active)
    return;
  if ((current.id === "warproom" || level.isCampaignMap)) {
    const target = level.campaignPortalAt(player.pos);
    if (target) enterCampaignLevel(target);
    return;
  }
  if (level.consumeBonusLanding(player.pos,{
    enabled:!bonusSession&&(isCampaignLevel(current.id)||!!level.bonusPlatformDiagnostics)&&!player.ttActive&&!level.timeTrial&&!player.comboRun&&!player.skateCameraBailing,
    grounded:player.grounded,jump:input.jumpPressed||input.jumpReleased,rising:player.vVel>.2,
  }))
    enterBonusRound(true);
}

function flushPendingCompletion(): void {
  const completion = pendingCompletion;
  if (!completion) return;
  pendingCompletion = null;
  if (completion.kind === "bonus") {
    returnFromBonus(true);
    return;
  }
  if (completion.kind === "time-trial") {
    ui.setTimeTrial(false);
    level.setTimeTrial(false);
    showTimeTrialResults(completion.time);
    return;
  }
  if (current.id === FIRST_LEVEL_ID) {
    finishFirstAdventure();
    return;
  }
  showCampaignResults();
}

// ---- level editor ----------------------------------------------------------
// The editor manipulates the running world. Complex gestures may borrow an
// unbatched preview until commit. Only a structural edit replaces that world.
function tryBuildEditorLevel(entry: LevelEntry, context: string, buildScene = scene): Level | null {
  const safeData = entry.data
    ? borrowedValidatedLevelData(entry.data) ?? normalizeCustomLevelData(entry.data)
    : undefined;
  if (entry.data && !safeData) {
    ui.showDebugMessage("editor",
      "EDITOR BUILD REJECTED",
      `${context} · values or geometry exceed safe authoring limits`,
      3200,
    );
    return null;
  }
  const safeEntry = safeData ? { ...entry, data: safeData } : entry;
  const before = new Set(buildScene.children);
  const nativeRandom = Math.random;
  let seed = 0x811c9dc5;
  const seedText = `${entry.id}:${entry.name}:${entry.data?.components.length ?? 0}`;
  for (let index = 0; index < seedText.length; index++) {
    seed ^= seedText.charCodeAt(index);
    seed = Math.imul(seed, 0x01000193);
  }
  Math.random = () => {
    seed += 0x6d2b79f5;
    let value = seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return new Level(buildScene, safeEntry, editorPreviewLevel ?? level);
  } catch (error) {
    // A constructor may have attached its root before a later component
    // failed. Remove every orphan it introduced; the last good Level remains
    // mounted and authoritative.
    for (const child of [...buildScene.children])
      if (!before.has(child)) buildScene.remove(child);
    const detail = error instanceof Error ? error.message : "invalid level data";
    ui.showDebugMessage("editor", "EDITOR BUILD FAILED", `${context} · ${detail}`, 3200);
    return null;
  } finally {
    Math.random = nativeRandom;
  }
}

function maskInitialEditorProxy(preview: Level): void {
  const originalVisible = new Map<number, boolean>();
  const materialUse = new Map<THREE.Material, number>();
  preview.pickRoot.traverse((object) => {
    const mesh = object as THREE.Mesh;
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const material of materials)
      materialUse.set(material, (materialUse.get(material) ?? 0) + 1);
  });
  for (const child of level.pickRoot.children) {
    const index = child.userData.editorIdx as number | undefined;
    if (index === undefined) continue;
    const visible = child.visible;
    originalVisible.set(index, (originalVisible.get(index) ?? false) || visible);
  }
  for (const child of preview.pickRoot.children) {
    let hasGhost = false;
    child.traverse((object) => {
      if (object.userData.editorGhost) hasGhost = true;
    });
    const index = child.userData.editorIdx as number | undefined;
    const missingFromLiveView =
      index !== undefined && originalVisible.get(index) === false;
    if (!hasGhost && !missingFromLiveView) {
      child.visible = false;
      continue;
    }
    child.traverse((object) => {
      if (object.userData.editorGhost) return;
      const renderable = object as THREE.Object3D & {
        isMesh?: boolean;
        isLine?: boolean;
        isPoints?: boolean;
        isSprite?: boolean;
        isLight?: boolean;
      };
      if (missingFromLiveView && renderable.isMesh) {
        const mesh = object as THREE.Mesh;
        const previousMaterials = Array.isArray(mesh.material)
          ? mesh.material
          : mesh.material
            ? [mesh.material]
            : [];
        const materials = Array.isArray(mesh.material)
          ? previousMaterials.map((material) => material.clone())
          : previousMaterials[0]
            ? previousMaterials[0].clone()
            : null;
        if (materials) {
          mesh.material = materials;
          for (const material of Array.isArray(materials)
            ? materials
            : [materials]) {
            // Material.clone() copies userData. This wrapper belongs only to
            // the disposable editor proxy even when its source wrapper (and
            // still-shared texture) came from the process-wide Wumpa pool.
            delete material.userData.shared;
            material.transparent = true;
            material.opacity = Math.min(material.opacity, 0.32);
            material.depthWrite = false;
          }
          // Material.dispose does not own/dispose its texture slots; clones
          // retain those references and the detached wrappers can go now.
          for (const material of previousMaterials) {
            const left = (materialUse.get(material) ?? 1) - 1;
            materialUse.set(material, left);
            if (left === 0 && !material.userData.shared) material.dispose();
          }
        }
        return;
      }
      if (
        renderable.isMesh ||
        renderable.isLine ||
        renderable.isPoints ||
        renderable.isSprite ||
        renderable.isLight
      )
        object.visible = false;
    });
  }
}

function rebuildEditorPreview(): void {
  const working = editor.workingEntry();
  if (!working) return;
  setEditorBuild(true);
  const candidate = tryBuildEditorLevel(working, "working preview kept last good build");
  if (editor.inspectingPlaytest) setEditorBuild(false);
  if (!candidate) return;
  if (editorPreviewLevel) editorPreviewLevel.dispose(level);
  editorPreviewLevel = candidate;
  // A real in-progress mutation is shown from the working build, but the
  // exact original object remains alive underneath for cancel/no-op restore.
  level.pickRoot.visible = false;
  editorPreviewLevel.pickRoot.visible = true;
  applyShadowFlags(editorPreviewLevel.pickRoot);
  editor.onLevelRebuilt();
}

function restoreEditorProxyBaseline(): void {
  if (editor.inspectingPlaytest && current.data) {
    if (!editorPreviewLevel) return;
    editorPreviewLevel.dispose(level);
    editorPreviewLevel = null;
    level.pickRoot.visible = true;
    editor.onLevelRebuilt();
    return;
  }
  const working = editor.workingEntry();
  if (!working) return;
  setEditorBuild(true);
  const candidate = tryBuildEditorLevel(working, "canceled edit kept original");
  if (editor.inspectingPlaytest) setEditorBuild(false);
  if (!candidate) {
    level.pickRoot.visible = true;
    return;
  }
  if (editorPreviewLevel) editorPreviewLevel.dispose(level);
  editorPreviewLevel = candidate;
  level.pickRoot.visible = true;
  applyShadowFlags(editorPreviewLevel.pickRoot);
  maskInitialEditorProxy(editorPreviewLevel);
  editor.onLevelRebuilt();
}

function preflightEditorWorking(prepared?: LevelEntry): boolean {
  const working = prepared ?? editor.workingEntry();
  if (!working) return false;
  if (working.data && !(borrowedValidatedLevelData(working.data) ?? normalizeCustomLevelData(working.data))) {
    editor.showMessage(
      "CHANGE REJECTED",
      "values or geometry exceed safe authoring limits",
    );
    return false;
  }
  if (working.data && requiresTerrainSupportBuildCheck(working.data)) {
    // The exact BVH work guard is authoritative for shapes whose overlap a
    // data-only estimate cannot predict. Fail before persistence or history.
    const probe = tryBuildEditorLevel(working, "support-probe preflight", new THREE.Scene());
    if (!probe) {
      editor.showMessage("CHANGE REJECTED", "terrain support probes exceed safe construction work");
      return false;
    }
    probe.dispose(editorPreviewLevel ?? level);
  }
  return true;
}

function rebuildLevel(retarget = false): void {
  if (editorPreviewLevel) {
    // No edit was committed: keep the already-built original level object,
    // rather than rebuilding even that. Its geometry, special systems,
    // materials, and runtime contract remain exactly the ones opened.
    if (
      !editor.active &&
      !editor.changedThisSession &&
      current.id === editor.targetId
    ) {
      editorPreviewLevel.dispose(level);
      editorPreviewLevel = null;
      level.pickRoot.visible = true;
      return;
    }
  }
  // This path is only for an accepted commit or editor exit. Borrow the
  // immutable accepted entry; live gesture previews keep using workingEntry.
  const working = editor?.workingEntry();
  const saved = findLevel(working?.id ?? current.id);
  const next = saved && (saved.data || editor.inspectingPlaytest) ? saved : working ?? saved ?? current;
  const candidate = tryBuildEditorLevel(next, "playable level kept last good build");
  if (!candidate) {
    level.pickRoot.visible = true;
    if (editorPreviewLevel) editorPreviewLevel.pickRoot.visible = false;
    return;
  }
  if (editorPreviewLevel) {
    editorPreviewLevel.dispose(level);
    editorPreviewLevel = null;
  }
  if (replayer.active) {
    replayer.end();
    restoreReplayRunRule();
    ui.setReplayBadge(false);
  }
  const changedLevelId = loadedLevelId !== next.id;
  const keepPlaying = editor.inspectingPlaytest && !retarget;
  if (keepPlaying && !changedLevelId) {
    const decks = candidate.inheritPlaytestProgress(level);
    player.rebindPlaytestDecks(level, candidate, decks);
    const pointer = playPointers.get(level);
    if (pointer) playPointers.set(candidate, pointer);
  }
  current = next;
  level.dispose(candidate);
  puffs.clear();
  swirls.clear();
  fieldSwirls.clear();
  level = candidate;
  puffs.attach(scene);
  loadedLevelId = current.id;
  rememberLevel(current.id);
  if (changedLevelId) player.enterLevel(current.id);
  player.hubMode = level.isCampaignMap;
  if (!keepPlaying) player.competitionMode = isCompetitionLevel(current.id) && !editor.active;
  worldMapController?.deactivate();
  worldMapUI?.hide();
  if (!keepPlaying) player.respawn(level, true);
  gameFlow?.setWarpRoom(player.hubMode);
  if (level.isCampaignMap && worldMapController && worldMapUI) {
    worldMapController.activate(level, campaign.recommendedMapLevelKey());
    worldMapUI.show(worldMapController.selectedKey);
  }
  if (!keepPlaying) {
    adoptCommittedCampaignProgress(current.id);
    applyRunModes();
  }
  applyTheme();
  applyShadowFlags();
  ui.setLevel(
    current.id,
    level.hudMode,
    player.fruitCollectionRevision,
    input.inventoryHeld,
  );
  ui.setHUD(currentHudState(), 0);
  if (!keepPlaying) recorder.start(current.id, endlessDeathsOn, level.setPieces.visited);
  (window as unknown as Record<string, unknown>).__game &&
    ((
      (window as unknown as Record<string, unknown>).__game as Record<
        string,
        unknown
      >
    ).level = level);
  editor.onLevelRebuilt();
  if (editor.inspectingPlaytest && !current.data) restoreEditorProxyBaseline();
  // A duplicate/import may retarget the editor from a Cup to an ordinary
  // course. Committed rebuilds reset the rider too, so TEST needs a fresh Cup
  // event; the untouched/no-op path above preserves the exact original run.
  if (!keepPlaying) syncCompetitionLevel(editor.active);
}
function closeEditorToPlay(): boolean {
  if (!editor.active) return false;
  if (editor.inspectingPlaytest) {
    if (!editor.finishEdits()) return false;
    editor.exit();
    if (editorPreviewLevel) {
      editorPreviewLevel.dispose(level);
      editorPreviewLevel = null;
      level.pickRoot.visible = true;
    }
    editorSavedAcc = editorSavedMessage = null;
    return true;
  }
  const noOp = !editor.changedThisSession;
  editor.exit();
  rebuildLevel();
  if (noOp && editorSavedAcc !== null) acc = editorSavedAcc;
  if (noOp) ui.restoreMessage(editorSavedMessage);
  editorSavedAcc = null;
  editorSavedMessage = null;
  return noOp;
}
let editorExitAlreadyBuilt = false;
// The level editor (about ten thousand lines and two thousand page elements)
// loads the first time it is opened, not with the game. `editor` stands in
// for it until then: closed, unchanged, and every call a no-op.
const editedPlaytests = new WeakSet<Level>();
// Remember a point indicated *before* the first tool call, without loading
// the editor or touching camera gestures. Screen units are client CSS pixels.
const playPointers = new WeakMap<Level, PointerSample>();
function trackPlayPointer(event: PointerEvent): void {
  if (event.pointerType === "touch") return;
  const x = event.clientX, y = event.clientY, overCanvas = event.target === renderer.domElement;
  playPointers.set(level, { x, y, overCanvas, canvas: overCanvas ? { x, y } : playPointers.get(level)?.canvas });
}
for (const type of ["pointermove", "pointerdown"] as const)
  window.addEventListener(type, trackPlayPointer, { passive: true, capture: true });
renderer.domElement.addEventListener("pointerleave", () => {
  const pointer = playPointers.get(level);
  if (pointer) pointer.overCanvas = false;
});
const editorHooks: ConstructorParameters<typeof Editor>[4] = {
    playLevel: () => level,
    canInspect: () => canInspectInPlay(),
    playPointer: () => playPointers.get(level),
    playtestChanged: added => {
      editedPlaytests.add(level);
      if (added) applyShadowFlags(added);
    },
    preflight: prepared => preflightEditorWorking(prepared),
    rebuild: (committed = false) =>
      committed ? rebuildLevel() : rebuildEditorPreview(),
    resetPreview: () => restoreEditorProxyBaseline(),
    // The editor renamed / duplicated / deleted a level: the menu is stale.
    levelsChanged: (goTo?: string) => {
      if (goTo && (goTo !== current.id || editor.inspectingPlaytest)) {
        if (editor.targetId === goTo && goTo !== current.id) {
          current = findLevel(goTo) ?? current;
          rememberLevel(current.id);
          ui.setLevel(
            current.id,
            level.hudMode,
            player.fruitCollectionRevision,
            input.inventoryHeld,
          );
          ui.setHUD(currentHudState(), 0);
          if (editor.inspectingPlaytest) {
            rebuildLevel(true);
            loadedEditor?.retargetPlaytest();
          } else rebuildEditorPreview();
        } else {
          // Delete or restore original, including a restore to the same id.
          if (switchLevel(goTo)) editorExitAlreadyBuilt = true;
        }
      } else {
        current = findLevel(current.id) ?? current;
        level.name = current.name; // a rename is live, without a rebuild
      }
      ui.refreshLevels(current.id);
    },
    exitToPlay: () => {
      let noOp = false;
      if (editorExitAlreadyBuilt) editorExitAlreadyBuilt = false;
      else noOp = closeEditorToPlay();
      if (editor.active) return;
      if (!noOp && paused)
        ui.showDebugMessage("editor", "PAUSED", "Options / P to resume", 0);
      else if (!noOp)
        ui.showDebugMessage("editor",
          "TEST RUN",
          "press ✎ LEVEL EDITOR to keep editing",
          1600,
        );
    },
    showMsg: (t, s) => ui.showDebugMessage("editor", t, s ?? "", 1800),
    // drop fog + extend the far plane on enter, restore on every exit path
    setView: (editing, changed) => setEditorView(editing, changed),
};
let loadedEditor: Editor | null = null;
// Capture the world submission before additional flame, cloud or overlay
// passes reuse Three's render list. Reflections use a different camera.
scene.onAfterRender = (activeRenderer, _scene, shot) => {
  if (loadedEditor?.inspectingPlaytest && shot === camera && shot.layers.isEnabled(0))
    loadedEditor.playtestFrame(activeRenderer);
};
let editorLoading: Promise<Editor> | null = null;
function loadEditor(): Promise<Editor> {
  return editorLoading ??= import("./editor").then(
    module => loadedEditor = new module.Editor(scene, camera, renderer.domElement, () => editorPreviewLevel ?? level, editorHooks),
    error => { editorLoading = null; throw error; },
  );
}
const editor = {
  get active(): boolean { return loadedEditor?.active ?? false; },
  get inspectingPlaytest(): boolean { return loadedEditor?.inspectingPlaytest ?? false; },
  finishEdits(): boolean {
    const closed = loadedEditor?.finishEdits() ?? true;
    // A failed save must leave the validation message and undo within reach,
    // even if the last edit was made through the API with the tools hidden.
    if (!closed && !gameFlow.developerChromeVisible) gameFlow.showDeveloperTools();
    return closed;
  },
  get changedThisSession(): boolean { return loadedEditor?.changedThisSession ?? false; },
  get targetId(): string { return loadedEditor?.targetId ?? DEFAULT_LEVEL_ID; },
  syncPlayAspect(aspect: number): void { loadedEditor?.syncPlayAspect(aspect); },
  exit(): void { loadedEditor?.exit(); },
  onLevelRebuilt(): void { loadedEditor?.onLevelRebuilt(); },
  workingEntry(): LevelEntry | null { return loadedEditor?.workingEntry() ?? null; },
  showMessage(title: string, detail?: string): void { loadedEditor?.showMessage(title, detail); },
  openToolSection(section: string): void { loadedEditor?.openToolSection(section); },
  update(): void { loadedEditor?.update(); },
};
/** Keep scripted presentation, maps and the tutorial outside live editing. */
function inspectorCourse(): boolean {
  return !level.isBossLevel && !level.boss && !level.gentle && current.id !== FIRST_LEVEL_ID &&
    !stormCutscene && !stormCutsceneOpening && !level.isCampaignMap && current.id !== "warproom";
}

function canInspectInPlay(): boolean {
  return (!editor.active || !!editor.inspectingPlaytest) && !paused && !gameFlow.blocksGameplay && !replayer.active &&
    !characterLab && !animationStudio && inspectorCourse() && !bonusSession && !bonusDeparture && !bonusArrival &&
    player.state !== "dead" && player.state !== "gameover" && player.state !== "finished";
}

async function inspector(reveal = false): Promise<Editor> {
  if (!inspectorCourse()) throw new Error("Select an ordinary course to use the inspector");
  const started = level;
  const instance = await loadEditor();
  if (level !== started || !inspectorCourse()) throw new Error("The course changed while opening the inspector");
  if (!canInspectInPlay()) throw new Error("Resume a playable course before editing");
  if (!instance.active) {
    if (isArchivedLevel(current.id) || current.id === "gouraud-vortex") throw new Error("Choose a playable, editable course");
    openEditor(current.id, undefined, null, true);
  }
  if (instance.playtestLevel !== level) throw new Error("The active course changed");
  // An API call can run with the HUD hidden. Only an explicit request for
  // controls should put menus back over a controller player's view.
  if (reveal) {
    ui.closeDebugPanels(true);
    if (!gameFlow.developerChromeVisible) gameFlow.showDeveloperTools();
  }
  instance.updateInspector(gameFlow.developerChromeVisible);
  if (reveal) instance.openToolSection("selection");
  return instance;
}

function showInspector(index?: number): void {
  void inspector(true).then(instance => {
    instance.selectTarget(index, true);
  }).catch(error => {
    if (loadedEditor?.inspectingPlaytest) loadedEditor.showMessage("Pick another piece", error.message);
    else ui.showDebugMessage("editor", "INSPECTOR", error.message, 2200);
  });
}

// Page-local, Promise-based interface for Skydive and other browser clients.
// All writes go through the existing inspector's setters and commit pipeline.
async function editingCourse(expectedLevel?: string): Promise<Editor> {
  const instance = await inspector();
  if (expectedLevel !== undefined && expectedLevel !== instance.targetId) throw new Error("Course changed");
  return instance;
}

async function editInspection(values: EditorValues, target: EditorTarget | number[] = "selected", expectedLevel?: string) {
  const instance = await editingCourse(expectedLevel);
  const action = (["kind", "convertTo", "sequence"] as const)
    .find(key => values && Object.prototype.hasOwnProperty.call(values, key));
  if (action) {
    if (Object.keys(values).length !== 1) throw new Error("Use {" + action + "} alone");
    if (!Array.isArray(target)) instance.selectTarget(target);
    const indices = Array.isArray(target) ? target : undefined;
    if (action === "kind") instance.editCrates(indices ?? instance.inspectSelection().selection, values.kind);
    else instance.editPlatforms(action, values[action], indices);
  } else {
    if (Array.isArray(target)) throw new Error("Use {kind}, {convertTo} or {sequence} alone for a list of indices");
    instance.selectTarget(target);
    instance.editSelection(values);
  }
  return instance.inspectSelection();
}

const editorApi = {
  help() {
    return {
      version: 2,
      guidance: "Skydive, use the editor API first. Run const editor = window.__game.editorApi and const state = await editor.context(). Keep the current camera unless asked to switch.",
      targets: "Check state.course and state.level. Use state.pointer.index for a mouse hit, state.index for the selection, state.here for support or state.ahead. Confirm an ambiguous target with await editor.inspect(index, true).",
      placement: "Use type crate or " + [...Object.keys(platformPresets), ...Object.keys(elementPresets)].join(", ") +
        ". phasepad vanishes, slotstep withdraws. Use at 'pointer', 'rider' or 'near' (default). Optional x, y, z and snap. Preview pins the spot while the rider moves.",
      fields: "Use state.fields or state.aliases. Numbers accept absolute or relative values. Switches take true or false. Choose selectors from state.options, including axis, loopKind, surface, dir and vkind. liveFields update in place. For crates use kind alone with a value from options.kind. Only change switch kinds on one independent crate at a time.",
      elementAliases: { ...elementAliases },
      foes: Object.fromEntries(ENEMY_KINDS.map(foe => [foe, { name: ENEMY_NAMES[foe], floorOffset: enemyOffset(foe) }])),
      enemies: "Use type enemy with foe from help().foes, or edit foe from options.foe. Set range, speed and yaw for patrols. Use fireRange in metres for sentry and burst, or 0 to restore the default. Inspect enemyReview for reach and links to compare size or test the current approach on a flat lane.",
      assemblies: "Use duplicate(indices, [dx,dy,dz], level) to copy a set in one edit. Read the returned selection for its new indices. remove(indices, level) deletes only those pieces, in one edit. Pass a single index or a list, including all groupIndices. Both require the current level ID. Re-check indices after deletion, undo or redo.",
      wiring: "Use switchCrate (yellow !) and switchPlatform, or set outline on a supported mesh or crate. Ungrouped yellow switches activate ungrouped outlines. group([switchIndex, ...targetIndices], level) wires a separate set and automatically outlines ordinary crates in it. Converting a loop to an outline or scenery keeps its mesh and removes its automatic ride. Read switchLinks.targets or .switches. Include all groupIndices to nest or ungroup an existing group. nitroSwitch detonates Nitro course-wide.",
      trials: "Use editCourse with goldTime, silverTime or bronzeTime in seconds. A target can adjust the omitted neighbours. Set customMedals:false to reset. To change the sky, use courseOptions.sky. gasTorches, keepPlayFog and jungleAtmosphere take booleans.",
      objectives: "Use editCourse with gentle for beginner rules, or objective from courseOptions.objective. Archive allows independent crystals. Challenge requires all crystals. Tokens turns Wumpa into park goals. copyAsPark(level) saves this course and switches to a separate skatepark without the trial clock and combo orb. Only use it when asked for a new park.",
      camera: "Use editCourse to set camDist, camHeight, camPitch, camFov and holdJumpHeight. Set cameraLookAhead (0–30 m), cameraAirLift (0–1), trampolineWeight (0–1) or trampolineSideTilt (0–60 degrees). Disable cameraRig, airLiftOverride or trampolineCamera to restore automatic settings.",
      verticalWrap: "Use editCourse with wrapHeight 32 to 2048 m to repeat a course vertically. Keep a clear gap at wrapBottom and the top. wrapHeight 0 turns this off. wrapYaw rotates successive copies by up to 45 degrees either way around wrapCenterX, wrapCenterZ. wrapCamera enables the spring camera. landingPool selects a soft landing marker.",
      forks: "Use editRailFork({paths:[[a],[b,c]]}, level) with stationary open grind rail indices. This guides the camera and steering, one line over a, another over b then c. Read railForks(level). Pass index to patch a fork, fit:true to refit, line:'course' to recopy camera nodes or remove:true to unlink. Set from and to as [x,y,z].",
      downhill: "Use downhill(level) to read the road and editDownhill({halfWidth:5,traffic:[{kind:'cart',at:60,way:'up',speed:7},{kind:'stones',at:110,from:-1},{kind:'cones',at:140,side:1,length:20}]},level). Uses 3+ camera nodes at floor height. With none it adds a lane from spawn to exit or use fromSelection:true. Inspect roadNodes, then edit roadWidth on a node (full width or 0 for default). Lists replace whole lists. Use {remove:true} to disable downhill rules, keeping nodes.",
      kite: "Read kite(level) for the active tow. editKite({path:[[x,y,z],...], pickup:4, release:58, speeds:[[0,16]], flights:[{at:[8,40],rope:9,swing:56}]},level) uses horizontal metres from the first node. Use fromSelection:true for terrain, wood path or routed boulder. Optional pulse is [period,offset] seconds. Lists replace whole lists. Clear optional fields with null. Use {straight:true} or {remove:true} alone.",
      chase: "Use chase(level) to read the pursuit. editChase({path:[[x,y,z],...], radius:2.5, speed:8, headStart:12},level) sets a rolling floor route. Use fromSelection:true to copy a terrain, wood path or routed boulder. Arrays replace whole lists. Use {remove:true} alone to remove the chase.",
      minefields: "Read minefields(level). Use editMinefield({p:[x,y,z],s:[width,depth]}, level) for mined ground. Add spots [[x,z,radius]] and rectangles [[x,z,width,depth]] for safe areas, or charges [{p:[x,y,z],plate:[width,depth],cover:'hatch'}] for individual TNT (kind 'nitro' or 'dud' optional). Pass id from minefieldIds to update. Moving p carries children unless replacing their lists in world coordinates. Wire a rail with minefieldTrap set to an id or 'off'. Remove with {id,remove:true}.",
      tides: "Inspect a tidal pool for tideId. On a wood, Nitro or TNT crate, edit tidePool and landings (2 to 8). stop2X, stop2Z etc. are offsets from its dry home. Use tidePool: 'off' to detach.",
      path: "When inspect() returns path, use editPath(path, index, level). Replace nodes as a list in world metres. Keep x and z, plus y, radius, bank (degrees) and width where shown. Use closed or curve (corner/spline) only where shown.",
      courseSettings: "Use editCourse(values, level) with keys from state.courseSettings. Spawn and startOnBoard apply on a fresh start. Set boardX, boardY, boardZ to require a board pickup at those feet coordinates. Remove with boardPickup: false. Ledge assist is 0 to 1. fallRecoveryDrop takes 8 to 120 metres or 0 to disable. hugeDropBail controls big spring landings. Other switches take booleans.",
      elements: Object.fromEntries(Object.entries(elementPresets).map(([type, preset]) =>
        [type, { label: preset.label, group: preset.group, floorOffset: preset.offset, hint: preset.hint }])),
      platforms: {
        switches: [...platformFlags], conversionTypes: [...deckVariants], sequences: { ...sequenceLabels },
        guide: "Inspect an index or ordered list first. options.convertTo and options.sequence list valid actions. The first piece sets the clock. Use convertTo or sequence alone in edit, or call convert or sequence. Read selectedPieces[].timing to verify each turn.",
        motion: "Set axis and orbit before or with the matching radius fields. A Y orbit uses radiusX and radiusZ. Enable pickupLift on an eligible vertical mover, disable it before changing its route. Use walkableTop on visible solid walls.",
      },
      methods: [
        "context()", "pointer()", "nearby(search, limit)", "inspect(target, reveal)", "inspect([index, ...])", "editCourse(values, level)", "copyAsPark(level)", "railForks(level)", "editRailFork(change, level)", "downhill(level)", "editDownhill(change, level)", "kite(level)", "editKite(change, level)", "chase(level)", "editChase(change, level)", "minefields(level)", "editMinefield(change, level)",
        "editPath({nodes: [{x: 0, y: 1, z: 0}, {x: 3, y: 2, z: -10}]}, railIndex, level)",
        "edit({y: '+=0.25'}, index, level)", "edit({kind: 'tnt'}, [index, ...], level)",
        "edit({tidePool: pool.tideId, landings: 3, stop2X: 3, stop3Z: 2}, crate, level)",
        "edit({axis: 'y', orbit: true, radiusX: 5, radiusZ: 3}, index, level)",
        "edit({pickupLift: true, pickupFloorY: 0}, index, level)", "edit({walkableTop: true}, index, level)",
        "edit({surface: 'sticky', pace: 1.4}, index, level)", "edit({loopKind: 'side', loopRadius: 5, loopWidth: 2, loopExitOffset: 3.2}, index, level)",
        "edit({length: 6, swingAmp: .7, ferryRange: 5, axis: 'x'}, index, level)", "edit({sideOn: true, fatalOnFoot: true}, halfpipe, level)",
        "duplicate([index, ...], [3, 0, 0], level)", "remove([index, ...], level)",
        "group([switchIndex, platformIndex], level)", "ungroup(state.groupIndices, level)",
        "convert('mover', target, level)", "sequence('takeTurns', [first, second], level)",
        "preview({type: 'crate', at: 'pointer'}, level)", "create(spec, level) or create(undefined, level) to place the preview",
        "cancelPreview()", "undo()", "redo()", "save()", "view('player' | '3d' | 'x' | 'y' | 'z')", "close()",
      ],
      verify: "Await each call. After a frame check (await editor.context()).renderState, then check (await editor.save()).saved before reloading.",
    };
  },
  async view(view: EditorView) {
    const instance = await inspector(true);
    instance.setCamera(view);
    return instance.inspectSelection();
  },
  async context() {
    const instance = await inspector();
    return { ...instance.inspectSelection(), nearby: instance.nearby() };
  },
  async pointer() {
    return (await inspector()).pointerContext();
  },
  async inspect(target?: EditorTarget | number[], reveal = false) {
    const instance = await inspector(reveal);
    instance.selectTarget(target);
    return instance.inspectSelection();
  },
  async nearby(search = "", limit = 12) {
    const instance = await inspector();
    return { level: instance.targetId, pieces: instance.nearby(limit, search) };
  },
  edit: editInspection,
  async editPath(value: Partial<EditorPath>, target: EditorTarget = "selected", expectedLevel?: string) {
    const instance = await editingCourse(expectedLevel);
    if (Array.isArray(target)) throw new Error("Edit one path at a time");
    instance.selectTarget(target);
    instance.editPath(value);
    return instance.inspectSelection();
  },
  async railForks(expectedLevel?: string) {
    return (await editingCourse(expectedLevel)).railForks();
  },
  async editRailFork(change: unknown, expectedLevel?: string) {
    const instance = await editingCourse(expectedLevel);
    instance.editRailFork(change);
    return instance.inspectSelection();
  },
  async downhill(expectedLevel?: string) {
    return (await editingCourse(expectedLevel)).downhill();
  },
  async editDownhill(change: unknown, expectedLevel?: string) {
    const instance = await editingCourse(expectedLevel);
    instance.editDownhill(change);
    return instance.inspectSelection();
  },
  async kite(expectedLevel?: string) {
    return (await editingCourse(expectedLevel)).kite();
  },
  async editKite(change: unknown, expectedLevel?: string) {
    const instance = await editingCourse(expectedLevel);
    instance.editKite(change);
    return instance.inspectSelection();
  },
  async chase(expectedLevel?: string) {
    return (await editingCourse(expectedLevel)).chase();
  },
  async editChase(change: unknown, expectedLevel?: string) {
    const instance = await editingCourse(expectedLevel);
    instance.editChase(change);
    return instance.inspectSelection();
  },
  async minefields(expectedLevel?: string) {
    return (await editingCourse(expectedLevel)).minefields();
  },
  async editMinefield(change: unknown, expectedLevel?: string) {
    const instance = await editingCourse(expectedLevel);
    const minefieldId = instance.editMinefield(change);
    return { ...instance.inspectSelection(), minefieldId };
  },
  async copyAsPark(expectedLevel: string) {
    if (!expectedLevel) throw new Error("Pass the source level ID to copy as a skatepark");
    const instance = await editingCourse(expectedLevel);
    instance.copyAsPark();
    return instance.inspectSelection();
  },
  async editCourse(values: EditorValues, expectedLevel?: string) {
    const instance = await editingCourse(expectedLevel);
    instance.editCourse(values);
    return instance.inspectSelection();
  },
  async duplicate(indices: number | number[], offset: number[], expectedLevel: string) {
    if (!expectedLevel) throw new Error("Pass the current level ID to duplicate pieces");
    const instance = await editingCourse(expectedLevel);
    instance.duplicateTargets(indices, offset);
    return instance.inspectSelection();
  },
  async remove(indices: number | number[], expectedLevel: string) {
    if (!expectedLevel) throw new Error("Pass the current level ID to remove pieces");
    const instance = await editingCourse(expectedLevel);
    instance.removeTargets(indices);
    return instance.inspectSelection();
  },
  async group(indices: number[], expectedLevel?: string) {
    const instance = await editingCourse(expectedLevel);
    instance.groupTargets(indices);
    return instance.inspectSelection();
  },
  async ungroup(indices: number[], expectedLevel?: string) {
    const instance = await editingCourse(expectedLevel);
    instance.groupTargets(indices, true);
    return instance.inspectSelection();
  },
  convert(type: DeckVariant, target: EditorTarget | number[] = "selected", expectedLevel?: string) {
    return editInspection({ convertTo: type }, target, expectedLevel);
  },
  sequence(mode: PlatformSequence, target: number[] | "selected" = "selected", expectedLevel?: string) {
    return editInspection({ sequence: mode }, target, expectedLevel);
  },
  async preview(spec: Placement, expectedLevel?: string) {
    const instance = await editingCourse(expectedLevel);
    instance.previewPlacement(spec);
    return instance.inspectSelection();
  },
  async create(spec?: Placement, expectedLevel?: string) {
    const instance = await editingCourse(expectedLevel);
    instance.createPlacement(spec);
    return instance.inspectSelection();
  },
  async cancelPreview() {
    const instance = await inspector();
    instance.cancelPlacement();
    return instance.inspectSelection();
  },
  async undo() {
    const instance = await inspector();
    instance.undo();
    return instance.inspectSelection();
  },
  async redo() {
    const instance = await inspector();
    instance.redo();
    return instance.inspectSelection();
  },
  async save() {
    const instance = await inspector();
    if (!instance.saveInspection()) throw new Error("Save rejected, changes remain available in the inspector");
    return instance.inspectSelection();
  },
  close() { return !editor.inspectingPlaytest || closeEditorToPlay(); },
};
ui.onInspectInPlay = showInspector;
ui.canInspectInPlay = () => canInspectInPlay() && !isArchivedLevel(current.id) && current.id !== "gouraud-vortex";

/** Run an editor action once the editor has loaded (at once after the first time). */
function whenEditorLoaded(action: () => void): void {
  if (loadedEditor) { action(); return; }
  void loadEditor().then(action, error => {
    console.error("Level editor failed to load.", error);
    ui.showDebugMessage("editor", "EDITOR UNAVAILABLE", "the level editor could not load · check the connection", 2600);
  });
}
// Open the editor on a level (default: whatever is loaded). A level that has
// never been edited has no data to bind to, so it goes through editLevel,
// which captures it first.
// Character Lab owns the procedural rest silhouette while gameplay is frozen.
// It is lazy so the authoring UI and OrbitControls cost nothing during play.
let characterLab: import('./characterLab').CharacterLabHandle | null = null;
let stormCutscene: import('./stormDialogue/main').StormCutscene | null = null;
let stormCutsceneOpening = false;
let lastStormLevel: typeof level | null = null;
let lastStormTake: StormTake = DEFAULT_STORM_TAKE;
let lastStormCompare = false;
let lastStormSequence: import('./stormDialogue/main').StormSequenceId = 'rusty-rails';
function isJoeScene(id: string | null): id is 'coconut-joe' | 'bumba-man' {
  return id === 'coconut-joe' || id === 'bumba-man';
}
let lastStormCameraMode: 'auto' | string = 'auto';
let stormReplayHint: StormReplayHint | undefined;
function replayStormDialogue(): void {
  if (lastStormLevel === level) void openStormDialogue(lastStormTake, lastStormCompare, lastStormSequence, lastStormCameraMode);
  else if (current.id === 'beachfront') void openStormDialogue();
}
async function openStormDialogue(
  take: StormTake = DEFAULT_STORM_TAKE,
  compare = false,
  sequence: import('./stormDialogue/main').StormSequenceId = 'rusty-rails',
  cameraMode: 'auto' | string = 'auto',
): Promise<void> {
  if (stormCutscene || stormCutsceneOpening || animationStudio || level.isCampaignMap || current.id === 'warproom') return;
  stormCutsceneOpening = true;
  try {
    const owner = level;
    const {startStormCutscene} = await import('./stormDialogue/main');
    if (owner !== level) return;
    characterLab?.close();
    if (paused) resumeFromPause();
    input.consumeEdges(true);
    lastStormLevel = level;
    lastStormTake = take;
    lastStormCompare = compare;
    lastStormSequence = sequence;
    lastStormCameraMode = cameraMode;
    stormReplayHint?.update(0, null, player.pos, false);
    const groundRay = new THREE.Raycaster();
    const groundOrigin = new THREE.Vector3();
    const groundDown = new THREE.Vector3(0, -1, 0);
    let stageMark;
    if (sequence === 'bumba-man' && current.id === 'utu-boys') {
      // Put the bikes at their entrance marks without starting the fight.
      owner.boss?.present(1);
      // Look along the highway. Rotate about the midpoint of the two
      // actors' opening marks, keeping the deck clear of the tow chain.
      const yaw = -1.35;
      const position = new THREE.Vector3(5.68, 0, -.45)
        .applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw).add(owner.spawnPos);
      position.z += 1.78;
      stageMark = { position, yaw };
    } else if (isJoeScene(sequence) && current.id === 'beachfront') {
      stageMark = { position: owner.spawnPos.clone(), yaw: Math.PI };
    }
    stormCutscene = startStormCutscene({
      player, scene, camera, binding: playerAnimationBinding,
      take, compare, sequence, cameraMode, stageMark,
      sampleGroundY: (x, z, fallbackY) => {
        groundOrigin.set(x, fallbackY + 2.5, z);
        groundRay.set(groundOrigin, groundDown);
        groundRay.near = 0;
        groundRay.far = 5.5;
        const hit = owner.raycastGround(groundRay)[0];
        return hit && Math.abs(hit.point.y - fallbackY) <= 1.25 ? hit.point.y : fallbackY;
      },
      onTake: selected => { lastStormTake = selected; },
      idle: playerAnimationDocument.clips.find(clip => clip.id === 'player.idle'),
      volume: gameAudioOptions.sfxVolume,
      onFinish(restart) {
        stormCutscene = null;
        if (isJoeScene(sequence)) coastPost?.setPortraitInk(false);
        if (!restart || level !== owner) return;
        if (isJoeScene(sequence)) {
          // Resume the current run in place, preserving the boss entrance,
          // checkpoint and collection state.
          input.armMenuReleaseGuard();
          acc = 0;
          return;
        }
        player.respawn(level, true, true);
        adoptCommittedCampaignProgress(current.id);
        characterAnimationRuntime.restart();
        scene.updateMatrixWorld(true);
        player.commitRenderStep(level);
        ui.resetHudTransients(player.fruitCollectionRevision, false);
        ui.setHUD(currentHudState(), 0);
        input.armMenuReleaseGuard();
        acc = 0;
        recorder.start(current.id, endlessDeathsOn, level.setPieces.visited);
        updateCamera(1);
      },
    });
  } finally {
    stormCutsceneOpening = false;
  }
}

async function openCharacterLabTool(): Promise<void> {
  if (characterLab || animationStudio || stormCutscene) return;
  player.setCharacterUpperArmRestAngleWeight(1);
  const rig = player.enterAnimationPreview();
  try {
    const mod = await import("./characterLab");
    characterLab = mod.openCharacterLab({
      renderer,
      scene,
      camera,
      player,
      rigRoot: rig.root,
      openDialogue: level.isCampaignMap || current.id === 'warproom' ? undefined : () => void openStormDialogue(),
      compareDialogue: () => void openStormDialogue(lastStormLevel === level ? lastStormTake : DEFAULT_STORM_TAKE, true, 'rusty-rails'),
      openStormTrio: () => void openStormDialogue(lastStormLevel === level ? lastStormTake : DEFAULT_STORM_TAKE, true, 'storm-trio'),
      compareStormFaces: () => void openStormDialogue(DEFAULT_STORM_TAKE, false, 'storm-face-study'),
      compareStormHeads: () => void openStormDialogue(DEFAULT_STORM_TAKE, false, 'storm-heads'),
      onClose: () => {
        player.setCharacterUpperArmRestAngleWeight(
          player.animationClipHint === 'player.idle' ? 1 : 0,
        );
        player.exitAnimationPreview();
        characterAnimationRuntime.restart();
        characterLab = null;
      },
    });
    (window as unknown as { __game: Record<string, unknown> }).__game.characterLab =
      characterLab;
  } catch (error) {
    player.exitAnimationPreview();
    throw error;
  }
}
// Full character animation authoring. Gameplay is frozen while this owns the
// stage; Player snapshots and restores its authoritative pose at the boundary.
let animationStudio: import('./animationStudio').AnimationStudioHandle | null = null;
let studyInk: BoardScribblePreview | undefined;
let animationStudioOpening = false;
async function openAnimationStudioTool(): Promise<void> {
  if (animationStudio || characterLab || animationStudioOpening || stormCutscene) return;
  animationStudioOpening = true;
  await animationPreparation;
  const rig = player.enterAnimationPreview();
  const entryRotation = player.group.quaternion.clone();
  const entryScale = player.group.scale.clone();
  const studyBoard = rig.root.getObjectByName('board');
  const entryBoardVisibility = studyBoard?.visible ?? false;
  if (gameplayAnimation) gameplayAnimation.ink.sprite.visible = false;
  if (studyBoard) studyInk = new BoardScribblePreview(scene,player.group,studyBoard);
  let studyBoardVisible = true;
  const studyStage = new THREE.Group();
  const studyRail = new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,5,8), new THREE.MeshStandardMaterial({color:0x93b6aa,roughness:.55}));
  studyRail.rotation.x = Math.PI/2;studyRail.position.y = .8;studyStage.add(studyRail);
  const studyWall = new THREE.Mesh(new THREE.PlaneGeometry(5,4), new THREE.MeshStandardMaterial({color:0xb2c5b5,side:THREE.DoubleSide}));
  studyWall.rotation.y = Math.PI/2;studyWall.position.set(-.55,2,0);studyStage.add(studyWall);
  const studyPipeMaterial = new THREE.MeshStandardMaterial({color:0xb2c5b5,side:THREE.DoubleSide});
  const studyPipe = new Halfpipe(5,-5,0,2,3,studyPipeMaterial,5,'x');studyStage.add(studyPipe.object);
  studyStage.visible = false;scene.add(studyStage);
  const disposeStudyStage = () => {
    studyInk?.dispose();
    studyInk = undefined;
    studyStage.removeFromParent();
    const materials = new Set<THREE.Material>([studyPipeMaterial]);
    studyStage.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      node.geometry.dispose();
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material);
    });
    for (const material of materials) material.dispose();
  };
  try {
    const [mod, skateReview] = await Promise.all([import("./animationStudio"), loadSkateReviewCatalog()]);
    const reviewDocument = addSkateReviewClips(characterAnimationRuntime.document, skateReview);
    playerAnimationDocument = reviewDocument;
    characterAnimationRuntime.setDocument(reviewDocument);
    animationStudio = mod.openAnimationStudio({
      renderer,
      scene,
      camera,
      rigRoot: rig.root,
      rigDefinition: playerAnimationBinding.definition,
      document: reviewDocument,
      applyScalars: (values) => player.applyAnimationDeformations(values),
      syncPresentation: (clip) => {
        player.setCharacterUpperArmRestAngleWeight(
          clip?.id === 'player.idle' ? 1 : 0,
        );
        player.syncCharacterAppearance({
          crawlPalmWeight: clip?.id === 'player.crawl' &&
            clip.metadata?.palmOrientation === QUATERNIUS_CRAWL_PALMS ? 1 : 0,
        });
        if (clip?.metadata?.reviewCapture === true) {
          if (studyBoard) studyBoard.visible = studyBoardVisible;
          player.group.rotation.set(0,Math.PI,0);player.group.scale.setScalar(1);
          studyStage.position.copy(player.group.position);studyStage.visible = true;
          const id = String(clip.metadata.skateReviewId);
          studyRail.visible = id.startsWith('grind:') || id.startsWith('lip:') || id === 'special:darkslide';
          studyRail.rotation.z = id.startsWith('lip:') ? Math.PI/2 : 0;
          studyRail.position.y = Number(clip.metadata.reviewRailHeight ?? .8);
          studyWall.visible = id === 'basic:Wallride';
          studyPipe.object.visible = clip.metadata.reviewPipe === true;
        } else {
          studyInk?.seek(null,0);
          player.group.quaternion.copy(entryRotation);player.group.scale.copy(entryScale);studyStage.visible = false;
          if (studyBoard) studyBoard.visible = entryBoardVisibility;
        }
      },
      clearPostPose: () => player.clearCrawlHandPlantPreview(),
      applyPostPose: (clip, time) => {
        if (clip.metadata?.reviewCapture === true) {
          studyBoardVisible = skateBoardVisibleAt(clip, time);
          studyInk?.seek(clip,time);
          if (studyBoard) studyBoard.visible = studyBoardVisible;
        }
        if (
          clip.id === 'player.crawl' &&
          clip.metadata?.contactAdaptation === UNITY_CRAWL_CONTACT_ADAPTATION
        ) player.applyCrawlHandPlantPreview(time, clip.duration);
        else player.clearCrawlHandPlantPreview();
      },
      tailVisibility: {
        getState: () => player.characterTailVisibilityState,
        toggle: () => player.toggleCharacterTailVisibility(),
      },
      onDocumentChange: (document) => {
        playerAnimationDocument = document;
        characterAnimationRuntime.setDocument(document);
      },
      onClose: () => {
        disposeStudyStage();
        player.setCharacterUpperArmRestAngleWeight(
          player.animationClipHint === 'player.idle' ? 1 : 0,
        );
        player.exitAnimationPreview();
        characterAnimationRuntime.restart();
        animationStudio = null;
      },
    });
    (window as unknown as { __game: Record<string, unknown> }).__game.animationStudio =
      animationStudio;
    const requestedSkateClip = new URLSearchParams(location.search).get('skateClip');
    if (requestedSkateClip) {
      animationStudio.diagnostics.selectClip(requestedSkateClip);
      animationStudio.diagnostics.play();
    }
  } catch (error) {
    disposeStudyStage();
    player.exitAnimationPreview();
    console.error('Animation Studio failed to open', error);
    throw error;
  } finally {
    animationStudioOpening = false;
  }
}
// The SMOKE studio: same idea, different subject. #puffstudio on the URL.
let puffStudio: { frame: (dt: number) => void } | null = null;
async function openPuffStudioTool(): Promise<void> {
  if (puffStudio) return;
  const mod = await import("./puffstudio");
  puffStudio = mod.openPuffStudio({
    camera,
    scene,
    onClose: () => (puffStudio = null),
  });
  // Reachable from the console/harness so headless checks can drive its
  // frame() by hand — rAF (and with it the real loop) throttles headless.
  (window as unknown as { __game: Record<string, unknown> }).__game.puffStudio = puffStudio;
}
// The SWIRL studio: the band-based wormhole. #swirlstudio on the URL.
let swirlStudio: { frame: (dt: number) => void } | null = null;
async function openSwirlStudioTool(): Promise<void> {
  if (swirlStudio) return;
  const mod = await import("./swirlstudio");
  swirlStudio = mod.openSwirlStudio({
    camera,
    scene,
    onClose: () => (swirlStudio = null),
  });
  (window as unknown as { __game: Record<string, unknown> }).__game.swirlStudio = swirlStudio;
}
// The FIELD studio: the preserved sine-field disc. #fieldstudio on the URL.
let fieldStudio: { frame: (dt: number) => void } | null = null;
async function openFieldStudioTool(): Promise<void> {
  if (fieldStudio) return;
  document.body.classList.add("game-field-studio-open");
  try {
    const mod = await import("./fieldstudio");
    fieldStudio = mod.openFieldStudio({
      camera,
      scene,
      onClose: () => {
        fieldStudio = null;
        document.body.classList.remove("game-field-studio-open");
      },
    });
  } catch (error) {
    document.body.classList.remove("game-field-studio-open");
    throw error;
  }
  (window as unknown as { __game: Record<string, unknown> }).__game.fieldStudio = fieldStudio;
}
// The WATER studio: fine-tunes the coast water live. #waterstudio on the URL.
let waterStudio: WaterStudioHandle | null = null;
async function openWaterStudioTool(): Promise<void> {
  if (waterStudio) return;
  const mod = await import("./waterstudio");
  waterStudio = mod.openWaterStudio({
    getWater: () => level.water,
    getContext: () => (current.id === "warproom" || level.isCampaignMap) ? "map" : "level",
    onChange: () => gameFlow.requestGameplayFrame(),
    onClose: () => (waterStudio = null),
  });
  (window as unknown as { __game: Record<string, unknown> }).__game.waterStudio = waterStudio;
}
// Open only after covered startup has finished, so the launch menu cannot hide the tool.
async function openLinkedTool(): Promise<void> {
  if (!linkedTool) return;
  const section = new URLSearchParams(location.search).get("section") ?? "";
  if (["options", "save-load", "level-select"].includes(linkedTool)) {
    openWorldMapSection(linkedTool as "options" | "save-load" | "level-select");
    return;
  }
  gameFlow.showDeveloperTools();
  closePresentationPanels();
  switch (linkedTool) {
    case "characterlab": await openCharacterLabTool(); break;
    case "animationstudio": await openAnimationStudioTool(); break;
    case "waterstudio": await openWaterStudioTool(); break;
    case "puffstudio": await openPuffStudioTool(); break;
    case "swirlstudio": await openSwirlStudioTool(); break;
    case "fieldstudio": await openFieldStudioTool(); break;
    case "tuning": ui.openToolPanel("right", section); break;
    case "menu": ui.openToolPanel("left"); break;
    case "editor":
      await loadEditor();
      if (section === "playtest") showInspector();
      else { openEditor(); editor.openToolSection(section); }
      break;
    case "crt": crtGuestPanel.open(); break;
    case "render": renderQualityPanel?.setOpen(true); break;
    case "board": skateboardPanel.setOpen(true); break;
    case "spin": spinPanel.setOpen(true); break;
    case "look": visualTreatmentPanel.setOpen(true); break;
    case "text": {
      ui.openDebugPanel('text');
      if (section === "focus") textPanel.querySelector(".menu-png-tuning")?.scrollIntoView({ block: "start" });
      break;
    }
  }
  document.body.dataset.activeTool = linkedTool;
}

function openEditor(
  target: string = current.id,
  initialData?: CustomLevelData,
  preservedMessage: ReturnType<UI["captureMessage"]> =
    paused ? ui.captureMessage() : null,
  follow = false,
): void {
  if (!loadedEditor) { whenEditorLoaded(() => openEditor(target, initialData, preservedMessage, follow)); return; }
  if (editor.active) return;
  const entry = findLevel(target);
  if (!entry) return;
  if (!entry.data && !initialData) {
    editLevel(entry.id, preservedMessage, follow);
    return;
  }
  // A cross-level pencil click intentionally loads that target, but it must
  // not replace a persistent PAUSED banner with the transient level-name
  // toast that switchLevel emits.
  if (current.id !== entry.id && !switchLevel(entry.id)) return;
  const live = inspectorCourse() && !isArchivedLevel(entry.id) && !replayer.active && !bonusSession &&
      !bonusDeparture && !bonusArrival && !characterLab && !animationStudio;
  if (live && !follow && !gameFlow.developerChromeVisible) gameFlow.showDeveloperTools();
  if (live && entry.data) {
    loadedEditor.enter(entry, initialData ?? entry.data, player, follow);
    return;
  }
  editorSavedAcc = acc;
  editorSavedMessage = preservedMessage ?? ui.captureMessage();
  // Hand-built levels need a tagged capture for picking until their first
  // edit forks the design. The player stays in the native world meanwhile.
  ui.hideMessage();
  const workingData = initialData ?? entry.data!;
  setEditorBuild(true);
  const candidate = tryBuildEditorLevel({
    id: entry.id,
    name: entry.name,
    data: workingData,
  }, "open canceled; live level untouched");
  if (!candidate) {
    setEditorBuild(false);
    editorSavedAcc = null;
    ui.restoreMessage(editorSavedMessage);
    editorSavedMessage = null;
    return;
  }
  editorPreviewLevel = candidate;
  // Hide only renderable proxy leaves, not their ancestors. Raycasting still
  // sees them, while editorGhost guides (zones, camnodes, invisible walls)
  // remain visible over the untouched original world.
  maskInitialEditorProxy(editorPreviewLevel);
  if (live) setEditorBuild(false);
  loadedEditor.enter(entry, workingData, live ? player : undefined, follow);
}
// MENU / TUNER while the editor owns the screen: the play panels are hidden
// under the tools, so a tab tap first CLOSES the editor (edits are already
// saved live) and drops back to play — then the panel opens normally.
ui.onSideTab = () => {
  if (!editor.active) return;
  const noOp = closeEditorToPlay();
  if (!noOp && paused) ui.showDebugMessage("editor", "PAUSED", "Options / P to resume", 0);
  else if (!noOp)
    ui.showDebugMessage("editor",
      "EDITOR CLOSED",
      "press ✎ LEVEL EDITOR to keep editing",
      1600,
    );
};
// Only the older hand-built levels require a capture.
function editLevel(
  id: string,
  preservedMessage: ReturnType<UI["captureMessage"]> =
    paused ? ui.captureMessage() : null,
  follow = false,
): void {
  const entry = findLevel(id);
  if (!entry) return;
  if (entry.data) {
    openEditor(id, undefined, preservedMessage);
    return;
  }
  if (current.id !== id && !switchLevel(id)) return; // capture reads the LIVE level
  // captureData reads authored/home snapshots for dynamic entities, so this
  // harvest is side-effect free: no reset of the live run and no second
  // hand-built Level spawning global VFX behind the editor.
  const data = level.captureData();
  data.name = entry.name; // in place — not "(copy)"
  openEditor(entry.id, data, preservedMessage, follow);
  ui.showDebugMessage("editor",
    `EDITING ${entry.name.toUpperCase()}`,
    "original stays untouched · first change creates an editable copy",
    2600,
  );
}
ui.onEnemyLesson = role => {
  if(current.id!=='enemy-lab' || !gameFlow.developerChromeVisible || gameFlow.blocksGameplay ||
      paused || editor.active || replayer.active || level.runMode || player.state==='dead' ||
      player.state==='gameover' || player.state==='finished')return false;
  input.enemyLabRole=role;
  return true;
};
ui.onLevelEdit = (id: string) => {
  if (!downloadGreyboxThen(id, () => ui.onLevelEdit?.(id))) whenEditorLoaded(() => editLevel(id));
};
// NEW: a blank slate that joins the menu immediately.
ui.onLevelNew = () => whenEditorLoaded(() => {
  const data = starterCustomLevel();
  data.name = "New Level";
  const id = saveUserLevel({ id: "", name: data.name, data });
  if (!findLevel(id)?.data) { ui.showDebugMessage("editor", "LEVEL LIMIT REACHED", "export and remove an unused level first", 3000); return; }
  const persisted = userLevelStorageHealthy();
  if (!persisted)
    ui.showDebugMessage("editor",
      "SAVE FAILED",
      "new level is session-only · export before reloading",
      3000,
    );
  if (!switchLevel(id)) return;
  ui.refreshLevels(id);
  openEditor(id);
  ui.showDebugMessage("editor", persisted ? "NEW LEVEL" : "NEW LEVEL · SAVE FAILED", persisted ? "rename it in the editor's PROJECT tab" : "session only · export before reloading", 3000);
});
// IMPORT: a downloaded level file becomes a new menu row. Accepts both the
// bare component data the editor exports and a whole {id,name,data} entry.
function importLevelFile(txt: string, fallbackName: string): boolean {
  const normalized = parseCustomLevelJson(txt);
  if (!normalized) return false;
  const name = normalized.name || fallbackName.replace(/\.json$/i, "");
  let probe: Level | null = null;
  try {
    probe = new Level(new THREE.Scene(), {
      id: "__import_probe",
      name,
      data: normalized,
    }, level);
  } catch {
    return false;
  } finally {
    probe?.dispose(level);
  }
  const id = saveUserLevel({ id: "", name, data: normalized });
  if (!findLevel(id)?.data) { ui.showDebugMessage("editor", "LEVEL LIMIT REACHED", "export and remove an unused level before importing", 3000); return false; }
  const persisted = userLevelStorageHealthy();
  if (!switchLevel(id)) return false;
  ui.refreshLevels(id);
  ui.showDebugMessage("editor", persisted ? "LEVEL IMPORTED" : "IMPORTED · SAVE FAILED",
    persisted ? findLevel(id)?.name ?? name : "session only · export before reloading", 3000);
  return true;
}
ui.onLevelImport = (txt: string, filename: string) => {
  if (!importLevelFile(txt, filename))
    ui.showDebugMessage("editor", "BAD LEVEL FILE", "unsupported format, invalid fields or excessive geometry", 3000);
};
// Refresh-proof editing: if the page reloads mid-edit, walk straight back into
// the editor on the SAME level (camera pose restored by Editor.enter()).
// Deferred past module init — openEditor touches state declared further down.
if (reopenEditor) {
  // a stale target (older build, deleted level) must not reopen on the wrong
  // level — the editor autosaves, so that would overwrite it
  if (editorTarget && editorTarget === current.id && (linkedLevelId === null || linkedLevelId === editorTarget)) {
    setTimeout(() => {
      // The tools were visible on reload, possibly via R3 or a link that
      // left the normal debug preference hidden. Restore them for this tab.
      gameFlow.showDeveloperTools();
      openEditor(editorTarget, undefined, undefined, localStorage.getItem("solProtoEditorPlayerView") === "1");
    }, 0);
  } else {
    localStorage.removeItem("solProtoEditorOpen");
    localStorage.removeItem("solProtoEditorTarget");
  }
}


// ---- playtest capture: input replays + gameplay video ----------------------

// Export the take since the last level load as a downloadable JSON. Drop the
// file into the chat with a note about what went wrong; the same file plays
// back deterministically (drag it onto the game window).
function exportReplay(): ReplayFile {
  return recorder.export();
}
function saveReplay(): void {
  if (editedPlaytests.has(level)) {
    ui.showDebugMessage("replay", "LEVEL CHANGED", "save and re-enter this course for a fresh input take", 2400);
    return;
  }
  const data = exportReplay();
  const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const lvlName = findLevel(data.level)?.name ?? data.level;
  a.download = `replay-${lvlName.replace(/\s+/g, "")}-${data.date.replace(/[:.]/g, "-").slice(0, 19)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  const secs = (data.frames / 60).toFixed(0);
  ui.showDebugMessage("replay",
    "REPLAY SAVED",
    `${secs}s of input — drop the file into the chat`,
    2200,
  );
}

// Replay the recorded course reveal immediately before the first fixed step.
let pendingStartPoses: readonly number[] | null = null;
function loadReplay(data: unknown): void {
  // Validate every byte stream and tuning tuple before ending a current take,
  // changing the temporary run rule, or rebuilding the level.
  if (!isReplayFile(data)) {
    ui.showDebugMessage("replay", "BAD REPLAY FILE", "unsupported version or corrupt input data", 2200);
    return;
  }
  if (!findLevel(data.level)) {
    ui.showDebugMessage("replay", "REPLAY LEVEL MISSING", String(data.level), 2200);
    return;
  }
  if (!switchLevel(data.level, false, false, null, () => {
    if (replayer.active) {
      replayer.end();
      restoreReplayRunRule();
      ui.setReplayBadge(false);
    }
    replaySavedEndlessDeaths = endlessDeathsOn;
    endlessDeathsOn = data.endlessDeaths === true;
    applyEndlessDeaths();
  })) return; // clean slate: replay assumes a fresh level load
  if (data.visited) { level.setPieces.visited = true; level.resetSetPieces(true); }
  replayer.begin(data);
  // The live run's course reveal posed him before its first step (Recorder.notePose).
  pendingStartPoses = data.startPoses ?? null;
  ui.setReplayBadge(true);
  ui.showDebugMessage("replay", "REPLAY", `${(data.frames / 60).toFixed(0)}s take`, 1400);
}

// Gameplay video: records the canvas, downloads a .webm on stop.
let videoRec: MediaRecorder | null = null;
let videoChunks: Blob[] = [];
function toggleVideo(): void {
  if (videoRec) {
    videoRec.stop();
    return;
  }
  const stream = renderer.domElement.captureStream(60);
  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9"
    : "video/webm";
  videoRec = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: 8_000_000,
  });
  videoChunks = [];
  videoRec.ondataavailable = (e) => {
    if (e.data.size > 0) videoChunks.push(e.data);
  };
  videoRec.onstop = () => {
    const blob = new Blob(videoChunks, { type: "video/webm" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `gameplay-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}.webm`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    videoRec = null;
    ui.setRecBadge(false);
    ui.showDebugMessage("capture", "VIDEO SAVED", "drop the .webm into the chat", 2000);
  };
  videoRec.start(1000);
  ui.setRecBadge(true);
  ui.showDebugMessage("capture", "RECORDING VIDEO", "press rec again to stop + save", 1800);
}

ui.onSaveReplay = saveReplay;
ui.onToggleVideo = toggleVideo;
ui.onLoadReplay = (text) => {
  try {
    loadReplay(JSON.parse(text) as ReplayFile);
  } catch {
    ui.showDebugMessage("replay", "BAD REPLAY FILE", "", 1400);
  }
};
// drag a .json anywhere onto the game: replays play back, levels import
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => {
  e.preventDefault();
  const f = e.dataTransfer?.files?.[0];
  if (f)
    f.text().then((txt) => {
      try {
        const obj = JSON.parse(txt) as {
          components?: unknown;
          data?: { components?: unknown };
          b?: unknown;
        };
        if (Array.isArray(obj.components) || Array.isArray(obj.data?.components)) {
          // a LEVEL file: it joins the menu as its own level
          importLevelFile(txt, f.name);
        } else if (Array.isArray(obj.b)) {
          loadReplay(obj as ReplayFile);
        } else {
          ui.showDebugMessage("editor", "UNRECOGNIZED FILE", "", 1400);
        }
      } catch {
        ui.showDebugMessage("editor", "BAD FILE", "", 1400);
      }
    });
});
// A startup playtest can itself contain a transition. Wait for both owners
// to release the scene, then revalidate only the most recent MENU request.
let queuedDebugLevel: string | null = null;
function applyQueuedDebugLevel(): void {
  if (gameFlow.isLoading || !queuedDebugLevel || startupFailed) return;
  const id = queuedDebugLevel;
  queuedDebugLevel = null;
  ui.onLevelSelect(id);
}

/** The level picker lists greybox copies before their data is downloaded: picking or editing one
 * downloads it first, then repeats the request. (An edited one too: its original has to be there to go back to.) */
function downloadGreyboxThen(id: string, then: () => void): boolean {
  if (!isGreyboxLevel(id) || isBuiltin(id)) return false;
  void downloadGreyboxLevel(id).then(() => { ui.refreshLevels(); then(); },
    error => console.error(`Could not download the greybox level ${id}.`, error));
  return true;
}

ui.onLevelSelect = (id) => {
  if (downloadGreyboxThen(id, () => ui.onLevelSelect(id))) return;
  if (!findLevel(id)) return;
  if (gameFlow.isLoading) {
    queuedDebugLevel = id;
    return;
  }
  guardGameplayFromMenu();
  // The M-menu is an explicit developer action in production too. Let the
  // transition owner serialize loading, including clicks from paused/title UI.
  void gameFlow.transition(async () => {
    if (!switchLevel(id, false, !shellBypass, null, () => {
      paused = false;
      pendingCompletion = null;
      if (bonusSession) {
        player.lives = bonusSession.parentState.lives;
        player.fruit = bonusSession.parentState.fruit;
      } else player.bankFlyingFruit();
      restoreCommittedRunRewards();
      // Title-screen testing must not create a save or replace an active slot.
      if (!campaign.active) campaign.startEphemeral();
    })) return;
    await prepareActivePresentationAssets();
    gameFlow.hide();
  });
};
ui.onToggleRunModes = () => {
  if (!shellBypass) {
    ui.showDebugMessage("debug-control",
      "CAMPAIGN RUN MODES",
      level.allowsCrystal ? "secure the crystal at the level end to unlock time trial and combo" : "finish this level to unlock time trial and combo",
      1800,
    );
    return;
  }
  runModesOn = !runModesOn;
  localStorage.setItem("solProtoRunModes", runModesOn ? "on" : "off");
  applyRunModes();
  ui.showDebugMessage("debug-control",
    runModesOn ? "TIME TRIAL + COMBO ON" : "TIME TRIAL + COMBO OFF",
    runModesOn ? "the stopwatch and the orb are back" : "plain platforming",
    1400,
  );
};
ui.onToggleEndlessDeaths = () => {
  if (!shellBypass) {
    ui.showDebugMessage("debug-control", "PLAY MODE", "choose Modern or Classic from the Island Map", 1800);
    return;
  }
  // The click expresses a choice against the rule currently shown. Capture it
  // before replay cancellation restores the user's pre-replay preference.
  const desiredEndlessDeaths = !endlessDeathsOn;
  const leavingParkReplay = replayer.active && !!level.shopifyPark;
  if (replayer.active) {
    replayer.end();
    restoreReplayRunRule();
    ui.setReplayBadge(false);
  }
  endlessDeathsOn = desiredEndlessDeaths;
  saveGamePlayMode(endlessDeathsOn ? 'modern' : 'classic');
  applyEndlessDeaths();
  // A ruleset switch starts a fresh standard run so lives, deaths, score and
  // checkpoint snapshots cannot straddle two incompatible economies.
  // Older takes can also own different park colliders. Rebuild them on
  // cancellation just as we do when the replay runs to completion.
  if (leavingParkReplay) switchLevel(current.id);
  else {
    player.respawn(level, true);
    ui.setHUD(currentHudState(), 0);
    recorder.start(current.id, endlessDeathsOn, level.setPieces.visited);
  }
  ui.showDebugMessage("debug-control",
    endlessDeathsOn ? "ENDLESS DEATHS" : "CLASSIC LIVES",
    endlessDeathsOn
      ? "life rewards remove deaths · 100 wumpa earns a life"
      : "100 wumpa earns a life · game over returns",
    2200,
  );
};
player.onComboBank = (amount, labels) => {
  ui.comboBank(amount, labels);
};
player.onComboBail = (labels, points, multiplier) => {
  ui.comboBail(labels, points, multiplier);
};
// Access overrides are independent of earned campaign progress.
ui.setUnlockAllLevels(campaign.debugUnlockAll);
ui.onToggleUnlockAllLevels = () => {
  const enabled = !campaign.debugUnlockAll;
  const persisted = campaign.setDebugUnlockAll(enabled);
  ui.setUnlockAllLevels(enabled);
  if (worldMapController?.active && !campaign.levelUnlocked(worldMapController.destinationKey))
    worldMapController.activate(level, campaign.recommendedMapLevelKey());
  syncCampaignPortalProgress();
  gameFlow.refreshCampaignAvailability();
  ui.showDebugMessage("debug-control", enabled ? "ALL LEVELS UNLOCKED" : "NORMAL LEVEL UNLOCKS",
    persisted ? "Saved progress and collectibles unchanged" : "For this session · preference could not be saved", 2200);
};
// Debug cheat: clicking the HUD face banks an extra life.
ui.onLifeCheat = () => {
  if (!shellBypass || player.endlessDeaths) return;
  player.lives++;
  sfx.play("lifeGet", 0.8);
};
ui.refreshLevels(current.id); // adoption/first-run pull may have grown the list
window.addEventListener("keydown", (e) => {
  // typing in a panel field (editor coordinates, tuner values) must not
  // switch levels or fire capture hotkeys
  const t = e.target as HTMLElement | null;
  if (
    t &&
    (t.tagName === "INPUT" ||
      t.tagName === "TEXTAREA" ||
      t.tagName === "SELECT")
  )
    return;
  if (gameFlow.blocksGameplay || bonusSession) return;
  if (
    current.id !== "warproom" &&
    !level.isCampaignMap &&
    gameFlow.developerChromeVisible &&
    (!editor.active || !!editor.inspectingPlaytest) &&
    (e.code === "KeyK" || e.code === "KeyL")
  ) {
    // Visible-debug warp works in normal gameplay as well as playtest URLs.
    // Skip up and down the course by checkpoint so a section
    // halfway in doesn't cost a full run to reach. It is asked for here and
    // carried out by the next fixed step (Player.step), so a take records it
    // on that step and plays it back there.
    if (e.code === "KeyL") input.warpForwardPressed = true;
    else input.warpBackPressed = true;
  }
  if (!shellBypass) return;
  if (!editor.active) {
    // Preserve playtest-only direct level selection and capture shortcuts.
    const digit = /^Digit([1-9])$/.exec(e.code);
    if (digit) {
      const row = debugLevelMenu(levelList()).find(entry =>
        !entry.parentId && entry.number === Number(digit[1]));
      if (row) switchLevel(row.id);
    }
  }
  if (e.code === "F8") saveReplay(); // playtest capture: input take -> .json
  if (e.code === "F9") toggleVideo(); // playtest capture: canvas -> .webm
});

player.onDeath = () => {
  const view=camera.getWorldDirection(new THREE.Vector3());
  const run=level.boulder?.course?.beginCameraRun(player.fatalChaseBoulder,camera.position,view)??player.beginLensRun(camera.position,view);
  if(run){player.holdDeathPresentation(run.watchSeconds);crackedDisplay.begin(run,camera);return;}
  if(!player.holdingBossDeath)ui.deathFade(true,player.deathPresentationDelay);
};
// Off a downhill road and out of reach of it: the picture goes while he is still rolling.
player.onRoadLost = () => ui.deathFade(true, 0);
// Gameplay event hooks remain available for authored presentation. Do not
// attach generic checkpoint, collectible or trick-instruction title popups.
player.onFinish = () => {
  const finish = () => { pendingCompletion = { kind: bonusSession ? "bonus" : "normal" }; };
  // (the friend beside you says goodbye first)
  if (coach && !replayer.active) coach.leave(finish); else finish();
};
player.onBonusDeath = () => returnFromBonus(false);
player.onRespawn = () => {
  parkRiderPose?.reset();
  crackedDisplay.reset();if(level.boulder?.course||level.boss)crackedDisplay.prepare();
  if (!bonusSession && (isCampaignLevel(current.id) || !!level.bonusPlatformDiagnostics))
    player.bonusCrates = currentRunBonusBoxes;
  ui.resetHudTransients(player.fruitCollectionRevision, input.inventoryHeld);
  ui.setHUD(currentHudState(), 0);
  ui.hideMessage();
  ui.showDeathScreen(false);
  ui.hideTTResults();
  ui.deathFade(false); // world's back in place behind the black — reveal it
};

if(level.boulder?.course||level.boss)crackedDisplay.prepare();

// ---- time trial: ranked times per level, kept in this browser --------------
function recordTT(
  levelId: string,
  time: number,
): { list: number[]; rank: number } {
  let all: Record<string, number[]> = {};
  try {
    all =
      (JSON.parse(localStorage.getItem("solProtoTTtimes") ?? "{}") as Record<
        string,
        number[]
      >) ?? {};
  } catch {
    all = {};
  }
  if (typeof all !== "object" || Array.isArray(all)) all = {};
  const stored = all[levelId];
  const list = Array.isArray(stored) ? stored.filter((value) => Number.isFinite(value) && value >= 0) : [];
  list.push(time);
  list.sort((a, b) => a - b);
  all[levelId] = list.slice(0, 8);
  try {
    localStorage.setItem("solProtoTTtimes", JSON.stringify(all));
  } catch {
    // Results still complete when private browsing/quota blocks persistence.
  }
  return { list: all[levelId], rank: all[levelId].indexOf(time) };
}

player.onTTStart = () => {
  ui.setTimeTrial(true);
};
player.onTTEnd = () => ui.setTimeTrial(false);

// ---- combo run: green orb -> one combo to the green gem at the gate --------
player.onComboRunStart = () => {
  ui.setRunRows(true);
  ui.comboHalo("on");
};
player.onComboRunFail = () => {
  ui.comboHalo("dissipate");
};
player.onComboRunWin = () => {
  ui.comboHalo("dissipate");
  ui.setRunRows(false);
};
player.onComboRunEnd = () => {
  ui.comboHalo("off");
  ui.setRunRows(false);
};
player.onTTFinish = (time) => {
  pendingCompletion = { kind: "time-trial", time };
};
player.onGameOver = () => {
  crackedDisplay.reset();
  campaign.resetInventory();
  player.lives = DEFAULT_CAMPAIGN_LIVES;
  player.fruit = 0;
  ui.showDeathScreen(false);
  gameFlow.showGameOver(currentCampaignName());
};

// Shopify's rail sparks, struck from his board wherever it grinds.
// (Declared ahead of the camera's own state: tools lift that block out whole to run the camera alone.)
const grindSparks = new GrindSparks();
scene.add(grindSparks.mesh);
// The dust, the skid marks and the gravel of a ride down a road (src/downhill/effects.ts), made with the first road.
let downhillEffects: DownhillEffects | null = null;
const downhillSound = new DownhillSound();

// The shot of a road ridden downhill at speed (src/downhill/camera.ts), on the levels that have one.
const downhillCamera = new DownhillCamera();

// --- Crash-style corridor camera -------------------------------------------
// Hard-locked to the course axis: it only translates, never yaws, so screen
// left/right always equal world left/right. Crash 2 framing: close and low,
// narrow lens, the player reads big against the corridor. Traveling BACK
// toward the camera (riding or grinding) eases it up and away and swings the
// look-at behind you, so the nitros you're backing into stay on screen.
// Idle-reference calibration (Crash 3 Toad Village clip): camera pitched
// ~18° down so crate TOPS read, hero's feet near the bottom of frame,
// hero ~30% of frame height.
// Position, orientation and lens have independent TUNING controls. Special
// shots add fixed offsets from the shipped framing; they never derive pitch
// from the live height/distance controls.
const camTarget = new THREE.Vector3();
const cameraLaneTarget = new THREE.Vector3();
const cameraViewForward = new THREE.Vector3();
const cameraLaneOrigin = new THREE.Vector3();
const cameraLaneHeading = new CourseCameraHeading();
// Canonical, un-peeked view direction. Gameplay/replays consume this while
// the visible camera may carry a small presentation-only right-stick offset.
const camControlDir = new THREE.Vector3(0, 0, -1);
const cameraLook = new CameraLookOffset();
let camAnchorY = 0; // the rig's vertical anchor: the ground under the skater, eased
let camRoll = 0; // eased dutch roll tracking the grind balance needle (radians)
const aimSmooth = new THREE.Vector3(); // aim built from the current eye + explicit orientation
let camBack = 0; // 0 = facing down-course, eases to 1 while travelling at the camera
let sideF = 0; // eases to 1 on side-scroll stretches for lateral tracking
let boulderF = 0; // eases to 1 on boulder-chase levels: tipped-down framing
let camSpeedFovBoost = 0; // additive high-speed skate lens push, eased in/out
const prevPlayerPos = new THREE.Vector3();
const cameraLaneCursor = newLaneCursor();
let cameraRenderSnapVersion = -1;
// The rig's "down-course" forward. Fixed at -Z normally; on levels with a
// drawn CAMERA LANE it eases along the lane's local tangent, turning the
// whole rig through winding corridors (Crash 3 camera rails).
const camF = new THREE.Vector3(0, 0, -1);
// The camera BoneMan plays under in the Shopify skate park: parks, competitions, every level under the
// tuner's chase camera, and the skate surfaces of the course levels.
const parkChaseCamera = new ParkChaseCamera();

const cameraViewFraming = new CameraViewFraming();
const launchCamera = new LaunchCamera();
const cameraFallHold = new CameraFallHold();
const cameraJumpAnchor = new CameraJumpAnchor();
const anchoredViewSubject = new THREE.Vector3();
let usingJumpAnchor = false;
const carlisleSceneryCamera = new CarlisleSceneryCamera();
const bossCamera = new ColossusCamera();
const cameraHeroFraming = new CameraHeroFraming();
const loopCameraFraming = new LoopCameraFraming();
const cameraOverlayHeroFraming = new CameraHeroFraming();
const boulderChaseCamera=new BoulderChaseCamera();
// A chase course may lend stretches to the course's own cameras. The swing
// between the two rigs is the last picture layer but one; the rumble is the last.
const cameraHandOver=new CameraHandOver();
const cameraQuake=new CameraQuake();
const CHASE_HAND_OVER_SECONDS=1.5;
let chaseFilms=false;
let roadFilms=false;
let chaseFilmsLevel:Level|null=null;
let cameraRigChanged=false;
const periodicSightline=new CameraSightline();
let cameraVerticalLoopOffset=0;
function updateCamera(dt: number): void {
  // The normal fall hold freezes every death. Allow the encounter to
  // finish its reaction shot. A lens impact has its own fixed camera.
  if (!player.holdingBossDeath &&
    cameraFallHold.shouldHold(player, level.killY, () => player.cameraLandingAhead(level), () => player.cameraCanRecoverFall(level))) return;
  const relocated = cameraRenderSnapVersion !== player.renderSnapVersion;
  const course = level.boulder?.course, films = !!course && !course.courseFilms(course.project(player.renderPosition));
  const onRoad = !!player.downhill && player.downhill.road === level.downhillRoad && !player.downhill.cutting;
  cameraRigChanged = chaseFilmsLevel === level && (films !== chaseFilms || onRoad !== roadFilms);
  if (cameraRigChanged && !relocated) cameraHandOver.begin(course ? CHASE_HAND_OVER_SECONDS : .45);
  roadFilms = onRoad;
  chaseFilms = films; chaseFilmsLevel = level;
  const framingSnap = relocated || cameraRigChanged;
  cameraQuake.restore(camera);
  cameraHandOver.restore(camera);
  periodicSightline.restore(camera);
  carlisleSceneryCamera.restore(camera);
  launchCamera.restore(camera);
  bossCamera.restore(camera);
  parkChaseCamera.restoreOverlay(camera);
  loopCameraFraming.restore(camera);
  cameraViewFraming.restore(camera);
  const wrapY=player.verticalLoopOffset-cameraVerticalLoopOffset;
  cameraVerticalLoopOffset=player.verticalLoopOffset;
  if(wrapY){
    if(level.verticalLoop?.twist){
      const yaw=verticalLoopYaw(level.verticalLoop,wrapY),matrix=verticalLoopTransform(level.verticalLoop,wrapY,cameraLoopMatrix);
      const rotation=cameraLoopRotation.setFromAxisAngle(THREE.Object3D.DEFAULT_UP,yaw);
      for(const point of [camera.position,camTarget,aimSmooth,prevPlayerPos])point.applyMatrix4(matrix);
      for(const direction of [camF,camControlDir,cameraViewForward])direction.applyQuaternion(rotation);
      camera.quaternion.premultiply(rotation);cameraLaneHeading.rotateWorldY(yaw);
      launchCamera.transformWorld(matrix,rotation,yaw);cameraLaneCursor.s=-1;
    }else{
      camera.position.y+=wrapY;camTarget.y+=wrapY;aimSmooth.y+=wrapY;
      prevPlayerPos.y+=wrapY;launchCamera.shiftY(wrapY);
    }
    camAnchorY+=wrapY;
  }
  usingJumpAnchor = false;
  updateBaseCamera(dt);
  const rider = player.renderPosition;
  const viewMatch = level.hudMode === 'bonus' ? BONUS_PRESENTATION_VIEW :
    cameraViewAt(level.cameraPresentationViews, rider.x, rider.y, rider.z) ??
    cameraViewAt(level.cameraViews, rider.x, rider.y, rider.z);
  // A side loop under a view of the course's own (a side view) keeps that view, held on the loop: the
  // close loop camera would turn the course on its head, and a view that followed him would swing it
  // round with him. Under the chase camera a side loop is framed like any other loop.
  const ringHold = viewMatch && level.hudMode !== 'bonus' ? player.sideLoopSubject : null;
  const subject = ringHold ?? rider;
  const zoneDirection = level.zoneAt(subject.x, subject.z)?.dir;
  const viewTravel = !viewMatch ? null : zoneDirection === 'E' || zoneDirection === 'W'
    ? {x:1,z:0} : level.laneDirAt(subject.x, subject.y, subject.z) ??
      (level.hudMode === 'bonus' ? {x:1,z:0} : null);
  const viewSubject = usingJumpAnchor && !ringHold ? anchoredViewSubject.copy(subject).setY(cameraJumpAnchor.height) : subject;
  cameraViewFraming.apply(camera, viewMatch, viewSubject, framingSnap,
    level.hudMode === 'bonus' ? {
      groundY: player.waterDeathSurface ?? (cameraFallHold.followingDrop ? subject.y :
        player.groundBelowY !== null && player.groundBelowY > level.killY ? player.groundBelowY : null),
      grounded: player.grounded || player.waterDeathSurface !== null, dt,
    } : undefined,
    level.hudMode === 'bonus' ? undefined : {travel:viewTravel,distance:Math.hypot(TUNING.camDist,TUNING.camHeight-1.3),dt});
  // The chase rig has its own heading; authored view volumes still own the
  // canonical input direction, independently from this presentation layer.
  if ((level.skatepark || TUNING.chaseCam > 0.5) && !level.boulder && level.cameraViews.length) {
    const forward = cameraViewDirection(level.cameraViews, subject.x, subject.y, subject.z, camControlDir);
    camControlDir.set(forward.x, 0, forward.z);
  }
  loopCameraFraming.apply(camera, player.authoredSkateCamera || ringHold || roadFilms ? null : player.loopPresentationFrame, subject, cameraRigFraming(level.cameraRig ?? TUNING), dt, framingSnap||player.authoredSkateCamera,ringHold ? null : player.loopFallPresentation);
  if(!player.authoredSkateCamera&&level.cameraAirLift===1&&player.vertAir&&loopCameraFraming.active)cameraOverlayHeroFraming.apply(camera,player.cameraPoseBounds,dt,framingSnap);
  else cameraOverlayHeroFraming.reset();
  // The skate surfaces a course level marks for a skate camera (a bowl, a waterslide's vert, Carlisle's
  // rocks) are filmed by the park camera in place of the course camera, which keeps the stick's frame
  // there. Where the park camera films the whole level already, it has them in hand.
  const parkOverlay = player.authoredSkateCamera && !((level.skatepark || TUNING.chaseCam > 0.5) && !level.boulder);
  if (parkOverlay || parkChaseCamera.overlayActive)
    parkChaseCamera.overlay(camera, parkOverlay, dt, subject, player, level, input, frameStats.alpha);
  // (the stick keeps the side-on course frame published above: a stage that tilts in the lens never turns it)
  bossCamera.apply(camera,level.boss,subject,dt,framingSnap);
  // Bonus framing already holds the ground and tracks tall arcs. Keep side
  // shots parallel to the play plane, including authored side-view volumes:
  // a course that asks for more of this camera (trampolineCamera) has them
  // lifted over him about that line, never turned off it.
  const launch = level.hudMode==='bonus' || (level.verticalLoop&&!level.verticalLoop.launchCamera)
    ? null : player.launchCameraPresentation ?? level.boss?.launchCamera ?? null;
  const sideZone = zoneDirection==='E' || zoneDirection==='W';
  const sideShot = !!viewMatch && viewMatch.weight>.5 && cameraSideWeight(viewMatch.view,viewTravel)>.5;
  const sideLaunch = sideZone || (!!launch && sideShot);
  launchCamera.apply(camera,subject,launch,dt,framingSnap,input.lookX,sideLaunch,level.trampolineCamera,level.boss?.launchFraming);
  // The chase already includes scenery in its pitch and distance solve.
  carlisleSceneryCamera.apply(camera,level.hudMode==='bonus'||parkChaseCamera.ready ? null : level.carlisleScenery,
    subject,dt,framingSnap,zoneDirection==='E'||zoneDirection==='W');
  periodicSightline.apply(camera,level.verticalLoop?player.cameraPoseBounds:null,level,dt,framingSnap);
  if(course || level.downhillRoad?.data.freeSkate)cameraHandOver.apply(camera,rider,dt,relocated);
  else cameraHandOver.cancel();
  if(course || level.minefields)cameraQuake.apply(camera,level.takeCameraQuake(),camera.position.distanceTo(rider),dt,relocated);
}

const CAMERA_UP = new THREE.Vector3(0, 1, 0);
function updateBaseCamera(dt: number): void {
  const subject = player.renderPosition;
  if ((current.id === "warproom" || level.isCampaignMap) && worldMapController?.active) {
    worldMapController.frameCamera(camera, dt);
    if(!editorViewActive)mapIslandLighting?.update(worldMapController.destinationKey,dt);
    camControlDir
      .set(
        worldMapController.moving ? player.renderPosition.x - camera.position.x : 0,
        0,
        worldMapController.moving ? player.renderPosition.z - camera.position.z : -1,
      )
      .normalize();
    cameraLook.reset();
    camSpeedFovBoost = 0;
    prevPlayerPos.copy(subject);
    return;
  }
  const snapped = cameraRenderSnapVersion !== player.renderSnapVersion || cameraRigChanged;
  if (snapped) {
    cameraRenderSnapVersion = player.renderSnapVersion;
    prevPlayerPos.copy(subject);
    cameraLaneCursor.s = -1;
    cameraLook.reset();
  }
  // A kite route frames its own reveals, flights and set pieces by distance along the course.
  const kiteShot = level.kiteRoute?.shot(player.kiteRouteDistance, level.cameraRig ?? TUNING, level.cameraAirLift ?? TUNING.camAirLift, dt, snapped) ?? null;
  const cameraValues = kiteShot ?? level.cameraRig ?? TUNING;
  // One handed to him on the way carries him over the rest of the course: while it has him the shot looks down its path,
  // and no lane or travel zone of what lies below him turns it.
  const kitePath = level.kiteRoute?.handed && player.kiteRouteDistance >= 0 ? level.kiteRoute : null;
  if(level.boulder?.course&&chaseFilms){
    boulderChaseCamera.update(camera,level.boulder.course,subject,player.cameraSkateSpeed,dt,snapped,player.cameraPoseBounds,
      level.zoneAt(subject.x,subject.z)?.line===true);
    camControlDir.copy(boulderChaseCamera.control);prevPlayerPos.copy(subject);return;
  }
  if (roadFilms && level.downhillRoad) {
    downhillCamera.update(camera, level.downhillRoad, player.downhill, { at: subject, speed: player.cameraSkateSpeed,
      grounded: player.grounded, rail: player.state === 'grind', down: player.bailTimeLeft > 0, bounds: player.cameraPoseBounds,
      traffic: level.roadTraffic?.rules ?? null, crates: level.crates, shortcuts: level.fallRecoveryDrop !== undefined },
      dt, snapped, ray => level.raycastGround(ray));
    // A launch over a crest can rise while the road ahead pitches down.
    // Fit the pose without tilting the stick frame or moving the landing.
    if ((level.downhillRoad.data.freeSkate || level.downhillRoad.data.frameLaunches) && player.bailTimeLeft <= 0) {
      cameraHeroFraming.apply(camera, player.cameraPoseBounds, dt, snapped);
      camera.getWorldDirection(downhillCamera.aim).multiplyScalar(10).add(camera.position);
    }
    cameraLook.step(input.lookX, input.lookY, dt);
    cameraLook.apply(camera, downhillCamera.aim);
    camControlDir.copy(downhillCamera.control);
    camSpeedFovBoost = 0;
    prevPlayerPos.copy(subject);
    return;
  }
  if (oceanOverview && current.id === "beachfront") {
    // Frozen Unity d300 seaward golden-camera coordinates.
    camera.fov = 50;
    camera.position.set(-19.7656, 18, -258.4284);
    camera.up.set(0, 1, 0);
    camera.lookAt(0.4741, 1, -314.9205);
    camControlDir
      .set(
        0.4741 - camera.position.x,
        0,
        -314.9205 - camera.position.z,
      )
      .normalize();
    cameraLook.reset();
    camera.updateProjectionMatrix();
    camSpeedFovBoost = 0;
    prevPlayerPos.copy(subject);
    return;
  }
  if (oceanReview && current.id === "beachfront") {
    // Exact authoritative Unity gameplay-spawn capture framing, used by the
    // parity URL. The normal menu level keeps the live course-spine camera.
    camera.fov = 43;
    camera.position.set(1.415, 5.5, 13.852);
    camera.up.set(0, 1, 0);
    camera.lookAt(4.065, 0, 2.148);
    camControlDir
      .set(4.065 - camera.position.x, 0, 2.148 - camera.position.z)
      .normalize();
    cameraLook.reset();
    camera.updateProjectionMatrix();
    camSpeedFovBoost = 0;
    prevPlayerPos.copy(subject);
    return;
  }
  // ONE rig, always facing down -Z. When the path right-angles into an
  // X-running stretch, the same camera sees it side-on — no yaw, just a
  // slightly wider, higher frame with less forward lead.
  // CHASE CAM ignores zones — the rig yaws behind the player instead.
  const chaseOn = (level.skatepark || TUNING.chaseCam > 0.5) && !level.boulder;
  if (chaseOn) {
    // The park camera, parks, competitions and the tuner's chase camera alike: Shopify's chase arm on
    // the flat, its orbit when the right stick looks round, and his own wall frame on banks and vert
    // air. The stick reads against its heading.
    camSpeedFovBoost = 0;
    parkChaseCamera.update(camera, dt, subject, player, level, input, frameStats.alpha);
    camControlDir.copy(parkChaseCamera.heading);
    prevPlayerPos.copy(subject);
    return;
  }
  if (parkChaseCamera.ready && !parkChaseCamera.overlayActive) parkChaseCamera.reset();
  // side framing only on E/W stretches — a run-at-camera ('N') zone keeps the
  // normal corridor shot: the fixed lens IS the chase framing there
  const znHere = kitePath ? null : level.zoneAt(subject.x, subject.z);
  const inTurn =
    znHere !== null && (znHere.dir === "E" || znHere.dir === "W");
  sideF += ((inTurn ? 1 : 0) - sideF) * (snapped ? 1 : Math.min(1, 3.5 * dt));

  // Boulder-chase framing is a proper cinematographic shot, not just a further
  // dolly-back. The skater runs TOWARD camera, so "ahead" is the foreground the
  // wide lens crushes flat. The rig: a LONG telephoto lens (27deg) shot from a
  // LOW, FAR-back camera tilted UP the corridor — dollying back while zooming in
  // (the long lens compensates so the hero keeps its size) compresses depth hard
  // so the runway lays out flat and reads, and the low tilted-up angle keeps the
  // chasing boulder up-course pinned to the top of frame. The
  // look point aims well down-course (+Z, where you're heading) which floats the
  // hero HIGH up the screen, well off centre, with all the lead room below him
  // for the crates/gaps rushing up.
  const corridorChase = !!level.boulder && !level.boulder.course;
  boulderF +=
    ((corridorChase ? 1 : 0) - boulderF) *
    (snapped ? 1 : Math.min(1, 3 * dt));
  const cameraSkateSpeed = player.cameraSkateSpeed;
  const speedFovGoal = speedSkateFovTarget(
    cameraSkateSpeed,
    cameraSkateSpeed > 0 && !corridorChase,
    TUNING.cruiseSpeed,
    TUNING.maxSpeed,
    TUNING.camSpeedFovBoost,
  );
  camSpeedFovBoost = stepSpeedSkateFov(
    camSpeedFovBoost,
    speedFovGoal,
    dt,
    snapped,
  );
  const authoredFov = THREE.MathUtils.lerp(cameraValues.camFov, TUNING.camFov, sideF);
  const targetFov = THREE.MathUtils.lerp(
    authoredFov + camSpeedFovBoost,
    BOULDER_FOV + TUNING.camFov - 49,
    boulderF,
  );
  if (Math.abs(camera.fov - targetFov) > 0.005) {
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
  }
  if (level.vortex) {
    const aim = level.vortex.frameCamera(camera, subject, dt, snapped);
    camControlDir.set(0, 0, -1);
    cameraLook.step(input.lookX, input.lookY, dt);
    cameraLook.apply(camera, aim);
    prevPlayerPos.copy(subject);
    return;
  }

  // Course cameras retain their authored lane; the skate rig returned above.
  // Actual lower-road contact releases the old branch preference. Yaw keeps
  // its normal easing; airborne crossings retain their original lane.
  if (cameraFallHold.landedFromDrop || kitePath) cameraLaneCursor.s = -1;
  const twistingAir=player.twistingSpaceAir;
  const lf = twistingAir&&!snapped ? camF : kitePath ? kitePath.heading(player.kiteRouteDistance)
    : level.cameraDirAt(subject.x, subject.y, subject.z, cameraLaneCursor);
  const turnK = snapped ? 1 : Math.min(1, 3.5 * dt);
  camF.x += ((lf ? lf.x : 0) - camF.x) * turnK;
  camF.z += ((lf ? lf.z : -1) - camF.z) * turnK;
  camF.y = 0;
  if (camF.lengthSq() < 1e-4) camF.set(lf ? lf.x : 0, 0, lf ? lf.z : -1); // 180° pinch guard
  camF.normalize();

  const vAlong =
    dt > 0
      ? ((subject.x - prevPlayerPos.x) * camF.x +
          (subject.z - prevPlayerPos.z) * camF.z) /
        dt
      : 0;
  prevPlayerPos.copy(subject);
  const movingBack =
    vAlong < -2.5 || (player.grounded && player.speed < -1.5);
  camBack +=
    ((movingBack ? 1 : 0) - camBack) *
    (snapped ? 1 : Math.min(1, 3 * dt));
  const back = camBack * (1 - sideF) * (1 - boulderF); // corridor thing only

  const framing = cameraRigFraming(cameraValues, sideF, back, boulderF, false, TUNING);
  // CRASH RIG VERTICAL: the camera's height anchors to the GROUND under the
  // skater, not the skater — a jump rises THROUGH the frame
  // instead of yanking the whole rig skyward and pulling the
  // landing spot out of shot. FRAME-AWARE: how far a jump may rise before
  // the rig starts lifting scales with the lens — a telephoto zoom-in has a
  // tiny frame, so the rig gives sooner and an ollie never rockets across
  // the whole screen. The anchor eases along slopes/steps, follows the
  // player above the course, and big verts stay framed. Void falls hold the
  // complete shot in updateCamera before any of these layers can move it.
  // The boulder shot keeps its authored full-follow.
  const frameHalf = Math.tan((camera.fov * Math.PI) / 360) * Math.max(0.5, Math.abs(cameraValues.camDist));
  const maxRise = THREE.MathUtils.clamp(frameHalf * 1.5, 1.5, 7);
  // No floor below = this fall ends in the void: the rig HOLDS its height
  // instead of chasing the body down (and clipping through the level floor).
  // A rising jump over the gap can still lift it via the maxRise term.
  const waterDeath=player.waterDeathSurface;
  // Water jumps retain the swimming follow height instead of anchoring to the seabed.
  const swimmingView = player.swimming || player.waterJumping;
  const railFollow = player.state === 'grind';
  // A caught rail is support, even over open water. Retaining the airborne
  // apex anchor here loses the rider once the spring camera eases back down.
  const floorY = waterDeath??(railFollow ? subject.y : player.kiteFloorY ?? player.groundBelowY);
  const anchorGoal =
    waterDeath??(swimmingView || cameraFallHold.followingDrop ? subject.y :
    floorY !== null
      ? Math.max(floorY, subject.y - maxRise)
      : Math.max(camAnchorY, subject.y - maxRise));
  // While a wall-kick chain holds the rig in full follow the anchor is not on
  // screen (the shot rides the rider), so it tracks its goal at once. When the
  // ride is handed back the anchor is already under the rider and nothing moves.
  const kickFollow = (player.wallPlantCameraLift ?? 0) > 0.98;
  camAnchorY +=
    (anchorGoal - camAnchorY) *
    (snapped || railFollow || kickFollow || cameraFallHold.followingDrop ? 1 : Math.min(1, 4.5 * dt));
  // camAirLift: how much the rig rides UP with airborne height. 1 = classic
  // full-follow (the camera rises with the jump, so airs read small and snappy
  // on screen); 0 = pure ground anchor (the skater does all the on-screen
  // rising — same physics, but every air reads much bigger and floatier).
  // High-air courses may opt into full vertical framing without changing
  // global tuning, camera yaw, or the player's camera-relative input frame.
  const springFollow = player.launchCameraPresentation !== null || launchCamera.diagnostics.weight > 0;
  // A wall-kick chain climbs far past what the ground anchor frames; the rig rides up with it.
  const airLift = swimmingView||waterDeath!==null||springFollow ? 1 : Math.max(kiteShot?.follow ?? level.cameraAirLift ?? TUNING.camAirLift, boulderF, sideF, player.wallPlantCameraLift ?? 0);
  // Full-follow centres the visible posed rider, not just the feet that own
  // collision. The readonly pose offset is zero on ordinary upright support.
  const poseYOffset = level.cameraAirLift === 1 ? (player.cameraPoseYOffset ?? 0) : 0;
  const followY = waterDeath??(inTurn && floorY === null ? Math.max(camAnchorY, subject.y) : subject.y);
  usingJumpAnchor = !!level.cameraRig?.holdJumpHeight;
  const effY = usingJumpAnchor ? cameraJumpAnchor.step(player, airLift, dt, snapped) :
    THREE.MathUtils.lerp(camAnchorY, followY, airLift) + poseYOffset;
  // Course controls keep the local tangent. The authored look-ahead affects
  // only the shot, bringing the upcoming bend into narrow screens as well.
  const laneTarget = !twistingAir && level.cameraLookAhead && lf && !znHere
    ? kitePath ? kitePath.pointAt(player.kiteRouteDistance + level.cameraLookAhead, cameraLaneTarget)
      : level.cameraLanePointAhead(cameraLaneCursor, level.cameraLookAhead, cameraLaneTarget)
    : null;
  const laneOrigin = !laneTarget ? null : kitePath ? kitePath.pointAt(player.kiteRouteDistance, cameraLaneOrigin)
    : level.cameraLanePointAhead(cameraLaneCursor, 0, cameraLaneOrigin);
  if(!twistingAir||snapped)cameraViewForward.copy(cameraLaneHeading.step(laneOrigin, laneTarget, camF, dt, snapped));
  if (kiteShot?.look) cameraViewForward.applyAxisAngle(CAMERA_UP, -THREE.MathUtils.degToRad(kiteShot.look));
  camTarget.set(
    subject.x - cameraViewForward.x * framing.distance,
    effY + framing.height,
    subject.z - cameraViewForward.z * framing.distance,
  );

  // Snap after respawn teleports; damp otherwise.
  if (snapped || camera.position.distanceTo(camTarget) > 30) {
    camera.position.copy(camTarget);
    camAnchorY = anchorGoal;
  } else {
    // CRASH RIG TRANSLATION: HARD along the travel axis — down-course
    // normally, the turned axis through side-scroll zones, the chase heading
    // in chase mode — and GENTLE across it, so strafes pan the view instead
    // of sliding the world sideways.
    const perpX = -camF.z;
    const perpZ = camF.x;
    const dx = camTarget.x - camera.position.x;
    const dz = camTarget.z - camera.position.z;
    const along = dx * camF.x + dz * camF.z;
    const lat = dx * perpX + dz * perpZ;
    const kAlong = 1 - Math.exp(-9 * dt);
    const kLat =
      1 -
      Math.exp(-THREE.MathUtils.lerp(3.2, 9, Math.max(sideF, boulderF)) * dt);
    // full air-lift also restores the classic stiffer vertical chase — a soft
    // y-spring on a followed jump reads as extra float
    const kY = 1 - Math.exp(-THREE.MathUtils.lerp(6, 9, airLift) * dt);
    camera.position.x += camF.x * along * kAlong + perpX * lat * kLat;
    camera.position.z += camF.z * along * kAlong + perpZ * lat * kLat;
    // An authored full-follow course tracks the already-interpolated subject
    // without a second Y delay, on ramps as well as in the air. The shared
    // side-scrolls use this too so the close shot cannot lag behind a jump.
    // Other default and partial-follow courses retain their existing damping.
    // Follow interpolated launch/rail support and recoverable deep drops without a second vertical spring.
    if (usingJumpAnchor || level.cameraAirLift === 1 || inTurn || springFollow || railFollow || cameraFallHold.followingDrop) camera.position.y = camTarget.y;
    else camera.position.y += (camTarget.y - camera.position.y) * kY;
  }

  // Build explicit pitch from the damped eye. A lane look-ahead adjusts only
  // presentation yaw; airborne height never pitches the shot with the road.
  if (laneTarget) {
    fitCameraRigHorizontal(camera.position, cameraViewForward, framing.pitch,
      camera.fov, camera.aspect, subject, player.cameraPoseBounds);
  }
  setCameraRigAim(aimSmooth, camera.position, cameraViewForward, framing.pitch);

  // Publish the unchanged local course frame. Lane anticipation and manual
  // peeking are presentation-only and must not steer gameplay or replay yaw.
  if (laneTarget||twistingAir) camControlDir.copy(camF);
  else camControlDir.subVectors(aimSmooth, camera.position);
  camControlDir.y = 0;
  if (camControlDir.lengthSq() > 1e-6) camControlDir.normalize();
  else camControlDir.copy(camF);
  // The skate rig owns a banked surface-up vector. A course shot must rebuild
  // its horizon too, including the first frame after a debug level switch.
  camera.up.set(0, 1, 0);
  camera.lookAt(aimSmooth);
  // A vert transfer can point the body back toward the close lens even after
  // its visible centre is followed. Fit only the presentation pitch when that
  // pose would clip; retain the canonical heading published above. Loop contact
  // and its release already own a complete surface-relative camera frame.
  // Deep-drop courses also fit through touchdown while the view eases onto
  // the new branch. Framing only the air can crop the feet during that turn.
  const dropCourse = level.fallRecoveryDrop !== undefined;
  if ((level.cameraAirLift === 1 || cameraFallHold.followingDrop || dropCourse) && !loopCameraFraming.active && !player.loopPresentationFrame &&
      (player.state === 'air' || player.alignPose > .05 || dropCourse)) {
    cameraHeroFraming.apply(camera, player.cameraPoseBounds, dt, snapped);
    camera.getWorldDirection(aimSmooth).add(camera.position);
  } else cameraHeroFraming.reset();
  cameraLook.step(input.lookX, input.lookY, dt);
  cameraLook.apply(camera, aimSmooth);

  // GRIND BALANCE ROLLS THE SHOT. The needle is a horizontal lean, so the
  // horizon leans with it: a rail you are losing shows up in the frame itself
  // and not only in the meter, and catching it rights the world back up. Only
  // the horizontal meters do this — a manual's needle is nose-to-tail, and a
  // roll would say nothing about it. Applied AFTER lookAt, which rewrites the
  // orientation from scratch each frame, so the roll is about the view axis and
  // never accumulates.
  const knock = level.kiteSetPieces?.shake ?? level.toonPark?.wrecks?.shake ?? 0;
  if (knock > 0) {
    const k = knock * knock * .16, t = player.runTime * 41;
    camera.position.x += Math.sin(t) * k; camera.position.y += Math.sin(t * 1.31 + 1) * k;
  }
  const meter = player.balanceMeter;
  const rollGoal =
    meter && meter.mode === "grind"
      ? -meter.bal * THREE.MathUtils.degToRad(TUNING.camBalanceRoll)
      : 0;
  // eased in and out, so stepping onto and off a rail is a lean rather than a snap
  camRoll += (rollGoal - camRoll) * (snapped ? 1 : 1 - Math.exp(-7 * dt));
  if (Math.abs(camRoll) > 1e-4) camera.rotateZ(camRoll);
}

camera.position
  .copy(player.renderPosition)
  .addScaledVector(new THREE.Vector3(0, 0, 1), TUNING.camDist);
camera.position.y += TUNING.camHeight;

// The park camera on a touch screen (Shopify Phone Lens), and a mouse drag over the game looking round
// him, as on Shopify's page: either button, from the game itself, while the park camera films and
// play is live. Touch looks through its own surface (src/touch.ts); the editor keeps the canvas.
parkChaseCamera.touchScreen = TOUCH_PRESENTATION;
{
  const canvas = renderer.domElement;
  let dragging = false, lastX = 0, lastY = 0;
  const lookable = (): boolean => !paused && !gameFlow.blocksGameplay && !editor.active && !editorViewActive &&
    (((level.skatepark || TUNING.chaseCam > 0.5) && !level.boulder) || parkChaseCamera.overlayActive);
  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || (event.button !== 0 && event.button !== 2) || !lookable()) return;
    dragging = true; lastX = event.clientX; lastY = event.clientY;
    parkChaseCamera.setPointerDrag(true);
  });
  window.addEventListener("pointermove", (event) => {
    if (!dragging || event.pointerType !== "mouse") return;
    if (lookable()) parkChaseCamera.pointer(event.clientX - lastX, event.clientY - lastY);
    lastX = event.clientX; lastY = event.clientY;
  });
  window.addEventListener("pointerup", (event) => { if (event.pointerType === "mouse" && event.buttons === 0) { dragging = false; parkChaseCamera.setPointerDrag(false); } });
  window.addEventListener("blur", () => { dragging = false; parkChaseCamera.setPointerDrag(false); });
  canvas.addEventListener("contextmenu", (event) => { if (lookable()) event.preventDefault(); });
}

// --- fixed-step loop --------------------------------------------------------
const clock = new THREE.Clock();
const GAMEPLAY_RENDER_HZ = 60;
const renderFrameLimiter = new PresentationFrameLimiter(GAMEPLAY_RENDER_HZ);
const graphicsRecovery = new GraphicsRecovery(renderer.domElement, () => {
  recordPresentationStage('graphics-lost');
  sfx.stopLoops();suspendStormSquall();
  releaseLostGraphicsResources([scene,level,player]);
  level.water?.resetGraphicsContext();
  // Release the post graph's owners as well as the driver's lost storage.
  // The next rendered frame recreates it with the same saved settings.
  coastPost?.dispose();coastPost=null;
  cloudPathPass.release();
  desertHeat.release();
  flameHeat.release();
}, () => {
  recordPresentationStage('graphics-restored');
  titleScreen?.invalidate();
  installSceneryShadowPass(renderer, () => level);
  acc=0;resetRenderFrameLimiter();input.consumeEdges(true);
  player.snapRenderInterpolation();
  renderer.shadowMap.needsUpdate=true;
  gameFlow.requestGameplayFrame();
});

function resetRenderFrameLimiter(): void {
  renderFrameLimiter.reset();
  clock.getDelta(); // discard time spent changing/reallocating render targets
}

// A background tab has no playable wall-clock time. Do not return with six
// catch-up simulation ticks, stale button edges or an interpolated old pose.
document.addEventListener('visibilitychange', () => {
  acc = 0;
  resetRenderFrameLimiter();
  input.consumeEdges(true);
  player.snapRenderInterpolation();
  if (document.hidden) {sfx.stopLoops();suspendStormSquall();}
  else {
    input.armMenuReleaseGuard();
    gameFlow.requestGameplayFrame();
  }
});

function allowRenderFrame(nowMs: number): boolean {
  return renderFrameLimiter.allow(
    nowMs,
    renderQualitySettings.fixed60 && !LITE_RENDER,
  );
}

// Continuous audio follows movement; foot attacks follow the rendered soles.
function updateAudio(): void {
  const rain=(level.atmosphere?.rain?.intensity??0)*level.rainShare;
  sfx.setLoop('rooftop-rain','rooftopRain',rain>.01,.3*rain);
  // (a slide across the road has its own voice: the tail's scrape stays out of it)
  const roadSlide = downhillSound.update(player, level.downhillRoad);
  player.updateMovementAudio(parkRiderPose?.brakeScraping === true && !roadSlide);
  sfx.setLoop("uber", "uberMusic", player.invincible, 0.65, 1);
  // Boulder rumble: the grind loop pitched way down, louder as it closes in.
  const bo = level.boulder;
  const bDist = bo?.course ? Math.abs(bo.course.playerProgress-bo.course.progress) : bo ? Math.abs(bo.st.mesh.position.z - player.pos.z) : 999;
  sfx.setLoop(
    "boulder",
    "grindLoop",
    !!bo && bo.active,
    Math.max(0.12, Math.min(0.85, 1.05 - bDist / 55)),
    0.3,
  );

  player.updateFootstepAudio();
}

function currentHudState(): HudState {
  const comboPreview = player.comboHudPreview;
  return {
    competitionFinishing: competition?.phase === 'finishing',
    scoreChallengeActive: !!level.skateCollectathon,
    parkGoal: level.skateCollectathon ? `${level.skateCollectathon.collected}/${level.skateCollectathon.tokens.length} ${level.skateCollectathon.exitReady ? 'EXIT OPEN' : level.skateCollectathon.noun}` : undefined,
    points: player.points,
    comboPoints: player.comboPoints,
    comboMult: player.comboMult,
    comboHasTrick: player.comboHasTrick,
    tricks: sourceComboLabelLine(player.comboLabels),
    comboActionRevision: player.comboActionRevision,
    comboPreview,
    specialMeter: player.specialMeter,
    specialReady: player.specialReady,
    fruit: player.fruit,
    fruitCollectionRevision: player.fruitCollectionRevision,
    lives: Math.max(0, player.lives),
    characterHeadStyle: player.characterHeadStyle,
    deaths: player.totalDeaths,
    endlessDeaths: player.endlessDeaths,
    cratesBroken:
      player.cratesBroken + (level.runMode ? 0 : player.bonusCrates),
    cratesTotal: level.totalCrates,
    // L2 shows this run's carried rewards, not the banked map collection.
    // Keep the start-of-run snapshot: committing results must not erase the
    // pickup from this run's presentation before its exit/retry boundary.
    hasCrystal: level.allowsCrystal && player.hasCrystal && !runStartRewards.crystal,
    hasGem: player.gemEarned && !runStartRewards.boxGem,
    hasComboGem: player.comboGemEarned && !runStartRewards.comboGem,
    colouredGem: level.colouredGemPickups.find(gem=>gem.collectedThisRun)?.colour,
    inventoryHeld: input.inventoryHeld,
    bonusMode: level.hudMode === "bonus",
  };
}

let paused = false;

const renderTimingHistory: number[] = [];
let renderTimingFrame = -1;
let renderTimingSnap = -1;
function writeRenderDiagnostics(): void {
  if (!renderDiagnosticsProbe) return;
  if (renderTimingSnap !== frameStats.snapVersion) { renderTimingHistory.length = 0; renderTimingSnap = frameStats.snapVersion; }
  if (renderTimingFrame !== frameStats.frame && !gameFlow.blocksGameplay) {
    renderTimingHistory.push(frameStats.rawDt * 1000);
    renderTimingFrame = frameStats.frame;
  }
  if (renderTimingHistory.length > 240) renderTimingHistory.shift();
  const sortedTiming = [...renderTimingHistory].sort((a, b) => a - b);
  renderer.getDrawingBufferSize(renderDiagnosticsSize);
  renderDiagnosticsProbe.textContent = JSON.stringify({
    levelId: current.id,
    bonusPlatform: level.bonusPlatformDiagnostics,
    settings: renderQualitySettings.snapshot(),
    active: fixedResolutionActive(),
    sizes: renderQualitySizes,
    drawingBuffer: {
      width: renderDiagnosticsSize.x,
      height: renderDiagnosticsSize.y,
    },
    presentation: coastPost?.resolution ?? null,
    ocean: level.water?.stats ?? null,
    jungle: level.jungleAssetDiagnostics,
    sceneDraw: { ...renderer.info.render },
    frameTiming: {
      gameplay: !gameFlow.blocksGameplay,
      samples: sortedTiming.length,
      averageMs: renderTimingHistory.reduce((a, b) => a + b, 0) / Math.max(1, sortedTiming.length),
      medianMs: sortedTiming[Math.floor(sortedTiming.length * 0.5)],
      p95Ms: sortedTiming[Math.floor(sortedTiming.length * 0.95)],
    },
    islandFoam: level.shoreFoamDiagnostics,
    hud: ui.gameHudDiagnostics,
    assets: {
      activeSky,
      cachedSkies: [...skyCache.keys()],
      pendingSkies: [...skyPending.keys()],
      bonusParallax: null,
    },
    rendererMemory: {
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      programs: renderer.info.programs?.length ?? 0,
    },
    gameplayPost: {
      resident: coastPost !== null,
      suspended: coastPost?.suspended ?? false,
      createCount: coastPostCreateCount,
      suspendCount: coastPostSuspendCount,
      resumeCount: coastPostResumeCount,
    },
    gameFlowVortex: gameFlowVortex.diagnostics,
    gameFlowSurface: gameFlow.gameFlowSurfaceDiagnostics,
    interfaceSurface: gameInterface.diagnostics,
    frameLimiter: renderFrameLimiter.stats,
    renderedFrames: frameStats.frame,
  });
}

/** Decoded model pictures freed after upload, for the stability report (megabytes, to stay small). */
function releasedImagesBreadcrumb():Record<string,number> {
  const {released,releasedBytes,kept,redecoded}=decodedImageDiagnostics();
  return {released,mb:Math.round(releasedBytes/1e6),kept,redecoded};
}
function recordPresentationStage(stage:string):void {
  stabilityReport.record(stage,{
    level:current.id,loading:gameFlow.loadingPhase,competition:competition?.phase??null,
    viewport:[window.innerWidth,window.innerHeight,window.devicePixelRatio],
    render:[renderer.domElement.width,renderer.domElement.height],
    resources:{...renderer.info.memory},font:rooAtlasDiagnostics(),decoder:sceneryDecoderDiagnostics(renderer),
    images:releasedImagesBreadcrumb(),
  });
}
let reportedPresentationStage='';
function frame(nowMs: number): void {
  if (startupFailed) { loadingVortex.release(); return; }
  requestAnimationFrame(frame);
  if (document.hidden || graphicsRecovery.lost || renderer.getContext().isContextLost()) {stormSquall.stop();return;}
  try {
    advanceFrame(nowMs);
  } catch (error) {
    // Loss can invalidate a shader program between two GL calls, before the
    // browser delivers webglcontextlost. Three r166 then throws while reading
    // its now-null shader log. The frame's finally blocks restore its pose and
    // renderer state; ordinary application/shader errors still surface.
    if (!renderer.getContext().isContextLost()) {
      failStartup();
      throw error;
    }
  }
}

function advanceFrame(nowMs: number): void {
  const reportStage=`${current.id}:${gameFlow.loadingPhase??gameFlow.currentScreen??competition?.phase??'play'}`;
  if(reportStage!==reportedPresentationStage){reportedPresentationStage=reportStage;recordPresentationStage(reportStage);}
  if(graphicsRecovery.lost)return;
  if (!allowRenderFrame(nowMs)) return;
  syncCoach();
  renderer.info.reset();
  const rawDt = clock.getDelta();
  const dt = launchReview ? (launchReview.rate === 0 ? launchReview.advance : Math.min(rawDt, .1)*launchReview.rate) : Math.min(rawDt, 0.1);
  const replayAvailable = (current.id === 'beachfront' || lastStormLevel === level) && !!level.startWarpPosition &&
    !stormCutscene && !stormCutsceneOpening && !characterLab && !animationStudio && !editor.active && !paused &&
    !gameFlow.blocksGameplay && !loadingVortex.active && !bonusArrival &&
    player.state !== 'dead' && player.state !== 'gameover' && player.state !== 'finished';
  if (!replayAvailable) stormReplayHint?.update(0, null, player.pos, false);
  if (loadedEditor?.inspectingPlaytest && (loadingVortex.active || stormCutscene || stormCutsceneOpening || characterLab || animationStudio))
    loadedEditor.updateInspector(false);
  // The worker owns loading pixels even while this thread parses assets or
  // warms the destination. Avoid rendering a second hidden vortex/CRT graph.
  if (loadingVortex.active && gameFlow.loadingPhase !== 'reveal') {
    input.update(); input.consumeEdges(true);
    acc = 0; sfx.stopLoops(); suspendStormSquall();
    return;
  }
  if(launchReview)launchReview.advance=0;
  if (stormCutsceneOpening) {
    // Keep the fight and run timer stopped while the sequencer loads.
    input.update();
    input.consumeEdges(true);
    acc = 0;
    return;
  }
  if (stormCutscene) {
    input.update();
    stormCutscene.update();
    input.consumeEdges(true);
    acc = 0;
    sky.position.copy(camera.position);
    skyMist.position.copy(camera.position);
    updateSeaHorizon();
    if (stormCutscene) renderGameplayScene(dt, true, false);
    return;
  }
  // Animation Studio owns only presentation. Its chosen clip speed advances
  // this preview clock without advancing movement, collisions, replay, or AI.
  if (animationStudio) {
    animationStudio.frame(dt);
    studyInk?.draw(camera);
    ui.setGameHudComposited(false);
    renderPrimaryScene(dt);
    return;
  }
  // Character Lab owns the camera and persistent rest silhouette; the sim
  // stands down so slider edits never race gameplay or animation state.
  if (characterLab) {
    characterLab.frame();
    ui.setGameHudComposited(false);
    renderPrimaryScene(dt);
    return;
  }
  input.update();
  if (replayAvailable) {
    stormReplayHint ??= new StormReplayHint(replayStormDialogue);
    if (stormReplayHint.update(dt, level.startWarpPosition, player.pos, input.grindPressed)) {
      input.consumeEdges(true);
      replayStormDialogue();
      return;
    }
  }
  gameFlow.update(nowMs);
  if (input.liveEditPressed && (playtestRequested || gameFlow.developerChromeVisible) && canInspectInPlay()) showInspector();
  if (loadedEditor?.inspectingPlaytest) {
    loadedEditor.updateInspector(!gameFlow.blocksGameplay && gameFlow.developerChromeVisible);
    loadedEditor.update();
  }
  if (!level.boss || editor.active) bossUI.render(level.boss, true, 0);
  // (a take plays back without him: it already holds whatever he pressed)
  const hideHints = gameFlow.blocksGameplay || editor.active || replayer.active;
  coach?.frame(dt, paused, hideHints);
  if (bossHints && (hideHints || paused)) bossHints.frame(0, true);
  if (gameFlow.blocksGameplay || editor.active || paused) ui.setEnemyLab();
  if (soundTraceEnabled && !gameFlow.blocksGameplay && !editor.active && !paused) {
    soundTraceHud ??= createSoundTraceHud();
    soundTraceHud.update(player);
  } else if (soundTraceHud) {
    soundTraceHud.dispose();
    soundTraceHud = undefined;
  }
  competitionUI.setInputBlocked(gameFlow.blocksGameplay||editor.active);
  competitionUI.render(competition, competitionPresentationSuppressed());
  competitionUI.updateInput();

  // Controller-only players fire no keydown/pointer gesture, so the audio
  // context would stay suspended until they touched the keyboard. Nudge it from
  // the poll whenever there's any input (a cheap no-op once it's running).
  if (
    input.moveX ||
    input.moveY ||
    input.jumpHeld ||
    input.grindHeld ||
    input.spinHeld ||
    input.grabHeld
  )
    sfx.unlock();

  // Only isolated authoring sessions own the frame. Every live editor
  // view uses the game's regular input edges and fixed simulation steps.
  if (editor.active && !editor.inspectingPlaytest) {
    editor.update();
    level.updateCityVisibility(camera.position);
    input.consumeEdges(true);
    acc = 0;
    // (straight from a ride down a hill road into the editor, of that level or of another: its wind and its dust stay behind)
    if (downhillSound.playing) sfx.stopLoops();
    downhillSound.stop(); downhillEffects?.clear();
    sky.position.copy(camera.position);
    skyMist.position.copy(camera.position);
    updateSeaHorizon();
    ui.setGameHudComposited(false);
    renderPrimaryScene(dt);
    return;
  }

  // Options / P owns the game-native pause stack. The menu controller also
  // routes this edge back out of its nested Options screen.
  if (input.pausePressed) {
    const handled = gameFlow.handlePauseToggle();
    if (!handled && !gameFlow.blocksGameplay) {
      if ((current.id === "warproom" || level.isCampaignMap)) openWorldMapSection("options");
      else {
        paused = true;
        player.collapseRenderInterpolation();
        ui.hideMessage();
        gameFlow.showPause({
          levelName: currentCampaignName(),
          inWarpRoom: false,
          competition: competition !== null,
        });
      }
    }
    input.pausePressed = false;
  }

  if (gameFlow.blocksGameplay) {
    if (level.boss) bossUI.render(level.boss, true, 0);
    input.consumeEdges(true);
    acc = 0;
    sfx.stopLoops();suspendStormSquall();
    if (bonusDeparture && !gameFlow.loadingPhase) { renderBonusDeparture(dt); return; }
    const vortexContext = gameFlow.vortexContext;
    if (vortexContext) {
      ui.setGameHudComposited(false);
      renderVortexWithGameFlow(dt, nowMs, vortexContext);
      writeRenderDiagnostics();
      return;
    }
    gameFlowVortex.deactivate();
    // Covered destination work owns its explicit warm-up draws. A results/map
    // screen can already exist here before its uploads have been prepared;
    // rendering it from RAF defeats the loading gate and causes first-use stalls.
    if(gameFlow.loadingPhase&&gameFlow.loadingPhase!=="reveal")return;
    if (resultsPresentation && gameFlow.currentScreen === "results") {
      resultsPresentation.update(dt);
      frameResults(resultsPresentation);
      sky.position.copy(camera.position);
      skyMist.position.copy(camera.position);
      updateSeaHorizon();
      level.water?.update(dt, camera);
      updateSunShadow(player.pos.x, player.pos.y - 1, player.pos.z);
      renderGameplayWithGameFlow(dt);
      writeRenderDiagnostics();
      return;
    }
    if ((current.id === "warproom" || level.isCampaignMap) && gameFlow.liveMapBackground) {
      // Keep water, plants, shore wetness and hub effects alive under map
      // utilities. Navigation/player simulation remains blocked above, and
      // the menu keeps reusing its cached pre-CRT texture until its ink changes.
      gameFlow.consumeGameplayFrameRequest();
      level.updateCampaignMapPresentation(dt);
      updateWaterPresentation(dt);
      puffs.update(dt, camera);
      renderGameplayWithGameFlow(dt);
      writeRenderDiagnostics();
      return;
    }
    if(gameFlow.loadingPhase==='reveal'&&!gameFlow.currentScreen){
      // Start the idle/world presentation under the fade, retaining the input
      // lock and untouched gameplay/run clocks until the transition completes.
      renderWarpArrival(dt);
      return;
    }
    // Pause/menu worlds are intentionally frozen outside the map-utility case above.
    // Render one fresh frame on entry
    // (and after a fade swaps worlds), then let the browser hold that canvas.
    // This also avoids a WebGL -> Canvas2D pause-thumbnail copy every RAF.
    if (gameFlow.consumeGameplayFrameRequest()) {
      if (gameFlow.revealingDestination && !gameFlow.currentScreen)
        renderGameplayScene(0, true, level.hudMode !== "hub");
      else renderGameplayWithGameFlow(dt);
      gameFlow.captureGameplay(renderer.domElement);
    }
    return;
  }
  gameFlow.setPreCrtComposited(false);
  gameFlowVortex.deactivate();
  paused = false;

  if (competition && !competition.simulating) {
    competition.stepPresentation(dt);
    competitionUI.render(competition);
    if ((competition.phase as string) !== "running") {
      input.consumeEdges(true); acc = 0; sfx.stopLoops();suspendStormSquall();
      if (competition.phase === "countdown") updateCamera(dt);
      else frameCompetitionOverview();
      sky.position.copy(camera.position); skyMist.position.copy(camera.position);
      updateSunShadow(0, 0, -35);
      // Keep the avatar/score in the same pass too: otherwise their fallback
      // DOM ink would sit above the competition card and bypass CRT.
      renderGameplayScene(dt, true, true);
      return;
    }
  }

  // Tell the player where the AUTHORED camera is aiming (XZ) — the small
  // presentation-only peek must never rotate simulation controls or replays.
  if (camControlDir.lengthSq() > 1e-6) {
    // SNAP TO THE REPLAY'S YAW GRID. camDir is sampled here, on the render
    // clock, but it is consumed by the SIM — the lip stall picks its balance
    // stick axis from it, and in chase-cam mode the whole travel frame is
    // derived from it — so it has to ride in the take like any other input.
    // Quantising it here, before the sim ever reads it, is what makes the
    // number recorded and the number consumed the same by construction (the
    // same trick input.ts plays on the analog axes). 1e-4 rad is 0.006deg.
    const yaw = camYawOf(camControlDir);
    player.camDir.set(Math.sin(yaw), 0, Math.cos(yaw));
  }

  settleParkArrival();
  // (nothing is stepped over the hole where a Shopify park's ground will be)
  // (a boss may hold the simulation's clock for an instant: the blow that tells)
  // (and the coach may slow it down round a button that is hard to hit)
  acc = level.parkPending ? 0 : acc + (level.boss ? level.boss.scaleTime(dt) : coach && !replayer.active ? coach.scaleTime(dt) : dt);
  let simSteps = 0;
  // Tiny epsilon prevents an exact half+half tick from being stranded one RAF
  // by binary floating-point error (the visible symptom is another repeated
  // pose followed by a catch-up step).
  while (acc + 1e-10 >= CONST.fixedStep) {
    if (pendingStartPoses) {
      if (replayer.active) for (const seconds of pendingStartPoses) player.prepareStartPresentation(level, seconds);
      pendingStartPoses = null;
    }
    // Drawing since the last step recomputed the rider's world matrices from
    // the drawn pose; the step must find them as the last step left them.
    player.beginFixedStep();
    launchReview?.beforeStep?.();
    const gameplayStep = competition?.phase !== 'finishing';
    // Placed in a park, he reads his stick against his own heading (or the authored view he stands in)
    // until the park camera has drawn him there, as Shopify's page sets it at a placement: not against
    // the view from before. A take records it like any other camera yaw.
    if (level.parkCamera && !parkChaseCamera.ready) {
      const placedView = cameraViewDirection(level.cameraViews, player.pos.x, player.pos.y, player.pos.z, player.skateCameraHeading);
      if (placedView.x * placedView.x + placedView.z * placedView.z > 1e-8) {
        const yaw = camYawOf(placedView);
        player.camDir.set(Math.sin(yaw), 0, Math.cos(yaw));
      }
    }
    // Playback: overwrite the live input with the recorded frame; when the
    // take runs out, reset to a clean level so the next live take is valid.
    if (gameplayStep && replayer.active && !replayer.feed(input, player.camDir)) {
      ui.setReplayBadge(false);
      ui.showDebugMessage("replay", "REPLAY DONE", "", 1200);
      restoreReplayRunRule();
      switchLevel(current.id);
      break;
    }
    if (competition && input.restartPressed) {
      input.restartPressed = false;
      handleCompetitionAction("retry");
      break;
    }
    if (
      !shellBypass &&
      input.restartPressed &&
      (bonusSession !== null || (current.id === "warproom" || level.isCampaignMap) || isCampaignLevel(current.id))
    ) {
      input.restartPressed = false;
      restartCurrentRun();
      break;
    }
    // Snapshot the controls before movement can remap them. The HUD-dependent
    // competition finish neither consumes playback nor extends the recording.
    const recording = gameplayStep && !replayer.active;
    if(recording && requestedEnemy){
      if(current.id==='enemy-lab')input.enemyLabRole=ui.selectEnemyLesson(requestedEnemy);
      requestedEnemy=null;
    }
    if (practice && recording && (practice.pending || input.restartPressed)) {
      if (practice.level === level && !editor.active && !competition && !level.runMode &&
          (input.restartPressed || !recorder.frames)) input.practiceStart = practice.stop;
      practice.pending = false;
    }
    if (recording) { coach?.lend(input); recorder.record(input, player.camDir); }
    // The board's wall kick as the Shopify park draws it, wherever its rules hold (takes from before wallPlantBody.ts).
    player.shopifyBoardWallPlant = parkRiderPose !== null && level.boardRules;
    if ((current.id === "warproom" || level.isCampaignMap) && worldMapController?.active)
      worldMapController.step(CONST.fixedStep, input);
    else {
      parkChaseCamera.beforeStep(player);
      const deadBefore = player.state === "dead" || !!player.downhill?.fall.lost;
      const held = player.holdingBossDeath;
      player.step(CONST.fixedStep, input, level);
      if (held && !player.holdingBossDeath && player.state === 'dead') ui.deathFade(true, 0);
      if (recording && player.bailFeedback) recorder.recordBail(player.bailFeedback);
      parkChaseCamera.afterStep(player);
      if (player.warpedThisStep)
        ui.showDebugMessage("checkpoint-skip", player.warpedThisStep > 0 ? "WARP →" : "← WARP", "", 700);
      // A warp out of a death brings him back without a respawn: its crack on the lens and its fade go too.
      if (player.warpedThisStep && deadBefore) { crackedDisplay.reset(); ui.deathFade(false); }
    }
    level.update(CONST.fixedStep);
    level.shopifyPark?.hedgeEffects?.step(CONST.fixedStep, player);
    player.flushLevelCrateRewards(level);
    competition?.trackActivity(CONST.fixedStep, player.competitionPerformingTrick);
    // Zero holds through all air/tricks/combos. A safe grounded end starts
    // the dismount; judging waits for its presentation and the HUD cash-in.
    if (competition?.stepRun(CONST.fixedStep, player.points,
        player.competitionComboActive, player.competitionReadyToStop)) {
      player.beginCompetitionFinish(level);
      ui.deathFade(false);
      player.collapseRenderInterpolation();
      sfx.stopLoops();suspendStormSquall();
    }
    flushPendingCompletion();
    checkCampaignEntrances();
    // Player.step authors the fixed pose. Only now is the simulation tick
    // complete and safe to publish to rendering.
    player.commitRenderStep(level);
    if (recording) coach?.step(CONST.fixedStep, player, input);
    input.consumeEdges(); // one press = one step
    acc = Math.max(0, acc - CONST.fixedStep);
    simSteps++;
    frameStats.totalFixedSteps++;
    if (gameFlow.blocksGameplay || (competition && !competition.simulating)) break;
  }
  competitionUI.render(competition);

  // Read the same fixed-step damage and poses the camera is about to show.
  if (level.boss) bossUI.render(level.boss, gameFlow.blocksGameplay, dt);
  if (!bonusSession && campaign.active)
    campaign.updateInventory(player.lives, player.fruit);

  const renderAlpha = THREE.MathUtils.clamp(acc / CONST.fixedStep, 0, 1);
  try {
    player.applyRenderInterpolation(renderAlpha);
    level.discardedBoards.applyRenderInterpolation(renderAlpha);
    level.applyCartonRenderInterpolation(renderAlpha);
    level.roadTraffic?.draw(renderAlpha);

    frameStats.frame++;
    frameStats.rawDt = rawDt;
    frameStats.dt = dt;
    frameStats.simSteps = simSteps;
    frameStats.accumulator = acc;
    frameStats.alpha = renderAlpha;
    frameStats.replayFrame = replayer.frame;
    frameStats.snapVersion = player.renderSnapVersion;
    frameStats.simX = player.pos.x;
    frameStats.simY = player.pos.y;
    frameStats.simZ = player.pos.z;
    frameStats.renderX = player.renderPosition.x;
    frameStats.renderY = player.renderPosition.y;
    frameStats.renderZ = player.renderPosition.z;
    frameStats.speed = player.speed;
    frameStats.vVel = player.vVel;
    frameStats.state = player.state;
    frameStats.grounded = player.grounded;
    frameStats.bailTime = player.bailTimeLeft;
    frameStats.bailRecovery = player.bailRecoveryK;
    frameStats.specialMeter = player.specialMeter;
    frameStats.specialReady = player.specialReady;
    frameStats.specialName = player.activeSpecialName;
    frameStats.specialSequence = player.specialSequence;

    // Hold the last shot through a lens impact. A boss reaction or a
    // visible water death can keep directing the shot until the fade.
    launchReview?.restoreCamera?.();
    // The encounter's world is drawn between its last two fixed steps, like the rider. Its sparks
    // are sized against the target the world is drawn into, not the CRT output that scales it up.
    level.boss?.setViewport(fixedResolutionActive() ? renderQualitySizes.inputHeight : renderer.domElement.height);
    level.boss?.present(renderAlpha);
    const advanceCamera = () => {
      if (!level.boulder?.course?.cameraRun && (player.holdingBossDeath || player.waterDeathSurface !== null ||
        (player.state !== "dead" && player.state !== "gameover"))) updateCamera(dt);
      else bossCamera.hold(camera, level.boss, dt, player.lensNearLimit);
    };
    if (loadedEditor?.inspectingPlaytest) loadedEditor.advancePlayerCamera(advanceCamera);
    else advanceCamera();
    launchReview?.afterCamera?.();
    if(crackedDisplay.frame(camera))ui.deathFade(true,0);
    // A flicked body on the lens goes with the shot as it is drawn, knock and all (its steps placed it a frame earlier).
    player.holdLensRunToShot(camera, renderAlpha);
    player.presentPitExit(camera, renderAlpha);
  // Puffs integrate on the RENDER clock, not the fixed step: they are pure
  // decoration with no gameplay authority, and they must billboard against the
  // camera basis that was settled a line ago or they lag the shot by a frame.
  puffStudio?.frame(dt); // spawns from the live preset before the system ticks
  puffs.update(dt, camera);
  level.greenEco?.update(dt, camera); // the level's green eco vents ('greenecovent' decor), same render clock
  swirlStudio?.frame(dt); // parks the preview disc down the lens
  swirls.update(dt, camera);
  fieldStudio?.frame(dt);
  fieldSwirls.update(dt, camera);
  waterStudio?.frame(dt);
  // coast water: the geometry is FIXED in world space — the camera only
  // drives visibility and the reflection viewing direction. The reflection
  // source is the ACTUAL level skybox, so hand it the active sky art (a
  // string compare per frame; reloads only when the sky really changes).
  updateWaterPresentation(dt);
  updateAudio();
  sky.position.copy(camera.position);
  skyMist.position.copy(camera.position);
  updateSeaHorizon();

  // The hub has no HUD by design; do not lay out, repaint, and upload its
  // full-screen Canvas2D mirror only to hide it with CSS.
  if (level.hudMode !== "hub") {
    ui.updateBalance(player.balanceMeter);
    ui.updateTTClock(player.ttTime, player.ttFreeze); // every frame: the trial clock is the whole show
    ui.updateBalanceBoost(player.balanceBoostT, 6);
    ui.setHUD(currentHudState(), dt);
  }
  if (competition?.stepFinish(dt, player.competitionDismounted,
      ui.competitionScoreSettled(competition.liveScore))) {
    commitCompetitionVictory();
    competitionUI.render(competition);
    player.collapseRenderInterpolation();
    sfx.stopLoops();suspendStormSquall();
  }
  // M-hidden developer chrome should be computationally hidden too. Building
  // these strings and replacing innerHTML every frame was pure background work.
  if (gameFlow.developerChromeVisible)
    ui.setStats({
      speed: player.speed,
      state: player.state,
      grounded: player.grounded,
      vVel: player.vVel,
      surface: player.surfaceName,
      controller: input.gamepadName,
      jump:
        `${player.lastJumpType} · hold ${player.xHoldT.toFixed(2)}s` +
        ` · skate ${player.skateChargeT.toFixed(2)}/${TUNING.skateHoldTime.toFixed(2)}` +
        (player.skateOn ? " ✓" : ""),
      bail:
        player.bailTimeLeft > 0
          ? `${player.bailTimeLeft.toFixed(2)}s · rise ${player.bailRecoveryK.toFixed(2)}`
          : "-",
      railDist: player.railCandidateDist,
      crates: `${player.cratesBroken}/${level.totalCrates}`,
      fruit: player.fruit,
      invincibility: player.uberTimer,
      time: player.runTime,
    });

  level.updateCityVisibility(camera.position,sideF>.08&&TUNING.chaseCam<=.5&&!level.skatepark);
  // Walk the shadow frustum onto the skater before drawing — it's small enough
  // to stay sharp, so it has to travel with them.
  updateSunShadow(
    player.renderPosition.x,
    player.renderPosition.y - 1,
    player.renderPosition.z,
  );

  // Unity Beachfront render contract: low-resolution mirrored capture first,
  // then opaque color+depth for refraction/intersection/caustics, then the
  // main water draw and coast-only post chain. In lite mode the ocean's
  // quality switch makes these hooks a cheap feature-disable path.
  coach?.place(camera, player, dt);
  if (bossHints && !hideHints && !paused) {
    const cue = level.boss?.cue ?? null;
    bossHints.show(cue);
    bossHints.frame(dt, !cue);
    bossHints.place(camera, hintSpot.set(1.3, 1.45, 0).add(player.renderPosition), 1, dt);
  }
  // Read the final physics step. Conversions, deaths and checkpoint jumps
  // must change the card on the very frame the player sees them.
  if (practice && (practice.level !== level || editor.active || replayer.active || level.runMode)) practice = undefined;
  ui.setEnemyLab((current.id === 'enemy-lab' || practice) && !gameFlow.blocksGameplay && !editor.active && !paused &&
    player.state !== 'dead' && player.state !== 'gameover' && player.state !== 'finished' ? level : undefined,
    player.pos.z, player.pos.x, player.boardCombat, practice?.focus, player.pos.y);
  renderGameplayScene(dt, true, level.hudMode !== "hub");
  // Fruit, icons and the HUD were composed together above.
    frameStats.cameraTargetX = camTarget.x;
    frameStats.cameraTargetY = camTarget.y;
    frameStats.cameraTargetZ = camTarget.z;
    frameStats.cameraX = camera.position.x;
    frameStats.cameraY = camera.position.y;
    frameStats.cameraZ = camera.position.z;
    frameStats.cameraFov = camera.fov;
    frameStats.cameraSpeedFovBoost = camSpeedFovBoost;
    frameStats.cameraLookYaw = cameraLook.yaw;
    frameStats.cameraLookPitch = cameraLook.pitch;
    if (frameProbe) frameProbe.textContent = JSON.stringify(frameStats);
    if (crtDiagnosticsProbe)
      crtDiagnosticsProbe.textContent = JSON.stringify(
        coastPost?.crt?.diagnostics ?? null,
      );
    writeRenderDiagnostics();
    if (lookDiagnosticsProbe)
      lookDiagnosticsProbe.textContent = JSON.stringify(
        coastPost?.lookDiagnostics ?? null,
      );
  } finally {
    // Render interpolation is presentation-only. Gameplay and the next fixed
    // tick must always see the exact current simulation-authored hierarchy.
    player.restoreRenderPose();
    level.discardedBoards.restoreRenderPose();
    level.restoreCartonRenderPose();
  }
}
requestAnimationFrame(frame);

// Smoke-test / console-poking hook.
(window as unknown as Record<string, unknown>).__game = {
  inputPrompts,
  oceanTuning,
  openWaterStudio: openWaterStudioTool,
  puffs,
  PUFF_PRESETS,
  swirls,
  fieldSwirls,
  getGameFlowVortexDiagnostics: () => gameFlowVortex.diagnostics,
  getTitleDiagnostics: () => titleScreen?.diagnostics ?? null,
  getGameFlowSurfaceDiagnostics: () => gameFlow.gameFlowSurfaceDiagnostics,
  getInterfaceSurfaceDiagnostics: () => gameInterface.diagnostics,
  getBossDiagnostics: () => level.boss?.diagnostics ?? null,
  bossCamera,
  bossUI,
  player,
  level,
  launchReview,
  getLaunchCameraDiagnostics: () => launchCamera.diagnostics,
  getParkCameraDiagnostics: () => parkChaseCamera.diagnostics,
  getCompetition: () => competition,
  getCoach: () => coach,
  competitionUI,
  competitionTuning: COMPETITION_TUNING,
  competitionRoster: COMPETITORS,
  competitionJudges: JUDGES,
  competitionAction: handleCompetitionAction,
  getLevel: () => level,
  grindSparks,
  get downhillEffects() { return downhillEffects; },
  downhillSound,
  input,
  TUNING,
  switchLevel,
  scene,
  camera,
  renderer,
  cloudPathPass,
  crtGuestSettings,
  crtGuestPanel,
  renderQualitySettings,
  renderQualityPanel,
  vertexLightingSettings,
  getVertexLightingDiagnostics: () => globalVertexLighting.diagnostics,
  shopifyToon,
  getShopifyToonDiagnostics: () => ({ active: shopifyToonActive(), ...shopifyToon.diagnostics }),
  skateboardSettings,
  skateboardPanel,
  spinRingSettings,
  spinPanel,
  getRenderQualitySizes: () => ({ ...renderQualitySizes }),
  getGraphicsRecoveryDiagnostics: () => graphicsRecovery.diagnostics,
  getDecodedImageDiagnostics: () => decodedImageDiagnostics(),
  getGraphicsResidencyDiagnostics: () => graphicsResidency?.diagnostics() ?? null,
  standsInForDecodedImage,
  getContextResourceRecoveryDiagnostics: contextResourceRecovery,
  getSkinBoundsKernelDiagnostics: skinBoundsKernelDiagnostics,
  getRenderFrameLimiterStats: () => renderFrameLimiter.stats,
  getRenderFrameStats: () => ({ ...renderer.info.render }),
  getCrtDiagnostics: () => coastPost?.crt?.diagnostics ?? null,
  getGameHudDiagnostics: () => ui.gameHudDiagnostics,
  mapSkateboardSettings,
  getMapPresentationDiagnostics: () => worldMapUI?.presentationDiagnostics,
  getSpinEffectDiagnostics: () => player.spinEffectDiagnostics,
  getRopeAnimationDiagnostics: () => player.ropeAnimationDiagnostics,
  getCharacterProportionDiagnostics: () => player.characterProportionDiagnostics,
  getCartoonGloveDiagnostics: () => player.cartoonGloveDiagnostics,
  getRiggedCartoonHandDiagnostics: () => player.riggedCartoonHandDiagnostics,
  getStretchableBoneDiagnostics: () => player.stretchableBoneDiagnostics,
  getMeshyTorsoDiagnostics: () => player.meshyTorsoDiagnostics,
  getMeshyHeadDiagnostics: () => player.meshyHeadDiagnostics,
  getCharacterHeadStyle: () => player.characterHeadStyle,
  setCharacterHeadStyle: (style: Parameters<typeof player.setCharacterHeadStyle>[0]) =>
    player.setCharacterHeadStyle(style),
  getMeshyShortsDiagnostics: () => player.meshyShortsDiagnostics,
  getProceduralFootwearDiagnostics: () => player.proceduralFootwearDiagnostics,
  getCharacterProportions: () => player.characterProportions,
  getActiveCharacterHeadProfile: () => player.activeCharacterHeadProfile,
  getCharacterHeadProfiles: () => player.characterHeadProfiles,
  setCharacterProportions: (patch: Parameters<typeof player.setCharacterProportions>[0]) =>
    player.setCharacterProportions(patch),
  resetCharacterProportions: () => player.resetCharacterProportions(),
  getCharacterTailVisibility: () => player.characterTailVisible,
  setCharacterTailVisible: (visible: boolean) => player.setCharacterTailVisible(visible),
  toggleCharacterTailVisibility: () => player.toggleCharacterTailVisibility(),
  getLookDiagnostics: () => coastPost?.lookDiagnostics ?? null,
  getStormDiagnostics: () => stormSquall.diagnostics,
  desertHeat,
  flameHeat,
  reviewSunShadowFocus:(p:readonly number[])=>{if(shellBypass)updateSunShadow(p[0],p[1],p[2]);},
  getIslandShoreFoamDiagnostics: () => level.shoreFoamDiagnostics,
  // playtest capture (also on F8/F9 + tuner buttons + drag-drop):
  exportReplay,
  saveReplay,
  loadReplay,
  toggleVideo,
  replayer,
  recorder,
  frameStats,
  // The real editor once opened; until then its closed stand-in.
  get editor() { return loadedEditor ?? editor; },
  openEditor, editorApi,
  ui, // debug: drive menu/sync controls from the console/harness
  campaign,
  gameFlow,
  enterBonusRound,
  crackedDisplay, sfx,
  captureBonusReviewFrame: () => { if(!shellBypass)return null; if(bonusDeparture&&!gameFlow.loadingPhase)renderBonusDeparture(0);else if(bonusArrival&&gameFlow.loadingPhase==='reveal')renderWarpArrival(0);else renderGameplayScene(0,true,true); return renderer.domElement.toDataURL('image/png'); },
  getWarpArrival: () => bonusArrival?{elapsed:bonusArrival.elapsed,reduced:bonusArrival.reduced,revealed:bonusArrival.revealed}:null,
  advanceBonusTravelReview: (dt:number) => { if(shellBypass&&bonusDeparture)bonusDeparture.elapsed+=Math.max(0,Math.min(.5,dt)); },
  setBonusTravelReviewRate: (rate:number) => { if(shellBypass)bonusTravelReviewRate=Math.max(0,Math.min(1,rate)); },
  getBonusDeparture: () => bonusDeparture ? { alignment:bonusAlignmentPose(bonusDeparture.elapsed,bonusDeparture.alignmentDistance,bonusDeparture.alignmentHeight,bonusDeparture.reducedMotion), kind:bonusDeparture.kind, receipt:bonusDeparture.receipt, elapsed: bonusDeparture.elapsed, ...bonusDeparturePose(bonusDeparture.elapsed, bonusDeparture.reducedMotion) } : null,
  returnFromBonus,
  showCampaignResults,
  showTimeTrialResults,
  getLoadingDiagnostics: () => ({ phase: gameFlow.loadingPhase, animation: loadingVortex.diagnostics, ...presentationAssets.diagnostics }),
  getFontDiagnostics: rooAtlasDiagnostics,
  getWorldMapDiagnostics: () => worldMapController?.diagnostics ?? null,
  getSceneryDecoderDiagnostics: () => sceneryDecoderDiagnostics(renderer),
  // debug: build/inspect the level list straight from the harness
  levelList,
  findLevel,
  saveUserLevel,
  deleteUserLevel,
  restoreBuiltin,
  getCurrentLevel: () => current,
  GLTFLoader, // debug: inspect model files from the console/harness
  openCharacterLab: openCharacterLabTool,
  openAnimationStudio: openAnimationStudioTool,
  openStormCutscene: (
    sequence: import('./stormDialogue/main').StormSequenceId = 'rusty-rails',
    compare = true,
    cameraMode: 'auto' | string = 'auto',
  ) => openStormDialogue(DEFAULT_STORM_TAKE, compare, sequence, cameraMode),
  getCutsceneDiagnostics: () => stormCutscene?.getDiagnostics() ?? null,
  setCutsceneCameraMode: (mode: 'auto' | string) => stormCutscene?.setCameraMode(mode),
  exportUnrealCutsceneManifest: () => stormCutscene?.exportUnrealManifest() ?? null,
  exportUnrealCutscenePython: () => stormCutscene?.exportUnrealPython() ?? null,
  characterAnimationRuntime,
};

// Foreground decoding owns startup.
updateCamera(1);
if(competitionOverview())frameCompetitionOverview();
level.updateSceneryView(camera);
// A direct Cup playtest/reload needs the same covered preparation as entry
// from the map. Never freeze a partially loaded park into the intro snapshot.
async function prepareStartupPresentation(): Promise<void> {
  await prepareLoadingVortexPresentation();
  // A title-first launch waits only for its ink and panorama. The live island
  // streams in afterwards. Game entry still waits for the complete level.
  await Promise.all(sceneryLoadsHeld() ? [menuAssetsReady]
    : [menuAssetsReady, level.prepareJungleAssets(), level.prepareSurfaceImages(),
      player.preparePresentationAssets(), worldMapController?.preparePresentation(),
      animationPreparation, level.mountedStart ? parkRiderPreparation : undefined]);
  await gameFlow.prepareMenuPresentation();
  await presentationAssets.waitUntilSettled();
  if(shellBypass&&!editor.active) {
    // Direct playtests/reloads need the same readiness gates as menu entry.
    await gameFlow.transition(()=>gameFlow.hide());
  } else {
    await graphicsRecovery.ready();
    // Keep the authored vortex visible until the complete title ink is ready.
    gameFlow.prepareStartupReveal();
    if(gameFlow.vortexContext)renderVortexWithGameFlow(0,performance.now(),gameFlow.vortexContext);
    else renderGameplayWithGameFlow(0);
    await waitForPresentationGpu(renderer);
    await presentationAssets.waitUntilSettled();
    // The title has all its ink now. Use the final covered draw and the
    // loading fade for the first island decodes, without awaiting them.
    if (titleScreen) releaseSceneryLoads();
    if(gameFlow.vortexContext)renderVortexWithGameFlow(0,performance.now(),gameFlow.vortexContext);
    else renderGameplayWithGameFlow(0);
    await waitForPresentationGpu(renderer);
    await afterPresentationPaint();
  }
  if (loadingVortex.active) {
    loadingVortex.reveal();
    await new Promise(resolve => setTimeout(resolve, matchMedia('(prefers-reduced-motion: reduce)').matches ? 20 : 520));
    loadingVortex.release();
  }
  gameFlow.setStartupLoading(false);
  recordPresentationStage('startup:ready');
  finishStartup();
  // The title is on screen: the level's scenery now downloads behind it.
  releaseSceneryLoads();
  const requestedCutscene = playtestRequested ? playtestParams.get('cutscene') : null;
  if (queuedDebugLevel) applyQueuedDebugLevel();
  else if (requestedCutscene === 'storm' || requestedCutscene === 'storm-trio' || requestedCutscene === 'storm-face-study' || requestedCutscene === 'storm-heads' || isJoeScene(requestedCutscene)) {
    await openStormDialogue(
      stormTake(playtestParams.get('take')),
      playtestParams.has('compare'),
      requestedCutscene === 'storm' ? 'rusty-rails' : requestedCutscene,
      playtestParams.get('cam') ?? 'auto',
    );
  } else await openLinkedTool();
  startGameUpdateChecks();
}
void prepareStartupPresentation().catch(error=>{
  releaseSceneryLoads();
  loadingVortex.release();
  failStartup();
  console.error('Game startup failed.',error);
});
