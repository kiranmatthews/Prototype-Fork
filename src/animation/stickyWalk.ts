import * as THREE from 'three';
import { createAnimationClip } from './document';
import { STRAIGHT, legReach, solveLeg, solvedTracks, type Foot, type Pelvis } from './solvedLegs';
import type { AnimationClip, AnimationTrack, QuaternionTuple, Vec3Tuple } from './types';

export const STICKY_WALK_CLIP_ID = 'player.sticky-walk';
export const STICKY_ENTER_CLIP_ID = 'player.run-to-sticky';
export const STICKY_EXIT_CLIP_ID = 'player.sticky-to-run';
/** A cycle (two steps) at the pace its floor is usually given, 1.4 m/s: the clip's seconds are then the game's. */
export const STICKY_WALK_DURATION = 1.22;
/** One-shot transition entering sticky goo from a full run (shoe sticks, forward catch, settle). */
export const STICKY_ENTER_DURATION = 0.42;
/** One-shot transition ripping free from sticky goo back into a clean run (strain pop, spring stride). */
export const STICKY_EXIT_DURATION = 0.44;
/** The share of a foot's cycle it spends planted. */
export const STICKY_WALK_PLANTED = 0.62;
/** How far back under him a planted sole is carried while it is planted, in the rig's units... */
const TRAVEL = 0.90;
/** ...and in metres of the world (the body is drawn 1.18 times the rig along its way). The clip is played at the
 * pace that makes that his real speed, so a stuck shoe stays where it stuck. */
export const STICKY_WALK_METRES = TRAVEL * 1.18;
/** Where a sole is set down, ahead of the middle of the pelvis's place (the rig's units). */
const SET_DOWN = 0.29;
/** Keys in a cycle. Turns have no tangents to go round the join with: they are keyed this densely instead. */
const BEATS = 96;
/** The clip's own time 0 is this far into the left shoe's cycle: mid-carry, with nothing landing and nothing
 * letting go. The join of a loop is the worst place for an event. */
const START = 0.30;

const frac = (v: number): number => ((v % 1) + 1) % 1;
const smooth = (t: number): number => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** A bump: nothing at `from`, all at the middle, nothing again at `to`, with no corner anywhere. */
const bump = (p: number, from: number, to: number): number => p <= from || p >= to ? 0 : Math.sin(Math.PI * (p - from) / (to - from)) ** 2;

type Knot = readonly [phase: number, value: number, slope?: number];
/** A curve through knots that goes round the cycle: cubic between them, with each knot's slope taken from its
 * neighbours unless it is given (a 0 pins a flat). */
function curve(knots: readonly Knot[]): (p: number) => number {
  const n = knots.length;
  const at = (i: number): Knot => { const k = knots[((i % n) + n) % n]; return [k[0] + Math.floor(i / n), k[1], k[2]]; };
  const slope = (i: number): number => { const k = at(i); if (k[2] !== undefined) return k[2]; const a = at(i - 1), b = at(i + 1); return (b[1] - a[1]) / (b[0] - a[0]); };
  return p => {
    const x = frac(p);
    let i = n - 1; while (i >= 0 && knots[i][0] > x) i--;
    const a = at(i), b = at(i + 1), span = b[0] - a[0], u = (x - a[0]) / span, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a[1] + (u3 - 2 * u2 + u) * slope(i) * span + (-2 * u3 + 3 * u2) * b[1] + (u3 - u2) * slope(i + 1) * span;
  };
}

/** Open-ended cubic Hermite curve across [0, 1] for one-shot transition clips (no wrap from 1 back to 0). */
function openCurve(knots: readonly Knot[]): (u: number) => number {
  const n = knots.length;
  const slope = (i: number): number => {
    const k = knots[i];
    if (k[2] !== undefined) return k[2];
    const a = knots[Math.max(0, i - 1)], b = knots[Math.min(n - 1, i + 1)];
    return (b[1] - a[1]) / Math.max(1e-6, b[0] - a[0]);
  };
  return raw => {
    const x = Math.min(1, Math.max(0, raw));
    let i = 0;
    while (i < n - 2 && knots[i + 1][0] <= x) i++;
    const a = knots[i], b = knots[i + 1], span = Math.max(1e-6, b[0] - a[0]);
    const u = Math.min(1, Math.max(0, (x - a[0]) / span)), u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a[1] + (u3 - 2 * u2 + u) * slope(i) * span + (-2 * u3 + 3 * u2) * b[1] + (u3 - u2) * slope(i + 1) * span;
  };
}

