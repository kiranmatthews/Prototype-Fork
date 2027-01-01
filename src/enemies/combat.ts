import * as THREE from 'three';
import type { Enemy, Level } from '../level';
import { BEATS, enter } from './tactics';
import { ENEMY_ROSTER } from './catalog';
import { fitSkimmerBoxes, touchesSkimmer } from './skimmer';
import { isMeleeLive, fitStrikerBox, fitStrikerBoxes, strikerHits } from './highPunch';
import { fitBounderBox } from './bounder';
import { fitSweeperBoxes, touchesSweeper } from './sweeper';
import { fitSpinnerBoxes, touchesSpinner, spinnerHits } from './spinner';
import { fitMortarBox, mortarHits } from './mortar';
import { fitPulseBoxes, pulseHits } from './pulse';
import { fitDropperBoxes, touchesDropper } from './dropper';
import { fitShoverBox, fitShoverBoxes, shoverHits } from './shover';
import { fitAirlaneBoxes } from './airlane';
import { fitGuardBox, fitGuardBoxes, guardHits } from './guard';
import { fitSliderBox } from './slider';
import { touchesRoundBody } from './contact';
import { spikerTopTime, fitSpikerBoxes, touchesSpiker } from './spiker';
import { fitStompOnlyBox } from './stompOnly';
import { fitDuelistBox, fitDuelistBoxes, provokeDuelist } from './duelist';
import { fitFuseBox, fuseHits } from './fuse';
import { fitNestBox } from './nest';
import { fitCableBox } from './cable';
import { fitPounceBox } from './pounce';
import { fitInterceptBox } from './intercept';
import { fitSwoopBox } from './swoop';
import { fitRunnerBox } from './runner';
import { fitPressBox } from './press';
import { fitOrbitBoxes, touchesOrbit, orbitTopTime } from './orbit';
import { fitCrossingBoxes, touchesCrossing } from './crossing';
import { fitAntiAirBoxes } from './antiAir';
import { fitSideswipeBoxes, sideswipeHits } from './sideswipe';
import { fitRailRiderBoxes, railRiderHits } from './railRider';
import { fitRoadblockBoxes, roadblockHits } from './roadblock';
import { fitLaserBox, laserHits } from './laser';
import { fitJetBoxes, jetHits } from './jet';

const size = new THREE.Vector3(), centre = new THREE.Vector3(), tip = new THREE.Vector3();

// The movement hull is 1 m wide. The vulnerable core is 80 cm wide.
// A landing needs 8 cm of sole on a lid, or just 2 cm on a spring.
const SIDE_INSET = .1, VERTICAL_INSET = .06;
// Only raised weapons query these shoulders. Foot contacts still use
// the much shorter movement hull, including on a skateboard.
export function enemyTorsoHeight(mounted:boolean, low:boolean, scale=1):number {
  return low ? 0 : (mounted ? 2 : 2.25) * scale;
}
const HURT_INSET = new THREE.Vector3(-SIDE_INSET, -VERTICAL_INSET, -SIDE_INSET);
const TARGET_PADDING = new THREE.Vector3(.12, .065, .12);
const SOLE = .42, SPRING_SOLE = .48;
const LANDING_DEPTH = .17;
const horizontal = ['x','z'] as const;

export function enemyHurtBox(out: THREE.Box3, body: THREE.Box3): THREE.Box3 {
  return out.copy(body).expandByVector(HURT_INSET);
}

const relative=new THREE.Vector3(), motion=new THREE.Vector3(), nearest=new THREE.Vector3(), sample=new THREE.Vector3();

/** Player and projectile each moved once. Work in the current player's
 * frame. Clip broad misses first, then minimize distance to the rounded
 * corners of the contact volume. A returned wheel has no player contact. */
