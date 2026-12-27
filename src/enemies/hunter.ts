import { Box3, Matrix4, Quaternion, Vector3, type Group } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, metal, pad, tool, type Joints, type Joint, type Part, type Solve } from './proxy';
import { enter, faceYaw, sees } from './tactics';
import type { EnemyAnimationFrame } from './types';

// The spherical head of the club is the only harmful surface. Its centre
// passes across the locked line once, only at shin height.
const RADIUS=.265, ARC=.26, REACH=1.72, SHAFT=.72;
export const HUNTER={
  arm:.50, halfWidth:ARC+RADIUS, radius:RADIUS, reach:REACH+RADIUS,
  notice:.30, memory:.65, chase:4.2, gather:38/60, recover:.92,
  start:8/60, end:16/60, swipe:24/60, step:.44,
} as const;
const {size:[w,h]}=ENEMY_ROSTER.hunter;
const EPS=1e-6, CELL=.22, LIP=.53, SOLE=.35;
const wind=(seconds?:number)=>Math.max(HUNTER.gather,seconds??0);
const rest=(seconds?:number)=>Math.max(.58,seconds??HUNTER.recover);
const distance=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z);
const leash=(e:Enemy)=>Math.max(0,(e.x1-e.x0)/2);
type World=Pick<Level,'playerPos'|'projectilePathBlocked'|'nearbyFloorY'|'walls'|'crates'|'enemyTargetLive'>;

/** Remember short, supported steps instead of taking a shortcut home
 * across a pit. Reuse the same points on the next chase. A checkpoint
 * replaces EnemyMind, dropping both the route and any unfinished lunge. */
class Route {
  readonly points:Vector3[]=[];
  readonly next=new Vector3();
  count=0;
  side=1;
  yaw=0;
  leave(p:Vector3){
    (this.points[this.count++]??=new Vector3()).copy(p);
  }
}
const routes=new WeakMap<Enemy['mind'],Route>();
const dir=new Vector3(),trial=new Vector3(),to=new Vector3();
const hull=new Box3();

function blocked(world:World,p:Vector3,next:Vector3){
  const r=w/2;
  hull.min.set(Math.min(p.x,next.x)-r,Math.min(p.y,next.y)+.025,Math.min(p.z,next.z)-r);
  hull.max.set(Math.max(p.x,next.x)+r,Math.max(p.y,next.y)+h,Math.max(p.z,next.z)+r);
  for(const b of world.walls)if(b.intersectsBox(hull))return b;
  for(const c of world.crates)if(c.alive&&!c.pending&&c.box.intersectsBox(hull))return c.box;
}

function stillSupported(e:Enemy,world:World,p:Vector3){
  if(e.aloft)return true;
  const y=world.nearbyFloorY(p.x,p.z,p.y);
  return y!==null&&Math.abs(y-p.y)<=.08;
}

// Only survey a new step. A shoulder must clear the corner even when the
// sight ray misses it. A toe needs floor on both sides of the landing.
function supported(e:Enemy,world:World,p:Vector3,next:Vector3,forward:Vector3){
  if(e.aloft)return true;
  const y=world.nearbyFloorY(next.x,next.z,p.y);
  if(y===null||Math.abs(y-p.y)>.10)return false;
  next.y=y;
  const x=next.x+LIP*forward.x,z=next.z+LIP*forward.z;
  for(let sign=-1;sign<=1;sign++){
    const at=world.nearbyFloorY(x+sign*SOLE*forward.z,z-sign*SOLE*forward.x,y);
    if(at===null||Math.abs(at-y)>.25)return false;
  }
  return true;
}

function plan(e:Enemy,world:World,route:Route){
  const p=e.group.position,m=e.mind,d=distance(p,m.target),home=e.homePosition!;
  if(d<.04||!e.speed)return false;
  const bearing=Math.atan2(m.target.x-p.x,m.target.z-p.z);
  // Lead with the shoulder opposite the obstacle. Try a full lateral
  // step before switching sides, or a tight corner makes us oscillate.
  for(let i=0;i<5;i++){
    const side=i===0?0:i<=2?route.side:-route.side;
    const a=bearing+side*(i%2?1.16:1.82);
    dir.set(Math.sin(a),0,Math.cos(a));
    trial.copy(p).addScaledVector(dir,Math.min(d,CELL));
    if(distance(home,trial)>leash(e)+EPS||!supported(e,world,p,trial,dir)){
      if(!i)return false;
      continue;
    }
    const obstacle=blocked(world,p,trial);
    if(obstacle){
      if(m.lost)return false;
      if(!i){
        const offset=obstacle.getCenter(to).sub(p);
        route.side=Math.sign(offset.z*dir.x-offset.x*dir.z)||route.side;
      }
      continue;
    }
    route.next.copy(trial);
    route.leave(p);
    if(side)route.side=side;
    return true;
  }
  return false;
}

