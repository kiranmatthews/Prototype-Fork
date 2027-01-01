import { forkRailNames, railForkDraft, railForkProblem, readRailForks } from "./editorRailForks";
import { downhillDraft, writeDownhill } from "./editorDownhill";
import { kiteDraft, readKite, writeKite } from "./editorKite";
import { chaseDraft } from "./editorChase";
import { planMinefieldChange } from "./editorMinefields";
import { chaseGuide, downhillGuide, kiteGuide, minefieldGuide, railForkGuide, moverHandles, platformGuide, traversalHandles } from "./editorPlatformGuide";
import { defaultPathPoints, drawPath, inspectPath, nodeLocalOffset, nodeWorldPosition, planPath, type EditorPath } from "./editorPaths";
import {
  canConvertDeck, convertDeck, deckDimension, deckVariants, fitsDeck, makePlatform, mechanismOffset,
  platformControls, platformPresets, sequenceLabels, sequenceOptions, sequencePlatforms,
  type DeckVariant, type PlatformFlag,
} from "./editorPlatforms";
import { editorField, editorNumber, liveCrateKind, switchKind, pieceLabel, planPlatformEdit, platformAliases, PlaytestTargets, type EditorTarget, type EditorValues,
  type EditorSnapshot, type EditorView, type Placement, type PointerSample } from "./editorPlaytest";
import { elementControls, makeMeshScenery, tideCrateKind, type ElementFlag, type ElementChoice } from "./editorElementControls";
import { deckAction, isDeckBlock } from "./editorCues";
import { elementPresets, elementType, pieceSearch, isElementPreset, makeEnemy, enemyOffset, rebuildLoop, loopYaw, resizeSheet, sheetSize, deckPins, selfPinned, type ElementPreset } from "./editorElements";
import { PlacementControls } from "./editorPlacement";
import type { Player } from "./player";
import {decorScenerySolid} from './worldSurfaceBinding';
import { trampolineBounce } from './trampolineSurface';
import { FALL_AWAY_SURFACE } from './surfaceBehavior';
import {BLOCKWORKS_SURFACE_KINDS,type BlockworksSurfaceKind} from './blockworksSurfaces';
// One in-game editor over source-owned level data. Fast changes update the
// native world from a working copy. Structural edits rebuild from that copy.
// A hand-coded built-in is captured only into memory on open. Its first real
// edit forks an explicit user copy.
// Opening and closing without editing hands the original builder back intact.
//
//   orbit: right-drag rotate · wheel zoom · middle/space-drag pan
//   select: left-click a component · drag it to move
//   panel: add components, edit the selection's numbers, spawn/killY,
//          export/import .json, TEST to play on the spot
//
// Save or close to persist fast changes in this browser. EXPORT shares a file.

import {BLOCKWORKS_ASSET_KINDS, type BlockworksAssetKind} from './blockworksAssets';
import * as THREE from "three";
import { COLOURED_GEMS } from "./colouredGems";
import {ENEMY_KINDS} from './enemies/types';
import {ENEMY_NAMES,ENEMY_ROSTER} from './enemies/catalog';
import { enemyGuide, reachText } from './enemies/placementGuide';
import { reviewPath } from './enemies/corridor';
import {fireReach, GUN} from './enemies/ranges';
import {enemyQuarter, enemyFacingLabel, isDirectionalEnemy} from './enemies/direction';
import { canCopyAsPark, goalOptions, parkCopy, setCourseGoal } from "./editorGoals";
import { cameraSettingKeys, editCourseCamera } from "./editorCourseCamera";
import { validVerticalLoop } from "./verticalLoop";
import { EditorEnvironment, courseSettings, effectSwitches, portableCourseCopy, setTraversalSwitch, traversalSwitches, wrapForSpawn } from "./editorEnvironment";
import { THORN_DEFAULT_SIZE, THORN_DEFAULT_COLOR } from "./proceduralThorns";
import { LADDER, RIGGING } from "./ladder";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TUNING } from "./tuning";
import { CAMPAIGN_MAP_HUBS, resolveMedalTimes, editMedalTime, validRelicTime, TIME_MEDALS, type TimeMedal, MAX_RELIC_TIME_SECONDS } from "./campaign";
import {
  Level,
  CustomComponent,
  CustomLevelData,
  CustomGroup,
  DECK_TRICKS,
  deckTrickInfo,
  LevelEntry,
  starterCustomLevel,
  migrateCustomLevel,
  normalizeCustomLevelData,
  CARRIED_KINDS,
  prepareUserLevelChange,
  commitPreparedUserLevelChange,
  PreparedUserLevelChange,
  MAX_LEVEL_FILE_BYTES,
  MAX_USER_LEVELS,
  getUserLevels,
  parseCustomLevelJson,
  cleanLevelName,
  groupChainOf, gameplayGroupChainOf, switchMatches,
  TEX_KINDS,
  EMISSIVE_COMPONENT_TYPES,
  slotStepMaxSlide,
  timedStepClock,
  DECOR_KINDS,
  DECOR_LABELS,
  DecorKind,
  DEFAULT_LEVEL_ID,
  SKY_PRESETS,
  asSkyPreset,
  isBuiltin,
  isOverridden,
  getEditData,
  userLevelStorageHealthy,
  saveUserLevel,
  renameUserLevel,
  deleteUserLevel,
  restoreBuiltin,
  findLevel,
  setEditorBuild,
  worldMapComponentPoints,
} from "./level";
import { LAB_FIRES, type FireArrangement } from "./labFires";
import { toonPaintNames, toonPaintsFor } from "./toonPark";
import { isArchivedLevel } from "./greyboxLevels";
import { standing } from "./parkKit/copies";
import {
  PROP_FAMILIES,
  PROP_TINTS,
  PropFamily,
  propModels,
  propRoll,
  propSize,
} from "./props";
import { TROPICAL_PLANT_KINDS } from "./tropicalPlants";
import { GROVE_KINDS, groveVariants, isGroveKind, type GroveKind } from './nightmareGrove/kit';
import { hasWetlandTint } from './limewireArt';
import { CITY_ASSETS, CITY_ASSET_KINDS, isCityAsset, type CityKind } from "./cityAssets";
import { JUNGLE_ASSETS, JUNGLE_ASSET_KINDS, isJungleAsset, jungleSolidRole, type JungleAssetKind } from "./jungleAssets";
import { isNightworksSurface } from "./nightworksRocks";
import { moveSetPiece } from "./setPieces";
import { share as lightOf } from "./storm";

interface Hooks {
  playLevel?: () => Level;
  canInspect?: () => boolean;
  playPointer?: () => PointerSample | undefined;
  playtestChanged?: (added?: THREE.Mesh) => void;
  preflight: (prepared?: LevelEntry) => boolean;
  rebuild: (committed?: boolean) => void; // live preview, or committed play-source rebuild
  resetPreview: () => void; // canceled gesture: reveal exact retained level again
  exitToPlay: () => void; // leave the editor and hand control back to the game
  showMsg: (title: string, sub?: string) => void;
  // the level LIST changed (rename / duplicate / delete / import): refresh the
  // menu, and switch to `goTo` if this editor session should follow it there
  levelsChanged: (goTo?: string) => void;
  setView: (editing: boolean, changed?: boolean) => void; // toggle the fog-free, far-plane-extended editor view
}

// what the ADD palette spawns, at the camera's focus point — grouped, each
// with a little drawn icon so the crate language reads at a glance
type Draw = (x: CanvasRenderingContext2D) => void;
interface PalItem {
  label: string;
  keywords?: string;
  icon?: Draw;
  thumbnail?: string;
  make?: (at: THREE.Vector3) => CustomComponent;
  preview?: Placement["type"];
  penDraw?:
    | "platform"
    | "pit"
    | "wall"
    | "wallpath"
    | "rail"
    | "vertramp"
    | "terrain"
    | "woodpath"; // pen tool: click-to-draw a polygon (or open path) of this type
}

const box = (
  x: CanvasRenderingContext2D,
  fill: string,
  frame: string,
): void => {
  x.fillStyle = fill;
  x.fillRect(2, 2, 14, 14);
  x.strokeStyle = frame;
  x.lineWidth = 2;
  x.strokeRect(3, 3, 12, 12);
};
const glyph = (
  x: CanvasRenderingContext2D,
  ch: string,
  color: string,
): void => {
  x.fillStyle = color;
  x.font = "bold 11px monospace";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(ch, 9, 10);
};

// ---- SCENERY -------------------------------------------------------------
// 18px palette thumbnails. Read as silhouettes, not portraits: at this size
// the shape and the two or three colours are the whole message.
const leafSpray = (
  x: CanvasRenderingContext2D,
  color: string,
  n: number,
  len: number,
  wide: number,
): void => {
  x.strokeStyle = color;
  x.lineWidth = wide;
  x.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1)) * Math.PI;
    x.beginPath();
    x.moveTo(9, 16);
    x.quadraticCurveTo(
      9 + Math.cos(a) * len * 0.6,
      16 - len * 0.8,
      9 + Math.cos(a) * len,
      16 - len * 0.55,
    );
    x.stroke();
  }
};
const capMushroom = (
  x: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
): void => {
  x.fillStyle = "#f0e4c8";
  x.fillRect(cx - r * 0.22, cy, r * 0.44, r * 0.9);
  x.fillStyle = "#d2402f";
  x.beginPath();
  x.ellipse(cx, cy, r, r * 0.72, 0, Math.PI, 0);
  x.fill();
  x.fillStyle = "#fff4e2";
  x.beginPath();
  x.arc(cx - r * 0.35, cy - r * 0.28, r * 0.18, 0, 7);
  x.arc(cx + r * 0.38, cy - r * 0.18, r * 0.15, 0, 7);
  x.fill();
};
// The badge on a LIBRARY family: this button is a whole set of models, not
// one shape, and what you drop is rolled from the seed until you pick.
const manyDots = (x: CanvasRenderingContext2D): void => {
  x.fillStyle = "#ffc65a";
  for (let i = 0; i < 3; i++) {
    x.beginPath();
    x.arc(11.5 + i * 2.5, 16.5, 0.85, 0, 7);
    x.fill();
  }
};
const DECOR_ICONS: Record<DecorKind, (x: CanvasRenderingContext2D) => void> = {
  ...Object.fromEntries(BLOCKWORKS_SURFACE_KINDS.map(k=>[k,(x:CanvasRenderingContext2D)=>{x.fillStyle=k.includes('metal')?'#367778':'#917aa3';x.fillRect(1,5,16,11);x.strokeStyle='#c8b7cf';x.strokeRect(1,5,16,11);}])) as Record<BlockworksSurfaceKind,(x:CanvasRenderingContext2D)=>void>,
  ...Object.fromEntries(BLOCKWORKS_ASSET_KINDS.map(kind=>[kind,(x:CanvasRenderingContext2D)=>{x.fillStyle='#84739e';x.fillRect(3,6,12,11);x.fillStyle='#4c9690';x.beginPath();x.moveTo(2,6);x.lineTo(9,1);x.lineTo(16,6);x.fill();x.fillStyle='#ffd17f';x.fillRect(7,9,4,5);}])) as Record<BlockworksAssetKind,(x:CanvasRenderingContext2D)=>void>,
  'bw-cobweb':x=>{x.strokeStyle='#cac3cc';for(let i=1;i<5;i++){x.beginPath();x.moveTo(1,i*4);x.lineTo(i*4,1);x.stroke();}},
  'bw-castle-matte':x=>{x.fillStyle='#786090';x.fillRect(3,6,13,11);x.fillRect(6,2,4,15);x.fillStyle='#ffc474';x.fillRect(7,8,2,4);},
  'bw-rides-matte':x=>{x.strokeStyle='#599e9e';x.lineWidth=2;x.beginPath();x.arc(9,8,6,0,7);x.moveTo(9,8);x.lineTo(4,18);x.moveTo(9,8);x.lineTo(14,18);x.stroke();},
  'bw-jungle-matte':x=>{x.fillStyle='#526c83';x.beginPath();x.moveTo(1,18);x.lineTo(6,2);x.lineTo(10,12);x.lineTo(14,5);x.lineTo(18,18);x.fill();},
  ...Object.fromEntries(CITY_ASSET_KINDS.map(kind => [kind, (x: CanvasRenderingContext2D) => { x.fillStyle="#c8a879"; x.fillRect(2,3,14,14); x.fillStyle="#497b8c"; for(let j=0;j<3;j++)for(let i=0;i<3;i++)x.fillRect(4+i*4,5+j*4,2,2); }])) as Record<CityKind, Draw>,
  junglecup: x => { x.fillStyle="#eabb58"; x.fillRect(5,2,8,8); x.fillRect(8,9,2,6); x.fillRect(4,15,10,3); x.strokeStyle="#eabb58"; x.strokeRect(2,4,14,5); },
  pine: x => { x.fillStyle = "#856044"; x.fillRect(8, 9, 2, 8); x.fillStyle = "#58a66a";
    for (const [y, width] of [[2, 5], [7, 7]]) { x.beginPath(); x.moveTo(9, y); x.lineTo(9 + width, y + 7); x.lineTo(9 - width, y + 7); x.closePath(); x.fill(); } },
  ...Object.fromEntries(JUNGLE_ASSET_KINDS.map(kind => [kind, (x: CanvasRenderingContext2D) => {
    if (kind.startsWith("jungle")) leafSpray(x, "#a1ce45", 3, 14, 3.4);
    else { x.fillStyle = "#d3a653"; x.fillRect(2, 5, 14, 12); x.fillStyle = "#387b70"; x.fillRect(5, 8, 8, 7); }
  }])) as Record<JungleAssetKind, Draw>,
  ...Object.fromEntries(GROVE_KINDS.map(kind => [kind, (x: CanvasRenderingContext2D) => {
    if (kind === 'grovesheet') { x.fillStyle = '#efe5cb'; x.fillRect(2, 4, 14, 10); x.strokeStyle = '#54392a'; x.strokeRect(2, 4, 14, 10); x.strokeStyle = '#d8321c'; x.beginPath(); x.moveTo(10, 7); x.lineTo(14, 11); x.moveTo(14, 7); x.lineTo(10, 11); x.stroke(); }
    else if (kind === 'grovesky') { x.fillStyle = '#0b0c10'; x.fillRect(1, 2, 16, 14); x.fillStyle = '#fff0cc'; for (const [px, py] of [[4, 12], [7, 11], [11, 12], [14, 11], [9, 5]]) x.fillRect(px, py, 1.4, 1.4); }
    else if (['groveload', 'groveammo', 'groveplunger'].includes(kind)) { x.fillStyle = '#cf3a22'; for (const at of [3, 7, 11]) x.fillRect(at, 5, 3, 11); x.fillStyle = '#d9c49a'; x.fillRect(2, 9, 13, 2); }
    else if (['grovetorch', 'grovecampfire', 'grovelantern', 'grovelamppost', 'grovestreetlamp', 'groveshine', 'grovetube'].includes(kind)) { x.fillStyle = '#61676b'; x.fillRect(7, 9, 4, 8); x.fillStyle = '#ffb45a'; x.beginPath(); x.arc(9, 6, 4.4, 0, 7); x.fill(); }
    else if (/basalt|dead|tunnel/.test(kind)) { x.fillStyle = kind === 'grovedead' ? '#7a7268' : '#3d3e42'; if (kind === 'grovedead') { x.fillRect(8, 6, 2, 11); x.fillRect(4, 3, 1.4, 6); x.fillRect(4, 8, 5, 1.4); x.fillRect(13, 1, 1.4, 6); x.fillRect(9, 6, 5, 1.4); } else { for (const [px, py] of [[2, 7], [6, 2], [10, 5], [14, 10]]) x.fillRect(px, py, 3.4, 17 - py); if (kind === 'grovetunnel') { x.fillStyle = '#ffb45a'; x.beginPath(); x.arc(9.4, 13, 3.4, Math.PI, 0); x.lineTo(12.8, 17); x.lineTo(6, 17); x.fill(); } } }
    else if (/track|skip|saddle|buffer|signal|derrick|pipe/.test(kind)) { x.fillStyle = '#645c50'; for (const at of [3, 8, 13]) x.fillRect(at, 5, 2.4, 9); x.fillStyle = '#8a857c'; x.fillRect(1, 7, 16, 1.4); x.fillRect(1, 11, 16, 1.4); }
    else if (/front|villa|hall|cart|stall|awning|gate|hut|kerb|pole|shed|magazine|km$/.test(kind)) { x.fillStyle = '#8f8c80'; x.fillRect(3, 7, 12, 10); x.fillStyle = '#6b4f41'; x.beginPath(); x.moveTo(1, 8); x.lineTo(9, 1); x.lineTo(17, 8); x.fill(); x.fillStyle = '#3f6650'; x.fillRect(5, 10, 3, 4); x.fillRect(10, 10, 3, 4); }
    else if (/car$|trailer|moped|bicycle|boat|raft/.test(kind)) { x.fillStyle = '#6d7a72'; x.fillRect(1, 8, 16, 5); x.fillStyle = '#6b4631'; x.fillRect(5, 4, 8, 4); x.fillStyle = '#1f1f20'; for (const at of [5, 13]) { x.beginPath(); x.arc(at, 13.5, 2.4, 0, 7); x.fill(); } }
    else if (/bags|drum|jerry|corduroy|duck|planking|wire|trestle|barrier|poncho|reel|jar|roller|nets|bund|jetty|basin|truss|rail|pier|tarp|rock/.test(kind)) { x.fillStyle = '#8f6c45'; x.fillRect(2, 6, 14, 9); x.fillStyle = '#533d28'; x.fillRect(2, 9, 14, 1.4); x.fillRect(2, 12, 14, 1.4); }
    else { x.strokeStyle = '#24552a'; x.lineWidth = 3; for (const [px, py] of [[2, 6], [9, 1], [16, 6], [4, 13], [14, 13]]) { x.beginPath(); x.moveTo(9, 16); x.quadraticCurveTo(9, 8, px, py); x.stroke(); } x.strokeStyle = '#86b43c'; x.lineWidth = 1; x.beginPath(); x.moveTo(9, 16); x.lineTo(9, 2); x.stroke(); }
  }])) as Record<GroveKind, Draw>,
  fanpalm: (x) => {
    x.fillStyle="#9b7d52"; x.fillRect(8,8,2,10);
    x.fillStyle="#94c970"; x.beginPath(); x.moveTo(9,11); x.arc(9,6,7,Math.PI,0); x.closePath(); x.fill();
  },
  bananatree: (x) => leafSpray(x,"#95c95d",5,15,3.2),
  seagrape: (x) => {
    x.fillStyle="#8c7359"; x.fillRect(8,9,2,8);
    x.fillStyle="#77b583";
    for(const [cx,cy] of [[4,7],[9,5],[14,7],[9,10]]) {x.beginPath();x.ellipse(cx,cy,4,3,0,0,7);x.fill();}
  },
  monstera: (x) => {
    leafSpray(x,"#58ac80",3,14,4);
    x.strokeStyle="#bbe6a5";x.lineWidth=1;x.beginPath();x.moveTo(9,15);x.lineTo(9,4);x.stroke();
  },
  birdofparadise: (x) => {
    leafSpray(x,"#62a67f",4,14,2.2);
    x.fillStyle="#ffad52";x.beginPath();x.moveTo(8,7);x.lineTo(14,3);x.lineTo(12,8);x.closePath();x.fill();
  },
  fern: (x) => leafSpray(x, "#4a9a40", 6, 12, 1.6),
  broadleaf: (x) => leafSpray(x, "#3e8e46", 4, 13, 3.2),
  flowers: (x) => {
    x.strokeStyle = "#3e8e46";
    x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(9, 16);
    x.lineTo(9, 9);
    x.stroke();
    for (const [cx, cy, c] of [
      [6, 7, "#ff5a48"],
      [12, 8, "#ff9a2e"],
      [9, 4, "#f84a8e"],
    ] as const) {
      x.fillStyle = c;
      x.beginPath();
      x.arc(cx, cy, 2.4, 0, 7);
      x.fill();
    }
  },
  toadstool: (x) => capMushroom(x, 9, 10, 6),
  toadstools: (x) => {
    capMushroom(x, 5, 13, 3.4);
    capMushroom(x, 13, 12, 3);
    capMushroom(x, 9, 8, 5);
  },
  mossrock: (x) => {
    x.fillStyle = "#a8b090";
    x.beginPath();
    x.ellipse(9, 12, 7, 4.6, 0, 0, 7);
    x.fill();
    x.fillStyle = "#6f9a52";
    x.beginPath();
    x.ellipse(7, 9.5, 3.4, 1.6, -0.3, 0, 7);
    x.fill();
  },
  jungletree: (x) => {
    x.fillStyle = "#6b4a2f";
    x.fillRect(8, 7, 2.4, 10);
    x.fillStyle = "#2f7a38";
    x.beginPath();
    x.ellipse(9, 6, 8, 4.4, 0, 0, 7);
    x.fill();
  },
  palm: (x) => {
    x.strokeStyle = "#b08556";
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(7, 17);
    x.quadraticCurveTo(9, 11, 11, 6);
    x.stroke();
    leafSpray(x, "#3fa04a", 5, 8, 1.8);
    x.save();
    x.translate(2, -10);
    x.restore();
  },
  vines: (x) => {
    x.strokeStyle = "#3d7a33";
    x.lineWidth = 1.6;
    for (const sx of [5, 9, 13]) {
      x.beginPath();
      x.moveTo(sx, 1);
      x.quadraticCurveTo(sx + (sx - 9) * 0.4, 8, sx + (sx - 9) * 0.2, 15);
      x.stroke();
    }
  },
  planter: (x) => {
    leafSpray(x, "#4a9a40", 5, 8, 1.5);
    x.fillStyle = "#c86a42";
    x.beginPath();
    x.moveTo(5, 11);
    x.lineTo(13, 11);
    x.lineTo(11.5, 17);
    x.lineTo(6.5, 17);
    x.closePath();
    x.fill();
  },
  idol: (x) => {
    x.fillStyle = "#9aa093";
    x.fillRect(4, 4, 10, 11);
    x.fillRect(3, 15, 12, 2.5);
    x.fillStyle = "#2b2f2c";
    x.fillRect(5.5, 7, 2.5, 2);
    x.fillRect(10, 7, 2.5, 2);
    x.fillRect(6, 11.5, 6, 2);
  },
  ruinblock: (x) => {
    x.fillStyle = "#8f9488";
    x.fillRect(2, 6, 14, 10);
    x.strokeStyle = "#6a6f66";
    x.lineWidth = 1;
    x.strokeRect(2, 6, 7, 5);
    x.strokeRect(9, 6, 7, 5);
    x.strokeRect(2, 11, 14, 5);
    x.fillStyle = "#4e7a3e";
    x.fillRect(2, 4.5, 14, 2);
  },
  block: (x) => {
    x.fillStyle = "#6b5232";
    x.fillRect(2, 4, 14, 12);
    x.fillStyle = "#7d6140";
    x.fillRect(2, 4, 14, 2.5);
    x.fillStyle = "#5a4429";
    for (const [bx, by] of [
      [4, 8],
      [10, 7],
      [7, 12],
      [12, 12],
    ] as const) {
      x.beginPath();
      x.arc(bx, by, 1.1, 0, 7);
      x.fill();
    }
  },
  coastalhouse: (x) => {
    x.fillStyle = "#f57030";
    x.fillRect(2, 5, 14, 12);
    x.fillStyle = "#591c14";
    x.fillRect(1, 3, 16, 3);
    x.fillStyle = "#093852";
    for (const cy of [8, 12])
      for (const cx of [5, 9, 13]) x.fillRect(cx - 1, cy - 1, 2, 2);
    x.fillStyle = "#ffc754";
    x.fillRect(3, 13, 2, 4);
  },
  trashcan: (x) => {
    x.fillStyle = "#829b9e"; x.beginPath(); x.moveTo(3,6); x.lineTo(15,6);
    x.lineTo(13,17); x.lineTo(5,17); x.fill();
    x.fillStyle = "#cbd8d3"; x.fillRect(2,4,14,2); x.fillRect(7,2,4,2);
    x.fillStyle = "#4a646a"; x.fillRect(6,8,1,7); x.fillRect(9,8,1,7); x.fillRect(12,8,1,7);
  },
  waterparkportal: (x) => {
    x.strokeStyle='#ddcfaa';x.lineWidth=3;x.beginPath();x.ellipse(9,15,6,12,0,Math.PI,Math.PI*2);x.stroke();
    x.fillStyle='#875b48';for(const [px,py]of [[3,14],[5,6],[9,3],[13,6],[15,14]])x.fillRect(px-.7,py-.7,1.4,1.4);
  },
  braidedrope: (x) => {
    x.strokeStyle='#bca178';x.lineWidth=3;x.beginPath();x.moveTo(3,15);x.lineTo(15,3);x.stroke();
    x.strokeStyle='#66523b';x.lineWidth=1;
    for(let i=4;i<15;i+=3){x.beginPath();x.moveTo(i-1,17-i);x.lineTo(i+2,15-i);x.stroke();}
  },
  greenecovent: (x) => {
    x.fillStyle = "#3d6b2f"; x.fillRect(4, 14, 10, 3);
    x.fillStyle = "#7dff4a"; for (const [cx, cy, r] of [[9, 10, 3], [7, 6, 2], [11, 4, 1.6]] as const) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
  },
  roadarrow: (x) => {
    x.fillStyle = "#ffb314";
    x.fillRect(8, 7, 2, 10);
    x.beginPath();
    x.moveTo(4, 8);
    x.lineTo(9, 2);
    x.lineTo(14, 8);
    x.closePath();
    x.fill();
  },
  log: (x) => {
    x.fillStyle = "#96683c";
    x.fillRect(1, 7, 16, 5);
    x.fillStyle = "#7a5533";
    x.beginPath();
    x.ellipse(2, 9.5, 1.4, 2.5, 0, 0, 7);
    x.fill();
    x.strokeStyle = "#7a5533";
    x.lineWidth = 0.8;
    x.beginPath();
    x.moveTo(6, 7);
    x.lineTo(6.5, 12);
    x.stroke();
  },
  tree: (x) => {
    x.fillStyle = "#8a6b47";
    x.fillRect(8, 9, 2.4, 8);
    x.fillStyle = "#4e9c3a";
    x.beginPath();
    x.moveTo(9, 1);
    x.lineTo(16, 7.5);
    x.lineTo(12.5, 10.5);
    x.lineTo(5.5, 10.5);
    x.lineTo(2, 7.5);
    x.closePath();
    x.fill();
    manyDots(x);
  },
  plants: (x) => {
    leafSpray(x, "#5db63f", 5, 12, 2.6);
    x.strokeStyle = "#2f7a34";
    x.lineWidth = 1.6;
    x.beginPath();
    x.moveTo(9, 17);
    x.lineTo(9, 10);
    x.stroke();
    manyDots(x);
  },
  boulder: (x) => {
    x.fillStyle = "#9aa39c";
    x.beginPath();
    x.moveTo(1, 16);
    x.lineTo(3, 7);
    x.lineTo(8, 3);
    x.lineTo(15, 6);
    x.lineTo(17, 16);
    x.closePath();
    x.fill();
    x.fillStyle = "#548b3e"; // the moss cap the kit models carry
    x.beginPath();
    x.moveTo(3, 7);
    x.lineTo(8, 3);
    x.lineTo(15, 6);
    x.lineTo(13, 8);
    x.lineTo(6, 8);
    x.closePath();
    x.fill();
    manyDots(x);
  },
  rocks: (x) => {
    x.fillStyle = "#9aa39c";
    for (const [cx, cy, r] of [
      [5, 13, 3.6],
      [12, 14, 2.8],
      [9.5, 9, 2.2],
    ] as const) {
      x.beginPath();
      x.moveTo(cx - r, cy + r * 0.6);
      x.lineTo(cx - r * 0.5, cy - r * 0.7);
      x.lineTo(cx + r * 0.6, cy - r * 0.5);
      x.lineTo(cx + r, cy + r * 0.6);
      x.closePath();
      x.fill();
    }
    manyDots(x);
  },
  trunk: (x) => {
    x.save();
    x.translate(9, 9);
    x.rotate(-0.3);
    x.fillStyle = "#7a5c3c";
    x.fillRect(-8, -2.6, 16, 5.2);
    x.fillStyle = "#c7a074"; // sawn end
    x.beginPath();
    x.ellipse(-8, 0, 1.5, 2.6, 0, 0, 7);
    x.fill();
    x.restore();
    manyDots(x);
  },
  slab: (x) => {
    x.fillStyle = "#bdb9a8";
    x.fillRect(6, 4, 6, 11);
    x.fillRect(4, 14, 10, 3);
    x.fillStyle = "#8f8b7c"; // the broken-off top
    x.beginPath();
    x.moveTo(6, 4);
    x.lineTo(8, 2);
    x.lineTo(10, 5);
    x.lineTo(12, 3);
    x.lineTo(12, 5);
    x.lineTo(6, 5);
    x.closePath();
    x.fill();
    manyDots(x);
  },
};
/** Scenery the add panel and the kind dropdown no longer offer: the carved block statue. One already
 * in an older saved level still draws and still edits; nothing new is made from it. */
const RETIRED_DECOR = new Set<DecorKind>(["idol"]);

// What a freshly dropped prop looks like: the same numbers the hand-coded
// levels plant with, so a new one matches the ones already standing there.
const DECOR_DEFAULTS: Record<DecorKind, Partial<CustomComponent>> = {
  ...Object.fromEntries(BLOCKWORKS_SURFACE_KINDS.map(k=>[k,{s:[8,1.2,6],len:6,solid:false}])) as Record<BlockworksSurfaceKind,Partial<CustomComponent>>,
  ...Object.fromEntries(BLOCKWORKS_ASSET_KINDS.map(kind=>[kind,{yaw:0,solid:false}])) as Record<BlockworksAssetKind,Partial<CustomComponent>>,
  'bw-cobweb':{s:[8,8,1],yaw:0,solid:false},
  'bw-castle-matte':{s:[150,100,1],yaw:0,solid:false},
  'bw-rides-matte':{s:[150,85,1],yaw:0,solid:false},
  'bw-jungle-matte':{s:[150,100,1],yaw:0,solid:false},
  ...Object.fromEntries(CITY_ASSET_KINDS.map(kind => [kind, {s:[...CITY_ASSETS[kind].size],w:1,yaw:0,solid:!!(CITY_ASSETS[kind].building||CITY_ASSETS[kind].ground)}])) as Record<CityKind,Partial<CustomComponent>>,
  junglecup: {s:[2,2,2],yaw:0},
  pine: { w: 1, yaw: 0 },
  ...Object.fromEntries(JUNGLE_ASSET_KINDS.map(kind => [kind, { s: [...JUNGLE_ASSETS[kind].size], w: 1, yaw: 0,
    ...(kind === "carvedlog" ? {} : { solid: false }) }])) as Record<JungleAssetKind, Partial<CustomComponent>>,
  ...Object.fromEntries(GROVE_KINDS.map(kind => [kind, kind === 'grovesheet' ? { vr: 0, amp: 14, yaw: 26, scenerySolid: false } : kind === 'groveshine' ? { w: 3, rise: 14, color: '#ffb45a', scenerySolid: false }
    : kind === 'grovesky' ? { scenerySolid: false } : { w: 1, vr: 0, yaw: 0, scenerySolid: false }])) as Record<GroveKind, Partial<CustomComponent>>,
  fanpalm: {w:1},
  bananatree: {w:1},
  seagrape: {w:1},
  monstera: {w:1},
  birdofparadise: {w:1},
  fern: { w: 1.2 },
  broadleaf: { w: 1.2 },
  flowers: {},
  toadstool: { w: 1 },
  toadstools: { w: 1 },
  mossrock: { w: 1.6 },
  jungletree: { rise: 10, amp: 0 },
  palm: { rise: 4.8, amp: 0.12 },
  vines: { rise: 4, n: 3 },
  planter: {},
  idol: { w: 1.4, yaw: 0 },
  ruinblock: { s: [2.4, 1.6, 2.4], yaw: 0 },
  log: { len: 13 },
  block: { s: [10, 8, 10], yaw: 0, color: "#6b5232", tex: "dirt" },
  coastalhouse: { s: [11.5, 10, 39], tn: 0, vr: 0 },
  roadarrow: { amp: 0, yaw: 0 },
  greenecovent: { w: 1, seed: 1, solid: false },
  trashcan: { w: 1, yaw: 0 },
  braidedrope: { s: [.24,.24,8], yaw: 0 },
  waterparkportal: { w:22, rise:12, bank:0, yaw:0, seed:0, solid:false, scenerySolid:false },
  // The library families arrive with NOTHING chosen on purpose: leave vr/tn
  // off and every copy rolls its own model, colour, size, spin and lean from
  // where it stands, which is what makes a scattered handful look planted
  // rather than stamped. Pick one in the panel and it locks.
  tree: { w: 1 },
  plants: { w: 1 },
  boulder: { w: 1 },
  rocks: { w: 1 },
  trunk: { w: 1 },
  slab: { w: 1 },
};

// Both work-view palette buttons and player-camera previews start here.
function elementItem(type: ElementPreset, keywords = ""): Pick<PalItem, "preview" | "keywords" | "make"> {
  const preset = elementPresets[type];
  return {
    preview: type, keywords: [type, preset.label, keywords].join(" "),
    make: at => preset.make([at.x, at.y + preset.offset, at.z]),
  };
}

function loopItem(type: "loop" | "sideLoop" | "wallLoop"): PalItem {
  return {
    ...elementItem(type, "ring banked skate ride"),
    label: elementPresets[type].label.toLowerCase(),
    icon: x => {
      x.strokeStyle = "#ffc14e";
      x.lineWidth = 2;
      x.beginPath();
      x.ellipse(9, 8, 6, type === "wallLoop" ? 3 : 6, type === "wallLoop" ? -.3 : 0, 0, Math.PI * 2);
      x.stroke();
      x.fillStyle = "#7fd4e8";
      x.fillRect(0, 14, 9, 2); x.fillRect(9, type === "wallLoop" ? 10 : 14, 9, 2);
      if (type === "sideLoop") glyph(x, "→", "#fff2c4");
    },
  };
}

export const PALETTE_SECTIONS: { title: string; items: PalItem[] }[] = [
  {
    title: "TERRAIN",
    items: [
      {
        label: "platform",
        preview: "platform",
        icon: (x) => {
          x.fillStyle = "#cfd4cf";
          x.fillRect(1, 7, 16, 5);
          x.fillStyle = "#aeb4ae";
          for (let i = 0; i < 4; i++)
            x.fillRect(1 + i * 4, 7 + (i % 2) * 2.5, 4, 2.5);
        },
        make: at => makePlatform("platform", at.toArray()),
      },
      {
        label: "ice platform", preview: "ice", keywords: "slippery frozen",
        icon: x => box(x, "#a2edff", "#4399ca"),
        make: at => makePlatform("ice", at.toArray()),
      },
      {
        label: "sticky floor", ...elementItem("sticky", "glue slime soft trudge"),
        icon: x => {
          x.fillStyle = "#f66bb6";
          x.fillRect(1, 5, 16, 5);
          for (const [xx, len] of [[3,4],[8,7],[14,3]]) x.fillRect(xx, 9, 2, len);
          x.fillStyle = "#ffd9ed"; x.fillRect(3, 6, 8, 1);
        },
      },
      {
        label: "slow floor", ...elementItem("slowFloor", "speed limit soft ground"),
        icon: x => { box(x, "#58b8af", "#286f7e"); glyph(x, "≪", "#e7ffff"); },
      },
      {
        label: "raised step", ...elementItem("raisedStep", "stairs ledge temple block foundation"),
        icon: x => {
          x.fillStyle = "#a88769"; x.fillRect(1, 11, 16, 5); x.fillRect(6, 6, 11, 5); x.fillRect(11, 1, 6, 5);
          x.fillStyle = "#ffdd95"; x.fillRect(1, 11, 5, 2); x.fillRect(6, 6, 5, 2); x.fillRect(11, 1, 6, 2);
        },
      },
      {
        label: "crawl tunnel roof", ...elementItem("crawlRoof", "crouch slide under low ceiling"),
        icon: x => { x.fillStyle = "#98a7bc"; x.fillRect(1, 2, 16, 6); glyph(x, "→", "#68dcf6"); },
      },
      {
        label: "swimmable water", ...elementItem("water", "swim pool lake"),
        icon: x => { box(x, "#2c86b8", "#55cbe5"); glyph(x, "≈", "#d8f3ff"); },
      },
      {
        label: "tidal pool", ...elementItem("tidalPool", "water rising tide current swim"),
        icon: x => { box(x, "#2388af", "#54bfed"); glyph(x, "↕", "#caffff"); },
      },
      {
        label: "spin bridge",
        preview: "spinbridge",
        keywords: "folding platform drawbridge timed",
        icon: (x) => {
          x.fillStyle = "#a77c4b";
          x.fillRect(2, 4, 4, 12);
          x.strokeStyle = "#94d171";
          x.lineWidth = 2;
          x.beginPath(); x.arc(9, 9, 6, -1.4, 0.7); x.stroke();
        },
        make: at => makePlatform("spinbridge", at.toArray()),
      },
      {
        // The one component that is not a flat box. Six default nodes so a
        // dropped strip already rolls and bends a little — a dead-flat one
        // would just look like a wide platform and nobody would find the
        // node handles.
        label: "ground strip",
        icon: (x) => {
          x.fillStyle = "#4f9a42";
          x.beginPath();
          x.moveTo(1, 13);
          x.bezierCurveTo(5, 9, 8, 15, 12, 10);
          x.lineTo(17, 7);
          x.lineTo(17, 13);
          x.bezierCurveTo(12, 16, 6, 13, 1, 17);
          x.closePath();
          x.fill();
          x.strokeStyle = "#3d7a2c";
          x.lineWidth = 1.6;
          x.beginPath();
          x.moveTo(1, 12);
          x.bezierCurveTo(5, 8, 8, 14, 12, 9);
          x.lineTo(17, 6);
          x.stroke();
        },
        ...elementItem("terrain"),
      },
      {
        label: "draw ground",
        icon: (x) => {
          x.strokeStyle = "#4f9a42";
          x.lineWidth = 3;
          x.lineCap = "round";
          x.beginPath();
          x.moveTo(2, 15);
          x.bezierCurveTo(7, 11, 9, 16, 16, 5);
          x.stroke();
          x.fillStyle = "#e8e8e8";
          for (const [px, py] of [
            [2, 15],
            [16, 5],
          ] as const) {
            x.beginPath();
            x.arc(px, py, 2, 0, 7);
            x.fill();
          }
        },
        penDraw: "terrain",
      },
      {
        label: "wood + bamboo path",
        icon: (x) => {
          x.strokeStyle = "#8b5a2b";
          x.lineWidth = 5;
          x.lineCap = "butt";
          x.beginPath();
          x.moveTo(2, 15);
          x.bezierCurveTo(5, 8, 11, 15, 16, 4);
          x.stroke();
          x.strokeStyle = "#d8bd70";
          x.lineWidth = 1.4;
          for (let i = 3; i < 16; i += 3) {
            x.beginPath();
            x.moveTo(i - 2, 14);
            x.lineTo(i + 1, 10);
            x.stroke();
          }
        },
        ...elementItem("woodpath"),
      },
      {
        label: "ramp",
        preview: "ramp",
        icon: (x) => {
          x.fillStyle = "#c8b088";
          x.beginPath();
          x.moveTo(1, 15);
          x.lineTo(17, 15);
          x.lineTo(17, 3);
          x.closePath();
          x.fill();
        },
        make: (at) => ({
          t: "ramp",
          p: [at.x, at.y, at.z],
          len: 10,
          rise: 4,
          w: 8,
        }),
      },
      {
        label: "wall",
        preview: "wall",
        icon: (x) => {
          x.fillStyle = "#9a8a7a";
          x.fillRect(3, 3, 12, 12);
          x.strokeStyle = "#6a5d50";
          x.lineWidth = 1;
          for (let r = 0; r < 3; r++) {
            x.strokeRect(3, 3 + r * 4, 6, 4);
            x.strokeRect(9, 3 + r * 4, 6, 4);
          }
        },
        make: (at) => makePlatform("wall", at.toArray()),
      },
      {
        label: "sloped wall", ...elementItem("slopedWall", "wedge triangle angled height taper"),
        icon: x => {
          x.fillStyle = "#99846b"; x.beginPath(); x.moveTo(1,15); x.lineTo(17,2); x.lineTo(17,15); x.fill();
          x.strokeStyle = "#f9e6bf"; x.beginPath(); x.moveTo(1,15); x.lineTo(17,2); x.stroke();
        },
      },
      {
        label: "bendy wall",
        preview: "wallpath",
        keywords: "curved spline wall path",
        icon: (x) => {
          x.strokeStyle = "#6a5d50";
          x.lineWidth = 5;
          x.beginPath();
          x.moveTo(2, 15);
          x.bezierCurveTo(4, 7, 12, 13, 16, 3);
          x.stroke();
          x.strokeStyle = "#d0bda2";
          x.lineWidth = 2;
          x.stroke();
        },
        make: at => makePlatform("wallpath", at.toArray()),
      },
      {
        label: "invis wall",
        preview: "invisibleWall",
        keywords: "invisible barrier collision",
        icon: (x) => {
          x.strokeStyle = "#64d8ff";
          x.lineWidth = 1.5;
          x.setLineDash([3, 2]);
          x.strokeRect(3, 3, 12, 12);
          x.setLineDash([]);
        },
        make: at => makePlatform("invisibleWall", at.toArray()),
      },
      {
        label: "rail",
        icon: (x) => {
          x.strokeStyle = "#c8d4e2";
          x.lineWidth = 2;
          x.beginPath();
          x.moveTo(2, 6);
          x.lineTo(16, 6);
          x.stroke();
          x.lineWidth = 1.5;
          x.beginPath();
          x.moveTo(5, 6);
          x.lineTo(5, 14);
          x.moveTo(13, 6);
          x.lineTo(13, 14);
          x.stroke();
        },
        ...elementItem("rail", "bar"),
      },
      {
        label: "crumble",
        preview: "crumble",
        keywords: "breakaway falling platform collapse drop",
        icon: (x) => {
          x.fillStyle = "#cf6a48";
          x.fillRect(2, 7, 14, 5);
          x.strokeStyle = "#7a3520";
          x.lineWidth = 1;
          x.beginPath();
          x.moveTo(6, 7);
          x.lineTo(8, 12);
          x.moveTo(11, 7);
          x.lineTo(10, 12);
          x.stroke();
        },
        make: at => makePlatform("crumble", [at.x, at.y + 1, at.z]),
      },
      {
        label: "safe return floor", ...elementItem("returnFloor", "out of bounds reset recovery"),
        icon: x => { box(x,"#7155b8","#b8a6ff"); glyph(x,"↩","#ffffff"); },
      },
      {
        label: "lethal floor", ...elementItem("deathFloor", "danger death kill touch"),
        icon: x => { box(x,"#ce365a","#861635"); glyph(x,"×","#ffffff"); },
      },
      {
        label: "deadly water", ...elementItem("deepWater", "death lethal drown deep pool"),
        icon: x => { box(x,"#245080","#5286cd"); glyph(x,"×","#ffffff"); },
      },
      {
        label: "lava pool", ...elementItem("lava", "death lethal burn hot molten"),
        icon: x => { box(x,"#dd3614","#ff8224"); glyph(x,"≈","#ffeea0"); },
      },
      {
        label: "breakable glass", ...elementItem("glass", "shatter smash pane window"),
        icon: x => { box(x,"#54acc9","#a6e4f7"); glyph(x,"ϟ","#ffffff"); },
      },
      {
        label: "breakable sign", ...elementItem("breakableSign", "shatter smash boards"),
        icon: x => { box(x,"#cc8941","#ffcc7a"); glyph(x,"ϟ","#fff3cc"); },
      },
      {
        label: "death pit",
        icon: (x) => {
          x.fillStyle = "#b0402a";
          x.fillRect(2, 6, 14, 7);
          x.fillStyle = "#0a0a10";
          x.fillRect(3.5, 7.5, 11, 4);
        },
        ...elementItem("pit"),
      },
      // (No rock, boulder or spire: the faceted boulder is no longer offered. The sand and sandstone
      // outcrops already placed in levels still select, edit and save.)
    ],
  },
  {
    title: "CLIMBING & ROPES",
    items: [
      ...(["ladder", "ropeladder"] as const).map((t): PalItem => ({
        label: t === "ladder" ? "fixed ladder" : "rope ladder",
        icon: (x) => {
          x.fillStyle = t === "ladder" ? "#f69323" : "#a8845a";
          for (const rail of [4, 12]) x.fillRect(rail, 1, 2, 16);
          x.fillStyle = t === "ladder" ? "#dce8ef" : "#ffbe68";
          for (let y = 2; y <= 14; y += 4) x.fillRect(3, y, 12, 1.5);
        },
        ...elementItem(t, "climb rungs"),
      })),
      {
        label: "climbing net · rigging",
        icon: (x) => {
          x.fillStyle = "#a8845a";
          for (let i = 2; i <= 14; i += 4) x.fillRect(i, 2, 1.5, 15);
          x.fillStyle = "#ffbe68";
          for (let y = 3; y <= 15; y += 4) x.fillRect(2, y, 14, 1.5);
          x.fillStyle = "#d62831";
          for (const i of [0, 14]) x.fillRect(i, 1, 4, 4);
        },
        ...elementItem("rigging", "web cargo ladder rope"),
      },
      {
        label: "rope swing",
        icon: (x) => {
          x.strokeStyle = "#a8845a";
          x.lineWidth = 1.5;
          x.beginPath();
          x.moveTo(8, 2);
          x.quadraticCurveTo(9, 8, 12, 13);
          x.stroke();
          x.fillStyle = "#7a5c3a";
          x.fillRect(11, 6, 2.4, 1.6);
          x.beginPath();
          x.arc(12.2, 13.5, 1.8, 0, 7);
          x.fill();
        },
        ...elementItem("ropeswing"),
      },
      {
        label: "ferry rope",
        icon: (x) => {
          x.strokeStyle = "#6a7078"; // the travelling anchor track
          x.lineWidth = 1.5;
          x.beginPath();
          x.moveTo(2, 3);
          x.lineTo(16, 3);
          x.stroke();
          x.strokeStyle = "#a8845a";
          x.beginPath();
          x.moveTo(9, 3);
          x.quadraticCurveTo(10, 8, 12, 13);
          x.stroke();
          x.fillStyle = "#7a5c3a";
          x.beginPath();
          x.arc(12.2, 13.5, 1.8, 0, 7);
          x.fill();
          glyph(x, "↔", "#c8d4ff");
        },
        ...elementItem("ferryRope"),
      },
      {
        label: "grind rope",
        icon: (x) => {
          x.strokeStyle = "#c2a878";
          x.lineWidth = 2;
          x.beginPath();
          x.moveTo(2, 5);
          x.quadraticCurveTo(9, 13, 16, 5);
          x.stroke();
          x.fillStyle = "#6b4a2a";
          x.fillRect(1, 4, 2, 8);
          x.fillRect(15, 4, 2, 8);
        },
        ...elementItem("rope", "tightrope sag grindable snap"),
      },
      {
        label: "suspension bridge", ...elementItem("suspensionBridge", "rope swing hanging deck planks"),
        icon: x => {
          x.strokeStyle = "#e1ae66"; x.lineWidth = 2;
          x.beginPath(); x.moveTo(1,5); x.quadraticCurveTo(9,15,17,5); x.stroke();
          x.fillStyle = "#8ddad8"; x.fillRect(1,3,2,11); x.fillRect(15,3,2,11);
        },
      },
    ],
  },
  {
    title: "LOOPS & VERT",
    items: [
      loopItem("loop"), loopItem("sideLoop"), loopItem("wallLoop"),
      ...(["halfpipe", "sidePipe", "liftPipe"] as const).map((type): PalItem => ({
        label: elementPresets[type].label.toLowerCase(),
        icon: (x) => {
          x.strokeStyle = "#aab4ba";
          x.lineWidth = 2.5;
          x.beginPath();
          x.moveTo(2, 4);
          x.quadraticCurveTo(2, 15, 9, 15);
          x.quadraticCurveTo(16, 15, 16, 4);
          x.stroke();
          if (type !== "halfpipe") glyph(x, type === "sidePipe" ? "↔" : "↕", "#68dcf6");
        },
        ...elementItem(type, "half vert half pipe"),
      })),
      {
        label: "quarter vert",
        icon: (x) => {
          x.strokeStyle = "#7fd4e8";
          x.lineWidth = 2.5;
          x.beginPath();
          x.moveTo(2, 15);
          x.lineTo(8, 15);
          x.quadraticCurveTo(16, 15, 16, 4);
          x.stroke();
        },
        ...elementItem("quarterpipe", "quarterpipe"),
      },
      // bowl parts: a quarter swept round a filleted corner, and a whole pool.
      // Both stop short of vertical (arc 60) and carry a deck — pool rules.
      {
        label: "bowl corner",
        icon: (x) => {
          x.strokeStyle = "#7fd4e8";
          x.lineWidth = 2.5;
          x.beginPath();
          x.arc(3, 3, 12, 0, Math.PI / 2);
          x.stroke();
          x.strokeStyle = "#3d6b78";
          x.lineWidth = 1.5;
          x.beginPath();
          x.arc(3, 3, 6, 0, Math.PI / 2);
          x.stroke();
        },
        ...elementItem("bowlCorner"),
      },
      {
        label: "bowl",
        icon: (x) => {
          x.strokeStyle = "#7fd4e8";
          x.lineWidth = 2.5;
          x.beginPath();
          x.ellipse(9, 9, 7, 5.5, 0, 0, 7);
          x.stroke();
          x.strokeStyle = "#3d6b78";
          x.lineWidth = 1.5;
          x.beginPath();
          x.ellipse(9, 9, 3.4, 2.6, 0, 0, 7);
          x.stroke();
        },
        ...elementItem("bowl", "pool"),
      },
    ],
  },
  {
    title: "CRATES",
    items: [
      {
        label: "wood",
        icon: (x) => {
          box(x, "#b5762f", "#7a4a18");
          glyph(x, "▦", "#8a5a22");
        },
        make: (at) => ({
          t: "crate",
          p: [at.x, at.y + 0.5, at.z],
          kind: "wood",
        }),
      },
      {
        label: "extra life",
        icon: (x) => {
          box(x, "#b5762f", "#7a4a18");
          glyph(x, "1UP", "#9fe07a");
        },
        make: (at) => ({
          t: "crate",
          p: [at.x, at.y + 0.5, at.z],
          kind: "life",
        }),
      },
      {
        label: "5-hit wood",
        icon: (x) => {
          box(x, "#216dd1", "#123e85");
          for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
            x.fillStyle = '#f5efe2'; x.fillRect(4 + col * 4, 4 + row * 4, 2, 3);
            x.fillStyle = '#e74a32'; x.fillRect(4 + col * 4, 4 + row * 4, 2, 1);
          }
        },
        make: (at) => ({
          t: "crate",
          p: [at.x, at.y + 0.5, at.z],
          kind: "multihit",
        }),
      },
      {
        label: "arrow",
        icon: (x) => {
          box(x, "#b5762f", "#7a4a18");
          glyph(x, "↑", "#3a9a4a");
        },
        make: (at) => ({
          t: "crate",
          p: [at.x, at.y + 0.5, at.z],
          kind: "bouncy",
        }),
      },
      {
        label: "arrow metal",
        icon: (x) => {
          box(x, "#9aa2ac", "#666e78");
          glyph(x, "↑", "#3a9a4a");
        },
        make: (at) => ({
          t: "crate",
          p: [at.x, at.y + 0.5, at.z],
          kind: "metalbounce",
        }),
      },
      {
        label: "metal crate",
        icon: (x) => {
          box(x, "#9aa2ac", "#666e78");
          glyph(x, "M", "#e8eef4");
        },
        make: (at) => ({
          t: "crate",
          p: [at.x, at.y + 0.5, at.z],
          kind: "metal",
        }),
      },
      {
        label: "TNT",
        icon: (x) => {
          box(x, "#c03a2a", "#6a180e");
          glyph(x, "T", "#ffe9d8");
        },
        make: (at) => ({
          t: "crate",
          p: [at.x, at.y + 0.5, at.z],
          kind: "tnt",
        }),
      },
      {
        label: "nitro",
        icon: (x) => {
          box(x, "#2fae44", "#0e4a18");
          glyph(x, "N", "#eafff0");
        },
        make: (at) => ({
          t: "crate",
          p: [at.x, at.y + 0.5, at.z],
          kind: "nitro",
        }),
      },
      {
        label: "! crate",
        icon: (x) => {
          box(x, "#b5762f", "#7a4a18");
          glyph(x, "!", "#ffd934");
        },
        ...elementItem("switchCrate", "yellow metal switch bang outline wire"),
      },
      {
        label: "nitro !",
        icon: (x) => {
          box(x, "#2fae44", "#0e4a18");
          glyph(x, "!", "#eafff0");
        },
        ...elementItem("nitroSwitch", "green nitro switch nitrobang detonate"),
      },
      {
        ...elementItem("switchPlatform", "ghost outline wire bridge yellow !"),
        label: "switch platform",
        icon: x => {
          x.strokeStyle = "#ffcf66";
          x.lineWidth = 1.5;
          x.setLineDash([3, 2]);
          x.strokeRect(2, 7, 20, 11);
          x.setLineDash([]);
          glyph(x, "!", "#ffcf66");
        },
      },
      {
        label: "metal block",
        icon: (x) => {
          box(x, "#9aa2ac", "#666e78");
          x.fillStyle = "#666e78";
          for (const [rx, ry] of [
            [5, 5],
            [12, 5],
            [5, 12],
            [12, 12],
          ])
            x.fillRect(rx, ry, 2, 2);
        },
        ...elementItem("metalBlock"),
      },
      {
        label: "checkpoint",
        icon: (x) => {
          box(x, "#2a5a8a", "#123049");
          glyph(x, "C", "#cfe8ff");
        },
        ...elementItem("checkpoint", "respawn board"),
      },
    ],
  },
  {
    title: "DRAW (pen tool)",
    items: [
      {
        label: "platform",
        icon: (x) => {
          x.strokeStyle = "#cfd4cf";
          x.fillStyle = "rgba(207,212,207,0.35)";
          x.lineWidth = 1.5;
          x.beginPath();
          x.moveTo(3, 12);
          x.lineTo(7, 3);
          x.lineTo(15, 5);
          x.lineTo(13, 14);
          x.closePath();
          x.fill();
          x.stroke();
          x.fillStyle = "#58e08a";
          for (const [px, py] of [
            [3, 12],
            [7, 3],
            [15, 5],
            [13, 14],
          ])
            x.fillRect(px - 1.5, py - 1.5, 3, 3);
        },
        penDraw: "platform",
      },
      {
        label: "death pit",
        icon: (x) => {
          x.strokeStyle = "#b0402a";
          x.fillStyle = "#0a0a10";
          x.lineWidth = 1.5;
          x.beginPath();
          x.moveTo(3, 11);
          x.lineTo(8, 3);
          x.lineTo(16, 7);
          x.lineTo(12, 15);
          x.closePath();
          x.fill();
          x.stroke();
          x.fillStyle = "#ff8a5e";
          for (const [px, py] of [
            [3, 11],
            [8, 3],
            [16, 7],
            [12, 15],
          ])
            x.fillRect(px - 1.5, py - 1.5, 3, 3);
        },
        penDraw: "pit",
      },
      {
        label: "wall",
        icon: (x) => {
          x.strokeStyle = "#9a8a7a";
          x.fillStyle = "rgba(154,138,122,0.4)";
          x.lineWidth = 1.5;
          x.beginPath();
          x.moveTo(3, 13);
          x.lineTo(6, 4);
          x.lineTo(14, 3);
          x.lineTo(15, 12);
          x.closePath();
          x.fill();
          x.stroke();
          x.fillStyle = "#ffd75e";
          for (const [px, py] of [
            [3, 13],
            [6, 4],
            [14, 3],
            [15, 12],
          ])
            x.fillRect(px - 1.5, py - 1.5, 3, 3);
        },
        penDraw: "wall",
      },
      {
        label: "bendy wall path",
        icon: (x) => {
          x.strokeStyle = "#d0bda2";
          x.lineWidth = 4;
          x.beginPath();
          x.moveTo(2, 14);
          x.bezierCurveTo(5, 5, 12, 14, 16, 4);
          x.stroke();
          x.fillStyle = "#ffd75e";
          for (const [px, py] of [[2, 14], [9, 9], [16, 4]] as const) {
            x.beginPath();
            x.arc(px, py, 1.5, 0, Math.PI * 2);
            x.fill();
          }
        },
        penDraw: "wallpath",
      },
      {
        label: "rail path",
        icon: (x) => {
          x.strokeStyle = "#b8a2ff";
          x.lineWidth = 2;
          x.beginPath();
          x.moveTo(2, 14);
          x.lineTo(7, 12);
          x.lineTo(11, 6);
          x.lineTo(16, 4);
          x.stroke();
          x.fillStyle = "#d7c8ff";
          for (const [px, py] of [
            [2, 14],
            [7, 12],
            [11, 6],
            [16, 4],
          ])
            x.fillRect(px - 1.5, py - 1.5, 3, 3);
        },
        penDraw: "rail",
      },
      {
        label: "vert spine",
        icon: (x) => {
          x.strokeStyle = "#7fd4e8";
          x.lineWidth = 2;
          x.beginPath();
          x.moveTo(2, 13);
          x.quadraticCurveTo(8, 12, 11, 7);
          x.quadraticCurveTo(13, 3, 16, 3);
          x.stroke();
          x.fillStyle = "#cdf1fa";
          for (const [px, py] of [
            [2, 13],
            [11, 7],
            [16, 3],
          ])
            x.fillRect(px - 1.5, py - 1.5, 3, 3);
        },
        penDraw: "vertramp",
      },
      {
        label: "wood path",
        icon: (x) => {
          x.strokeStyle = "#b98243";
          x.lineWidth = 4;
          x.beginPath();
          x.moveTo(2, 14);
          x.bezierCurveTo(6, 8, 11, 15, 16, 4);
          x.stroke();
          x.fillStyle = "#ead49a";
          for (const [px, py] of [
            [2, 14],
            [9, 10],
            [16, 4],
          ] as const) {
            x.beginPath();
            x.arc(px, py, 1.8, 0, 7);
            x.fill();
          }
        },
        penDraw: "woodpath",
      },
    ],
  },
  {
    // everything that moves on a cycle or carries fire, in one place — the
    // language The Nightworks is written in, near the top where you can
    // find it
    title: "MOVING & FIRE",
    items: [
      {
        label: "conveyor belt",
        preview: "conveyor",
        keywords: "moving platform transport crate chutes moving floor",
        icon: (x) => {
          x.fillStyle = "#485765";
          x.fillRect(1, 4, 16, 11);
          x.fillStyle = "#ffb52c";
          x.fillRect(1, 4, 16, 2);
          x.fillRect(1, 13, 16, 2);
          glyph(x, "→", "#ffffff");
        },
        make: at => makePlatform("conveyor", at.toArray()),
      },
      {
        label: "moving platform",
        preview: "mover",
        keywords: "mover moving platform ferry slide travel",
        icon: (x) => {
          x.fillStyle = "#8a96c8";
          x.fillRect(3, 8, 12, 3);
          x.strokeStyle = "#c8d4ff";
          x.lineWidth = 1.2;
          x.beginPath();
          x.moveTo(2, 5);
          x.lineTo(16, 5);
          x.stroke();
          glyph(x, "↔", "#c8d4ff");
        },
        make: at => makePlatform("mover", at.toArray()),
      },
      ...(["lift", "pickupLift", "orbit", "turntable", "movingWall"] as const).map((type): PalItem => ({
        label: platformPresets[type].label.toLowerCase(),
        keywords: "mover moving platform " + ({
          lift: "elevator up down vertical", pickupLift: "elevator split opening panels collect rider", orbit: "circle circular wheel ellipse",
          turntable: "spin rotate rotating turntable", movingWall: "barrier slide wall",
        }[type]),
        preview: type,
        icon: x => glyph(x, { lift: "↕", pickupLift: "⇈", orbit: "◯", turntable: "↻", movingWall: "⇆" }[type], "#9de2ff"),
        make: at => makePlatform(type, at.toArray()),
      })),
      {
        label: "fire ferry",
        icon: (x) => {
          x.fillStyle = "#5a4632"; // warm iron deck
          x.fillRect(3, 10, 12, 3);
          x.fillStyle = "#ff9a2c"; // the brazier riding it
          x.beginPath();
          x.moveTo(9, 2);
          x.lineTo(11.8, 9);
          x.lineTo(6.2, 9);
          x.closePath();
          x.fill();
          glyph(x, "↔", "#ffd08a");
        },
        preview: "fireFerry",
        make: at => makePlatform("fireFerry", at.toArray()),
      },
      {
        label: "fire lift",
        icon: (x) => {
          x.fillStyle = "#5a4632";
          x.fillRect(3, 12, 12, 3);
          x.fillStyle = "#ff9a2c";
          x.beginPath();
          x.moveTo(9, 4);
          x.lineTo(11.8, 11);
          x.lineTo(6.2, 11);
          x.closePath();
          x.fill();
          glyph(x, "↕", "#ffd08a");
        },
        preview: "fireLift",
        make: at => makePlatform("fireLift", at.toArray()),
      },
      {
        label: "moving rail",
        icon: (x) => {
          x.strokeStyle = "#c8d4e2";
          x.lineWidth = 2;
          x.beginPath();
          x.moveTo(2, 6);
          x.lineTo(16, 6);
          x.stroke();
          x.lineWidth = 1.5;
          x.beginPath();
          x.moveTo(5, 6);
          x.lineTo(5, 12);
          x.moveTo(13, 6);
          x.lineTo(13, 12);
          x.stroke();
          glyph(x, "↔", "#8ac8ff");
        },
        ...elementItem("movingRail"),
      },
      {
        label: "floating rail", ...elementItem("floatingRail", "water log drift"),
        icon: x => { box(x, "#286f7e", "#55cbe5"); glyph(x, "↔", "#a7f7ff"); },
      },
      {
        label: "rotating rail", ...elementItem("turningRail", "spin pivot turning grind"),
        icon: x => glyph(x, "↻", "#e4d17a"),
      },
      {
        label: "fire head", ...elementItem("firetiki", "flame tiki turret hazard"),
        icon: x => { box(x, "#ae4732", "#ffc14e"); glyph(x, "♨", "#fff2c4"); },
      },
      {
        label: "torch",
        icon: (x) => {
          x.fillStyle = "#3a3330"; // post
          x.fillRect(8, 8, 2, 8);
          x.fillStyle = "#ff9a2c"; // flame
          x.beginPath();
          x.moveTo(9, 1);
          x.lineTo(12.5, 8);
          x.lineTo(5.5, 8);
          x.closePath();
          x.fill();
          x.fillStyle = "#fff0b0";
          x.beginPath();
          x.moveTo(9, 3.5);
          x.lineTo(10.8, 8);
          x.lineTo(7.2, 8);
          x.closePath();
          x.fill();
        },
        ...elementItem("torch"),
      },
      {
        label: "vanishing pad",
        preview: "phasepad",
        keywords: "phase pad phasepad vanish vanishing disappearing timed platform blink alternate",
        icon: (x) => {
          x.fillStyle = "#9a7f5c"; // the solid half
          x.fillRect(1, 8, 8, 4);
          x.strokeStyle = "#4a6a8c"; // the ghost half
          x.lineWidth = 1;
          x.strokeRect(9.5, 8.5, 7, 3);
          glyph(x, "◐", "#ffd08a");
        },
        // (dropped beside another pad, it takes the next turn of that pad's
        // clock: see Editor.takeNextTimedTurn)
        make: at => makePlatform("phasepad", at.toArray()),
      },
      {
        label: "retracting step",
        preview: "slotstep",
        keywords: "slot step slotstep withdraw withdrawing retract retracting sliding wall platform",
        icon: (x) => {
          x.fillStyle = "#2c2a2a"; // the wall and its slot
          x.fillRect(1, 3, 4, 12);
          x.fillStyle = "#b48a58"; // the step, half out
          x.fillRect(5, 8, 9, 3);
          x.strokeStyle = "#e2a640";
          x.lineWidth = 1;
          x.beginPath();
          x.moveTo(16, 9.5);
          x.lineTo(12.5, 7.5);
          x.moveTo(16, 9.5);
          x.lineTo(12.5, 11.5);
          x.stroke();
        },
        make: at => makePlatform("slotstep", at.toArray()),
      },
    ],
  },
  {
    title: "TRIGGERED PLATFORMS",
    items: (["arrivalPlatform", "withdrawWall", "temporaryPlatform", "burstFloor"] as const).map((type): PalItem => ({
      label: elementPresets[type].label.toLowerCase(),
      ...elementItem(type, {
        arrivalPlatform: "arrive raise lift pop up appear deck",
        withdrawWall: "withdraw retract opening door gate barrier",
        temporaryPlatform: "appear vanish timed disappearing deck",
        burstFloor: "collapse breaking shatter fall away deck",
      }[type]),
      icon: x => {
        x.fillStyle = type === "burstFloor" ? "#ff996d" : "#72e6ba";
        if (type === "withdrawWall") x.fillRect(2, 2, 4, 14);
        else if (type === "burstFloor") {
          x.fillRect(1, 5, 5, 4); x.fillRect(7, 11, 4, 4); x.fillRect(12, 5, 5, 4);
          return;
        } else x.fillRect(1, 13, 16, 4);
        glyph(x, type === "withdrawWall" ? "→" : type === "arrivalPlatform" ? "↑" : "↕", "#d3f5ff");
      },
    })),
  },
  {
    title: "CAMERA",
    items: [
      {
        label: "follow camera", ...elementItem("cameraView", "view camera lens shot zone"),
        icon: x => {
          x.fillStyle = "#ee87cf"; x.fillRect(1, 4, 10, 10);
          x.beginPath(); x.moveTo(12, 7); x.lineTo(17, 4); x.lineTo(17, 14); x.lineTo(12, 11); x.fill();
          x.fillStyle = "#4f335f"; x.fillRect(3, 6, 5, 4);
        },
      },
      {
        label: "camera turn", ...elementItem("cameraTurn", "view yaw turn rotate steering zone"),
        icon: x => glyph(x, "↻", "#ee87cf"),
      },
      {
        label: "cam node",
        icon: (x) => {
          x.fillStyle = "#ff5ad2";
          x.beginPath();
          x.moveTo(9, 2);
          x.lineTo(15, 9);
          x.lineTo(9, 16);
          x.lineTo(3, 9);
          x.closePath();
          x.fill();
          x.strokeStyle = "#ff8ae0";
          x.lineWidth = 1.5;
          x.beginPath();
          x.moveTo(9, 9);
          x.lineTo(17, 9);
          x.stroke();
        },
        ...elementItem("camnode"),
      },
      {
        label: "travel zone",
        icon: (x) => {
          x.strokeStyle = "#9a6cff";
          x.fillStyle = "rgba(154,108,255,0.25)";
          x.lineWidth = 1.5;
          x.fillRect(2, 5, 14, 9);
          x.strokeRect(2, 5, 14, 9);
          glyph(x, "→", "#c9b2ff");
        },
        ...elementItem("zone", "side scroll direction"),
      },
      {
        label: "side-scrolling zone", ...elementItem("sideZone", "east west play line side on"),
        icon: x => { x.fillStyle = "#6249ba"; x.fillRect(1, 4, 16, 10); glyph(x, "↔", "#e8eaff"); },
      },
    ],
  },
  {
    title: "FOES",
    items: [
      ...ENEMY_KINDS.map((kind):PalItem=>({
        label: ENEMY_NAMES[kind],
        preview: "enemy",
        keywords: `enemy ${kind}`,
        make: at => makeEnemy(kind, [at.x, at.y + enemyOffset(kind), at.z]),
      })),
      {
        label: "Grindosaurus · moving spine",
        ...elementItem("grindosaurus", "enemy moving grind rail"),
      },
    ],
  },
  {
    title: "HAZARDS & THINGS",
    items: [
      {
        label: "thorn cluster",
        ...elementItem("thorn", "spikes thorns brambles"),
        icon: x => {
          x.fillStyle = THORN_DEFAULT_COLOR;
          x.beginPath(); x.moveTo(1,15); x.lineTo(3,5); x.lineTo(6,12); x.lineTo(9,1);
          x.lineTo(12,12); x.lineTo(16,5); x.lineTo(17,15); x.fill();
        },
      },
      {
        label: "crusher",
        icon: (x) => {
          x.fillStyle = "#8f8f98";
          x.fillRect(3, 2, 12, 7);
          glyph(x, "↓", "#2a2a30");
        },
        ...elementItem("crusher"),
      },
      {
        label: "boulder",
        icon: (x) => {
          x.fillStyle = "#a08a70";
          x.beginPath();
          x.arc(9, 8, 5, 0, Math.PI * 2);
          x.fill();
          glyph(x, "↕", "#3a2f26");
        },
        ...elementItem("stone"),
      },
      {
        label: "triggered boulder", ...elementItem("routedStone", "rolling rock route nodes path chase"),
        icon: x => {
          x.fillStyle = "#d49e6b"; x.beginPath(); x.arc(6, 7, 5, 0, Math.PI * 2); x.fill();
          x.strokeStyle = "#ffdf99"; x.lineWidth = 1.5;
          x.beginPath(); x.moveTo(2, 14); x.lineTo(10, 14); x.lineTo(16, 8);
          x.lineTo(12, 8); x.moveTo(16, 8); x.lineTo(16, 12); x.stroke();
        },
      },
      {
        label: "pendulum",
        icon: (x) => {
          x.strokeStyle = "#6a7078";
          x.lineWidth = 1.5;
          x.beginPath();
          x.moveTo(9, 2);
          x.lineTo(13, 11);
          x.stroke();
          x.fillStyle = "#565c66";
          x.beginPath();
          x.arc(13.5, 13, 3, 0, 7);
          x.fill();
        },
        ...elementItem("pendulum", "chain grab swinging ball"),
      },
      {
        label: "trampoline pad",
        preview: "trampoline",
        keywords: "bounce platform spring",
        icon: (x) => {
          box(x, "#ff8a2b", "#7b2e00");
          glyph(x, "↑", "#fff2c7");
        },
        make: at => makePlatform("trampoline", [at.x, at.y + .45, at.z]),
      },
      {
        label: "speed pad",
        preview: "speedpad",
        keywords: "boost platform",
        icon: (x) => {
          box(x, "#2bdfff", "#07546a");
          glyph(x, "»", "#ffffff");
        },
        make: at => makePlatform("speedpad", [at.x, at.y + .3, at.z]),
      },
      {
        label: "trick gate",
        icon: (x) => {
          x.strokeStyle = "#54dfff";
          x.lineWidth = 3;
          x.beginPath();
          x.arc(9, 9, 6, 0, 7);
          x.stroke();
          glyph(x, "F", "#ff75a6");
        },
        ...elementItem("trickgate"),
      },
      {
        label: "trick rail",
        icon: (x) => {
          x.strokeStyle = "rgba(84,223,255,0.45)";
          x.lineWidth = 2.5;
          x.beginPath();
          x.moveTo(2, 7);
          x.lineTo(16, 7);
          x.stroke();
          glyph(x, "F", "#ff75a6");
        },
        ...elementItem("trickrail"),
      },
      {
        label: "return portal",
        icon: (x) => {
          x.strokeStyle = "#9f72ff";
          x.lineWidth = 3;
          x.beginPath();
          x.ellipse(9, 9, 5.5, 7, 0, 0, 7);
          x.stroke();
          glyph(x, "↪", "#efe8ff");
        },
        ...elementItem("returnportal"),
      },
      {
        label: "wumpa",
        icon: (x) => {
          x.fillStyle = "#ff9028";
          x.beginPath();
          x.arc(9, 10, 5, 0, 7);
          x.fill();
          x.fillStyle = "#3a9a4a";
          x.fillRect(8, 3, 2, 3);
        },
        ...elementItem("wumpa"),
      },
      {
        label: "coloured gem",
        ...elementItem("colouredgem", "colored gem secret hidden exploration"),
        icon: x => glyph(x, "◆", "#ffda44"),
      },
      {
        label: "crystal",
        icon: (x) => {
          x.fillStyle = "#c83af0";
          x.beginPath();
          x.moveTo(9, 2);
          x.lineTo(14, 9);
          x.lineTo(9, 16);
          x.lineTo(4, 9);
          x.closePath();
          x.fill();
        },
        ...elementItem("crystal"),
      },
      {
        label: "finish gate",
        icon: (x) => {
          x.fillStyle = "#d8d8d8";
          x.fillRect(3, 4, 2, 12);
          x.fillRect(13, 4, 2, 12);
          for (let i = 0; i < 4; i++) {
            x.fillStyle = i % 2 === 0 ? "#e8e8e8" : "#20242c";
            x.fillRect(5 + i * 2, 4, 2, 3);
          }
        },
        ...elementItem("gate", "exit portal doorway finish line warp pad"),
      },
      {
        label: "tt clock",
        icon: (x) => {
          x.fillStyle = "#e8b53a";
          x.fillRect(8, 2, 2, 3);
          x.beginPath();
          x.arc(9, 10, 6, 0, 7);
          x.fill();
          x.fillStyle = "#f4efdf";
          x.beginPath();
          x.arc(9, 10, 4.2, 0, 7);
          x.fill();
          x.strokeStyle = "#3a3020";
          x.lineWidth = 1.5;
          x.beginPath();
          x.moveTo(9, 10);
          x.lineTo(9, 7);
          x.moveTo(9, 10);
          x.lineTo(12, 10);
          x.stroke();
        },
        ...elementItem("clock"),
      },
      {
        label: "combo orb",
        icon: (x) => {
          x.fillStyle = "rgba(70,232,130,0.4)";
          x.fillRect(6, 2, 6, 15);
          x.fillRect(2, 7, 15, 6);
          x.fillStyle = "#46e882";
          x.fillRect(7, 3, 4, 13);
          x.fillRect(3, 8, 13, 4);
        },
        ...elementItem("comboorb"),
      },
    ],
  },
  {
    title: "WORLD",
    items: [
      {
        label: "campaign map",
        icon: x => glyph(x, "◎", "#86e3ae"),
        make: at => ({ t: "worldmap", p: [at.x, at.y, at.z] }),
      },
      {
        label: "bonus entrance",
        icon: x => glyph(x, "?", "#ffbd67"),
        ...elementItem("bonusplatform"),
      },
      {
        label: "one-way board trip", ...elementItem("boardTrip", "dismount eject threshold checkpoint line"),
        icon: x => glyph(x, "⇥", "#ffb54b"),
      },
      {
        label: "ragdoll zone",
        icon: x => glyph(x, "↯", "#e7a5ff"),
        ...elementItem("tumblezone"),
      },
      {
        label: "lightning",
        icon: x => glyph(x, "ϟ", "#74ecff"),
        ...elementItem("bolt", "storm"),
      },
      {
        label: "coast safety wall",
        icon: x => glyph(x, "∣", "#86d9ee"),
        ...elementItem("coastwall", "invisible barrier"),
      },
      {
        label: "editable mesh",
        icon: x => glyph(x, "△", "#b4e9c7"),
        make: at => ({
          t: "mesh", p: [at.x, at.y, at.z],
          vertices: [-3, 0, 3, 3, 0, 3, -3, 1, -3, 3, 2, -3],
          indices: [0, 1, 2, 2, 1, 3], doubleSided: true, color: "#7baa65",
        }),
      },
    ],
  },
  {
    title: "SCENERY",
    // Built straight off DECOR_KINDS (less RETIRED_DECOR), so a prop added to the game shows up in
    // the add panel the same day. Defaults match what the hand-coded levels
    // plant, so dropping one in looks like the ones already there.
    items: DECOR_KINDS.filter((k) => !RETIRED_DECOR.has(k)).map((k) => ({
      label: DECOR_LABELS[k],
      icon: DECOR_ICONS[k],
      make: (at: { x: number; y: number; z: number }) => ({
        t: "decor" as const,
        dkind: k,
        p: [at.x, at.y, at.z] as [number, number, number],
        ...DECOR_DEFAULTS[k],
      }),
    })),
  },
];

const CRATE_KINDS = [
  "wood",
  "bouncy",
  "metalbounce",
  "metal",
  "nitro",
  "tnt",
  "life",
  "multihit",
  "empty",
  "bang",
  "nitrobang",
] as const;

// components that grow draggable resize handles on double-click
const RESIZABLE = new Set([
  "platform",
  "thorn",
  "rock",
  "wall",
  "wallpath",
  "pit",
  "crumble",
  "crusher",
  "mover",
  "conveyor",
  "phasepad",
  "slotstep",
  "spinbridge",
  "ramp",
  "rail",
  "trickrail",
  "rope",
  "zone",
  "vertramp",
  "enemy",
  "pendulum",
  "ropeswing",
  "ladder",
  "ropeladder",
  "rigging",
  "trampoline",
  "speedpad",
  "trickgate",
  "returnportal",
  "woodpath",
  "terrain",
  "worldmap",
  "tumblezone",
  "coastwall",
]);

// A resize handle: lives at `pos`, drags along `dir` (world space, outward),
// and `apply` rewrites the component from its grab-time snapshot given the
// travel distance — pure from `orig`, so re-applying while dragging is stable.
interface HandleDef {
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  apply?: (orig: CustomComponent, c: CustomComponent, d: number) => void;
  motion?: boolean; // travel endpoint or orbit radius
  vtx?: number; // polygon vertex index: drags on the ground plane instead of an axis
}
// A group-scale gizmo handle: sits at a normalized spot on the selection's
// bounding box (0=min, 0.5=center, 1=max per axis) and scales the axes in `ax`
// about the OPPOSITE side. Corners scale X+Z (proportional by default, Shift =
// free); edges scale one ground axis; the top handle scales Y off the floor.
interface GizmoHandle {
  nx: number;
  ny: number;
  nz: number;
  ax: ("x" | "y" | "z")[];
  corner: boolean;
}
const GIZMO_HANDLES: GizmoHandle[] = [
  // ground corners (scale width + depth)
  { nx: 0, ny: 0, nz: 0, ax: ["x", "z"], corner: true },
  { nx: 1, ny: 0, nz: 0, ax: ["x", "z"], corner: true },
  { nx: 0, ny: 0, nz: 1, ax: ["x", "z"], corner: true },
  { nx: 1, ny: 0, nz: 1, ax: ["x", "z"], corner: true },
  // ground edges (single axis)
  { nx: 0.5, ny: 0, nz: 0, ax: ["z"], corner: false },
  { nx: 0.5, ny: 0, nz: 1, ax: ["z"], corner: false },
  { nx: 0, ny: 0, nz: 0.5, ax: ["x"], corner: false },
  { nx: 1, ny: 0, nz: 0.5, ax: ["x"], corner: false },
  // top (height)
  { nx: 0.5, ny: 1, nz: 0.5, ax: ["y"], corner: false },
];
const HANDLE_GEO = new THREE.BoxGeometry(0.55, 0.55, 0.55);
// invisible fat hit-sphere around every handle: click targets stay forgiving
// even when the visible box is a few pixels at distance
const HANDLE_HIT_GEO = new THREE.SphereGeometry(1.0, 8, 6);
const NODE_COLOR = 0xffd75e; // resting node
const NODE_SEL_COLOR = 0x4da6ff; // selected node (Figma blue)

// MOVE GIZMO (Maya-style translate manipulator): one arrow per world axis plus
// a centre box for free movement. Drag an arrow and the piece travels on that
// axis and nothing else, which is the only way to nudge depth in a 3D view
// without the camera fighting you. Held Shift snaps to whole units.
const MOVE_AXES = [
  { ax: "x" as const, dir: new THREE.Vector3(1, 0, 0), color: 0xff5566 },
  { ax: "y" as const, dir: new THREE.Vector3(0, 1, 0), color: 0x62dd62 },
  { ax: "z" as const, dir: new THREE.Vector3(0, 0, 1), color: 0x4d95ff },
];
const MOVE_SHAFT_GEO = new THREE.CylinderGeometry(0.035, 0.035, 1, 8);
MOVE_SHAFT_GEO.translate(0, 0.5, 0); // grow from the origin, not about it
const MOVE_TIP_GEO = new THREE.ConeGeometry(0.11, 0.3, 12);
MOVE_TIP_GEO.translate(0, 1.15, 0);
const MOVE_HIT_GEO = new THREE.CylinderGeometry(0.19, 0.19, 1.3, 6);
MOVE_HIT_GEO.translate(0, 0.65, 0);
const MOVE_CENTRE_GEO = new THREE.BoxGeometry(0.17, 0.17, 0.17);
const MOVE_CENTRE_HIT_GEO = new THREE.BoxGeometry(0.34, 0.34, 0.34);
const MOVE_GIZMO_PX = 96; // on-screen length of an arrow, held constant with distance

// grid rounding + structural copies, used all over the editor
const snapHalf = (v: number): number => Math.round(v * 2) / 2;
const deepClone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
// `to` is a spot in the world the player comes out at, and belongs to its piece.
const hasReturnSpot = (c: CustomComponent): boolean => c.t === "returnportal" || c.t === "bonusplatform" || c.outOfBounds === true;

// These fields are world anchors owned by the piece, not independent objects.
// Keep them attached through every move path, including copies and cancellation.
export function setComponentPosition(c: CustomComponent, p: CustomComponent["p"]): void {
  const delta = p.map((v, i) => v - c.p[i]);
  if (hasReturnSpot(c) && c.to)
    c.to = c.to.map((v, i) => v + delta[i]) as CustomComponent["p"];
  if (c.t === "camnode" && c.cameraView)
    for (const key of ["cameraPosition", "cameraTarget"] as const)
      if (c[key]) c[key] = c[key]!.map((v, i) => v + delta[i]) as CustomComponent["p"];
  if (c.t === "woodpath" && c.supportBaseY !== undefined) c.supportBaseY += delta[1];
  if (c.t === "platform" && c.shoreSeaLevel !== undefined) c.shoreSeaLevel += delta[1];
  if(c.bridgeSpan)c.bridgeSpan=c.bridgeSpan.map(a=>a.map((v,i)=>v+delta[i])) as NonNullable<CustomComponent["bridgeSpan"]>;
  moveSetPiece(c, ([x, y, z]) => [x + delta[0], y + delta[1], z + delta[2]]);
  c.p = [...p];
}

const singletonTypes = ["crystal", "gate", "clock", "comboorb", "worldmap", "bonusplatform"] as const;

// Preferences must never prevent editing or exporting when storage is blocked/full.
const editorStorage = {
  getItem(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } },
  setItem(key: string, value: string): void { try { localStorage.setItem(key, value); } catch { /* optional preference */ } },
  removeItem(key: string): void { try { localStorage.removeItem(key); } catch { /* optional preference */ } },
};


/**
 * Horizontal affine-scale metrics for a path authored as relative X/Z knots.
 *
 * A wood path rebuilds every cross-section perpendicular to its transformed
 * centreline. Under a non-uniform world scale, simply scaling that width by
 * `(sx + sz) / 2` is wrong: a diagonal path would grow too wide because the
 * transformed old normal also contains a component along the new tangent.
 * Projecting it onto the new normal gives, on a smooth unbanked segment,
 *
 *     widthScale = det(scale) / |scale * unitTangent|.
 *
 * Linear knots use the outgoing segment (the last knot uses the incoming one),
 * exactly like buildWoodPath's segment selection. Spline knots use the same
 * centripetal Catmull-Rom and parameter-space tangents as the runtime. Arc
 * length is measured from the same runtime-density samples in either mode.
 */
function pathScaleMetrics(
  pts: NonNullable<CustomComponent["pts"]>,
  curve: CustomComponent["curve"],
  sx: number,
  sy: number,
  sz: number,
  closed = false,
): { normalAt: number[]; lengthScale: number } {
  const EPS = 1e-8;
  const knotsAt = (
    scaleX: number,
    scaleY: number,
    scaleZ: number,
  ): THREE.Vector3[] =>
    pts.map(
      (point) =>
        new THREE.Vector3(
          point[0] * scaleX,
          (point[3] ?? 0) * scaleY,
          point[1] * scaleZ,
        ),
    );
  const fallbackTangent = (
    knots: THREE.Vector3[],
    index: number,
  ): THREE.Vector3 => {
    if (closed && knots.length > 2) {
      for (let offset = 1; offset < knots.length; offset++) {
        const before = knots[(index - offset + knots.length) % knots.length];
        const after = knots[(index + offset) % knots.length];
        const tangent = after.clone().sub(before);
        if (tangent.lengthSq() > EPS * EPS) return tangent.normalize();
      }
    }
    // Linear runtime frames choose the outgoing segment at every knot except
    // the last. Skip zero-length duplicates without changing that direction.
    for (let after = index + 1; after < knots.length; after++) {
      const tangent = knots[after].clone().sub(knots[index]);
      if (tangent.lengthSq() > EPS * EPS) return tangent.normalize();
    }
    for (let before = index - 1; before >= 0; before--) {
      const tangent = knots[index].clone().sub(knots[before]);
      if (tangent.lengthSq() > EPS * EPS) return tangent.normalize();
    }
    return new THREE.Vector3(0, 0, -1);
  };
  const splineFor = (knots: THREE.Vector3[]): THREE.CatmullRomCurve3 | null =>
    curve === "spline" && knots.length >= 3
      ? new THREE.CatmullRomCurve3(knots, closed, "centripetal", 0.35)
      : null;
  const tangentsAt = (knots: THREE.Vector3[]): THREE.Vector3[] => {
    const spline = splineFor(knots);
    if (!spline) return knots.map((_, index) => fallbackTangent(knots, index));
    return knots.map((_, index) => {
      const tangent = spline.getTangent(index / (closed ? knots.length : knots.length - 1));
      return tangent.lengthSq() > EPS * EPS
        ? tangent.normalize()
        : fallbackTangent(knots, index);
    });
  };
  const sampledArc = (knots: THREE.Vector3[]): number => {
    let polyLength = 0;
    for (let index = 1; index < knots.length; index++)
      polyLength += knots[index].distanceTo(knots[index - 1]);
    if (closed && knots.length > 2)
      polyLength += knots[0].distanceTo(knots[knots.length - 1]);
    if (polyLength <= EPS) return 0;
    const sampleCount = THREE.MathUtils.clamp(
      Math.ceil(polyLength / 0.65),
      2,
      8192,
    );
    const spline = splineFor(knots);
    let previous: THREE.Vector3 | null = null;
    let arc = 0;
    for (let index = 0; index <= sampleCount; index++) {
      const t = index / sampleCount;
      let center: THREE.Vector3;
      if (spline) center = spline.getPoint(t);
      else {
        const segmentCount = closed ? knots.length : knots.length - 1;
        const knotF = t * segmentCount;
        const segment = Math.min(segmentCount - 1, Math.floor(knotF));
        const local = Math.min(1, knotF - segment);
        center = knots[segment].clone().lerp(knots[(segment + 1) % knots.length], local);
      }
      if (previous) arc += center.distanceTo(previous);
      previous = center;
    }
    return arc;
  };

  const rightAt = (forward: THREE.Vector3, bank: number): THREE.Vector3 => {
    const stableForward = forward.clone();
    // Match buildWoodPath's near-vertical guard so the editor and runtime pick
    // the same stable horizontal side axis.
    if (Math.abs(stableForward.y) > 0.98) stableForward.z += 0.02;
    stableForward.normalize();
    const flatRight = new THREE.Vector3()
      .crossVectors(new THREE.Vector3(0, 1, 0), stableForward)
      .normalize();
    const flatUp = new THREE.Vector3()
      .crossVectors(stableForward, flatRight)
      .normalize();
    return flatRight
      .multiplyScalar(Math.cos(bank))
      .addScaledVector(flatUp, Math.sin(bank))
      .normalize();
  };

  const sourceKnots = knotsAt(1, 1, 1);
  const transformedKnots = knotsAt(sx, sy, sz);
  const sourceTangents = tangentsAt(sourceKnots);
  const transformedTangents = tangentsAt(transformedKnots);
  const normalAt = pts.map((_, index) => {
    const bank = THREE.MathUtils.degToRad(pts[index][4] ?? 0);
    const sourceRight = rightAt(sourceTangents[index], bank);
    const rebuiltRight = rightAt(transformedTangents[index], bank);
    // Project the affine transform of the original banked right vector onto
    // the right vector the transformed procedural path will actually rebuild;
    // discard tangent/up shear that a scalar per-knot width cannot represent.
    const scaledRight = sourceRight.multiply(
      new THREE.Vector3(sx, sy, sz),
    );
    return Math.abs(scaledRight.dot(rebuiltRight));
  });

  const sourceLength = sampledArc(sourceKnots);
  const transformedLength = sampledArc(transformedKnots);
  return {
    normalAt,
    lengthScale:
      sourceLength > EPS
        ? transformedLength / sourceLength
        : (Math.abs(sx) + Math.abs(sz)) / 2,
  };
}

export class Editor {
  active = false;
  // One editing session and history. The camera choice only changes how
  // we look at the world and which pointer gestures belong to the viewport.
  private playtest?: PlaytestTargets;
  private playerView = false;
  private toolsVisible = true;
  private courseLabel?: HTMLElement;
  private readonly guides = new Set<THREE.Object3D>();
  private numberSetters = new WeakMap<HTMLInputElement, (value: number) => void>();
  private playButton?: HTMLButtonElement;
  private saveButton?: HTMLButtonElement;
  private findPiece?: HTMLInputElement;
  private playtestEntry?: LevelEntry;
  private sessionOnly = false;
  private playPick?: { x: number; y: number; id: number };
  private liveCrateY?: HTMLInputElement;
  private motionGuide?: THREE.LineSegments;
  private timingDisplay?: (time: number) => void;
  private placementControls?: PlacementControls;
  private placement?: { piece: CustomComponent; mesh: THREE.Mesh; guide?: THREE.LineSegments };
  private lastAim?: { canvas: { x: number; y: number }; hit: ReturnType<Editor["pickHit"]> };
  private nextHover = 0;
  private renderState: ReturnType<PlaytestTargets["renderState"]> | "pending" = "none";
  private readonly submitted = new Set<number>();
  private lastDraw?: ReadonlySet<number>;
  targetId = DEFAULT_LEVEL_ID; // the user level this session edits
  private targetName = ""; // its menu name — what the rename field shows
  private initialTargetId = DEFAULT_LEVEL_ID;
  private initialTargetName = "";
  private initialJson = "";
  private pristineBuiltin = false;
  private registryChanged = false;
  private forkOnFirstCommit = false;
  private forkedLevelId: string | null = null;
  private nameInput: HTMLInputElement | null = null;
  private skySelect: HTMLSelectElement | null = null;
  private medalTimeInputs: Partial<Record<TimeMedal, HTMLInputElement>> = {};
  private resetBtn: HTMLButtonElement | null = null;
  private delBtn: HTMLButtonElement | null = null;
  private importSerial = 0;
  private statusEl: HTMLElement | null = null;
  private undoButton: HTMLButtonElement | null = null;
  private redoButton: HTMLButtonElement | null = null;
  private environment: EditorEnvironment | null = null;
  private numberGetters = new WeakMap<HTMLInputElement, () => number>();
  data: CustomLevelData;
  // SELECTION is an ordered set of component indices; the LAST one is the
  // primary (it drives the props panel, snapping, and align actions).
  private sel: number[] = [];
  private camera: THREE.PerspectiveCamera;
  private dom: HTMLElement;
  private scene: THREE.Scene;
  private getLevel: () => Level;
  private hooks: Hooks;
  private controls: OrbitControls | null = null;
  private playCamera: {
    position: THREE.Vector3;
    up: THREE.Vector3;
    quaternion: THREE.Quaternion;
    fov: number;
    zoom: number;
    near: number;
    far: number;
    aspect: number;
  } | null = null;
  // double-click a layer row -> glide the camera to that piece (see focusOnBox)
  private focusAnim: {
    fromP: THREE.Vector3;
    toP: THREE.Vector3;
    fromT: THREE.Vector3;
    toT: THREE.Vector3;
    start: number;
  } | null = null;
  private panel!: HTMLElement;
  private propsEl!: HTMLElement;
  // right-panel tabs: selection vs project (level/file/help)
  private selPane: HTMLElement | null = null;
  private projPane: HTMLElement | null = null;
  private tabSelBtn: HTMLButtonElement | null = null;
  private tabProjBtn: HTMLButtonElement | null = null;
  private panelTab: "sel" | "proj" = "sel";
  private activePop: "add" | "layers" | "" = "";
  private inspectorVisible = true;
  private tabInspector: HTMLButtonElement | null = null;
  private compactViewport(): boolean { return (window.innerWidth || this.dom?.clientWidth || 1024) <= 720; }

  private syncDockLayout(): void {
    const visible = this.active && (!this.playtest || this.toolsVisible) && this.inspectorVisible && !(this.compactViewport() && this.activePop);
    this.panel.style.display = visible ? "flex" : "none";
    this.tabInspector?.setAttribute("aria-expanded", String(!!visible));
    this.tabInspector?.classList.toggle("ed-tab-on", !!visible);
    if (this.tabInspector) this.tabInspector.title = visible ? "Hide inspector to work on the canvas" : `Show ${this.panelTab === "proj" ? "project" : "selection"} inspector`;
  }

  private toggleInspector(): void {
    this.cancelScrub?.();
    this.rollbackActiveGesture(true);
    const wasVisible = this.inspectorVisible && !(this.compactViewport() && this.activePop);
    this.inspectorVisible = !wasVisible;
    if (this.inspectorVisible && this.compactViewport()) this.setPop("");
    this.syncDockLayout();
  }
  private raycaster = new THREE.Raycaster();
  // 2D work views: X/Y/Z lock the camera flat down an axis (pan/zoom only)
  // and drags move in the two visible axes; '3d' is the free orbit view.
  private viewMode: "3d" | "x" | "y" | "z" = "3d";
  private saved3D: { p: THREE.Vector3; t: THREE.Vector3; fov: number } | null =
    null;
  private viewBtns: Partial<Record<"x" | "y" | "z" | "3d", HTMLButtonElement>> =
    {};
  private pointer = new THREE.Vector2();
  private selBoxes: THREE.Box3Helper[] = [];
  private spawnMarker: THREE.Group | null = null;
  private mineGuide?: THREE.LineSegments;
  private pursuitGuide?: THREE.LineSegments;
  private towGuide?: THREE.LineSegments;
  private roadGuide?: THREE.LineSegments;
  private forkGuide?: THREE.LineSegments;
  private snap = true;
  // drag state — a grab on any selected component moves the WHOLE selection
  private dragging = false;
  private dragPlane = new THREE.Plane();
  private dragStart = new THREE.Vector3(); // plane hit at drag start
  private dragOrig: [number, number, number] = [0, 0, 0]; // grabbed comp at drag start
  private dragSel: { idx: number; p: [number, number, number] }[] = [];
  private dragAddedFrom: number | null = null;
  private dragGroupsBefore: CustomGroup[] | null = null;
  private dragSourceJson: string | null = null;
  private dragSelectionBefore: number[] | null = null;
  private downAt: { x: number; y: number } | null = null;
  // marquee (shift-drag on empty space): screen-space rubber band
  private marquee: { x0: number; y0: number; x1: number; y1: number } | null =
    null;
  private marqueeEl: HTMLDivElement | null = null;
  // copy/paste — survives entering/leaving the editor within a session
  private clipboard: CustomComponent[] = [];
  private clipboardGroups: CustomGroup[] = [];
  private pasteBump = 0;
  private lastPasteKey = "";
  private hoverAt = 0;
  // nudge coalescing: a burst of arrow taps is ONE undo step
  private lastCoalesce = "";
  private lastCommitT = 0;
  // outliner (the layers pop-out): every component is a row, groups are
  // expandable nodes. Locks live per component (lk) — locked = untouchable.
  private layersEl: HTMLElement | null = null;
  private closedGroups = new Set<number>(); // collapsed outliner nodes
  private renaming: { kind: "group" | "item"; id: number } | null = null;
  private marqueeAdd = false; // shift-marquee adds; plain marquee replaces
  private marqueeNodes = false; // node mode: the sweep selects NODES of the edited shape
  private camSaveAt = 0;
  private cameraDirty = false;
  private cancelScrub: (() => void) | null = null;
  private releasingCapture = false;
  // One contact owns an edit from down through up/cancel. Other contacts must
  // never replace its grab snapshot or finish its transaction.
  private editPointerId: number | null = null;
  private touchPointers = new Set<number>();
  private touchNavigating = false;
  // PEN TOOL: click-to-draw polygon platforms / pits / walls
  private drawing: {
    t:
      | "platform"
      | "pit"
      | "wall"
      | "wallpath"
      | "rail"
      | "vertramp"
      | "terrain"
      | "woodpath";
    y: number;
    pts: THREE.Vector3[];
  } | null = null;
  private selVtxs = new Set<number>(); // nodes picked in resize mode (shift/cmd adds, marquee sweeps) — props batch-edit their shared values
  private meshVertexIndex = 0;
  private drawVis: THREE.Group | null = null;
  // pop-out side panels (item picker / layers) + view cluster + space-pan
  private popWrap: HTMLElement | null = null;
  private popAdd: HTMLElement | null = null;
  private popLayers: HTMLElement | null = null;
  private tabAdd: HTMLButtonElement | null = null;
  private tabLayers: HTMLButtonElement | null = null;
  private spaceHeld = false;
  // resize-handle state (enter by double-clicking a component)
  private resizeIdx = -1;
  private hdlDefs: HandleDef[] = [];
  private handleGroup: THREE.Group | null = null;
  private handleMeshes: THREE.Mesh[] = []; // visible boxes, one per handle def
  private handleHits: THREE.Mesh[] = []; // invisible fat twins: the forgiving click targets
  private hdlDrag: {
    i: number;
    lineO: THREE.Vector3;
    lineD: THREE.Vector3;
    t0: number;
    orig: CustomComponent;
    source?: CustomComponent; // sparse pre-drag form, used when a gesture cancels
    vtx?: number; // polygon vertex drag: uses `plane` instead of the axis line
    plane?: THREE.Plane;
  } | null = null;
  private lastLiveRebuild = 0;
  private resizeHintShown = false;
  private scaleProp = false; // group-size fields link all axes when ON
  private gizmoHintShown = false;
  // SURFACE SNAP: plain drags rest the grabbed piece on the real geometry
  // under the cursor (raycast), resolving the 2D→3D depth ambiguity. Off =
  // the old fixed-Y ground-plane drag. Persisted per browser.
  private surfaceSnap = editorStorage.getItem("solProtoEdSurfaceSnap") !== "0";
  private dragBottomOffset = 0; // grab-time distance from the grabbed piece's origin down to its base
  // group-scale gizmo (multi-selection bounding-box handles)
  // ---- move gizmo ----
  private moveGroup: THREE.Group | null = null;
  private moveParts: { hit: THREE.Mesh; ax: "x" | "y" | "z" | "c" }[] = [];
  private moveDrag: {
    ax: "x" | "y" | "z" | "c";
    plane: THREE.Plane;
    grab: THREE.Vector3;
    dir: THREE.Vector3;
    orig: { idx: number; p: [number, number, number] }[];
  } | null = null;
  private gizmoGroup: THREE.Group | null = null;
  private gizmoHandles: {
    mesh: THREE.Mesh;
    hit: THREE.Mesh;
    def: GizmoHandle;
  }[] = [];
  private gizmoDrag: {
    def: GizmoHandle;
    anchor: THREE.Vector3;
    ext0: THREE.Vector3; // grab-time box extents (max - min)
    orig: Map<number, CustomComponent>; // snapshot of the selected components
    plane: THREE.Plane;
    grab: THREE.Vector3; // pointer position on the plane at grab
    min0: THREE.Vector3; // grab-time box min
  } | null = null;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    dom: HTMLElement,
    getLevel: () => Level,
    hooks: Hooks,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.dom = dom;
    this.getLevel = getLevel;
    this.hooks = hooks;
    this.data = starterCustomLevel(); // placeholder; enter() loads the real one
    this.buildPanel();
    dom.addEventListener("pointerdown", this.onDown);
    dom.addEventListener("pointermove", this.onMove);
    dom.addEventListener("pointerup", this.onUp);
    dom.addEventListener("pointercancel", this.onPointerCancel);
    dom.addEventListener("lostpointercapture", this.onPointerCancel);
    dom.addEventListener("dblclick", this.onDbl);
    // any manual camera move (orbit/pan on any button, or wheel zoom) cancels a
    // running layer-focus glide so the user is never fighting it
    dom.addEventListener("pointerdown", (event) => {
      this.focusAnim = null;
      if (this.active && !this.playerView && (event.button !== 0 || this.spaceHeld))
        this.cameraDirty = true;
    });
    dom.addEventListener("wheel", () => {
      this.focusAnim = null;
      if (this.active && !this.playerView) this.cameraDirty = true;
    }, {
      passive: true,
    });
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onPointerCancel);
    window.addEventListener("resize", () => {
      if (!this.active) return;
      this.onPointerCancel();
      this.syncDockLayout();
    });
  }

  private beginSession(target: LevelEntry, initialData?: CustomLevelData): void {
    this.targetId = target.id;
    this.targetName = target.name;
    if (this.nameInput) this.nameInput.value = target.name;
    this.data = migrateCustomLevel(
      deepClone(initialData ?? getEditData(target.id)),
    );
    this.initialTargetId = target.id;
    this.initialTargetName = target.name;
    this.initialJson = JSON.stringify(this.data);
    this.pristineBuiltin = isBuiltin(target.id) && !isOverridden(target.id);
    this.registryChanged = false;
    this.forkOnFirstCommit = isBuiltin(target.id) && target.data === undefined;
    this.forkedLevelId = null;
    this.closedGroups.clear();
    this.syncSkySelect();
    this.syncFileButtons();
    // fresh history per target: switching levels must not undo across them
    this.lastCommitted = this.initialJson;
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.lastCoalesce = "";
    this.lastCommitT = 0;
    this.syncHistoryButtons();
  }

  get inspectingPlaytest(): boolean { return !!this.playtest; }
  get playtestLevel(): Level | undefined { return this.playtest?.level; }
  get view(): EditorView { return this.playerView ? "player" : this.viewMode; }
  get pendingEdits(): boolean { return !!this.playtest && this.lastCommitted !== this.playtest.saved; }

  private bindPlaytest(player: Player): void {
    const level = this.hooks.playLevel?.() ?? this.getLevel();
    this.playtest = new PlaytestTargets(level, player, this.hooks.playtestChanged, this.lastCommitted, this.forkOnFirstCommit);
    this.playtestEntry = getUserLevels().find(e => e.id === this.targetId);
    this.panel.dataset.playtest = "true";
    this.syncHistoryButtons();
  }

  retargetPlaytest(): void {
    if (!this.playtest) return;
    this.cancelPlacement();
    this.lastAim = undefined;
    this.lastDraw = undefined;
    this.sessionOnly = !userLevelStorageHealthy();
    this.bindPlaytest(this.playtest.player);
    this.updatePlaytestStatus();
  }

  /** Batch the costly whole-level preflight and localStorage write at an
   * explicit Save or when finishing inspection. Keep a rejected draft open. */
  saveInspection(): boolean {
    if (!this.playtest || (!this.pendingEdits && !this.sessionOnly)) return true;
    if (getUserLevels().find(e => e.id === this.targetId) !== this.playtestEntry) {
      this.showMessage("SAVE REJECTED", "The saved course changed. Undo the pending edits first.");
      return false;
    }
    if (this.pristineBuiltin && this.lastCommitted === this.initialJson) restoreBuiltin(this.targetId);
    else {
      const prepared = this.prepareDraft(this.targetId, this.targetName, this.data);
      if (!prepared || !this.hooks.preflight(prepared.entry)) return false;
      if (!commitPreparedUserLevelChange(prepared).accepted) {
        this.showMessage("SAVE REJECTED", "The saved level or library changed");
        return false;
      }
    }
    this.playtestEntry = getUserLevels().find(e => e.id === this.targetId);
    this.hooks.levelsChanged();
    this.playtest.saved = this.lastCommitted;
    this.sessionOnly = !userLevelStorageHealthy();
    this.syncHistoryButtons();
    this.updatePlaytestStatus();
    this.panel.dataset.editorChanged = "0";
    if (userLevelStorageHealthy()) this.showMessage("Saved in this browser");
    else this.showMessage("SAVE FAILED", "Session only · export before reloading");
    return true;
  }

  finishEdits(): boolean {
    if (!this.playtest) return true;
    this.cancelScrub?.();
    this.rollbackActiveGesture(true);
    const field = document.activeElement as HTMLElement | null;
    if (field && this.panel.contains(field)) field.blur();
    if (!this.saveInspection()) return false;
    if (this.changedThisSession && !userLevelStorageHealthy())
      this.hooks.showMsg("SAVE FAILED", "Session only · export from the editor before reloading");
    return true;
  }

  /** Only the explicit two-click restore/delete commands discard the draft. */
  private discardDraft(): void {
    if (!this.playtest) return;
    this.playtest.saved = this.lastCommitted;
    this.sessionOnly = false;
    this.cancelPlacement();
  }

  updateInspector(visible: boolean): void {
    if (this.toolsVisible !== visible) {
      this.toolsVisible = visible;
      // A background API read must not redirect a future normal launch into
      // a visible editor. Reopen only when the player left the tools showing.
      if (visible) editorStorage.setItem("solProtoEditorOpen", "1");
      else editorStorage.removeItem("solProtoEditorOpen");
      document.body.classList.toggle("ed-tools", visible);
      if (!visible) this.onPointerCancel();
      this.syncDockLayout();
      if (this.popWrap) this.popWrap.style.display = visible ? "block" : "none";
      if (this.controls) this.controls.enabled = visible && !this.playerView;
      if (this.spawnMarker) this.spawnMarker.visible = visible && !this.playerView;
      this.setGhostsVisible(visible && !this.playerView);
      this.refreshSelectionBox();
      this.refreshHandles();
      this.placementControls?.updateAim();
      if (visible) this.lastAim = undefined;
    }
    if (this.motionGuide) this.motionGuide.visible = visible && !this.playerView && !this.placement;
    if (visible && this.timingDisplay) this.timingDisplay(this.getLevel().platformTime);
    if (this.placement) {
      this.placement.mesh.visible = visible && !!this.hooks.canInspect?.();
      if (this.placement.guide) this.placement.guide.visible = this.placement.mesh.visible;
    }
    for (const box of this.selBoxes) box.visible = visible && !this.placement;
    // Update immediately on motion. A stationary cursor can still acquire
    // a different object as the rider moves. API reads always get a fresh ray.
    const sample = visible && this.hooks.playPointer?.();
    if (sample && !sample.overCanvas) this.placementControls?.updateAim();
    if (sample && (sample.canvas !== this.lastAim?.canvas || (sample.overCanvas && performance.now() >= this.nextHover)))
      this.pointerContext();
    const c = this.data.components[this.selected];
    if (visible && this.editPointerId === null && this.sel.length === 1 && (c?.t === "mover" || c?.t === "crate" || c?.t === "crumble" || c?.t === "slotstep" || c?.t === "spinbridge") && this.selBoxes.length) {
      this.playtest?.box(this.selected, this.selBoxes[0].box)?.expandByScalar(.15);
      const input = this.liveCrateY;
      if (input && !this.cancelScrub && document.activeElement !== input) {
        const base = this.playtest?.crateBottom(this.selected, true);
        if (base !== undefined && Number(input.value) !== base) input.value = String(base);
      }
    }
  }

  playtestFrame(renderer: THREE.WebGLRenderer): void {
    if (!this.playtest) return;
    const list = renderer.renderLists.get(this.scene, 0);
    this.submitted.clear();
    for (const pass of [list.opaque, list.transmissive, list.transparent])
      for (const item of pass) this.submitted.add(item.id);
    this.lastDraw = this.submitted;
    if (this.selected < 0) return;
    const state = this.playtest.renderState(this.selected, this.camera, this.lastDraw);
    if (this.renderState === state) return;
    this.renderState = state;
    this.updatePlaytestStatus();
  }

  private updatePlaytestStatus(): void {
    this.placementControls?.updateStatus(this.selected >= 0, this.renderState,
      this.pendingEdits ? "Unsaved" : this.sessionOnly || !userLevelStorageHealthy() ? "Session only" : "Saved");
  }

  pointerContext() {
    const sample = this.playtest && this.hooks.playPointer?.();
    if (!sample) return null;
    const { x, y, overCanvas, canvas } = sample;
    if (canvas && (overCanvas || this.lastAim?.canvas !== canvas)) {
      this.lastAim = { canvas, hit: this.pickHit(canvas) };
      this.nextHover = performance.now() + 125;
      if (overCanvas && this.panel.style.display !== "none")
        this.placementControls?.updateAim(canvas, this.lastAim.hit?.index);
    }
    const hit = this.lastAim?.hit, index = hit?.index ?? -1, c = this.data.components[index];
    return {
      level: this.targetId, x, y, overCanvas, canvas: canvas ? { ...canvas } : null,
      point: hit ? [...hit.point] as CustomComponent["p"] : null,
      normal: hit?.normal?.slice(), index, name: c?.nm || (c && pieceLabel(c)), type: c?.t, preset: c && elementType(c),
      kind: c?.kind ?? (c?.t === "crate" ? "wood" : undefined),
      editable: !!c && !this.isLockedIdx(index),
      live: !!this.playtest?.fields(index).length,
    };
  }

  private requireLiveTools(): PlaytestTargets {
    if (!this.playtest || !this.hooks.canInspect?.()) throw new Error("Resume a playable course before editing");
    if (this.cancelScrub || this.editPointerId != null) throw new Error("Finish the current gesture first");
    return this.playtest;
  }

  private resolvePlacement(spec: Placement) {
    const point = spec?.at === "pointer" ? this.pointerContext()?.point : null;
    return this.requireLiveTools().placement(spec, point ?? undefined);
  }

  private previewBox(): THREE.Mesh {
    const geometry = new THREE.BoxGeometry();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      color: 0x48e7ff, transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide,
    }));
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: 0xb5faff })));
    mesh.userData.noShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  previewPlacement(spec: Placement): void {
    const { piece, origin } = this.resolvePlacement(spec);
    const mesh = this.placement?.mesh ?? this.previewBox();
    if (this.placement?.guide) this.removeHelper(this.placement.guide);
    const guide = platformGuide(piece) ?? enemyGuide(piece, undefined, piece.foe === "railRider" ? this.getLevel() : undefined);
    this.placement = { piece, mesh, guide };
    if (guide) this.scene.add(guide);
    this.playtest!.posePreview(mesh, piece);
    this.placementControls?.preview(piece, spec.snap, origin, elementType(piece) ?? spec.type);
    this.updatePlaytestStatus();
    this.showMessage("Click a surface to move the preview");
  }

  cancelPlacement(): void {
    if (!this.placement) return;
    if (this.placement.guide) this.removeHelper(this.placement.guide);
    this.removeHelper(this.placement.mesh);
    this.placement = undefined;
    this.placementControls?.preview();
    this.showPlaytestStatus();
  }

  createPlacement(spec?: Placement): void {
    const session = this.requireLiveTools();
    const piece = spec === undefined ? this.placement?.piece : this.resolvePlacement(spec).piece;
    if (!piece) throw new Error("Provide an object or preview one first");
    // Composite pieces own clocks, rail paths, materials and sometimes a hierarchy.
    // Use the same validated transaction and native builder as palette placement.
    if (this.forkOnFirstCommit || this.data.downhill || piece.invisible || piece.slip || elementType(piece) ||
        !["crate", "wall", "platform", "ramp"].includes(piece.t)) {
      if (!this.addBatch([this.takeNextTimedTurn(piece)])) throw new Error("Placement rejected");
      this.cancelPlacement();
      return;
    }
    const { index, json } = session.create(this.data, piece);
    this.lastDraw = undefined;
    this.recordCommit(json, "");
    this.cancelPlacement();
    this.select(index);
    this.showPlaytestStatus();
  }

  private checkSelection(indices: number[]): void {
    if (this.cancelScrub || this.editPointerId != null) throw new Error("Finish the current gesture first");
    if (!indices.length || indices.length > this.data.components.length || new Set(indices).size !== indices.length ||
        Array.from(indices).some(i => !Number.isInteger(i) || !this.data.components[i] || this.isLockedIdx(i)))
      throw new Error("Choose distinct, unlocked component indices on this course");
  }

  selectTarget(target?: EditorTarget | number[], repick = false): void {
    if (Array.isArray(target)) {
      this.checkSelection(target);
      this.cancelPlacement();
      this.setSelection(target);
      if (this.playtest) this.showPlaytestStatus();
      return;
    }
    if (target === "selected" || (!repick && target === undefined && (this.sel.length || this.placement || !this.playtest))) return;
    if (this.cancelScrub || this.editPointerId != null) throw new Error("Finish the current gesture first");
    let i: number;
    if (typeof target === "number") i = target;
    else if (target && typeof target === "object" && Number.isFinite(target.x) && Number.isFinite(target.y))
      i = this.pickAt(target.x, target.y);
    else if (target === "here") i = this.playtest?.here ?? -1;
    else if (target === "ahead") i = this.playtest?.ahead ?? -1;
    else if (target === "pointer") i = this.pointerContext()?.index ?? -1;
    else if (target === undefined) i = this.playtest?.suggested ?? -1;
    else throw new Error("Expected a component index, selected, pointer, here, ahead or {x, y}");
    const c = this.data.components[i];
    if (!Number.isInteger(i) || !c || this.isLockedIdx(i)) {
      const support = this.playtest?.support(this.data);
      const reason = support?.reason && support.reason + (support.name ? " · " + support.name : "");
      if (target === undefined && i === -1) {
        this.select(-1);
        this.showMessage(reason || "Click a piece or find it by name");
        return;
      }
      if (target === "here" && reason) throw new Error(reason);
      throw new Error(!c ? "Nothing editable at that target" : "That piece is locked");
    }
    this.cancelPlacement();
    if (this.selected !== i || this.sel.length !== 1) {
      this.select(i);
      if (this.playtest) this.showPlaytestStatus();
    }
  }

  nearby(limit?: number, search?: string) {
    if (this.playtest) {
      const session = this.playtest, view = this.dom.getBoundingClientRect();
      return session.nearby(this.data, limit, search).map(piece => {
        const center = (session.box(piece.index)?.getCenter(new THREE.Vector3()) ??
          new THREE.Vector3().fromArray(piece.position)).project(this.camera);
        // A location hint, not an occlusion test. Use the returned index to
        // keep a target stable when the rider or camera moves.
        const screen = Math.max(Math.abs(center.x), Math.abs(center.y), Math.abs(center.z)) <= 1 ? {
          x: Math.round(view.left + (1 + center.x) * view.width / 2),
          y: Math.round(view.top + (1 - center.y) * view.height / 2),
        } : null;
        return { ...piece, screen };
      });
    }
    const matches = pieceSearch(search ?? "");
    return this.data.components.map((c, index) => ({ index, name: c.nm ?? "", type: c.t, locked: !!c.lk }))
      .filter(c => !c.locked && matches(`#${c.index} ${c.type} ${c.name} ${pieceLabel(this.data.components[c.index])}`))
      .slice(0, Math.min(100, Math.max(1, limit ?? 12)));
  }

  private selectionFields() {
    const fields = new Map<string, { get: () => number; set: (value: number) => void }>();
    const ambiguous = new Set<string>();
    for (const input of this.propsEl.querySelectorAll<HTMLInputElement>("input[data-property]")) {
      const get = this.numberGetters.get(input), set = this.numberSetters.get(input);
      const key = input.dataset.property!;
      if (!get || !set || input.disabled || ambiguous.has(key)) continue;
      if (fields.has(key)) { fields.delete(key); ambiguous.add(key); }
      else fields.set(key, { get, set });
    }
    return fields;
  }

  /** Public, serializable observations only. Avoid returning scene objects or
   * arrays of vertices to a tool that just needs the numbers in front of it. */
  private switchLinks(piece: CustomComponent) {
    const yellow = piece.t === "crate" && piece.kind === "bang";
    const green = piece.t === "crate" && piece.kind === "nitrobang";
    if (!yellow && !green && !piece.outline && (piece.t !== "crate" || piece.grp === undefined)) return;
    const groups = gameplayGroupChainOf(piece, this.data);
    const indices: number[] = [];
    this.data.components.forEach((c, i) => {
      if (green) {
        if (c.t === "crate" && c.kind === "nitro") indices.push(i);
        return;
      }
      if (yellow) {
        if (c.t === "crate" ? switchKind(c.kind) || (!groups.length && !c.outline) : c.t !== "mesh" || !c.outline) return;
      } else if (c.t !== "crate" || c.kind !== "bang" || (!piece.outline && !groups.length)) return;
      if (switchMatches(groups, gameplayGroupChainOf(c, this.data))) indices.push(i);
    });
    if (!yellow && !green && !piece.outline && !indices.length) return;
    return yellow || green ? { targets: indices } : { switches: indices };
  }

  inspectSelection() {
    const c = this.data.components[this.selected];
    const preview = this.placement?.piece;
    const pieces = this.sel.map(i => this.data.components[i]);
    const single = pieces.length === 1 ? c : undefined;
    const group = c && this.rootGroupOf(this.selected);
    const fields: EditorValues = Object.fromEntries([...this.selectionFields()].map(([key, f]) => [key, f.get()]));
    if (single?.t === "thorn") {
      fields.color = single.color ?? THORN_DEFAULT_COLOR;
      fields.seed = single.seed ?? "";
    }
    const controls = single ? platformControls(single) : undefined;
    const extra = single ? elementControls(single, this.data) : undefined;
    const choices: Record<string, string[]> = {};
    if (extra) {
      for (const [key, option] of Object.entries(extra.choices)) {
        fields[key] = option.value;
        choices[key] = option.choices;
      }
      for (const [key, flag] of Object.entries(extra.flags)) fields[key] = flag.value;
    }
    if (controls?.axis) fields.axis = controls.axis.value;
    if (controls) for (const [key, flag] of Object.entries(controls.flags)) fields[key] = flag.value;
    const aliases = single ? Object.fromEntries(Object.entries(platformAliases(single))
      .filter(([, key]) => Object.prototype.hasOwnProperty.call(fields, key))) : {};
    return {
      level: this.targetId, course: this.targetName, mode: "editor", view: this.view,
      courseSettings: { ...courseSettings(this.data, this.targetId), sky: asSkyPreset(this.data.sky) },
      courseOptions: { sky: [...SKY_PRESETS], objective: goalOptions(this.data), copyAsPark: canCopyAsPark(this.data) },
      minefieldIds: this.data.minefields?.map(f => f.id) ?? [],
      chaseNodes: this.data.boulderChase?.path.length ?? 0,
      railForkCount: this.data.railNavigation?.railChoices?.length ?? 0,
      downhill: !!this.data.downhill, roadLength: this.getLevel().downhillRoad?.length ?? 0,
      roadNodes: this.data.components.flatMap((piece,i) => piece.t === "camnode" && !piece.cameraView ? [i] : []),
      kiteTow: !!this.data.kiteTow, kiteNodes: this.data.kiteRoute?.path.length ?? 0,
      group, groupIndices: group === undefined ? [] : this.groupMembers(group),
      switchLinks: c && this.switchLinks(c),
      enemyReview: single && (single.t === "enemy" || single.t === "grindosaurus") ? {
        reach: reachText(single.t === "grindosaurus" ? single.t : single.foe ?? "grunt", single),
        scale: reviewPath(single, "scale"), approach: reviewPath(single, "range"),
      } : undefined,
      selection: [...this.sel], index: this.selected, name: c?.nm || (c?.t === "crate" ? pieceLabel(c) : undefined),
      type: c?.t, preset: c && elementType(c), kind: c?.kind ?? (c?.t === "crate" ? "wood" : undefined), position: c?.p.slice(),
      ...this.playtest?.describe(this.data, this.selected),
      ...(this.playtest && {
        pointer: this.pointerContext(),
        camera: { position: this.camera.position.toArray(), direction: this.camera.getWorldDirection(new THREE.Vector3()).toArray(),
          viewport: this.dom.getBoundingClientRect().toJSON() },
        preview: preview ? { type: preview.t, preset: elementType(preview), kind: preview.kind, ...(preview.foe && { foe: preview.foe }), position: preview.p.slice(), applied: false } : null,
        applied: !!c, renderState: this.renderState, rendered: this.renderState === "rendered",
        // Report each member of a batch. The top-level fields describe
        // the primary selection only, even when the rest are off camera.
        ...(this.sel.length > 1 && { selectedPieces: this.sel.map(index => {
          const part = this.data.components[index];
          const renderState = this.lastDraw ? this.playtest!.renderState(index, this.camera, this.lastDraw) : "pending";
          const timing = part.t === "mover" ? { speed: part.speed ?? .6, phase: part.phase ?? 0 } :
            part.t === "phasepad" || part.t === "slotstep" ? {
              cycle: part.cycle ?? 4, turns: part.beats ?? 2, itsTurn: part.beat ?? 0, phase: part.phase ?? 0,
              ...(part.t === "slotstep" ? { autoSlide: part.slide === undefined } : { customLitShare: part.amp !== undefined }),
            } : undefined;
          return { index, type: part.t, group: this.rootGroupOf(index), timing, kind: part.kind ?? (part.t === "crate" ? "wood" : undefined),
            position: part.p.slice(), renderState, rendered: renderState === "rendered" };
        }) }),
        liveFields: [...this.playtest.fields(this.selected)],
        saved: !this.pendingEdits && !this.sessionOnly && userLevelStorageHealthy(),
      }),
      fields, aliases, path: single && inspectPath(single), tideId: single?.tide?.id,
      options: {
        ...choices,
        ...(single?.t === "crate" && { kind: this.crateKinds(single) }),
        ...(controls?.axis && { axis: controls.axis.choices }),
        convertTo: this.conversionOptions(pieces), sequence: sequenceOptions(pieces),
      },
      canUndo: !!this.undoStack.length, canRedo: !!this.redoStack.length,
      pending: this.pendingEdits, storageHealthy: userLevelStorageHealthy(),
    };
  }

  private crateKinds(c: CustomComponent, multi = false) {
    return CRATE_KINDS.filter(kind => {
      if (multi) return liveCrateKind(kind);
      if (c.drift) return tideCrateKind(kind);
      if (c.strapped || c.invisible || c.dkind) return kind === (c.kind ?? "wood");
      if (switchKind(kind) || switchKind(c.kind))
        return kind === c.kind || (c.grp === undefined && !c.outline && !c.bridgeSpan);
      return true;
    });
  }

  /** Changing a switch or a floating crate rebuilds its native links.
   * Never unlink one implicitly as part of a batch. */
  editCrates(indices: number[], kind: unknown): void {
    const session = this.requireLiveTools();
    if (!liveCrateKind(kind) && !switchKind(kind)) throw new Error("Invalid crate kind");
    this.checkSelection(indices);
    const single = indices.length === 1 ? this.data.components[indices[0]] : undefined;
    const linked = !!single?.drift;
    if (linked && !tideCrateKind(kind)) throw new Error("A floating crate needs wood, TNT or Nitro");
    const rebuild = this.forkOnFirstCommit || this.data.downhill;
    const special = single && (linked || switchKind(kind) || switchKind(single.kind) ||
      single.outline || this.switchLinks(single)?.switches?.length);
    if (indices.some(i => {
      const c = this.data.components[i];
      return c.t !== "crate" || c.strapped || c.invisible || c.dkind || !this.crateKinds(c, !single).includes(kind) ||
        (!single && (c.drift || c.outline || switchKind(c.kind))) ||
        (!rebuild && (!session.canChangeCrate(i, linked) || (!special && session.crateBottom(i) === undefined)));
    }))
      throw new Error("Choose distinct, unlocked, independent crates");
    this.cancelPlacement();
    const changed = indices.filter(i => (this.data.components[i].kind ?? "wood") !== kind);
    for (const i of changed) this.data.components[i].kind = kind;
    if (changed.length && !(rebuild || special ? this.commit() : this.commitInPlay("", changed)))
      throw new Error("Crate change rejected");
    this.setSelection(indices);
    this.showPlaytestStatus();
  }

  /** Run the same ordered actions as the selection panel, in a single
   * validated transaction. Never silently filter a stale or locked member. */
  editPlatforms(action: "convertTo" | "sequence", value: unknown, indices = this.sel): void {
    this.checkSelection(indices);
    const pieces = indices.map(i => this.data.components[i]);
    if (action === "convertTo") {
      const key = this.conversionOptions(pieces).find(k => k === value);
      if (!key) throw new Error("Incompatible conversion. Check options.convertTo for this selection");
      this.convertBlocks(indices, key);
    } else {
      const mode = sequenceOptions(pieces).find(k => k === value);
      if (!mode) throw new Error("Incompatible sequence. Check options.sequence and the order of the selection");
      sequencePlatforms(pieces, mode);
    }
    this.cancelPlacement();
    if (!this.commit()) throw new Error(this.statusEl?.textContent || "Platform change rejected");
    this.setSelection(indices);
    if (this.playtest) this.showPlaytestStatus();
  }

  chase() {
    return structuredClone(this.data.boulderChase ?? null);
  }

  editChase(change: unknown) {
    this.requireLiveTools();
    this.changeChase(change);
  }

  private selectedRoute() {
    const c = this.data.components[this.selected];
    if (this.sel.length !== 1 || !c ||
        (c.t !== "terrain" && c.t !== "woodpath" && !(c.t === "stone" && c.cue))) return;
    return inspectPath(c)?.nodes.map(({x,y,z}): CustomComponent["p"] => [x,y ?? c.p[1],z]);
  }

  railForks() {
    return readRailForks(this.data);
  }

  editRailFork(change: unknown) {
    this.requireLiveTools();
    this.changeRailFork(change);
  }

  private changeRailFork(change: unknown) {
    const draft = railForkDraft(this.data, change, i => this.isLockedIdx(i));
    this.data = draft;
    if (!this.commit()) throw new Error(this.statusEl?.textContent || "Rail fork change rejected");
  }

  downhill() {
    return structuredClone(this.data.downhill ?? null);
  }

  editDownhill(change: unknown) {
    this.requireLiveTools();
    this.changeDownhill(change);
  }

  private changeDownhill(change: unknown) {
    const draft = downhillDraft(this.data,change,() => this.selectedRoute());
    if (!draft.nodes.length && JSON.stringify(draft.road) === JSON.stringify(this.data.downhill)) return;
    writeDownhill(this.data,draft);
    if (!this.commit()) throw new Error(this.statusEl?.textContent || "Downhill change rejected");
  }

  kite() {
    return readKite(this.data);
  }

  editKite(change: unknown) {
    this.requireLiveTools();
    this.changeKite(change);
  }

  private changeKite(change: unknown) {
    const draft = kiteDraft(this.data, change, () => this.selectedRoute());
    if (JSON.stringify(draft) === JSON.stringify(this.kite())) return;
    writeKite(this.data,draft);
    if (!this.commit()) throw new Error(this.statusEl?.textContent || "Kite change rejected");
  }

  private changeChase(change: unknown) {
    const draft = chaseDraft(this.data, change, () => this.selectedRoute());
    if (JSON.stringify(draft) === JSON.stringify(this.data.boulderChase)) return;
    if (draft) this.data.boulderChase = draft;
    else delete this.data.boulderChase;
    if (!this.commit()) throw new Error(this.statusEl?.textContent || "Chase change rejected");
  }

  minefields() {
    return structuredClone(this.data.minefields ?? []);
  }

  editMinefield(change: unknown): number {
    this.requireLiveTools();
    const { id, fields } = planMinefieldChange(this.data, change);
    if (JSON.stringify(fields) === JSON.stringify(this.data.minefields ?? [])) return id;
    if (fields.length) this.data.minefields = fields;
    else delete this.data.minefields;
    if (!this.commit()) throw new Error(this.statusEl?.textContent || "Minefield change rejected");
    if (this.data.components[this.selected]?.t === "rail") this.renderProps();
    return id;
  }

  /** A project edit has no component target and keeps the current selection.
   * Work on fresh tuples so a rejected multi-field change is all-or-nothing. */
  editCourse(values: EditorValues): void {
    this.requireLiveTools();
    if (!values || typeof values !== "object" || Array.isArray(values) || !Object.keys(values).length)
      throw new Error("Provide course settings");
    const draft: CustomLevelData = { ...this.data, spawn: [...this.data.spawn] };
    let changed = false;
    const keys = Object.keys(values);
    const boardKeys = ["boardX", "boardY", "boardZ"];
    const hasCoords = boardKeys.some(key => keys.includes(key));
    if (keys.includes("boardPickup") && typeof values.boardPickup !== "boolean")
      throw new Error("Expected true or false for boardPickup");
    if (values.boardPickup === false) {
      if (hasCoords) throw new Error("Cannot move and remove a board pickup together");
      changed = !!draft.lostBoard;
      delete draft.lostBoard;
    } else if (hasCoords || values.boardPickup === true) {
      const old = draft.lostBoard;
      const at: [number, number, number] = [0, 0, 0];
      boardKeys.forEach((key, i) => {
        if (!old && !keys.includes(key)) throw new Error("Place the board with boardX, boardY and boardZ");
        const value = values[key];
        const n = !keys.includes(key) ? old![i] : typeof value === "boolean" ? NaN : editorNumber(value, old?.[i] ?? NaN);
        if (!Number.isFinite(n) || Math.abs(n) > 100000) throw new Error("Invalid value for " + key);
        if (n !== old?.[i]) changed = true;
        at[i] = n;
      });
      draft.lostBoard = at;
    }
    if (draft.lostBoard && values.startOnBoard === true)
      throw new Error("Remove the board pickup to start on the board");
    const wrapKeys = ["wrapHeight", "wrapBottom", "wrapCamera", "wrapYaw", "wrapCenterX", "wrapCenterZ"];
    const current = courseSettings(draft, this.targetId);
    const tiers = TIME_MEDALS.filter(t => keys.includes(t + "Time"));
    if (keys.includes("customMedals") && typeof values.customMedals !== "boolean")
      throw new Error("Expected true or false for customMedals");
    if (values.customMedals === false) {
      if (tiers.length) throw new Error("Cannot reset and set medal times together");
      if (current.customMedals) changed = true;
      delete draft.medalTimes;
      delete draft.relicTime;
    } else if (tiers.length || values.customMedals === true) {
      // All relative inputs use the pre-edit targets. Adjust omitted neighbours
      // like the inspector, but never overwrite an explicit conflicting time.
      const base = resolveMedalTimes(this.targetId, draft);
      const next = tiers.map(t => {
        const v = values[t + "Time"];
        const seconds = typeof v === "boolean" ? NaN : editorNumber(v, base[t]);
        if (!validRelicTime(seconds)) throw new Error("Invalid time in seconds for " + t);
        return seconds;
      });
      if (next.some((value,i) => i > 0 && value < next[i-1]))
        throw new Error("Gold must be at least as fast as silver, and silver as fast as bronze");
      draft.medalTimes = tiers.reduce((times,t,i) => editMedalTime(times,t,next[i]), base);
      delete draft.relicTime;
      changed = true;
    }
    for (const [key, value] of Object.entries(values)) {
      if (key === "customMedals" || tiers.some(t => key === t + "Time")) continue;
      if (key === "sky") {
        if (typeof value !== "string" || asSkyPreset(value) !== value) throw new Error("Unknown sky preset");
        draft.sky = asSkyPreset(value);
        changed = true;
        continue;
      }
      const effect = effectSwitches.find(([name]) => name === key);
      if (effect) {
        if (typeof value !== "boolean") throw new Error("Expected true or false for " + key);
        draft[effect[0]] = value;
        changed = true;
        continue;
      }
      if (key === "objective") {
        if (setCourseGoal(draft, value)) changed = true;
        continue;
      }
      if (key === "boardPickup" || boardKeys.includes(key) || wrapKeys.includes(key) || cameraSettingKeys.has(key)) continue;
      const option = traversalSwitches.find(([name]) => name === key);
      if (option) {
        if (typeof value !== "boolean") throw new Error("Expected true or false for " + key);
        if (current[option[0]] === undefined) throw new Error("Unavailable course setting " + key);
        if (value === current[option[0]]) continue;
        setTraversalSwitch(draft, option[0], value, this.targetId);
      } else {
        if (key !== "spawnX" && key !== "spawnY" && key !== "spawnZ" && key !== "killY" &&
            key !== "ledgeAssist" && key !== "fallRecoveryDrop")
          throw new Error("Unknown course setting " + key);
        const next = typeof value === "boolean" ? NaN : editorNumber(value, current[key]);
        if (!Number.isFinite(next) || Math.abs(next) > 100000 || (key === "ledgeAssist" && (next < 0 || next > 1)) ||
            (key === "fallRecoveryDrop" && next !== 0 && (next < 8 || next > 120)))
          throw new Error("Invalid value for " + key);
        if (current[key] === next) continue;
        if (key === "fallRecoveryDrop") {
          if (next === 0) delete draft.fallRecoveryDrop;
          else draft.fallRecoveryDrop = next;
        } else if (key === "killY" || key === "ledgeAssist") draft[key] = next;
        else draft.spawn[key === "spawnX" ? 0 : key === "spawnY" ? 1 : 2] = next;
      }
      changed = true;
    }
    if (keys.some(k => wrapKeys.includes(k))) {
      const read = (key: string, start: number) => {
        if (!keys.includes(key)) return start;
        const v = values[key], n = typeof v === "boolean" ? NaN : editorNumber(v, start);
        if (!Number.isFinite(n)) throw new Error("Invalid value for " + key);
        return n;
      };
      const height = read("wrapHeight", current.wrapHeight);
      if (!height) {
        if (wrapKeys.slice(1).some(k => keys.includes(k))) throw new Error("Provide wrapHeight to configure vertical wrap");
        delete draft.verticalLoop;
      } else {
        const loop = draft.verticalLoop = structuredClone(draft.verticalLoop ?? wrapForSpawn(draft.spawn[1], height)) as NonNullable<CustomLevelData["verticalLoop"]>;
        loop.height = height;
        loop.minY = read("wrapBottom", loop.minY);
        if (keys.includes("wrapCamera")) {
          if (typeof values.wrapCamera !== "boolean") throw new Error("Expected true or false for wrapCamera");
          if (values.wrapCamera) loop.launchCamera = true;
          else delete loop.launchCamera;
        }
        const degrees = read("wrapYaw", current.wrapYaw);
        if (degrees || (!keys.includes("wrapYaw") && loop.twist)) {
          const [x, z] = loop.twist?.center ?? [draft.spawn[0], draft.spawn[2]];
          loop.twist = { degrees, center: [read("wrapCenterX", x), read("wrapCenterZ", z)] };
        } else {
          if (keys.includes("wrapCenterX") || keys.includes("wrapCenterZ")) throw new Error("Set wrapYaw before the turn centre");
          delete loop.twist;
        }
        if (!validVerticalLoop(loop)) throw new Error("Invalid vertical wrap height, turn or centre");
      }
      changed ||= JSON.stringify(draft.verticalLoop) !== JSON.stringify(this.data.verticalLoop);
    }
    if (editCourseCamera(draft, values, editorNumber)) changed = true;
    if (!changed) return;
    this.data = draft;
    if (!this.commit()) throw new Error(this.statusEl?.textContent || "Course change rejected");
  }

  editPath(value: Partial<EditorPath>): void {
    if (this.sel.length !== 1 || this.isLockedIdx(this.selected)) throw new Error("Select one unlocked piece");
    if (this.cancelScrub || this.editPointerId != null) throw new Error("Finish the current gesture first");
    const original = this.data.components[this.selected];
    const draft = planPath(original, value);
    if (draft !== original && !this.commitPath(draft))
      throw new Error(this.statusEl?.textContent || "Path change rejected");
  }

  private commitPath(draft: CustomComponent, showNodes = false): boolean {
    this.cancelPlacement();
    this.selVtxs.clear();
    this.data.components[this.selected] = draft;
    if (showNodes) this.resizeIdx = this.selected;
    const applied = this.commit();
    this.renderProps();
    return applied;
  }

  /** One call, one normal editor transaction. Validate every field before
   * invoking any of the exact setters used by the visible inspector. */
  editSelection(values: EditorValues): void {
    if (!this.sel.length || this.sel.some(i => this.isLockedIdx(i))) throw new Error("Select an unlocked piece");
    if (this.cancelScrub || this.editPointerId != null) throw new Error("Finish the current gesture first");
    if (!values || typeof values !== "object" || Array.isArray(values) || !Object.keys(values).length)
      throw new Error("Provide inspector fields and values");
    const index = this.selected, original = this.data.components[index];
    const { inputs, draft } = this.sel.length === 1 ? planPlatformEdit(original, values, this.data) :
      { inputs: new Map(Object.entries(values)), draft: undefined };
    // A switch can expose new numeric rows (e.g. radius Z or pickup floor).
    // Bind those setters to the draft. Invalid combinations leave the old
    // object, any pending live edits and the undo stack untouched.
    try {
      if (draft) {
        this.data.components[index] = draft;
        this.renderProps();
      }
      const fields = this.selectionFields();
      const changes = [...inputs].map(([key, value]) => {
        const field = fields.get(key);
        if (!field) throw new Error("No editable field named " + key);
        const current = field.get(), next = typeof value === "boolean" ? NaN : editorNumber(value, current);
        if (!Number.isFinite(next) || Math.abs(next) > 100_000) throw new Error("Invalid value for " + key);
        return { field, current, next };
      });
      if (!draft && changes.every(({ current, next }) => current === next)) return;
      this.cancelPlacement();
      for (const { field, next } of changes) if (next !== field.get()) field.set(next);
    } catch (error) {
      if (draft) {
        this.data.components[index] = original;
        this.renderProps();
      }
      throw error;
    }
    const live = !draft && this.sel.length === 1 && [...inputs.keys()].every(k => this.playtest?.fields(index).includes(k));
    if (!(live ? this.commitInPlay("") : this.commit()))
      throw new Error(this.statusEl?.textContent || "Change rejected");
    if (draft || original.t === "mover" || original.t === "vertramp" || elementType(original)) this.renderProps();
  }

  enter(target: LevelEntry, initialData?: CustomLevelData, player?: Player, follow = false): void {
    if (this.active) return;
    this.active = true;
    this.toolsVisible = this.inspectorVisible = true;
    this.beginSession(target, initialData);
    if (player && !isArchivedLevel(target.id)) this.bindPlaytest(player);
    if (this.playButton) this.playButton.hidden = !this.playtest;
    editorStorage.setItem("solProtoEditorTarget", target.id);
    this.playCamera = {
      position: this.camera.position.clone(),
      up: this.camera.up.clone(),
      quaternion: this.camera.quaternion.clone(),
      fov: this.camera.fov,
      zoom: this.camera.zoom,
      near: this.camera.near,
      far: this.camera.far,
      aspect: this.camera.aspect,
    };
    const width = Math.max(1, this.dom.clientWidth);
    const height = Math.max(1, this.dom.clientHeight);
    this.camera.aspect = width / height;
    this.camera.up.set(0, 1, 0);
    this.camera.updateProjectionMatrix();
    this.controls = this.resetCameraControls();
    // refresh-proof: come back exactly where you were looking
    let restored = false;
    try {
      const cam = JSON.parse(
        editorStorage.getItem(`solProtoEditorCam:${target.id}`) ??
          editorStorage.getItem("solProtoEditorCam") ??
          "null",
      ) as {
        p: number[];
        t: number[];
      } | null;
      const validVector = (v: unknown): v is number[] => Array.isArray(v) && v.length === 3 &&
        v.every(n => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= 100_000);
      if (cam && validVector(cam.p) && validVector(cam.t) && cam.p.some((v, i) => v !== cam.t[i])) {
        this.camera.position.set(cam.p[0], cam.p[1], cam.p[2]);
        this.controls.target.set(cam.t[0], cam.t[1], cam.t[2]);
        restored = true;
      }
    } catch {
      /* fresh view below */
    }
    if (!restored) {
      this.controls.target.set(
        this.data.spawn[0],
        this.data.spawn[1],
        this.data.spawn[2] - 6,
      );
      this.camera.position.set(
        this.data.spawn[0] + 16,
        this.data.spawn[1] + 26,
        this.data.spawn[2] + 26,
      );
    }
    this.controls.update();
    this.cameraDirty = false;
    editorStorage.setItem("solProtoEditorOpen", "1"); // refresh lands back in the editor
    editorStorage.removeItem("solProtoEditorPlayerView");
    document.body.classList.add("ed-active"); // hides the play HUD under the tools
    document.body.classList.add("ed-tools");
    this.panel.style.display = "block";
    if (this.popWrap) this.popWrap.style.display = "block";
    this.setPop(
      (editorStorage.getItem(`solProtoEditorPop:${target.id}`) as
        | "add"
        | "layers"
        | "") ??
        "add",
      false,
    );
    this.select(-1);
    this.refreshSpawnMarker();
    if (follow && this.playtest) {
      this.openToolSection("selection");
      this.followPlayer(true, true);
      return;
    }
    this.setGhostsVisible(true);
    this.hooks.setView(true); // no fog, far plane pushed out — see the whole level
    this.markViewButtons();
    this.showMessage(
      `EDITING: ${target.name.toUpperCase()}`,
      "drag = select & move · RIGHT-drag = orbit · space = pan · two fingers = pan/zoom",
    );
  }

  // OrbitControls, the renderer and gameplay systems retain the original
  // camera object. Keep the inactive pose and lens here, including camera
  // roll. Orbit damping must never write to the player's shot.
  private readonly cameraVector = new THREE.Vector3();
  private readonly cameraRotation = new THREE.Quaternion();
  private swapCameraPose(): void {
    const other = this.playCamera!, cam = this.camera;
    for (const key of ["position", "up"] as const) {
      this.cameraVector.copy(cam[key]);
      cam[key].copy(other[key]);
      other[key].copy(this.cameraVector);
    }
    this.cameraRotation.copy(cam.quaternion);
    cam.quaternion.copy(other.quaternion);
    other.quaternion.copy(this.cameraRotation);
    for (const key of ["fov", "zoom", "near", "far"] as const) {
      const value = cam[key];
      cam[key] = other[key];
      other[key] = value;
    }
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
  }

  /** Keep the authored camera and controller heading following the player
   * even while the orbit or an axis view is being displayed. */
  advancePlayerCamera(update: () => void): void {
    if (this.playerView || !this.playtest) { update(); return; }
    this.swapCameraPose();
    try { update(); } finally { this.swapCameraPose(); }
  }

  setCamera(view: EditorView): void {
    if (!["player", "3d", "x", "y", "z"].includes(view)) throw new Error("Choose player, 3d, x, y or z");
    if (view === "player" && !this.playtest) throw new Error("Player camera requires a running course");
    this.followPlayer(view === "player");
    if (view === "3d") this.to3D();
    else if (view !== "player" && view !== this.viewMode) this.snapView(view);
  }

  private followPlayer(on: boolean, entering = false): void {
    if (on === this.playerView || !this.controls) return;
    this.cancelScrub?.();
    this.rollbackActiveGesture(true);
    this.cancelDraw();
    this.focusAnim = null;
    if (on && this.cameraDirty) this.saveCam();
    this.swapCameraPose();
    this.playerView = on;
    if (on) editorStorage.setItem("solProtoEditorPlayerView", "1");
    else editorStorage.removeItem("solProtoEditorPlayerView");
    this.lastDraw = undefined;
    if (this.selected >= 0) this.renderState = "pending";
    this.updatePlaytestStatus();
    if (on) {
      this.teardownMoveGizmo();
      this.teardownGizmo();
    }
    this.controls.enabled = !on && this.toolsVisible;
    this.dom.style.cursor = "";
    this.playPick = this.lastAim = undefined;
    this.placementControls?.updateAim();
    document.body.classList.toggle("ed-active", !on);
    if (!entering) this.hooks.setView(!on, this.changedThisSession);
    this.setGhostsVisible(!on && this.toolsVisible);
    if (this.spawnMarker) this.spawnMarker.visible = !on && this.toolsVisible;
    this.refreshSelectionBox();
    this.refreshHandles();
    this.markViewButtons();
    this.showMessage(on ? "Player camera · click a piece or press R3" : "Drag to move · right-drag to orbit");
  }

  /** Editor feedback must remain visible while the gameplay HUD is hidden. */
  showMessage(title: string, detail = ""): void {
    if (this.statusEl) {
      this.statusEl.textContent = detail ? `${title} — ${detail}` : title;
      this.statusEl.dataset.error = /FAILED|REJECTED|BAD |LIMIT|TOO LARGE/.test(title) ? "1" : "0";
    }
    if (!this.playtest) this.hooks.showMsg(title, detail);
  }

  /** Exact in-memory source for editor rebuilds, including uncommitted drags. */
  workingEntry(): LevelEntry | null {
    if (!this.active) return null;
    return {
      id: this.targetId,
      name: this.targetName,
      data: this.data,
    };
  }

  /** Keep the play-camera snapshot current when the viewport changes mid-edit. */
  syncPlayAspect(aspect: number): void {
    if (
      this.active &&
      this.playCamera &&
      Number.isFinite(aspect) &&
      aspect > 0
    )
      this.playCamera.aspect = aspect;
  }

  get changedThisSession(): boolean {
    return (
      this.registryChanged ||
      this.targetId !== this.initialTargetId ||
      this.lastCommitted !== this.initialJson
    );
  }

  private draftName(): string {
    const name = this.data.name || this.targetName;
    if (name === this.targetName || !this.lastCommitted) return name;
    // Old saves can have a different menu and exported title. Geometry edits
    // preserve their menu title; only an actual edited name requests a rename.
    try {
      if ((JSON.parse(PlaytestTargets.expand(this.snapshot())) as CustomLevelData).name === this.data.name)
        return this.targetName;
    } catch { /* history is normally canonical; preparation still validates */ }
    return name;
  }

  private prepareDraft(id: string, name: string, data: CustomLevelData): PreparedUserLevelChange | null {
    const prepared = prepareUserLevelChange({ id, name, data });
    if (prepared) return prepared;
    if (!normalizeCustomLevelData(data)) {
      const orphan = data.components.find(c => c.drift && !data.components.some(p => p.tide?.id === c.drift!.pool));
      if (orphan) {
        this.showMessage("MISSING TIDE", "include the floating crates with their pool, or turn off their drift first");
        return null;
      }
      this.showMessage("CHANGE REJECTED", "values or geometry exceed safe authoring limits");
      return null;
    }
    const entries = getUserLevels();
    const adding = !id || !entries.some(entry => entry.id === id);
    this.showMessage(
      adding && entries.length >= MAX_USER_LEVELS ? "LEVEL LIMIT REACHED" : "LIBRARY LIMIT REACHED",
      "export and remove unused levels before saving more geometry",
    );
    return null;
  }

  private forkHandBuiltDraft(): { persisted: boolean } | null {
    const originalName = findLevel(this.initialTargetId)?.name ?? this.targetName;
    const forkName =
      this.data.name && this.data.name !== originalName
        ? this.data.name
        : `${originalName} edit`;
    const previousName = this.data.name;
    this.data.name = forkName;
    const prepared = this.prepareDraft("", forkName, portableCourseCopy(this.data, this.targetId));
    const draftJson = JSON.stringify(this.data);
    if (!prepared || !this.hooks.preflight(prepared.entry) || JSON.stringify(this.data) !== draftJson) {
      this.data.name = previousName;
      return null;
    }
    const result = commitPreparedUserLevelChange(prepared);
    if (!result.accepted) { this.data.name = previousName; return null; }
    const id = prepared.entry.id;
    if (JSON.stringify(this.data) !== prepared.json) {
      this.data = JSON.parse(prepared.json) as CustomLevelData;
      this.renderProps();
    }
    this.targetId = id;
    this.targetName = findLevel(id)?.name ?? forkName;
    this.forkedLevelId = id;
    this.forkOnFirstCommit = false;
    this.registryChanged = true;
    editorStorage.setItem("solProtoEditorTarget", id);
    if (this.nameInput) this.nameInput.value = this.targetName;
    this.syncFileButtons();
    // A live fork is built once by commit/applyState below. Import and
    // duplicate deliberately switch courses through levelsChanged(id).
    if (!this.playtest) this.hooks.levelsChanged(id);
    this.showMessage(
      "EDITABLE COPY CREATED",
      `${originalName} stays untouched · now editing ${this.targetName}`,
    );
    return { persisted: result.persisted };
  }

  private rollbackActiveGesture(rebuildPreview = false): boolean {
    if (this.playtest) this.clearMovePreviews();
    const hadGesture =
      this.moveDrag !== null ||
      this.gizmoDrag !== null ||
      this.hdlDrag !== null ||
      this.dragging || this.marquee !== null;
    const before = rebuildPreview && hadGesture && !this.playtest ? JSON.stringify(this.data) : undefined;
    for (const original of this.moveDrag?.orig ?? []) {
      const component = this.data.components[original.idx];
      if (component) setComponentPosition(component, [...original.p]);
    }
    if (this.gizmoDrag)
      for (const [idx, original] of this.gizmoDrag.orig)
        this.data.components[idx] = deepClone(original);
    if (this.hdlDrag && this.resizeIdx >= 0)
      this.data.components[this.resizeIdx] = deepClone(
        this.hdlDrag.source ?? this.hdlDrag.orig,
      );
    if (this.dragging)
      for (const original of this.dragSel) {
        const component = this.data.components[original.idx];
        if (component) setComponentPosition(component, [...original.p]);
      }
    if (this.dragAddedFrom !== null) {
      this.data.components.splice(this.dragAddedFrom);
      if (this.dragGroupsBefore)
        this.data.groups = deepClone(this.dragGroupsBefore);
    }
    if (this.dragSourceJson)
      this.data = migrateCustomLevel(
        JSON.parse(this.dragSourceJson) as CustomLevelData,
      );
    if (this.dragSelectionBefore)
      this.sel = this.dragSelectionBefore.filter(
        (index) => index >= 0 && index < this.data.components.length,
      );
    this.moveDrag = null;
    this.gizmoDrag = null;
    this.hdlDrag = null;
    this.dragging = false;
    this.dragSel = [];
    this.dragAddedFrom = null;
    this.dragGroupsBefore = null;
    this.dragSourceJson = null;
    this.dragSelectionBefore = null;
    this.downAt = null;
    this.marquee = null;
    this.marqueeNodes = false;
    this.hideMarquee();
    this.releaseEditPointer();
    this.spaceHeld = false;
    if (this.controls) {
      this.controls.enabled = !this.playerView && this.toolsVisible;
      this.controls.mouseButtons.LEFT = -1 as unknown as THREE.MOUSE;
    }
    if (hadGesture) {
      this.refreshSelectionBox();
      this.refreshHandles();
      this.renderProps();
    }
    if ((rebuildPreview && hadGesture && this.playtest) || (before !== undefined && before !== JSON.stringify(this.data)))
      this.hooks.resetPreview();
    return hadGesture;
  }

  private releaseEditPointer(): void {
    const id = this.editPointerId;
    this.editPointerId = null;
    if (id === null || id === undefined) return;
    this.releasingCapture = true;
    try {
      if (this.dom.hasPointerCapture(id)) this.dom.releasePointerCapture(id);
    } catch {
      /* capture optional */
    } finally { this.releasingCapture = false; }
  }

  private resetCameraControls(): OrbitControls {
    const target = this.controls?.target.clone();
    this.controls?.dispose();
    this.controls = new OrbitControls(this.camera, this.dom);
    if (target) this.controls.target.copy(target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.enableRotate = this.viewMode === "3d";
    // A finger edits; adding a second finger cancels the edit and pans/zooms.
    // OrbitControls still tracks the first touch so it can start a pinch
    // smoothly, but must never orbit at the same time as a geometry drag.
    this.controls.touches.ONE = -1 as unknown as THREE.TOUCH;
    this.controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    this.controls.mouseButtons.LEFT = -1 as unknown as THREE.MOUSE;
    this.controls.mouseButtons.MIDDLE = THREE.MOUSE.PAN;
    this.controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
    this.controls.update();
    return this.controls;
  }

  private onPointerCancel = (event?: Event): void => {
    this.playPick = undefined;
    if (this.playtest && event?.type === "blur") this.cancelScrub?.();
    if (!this.active || this.playerView || this.releasingCapture) return;
    if (event && "pointerId" in event) {
      const id = (event as PointerEvent).pointerId;
      const wasTouch = this.touchPointers.delete(id);
      if (id === this.editPointerId) this.rollbackActiveGesture(true);
      else if (!wasTouch) return;
      // Lost capture does not reset OrbitControls' private pointer list.
      // Recreate its listeners/state and wait for remaining fingers to lift.
      this.touchNavigating = this.touchPointers.size > 0;
      this.resetCameraControls();
      return;
    }
    this.cancelScrub?.();
    this.rollbackActiveGesture(true);
    this.focusAnim = null;
    this.touchPointers.clear();
    this.touchNavigating = false;
    this.resetCameraControls();
  };

  exit(): void {
    if (!this.active) return;
    this.importSerial++;
    this.cancelScrub?.();
    const focused = document.activeElement as HTMLElement | null;
    if (focused && this.panel.contains(focused)) focused.blur();
    // Never leave the build mode stuck on: whoever closes the editor, the
    // next level built goes back to baked scenery. The paths that stay on
    // THIS level rebuild it themselves (see main.ts).
    setEditorBuild(false);
    if (!this.playerView) {
      this.to3D(); // a 2D work view must not leak its long-lens camera into play
      if (this.cameraDirty) this.saveCam(); // only user camera work is persistent
    }
    // A lost pointerup/tab switch is cancellation, not a partial hidden edit.
    this.rollbackActiveGesture(false);
    if (this.playCamera && !this.playerView) {
      const saved = this.playCamera;
      this.camera.position.copy(saved.position);
      this.camera.up.copy(saved.up);
      this.camera.quaternion.copy(saved.quaternion);
      this.camera.fov = saved.fov;
      this.camera.zoom = saved.zoom;
      this.camera.near = saved.near;
      this.camera.far = saved.far;
      this.camera.aspect = saved.aspect;
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld(true);
    }
    this.playCamera = null;
    this.active = false;
    if (!this.playerView) this.hooks.setView(false, this.changedThisSession);
    this.playerView = false;
    this.viewMode = "3d";
    this.saved3D = null;
    editorStorage.removeItem("solProtoEditorOpen");
    editorStorage.removeItem("solProtoEditorTarget");
    editorStorage.removeItem("solProtoEditorPlayerView");
    this.controls?.dispose();
    this.controls = null;
    this.touchPointers.clear();
    this.touchNavigating = false;
    document.body.classList.remove("ed-active", "ed-tools");
    this.panel.style.display = "none";
    if (this.popWrap) this.popWrap.style.display = "none";
    this.select(-1);
    this.cancelDraw();
    this.marquee = null;
    this.hideMarquee();
    this.dragging = false;
    this.dragSel = [];
    this.moveDrag = null;
    this.hdlDrag = null;
    this.downAt = null;
    this.focusAnim = null;
    this.spaceHeld = false;
    this.dom.style.cursor = "";
    this.gizmoDrag = null;
    this.teardownGizmo();
    this.setGhostsVisible(false);
    this.cancelPlacement();
    this.playPick = this.lastAim = undefined;
    this.placementControls?.updateAim();
    if (this.findPiece) this.findPiece.value = "";
    this.playtest = undefined;
    this.lastDraw = undefined;
    this.playtestEntry = undefined;
    this.sessionOnly = false;
    delete this.panel.dataset.playtest;
    delete this.panel.dataset.view;
    if (this.spawnMarker) {
      this.removeHelper(this.spawnMarker);
      this.spawnMarker = null;
      this.mineGuide = this.pursuitGuide = this.towGuide = this.roadGuide = this.forkGuide = undefined;
    }
  }

  update(): void {
    if (this.playerView || !this.toolsVisible) return;
    // layer-focus glide: ease the camera + orbit target toward the framed piece.
    // Set both before controls.update() so OrbitControls keeps the new pose.
    if (this.focusAnim && this.controls) {
      const a = this.focusAnim;
      const t = Math.min(1, (performance.now() - a.start) / 340);
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2; // easeInOutQuad
      this.camera.position.lerpVectors(a.fromP, a.toP, e);
      this.controls.target.lerpVectors(a.fromT, a.toT, e);
      if (t >= 1) this.focusAnim = null;
    }
    this.controls?.update();
    this.scaleMoveGizmo(); // arrows hold their on-screen size at any zoom
    // keep resize handles a steady on-screen size at any zoom; selected
    // nodes read a step bigger, and the invisible hit targets track along
    // Axis views use a long lens. Distance alone would make the handles
    // overlap each other even on a wide deck in plan view.
    const handleScale = this.handleMeshes.length ? 24 * this.worldUnitsPerPixel() : 0;
    this.handleMeshes.forEach((m, i) => {
      const base = this.camera.position.distanceTo(m.position) * handleScale;
      const def = this.hdlDefs[i];
      const selected = def?.vtx !== undefined && this.selVtxs.has(def.vtx);
      m.scale.setScalar(base * (selected ? 1.35 : 1));
      const hit = this.handleHits[i];
      if (hit) hit.scale.setScalar(base);
    });
    // group-scale gizmo handles: steady on-screen size too
    for (const h of this.gizmoHandles) {
      const base = THREE.MathUtils.clamp(
        this.camera.position.distanceTo(h.mesh.position) * 0.024,
        0.8,
        3.4,
      );
      h.mesh.scale.setScalar(base);
      h.hit.scale.setScalar(base * 1.6);
    }
    // periodic camera save: a refresh mid-edit comes back to this exact view
    const now = performance.now();
    if (this.active && this.cameraDirty && now - this.camSaveAt > 1500) {
      this.camSaveAt = now;
      this.saveCam();
    }
  }

  private saveCam(): void {
    if (!this.controls) return;
    try {
      editorStorage.setItem(
        `solProtoEditorCam:${this.targetId}`,
        JSON.stringify({
          // while a 2D view is up, persist the saved FREE view — a refresh
          // reopens in normal 3D, never stranded on the long 2D lens
          p: (this.viewMode === "3d"
            ? this.camera.position
            : (this.saved3D?.p ?? this.camera.position)
          )
            .toArray()
            .map((v) => +v.toFixed(2)),
          t: (this.viewMode === "3d"
            ? this.controls.target
            : (this.saved3D?.t ?? this.controls.target)
          )
            .toArray()
            .map((v) => +v.toFixed(2)),
        }),
      );
    } catch {
      /* storage full: skip */
    }
  }

  // the primary selection (last picked) — or -1
  private get selected(): number {
    return this.sel.length ? this.sel[this.sel.length - 1] : -1;
  }

  get selectedIndex(): number {
    return this.selected;
  }

  get selection(): number[] {
    return [...this.sel];
  }

  // test/debug hook: what would a click at these client coords select?
  pickAt(clientX: number, clientY: number): number {
    return this.pick({ clientX, clientY } as PointerEvent);
  }

  copyAsPark(): void {
    if (!this.active || this.cancelScrub || this.editPointerId != null || this.archived())
      throw new Error("Finish the current edit on a playable course first");
    const original = this.targetId;
    const copy = parkCopy(portableCourseCopy(this.data, this.targetId));
    this.importLevel(copy, copy.name);
    if (original === this.targetId) throw new Error(this.statusEl?.textContent || "Park copy rejected");
    if (userLevelStorageHealthy()) this.showMessage("SKATEPARK CREATED", this.targetName);
  }

  // Adopt a level file as a NEW level in the menu, then edit it. Never
  // overwrites the level that happens to be open.
  importLevel(d: CustomLevelData, name?: string): void {
    if (!this.active) return;
    const data = normalizeCustomLevelData(d);
    if (!data) {
      this.showMessage("BAD LEVEL FILE", "unsupported fields, invalid values or excessive geometry");
      return;
    }
    let probe: Level | null = null;
    try {
      probe = new Level(new THREE.Scene(), {
        id: "__editor_import_probe",
        name: name ?? data.name,
        data,
      }, this.getLevel());
    } catch {
      this.showMessage("BAD LEVEL FILE", "the level could not be built safely");
      return;
    } finally {
      probe?.dispose(this.getLevel());
    }
    if (!this.saveInspection()) return;
    const id = saveUserLevel({ id: "", name: name ?? data.name, data });
    if (!findLevel(id)?.data) { this.showMessage("LEVEL LIMIT REACHED", "export and remove an unused level first"); return; }
    const persisted = userLevelStorageHealthy();
    this.retarget(id);
    this.hooks.levelsChanged(id);
    this.showMessage(persisted ? "LEVEL IMPORTED" : "IMPORTED · SAVE FAILED",
      persisted ? findLevel(id)?.name ?? "" : "session only · export before reloading");
  }

  /** Point the time-of-day dropdown at whatever this.data now says. */
  private syncHistoryButtons(): void {
    if (this.saveButton) this.saveButton.disabled = !this.pendingEdits && !this.sessionOnly;
    if (this.undoButton) this.undoButton.disabled = this.undoStack.length === 0;
    if (this.redoButton) this.redoButton.disabled = this.redoStack.length === 0;
  }

  private syncSelectionFields(): void {
    for (const input of this.propsEl.querySelectorAll<HTMLInputElement>("input[data-property]")) {
      const get = this.numberGetters.get(input);
      if (get) input.value = String(get());
    }
  }

  private syncProjectFields(): void {
    if (this.playtest) this.syncSelectionFields();
    this.environment?.sync();
    if (this.skySelect) this.skySelect.value = asSkyPreset(this.data.sky);
    if (this.medalTimeInputs) {
      const times = resolveMedalTimes(this.targetId, this.data);
      for (const tier of TIME_MEDALS) {
        const input = this.medalTimeInputs[tier];
        if (input) input.value = String(times[tier]);
      }
    }
    for (const input of this.panel?.querySelectorAll<HTMLInputElement>('input[data-property]') ?? []) {
      const get = this.numberGetters.get(input);
      if (get) input.value = String(get());
    }
  }

  private syncSkySelect(): void {
    this.environment?.render();
    this.syncProjectFields();
  }

  /** Reset/delete read differently on a built-in than on a level you made. */
  syncFileButtons(): void {
    const builtin = isBuiltin(this.targetId);
    if (this.resetBtn) {
      this.resetBtn.dataset.label = builtin ? "restore original" : "start over";
      this.resetBtn.textContent = this.resetBtn.dataset.label;
      this.resetBtn.style.color = "";
      this.resetBtn.title = builtin
        ? "drop your edits and hand back the design the game shipped with"
        : "wipe this level back to a blank slate";
    }
    if (this.delBtn) {
      // a built-in is part of the game — it can't be removed from the menu
      this.delBtn.style.display = builtin ? "none" : "";
      this.delBtn.dataset.label = "delete level";
      this.delBtn.textContent = "delete level";
      this.delBtn.style.color = "";
    }
  }

  // Re-bind this editor session to another user level (import / duplicate).
  private retarget(id: string): void {
    this.importSerial++;
    const e = findLevel(id);
    if (!e) return;
    // Cancellation callbacks belong to the old level and may rebuild it.
    // Keep its identity intact until every old gesture has been unwound.
    this.cancelScrub?.();
    this.rollbackActiveGesture(false);
    this.cancelDraw();
    this.targetId = e.id;
    this.targetName = e.name;
    this.registryChanged = true;
    this.closedGroups.clear();
    if (this.nameInput) this.nameInput.value = e.name;
    editorStorage.setItem("solProtoEditorTarget", e.id);
    this.data = migrateCustomLevel(getEditData(e.id));
    this.initialTargetId = e.id;
    this.initialTargetName = e.name;
    this.initialJson = JSON.stringify(this.data);
    this.pristineBuiltin = false;
    this.forkOnFirstCommit = false;
    this.forkedLevelId = null;
    this.syncSkySelect();
    this.syncFileButtons();
    this.lastCommitted = JSON.stringify(this.data);
    this.undoStack.length = 0; // history belongs to the level, not the session
    this.redoStack.length = 0;
    this.lastCoalesce = "";
    this.lastCommitT = 0;
    this.syncHistoryButtons();
    this.select(-1);
    this.renderLayers();
    this.refreshSpawnMarker();
  }

  // main calls this after every rebuild so the highlight tracks fresh meshes
  onLevelRebuilt(): void {
    // TEST just built a play world with its own visibility. editorGhost also
    // marks real art (crate shells, checkpoints and instance batches) that
    // picking ignores. Hiding those nodes here leaves invisible colliders.
    if (!this.active) return;
    const kept = this.sel.filter((i) => i < this.data.components.length);
    if (kept.length !== this.sel.length) this.setSelection(kept);
    else this.refreshSelectionBox();
    if (this.resizeIdx >= this.data.components.length) this.resizeIdx = -1;
    this.refreshHandles();
    this.refreshSpawnMarker();
    this.setGhostsVisible(!this.playerView && this.toolsVisible);
  }

  // editorGhost also means "ignore when picking" on real art. Only borrow
  // hidden, tagged component guides. Never toggle an entire effect tree,
  // a shell batch, a checkpoint model or the art under a crate.
  private setGhostsVisible(on: boolean): void {
    const level = this.getLevel();
    if (this.playtest && this.forkOnFirstCommit && level !== this.playtest.level)
      level.pickRoot.visible = on;
    for (const guide of this.guides) guide.visible = false;
    this.guides.clear();
    if (on) for (const o of level.pickRoot.children) {
      if (o.userData.editorGhost && o.userData.editorIdx !== undefined && !o.visible) {
        this.guides.add(o);
        o.visible = true;
      }
    }
    if (!this.playtest) level.stageSetPieces(on);
  }

  // ---- data mutation + history ----

  private undoStack: EditorSnapshot[] = [];
  private redoStack: EditorSnapshot[] = [];
  private lastCommitted = "";

  // Ordinary editor transactions are whole-level objects. Fast edits are
  // arrays of patches sharing one immutable base until a structural change.
  private snapshot(): EditorSnapshot {
    return this.playtest && this.lastCommitted.startsWith("[")
      ? { base: this.playtest.base, delta: this.lastCommitted }
      : this.lastCommitted;
  }

  private acceptBaseline(persisted: boolean): void {
    if (!this.playtest) return;
    this.sessionOnly = !persisted || !userLevelStorageHealthy();
    this.bindPlaytest(this.playtest.player);
    this.hooks.levelsChanged();
    this.hooks.playtestChanged?.();
    this.lastDraw = undefined;
    this.renderState = this.selected < 0 ? "none" : "pending";
    this.panel.dataset.editorChanged = "0";
    this.updatePlaytestStatus();
  }

  private restoreCommittedData(selection = this.sel, resizeIdx = this.resizeIdx): void {
    this.data = migrateCustomLevel(JSON.parse(PlaytestTargets.expand(this.snapshot())) as CustomLevelData);
    this.sel = selection.filter(index => Number.isInteger(index) && index >= 0 &&
      index < this.data.components.length && !this.isLockedIdx(index));
    this.resizeIdx = this.sel.length === 1 && this.sel[0] === resizeIdx ? resizeIdx : -1;
    this.selVtxs.clear();
    this.hooks.resetPreview();
    this.renderLayers();
    this.renderProps();
    this.syncSkySelect();
    this.refreshSelectionBox();
    this.refreshHandles();
    this.refreshSpawnMarker();
  }

  /** An archived layout stays as it was. (An edit or a copy of one would also fill the browser's store by itself.) */
  private archived(): boolean {
    if (!isArchivedLevel(this.targetId)) return false;
    this.showMessage("ARCHIVED LEVEL", "it stays as it was · copy parts with ⌘C and paste them into another level");
    return true;
  }

  private trimHistory(): void {
    // One byte a character, two when a name holds one beyond Latin-1. The largest courses are 6 million characters: ten steps of one of those.
    const maxChars = 64 * 1024 * 1024;
    const bases = new Map<string, number>();
    let chars = 0;
    for (const v of [...this.undoStack, ...this.redoStack]) {
      const base = typeof v === "string" ? v : v.base;
      if (!bases.has(base)) chars += base.length;
      bases.set(base, (bases.get(base) ?? 0) + 1);
      if (typeof v !== "string") chars += v.delta.length;
    }
    while (chars > maxChars && this.undoStack.length + this.redoStack.length > 1) {
      const stack = this.undoStack.length > 1 ? this.undoStack : this.redoStack;
      const v = stack.shift()!;
      const base = typeof v === "string" ? v : v.base;
      const count = bases.get(base)! - 1;
      if (!count) chars -= base.length;
      bases.set(base, count);
      if (typeof v !== "string") chars -= v.delta.length;
    }
  }

  private recordCommit(now: string, coalesce: string): void {
    const t = performance.now();
    const chained =
      coalesce !== "" &&
      coalesce === this.lastCoalesce &&
      t - this.lastCommitT < 1000;
    if (this.lastCommitted && now !== this.lastCommitted && !chained) {
      this.undoStack.push(this.snapshot());
      if (this.undoStack.length > 100) this.undoStack.shift();
    }
    this.redoStack.length = 0; // every real edit forks history, coalesced or not
    this.trimHistory();
    this.lastCoalesce = coalesce;
    this.lastCommitT = t;
    this.lastCommitted = now;
    this.syncHistoryButtons();
  }

  private showPlaytestStatus(): void {
    this.panel.dataset.editorChanged = this.pendingEdits ? "1" : "0";
    this.updatePlaytestStatus();
    this.showMessage(this.pendingEdits ? "Changes save on close" : "Click a piece or press R3 to pick");
  }

  private commitInPlay(coalesce: string, indices = [this.selected]): boolean {
    const patch = this.hooks.canInspect?.() ? this.playtest!.apply(this.data, indices) : null;
    if (patch === null) {
      for (const i of indices) this.playtest!.resetField(this.data, i);
      this.syncSelectionFields();
      this.showMessage("CHANGE REJECTED", "Check the value and resume play");
      return false;
    }
    const now = patch === "[]" ? this.playtest!.base : patch;
    if (now !== this.lastCommitted) {
      this.recordCommit(now, coalesce);
      this.lastDraw = undefined;
      this.renderState = "pending";
      this.hooks.playtestChanged?.();
      this.refreshSelectionBox();
      this.showPlaytestStatus();
    }
    this.syncSelectionFields();
    return true;
  }

  // `coalesce`: edits sharing a key within a second merge into ONE undo step
  // (arrow-key nudge bursts, held number spinners)
  private commit(rebuild = true, coalesce = ""): boolean {
    // Selection, a handle click with zero travel, panel rendering, and focus
    // changes are not edits. Never normalize, autosave, rebuild, or create a
    // built-in override unless the working JSON actually changed.
    const beforePrune = JSON.stringify(this.data);
    const previous = PlaytestTargets.expand(this.snapshot());
    if (beforePrune === previous) {
      if (this.playtest) this.hooks.resetPreview();
      return true;
    }
    if (this.archived()) { this.restoreCommittedData(); return false; }
    // Linked names are part of native steering. Reject broken references
    // before staging a save. Keep an already-invalid legacy file editable.
    const problem = railForkProblem(this.data);
    if (problem && problem !== railForkProblem(JSON.parse(previous))) {
      this.restoreCommittedData();
      this.showMessage("RAIL FORK", problem);
      return false;
    }
    const special = (this.forkOnFirstCommit && this.targetId === this.initialTargetId) ||
      (this.pristineBuiltin && this.targetId === this.initialTargetId && beforePrune === this.initialJson);
    let prepared = special ? null : this.prepareDraft(this.targetId, this.draftName(), this.data);
    if ((!special && !prepared) || !this.hooks.preflight(prepared?.entry)) {
      this.restoreCommittedData();
      return false;
    }
    const selectedObjects = this.sel.map(index => this.data.components[index]).filter(Boolean);
    const resizedObject = this.data.components[this.resizeIdx];
    const previousSelection = [...this.sel];
    const previousResize = this.resizeIdx;
    this.data = migrateCustomLevel(this.data);
    const indices = new Map(this.data.components.map((component, index) => [component, index]));
    this.sel = selectedObjects.flatMap(component => {
      const index = indices.get(component); return index === undefined ? [] : [index];
    });
    this.resizeIdx = resizedObject ? indices.get(resizedObject) ?? -1 : -1;
    if (this.resizeIdx < 0) this.selVtxs.clear();
    let selectionAdjusted = previousSelection.length !== this.sel.length ||
      previousSelection.some((index, position) => index !== this.sel[position]);
    this.pruneGroups();
    let fork: { persisted: boolean } | null = null;
    if (
      this.forkOnFirstCommit &&
      this.targetId === this.initialTargetId &&
      JSON.stringify(this.data) !== this.initialJson
    ) {
      fork = this.forkHandBuiltDraft();
      if (!fork) { this.restoreCommittedData(previousSelection, previousResize); return false; }
    }
    let now = JSON.stringify(this.data);
    if (now === previous) {
      if (this.playtest) this.hooks.resetPreview();
      return true;
    }
    const restoringBuiltin = this.pristineBuiltin &&
      this.targetId === this.initialTargetId && now === this.initialJson;
    let persisted = fork?.persisted ?? true;
    if (!fork && restoringBuiltin) {
      restoreBuiltin(this.targetId);
      persisted = userLevelStorageHealthy();
    } else if (!fork) {
      // Keep numeric/property closures attached to the existing working
      // objects. Only structural canonicalization needs a fresh snapshot.
      if (!prepared || prepared.json !== now) {
        prepared = this.prepareDraft(this.targetId, this.draftName(), this.data);
        if (!prepared || !this.hooks.preflight(prepared.entry)) {
          this.restoreCommittedData(previousSelection, previousResize);
          return false;
        }
      }
      if (JSON.stringify(this.data) !== now) {
        this.restoreCommittedData(previousSelection, previousResize);
        this.showMessage("CHANGE REJECTED", "the working draft changed during validation; retry the edit");
        return false;
      }
      const result = commitPreparedUserLevelChange(prepared);
      if (!result.accepted) {
        this.restoreCommittedData(previousSelection, previousResize);
        this.showMessage("CHANGE REJECTED", "the saved level or library changed; retry the edit");
        return false;
      }
      persisted = result.persisted;
      if (now !== prepared.json) {
        this.data = JSON.parse(prepared.json) as CustomLevelData;
        now = prepared.json;
        this.sel = this.sel.filter(index => index < this.data.components.length);
        if (!this.sel.includes(this.resizeIdx)) this.resizeIdx = -1;
        selectionAdjusted = true;
      }
      this.targetName = prepared.entry.name;
    }
    this.recordCommit(now, coalesce);
    this.renderLayers();
    this.syncProjectFields();
    if (!persisted || !userLevelStorageHealthy())
      this.showMessage(
        "SAVE FAILED",
        "browser storage unavailable or full · this session is live, export before reloading",
      );
    if (rebuild || fork) this.hooks.rebuild(true);
    this.acceptBaseline(persisted);
    // keep the selection outline + scale gizmo on the new geometry (field
    // scaling changes the bounds without any pointer drag). Skipped mid-drag,
    // where the live handlers own the visuals.
    if (
      rebuild &&
      this.sel.length > 0 &&
      !this.gizmoDrag &&
      !this.hdlDrag &&
      !this.dragging
    ) {
      this.refreshSelectionBox();
    }
    if (persisted && userLevelStorageHealthy() && this.statusEl) {
      this.statusEl.textContent = "Saved in this browser · export to share or back up";
      this.statusEl.dataset.error = "0";
    }
    if (selectionAdjusted) this.renderProps();
    // Quota failures retain an accepted in-memory draft. Callers must only
    // roll back rejected edits, never erase an exportable session change.
    return true;
  }

  // swap in a history state WITHOUT recording it as a new edit
  private applyState(snapshot: EditorSnapshot): boolean {
    if (this.playtest && (typeof snapshot === "string" ? snapshot : snapshot.base) === this.playtest.base) {
      if (!this.hooks.canInspect?.()) return false;
      this.cancelPlacement();
      const delta = typeof snapshot === "string" ? "[]" : snapshot.delta;
      const changed = this.playtest.restore(this.data, delta);
      this.lastDraw = undefined;
      this.lastCommitted = typeof snapshot === "string" ? snapshot : snapshot.delta;
      this.lastCoalesce = "";
      this.hooks.playtestChanged?.();
      this.select(changed);
      this.showPlaytestStatus();
      return true;
    }
    const json = PlaytestTargets.expand(snapshot);
    const previousData = this.data;
    this.data = migrateCustomLevel(JSON.parse(json) as CustomLevelData);
    let canonical = JSON.stringify(this.data);
    let persisted = true;
    if (this.forkedLevelId && canonical === this.initialJson) {
      deleteUserLevel(this.forkedLevelId);
      this.targetId = this.initialTargetId;
      this.targetName = findLevel(this.initialTargetId)?.name ?? this.data.name;
      this.forkedLevelId = null;
      this.forkOnFirstCommit = true;
      this.registryChanged = false;
      editorStorage.setItem("solProtoEditorTarget", this.targetId);
      this.syncFileButtons();
      persisted = userLevelStorageHealthy();
    } else if (
      this.forkOnFirstCommit &&
      this.targetId === this.initialTargetId &&
      canonical !== this.initialJson
    ) {
      const fork = this.forkHandBuiltDraft();
      if (!fork) { this.data = previousData; return false; }
      persisted = fork.persisted;
      canonical = JSON.stringify(this.data);
    } else if (
      this.pristineBuiltin &&
      this.targetId === this.initialTargetId &&
      canonical === this.initialJson
    )
      restoreBuiltin(this.targetId);
    else {
      const historyName = canonical === this.initialJson ? this.initialTargetName || this.targetName : this.data.name || this.targetName;
      const prepared = this.prepareDraft(this.targetId, historyName, this.data);
      if (!prepared || !this.hooks.preflight(prepared.entry) || JSON.stringify(this.data) !== canonical) {
        this.data = previousData;
        return false;
      }
      const result = commitPreparedUserLevelChange(prepared);
      if (!result.accepted) { this.data = previousData; return false; }
      persisted = result.persisted;
      if (canonical !== prepared.json) this.data = JSON.parse(prepared.json) as CustomLevelData;
      canonical = prepared.json;
    }
    this.syncSkySelect(); // undo/redo can change the time of day
    this.lastCommitted = canonical;
    this.lastCoalesce = "";
    this.lastCommitT = 0;
    if (!persisted || !userLevelStorageHealthy())
      this.showMessage(
        "SAVE FAILED",
        "browser storage is full · export before reloading",
      );
    const wantedName = this.data.name?.trim();
    const savedEntry = findLevel(this.targetId);
    if (wantedName && savedEntry?.data && savedEntry.name !== cleanLevelName(wantedName))
      renameUserLevel(this.targetId, wantedName);
    this.targetName = findLevel(this.targetId)?.name ?? wantedName ?? this.targetName;
    if (this.nameInput) this.nameInput.value = this.targetName;
    this.hooks.levelsChanged();
    this.select(-1);
    this.hooks.rebuild(true);
    this.acceptBaseline(persisted);
    if (persisted && userLevelStorageHealthy() && this.statusEl) {
      this.statusEl.textContent = "History restored · saved in this browser";
      this.statusEl.dataset.error = "0";
    }
    return true;
  }

  undo(): void {
    this.cancelScrub?.();
    this.rollbackActiveGesture(true);
    const prev = this.undoStack[this.undoStack.length - 1];
    if (!prev) return;
    const current = this.playtest ? this.snapshot() : JSON.stringify(this.data);
    if (!this.applyState(prev)) return;
    this.undoStack.pop();
    this.redoStack.push(current);
    this.trimHistory();
    this.syncHistoryButtons();
  }

  redo(): void {
    this.cancelScrub?.();
    this.rollbackActiveGesture(true);
    const next = this.redoStack[this.redoStack.length - 1];
    if (!next) return;
    const current = this.playtest ? this.snapshot() : JSON.stringify(this.data);
    if (!this.applyState(next)) return;
    this.redoStack.pop();
    this.undoStack.push(current);
    this.trimHistory();
    this.syncHistoryButtons();
  }

  private addComponent(c: CustomComponent, preset?: Placement["type"]): void {
    const kind = c.kind ?? "wood";
    let spec: Placement | undefined = preset ? { type: preset } : undefined;
    if (preset === "enemy") spec = { type: preset, foe: c.foe };
    if (c.t === "crate" && liveCrateKind(kind) && Object.keys(c).every(k => ["t", "p", "kind"].includes(k)))
      spec = { type: "crate", kind };
    if (this.playtest && spec) {
      try {
        const [x, y, z] = c.p;
        if (this.playerView) this.previewPlacement({ ...spec, at: "near" });
        else {
          this.createPlacement({ ...spec, x, y, z });
          this.saveInspection();
        }
      } catch (error) { this.showMessage("PLACEMENT REJECTED", (error as Error).message); }
      return;
    }
    this.addBatch([c]);
  }

  /**
   * A timed step dropped near another of its kind joins that step's clock and
   * takes the turn after it, so by default one appears (or comes out of its
   * slot) exactly as the other goes. Alone, it keeps the plain clock.
   */
  private takeNextTimedTurn(c: CustomComponent): CustomComponent {
    if (c.t !== "phasepad" && c.t !== "slotstep") return c;
    let nearest: CustomComponent | null = null, best = 30;
    for (const other of this.data.components) {
      if (other.t !== c.t || other.amp !== undefined) continue;
      const d = Math.hypot(other.p[0] - c.p[0], other.p[1] - c.p[1], other.p[2] - c.p[2]);
      if (d < best) { best = d; nearest = other; }
    }
    if (!nearest) return c;
    const beats = nearest.beats ?? 2;
    return {
      ...c,
      cycle: nearest.cycle ?? 4,
      ...(nearest.phase !== undefined ? { phase: nearest.phase } : {}),
      ...(beats !== 2 ? { beats } : {}),
      ...((((nearest.beat ?? 0) + 1) % beats) !== 0 ? { beat: ((nearest.beat ?? 0) + 1) % beats } : {}),
      ...(nearest.slide !== undefined ? { slide: nearest.slide } : {}),
    };
  }

  // append a batch (duplicate/paste) as ONE undo step and select the copies.
  // The one-crystal / one-gate rules hold: one in the batch replaces the level's.
  private uniquePiece(type: string): boolean {
    return singletonTypes.some(t => t === type && (t !== "crystal" || !this.data.crystalTrials));
  }

  private addBatch(
    batch: CustomComponent[],
    commit = true,
    sourceGroups: CustomGroup[] = this.data.groups ?? [],
  ): boolean {
    if (batch.length === 0) return false;
    const noTrial = this.data.skatepark || this.data.hudMode === "bonus" || this.data.hudMode === "hub";
    if (batch.some(c => c.t === "clock" && (noTrial || this.data.gentle) || c.t === "comboorb" && noTrial)) {
      this.showMessage("ACTIVATOR UNAVAILABLE", noTrial ? "trial activators need a standard course" : "turn off beginner rules to place a clock");
      return false;
    }
    let clean = batch;
    const replacing = new Set<string>();
    for (const t of singletonTypes) {
      if (!this.uniquePiece(t)) continue;
      const last = clean.map((c) => c.t).lastIndexOf(t);
      if (last >= 0) {
        clean = clean.filter((c, i) => c.t !== t || i === last);
        replacing.add(t);
      }
    }
    if (clean.length === 0) return false;
    if (this.data.components.some(component => replacing.has(component.t) && component.lk)) {
      this.showMessage("COMPONENT LOCKED", "unlock the existing unique component before replacing it");
      return false;
    }
    const retained = this.data.components.filter((o) => !replacing.has(o.t));
    if (retained.length + clean.length > 10_000) {
      this.showMessage(
        "LEVEL LIMIT REACHED",
        "10,000 components is the safe editor maximum",
      );
      return false;
    }
    // Stage the entire batch before changing singleton furniture or group
    // wiring. A rejected paste must leave the level byte-for-byte unchanged.
    const previousSelection = [...this.sel];
    const previousResize = this.resizeIdx;
    const previousNodes = new Set(this.selVtxs);
    const previousSecretComboGem = this.data.secretComboGem;
    if (replacing.has("comboorb")) this.data.secretComboGem = true;
    // Duplicate the pool and its stops as a unit. A crate copied alone
    // keeps using the clock of its original pool.
    if (clean.some(c => c.tide)) {
      const used = new Set(retained.flatMap(c => c.tide ? [c.tide.id] : []));
      const ids = new Map<number, number>();
      let free = 1;
      for (const c of clean) if (c.tide) {
        const old = c.tide.id;
        while (used.has(free)) free++;
        const id = used.has(old) ? free : old;
        ids.set(old, id);
        used.add(id);
        c.tide.id = id;
      }
      for (const c of clean) if (c.drift) c.drift.pool = ids.get(c.drift.pool) ?? c.drift.pool;
    }
    // A pasted or duplicated rail is a new bar, outside the original fork.
    if (this.data.railNavigation) {
      const bound = forkRailNames(this.data);
      for (const c of clean) if (c.t === "rail" && c.nm && bound.has(c.nm)) delete c.nm;
    }
    this.remapGroups(clean, sourceGroups);
    this.data.components = [...retained, ...clean];
    if (commit && !this.commit()) {
      if (previousSecretComboGem === undefined) delete this.data.secretComboGem;
      else this.data.secretComboGem = previousSecretComboGem;
      this.setSelection(previousSelection);
      this.resizeIdx = previousResize;
      this.selVtxs = previousNodes;
      this.refreshHandles();
      this.renderProps();
      return false;
    }
    this.setSelection(clean.map(component => this.data.components.indexOf(component)));
    return true;
  }

  /** The API must never silently apply just the editable part of an assembly. */
  private checkAssembly(target: number | number[]): number[] {
    this.requireLiveTools();
    const indices = Array.isArray(target) ? target : [target];
    this.checkSelection(indices);
    const selected = new Set(indices);
    for (const root of new Set(indices.map(i => this.rootGroupOf(i))))
      if (root !== undefined && this.groupMembers(root).some(i => !selected.has(i)))
        throw new Error("Include every member of the group listed in groupIndices");
    return indices;
  }

  duplicateTargets(target: number | number[], delta: number[]): void {
    const indices = this.checkAssembly(target);
    if (!Array.isArray(delta) || delta.length !== 3 ||
        !Array.from(delta).every(v => Number.isFinite(v) && Math.abs(v) <= 200000) ||
        !delta.some(v => v !== 0)) throw new Error("Use a non-zero [dx, dy, dz] offset in metres");
    if (!this.duplicatePieces(indices, delta)) throw new Error(this.statusEl?.textContent || "Duplication rejected");
    this.cancelPlacement();
  }

  removeTargets(target: number | number[]): void {
    const indices = this.checkAssembly(target);
    if (indices.some(i => ["gate","clock","worldmap"].includes(this.data.components[i].t)))
      throw new Error("The finish gate, clock and campaign map cannot be removed");
    if (!this.deletePieces(indices)) throw new Error(this.statusEl?.textContent || "Removal rejected");
    this.cancelPlacement();
  }

  private deleteSelected(): void {
    if (this.sel.length === 0) return;
    // The gate and stopwatch are required furniture; secret activators are
    // ordinary optional components and can be deleted without regrowing.
    const KEEP = new Set(["gate", "clock"]);
    const dying = [...this.sel]
      .filter((i) => this.data.components[i] && !this.isLockedIdx(i) &&
        !KEEP.has(this.data.components[i].t));
    if (this.sel.some(i => KEEP.has(this.data.components[i]?.t)))
      this.showMessage(
        "GATE & ACTIVATORS STAY",
        "every level keeps its gate and stopwatch — move them instead",
      );
    if (dying.length) this.deletePieces(dying);
  }

  private deletePieces(dying: number[]): boolean {
    const required = this.data.skateCollectathon ? "wumpa" : this.data.crystalTrials === "challenge" ? "crystal" : undefined;
    if (required) {
      const removing = new Set(dying);
      if (!this.data.components.some((c,i) => c.t === required && !removing.has(i))) {
        this.showMessage("LAST GOAL", "change the exit goal in Project before removing all " + (required === "wumpa" ? "tokens" : "crystals"));
        return false;
      }
    }
    const previous = this.sel, resize = this.resizeIdx;
    const discard = new Set(dying);
    this.data.components = this.data.components.filter((_, i) => !discard.has(i));
    this.select(-1);
    if (this.commit()) return true;
    this.setSelection(previous);
    this.resizeIdx = resize;
    this.refreshHandles();
    return false;
  }

  private duplicateSelected(): void {
    if (this.sel.length) this.duplicatePieces(this.sel, [3, 0, 3]);
  }

  private duplicatePieces(indices: number[], delta: number[]): boolean {
    // The paste path relocates unique furniture. A duplicate must always
    // add a piece, never replace the original or a different singleton.
    if (indices.some(i => this.uniquePiece(this.data.components[i].t))) {
      this.showMessage("UNIQUE PIECE", "move the original or exclude it from the copy");
      return false;
    }
    return this.addBatch(indices.map(i => {
      const copy = deepClone(this.data.components[i]);
      setComponentPosition(copy, [copy.p[0]+delta[0], copy.p[1]+delta[1], copy.p[2]+delta[2]]);
      return copy;
    }));
  }

  // ---- clipboard ----

  copySelected(): void {
    if (this.sel.length === 0) return;
    this.clipboard = this.sel.map((i) => deepClone(this.data.components[i]));
    this.clipboardGroups = deepClone(this.data.groups ?? []);
    this.pasteBump = 0;
    this.lastPasteKey = "";
    this.showMessage(
      `COPIED ${this.clipboard.length}`,
      "paste with ⌘V — lands at the camera focus",
    );
  }

  cutSelected(): void {
    if (this.sel.length === 0) return;
    this.copySelected();
    this.deleteSelected();
  }

  // paste keeps the group's exact layout and heights; its X/Z centroid moves
  // to the camera focus. Pasting again at the same focus stacks with a bump
  // so repeats never land invisibly on top of each other.
  paste(): void {
    if (this.clipboard.length === 0) return;
    const t = this.controls ? this.controls.target : new THREE.Vector3();
    let cx = 0;
    let cz = 0;
    for (const c of this.clipboard) {
      cx += c.p[0];
      cz += c.p[2];
    }
    cx /= this.clipboard.length;
    cz /= this.clipboard.length;
    const key = `${Math.round(t.x)},${Math.round(t.z)}`;
    const bump = key === this.lastPasteKey ? this.pasteBump + 2 : 0;
    let dx = t.x - cx + bump;
    let dz = t.z - cz + bump;
    if (this.snap) {
      dx = snapHalf(dx);
      dz = snapHalf(dz);
    }
    // (only a toon park has paints, things that give way, and parts that stand in many places: the format refuses them anywhere else)
    const copies = this.clipboard.flatMap((c) => this.data.toonPark ? [c] : standing(c)).map((c) => {
      const copy = deepClone(c);
      if (!this.data.toonPark) { delete copy.paint; delete copy.wreck; }
      setComponentPosition(copy, [copy.p[0] + dx, copy.p[1], copy.p[2] + dz]);
      return copy;
    });
    if (this.addBatch(copies, true, this.clipboardGroups)) {
      this.pasteBump = bump;
      this.lastPasteKey = key;
      const paints = this.data.toonPark && new Set(toonPaintNames(this.data.toonPark)), plain = paints ? copies.filter((c) => c.paint !== undefined && !paints.has(c.paint)).length : 0;
      if (plain) this.showMessage("PASTED", `${plain} of ${copies.length} parts in plain stone: this park does not have their paint`);
    }
  }

  // ---- locks (per component; the outliner toggles them) ----

  private isLockedIdx(idx: number): boolean {
    return !!this.data.components[idx]?.lk;
  }

  // ---- groups (nesting: a group's parent is another group) ----

  private chainOf(idx: number): number[] {
    const c = this.data.components[idx];
    return c ? groupChainOf(c, this.data) : [];
  }

  private rootGroupOf(idx: number): number | undefined {
    const chain = this.chainOf(idx);
    return chain.length ? chain[chain.length - 1] : undefined;
  }

  private groupMembers(gid: number): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.data.components.length; i++) {
      if (this.chainOf(i).includes(gid)) out.push(i);
    }
    return out;
  }

  // a click on a grouped component means the whole (outermost) group —
  // minus anything on a locked layer
  private expandToGroup(idx: number): number[] {
    if (idx < 0) return [];
    const root = this.rootGroupOf(idx);
    const all = root === undefined ? [idx] : this.groupMembers(root);
    return all.filter((i) => !this.isLockedIdx(i));
  }

  private nextGroupId(): number {
    return (this.data.groups ?? []).reduce((m, g) => Math.max(m, g.id), -1) + 1;
  }

  /** API writes address complete groups only. The work-view gesture can
   * intentionally pull out a single member by drilling into its group. */
  groupTargets(indices: number[], dissolve = false): void {
    if (!Array.isArray(indices) || (!dissolve && indices.length < 2))
      throw new Error("Group at least two distinct component indices");
    this.checkAssembly(indices);
    const roots = new Set(indices.map(i => this.rootGroupOf(i)));
    if (dissolve && roots.has(undefined)) throw new Error("Choose only grouped pieces");
    if (!dissolve && !roots.has(undefined) && roots.size === 1)
      throw new Error("These pieces are already grouped");
    this.selectTarget(indices);
    if (!(dissolve ? this.ungroupSelection() : this.groupSelection())) throw new Error("Group change rejected");
  }

  // ⌘G: bundle the selection. Fully-selected existing groups nest INTO the
  // new group; loose components join it directly (a component that's only
  // partially group-selected is pulled out of its old group — Figma rules).
  groupSelection(): boolean {
    if (this.sel.length < 2) return false;
    if (!this.data.groups) this.data.groups = [];
    const G = this.nextGroupId();
    const selSet = new Set(this.sel);
    // read the WHOLE plan before mutating: reparenting mid-loop would send
    // later chain walks through the half-built new group
    const rootOf = new Map<number, number | undefined>();
    for (const idx of this.sel) rootOf.set(idx, this.rootGroupOf(idx));
    const fullRoots = new Set<number>();
    for (const idx of this.sel) {
      const r = rootOf.get(idx);
      if (
        r !== undefined &&
        !fullRoots.has(r) &&
        this.groupMembers(r).every((m) => selSet.has(m) && !this.isLockedIdx(m))
      ) {
        fullRoots.add(r);
      }
    }
    // fully-selected groups nest whole; everything else joins directly
    for (const idx of this.sel) {
      const r = rootOf.get(idx);
      if (r === undefined || !fullRoots.has(r))
        this.data.components[idx].grp = G;
    }
    for (const r of fullRoots) {
      const g = this.data.groups.find((x) => x.id === r);
      if (g) g.parent = G;
    }
    this.data.groups.push({ id: G });
    if (!this.commit()) return false;
    this.showMessage(
      `GROUPED ${this.sel.length}`,
      'a yellow ! switch reveals the group’s crates and outline platforms',
    );
    return true;
  }

  // ⌘⇧G: dissolve the selection's outermost group(s) one level
  ungroupSelection(): boolean {
    if (!this.data.groups) return false;
    const roots = new Set<number>();
    for (const idx of this.sel) {
      const r = this.rootGroupOf(idx);
      if (r !== undefined) roots.add(r);
    }
    if (roots.size === 0) return false;
    if ([...roots].some(root => this.groupMembers(root).some(index => this.isLockedIdx(index)))) {
      this.showMessage("GROUP LOCKED", "unlock every member before dissolving its group");
      return false;
    }
    for (const r of roots) {
      for (const c of this.data.components) if (c.grp === r) c.grp = undefined;
      for (const g of this.data.groups)
        if (g.parent === r) g.parent = undefined;
      this.data.groups = this.data.groups.filter((g) => g.id !== r);
    }
    if (!this.commit()) return false;
    this.showMessage("UNGROUPED");
    return true;
  }

  // drop group entries no component chain references (post delete/ungroup)
  private pruneGroups(): void {
    if (!this.data.groups || this.data.groups.length === 0) return;
    const used = new Set<number>();
    for (const c of this.data.components) {
      for (const id of groupChainOf(c, this.data)) used.add(id);
    }
    for (const group of this.data.groups)
      if (group.editorOnly || group.nm) {
        used.add(group.id);
        let parent = group.parent;
        while (parent !== undefined && !used.has(parent)) {
          used.add(parent);
          parent = this.data.groups.find((item) => item.id === parent)?.parent;
        }
      }
    this.data.groups = this.data.groups.filter((g) => used.has(g.id));
  }

  // pasted/duplicated components get a FRESH copy of their group structure
  // (same wiring within the batch, no leash back to the originals)
  private remapGroups(
    copies: CustomComponent[],
    sourceGroups: CustomGroup[] = this.data.groups ?? [],
  ): void {
    if (sourceGroups.length === 0) return;
    const source = { ...this.data, groups: sourceGroups };
    const referenced = new Set<number>();
    for (const c of copies)
      for (const id of groupChainOf(c, source)) referenced.add(id);
    if (referenced.size === 0) return;
    this.data.groups ??= [];
    const map = new Map<number, number>();
    let next = this.nextGroupId();
    for (const id of referenced) map.set(id, next++);
    for (const id of referenced) {
      const src = sourceGroups.find((g) => g.id === id);
      const parent =
        src?.parent !== undefined && map.has(src.parent)
          ? map.get(src.parent)
          : undefined;
      this.data.groups.push(
        parent !== undefined
          ? {
              id: map.get(id)!,
              parent,
              nm: src?.nm,
              editorOnly: src?.editorOnly,
            }
          : {
              id: map.get(id)!,
              nm: src?.nm,
              editorOnly: src?.editorOnly,
            },
      );
    }
    for (const c of copies) {
      if (c.grp !== undefined && map.has(c.grp)) c.grp = map.get(c.grp);
    }
  }

  // ---- selection + picking ----

  private select(idx: number): void {
    this.setSelection(idx < 0 ? [] : [idx]);
  }

  private setSelection(list: number[]): void {
    this.selVtxs.clear(); // node picks don't survive a selection change
    const seen = new Set<number>();
    const valid: number[] = [];
    for (const i of list) {
      if (Number.isInteger(i) && i >= 0 && i < this.data.components.length &&
        !this.isLockedIdx(i) && !seen.has(i)) {
        seen.add(i);
        valid.push(i);
      }
    }
    if (
      valid.length !== this.sel.length ||
      valid.some((value, index) => value !== this.sel[index])
    ) {
      this.lastCoalesce = "";
      this.lastCommitT = 0;
      // A settings jump on the previous piece mustn't hide the next
      // piece's name and controls. Keep the scroll position during edits.
      if (this.selPane) this.selPane.scrollTop = 0;
    }
    // resize handles only make sense on a lone component
    if (valid.length !== 1 || valid[0] !== this.resizeIdx) this.setResize(-1);
    this.sel = valid;
    if (this.playtest) {
      this.renderState = !valid.length ? "none" : this.lastDraw ?
        this.playtest.renderState(this.selected, this.camera, this.lastDraw) : "pending";
      this.updatePlaytestStatus();
    }
    this.refreshSelectionBox();
    this.renderProps();
    this.renderLayers(); // outliner rows highlight the live selection
    if (valid.length > 0) this.setPanelTab("sel"); // reveal the fields you just picked
  }

  private objectsFor(idx: number): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    for (const child of this.getLevel().pickRoot.children) {
      if (child.userData.editorIdx === idx) out.push(child);
    }
    return out;
  }

  private removeHelper(object: THREE.Object3D, disposeGeometry = true): void {
    this.scene.remove(object);
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    object.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (disposeGeometry && mesh.geometry) geometries.add(mesh.geometry);
      const list = Array.isArray(mesh.material)
        ? mesh.material
        : mesh.material
          ? [mesh.material]
          : [];
      for (const material of list) materials.add(material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }

  // Translation previews are separate from the real world. A drag must
  // never slide a live visual away from its collider, even on cancellation.
  private readonly moves = new Map<number, { mesh: THREE.Mesh; box: THREE.Box3 }>();

  private shiftPreview(index: number, delta: THREE.Vector3): void {
    if (!this.playtest || this.getLevel() !== this.playtest.level) {
      for (const ob of this.objectsFor(index)) ob.position.add(delta);
      return;
    }
    let move = this.moves.get(index);
    if (!move) {
      const source = this.dragSelectionBefore?.[this.sel.indexOf(index)] ?? index;
      const box = this.boxFor(source);
      if (!box) return;
      const mesh = this.previewBox();
      box.getSize(mesh.scale);
      move = { mesh, box };
      this.moves.set(index, move);
    }
    move.box.translate(delta).getCenter(move.mesh.position);
  }

  private clearMovePreviews(): void {
    for (const { mesh } of this.moves.values()) this.removeHelper(mesh);
    this.moves.clear();
  }

  private commitMove(coalesce = ""): void {
    if (this.playtest) {
      this.clearMovePreviews();
      if (this.sel.length && this.sel.every(i => this.playtest!.fields(i).includes("x"))) {
        if (this.commitInPlay(coalesce, this.sel)) this.saveInspection();
        this.refreshSelectionBox();
        this.renderProps();
        return;
      }
    }
    this.commit(true, coalesce);
  }

  private boxFor(idx: number): THREE.Box3 | null {
    if (this.playtest && this.playtest.level === this.getLevel()) {
      const live = this.moves.get(idx)?.box.clone() ?? this.playtest.box(idx);
      if (live) return live;
    }
    const objs = this.objectsFor(idx);
    if (objs.length === 0) return null;
    const box = new THREE.Box3();
    // The projection of a shot can extend across the entire encounter.
    for (const o of objs) if (!o.userData.enemySignal) box.expandByObject(o);
    return box.isEmpty() ? null : box;
  }

  // Cast the pointer into the real level geometry and return the nearest
  // surface point — skipping the pieces being dragged (so it can't snap onto
  // itself) and editor-only ghosts. This is how a 2D pointer resolves to a
  // sensible 3D depth: land on the thing under the cursor.
  private surfaceHitFor(e: PointerEvent): THREE.Vector3 | null {
    this.setRay(e);
    const hits = this.raycaster.intersectObject(this.getLevel().pickRoot, true);
    const sel = new Set(this.sel);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      let idx: number | undefined;
      let ghost = false;
      while (o) {
        if (o.userData.editorGhost) ghost = true;
        if (idx === undefined && o.userData.editorIdx !== undefined)
          idx = o.userData.editorIdx as number;
        o = o.parent;
      }
      if (ghost) continue; // zone slabs, arrows, other non-solid editor visuals
      if (idx !== undefined && sel.has(idx)) continue; // never snap to what you're holding
      return h.point.clone();
    }
    return null;
  }

  private selectionGuide() {
    if (this.playerView || !this.toolsVisible) return;
    // A normal click on a wired switch also selects the rest of its group.
    const index = this.sel.length === 1 ? this.selected : this.sel.find(i => switchKind(this.data.components[i]?.kind));
    if (index === undefined) return;
    const c = this.data.components[index];
    if (!c) return;
    const links = this.switchLinks(c);
    const connected = links?.targets ?? links?.switches;
    if (!connected?.length) return platformGuide(c) ?? enemyGuide(c,
      c.t === "enemy" ? this.getLevel().enemies.find(e => e.group.userData.editorIdx === index)?.homePosition?.y : undefined,
      c.foe === "railRider" ? this.getLevel() : undefined);
    const anchor = (i: number) => {
      const box = this.boxFor(i);
      if (!box || box.isEmpty()) return new THREE.Vector3(...this.data.components[i].p);
      return box.getCenter(new THREE.Vector3()).setY(box.max.y + .18);
    };
    return platformGuide(c, { from: anchor(index), to: connected.map(anchor), nitro: c.kind === "nitrobang" });
  }

  private refreshSelectionBox(): void {
    if (this.motionGuide) this.removeHelper(this.motionGuide);
    this.motionGuide = this.selectionGuide();
    if (this.motionGuide) this.scene.add(this.motionGuide);
    if (this.playtest && !this.toolsVisible) {
      for (const box of this.selBoxes) this.removeHelper(box);
      this.selBoxes = [];
      this.teardownGizmo();
      this.teardownMoveGizmo();
      return;
    }
    if (this.playerView && this.playtest && this.sel.length === 1 && this.selBoxes.length === 1) {
      // Avoid disposing and uploading the same box on each transform.
      const box = this.playtest.box(this.selected, this.selBoxes[0].box);
      if (box) { box.expandByScalar(.15); return; }
    }
    for (const b of this.selBoxes) this.removeHelper(b);
    this.selBoxes = [];
    for (const idx of this.sel) {
      const box = this.boxFor(idx);
      if (!box) continue;
      box.expandByScalar(0.15);
      // primary pops bright green; the rest of the selection reads softer
      const primary = idx === this.selected;
      const helper = new THREE.Box3Helper(
        box,
        new THREE.Color(primary ? 0x58e08a : 0x2f9a86),
      );
      if (this.playtest && this.panel.style.display === "none") helper.visible = false;
      this.scene.add(helper);
      this.selBoxes.push(helper);
    }

    // one blue hull per fully-selected group: the "this moves as a unit" read
    const roots = new Set<number>();
    for (const idx of this.sel) {
      const r = this.rootGroupOf(idx);
      if (r !== undefined) roots.add(r);
    }
    for (const r of roots) {
      const members = this.groupMembers(r);
      if (!members.every((m) => this.sel.includes(m) || this.isLockedIdx(m)))
        continue;
      const hull = new THREE.Box3();
      let any = false;
      for (const m of members) {
        const b = this.boxFor(m);
        if (b) {
          hull.union(b);
          any = true;
        }
      }
      if (!any) continue;
      hull.expandByScalar(0.32);
      const helper = new THREE.Box3Helper(hull, new THREE.Color(0x5aa9ff));
      this.scene.add(helper);
      this.selBoxes.push(helper);
    }
    if (!this.gizmoDrag) this.refreshGizmo(); // scale handles follow the selection
    if (!this.moveDrag) this.refreshMoveGizmo(); // ...and so does the move gizmo
  }

  // F: frame the selection (or the whole level) in the orbit view
  private frameSelection(): void {
    if (!this.controls) return;
    if (this.playerView) { this.showMessage("Use 3D or an axis view to frame the selection"); return; }
    this.onPointerCancel();
    this.cameraDirty = true;
    const box = new THREE.Box3();
    let any = false;
    const idxs = this.sel.length
      ? this.sel
      : this.data.components.map((_, i) => i);
    for (const idx of idxs) {
      const b = this.boxFor(idx);
      if (b) {
        box.union(b);
        any = true;
      }
    }
    if (!any) return;
    const cen = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    const dist = THREE.MathUtils.clamp(size * 1.1 + 6, 10, 120);
    const dir = new THREE.Vector3()
      .subVectors(this.camera.position, this.controls.target)
      .normalize();
    if (dir.lengthSq() < 0.5) dir.set(0.45, 0.7, 0.55).normalize();
    this.controls.target.copy(cen);
    this.camera.position.copy(cen).addScaledVector(dir, dist);
  }

  // Glide the camera to look at a world box, reasonably close. Keeps the current
  // view angle (just travels in), and eases over ~0.34s (driven in update()).
  private focusOnBox(box: THREE.Box3): void {
    if (!this.controls) return;
    if (this.playerView) { this.showMessage("Use 3D or an axis view to frame the selection"); return; }
    this.onPointerCancel();
    this.cameraDirty = true;
    const cen = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    const dist = THREE.MathUtils.clamp(size * 0.85 + 4, 6, 60); // close-up, but never inside a big piece
    const dir = new THREE.Vector3()
      .subVectors(this.camera.position, this.controls.target)
      .normalize();
    if (dir.lengthSq() < 0.5) dir.set(0.45, 0.6, 0.55).normalize();
    this.focusAnim = {
      fromP: this.camera.position.clone(),
      toP: cen.clone().addScaledVector(dir, dist),
      fromT: this.controls.target.clone(),
      toT: cen,
      start: performance.now(),
    };
  }

  // Double-click a layer row: fly the camera to that piece (or whole group).
  private focusOnItem(idx: number): void {
    const b = this.boxFor(idx);
    if (b) this.focusOnBox(b);
  }

  private focusOnGroup(gid: number): void {
    const box = new THREE.Box3();
    let any = false;
    for (const m of this.groupMembers(gid)) {
      const b = this.boxFor(m);
      if (b) {
        box.union(b);
        any = true;
      }
    }
    if (any) this.focusOnBox(box);
  }

  // ---- GROUP SCALE (Figma-style) ------------------------------------------
  // Scale a multi-selection about an anchor. Pieces that own a size resize
  // proportionately; fixed-size pieces (crates, pickups, the gate...) keep
  // their size but their POSITION scales, so the whole layout grows/shrinks
  // as one and everything stays in rational proportion.

  // world AABB of the current selection (unioned component footprints)
  private selectionBounds(): THREE.Box3 | null {
    this.getLevel().pickRoot.updateMatrixWorld(true); // footprints read world matrices
    const box = new THREE.Box3();
    let any = false;
    for (const idx of this.sel) {
      const b = this.boxFor(idx);
      if (b) {
        box.union(b);
        any = true;
      }
    }
    return any ? box : null;
  }

  // scale ONE component's intrinsic size fields (yaw-aware: a 90°/270° piece
  // has its local X/Z swapped relative to the world scale axes). No-op for
  // fixed-size types — they carry no size field.
  private scaleComponentSize(
    c: CustomComponent,
    sx: number,
    sy: number,
    sz: number,
  ): void {
    const yaw = (((c.yaw ?? 0) % 360) + 360) % 360;
    const yawRad = THREE.MathUtils.degToRad(yaw);
    const cs = Math.cos(yawRad);
    const sn = Math.sin(yawRad);
    // Project each local basis vector through the requested world-axis scale.
    // This is exact at quarter turns and continuous for freely yawed pieces;
    // unlike the old 45° binary swap it never jumps or scales a diagonal by
    // an unrelated single axis.
    const sLocX = Math.hypot(cs * sx, sn * sz);
    const sLocZ = Math.hypot(sn * sx, cs * sz);
    const horizontal = (sLocX + sLocZ) / 2;
    if (c.t === "mesh" && c.loopRadius !== undefined) {
      c.loopRadius *= c.loopKind === "wall" ? sLocZ : sy;
      c.w = (c.w ?? 12) * sLocX;
      c.loopOffset = (c.loopOffset ?? 0) * (c.loopKind === "wall" ? sy : sLocX);
      rebuildLoop(c);
      return;
    }
    if (c.t === "mesh" && c.vertices) {
      const originalScale = c.s ?? [1, 1, 1];
      const nextScale: [number, number, number] = [
        originalScale[0] * sLocX, originalScale[1] * sy, originalScale[2] * sLocZ,
      ];
      // A world-axis stretch of a freely rotated mesh can shear its local
      // vertices. Preserve that exact affine shape rather than approximating
      // it with three scale factors and quietly changing collision.
      const local = new THREE.Matrix4().makeScale(1 / nextScale[0], 1 / nextScale[1], 1 / nextScale[2])
        .multiply(new THREE.Matrix4().makeRotationY(-yawRad))
        .multiply(new THREE.Matrix4().makeScale(sx, sy, sz))
        .multiply(new THREE.Matrix4().makeRotationY(yawRad))
        .multiply(new THREE.Matrix4().makeScale(...originalScale));
      const point = new THREE.Vector3();
      c.vertices = c.vertices.slice();
      for (let index = 0; index < c.vertices.length; index += 3) {
        point.fromArray(c.vertices, index).applyMatrix4(local).toArray(c.vertices, index);
      }
      if (c.normals) {
        const normalMatrix = new THREE.Matrix3().getNormalMatrix(local);
        c.normals = c.normals.slice();
        for (let index = 0; index < c.normals.length; index += 3)
          point.fromArray(c.normals, index).applyNormalMatrix(normalMatrix).toArray(c.normals, index);
      }
      c.s = nextScale;
      return;
    }
    // Widths must be derived from the ORIGINAL path, before the knots below are
    // rewritten by the affine scale.
    const pathMetrics =
      (c.t === "woodpath" || c.t === "wallpath" || c.t === "coastwall") &&
      c.pts &&
      c.pts.length >= 2
        ? pathScaleMetrics(
            c.pts,
            c.curve,
            sx,
            sy,
            sz,
            c.t === "wallpath" && c.closed === true,
          )
        : null;
    if (c.pts && c.t !== "stone") { // (moveSetPiece has scaled a stone's route)
      // drawn nodes are authored in world XZ around p; radius + per-node height ride along
      c.pts = c.pts.map((pt) => {
        const q = [...pt] as number[];
        if ((c.t === "vertramp" || c.t === "worldmap" || c.t === "terrain") && yaw !== 0) {
          const a = THREE.MathUtils.degToRad(yaw);
          const cs = Math.cos(a);
          const sn = Math.sin(a);
          const wx = pt[0] * cs + pt[1] * sn;
          const wz = -pt[0] * sn + pt[1] * cs;
          const swx = wx * sx;
          const swz = wz * sz;
          q[0] = swx * cs - swz * sn;
          q[1] = swx * sn + swz * cs;
        } else {
          q[0] = pt[0] * sx;
          q[1] = pt[1] * sz;
        }
        if (q.length >= 3 && c.t !== "woodpath")
          q[2] = (pt as number[])[2] * horizontal;
        if (q.length >= 4) q[3] = (pt as number[])[3] * sy;
        return q as typeof pt;
      });
    }
    if (c.s)
      c.s = [
        deckDimension(c, 0, c.s[0] * sLocX),
        deckDimension(c, 1, c.s[1] * sy),
        deckDimension(c, 2, c.s[2] * sLocZ),
      ];
    switch (c.t) {
      case "wall":
        if (c.collisionHeight != null)
          c.collisionHeight = Math.max(0.2, c.collisionHeight * sy);
        break;
      case "ramp":
        if (c.len != null) c.len = Math.max(1, c.len * sLocZ);
        if (c.rise != null) c.rise *= sy;
        if (c.w != null) c.w = Math.max(1, c.w * sLocX);
        break;
      case "vertramp":
        if (!c.pts && c.len != null) c.len = Math.max(4, c.len * sLocZ);
        if (c.w != null) c.w = Math.max(0, c.w * sLocX);
        if (c.rise != null) c.rise = Math.max(0.5, c.rise * sy);
        if (c.lipRise != null) c.lipRise = Math.min(8, Math.max(0, c.lipRise * sy));
        if (c.outerBank != null) c.outerBank = Math.min(40, Math.max(0, c.outerBank * ((sLocX + sLocZ) / 2)));
        if (c.deck != null)
          c.deck = Math.max(0, c.deck * ((sLocX + sLocZ) / 2));
        break;
      case "rail":
      case "trickrail":
        if (!c.pts && c.len != null) c.len = Math.max(1, c.len * sLocZ);
        if (c.t === "rail" && c.amp != null) {
          const travelScale =
            c.axis === "y" ? sy : c.axis === "z" ? sz : sx;
          c.amp = Math.max(0, c.amp * travelScale);
        }
        break;
      case "rope":
        if (c.len != null) c.len = Math.max(2, c.len * sLocZ);
        if (c.amp != null) c.amp *= sy;
        break;
      case "enemy":
        if (c.range != null) c.range *= sLocX; // local direction of travel
        break;
      case "pendulum":
        if (c.len != null) c.len = Math.max(1, c.len * sy); // arm length is vertical
        break;
      case "ladder":
      case "ropeladder":
      case "rigging":
        c.len = THREE.MathUtils.clamp((c.len ?? LADDER.length) * sy, LADDER.min, LADDER.max);
        if (c.t === "rigging")
          c.w = THREE.MathUtils.clamp((c.w ?? RIGGING.width) * sLocX, RIGGING.minWidth, RIGGING.maxWidth);
        break;
      case "ropeswing":
        if (c.len != null) c.len = Math.max(2, c.len * sy); // rope length is vertical
        if (c.range != null) {
          const travelScale =
            c.axis === "y" ? sy : c.axis === "z" ? sz : sx;
          c.range = Math.max(0, c.range * travelScale);
        }
        break;
      case "camnode":
        if (c.radius != null) c.radius *= (sx + sz) / 2;
        break;
      case "bolt":
        if (c.bolt?.mark) c.bolt.mark = THREE.MathUtils.clamp(c.bolt.mark * (sx + sz) / 2, .5, 12);
        break;
      case "terrain":
        // Terrain's displaced strip is parameterized by world Z and its rows
        // always span world X (see Level.jungle), so X is its exact cross-axis.
        if (c.w != null) c.w = Math.max(1, c.w * sLocX);
        if (c.amp != null) c.amp *= sy;
        break;
      case "coastwall":
      case "wallpath": {
        const normalMean = pathMetrics
          ? pathMetrics.normalAt.reduce((sum, factor) => sum + factor, 0) /
            pathMetrics.normalAt.length
          : sLocX;
        if (c.w != null) c.w = Math.max(0.1, c.w * normalMean);
        if (!c.pts && c.len != null) c.len = Math.max(1, c.len * sLocZ);
        if (c.rise != null) c.rise = Math.max(0.2, c.rise * sy);
        if (c.wallHeights) {
          const scale = Math.max(sy, .2 / Math.max(...c.wallHeights));
          c.wallHeights = [c.wallHeights[0] * scale, c.wallHeights[1] * scale];
          c.rise = Math.max(...c.wallHeights);
        }
        if (c.collisionHeight != null)
          c.collisionHeight = Math.max(0.2, c.collisionHeight * sy);
        break;
      }
      case "woodpath": {
        const fallbackWidth = c.w ?? 6;
        if (pathMetrics && c.pts) {
          const sourceWidths = c.pts.map(
            (_, index) => c.widths?.[index] ?? fallbackWidth,
          );
          c.widths = sourceWidths.map((width, index) =>
            Math.max(0.8, width * pathMetrics.normalAt[index]),
          );
          // Every current knot is explicit now; keep `w` useful as the default
          // for a subsequently-added knot by applying a representative normal
          // factor instead of leaving stale pre-scale authoring state behind.
          const normalMean =
            pathMetrics.normalAt.reduce((sum, factor) => sum + factor, 0) /
            pathMetrics.normalAt.length;
          c.w = Math.max(0.8, fallbackWidth * normalMean);
        } else {
          // The runtime fallback path runs along Z, whose cross-axis is X.
          c.w = Math.max(0.8, fallbackWidth * Math.abs(sx));
          if (c.widths)
            c.widths = c.widths.map((width) =>
              Math.max(0.8, width * Math.abs(sx)),
            );
        }
        const longitudinal = pathMetrics?.lengthScale ?? Math.abs(sz);
        if (c.spacing != null)
          c.spacing = Math.max(0.18, c.spacing * longitudinal);
        if (c.baySpacing != null)
          c.baySpacing = Math.max(1.5, c.baySpacing * longitudinal);
        if (c.supportDepth != null)
          c.supportDepth = Math.max(0.8, c.supportDepth * sy);
        if (c.rise != null) c.rise = Math.max(0.8, c.rise * sy);
        break;
      }
      case "trickgate":
        if (c.radius != null)
          c.radius = Math.max(0.8, c.radius * ((sLocX + sy) / 2));
        break;
      case "grindosaurus":
        if (c.range != null) c.range = Math.max(0, c.range * sLocX);
        break;
      case "mover": {
        const a = THREE.MathUtils.degToRad(c.pathYaw ?? 0);
        const x = Math.hypot(Math.cos(a) * sx, Math.sin(a) * sz);
        const z = Math.hypot(Math.sin(a) * sx, Math.cos(a) * sz);
        // Stretch a diagonal route in world space, keeping the transformed
        // endpoints on the same ledges as the rest of a resized selection.
        if (a && !c.orbit && c.axis !== "y" && sx !== sz) {
          const alongZ = c.axis === "z";
          c.pathYaw = THREE.MathUtils.radToDeg(Math.atan2(
            Math.sin(a) * (alongZ ? sx : sz), Math.cos(a) * (alongZ ? sz : sx)));
        }
        if (c.amp != null) c.amp = Math.max(0, c.amp * (c.axis === "y" ? sy : c.axis === "z" ? z : x));
        if (c.orbit) c.orbit = [c.orbit[0] * (c.axis === "y" || c.axis === "z" ? x : sy), c.orbit[1] * (c.axis === "z" ? sy : z)];
        break;
      }
      case "stone":
        if (c.range != null)
          c.range = Math.max(0, c.range * (c.axis === "x" ? sx : sz));
        if (c.radius != null)
          c.radius = Math.max(0.25, c.radius * ((sx + sy + sz) / 3));
        break;
      case "torch":
        if (c.w != null) c.w = Math.max(0.05, c.w * horizontal);
        if (c.rise != null) c.rise = Math.max(0.05, c.rise * sy);
        break;
      case "decor": {
        const uniform = (sx + sy + sz) / 3;
        // Imported asset matrices multiply fitted dimensions by w. The s
        // update above already applies the requested resize; scaling both
        // would square it (a 2× group resize makes the prop 4× as large).
        if (c.w != null && !isCityAsset(c.dkind) && !isJungleAsset(c.dkind))
          c.w = Math.max(0.05, c.w * uniform);
        if (c.rise != null) c.rise = Math.max(0.05, c.rise * sy);
        if (c.len != null) c.len = Math.max(0.1, c.len * sLocX);
        break;
      }
    }
  }

  // mutate the selection in place (no undo step) — the live-drag path
  private applyScaleNoCommit(
    sx: number,
    sy: number,
    sz: number,
    anchor: THREE.Vector3,
  ): void {
    const cl = (v: number): number => Math.min(40, Math.max(0.02, v));
    sx = cl(sx);
    sy = cl(sy);
    sz = cl(sz);
    for (const idx of this.sel) {
      const c = this.data.components[idx];
      if (!c || c.t !== "mesh" || c.loopRadius === undefined) continue;
      const a = THREE.MathUtils.degToRad(c.yaw ?? 0), cs = Math.cos(a), sn = Math.sin(a);
      const localX = Math.hypot(cs * sx, sn * sz), localZ = Math.hypot(sn * sx, cs * sz);
      const wall = c.loopKind === "wall";
      const radius = c.loopRadius * (wall ? localZ : sy), width = (c.w ?? 12) * localX;
      const offset = (c.loopOffset ?? 0) * (wall ? sy : localX);
      if (Math.abs(cs * sn * (sx - sz)) > 1e-7 || Math.abs(localZ - sy) > 1e-7 || (wall && Math.abs(localX - localZ) > 1e-7) ||
          radius < 4 || radius > 80 || width < 2 || width > 40 || Math.abs(offset) > 80) {
        this.showMessage("KEEP THE LOOP CIRCULAR", "use proportional scaling or edit its radius, width, and exit offset in the inspector");
        return;
      }
    }
    for (const idx of this.sel) {
      const c = this.data.components[idx];
      if (!c) continue;
      this.materializeDims(c);
      if (c.drift) c.drift.stops = c.drift.stops.map(([x, z]) => [x * sx, z * sz]);
      if (c.tide) {
        c.tide.rise *= sy;
        if (c.tide.spill !== undefined) c.tide.spill *= sy;
        const channels = c.tide.channels;
        if (channels) {
          const [dx, dz] = c.tide.current;
          const speed = Math.hypot(dx, dz);
          const width = Math.hypot(dz * sx, dx * sz) / speed;
          const rate = speed / Math.hypot(dx * sx, dz * sz);
          c.tide.current = [dx * sx * rate, dz * sz * rate];
          for (const lip of channels.falls) {
            lip[0] *= sx; lip[1] *= sz; lip[2] *= sy; lip[3] *= width; lip[4] /= rate;
          }
          const [x, z, nx, nz] = channels.outlet;
          channels.outlet = [x * sx, z * sz, nx * sz, nz * sx];
        }
      }
      if(c.bridgeSpan)c.bridgeSpan=c.bridgeSpan.map(a=>[
        anchor.x+(a[0]-anchor.x)*sx,anchor.y+(a[1]-anchor.y)*sy,anchor.z+(a[2]-anchor.z)*sz,
      ]) as NonNullable<CustomComponent["bridgeSpan"]>;
      if (hasReturnSpot(c) && c.to)
        c.to = [
          anchor.x + (c.to[0] - anchor.x) * sx,
          anchor.y + (c.to[1] - anchor.y) * sy,
          anchor.z + (c.to[2] - anchor.z) * sz,
        ];
      if (c.t === "camnode" && c.cameraView)
        for (const key of ["cameraPosition", "cameraTarget"] as const)
          if (c[key]) c[key] = [
            anchor.x + (c[key]![0] - anchor.x) * sx,
            anchor.y + (c[key]![1] - anchor.y) * sy,
            anchor.z + (c[key]![2] - anchor.z) * sz,
          ];
      if (c.t === "woodpath" && c.supportBaseY !== undefined)
        c.supportBaseY = anchor.y + (c.supportBaseY - anchor.y) * sy;
      moveSetPiece(c, ([x, y, z]) => [anchor.x + (x - anchor.x) * sx, anchor.y + (y - anchor.y) * sy, anchor.z + (z - anchor.z) * sz],
        ([x, y, z], axis) => axis ? [x, y, z] : [x * sx, y * sy, z * sz]);
      if (c.t === "platform" && c.shoreSeaLevel !== undefined)
        c.shoreSeaLevel = anchor.y + (c.shoreSeaLevel - anchor.y) * sy;
      c.p = [
        anchor.x + (c.p[0] - anchor.x) * sx,
        anchor.y + (c.p[1] - anchor.y) * sy,
        anchor.z + (c.p[2] - anchor.z) * sz,
      ];
      if (c.copies) c.copies = c.copies.map(([x, y, z, ...rest]) => [x * sx, y * sy, z * sz, ...rest]);
      this.scaleComponentSize(c, sx, sy, sz);
    }
  }

  // ---- move gizmo (Maya-style translate manipulator) ----
  // Outside resize mode: three axis arrows and a centre box, parked at the
  // selection's middle. Free dragging the body still works — this is the
  // precision path, and in a 3D view it is the ONLY way to move along the axis
  // pointing into the screen, which a ground-plane drag cannot express at all.
  private refreshMoveGizmo(): void {
    this.teardownMoveGizmo();
    if (!this.active || this.playerView || !this.toolsVisible || this.sel.length === 0 || this.resizeIdx >= 0 || this.selVtxs.size > 0) return;
    const box = this.selectionBounds();
    if (!box) return;
    const g = new THREE.Group();
    g.position.copy(box.getCenter(new THREE.Vector3()));
    for (const a of MOVE_AXES) {
      const mat = new THREE.MeshBasicMaterial({
        color: a.color,
        depthTest: false,
        transparent: true,
      });
      const shaft = new THREE.Mesh(MOVE_SHAFT_GEO, mat);
      const tip = new THREE.Mesh(MOVE_TIP_GEO, mat);
      const hit = new THREE.Mesh(
        MOVE_HIT_GEO,
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      // the geometry is built up +Y; aim it down this axis
      for (const m of [shaft, tip, hit]) {
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.dir);
        m.renderOrder = 1000;
        g.add(m);
      }
      this.moveParts.push({ hit, ax: a.ax });
    }
    const cMat = new THREE.MeshBasicMaterial({
      color: 0xffe36e,
      depthTest: false,
      transparent: true,
    });
    const centre = new THREE.Mesh(MOVE_CENTRE_GEO, cMat);
    centre.renderOrder = 1000;
    g.add(centre);
    const cHit = new THREE.Mesh(
      MOVE_CENTRE_HIT_GEO,
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    g.add(cHit);
    this.moveParts.push({ hit: cHit, ax: "c" });
    this.scene.add(g);
    this.moveGroup = g;
    this.scaleMoveGizmo();
  }

  private teardownMoveGizmo(): void {
    if (this.moveGroup) {
      this.removeHelper(this.moveGroup, false);
      this.moveGroup = null;
    }
    this.moveParts = [];
  }

  /** World height of one CSS pixel at unit depth. */
  private worldUnitsPerPixel(): number {
    return 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.getEffectiveFOV()) / 2) /
      Math.max(1, this.dom.clientHeight);
  }

  private scaleMoveGizmo(): void {
    const g = this.moveGroup;
    if (!g) return;
    const dist = this.camera.position.distanceTo(g.position);
    g.scale.setScalar(Math.max(0.05, dist * this.worldUnitsPerPixel() * MOVE_GIZMO_PX));
  }

  // Grab an arrow. Returns true if one was hit (the body drag then stands down).
  private moveGrab(e: PointerEvent): boolean {
    if (this.moveParts.length === 0) return false;
    this.setRay(e);
    this.moveGroup?.updateMatrixWorld(true);
    const hits = this.raycaster.intersectObjects(
      this.moveParts.map((p) => p.hit),
      false,
    );
    if (hits.length === 0) return false;
    const part = this.moveParts.find((p) => p.hit === hits[0].object);
    if (!part || !this.moveGroup) return false;
    const origin = this.moveGroup.position.clone();
    const dir =
      part.ax === "c"
        ? new THREE.Vector3(0, 1, 0)
        : (MOVE_AXES.find(
            (a) => a.ax === part.ax,
          )!.dir.clone() as THREE.Vector3);
    // Drag plane: contains the axis and faces the camera as squarely as it can,
    // so pointer travel maps to axis travel without blowing up at grazing
    // angles. The centre handle and the Y arrow use the classic pair instead.
    let plane: THREE.Plane;
    if (part.ax === "c") {
      plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -origin.y);
    } else {
      const toCam = new THREE.Vector3()
        .subVectors(this.camera.position, origin)
        .normalize();
      const n = new THREE.Vector3()
        .crossVectors(dir, new THREE.Vector3().crossVectors(toCam, dir))
        .normalize();
      if (n.lengthSq() < 1e-6) n.copy(toCam);
      plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, origin);
    }
    const grab = new THREE.Vector3();
    if (!this.groundPoint(e, plane, grab)) return false;
    this.moveDrag = {
      ax: part.ax,
      plane,
      grab,
      dir,
      orig: this.sel.map((idx) => ({
        idx,
        p: [...this.data.components[idx].p] as [number, number, number],
      })),
    };
    if (this.controls) this.controls.enabled = false;
    try {
      this.dom.setPointerCapture(e.pointerId);
    } catch {
      /* capture optional */
    }
    this.downAt = null;
    return true;
  }

  // Live axis drag. Shift snaps the moving coordinate to WHOLE units.
  private moveGizmoMove(e: PointerEvent, shift: boolean): void {
    const d = this.moveDrag;
    if (!d) return;
    const hit = new THREE.Vector3();
    if (!this.groundPoint(e, d.plane, hit)) return;
    const delta = new THREE.Vector3().subVectors(hit, d.grab);
    let mv: THREE.Vector3;
    if (d.ax === "c") {
      mv = new THREE.Vector3(delta.x, 0, delta.z); // centre box: the ground plane
    } else {
      mv = d.dir.clone().multiplyScalar(delta.dot(d.dir)); // project onto the axis
    }
    const lead = d.orig[d.orig.length - 1] ?? d.orig[0];
    if (lead) {
      // snap the LEAD piece's destination, then everything keeps its offset —
      // so a snapped group lands on the grid without warping its own spacing
      const round = shift
        ? (v: number): number => Math.round(v)
        : this.snap
          ? snapHalf
          : (v: number): number => v;
      if (d.ax === "x" || d.ax === "c")
        mv.x = round(lead.p[0] + mv.x) - lead.p[0];
      if (d.ax === "y") mv.y = round(lead.p[1] + mv.y) - lead.p[1];
      if (d.ax === "z" || d.ax === "c")
        mv.z = round(lead.p[2] + mv.z) - lead.p[2];
    }
    for (const o of d.orig) {
      const c = this.data.components[o.idx];
      if (!c) continue;
      const t: [number, number, number] = [
        o.p[0] + mv.x,
        o.p[1] + mv.y,
        o.p[2] + mv.z,
      ];
      const dx = t[0] - c.p[0];
      const dy = t[1] - c.p[1];
      const dz = t[2] - c.p[2];
      if (!dx && !dy && !dz) continue;
      this.shiftPreview(o.idx, new THREE.Vector3(dx, dy, dz));
      setComponentPosition(c, t);
    }
    this.separateCrates(d.orig.map((o) => o.idx));
    this.refreshSelectionBox();
    this.renderProps();
    if (this.moveGroup) {
      const box = this.selectionBounds();
      if (box) this.moveGroup.position.copy(box.getCenter(new THREE.Vector3()));
    }
  }

  // ---- crates are solid to each other ----
  // Two boxes in the same space read as one broken box in play, so a move that
  // would bury a crate in another is pushed back out along whichever axis it
  // entered by least — it stacks or butts up against its neighbour instead of
  // sinking in. The whole moved set shares one correction so a dragged group
  // keeps its own spacing. With grid snap on the push rounds UP to the next
  // grid step, so separated crates still land on the grid.
  private separateCrates(moved: number[]): void {
    const movers = moved.filter(
      (i) => this.data.components[i]?.t === "crate" && this.boxFor(i),
    );
    if (movers.length === 0) return;
    const others: THREE.Box3[] = [];
    this.data.components.forEach((c, i) => {
      if (c.t !== "crate" || moved.includes(i)) return;
      const b = this.boxFor(i);
      if (b) others.push(b);
    });
    if (others.length === 0) return;
    const push = new THREE.Vector3();
    for (let pass = 0; pass < 3; pass++) {
      let best: THREE.Vector3 | null = null;
      let bestLen = Infinity;
      for (const i of movers) {
        const a = this.boxFor(i);
        if (!a) continue;
        a.translate(push);
        for (const b of others) {
          if (!a.intersectsBox(b)) continue;
          // shortest way out of b, per axis, signed
          const cand: [number, number, number][] = [
            [b.max.x - a.min.x, 0, 0],
            [b.min.x - a.max.x, 0, 0],
            [0, b.max.y - a.min.y, 0],
            [0, b.min.y - a.max.y, 0],
            [0, 0, b.max.z - a.min.z],
            [0, 0, b.min.z - a.max.z],
          ];
          for (const [cx, cy, cz] of cand) {
            const len = Math.abs(cx) + Math.abs(cy) + Math.abs(cz);
            if (len < bestLen) {
              bestLen = len;
              best = new THREE.Vector3(cx, cy, cz);
            }
          }
        }
      }
      if (!best || bestLen < 1e-4) break;
      if (this.snap) {
        // round the push AWAY from the neighbour to the next grid step
        const up = (v: number): number =>
          v === 0 ? 0 : Math.sign(v) * Math.ceil(Math.abs(v) / 0.5) * 0.5;
        best.set(up(best.x), up(best.y), up(best.z));
      }
      push.add(best);
      bestLen = Infinity;
    }
    if (push.lengthSq() < 1e-8) return;
    for (const i of moved) {
      const c = this.data.components[i];
      if (!c) continue;
      setComponentPosition(c, [c.p[0] + push.x, c.p[1] + push.y, c.p[2] + push.z]);
      this.shiftPreview(i, push);
    }
  }

  // ---- group-scale gizmo (bounding-box handles) ----
  // (re)build the gizmo: shown for a 2+ piece selection when not in
  // single-resize or node mode. Handles ride the selection's bounding box.
  private refreshGizmo(): void {
    this.teardownGizmo();
    if (
      !this.active || this.playerView || !this.toolsVisible ||
      this.sel.length < 2 ||
      this.resizeIdx >= 0 ||
      this.selVtxs.size > 0
    )
      return;
    const box = this.selectionBounds();
    if (!box) return;
    const g = new THREE.Group();
    for (const def of GIZMO_HANDLES) {
      const pos = this.gizmoPos(def, box);
      const mesh = new THREE.Mesh(
        HANDLE_GEO,
        new THREE.MeshBasicMaterial({
          color: def.corner ? 0x8fd4ff : 0x5aa9ff,
          depthTest: false,
          transparent: true,
        }),
      );
      mesh.position.copy(pos);
      mesh.renderOrder = 999;
      g.add(mesh);
      const hit = new THREE.Mesh(
        HANDLE_HIT_GEO,
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hit.position.copy(pos);
      g.add(hit);
      this.gizmoHandles.push({ mesh, hit, def });
    }
    this.scene.add(g);
    this.gizmoGroup = g;
    if (!this.gizmoHintShown) {
      this.gizmoHintShown = true;
      this.showMessage(
        "GROUP SCALE",
        "drag the blue box handles · or type group W/H/D · corner = proportional, Shift = free",
      );
    }
  }

  private teardownGizmo(): void {
    if (this.gizmoGroup) {
      this.removeHelper(this.gizmoGroup, false);
      this.gizmoGroup = null;
    }
    this.gizmoHandles = [];
  }

  private gizmoPos(def: GizmoHandle, box: THREE.Box3): THREE.Vector3 {
    return new THREE.Vector3(
      THREE.MathUtils.lerp(box.min.x, box.max.x, def.nx),
      THREE.MathUtils.lerp(box.min.y, box.max.y, def.ny),
      THREE.MathUtils.lerp(box.min.z, box.max.z, def.nz),
    );
  }

  // the fixed anchor while dragging a handle: the OPPOSITE side per scaled
  // axis (a +X handle scales about the −X face), box.min for the rest.
  private gizmoAnchor(def: GizmoHandle, box: THREE.Box3): THREE.Vector3 {
    const a = box.min.clone();
    for (const ax of def.ax) {
      if (ax === "x") a.x = def.nx >= 0.5 ? box.min.x : box.max.x;
      else if (ax === "z") a.z = def.nz >= 0.5 ? box.min.z : box.max.z;
      else a.y = def.ny >= 0.5 ? box.min.y : box.max.y;
    }
    return a;
  }

  // begin a gizmo drag from a raycast hit; returns true if a handle was grabbed
  private gizmoGrab(e: PointerEvent): boolean {
    if (this.gizmoHandles.length === 0) return false;
    this.setRay(e);
    this.gizmoGroup?.updateMatrixWorld(true);
    const targets = this.gizmoHandles.flatMap((h) => [h.mesh, h.hit]);
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return false;
    const obj = hits[0].object;
    const entry = this.gizmoHandles.find(
      (h) => h.mesh === obj || h.hit === obj,
    );
    if (!entry) return false;
    const box = this.selectionBounds();
    if (!box) return false;
    const def = entry.def;
    const anchor = this.gizmoAnchor(def, box);
    const handlePos = this.gizmoPos(def, box);
    // ground handles drag on a horizontal plane at the handle height; the top
    // (Y) handle drags on a camera-facing vertical plane through it.
    const plane = def.ax.includes("y")
      ? new THREE.Plane().setFromNormalAndCoplanarPoint(
          new THREE.Vector3()
            .subVectors(this.camera.position, handlePos)
            .setY(0)
            .normalize(),
          handlePos,
        )
      : new THREE.Plane(new THREE.Vector3(0, 1, 0), -handlePos.y);
    const grab = new THREE.Vector3();
    if (!this.groundPoint(e, plane, grab)) return false;
    this.gizmoDrag = {
      def,
      anchor,
      ext0: box.getSize(new THREE.Vector3()),
      orig: new Map(
        this.sel.map((idx) => [idx, deepClone(this.data.components[idx])]),
      ),
      plane,
      grab,
      min0: box.min.clone(),
    };
    if (this.controls) this.controls.enabled = false;
    try {
      this.dom.setPointerCapture(e.pointerId);
    } catch {
      /* capture optional */
    }
    this.downAt = null;
    return true;
  }

  // apply a live gizmo drag: derive scale factors from the pointer, restore the
  // grab snapshot, and scale about the anchor (no commit — that lands on up).
  private gizmoMove(e: PointerEvent, shift: boolean): void {
    const d = this.gizmoDrag;
    if (!d) return;
    const hit = new THREE.Vector3();
    if (!this.groundPoint(e, d.plane, hit)) return;
    const clampF = (v: number): number => Math.max(0.05, v);
    let sx = 1;
    let sy = 1;
    let sz = 1;
    const ax = d.def.ax;
    if (ax.includes("y")) {
      sy = clampF(Math.abs(hit.y - d.anchor.y) / Math.max(0.01, d.ext0.y));
    } else if (d.def.corner) {
      // corner: proportional (uniform X+Z) by default, Shift = free per-axis
      if (shift) {
        sx = clampF(Math.abs(hit.x - d.anchor.x) / Math.max(0.01, d.ext0.x));
        sz = clampF(Math.abs(hit.z - d.anchor.z) / Math.max(0.01, d.ext0.z));
      } else {
        const d0 = Math.hypot(d.grab.x - d.anchor.x, d.grab.z - d.anchor.z);
        const dn = Math.hypot(hit.x - d.anchor.x, hit.z - d.anchor.z);
        const f = clampF(dn / Math.max(0.01, d0));
        sx = f;
        sz = f;
      }
    } else if (ax.includes("x")) {
      sx = clampF(Math.abs(hit.x - d.anchor.x) / Math.max(0.01, d.ext0.x));
    } else if (ax.includes("z")) {
      sz = clampF(Math.abs(hit.z - d.anchor.z) / Math.max(0.01, d.ext0.z));
    }
    if (this.snap) {
      sx = Math.max(0.05, Math.round(sx * 20) / 20);
      sy = Math.max(0.05, Math.round(sy * 20) / 20);
      sz = Math.max(0.05, Math.round(sz * 20) / 20);
    }
    // restore the grab snapshot, then scale about the fixed anchor
    for (const [idx, orig] of d.orig)
      this.data.components[idx] = deepClone(orig);
    this.applyScaleNoCommit(sx, sy, sz, d.anchor);
    this.renderProps();
    const now = performance.now();
    if (now - this.lastLiveRebuild > 90) {
      this.lastLiveRebuild = now;
      this.hooks.rebuild();
    }
  }

  // arrow keys: nudge the selection one grid step, mapped to the camera view
  // (up = away from you). A burst of taps coalesces into one undo step.
  private nudge(fwd: number, right: number, up: number): void {
    if (this.sel.length === 0 || !this.controls) return;
    const step = this.snap ? 0.5 : 0.25;
    const f = this.playerView ? this.camera.getWorldDirection(new THREE.Vector3()) : new THREE.Vector3().subVectors(
      this.controls.target,
      this.camera.position,
    );
    f.y = 0;
    if (f.lengthSq() < 1e-6) f.set(0, 0, -1);
    f.normalize();
    // snap "forward" to the dominant world axis so nudges stay on-grid
    if (Math.abs(f.x) > Math.abs(f.z)) f.set(Math.sign(f.x), 0, 0);
    else f.set(0, 0, Math.sign(f.z));
    const r = new THREE.Vector3(-f.z, 0, f.x); // forward rotated to screen-right
    const d = new THREE.Vector3()
      .addScaledVector(f, fwd * step)
      .addScaledVector(r, right * step)
      .setY(up * step);
    for (const idx of this.sel) {
      const c = this.data.components[idx];
      setComponentPosition(c, [c.p[0] + d.x, c.p[1] + d.y, c.p[2] + d.z]);
    }
    this.commitMove("nudge");
  }

  private pick(e: PointerEvent): number {
    return this.pickHit({ x: e.clientX, y: e.clientY })?.index ?? -1;
  }

  private pickHit({ x, y }: { x: number; y: number }) {
    const r = this.dom.getBoundingClientRect();
    this.pointer.set(
      ((x - r.left) / r.width) * 2 - 1,
      -((y - r.top) / r.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    // A commit rebuilds the level synchronously; a click landing before the
    // next render (the 2nd half of a double-click) would raycast fresh meshes
    // with identity matrices — everything "at the origin" — and mis-pick.
    const root = this.getLevel().pickRoot;
    const native = this.playtest?.level.pickRoot === root && !this.forkOnFirstCommit;
    if (!native) root.updateMatrixWorld(true);
    const hits = native ? this.playtest!.pointerHits(this.raycaster, !this.playerView) : this.raycaster.intersectObjects(root.children, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o) {
        if (this.playerView && ((native && !o.visible) || o.userData.editorGhost)) break;
        if (o.userData.editorIdx !== undefined) {
          const idx = o.userData.editorIdx as number;
          // Locked layers are click-through in the work views. The player
          // camera reports the surface under the mouse even if it is locked.
          if (!this.playerView && this.isLockedIdx(idx)) break;
          return { index: idx, point: h.point.toArray(),
            normal: h.face?.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(h.object.matrixWorld)).toArray() };
        }
        o = o.parent;
      }
    }
    return null;
  }

  private groundPoint(
    e: PointerEvent,
    plane: THREE.Plane,
    out: THREE.Vector3,
  ): boolean {
    const r = this.dom.getBoundingClientRect();
    this.pointer.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      -((e.clientY - r.top) / r.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return this.raycaster.ray.intersectPlane(plane, out) !== null;
  }

  // ---- resize handles (double-click a component) ----

  private setResize(idx: number): void {
    const wasResizing = this.resizeIdx >= 0;
    this.resizeIdx = idx;
    this.refreshHandles();
    if (wasResizing && this.resizeIdx < 0) this.refreshMoveGizmo();
  }

  // Runtime-authored defaults, in one place. Property rendering and handle
  // display read these without writing them into sparse source data.
  private defaultSizeFor(c: CustomComponent): [number, number, number] | null {
    if (isNightworksSurface(c.dkind) && ["platform", "mover", "phasepad"].includes(c.t))
      return [5, 4, 5];
    if (c.t === "platform") return [8, 1, 8];
    if (c.t === "spinbridge") return [5, 0.36, 1.2];
    if (c.t === "tumblezone") return [6, 4, 6];
    if (c.t === "mesh") return [1, 1, 1];
    if (c.t === "decor") {
      if (isCityAsset(c.dkind)) return [...CITY_ASSETS[c.dkind].size] as [number,number,number];
      if (isJungleAsset(c.dkind)) return c.dkind === "carvedlog" && c.len
        ? [c.len, 1.1, 1.3] : [...JUNGLE_ASSETS[c.dkind].size];
      if (c.dkind === "block") return [6, 6, 6];
      if (c.dkind === "ruinblock") return [2.4, 1.6, 2.4];
      if (c.dkind === "coastalhouse") return [11.5, 8, 39];
      if (c.dkind && DECOR_DEFAULTS[c.dkind]?.s) return [...DECOR_DEFAULTS[c.dkind].s!] as [number, number, number];
      return null;
    }
    if (c.t === "rock") return [3, 2, 3];
    if (c.t === "thorn") return [...THORN_DEFAULT_SIZE];
    if (c.t === "wall") return [8, 4, 1];
    if (c.t === "pit") return [6, 1, 6];
    if (c.t === "crumble") return [3, 1, 3];
    if (c.t === "crusher") return [4, 3, 3];
    if (c.t === "mover") return [6, 0.8, 6];
    if (c.t === "conveyor") return [8, 0.5, 4];
    if (c.t === "phasepad") return [5, 0.6, 5];
    if (c.t === "slotstep") return [3, 0.5, 5];
    if (c.t === "trampoline" || c.t === "speedpad") return [5, 0.45, 5];
    if (c.t === "returnportal") return [3, 4, 1.2];
    if (c.t === "trickgate") return [12, 8, 0.6];
    if (c.t === "zone") return [14, 1, 10];
    return null;
  }

  // Fill defaults only in an explicit mutation snapshot (handle drag/group
  // scale), never merely because a component was selected or inspected.
  private materializeDims(c: CustomComponent): void {
    c.pts ??= this.defaultPointsFor(c);
    if (c.t === "coastwall") { c.w ??= 0.5; c.rise ??= 12; }
    const size = this.defaultSizeFor(c);
    if (size && !c.s) c.s = [...size];
    if (c.t === "ramp") {
      c.len = c.len ?? 10;
      c.rise = c.rise ?? 4;
      c.w = c.w ?? 8;
    } else if (c.t === "vertramp") {
      c.rise = c.rise ?? 6;
      c.w = c.w ?? 3;
      if (!c.pts) c.len = c.len ?? 30;
    } else if (c.t === "rail" || c.t === "trickrail" || c.t === "rope")
      c.len = c.len ?? 12;
    else if (c.t === "enemy") {
      const role = ENEMY_ROSTER[c.foe ?? "grunt"];
      if (role.movement !== "post") c.range ??= role.range;
    }
    else if (c.t === "pendulum") c.len = c.len ?? 5;
    else if (c.t === "ladder" || c.t === "ropeladder" || c.t === "rigging") {
      c.len ??= LADDER.length;
      if (c.t === "rigging") c.w ??= RIGGING.width;
    } else if (c.t === "ropeswing") c.len = c.len ?? 6;
    else if (c.t === "terrain") {
      c.w = c.w ?? 12;
      c.amp = c.amp ?? 0.45;
    } else if (c.t === "wallpath") {
      c.w = c.w ?? 1.2;
      c.rise = c.rise ?? 5;
      if (!c.pts) c.len = c.len ?? 30;
    } else if (c.t === "woodpath") {
      c.w = c.w ?? 6;
      c.s = c.s ?? [1, 0.32, 1];
      c.spacing = c.spacing ?? 0.55;
      c.baySpacing = c.baySpacing ?? 4.5;
      if (c.supports ?? c.scaffold)
        c.supportDepth = c.supportDepth ?? c.rise ?? 3.5;
    } else if (c.t === "trickgate") c.radius = c.radius ?? 2.2;
    else if (c.t === "grindosaurus") c.range = c.range ?? 4;
    else if (c.t === "stone") {
      c.range = c.range ?? 20;
      c.radius = c.radius ?? (c.cue ? 4 : 0.9); // (one that rolls a route is a boulder)
    } else if (c.t === "mover") c.amp = c.amp ?? 4;
    else if (c.t === "firetiki") {
      c.range ??= 7.1; c.cycle ??= 7.8; c.amp ??= 28; c.w ??= 1;
    } else if (c.t === "torch") {
      c.rise = c.rise ?? 2.2;
      c.w = c.w ?? 1;
    } else if (c.t === "decor") {
      const kind = c.dkind ?? "fern";
      if (
        [
          ...TROPICAL_PLANT_KINDS,
          "pine", "fern", "broadleaf", "flowers", "planter", "toadstool", "toadstools", "idol", "tree",
          "plants", "boulder", "rocks", "trunk", "slab",
        ].includes(kind)
      )
        c.w = c.w ?? 1;
      else if (isGroveKind(kind)) { if (kind !== 'grovesheet') c.w ??= 1; }
      else if (kind === "mossrock") c.w = c.w ?? 1.6;
      else if (kind === "jungletree") c.rise = c.rise ?? 9;
      else if (kind === "palm") c.rise = c.rise ?? 4.8;
      else if (kind === "vines") c.rise = c.rise ?? 4;
      else if (kind === "log") c.len = c.len ?? 13;
    }
  }

  private concreteClone(c: CustomComponent): CustomComponent {
    const copy = deepClone(c);
    this.materializeDims(copy);
    return copy;
  }

  private defaultPointsFor(c: CustomComponent): CustomComponent["pts"] {
    if (c.t === "worldmap") return worldMapComponentPoints();
    return defaultPathPoints(c);
  }

  private meshVertexWorldPosition(c: CustomComponent, index: number): THREE.Vector3 {
    return new THREE.Vector3().fromArray(c.vertices!, index * 3)
      .multiply(new THREE.Vector3(...(c.s ?? [1, 1, 1])))
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(c.yaw ?? 0))
      .add(new THREE.Vector3(...c.p));
  }

  private setMeshVertexWorldPosition(c: CustomComponent, index: number, world: THREE.Vector3): void {
    if (!c.vertices || index < 0 || index * 3 + 2 >= c.vertices.length) return;
    world.clone().sub(new THREE.Vector3(...c.p))
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), -THREE.MathUtils.degToRad(c.yaw ?? 0))
      .divide(new THREE.Vector3(...(c.s ?? [1, 1, 1])))
      .toArray(c.vertices, index * 3);
    // Stored normals describe the old triangles; the runtime regenerates
    // them from the edited surface when this optional array is absent.
    delete c.normals;
  }

  private deleteSelectedNodes(): boolean {
    const c = this.data.components[this.resizeIdx];
    if (!c || this.selVtxs.size === 0) return false;
    if (c.t === "worldmap") {
      this.showMessage("CAMPAIGN HUBS STAY", "move the hubs to edit the route; each one keeps its campaign destination");
      return true;
    }
    const points = c.pts ?? this.defaultPointsFor(c);
    if (!points) return false;
    const picked = new Set([...this.selVtxs].filter(i => i >= 0 && i < points.length));
    if (picked.size === 0) return false;
    const minimum = c.closed || ["platform", "wall", "pit"].includes(c.t) ? 3 : 2;
    if (points.length - picked.size < minimum) {
      this.showMessage(`KEEP ${minimum}+ NODES`, "the shape needs enough nodes to remain playable");
      return true;
    }
    c.pts = points.filter((_, i) => !picked.has(i));
    if (c.t === "stone" && picked.has(0)) c.p = [c.pts[0][0], c.pts[0][1], c.pts[0][2]!];
    if (c.widths) c.widths = c.widths.filter((_, i) => !picked.has(i));
    this.selVtxs.clear();
    this.commit();
    this.renderProps();
    return true;
  }

  private handleDefsFor(c: CustomComponent): HandleDef[] {
    const defs: HandleDef[] = traversalHandles(c);
    if (!c.pts) {
      const points = this.defaultPointsFor(c);
      if (points) return this.handleDefsFor({ ...c, pts: points });
    }
    if (c.t === "worldmap")
      return (c.pts ?? worldMapComponentPoints()).map((point, vtx) => ({
        pos: nodeWorldPosition(c, point),
        dir: new THREE.Vector3(0, 1, 0),
        vtx,
      }));
    // drawn shapes: every node is a handle, dragged freely on the ground
    // plane (the axis machinery below is for box faces). Rails are open
    // 2+ node paths; polygons need 3+.
    const isPoly =
      c.pts &&
      c.pts.length >= 3 &&
      (c.t === "platform" || c.t === "wall" || c.t === "pit");
    const isPath =
      c.pts &&
      c.pts.length >= 2 &&
      (c.t === "stone" ||
        c.t === "rail" ||
        c.t === "trickrail" ||
        c.t === "terrain" ||
        c.t === "vertramp" ||
        c.t === "woodpath" ||
        c.t === "coastwall" ||
        c.t === "wallpath");
    if (c.pts && (isPoly || isPath)) {
      const y =
        c.t === "wall"
          ? c.p[1] + (c.s?.[1] ?? 4)
          : c.t === "platform"
            ? c.p[1] + (c.s?.[1] ?? 1) / 2
            : c.p[1] + 0.15;
      // rail nodes ride their own height offsets (climbing grind lines)
      defs.push(...c.pts.map((pt, i) => {
        const pos = nodeWorldPosition(c, pt);
        pos.y = isPath
          ? c.t === "coastwall" ? c.p[1] + (c.rise ?? 12)
            : pos.y + (c.t === "wallpath" ? c.wallHeights?.[i] ?? c.rise ?? 5 : 0.1)
          : y;
        return { pos, dir: new THREE.Vector3(0, 1, 0), vtx: i };
      }));
      if (c.t !== "vertramp") return defs;
    }
    const P = new THREE.Vector3(c.p[0], c.p[1], c.p[2]);
    const UP = new THREE.Vector3(0, 1, 0);
    const yaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
    const loc = (x: number, y: number, z: number): THREE.Vector3 =>
      new THREE.Vector3(x, y, z).applyAxisAngle(UP, yaw);
    // drag a box face outward: s[idx] grows and (if anchored) the component
    // center shifts by half, so the OPPOSITE face stays where it was
    const face = (
      u: THREE.Vector3,
      at: THREE.Vector3,
      idx: number,
      min: number,
      anchor = true,
    ): void => {
      defs.push({
        pos: at,
        dir: u,
        apply: (orig, cc, d) => {
          const os = orig.s!;
          const v = deckDimension(orig, idx, Math.max(min, os[idx] + d));
          const ns: [number, number, number] = [os[0], os[1], os[2]];
          ns[idx] = v;
          cc.s = ns;
          const g = anchor ? (v - os[idx]) / 2 : 0;
          setComponentPosition(cc, [
            orig.p[0] + u.x * g,
            orig.p[1] + u.y * g,
            orig.p[2] + u.z * g,
          ]);
          if (selfPinned(orig)) cc.bridgeSpan = deckPins(cc);
        },
      });
    };
    // length-ish scalar (rail/pipe len, ramp w, enemy range); recenter keeps
    // the far end planted while this end follows the handle
    const span = (
      u: THREE.Vector3,
      at: THREE.Vector3,
      key: "len" | "w" | "range",
      min: number,
      recenter: boolean,
      max = Infinity,
    ): void => {
      defs.push({
        pos: at,
        dir: u,
        apply: (orig, cc, d) => {
          const v = THREE.MathUtils.clamp((orig[key] as number) + d, min, max);
          cc[key] = v;
          const g = recenter ? (v - (orig[key] as number)) / 2 : 0;
          cc.p = [
            orig.p[0] + u.x * g,
            orig.p[1] + u.y * g,
            orig.p[2] + u.z * g,
          ];
        },
      });
    };
    if (c.t === "thorn") {
      const s = c.s ?? this.defaultSizeFor(c)!;
      for (const [axis, index] of [[new THREE.Vector3(1, 0, 0), 0], [new THREE.Vector3(0, 0, 1), 2]] as const)
        for (const sign of [-1, 1]) {
          const direction = axis.clone().applyAxisAngle(UP, yaw).multiplyScalar(sign);
          face(direction, P.clone().addScaledVector(direction, s[index] / 2), index, 0.2);
        }
      // A thorn's Y anchor is its base, unlike a centre-anchored box.
      face(UP, P.clone().setY(P.y + s[1]), 1, 0.2, false);
      defs.push({ pos: P.clone(), dir: new THREE.Vector3(0, -1, 0),
        apply: (orig, cc, distance) => {
          const height = Math.max(0.2, orig.s![1] + distance);
          cc.s = [orig.s![0], height, orig.s![2]];
          cc.p = [orig.p[0], orig.p[1] - (height - orig.s![1]), orig.p[2]];
        } });
    } else if (c.t === "gate" && c.invisible && c.w !== undefined && !this.data.downhill && !this.data.encounter) {
      // Widen the opening symmetrically. The pad and finish anchor stay put.
      for (const sign of [-1, 1]) {
        const dir = loc(sign,0,0);
        defs.push({ dir, pos: P.clone().setY(P.y + 2).addScaledVector(dir, c.w / 2),
          apply(orig, target, delta) { target.w = Math.max(1, orig.w! + 2 * delta); } });
      }
    } else if (c.t === "platform" || c.t === "rock" || c.t === "tumblezone" || isDeckBlock(c)) {
      const s = c.s ?? this.defaultSizeFor(c)!;
      face(
        loc(1, 0, 0),
        P.clone().addScaledVector(loc(1, 0, 0), s[0] / 2),
        0,
        0.5,
      );
      face(
        loc(-1, 0, 0),
        P.clone().addScaledVector(loc(-1, 0, 0), s[0] / 2),
        0,
        0.5,
      );
      if (!c.checkpointTrip) for (const sign of [-1,1]) {
        const dir = loc(0, 0, sign);
        face(dir, P.clone().addScaledVector(dir, s[2] / 2), 2, 0.5);
      }
      face(new THREE.Vector3(0, 1, 0), P.clone().setY(P.y + s[1] / 2), 1, 0.5);
      face(new THREE.Vector3(0, -1, 0), P.clone().setY(P.y - s[1] / 2), 1, 0.5);
    } else if (c.t === "wall") {
      const s = c.s ?? this.defaultSizeFor(c)!;
      const mid = P.clone().setY(P.y + s[1] / 2); // p is the BASE center
      const ux = loc(1, 0, 0); // handles ride the SPUN faces
      const uz = loc(0, 0, 1);
      face(ux, mid.clone().addScaledVector(ux, s[0] / 2), 0, 0.5);
      face(
        ux.clone().negate(),
        mid.clone().addScaledVector(ux, -s[0] / 2),
        0,
        0.5,
      );
      face(uz, mid.clone().addScaledVector(uz, s[2] / 2), 2, 0.5);
      face(
        uz.clone().negate(),
        mid.clone().addScaledVector(uz, -s[2] / 2),
        2,
        0.5,
      );
      face(
        new THREE.Vector3(0, 1, 0),
        P.clone().setY(P.y + s[1]),
        1,
        0.5,
        false,
      ); // grows up from the base
    } else if (c.t === "spinbridge") {
      const [span, th, width] = c.s ?? this.defaultSizeFor(c)!;
      const along = loc(1,0,0), across = loc(0,0,1);
      const mid = P.clone().addScaledVector(along,span/2);
      // Span grows out from the hinge. Width handles move the hinge across
      // the deck so the opposite side stays fixed.
      face(along, P.clone().addScaledVector(along,span), 0, .1, false);
      face(across, mid.clone().addScaledVector(across,width/2), 2, .1);
      face(across.clone().negate(), mid.clone().addScaledVector(across,-width/2), 2, .1);
      face(loc(0,-1,0), mid.clone().setY(mid.y - th), 1, .01, false);
    } else if (
      c.t === "pit" ||
      c.t === "crumble" ||
      c.t === "crusher" ||
      c.t === "mover" ||
      c.t === "conveyor" ||
      c.t === "phasepad" ||
      c.t === "slotstep" ||
      c.t === "trampoline" ||
      c.t === "speedpad" ||
      c.t === "returnportal" ||
      c.t === "trickgate" ||
      c.t === "zone"
    ) {
      const s = c.s ?? this.defaultSizeFor(c) ?? [8, 1, 8];
      const deck = ["mover","phasepad","slotstep","crumble","conveyor","trampoline","speedpad"].includes(c.t);
      const y = deck ? P.y - s[1] / 2 :
        c.t === "crusher" ? P.y + 1.2 : c.t === "zone" ? P.y + 0.5 : P.y;
      const mid = P.clone().setY(y);
      const ux = loc(1, 0, 0); // spun pits/crumbles keep handles on their faces (crusher/zone yaw = 0)
      const uz = loc(0, 0, 1);
      face(ux, mid.clone().addScaledVector(ux, s[0] / 2), 0, 1);
      face(
        ux.clone().negate(),
        mid.clone().addScaledVector(ux, -s[0] / 2),
        0,
        1,
      );
      face(uz, mid.clone().addScaledVector(uz, s[2] / 2), 2, 1);
      face(
        uz.clone().negate(),
        mid.clone().addScaledVector(uz, -s[2] / 2),
        2,
        1,
      );
      if (c.t === "mover") defs.push(...moverHandles(c));
      if (deck) face(loc(0,-1,0), P.clone().setY(P.y - s[1]), 1, .01, false);
    } else if (c.t === "ramp") {
      const len = c.len ?? 10;
      const rise = c.rise ?? 4;
      const w = c.w ?? 8;
      const zl = loc(0, 0, 1); // toward the LOW end
      const xl = loc(1, 0, 0);
      span(
        zl,
        P.clone()
          .addScaledVector(zl, len / 2)
          .setY(P.y + 0.2),
        "len",
        1,
        true,
      );
      span(
        zl.clone().negate(),
        P.clone()
          .addScaledVector(zl, -len / 2)
          .setY(P.y + rise),
        "len",
        1,
        true,
      );
      span(
        xl,
        P.clone()
          .addScaledVector(xl, w / 2)
          .setY(P.y + rise / 2),
        "w",
        1,
        true,
      );
      span(
        xl.clone().negate(),
        P.clone()
          .addScaledVector(xl, -w / 2)
          .setY(P.y + rise / 2),
        "w",
        1,
        true,
      );
      defs.push({
        pos: P.clone()
          .addScaledVector(zl, -len / 2)
          .setY(P.y + rise + 0.4),
        dir: new THREE.Vector3(0, 1, 0),
        apply: (orig, cc, d) => {
          cc.rise = orig.rise! + d;
        },
      });
    } else if (c.t === "rail" || c.t === "trickrail" || c.t === "rope") {
      const u = loc(0, 0, 1); // (sin yaw, 0, cos yaw): the run of the line
      const len = c.len ?? 12;
      span(u, P.clone().addScaledVector(u, len / 2), "len", c.t === "rope" ? 2 : 1, true);
      span(
        u.clone().negate(),
        P.clone().addScaledVector(u, -len / 2),
        "len",
        c.t === "rope" ? 2 : 1,
        true,
      );
    } else if (c.t === "vertramp") {
      // A drawn spine is sized by its nodes; a straight part gets a length
      // handle each end. Both get the two that matter everywhere: how wide
      // the flat is, and how big the transition is.
      const R = c.rise ?? 6;
      const F = c.w ?? 3;
      const lipLat = F + R * Math.sin(THREE.MathUtils.degToRad(c.arc ?? 90));
      const lipY = R * (1 - Math.cos(THREE.MathUtils.degToRad(c.arc ?? 90))) + (c.lipRise ?? 0);
      const xl = loc(1, 0, 0);
      if (!c.pts) {
        const zl = loc(0, 0, 1);
        const len = c.len ?? 30;
        span(
          zl,
          P.clone()
            .addScaledVector(zl, len / 2)
            .setY(P.y + 0.2),
          "len",
          2,
          true,
        );
        span(
          zl.clone().negate(),
          P.clone()
            .addScaledVector(zl, -len / 2)
            .setY(P.y + 0.2),
          "len",
          2,
          true,
        );
        span(
          xl,
          P.clone()
            .addScaledVector(xl, F)
            .setY(P.y + 0.2),
          "w",
          1,
          true,
        );
        if ((c.vkind ?? "quarter") === "half") {
          span(
            xl.clone().negate(),
            P.clone()
              .addScaledVector(xl, -F)
              .setY(P.y + 0.2),
            "w",
            1,
            true,
          );
        }
      }
      // the coping itself: drag it out and up, and the transition grows
      defs.push({
        pos: P.clone()
          .addScaledVector(xl, lipLat)
          .setY(P.y + lipY),
        dir: new THREE.Vector3(0, 1, 0),
        apply: (orig, cc, d) => {
          cc.rise = Math.max(0.5, orig.rise! + d);
        },
      });
    } else if (c.t === "enemy" && ENEMY_ROSTER[c.foe ?? "grunt"].movement !== "post") {
      const r = c.range ?? ENEMY_ROSTER[c.foe ?? "grunt"].range;
      const quarter = enemyQuarter(c.yaw);
      const alongZ = quarter % 2 === 1;
      const patrol = alongZ ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
      span(
        patrol,
        P.clone().addScaledVector(patrol, r).setY(P.y + 0.4),
        "range",
        0,
        false,
      );
      span(
        patrol.clone().negate(),
        P.clone().addScaledVector(patrol, -r).setY(P.y + 0.4),
        "range",
        0,
        false,
      );
    } else if (c.t === "ladder" || c.t === "ropeladder" || c.t === "rigging") {
      if (c.t === "rigging") {
        for (const sign of [-1, 1]) {
          const dir = loc(sign, 0, 0);
          span(dir, P.clone().addScaledVector(dir, (c.w ?? RIGGING.width) / 2),
            "w", RIGGING.minWidth, true, RIGGING.maxWidth);
        }
      }
      defs.push({
        pos: P.clone().setY(P.y - (c.len ?? LADDER.length)),
        dir: new THREE.Vector3(0, -1, 0),
        apply: (orig, cc, d) => { cc.len = THREE.MathUtils.clamp((orig.len ?? LADDER.length) + d, LADDER.min, LADDER.max); },
      });
    } else if (c.t === "pendulum" || c.t === "ropeswing") {
      const len = c.len ?? (c.t === "ropeswing" ? 6 : 5);
      defs.push({
        pos: P.clone().setY(P.y - len),
        dir: new THREE.Vector3(0, -1, 0),
        apply: (orig, cc, d) => {
          cc.len = Math.max(c.t === "ropeswing" ? 2 : 1, orig.len! + d);
        },
      });
    }
    return defs;
  }

  private refreshHandles(): void {
    if (this.handleGroup) {
      this.removeHelper(this.handleGroup, false);
      this.handleGroup = null;
    }
    this.handleMeshes = [];
    this.handleHits = [];
    this.hdlDefs = [];
    if (!this.active || this.playerView || !this.toolsVisible || this.resizeIdx < 0) return;
    const c = this.data.components[this.resizeIdx];
    if (!c) {
      this.resizeIdx = -1;
      return;
    }
    this.hdlDefs = this.handleDefsFor(c);
    if (this.hdlDefs.length === 0) {
      this.resizeIdx = -1;
      return;
    }
    // The translate arrows have generous hit targets which would intercept
    // drags on the positive ends of both deck and route in axis views.
    this.teardownMoveGizmo();
    const g = new THREE.Group();
    this.hdlDefs.forEach((def, i) => {
      const m = new THREE.Mesh(
        HANDLE_GEO,
        new THREE.MeshBasicMaterial({
          color: NODE_COLOR,
          depthTest: false,
          transparent: true,
          opacity: 0.92,
        }),
      );
      m.renderOrder = 999; // draw on top: grabbable even inside geometry
      m.position.copy(def.pos);
      m.userData.hdl = i;
      g.add(m);
      this.handleMeshes.push(m);
      // fat invisible twin: the actual click target (forgiving at any zoom)
      const hit = new THREE.Mesh(
        HANDLE_HIT_GEO,
        new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0,
          depthTest: false,
          depthWrite: false,
        }),
      );
      hit.position.copy(def.pos);
      hit.userData.hdl = i;
      g.add(hit);
      this.handleHits.push(hit);
    });
    this.scene.add(g);
    this.handleGroup = g;
    this.tintHandles();
  }

  // selected nodes read Figma-blue (their size bump lives in update(), which
  // owns handle scale for constant screen size)
  private tintHandles(): void {
    this.handleMeshes.forEach((m, i) => {
      const isNode = this.hdlDefs[i]?.vtx !== undefined;
      const selected = isNode && this.selVtxs.has(this.hdlDefs[i].vtx!);
      (m.material as THREE.MeshBasicMaterial).color.setHex(
        selected ? NODE_SEL_COLOR : this.hdlDefs[i]?.motion ? 0x67e5ff : NODE_COLOR,
      );
    });
  }

  private setRay(e: { clientX: number; clientY: number }): void {
    const r = this.dom.getBoundingClientRect();
    this.pointer.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      -((e.clientY - r.top) / r.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
  }

  // travel along the handle's axis line to the point nearest the pointer ray
  private axisT(lineO: THREE.Vector3, lineD: THREE.Vector3): number | null {
    const ray = this.raycaster.ray;
    const w0 = new THREE.Vector3().subVectors(lineO, ray.origin);
    const b = lineD.dot(ray.direction);
    const denom = 1 - b * b;
    if (Math.abs(denom) < 1e-4) return null; // axis points straight at the camera
    return (b * ray.direction.dot(w0) - lineD.dot(w0)) / denom;
  }

  private onDbl = (e: MouseEvent): void => {
    if (!this.active || this.playerView || !this.toolsVisible || this.spaceHeld) return;
    if (this.drawing) {
      // double-click closes the shape (the extra click's duplicate point is
      // deduped in finishDraw)
      this.finishDraw();
      return;
    }
    const hit = this.pick(e as PointerEvent);
    const c = this.data.components[hit];
    if (hit >= 0 && (RESIZABLE.has(c.t) || c.drift || c.loopRadius !== undefined || sheetSize(c) || isDeckBlock(c) ||
        (c.t === "gate" && c.invisible && c.w !== undefined && !this.data.downhill && !this.data.encounter))) {
      this.select(hit);
      this.setResize(hit);
      if (!this.resizeHintShown) {
        this.resizeHintShown = true;
        this.showMessage(
          "RESIZE MODE",
          this.hdlDefs.some(d => d.motion)
            ? "gold resizes the piece · cyan adjusts travel or exit · Esc to finish"
            : "drag the gold handles · Esc or click away to finish",
        );
      }
    } else {
      this.setResize(-1);
      if (hit >= 0 && this.data.components[hit].t === "mesh") {
        this.select(hit);
        this.showMessage("EDIT MESH", "scale and individual vertex coordinates are in the selection panel");
      } else if (hit >= 0)
        this.showMessage(
          "FIXED SIZE",
          `a ${this.data.components[hit].t} can't be resized`,
        );
    }
  };

  // ---- pointer handlers ----

  private onDown = (e: PointerEvent): void => {
    if (this.toolsVisible && (this.playerView || this.placement) && e.button === 0 && e.pointerType !== "touch" && this.hooks.canInspect?.())
      this.playPick = { x: e.clientX, y: e.clientY, id: e.pointerId };
    if (!this.active || !this.toolsVisible || this.playerView || this.placement) return;
    if (this.cancelScrub) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if ((this.editPointerId !== null && e.pointerId !== this.editPointerId &&
         !(e.pointerType === "touch" && this.touchPointers.has(this.editPointerId))) ||
        (this.touchNavigating && e.pointerType !== "touch")) {
      e.stopImmediatePropagation();
      return;
    }
    if (e.button !== 0) return;
    if (e.pointerType === "touch") {
      if (this.touchPointers.size >= 2 && !this.touchPointers.has(e.pointerId)) {
        // OrbitControls has only one/two-finger states; a third finger must
        // not replace the active two-finger state with its NONE fallback.
        e.stopImmediatePropagation();
        return;
      }
      this.touchPointers.add(e.pointerId);
      if (this.touchPointers.size > 1 || this.touchNavigating) {
        // The first contact stays captured/tracked by OrbitControls during
        // handoff; releasing it here would cancel the new pinch next frame.
        this.editPointerId = null;
        this.rollbackActiveGesture(true);
        this.touchNavigating = true;
        this.cameraDirty = true;
        return;
      }
    }
    if (this.editPointerId !== null || this.touchNavigating) {
      e.stopImmediatePropagation();
      return;
    }
    this.editPointerId = e.pointerId;
    try {
      // Capture click/marquee gestures as well as geometry handles. A sweep
      // released over a panel or outside the canvas still needs its ending.
      this.dom.setPointerCapture(e.pointerId);
    } catch {
      /* capture optional */
    }
    try {
      // Touch pen vertices land on release, so a second finger can turn the
      // gesture into camera navigation without leaving an accidental node.
      if (!(e.pointerType === "touch" && this.drawing)) this.editPointerDown(e);
    } finally {
      // Disabled ONE-touch camera action isolates edits; keeping controls
      // enabled lets OrbitControls remember the first finger for a pinch.
      if (e.pointerType === "touch" && this.controls) this.controls.enabled = true;
    }
  };

  private editPointerDown(e: PointerEvent): void {
    // space-hand: the pointer belongs to the pan — no picking, no marquee
    if (this.spaceHeld) {
      this.downAt = null;
      this.dom.style.cursor = "grabbing";
      return;
    }
    // PEN TOOL: every click drops a vertex; clicking the first point closes
    // (rails are OPEN paths — they finish on Enter/double-click instead)
    if (this.drawing) {
      this.downAt = null;
      const pt = this.drawPlanePoint(e);
      if (!pt) return;
      const openPath = [
        "rail",
        "vertramp",
        "terrain",
        "woodpath",
        "wallpath",
      ].includes(this.drawing.t);
      if (
        !openPath &&
        this.drawing.pts.length >= 3 &&
        pt.distanceTo(this.drawing.pts[0]) < 1.0
      ) {
        this.finishDraw();
        return;
      }
      this.drawing.pts.push(pt);
      this.updateDrawVis();
      return;
    }
    // group-scale gizmo handles grab first when a multi-selection is up
    // the move gizmo is asked FIRST: its arrows sit over the piece, and a grab
    // on one must never fall through to the free body drag underneath
    if (this.moveParts.length > 0 && this.moveGrab(e)) return;
    if (this.gizmoHandles.length > 0 && this.gizmoGrab(e)) return;
    // resize handles grab first — they float over everything else
    if (this.resizeIdx >= 0 && this.handleMeshes.length > 0) {
      this.setRay(e);
      this.handleGroup?.updateMatrixWorld(true); // may not have rendered yet
      // Prefer the cube actually under the cursor over a neighbouring
      // handle's expanded touch target.
      const hits = this.raycaster.intersectObjects(this.handleMeshes, false);
      if (!hits.length) this.raycaster.intersectObjects(this.handleHits, false, hits);
      if (hits.length > 0) {
        const i = hits[0].object.userData.hdl as number;
        const def = this.hdlDefs[i];
        const lineO = def.pos.clone();
        const lineD = def.dir.clone();
        // shape node — Figma rules: shift/cmd-click toggles it in the node
        // selection (no drag), plain click on an unselected node selects
        // just it, and dragging any selected node moves them all. The props
        // panel batch-edits whatever's selected.
        if (def.vtx !== undefined) {
          if (e.shiftKey || e.metaKey || e.ctrlKey) {
            if (this.selVtxs.has(def.vtx)) this.selVtxs.delete(def.vtx);
            else this.selVtxs.add(def.vtx);
            this.tintHandles();
            this.renderProps();
            this.downAt = null;
            return;
          }
          if (!this.selVtxs.has(def.vtx)) this.selVtxs = new Set([def.vtx]);
          this.tintHandles();
          this.renderProps();
          this.hdlDrag = {
            i,
            lineO,
            lineD,
            t0: 0,
            orig: this.concreteClone(this.data.components[this.resizeIdx]),
            source: deepClone(this.data.components[this.resizeIdx]),
            vtx: def.vtx,
            plane: new THREE.Plane().setFromNormalAndCoplanarPoint(
              this.viewMode === "x" ? new THREE.Vector3(1, 0, 0)
                : this.viewMode === "z" ? new THREE.Vector3(0, 0, 1)
                  : new THREE.Vector3(0, 1, 0),
              def.pos,
            ),
          };
          if (this.controls) this.controls.enabled = false;
          try {
            this.dom.setPointerCapture(e.pointerId);
          } catch {
            /* capture optional */
          }
          this.downAt = null;
          return;
        }
        const t0 = this.axisT(lineO, lineD);
        if (t0 !== null) {
          this.hdlDrag = {
            i,
            lineO,
            lineD,
            t0,
            orig: this.concreteClone(this.data.components[this.resizeIdx]),
            source: deepClone(this.data.components[this.resizeIdx]),
          };
          if (this.controls) this.controls.enabled = false;
          try {
            this.dom.setPointerCapture(e.pointerId);
          } catch {
            /* capture optional */
          }
          this.downAt = null;
          return;
        }
      }
    }
    this.downAt = { x: e.clientX, y: e.clientY };
    const hit = this.pick(e);
    // FIGMA rules — drag on EMPTY space is the marquee box-select: plain
    // replaces the selection, shift adds to it. (The camera lives on the
    // right/middle buttons and space-drag now.) In NODE mode the marquee
    // sweeps the shape's nodes instead of components.
    if (hit < 0) {
      this.marquee = {
        x0: e.clientX,
        y0: e.clientY,
        x1: e.clientX,
        y1: e.clientY,
      };
      this.marqueeAdd = e.shiftKey;
      this.marqueeNodes =
        this.resizeIdx >= 0 && !!this.data.components[this.resizeIdx]?.pts;
      this.showMarquee();
      if (this.controls) this.controls.enabled = false;
      return;
    }
    // ctrl/cmd-grab is a toggle-click, never a move
    const plainGrab = !e.ctrlKey && !e.metaKey;
    // shift-grab on something OUTSIDE the selection = additive toggle on up
    if (hit >= 0 && plainGrab && !(e.shiftKey && !this.sel.includes(hit))) {
      // grab-to-move, no select-first needed: grabbing an unselected piece
      // selects it (with its group) and the drag starts immediately
      if (!this.sel.includes(hit)) this.setSelection(this.expandToGroup(hit));
      if (!this.sel.includes(hit)) return; // locked (or filtered): no drag
      let grabbed = hit;
      this.dragAddedFrom = null;
      this.dragGroupsBefore = null;
      this.dragSourceJson = null;
      this.dragSelectionBefore = null;
      // alt-drag clones: the copies come along, the originals stay put
      if (e.altKey) {
        const order = [...this.sel];
        const start = this.data.components.length;
        const copies = order.map((i) => deepClone(this.data.components[i]));
        this.dragAddedFrom = start;
        this.dragGroupsBefore = deepClone(this.data.groups ?? []);
        this.dragSourceJson = JSON.stringify(this.data);
        this.dragSelectionBefore = [...this.sel];
        if (!this.addBatch(copies, false)) {
          this.rollbackActiveGesture(true);
          return;
        }
        // Replacing singleton furniture can shift every appended index.
        // Follow the actual grabbed copy, not the old component count.
        grabbed = this.data.components.indexOf(copies[order.indexOf(hit)]);
        if (grabbed < 0) grabbed = this.selected;
      }
      const c = this.data.components[grabbed];
      this.dragPlane =
        this.viewMode !== "3d"
          ? new THREE.Plane().setFromNormalAndCoplanarPoint(
              // 2D view: drag ON the view plane through the piece — movement
              // stays in the two visible axes, depth can't change
              {
                x: new THREE.Vector3(1, 0, 0),
                y: new THREE.Vector3(0, 1, 0),
                z: new THREE.Vector3(0, 0, 1),
              }[this.viewMode],
              new THREE.Vector3(...c.p),
            )
          : new THREE.Plane(new THREE.Vector3(0, 1, 0), -c.p[1]);
      if (this.groundPoint(e, this.dragPlane, this.dragStart)) {
        this.dragging = true;
        this.dragOrig = [...c.p] as [number, number, number];
        // how far the grabbed piece's origin sits above its own base, so a
        // surface-snap can rest it ON the target rather than half-buried
        const gb = this.boxFor(grabbed);
        this.dragBottomOffset = mechanismOffset(c) ?? (gb ? c.p[1] - gb.min.y : 0);
        // the grabbed one leads; every selected component keeps its offset
        this.dragSel = this.sel.map((idx) => ({
          idx,
          p: [...this.data.components[idx].p] as [number, number, number],
        }));
        // move the grabbed item to the selection tail so snapping tracks IT
        if (grabbed !== this.selected) {
          this.sel = [...this.sel.filter((i) => i !== grabbed), grabbed];
          this.refreshSelectionBox();
        }
        if (this.controls) this.controls.enabled = false;
        try {
          this.dom.setPointerCapture(e.pointerId);
        } catch {
          /* capture optional */
        }
      } else if (this.dragAddedFrom !== null) {
        this.rollbackActiveGesture(true);
      }
    }
  }

  // ---- pen tool (draw polygon platforms / pits / walls) ----

  startDraw(
    t:
      | "platform"
      | "pit"
      | "wall"
      | "wallpath"
      | "rail"
      | "vertramp"
      | "terrain"
      | "woodpath",
  ): void {
    this.cancelDraw();
    this.select(-1);
    const y = this.controls ? snapHalf(this.controls.target.y) : 0;
    this.drawing = { t, y, pts: [] };
    this.dom.style.cursor = "crosshair";
    this.showMessage(
      `DRAW ${t.toUpperCase()}`,
      t === "rail" || t === "terrain" || t === "woodpath" || t === "wallpath"
        ? "click to drop nodes · Enter or double-click to finish · esc = cancel"
        : "click to drop points · click the FIRST point (or Enter) to close · esc = cancel",
    );
  }

  private cancelDraw(): void {
    this.drawing = null;
    if (this.drawVis) {
      this.removeHelper(this.drawVis);
      this.drawVis = null;
    }
    if (this.active) this.dom.style.cursor = "";
  }

  // preview: the outline so far, vertex dots, a rubber segment to the cursor,
  // and a green "close here" marker on the first point
  private updateDrawVis(cursor?: THREE.Vector3): void {
    if (this.drawVis) {
      this.removeHelper(this.drawVis);
      this.drawVis = null;
    }
    const d = this.drawing;
    if (!d || (d.pts.length === 0 && !cursor)) return;
    const g = new THREE.Group();
    const color =
      d.t === "pit"
        ? 0xff6a3a
        : d.t === "wall" || d.t === "wallpath"
          ? 0xffd75e
          : 0x58e08a;
    const linePts = [...d.pts];
    if (cursor) linePts.push(cursor);
    if (linePts.length >= 2) {
      g.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(linePts),
          new THREE.LineBasicMaterial({ color }),
        ),
      );
    }
    d.pts.forEach((pt, i) => {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(i === 0 ? 0.42 : 0.28, 8, 6),
        new THREE.MeshBasicMaterial({
          color: i === 0 ? 0x58e08a : color,
          depthTest: false,
        }),
      );
      dot.renderOrder = 998;
      dot.position.copy(pt);
      g.add(dot);
    });
    this.scene.add(g);
    this.drawVis = g;
  }

  private drawPlanePoint(e: PointerEvent): THREE.Vector3 | null {
    const d = this.drawing!;
    // Where you CLICK is where it goes: the surface under the cursor supplies
    // the point, and until the first node is dropped it also sets the draw
    // plane's height — so drawing on real ground lands ON that ground, never
    // on a stale orbit-target-height plane hundreds of units below and beyond
    // the click. Only sky/void clicks fall back to the flat draw plane.
    const surf = this.surfaceSnap ? this.surfaceHitFor(e) : null;
    if (surf && d.pts.length === 0) d.y = snapHalf(surf.y);
    const out = new THREE.Vector3();
    if (surf) {
      out.copy(surf);
    } else {
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -d.y);
      if (!this.groundPoint(e, plane, out)) return null;
    }
    if (this.snap) {
      out.x = snapHalf(out.x);
      out.z = snapHalf(out.z);
    }
    out.y = d.y;
    return out;
  }

  private finishDraw(): void {
    const d = this.drawing;
    if (!d) return;
    // drop consecutive duplicates (a double-click leaves one behind)
    const pts = d.pts.filter(
      (pt, i) => i === 0 || pt.distanceToSquared(d.pts[i - 1]) > 0.01,
    );
    const openPath =
      d.t === "rail" ||
      d.t === "vertramp" ||
      d.t === "terrain" ||
      d.t === "woodpath" ||
      d.t === "wallpath";
    const minPts = openPath ? 2 : 3;
    if (pts.length < minPts) {
      this.showMessage(`NEED ${minPts}+ POINTS`, "shape cancelled");
      this.cancelDraw();
      return;
    }
    let cx = 0;
    let cz = 0;
    for (const pt of pts) {
      cx += pt.x;
      cz += pt.z;
    }
    cx = snapHalf(cx / pts.length);
    cz = snapHalf(cz / pts.length);
    const rel = pts.map(
      (pt) => [snapHalf(pt.x - cx), snapHalf(pt.z - cz)] as [number, number],
    );
    if (d.t === "rail") {
      // open path — no closing, no box dims; grind height is the draw plane
      this.addComponent({ t: "rail", p: [cx, d.y + 1, cz], pts: rel });
    } else if (d.t === "wallpath") {
      this.addComponent({
        t: "wallpath",
        walkableTop: true,
        p: [cx, d.y, cz],
        pts: rel,
        w: 1.2,
        rise: 5,
        curve: "spline",
        color: "#9a8a7a",
        tex: "stone",
      });
    } else if (d.t === "terrain") {
      // a drawn floor: the nodes are its centreline, the draw plane its base
      this.addComponent({
        t: "terrain",
        p: [cx, d.y, cz],
        pts: rel,
        w: 12,
        amp: 0.45,
        berms: true,
      });
    } else if (d.t === "woodpath") {
      this.addComponent({
        t: "woodpath",
        p: [cx, d.y, cz],
        pts: rel,
        widths: rel.map(() => 6),
        w: 6,
        curve: "spline",
        scaffold: true,
        supports: true,
        rails: true,
        spacing: 0.55,
        baySpacing: 4.5,
        supportDepth: 3,
      });
    } else if (d.t === "vertramp") {
      // the transition sweeps along the drawn spine; the draw plane is the
      // FLAT it rises from, so the wall climbs out of the floor you drew on
      this.addComponent({
        t: "vertramp",
        p: [cx, d.y, cz],
        pts: rel,
        rise: 6,
        w: 3,
        vkind: "quarter",
      });
    } else {
      const s: [number, number, number] = [1, d.t === "wall" ? 4 : 1, 1];
      this.addComponent({ t: d.t, p: [cx, d.y, cz], s, pts: rel });
    }
    this.cancelDraw();
  }

  // ---- marquee (screen-space rubber band) ----

  private showMarquee(): void {
    if (!this.marqueeEl) {
      const el = document.createElement("div");
      el.className = "ed-marquee";
      document.body.appendChild(el);
      this.marqueeEl = el;
    }
    const m = this.marquee;
    if (!m) return;
    const x = Math.min(m.x0, m.x1);
    const y = Math.min(m.y0, m.y1);
    this.marqueeEl.style.display = "block";
    this.marqueeEl.style.left = `${x}px`;
    this.marqueeEl.style.top = `${y}px`;
    this.marqueeEl.style.width = `${Math.abs(m.x1 - m.x0)}px`;
    this.marqueeEl.style.height = `${Math.abs(m.y1 - m.y0)}px`;
  }

  private hideMarquee(): void {
    if (this.marqueeEl) this.marqueeEl.style.display = "none";
  }

  // every component whose screen-projected bounds touch the marquee rect
  private marqueePick(m: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  }): number[] {
    const rx0 = Math.min(m.x0, m.x1);
    const ry0 = Math.min(m.y0, m.y1);
    const rx1 = Math.max(m.x0, m.x1);
    const ry1 = Math.max(m.y0, m.y1);
    const r = this.dom.getBoundingClientRect();
    const camDir = this.camera.getWorldDirection(new THREE.Vector3());
    const out: number[] = [];
    const v = new THREE.Vector3();
    for (let idx = 0; idx < this.data.components.length; idx++) {
      if (this.isLockedIdx(idx)) continue; // locked layers ignore the marquee
      const box = this.boxFor(idx);
      if (!box) continue;
      // skip anything behind the camera — projection would mirror it
      if (
        v
          .copy(box.getCenter(new THREE.Vector3()))
          .sub(this.camera.position)
          .dot(camDir) < 0
      )
        continue;
      let sx0 = Infinity;
      let sy0 = Infinity;
      let sx1 = -Infinity;
      let sy1 = -Infinity;
      for (let corner = 0; corner < 8; corner++) {
        v.set(
          corner & 1 ? box.max.x : box.min.x,
          corner & 2 ? box.max.y : box.min.y,
          corner & 4 ? box.max.z : box.min.z,
        ).project(this.camera);
        const px = r.left + ((v.x + 1) / 2) * r.width;
        const py = r.top + ((1 - v.y) / 2) * r.height;
        sx0 = Math.min(sx0, px);
        sy0 = Math.min(sy0, py);
        sx1 = Math.max(sx1, px);
        sy1 = Math.max(sy1, py);
      }
      const touches = sx1 >= rx0 && sx0 <= rx1 && sy1 >= ry0 && sy0 <= ry1;
      // a component whose projection CONTAINS the whole rect wasn't lassoed —
      // you swept a box on top of it (else any sweep grabs the floor too)
      const swallows = sx0 <= rx0 && sy0 <= ry0 && sx1 >= rx1 && sy1 >= ry1;
      if (touches && !swallows) out.push(idx);
    }
    return out;
  }

  private onMove = (e: PointerEvent): void => {
    if (!this.active || !this.toolsVisible || this.playerView || this.placement) return;
    if (this.touchNavigating) {
      if (e.pointerType !== "touch" || !this.touchPointers.has(e.pointerId))
        e.stopImmediatePropagation();
      return;
    }
    if (this.editPointerId !== null && e.pointerId !== this.editPointerId) {
      e.stopImmediatePropagation();
      return;
    }
    if (this.spaceHeld) return; // panning: OrbitControls owns the pointer
    // pen tool: rubber-band the next segment to the cursor
    if (this.drawing) {
      const now = performance.now();
      if (now - this.hoverAt > 33) {
        this.hoverAt = now;
        const pt = this.drawPlanePoint(e);
        this.updateDrawVis(pt ?? undefined);
      }
      return;
    }
    // move-gizmo drag: travel on the grabbed axis only
    if (this.moveDrag) {
      this.moveGizmoMove(e, e.shiftKey);
      return;
    }
    // group-scale gizmo drag: scale the whole selection from the grab snapshot
    if (this.gizmoDrag) {
      this.gizmoMove(e, e.shiftKey);
      return;
    }
    // resize-handle drag: re-apply from the grab snapshot at the new travel
    if (this.hdlDrag && this.resizeIdx >= 0) {
      // shape node: chase the pointer on the ground plane. Dragging a node
      // that's part of a multi-node selection carries the whole selection
      // along by the same delta (Figma).
      if (this.hdlDrag.vtx !== undefined && this.hdlDrag.plane) {
        const hit = new THREE.Vector3();
        if (!this.groundPoint(e, this.hdlDrag.plane, hit)) return;
        const c = this.data.components[this.resizeIdx];
        const orig = this.hdlDrag.orig;
        if (!orig.pts) return;
        c.pts ??= deepClone(orig.pts);
        const delta = hit.clone().sub(this.hdlDrag.lineO);
        const targets =
          this.selVtxs.has(this.hdlDrag.vtx) && this.selVtxs.size > 1
            ? [...this.selVtxs]
            : [this.hdlDrag.vtx];
        for (const vi of targets) {
          const op = orig.pts[vi];
          if (!op) continue;
          const nt = [...op] as typeof op;
          const world = nodeWorldPosition(orig, op).add(delta);
          if (this.snap) {
            if (this.viewMode !== "x") world.x = snapHalf(world.x);
            if (this.viewMode !== "z") world.z = snapHalf(world.z);
            if (this.viewMode === "x" || this.viewMode === "z") world.y = snapHalf(world.y);
          }
          if (c.t === "stone") {
            c.pts[vi] = world.toArray();
            if (vi === 0) c.p = world.toArray();
            continue;
          }
          const local = nodeLocalOffset(c, world);
          nt[0] = local.x;
          nt[1] = local.z;
          if ((this.viewMode === "x" || this.viewMode === "z") &&
              ["rail", "trickrail", "terrain", "woodpath", "wallpath", "vertramp", "worldmap"].includes(c.t)) {
            nt[2] ??= 0;
            nt[3] = local.y;
          }
          c.pts[vi] = nt;
        }
        const defs2 = this.handleDefsFor(c);
        defs2.forEach((df, j) => {
          this.handleMeshes[j]?.position.copy(df.pos);
          this.handleHits[j]?.position.copy(df.pos);
        });
        this.hdlDefs = defs2;
        this.renderProps();
        const now2 = performance.now();
        if (now2 - this.lastLiveRebuild > 90) {
          this.lastLiveRebuild = now2;
          this.hooks.rebuild();
        }
        return;
      }
      this.setRay(e);
      const t = this.axisT(this.hdlDrag.lineO, this.hdlDrag.lineD);
      if (t === null) return;
      let d = t - this.hdlDrag.t0;
      if (this.snap) d = snapHalf(d);
      const c = this.data.components[this.resizeIdx];
      this.hdlDefs[this.hdlDrag.i].apply!(this.hdlDrag.orig, c, d);
      // handles + panel track live; geometry rebuilds on a light throttle
      const defs = this.handleDefsFor(c);
      defs.forEach((df, j) => {
        this.handleMeshes[j]?.position.copy(df.pos);
        this.handleHits[j]?.position.copy(df.pos);
      });
      this.hdlDefs = defs;
      this.renderProps();
      const now = performance.now();
      if (now - this.lastLiveRebuild > 90) {
        this.lastLiveRebuild = now;
        this.hooks.rebuild();
      }
      return;
    }
    // marquee: track the corner
    if (this.marquee) {
      this.marquee.x1 = e.clientX;
      this.marquee.y1 = e.clientY;
      this.showMarquee();
      return;
    }
    // hovering a handle: show it's grabbable
    if (this.resizeIdx >= 0 && !this.dragging && this.handleMeshes.length > 0) {
      this.setRay(e);
      const over =
        this.raycaster.intersectObjects(
          [...this.handleMeshes, ...this.handleHits],
          false,
        ).length > 0;
      if (over) {
        this.dom.style.cursor = "grab";
        return;
      }
    }
    // idle hover: a pointer cursor says "this is selectable" (throttled)
    if (!this.dragging && !this.downAt) {
      const now = performance.now();
      if (now - this.hoverAt > 80) {
        this.hoverAt = now;
        const over = this.pick(e);
        this.dom.style.cursor =
          over >= 0 ? (this.sel.includes(over) ? "move" : "pointer") : "";
      }
    }
    if (!this.dragging || this.sel.length === 0) return;
    // the grabbed component's target; the rest of the selection follows by the
    // SAME delta so the group's layout never warps
    let nx = this.dragOrig[0];
    let ny = this.dragOrig[1];
    let nz = this.dragOrig[2];
    // SHIFT = whole units, on every axis this drag can move. (It used to mean
    // "drag vertically"; the move gizmo's green arrow does that properly now,
    // on its own axis, so the modifier is free to be the coarse grid — which
    // is what it is everywhere else people edit.)
    const grid = e.shiftKey
      ? (v: number): number => Math.round(v)
      : this.snap
        ? snapHalf
        : null;
    {
      // SURFACE SNAP: rest the grabbed piece on the real geometry under the
      // cursor — this resolves the 2D→3D depth so it lands where it looks,
      // not hundreds of units away on a shallow-angle plane. Over empty space
      // (or snap off), fall back to the fixed-Y ground plane.
      const surf =
        this.surfaceSnap && this.viewMode === "3d"
          ? this.surfaceHitFor(e)
          : null;
      if (this.viewMode !== "3d") {
        // 2D view: per-axis delta on the view plane, the depth axis pinned
        const hit = new THREE.Vector3();
        if (!this.groundPoint(e, this.dragPlane, hit)) return;
        nx = this.dragOrig[0] + (hit.x - this.dragStart.x);
        ny = this.dragOrig[1] + (hit.y - this.dragStart.y);
        nz = this.dragOrig[2] + (hit.z - this.dragStart.z);
        if (this.viewMode === "x") nx = this.dragOrig[0];
        if (this.viewMode === "y") ny = this.dragOrig[1];
        if (this.viewMode === "z") nz = this.dragOrig[2];
        if (grid) {
          // only grid the axes the view can actually move
          if (this.viewMode !== "x") nx = grid(nx);
          if (this.viewMode !== "y") ny = grid(ny);
          if (this.viewMode !== "z") nz = grid(nz);
        }
      } else if (surf) {
        nx = surf.x;
        nz = surf.z;
        ny = surf.y + this.dragBottomOffset; // base sits on the surface
        if (grid) {
          nx = grid(nx);
          nz = grid(nz); // grid the footprint, keep Y exactly on the surface
        }
      } else {
        const hit = new THREE.Vector3();
        if (!this.groundPoint(e, this.dragPlane, hit)) return;
        nx = this.dragOrig[0] + (hit.x - this.dragStart.x);
        nz = this.dragOrig[2] + (hit.z - this.dragStart.z);
        if (grid) {
          nx = grid(nx);
          nz = grid(nz);
        }
      }
    }
    const gdx = nx - this.dragOrig[0];
    const gdy = ny - this.dragOrig[1];
    const gdz = nz - this.dragOrig[2];
    let moved = false;
    for (const entry of this.dragSel) {
      const c = this.data.components[entry.idx];
      if (!c) continue;
      const tx = entry.p[0] + gdx;
      const ty = entry.p[1] + gdy;
      const tz = entry.p[2] + gdz;
      const dx = tx - c.p[0];
      const dy = ty - c.p[1];
      const dz = tz - c.p[2];
      if (dx || dy || dz) {
        this.shiftPreview(entry.idx, new THREE.Vector3(dx, dy, dz));
        setComponentPosition(c, [tx, ty, tz]);
        moved = true;
      }
    }
    if (moved) {
      this.separateCrates(this.dragSel.map((entry) => entry.idx));
      this.refreshSelectionBox();
      this.renderProps();
    }
  };

  private onUp = (e: PointerEvent): void => {
    const pick = this.playPick;
    this.playPick = undefined;
    if (this.playtest && pick && pick.id === e.pointerId && this.hooks.canInspect?.() &&
        Math.hypot(e.clientX - pick.x, e.clientY - pick.y) <= 4) {
      try {
        if (this.placement) this.placementControls?.suggest("pointer");
        else this.selectTarget({ x: e.clientX, y: e.clientY });
      }
      catch (error) { this.showMessage("Pick another piece", (error as Error).message); }
    }
    if (!this.active || !this.toolsVisible || this.playerView || this.placement) return;
    if (e.pointerType === "touch") {
      const tracked = this.touchPointers.delete(e.pointerId);
      if (this.touchNavigating) {
        if (!tracked) { e.stopImmediatePropagation(); return; }
        if (this.touchPointers.size === 0) this.touchNavigating = false;
        return;
      }
    }
    if (this.editPointerId !== null && e.pointerId !== this.editPointerId) {
      e.stopImmediatePropagation();
      return;
    }
    if (e.pointerId !== this.editPointerId || e.button !== 0) return;
    this.releaseEditPointer();
    if (e.pointerType === "touch" && this.drawing) this.editPointerDown(e);
    if (this.drawing) return; // pen tool owns the pointer (vertices drop on down)
    if (this.spaceHeld) {
      this.dom.style.cursor = "grab";
      this.downAt = null;
      return;
    }
    if (this.moveDrag) {
      this.moveDrag = null;
      if (this.controls) this.controls.enabled = true;
      this.commitMove(); // one undo step for the whole axis move
      return;
    }
    if (this.gizmoDrag) {
      this.gizmoDrag = null;
      if (this.controls) this.controls.enabled = true;
      this.commit(); // one undo step for the whole group scale (also refreshes the gizmo)
      return;
    }
    if (this.hdlDrag) {
      this.hdlDrag = null;
      if (this.controls) this.controls.enabled = true;
      this.commit(); // one undo step for the whole handle stretch
      return;
    }
    const clickish =
      this.downAt !== null &&
      Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y) < 5 &&
      e.button === 0;
    if (this.marquee) {
      const m = this.marquee;
      const nodesMode = this.marqueeNodes;
      this.marquee = null;
      this.marqueeNodes = false;
      this.hideMarquee();
      if (this.controls) this.controls.enabled = true;
      // a real sweep adds everything it touched (whole groups come along);
      // a sub-click shift-tap on empty space falls through to click logic
      if (!clickish) {
        if (nodesMode && this.resizeIdx >= 0) {
          // node mode: the box selects the shape's NODES (screen-projected)
          const r = this.dom.getBoundingClientRect();
          const x0 = Math.min(m.x0, m.x1);
          const x1 = Math.max(m.x0, m.x1);
          const y0 = Math.min(m.y0, m.y1);
          const y1 = Math.max(m.y0, m.y1);
          const picked = new Set<number>(this.marqueeAdd ? this.selVtxs : []);
          for (const def of this.hdlDefs) {
            if (def.vtx === undefined) continue;
            const s = def.pos.clone().project(this.camera);
            const sx = r.left + ((s.x + 1) / 2) * r.width;
            const sy = r.top + ((1 - s.y) / 2) * r.height;
            if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1)
              picked.add(def.vtx);
          }
          this.selVtxs = picked;
          this.tintHandles();
          this.renderProps();
          this.downAt = null;
          return;
        }
        const hits = this.marqueePick(m).flatMap((i) => this.expandToGroup(i));
        this.setSelection(this.marqueeAdd ? [...this.sel, ...hits] : hits);
        this.downAt = null;
        return;
      }
    }
    if (this.dragging) {
      if (clickish) {
        this.rollbackActiveGesture(true);
      } else {
        this.dragging = false;
        this.dragSel = [];
        this.dragAddedFrom = null;
        this.dragGroupsBefore = null;
        this.dragSourceJson = null;
        this.dragSelectionBefore = null;
        if (this.controls) this.controls.enabled = true;
        this.commitMove();
        this.downAt = null;
        return;
      }
      // grab-with-no-movement is just a click — fall through
    }
    // plain click: select / deselect · modifier-click: toggle in/out.
    // Groups select as a unit — the click lands on the whole group.
    if (clickish) {
      const hit = this.pick(e);
      const unit = this.expandToGroup(hit);
      if (e.shiftKey || e.metaKey || e.ctrlKey) {
        if (hit >= 0) {
          const allIn = unit.every((i) => this.sel.includes(i));
          if (allIn)
            this.setSelection(this.sel.filter((i) => !unit.includes(i)));
          else this.setSelection([...this.sel, ...unit]);
        }
      } else {
        this.setSelection(unit);
      }
    }
    this.downAt = null;
  };

  private onKey = (e: KeyboardEvent): void => {
    if (!this.active || !this.toolsVisible) return;
    if (this.placement && e.key === "Escape") {
      e.preventDefault();
      this.cancelPlacement();
      return;
    }
    const typing =
      (e.target as HTMLElement)?.tagName === "INPUT" ||
      (e.target as HTMLElement)?.tagName === "SELECT" ||
      (e.target as HTMLElement)?.tagName === "TEXTAREA" ||
      (e.target as HTMLElement)?.isContentEditable;
    if (typing) return;
    // HOLD SPACE: grabby hand — left-drag pans the canvas (Figma rules)
    if (!this.playerView && e.code === "Space") {
      e.preventDefault();
      if (!this.spaceHeld && this.editPointerId === null && !this.marquee &&
          !this.dragging && !this.hdlDrag && !this.moveDrag && !this.gizmoDrag) {
        this.spaceHeld = true;
        if (this.controls) this.controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
        this.dom.style.cursor = "grab";
      }
      return;
    }
    const cmd = e.metaKey || e.ctrlKey;
    if ((cmd && ["KeyD", "KeyX", "KeyV", "KeyG", "KeyA"].includes(e.code)) ||
        e.code.startsWith("Arrow")) {
      this.cancelScrub?.(); this.rollbackActiveGesture(true);
    }
    // pen tool: Enter closes the shape, Escape abandons it
    if (this.drawing) {
      if (e.code === "Enter") this.finishDraw();
      else if (e.code === "Escape") this.cancelDraw();
      return;
    }
    if (e.code === "Escape") {
      if (this.cancelScrub) { this.cancelScrub(); return; }
      if (this.rollbackActiveGesture(true)) return;
      // step out: resize mode first, then the selection itself
      if (this.resizeIdx >= 0) this.setResize(-1);
      else this.select(-1);
    }
    if (e.code === "Delete" || e.code === "Backspace") {
      e.preventDefault(); this.rollbackActiveGesture(true);
      if (!this.deleteSelectedNodes()) this.deleteSelected();
    }
    if (e.code === "KeyD" && cmd) {
      e.preventDefault();
      this.duplicateSelected();
    }
    if (e.code === "KeyC" && cmd) {
      e.preventDefault();
      this.copySelected();
    }
    if (e.code === "KeyX" && cmd) {
      e.preventDefault();
      this.cutSelected();
    }
    if (e.code === "KeyV" && cmd) {
      e.preventDefault();
      this.paste();
    }
    if (e.code === "KeyA" && cmd) {
      e.preventDefault();
      this.setSelection(
        this.data.components
          .map((_, i) => i)
          .filter((i) => !this.isLockedIdx(i)),
      );
    }
    if (e.code === "KeyG" && cmd) {
      e.preventDefault();
      if (e.shiftKey) this.ungroupSelection();
      else this.groupSelection();
    }
    if (e.code === "KeyF" && !cmd) this.frameSelection();
    // arrows nudge the selection a grid step (shift+up/down = height)
    if (e.code.startsWith("Arrow") && this.sel.length > 0) {
      e.preventDefault();
      if (e.code === "ArrowUp")
        this.nudge(e.shiftKey ? 0 : 1, 0, e.shiftKey ? 1 : 0);
      else if (e.code === "ArrowDown")
        this.nudge(e.shiftKey ? 0 : -1, 0, e.shiftKey ? -1 : 0);
      else if (e.code === "ArrowLeft") this.nudge(0, -1, 0);
      else if (e.code === "ArrowRight") this.nudge(0, 1, 0);
    }
    // Cmd+Z / Cmd+Shift+Z (mac) — Ctrl works too
    if (e.code === "KeyZ" && cmd) {
      e.preventDefault();
      if (e.shiftKey) this.redo();
      else this.undo();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (e.code === "Space" && this.spaceHeld) {
      this.spaceHeld = false;
      // left goes back to being the SELECT button (disabled on the camera)
      if (this.controls)
        this.controls.mouseButtons.LEFT = -1 as unknown as THREE.MOUSE;
      if (this.active) this.dom.style.cursor = "";
    }
  };

  // ---- spawn marker ----

  private refreshSpawnMarker(): void {
    if (!this.active) return;
    if (!this.spawnMarker) {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6),
        new THREE.MeshLambertMaterial({ color: 0xf2f2f2 }),
      );
      pole.position.y = 1.6;
      const flag = new THREE.Mesh(
        new THREE.ConeGeometry(0.7, 1.4, 4),
        new THREE.MeshLambertMaterial({ color: 0x58e08a, emissive: 0x1c5a34 }),
      );
      flag.position.y = 3.4;
      g.add(pole, flag);
      this.spawnMarker = g;
      this.scene.add(g);
    }
    this.spawnMarker.visible = !this.playerView && this.toolsVisible;
    this.spawnMarker.position.set(
      this.data.spawn[0],
      this.data.spawn[1],
      this.data.spawn[2],
    );
    for (const guide of [this.mineGuide,this.roadGuide,this.towGuide,this.pursuitGuide,this.forkGuide]) {
      if (!guide) continue;
      guide.removeFromParent();
      this.removeHelper(guide);
    }
    const level = this.getLevel();
    const road = this.data.downhill && level.downhillRoad;
    const tow = this.data.kiteRoute && level.kiteRoute;
    const chase = this.data.boulderChase && level.boulder?.course;
    const fields = this.data.minefields?.length && level.minefields;
    this.mineGuide = fields ? minefieldGuide(fields) : undefined;
    this.roadGuide = road ? downhillGuide(road,level.roadTraffic?.rules) : undefined;
    this.towGuide = tow ? kiteGuide(tow) : undefined;
    this.pursuitGuide = chase ? chaseGuide(chase) : undefined;
    this.forkGuide = this.data.railNavigation && level.railChoices ? railForkGuide(level.railChoices) : undefined;
    for (const guide of [this.mineGuide,this.roadGuide,this.towGuide,this.pursuitGuide,this.forkGuide]) {
      if (!guide) continue;
      guide.position.copy(this.spawnMarker.position).negate();
      this.spawnMarker.add(guide);
    }
  }

  // ---- panel ----

  private buildPanel(): void {
    const panel = document.createElement("div");
    panel.className = "ed-panel";
    panel.id = "level-editor-inspector";
    panel.setAttribute("aria-label", "Level editor inspector");
    panel.style.display = "none";
    const h = (html: string): HTMLElement => {
      const d = document.createElement("div");
      d.innerHTML = html;
      return d.firstElementChild as HTMLElement;
    };
    panel.appendChild(h('<div class="ed-title">LEVEL EDITOR</div>'));
    this.courseLabel = h('<div class="ed-course"></div>');
    panel.appendChild(this.courseLabel);
    panel.dataset.editorApi = "window.__game.editorApi";
    const guide = h('<div class="ed-api">Skydive, use <code>window.__game.editorApi</code></div>');
    guide.title = "Start with editorApi.help() and await editorApi.context()";
    panel.appendChild(guide);

    // TWO TABS: the current selection vs the project (level + file + help).
    // TEST lives below the tabs, always one click away.
    const ptabs = h('<div class="ed-ptabs"></div>');
    this.tabSelBtn = h(
      '<button class="ed-ptab ed-ptab-on">SELECTION</button>',
    ) as HTMLButtonElement;
    this.tabProjBtn = h(
      '<button class="ed-ptab">PROJECT</button>',
    ) as HTMLButtonElement;
    this.tabSelBtn.addEventListener("click", () => this.setPanelTab("sel"));
    this.tabProjBtn.addEventListener("click", () => this.setPanelTab("proj"));
    ptabs.appendChild(this.tabSelBtn);
    ptabs.appendChild(this.tabProjBtn);
    panel.appendChild(ptabs);
    const history = h('<div class="ed-grid ed-history"></div>');
    const historyButton = (label: string, action: () => void): HTMLButtonElement => {
      const b = document.createElement("button"); b.className = "ed-btn"; b.textContent = label; b.disabled = true;
      b.addEventListener("click", () => { action(); b.blur(); }); history.appendChild(b); return b;
    };
    this.undoButton = historyButton("undo ⌘Z", () => this.undo());
    this.redoButton = historyButton("redo ⌘⇧Z", () => this.redo());
    panel.appendChild(history);
    this.statusEl = document.createElement("div");
    this.statusEl.className = "ed-status";
    this.statusEl.setAttribute("role", "status");
    this.statusEl.setAttribute("aria-live", "polite");
    panel.appendChild(this.statusEl);
    if (this.hooks.canInspect) {
      const find = this.findPiece = document.createElement("input");
      find.type = "search";
      find.className = "ed-search ed-play-find";
      find.setAttribute("aria-label", "Find component during play");
      find.placeholder = "Name, #, here, ahead, pointer";
      const results = document.createElement("datalist");
      results.id = "ed-nearby";
      find.setAttribute("list", results.id);
      const suggest = () => {
        if (!this.playtest) return;
        const pieces = this.playtest.nearby(this.data, 12, find.value.trim());
        results.replaceChildren(...pieces.map(piece => {
          const option = document.createElement("option");
          option.value = "#" + piece.index;
          option.label = (piece.name || piece.type) + " · " + piece.distance + " m";
          return option;
        }));
      };
      find.addEventListener("focus", suggest);
      find.addEventListener("input", suggest);
      find.addEventListener("keydown", event => {
        if (event.key !== "Enter" || !this.playtest) return;
        event.preventDefault();
        const term = find.value.trim().toLowerCase();
        if (!term) return;
        const target = term === "here" || term === "ahead" || term === "pointer" ? term :
          /^#?\d+$/.test(term) ? Number(term.replace("#", "")) :
          this.playtest.nearby(this.data, 1, term)[0]?.index ?? -1;
        try {
          this.selectTarget(target);
          find.value = "";
          find.blur();
        } catch (error) {
          this.showMessage("Pick another piece", (error as Error).message);
          find.select();
        }
      });
      panel.append(find, results);
      this.placementControls = new PlacementControls(panel, {
        preview: spec => this.previewPlacement(spec),
        create: () => this.createPlacement(),
        cancel: () => this.cancelPlacement(),
        error: message => this.showMessage("PLACEMENT REJECTED", message),
      });
    }
    const selPane = h('<div class="ed-pane"></div>');
    const projPane = h('<div class="ed-pane" style="display:none"></div>');
    this.selPane = selPane;
    this.projPane = projPane;

    // selection properties FIRST — what you just clicked is always in view
    selPane.appendChild(h('<div class="ed-sect">SELECTION</div>'));
    this.propsEl = h(
      '<div class="ed-props"><div class="ed-dim">click a component…</div></div>',
    );
    selPane.appendChild(this.propsEl);
    panel.appendChild(selPane);
    panel.appendChild(projPane);

    // ---- left-side pop-outs: the item picker and the layers panel live in
    // their own tabs so the inspector stays short ----
    const wrap = h('<div class="ed-popwrap" style="display:none"></div>');
    const tabs = h('<div class="ed-tabs"></div>');
    this.tabAdd = h(
      '<button class="ed-tab">▦<span>ADD</span></button>',
    ) as HTMLButtonElement;
    this.tabLayers = h(
      '<button class="ed-tab">≡<span>LAYERS</span></button>',
    ) as HTMLButtonElement;
    this.tabAdd.addEventListener("click", () =>
      this.setPop(this.popAdd?.style.display === "block" ? "" : "add"),
    );
    this.tabLayers.addEventListener("click", () =>
      this.setPop(this.popLayers?.style.display === "block" ? "" : "layers"),
    );
    tabs.appendChild(this.tabAdd);
    tabs.appendChild(this.tabLayers);
    this.tabInspector = h('<button class="ed-tab">▤<span>EDIT</span></button>') as HTMLButtonElement;
    this.tabInspector.setAttribute("aria-label", "Toggle editor inspector");
    this.tabInspector.setAttribute("aria-controls", "level-editor-inspector");
    this.tabInspector.addEventListener("click", () => { this.toggleInspector(); this.tabInspector?.blur(); });
    tabs.appendChild(this.tabInspector);
    wrap.appendChild(tabs);

    // item picker pop-out: grouped, icon + label per component
    const popAdd = h('<div class="ed-pop" style="display:none"></div>');
    popAdd.id = "level-editor-add";
    this.tabAdd.setAttribute("aria-controls", popAdd.id);
    popAdd.appendChild(h('<div class="ed-title">ADD</div>'));
    const search = document.createElement("input");
    search.type = "search"; search.placeholder = "Find a piece…"; search.setAttribute("aria-label", "Find a piece");
    search.className = "ed-search";
    popAdd.appendChild(search);
    const paletteRows: { heading: HTMLElement; grid: HTMLElement; items: { button: HTMLButtonElement; text: string }[] }[] = [];
    const empty = h('<div class="ed-dim" hidden>No matching pieces.</div>');
    search.addEventListener("input", () => {
      const matchesPiece = pieceSearch(search.value);
      let matches = 0;
      for (const row of paletteRows) {
        let shown = 0;
        for (const item of row.items) {
          const match = matchesPiece(item.text);
          item.button.style.display = match ? "" : "none"; if (match) shown++;
        }
        row.heading.style.display = row.grid.style.display = shown ? "" : "none";
        matches += shown;
      }
      empty.hidden = matches > 0;
    });
    for (const sect of PALETTE_SECTIONS) {
      const heading = h(`<div class="ed-sect">${sect.title}</div>`);
      popAdd.appendChild(heading);
      const pal = h('<div class="ed-grid"></div>');
      const items: { button: HTMLButtonElement; text: string }[] = [];
      paletteRows.push({ heading, grid: pal, items });
      for (const p of sect.items) {
        const b = h(
          '<button class="ed-btn ed-palbtn"></button>',
        ) as HTMLButtonElement;
        if (p.thumbnail) {
          const image=document.createElement('img');
          image.alt='';image.width=image.height=28;
          image.loading='lazy';image.decoding='async';image.style.objectFit='contain';
          image.src=p.thumbnail;
          b.appendChild(image);
        } else {
          const cv = document.createElement("canvas");
          cv.width = 18;cv.height = 18;
          const ctx = cv.getContext("2d");
          if (ctx) p.icon?.(ctx);
          b.appendChild(cv);
        }
        const lab = document.createElement("span");
        lab.textContent = p.label;
        b.appendChild(lab);
        if (p.preview) b.dataset.preset = p.preview;
        if (isElementPreset(p.preview)) b.title = elementPresets[p.preview].hint;
        b.addEventListener("click", () => {
          if (p.penDraw) {
            if (this.playerView) {
              this.showMessage("Use 3D or an axis view to draw a path");
              b.blur();
              return;
            }
            this.startDraw(p.penDraw);
            if (this.compactViewport()) { this.inspectorVisible = false; this.setPop(""); }
            b.blur();
            return;
          }
          const at = this.controls
            ? this.controls.target.clone()
            : new THREE.Vector3();
          if (this.playerView && this.playtest && !p.preview)
            at.fromArray(this.playtest.placement({ type: "crate", at: "near", snap: this.snap }).piece.p);
          if (this.snap) {
            at.set(snapHalf(at.x), snapHalf(at.y), snapHalf(at.z));
          }
          const piece = p.make!(at);
          if (piece.pickupLift) piece.p[1] += mechanismOffset(piece)!;
          this.addComponent(this.takeNextTimedTurn(piece), p.preview);
          b.blur();
        });
        pal.appendChild(b);
        items.push({ button: b, text: `${sect.title} ${p.label} ${p.keywords ?? ""}` });
      }
      popAdd.appendChild(pal);
    }
    // Course-owned objects live outside the layers list. Search them here
    // and open the same controls used by PROJECT without creating duplicates.
    const projectLinks = [
      ["RAIL FORKS", "Rail forks", "forks railway rails branches junctions alternate grind lines split merge camera steering"],
      ["DOWNHILL ROAD", "Downhill road", "downhill traffic vehicles golf carts cones rockfall falling stones free skate racing road edges"],
      ["KITE TOW", "Kite tow", "kite aerial flight pickup mooring sail swing release launch route"],
      ["BOULDER CHASE", "Boulder chase", "pursuit route falling rolling rocks shelters refuges head start"],
      ["COURSE GOAL", "Course goal", "exit objective crystal challenge all crystals practice park tokens skatepark copy exploration"],
      ["BOARD PICKUP", "Board pickup", "lost skateboard start mount"],
      ["MINED GROUND", "Mined ground", "minefields landmines mines pressure fields plates buried TNT nitro traps explosives safe areas"],
      ["TRAVERSAL", "Traversal", "wall plants ledge grabs balance grinds start on board arrival warp pad gentle beginner rules free retries"],
      ["FOLLOW CAMERA", "Follow camera", "rig framing jump height trampoline launch field of view fov lens pitch tilt look ahead"],
      ["VERTICAL WRAP", "Vertical wrap", "endless falling vertical loops repeat course twist"],
      ["OCEAN", "Ocean", "water waves sea shoreline"],
      ["SAND PATCHES", "Sand patches", "beach island sand"],
      ["SHORE FOAM", "Shore foam", "beach waves"],
      ["ATMOSPHERE", "Atmosphere", "sky lighting fog stars"],
    ];
    const projectHeading = h('<div class="ed-sect">PROJECT TOOLS</div>');
    const grid = h('<div class="ed-grid"></div>');
    const items = projectLinks.map(([section, label, keywords]) => {
      const button = h('<button class="ed-btn ed-palbtn"></button>') as HTMLButtonElement;
      button.textContent = label + " →";
      button.title = "Open in Project";
      button.addEventListener("click", () => {
        this.setPop("");
        this.setPanelTab("proj");
        this.environment?.reveal(section);
      });
      grid.appendChild(button);
      return { button, text: label + " " + keywords };
    });
    paletteRows.push({ heading: projectHeading, grid, items });
    popAdd.append(projectHeading, grid);
    popAdd.appendChild(empty);
    this.popAdd = popAdd;
    wrap.appendChild(popAdd);

    // layers pop-out
    const popLayers = h('<div class="ed-pop" style="display:none"></div>');
    popLayers.appendChild(h('<div class="ed-title">LAYERS</div>'));
    this.layersEl = h('<div class="ed-layers"></div>');
    popLayers.appendChild(this.layersEl);
    popLayers.appendChild(
      h(
        '<div class="ed-dim">every piece is a row · groups expand with ▸<br>click a name to select it in the world<br>🔒 = click-through (safe from edits)<br>⌘G groups the selection · ✎ renames</div>',
      ),
    );
    popLayers.id = "level-editor-layers";
    this.tabLayers.setAttribute("aria-controls", popLayers.id);
    this.popLayers = popLayers;
    wrap.appendChild(popLayers);

    // hard view snaps, bottom-left: X/Y/Z aim the orbit camera straight down
    // that axis (click again = the opposite side)
    const views = h('<div class="ed-views"></div>');
    for (const ax of ["x", "y", "z"] as const) {
      const vb = h(
        `<button class="ed-viewbtn">${ax.toUpperCase()}</button>`,
      ) as HTMLButtonElement;
      vb.title = `2D work view down ${ax.toUpperCase()}: drags move in-plane only (again = other side)`;
      vb.addEventListener("click", () => {
        this.snapView(ax);
        vb.blur();
      });
      this.viewBtns[ax] = vb;
      views.appendChild(vb);
    }
    const v3 = h(
      '<button class="ed-viewbtn ed-viewbtn-on">3D</button>',
    ) as HTMLButtonElement;
    v3.title = "back to the free 3D orbit view";
    v3.addEventListener("click", () => {
      this.to3D();
      v3.blur();
    });
    this.viewBtns["3d"] = v3;
    views.appendChild(v3);
    if (this.hooks.canInspect) {
      const play = this.playButton = h('<button class="ed-viewbtn ed-inspect-play" hidden>Player camera</button>') as HTMLButtonElement;
      play.title = "Follow the player · press again to return to your work view";
      play.addEventListener("click", () => { this.followPlayer(!this.playerView); play.blur(); });
      views.appendChild(play);
    }
    wrap.appendChild(views);

    document.body.appendChild(wrap);
    this.popWrap = wrap;

    // level settings (PROJECT tab)
    const projPane2 = this.projPane!;
    projPane2.appendChild(h('<div class="ed-sect">LEVEL</div>'));
    const lvl = h('<div class="ed-props"></div>');
    // NAME: what the menu row says. A real <input>, so the editor's typing
    // guard (onKey) keeps Delete/⌘D/space-pan out of the text.
    const nameRow = document.createElement("div");
    nameRow.className = "ed-row";
    const nameLab = document.createElement("label");
    nameLab.textContent = "name";
    const nameIn = document.createElement("input");
    nameIn.type = "text";
    nameIn.maxLength = 80;
    nameIn.setAttribute("aria-label", "Level name");
    nameIn.title = "the name this level shows in the menu";
    nameIn.addEventListener("keydown", (ev) => {
      if (ev.code === "Enter") nameIn.blur();
      ev.stopPropagation(); // typing guard: editor hotkeys stay out
    });
    const applyName = (): void => {
      const v = cleanLevelName(nameIn.value);
      if (!v || v === this.targetName) {
        nameIn.value = this.targetName;
        return;
      }
      this.data.name = v; // keep the exported file's name in step with the menu
      // Commit first: a hand-built source may fork here, so rename the actual
      // target selected by that transaction rather than the protected source.
      this.commit(false);
      if (this.data.name !== v) { nameIn.value = this.targetName; return; }
      renameUserLevel(this.targetId, v);
      this.targetName = findLevel(this.targetId)?.name ?? v;
      nameIn.value = this.targetName;
      this.hooks.levelsChanged();
    };
    nameIn.addEventListener("change", applyName);
    nameIn.addEventListener("blur", applyName);
    nameRow.appendChild(nameLab);
    nameRow.appendChild(nameIn);
    lvl.appendChild(nameRow);
    this.nameInput = nameIn;
    // TIME OF DAY: swaps the painted skybox, the fog colour and the lighting
    // in one move. Saved with the level, so it exports and syncs with it.
    const skyRow = document.createElement("div");
    skyRow.className = "ed-row";
    const skyLab = document.createElement("label");
    skyLab.textContent = "time of day";
    const skySel = document.createElement("select");
    skySel.title = "skybox + fog + lighting preset for this level";
    for (const k of SKY_PRESETS) {
      const o = document.createElement("option");
      o.value = k;
      o.textContent = k;
      skySel.appendChild(o);
    }
    skySel.addEventListener("change", () => {
      this.data.sky = asSkyPreset(skySel.value);
      this.commit(); // rebuild: applyTheme reads the new preset off the level
    });
    skyRow.appendChild(skyLab);
    skyRow.appendChild(skySel);
    lvl.appendChild(skyRow);
    this.skySelect = skySel;
    this.medalTimeInputs = {};
    for (const tier of TIME_MEDALS) {
      const row = this.numRow(
        `${tier} medal (s)`,
        () => resolveMedalTimes(this.targetId, this.data)[tier],
        value => {
          this.data.medalTimes = editMedalTime(resolveMedalTimes(this.targetId, this.data), tier, value);
          delete this.data.relicTime;
          for (const key of TIME_MEDALS) if (this.medalTimeInputs[key])
            this.medalTimeInputs[key]!.value = String(this.data.medalTimes[key]);
        },
        0.01,
      );
      const input = row.querySelector("input")!;
      input.min = "0.01"; input.max = String(MAX_RELIC_TIME_SECONDS);
      input.setAttribute("aria-label", `${tier[0].toUpperCase() + tier.slice(1)} medal time (seconds)`);
      input.title = "Gold ≤ silver ≤ bronze. Adjacent targets adjust only when needed to preserve this order. Saved with this level.";
      this.medalTimeInputs[tier] = input; lvl.appendChild(row);
    }
    const defaultMedals = h('<button class="ed-btn">use default medal times</button>') as HTMLButtonElement;
    defaultMedals.addEventListener("click", () => {
      if (this.data.medalTimes !== undefined || this.data.relicTime !== undefined) {
        delete this.data.medalTimes; delete this.data.relicTime;
        this.commit(); this.syncSkySelect();
      }
      defaultMedals.blur();
    });
    lvl.appendChild(defaultMedals);
    lvl.appendChild(
      this.numRow(
        "spawn x",
        () => this.data.spawn[0],
        (v) => (this.data.spawn[0] = v),
      ),
    );
    lvl.appendChild(
      this.numRow(
        "spawn y",
        () => this.data.spawn[1],
        (v) => (this.data.spawn[1] = v),
      ),
    );
    lvl.appendChild(
      this.numRow(
        "spawn z",
        () => this.data.spawn[2],
        (v) => (this.data.spawn[2] = v),
      ),
    );
    lvl.appendChild(
      this.numRow(
        "kill y",
        () => this.data.killY,
        (v) => (this.data.killY = v),
      ),
    );
    const spawnHere = h(
      '<button class="ed-btn">spawn = camera focus</button>',
    ) as HTMLButtonElement;
    spawnHere.addEventListener("click", () => {
      if (!this.controls) return;
      const t = this.controls.target;
      this.data.spawn = [snapHalf(t.x), snapHalf(t.y) + 0.6, snapHalf(t.z)];
      this.commit();
      spawnHere.blur();
    });
    lvl.appendChild(spawnHere);
    const snapBtn = h(
      '<button class="ed-btn">grid snap: ON</button>',
    ) as HTMLButtonElement;
    snapBtn.addEventListener("click", () => {
      this.snap = !this.snap;
      snapBtn.textContent = `grid snap: ${this.snap ? "ON" : "OFF"}`;
      snapBtn.blur();
    });
    lvl.appendChild(snapBtn);
    // drop-on-surface: dragging rests a piece on the geometry under the cursor
    const surfBtn = h(
      `<button class="ed-btn">drop on surface: ${this.surfaceSnap ? "ON" : "OFF"}</button>`,
    ) as HTMLButtonElement;
    surfBtn.title =
      "dragging rests the piece on whatever is under the cursor (fixes depth). OFF = flat ground-plane drag";
    surfBtn.addEventListener("click", () => {
      this.surfaceSnap = !this.surfaceSnap;
      editorStorage.setItem("solProtoEdSurfaceSnap", this.surfaceSnap ? "1" : "0");
      surfBtn.textContent = `drop on surface: ${this.surfaceSnap ? "ON" : "OFF"}`;
      surfBtn.blur();
    });
    lvl.appendChild(surfBtn);
    projPane2.appendChild(lvl);
    this.environment = new EditorEnvironment({
      forkActions: {
        selected: () => [...this.sel],
        show: indices => {
          try {
            this.selectTarget(indices);
            if (!this.playerView) this.frameSelection();
          } catch (error) { this.showMessage("RAIL FORK", (error as Error).message); }
        },
        apply: change => {
          try { this.changeRailFork(change); return true; }
          catch (error) { this.showMessage("RAIL FORK", (error as Error).message); return false; }
        },
      },
      road: () => this.getLevel().downhillRoad,
      addRoad: fromSelection => {
        try { this.changeDownhill(fromSelection ? {fromSelection:true} : {halfWidth:5}); }
        catch (error) { this.showMessage("ROAD REJECTED", (error as Error).message); }
      },
      kiteFromSelection: () => {
        try { this.changeKite({ fromSelection: true }); }
        catch (error) { this.showMessage("KITE REJECTED", (error as Error).message); }
      },
      chaseFromSelection: () => {
        try { this.changeChase({ fromSelection: true }); }
        catch (error) { this.showMessage("CHASE REJECTED", (error as Error).message); }
      },
      copyAsPark: () => {
        try { this.copyAsPark(); }
        catch (error) { this.showMessage("PARK COPY REJECTED", (error as Error).message); }
      },
      levelId: () => this.targetId,
      data: () => this.data,
      number: (label, get, set, step) => this.numRow(label, get, set, step),
      commit: () => {
        this.commit();
        if (this.data.components[this.selected]?.t === "rail") this.renderProps();
      },
      nearGround: () => this.playerView ? this.playtest?.groundAhead() : undefined,
      riderFeet: () => this.playtest?.player.pos.toArray(),
      cameraFocus: () => (this.controls?.target.toArray() ?? this.data.spawn).map(v => +v.toFixed(4)) as [number, number, number],
      focus: point => {
        const center = new THREE.Vector3(point[0], point[1], point[2]);
        this.focusOnBox(new THREE.Box3().setFromCenterAndSize(center, new THREE.Vector3(12, 2, 12)));
      },
    });
    projPane2.appendChild(this.environment.element);

    // file ops
    projPane2.appendChild(h('<div class="ed-sect">FILE</div>'));
    const file = h('<div class="ed-grid"></div>');
    const mk = (label: string, fn: () => void): HTMLButtonElement => {
      const b = h(
        `<button class="ed-btn">${label}</button>`,
      ) as HTMLButtonElement;
      b.addEventListener("click", () => {
        fn();
        b.blur();
      });
      file.appendChild(b);
      return b;
    };
    mk("export", () => {
      this.cancelScrub?.(); this.rollbackActiveGesture(true);
      const checked = normalizeCustomLevelData(this.data);
      const portable = checked && portableCourseCopy(checked, this.targetId);
      const data = portable === checked ? checked : normalizeCustomLevelData(portable);
      if (!data) { this.showMessage("EXPORT FAILED", "finish or undo the invalid edit first"); return; }
      const pretty = JSON.stringify(data, null, 1);
      const json = new TextEncoder().encode(pretty).byteLength <= MAX_LEVEL_FILE_BYTES
        ? pretty : JSON.stringify(data);
      const blob = new Blob([json], {
        type: "application/json",
      });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `level-${this.targetName.replace(/[^\p{L}\p{N}_.-]+/gu, "-").slice(0, 60) || "untitled"}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      this.showMessage(
        "LEVEL EXPORTED",
        "drop the file into the chat to share it",
      );
    });
    const filePick = document.createElement("input");
    filePick.type = "file";
    filePick.accept = ".json,application/json";
    filePick.style.display = "none";
    filePick.addEventListener("change", () => {
      const f = filePick.files?.[0];
      filePick.value = "";
      if (!f) return;
      const request = ++this.importSerial;
      if (f.size > MAX_LEVEL_FILE_BYTES) {
        this.showMessage("FILE TOO LARGE", "level files must be 32 MB or smaller");
        return;
      }
      this.showMessage("READING LEVEL…", f.name);
      void f.text().then((txt) => {
        if (!this.active || request !== this.importSerial) return;
        const data = parseCustomLevelJson(txt);
        if (!data) {
          this.showMessage("BAD LEVEL FILE", "expected a supported level JSON · invalid fields or excessive geometry");
          return;
        }
        this.importLevel(data);
      }).catch(() => {
        if (this.active && request === this.importSerial)
          this.showMessage("READ FAILED", "could not read that file · try selecting it again");
      });
    });
    file.appendChild(filePick);
    mk("import", () => filePick.click());
    // Two-tap confirm, shared by the pair below: neither has an undo.
    const arm = (
      b: HTMLButtonElement,
      confirmText: string,
      go: () => void,
    ): void => {
      let t = 0;
      const disarm = (): void => {
        if (t) clearTimeout(t);
        t = 0;
        b.textContent = b.dataset.label ?? "";
        b.style.color = "";
      };
      b.addEventListener("click", () => {
        if (!t) {
          b.textContent = confirmText;
          b.style.color = "#ff9a6b";
          t = window.setTimeout(disarm, 4000);
          return;
        }
        disarm();
        go();
      });
    };

    // RESET. On a level you made: back to a blank slate. On a BUILT-IN you
    // have edited: hand back the design the game shipped with. Label and
    // behaviour swap per target in syncFileButtons().
    const resetBtn = mk("start over", () => {});
    this.resetBtn = resetBtn;
    arm(resetBtn, "tap again to reset", () => {
      this.cancelScrub?.(); this.rollbackActiveGesture(true);
      if (isBuiltin(this.targetId)) {
        const name = this.targetName;
        this.registryChanged = true;
        this.discardDraft();
        restoreBuiltin(this.targetId);
        this.hooks.levelsChanged(this.targetId);
        this.hooks.exitToPlay();
        this.showMessage("ORIGINAL RESTORED", name);
        return;
      }
      this.data = starterCustomLevel();
      this.data.name = this.targetName;
      this.select(-1);
      this.commit();
    });
    // DUPLICATE: fork the open level into a new menu row and edit that one, so
    // a risky change never costs you the version that worked.
    mk("duplicate", () => {
      this.cancelScrub?.(); this.rollbackActiveGesture(true);
      if (this.archived() || !this.hooks.preflight() || !this.saveInspection()) return;
      const id = saveUserLevel({
        id: "",
        name: `${this.targetName} copy`,
        data: portableCourseCopy(this.data, this.targetId),
      });
      if (!findLevel(id)?.data) { this.showMessage("LEVEL LIMIT REACHED", "export and remove an unused level first"); return; }
      const persisted = userLevelStorageHealthy();
      this.retarget(id);
      this.hooks.levelsChanged(id);
      this.showMessage(persisted ? "DUPLICATED" : "DUPLICATED · SAVE FAILED",
        persisted ? findLevel(id)?.name ?? "" : "session only · export before reloading");
    });
    // DELETE: drop it from the menu and leave the editor. Built-in levels
    // can't be deleted — they are part of the game — so this hides for them,
    // and "restore original" above is the way back instead.
    const delBtn = mk("delete level", () => {});
    this.delBtn = delBtn;
    arm(delBtn, "tap again to delete", () => {
      this.cancelScrub?.(); this.rollbackActiveGesture(true);
      const gone = this.targetName;
      this.registryChanged = true;
      this.discardDraft();
      deleteUserLevel(this.targetId);
      editorStorage.removeItem("solProtoEditorOpen");
      editorStorage.removeItem("solProtoEditorTarget");
      this.hooks.levelsChanged(DEFAULT_LEVEL_ID);
      this.hooks.exitToPlay();
      this.showMessage("LEVEL DELETED", gone);
    });
    projPane2.appendChild(file);

    projPane2.appendChild(
      h(
        '<div class="ed-dim">add pieces + layers: tabs on the LEFT edge<br>select: click · drag empty space = box select<br>move: drag a piece · green arrow = height · shift = whole-unit snap<br>drop on surface: pieces rest on geometry under the cursor<br>fields: shift+↑/↓ = ±10 · drag up/down to scrub<br>alt-drag = drag out a copy · shift-click = add<br>orbit: RIGHT-drag · pan: middle or SPACE-drag<br>zoom: wheel · X/Y/Z (bottom-left) = view snaps<br>⌘A = all · ⌘G = group · ⌘⇧G = ungroup<br>⌘C copy · ⌘V paste at focus · ⌘X cut<br>arrows = nudge (shift↑↓ = height) · F = frame<br>double-click = resize handles (esc = done)<br>del = delete · ⌘D = duplicate · ⌘Z/⌘⇧Z = undo/redo<br>layer panel: 2+ selected shows scale handles · double-click a row = fly to it · ✎ = rename<br>PROJECT tab: <b>name</b> renames this level in the menu · <b>time of day</b> swaps skybox + fog + lighting<br>opening is read-only until a real edit; hand-built courses create a separate editable copy on first change<br>outline crates: ghost boxes that a "!" crate in the SAME GROUP turns real when hit</div>',
      ),
    );

    // play — always visible under the tabs
    const test = h(
      '<button class="ed-btn ed-test">▶ TEST (play it)</button>',
    ) as HTMLButtonElement;
    test.addEventListener("click", () => {
      this.hooks.exitToPlay();
      test.blur();
    });
    if (this.hooks.canInspect) {
      const save = this.saveButton = h('<button class="ed-btn ed-save-play">Save level</button>') as HTMLButtonElement;
      save.addEventListener("click", () => { this.saveInspection(); save.blur(); });
      panel.appendChild(save);
    }
    panel.appendChild(test);

    document.body.appendChild(panel);
    this.panel = panel;
    this.injectStyle();
  }

  /** Select an existing editor workspace from the authoring directory. */
  openToolSection(section: string): void {
    if (!this.active) return;
    if (section === "add" || section === "layers") this.setPop(section, false);
    else {
      this.setPop("", false);
      this.setPanelTab(section === "project" || section === "environment" ? "proj" : "sel");
      if (section === "environment" && this.environment) {
        this.environment.element.open = true;
        this.environment.element.scrollIntoView({ block: "start" });
      }
    }
  }

  // one pop-out at a time (photoshop-dock rules); '' closes both
  private setPop(which: "add" | "layers" | "", persist = true): void {
    this.activePop = which;
    if (this.popAdd)
      this.popAdd.style.display = which === "add" ? "block" : "none";
    if (this.popLayers)
      this.popLayers.style.display = which === "layers" ? "block" : "none";
    this.tabAdd?.classList.toggle("ed-tab-on", which === "add");
    this.tabLayers?.classList.toggle("ed-tab-on", which === "layers");
    this.tabAdd?.setAttribute("aria-expanded", String(which === "add"));
    this.tabLayers?.setAttribute("aria-expanded", String(which === "layers"));
    this.syncDockLayout();
    if (persist)
      try {
        editorStorage.setItem(`solProtoEditorPop:${this.targetId}`, which);
      } catch {
        /* ignore */
      }
    if (which === "layers") this.renderLayers();
  }

  // right-panel tab: selection fields vs project (level/file/help)
  private setPanelTab(which: "sel" | "proj"): void {
    this.panelTab = which;
    this.inspectorVisible = true;
    if (this.compactViewport() && this.activePop) this.setPop("");
    this.syncDockLayout();
    if (this.selPane)
      this.selPane.style.display = which === "sel" ? "" : "none";
    if (this.projPane)
      this.projPane.style.display = which === "proj" ? "" : "none";
    this.tabSelBtn?.classList.toggle("ed-ptab-on", which === "sel");
    this.tabProjBtn?.classList.toggle("ed-ptab-on", which === "proj");
  }

  // aim the orbit camera straight down a world axis at the current focus,
  // keeping the zoom. Already on that axis? Flip to the opposite side.
  snapView(axis: "x" | "y" | "z"): void {
    this.followPlayer(false);
    if (!this.controls) return;
    this.onPointerCancel();
    this.cameraDirty = true;
    const t = this.controls.target;
    const off = new THREE.Vector3().subVectors(this.camera.position, t);
    const u = {
      x: new THREE.Vector3(1, 0, 0),
      y: new THREE.Vector3(0, 1, 0),
      z: new THREE.Vector3(0, 0, 1),
    }[axis];
    // keep the on-screen framing: how tall the current view is at the target
    const halfView =
      Math.max(4, off.length()) *
      Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const along = off.dot(u) / Math.max(1e-4, off.length());
    // same-axis press again = look from the other side; entering = nearest side
    const sign =
      this.viewMode === axis ? -(Math.sign(along) || 1) : Math.sign(along) || 1;
    if (this.viewMode === "3d") {
      // remember the free view (the 3D button restores it exactly)
      this.saved3D = {
        p: this.camera.position.clone(),
        t: t.clone(),
        fov: this.camera.fov,
      };
    }
    this.viewMode = axis;
    // near-flat projection: a long lens from far away reads as a 2D plan view
    this.camera.fov = 8;
    this.camera.updateProjectionMatrix();
    const d = halfView / Math.tan(THREE.MathUtils.degToRad(4));
    const pos = t.clone().addScaledVector(u, d * sign);
    if (axis === "y") pos.z += d * 0.01; // dead-vertical lookAt degenerates (up ∥ view)
    this.camera.position.copy(pos);
    this.camera.lookAt(t);
    this.controls.enableRotate = false; // 2D: pan + zoom only, no orbiting out of plane
    this.markViewButtons();
    this.showMessage(
      `${axis.toUpperCase()} VIEW · 2D`,
      `drag moves in the ${axis === "y" ? "X/Z" : axis === "x" ? "Z/Y" : "X/Y"} plane · ${axis.toUpperCase()} again = other side · 3D = back`,
    );
    this.saveCam();
  }

  // the 3D button: back to the free orbit view saved when 2D was entered
  to3D(): void {
    this.followPlayer(false);
    if (!this.controls || this.viewMode === "3d") return;
    this.onPointerCancel();
    this.viewMode = "3d";
    if (this.saved3D) {
      this.camera.fov = this.saved3D.fov;
      this.camera.position.copy(this.saved3D.p);
      this.controls.target.copy(this.saved3D.t);
    } else {
      this.camera.fov = TUNING.camFov;
    }
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.controls.target);
    this.controls.enableRotate = true;
    this.markViewButtons();
    this.saveCam();
  }

  private markViewButtons(): void {
    this.panel.dataset.view = this.view;
    if (this.playButton) {
      this.playButton.classList.toggle("ed-viewbtn-on", this.playerView);
      this.playButton.setAttribute("aria-pressed", String(this.playerView));
    }
    for (const [k, b] of Object.entries(this.viewBtns)) {
      b.classList.toggle("ed-viewbtn-on", k === this.view);
      b.setAttribute("aria-pressed", String(k === this.view));
    }
  }

  // ---- outliner (the layers pop-out): items + groups as a tree ----

  private itemLabel(idx: number): string {
    const c = this.data.components[idx];
    if (!c) return "?";
    if (c.t === "camnode" && !c.cameraView) {
      // Number the actual movement spine, including named authored nodes.
      // Framing volumes never contribute to its order or length.
      const nodes = this.data.components.filter(o => o.t === "camnode" && !o.cameraView);
      return `${c.nm ?? "cam node"} · ${nodes.indexOf(c) + 1}/${nodes.length}`;
    }
    if (c.t === "camnode" && c.cameraView && !c.nm)
      return c.cameraPresentationOnly ? "camera framing view" : "camera control view";
    if (c.nm) {
      if (c.t === "trickgate" || c.t === "trickrail")
        return `${c.nm} · requires ${deckTrickInfo(c.trick ?? "kick").label}`;
      return c.nm;
    }
    if (c.t === "wallpath") return `bendy wall · ${c.pts?.length ?? 0} nodes`;
    if (c.pts && c.pts.length >= 3) return `${c.t} · drawn`;
    if (c.t === "crate")
      return `crate · ${c.kind ?? "wood"}${c.outline ? " (outline)" : ""}`;
    if (c.t === "enemy") return "foe · " + ENEMY_NAMES[c.foe ?? "grunt"];
    if (c.t === "terrain") return `ground · ${c.pts?.length ?? 0} nodes`;
    if (c.t === "woodpath") return `wood path · ${c.pts?.length ?? 0} nodes`;
    if (c.t === "trickgate")
      return `trick gate · ${deckTrickInfo(c.trick ?? "kick").label}`;
    if (c.t === "trickrail")
      return `trick rail · ${deckTrickInfo(c.trick ?? "kick").label}`;
    if (c.t === "returnportal") return "return portal";
    if (c.t === "trampoline") return "trampoline pad";
    if (c.t === "speedpad") return "speed pad";
    if (c.t === "grindosaurus") return "foe · Moving grind rail";
    if (c.t === "decor")
      return DECOR_LABELS[(c.dkind ?? "fern") as DecorKind] ?? "decor";
    if (c.t === "wall" && c.invisible) return "invis wall";
    if (c.t === "clock") return "tt clock";
    if (c.t === "comboorb") return "combo orb";
    return c.t;
  }

  private groupLabel(gid: number): string {
    return this.data.groups?.find((g) => g.id === gid)?.nm ?? `group ${gid}`;
  }

  // inline rename input, shared by group and item rows
  private renameField(
    current: string,
    done: (v: string) => void,
  ): HTMLInputElement {
    const input = document.createElement("input");
    input.className = "ed-layername-input";
    input.value = current;
    input.addEventListener("keydown", (ev) => {
      if (ev.code === "Enter") input.blur();
      ev.stopPropagation(); // typing guard: editor hotkeys stay out
    });
    input.addEventListener("blur", () => {
      this.renaming = null;
      done(input.value.trim());
      this.commit(!!this.data.railNavigation);
      this.renderLayers();
    });
    setTimeout(() => {
      input.focus();
      input.select();
    }, 0);
    return input;
  }

  private renderLayers(): void {
    if (!this.layersEl || (this.playtest && this.activePop !== "layers")) return;
    this.layersEl.innerHTML = "";
    const groups = this.data.groups ?? [];
    const childGroups = (parent: number | undefined): number[] =>
      groups.filter((g) => g.parent === parent).map((g) => g.id);
    const directItems = (gid: number | undefined): number[] => {
      const out: number[] = [];
      this.data.components.forEach((c, i) => {
        if (c.grp === gid) out.push(i);
      });
      return out;
    };

    const itemRow = (idx: number, depth: number): HTMLElement => {
      const c = this.data.components[idx];
      const row = document.createElement("div");
      row.className =
        "ed-layerrow" + (this.sel.includes(idx) ? " ed-layer-sel" : "");
      row.style.paddingLeft = `${4 + depth * 12}px`;
      const lock = document.createElement("button");
      lock.className = "ed-lbtn" + (c.lk ? " ed-lockon" : "");
      lock.textContent = "🔒"; // same padlock always; opacity tells the state apart
      lock.style.opacity = c.lk ? "1" : "0.2";
      lock.title = c.lk ? "unlock" : "lock (click-through, edit-proof)";
      lock.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (c.lk) delete c.lk;
        else c.lk = true;
        if (c.lk) this.setSelection(this.sel.filter((i) => i !== idx));
        this.commit(false);
      });
      row.appendChild(lock);
      if (this.renaming?.kind === "item" && this.renaming.id === idx) {
        row.appendChild(
          this.renameField(this.itemLabel(idx), (v) => {
            if (c.t === "rail" && c.nm && v && this.data.railNavigation) {
              for (const fork of this.data.railNavigation.railChoices ?? [])
                fork.paths = fork.paths.map(path => path.map(name => name === c.nm ? v : name));
            }
            if (v) c.nm = v;
            else delete c.nm;
          }),
        );
      } else {
        const name = document.createElement("button");
        name.className = "ed-layername";
        name.textContent = this.itemLabel(idx);
        name.title = "click: select · double-click: fly to it (✎ to rename)";
        name.addEventListener("click", () => {
          if (!this.isLockedIdx(idx)) this.setSelection([idx]);
        });
        name.addEventListener("dblclick", (ev) => {
          ev.stopPropagation();
          if (!this.isLockedIdx(idx)) this.setSelection([idx]);
          this.focusOnItem(idx); // navigate the camera to this piece
        });
        row.appendChild(name);
      }
      const tag = document.createElement("span");
      tag.className = "ed-layercount";
      tag.textContent = `#${idx}`;
      row.appendChild(tag);
      const ren = document.createElement("button");
      ren.className = "ed-lbtn";
      ren.textContent = "✎";
      ren.title = "rename";
      ren.addEventListener("click", (ev) => {
        ev.stopPropagation();
        this.renaming = { kind: "item", id: idx };
        this.renderLayers();
      });
      row.appendChild(ren);
      return row;
    };

    const groupNode = (gid: number, depth: number, host: HTMLElement): void => {
      const members = this.groupMembers(gid);
      const open = !this.closedGroups.has(gid);
      const row = document.createElement("div");
      const allSel =
        members.length > 0 &&
        members.every((m) => this.sel.includes(m) || this.isLockedIdx(m));
      row.className =
        "ed-layerrow ed-grouprow" + (allSel ? " ed-layer-sel" : "");
      row.style.paddingLeft = `${4 + depth * 12}px`;
      const caret = document.createElement("button");
      caret.className = "ed-lbtn ed-caret";
      caret.textContent = open ? "▾" : "▸";
      caret.title = open ? "collapse" : "expand";
      caret.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (open) this.closedGroups.add(gid);
        else this.closedGroups.delete(gid);
        this.renderLayers();
      });
      row.appendChild(caret);
      const allLocked =
        members.length > 0 && members.every((m) => this.isLockedIdx(m));
      const lock = document.createElement("button");
      lock.className = "ed-lbtn" + (allLocked ? " ed-lockon" : "");
      lock.textContent = "🔒";
      lock.style.opacity = allLocked ? "1" : "0.2";
      lock.title = allLocked ? "unlock group" : "lock whole group";
      lock.addEventListener("click", (ev) => {
        ev.stopPropagation();
        for (const m of members) {
          if (allLocked) delete this.data.components[m].lk;
          else this.data.components[m].lk = true;
        }
        if (!allLocked)
          this.setSelection(this.sel.filter((i) => !members.includes(i)));
        this.commit(false);
      });
      row.appendChild(lock);
      if (this.renaming?.kind === "group" && this.renaming.id === gid) {
        row.appendChild(
          this.renameField(this.groupLabel(gid), (v) => {
            const g = this.data.groups?.find((x) => x.id === gid);
            if (g) {
              if (v) g.nm = v;
              else delete g.nm;
            }
          }),
        );
      } else {
        const name = document.createElement("button");
        name.className = "ed-layername ed-groupname";
        name.textContent = this.groupLabel(gid);
        name.title =
          "click: select the whole group · double-click: fly to it (✎ to rename)";
        name.addEventListener("click", () => {
          this.setSelection(members.filter((m) => !this.isLockedIdx(m)));
        });
        name.addEventListener("dblclick", (ev) => {
          ev.stopPropagation();
          this.setSelection(members.filter((m) => !this.isLockedIdx(m)));
          this.focusOnGroup(gid); // navigate the camera to the whole group
        });
        row.appendChild(name);
      }
      const n = document.createElement("span");
      n.className = "ed-layercount";
      n.textContent = String(members.length);
      row.appendChild(n);
      const ren = document.createElement("button");
      ren.className = "ed-lbtn";
      ren.textContent = "✎";
      ren.title = "rename group";
      ren.addEventListener("click", (ev) => {
        ev.stopPropagation();
        this.renaming = { kind: "group", id: gid };
        this.renderLayers();
      });
      row.appendChild(ren);
      host.appendChild(row);
      if (!open) return;
      for (const sub of childGroups(gid)) groupNode(sub, depth + 1, host);
      for (const idx of directItems(gid))
        host.appendChild(itemRow(idx, depth + 1));
    };

    // root groups first, then loose items — every piece is a row somewhere
    for (const gid of childGroups(undefined)) groupNode(gid, 0, this.layersEl);
    for (const idx of directItems(undefined))
      this.layersEl.appendChild(itemRow(idx, 0));
    if (this.data.components.length === 0) {
      const empty = document.createElement("div");
      empty.className = "ed-dim";
      empty.textContent = "nothing yet — add pieces from the ▦ ADD tab";
      this.layersEl.appendChild(empty);
    }
  }

  // a labelled number field that commits on change
  // texture dropdown: the surface-kind list shared with the game builder
  /**
   * A labelled dropdown over an explicit option list, with a first entry that
   * means "leave it unset". The library props lean on that: an unset model or
   * colour is not a missing value, it is the prop rolling its own from where
   * it stands, and the empty option says so out loud.
   */
  private pickRow(
    label: string,
    options: [string, string][],
    get: () => string,
    set: (v: string) => void,
    anyLabel?: string,
    title?: (value: string) => string,
  ): HTMLElement {
    const row = document.createElement("div");
    row.className = "ed-row";
    const lab = document.createElement("label");
    lab.textContent = label;
    const sel = document.createElement("select");
    sel.setAttribute("aria-label", label);
    const rows = anyLabel === undefined ? options : [["", anyLabel], ...options];
    for (const [value, text] of rows) {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = text;
      if (title) opt.title = title(value);
      sel.appendChild(opt);
    }
    sel.value = get();
    sel.addEventListener("change", () => {
      set(sel.value);
      this.commit();
      this.renderProps();
    });
    row.appendChild(lab);
    row.appendChild(sel);
    return row;
  }

  /** Whether a part's look is its `paint` (toonPark.ts): a level's colour, texture, glow, fog and opacity do nothing to it then. */
  private painted(c: CustomComponent): boolean { return this.data.toonPark !== undefined && c.t === "mesh" && c.paint !== undefined; }

  /** What parts of a park with paints of its own are painted in. */
  private paintRow(parts: readonly CustomComponent[]): HTMLElement {
    return this.pickRow("paint", toonPaintsFor(this.data.toonPark!, parts).map((name): [string, string] => [name, name]), () => parts[0].paint ?? "",
      (value) => {
        if (!value && parts.some((c) => c.copies)) { this.showMessage("STANDS IN MANY PLACES", "make every place a part of its own first"); return; }
        for (const c of parts) if (value) c.paint = value; else delete c.paint;
      }, "none (built as in any level)");
  }

  private appendTrickPicker(c: CustomComponent): void {
    const select = document.createElement("select");
    select.className = "ed-select";
    for (const { kind, label } of DECK_TRICKS) {
      const option = document.createElement("option");
      option.value = kind;
      option.textContent = `requires ${label}`;
      option.selected = (c.trick ?? "kick") === kind;
      select.appendChild(option);
    }
    const recipe = document.createElement("div");
    recipe.className = "ed-dim";
    const syncRecipe = (): void => {
      recipe.textContent = `input · ${deckTrickInfo(c.trick ?? "kick").recipe} · board air`;
    };
    syncRecipe();
    select.addEventListener("change", () => {
      c.trick = select.value as CustomComponent["trick"];
      syncRecipe();
      this.commit();
      this.renderLayers();
    });
    this.propsEl.appendChild(select);
    this.propsEl.appendChild(recipe);
  }

  private texRow(
    get: () => string | undefined,
    set: (v: string | undefined) => void,
    assetDefault = false,
  ): HTMLElement {
    const row = document.createElement("div");
    row.className = "ed-row";
    const lab = document.createElement("label");
    lab.textContent = "texture";
    const sel = document.createElement("select");
    if (assetDefault) {
      const option = document.createElement("option");
      option.value = ""; option.textContent = "asset material"; sel.appendChild(option);
    }
    for (const k of TEX_KINDS) {
      const opt = document.createElement("option");
      opt.value = k;
      opt.textContent = k;
      sel.appendChild(opt);
    }
    sel.value = get() ?? (assetDefault ? "" : "checker");
    sel.addEventListener("change", () => {
      set(assetDefault ? sel.value || undefined : sel.value === "checker" ? undefined : sel.value);
      this.commit();
      this.renderProps();
    });
    row.appendChild(lab);
    row.appendChild(sel);
    return row;
  }

  /** A yaw typed into the panel turns a piece about its own point, and its trigger, hinge and motion with it. */
  private setYaw(c: CustomComponent, yaw: number): void {
    if (c.loopSide) yaw = loopYaw(yaw);
    const by = yaw - (c.yaw ?? 0), a = THREE.MathUtils.degToRad(by), cos = Math.cos(a), sin = Math.sin(a), [cx, , cz] = c.p;
    const turned = (x: number, z: number): [number, number] => [x * cos + z * sin, z * cos - x * sin];
    if (Number.isFinite(by)) moveSetPiece(c, ([x, y, z]) => { const [tx, tz] = turned(x - cx, z - cz); return [Math.round((cx + tx) * 100) / 100, y, Math.round((cz + tz) * 100) / 100]; },
      ([x, y, z]) => { const [tx, tz] = turned(x, z); return [tx, y, tz]; }, by);
    c.yaw = yaw;
  }

  // Rotate the whole selection 90° about its center — the way you turn a
  // stretch of course sideways for a side-scroll zone. Positions orbit the
  // pivot; yaw-capable items add the turn; drawn shapes rotate their node
  // coordinates; zones swap footprint AND remap their travel direction so the
  // side-scroll follows the rotated geometry.
  private rotateSelection(deg: 90 | -90): void {
    const comps = this.sel.map((i) => this.data.components[i]);
    if (comps.length === 0) return;
    if (comps.some(c => c.loopSide || (c.t === "zone" && (c.sideOn || c.laneTurn)))) {
      this.showMessage("SIDE VIEW NEEDS AN EAST–WEST LINE", "change the loop profile or the zone direction first");
      return;
    }
    let cx = 0;
    let cz = 0;
    for (const c of comps) {
      cx += c.p[0];
      cz += c.p[2];
    }
    cx /= comps.length;
    cz /= comps.length;
    // R(+90) about +Y sends (x, z) -> (z, -x); R(-90) sends it to (-z, x) —
    // the same transform three.js applies for rotation.y, so positions and
    // per-item yaw stay in perfect agreement.
    const rot = (x: number, z: number): [number, number] =>
      deg === 90 ? [z, -x] : [-z, x];
    const yawable = new Set([
      "platform",
      "thorn",
      "mesh",
      "ramp",
      "wall",
      "wallpath",
      "crumble",
      "spinbridge",
      "conveyor",
      "slotstep",
      "rock",
      "rail",
      "trickrail",
      "rope",
      "enemy",
      "pendulum",
      "ropeswing",
      "ladder",
      "ropeladder",
      "rigging",
      "pit",
      "gate",
      "vertramp",
      "trampoline",
      "speedpad",
      "trickgate",
      "returnportal",
      "grindosaurus",
      "decor",
    ]);
    for (const c of comps) {
      if (
        c.t === "crusher" ||
        c.t === "tumblezone" ||
        c.t === "coastwall" ||
        c.t === "mover" ||
        c.t === "phasepad" ||
        c.t === "slotstep" ||
        c.t === "zone"
      )
        this.materializeDims(c);
      moveSetPiece(c, ([x, y, z]) => { const [tx, tz] = rot(x - cx, z - cz); return [Math.round((cx + tx) * 100) / 100, y, Math.round((cz + tz) * 100) / 100]; },
        ([x, y, z]) => { const [tx, tz] = rot(x, z); return [tx, y, tz]; }, deg);
      const [rx, rz] = rot(c.p[0] - cx, c.p[2] - cz);
      if (c.tide) {
        c.tide.current = rot(...c.tide.current);
        const channels = c.tide.channels;
        if (channels) {
          for (const lip of channels.falls) [lip[0], lip[1]] = rot(lip[0], lip[1]);
          const [x, z, nx, nz] = channels.outlet;
          channels.outlet = [...rot(x, z), ...rot(nx, nz)];
        }
      }
      if (c.drift) c.drift.stops = c.drift.stops.map(([x, z]) => rot(x, z));
      c.p = [
        Math.round((cx + rx) * 100) / 100,
        c.p[1],
        Math.round((cz + rz) * 100) / 100,
      ];
      if (c.copies) c.copies = c.copies.map(([x, y, z, ...rest]) => { const [nx, nz] = rot(x, z); return [nx, y, nz, ...rest]; });
      if (c.t === "worldmap" || c.t === "terrain" || (c.t === "camnode" && c.cameraView)) {
        c.yaw = ((((c.yaw ?? 0) + deg) % 360) + 360) % 360;
      } else if (c.pts && c.t !== "stone") { // (a stone's route lies in the world: moveSetPiece has turned it)
        c.pts = c.pts.map((pt) => {
          const [nx, nz] = rot(pt[0], pt[1]);
          const out = [...pt] as typeof pt;
          out[0] = Math.round(nx * 100) / 100;
          out[1] = Math.round(nz * 100) / 100;
          return out;
        });
      } else if (c.t === "zone") {
        if (c.s) c.s = [c.s[2], c.s[1], c.s[0]];
        const map: Record<"E" | "W" | "N" | "S", "E" | "W" | "N" | "S"> =
          deg === 90
            ? { W: "N", N: "E", E: "S", S: "W" }
            : { E: "N", N: "W", W: "S", S: "E" };
        c.dir = map[c.dir ?? "E"];
      } else if (c.checkpointTrip) {
        c.yaw = ((c.yaw ?? 0) + deg + 360) % 360;
      } else if (c.t === "crusher" || c.t === "tumblezone") {
        if (c.s) c.s = [c.s[2], c.s[1], c.s[0]];
      } else if (c.t === "mover" || c.t === "phasepad") {
        if (isNightworksSurface(c.dkind) || c.yaw !== undefined || c.spin || c.lit || c.pts)
          c.yaw = ((((c.yaw ?? 0) + deg) % 360) + 360) % 360;
        else if (c.s) c.s = [c.s[2], c.s[1], c.s[0]];
      } else if (yawable.has(c.t)) {
        // The wire’s original two bearings follow +X then +Z. Preserve both
        // while rotating its extended tip with the selected geometry.
        const turn = c.t === "enemy" && c.foe === "cable" ? -deg : deg;
        c.yaw = ((((c.yaw ?? 0) + turn) % 360) + 360) % 360;
      }
      // Transform the signed travel vector, including an omitted default X.
      // Merely swapping X/Z changes which side of the course a ferry occupies
      // at a given time. Keep its clock intact, especially for ropes whose
      // swing and anchor travel may have separate phases.
      if (c.t === "mover" && (c.pathYaw !== undefined || (c.orbit && (c.amp ?? 4) > 0 && (c.axis ?? "x") !== "x"))) {
        // An orbit with simultaneous lift/depth travel cannot change phase
        // to swap axes without also changing height. Rotate the whole path.
        c.pathYaw = THREE.MathUtils.euclideanModulo((c.pathYaw ?? 0) + deg, 360);
        if (!c.pathYaw) delete c.pathYaw;
      } else if (c.t === "mover" || (c.t === "rail" && !c.turning) || c.t === "ropeswing") {
        const axis = c.axis ?? "x", swing = c.amp ?? 4;
        const slanted = c.t === "mover" && !!c.orbit && axis === "x" && swing > 0;
        if (axis !== "y") {
          const reverse = slanted || (axis === "x" && deg === 90) || (axis === "z" && deg === -90);
          const sign = (c.travelSign ?? 1) * (reverse ? -1 : 1);
          if (!slanted) c.axis = axis === "x" ? "z" : "x";
          if (sign < 0) c.travelSign = -1;
          else delete c.travelSign;
        }
        // An ellipse (kineticPose) knows no travelSign: its radii change places, and its deck starts a quarter
        // further on or back, or goes round the other way. So a wheel and its buckets stay together.
        if (c.orbit && slanted) {
          // A ferry that swings along X and Z at once stays on its axis; the two swings change places.
          c.amp = c.orbit[1]; c.orbit = [c.orbit[0], swing];
          if ((deg === 90) === (c.travelSign === -1)) { c.speed = -(c.speed ?? 0.6); c.phase = -(c.phase ?? 0); }
        } else if (c.orbit) {
          c.orbit = [c.orbit[1], c.orbit[0]];
          if (axis === "x" && deg === 90 || axis === "z" && deg === -90) { c.speed = -(c.speed ?? 0.6); c.phase = Math.PI / 2 - (c.phase ?? 0); }
          else c.phase = (c.phase ?? 0) + (axis === "x" ? 1 : axis === "z" ? -1 : -Math.sign(deg)) * Math.PI / 2;
        }
      }
      if(c.bridgeSpan)c.bridgeSpan=c.bridgeSpan.map(a=>{
        const [x,z]=rot(a[0]-cx,a[2]-cz);return [cx+x,a[1],cz+z];
      }) as NonNullable<CustomComponent["bridgeSpan"]>;
      if (c.t === "stone" && !c.cue) c.axis = c.axis === "x" ? "z" : "x";
      if (c.t === "camnode" && c.cameraView)
        for (const key of ["cameraPosition", "cameraTarget"] as const)
          if (c[key]) {
            const [x, z] = rot(c[key]![0] - cx, c[key]![2] - cz);
            c[key] = [Math.round((cx + x) * 100) / 100, c[key]![1], Math.round((cz + z) * 100) / 100];
          }
      if (hasReturnSpot(c)) {
        if (c.to) {
          const [tx, tz] = rot(c.to[0] - cx, c.to[2] - cz);
          c.to = [
            Math.round((cx + tx) * 100) / 100,
            c.to[1],
            Math.round((cz + tz) * 100) / 100,
          ];
        }
        // exitYaw uses -Z as zero. Rotate the actual heading vector, then
        // convert it back, rather than assuming its sign convention matches
        // component yaw.
        if (c.t !== "returnportal" && c.exitYaw === undefined) continue;
        const exit = THREE.MathUtils.degToRad(c.exitYaw ?? 0);
        const [hx, hz] = rot(Math.sin(exit), -Math.cos(exit));
        c.exitYaw =
          ((THREE.MathUtils.radToDeg(Math.atan2(hx, -hz)) % 360) + 360) %
          360;
      }
    }
    this.commit();
    this.renderProps();
  }

  private numRow(
    label: string,
    get: () => number,
    set: (v: number) => void,
    step = 0.5,
    key = editorField(label),
  ): HTMLElement {
    const row = document.createElement("div");
    row.className = "ed-row";
    const lab = document.createElement("label");
    lab.textContent = label;
    const input = document.createElement("input");
    const live = this.sel.length === 1 && !!this.playtest?.fields(this.selected).includes(key);
    if (live && key === "y" && this.data.components[this.selected]?.t === "crate") {
      lab.textContent = "y (base)";
      this.liveCrateY = input;
    }
    input.type = this.playtest ? "text" : "number";
    input.setAttribute("aria-label", label);
    input.setAttribute("data-property", key);
    this.numberSetters?.set(input, set);
    if (live) row.dataset.playField = key;
    this.numberGetters.set(input, get);
    input.step = String(step);
    input.value = String(get());
    input.style.touchAction = "none";
    input.title = this.playtest ? "Enter a value, ±percent, +=, -=, *= or /= · drag to scrub" : "shift+↑/↓ = ±10 · drag up/down to scrub";
    // read the field, apply it, coalesce bursts into one undo step, resync
    const apply = (commitChange = true, finishingScrub = false): void => {
      if (this.playtest && !this.panel.contains(input)) return;
      const commit = () => live ? this.commitInPlay("num:" + label) : this.commit(true, "num:" + label);
      const v = editorNumber(input.value, get());
      if (Number.isFinite(v) && (!this.playtest || Math.abs(v) <= 100_000)) {
        const next = THREE.MathUtils.clamp(v, -100_000, 100_000);
        if (next !== get()) {
          set(next);
          if (commitChange) commit();
          else this.hooks.rebuild();
        } else if (commitChange && (scrub?.moved || finishingScrub)) {
          // The final scrub value may already be visible from its last
          // preview; it still needs its one transaction on release.
          commit();
        }
      }
      if (this.playtest && (!Number.isFinite(v) || Math.abs(v) > 100_000))
        this.showMessage("BAD VALUE", "Enter a number, ±percent, +=, -=, *= or /=");
      input.value = String(get());
    };
    input.addEventListener("change", () => { if (!scrub?.moved) apply(); });
    input.addEventListener("blur", () => { if (!scrub?.moved) apply(); });
    // SHIFT+ARROW = coarse ±10 steps (plain arrows keep the field's fine step)
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); input.blur(); return; }
      if (e.key === "Escape") {
        e.preventDefault(); e.stopPropagation();
        if (scrub?.moved) endScrub(true);
        else { input.value = String(get()); input.blur(); }
        return;
      }
      if ((this.playtest || e.shiftKey) && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        const typed = editorNumber(input.value, get());
        const cur = Number.isFinite(typed) ? typed : get();
        input.value = String(
          +(cur + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : step)).toFixed(4),
        );
        apply();
      }
    });
    // DRAG-SCRUB: press and drag up/down on the field to slide the value
    // (Blender/Figma style). Shift while scrubbing = coarse. A plain click
    // (no drag) still focuses the field for typing.
    let scrub: {
      y: number;
      val: number;
      moved: boolean;
      id: number;
      source: string;
    } | null =
      null;
    let lastScrub = 0;
    const cancelThisScrub = (): void => endScrub(true);
    input.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      if (scrub || this.cancelScrub || this.editPointerId != null) {
        e.preventDefault(); // a second contact must not move text focus either
        return;
      }
      scrub = {
        y: e.clientY,
        val: parseFloat(input.value) || 0,
        moved: false,
        id: e.pointerId,
        source: this.playtest ? "" : JSON.stringify(this.data),
      };
      this.cancelScrub = cancelThisScrub;
      try {
        // Capture before the drag threshold too: a click released outside
        // the field must not leave a scrub armed for the next hover.
        input.setPointerCapture(e.pointerId);
      } catch {
        /* capture optional */
      }
    });
    input.addEventListener("pointermove", (e) => {
      if (!scrub || e.pointerId !== scrub.id) return;
      const dy = scrub.y - e.clientY; // up = increase
      if (!scrub.moved) {
        if (Math.abs(dy) < 3) return; // small movement is still a click
        scrub.moved = true;
        input.style.cursor = "ns-resize";
        input.blur(); // no text caret while scrubbing
      }
      e.preventDefault();
      const per = e.shiftKey ? 2 : 0.25; // world units per pixel
      input.value = String(+(scrub.val + dy * per).toFixed(3));
      const now = performance.now();
      if (!this.playtest && now - lastScrub > 60) {
        lastScrub = now;
        apply(false);
      }
    });
    const endScrub = (cancel = false): void => {
      const ending = scrub;
      if (!ending) return;
      scrub = null;
      if (this.cancelScrub === cancelThisScrub) this.cancelScrub = null;
      try {
        input.releasePointerCapture(ending.id);
      } catch {
        /* capture optional */
      }
      input.style.cursor = "";
      if (ending.moved) {
        if (cancel && this.playtest) { input.value = String(get()); return; }
        if (cancel) {
          this.data = migrateCustomLevel(
            JSON.parse(ending.source) as CustomLevelData,
          );
          this.hooks.resetPreview();
          this.renderProps();
        } else apply(true, true); // finish after releasing the capture owner
      }
    };
    input.addEventListener("pointerup", (e) => { if (e.pointerId === scrub?.id) endScrub(false); });
    input.addEventListener("pointercancel", (e) => { if (e.pointerId === scrub?.id) endScrub(true); });
    input.addEventListener("lostpointercapture", (e) => { if (e.pointerId === scrub?.id) endScrub(true); });
    row.appendChild(lab);
    row.appendChild(input);
    return row;
  }

  // properties for the current selection, generated per component type
  private renderProps(): void {
    this.liveCrateY = undefined;
    this.buildProperties();
  }

  private crateKindControl(): void {
    const indices = [...this.sel];
    const c = this.data.components[this.selected];
    const multi = indices.length > 1;
    const mixed = multi && indices.some(i => (this.data.components[i].kind ?? "wood") !== (c.kind ?? "wood"));
    const sel = document.createElement("select");
    sel.className = "ed-select";
    sel.setAttribute("aria-label", "Crate kind");
    if (mixed) {
      const option = document.createElement("option");
      option.textContent = "Mixed crate kinds";
      option.value = "";
      option.disabled = option.selected = true;
      sel.appendChild(option);
    }
    const kinds = this.crateKinds(c, multi);
    sel.disabled = kinds.length === 1;
    for (const k of kinds) {
      const o = document.createElement("option");
      o.value = k;
      o.textContent =
        k === "metalbounce"
          ? "arrow (metal)"
          : k === "bouncy"
            ? "arrow (wood)"
            : k === "life"
              ? "extra life"
              : k === "multihit"
                ? "5-hit wood"
                : k === "bang" ? "Yellow ! switch" : k === "nitrobang" ? "Nitro ! switch" : k;
      if (!mixed && (c.kind ?? "wood") === k) o.selected = true;
      sel.appendChild(o);
    }
    sel.addEventListener("change", () => {
      if (multi || (this.playtest && (c.drift || switchKind(sel.value) ||
          this.playtest.crateBottom(indices[0], true) !== undefined))) {
        try {
          this.editCrates(indices, sel.value);
          this.saveInspection();
        } catch (error) {
          sel.value = mixed ? "" : c.kind ?? "wood";
          this.showMessage("CHANGE REJECTED", (error as Error).message);
        }
        return;
      }
      c.kind = sel.value as CustomComponent["kind"];
      if (c.kind !== "wood" && c.kind !== "nitro" && c.kind !== "tnt") delete c.drift;
      this.commit();
      this.renderProps();
    });
    this.propsEl.appendChild(sel);
  }

  /** Only offer replacements that fit every selected block. Selection order,
   * group ownership, top elevations and the component indices stay intact. */
  private conversionOptions(blocks: CustomComponent[]): DeckVariant[] {
    if (!blocks.length || !blocks.every(canConvertDeck)) return [];
    const sizes = blocks.map(c => c.s ?? this.defaultSizeFor(c)!);
    return deckVariants.filter(key => blocks.every((c, i) => fitsDeck(c, sizes[i], key)));
  }

  private convertBlocks(indices: number[], key: DeckVariant): void {
    const replacements = indices.map(i => {
      const c = this.data.components[i];
      const replacement = convertDeck(c, c.s ?? this.defaultSizeFor(c)!, key);
      if (!replacement) throw new Error("Incompatible platform conversion at #" + i);
      return replacement;
    });
    // Establish the entire batch before writing. Assign in route order so
    // each new timed step can follow the one immediately before it.
    indices.forEach((index, i) => {
      this.data.components[index] = this.takeNextTimedTurn(replacements[i]);
    });
  }

  private deckConversionControl(): void {
    const options = this.conversionOptions(this.sel.map(i => this.data.components[i]));
    if (!options.length) return;
    const row = this.pickRow("convert to", options.map(key => [key, platformPresets[key].label]), () => "", value => {
      const key = options.find(k => k === value);
      if (key) this.convertBlocks(this.sel, key);
    }, "Choose type…");
    row.title = "Keep the size, top height and yaw. Replace the behaviour and its settings in one undo step.";
    this.propsEl.appendChild(row);
  }

  private buildProperties(): void {
    this.timingDisplay = undefined;
    this.panel.dataset.selection = this.sel.join(",");
    this.panel.dataset.editorTarget = this.targetId;
    if (this.courseLabel) this.courseLabel.textContent = this.targetName + " · " + this.targetId;
    this.panel.dataset.editorChanged = (this.playtest ? this.pendingEdits : this.changedThisSession) ? "1" : "0";
    this.panel.dataset.editorComponentCount = String(this.data.components.length);
    this.propsEl.innerHTML = "";
    if (this.sel.length === 0 || !this.data.components[this.selected]) {
      this.propsEl.innerHTML =
        '<div class="ed-dim">click a component…<br>shift-click adds · shift-drag empty space = box select</div>';
      return;
    }
    // MULTI-selection: a group toolkit instead of per-type fields
    if (this.sel.length > 1) {
      const counts = new Map<string, number>();
      for (const i of this.sel) {
        const t = this.data.components[i].t;
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
      const parts = [...counts.entries()]
        .map(([t, n]) => (n > 1 ? `${t} ×${n}` : t))
        .join(" · ");
      const head = document.createElement("div");
      head.className = "ed-selhead";
      head.textContent = `${this.sel.length} selected`;
      this.propsEl.appendChild(head);
      const list = document.createElement("div");
      list.className = "ed-dim ed-sellist";
      list.textContent = parts;
      this.propsEl.appendChild(list);
      this.deckConversionControl();
      if (counts.get("crate") === this.sel.length && this.sel.every(i => this.playtest?.crateBottom(i) !== undefined))
        this.crateKindControl();
      const grid = document.createElement("div");
      grid.className = "ed-grid";
      const mkBtn = (label: string, fn: () => void, danger = false): void => {
        const b = document.createElement("button");
        b.className = danger ? "ed-btn ed-danger" : "ed-btn";
        b.textContent = label;
        b.addEventListener("click", () => {
          fn();
          b.blur();
        });
        grid.appendChild(b);
      };
      const all = this.sel.map(i => this.data.components[i]);
      const modes = sequenceOptions(all);
      for (const mode of modes) mkBtn(sequenceLabels[mode], () => {
        sequencePlatforms(all, mode);
        this.commit();
        this.renderProps();
      });
      if (modes.length) {
        const note = document.createElement("div");
        note.className = "ed-dim";
        note.textContent = modes.includes("syncTravel")
          ? "Use the first mover’s speed and phase. Sync travel matches its clock. Space phases spreads the selection evenly around one cycle. Each keeps its route and spin."
          : "Use the first selected clock. In sync shares its turn. Select up to 8 to take turns in selection order. Resets custom shares and slide times.";
        this.propsEl.appendChild(note);
      }
      mkBtn("copy ⌘C", () => this.copySelected());
      mkBtn("duplicate ⌘D", () => this.duplicateSelected());
      mkBtn("rotate ⟲ 90°", () => this.rotateSelection(90));
      mkBtn("rotate ⟳ 90°", () => this.rotateSelection(-90));
      mkBtn("group ⌘G", () => this.groupSelection());
      if (this.sel.some((i) => this.chainOf(i).length > 0)) {
        mkBtn("ungroup ⌘⇧G", () => this.ungroupSelection());
      }
      mkBtn("match height", () => {
        // align the group to the PRIMARY's y — the fast way to level a row
        const y = this.data.components[this.selected].p[1];
        for (const i of this.sel) {
          const c = this.data.components[i];
          setComponentPosition(c, [c.p[0], y, c.p[2]]);
        }
        this.commit();
      });
      mkBtn("delete", () => this.deleteSelected(), true);
      this.propsEl.appendChild(grid);
      const prim = this.data.components[this.selected];
      // POSITION is per-piece, NOT a shared value: the layout IS the
      // relationship between pieces. Editing x/y/z MOVES the whole selection
      // by the delta from the primary's coordinate — exactly like dragging —
      // so relative offsets are preserved. (Setting them all to one absolute
      // value would collapse the level; that's what "match height" is for, on
      // purpose.) Each axis carries its OWN grouping key so a spinner burst on
      // one axis doesn't coalesce with another.
      const posHdr = document.createElement("div");
      posHdr.className = "ed-dim";
      posHdr.textContent = `position — moves all ${this.sel.length} together:`;
      this.propsEl.appendChild(posHdr);
      const prow = (label: string, axis: 0 | 1 | 2): void =>
        void this.propsEl.appendChild(
          this.numRow(
            label,
            () => prim.p[axis],
            (v) => {
              const d = v - prim.p[axis];
              if (d) for (const cc of all) {
                const p: CustomComponent["p"] = [...cc.p]; p[axis] += d;
                setComponentPosition(cc, p);
              }
            },
          ),
        );
      prow("x", 0);
      prow("y", 1);
      prow("z", 2);
      // GROUP SIZE (Figma): the selection's overall bounding-box dimensions.
      // Typing one SCALES the whole selection about the box's low corner —
      // scalable pieces resize, fixed-size pieces (crates, pickups...) keep
      // their size but reposition proportionally. "proportional" links axes.
      const gb0 = this.selectionBounds();
      if (gb0) {
        const sizeHdr = document.createElement("div");
        sizeHdr.className = "ed-dim";
        sizeHdr.textContent = "group size — scales the whole selection:";
        this.propsEl.appendChild(sizeHdr);
        const propBtn = document.createElement("button");
        propBtn.className = "ed-btn";
        propBtn.textContent = `proportional: ${this.scaleProp ? "ON" : "OFF"}`;
        propBtn.addEventListener("click", () => {
          this.scaleProp = !this.scaleProp;
          this.renderProps();
        });
        this.propsEl.appendChild(propBtn);
        const gdim = (label: string, comp: 0 | 1 | 2): void => {
          const liveSize = (): number => {
            const b = this.selectionBounds();
            return b
              ? +b.getSize(new THREE.Vector3()).getComponent(comp).toFixed(2)
              : 0;
          };
          this.propsEl.appendChild(
            this.numRow(label, liveSize, (v) => {
              const b = this.selectionBounds();
              if (!b) return;
              const cur = b.getSize(new THREE.Vector3()).getComponent(comp);
              if (cur < 1e-3 || v <= 0) return;
              const f = v / cur;
              const anchor = b.min.clone();
              if (this.scaleProp) this.applyScaleNoCommit(f, f, f, anchor);
              else
                this.applyScaleNoCommit(
                  comp === 0 ? f : 1,
                  comp === 1 ? f : 1,
                  comp === 2 ? f : 1,
                  anchor,
                );
            }),
          );
        };
        gdim("group width", 0);
        gdim("group height", 1);
        gdim("group depth", 2);
      }
      // SHARED variables (Figma): a field that is genuinely one value across
      // the selection (size, spin) shows once and batch-writes to all.
      const shared = document.createElement("div");
      shared.className = "ed-dim";
      shared.textContent = `shared values (apply to all ${this.sel.length}):`;
      this.propsEl.appendChild(shared);
      const brow = (
        label: string,
        get: () => number,
        set: (cc: CustomComponent, v: number) => void,
        step = 0.5,
      ): void =>
        void this.propsEl.appendChild(
          this.numRow(label, get, (v) => all.forEach((cc) => set(cc, v)), step),
        );
      if (all.every((cc) => cc.s && cc.t !== "mesh")) {
        brow(
          "width",
          () => prim.s![0],
          (cc, v) => (cc.s![0] = Math.max(0.2, v)),
        );
        brow(
          "height",
          () => prim.s![1],
          (cc, v) => (cc.s![1] = Math.max(0.2, v)),
        );
        brow(
          "depth",
          () => prim.s![2],
          (cc, v) => (cc.s![2] = Math.max(0.2, v)),
        );
      }
      const yawable = new Set([
        "mesh",
        "thorn",
        "platform",
        "ramp",
        "wall",
        "wallpath",
        "pit",
        "crumble",
        "spinbridge",
        "mover",
        "phasepad",
        "conveyor",
        "slotstep",
        "rock",
        "pendulum",
        "ropeswing",
        "ladder",
        "ropeladder",
        "rigging",
        "enemy",
        "rail",
        "trickrail",
        "rope",
        "gate",
        "vertramp",
        "trampoline",
        "speedpad",
        "trickgate",
        "returnportal",
        "grindosaurus",
        "decor",
      ]);
      if (all.every((cc) => yawable.has(cc.t) && !cc.pts)) {
        brow(
          "yaw °",
          () => prim.yaw ?? 0,
          (cc, v) => this.setYaw(cc, v),
          15,
        );
      }
      if (all.every((cc) => cc.len !== undefined)) {
        brow(
          "length",
          () => prim.len!,
          (cc, v) => (cc.len = cc.t === "ladder" || cc.t === "ropeladder" || cc.t === "rigging"
            ? THREE.MathUtils.clamp(v, LADDER.min, LADDER.max) : Math.max(1, v)),
        );
      }
      if (all.every((cc) => cc.t === "rigging")) {
        brow("width", () => prim.w ?? RIGGING.width,
          (cc, v) => (cc.w = THREE.MathUtils.clamp(v, RIGGING.minWidth, RIGGING.maxWidth)), .1);
      }
      if (all.every(cc => cc.t === "enemy" && ENEMY_ROSTER[cc.foe ?? "grunt"].movement !== "post")) {
        const role = ENEMY_ROSTER[prim.foe ?? "grunt"];
        brow(
          "speed",
          () => prim.speed ?? role.speed,
          (cc, v) => (cc.speed = Math.max(0, v)),
        );
        brow(
          "range (m)",
          () => prim.range ?? role.range,
          (cc, v) => (cc.range = Math.max(0, v)),
        );
      }
      if (all.every((cc) => cc.t === "wallpath")) {
        brow(
          "thickness",
          () => prim.w ?? 1.2,
          (cc, v) => (cc.w = Math.max(0.1, v)),
        );
        brow(
          "height",
          () => prim.rise ?? 5,
          (cc, v) => (cc.rise = Math.max(0.2, v)),
        );
        brow(
          "collision height",
          () => prim.collisionHeight ?? prim.rise ?? 5,
          (cc, v) => (cc.collisionHeight = Math.max(0.2, v)),
        );
      }
      if (all.every((cc) => cc.t === "camnode")) {
        brow(
          "corner radius",
          () => prim.radius ?? 0,
          (cc, v) => (cc.radius = Math.max(0, v)),
        );
      }
      const colorable = new Set([
        "mesh",
        "platform",
        "ramp",
        "wall",
        "wallpath",
        "crumble",
        "spinbridge",
        "rock",
      ]);
      if (this.data.toonPark && all.every((cc) => cc.t === "mesh")) this.propsEl.appendChild(this.paintRow(all));
      if (all.every((cc) => colorable.has(cc.t) && !this.painted(cc))) {
        const row = document.createElement("div");
        row.className = "ed-row";
        const lab = document.createElement("label");
        lab.textContent = "color";
        const input = document.createElement("input");
        input.type = "color";
        input.value = prim.color ?? "#ffffff";
        input.addEventListener("change", () => {
          for (const cc of all) cc.color = input.value;
          this.commit();
        });
        row.appendChild(lab);
        row.appendChild(input);
        this.propsEl.appendChild(row);
        // batch texture: one pick re-surfaces the whole selection
        this.propsEl.appendChild(
          this.texRow(
            () => prim.tex,
            (v) => {
              for (const cc of all) cc.tex = v;
            },
          ),
        );
      }
      const hint = document.createElement("div");
      hint.className = "ed-dim";
      hint.textContent =
        'drag any selected piece to move the group · arrows nudge · a "!" crate grouped with outline crates becomes their switch';
      this.propsEl.appendChild(hint);
      return;
    }
    const c = this.data.components[this.selected];
    const head = document.createElement("div");
    head.className = "ed-selhead";
    const inGroup = this.chainOf(this.selected).length > 0;
    head.textContent = `#${this.selected} · ${this.playtest || elementType(c) ? pieceLabel(c) : c.t}${c.nm ? " · " + c.nm : ""}${inGroup ? " · in group" : ""}`;
    this.propsEl.appendChild(head);
    this.deckConversionControl();
    // Keep the common transform fields in their usual order and provide
    // direct access to the mechanism below them on short screens.
    const settings = (name: string) => {
      const heading = document.createElement("div");
      heading.className = "ed-sect ed-mechanism";
      heading.textContent = name.toUpperCase();
      this.propsEl.appendChild(heading);
      const jump = document.createElement("button");
      jump.className = "ed-jump";
      jump.textContent = name + " ↓";
      jump.setAttribute("aria-label", "Show " + name.toLowerCase() + " settings");
      jump.addEventListener("click", () => {
        heading.scrollIntoView({ block: "start" });
        jump.blur();
      });
      head.appendChild(jump);
    };
    const num = (
      label: string,
      get: () => number,
      set: (v: number) => void,
      step = 0.5,
      key?: string,
    ): void =>
      void this.propsEl.appendChild(this.numRow(label, get, set, step, key));
    const bounceRow = (): void => num("bounce m/s", () => trampolineBounce(c), (v) => {
      if (c.t === "mover" && v <= 0) {
        delete c.bounce;
        delete c.legacyBounce;
      } else {
        c.bounce = THREE.MathUtils.clamp(v, .1, 160);
        if (c.t === "trampoline") delete c.speed;
      }
    }, 0.1);
    num(
      "x",
      () => c.p[0],
      (v) => { const p: CustomComponent["p"] = [...c.p]; p[0] = v; setComponentPosition(c, p); },
    );
    num(
      "y",
      () => this.playtest?.crateBottom(this.selected, true) ?? c.p[1],
      (v) => {
        // Even the former seating hint can be a new, deliberate height.
        // PlaytestTargets removes the flag when normal seating already agrees.
        if (this.playtest && c.t === "crate") c.exactCrateY = true;
        setComponentPosition(c, [c.p[0], v, c.p[2]]);
      },
    );
    num(
      "z",
      () => c.p[2],
      (v) => { const p: CustomComponent["p"] = [...c.p]; p[2] = v; setComponentPosition(c, p); },
    );
    const sizeRow = (idx: number, label: string): void => {
      const defaults = this.defaultSizeFor(c) ?? [8, 1, 8];
      num(
        label,
        () => c.s?.[idx] ?? defaults[idx],
        (v) => {
          const pinned = selfPinned(c);
          const size = c.s ? [...c.s] : [...defaults];
          size[idx] = deckDimension(c, idx, v);
          c.s = size as [number, number, number];
          if (pinned) c.bridgeSpan = deckPins(c);
        },
      );
    };
    const boolRow = (
      labelText: string,
      checked: () => boolean,
      set: (value: boolean) => void,
      refresh = false,
    ): void => {
      const row = document.createElement("div");
      row.className = "ed-row";
      const label = document.createElement("label");
      label.textContent = labelText;
      const checkbox = document.createElement("input");
      label.htmlFor = checkbox.id = "ed-toggle-" + this.propsEl.children.length;
      checkbox.type = "checkbox";
      checkbox.checked = checked();
      checkbox.setAttribute("aria-label", labelText);
      checkbox.addEventListener("change", () => {
        set(checkbox.checked);
        this.commit();
        if (refresh) this.renderProps();
      });
      row.append(label, checkbox);
      this.propsEl.appendChild(row);
    };
    const reviewEnemy = () => {
      const row = document.createElement("div");
      row.className = "ed-row";
      const compare = document.createElement("a"), approach = document.createElement("a");
      for (const link of [compare, approach]) {
        link.style.color = "#8ce5e0";
        link.target = "_blank";
        link.rel = "noopener";
        row.appendChild(link);
      }
      compare.textContent = "Size vs Boneman →";
      compare.href = reviewPath(c, 'scale');
      approach.textContent = "Test approach →";
      approach.title = "Test these settings on a flat lane. The course and its cover stay in the editor.";
      this.propsEl.appendChild(row);
      const limits = document.createElement("div");
      limits.className = "ed-dim";
      limits.title = "Limits at the post on level ground. Speed, height, cover and footing can change the encounter.";
      this.propsEl.appendChild(limits);
      const sync = () => {
        approach.href = reviewPath(c, 'range');
        limits.textContent = reachText(c.t === 'grindosaurus' ? c.t : c.foe ?? 'grunt', c);
      };
      sync();
      approach.addEventListener('click', sync);
      return sync;
    };
    const { flags, axis } = platformControls(c);
    const elements = elementControls(c, this.data);
    const switchRow = (key: ElementFlag, label: string) => {
      const flag = elements.flags[key];
      if (flag) boolRow(label, () => flag.value, flag.set, true);
    };
    const choiceRow = (key: ElementChoice, label: string, names: Record<string, string>) => {
      const option = elements.choices[key];
      if (!option) return;
      this.propsEl.appendChild(this.pickRow(label, option.choices.map(v => [v, names[v]]),
        () => option.value, option.set, undefined,
        key === "foe" ? v => ENEMY_ROSTER[v as keyof typeof ENEMY_ROSTER].counter : undefined));
    };
    const help = (message: string) => {
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent = message;
      this.propsEl.appendChild(note);
    };
    const wiring = this.switchLinks(c);
    if (wiring) {
      const indices = wiring.targets ?? wiring.switches ?? [];
      const noun = wiring.targets ? c.kind === "nitrobang" ? "Nitro crate" : "target" : "switch";
      if (!indices.length) help("No linked " + noun + " yet.");
      else {
        const label = indices.length + " linked " + noun + (indices.length > 1 ? noun === "switch" ? "es" : "s" : "");
        if (indices.some(i => this.isLockedIdx(i))) help(label + " · includes locked pieces");
        else {
          const show = document.createElement("button");
          show.type = "button";
          show.className = "ed-btn";
          show.textContent = "Select " + label;
          show.addEventListener("click", () => this.setSelection([...indices, this.selected]));
          this.propsEl.appendChild(show);
        }
        if (c.t === "crate" && !c.outline && wiring.switches)
          help("The group automatically outlines this crate until a switch is hit.");
      }
    }
    const triggerRows = () => {
      choiceRow("trigger", "trigger", { always: "Always lit", runner: "Rider enters", boulder: "Boulder enters",
        beat: "Repeat on timer", checkpoint: "Active checkpoint", blast: "Explosion" });
      const cue = c.cue;
      if (!cue) return;
      choiceRow("visit", "on retry", { every: "Every try", first: "First try only", again: "After first try" });
      switchRow("cold", "start unlit");
      switchRow("hiddenUntilTriggered", "hide until triggered");
      switchRow("stayInZone", "require rider at strike");
      num("delay (s)", () => cue.delay ?? 0, v => {
        cue.delay = THREE.MathUtils.clamp(v,c.bolt?.still ? .05 : 0,30);
        if (cue.shake !== undefined) cue.shake = Math.min(cue.shake, cue.delay);
      }, .05);
      if (!cue.zone) {
        help("An impact on this piece starts the delay.");
        return;
      }
      for (const [i, key] of ["x","y","z","width","height","depth","yaw °"].entries())
        num("trigger " + key, () => cue.zone![i] ?? 0, v => cue.zone![i] = THREE.MathUtils.clamp(v, i >= 3 && i < 6 ? 1 : -10000, 10000), i === 6 ? 15 : .5);
      help("The trigger box uses world coordinates and moves with this piece. The delay starts on entry.");
    };
    const togglePlatform = (key: PlatformFlag, label: string): void => {
      const toggle = flags[key];
      if (toggle) boolRow(label, () => toggle.value, toggle.set, true);
    };
    const travelAxis = (): void => {
      if (!axis) return;
      const names = c.t !== "conveyor" ? { x: "X · across", y: "Y · lift", z: "Z · depth" } : { x: "X", y: "Y", z: "Z" };
      this.propsEl.appendChild(this.pickRow("travel axis",
        axis.choices.map(key => [key, names[key]]), () => axis.value, axis.set));
    };
    const wallVisibility = (): void => {
      togglePlatform("invisible", "invisible in play");
      togglePlatform("fullWallContact", "full wall contact");
      if (flags.fullWallContact) help("Use full contact behind scenery to allow wall plants and stop a rider falling off a rail.");
    };
    const boundaryRow = (): void => togglePlatform("containment", "no wallrides");
    const colorRow = (): void => {
      const row = document.createElement("div");
      row.className = "ed-row";
      const lab = document.createElement("label");
      lab.textContent = "color";
      const input = document.createElement("input");
      input.type = "color";
      input.value = c.color ?? "#ffffff";
      input.addEventListener("change", () => {
        c.color = input.value;
        this.commit();
      });
      row.appendChild(lab);
      row.appendChild(input);
      this.propsEl.appendChild(row);
      // TEXTURE: every paintable surface picks from the shared kind list —
      // the tint above colors the texture, so the two knobs compose
      if (!c.tide && c.materialStyle !== "unity-sand" && c.materialStyle !== 'lime-water') this.propsEl.appendChild(
        this.texRow(
          () => c.tex,
          (v) => (c.tex = v),
          isNightworksSurface(c.dkind) && ["platform", "mover", "phasepad"].includes(c.t),
        ),
      );
    };
    // (the board rides a painted part by its park's own rules, and its paint is its whole look: rows it has no use for stay away)
    const painted = this.painted(c);
    if (c.t === "mesh") {
      if (!c.cue && isDeckBlock(c)) {
        sizeRow(0, "width"); sizeRow(1, "height"); sizeRow(2, "depth");
        num("yaw °", () => c.yaw ?? 0, v => this.setYaw(c, v), 15);
      }
      if (c.cue) {
        const cue = c.cue;
        settings("Triggered motion");
        if (deckAction(c)) {
          choiceRow("deckAction", "action", { arrive: "Arrive", withdraw: "Withdraw", temporary: "Arrive then leave", burst: "Break away" });
          sizeRow(0, "width"); sizeRow(1, "height"); sizeRow(2, "depth");
          num("yaw °", () => c.yaw ?? 0, v => this.setYaw(c,v), 15);
          help("XYZ marks the solid position. The deck catches landings after it settles. Contact stops as it leaves.");
        }
        triggerRows();
        num("shake seconds", () => cue.shake ?? 0, v => cue.shake = THREE.MathUtils.clamp(v,0,cue.delay ?? 0), .05);
        const curves = { fall: "Accelerate", launch: "Slow to a stop", slide: "Ease both ends", linear: "Constant speed" };
        if (cue.from || cue.to) {
          choiceRow("ease", "motion", curves);
          num("move seconds", () => cue.seconds ?? 1.2, v => cue.seconds = THREE.MathUtils.clamp(v,.05,30), .05);
          help("From and to are world offsets in metres from the solid position.");
        }
        for (const end of ["from","to"] as const) {
          const pose = cue[end];
          if (!pose) continue;
          for (const [i,key] of ["x","y","z"].entries())
            num(end + " " + key, () => pose.move?.[i] ?? 0, v => {
              (pose.move ??= [0,0,0])[i] = THREE.MathUtils.clamp(v,-400,400);
            }, .5);
          if (pose.turn !== undefined)
            num(end + " turn °", () => pose.turn!, v => pose.turn = THREE.MathUtils.clamp(v,-3600,3600), 15);
        }
        switchRow("timedExit", "leave after a delay");
        if (cue.lasts !== undefined)
          num("solid seconds", () => cue.lasts!, v => cue.lasts = THREE.MathUtils.clamp(v,0,60), .1);
        if (cue.from && cue.to) {
          choiceRow("leaves", "departure", curves);
          num("leave seconds", () => cue.back ?? cue.seconds ?? 1.2, v => cue.back = THREE.MathUtils.clamp(v,.05,30), .05);
        }
        if (cue.burst !== undefined)
          num("burst speed", () => cue.burst!, v => cue.burst = THREE.MathUtils.clamp(v,0,60), .5);
        switchRow("gone", "hide after departure");
      }
      if (c.loopRadius !== undefined) {
        settings("Loop");
        choiceRow("loopKind", "loop profile", { vertical: "Vertical", side: "Side-scrolling", wall: "Banked wall" });
        num("loop radius", () => c.loopRadius!, value => { c.loopRadius = value; rebuildLoop(c); });
        num("loop width", () => c.w!, value => { c.w = value; rebuildLoop(c); });
        num("loop exit offset", () => c.loopOffset!, value => { c.loopOffset = value; rebuildLoop(c); });
        help(c.loopSide ? "Yaw −90 enters east, 90 enters west. Keep the two lanes farther apart than the width. Add a side-on travel zone." :
          c.loopKind === "wall" ? "The exit offset is vertical. A negative value drops the exit below the entry." :
          "The exit is offset across the track. A speed pad can launch the board into the loop.");
        num("yaw °", () => c.yaw ?? 0, value => this.setYaw(c, value), c.loopSide ? 180 : 15);
      }
      const rectangle = sheetSize(c);
      if (rectangle) {
        const panel = !!c.breakable;
        settings(panel ? "Breakable obstacle" : c.burns ? "Lava" : c.solid === false ? "Water" : "Landing");
        const other = panel ? 1 : 2;
        num("width", () => rectangle[0] * (c.s?.[0] ?? 1), v => resizeSheet(c, 0, v, rectangle[0]));
        num(panel ? "height" : "length", () => rectangle[other] * (c.s?.[other] ?? 1),
          v => resizeSheet(c, other, v, rectangle[other]));
        num("yaw °", () => c.yaw ?? 0, value => this.setYaw(c, value), 15);
        const key = elementType(c);
        if (key) help(elementPresets[key].hint);
      }
      choiceRow("breakable", "shatters as", { glass: "Glass", sign: "Wooden sign" });
    }
    if (elements.choices.surface) {
      choiceRow("surface", "floor type", { normal: "Normal", sticky: "Sticky goo", slow: "Slow ground", ice: "Ice" });
      if (c.groundSpeedLimit !== undefined) {
        num("soft ground pace (m/s)", () => c.groundSpeedLimit!, value => {
          c.groundSpeedLimit = THREE.MathUtils.clamp(value, .25, 12);
        }, .1);
        help(c.tex === "goo" ? "Goo holds walkers, crawlers and boards to this pace. Change floor type to remove it." :
          "Ground speed is capped. Choose Sticky goo for a sticking walk and trails.");
      }
    }
    if (elements.flags.slippery) {
      if (!elements.choices.surface || c.slip) switchRow("slippery", "slippery surface");
      if (c.slip) {
        switchRow("customIceGrip", "custom ice grip");
        if (c.iceGrip !== undefined)
          num("ice grip", () => c.iceGrip!, value => { c.iceGrip = THREE.MathUtils.clamp(value, .02, 1); }, .02);
        switchRow("gravitySlide", "slide downhill");
        if (c.slipGravity !== undefined)
          num("slip gravity", () => c.slipGravity!, value => { c.slipGravity = THREE.MathUtils.clamp(value, 0, 2); }, .1);
      }
    }
    switchRow("ledgeGrab", "allow ledge grabs");
    switchRow("feetOnly", "climb ledge on foot only");
    switchRow("stepBlock", "extend step sides");
    if (c.stepDepth !== undefined) {
      num("foundation (m)", () => c.stepDepth!, value => { c.stepDepth = Math.max(0, value); }, .1, "stepDepth");
      help("The foundation blocks movement below the visible step. Use 0 for a flush base. Keep yaw in 90° steps.");
    }
    switchRow("crawlUnder", "check crawl clearance");
    switchRow("suspended", "suspend between ends");
    if (selfPinned(c)) help(elementPresets.suspensionBridge.hint);
    if (c.crawlUnder) help("The underside blocks anyone too tall to pass. Leave 1.7 m below for crawling, 1.9 m for sliding. Keep yaw in 90° steps.");
    switchRow("gravityTrack", "retain gravity speed");
    switchRow("skateCamera", "skate surface camera");
    switchRow("lethal", "lethal surface");
    switchRow("outOfBounds", "return to safe ground");
    switchRow("fixedReturn", "choose the return spot");
    if (c.outOfBounds && c.to) {
      for (const [axis, name] of ["x", "y", "z"].entries())
        num(`return ${name}`, () => c.to![axis], value => { c.to![axis] = value; }, 0.5);
      num("return yaw °", () => c.exitYaw ?? 0, value => (c.exitYaw = value), 15);
    }
    if(c.t==='mesh'&&c.solid===false&&['water','jungle-stream'].includes(c.materialStyle??'')){
      choiceRow("waterUse", "water contact", { swim: "Swim", deadly: "Deadly", scenery: "Scenery only" });
      choiceRow("waterMotion", "water cycle", { still: "Still", low: "Tide · low", crest: "Tide · high", drain: "Tide · draining" });
      if(c.swimDepth!==undefined)num('water depth',()=>c.swimDepth!,value=>{c.swimDepth=Math.min(100,Math.max(2,value));},.25);
      const t = c.tide;
      if (t) {
        help("Tide " + t.id + " · XYZ marks low water. Rise and fall use the same duration. Current is measured on world X and Z.");
        const feeds = t.channels;
        num("tide rise m", () => t.rise, v => {
          const cap = feeds ? Math.min(20, ...feeds.falls.map(f => f[2] - .01)) : 20;
          t.rise = THREE.MathUtils.clamp(v, feeds ? t.spill! + .01 : .01, cap);
        }, .1);
        if (t.spill !== undefined)
          num("spillway above low m", () => t.spill!, v => t.spill = THREE.MathUtils.clamp(v, 0, feeds ? t.rise - .01 : 20), .05);
        num("wake range m", () => t.wake, v => t.wake = THREE.MathUtils.clamp(v, 0, 200));
        for (const key of ["low", "travel", "high"] as const)
          num(key === "travel" ? "rise / fall s" : key + " hold s", () => t[key],
            v => t[key] = THREE.MathUtils.clamp(v, .5, 120), .05);
        for (const i of [0, 1] as const)
          num("flow " + "xz"[i] + " m/s", () => t.current[i], v => {
            if (feeds && !v && !t.current[1 - i]) return;
            const max = Math.sqrt(Math.max(0, 36 - t.current[1 - i] ** 2));
            t.current[i] = THREE.MathUtils.clamp(v, -max, max);
          }, .1);
        if (feeds) {
          feeds.waves.forEach((_, i) => num(`flow to stop ${(i+1) % feeds.waves.length + 1} ±`,
            () => feeds.waves[i], v => {
              if (v) feeds.waves[i] = THREE.MathUtils.clamp(v, -1, 1);
            }, .05));
          feeds.falls.forEach((lip, i) => {
            const label = i ? "reverse fall " : "forward fall ";
            for (const [j, field] of ["Δx", "Δz", "height", "width", "throw"].entries()) {
              num(label + field, () => lip[j], v => {
                const min = [-500, -500, t.rise + .01, .25, .01][j];
                lip[j] = THREE.MathUtils.clamp(v, min, [500, 500, 500, 40, 60][j]);
              }, .1);
            }
          });
          const notch = feeds.outlet;
          for (const [i, field] of ["Δx", "Δz", "normal x", "normal z"].entries())
            num("outlet " + field, () => notch[i], v => {
              if (i >= 2 && Math.hypot(v, notch[5-i]) < .5) return;
              notch[i] = THREE.MathUtils.clamp(v, -500, 500);
            }, .1);
        }
      }
    }
    // Figma-style node editing: with a shape in resize mode, grabbing a node
    // selects it and its CORNER RADIUS is editable here. Rounds the visual,
    // the collision, the kill footprint, and the grind line alike.
    const nodeRows = (): void => {
      const points = (): NonNullable<CustomComponent["pts"]> => c.pts ?? this.defaultPointsFor(c) ?? [];
      if (!points().length) return;
      const picked = [...this.selVtxs].filter(
        (i) => i >= 0 && i < points().length,
      );
      if (this.resizeIdx === this.selected && picked.length > 0) {
        // one field batch-edits every selected node (Figma). Values shown are
        // WORLD coordinates; writing x/z to a multi-selection aligns the
        // nodes onto that line. Rails also expose per-node height — grind
        // lines climb and dive; polygons stay planar (collision needs it).
        const tag =
          picked.length > 1
            ? `${picked.length} nodes`
            : c.t === "worldmap" ? CAMPAIGN_MAP_HUBS[picked[0]]?.name ?? `hub ${picked[0] + 1}`
              : `node ${picked[0] + 1}`;
        const mutate = (
          vi: number,
          mut: (nt: [number, number, number, number, number]) => void,
        ): void => {
          c.pts ??= points();
          const nt = [...c.pts[vi]] as [number, number, number, number, number];
          if (nt[2] === undefined) nt[2] = 0; // radius slot (0 = square corner)
          mut(nt);
          c.pts![vi] = nt;
        };
        const setWorldAxis = (vi: number, axis: "x" | "y" | "z", value: number): void => {
          const world = nodeWorldPosition(c, points()[vi]);
          world[axis] = value;
          if (c.t === "stone") {
            c.pts![vi] = world.toArray();
            if (vi === 0) c.p = world.toArray();
            return;
          }
          const local = nodeLocalOffset(c, world);
          mutate(vi, (nt) => {
            if (axis === "y") nt[3] = local.y;
            else { nt[0] = local.x; nt[1] = local.z; }
          });
        };
        num(
          `${tag} · x`,
          () => nodeWorldPosition(c, points()[picked[0]]).x,
          (v) => {
            for (const vi of picked) setWorldAxis(vi, "x", v);
          },
        );
        if (
          c.t === "stone" ||
          c.t === "rail" ||
          c.t === "trickrail" ||
          c.t === "terrain" ||
          c.t === "vertramp" ||
          c.t === "worldmap" ||
          c.t === "woodpath" ||
          c.t === "wallpath"
        ) {
          num(
            `${tag} · y`,
            () => nodeWorldPosition(c, points()[picked[0]]).y,
            (v) => {
              for (const vi of picked) setWorldAxis(vi, "y", v);
            },
          );
        }
        num(
          `${tag} · z`,
          () => nodeWorldPosition(c, points()[picked[0]]).z,
          (v) => {
            for (const vi of picked) setWorldAxis(vi, "z", v);
          },
        );
        if (c.t !== "stone" && c.t !== "woodpath" && c.t !== "terrain" && c.t !== "worldmap" && !c.wallHeights)
          num(
            `${tag} · radius`,
            () => points()[picked[0]][2] ?? 0,
            (v) => {
              for (const vi of picked)
                mutate(vi, (nt) => (nt[2] = Math.max(0, v)));
            },
          );
        if (c.t === "woodpath" || c.t === "vertramp") {
          num(
            `${tag} · bank °`,
            () => points()[picked[0]][4] ?? 0,
            (v) => {
              for (const vi of picked) mutate(vi, (nt) => (nt[4] = v));
            },
            1,
          );
        }
        if (c.t === "woodpath") {
          num(
            `${tag} · width`,
            () => c.widths?.[picked[0]] ?? c.w ?? 6,
            (v) => {
              if (!c.widths) c.widths = points().map(() => c.w ?? 6);
              for (const vi of picked) c.widths[vi] = Math.max(0.8, v);
            },
            0.25,
          );
        }
      } else {
        const tip = document.createElement("div");
        tip.className = "ed-dim";
        tip.textContent =
          c.t === "woodpath"
            ? "double-click, then grab a knot (shift adds · drag empty space = box-select): edit its position, height, bank, and width here"
            : c.t === "wallpath"
              ? "double-click, then grab a wall knot: edit its position, base height, and corner radius here"
            : c.t === "terrain"
              ? "double-click, then grab a centreline node: edit its position and height here"
              : c.t === "vertramp"
                ? "double-click, then grab a spine node: edit its position, height, corner radius, and bank here"
            : "double-click, then grab a node (shift adds · drag empty space = box-select nodes): edit its position + corner radius here";
        this.propsEl.appendChild(tip);
      }
      if (c.t === "worldmap" || c.wallHeights) return; // fixed campaign order or two endpoints
      const insert = document.createElement("button");
      insert.className = "ed-btn";
      insert.textContent = "+ insert node";
      insert.addEventListener("click", () => {
        const points = c.pts ??= this.defaultPointsFor(c)!;
        const index = picked.length ? Math.max(...picked) : points.length - 1;
        const a = points[index];
        const closed = c.closed || ["platform", "wall", "pit"].includes(c.t);
        const next = index + 1 < points.length ? index + 1 : closed ? 0 : -1;
        const b = next >= 0 ? points[next] : points[Math.max(0, index - 1)];
        const point = Array.from({ length: Math.max(a.length, b.length) }, (_, axis) =>
          next >= 0 ? ((a[axis] ?? 0) + (b[axis] ?? 0)) / 2
            : (c.t === "stone" || axis === 0 || axis === 1 || axis === 3)
              ? 2 * (a[axis] ?? 0) - (b[axis] ?? 0) : a[axis] ?? 0,
        ) as typeof a;
        if (c.widths) c.widths.splice(index + 1, 0,
          next >= 0 ? ((c.widths[index] ?? c.w ?? 6) + (c.widths[next] ?? c.w ?? 6)) / 2
            : c.widths[index] ?? c.w ?? 6);
        points.splice(index + 1, 0, point);
        this.resizeIdx = this.selected;
        this.selVtxs = new Set([index + 1]);
        this.commit();
        this.renderProps();
      });
      this.propsEl.appendChild(insert);
      if (this.resizeIdx === this.selected && picked.length) {
        const remove = document.createElement("button");
        remove.className = "ed-btn";
        remove.textContent = "delete selected nodes";
        remove.addEventListener("click", () => this.deleteSelectedNodes());
        this.propsEl.appendChild(remove);
      }
    };
    switchRow("cameraCutaway", "hide in side view");
    if (c.t === "platform" || c.t === "pit" || c.t === "ramp") wallVisibility();
    switchRow("edgeGrinding", "grindable edges");
    if (!c.pts && !defaultPathPoints(c) && drawPath(c)) {
      const outline = ["platform", "wall", "pit"].includes(c.t);
      const edit = document.createElement("button");
      edit.className = "ed-btn";
      edit.textContent = outline ? "edit outline nodes" : "edit path nodes";
      edit.title = outline ? "Turn the four corners into editable points" :
        "Keep both ends in place and add knots to bend the route";
      edit.addEventListener("click", () => {
        const draft = drawPath(c);
        if (draft && !this.isLockedIdx(this.selected)) this.commitPath(draft, true);
      });
      this.propsEl.appendChild(edit);
    }
    if (c.t === "wall" || c.t === "wallpath") {
      settings("Collision");
      togglePlatform("walkableTop", "walkable top");
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent = c.invisible || c.solid === false ?
        "Invisible and scenery walls have no landing surface." :
        "A walkable top supports landings at the visible height. Collision height controls the sides.";
      this.propsEl.appendChild(note);
    }
    if (c.t === "platform" && c.pts) {
      boolRow("island shore profile", () => c.shoreProfile === true, value => {
        if (value) c.shoreProfile = true;
        else delete c.shoreProfile;
      });
      num("shore waterline y", () => c.shoreSeaLevel ?? c.p[1] - 1.41, v => { c.shoreSeaLevel = v; }, 0.1);
      num("shore variation phase", () => c.shorePhase ?? 0, v => { c.shorePhase = v; }, 0.1);
    }
    if (EMISSIVE_COMPONENT_TYPES.includes(c.t) && !(c.t === "wall" && c.invisible) && !painted) {
      const emissionRow = document.createElement("label"); emissionRow.className = "ed-row";
      const emissionLabel = document.createElement("span"); emissionLabel.textContent = "surface glow";
      const emission = document.createElement("input"); emission.type = "color"; emission.value = c.emissive ?? "#000000";
      emission.setAttribute("aria-label", "emissive color");
      emission.addEventListener("change", () => { c.emissive = emission.value; this.commit(); });
      emissionRow.append(emissionLabel, emission); this.propsEl.appendChild(emissionRow);
    }
    if (c.t === "colouredgem") {
      choiceRow("gemColour", "gem colour", Object.fromEntries(Object.entries(COLOURED_GEMS).map(([key,v]) => [key,v.label])));
      help(elementPresets.colouredgem.hint);
    }
    if (c.t === "thorn") {
      help(elementPresets.thorn.hint);
      sizeRow(0, "width"); sizeRow(1, "height"); sizeRow(2, "depth");
      num("yaw °", () => c.yaw ?? 0, value => { c.yaw = value; }, 15);
      const color = document.createElement("input"); color.type = "color";
      color.value = c.color ?? THORN_DEFAULT_COLOR; color.setAttribute("aria-label", "thorn color");
      color.addEventListener("change", () => { c.color = color.value; this.commit(); });
      const colorLabel = document.createElement("label"); colorLabel.className = "ed-row";
      const colorText = document.createElement("span"); colorText.textContent = "glow color";
      colorLabel.append(colorText, color); this.propsEl.appendChild(colorLabel);
      const seedRow = document.createElement("label"); seedRow.className = "ed-row";
      const seedLabel = document.createElement("span"); seedLabel.textContent = "variation seed";
      const seed = document.createElement("input"); seed.type = "text"; seed.inputMode = "numeric";
      seed.placeholder = "original"; seed.value = c.seed === undefined ? "" : String(c.seed);
      seed.setAttribute("aria-label", "thorn variation seed");
      const applySeed = (): void => {
        const text = seed.value.trim(), value = Number(text);
        if (text === (c.seed === undefined ? "" : String(c.seed))) return;
        if (!text) delete c.seed;
        else if (Number.isInteger(value) && Math.abs(value) <= 100_000) c.seed = value;
        else { this.showMessage("BAD SEED", "use an integer from -100000 to 100000, or clear for the original variation"); seed.value = c.seed === undefined ? "" : String(c.seed); return; }
        this.commit(); seed.value = c.seed === undefined ? "" : String(c.seed);
      };
      seed.addEventListener("change", applySeed);
      seed.addEventListener("blur", applySeed);
      seed.addEventListener("keydown", event => {
        if (event.key === "Enter") { event.preventDefault(); seed.blur(); }
        if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); seed.value = c.seed === undefined ? "" : String(c.seed); seed.blur(); }
      });
      seedRow.append(seedLabel, seed); this.propsEl.appendChild(seedRow);
      const note = document.createElement("div"); note.className = "ed-dim";
      note.textContent = "Visual warning only. Select its pit too when moving or rotating the complete hazard.";
      this.propsEl.appendChild(note);
    } else if (c.t === "mesh") {
      if (this.data.toonPark) this.propsEl.appendChild(this.paintRow([c]));
      if (c.loopRadius !== undefined && elements.flags.solidCollision)
        help("An outline or scenery conversion keeps the mesh and removes the automatic loop ride. Undo restores the ride.");
      if (!painted && !c.tide && !c.breakable && !c.cue)
        this.propsEl.appendChild(this.pickRow("material style", [["unity-sand", "Unity shoreline sand"], ["water", "Still water"], ["jungle-stream", "Clear jungle stream"], ["lime-water", "Toxic green water"], ["crown-quartz", "Faceted quartz"]],
        () => c.materialStyle ?? "", value => {
          if (value === "unity-sand") { c.materialStyle = value; c.tex = "sand"; delete c.swimDepth; }
          else if (value === "crown-quartz") {c.materialStyle=value;c.tex="solid";delete c.swimDepth;}
          else if (value === "water" || value === "jungle-stream" || value === 'lime-water') {
            c.materialStyle = value; c.tex = "solid";
            if (value === 'lime-water') c.scenerySolid = false;
            makeMeshScenery(c);
          }
          else {delete c.materialStyle;delete c.swimDepth;}
        }, "Surface texture"));
      switchRow("solidCollision", "solid collision");
      switchRow("solidSides", "solid vertical sides");
      switchRow("sweptLanding", "catch fast landings");
      switchRow("ridgeGrinding", "grind convex ridges");
      switchRow("outline", "starts as !-switch outline");
      if (c.outline) help("Hit a yellow ! switch to make this platform solid. Group it with its switch to control it separately.");
      switchRow("fog", "material fog");
      switchRow("castShadow", "cast sun shadow");
      if (!painted) num("opacity", () => c.opacity ?? (String(c.materialStyle) === "jungle-stream" ? 0.48 : 1), value => { c.opacity = Math.max(0, Math.min(1, value)); }, .05);
      const count = Math.floor((c.vertices?.length ?? 0) / 3);
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent = c.tide
        ? "A tidal pool needs a flat waterline. Keep the water surface clear of other floors."
        : c.loopRadius !== undefined
        ? "The circular loop profile owns its mesh and ride contact. Edit its dimensions together here."
        : `${count} vertices · ${Math.floor((c.indices?.length ?? count) / 3)} triangles · scale factors keep the exact authored surface`;
      this.propsEl.appendChild(note);
      if (c.copies) { // (parkKit/copies.ts: one part that stands in many places)
        const places = c.copies.length, where = document.createElement("div"), apart = document.createElement("button");
        where.className = "ed-dim"; where.textContent = `stands in ${places} more place${places === 1 ? "" : "s"} · they move, turn and change with this one`;
        apart.className = "ed-btn"; apart.textContent = "make every place a part of its own";
        apart.addEventListener("click", () => {
          const at = this.data.components.indexOf(c), all = standing(c).map(deepClone);
          this.data.components.splice(at, 1, ...all);
          this.setSelection(all.map((_, i) => at + i)); this.commit(); this.renderProps();
        });
        // (what gives way or moves is one thing in each place: its parts and rails would have to be taken apart together)
        this.propsEl.append(where, ...(c.wreck ? [] : [apart]));
      }
      if (c.loopRadius === undefined && !sheetSize(c) && !deckAction(c) && (c.cue || !isDeckBlock(c))) {
        for (const [axis, label] of [[0, "scale x"], [1, "scale y"], [2, "scale z"]] as const)
          num(label, () => c.s?.[axis] ?? 1, value => {
            const scale: [number, number, number] = [...(c.s ?? [1, 1, 1])];
            scale[axis] = Math.max(0.001, value); c.s = scale;
          }, 0.1);
        num("yaw °", () => c.yaw ?? 0, value => this.setYaw(c, value), 15);
      }
      switchRow("beachSand", "beach sand friction");
      switchRow("doubleSided", "double-sided surface");
      wallVisibility();
      if (!painted) colorRow();
      if (count > 0 && c.loopRadius === undefined && !c.tide) {
        this.meshVertexIndex = Math.min(count - 1, Math.max(0, this.meshVertexIndex || 0));
        const row = document.createElement("div"); row.className = "ed-row";
        const label = document.createElement("label"); label.textContent = `vertex (1–${count})`;
        const selector = document.createElement("input");
        selector.type = "number"; selector.min = "1"; selector.max = String(count); selector.step = "1";
        selector.value = String(this.meshVertexIndex + 1);
        selector.setAttribute("aria-label", "mesh vertex index");
        const selectVertex = (): void => {
          const value = Number(selector.value);
          if (!Number.isFinite(value)) return;
          const index = Math.min(count - 1, Math.max(0, Math.round(value) - 1));
          if (index !== this.meshVertexIndex) { this.meshVertexIndex = index; this.renderProps(); }
          else selector.value = String(index + 1);
        };
        selector.addEventListener("change", selectVertex);
        selector.addEventListener("blur", selectVertex);
        row.append(label, selector); this.propsEl.appendChild(row);
        for (const axis of ["x", "y", "z"] as const)
          num(`vertex world ${axis}`, () => this.meshVertexWorldPosition(c, this.meshVertexIndex)[axis], value => {
            const world = this.meshVertexWorldPosition(c, this.meshVertexIndex);
            world[axis] = value;
            this.setMeshVertexWorldPosition(c, this.meshVertexIndex, world);
          }, 0.1);
      }
    } else if (c.t === "tumblezone") {
      switchRow("checkpointTrip", "one-way board trip");
      sizeRow(0, "width"); sizeRow(1, "height");
      if (c.checkpointTrip) {
        num("yaw °", () => c.yaw ?? 0, v => { c.yaw = v; }, 15);
        help(elementPresets.boardTrip.hint + " Yaw 0 faces −Z. Yaw −90 faces east.");
      } else {
        sizeRow(2, "depth");
        help("The invisible ragdoll zone affects the full volume shown in work views.");
      }
    } else if (c.t === "coastwall") {
      nodeRows();
      num("thickness", () => c.w ?? 0.5, v => { c.w = Math.max(0.1, v); }, 0.1);
      num("height", () => c.rise ?? 12, v => { c.rise = Math.max(0.2, v); }, 0.5);
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent = "invisible coast safety barrier — move its nodes to steer the exact collision path";
      this.propsEl.appendChild(note);
    } else if (c.t === "wallpath") {
      if (c.pts && c.pts.length >= 2) {
        const note = document.createElement("div");
        note.className = "ed-dim";
        note.textContent = `bendy wall · ${c.pts.length} nodes — double-click to edit its route`;
        this.propsEl.appendChild(note);
        nodeRows();
      }
      num("thickness", () => c.w ?? 1.2, (v) => (c.w = Math.max(0.1, v)), 0.1);
      if (!c.pts)
        num("length", () => c.len ?? 30, (v) => (c.len = Math.max(1, v)), 1);
      switchRow("slopedTop", "independent end heights");
      if (c.wallHeights && c.pts) {
        for (const [i, label] of ["start height", "end height"].entries()) {
          num(label, () => c.wallHeights![i], v => {
            c.wallHeights![i] = Math.max(0, v);
            c.rise = Math.max(...c.wallHeights!);
          }, .25);
        }
        const [a, b] = c.pts;
        const length = () => Math.hypot(b[0] - a[0], b[1] - a[1]);
        const angle = () => Math.atan2(a[0] - b[0], a[1] - b[1]);
        const align = (distance: number, yaw: number) => {
          b[0] = a[0] - distance * Math.sin(yaw);
          b[1] = a[1] - distance * Math.cos(yaw);
        };
        num("length", length, v => align(Math.max(.1, v), angle()), .25);
        num("yaw °", () => THREE.MathUtils.radToDeg(angle()), v => align(length(), THREE.MathUtils.degToRad(v)), 15);
        help("The cap and side collision follow both heights. Set one height to zero for a wedge. Turn off independent heights to add corners.");
      } else {
        num("height", () => c.rise ?? 5, (v) => (c.rise = Math.max(0.2, v)), 0.25);
        num("collision height", () => c.collisionHeight ?? c.rise ?? 5,
          v => c.collisionHeight = Math.max(0.2, v), 0.25);
      }
      togglePlatform("solid", "solid collision");
      togglePlatform("containment", "contain player");
      togglePlatform("glide", "leads riders");
      wallVisibility();
      const toggle = (text: () => string, action: () => void): void => {
        const button = document.createElement("button");
        button.className = "ed-btn";
        button.textContent = text();
        button.addEventListener("click", () => {
          action();
          this.commit();
          this.renderProps();
        });
        this.propsEl.appendChild(button);
      };
      if (!c.wallHeights) toggle(
        () => `bends: ${c.curve === "spline" ? "smooth spline" : "filleted corners"}`,
        () => (c.curve = c.curve === "spline" ? "corner" : "spline"),
      );
      if (!c.wallHeights) toggle(
        () => `path: ${c.closed ? "closed loop" : "open"}`,
        () => {
          const path = c.pts;
          if (!c.closed && (!path || path.length < 3)) {
            this.showMessage("NEED 3+ KNOTS", "add a knot before closing the wall");
            return;
          }
          c.closed = !c.closed;
        },
      );
      const pathAction = (label: string, action: () => void): void => {
        const button = document.createElement("button");
        button.className = "ed-btn";
        button.textContent = label;
        button.addEventListener("click", () => {
          action();
          this.commit();
          this.renderProps();
        });
        this.propsEl.appendChild(button);
      };
      const points = (): NonNullable<CustomComponent["pts"]> => {
        if (!c.pts) {
          const yaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
          const half = (c.len ?? 30) / 2;
          const dx = Math.sin(yaw) * half;
          const dz = Math.cos(yaw) * half;
          c.pts = [[-dx, -dz], [dx, dz]];
          delete c.yaw;
          delete c.len;
        }
        return c.pts;
      };
      if (!c.wallHeights) pathAction("+ add end knot", () => {
        const path = points();
        const last = path[path.length - 1];
        const before = path[path.length - 2] ?? [last[0], last[1] + 8];
        path.push([
          last[0] + (last[0] - before[0]),
          last[1] + (last[1] - before[1]),
          0,
          (last[3] ?? 0) + ((last[3] ?? 0) - (before[3] ?? 0)),
        ]);
      });
      if (!c.wallHeights) pathAction("− remove end knot", () => {
        const path = points();
        if (path.length > (c.closed ? 3 : 2)) path.pop();
      });
      pathAction("reverse route", () => { points().reverse(); c.wallHeights?.reverse(); });
      if (!c.wallHeights) pathAction("preset: straight", () => {
        c.pts = [[0, 10], [0, -10]];
        delete c.yaw;
        c.closed = false;
      });
      if (!c.wallHeights) pathAction("preset: curved", () => {
        c.pts = [[0, 10], [4, 4], [-3, -3], [0, -10]];
        delete c.yaw;
        c.curve = "spline";
        c.closed = false;
      });
      if (!c.wallHeights) pathAction("preset: enclosure", () => {
        c.pts = [[-8, -6, 2], [8, -6, 2], [8, 6, 2], [-8, 6, 2]];
        delete c.yaw;
        c.curve = "corner";
        c.closed = true;
      });
      if (!c.invisible) colorRow();
    } else if (c.t === "woodpath" || (c.t === "trickrail" && c.pts && c.pts.length >= 2)) {
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent = `${c.t === "woodpath" ? "wood path" : "trick rail"} · ${c.pts?.length ?? 2} nodes — double-click to edit its route`;
      this.propsEl.appendChild(note);
      nodeRows();
      if (!c.pts) {
        const edit = document.createElement("button");
        edit.className = "ed-btn";
        edit.textContent = "edit route nodes";
        edit.addEventListener("click", () => {
          c.pts = [[0, 0], [0, -24]];
          this.resizeIdx = this.selected;
          this.commit(); this.renderProps();
        });
        this.propsEl.appendChild(edit);
      }
      if (c.t === "woodpath") {
        num("default width", () => c.w ?? 6, (v) => (c.w = Math.max(0.8, v)), 0.25);
        num(
          "plank spacing",
          () => c.spacing ?? 0.55,
          (v) => (c.spacing = Math.max(0.18, v)),
          0.05,
        );
        num(
          "support depth",
          () => c.supportDepth ?? c.rise ?? 3.5,
          (v) => (c.supportDepth = Math.max(0.8, v)),
          0.25,
        );
        switchRow("fixedFoot", "fixed support foot height");
        if (c.supportBaseY !== undefined)
          num("support foot y", () => c.supportBaseY!, v => { c.supportBaseY = v; }, 0.25);
        num(
          "deck thickness",
          () => c.s?.[1] ?? 0.32,
          (v) => {
            const size = c.s ? [...c.s] : [1, 0.32, 1];
            size[1] = Math.max(0.08, v);
            c.s = size as [number, number, number];
          },
          0.05,
        );
        num("variation seed", () => c.seed ?? 7319, (v) => (c.seed = Math.round(v)), 1);
        num(
          "scaffold bay",
          () => c.baySpacing ?? 4.5,
          (v) => (c.baySpacing = Math.max(1.5, v)),
          0.25,
        );
        const toggle = (text: () => string, action: () => void): void => {
          const button = document.createElement("button");
          button.className = "ed-btn";
          button.textContent = text();
          button.addEventListener("click", () => {
            action();
            this.commit();
            this.renderProps();
          });
          this.propsEl.appendChild(button);
        };
        choiceRow("structureStyle", "construction profile", { light: "Light", island: "Island", beach: "Beach" });
        toggle(
          () => `path: ${c.curve === "spline" ? "smooth spline" : "linear"}`,
          () => (c.curve = c.curve === "spline" ? "corner" : "spline"),
        );
        switchRow("scaffold", "scaffold");
        switchRow("supports", "support collision");
        switchRow("terrainSupports", "set post feet on terrain");
        switchRow("rails", "grind handrails");
        const pathAction = (label: string, action: () => void): void => {
          const button = document.createElement("button");
          button.className = "ed-btn";
          button.textContent = label;
          button.addEventListener("click", () => {
            c.pts ??= [[0, 0], [0, -24]];
            action();
            this.commit();
            this.renderProps();
          });
          this.propsEl.appendChild(button);
        };
        pathAction("+ add end knot", () => {
          const points = c.pts!;
          const last = points[points.length - 1];
          const before = points[points.length - 2] ?? [last[0], last[1] + 8];
          points.push([
            last[0] + (last[0] - before[0]),
            last[1] + (last[1] - before[1]),
            0,
            (last[3] ?? 0) + ((last[3] ?? 0) - (before[3] ?? 0)),
            last[4] ?? 0,
          ]);
          if (!c.widths) c.widths = points.slice(0, -1).map(() => c.w ?? 6);
          c.widths.push(c.widths[c.widths.length - 1] ?? c.w ?? 6);
        });
        pathAction("− remove end knot", () => {
          if (c.pts!.length <= 2) return;
          c.pts!.pop();
          c.widths?.pop();
        });
        pathAction("reverse route", () => {
          c.pts!.reverse();
          for (const point of c.pts!) {
            if (point[4] !== undefined) point[4] = -point[4];
          }
          c.widths?.reverse();
        });
        pathAction("preset: straight", () => {
          c.pts = [[0, 0, 0, 0, 0], [0, -36, 0, 0, 0]];
          c.widths = [c.w ?? 6, c.w ?? 6];
        });
        pathAction("preset: ramp", () => {
          c.pts = [[0, 0, 0, 0, 0], [0, -36, 0, 7, 0]];
          c.widths = [c.w ?? 6, c.w ?? 6];
        });
        pathAction("preset: serpentine", () => {
          c.pts = [
            [0, 0, 0, 0, 0],
            [5, -12, 0, 1.5, 5],
            [-5, -24, 0, 4, -5],
            [0, -38, 0, 6, 0],
          ];
          c.widths = [c.w ?? 6, (c.w ?? 6) * 1.1, (c.w ?? 6) * 0.9, c.w ?? 6];
        });
        colorRow();
      } else {
        this.appendTrickPicker(c);
      }
    } else if (
      c.pts &&
      c.pts.length >= 3 &&
      (c.t === "platform" || c.t === "wall" || c.t === "pit")
    ) {
      // drawn polygon: the outline is edited with the vertex handles
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent = `drawn polygon · ${c.pts.length} points — double-click to drag the corners`;
      this.propsEl.appendChild(note);
      if (c.t !== "pit") {
        num(
          c.t === "wall" ? "height" : "thickness",
          () => c.s?.[1] ?? (c.t === "wall" ? 4 : 1),
          (v) => {
            const size = c.s
              ? [...c.s]
              : [...(this.defaultSizeFor(c) ?? [8, 1, 8])];
            size[1] = Math.max(0.2, v);
            c.s = size as [number, number, number];
          },
        );
        if (c.t === "wall") {
          num(
            "collision height",
            () => c.collisionHeight ?? c.s?.[1] ?? 4,
            (v) => (c.collisionHeight = Math.max(0.2, v)),
          );
          wallVisibility();
          boundaryRow();
        }
        if (!(c.t === "wall" && c.invisible)) colorRow();
      }
      nodeRows();
    } else if (c.t === "platform" || c.t === "wall") {
      sizeRow(0, "width");
      sizeRow(1, "height");
      sizeRow(2, "depth");
      if (c.t === "wall")
        num(
          "collision height",
          () => c.collisionHeight ?? c.s?.[1] ?? 4,
          (v) => (c.collisionHeight = Math.max(0.2, v)),
        );
      num(
        "yaw °",
        () => c.yaw ?? 0,
        v => {
          const pinned = selfPinned(c);
          c.yaw = c.crawlUnder || c.stepDepth !== undefined ? Math.round(v / 90) * 90 : v;
          if (pinned) c.bridgeSpan = deckPins(c);
        },
        c.crawlUnder || c.stepDepth !== undefined ? 90 : 15,
      );
      if (c.t === "wall") {
        wallVisibility();
        boundaryRow();
      }
      if (c.t === "wall" && c.invisible) {
        const note = document.createElement("div");
        note.className = "ed-dim";
        note.textContent = "invisible in play (ghost here)";
        this.propsEl.appendChild(note);
      } else {
        colorRow();
      }
    } else if (c.t === "pit") {
      sizeRow(0, "width");
      sizeRow(2, "depth");
      num(
        "yaw °",
        () => c.yaw ?? 0,
        (v) => (c.yaw = v),
        15,
      );
    } else if (c.t === "spinbridge") {
      sizeRow(0, "span");
      sizeRow(1, "deck thickness");
      sizeRow(2, "width");
      num("yaw °", () => c.yaw ?? 0, value => { c.yaw = value; }, 15);
      settings("Timing");
      num("opening time (s)", () => c.cycle ?? 0.55, value => { c.cycle = Math.max(0.15, Math.min(2, value)); }, 0.05);
      num("open duration (s; 0 = latched)", () => c.hold ?? 0, value => { if (value <= 0) delete c.hold; else c.hold = Math.max(1, Math.min(60, value)); }, 0.5);
      colorRow();
      const note = document.createElement("div"); note.className = "ed-dim";
      note.textContent = "Spin the raised timber to lower it. A duration adds countdown lamps and automatic folding; 0 keeps a permanent latch. Position is the hinge at deployed deck height.";
      this.propsEl.appendChild(note);
    } else if (c.t === "crumble") {
      sizeRow(1, "thickness");
      sizeRow(0, "width");
      sizeRow(2, "depth");
      settings("Timing");
      num(
        "fall delay",
        () => c.shake ?? FALL_AWAY_SURFACE.delay,
        (v) => (c.shake = Math.max(0, v)),
        0.1,
      );
      num(
        "fall acceleration",
        () => c.speed ?? FALL_AWAY_SURFACE.acceleration,
        (v) => (c.speed = Math.max(2, v)),
        5,
      );
      num("return (s)", () => c.cycle ?? FALL_AWAY_SURFACE.respawn, v => {
        if (v === FALL_AWAY_SURFACE.respawn) delete c.cycle;
        else c.cycle = v <= 0 ? 0 : Math.max(1, v);
      }, .5);
      const returnNote = document.createElement("div");
      returnNote.className = "ed-dim";
      returnNote.textContent = "Seconds from the drop until the deck is solid again. Set 0 to wait for a reset.";
      this.propsEl.appendChild(returnNote);
      num(
        "yaw °",
        () => c.yaw ?? 0,
        (v) => (c.yaw = v),
        15,
      );
      colorRow();
    } else if (c.t === "ramp") {
      num(
        "length",
        () => c.len ?? 10,
        (v) => (c.len = Math.max(1, v)),
      );
      num(
        "rise",
        () => c.rise ?? 4,
        (v) => (c.rise = v),
      );
      num(
        "width",
        () => c.w ?? 8,
        (v) => (c.w = Math.max(1, v)),
      );
      num(
        "yaw °",
        () => c.yaw ?? 0,
        (v) => (c.yaw = v),
        15,
      );
      colorRow();
    } else if (c.t === "rail" || c.t === "trickrail") {
      if (c.pts && c.pts.length >= 2) {
        const note = document.createElement("div");
        note.className = "ed-dim";
        note.textContent = `rail path · ${c.pts.length} nodes — double-click to drag them`;
        this.propsEl.appendChild(note);
        nodeRows();
        if (c.t === "rail" && c.pts.length >= 3)
          boolRow("closed grind loop", () => !!c.closed, on => { c.closed = on; });
      } else {
        num(
          "length",
          () => c.len ?? 12,
          (v) => (c.len = Math.max(1, v)),
        );
        num(
          "yaw °",
          () => c.yaw ?? 0,
          (v) => (c.yaw = v),
          15,
        );
      }
      if (c.t === "rail") {
        settings("Rail");
        if (elements.choices.minefieldTrap) {
          const names: Record<string, string> = { off: "Off" };
          for (const f of this.data.minefields ?? []) names[f.id] = "#" + f.id + (f.charges ? " · Charges" : " · Pressure");
          choiceRow("minefieldTrap", "wired minefield", names);
          if (c.minefieldTrap) help("Rail contact triggers this pressure field or ignites nearby charges.");
        }
        if (c.turning) {
          choiceRow("turnAxis", "turn axis", { x: "X", y: "Y", z: "Z" });
          num("turn °/s", () => c.turning!.speed,
            v => { c.turning!.speed = THREE.MathUtils.clamp(v, -1080, 1080); }, 1);
        } else {
          switchRow("floating", "float downstream");
          switchRow("carvedLog", "vine-wrapped log");
          travelAxis();
          togglePlatform("reverseTravel", "reverse travel");
          num("travel", () => c.amp ?? 0, (v) => (c.amp = Math.max(c.floating ? .1 : 0, v)), 0.5);
          num("speed", () => c.speed ?? 0.6, (v) => (c.speed = Math.max(c.floating ? .01 : 0, v)), 0.1);
          num("phase", () => c.phase ?? 0, (v) => (c.phase = v), 0.2);
        }
        num("balance wobble", () => c.wobble ?? 1, v => { c.wobble = THREE.MathUtils.clamp(v, 0, 1); }, .05);
        num("drive m/s", () => c.drive ?? 0, v => { c.drive = THREE.MathUtils.clamp(v, 0, 30); }, .5);
        num("settle m/s²", () => c.settle ?? 0, v => { c.settle = THREE.MathUtils.clamp(v, 0, 60); }, .5);
        togglePlatform("invisible", "invisible grind line");
        switchRow("trip", "trip hazard");
        help("Drive accelerates a slower grind. Settle eases a faster grind back to that speed. Leave both at zero for a free grind.");
      }
      switchRow("coping", "coping (its wall on its right)");
      if (c.t === "trickrail") {
        this.appendTrickPicker(c);
      }
    } else if (c.t === "trampoline" || c.t === "speedpad") {
      sizeRow(0, "width");
      sizeRow(1, "thickness");
      sizeRow(2, "depth");
      num("yaw °", () => c.yaw ?? 0, (v) => (c.yaw = v), 15);
      if (c.t === "trampoline") {
        bounceRow();
        num("held Jump ×", () => c.amp ?? 1.25, (v) => (c.amp = Math.max(1, v)), 0.05);
      } else {
        num("boost speed", () => c.speed ?? 48, (v) => (c.speed = Math.max(0.1, v)), 1);
        num("hold seconds", () => c.cycle ?? 3.9, (v) => (c.cycle = Math.max(0.05, v)), 0.1);
        switchRow("boards", "turn riders back along the arrows");
      }
    } else if (c.t === "checkpoint") {
      switchRow("boards", "he comes back on his board");
    } else if (c.t === "trickgate") {
      sizeRow(0, "barrier width");
      sizeRow(1, "barrier height");
      sizeRow(2, "barrier depth");
      num("opening radius", () => c.radius ?? 2.2, (v) => (c.radius = Math.max(0.8, v)), 0.1);
      num("yaw °", () => c.yaw ?? 0, (v) => (c.yaw = v), 15);
      this.appendTrickPicker(c);
    } else if (c.t === "worldmap") {
      num("map yaw °", () => c.yaw ?? 0, (v) => (c.yaw = v), 15);
      nodeRows();
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent = "double-click to move each campaign hub and its destination portal; the hub names and destination order stay fixed";
      this.propsEl.appendChild(note);
    } else if (c.t === "returnportal" || c.t === "bonusplatform") {
      if (c.t === "returnportal") {
        sizeRow(0, "width");
        sizeRow(1, "height");
        sizeRow(2, "depth");
        num("entrance yaw °", () => c.yaw ?? 0, (v) => (c.yaw = v), 15);
      }
      const destination = (): [number, number, number] => c.to ?? c.p;
      const setDestination = (axis: 0 | 1 | 2, value: number): void => {
        const to = c.to ? [...c.to] : [...c.p];
        to[axis] = value;
        c.to = to as [number, number, number];
      };
      num("exit x", () => destination()[0], (v) => setDestination(0, v), 0.5);
      num("exit y", () => destination()[1], (v) => setDestination(1, v), 0.5);
      num("exit z", () => destination()[2], (v) => setDestination(2, v), 0.5);
      if (c.t === "returnportal") {
        num("exit yaw °", () => c.exitYaw ?? 0, (v) => (c.exitYaw = v), 15);
        switchRow("airOnly", "airborne only");
      }
    } else if (c.t === "gate") {
      num(
        "yaw °",
        () => c.yaw ?? 0,
        (v) => (c.yaw = v),
        15,
      );
      choiceRow("finishStyle", "finish contact", { pad: "Warp pad", hiddenPad: "Hidden pad", doorway: "Doorway" });
      if (elements.choices.finishStyle) {
        if (c.invisible && c.w !== undefined) {
          num("opening width (m)", () => c.w!, v => { c.w = Math.max(1, v); }, .5, "openingWidth");
          help("Cross the cyan box to finish. Yaw turns the doorway. The hidden pad still supports a landing.");
        } else help("Land on the pad or jump through its glow to finish. Hiding the pad keeps both contacts.");
      } else help("The course rules control the finish.");
    } else if (c.t === "clock") {
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent =
        "time-trial activator — skating through the stopwatch starts a timed run to the gate (one per level, lives near spawn)";
      this.propsEl.appendChild(note);
    } else if (c.t === "comboorb") {
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent =
        "optional secret-gem challenge — skating through the green plus starts a one-combo run to the gem at the gate (at most one per level; removable)";
      this.propsEl.appendChild(note);
    } else if (c.t === "zone") {
      sizeRow(0, "width");
      sizeRow(2, "depth");
      choiceRow("dir", "course direction", { E: "East →", W: "West ←", N: "Toward camera", S: "Normal corridor" });
      switchRow("sideOn", "side-on play line");
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent =
        "inside this region the course TURNS: east/west = classic side-scroll, camera holds its corridor view · run-at-camera = boulder-chase framing, forward charges the lens";
      this.propsEl.appendChild(note);
    } else if (c.t === "rope") {
      settings("Grind rope");
      num(
        "length",
        () => c.len ?? 12,
        (v) => (c.len = Math.max(2, v)),
      );
      num(
        "yaw °",
        () => c.yaw ?? 0,
        (v) => (c.yaw = v),
        15,
      );
      num(
        "sag",
        () => c.amp ?? 1.2,
        (v) => (c.amp = Math.max(0.1, v)),
        0.1,
      );
      num(
        "break secs",
        () => c.shake ?? 3,
        (v) => (c.shake = Math.max(0.2, v)),
        0.2,
      );
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent =
        "a grindable rope strung between posts: it sags under a grind, snaps after the break time, and restrings itself";
      this.propsEl.appendChild(note);
    } else if (c.t === "vertramp") {
      settings("Vert");
      choiceRow("vkind", "pipe shape", { quarter: "Quarter", half: "Half" });
      switchRow("vert", "vert tricks");
      switchRow("sideOn", "side-on pipe");
      switchRow("fatalOnFoot", "require board below coping");
      switchRow("pipeLift", "lifting pipe");
      if (elements.flags.pipeLift?.value) {
        num("lift travel", () => c.amp ?? 2, v => { c.amp = THREE.MathUtils.clamp(v, 0, 60); });
        num("lift speed", () => c.speed ?? .6, v => { c.speed = Math.max(.01, v); }, .1);
        num("lift phase", () => c.phase ?? 0, v => { c.phase = v; }, .1);
      }
      switchRow("rails", "coping rails");
      switchRow("hangLock", "hold coping around bends");
      switchRow("separateWalls", "separate left and right walls");
      if (elements.flags.separateWalls?.value) {
        for (const i of [0,1] as const) {
          const name = i ? "right" : "left";
          num(name + " radius", () => c.wallRise?.[i] ?? c.rise ?? 6, v => {
            c.wallRise ??= [c.rise ?? 6, c.rise ?? 6];
            c.wallRise[i] = v <= 0 && c.wallRise[1-i] ? 0 : THREE.MathUtils.clamp(v, .5, 60);
          });
          num(name + " deck", () => c.wallDeck?.[i] ?? c.deck ?? 0, v => {
            c.wallDeck ??= [c.deck ?? 0, c.deck ?? 0];
            c.wallDeck[i] = THREE.MathUtils.clamp(v, 0, 60);
          });
        }
        help("Radius 0 opens that side. The other wall stays in place.");
      }
      const turn = c.vkind === "half" && !c.lipRise ? 90 : 180;
      num("yaw °", () => c.yaw ?? 0, v => { c.yaw = c.sideOn ? Math.round(v / turn) * turn : v; }, c.sideOn ? turn : 15);
      if (!c.pts)
        num(
          "length",
          () => c.len ?? 30,
          (v) => (c.len = Math.max(4, v)),
          2,
        );
      num(
        "flat half",
        () => c.w ?? 3,
        (v) => (c.w = Math.max(0, v)),
      );
      if (!elements.flags.separateWalls?.value) num(
        "wall radius",
        () => c.rise ?? 6,
        (v) => (c.rise = Math.max(0.5, v)),
      );
      if (!c.sideOn || (c.yaw ?? 0) % 180 === 0)
        num('vertical top', () => c.lipRise ?? 0, (v) => (c.lipRise = Math.max(0, Math.min(8, v))), 0.1);
      if (!c.sideOn) num('outside bank run', () => c.outerBank ?? 0, (v) => (c.outerBank = Math.max(0, Math.min(40, v))), 0.25);
      if (!c.sideOn) num(
        "arc °",
        () => c.arc ?? 90,
        (v) => (c.arc = Math.max(5, Math.min(90, v))),
        5,
      );
      num("curve segments", () => c.arcSteps ?? (this.data.skatepark ? 24 : 8),
        v => { c.arcSteps = Math.max(8, Math.min(48, Math.round(v))); }, 1, "arcSteps");
      if (!elements.flags.separateWalls?.value) num(
        "deck",
        () => c.deck ?? 0,
        (v) => (c.deck = Math.max(0, v)),
      );
      if (c.pts)
        num(
          "auto bank",
          () => c.bank ?? 0,
          (v) => (c.bank = Math.max(0, v)),
          5,
        );
      if (c.pts) nodeRows();
      const toggle = (label: () => string, onClick: () => void): void => {
        const b = document.createElement("button");
        b.className = "ed-btn";
        b.textContent = label();
        b.addEventListener("click", () => {
          onClick();
          this.commit();
          this.renderProps();
        });
        this.propsEl.appendChild(b);
      };
      if (c.pts && c.pts.length > 2) {
        toggle(
          () => `path: ${c.closed ? "closed loop" : "open"}`,
          () => (c.closed = !c.closed),
        );
        toggle(
          () =>
            `bends: ${c.curve === "spline" ? "spline" : "filleted corners"}`,
          () => (c.curve = c.curve === "spline" ? "corner" : "spline"),
        );
      }
      const vnote = document.createElement("div");
      vnote.className = "ed-dim";
      vnote.textContent = c.pts
        ? "drawn along a spine — drag its nodes to steer it, corner radii round the bends, node heights make the coping climb. Closed loops make pools; a 5th node number banks the deck."
        : "the vert part: quarter or half, any size. Straight 90° halves get the full lip-trick physics; arc, deck and drawn spines make bowls, corners and roads.";
      this.propsEl.appendChild(vnote);
    } else if (c.t === "crate") {
      this.crateKindControl();
      const drift = c.drift;
      if (elements.choices.tidePool) {
        const names: Record<string,string> = { off: "Off" };
        for (const pool of this.data.components) if (pool.tide) {
          const at = pool.nm || Math.round(pool.p[0]) + ", " + Math.round(pool.p[2]);
          names[pool.tide.id] = "Tide " + pool.tide.id + " · " + at;
        }
        choiceRow("tidePool", "float on tide", names);
      }
      if (drift) {
        const landings = elements.choices.landings;
        if (landings) choiceRow("landings", "landings", Object.fromEntries(landings.choices.map(n => [n, n])));
        help("XYZ is the first dry landing. All stops are offsets from there, up to 96 m away. Double-click the crate in a work view to drag them.");
        drift.stops.forEach((stop, i) => {
          num(`stop ${i + 2} Δx`, () => stop[0], v => stop[0] = v, .1);
          num(`stop ${i + 2} Δz`, () => stop[1], v => stop[1] = v, .1);
        });
      }
      if (c.kind === "bang")
        help("Hit to reveal ungrouped outlines. Group with platforms or crates (Ctrl/⌘ G) to wire a separate set. Ordinary crates in that group start as outlines.");
      else if (c.kind === "nitrobang")
        help("Hit to detonate all remaining Nitro crates on this course.");
      else {
        switchRow("strapped", "reinforced wood");
        if (c.strapped) help("A body slam breaks this crate. Ordinary spins cannot.");
        switchRow("concealed", "concealed Nitro");
        if (c.invisible) help("Hidden during play. Set Y to the exact burial height.");
        switchRow("outline", "starts as !-switch outline");
        if (c.outline) help("A yellow ! switch reveals this crate. Group it with its switch to control it separately.");
      }
    } else if (c.t === "rock") {
      sizeRow(0, "width");
      sizeRow(1, "height");
      sizeRow(2, "depth");
      num(
        "yaw °",
        () => c.yaw ?? 0,
        (v) => (c.yaw = v),
        15,
      );
      const shuffle = document.createElement("button");
      shuffle.className = "ed-btn";
      shuffle.textContent = "reshuffle shape";
      shuffle.addEventListener("click", () => {
        c.seed = Math.floor(Math.random() * 1e6);
        this.commit();
        shuffle.blur();
      });
      this.propsEl.appendChild(shuffle);
      colorRow();
    } else if (c.t === "camnode" && c.cameraView && c.s) {
      switchRow("changeMovement", "change movement direction");
      help(c.cameraPresentationOnly ? "Movement follows the course. Yaw rotates the volume." :
        "Yaw turns the controls inside the volume. Use −90° to face east, 90° west and 0° along −Z.");
      num("view yaw °",()=>c.yaw??0,v=>c.yaw=v,15);
      num("blend distance",()=>c.radius??4,v=>c.radius=Math.max(.01,v));
      for(const [i,label] of ["view width","view height","view depth"].entries())
        num(label,()=>c.s![i],v=>c.s![i]=Math.max(.1,v));
      if (c.cameraPosition && c.cameraTarget) {
        help("The line from eye to target sets the viewing angle. Both points move with the volume.");
        for (const [i, axis] of ["x","y","z"].entries()) {
          num("eye " + axis, () => c.cameraPosition![i], v => c.cameraPosition![i] = v, .1);
          num("target " + axis, () => c.cameraTarget![i], v => c.cameraTarget![i] = v, .1);
        }
        num("follow distance", () => c.cameraFollowDistance ??
          new THREE.Vector3(...c.cameraPosition!).distanceTo(new THREE.Vector3(...c.cameraTarget!)),
          v => c.cameraFollowDistance = THREE.MathUtils.clamp(v,2,100), .5);
        switchRow("cameraFollowCourse", "turn with course");
        if (c.cameraFollowDistance !== undefined) {
          num("target height", () => c.cameraFollowTargetHeight ?? 1.3, v => c.cameraFollowTargetHeight = THREE.MathUtils.clamp(v,0,8), .1);
          num("look ahead", () => c.cameraFollowLead ?? 0, v => c.cameraFollowLead = THREE.MathUtils.clamp(v,0,.7), .05);
          num("follow across", () => c.cameraFollowAcross ?? 1, v => c.cameraFollowAcross = THREE.MathUtils.clamp(v,0,1), .05);
          switchRow("cameraKeepDistance", "hold distance through turns");
          switchRow("cameraTelephoto", "long lens");
          switchRow("cameraEaseSteps", "smooth rope and bar catches");
          help("The usual follow limit is 18 m. Hold distance and use a long lens for up to 100 m.");
        }
      }
      if (c.cameraPosition || c.cameraFov !== undefined) {
        num("vertical FOV", () => c.cameraFov ?? 46, v => c.cameraFov = THREE.MathUtils.clamp(v,10,120), 1);
        if (c.cameraFov !== undefined) num("frame aspect", () => c.cameraAspect ?? 0, v => {
          if (v <= 0) delete c.cameraAspect;
          else c.cameraAspect = THREE.MathUtils.clamp(v,.5,3);
        }, .05);
      }
    } else if (c.t === "camnode") {
      if (this.data.downhill) {
        num("road width", () => c.w ?? 0, v => {
          if (v<=0) delete c.w;
          else c.w = THREE.MathUtils.clamp(v,3,40);
        },.5);
        const hint = document.createElement("div");
        hint.className = "ed-dim";
        hint.textContent = "Full riding width in metres. Zero uses the road's default. Y follows the road surface.";
        this.propsEl.appendChild(hint);
      }
      num(
        "corner radius",
        () => c.radius ?? 0,
        (v) => (c.radius = Math.max(0, v)),
      );
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent =
        "camera lane: nodes chain in order (see LAYERS). In play, the camera and the controls steer along the line — hold forward through winding corridors, Crash 3 style. 2+ nodes = live. Corner radius rounds the turn AT this node.";
      this.propsEl.appendChild(note);
      const chain = document.createElement("button");
      chain.className = "ed-btn";
      chain.textContent = "+ chain next node";
      chain.addEventListener("click", () => {
        // continue the lane: step onward along the last segment's direction
        const nodes: number[] = [];
        this.data.components.forEach((o, i) => {
          if (o.t === "camnode" && !o.cameraView) nodes.push(i);
        });
        const lastIdx = nodes[nodes.length - 1];
        const last = this.data.components[lastIdx];
        const prev =
          nodes.length > 1
            ? this.data.components[nodes[nodes.length - 2]]
            : null;
        let dx = 0;
        let dz = -6;
        if (prev) {
          const l =
            Math.hypot(last.p[0] - prev.p[0], last.p[2] - prev.p[2]) || 1;
          dx = ((last.p[0] - prev.p[0]) / l) * 6;
          dz = ((last.p[2] - prev.p[2]) / l) * 6;
        }
        this.addComponent({
          t: "camnode",
          p: [last.p[0] + dx, last.p[1], last.p[2] + dz],
        });
        chain.blur();
      });
      this.propsEl.appendChild(chain);
    } else if (c.t === "terrain") {
      nodeRows();
      num("yaw °", () => c.yaw ?? 0, v => { c.yaw = v; }, 15);
      num(
        "width",
        () => c.w ?? 12,
        (v) => (c.w = Math.max(1, v)),
      );
      num(
        "bumpiness",
        () => c.amp ?? 0.45,
        (v) => (c.amp = Math.max(0, v)),
        0.05,
      );
      const row = document.createElement("div");
      row.className = "ed-row";
      const lab = document.createElement("label");
      lab.textContent = "berms";
      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.checked = c.berms === true;
      chk.addEventListener("change", () => {
        if (chk.checked) c.berms = true;
        else delete c.berms;
        this.commit();
      });
      row.appendChild(lab);
      row.appendChild(chk);
      this.propsEl.appendChild(row);
      const curveBtn = document.createElement("button");
      curveBtn.className = "ed-btn";
      curveBtn.textContent = `path: ${c.curve === "spline" ? "smooth spline" : "linear"}`;
      curveBtn.addEventListener("click", () => {
        c.curve = c.curve === "spline" ? undefined : "spline";
        this.commit();
        this.renderProps();
      });
      this.propsEl.appendChild(curveBtn);
      colorRow();
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent =
        "the nodes are its CENTRELINE: drag one sideways to bend the path, " +
        "up or down to roll it. Nodes stay ordered along the strip's local Z axis; " +
        "yaw turns the whole strip and its collision together.";
      this.propsEl.appendChild(note);
    } else if (c.t === "decor") {
      // One panel for every prop, showing only the knobs that prop has. The
      // kind dropdown is a live swap: change your mind about a fern without
      // deleting it and placing a broadleaf in the same spot.
      const kindSel = document.createElement("select");
      kindSel.className = "ed-select";
      for (const k of DECOR_KINDS) {
        if (RETIRED_DECOR.has(k) && (c.dkind ?? "fern") !== k) continue; // offered only to the one it already is
        const o = document.createElement("option");
        o.value = k;
        o.textContent = DECOR_LABELS[k];
        if ((c.dkind ?? "fern") === k) o.selected = true;
        kindSel.appendChild(o);
      }
      kindSel.addEventListener("change", () => {
        c.dkind = kindSel.value as DecorKind;
        if (c.dkind !== "roofedtemple" && !(c.dkind === "hollowcavebore" && c.pts?.length)) delete c.openFloor;
        // carry over the new prop's defaults for anything it needs and the
        // old one never had (a fern has no height; a tree does)
        const bag = c as unknown as Record<string, unknown>;
        for (const [k, v] of Object.entries(DECOR_DEFAULTS[c.dkind]))
          if (bag[k] === undefined) bag[k] = v;
        this.commit();
        this.renderProps();
      });
      this.propsEl.appendChild(kindSel);
      const dk = (c.dkind ?? "fern") as DecorKind;
      switchRow("openFloor", dk === "roofedtemple" ? "omit base and steps" : "open tunnel floor");
      // LIBRARY FAMILIES. One kind, many models: the panel gets a model picker
      // and a colour picker, plus the size/spin/lean every one of them takes.
      // 'any' on both means the prop keeps rolling its own from where it
      // stands — drag it somewhere else and it becomes a different plant.
      if (PROP_FAMILIES.includes(dk as PropFamily)) {
        const fam = dk as PropFamily;
        const roll = propRoll(fam, Math.round(c.p[0] * 71 + c.p[2] * 131));
        this.propsEl.appendChild(
          this.pickRow(
            "model",
            propModels(fam).map((m, i) => [String(i), m.label]),
            () => (c.vr === undefined ? "" : String(c.vr)),
            (v) => (c.vr = v === "" ? undefined : Number(v)),
            `any (now: ${propModels(fam)[roll.variant]?.label ?? "-"})`,
          ),
        );
        this.propsEl.appendChild(
          this.pickRow(
            "colour",
            (PROP_TINTS[fam] ?? []).map((t, i) => [String(i), t.name]),
            () => (c.tn === undefined ? "" : String(c.tn)),
            (v) => (c.tn = v === "" ? undefined : Number(v)),
            `any (now: ${PROP_TINTS[fam]?.[roll.tint]?.name ?? "-"})`,
          ),
        );
        num(
          "scale",
          () => c.w ?? 1,
          (v) => (c.w = Math.max(0.05, v)),
          0.1,
        );
        num(
          "yaw °",
          () => c.yaw ?? 0,
          (v) => (c.yaw = v),
          15,
        );
        num(
          "lean °",
          () => c.amp ?? 0,
          (v) => (c.amp = Math.max(-40, Math.min(40, v))),
          2,
        );
        const size = propSize(fam, c.vr ?? roll.variant, c.w ?? 1);
        const note = document.createElement("div");
        note.className = "ed-dim";
        note.textContent =
          `${propModels(fam).length} models, ${(PROP_TINTS[fam] ?? []).length} colours` +
          ` — this one stands ${size.height.toFixed(1)}u tall.` +
          " Scenery: visual only, never a floor and never a wall.";
        this.propsEl.appendChild(note);
      }
      // ...and none of the hand-built props' knobs below match a library kind,
      // so they simply render nothing for one. Only the closing note has to
      // know, or a library prop would carry two.
      const SCALED: DecorKind[] = [
        "pine",
        ...JUNGLE_ASSET_KINDS,
        ...CITY_ASSET_KINDS,
        ...TROPICAL_PLANT_KINDS,
        "fern",
        "broadleaf",
        "flowers",
        "planter",
        "toadstool",
        "toadstools",
        "mossrock",
        "idol",
      ];
      const TALL: Record<string, string> = {
        jungletree: "height",
        palm: "height",
        vines: "drop",
      };
      if (SCALED.includes(dk))
        num(
          "scale",
          () => c.w ?? (dk === "mossrock" ? 1.6 : 1),
          (v) => (c.w = Math.max(0.1, v)),
          0.1,
        );
      if (TALL[dk])
        num(
          TALL[dk],
          () =>
            c.rise ??
            (dk === "jungletree" ? 9 : dk === "palm" ? 4.8 : 4),
          (v) => (c.rise = Math.max(0.5, v)),
          0.5,
        );
      if (dk === "jungletree" || dk === "palm")
        num(
          "lean",
          () => c.amp ?? 0,
          (v) => (c.amp = v),
          0.02,
        );
      if ((TROPICAL_PLANT_KINDS as readonly string[]).includes(dk) || isJungleAsset(dk)) {
        const stone = isJungleAsset(dk) && !JUNGLE_ASSETS[dk].wind;
        num("yaw °", () => c.yaw ?? 0, (v) => (c.yaw = v), 15);
        num(stone ? "roll °" : "lean °", () => c.amp ?? 0,
          (v) => (c.amp = THREE.MathUtils.clamp(v,stone?-180:-40,stone?180:40)), 2);
      }
      if (isGroveKind(dk) && dk !== 'grovesky') {
        const clue = dk === 'grovesheet', light = dk === 'groveshine', shapes = groveVariants(dk);
        if (hasWetlandTint(dk, c.vr)) boolRow('Limewire colours', () => c.tn === 1, on => {
          if (on) c.tn = 1; else delete c.tn;
        });
        if (shapes > 1) this.propsEl.appendChild(this.pickRow(clue ? 'clue' : 'shape', Array.from({ length: shapes }, (_, i) => [String(i), String(i + 1)]), () => c.vr === undefined ? '' : String(c.vr), v => { if (v === '') delete c.vr; else c.vr = Number(v); }, 'the first'));
        if (light) { num('power', () => c.w ?? 3, v => { c.w = THREE.MathUtils.clamp(v, .1, 12); }, .5); num('reach', () => c.rise ?? 14, v => { c.rise = THREE.MathUtils.clamp(v, 2, 40); }, 1); this.propsEl.appendChild(this.pickRow('colour', [['#ffb45a', 'flame'], ['#ffd9a8', 'lamp'], ['#9fc4ff', 'tube'], ['#a8c0d8', 'night'], ['#8dff6a', 'Nitro']], () => c.color ?? '', v => { if (v === '') delete c.color; else c.color = v; }, 'as a flame')); }
        else {
          if (!clue) num('scale', () => c.w ?? 1, v => { c.w = THREE.MathUtils.clamp(v, .1, 12); }, .1);
          num('yaw °', () => c.yaw ?? 0, v => { c.yaw = v; }, 15);
          num(clue ? 'leans back °' : 'lean °', () => c.amp ?? 0, v => { c.amp = THREE.MathUtils.clamp(v, -90, 90); }, 2);
        }
      }
      if (["pine", "fern", "broadleaf", "flowers", "toadstool", "toadstools", "mossrock", "jungletree", "palm", "vines", "planter", "log", "coastalhouse"].includes(dk))
        num("yaw °", () => c.yaw ?? 0, v => { c.yaw = v; }, 15);
      if (isJungleAsset(dk)) {
        if(dk!=='thornroots'&&dk!=='carvedlog')boolRow("solid scenery",()=>c.scenerySolid??jungleSolidRole(dk)!=='none',value=>{c.scenerySolid=value;});
        boolRow("invisible in play", () => c.invisible === true, value => {
          if (value) c.invisible = true; else delete c.invisible;
        });
        if (dk === "carvedlog" || dk === "thornroots")
          boolRow(dk === "thornroots" ? "hazard collision" : "solid collision", () => c.solid ?? dk === "carvedlog", value => { c.solid = value;c.scenerySolid=value; });
      }
      if(!isCityAsset(dk)&&!isJungleAsset(dk)&&!isGroveKind(dk)&&dk!=="waterparkportal"&&dk!=="trashcan")boolRow("solid scenery",()=>c.scenerySolid??decorScenerySolid(dk),value=>{c.scenerySolid=value;});
      if(isCityAsset(dk)){if(CITY_ASSETS[dk].ground||dk==="cityfence")num("rise along tile (m)",()=>c.amp??0,v=>{c.amp=v;},.1);num("yaw °",()=>c.yaw??0,v=>{c.yaw=v;},15);sizeRow(0,"width");sizeRow(1,"height");sizeRow(2,"depth");boolRow("solid collision",()=>c.scenerySolid??true,v=>{c.solid=v;c.scenerySolid=v;});}
      if (dk === "coastalhouse") {
        sizeRow(0, "width"); sizeRow(1, "height"); sizeRow(2, "depth");
        num("district colour", () => c.tn ?? 0, v => { c.tn = THREE.MathUtils.clamp(Math.round(v), 0, 6); }, 1);
        num("roof variation", () => c.vr ?? 0, v => { c.vr = Math.max(0, Math.round(v)); }, 1);
      }
      if (dk === 'trashcan') {
        num("scale", () => c.w ?? 1, v => { c.w = THREE.MathUtils.clamp(v, .25, 4); }, .1);
        num("yaw °", () => c.yaw ?? 0, v => { c.yaw = v; }, 15);
      }
      if (dk === 'waterparkportal') {
        num('arch width',()=>c.w??22,v=>{c.w=THREE.MathUtils.clamp(v,2,120);},.5);
        num('arch rise',()=>c.rise??12,v=>{c.rise=THREE.MathUtils.clamp(v,1,80);},.5);
        num('bank height',()=>c.bank??0,v=>{c.bank=THREE.MathUtils.clamp(v,-30,30);},.1);
        num('yaw °',()=>c.yaw??0,v=>{c.yaw=v;},15);
        num('weathering seed',()=>c.seed??0,v=>{c.seed=Math.round(v);},1);
        colorRow();
      }
      if (dk === 'braidedrope') {
        for(const [axis,label] of ['rope width','rope height','rope length'].entries())
          num(label,()=>c.s?.[axis]??[.24,.24,8][axis],v=>{
            c.s??=[.24,.24,8];c.s[axis]=THREE.MathUtils.clamp(v,axis===2?.1:.02,axis===2?2000:4);
          },axis===2?.5:.02);
        num('yaw °',()=>c.yaw??0,v=>{c.yaw=v;},15);
      }
      if (dk === "roadarrow") {
        num("yaw °", () => c.yaw ?? 0, v => { c.yaw = v; }, 15);
        num("road pitch °", () => c.amp ?? 0, v => { c.amp = THREE.MathUtils.clamp(v, -90, 90); }, 1);
      }
      if (dk === "vines")
        num(
          "strands",
          () => c.n ?? 3,
          (v) => (c.n = THREE.MathUtils.clamp(Math.round(v), 1, 64)),
          1,
        );
      if (dk === "log")
        num(
          "length",
          () => c.len ?? 13,
          (v) => (c.len = Math.max(1, v)),
          1,
        );
      if (dk === "ruinblock" || dk === "block" || isJungleAsset(dk)) {
        sizeRow(0, "width");
        sizeRow(1, "height");
        sizeRow(2, "depth");
      }
      if (dk === "block") colorRow();
      if (dk === "idol" || dk === "ruinblock" || dk === "block")
        num(
          "yaw °",
          () => c.yaw ?? 0,
          (v) => (c.yaw = v),
          15,
        );
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent =
        isCityAsset(dk) ? (CITY_ASSETS[dk].ground ? "Modular city surface — collision follows the tile shape." : "City prop — fitted dimensions and optional solid collision.") :
        dk === "trashcan" ? "Hits stack dents. Body slam to flatten the can or spin to launch it." :
        dk === "waterparkportal" ? "Decorative tunnel frame; adds no collision." :
        dk === "idol"
          ? "scenery — solid: it blocks, so it can frame a doorway"
          : dk === "log"
            ? "scenery — solid: a hop-over obstacle across the path"
            : dk === "block"
              ? "solid massing — its rendered sides and top have physical contact"
              : "Hard scenery has physical contact; foliage, water and projected backdrops remain soft.";
      if (!PROP_FAMILIES.includes(dk as PropFamily))
        this.propsEl.appendChild(note);
    } else if (c.t === "grindosaurus") {
      const sync = reviewEnemy();
      num("patrol ±", () => c.range ?? 4, v => { c.range = Math.max(0, v); sync(); }, 0.5);
      num("patrol speed", () => c.speed ?? 1.5, v => { c.speed = Math.max(0, v); sync(); }, 0.25);
      num(
        "required coverage",
        () => c.coverage ?? 0.65,
        v => { c.coverage = THREE.MathUtils.clamp(v, 0.1, 1); sync(); },
        0.05,
      );
      num("patrol yaw °", () => c.yaw ?? 0, v => { c.yaw = v; sync(); }, 15);
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent =
        "fatal patrol body — catch its moving spine rail and ride the required fraction to defeat it";
      this.propsEl.appendChild(note);
    } else if (c.t === "enemy") {
      settings("Enemy");
      const role = ENEMY_ROSTER[c.foe ?? "grunt"];
      choiceRow("foe", "enemy type", ENEMY_NAMES);
      const hint = document.createElement("div");
      hint.className = "ed-dim";
      hint.textContent = role.counter + (c.foe==='railRider'?
        ' Place its base within 0.4 m of a single grindable rail, clear of the ends. A red ring means no usable rail.':
        c.foe==='sideswipe'?' Face along the rider’s direction of travel.':
        c.foe==='roadblock'?' Face oncoming riders.':'');
      this.propsEl.appendChild(hint);
      const sync = reviewEnemy();
      const key = document.createElement("div");
      key.className = "ed-dim";
      const refreshKey = () => { key.innerHTML = c.foe === "railRider" ? '<span style="color:#54eeff">Travel</span> · <span style="color:#ff826e">Unbound</span>' : '<span style="color:#54eeff">Travel</span> · <span style="color:#ffce69">Notice</span> · <span style="color:#ff826e">Reach</span>' +
        (c.wake ? ' · <span style="color:#cdabff">Wake</span>' : ''); };
      refreshKey();
      this.propsEl.appendChild(key);
      const stationary = role.movement === "post";
      const radial = role.movement === "radius";
      const quarter = enemyQuarter(c.yaw);
      const alongZ = quarter % 2 === 1;
      if (!stationary) {
        num(
          role.movement === "pool" ? "swim radius" :
            c.foe === "guard" ? (alongZ ? "block ±z" : "block ±x") : c.foe === "orbit" ? "loop radius (m)" : c.foe==="striker" ? "chase radius (m)" : radial ? "reach (m)" : alongZ ? "patrol ±z" : "patrol ±x",
          () => c.range ?? role.range,
          v => { c.range = Math.max(0, v); sync(); }, .5, "range",
        );
        num(
          "speed",
          () => c.speed ?? role.speed,
          v => { c.speed = Math.max(0, v); sync(); },
        );
      }
      if (c.foe === "sentry" || c.foe === "burst") {
        num("fire reach (m)", () => fireReach(c.foe!, c.fireRange), v => {
          if (v <= 0) delete c.fireRange;
          else c.fireRange = fireReach(c.foe!, v);
          sync();
        }, .5);
        hint.textContent += ' Fires from ' + GUN.inner + ' m out. Set reach between ' +
          GUN.min + ' and ' + GUN.max + ' m. Zero restores ' + fireReach(c.foe) + ' m. Wake starts the clock.';
        switchRow("omni", "360° aim");
      }
      if (c.foe === "carrier")
        choiceRow("carry", "carries", Object.fromEntries(CARRIED_KINDS.map(kind => [kind, kind])));
      // (0 stands for "not given": the round is the kind's own, and begins with the level)
      const given = (label: string, key: "wake" | "phase" | "cycle", step: number, most: number): void =>
        num(label, () => c[key] ?? 0, (v) => { if (v > 0) c[key] = Math.min(most, v); else delete c[key]; sync(); refreshKey(); }, step);
      if (c.foe && ['striker','shover','swoop','bounder','runner','intercept','pounce','duelist','nest','cable','dropper','roadblock','sideswipe','railRider','antiAir'].includes(c.foe)) {
        for (const key of ['windup','recovery'] as const) {
          num(key + ' s (0 = default)', () => c[key] ?? 0, v => {
            if (v <= 0) delete c[key];
            else c[key] = Math.max(.25,Math.min(v,key==='windup' ? 5 : 8));
            sync();
          },.05);
        }
      }
      given("wakes within m", "wake", 1, 200);
      given("round begun s", "phase", 0.1, 60);
      if (role.timed) given("round s", "cycle", 0.1, 60);
      switchRow("aloft", "keeps its height");
      switchRow("terrainSupports", "follow slopes");
      const directional = isDirectionalEnemy(c.foe);
      if (directional || c.foe==='striker' || !stationary && !radial && role.movement !== "pool") {
        num("yaw °", () => c.yaw ?? 0, v => { c.yaw = enemyQuarter(v) * 90; sync(); }, 90);
        const axisBtn = document.createElement("button");
        axisBtn.className = "ed-btn";
        axisBtn.textContent = directional
          ? `${c.foe === 'orbit' ? 'Starts at' : 'Faces'} ${enemyFacingLabel(c.foe!, c.yaw)}`
          : `Patrol along ${alongZ ? "Z" : "X"}`;
        axisBtn.title = directional ? "Turn the attack by 90°" : "Switch patrol axis";
        axisBtn.addEventListener("click", () => {
          c.yaw = directional ? (quarter + 1) % 4 * 90 : alongZ ? 0 : 90;
          this.commit();
          this.renderProps();
        });
        this.propsEl.appendChild(axisBtn);
      }
    } else if (c.t === "crusher") {
      sizeRow(0, "width");
      sizeRow(1, "height");
      sizeRow(2, "depth");
      num(
        "cycle s",
        () => c.cycle ?? 3.2,
        (v) => (c.cycle = Math.max(0.5, v)),
        0.2,
      );
      num(
        "phase",
        () => c.phase ?? 0,
        (v) => (c.phase = v),
        0.2,
      );
    } else if (c.t === "conveyor") {
      sizeRow(0, "width");
      sizeRow(1, "thickness");
      sizeRow(2, "depth");
      num("yaw °", () => c.yaw ?? 0, v => this.setYaw(c, v), 15);
      settings("Motion");
      travelAxis();
      num("speed m/s", () => c.speed ?? 4, v => { c.speed = v; }, 0.1);
      togglePlatform("chutes", "crate chutes");
      const note = document.createElement("div");
      note.className = "ed-dim";
      note.textContent = "Crates resting on the belt ride between chutes. Hovering crates stay put. Turn off chutes to carry only the player. Negative speed reverses the belt.";
      this.propsEl.appendChild(note);
    } else if (c.t === "mover") {
      sizeRow(0, "width");
      sizeRow(1, "thickness");
      sizeRow(2, "depth");
      num("yaw °", () => c.yaw ?? 0, value => this.setYaw(c, value), 15);
      settings("Motion");
      togglePlatform("pickupLift", "pickup panels");
      if (c.pickupLift)
        num("pickup floor Y", () => c.p[1] - (c.amp ?? 4) - .5,
          value => { c.p[1] = value + (c.amp ?? 4) + .5; }, .5);
      travelAxis();
      togglePlatform("reverseTravel", c.orbit ? "reverse axial travel" : "reverse travel");
      if (!c.pickupLift) {
        num("path yaw °", () => c.pathYaw ?? 0, v => {
          if (v === 0) delete c.pathYaw; else c.pathYaw = v;
        }, 15);
        bounceRow();
      }
      num(
        "travel",
        () => c.amp ?? 4,
        (v) => {
          const travel = Math.max(0, v);
          if (c.pickupLift) c.p[1] += travel - (c.amp ?? 4);
          c.amp = travel;
        },
      );
      num(
        "speed",
        () => c.speed ?? 0.6,
        (v) => (c.speed = c.orbit ? v : Math.max(0, v)), // below 0 it goes round the other way
        0.1,
      );
      num(
        "phase",
        () => c.phase ?? 0,
        (v) => (c.phase = v),
        0.2,
      );
      if (!c.pickupLift) {
        if (!isNightworksSurface(c.dkind))
          num("spin °/s", () => c.spin ?? 0, v => {
            if (v === 0) delete c.spin; else c.spin = THREE.MathUtils.clamp(v, -180, 180);
          }, 5);
        togglePlatform("orbit", "orbit");
        if (c.orbit) {
          const axes = c.axis === "y" ? ["X", "Z"] : c.axis === "z" ? ["X", "Y"] : ["Y", "Z"];
          for (const i of [0, 1] as const) num("radius " + axes[i], () => c.orbit![i], v => {
            c.orbit![i] = THREE.MathUtils.clamp(v, 0, 120);
          }, .25);
        }
      }
      const period = document.createElement("div");
      period.className = "ed-clock-label";
      this.propsEl.appendChild(period);
      this.timingDisplay = () => {
        const speed = Math.abs(c.speed ?? .6), spin = Math.abs(c.spin ?? 0);
        const parts: string[] = [];
        if ((c.amp ?? 4) > 0 || c.orbit) parts.push(speed > 0 ?
          (2 * Math.PI / speed).toFixed(2) + (c.orbit ? " s per orbit" : " s per round trip") : "Travel paused");
        if (spin) parts.push((360 / spin).toFixed(2) + " s per spin");
        const label = parts.join(" · ") || "Stationary";
        if (period.textContent !== label) period.textContent = label;
      };
      this.timingDisplay(0);
      const motion = document.createElement("div");
      motion.className = "ed-dim";
      motion.textContent = c.pickupLift ?
        "Set pickup floor Y to the floor where the rider waits. The panels open around the rider and close 0.5 m above the floor. Travel is half the rise. Drag the upper cyan handle to set the high stop." :
        "Double-click in a work view and drag cyan handles to resize travel. Path yaw turns travel independently of the deck. Travel is metres each way. Speed is radians/s and phase is radians. " +
        (c.orbit ? "Orbit adds motion on the other two axes. Set travel to 0 for a flat ellipse. Negative speed reverses it." :
          "Set travel to 0 for a stationary deck. Spin turns the deck about its centre.");
      this.propsEl.appendChild(motion);
      const litBtn = document.createElement("button");
      litBtn.className = "ed-btn";
      litBtn.textContent = c.lit ? "burning: ON" : "burning: off";
      litBtn.title =
        "warm iron deck with a brazier riding it — the platform carries its own light through a dark level";
      litBtn.addEventListener("click", () => {
        flags.lit?.set(!c.lit);
        this.commit();
        this.renderProps();
      });
      if (flags.lit) this.propsEl.appendChild(litBtn);
    } else if (c.t === "firetiki") {
      num("fire reach",()=>c.range??7.1,v=>c.range=Math.max(1,Math.min(16,v)),.2);
      num("cycle seconds",()=>c.cycle??7.8,v=>c.cycle=Math.max(4,Math.min(30,v)),.2);
      num("phase seconds",()=>c.phase??0,v=>c.phase=v,.2);
      num("turn arc",()=>c.amp??28,v=>c.amp=Math.max(0,Math.min(60,v)),2);
    } else if (c.t === "torch") {
      triggerRows();
      num(
        "post height",
        () => c.rise ?? 2.2,
        (v) => (c.rise = Math.max(0, v)),
        0.2,
      );
      num(
        "flame size",
        () => c.w ?? 1,
        (v) => (c.w = Math.max(0.2, v)),
        0.1,
      );
      const flame = document.createElement("select");
      flame.className = "ed-select";
      for (const kind of ["", ...LAB_FIRES]) {
        const o = document.createElement("option");
        o.value = kind;
        o.textContent = kind ? `fire lab: ${kind}` : "plain cones";
        o.selected = (c.fire ?? "") === kind;
        flame.appendChild(o);
      }
      flame.addEventListener("change", () => { if (flame.value) c.fire = flame.value as FireArrangement; else delete c.fire; this.commit(); });
      this.propsEl.appendChild(flame);
    } else if (c.t === "phasepad" || c.t === "slotstep") {
      sizeRow(0, "width");
      sizeRow(1, "thickness");
      sizeRow(2, c.t === "slotstep" ? "depth out of the wall" : "depth");
      num("yaw °", () => c.yaw ?? 0, value => this.setYaw(c, value), 15);
      settings("Timing");
      const clampSlide = () => {
        if (c.t === "slotstep" && c.slide !== undefined)
          c.slide = Math.min(c.slide, slotStepMaxSlide(c.cycle ?? 4, c.beats ?? 2));
      };
      // TURNS: the cycle is cut into equal turns and this step is solid (or
      // out of its slot) for one of them. Steps on one clock (same cycle and
      // phase) hand over in the same frame.
      num(
        "cycle (s)",
        () => c.cycle ?? 4,
        (v) => { c.cycle = Math.max(0.5, v); clampSlide(); },
        0.2,
      );
      num(
        "turns",
        () => c.beats ?? 2,
        (v) => {
          const beats = Math.round(Math.min(8, Math.max(2, v)));
          if (beats === 2) delete c.beats; else c.beats = beats;
          if ((c.beat ?? 0) >= beats) c.beat = beats - 1;
          clampSlide();
        },
        1,
      );
      num(
        "its turn",
        () => c.beat ?? 0,
        (v) => {
          const beat = Math.round(Math.min((c.beats ?? 2) - 1, Math.max(0, v)));
          if (beat === 0) delete c.beat; else c.beat = beat;
        },
        1,
      );
      num(
        "phase",
        () => c.phase ?? 0,
        (v) => (c.phase = ((v % 1) + 1) % 1),
        0.05,
      );
      const track = document.createElement("div");
      const cursor = document.createElement("i");
      const status = document.createElement("div");
      track.className = "ed-clock";
      track.appendChild(cursor);
      status.className = "ed-clock-label";
      this.propsEl.append(status, track);
      let lastShare: number | undefined;
      this.timingDisplay = time => {
        const cycle = c.cycle ?? 4, turns = c.beats ?? 2, turn = c.beat ?? 0;
        const { x, turn: active } = timedStepClock(time, cycle, c.phase ?? 0, turn, turns);
        const share = c.t === "phasepad" ? c.amp ?? 1 / turns : 1 / turns;
        const slide = c.t === "slotstep" ? c.slide ?? cycle / turns / 2 : 0;
        const lit = c.t === "phasepad" && c.amp === undefined ? active === turn : x < share;
        const state = slide ? (lit ? x * cycle < slide ? "Extending" : "Extended" :
          (x - share) * cycle < slide ? "Retracting" : "Withdrawn") : lit ? "Solid" : "Ghost";
        const label = state + " · turn " + turn + " · " + (share * cycle).toFixed(2) + " s of " + cycle + " s";
        if (status.textContent !== label) status.textContent = label;
        if (share !== lastShare) {
          track.style.background = "linear-gradient(to right, #468e73 " + (share * 100) + "%, #394961 0)";
          lastShare = share;
        }
        cursor.style.left = (100 * x) + "%";
      };
      this.timingDisplay(this.playtest?.level.platformTime ?? 0);
      const timing = document.createElement("div");
      timing.className = "ed-dim";
      timing.textContent = "Turns start at 0. Phase shifts the clock by a fraction of one cycle. Match cycle, turns and phase to alternate steps. " +
        (c.t === "slotstep" ? "The step withdraws toward local −Z. Place the rear edge at the face of a wall." :
          "A ghost has no collision. Lit share overrides the normal turn length.");
      this.propsEl.appendChild(timing);
      const nextTurn = document.createElement("button");
      nextTurn.className = "ed-btn";
      nextTurn.textContent = "Next turn";
      nextTurn.addEventListener("click", () => {
        c.beat = ((c.beat ?? 0) + 1) % (c.beats ?? 2);
        if (!c.beat) delete c.beat;
        this.commit();
        this.renderProps();
      });
      this.propsEl.appendChild(nextTurn);
      if (c.t === "phasepad") {
        // An on-share other than one turn would overlap (or leave a gap
        // before) the next turn's pad. It is for a pad that never hands over.
        togglePlatform("customLitShare", "lone pad: own lit share");
        if (c.amp !== undefined)
          num(
            "lit share",
            () => c.amp ?? 0.5,
            (v) => (c.amp = Math.min(0.9, Math.max(0.1, v))),
            0.05,
          );
      } else {
        num(
          "slide (s)",
          () => c.slide ?? (c.cycle ?? 4) / (c.beats ?? 2) / 2,
          (v) => (c.slide = Math.min(slotStepMaxSlide(c.cycle ?? 4, c.beats ?? 2), Math.max(0.1, v))),
          0.1,
        );
        const reset = document.createElement("button");
        reset.className = "ed-btn";
        reset.textContent = "Auto slide · half a turn";
        reset.title = "Reset slide time and follow changes to the cycle and turn count";
        reset.addEventListener("click", () => {
          if (c.slide === undefined) return;
          flags.autoSlide!.set(true);
          this.commit();
          this.renderProps();
        });
        this.propsEl.appendChild(reset);
        colorRow();
      }
    } else if (c.t === "bolt" && c.bolt) {
      const bolt = c.bolt;
      triggerRows();
      num("ring radius (0: none)", () => bolt.mark ?? 0, v => { if (v < .5) { delete bolt.mark; delete bolt.warn; delete bolt.wire; } else bolt.mark = Math.min(12, v); }, 0.1);
      num("light 0–1", () => lightOf(bolt), v => (bolt.flash = THREE.MathUtils.clamp(v, 0, 1)), 0.05);
      num("lit for (s)", () => bolt.seconds ?? .62, v => (bolt.seconds = THREE.MathUtils.clamp(v, .3, 2)), 0.05);
      if (bolt.mark !== undefined) num("warning seconds", () => bolt.warn ?? (c.cue ? -1 : 1), v => {
        if (v < 0) delete bolt.warn;
        else bolt.warn = Math.min(5,v);
      }, .1);
      if (bolt.every !== undefined) {
        num("every (s)", () => bolt.every!, v => (bolt.every = THREE.MathUtils.clamp(v, 1.5, 60)), 0.1);
        num("phase seconds", () => bolt.phase ?? 0, v => bolt.phase = THREE.MathUtils.clamp(v,0,60), .1);
        num("wake distance", () => bolt.reach ?? 0, v => {
          if (v <= 0) delete bolt.reach;
          else bolt.reach = THREE.MathUtils.clamp(v,10,600);
        });
        help("A positive wake distance starts a local timer on approach. Zero uses the course clock.");
      } else if (bolt.mark !== undefined) help("Set warning seconds to −1 for a ring that brightens on approach.");
    } else if (c.t === "stone") {
      triggerRows();
      choiceRow("patrolAxis", "patrol axis", { x: "X", z: "Z" });
      if (!c.cue) num(
        "patrol ±",
        () => c.range ?? 20,
        (v) => (c.range = Math.max(1, v)),
        1,
      );
      num(
        "speed",
        () => c.speed ?? (c.cue ? 20 : 6),
        (v) => (c.speed = Math.max(c.cue ? .1 : 0, v)),
        0.5,
      );
      num(
        "radius",
        () => c.radius ?? (c.cue ? 4 : 0.9),
        (v) => (c.radius = Math.max(0.2, v)),
        0.1,
      );
      if (c.cue) nodeRows();
    } else if (c.t === "pendulum") {
      num(
        "arm len",
        () => c.len ?? 5,
        (v) => (c.len = Math.max(1, v)),
      );
      num(
        "swing amp",
        () => c.amp ?? 1.0,
        (v) => (c.amp = Math.max(0.1, v)),
        0.1,
      );
      num(
        "speed",
        () => c.speed ?? 1.6,
        (v) => (c.speed = Math.max(0.2, v)),
        0.1,
      );
      num(
        "phase",
        () => c.phase ?? 0,
        (v) => (c.phase = v),
        0.2,
      );
      num(
        "yaw °",
        () => c.yaw ?? 0,
        (v) => (c.yaw = v),
        15,
      ); // spins the whole gallows + swing plane
    } else if (c.t === "ladder" || c.t === "ropeladder" || c.t === "rigging") {
      settings(c.t === "rigging" ? "Climbing net" : "Ladder");
      help(elementPresets[c.t].hint);
      num("length", () => c.len ?? LADDER.length, (v) => (c.len = THREE.MathUtils.clamp(v, LADDER.min, LADDER.max)));
      if (c.t === "rigging") {
        num("width", () => c.w ?? RIGGING.width,
          (v) => (c.w = THREE.MathUtils.clamp(v, RIGGING.minWidth, RIGGING.maxWidth)), .1);
      }
      num("yaw °", () => c.yaw ?? 0, (v) => (c.yaw = v), 15);
      if (c.t !== "ladder") {
        const net = c.t === "rigging";
        num("swing amp", () => c.amp ?? (net ? RIGGING.swing : LADDER.swing),
          (v) => (c.amp = THREE.MathUtils.clamp(v, net ? 0 : .01, LADDER.maxSwing)), .01);
        num("speed", () => c.speed ?? 0, (v) => (c.speed = THREE.MathUtils.clamp(v, 0, LADDER.maxSpeed)), .1);
        num("phase", () => c.phase ?? 0, (v) => (c.phase = v), .2);
      }
    } else if (c.t === "ropeswing") {
      settings("Swing");
      help("XYZ marks the anchor. Swing amplitude and phase are in radians. Speed 0 uses the natural pendulum for this length.");
      num(
        "rope len",
        () => c.len ?? 6,
        (v) => (c.len = Math.max(2, v)),
      );
      num(
        "swing amp",
        () => c.amp ?? 0.85,
        (v) => (c.amp = Math.max(0.1, v)),
        0.05,
      );
      num(
        "speed",
        () => c.speed ?? 0,
        (v) => (c.speed = Math.max(0, v)),
        0.1,
      ); // 0 = natural pendulum for the length
      num(
        "phase",
        () => c.phase ?? 0,
        (v) => (c.phase = v),
        0.2,
      );
      num(
        "yaw °",
        () => c.yaw ?? 0,
        (v) => (c.yaw = v),
        15,
      ); // spins the swing plane
      // ferry range > 0 sends the whole anchor TRAVELLING on its own cycle —
      // a swing that also carries you across a gap
      travelAxis();
      togglePlatform("reverseTravel", "reverse travel");
      help("Ferry range moves the anchor along the chosen axis. Zero keeps it in place.");
      num(
        "ferry range",
        () => c.range ?? 0,
        (v) => (c.range = Math.max(0, v)),
        0.5,
      );
      num(
        "ferry speed",
        () => c.cycle ?? 0.5,
        (v) => (c.cycle = Math.max(0, v)),
        0.05,
      );
      num("ferry phase", () => c.travelPhase ?? c.phase ?? 0,
        value => { c.travelPhase = value; }, 0.2);
    }
    const row = document.createElement("div");
    row.className = "ed-grid";
    // One implementation for single and multi-selection rotation; path nodes,
    // yaw, travel axes, portal destinations, zones and sparse size defaults
    // must all obey the same transform contract.
    const rotatable = new Set<CustomComponent["t"]>([
      "platform", "thorn", "ramp", "rail", "trickrail", "wall", "pit", "crumble", "spinbridge",
      "rock", "pendulum", "ropeswing", "ladder", "ropeladder", "rigging", "enemy", "gate", "vertramp", "rope",
      "trampoline", "speedpad", "trickgate", "returnportal", "grindosaurus",
      "decor", "crusher", "mover", "conveyor", "phasepad", "slotstep", "zone", "stone",
      "terrain", "woodpath", "wallpath", "worldmap", "bonusplatform", "tumblezone", "coastwall", "mesh",
    ]);
    if (rotatable.has(c.t) && !c.loopSide && !(c.t === "zone" && (c.sideOn || c.laneTurn))) {
      const rot = document.createElement("button");
      rot.className = "ed-btn";
      rot.textContent = "rotate 90°";
      rot.addEventListener("click", () => this.rotateSelection(90));
      row.appendChild(rot);
    }
    const dup = document.createElement("button");
    dup.className = "ed-btn";
    dup.textContent = "duplicate";
    dup.addEventListener("click", () => this.duplicateSelected());
    const cpy = document.createElement("button");
    cpy.className = "ed-btn";
    cpy.textContent = "copy ⌘C";
    cpy.addEventListener("click", () => this.copySelected());
    const del = document.createElement("button");
    del.className = "ed-btn ed-danger";
    del.textContent = "delete";
    del.addEventListener("click", () => this.deleteSelected());
    row.appendChild(dup);
    row.appendChild(cpy);
    row.appendChild(del);
    this.propsEl.appendChild(row);
  }

  private injectStyle(): void {
    const css = document.createElement("style");
    css.textContent = `
      .ed-panel {
        position: fixed; right: 10px; top: 10px; bottom: 10px; width: 228px;
        overflow: hidden; flex-direction: column; z-index: 60; padding: 10px;
        font: 11px ui-monospace, Menlo, Consolas, monospace; color: #cdd6e4;
        background: rgba(16, 20, 30, 0.92); border: 1px solid #3a4152;
        border-radius: 10px;
      }
      .ed-panel > * { flex-shrink: 0; }
      .ed-views .ed-inspect-play { width: auto; padding: 0 10px; }
      .ed-course { color: #cdd6e4; overflow-wrap: anywhere; margin-bottom: 4px; }
      .ed-api { font-size: 10px; color: #9fb0c8; margin-bottom: 6px; }
      .ed-api code { color: #b5faff; font: inherit; }
      .ed-save-play { margin-top: 8px; width: 100%; }
      .ed-panel:not([data-playtest]) :is(.ed-save-play, .ed-play-find, .ed-live) { display: none; }
      .ed-panel .ed-play-find { margin-bottom: 6px; }
      .ed-panel[data-playtest] .ed-save-play:enabled { background: #244934; border-color: #4e966b; color: #adffca; }
      .ed-panel[data-playtest] { overflow-y: auto; }
      .ed-panel[data-view="player"] { right: 36px; }
      .ed-panel[data-playtest] > .ed-title::after { content: " · LIVE"; color: #abbdcf; }
      .ed-panel[data-playtest] .ed-selhead { overflow-wrap: anywhere; }
      .ed-panel[data-placing] :is(.ed-live-add, .ed-play-find, .ed-pane),
      .ed-panel:not([data-placing]) .ed-live-form { display: none !important; }
      .ed-live .ed-live-add, .ed-live-form .ed-confirm { color: #b5faff; border-color: #4499b8; background: #163441; width: 100%; }
      .ed-live-state { font-size: 10px; color: #abecbf; margin: 0 0 7px; }
      .ed-live-state[data-saved="false"] { color: #ffdc8b; }
      .ed-panel[data-placing] .ed-live-state { color: #b5faff; }
      .ed-live-state[data-render="not drawn"] { color: #ffbb92; }
      .ed-live-form { display: grid; gap: 8px; }
      .ed-live-form > label { display: flex; align-items: center; gap: 5px; }
      .ed-live-xyz { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; }
      .ed-live-xyz input {
        display: block; box-sizing: border-box; width: 100%; background: #101622;
        border: 1px solid #3a4152; border-radius: 4px; color: #e6edf8; font: inherit; padding: 3px;
      }
      .ed-live-aim {
        position: fixed; top: 0; left: 0; z-index: 59; pointer-events: none;
        padding: 10px 0 0 12px; color: #b5faff; font: bold 12px ui-monospace, monospace;
        text-shadow: 0 1px 2px black, 0 0 4px black;
      }
      .ed-live-aim::before {
        content: ""; position: absolute; top: -7px; left: -7px; width: 10px; height: 10px;
        border-radius: 50%; border: 2px solid #b5faff; box-shadow: 0 0 3px 1px #112434;
      }
      .ed-panel[data-playtest] .ed-row { min-height: 26px; }
      .ed-panel[data-playtest] input:not([type=checkbox]) { min-height: 25px; }
      .ed-panel .ed-row:has(> input[type=checkbox]) { grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
      .ed-panel .ed-row:has(> input[type=checkbox]) label[for] { cursor: pointer; padding: 4px 0; }
      .ed-panel .ed-row:has(> input[type=checkbox]):hover label { color: #ddf9ff; }
      .ed-panel .ed-row input[type=checkbox] { margin: 2px 4px 2px 0; cursor: pointer; width: 16px; height: 16px; accent-color: #58e08a; }
      .ed-panel[data-playtest] .ed-props:not(:empty)::after { content: "Enter a value, ±%, +=, −=, *= or /="; display: block; font-size: 10px; color: #afc1d6; margin-top: 6px; }
      .ed-panel > .ed-pane { flex: 1 1 auto; min-height: 0; overflow-y: auto; overflow-x: hidden; padding-right: 4px; }
      .ed-panel .ed-row > input, .ed-panel .ed-row > select, .ed-select { box-sizing: border-box; min-width: 0; }
      .ed-title { font-weight: bold; letter-spacing: 1px; color: #58e08a; margin-bottom: 8px; }
      .ed-ptabs { display: flex; gap: 4px; margin-bottom: 6px; }
      .ed-ptab {
        flex: 1; font: 9px ui-monospace, Menlo, Consolas, monospace; letter-spacing: 1px;
        background: #141a26; color: #7c8aa6; border: 1px solid #2a3142;
        border-radius: 6px; padding: 5px 4px; cursor: pointer;
      }
      .ed-ptab-on { background: #1c2a22; color: #58e08a; border-color: #2f6a48; }
      .ed-sect { color: #8fa2c0; letter-spacing: 1px; font-size: 10px; margin: 10px 0 4px; border-bottom: 1px solid #2a3142; padding-bottom: 2px; }
      .ed-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
      .ed-btn {
        font: 10px ui-monospace, Menlo, Consolas, monospace;
        background: #1c2230; color: #9fb0c8; border: 1px solid #3a4152;
        border-radius: 6px; padding: 5px 4px; cursor: pointer;
      }
      .ed-palbtn {
        display: flex; align-items: center; gap: 6px; text-align: left;
        padding: 3px 6px;
      }
      .ed-palbtn canvas { flex: 0 0 18px; image-rendering: pixelated; }
      .ed-row input[type=color] { padding: 0; height: 22px; }
      .ed-danger { color: #ff8484; }
      .ed-btn:disabled { opacity: .4; cursor: default; }
      .ed-history { margin-bottom: 8px; }
      .ed-status { font-size: 10px; line-height: 1.5; max-height: 4.5em; overflow-y: auto; color: #b2d9c1; overflow-wrap: anywhere; padding: 6px; margin-bottom: 6px; border-left: 2px solid #58a978; background: #17251f; }
      .ed-status:empty { display: none; }
      .ed-status[data-error="1"] { color: #ffc8af; border-color: #ff9870; background: #30211d; }

      .ed-search { box-sizing: border-box; width: 100%; padding: 6px; background: #101622; color: #e6edf8; border: 1px solid #3a4152; border-radius: 5px; }

      .ed-environment { margin: 10px 0; border: 1px solid #3a4152; border-radius: 6px; padding: 6px; }
      .ed-environment summary { cursor: pointer; color: #9edab7; line-height: 1.5; }
      .ed-environment > .ed-btn { margin: 3px 2px 3px 0; }
      .ed-environment select { min-width: 0; max-width: 135px; }
      .ed-environment select.ed-jump { position: sticky; top: 0; z-index: 3; display: block; width: 100%; max-width: none;
        margin: 6px 0; border-color: #417889; background-color: #142736; color: #b6efff; }
      .ed-environment > :is(.ed-sect, .ed-row, .ed-btn, .ed-select) { scroll-margin-top: 44px; }
      .ed-row label { cursor: default; }

      .ed-test { width: 100%; margin-top: 10px; color: #58e08a; font-weight: bold; padding: 8px; }
      .ed-row { display: grid; grid-template-columns: 80px 1fr; gap: 6px; align-items: center; margin: 3px 0; }
      .ed-row label { color: #9fb0c8; }
      .ed-row input, .ed-row select, .ed-select {
        width: 100%; font: 11px ui-monospace, Menlo, Consolas, monospace;
        background: #10141e; color: #d5e0f0; border: 1px solid #3a4152;
        border-radius: 4px; padding: 3px 5px;
      }
      .ed-selhead { color: #ffd75e; margin: 4px 0; }
      .ed-jump { float: right; margin: 0 0 2px 5px; padding: 1px 5px; cursor: pointer;
        border: 1px solid #35576c; border-radius: 4px; background: #142d39; color: #a3e8ff; font: inherit; font-size: 10px; }
      .ed-jump:hover, .ed-jump:focus-visible { border-color: #67e5ff; color: white; }
      .ed-mechanism { color: #a3e8ff; scroll-margin-top: 4px; }
      .ed-clock-label { margin: 9px 0 5px; color: #cde0f2; font-variant-numeric: tabular-nums; }
      .ed-clock { height: 8px; border-radius: 3px; position: relative; }
      .ed-clock i { position: absolute; width: 2px; height: 14px; top: -3px; background: #fff; }
      .ed-dim { color: #6b7890; margin-top: 8px; line-height: 1.5; }
      .ed-props .ed-dim, .ed-live-form .ed-dim { color: #a2b3c9; }
      .ed-sellist { margin: 0 0 6px; }
      /* editing: the play HUD gets out of the tools' way (build stamp stays) */
      body.ed-active .side-wrap,
      body.ed-active [data-crt-guest-panel-host],
      body.ed-active [data-render-quality-panel-host],
      body.ed-active [data-skateboard-panel-host],
      body.ed-active [data-spin-panel-host],
      body.ed-active visual-treatment-panel { display: none !important; }
      body.ed-active [class^="hud-"]:not(.hud-build),
      body.ed-active [class*=" hud-"]:not(.hud-build) { display: none !important; }
      .ed-tabs {
        position: fixed; left: 10px; top: 120px; z-index: 60;
        display: flex; flex-direction: column; gap: 6px;
      }
      .ed-tab {
        font: 10px ui-monospace, Menlo, Consolas, monospace;
        background: rgba(16, 20, 30, 0.92); color: #9fb0c8;
        border: 1px solid #3a4152; border-radius: 8px; cursor: pointer;
        padding: 7px 6px; display: flex; flex-direction: column;
        align-items: center; gap: 3px; width: 44px;
      }
      .ed-tab span { letter-spacing: 1px; font-size: 8px; }
      .ed-tab-on { background: #1c2a22; color: #58e08a; border-color: #2f6a48; }
      .ed-pop {
        position: fixed; left: 62px; top: 120px; z-index: 60; width: 212px;
        max-height: calc(100vh - 190px); overflow-y: auto; padding: 10px;
        font: 11px ui-monospace, Menlo, Consolas, monospace; color: #cdd6e4;
        background: rgba(16, 20, 30, 0.94); border: 1px solid #3a4152;
        border-radius: 10px;
      }
      .ed-views {
        position: fixed; left: 10px; bottom: 26px; z-index: 60;
        display: flex; gap: 5px;
      }
      .ed-viewbtn {
        font: bold 11px ui-monospace, Menlo, Consolas, monospace;
        background: rgba(16, 20, 30, 0.92); color: #9fb0c8;
        border: 1px solid #3a4152; border-radius: 7px; cursor: pointer;
        width: 30px; height: 26px;
      }
      .ed-viewbtn-on { background: #58e08a !important; color: #0b0f1a !important; }
      .ed-layerrow {
        display: flex; align-items: center; gap: 4px; margin: 2px 0;
        padding: 2px 3px; border-radius: 5px;
      }
      .ed-layer-sel { background: rgba(88, 224, 138, 0.12); }
      .ed-grouprow { border-top: 1px solid rgba(58, 65, 82, 0.5); }
      .ed-groupname { color: #8fd4ff; }
      .ed-caret { width: 14px; }
      .ed-lockon { opacity: 1; color: #ffd75e; }
      .ed-lbtn {
        font: 10px ui-monospace, Menlo, Consolas, monospace;
        background: none; border: none; color: #9fb0c8; cursor: pointer;
        padding: 1px 2px;
      }
      .ed-layername {
        flex: 1; text-align: left; font: 11px ui-monospace, Menlo, Consolas, monospace;
        background: none; border: none; color: #cdd6e4; cursor: pointer; padding: 2px;
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      .ed-layername-input {
        flex: 1; font: 11px ui-monospace, Menlo, Consolas, monospace;
        background: #10141e; color: #d5e0f0; border: 1px solid #3a4152;
        border-radius: 4px; padding: 1px 4px; min-width: 0;
      }
      .ed-layercount { color: #6b7890; font-size: 10px; }
      .ed-layers .ed-grid { margin-top: 4px; }
      .ed-marquee {
        position: fixed; display: none; z-index: 55; pointer-events: none;
        border: 1px dashed #58e08a; background: rgba(88, 224, 138, 0.10);
        border-radius: 2px;
      }
      /* ---- mouse-only states ---------------------------------------------
         Gated for the same reason as the HUD's: a tap on iOS leaves a faked
         hover behind, which read as every button in here staying selected. */
      @media (max-width: 720px) {
        .ed-panel, .ed-pop {
          left: 62px; right: 10px; bottom: 64px; top: auto; width: auto;
          max-height: 52vh; max-height: 52dvh;
        }
        .ed-panel { height: 52vh; height: 52dvh; }
        .ed-tabs { top: 10px; }
        .ed-viewbtn { min-width: 34px; min-height: 32px; }
      }
      @media (max-height: 500px) and (max-width: 720px) {
        .ed-panel, .ed-pop { top: 10px; bottom: 56px; height: auto; max-height: none; }
      }
      @media (pointer: coarse) {
        .ed-row input, .ed-row select, .ed-select, .ed-search { font-size: 16px; }
        .ed-btn, .ed-layername, .ed-lbtn { min-height: 32px; }
      }
      @media (hover: hover) {
        .ed-ptab:hover { color: #cdd6e4; }
        .ed-btn:hover { background: #262e42; color: #d5e0f0; }
        .ed-tab:hover { background: #262e42; color: #d5e0f0; }
        .ed-viewbtn:hover { background: #262e42; color: #58e08a; }
        .ed-lbtn:hover { color: #d5e0f0; }
      }
    `;
    document.head.appendChild(css);
  }
}
