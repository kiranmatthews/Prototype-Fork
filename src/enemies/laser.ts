import {Box3, Raycaster, Vector3, type Intersection} from 'three';
import type {Enemy, Level} from '../level';
import {ENEMY_ROSTER} from './catalog';
import {GUN} from './ranges';

export const LASER={lock:GUN.lock,charge:GUN.laserCharge,live:36/60,rest:74/60,pivot:GUN.pivot,radius:.14} as const;
const SIDES=12, EPS=1e-7;
const rim=Array.from({length:SIDES},()=>new Vector3());
const right=new Vector3(), up=new Vector3(), normal=new Vector3(), edge=new Vector3();
const basis=[new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)];
const axes=Array.from({length:4+3*SIDES/2},()=>({n:new Vector3(),speed:0,pad:0}));
const bounds=new Box3(), span=new Box3(), extent=new Vector3();
const centre=new Vector3(), half=new Vector3(), base=new Vector3(), sight=new Vector3();
const ray=new Raycaster(), hits:Intersection[]=[];

/** The twelve vertices of the rendered beam are also the profile swept
 * against cover and the player's hull. Cache the separating axes while
 * the bearing is fixed. All offsets are in metres from the beam centre. */
export function laserRim(d:Vector3){
  if(normal.equals(d))return rim;
  normal.copy(d);
  right.set(d.z,0,-d.x).normalize();
  up.crossVectors(d,right);
  extent.set(0,0,0);
  for(let i=0;i<SIDES;i++){
    const a=i*2*Math.PI/SIDES;
    const v=rim[i].copy(right).multiplyScalar(LASER.radius*Math.cos(a))
      .addScaledVector(up,LASER.radius*Math.sin(a));
    extent.max(v);
  }
  // Face normals of both shapes and all pairs of edge directions.
  // Opposite sides have the same projection, so half a turn suffices.
  for(let i=0;i<axes.length;i++){
    const axis=axes[i],n=axis.n;
    if(i<3)n.copy(basis[i]);
    else if(i===3)n.copy(d);
    else {
      const k=Math.floor((i-4)/3);
      edge.subVectors(rim[k+1],rim[k]);
      n.crossVectors(edge,basis[(i-4)%3]).normalize();
    }
    axis.speed=n.dot(d);
    axis.pad=0;
    for(let k=0;k<SIDES/2;k++)axis.pad=Math.max(axis.pad,Math.abs(n.dot(rim[k])));
  }
  return rim;
}

/** First distance along the ray at which its flat end touches the box.
 * A diagonal cannot reach into an empty corner of its enclosing AABB. */
function entry(box:Box3,start:Vector3,end:number){
  box.getCenter(centre).sub(start);
  box.getSize(half).multiplyScalar(.5);
  let near=0,far=end;
  for(const {n,speed,pad} of axes){
    const x=n.dot(centre);
    const r=Math.abs(n.x)*half.x+Math.abs(n.y)*half.y+Math.abs(n.z)*half.z+pad;
    if(Math.abs(speed)<EPS){
      if(Math.abs(x)>r+EPS)return Infinity;
    }else{
      const t=x/speed, length=r/Math.abs(speed);
      near=Math.max(near,t-length);
      far=Math.min(far,t+length);
      if(near>far+EPS)return Infinity;
    }
  }
  return near;
}

type Cover=Pick<Level,'walls'|'crates'|'groundMeshes'>;
function clearance(e:Enemy,world:Cover,end:number,cratesOnly=false,d=e.mind.velocity){
  laserRim(d);
  // Check from inside the turntable, so sliding cover over the lens
  // also blanks the light instead of starting it on the far side.
  base.copy(e.group.position).y+=LASER.pivot*ENEMY_ROSTER.burst.size[1];
  span.min.copy(base);
  span.max.copy(base);
  span.expandByPoint(centre.copy(base).addScaledVector(d,end)).expandByVector(extent);
  for(const c of world.crates)if(c.alive&&!c.pending&&c.box.intersectsBox(span))
    end=Math.min(end,entry(c.box,base,end));
  if(cratesOnly)return end;
  for(const box of world.walls)if(box.intersectsBox(span))
    end=Math.min(end,entry(box,base,end));

  // A ramp's enclosing box is not solid. Probe the actual surface, but
  // skip distant geometry and every deck entirely below the light.
  ray.ray.direction.copy(d);
  for(const mesh of world.groundMeshes){
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
    if(!span.intersectsBox(bounds)||entry(bounds,base,end)>=end)continue;
    for(let i=-1;i<SIDES;i++){
      ray.ray.origin.copy(base);
      if(i>=0)ray.ray.origin.add(rim[i]);
      ray.far=end;
      mesh.raycast(ray,hits);
      for(const hit of hits)end=Math.min(end,hit.distance);
      hits.length=0;
    }
  }
  return end;
}

/** Check the proposed line even while a 360° lens is still turning.
 * A crate grazing the outer rim can block an otherwise clear centre. */
export function laserHasSight(e:Enemy,world:Cover,pivot:Vector3,target:Vector3){
  const depth=sight.subVectors(target,pivot).length();
  return clearance(e,world,depth,false,sight.normalize())>=depth-EPS;
}

function setEnd(e:Enemy,end:number){
  const m=e.mind;
  m.pathPhase=end;
  m.target.copy(base).addScaledVector(m.velocity,end);
}

/** Lock commits both the direction and the warned reach. New cover can
 * shorten a live beam. Removing it cannot create an unannounced hit. */
export function traceLaser(e:Enemy,world:Cover & Pick<Level,'enemyMuzzle'>,limit:number){
  e.mind.origin.copy(world.enemyMuzzle(e));
  setEnd(e,clearance(e,world,limit));
}

export function laserVisible(e:Pick<Enemy,'state'|'mind'>){
  const m=e.mind;
  return (e.state==='charge'||e.state==='fire')&&
    centre.subVectors(m.target,m.origin).dot(m.velocity)>EPS;
}

export function fitLaserBox(e:Enemy){
  if(!e.alive||e.asleep||!e.mind.locked||e.state!=='fire'||!laserVisible(e)){
    e.attackBox?.makeEmpty();
    return;
  }
  const {origin,target,velocity}=e.mind;
  laserRim(velocity);
  const box=e.attackBox??=new Box3();
  box.set(origin,origin).expandByPoint(target).expandByVector(extent);
}

/** A crate can finish its move after the enemy tick. The inspector can
 * also move a wall while the simulation is stopped. Refit in place. */
export function reclipLaserCover(e:Enemy,world:Cover,cratesOnly=false){
  if(!e.alive||e.asleep||!laserVisible(e))return false;
  const end=clearance(e,world,e.mind.pathPhase,cratesOnly);
  if(end>=e.mind.pathPhase-EPS)return false;
  setEnd(e,end);
  fitLaserBox(e);
  return true;
}

export function laserHits(e:Enemy,player:Box3,origin?:Vector3){
  if(!e.alive||e.asleep||e.state!=='fire'||!e.mind.locked||!e.attackBox?.intersectsBox(player))return false;
  const m=e.mind;
  laserRim(m.velocity);
  const t=entry(player,m.origin,m.origin.distanceTo(m.target));
  if(!Number.isFinite(t))return false;
  origin?.copy(m.origin).addScaledVector(m.velocity,t);
  return true;
}
