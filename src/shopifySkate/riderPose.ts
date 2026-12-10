import * as THREE from 'three';
import type {Player} from '../player';
import {solveTwoBoneIk} from '../animation/ik';
import {relativeRotation} from '../skateReferenceLab/retarget';
import {boardGroundClearance} from '../skateReferenceLab/boardGrounding';
import {skateboardSettings} from '../skateboard/settings';
import {evaluateSkateboardSurfaceHeight} from '../skateboard/model';
import {DEFAULT_SKATE_STANCE} from '../skateMount';
import {PARK_SCALE, RIDER_SCALE} from './riderScale';

const clips = {'Brake Frontside':1.4,'Step Off':1.3,'Stand Idle':1,'Stand Pivot':1,'Jump on Board':1.2} as const;
type StopClip = keyof typeof clips;
type Side = 'Left'|'Right';
const sides: Side[] = ['Left','Right'];
const smooth = THREE.MathUtils.smoothstep;
const RELEASE_FADE_SECONDS = .20;
const BRAKE_ENTRY_SECONDS = .20;
const STEP_OFF_TILT_THRESHOLD = .25;

/** Only the six animated controls used for contacts. Sample Shopify's already
 * loaded clips on this private rig so the stock rider and its mixer stay independent. */
class StockFootwork {
  private root = new THREE.Group();
  private mixer = new THREE.AnimationMixer(this.root);
  private actions = new Map<StopClip,THREE.AnimationAction>();
  private nodes = new Map<string,THREE.Object3D>();
  current: StopClip | null = null;
  private action: THREE.AnimationAction | null = null;
  weight = 0;
  releasing = false;

  constructor(stock:{root:THREE.Object3D;clips:THREE.AnimationClip[]}) {
    for(const name of ['Root','Board','Deck','Hip','Leg_IKL','Leg_IKR']){
      const source=stock.root.getObjectByName(name)!;
      const copy=new THREE.Group();copy.name=name;
      copy.position.copy(source.position);copy.quaternion.copy(source.quaternion);copy.scale.copy(source.scale);
      (this.nodes.get(source.parent!.name)??this.root).add(copy);this.nodes.set(name,copy);
    }
    for(const name of Object.keys(clips) as StopClip[]){
      const source=stock.clips.find(c=>c.name===name)!;
      const tracks=source.tracks.filter(track=>this.nodes.has(track.name.split('.')[0]));
      const action=this.mixer.clipAction(new THREE.AnimationClip(name,source.duration,tracks));
      if(!name.startsWith('Stand')){action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;}
      this.actions.set(name,action);
    }
  }

  reset():void {this.mixer.stopAllAction();this.action=null;this.current=null;this.weight=0;this.releasing=false;}
  private enter(name:StopClip,fade:number):void {
    if(this.current===name)return;
    const next=this.actions.get(name)!;
    next.reset().setEffectiveWeight(1).setEffectiveTimeScale(clips[name]).play();
    if(this.action)next.crossFadeFrom(this.action,fade,false);
    this.current=name;this.action=next;
  }
  step(dt:number,input:Player['parkRidePose'],phase:string):number {
    const canStart=phase!=='land' && phase!=='mount';
    const tiltedStepOff=this.current==='Step Off' && this.pitch>=STEP_OFF_TILT_THRESHOLD;
    const canStepOn=this.current==='Stand Idle' || this.current==='Stand Pivot' || tiltedStepOff;
    if(input.push>=0 && !this.releasing && canStepOn){
      this.enter('Jump on Board',this.current==='Step Off'?.18:.15);
    }
    if(this.current==='Jump on Board'){
      if(input.rest>0 && input.push<0){
        this.releasing=false;
        this.enter('Brake Frontside',.22);
      }else if(this.action!.time>=this.action!.getClip().duration){
        this.reset();return 0;
      }
    }else if(input.rest>0){
      if(!this.current){
        if(!canStart)return 0;
        this.enter('Brake Frontside',0);
        this.weight=0;
      }else if(this.current==='Brake Frontside'){
        if(this.action!.time>=this.action!.getClip().duration-.15 && input.rest>=.49)this.enter('Step Off',.15);
      }else if(this.current!=='Step Off' || this.action!.time>=this.action!.getClip().duration){
        this.enter(Math.abs(input.steer)>.3?'Stand Pivot':'Stand Idle',.25);
      }
      this.releasing=false;
    }else if(this.current){
      // Early relaunch during Brake Frontside or flat Step Off: fade the foot
      // smoothly back onto the deck instead of snapping stop 1 -> 0 in one tick.
      this.releasing=true;
    }else{
      return 0;
    }

    if(this.releasing){
      this.weight=Math.max(0,this.weight-Math.max(0,dt)/RELEASE_FADE_SECONDS);
      if(this.weight<=0){this.reset();return 0;}
      this.root.updateMatrixWorld(true);
      return smooth(this.weight,0,1);
    }

    this.mixer.update(dt);this.root.updateMatrixWorld(true);
    const t=this.action!.time;
    if(this.current==='Jump on Board'){
      const fadeOut=1-smooth(t,.86,this.action!.getClip().duration);
      this.weight=fadeOut;
      return fadeOut;
    }
    if(this.current==='Brake Frontside'){
      this.weight=Math.min(1,this.weight+Math.max(0,dt)/BRAKE_ENTRY_SECONDS);
      return smooth(this.weight,0,1);
    }
    this.weight=Math.min(1,this.weight+Math.max(0,dt)/BRAKE_ENTRY_SECONDS);
    return smooth(this.weight,0,1);
  }
  position(name:string):THREE.Vector3 {return this.nodes.get(name)!.getWorldPosition(new THREE.Vector3());}
  onBoard(p:THREE.Vector3):THREE.Vector3 {
    // The deck mesh has a 90-degree modelling rotation under the board control.
    return p.clone().sub(this.position('Deck')).applyQuaternion(this.nodes.get('Board')!.getWorldQuaternion(new THREE.Quaternion()).invert());
  }
  get pitch():number {
    return Math.asin(THREE.MathUtils.clamp(this.nodes.get('Board')!.getWorldDirection(new THREE.Vector3()).y,-1,1));
  }
}

