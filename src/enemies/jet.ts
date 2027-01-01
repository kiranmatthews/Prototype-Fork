import { Box3, Raycaster, Vector3, type Intersection } from 'three';
import type { Enemy, Level } from '../level';
import { enemyFacing } from './direction';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, shell, metal, pad, hazard, tool, light, type Joints, type Part, type Joint } from './proxy';
import { enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'walls'|'crates'|'groundMeshes'>;
type Cover=Pick<Level,'projectilePathBlocked'>&Partial<Pick<Level,'nearbyFloorY'>>;
const HEIGHT=.48, FOLDED=.62, OUTLET=1.05, REACH=5.8, RADIUS=.21;
export { REACH as JET_REACH, ARC as JET_ARC };
const ARC=39*Math.PI/180, WIND=.7, LIVE=1, STOP=.1, RETRACT=.32, CYCLE=3.2, EPS=1e-6;
// One extra link covers the handoff between the two partial end links.
const links=Array.from({length:13},(_,i)=>'Jet'+i);
const stride=(REACH-OUTLET)/(links.length-1);
const ray=new Raycaster(), bounds=new Box3(), hits:Intersection[]=[];
const base=new Vector3(), direction=new Vector3(), contact=new Vector3();

/** First overlap with a horizontal cylinder, in metres from its axis
 * origin. Project onto the two world axes, then along and across the
 * stream. At grazing height the available chord gets narrower. */
function entry(box:Box3,at:Vector3,d:Vector3,start:number,end:number,r:number){
  const dy=Math.max(0,box.min.y-at.y,at.y-box.max.y);
  if(dy>r)return Infinity;
  const s=d.x,c=d.z,u=Math.abs(s),v=Math.abs(c);
  const hx=(box.max.x-box.min.x)*.5,hz=(box.max.z-box.min.z)*.5;
  const x=box.min.x+hx-at.x,z=box.min.z+hz-at.z;
  const a=x*s+z*c, extent=hx*u+hz*v;
  let near=Math.max(start,a-extent),far=Math.min(end,a+extent);
  if(near>far)return Infinity;
  const half=Math.sqrt(r*r-dy*dy);
  if(Math.abs(x*c-z*s)>hx*v+hz*u+half)return Infinity;
  if(u>EPS){
    const cx=x*Math.sign(s), margin=hx+v*half;
    near=Math.max(near,(cx-margin)/u);
    far=Math.min(far,(cx+margin)/u);
  }
  if(v>EPS){
    const cz=z*Math.sign(c), margin=hz+u*half;
    near=Math.max(near,(cz-margin)/v);
    far=Math.min(far,(cz+margin)/v);
  }
  return near<=far?near:Infinity;
}

function aim(e:Enemy){
  base.copy(e.group.position).y+=HEIGHT;
  const yaw=e.group.rotation.y+e.mind.blades;
  direction.set(Math.sin(yaw),0,Math.cos(yaw));
}

function clipCrates(crates:World['crates'],end:number){
  for(const c of crates)if(c.alive&&!c.pending)
    end=Math.min(end,entry(c.box,base,direction,0,end,RADIUS));
  return end;
}

// Check the entire barrel path starting inside the bearing. A solid
// passing over the mouth can interrupt even an established stream.
function clip(world:World,end:number){
  end=clipCrates(world.crates,end);
  for(const wall of world.walls)if(wall.max.y>=base.y-RADIUS&&wall.min.y<=base.y+RADIUS)
    end=Math.min(end,entry(wall,base,direction,0,end,RADIUS));
  for(const mesh of world.groundMeshes){
    if(end<=FOLDED)break;
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
    if(entry(bounds,base,direction,0,end,RADIUS)>=end)continue;
    // An enclosing box is insufficient on a ramp. Check the centre and
    // four edges only for geometry rising into the current strip.
    ray.ray.direction.copy(direction);
    for(let i=0;i<5;i++){
      const offset=i%2?RADIUS:-RADIUS;
      ray.ray.origin.copy(base);
      if(i>2){
        ray.ray.origin.x+=offset*direction.z;
        ray.ray.origin.z-=offset*direction.x;
      }else if(i)ray.ray.origin.y+=offset;
      ray.far=end;
      mesh.raycast(ray,hits);
      for(const hit of hits)end=Math.min(end,hit.distance);
      hits.length=0;
    }
  }
  return end;
}

function extension(state:string,t:number){
  return state==='charge'?ease((t-.17)/.37):state==='live'?1:state==='recover'?1-ease(t/RETRACT):0;
}

function nozzle(state:string,t:number,end:number){
  return Math.min(Math.max(FOLDED,end),FOLDED+(OUTLET-FOLDED)*extension(state,t));
}

function setEnd(e:Enemy,end:number){
  const m=e.mind, outlet=nozzle(e.state,e.stateT,end);
  m.pathPhase=end;
  m.origin.copy(base).addScaledVector(direction,outlet);
  m.target.copy(base).addScaledVector(direction,end);
  m.locked=!e.asleep&&end>OUTLET+EPS;
}

/** The first centre crossing comes 1.20 s after wake. End stops hold
 * still for ignition and shutoff. Each return trip starts
 * with a fresh warning on the opposite stop, independent of the player. */
export function stepJet(e:Enemy,world:World,dt:number){
  const m=e.mind;
  e.group.rotation.y=enemyFacing(e).yaw;
  e.touchHurt=false;
  if(dt>0&&!e.asleep){
    if(e.state==='idle')enter(e,'charge');
    e.stateT+=dt;
    if(e.state==='charge'&&e.stateT>=WIND-EPS)enter(e,'live');
    else if(e.state==='live'&&e.stateT>=LIVE-EPS)enter(e,'recover');
    else if(e.state==='recover'&&e.stateT>=Math.max(.90,(e.cycle??CYCLE)-WIND-LIVE)-EPS){
      m.pathDirection*=-1;
      enter(e,'charge');
    }
  }
  const t=e.stateT,charge=e.state==='charge',live=e.state==='live';
  m.warning=charge?ease(t/WIND):0;
  m.blades=m.pathDirection*ARC*(charge?-ease(t/.30):live?2*ease((t-STOP)/(LIVE-2*STOP))-1:
    e.state==='recover'?1-ease((t-.23)/.42):0);
  aim(e);
  let end=m.pathPhase;
  if(!charge&&!live)end=e.state==='recover'&&t<RETRACT?Math.min(end,OUTLET):0;
  else if(dt>0){
    // The warning marks the unobstructed reach before ignition. Track it
    // separately from the extending flame, so breaking cover can expose
    // at most 20 cm on any live tick, even during the first six frames.
    m.jetClearance=clip(world,charge?REACH:Math.min(REACH,m.jetClearance+12*dt));
    const release=OUTLET+(REACH-OUTLET)*ease((LIVE-t)/STOP);
    const ignition=OUTLET+(REACH-OUTLET)*ease((t+dt)/STOP);
    end=charge?m.jetClearance:Math.min(ignition,release,m.jetClearance);
  }
  setEnd(e,end);
}

/** Re-evaluate the current displayed line after placing inspection cover.
 * Only shorten a live stream here. Newly clear space grows on the next
 * simulation tick, at the same rate as a crate lifting out of its path. */
export function reclipJetCover(e:Enemy,world:World){
  if(!e.alive||e.asleep||(e.state!=='live'&&e.state!=='charge'))return;
  aim(e);
  const m=e.mind;
  m.jetClearance=clip(world,e.state==='charge'?REACH:m.jetClearance);
  setEnd(e,e.state==='charge'?m.jetClearance:Math.min(m.jetClearance,m.pathPhase));
  fitJetBoxes(e);
}

/** Crates and cargo finish their move after the enemy step. Shorten
 * the displayed line and the damaging span together on that frame. */
export function reclipJetCrates(e:Enemy,world:Pick<World,'crates'>){
  if(!e.alive||e.asleep||(e.state!=='live'&&e.state!=='charge'))return false;
  aim(e);
  e.mind.jetClearance=clipCrates(world.crates,e.mind.jetClearance);
  const end=Math.min(e.mind.jetClearance,e.mind.pathPhase);
  if(end>=e.mind.pathPhase-EPS)return false;
  setEnd(e,end);
  fitJetBoxes(e);
  return true;
}

export function fitJetBoxes(e:Enemy){
  if(e.state!=='live'||!e.alive||!e.mind.locked||e.asleep){
    e.attackBox?.makeEmpty();
    return;
  }
  const {origin,target}=e.mind;
  const box=e.attackBox??=new Box3();
  direction.subVectors(target,origin).normalize();
  box.set(origin,origin).expandByPoint(target);
  box.expandByVector(contact.set(Math.abs(direction.z)*RADIUS,RADIUS,Math.abs(direction.x)*RADIUS));
}

const flow=(t:number)=>t*6%1;
const radius=(z:number)=>RADIUS*(1-.38*z/(REACH-OUTLET));
const inside=Math.cos(Math.PI/12);

/** At maximum angular speed the tip moves 25 cm per fixed tick. Test
 * only the current links against the 80 cm player core. Sweeping the
 * whole wedge would reach behind players who crossed the stream. */
export function jetHits(e:Enemy,player:Box3,origin?:Vector3,world?:Cover){
  const m=e.mind;
  if(!e.alive||e.asleep||e.state!=='live'||!m.locked||!e.attackBox?.intersectsBox(player))return false;
  const span=m.pathPhase-OUTLET,phase=flow(e.stateT);
  direction.subVectors(m.target,m.origin).normalize();
  for(let i=0;i<links.length;i++){
    const a=Math.max(0,(i+phase-1)*stride),b=Math.min(span,(i+phase)*stride);
    if(b<=a+EPS)continue;
    const at=entry(player,m.origin,direction,a,b,radius(a)*inside);
    if(at===Infinity)continue;
    contact.copy(m.origin).addScaledVector(direction,at);
    base.copy(e.group.position).y=contact.y;
    if(world?.projectilePathBlocked(base,contact))return false;
    origin?.copy(contact);
    return true;
  }
  return false;
}

/** Two pressure tanks and a sliding fire monitor on a turntable. The
 * square mount and cyan landing plate stay fixed while the pump works. */
export function buildJet(j:Joints,part:Part,w:number,h:number,joint:Joint){
  part(j.Root,'box',frame,[w,.14,w],[0,.07,0]);
  part(j.Root,'pin',metal,[.94*w,.12,.94*w],[0,.17,0]);
  const crown=joint('Crown',j.Root,0,h);
  part(crown,'pin',metal,[.31*w,.34,.31*w],[0,-.29,0]);
  part(crown,'box',frame,[w,.15,w],[0,-.125,0]);
  part(crown,'box',pad,[.94*w,.045,.94*w],[0,-.043,0]);
  part(crown,'pin',frame,[.6*w,.03,.6*w],[0,-.025,0]);
  part(crown,'pin',pad,[.39*w,.032,.39*w],[0,-.016,0]);
  const turn=joint('Turntable',j.Root,0,HEIGHT);
  part(turn,'pin',frame,[.68*w,.65,.68*w],[0,.04,0]);
  const pump=joint('Pump',turn,0,.28);
  part(pump,'pin',metal,[.52*w,.55,.52*w],[0,.275,0]);
  for(const y of [.075,.20,.325,.45]){
    part(pump,'pin',frame,[.63*w,.070,.63*w],[0,y,0]);
    part(pump,'pin',tool,[.64*w,.029,.64*w],[0,y,0]);
  }
  for(const side of [-1,1]){
    const tank=joint(side>0?'LeftTank':'RightTank',turn,side*.40,.28,-.17);
    part(tank,'pin',shell,[.39,.72,.39]);
    for(const end of [-1,1]){
      part(tank,'round',tool,[.39,.34,.39],[0,end*.34,0]);
      part(tank,'pin',frame,[.415,.10,.415],[0,end*.29,0]);
    }
  }
  const tube=joint('Sleeve',turn,0,0,FOLDED*.5);
  part(tube,'pin',metal,[.43,.54,.43],[0,0,-.22],Math.PI/2);
  part(tube,'pin',shell,[.49,.12,.49],[0,0,.03],Math.PI/2);
  const muzzle=joint('Muzzle',tube,0,0,FOLDED*.5);
  part(muzzle,'pin',frame,[.36,.52,.36],[0,0,-.26],Math.PI/2);
  part(muzzle,'pin',tool,[.55,.21,.55],[0,0,-.115],Math.PI/2);
  part(muzzle,'pin',frame,[.47,.16,.47],[0,0,-.08],Math.PI/2);
  for(const side of [-1,1]){
    const valve=joint(side>0?'LeftValve':'RightValve',muzzle,.27*side,0,-.16);
    part(valve,'box',shell,[.074,.33,.26],[0,0,.02]);
    part(valve,'box',tool,[.079,.34,.08],[0,0,.10]);
  }
  joint('Terminal',muzzle);
  for(const name of links){
    // Bind all links inside the socket, including on the exported rig.
    const spray=joint(name,muzzle,0,0,-.23);
    part(spray,'pin',hazard,[.30,.20,.30],[0,0,.10],Math.PI/2);
    part(spray,'pin',tool,[.302,.074,.302],[0,0,.116],Math.PI/2);
    part(spray,'pin',light,[.304,.022,.304],[0,0,.098],Math.PI/2);
  }
}

export function poseJet(j:Joints,f:EnemyAnimationFrame){
  const t=f.stateTime,state=f.state,live=state==='live';
  const load=extension(state,t);
  const kick=live?enemyElasticPulse(t,.32):state==='recover'?enemyElasticPulse(t-.18,.34):0;
  const pressure=state==='charge'?load:live?1-ease(t/.22):0;
  const flexion=flex.impulse[0]*(kick-.72*pressure);
  j.Pump.scale.set(1-.5*flexion,1+flexion,1-.5*flexion);
  j.LeftTank.rotation.z=-.29*load+.10*kick;
  j.RightTank.rotation.z=-j.LeftTank.rotation.z;
  j.Turntable.rotation.y=f.blades??0;
  const end=f.flight??REACH,reach=nozzle(state,t,end);
  j.Sleeve.position.z=j.Muzzle.position.z=reach*.5;
  j.LeftValve.rotation.y=1.07*load+.16*kick;
  j.RightValve.rotation.y=-j.LeftValve.rotation.y;

  // Advance the collars along a gapless hot core. Trim both end pieces
  // in place so a partial link cannot protrude through a wall or crate.
  const span=live&&f.locked!==false?Math.max(0,end-OUTLET):0,phase=flow(t);
  j.Terminal.position.z=span;
  for(let i=0;i<links.length;i++){
    const b=j[links[i]],start=Math.max(0,(i+phase-1)*stride),stop=Math.min(span,(i+phase)*stride);
    if(stop<=start+EPS){
      b.position.z=-.23;
      b.scale.setScalar(1);
    }else{
      const r=radius(start)/.15;
      b.position.z=start;
      b.scale.set(r,r,(stop-start)/.20);
    }
  }
}
