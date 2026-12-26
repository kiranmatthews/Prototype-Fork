import * as THREE from 'three';
import type { Crate, Enemy } from '../level';
import { CRATE_SIZE } from '../crateDimensions';

/**
 * THE CARGO BOT rolls to and fro with a real box held out in front of it. What is in its arms is what it is good for:
 *
 * - WOOD (or any box that breaks) is a shield. The Spin that breaks it shoves the bot back out of its own reach, so it
 *   takes one blow for the box and another, a beat later, for the bot. Close to an edge the one is enough: it goes
 *   overboard. From behind and from above it has no shield.
 * - AN ARROW is a spring that drives about: he can stay on it, and it carries him along under whatever hangs overhead.
 * - TNT burns when it is landed on, like any other. The bot then comes after him with it, until it goes off.
 *
 * Its box is one of the level's own: counted, broken, bounced on and blown up like the rest. Beaten, the bot drops it.
 */
export const CARRIER = {
  /** The middle of its box is this far in front of its own, and the box's bottom this high off the floor. */
  lead: 1.16, lift: .34,
  /** Its own body. No higher than its box, so that landing on the one never meets the other. */
  width: 1, height: 1.48,
  /** How far beside its head he may still land on it. */
  head: .3,
  /** It turns on the spot in one beat; with a lit fuse in its arms it is quicker. */
  turn: 28 / 60, spinRound: 12 / 60,
  /** As its box goes it is shoved back for a beat, out of the way of whoever comes on at the speed he had, and is dizzy for
   * another half: harmless all the time, and there to be hit as soon as the Spin that broke the box is over. */
  shove: 28 / 60, reel: 42 / 60, sameSpin: 18 / 60, least: 10, most: 26,
  /** Without a box it is in more of a hurry; after him with a burning one, more still. */
  bare: 1.35, chase: 2.4,
} as const;

/** What a cargo bot remembers besides its place and its state. */
export interface CarrierState {
  /** It had its box in the last step. */
  had: boolean;
  /** Which way it goes on after it has turned, and how long it takes over that. */
  next: number; turn: number;
  /** Which way it is being shoved, and how fast at first. */
  away: number; push: number;
  /** Harmless until he has got clear of it once. */
  grace: boolean;
  /** Where he was in the last step, along its lane. */
  prey: number | null;
  /** How far the floor of its lane goes: shoved beyond that, it falls. */
  floor: [number, number];
}
export const newCarrier = (floor: [number, number]): CarrierState =>
  ({ had: true, next: -1, turn: CARRIER.turn, away: 0, push: 0, grace: false, prey: null, floor });

const EDGE = 1 / 120; // (half a step: a state of n steps lasts n steps)
const facing = (e: Enemy, dir: number): number => e.axis === 'z' ? (dir > 0 ? 0 : Math.PI) : dir * Math.PI / 2;
export const holdsBox = (e: Enemy): boolean => !!e.cargo && e.cargo.alive && e.cargo.held === true;

