import { isPlatformPreset, makePlatform, placementOffset, platformControls, platformFlags, platformPresets,
  type PlatformPreset } from './editorPlatforms';
import { elementControls, elementChoices, elementFlags } from './editorElementControls';
import { isDeckBlock } from './editorCues';
import { elementPreview } from './editorElementPreview';
import { elementKey, elementPresets, elementType, pieceSearch, isElementPreset, makeEnemy, type ElementPreset } from './editorElements';
import * as THREE from 'three';
import { CRATE_SIZE } from './crateDimensions';
import { ENEMY_NAMES } from './enemies/catalog';
import { ENEMY_KINDS } from './enemies/types';
import { COLOURED_GEMS } from './colouredGems';
import { buildBendyWallGeometry, type Crate, type CustomComponent, type CustomLevelData, type Level } from './level';
import type { Player } from './player';

export type EditorTarget = number | 'selected' | 'here' | 'ahead' | 'pointer' | { x: number; y: number };
export type EditorValues = Record<string, string | number | boolean>;
export type EditorView = 'player' | '3d' | 'x' | 'y' | 'z';

export const liveCrates = {
  wood: 'Wood crate', tnt: 'TNT crate', nitro: 'Nitro crate', life: 'Extra life crate',
  multihit: '5-hit crate', bouncy: 'Arrow crate', metalbounce: 'Metal arrow crate',
  metal: 'Metal crate', empty: 'Empty crate',
};
export function liveCrateKind(value: unknown): value is keyof typeof liveCrates {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(liveCrates, value);
}
export function switchKind(kind: unknown): kind is 'bang' | 'nitrobang' {
  return kind === 'bang' || kind === 'nitrobang';
}
export interface Placement {
  type: 'crate' | PlatformPreset | ElementPreset;
  kind?: keyof typeof liveCrates | 'bang' | 'nitrobang';
  foe?: CustomComponent['foe'];
  at?: 'near' | 'rider' | 'pointer';
  x?: number;
  y?: number;
  z?: number;
  snap?: boolean;
}
export type PointerSample = { x: number; y: number; overCanvas: boolean; canvas?: { x: number; y: number } };
type Point = CustomComponent['p'];

export function pieceLabel(c: CustomComponent): string {
  if (c.t === 'crate' && !switchKind(c.kind)) {
    const name = liveCrates[(c.kind ?? 'wood') as keyof typeof liveCrates] ?? c.kind + ' crate';
    return c.drift ? name + ' · floating on tide ' + c.drift.pool : c.outline ? name + ' · outline' : name;
  }
  const element = elementType(c);
  if (element) {
    const name = elementPresets[element].label;
    if (c.t === 'enemy') return name + ' · ' + ENEMY_NAMES[c.foe ?? 'grunt'];
    if (c.t === 'colouredgem' && c.gemColour) return name + ' · ' + COLOURED_GEMS[c.gemColour].label;
    return name;
  }
  if (c.t === 'wall' && c.invisible) return platformPresets.invisibleWall.label;
  if (c.t === 'platform' && c.tex === 'ice') return platformPresets.ice.label;
  if (c.t === 'mover') {
    if (c.pickupLift) return platformPresets.pickupLift.label;
    if (c.lit) return (c.axis === 'y' ? platformPresets.fireLift : platformPresets.fireFerry).label;
    if (c.orbit) return platformPresets.orbit.label;
    if (c.spin && c.amp === 0) return platformPresets.turntable.label;
    if (c.axis === 'y') return platformPresets.lift.label;
    if (c.s && c.s[1] > Math.min(c.s[0], c.s[2]) && c.edgeGrinding === false) return platformPresets.movingWall.label;
  }
  return isPlatformPreset(c.t) ? platformPresets[c.t].label : c.t;
}

/** Same arithmetic in the inspector and page API. Bare numbers (including
 * negatives) are absolute. No eval, arbitrary paths or partial parses. */
export function editorNumber(input: string | number, current: number): number {
  if (typeof input === 'number') return input;
  if (typeof input !== 'string') return NaN;
  const match = /^(\+=|-=|\*=|\/=)?\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(%)?$/i.exec(input.trim().replace(/−/g, '-'));
  if (!match) return NaN;
  const [, op, raw, percent] = match;
  let n = Number(raw);
  if (percent) {
    if (op === '*=' || op === '/=') return NaN;
    n *= current / 100;
    if (!op && /^[+-]/.test(raw)) return current + n;
  }
  switch (op) {
    case '+=': return current + n;
    case '-=': return current - n;
    case '*=': return current * n;
    case '/=': return current / n;
    default: return n;
  }
}

export function editorField(label: string): string {
  if (label === 'fire reach (m)') return 'fireRange';
  if (label === 'spin °/s') return 'spin';
  if (label === 'cycle (s)') return 'cycle';
  if (label === 'return (s)') return 'returnSeconds';
  if (label === 'slide (s)') return 'slide';
  return label.replace(/ °$/, '').replace(/ (\w)/g, (_, c: string) => c.toUpperCase());
}

