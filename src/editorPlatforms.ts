import { elementPresets, enemyOffset, isElementPreset, sheetSize, type ElementPreset } from './editorElements';
import type { CustomComponent } from './level';
import { EMISSIVE_COMPONENT_TYPES, FALL_AWAY_SURFACE, SLIPPERY_COMPONENT_TYPES } from './surfaceBehavior';
import { DEFAULT_TRAMPOLINE_BOUNCE } from './trampolineSurface';

// Presets are an authoring convenience. Only native components enter the level file.
type Preset = { label: string; piece: Omit<CustomComponent, 'p'> };
export const platformPresets = {
  platform: { label: 'Platform', piece: { t: 'platform', s: [10, 1, 10] } },
  ice: { label: 'Ice platform', piece: { t: 'platform', s: [8, 1, 8], slip: true, tex: 'ice', color: '#a8dcec' } },
  wall: { label: 'Wall', piece: { t: 'wall', s: [8, 4, 1], walkableTop: true } },
  wallpath: { label: 'Bendy wall', piece: { t: 'wallpath', walkableTop: true,
    pts: [[0, 6], [2, 2], [-2, -3], [0, -8]], w: 1.2, rise: 5, curve: 'spline', color: '#9a8a7a', tex: 'stone' } },
  invisibleWall: { label: 'Invisible wall', piece: { t: 'wall', s: [8, 4, 1], invisible: true } },
  ramp: { label: 'Ramp', piece: { t: 'ramp', len: 10, w: 8, rise: 4 } },
  mover: { label: 'Moving platform', piece: { t: 'mover', s: [6, .8, 6], axis: 'x', amp: 4, speed: .6, phase: 0 } },
  lift: { label: 'Vertical lift', piece: { t: 'mover', s: [5, .8, 5], axis: 'y', amp: 3, speed: .7 } },
  pickupLift: { label: 'Pickup lift', piece: { t: 'mover', s: [5, .5, 5], axis: 'y', amp: 3, speed: .8, pickupLift: true } },
  fireFerry: { label: 'Fire ferry', piece: { t: 'mover', s: [5, .8, 5], axis: 'x', amp: 5.5, speed: .5, phase: 0, lit: true } },
  fireLift: { label: 'Fire lift', piece: { t: 'mover', s: [4.5, .8, 4.5], axis: 'y', amp: 3, speed: .7, phase: 0, lit: true } },
  orbit: { label: 'Orbiting platform', piece: { t: 'mover', s: [5, .8, 5], axis: 'y', amp: 0, orbit: [5, 5], speed: .6 } },
  turntable: { label: 'Rotating platform', piece: { t: 'mover', s: [10, .8, 4], amp: 0, spin: 30 } },
  movingWall: { label: 'Moving wall', piece: { t: 'mover', s: [6, 4, 1], axis: 'x', amp: 5, speed: .8, edgeGrinding: false } },
  phasepad: { label: 'Vanishing platform', piece: { t: 'phasepad', s: [5, .6, 5], cycle: 4 } },
  slotstep: { label: 'Retracting step', piece: { t: 'slotstep', s: [3, .5, 5], cycle: 4 } },
  crumble: { label: 'Crumbling platform', piece: { t: 'crumble', s: [3, 1, 3], shake: FALL_AWAY_SURFACE.delay } },
  conveyor: { label: 'Conveyor belt', piece: { t: 'conveyor', s: [12, .5, 6], axis: 'x', speed: 4 } },
  spinbridge: { label: 'Spin bridge', piece: { t: 'spinbridge', s: [5, .36, 1.2], yaw: 0, cycle: .55 } },
  trampoline: { label: 'Trampoline', piece: { t: 'trampoline', s: [5, .45, 5], bounce: DEFAULT_TRAMPOLINE_BOUNCE, amp: 1.25 } },
  speedpad: { label: 'Speed pad', piece: { t: 'speedpad', s: [4, .3, 5], speed: 48, cycle: 3.9 } },
} satisfies Record<string, Preset>;

export type PlatformPreset = keyof typeof platformPresets;
export function isPlatformPreset(type: unknown): type is PlatformPreset {
  return typeof type === 'string' && Object.prototype.hasOwnProperty.call(platformPresets, type);
}
export function makePlatform(type: PlatformPreset, p: CustomComponent['p']): CustomComponent {
  return { ...structuredClone(platformPresets[type].piece), p };
}

