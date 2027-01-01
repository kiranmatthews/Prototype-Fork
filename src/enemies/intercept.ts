import { frame, pad, tool, type Joints, type Part, type Joint, type Solve } from './proxy';
import { Vector3, type Box3, type Group } from 'three';
import type { Enemy, Level } from '../level';
import { TUNING } from '../tuning';
import { ENEMY_ROSTER } from './catalog';
import { enemyFacing, shortestTurn } from './direction';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { BEATS, enter, sees } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'playerPos'|'nearbyFloorY'|'projectilePathBlocked'|'walls'|'crates'>;
const {size:[w,h]}=ENEMY_ROSTER.intercept;
export const CUT_SIGHT=12.2, CUT_MARGIN=1.3;
const STEP=.2, LOAD=.3, CUT=.4, PLANT=.65, REST=.85, EPS=1e-6;
const EDGE=w/2, SHOE=.34, CROSS=.31, SAMPLE=.24;
// The bent elbows need a little more clearance than the live crossbar.
const CLEARANCE=.69*w;
const clamp=(n:number,max:number)=>Math.max(-max,Math.min(max,n));

/** Accelerate and brake for a fifth of the stroke each. Both the ankle
 * solver and the actor sample this curve, even on a shortened cut. */
function travel(t:number,cut:boolean){
  if(!cut)return ease(t/STEP);
  const u=Math.min(1,t/CUT);
  return u<.2?u*u/.32:u>.8?1-(1-u)**2/.32:(u-.1)/.8;
}

function limit(e:Enemy,b:Box3,length:number){
  const p=e.group.position,k=e.axis??'x',c=k==='x'?'z':'x';
  if(b.max[c]<p[c]-CLEARANCE||b.min[c]>p[c]+CLEARANCE||b.max.y<=p.y+.02||b.min.y>=p.y+h)return length;
  if(e.dir>0?b.max[k]<p[k]:b.min[k]>p[k])return length;
  const d=e.dir>0?b.min[k]-p[k]:p[k]-b.max[k];
  return Math.min(length,Math.max(0,d-CLEARANCE));
}
function clearLength(e:Enemy,world:World,length:number){
  for(const b of world.walls)length=limit(e,b,length);
  for(const c of world.crates)if(c.alive&&!c.pending)length=limit(e,c.box,length);
  return length;
}

/** Survey only a new footstep. Include the outside sole before promising
 * the stop. The two sides of the stance must stay on the same deck. */
function supported(e:Enemy,world:World,length:number){
  if(e.aloft||length<EPS)return length;
  const p=e.group.position,alongZ=e.axis==='z';
  let last=p.y,d=0;
  while(d<length+EDGE-EPS){
    const next=Math.min(d+SAMPLE,length+EDGE);
    const x=p.x+(alongZ?0:e.dir*next),z=p.z+(alongZ?e.dir*next:0);
    const centre=world.nearbyFloorY(x,z,last);
    if(centre===null||Math.abs(centre-last)>.1)return Math.max(0,d-EDGE);
    const a=world.nearbyFloorY(x-(alongZ?CROSS:0),z-(alongZ?0:CROSS),centre);
    const b=world.nearbyFloorY(x+(alongZ?CROSS:0),z+(alongZ?0:CROSS),centre);
    if(a===null||b===null||Math.abs(a-centre)>.08||Math.abs(b-centre)>.08)return Math.max(0,d-EDGE);
    last=centre;
    d=next;
  }
  return length;
}

function plan(e:Enemy,world:World,destination:number,state:'mirror'|'load'|'return'){
  const m=e.mind,k=e.axis??'x',p=e.group.position;
  const reach=state==='load'?Math.min(1.6,e.speed*.32):Math.min(.64,e.speed*.12);
  const dx=Math.max(e.x0,Math.min(e.x1,destination))-p[k];
  e.dir=Math.sign(dx)||1;
  const length=supported(e,world,clearLength(e,world,Math.min(Math.max(0,reach),Math.abs(dx))));
  m.origin.copy(p);
  m.target.copy(p)[k]+=length*e.dir;
  if(!e.aloft&&length>EPS){
    const y=world.nearbyFloorY(m.target.x,m.target.z,p.y);
    if(y===null||Math.abs(y-p.y)>.35*length)m.target.copy(p);
    else m.target.y=y;
  }
  // The foot solver and deck slope use local X, even when facing backwards.
  m.pathPhase=(m.target[k]-p[k])*enemyFacing(e).sideSign;
  if(Math.abs(m.pathPhase)>EPS)m.pitch=(m.target.y-p.y)/m.pathPhase;
  enter(e,state);
}

