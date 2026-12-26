import * as THREE from 'three';
import type { Enemy, Level } from '../level';
import { ease } from './motion';

/** Timings are simulation seconds. Commit points are deliberately earlier than
 * contact. A dodge during the last part of a tell must stay a dodge. */
export const BEATS = {
  clack: .56, bristle: .67, peek: .82, parry: .25,
  snapper: { raise: .72, lock: .35, snap: .32, recover: 1.15 },
  ironback: { tuck: .85 },
  burrower: { tremor: .65, erupt: .36, expose: 1.15, sink: .38, rest: .95 },
  hunter: { notice: .36, memory: .65, gather: .52, swipe: .36, recover: .92 },
  diver: { lock: .68, drop: .37, impact: .91, lift: .76, height: 3.65 },
  sweeper: { cycle: 5.2, lift: 1.06 },
  pouncer: { gather: .75, air: .70, impact: .68, rest: 1.08, radius: 3.85 },
  mortar: { track: 1.25, charge: .82, lock: .35, blast: .22, rest: 1.15, radius: 1.55 },
} as const;

type World = Pick<Level, 'playerPos' | 'nearbyFloorY' | 'projectilePathBlocked'>;
const { clamp, lerp } = THREE.MathUtils;
const from = new THREE.Vector3(), to = new THREE.Vector3(), trial = new THREE.Vector3();
const distanceXZ = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);

/** One scratchpad per actor. No target, recoil or buffered intent survives a reset. */
export class EnemyMind {
  readonly target = new THREE.Vector3();
  readonly origin = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  readonly lastPlayer = new THREE.Vector3();
  readonly playerVelocity = new THREE.Vector3();
  readonly previousBox = new THREE.Box3();
  readonly targetBox = new THREE.Box3();
  readonly contactBox = new THREE.Box3();
  readonly otherClaw = new THREE.Box3();
  firstPass = true;
  seen = false;
  locked = false;
  lost = 0;
  cooldown = 0;
  warning = 0;
  pitch = 0;
  blades = 0;
  radius = 0;
  pathPhase = 0;
  pathDirection = 1;
  hoverFrom = 1.1;
  blockedSpin?: object;
  bowling = false;
  noticed = false;
  recoil = 0;

  observe(player: THREE.Vector3, dt: number): void {
    this.warning = this.radius = 0;
    if (dt <= 0) return;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.recoil = Math.max(0, this.recoil - dt);
    const delta = trial.subVectors(player, this.lastPlayer).setY(0);
    // Checkpoint warps, pauses and first samples carry no lead.
    if (!this.seen || delta.lengthSq() > (dt * 40) ** 2) this.playerVelocity.set(0, 0, 0);
    else this.playerVelocity.lerp(delta.multiplyScalar(1 / dt).clampLength(0, 12), 1 - Math.exp(-12 * dt));
    this.lastPlayer.copy(player);
    this.seen = true;
  }
}

export function enter(e: Enemy, state: string): void {
  e.state = state;
  e.stateT = 0;
}

export function faceYaw(e: Enemy, yaw: number, dt: number, rate = 10): void {
  const d = yaw - e.group.rotation.y;
  e.group.rotation.y += clamp(Math.atan2(Math.sin(d), Math.cos(d)), -rate * dt, rate * dt);
}

function face(e: Enemy, at: THREE.Vector3, dt: number, rate?: number): void {
  const p = e.group.position;
  if (distanceXZ(p, at) > .01) faceYaw(e, Math.atan2(at.x - p.x, at.z - p.z), dt, rate);
}

/** Test from chest to chest, not foot to foot through a wavy floor. */
export function sees(e: Enemy, world: World, range: number, height = 2.4, eye = 1): boolean {
  const p = e.group.position, player = world.playerPos;
  return Math.abs(player.y - e.baseY) <= height && distanceXZ(p, player) <= range &&
    !world.projectilePathBlocked(from.copy(p).setY(p.y + eye), to.copy(player).setY(player.y + .7));
}

