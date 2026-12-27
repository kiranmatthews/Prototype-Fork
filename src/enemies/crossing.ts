import { Quaternion, Vector3, type Box3 } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, hazard, light, metal, shell, type Joint, type Joints, type Part } from './proxy';
import { enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

const {size:[width,height]}=ENEMY_ROSTER.crossing;
const cars=['Front','Middle','Rear'] as const, sides=['Left','Right'] as const;
const hitches=['FrontHitch','RearHitch'] as const;
const pitch=.785, halfWidth=.46, halfLength=.35, shoulder=.755, ridge=.38;
const TURN=.6, PLANT=.12, STRIDE=.78, CELL=.28, EPS=1e-8;
// Reserve turning clearance before arriving at a wall, even if the
// straight-facing nose could have travelled a little farther.
const radius=1.28*width;
type World=Pick<Level,'walls'|'crates'|'nearbyFloorY'>;

class Lane {
  readonly next=new Vector3();
  readonly grade=new Vector3();
  readonly nextGrade=new Vector3();
  remaining=0;
  along=0;
  across=0;
}
const lanes=new WeakMap<Joints,Lane>();

function overlaps(box:Box3,p:Vector3){
  if(box.max.y<=p.y+.02||box.min.y>=p.y+height)return false;
  const x=Math.max(box.min.x-p.x,0,p.x-box.max.x),z=Math.max(box.min.z-p.z,0,p.z-box.max.z);
  return x*x+z*z<radius*radius;
}
function blocked(world:World,p:Vector3){
  for(const wall of world.walls)if(overlaps(wall,p))return true;
  for(const crate of world.crates)if(crate.alive&&!crate.pending&&overlaps(crate.box,p))return true;
  return false;
}

// Sample a strip ahead of the leading feet, at most once per cell of
// travel. The two outer samples also locate the floor under a banked gait.
function probe(e:Enemy,world:World,lane:Lane,dir:number){
  const k=e.axis??'x', side=k==='x'?'z':'x', p=e.group.position;
  const d=Math.min(CELL,dir>0?e.x1-p[k]:p[k]-e.x0);
  if(d<EPS)return false;
  const q=lane.next.copy(p);
  q[k]+=dir*d;
  if(blocked(world,q))return false;
  if(e.aloft)return true;
  const y=world.nearbyFloorY(q.x,q.z,p.y);
  if(y===null||Math.abs(y-p.y)>.105)return false;
  const fore=dir*radius, span=.47*width;
  q[k]+=fore; q[side]+=span;
  const a=world.nearbyFloorY(q.x,q.z,y);
  q[side]-=2*span;
  const b=world.nearbyFloorY(q.x,q.z,y);
  q[k]=p[k]+dir*d; q[side]=p[side];
  if(a===null||b===null)return false;
  const slope=lane.nextGrade;
  slope[k]=(.5*(a+b)-y)/fore;
  slope[side]=(a-b)/(2*span);
  if(slope.lengthSq()>.30**2)return false;
  q.y=y;
  return true;
}

const trial=new Vector3();
function canTurn(e:Enemy,world:World,lane:Lane){
  if(!probe(e,world,lane,-e.dir))return false;
  if(e.aloft)return true;
  // The straight path may be wide enough for the feet but too narrow
  // to turn across. Test the two extremes only on arrival at a stop.
  const side=e.axis==='z'?'x':'z',p=e.group.position;
  for(const sign of [-1,1]){
    trial.copy(p)[side]+=sign*radius;
    const y=world.nearbyFloorY(trial.x,trial.z,p.y);
    if(y===null||Math.abs(y-p.y-sign*lane.grade[side]*radius)>.20)return false;
  }
  return true;
}

function move(e:Enemy,world:World,lane:Lane,distance:number){
  const p=e.group.position,k=e.axis??'x';
  while(distance>EPS){
    if(lane.remaining<=EPS){
      if(!probe(e,world,lane,e.dir))return false;
      lane.remaining=Math.abs(lane.next[k]-p[k]);
    }
    const step=Math.min(distance,lane.remaining),u=step/lane.remaining;
    trial.lerpVectors(p,lane.next,u);
    if(blocked(world,trial))return false;
    p.copy(trial);
    e.baseY=p.y;
    lane.grade.lerp(lane.nextGrade,u);
    e.mind.pathPhase+=step;
    lane.remaining-=step;
    distance-=step;
  }
  return true;
}

// Ease the first and last transfers. The tripods trade support at an
// even cadence through the middle of the half turn.
function pivot(time:number){
  const u=Math.max(0,Math.min(1,(time-PLANT)/(TURN-PLANT)));
  return u<.1?u*u/.18:u>.9?1-(1-u)**2/.18:(u-.05)/.9;
}

/** Every car is dangerous even while stationary. A blocked lane can
 * reopen after a crate breaks. Never aim at or turn towards the player. */
export function stepCrossing(e:Enemy,world:World,dt:number){
  const m=e.mind,j=e.visual.joints;
  const lane=m.firstPass?new Lane():lanes.get(j)!;
  if(m.firstPass){
    lanes.set(j,lane);
    m.firstPass=false;
    if(probe(e,world,lane,e.dir))lane.grade.copy(lane.nextGrade);
  }
  e.spinKill=e.stompKill=e.meleeKill=e.slamKill=e.spinRecoil=false;
  e.touchHurt=true;
  if(dt>0){
    e.stateT+=dt;
    if(e.state==='turn'){
      if(e.stateT>=TURN-EPS){
        e.dir=-e.dir;
        m.pathPhase=0;
        enter(e,'patrol');
      }
    }else if(e.speed>0&&e.x1-e.x0>EPS&&(e.state!=='wait'||
        Math.floor(e.stateT*4+EPS)>Math.floor((e.stateT-dt)*4+EPS))){
      if(e.state==='wait')m.pathPhase=0;
      if(move(e,world,lane,e.speed*dt)){
        if(e.state==='wait')enter(e,'patrol');
      }else{
        lane.remaining=0;
        if(canTurn(e,world,lane))enter(e,'turn');
        else if(e.state!=='wait')enter(e,'wait');
      }
    }
  }
  const yaw=(e.axis==='z'?0:Math.PI/2)+(e.dir<0?Math.PI:0)+(e.state==='turn'?Math.PI*pivot(e.stateT):0);
  e.group.rotation.y=yaw;
  const s=Math.sin(yaw),c=Math.cos(yaw);
  lane.along=lane.grade.x*s+lane.grade.z*c;
  lane.across=lane.grade.x*c-lane.grade.z*s;
}

/** Three independently sprung cars with telescoping couplers and six
 * hydraulic legs. A diamond buried to its centre leaves a triangular
 * red cutting edge across each roof. All surfaces share one skin. */
export function buildCrossing(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const blade=Math.SQRT2*(1-shoulder)*h;
  for(const [i,name] of cars.entries()){
    const end=1-i;
    const car=joint(name,j.Root,0,0,end*pitch*w);
    const bellows=joint(name+'Bellows',car,0,.55*h);
    part(bellows,'box',frame,[.72*w,.31*h,.56*w],[0,-.155*h,0]);
    part(bellows,'box',metal,[.77*w,.11*h,.60*w],[0,-.22*h,0]);
    part(car,'box',frame,[2*halfWidth*w,.24*h,2*halfLength*w],[0,.57*h,0]);
    part(car,'box',hazard,[2*halfWidth*w,.085*h,2*halfLength*w],[0,(shoulder-.0425)*h,0]);
    part(car,'box',hazard,[2*ridge*w,blade,blade],[0,shoulder*h,0],Math.PI/4);
    if(end){
      const hitch=joint(name+'Hitch',j.Root,0,.43*h,end*pitch*w/2);
      part(hitch,'box',metal,[.54*w,.24*h,.34*w]);
      part(hitch,'box',frame,[.59*w,.285*h,.05*w]);
      part(car,'box',end>0?light:hazard,[.55*w,.067*h,.025*w],[0,.565*h,end*halfLength*w]);
    }
    for(const side of sides){
      const sign=side==='Left'?1:-1;
      for(const d of [-1,1]){
        part(car,'box',shell,[.02*w,.057*h,.18*w],[sign*halfWidth*w,(.56+d*.05)*h,0],d*.61);
      }
      const id=name+side;
      const hip=joint(id+'Hip',car,sign*.41*w,.42*h);
      part(hip,'box',frame,[.16*w,.18*h,.15*w],[0,-.068*h,0]);
      const ram=joint(id+'Ram',hip);
      part(ram,'pin',metal,[.098*w,.36*h,.098*w],[0,-.18*h,0]);
      const ankle=joint(id+'Ankle',hip,0,-.36*h);
      part(ankle,'box',frame,[.18*w,.12*h,.215*w]);
      part(ankle,'box',hazard,[.182*w,.047*h,.218*w],[0,.009*h,0]);
    }
  }
}

const up=new Vector3(0,1,0),down=new Vector3(0,-1,0),normal=new Vector3(),leg=new Vector3();
const inverse=new Quaternion(),sole=new Quaternion();

export function poseCrossing(j:Joints,f:EnemyAnimationFrame,planted:Record<string,boolean>){
  const lane=lanes.get(j),w=width,h=height;
  const across=lane?.across??0,along=lane?.along??0;
  normal.set(-across,1,-along);
  const ankleY=.06*h*normal.length();
  sole.setFromUnitVectors(up,normal.normalize());
  const t=f.stateTime,turn=f.state==='turn',stopped=turn||f.state==='wait';
  const travel=f.flight??t*f.speed,phase=travel/STRIDE;
  const spin=turn?pivot(t):0,bend=Math.sin(Math.PI*spin);
  const drive=ease(phase*4)*(stopped?1-ease(t/PLANT):1);
  for(const [i,name] of cars.entries()){
    const end=1-i,car=j[name],bellows=j[name+'Bellows'];
    const load=stopped?enemyElasticPulse(t-i*.04,.39):0;
    const flexion=flex.walk[0]*Math.sin(phase*4*Math.PI-i*.95)*drive+flex.impulse[0]*load;
    const gap=w*(pitch-.035*bend+.021*load);
    car.position.set(0,end*gap*along,end*gap);
    car.rotation.y=end*.08*bend;
    inverse.copy(car.quaternion).invert();
    bellows.scale.set(1-.4*flexion,1+flexion,1-.4*flexion);
    if(end){
      const hitch=j[name+'Hitch'];
      hitch.position.set(0,.43*h+car.position.y/2,car.position.z/2);
      hitch.scale.z=gap/(pitch*w);
    }
    for(const side of sides){
      const id=name+side,hip=j[id+'Hip'],ankle=j[id+'Ankle'];
      const first=(side==='Left')!==(i===1),u=(phase+(first?.25:.75))%1;
      const swing=Math.max(0,2*u-1);
      let reach=STRIDE*(.25-u+ease(swing)),lift=Math.sin(Math.PI*swing)**2*ease(phase*4),angle=0;
      if(stopped){
        const settle=ease(2*t/PLANT-(u>=.5?0:1));
        reach*=1-settle;
        lift=lift*(1-settle)+.48*Math.sin(Math.PI*settle);
      }
      if(spin>0){
        // Swing one tripod, holding the other tripod's bearing in world
        // space until its next transfer. Each sole lands flat.
        const step=spin*8,offset=first?0:1;
        const k=offset+2*Math.max(0,Math.min(3,Math.floor((step-offset)/2)));
        const a=k<=1?0:k-.5,b=k>=6?8:k+1.5,v=ease(step-k);
        angle=(a+(b-a)*v-step)*Math.PI/8;
        lift=.88*Math.sin(Math.PI*v);
      }
      const x=hip.position.x,z=end*pitch*w+reach,c=Math.cos(angle),s=Math.sin(angle);
      leg.set(c*x+s*z,0,c*z-s*x);
      leg.y=ankleY+leg.x*across+leg.z*along+.11*h*lift;
      leg.sub(car.position).applyQuaternion(inverse).sub(hip.position);
      const length=leg.length();
      hip.quaternion.setFromUnitVectors(down,leg.normalize());
      j[id+'Ram'].scale.y=length/(.36*h);
      ankle.position.y=-length;
      ankle.quaternion.copy(hip.quaternion).invert().multiply(inverse).multiply(sole);
      ankle.rotateY(angle);
      planted[ankle.name]=lift<EPS;
    }
  }
}

const corner=new Vector3();
export function fitCrossingBoxes(e:Enemy){
  const j=e.visual.joints,box=e.box.makeEmpty();
  j.Root.updateWorldMatrix(true,false);
  for(const name of cars){
    const car=j[name];
    car.updateWorldMatrix(false,false);
    const a=car.matrixWorld.elements;
    const dx=width*(Math.abs(a[0])*halfWidth+Math.abs(a[8])*halfLength);
    const dz=width*(Math.abs(a[2])*halfWidth+Math.abs(a[10])*halfLength);
    box.expandByPoint(corner.set(a[12]-dx,a[13],a[14]-dz));
    box.expandByPoint(corner.set(a[12]+dx,a[13]+height,a[14]+dz));
  }
  e.mind.contactBox.copy(box);
  e.mind.targetBox.makeEmpty();
}

/** The player has a rounded core. Test each oriented car at sole height,
 * narrowing the two 45-degree faces all the way to the visible ridge. */
export function touchesCrossing(e:Enemy,hurt:Box3){
  if(!hurt.intersectsBox(e.mind.contactBox))return false;
  const j=e.visual.joints,r=(hurt.max.x-hurt.min.x)/2;
  hurt.getCenter(corner);
  for(const name of cars){
    const a=j[name].matrixWorld.elements;
    const y=hurt.min.y-a[13];
    if(y>=height||hurt.max.y<=a[13])continue;
    const x=corner.x-a[12],z=corner.z-a[14];
    const high=y>shoulder*height;
    const dx=Math.max(0,Math.abs(x*a[0]+z*a[2])-width*(high?ridge:halfWidth));
    const dz=Math.max(0,Math.abs(x*a[8]+z*a[10])-(high?height-y:width*halfLength));
    if(dx*dx+dz*dz<=r*r)return true;
  }
  // A slim core in the seam can touch the coupler. Leave the air over
  // it clear, including the space between neighbouring ridge faces.
  const m=j.Root.matrixWorld.elements,x=corner.x-m[12],z=corner.z-m[14];
  const across=Math.abs(x*m[0]+z*m[2]),along=x*m[8]+z*m[10];
  for(const name of hitches){
    const hitch=j[name],y=m[13]+hitch.position.y;
    if(hurt.min.y>=y+.1425*height||hurt.max.y<=y-.1425*height)continue;
    const offset=Math.abs(along-hitch.position.z);
    let dx=Math.max(0,across-.295*width),dz=Math.max(0,offset-.025*width*hitch.scale.z);
    if(dx*dx+dz*dz<=r*r)return true;
    if(hurt.min.y>=y+.12*height||hurt.max.y<=y-.12*height)continue;
    dx=Math.max(0,across-.27*width);
    dz=Math.max(0,offset-.17*width*hitch.scale.z);
    if(dx*dx+dz*dz<=r*r)return true;
  }
  return false;
}
