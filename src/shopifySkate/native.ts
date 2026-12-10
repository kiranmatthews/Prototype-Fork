import * as THREE from 'three';
import {computeBoundsTree, acceleratedRaycast} from 'three-mesh-bvh';
import {Player} from '../player';
import {Level} from '../level';
import {Rail} from '../rails';
import {CONST} from '../tuning';
import {RigBinding, createPlayerStarterAnimationSuite} from '../animation';
import {createCharacterAnimationRuntime} from '../characterAnimationRuntime';
import {GameplayAnimationPresentation, gameplayAnimationDocument, type GameplayAnimationAssets} from '../gameplayAnimationScheme';
import {type Input} from '../input';
import {type ShopifyHost, skateWindow, siteRoot} from './host';
import {releaseImageUrl} from '../releaseImageUrls';
import {ShopifyRenderProxy} from './renderProxy';
import {boardNormalSamplers} from '../meshContactNormal';
export {installTrickControls} from './trickControls';
import {ParkCamera, boneManArmFraming} from './camera';
import {ParkSurfaceIndex} from '../parkSurfaceIndex';
import {mapPark} from './parkGeometry';
import {boundParkRaycast,parkColliderGeometry,parkColliderMesh,sortParkFaces,type ParkCollider} from './parkColliders';
import {MeshCopings} from '../meshCopings';
import {DEFAULT_SKATE_STANCE} from '../skateMount';
import {ParkRiderPose} from './riderPose';
import {loadMotionData, type MotionData} from './motionData';
import {PARK_SCALE, RIDER_SCALE} from './riderScale';
import {followParkSound} from './ownSound';
import {ParkTakes, isParkReplay, replayFileName, type ParkEntry, type ParkReplayFile} from './replay';
import {WalkFrame} from './walkFrame';
import {claimBoardPlant} from './boardPlant';
import {installParkImpacts} from './parkImpacts';
import {SpineTransfers} from './spineTransfer';
import {AirProjector} from './airProjection';
import {GrindSlideBack} from './grindSlideBack';
import {standRailsFree, RailHops} from './railBars';
import {AirTurn} from './airTurn';
import {AirAttitude} from './airAttitude';
import {BoxClambers} from './boxClamber';
import {WallRollBack} from './wallRollBack';
import {BoardSparks} from './boardSparks';

// Both games author metres, Y-up. Only Shopify's simulation-facing rail data
// uses the opposite Z sign; Rapier/world rendering coordinates already agree.
const worldPoint = (p: {x:number;y:number;z:number}) => new THREE.Vector3(p.x,p.y,-p.z);
// The same point in rider space, where BoneMan and all he touches are kept.
const riderPoint = (p: {x:number;y:number;z:number}) => worldPoint(p).multiplyScalar(PARK_SCALE);
interface ImportedCollider {collider:any;mesh:THREE.Mesh;moving:boolean;parts:THREE.Mesh[]}
const railKey = (points: THREE.Vector3[]) => points.map(p=>p.toArray().map(n=>n.toFixed(3)).join(',')).join(';');
/** Saved state while L2 brakes BoneMan's board on the ground without dismounting or grabbing. */
interface BoardBrakeState {
  mode: 'rolling' | 'stopped';
  prevBlocked: boolean;
  prevOBreak: boolean;
  prevMoveY: number;
}
/** L2 brakes BoneMan smoothly to a stop ON the board without triggering Circle's
 * air grab or Circle's 0.35 s at-rest dismount. Circle (`○`) retains brake-and-dismount. */
function boardBrake(player: unknown, input: Input): BoardBrakeState | null {
  const p = player as any;
  if (!input.inventoryHeld || input.grabHeld || input.jumpPressed || input.jumpReleased) return null;
  if (!p.freeSkate || !p.grounded || p.state !== 'ride' || p.isBailing || p.dropInPerch) return null;
  if (Math.abs(p.speed) <= .15) {
    // Already at rest on the board: keep him mounted in Shopify's foot-down Stand Idle
    // instead of feeding `grabHeld` into `stepParkBoardStanding`'s 0.35 s dismount.
    const prevMoveY = input.moveY;
    input.moveY = 0;
    p.speed = 0;
    p.brakeT = 0;
    return {mode: 'stopped', prevBlocked: !!p.grabBlockedUntilRelease, prevOBreak: !!p.oBrakeHold, prevMoveY};
  }
  const prevBlocked = !!p.grabBlockedUntilRelease;
  const prevOBreak = !!p.oBrakeHold;
  input.grabHeld = true;
  p.grabBlockedUntilRelease = true;
  return {mode: 'rolling', prevBlocked, prevOBreak, prevMoveY: input.moveY};
}
/** Restore input and grab-guard state after the L2 brake step. */
function releaseBoardBrake(player: unknown, input: Input, state: BoardBrakeState): void {
  const p = player as any;
  if (state.mode === 'stopped') {
    input.moveY = state.prevMoveY;
    return;
  }
  input.grabHeld = false;
  p.grabBlockedUntilRelease = state.prevBlocked;
  if (!state.prevOBreak) p.oBrakeHold = false;
}
// Older Shopify meshes predate the __SURFACE authoring tag. These are the
// actual transition assets, not their adjacent handrails, fences or boosters.
const legacyTransition = /^(?:PoolTransition|plaza pool|docks_pool|(?:dock|spiral|logistics|mall_roof|server_torus|toilet|server_roof)_bowl|receipt_side_ramp|wavy_ramp)(?:\.\d+)?$/i;

/** Hand an imported park to the level. Each kind of face goes to the engine
 * system that owns that contact: ground and upright walls to the collision
 * surfaces, leaning walls to the side sweep, undersides and the leaning faces
 * of broken-up shapes to the scenery sweep.
 * Chest rays and copings still see every triangle. Returns the meshes the
 * level does not own, for the caller to dispose of. */
