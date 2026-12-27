import * as THREE from 'three';
import type { Enemy, Level } from '../level';
import { guardsFront } from './tactics';
import { ENEMY_ROSTER } from './catalog';
import { leaperBox } from './leaper';

const size = new THREE.Vector3(), centre = new THREE.Vector3(), tip = new THREE.Vector3();
const hands = ['Right','Left'] as const;

// The movement hull is 1 m wide. The vulnerable core is 80 cm wide.
// A landing needs 8 cm of sole on a lid, or just 2 cm on a spring.
const SIDE_INSET = .1, VERTICAL_INSET = .06;
const HURT_INSET = new THREE.Vector3(-SIDE_INSET, -VERTICAL_INSET, -SIDE_INSET);
const TARGET_PADDING = new THREE.Vector3(.12, .065, .12);
const SOLE = .42, SPRING_SOLE = .48;
const LANDING_DEPTH = .17;
const horizontal = ['x','z'] as const;

export function enemyHurtBox(out: THREE.Box3, body: THREE.Box3): THREE.Box3 {
  return out.copy(body).expandByVector(HURT_INSET);
}

export function enemyProjectileHits(player: THREE.Box3, projectile: Level['projectiles'][number]): boolean {
  return player.intersectsBox(projectile.box) && player.distanceToPoint(projectile.mesh.position) <= .32;
}

export function updateCombatBoxes(e: Enemy): void {
  const m=e.mind, p=e.group.position;
  m.previousBox.copy(e.box);
  const [w,h]=ENEMY_ROSTER[e.kind].size;
  const y=e.kind==='skimmer'?0:h/2;
  e.box.setFromCenterAndSize(centre.copy(p).setY(p.y+y),size.set(w,h,w));
  if(e.fish)e.box.setFromCenterAndSize(p,leaperBox(e,size));
  if(e.kind==='burrower'){
    if(!e.touchHurt)e.box.makeEmpty();
    else e.box.min.y=Math.max(e.baseY,e.box.min.y);
  }
  if(e.fish && e.state!=='leap')e.box.makeEmpty();
  m.contactBox.copy(e.box).expandByScalar(-.09);
  m.targetBox.copy(e.box).expandByVector(TARGET_PADDING);
  if(e.kind==='skimmer'){
    const d=e.state==='rush'?1.86:1.52;
    const sin=Math.sin(e.group.rotation.y), cos=Math.cos(e.group.rotation.y);
    m.contactBox.setFromCenterAndSize(centre.copy(p).setY(p.y-.23),
      size.set(Math.hypot(.7*cos,d*sin),1.18,Math.hypot(.7*sin,d*cos)));
  }
  e.attackBox?.makeEmpty();
  m.otherHand.makeEmpty();
  const strike=(e.state==='swipe'||e.state==='strike') && e.stateT>=.055 && e.stateT<=.26 && !m.spent;
  if(strike){
    const count=e.kind==='shover'||e.kind==='guard'?2:1;
    for(let i=0;i<count;i++){
      if(!e.visual.getAttackPosition(tip,hands[i]))continue;
      const box=i===0?(e.attackBox??=new THREE.Box3()):m.otherHand;
      box.setFromCenterAndSize(tip,size.setScalar(e.kind==='shover'?.76:.64));
      if(m.sweeping)box.expandByPoint(m.lastTips[i]);
      m.lastTips[i].copy(tip);
    }
  }
  m.sweeping=strike;
  if (e.kind === 'spinner' || e.kind === 'sweeper') {
    const scale = e.kind === 'sweeper' ? .82 : 1;
    m.contactBox.setFromCenterAndSize(centre.copy(p).setY(p.y + .77 * scale), size.setScalar(1.13 * scale));
    if (e.touchHurt) {
      const r = (.46 + 1.42 * m.blades) * scale;
      m.radius = r;
      (e.attackBox ??= new THREE.Box3()).setFromCenterAndSize(
        centre.copy(p).setY(p.y + .94 * scale), size.set(2*r, .34 * scale, 2*r));
    }
  } else if ((e.kind === 'pulse' || e.kind === 'mortar') && m.radius > 0) {
    const at = e.kind === 'mortar' ? m.target : p;
    const h = e.kind === 'mortar' ? .87 : .38;
    (e.attackBox ??= new THREE.Box3()).setFromCenterAndSize(
      centre.copy(at).setY(at.y + h / 2), size.set(m.radius * 2, h, m.radius * 2));
  }
}

/** If a swinging limb actually reaches behind a solid, the part on that
 * side cannot damage the player. The two hands test independently. */
export function clipMeleeToCover(e: Enemy, world: Pick<Level, 'projectilePathBlocked'>): void {
  if (!e.mind.sweeping) return;
  if (e.attackBox && !e.attackBox.isEmpty()) clipTip(e.group.position, e.attackBox, world);
  if (!e.mind.otherHand.isEmpty()) clipTip(e.group.position, e.mind.otherHand, world);
}

function clipTip(root: THREE.Vector3, strike: THREE.Box3, world: Pick<Level, 'projectilePathBlocked'>): void {
  strike.getCenter(tip);
  centre.copy(root).setY(tip.y);
  if (world.projectilePathBlocked(centre, tip)) strike.makeEmpty();
}

const upright = new THREE.Box3();

/** A thin annulus leaves safe space behind a travelling shock front.
 * A spinning rotor cannot hit someone in a corner of its enclosing square. */