export function withinPost(e: Enemy, point: THREE.Vector3, radius = (e.x1 - e.x0) * .5): void {
  const home = e.homePosition!, d = distanceXZ(point, home);
  if (d > radius) {
    point.x = lerp(home.x, point.x, radius / d);
    point.z = lerp(home.z, point.z, radius / d);
  }
}

function openGround(e: Enemy, world: World, point: THREE.Vector3, ahead: number): boolean {
  const p = e.group.position, d = distanceXZ(p, point);
  if (d < 1e-5) return true;
  const x = point.x + ahead * (point.x - p.x) / d, z = point.z + ahead * (point.z - p.z) / d;
  // Sample the actual contact and its leading edge independently. Using
  // only the front sample pushes the hunter up steps before its foot arrives.
  const floor = e.aloft ? e.baseY : world.nearbyFloorY(point.x, point.z, e.baseY);
  if (floor === null || Math.abs(floor - e.baseY) > .48) return false;
  const lip = e.aloft ? floor : world.nearbyFloorY(x, z, floor);
  if (lip === null || Math.abs(lip - floor) > .48) return false;
  if (world.projectilePathBlocked(from.copy(p).setY(e.baseY + .55), to.set(x, lip + .55, z))) return false;
  point.y = floor;
  return true;
}

/** Small patrols recognise a new approach once, without shifting the
 * authored beat. Leaving a wider circle arms the next reaction. */
export function stepPatrolReaction(e: Enemy, world: World, dt: number): void {
  if (!dt) return;
  const m = e.mind, d = distanceXZ(e.group.position, world.playerPos);
  const action = e.kind === 'grunt' ? 'clack' : e.kind === 'spiker' ? 'bristle' : 'peek';
  const distance = e.kind === 'grunt' ? 6.2 : e.kind === 'spiker' ? 5.25 : 4.8;
  e.stateT += dt;
  if (d > distance + 2) m.noticed = false;
  if (e.state === action) {
    if (e.stateT >= BEATS[action]) enter(e, 'patrol');
    return;
  }
  if (m.noticed || m.cooldown > 0 || d > distance) return;
  if (!sees(e, world, distance, 3, .86)) { m.cooldown = .1; return; }
  m.noticed = true;
  enter(e, action);
}

/** A shield clang consumes just this attack. Holding a spin across the
 * transition cannot defeat the same guard from inside its shell. */
export function deflectSpin(e: Enemy, token: object): boolean {
  if (e.mind.blockedSpin === token) return false;
  e.mind.blockedSpin = token;
  e.mind.recoil = BEATS.parry;
  if (e.kind === 'ironback' && e.state !== 'tuck') {
    enter(e, 'tuck');
    e.touchHurt = false;
  }
  return true;
}

export function shellTuck(state: string, time: number): number {
  return state === 'tuck' ? ease(time / .13) * (1 - ease((time - .59) / (BEATS.ironback.tuck - .59))) : 0;
}

export function stepIronback(e: Enemy, dt: number): void {
  e.spinKill = e.meleeKill = false;
  e.spinRecoil = true;
  if (e.state === 'tuck') {
    e.stateT += dt;
    if (e.stateT >= BEATS.ironback.tuck) enter(e, 'patrol');
  }
  e.touchHurt = e.state !== 'tuck';
}

export function guardsWithClaws(e: Enemy, from: THREE.Vector3): boolean {
  const p = e.group.position, yaw = e.group.rotation.y;
  const forward = (from.x - p.x) * Math.sin(yaw) + (from.z - p.z) * Math.cos(yaw);
  return e.state !== 'recover' && forward > .25 * distanceXZ(p, from);
}

