import { frame, shell, metal, pad, hazard, tool, type Part, type Joint, type Joints } from './proxy';
import * as T from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyFacing, type EnemyFacing } from './direction';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'playerPos'|'enemyTargetLive'|'walls'|'crates'|'groundMeshes'>;
const HEIGHT=1.30, RADIUS=.10, REACH=5.6, SOCKET=ENEMY_ROSTER.cable.size[0]/2, LENGTH=REACH-SOCKET;
export { REACH as CABLE_REACH };
const WIND=.90, LIVE=1.35, RETRACT=.25, REST=1.10, EPS=1e-6;
const ray=new T.Raycaster(), bounds=new T.Box3(), hits:T.Intersection[]=[];

/** Clamp at the near face, even if a blocker moves right over the outlet. */
function limit(box:T.Box3,at:T.Vector3,facing:EnemyFacing,length:number){
  const {forward:axis,sign,side:cross}=facing;
  const near=sign>0?box.min[axis]-at[axis]:at[axis]-box.max[axis];
  const far=sign>0?box.max[axis]-at[axis]:at[axis]-box.min[axis];
  if(far< -SOCKET || near>length ||
      box.min.y>at.y+RADIUS || box.max.y<at.y-RADIUS ||
      box.min[cross]>at[cross]+RADIUS || box.max[cross]<at[cross]-RADIUS)return length;
  return Math.max(0,near);
}

function clipCrates(world:Pick<World,'crates'>,at:T.Vector3,facing:EnemyFacing,length:number){
  for(const crate of world.crates){
    if(crate.alive&&!crate.pending)length=limit(crate.box,at,facing,length);
  }
  return length;
}

/** Test moving cover against just the remaining strip. On a flat deck
 * nothing needs a triangle test. A raised or sloping deck can stop the wire. */
function clip(world:World,at:T.Vector3,facing:EnemyFacing,length:number){
  const {forward:axis,sign}=facing;
  length=clipCrates(world,at,facing,length);
  for(const box of world.walls)if(box.max.y>=at.y-RADIUS&&box.min.y<=at.y+RADIUS)
    length=limit(box,at,facing,length);
  ray.ray.origin.copy(at)[axis]-=sign*SOCKET;
  ray.ray.direction.set(0,0,0)[axis]=sign;
  for(const mesh of world.groundMeshes){
    if(length<=EPS)break;
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
    if(limit(bounds,at,facing,length)>=length)continue;
    ray.far=length+SOCKET;
    mesh.raycast(ray,hits);
    for(const hit of hits)length=Math.min(length,Math.max(0,hit.distance-SOCKET));
    hits.length=0;
  }
  return length;
}

function setStop(e:Enemy,length:number){
  const m=e.mind;
  const {forward,sign}=enemyFacing(e);
  m.pathPhase=length/LENGTH;
  m.target.copy(m.origin)[forward]+=sign*length;
}

/** Crates finish moving after enemies. Keep a falling box or a later
 * carrier in the same frame as the cable, including the rendered tip. */
export function reclipCableCrates(e:Enemy,world:Pick<World,'crates'>){
  if(!e.alive||!e.mind.pathPhase)return false;
  const span=e.mind.pathPhase*LENGTH;
  const length=clipCrates(world,e.mind.origin,enemyFacing(e),span);
  if(length>=span-EPS)return false;
  setStop(e,length);
  fitCableBox(e);
  return true;
}

/** Wake from either approach. At board cruise the player sees the full
 * warning and has another quarter second before reaching the wire. */
export function stepCable(e:Enemy,world:World,dt:number){
  const m=e.mind, p=e.group.position, player=world.playerPos, wind=e.windup??WIND;
  const facing=enemyFacing(e),{forward:axis,sign,side:cross,yaw}=facing;
  e.group.rotation.y=yaw;
  p.y=e.baseY;
  e.touchHurt=false;
  m.radius=0;
  m.origin.copy(p).y+=HEIGHT;
  m.origin[axis]+=sign*SOCKET;
  if(dt>0){
    const along=sign*(player[axis]-p[axis]);
    e.stateT+=dt;
    if(!world.enemyTargetLive||e.asleep)enter(e,'idle');
    else if(e.state==='charge'&&e.stateT>=wind-EPS)enter(e,'live');
    else if(e.state==='live'&&e.stateT>=LIVE-EPS)enter(e,'recover');
    else if(e.state==='recover'&&e.stateT>=Math.max(RETRACT,e.recovery??RETRACT+REST)-EPS)enter(e,'idle');
    if(e.state==='idle'&&world.enemyTargetLive&&!e.asleep&&Math.abs(player.y-p.y)<3.5&&
        Math.abs(player[cross]-p[cross])<=14&&along>=-1.5&&along<=REACH+1.5){
      m.pathPhase=1;
      enter(e,'charge');
    }
  }
  m.locked=e.state==='charge'||e.state==='live';
  m.warning=e.state==='charge'?ease(e.stateT/wind):0;
  // A broken crate cannot reveal more hot wire. Save any longer throw
  // until the next complete warning. The socket and hit box share this stop.
  let length=LENGTH*m.pathPhase;
  if(!m.locked&&!(e.state==='recover'&&e.stateT<RETRACT))length=0;
  else if(dt>0&&length>0)length=clip(world,m.origin,facing,length);
  setStop(e,length);
}