export function adoptPark(level: Level, colliders: Iterable<ParkCollider>, rails: Rail[], copings: THREE.Vector3[][]): THREE.Mesh[] {
  const list=[...colliders];
  const {walls,scenery}=sortParkFaces(list);
  const surfaces=list.flatMap(collider=>collider.parts),solids=[...walls,...scenery];
  for(const mesh of [...surfaces,...solids]){
    computeBoundsTree.call(mesh.geometry);
    mesh.raycast=acceleratedRaycast;
  }
  level.addCollisionSurfaces(surfaces,rails);
  for(const wall of walls)level.meshSideCollisions.add(wall,()=>true);
  for(const mesh of scenery)level.carlisleScenery.addMesh(mesh);
  const faces=[...surfaces,...solids];
  level.parkSurfaces=new ParkSurfaceIndex(faces);
  level.meshCopings=new MeshCopings(copings,faces);
  // Last, over whatever raycast the level has given each mesh.
  for(const mesh of faces)boundParkRaycast(mesh);
  return solids;
}

/** Enlarge a park from its own metres into rider space: each collider part
 * about the world's origin, and each coping line with it. Parts cut from one
 * collider share their vertices. */
export function enlargePark(colliders: Iterable<ParkCollider>, lines: Iterable<THREE.Vector3[]>): void {
  const enlarged=new Set<object>();
  for(const {parts} of colliders)for(const mesh of parts){
    const vertices=mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    if(!enlarged.has(vertices)){
      enlarged.add(vertices);
      const array=vertices.array as Float32Array;
      for(let i=0;i<array.length;i++)array[i]*=PARK_SCALE;
      vertices.needsUpdate=true;
    }
    mesh.geometry.boundingBox=null;mesh.geometry.boundingSphere=null;
    mesh.position.multiplyScalar(PARK_SCALE);mesh.updateMatrixWorld(true);
  }
  for(const line of lines)for(const point of line)
    if(!enlarged.has(point)){enlarged.add(point);point.multiplyScalar(PARK_SCALE);}
}

/** Give a measured transition the engine's vert ownership, with the rims a
 * board can leave it by, hang from and stall on. */
export function ownTransition(mesh: THREE.Mesh, rims: THREE.Vector3[][]): void {
  Object.assign(mesh.userData,{vert:true,authoredVertMesh:true,pipeTransition:true,
    copingHang:!!rims.length,hangLock:!!rims.length,vertCopings:rims,authoredLipStalls:!!rims.length});
}

export async function createBoneMan(host: ShopifyHost, motion: Promise<MotionData> = loadMotionData()): Promise<BoneManRuntime> {
  // Only this entry's Three singleton uses the modifier; the archived
  // Shopify renderer owns a separate loader and remains untouched.
  THREE.DefaultLoadingManager.setURLModifier(url=>releaseImageUrl(new URL(url,siteRoot).href));
  const [{jak,skate},ink] = await Promise.all([
    motion,
    new THREE.TextureLoader().loadAsync(new URL('../skateReferenceLab/assets/board-scribble.png',import.meta.url).href),
  ]);
  return new BoneManRuntime(host,{jak,skate,ink});
}

export class BoneManRuntime {
  readonly scene = new THREE.Scene();
  readonly player: Player;
  readonly visual: any;
  private sourceVisual = new THREE.Group();
  private renderProxy: ShopifyRenderProxy;
  readonly animation: ReturnType<typeof createCharacterAnimationRuntime>;
  readonly presentation: GameplayAnimationPresentation;
  level: Level;
  active = false;
  // Both the fixed callback and the render callback can reach the next native
  // tick. Count ticks from the same origin so each one executes exactly once.
  private hostTicks = 0;
  private nativeTicks = 0;
  private renderAlpha = 0;
  private readonly previousHeading = new THREE.Quaternion();
  private readonly currentHeading = new THREE.Quaternion();
  private readonly stepOrigin = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();
  private clothWind = 0;
  /** How hard he last came down on a surface, in the park's metres a second. */
  /** How hard he came down at his last touchdown, measured every native tick... */
  private touchImpact = 0;
  /** ...and at the last landing on the board Shopify's controller hears, once a step. */
  private landingImpact = 0;
  /** His own sounds are silenced, as the park's are. */
  private ownSoundQuiet = false;
  private readonly groundPose:ParkRiderPose;
  private activeRope: any = null;
  private readonly ropePoint = new THREE.Vector3();
  private readonly ropeVelocity = new THREE.Vector3();
  private readonly walkHeading = new THREE.Vector3(0,0,-1);
  readonly parkCamera=new ParkCamera();
  /** Where Shopify's chase arm stands while he plays (`boneManArmFraming`). */
  readonly armFraming=boneManArmFraming();
  readonly walkFrame=new WalkFrame();
  /** Shopify's spines, crossed by himself from a square launch or BoneMan's way (`SpineTransfers`). */
  readonly spine: SpineTransfers;
  /** Grinds that run out of speed up a rail slide back down it (`GrindSlideBack`). */
  readonly slideBack: GrindSlideBack;
  /** A climb that runs out of speed rolls back down the wall (`WallRollBack`). */
  readonly rollBack: WallRollBack;
  /** Shopify's freestanding rails gone over hand to them, its handrails too (`RailHops`). */
  readonly railHops: RailHops;
  /** Shopify's half turn through a vert air, so he comes down facing down the wall (`AirTurn`). */
  readonly airTurn: AirTurn;
  /** Shopify's line-up through a board air, flush with the landing (`AirAttitude`). */
  readonly airAttitude: AirAttitude;
  /** On foot, up blocks, boxes and platforms too low to catch and too high to step (`BoxClambers`). */
  readonly clamber: BoxClambers;
  /** His board, for Shopify's grind sparks, wire arcs and board trail (`BoardSparks`). */
  readonly boardSparks: BoardSparks;
  private readonly lens=new THREE.PerspectiveCamera();
  readonly cameraSubject=new THREE.Vector3();
  readonly cameraBody = new THREE.Vector3();
  readonly cameraRotation = new THREE.Quaternion();
  private levelId = '';
  private colliders = new Map<number,ImportedCollider>();
  /** Walls and undersides the level sweeps without owning their meshes. */
  private solids: THREE.Mesh[] = [];
  private sourceRailVersion = '';
  private convertedRails: {source:any;rail:Rail}[] = [];
  /** Shopify rails that stand free, bars he goes over on foot, for the browser checks. */
  freeRails=0;
  private spawn = new THREE.Vector3();
  private steps = 0;
  private previousGrounded = true;
  private played=false;
  /** BoneMan's input take since he last entered this map, or the take playing. */
  readonly takes=new ParkTakes(PARK_SCALE);
  /** Playback reached its end inside a tick; he is placed after the tick loop. */
  private replayEnded=false;
  /** The take stopped playing: it reached its end, or a live entry ended it. */
  onReplayEnded?: (reason:'done'|'stopped')=>void;
  private readonly claimedFruit=new Map<string,Set<number>>();
  private rememberFruit():void{
    this.player.bankFlyingFruit();
    const picked=new Set<number>();
    this.level.pickups.forEach((v,i)=>{if(!v.alive)picked.add(i);});
    if(this.levelId)this.claimedFruit.set(this.levelId,picked);
  }

