import { Vector3, type Box3, type Group } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyFacing, type EnemyFacing } from './direction';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, hazard, light, metal, pad, shell, tool, type Joint, type Joints, type Part, type Solve } from './proxy';
import { enter, sees } from './tactics';
import type { EnemyAnimationFrame } from './types';

const {size:[w,h],speed}=ENEMY_ROSTER.pursuer;
export const PURSUER={wind:.9,rest:1.15,speed,halfWidth:.475*w,front:.65*w,trip:3.5} as const;
const ACCEL=.25, BRAKE=.38, RETREAT=4, CELL=.28, EPS=1e-6;
const NOSE=.82*w, TAIL=.72*w, ROOF=.39*w, LID=.445*w;
type World=Pick<Level,'playerPos'|'nearbyFloorY'|'projectilePathBlocked'|'walls'|'crates'|'enemyTargetLive'>;
const from=new Vector3(),to=new Vector3(),next=new Vector3(),toe=new Vector3();
const stations=new WeakMap<Enemy['mind'],Vector3>();
const approach=(x:number,y:number,d:number)=>x+Math.min(d,Math.max(-d,y-x));
const warning=(e:Enemy)=>Math.max(PURSUER.wind,e.windup??0);
const rest=(seconds?:number)=>Math.max(.8,seconds??PURSUER.rest);

// The full body sweeps the lane. Even a post between the two outside
// footprints stops it. A box removed during a tell cannot extend the run.
function clearance(box:Box3,p:Vector3,face:EnemyFacing,back:boolean,left:number){
  const {forward:k,side}=face,sign=back?-face.sign:face.sign;
  if(box.max[side]<p[side]-w/2||box.min[side]>p[side]+w/2||
      box.max.y<=p.y+.02||box.min.y>=p.y+h)return left;
  if(sign>0?box.max[k]<p[k]:box.min[k]>p[k])return left;
  const d=sign>0?box.min[k]-p[k]:p[k]-box.max[k];
  return Math.min(left,Math.max(0,d-(back?TAIL:NOSE)));
}

function available(e:Enemy,world:World,face:EnemyFacing,back:boolean){
  const p=e.group.position,k=face.forward,goal=back?e.homePosition!:e.mind.target;
  let left=Math.abs(goal[k]-p[k]);
  for(const wall of world.walls)left=clearance(wall,p,face,back,left);
  for(const c of world.crates)if(c.alive&&!c.pending)left=clearance(c.box,p,face,back,left);
  return left;
}

// Test both sets of footprints and the floor under the spine. A ground
// mesh can have a vertical face but no wall box. Check it at chest height.
function foothold(e:Enemy,world:World,face:EnemyFacing,p:Vector3,delta:number){
  const {forward:k,side}=face;
  next.copy(p)[k]+=delta;
  if(e.aloft)return true;
  const y=world.nearbyFloorY(next.x,next.z,p.y);
  if(y===null||Math.abs(y-p.y)>.14)return false;
  next.y=y;
  from.copy(p).y+=.63;
  to.copy(next).y+=.63;
  if(world.projectilePathBlocked(from,to))return false;
  for(const sign of [-1,1]){
    to[side]=p[side]+sign*w*.43;
    const at=world.nearbyFloorY(to.x,to.z,y);
    if(at===null||Math.abs(at-y)>.12)return false;
  }
  return true;
}

// Spread the floor preview over the warning. The cursor starts at the
// post and leads the chase by at least a braking distance. The live
// check below also catches cover and disappearing platforms after lock.
function preview(e:Enemy,world:World,face:EnemyFacing){
  const {forward:k,sign}=face,{origin,target}=e.mind,p=e.group.position;
  let left=available(e,world,face,false);
  for(let i=0;i<2;i++){
    const ahead=sign*(origin[k]-p[k]);
    if(ahead>=left+NOSE-EPS)break;
    if(!foothold(e,world,face,origin,sign*Math.min(CELL,left+NOSE-ahead))){
      left=Math.max(0,ahead-NOSE);
      break;
    }
    origin.copy(next);
  }
  target[k]=p[k]+sign*left;
  target.y=origin.y;
  return left;
}

