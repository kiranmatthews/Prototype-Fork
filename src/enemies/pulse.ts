import { Box3, Ray, Raycaster, Sphere, Vector3, type Intersection, type Mesh } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, metal, shell, pad, tool, light, type Joint, type Joints, type Part } from './proxy';
import { enter, sees } from './tactics';
import type { EnemyAnimationFrame } from './types';

// The entire surface stays live from the feet of the piston out to the
// advancing rim. The two outside lanes of a 12 m wharf still clear it.
export const PULSE={
  sense:6.5, wind:.8, travel:.45, cycle:3, start:.94, radius:4.54, band:.34, height:.32,
} as const;
const p=PULSE, eps=1e-6, relief=.10, stride=.4;
const [,height]=ENEMY_ROSTER.pulse.size;
const from=new Vector3(), to=new Vector3();
type World=Pick<Level,'enemyTargetLive'|'playerPos'|'nearbyFloorY'|'projectilePathBlocked'>;
type Cover=Pick<World,'projectilePathBlocked'> & Partial<Pick<World,'nearbyFloorY'|'enemyTargetLive'>>;

function supported(floor:number|null,y:number):floor is number{
  return floor!==null&&Math.abs(floor-y)<=relief;
}

// Clip each part of the ground signal independently. Floor samples are
// local to this footprint, with walls and live crates clipped every frame.
// These approximate sectors are for display only. Damage tests the precise
// path to the player's feet below.
const directions=Array.from({length:36},(_,i)=>{
  const angle=(i+.5)*Math.PI/18;
  return new Vector3(Math.sin(angle),0,Math.cos(angle));
});
export class PulseFootprint {
  private readonly floor=new Float32Array(36);
  private readonly visible=new Float32Array(36);
  private readonly down=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,14);
  private readonly ray=new Ray();
  private readonly hit=new Vector3();
  private readonly bound=new Sphere();
  private readonly hits:Intersection[]=[];
  private readonly meshes:Mesh[]=[];
  private readonly centre=new Vector3(0,-Infinity,0);
  private count=-1;
  private cursor=0;

  private scan(i:number){
    const dir=directions[i], at=this.centre;
    const n=Math.ceil(p.radius/stride);
    const ray=this.down;
    this.floor[i]=0;
    for(let k=1;k<=n;k++){
      const d=k*p.radius/n;
      ray.ray.origin.copy(at).addScaledVector(dir,d).y+=6;
      this.hits.length=0;
      ray.intersectObjects(this.meshes,false,this.hits);
      if(!this.hits.length||!supported(this.hits[0].point.y,at.y))return;
      this.floor[i]=d;
    }
  }

  sample(world:Pick<Level,'groundMeshes'|'walls'|'crates'>,at:Vector3,restart:boolean){
    if(restart||this.count!==world.groundMeshes.length||!this.centre.equals(at)){
      this.centre.copy(at);
      this.count=world.groundMeshes.length;
      this.meshes.length=0;
      for(const mesh of world.groundMeshes){
        const g=mesh.geometry;
        if(!g.boundingSphere)g.computeBoundingSphere();
        if(!g.boundingSphere||'isInstancedMesh' in mesh||
            this.bound.copy(g.boundingSphere).applyMatrix4(mesh.matrixWorld).distanceToPoint(at)<p.radius+1.1)
          this.meshes.push(mesh);
      }
      for(let i=0;i<36;i++)this.scan(i);
      this.cursor=0;
    }else{
      for(let i=0;i<2;i++)this.scan(this.cursor++%36);
    }
    const ray=this.ray;
    ray.origin.copy(at).y+=p.height*.5;
    this.visible.set(this.floor);
    for(const b of world.walls)this.clip(b,.28);
    for(const c of world.crates)if(c.alive&&!c.pending)this.clip(c.box,.12);
    return this.visible;
  }

  private clip(box:Box3,padding:number){
    const ray=this.ray;
    if(ray.origin.y<box.min.y||ray.origin.y>box.max.y||box.distanceToPoint(ray.origin)>p.radius+padding)return;
    for(let i=0;i<36;i++){
      ray.direction.copy(directions[i]);
      if(ray.intersectBox(box,this.hit))
        this.visible[i]=Math.min(this.visible[i],this.hit.distanceTo(ray.origin)-padding);
    }
  }
}

/** Lead a runner by the windup alone. A transverse pass outside the
 * sensing circle won't set it off, and a fast rider can beat the stroke. */
