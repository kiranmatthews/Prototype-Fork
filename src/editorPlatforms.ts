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
  if (c.t === 'mover' && !c.pts && !c.vertices && !c.dkind) {
    const travelY = c.axis === 'y' ? c.amp ?? 4 : c.orbit?.[c.axis === 'z' ? 1 : 0] ?? 0;
    return travelY + (c.pickupLift ? .5 : c.s?.[1] ?? .8);
  }
  if (c.t === 'spinbridge') return 0;
  if (c.t === 'slotstep' || c.t === 'phasepad' || c.t === 'crumble' || c.t === 'conveyor')
    return c.s?.[1] ?? platformPresets[c.t].piece.s[1];
}

/** Floor point to native origin. Explicit XYZ always means the native origin. */
export function placementOffset(type: PlatformPreset | 'crate'): number {
  if (type === 'crate') return 0;
  const { piece }: Preset = platformPresets[type];
  if (piece.t === 'wall' || piece.t === 'wallpath' || piece.t === 'ramp') return 0;
  return mechanismOffset(piece) ?? piece.s![1] * (piece.t === 'platform' ? .5 : 1);
}

// The same bounds apply to drag handles and inspector fields.
export function deckDimension(c: CustomComponent, axis: number, value: number): number {
  const min = c.pickupLift && axis !== 1 ? 2.4 : .001;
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

type DeckVariant = typeof deckVariants[number];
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