export function enemyProjectileHits(player:THREE.Box3,pr:Level['projectiles'][number],
    before?:THREE.Vector3, after?:THREE.Vector3, spin=false):boolean {
  if(pr.mode==='return'||(spin&&!pr.mode))return false;
  const p=pr.mesh.position;
  if(!pr.mode)return player.intersectsBox(pr.box)&&player.distanceToPoint(p)<=.32;
  const r=spin?.4:.30;
  if(player.distanceToPoint(p)<=r)return true;
  if(!before||!after||before.distanceToSquared(after)>4||!pr.previous)return false;
  relative.subVectors(after,before).add(pr.previous);
  for(const k of ['x','y','z'] as const){
    if(Math.max(p[k],relative[k])+r<player.min[k]||Math.min(p[k],relative[k])-r>player.max[k])return false;
  }
  if(player.distanceToPoint(relative)<=r)return true;
  motion.subVectors(p,relative);
  let lo=0,hi=1;
  for(let i=0;i<10;i++){
    const u=(lo+hi)/2;
    sample.copy(relative).addScaledVector(motion,u);
    player.clampPoint(sample,nearest);
    if(nearest.distanceToSquared(sample)<=r*r)return true;
    if(nearest.sub(sample).dot(motion)>0)lo=u;
    else hi=u;
  }
  return false;
}

export function enemyBodyHits(e:Enemy, hurt:THREE.Box3):boolean {
  if(!e.touchHurt)return false;
  if(e.kind==='skimmer')return touchesSkimmer(e,hurt);
  if(e.kind==='spiker')return touchesSpiker(e,hurt);
  if(e.kind==='crossing')return touchesCrossing(e,hurt);
  if(e.kind==='orbit')return touchesOrbit(e,hurt);
  if(e.kind==='slider'||e.kind==='grunt'||e.kind==='shutters'||e.kind==='duelist')return touchesRoundBody(e,hurt);
  if(e.kind==='sweeper')return touchesSweeper(e,hurt);
  if(e.kind==='spinner')return touchesSpinner(e,hurt);
  if(e.kind==='dropper')return touchesDropper(e,hurt);
  return hurt.intersectsBox(e.mind.contactBox);
}

export function deflectSpin(e: Enemy, token: object): boolean {
  if (e.mind.blockedSpin === token) return false;
  e.mind.blockedSpin = token;
  e.mind.recoil = BEATS.parry;
  if (e.kind === 'duelist')provokeDuelist(e);
  if (e.kind === 'stompOnly' && e.state !== 'tuck') {
    enter(e, 'tuck');
    e.touchHurt = false;
  }
  return true;
}

