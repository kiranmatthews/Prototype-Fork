import { Box3, MathUtils, Vector3 } from 'three';
import type { Enemy, Level } from '../level';
import { TUNING } from '../tuning';
import { ENEMY_ROSTER } from './catalog';
import { enemyFacing, shortestTurn, type EnemyFacing } from './direction';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, hazard, light, metal, pad, shell, tool, type Joint, type Joints, type Part } from './proxy';
import { enter, sees } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'enemyTargetLive'|'enemyTargetBoard'|'enemyBoardVelocity'|'playerPos'|
  'enemyTargetGrounded'|'laneDirAt'|'nearbyFloorY'|'projectilePathBlocked'|'walls'|'crates'|'isLaneGuide'>;
const {size:[width,height]}=ENEMY_ROSTER.roadblock;
const {clamp,lerp}=MathUtils;
const WIND=.55, EXTEND=.3, HOLD=1, RETRACT=.25, REST=.9, EPS=1e-6;
export const BARRIER_SIGHT=40, BARRIER_WIDTH=6, BARRIER_SLIDE=2.3;
const OFFSET=.39, DEPTH=.17, LOW=.06, HIGH=.46, FOLDED=.54, REACH=1.76;
const point=new Vector3(), wheel=new Vector3(), hub=new Vector3();
const up=new Vector3(0,1,0), normal=new Vector3();

/** Measure gain along the board, so steering into a bend is not mistaken
 * for acceleration. A push from rest tops out at cruise. Holding a charge
 * can continue to accelerate beyond that, but a downhill entry can already
 * be faster than either limit. Never predict that it slows to the cap. */
function leadTime(e:Enemy,world:World,dt:number,seconds:number){
  const v=world.enemyBoardVelocity,speed=v.length();
  if(e.state!=='track'||!world.enemyTargetGrounded)return seconds;
  const {chargeBoost,chargeDecay,cruiseSpeed,maxSpeed}=TUNING;
  // The final pickup tick can be a partial step. Its reduced gain is
  // not evidence that a charge will continue past cruise.
  if(speed>=maxSpeed||Math.abs(speed-cruiseSpeed)<EPS)return seconds;
  const gain=clamp((speed-e.mind.velocity.length())/dt,0,Math.max(chargeBoost,chargeDecay));
  if(gain<EPS)return seconds;
  const push=speed<cruiseSpeed&&Math.abs(gain-chargeDecay)<Math.abs(gain-chargeBoost);
  const top=push?Math.min(cruiseSpeed,maxSpeed):maxSpeed;
  const ramp=clamp((top-speed)/gain,0,seconds);
  return seconds+gain*ramp*(seconds-.5*ramp)/speed;
}

/** Sight follows the riding line. The carriage, mark and collision stay on
 * the authored axis. On a bend the average of the two road tangents points
 * along the chord, so a rider following the road is still in the centre. */
function approach(e:Enemy,world:World,f:EnemyFacing,dt:number,wind:number){
  const {side,forward,sign}=f,home=e.homePosition!,p=e.group.position;
  const q=world.playerPos,v=world.enemyBoardVelocity;
  const front=(q[forward]-home[forward])*sign,lateral=q[side]-home[side];
  if(front<=OFFSET+.65||front**2+lateral**2>BARRIER_SIGHT**2||sign*v[forward]>=0||v.lengthSq()<4)return false;
  let distance=front-OFFSET,speed=-sign*v[forward],across=lateral,drift=v[side],lane=lateral;
  const end=world.laneDirAt(home.x,home.y,home.z);
  if(end&&-sign*end[forward]>.5){
    const start=world.laneDirAt(q.x,q.y,q.z);
    if(start&&-sign*start[forward]>0){
      const a=-(start[forward]+end[forward])*sign,b=start[side]+end[side],length=Math.hypot(a,b);
      speed=start.x*v.x+start.z*v.z;
      drift=sign*(start[side]*v[forward]-start[forward]*v[side]);
      across=(a*lateral+b*front)/length;
      distance=(a*front-b*lateral)/length-OFFSET/(-sign*end[forward]);
      lane=(across-OFFSET*end[side])/(-sign*end[forward]);
    }
  }
  if(speed<2||distance<=.65||Math.abs(across)>=BARRIER_WIDTH)return false;
  // A long, steep approach can start more than a storey higher. Only
  // extend sight on an actual road, never to a jump or a separate deck.
  const elevation=Math.abs(q.y-p.y);
  if(elevation>2.5){
    if(!world.enemyTargetGrounded||elevation>.36*distance)return false;
    point.lerpVectors(q,p,.5);
    if(world.nearbyFloorY(point.x,point.z,point.y)===null)return false;
  }
  if(!sees(e,world,BARRIER_SIGHT,Math.max(2.5,elevation),.64))return false;
  const forecast=leadTime(e,world,dt,wind+.42);
  if(e.state==='idle')enter(e,'track');
  e.mind.velocity.copy(v);
  const lead=clamp(drift*Math.min(.55,distance/speed),-1.4,1.4);
  const left=Math.max(e.x0,home[side]-BARRIER_SLIDE),right=Math.min(e.x1,home[side]+BARRIER_SLIDE);
  steer(e,world,f,clamp(home[side]+lane+lead,left,right),dt);
  if(distance<=.65+speed*forecast)commit(e,world,f);
  return true;
}

