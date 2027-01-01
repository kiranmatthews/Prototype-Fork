import { frame, pad, hazard, tool, type Joints, type Part, type Joint, type Solve } from './proxy';
import { Box3, Ray, Vector3, type Group } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { enter, faceYaw, PlayerApproach, sees } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'playerPos'|'nearbyFloorY'|'projectilePathBlocked'|'walls'|'crates'|
  'enemyTargetBoard'|'enemyTargetGrounded'|'enemyBoardVelocity'>;
const {size:[w,h]}=ENEMY_ROSTER.pounce;
const WIND=.6, TRACK=.25, FLIGHT=.6, REST=1.05, MIN=1.65, TURN=5.4, EPS=1e-6;
export function leapLimit(range:number,speed:number){
  const r=Math.min(range,.95*speed);
  return r>=MIN?r:0;
}
const reach=(e:Enemy)=>leapLimit((e.x1-e.x0)/2,e.speed);
const duration=(e:Enemy,d:number)=>Math.max(FLIGHT,d/e.speed);
const recovery=(seconds?:number)=>Math.max(.65,seconds??REST);
const height=(d:number)=>1.45+.12*d;
const distance=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=new Vector3(), next=new Vector3(), ray=new Ray(), cover=new Box3();

const approach=new PlayerApproach();

/** Allow for the tell AND the time it takes to meet a runner. First
 * test the longest intercept. Solve the shorter one before showing it,
 * so a full run and a board approach need different landing points. */
function aim(e:Enemy,world:World,left:number){
  const m=e.mind,p=e.group.position,at=world.playerPos;
  const dx=at.x-p.x,dz=at.z-p.z,d=Math.hypot(dx,dz),radius=reach(e);
  if(!radius||d<MIN||Math.abs(at.y-p.y)>2.4)return false;
  const v=approach.read(e,world);
  let lo=FLIGHT,hi=duration(e,radius);
  const furthest=approach.leadTime(left+hi);
  if(e.state==='watch'&&(dx*v.x+dz*v.z>d||
    Math.hypot(dx+v.x*furthest,dz+v.z*furthest)>radius))return false;
  for(let i=0;i<8;i++){
    const mid=(lo+hi)/2,t=approach.leadTime(left+mid);
    if(Math.hypot(dx+v.x*t,dz+v.z*t)>mid*e.speed)lo=mid;
    else hi=mid;
  }
  const t=approach.leadTime(left+hi);
  point.set(dx+v.x*t,0,dz+v.z*t).clampLength(0,radius);
  // Someone already crossing the post gets a clean pass. Never launch
  // backwards, including on a fast board or a checkpoint discontinuity.
  if(point.x*dx+point.z*dz<(MIN-.35)*d)return false;
  point.clampLength(MIN,radius);
  point.add(p);
  const y=e.aloft?p.y:world.nearbyFloorY(point.x,point.z,p.y);
  if(y===null||Math.abs(y-p.y)>.16*distance(p,point)){
    m.cooldown=.15;
    return false;
  }
  m.target.copy(point).setY(y);
  return true;
}

/** The outgoing arc needs overhead clearance. The same strip has to be
 * walkable in reverse, so even a knee-high crate invalidates the route. */
function blocked(world:World,a:Vector3,b:Vector3,rise=0){
  ray.origin.copy(a).y=Math.min(a.y,b.y)+.03;
  ray.direction.subVectors(b,a).setY(0);
  const length=ray.direction.length();
  ray.direction.normalize();
  const top=Math.max(a.y,b.y)+h*1.18+rise;
  for(const wall of world.walls)if(intersects(wall,length,top))return true;
  for(const crate of world.crates)if(crate.alive&&!crate.pending&&intersects(crate.box,length,top))return true;
  return false;
}
function intersects(box:Box3,length:number,top:number){
  if(box.min.y>=top||box.max.y<=ray.origin.y)return false;
  const r=w*.72;
  cover.min.set(box.min.x-r,ray.origin.y-1,box.min.z-r);
  cover.max.set(box.max.x+r,ray.origin.y+1,box.max.z+r);
  return cover.containsPoint(ray.origin)||!!ray.intersectBox(cover,point)&&ray.origin.distanceTo(point)<=length;
}