/** Non-wrapping dense key writer for one-shot solved-leg clips (u spans [0, 1] inclusively). */
function onceTracks(clip: AnimationClip, beats: number) {
  const us = Array.from({ length: beats + 1 }, (_, i) => i / beats);
  const times = us.map(u => u * clip.duration);
  const turns = (joint: string, values: QuaternionTuple[]): void => {
    const id = `${clip.id}:${joint}:quaternion`;
    const keys = values.map(value => new THREE.Quaternion(...value));
    for (let i = 1; i < keys.length; i++) if (keys[i].dot(keys[i - 1]) < 0) keys[i].set(-keys[i].x, -keys[i].y, -keys[i].z, -keys[i].w);
    clip.tracks.push({ id, target: joint, kind: 'quaternion', keys: keys.map((value, i) => ({
      id: `${id}:${i}`, time: times[i], value: value.toArray() as QuaternionTuple, interpolation: 'cubic' })) });
  };
  return {
    us,
    turns,
    euler: (joint: string, at: (u: number) => Vec3Tuple) =>
      turns(joint, us.map(u => new THREE.Quaternion().setFromEuler(new THREE.Euler(...at(u), 'XYZ')).toArray() as QuaternionTuple)),
    offset: (joint: string, at: (u: number) => Vec3Tuple) => {
      const id = `${clip.id}:${joint}:position`;
      clip.tracks.push({ id, target: joint, kind: 'position', keys: us.map((u, i) => ({
        id: `${id}:${i}`, time: times[i], value: [...at(u)] as Vec3Tuple, interpolation: 'cubic' as const })) } as AnimationTrack);
    },
    scalar: (target: string, at: (u: number) => number) => {
      const id = `${clip.id}:${target}`;
      clip.tracks.push({ id, kind: 'scalar', target, keys: us.map((u, i) => ({
        id: `${id}:${i}`, time: times[i], value: at(u), interpolation: 'cubic' as const })) } as AnimationTrack);
    },
  };
}

/**
 * What a sprung thing does that is pulled toward `drive`, round and round: where it is at each point of the
 * cycle once it has settled into it. This is where the walk's follow-through comes from: the pelvis, the
 * chest, the head and the arms are each drawn after what they are fastened to, a moment late, and go past it.
 * And because it has settled, it goes round the join of the loop as it goes round anywhere else.
 */
function sprung(drive: (phase: number) => number, omega: number, zeta: number): (phase: number) => number {
  const n = 1200, dt = STICKY_WALK_DURATION / n, out = new Float64Array(n);
  let x = drive(0), v = 0;
  for (let cycle = 0; cycle < 8; cycle++) for (let i = 0; i < n; i++) {
    v += (omega * omega * (drive(i / n) - x) - 2 * zeta * omega * v) * dt;
    x += v * dt;
    if (cycle === 7) out[(i + 1) % n] = x;
  }
  return phase => { const f = frac(phase) * n, i = Math.floor(f), k = f - i; return out[i % n] * (1 - k) + out[(i + 1) % n] * k; };
}
/** How fast such a thing is going (per second of the clip). */
const rate = (of: (phase: number) => number) => (phase: number): number => (of(phase + 0.004) - of(phase - 0.004)) / (0.008 * STICKY_WALK_DURATION);

interface StickyBoundaryPose {
  pelvis: Pelvis;
  lean: number;
  nod: number;
  look: number;
  twist: number;
  squash: number;
  foot: Record<1 | -1, Foot>;
  shin: Record<1 | -1, number>;
  thigh: Record<1 | -1, number>;
  arm: Record<1 | -1, { shrug: number; swing: number; wide: number; bend: number; flop: number }>;
}