export function fitCableBox(e:Enemy){
  if(!e.alive||e.asleep||e.state!=='live'||e.mind.pathPhase<=EPS){
    e.attackBox?.makeEmpty();
    return;
  }
  const box=e.attackBox??=new T.Box3(), cross=enemyFacing(e).side;
  box.set(e.mind.origin,e.mind.origin).expandByPoint(e.mind.target);
  box.min[cross]-=RADIUS;box.max[cross]+=RADIUS;
  box.min.y-=RADIUS;box.max.y+=RADIUS;
}
const links=Array.from({length:16},(_,i)=>({guide:'Guide'+i,wire:'Wire'+i}));
const stride=LENGTH/links.length, drumRadius=.36, parked=-.23;

/** A fixed landing pad bridges a transverse winding drum. The drum and
 * brake can recoil independently of the outlet, foot and landing plane. */
export function buildCable(j:Joints,part:Part,w:number,h:number,joint:Joint){
  part(j.Root,'box',frame,[w,.17*h,w],[0,.085*h,0]);
  part(j.Root,'box',pad,[.96*w,.036*h,.96*w],[0,.17*h,0]);
  const yoke=joint('Yoke',j.Root,0,.52*h);
  const drum=joint('Drum',yoke);
  drum.rotation.z=Math.PI/2;
  part(drum,'pin',tool,[drumRadius*2,.57*w,drumRadius*2],[0,0,0]);
  for(const side of [-1,1]){
    part(yoke,'box',shell,[.15*w,.74*h,.36*w],[side*.39*w,0,-.18*w]);
    part(drum,'pin',frame,[.9*w,.1*w,.9*w],[0,side*.30*w,0]);
    part(drum,'pin',metal,[.67*w,.085*w,.67*w],[0,side*.48*w,0]);
    part(drum,'pin',frame,[.47*w,.09*w,.47*w],[0,side*.49*w,0]);
    part(drum,'pin',pad,[.24*w,.12*w,.24*w],[0,side*.49*w,0]);
    part(drum,'box',tool,[.17*w,.07*w,.09*w],[.225*w,side*.51*w,0]);
    const brake=joint(side>0?'LeftBrake':'RightBrake',yoke,side*.39*w,0,.34*w);
    part(brake,'box',shell,[.18*w,.53*h,.14*w],[0,0,0]);
    part(brake,'box',tool,[.185*w,.11*h,.15*w],[0,0,0]);
  }
  const lid=joint('Pad',j.Root,0,h);
  part(lid,'box',frame,[w,.18*h,.81*w],[0,-.13*h,-.05*w]);
  part(lid,'box',pad,[.93*w,.05*h,.77*w],[0,-.025*h,-.05*w]);
  const emitter=joint('Emitter',j.Root,0,HEIGHT);
  part(emitter,'pin',metal,[.32,.51,.32],[0,0,SOCKET-.255],Math.PI/2);
  part(emitter,'pin',tool,[.34,.09,.34],[0,0,SOCKET-.05],Math.PI/2);
  part(emitter,'pin',frame,[.25,.04,.25],[0,0,SOCKET-.02],Math.PI/2);
  const muzzle=joint('Muzzle',emitter,0,0,SOCKET);
  const end=joint('Terminal',muzzle);
  part(end,'pin',metal,[.17,.12,.17],[0,0,-.06],Math.PI/2);
  part(end,'pin',tool,[.19,.05,.19],[0,0,-.08],Math.PI/2);
  for(const {guide,wire} of links){
    const slack=joint(guide,muzzle,0,0,parked);
    part(slack,'pin',tool,[.085,.78*stride,.085],[0,0,0],Math.PI/2);
    const taut=joint(wire,muzzle,0,0,parked);
    part(taut,'pin',hazard,[2*RADIUS,stride,2*RADIUS],[0,0,0],Math.PI/2);
    part(taut,'box',0xffefad,[2*RADIUS,.046,stride],[0,0,0]);
  }
}

/** Feed fixed links from inside the socket. Gold dashes hang in a shallow
 * arc, then straighten. The red core carries a running highlight only
 * while conducting. There is never a damaging gap between the hot links. */
export function poseCable(j:Joints,f:EnemyAnimationFrame){
  const t=f.stateTime, wind=f.windup??WIND;
  const charge=f.state==='charge', live=f.state==='live', retract=f.state==='recover';
  const progress=charge?ease(t/(wind*.4)):live?1:retract?1-ease(t/RETRACT):0;
  const length=LENGTH*(f.flight??1)*progress;
  const tension=charge?ease((t/wind-7/9)*4.5):live?1:retract?1-ease(t/.09):0;
  const sag=.45*(1-tension)*length/LENGTH;
  const kick=enemyElasticPulse(t,live?.32:.38)*(live?1:retract?-.75:charge?.45:0);
  const compression=flex.impulse[0]*(kick-.45*tension);
  j.Drum.rotation.x=length/drumRadius-.74*tension+.32*kick;
  j.Drum.scale.set(1+.22*compression,1-.45*compression,1+.22*compression);
  j.LeftBrake.rotation.x=j.RightBrake.rotation.x=-.38*progress+.48*tension+.19*kick;
  j.Terminal.position.z=length;
  for(let i=0;i<links.length;i++){
    const a=j[links[i].guide], b=j[links[i].wire], tip=length-i*stride;
    const slot=tip-stride/2;
    b.position.z=live&&tip>EPS?slot:parked;
    b.rotation.z=live?Math.sin(t*15+i*.8)*1.4:0;
    if(live||tip<=EPS){
      a.position.set(0,0,parked);
      a.rotation.x=0;
      continue;
    }
    const u=Math.max(0,tip-stride)/length, v=tip/length;
    const y0=-4*sag*u*(1-u), y1=-4*sag*v*(1-v);
    a.position.set(0,(y0+y1)/2,slot);
    a.rotation.x=-Math.atan2(y1-y0,stride);
  }
}