// Check terrain by distance, including on the much slower return. Keep
// live walls and crates on the fixed tick. The next verified point belongs
// to this attempt and is discarded when the mind is reset.
function travel(e:Enemy,world:World,face:EnemyFacing,back:boolean,left:number,distance:number){
  const {forward:k}=face,p=e.group.position,dir=back?-face.sign:face.sign;
  let station=stations.get(e.mind);
  if(!station)stations.set(e.mind,station=p.clone());
  let ahead=(station[k]-p[k])*dir;
  if(ahead<distance-EPS||ahead>left+EPS){
    ahead=Math.min(left,Math.max(distance,Math.max(0,ahead)+CELL));
    toe.copy(p)[k]+=dir*(back?TAIL:NOSE);
    const y=e.aloft?p.y:world.nearbyFloorY(toe.x,toe.z,p.y);
    if(y===null||Math.abs(y-p.y)>.5||!foothold(e,world,face,toe.setY(y),dir*ahead))return false;
    next.copy(p)[k]+=dir*ahead;
    const floor=e.aloft?p.y:world.nearbyFloorY(next.x,next.z,p.y);
    if(floor===null||Math.abs(floor-p.y)>.14)return false;
    station.copy(next).y=floor;
  }
  p[k]+=dir*distance;
  p.y=e.baseY=p.y+(station.y-p.y)*(distance/ahead);
  return true;
}

function move(e:Enemy,world:World,face:EnemyFacing,dt:number,lost:boolean){
  const {forward:k,sign}=face,m=e.mind,p=e.group.position,back=e.state==='return';
  const peak=back?Math.min(RETREAT,e.speed):e.speed,brake=peak/BRAKE;
  const pace=Math.abs(m.velocity[k]),dir=back?-sign:sign;
  let left=back?available(e,world,face,true):preview(e,world,face);
  const drive=Math.min(peak,pace+peak*dt/ACCEL);
  if(e.state==='chase'&&(lost||left<=drive*drive/(2*brake)+drive*dt)){
    enter(e,'brake');
    if(lost){
      left=Math.min(left,pace*pace/(2*brake));
      m.target[k]=p[k]+dir*left;
    }
  }
  // Solve the stopping distance including this tick. Never step across
  // either terminus, even if the last step is shorter than a footprint.
  const limit=Math.sqrt(2*brake*left+(brake*dt)**2)-brake*dt;
  const distance=left<brake*dt*dt?left:Math.min(left,dt*Math.min(drive,limit));
  if(distance>EPS&&travel(e,world,face,back,left,distance)){
    m.velocity[k]=dir*distance/dt;
    if(left-distance>EPS)return;
  }
  m.velocity.setScalar(0);
  if(!back){
    m.target.copy(p);
    enter(e,'recover');
  }else if(Math.abs(p[k]-e.homePosition![k])<EPS){
    p[k]=e.homePosition![k];
    enter(e,'watch');
  }
}

export function stepPursuer(e:Enemy,world:World,dt:number){
  const face=enemyFacing(e),{forward:k,sign,side}=face,p=e.group.position;
  const m=e.mind,player=world.playerPos,wind=warning(e);
  e.group.rotation.y=face.yaw;
  if(dt>0){
    e.stateT+=dt;
    const lead=(player[k]-p[k])*sign,lateral=Math.abs(player[side]-p[side]);
    const live=world.enemyTargetLive!==false;
    if(e.state==='watch'){
      // Crossing, never proximity. A wake ahead of the start, a reverse
      // pass or walking back in from a bypass must not arm a chase.
      if(m.firstPass||!live){
        m.spent=!live||lead>=0;
        m.firstPass=false;
      }
      if(live&&lead<=-1.5)m.spent=false;
      if(!m.spent&&lead>=0){
        m.spent=true;
        const range=(e.x1-e.x0)/2;
        if(lead<=.65&&lateral<=PURSUER.trip&&m.playerVelocity[k]*sign>0&&
            range>EPS&&e.speed>0&&sees(e,world,4,3.25,.7)){
          m.origin.copy(p);
          stations.get(m)?.copy(p);
          m.target.copy(p)[k]+=sign*range;
          enter(e,'brace');
        }
      }
    }
    const lost=!live||lead<-.7||lateral>PURSUER.trip+.55||player.y<p.y-1.4||player.y>p.y+4;
    if(e.state==='brace'){
      if(lost||preview(e,world,face)<CELL)enter(e,'recover');
      else if(e.stateT>=wind-EPS)enter(e,'chase');
    }else if(e.state==='recover'){
      if(e.stateT>=rest(e.recovery)-EPS)enter(e,'return');
    }else if(e.state!=='watch')move(e,world,face,dt,lost);
  }
  m.locked=e.state==='brace'||e.state==='chase';
  m.warning=e.state==='brace'?ease(e.stateT/wind):0;
  e.touchHurt=e.state==='chase';
  e.stompKill=true;
  e.spinKill=e.slamKill=e.meleeKill=e.state==='brake'||e.state==='recover'||e.state==='return';
  e.spinRecoil=!e.spinKill&&!e.touchHurt;
}