// Use the lowest pose of the deck, independent of clock, moving props and
// the slot's sleeve. A pickup plate closes 0.5 m above the waiting floor.
export function mechanismOffset(c: Preset['piece']): number | undefined {
  if (c.t === 'ladder' || c.t === 'ropeladder' || c.t === 'rigging') return c.len ?? elementPresets[c.t].offset;
  if (c.t === 'ropeswing') return (c.len ?? 6) + (c.range ? 1 : 2) + (c.axis === 'y' ? c.range ?? 0 : 0);
  if (c.t === 'pendulum') return (c.len ?? 5) + 2;
  if (c.t === 'rope') return elementPresets.rope.offset;
  if (c.t === 'vertramp' && !c.pts) return c.axis === 'y' ? c.amp ?? 0 : 0;
  if (c.t === 'mesh' && c.solid !== false && (c.lethal || c.outOfBounds) && sheetSize(c))
    return (c.lethal ? elementPresets.deathFloor : elementPresets.returnFloor).offset;
  if (c.t === 'mesh' && (c.loopRadius !== undefined || c.swimDepth !== undefined)) return 0;
  if (c.t === 'platform' && c.crawlUnder) return 1.7 + (c.s?.[1] ?? 1)/2;
  if (c.t === 'platform' && c.bridgeSpan) return -(c.s?.[1] ?? 1)/2;
  if (c.t === 'mover' && !c.pts && !c.vertices && !c.dkind) {
    const travelY = c.axis === 'y' ? c.amp ?? 4 : c.orbit?.[c.axis === 'z' ? 1 : 0] ?? 0;
    return travelY + (c.pickupLift ? .5 : c.s?.[1] ?? .8);
  }
  if (c.t === 'spinbridge') return 0;
  if (c.t === 'slotstep' || c.t === 'phasepad' || c.t === 'crumble' || c.t === 'conveyor')
    return c.s?.[1] ?? platformPresets[c.t].piece.s[1];
}

/** Floor point to native origin. Explicit XYZ always means the native origin. */
export function placementOffset(type: PlatformPreset | ElementPreset | 'crate', foe?: CustomComponent['foe']): number {
  if (type === 'enemy') return enemyOffset(foe);
  if (isElementPreset(type)) return elementPresets[type].offset;
  if (type === 'crate') return 0;
  const { piece }: Preset = platformPresets[type];
  if (piece.t === 'wall' || piece.t === 'wallpath' || piece.t === 'ramp') return 0;
  return mechanismOffset(piece) ?? piece.s![1] * (piece.t === 'platform' ? .5 : 1);
}

// The same bounds apply to drag handles and inspector fields.
export function deckDimension(c: CustomComponent, axis: number, value: number): number {
  if (c.bridgeSpan && c.t === 'platform' && axis === 2) return Math.max(.1,Math.min(value,2000));
  const min = c.pickupLift && axis !== 1 ? 2.4 : (c.crawlUnder || c.stepDepth !== undefined) && axis === 1 ? .26 : .001;
  const max = c.pickupLift && axis === 1 ? 1 :
    c.t === 'slotstep' ? [40, 4, 24][axis] :
    c.t === 'conveyor' ? [200, 16, 200][axis] : Infinity;
  return Math.min(max, Math.max(min, value));
}

// A conversion changes behaviour in place. Never flatten drawn geometry,
// scripted mechanisms, dressed surfaces, or a reference to another piece.
export const deckVariants = ['platform', 'wall', 'mover', 'lift', 'orbit', 'turntable',
  'phasepad', 'slotstep', 'crumble', 'conveyor', 'trampoline', 'speedpad'] as const;
const blockFields = new Set([
  't', 'p', 's', 'nm', 'grp', 'yaw', 'color', 'tex', 'emissive', 'edgeGrinding',
  'slip', 'iceGrip', 'slipGravity', 'walkableTop', 'collisionHeight', 'axis', 'travelSign',
  'pathYaw', 'amp', 'speed', 'orbit', 'spin', 'phase', 'bounce', 'legacyBounce',
  'cycle', 'beats', 'beat', 'slide', 'shake', 'chutes', 'boards',
]);
export function canConvertDeck(c: CustomComponent): boolean {
  return deckVariants.some(key => platformPresets[key].piece.t === c.t) &&
    Object.keys(c).every(key => blockFields.has(key));
}

