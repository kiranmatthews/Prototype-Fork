import type { GolfCartRace } from '../golf-cart/race';
import { loadGolfCartRace, loadedGolfCartRace } from '../golf-cart/lazyCarts';
import { CONST, TUNING } from '../tuning';
import { medalForTime } from '../campaign';
import * as THREE from 'three';
import { Player } from '../player';
import { sfx } from '../audio';
import { puffs } from '../puffs';
import { prepareExplosiveBundles } from '../explosiveBundle';
import { createRaceItemModel, createRallyItemModel, disposeRaceItemModel, updateRaceExplosiveModel } from './items';
import type { Input } from '../input';
import type { Crate, Level } from '../level';
import type { WipeoutCause } from '../character/wipeoutPolicy';
import { RaceCourse } from './course';
import type { RailChoiceCursor } from './railChoices';
import { RivalGrindControl } from './rivalGrind';
import { nearestRail, type Rail } from '../rails';
import { prepareRaceItemPictures } from './itemPictures';
import { RaceItemDeck, freshRaceSeed } from './itemOdds';
import { RaceItemEffects, raceTargetRing } from './effects';
import { RACE_ITEMS, RACE_ROSTER, type RaceHudState, type RaceItem, type RaceMode, type RacePhase, type RaceThreat } from './types';

export interface RaceResult { mode:RaceMode; rank:number; time:number; won:boolean; boxes:number; totalBoxes:number; boxGem:boolean }
interface Rider {
  id:number; player:Player; scene:THREE.Scene|null; progress:number; previousProgress:number;
  finish:number|null; rollout:{time:number; speed:number; duration:number; heading:THREE.Vector3}|null; item:RaceItem|null; shield:number; star:number; ultraUsed:boolean; starModel:THREE.Group; boost:number; itemCooldown:number;
  boxes:Set<Crate>; anchor:THREE.Vector3; anchorProgress:number; recovery:number; falls:number;
  braking:boolean; oldJump:boolean; oldGrind:boolean; jumped:number; knockGrace:number; marker:THREE.Mesh; bubble:THREE.Object3D;
  deck:RaceItemDeck; itemProgress:number; parry:number; dodge:number; velocity:THREE.Vector3; threats:RaceThreat[];
  targetRing:ReturnType<typeof raceTargetRing>; storm:THREE.Group;
  think:number; aim:THREE.Vector3; attackCooldown:number; wasSwimming:boolean;
}
interface TntRelay {carrier:number;remaining:number|null;blocked:Set<number>}
interface Projectile {
  type:Exclude<RaceItem,'shield'|'mushroom'|'horn'|'star'|'perfect-balance'>; owner:number; target:number;
  direction:THREE.Vector3; mesh:THREE.Group; previous:THREE.Vector3;
  phase:'travel'|'windup'|'strike'; phaseTime:number; locked:THREE.Vector3;
  progress:number; offset:number; velocityY:number; bounces:number; time:number; hit:Set<number>;
  tnt?:TntRelay;
  railRoute?:RailChoiceCursor;
}
const vec = () => new THREE.Vector3();
const blankInput = ():Input => ({moveX:0,moveY:0,jumpHeld:false,grindHeld:false,spinHeld:false,grabHeld:false,transferHeld:false,
  jumpPressed:false,jumpReleased:false,jumpCancelled:false,grindPressed:false,spinPressed:false,grabPressed:false,transferPressed:false,
  itemPressed:false,restartPressed:false,consumeEdges(){}} as unknown as Input);
const RIVAL_SPEED=[30,24,22,23,21,24.5,22.5,23.5];

/** All eight riders share the production movement/collision step and one race clock.
 * Only falling recovery can reposition a rider; bots steer via device samples. */