/** The tyres, warning stripe and buffers all use the same deck plane.
 * Opposing samples distinguish a continuous grade from a lip or kerb.
 * A parked carriage only needs this solve again after it moves. */
function fitDeck(e:Enemy,world:World){
  if(e.aloft)return;
  const p=e.group.position,r=width*.4;
  function slope(axis:'x'|'z'){
    point.copy(p)[axis]+=r;
    const a=world.nearbyFloorY(point.x,point.z,p.y);
    point[axis]-=2*r;
    const b=world.nearbyFloorY(point.x,point.z,p.y);
    if(a===null||b===null||Math.abs(a+b-2*p.y)>.04)return 0;
    return clamp((a-b)/(2*r),-.35,.35);
  }
  const deck=e.footing??={normal:up.clone(),home:up.clone()};
  deck.normal.set(-slope('x'),1,-slope('z')).normalize();
  if(p.equals(e.homePosition!))deck.home.copy(deck.normal);
}

function rise(e:Enemy,f:EnemyFacing,d:number,front:number){
  const n=e.footing?.normal??up;
  return -(n[f.side]*d+n[f.forward]*f.sign*front)/n.y;
}

// Check against the grade rather than the height at the pivot. A straight
// bar may follow a bank, but cannot bridge missing ground or cut a step.
function supported(e:Enemy,world:World,f:EnemyFacing,d:number,front:number){
  if(e.aloft)return true;
  point.copy(e.group.position);
  point[f.side]+=d;
  point[f.forward]+=front*f.sign;
  point.y+=rise(e,f,d,front);
  const y=world.nearbyFloorY(point.x,point.z,point.y);
  return y!==null&&Math.abs(y-point.y)<.06;
}

const sweep=new Box3();
function blocked(world:World){
  // Even the folded bar can span both guides on a side-view deck.
  for(const wall of world.walls)if(wall.intersectsBox(sweep)&&!world.isLaneGuide(wall))return true;
  for(const c of world.crates)if(c.alive&&!c.pending&&c.box.intersectsBox(sweep))return true;
  return false;
}

function steer(e:Enemy,world:World,f:EnemyFacing,lane:number,dt:number){
  const p=e.group.position,k=f.side,base=p.y;
  const delta=clamp(lane-p[k],-e.speed*dt,e.speed*dt);
  if(Math.abs(delta)<EPS)return;
  const r=width/2, edge=delta+Math.sign(delta)*r;
  sweep.min.copy(p).addScalar(-r).setY(p.y+.02);
  sweep.max.copy(p).addScalar(r).setY(p.y+height);
  sweep.min[k]+=Math.min(0,delta);
  sweep.max[k]+=Math.max(0,delta);
  if(blocked(world)||!supported(e,world,f,edge,-r)||!supported(e,world,f,edge,r))return;
  if(!e.aloft){
    point.copy(p)[k]+=delta;
    const y=world.nearbyFloorY(point.x,point.z,p.y);
    if(y===null||Math.abs(y-p.y)>.04)return;
    p.y=e.baseY=y;
  }
  p[k]+=delta;
  fitDeck(e,world);
  e.dir=Math.sign(delta);
  // Roll by distance along the deck. Crossing a bank covers more than
  // just the horizontal change in lane position.
  e.mind.pitch+=e.dir*f.sideSign*Math.hypot(delta,p.y-base);
}

