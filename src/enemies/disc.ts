import { SHOT_CONE_COS } from './ranges';
import { frame, shell, metal as seam, pad, tool, hazard, type XYZ, type Part, type Joint } from './proxy';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyFacing, shortestTurn } from './direction';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World = Pick<Level,'playerPos'|'enemyTargetLive'|'projectiles'|'projectilePathBlocked'>;
export const DISC_SIGHT={min:6,max:16} as const;
const TRACK=.4, WIND=.7, KICK=.25, REST=.5;
const HEIGHT=.7, REACH=.94, SPEED=7, SPIN=22, EPS=1e-6;
const origin=new T.Vector3(), target=new T.Vector3();

function inFlight(e:Enemy,world:World){
  for(const shot of world.projectiles)if(shot.owner===e)return true;
  return false;
}

/** Keep the cap open for direct attacks throughout. Stop short of the
 * muzzle and allow a fast pass without ever shooting down the rear lane. */
export function stepDisc(e:Enemy,world:World,dt:number):boolean {
  const m=e.mind, p=e.group.position, player=world.playerPos;
  const {forward,sign,yaw:restYaw}=enemyFacing(e);
  if(m.firstPass){e.body.rotation.y=restYaw;m.firstPass=false;}
  if(dt<=0){
    if(e.state==='charge')m.warning=ease(e.stateT/WIND);
    return false;
  }
  e.stateT+=dt;
  if(e.state==='fire'){
    if(e.stateT>=KICK-EPS){enter(e,'cooldown');m.locked=false;}
    return false;
  }
  if(e.state==='cooldown'){
    if(e.stateT>=REST-EPS&&!inFlight(e,world)){
      m.volley=m.pathPhase=0;
      enter(e,'track');
    }
    return false;
  }

  const dx=player.x-p.x, dz=player.z-p.z, dy=player.y-p.y, d=Math.hypot(dx,dz);
  // A fixed approach cone keeps the shot independent of the render camera.
  // After lock the player can jump or step out of the original firing line.
  const charging=e.state==='charge', locking=charging&&e.stateT>=TRACK-EPS;
  const valid=world.enemyTargetLive && d>=DISC_SIGHT.min && d<=(m.locked?20:DISC_SIGHT.max) &&
    sign*(player[forward]-p[forward])>=SHOT_CONE_COS*d && Math.abs(dy)<=(m.locked?5:2.4);
  let clear=valid;
  if(!m.locked&&valid){
    target.copy(player).y+=HEIGHT;
    // Check sight on acquisition and commitment. Level checks the actual
    // socket and both sides of the barrel again at discharge.
    if(!charging||locking){
      clear=!m.cooldown&&!world.projectilePathBlocked(origin.copy(p).setY(p.y+HEIGHT),target);
      if(!clear&&!m.cooldown)m.cooldown=.1;
    }
    if(clear)m.target.copy(target);
  }
  if(!m.locked){
    const turn=shortestTurn((clear?Math.atan2(dx,dz):restYaw)-e.body.rotation.y);
    const pitch=(clear?Math.atan2(dy,d):0)-m.pitch;
    e.body.rotation.y+=T.MathUtils.clamp(turn,-8*dt,8*dt);
    m.pitch+=T.MathUtils.clamp(pitch,-4*dt,4*dt);
    // A discontinuous sample cannot pull the barrel sideways on the lock tick.
    if(locking&&(Math.abs(turn)>8*dt+EPS||Math.abs(pitch)>4*dt+EPS))clear=false;
  }
  if(!charging){
    if(clear&&!inFlight(e,world))enter(e,'charge');
    return false;
  }
  if(!clear){
    m.locked=false;
    m.pathPhase=Math.min(WIND,e.stateT);
    enter(e,'cooldown');
    return false;
  }
  m.locked=locking;
  if(e.stateT<WIND-EPS){
    m.warning=ease(e.stateT/WIND);
    return false;
  }
  m.volley=1;
  m.pathPhase=WIND;
  enter(e,'fire');
  return true;
}
const face:[form:'pin'|'box',out:number,back:number,size:XYZ,offset:XYZ][]=[
  ['pin',tool,pad,[.64,.13,.64],[0,0,0]],
  ['pin',hazard,0x13709b,[.52,.16,.52],[0,0,0]],
  ['pin',0xfff4cc,0xe2fffe,[.33,.19,.33],[0,0,0]],
  ['box',frame,frame,[.13,.078,.2],[.225,0,0]],
  ['box',frame,frame,[.13,.078,.2],[-.225,0,0]],
];
const REST_Z=.49, DRAW_Z=.26;