export function stepSnapper(e: Enemy, world: World, dt: number): void {
  const t = BEATS.snapper, m = e.mind, p = e.group.position, player = world.playerPos;
  e.stateT += dt;
  if (e.state === 'watch') {
    if (dt && sees(e, world, 7)) {
      face(e, player, dt, 5);
      if (distanceXZ(p, player) <= 4.7) {
        m.target.copy(player);
        enter(e, 'raise');
      }
    }
  } else if (e.state === 'raise') {
    if (e.stateT < t.lock && sees(e, world, 6)) m.target.copy(player);
    face(e, m.target, dt);
    m.warning = ease(e.stateT / t.raise);
    if (e.stateT >= t.raise) enter(e, 'snap');
  } else if (e.state === 'snap') {
    if (e.stateT >= t.snap) enter(e, 'recover');
  } else if (e.stateT >= t.recover) enter(e, 'watch');

  const guarded = guardsWithClaws(e, player);
  e.spinKill = e.meleeKill = !guarded;
  e.spinRecoil = guarded && e.state !== 'snap';
  e.touchHurt = e.state !== 'recover';
}

export function stepBurrower(e: Enemy, world: World, dt: number): void {
  const t = BEATS.burrower;
  e.stateT += dt;
  if (e.state === 'buried') {
    if (dt && !e.mind.cooldown && sees(e, world, 6.5, 2.6, 2.25)) {
      face(e, world.playerPos, 1);
      enter(e, 'tremor');
    }
  } else if (e.state === 'tremor' && e.stateT >= t.tremor) enter(e, 'erupt');
  else if (e.state === 'erupt' && e.stateT >= t.erupt) enter(e, 'exposed');
  else if (e.state === 'exposed' && e.stateT >= t.expose) enter(e, 'sink');
  else if (e.state === 'sink' && e.stateT >= t.sink) {
    enter(e, 'buried');
    e.mind.cooldown = t.rest;
  }
  e.mind.warning = e.state === 'tremor' ? ease(e.stateT / t.tremor) : 0;
  e.group.position.y = e.baseY + burrowHeight(e.state, e.stateT);
  e.touchHurt = e.state === 'exposed' || e.state === 'erupt' && e.stateT >= .13;
  e.spinKill = e.stompKill = false;
  e.meleeKill = e.state === 'exposed';
}

export function burrowHeight(state: string, time: number): number {
  const t = BEATS.burrower;
  if (state === 'tremor') return -1.85 + .26 * ease(time / t.tremor) + .035 * Math.sin(time * 42);
  if (state === 'erupt') return -1.59 * (1 - ease(time / .19)) + .38 * Math.sin(Math.PI * clamp(time / t.erupt, 0, 1));
  if (state === 'exposed') return 0;
  return state === 'sink' ? -1.85 * ease(time / t.sink) : -1.85;
}

/** Pursuit stays inside a disc. Lose sight and finish investigating the last
 * seen position. At corners try a shoulder step, never slide through scenery. */
function travel(e: Enemy, world: World, dt: number, speed: number): boolean {
  const p = e.group.position, m = e.mind, d = distanceXZ(p, m.target);
  if (d < .08 || !dt || !speed) return false;
  face(e, m.target, dt, 7);
  const desired = to.subVectors(m.target, p).setY(0).setLength(Math.min(speed, d / dt));
  m.velocity.lerp(desired, 1 - Math.exp(-10 * dt));
  for (const angle of [0, .96, -.96]) {
    const c = Math.cos(angle), s = Math.sin(angle), {x, z} = m.velocity;
    trial.set(p.x + (x * c + z * s) * dt, e.baseY, p.z + (z * c - x * s) * dt);
    withinPost(e, trial);
    if (distanceXZ(p, trial) < 1e-5 || !openGround(e, world, trial, .4)) continue;
    p.copy(trial);
    e.baseY = p.y;
    return true;
  }
  m.velocity.set(0, 0, 0);
  return false;
}