function travel(e:Enemy,world:World,route:Route,dt:number){
  const p=e.group.position,m=e.mind,back=e.state==='return';
  if(m.cooldown)return;
  if(back){
    while(route.count&&distance(p,route.points[route.count-1])<=EPS)route.count--;
    if(!route.count){
      m.velocity.setScalar(0);
      faceYaw(e,route.yaw,dt,6);
      if(Math.cos(route.yaw-e.group.rotation.y)<1-EPS)return;
      m.cooldown=.55;
      enter(e,'watch');
      return;
    }
    const next=route.points[route.count-1];
    if(!route.next.equals(next)&&!stillSupported(e,world,next)){
      m.velocity.setScalar(0);
      m.cooldown=.18;
      return;
    }
    route.next.copy(next);
    faceYaw(e,Math.atan2(route.next.x-p.x,route.next.z-p.z),dt,6);
  }else if(distance(p,route.next)<=EPS&&!plan(e,world,route)){
    m.velocity.setScalar(0);
    m.cooldown=.12;
    return;
  }
  dir.subVectors(route.next,p).setY(0).normalize();
  const yaw=e.group.rotation.y,alignment=Math.sin(yaw)*dir.x+Math.cos(yaw)*dir.z;
  const speed=Math.min(e.speed*(back?.72:1),m.velocity.length()+dt*e.speed*5);
  const remaining=distance(p,route.next);
  // Pivot first when doubling back. Recheck for newly arrived crates.
  if(alignment<(back?.25:-.32)||blocked(world,p,route.next)){
    if(!back)route.next.copy(p);
    m.velocity.setScalar(0);
    return;
  }
  m.velocity.copy(dir).multiplyScalar(speed);
  p.lerp(route.next,Math.min(1,speed*dt/remaining));
  e.baseY=p.y;
}

/** A head-on run can reach us before the end of the gather. A lateral
 * pass, a retreat or a player already moving behind us gets no such lead. */
function approach(e:Enemy,d:number){
  if(d<=2.16)return true;
  const m=e.mind,p=e.group.position,v=m.playerVelocity;
  const ahead=Math.min(.82,wind(e.windup)+HUNTER.start);
  const dx=m.target.x-p.x,dz=m.target.z-p.z;
  const along=d+(dx*v.x+dz*v.z)*ahead/d;
  return along>0&&along<=2.16&&Math.abs(dx*v.z-dz*v.x)*ahead<.54*d;
}

function commit(e:Enemy,world:World,route:Route){
  const m=e.mind,p=e.group.position,yaw=e.group.rotation.y;
  dir.set(Math.sin(yaw),0,Math.cos(yaw));
  m.origin.copy(p);
  m.velocity.setScalar(0);
  route.next.copy(p);
  // Survey the short step at lock. Never lengthen a promised lunge if
  // the player breaks a crate or steps off a retracting floor.
  for(let d=0;e.speed>0&&d<HUNTER.step-EPS;d+=CELL){
    trial.copy(route.next).addScaledVector(dir,Math.min(CELL,HUNTER.step-d));
    if(distance(trial,e.homePosition!)>leash(e)+EPS||blocked(world,route.next,trial)||
        !supported(e,world,route.next,trial,dir))break;
    route.next.copy(trial);
  }
  if(!route.next.equals(p))route.leave(p);
  m.target.copy(route.next).addScaledVector(dir,HUNTER.reach);
  m.spent=false;
  enter(e,'gather');
}

function goHome(e:Enemy){
  const m=e.mind;
  m.velocity.setScalar(0);
  m.target.copy(e.homePosition!);
  m.cooldown=m.lost=0;
  enter(e,'return');
}

