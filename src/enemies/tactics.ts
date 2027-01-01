import * as THREE from 'three';
import type { Enemy, Level } from '../level';
import { TUNING } from '../tuning';
import { ENEMY_ROSTER } from './catalog';
import { ease } from './motion';

/** Timings are simulation seconds. Commit points are deliberately earlier than
 * contact. A dodge during the last part of a tell must stay a dodge. */
export const BEATS = {
  parry: .25,
  tuck: .85,
} as const;

type World = Pick<Level, 'playerPos' | 'nearbyFloorY' | 'projectilePathBlocked'> & Partial<Pick<Level,'enemyTargetLive'>>;
const { clamp, lerp } = THREE.MathUtils;
const from = new THREE.Vector3(), to = new THREE.Vector3(), trial = new THREE.Vector3();
const distanceXZ = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);

/** Check the counter at contact height, so reaching out through a thin
 * wall cannot hit a shield, a skater or a buffer on the next rail. */
export function canReachEnemy(e:Enemy,body:THREE.Box3,world?:Pick<Level,'projectilePathBlocked'>){
  if(!world)return true;
  body.getCenter(from);
  from.y=clamp(from.y,e.box.min.y+.08,e.box.max.y-.08);
  return !world.projectilePathBlocked(from,to.copy(e.group.position).setY(from.y));
}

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
  velocityWeight = 0;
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
  guardContact=false; // One impact per continuous overlap, including against a wall.
  bowling = false;
  recoil = 0;

  observe(player: THREE.Vector3, dt: number): void {
    this.warning = this.radius = 0;
    if (dt <= 0) return;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.recoil = Math.max(0, this.recoil - dt);
    const delta = trial.subVectors(player, this.lastPlayer).setY(0);
    // Checkpoint warps, pauses and first samples carry no lead.
    if (!this.seen || delta.lengthSq() > (dt * 40) ** 2) {
      this.playerVelocity.set(0, 0, 0);
      this.velocityWeight = 0;
    } else {
      const blend = 1 - Math.exp(-12 * dt);
      this.playerVelocity.lerp(delta.multiplyScalar(1 / dt).clampLength(0, 12), blend);
      this.velocityWeight = lerp(this.velocityWeight, 1, blend);
    }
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

type MotionWorld = Partial<Pick<Level,'enemyTargetBoard'|'enemyTargetGrounded'|'enemyBoardVelocity'>>;

/** Reuse one per role. A runner's observed pace is smoothed, but a board
 * reports its actual travel, including charged passes above cruise. */
export class PlayerApproach {
  private ramp=0;
  private gain=0;

  read(e:Enemy,world:MotionWorld):THREE.Vector3 {
    const observed=e.mind.playerVelocity, board=world.enemyTargetBoard?world.enemyBoardVelocity:undefined;
    this.ramp=this.gain=0;
    if(!board)return observed;
    if(world.enemyTargetGrounded){
      const speed=board.length(),cruise=Math.min(TUNING.cruiseSpeed,TUNING.maxSpeed);
      if(speed>Math.max(1,observed.length()+.1)&&speed<cruise&&TUNING.chargeDecay>0){
        this.ramp=(cruise-speed)/TUNING.chargeDecay;
        this.gain=TUNING.chargeDecay/speed;
      }
    }
    return board;
  }

  // Multiply the reported velocity by this time to cover both the
  // remaining pickup to cruise and the coast after it.
  leadTime(seconds:number):number {
    const accelerating=Math.min(this.ramp,seconds);
    return seconds+this.gain*accelerating*(seconds-.5*accelerating);
  }
}

/** The first interval tracks bearing. The remaining warning, travel and
 * recovery keep it frozen, including when the player crosses behind. */
export const reach = {
  shover: {range:2.25, sight:12, look:18, turn:4.8, track:.18, wind:.80, active:.34, rest:1.05},
};
// Shared with the wrist solve. The fully extended fingertips set the
// stationary limit, while an oncoming rider can start farther away.
export const SHOVE_HAND={
  spread:.345, width:.36*ENEMY_ROSTER.shover.size[0], depth:.19, loaded:.504, reach:1.43, drive:.16,
} as const;
type ShoveWorld = World & MotionWorld;
const approach=new PlayerApproach();

// A run covers 7.2 m during the default brace, a cruising board 9.6 m.
// Use actual board travel so a charged pass can already be beyond the
// palms at release. A nearby stationary player can still draw a shove.
function approaching(e:Enemy,world:ShoveWorld,wind:number):boolean {
  const t=reach.shover,hand=SHOVE_HAND;
  const p=e.group.position, dx=world.playerPos.x-p.x, dz=world.playerPos.z-p.z;
  const v=trial.copy(approach.read(e,world)),ahead=approach.leadTime(wind);
  // A late wake can see a runner at full pace on its second sample.
  // Remove the initial zero's weight without changing the shared lead.
  if(!world.enemyTargetBoard&&e.mind.velocityWeight)v.divideScalar(e.mind.velocityWeight);
  const x=dx+v.x*ahead, z=dz+v.z*ahead;
  if(x*v.x+z*v.z>1e-4||Math.hypot(x,z)>t.range)return false;

  // A short wake from the rear can leave too little time to pivot.
  // Test the projected lane at lock, without turning after that cue.
  const track=wind*t.track/t.wind,lock=approach.leadTime(track);
  const yaw=Math.atan2(dx+v.x*lock,dz+v.z*lock);
  if(Math.cos(yaw-e.group.rotation.y)<Math.cos(Math.min(Math.PI,t.turn*track)))return false;
  const s=Math.sin(yaw),c=Math.cos(yaw);
  // Sample the live stroke against the 80 cm core. Mirror the two
  // palms across their centre line and use the nearer rectangle.
  for(let phase=.5;phase<=1;phase+=.25){
    const at=approach.leadTime(wind+hand.drive*phase);
    const mx=dx+v.x*at,mz=dz+v.z*at;
    const palm=lerp(hand.loaded,hand.reach-hand.depth/2,ease(phase));
    const across=Math.max(0,Math.abs(Math.abs(mx*c-mz*s)-hand.spread)-hand.width/2);
    const along=Math.max(0,Math.abs(mx*s+mz*c-palm)-hand.depth/2);
    if(across*across+along*along<=.4*.4)return true;
  }
  return false;
}

export function stepReach(e:Enemy, world:ShoveWorld, dt:number):void {
  const t=reach.shover, m=e.mind;
  const windup=Math.max(t.wind,e.windup??t.wind);
  e.stateT+=dt;
  e.touchHurt=false;
  if(e.state==='watch'){
    if(dt<=0)return;
    const d=distanceXZ(e.group.position,world.playerPos);
    if(m.spent){
      if(d<=t.range+.25)return;
      m.spent=false;
    }
    // A rider approaching from behind needs a visible turn before the lock.
    if(!sees(e,world,t.look,1.85))return;
    face(e,world.playerPos,dt,t.turn);
    if(!m.cooldown && d<=t.sight && approaching(e,world,windup)){
      m.target.copy(world.playerPos);
      m.spent=m.locked=false;
      enter(e,'brace');
    }
  }else if(e.state==='brace'){
    if(!m.locked){
      if(sees(e,world,t.sight))m.target.copy(world.playerPos);
      if(dt>0)face(e,m.target,dt,t.turn);
    }
    m.locked=e.stateT>=windup*t.track/t.wind;
    m.warning=ease(e.stateT/windup);
    if(e.stateT>=windup)enter(e,'strike');
  }else if(e.state==='strike'){
    if(e.stateT>=t.active)enter(e,'recover');
  }else if(e.stateT>=(e.recovery??t.rest)){
    m.locked=false;
    m.cooldown=.25;
    enter(e,'watch');
  }
}
