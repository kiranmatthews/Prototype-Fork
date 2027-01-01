import { SHOT_CONE_COS } from './ranges';
import { frame, shell, metal as seam, pad, tool, hazard, type XYZ, type Part, type Joint } from './proxy';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Enemy, Level, Projectile } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyFacing, shortestTurn } from './direction';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'playerPos'|'enemyTargetLive'|'projectilePathBlocked'>;
const {clamp}=T.MathUtils;
const HEIGHT=.7, RANGE=14, MIN=6, TRACK=.45, WIND=.65, KICK=.3, OPEN=1.25, SECOND=.65;
export { RANGE as SEEKER_SIGHT, MIN as SEEKER_NEAR };
const SPEED=5.5, TURN=Math.PI/2, COMMIT=4, EPS=1e-6;
const origin=new T.Vector3(), aim=new T.Vector3(), delta=new T.Vector3(), axis=new T.Vector3();

function expose(e:Enemy,launch:boolean){
  const m=e.mind;
  m.pathPhase=launch?WIND:e.state==='charge'?Math.min(WIND,e.stateT):0;
  m.cooldown=OPEN;
  m.locked=launch;
  m.volley=launch?1:0;
  enter(e,launch?'fire':'cooldown');
}

/** Hold the muzzle on one bearing through the last twelve ticks. Rushing
 * inside the safe release distance forces the forks apart without a shot. */
export function stepSeeker(e:Enemy,world:World & Pick<Level,'projectiles'>,dt:number):boolean {
  const m=e.mind, player=world.playerPos, p=e.group.position;
  const {forward,sign,yaw:rest}=enemyFacing(e);
  const dx=player.x-p.x, dz=player.z-p.z, dy=player.y-p.y, d=Math.hypot(dx,dz);
  const close=world.enemyTargetLive&&d<MIN-EPS&&Math.abs(dy)<5;
  let fired=false;
  if(m.firstPass){e.body.rotation.y=rest;m.firstPass=false;}
  if(dt>0){
    e.stateT+=dt;
    if(e.state==='fire'||e.state==='cooldown'){
      // Clearing the ring is not a kill. Allow a fresh spin on its source
      // even after a long chase, and never shut the plates on a landing.
      if(close)m.cooldown=Math.max(m.cooldown,SECOND);
      for(const shot of world.projectiles)if(shot.owner===e)m.cooldown=Math.max(m.cooldown,SECOND);
      if(e.state==='fire'&&e.stateT>=KICK-EPS){
        m.locked=false;
        enter(e,'cooldown');
      }
      if(e.state==='cooldown'){
        e.body.rotation.y+=clamp(shortestTurn(rest-e.body.rotation.y),-3*dt,3*dt);
        m.pitch+=clamp(-m.pitch,-2*dt,2*dt);
        if(m.cooldown<EPS){
          m.volley=m.pathPhase=m.cooldown=0;
          enter(e,'track');
        }
      }
    }else if(close){
      expose(e,false);
    }else{
      const charge=e.state==='charge', lock=charge&&e.stateT>=TRACK-EPS;
      let valid=world.enemyTargetLive&&d>=MIN-EPS&&d<=(m.locked?20:RANGE)&&
        sign*(player[forward]-p[forward])>=SHOT_CONE_COS*d&&Math.abs(dy)<=(m.locked?5:2.4);
      if(!m.locked){
        aim.copy(player).y+=HEIGHT;
        if(valid&&(!charge||lock)){
          if(m.cooldown>EPS)valid=false;
          else if(world.projectilePathBlocked(origin.copy(p).setY(p.y+HEIGHT),aim)){
            valid=false;
            m.cooldown=.1;
          }
        }
        const yaw=shortestTurn((valid?Math.atan2(dx,dz):rest)-e.body.rotation.y);
        const pitch=(valid?Math.atan2(dy,d):0)-m.pitch;
        e.body.rotation.y+=clamp(yaw,-7*dt,7*dt);
        m.pitch+=clamp(pitch,-4*dt,4*dt);
        if(lock&&(Math.abs(yaw)>7*dt+EPS||Math.abs(pitch)>4*dt+EPS))valid=false;
        if(valid)m.target.copy(aim);
      }
      if(!charge){
        if(valid)enter(e,'charge');
      }else if(!valid)expose(e,false);
      else if(e.stateT>=WIND-EPS){
        expose(e,true);
        fired=true;
      }else m.locked=lock;
    }
  }
  const open=e.state==='fire'||e.state==='cooldown';
  m.warning=e.state==='charge'?ease(e.stateT/WIND):0;
  m.blades=open?Math.min(1,m.blades+dt/.1,ease(m.cooldown/.22)):0;
  e.stompKill=e.spinKill=e.meleeKill=e.slamKill=open;
  e.touchHurt=e.spinRecoil=!open;
  return fired;
}

/** A single three-dimensional turn budget. A rising target cannot steal an
 * extra turn on the vertical axis. Freeze before crossing the approach plane,
 * including a jump directly over the ring. A committed ring never reacquires. */