function update(e:Enemy,world:World,dt:number){
  const m=e.mind,p=e.group.position,player=world.playerPos,home=e.homePosition!;
  e.stateT+=dt;
  if(e.state==='watch'){
    if(m.cooldown||!world.enemyTargetLive)return;
    // A fast approach needs the extra lead for a full notice and gather.
    const d=distance(home,player);
    const closing=((home.x-player.x)*m.playerVelocity.x+(home.z-player.z)*m.playerVelocity.z)/Math.max(EPS,d);
    const lead=Math.min(3.25,Math.max(0,closing)*(HUNTER.notice+HUNTER.gather+HUNTER.start));
    if(d>Math.min(9,leash(e)+2.25)+lead||!sees(e,world,11))return;
    let route=routes.get(m);
    if(!route)routes.set(m,route=new Route());
    route.count=0;
    route.side=1;
    route.yaw=e.group.rotation.y;
    route.next.copy(p);
    m.target.copy(player);
    m.spent=false;
    enter(e,'notice');
    return;
  }
  const route=routes.get(m)!;
  if(e.state==='notice'||e.state==='chase'){
    const visible=world.enemyTargetLive&&sees(e,world,11);
    if(visible){m.target.copy(player);m.lost=0;}
    else{m.lost+=dt;m.playerVelocity.setScalar(0);}
    const d=distance(p,m.target);
    const outside=distance(home,m.target)>leash(e)+2.5;
    if(m.lost>=HUNTER.memory-EPS||e.stateT>=HUNTER.chase-EPS||
        e.state==='chase'&&outside&&!approach(e,d))return goHome(e);
    const yaw=Math.atan2(m.target.x-p.x,m.target.z-p.z);
    if(d>.35)faceYaw(e,yaw,dt,7);
    if(e.state==='notice'){
      if(e.stateT>=HUNTER.notice-EPS)enter(e,'chase');
    }else if(visible&&d>.75&&Math.abs(player.y-p.y)<1.1&&Math.cos(yaw-e.group.rotation.y)>1-EPS&&approach(e,d)){
      commit(e,world,route);
    }else if(d>.75)travel(e,world,route,dt);
  }else if(e.state==='gather'){
    if(e.stateT>=wind(e.windup)-EPS){
      m.spent=!stillSupported(e,world,route.next)||!!blocked(world,p,route.next);
      enter(e,'swipe');
    }
  }else if(e.state==='swipe'){
    if(!m.spent&&e.stateT<=HUNTER.end+EPS){
      trial.lerpVectors(m.origin,route.next,ease(e.stateT/.2));
      if(blocked(world,p,trial)||!world.enemyTargetLive)m.spent=true;
      else{p.copy(trial);e.baseY=p.y;}
    }
    if(e.stateT>=HUNTER.swipe-EPS)enter(e,'recover');
  }else if(e.state==='recover'){
    if(e.stateT>=rest(e.recovery)-EPS)goHome(e);
  }else travel(e,world,route,dt);
}

export function stepHunter(e:Enemy,world:World,dt:number){
  if(dt>0)update(e,world,dt);
  const m=e.mind,t=e.stateT;
  e.touchHurt=false;
  m.locked=e.state==='gather'||e.state==='swipe'&&t<=HUNTER.end+EPS&&!m.spent;
  m.warning=e.state==='notice'?.5*Math.sin(Math.PI*t/HUNTER.notice)**2:
    e.state==='gather'?ease(t/wind(e.windup)):e.state==='swipe'?1-ease(t/HUNTER.end):0;
}

export function buildHunter(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const crown=joint('Crown',j.Root,0,h);
  part(crown,'pin',frame,[w*.56,h*.062,w*.49],[0,-.041*h,0]);
  part(crown,'pin',pad,[w*.53,h*.031,w*.46],[0,-.0155*h,0]);
  const grip=joint('ClubGrip',j.RightHand);
  part(grip,'pin',metal,[.102,SHAFT+.2,.102],[0,0,SHAFT/2-.1],Math.PI/2);
  part(grip,'pin',frame,[.16,.08,.16],[0,0,-.18],Math.PI/2);
  const club=joint('Club',grip,0,0,SHAFT);
  const d=RADIUS*2;
  part(club,'round',tool,[d,d,d]);
  part(club,'pin',frame,[.99*d,.13*d,.99*d],[0,0,0],Math.PI/2);
  part(j.LeftHand,'box',pad,[.23,.065,.25]);
}

const forward=new Vector3(0,0,1);
const sides=['Right','Left'] as const;
/** Rise to look, lean into the run, then drop the hips and draw the club
 * out to the right. Keep the eyes on the chosen line through the entire
 * follow-through. The shared stride solves both boots after the torso. */
