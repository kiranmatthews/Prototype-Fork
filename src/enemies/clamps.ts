import { frame, metal, shell, pad, hazard, tool, type Part, type Joint, type Joints } from './proxy';
import { Box3, Vector3 } from 'three';
import type { Enemy, Level } from '../level';
import type { EnemyAnimationFrame } from './types';
import { enemyFacing, type EnemyFacing } from './direction';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';

const REACH=2.6, WIDE=1.85, SHUT=.65, HALF=.4, HEIGHT=.45;
const TELL=.55, CLOSE=.45, HOLD=.6, RELEASE=.35;
const PIVOT=.48, TUCK=.24, BASE=.36, AXLE=.22, SLEEVE=.11;
const size=new Vector3(2*HALF,2*HALF,2*HALF), tip=new Vector3();
type World=Pick<Level,'walls'|'crates'|'playerPos'>;

function spread(state:string,t:number){
  const u=state==='close'?ease(t/CLOSE):state==='closed'?1:state==='reopen'?1-ease(t/RELEASE):0;
  return WIDE+(SHUT-WIDE)*u;
}

// Work in one half of the gate. Stop the whole shoe at a side wall.
// A cross wall can also intercept the low telescopic drive behind it.
function stop(box:Box3,p:Vector3,side:number,facing:EnemyFacing,limit:number){
  const {side:x,forward:z,sign}=facing;
  const start=sign>0?box.min[z]-p[z]:p[z]-box.max[z];
  const end=sign>0?box.max[z]-p[z]:p[z]-box.min[z];
  if(start>=REACH+HALF||end<=BASE||box.min.y>=p.y+HEIGHT+HALF||box.max.y<=p.y+HEIGHT-HALF)return limit;
  const inner=side>0?box.min[x]-p[x]:p[x]-box.max[x];
  const outer=side>0?box.max[x]-p[x]:p[x]-box.min[x];
  if(end>REACH-HALF&&outer>SHUT-HALF)limit=Math.min(limit,inner-HALF);
  if(start<REACH-HALF&&outer>TUCK-SLEEVE&&box.min.y<p.y+AXLE+SLEEVE&&box.max.y>p.y+AXLE-SLEEVE){
    const u=Math.min(1,(end-BASE)/(REACH-BASE));
    limit=Math.min(limit,PIVOT+(inner-SLEEVE-PIVOT)/u);
  }
  return limit;
}

function clearSpan(e:Enemy,world:World,jaw:number,want:number,last:number,dt:number){
  const p=e.group.position, facing=enemyFacing(e), side=jaw*facing.sideSign;
  let limit=WIDE;
  for(const wall of world.walls)if(wall.max.y>p.y+HEIGHT-HALF&&wall.min.y<p.y+HEIGHT+HALF)
    limit=stop(wall,p,side,facing,limit);
  for(const c of world.crates)if(c.alive&&!c.pending)limit=stop(c.box,p,side,facing,limit);
  // Don't mount a jaw that cannot leave the centre open. Losing cover
  // must never pop an armed shoe back onto a passing player.
  if(limit<=2*HALF)return 0;
  if(!e.mind.firstPass){
    if(!last){
      if(!dt||e.state!=='open'||world.playerPos.distanceToSquared(p)<(REACH+WIDE)**2)return 0;
    }else limit=Math.min(limit,last+dt*1.5*(WIDE-SHUT)/RELEASE);
  }
  return Math.min(want,limit);
}

export function stepClamps(e:Enemy,world:World,dt:number){
  const m=e.mind;
  e.group.rotation.y=enemyFacing(e).yaw;
  const open=Math.max(.8,(e.cycle??3.2)-TELL-CLOSE-HOLD-RELEASE);
  e.stateT+=dt;
  // Only the resting beat is adjustable. Even short cycles retain the
  // entire tell, the two travel times and the closed hold.
  const duration=e.state==='open'?open:e.state==='brace'?TELL:e.state==='close'?CLOSE:
    e.state==='closed'?HOLD:RELEASE;
  if(e.stateT>=duration-1e-6){
    e.stateT=Math.max(0,e.stateT-duration);
    e.state=e.state==='open'?'brace':e.state==='brace'?'close':e.state==='close'?'closed':
      e.state==='closed'?'reopen':'open';
  }
  m.warning=e.state==='brace'?ease(e.stateT/TELL):0;
  m.radius=0;
  const want=spread(e.state,e.stateT);
  // The two distances feed the right and left arm of the very same pose.
  m.blades=clearSpan(e,world,-1,want,m.blades,dt);
  m.pathPhase=clearSpan(e,world,1,want,m.pathPhase,dt);
  m.firstPass=false;
}

/** Only the two bright working ends hurt. Never sweep out a rectangle
 * between them or promote a drive to a target for spin or slide. */
