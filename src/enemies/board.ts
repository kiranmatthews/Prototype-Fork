import * as THREE from 'three';
import { Rail } from '../rails';
import { createEnemyVisual } from './runtime';
import { resetEnemySounds, updateEnemySounds } from './sounds';
import { ease } from './motion';

const {clamp} = THREE.MathUtils;
const delta = new THREE.Vector3(), point = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
export const SPINE_TURN = .46;
export const SHELL_BODY = {width:2.14, height:2, length:3.36};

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
              range:number, readonly speed:number, coverage:number) {
    this.visual=createEnemyVisual('grindosaurus');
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
      this.group.visible=this.rail.object.visible=false;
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
    this.visual.update(dt,{state:this.state,stateTime:this.stateT,time,speed,
      verticalVelocity:0,alert:dt?Math.max(0,1-this.position.distanceTo(player)/8):0,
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