export function createHunter(group:Group,j:Joints,arm:number,solve:Solve){
  const {Pelvis,Spine,Chest,Neck,Head,Crown,ClubGrip}=j;
  const toChest=new Matrix4(),up=new Quaternion(),goal=new Vector3(),axis=new Vector3(),pole=new Vector3();
  return (f:EnemyAnimationFrame,wave:number,sway:number,motion:number,turn:number,drop:number)=>{
    const {state,stateTime:t}=f,attack=state==='swipe',recover=state==='recover';
    const notice=state==='notice'?Math.sin(Math.PI*t/HUNTER.notice)**2:0;
    const release=recover?ease((t/rest(f.recovery)-.34)/.60):0;
    const load=state==='gather'?ease(t/(wind(f.windup)*.84)):attack||recover?1-release:0;
    const drive=attack?ease(t/HUNTER.start):recover?1:0;
    const swing=attack?ease((t-HUNTER.start)/(HUNTER.end-HUNTER.start)):recover?1:0;
    const follow=attack?ease((t-HUNTER.end)/(HUNTER.swipe-HUNTER.end)):recover?1:0;
    const coil=load*(1-drive),hit=load*(drive-follow),back=load*follow,neutral=1-load;
    const arc=4*swing*(1-swing);
    const settle=recover?enemyElasticPulse(t,.36):0;
    const gait=wave*motion*neutral,idle=Math.sin(f.time*3.6)*neutral*(1-motion);
    const bend=(motion-Math.abs(sway))*neutral;
    const pitch=.055-.17*notice+.19*motion*neutral+.19*coil+.33*hit+.41*back+.09*settle;
    const twist=-.17*gait-.65*coil+(.45+.34*swing)*hit+.94*back;
    const stretch=flex.idle[0]*idle+flex.walk[0]*(.42*motion-1.18*bend)+
      flex.impulse[0]*(.61*notice-.95*coil+.61*hit-.39*back+.73*settle);
    Pelvis.position.set(.036*sway-.071*coil+.042*hit+.082*back,
      h*(.455+.008*idle-.03*bend+.037*notice-.096*coil-.053*hit-.071*back+.033*settle)-drop,
      -.073*coil+.106*hit+.064*back);
    Spine.rotation.set(pitch,twist,.079*coil-.105*back);
    Spine.scale.set(1-.45*stretch,1+stretch,1-.45*stretch);
    Chest.rotation.set(0,0,0);
    Chest.scale.set(1,1,1).divide(Spine.scale);
    up.copy(Spine.quaternion).invert();
    Neck.quaternion.copy(up);
    Neck.rotateY(turn*neutral);
    Head.rotation.x=.039*idle-.13*notice+.23*back-.11*settle;
    Crown.position.copy(group.worldToLocal(Head.getWorldPosition(goal)));
    Crown.position.y+=.13*h;
    toChest.copy(Chest.matrixWorld).invert().multiply(group.matrixWorld);

    // Work back from the desired club centre to the grip. Undo torso
    // twist and compression before solving both arms in chest space.
    for(const side of sides){
      const right=side==='Right',sign=right?-1:1,wrist=j[side+'Wrist'];
      if(right){
        const yaw=-.32*neutral-1.11*coil+(.19+.26*swing)*hit+1.06*back;
        const dip=.48*neutral-.66*notice+.2*coil+.32*hit+.21*back;
        axis.set(Math.sin(yaw)*Math.cos(dip),-Math.sin(dip),Math.cos(yaw)*Math.cos(dip));
        ClubGrip.quaternion.setFromUnitVectors(forward,axis);
        goal.set(-.85*neutral-.13*notice-1.36*coil+ARC*(2*swing-1)*hit+.74*back,
          .56*neutral+.025*idle+.66*notice+.69*coil+(.51-.08*arc)*hit+.48*back-.053*settle,
          .89*neutral-.16*gait-.14*notice+.15*coil+(REACH-.64*(1-arc))*hit+.97*back);
        goal.addScaledVector(axis,-SHAFT);
      }else{
        goal.set(.52+.17*hit+.1*back,.83+.36*notice+.31*coil+.21*hit+.033*idle+.075*settle,
          .34+.26*gait+.36*coil-.45*hit-.61*back);
      }
      goal.sub(j[side+'Hand'].position).applyMatrix4(toChest);
      pole.set(sign,-.68,-.53);
      solve(j[side+'Shoulder'],j[side+'Elbow'],wrist,goal,arm,sign,true,pole);
      wrist.quaternion.multiply(up);
    }
  };
}

export function fitHunterBox(e:Enemy){
  e.box.max.y=e.group.position.y+e.visual.joints.Crown.position.y;
}

const tip=new Vector3(),size=new Vector3().setScalar(2*RADIUS);
export function fitHunterBoxes(e:Enemy){
  const m=e.mind;
  m.sweeping=e.state==='swipe'&&!m.spent&&e.stateT>=HUNTER.start-EPS&&e.stateT<=HUNTER.end+EPS&&
    e.visual.getAttackPosition(tip);
  if(m.sweeping)(e.attackBox??=new Box3()).setFromCenterAndSize(tip,size);
}

/** The bounding cube is a broad phase. A diagonal dodge or a jumping
 * heel can clear its corner. Also test the short gap from club to player,
 * where a thin barrier may lie beyond the weapon's centre. */
export function hunterHits(e:Enemy,player:Box3,origin?:Vector3,world?:Pick<Level,'projectilePathBlocked'>){
  if(!e.mind.sweeping||!e.attackBox?.intersectsBox(player))return false;
  e.attackBox.getCenter(tip);
  if(player.distanceToPoint(tip)>RADIUS)return false;
  if(world?.projectilePathBlocked(tip,player.getCenter(to).setY(tip.y)))return false;
  origin?.copy(tip);
  return true;
}