/** The chamber and projectile use the same solid face. Keep the pad on
 * the landing plane while the split rails cock around the flywheel. */
export function buildDisc(j:Record<string,T.Bone>,part:Part,w:number,h:number,joint:Joint){
  part(j.Root,'pin',frame,[w,.14*h,w],[0,.07*h,0]);
  const yaw=joint('Turntable',j.Root,0,.18*h,0);
  part(yaw,'pin',seam,[.84*w,.1*h,.84*w],[0,0,0]);
  part(yaw,'pin',pad,[.87*w,.042*h,.87*w],[0,.015*h,0]);
  const cap=joint('Pad',yaw,0,.82*h,0);
  part(cap,'pin',frame,[.95*w,.115*h,.95*w],[0,-.1*h,0]);
  part(cap,'pin',pad,[.87*w,.06*h,.87*w],[0,-.03*h,0]);
  const mount=joint('Trunnion',yaw,0,HEIGHT-.18*h,0);
  part(mount,'pin',frame,[.56*w,.35*w,.56*w],[0,0,-.15*w],Math.PI/2);
  const barrel=joint('Barrel',mount,0,0,0);
  part(barrel,'pin',seam,[.31*w,REST_Z,.31*w],[0,0,REST_Z*.5],Math.PI/2);
  const muzzle=joint('Muzzle',barrel,0,0,REST_Z);
  const wheel=joint('Wheel',muzzle,0,0,0);
  for(const [form,colour,,size,offset] of face)part(wheel,form,colour,size,offset,form==='pin'?Math.PI/2:0);
  for(const side of [-1,1]){
    const x=side*.335*w;
    part(yaw,'box',shell,[.21*w,.66*h,.38*w],[x,.345*h,-.085*w]);
    const rail=joint(side===1?'LeftRail':'RightRail',mount,x,0,.09*w);
    part(rail,'box',frame,[.18*w,.28*h,.61*w],[0,0,.11*w]);
    part(rail,'box',tool,[.19*w,.32*h,.12*w],[0,0,.38*w]);
    part(rail,'box',hazard,[.12*w,.19*h,.04*w],[0,0,.44*w]);
  }
}

// The final forward stroke reaches launch speed exactly at the socket.
const STROKE=2*(REACH-DRAW_Z)/SPEED;
function angle(t:number){
  return t<TRACK?SPIN*t*t/(2*TRACK):SPIN*(t-TRACK/2);
}

export function poseDisc(j:Readonly<Record<string,T.Bone>>,f:EnemyAnimationFrame){
  const t=f.stateTime, fire=f.state==='fire', cooldown=f.state==='cooldown';
  const abort=cooldown&&!f.volley;
  const drawTime=f.state==='charge'?t:abort?f.flight??0:0;
  const reset=abort?1-ease(t/.22):1;
  const pull=ease(drawTime/TRACK), push=ease((drawTime-TRACK)/.08);
  const launch=T.MathUtils.clamp((drawTime-WIND+STROKE)/STROKE,0,1)**2;
  const kick=fire?enemyElasticPulse(t,KICK):0;
  const load=fire?1-ease(t/.12):0;
  const [w]=ENEMY_ROSTER.disc.size;
  const slide=fire?(REACH-REST_Z)*(1-ease(t/.07))+.17*kick:
    ((DRAW_Z-REST_Z)*pull+(REACH-DRAW_Z)*launch)*reset;
  const stretch=flex.impulse[0]*(kick-.65*pull*reset);
  j.Trunnion.rotation.x=-(f.aimPitch??0);
  j.Barrel.scale.set(1-.45*stretch,1-.45*stretch,1+slide/REST_Z);
  // The wheel is rigid, independent of the telescoping plunger.
  const loaded=fire?.001:cooldown&&!abort?Math.max(.001,ease((t-.2)/.23)):1;
  j.Wheel.scale.set(loaded,loaded,loaded).divide(j.Barrel.scale);
  const stopped=Math.ceil(angle(drawTime)/Math.PI)*Math.PI;
  j.Wheel.rotation.z=angle(drawTime)*reset+stopped*(1-reset);
  const spread=.335*w+.12*(pull-.92*push)*reset+.01*load-.092*kick;
  j.LeftRail.position.x=spread;
  j.RightRail.position.x=-spread;
  const length=1+flex.impulse[2]*(kick-.82*pull*reset)+.21*launch*reset+.11*load;
  j.LeftRail.scale.z=j.RightRail.scale.z=length;
}