function approaching(e:Enemy,world:World){
  const m=e.mind,at=e.group.position,q=world.playerPos,v=m.playerVelocity;
  if(!world.enemyTargetLive||Math.abs(at.y-q.y)>1.85)return false;
  const dx=q.x-at.x,dz=q.z-at.z;
  if(dx*dx+dz*dz>p.sense**2&&(dx+v.x*p.wind)**2+(dz+v.z*p.wind)**2>p.sense**2)return false;
  if(!sees(e,world,p.sense+v.length()*p.wind,1.85,.78)||!supported(world.nearbyFloorY(at.x,at.z,at.y),at.y)){
    m.cooldown=.1;
    return false;
  }
  return true;
}

export function stepPulse(e:Enemy,world:World,dt:number){
  const m=e.mind;
  if(dt>0&&e.alive&&!e.asleep){
    e.stateT+=dt;
    if(e.state==='idle'&&m.cooldown<=eps&&approaching(e,world)){
      m.target.copy(e.group.position);
      m.cooldown=Math.max(p.wind+p.travel+.9,e.cycle??p.cycle);
      enter(e,'brace');
    }else if(e.state==='brace'&&e.stateT>=p.wind-eps)enter(e,'wave');
    // A short jump can stay airborne through the full disk. Keep the
    // maximum radius visible for one tick, then clear every spoke.
    else if(e.state==='wave'&&e.stateT>p.travel+eps)enter(e,'recover');
    else if(e.state==='recover'&&m.cooldown<=dt+eps)enter(e,'idle');
  }
  m.warning=e.state==='brace'?e.stateT/p.wind:0;
  m.radius=e.state==='wave'?p.start+(p.radius-p.start)*Math.min(1,e.stateT/p.travel):0;
  e.touchHurt=false;
  e.spinKill=e.stompKill=e.meleeKill=e.slamKill=!m.radius;
}

/** Use the exposed pad as the moving landing surface. It slides inside
 * the housing as the hammers strike. The broad wave box is never a target. */
export function fitPulseBoxes(e:Enemy){
  const {Cap,Crown}=e.visual.joints,at=e.group.position,m=e.mind;
  const top=at.y+Cap.position.y+Math.max(0,Crown.position.y);
  m.targetBox.max.y+=top-e.box.max.y;
  m.contactBox.max.y+=top-e.box.max.y;
  e.box.max.y=top;
  if(!m.radius)return;
  const box=e.attackBox??=new Box3(), r=m.radius;
  box.min.set(at.x-r,at.y-relief,at.z-r);
  box.max.set(at.x+r,at.y+p.height,at.z+r);
}

/** Test the round footprint of the hurt volume. A corner of its enclosing
 * square cannot catch the wake. Only an actual overlap pays for a low
 * cover ray and a support check along that spoke of the wave. */
export function pulseHits(e:Enemy,player:Box3,world?:Cover,origin?:Vector3){
  const r=e.mind.radius,at=e.group.position;
  if(!r||!e.alive||e.asleep||world?.enemyTargetLive===false||!e.attackBox?.intersectsBox(player)||
      player.min.y<at.y-relief)return false;
  player.getCenter(to);
  const dx=to.x-at.x,dz=to.z-at.z,d=Math.hypot(dx,dz);
  const sole=.5*Math.min(player.max.x-player.min.x,player.max.z-player.min.z);
  if(d-sole>r+eps)return false;
  to.y=at.y+p.height*.5;
  from.copy(at).y=to.y;
  if(d>eps&&world?.projectilePathBlocked(from,to))return false;
  if(world?.nearbyFloorY){
    const floor=world.nearbyFloorY(to.x,to.z,at.y);
    if(!supported(floor,at.y)||player.min.y<floor-.02)return false;
    // Stop at a missing plank, a step or the lip of another platform.
    const n=Math.ceil(d/stride);
    for(let i=0;i<n;i++){
      const y=world.nearbyFloorY(at.x+dx*i/n,at.z+dz*i/n,at.y);
      if(!supported(y,at.y))return false;
    }
  }
  origin?.copy(from);
  return true;
}

const feet=['Front','Left','Rear','Right'].map(side=>({
  guide:side+'Guide', sleeve:side+'Sleeve', shoe:side+'Shoe', rod:side+'Rod',
}));
const seat=.115, head=.94, depth=.19, shoe=.125, bearing=.46;
const span=head-depth-seat;