export function steerSeeker(pr:Projectile,world:World,dt:number){
  if(pr.mode!=='seeker'||dt<=0)return;
  const v=pr.vel, p=pr.mesh.position;
  aim.copy(world.playerPos).y+=HEIGHT;
  delta.subVectors(aim,p);
  const d=Math.hypot(delta.x,delta.z);
  // At 4 m the remaining 3.3 m to body contact takes .60 s. A sidestep
  // from rest takes .45 s on the stock walk ramp, leaving a reaction beat.
  const {forward,sign}=enemyFacing(pr.owner);
  const lost=!world.enemyTargetLive||d<=COMMIT||sign*delta[forward]<=0||delta.dot(v)<=0;
  if(lost||world.projectilePathBlocked(p,aim)){
    pr.mode='straight';
    if(pr.mesh instanceof Seeker)pr.mesh.commit();
    return;
  }
  const turn=v.angleTo(delta);
  if(turn<=EPS||pr.mesh instanceof Seeker&&!pr.mesh.age)return;
  if(turn<=TURN*dt)v.copy(delta).setLength(SPEED);
  else v.applyAxisAngle(axis.crossVectors(v,delta).normalize(),TURN*dt);
}
const REST=.49, DRAW=.34, REACH=.89, STROKE=2*(REACH-DRAW)/SPEED;

// A faceted annulus with two swept tails. The proxy and free head share a
// silhouette, down to the clear central aperture and the registration marks.
function ring(add:(colour:number,size:XYZ,offset:XYZ,roll:number,yaw:number)=>void){
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    add(i%6===0?tool:hazard,[.11,.138,.145],[.24,0,0],a,0);
    add(i%6===0?shell:tool,[.036,.106,.16],[.202,0,0],a,0);
  }
  for(const s of [-1,1]){
    add(tool,[.057,.085,.275],[s*.201,0,-.205],0,-s*.34);
  }
}

/** Forks ride on two side bearings. Leave the centre clear all the way
 * through the launcher. The shutters and the pad share one landing plane. */
export function buildSeeker(j:Record<string,T.Bone>,part:Part,w:number,h:number,joint:Joint){
  part(j.Root,'pin',frame,[w,.14*h,w],[0,.07*h,0]);
  const yaw=joint('Turntable',j.Root,0,.17*h,0);
  part(yaw,'pin',seam,[.91*w,.1*h,.91*w],[0,0,0]);
  const cap=joint('Pad',yaw,0,.83*h,0);
  part(cap,'box',pad,[.79*w,.12*h,.74*w],[0,-.06*h,0]);
  part(yaw,'box',frame,[.9*w,.08*h,.74*w],[0,.673*h,0]);
  const mount=joint('Trunnion',yaw,0,HEIGHT-.17*h,0);
  const barrel=joint('Barrel',mount,0,0,0);
  for(const s of [-1,1]){
    const side=s===1?'Left':'Right';
    part(yaw,'box',shell,[.175*w,.64*h,.49*w],[s*.368*w,.355*h,-.071*w]);
    const lid=joint(side+'Lid',yaw,s*.24*w,.83*h,0);
    part(lid,'box',frame,[.48*w,.123*h,.79*w],[0,-.0615*h,0]);
    part(lid,'box',tool,[.076*w,.116*h,.801*w],[-s*.181*w,-.06*h,0]);
    const fork=joint(side+'Fork',barrel,s*.34*w,0,0);
    part(fork,'box',frame,[.148*w,.193*h,.61],[0,0,.235]);
    part(fork,'box',tool,[.144*w,.32*h,.122],[0,0,.55]);
    part(fork,'box',hazard,[.095*w,.22*h,.04],[0,0,.61]);
    part(fork,'pin',seam,[.12*w,.08,.12*w],[0,0,.64],Math.PI/2);
  }
  const muzzle=joint('Muzzle',barrel,0,0,REST);
  const load=joint('Ring',muzzle,0,0,0);
  ring((colour,size,offset,z,y)=>{
    load.rotation.set(0,y,z);
    part(load,'box',colour,size,offset);
  });
  load.rotation.set(0,0,0);
}

export function poseSeeker(j:Readonly<Record<string,T.Bone>>,f:EnemyAnimationFrame){
  const t=f.stateTime, fire=f.state==='fire', cool=f.state==='cooldown', abort=cool&&!f.volley;
  const wind=f.state==='charge'?t:fire?WIND:abort?f.flight??0:0;
  const held=abort?1-ease(t/.18):fire?1-ease(t/.11):1;
  const draw=ease(wind/TRACK), shove=clamp((wind-WIND+STROKE)/STROKE,0,1)**2;
  const kick=fire?enemyElasticPulse(t,KICK):0;
  const recoil=enemyElasticPulse(.25-(f.guardRecoil??0),.25);
  const open=f.blades??0, [w]=ENEMY_ROSTER.seeker.size;
  j.Trunnion.rotation.x=-(f.aimPitch??0);
  j.Barrel.position.z=.16*kick+.09*recoil;
  j.Muzzle.position.z=REST+((DRAW-REST)*draw+(REACH-DRAW)*shove)*held;
  j.Ring.rotation.z=Math.PI*draw;
  j.Ring.scale.setScalar(fire?.001:Math.max(.001,1-open));
  j.Pad.scale.x=Math.max(.001,open);
  const spread=w*(.34+.075*open-.04*draw*held)-.065*kick;
  const stretch=flex.impulse[2]*(kick+.45*recoil-draw*held);
  for(const s of [-1,1]){
    const fork=s>0?j.LeftFork:j.RightFork, lid=s>0?j.LeftLid:j.RightLid;
    fork.position.x=s*spread;
    fork.rotation.y=s*(.22*open-.17*kick);
    fork.scale.set(1-.45*stretch,1-.45*stretch,1+stretch);
    lid.position.x=s*w*(.24+.198*open);
    lid.scale.x=1-.825*open;
    lid.scale.y=1+flex.impulse[0]*(draw*held-kick+recoil);
  }
}

