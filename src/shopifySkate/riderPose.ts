import * as THREE from 'three';
import type {Player} from '../player';
import {CONST} from '../tuning';
import {solveTwoBoneIk} from '../animation/ik';
import {closeLoop} from '../animation/loopSeam';
import type {PlayableSkateMotion} from '../skateReferenceLab/playableMotion';
import {relativeRotation} from '../skateReferenceLab/retarget';
import {boardGroundClearance} from '../skateReferenceLab/boardGrounding';
import {skateboardSettings} from '../skateboard/settings';
import {evaluateSkateboardSurfaceHeight} from '../skateboard/model';
import {DEFAULT_SKATE_STANCE} from '../skateMount';
import {PARK_SCALE, RIDER_SCALE} from './riderScale';

const clips = {
  'Slow Stop': 1,
  'Brake Frontside': 1.4,
  'Step Off': 1.3,
  'Stand Idle': 1,
  'Stand Pivot': 1,
  'Jump on Board': 1.2,
} as const;
type StopClip = keyof typeof clips;
type Side = 'Left'|'Right';
const sides: Side[] = ['Left','Right'];
const smooth = THREE.MathUtils.smoothstep;

// Full Shopify skeleton subset needed to transfer the complete off-board / stop /
// stand / pivot / jump-on / tail-scrape motion template to BoneMan, including all
// IK parents (Hand_IKL/R -> HandL/R) and authored elbow/knee poles (Arm_IK, Leg_Target).
const STOCK_NODES = [
  'Armature_V1', 'Root', 'Board', 'Deck',
  'Hip', 'Spine1', 'Spine2', 'Chest', 'Neck', 'Head',
  'Arm_UpperL', 'Arm_LowerL', 'Arm_IKL', 'Hand_IKL', 'HandL',
  'Arm_UpperR', 'Arm_LowerR', 'Arm_IKR', 'Hand_IKR', 'HandR',
  'Leg_UpperL', 'Leg_LowerL', 'Leg_IKL', 'footL', 'toeL', 'Leg_TargetL',
  'Leg_UpperR', 'Leg_LowerR', 'Leg_IKR', 'footR', 'toeR', 'Leg_TargetR',
] as const;

const AXIAL_MAP: ReadonlyArray<readonly [string, string]> = [
  ['hips', 'Hip'],
  ['torsoRoot', 'Spine1'],
  ['spine', 'Spine2'],
  ['chest', 'Chest'],
  ['neck', 'Neck'],
  ['head', 'Head'],
];

// Shopify's Slow Stop hold/scrub, tail-scrape chatter, and Stand Pivot twist constants
// (matched directly to World-CZoNt2LH.js).
const BRAKE_HOLD_START = .30; // jae: 30% into clip where tail is planted and hold begins
const BRAKE_HOLD_END = .50;   // fadeout: 50% end of hold/scrub window
const BRAKE_MIN_SPEED = .5;   // Mae: park m/s target speed for full scrub
const BRAKE_SCRAPE_TIME = .17; // seconds into Slow Stop when tail touches pavement
const BRAKE_FADE_IN = .10;    // Brake.transition
const BRAKE_DRAG_RAMP = .25;  // Dhe: chatter/sway ramp duration
const BRAKE_CHATTER_HZ = 9;   // whe: road-chatter base frequency
const BRAKE_CHATTER_HARMONICS: readonly [number, number][] = [[1,.5],[1.6,.3],[2.3,.2]];
const BRAKE_SWAY_DEG = 1.6;
const BRAKE_SWAY_MIN = .4;    // Ehe
const PIVOT_TWIST_DEG = 25;   // Shopify pivotTwist cap
const INTERRUPT_FADE = .20;   // smooth exit if player interrupts Brake Frontside / Step Off early
const ENTRY_FADE = .20;       // smooth entry ramp when starting from Ride Idle
const STEP_OFF_TILT_THRESHOLD = .25;

// Only the private stand actions loop. The GLB ends with a short corrective
// key, particularly visible on the nose and the leg resting on the tail.
function standingTrack(source:THREE.KeyframeTrack):THREE.KeyframeTrack {
  const track=source.clone(),last=track.times.length-1;
  if(track instanceof THREE.QuaternionKeyframeTrack){
    closeLoop(last,3,i=>new THREE.Quaternion().fromArray(track.values,4*i).normalize(),
      (i,q)=>q.toArray(track.values,4*i),(a,b,t)=>a.clone().slerp(b,t).normalize());
  }else if(track instanceof THREE.VectorKeyframeTrack){
    closeLoop(last,3,i=>new THREE.Vector3().fromArray(track.values,3*i),
      (i,p)=>p.toArray(track.values,3*i),(a,b,t)=>a.clone().lerp(b,t));
  }
  return track;
}

/** Sample Shopify's already-loaded clips on a private skeleton copy so the stock
 * rider and its mixer stay completely independent while transferring the full
 * Shopify motion template (board, hips, torso, head, arms, and feet) to BoneMan. */
class StockFootwork {
  private root = new THREE.Group();
  private mixer = new THREE.AnimationMixer(this.root);
  private actions = new Map<StopClip,THREE.AnimationAction>();
  private wallkickAction: THREE.AnimationAction | null = null;
  private nodes = new Map<string,THREE.Object3D>();
  private rideRefInv = new Map<string,THREE.Quaternion>();
  private rideRefHips = new THREE.Vector3(0, .93, -.06);
  private rideRefDeckY = .055;
  readonly stockArmReach: number;
  current: StopClip | null = null;
  private action: THREE.AnimationAction | null = null;
  private brakeHeld = false;
  private brakeHoldSpeed = 0;
  brakeReleasing = false;
  private interruptWeight = 0;
  weight = 0;

  constructor(stock:{root:THREE.Object3D;clips:THREE.AnimationClip[]}) {
    // Pass 1: clone every listed node AND any intermediate ancestors up to stock.root
    // so no child (such as HandL under Hand_IKL) can ever be orphaned to the floor origin.
    const sources = new Map<string, THREE.Object3D>();
    const addWithAncestors = (source: THREE.Object3D) => {
      let cur: THREE.Object3D | null = source;
      while (cur && cur !== stock.root && cur.name) {
        if (!this.nodes.has(cur.name)) {
          const copy = new THREE.Group(); copy.name = cur.name;
          copy.position.copy(cur.position); copy.quaternion.copy(cur.quaternion); copy.scale.copy(cur.scale);
          this.nodes.set(cur.name, copy);
          sources.set(cur.name, cur);
        }
        cur = cur.parent;
      }
    };
    for(const name of STOCK_NODES){
      const source=stock.root.getObjectByName(name);
      if(source)addWithAncestors(source);
    }
    for(const [name, copy] of this.nodes){
      const parentName = sources.get(name)?.parent?.name ?? '';
      (this.nodes.get(parentName) ?? this.root).add(copy);
    }
    // Capture Shopify's Ride Idle (t = 0) world orientations as the zero-seam delta reference.
    const rideSource = stock.clips.find(c => c.name === 'Ride Idle');
    if (rideSource) {
      const tracks = rideSource.tracks.filter(track => this.nodes.has(track.name.split('.')[0]));
      const rideAction = this.mixer.clipAction(new THREE.AnimationClip('Ride Idle', rideSource.duration, tracks));
      rideAction.reset().setEffectiveWeight(1).play();
      rideAction.time = 0;
      this.mixer.update(0);
      this.root.updateMatrixWorld(true);
      for (const [name, node] of this.nodes) {
        this.rideRefInv.set(name, node.getWorldQuaternion(new THREE.Quaternion()).invert());
      }
      const hipNode = this.nodes.get('Hip');
      if (hipNode) hipNode.getWorldPosition(this.rideRefHips);
      const deckNode = this.nodes.get('Deck');
      if (deckNode) this.rideRefDeckY = deckNode.getWorldPosition(new THREE.Vector3()).y;
      rideAction.stop();
      this.mixer.uncacheAction(rideAction.getClip());
    }
    const armUp = this.nodes.get('Arm_UpperL')?.getWorldPosition(new THREE.Vector3());
    const armMid = this.nodes.get('Arm_LowerL')?.getWorldPosition(new THREE.Vector3());
    const hand = this.nodes.get('HandL')?.getWorldPosition(new THREE.Vector3());
    this.stockArmReach = armUp && armMid && hand
      ? Math.max(.25, armUp.distanceTo(armMid) + armMid.distanceTo(hand))
      : .50;

    for(const name of Object.keys(clips) as StopClip[]){
      const source=stock.clips.find(c=>c.name===name)!;
      const tracks=source.tracks.filter(track=>this.nodes.has(track.name.split('.')[0]))
        .map(track=>name.startsWith('Stand')?standingTrack(track):track);
      const action=this.mixer.clipAction(new THREE.AnimationClip(name,source.duration,tracks));
      if(!name.startsWith('Stand')){action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;}
      this.actions.set(name,action);
    }
    const wallSource=stock.clips.find(c=>c.name==='Wallkick');
    if(wallSource){
      const tracks=wallSource.tracks.filter(track=>this.nodes.has(track.name.split('.')[0]));
      const action=this.mixer.clipAction(new THREE.AnimationClip('Wallkick',wallSource.duration,tracks));
      action.setLoop(THREE.LoopOnce,1);
      action.clampWhenFinished=true;
      this.wallkickAction=action;
    }
  }