// Retain the original numeric field keys for v2 clients. Also accept the
// short names used by the other decks and the inspector's switch labels.
export function platformAliases(c: CustomComponent): Record<string, string> {
  switch (c.t) {
    case 'crate': return Object.fromEntries(Array.from({length: 7}, (_, i) =>
      ['x','z'].map(axis => ['stop' + (i+2) + axis.toUpperCase(), editorField('stop ' + (i+2) + ' Δ' + axis)]),
    ).flat());
    case 'colouredgem': return { gemColor: 'gemColour' };
    case 'gate': return { width: 'openingWidth' };
    case 'woodpath': return { width: 'defaultWidth', supportBaseY: 'supportFootY', structure: 'structureStyle',
      baySpacing: 'scaffoldBay', spacing: 'plankSpacing' };
    case 'returnportal': return { yaw: 'entranceYaw' };
    case 'grindosaurus': return { range: 'patrol ±', speed: 'patrolSpeed', yaw: 'patrolYaw', coverage: 'requiredCoverage' };
    case 'coastwall': return { w: 'thickness', rise: 'height' };
    case 'bolt': return { mark: editorField('ring radius (0: none)'), flash: editorField('light 0–1'), seconds: editorField('lit for (s)'),
      delay: 'delay (s)', every: 'every (s)', phase: 'phaseSeconds', reach: 'wakeDistance', warn: 'warningSeconds' };
    case 'torch': return { delay: 'delay (s)' };
    case 'stone': return { delay: 'delay (s)', axis: 'patrolAxis', range: 'patrol ±', 'patrol ±z': 'patrol ±' };
    case 'enemy': return { wake: 'wakesWithinM', phase: 'roundBegunS', cycle: 'roundS',
      windup: editorField('windup s (0 = default)'), recovery: editorField('recovery s (0 = default)') };
    case 'ladder': case 'ropeladder': case 'rigging': return { len: 'length', swing: 'swingAmp', amplitude: 'swingAmp' };
    case 'ropeswing': return { length: 'ropeLen', len: 'ropeLen', swing: 'swingAmp', amplitude: 'swingAmp',
      travel: 'ferryRange', range: 'ferryRange', travelSpeed: 'ferrySpeed', travelPhase: 'ferryPhase', travelAxis: 'axis', ferryAxis: 'axis' };
    case 'rope': return { breakTime: 'breakSecs', breakSeconds: 'breakSecs', len: 'length' };
    case 'rail': return { travelAxis: 'axis', turnSpeed: editorField('turn °/s'), drive: 'driveM/s', settle: 'settleM/s²', wobble: 'balanceWobble', len: 'length' };
    case 'zone': return { direction: 'dir' };
    case 'camnode': return c.cameraView ? { yaw: 'viewYaw', radius: 'blendDistance',
      width: 'viewWidth', height: 'viewHeight', depth: 'viewDepth',
      cameraFov: editorField('vertical FOV'), cameraAspect: 'frameAspect',
      cameraFollowDistance: 'followDistance', cameraFollowTargetHeight: 'targetHeight',
      cameraFollowLead: 'lookAhead', cameraFollowAcross: 'followAcross' } : { radius: 'cornerRadius' };
    case 'vertramp': return { radius: 'wallRadius', shape: 'vkind', copingRails: 'rails', boardOnly: 'fatalOnFoot' };
    case 'mesh':
      if (c.cue) return { delay: 'delay (s)', shake: 'shakeSeconds', seconds: 'moveSeconds',
        burst: 'burstSpeed', lasts: 'solidSeconds', back: 'leaveSeconds', groundSpeedLimit: editorField('soft ground pace (m/s)') };
      if (c.loopRadius !== undefined) return { radius: 'loopRadius', width: 'loopWidth', offset: 'loopExitOffset', loopOffset: 'loopExitOffset', profile: 'loopKind' };
      if (c.swimDepth !== undefined || c.materialStyle === 'water' || c.materialStyle === 'jungle-stream') return { depth: 'waterDepth', tideRise: 'tideRiseM', wake: 'wakeRangeM',
        low: 'lowHoldS', high: 'highHoldS', travel: editorField('rise / fall s'),
        flowX: editorField('flow x m/s'), flowZ: editorField('flow z m/s') };
      return { groundSpeedLimit: editorField('soft ground pace (m/s)'), pace: editorField('soft ground pace (m/s)') };
    case 'platform': return { ...(c.bridgeSpan && { length: 'depth' }), groundSpeedLimit: editorField('soft ground pace (m/s)'), pace: editorField('soft ground pace (m/s)') };
    case 'conveyor': return { travelAxis: 'axis', speed: 'speedM/s', crateChutes: 'chutes' };
    case 'mover': return { travelAxis: 'axis', pickupPanels: 'pickupLift', burning: 'lit', bounce: 'bounceM/s' };
    case 'slotstep': return { depth: 'depthOutOfTheWall' };
    case 'wall': return { noWallrides: 'containment' };
    case 'wallpath': return { solidCollision: 'solid', heightStart: 'startHeight', heightEnd: 'endHeight' };
    case 'spinbridge': return { openingTime: editorField('opening time (s)'), openDuration: editorField('open duration (s; 0 = latched)') };
    case 'trampoline': return { bounce: 'bounceM/s', heldJump: 'heldJump ×' };
    default: return {};
  }
}

/** Plan switches against an isolated piece before looking up the numeric
 * setters. The available axes, radii and lift controls depend on the final
 * configuration, never on the caller's object key order. */