function createStickyWalkModel() {
  const P = STICKY_WALK_PLANTED;
  /** Where a foot is in its own cycle (0: it is set down). The right is half a cycle behind the left. */
  const own = (phase: number, side: number): number => frac(phase + START + (side > 0 ? 0 : 0.5));

  // ---- a sole's path -----------------------------------------------------------------------------------
  const carry = -TRAVEL / P; // (how fast the floor goes back under him, per cycle)
  const swingFore = curve([[P, SET_DOWN - TRAVEL, carry], [0.70, -0.30], [0.83, 0.12], [0.94, 0.37], [1, SET_DOWN, carry]]);
  const fore = (p: number): number => p <= P ? SET_DOWN + carry * p : swingFore(p);
  const lift = curve([[0, 0, 0], [P, 0, 0], [0.70, 0.14], [0.80, 0.20], [0.90, 0.12], [0.965, 0.03]]);
  // (down on its heel with the toe up; flat, and flat for as long as it is stuck: the whole sole lets go at once,
  // which is what leaves the leg to be drawn out; the toes point down as it is whipped up)
  const heel = curve([[0, -0.32], [0.055, 0, 0], [0.50, 0, 0], [P, 0.10], [0.70, 0.90], [0.83, 0.40], [0.94, -0.32, 0]]);
  const out = curve([[0, 0.022, 0], [P, 0.022, 0], [0.80, 0.066], [0.96, 0.022, 0]]);
  const toes = curve([[0, 0.12, 0], [P, 0.12, 0], [0.80, 0.03], [0.96, 0.12, 0]]);
  const foot = (phase: number, side: number): Foot => { const p = own(phase, side);
    return { side: out(p), fore: fore(p), lift: Math.max(0, lift(p)), toeOut: toes(p), heel: heel(p) }; };

  // ---- what the goo does to him --------------------------------------------------------------------------
  /** How hard a stuck foot is holding him back: up slowly as he goes on without it, gone in an instant. */
  const hold = (p: number): number => p < P ? smooth((p - 0.22) / (0.60 - 0.22)) ** 1.5 : 1 - smooth((p - P) / 0.045);
  const strain = (phase: number): number => hold(own(phase, 1)) + hold(own(phase, -1));
  const tug = (phase: number): number => hold(own(phase, 1)) - hold(own(phase, -1)); // + : the left is stuck
  /** A foot has just been slapped down; a foot has just come free; a foot is alone on the floor. */
  const splat = (phase: number): number => bump(own(phase, 1), 0, 0.15) + bump(own(phase, -1), 0, 0.15);
  const pop = (phase: number, side: number): number => bump(own(phase, side), P, P + 0.15);
  const pops = (phase: number): number => pop(phase, 1) + pop(phase, -1);
  const alone = (phase: number): number => bump(own(phase, 1), 0.12, 0.5) - bump(own(phase, -1), 0.12, 0.5);
  const swinging = (phase: number): number => bump(own(phase, -1), P, 1) - bump(own(phase, 1), P, 1); // + : the right is in the air

  // ---- the pelvis: held back, let go, and sat down on each splat --------------------------------------------
  const hipFore = sprung(phase => 0.05 - 0.105 * strain(phase), 15, 0.36);
  const hipDrop = sprung(phase => 0.066 + 0.125 * splat(phase) - 0.05 * strain(phase), 21, 0.5);
  const hipPitch = sprung(phase => 0.07 + 0.19 * strain(phase), 13, 0.34);
  const hipYaw = sprung(phase => 0.31 * tug(phase) + 0.11 * swinging(phase), 14, 0.45);
  const hipRoll = sprung(phase => 0.055 * tug(phase), 14, 0.5);
  const hipSway = sprung(phase => 0.05 * alone(phase), 9, 0.7);
  const pelvis = (phase: number): Pelvis => ({ x: hipSway(phase), drop: hipDrop(phase), fore: hipFore(phase),
    pitch: hipPitch(phase), yaw: hipYaw(phase), roll: hipRoll(phase) });

  // ---- the chest and the head come after it, late, and go past -----------------------------------------------
  const lurch = rate(hipFore);
  const lean = sprung(phase => 0.11 + 0.15 * strain(phase) - 0.11 * lurch(phase), 11, 0.3);
  const nod = sprung(phase => -0.5 * lean(phase) + 0.14 * strain(phase) + 0.20 * splat(phase), 9, 0.32);
  const look = sprung(phase => 0.32 * tug(phase), 8, 0.5); // toward the foot that has him
  const twist = sprung(phase => -hipYaw(phase), 12, 0.4);
  const squash = sprung(phase => 1 - 0.15 * splat(phase) + 0.07 * strain(phase), 22, 0.4);

  const legLength = (sign: 1 | -1) => (phase: number): number => {
    const p = own(phase, sign), needed = legReach(sign, pelvis(phase), foot(phase, sign)) / (STRAIGHT * 0.985) - 1;
    const drawn = Math.min(0.32, 0.012 * Math.log1p(Math.exp(needed / 0.012)));
    const wanted = 1 + drawn - 0.13 * bump(p, P + 0.03, P + 0.24) - 0.07 * bump(p, 0, 0.13);
    const least = 1 + needed + 0.004;
    return p < P ? least + 0.008 * Math.log1p(Math.exp((wanted - least) / 0.008)) : wanted;
  };
  const armChannels = (sign: 1 | -1) => {
    const mine = (phase: number): number => hold(own(phase, sign)), other = (phase: number): number => hold(own(phase, -sign));
    const swing = sprung(phase => 1.4 * fore(own(phase, sign)) - 0.30 * mine(phase) + 0.24 * other(phase), 12, 0.3);
    const wide = sprung(phase => 0.28 + 0.20 * strain(phase) + 0.44 * pops(phase), 10, 0.35);
    const bend = sprung(phase => -0.82 - 0.55 * mine(phase) - 0.18 * other(phase) + 0.56 * pops(phase), 13, 0.3);
    const flop = sprung(phase => 0.12 - 0.09 * rate(swing)(phase), 9, 0.3);
    const shrug = sprung(phase => 0.05 + 0.10 * strain(phase), 12, 0.45);
    return { swing, wide, bend, flop, shrug };
  };
  const arms = { 1: armChannels(1), [-1]: armChannels(-1) } as const;
  const lengths = { 1: legLength(1), [-1]: legLength(-1) } as const;

  const sampleBoundary = (phase: number): StickyBoundaryPose => {
    const shinOf = (sign: 1 | -1) => 1 + 1.25 * (lengths[sign](phase) - 1);
    const thighOf = (sign: 1 | -1) => 1 + 0.737 * (lengths[sign](phase) - 1);
    return {
      pelvis: pelvis(phase),
      lean: lean(phase),
      nod: nod(phase),
      look: look(phase),
      twist: twist(phase),
      squash: squash(phase),
      foot: { 1: foot(phase, 1), [-1]: foot(phase, -1) },
      shin: { 1: shinOf(1), [-1]: shinOf(-1) },
      thigh: { 1: thighOf(1), [-1]: thighOf(-1) },
      arm: {
        1: { shrug: arms[1].shrug(phase), swing: arms[1].swing(phase), wide: arms[1].wide(phase), bend: arms[1].bend(phase), flop: arms[1].flop(phase) },
        [-1]: { shrug: arms[-1].shrug(phase), swing: arms[-1].swing(phase), wide: arms[-1].wide(phase), bend: arms[-1].bend(phase), flop: arms[-1].flop(phase) },
      },
    };
  };

  return { P, hipFore, hipDrop, hipPitch, hipYaw, hipRoll, hipSway, pelvis, lean, nod, look, twist, squash, foot, lengths, arms, sampleBoundary };
}

let cachedModel: ReturnType<typeof createStickyWalkModel> | null = null;
const stickyModel = () => (cachedModel ??= createStickyWalkModel());