  reset():void {
    this.mixer.stopAllAction();this.action=null;this.current=null;
    this.brakeHeld=false;this.brakeHoldSpeed=0;this.brakeReleasing=false;
    this.interruptWeight=0;this.weight=0;
  }
  get wallkickDuration():number {return this.wallkickAction?.getClip().duration ?? 0;}
  /** Sample Shopify's Wallkick clip at an exact time (seconds) on the private skeleton. */
  sampleWallkick(time:number):number {
    const action=this.wallkickAction;
    if(!action)return 0;
    if(this.action)this.reset();
    const dur=action.getClip().duration;
    if(!action.isRunning()){
      action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
    }
    action.paused=true;
    action.time=THREE.MathUtils.clamp(time,0,dur);
    this.mixer.update(0);
    this.root.updateMatrixWorld(true);
    return dur;
  }
  private enter(name:StopClip,fade:number,freezePrev=false):void {
    if(this.current===name)return;
    this.wallkickAction?.stop();
    const prev=this.action;
    const next=this.actions.get(name)!;
    next.paused=false;
    next.reset().setEffectiveWeight(1).setEffectiveTimeScale(clips[name]).play();
    if(prev){
      if(freezePrev)prev.setEffectiveTimeScale(0);
      next.crossFadeFrom(prev,fade,false);
    }
    this.current=name;this.action=next;
    this.interruptWeight=0;
    if(name!=='Slow Stop'){this.brakeHeld=false;this.brakeHoldSpeed=0;this.brakeReleasing=false;}
  }
  get brakeScraping():boolean {
    return this.current==='Slow Stop' && !this.brakeReleasing && (this.action?.time ?? 0) >= BRAKE_SCRAPE_TIME;
  }
  /** True while a full-body Shopify clip owns the ride pose so PlayableSkateMotion
   * stays cleanly in Ride Idle underneath instead of starting a conflicting push clip. */
  get ownsRidePose():boolean {
    if(!this.current)return false;
    if(this.current==='Slow Stop' && this.brakeReleasing)return false;
    return this.interruptWeight<=0;
  }
  get canStepOn():boolean {
    return this.current==='Stand Idle' || this.current==='Stand Pivot' ||
      (this.current==='Step Off' && this.pitch>=STEP_OFF_TILT_THRESHOLD) ||
      (this.current==='Slow Stop' && this.pitch>=.22);
  }
  step(dt:number,input:Player['parkRidePose'],speedPark:number,phase:string,firstGroundFrame:boolean):number {
    const canStart=phase!=='land' && phase!=='mount';
    // Only a fresh placement can skip straight to standing. The rest timer
    // can fill during a landing, while both shoes are still on a flat deck.
    if(firstGroundFrame && !this.current && canStart && input.push>=0)this.enter('Stand Idle',0);
    if(input.push>=0 && this.interruptWeight<=0 && this.canStepOn){
      this.enter('Jump on Board', this.current==='Step Off' ? .18 : .15);
    }
    if(this.current==='Jump on Board'){
      const dur=this.action!.getClip().duration;
      // Allow an immediate brake/stop to crossfade smoothly; always let Jump on Board
      // finish its natural ease-out tail instead of hard-cutting weight to 0 mid-clip.
      if(input.rest>0 && input.push<0){
        this.enter('Brake Frontside',.22);
      }else if(input.braking && this.action!.time>=.70){
        this.enter('Slow Stop',.12);
      }else if(this.action!.time>=dur){
        this.reset();return 0;
      }
    }else if(input.rest>0){
      this.interruptWeight=0;
      if(!this.current){
        if(!canStart)return 0;
        // A freshly placed rider is already standing. A rolling stop starts
        // with a partial rest timer and still plays the brake and step off.
        const standing=firstGroundFrame && input.rest>=.5;
        this.enter(standing?'Stand Idle':'Brake Frontside',0);
        this.weight=standing?1:0;
      }else if(this.current==='Slow Stop'){
        // If Slow Stop already has the tail planted down and nose pitched up, flow
        // directly into Stand Idle / Stand Pivot instead of flattening through
        // Brake Frontside and re-tilting the tail down a second time.
        if(this.pitch>.22){
          this.enter(Math.abs(input.steer)>.3?'Stand Pivot':'Stand Idle',.28,true);
        }else{
          this.enter('Brake Frontside',.16);
        }
      }else if(this.current==='Brake Frontside'){
        // Match Shopify's Rae = 0.15 cross-fade into Step Off once rest reaches parkBoardStanding.
        if(this.action!.time>=this.action!.getClip().duration-.15 && input.rest>=.49)this.enter('Step Off',.15);
      }else if(this.current!=='Step Off' || this.action!.time>=this.action!.getClip().duration-.04){
        this.enter(Math.abs(input.steer)>.3?'Stand Pivot':'Stand Idle',.25);
      }
    }else if(input.braking && input.charge<.15){
      this.interruptWeight=0;
      if(this.current!=='Slow Stop'){
        if(!this.current && !canStart)return 0;
        const fresh=!this.current;
        this.enter('Slow Stop',fresh ? 0 : .14);
        if(fresh)this.weight=0;
        this.brakeHeld=false;this.brakeHoldSpeed=0;this.brakeReleasing=false;
      }else if(this.brakeReleasing){
        // Player re-pressed brake mid-recovery: re-engage smoothly from current frame.
        this.brakeReleasing=false;
        this.action!.setEffectiveTimeScale(clips['Slow Stop']);
        const dur=this.action!.getClip().duration;
        this.brakeHeld=this.action!.time>=BRAKE_HOLD_START*dur;
        if(this.brakeHeld)this.brakeHoldSpeed=Math.max(speedPark,BRAKE_MIN_SPEED+.1);
      }
      const action=this.action!, dur=action.getClip().duration;
      const holdStart=BRAKE_HOLD_START*dur, holdEnd=BRAKE_HOLD_END*dur;
      // A paused mixer reports a time scale of zero. Scrub on the simulation
      // clock so the hold follows the wheels and never seeks on release.
      const stride=Math.max(0,dt)*clips['Slow Stop'];
      const nextT=action.time+stride;
      if(!this.brakeHeld && nextT>=holdStart){
        this.brakeHeld=true;
        this.brakeHoldSpeed=Math.max(speedPark,BRAKE_MIN_SPEED+.1);
      }
      if(this.brakeHeld){
        const span=this.brakeHoldSpeed-BRAKE_MIN_SPEED;
        const u=span>.001?THREE.MathUtils.clamp((this.brakeHoldSpeed-speedPark)/span,0,1):1;
        const target=THREE.MathUtils.clamp(holdStart+u*(holdEnd-holdStart),action.time-stride,nextT);
        action.time=target;
        action.paused=true;
      }else{
        action.paused=false;
      }
    }else if(this.current==='Slow Stop'){
      // Brake released while rolling: unpause and play the nose stomp-down cleanly back into Ride Idle.
      const action=this.action!, dur=action.getClip().duration;
      this.brakeReleasing=true;
      action.paused=false;
      action.setEffectiveTimeScale(input.charge>.15 ? 2.4 : 1.3);
      if(action.time>=dur-.01){this.reset();return 0;}
    }else if(this.current){
      // Smoothly fade out from current weight if player pushes off / charges mid Brake Frontside
      // or flat Step Off (instead of hard-snapping back to Ride Idle on a single frame).
      if(this.interruptWeight<=0)this.interruptWeight=this.weight>0?this.weight:1;
      this.interruptWeight=Math.max(0,this.interruptWeight-Math.max(0,dt)/INTERRUPT_FADE);
      if(this.interruptWeight<=0){this.reset();return 0;}
      this.root.updateMatrixWorld(true);
      this.weight=this.interruptWeight;
      return smooth(this.weight,0,1);
    }else{
      return 0;
    }
    this.mixer.update(dt);this.root.updateMatrixWorld(true);
    const t=this.action!.time, dur=this.action!.getClip().duration;
    if(this.current==='Jump on Board'){
      const fadeOut=1-smooth(t,.86,dur);
      this.weight=fadeOut;
      return fadeOut;
    }
    if(this.current==='Slow Stop'){
      if(this.brakeReleasing){
        const tail=1-smooth(t,BRAKE_HOLD_END*dur,dur*.95);
        this.weight=Math.min(this.weight,tail);
        return smooth(this.weight,0,1);
      }
      this.weight=Math.min(1,this.weight+Math.max(0,dt)/BRAKE_FADE_IN);
      return smooth(this.weight,0,1);
    }
    this.weight=Math.min(1,this.weight+Math.max(0,dt)/ENTRY_FADE);
    return smooth(this.weight,0,1);
  }
  position(name:string):THREE.Vector3 {return this.nodes.get(name)!.getWorldPosition(new THREE.Vector3());}
  has(name:string):boolean {return this.nodes.has(name);}
  get rideHipY():number {return this.rideRefHips.y;}
  get rideHipZ():number {return this.rideRefHips.z;}
  get rideDeckY():number {return this.rideRefDeckY;}
  onBoard(p:THREE.Vector3):THREE.Vector3 {
    // The deck mesh has a 90-degree modelling rotation under the board control.
    return p.clone().sub(this.position('Deck')).applyQuaternion(this.nodes.get('Board')!.getWorldQuaternion(new THREE.Quaternion()).invert());
  }
  get pitch():number {
    return Math.asin(THREE.MathUtils.clamp(this.nodes.get('Board')!.getWorldDirection(new THREE.Vector3()).y,-1,1));
  }
  /** World-space rotation delta from Shopify's Ride Idle (t=0) to the live clip,
   * mapped into BoneMan's world frame and mirrored cleanly across the travel plane in fakie. */
  deltaWorld(name:string,mirrored:boolean,basisQ:THREE.Quaternion,basisInv:THREE.Quaternion):THREE.Quaternion {
    const node=this.nodes.get(name), refInv=this.rideRefInv.get(name);
    if(!node || !refInv)return new THREE.Quaternion();
    const q=node.getWorldQuaternion(new THREE.Quaternion()).multiply(refInv).normalize();
    if(mirrored)q.set(-q.x,-q.y,q.z,q.w);
    return basisQ.clone().multiply(q).multiply(basisInv).normalize();
  }
}

function placeWorld(node:THREE.Object3D,world:THREE.Vector3):void {
  node.position.copy(node.parent!.worldToLocal(world.clone()));
  node.updateWorldMatrix(false,true);
}
function worldTurn(node:THREE.Object3D,axis:THREE.Vector3,radians:number):void {
  const local=axis.clone().applyQuaternion(relativeRotation(node.parent).invert());
  node.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(local,radians));node.updateWorldMatrix(false,true);
}

/** Fade clearance at the edge of the body, including on slopes. A hard
 * inside/outside test used to move a glove an entire palm width in one tick. */
function clearTorso(target:THREE.Vector3, hip:THREE.Vector3, chest:THREE.Vector3, shoulder:THREE.Vector3,
  out:THREE.Vector3, up:THREE.Vector3, forward:THREE.Vector3, wall:boolean):void {
  const delta=target.clone().sub(hip.clone().lerp(chest,.5));
  const depth=wall?.38:.30;
  const band=smooth(target.clone().sub(hip).dot(up),-.32,-.14)
    * (1-smooth(target.clone().sub(shoulder).dot(up),.12,.28))
    * (1-smooth(Math.abs(delta.dot(forward)),depth-.10,depth+.10));
  target.addScaledVector(out,Math.max(0,(wall?.32:.23)-delta.dot(out))*band);
}

/** Ease into extension in the same unscaled space as the two-bone solve.
 * A hard reach clamp locks the joint, then opens it tens of degrees on
 * the first frame back inside reach. Only use on free hands and swing feet. */
function softenReach(root:THREE.Object3D,mid:THREE.Object3D,end:THREE.Object3D,
  target:THREE.Vector3,weight:number,minimum=0):void {
  if(weight<=0)return;
  const space=root.parent!,origin=root.position;
  const local=(joint:THREE.Object3D)=>space.worldToLocal(joint.getWorldPosition(new THREE.Vector3()));
  const bend=local(mid),reach=origin.distanceTo(bend)+bend.distanceTo(local(end));
  const delta=space.worldToLocal(target.clone()).sub(origin);
  const length=delta.length();
  if(length<1e-6 || reach<1e-6)return;
  const ratio=length/reach;
  const eased=ratio>.82 ? .82+.15*(1-Math.exp(-((ratio-.82)/.15))) : Math.max(minimum,ratio);
  target.lerp(space.localToWorld(delta.multiplyScalar(eased/ratio).add(origin)),weight);
}

/** The source elbow and a relaxed anatomical bend define one continuous
 * plane. Solve the complete gesture, then blend both joints, so even the
 * first and last fractions of a stop use the incoming rider's elbow. */
function poseArm(arm:{root:THREE.Object3D;mid:THREE.Object3D;end:THREE.Object3D},
  shoulder:THREE.Vector3, target:THREE.Vector3, elbow:THREE.Vector3,
  out:THREE.Vector3, facing:THREE.Vector3, up:THREE.Vector3, weight:number, wall=false):void {
  const aim=target.clone().sub(shoulder);
  const distance=aim.length();
  if(distance<1e-6)return;
  aim.divideScalar(distance);
  softenReach(arm.root,arm.mid,arm.end,target,1,wall?.52:.44);
  const relaxed=out.clone().multiplyScalar(.75).addScaledVector(facing,-.55).addScaledVector(up,-.25).projectOnPlane(aim);
  elbow.addScaledVector(out,wall?.32:.28).addScaledVector(facing,wall?-.24:-.26).addScaledVector(up,-.18).projectOnPlane(aim);
  const confidence=smooth(elbow.length(),.025,.16);
  const high=smooth(elbow.normalize().dot(up),-.08,.32)*(1-smooth(aim.dot(up),0,.35));
  if(relaxed.lengthSq()>1e-6)elbow.lerp(relaxed.normalize(),1-confidence*(1-high));
  const pole=elbow.normalize().add(shoulder);
  const initialUpper=arm.root.quaternion.clone(),initialLower=arm.mid.quaternion.clone();
  solveTwoBoneIk({root:arm.root,mid:arm.mid,end:arm.end,target,pole,solveSpace:arm.root.parent!,tolerance:.001});
  if(weight<1){
    arm.root.quaternion.slerp(initialUpper,1-weight);
    arm.mid.quaternion.slerp(initialLower,1-weight);
    arm.root.updateWorldMatrix(false,true);
  }
}