// Each half can stop at its own kerb or obstruction. Clearing cover after
// commitment never makes the bar longer than the original ground mark.
function reach(e:Enemy,world:World,f:EnemyFacing,dir:number){
  const p=e.group.position,k=f.side;
  point.copy(p);
  point[f.forward]+=f.sign*OFFSET;
  const centre=p.y+rise(e,f,0,OFFSET);
  sweep.min.copy(point);
  sweep.max.copy(point);
  sweep.min[f.forward]-=DEPTH;
  sweep.max[f.forward]+=DEPTH;
  let length=0;
  for(let i=0;i<=8;i++){
    const d=FOLDED+(REACH-FOLDED)*i/8;
    const y=p.y+rise(e,f,dir*d,OFFSET);
    sweep.min.y=Math.min(y,centre)+LOW;
    sweep.max.y=Math.max(y,centre)+HIGH;
    (dir>0?sweep.max:sweep.min)[k]=p[k]+dir*d;
    if(blocked(world)||!supported(e,world,f,dir*d,OFFSET-DEPTH)||!supported(e,world,f,dir*d,OFFSET+DEPTH))break;
    length=d;
  }
  return length;
}

function commit(e:Enemy,world:World,f:EnemyFacing){
  const m=e.mind,p=e.group.position;
  if(!supported(e,world,f,0,0)||!supported(e,world,f,0,OFFSET))return;
  const left=-f.sideSign*reach(e,world,f,-f.sideSign),right=f.sideSign*reach(e,world,f,f.sideSign);
  if(!left||!right)return;
  m.origin.copy(p);
  m.origin[f.forward]+=f.sign*OFFSET;
  m.target.copy(m.origin);
  m.origin[f.side]+=left;
  m.origin.y+=rise(e,f,left,OFFSET);
  m.target[f.side]+=right;
  m.target.y+=rise(e,f,right,OFFSET);
  m.spent=false;
  enter(e,'lock');
}

function barBox(e:Enemy,box:Box3){
  const {forward}=enemyFacing(e);
  const {origin,target}=e.mind;
  box.set(origin,origin).expandByPoint(target);
  box.min.y+=LOW;
  box.max.y+=HIGH;
  box.min[forward]-=DEPTH;
  box.max[forward]+=DEPTH;
}

export function stepRoadblock(e:Enemy,world:World,dt:number){
  const f=enemyFacing(e),{forward,side,sign,sideSign}=f;
  const p=e.group.position,m=e.mind,home=e.homePosition![side],q=world.playerPos;
  const depth=(q[forward]-p[forward])*sign-OFFSET;
  const wind=Math.max(WIND,e.windup??0);
  const board=world.enemyTargetLive&&world.enemyTargetBoard&&!e.asleep;
  e.touchHurt=false;
  e.group.rotation.y=f.yaw;
  if(!e.footing)fitDeck(e,world);
  if(dt>0){
    e.stateT+=dt;
    if(e.state==='idle'||e.state==='track'){
      if(!board||!approach(e,world,f,dt,wind)){
        if(e.state==='track')enter(e,'idle');
        steer(e,world,f,home,dt);
      }
    }else if(e.state==='lock'||e.state==='block'){
      const release=e.state==='lock'&&e.stateT>=wind-EPS;
      barBox(e,sweep);
      let obstructed=blocked(world);
      // A moving floor can leave after the bar has opened. Probe the
      // centre and each outer half before keeping a live wheel contact.
      if(release||e.state==='block'){
        const a=m.origin[side]-p[side],b=m.target[side]-p[side];
        obstructed||=!supported(e,world,f,0,0)||!supported(e,world,f,0,OFFSET)||
          !supported(e,world,f,a,OFFSET)||!supported(e,world,f,b,OFFSET)||
          !supported(e,world,f,a/2,OFFSET)||!supported(e,world,f,b/2,OFFSET);
      }
      if(obstructed||release){
        const left=reach(e,world,f,-sideSign),right=reach(e,world,f,sideSign);
        obstructed||=(p[side]-m.origin[side])*sideSign>left+EPS||(m.target[side]-p[side])*sideSign>right+EPS;
        m.pathPhase=Math.max(FOLDED,Math.min(m.pathPhase,left));
        m.blades=Math.max(FOLDED,Math.min(m.blades,right));
      }
      if(!board||m.spent||depth<0||obstructed||e.state==='block'&&e.stateT>=HOLD-EPS){
        // Start from the last visible spring load and extension, even
        // when a dismount cuts the warning short by just one tick.
        m.velocity.set(m.pathPhase,m.velocity.y,m.blades);
        enter(e,'recover');
      }else if(release)enter(e,'block');
    }else if(e.state==='recover'){
      if(e.stateT>=RETRACT)steer(e,world,f,home,dt);
      if(e.stateT>=Math.max(RETRACT,e.recovery??REST)-EPS)enter(e,'idle');
    }
  }
  m.locked=e.state==='lock'||e.state==='block';
  if(m.locked){
    m.warning=e.state==='lock'?ease(e.stateT/wind):1-ease(e.stateT/.14);
    m.velocity.y=m.warning;
    const extension=e.state==='block'?1:ease((e.stateT-wind+EXTEND)/EXTEND);
    m.pathPhase=lerp(FOLDED,(p[side]-m.origin[side])*sideSign,extension);
    m.blades=lerp(FOLDED,(m.target[side]-p[side])*sideSign,extension);
  }else{
    const hold=e.state==='recover'?1-ease(e.stateT/RETRACT):0;
    m.warning=m.velocity.y*hold;
    m.pathPhase=lerp(FOLDED,m.velocity.x,hold);
    m.blades=lerp(FOLDED,m.velocity.z,hold);
  }
}