export function stepHunter(e: Enemy, world: World, dt: number): void {
  const t = BEATS.hunter, m = e.mind, player = world.playerPos, p = e.group.position;
  const d = distanceXZ(p, player), home = e.homePosition!;
  e.stateT += dt;
  if (e.state === 'watch') {
    if (dt && !m.cooldown && sees(e, world, 9)) {
      m.target.copy(player);
      enter(e, 'notice');
    }
  } else if (e.state === 'notice') {
    face(e, m.target, dt);
    m.warning = ease(e.stateT / t.notice);
    if (e.stateT >= t.notice) { m.lost = 0; enter(e, 'chase'); }
  } else if (e.state === 'chase') {
    const visible = sees(e, world, 11);
    m.lost = visible ? 0 : m.lost + dt;
    if (visible) m.target.copy(player).addScaledVector(m.playerVelocity, .12);
    if (m.lost > t.memory || e.stateT > 4.2 || distanceXZ(home, player) > (e.x1 - e.x0) / 2 + 2.5) {
      m.target.copy(home);
      enter(e, 'return');
    } else if (visible && d < 2.15) {
      m.target.copy(player);
      m.velocity.set(0, 0, 0);
      enter(e, 'gather');
    } else travel(e, world, dt, e.speed);
  } else if (e.state === 'gather') {
    face(e, m.target, dt);
    m.warning = ease(e.stateT / t.gather);
    if (e.stateT >= t.gather) {
      const yaw = e.group.rotation.y;
      m.target.set(p.x + Math.sin(yaw) * .88, p.y, p.z + Math.cos(yaw) * .88);
      m.velocity.set(0, 0, 0);
      enter(e, 'swipe');
    }
  } else if (e.state === 'swipe') {
    if (e.stateT < .18) travel(e, world, dt, 6);
    if (e.stateT >= t.swipe) { m.velocity.set(0, 0, 0); enter(e, 'recover'); }
  } else if (e.state === 'recover') {
    if (e.stateT >= t.recover) { m.target.copy(home); enter(e, 'return'); }
  } else {
    m.target.copy(home);
    if (distanceXZ(home, p) < .1 || !travel(e, world, dt, e.speed * .65) && e.stateT > .5 || e.stateT > 5) {
      m.velocity.set(0, 0, 0);
      m.cooldown = .55;
      enter(e, 'watch');
    }
  }
  e.touchHurt = e.state !== 'recover' && e.state !== 'return';
}

export function diveHeight(state: string, time: number, from: number = BEATS.diver.height): number {
  const t = BEATS.diver;
  if (state === 'lock') return lerp(from, t.height + .34, ease(time / t.lock));
  if (state === 'drop') return lerp(t.height + .34, .36, clamp(time / t.drop, 0, 1) ** 2);
  if (state === 'impact') return .36;
  if (state === 'lift') return lerp(.36, t.height, ease(time / t.lift));
  return t.height + .12 * Math.sin(time * 3);
}

export function stepDiver(e: Enemy, world: World, dt: number): void {
  const t = BEATS.diver, m = e.mind, p = e.group.position, axis = e.axis ?? 'x';
  e.stateT += dt;
  if (e.state === 'perch') {
    if (dt && e.stateT > .45 && sees(e, world, 7.5, 3, 0)) {
      m.origin.copy(p);
      m.target.copy(p).setY(e.baseY);
      m.target[axis] = clamp(world.playerPos[axis] + m.playerVelocity[axis] * .24,
        Math.max(e.x0, p[axis] - e.speed * t.lock), Math.min(e.x1, p[axis] + e.speed * t.lock));
      const floor = e.aloft ? e.baseY : world.nearbyFloorY(m.target.x, m.target.z, e.baseY);
      if (floor !== null && Math.abs(floor - e.baseY) <= .48) {
        m.target.y = floor;
        // Test the two legs the eye really travels. A diagonal sightline
        // alone can miss an overhang or a box directly under the rotor.
        from.copy(m.target).setY(e.baseY + t.height + .34);
        to.copy(m.target).setY(floor + .36);
        if (!world.projectilePathBlocked(m.origin, from) && !world.projectilePathBlocked(from, to)) enter(e, 'lock');
      }
    }
  } else if (e.state === 'lock') {
    m.warning = ease(e.stateT / t.lock);
    p[axis] = lerp(m.origin[axis], m.target[axis], m.warning);
    if (e.stateT >= t.lock) enter(e, 'drop');
  } else if (e.state === 'drop' && e.stateT >= t.drop) enter(e, 'impact');
  else if (e.state === 'impact' && e.stateT >= t.impact) enter(e, 'lift');
  else if (e.state === 'lift') {
    p[axis] = lerp(m.target[axis], e.homePosition![axis], ease(e.stateT / t.lift));
    if (e.stateT >= t.lift) enter(e, 'perch');
  }
  const old = p.y;
  const landing = e.state === 'impact' ? 1 : e.state === 'drop' ? clamp(e.stateT / t.drop, 0, 1) ** 2 :
    e.state === 'lift' ? 1 - ease(e.stateT / t.lift) : 0;
  p.y = lerp(e.baseY, m.target.y, landing) + diveHeight(e.state, e.stateT, m.origin.y-e.baseY);
  e.vy = dt && e.state === 'drop' ? (p.y - old) / dt : 0;
  e.stompKill = e.state === 'impact';
  e.spinKill = e.meleeKill = e.state !== 'drop';
  e.touchHurt = e.state !== 'impact' && e.state !== 'lift';
}