function readLane(e:Enemy,world:World,depth:number){
  const {side:k,forward,sign}=enemyFacing(e);
  const m=e.mind,player=world.playerPos,home=e.homePosition!;
  const visible=depth>1.15&&depth<=CUT_SIGHT&&player[k]>e.x0-CUT_MARGIN&&player[k]<e.x1+CUT_MARGIN&&sees(e,world,15);
  if(!visible){
    if(e.state==='mirror')plan(e,world,home[k],'return');
    else m.cooldown=.1;
    return;
  }
  if(e.state==='watch')m.playerVelocity.setScalar(0);
  const closing=-sign*m.playerVelocity[forward],previous=-sign*m.velocity[forward];
  m.velocity.copy(m.playerVelocity);
  // From a standing start the smoothed pace lags the runner. Two closing
  // steps let us anticipate one more step of acceleration before the
  // next lane read, without extending the lateral lead or chasing a board.
  const approach=previous>0&&closing>previous&&closing<TUNING.walkSpeed
    ?Math.min(TUNING.walkSpeed,closing+(closing-previous)):closing;
  const horizon=Math.max(LOAD,e.windup??0)+CUT;
  if(e.state==='mirror'&&closing>-.35&&depth<=Math.max(3.6,approach*(horizon+.18))){
    // One prediction from the last observed velocity. Even a reversal
    // during the loading pose cannot steer the stop.
    const lead=clamp(m.playerVelocity[k]*.36,1.15);
    plan(e,world,player[k]+lead,'load');
    m.firstPass=m.spent=false;
  }else{
    // Shade the centre by half a step. A straight approach still gets
    // a visible push-off and both sides have room for the last correction.
    const lane=player[k]-home[k];
    plan(e,world,home[k]+.79*lane+sign*.54*(1-ease(Math.abs(lane)/1.2)),'mirror');
  }
}

export function stepIntercept(e:Enemy,world:World,dt:number){
  const {side:k,forward,sign,sideSign,yaw}=enemyFacing(e);
  const m=e.mind,p=e.group.position;
  const depth=sign*(world.playerPos[forward]-p[forward]),wind=Math.max(LOAD,e.windup??0);
  e.group.rotation.y=yaw;
  if(!dt&&!m.seen&&!e.aloft){
    const x=k==='x'?sideSign*SHOE:0,z=k==='z'?sideSign*SHOE:0;
    const a=world.nearbyFloorY(p.x+x,p.z+z,p.y),b=world.nearbyFloorY(p.x-x,p.z-z,p.y);
    if(a!==null&&b!==null)m.pitch=clamp((a-b)/(2*SHOE),.35);
  }
  if(dt>0){
    e.stateT+=dt;
    if(e.state==='watch'){
      if(depth>4.2)m.firstPass=true;
      if(!m.cooldown&&m.firstPass)readLane(e,world,depth);
    }else if(e.state==='plant'){
      if(e.stateT>=PLANT-EPS)enter(e,'recover');
    }else if(e.state==='recover'){
      if(e.stateT>=Math.max(.55,e.recovery??REST)-EPS)plan(e,world,e.homePosition![k],'return');
    }else{
      const cut=e.state==='cut',load=e.state==='load',home=e.homePosition![k];
      const left=Math.abs(m.target[k]-p[k]);
      // New cover cancels this attempt. Never move or prolong a published
      // mark, and never snap through a temporary obstruction on the way home.
      if(left>EPS&&(clearLength(e,world,left)<left-EPS||
          load&&e.stateT>=wind-EPS&&supported(e,world,left)<left-EPS)){
        enter(e,'recover');
      }else if(load){
        if(depth<1.1)m.spent=true;
        if(e.stateT>=wind-EPS)enter(e,'cut');
      }else{
        p.lerpVectors(m.origin,m.target,travel(e.stateT,cut));
        e.baseY=p.y;
        if(e.stateT>=(cut?CUT:STEP)-EPS){
          if(cut)enter(e,'plant');
          else if(e.state==='mirror')readLane(e,world,depth);
          else if(Math.abs(p[k]-home)<EPS){
            m.cooldown=.3;
            enter(e,'watch');
          }else plan(e,world,home,'return');
        }
      }
    }
  }
  const active=e.state==='cut'||e.state==='plant';
  // One pass only. Crossing behind or reaching the bar behind fresh cover
  // cannot turn into a delayed hit if the player reverses or the box breaks.
  if(dt>0&&active&&!m.spent&&(depth<0||depth<1.5&&Math.abs(world.playerPos[k]-p[k])<1.5&&
      !sees(e,world,3,4,.65)))m.spent=true;
  m.locked=active||e.state==='load';
  m.warning=e.state==='load'?ease(e.stateT/wind):0;
  e.touchHurt=active&&!m.spent;
  e.spinKill=e.slamKill=false;
  e.spinRecoil=e.stompKill=e.meleeKill=true;
}