/** A pressure bellows and four independent stampers. Each plunger slides
 * through a rigid sleeve attached to the cap. The rods are weighted apart
 * from their soles so compression cannot move a grounded contact. */
export function buildPulse(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const base=joint('Base',j.Root);
  part(base,'pin',frame,[.74*w,.095*h,.74*w],[0,.0475*h,0]);
  part(base,'pin',metal,[.62*w,.07*h,.62*w],[0,.1*h,0]);
  const shaft=joint('Shaft',base,0,seat*h);
  part(shaft,'pin',frame,[.37*w,span*h,.37*w],[0,.5*span*h,0]);
  for(const i of [1,2,3,4]){
    part(shaft,'pin',metal,[.52*w,.082*h,.52*w],[0,i*.20*span*h,0]);
    part(shaft,'pin',shell,[.55*w,.034*h,.55*w],[0,i*.20*span*h,0]);
  }
  const cap=joint('Cap',j.Root,0,head*h);
  part(cap,'pin',frame,[w,.075*h,w],[0,-.0375*h,0]);
  part(cap,'pin',shell,[.87*w,.135*h,.87*w],[0,-.13*h,0]);
  part(cap,'pin',metal,[.78*w,.05*h,.78*w],[0,-depth*h,0]);
  const crown=joint('Crown',cap,0,(1-head)*h);
  part(crown,'pin',pad,[.91*w,.085*h,.91*w],[0,-.0505*h,0]);
  part(crown,'pin',frame,[.60*w,.035*h,.60*w],[0,-.0215*h,0]);
  part(crown,'pin',pad,[.46*w,.035*h,.46*w],[0,-.0175*h,0]);
  for(const [i,name] of feet.entries()){
    const guide=joint(name.guide,base);
    guide.rotation.y=i*Math.PI/2;
    const sleeve=joint(name.sleeve,guide,0,(head-depth)*h,bearing*w);
    part(sleeve,'box',frame,[.20*w,.145*h,.146*w],[0,.054*h,-.028*w]);
    part(sleeve,'box',tool,[.225*w,.045*h,.153*w],[0,.05*h,-.028*w]);
    const foot=joint(name.shoe,guide,0,shoe*h,bearing*w);
    part(foot,'box',tool,[.30*w,.095*h,.152*w],[0,.0475*h,0]);
    part(foot,'box',light,[.245*w,.015*h,.16*w],[0,.032*h,0]);
    part(foot,'box',frame,[.215*w,.06*h,.134*w],[0,.104*h,0]);
    const rod=joint(name.rod,foot,0,.105*h);
    const length=(head-depth-shoe-.105)*h;
    part(rod,'pin',metal,[.093*w,length,.093*w],[0,length*.5,0]);
  }
}

/** Wind the springs against the descending cap, hold for the last cue
 * and drive all four shoes home together. The bellows rebounds against
 * the planted shoes. Recovery pulls them away before the next tell. */
export function posePulse(j:Joints,f:EnemyAnimationFrame){
  const t=f.stateTime,brace=f.state==='brace',strike=f.state==='wave',rest=f.state==='recover';
  const u=brace?t/p.wind:0, release=rest?1-ease(t/.48):0;
  const load=brace?ease(u/.70):strike?1:release;
  const fall=brace?Math.max(0,Math.min(1,(u-.75)*4)):0;
  const down=brace?fall*fall*(2-fall):strike?1:release;
  const kick=strike?enemyElasticPulse(t,.38):rest?enemyElasticPulse(t-.30,.34)*.27:0;
  const idle=flex.idle[0]*Math.sin(f.time*3.6)*(1-load);
  const stretch=flex.impulse[0]*(kick-.65*load)+idle;
  const cap=head-.20*load-.14*down+.47*flex.impulse[3]*kick;
  const lift=shoe+.25*load-(shoe+.25)*down+.5*idle;
  const sealed=brace?fall**3:strike?1:rest?.76*(1-ease(t/.20)):0;
  j.Cap.position.y=height*cap;
  j.Crown.position.y=height*(1-head-.064*sealed);
  j.Shaft.scale.set(1-.7*stretch,(cap-depth-seat)/span,1-.7*stretch);
  for(const name of feet){
    j[name.sleeve].position.y=height*(cap-depth);
    j[name.shoe].position.y=height*lift;
    j[name.rod].scale.set(1-.5*stretch,(cap-depth-lift-.105)/(head-depth-shoe-.105),1-.5*stretch);
  }
}