export function fitRoadblockBoxes(e:Enemy){
  if(e.state!=='block'||e.mind.spent||e.asleep||!e.alive){
    e.attackBox?.makeEmpty();
    return;
  }
  barBox(e,e.attackBox??=new Box3());
}

export function roadblockHits(e:Enemy,player:Box3,origin?:Vector3,
    world?:Pick<World,'projectilePathBlocked'>&Partial<Pick<World,'enemyTargetLive'|'enemyTargetBoard'>>){
  if(world?.enemyTargetLive===false||world?.enemyTargetBoard===false)return false;
  if(!e.alive||e.asleep||e.mind.spent||e.state!=='block'||!e.attackBox?.intersectsBox(player))return false;
  const f=enemyFacing(e),{forward,sign,side}=f,p=e.group.position;
  // A banked bar's enclosing box includes air above the low end. Only
  // test the section under the wheels, through the top of the deck
  // (18 cm above the pavement, 12 cm above the inset contact floor).
  const a=Math.max(player.min[side],e.attackBox.min[side]);
  const b=Math.min(player.max[side],e.attackBox.max[side]);
  const lo=p.y+rise(e,f,a-p[side],OFFSET),hi=p.y+rise(e,f,b-p[side],OFFSET);
  if(player.min.y>Math.max(lo,hi)+HIGH||player.min.y+.12<Math.min(lo,hi)+LOW)return false;
  hub.copy(p);
  hub[forward]+=sign*OFFSET;
  hub.y+=rise(e,f,0,OFFSET)+(HIGH+LOW)*.5;
  player.getCenter(wheel);
  wheel.y=player.min.y+.2;
  if(world?.projectilePathBlocked(hub,wheel))return false;
  if(origin){
    e.attackBox.clampPoint(wheel,origin);
    const y=p.y+rise(e,f,origin[side]-p[side],OFFSET);
    origin.y=clamp(wheel.y,y+LOW,y+HIGH);
  }
  return true;
}

const sides=['Left','Right'] as const;
const AXLE=.16;

/** The teal stomp plate stays level while the spring below it loads.
 * A pair of independent striped buffers slide out of the front housing. */
