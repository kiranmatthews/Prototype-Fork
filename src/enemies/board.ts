import * as THREE from 'three';
import { Rail } from '../rails';
import { createEnemyVisual } from './runtime';
import { resetEnemySounds, updateEnemySounds } from './sounds';
import { enemyElasticPulse } from './elasticity';
import { ease } from './motion';
import { SHELL_BODY, SPINE_RAIL, SPINE_TURN } from './grindosaurus';

export { SHELL_BODY, SPINE_TURN };

const {clamp,damp}=THREE.MathUtils;
const delta=new THREE.Vector3(), point=new THREE.Vector3();
const UP=new THREE.Vector3(0,1,0);
const LANDING=.36, ANTICIPATION=.32;
const inset=.09;
const across=1/(SHELL_BODY.width/2-inset)**2, along=1/(SHELL_BODY.length/2-inset)**2;
const oval=(x:number,z:number,a:number,b:number,d:number)=>a*x*x+2*b*x*z+d*z*z;

// Accelerate over the opening fifth and brake over the final fifth.
// A steady middle keeps the outside foot from racing through the pivot.
function turnFraction(t:number){
  const ramp=.2, u=clamp(t/SPINE_TURN,0,1), edge=Math.min(u,1-u);
  if(edge>=ramp)return (u-ramp*.5)/(1-ramp);
  const arc=edge*edge/(2*ramp*(1-ramp));
  return u<.5?arc:1-arc;
}

/** A moving spine stays on the same rail, even while the animal turns
 * underneath it. The board and the level editor both use the live rail. */
export class Grindosaurus {
  readonly visual;
  readonly group;
  readonly kind = 'grindosaurus' as const;
  private readonly footsteps;
  readonly body = new THREE.Box3();
  readonly position: THREE.Vector3;
  readonly rail: Rail;
  readonly minimum: number;
  readonly maximum: number;
  readonly requiredCoverage: number;
  direction = 1;
  alive = true;
  state: 'patrol' | 'turn' = 'patrol';
  stateT = 0;
  private readonly heading:number;
  private offset=0;
  private pressed=false;
  private loaded=false;
  private impactT=LANDING;
  private weight=0;
  private pitch=0;
  private alert=0;
  private shellY=0;

  constructor(readonly home: THREE.Vector3, readonly axis: THREE.Vector3,
              range:number, readonly speed:number, coverage:number) {
    this.visual=createEnemyVisual('grindosaurus');
    this.group=this.visual.group;
    this.footsteps={kind:'turtle' as const, group:this.group, visual:this.visual,
      state:'patrol', stateT:0, alive:true};
    this.minimum = -range;
    this.maximum = range;
    this.requiredCoverage = clamp(coverage, .1, 1);
    this.heading=Math.atan2(axis.x,axis.z);
    this.position = home.clone();
    this.group.name = 'grindosaurus';
    const {half,height,post}=SPINE_RAIL;
    this.rail=new Rail([-half,half].map(d=>home.clone().addScaledVector(axis,d).addScaledVector(UP,height)),
      true,false,{inset:half-post,height:.72});
    this.rail.walkable = false;
    this.reset();
  }

  reset(): void {
    this.moveTo(0);
    this.alive = this.group.visible = this.rail.grindable = this.rail.object.visible = true;
    this.direction = 1;
    this.state = 'patrol';
    this.group.rotation.y=this.heading;
    this.stateT=this.pitch=this.alert=this.weight=0;
    this.impactT=LANDING;
    this.loaded=this.pressed=false;
    this.visual.reset();
    resetEnemySounds(this.footsteps);
    this.step(0,0,this.home,false);
  }

  /** An unrelated level edit rebuilt the rail while the player was grinding. */
  inheritPlaytestState(old: Grindosaurus, time: number, player: THREE.Vector3): void {
    if (!old.alive) { this.defeat(); return; }
    this.moveTo(old.offset);
    this.direction = old.direction;
    this.state = old.state;
    this.stateT = old.stateT;
    this.pressed = old.pressed;
    this.loaded = old.loaded;
    this.impactT = old.impactT;
    this.weight = old.weight;
    this.pitch = old.pitch;
    this.alert = old.alert;
    this.step(0, time, player, false);
  }

  private moveTo(offset:number): void {
    this.offset=offset;
    // Position the end sockets from the authored line every time. An
    // oblique rail and its query bounds cannot drift over repeated laps.
    this.rail.object.position.copy(this.axis).multiplyScalar(offset);
    this.position.copy(this.home).add(this.rail.object.position);
    this.group.position.copy(this.position);
    const {half,height}=SPINE_RAIL;
    this.rail.points[0].copy(this.position).addScaledVector(this.axis,-half).y+=height;
    this.rail.points[1].copy(this.position).addScaledVector(this.axis, half).y+=height;
    this.rail.invalidateQueryBounds();
  }