/** Distance from the animated socket to the lowest actual outsole vertex. */
function soleOffset(shoe:THREE.Mesh,socket:THREE.Vector3,up:THREE.Vector3):number {
  shoe.updateWorldMatrix(true,false);
  const vertices=shoe.geometry.getAttribute('position'),e=shoe.matrixWorld.elements;
  const x=up.x*e[0]+up.y*e[1]+up.z*e[2],y=up.x*e[4]+up.y*e[5]+up.z*e[6],z=up.x*e[8]+up.y*e[9]+up.z*e[10];
  let low=Infinity;
  for(let i=0;i<vertices.count;i++)low=Math.min(low,x*vertices.getX(i)+y*vertices.getY(i)+z*vertices.getZ(i));
  return socket.dot(up)-(low+up.x*e[12]+up.y*e[13]+up.z*e[14]);
}

type NodeTransform = {p:THREE.Vector3;q:THREE.Quaternion;s:THREE.Vector3};
interface StandSnapshot {
  nodes: NodeTransform[];
  front: Side;
  boardScale: THREE.Vector3;
  boardLocalQ: THREE.Quaternion;
  boardPosRel: THREE.Vector3;
  boardWorldQ: THREE.Quaternion;
  highSign: 1 | -1;
  tailFootRel: THREE.Vector3;
  groundFootRel: THREE.Vector3;
  hipsRel: THREE.Vector3;
  forward: THREE.Vector3;
  side: THREE.Vector3;
  up: THREE.Vector3;
  bodyYaw: number;
}
export interface StandDismountStep {
  active: boolean;
  boardVisible: boolean;
  boardAlpha: number;
  triggerInk: boolean;
}
const STAND_DISMOUNT_DURATION = .58;

export class ParkRiderPose {
  private footwork: StockFootwork;
  private heading = NaN;
  private yawRate = 0;
  private lean = 0;
  private soleFit = 0;
  private pivotShare = 0;
  private front:Side = 'Left';
  private readonly support = new THREE.Plane();
  private readonly body:THREE.Object3D;
  private readonly boardMount:THREE.Object3D;
  private readonly axialJoints: {id:string;stock:string;node:THREE.Object3D}[];
  private readonly spine:THREE.Object3D | null;
  private readonly chest:THREE.Object3D | null;
  private readonly hips:THREE.Object3D;
  private readonly allNodes:THREE.Object3D[];
  private readonly legs;
  private readonly arms;
  private standSnapshot: StandSnapshot | null = null;
  private lastStopWeight = 0;
  private lastStopClip: StopClip | null = null;
  private brakeShare = 0;
  private brakeClock = 0;
  private chatterClock = 0;
  private dismountActive = false;
  private dismountTime = 0;
  private dismountInkSent = false;
  private dismountSnap: StandSnapshot | null = null;
  private rideRefByFront: Partial<Record<Side, {
    axialInBasis: THREE.Quaternion[];
    wristInBasis: THREE.Quaternion[];
    ankleInBasis: THREE.Quaternion[];
    hipY: number;
    boardY: number;
  }>> = {};
  private wallPlantWeight = 0;
  private wallPlantTime = 0;
  private wallPlantPushOut = 0;
  private wallPlantFront: Side = 'Left';
  private readonly wallPlantNormal = new THREE.Vector3(0, 0, 1);
  private readonly wallPlantExit = new THREE.Vector3(0, 0, 1);
  private readonly wallPlantSpot = new THREE.Vector3();
  private readonly wallPlane = new THREE.Plane();
  constructor(private player:Player,private board:THREE.Object3D,stock:ConstructorParameters<typeof StockFootwork>[0]) {
    this.footwork=new StockFootwork(stock);
    const rig=player.animationRig, joint=(id:string)=>rig.jointsById.get(id)!.node;
    this.body=rig.root;
    this.boardMount=board.parent!;
    this.hips=joint('hips');
    this.spine=rig.jointsById.get('spine')?.node ?? null;
    this.chest=rig.jointsById.get('chest')?.node ?? this.spine;
    this.axialJoints=AXIAL_MAP
      .map(([id,stockName])=>{const j=rig.jointsById.get(id);return j && this.footwork.has(stockName)?{id,stock:stockName,node:j.node}:null;})
      .filter((x):x is {id:string;stock:string;node:THREE.Object3D}=>x!==null);
    const rider=rig.root.getObjectByName('procedural-rider');
    this.allNodes=[...new Set([this.body,...(rider?[rider]:[]),this.boardMount,...rig.joints.map(j=>j.node),board])];
    this.legs=sides.map(side=>{
      const ankle=joint('ankle'+side);
      return {side,root:joint('hip'+side),mid:joint('knee'+side),ankle,
        socket:ankle.getObjectByName('socket-foot-'+side.toLowerCase())!,
        sole:ankle.getObjectByName('sole-'+side.toLowerCase()) as THREE.Mesh};
    });
    this.arms=sides.map(side=>({
      side,
      root:joint('shoulder'+side),
      mid:joint('elbow'+side),
      end:joint('wrist'+side),
    }));
    player.onPresentationRestart(()=>this.restartForTake());
  }

  /** One set of hooks for the game and the embedded park rider. */
  install(skate:PlayableSkateMotion):void {
    skate.groundPose=(dt,riding,phase,chargeWeight)=>this.update(dt,riding,phase,chargeWeight);
    skate.groundCarve=()=>this.carveLean;
    skate.wallPlantPose=dt=>this.updateWallPlant(dt);
    skate.holdRidePose=()=>this.ownsRidePose;
    skate.groundPoseOwnsPush=()=>this.ownsPush;
    skate.standDismount={
      canBegin:()=>this.canStandDismount(),
      begin:()=>this.beginStandDismount(),
      cancel:()=>this.cancelStandDismount(),
      step:dt=>this.stepStandDismount(dt),
    };
  }

  /** True while park footwork owns rest, step-on push, or its release back to ride. */
  get ownsPush():boolean {
    const input=this.player.parkRidePose;
    if(input.rest>0)return true;
    const cur=this.footwork.current;
    if(cur==='Jump on Board')return true;
    const placed=!cur && !Number.isFinite(this.heading);
    if(input.push>=0 && (placed || this.footwork.canStepOn))return true;
    return this.footwork.weight>=.25;
  }

  reset():void {
    this.heading=NaN;this.yawRate=this.lean=this.pivotShare=0;this.footwork.reset();
    this.soleFit=0;
    this.brakeShare=this.brakeClock=this.chatterClock=0;
    this.standSnapshot=null;this.lastStopWeight=0;this.lastStopClip=null;
    this.wallPlantWeight=0;this.wallPlantTime=0;this.wallPlantPushOut=0;
    this.cancelStandDismount();
  }

  /** Where a take starts (Player.onPresentationRestart) the ride poses measured
   * off the drawn rider are measured again, as at the first run. */
  private restartForTake():void {
    this.reset();
    this.front='Left';this.rideRefByFront={};
    this.wallPlantFront='Left';
    this.wallPlantNormal.set(0,0,1);this.wallPlantExit.set(0,0,1);this.wallPlantSpot.set(0,0,0);
  }

  get brakeScraping():boolean {
    return this.footwork.brakeScraping && this.lastStopWeight > .2;
  }

  get ownsRidePose():boolean {
    return this.footwork.ownsRidePose;
  }

  /** Signed park carve lean (-1..1, + = left turn, - = right turn), faded out whenever
   * stop/stand/brake footwork owns the pose so PlayableSkateMotion can mix crouching into hard turns. */
  get carveLean():number {
    return this.lean * (1 - this.lastStopWeight);
  }

  canStandDismount():boolean {
    return this.standSnapshot!==null && this.lastStopWeight>.35 && this.lastStopClip!=='Jump on Board';
  }

  beginStandDismount():boolean {
    if(!this.canStandDismount() || !this.standSnapshot)return false;
    this.dismountSnap=this.standSnapshot;
    this.dismountActive=true;
    this.dismountTime=0;
    this.dismountInkSent=false;
    this.footwork.reset();
    this.heading=NaN;this.yawRate=this.lean=this.pivotShare=0;
    return true;
  }

  cancelStandDismount():void {
    this.dismountActive=false;
    this.dismountTime=0;
    this.dismountInkSent=false;
    this.dismountSnap=null;
  }

  update(dt:number,riding:boolean,phase:string,chargeWeight?:number):void {
    if(!riding){
      this.soleFit=0;
      if(Number.isFinite(this.heading)){this.heading=NaN;this.yawRate=this.lean=this.pivotShare=0;this.footwork.reset();}
      this.brakeShare=this.brakeClock=this.chatterClock=0;
      if(!this.dismountActive){this.lastStopWeight=0;this.lastStopClip=null;}
      return;
    }
    this.cancelStandDismount();
    const p=this.player, input=p.parkRidePose, up=input.normal.clone().normalize();
    const heading=Math.atan2(input.forward.x,input.forward.z);
    const firstGroundFrame=!Number.isFinite(this.heading);
    const delta=heading-this.heading;
    const rate=dt>0 && Number.isFinite(delta)?Math.atan2(Math.sin(delta),Math.cos(delta))/dt:0;
    this.heading=heading;
    // Shopify's lean and stop are written in the park's metres. BoneMan's
    // rig and speed are in rider space, so its lengths are enlarged to his.
    const speed=Math.abs(p.speed)*RIDER_SCALE,m=PARK_SCALE;
    this.yawRate=THREE.MathUtils.damp(this.yawRate,speed>.15 && Math.abs(rate)<6?rate:0,8,dt);
    // Shopify blends steering and a centripetal lean against 30 m/s² gravity.
    const physical=THREE.MathUtils.clamp(Math.atan2(speed*this.yawRate,30)/(Math.PI/6),-1,1);
    const steer=-input.steer*smooth(speed,.3,7);
    this.lean=THREE.MathUtils.damp(this.lean,THREE.MathUtils.clamp(.7*steer+.7*physical,-1,1),8,dt);
    // Authoritative stance from Player (Regular = Left foot forward, Fakie = Right foot forward).
    // Never guess from instantaneous shoe positions, which can misread mid-push or mid-revert.
    const authoritativeFront: Side = input.stance===DEFAULT_SKATE_STANCE ? 'Left' : 'Right';
    if(!this.footwork.current || this.footwork.current==='Slow Stop' || this.footwork.current==='Brake Frontside'){
      this.front=authoritativeFront;
    }
    const stop=this.footwork.step(dt,input,speed,phase,firstGroundFrame);
    this.lastStopWeight=stop;
    this.lastStopClip=this.footwork.current;
    // Exact Shopify brakeDrag tail-scrape chatter & balance sway while tail kisses the road.
    const scraping=this.footwork.brakeScraping;
    const rampStep=dt/BRAKE_DRAG_RAMP;
    this.brakeShare=this.footwork.current==='Slow Stop'
      ? this.brakeShare+THREE.MathUtils.clamp((scraping?1:0)-this.brakeShare,-rampStep,rampStep)
      : 0;
    let chatterPitch=0, brakeSway=0;
    if(this.brakeShare>0 && stop>0){
      const d=THREE.MathUtils.clamp(speed/8,0,1);
      const u=this.brakeShare*stop;
      this.brakeClock+=dt;
      this.chatterClock+=dt*(.5+.5*d);
      let wave=.5;
      for(const [freq,amp] of BRAKE_CHATTER_HARMONICS)wave+=.5*amp*Math.sin(2*Math.PI*BRAKE_CHATTER_HZ*freq*this.chatterClock);
      chatterPitch=THREE.MathUtils.degToRad(3)*d*u*wave;
      brakeSway=THREE.MathUtils.degToRad(BRAKE_SWAY_DEG)*THREE.MathUtils.lerp(BRAKE_SWAY_MIN,1,d)*u*Math.sin(2*Math.PI*1.3*this.brakeClock);
    }else{
      this.brakeClock=this.chatterClock=0;
    }
    // Exact Shopify pivotTwist anticipation during Stand Pivot.
    const pivotTarget=this.footwork.current==='Stand Pivot' ? THREE.MathUtils.clamp((Number.isFinite(rate)?rate:0)/4,-1,1) : 0;
    this.pivotShare+=(pivotTarget-this.pivotShare)*(1-Math.exp(-8*dt));
    const pivotTwist=THREE.MathUtils.degToRad(PIVOT_TWIST_DEG)*this.pivotShare*stop;

    const forward=input.forward.clone().projectOnPlane(up).normalize();
    const loaded=phase==='ride' || phase==='charge';
    // A stop can already be waiting as the landing rebounds. Keep both
    // soles seated until the push or step off actually lifts a shoe.
    const planted=loaded || phase==='land' && (input.rest>0 || input.push>=0);
    this.soleFit=THREE.MathUtils.clamp(this.soleFit+(planted?1:-1)*dt/.13,0,1);
    const fit=smooth(this.soleFit,0,1);
    const rolling=loaded || phase.startsWith('push');
    const mirrored=this.front==='Right';
    const heelside=mirrored ? this.lean<0 : this.lean>0;
    const carveMag=Math.abs(this.lean);
    const hardCarve=smooth(carveMag,.28,1);
    const angleScale=!loaded ? .6 : heelside ? .56 : .42;
    const angle=rolling?this.lean*(Math.PI/6)*angleScale*(1-stop):0;
    const crouch=rolling?(.045*(chargeWeight??input.charge)+(.02*carveMag+.025*hardCarve)*(1-input.charge*.75))*(1-stop):0;
    // Capture BoneMan's pure upright Ride Idle joint orientations in the travel basis
    // once per stance so airborne Shopify clips (Wallkick) apply exact deltas cleanly
    // without stacking OLLIE_LOW_A's air tuck on top.
    if(phase==='ride' && !stop && Math.abs(angle)<.02 && crouch<.01 && !this.rideRefByFront[this.front]){
      const sideCap=new THREE.Vector3().crossVectors(up,forward).normalize();
      const rightCap=sideCap.clone().negate();
      const basisQCap=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(forward,up,rightCap));
      const basisInvCap=basisQCap.clone().invert();
      p.animationRig.root.updateWorldMatrix(true,true);
      this.rideRefByFront[this.front]={
        axialInBasis:this.axialJoints.map(j=>basisInvCap.clone().multiply(relativeRotation(j.node)).normalize()),
        wristInBasis:this.arms.map(a=>basisInvCap.clone().multiply(relativeRotation(a.end)).normalize()),
        ankleInBasis:this.legs.map(l=>basisInvCap.clone().multiply(relativeRotation(l.ankle)).normalize()),
        hipY:this.hips.getWorldPosition(new THREE.Vector3()).sub(p.pos).dot(up),
        boardY:this.board.getWorldPosition(new THREE.Vector3()).sub(p.pos).dot(up),
      };
    }
    if(!stop && !fit && Math.abs(angle)<.0005 && crouch<.0005)return;
    const side=new THREE.Vector3().crossVectors(up,forward).normalize();
    const right=side.clone().negate(); // forward × up (right-handed basis Z)
    const stockSide=mirrored ? side.clone() : right.clone(); // toeside in Regular (-side) / Fakie (+side)
    const rig=p.animationRig.root, board=this.board;
    rig.updateWorldMatrix(true,true);