function footing(e:Enemy,world:World,at:Vector3,offset:number){
  if(e.aloft)return true;
  const dir=e.mind.velocity;
  const x=at.x+dir.x*offset,z=at.z+dir.z*offset,y=at.y+dir.y*offset;
  for(let i=-1;i<=1;i++){
    const floor=world.nearbyFloorY(x+i*dir.z*w*.43,z-i*dir.x*w*.43,y);
    if(floor===null||Math.abs(floor-y)>.085)return false;
  }
  return true;
}

/** Spread support probes across the locked crouch. The player cannot
 * change the samples by moving. Test both front paws again at release. */
function clear(e:Enemy,world:World,dt:number,wind:number){
  const m=e.mind,d=distance(m.origin,m.target),length=d+w*.52;
  const count=Math.ceil(length/.34);
  const to=Math.min(count,Math.floor(count*(e.stateT-TRACK)/(wind-TRACK)+EPS));
  const from=Math.floor(count*(e.stateT-dt-TRACK)/(wind-TRACK)+EPS);
  for(let i=Math.max(0,from+1);i<=to;i++)if(!footing(e,world,m.origin,length*i/count))return false;
  return e.stateT<wind-EPS||!blocked(world,m.origin,m.target,height(d))&&footing(e,world,m.target,0);
}

function leap(e:Enemy,world:World,dt:number){
  const m=e.mind,p=e.group.position,d=distance(m.origin,m.target);
  const seconds=duration(e,d),rise=height(d),u=e.stateT>=seconds-EPS?1:e.stateT/seconds;
  // A new solid in the lane cuts horizontal momentum and disarms the
  // landing. Keep the vertical arc. If a ledge has withdrawn under the
  // forepaws, recoil just far enough to plant them on the same strip.
  if(e.state==='pounce'){
    next.copy(p).y=e.baseY;
    const survey=m.pathPhase<.6&&u>=.6||m.pathPhase<.84&&u>=.84;
    if(blocked(world,next,m.target,rise)||
      survey&&(!footing(e,world,m.target,0)||!footing(e,world,m.target,w*.52))){
      e.state='abort';
      m.locked=false;
    }else{
      p.lerpVectors(m.origin,m.target,u);
      e.baseY=p.y;
    }
  }
  if(e.state==='abort'&&!m.cooldown){
    next.copy(p).y=e.baseY;
    if(!footing(e,world,next,w*.52)||blocked(world,next,next)){
      next.addScaledVector(m.velocity,-Math.min(e.speed*dt,distance(p,m.origin)));
      p.copy(next);
      e.baseY=p.y;
    }else m.cooldown=.1;
  }
  m.pathPhase=u;
  p.y=e.baseY+4*rise*u*(1-u);
  e.vy=((m.locked?m.target.y-m.origin.y:0)+4*rise*(1-2*u))/seconds;
  if(u===1){
    p.y=e.baseY;
    e.vy=0;
    m.locked=false;
    m.pathPhase=1;
    enter(e,'recover');
  }
}

/** Back away, leaving the exposed pad facing the player. Stop short of
 * temporary cover and resume under power when the route clears. */
function retreat(e:Enemy,world:World,dt:number){
  const m=e.mind,p=e.group.position,d=distance(p,m.origin);
  const speed=Math.min(2.65,e.speed,.25+e.stateT*11,Math.sqrt(18*d));
  next.copy(p).addScaledVector(m.velocity,-Math.min(d,dt*speed));
  if(blocked(world,p,next))return;
  if(!m.cooldown){
    if(!footing(e,world,p,-Math.min(d+.55,.8)))return;
    m.cooldown=.09;
  }
  p.copy(next);
  if(distance(p,m.origin)<EPS){
    p.copy(m.origin);
    m.velocity.setScalar(0);
    m.cooldown=.55;
    enter(e,'watch');
  }
  e.baseY=p.y;
}

