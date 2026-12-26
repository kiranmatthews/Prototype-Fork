import * as THREE from 'three';
import type { Enemy, Level } from '../level';
import { guardsWithClaws, shellTuck } from './tactics';
import { BULL } from './bull';
import { CARRIER } from './carrier';
import { leaperBox } from './leaper';
import { isTribalGuardian, TRIBAL_GUARDIAN } from './tribalGuardian';
import type { EnemyKind } from './types';

type Size = readonly [width: number, height: number, centreY: number];
/** The top of the core is the gameplay landing height. Keep authored bounce
 * chains intact. Player attacks get the larger visible silhouette below. */
const cores: Record<EnemyKind, Size> = {
  grunt: [1.3, 1.1, .55], spiker: [1.3, 1.1, .55], turtle: [1.3, .9, .42],
  charger: [1.45 * BULL.sizeMultiplier, 1.1 * BULL.sizeMultiplier, .55 * BULL.sizeMultiplier],
  hopper: [1.3, 1.1, .55], floater: [1.3, 1.1, .05], sentry: [1.05, 1.15, .6],
  spinner: [2.1, 1.1, .55], moa: [1.65, 2.95, 1.475],
  carrier: [CARRIER.width, CARRIER.height, CARRIER.height / 2], leaper: [0, 0, 0],
  snapper: [1.66, 1.45, .725], ironback: [1.52, 1.35, .675], burrower: [1.38, 1.68, .84],
  hunter: [1.16, 2.38, 1.19], mortar: [1.42, 1.62, .81], diver: [1.42, 1.45, .4],
  sweeper: [1.28, 1.36, .68], pouncer: [1.65, 1.80, .90],
  skimmer: [.98, .88, 0], shade: [1.36, 1.3, .38], keeper: [1.91, 2.06, 1.03],
};
const guardian: Size = [TRIBAL_GUARDIAN.width, TRIBAL_GUARDIAN.height, TRIBAL_GUARDIAN.height / 2];
const folded: Size = [.8, 1.1, .55];
const size = new THREE.Vector3(), centre = new THREE.Vector3(), tip = new THREE.Vector3();

export function coreBox(box: THREE.Box3, p: THREE.Vector3, kind: EnemyKind, state: string, tribal = false): void {
  const [w, h, y] = tribal ? guardian : kind === 'spinner' && state === 'in' ? folded : cores[kind];
  box.setFromCenterAndSize(centre.copy(p).setY(p.y + y), size.set(w, h, w));
}

/** Measured on the displayed assets. Keep horns, swinging toes, trailing
 * tails and antennae out of the danger volume. The player can still hit
 * the broad parts of a silhouette without having to touch its centre. */
const reach: Partial<Record<EnemyKind, readonly [width:number, depth:number, top:number]>> = {
  grunt: [1.86, 1.78, 1.48], spiker: [1.48, 1.95, 1.68], turtle: [1.42, 1.92, 1.31],
  charger: [2.61, 4.15, 3.08], hopper: [1.72, 1.85, 1.89], floater: [1.55, 1.55, 1.16],
  sentry: [1.5, 1.5, 1.58], spinner: [1.22, 1.22, 1.52], moa: [1.75, 2, 3.25],
  snapper: [2.04, 1.98, 1.74], ironback: [1.56, 2.02, 1.42], hunter: [1.24, 1.22, 2.45],
  mortar: [1.62, 1.62, 1.8], diver: [1.65, 1.65, 1.2], pouncer: [1.91, 2.05, 1.9],
  skimmer: [1.32, 2.18, .68], shade: [1.6, 1.64, 1.12], keeper: [2.08, 2.05, 2.1],
};

export type CombatActor = Pick<Enemy,'kind'|'state'|'stateT'|'group'|'visual'|'mind'|'box'|'fish'|'vy'|'baseY'|'axis'|'touchHurt'|'attackBox'>;