function placeWorld(node:THREE.Object3D,world:THREE.Vector3):void {
  node.position.copy(node.parent!.worldToLocal(world.clone()));
  node.updateWorldMatrix(false,true);
}
function worldTurn(node:THREE.Object3D,axis:THREE.Vector3,radians:number):void {
  const local=axis.clone().applyQuaternion(node.parent!.getWorldQuaternion(new THREE.Quaternion()).invert());
  node.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(local,radians));node.updateWorldMatrix(false,true);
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

export class ParkRiderPose {
  private footwork: StockFootwork;
  private heading = NaN;
  private yawRate = 0;
  private lean = 0;
  private front:Side = 'Left';
  private readonly support = new THREE.Plane();
  private readonly hips:THREE.Object3D;
  private readonly legs;
  constructor(private player:Player,private board:THREE.Object3D,stock:ConstructorParameters<typeof StockFootwork>[0]) {
    this.footwork=new StockFootwork(stock);
    const rig=player.animationRig, joint=(id:string)=>rig.jointsById.get(id)!.node;
    this.hips=joint('hips');
    this.legs=sides.map(side=>{
      const ankle=joint('ankle'+side);
      return {side,root:joint('hip'+side),mid:joint('knee'+side),ankle,
        socket:ankle.getObjectByName('socket-foot-'+side.toLowerCase())!,
        sole:ankle.getObjectByName('sole-'+side.toLowerCase()) as THREE.Mesh};
    });
  }

  /** True while park footwork owns rest, step-on push, or its release back to ride. */
  get ownsPush():boolean {
    const input=this.player.parkRidePose;
    if(input.rest>0)return true;
    const cur=this.footwork.current;
    if(cur==='Jump on Board')return true;
    if(input.push>=0 && (cur==='Stand Idle' || cur==='Stand Pivot' || (cur==='Step Off' && this.footwork.pitch>=STEP_OFF_TILT_THRESHOLD)))
      return true;
    return this.footwork.weight>=.25;
  }

  reset():void {this.heading=NaN;this.yawRate=this.lean=0;this.footwork.reset();}