/** One step of its round, with him at `player`. */
export function stepCarrier(e: Enemy, dt: number, player: THREE.Vector3): void {
  const bot = e.bot!, key = e.axis === 'z' ? 'z' : 'x', at = e.group.position, gap = player[key] - at[key];
  const holding = holdsBox(e), lit = holding && e.cargo!.fuse !== undefined;
  const speed = bot.prey === null || dt <= 0 ? 0 : Math.abs(player[key] - bot.prey) / dt;
  bot.prey = player[key];
  e.stateT += dt;
  if (bot.had && !holding) {
    // (hit when it is more than half round, that is the way it goes on)
    if (e.state === 'turn' && e.stateT > bot.turn / 2) e.dir = bot.next;
    // Whoever comes on at the speed he has reaches it again just one beat later, as it comes to a stop.
    e.state = 'reel'; e.stateT = 0; bot.grace = true; bot.away = -Math.sign(gap) || e.dir;
    bot.push = THREE.MathUtils.clamp(2 * speed - 5.3, CARRIER.least, CARRIER.most);
  }
  bot.had = holding;
  if (lit && e.state === 'patrol') { e.state = 'chase'; e.stateT = 0; }
  const turnTo = (next: number, seconds: number): void => { e.state = 'turn'; e.stateT = 0; bot.next = next; bot.turn = seconds; };
  if (e.state === 'reel') {
    const u = Math.min(1, e.stateT / CARRIER.shove);
    at[key] += bot.away * bot.push * (1 - u) * dt;
    if (at[key] < bot.floor[0] || at[key] > bot.floor[1]) e.state = 'overboard';
    else if (e.stateT > CARRIER.reel - EDGE) { e.state = 'patrol'; e.stateT = 0; }
  } else if (e.state === 'turn') {
    const u = THREE.MathUtils.smoothstep(e.stateT, 0, bot.turn), from = facing(e, e.dir), to = facing(e, bot.next);
    e.group.rotation.y = from + (to - from) * u;
    if (e.stateT > bot.turn - EDGE) { e.dir = bot.next; e.state = lit ? 'chase' : 'patrol'; e.stateT = 0; }
  } else if (e.state === 'chase') {
    const want = Math.sign(gap) || e.dir;
    if (want !== e.dir && Math.abs(gap) > .7) turnTo(want, CARRIER.spinRound);
    else if (Math.abs(gap) > CARRIER.lead) at[key] = THREE.MathUtils.clamp(at[key] + e.dir * e.speed * CARRIER.chase * dt, e.x0, e.x1);
  } else if (e.x0 < e.x1 && e.speed > 0) {
    const way = e.speed * (holding ? 1 : CARRIER.bare) * dt, end = e.dir > 0 ? e.x1 : e.x0, left = (end - at[key]) * e.dir;
    if (left > way) at[key] += e.dir * way;
    // (shoved out beyond its lane it turns round where it is)
    else { if (left > -way) at[key] = end; turnTo(-e.dir, CARRIER.turn); }
  }
  if (e.state !== 'turn') e.group.rotation.y = facing(e, e.dir);
  if (bot.grace && e.state !== 'reel' && (Math.abs(gap) > 1.9 || player.y > e.baseY + CARRIER.height + .6)) bot.grace = false;
  // Test the bearing of the box, even partway through a turn. A player
  // beside an arm can reach the cab without breaking a shield in front.
  const dx = player.x - at.x, dz = player.z - at.z, yaw = e.group.rotation.y;
  const ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const across = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const shielded = holding && ahead > .3 && Math.abs(across) < ahead + .24;
  const reeling = e.state === 'reel' || e.state === 'overboard';
  e.spinKill = e.meleeKill = !shielded && (!reeling || e.stateT > CARRIER.sameSpin);
  e.stompKill = true;
  e.touchHurt = !reeling && !bot.grace;
}

const middle = new THREE.Vector3();
/** Where the middle of its box is held. */
export function carriedAt(e: Enemy, target = middle): THREE.Vector3 {
  const yaw = e.group.rotation.y;
  return target.set(e.group.position.x + Math.sin(yaw) * CARRIER.lead, e.baseY + CARRIER.lift + CRATE_SIZE / 2, e.group.position.z + Math.cos(yaw) * CARRIER.lead);
}
/** Puts its box where its arms are. Whoever stands on it goes along. */
export function carryBox(e: Enemy, first = false): void {
  const c = e.cargo;
  if (!c || !holdsBox(e)) return;
  const to = carriedAt(e), from = c.mesh.position;
  c.lastDelta ??= new THREE.Vector3();
  if (first) c.lastDelta.set(0, 0, 0); else c.lastDelta.set(to.x - from.x, 0, to.z - from.z);
  from.copy(to); c.mesh.rotation.y = e.group.rotation.y; c.mesh.userData.baseY = to.y;
  c.box.setFromCenterAndSize(to, SIZE);
}
const SIZE = new THREE.Vector3(CRATE_SIZE, CRATE_SIZE, CRATE_SIZE);
/** Lets go of it: from here on it is a box like any other, and falls. */
export function dropBox(e: Enemy): Crate | undefined {
  const c = e.cargo;
  if (!c || !holdsBox(e)) return undefined;
  c.held = false; c.lastDelta?.set(0, 0, 0); c.mesh.rotation.y = 0; c.mesh.userData.groundBaseY = e.baseY;
  return c;
}