    // Snapshot base Ride Idle world orientations BEFORE modifying axial joints.
    const baseAxialQ=this.axialJoints.map(j=>relativeRotation(j.node));
    const wristTurns=this.arms.map(arm=>relativeRotation(arm.end));
    const leanTurn=new THREE.Quaternion().setFromAxisAngle(forward,-angle);
    const feet=this.legs.map(leg=>{
      const rootPos=leg.root.getWorldPosition(new THREE.Vector3());
      const midPos=leg.mid.getWorldPosition(new THREE.Vector3());
      const endPos=leg.ankle.getWorldPosition(new THREE.Vector3());
      const chord=endPos.sub(rootPos), chordLenSq=chord.lengthSq();
      const poleDir=midPos.sub(rootPos);
      if(chordLenSq>1e-6)poleDir.addScaledVector(chord,-poleDir.dot(chord)/chordLenSq);
      if(poleDir.lengthSq()>1e-6)poleDir.normalize().applyQuaternion(leanTurn);
      else poleDir.copy(stockSide);
      if(stop>0){
        poleDir.lerp(stockSide,stop*.65);
        if(poleDir.dot(stockSide)<.35)poleDir.addScaledVector(stockSide,.35-poleDir.dot(stockSide));
        poleDir.normalize();
      }
      return {...leg,target:leg.socket.getWorldPosition(new THREE.Vector3()),swing:0,
        q:relativeRotation(leg.ankle,rig),poleDir};
    });
    const hip=this.hips.getWorldPosition(new THREE.Vector3());
    hip.addScaledVector(side,.75*m*Math.sin(angle)).addScaledVector(up,-crouch*m);
    const settings=skateboardSettings.value,scale=settings.overallScale;
    const deckAt=(x:number,z:number)=>board.localToWorld(new THREE.Vector3(x,
      (settings.boardToGroundDistance+evaluateSkateboardSurfaceHeight(settings,x/scale,z/scale))*scale,z));
    const brakeClip=this.footwork.current==='Slow Stop';
    const boardPitch=(this.footwork.pitch+chatterPitch)*stop;
    const idQ=new THREE.Quaternion();