  constructor(private host: ShopifyHost, assets: GameplayAnimationAssets) {
    this.renderProxy=new ShopifyRenderProxy(host,this.sourceVisual,RIDER_SCALE);
    this.visual=this.renderProxy.root;
    this.level = this.makeLevel();
    this.player = new Player(this.scene);
    this.player.onRespawn = () => this.resetMotionSample();
    // The park's BoneMan wears the skull. The main game's own choice of head
    // shares this page's storage; wearing it here must not overwrite it.
    this.player.setCharacterHeadStyle('skull', false);
    this.player.setCharacterRenderBatching(false);
    this.player.animationRig.root.userData.vertexColourCharacter=true;
    this.player.endlessDeaths = false;
    installParkImpacts(this.player);
    const projector = new AirProjector();
    const sea = (x: number, z: number) => {
      const y = this.host.sea?.(x * RIDER_SCALE, -z * RIDER_SCALE);
      return typeof y === 'number' && Number.isFinite(y) ? y * PARK_SCALE : null;
    };
    this.spine = new SpineTransfers(this.player, projector); this.spine.install();
    this.slideBack = new GrindSlideBack(this.player);
    this.rollBack = new WallRollBack(this.player);
    this.railHops = new RailHops(this.player);
    this.airTurn = new AirTurn(this.player, this.spine, () => this.level, projector);
    this.spine.onFly = () => this.airTurn.flyBegan();
    this.airAttitude = new AirAttitude(this.player, () => this.level, projector, {
      crossingActive: () => this.spine.crossingActive,
      yawOwned: () => this.airTurn.active,
      sea,
    }); this.airAttitude.install();
    this.airTurn.upOwned = () => this.airAttitude.levelling;
    this.airTurn.landingIn = () => this.airAttitude.landsWithin;
    // (after the spine tilt and air attitude hooks: the turn's runs last before the engine's facing)
    this.airTurn.install();
    this.clamber = new BoxClambers(this.player);
    const binding = RigBinding.fromSculptRuntime(this.player.animationRig.root,{strict:false});
    const document = gameplayAnimationDocument(createPlayerStarterAnimationSuite(binding.definition),binding.definition,assets.jak);
    this.animation = createCharacterAnimationRuntime(this.player,document);
    this.presentation = new GameplayAnimationPresentation(this.player,this.scene,assets);
    this.groundPose=new ParkRiderPose(this.player,this.presentation.skate.retarget.board,skateWindow.rider);
    const board=this.presentation.skate.retarget.board;
    this.boardSparks=new BoardSparks(this.player,board,()=>this.renderProxy.drawn(board));
    this.player.shopifyBoardWallPlant = true;
    this.player.hostRideRules = true;
    this.presentation.skate.groundPose=(dt,riding,phase)=>this.groundPose.update(dt,riding,phase);
    this.presentation.skate.groundCarve=()=>this.groundPose.carveLean;
    this.presentation.skate.wallPlantPose=dt=>this.groundPose.updateWallPlant(dt);
    this.presentation.skate.holdRidePose=()=>this.groundPose.ownsRidePose;
    this.presentation.skate.groundPoseOwnsPush=()=>this.groundPose.ownsPush;
    this.presentation.skate.standDismount={
      canBegin:()=>this.groundPose.canStandDismount(),
      begin:()=>this.groundPose.beginStandDismount(),
      cancel:()=>this.groundPose.cancelStandDismount(),
      step:dt=>this.groundPose.stepStandDismount(dt),
    };
    this.host.scene().add(this.visual);
    this.collectVisuals();
    this.visual.visible = false;
  }

  private makeLevel(): Level {
    return new Level(this.scene,{id:'shopify-skate',name:'Shopify Skate',data:{
      v:1,name:'Shopify Skate',spawn:[0,0,0],killY:-60*PARK_SCALE,skatepark:true,alwaysSkate:false,
      // Shopify's parks have no fall bail: he lands on his feet or his wheels from any drop.
      hugeDropBail:false,
      components:[{t:'gate',p:[0,-10000,0]}],
    }});
  }

  private collectVisuals(): void {
    for (const object of [...this.scene.children])
      if (object !== this.level.pickRoot) this.sourceVisual.add(object);
    // Abandon Ship/board bails leave persistent native boards in the level.
    // They are visuals; the imported collision meshes remain hidden.
    this.sourceVisual.add(this.level.discardedBoards.root);
  }