export function buildRoadblock(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const bed=joint('Bed',j.Root,0,.27,-.1);
  part(bed,'box',frame,[w*.92,.28,.68]);
  part(bed,'box',metal,[w*.97,.08,.68],[0,.135,0]);
  const crown=joint('Crown',j.Root,0,h);
  part(crown,'box',frame,[w,.115,w],[0,-.104,0]);
  part(crown,'box',pad,[w*.95,.075,w*.95],[0,-.0375,0]);
  part(crown,'box',light,[w*.51,.036,.014],[0,-.038,.476*w]);
  part(crown,'box',metal,[.73,.104,.65],[0,-.195,0]);
  const spring=joint('Spring',j.Root,0,.4);
  part(spring,'box',shell,[.91,.34,.79],[0,.17,0]);
  part(spring,'box',frame,[.84,.23,.13],[0,.176,.385]);
  const eye=joint('Eye',spring,0,.18,.46);
  part(eye,'pin',tool,[.22,.062,.22],[0,0,0],Math.PI/2);
  part(eye,'pin',light,[.125,.037,.125],[0,0,.04],Math.PI/2);
  const bumper=joint('Bumper',j.Root,0,(LOW+HIGH)*.5,OFFSET);
  part(bumper,'box',frame,[.86,.4,.30]);
  part(bumper,'box',hazard,[.76,.29,.024],[0,0,.15]);
  part(bumper,'box',light,[.59,.085,.016],[0,0,.162]);
  for(const side of sides){
    const s=side==='Left'?-1:1;
    const tyre=joint(side+'Wheel',j.Root,s*.34,AXLE,-.24);
    part(tyre,'pin',frame,[2*AXLE,.58,2*AXLE],[0,0,0],Math.PI/2);
    part(tyre,'pin',metal,[.21,.03,.21],[0,0,-.29],Math.PI/2);
    part(tyre,'box',tool,[.167,.045,.02],[0,0,-.31]);
    const rail=joint(side+'Rail',bumper,s*.37);
    part(rail,'box',frame,[1,HIGH-LOW-.012,.30],[s*.5,-.006,0]);
    part(rail,'box',tool,[1,.29,.02],[s*.5,0,.151]);
    for(let i=0;i<4;i++){
      const x=s*(i+.5)/4;
      part(rail,'box',tool,[.12,.012,.23],[x,.194,0]);
      const rib=joint(side+'Band'+i,rail,x,0,.162);
      rib.rotation.z=-s*.41;
      part(rib,'box',frame,[.095,.275,.016]);
    }
    const cap=joint(side+'Cap',bumper,s*(FOLDED-.08));
    part(cap,'box',hazard,[.16,HIGH-LOW,DEPTH*2]);
    part(cap,'box',light,[.085,.22,.015],[0,0,.17]);
  }
}

export function poseRoadblock(j:Joints,f:EnemyAnimationFrame){
  const t=f.stateTime,block=f.state==='block',recover=f.state==='recover';
  const wind=f.warning??0;
  const spring=block?-enemyElasticPulse(t,.38)*.55:recover?enemyElasticPulse(t,.32):0;
  const idle=(f.locked?0:recover?ease(t/RETRACT):1)*Math.sin(f.time*3.6);
  const stretch=flex.idle[0]*idle+flex.impulse[0]*(spring-1.45*wind);
  j.Spring.scale.set(1-.42*stretch,1+stretch,1-.42*stretch);
  j.Eye.position.x=f.state==='track'?clamp(shortestTurn(f.lookYaw??0),-.26,.26):idle*.09;
  j.Eye.scale.y=1+flex.impulse[1]*(spring-.65*wind);
  // Keep the crown level. Each tyre rolls on the plane, and each striped
  // rail tilts independently between the level housing and upright cap.
  const n=f.groundNormal??up,front=j.Root.getWorldDirection(point);
  const cross=(front.x*n.z-front.z*n.x)/n.y,along=-(front.x*n.x+front.z*n.z)/n.y;
  normal.set(-cross,1,-along).normalize();
  j.Bumper.position.y=(LOW+HIGH)*.5+along*OFFSET;
  for(const side of sides){
    const s=side==='Left'?-1:1;
    const length=Math.max(FOLDED,(s<0?f.flight:f.blades)??0);
    // A twelve-sided tyre rolls from vertex to vertex. Seat the
    // lowest point even when a pair of vertices straddle the axle.
    const wheel=j[side+'Wheel'],a=-(f.aimPitch??0)/AXLE,step=Math.PI/6;
    wheel.quaternion.setFromUnitVectors(up,normal);
    wheel.rotateZ(a);
    const seat=AXLE*Math.cos(a-Math.round(a/step)*step);
    wheel.position.y=cross*wheel.position.x+along*wheel.position.z+seat/normal.y;
    const rail=j[side+'Rail'],cap=j[side+'Cap'];
    rail.position.y=rail.position.x*cross;
    rail.rotation.z=Math.atan(cross);
    rail.scale.x=(length-.48)*Math.hypot(1,cross);
    cap.position.x=s*(length-.08);
    cap.position.y=cap.position.x*cross;
  }
}