    if(stop>0){
      // Fade from the same fitted ride contacts used at zero weight. At
      // step-on release a raw retarget socket may be below the sculpted deck.
      if(loaded && fit && stop<1){
        for(const foot of feet){
          const local=board.worldToLocal(foot.target.clone());
          const seated=deckAt(local.x,local.z).addScaledVector(up,soleOffset(foot.sole,foot.target,up));
          foot.target.lerp(seated,fit);
        }
      }
      const basisMat=new THREE.Matrix4().makeBasis(forward,up,right);
      const basisQ=new THREE.Quaternion().setFromRotationMatrix(basisMat);
      const basisInv=basisQ.clone().invert();
      const rigWorldQ=relativeRotation(rig);
      const rigWorldInv=rigWorldQ.clone().invert();

      const worldScale=board.getWorldScale(new THREE.Vector3());
      const boardForward=board.getWorldDirection(new THREE.Vector3()).dot(forward)>=0?1:-1;
      const halfDeck=(boardForward>0?settings.deckTailLength:settings.deckNoseLength)*scale;
      // Map Shopify's ~0.46 m deck reference cleanly onto BoneMan's scaled board length (~1:1 with PARK_SCALE at 0.74).
      const longitudinal=halfDeck*worldScale.z/.46;
      const legReach=feet.reduce((min,foot)=>{
        const u=foot.root.getWorldPosition(new THREE.Vector3()),k=foot.mid.getWorldPosition(new THREE.Vector3());
        const a=foot.ankle.getWorldPosition(new THREE.Vector3());
        return Math.min(min,u.distanceTo(k)+k.distanceTo(a));
      },Infinity);
      const strideScale=Math.min(longitudinal,legReach/.783);
      const deck=this.footwork.position('Deck'),stockHips=this.footwork.position('Hip');
      const boardOrigin=board.getWorldPosition(new THREE.Vector3());
      boardOrigin.addScaledVector(forward,deck.x*longitudinal*stop).addScaledVector(stockSide,deck.z*m*stop);
      placeWorld(board,boardOrigin);
      worldTurn(board,side,-boardPitch);
      this.support.setFromNormalAndCoplanarPoint(up,p.pos);
      const clearance=boardGroundClearance(board,this.support);
      placeWorld(board,board.getWorldPosition(boardOrigin).addScaledVector(up,(.002*m-clearance)*stop));

      hip.addScaledVector(forward,stockHips.x*strideScale*stop)
        .addScaledVector(stockSide,(stockHips.z-this.footwork.rideHipZ)*m*stop)
        .addScaledVector(up,(stockHips.y-this.footwork.rideHipY)*Math.min(m,strideScale)*stop);

      // 1. Full-body axial retargeting (hips -> spine -> chest -> neck -> head) using exact
      //    Shopify world-space rotation deltas from Ride Idle, mirrored cleanly in fakie.
      placeWorld(this.hips,hip);
      const jumpOnClip=this.footwork.current==='Jump on Board';
      for(let i=0;i<this.axialJoints.length;i++){
        const j=this.axialJoints[i];
        const deltaW=this.footwork.deltaWorld(j.stock,mirrored,basisQ,basisInv);
        const blended=idQ.clone().slerp(deltaW,stop);
        const wantW=blended.multiply(baseAxialQ[i]).normalize();
        const parentW=relativeRotation(j.node.parent);
        j.node.quaternion.copy(parentW.invert().multiply(wantW)).normalize();
        j.node.updateWorldMatrix(false,true);
      }
      // BoneMan's Ride Idle spine/head sits slightly more hunched than Shopify's upright
      // hoodie skater; gently counter-pitch torso & skull during deep forward lunges
      // (Jump on Board / Stand Pivot) so he looks confidently ahead down the park.
      if((jumpOnClip || this.footwork.current==='Stand Pivot') && stop>0){
        const chestNow=this.chest ?? this.spine;
        if(chestNow){
          const cUpNow=new THREE.Vector3(0,1,0).applyQuaternion(relativeRotation(chestNow));
          const fwdLean=Math.asin(THREE.MathUtils.clamp(cUpNow.dot(forward),-1,1));
          const maxLean=jumpOnClip ? THREE.MathUtils.degToRad(34) : THREE.MathUtils.degToRad(16);
          if(fwdLean>maxLean){
            const relief=(fwdLean-maxLean)*stop;
            if(this.spine && this.chest && this.spine!==this.chest){
              worldTurn(this.spine,side,-relief*.45);
              worldTurn(this.chest,side,-relief*.55);
            }else{
              worldTurn(chestNow,side,-relief);
            }
          }
        }
        const headNode=this.axialJoints.find(j=>j.id==='head')?.node;
        const neckNode=this.axialJoints.find(j=>j.id==='neck')?.node;
        if(headNode){
          const hFwd=new THREE.Vector3(0,0,1).applyQuaternion(relativeRotation(headNode));
          const downPitch=-Math.asin(THREE.MathUtils.clamp(hFwd.y,-1,1));
          const maxHeadDown=THREE.MathUtils.degToRad(26);
          if(downPitch>maxHeadDown){
            const lift=(downPitch-maxHeadDown)*stop;
            if(neckNode)worldTurn(neckNode,side,-lift*.35);
            worldTurn(headNode,side,-lift*.65);
          }
        }
      }
      if(Math.abs(-angle+brakeSway)>.0005)worldTurn(this.hips,forward,-angle+brakeSway);
      if(Math.abs(brakeSway)>.0005 && this.chest)worldTurn(this.chest,forward,brakeSway*1.1);
      if(Math.abs(pivotTwist)>.001){
        if(this.spine && this.chest && this.spine!==this.chest){
          worldTurn(this.spine,up,pivotTwist*.45);
          worldTurn(this.chest,up,pivotTwist*.55);
        }else if(this.chest){
          worldTurn(this.chest,up,pivotTwist);
        }
      }
      rig.updateWorldMatrix(true,true);

      // 2. Full Shopify arm choreography via anatomical shoulder-anchored Two-Bone IK
      //    using Shopify's true HandL/R (under Hand_IKL/R -> Chest) and authored Arm_IKL/R poles.
      const toWorldVec=(v:THREE.Vector3)=>forward.clone().multiplyScalar(v.x)
        .addScaledVector(up,v.y).addScaledVector(stockSide,v.z);
      const chestCenter=(this.chest ?? this.hips).getWorldPosition(new THREE.Vector3());
      const hipCenter=this.hips.getWorldPosition(new THREE.Vector3());
      for(let i=0;i<this.arms.length;i++){
        const arm=this.arms[i];
        const isFront=arm.side===this.front;
        const suf=isFront?'L':'R';
        const sUp='Arm_Upper'+suf, sMid='Arm_Lower'+suf, sHand='Hand'+suf;
        if(!this.footwork.has(sUp) || !this.footwork.has(sMid) || !this.footwork.has(sHand))continue;
        const shoulderW=arm.root.getWorldPosition(new THREE.Vector3());
        const elbowW=arm.mid.getWorldPosition(new THREE.Vector3());
        const wristW=arm.end.getWorldPosition(new THREE.Vector3());
        const boneReach=shoulderW.distanceTo(elbowW)+elbowW.distanceTo(wristW);
        const armScale=boneReach/this.footwork.stockArmReach;

        const stockSh=this.footwork.position(sUp);
        const relHand=this.footwork.position(sHand).sub(stockSh).multiplyScalar(armScale);
        // Use the actual baked physical elbow joint (Arm_LowerL/R) rather than Arm_IKL/R
        // so forward lunges (Jump on Board) never flip the elbow upward toward the chin.
        const relElbow=this.footwork.position(sMid).sub(stockSh).multiplyScalar(armScale);
        const targetPos=shoulderW.clone().add(toWorldVec(relHand));

        // Keep BoneMan's chunky skeleton hands clear of his vest/shorts centerline.
        const outAxis=shoulderW.clone().sub(chestCenter).projectOnPlane(up);
        const chestFwdW=new THREE.Vector3(0,0,1).applyQuaternion(relativeRotation(this.chest ?? this.hips)).projectOnPlane(up);
        if(chestFwdW.lengthSq()>1e-6)chestFwdW.normalize(); else chestFwdW.copy(forward);
        outAxis.normalize();
        clearTorso(targetPos,hipCenter,chestCenter,shoulderW,outAxis,up,forward,false);
        poseArm(arm,shoulderW,targetPos,toWorldVec(relElbow),outAxis,chestFwdW,up,stop);
        const handDelta=this.footwork.deltaWorld(sHand,mirrored,basisQ,basisInv);
        const wantWristW=idQ.clone().slerp(handDelta,stop).multiply(wristTurns[i]).normalize();
        const wristParentW=relativeRotation(arm.end.parent);
        arm.end.quaternion.copy(wristParentW.invert().multiply(wantWristW)).normalize();
        arm.end.updateWorldMatrix(false,true);
      }

      // 3. Both feet: exact Shopify ground/deck contact positions, authored knee poles,
      //    and exact 3D outsole contact (deckNormal on pitched board, up on pavement)
      //    measured in the final rotated ankle orientation.
      const boardWorldQ=relativeRotation(board);
      const deckNormal=new THREE.Vector3(0,1,0).applyQuaternion(boardWorldQ).normalize();
      const maxDeckZ=halfDeck*.84;
      const maxDeckX=settings.deckHalfWidth*scale*.76;
      const widthScale=(settings.deckHalfWidth*scale)/.11;
      for(const foot of feet){
        const isFront=foot.side===this.front;
        const suf=isFront?'L':'R';
        const legIk='Leg_IK'+suf;
        const legTarget='Leg_Target'+suf;
        const source=this.footwork.position(legIk);
        const deckLocal=this.footwork.onBoard(source);
        const rawDeckX=(deckLocal.x-.045)*widthScale*(mirrored?-1:1)*boardForward;
        const rawDeckZ=deckLocal.z*longitudinal/worldScale.z*boardForward;
        const deckX=THREE.MathUtils.clamp(rawDeckX,-maxDeckX,maxDeckX);
        const deckZ=THREE.MathUtils.clamp(rawDeckZ,-maxDeckZ,maxDeckZ);
        const deckTarget=deckAt(deckX,deckZ);
        const onDeck=(1-smooth(Math.abs(deckLocal.x),.10,.19))*(1-smooth(Math.abs(deckLocal.z),.52,.64))
          *(1-smooth(deckLocal.y,.26,.34));

        // Apply Shopify's authored foot yaw/pitch delta so shoes turn square-forward in Stand Idle /
        // Step Off / Brake Frontside and sit flush on the angled board in Slow Stop & Jump on Board.
        const footDeltaW=this.footwork.deltaWorld(legIk,mirrored,basisQ,basisInv);
        const footBlendW=idQ.clone().slerp(footDeltaW,stop);
        const footDeltaRig=rigWorldInv.clone().multiply(footBlendW).multiply(rigWorldQ);
        foot.q.premultiply(footDeltaRig).normalize();
        if(brakeClip && onDeck>.05 && Math.abs(chatterPitch)>.005){
          const chatterW=new THREE.Quaternion().setFromAxisAngle(side,-chatterPitch*stop*onDeck*.85);
          foot.q.premultiply(rigWorldInv.clone().multiply(chatterW).multiply(rigWorldQ)).normalize();
        }
        // Blend Shopify's authored knee pole (Leg_TargetL/R) into poleDir while keeping
        // the bend plane clear of the hip-to-ankle line so knees never flip 180°.
        if(this.footwork.has(legTarget)){
          const stockKnee=this.footwork.position(legTarget).sub(stockHips);
          const mappedDir=toWorldVec(stockKnee);
          if(mappedDir.lengthSq()>1e-6){
            mappedDir.normalize();
            foot.poleDir.lerp(mappedDir,stop*.7).normalize();
            if(foot.poleDir.dot(stockSide)<.15)foot.poleDir.addScaledVector(stockSide,.15-foot.poleDir.dot(stockSide)).normalize();
          }
        }
        // Measure outsole thickness in the FINAL rotated ankle pose (using deckNormal for the
        // pitched board so a tilted shoe sits dead flush on the tail kick with zero hover gap,
        // and world up for the ground foot).
        const savedAnkleQ=foot.ankle.quaternion.clone();
        foot.ankle.quaternion.copy(relativeRotation(foot.ankle.parent,rig).invert()).multiply(foot.q);
        foot.ankle.updateWorldMatrix(true,true);
        const socketNow=foot.socket.getWorldPosition(new THREE.Vector3());
        const groundSole=soleOffset(foot.sole,socketNow,up);
        const deckSole=soleOffset(foot.sole,socketNow,deckNormal);
        foot.ankle.quaternion.copy(savedAnkleQ);
        foot.ankle.updateWorldMatrix(true,true);

        // When a foot is planted on the pavement, offset by exact outsole thickness (groundSole).
        // When it swings back in mid-air with the toe pointed down (Jump on Board stride),
        // floor-clamp against groundSole so the toe never clips pavement without shoving
        // a mid-air foot an extra 30 cm sky-high!
        const liftH=Math.max(0,source.y-.147)*m;
        const airFade=smooth(source.y,.155,.24);
        foot.swing=jumpOnClip?stop*(1-onDeck)*smooth(source.y,.147,.176):0;
        const effectiveSole=THREE.MathUtils.lerp(groundSole,Math.min(groundSole,.035*m),airFade);
        const groundHeight=Math.max(groundSole+.003*m,liftH+effectiveSole+.003*m);
        const groundFootPos=p.pos.clone().addScaledVector(forward,source.x*strideScale)
          .addScaledVector(stockSide,source.z*m).addScaledVector(up,groundHeight);
        const deckFootPos=deckTarget.clone().addScaledVector(deckNormal,deckSole);
        const desiredFoot=groundFootPos.lerp(deckFootPos,onDeck);
        foot.target.lerp(desiredFoot,stop);
      }
    }else if(planted){
      const footLocals=feet.map(foot=>board.worldToLocal(foot.target.clone()));
      const deckRoll=loaded?this.lean*THREE.MathUtils.degToRad(5.5)*(1-stop):0;
      let deckNormal=up;
      let rollRigDelta:THREE.Quaternion|null=null;
      if(Math.abs(deckRoll)>.0005){
        worldTurn(board,forward,-deckRoll);
        this.support.setFromNormalAndCoplanarPoint(up,p.pos);
        const clearance=boardGroundClearance(board,this.support);
        if(clearance<.002*m){
          placeWorld(board,board.getWorldPosition(new THREE.Vector3()).addScaledVector(up,.002*m-clearance));
        }
        deckNormal=new THREE.Vector3(0,1,0).applyQuaternion(relativeRotation(board)).normalize();
        const rollW=new THREE.Quaternion().setFromAxisAngle(forward,-deckRoll);
        const rigWorldQ=relativeRotation(rig);
        rollRigDelta=rigWorldQ.clone().invert().multiply(rollW).multiply(rigWorldQ).normalize();
      }
      for(let i=0;i<feet.length;i++){
        const foot=feet[i], local=footLocals[i];
        if(rollRigDelta)foot.q.premultiply(rollRigDelta).normalize();
        const target=deckAt(local.x,local.z).addScaledVector(deckNormal,soleOffset(foot.sole,foot.target,deckNormal));
        foot.target.lerp(target,fit);
      }
      placeWorld(this.hips,hip);worldTurn(this.hips,forward,-angle);
    }else{
      placeWorld(this.hips,hip);worldTurn(this.hips,forward,-angle);
      for(const foot of feet)foot.target.addScaledVector(up,soleOffset(foot.sole,foot.target,up)*fit);
    }

