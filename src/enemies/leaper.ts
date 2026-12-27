import type { Box3, Vector3 } from 'three';
import type { Enemy } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, shell, metal, pad, hazard, tool, type Joints, type Joint, type Part } from './proxy';
import type { EnemyAnimationFrame } from './types';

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
  length: 2.3, girth: ENEMY_ROSTER.leaper.size[0],
  /** The forward speed its path is drawn with (m/s): how sharply it turns over at the top. */
  carry: 13,
  /** Its back becomes available at this much remaining climb speed (m/s). */
  back: 9,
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
  /** The replacement's first live tick was counted while waiting. */
  arrived?: boolean;
}
export const newLeaper = (top: number, depth: number, cycle: number): LeaperState =>
  ({ t: 0, cycle: Math.max(cycle, LEAPER.warn + LEAPER.air), water: top - depth, top, rest: 0, paid: false });

const EPS = 1e-6, submerge = 2;
function advance(fish:LeaperState,dt:number){
  fish.t += dt;
  const rounds = Math.floor((fish.t + EPS) / fish.cycle);
  if (!rounds) return;
  fish.t = Math.max(0, fish.t - rounds * fish.cycle);
  fish.rest = Math.max(0, fish.rest - rounds);
}

/** The two endpoints, launch clock and apex belong to the course. A narrow
 * blowhole gets the original parabola. A long, shallow crossing needs to
 * rise clear of the pier before moving inward and dive beyond its lip.
 * Ease horizontal travel and use a broader crest, with analytic velocity. */
export function stepLeaper(e: Enemy, dt: number): void {
  const fish = e.fish!, key = e.axis ?? 'x', at = e.group.position, m = e.mind;
  const high = fish.top - fish.water, span = e.x1 - e.x0;
  const wide = ease(span / (2 * high) - .8);
  const launch = 4 * high / LEAPER.air, surfaceSpeed = launch * (1 + .75 * wide);
  const was = e.state;
  e.stateT += dt;
  if (fish.arrived) fish.arrived = false;
  else advance(fish,dt);
  const end = LEAPER.warn + LEAPER.air;
  const landed = was === 'bonk', airborne = landed || was === 'leap';
  const diving = airborne && (fish.t >= end - EPS || fish.t < LEAPER.warn - EPS);
  if (diving) e.dir *= -1;
  const begun = dt > 0 || fish.t > 0 || was === 'spout';
  e.state = landed && !diving ? 'bonk' : !begun || fish.rest > 0 || fish.t >= end - EPS ?
    'under' : fish.t < LEAPER.warn - EPS ? 'spout' : 'leap';
  if (was !== e.state) e.stateT = 0;
  m.origin.copy(at).setY(fish.water)[key] = e.dir > 0 ? e.x0 : e.x1;
  m.target.copy(m.origin)[key] = e.dir > 0 ? e.x1 : e.x0;
  const out = e.state === 'leap', warning = e.state === 'spout';
  m.locked = warning || out;
  m.warning = warning ? fish.t / LEAPER.warn : 0;
  m.blades = 0;
  const yaw = key === 'z' ? (e.dir > 0 ? 0 : Math.PI) : e.dir * Math.PI / 2;
  e.group.rotation.y = yaw;
  if (out || e.state === 'bonk') {
    const u = m.pathPhase = Math.max(0, (fish.t - LEAPER.warn) / LEAPER.air);
    const v = 2 * u - 1, shift = v + wide * (Math.sin(v * Math.PI / 2) - v);
    at[key] = (e.x0 + e.x1 + e.dir * span * shift) / 2;
    const y = fish.top - high * v * v * (1 + .75 * wide * (v * v - 1));
    const vy = -launch * v * (1 + .75 * wide * (2 * v * v - 1));
    if (out) {
      at.y = y;
      e.vy = vy;
      m.pitch = leaperPitch(vy);
      // Expose the back for the last part of the climb. Even a very low
      // breach needs a recognisable bill-first interval before turning.
      const turn = Math.max(.37, .5 * (1 - LEAPER.back / launch));
      m.blades = ease(1 + (u - turn) / .10);
    } else {
      // The stomp crushes the back and knocks the nose down. Carry through
      // to the original exit instead of dropping through the planks.
      const old = at.y;
      at.y = Math.min(y, old - dt * (1 - ease(e.stateT / .18)) * 2);
      if (dt) e.vy = (at.y - old) / dt;
      m.pitch = leaperPitch(vy) * (vy > 0 ? 1 - ease(e.stateT / .09) : 1)
        - .42 * ease(e.stateT / .12) * (1 - ease(e.stateT / .38));
    }
  } else {
    // On the shortest round the next spout starts on the very same
    // step as re-entry. Finish submerging before winding up again.
    if (diving) m.pathPhase = 1;
    const elapsed = fish.t - end + (fish.t < end - EPS ? fish.cycle : 0);
    const sink = m.pathPhase ? Math.min(1, Math.max(0,elapsed) * Math.max(surfaceSpeed,14) / submerge) : 1;
    if (sink === 1) m.pathPhase = 0;
    if (m.pathPhase === 1 && !fish.rest) m.blades = 1 - ease(sink);
    const rise = Math.pow(m.warning, Math.max(2, surfaceSpeed * LEAPER.warn / submerge));
    at[key] = m.origin[key];
    at.y = fish.water - submerge * (sink - rise);
    e.vy = 0;
    m.pitch = leaperPitch(surfaceSpeed) * (ease(m.warning / .78) - (1 - ease(sink)));
    // Change direction out of sight, after the tail has followed the bill.
    if (sink < 1) e.group.rotation.y += Math.PI * (1 - ease((sink - .6) / .4));
  }
  e.spinKill = out && !e.asleep;
  e.meleeKill = false;
  e.stompKill = e.spinKill && m.blades === 1;
  e.touchHurt = e.spinKill;
}