/**
 * WALKING ON A FLOOR THAT WILL NOT LET GO. A step is three things. The STRAIN: the shoe behind him is stuck, and
 * he goes on without it; the pelvis is held back and turned toward it, the chest leans into the pull, and the leg
 * goes straight and then longer than itself. The POP: its heel rips up, the toe lets go, the leg snaps short and
 * the foot is whipped up under him; everything that was held back goes forward past its place, a moment late
 * each (pelvis, chest, head, hands), and comes back. The SPLAT: the foot is thrown out ahead and slapped down
 * heel first, and he sinks onto it.
 *
 * A planted sole is carried back under him at one even pace and does not slide: the clip is played at the speed
 * that makes that his own. The legs are solved from each sole's path (solvedLegs.ts), for the leg as long as it
 * is at that key; how long that is comes from how far the body has got from the stuck foot.
 *
 * It loops without a join: every channel is a curve that goes round or a spring that has settled into the
 * cycle, the keys are dense, position and length keys carry tangents that go round, and the clip's time 0 is
 * in the quiet of a carry.
 */
export function buildStickyWalkClip(rigId: string, includeTorsoRoot = true): AnimationClip {
  const clip = createAnimationClip({ id: STICKY_WALK_CLIP_ID, name: 'Sticky Walk — Strain, Pop and Splat', rigId, duration: STICKY_WALK_DURATION });
  clip.proceduralOrder = 'keyed-then-procedural';
  const t = solvedTracks(clip, BEATS, true);
  const m = stickyModel();
  const P = m.P;

  t.offset('root', () => [0, 0, 0]);
  t.offset('hips', phase => [m.hipSway(phase), -m.hipDrop(phase), m.hipFore(phase)]);
  t.euler('hips', phase => [m.hipPitch(phase), m.hipYaw(phase), m.hipRoll(phase)]);

  const share = includeTorsoRoot ? [0.34, 0.36, 0.30] : [0, 0.60, 0.40];
  if (includeTorsoRoot) t.euler('torsoRoot', phase => [share[0] * m.lean(phase), 0, -0.5 * m.hipRoll(phase)]);
  t.euler('spine', phase => [share[1] * m.lean(phase), 0.68 * m.twist(phase), -0.5 * m.hipRoll(phase)]);
  t.euler('chest', phase => [share[2] * m.lean(phase), 0.58 * m.twist(phase), -0.4 * m.hipRoll(phase)]);
  t.euler('neck', phase => [0.45 * m.nod(phase), 0.4 * m.look(phase), 0]);
  t.euler('head', phase => [0.55 * m.nod(phase), 0.6 * m.look(phase), 0.5 * m.hipRoll(phase)]);
  // The trunk is squashed by each splat and drawn out by each pull.
  t.scalar('deform.torso.length', m.squash);

  for (const [name, sign] of [['Left', 1], ['Right', -1]] as const) {
    const length = m.lengths[sign];
    const shin = (phase: number): number => 1 + 1.25 * (length(phase) - 1), thigh = (phase: number): number => 1 + 0.737 * (length(phase) - 1);
    const phases = t.times.map((_, i) => (i / (t.times.length - 1)) % 1);
    const solved = phases.map(phase => solveLeg(sign, m.pelvis(phase), m.foot(phase, sign), shin(phase), thigh(phase)));
    t.turns(`hip${name}`, solved.map(leg => leg.hip));
    t.turns(`knee${name}`, solved.map(leg => leg.knee));
    t.turns(`ankle${name}`, solved.map(leg => leg.ankle));
    t.euler(`toe${name}`, () => [0, 0, 0]); // (the shoe is one piece, and hangs from this joint: turning it turns the whole shoe)
    t.scalar(`deform.leg.lower.${name.toLowerCase()}.length`, shin);
    t.scalar(`deform.leg.upper.${name.toLowerCase()}.length`, thigh);

    const a = m.arms[sign];
    t.euler(`clavicle${name}`, phase => [0, 0, sign * a.shrug(phase)]);
    t.euler(`shoulder${name}`, phase => [a.swing(phase), sign * 0.12, sign * a.wide(phase)]);
    t.euler(`elbow${name}`, phase => [a.bend(phase), 0, sign * 0.12]);
    t.euler(`wrist${name}`, phase => [a.flop(phase), sign * 0.12, sign * 0.05]);
  }

  // (a contact cannot wrap the clip's end: the left shoe's, which is planted across it, is listed in two parts)
  const planted = (side: 'Left' | 'Right', part: string, start: number, end: number) => ({
    id: `${clip.id}:shoe-${side}${part}`, start: start * clip.duration, end: end * clip.duration,
    effector: `foot${side}`, mode: 'custom' as const, weight: 1,
    metadata: { surface: 'goo', planarContact: 'stuck', verticalContact: 'ground', locking: 'pace-matched: the clip is played at the speed that holds a planted shoe still' },
  });
  const leftDown = 1 - START, rightDown = frac(0.5 - START);
  clip.contacts = [planted('Left', '-a', leftDown, 1), planted('Left', '-b', 0, leftDown + P - 1), planted('Right', '', rightDown, rightDown + P)];
  clip.markers = [
    { id: `${clip.id}:right-down`, time: rightDown * clip.duration, name: 'Right shoe is slapped down' },
    { id: `${clip.id}:left-free`, time: (leftDown + P - 1) * clip.duration, name: 'Left shoe comes free' },
    { id: `${clip.id}:left-down`, time: leftDown * clip.duration, name: 'Left shoe is slapped down' },
    { id: `${clip.id}:right-free`, time: (rightDown + P) * clip.duration, name: 'Right shoe comes free' }];
  clip.tags = ['player', 'starter-authored', 'sticky', 'locomotion', 'effort', 'in-place'];
  clip.metadata = { starterQuality: 'authored-foundation', starterCatalogVersion: 41,
    performance: 'Strain, pop and splat: held back by the stuck shoe until the leg is drawn out long, let go all at once so that pelvis, chest, head and hands go forward past their places one after another, and sat down on the foot slapped out ahead',
    legSolve: 'Each sole follows a path on the floor; hip, knee and ankle keys are solved from it at build time, for the leg as long as it is at that key',
    metresPerCycle: STICKY_WALK_METRES, plantedShare: STICKY_WALK_PLANTED,
    footContactPolicy: 'A planted shoe is carried back under him at one even pace, so that played at the matching speed it stays where it stuck',
    loopPolicy: 'Curves that go round and springs settled into the cycle; dense keys; position and length keys carry tangents that go round; time 0 is mid-carry',
    elasticityPolicy: 'Leg and trunk lengths are keyed (a stuck leg is as long as it has to be, snaps short as it lets go and as it is set down; the trunk is squashed by a splat and drawn out by a pull); the arms take the shared profile' };
  return clip;
}