export function planPlatformEdit(c: CustomComponent, values: EditorValues, data?: CustomLevelData) {
  const aliases = platformAliases(c);
  const inputs = new Map<string, EditorValues[string]>();
  for (const [name, value] of Object.entries(values)) {
    const key = Object.prototype.hasOwnProperty.call(aliases, name) ? aliases[name] : name;
    if (inputs.has(key)) throw new Error('Duplicate field ' + key);
    inputs.set(key, value);
  }
  // Translation carries linked world-space anchors. Apply any explicit
  // overrides to those anchors after the move, in either input order.
  if (inputs.has('x') || inputs.has('y') || inputs.has('z')) {
    for (const [key, value] of [...inputs]) if (key !== 'x' && key !== 'y' && key !== 'z') {
      inputs.delete(key); inputs.set(key, value);
    }
  }
  if (c.cue && c.t === 'mesh') {
    // Rotation carries world-space offsets. Explicit trigger and motion
    // coordinates override it. Shake is bounded by the updated delay.
    for (const [key,value] of [...inputs]) if (!['x','y','z','yaw','delay (s)'].includes(key)) {
      inputs.delete(key); inputs.set(key,value);
    }
    if (inputs.has('solidSeconds') && !inputs.has('timedExit')) inputs.set('timedExit',true);
  }
  if (c.t === 'phasepad' || c.t === 'slotstep') {
    // A turn index and a slide duration are bounded by the new clock.
    // Reapply a fixed slide after both bounds change, even when an
    // intermediate, shorter turn would have clamped the previous value.
    if (c.t === 'slotstep' && inputs.get('autoSlide') !== true) {
      if (inputs.has('slide')) {
        if (!inputs.has('autoSlide')) inputs.set('autoSlide', false);
      } else if (c.slide !== undefined && inputs.has('turns') && inputs.has('cycle')) inputs.set('slide', c.slide);
    }
    for (const key of ['itsTurn', 'slide']) {
      if (!inputs.has(key)) continue;
      const value = inputs.get(key)!;
      inputs.delete(key);
      inputs.set(key, value);
    }
  }
  if (c.loopRadius !== undefined && inputs.has('loopExitOffset')) {
    const offset = inputs.get('loopExitOffset')!;
    inputs.delete('loopExitOffset');
    inputs.set('loopExitOffset', offset);
  }
  if (c.t === 'woodpath' && inputs.has('supportFootY') && !inputs.has('fixedFoot'))
    inputs.set('fixedFoot', true);
  if (c.t === 'wallpath' && inputs.get('glide') === true && !inputs.has('containment'))
    inputs.set('containment', true);
  if (inputs.get('fullWallContact') === true && !inputs.has('invisible')) inputs.set('invisible', true);
  if (c.t === 'platform' && c.stepDepth === undefined && inputs.has('stepDepth') && !inputs.has('stepBlock'))
    inputs.set('stepBlock', true);
  if (inputs.has('iceGrip') && !inputs.has('customIceGrip')) inputs.set('customIceGrip', true);
  if (inputs.has('slipGravity') && !inputs.has('gravitySlide')) inputs.set('gravitySlide', true);
  if (inputs.has(editorField('soft ground pace (m/s)')) && c.groundSpeedLimit === undefined &&
      !inputs.has('surface') && !inputs.has('sticky') && !inputs.has('slippery'))
    inputs.set('surface', c.tex === 'goo' ? 'sticky' : 'slow');
  const variation = c.t === 'thorn' && (inputs.has('seed') || inputs.has('color'));
  if (!variation && !inputs.has('axis') && ![...platformFlags, ...elementFlags, ...elementChoices].some(key => inputs.has(key)))
    return { inputs };
  if (['surface','slippery','sticky'].filter(key => inputs.has(key)).length > 1)
    throw new Error('Choose one floor behavior');
  if (inputs.get('lethal') === true && inputs.get('outOfBounds') === true)
    throw new Error('Choose either lethal contact or a safe return');
  if (inputs.has('loopKind') && inputs.has('loopSide')) throw new Error('Choose one loop profile');
  if (inputs.get('autoSlide') === true && inputs.has('slide'))
    throw new Error('Choose automatic slide or a slide duration');
  const draft = structuredClone(c);
  let changed = false;
  if (variation && inputs.has('color')) {
    const color = inputs.get('color');
    if (typeof color !== 'string' || !/^#[a-f\d]{6}$/i.test(color)) throw new Error('Choose a #rrggbb glow color');
    if (color !== c.color) { draft.color = color; changed = true; }
    inputs.delete('color');
  }
  if (variation && inputs.has('seed')) {
    const value = inputs.get('seed');
    if (value === '') delete draft.seed;
    else {
      if (typeof value !== 'string' && typeof value !== 'number') throw new Error('Choose a numeric seed');
      const n = editorNumber(value, c.seed ?? 0);
      if (!Number.isInteger(n) || Math.abs(n) > 100000) throw new Error('Seed must be an integer from -100000 to 100000');
      draft.seed = n;
    }
    if (c.seed !== draft.seed) changed = true;
    inputs.delete('seed');
  }
  const applyElementFlag = (key: typeof elementFlags[number]) => {
    if (!inputs.has(key)) return;
    const flag = elementControls(draft, data).flags[key], value = inputs.get(key);
    if (!flag) throw new Error('Unavailable control: ' + key);
    if (typeof value !== 'boolean') throw new Error('Expected true or false for ' + key);
    if (flag.value !== value) { flag.set(value); changed = true; }
    inputs.delete(key);
  };
  // Clear incompatible crate features before attaching a tide. A scenery
  // mesh must become a floor before choosing its contact or switch.
  for (const key of ['outline','strapped','concealed'] as const)
    if (inputs.get(key) === false && elementControls(draft, data).flags[key]) applyElementFlag(key);
  if (inputs.get('solidCollision') === true) applyElementFlag('solidCollision');
  if (inputs.get('solidCollision') === false && inputs.has('surface'))
    throw new Error('Choose solid collision before setting floor behaviour');
  for (const key of elementChoices) {
    if (!inputs.has(key)) continue;
    const choice = elementControls(draft, data).choices[key], input = inputs.get(key);
    const value = (key === 'landings' || key === 'tidePool' || key === 'minefieldTrap') && typeof input === 'number' ? String(input) : input;
    if (!choice || typeof value !== 'string' || !choice.choices.includes(value)) throw new Error('Invalid option for ' + key);
    if (choice.value !== value) { choice.set(value); changed = true; }
    inputs.delete(key);
  }
  for (const key of elementFlags) applyElementFlag(key);
  const apply = (key: typeof platformFlags[number]) => {
    if (!inputs.has(key)) return;
    const flag = platformControls(draft).flags[key], value = inputs.get(key);
    if (!flag) throw new Error('Unavailable control: ' + key);
    if (typeof value !== 'boolean') throw new Error('Expected true or false for ' + key);
    if (flag.value !== value) {
      flag.set(value);
      changed = true;
    }
    inputs.delete(key);
  };
  // A split lift has no axis or orbit control until its panels are removed.
  // In the other direction, set the route before checking panel eligibility.
  if (inputs.get('pickupLift') === false) apply('pickupLift');
  if (inputs.has('axis')) {
    const { axis } = platformControls(draft);
    if (!axis) throw new Error('Unavailable control: axis');
    if (axis.value !== inputs.get('axis')) {
      axis.set(inputs.get('axis'));
      changed = true;
    }
    inputs.delete('axis');
  }
  for (const key of platformFlags) if (key !== 'pickupLift') apply(key);
  apply('pickupLift');
  return { inputs, draft: changed ? draft : undefined };
}

// These are existing inspector fields. A field may be exposed during play
// only when every owner of its transform can follow it without a level load.
const position = ['x', 'y', 'z'];
function supported(c: Readonly<CustomComponent>, mesh: THREE.Mesh, crate?: Crate): string[] | undefined {
  if (c.lk || c.invisible || c.cue || c.turning || c.seen || c.bridgeSpan || c.outline || c.dkind || c.copies || c.wreck ||
      c.cloudRoad || c.shoreProfile || c.shoreSeaLevel !== undefined || c.artProxy || c.loopKind ||
      c.swimDepth !== undefined || c.outOfBounds || c.lethal ||
      c.burns || c.breakable || c.cameraCutaway || c.tide || mesh.userData.editorGhost || mesh.userData.noWaterShore ||
      mesh.userData.outOfBounds || (!mesh.visible && !crate) || !mesh.matrixAutoUpdate || (mesh as THREE.InstancedMesh).isInstancedMesh)
    return;
  // Crate art is a child of its real, invisible-material collision box.
  // Only the native box is a target. Leave scripted and wired boxes alone.
  if (c.t === 'crate' && crate && !crate.wasOutline && !crate.cargo && !c.drift && !c.strapped &&
      !crate.concealed && !crate.chute && !crate.afloat && liveCrateKind(c.kind ?? 'wood')) return position;
  if (c.t === 'mover' && mesh.userData.moverId !== undefined && !c.lit && !c.pickupLift &&
      c.bounce === undefined && !mesh.children.length && mesh.geometry.type === 'BoxGeometry')
    return [...position, 'width', 'thickness', 'depth', 'travel', 'speed', 'phase', 'yaw', 'spin', 'pathYaw'];
  if (c.t === 'phasepad' && mesh.userData.phasePad && mesh.geometry.type === 'BoxGeometry')
    return [...position, 'width', 'thickness', 'depth', 'yaw', 'cycle', 'turns', 'itsTurn', 'phase',
      ...(c.amp !== undefined ? ['litShare'] : [])];
  if (mesh.userData.solidDynamic || mesh.children.length) return;
  if (c.t === 'platform' || c.t === 'wall') {
    if (mesh.geometry.type !== (c.pts ? 'ExtrudeGeometry' : 'BoxGeometry')) return;
    const fields = c.pts ? [c.t === 'wall' ? 'height' : 'thickness'] : ['width', 'height', 'depth', 'yaw'];
    if (c.t === 'wall') fields.push('collisionHeight');
    if (c.stepDepth !== undefined) fields.push('stepDepth');
    return [...position, ...fields];
  }
  if (c.t === 'ramp' && mesh.userData.nativeRampDeck) return [...position, 'width', 'length', 'rise', 'yaw'];
  if (c.t === 'mesh' && !isDeckBlock(c) && !c.vert && !c.gravityTrack && !c.ridgeGrinding && c.loopRadius === undefined &&
      c.tex !== 'rally-cloth' && c.tex !== 'treehouse-canvas') return [...position, 'scaleX', 'scaleY', 'scaleZ', 'yaw'];
}

// History contains only changed transforms and new pieces. Never serialize
// the whole course on the input thread.
const dimensions = ['yaw', 'rise', 'len', 'w', 'collisionHeight', 'stepDepth', 'amp', 'speed', 'phase', 'spin', 'pathYaw', 'cycle', 'beats', 'beat'] as const;
type Transform = Pick<CustomComponent, 'p' | 's' | 'exactCrateY' | 'kind' | typeof dimensions[number]>;
function transform(c: Readonly<CustomComponent>): Transform {
  const out: Transform = { p: [...c.p] };
  if (c.t === 'crate' && c.kind !== undefined) out.kind = c.kind;
  if (c.s) out.s = [...c.s];
  if (c.exactCrateY) out.exactCrateY = true;
  for (const key of dimensions) if (c[key] !== undefined) out[key] = c[key];
  return out;
}

type Change = Transform & Partial<Pick<CustomComponent, 't'>>;
export type EditorSnapshot = string | { base: string; delta: string };
interface Target {
  mesh: THREE.Mesh;
  fields: string[];
  bounds: THREE.Box3;
  crate?: Crate;
  roots?: never;
  ahead?: boolean;
}
// Climbables, rails, pipes and triggers can have several rendered parts
// and a separate contact owner. An invisible rail has no mesh at all.
type Assembly = Omit<Target,'mesh'|'roots'> & {
  mesh: THREE.Object3D;
  roots: THREE.Object3D[];
  points?: THREE.Vector3[];
  fixed: boolean;
};

/** A lookup from the regular editor's component numbers to the running
 * simulation. The Editor owns selection, field setters, validation, saving
 * and undo in every camera view. */
export class PlaytestTargets {
  private readonly targets = new Map<number, Target>();
  // Pieces with multiple owners use the full validated commit. They still
  // participate in search, support selection and live bounds reporting.
  private readonly composite = new Map<number, Target | Assembly>();
  private readonly original = new Map<number, Transform>();
  private readonly changes = new Map<number, Change>();
  private readonly projection = new THREE.Matrix4();
  private readonly view = new THREE.Frustum();
  private readonly ray = new THREE.Raycaster();
  private readonly pickables: THREE.Object3D[] = [];
  private readonly added = new Set<number>();
  saved: string;
  constructor(readonly level: Level, readonly player: Player, private readonly onAdd?: (mesh: THREE.Mesh) => void,
      readonly base = '', private readonly capture = false) {
    this.saved = base;
    // A hand-built level forks on its first commit. Its captured component
    // numbers cannot be assumed to identify meshes in the original world.
    if (capture) return;
    const crates = new Map(level.crates.map(crate => [crate.mesh, crate]));
    const lines = new Map<THREE.Object3D, THREE.Vector3[]>(level.rails.map(rail => [rail.object, rail.points]));
    const seen = new Set<number>();
    for (const item of [...level.movers, ...level.crumbles, ...level.phasePads, ...level.slotSteps,
        ...level.spinBridges, ...level.conveyors]) {
      const mesh = item.mesh, i = mesh.userData.editorIdx;
      if (Number.isInteger(i)) this.composite.set(i, { mesh, fields: [], bounds: new THREE.Box3() });
    }
    for (const child of level.pickRoot.children) {
      const c = level.playtestComponent(child);
      if (c && !c.lk && c.t !== 'crate' && (elementType(c) || isDeckBlock(c) || c.outline) && (c.t !== 'platform' || c.bridgeSpan)) {
        const index = child.userData.editorIdx;
        const part = this.composite.get(index);
        if (part?.roots) part.roots.push(child);
        else {
          this.composite.set(index, {
            mesh: child, fields: [], bounds: new THREE.Box3(), roots: [child],
            points: c.t === 'rail' && c.invisible ? lines.get(child) : undefined,
            fixed: !c.turning && !c.bridgeSpan && !c.tide && !c.cue && !c.amp &&
              (['ladder','rail','zone','woodpath','camnode','trickrail','vertramp'].includes(c.t) || c.t === 'mesh'),
            ahead: !c.invisible && (['ladder','ropeladder','rigging','rope','ropeswing','vertramp','rail','trickrail',
              'woodpath','terrain','grindosaurus','metal','bonusplatform'].includes(c.t) || c.loopRadius !== undefined ||
              c.groundSpeedLimit !== undefined || !!c.bridgeSpan || !!c.outline || isDeckBlock(c)),
          });
        }
        continue;
      }
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) continue;
      if (c && !c.lk && (c.t === 'wall' || c.t === 'wallpath' || c.t === 'trampoline' || c.t === 'speedpad'))
        this.composite.set(mesh.userData.editorIdx, { mesh, fields: [], bounds: new THREE.Box3() });
      const crate = crates.get(mesh);
      // Wired and floating crates are selectable at their live location.
      // Changes rebuild their links instead of moving one collision box.
      if (c && crate && !c.lk && (c.drift || crate.wasOutline || c.strapped || crate.concealed || switchKind(c.kind)))
        this.composite.set(mesh.userData.editorIdx, { mesh, crate, fields: [], bounds: new THREE.Box3() });
      const fields = c && supported(c, mesh, crate);
      if (!fields) continue;
      const index = mesh.userData.editorIdx;
      // A shared component cannot safely be changed through one of its meshes.
      if (seen.has(index)) { this.targets.delete(index); continue; }
      seen.add(index);
      this.targets.set(index, { mesh, fields, crate, bounds: crate?.box ?? new THREE.Box3().setFromObject(mesh) });
    }
  }

  private target(index: number) { return this.targets.get(index) ?? this.composite.get(index); }

  fields(index: number) { return this.targets.get(index)?.fields ?? []; }

  canChangeCrate(index: number, linked = false): boolean {
    const c = this.target(index)?.crate;
    return !!c?.alive && !c.chute && (linked ? !!c.drift : !c.afloat && !c.drift) && !c.held;
  }

  /** A crate's authored Y is a seating hint. A live nudge must start at
   * the bottom the player sees, even after a stack has settled. */
  crateBottom(index: number, includeWired = false) {
    const crate = (includeWired ? this.target(index) : this.targets.get(index))?.crate;
    return crate && !crate.drift ? Number(crate.box.min.y.toFixed(8)) : undefined;
  }

  box(index: number, out = new THREE.Box3()) {
    const target = this.target(index);
    return target && out.copy(this.bounds(target));
  }

  private owns(index: number, contact: THREE.Object3D): boolean {
    const t = this.target(index);
    if (!t?.roots) return t?.mesh === contact;
    for (let object: THREE.Object3D | null = contact; object; object = object.parent)
      if (t.roots.includes(object)) return true;
    return false;
  }

  get here(): number {
    const mesh = this.player.playtestSupport(this.level);
    const i = mesh?.userData.editorIdx;
    return mesh && this.owns(i, mesh) ? i : -1;
  }

  /** Distinguish a separate collision proxy from the visible piece. Never
   * substitute a nearby surface for the one the player is actually using. */
  support(data: CustomLevelData) {
    const mesh = this.player.playtestSupport(this.level);
    if (!mesh) return null;
    const index = mesh.userData.editorIdx as number | undefined;
    const c = index === undefined ? undefined : data.components[index];
    const editable = index !== undefined && !c?.lk && this.owns(index, mesh);
    const reason = editable ? undefined : c?.lk ? "Locked" : c?.invisible || mesh.userData.editorGhost ?
      "Separate invisible support" : "Not editable during play";
    return { index, name: c?.nm || (c ? pieceLabel(c) : mesh.name), type: c?.t, editable, reason };
  }

  private bounds(t: Target | Assembly): THREE.Box3 {
    if (t.roots) {
      if (t.fixed && !t.bounds.isEmpty()) return t.bounds;
      if (t.points?.length) return t.bounds.setFromPoints(t.points).expandByScalar(.08);
      t.bounds.makeEmpty();
      for (const part of t.roots) t.bounds.expandByObject(part);
      if (t.bounds.isEmpty()) t.bounds.expandByPoint(t.mesh.getWorldPosition(new THREE.Vector3()));
      return t.bounds;
    }
    if (!t.fields.length || t.mesh.userData.moverId !== undefined) {
      const mesh = t.mesh;
      const crumble = this.level.crumbles[mesh.userData.crumbleId];
      if (crumble && (crumble.state === 'fall' || crumble.state === 'gone')) {
        const c = this.level.playtestComponent(mesh);
        if (c) return t.bounds.setFromCenterAndSize(crumble.base, new THREE.Vector3(...(c.s ?? [3, 1, 3])));
      }
      mesh.updateWorldMatrix(true, false);
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      t.bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
    }
    return t.bounds;
  }

  /** A play cursor uses the same native boxes as contacts. Avoid traversing
   * the triangles in every crate sculpt, effect and instance cell on hover.
   * Keep other visible components in the way, including locked surfaces. */
  pointerHits(ray: THREE.Raycaster, guides = false) {
    const candidates = this.pickables;
    candidates.length = 0;
    const include = (object: THREE.Object3D): void => {
      if (!object.visible || (object.userData.editorGhost && !(guides && object.userData.editorIdx !== undefined))) return;
      if ((object as THREE.Mesh).isMesh) candidates.push(object);
      for (const child of object.children) include(child);
    };
    for (const object of this.level.pickRoot.children) {
      const index = object.userData.editorIdx;
      if (index === undefined || !object.visible) continue;
      const target = this.targets.get(index);
      if (target?.mesh === object) {
        if (ray.ray.intersectsBox(this.bounds(target))) candidates.push(object);
      } else include(object);
    }
    const hits = ray.intersectObjects(candidates, false);
    candidates.length = 0;
    return hits;
  }

  nearby(data: CustomLevelData, limit = 12, search = '') {
    const matches = search.trim() ? pieceSearch(search) : undefined;
    const candidates = [];
    const captured = this.capture || data.downhill;
    const point = new THREE.Vector3();
    for (const [index, c] of data.components.entries()) {
      const t = this.target(index);
      if (c.lk || (!t && !captured) || (t?.crate && !t.crate.alive)) continue;
      const label = pieceLabel(c), name = c.nm || label;
      const aliases = c.t === 'slotstep' ? 'withdraw withdrawing retract retracting sliding platform' :
        c.t === 'phasepad' ? 'disappear disappearing vanish vanishing platform' :
        c.t === 'enemy' ? c.foe ?? 'grunt' : c.t === 'colouredgem' ? 'colored gem secret' :
        c.t === 'coastwall' ? 'invisible barrier coast wall' : c.t === 'grindosaurus' ? 'enemy moving grind rail' :
        c.t === 'mover' ? 'moving platform ' + (c.spin ? 'spin turntable' : '') :
        c.t === 'rigging' ? 'rope net ladder' : c.t === 'ropeswing' ? 'swing rope ' + (c.range ? 'ferry rope' : '') :
        c.bridgeSpan ? 'suspended rope bridge' : c.t === 'rope' ? 'sag tightrope' : c.t === 'vertramp' ? 'vert ' + c.vkind : '';
      if (matches && !matches(`#${index} ${c.t} ${label} ${aliases} ${elementType(c) ?? ''} ${name}`)) continue;
      const distance = t ? this.bounds(t).distanceToPoint(this.player.pos) : point.fromArray(c.p).distanceTo(this.player.pos);
      candidates.push({ index, name, type: c.t, preset: elementType(c), kind: c.kind ?? (c.t === 'crate' ? 'wood' : undefined), position: [...c.p], distance });
    }
    return candidates.sort((a, b) => a.distance - b.distance).slice(0, Math.min(100, Math.max(1, limit)))
      .map(piece => ({ ...piece, distance: +piece.distance.toFixed(2) }));
  }

  /** Use the rider's course heading so a side camera also works. */
  get ahead(): number {
    return this.findAhead(this.here);
  }

  private findAhead(support: number): number {
    const pos = this.player.pos;
    const heading = new THREE.Vector3().copy(this.player.skateCameraHeading).setY(0).normalize();
    const ray = new THREE.Ray(pos.clone(), heading), point = new THREE.Vector3();
    let best = -1, score = Infinity;
    for (const group of [this.targets, this.composite]) for (const [index, t] of group) {
      if (group === this.composite && this.targets.has(index)) continue;
      if (t.ahead === false || index === support || t.mesh.userData.visualOnly || (t.crate && !t.crate.alive)) continue;
      const u = t.mesh.userData;
      if (u.editorGhost || this.level.playtestComponent(t.mesh)?.lk) continue;
      if (!t.roots && (u.phasePad || u.slotStepId !== undefined || u.crumbleId !== undefined) &&
          !this.level.groundMeshes.includes(t.mesh)) continue;
      const b = this.bounds(t), dy = b.max.y - pos.y;
      if (b.max.y - b.min.y < .05 || dy < -6 || dy > 14) continue;
      ray.origin.y = (b.min.y + b.max.y) / 2;
      if (b.containsPoint(ray.origin) || !ray.intersectBox(b, point)) continue;
      const d = point.distanceTo(ray.origin);
      if (d > 26) continue;
      // Prefer a landing across a gap over its safety floor.
      const weight = d + Math.abs(dy) * .25 + (dy < -.3 ? 12 : 0);
      if (weight < score) { best = index; score = weight; }
    }
    return best;
  }

  get suggested(): number {
    const here = this.here;
    if (this.player.state === 'hang' || this.player.state === 'grind' || this.player.state === 'rope') return here;
    const next = this.findAhead(here);
    return next < 0 ? here : next;
  }

  describe(data: CustomLevelData, index: number) {
    const support = this.support(data), here = support?.editable ? support.index! : -1;
    const box = this.box(index);
    return {
      support, here, ahead: this.findAhead(here),
      rider: { state: this.player.state, position: this.player.pos.toArray(), grounded: this.player.grounded,
        heading: this.player.skateCameraHeading.toArray() },
      alive: this.target(index)?.crate?.alive,
      bounds: box && { min: box.min.toArray(), max: box.max.toArray() },
    };
  }

  /** The projected centre of a box isn't proof the object was drawn. Check
   * the gameplay render list, following the actual shell or instance cell. */
  renderState(index: number, camera: THREE.Camera, submitted: ReadonlySet<number>) {
    const target = this.target(index);
    if (!target) return 'none';
    if (target.crate && !target.crate.alive) return 'broken';
    if (target.roots) {
      let rendered = false;
      for (const root of target.roots) root.traverseVisible(part => {
        if (submitted.has(part.id)) rendered = true;
      });
      if (rendered) return 'rendered';
      this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      return this.view.setFromProjectionMatrix(this.projection).intersectsBox(this.bounds(target)) ? 'not drawn' : 'off screen';
    }
    const belt = this.level.conveyors[target.mesh.userData.conveyorId];
    const draw = belt?.top ?? this.level.playtestDraw(target.mesh, target.crate);
    if (!draw) return 'not drawn';
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!this.view.setFromProjectionMatrix(this.projection).intersectsBox(this.bounds(target))) return 'off screen';
    return submitted.has(draw.id) ? 'rendered' : 'not drawn';
  }

  /** The actual floor contact before a preset adds its own height offset. */
  private floorAt(x: number, y: number, z: number): number {
    this.ray.ray.origin.set(x, y + 1, z);
    this.ray.ray.direction.set(0, -1, 0);
    this.ray.far = 24;
    return this.level.raycastGround(this.ray)[0]?.point.y ?? y;
  }

  private positionAhead(distance: number): THREE.Vector3 {
    const heading = this.player.skateCameraHeading.clone().setY(0).normalize();
    return this.player.pos.clone().addScaledVector(heading, distance);
  }

  groundAhead(): Point {
    const p = this.positionAhead(7);
    const x = Math.round(p.x * 2) / 2, z = Math.round(p.z * 2) / 2;
    return [x, +this.floorAt(x, p.y, z).toFixed(4), z];
  }

  /** An absolute placement is reproducible while the rider moves. In the UI
   * the first suggestion becomes an editable, stationary preview. */
  placement(spec: Placement, pointer?: Point): { piece: CustomComponent; origin: Point } {
    const type = elementKey(spec?.type);
    if (type && spec.type !== type && !Array.isArray(spec)) spec = { ...spec, type };
    if (!spec || typeof spec !== 'object' || Array.isArray(spec) ||
        Object.keys(spec).some(key => !['type', 'kind', 'foe', 'at', 'x', 'y', 'z', 'snap'].includes(key)) ||
        (spec.type !== 'crate' && !isPlatformPreset(spec.type) && !isElementPreset(spec.type)) ||
        !['near', 'rider', 'pointer'].includes(spec.at ?? 'near') ||
        (spec.snap !== undefined && typeof spec.snap !== 'boolean') ||
        (spec.foe !== undefined && (spec.type !== 'enemy' || !ENEMY_KINDS.includes(spec.foe))) ||
        (spec.kind !== undefined && (spec.type !== 'crate' || (!liveCrateKind(spec.kind) && !switchKind(spec.kind))))) throw new Error('Invalid placement, enemy or crate kind');
    if (spec.at === 'pointer' && !pointer) throw new Error('Point at a surface in the game');
    for (const v of [spec.x, spec.y, spec.z])
      if (v !== undefined && (!Number.isFinite(v) || Math.abs(v) > 100000)) throw new Error('Invalid placement coordinates');
    const at = spec.at === 'pointer' ? new THREE.Vector3(...pointer!) : spec.at === 'rider' ? this.player.pos :
      this.positionAhead(spec.type === 'crate' || spec.type === 'wall' || spec.type === 'invisibleWall' ? 4 : 7);
    const snap = (v: number) => spec.snap === false ? v : Math.round(v * 2) / 2;
    const x = spec.x ?? snap(at.x), z = spec.z ?? snap(at.z);
    let y = spec.y;
    if (y === undefined) {
      const floor = spec.at === 'pointer' ? at.y : this.floorAt(x, at.y, z);
      y = +(floor + placementOffset(spec.type, spec.foe)).toFixed(4);
    }
    if (![x,y,z].every(v => Number.isFinite(v) && Math.abs(v) <= 100000)) throw new Error('Invalid placement coordinates');
    const origin: Point = [spec.x ?? at.x, y, spec.z ?? at.z], p: Point = [x,y,z];
    const piece: CustomComponent = spec.type === 'crate' ? { t: 'crate', kind: spec.kind ?? 'wood', p } :
      spec.type === 'enemy' ? makeEnemy(spec.foe ?? 'grunt',p) :
      isElementPreset(spec.type) ? elementPresets[spec.type].make(p) : makePlatform(spec.type, p);
    if (piece.t === 'crate' && spec.snap === false && Math.abs(this.level.playtestCrateBase(p) - y) > 1e-5)
      piece.exactCrateY = true;
    return { piece, origin };
  }

  posePreview(mesh: THREE.Mesh, c: CustomComponent): void {
    mesh.position.fromArray(c.p);
    mesh.rotation.set(0,0,0);
    const preset = c.t !== 'platform' && c.t !== 'crate' && elementType(c);
    const shape = c.t === 'enemy' ? 'enemy:' + c.foe :
      c.t === 'vertramp' ? preset + ':' + (c.arcSteps ?? (this.level.skatepark ? 24 : 8)) :
      preset || (c.t === 'wallpath' ? 'wallpath' : undefined);
    if (mesh.userData.previewShape !== shape) {
      const geometry = c.t === 'wallpath' ? buildBendyWallGeometry({ ...c, p: [0, 0, 0] }).geometry :
        shape ? elementPreview(c, this.level.skatepark) : new THREE.BoxGeometry();
      mesh.geometry.dispose();
      mesh.geometry = geometry;
      mesh.userData.previewShape = shape;
      const lines = mesh.children[0] as THREE.LineSegments | undefined;
      if (lines?.isLineSegments) {
        lines.geometry.dispose();
        lines.geometry = new THREE.EdgesGeometry(geometry);
      }
    }
    if (shape) {
      if (c.t === 'mesh' && c.s) mesh.scale.fromArray(c.s);
      else mesh.scale.setScalar(1);
      mesh.rotation.y = THREE.MathUtils.degToRad(c.yaw ?? 0);
    } else if (c.t === 'crate') {
      mesh.scale.setScalar(CRATE_SIZE);
      mesh.position.y = (c.exactCrateY ? c.p[1] : this.level.playtestCrateBase(c.p)) + CRATE_SIZE / 2;
    } else if (c.t === 'ramp') {
      mesh.rotation.x = Math.atan2(c.rise!, c.len!);
      mesh.position.y += c.rise! / 2;
      mesh.translateY(-.5);
      mesh.scale.set(c.w!, 1, Math.hypot(c.len!, c.rise!));
    } else if (c.t === 'spinbridge') {
      const [span, thickness, width] = c.s!;
      mesh.scale.set(thickness, span, width);
      mesh.position.x += thickness / 2;
      mesh.position.y += span / 2;
    } else {
      mesh.scale.fromArray(c.s!);
      if (c.t === 'wall') mesh.position.y += c.s![1] / 2;
      else if (c.t !== 'platform') mesh.position.y -= c.s![1] / 2;
    }
    mesh.updateMatrixWorld(true);
  }

  private mount(data: CustomLevelData, c: CustomComponent): number {
    const index = data.components.length;
    const mesh = this.level.appendPlaytestPiece(index, c);
    const crate = c.t === 'crate' ? this.level.crates.find(box => box.mesh === mesh) : undefined;
    const fields = supported(c, mesh, crate);
    if (!fields) {
      this.level.undoPlaytestPiece(mesh);
      throw new Error('This piece cannot be placed independently');
    }
    this.targets.set(index, { mesh, fields, crate, bounds: crate?.box ?? new THREE.Box3().setFromObject(mesh) });
    data.components.push(c);
    this.added.add(index);
    this.onAdd?.(mesh);
    return index;
  }

  create(data: CustomLevelData, c: CustomComponent) {
    const index = this.mount(data, c);
    this.changes.set(index, { ...c });
    return { index, json: JSON.stringify([...this.changes]) };
  }

  /** Called only for inspector setters. Capture the original before the
   * first edit, including absent fields on sparse levels. */
  apply(data: CustomLevelData, indices: number | number[]): string | null {
    const batch = Array.isArray(indices) ? indices : [indices];
    // Validate the entire selection before changing a single native box.
    for (const index of batch) {
      const target = this.targets.get(index), next = data.components[index];
      if (!target || !next || !this.level.validPlaytestTransform(next) ||
          (target.crate && (!this.canChangeCrate(index) || !liveCrateKind(next.kind ?? 'wood')))) return null;
    }
    for (const index of batch) this.applyOne(data, index);
    if (batch.some(index => this.targets.get(index)?.crate)) this.level.syncPlaytestCrates();
    return JSON.stringify([...this.changes]);
  }

  private applyOne(data: CustomLevelData, index: number): void {
    const target = this.targets.get(index)!;
    const c = this.level.playtestComponent(target.mesh)!;
    const next = data.components[index];
    // A deliberate small lift must survive normal automatic floor seating,
    // including after a reload. Leave ordinary snapped components sparse.
    if (target.crate && (next.p[1] !== c.p[1] || next.exactCrateY !== c.exactCrateY)) {
      if (Math.abs(this.level.playtestCrateBase(next.p, target.crate) - next.p[1]) > 1e-5) next.exactCrateY = true;
      else delete next.exactCrateY;
    }
    const value = transform(next);
    const previous = transform(c), serialized = JSON.stringify(value);
    if (serialized === JSON.stringify(previous)) return;
    if (this.added.has(index)) this.changes.set(index, { ...next });
    else {
      if (!this.original.has(index)) this.original.set(index, previous);
      if (serialized === JSON.stringify(this.original.get(index))) this.changes.delete(index);
      else this.changes.set(index, value);
    }
    this.sync(target, next);
  }

  restore(data: CustomLevelData, json: string): number {
    const changes = new Map<number, Change>(JSON.parse(json));
    let changed = -1;
    // Structural history can only grow/shrink the tail. A single undo
    // never reindexes a surviving component or replays gameplay events.
    for (let i = data.components.length - 1; this.added.has(i) && !changes.has(i); i--) {
      const mesh = this.targets.get(i)!.mesh;
      const carrying = this.player.playtestSupport(this.level) === mesh;
      this.level.undoPlaytestPiece(mesh);
      if (carrying) this.player.releasePlaytestSupport(this.level);
      this.targets.delete(i);
      this.added.delete(i);
      data.components.pop();
    }
    for (const [index, next] of changes) {
      if (!next.t || JSON.stringify(next) === JSON.stringify(this.changes.get(index))) continue;
      const piece = { ...next, t: next.t };
      if (!this.added.has(index)) this.mount(data, piece);
      else {
        data.components[index] = piece;
        this.sync(this.targets.get(index)!, piece);
      }
      changed = index;
    }
    for (const [index, original] of this.original) {
      const next = changes.get(index) ?? original;
      const previous = this.changes.get(index) ?? original;
      if (JSON.stringify(next) === JSON.stringify(previous)) continue;
      const c = data.components[index];
      PlaytestTargets.replace(c, next);
      this.sync(this.targets.get(index)!, c);
      changed = index;
    }
    this.changes.clear();
    for (const [i, t] of changes) this.changes.set(i, t);
    if (changed >= 0) this.level.syncPlaytestCrates();
    return changed;
  }

  resetField(data: CustomLevelData, index: number): void {
    const t = this.targets.get(index);
    if (t) PlaytestTargets.replace(data.components[index], transform(this.level.playtestComponent(t.mesh)!));
  }

  /** Only crossing a structural edit requires expanding an older delta.
   * Adjacent transforms, creations and kind changes stay on the fast path. */
  static expand(snapshot: EditorSnapshot): string {
    if (typeof snapshot === 'string') return snapshot;
    const data: CustomLevelData = JSON.parse(snapshot.base);
    for (const [i, change] of JSON.parse(snapshot.delta) as [number, Change][]) {
      if (change.t) data.components[i] = { ...change, t: change.t };
      else this.replace(data.components[i], change);
    }
    return JSON.stringify(data);
  }

  private static replace(c: CustomComponent, next: Transform): void {
    if (c.t === 'crate') {
      if (next.kind === undefined) delete c.kind;
      else c.kind = next.kind;
    }
    c.p = [...next.p];
    if (next.s) c.s = [...next.s]; else delete c.s;
    if (next.exactCrateY) c.exactCrateY = true; else delete c.exactCrateY;
    for (const key of dimensions) {
      if (next[key] === undefined) delete c[key]; else c[key] = next[key];
    }
  }

  private sync(t: Target, next: CustomComponent): void {
    if (t.crate) {
      const current = this.level.playtestComponent(t.mesh)!;
      if (current.kind !== next.kind) {
        this.level.changePlaytestCrate(t.crate, next.kind);
        this.onAdd?.(t.mesh);
      }
      // A kind change must not re-seat a box against the one above it.
      if (current.exactCrateY === next.exactCrateY && current.p.every((v, i) => v === next.p[i])) return;
    }
    const carrying = this.player.playtestSupport(this.level) === t.mesh;
    const matrix = t.crate ? this.level.movePlaytestCrate(t.crate, next) : this.level.syncPlaytestSurface(t.mesh, next);
    if (carrying) {
      if (t.mesh.userData.phasePad && !this.level.groundMeshes.includes(t.mesh))
        this.player.releasePlaytestSupport(this.level);
      else this.player.carryPlaytestSupport(matrix);
    }
    if (!t.crate) t.bounds.setFromObject(t.mesh);
  }
}