function ringBuffer(){
  const pieces:T.BufferGeometry[]=[], colour=new T.Color();
  ring((c,size,offset,z,y)=>{
    const shape=new T.BoxGeometry(...size).translate(...offset).rotateZ(z).rotateY(y);
    const count=shape.attributes.position.count, colors=new Float32Array(3*count);
    colour.set(c);
    for(let i=0;i<count;i++)colour.toArray(colors,3*i);
    shape.setAttribute('color',new T.BufferAttribute(colors,3));
    pieces.push(shape);
  });
  const geometry=mergeGeometries(pieces);
  for(const part of pieces)part.dispose();
  return geometry;
}
let template:T.BufferGeometry|undefined;
const TAIL=12;
const inverse=new T.Quaternion(), at=new T.Vector3();

class Seeker extends T.Group {
  private readonly head=new T.Mesh((template??=ringBuffer()).clone(),
    new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  private readonly wake=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,toneMapped:false,
  }));
  private readonly vertices=new T.BufferAttribute(new Float32Array((TAIL+1)*12),3).setUsage(T.DynamicDrawUsage);
  private readonly path=Array.from({length:TAIL+1},()=>new T.Vector3());
  private lockedAt=Infinity;
  age=0;

  constructor(private readonly velocity:T.Vector3){
    super();
    this.name='Hollow seeker';
    this.head.userData.solidSurface=this.wake.userData.solidSurface='none';
    const colours:number[]=[], indices:number[]=[];
    for(let i=0;i<=TAIL;i++){
      const u=i/TAIL;
      for(let k=0;k<4;k++)colours.push(1,.79-.7*u,.09,(1-u)**2*.86);
      for(let k=4*i;i<TAIL&&k<4*i+4;k+=2)indices.push(k,k+1,k+4,k+4,k+1,k+5);
    }
    this.wake.geometry.setAttribute('position',this.vertices);
    this.wake.geometry.setAttribute('color',new T.Float32BufferAttribute(colours,4));
    this.wake.geometry.setIndex(indices);
    this.wake.geometry.boundingSphere=new T.Sphere(new T.Vector3(),2);
    this.add(this.head,this.wake);
    this.update(0);
  }

  commit(){this.lockedAt=this.age;}

  /** Two tapered streamers follow the actual arc. A quarter turn puts the
   * white tabs upright and pulls the streamers straight at commitment. */
  update(dt:number){
    const v=this.velocity;
    if(!dt&&this.age)return;
    if(!this.age&&dt)for(const point of this.path)point.copy(this.position).addScaledVector(v,-dt);
    this.age+=dt;
    const t=this.age-this.lockedAt, straight=ease(t/.08);
    this.rotation.set(-Math.atan2(v.y,Math.hypot(v.x,v.z)),Math.atan2(v.x,v.z),Math.PI*.5*straight,'YXZ');
    if(!dt)return;
    const kick=enemyElasticPulse(t,.22);
    this.head.scale.z=1-flex.impulse[0]*kick;
    this.head.material.color.setRGB(1,1+.55*straight,1+straight);
    inverse.copy(this.quaternion).invert();
    for(let i=TAIL;i>0;i--)this.path[i].copy(this.path[i-1]);
    this.path[0].copy(this.position);
    for(let i=0;i<=TAIL;i++){
      const u=i/TAIL, w=.05*(1-u);
      at.subVectors(this.path[i],this.position).applyQuaternion(inverse);
      const spread=.27+(.21+.06*Math.sin(this.age*15))*u*(1-straight);
      const x=at.x*(1-straight), y=at.y*(1-straight);
      for(let s=-1;s<=1;s+=2){
        const k=i*4+1+s;
        this.vertices.setXYZ(k,x+s*(spread-w),y-w,at.z-.18);
        this.vertices.setXYZ(k+1,x+s*(spread+w),y+w,at.z-.18);
      }
    }
    this.vertices.needsUpdate=true;
  }

  dispose(){
    this.removeFromParent();
    this.head.geometry.dispose();this.head.material.dispose();
    this.wake.geometry.dispose();this.wake.material.dispose();
  }
}

export function createSeeker(direction:T.Vector3){
  return new Seeker(direction.setLength(SPEED));
}
