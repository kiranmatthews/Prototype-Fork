import { Box3, MathUtils, Quaternion, Vector3, type Group } from 'three';
import type { Enemy, Level } from '../level';
import { TUNING } from '../tuning';
import { ENEMY_ROSTER } from './catalog';
import { enemyFacing, type EnemyFacing } from './direction';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, light, metal, pad, shell, tool, type Joint, type Joints, type Part, type Solve } from './proxy';
import { enter, sees } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'playerPos'|'enemyTargetLive'|'enemyTargetBoard'|'enemyBoardVelocity'|
  'nearbyFloorY'|'projectilePathBlocked'|'walls'|'crates'>;
const {size:[,h]}=ENEMY_ROSTER.sideswipe;
const {clamp,lerp}=MathUtils;
export const SHOULDER_SIGHT=36, SHOULDER_MIN_SPEED=3;
const PACE=.4, LOCK=.5, CUT=.55, COAST=.42, EPS=1e-6;
const AXLE=.076, TRUCK=.397, GRIP=.204, PAD=.215;
const sides=['Left','Right'] as const;
const axles=['Front','Rear'] as const;
const next=new Vector3(), probe=new Vector3(), sweep=new Box3();

// Sample acceleration on the approach, including the run up to cruise.
// A checkpoint replaces the mind and discards every sample and forecast.
class Ride {
  previous=0;
  acceleration=0;
  speed=0;
  side=0;
  duration=0;
}
const rides=new WeakMap<Enemy['mind'],Ride>();

// The approach and cut share a forward component. The remaining 60%
// gives the cross stroke room to accelerate and ease out under the cap.
function duration(e:Enemy,dx:number){
  return Math.max(CUT,Math.abs(dx)*1.25/(.6*e.speed));
}
function traverse(u:number){
  return u<=.2?u*u/.32:u>=.8?1-(1-u)**2/.32:(u-.1)/.8;
}

function blocked(world:World,a:Vector3,b:Vector3){
  sweep.set(a,a).expandByPoint(b).expandByScalar(.73);
  sweep.min.y=Math.min(a.y,b.y)+.015;
  sweep.max.y=Math.max(a.y,b.y)+h;
  for(const wall of world.walls)if(sweep.intersectsBox(wall))return true;
  for(const c of world.crates)if(c.alive&&!c.pending&&sweep.intersectsBox(c.box))return true;
  return false;
}

// Both trucks, including the outer wheels, must remain on one continuous
// surface as the rider turns across the ramp. Keep the chassis on its grade.
function move(e:Enemy,world:World,dt:number){
  const p=e.group.position,m=e.mind;
  const dx=next.x-p.x,dz=next.z-p.z,d=Math.hypot(dx,dz);
  if(d<EPS)return true;
  const s=dx/d,c=dz/d;
  if(!e.aloft){
    const y=world.nearbyFloorY(next.x,next.z,p.y);
    if(y===null||Math.abs(y-p.y)>.46*d+.018)return false;
    next.y=y;
    let rise=0;
    for(let t=-1;t<=1;t+=2)for(let k=-1;k<=1;k+=2){
      const x=next.x+s*t*TRUCK+c*k*.24,z=next.z+c*t*TRUCK-s*k*.24;
      const floor=world.nearbyFloorY(x,z,y);
      if(floor===null||Math.abs(floor-y)>.2)return false;
      rise+=t*(floor-y);
    }
    m.pitch=-Math.atan(rise/(4*TRUCK));
  }
  if(blocked(world,p,next))return false;
  e.group.rotation.y=Math.atan2(s,c);
  m.velocity.subVectors(next,p).multiplyScalar(1/dt);
  p.copy(next);
  e.baseY=p.y;
  return true;
}

// Check the route before drawing it. Recheck actual wheel support and
// solids on each subsequent step in case moving cover closes the lane.
function forecast(e:Enemy,world:World,from:Vector3,to:Vector3){
  if(blocked(world,from,to))return false;
  if(e.aloft)return true;
  const n=Math.ceil(from.distanceTo(to)/.36);
  let last=from.y;
  for(let i=1;i<=n;i++){
    probe.lerpVectors(from,to,i/n);
    const y=world.nearbyFloorY(probe.x,probe.z,last);
    if(y===null||Math.abs(y-last)>.17)return false;
    last=y;
  }
  to.y=last;
  return true;
}