/** The chest-height sight line can pass cleanly under a low ceiling.
 * Trace the crown along the arc before showing a landing mark. Four
 * chords miss the parabola by at most 14 cm, added back as clearance. */
function clearJump(e: Enemy, world: World): boolean {
  const {origin, target} = e.mind;
  const crown = 1.90;
  from.copy(origin).y += crown;
  for (let step = 1; step <= 4; step++) {
    const u = step / 4;
    to.lerpVectors(origin, target, u).y += crown + .14 + 9 * u * (1 - u);
    if (world.projectilePathBlocked(from, to)) return false;
    from.copy(to);
  }
  return true;
}

export function stepPouncer(e: Enemy, world: World, dt: number): void {
  const t = BEATS.pouncer, m = e.mind, p = e.group.position;
  e.stateT += dt;
  if (e.state === 'watch' && dt && !m.cooldown && e.stateT > .38 && sees(e, world, 9)) {
    m.origin.copy(p);
    m.target.copy(world.playerPos).addScaledVector(m.playerVelocity, .24).setY(e.baseY);
    withinPost(e, m.target);
    m.target.sub(p).clampLength(0, e.speed * t.air).add(p);
    // Shorten a bad landing along the same bearing instead of snapping home.
    while (distanceXZ(p, m.target) > .2 && !openGround(e, world, m.target, .36)) m.target.lerp(p, .22);
    if (distanceXZ(p, m.target) <= .2) m.target.copy(p);
    if (clearJump(e, world)) enter(e, 'crouch');
    else m.cooldown = .22;
  } else if (e.state === 'crouch') {
    face(e, m.target, dt);
    m.warning = ease(e.stateT / t.gather);
    if (e.stateT >= t.gather) enter(e, 'leap');
  } else if (e.state === 'leap') {
    const u = Math.min(1, e.stateT / t.air);
    p.lerpVectors(m.origin, m.target, u);
    p.y += 4 * 2.25 * u * (1 - u);
    e.vy = 9 * (1 - 2 * u) / t.air;
    if (u >= 1) { e.baseY = p.y; e.vy = 0; enter(e, 'impact'); }
  } else if (e.state === 'impact' && e.stateT >= t.impact) enter(e, 'recover');
  else if (e.state === 'recover' && e.stateT >= t.rest) enter(e, 'watch');
  if (e.state === 'impact') m.radius = t.radius * Math.min(1, e.stateT / t.impact);
  e.stompKill = e.state !== 'leap';
  e.touchHurt = e.state !== 'impact' && e.state !== 'recover';
}

/** A moving saw spends a whole beat travelling at each height. Blades fold
 * between passes. Their visual extension and dangerous radius use one curve. */
export function bladeTravel(open: boolean, time: number): number {
  return open ? ease(time / .24) : 1 - ease(time / .22);
}

