import { frame, pad, type Part, type Joint, type Joints, type Solve } from './proxy';
import { Vector3, type Box3, type Group } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { enter, sees } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'playerPos'|'nearbyFloorY'|'projectilePathBlocked'|'walls'|'crates'>;
const {size:[w,h]}=ENEMY_ROSTER.runner;
export const RUNNER_SIGHT=8.7;
const NOTICE=.5, TURN=.35, REST=1.25, MAX_RUN=9, CELL=.25, SOLE=.34, EDGE=.6, EPS=1e-6;
export const fleeBudget=(speed:number)=>Math.min(MAX_RUN,1.55*speed);

// A reset replaces EnemyMind and therefore drops the sampled strip too.
// Sample just beyond braking distance. Never raycast the entire lane at once.
class Strip {
  readonly floor=new Float64Array(Math.ceil((MAX_RUN+EDGE)/CELL)+1);
  count=0;
  yaw=0;
  turn=0;
  reach=0;
}
const strips=new WeakMap<Enemy['mind'],Strip>();

function plan(e:Enemy,end:number){
  const m=e.mind,p=e.group.position,k=e.axis??'x';
  let strip=strips.get(m);
  if(!strip)strips.set(m,strip=new Strip());
  m.origin.copy(p);
  m.target.copy(p)[k]=end;
  m.velocity.setScalar(0);
  m.pathPhase=0;
  strip.yaw=e.group.rotation.y;
  const yaw=k==='x'?e.dir*Math.PI/2:e.dir===1?0:Math.PI;
  strip.turn=Math.cos(yaw-strip.yaw)<0?Math.PI*e.dir:0;
  strip.reach=Math.abs(end-p[k]);
  strip.floor[0]=e.baseY;
  strip.count=0;
}

function survey(e:Enemy,world:World,strip:Strip,ahead:number){
  if(e.aloft)return;
  const {origin}=e.mind, alongZ=e.axis==='z';
  while(strip.count*CELL+EPS<Math.min(strip.reach,ahead)+EDGE){
    const d=(strip.count+1)*CELL, last=strip.floor[strip.count];
    const x=origin.x+(alongZ?0:d*e.dir), z=origin.z+(alongZ?d*e.dir:0);
    const y=world.nearbyFloorY(x,z,last);
    let safe=y!==null&&Math.abs(y-last)<=.12;
    for(let sign=-1;safe&&sign<=1;sign+=2){
      const side=world.nearbyFloorY(x+(alongZ?sign*SOLE:0),z+(alongZ?0:sign*SOLE),y!);
      safe=side!==null&&Math.abs(side-y!)<=.10;
    }
    if(!safe){
      strip.reach=Math.max(0,strip.count*CELL-EDGE);
      break;
    }
    strip.floor[++strip.count]=y!;
  }
}

/** Live crates can arrive after the glance. Sweep the width including the
 * outer shoulder even if a thin post would miss both the centre and the toe. */
function clearance(e:Enemy,box:Box3,available:number){
  const p=e.group.position,k=e.axis??'x',side=k==='x'?'z':'x';
  if(box.min[side]>p[side]+w/2||box.max[side]<p[side]-w/2||
      box.max.y<=p.y+.02||box.min.y>=p.y+h)return available;
  if(e.dir>0?box.max[k]<p[k]:box.min[k]>p[k])return available;
  const d=e.dir>0?box.min[k]-p[k]:p[k]-box.max[k];
  return Math.min(available,Math.max(0,d-EDGE));
}

function travel(e:Enemy,world:World,dt:number,strip:Strip){
  const p=e.group.position,m=e.mind,k=e.axis??'x',back=e.state==='return';
  const peak=back?Math.min(3,e.speed):e.speed;
  const d=Math.abs(p[k]-m.origin[k]);
  const brake=peak/.34;
  survey(e,world,strip,d+peak*(.17+dt));
  let left=strip.reach-d;
  for(const wall of world.walls)left=clearance(e,wall,left);
  for(const c of world.crates)if(c.alive&&!c.pending)left=clearance(e,c.box,left);
  // Commit the shorter route once a stop is visible. On the return, wait
  // out a temporary obstruction instead of ever snapping back to the post.
  if(!back){
    strip.reach=d+left;
    m.target[k]=m.origin[k]+e.dir*strip.reach;
  }
  const fatigue=back?0:.26*ease((d/Math.max(EPS,strip.reach)-.48)/.45);
  const cruise=Math.min(peak*(1-fatigue),Math.abs(m.velocity[k])+peak*dt/.24);
  const limit=Math.sqrt(2*brake*Math.max(0,left));
  if(!back&&e.state!=='brake'&&limit<=cruise)enter(e,'brake');
  const speed=Math.min(cruise,limit), step=Math.min(left,speed*dt);
  m.velocity[k]=speed*e.dir;
  if(step>0){
    p[k]+=step*e.dir;
    if(!e.aloft){
      const at=(d+step)/CELL,i=Math.floor(at);
      p.y=e.baseY=strip.floor[i]+(strip.floor[i+1]-strip.floor[i])*(at-i);
    }
  }
  m.pathPhase=(d+step)/Math.max(EPS,strip.reach);
  if(left-step>EPS)return;
  m.velocity.setScalar(0);
  if(!back)enter(e,'tired');
  else if(Math.abs(p[k]-m.target[k])<EPS){
    enter(e,'watch');
    m.cooldown=.75;
    m.firstPass=false;
    m.pathPhase=0;
  }else if(!m.cooldown){
    plan(e,m.target[k]);
    m.cooldown=.35;
  }
}