export type DeckVariant = typeof deckVariants[number];
export function fitsDeck(c: CustomComponent, [w,h,d]: NonNullable<CustomComponent['s']>, preset: DeckVariant): boolean {
  const type = platformPresets[preset].piece.t;
  if (type === c.t) return false;
  if (c.emissive !== undefined && !EMISSIVE_COMPONENT_TYPES.includes(type)) return false;
  if (type === 'slotstep' && (w > 40 || h > 4 || d > 24)) return false;
  if (type === 'conveyor' && (w > 200 || h > 16 || d > 200)) return false;
  return !c.slip || SLIPPERY_COMPONENT_TYPES.includes(type);
}

export function convertDeck(c: CustomComponent, size: NonNullable<CustomComponent['s']>,
    preset: DeckVariant): CustomComponent | undefined {
  if (!canConvertDeck(c) || !fitsDeck(c, size, preset)) return;
  const [w,h,d] = size, next = makePlatform(preset, [...c.p]);
  const topOffset = (t: CustomComponent['t']) => t === 'platform' ? h / 2 : t === 'wall' ? h : 0;
  next.p[1] += topOffset(c.t) - topOffset(next.t);
  next.s = [w,h,d];
  for (const key of ['nm','grp','yaw','color','tex','emissive','edgeGrinding','slip','iceGrip','slipGravity'] as const)
    if (c[key] !== undefined) Object.assign(next, { [key]: c[key] });
  return next;
}

// These are the switches offered by the inspector, not arbitrary component
// properties. Re-evaluate them after a change that reveals another control.
export const platformFlags = [
  'pickupLift', 'orbit', 'reverseTravel', 'lit', 'chutes', 'invisible', 'solid', 'containment', 'glide', 'fullWallContact',
  'walkableTop', 'customLitShare', 'autoSlide',
] as const;
export type PlatformFlag = typeof platformFlags[number];
type Toggle = { value: boolean; set: (value: boolean) => void };
type Axis = NonNullable<CustomComponent['axis']>;