export function fitClampBoxes(e:Enemy){
  if(!e.alive||e.asleep)return;
  if(e.mind.blades&&e.visual.getAttackPosition(tip,'Right'))
    (e.attackBox??=new Box3()).setFromCenterAndSize(tip,size);
  if(e.mind.pathPhase&&e.visual.getAttackPosition(tip,'Left'))
    e.mind.otherHand.setFromCenterAndSize(tip,size);
}
const arms=[
  {sign:-1,shoulder:'RightShoulder',wrist:'RightWrist',hand:'RightHand',mark:'RightMark'},
  {sign:1,shoulder:'LeftShoulder',wrist:'LeftWrist',hand:'LeftHand',mark:'LeftMark'},
];

/** Two nested rigid cylinders per drive. Only the shoulder changes
 * bearing. The wrist counter-rotates to keep the impact faces parallel. */
export function buildClamps(j:Joints,part:Part,w:number,h:number,joint:Joint){
  part(j.Root,'box',frame,[.98*w,.24*h,.98*w],[0,.12*h,0]);
  part(j.Root,'box',metal,[w,.065*h,w],[0,.04*h,0]);
  const piston=joint('Shaft',j.Root,0,.21*h);
  part(piston,'pin',shell,[.69*w,.58*h,.69*w],[0,.29*h,0]);
  part(piston,'pin',frame,[.74*w,.19*h,.74*w],[0,.31*h,0]);
  part(piston,'pin',tool,[.75*w,.064*h,.75*w],[0,.31*h,0]);
  const cap=joint('Cap',j.Root,0,h);
  part(cap,'pin',metal,[.52*w,.45*h,.52*w],[0,-.34*h,0]);
  part(cap,'box',frame,[w,.18*h,w],[0,-.14*h,0]);
  part(cap,'box',pad,[.96*w,.056*h,.96*w],[0,-.032*h,0]);
  part(cap,'pin',frame,[.63*w,.035*h,.63*w],[0,-.019*h,0]);
  part(cap,'pin',pad,[.38*w,.035*h,.38*w],[0,-.0175*h,0]);
  for(const {sign,shoulder,wrist,hand,mark} of arms){
    const a=joint(shoulder,j.Root,sign*PIVOT,AXLE,BASE);
    a.rotation.y=sign*Math.atan2(WIDE-PIVOT,REACH-BASE);
    part(a,'pin',metal,[2*SLEEVE,1.48,2*SLEEVE],[0,0,.74],Math.PI/2);
    part(a,'pin',frame,[.24,.14,.24],[0,0,1.41],Math.PI/2);
    const b=joint(wrist,a,0,0,Math.hypot(WIDE-PIVOT,REACH-BASE));
    part(b,'pin',metal,[.12,1.48,.12],[0,0,-.74],Math.PI/2);
    const end=joint(hand,b,0,HEIGHT-AXLE);
    end.rotation.y=-a.rotation.y;
    part(end,'box',hazard,[2*HALF,2*HALF-.02,2*HALF-.02],[0,-.01,-.01]);
    // The front and top carry matching inward arrows, readable from
    // the run-up as well as during a high jump over the gap.
    part(end,'box',frame,[.61,.54,.014],[0,0,HALF-.016]);
    part(end,'box',frame,[.61,.014,.54],[0,HALF-.016,0]);
    const slide=joint(mark,end,sign*.11);
    for(const face of ['Top','Front']){
      const top=face==='Top';
      const outer=HALF-.017;
      const arrow=joint(mark+face,slide,0,top?outer:0,top?0:outer);
      arrow.rotation.set(top?-Math.PI/2:0,sign*Math.PI/2,0);
      for(const side of [-1,1])part(arrow,'box',tool,[.034,.3,.082],[0,side*.10,0],side*.65);
    }
  }
}

export function poseClamps(j:Joints,f:EnemyAnimationFrame){
  const t=f.stateTime, state=f.state, gone=state==='removed'||state==='stomped';
  const load=state==='brace'?ease(t/TELL):state==='close'?1-ease(t/.24):0;
  const kick=state==='closed'?enemyElasticPulse(t,.34):state==='open'?enemyElasticPulse(t,.28)*.5:0;
  const compression=flex.impulse[0]*(kick-load);
  j.Shaft.scale.set(1-.45*compression,1+compression,1-.45*compression);
  const arrow=state==='closed'||state==='close'?1:state==='reopen'?1-ease(t/RELEASE):load;
  const pivot=PIVOT+(TUCK-PIVOT)*load;
  for(const {sign,shoulder,wrist,hand,mark} of arms){
    const span=(sign<0?f.blades:f.flight)??spread(state,t);
    const a=j[shoulder], b=j[wrist], end=j[hand];
    a.position.x=sign*pivot;
    // Stow the entire linkage inside the boot when blocked or flung.
    a.scale.setScalar(gone||!span ? .001 : 1);
    a.rotation.y=sign*Math.atan2(span-pivot,REACH-BASE);
    b.position.z=Math.hypot(span-pivot,REACH-BASE);
    end.rotation.y=-a.rotation.y;
    j[mark].position.x=sign*.11*(1-2*arrow);
  }
}
