import * as THREE from 'three';
import type { Enemy, Level } from '../level';
import { ease } from './motion';

/** Timings are simulation seconds. Commit points are deliberately earlier than
 * contact. A dodge during the last part of a tell must stay a dodge. */
export const BEATS = {
  parry: .25,
  tuck: .85,
  burrower: { tremor: .65, erupt: .36, expose: 1.15, sink: .38, rest: .95 },
} as const;

type World = Pick<Level, 'playerPos' | 'nearbyFloorY' | 'projectilePathBlocked'> & Partial<Pick<Level,'enemyTargetLive'>>;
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
  jetClearance = 0;
  pathDirection = 1;
  hoverFrom = 1.1;
  blockedSpin?: object;
  blockedSlide=false;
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
  return world.enemyTargetLive !== false && Math.abs(player.y - e.baseY) <= height && distanceXZ(p, player) <= range &&
    !world.projectilePathBlocked(from.copy(p).setY(p.y + eye), to.copy(player).setY(player.y + .7));
}

export function withinPost(e: Enemy, point: THREE.Vector3, radius = (e.x1 - e.x0) * .5): void {
  const home = e.homePosition!, d = distanceXZ(point, home);
  if (d > radius) {
    point.x = lerp(home.x, point.x, radius / d);
    point.z = lerp(home.z, point.z, radius / d);
  }
}

// A runner covers 7.2 metres during a .8 second tell. Trigger early only
// for a player actually closing on the lane. Crossing or retreating after
// commitment can still bait a miss. Cap anticipation for fast board passes.
function approaching(e:Enemy,player:THREE.Vector3,reach:number,wind:number):boolean {
  const p=e.group.position, d=distanceXZ(p,player);
  if(d<=reach)return true;
  const {x,z}=e.mind.playerVelocity;
  const ahead=Math.min(.78,wind+.12);
  return d<=reach+7 && Math.hypot(player.x+x*ahead-p.x,player.z+z*ahead-p.z)<reach;
}

/** The first interval tracks bearing. The remaining warning, travel and
 * recovery keep it frozen, including when the player crosses behind. */
export const reach = {
  guard:   {range:2.35, track:.18, wind:.80, active:.34, rest:1.22},
  shover:  {range:2.25, track:.18, wind:.80, active:.34, rest:1.05},
  striker: {range:2.64, track:.16, wind:.48, active:.34, rest:.84},
};
export function guardsFront(e:Enemy, point:THREE.Vector3):boolean {
  if(e.kind!=='guard'||e.state==='recover')return false;
  const p=e.group.position, a=e.group.rotation.y;
  return (point.x-p.x)*Math.sin(a)+(point.z-p.z)*Math.cos(a) >= distanceXZ(p,point)*.25;
}

export function stepReach(e:Enemy, world:World, dt:number):void {
  const t=reach[e.kind as keyof typeof reach], m=e.mind;
  // Leave time for a sidestep from rest after the bearing freezes.
  const roam=e.kind==='striker', idle=roam?'patrol':'watch';
  const windup=Math.max(roam?0:t.wind,e.windup??t.wind);
  e.stateT+=dt;
  if(e.state===idle){
    if(!roam && dt>0){
      const d=distanceXZ(e.group.position,world.playerPos);
      if(d>.85&&sees(e,world,6))face(e,world.playerPos,dt,3.4);
      if(e.kind==='shover'&&m.spent){
        if(d<=t.range+.25){e.touchHurt=false;return;}
        m.spent=false;
      }
    }
    if(dt && !m.cooldown && approaching(e,world.playerPos,t.range,windup) && sees(e,world,t.range+7,1.85)){
      m.target.copy(world.playerPos);
      m.spent=m.locked=false;
      enter(e,'brace');
    }
  }else if(e.state==='brace'){
    if(!m.locked){
      if(sees(e,world,t.range+7))m.target.copy(world.playerPos);
      if(!roam){
        if(dt>0&&distanceXZ(e.group.position,m.target)>.85)face(e,m.target,dt,4.8);
      }else face(e,m.target,dt,Math.max(12,Math.PI*t.wind/(windup*t.track)));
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