// The template never enters the scene. Each shot owns its buffers and
// switches palette in place when intercepted, without rebuilding the mesh.
function discBuffers(){
  const out:number[]=[], back:number[]=[], colour=new T.Color();
  const parts=face.map(([form,a,b,size,offset])=>{
    const part=(form==='pin'?new T.CylinderGeometry(.5,.5,1,12).scale(...size).rotateX(Math.PI/2):
      new T.BoxGeometry(...size)).translate(...offset);
    for(let i=0;i<part.attributes.position.count;i++){
      colour.set(a).toArray(out,out.length);
      colour.set(b).toArray(back,back.length);
    }
    return part;
  });
  const geo=mergeGeometries(parts);
  for(const part of parts)part.dispose();
  geo.setAttribute('color',new T.Float32BufferAttribute(out,3));
  return {geo,back:new Float32Array(back)};
}
let buffers:ReturnType<typeof discBuffers>|undefined;

/** Two draws per live projectile. Its local +Z is the firing line. The
 * bright face spins independently of the two fading, non-contact streaks. */
class Disc extends T.Group {
  private readonly wheel:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;
  private readonly trail:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;
  private age=0;
  private returning=false;

  constructor(direction:T.Vector3){
    super();
    this.name='Solid disc';
    const geo=(buffers??=discBuffers()).geo.clone();
    this.wheel=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
    const streaks=new T.BufferGeometry(), points:number[]=[], colours:number[]=[];
    for(const side of [-1,1]){
      points.push(side*.29,0,0,side*.17,0,0,side*.27,0,-1);
      colours.push(1,1,1,.88,1,1,1,.5,1,1,1,0);
    }
    streaks.setAttribute('position',new T.Float32BufferAttribute(points,3));
    streaks.setAttribute('color',new T.Float32BufferAttribute(colours,4));
    this.trail=new T.Mesh(streaks,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
      depthWrite:false,side:T.DoubleSide,forceSinglePass:true,toneMapped:false}));
    this.wheel.userData.solidSurface=this.trail.userData.solidSurface='none';
    this.add(this.wheel,this.trail);
    this.aim(direction,false);
  }

  aim(v:T.Vector3,returning:boolean){
    this.age=0;
    this.returning=returning;
    this.rotation.set(-Math.atan2(v.y,Math.hypot(v.x,v.z)),Math.atan2(v.x,v.z),0,'YXZ');
    if(returning){
      const attr=this.wheel.geometry.attributes.color;
      attr.array.set(buffers!.back);
      attr.needsUpdate=true;
    }
    this.trail.material.color.set(returning?pad:tool);
    this.update(0);
  }

  update(dt:number){
    this.age+=dt;
    this.wheel.rotation.z=angle(WIND)+this.age*SPIN*(this.returning?-1.45:1);
    this.trail.scale.z=Math.min(this.returning?1.38:.96,this.age*SPEED*(this.returning?2:1));
  }

  dispose(){
    this.removeFromParent();
    this.wheel.geometry.dispose();this.wheel.material.dispose();
    this.trail.geometry.dispose();this.trail.material.dispose();
  }
}

export function createDisc(direction:T.Vector3){
  return new Disc(direction.setLength(SPEED));
}

const shotSize=new T.Vector3(.7,.7,.7);
/** One intercept, one straight trip to the original core. Cover, expiry
 * and the single-owner takedown are resolved by the level on that leg. */
export function returnDisc(pr:Level['projectiles'][number]):void {
  if(pr.mode!=='disc'||!pr.owner.alive||pr.owner.box.isEmpty())return;
  pr.mode='return';
  pr.life=1.5;
  pr.owner.box.getCenter(pr.vel).sub(pr.mesh.position).setLength(SPEED*2);
  pr.previous.copy(pr.mesh.position);
  pr.box.setFromCenterAndSize(pr.mesh.position,shotSize);
  (pr.mesh as Disc).aim(pr.vel,true);
}