  /** Called by the active grind. Passing overhead or aiming an airborne
   * grab at the rail cannot trigger the suspension. */
  loadRail():void {
    if(this.alive)this.pressed=true;
  }

  defeat():void {
    if(!this.alive)return;
    this.alive=this.rail.grindable=this.group.visible=this.rail.object.visible=false;
    this.loaded=this.pressed=false;
    this.body.makeEmpty();
    this.stateT=0;
  }

  step(dt:number, time:number, player:THREE.Vector3, audible=true):void {
    if(!this.alive)return;
    this.stateT+=dt;
    const moving=this.speed>0&&this.maximum>0;
    if(moving&&this.state==='patrol'&&dt>0){
      const next=this.offset+this.direction*this.speed*dt;
      this.moveTo(clamp(next,this.minimum,this.maximum));
      if(next>=this.maximum||next<=this.minimum){
        this.direction=-this.direction;
        this.state='turn';
        this.stateT=0;
      }
    }
    let lead=0;
    if(this.state==='turn'){
      const fraction=turnFraction(this.stateT);
      this.group.rotation.y=this.heading+Math.PI*(this.direction<0?fraction:1-fraction);
      lead=-this.direction*(1-fraction);
      if(this.stateT>=SPINE_TURN){this.state='patrol';this.stateT=0;}
    }
    const speed=moving&&this.state==='patrol'?this.speed:0;
    if(speed)lead=this.direction*ease(1-(this.maximum-this.direction*this.offset)/(speed*ANTICIPATION));
    const yaw=this.group.rotation.y;
    delta.subVectors(player,this.position);
    if(dt>0){
      if(this.pressed&&!this.loaded)this.impactT=0;
      this.impactT=Math.min(LANDING,this.impactT+dt);
      this.loaded=this.pressed;
      this.pressed=false;
      this.weight=clamp(this.weight+(this.loaded?dt/.11:-dt/.15),0,1);
      this.alert=damp(this.alert,Math.max(0,1-delta.length()/8),10,dt);
      const pitch=Math.atan2(.52-delta.y,Math.hypot(delta.x,delta.z));
      this.pitch=damp(this.pitch,clamp(pitch,-.46,.35)*this.alert,12,dt);
    }
    this.visual.update(dt,{state:this.state,stateTime:this.stateT,time,speed,
      verticalVelocity:0,alert:this.alert,aimPitch:this.pitch,windup:lead,
      railYaw:this.heading-yaw,railLoad:.8*enemyElasticPulse(this.impactT,LANDING)-.54*ease(this.weight),
      lookYaw:Math.atan2(delta.x,delta.z)-yaw});
    this.footsteps.state=this.state;
    this.footsteps.stateT=this.stateT;
    if(audible)updateEnemySounds(this.footsteps,dt,speed,player);
    const x=Math.sin(yaw), z=Math.cos(yaw);
    const {length,width}=SHELL_BODY, height=SPINE_RAIL.rim;
    this.body.setFromCenterAndSize(point.copy(this.position).addScaledVector(UP,height/2),
      delta.set(Math.hypot(x*length,z*width),height,Math.hypot(z*length,x*width)));
    this.shellY=this.visual.joints.Carapace.getWorldPosition(point).y;
  }

  /** Only the bearing reaches the upper plane. Below that, intersect
   * the turning oval instead of letting a square corner sweep the lane.
   * Minimize its quadratic along each edge of the player's rectangle. */
  touches(box:THREE.Box3):boolean {
    if(!this.alive||!this.body.intersectsBox(box))return false;
    const x0=box.min.x-this.position.x,x1=box.max.x-this.position.x;
    const z0=box.min.z-this.position.z,z1=box.max.z-this.position.z;
    if(clamp(0,x0,x1)**2+clamp(0,z0,z1)**2<=(SPINE_RAIL.bearing-inset)**2)return true;
    const rise=Math.max(0,box.min.y-this.shellY-.14);
    const section=1-(rise/.27)**2;
    if(section<=0)return false;
    const s=Math.sin(this.group.rotation.y),c=Math.cos(this.group.rotation.y);
    const a=c*c*across+s*s*along,b=s*c*(along-across),d=s*s*across+c*c*along;
    return oval(x0,clamp(-b*x0/d,z0,z1),a,b,d)<=section||oval(x1,clamp(-b*x1/d,z0,z1),a,b,d)<=section||
      oval(clamp(-b*z0/a,x0,x1),z0,a,b,d)<=section||oval(clamp(-b*z1/a,x0,x1),z1,a,b,d)<=section;
  }
}