function approach(e:Enemy,world:World,f:EnemyFacing,r:Ride,dt:number,wind:number){
  const {forward,sign,side,sideSign}=f;
  const p=e.group.position,q=world.playerPos,depth=sign*(p[forward]-q[forward]);
  const v=sign*world.enemyBoardVelocity[forward];
  const board=world.enemyTargetLive&&world.enemyTargetBoard;
  if(!board||v<3||depth<=.3||depth>SHOULDER_SIGHT||q[side]<e.x0||q[side]>e.x1||e.speed<SHOULDER_MIN_SPEED||e.x0===e.x1){
    r.previous=r.acceleration=0;
    return;
  }
  const a=r.previous?clamp((v-r.previous)/dt,0,TUNING.chargeBoost):0;
  r.previous=v;
  r.acceleration=lerp(r.acceleration,a,.36);
  // If approached head-on, roll out to one side before checking back.
  const gap=q[side]-p[side],dir=Math.sign(gap)||sideSign;
  const stage=Math.max(0,1.65-Math.abs(gap));
  const shift=Math.min(stage,.4*e.speed*PACE);
  const start=clamp(p[side]-dir*shift,e.x0,e.x1);
  const end=clamp(q[side]+dir*.8,e.x0,e.x1);
  // Centre contact on the shoulder pad, which leads the deck by about
  // half a metre. Invert the linear middle part of the cross stroke.
  const progress=clamp((Math.abs(q[side]-start)-.52)/Math.max(EPS,Math.abs(end-start)),.25,.75);
  const time=PACE+wind+duration(e,end-start)*(.1+.8*progress);
  const speed=Math.min(.8*e.speed,v);
  // At high speed the rider has to roll early and let the player close.
  // Clip the observed acceleration when the player's cruise tops out.
  const t=Math.min(time,Math.max(0,TUNING.maxSpeed-v)/Math.max(EPS,r.acceleration));
  const distance=v*(time+dt)+r.acceleration*t*(time-.5*t);
  if(depth>distance-speed*(time-PACE/2)||!sees(e,world,37,2.2))return;
  r.side=start;
  r.speed=speed;
  e.dir=dir;
  e.mind.blades=dir*sideSign;
  enter(e,'pace');
}

function commit(e:Enemy,world:World,f:EnemyFacing,r:Ride,wind:number){
  const {side,forward,sign}=f,m=e.mind,p=e.group.position;
  m.origin.copy(p)[forward]+=sign*r.speed*wind;
  m.target.copy(m.origin)[side]=clamp(world.playerPos[side]+e.dir*.8,e.x0,e.x1);
  const distance=(m.target[side]-p[side])*e.dir;
  r.duration=duration(e,distance);
  m.target[forward]+=sign*r.speed*r.duration;
  if(distance<.7||!forecast(e,world,p,m.origin)||!forecast(e,world,m.origin,m.target)){
    enter(e,'coast');
    return;
  }
  enter(e,'lock');
}

/** One forward run per encounter. No catch-up behind the camera and
 * no homing after the line is marked, including when the player brakes. */
export function stepSideswipe(e:Enemy,world:World,dt:number){
  const f=enemyFacing(e),{side,forward,sign}=f,m=e.mind,p=e.group.position;
  let r=rides.get(m);
  if(!r){
    rides.set(m,r=new Ride());
    e.group.rotation.y=f.yaw;
  }
  const wind=Math.max(LOCK,e.windup??0);
  e.touchHurt=e.spinRecoil=e.meleeKill=e.slamKill=false;
  e.spinKill=e.stompKill=true;
  if(dt>0&&!e.asleep){
    e.stateT+=dt;
    if(e.state==='idle')approach(e,world,f,r,dt,wind);
    else if(e.state!=='rest'){
      const t=e.stateT;
      next.copy(p);
      if(e.state==='coast'){
        const duration=Math.max(COAST,e.recovery??0);
        const step=dt*clamp(1-(t-.5*dt)/duration,0,1);
        next[forward]+=sign*r.speed*step;
        if(!move(e,world,dt)||t>=duration-EPS)enter(e,'rest');
      }else if(e.state!=='cut'&&(!world.enemyTargetLive||!world.enemyTargetBoard||
          sign*(p[forward]-world.playerPos[forward])<-.7||!sees(e,world,37,3))){
        enter(e,'coast');
      }else if(e.state==='pace'){
        const u=Math.min(1,t/PACE);
        next[forward]+=sign*r.speed*dt*(t-.5*dt)/PACE;
        next[side]=lerp(e.homePosition![side],r.side,ease(u));
        if(!move(e,world,dt))enter(e,'rest');
        else if(u>=1-EPS)commit(e,world,f,r,wind);
      }else if(e.state==='lock'){
        next[forward]=m.origin[forward]-sign*r.speed*Math.max(0,wind-t);
        if(!move(e,world,dt))enter(e,'rest');
        else if(t>=wind-EPS)enter(e,'cut');
      }else if(e.state==='cut'){
        // Finish the committed stroke even if passed. Dismounting,
        // overtaking or breaking sight disarms it for the entire pass.
        if(!world.enemyTargetBoard||sign*(p[forward]-world.playerPos[forward])<-.7||
            !sees(e,world,37,3))m.firstPass=false;
        const u=Math.min(1,t/r.duration);
        next[forward]=lerp(m.origin[forward],m.target[forward],u);
        next[side]=lerp(m.origin[side],m.target[side],traverse(u));
        if(!move(e,world,dt))enter(e,'rest');
        else {
          m.pathPhase=u;
          if(u>=1-EPS)enter(e,'coast');
        }
      }
    }
  }
  if(e.state==='rest')m.velocity.setScalar(0);
  m.locked=e.state==='lock'||e.state==='cut'&&m.firstPass;
  m.warning=e.state==='lock'?ease(e.stateT/wind):e.state==='cut'?1-ease(m.pathPhase/.3):0;
}