export function sweepHeight(state: string, time: number, cycle: number = BEATS.sweeper.cycle): number {
  const transfer = Math.max(2.8, cycle) * .18;
  return BEATS.sweeper.lift * (state === 'high' ? 1 : state === 'rise' ? ease(time / transfer)
    : state === 'lower' ? 1 - ease(time / transfer) : 0);
}

export function stepSweeper(e: Enemy, dt: number): void {
  const cycle = Math.max(2.8, e.cycle ?? BEATS.sweeper.cycle);
  e.stateT += dt;
  const pass = e.state === 'low' || e.state === 'high';
  const duration = cycle * (pass ? .32 : .18);
  if (e.stateT >= duration - 1e-6) {
    enter(e, e.state === 'low' ? 'rise' : e.state === 'rise' ? 'high' : e.state === 'high' ? 'lower' : 'low');
  }
  const active = e.state === 'low' || e.state === 'high';
  e.group.position.y = e.baseY + sweepHeight(e.state, e.stateT, cycle);
  e.mind.blades = bladeTravel(active, e.stateT);
  e.mind.warning = active ? 0 : ease((e.stateT - cycle * .18 + .34) / .34);
  e.touchHurt = active && e.mind.blades >= .45;
  e.stompKill = e.spinKill = e.meleeKill = !e.touchHurt;
}

/** The mortar marks the floor under a short extrapolation of the runner.
 * It will not shoot at thin air or move the mark once the gun has locked. */
export function stepMortar(e: Enemy, world: World, dt: number): boolean {
  const t = BEATS.mortar, m = e.mind, p = e.group.position, player = world.playerPos;
  e.stateT += dt;
  if (e.state === 'track' || e.state === 'charge') {
    const d = distanceXZ(p, player);
    const inRange = d >= 3 && d <= 22 && Math.abs(player.y - e.baseY) < 4;
    if (!m.locked && inRange) {
      trial.copy(player).addScaledVector(m.playerVelocity, .35);
      const floor = world.nearbyFloorY(trial.x, trial.z, e.baseY);
      if (floor !== null) {
        m.target.copy(trial).setY(floor);
        if (dt && e.state === 'track' && e.stateT >= (e.cycle ? Math.max(.45, e.cycle - t.charge - t.rest - t.blast - 1) : t.track)) {
          enter(e, 'charge');
        }
      }
    }
    if (e.state === 'charge' && e.stateT >= t.lock) m.locked = true;
    if (e.state === 'charge' || inRange) {
      const yaw = Math.atan2(m.target.x - p.x, m.target.z - p.z);
      e.body.rotation.y = THREE.MathUtils.damp(e.body.rotation.y,
        e.body.rotation.y + Math.atan2(Math.sin(yaw - e.body.rotation.y), Math.cos(yaw - e.body.rotation.y)), 12, dt);
    }
    if (e.state === 'charge') {
      m.warning = ease(e.stateT / t.charge);
      if (e.stateT >= t.charge) {
        enter(e, 'fire');
        return true;
      }
    }
  } else if (e.state === 'fire' && e.stateT >= .15) enter(e, 'flight');
  else if (e.state === 'burst') {
    m.radius = t.radius * ease(e.stateT / .08);
    if (e.stateT >= t.blast) { enter(e, 'cooldown'); m.radius = 0; }
  } else if (e.state === 'cooldown' && e.stateT >= t.rest) {
    m.locked = false;
    enter(e, 'track');
  }
  return false;
}

export const LOB_GRAVITY = 30;
/** Give the player a full beat after the mark stops moving, even up close. */
export function lobDuration(distance: number): number {
  return clamp(.7 + distance * .03, .84, 1.36);
}
export function aimLob(velocity: THREE.Vector3, muzzle: THREE.Vector3, target: THREE.Vector3, duration: number): void {
  velocity.subVectors(target, muzzle).divideScalar(duration);
  velocity.y += .45 / duration + .5 * LOB_GRAVITY * duration;
}
