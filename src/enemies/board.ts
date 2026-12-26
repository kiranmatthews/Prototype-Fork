import * as THREE from 'three';
import { Rail } from '../rails';
import { sfx } from '../audio';
import { acquireEnemyModel, createEnemyVisual } from './runtime';
import { enemySoundGain, finishSound, resetEnemySounds, updateEnemySounds } from './sounds';
import {TAKEDOWNS} from './deaths';
import { ease } from './motion';
import { enemyElasticPulse } from './elasticity';

const {clamp} = THREE.MathUtils;
const delta = new THREE.Vector3(), point = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
export const SPINE_TURN = .46;
export const SHELL_BODY = {width:2.14, height:2, length:3.36};
export const BALL_WAKE = .38;
export const BALL_BRAKE = .18;
export const BALL_SKIN = 'moonbone-vault/moonbone-skull.glb';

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
  private turnFrom = 0;
  private railRestY=0;

  constructor(readonly home: THREE.Vector3, readonly axis: THREE.Vector3,
              range:number, readonly speed:number, coverage:number, url?:string) {
    this.visual=createEnemyVisual('turtle', {appearance:'grindosaurus',url});
    this.group=this.visual.group;
    this.footsteps={kind:'turtle' as const, group:this.group, visual:this.visual,
      state:'patrol', stateT:0, alive:true};
    this.minimum = -range;
    this.maximum = range;
    this.requiredCoverage = clamp(coverage, .1, 1);
    this.position = home.clone();
    this.group.name = 'grindosaurus';
    this.rail = new Rail([-2.1,2.1].map(d=>home.clone().addScaledVector(axis,d).addScaledVector(UP,2.15)),true,false,{inset:1.45,height:.72});
    this.rail.walkable = false;
    this.railRestY=this.rail.object.position.y;
    this.reset();
  }

  reset(): void {
    this.rail.object.position.y=this.railRestY;
    this.moveTo(0);
    this.alive = this.group.visible = this.rail.grindable = this.rail.object.visible = true;
    this.direction = 1;
    this.state = 'patrol';
    this.turnFrom = this.group.rotation.y = Math.atan2(this.axis.x, this.axis.z);
    this.stateT = 0;
    this.visual.reset();
    resetEnemySounds(this.footsteps);
    this.step(0,0,this.home);
  }

  private moveTo(offset:number): void {
    delta.copy(this.home).addScaledVector(this.axis,offset).sub(this.position);
    this.rail.object.position.add(delta);
    this.rail.translate(delta);
    this.position.copy(this.home).addScaledVector(this.axis,offset);
    this.group.position.copy(this.position);
  }

  defeat():void {
    if(!this.alive)return;
    this.alive=this.rail.grindable=false;
    this.body.makeEmpty();
    this.stateT=0;
    this.railRestY=this.rail.object.position.y;
    this.step(0,0,this.position,false);
  }

  step(dt:number, time:number, player:THREE.Vector3, audible=true):void {
    if (!this.alive) {
      if(!this.group.visible)return;
      this.stateT+=dt;
      // The last board contact releases the metal rail. Keep its path
      // fixed while only its unrideable artwork pops free of the shell.
      if(audible)finishSound('grindosaurus',this.stateT,dt,this.position,player);
      const release=clamp(this.stateT/.21,0,1);
      this.rail.object.position.y=this.railRestY+.24*4*release*(1-release)-.49*release*release;
      this.rail.object.visible=release<1;
      this.visual.update(dt,{state:'defeated',stateTime:this.stateT,time,speed:0,alive:false,flung:false,
        grounded:true,verticalVelocity:0});
      this.group.visible=this.stateT<TAKEDOWNS.grindosaurus.seconds;
      return;
    }
    this.stateT += dt;
    const moving = this.speed > 0 && this.maximum > 0;
    if (moving && this.state !== 'turn' && dt > 0) {
      const current = delta.subVectors(this.position,this.home).dot(this.axis);
      const next = current + this.direction*this.speed*dt;
      this.moveTo(clamp(next,this.minimum,this.maximum));
      if (next>=this.maximum || next<=this.minimum) {
        this.direction = next>=this.maximum ? -1 : 1;
        this.turnFrom = this.group.rotation.y;
        this.state = 'turn';
        this.stateT = 0;
      }
    }
    if (this.state === 'turn') {
      const target = Math.atan2(this.axis.x,this.axis.z)+(this.direction<0?Math.PI:0);
      const d = target-this.turnFrom;
      this.group.rotation.y = this.turnFrom+Math.atan2(Math.sin(d),Math.cos(d))*ease(this.stateT/SPINE_TURN);
      if (this.stateT>=SPINE_TURN) { this.state='patrol'; this.stateT=0; }
    }
    const speed = moving && this.state !== 'turn' ? this.speed : 0;
    this.visual.update(dt,{state:this.state,stateTime:this.stateT,time,speed,alive:true,flung:false,
      grounded:true,verticalVelocity:0,alert:dt?Math.max(0,1-this.position.distanceTo(player)/8):0,
      lookYaw:Math.atan2(player.x-this.position.x,player.z-this.position.z)-this.group.rotation.y});
    this.footsteps.state=this.state;
    this.footsteps.stateT=this.stateT;
    if(audible)updateEnemySounds(this.footsteps,dt,speed,player);
    const x=Math.abs(Math.sin(this.group.rotation.y)), z=Math.abs(Math.cos(this.group.rotation.y));
    const {length, width, height}=SHELL_BODY;
    this.body.setFromCenterAndSize(point.copy(this.position).addScaledVector(UP,height/2),
      delta.set(x*length+z*width,height,z*length+x*width));
  }

  /** The X/Z broad phase alone leaves lethal air at diagonal headings.
   * Test the two axes of the turned shell as well as the player's axes. */
  touches(box:THREE.Box3):boolean {
    if (!this.alive || !this.body.intersectsBox(box)) return false;
    const p=box.getCenter(point).sub(this.position), half=box.getSize(delta).multiplyScalar(.5);
    const x=Math.sin(this.group.rotation.y), z=Math.cos(this.group.rotation.y);
    return Math.abs(x*p.x+z*p.z)<=SHELL_BODY.length/2+Math.abs(x)*half.x+Math.abs(z)*half.z &&
      Math.abs(z*p.x-x*p.z)<=SHELL_BODY.width/2+Math.abs(z)*half.x+Math.abs(x)*half.z;
  }
}