/** The grip, upturned nose, trucks and rotating hubs share one rigid deck.
 * Only the striped pad on the checking shoulder is a weapon. */
export function buildSideswipe(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const board=joint('Deck',j.Root);
  part(board,'box',pad,[.516,.046,1.02],[0,GRIP-.043,0]);
  part(board,'box',frame,[.516,.02,1.02],[0,GRIP-.01,0]);
  const cap=joint('Crown',j.Root,0,h);
  part(cap,'pin',frame,[.5*w,.06*h,.45*w],[0,-.039*h,0]);
  part(cap,'pin',pad,[.49*w,.026*h,.44*w],[0,-.013*h,0]);
  part(j.Chest,'box',frame,[.42*w,.19*h,.095],[0,.012,-.219*w]);
  for(const side of sides){
    const sign=side==='Left'?1:-1;
    const guard=joint(side+'Guard',j.Chest,sign*.38*w,.016*h);
    part(guard,'round',tool,[2*PAD,2*PAD,2*PAD]);
    part(guard,'pin',frame,[.425,.078,.425],[0,0,0],Math.PI/2);
    part(guard,'pin',light,[.43,.022,.43],[0,0,0],Math.PI/2);
    part(j[side+'Knee'],'round',tool,[.186,.18,.105],[0,0,.084]);
    part(j[side+'Wrist'],'pin',pad,[.195,.075,.195],[0,.047,0]);
    part(j.Chest,'box',shell,[.055,.166,.016],[sign*.064,.012,-.264*w]);
    part(board,'box',pad,[.5,.054,.178],[0,GRIP+.004,sign*.584],-sign*.36);
    const axle=sign>0?'Front':'Rear';
    const truck=joint(axle+'Truck',board,0,AXLE,sign*TRUCK);
    part(truck,'box',metal,[.316,.076,.093],[0,.031,0]);
    part(truck,'box',frame,[.442,.041,.052]);
    for(const wheel of sides){
      const s=wheel==='Left'?1:-1;
      const hub=joint(axle+wheel+'Hub',truck,s*.208);
      hub.rotation.set(0,0,-Math.PI/2,'ZYX');
      part(hub,'pin',tool,[2*AXLE,.082,2*AXLE]);
      part(hub,'pin',frame,[.104,.016,.104],[0,.043*s,0]);
      part(hub,'box',light,[.077,.009,.02],[0,.052*s,0]);
    }
  }
}

/** A sideways stance with the front foot angled into the nose. The pelvis
 * travels over the trucks, the shoulder turns independently, and the two
 * soles stay planted in deck coordinates throughout compression and recoil. */
