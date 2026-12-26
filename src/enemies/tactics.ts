import * as THREE from 'three';
import type { Enemy, Level } from '../level';
import { ease } from './motion';

/** Timings are simulation seconds. Commit points are deliberately earlier than
 * contact. A dodge during the last part of a tell must stay a dodge. */
export const BEATS = {
  parry: .25,
  tuck: .85,
  burrower: { tremor: .65, erupt: .36, expose: 1.15, sink: .38, rest: .95 },
  hunter: { notice: .36, memory: .65, gather: .52, swipe: .36, recover: .92 },
  sweeper: { cycle: 5.2, lift: 1.06 },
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
  readonly otherHand = new THREE.Box3();
  readonly lastTips = [new THREE.Vector3(), new THREE.Vector3()];
  sweeping = false;
  spent = false;
  volley = 0;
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

export function deflectSpin(e: Enemy, token: object): boolean {
  if (e.mind.blockedSpin === token) return false;
  e.mind.blockedSpin = token;
  e.mind.recoil = BEATS.parry;
  if (e.kind === 'stompOnly' && e.state !== 'tuck') {
    enter(e, 'tuck');
    e.touchHurt = false;
  }
  return true;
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
function travel(e: Enemy, world: World, dt: number, speed: number, committed = false): boolean {
  const p = e.group.position, m = e.mind, d = distanceXZ(p, m.target);
  if (d < .08 || !dt || !speed) return false;
  face(e, m.target, dt, 7);
  const desired = to.subVectors(m.target, p).setY(0).setLength(Math.min(speed, d / dt));
  m.velocity.lerp(desired, 1 - Math.exp(-10 * dt));
  for (const angle of committed ? [0] : [0, .96, -.96]) {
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

// A runner covers 5.4 metres during a .6 second tell. Trigger early only
// for a player actually closing on the lane. Crossing or retreating after
// commitment can still bait a miss. Cap anticipation for fast board passes.
function approaching(e:Enemy,player:THREE.Vector3,reach:number,wind:number):boolean {
  const p=e.group.position, d=distanceXZ(p,player);
  if(d<=reach)return true;
  const {x,z}=e.mind.playerVelocity;
  const ahead=Math.min(.78,wind+.12);
  return d<=reach+7 && Math.hypot(player.x+x*ahead-p.x,player.z+z*ahead-p.z)<reach;
}

export function stepHunter(e: Enemy, world: World, dt: number): void {
  const t = BEATS.hunter, m = e.mind, player = world.playerPos, p = e.group.position;
  const d = distanceXZ(p, player), home = e.homePosition!;
  const windup=e.windup??t.gather;
  e.stateT += dt;
  if (e.state === 'watch') {
    if (dt && !m.cooldown && sees(e, world, 9) && distanceXZ(home,player) <= (e.x1-e.x0)/2+2.5) {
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
    } else if (visible && d < 9 && approaching(e,player,2.15,windup)) {
      m.target.copy(player);
      m.velocity.set(0, 0, 0);
      enter(e, 'gather');
    } else travel(e, world, dt, e.speed);
  } else if (e.state === 'gather') {
    face(e, m.target, dt);
    m.warning = ease(e.stateT / windup);
    if (e.stateT >= windup) {
      const yaw = e.group.rotation.y;
      m.target.set(p.x + Math.sin(yaw) * .88, p.y, p.z + Math.cos(yaw) * .88);
      m.velocity.set(0, 0, 0);
      enter(e, 'swipe');
    }
  } else if (e.state === 'swipe') {
    if (e.stateT < .18) travel(e, world, dt, 6, true);
    if (e.stateT >= t.swipe) { m.velocity.set(0, 0, 0); enter(e, 'recover'); }
  } else if (e.state === 'recover') {
    if (e.stateT >= (e.recovery??t.recover)) { m.target.copy(home); enter(e, 'return'); }
  } else {
    m.target.copy(home);
    if (distanceXZ(home, p) < .1 || !travel(e, world, dt, e.speed * .65) && e.stateT > .5 || e.stateT > 5) {
      m.velocity.set(0, 0, 0);
      m.cooldown = .55;
      enter(e, 'watch');
    }
  }
  e.touchHurt = false;
  m.locked = e.state === 'gather' || e.state === 'swipe';
}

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

/** The first interval tracks bearing. The remaining warning, travel and
 * recovery keep it frozen, including when the player crosses behind. */
const reach = {
  guard:   {range:2.35, track:.32, wind:.68, active:.34, rest:1.22},
  shover:  {range:2.25, track:.28, wind:.60, active:.34, rest:1.05},
  striker: {range:2.64, track:.16, wind:.48, active:.34, rest:.84},
};
export function guardsFront(e:Enemy, point:THREE.Vector3):boolean {
  if(e.kind!=='guard'||e.state==='recover')return false;
  const p=e.group.position, a=e.group.rotation.y;
  return (point.x-p.x)*Math.sin(a)+(point.z-p.z)*Math.cos(a) >= distanceXZ(p,point)*.25;
}

export function stepReach(e:Enemy, world:World, dt:number):void {
  const t=reach[e.kind as keyof typeof reach], m=e.mind;
  const windup=e.windup??t.wind;
  const roam=e.kind==='striker', idle=roam?'patrol':'watch';
  e.stateT+=dt;
  if(e.state===idle){
    if(!roam && sees(e,world,6))face(e,world.playerPos,dt,3.4);
    if(dt && !m.cooldown && approaching(e,world.playerPos,t.range,windup) && sees(e,world,t.range+7,1.85)){
      m.target.copy(world.playerPos);
      m.spent=m.locked=false;
      enter(e,'brace');
    }
  }else if(e.state==='brace'){
    if(!m.locked){
      if(sees(e,world,t.range+7))m.target.copy(world.playerPos);
      face(e,m.target,dt,Math.max(12,Math.PI*t.wind/(windup*t.track)));
    }
    m.locked=e.stateT>=windup*t.track/t.wind;
    m.warning=ease(e.stateT/windup);
    if(e.stateT>=windup)enter(e,'strike');
  }else if(e.state==='strike'){
    if(e.stateT>=t.active)enter(e,'recover');
  }else if(e.stateT>=(e.recovery??t.rest)){
    m.locked=false;
    m.cooldown=.25;
    enter(e,idle);
  }
  // A torso is never a second, invisible punch.
  e.touchHurt=false;
  if(guardsFront(e,world.playerPos)){
    e.spinKill=e.meleeKill=false;
    e.spinRecoil=true;
  }
}

export function stepTrap(e:Enemy,world:World,dt:number):void{
  const m=e.mind;
  e.stateT+=dt;
  if(e.state==='raised' && dt && approaching(e,world.playerPos,1.9,.7) && sees(e,world,8.9,2.6,-2.5)){
    m.target.copy(e.homePosition!);
    enter(e,'lock');
  }else if(e.state==='lock' && e.stateT>=.5)enter(e,'drop');
  else if(e.state==='drop' && e.stateT>=.32)enter(e,'grounded');
  else if(e.state==='grounded' && e.stateT>=1.18)enter(e,'lift');
  else if(e.state==='lift' && e.stateT>=.96)enter(e,'raised');
  m.warning=e.state==='lock'?ease(e.stateT/.5):0;
  const height=e.state==='drop'?1-(e.stateT/.32)**2:e.state==='grounded'?0:
    e.state==='lift'?ease(e.stateT/.96):1;
  e.group.position.y=e.baseY+3.45*height;
  e.touchHurt=e.state==='drop';
  e.spinKill=e.stompKill=e.meleeKill=e.state==='grounded';
}

export function stepPulse(e:Enemy,world:World,dt:number):void{
  const m=e.mind;
  e.stateT+=dt;
  if(e.state==='idle' && dt && sees(e,world,6.5,1.85)){
    m.target.copy(e.group.position);
    enter(e,'brace');
  }else if(e.state==='brace' && e.stateT>=.78)enter(e,'wave');
  else if(e.state==='wave' && e.stateT>=.84)enter(e,'recover');
  else if(e.state==='recover' && e.stateT>=Math.max(.8,(e.cycle??3)-1.62))enter(e,'idle');
  m.warning=e.state==='brace'?ease(e.stateT/.78):0;
  m.radius=e.state==='wave'?.54+6*e.stateT:0;
  e.touchHurt=false;
  e.spinKill=e.stompKill=e.meleeKill=e.state!=='wave';
}
