import { Box3, MathUtils, Vector3 } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyFacing, type EnemyFacing } from './direction';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, hazard, light, metal, pad, shell, tool, type Joint, type Joints, type Part } from './proxy';
import { enter, sees } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'enemyTargetLive'|'enemyTargetBoard'|'enemyBoardVelocity'|'playerPos'|
  'nearbyFloorY'|'projectilePathBlocked'|'walls'|'crates'|'isLaneGuide'>;
const {size:[width,height]}=ENEMY_ROSTER.roadblock;
const {clamp,lerp}=MathUtils;
const WIND=.55, EXTEND=.3, HOLD=1, RETRACT=.25, REST=.9, EPS=1e-6;
export const BARRIER_SIGHT=40, BARRIER_WIDTH=6, BARRIER_SLIDE=2.3;
const OFFSET=.39, DEPTH=.17, LOW=.06, HIGH=.46, FOLDED=.54, REACH=1.76;
const point=new Vector3(), wheel=new Vector3(), hub=new Vector3();

/** Check the leading corners of the carriage and both edges of the
 * extending bumper before publishing a line. */
function supported(e:Enemy,world:World,f:EnemyFacing,d:number,front:number){
  if(e.aloft)return true;
  point.copy(e.group.position);
  point[f.side]+=d;
  point[f.forward]+=front*f.sign;
  const y=world.nearbyFloorY(point.x,point.z,point.y);
  return y!==null&&Math.abs(y-point.y)<.12;
}

const sweep=new Box3();
function blocked(world:World){
  // Even the folded bar can span both guides on a side-view deck.
  for(const wall of world.walls)if(wall.intersectsBox(sweep)&&!world.isLaneGuide(wall))return true;
  for(const c of world.crates)if(c.alive&&!c.pending&&c.box.intersectsBox(sweep))return true;
  return false;
}

function steer(e:Enemy,world:World,f:EnemyFacing,lane:number,dt:number){
  const p=e.group.position,k=f.side;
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
  e.dir=Math.sign(delta);
}

// Each half can stop at its own kerb or obstruction. Clearing cover after
// commitment never makes the bar longer than the original ground mark.
function reach(e:Enemy,world:World,f:EnemyFacing,dir:number){
  const p=e.group.position,k=f.side;
  point.copy(p);
  point[f.forward]+=f.sign*OFFSET;
  sweep.min.copy(point).setY(p.y+LOW);
  sweep.max.copy(point).setY(p.y+HIGH);
  sweep.min[f.forward]-=DEPTH;
  sweep.max[f.forward]+=DEPTH;
  let length=FOLDED;
  for(let i=1;i<=8;i++){
    const d=FOLDED+(REACH-FOLDED)*i/8;
    (dir>0?sweep.max:sweep.min)[k]=p[k]+dir*d;
    if(blocked(world)||!supported(e,world,f,dir*d,OFFSET-DEPTH)||!supported(e,world,f,dir*d,OFFSET+DEPTH))break;
    length=d;
  }
  return length;
}