export function stepRunner(e:Enemy,world:World,dt:number){
  e.touchHurt=e.spinRecoil=false;
  e.spinKill=e.stompKill=e.meleeKill=e.slamKill=true;
  if(dt<=0)return;
  const p=e.group.position,k=e.axis??'x',m=e.mind,player=world.playerPos;
  const notice=Math.max(NOTICE,e.windup??0);
  e.stateT+=dt;
  if(e.state==='watch'){
    const dx=p.x-player.x,dz=p.z-player.z,range=Math.hypot(dx,dz);
    if(range>4)m.firstPass=true;
    const closing=dx*m.playerVelocity.x+dz*m.playerVelocity.z;
    if(!m.cooldown&&e.speed>0&&e.x1>e.x0&&(closing>.45*range||m.firstPass&&range<=3)&&sees(e,world,RUNNER_SIGHT)){
      // The glance gives away the choice. Crossing behind cannot flip it.
      e.dir=Math.sign(p[k]-player[k])||Math.sign(m.playerVelocity[k])||e.dir;
      const budget=fleeBudget(e.speed);
      plan(e,e.dir>0?Math.min(e.x1,p[k]+budget):Math.max(e.x0,p[k]-budget));
      enter(e,'glance');
    }
  }else if(e.state==='tired'){
    if(e.stateT>=Math.max(1,e.recovery??REST)-EPS){
      e.dir*=-1;
      plan(e,e.homePosition![k]);
      enter(e,'return');
    }
  }else{
    const strip=strips.get(m)!;
    const glance=e.state==='glance',delay=glance?notice:TURN;
    if(glance||e.state==='return'&&e.stateT<=TURN+EPS){
      m.pathPhase=strip.turn/Math.PI*ease((e.stateT-delay+TURN)/TURN);
      e.group.rotation.y=strip.yaw+Math.PI*m.pathPhase;
      const lead=(glance?e.speed:Math.min(3,e.speed))*.2;
      survey(e,world,strip,Math.min(lead,(strip.count+1)*CELL-EDGE));
      if(glance&&e.stateT>=delay-EPS){
        m.pathPhase=0;
        enter(e,'sprint');
      }
    }else travel(e,world,dt,strip);
  }
  m.locked=e.state==='glance'||e.state==='sprint'||e.state==='brake';
}
const sides=['Left','Right'] as const;
const bars=['ReserveTop','ReserveMiddle','ReserveBottom'] as const;

/** The runner shows its back to the player. Three sliding bars on the pack
 * drain from the top down and refill with the recovery breaths. */
export function buildRunner(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const cap=joint('Crown',j.Root,0,h);
  part(cap,'pin',pad,[.48*w,.058*h,.48*w],[0,-.029*h,0]);
  const pack=joint('Reserve',j.Chest,0,0,-.24*w);
  part(pack,'box',frame,[.44*w,.29*h,.14*w],[0,0,0]);
  for(let i=0;i<3;i++){
    const bar=joint(bars[i],pack,0,(1-i)*.085*h,-.075*w);
    part(bar,'box',pad,[.365*w,.055*h,.03*w],[0,0,0]);
  }
  for(const side of sides){
    part(j[side+'Ankle'],'box',pad,[.24*w,.05*h,.12*w],[0,0,-.13*w]);
  }
}

// Four alternating steps through a half turn. An ankle travels on an arc
// while airborne, then holds that world bearing during the other step.
function pivot(phase:number,left:boolean,goal:Vector3){
  const t=4*Math.abs(phase), swing=left?(t<2?0:2):(t<3?1:3);
  const a=swing<2?0:swing-.5,b=swing>=2?4:swing+1.5;
  const u=ease(t-swing),angle=(a+(b-a)*u-t)*Math.sign(phase)*Math.PI/4;
  goal.z=-goal.x*Math.sin(angle);
  goal.x*=Math.cos(angle);
  return Math.sin(Math.PI*u);
}