/** A genuine moving landing plane. Only the forward rake is dangerous.
 * A player who lands behind it never takes a hit from a retreating foot. */
export function fitPursuerBoxes(e:Enemy){
  const {forward:k,side,sign}=enemyFacing(e),p=e.group.position;
  const {contactBox:hit,targetBox:body}=e.mind;
  const roof=p.y+e.visual.joints.Back.position.y;
  e.box.min[side]=p[side]-ROOF;e.box.max[side]=p[side]+ROOF;
  e.box.min[k]=p[k]-LID;e.box.max[k]=p[k]+LID;
  e.box.max.y=roof;
  hit.min[side]=p[side]-PURSUER.halfWidth;hit.max[side]=p[side]+PURSUER.halfWidth;
  hit.min[k]=p[k]-(sign>0?.12:PURSUER.front);hit.max[k]=p[k]+(sign>0?PURSUER.front:.12);
  hit.min.y=p.y+.11;hit.max.y=roof-.15;
  body.max.y=roof+.065;
  body.min[k]=p[k]-(sign>0?.64:.72)*w;body.max[k]=p[k]+(sign>0?.72:.64)*w;
}

const sides=['Left','Right'] as const;
const halfPi=Math.PI/2;

/** The player first sees two flywheels winding up under a level roof.
 * The front rake opens into two separate shoes. Drawing the shoes back
 * uncovers the cyan brake linings on both sides of the drive. */
export function buildPursuer(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const back=joint('Back',j.Root,0,h);
  part(back,'box',frame,[2*ROOF+.06,.18*h,2*LID+.04],[0,-.13*h,0]);
  part(back,'box',pad,[2*ROOF,.055*h,2*LID],[0,-.0295*h,0]);
  const drive=joint('Drive',back,0,-.375*h,-.395*w);
  part(drive,'box',metal,[.72*w,.2*h,.3*w]);
  for(const side of sides){
    const sign=side==='Left'?1:-1;
    const arrow=joint(side+'Arrow',back,sign*.115*w,0,.045*w);
    arrow.rotation.y=-sign*.68;
    part(arrow,'box',frame,[.082*w,.009*h,.414*w],[0,-.0045*h,0]);
    const axle=joint(side+'Axle',drive,sign*.302*w);
    part(axle,'pin',frame,[.36*w,.235*w,.36*w],[0,0,0],halfPi);
    part(axle,'pin',tool,[.33*w,.035*w,.33*w],[0,0,-.117*w],halfPi);
    const rotor=joint(side+'Rotor',axle,0,0,-.14*w);
    part(rotor,'pin',frame,[.286*w,.025*w,.286*w],[0,0,0],halfPi);
    for(let i=0;i<3;i++){
      const blade=joint(side+'Vane'+i,rotor);
      blade.rotation.z=i*2*Math.PI/3;
      part(blade,'box',light,[.056*w,.117*w,.016*w],[0,.076*w,-.016*w]);
    }
    part(rotor,'pin',hazard,[.093*w,.04*w,.093*w],[0,0,-.018*w],halfPi);
    const skid=joint(side+'Brake',back,sign*.425*w,-.258*h);
    part(skid,'box',frame,[.11*w,.265*h,.62*w],[0,-.074*h,0]);
    part(skid,'box',pad,[.01*w,.192*h,.52*w],[sign*.054*w,-.076*h,0]);
    const shoe=joint(side+'Rake',skid,sign*.027*w,0,-.295*w);
    part(shoe,'box',metal,[.078*w,.28*h,.64*w],[0,-.08*h,.32*w]);
    part(shoe,'box',shell,[.12*w,.18*h,.29*w],[-sign*.018*w,-.08*h,.735*w]);
    part(shoe,'box',hazard,[.16*w,.254*h,.17*w],[-sign*.04*w,-.13*h,.855*w]);
  }
}

/** Distance-driven rotary gallop, then a shorter backwards trot. During
 * contact each ankle travels exactly the inverse of the root displacement.
 * A staggered last step folds the legs back under the stopped chassis. */