/** He landed on its back: down it goes, to come again after a rest. Says whether that was the first time. */
export function bonkLeaper(e: Enemy): boolean {
  const fish = e.fish!, first = !fish.paid;
  fish.paid = true; fish.rest = LEAPER.rest; e.state = 'bonk'; e.stateT = 0; e.vy = Math.min(e.vy, -6);
  e.spinKill = e.stompKill = e.meleeKill = e.touchHurt = false;
  e.box.makeEmpty();
  e.mind.contactBox.makeEmpty();
  e.mind.targetBox.makeEmpty();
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
  advance(fish,dt);
  // Level immediately runs stepLeaper too. Avoid counting this tick
  // twice, which would make successive replacements drift off the beat.
  fish.arrived = fish.rest <= 0;
  return fish.arrived;
}

/** How steeply it goes (radians, bill up): its body lies along its path. */
export const leaperPitch = (verticalSpeed: number): number => Math.atan2(verticalSpeed, LEAPER.carry);
/** The size of the upright box around it, along its path, up, and across. */
export function leaperBox(e: Pick<Enemy, "vy" | "axis">, size: Vector3): Vector3 {
  const a = leaperPitch(e.vy), s = Math.abs(Math.sin(a)), c = Math.abs(Math.cos(a));
  const along = LEAPER.length * c + LEAPER.girth * s, up = LEAPER.length * s + LEAPER.girth * c;
  return e.axis === 'z' ? size.set(LEAPER.girth, up, along) : size.set(along, up, LEAPER.girth);
}

const width = LEAPER.girth, length = LEAPER.length, backLength = length * .55;
const sides = ['Left','Right'] as const;

/** A split lance leads the rise. Through the turn its two tines draw into
 * the nose, the pectorals flare and a level spring plate lifts clear of
 * the tail. The bearing is a sibling of the pitching spine. */