export class SkateRace {
  level:Level|null=null; course:RaceCourse|null=null;
  carts:GolfCartRace|null=null;
  private attachedLevel:Level|null=null;
  phase:RacePhase='grid'; mode:RaceMode='race'; countdown=3; elapsed=0; runSeed=1;
  readonly riders:Rider[]=[];
  onFinish:(result:RaceResult)=>void=()=>{};
  private root=new THREE.Group();
  private projectiles:Projectile[]=[];
  private homes=new Map<Crate,THREE.Vector3>();
  private returns=new Map<Crate,number>();
  private jumps:{s:number;end:number}[]=[];
  private sections:string[]=[];
  private grinds:{s:number;end:number;lanes:number[]}[]=[];
  private railRetries:{s:number;position:THREE.Vector3;platform:THREE.Object3D|null}[]=[];
  private seed=1;private levelId='skate-race';
  private reported=false;
  private heavyAt=20; private warningBeep=0;
  private effects=new RaceItemEffects(this.root);
  private itemVisualClock=0;
  private ray=new THREE.Ray(); private wallHit=vec();
  private a=vec();private b=vec();
  private viewForward=vec();private viewOrigin=vec();
  private cartStalls=new Map<number,{position:THREE.Vector3;since:number}>();
  private railTurnbacks=new Map<number,{since:number;released:boolean}>();
  private railChoiceCursors=new Map<number,RailChoiceCursor>();
  private rivalGrindControls=new Map<number,RivalGrindControl>();
  private railTransfers=new Map<Rail,{t:number;start:THREE.Vector3;end:THREE.Vector3;key:number}[]>();
  private retryProbe=new THREE.Raycaster();
  constructor(private scene:THREE.Scene,private human:Player,private readonly fullRivals=false,
    private readonly canStartTimeTrial:(levelId:string)=>boolean=()=>false){scene.add(this.root);}
  get active():boolean{return !!this.level;}
  get count():number{return this.mode==='race'?8:1;}
  async preparePresentationAssets():Promise<void> {
    if(this.level?.skateRace?.vehicle==='golf-cart')await loadGolfCartRace();
    if(this.active)await Promise.all([prepareRaceItemPictures(),prepareExplosiveBundles(),...this.riders.slice(1,this.count).map(r=>r.player.preparePresentationAssets())]);
  }
  private allocate():void {
    if(this.riders.length)return;
    for(let id=0;id<8;id++){
      const actorScene=id?new THREE.Scene():null;
      if(actorScene)this.scene.add(actorScene);
      const player=id?new Player(actorScene!,this.fullRivals?null:RACE_ROSTER[id].color):this.human;
      // Rivals hold X as their accelerator; an edge near a wall is not a timed plant.
      if(id)player.wallPlantEnabled=false;
      const marker=new THREE.Mesh(new THREE.ConeGeometry(.18,.34,4),new THREE.MeshBasicMaterial({color:RACE_ROSTER[id].color}));
      marker.rotation.z=Math.PI;this.root.add(marker);
      const bubble=createRaceItemModel('shield');bubble.scale.setScalar(1.55);
      bubble.traverse(object=>{if(object instanceof THREE.Mesh){const m=object.material as THREE.Material;if(m.transparent)m.opacity=.68;}});
      bubble.visible=false;this.root.add(bubble);
      const targetRing=raceTargetRing(0xe95447);targetRing.visible=false;this.root.add(targetRing);
      const storm=createRaceItemModel('shock-shell');storm.visible=false;storm.scale.setScalar(.8);this.root.add(storm);
      const starModel=createRaceItemModel('star');starModel.scale.setScalar(.6);starModel.visible=false;this.root.add(starModel);
      this.riders.push({id,player,scene:actorScene,progress:0,previousProgress:0,finish:null,rollout:null,item:null,shield:0,star:0,ultraUsed:false,starModel,boost:0,itemCooldown:0,
        boxes:new Set(),anchor:vec(),anchorProgress:0,recovery:0,falls:0,braking:false,oldJump:false,oldGrind:false,jumped:-1,knockGrace:0,marker,bubble,think:0,aim:vec(),attackCooldown:0,wasSwimming:false,deck:new RaceItemDeck(),itemProgress:-Infinity,parry:0,dodge:0,velocity:vec(),threats:[],targetRing,storm});
    }
  }
  attach(level:Level,id='skate-race'):void {
    if(this.attachedLevel===level)return;
    this.carts?.dispose();this.carts=null;
    this.attachedLevel=level;
    if(this.level){this.level.onRaceCrateBreak=null;this.level.raceAudioListener=null;}
    for(const r of this.riders){
      r.player.raceHooks=null;r.boxes.clear();
      if(r.scene){r.scene.visible=false;r.scene.removeFromParent();r.player.releaseRaceLevel();}
      r.marker.visible=false;
    }
    // The characters are reusable, but crate tables and contacts belong to the
    // departed level. Inactive rivals must not keep a disposed course alive.
    this.homes.clear();this.returns.clear();
    this.clearItems();this.railTransfers.clear();this.railRetries=[];this.level=level.skateRace?level:null;this.root.visible=!!this.level;
    if(!this.level){this.course=null;return;}
    this.sections=level.skateRace!.stages??[level.name];
    this.levelId=id;this.allocate();this.course=new RaceCourse(level.skateRace!.line,!!level.verticalLoop);
    this.jumps=level.skateRace!.jumps.map(j=>({s:this.course!.project(vec().fromArray(j.takeoff)).s,end:this.course!.project(vec().fromArray(j.landing)).s}));
    this.grinds=(level.skateRace!.grinds??[]).map(g=>({s:this.course!.project(vec().fromArray(g.start)).s,end:this.course!.project(vec().fromArray(g.end)).s,lanes:g.lanes}));
    if(level.railChoices)for(const [i,jump]of level.skateRace!.jumps.entries()){
      const start=vec().fromArray(jump.takeoff),end=vec().fromArray(jump.landing);
      const rail=level.rails.find(rail=>rail.object.userData.sourceName&&rail.closestDistance(start)<.15);
      if(rail){const list=this.railTransfers.get(rail)??[];list.push({t:rail.closest(start).t,start,end,key:10000+i});this.railTransfers.set(rail,list);}
    }
    const retryRay=new THREE.Raycaster();
    this.railRetries=this.grinds.length?level.raceCheckpoints.map(position=>{
      retryRay.set(position.clone().add(new THREE.Vector3(0,2,0)),new THREE.Vector3(0,-1,0));retryRay.far=4;
      const platform=retryRay.intersectObjects(level.groundMeshes,false).find(hit=>hit.face&&hit.face.normal.y>.1)?.object??null;
      return {s:level.railChoices?.project(position).s??this.course!.project(position).s,position:position.clone(),platform};
    }).sort((a,b)=>b.s-a.s):[];
    this.homes=new Map(level.crates.map(c=>[c,c.mesh.position.clone()]));
    level.raceAudioListener=this.human.pos;
    level.onRaceCrateBreak=(crate,id)=>this.crateBroken(crate,id);
    this.reset('race',false);
    // Cart races load their vehicles on first use; seat the grid in them as
    // soon as they arrive (the level stays covered until then).
    if(level.skateRace?.vehicle==='golf-cart'&&!loadedGolfCartRace())void loadGolfCartRace().then(()=>{
      if(this.level===level&&this.phase==='grid'&&!this.carts)this.reset(this.mode,false,this.runSeed);
    },error=>console.error('Cart race failed to load.',error));
  }
  reset(mode:RaceMode='race',resetWorld=true,runSeed=this.level?.skateRace?.seed??1):void {
    if(!this.level||!this.course)return;
    if(mode==='time-trial'&&!this.canStartTimeTrial(this.levelId))mode='race';
    this.carts?.dispose();this.carts=null;
    const level=this.level;this.mode=mode;this.phase='grid';this.countdown=3;this.elapsed=0;this.reported=false;
    this.runSeed=runSeed>>>0;this.seed=this.runSeed;this.cartStalls.clear();this.railTurnbacks.clear();this.railChoiceCursors.clear();this.returns.clear();this.clearItems();this.heavyAt=20;this.warningBeep=0;
    this.rivalGrindControls.clear();
    if(resetWorld)level.reset(true);
    level.setTimeTrial(mode==='time-trial');
    for(const r of this.riders){
      const forward=this.course.tangent(0).setY(0).normalize(),right=vec().set(-forward.z,0,forward.x);
      const start=level.spawnPos.clone().addScaledVector(right,(r.id%2?1:-1)*2.2)
        .addScaledVector(forward,-Math.floor(r.id/2)*(level.skateRace?.vehicle==='golf-cart'?4.6:3.5));
      if(mode==='time-trial')start.copy(level.spawnPos);
      r.player.enterLevel(this.levelId);r.player.raceHooks={groundCandidates:(x,z)=>this.carts?.groundCandidates(x,z)??level.groundMeshes,canCollectItem:()=>!r.item&&r.finish===null&&!r.recovery,hazard:(cause,origin)=>this.hazard(r,cause,origin),unrecoverableFall:()=>this.unrecoverableFall(r),fallStarted:()=>{r.falls++;r.recovery=1;r.boost=0;},respawn:()=>this.recover(r)};
      r.player.racePresentationInterval=r.id===0?0:1/15;
      // (a restart starts a take: no rider carries his pose or its clocks onto the grid)
      r.player.resetPresentationForTake();
      r.player.resetRacePosition(level,start,this.course.tangent(0));
      r.player.hasCrystal=false;r.player.gemEarned=false;r.player.cratesBroken=0;r.player.bonusCrates=0;
      r.player.ttActive=mode==='time-trial';r.player.ttTime=0;r.player.ttFreeze=0;
      r.star=0;r.ultraUsed=false;r.starModel.visible=false;r.progress=r.previousProgress=0;r.finish=null;r.rollout=null;r.item=null;r.shield=r.boost=r.recovery=r.falls=r.knockGrace=0;
      r.itemCooldown=3+r.id*.3;r.boxes.clear();r.anchor.copy(level.spawnPos);r.anchorProgress=0;r.braking=false;r.oldJump=false;r.oldGrind=false;r.jumped=-1;r.think=0;r.attackCooldown=.8+r.id*.17;r.aim.copy(start);r.wasSwimming=false;r.deck.reset((this.seed^Math.imul(r.id+1,0x9e3779b9))>>>0);r.itemProgress=-Infinity;r.parry=r.dodge=0;r.velocity.set(0,0,0);r.threats=[];r.targetRing.visible=r.storm.visible=false;
      if(r.scene){r.scene.visible=r.id<this.count;if(r.id<this.count&&r.scene.parent!==this.scene)this.scene.add(r.scene);else if(r.id>=this.count)r.scene.removeFromParent();}
      r.marker.visible=r.id<this.count;r.player.prepareStartPresentation(level);this.placeMarker(r);
    }
    const CartRace=level.skateRace?.vehicle==='golf-cart'?loadedGolfCartRace():null;
    if(CartRace){this.carts=new CartRace(level,this.course,this.riders,this.count,(id,origin,power)=>this.hit(this.riders[id],origin,power),this.runSeed);this.root.add(this.carts.fleet.root);this.heavyAt=18;}
  }
  start(mode:RaceMode=this.mode,seed?:number):void {
    if(!this.level||mode==='time-trial'&&!this.canStartTimeTrial(this.levelId))return;
    this.reset(mode,true,seed===0?this.level.skateRace!.seed:seed??freshRaceSeed());this.phase='countdown';sfx.countdownBeep();
  }
  private random():number {let x=this.seed|0;x^=x<<13;x^=x>>>17;x^=x<<5;this.seed=x;return (x>>>0)/4294967296;}
  private crateBroken(c:Crate,id:number):void {
    const r=this.riders[id];if(!r||id>=this.count||r.finish!==null||this.phase!=='running'&&this.phase!=='finished')return;
    const firstBreak=!r.boxes.has(c);
    if(!c.mystery)r.boxes.add(c);r.player.cratesBroken=r.boxes.size;
    if(this.mode==='time-trial'&&c.timeSecs){
      if(firstBreak&&r.finish===null){
        r.player.ttFreeze+=c.timeSecs;
        this.effects.pulse(c.mesh.position,0xffd75e,2);sfx.play('crystalGet',.55,1.4);
      }
      // One bonus per box per attempt: a trial cannot farm returning crates.
      return;
    }
    if(c.mystery&&!r.item){
      const lead=this.order()[0],fresh=r.progress>r.itemProgress+12;
      const heavy=fresh&&this.elapsed>=this.heavyAt&&!this.riders.some(a=>a.item==='blue-shell'||a.item==='shock-shell'||a.item==='tidal-wave')&&
        !this.projectiles.some(p=>p.type==='blue-shell'||p.type==='shock-shell'||p.type==='tidal-wave');
      r.item=this.mode==='time-trial'?'mushroom':c.raceItem??r.deck.draw(this.rank(r.id),Math.max(0,lead.progress-r.progress),heavy,this.elapsed>=30&&!r.ultraUsed,!!this.carts,this.level!.skateRace!.itemPool);
      r.itemProgress=Math.max(r.itemProgress,r.progress);
      if(r.item==='star'||r.item==='tidal-wave')r.ultraUsed=true;
      if(r.item==='blue-shell'||r.item==='shock-shell'||r.item==='tidal-wave')this.heavyAt=this.elapsed+(this.carts?18:r.item==='tidal-wave'?45:25);
    }
    this.returns.set(c,c.mystery?(this.level?.skateRace?.itemRespawnSeconds??(this.carts?1.2:4)):7);
  }
  private soundGain(r:Rider):number {
    return r.id===0?1:.3*Math.max(0,1-r.player.pos.distanceTo(this.human.pos)/55)**2;
  }
  private hazard(r:Rider,cause:WipeoutCause,origin?:THREE.Vector3):void {
    if(this.phase!=='running'&&this.phase!=='finished'||r.recovery>0||r.finish!==null)return;
    if(cause==='pit'||cause==='water')return; // native fall presentation owns these
    this.hit(r,origin);
  }
  private hit(r:Rider,origin?:THREE.Vector3,power=.24):boolean {
    if(r.recovery>0||r.finish!==null||r.knockGrace>0)return false;
    if(r.star>0){this.effects.pulse(r.player.pos,0xffdc5b,2);return false;}
    if(r.shield>0){r.shield=0;r.knockGrace=1;this.effects.burst('shield',r.player.pos);sfx.withGain(this.soundGain(r),()=>sfx.play('maskLoss',.55),r.id?'race-rivals':'');return false;}
    if(this.carts?.isDriving(r.id)){this.carts.hit(r.id,origin,power);r.knockGrace=2.2;r.boost=0;this.effects.pulse(r.player.pos,0xffcb79,1.8);return true;}
    const direction=origin?this.a.copy(r.player.pos).sub(origin).setY(0).normalize():this.a.copy(r.player.raceHeading);
    const sign=direction.x*r.player.raceHeading.z-direction.z*r.player.raceHeading.x>=0?1:-1;
    if(!sfx.withGain(this.soundGain(r),()=>r.player.beginRaceStun(4.5,sign),r.id?'race-rivals':''))return false;
    if(origin){r.player.applyRaceImpulse(direction,7);}
    this.effects.pulse(r.player.pos,0xffcb79,1.8);r.knockGrace=2.4;r.boost=0;return true;
  }
  private unrecoverableFall(r:Rider):boolean {
    if(this.level?.verticalLoop)return false;
    const p=r.player;
    if(p.state!=='air'||p.grounded||p.vVel>=0||p.pos.y>=r.anchor.y-30)return false;
    // The global kill plane sits far below this tall course. Keep every lower
    // road the rider could still reach, then let Player own the normal pit death.
    const gravity=Math.max(1,Math.min(TUNING.fallGravity,TUNING.boardFallGravity,TUNING.rampFallGravity,TUNING.pipeAirGravity));
    const travel=Math.max(42,Math.abs(p.speed),TUNING.maxSpeed,TUNING.downhillMax,TUNING.vertMax);
    return this.level!.railChoices?!this.level!.hasReachableFallLanding(p.pos,p.vVel,travel,gravity,CONST.maxFallSpeed):!this.course!.hasReachableLanding(this.level!,p.pos,p.vVel,travel,gravity,CONST.maxFallSpeed);
  }
  private onRetryPlatform(r:Rider,cp:{position:THREE.Vector3;platform:THREE.Object3D|null}):boolean {
    if(!this.level!.railChoices||!r.player.grounded||!cp.platform||Math.abs(r.player.pos.y-cp.position.y)>1.5)return false;
    this.a.copy(r.player.pos).y+=.5;this.retryProbe.set(this.a,new THREE.Vector3(0,-1,0));this.retryProbe.far=2;
    return this.retryProbe.intersectObject(cp.platform,false).length>0;
  }
  private recover(r:Rider):void {
    this.railTurnbacks.delete(r.id);
    this.railChoiceCursors.delete(r.id);
    r.recovery=0;r.boost=0;r.jumped=-1;r.oldJump=false;r.oldGrind=false;r.think=0;r.braking=false;
    r.progress=r.previousProgress=r.anchorProgress;
    let heading=this.course!.tangent(r.anchorProgress);
    if(this.level!.railChoices){const cursor={s:r.anchorProgress};this.level!.railChoices.update(r.anchor,cursor);heading=this.level!.railChoices.tangent(cursor);}
    r.player.resetRacePosition(this.level!,r.anchor,heading,!!this.carts&&!this.carts.isDriving(r.id));
    r.knockGrace=1.5;
  }
  /** UI and replay both feed this one semantic item edge. */
  useItem(id=0,backwards=false):boolean {
    const r=this.riders[id];
    if(!r?.item||(this.phase!=='running'&&(this.phase!=='finished'||id===0))||r.recovery>0||r.finish!==null||r.player.skateCameraBailing)return false;
    const item=r.item;r.item=null;sfx.withGain(this.soundGain(r),()=>sfx.play('woosh2',.55),r.id?'race-rivals':'');
    if(item==='perfect-balance'){
      r.player.balanceBoostT=Math.min(r.player.balanceBoostT+6,24);
      r.player.balance=r.player.balanceVel=0;
      this.effects.burst(item,r.player.pos);return true;
    }
    if(item==='star'){r.star=6;r.boost=6;this.effects.burst('star',r.player.pos);sfx.withGain(this.soundGain(r),()=>sfx.play('maskGet',.65),r.id?'race-rivals':'');return true;}
    if(item==='shield'){r.shield=8;this.effects.burst('shield',r.player.pos);return true;}
    if(item==='mushroom'){r.boost=this.carts?4:2.5;r.dodge=.55;this.effects.burst('mushroom',r.player.pos);return true;}
    if(item==='horn'){
      this.effects.burst('horn',r.player.pos);if(this.carts)this.effects.pulse(r.player.pos,0xffbc52,13);
      sfx.withGain(this.soundGain(r),()=>sfx.play('bouncyBounce',.8,.6),r.id?'race-rivals':'');
      for(const p of this.projectiles)if(p.type!=='shock-shell'&&p.mesh.position.distanceTo(r.player.pos)<(this.carts?15:8))p.time=99;
      for(const other of this.riders.slice(0,this.count))if(other!==r&&other.player.pos.distanceTo(r.player.pos)<(this.carts?13:6))this.hit(other,r.player.pos,this.carts?.38:.24);
      return true;
    }
    if(item==='shock-shell'){this.heavyAt=Math.max(this.heavyAt,this.elapsed+(this.carts?18:25));sfx.withGain(this.soundGain(r),()=>sfx.play('enemySentryCharge',.55),r.id?'race-rivals':'');}
    if(item==='tidal-wave')this.heavyAt=Math.max(this.heavyAt,this.elapsed+(this.carts?24:45));
    if(item==='blue-shell')this.heavyAt=Math.max(this.heavyAt,this.elapsed+(this.carts?18:25));
    const order=this.order().filter(a=>a.finish===null),index=order.indexOf(r);
    const target=item==='blue-shell'?order.find(a=>a!==r):index>0?order[index-1]:null;
    const explosive=item==='tnt'||item==='nitro';
    const mesh=this.carts?createRallyItemModel(item):createRaceItemModel(item);mesh.scale.setScalar(explosive?(this.carts?1.15:.85):this.carts?(item==='banana'?1.7:1.25):item==='banana'?.72:.6);
    mesh.position.copy(r.player.pos).y+=item==='banana'?.05:.7;
    const direction=r.player.raceHeading;if((item==='green-shell'||item==='water-bomb'||item==='boomerang')&&backwards)direction.negate();
    if(item==='banana'||explosive)mesh.position.addScaledVector(direction,explosive&&this.carts?-4.2:-2.2);
    if(explosive)updateRaceExplosiveModel(mesh,undefined,this.elapsed);
    if(item==='water-bomb')mesh.position.y+=.6;
    if(item==='boomerang'){const cursor=this.railChoiceCursors.get(id),grade=cursor&&this.level!.railChoices?this.level!.railChoices.tangent(cursor):this.course!.tangent(r.progress);direction.y=direction.dot(grade.clone().setY(0).normalize())*grade.y/Math.max(.1,Math.hypot(grade.x,grade.z));direction.normalize();}
    if(item==='tidal-wave'){mesh.children[0].rotation.y=-Math.PI/2;mesh.scale.set(this.course!.width(r.progress)/.6,1.35,1.4);mesh.rotation.y=Math.atan2(direction.x,direction.z);}
    this.root.add(mesh);
    const projected=this.course!.project(mesh.position,r.progress,40);
    const projectile:Projectile={phase:'travel',phaseTime:0,locked:vec(),type:item,owner:id,target:target?.id??-1,direction,mesh,previous:mesh.position.clone(),
      progress:projected.s,offset:projected.offset,velocityY:item==='water-bomb'?10:0,bounces:0,time:0,hit:new Set(),
      ...(this.level!.railChoices?{railRoute:{...this.level!.railChoices.project(r.player.pos,this.railChoiceCursors.get(id))}}:{}),
      ...(item==='tnt'?{tnt:{carrier:-1,remaining:null,blocked:new Set<number>()}}:{})};
    this.projectiles.push(projectile);
    if(this.carts&&(item==='green-shell'||item==='banana'))for(const side of [-1,1]){
      const extra=createRallyItemModel(item);extra.scale.copy(mesh.scale);extra.position.copy(mesh.position).addScaledVector(new THREE.Vector3(-direction.z,0,direction.x),side*2.4);this.root.add(extra);
      this.projectiles.push({...projectile,mesh:extra,previous:extra.position.clone(),direction:direction.clone().applyAxisAngle(new THREE.Vector3(0,1,0),side*.13),locked:vec(),hit:new Set()});
    }
    return true;
  }
  private clearItems():void {for(const p of this.projectiles)disposeRaceItemModel(p.mesh);this.projectiles=[];this.effects.clear();this.itemVisualClock=0;for(const r of this.riders){r.targetRing.visible=r.storm.visible=r.starModel.visible=false;r.threats=[];}}
  order():Rider[] {return this.riders.slice(0,this.count).sort((a,b)=>a.finish!==null&&b.finish!==null?a.finish-b.finish:a.finish!==null?-1:b.finish!==null?1:b.progress-a.progress||a.id-b.id);}
  rank(id=0):number {return this.order().findIndex(r=>r.id===id)+1;}
  /** Rivals use normal device inputs, with reaction time and imperfect pace. */
  drive(id:number,reuseCartInput=false,railChoice?:number):Input {
    if(this.carts){
      const input=reuseCartInput?this.carts.inputFor(id):this.carts.drive(id),r=this.riders[id];
      let ready=r.item!=='mushroom'&&r.item!=='star'||this.carts.boostWindow(id);
      if(r.item==='shield'||r.item==='horn'){
        const threat=r.threats[0],horn=r.item==='horn';
        const danger=!!threat&&threat.seconds<(horn?.8:1.4)&&(!horn||threat.item!=='shock-shell');
        const nearby=this.riders.slice(0,this.count).some(other=>other!==r&&other.finish===null&&!other.recovery&&other.player.pos.distanceToSquared(r.player.pos)<(horn?144:100));
        ready=(horn||r.shield===0)&&(danger||nearby);
      }
      if(r.item&&r.itemCooldown<=0&&ready){input.itemPressed=true;r.itemCooldown=3;}return input;
    }
    if(this.level?.railChoices)return this.driveRailChoices(id,railChoice);
    const r=this.riders[id],p=r.player,c=this.course!,input=blankInput();
    if(r.finish!==null||r.recovery>0||p.state==='dead'||p.skateCameraBailing)return input;
    const look=THREE.MathUtils.clamp(Math.abs(p.speed)*.5,7,21);
    const strand=this.grinds.find(g=>r.progress>=g.s-28&&r.progress<g.end+3);
    // A combat hit can leave a rider grinding the right strand backwards.
    // Read actual travel, then use the normal charged side-hop and pit retry
    // rather than balancing all the way back through an earlier section.
    let turnback=this.railTurnbacks.get(id);
    const reversing=!!strand&&p.state==='grind'&&r.velocity.dot(c.tangent(r.progress,this.a))<-1;
    if(reversing&&!turnback){turnback={since:this.elapsed,released:false};this.railTurnbacks.set(id,turnback);}
    if(p.grounded||!reversing&&!turnback?.released){this.railTurnbacks.delete(id);turnback=undefined;}
    const abandoning=!!turnback&&this.elapsed-turnback.since>.75;
    const upcoming=this.jumps.find(j=>j.end>r.progress);
    const approach=!!upcoming&&r.progress>=upcoming.s-35&&r.progress<upcoming.end;
    const opponent=id===0?null:this.riders.slice(0,this.count).filter(v=>v!==r&&v.finish===null&&!v.recovery&&!v.player.skateCameraBailing&&
      Math.abs(v.progress-r.progress)<9&&Math.abs(v.player.pos.y-p.pos.y)<3&&v.player.pos.distanceToSquared(p.pos)<64)
      .sort((a,b)=>a.player.pos.distanceToSquared(p.pos)-b.player.pos.distanceToSquared(p.pos))[0];
    if(id===0||r.think<=0){
      let lateral=id===0?0:((id%4)-1.5)*1.7+Math.sin(this.elapsed*.65+id*1.7)*.5;
      if(approach)lateral=id===0?0:(id%2?1:-1)*1.5;
      else if(opponent)lateral=c.project(opponent.player.pos,opponent.progress,20).offset+(id%2?-.65:.65);
      if(strand)lateral=id===0?0:strand.lanes[(id-1)%strand.lanes.length];
      lateral=THREE.MathUtils.clamp(lateral,-Math.min(5,c.width(r.progress)*.3),Math.min(5,c.width(r.progress)*.3));
      c.sample(r.progress+look,lateral,r.aim);
      // Read hazards at the same delayed reaction sample as the road.
      if(id===0||this.random()>.12)for(const box of this.projectiles)if(box.time<90&&(box.type==='tnt'||box.type==='nitro')&&box.owner!==id&&box.mesh.position.distanceTo(r.aim)<3.2){
        c.sample(r.progress+look,lateral+(lateral<0?2.5:-2.5),r.aim);break;
      }
      if(r.progress>c.length-25)r.aim.addScaledVector(c.tangent(c.length),30);
      r.think=id===0?0:.1+id*.012+this.random()*.1;
    }
    if(p.swimming){const pool=this.jumps.find(j=>r.progress>j.s-15&&r.progress<j.end+5);if(pool)c.sample(pool.end+6,0,r.aim);}
    const dx=r.aim.x-p.pos.x,dz=r.aim.z-p.pos.z,n=Math.hypot(dx,dz)||1,basis=p.raceInputBasis(this.level!);
    const bn=Math.hypot(basis.x,basis.z)||1,fx=basis.x/bn,fz=basis.z/bn;
    input.moveX=THREE.MathUtils.clamp((dx*-fz+dz*fx)/n,-1,1);input.moveY=THREE.MathUtils.clamp((dx*fx+dz*fz)/n,-1,1);
    input.jumpHeld=true; // pace comes from honest braking; keep charge for uphill momentum
    for(let i=0;i<this.jumps.length;i++){
      const jump=this.jumps[i];
      if(r.progress>=jump.s&&r.progress<jump.end&&r.jumped!==i&&(p.grounded||!!strand&&p.state==='grind')){
        input.jumpHeld=!r.oldJump;if(r.oldJump)r.jumped=i;break;
      }
      if(r.jumped===i&&r.progress<jump.end&&!p.grounded)input.jumpHeld=false;
    }
    if(!p.grounded&&(!strand||p.state!=='grind')&&r.jumped>=0&&!p.swimming)input.jumpHeld=false;
    // Road run-out releases the pace charge. On a receiving rail that same
    // release would create an unrequested second ollie after the last gap.
    if(!strand&&r.progress>(this.jumps[this.jumps.length-1]?.end??0)+1)input.jumpHeld=!p.boardRolling;
    if(p.swimming)r.wasSwimming=true;
    else if(r.wasSwimming){input.jumpHeld=false;r.wasSwimming=false;}
    const pace=RIVAL_SPEED[id]+Math.sin(this.elapsed*.25+id)*1.2;
    const local=c.tangent(r.progress,this.a),ahead=c.tangent(r.progress+18,this.b);
    const bend=Math.abs(Math.atan2(local.x*ahead.z-local.z*ahead.x,local.x*ahead.x+local.z*ahead.z));
    // Braking locks the normal board's heading. Coast through a bend and brake on its straights.
    r.braking=id>0&&!approach&&!strand&&bend<.2&&p.grounded&&(r.braking?Math.abs(p.speed)>pace-1.5:Math.abs(p.speed)>pace+3);
    input.grabHeld=r.braking;
    if(this.levelId==='country-club'&&id>0){
      // A cart knockdown can leave a rival leaning into a fairway bank.
      // Release the normal charged jump after a genuine positional stall.
      const stalled=this.cartStalls.get(id);
      if(!stalled||!p.grounded||p.swimming||p.pos.distanceToSquared(stalled.position)>4)
        this.cartStalls.set(id,{position:p.pos.clone(),since:this.elapsed});
      else if(this.elapsed-stalled.since>2.5){input.jumpHeld=false;input.grabHeld=false;this.cartStalls.delete(id);}
    }
    const threat=r.threats[0];
    if(threat?.item==='shock-shell'&&threat.seconds<.5&&p.grounded)input.jumpHeld=false;
    if(threat&&threat.item!=='shock-shell'&&threat.seconds<.3&&r.attackCooldown<=0&&this.random()>.25){input.spinPressed=input.spinHeld=true;r.attackCooldown=1.4;}
    if(abandoning)input.jumpHeld=p.state==='grind'&&this.elapsed-turnback!.since<1.05;
    input.jumpPressed=input.jumpHeld&&!r.oldJump;input.jumpReleased=!input.jumpHeld&&r.oldJump;r.oldJump=input.jumpHeld;
    if(p.state==='grind'){input.moveX=THREE.MathUtils.clamp(-p.balance*3-p.balanceVel*.45,-1,1);input.grindHeld=true;}
    if(strand){
      input.grindHeld=p.state==='grind'||!p.grounded||r.progress>=strand.s-4;
      // Releasing the catch button on takeoff gives the next airborne press
      // the same fresh-edge arming required from a human rail transfer.
      if(p.state==='grind'&&input.jumpReleased){input.grindHeld=false;input.moveX=0;input.moveY=1;}
      input.grindPressed=input.grindHeld&&!r.oldGrind;
    }
    if(abandoning){
      input.moveX=p.state==='grind'?(Math.sign(c.project(p.pos,r.progress,30).offset)||1):0;input.moveY=0;
      input.grindHeld=input.grindPressed=false;input.grabHeld=false;
      if(input.jumpReleased)turnback!.released=true;
    }
    r.oldGrind=input.grindHeld;
    const victim=opponent??(id===0?this.riders.find(v=>v!==r&&v.id<this.count&&v.player.pos.distanceTo(p.pos)<2.5):null);
    if(victim&&r.attackCooldown<=0&&victim.player.pos.distanceTo(p.pos)<2.65){
      input.spinPressed=input.spinHeld=true;r.attackCooldown=1.1+this.random()*1.8;
    }
    if(r.item){
      const defensive=r.item==='shield'||r.item==='horn'||r.item==='banana';
      const defend=!!threat&&threat.seconds<(r.item==='horn'?.65:1.25)&&!(r.item==='horn'&&threat.item==='shock-shell');
      const balanceReady=r.item!=='perfect-balance'||p.state==='grind'&&p.balanceBoostT<1;
      if(balanceReady&&(defend||r.itemCooldown<=0&&(!defensive||!threat&&this.rank(id)>2))){input.itemPressed=true;r.itemCooldown=2.8+this.random()*2.2;}
    }
    return input;
  }
  /** Distinct branch shapes need their own tangent and takeoff, rather than
   * steering three riders as lateral offsets of a single course guide. */
  private driveRailChoices(id:number,preference?:number):Input {
    const r=this.riders[id],p=r.player,network=this.level!.railChoices!,input=blankInput();
    if(r.finish!==null||r.recovery>0||p.state==='dead')return input;
    if(p.skateCameraBailing){
      if(this.level!.verticalLoop){
        // A body caught on a small landing lip needs the same recovery input
        // a human can use. Back toward its run-in and tap Jump to flail/roll
        // onto support; leaving every input blank can pin it on the rim.
        input.moveY=p.grounded?-1:0;
        input.jumpHeld=p.grounded&&(this.elapsed+id*.137)%.7<.06;
        input.jumpPressed=input.jumpHeld&&!r.oldJump;input.jumpReleased=!input.jumpHeld&&r.oldJump;
        r.oldJump=input.jumpHeld;r.oldGrind=false;
      }
      return input;
    }
    const cursor=this.railChoiceCursors.get(id)??{s:r.progress};this.railChoiceCursors.set(id,cursor);
    const caught=p.state==='grind'?network.caught(p.pos,cursor):null,rail=caught?.rail??null;
    const choices=this.level!.skateRace!.railChoices?.[0]?.paths.length??3;
    const path=network.guide(p.pos,cursor,preference??(id===0?Math.floor((choices-1)/2):(id-1)%choices),rail,caught?.t);
    const look=THREE.MathUtils.clamp(Math.abs(p.speed)*.45,7,18);
    network.ahead(cursor,look,r.aim);
    // Line up with the straight supported mouth before anticipating its first
    // bend. Looking around that bend too early can catch the island rim.
    const mouth=path?.rails[0];
    if(p.grounded&&mouth&&(cursor.along??0)<mouth.start+18)
      path!.course.sample(Math.min((cursor.along??0)+look,mouth.start+8),0,r.aim);
    if(r.progress>this.course!.length-25)r.aim.addScaledVector(this.course!.tangent(this.course!.length),30);
    // Periodic courses have playable terraces below the rail network. Guide
    // a missed rider forward on their current tier instead of chasing an
    // overhead branch or steering back toward its old entrance.
    const periodic=this.level!.verticalLoop!==undefined;
    const lowerRoute=periodic&&!caught&&(Math.abs(p.pos.y-r.aim.y)>6||!path);
    // A recovery route can be above or below the race line after a wrap.
    // Follow its real authored rail using ordinary capture/balance input;
    // abandoning every non-race rail strands riders behind its landing mouth.
    const nearby=periodic&&!caught&&(lowerRoute||p.state==='grind')?nearestRail(this.level!.rails,p.pos):null;
    const recoveryGrind=!!nearby&&p.state==='grind'&&nearby.sample.distance<1.3&&
      nearby.sample.tangent.z<-.01&&r.velocity.dot(nearby.sample.tangent)>-1;
    const recoveryApproach=!!nearby&&p.grounded&&lowerRoute&&nearby.sample.distance<10&&
      Math.abs(nearby.sample.point.y-p.pos.y)<3&&nearby.rail.points[nearby.rail.points.length-1].z<p.pos.z-4;
    const incidentalEdge=periodic&&p.state==='grind'&&!caught&&!recoveryGrind;
    if(lowerRoute||incidentalEdge)r.aim.set(THREE.MathUtils.clamp(p.pos.x,-40,40),p.pos.y,p.pos.z-20);
    if(recoveryGrind||recoveryApproach&&Math.abs(p.speed)>=12)r.aim.copy(nearby!.rail.pointAt(nearby!.sample.t+(recoveryGrind?look:8)));
    const dx=r.aim.x-p.pos.x,dz=r.aim.z-p.pos.z,n=Math.hypot(dx,dz)||1,basis=p.raceInputBasis(this.level!);
    const bn=Math.hypot(basis.x,basis.z)||1,fx=basis.x/bn,fz=basis.z/bn;
    input.moveX=THREE.MathUtils.clamp((dx*-fz+dz*fx)/n,-1,1);input.moveY=THREE.MathUtils.clamp((dx*fx+dz*fz)/n,-1,1);
    input.jumpHeld=p.grounded||p.state==='grind';
    let turnback=this.railTurnbacks.get(id);
    const reversing=incidentalEdge||!!caught&&r.velocity.dot(caught.rail.tangentAt(caught.t))<-1;
    if(reversing&&!turnback){turnback={since:this.elapsed,released:false};this.railTurnbacks.set(id,turnback);}
    if(p.grounded||recoveryGrind||!reversing&&!turnback?.released){this.railTurnbacks.delete(id);turnback=undefined;}
    const abandoning=!!turnback&&this.elapsed-turnback.since>.75;
    if(id>0){
      let control=this.rivalGrindControls.get(id);
      if(!control){control=new RivalGrindControl((this.runSeed^Math.imul(id,0x9e3779b9))>>>0,this.level!.skateRace!.rivalSkill);this.rivalGrindControls.set(id,control);}
      const correction=control.sample(this.elapsed,p.state==='grind',p.balance,p.balanceVel);
      if(p.state==='grind')input.moveX=correction;
    }else if(p.state==='grind')input.moveX=THREE.MathUtils.clamp(-p.balance*3-p.balanceVel*.45,-1,1);
    let transferAim=false;
    if(rail&&path){
      const index=path.rails.findIndex(span=>span.rail===rail),key=path.index*16+index;
      if(index>=0&&index<path.rails.length-1&&rail.totalLength-caught!.t<=4&&r.jumped!==key){input.jumpHeld=false;r.jumped=key;}
      // A continuous island rail can offer an optional mid-rail shortcut.
      // Aim sideways before release, exactly as the human grind-ollie input
      // requires. Catching the next native rail then owns the route change.
      if(path.rails.length===1)for(const {t,start,end,key}of this.railTransfers.get(rail)??[]){
        if(r.jumped===key)continue;
        const remaining=t-caught!.t;
        if(remaining>2.2||remaining<-.8)continue;
        const direction=rail.tangentAt(caught!.t),side=Math.sign((end.x-start.x)*-direction.z+(end.z-start.z)*direction.x),n=Math.hypot(direction.x,direction.z)||1;
        const x=-direction.z/n*side,z=direction.x/n*side;
        input.moveX=x*-fz+z*fx;input.moveY=x*fx+z*fz;transferAim=true;
        if(remaining<=.35){input.jumpHeld=false;r.jumped=key;}break;
      }
    }
    const next=path?.rails.find(span=>span.end>(cursor.along??0)+1);
    input.grindHeld=!!rail||!p.grounded||!!next&&next.start-(cursor.along??0)<4;
    if((lowerRoute||incidentalEdge)&&!recoveryGrind&&!recoveryApproach){
      input.grindHeld=false;
      input.moveX=THREE.MathUtils.clamp((dx*-fz+dz*fx)/n,-1,1);
      input.moveY=THREE.MathUtils.clamp((dx*fx+dz*fz)/n,-1,1);
      if(incidentalEdge){
        const edge=this.railTurnbacks.get(id)??{since:this.elapsed,released:false};
        this.railTurnbacks.set(id,edge);
        input.jumpHeld=this.elapsed-edge.since<.4;
      }
    }
    if(recoveryGrind||recoveryApproach){
      // Flat recovery rails conserve the speed brought to them. Build a real
      // roll before recatching; a crawl-speed capture must not last kilometres.
      input.grindHeld=Math.abs(p.speed)>=12;
      if(recoveryGrind&&!input.grindHeld){
        // A catch can begin with Jump already released. Holding it false
        // forever never creates the release edge needed to leave that rail.
        // Charge and release an ordinary forward ollie; no speed is granted.
        input.jumpHeld=(this.elapsed+id*.137)%1.1<.85;
        if(!input.jumpHeld){input.moveX=0;input.moveY=1;}
      }else if(recoveryApproach&&input.grindHeld&&nearby!.sample.distance<3&&r.oldJump)input.jumpHeld=false;
    }
    if(periodic&&p.grounded){
      const stalled=this.cartStalls.get(id);
      // Rocking along a platform rim is movement, but makes no forward
      // progress. Give that recovery the same ordinary hop as a full stop.
      if(!stalled||p.pos.z<stalled.position.z-2)this.cartStalls.set(id,{position:p.pos.clone(),since:this.elapsed});
      else if(this.elapsed-stalled.since>1.2){input.jumpHeld=false;this.cartStalls.delete(id);}
    }
    const threat=r.threats[0];
    if(threat?.item==='shock-shell'&&threat.seconds<.5&&p.grounded)input.jumpHeld=false;
    if(threat&&threat.item!=='shock-shell'&&threat.seconds<.3&&r.attackCooldown<=0&&this.random()>.25){input.spinPressed=input.spinHeld=true;r.attackCooldown=1.4;}
    if(abandoning){input.jumpHeld=!!rail&&this.elapsed-turnback!.since<1.05;input.moveX=rail?(Math.sign(p.balance)||1):0;input.moveY=0;input.grindHeld=false;}
    input.jumpPressed=input.jumpHeld&&!r.oldJump;input.jumpReleased=!input.jumpHeld&&r.oldJump;
    if(rail&&input.jumpReleased){input.grindHeld=false;if(!abandoning&&!transferAim){input.moveX=0;input.moveY=1;}else if(abandoning)turnback!.released=true;}
    input.grindPressed=input.grindHeld&&!r.oldGrind;r.oldJump=input.jumpHeld;r.oldGrind=input.grindHeld;
    const victim=this.riders.slice(0,this.count).find(v=>v!==r&&v.finish===null&&!v.recovery&&v.player.pos.distanceTo(p.pos)<2.65);
    if(victim&&r.attackCooldown<=0){input.spinPressed=input.spinHeld=true;r.attackCooldown=1.1+this.random()*1.8;}
    if(r.item){
      const defensive=r.item==='shield'||r.item==='horn'||r.item==='banana';
      const defend=!!threat&&threat.seconds<(r.item==='horn'?.65:1.25)&&!(r.item==='horn'&&threat.item==='shock-shell');
      const balanceReady=r.item!=='perfect-balance'||p.state==='grind'&&p.balanceBoostT<1;
      if(balanceReady&&(defend||r.itemCooldown<=0&&(!defensive||!threat&&this.rank(id)>2))){input.itemPressed=true;r.itemCooldown=2.8+this.random()*2.2;}
    }
    return input;
  }
  /** Called instead of the ordinary player step while a race level is loaded. */
  step(dt:number,input:Input):void {
    const level=this.level,c=this.course;if(!level||!c)return;
    if(input.raceStartPressed||input.raceTrialStartPressed){this.start(input.raceTrialStartPressed?'time-trial':'race',input.raceSeed);input.raceSeed=this.runSeed;}
    if(this.phase==='grid'||this.phase==='countdown'){
      if(this.phase==='grid'&&input.jumpPressed){this.start(this.mode,input.raceSeed);input.raceSeed=this.runSeed;}
      else if(this.phase==='countdown'){const before=Math.ceil(this.countdown);this.countdown=Math.max(0,this.countdown-dt);if(this.countdown>0&&Math.ceil(this.countdown)<before)sfx.countdownBeep();if(this.countdown===0){this.phase='running';if(!this.carts)sfx.play('skateTransition',.7,1.1);}}
      if(this.carts){this.carts.stepStart(dt,input,this.phase==='countdown');level.playerPos.copy(this.human.pos);level.update(dt);}
      for(const r of this.riders.slice(0,this.count)){if(!this.carts?.isDriving(r.id))r.player.prepareStartPresentation(level,dt);this.placeMarker(r);}this.carts?.present();return;
    }
    const allFinished=this.riders.slice(0,this.count).every(r=>r.finish!==null);
    if(!allFinished)this.elapsed+=dt;
    if(!allFinished&&this.mode==='time-trial'){
      // Own the solo clock here, including falls, rope holds and recovery.
      // Player advances only ordinary trials; pickups later in this step bank
      // freeze for subsequent steps, without losing fractional expiry time.
      const frozen=Math.min(dt,this.human.ttFreeze);
      this.human.ttFreeze-=frozen;this.human.ttTime+=dt-frozen;
    }
    const cartPrevious=this.carts?this.riders.map(r=>r.player.pos.clone()):null;
    this.carts?.step(dt,input);
    for(const r of this.riders.slice(0,this.count)){
      const p=r.player;r.previousProgress=r.progress;r.shield=Math.max(0,r.shield-dt);r.star=Math.max(0,r.star-dt);r.knockGrace=Math.max(0,r.knockGrace-dt);r.itemCooldown-=dt;r.attackCooldown-=dt;r.think-=dt;r.parry=Math.max(0,r.parry-dt);r.dodge=Math.max(0,r.dodge-dt);
      if(r.finish!==null){this.finishRollout(r,dt);this.placeMarker(r);continue;}
      level.raceActorId=r.id;const device=r.id===0?input:this.drive(r.id,true);
      if(device.itemPressed&&!this.carts?.isAnimating(r.id))this.useItem(r.id,device.moveY<-.5);
      const previousPosition=cartPrevious?.[r.id]??p.pos.clone(),previousWrap=p.verticalLoopOffset;
      if(r.boost>0){r.boost=Math.max(0,r.boost-dt);if((!this.carts||!this.carts.isDriving(r.id)&&!this.carts.isAnimating(r.id))&&p.boardRolling&&p.speed<42){p.speed=Math.min(42,Math.max(0,p.speed)+dt*20);p.registerSkateBoost();}}
      p.racePresentationInterval=r.id===0?0:p.pos.distanceToSquared(this.human.pos)<1600?1/30:1/10;
      if(!this.carts?.isDriving(r.id)&&!this.carts?.isAnimating(r.id))sfx.withGain(this.soundGain(r),()=>p.step(dt,device,level),r.id?'race-rivals':'');
      previousPosition.y+=p.verticalLoopOffset-previousWrap;
      r.velocity.copy(p.pos).sub(previousPosition).divideScalar(Math.max(.001,dt));if(r.velocity.length()>80)r.velocity.setLength(80);
      if(device.spinPressed&&p.spinning)r.parry=.28;
      r.recovery=p.state==='dead'?1:0;
      if(r.recovery){this.placeMarker(r);continue;}
      const choiceCursor=this.railChoiceCursors.get(r.id)??{s:r.progress};
      if(level.railChoices)this.railChoiceCursors.set(r.id,choiceCursor);
      const caught=level.railChoices&&p.state==='grind'?level.railChoices.caught(p.pos,choiceCursor):null;
      let projected=level.railChoices?level.railChoices.update(p.pos,choiceCursor,caught?.rail,caught?.t):c.project(p.pos,r.progress,80);
      if(!level.railChoices&&(p.grounded||p.state==='grind')){
        const landed=c.project(p.pos);
        if(landed.distance<c.width(landed.s)/2+3&&Math.abs(landed.s-projected.s)>40){
          projected=landed;p.laneCursor.s=-1;p.snapRenderInterpolation();
        }
      }
      r.progress=projected.s;
      const centre=level.railChoices?level.railChoices.ahead(choiceCursor,0,this.a):c.sample(r.progress,0,this.a);
      if(!this.carts?.isDriving(r.id)&&(p.grounded||p.state==='grind')){
        // Rail races bank the existing checkpoint decks. A continuously moving
        // floor anchor would otherwise end up on the dock's grindable rim,
        // leaving no supported runway after a stopped return.
        if(this.railRetries.length){
          const retry=this.railRetries.find(cp=>cp.s>r.anchorProgress&&(this.onRetryPlatform(r,cp)||cp.s<=r.progress&&(!level.railChoices||p.pos.distanceToSquared(cp.position)<24*24&&p.pos.y>=cp.position.y-.3&&p.pos.y<cp.position.y+1.5)));
          if(retry){const support=c.supportAt(level,retry.position,this.b);if(support){r.anchor.copy(support);r.anchorProgress=retry.s;}}
        }else{
        // A gap lip needs a small supported run-up after a normal stopped return.
        const lip=this.jumps.find(j=>r.progress>j.s-12&&r.progress<j.end);
        const at=lip?lip.s-30:r.progress,support=c.support(level,at,this.b);
        if(support&&Math.abs(p.pos.y-centre.y)<8){r.anchor.copy(support);r.anchorProgress=at;}
        }
      }
      const finish=c.knots[c.knots.length-1],heading=c.tangent(c.length,this.b);
      const crossed=(p.pos.x-finish[0])*heading.x+(p.pos.z-finish[2])*heading.z>=0;
      if(r.recovery===0&&crossed&&r.progress>c.length-8&&Math.abs(projected.offset)<level.skateRace!.finishWidth/2&&Math.abs(p.pos.y-centre.y)<7){
        r.finish=this.mode==='time-trial'?p.ttTime:this.elapsed;p.ttActive=false;p.ttTime=r.finish;p.ttFreeze=0;
        // The timing plane records the result immediately; the actor keeps
        // rolling on the real run-out while the rest of the field races on.
        const heading=c.tangent(c.length).setY(0).normalize(),speed=Math.max(0,Math.min(48,p.speed));
        let distance=0;
        const runout=12-(this.rank(r.id)-1)*.85; // stagger finishers along the run-out
        for(let d=.5;d<=runout;d+=.5){
          const at=p.pos.clone().addScaledVector(heading,d);
          if(!c.supportAt(level,at,this.a,2,10))break;
          distance=d;
        }
        r.rollout={time:0,speed,duration:Math.min(1.2,2*Math.max(0,distance-1)/Math.max(1,speed)),heading};
        r.item=null;r.shield=r.star=r.boost=0;r.bubble.visible=r.starModel.visible=false;
      }
      this.placeMarker(r);
    }
    level.raceActorId=0;level.playerPos.copy(this.human.pos);level.update(dt);this.contact();if(allFinished)this.clearItems();else{this.updateItems(dt);this.updateThreats(dt);this.presentItems(dt);}this.effects.update(dt);
    for(const [box,seconds] of this.returns){if(seconds<=dt){level.reviveRaceCrate(box,this.homes.get(box)!);this.returns.delete(box);}else this.returns.set(box,seconds-dt);}
    // Only human-owned unique boxes count. NPC blast rewards never leak through
    // the single-player queue, and repeated item-box laps cannot farm the gem.
    level.consumeBlastBroken();this.human.cratesBroken=this.riders[0].boxes.size;
    const human=this.riders[0];
    if(human.finish!==null&&!this.reported){
      this.reported=true;this.phase='finished';const rank=this.rank(),won=this.mode==='race'&&rank===1,boxGem=level.skateRace?.gemReward==='win'?won:human.boxes.size===level.totalCrates&&level.totalCrates>0;
      this.human.hasCrystal=won&&level.allowsCrystal;this.human.gemEarned=boxGem;
      this.onFinish({mode:this.mode,rank,time:human.finish,won,boxes:human.boxes.size,totalBoxes:level.totalCrates,boxGem});
    }

  }
  private finishRollout(r:Rider,dt:number):void {
    if(this.carts?.isDriving(r.id)){r.rollout=null;return;}
    const p=r.player,roll=r.rollout,level=this.level!;
    if(!roll){p.updateResultsPose(dt);return;}
    roll.time+=dt;
    const speed=roll.speed*Math.max(0,1-roll.time/Math.max(.001,roll.duration));
    // Native ground/air movement and board animation finish the crossing.
    // Finished riders are excluded from race contact, item and cart targets.
    if(roll.time<roll.duration||!p.grounded&&roll.time<2){
      const next=p.pos.clone().addScaledVector(roll.heading,speed*dt+.4);
      if(this.course!.supportAt(level,next,this.a,2,10)){
        p.applyRaceImpulse(roll.heading,speed);
        level.raceActorId=r.id;
        sfx.withGain(this.soundGain(r),()=>p.step(dt,blankInput(),level),r.id?'race-rivals':'');
        p.ttTime=r.finish!;
        return;
      }
    }
    p.prepareResultsPose(level,p.pos.clone(),roll.heading,this.rank(r.id)===1);
    r.rollout=null;
  }
  private contact():void {
    for(const a of this.riders.slice(0,this.count))for(const b of this.riders.slice(a.id+1,this.count)){
      if(a.recovery||b.recovery||a.finish!==null||b.finish!==null||this.carts&&(this.carts.isDriving(a.id)||this.carts.isDriving(b.id)))continue;
      const dx=b.player.pos.x-a.player.pos.x,dz=b.player.pos.z-a.player.pos.z,d=Math.hypot(dx,dz),dy=b.player.pos.y-a.player.pos.y;
      if(d>2.1||Math.abs(dy)>3)continue;
      const attack=(att:Rider,victim:Rider)=>{
        if(att.player.skateCameraBailing)return;
        const atop=att.player.pos.y-victim.player.pos.y;
        if(d<1.1&&atop>1&&atop<2.8&&att.player.vVel<-2){if(this.hit(victim,att.player.pos))att.player.vVel=8;}
        else if(d<1.85&&Math.abs(atop)<2&&att.player.spinning)this.hit(victim,att.player.pos);
      };if(a.star>0&&b.star<=0)this.hit(b,a.player.pos);if(b.star>0&&a.star<=0)this.hit(a,b.player.pos);attack(a,b);attack(b,a);
      if(d<.85&&Math.abs(dy)<.8&&a.player.grounded&&b.player.grounded){const n=Math.max(.01,d),push=(.85-d)*.5;this.a.set(d?dx/n:1,0,d?dz/n:0);a.player.pos.addScaledVector(this.a,-push);b.player.pos.addScaledVector(this.a,push);}
    }
  }
  private nearSegment(point:THREE.Vector3,from:THREE.Vector3,to:THREE.Vector3,radius:number):boolean {
    const delta=this.b.copy(to).sub(from),length=delta.lengthSq();
    const t=length?THREE.MathUtils.clamp(this.a.copy(point).sub(from).dot(delta)/length,0,1):0;
    return this.a.copy(from).addScaledVector(delta,t).distanceToSquared(point)<=radius*radius;
  }
  private blocked(from:THREE.Vector3,to:THREE.Vector3):boolean {
    const length=from.distanceTo(to);if(length<.001)return false;
    this.ray.set(from,this.a.copy(to).sub(from).normalize());
    return this.level!.walls.some(box=>this.ray.intersectBox(box,this.wallHit)!==null&&this.wallHit.distanceTo(from)<=length);
  }
  /** Use the same rounded chassis contacts as driving, including contacts
   * resolved earlier in this fixed step. Walking racers use body contact. */
  private tntContact(a:Rider,b:Rider):boolean {
    const fleet=this.carts?.fleet,ia=this.carts?.cartForRacer[a.id]??-1,ib=this.carts?.cartForRacer[b.id]??-1;
    if(fleet&&ia>=0&&ib>=0){
      const w=fleet.physics,x=w.carts[ia],y=w.carts[ib];
      if(w.contacted(ia,ib))return true;
      if(Math.abs(x.y-y.y)>1.4*w.scale)return false;
      for(const sa of [-1,1])for(const sb of [-1,1])if(Math.hypot(
        x.x+Math.sin(x.yaw)*w.probeOffset*sa-y.x-Math.sin(y.yaw)*w.probeOffset*sb,
        x.z+Math.cos(x.yaw)*w.probeOffset*sa-y.z-Math.cos(y.yaw)*w.probeOffset*sb)<=2*w.radius+.025)return true;
      return false;
    }
    if(Math.abs(a.player.pos.y-b.player.pos.y)>1.5)return false;
    if(fleet&&(ia>=0||ib>=0)){
      const w=fleet.physics,body=w.carts[ia>=0?ia:ib],foot=ia>=0?b.player:a.player;
      return [-1,1].some(sign=>Math.hypot(body.x+Math.sin(body.yaw)*w.probeOffset*sign-foot.pos.x,body.z+Math.cos(body.yaw)*w.probeOffset*sign-foot.pos.z)<w.radius+.5);
    }
    return a.player.pos.distanceToSquared(b.player.pos)<1.2*1.2;
  }
  private mountTnt(p:Projectile,render=false):void {
    const id=p.tnt?.carrier??-1;if(id<0)return;
    const r=this.riders[id],index=this.carts?.cartForRacer[id]??-1,half=.7*p.mesh.scale.y;
    if(render&&this.carts&&index>=0){
      const model=this.carts.fleet.models[index];
      model.modules.roof.localToWorld(p.mesh.position.set(0,2.18+this.carts.fleet.kit.cabinRise+half/this.carts.fleet.physics.scale,.12));
      model.modules.roof.getWorldQuaternion(p.mesh.quaternion);
    }else{
      const roof=index>=0&&this.carts?(2.18+this.carts.fleet.kit.cabinRise)*this.carts.fleet.physics.scale:2.1;
      p.mesh.position.copy(render?r.player.renderPosition:r.player.pos).y+=roof+half;
      p.mesh.rotation.set(0,Math.atan2(r.player.raceHeading.x,r.player.raceHeading.z),0);
    }
  }
  private carryTnt(p:Projectile,r:Rider):boolean {
    if(r.star>0||r.shield>0){
      if(r.shield>0)r.shield=0;
      this.effects.burst('shield',r.player.pos);p.time=99;return false;
    }
    const relay=p.tnt!;relay.carrier=r.id;relay.remaining??=CONST.tntFuse;
    // A fresh bump is required. Remaining in the same pile-up cannot ping-pong
    // the bundle each simulation tick, and transfers never restart its fuse.
    relay.blocked=new Set(this.riders.slice(0,this.count).filter(other=>other!==r&&this.tntContact(r,other)).map(other=>other.id));
    p.velocityY=0;this.mountTnt(p);this.effects.pulse(r.player.pos,0xff7840,1.8);
    sfx.withGain(this.soundGain(r),()=>sfx.play('tntCount',.65),r.id?'race-rivals':'');return true;
  }
  private updateTnt(p:Projectile,dt:number):void {
    const relay=p.tnt!,carrier=relay.carrier>=0?this.riders[relay.carrier]:null;
    if(carrier){
      if(carrier.finish!==null||carrier.recovery){relay.carrier=-1;p.mesh.rotation.set(0,0,0);}
      else{
        this.mountTnt(p);
        if(carrier.star>0||carrier.shield>0){this.carryTnt(p,carrier);return;}
        for(const id of relay.blocked)if(!this.tntContact(carrier,this.riders[id]))relay.blocked.delete(id);
        for(const next of this.riders.slice(0,this.count))if(next!==carrier&&next.finish===null&&!next.recovery&&!relay.blocked.has(next.id)&&
          !this.projectiles.some(other=>other!==p&&other.time<90&&other.tnt?.carrier===next.id)&&this.tntContact(carrier,next)){
          this.carryTnt(p,next);break;
        }
      }
    }
    if(p.time>=90)return;
    if(relay.carrier<0){
      const half=.7*p.mesh.scale.y;p.velocityY-=24*dt;p.mesh.position.y+=p.velocityY*dt;
      const ground=this.course!.supportAt(this.level!,p.mesh.position,this.a,3,Math.max(8,-p.velocityY*dt+3));
      if(ground&&p.mesh.position.y<=ground.y+half){p.mesh.position.y=ground.y+half;p.velocityY=0;}
      if(p.time>=.55)for(const r of this.riders.slice(0,this.count)){
        if(r.finish!==null||r.recovery||this.projectiles.some(other=>other!==p&&other.time<90&&other.tnt?.carrier===r.id))continue;
        const centre=r.player.pos.clone().add(new THREE.Vector3(0,this.carts?.isDriving(r.id)?.8:.65,0)),previous=centre.clone().addScaledVector(r.velocity,-dt);
        if(this.nearSegment(p.mesh.position,previous,centre,this.carts?.isDriving(r.id)?2:1.15)){this.carryTnt(p,r);break;}
      }
    }
    if(p.time>=90)return;
    if(relay.remaining!==null){
      const before=relay.remaining,remaining=Math.max(0,before-dt);relay.remaining=remaining;
      if(Math.ceil(before)!==Math.ceil(relay.remaining)&&relay.remaining>0){const listener=this.riders[relay.carrier>=0?relay.carrier:p.owner];sfx.withGain(this.soundGain(listener),()=>sfx.play(Math.ceil(remaining)%2?'tntCount':'tntCount2',.7),listener.id?'race-rivals':'');}
      if(relay.remaining<=0){this.explodeItem(p);return;}
    }
    updateRaceExplosiveModel(p.mesh,relay.remaining??undefined,this.elapsed);
  }
  private explosiveRadius(p:Projectile):number {return this.carts?(p.type==='nitro'?8:7):p.type==='nitro'?5.5:4.5;}
  private explodeItem(p:Projectile):void {
    if(p.time>=90)return;p.time=99;
    const at=p.mesh.position,radius=this.explosiveRadius(p);
    this.effects.burst(p.type,at);this.effects.pulse(at,RACE_ITEMS[p.type].color,radius);
    puffs.burst(p.type==='nitro'?'boomNitro':'boomTnt',at.x,at.y,at.z,{});
    sfx.withGain(Math.max(0,1-at.distanceTo(this.human.pos)/55)**2,()=>sfx.play('tntBoom',.8),'race-explosives');
    const blastY=p.tnt&&p.tnt.carrier>=0?this.riders[p.tnt.carrier].player.pos.y+.7:at.y;
    for(const r of this.riders.slice(0,this.count))if((p.type==='tnt'||r.id!==p.owner)&&r.finish===null&&!r.recovery&&
      Math.hypot(r.player.pos.x-at.x,r.player.pos.z-at.z)<radius&&Math.abs(r.player.pos.y-blastY)<(this.carts?3.5:2)){
      // A last-moment ram cannot make the attached bomb harmless via hit grace.
      if(p.tnt?.carrier===r.id)r.knockGrace=0;
      this.hit(r,at,this.carts?(p.type==='nitro'?.42:.35):.24);
    }
    // Mark the source spent before chaining, so overlapping traps resolve once.
    for(const other of this.projectiles)if(other.time<90&&(other.type==='tnt'||other.type==='nitro')&&other.mesh.position.distanceTo(at)<radius)this.explodeItem(other);
  }
  private updateItems(dt:number):void {
    const c=this.course!,level=this.level!;
    for(const p of this.projectiles){
      if(p.time>=90)continue;
      p.time=p.type==='tnt'?Math.min(60,p.time+dt):p.time+dt;p.phaseTime+=dt;p.previous.copy(p.mesh.position);
      if(p.type==='tnt'){this.updateTnt(p,dt);continue;}
      if(p.type==='nitro'){
        const half=.7*p.mesh.scale.y;
        p.velocityY-=24*dt;p.mesh.position.y+=p.velocityY*dt;
        const ground=c.supportAt(level,p.mesh.position,this.a,3,Math.max(8,-p.velocityY*dt+3));
        if(ground&&p.mesh.position.y<=ground.y+half){p.mesh.position.y=ground.y+half;p.velocityY=0;}
        updateRaceExplosiveModel(p.mesh,undefined,this.elapsed);
        if(p.time>=.55){
          for(const r of this.riders.slice(0,this.count)){
            if(r.id===p.owner||r.finish!==null||r.recovery)continue;
            const centre=r.player.pos.clone().add(new THREE.Vector3(0,this.carts?.8:.65,0));
            const previous=centre.clone().addScaledVector(r.velocity,-dt);
            if(this.nearSegment(p.mesh.position,previous,centre,this.carts?2:1.15)){this.explodeItem(p);break;}
          }
        }
        continue;
      }
      if(p.type==='shock-shell'){
        p.mesh.rotation.y+=dt*2;p.mesh.position.copy(this.riders[p.owner].player.pos).y+=4;
        if(p.time>=1.6){
          for(const r of this.riders.slice(0,this.count))if(r.id!==p.owner&&r.finish===null&&!r.recovery){
            const ground=c.supportAt(level,r.player.pos,vec(),1,35)??r.player.pos.clone().add(new THREE.Vector3(0,-3,0));
            this.effects.lightning(ground);
            // A timed normal hop avoids the ground strike. Never knock a rider
            // out of a gap jump, ledge traversal or an existing knockdown.
            if(r.shield>0||r.player.grounded||r.player.state==='grind'||r.player.swimming)this.hit(r,undefined,this.carts?.3:.24);
            p.hit.add(r.id);
          }
          if(this.riders[0].finish===null){sfx.play('tntBoom',.45,.65);sfx.play('enemySentryFire',.35,1.15);}
          p.time=99;
        }
        continue;
      }
      if(p.type==='water-bomb'){
        if(p.phase==='travel'){
          p.velocityY-=24*dt;p.mesh.position.addScaledVector(p.direction,dt*38);p.mesh.position.y+=p.velocityY*dt;
          const ground=c.supportAt(level,p.mesh.position,vec(),2,15);
          if((ground&&p.velocityY<0&&p.mesh.position.y<=ground.y+.7)||this.blocked(p.previous,p.mesh.position)){
            if(ground)p.mesh.position.y=ground.y+.7;p.locked.copy(p.mesh.position);p.phase='windup';p.phaseTime=0;this.effects.pulse(p.locked,0x39c9ed,this.carts?9:4.5);
          }
        }else if(p.phaseTime>=.7){
          for(const other of this.riders.slice(0,this.count))if(other.id!==p.owner&&Math.hypot(other.player.pos.x-p.locked.x,other.player.pos.z-p.locked.z)<(this.carts?9:4.5)&&Math.abs(other.player.pos.y-(p.locked.y-.7))<(this.carts?4:1.6))this.hit(other,p.locked,this.carts?.4:.24);
          this.effects.burst('water-bomb',p.locked);sfx.withGain(this.soundGain(this.riders[p.owner]),()=>sfx.waterPlop(),p.owner?'race-rivals':'');p.time=99;
        }
        continue;
      }
      if(p.type==='tidal-wave'){
        if(level.railChoices&&p.railRoute){
          if(p.time<1){Object.assign(p.railRoute,level.railChoices.project(this.riders[p.owner].player.pos,this.railChoiceCursors.get(p.owner)));p.mesh.position.copy(this.riders[p.owner].player.pos).y+=.7;p.mesh.scale.y=Math.max(.2,p.time*1.35);continue;}
          level.railChoices.advance(p.railRoute,dt*68);p.progress=p.railRoute.s;
          level.railChoices.ahead(p.railRoute,0,p.mesh.position).y+=.7;
          level.railChoices.tangent(p.railRoute,p.direction);p.mesh.rotation.y=Math.atan2(p.direction.x,p.direction.z);p.mesh.scale.set(20,1.35,1.4);
          for(const other of this.riders.slice(0,this.count))if(other.id!==p.owner&&!p.hit.has(other.id)&&other.finish===null&&!other.recovery){
            const dx=other.player.pos.x-p.mesh.position.x,dz=other.player.pos.z-p.mesh.position.z;
            if(Math.abs(dx*p.direction.x+dz*p.direction.z)<3&&Math.abs(-dx*p.direction.z+dz*p.direction.x)<6&&Math.abs(other.player.pos.y-p.mesh.position.y+.7)<1.5){this.hit(other,p.mesh.position);p.hit.add(other.id);}
          }
          if(p.progress>=c.length)p.time=99;continue;
        }
        if(p.time<1){p.progress=this.riders[p.owner].progress;p.mesh.position.copy(this.riders[p.owner].player.pos).y+=.7;p.mesh.scale.y=Math.max(.2,p.time*1.35);continue;}p.mesh.scale.y=1.35;
        p.progress+=dt*68;c.sample(p.progress,0,p.mesh.position).y+=.7;
        const forward=c.tangent(p.progress);p.direction.copy(forward);p.mesh.rotation.y=Math.atan2(forward.x,forward.z);p.mesh.scale.x=c.width(p.progress)/.6;
        for(const other of this.riders.slice(0,this.count))if(other.id!==p.owner&&!p.hit.has(other.id)&&other.finish===null&&!other.recovery&&Math.abs(other.progress-p.progress)<3){
          const centre=c.sample(other.progress);const horizontal=Math.hypot(other.player.pos.x-centre.x,other.player.pos.z-centre.z);
          if(horizontal<c.width(p.progress)/2&&Math.abs(other.player.pos.y-centre.y)<1.5){this.hit(other,p.mesh.position,this.carts?.4:.24);p.hit.add(other.id);}
        }
        if(p.progress>=c.length)p.time=99;continue;
      }
      if(p.type==='boomerang'){
        const owner=this.riders[p.owner];
        if(p.time>1){
          if(p.phase!=='strike'){p.phase='strike';p.hit.clear();}
          p.direction.copy(owner.player.pos).add(new THREE.Vector3(0,1,0)).sub(p.mesh.position).normalize();
          if(owner.recovery||p.mesh.position.distanceTo(owner.player.pos)<2){p.time=99;continue;}
        }
        p.mesh.position.addScaledVector(p.direction,dt*40);p.mesh.rotation.y+=dt*18;
        if(this.blocked(p.previous,p.mesh.position)){p.time=99;continue;}
      }else if(p.type==='red-shell'||p.type==='blue-shell'){
        const target=this.riders[p.target],blue=p.type==='blue-shell';
        if(!target||target.finish!==null||target.recovery){p.time=99;continue;}
        const point=target.player.pos;
        if(p.phase==='travel'){
          const speed=blue?76:51;
          p.progress=Math.min(target.progress,p.progress+dt*speed);
          if(level.railChoices){
            // Flying homing items pursue the actual chosen rail in 3D; the
            // warning and committed strike phases remain exactly the same.
            this.a.copy(point);this.a.y+=blue?2.8:.7;
          }else{
          const offset=c.project(point,target.progress,25).offset;
          p.offset+=(offset-p.offset)*Math.min(1,dt*5);
          c.sample(p.progress,THREE.MathUtils.clamp(p.offset,-c.width(p.progress)*.35,c.width(p.progress)*.35),this.a);this.a.y+=blue?2.8:.7;
          }
          this.b.copy(this.a).sub(p.mesh.position);p.mesh.position.addScaledVector(this.b,Math.min(1,dt*speed/Math.max(.01,this.b.length())));
          if(p.time>=.6&&Math.abs(target.progress-p.progress)<(blue?18:12)&&p.mesh.position.distanceTo(point)<(blue?22:16)){p.phase='windup';p.phaseTime=0;}
        }else if(p.phase==='windup'){
          const lead=blue?1.1:.65;
          const aim=point.clone().addScaledVector(target.player.raceHeading,blue?0:-5);aim.y+=blue?3.5:.75;
          if(blue){aim.x+=Math.cos(p.phaseTime*9)*2;aim.z+=Math.sin(p.phaseTime*9)*2;}
          this.b.copy(aim).sub(p.mesh.position);p.mesh.position.addScaledVector(this.b,Math.min(1,dt*70/Math.max(.01,this.b.length())));
          if(p.phaseTime>=lead){
            p.phase='strike';p.phaseTime=0;p.locked.copy(point).addScaledVector(target.velocity,blue?.8:.25);p.locked.y+=.8;
            p.direction.copy(p.locked).sub(p.mesh.position).normalize();
          }
        }else if(blue){
          p.mesh.position.lerp(p.locked,Math.min(1,dt/Math.max(dt,.8-p.phaseTime+dt)));
          if(p.phaseTime>=.8){
            this.effects.burst('blue-shell',p.locked);if(this.carts)this.effects.pulse(p.locked,0x57aaff,7);
            for(const other of this.riders.slice(0,this.count))if(other.id!==p.owner&&other.dodge<=0&&other.player.pos.clone().add(new THREE.Vector3(0,.8,0)).distanceTo(p.locked)<(this.carts?7:3.2))this.hit(other,p.locked,this.carts?.48:.24);
            p.time=99;continue;
          }
        }else{
          p.mesh.position.addScaledVector(p.direction,dt*58);
          if(p.phaseTime>1.1){p.time=99;continue;}
        }
        p.mesh.rotation.y+=dt*9;
        if(!blue&&this.blocked(p.previous,p.mesh.position)){this.effects.burst('red-shell',p.mesh.position);p.time=99;continue;}
      }else if(p.type==='green-shell'){
        p.mesh.position.addScaledVector(p.direction,dt*43);
        const q=c.project(p.mesh.position,p.progress,55);p.progress=q.s;p.offset=q.offset;
        const limit=c.width(q.s)/2-.8;
        if(!level.railChoices&&Math.abs(q.offset)>limit&&q.distance<limit+5){
          const tangent=c.tangent(q.s,this.a);this.b.set(-tangent.z,0,tangent.x).normalize();
          const out=p.direction.dot(this.b)*Math.sign(q.offset);
          if(out>0){p.direction.addScaledVector(this.b,-2*p.direction.dot(this.b)).normalize();p.bounces++;}
          const y=p.mesh.position.y;c.sample(q.s,Math.sign(q.offset)*limit,p.mesh.position);p.mesh.position.y=y;
        }
        const ground=c.supportAt(level,p.mesh.position,this.b,4,12);
        if(ground){p.mesh.position.y=ground.y+.6;p.velocityY=0;}else{p.velocityY-=32*dt;p.mesh.position.y+=p.velocityY*dt;}
        if(this.blocked(p.previous,p.mesh.position)){this.effects.burst('green-shell',p.mesh.position);p.time=99;continue;}
        p.mesh.rotation.y+=dt*11;
      }else{
        const ground=c.supportAt(level,p.mesh.position,this.a,3,8);if(ground)p.mesh.position.y=ground.y+.025;
      }
      if(p.type==='red-shell'||p.type==='green-shell'||p.type==='boomerang'){
        for(const trap of this.projectiles)if(trap.time<90&&(trap.type==='tnt'||trap.type==='nitro')&&this.nearSegment(trap.mesh.position,p.previous,p.mesh.position,1.5)){
          p.time=99;this.explodeItem(trap);break;
        }
        if(p.time>=90)continue;
        for(const trap of this.projectiles)if(trap!==p&&trap.time<90&&!(this.carts&&trap.owner===p.owner&&Math.abs(trap.time-p.time)<.1)&&(trap.type==='banana'||trap.type==='green-shell'||trap.type==='boomerang'||p.type==='green-shell'&&trap.type==='red-shell')&&this.nearSegment(trap.mesh.position,p.previous,p.mesh.position,1.6)){
          p.time=trap.time=99;this.effects.burst('banana',trap.mesh.position);break;
        }
        if(p.time>=90)continue;
      }
      // Homing shots announce, then commit. They cannot cause contact damage
      // during their warning or secretly retarget after a successful dodge.
      if(p.type==='blue-shell'||p.type==='red-shell'&&p.phase!=='strike')continue;
      for(const r of this.riders.slice(0,this.count)){
        if(r.id===p.owner||p.hit.has(r.id)||r.recovery||r.finish!==null)continue;
        const centre=r.player.pos.clone();centre.y+=p.type==='banana'?.2:1;
        if(!this.nearSegment(centre,p.previous,p.mesh.position,r.parry>0?2.6:this.carts?2.1:1.5))continue;
        if(r.parry>0&&p.type!=='banana'){
          this.effects.pulse(r.player.pos,0xfff4c7,3);sfx.withGain(this.soundGain(r),()=>sfx.play('railLand',.7,1.3),r.id?'race-rivals':'');
        }else if(this.carts&&(p.type==='banana'||p.type==='green-shell')){
          this.effects.burst(p.type,p.mesh.position);this.effects.pulse(p.mesh.position,p.type==='banana'?0xffdd40:0x7bff65,4.5);
          for(const other of this.riders.slice(0,this.count))if(other.id!==p.owner&&other.player.pos.distanceTo(r.player.pos)<4.5)this.hit(other,p.mesh.position,.28);
        }else this.hit(r,p.mesh.position);
        p.hit.add(r.id);if(p.type!=='boomerang'||r.parry>0)p.time=99;break;
      }
    }
    this.projectiles=this.projectiles.filter(p=>{
      const life=p.type==='banana'||p.type==='nitro'?22:p.type==='tnt'?90:p.type==='blue-shell'||p.type==='tidal-wave'?75:p.type==='boomerang'?4:12;
      if(p.time<life&&p.mesh.position.y>level.killY&&p.bounces<7)return true;
      disposeRaceItemModel(p.mesh);return false;
    });
  }
  private approachingTime(p:Projectile,r:Rider,speed:number,limit:number):number {
    const velocity=p.direction.clone().multiplyScalar(speed).sub(r.velocity),delta=p.mesh.position.clone().sub(r.player.pos);delta.y-=.8;
    const length=velocity.lengthSq(),closest=length?-delta.dot(velocity)/length:-1;
    return closest>=0&&closest<=limit&&delta.addScaledVector(velocity,closest).length()<=3.2?closest:Infinity;
  }
  private updateThreats(dt:number):void {
    for(const r of this.riders.slice(0,this.count)){
      r.threats=[];r.targetRing.visible=r.storm.visible=false;
      if(r.finish!==null||r.recovery)continue;
      const forward=this.viewForward.lengthSq()>.1?this.viewForward:r.player.raceHeading;
      for(const p of this.projectiles){
        if(p.time>=90||p.owner===r.id&&p.type!=='tnt'||p.type==='banana')continue;
        let seconds=Infinity;
        if(p.type==='tnt'){
          if(p.tnt?.remaining===null||!p.tnt||p.mesh.position.distanceTo(r.player.pos)>this.explosiveRadius(p)+3)continue;
          seconds=p.tnt.remaining;
        }else if(p.type==='nitro'){
          seconds=this.approachingTime(p,r,0,2);if(!Number.isFinite(seconds))continue;
        }else if(p.type==='shock-shell')seconds=1.6-p.time;
        else if(p.type==='water-bomb'){
          if(p.phase!=='windup'||p.locked.distanceTo(r.player.pos)>9)continue;seconds=.7-p.phaseTime;
        }else if(p.type==='tidal-wave'){
          if(p.hit.has(r.id)||r.progress<p.progress-3)continue;
          seconds=Math.max(0,1-p.time)+(r.progress-p.progress)/Math.max(12,68-Math.abs(r.player.speed));if(seconds>4)continue;
        }
        else if(p.type==='blue-shell'||p.type==='red-shell'){
          if(p.target!==r.id)continue;
          seconds=p.phase==='strike'?(p.type==='blue-shell'?.8-p.phaseTime:this.approachingTime(p,r,58,1.1)):
            p.phase==='windup'?(p.type==='blue-shell'?1.9:.9)-p.phaseTime:
              Math.max(0,r.progress-p.progress)/Math.max(12,(p.type==='blue-shell'?76:51)-Math.abs(r.player.speed))+(p.type==='blue-shell'?1.9:.9);
          if(seconds>4)continue;
        }else{
          seconds=this.approachingTime(p,r,p.type==='boomerang'?40:43,2.5);if(!Number.isFinite(seconds))continue;
        }
        const dx=p.mesh.position.x-r.player.pos.x,dz=p.mesh.position.z-r.player.pos.z;
        r.threats.push({item:p.type,attached:p.tnt?.carrier===r.id,seconds:Math.max(0,seconds),bearing:Math.atan2(-dx*forward.z+dz*forward.x,dx*forward.x+dz*forward.z),urgent:seconds<.8});
      }
      r.threats.sort((a,b)=>a.seconds-b.seconds);r.threats.length=Math.min(2,r.threats.length);
      const threat=r.threats[0];if(!threat)continue;
      r.targetRing.visible=true;r.targetRing.material.color.set(RACE_ITEMS[threat.item].color);
      r.targetRing.position.copy(r.player.pos).y+=.12;r.targetRing.scale.setScalar(threat.urgent?1.5:2.3);
      const dive=this.projectiles.find(p=>p.type==='blue-shell'&&p.target===r.id&&p.phase==='strike'||p.type==='water-bomb'&&p.phase==='windup'&&p.locked.distanceTo(r.player.pos)<9);
      if(dive){r.targetRing.position.copy(dive.locked);r.targetRing.position.y-=.65;r.targetRing.scale.setScalar(this.carts?(dive.type==='water-bomb'?9:7):dive.type==='water-bomb'?4.5:3.2);}
      if(r.threats.some(t=>t.item==='shock-shell')){r.storm.visible=true;r.storm.position.copy(r.player.pos).y+=4;r.storm.rotation.y=this.elapsed*2;}
    }
    this.warningBeep-=dt;
    const threat=this.riders[0].threats[0];
    if(threat&&this.warningBeep<=0){sfx.play('tntCount2',.35,threat.item==='shock-shell'?.7:threat.urgent?1.6:1.2);this.warningBeep=threat.urgent?.23:.55;}
    if(!threat)this.warningBeep=0;
  }
  /** Presentation uses its own fixed cadence/sequence, never the item-deck RNG.
   * Keep distant riders cheap and bound emission even after a slow frame. */
  private presentItems(dt:number):void {
    this.itemVisualClock+=dt;if(this.itemVisualClock<1/24)return;this.itemVisualClock%=1/24;
    for(const r of this.riders){
      if(r.id>=this.count||r.finish!==null||r.recovery||r.player.pos.distanceToSquared(this.viewOrigin)>140*140)continue;
      if(r.star>0||r.boost>0)this.effects.wake(r.star>0?'star':'mushroom',r.player.pos,r.player.raceHeading,this.elapsed,r.id);
    }
    for(const p of this.projectiles){
      if(p.time>=99||p.mesh.position.distanceToSquared(this.viewOrigin)>140*140)continue;
      this.a.copy(p.mesh.position).sub(p.previous);if(this.a.lengthSq()<.0001)continue;this.a.normalize();
      this.effects.wake(p.type,p.mesh.position,this.a,this.elapsed,p.owner);
    }
  }
  private placeMarker(r:Rider,position=r.player.pos):void {r.starModel.visible=r.star>0&&r.finish===null&&!r.recovery;r.starModel.position.copy(position).add(new THREE.Vector3(Math.sin(this.elapsed*5)*1.8,2.2,Math.cos(this.elapsed*5)*1.8));r.starModel.rotation.y=this.elapsed*6;r.marker.visible=this.phase==='running'&&position.distanceTo(this.viewOrigin)>7&&r.id>0&&r.id<this.count&&!r.recovery&&r.finish===null;r.marker.position.copy(position).y+=this.carts?.isDriving(r.id)?4.1:3.4;r.bubble.position.copy(position).y+=1.2;r.bubble.rotation.set(Math.sin(this.elapsed*.9)*.14,this.elapsed*.6,Math.cos(this.elapsed*.7)*.12);r.bubble.visible=r.shield>0&&r.recovery===0&&r.id<this.count&&r.finish===null;}
  /** The shared frame loop captures the hero; race owns only its extra riders. */
  commitRenderStep():void {if(this.level)for(const r of this.riders.slice(1,this.count))r.player.commitRenderStep(this.level);}
  applyRenderInterpolation(alpha:number):void {for(const r of this.riders.slice(0,this.count)){if(r.id)r.player.applyRenderInterpolation(alpha);this.placeMarker(r,r.player.renderPosition);}this.carts?.present(alpha);for(const p of this.projectiles)if((p.tnt?.carrier??-1)>=0)this.mountTnt(p,true);}
  restoreRenderPose():void {for(const r of this.riders.slice(1,this.count))r.player.restoreRenderPose();for(const p of this.projectiles)if((p.tnt?.carrier??-1)>=0)this.mountTnt(p);}
  /** Skin meshes cannot use static bounds. Cull the actor conservatively in X/Z,
   * retaining vertical reflection coverage and all simulation/interaction work. */
  updateView(camera:THREE.Camera):void {
    if(!this.active)return;
    camera.updateMatrixWorld(true);this.effects.updateView(camera);this.carts?.updateView(camera);camera.getWorldPosition(this.viewOrigin);camera.getWorldDirection(this.viewForward).setY(0).normalize();
    const spread=1/Math.max(.01,Math.abs(camera.projectionMatrix.elements[0])),margin=10;
    const far=(camera instanceof THREE.PerspectiveCamera?camera.far:400)+margin;
    for(const r of this.riders)if(r.scene){
      const dx=r.player.renderPosition.x-this.viewOrigin.x,dz=r.player.renderPosition.z-this.viewOrigin.z;
      const depth=dx*this.viewForward.x+dz*this.viewForward.z,side=Math.abs(-dx*this.viewForward.z+dz*this.viewForward.x);
      r.scene.visible=this.root.visible&&r.id<this.count&&depth>-margin&&depth<far&&side<Math.max(0,depth)*spread+margin;
    }
  }
  setVisible(visible:boolean):void {this.root.visible=visible&&this.active;for(const r of this.riders)if(r.scene){r.scene.visible=visible&&this.active&&r.id<this.count;if(r.scene.visible&&r.scene.parent!==this.scene)this.scene.add(r.scene);else if(!r.scene.visible)r.scene.removeFromParent();}}
  hud():RaceHudState|undefined {
    if(!this.level||!this.course)return;
    const h=this.riders[0];return {railTransfers:this.grinds.length?this.jumps.length:undefined,railChoices:this.level.railChoices?.paths.length,railMap:this.level.railChoices?.mapLines,vehicle:this.level.skateRace?.vehicle,crystalReward:this.level.allowsCrystal,gemReward:this.level.skateRace?.gemReward,title:this.level.name,sections:this.sections,medalTimes:this.level.medalTimes,medal:this.mode==='time-trial'&&h.finish!==null?medalForTime(h.finish,this.level.medalTimes):null,phase:this.phase,mode:this.mode,countdown:this.countdown,runTime:this.elapsed,elapsed:h.finish??(this.mode==='time-trial'?this.human.ttTime:this.elapsed),freeze:this.mode==='time-trial'?this.human.ttFreeze:0,rank:this.rank(),item:h.item,shield:h.shield,star:h.star,
      speedKmh:this.phase==='running'&&!h.recovery?Math.hypot(h.velocity.x,h.velocity.z)*3.6:0,
      cart:this.carts?.hud(),recovering:h.recovery,threats:h.threats,boxes:h.boxes.size,totalBoxes:this.level.totalCrates,won:h.finish!==null&&this.rank()===1&&this.mode==='race',
      timeTrialUnlocked:this.canStartTimeTrial(this.levelId),
      racers:this.order().map(r=>({id:r.id,...RACE_ROSTER[r.id],x:r.player.pos.x,y:r.player.pos.y,z:r.player.pos.z,progress:r.progress/this.course!.length,finish:r.finish})),line:this.level.skateRace!.line,visible:true};
  }
}