  private loadMap(): void {
    const sim=skateWindow.sim;
    if(this.levelId){
      this.rememberFruit();
      for(const fruit of this.level.pickups)this.level.pickRoot.add(fruit.mesh);
      this.level.pickRoot.add(this.level.discardedBoards.root);
    }
    this.levelId=this.host.level();
    this.level.dispose();
    for(const mesh of this.solids)mesh.geometry.dispose();
    this.solids=[];this.colliders.clear();this.convertedRails=[];
    this.level=this.makeLevel();
    this.level.setRunModesEnabled(false);
    this.level.killY=-60*PARK_SCALE;
    const copingSources=this.host.copings();
    const copings=copingSources.map(source=>{
      const line=source.waypoints.map(worldPoint) as THREE.Vector3[];
      if(source.isLoop && line.length>2 && line[0].distanceToSquared(line[line.length-1])>1e-8) line.push(line[0].clone());
      return line;
    });
    const seen=new Set<string>();
    for (const source of [...copingSources,...this.host.rails()]) {
      const points=source.waypoints.map(riderPoint) as THREE.Vector3[];
      const key=railKey(points);
      if (points.length<2 || seen.has(key)) continue;
      seen.add(key);
      const rail=new Rail(points,false,source.isLoop);
      rail.coping=copingSources.includes(source);
      rail.object.name=source.name|| (rail.coping?'Shopify coping':'Shopify rail');
      this.convertedRails.push({source,rail});
    }
    const mask=sim.world.groups;
    const sampleWheels = this.host.createWheelSampler();
    sim.world.world.forEachCollider((collider:any)=>{
      if (collider.parent()?.handle===sim.rb.handle || collider.isSensor()) return;
      const groups=collider.collisionGroups();
      if (!((groups>>>16)&(mask&65535)) || !((mask>>>16)&(groups&65535))) return;
      const meta=collider.userData??{};
      const geometry=parkColliderGeometry(collider.shape,meta.boneManMirrored===true);
      if(!geometry)return;
      const moving=Boolean(collider.parent()&&!collider.parent().isFixed());
      const mesh=parkColliderMesh(geometry,meta.boneManName||`Shopify collider ${collider.handle}`,moving);
      mesh.position.copy(collider.translation());mesh.quaternion.copy(collider.rotation());
      mesh.updateMatrixWorld(true);
      this.colliders.set(collider.handle,{collider,mesh,moving,parts:[mesh]});
    });
    // Shopify authors a bowl, its deck and sometimes its back wall inside the
    // same named object. Only the measured transition gets vert ownership.
    const groups=new Map<string,THREE.Mesh[]>();
    const entries=new Map<THREE.Mesh,ImportedCollider>();
    for(const entry of this.colliders.values()){
      const {mesh}=entry;
      entries.set(mesh,entry);
      const key=entry.moving ? mesh.uuid : mesh.name;
      let group=groups.get(key);if(!group)groups.set(key,group=[]);group.push(mesh);
    }
    const fixedPaths=copings.filter((_,i)=>!copingSources[i].step);
    const pathBounds=copings.map(line=>new THREE.Box3().setFromPoints(line));
    const generated=new Set<THREE.Vector3[]>();
    const measured=[...groups.values()].map(meshes=>({meshes,
      hinted:meshes.some(m=>entries.get(m)!.collider.userData?.boneManRamp || legacyTransition.test(m.name))}));
    for(const {mesh,source,paths} of mapPark(measured)){
      const owner=entries.get(source)!;
      if(owner.mesh!==mesh)owner.parts.push(mesh);
      const bounds=new THREE.Box3().setFromObject(mesh).expandByScalar(2);
      const nearby=copings.filter((_,i)=>bounds.intersectsBox(pathBounds[i]));
      const lines=owner.moving?nearby:[...nearby,...paths];
      if(!owner.moving)for(const path of paths)generated.add(path);
      ownTransition(mesh,lines);
    }
    // Everything above measured the park in its own metres.
    enlargePark(this.colliders.values(),[...copings,...generated]);
    this.solids=adoptPark(this.level,this.colliders.values(),this.convertedRails.map(value=>value.rail),[...fixedPaths,...generated]);
    // Shopify's freestanding rails are bars he goes over on foot (`standRailsFree`).
    const freeRails=standRailsFree(this.level,this.convertedRails.filter(value=>!value.source.step).map(value=>value.rail),this.player);
    this.freeRails=freeRails.length;this.railHops.load(freeRails);
    const parkPoint=new THREE.Vector3();
    // Shopify's wheel rays read its own colliders, at the park's scale.
    for(const {collider,parts} of this.colliders.values())for(const mesh of parts)
      boardNormalSamplers.set(mesh,(point,face,heading)=>
        sampleWheels(parkPoint.copy(point).multiplyScalar(RIDER_SCALE),face,heading,collider.handle));
    // A short native fruit line at the actual park entrance makes the local
    // inventory usable on both maps. Keep its feet on the spawn's own storey.
    const marker=sim.marker;
    if(marker?.foot){
      const start=riderPoint(marker.foot),forward=worldPoint(marker.forward).setY(0).normalize();
      const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0),up=new THREE.Vector3(0,1,0);
      let trail:THREE.Vector3[]=[];
      // Some entrances face the edge of a roof. Try the walkable arcs to
      // either side, preferring the marker's heading when both fit.
      for(const turn of [0,30,-30,60,-60,90,-90,135,-135,180]){
        const direction=forward.clone().applyAxisAngle(up,THREE.MathUtils.degToRad(turn));
        const line:THREE.Vector3[]=[];let y=start.y;
        for(let step=1;step<=10;step++){
          const point=start.clone().addScaledVector(direction,1.25*step);
          const nearby=this.level.parkSurfaces!.nearby(point.x,point.z);
          ray.set(point.clone().addScaledVector(direction,-1.25).setY(y+.75),direction);ray.far=1.25;
          if(ray.intersectObjects(nearby,false).length)break;
          ray.set(point.setY(y+1),down);ray.far=step===1?4:1.7;
          const ground=ray.intersectObjects(nearby,false).find(h=>h.face&&h.face.normal.clone().transformDirection(h.object.matrixWorld).y>.67);
          if(!ground)break;
          y=ground.point.y;
          if(step%2===0)line.push(ground.point);
        }
        if(line.length>trail.length)trail=line;
        if(trail.length===5)break;
      }
      for(const point of trail)this.level.pickup(point.x,point.y+.95,point.z);
      for(const fruit of this.level.pickups)this.sourceVisual.add(fruit.mesh);
    }
    this.sourceRailVersion=this.host.rails().length+':'+this.host.copings().length;
    this.spine.load(copingSources,this.level,(x,z)=>{
      const sea=this.host.sea?.(x*RIDER_SCALE,-z*RIDER_SCALE);
      return sea===null||sea===undefined?null:sea*PARK_SCALE;
    });
  }

  /** Put him in the park where Shopify's rider is, or at a placement, and
   * begin a fresh take there. Ends any take that is playing. */
  enable(placement?: {x:number;y:number;z:number}): void {
    this.stopReplay();
    const entry=this.entryFrom(placement);
    this.enter(entry);
    this.takes.start(this.levelId,entry,this.movingParts());
  }

  /** Where Shopify would place him: everything `enter` needs, read from the park. */
  private entryFrom(placement?: {x:number;y:number;z:number}): ParkEntry {
    if (this.levelId!==this.host.level() || !this.colliders.size) this.loadMap();
    const sim=skateWindow.sim,foot=sim.ctrl.FootPosition,spawn=new THREE.Vector3();
    if(placement)spawn.set(placement.x,placement.y-this.host.bodyOffset,placement.z);
    else spawn.set(foot.x,foot.y,-foot.z);
    spawn.multiplyScalar(PARK_SCALE);
    // Switching while airborne must not turn that air position into an
    // unrecoverable respawn point. Keep Shopify's current checkpoint.
    const checkpoint=sim.marker?.foot?riderPoint(sim.marker.foot):spawn;
    if(this.played)this.player.bankFlyingFruit();
    // Shopify queues a checkpoint's heading for its next controller step.
    // BoneMan owns that step, so read the new marker on explicit teleports.
    const forward=placement && sim.marker ? sim.marker.forward : sim.ctrl.Forward;
    const heading=worldPoint(forward).setY(0).normalize();
    return {position:spawn.toArray(),heading:[heading.x,heading.z],checkpoint:checkpoint.toArray(),played:this.played,
      points:this.player.points,deaths:this.player.totalDeaths,claimed:[...this.claimedFruit.get(this.levelId)??[]]};
  }

  /** Where he stands now, as an entry: playback hands control back here. */
  private entryHere(): ParkEntry {
    const p=this.player as any,heading=new THREE.Vector3(p.axisF.x,0,p.axisF.z);
    if(heading.lengthSq()<1e-6)heading.copy(this.player.skateCameraHeading).setY(0);
    if(heading.lengthSq()<1e-6)heading.set(0,0,-1);
    heading.normalize();
    if(this.played)this.player.bankFlyingFruit();
    this.rememberFruit();
    return {position:p.pos.toArray(),heading:[heading.x,heading.z],checkpoint:this.level.currentSpawn.toArray(),played:this.played,
      points:this.player.points,deaths:this.player.totalDeaths,claimed:[...this.claimedFruit.get(this.levelId)??[]]};
  }

  /** Place him from an entry: a live one, or one a take recorded. */
  private enter(entry: ParkEntry): void {
    if (this.levelId!==this.host.level() || !this.colliders.size) this.loadMap();
    if(this.played)this.player.bankFlyingFruit();
    this.spawn.fromArray(entry.position);
    this.level.spawnPos.fromArray(entry.checkpoint);this.level.currentSpawn.fromArray(entry.checkpoint);
    const heading=new THREE.Vector3(entry.heading[0],0,entry.heading[1]);
    this.player.enterLevel('shopify-skate');
    this.player.respawn(this.level,true,entry.played,{position:this.spawn,heading});
    if(entry.played){this.player.points=entry.points;this.player.totalDeaths=entry.deaths;}
    const claimed=new Set(entry.claimed);
    this.claimedFruit.set(this.levelId,claimed);
    for(const i of claimed){
      const fruit=this.level.pickups[i];if(fruit){fruit.alive=false;fruit.mesh.visible=false;}
    }
    this.played=true;
    // (whatever of the last run these carry over is let go, so a take starts from the same state)
    this.spine.restart();this.airTurn.restart();this.airAttitude.restart();this.clamber.restart();
    // The bridge is the only consumer of these controller internals. The
    // movement equations, tricks, rigs and animations remain source-owned.
    const p=this.player as any;
    p.axisF.copy(heading);
    p.axisL.set(p.axisF.z,0,-p.axisF.x);
    p.speed=0; // Native respawn starts on foot; hold Jump + direction to mount.
    p.group.position.copy(p.pos);
    this.hostTicks = this.nativeTicks = 0;
    this.renderAlpha = 0;
    this.resetMotionSample();
    this.player.resetRenderInterpolation();
    this.active=true;this.visual.visible=true;
    this.animation.restart();
    skateWindow.rider.root.visible=false;
  }

  disable(): void {
    this.stopReplay();
    this.rememberFruit();this.parkCamera.reset();
    this.active=false;this.visual.visible=false;
    skateWindow.rider.root.visible=true;
    const p=this.player as any;
    const sim=skateWindow.sim,checkpoint=sim.marker;
    sim.teleported({x:p.pos.x*RIDER_SCALE,y:p.pos.y*RIDER_SCALE+this.host.bodyOffset,z:p.pos.z*RIDER_SCALE,
      yawDeg:THREE.MathUtils.radToDeg(Math.atan2(-p.axisF.x,-p.axisF.z))});
    if(checkpoint)sim.marker=checkpoint;
  }

  teleport(placement?: {x:number;y:number;z:number}): void {
    // A take that is playing places him itself, at the frame it recorded.
    if (!this.active || this.takes.replaying) return;
    this.rememberFruit();
    const entry=this.entryFrom(placement);
    this.enter(entry);
    this.takes.place(entry);
  }

  /** Moving colliders and stepping rails: they run on Shopify's clock. */
  private movingParts(): number {
    let count=0;
    for(const {moving} of this.colliders.values())if(moving)count++;
    for(const {source} of this.convertedRails)if(source.step)count++;
    return count;
  }

  /** The take since he last entered this map, ready to save; null before he has played. */
  exportTake(): ParkReplayFile | null {
    return this.takes.export();
  }

  /** The take as a file to save, named as the main game names its takes. */
  takeFile(): {name:string;text:string;frames:number} | null {
    const take=this.takes.export();
    return take&&take.frames?{name:replayFileName(take),text:JSON.stringify(take),frames:take.frames}:null;
  }

  /** Check a parsed replay file, then play it. Throws a message for the player. */
  playFile(data: unknown): void {
    if (!isParkReplay(data)) throw new Error('That replay file is damaged or from another version');
    this.play(data);
  }

  /** Play a validated take of this map back from its start. The live take ends. */
  play(file: ParkReplayFile): void {
    if (!this.active) throw new Error('BoneMan is not in the park');
    if (file.shopify.map!==this.host.level()) throw new Error(`This replay was recorded on ${file.shopify.map}`);
    this.replayEnded=false;
    // The recorded tuning applies before he is placed, as it did live.
    this.takes.begin(file);
    this.enter(file.shopify.entry);
  }

  /** End playback early. With `handBack` he carries on from where it left
   * him, in a fresh take; otherwise the caller places him itself. */
  stopReplay(handBack=false): void {
    if (!this.takes.replaying) return;
    this.takes.stop();this.replayEnded=false;
    if(handBack)this.handBack();
    this.onReplayEnded?.('stopped');
  }

  /** The take ran out inside a tick. */
  private finishReplay(): void {
    this.replayEnded=false;
    this.handBack();
    this.onReplayEnded?.('done');
  }

  /** Give the player control where playback left him, in a fresh take. */
  private handBack(): void {
    const entry=this.entryHere();
    this.enter(entry);
    this.takes.start(this.levelId,entry,this.movingParts());
  }

  /** The board is under him, as he is drawn: riding it or grinding on it. */
  get boarding(): boolean {
    const p=this.player as any;
    return p.state==='grind' || p.freeSkate===true;
  }

  /** Tail-scrape braking is actively dragging on the pavement (for Shopify's brake SFX). */
  get brakeScraping(): boolean {
    return this.boarding && this.groundPose.brakeScraping;
  }

  step(input:Input): void {
    if (!this.active || !this.host.playing()) return;
    if (this.levelId!==this.host.level() || this.sourceRailVersion!==this.host.rails().length+':'+this.host.copings().length) {
      this.loadMap();this.enable();
    }
    this.host.stepRails(this.host.fixedStep);
    for (const {collider,parts,moving} of this.colliders.values()) if (moving&&collider.isValid()) for(const mesh of parts) {
      mesh.position.copy(collider.translation()).multiplyScalar(PARK_SCALE);mesh.quaternion.copy(collider.rotation());mesh.updateMatrixWorld(true);
    }
    for (const {source,rail} of this.convertedRails) if (source.step) {
      if(source.isRope && source.u===source.uPrev)continue;
      for(let i=0;i<source.waypoints.length;i++){
        const point=rail.points[i];
        if(source.isRope)source.pointAt(i/(rail.points.length-1),point,source.u);
        else point.copy(source.waypoints[i]);
        point.z=-point.z;point.multiplyScalar(PARK_SCALE);
      }
      rail.rebake();
    }
    this.hostTicks++;
    this.advancePlayer(this.hostTicks, input);
    if(this.replayEnded)this.finishReplay();
    this.syncSource();
  }

  /** A rider-space point or velocity as Shopify's simulation reads it. */
  private parkVector(target:THREE.Vector3,source:THREE.Vector3):THREE.Vector3 {
    return target.set(source.x,source.y,-source.z).multiplyScalar(RIDER_SCALE);
  }

  private captureHeading(): void {
    const heading = this.player.skateCameraHeading;
    if (heading.x * heading.x + heading.z * heading.z < 1e-8) return;
    const halfYaw = Math.atan2(-heading.x, -heading.z) * .5;
    this.currentHeading.set(0, Math.sin(halfYaw), 0, Math.cos(halfYaw));
  }

  private resetMotionSample(): void {
    this.stepOrigin.copy(this.player.pos);
    this.velocity.set(0, 0, 0);
    this.clothWind=0;
    this.activeRope=null;
    this.groundPose.reset();
    this.captureHeading();
    this.previousHeading.copy(this.currentHeading);
    this.previousGrounded = this.player.grounded;
    this.parkCamera.reset();this.walkFrame.reset();
    this.player.camDir.set(0,0,-1).applyQuaternion(this.currentHeading);
    // The stock chase arm seeds its first shot from speed when moving, or
    // facing when still. Give it the new body's zero velocity before the snap.
    this.syncSource(false);
    skateWindow.sim.cam.snap();
  }

  /** The frames this tick's stick is read in. The camera's is the screen's
   * (on the board, the camera's damped travel frame), for every reading of
   * the stick against the view: ledges, lips, transfers. A walker's own
   * travel is read in the walker's frame. The engine holds his pressed stick
   * in a frame its latch took at the press, and Shopify's arm swings behind
   * him under it: held left, he ran straight up the screen. Its latch is
   * handed the walker's frame instead. A rider thrown off the board, and a
   * fallen one, keep the engine's own.
   * The screen is `camDir`, the camera's heading as a take stores it. `seen`:
   * the camera has drawn him since he was last placed (a take records it). */
  private readStick(input: Input, seen: boolean): void {
    if(!seen)return;
    const p=this.player as any,screen=this.player.camDir;
    const walking=!p.freeSkate && !p.boardAbandonActive && !p.isBailing &&
      (p.state==='ride' || p.state==='air' || p.state==='swim');
    if(!walking){this.walkFrame.reset();return;}
    const turning=(p.grounded && !p.tightropeWalking) || p.state==='swim' || p.airSpinGliding;
    const frame=this.walkFrame.step(input.moveX,input.moveY,screen,turning,CONST.fixedStep);
    // A latch that takes its frame now holds it for the rest of this tick.
    p.viewInput.reset();p.viewInput.sample(input.moveX,input.moveY,frame);
  }

  /** Advance to the elapsed Shopify time, including its sub-frame fraction.
   * The returned fraction interpolates the last two complete 60 Hz poses. */
  private advancePlayer(hostTimeInTicks: number, input: Input): number {
    const nativeTime = hostTimeInTicks * this.host.fixedStep / CONST.fixedStep;
    const due = Math.floor(nativeTime + 1e-8);
    while (this.nativeTicks < due) {
      // The screen the stick is read against, once the camera has drawn him.
      let seen=this.parkCamera.ready;
      if(seen)this.player.camDir.copy(this.parkCamera.heading);
      if(this.takes.replaying){
        // A placement resets the tick count, as a live one does between ticks.
        let placed=false;
        for(let entry=this.takes.placementDue();entry;entry=this.takes.placementDue()){this.enter(entry);placed=true;}
        if(placed)return 0;
        if(!this.takes.feed(input,this.player.camDir)){this.replayEnded=true;return 0;}
        seen=this.takes.cameraSeen;
      }else this.takes.record(input,this.player.camDir,seen);
      this.readStick(input,seen);
      this.previousHeading.copy(this.currentHeading);
      this.stepOrigin.copy(this.player.pos);
      this.parkVector(this.ropeVelocity,this.velocity);
      if(input.restartPressed)this.claimedFruit.delete(this.levelId);
      // The last tick's travel is his fall, if he is in the air.
      const falling=!this.player.grounded;
      this.spine.beforeStep(input);
      claimBoardPlant(this.player,this.level,input);
      this.slideBack.beforeStep();
      this.rollBack.beforeStep(input);
      this.railHops.beforeStep();
      const l2Brake=boardBrake(this.player,input);
      this.airTurn.beforeStep(input);
      this.clamber.beforeStep(input,this.level,this.walkFrame.forward);
      this.player.step(CONST.fixedStep,input,this.level);
      this.airTurn.afterStep();
      this.clamber.afterStep(input,this.walkFrame.forward);
      if(l2Brake)releaseBoardBrake(this.player,input,l2Brake);
      this.railHops.afterStep();
      this.rollBack.afterStep();
      this.slideBack.afterStep();
      if(falling&&this.player.grounded)
        this.touchImpact=Math.max(0,-this.velocity.dot((this.player as any).rideNormal))*RIDER_SCALE;
      this.level.update(CONST.fixedStep);
      this.player.commitRenderStep(this.level);
      // Respawns reset the origin. Measure one native tick of real travel,
      // even when two ticks fit in the same Rapier callback.
      this.velocity.subVectors(this.player.pos, this.stepOrigin).divideScalar(CONST.fixedStep);
      const p=this.player as any;
      const rope=p.state==='grind'?this.convertedRails.find(v=>v.rail===p.grindRail && v.source.isRope)?.source??null:null;
      if(rope!==this.activeRope){
        if(this.activeRope && !p.grounded){
          this.activeRope.popKick(this.parkVector(this.ropeVelocity,this.velocity),this.parkVector(this.ropePoint,this.stepOrigin));
        }
        if(rope){
          this.parkVector(this.ropePoint,p.pos);
          const beside=((this.stepOrigin.x-p.pos.x)*rope.across.x-(this.stepOrigin.z-p.pos.z)*rope.across.z)*RIDER_SCALE;
          rope.catchKick(this.ropeVelocity,rope.across,beside,this.ropePoint);
        }
        this.activeRope=rope??null;
      }
      const speed=Math.hypot(this.velocity.x,this.velocity.z);
      const switchStance=p.boardRolling && p.stance!==DEFAULT_SKATE_STANCE;
      this.clothWind=THREE.MathUtils.damp(this.clothWind,(switchStance?-1:1)*speed/16,4,CONST.fixedStep);
      this.captureHeading();
      this.takes.after(this.player.pos);
      input.consumeEdges();
      this.nativeTicks++;
      this.steps++;
    }
    return THREE.MathUtils.clamp(nativeTime - this.nativeTicks, 0, 1);
  }

  private syncSource(advanced = true): void {
    const sim=skateWindow.sim,p=this.player as any,ctrl=sim.ctrl;
    const velocity = this.velocity;
    const V=ctrl.body.position.constructor,Q=ctrl.body.rotation.constructor;
    const walkX=p.walkVelocity?.x??0,walkZ=p.walkVelocity?.z??0;
    const walkLen=!p.freeSkate && !p.isBailing ? Math.hypot(walkX,walkZ) : 0;
    const heading=p.freeSkate ? p.axisF
      : walkLen > .5 ? this.walkHeading.set(walkX/walkLen,0,walkZ/walkLen)
      : this.player.skateCameraHeading;
    const yaw=Math.atan2(-heading.x,-heading.z),half=yaw*.5;
    ctrl.heading=new V(heading.x,0,-heading.z);
    // The quaternion is already the camera's travel bearing, including fakie.
    ctrl.rollingDirection=1;
    const x=p.pos.x*RIDER_SCALE,y=p.pos.y*RIDER_SCALE,z=p.pos.z*RIDER_SCALE;
    ctrl.body.position=new V(x,y+ctrl.CapsuleHeight*.5,-z);
    ctrl.body.rotation=new Q(0,-Math.sin(half),0,Math.cos(half));
    ctrl.body.linearVelocity=new V(velocity.x*RIDER_SCALE,velocity.y*RIDER_SCALE,-velocity.z*RIDER_SCALE);
    ctrl.surfaceNormal=new V(p.rideNormal.x,p.rideNormal.y,-p.rideNormal.z);
    // (climbing a box or tightrope-walking a rail is not an air: Shopify's camera would hold its aim at the floor he left)
    const riding=p.grounded||this.clamber.active||p.tightropeWalking;
    ctrl.movementState=p.state==='grind'?'Grinding':riding?'Riding':'Airborne';
    ctrl.spawnPending=false;ctrl.standingOff=this.player.parkBoardStanding;ctrl.standOffAtSpawn=false;
    ctrl.crouchHeld=p.charging;
    ctrl.airTime=riding || !advanced ? 0 : ctrl.airTime+this.host.fixedStep;
    ctrl.vertAir=p.vertAir;ctrl.copingHanging=p.lipStallT>0;
    ctrl.ridingLine=p.state==='grind'?this.convertedRails.find(value=>value.rail===p.grindRail)?.source??null:null;
    // Shopify sounds the board's pop and its landing from these counts. A
    // jump on foot is neither.
    const boarding=this.boarding;
    if(this.previousGrounded&&!p.grounded&&p.vVel>0&&boarding)ctrl.popCount++;
    // A touchdown inside one step from a single tick off the ground (a seam)
    // is neither heard nor counted.
    if(!this.previousGrounded&&p.grounded&&boarding){ctrl.landingCount++;this.landingImpact=this.touchImpact;ctrl.lastLandingImpact=this.landingImpact;}
    this.previousGrounded=p.grounded;
    sim.holdBody=false;sim.teleportPending=false;sim.awaitWorldStep=false;
    const position={x,y:y+this.host.bodyOffset,z};
    const rotation={x:0,y:Math.sin(half),z:0,w:Math.cos(half)};
    if (!advanced) {
      sim.rb.setTranslation(position,true);
      sim.rb.setRotation(rotation,true);
    }
    sim.rb.setNextKinematicTranslation(position);
    sim.rb.setNextKinematicRotation(rotation);
    if (advanced) sim.stepCount++;
  }

  frame(input: Input, hostAlpha: number): void {
    if(!this.active)return;
    if (this.host.playing()) {
      this.renderAlpha = this.advancePlayer(this.hostTicks + hostAlpha, input);
      if(this.replayEnded)this.finishReplay();
    }
    this.player.applyRenderInterpolation(this.renderAlpha);
    this.spine.present(this.renderAlpha);
    this.armFraming.clear=this.railHops.clear;
    try{
      // Shopify's camera expects the centre of an upright kinematic body.
      // Feed it the exact foot pose and heading this frame's character uses.
      // The subject stays in rider space for BoneMan's own wall camera.
      this.cameraSubject.copy(this.player.renderPosition);
      this.cameraBody.copy(this.cameraSubject).multiplyScalar(RIDER_SCALE);
      this.cameraBody.y += this.host.bodyOffset;
      this.cameraRotation.slerpQuaternions(this.previousHeading, this.currentHeading, this.renderAlpha);
      this.collectVisuals();
      const camera=this.host.camera();
      if(camera){const lens=this.riderLens(camera);this.player.cam=lens;this.presentation.prepareRender(lens);}
      // His footsteps come from the shoes as they are drawn this frame.
      this.ownSoundQuiet=followParkSound();
      if(!this.ownSoundQuiet&&this.host.playing())this.player.updateFootstepAudio();
      this.renderProxy.sync(this.clothWind);
    }finally{this.player.restoreRenderPose();}
    skateWindow.rider.root.visible=false;
  }

  /** Shopify's camera as it stands in rider space: the same view of the
   * enlarged park, for whatever BoneMan aims or projects through the lens. */
  private riderLens(camera:any):THREE.PerspectiveCamera {
    const lens=this.lens,world=lens.matrixWorld.fromArray(camera.matrixWorld.elements),e=world.elements;
    e[12]*=PARK_SCALE;e[13]*=PARK_SCALE;e[14]*=PARK_SCALE;
    world.decompose(lens.position,lens.quaternion,lens.scale);
    lens.matrix.copy(world);lens.matrixWorldInverse.copy(world).invert();
    lens.projectionMatrix.fromArray(camera.projectionMatrix.elements);
    lens.projectionMatrixInverse.fromArray(camera.projectionMatrixInverse.elements);
    lens.fov=camera.fov;lens.aspect=camera.aspect;lens.zoom=camera.zoom;
    lens.near=camera.near*PARK_SCALE;lens.far=camera.far*PARK_SCALE;
    return lens;
  }

  /** Positions and speeds here are the park's, as a player of it sees them. */
  get diagnostics() {
    const p=this.player as any;
    return {active:this.active,level:this.levelId,steps:this.steps,position:p.pos.clone().multiplyScalar(RIDER_SCALE).toArray(),state:p.state,
      speed:p.speed*RIDER_SCALE,riderScale:RIDER_SCALE,grounded:p.grounded,skating:p.boardRolling,vertAir:p.vertAir,pipeHang:Boolean(p.pipeHang),
      grinding:p.state==='grind',railUnder:Boolean(p.railUnder),lip:p.lipStallT>0?p.lipStyle:null,charging:p.charging,
      tightrope:Boolean(p.tightropeWalking),tightropeState:p.tightropeState,tightropeWreck:Boolean(p.tightropeWreckActive),
      railBailType:p.railBailType,spinGliding:Boolean(p.airSpinGliding),bailing:Boolean(p.isBailing),
      boarding:this.boarding,landingImpact:this.landingImpact,ownSoundQuiet:this.ownSoundQuiet,
      colliders:this.colliders.size,rails:this.level.rails.length,
      vertMeshes:this.level.groundMeshes.filter(m=>m.userData.vert).length,
      windMeshes:this.renderProxy.windMeshes,vertexColourMeshes:this.renderProxy.vertexColourMeshes,
      pendingColourMeshes:this.renderProxy.pendingColourMeshes,animation:this.animation.diagnostics,
      replay:{playing:this.takes.replaying,frame:this.takes.replaying?this.takes.frame:this.takes.frames,frames:this.takes.frames,
        divergence:this.takes.divergence,maxDistance:this.takes.maxDistance},
      motion:this.presentation.skate.diagnostics};
  }
}