function commit(e:Enemy,world:World,f:EnemyFacing){
  const m=e.mind,p=e.group.position;
  m.origin.copy(p);
  m.origin[f.forward]+=f.sign*OFFSET;
  m.target.copy(m.origin);
  m.origin[f.side]-=f.sideSign*reach(e,world,f,-f.sideSign);
  m.target[f.side]+=f.sideSign*reach(e,world,f,f.sideSign);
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
  if(dt>0){
    e.stateT+=dt;
    if(e.state==='idle'||e.state==='track'){
      const v=world.enemyBoardVelocity;
      const speed=board?-sign*v[forward]:0;
      const track=speed>=2&&depth>.65&&Math.abs(q[side]-home)<BARRIER_WIDTH&&sees(e,world,BARRIER_SIGHT,2.5,.64);
      if(track){
        if(e.state==='idle')enter(e,'track');
        // Lead the lateral component of the actual board velocity. Bound
        // both the prediction and the slide so both outer lines stay open.
        const lead=clamp(v[side]*Math.min(.55,depth/speed),-1.4,1.4);
        const lane=clamp(q[side]+lead,Math.max(e.x0,home-BARRIER_SLIDE),Math.min(e.x1,home+BARRIER_SLIDE));
        steer(e,world,f,lane,dt);
        if(depth<=.65+speed*(wind+.42))commit(e,world,f);
      }else{
        if(e.state==='track')enter(e,'idle');
        steer(e,world,f,home,dt);
      }
    }else if(e.state==='lock'||e.state==='block'){
      const release=e.state==='lock'&&e.stateT>=wind-EPS;
      barBox(e,sweep);
      let obstructed=blocked(world);
      // Recheck the floor at deployment. Never extend through a new
      // obstacle or rearm if it disappears before the rider arrives.
      if(obstructed||release){
        const left=reach(e,world,f,-sideSign),right=reach(e,world,f,sideSign);
        obstructed||=(p[side]-m.origin[side])*sideSign>left+EPS||(m.target[side]-p[side])*sideSign>right+EPS;
        m.pathPhase=Math.min(m.pathPhase,left);
        m.blades=Math.min(m.blades,right);
      }
      if(!board||m.spent||depth<0||obstructed||e.state==='block'&&e.stateT>=HOLD-EPS){
        // Preserve the current extension on an interrupted windup.
        m.velocity.set(m.pathPhase,0,m.blades);
        enter(e,'recover');
      }else if(release)enter(e,'block');
    }else if(e.state==='recover'){
      if(e.stateT>=RETRACT)steer(e,world,f,home,dt);
      if(e.stateT>=Math.max(RETRACT,e.recovery??REST)-EPS)enter(e,'idle');
    }
  }
  m.locked=e.state==='lock'||e.state==='block';
  m.warning=e.state==='lock'?ease(e.stateT/wind):0;
  m.pitch=(p[side]-home)*sideSign;
  if(m.locked){
    const extension=e.state==='block'?1:ease((e.stateT-wind+EXTEND)/EXTEND);
    m.pathPhase=lerp(FOLDED,(p[side]-m.origin[side])*sideSign,extension);
    m.blades=lerp(FOLDED,(m.target[side]-p[side])*sideSign,extension);
  }else{
    const hold=e.state==='recover'?1-ease(e.stateT/RETRACT):0;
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
  const {forward,sign}=enemyFacing(e);
  hub.copy(e.group.position);
  hub[forward]+=sign*OFFSET;
  hub.y+=(HIGH+LOW)*.5;
  player.getCenter(wheel).setY(hub.y);
  if(world?.projectilePathBlocked(hub,wheel))return false;
  if(origin)e.attackBox.clampPoint(wheel,origin);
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
    part(rail,'box',frame,[1,.31,.24],[s*.5,0,0]);
    part(rail,'box',tool,[1,.24,.02],[s*.5,0,.123]);
    for(let i=0;i<4;i++){
      const rib=joint(side+'Band'+i,rail,s*(i+.5)/4,0,.14);
      rib.rotation.z=-s*.41;
      part(rib,'box',frame,[.095,.275,.024]);
    }
    const cap=joint(side+'Cap',bumper,s*(FOLDED-.08));
    part(cap,'box',hazard,[.16,HIGH-LOW,DEPTH*2]);
    part(cap,'box',light,[.085,.22,.015],[0,0,.17]);
  }
}

export function poseRoadblock(j:Joints,f:EnemyAnimationFrame){
  const t=f.stateTime,block=f.state==='block',recover=f.state==='recover';
  const wind=f.state==='lock'?ease(t/Math.max(WIND,f.windup??0)):block?1-ease(t/.14):0;
  const spring=block?enemyElasticPulse(t,.38):recover?enemyElasticPulse(t,.32):0;
  const idle=f.locked?0:Math.sin(f.time*3.6);
  const stretch=flex.idle[0]*idle+flex.impulse[0]*(spring-1.45*wind);
  j.Spring.scale.set(1-.42*stretch,1+stretch,1-.42*stretch);
  j.Eye.position.x=f.state==='track'?clamp(f.lookYaw??0,-.26,.26):idle*.09;
  j.Eye.scale.y=1+flex.impulse[1]*(spring-.65*wind);
  for(const side of sides){
    const s=side==='Left'?-1:1;
    const length=Math.max(FOLDED,(s<0?f.flight:f.blades)??0);
    // A twelve-sided tyre rolls from vertex to vertex. Seat the
    // lowest point even when a pair of vertices straddle the axle.
    const wheel=j[side+'Wheel'],a=-(f.aimPitch??0)/AXLE,step=Math.PI/6;
    wheel.rotation.z=a;
    wheel.position.y=AXLE*Math.cos(a-Math.round(a/step)*step);
    j[side+'Rail'].scale.x=length-.48;
    j[side+'Cap'].position.x=s*(length-.08);
  }
}