/** The Moonbone mask is a single rigid painted shell. Its rotation follows
 * the length travelled by its centre, including the smaller radius inside
 * each quarter pipe. The socket light and anticipation stay on the skull. */
export class AngryBall {
  readonly kind = 'angryball' as const;
  readonly mesh = new THREE.Group();
  readonly box = new THREE.Box3();
  readonly previousBox = new THREE.Box3();
  readonly ready:Promise<void>;
  readonly spawnU:number;
  private readonly lease;
  private readonly skin = new THREE.Group();
  private readonly surfaces = new Set<THREE.MeshStandardMaterial>();
  private readonly normal = UP.clone();
  private readonly rollAxis:THREE.Vector3;
  private readonly lip:number;
  private disposed = false;
  private spin = 0;
  private readonly struck=new THREE.Vector3();
  private readonly entry=new THREE.Quaternion();
  private skinPitch=0;
  private pivot = 0;
  private chargeDirection = 0;
  state:'sleep' | 'wake' | 'roll' | 'brake' | 'wait' = 'sleep';
  stateT = 0;
  u = 0;
  alive = true;
  active = false;

  constructor(readonly bottom:THREE.Vector3, readonly cross:THREE.Vector3,
              readonly flatHalf:number, readonly pipeRadius:number, readonly ballRadius:number,
              readonly activationRadius:number, readonly speed:number, offset:number, url?:string) {
    this.lease=acquireEnemyModel(url??import.meta.env.BASE_URL+BALL_SKIN);
    this.rollAxis = new THREE.Vector3(cross.z,0,-cross.x);
    this.lip = flatHalf+pipeRadius*Math.PI*.5;
    this.spawnU = clamp(offset,-this.lip,this.lip);
    this.mesh.name = 'angry ball';
    this.mesh.add(this.skin);
    this.skin.scale.setScalar(ballRadius*1.96);
    this.ready = this.lease.ready.then(template=>{
      if(this.disposed)return;
      const model=template.clone(true);
      model.traverse(node=>{
        const mesh=node as THREE.Mesh;
        if(!mesh.isMesh)return;
        mesh.castShadow=mesh.receiveShadow=true;
        const copy=(mat:THREE.Material)=>{
          const material=mat.clone() as THREE.MeshStandardMaterial;
          material.userData.shared=false;
          material.emissive.set(0xff4204);
          if(material.map)material.emissiveMap=material.map;
          this.surfaces.add(material);
          return material;
        };
        mesh.material=Array.isArray(mesh.material)?mesh.material.map(copy):copy(mesh.material);
      });
      this.skin.add(model);
      this.mesh.userData.assetReady=true;
      if(this.alive)this.pose();else this.ricochet();
    }).catch(error=>{
      if(this.disposed)return;
      this.mesh.userData.assetError=true;
      if(error?.response?.url!==''&&typeof window!=='undefined')console.warn('Angry Ball failed to load',error);
    });
    this.reset();
  }

