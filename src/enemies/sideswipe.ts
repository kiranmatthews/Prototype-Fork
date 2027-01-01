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

type World=Pick<Level,'playerPos'|'enemyTargetLive'|'enemyTargetBoard'|'enemyTargetGrounded'|'enemyBoardVelocity'|'enemyGrindRail'|
  'nearbyFloorY'|'projectilePathBlocked'|'walls'|'crates'>;
const {size:[,h]}=ENEMY_ROSTER.sideswipe;
const {clamp,lerp}=MathUtils;
export const SHOULDER_SIGHT=36, SHOULDER_MIN_SPEED=3;
const PACE=.4, LOCK=.5, CUT=.55, IMPACT=.2, COAST=.42, EPS=1e-6;
const AXLE=.076, TRUCK=.397, TRACK=.24, GRIP=.204, PAD=.215;
const FOLLOW=.8;
const sides=['Left','Right'] as const;
const axles=['Front','Rear'] as const;
const next=new Vector3(), probe=new Vector3(), previous=new Vector3(), sweep=new Box3();

// Sample acceleration on the approach, including the run up to cruise.
// A checkpoint replaces the mind and discards every sample and forecast.
class Ride {
  previous=0;
  acceleration=0;
  speed=0;
  wind=LOCK;
  side=0;
  lane=0;
  dir=1;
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

// Read a steady diagonal, with a limit on the sideways speed we try to
// match. A sharp carve can still beat the read. Estimate the meeting at
// mid-stroke, then refine it once using the actual distance to the pad.
// Choose the shoulder on launch. Stop reading when the stripe appears.
function plan(e:Enemy,world:World,f:EnemyFacing,r:Ride,launch:boolean){
  const {side,sideSign}=f,from=e.group.position[side],q=world.playerPos[side];
  const cross=clamp(world.enemyBoardVelocity[side],-4.5,4.5);
  const wait=r.wind+(launch?PACE:0);
  let time=wait+CUT/2;
  for(let i=0;i<2;i++){
    r.lane=clamp(q+cross*time,e.x0,e.x1);
    if(launch){
      const gap=r.lane-from;
      r.dir=Math.sign(gap)||sideSign;
      // Give a head-on rider room to see the shoulder wind up.
      const shift=clamp(1.65-Math.abs(gap),0,.48*r.speed*PACE);
      r.side=clamp(from-r.dir*shift,e.x0,e.x1);
    }
    const end=clamp(r.lane+r.dir*FOLLOW,e.x0,e.x1);
    const distance=(end-r.side)*r.dir;
    // The driven pad leads the middle of the deck by just over half
    // a metre. Invert the steady middle of the cross stroke.
    const progress=clamp(((r.lane-r.side)*r.dir-.55)/Math.max(EPS,distance),.25,.75);
    time=wait+duration(e,distance)*(.1+.8*progress);
    if(!cross)break;
  }
  return time;
}

function blocked(world:World,a:Vector3,b:Vector3){
  sweep.set(a,a).expandByPoint(b).expandByScalar(.73);
  sweep.min.y=Math.min(a.y,b.y)+.015;
  sweep.max.y=Math.max(a.y,b.y)+h;
  for(const wall of world.walls)if(sweep.intersectsBox(wall))return true;
  for(const c of world.crates)if(c.alive&&!c.pending&&sweep.intersectsBox(c.box))return true;
  return false;
}

// Resolve both the climb and the crossfall as the trucks turn across
// a slope. All four outer wheels must stay on the same piece of ground.
function seat(e:Enemy,world:World,p:Vector3,s:number,c:number,home=false){
  let rise=0,bank=0;
  for(let t=-1;t<=1;t+=2)for(let k=-1;k<=1;k+=2){
    const x=p.x+s*t*TRUCK+c*k*TRACK,z=p.z+c*t*TRUCK-s*k*TRACK;
    const floor=world.nearbyFloorY(x,z,p.y);
    if(floor===null||Math.abs(floor-p.y)>.2)return false;
    rise+=t*(floor-p.y);
    bank+=k*(floor-p.y);
  }
  rise/=4*TRUCK;
  bank/=4*TRACK;
  const footing=e.footing??={home:new Vector3(),normal:new Vector3()};
  footing.normal.set(-s*rise-c*bank,1,-c*rise+s*bank).normalize();
  if(home)footing.home.copy(footing.normal);
  e.mind.pitch=-Math.atan(rise);
  return true;
}

function move(e:Enemy,world:World,dt:number){
  const p=e.group.position,m=e.mind;
  const dx=next.x-p.x,dz=next.z-p.z,d=Math.hypot(dx,dz);
  if(d<EPS)return true;
  const s=dx/d,c=dz/d;
  if(!e.aloft){
    const y=world.nearbyFloorY(next.x,next.z,p.y);
    if(y===null||Math.abs(y-p.y)>.46*d+.018)return false;
    next.y=y;
  }
  if(blocked(world,p,next)||!e.aloft&&!seat(e,world,next,s,c))return false;
  e.group.rotation.y=Math.atan2(s,c);
  m.velocity.subVectors(next,p).multiplyScalar(1/dt);
  p.copy(next);
  e.baseY=p.y;
  return true;
}

// Sample the same diagonal that will be skated. A crate in an empty
// corner of the enclosing rectangle must not cancel the entire pass.
function forecast(e:Enemy,world:World,from:Vector3,to:Vector3,side?:EnemyFacing['side']){
  const n=Math.ceil(from.distanceTo(to)/.36);
  previous.copy(from);
  for(let i=1;i<=n;i++){
    probe.lerpVectors(from,to,i/n);
    if(side)probe[side]=lerp(from[side],to[side],traverse(i/n));
    if(!e.aloft){
      const y=world.nearbyFloorY(probe.x,probe.z,previous.y);
      if(y===null||Math.abs(y-previous.y)>.17)return false;
      probe.y=y;
    }
    if(blocked(world,previous,probe))return false;
    previous.copy(probe);
  }
  to.y=previous.y;
  return true;
}

// Two skaters on the same descent may be several metres apart vertically
// when the faster one needs a warning. Require supporting ground up the
// slope as well as a clear sight line. Do not acquire an overhead pass.
function visible(e:Enemy,world:World,height:number){
  const p=e.group.position,q=world.playerPos,rise=Math.abs(q.y-p.y);
  if(rise>height){
    if(!world.enemyTargetGrounded||e.aloft||rise>.25*Math.hypot(q.x-p.x,q.z-p.z))return false;
    for(let i=1;i<=4;i++){
      probe.lerpVectors(p,q,i/4);
      const y=world.nearbyFloorY(probe.x,probe.z,probe.y);
      if(y===null||Math.abs(y-probe.y)>.35)return false;
    }
  }
  return sees(e,world,SHOULDER_SIGHT+1,Math.max(height,rise));
}

function approach(e:Enemy,world:World,f:EnemyFacing,r:Ride,dt:number){
  const {forward,sign,side}=f;
  const p=e.group.position,q=world.playerPos,depth=sign*(p[forward]-q[forward]);
  const v=sign*world.enemyBoardVelocity[forward];
  const board=world.enemyTargetLive&&world.enemyTargetBoard&&!world.enemyGrindRail;
  if(!board||v<SHOULDER_MIN_SPEED||depth<=.3||depth>SHOULDER_SIGHT||q[side]<e.x0||q[side]>e.x1||e.speed<SHOULDER_MIN_SPEED||e.x0===e.x1){
    r.previous=r.acceleration=0;
    return;
  }
  const a=r.previous?clamp((v-r.previous)/dt,0,TUNING.chargeBoost):0;
  r.previous=v;
  r.acceleration=lerp(r.acceleration,a,.36);
  r.speed=Math.min(.8*e.speed,v);
  // At full charge a brake begins with the lighter downhill scrub.
  // Reserve up to another fifth of a second to let that brake bite.
  const minimum=Math.max(LOCK,e.windup??0);
  const fast=v>=Math.max(TUNING.cruiseSpeed+2,.9*TUNING.maxSpeed);
  r.wind=fast?Math.max(minimum,LOCK+.2):minimum;
  const time=plan(e,world,f,r,true);
  // At high speed the rider has to roll early and let the player close.
  // Clip the observed acceleration when the player's cruise tops out.
  const t=Math.min(time,Math.max(0,TUNING.maxSpeed-v)/Math.max(EPS,r.acceleration));
  const distance=v*(time+dt)+r.acceleration*t*(time-.5*t)-r.speed*(time-PACE/2);
  if(depth>distance||!visible(e,world,2.2))return;
  // An authored wake or a late mount can shorten the available approach.
  // Spend only the extra warning that fits and always keep the minimum.
  if(r.wind>minimum&&distance-depth>v*dt&&v>r.speed){
    const late=(distance-depth-v*dt)/(v-r.speed);
    r.wind=Math.max(minimum,r.wind-dt*Math.ceil(late/dt));
    plan(e,world,f,r,true);
  }
  e.dir=r.dir;
  e.mind.blades=e.dir*f.sideSign;
  enter(e,'pace');
}

function commit(e:Enemy,world:World,f:EnemyFacing,r:Ride){
  const {side,forward,sign}=f,m=e.mind,p=e.group.position;
  plan(e,world,f,r,false);
  m.origin.copy(p)[forward]+=sign*r.speed*r.wind;
  if(!forecast(e,world,p,m.origin))return enter(e,'coast');
  // A kerb beyond the rider may leave room for a shorter follow-through.
  // Check that alternative on the same bearing before promising the cut.
  for(const extra of [FOLLOW,FOLLOW/2]){
    m.target.copy(m.origin)[side]=clamp(r.lane+e.dir*extra,e.x0,e.x1);
    const distance=(m.target[side]-p[side])*e.dir;
    if(distance<.7)break;
    r.duration=duration(e,distance);
    m.target[forward]+=sign*r.speed*r.duration;
    if(forecast(e,world,m.origin,m.target,side))return enter(e,'lock');
  }
  enter(e,'coast');
}

/** One forward run per encounter. No catch-up behind the camera and
 * no homing after the line is marked, including when the player brakes. */
export function stepSideswipe(e:Enemy,world:World,dt:number){
  const f=enemyFacing(e),{side,forward,sign}=f,m=e.mind,p=e.group.position;
  let r=rides.get(m);
  if(!r){
    rides.set(m,r=new Ride());
    e.group.rotation.y=f.yaw;
    if(!e.aloft)seat(e,world,p,Math.sin(f.yaw),Math.cos(f.yaw),true);
  }
  e.touchHurt=e.spinRecoil=e.meleeKill=e.slamKill=false;
  e.spinKill=e.stompKill=true;
  if(dt>0&&!e.asleep){
    e.stateT+=dt;
    if(e.state==='idle')approach(e,world,f,r,dt);
    else if(e.state!=='rest'){
      const t=e.stateT,wind=r.wind;
      next.copy(p);
      // A confirmed shove compresses the shoulder once. An empty swing
      // follows the same curve without the impact or rebound.
      if(m.spent&&m.firstPass){
        m.firstPass=false;
        m.recoil=IMPACT;
      }
      // Dismounting, grinding, overtaking or breaking sight disarms the
      // whole run. Still roll out of a bank or complete a committed cut.
      if(e.state!=='coast'&&m.firstPass&&(!world.enemyTargetBoard||world.enemyGrindRail||
          sign*(p[forward]-world.playerPos[forward])<-.7||!visible(e,world,3)))m.firstPass=false;
      if(e.state==='coast'){
        const duration=Math.max(COAST,e.recovery??0);
        const step=dt*clamp(1-(t-.5*dt)/duration,0,1);
        next[forward]+=sign*r.speed*step;
        if(!move(e,world,dt)||t>=duration-EPS)enter(e,'rest');
      }else if(e.state==='pace'){
        const u=Math.min(1,t/PACE);
        next[forward]+=sign*r.speed*dt*(t-.5*dt)/PACE;
        // Forward speed rises linearly. Start the lateral speed one
        // power later so the deck rolls out straight before banking.
        next[side]=lerp(e.homePosition![side],r.side,u*u*u*(4-3*u));
        if(!move(e,world,dt))enter(e,'rest');
        else if(u>=1-EPS){
          if(m.firstPass)commit(e,world,f,r);
          else enter(e,'coast');
        }
      }else if(e.state==='lock'){
        next[forward]=m.origin[forward]-sign*r.speed*Math.max(0,wind-t);
        if(!move(e,world,dt))enter(e,'rest');
        else if(!m.firstPass)enter(e,'coast');
        else if(t>=wind-EPS)enter(e,'cut');
      }else if(e.state==='cut'){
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
  m.warning=e.state==='lock'?ease(e.stateT/r.wind):e.state==='cut'?1-ease(m.pathPhase/.3):0;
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
    // Wrap the stripe around the pad so it reads from behind the board
    // as well as from the side. The live sphere stays inside both bands.
    part(guard,'pin',frame,[.434,.12,.434]);
    part(guard,'pin',light,[.44,.052,.44]);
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
  let roll=0,clock=0,push=0,gaze=0,load=0,drive=0;
  function reset(){clock=roll=push=gaze=load=drive=0;}
  function update(dt:number,f:EnemyAnimationFrame){
    const t=f.stateTime,pace=f.state==='pace',lock=f.state==='lock';
    const cut=f.state==='cut',brake=f.state==='coast';
    const dir=f.blades||1,u=f.flight??0;
    clock+=dt;
    roll=(roll+dt*f.speed/AXLE)%(Math.PI*2);
    const idle=Math.sin(3.65*clock);
    // Cover or a rail transfer can cancel a fully loaded stance in a
    // single tick. Disarm immediately but let the joints unwind.
    const settle=dt/.16;
    push=pace?Math.sin(Math.PI*ease(t/PACE)):Math.max(0,push-settle);
    gaze=pace?ease(t/.18):lock?1:cut?1-ease(u/.36):Math.max(0,gaze-settle);
    load=lock||cut?f.warning??0:Math.max(0,load-settle);
    drive=cut?ease(u/.28)*(1-ease((u-.66)/.34)):Math.max(0,drive-settle);
    const brace=Math.min(1,load+drive);
    const check=brake?enemyElasticPulse(t,COAST):0;
    const impact=enemyElasticPulse(IMPACT-(f.guardRecoil??0),IMPACT);
    const bank=dir*(.42*drive-.19*load+.11*impact)+.024*idle;
    const pitch=.21+.27*push+.19*load-.12*drive-.18*check;
    const squash=flex.idle[0]*idle+flex.impulse[0]*(.58*drive-.94*load-.62*push+.77*check+.68*impact);
    // Turn the checking pad towards the approaching rider. Let the
    // pelvis unwind on the backhand side to keep the neck in range.
    const shoulders=lerp(.76,.36+.55*dir,gaze)*(1-drive)-.48*dir*drive;
    const look=.08+dir*(1.45*gaze+.18*drive);
    const n=f.groundNormal,yaw=group.rotation.y;
    const tilt=n?Math.asin(clamp(n.z*Math.sin(yaw)-n.x*Math.cos(yaw),-1,1)):0;
    j.Deck.rotation.set(f.aimPitch??0,0,tilt);
    j.Pelvis.position.set(-.044+.21*bank,h*(.473+.009*idle-.04*push-.074*load+.026*check),
      .034*push-.065*load+.043*drive);
    j.Pelvis.rotation.y=1.24-(dir<0?.3:0)*gaze-.24*drive;
    invHip.copy(j.Pelvis.quaternion).invert();
    j.Spine.rotation.set(pitch,shoulders,-bank,'ZXY');
    j.Spine.quaternion.premultiply(invHip);
    j.Spine.scale.set(1-.42*squash,1+squash,1-.42*squash);
    j.Chest.scale.set(1,1,1).divide(j.Spine.scale);
    j.Chest.rotation.set(-.04*push,.09*dir*load,.08*dir*drive);
    invArm.copy(j.Pelvis.quaternion).multiply(j.Spine.quaternion).multiply(j.Chest.quaternion).invert();
    j.Neck.rotation.set(-.65*pitch,look-shoulders-j.Chest.rotation.y,.69*bank);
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
      const spread=.17+.05*idle+(lead?-.14:.04)*load+(lead?-.22:.33)*drive;
      goal.set(sign*spread,-.38+.15*load+.23*drive,.29-.14*push+(lead?.04:-.19)*drive)
        .applyQuaternion(invArm).add(shoulder.position);
      pole.set(.73*sign,-.69,-.88);
      solve(shoulder,j[side+'Elbow'],wrist,goal,arm,sign,true,pole);
      wrist.quaternion.multiply(invArm);
      const guard=j[side+'Guard'];
      guard.rotation.z=sign*.46;
      guard.scale.setScalar(.84+(lead?.16*brace+.1*impact:-.12*brace));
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

export function sideswipeHits(e:Enemy,player:Box3,origin?:Vector3,
    world?:Pick<World,'projectilePathBlocked'>&Partial<Pick<World,'enemyTargetLive'|'enemyTargetBoard'|'enemyGrindRail'>>){
  const box=e.attackBox;
  if(world?.enemyTargetLive===false||world?.enemyTargetBoard===false||world?.enemyGrindRail)return false;
  if(!e.alive||e.asleep||!e.mind.sweeping||e.mind.spent||!box?.intersectsBox(player))return false;
  box.getCenter(tip);
  if(player.distanceToPoint(tip)>box.max.y-tip.y)return false;
  if(world?.projectilePathBlocked(tip,player.getCenter(centre).setY(tip.y)))return false;
  origin?.copy(tip);
  return true;
}