export function platformControls(c: CustomComponent) {
  const flags: Partial<Record<PlatformFlag, Toggle>> = {};
  let axes: Axis[] = [];
  if (c.t === 'mover' || c.t === 'ropeswing' || c.t === 'rail' && !c.turning) {
    flags.reverseTravel = { value: c.travelSign === -1, set(on) {
      if (on) c.travelSign = -1; else delete c.travelSign;
    } };
  }
  if (c.t === 'mover') {
    const [width, height, depth] = c.s ?? [6, .8, 6];
    if (c.axis === 'y' && !c.orbit && !c.spin && !c.lit && !c.dkind && !c.pts &&
        !c.vertices && c.bounce === undefined && width >= 2.4 && depth >= 2.4 && height <= 1)
      flags.pickupLift = { value: !!c.pickupLift, set(on) {
        if (on) c.pickupLift = true; else delete c.pickupLift;
      } };
    if (!c.pickupLift) {
      axes = ['x', 'y', 'z'];
      flags.orbit = { value: !!c.orbit, set(on) {
        if (on) c.orbit ??= [4, 4];
        else { delete c.orbit; if ((c.speed ?? 0) < 0) c.speed = Math.abs(c.speed!); }
      } };
      flags.lit = { value: !!c.lit, set(on) {
        if (on) c.lit = true; else delete c.lit;
      } };
    }
  } else if (c.t === 'ropeswing' || c.t === 'rail') {
    if (!c.turning) axes = c.floating ? ['x', 'z'] : ['x','y','z'];
    if (c.t === 'rail') flags.invisible = { value: !!c.invisible, set(on) {
      if (on) c.invisible = true; else delete c.invisible;
    } };
  } else if (c.t === 'conveyor') {
    axes = ['x', 'z'];
    flags.chutes = { value: c.chutes !== false, set(on) {
      if (on) delete c.chutes; else c.chutes = false;
    } };
  } else if (c.t === 'wall' || c.t === 'wallpath') {
    flags.containment = { value: !!c.containment, set(on) {
      if (on) {
        c.containment = true;
        if (c.t === 'wallpath') delete c.fullWallContact;
      } else { delete c.containment; delete c.glide; }
    } };
    if (c.t === 'wallpath' && c.containment) flags.glide = { value: !!c.glide, set(on) {
      if (on) c.glide = true; else delete c.glide;
    } };
    if (c.t === 'wallpath') flags.solid = { value: c.solid !== false, set(on) {
      if (on) delete c.solid;
      else { c.solid = false; delete c.fullWallContact; }
    } };
    if (!c.invisible && c.solid !== false)
      flags.walkableTop = { value: c.walkableTop ?? (c.t === 'wall' && !!c.pts), set(on) { c.walkableTop = on; } };
  } else if (c.t === 'phasepad') {
    flags.customLitShare = { value: c.amp !== undefined, set(on) {
      if (on) c.amp ??= 1 / (c.beats ?? 2); else delete c.amp;
    } };
  } else if (c.t === 'slotstep') {
    flags.autoSlide = { value: c.slide === undefined, set(on) {
      if (on) delete c.slide; else c.slide ??= (c.cycle ?? 4) / (c.beats ?? 2) / 2;
    } };
  }
  if (c.t === 'wall' || c.t === 'wallpath' || c.t === 'pit' || c.t === 'ramp' ||
      (c.t === 'platform' && !c.bridgeSpan && !c.dkind && !c.cloudRoad && !c.artProxy) ||
      (c.t === 'mesh' && !c.tide && !c.breakable && !c.cue)) {
    flags.invisible = { value: !!c.invisible, set(on) {
      if (on) c.invisible = true;
      else { delete c.invisible; delete c.fullWallContact; }
    } };
    if (c.invisible && (c.t === 'wall' || c.t === 'wallpath' && !c.containment && c.solid !== false || c.t === 'platform'))
      flags.fullWallContact = { value: !!c.fullWallContact, set(on) {
        if (on) c.fullWallContact = true; else delete c.fullWallContact;
      } };
  }
  const axis = axes.length ? {
    value: c.axis === 'z' || (c.axis === 'y' && axes.includes('y')) ? c.axis : 'x',
    choices: axes,
    set(value: unknown) {
      const choice = axes.find(key => key === value);
      if (!choice) throw new Error('Expected axis ' + axes.join(', '));
      c.axis = choice;
    },
  } : undefined;
  return { flags, axis };
}

export const sequenceLabels = {
  syncTravel: 'Sync travel', spacePhases: 'Space phases', inSync: 'In sync', takeTurns: 'Take turns',
};
export type PlatformSequence = keyof typeof sequenceLabels;

export function sequenceOptions(pieces: CustomComponent[]): PlatformSequence[] {
  if (pieces.length < 2) return [];
  const speed = pieces[0].speed ?? .6;
  // A pure turntable has no travel clock. A straight route can't take
  // the negative angular speed of a reversed orbit.
  if (pieces.every(c => c.t === 'mover' && !c.cue && (c.orbit || ((c.amp ?? 4) > 0 && speed >= 0))))
    return ['syncTravel', 'spacePhases'];
  if (pieces.every(c => c.t === 'phasepad' || c.t === 'slotstep'))
    return pieces.length <= 8 ? ['inSync', 'takeTurns'] : ['inSync'];
  return [];
}

/** Selection order is route order. Its first member sets the clock, even
 * though the inspector's primary selection is the last member. */
export function sequencePlatforms(pieces: CustomComponent[], mode: PlatformSequence): void {
  if (!sequenceOptions(pieces).includes(mode)) throw new Error('Incompatible platform sequence');
  const clock = pieces[0], phase = clock.phase ?? 0;
  if (mode === 'syncTravel' || mode === 'spacePhases') {
    const turn = 2 * Math.PI;
    for (let i = 1; i < pieces.length; ++i) {
      pieces[i].speed = clock.speed ?? .6;
      pieces[i].phase = mode === 'syncTravel' ? phase :
        ((phase + turn * i / pieces.length) % turn + turn) % turn;
    }
  } else {
    const together = mode === 'inSync';
    const beats = together ? clock.beats ?? 2 : pieces.length;
    pieces.forEach((step, i) => {
      step.cycle = clock.cycle ?? 4;
      step.phase = phase;
      step.beats = beats;
      step.beat = together ? clock.beat ?? 0 : i;
      delete step.amp;
      if (step.t === 'slotstep') delete step.slide;
    });
  }
}