export function enemyAttackHits(e: Enemy, player: THREE.Box3, torsoHeight = 0, origin?:THREE.Vector3): boolean {
  // The ordinary collision hull is deliberately short for platforming.
  // Only raised weapons can catch the visible torso above that hull.
  if (torsoHeight > 0 && (e.kind === 'sweeper' && e.state === 'high' ||
      e.mind.sweeping)) {
    player = upright.copy(player);
    player.max.y = Math.max(player.max.y, player.min.y + torsoHeight - 2 * VERTICAL_INSET);
  }
  if (e.mind?.otherHand.intersectsBox(player)) {
    if(origin)e.mind.otherHand.getCenter(origin);
    return true;
  }
  const box = e.attackBox;
  if (!box || !box.intersectsBox(player)) return false;
  if(origin)box.getCenter(origin);
  const radius = e.mind.radius;
  if (radius <= 0) return true;
  box.getCenter(centre);
  const dx = Math.max(player.min.x - centre.x, 0, centre.x - player.max.x);
  const dz = Math.max(player.min.z - centre.z, 0, centre.z - player.max.z);
  if (dx * dx + dz * dz > radius * radius) return false;
  if (e.kind !== 'pulse') return true;
  const x = Math.max(Math.abs(player.min.x - centre.x), Math.abs(player.max.x - centre.x));
  const z = Math.max(Math.abs(player.min.z - centre.z), Math.abs(player.max.z - centre.z));
  return Math.hypot(x, z) >= radius - .34;
}

const bowlingRay = new THREE.Ray(), impact = new THREE.Vector3(), swept = new THREE.Box3();
const launch = new THREE.Vector3(), finish = new THREE.Vector3();

/** A thrown body can make a single follow-up hit during its first 8.4 m
 * at normal spin speed. An armoured target or intervening cover spends it.
 * Follow the segment, including a target nearer than one simulation step. */
export function bowlEnemy(world: Pick<Level, 'projectilePathBlocked' | 'enemies' | 'killEnemy'>,
    source: Enemy, previous: THREE.Vector3): boolean {
  const m = source.mind;
  if (!m.bowling) return false;
  if ((source.flungT ?? Infinity) > .2 + 1e-6) { m.bowling = false; return false; }
  launch.copy(previous).y += .35;
  finish.copy(source.group.position).y += .35;
  bowlingRay.origin.copy(launch);
  bowlingRay.direction.subVectors(finish, launch);
  let nearest = bowlingRay.direction.lengthSq();
  if (nearest < 1e-12) return false;
  bowlingRay.direction.normalize();
  let first: Enemy | undefined;
  for (const e of world.enemies) {
    if (!e.alive || e.asleep || e.mind.targetBox.isEmpty()) continue;
    swept.copy(e.mind.targetBox).expandByScalar(.38);
    if (swept.containsPoint(launch)) impact.copy(launch);
    else if (!bowlingRay.intersectBox(swept, impact)) continue;
    const d = launch.distanceToSquared(impact);
    if (d > nearest) continue;
    first = e;
    nearest = d;
    finish.copy(impact);
  }
  if (world.projectilePathBlocked(launch, finish)) { m.bowling = false; return false; }
  if (!first) return false;
  m.bowling = false;
  const vulnerable = first.kind === 'guard' ? !guardsFront(first, launch) : first.spinKill;
  return vulnerable && world.killEnemy(first);
}

/** A converted spring is stationary and has its own, higher landing plane.
 * A spiked crown never inherits the player's extra reach or timing window. */
export function crossesEnemyTop(e: Enemy, before: THREE.Vector3, after: THREE.Vector3): boolean {
  if (e.kind === 'spiker') return crossesMovingTop(e.box, e.mind.previousBox, before, after, .14);
  const sole = e.kind === 'turtle' ? SPRING_SOLE : SOLE;
  return crossesMovingTop(e.shell?.box ?? e.box, e.shell ? undefined : e.mind.previousBox, before, after, sole, LANDING_DEPTH);
}

/** Clip one relative descent to the top of the lid. The sole and the lid
 * must overlap at the SAME time on both axes, even on a fast diagonal.
 * A late toe catch is possible only in the shallow band below the top. */
export function crossesMovingTop(lid: THREE.Box3, previous: THREE.Box3 | undefined,
    before: THREE.Vector3, after: THREE.Vector3, margin = 0, depth = 0): boolean {
  if (lid.isEmpty() || after.y >= before.y) return false;
  const old = !previous || previous.isEmpty() ? lid : previous;
  const start = before.y - old.max.y, end = after.y - lid.max.y;
  if (start < -Math.max(.05, depth) || end > .05 || end >= start) return false;
  const crossing = THREE.MathUtils.clamp(start / (start - end), 0, 1);
  let enter = depth ? Math.max(0, (start - .05) / (start - end)) : crossing;
  let exit = depth ? Math.min(1, (start + depth) / (start - end)) : crossing;
  for (const axis of horizontal) {
    // Each distance is positive on the inside. Clip against both moving
    // faces separately because a turning leaper can also change width.
    const a = before[axis] - old.min[axis] + margin, b = after[axis] - lid.min[axis] + margin;
    const c = old.max[axis] - before[axis] + margin, d = lid.max[axis] - after[axis] + margin;
    if ((a < 0 && b < 0) || (c < 0 && d < 0)) return false;
    if (a < 0) enter = Math.max(enter, a / (a - b));
    if (b < 0) exit = Math.min(exit, a / (a - b));
    if (c < 0) enter = Math.max(enter, c / (c - d));
    if (d < 0) exit = Math.min(exit, c / (c - d));
    if (enter > exit) return false;
  }
  return true;
}