  reset():void {
    this.alive=this.mesh.visible=true;
    this.active=false;
    this.u=this.spawnU;
    this.spin=this.stateT=this.chargeDirection=0;
    this.pivot=Math.atan2(-this.cross.z,this.cross.x);
    this.state='sleep';
    this.place();
    this.previousBox.copy(this.box);
    this.pose();
  }

  private place():void {
    const side=Math.sign(this.u);
    const angle=Math.max(0,Math.abs(this.u)-this.flatHalf)/this.pipeRadius;
    const x=angle?side*(this.flatHalf+this.pipeRadius*Math.sin(angle)):this.u;
    this.normal.copy(UP).multiplyScalar(Math.cos(angle)).addScaledVector(this.cross,-side*Math.sin(angle));
    this.mesh.position.copy(this.bottom).addScaledVector(this.cross,x)
      .addScaledVector(UP,this.pipeRadius*(1-Math.cos(angle))).addScaledVector(this.normal,this.ballRadius);
    this.box.setFromCenterAndSize(this.mesh.position,delta.setScalar(2*this.ballRadius));
  }

  private pose():void {
    const wake=this.state==='wake', brake=this.state==='brake';
    const tell=wake?ease(this.stateT/BALL_WAKE):0;
    const dip=wake||brake ? enemyElasticPulse(this.stateT,wake?BALL_WAKE:BALL_BRAKE) : 0;
    this.mesh.quaternion.setFromAxisAngle(this.rollAxis,this.spin+dip*.31*this.chargeDirection);
    this.skin.rotation.y=this.pivot;
    this.skin.rotation.x=dip*.18;
    this.skin.rotation.z=0;
    for(const m of this.surfaces)m.emissiveIntensity=wake?.08+tell*.78:this.active?.13:0;
  }

  private change(state:AngryBall['state']):void {
    this.state=state;
    this.stateT=0;
  }

  private arc(u:number):number {
    return u-Math.sign(u)*Math.max(0,Math.abs(u)-this.flatHalf)*this.ballRadius/this.pipeRadius;
  }

  defeat():void{
    if(!this.alive)return;
    this.alive=this.active=false;
    this.stateT=0;
    this.struck.copy(this.mesh.position);
    this.entry.copy(this.mesh.quaternion);
    this.skinPitch=this.skin.rotation.x;
    this.previousBox.makeEmpty();this.box.makeEmpty();
    this.ricochet();
  }