export function createRunner(group:Group,j:Joints,planted:Record<string,boolean>,solve:Solve){
  const goal=new Vector3(),leg=-j.LeftKnee.position.y;
  let phase=0,pace=0,stopped=0,stride=0,stance=0,check=0,clock=0;
  function reset(){phase=pace=stopped=stride=stance=check=clock=0;}

  function update(dt:number,f:EnemyAnimationFrame){
    const t=f.stateTime,glance=f.state==='glance',sprint=f.state==='sprint';
    const brake=f.state==='brake',tired=f.state==='tired',back=f.state==='return';
    const turning=glance||back&&t<=TURN+EPS;
    const turn=turning?f.flight??0:0;
    const rest=Math.max(1,f.recovery??REST);
    const notice=Math.max(NOTICE,f.windup??0);
    clock+=dt;
    if(dt>0&&f.speed>EPS){
      if(!stride){
        stride=back?1.28:2.12;
        stance=back?.41:.24;
      }
      phase=(phase+dt*f.speed/stride)%1;
      pace=ease(f.speed/(back?3:4));
      stopped=0;
    }else if(dt>0&&stride>0){
      stopped+=dt;
      if(stopped>=.26-EPS)phase=pace=stride=0;
    }
    const run=pace*(1-ease(stopped/.22));
    const wave=Math.sin(phase*2*Math.PI),beat=-Math.cos(phase*4*Math.PI);
    const idle=Math.sin(clock*3.8);
    const load=glance?ease((t-notice+.32)/.22):sprint?1-ease(t/.16):0;
    const skid=brake?ease(t/.19):tired?1-ease(t/.15):0;
    const drop=tired?enemyElasticPulse(t,.46):0;
    const exhausted=tired?ease(t/.22)*(1-ease((t-rest+.25)/.25)):0;
    const breath=Math.sin(4*Math.PI*t/rest)*exhausted;
    const spent=sprint||brake?f.flight??0:tired?1-ease(t/rest):0;
    const tilt=.38*run+.46*load-.66*skid+.62*exhausted+.08*breath;
    const lift=.018*idle*(1-run)+(.036*beat-.038)*run-.094*load-.055*skid+
      flex.impulse[3]*.52*drop-.077*exhausted+.012*breath;
    j.Pelvis.position.set(.024*wave*run,h*(.47+lift),0);
    const stretch=flex.idle[0]*idle+flex.walk[0]*beat*run+
      flex.impulse[0]*(.76*drop-.88*load-.44*skid-.36*exhausted+.31*breath);
    j.Spine.scale.set(1-.42*stretch,1+stretch,1-.42*stretch);
    // Head leads the check, shoulders follow. Hold the look over a shoulder
    // for the first strides, then keep the eyes down the escape lane.
    const look=f.lookYaw??0,wrapped=Math.atan2(Math.sin(look),Math.cos(look));
    const glanceYaw=glance?ease(t/.09):sprint?1-ease(t/.48):0;
    const desired=glanceYaw*Math.max(-2.13,Math.min(2.13,wrapped));
    check+=Math.max(-12*dt,Math.min(12*dt,desired-check));
    j.Spine.rotation.set(tilt,.29*check-.19*wave*run,-.06*wave*run);
    j.Chest.rotation.set(.1*exhausted,.13*check,0);
    j.Neck.rotation.set(-tilt*.8+.48*exhausted,.58*check,.08*check);
    j.Head.rotation.x=.055*idle-.16*glanceYaw+.11*breath;
    for(let i=0;i<3;i++)j[bars[i]].scale.x=1-.96*ease(3*spent-i);

    for(const side of sides){
      const left=side==='Left',sign=left?1:-1;
      const hip=j[side+'Hip'],knee=j[side+'Knee'],ankle=j[side+'Ankle'];
      goal.set(hip.position.x,.06*h,0);
      let rise=0;
      if(turning)rise=.10*pivot(turn,left,goal);
      else if(stride>0){
        const u=(phase+stance/2+(left?0:.5))%1;
        const swing=Math.max(0,(u-stance)/(1-stance));
        // Linear relative travel cancels body translation exactly on
        // stance. Match that velocity at both ends of the recovery arc.
        goal.z=stride*(stance/2-u+ease(swing));
        rise=(back?.14:.285)*Math.sin(Math.PI*swing)**2*(.25+.75*pace);
        if(stopped>0){
          const settle=ease((stopped-(left?0:.12))/.13);
          goal.z*=1-settle;
          rise=rise*(1-settle)+.056*Math.sin(Math.PI*settle);
        }
      }
      const yaw=turning?Math.atan2(-goal.z*sign,goal.x*sign):0;
      goal.y+=rise;
      goal.sub(j.Pelvis.position);
      solve(hip,knee,ankle,goal,leg,1);
      if(turning)ankle.rotateY(yaw);
      planted[ankle.name]=rise<EPS;
      j[side+'Toe'].rotation.x=rise*.98;
      // Bent elbows pump opposite the advancing knee. Both palms fall
      // toward the knees when the last bar empties.
      const pump=sign*run*Math.sin(phase*2*Math.PI+.56);
      const arm=.24-.86*pump-.55*skid+.69*load-.30*exhausted;
      const elbow=-.82-.53*run-.33*pump-1.09*exhausted;
      j[side+'Shoulder'].rotation.set(arm,0,sign*(.11+.33*skid+.09*load));
      j[side+'Elbow'].rotation.set(elbow,0,0);
      j[side+'Wrist'].rotation.set(-arm-elbow,0,0);
    }
    j.Head.getWorldPosition(goal);
    j.Crown.position.copy(group.worldToLocal(goal));
    j.Crown.position.y+=(.13+.015*exhausted)*h;
  }
  return {update,reset};
}

export function fitRunnerBox(e:Enemy){
  e.box.max.y=e.group.position.y+e.visual.joints.Crown.position.y;
}