export function updateCombatBoxes(e: Enemy): void {
  const m=e.mind, p=e.group.position;
  m.previousBox.copy(e.box);
  const [w,h]=ENEMY_ROSTER[e.kind].size;
  const y=e.kind==='skimmer'?0:h/2;
  e.box.setFromCenterAndSize(centre.copy(p).setY(p.y+y),size.set(w,h,w));
  if(e.kind==='bounder')fitBounderBox(e);
  if(e.kind==='pounce')fitPounceBox(e);
  if(e.kind==='intercept')fitInterceptBox(e);
  if(e.kind==='swoop')fitSwoopBox(e);
  if(e.kind==='runner')fitRunnerBox(e);
  if(e.kind==='guard')fitGuardBox(e);
  if(e.kind==='striker')fitStrikerBox(e);
  if(e.kind==='shover')fitShoverBox(e);
  if(e.kind==='press')fitPressBox(e);
  if(e.kind==='stompOnly')fitStompOnlyBox(e);
  if(e.kind==='duelist')fitDuelistBox(e);
  m.contactBox.copy(e.box).expandByScalar(-.09);
  m.targetBox.copy(e.box).expandByVector(TARGET_PADDING);
  if(e.kind==='airlane')fitAirlaneBoxes(e);
  if(e.kind==='orbit')fitOrbitBoxes(e);
  if(e.kind==='spiker')fitSpikerBoxes(e);
  if(e.kind==='slider')fitSliderBox(e);
  if(e.kind==='dropper')fitDropperBoxes(e);
  if(e.kind==='skimmer')fitSkimmerBoxes(e);
  e.attackBox?.makeEmpty();
  m.otherHand.makeEmpty();
  const strike=isMeleeLive(e.state,e.stateT) && !m.spent;
  if(e.kind==='guard')fitGuardBoxes(e);
  else if(e.kind==='shover')fitShoverBoxes(e);
  else if(e.kind==='striker')fitStrikerBoxes(e);
  else {
    if(strike&&e.visual.getAttackPosition(tip,'Right')){
      const box=e.attackBox??=new THREE.Box3();
      box.setFromCenterAndSize(tip,size.setScalar(.64));
      if(m.sweeping)box.expandByPoint(m.lastTips[0]);
      m.lastTips[0].copy(tip);
    }
    m.sweeping=strike;
  }
  if(e.kind==='duelist')fitDuelistBoxes(e);
  if(e.kind==='crossing')fitCrossingBoxes(e);
  if(e.kind==='sideswipe')fitSideswipeBoxes(e);
  if(e.kind==='roadblock')fitRoadblockBoxes(e);
  if(e.kind==='burst')fitLaserBox(e);
  if(e.kind==='jet')fitJetBoxes(e);
  if(e.kind==='antiAir')fitAntiAirBoxes(e);
  if(e.kind==='nest')fitNestBox(e);
  if(e.kind==='cable')fitCableBox(e);
  if(e.kind==='pulse')fitPulseBoxes(e);
  if(e.kind==='sweeper')fitSweeperBoxes(e);
  if(e.kind==='spinner')fitSpinnerBoxes(e);
  if(e.kind==='mortar')fitMortarBox(e);
  if(e.kind==='fuse')fitFuseBox(e);
  if(e.kind==='railRider')fitRailRiderBoxes(e);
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

/** A spinning rotor cannot hit someone in a corner of its enclosing square. */
export function enemyAttackHits(e: Enemy, player: THREE.Box3, torsoHeight = 0,
    origin?:THREE.Vector3, world?: Pick<Level,'projectilePathBlocked'> & Partial<Pick<Level,'nearbyFloorY'>>): boolean {
  if(e.kind==='spinner')return spinnerHits(e,player,origin,world);
  if(e.kind==='railRider')return railRiderHits(e,player,origin,world);
  if(e.kind==='roadblock')return roadblockHits(e,player,origin,world);
  if(e.kind==='burst')return laserHits(e,player,origin);
  if(e.kind==='jet')return jetHits(e,player,origin,world);
  if(e.kind==='mortar')return mortarHits(e,player,world,origin);
  if(e.kind==='pulse')return pulseHits(e,player,world,origin);
  if(e.kind==='fuse')return fuseHits(e,player,world,origin);
  // The ordinary collision hull is deliberately short for platforming.
  // Only raised weapons can catch the visible torso above that hull.
  if (torsoHeight > 0 && (e.kind === 'cable' || e.kind === 'dropper' || e.kind === 'sweeper' && e.state === 'high' ||
      e.mind.sweeping)) {
    player = upright.copy(player);
    player.max.y = Math.max(player.max.y, player.min.y + torsoHeight - 2 * VERTICAL_INSET);
  }
  if(e.kind==='sideswipe')return sideswipeHits(e,player,origin,world);
  if(e.kind==='striker')return strikerHits(e,player,origin,world);
  if(e.kind==='dropper')return e.touchHurt&&touchesDropper(e,player);
  if(e.kind==='guard')return guardHits(e,player,origin,world);
  if(e.kind==='shover')return shoverHits(e,player,origin,world);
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
  return dx * dx + dz * dz <= radius * radius;
}

/** Attack boxes reach 1.5 cm above the early landing band. Give the
 * descending sole priority there, including on a moving spring that
 * grows taller when converted. A lateral spin keeps its full reach. */
export function aboveEnemyLid(e: Enemy, feet: THREE.Vector3): boolean {
  const {min, max} = e.box;
  const reach = e.kind === 'turtle' ? SPRING_SOLE : SOLE;
  return feet.y > max.y + .05 && feet.x >= min.x - reach && feet.x <= max.x + reach &&
    feet.z >= min.z - reach && feet.z <= max.z + reach;
}

/** A converted spring is stationary and has its own, higher landing plane.
 * A spiked crown never inherits the player's extra reach or timing window. */
export function crossesEnemyTop(e: Enemy, before: THREE.Vector3, after: THREE.Vector3): boolean {
  return enemyTopTime(e,before,after)!==Infinity;
}

function enemyTopTime(e: Enemy, before: THREE.Vector3, after: THREE.Vector3): number {
  if (e.kind === 'spiker') return spikerTopTime(e,before,after,SIDE_INSET);
  const sole = e.kind === 'turtle' ? SPRING_SOLE : SOLE;
  if (e.kind === 'orbit') return orbitTopTime(e,before,after,sole,LANDING_DEPTH);
  return movingTopTime(e.shell?.box ?? e.box, e.shell ? undefined : e.mind.previousBox, before, after, sole, LANDING_DEPTH);
}

/** Find the first actual top along a descent. Resolve it before incidental
 * body overlaps below it, independently of the order labels were placed.
 * A descending player still has to clear a spiked crown on the way down. */
export function firstEnemyLanding(enemies:readonly Enemy[],before:THREE.Vector3,after:THREE.Vector3,slam:boolean):number {
  let selected=-1, earliest=Infinity, highest=-Infinity;
  for(let i=0;i<enemies.length;i++){
    const e=enemies[i];
    if(!e.alive&&!e.shell)continue;
    const spike=e.kind==='spiker';
    if(!spike&&!e.shell&&!(slam?e.slamKill:e.stompKill||e.kind==='press'))continue;
    const lid=e.shell?.box??e.box;
    if(after.y>lid.max.y+.05000001)continue;
    const t=enemyTopTime(e,before,after);
    if(t===Infinity)continue;
    if(t<earliest||t===earliest&&(lid.max.y>highest||lid.max.y===highest&&spike)){
      selected=i;earliest=t;highest=lid.max.y;
    }
  }
  return selected;
}

/** Clip one relative descent to the top of the lid. The sole and the lid
 * must overlap at the SAME time on both axes, even on a fast diagonal.
 * A late toe catch is possible only in the shallow band below the top. */
export function crossesMovingTop(lid: THREE.Box3, previous: THREE.Box3 | undefined,
    before: THREE.Vector3, after: THREE.Vector3, margin = 0, depth = 0): boolean {
  return movingTopTime(lid,previous,before,after,margin,depth)!==Infinity;
}

function movingTopTime(lid: THREE.Box3, previous: THREE.Box3 | undefined,
    before: THREE.Vector3, after: THREE.Vector3, margin: number, depth: number): number {
  if (lid.isEmpty() || after.y >= before.y) return Infinity;
  const old = !previous || previous.isEmpty() ? lid : previous;
  // Inclusive edges stay inclusive at large course coordinates and after
  // subtracting a moving top. This is far below a millimetre.
  const epsilon=1e-8;
  const start = before.y - old.max.y, end = after.y - lid.max.y;
  if (start < -Math.max(.05, depth)-epsilon || end > .05+epsilon || end >= start) return Infinity;
  margin+=epsilon;
  const crossing = THREE.MathUtils.clamp(start / (start - end), 0, 1);
  let enter = depth ? Math.max(0, (start - .05 - epsilon) / (start - end)) : crossing;
  let exit = depth ? Math.min(1, (start + depth + epsilon) / (start - end)) : crossing;
  for (const axis of horizontal) {
    // Each distance is positive on the inside. Clip against both moving
    // faces separately because a turning enemy can also change width.
    const a = before[axis] - old.min[axis] + margin, b = after[axis] - lid.min[axis] + margin;
    const c = old.max[axis] - before[axis] + margin, d = lid.max[axis] - after[axis] + margin;
    if ((a < 0 && b < 0) || (c < 0 && d < 0)) return Infinity;
    if (a < 0) enter = Math.max(enter, a / (a - b));
    if (b < 0) exit = Math.min(exit, a / (a - b));
    if (c < 0) enter = Math.max(enter, c / (c - d));
    if (d < 0) exit = Math.min(exit, c / (c - d));
    if (enter > exit) return Infinity;
  }
  return THREE.MathUtils.clamp(crossing,enter,exit);
}