export function stepPounce(e:Enemy,world:World,dt:number){
  const m=e.mind,p=e.group.position,wind=Math.max(.5,e.windup??WIND);
  if(dt>0){
    e.stateT+=dt;
    if(e.state==='watch'&&!m.cooldown&&aim(e,world,wind)){
      const d=distance(p,m.target);
      m.velocity.subVectors(m.target,p).divideScalar(d);
      if(sees(e,world,reach(e)+12*(wind+.95),2.4,.72)&&
        !blocked(world,p,m.target,height(d))&&footing(e,world,m.target,w*.52)){
        // Give a rear approach time for a planted pivot before the tell.
        const yaw=Math.atan2(m.velocity.x,m.velocity.z);
        if(Math.cos(yaw-e.group.rotation.y)<.54)faceYaw(e,yaw,dt,TURN);
        else{
          m.origin.copy(p);
          enter(e,'gather');
        }
      }else m.cooldown=.15;
    }
    if(e.state==='gather'){
      if(!m.locked){
        if(e.stateT>0&&!aim(e,world,wind-e.stateT)){
          enter(e,'watch');
          m.cooldown=.25;
        }else{
          const yaw=Math.atan2(m.target.x-p.x,m.target.z-p.z);
          faceYaw(e,yaw,dt,TURN);
          if(e.stateT>=TRACK-EPS){
            m.velocity.subVectors(m.target,p).divideScalar(distance(p,m.target));
            m.locked=Math.cos(yaw-e.group.rotation.y)>.998&&sees(e,world,reach(e)+12*(wind+.95),2.4,.72);
            if(!m.locked){enter(e,'watch');m.cooldown=.25;}
          }
        }
      }
      if(m.locked){
        if(!clear(e,world,dt,wind)){
          m.locked=false;
          m.cooldown=.4;
          enter(e,'watch');
        }else if(e.stateT>=wind-EPS)enter(e,'pounce');
      }
    }else if(e.state==='recover'){
      if(e.stateT>=recovery(e.recovery)-EPS){
        m.pathPhase=0;
        enter(e,'return');
      }
    }else if(e.state==='return')retreat(e,world,dt);
    if(e.state==='pounce'||e.state==='abort')leap(e,world,dt);
  }
  m.warning=e.state==='gather'?e.stateT/wind:0;
  e.touchHurt=e.state==='pounce';
  e.spinKill=e.stompKill=e.meleeKill=e.slamKill=!e.touchHurt;
}

const sides=['Left','Right'] as const;

export function buildPounce(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const back=joint('Back',j.Root,0,h);
  part(back,'pin',frame,[.74*w,.22*h,.76*w],[0,-.16*h,0]);
  part(back,'box',frame,[.17*w,.06*h,.08*w],[0,-.03*h,-.335*w]);
  const plate=joint('Plate',back);
  part(plate,'pin',pad,[.67*w,.06*h,.65*w],[0,-.03*h,0]);
  for(const side of sides){
    const sign=side==='Left'?1:-1;
    const lid=joint(side+'Guard',back,sign*.35*w,-.026*h);
    part(lid,'box',frame,[.35*w,.048*h,.66*w],[-sign*.175*w,0,0]);
    part(lid,'box',hazard,[.30*w,.005*h,.49*w],[-sign*.175*w,.0235*h,0]);
    const paw=j['Front'+side+'Ankle'];
    part(paw,'box',tool,[.255*w,.10*h,.30*w],[0,.015*h,.048*w]);
    part(j['Hind'+side+'Knee'],'pin',frame,[.176*w,.14*h,.176*w],[0,0,0]);
  }
  joint('Sole',j.Root);
}