/**
 * NON-STICKY RUN -> STICKY WALK:
 * One shoe plants. The hips drop, the chest overtakes them, then the hands
 * catch up. The free knee swings under him into the walk's first live stride.
 */
export function buildStickyEnterClip(rigId: string, includeTorsoRoot = true): AnimationClip {
  const clip = createAnimationClip({
    id: STICKY_ENTER_CLIP_ID,
    name: 'Run to Sticky — Sudden Catch and Splat',
    rigId,
    duration: STICKY_ENTER_DURATION,
  });
  clip.loop = { mode: 'once', seamless: false };
  clip.proceduralOrder = 'keyed-then-procedural';
  const t = onceTracks(clip, 36);
  // Match the speed as well as the pose at the handover. The walk starts
  // halfway through a carry, with both arms and the raised heel in motion.
  const walk = stickyModel();
  const h = 0.004, end = walk.sampleBoundary(0), before = walk.sampleBoundary(-h), after = walk.sampleBoundary(h);
  const intoWalk = (at: (pose: StickyBoundaryPose) => number, knots: Knot[]) =>
    openCurve([...knots, [1, at(end), (at(after) - at(before)) * clip.duration / (2 * h * STICKY_WALK_DURATION)]]);

  // Stagger the catch from the hips up through the spine. A smaller
  // compression after the overshoot sets up the first peel.
  const hipSway = intoWalk(p => p.pelvis.x, [[0, -0.025, 0], [0.28, -0.048, 0], [0.67, 0.032, 0], [0.87, 0.009]]);
  const hipDrop = intoWalk(p => p.pelvis.drop, [[0, 0.055, 0], [0.295, 0.194, 0], [0.54, 0.104, 0], [0.72, 0.134, 0]]);
  const hipFore = intoWalk(p => p.pelvis.fore ?? 0, [[0, 0.08, 0], [0.255, 0.149, 0], [0.57, -0.054, 0]]);
  const hipPitch = intoWalk(p => p.pelvis.pitch, [[0, 0.10, 0], [0.30, 0.282, 0], [0.62, 0.14]]);
  const hipYaw = intoWalk(p => p.pelvis.yaw, [[0, -0.14, 0], [0.31, -0.23, 0], [0.72, -0.026]]);
  const hipRoll = intoWalk(p => p.pelvis.roll, [[0, -0.03, 0], [0.31, -0.08, 0], [0.69, 0.025, 0], [0.9, -0.002]]);
  const pelvis = (u: number): Pelvis => ({ x: hipSway(u), drop: hipDrop(u), fore: hipFore(u),
    pitch: hipPitch(u), yaw: hipYaw(u), roll: hipRoll(u) });
  const lean = intoWalk(p => p.lean, [[0, 0.22, 0], [0.34, 0.436, 0], [0.62, 0.245]]);
  const nod = intoWalk(p => p.nod, [[0, -0.08, 0], [0.30, 0.17], [0.48, 0.34, 0], [0.79, 0.08]]);
  const look = intoWalk(p => p.look, [[0, 0, 0], [0.38, -0.29, 0], [0.72, -0.13, 0], [0.91, -0.18, 0]]);
  const twist = intoWalk(p => p.twist, [[0, 0.16, 0], [0.36, 0.28, 0], [0.68, 0.074, 0], [0.91, 0.20, 0]]);
  const squash = intoWalk(p => p.squash, [[0, 1.02, 0], [0.32, 0.835, 0], [0.57, 1.091, 0], [0.78, 0.954, 0]]);

  // The planted sole travels at floor speed all the way through the join.
  // Keep the free heel trailing until the hips rebound, then arc forward
  // once. Crossing back under the body here used to reverse the step.
  const carry = TRAVEL / STICKY_WALK_PLANTED * clip.duration / STICKY_WALK_DURATION;
  const leftLift = openCurve([[0, 0.04, -0.2], [0.14, 0, 0], [1, 0, 0]]);
  const leftHeel = openCurve([[0, -0.22, 0], [0.14, 0, 0], [1, 0, 0]]);
  const rightFore = intoWalk(p => p.foot[-1].fore, [[0, -0.34, -0.36], [0.28, -0.415, 0], [0.61, -0.32]]);
  const rightLift = intoWalk(p => p.foot[-1].lift, [[0, 0.14, 0], [0.34, 0.175, 0], [0.61, 0.11, 0]]);
  const rightHeel = intoWalk(p => p.foot[-1].heel, [[0, 0.55, 0], [0.42, 0.78], [0.72, 0.89, 0]]);
  const rightSide = intoWalk(p => p.foot[-1].side, [[0, 0.03, 0], [0.53, 0.083, 0]]);
  const footOf = (sign: 1 | -1, u: number): Foot => sign > 0
    ? { ...end.foot[1], fore: end.foot[1].fore + carry * (1 - u), lift: leftLift(u), heel: leftHeel(u) }
    : { ...end.foot[-1], side: rightSide(u), fore: rightFore(u), lift: rightLift(u), heel: rightHeel(u) };

  t.offset('root', () => [0, 0, 0]);
  t.offset('hips', u => [hipSway(u), -hipDrop(u), hipFore(u)]);
  t.euler('hips', u => [hipPitch(u), hipYaw(u), hipRoll(u)]);

  const share = includeTorsoRoot ? [0.34, 0.36, 0.30] : [0, 0.60, 0.40];
  if (includeTorsoRoot) t.euler('torsoRoot', u => [share[0] * lean(u), 0, -0.5 * hipRoll(u)]);
  t.euler('spine', u => [share[1] * lean(u), 0.68 * twist(u), -0.5 * hipRoll(u)]);
  t.euler('chest', u => [share[2] * lean(u), 0.58 * twist(u), -0.4 * hipRoll(u)]);
  t.euler('neck', u => [0.45 * nod(u), 0.4 * look(u), 0]);
  t.euler('head', u => [0.55 * nod(u), 0.6 * look(u), 0.5 * hipRoll(u)]);
  t.scalar('deform.torso.length', squash);

  for (const [name, sign] of [['Left', 1], ['Right', -1]] as const) {
    // Soften the knee before full extension. The moving shoe recoils into
    // the walk's shortened leg, with its own release speed.
    const compression = intoWalk(p => (p.shin[sign] - 1) / 1.25, sign > 0
      ? [[0, 0], [0.29, -0.096, 0], [0.56, 0.035, 0], [0.83, -0.018, 0]]
      : [[0, 0], [0.29, -0.055, 0], [0.56, 0.048, 0], [0.84, -0.13, 0]]);
    const legLen = (u: number): number => {
      const wanted = 1 + compression(u);
      const least = legReach(sign, pelvis(u), footOf(sign, u)) / (STRAIGHT * 0.985) + 0.004;
      const soft = least + 0.009 * Math.log1p(Math.exp((wanted - least) / 0.009));
      return lerp(soft, wanted, smooth((u - 0.83) / 0.17));
    };
    const shin = (u: number): number => 1 + 1.25 * (legLen(u) - 1);
    const thigh = (u: number): number => 1 + 0.737 * (legLen(u) - 1);
    const solved = t.us.map(u => solveLeg(sign, pelvis(u), footOf(sign, u), shin(u), thigh(u)));
    t.turns(`hip${name}`, solved.map(leg => leg.hip));
    t.turns(`knee${name}`, solved.map(leg => leg.knee));
    t.turns(`ankle${name}`, solved.map(leg => leg.ankle));
    t.euler(`toe${name}`, () => [0, 0, 0]);
    t.scalar(`deform.leg.lower.${name.toLowerCase()}.length`, shin);
    t.scalar(`deform.leg.upper.${name.toLowerCase()}.length`, thigh);

    // The elbows open after the shoulders, then the loose wrists follow.
    const swing = intoWalk(p => p.arm[sign].swing, sign > 0
      ? [[0, -0.58, 0], [0.36, 0.56, 0], [0.68, 0.11]]
      : [[0, 0.62, 0], [0.42, -0.52], [0.73, -0.93, 0]]);
    const wide = intoWalk(p => p.arm[sign].wide, [[0, 0.14, 0], [0.37, 0.935, 0], [0.75, 0.637, 0]]);
    const bend = intoWalk(p => p.arm[sign].bend, [[0, -1.32, 0], [0.43, -0.31, 0], [0.68, -0.68, 0]]);
    const flop = intoWalk(p => p.arm[sign].flop, [[0, 0.04, 0], [0.48, -0.39, 0], [0.81, sign > 0 ? 0.58 : 0.18]]);
    const shrug = intoWalk(p => p.arm[sign].shrug, [[0, 0.02, 0], [0.31, 0.22, 0], [0.65, 0.106]]);
    t.euler(`clavicle${name}`, u => [0, 0, sign * shrug(u)]);
    t.euler(`shoulder${name}`, u => [swing(u), sign * 0.12, sign * wide(u)]);
    t.euler(`elbow${name}`, u => [bend(u), 0, sign * 0.12]);
    t.euler(`wrist${name}`, u => [flop(u), sign * 0.12, sign * 0.05]);
  }

  clip.contacts = [{
    id: `${clip.id}:stick`, start: 0.14 * clip.duration, end: clip.duration, effector: 'footLeft',
    mode: 'custom', weight: 1, metadata: { surface: 'goo', planarContact: 'stuck', verticalContact: 'ground' },
  }];
  clip.markers = [
    { id: `${clip.id}:catch`, time: 0.14 * clip.duration, name: 'Lead shoe sticks abruptly' },
    { id: `${clip.id}:balance`, time: 0.37 * clip.duration, name: 'Arms fling wide to catch balance' },
  ];
  clip.tags = ['player', 'starter-authored', 'sticky', 'transition', 'locomotion', 'in-place'];
  clip.metadata = {
    starterQuality: 'authored-foundation',
    starterCatalogVersion: 51,
    performance: 'Abrupt goo catch: lead foot sticks mid-stride, chest pitches forward into a squash with arms flung wide for balance, then settles seamlessly into sticky-walk',
  };
  return clip;
}