export function buildLeaper(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const centre=joint('Centre',j.Root);
  const breast=joint('Breast',centre);
  part(breast,'round',shell,[.89*w,.86*h,.57*length]);
  part(breast,'round',metal,[.79*w,.57*h,.48*length],[0,-.19*h,.01*length]);
  const head=joint('Head',centre,0,0,.127*length);
  part(head,'round',frame,[.75*w,.73*h,.31*length],[0,0,.062*length]);
  part(head,'pin',tool,[.49*w,.067*length,.49*h],[0,0,.201*length],Math.PI/2);
  const bill=joint('Bill',head,0,0,.167*length);
  part(bill,'tip',hazard,[.38*w,.206*length,.38*h],[0,0,.103*length],Math.PI/2);
  const tail=joint('Tail',centre,0,0,-.137*length);
  part(tail,'round',metal,[.58*w,.6*h,.265*length],[0,0,-.078*length]);
  const tip=joint('TailTip',tail,0,0,-.156*length);
  part(tip,'round',frame,[.32*w,.39*h,.204*length],[0,0,-.055*length]);
  const fork=joint('Caudal',tip,0,0,-.106*length);
  for(const side of sides){
    const s=side==='Left'?1:-1;
    const prong=joint(side+'Tine',bill,s*.245*w);
    part(prong,'tip',hazard,[.21*w,.188*length,.25*h],[0,0,.094*length],Math.PI/2);
    part(prong,'pin',frame,[.27*w,.072*length,.29*h],[0,0,.019*length],Math.PI/2);
    const fin=joint(side+'Fin',centre,s*.29*w,0,.057*length);
    part(fin,'round',frame,[.18*w,.23*h,.325]);
    part(fin,'box',metal,[.264*w,.098*h,.39],[s*.114*w,0,-.067]);
    const blade=joint(side+'FinTip',fin,s*.211*w,0,-.09);
    part(blade,'box',tool,[.233*w,.089*h,.289],[s*.107*w,0,-.052]);
    const lobe=joint(s>0?'UpperFluke':'LowerFluke',fork);
    part(lobe,'round',tool,[.15*w,.20*h,.173*length],[0,0,-.061*length]);
  }
  const support=joint('BackPost',j.Root,0,.17*h);
  part(support,'pin',metal,[.42*w,.30*h,.38*length],[0,.15*h,0]);
  const back=joint('Back',j.Root,0,.5*h);
  part(back,'box',frame,[w,.116*h,backLength],[0,-.1*h,0]);
  part(back,'box',pad,[w,.052*h,backLength],[0,-.026*h,0]);
  for(const s of [-1,1])
    part(back,'box',frame,[.08*w,.006*h,.59*backLength],[s*.11*w,-.003*h,0]);
}

/** All motion is sampled in the round's own time. A late wake, a checkpoint
 * preroll and a zero-time inspection see the same kick and fin positions. */
export function poseLeaper(j:Joints,f:EnemyAnimationFrame){
  const leap=f.state==='leap', hit=f.state==='bonk', t=f.stateTime;
  const wind=f.state==='spout'?f.warning??0:0;
  const pitch=f.aimPitch??leaperPitch(f.verticalVelocity);
  const u=f.flight??0;
  const deploy=hit?1-ease(t/.115):f.blades??0;
  const kick=hit?enemyElasticPulse(t,.32):0;
  const thrust=leap?1-ease(u/.26):ease((wind-.78)/.22);
  const coil=ease(wind/.74)*(1-thrust);
  const brake=leap?deploy*(1-ease((u-.5)/.32)):0;
  const stretch=flex.impulse[0]*(thrust-.91*coil-.58*brake+.93*kick);
  const phase=(leap||hit?u*1.62:(wind-1)*1.18)*Math.PI*2;
  const stroke=leap?.2+.8*thrust:hit?1-ease(t/.30):wind;
  const bend=Math.sin(phase)*stroke;
  j.Centre.rotation.x=-pitch;
  j.Breast.scale.set(1-.45*stretch,1-.45*stretch,1+stretch);
  j.Head.rotation.set(.28*brake-.12*coil-.26*kick,-.055*bend,0);
  j.Bill.scale.z=1-.72*deploy;
  const trail=leap?ease((u-.55)/.18):hit?0:deploy;
  j.Tail.rotation.set(.16*thrust-.25*brake-.52*coil+.44*kick-.17*trail,.39*bend,0);
  j.Tail.scale.z=1+flex.impulse[3]*(thrust-.76*coil+.73*kick);
  j.TailTip.rotation.set(-.11*brake+.26*kick,.58*stroke*Math.sin(phase-.93),0);
  j.Caudal.rotation.y=.56*stroke*Math.sin(phase-1.84);
  const fan=.91-.46*thrust-.32*brake-.17*kick;
  j.UpperFluke.rotation.x=fan;
  j.LowerFluke.rotation.x=-fan;
  for(const side of sides){
    const s=side==='Left'?1:-1;
    j[side+'Tine'].position.x=s*width*(.245-.12*deploy);
    const fin=j[side+'Fin'], blade=j[side+'FinTip'];
    fin.rotation.set(.25*brake-.23*coil,s*(1.09-.92*brake+.16*thrust),s*(-.28-.62*coil+.34*brake)+.19*bend);
    blade.rotation.set(.09*bend,s*(.37-.64*brake+.41*kick),s*(.23*brake-.43*coil));
    blade.scale.x=1+flex.impulse[2]*(brake+.45*kick-.31*thrust);
  }
  const s=Math.sin(pitch);
  const high=Math.hypot(width*.5*Math.cos(pitch),length*.5*s)+.083*Math.abs(s);
  const y=width*.2+(high-width*.2)*deploy+.11*kick;
  j.Back.position.set(0,y,.27*s*deploy);
  j.Back.scale.set(.46+.54*deploy,1,.38+.62*deploy);
  j.BackPost.position.z=j.Back.position.z;
  j.BackPost.scale.y=Math.max(.01,(y-.17*width)/(.30*width));
}

