import { Quaternion, Vector3, type Box3, type Group } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, metal, pad, shell, type Joint, type Joints, type Part, type Solve } from './proxy';
import { enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'nearbyFloorY'|'walls'|'crates'>;
const {size:[w,h]}=ENEMY_ROSTER.orbit;
const TAU=2*Math.PI, EPS=1e-8, CELL=.24, PLANT=.20, TURN=.60;
const EDGE=.85*w, OFFSET=.128*w, LID=.432*w, CORE=.36*w, NOSE=.178*w;

// Only the two ends of the current arc need floor samples. A plane at
// each end keeps both rows of feet seated across a banked deck.
class Floor {
  readonly at=new Vector3();
  readonly slope=new Vector3();
}
class Track {
  from=new Floor();
  to=new Floor();
  readonly grade=new Vector3();
  radius=0;
  travelled=0;
  remaining=0;
  inward=0;
  lean=0;
  direction=1;
}
const tracks=new WeakMap<Group,Track>();
const next=new Vector3();

function sample(e:Enemy,world:World,out:Floor,r:number,a:number,dir:number){
  const home=e.homePosition!,s=Math.sin(a),c=Math.cos(a);
  const x=home.x+s*r,z=home.z+c*r;
  const y=e.aloft?home.y:world.nearbyFloorY(x,z,e.baseY);
  if(y===null||Math.abs(y-e.baseY)>(e.mind.firstPass?1.1:.09))return false;
  out.at.set(x,y,z);
  out.slope.setScalar(0);
  if(e.aloft)return true;
  const fore=.63*w*dir, side=.458*w;
  const inner=world.nearbyFloorY(x+c*fore-s*side,z-s*fore-c*side,y);
  const outer=world.nearbyFloorY(x+c*fore+s*side,z-s*fore+c*side,y);
  if(inner===null||outer===null)return false;
  const across=(outer-inner)/(2*side),along=((outer+inner)*.5-y)/fore;
  out.slope.set(s*across+c*along,0,c*across-s*along);
  return out.slope.lengthSq()<=.3**2;
}

function overlaps(box:Box3,p:Vector3){
  if(box.max.y<p.y+.03||box.min.y>p.y+h)return false;
  const dx=Math.max(0,box.min.x-p.x,p.x-box.max.x),dz=Math.max(0,box.min.z-p.z,p.z-box.max.z);
  return dx*dx+dz*dz<=EDGE*EDGE;
}
function blocked(world:World,p:Vector3){
  for(const wall of world.walls)if(overlaps(wall,p))return true;
  for(const c of world.crates)if(c.alive&&!c.pending&&overlaps(c.box,p))return true;
  return false;
}

function start(e:Enemy,world:World){
  const m=e.mind,track=new Track();
  tracks.set(e.group,track);
  track.radius=Math.abs(e.x1-e.x0)/2;
  const angle=(e.axis==='z'?Math.PI/2:0)+(e.attackSign===-1?Math.PI:0);
  // Home is the centre, yaw is the starting spoke. For a clipped course
  // choose a supported starting quarter before exposing the first pose.
  let a=angle;
  for(let i=0;i<=4;i++,a+=Math.PI/2){
    if(i===4){
      track.radius=0;
      track.from.at.copy(e.homePosition!);
      track.from.slope.setScalar(0);
      break;
    }
    if(sample(e,world,track.from,track.radius,a,1)&&!blocked(world,track.from.at)&&
       sample(e,world,track.to,track.radius,a,-1))break;
  }
  track.grade.copy(track.from.slope);
  track.inward=track.radius>EPS?OFFSET:0;
  m.firstPass=false;
  m.pathPhase=a;
  e.group.rotation.y=a+Math.PI/2;
  e.group.position.copy(track.from.at);
  e.baseY=track.from.at.y;
  return track;
}

function height(floor:Floor,at:Vector3){
  const {slope,at:p}=floor;
  return p.y+slope.x*(at.x-p.x)+slope.z*(at.z-p.z);
}

// Ease in and out over the first and last sixth. A constant middle
// cadence gives the four legs time to trade support during the turn.
function transfer(t:number){
  const u=Math.max(0,Math.min(1,t));
  return u<1/6?3.6*u*u:u>5/6?1-3.6*(1-u)**2:1.2*u-.1;
}

function advance(e:Enemy,world:World,track:Track,step:number){
  const m=e.mind,home=e.homePosition!,p=e.group.position,r=track.radius;
  const cell=Math.min(CELL,.26*r);
  while(step>EPS){
    if(track.remaining<=EPS){
      if(!sample(e,world,track.to,r,m.pathPhase+e.dir*cell/r,e.dir))return false;
      track.remaining=cell;
    }
    const run=Math.min(step,track.remaining),a=m.pathPhase+e.dir*run/r;
    const u=1-(track.remaining-run)/cell;
    next.set(home.x+Math.sin(a)*r,0,home.z+Math.cos(a)*r);
    next.y=(1-u)*height(track.from,next)+u*height(track.to,next);
    if(blocked(world,next))return false;
    m.pathPhase=a;
    e.group.rotation.y=a+e.dir*Math.PI/2;
    p.copy(next);
    e.baseY=p.y;
    track.grade.lerpVectors(track.from.slope,track.to.slope,u);
    track.travelled+=run;
    track.remaining-=run;
    step-=run;
    if(track.remaining<=EPS){
      const old=track.from;track.from=track.to;track.to=old;
    }
  }
  return true;
}

/** Walk the authored arc in metres. A wall, crate or unsupported step
 * starts a grounded about-face. A trapped patrol waits for a clear exit. */
export function stepOrbit(e:Enemy,world:World,dt:number){
  const m=e.mind,p=e.group.position;
  const track=m.firstPass?start(e,world):tracks.get(e.group)!;
  e.touchHurt=e.spinKill=e.meleeKill=e.stompKill=e.slamKill=true;
  if(dt<=0)return;
  e.stateT+=dt;
  const r=track.radius;
  if(r<=EPS||e.speed<=0)return;
  if(e.state==='turn'){
    const turn=transfer((e.stateT-PLANT)/TURN);
    e.group.rotation.y=m.pathPhase+e.dir*Math.PI*(.5+turn);
    if(e.stateT>=PLANT+TURN-EPS){
      m.pathPhase+=e.dir*TAU;
      e.dir=track.direction=-e.dir;
      track.travelled=0;
      enter(e,'patrol');
    }
    return;
  }
  const waiting=e.state==='wait';
  if(waiting){
    if(Math.floor(4*e.stateT+EPS)===Math.floor(4*(e.stateT-dt)+EPS))return;
    track.travelled=0;
  }
  // On a very small authored radius limit angular speed so that the
  // outside legs can still complete a stride before their next plant.
  const speed=Math.min(e.speed,r*5);
  track.lean=Math.min(.26,.35*Math.atan2(speed*speed,9.81*r));
  if(advance(e,world,track,speed*dt)){
    if(waiting)enter(e,'patrol');
    return;
  }
  track.from.at.copy(p);
  track.from.slope.copy(track.grade);
  track.remaining=0;
  const back=m.pathPhase-e.dir*Math.min(CELL/r,.26);
  const clear=sample(e,world,track.to,r,back,-e.dir)&&!blocked(world,track.to.at);
  if(clear)enter(e,'turn');
  else if(!waiting)enter(e,'wait');
}

/** A flat, offset landing plate over a banking torso. The two tail
 * joints counterbalance the inside shoulder as the forefeet turn in. */
export function buildOrbit(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const back=joint('Back',j.Root,OFFSET,h);
  part(back,'pin',frame,[LID*2,.10*h,LID*2],[0,-.08*h,0]);
  part(back,'pin',pad,[LID*2,.046*h,LID*2],[0,-.023*h,0]);
  const post=joint('Post',back,0,-.1*h);
  part(post,'pin',metal,[.37*w,.26*h,.37*w],[0,-.13*h,0]);
  const tail=joint('Tail',j.Chest,0,-.076*h,-.34*w);
  part(tail,'round',metal,[.215*w,.19*h,.34*w],[0,0,-.115*w]);
  const tip=joint('TailTip',tail,0,0,-.222*w);
  part(tip,'round',frame,[.152*w,.14*h,.29*w],[0,0,-.082*w]);
  part(tip,'round',shell,[.185*w,.163*h,.136*w],[0,0,-.184*w]);
  for(const side of ['Left','Right']){
    const s=side==='Left'?1:-1;
    const ear=joint(side+'Ear',j.Head,s*.146*w,.057*h);
    part(ear,'round',metal,[.093*w,.19*h,.108*w],[0,.057*h,-.054*w],-.78);
    part(j['Front'+side+'Knee'],'round',shell,[.184*w,.19*h,.18*w]);
  }
}

const up=new Vector3(0,1,0);
export function createOrbit(group:Group,j:Joints,planted:Record<string,boolean>,solve:Solve){
  const length=-j.FrontLeftKnee.position.y;
  const goal=new Vector3(),normal=new Vector3(),inverse=new Quaternion();
  const legs=['FrontLeft','FrontRight','HindLeft','HindRight'].map((name,i)=>({
    hip:j[name+'Hip'],knee:j[name+'Knee'],ankle:j[name+'Ankle'],toe:j[name+'Toe'],
    front:i<2,diagonal:i===0||i===3,
  }));
  let straight=0;
  function reset(){
    straight=0;
    for(const {ankle} of legs)planted[ankle.name]=true;
  }
  function update(dt:number,f:EnemyAnimationFrame){
    const track=tracks.get(group),r=track?.radius??0,dir=track?.direction??1;
    // A standalone rig preview supplies straight travel. The game uses
    // accumulated arc length even on the first frame of a phased start.
    if(!track)straight+=dt*f.speed;
    const distance=track?.travelled??straight;
    const t=f.stateTime,turn=f.state==='turn',wait=f.state==='wait';
    const pivot=turn?transfer((t-PLANT)/TURN):0;
    const stopped=turn||wait;
    const stride=.99/(r?1+.51/r:1);
    const phase=distance/stride, wave=Math.sin(TAU*phase);
    const drive=ease(distance/.19)*(stopped?1-ease(t/PLANT):1);
    const beat=Math.cos(2*TAU*phase)*drive;
    const idle=Math.sin(3.2*t)*(1-drive);
    const load=stopped?enemyElasticPulse(t,.41):0;
    const bank=track?.inward?dir*(.14+track.lean*drive)*Math.cos(Math.PI*pivot):0;
    const look=turn?dir*Math.sin(Math.PI*pivot):0;
    const tilt=flex.walk[0]*beat+flex.idle[0]*idle+flex.impulse[0]*load;
    const c=Math.cos(group.rotation.y),s=Math.sin(group.rotation.y),slope=track?.grade;
    const across=slope?c*slope.x-s*slope.z:0,along=slope?s*slope.x+c*slope.z:0;
    normal.set(-across,1,-along);
    const ankleY=.072*h*normal.length();
    j.Pelvis.quaternion.setFromUnitVectors(up,normal.normalize());
    inverse.copy(j.Pelvis.quaternion).invert();
    j.Pelvis.position.set(.02*w*wave*drive,h*(.364+.016*beat+.01*idle+.055*load),0)
      .applyQuaternion(j.Pelvis.quaternion);
    j.Spine.scale.set(1-.45*tilt,1+tilt,1-.45*tilt);
    j.Spine.rotation.set(.057*drive-.13*load,.36*bank+.18*look,-bank-.038*wave*drive);
    j.Neck.rotation.set(-.065*drive,.56*bank+.32*look,.76*bank);
    j.Head.rotation.x=.04*idle+.067*beat+.12*load;
    j.Tail.rotation.set(.14+.075*beat,1.51*bank+.23*wave*drive,0);
    j.TailTip.rotation.set(.042+.19*load,bank+.31*drive*Math.sin(TAU*phase-.9),0);
    j.LeftEar.rotation.x=j.RightEar.rotation.x=.22*idle-.19*drive-.22*beat;
    const offset=track?.inward??0;
    j.Back.position.set(dir*offset*Math.cos(Math.PI*pivot),h,offset*Math.sin(Math.PI*pivot));
    j.Post.scale.y=1-.36*tilt-.14*load;

    for(const {hip,knee,ankle,toe,front,diagonal} of legs){
      // Delta from this root to the root at mid-stance. Rotate the
      // *whole* footprint around the post, including its toe heading.
      const u=(phase+(diagonal?.25:.75))%1,swing=Math.max(0,2*u-1);
      let reach=stride*(.25-u+ease(swing));
      let lift=Math.sin(Math.PI*swing)**2*ease(phase*6);
      let angle=0;
      if(stopped){
        const settle=ease((t/(PLANT/2))-(u>=.5?0:1));
        reach*=1-settle;
        lift=lift*(1-settle)+.42*Math.sin(Math.PI*settle);
        if(pivot){
          // Six alternating steps. Each planted diagonal holds the
          // bearing halfway between its last and next transfers.
          const step=pivot*6,first=diagonal?0:1;
          const k=first+2*Math.max(0,Math.min(2,Math.floor((step-first)/2)));
          const weight=transfer(step-k);
          const a=k<2?0:k-.5,b=k>=4?6:k+1.5;
          angle=dir*(a+(b-a)*weight-step)*Math.PI/6;
          lift=.79*Math.sin(Math.PI*weight);
        }
      }
      const delta=r?dir*reach/r:0;
      angle+=delta;
      const cos=Math.cos(angle),sin=Math.sin(angle),x=hip.position.x,z=hip.position.z;
      goal.set(cos*x+sin*z+dir*r*(1-Math.cos(delta)),0,
        cos*z-sin*x+(r?dir*r*Math.sin(delta):reach));
      goal.y=goal.x*across+goal.z*along+ankleY+lift*(front?.113:.088);
      goal.sub(j.Pelvis.position).applyQuaternion(inverse);
      solve(hip,knee,ankle,goal,length,front?1:-1);
      ankle.rotateY(angle);
      ankle.scale.y=1.2;
      toe.rotation.x=.26*lift;
      planted[ankle.name]=lift<EPS;
    }
  }
  return {reset,update};
}

const point=new Vector3();
export function fitOrbitBoxes(e:Enemy){
  const m=e.mind,p=e.group.position,[body,nose]=m.lastTips;
  e.visual.joints.Back.getWorldPosition(point);
  e.box.min.set(point.x-LID,p.y,point.z-LID);
  e.box.max.set(point.x+LID,point.y,point.z+LID);
  body.lerpVectors(p,point,.4);
  e.visual.joints.Head.getWorldPosition(nose);
  m.contactBox.min.set(body.x-CORE,p.y+.09,body.z-CORE);
  m.contactBox.max.set(body.x+CORE,point.y-.18,body.z+CORE);
  m.contactBox.expandByPoint(point.copy(nose).addScalar(NOSE));
  m.contactBox.expandByPoint(point.copy(nose).addScalar(-NOSE));
  m.targetBox.union(e.box).union(m.contactBox);
}

export function touchesOrbit(e:Enemy,hurt:Box3){
  const m=e.mind,[body,nose]=m.lastTips;
  if(!m.contactBox.intersectsBox(hurt))return false;
  const dx=Math.max(0,hurt.min.x-body.x,body.x-hurt.max.x);
  const dz=Math.max(0,hurt.min.z-body.z,body.z-hurt.max.z);
  return dx*dx+dz*dz<=CORE*CORE||hurt.distanceToPoint(nose)<=NOSE;
}

/** Clip to the same vertical toe band as other moving tops. In the
 * relative frame the sole is stationary. A round lid can meet either
 * a flat edge or a corner of that square, never its padded AABB alone. */
export function orbitTopTime(e:Enemy,before:Vector3,after:Vector3,sole:number,depth:number){
  const box=e.box,old=e.mind.previousBox.isEmpty()?box:e.mind.previousBox;
  const a=before.y-old.max.y,b=after.y-box.max.y;
  if(box.isEmpty()||after.y>=before.y||a< -depth-EPS||b>.05+EPS||b>=a)return Infinity;
  const start=Math.max(0,(a-.05-EPS)/(a-b)),end=Math.min(1,(a+depth+EPS)/(a-b));
  const x=before.x-old.min.x-LID,z=before.z-old.min.z-LID;
  const dx=after.x-box.min.x-LID-x,dz=after.z-box.min.z-LID-z;
  const plane=Math.max(0,Math.min(1,a/(a-b))), r=LID+EPS, side=sole+r;
  const u=Math.max(0,Math.abs(x+dx*plane)-sole),v=Math.max(0,Math.abs(z+dz*plane)-sole);
  if(u*u+v*v<=r*r)return plane;

  // A toe can catch the edge just before leaving or just after crossing
  // the plane. Choose the closest valid time on the rounded rectangle.
  const d=dx*dx+dz*dz;
  if(d<EPS*EPS)return Infinity;
  let best=Infinity;
  for(let i=-1;i<=1;i+=2){
    const tx=(i*side-x)/dx,tz=(i*side-z)/dz;
    if(tx>=start&&tx<=end&&Math.abs(z+dz*tx)<=sole&&Math.abs(tx-plane)<Math.abs(best-plane))best=tx;
    if(tz>=start&&tz<=end&&Math.abs(x+dx*tz)<=sole&&Math.abs(tz-plane)<Math.abs(best-plane))best=tz;
    for(let k=-1;k<=1;k+=2){
      const cx=x-i*sole,cz=z-k*sole,along=-(cx*dx+cz*dz)/d;
      const distanceSq=(cx+dx*along)**2+(cz+dz*along)**2;
      if(distanceSq>r*r)continue;
      const half=Math.sqrt((r*r-distanceSq)/d);
      const t=Math.max(along-half,Math.min(along+half,plane));
      if(t>=start&&t<=end&&Math.abs(t-plane)<Math.abs(best-plane))best=t;
    }
  }
  return best;
}
