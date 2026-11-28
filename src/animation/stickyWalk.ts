import { createAnimationClip } from './document';
import { STRAIGHT, legReach, solveLeg, solvedTracks, type Foot, type Pelvis } from './solvedLegs';
import type { AnimationClip } from './types';

export const STICKY_WALK_CLIP_ID = 'player.sticky-walk';
/** A cycle (two steps) at the pace its floor is usually given, 1.4 m/s: the clip's seconds are then the game's. */
export const STICKY_WALK_DURATION = 1.22;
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
  t.offset('root', () => [0, 0, 0]);
  t.offset('hips', phase => [hipSway(phase), -hipDrop(phase), hipFore(phase)]);
  t.euler('hips', phase => [hipPitch(phase), hipYaw(phase), hipRoll(phase)]);

  // ---- the chest and the head come after it, late, and go past -----------------------------------------------
  const lurch = rate(hipFore);
  const lean = sprung(phase => 0.11 + 0.15 * strain(phase) - 0.11 * lurch(phase), 11, 0.3);
  const nod = sprung(phase => -0.5 * lean(phase) + 0.14 * strain(phase) + 0.20 * splat(phase), 9, 0.32);
  const look = sprung(phase => 0.32 * tug(phase), 8, 0.5); // toward the foot that has him
  const twist = sprung(phase => -hipYaw(phase), 12, 0.4);
  const share = includeTorsoRoot ? [0.34, 0.36, 0.30] : [0, 0.60, 0.40];
  if (includeTorsoRoot) t.euler('torsoRoot', phase => [share[0] * lean(phase), 0, -0.5 * hipRoll(phase)]);
  t.euler('spine', phase => [share[1] * lean(phase), 0.68 * twist(phase), -0.5 * hipRoll(phase)]);
  t.euler('chest', phase => [share[2] * lean(phase), 0.58 * twist(phase), -0.4 * hipRoll(phase)]);
  t.euler('neck', phase => [0.45 * nod(phase), 0.4 * look(phase), 0]);
  t.euler('head', phase => [0.55 * nod(phase), 0.6 * look(phase), 0.5 * hipRoll(phase)]);
  // The trunk is squashed by each splat and drawn out by each pull.
  const squash = sprung(phase => 1 - 0.15 * splat(phase) + 0.07 * strain(phase), 22, 0.4);
  t.scalar('deform.torso.length', squash);

  for (const [name, sign] of [['Left', 1], ['Right', -1]] as const) {
    // ---- a leg: as long as it has to be to hold on, short as it lets go, short again as it is set down ----
    const length = (phase: number): number => {
      const p = own(phase, sign), needed = legReach(sign, pelvis(phase), foot(phase, sign)) / (STRAIGHT * 0.985) - 1;
      // As long as it has to be and never shorter (the corner where the stretch begins is rounded from above), up
      // to a third longer than it is. Let go, it is still as long as it has to be: it is the FOOT that is whipped
      // in under him, and the leg comes short as the foot arrives, then shorter than itself, then back.
      const drawn = Math.min(0.32, 0.012 * Math.log1p(Math.exp(needed / 0.012)));
      const wanted = 1 + drawn - 0.13 * bump(p, P + 0.03, P + 0.24) - 0.07 * bump(p, 0, 0.13);
      // (a shoe on the floor is never on a leg too short to keep it there: it is squashed only by as much as its knee has to give)
      const least = 1 + needed + 0.004;
      return p < P ? least + 0.008 * Math.log1p(Math.exp((wanted - least) / 0.008)) : wanted;
    };
    const shin = (phase: number): number => 1 + 1.25 * (length(phase) - 1), thigh = (phase: number): number => 1 + 0.737 * (length(phase) - 1);
    const phases = t.times.map((_, i) => (i / (t.times.length - 1)) % 1);
    const solved = phases.map(phase => solveLeg(sign, pelvis(phase), foot(phase, sign), shin(phase), thigh(phase)));
    t.turns(`hip${name}`, solved.map(leg => leg.hip));
    t.turns(`knee${name}`, solved.map(leg => leg.knee));
    t.turns(`ankle${name}`, solved.map(leg => leg.ankle));
    t.euler(`toe${name}`, () => [0, 0, 0]); // (the shoe is one piece, and hangs from this joint: turning it turns the whole shoe)
    t.scalar(`deform.leg.lower.${name.toLowerCase()}.length`, shin);
    t.scalar(`deform.leg.upper.${name.toLowerCase()}.length`, thigh);

    // ---- an arm: forward as its own leg goes back, reaching into the pull, flung as the foot comes free ----
    const mine = (phase: number): number => hold(own(phase, sign)), other = (phase: number): number => hold(own(phase, -sign));
    const swing = sprung(phase => 1.4 * fore(own(phase, sign)) - 0.30 * mine(phase) + 0.24 * other(phase), 12, 0.3);
    const wide = sprung(phase => 0.28 + 0.20 * strain(phase) + 0.44 * pops(phase), 10, 0.35);
    const bend = sprung(phase => -0.82 - 0.55 * mine(phase) - 0.18 * other(phase) + 0.56 * pops(phase), 13, 0.3);
    const flop = sprung(phase => 0.12 - 0.09 * rate(swing)(phase), 9, 0.3);
    const shrug = sprung(phase => 0.05 + 0.10 * strain(phase), 12, 0.45);
    t.euler(`clavicle${name}`, phase => [0, 0, sign * shrug(phase)]);
    t.euler(`shoulder${name}`, phase => [swing(phase), sign * 0.12, sign * wide(phase)]);
    t.euler(`elbow${name}`, phase => [bend(phase), 0, sign * 0.12]);
    t.euler(`wrist${name}`, phase => [flop(phase), sign * 0.12, sign * 0.05]);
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