export function updateCombatBoxes(e: CombatActor): void {
  const m = e.mind, p = e.group.position, tribal = isTribalGuardian(e);
  m.previousBox.copy(e.box);
  coreBox(e.box, p, e.kind, e.state, tribal);
  if (e.fish) e.box.setFromCenterAndSize(p, leaperBox(e, size));
  if (e.kind === 'burrower') {
    if (!e.touchHurt) e.box.makeEmpty();
    else e.box.min.y = Math.max(e.baseY, e.box.min.y);
  }
  if (e.fish && e.state !== 'leap') e.box.makeEmpty();
  m.contactBox.copy(e.box).expandByScalar(-.15);
  m.targetBox.copy(e.box);
  const shape = !tribal && reach[e.kind];
  if (shape) {
    const [w, depth, top] = shape;
    const d = e.kind === 'ironback' ? depth - .46 * shellTuck(e.state, e.stateT) : depth;
    // Project the local oblong footprint onto the current heading.
    const sin = Math.sin(e.group.rotation.y), cos = Math.cos(e.group.rotation.y);
    const x = Math.hypot(w * cos, d * sin) / 2, z = Math.hypot(w * sin, d * cos) / 2;
    m.targetBox.min.set(p.x - x, e.box.min.y, p.z - z);
    m.targetBox.max.set(p.x + x, p.y + top, p.z + z);
  }
  if (e.kind === 'skimmer') {
    const d = e.state === 'rush' ? 1.86 : 1.52;
    const sin = Math.sin(e.group.rotation.y), cos = Math.cos(e.group.rotation.y);
    // Keep the tail and decorative bill out of the narrow contact core.
    m.contactBox.setFromCenterAndSize(centre.copy(p).setY(p.y - .23),
      size.set(Math.hypot(.7*cos, d*sin), 1.18, Math.hypot(.7*sin, d*cos)));
  }
  if (e.kind === 'moa') return; // The bill owns its own swept sample.
  e.attackBox?.makeEmpty();
  m.otherClaw.makeEmpty();
  if (e.kind === 'spinner' || e.kind === 'sweeper') {
    const scale = e.kind === 'sweeper' ? .82 : 1;
    m.contactBox.setFromCenterAndSize(centre.copy(p).setY(p.y + .77 * scale), size.setScalar(1.13 * scale));
    if (e.touchHurt) {
      const r = (.46 + 1.42 * m.blades) * scale;
      m.radius = r;
      (e.attackBox ??= new THREE.Box3()).setFromCenterAndSize(
        centre.copy(p).setY(p.y + .94 * scale), size.set(2*r, .34 * scale, 2*r));
    }
  } else if (e.kind === 'charger' && e.state === 'dash') {
    // The lowered muzzle leads the chest. Only the forward part of the
    // charge gains reach. The swinging tail stays outside the hurt volume.
    if (!e.visual.getAttackPosition?.(tip)) tip.set(0, 1.45, 1.76).applyQuaternion(e.group.quaternion).add(p);
    const alongZ = e.axis === 'z';
    (e.attackBox ??= new THREE.Box3()).setFromCenterAndSize(tip,
      alongZ ? size.set(1.6, 1.42, 1.12) : size.set(1.12, 1.42, 1.6));
  } else if (e.kind === 'snapper' && e.state === 'snap' && e.stateT >= .065 && e.stateT <= .24) {
    for (const side of ['Left', 'Right'] as const) {
      const box = side === 'Left' ? (e.attackBox ??= new THREE.Box3()) : m.otherClaw;
      if (!e.visual.getAttackPosition?.(tip, side)) {
        tip.set(side === 'Left' ? .55 : -.55, .87, 1.65).applyQuaternion(e.group.quaternion).add(p);
      }
      box.setFromCenterAndSize(tip, size.setScalar(.75));
    }
  } else if (e.kind === 'hunter' && e.state === 'swipe' && e.stateT >= .08 && e.stateT <= .26) {
    if (!e.visual.getAttackPosition?.(tip)) tip.set(0, 1.15, .9).applyQuaternion(e.group.quaternion).add(p);
    (e.attackBox ??= new THREE.Box3()).setFromCenterAndSize(tip, size.set(.68, .8, .68));
  } else if ((e.kind === 'pouncer' || e.kind === 'mortar') && m.radius > 0) {
    const at = e.kind === 'mortar' ? m.target : p;
    const h = e.kind === 'mortar' ? .87 : .38;
    (e.attackBox ??= new THREE.Box3()).setFromCenterAndSize(
      centre.copy(at).setY(at.y + h / 2), size.set(m.radius * 2, h, m.radius * 2));
  }
}

/** If a swinging limb actually reaches behind a solid, the part on that
 * side cannot damage the player. The two pincers test independently. */
export function clipMeleeToCover(e: Enemy, world: Pick<Level, 'projectilePathBlocked'>): void {
  if (e.kind !== 'snapper' && e.kind !== 'hunter' && e.kind !== 'moa') return;
  if (e.attackBox && !e.attackBox.isEmpty()) clipTip(e.group.position, e.attackBox, world);
  if (!e.mind.otherClaw.isEmpty()) clipTip(e.group.position, e.mind.otherClaw, world);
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
      e.kind === 'hunter' || e.kind === 'snapper' || e.kind === 'charger')) {
    player = upright.copy(player);
    player.max.y = Math.max(player.max.y, player.min.y + torsoHeight);
  }
  if (e.mind?.otherClaw.intersectsBox(player)) {
    if(origin)e.mind.otherClaw.getCenter(origin);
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
  if (e.kind !== 'pouncer') return true;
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
  const vulnerable = first.kind === 'snapper' ? !guardsWithClaws(first, launch) : first.spinKill;
  return vulnerable && world.killEnemy(first);
}

/** Work in relative motion so a fast descent can cross even a rising lid.
 * A side graze, upward pass, respawn or dive onto spikes is never a stomp. */
export function crossesEnemyTop(e: Enemy, before: THREE.Vector3, after: THREE.Vector3, margin: number): boolean {
  return crossesMovingTop(e.box, e.mind?.previousBox, before, after, margin);
}

export function crossesMovingTop(lid: THREE.Box3, previous: THREE.Box3 | undefined,
    before: THREE.Vector3, after: THREE.Vector3, margin = 0, radius?: number): boolean {
  if (lid.isEmpty() || after.y >= before.y) return false;
  const old = !previous || previous.isEmpty() ? lid : previous;
  const start = before.y - old.max.y, end = after.y - lid.max.y;
  if (start < -.05 || end > .05 || end >= start) return false;
  const t = THREE.MathUtils.clamp(start / (start - end), 0, 1);
  const lerp = THREE.MathUtils.lerp;
  const x = lerp(before.x, after.x, t), z = lerp(before.z, after.z, t);
  if (radius !== undefined) {
    // Angry Ball's broad phase is square. Its landing cap is round, and
    // must be centred where the skull was when the feet crossed the lid.
    const cx=lerp(old.min.x+old.max.x,lid.min.x+lid.max.x,t)*.5;
    const cz=lerp(old.min.z+old.max.z,lid.min.z+lid.max.z,t)*.5;
    return (x-cx)**2+(z-cz)**2 <= (radius+margin)**2;
  }
  return x >= lerp(old.min.x, lid.min.x, t) - margin && x <= lerp(old.max.x, lid.max.x, t) + margin &&
    z >= lerp(old.min.z, lid.min.z, t) - margin && z <= lerp(old.max.z, lid.max.z, t) + margin;
}