export function createSideswipe(group:Group,j:Joints,planted:Record<string,boolean>,solve:Solve){
  const goal=new Vector3(),pole=new Vector3(),invHip=new Quaternion(),invArm=new Quaternion();
  const leg=-j.LeftKnee.position.y,arm=-j.LeftElbow.position.y;
  let roll=0,clock=0;
  function reset(){clock=roll=0;}
  function update(dt:number,f:EnemyAnimationFrame){
    const t=f.stateTime,pace=f.state==='pace',lock=f.state==='lock';
    const cut=f.state==='cut',brake=f.state==='coast';
    const dir=f.blades||1,u=f.flight??0;
    clock+=dt;
    roll=(roll+dt*f.speed/AXLE)%(Math.PI*2);
    const idle=Math.sin(3.65*clock);
    const push=pace?Math.sin(Math.PI*ease(t/PACE)):0;
    const gaze=pace?ease(t/.18):lock?1:cut?1-ease(u/.36):0;
    const load=lock||cut?f.warning??0:0;
    const drive=cut?ease(u/.28)*(1-ease((u-.66)/.34)):0;
    const check=brake?enemyElasticPulse(t,COAST):0;
    const bank=dir*(.42*drive-.19*load)+.024*idle;
    const pitch=.21+.27*push+.19*load-.12*drive-.18*check;
    const squash=flex.idle[0]*idle+flex.impulse[0]*(.58*drive-.94*load-.62*push+.77*check);
    j.Deck.rotation.x=f.aimPitch??0;
    j.Pelvis.position.set(-.044+.21*bank,h*(.473+.009*idle-.04*push-.074*load+.026*check),
      .034*push-.065*load+.043*drive);
    j.Pelvis.rotation.y=1.24;
    invHip.copy(j.Pelvis.quaternion).invert();
    j.Spine.rotation.set(pitch,.76*(1-drive)+.13*dir*gaze-.48*dir*drive,-bank,'ZXY');
    j.Spine.quaternion.premultiply(invHip);
    j.Spine.scale.set(1-.42*squash,1+squash,1-.42*squash);
    j.Chest.scale.set(1,1,1).divide(j.Spine.scale);
    j.Chest.rotation.set(-.04*push,.09*dir*load,.08*dir*drive);
    invArm.copy(j.Pelvis.quaternion).multiply(j.Spine.quaternion).multiply(j.Chest.quaternion).invert();
    j.Neck.rotation.set(-.65*pitch,-.68+1.32*dir*gaze+.89*drive,.69*bank);
    j.Head.rotation.x=.045*idle-.14*load+.12*check;
    for(const side of sides){
      const sign=side==='Left'?1:-1,lead=dir===sign;
      const hip=j[side+'Hip'],knee=j[side+'Knee'],ankle=j[side+'Ankle'];
      goal.set(-.056,GRIP+.06*h,-sign*.286).applyQuaternion(j.Deck.quaternion)
        .sub(j.Pelvis.position).applyQuaternion(invHip);
      solve(hip,knee,ankle,goal,leg,1);
      ankle.quaternion.multiply(invHip).multiply(j.Deck.quaternion);
      ankle.rotateY(sign>0?1.52:1.12);
      planted[ankle.name]=true;
      for(const axle of axles)j[axle+side+'Hub'].rotation.y=roll;
      // A tucked checking arm and an extended trailing arm counterbalance
      // the lateral lean. Keep the arm below the flat landing plate.
      const shoulder=j[side+'Shoulder'],wrist=j[side+'Wrist'];
      const spread=.17+.05*idle-.1*load+(lead?-.22:.33)*drive;
      goal.set(sign*spread,-.38+.15*load+.23*drive,.29-.14*push+(lead?.04:-.19)*drive)
        .applyQuaternion(invArm).add(shoulder.position);
      pole.set(.73*sign,-.69,-.88);
      solve(shoulder,j[side+'Elbow'],wrist,goal,arm,sign,true,pole);
      wrist.quaternion.multiply(invArm);
      j[side+'Guard'].scale.setScalar(.84+(lead?.16:0)*(load+drive));
    }
    j.Crown.position.copy(group.worldToLocal(j.Head.getWorldPosition(goal)));
    j.Crown.position.y+=.14*h;
  }
  return {update,reset};
}

const tip=new Vector3(),centre=new Vector3();
export function fitSideswipeBoxes(e:Enemy){
  const m=e.mind,j=e.visual.joints;
  e.box.max.y=e.group.position.y+j.Crown.position.y;
  m.targetBox.max.y=e.box.max.y+.065;
  m.contactBox.max.y=e.box.max.y-.09;
  m.sweeping=e.alive&&!e.asleep&&!m.spent&&m.firstPass&&e.state==='cut'&&m.pathPhase>=.16&&m.pathPhase<=.84;
  if(!m.sweeping)return;
  const guard=m.blades>0?j.LeftGuard:j.RightGuard;
  guard.getWorldPosition(tip);
  const box=e.attackBox??=new Box3();
  box.set(tip,tip).expandByScalar(PAD*guard.scale.x);
  m.targetBox.union(box);
}

export function sideswipeHits(e:Enemy,player:Box3,origin?:Vector3,world?:Pick<World,'projectilePathBlocked'>){
  const box=e.attackBox;
  if(!e.mind.sweeping||e.mind.spent||!box?.intersectsBox(player))return false;
  box.getCenter(tip);
  if(player.distanceToPoint(tip)>box.max.y-tip.y)return false;
  if(world?.projectilePathBlocked(tip,player.getCenter(centre).setY(tip.y)))return false;
  origin?.copy(tip);
  return true;
}