export function createPounce(group:Group,j:Joints,planted:Record<string,boolean>,solve:Solve){
  const goal=new Vector3(),home=new Vector3(),length=-j.FrontLeftKnee.position.y;
  const legs=['FrontLeft','FrontRight','HindLeft','HindRight'].map((name,i)=>({
    hip:j[name+'Hip'],knee:j[name+'Knee'],ankle:j[name+'Ankle'],
    front:i<2,diagonal:i===0||i===3,
  }));
  const radius=j.FrontLeftHip.position.length();
  let clock=0,run=0,yaw=0,pivot=0,stopped=1,pace=0;
  function reset(){
    clock=run=pace=0;
    stopped=1;
    yaw=pivot=group.rotation.y;
    home.copy(group.position);
  }
  function update(dt:number,f:EnemyAnimationFrame){
    clock+=dt;
    const t=f.stateTime,air=f.state==='pounce'||f.state==='abort',u=f.flight??0;
    const wind=f.state==='gather'?f.warning??0:0,rest=f.state==='recover';
    const load=ease((wind-.27)/.49)*(1-ease((wind-.82)/.18));
    const thrust=air?1-ease(u/.26):ease((wind-.82)/.18);
    const tuck=air?ease((u-.07)/.32)*(1-ease((u-.61)/.34)):0;
    const brace=air?ease((u-.5)/.32)*(1-ease((u-.86)/.14)):0;
    const impact=rest?enemyElasticPulse(t,.46):0;
    const spent=rest?ease(t/.17)*(1-ease((t-recovery(f.recovery)+.32)/.24)):0;
    if(f.state==='watch')home.copy(group.position);
    const left=distance(home,group.position);
    if(rest)run=left;
    if(dt>0){
      if(Math.abs(yaw-group.rotation.y)>EPS){
        if(stopped>.18)pivot=yaw;
        yaw=group.rotation.y;
        stopped=0;
      }else stopped+=dt;
      pace+=Math.max(-dt*9,Math.min(dt*9,Math.min(1,f.speed/.8)-pace));
    }
    // Count an integral number of backing strides to the post. In stance
    // the local displacement exactly cancels travel, even under braking.
    const back=f.state==='return'&&run>EPS,turn=stopped<.18;
    const stride=back?run/Math.max(1,Math.round(run/.64)):.54;
    const phase=back?(run-left)/stride:turn?(yaw-pivot)*radius/stride:0;
    const move=back?pace*ease((run-left)/.13)*ease(left/.13):0;
    const beat=move*Math.cos(phase*Math.PI*4);
    const idle=Math.sin(clock*3.2)*(f.state==='watch'?ease(t/.17):f.state==='gather'?1-ease(t/.16):0);
    const stroke=-load+.36*thrust+.89*impact-.44*spent;
    const stretch=flex.impulse[0]*(stroke-.48*tuck)+flex.idle[0]*idle+flex.walk[0]*beat;
    const hip=h*(.41+.84*flex.impulse[3]*stroke+.009*idle-.035*Math.abs(beat));
    j.Pelvis.position.set(0,hip,w*(-.016*load+.02*thrust-.009*impact));
    j.Spine.scale.set(1-.4*stretch,1+stretch,1-.4*stretch);
    const tilt=.19*load-.25*thrust+.21*brace-.16*impact+.12*spent;
    j.Spine.rotation.set(tilt,0,0);
    j.Neck.rotation.set(-.78*tilt,.44*idle,0);
    j.Head.rotation.x=.12*brace+.35*spent;
    j.Back.position.y=hip+h*(.59+.56*stretch);
    const shut=f.state==='pounce'?1-ease((u-.93)/.07):.9*ease((wind-.77)/.23);
    j.Plate.position.y=-.045*h*shut;
    j.LeftGuard.rotation.z=Math.PI/2*(1-shut);
    j.RightGuard.rotation.z=-j.LeftGuard.rotation.z;
    j.Sole.position.y=h;
    for(const leg of legs){
      const {hip,knee,ankle,front,diagonal}=leg;
      let lift=0,step=0,angle=0;
      if(air){
        // Forepaws reach first. Hold the hind pair through push-off,
        // then fold both pairs and extend the forepaws to meet the deck.
        const reach=ease((u-(front?0:.03))/.12)*(1-tuck)*(1-ease((u-.25)/.14));
        lift=h*(front?.125*reach+.14*tuck+.04*brace:.055*reach+.17*tuck+.07*brace);
        step=w*(front?.18*reach+.145*brace:-.11*reach+.03*tuck-.07*brace);
      }else if(back||turn){
        const at=phase+(diagonal?.25:.75),cycle=at-Math.floor(at);
        const swing=Math.max(0,2*cycle-1);
        const reach=stride*(cycle-.25-ease(swing));
        lift=.105*Math.sin(Math.PI*swing)**2;
        if(back){
          lift*=move;
          step=reach;
        }else{
          const plant=ease((stopped-(diagonal?0:.075))/.105);
          angle=-reach*(1-plant)/radius;
          lift=lift*ease(Math.abs(phase)*4)*(1-plant)+.06*Math.sin(Math.PI*plant);
        }
      }
      goal.set(hip.position.x,.06*h+lift,hip.position.z+step);
      if(angle)goal.applyAxisAngle(up,angle);
      goal.sub(j.Pelvis.position);
      solve(hip,knee,ankle,goal,length,front?1:-1);
      if(angle)ankle.rotateY(angle);
      planted[ankle.name]=!air&&lift<EPS;
      j.Sole.position.y=Math.min(lift,j.Sole.position.y);
    }
  }
  return {update,reset};
}
const up=new Vector3(0,1,0);

export function fitPounceBox(e:Enemy){
  const {Back,Sole}=e.visual.joints,y=e.group.position.y;
  e.box.min.y=y+Sole.position.y;
  e.box.max.y=y+Back.position.y;
}