  private ricochet():void {
    // Both rebounds follow the actual halfpipe normal, including contacts
    // high up the wall. Radius and rigid shell proportions never change.
    const t=clamp(this.stateT/TAKEDOWNS.angryball.seconds,0,1);
    const first=clamp(t/.55,0,1),second=clamp((t-.55)/.28,0,1);
    const up=4*first*(1-first)+.29*4*second*(1-second);
    const ring=enemyElasticPulse(t-.5,.41);
    const spin=(this.chargeDirection||1)*(5.21*(1-(1-first)**2)+1.4*second+.28*ring);
    this.mesh.quaternion.setFromAxisAngle(this.rollAxis,spin).multiply(this.entry);
    this.mesh.position.copy(this.struck).addScaledVector(this.normal,.95*this.ballRadius*up);
    this.skin.rotation.x=this.skinPitch*(1-first)-.42*up+.14*ring;
    this.skin.rotation.z=1.14*ease((t-.33)/.65)+.24*ring;
    for(const m of this.surfaces)m.emissiveIntensity=.75*(1-first)+.51*Math.max(0,-ring);
    this.mesh.visible=t<1;
  }

  step(dt:number, player:THREE.Vector3, audible=true):void {
    if(!this.alive){
      if(this.mesh.visible){
        this.stateT+=dt;this.ricochet();
        if(audible)finishSound('angryball',this.stateT,dt,this.struck,player);
      }
      return;
    }
    this.previousBox.copy(this.box);
    this.stateT+=dt;
    const distance=this.mesh.position.distanceTo(player);
    if(distance>this.activationRadius+(this.active?4:0)){
      if(this.active){this.active=false;this.change('sleep');this.pose();}
      return;
    }
    const x=delta.subVectors(player,this.bottom).dot(this.cross);
    const target=Math.abs(x)<=this.flatHalf?x:Math.sign(x)*(this.flatHalf+
      this.pipeRadius*Math.asin(clamp((Math.abs(x)-this.flatHalf)/this.pipeRadius,0,1)));
    const gap=target-this.u;
    if(!this.active){
      this.active=true;
      this.chargeDirection=Math.sign(gap)||1;
      this.change('wake');
      if(audible)sfx.play('enemyTurtleGrumble',.55*enemySoundGain(distance,18),1.4);
    }
    if(this.state==='wake'&&this.stateT>=BALL_WAKE || this.state==='brake'&&this.stateT>=BALL_BRAKE)this.change('roll');
    if(this.state==='roll'||this.state==='wait'){
      // Ignore small reversals near the target. Otherwise the skull can
      // chase stick jitter backwards, bypassing the brake and its cue.
      if(Math.abs(gap)<.055||!this.speed||this.chargeDirection*gap<0&&Math.abs(gap)<=.28){
        if(this.state!=='wait')this.change('wait');
      }else if(this.chargeDirection*gap<-.28){
        this.chargeDirection=Math.sign(gap);
        this.change('brake');
        if(audible)sfx.play('enemyTurtleStep',.42*enemySoundGain(distance,14),.72);
      }else{
        if(this.state!=='roll')this.change('roll');
        const before=this.u;
        this.u+=clamp(gap,-this.speed*dt,this.speed*dt);
        this.spin+=(this.arc(this.u)-this.arc(before))/this.ballRadius;
        this.place();
      }
    }
    this.pose();
  }

  touches(box:THREE.Box3):boolean {
    return this.alive && this.box.intersectsBox(box) && box.distanceToPoint(this.mesh.position)<=this.ballRadius;
  }

  dispose():void {
    this.disposed=true;
    this.mesh.removeFromParent();
    this.skin.clear();
    for(const material of this.surfaces)material.dispose();
    this.surfaces.clear();
    this.lease.release();
  }
}