/**
 * STICKY WALK -> NON-STICKY RUN:
 * Starts directly from `player.sticky-walk` strain posture; the trailing stuck
 * shoe snaps free with a brisk elastic heel-flick pop, BoneMan springs tall and
 * forward with a relief stride, and arms tuck sharply back into runner form.
 */
export function buildStickyExitClip(rigId: string, includeTorsoRoot = true): AnimationClip {
  const clip = createAnimationClip({
    id: STICKY_EXIT_CLIP_ID,
    name: 'Sticky to Run — Rip Free and Spring Stride',
    rigId,
    duration: STICKY_EXIT_DURATION,
  });
  clip.loop = { mode: 'once', seamless: false };
  clip.proceduralOrder = 'keyed-then-procedural';
  const t = onceTracks(clip, 36);
  const start = stickyModel().sampleBoundary(0);

  // Pelvis: starts held back & low in sticky-walk -> snaps up & forward on pop -> crisp runner bounce
  const hipSway = openCurve([[0, start.pelvis.x, 0], [0.24, 0.06], [0.58, -0.028], [1, 0.018, 0]]);
  const hipDrop = openCurve([[0, start.pelvis.drop, 0], [0.20, start.pelvis.drop + 0.045], [0.46, 0.012], [0.74, 0.072], [1, 0.048, 0]]);
  const hipFore = openCurve([[0, start.pelvis.fore ?? 0, 0], [0.20, -0.065], [0.50, 0.125], [1, 0.075, 0]]);
  const hipPitch = openCurve([[0, start.pelvis.pitch, 0], [0.20, 0.24], [0.52, 0.06], [1, 0.11, 0]]);
  const hipYaw = openCurve([[0, start.pelvis.yaw, 0], [0.22, 0.30], [0.56, -0.18], [1, 0.12, 0]]);
  const hipRoll = openCurve([[0, start.pelvis.roll, 0], [0.24, 0.07], [0.58, -0.03], [1, 0.02, 0]]);
  const pelvis = (u: number): Pelvis => ({ x: hipSway(u), drop: hipDrop(u), fore: hipFore(u),
    pitch: hipPitch(u), yaw: hipYaw(u), roll: hipRoll(u) });

  // Torso & head: heavy strain -> relief snap-up stretch -> athletic forward run drive
  const lean = openCurve([[0, start.lean, 0], [0.245, 0.35, 0], [0.475, 0.072, 0], [0.66, 0.26, 0], [1, 0.22, 0]]);
  const nod = openCurve([[0, start.nod, 0], [0.285, 0.215, 0], [0.55, -0.18, 0], [0.74, -0.03, 0], [1, -0.08, 0]]);
  const look = openCurve([[0, start.look, 0], [0.22, 0.24], [0.56, 0.0], [1, 0, 0]]);
  const twist = openCurve([[0, start.twist, 0], [0.24, -0.24], [0.58, 0.18], [1, -0.14, 0]]);
  const squash = openCurve([[0, start.squash, 0], [0.19, 0.848, 0], [0.41, 1.142, 0], [0.585, 0.936, 0], [0.78, 1.056, 0], [1, 1, 0]]);

  // Feet: left shoe strains back, pops free at u=0.28 with high heel whip, drives into clean forward run stride
  const leftFore = openCurve([[0, start.foot[1].fore, 0], [0.24, -0.46], [0.46, -0.14], [0.74, 0.34], [1, 0.18, -0.6]]);
  const leftLift = openCurve([[0, start.foot[1].lift, 0], [0.24, 0, 0], [0.485, 0.225, 0], [0.64, 0.135], [0.80, 0, 0], [1, 0, 0]]);
  const leftHeel = openCurve([[0, start.foot[1].heel, 0], [0.24, 0.18], [0.413, 0.95, 0], [0.69, -0.205, 0], [0.82, 0, 0], [1, 0.06, 0]]);
  const leftSide = openCurve([[0, start.foot[1].side, 0], [0.45, 0.06], [1, 0.02, 0]]);
  const leftToe = openCurve([[0, start.foot[1].toeOut, 0], [0.45, 0.04], [1, 0.04, 0]]);

  // Right foot pushes off clean dry ground into spring stride
  const rightFore = openCurve([[0, start.foot[-1].fore, 0], [0.26, 0.24], [0.54, -0.04], [0.82, -0.34], [1, -0.22, 0.6]]);
  const rightLift = openCurve([[0, start.foot[-1].lift, 0], [0.22, 0, 0], [0.56, 0, 0], [0.80, 0.18], [1, 0.22, 0]]);
  const rightHeel = openCurve([[0, start.foot[-1].heel, 0], [0.24, 0, 0], [0.58, 0.16], [0.84, 0.72], [1, 0.55, 0]]);
  const rightSide = openCurve([[0, start.foot[-1].side, 0], [0.60, 0.02], [1, 0.02, 0]]);
  const rightToe = openCurve([[0, start.foot[-1].toeOut, 0], [0.60, 0.05], [1, 0.04, 0]]);

  const footOf = (sign: 1 | -1, u: number): Foot => sign > 0
    ? { side: leftSide(u), fore: leftFore(u), lift: Math.max(0, leftLift(u)), toeOut: leftToe(u), heel: leftHeel(u) }
    : { side: rightSide(u), fore: rightFore(u), lift: Math.max(0, rightLift(u)), toeOut: rightToe(u), heel: rightHeel(u) };

  t.offset('root', () => [0, 0, 0]);
  t.offset('hips', u => [hipSway(u), -hipDrop(u), hipFore(u)]);
  t.euler('hips', u => [hipPitch(u), hipYaw(u), hipRoll(u)]);

  const share = includeTorsoRoot ? [0.34, 0.36, 0.30] : [0, 0.60, 0.40];
  if (includeTorsoRoot) t.euler('torsoRoot', u => [share[0] * lean(u), 0, -0.5 * hipRoll(u)]);
  t.euler('spine', u => [share[1] * lean(u), 0.68 * twist(u), -0.5 * hipRoll(u)]);
  t.euler('chest', u => [share[2] * lean(u), 0.58 * twist(u), -0.4 * hipRoll(u)]);
  t.euler('neck', u => [0.45 * nod(u), 0.4 * look(u), 0]);
  t.euler('head', u => [0.55 * nod(u), 0.6 * look(u), 0.5 * hipRoll(u)]);
  t.scalar('deform.torso.length', squash);

  for (const [name, sign] of [['Left', 1], ['Right', -1]] as const) {
    const startArm = start.arm[sign];
    // Left leg stretches as it strains free then snaps short in elastic recoil; right drives cleanly
    const legLen = (u: number): number => {
      const f = footOf(sign, u), p = pelvis(u);
      const needed = legReach(sign, p, f) / (STRAIGHT * 0.985) - 1;
      const drawn = sign > 0 ? 0.16 * bump(u, 0.03, 0.33) - 0.13 * bump(u, 0.30, 0.61) : 0.05 * bump(u, 0.35, 0.65);
      const wanted = 1 + drawn;
      const least = 1 + needed + 0.004;
      return least + 0.009 * Math.log1p(Math.exp((wanted - least) / 0.009));
    };
    const shin = (u: number): number => lerp(start.shin[sign], 1 + 1.25 * (legLen(u) - 1), smooth(u / 0.18));
    const thigh = (u: number): number => lerp(start.thigh[sign], 1 + 0.737 * (legLen(u) - 1), smooth(u / 0.18));
    const solved = t.us.map(u => solveLeg(sign, pelvis(u), footOf(sign, u), shin(u), thigh(u)));
    t.turns(`hip${name}`, solved.map(leg => leg.hip));
    t.turns(`knee${name}`, solved.map(leg => leg.knee));
    t.turns(`ankle${name}`, solved.map(leg => leg.ankle));
    t.euler(`toe${name}`, () => [0, 0, 0]);
    t.scalar(`deform.leg.lower.${name.toLowerCase()}.length`, shin);
    t.scalar(`deform.leg.upper.${name.toLowerCase()}.length`, thigh);

    // Arms whip from wide sticky balance into tight athletic runner elbows
    const endSwing = sign > 0 ? -0.56 : 0.58;
    const swing = openCurve([[0, startArm.swing, 0], [0.24, startArm.swing - sign * 0.18], [0.56, -endSwing * 0.7], [1, endSwing, 0]]);
    const wide = openCurve([[0, startArm.wide, 0], [0.30, startArm.wide + 0.31, 0], [0.61, 0.22], [1, 0.12, 0]]);
    const bend = openCurve([[0, startArm.bend, 0], [0.235, -0.43], [0.655, -1.445, 0], [1, -1.34, 0]]);
    const flop = openCurve([[0, startArm.flop, 0], [0.355, -0.33, 0], [0.71, 0.11, 0], [1, 0.03, 0]]);
    const shrug = openCurve([[0, startArm.shrug, 0], [0.28, 0.16], [0.64, 0.04], [1, 0.02, 0]]);
    t.euler(`clavicle${name}`, u => [0, 0, sign * shrug(u)]);
    t.euler(`shoulder${name}`, u => [swing(u), sign * 0.12, sign * wide(u)]);
    t.euler(`elbow${name}`, u => [bend(u), 0, sign * 0.12]);
    t.euler(`wrist${name}`, u => [flop(u), sign * 0.12, sign * 0.05]);
  }

  clip.markers = [
    { id: `${clip.id}:pop-free`, time: 0.28 * clip.duration, name: 'Stuck shoe snaps free from goo' },
    { id: `${clip.id}:spring`, time: 0.41 * clip.duration, name: 'Elastic relief stride into run' },
  ];
  clip.tags = ['player', 'starter-authored', 'sticky', 'transition', 'locomotion', 'in-place'];
  clip.metadata = {
    starterQuality: 'authored-foundation',
    starterCatalogVersion: 51,
    performance: 'Rip free and spring: starts in sticky-walk strain, trailing shoe snaps free with a brisk heel flick and elastic rebound, tucking arms sharply into a clean running stride',
  };
  return clip;
}