/** Spin has first refusal over the whole swimmer. Only the level plate
 * owns the swept landing test, including the tick it first opens. */
export function fitLeaperBoxes(e:Enemy){
  if(e.state!=='leap')return;
  if(e.asleep){
    e.box.makeEmpty();
    e.mind.contactBox.makeEmpty();
    e.mind.targetBox.makeEmpty();
    return;
  }
  const p=e.group.position, j=e.visual.joints, axis=e.axis??'x';
  // Spreading fin tips extend the player's spin reach, never damage.
  const across=axis==='x'?'z':'x';
  const reach=.28*e.mind.blades*(1-ease((e.mind.pathPhase-.5)/.32));
  e.mind.targetBox.min[across]-=reach;
  e.mind.targetBox.max[across]+=reach;
  const back=j.Back.position;
  if(!e.stompKill){
    const a=e.mind.pitch, s=Math.sin(a-j.Head.rotation.x)*Math.cos(j.Head.rotation.y);
    const hinge=j.Head.position.z*Math.sin(a);
    const tip=hinge+(j.Bill.position.z+.206*length*j.Bill.scale.z)*s;
    const head=hinge+.062*length*s+.365*width;
    e.box.max.y=p.y+Math.max(.46*width,tip,head,back.y);
    e.mind.contactBox.max.y=e.box.max.y-.09;
    return;
  }
  const z=p[axis]+back.z*e.dir;
  const old=e.mind.previousBox;
  if(Math.abs(old.max[axis]-old.min[axis]-backLength)>EPS)old.makeEmpty();
  const target=e.mind.targetBox, margin=target.max[axis]-e.box.max[axis];
  e.box.min[axis]=z-backLength/2;
  e.box.max[axis]=z+backLength/2;
  e.box.max.y=p.y+back.y;
  // On the steepest dives the rear edge of the level pad extends beyond
  // the tilted body's projection. Preserve the usual spin margin there.
  target.min[axis]=Math.min(target.min[axis],e.box.min[axis]-margin);
  target.max[axis]=Math.max(target.max[axis],e.box.max[axis]+margin);
  e.mind.contactBox.max.y=e.box.max.y-.09;
}

/** The projected box includes two empty diagonal corners as the body
 * pitches. Keep the wide belt at the pectorals, clip the bill and tail
 * against the inclined body so a near miss above them stays a miss. */
export function touchesLeaper(e:Enemy,hurt:Box3){
  if(!hurt.intersectsBox(e.mind.contactBox))return false;
  const p=e.group.position, lo=hurt.min.y-p.y, hi=hurt.max.y-p.y;
  if(lo<width*.36&&hi>-width*.36)return true;
  const key=e.axis??'x', s=Math.sin(e.mind.pitch)*e.dir, c=Math.cos(e.mind.pitch);
  const front=hurt.max[key]-p[key], rear=hurt.min[key]-p[key];
  const a=front*s,b=rear*s;
  const side=width/2-.09;
  return lo*c-Math.max(a,b)<side&&hi*c-Math.min(a,b)>-side;
}
