import { Box3, Vector3 } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, light, metal, pad, shell, tool, type Joint, type Joints, type Part } from './proxy';
import { enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'playerPos'|'enemyTargetLive'|'enemyTargetGrounded'|'enemyTargetBoard'|
  'enemyBoardVelocity'|'walls'|'crates'|'projectilePathBlocked'>;
const {size:[width,height]}=ENEMY_ROSTER.antiAir;
const HIGH=3.1, TELL=19/60, STOP=.2, TURN=.57, REST=.85, EPS=1e-6;
export const SKY_SIGHT=6, SKY_BOARD_SIGHT=14;
export const perchLimit=(span:number)=>span*2>width+.1?span-width/2:0;
const from=new Vector3(),to=new Vector3(),next=new Vector3(),sweep=new Box3();
const high=(e:Enemy)=>e.baseY+(e.aloft?0:HIGH);
const heading=(e:Enemy)=>e.axis==='z'?(e.dir>0?0:Math.PI):e.dir*Math.PI/2;
const end=(e:Enemy,dir:number)=>dir>0?e.x1-width/2:e.x0+width/2;
const cutSpeed=(e:Enemy,length:number)=>Math.min(e.speed,length/(TELL+STOP));

// Account for the unfolded outriggers, including the half-turn on the
// opposite perch. Check moving cover again before each step of the cut.
function blocked(world:World,a:Vector3,b:Vector3){
  const r=1.1*width;
  sweep.min.set(Math.min(a.x,b.x)-r,a.y-.01,Math.min(a.z,b.z)-r);
  sweep.max.set(Math.max(a.x,b.x)+r,a.y+height+.01,Math.max(a.z,b.z)+r);
  for(const wall of world.walls)if(sweep.intersectsBox(wall))return true;
  for(const crate of world.crates)if(crate.alive&&!crate.pending&&sweep.intersectsBox(crate.box))return true;
  return false;
}

function acquire(e:Enemy,world:World,dt:number){
  const m=e.mind,p=e.group.position,player=world.playerPos,k=e.axis??'x',c=k==='x'?'z':'x';
  const altitude=player.y-p.y+HIGH,rise=player.y-m.velocity.y;
  const depth=player[c]-p[c], distance=Math.abs(depth);
  if(m.spent||m.cooldown||e.speed<=0||!perchLimit((e.x1-e.x0)/2)||world.enemyTargetLive===false||
      altitude<.62||altitude>4.7||player[k]<e.x0||player[k]>e.x1||distance>SKY_BOARD_SIGHT)return;
  // A rise through the low band, or an already airborne player entering
  // the lane. Standing on a crate and a first sample after a warp do neither.
  const v=world.enemyTargetBoard?world.enemyBoardVelocity:m.playerVelocity;
  const closing=-Math.sign(depth)*v[c];
  if(distance>1.6&&closing<1)return;
  if(!(rise>dt*1.6&&rise<dt*28)&&!(altitude>=1.65&&closing>1))return;
  // Six metres at charge is shorter than the harmless draw. Look out
  // to the time the cutter would reach mid-lane, only on a closing board.
  const length=Math.abs(end(e,e.dir)-p[k]),speed=cutSpeed(e,length);
  if(!speed)return;
  const sight=world.enemyTargetBoard?Math.max(SKY_SIGHT,closing*(TELL+length/speed)/2):SKY_SIGHT;
  if(distance>sight)return;
  m.cooldown=.1;
  from.copy(p).y+=.29;
  to.copy(player).y+=.68;
  if(world.projectilePathBlocked(from,to))return;
  next.copy(p)[k]=end(e,e.dir);
  if(blocked(world,p,next)||world.projectilePathBlocked(from,to.copy(next).setY(from.y)))return;
  m.origin.copy(p);
  m.target.copy(next);
  // A full running jump on the far side used to land before the cutter
  // arrived. Reach cruise earlier in the tell for that line. This choice
  // freezes with the route, so cutting back after lock is a real dodge.
  const far=Math.max(0,e.dir*(player[k]-(p[k]+next[k])/2));
  m.hoverFrom=Math.max(TELL/4,TELL-2*far/speed);
  m.spent=true;
  enter(e,'lock');
}

/** Both outer edges stay inside the authored range. Accelerate harmlessly
 * during the last part of the tell, cross at the authored speed, then
 * decelerate to rest. A longer custom tell holds the initial pose longer. */
function cross(e:Enemy,world:World){
  const m=e.mind,p=e.group.position,k=e.axis??'x',lock=e.state==='lock';
  const duration=Math.max(TELL,e.windup??0),length=Math.abs(m.target[k]-m.origin[k]);
  const speed=cutSpeed(e,length),ramp=m.hoverFrom;
  const draw=speed*(TELL-ramp/2),cut=(length-draw)/speed+STOP/2;
  const u=Math.min(1,e.stateT/duration);
  const t=Math.min(cut,e.stateT);
  const pull=Math.max(0,TELL-duration+Math.min(e.stateT,duration));
  const distance=lock?speed*(pull<ramp?pull*pull/(2*ramp):pull-ramp/2):
    draw+speed*(t-.5*Math.max(0,t-cut+STOP)**2/STOP);
  next.lerpVectors(m.origin,m.target,Math.min(1,distance/length));
  if(world.enemyTargetLive===false||blocked(world,p,next)){
    // Retain the exact joint phase on an interrupted stroke and unwind it
    // in place. A wall behind the actor cannot drag it back through cover.
    enter(e,'brake');
    return;
  }
  p.copy(next);
  m.pathPhase=lock?u:1+Math.min(1,e.stateT/.14);
  if(lock&&e.stateT>=duration-EPS)enter(e,'cut');
  else if(!lock&&e.stateT>=cut-EPS){
    p.copy(m.target);
    enter(e,'brake');
  }
}

export function stepAntiAir(e:Enemy,world:World,dt:number){
  const m=e.mind,p=e.group.position,k=e.axis??'x';
  if(m.firstPass){
    m.firstPass=false;
    m.velocity.y=world.playerPos.y;
    p.y=high(e);
    if(perchLimit((e.x1-e.x0)/2)){
      p[k]=end(e,-1);
      if(blocked(world,p,p)){
        p[k]=end(e,1);
        e.dir=-1;
      }
    }
    e.group.rotation.y=heading(e);
  }
  if(dt>0&&!e.asleep){
    e.stateT+=dt;
    // A custom flight height doesn't tell us where the ground is. The
    // controller knows when the player has landed, even on a raised deck.
    const grounded=world.enemyTargetGrounded??(world.playerPos.y-p.y+HIGH<.4);
    if(grounded)m.spent=false;
    if(e.state==='perch'){
      m.blades=Math.sin(e.stateT*3.7);
      if(!grounded)acquire(e,world,dt);
    }else if(e.state==='brake'){
      const reverse=Math.abs(p[k]-end(e,-e.dir))>.1;
      const turn=ease((e.stateT-.06)/(TURN-.06));
      e.group.rotation.y=heading(e)+(reverse?Math.PI*turn:0);
      if(e.stateT>=Math.max(TURN,e.recovery??REST)-EPS){
        if(reverse)e.dir*=-1;
        m.pathPhase=m.blades=0;
        enter(e,'perch');
      }
    }else cross(e,world);
    // EnemyMind.observe only tracks horizontal speed. Keep the previous
    // foot height locally so idle and already airborne starts remain safe.
    m.velocity.y=world.playerPos.y;
  }
  m.locked=e.state==='lock'||e.state==='cut';
  m.warning=m.locked?ease(m.pathPhase)*(1-ease(m.pathPhase-1)):0;
  e.touchHurt=e.state==='cut'&&!e.asleep&&world.enemyTargetLive!==false;
  e.spinKill=e.stompKill=true;
  e.meleeKill=e.slamKill=false;
}

const sides=['Left','Right'] as const;
const finEdges=[-.23,.25] as const;

/** The two folding linkages carry a pair of horizontal vanes. The third
 * hinge keeps their bright leading edges parallel as the span changes.
 * A bearing isolates the landing plate from the turning carriage. */
export function buildAntiAir(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const back=joint('Back',j.Root,0,h);
  part(back,'box',frame,[w,.105*h,w],[0,-.138*h,0]);
  part(back,'box',pad,[w,.086*h,w],[0,-.043*h,0]);
  part(back,'pin',metal,[.69*w,.18*h,.69*w],[0,-.24*h,0]);
  const keel=joint('Keel',j.Root);
  part(keel,'pin',frame,[.52*w,.26*h,.52*w],[0,.13*h,0]);
  part(keel,'pin',pad,[.49*w,.076*h,.49*w],[0,.038*h,0]);
  const carriage=joint('Carriage',j.Root,0,.45*h);
  const core=joint('Core',carriage);
  part(core,'round',shell,[.72*w,.68*h,.79*w]);
  const neck=joint('Neck',carriage,0,0,.235*w);
  part(neck,'pin',metal,[.29*w,.2*w,.31*h],[0,0,.085*w],Math.PI/2);
  const head=joint('Head',neck,0,0,.16*w);
  part(head,'round',frame,[.49*w,.48*h,.28*w]);
  part(head,'pin',tool,[.27*w,.055*w,.29*h],[0,0,.119*w],Math.PI/2);
  part(head,'pin',light,[.17*w,.03*w,.16*h],[0,0,.14*w],Math.PI/2);
  const piston=joint('Piston',carriage,0,0,-.23*w);
  part(piston,'pin',metal,[.26*w,.24*w,.37*h],[0,0,-.116*w],Math.PI/2);
  const stop=joint('Stop',piston,0,0,-.224*w);
  part(stop,'box',frame,[.48*w,.32*h,.09*w]);
  part(stop,'box',tool,[.35*w,.17*h,.035*w],[0,0,-.05*w]);
  for(const side of sides){
    const s=side==='Left'?1:-1;
    const arm=joint(side+'Strut',carriage,s*.27*w,0,.025*w);
    const elbow=joint(side+'Elbow',arm,s*.286*w);
    const wrist=joint(side+'Wrist',elbow,s*.238*w);
    const fin=joint(side+'Fin',wrist,s*.09*w);
    part(arm,'pin',frame,[.12*w,.41*h,.12*w]);
    for(const y of [-.113,.113])part(arm,'box',metal,[.284*w,.085*h,.082*w],[s*.142*w,y*h,0]);
    part(elbow,'pin',frame,[.116*w,.355*h,.116*w]);
    part(elbow,'box',tool,[.24*w,.13*h,.075*w],[s*.12*w,0,0]);
    part(wrist,'pin',metal,[.134*w,.22*h,.134*w]);
    part(wrist,'box',frame,[.22*w,.14*h,.12*w],[s*.067*w,0,0]);
    part(fin,'box',shell,[.23*w,.102*h,.4*w],[s*.028*w,0,0]);
    part(fin,'box',tool,[.235*w,.132*h,.09*w],[s*.028*w,0,.182*w]);
    part(fin,'box',frame,[.231*w,.119*h,.065*w],[s*.028*w,0,-.176*w]);
  }
}

export function poseAntiAir(j:Joints,f:EnemyAnimationFrame){
  const phase=f.flight??0,brake=f.state==='brake',t=f.stateTime;
  // Keep the held keys when cover interrupts either half of the release.
  const hold=brake?1-ease(t/.24):1;
  const wind=ease(phase),release=ease(phase-1);
  const draw=wind*(1-release)*hold,drive=release*hold;
  const idle=(1-wind)*hold*(f.blades??0);
  const flare=brake?Math.sin(Math.PI*ease(t/TURN)):0;
  const shock=brake?enemyElasticPulse(t,TURN):0;
  const tension=flex.impulse[0]*(drive-draw+shock)+flex.idle[0]*idle;
  j.Root.getWorldQuaternion(j.Back.quaternion).invert();
  j.Core.scale.set(1-.44*tension,1-.44*tension,1+tension);
  j.Carriage.rotation.set(-.08*draw+.047*drive,0,.12*flare);
  j.Neck.scale.z=1+flex.impulse[1]*(1.4*drive-draw+.85*shock);
  j.Head.rotation.x=.24*(1-wind*hold)+.04*idle-.11*flare;
  j.Piston.scale.z=1+flex.impulse[2]*(1.42*draw-.7*drive-.86*shock);
  j.Stop.rotation.z=-.32*flare;
  for(const side of sides){
    const s=side==='Left'?1:-1;
    const arm=j[side+'Strut'],elbow=j[side+'Elbow'],wrist=j[side+'Wrist'];
    const bend=1.13-.99*draw-.31*drive-(.73+.23*s)*flare+.06*idle;
    arm.rotation.y=s*bend;
    elbow.rotation.y=-s*1.91*bend;
    wrist.rotation.y=s*(.91*bend+.16*drive-.09*flare);
    arm.scale.x=1+flex.impulse[1]*(-.61*draw+.72*drive+.53*shock);
    elbow.scale.x=1+flex.impulse[2]*(.48*draw-.42*drive-.71*shock);
    j[side+'Fin'].rotation.set(.08*idle-.54*draw+.14*drive+.39*flare+.21*shock,0,-.12*flare);
  }
}

export function fitAntiAirBoxes(e:Enemy){
  const {targetBox,contactBox}=e.mind;
  // Only the central hull can hurt. A spin can clip the edge of either
  // outboard vane and a quick hop can reach the underside of the keel.
  const j=e.visual.joints;
  j.Root.updateWorldMatrix(true,true);
  for(const side of sides){
    const s=side==='Left'?1:-1;
    const fin=j[side+'Fin'].matrixWorld;
    for(const z of finEdges)targetBox.expandByPoint(next.set(s*.16*width,0,z*width).applyMatrix4(fin));
  }
  targetBox.min.y=e.box.min.y-.17;
  contactBox.min.y=e.box.min.y+.045;
}