const sides=['Left','Right'] as const;

/** Both wrists close on the same padded crossbar. The catch on its front
 * slides toward the chosen stop, then the bar levels and braces. */
export function buildIntercept(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const crown=joint('Crown',j.Root,0,h);
  part(crown,'pin',pad,[w*.6,h*.054,w*.54],[0,-h*.027,0]);
  const bar=joint('Brace',j.Chest,0,-.16*h,.33*w);
  part(bar,'box',frame,[w,.15*h,w*.14],[0,0,0]);
  const catchPlate=joint('Catch',bar,0,0,.078*w);
  part(catchPlate,'box',tool,[.21*w,.137*h,.026*w],[0,0,0]);
  for(const side of sides){
    const sign=side==='Left'?1:-1;
    const grip=joint(side+'Grip',bar,sign*w*.28,0,-w*.108);
    part(grip,'pin',frame,[.08*w,.15*h,.08*w],[0,0,0]);
    part(bar,'box',tool,[.05*w,.156*h,.15*w],[sign*.45*w,0,0]);
    part(j[side+'Ankle'],'box',pad,[w*.26,h*.085,w*.27],[0,.015*h,0]);
  }
}

export function createIntercept(group:Group,j:Joints,planted:Record<string,boolean>,solve:Solve){
  const leg=-j.LeftKnee.position.y,arm=-j.LeftElbow.position.y,goal=new Vector3();
  const feet=sides.map(side=>({side,sign:side==='Left'?1:-1,at:new Vector3(),from:new Vector3(),lift:0}));
  const held={pace:0,wind:0,brace:0,drive:0};
  let previous='',look=0,interrupted=false,first=0;
  function reset(){
    previous='';look=0;interrupted=false;
    for(const foot of feet)foot.at.set(foot.sign*SHOE,h*.06,0);
  }
  function update(dt:number,f:EnemyAnimationFrame){
    const {state,stateTime:t}=f,cut=state==='cut',load=state==='load',plant=state==='plant';
    const shuffle=state==='mirror'||state==='return',recover=state==='recover';
    if(previous!==state){
      interrupted=recover&&previous!==''&&previous!=='plant';
      if(interrupted){
        first=feet[1].lift>feet[0].lift?-1:1;
        for(const foot of feet)foot.from.copy(foot.at);
      }
      previous=state;
    }
    const distance=f.flight??0,slope=f.aimPitch??0,progress=travel(t,cut);
    const steps=Math.abs(distance)>.78?2:1,stride=distance/steps;
    const phase=(steps*progress)%1,side=clamp(distance/.56,1);
    // Unexpected cover freezes the root immediately. Let the held body
    // pose unwind while the separated boots settle one after the other.
    if(!interrupted){
      held.pace=shuffle?Math.sin(Math.PI*progress)*Math.min(1,Math.abs(distance)/.4):0;
      held.wind=load?ease(t/Math.max(LOAD,f.windup??0)):cut?1-ease(t/.17):0;
      held.brace=cut?ease(t/.13):plant?1:recover?1-ease(t/.28):0;
      held.drive=cut?Math.sin(Math.PI*progress):0;
    }
    const hold=interrupted?1-ease(t/.26):1;
    const pace=hold*held.pace,wind=hold*held.wind,brace=hold*held.brace,drive=hold*held.drive;
    const impact=plant?enemyElasticPulse(t,.4):0;
    const parry=enemyElasticPulse(BEATS.parry-(f.guardRecoil??0),BEATS.parry);
    const idle=Math.sin(f.time*3.5)*(1-wind)*(1-brace)*(1-pace);
    const lean=side*(.47*pace-wind+1.2*drive-.43*impact);
    const recoil=flex.impulse[3]*(.46*impact+.28*parry);
    const hipX=.064*lean;
    let hipY=h*(.466+.006*idle-.046*pace-.072*wind-.061*brace+recoil);

    // The outside foot goes first, the inside foot closes the distance.
    // Subtracting the root's exact progress holds the other foot in world
    // space through every change of speed. Never straighten the supporting
    // knee to make up a shortfall in reach: lower the hips instead.
    for(const foot of feet){
      const {sign,at,from}=foot;
      const swing=ease(2*phase-(stride*sign>0?0:1));
      const shift=(cut||shuffle)?stride*(swing-phase):0;
      at.set(sign*SHOE+shift,h*.06,0);
      at.y+=slope*at.x;
      foot.lift=0;
      if(interrupted&&from.distanceToSquared(at)>EPS){
        const settle=ease((t-(sign===first?0:.14))/.14);
        at.lerpVectors(from,at,settle);
        at.y+=.07*Math.sin(Math.PI*settle);
        foot.lift=at.y-(h*.06+slope*at.x);
      }else if(cut||shuffle){
        foot.lift=(cut?.176:.103)*Math.min(1,Math.abs(stride)/.32)*Math.sin(Math.PI*swing)**2;
        at.y+=foot.lift;
      }
      const dx=at.x-hipX-j[foot.side+'Hip'].position.x;
      hipY=Math.min(hipY,at.y+Math.sqrt(Math.max(0,(leg*1.97)**2-dx*dx)));
    }
    j.Pelvis.position.set(hipX,hipY,0);
    for(const foot of feet){
      const {side,at,lift}=foot,ankle=j[side+'Ankle'];
      solve(j[side+'Hip'],j[side+'Knee'],ankle,goal.copy(at).sub(j.Pelvis.position),leg,1);
      planted[ankle.name]=lift<EPS;
      j[side+'Toe'].rotation.x=-1.15*lift;
    }

    const stretch=flex.idle[0]*idle-flex.walk[0]*pace+
      flex.impulse[0]*(.8*impact-.81*wind+.47*drive+.49*parry-.22*brace);
    j.Spine.scale.set(1-.44*stretch,1+stretch,1-.44*stretch);
    const pitch=.055+.17*wind+.09*pace+.12*brace+.25*parry;
    j.Spine.rotation.set(pitch,.12*lean,-.19*lean);
    j.Chest.rotation.set(0,-.18*lean,0);
    const aim=state==='mirror'?clamp(shortestTurn(f.lookYaw??0),.7):side*(.55*wind+.32*drive);
    look+=(aim-look)*(1-Math.exp(-20*dt));
    j.Neck.rotation.set(-.85*pitch,look,.12*lean);
    j.Head.rotation.x=.035*idle-.06*impact;

    const bar=j.Brace;
    bar.position.set(0,h*(-.114+.054*wind+.113*brace+.023*pace),w*(.36+.068*brace+.1*parry));
    bar.rotation.set(0,-.08*lean,.43*side*wind+.12*side*pace+.045*idle);
    j.Catch.position.x=w*.24*side*(wind+.48*drive);
    j.Catch.scale.x=1+2.74*brace;
    for(const {side,sign} of feet){
      const wrist=j[side+'Wrist'];
      goal.copy(j[side+'Grip'].position);
      goal.y-=j[side+'Hand'].position.y;
      goal.applyQuaternion(bar.quaternion).add(bar.position);
      solve(j[side+'Shoulder'],j[side+'Elbow'],wrist,goal,arm,sign,true);
      wrist.quaternion.multiply(bar.quaternion);
    }
    j.Head.getWorldPosition(goal);
    j.Crown.position.copy(group.worldToLocal(goal));
    j.Crown.position.y+=.134*h;
  }
  return {reset,update};
}

const front=new Vector3();
export function fitInterceptBox(e:Enemy){
  const {side:k,forward:c,sign}=enemyFacing(e);
  const {Brace,Crown}=e.visual.joints,p=e.group.position;
  Brace.getWorldPosition(front);
  e.box.min[k]=front[k]-EDGE;
  e.box.max[k]=front[k]+EDGE;
  e.box.max[c]=sign>0?front[c]+w*.09:p[c]+.31*w;
  e.box.min[c]=sign>0?p[c]-.31*w:front[c]-w*.09;
  e.box.max.y=p.y+Crown.position.y;
}
