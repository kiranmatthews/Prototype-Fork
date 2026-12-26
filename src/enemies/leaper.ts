import * as THREE from 'three';
import type { Enemy } from '../level';

/**
 * THE MARLIN leaps out of the water below, in time. One beat ahead a spout goes up where it will come; then it stands in the
 * way for about a beat, bill first on the way up. At the top it turns over, and from there on its back is there to be landed
 * on: that throws him up like any other enemy, and only sends the marlin home. It is back after a round's rest. A Spin is the
 * end of it, at any moment; but the sea has more than one, and a little later another comes up in its place and in its time.
 */
export const LEAPER = {
  /** Seconds: from one spout to the next, how long the spout warns of it, and how long it is out of the water. */
  cycle: 112 / 60, warn: 28 / 60, air: 60 / 60,
  /** How far under the top of its leap the water is, if the level does not say. */
  depth: 12,
  /** Its body, in metres: along its length and through it. */
  length: 2.3, girth: .85,
  /** The forward speed its path is drawn with (m/s): how sharply it turns over at the top. */
  carry: 13,
  /** Its back is up from this much of the climb left (m/s) on, and he may land this far beside it. */
  back: 9, beside: .3,
  /** Rounds that begin without one: after he has landed on its back, and after a Spin was the end of it. */
  rest: 2, next: 3,
} as const;

/** What a marlin knows besides its place and its state. */
export interface LeaperState {
  /** How far into its round it is (s), and how long that round is. */
  t: number; cycle: number;
  /** The height of the water, and of its own middle at the top of the leap. */
  water: number; top: number;
  /** How many times its round has to begin again before it comes up once more: what is left of the round in which he landed on
   * its back, and all of the next. (The one after a Spin needs a round longer.) */
  rest: number;
  /** Paid for once. */
  paid: boolean;
}
export const newLeaper = (top: number, depth: number, cycle: number): LeaperState =>
  ({ t: 0, cycle: Math.max(cycle, LEAPER.warn + LEAPER.air), water: top - depth, top, rest: 0, paid: false });

/** One step of its round. */
export function stepLeaper(e: Enemy, dt: number): void {
  const fish = e.fish!, key = e.axis === 'z' ? 'z' : 'x', at = e.group.position;
  const enter = (state: string): void => { if (e.state !== state) { e.state = state; e.stateT = 0; } };
  e.stateT += dt;
  // (its round goes on while it falls and while it rests: whenever it is back, it is back in time)
  fish.t += dt;
  if (fish.t > fish.cycle - 1e-6) { fish.t -= fish.cycle; if (fish.rest > 0) fish.rest--; }
  if (e.state === 'bonk') {
    e.vy -= 75 * dt; at.y += e.vy * dt;
    if (at.y < fish.water) { enter('under'); e.dir *= -1; }
  } else {
    const leapt = e.state === 'leap', begun = dt > 0 || fish.t > 0;
    if (!begun || fish.rest > 0) enter('under');
    else if (fish.t < LEAPER.warn - 1e-6) enter('spout');
    else if (fish.t < LEAPER.warn + LEAPER.air - 1e-6) enter('leap');
    else enter('under');
    if (leapt && e.state !== 'leap') e.dir *= -1;
    const u = e.state === 'leap' ? (fish.t - LEAPER.warn) / LEAPER.air : 0, high = fish.top - fish.water;
    const from = e.dir > 0 ? e.x0 : e.x1, to = e.dir > 0 ? e.x1 : e.x0;
    at[key] = from + (to - from) * u;
    at.y = fish.water + (e.state === 'leap' ? 4 * high * u * (1 - u) : -2);
    e.vy = e.state === 'leap' ? 4 * high * (1 - 2 * u) / LEAPER.air : 0;
  }
  e.group.rotation.y = e.axis === 'z' ? (e.dir > 0 ? 0 : Math.PI) : e.dir * Math.PI / 2;
  const out = e.state === 'leap';
  e.spinKill = out;
  e.meleeKill = false;
  e.stompKill = out && e.vy < LEAPER.back;
  e.touchHurt = out;
}

/** He landed on its back: down it goes, to come again after a rest. Says whether that was the first time. */
export function bonkLeaper(e: Enemy): boolean {
  const fish = e.fish!, first = !fish.paid;
  fish.paid = true; fish.rest = LEAPER.rest; e.state = 'bonk'; e.stateT = 0; e.vy = Math.min(e.vy, -6);
  e.spinKill = e.stompKill = e.meleeKill = e.touchHurt = false;
  return first;
}
/** That was the end of it. Says whether it pays: the ones after it do not. */
export function endLeaper(e: Enemy): boolean {
  const fish = e.fish!, first = !fish.paid;
  fish.paid = true; fish.rest = LEAPER.next;
  return first;
}
/** One step without one. The round goes on, and says when the next one is there to keep it. */
export function awaitLeaper(e: Enemy, dt: number): boolean {
  const fish = e.fish!;
  fish.t += dt;
  if (fish.t > fish.cycle - 1e-6) { fish.t -= fish.cycle; fish.rest--; }
  return fish.rest <= 0;
}

/** How steeply it goes (radians, bill up): its body lies along its path. */
export const leaperPitch = (verticalSpeed: number): number => Math.atan2(verticalSpeed, LEAPER.carry);
/** The size of the upright box around it, along its path, up, and across. */
export function leaperBox(e: Pick<Enemy, "vy" | "axis">, size: THREE.Vector3): THREE.Vector3 {
  const a = leaperPitch(e.vy), s = Math.abs(Math.sin(a)), c = Math.abs(Math.cos(a));
  const along = LEAPER.length * c + LEAPER.girth * s, up = LEAPER.length * s + LEAPER.girth * c;
  return e.axis === 'z' ? size.set(LEAPER.girth, up, along) : size.set(along, up, LEAPER.girth);
}