export function createPursuer(group:Group,j:Joints,planted:Record<string,boolean>,solve:Solve){
  const goal=new Vector3(),bend=new Vector3(),length=-j.FrontLeftKnee.position.y;
  const feet=['FrontLeft','FrontRight','HindLeft','HindRight'].map((name,i)=>({
    hip:j[name+'Hip'],knee:j[name+'Knee'],ankle:j[name+'Ankle'],toe:j[name+'Toe'],
    pole:i<2?1:-1,gallop:(i<2?0:.5)+(i%2)*.13,trot:i===0||i===3?0:.5,
  }));
  let clock=0,fan=0,run=0,stopped=1,back=false,grade=0,previousY=group.position.y;
  let load=0,open=0,engaged=0;
  function reset(){
    clock=fan=run=grade=load=open=engaged=0;
    back=false;stopped=1;previousY=group.position.y;
    for(const foot of feet)planted[foot.ankle.name]=true;
  }
  function update(dt:number,f:EnemyAnimationFrame){
    const state=f.state,t=f.stateTime,wind=f.warning??0;
    const chase=state==='chase',braking=state==='brake',recover=state==='recover';
    const armed=state==='brace'||chase;
    if(dt>0){
      clock+=dt;
      const d=f.speed*dt;
      if(d>EPS){
        if(!run)back=state==='return';
        run+=d;stopped=0;
        const rise=(group.position.y-previousY)/(back?-d:d);
        if(Math.abs(rise)<.45)grade=rise;
      }else{
        stopped+=dt;
        if(stopped>=.28)run=0;
      }
      load=approach(load,state==='brace'?wind:0,dt/.17);
      open=approach(open,braking||recover||state==='return'?1:0,dt/.18);
      engaged=approach(engaged,chase?1:state==='brace'?wind:0,dt/.17);
      fan=(fan+dt*(armed?3+27*engaged:braking?16:1.5)+d*(back?-1.7:.82))%(2*Math.PI);
    }else if(!run)previousY=group.position.y;

    const stride=back?1.18:2.6,stance=back?.42:.21;
    const phase=run/stride%1,motion=ease(run/.19)*(1-ease(stopped/.24));
    const beat=-Math.cos((phase+.065)*4*Math.PI)*motion;
    const wave=Math.sin(phase*2*Math.PI)*motion;
    const breath=Math.sin(clock*3.2)*(1-motion)*(1-load);
    const impact=recover?enemyElasticPulse(t,.42):0;
    const exhausted=recover?ease(t/.15)*(1-ease((t-rest(f.recovery)+.28)/.28)):0;
    const heave=(-load+impact*.67-.6*exhausted)*(1-motion);
    const hip=.41+(back?-.066:-.105)*motion+.015*beat+flex.impulse[3]*.88*heave+.008*breath;
    j.Pelvis.position.set(.022*wave,h*hip,-.054*load);
    const stretch=flex.walk[0]*beat+flex.idle[0]*breath+flex.impulse[0]*heave;
    j.Spine.scale.set(1-.4*stretch,1+stretch,1-.4*stretch);
    const tilt=.17*load+.15*motion-.14*impact+.08*wave;
    j.Spine.rotation.set(tilt,0,-.08*wave);
    j.Chest.rotation.set(-.5*tilt,.06*wave,.055*wave);
    j.Neck.rotation.set(-.72*tilt,.3*breath*(1-open),0);
    j.Head.rotation.x=.24*exhausted-.08*beat+.045*breath;
    j.Back.position.y=h*(1+.79*(hip-.41)+.008*beat);
    j.Drive.position.z=w*(-.395-.062*load+.036*wave+.028*impact);
    j.LeftRotor.rotation.z=fan;j.RightRotor.rotation.z=-fan;
    for(const side of sides){
      const shoe=j[side+'Rake'];
      shoe.position.z=w*(-.295-.36*open);
      shoe.rotation.x=.13+.105*engaged-.16*open;
      shoe.scale.z=1-.56*open;
    }
    for(const {hip,knee,ankle,toe,pole,gallop,trot} of feet){
      const offset=back?trot:gallop,u=(phase+offset+stance*.5)%1;
      const swing=Math.max(0,(u-stance)/(1-stance));
      const step=offset===0?1:ease(run/.46);
      const settle=ease((stopped-(trot===0?0:.11))/.16);
      const z=stride*(stance*.5-u+ease(swing))*(back?-1:1)*step*(1-settle);
      const lift=(back?.16:.245)*Math.sin(Math.PI*swing)**2*step*(1-settle)+
        .088*(Math.sin(Math.PI*step)+Math.sin(Math.PI*settle));
      const at=hip.position.z+z;
      goal.set(hip.position.x,h*.06*Math.hypot(1,grade)+at*grade+lift,at).sub(j.Pelvis.position);
      // Fold diagonally under the frame on the long extension. This keeps
      // the lower link off the ground at transfer and through the stop.
      bend.set(-Math.sign(hip.position.x)*.52,0,pole);
      solve(hip,knee,ankle,goal,length,pole,false,bend);
      ankle.rotateX(-Math.atan(grade));
      toe.rotation.x=.62*lift;
      planted[ankle.name]=lift<EPS;
    }
  }
  return {reset,update};
}