  update(dt:number,riding:boolean,phase:string):void {
    if(!riding){if(Number.isFinite(this.heading))this.reset();return;}
    const p=this.player, input=p.parkRidePose, up=input.normal.clone().normalize();
    const heading=Math.atan2(input.forward.x,input.forward.z);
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
    const starting=!this.footwork.current;
    const stop=this.footwork.step(dt,input,phase);
    const forward=input.forward.clone().projectOnPlane(up).normalize();
    if(starting && this.footwork.current){
      this.front=input.stance===DEFAULT_SKATE_STANCE?'Left':'Right';
    }
    const loaded=phase==='ride' || phase==='charge';
    const rolling=loaded || phase.startsWith('push');
    const angle=rolling?this.lean*(Math.PI/6)*.6*(1-stop):0;
    const crouch=rolling?(.09*input.charge+.042*Math.abs(this.lean))*(1-stop):0;
    if(!stop && Math.abs(angle)<.0005 && crouch<.0005)return;
    const side=new THREE.Vector3().crossVectors(up,forward).normalize();
    const stockSide=side.clone().multiplyScalar(this.front==='Left'?-1:1);
    const rig=p.animationRig.root, board=this.board;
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
        // Keep the knee bend plane cleanly on the toeside hemisphere as hips
        // shift and feet stride along travel, avoiding 2-bone IK pole flips.
        poleDir.lerp(stockSide,stop*.65);
        if(poleDir.dot(stockSide)<.35)poleDir.addScaledVector(stockSide,.35-poleDir.dot(stockSide));
        poleDir.normalize();
      }
      return {...leg,target:leg.socket.getWorldPosition(new THREE.Vector3()),
        q:relativeRotation(leg.ankle,rig),poleDir};
    });
    const hip=this.hips.getWorldPosition(new THREE.Vector3());
    hip.addScaledVector(side,.75*m*Math.sin(angle)).addScaledVector(up,-crouch*m);
    const settings=skateboardSettings.value,scale=settings.overallScale;
    const deckAt=(x:number,z:number)=>board.localToWorld(new THREE.Vector3(x,
      (settings.boardToGroundDistance+evaluateSkateboardSurfaceHeight(settings,x/scale,z/scale))*scale,z));
    if(stop>0){
      const worldScale=board.getWorldScale(new THREE.Vector3());
      const boardForward=board.getWorldDirection(new THREE.Vector3()).dot(forward)>=0?1:-1;
      const longitudinal=(boardForward>0?settings.deckTailLength:settings.deckNoseLength)*scale*worldScale.z/.54;
      // Scale pelvis and off-board stride to BoneMan's actual leg length so
      // cartoon proportions never over-stretch into a sink collapse on Jump on Board.
      const legReach=feet.reduce((min,foot)=>{
        const u=foot.root.getWorldPosition(new THREE.Vector3()),k=foot.mid.getWorldPosition(new THREE.Vector3());
        const a=foot.ankle.getWorldPosition(new THREE.Vector3());
        return Math.min(min,u.distanceTo(k)+k.distanceTo(a));
      },Infinity);
      const strideScale=Math.min(m,legReach/.783);
      const deck=this.footwork.position('Deck'),stockHips=this.footwork.position('Hip');
      const boardOrigin=board.getWorldPosition(new THREE.Vector3());
      boardOrigin.addScaledVector(forward,deck.x*longitudinal*stop).addScaledVector(stockSide,deck.z*m*stop);
      placeWorld(board,boardOrigin);
      // Shopify's Jump on Board grabs the nose to 77 deg; without hand retargeting
      // that pitches the deck vertically through BoneMan's torso. Soft-cap past
      // the Stand Idle tail-rest angle (0.45 rad) so the kick-forward stays clear.
      const rawPitch=this.footwork.pitch;
      const pitch=rawPitch<=.45?rawPitch:.45+.08*Math.tanh((rawPitch-.45)/.45);
      worldTurn(board,side,-pitch*stop);
      this.support.setFromNormalAndCoplanarPoint(up,p.pos);
      const clearance=boardGroundClearance(board,this.support);
      placeWorld(board,board.getWorldPosition(boardOrigin).addScaledVector(up,(.002*m-clearance)*stop));

      hip.addScaledVector(forward,stockHips.x*strideScale*stop)
        .addScaledVector(stockSide,(stockHips.z+.06)*m*stop).addScaledVector(up,(stockHips.y-.93)*strideScale*stop);
      for(const foot of feet){
        const source=this.footwork.position(foot.side===this.front?'Leg_IKL':'Leg_IKR');
        const deckLocal=this.footwork.onBoard(source);
        const loose=p.pos.clone().addScaledVector(forward,source.x*strideScale)
          .addScaledVector(stockSide,source.z*m).addScaledVector(up,(Math.max(0,source.y-.147)+.003)*m);
        const deckX=(deckLocal.x-.055)*worldScale.z/worldScale.x*(this.front==='Left'?1:-1)*boardForward;
        const deckZ=deckLocal.z*longitudinal/worldScale.z*boardForward;
        const deckTarget=deckAt(deckX,deckZ);
        const onDeck=(1-smooth(Math.abs(deckLocal.x),.10,.19))*(1-smooth(Math.abs(deckLocal.z),.50,.60))
          *(1-smooth(deckLocal.y,.255,.33));
        // The stock controls describe ankles. Fit the visible shoe bottom to
        // the road (or deck) using this rig's actual shoe and proportions.
        foot.target.lerp(loose.lerp(deckTarget,onDeck).addScaledVector(up,soleOffset(foot.sole,foot.target,up)),stop);
      }
    }else if(loaded){
      for(const foot of feet){
        const local=board.worldToLocal(foot.target.clone());
        const target=deckAt(local.x,local.z).addScaledVector(up,soleOffset(foot.sole,foot.target,up));
        foot.target.copy(target);
      }
    }
    placeWorld(this.hips,hip);worldTurn(this.hips,forward,-angle);
    // Let his weight settle when a wide plant or deep carve would otherwise
    // leave a straight leg just short of its contact.
    let sink=0;
    for(const foot of feet){
      const upper=foot.root.getWorldPosition(new THREE.Vector3()),knee=foot.mid.getWorldPosition(new THREE.Vector3());
      const ankle=foot.ankle.getWorldPosition(new THREE.Vector3());
      const reach=(upper.distanceTo(knee)+knee.distanceTo(ankle))*.985;
      const toHip=upper.clone().sub(ankle.add(foot.target).sub(foot.socket.getWorldPosition(new THREE.Vector3())));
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
  }
}