    // Let his weight settle when a wide plant or deep carve would otherwise
    // leave a straight leg just short of its contact.
    let sink=0;
    for(const foot of feet){
      // Use the intended sole orientation for the socket-to-ankle offset.
      foot.ankle.quaternion.copy(relativeRotation(foot.ankle.parent,rig).invert()).multiply(foot.q).normalize();
      foot.ankle.updateWorldMatrix(true,true);
      const upper=foot.root.getWorldPosition(new THREE.Vector3()),knee=foot.mid.getWorldPosition(new THREE.Vector3());
      const ankle=foot.ankle.getWorldPosition(new THREE.Vector3());
      const reach=(upper.distanceTo(knee)+knee.distanceTo(ankle))*.985;
      const offset=foot.socket.getWorldPosition(new THREE.Vector3()).sub(ankle);
      const ankleTarget=foot.target.clone().sub(offset);
      softenReach(foot.root,foot.mid,foot.ankle,ankleTarget,foot.swing);
      foot.target.copy(ankleTarget).add(offset);
      const toHip=upper.clone().sub(ankleTarget);
      const distance=toHip.length();
      if(distance>reach)sink=Math.max(sink,(distance-reach)/Math.max(.5,toHip.dot(up)/distance));
    }
    if(sink>0)placeWorld(this.hips,hip.addScaledVector(up,-Math.min(.22*m,sink)));
    for(const foot of feet){
      const pole=foot.root.getWorldPosition(new THREE.Vector3()).addScaledVector(foot.poleDir,2*m);
      for(let pass=0;pass<4;pass++){
        foot.ankle.quaternion.copy(relativeRotation(foot.ankle.parent,rig).invert()).multiply(foot.q);
        foot.ankle.updateWorldMatrix(true,true);
        const error=foot.target.clone().sub(foot.socket.getWorldPosition(new THREE.Vector3()));
        if(error.lengthSq()<.0005**2)break;
        const target=foot.ankle.getWorldPosition(new THREE.Vector3()).add(error);
        solveTwoBoneIk({root:foot.root,mid:foot.mid,end:foot.ankle,target,pole,solveSpace:foot.root.parent!,tolerance:.0005});
      }
      foot.ankle.quaternion.copy(relativeRotation(foot.ankle.parent,rig).invert()).multiply(foot.q);
    }
    if(stop>.35 && this.footwork.current!=='Jump on Board'){
      this.captureStandSnapshot(up,forward,side);
    }
  }

  /** Shopify Wallkick motion template for on-board wallplants: smooth approach coil,
   * vertical board slapped flush onto the wall, explosive back-leg wall push-off while
   * the front leg drives the board level, and clean settle into air pose (yielding
   * immediately to user-initiated grabs, flips, or spins). Level-agnostic and symmetric
   * in Regular & Fakie. On-foot wall kicks are untouched. */
  updateWallPlant(dt:number):void {
    if(dt<0){
      this.wallPlantWeight=0;this.wallPlantTime=0;this.wallPlantPushOut=0;
      return;
    }
    const dur=this.footwork.wallkickDuration;
    if(dur<=0)return;
    const p=this.player, wp=p.parkWallPlant;
    const live=wp.active && !wp.tricking && wp.normal.lengthSq()>=.25;
    if(!live){
      if(this.wallPlantWeight<=.001){
        this.wallPlantWeight=0;this.wallPlantPushOut=0;return;
      }
      this.wallPlantWeight=Math.max(0,this.wallPlantWeight-dt/.08);
      if(this.wallPlantWeight<=.001){
        this.wallPlantWeight=0;this.wallPlantPushOut=0;return;
      }
    }else{
      const nx=wp.normal.x, nz=wp.normal.z, nLen=Math.hypot(nx,nz);
      if(nLen<.01){this.wallPlantWeight=0;this.wallPlantPushOut=0;return;}
      this.wallPlantNormal.set(nx/nLen,0,nz/nLen);
      this.wallPlantSpot.copy(wp.spot);
      this.wallPlantFront=wp.stance===DEFAULT_SKATE_STANCE?'Left':'Right';
      if(wp.age>=0 && Math.hypot(wp.launchDir.x,wp.launchDir.z)>.1){
        const lLen=Math.hypot(wp.launchDir.x,wp.launchDir.z);
        this.wallPlantExit.set(wp.launchDir.x/lLen,0,wp.launchDir.z/lLen);
      }else{
        this.wallPlantExit.copy(this.wallPlantNormal);
      }
      const playbackRate=.95;
      if(wp.reaching){
        const gap=(p.pos.x-this.wallPlantSpot.x)*this.wallPlantNormal.x
          +(p.pos.z-this.wallPlantSpot.z)*this.wallPlantNormal.z;
        const reach=smooth(2.2-gap,0,1.9);
        const targetW=reach*.88;
        this.wallPlantWeight+=(targetW-this.wallPlantWeight)*Math.min(1,18*dt);
        this.wallPlantTime=0;
      }else if(wp.planted){
        this.wallPlantWeight+=(1-this.wallPlantWeight)*Math.min(1,48*dt);
        const holdFrac=wp.stickTotal>.001 ? 1-wp.stickT/wp.stickTotal : 1;
        this.wallPlantTime=.018*THREE.MathUtils.clamp(holdFrac,0,1);
      }else{
        const t=.018+wp.age*playbackRate;
        const exitFade=1-smooth(t,dur-.10,dur);
        if(t>=dur || exitFade<=.001){
          this.wallPlantWeight=0;this.wallPlantPushOut=0;return;
        }
        this.wallPlantTime=Math.min(dur,t);
        this.wallPlantWeight=Math.min(1,this.wallPlantWeight+dt*30)*exitFade;
      }
    }
    const w=this.wallPlantWeight;
    if(w<=.001)return;
    this.footwork.sampleWallkick(this.wallPlantTime);
    const f=THREE.MathUtils.clamp(this.wallPlantTime/dur,0,1);

    const up=new THREE.Vector3(0,1,0);
    const wallOut=this.wallPlantNormal.clone();
    const forward=wallOut.clone().lerp(this.wallPlantExit,smooth(f,.12,.55)).normalize();
    const side=new THREE.Vector3().crossVectors(up,forward).normalize();
    const right=side.clone().negate();
    const mirrored=this.wallPlantFront==='Right';
    const stockSide=mirrored ? side.clone() : right.clone();
    const basisQ=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(forward,up,right));
    const basisInv=basisQ.clone().invert();
    const toWorldVec=(v:THREE.Vector3)=>forward.clone().multiplyScalar(v.x)
      .addScaledVector(up,v.y).addScaledVector(stockSide,v.z);

    const rig=p.animationRig.root, board=this.board;
    rig.updateWorldMatrix(true,true);
    const rigWorldQ=relativeRotation(rig);
    const rigWorldInv=rigWorldQ.clone().invert();
    const rigForward=new THREE.Vector3(0,0,-1).applyQuaternion(rigWorldQ).projectOnPlane(up);
    if(rigForward.lengthSq()>1e-6)rigForward.normalize(); else rigForward.copy(forward);
    const alignRigToFwd=new THREE.Quaternion().setFromUnitVectors(rigForward,forward);

    // Snapshot base OLLIE_LOW_A air pose before applying Wallkick.
    const baseBoardPos=board.getWorldPosition(new THREE.Vector3());
    const baseBoardQ=relativeRotation(board);
    const baseAxialQ=this.axialJoints.map(j=>relativeRotation(j.node));
    const wristTurns=this.arms.map(arm=>relativeRotation(arm.end));
    const feet=this.legs.map(leg=>({...leg,target:leg.socket.getWorldPosition(new THREE.Vector3()),
      q:relativeRotation(leg.ankle,rig),pole:leg.mid.getWorldPosition(new THREE.Vector3())}));
    const baseHip=this.hips.getWorldPosition(new THREE.Vector3());
    const rideRef=this.rideRefByFront[this.wallPlantFront];

    const m=PARK_SCALE;
    const stockDeck=this.footwork.position('Deck');
    const stockHips=this.footwork.position('Hip');
    const refHipY=rideRef?.hipY ?? 1.10;

    // Board orientation: vertical on the wall (wheels back, grip outward)
    // pivoting smoothly flat under the front foot as he kicks off.
    const boardForward=board.getWorldDirection(new THREE.Vector3()).dot(rigForward)>=0 ? 1 : -1;
    const flatBoardQ=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      side.clone().multiplyScalar(boardForward), up, forward.clone().multiplyScalar(boardForward)));
    const boardDeltaW=this.footwork.deltaWorld('Board',mirrored,basisQ,basisInv);
    const wantBoardW=boardDeltaW.multiply(flatBoardQ).normalize();
    const finalBoardW=baseBoardQ.clone().slerp(wantBoardW,w).normalize();
    const wantDeckNormal=new THREE.Vector3(0,1,0).applyQuaternion(wantBoardW).normalize();

    // Anchor hips from Shopify's Hip trajectory, then place the board directly from
    // Shopify's (Deck - Hip) vector scaled to BoneMan's leg/shorts proportions so the
    // board NEVER slices through his pelvis/shorts mid-kick or on catch.
    const wantHipPos=p.pos.clone()
      .addScaledVector(forward,stockHips.x*m)
      .addScaledVector(stockSide,(stockHips.z-this.footwork.rideHipZ)*m)
      .addScaledVector(up,refHipY+(stockHips.y-this.footwork.rideHipY)*m+.08*m);
    const deckRelHip=stockDeck.clone().sub(stockHips);
    const wantBoardPos=wantHipPos.clone()
      .addScaledVector(forward,deckRelHip.x*m)
      .addScaledVector(stockSide,deckRelHip.z*m)
      .addScaledVector(up,deckRelHip.y*m*1.32);
    // Guarantee clean pelvis & baggy-shorts clearance perpendicular to the deck at every
    // frame (vertical wall contact, 45-deg mid-kick, and flat catch).
    const minDeckClear=THREE.MathUtils.lerp(.68,.76,smooth(f,.18,.68));
    const hipAboveDeck=wantHipPos.clone().sub(wantBoardPos).dot(wantDeckNormal);
    if(hipAboveDeck<minDeckClear){
      wantBoardPos.addScaledVector(wantDeckNormal,-(minDeckClear-hipAboveDeck));
    }
    const boardPos=baseBoardPos.clone().lerp(wantBoardPos,w);
    const hip=baseHip.clone().lerp(wantHipPos,w);

    placeWorld(board,boardPos);
    const boardParentW=relativeRotation(board.parent);
    board.quaternion.copy(boardParentW.invert().multiply(finalBoardW)).normalize();
    board.updateWorldMatrix(true,false);

    // Level-agnostic wall-plane flushness: seat wheels cleanly against the wall face
    // without clipping behind it OR collapsing Shopify's hips-to-board crouch spacing.
    const skin=Math.abs(wallOut.x)*CONST.playerHalf.x+Math.abs(wallOut.z)*CONST.playerHalf.z+.03;
    const wallFace=this.wallPlantSpot.clone().addScaledVector(wallOut,-skin);
    this.wallPlane.setFromNormalAndCoplanarPoint(wallOut,wallFace);
    const wallClearance=boardGroundClearance(board,this.wallPlane);
    if(live && wp.planted){
      this.wallPlantPushOut=THREE.MathUtils.clamp(.008-wallClearance,-.18,.70);
    }else{
      const neededPush=Math.max(0,.008-wallClearance);
      this.wallPlantPushOut=Math.max(neededPush,THREE.MathUtils.damp(this.wallPlantPushOut,0,22,dt));
    }
    const push=this.wallPlantPushOut*w;
    if(Math.abs(push)>1e-4){
      placeWorld(board,board.getWorldPosition(new THREE.Vector3()).addScaledVector(wallOut,push));
      hip.addScaledVector(wallOut,push);
    }

    // 1. Axial skeleton (hips -> spine -> chest -> neck -> head).
    //    Shopify's Wallkick turns the head -144 deg back into the wall at f=0; soften
    //    the neck/head twist during the coil so BoneMan spots over his shoulder toward
    //    the launch instead of burying his skull into the wall face.
    placeWorld(this.hips,hip);
    const idQ=new THREE.Quaternion();
    const headSoften=1-.52*(1-smooth(f,.18,.58));
    for(let i=0;i<this.axialJoints.length;i++){
      const j=this.axialJoints[i];
      const refW=rideRef
        ? basisQ.clone().multiply(rideRef.axialInBasis[i]).normalize()
        : alignRigToFwd.clone().multiply(baseAxialQ[i]).normalize();
      let deltaW=this.footwork.deltaWorld(j.stock,mirrored,basisQ,basisInv);
      if(j.id==='head' || j.id==='neck'){
        deltaW=idQ.clone().slerp(deltaW,headSoften);
      }
      const wantW=deltaW.multiply(refW).normalize();
      const finalW=baseAxialQ[i].clone().slerp(wantW,w).normalize();
      const parentW=relativeRotation(j.node.parent);
      j.node.quaternion.copy(parentW.invert().multiply(finalW)).normalize();
      j.node.updateWorldMatrix(false,true);
    }
    rig.updateWorldMatrix(true,true);

    // 2. Arms: shoulder-anchored Shopify Wallkick balance sweep (no wall palm perch).
    const chestCenter=(this.chest ?? this.hips).getWorldPosition(new THREE.Vector3());
    const hipCenter=this.hips.getWorldPosition(new THREE.Vector3());
    for(let i=0;i<this.arms.length;i++){
      const arm=this.arms[i];
      const isFront=arm.side===this.wallPlantFront;
      const suf=isFront?'L':'R';
      const sUp='Arm_Upper'+suf, sMid='Arm_Lower'+suf, sHand='Hand'+suf;
      if(!this.footwork.has(sUp) || !this.footwork.has(sMid) || !this.footwork.has(sHand))continue;
      const shoulderW=arm.root.getWorldPosition(new THREE.Vector3());
      const elbowW=arm.mid.getWorldPosition(new THREE.Vector3());
      const wristW=arm.end.getWorldPosition(new THREE.Vector3());
      const boneReach=shoulderW.distanceTo(elbowW)+elbowW.distanceTo(wristW);
      const armScale=boneReach/this.footwork.stockArmReach;

      const stockSh=this.footwork.position(sUp);
      const relHand=this.footwork.position(sHand).sub(stockSh).multiplyScalar(armScale);
      // Keep BoneMan's wider front arm cleanly out for balance instead of tucking his
      // oversized glove up against his chin during the mid-kick tuck (f=0.25..0.65).
      if(isFront)relHand.x+=Math.max(0,.28*armScale-relHand.x)*.55;
      const relElbow=this.footwork.position(sMid).sub(stockSh).multiplyScalar(armScale);
      const targetPos=shoulderW.clone().add(toWorldVec(relHand));

      // Keep hands clear of the wall plane and BoneMan's torso/chin centerline.
      const handWallClear=this.wallPlane.distanceToPoint(targetPos);
      if(handWallClear<.14)targetPos.addScaledVector(wallOut,.14-handWallClear);
      const outAxis=shoulderW.clone().sub(chestCenter).projectOnPlane(up);
      const chestFwdW=new THREE.Vector3(0,0,1).applyQuaternion(relativeRotation(this.chest ?? this.hips)).projectOnPlane(up);
      if(chestFwdW.lengthSq()>1e-6)chestFwdW.normalize(); else chestFwdW.copy(forward);
      outAxis.normalize();
      clearTorso(targetPos,hipCenter,chestCenter,shoulderW,outAxis,up,forward,true);
      targetPos.y=Math.min(targetPos.y,shoulderW.y+.05);
      poseArm(arm,shoulderW,targetPos,toWorldVec(relElbow),outAxis,chestFwdW,up,w,true);
      const refWristW=rideRef
        ? basisQ.clone().multiply(rideRef.wristInBasis[i]).normalize()
        : alignRigToFwd.clone().multiply(wristTurns[i]).normalize();
      const handDelta=this.footwork.deltaWorld(sHand,mirrored,basisQ,basisInv);
      const wantWristW=handDelta.multiply(refWristW).normalize();
      const finalWristW=wristTurns[i].clone().slerp(wantWristW,w).normalize();
      const wristParentW=relativeRotation(arm.end.parent);
      arm.end.quaternion.copy(wristParentW.invert().multiply(finalWristW)).normalize();
      arm.end.updateWorldMatrix(false,true);
    }

    // 3. Feet: front foot stays glued to the board driving it flat from the wall;
    //    back foot plants high on the vertical deck, pushes straight off the wall
    //    through mid-kick, and snaps back onto the tail bolts for catch.
    const settings=skateboardSettings.value, scale=settings.overallScale;
    const worldScale=board.getWorldScale(new THREE.Vector3());
    const halfDeck=(boardForward>0?settings.deckTailLength:settings.deckNoseLength)*scale;
    const longitudinal=halfDeck*worldScale.z/.46;
    const maxDeckZ=halfDeck*.84;
    const maxDeckX=settings.deckHalfWidth*scale*.76;
    const widthScale=(settings.deckHalfWidth*scale)/.11;
    const deckAt=(x:number,z:number)=>board.localToWorld(new THREE.Vector3(x,
      (settings.boardToGroundDistance+evaluateSkateboardSurfaceHeight(settings,x/scale,z/scale))*scale,z));
    const boardWorldQ=relativeRotation(board);
    const deckNormal=new THREE.Vector3(0,1,0).applyQuaternion(boardWorldQ).normalize();
    const footOnDeckFlags: number[] = [];

    for(let fi=0;fi<feet.length;fi++){
      const foot=feet[fi];
      const isFront=foot.side===this.wallPlantFront;
      const suf=isFront?'L':'R';
      const legIk='Leg_IK'+suf, legTarget='Leg_Target'+suf;
      const source=this.footwork.position(legIk);
      const deckLocal=this.footwork.onBoard(source);
      const rawDeckX=(deckLocal.x-.045)*widthScale*(mirrored?-1:1)*boardForward;
      const rawDeckZ=deckLocal.z*longitudinal/worldScale.z*boardForward;
      const deckX=THREE.MathUtils.clamp(rawDeckX,-maxDeckX,maxDeckX);
      const deckZ=THREE.MathUtils.clamp(rawDeckZ,-maxDeckZ,maxDeckZ);
      const deckTarget=deckAt(deckX,deckZ);

      const baseAnkleW=rigWorldQ.clone().multiply(foot.q).normalize();
      const refAnkleW=rideRef
        ? basisQ.clone().multiply(rideRef.ankleInBasis[fi]).normalize()
        : alignRigToFwd.clone().multiply(baseAnkleW).normalize();
      const footDeltaW=this.footwork.deltaWorld(legIk,mirrored,basisQ,basisInv);
      const wantAnkleW=footDeltaW.multiply(refAnkleW).normalize();
      const finalAnkleW=baseAnkleW.slerp(wantAnkleW,w).normalize();
      foot.q.copy(rigWorldInv).multiply(finalAnkleW).normalize();

      if(this.footwork.has(legTarget)){
        const stockKnee=this.footwork.position(legTarget).sub(stockHips);
        const mappedPole=hip.clone().add(toWorldVec(stockKnee).multiplyScalar(m));
        foot.pole.copy(foot.mid.getWorldPosition(new THREE.Vector3())).lerp(mappedPole,w);
      }else{
        foot.pole.copy(foot.mid.getWorldPosition(new THREE.Vector3()));
      }

      const savedAnkleQ=foot.ankle.quaternion.clone();
      foot.ankle.quaternion.copy(relativeRotation(foot.ankle.parent,rig).invert()).multiply(foot.q);
      foot.ankle.updateWorldMatrix(true,true);
      const socketNow=foot.socket.getWorldPosition(new THREE.Vector3());
      const deckSole=soleOffset(foot.sole,socketNow,deckNormal);
      foot.ankle.quaternion.copy(savedAnkleQ);
      foot.ankle.updateWorldMatrix(true,true);

      const deckFootPos=deckTarget.clone().addScaledVector(deckNormal,deckSole);
      const airFootPos=hip.clone().add(toWorldVec(source.clone().sub(stockHips)).multiplyScalar(m));
      const footWallClear=this.wallPlane.distanceToPoint(airFootPos);
      if(footWallClear<.09)airFootPos.addScaledVector(wallOut,.09-footWallClear);

      // Clamp airborne wall-kick extension to 95% of natural leg reach from the hip
      // joint so the extended kick leg looks powerful without ever dragging hips down.
      const upperW=foot.root.getWorldPosition(new THREE.Vector3());
      const kneeW=foot.mid.getWorldPosition(new THREE.Vector3());
      const ankleW=foot.ankle.getWorldPosition(new THREE.Vector3());
      const legReach=(upperW.distanceTo(kneeW)+kneeW.distanceTo(ankleW))*.95;
      const fromHipJoint=airFootPos.clone().sub(upperW);
      if(fromHipJoint.length()>legReach){
        airFootPos.copy(upperW).addScaledVector(fromHipJoint.normalize(),legReach);
      }

      const onDeck=isFront ? 1
        : (1-smooth(Math.abs(deckLocal.z),.28,.44))*(1-smooth(Math.abs(deckLocal.y-.16),.12,.24));
      footOnDeckFlags.push(onDeck);
      const desiredFoot=airFootPos.lerp(deckFootPos,onDeck);
      foot.target.lerp(desiredFoot,w);
    }

    // Gentle reach-guard ONLY for feet planted on the deck, never violating pelvis-to-deck clearance!
    const boardNowPos=board.getWorldPosition(new THREE.Vector3());
    const pull=new THREE.Vector3();
    for(let fi=0;fi<feet.length;fi++){
      if(footOnDeckFlags[fi]<.5)continue;
      const foot=feet[fi];
      const upper=foot.root.getWorldPosition(new THREE.Vector3()), knee=foot.mid.getWorldPosition(new THREE.Vector3());
      const ankle=foot.ankle.getWorldPosition(new THREE.Vector3());
      const reach=(upper.distanceTo(knee)+knee.distanceTo(ankle))*.985;
      const neededAnkle=ankle.add(foot.target).sub(foot.socket.getWorldPosition(new THREE.Vector3()));
      const delta=neededAnkle.sub(upper);
      const dist=delta.length();
      if(dist>reach)pull.addScaledVector(delta.normalize(),dist-reach);
    }
    if(pull.lengthSq()>1e-6){
      const maxPull=.16*m;
      if(pull.length()>maxPull)pull.setLength(maxPull);
      hip.add(pull);
      const hipWallClear=this.wallPlane.distanceToPoint(hip);
      if(hipWallClear<.28)hip.addScaledVector(wallOut,.28-hipWallClear);
      const hipDeckClear=hip.clone().sub(boardNowPos).dot(deckNormal);
      const minClear=minDeckClear-.04;
      if(hipDeckClear<minClear)hip.addScaledVector(deckNormal,minClear-hipDeckClear);
      placeWorld(this.hips,hip);
    }

    for(const foot of feet){
      for(let pass=0;pass<4;pass++){
        foot.ankle.quaternion.copy(relativeRotation(foot.ankle.parent,rig).invert()).multiply(foot.q);
        foot.ankle.updateWorldMatrix(true,true);
        const error=foot.target.clone().sub(foot.socket.getWorldPosition(new THREE.Vector3()));
        if(error.lengthSq()<.0005**2)break;
        const target=foot.ankle.getWorldPosition(new THREE.Vector3()).add(error);
        solveTwoBoneIk({root:foot.root,mid:foot.mid,end:foot.ankle,target,pole:foot.pole,solveSpace:foot.root.parent!,tolerance:.0005});
      }
      foot.ankle.quaternion.copy(relativeRotation(foot.ankle.parent,rig).invert()).multiply(foot.q);
    }
  }

  /** Read-only capture of the exact displayed Stand Idle / stop pose (post-appearance
   * & post-IK) so a Circle put-away can flow out of it with zero pop in either
   * regular or fakie stance, without ever mutating PlayableSkateMotion.lastPose. */
  private captureStandSnapshot(up:THREE.Vector3,forward:THREE.Vector3,side:THREE.Vector3):void {
    const p=this.player, board=this.board;
    this.body.updateWorldMatrix(true,true);
    board.updateWorldMatrix(true,false);
    const tipZ=.42*skateboardSettings.value.overallScale;
    const plusTip=board.localToWorld(new THREE.Vector3(0,0,tipZ));
    const minusTip=board.localToWorld(new THREE.Vector3(0,0,-tipZ));
    const highSign:1|-1 = plusTip.dot(up)>=minusTip.dot(up)?1:-1;
    const tailLeg=this.legs.find(l=>l.side===this.front)!;
    const groundLeg=this.legs.find(l=>l.side!==this.front)!;
    this.standSnapshot={
      nodes:this.allNodes.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()})),
      front:this.front,
      boardScale:board.scale.clone(),
      boardLocalQ:board.quaternion.clone(),
      boardPosRel:board.getWorldPosition(new THREE.Vector3()).sub(p.pos),
      boardWorldQ:relativeRotation(board),
      highSign,
      tailFootRel:tailLeg.socket.getWorldPosition(new THREE.Vector3()).sub(p.pos),
      groundFootRel:groundLeg.socket.getWorldPosition(new THREE.Vector3()).sub(p.pos),
      hipsRel:this.hips.getWorldPosition(new THREE.Vector3()).sub(p.pos),
      forward:forward.clone(),
      side:side.clone(),
      up:up.clone(),
      bodyYaw:this.body.rotation.y,
    };
  }

  /** Smooth, grounded Shopify-style tail-pop pickup directly from Stand Idle / stop
   * into live on-foot idle/run. Works symmetrically in regular and fakie stance
   * while keeping Stand Idle and Jump on Board untouched. */
  stepStandDismount(dt:number):StandDismountStep {
    const snap=this.dismountSnap;
    if(!this.dismountActive || !snap)return {active:false,boardVisible:false,boardAlpha:1,triggerInk:false};
    const p=this.player, rig=this.body, board=this.board;
    const pInternal=p as unknown as {
      walkVelocity?: THREE.Vector3;
      groundHit?: {normal: THREE.Vector3} | null;
      visualYaw: number;
    };
    const walkSpeed=pInternal.walkVelocity?.length?.() ?? 0;
    const prevU=this.dismountTime/STAND_DISMOUNT_DURATION;
    // If the player starts walking after catching the board, finish settling briskly.
    const pace=prevU>=.48 && walkSpeed>.25 ? 1.55 : 1;
    this.dismountTime+=Math.max(0,dt)*pace;
    const u=THREE.MathUtils.clamp(this.dismountTime/STAND_DISMOUNT_DURATION,0,1);
    if(u>=1){
      this.cancelStandDismount();
      return {active:false,boardVisible:false,boardAlpha:1,triggerInk:false};
    }

    const up=(pInternal.groundHit?.normal ?? snap.up).clone().normalize();
    // Keep body facing visualYaw cleanly (no sideways skate ghost rotation).
    const liveYaw=pInternal.visualYaw;
    rig.rotation.y=liveYaw;
    rig.updateWorldMatrix(true,true);

    // 1. Read live native on-foot targets (already posed in post-appearance space).
    const nativeHipsWorld=this.hips.getWorldPosition(new THREE.Vector3());
    const nativeFeet=this.legs.map(leg=>({
      ...leg,
      target:leg.socket.getWorldPosition(new THREE.Vector3()),
      q:relativeRotation(leg.ankle,rig),
    }));

    // 2. Smoothly blend skeleton nodes from exact Stand Idle snapshot -> live native on-foot pose.
    const bodyKeep=1-smooth(u,.06,.88);
    this.allNodes.forEach((node,i)=>{
      if(node===board || node===this.boardMount || node===rig)return;
      const s=snap.nodes[i];
      node.position.lerp(s.p,bodyKeep);
      node.quaternion.slerp(s.q,bodyKeep);
      node.scale.lerp(s.s,bodyKeep);
    });
    // Smoothly align root yaw from Stand Idle's heading to current visualYaw (usually identical).
    const yawDiff=Math.atan2(Math.sin(liveYaw-snap.bodyYaw),Math.cos(liveYaw-snap.bodyYaw));
    rig.rotation.y=snap.bodyYaw+yawDiff*smooth(u,.05,.65);
    rig.updateWorldMatrix(true,true);

    // 3. Hips: smooth travel from Stand Idle stance to native standing height with subtle
    //    tail-pop anticipation dip (-3.8 cm) and soft catch rebound (+2.0 cm).
    const hipsT=smooth(u,.12,.80);
    const hipWorld=p.pos.clone().add(snap.hipsRel).lerp(nativeHipsWorld,hipsT);
    const dip=-.038*Math.sin(THREE.MathUtils.clamp(u/.28,0,1)*Math.PI);
    const lift=.020*Math.sin(THREE.MathUtils.clamp((u-.28)/.46,0,1)*Math.PI);
    hipWorld.addScaledVector(up,dip+lift);
    placeWorld(this.hips,hipWorld);

    // Subtle torso lean & look toward the rising board during the pop and catch.
    const catchBell=smooth(u,.05,.28)*(1-smooth(u,.52,.88));
    const handSideDir=snap.side.clone().multiplyScalar(snap.front==='Left'?1:-1);
    if(this.chest && catchBell>.001){
      worldTurn(this.chest,snap.forward,(snap.front==='Left'?1:-1)*.09*catchBell);
      worldTurn(this.chest,snap.side,.08*catchBell);
    }

    // 4. Skateboard tail-pop arc directly from its exact Stand Idle pose up into his pickup hand.
    const boardScale=skateboardSettings.value.overallScale;
    this.boardMount.position.set(0,0,0);
    this.boardMount.quaternion.identity();
    this.boardMount.scale.setScalar(1);
    board.scale.copy(snap.boardScale);
    this.boardMount.updateWorldMatrix(true,false);

    const startCenter=p.pos.clone().add(snap.boardPosRel);
    const boardAxis=new THREE.Vector3(0,0,snap.highSign).applyQuaternion(snap.boardWorldQ);
    const boardFlat=boardAxis.clone().projectOnPlane(up);
    if(boardFlat.lengthSq()<1e-6)boardFlat.copy(snap.forward);
    else boardFlat.normalize();
    // Positive angle about pitchAxis always lifts the raised nose tip upward (+up),
    // symmetrically in both regular and fakie stance regardless of board yaw.
    const pitchAxis=new THREE.Vector3().crossVectors(boardFlat,up).normalize();

    const pickupArm=this.arms.find(a=>a.side===snap.front)!;
    const shoulderWorld=pickupArm.root.getWorldPosition(new THREE.Vector3());
    const toPickupSide=shoulderWorld.clone().sub(hipWorld).projectOnPlane(up);
    if(toPickupSide.lengthSq()<1e-6)toPickupSide.copy(handSideDir);
    else toPickupSide.normalize();

    // Catch center: comfortably tucked at waist/hip height right in front of his pickup hand.
    const catchCenter=p.pos.clone()
      .addScaledVector(up,.76)
      .addScaledVector(toPickupSide,.26)
      .addScaledVector(boardFlat,.18);

    const idQ=new THREE.Quaternion();
    const popDeltaQ=new THREE.Quaternion().setFromAxisAngle(pitchAxis,THREE.MathUtils.degToRad(16));
    const rollSign=toPickupSide.dot(new THREE.Vector3().crossVectors(up,boardFlat))>=0?1:-1;
    const catchDeltaQ=new THREE.Quaternion().setFromAxisAngle(boardFlat,rollSign*THREE.MathUtils.degToRad(16))
      .multiply(new THREE.Quaternion().setFromAxisAngle(pitchAxis,THREE.MathUtils.degToRad(44)));

    const pressT=smooth(u,0,.20);
    const riseT=smooth(u,.16,.56);
    const boardCenter=startCenter.clone().lerp(catchCenter,riseT)
      .addScaledVector(up,.08*Math.sin(riseT*Math.PI));
    boardCenter.addScaledVector(toPickupSide,.04*pressT*(1-riseT));
    const deltaWorldQ=idQ.clone().slerp(popDeltaQ,pressT).slerp(catchDeltaQ,riseT);

    const parentQ=relativeRotation(board.parent);
    const deltaLocalQ=parentQ.clone().invert().multiply(deltaWorldQ).multiply(parentQ);
    placeWorld(board,boardCenter);
    board.quaternion.copy(deltaLocalQ).multiply(snap.boardLocalQ).normalize();
    board.updateWorldMatrix(true,false);
    this.support.setFromNormalAndCoplanarPoint(up,p.pos);
    const boardClearance=boardGroundClearance(board,this.support);
    if(boardClearance<.004){
      placeWorld(board,board.getWorldPosition(new THREE.Vector3()).addScaledVector(up,.004-boardClearance));
    }

    // 5. Pickup Hand IK: reach out cleanly to meet and catch the rising nose tip, then relax.
    const reachW=smooth(u,.06,.38)*(1-smooth(u,.60,.94));
    if(reachW>.001){
      const gripWorld=board.localToWorld(new THREE.Vector3(0,.02*boardScale,snap.highSign*.42*boardScale));
      const wristNow=pickupArm.end.getWorldPosition(new THREE.Vector3());
      const upperW=pickupArm.root.getWorldPosition(new THREE.Vector3());
      const elbowW=pickupArm.mid.getWorldPosition(new THREE.Vector3());
      const armReach=(upperW.distanceTo(elbowW)+elbowW.distanceTo(wristNow))*.96;
      const desired=wristNow.clone().lerp(gripWorld,reachW);
      const fromShoulder=desired.clone().sub(upperW);
      if(fromShoulder.length()>armReach)desired.copy(upperW).addScaledVector(fromShoulder.normalize(),armReach);
      const pole=elbowW.clone().addScaledVector(toPickupSide,.35).addScaledVector(up,-.25).addScaledVector(boardFlat,-.20);
      solveTwoBoneIk({
        root:pickupArm.root,mid:pickupArm.mid,end:pickupArm.end,
        target:desired,pole,accountForParentScale:true,tolerance:.001,
      });
    }

    // 6. Both Feet Grounded IK:
    //    - Ground foot stays solidly planted on the pavement (never floats).
    //    - Tail foot presses down on the tail to pop, arcs cleanly off (+10 cm), and plants beside it.
    const tailFootTarget=p.pos.clone().add(snap.tailFootRel);
    const groundFootTarget=p.pos.clone().add(snap.groundFootRel);
    const feet=nativeFeet.map(foot=>{
      const rootPos=foot.root.getWorldPosition(new THREE.Vector3());
      const midPos=foot.mid.getWorldPosition(new THREE.Vector3());
      const endPos=foot.ankle.getWorldPosition(new THREE.Vector3());
      const chord=endPos.sub(rootPos), chordLenSq=chord.lengthSq();
      const poleDir=midPos.sub(rootPos);
      if(chordLenSq>1e-6)poleDir.addScaledVector(chord,-poleDir.dot(chord)/chordLenSq);
      if(poleDir.lengthSq()>1e-6)poleDir.normalize();
      else poleDir.copy(snap.forward);
      const isTail=foot.side===snap.front;
      const nativePos=foot.target.clone();
      let desired:THREE.Vector3;
      if(isTail){
        const pressDip=-.032*Math.sin(THREE.MathUtils.clamp(u/.20,0,1)*Math.PI);
        const stepT=smooth(u,.14,.58);
        desired=tailFootTarget.clone().lerp(nativePos,stepT)
          .addScaledVector(up,pressDip+Math.sin(stepT*Math.PI)*.12);
      }else{
        const settleT=walkSpeed>.25?smooth(u,.30,.65):smooth(u,.48,.90);
        const shiftDist=groundFootTarget.distanceTo(nativePos);
        const tinyHop=walkSpeed>.25?0:Math.sin(settleT*Math.PI)*Math.min(.035,shiftDist*.15);
        desired=groundFootTarget.clone().lerp(nativePos,settleT).addScaledVector(up,tinyHop);
      }
      const soleOff=soleOffset(foot.sole,foot.socket.getWorldPosition(new THREE.Vector3()),up);
      const minFloor=soleOff+.003;
      const heightOverFloor=desired.clone().sub(p.pos).dot(up);
      if(heightOverFloor<minFloor)desired.addScaledVector(up,minFloor-heightOverFloor);
      const startQ=relativeRotation(foot.ankle,rig);
      return {...foot,target:desired,q:startQ.slerp(foot.q,smooth(u,.25,.75)),poleDir};
    });

    let sink=0;
    for(const foot of feet){
      const upper=foot.root.getWorldPosition(new THREE.Vector3()),knee=foot.mid.getWorldPosition(new THREE.Vector3());
      const ankle=foot.ankle.getWorldPosition(new THREE.Vector3());
      const reach=(upper.distanceTo(knee)+knee.distanceTo(ankle))*.985;
      const toHip=upper.clone().sub(ankle.add(foot.target).sub(foot.socket.getWorldPosition(new THREE.Vector3())));
      const distance=toHip.length();
      if(distance>reach)sink=Math.max(sink,(distance-reach)/Math.max(.5,toHip.dot(up)/distance));
    }
    if(sink>0)placeWorld(this.hips,hipWorld.clone().addScaledVector(up,-Math.min(.22*PARK_SCALE,sink)));

    for(const foot of feet){
      const pole=foot.root.getWorldPosition(new THREE.Vector3()).addScaledVector(foot.poleDir,2*PARK_SCALE);
      for(let pass=0;pass<4;pass++){
        foot.ankle.quaternion.copy(relativeRotation(foot.ankle.parent,rig).invert()).multiply(foot.q);
        foot.ankle.updateWorldMatrix(true,true);
        const error=foot.target.clone().sub(foot.socket.getWorldPosition(new THREE.Vector3()));
        if(error.lengthSq()<.0005**2)break;
        const target=foot.ankle.getWorldPosition(new THREE.Vector3()).add(error);
        solveTwoBoneIk({root:foot.root,mid:foot.mid,end:foot.ankle,target,pole,solveSpace:foot.root.parent!,tolerance:.0005});
      }
      foot.ankle.quaternion.copy(relativeRotation(foot.ankle.parent,rig).invert()).multiply(foot.q);
    }

    const triggerInk=!this.dismountInkSent && u>=.51;
    if(triggerInk)this.dismountInkSent=true;
    const boardVisible=u<.62;
    const boardAlpha=u<.54?1:1-smooth(u,.54,.62);
    return {active:true,boardVisible,boardAlpha,triggerInk};
  }
}
