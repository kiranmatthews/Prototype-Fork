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

// Both games author metres, Y-up. Only Shopify's simulation-facing rail data
// uses the opposite Z sign; Rapier/world rendering coordinates already agree.
const worldPoint = (p: {x:number;y:number;z:number}) => new THREE.Vector3(p.x,p.y,-p.z);
const railKey = (points: THREE.Vector3[]) => points.map(p=>p.toArray().map(n=>n.toFixed(3)).join(',')).join(';');
// Older Shopify meshes predate the __SURFACE authoring tag. These are the
// actual transition assets, not their adjacent handrails, fences or boosters.
const legacyTransition = /^(?:PoolTransition|plaza pool|docks_pool|(?:dock|spiral|logistics|mall_roof|server_torus|toilet|server_roof)_bowl|receipt_side_ramp|wavy_ramp)(?:\.\d+)?$/i;

async function packedJson(path: string): Promise<any> {
  const response = await fetch(new URL(path,siteRoot));
  if (!response.ok) throw new Error(`BoneMan motion asset ${path}: ${response.status}`);
  let bytes = await response.arrayBuffer();
  const header = new Uint8Array(bytes);
  if (header[0] === 31 && header[1] === 139)
    bytes = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return JSON.parse(new TextDecoder().decode(bytes));
}

export async function createBoneMan(host: ShopifyHost): Promise<BoneManRuntime> {
  // Only this entry's Three singleton uses the modifier; the archived
  // Shopify renderer owns a separate loader and remains untouched.
  THREE.DefaultLoadingManager.setURLModifier(url=>releaseImageUrl(new URL(url,siteRoot).href));
  const [jak,skate,ink] = await Promise.all([
    packedJson('motion-study/jak/motion.json.gz'),
    packedJson('motion-study/skate/gameplay.json.gz'),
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
  private accumulator = 0;
  private levelId = '';
  private colliders = new Map<number,{collider:any;mesh:THREE.Mesh;moving:boolean}>();
  private lastPosition = new THREE.Vector3();
  private direction = new THREE.Vector3();
  private sourceRailVersion = '';
  private convertedRails: {source:any;rail:Rail}[] = [];
  private spawn = new THREE.Vector3();
  private steps = 0;
  private previousGrounded = true;

  constructor(private host: ShopifyHost, assets: GameplayAnimationAssets) {
    this.renderProxy=new ShopifyRenderProxy(host,this.sourceVisual);
    this.visual=this.renderProxy.root;
    this.level = this.makeLevel();
    this.player = new Player(this.scene);
    this.player.setCharacterHeadStyle('skull');
    this.player.setCharacterRenderBatching(false);
    this.player.animationRig.root.userData.vertexColourCharacter=true;
    this.player.endlessDeaths = true;
    const binding = RigBinding.fromSculptRuntime(this.player.animationRig.root,{strict:false});
    const document = gameplayAnimationDocument(createPlayerStarterAnimationSuite(binding.definition),binding.definition,assets.jak);
    this.animation = createCharacterAnimationRuntime(this.player,document);
    this.presentation = new GameplayAnimationPresentation(this.player,this.scene,assets);
    this.host.scene().add(this.visual);
    this.collectVisuals();
    this.visual.visible = false;
  }

  private makeLevel(): Level {
    return new Level(this.scene,{id:'shopify-skate',name:'Shopify Skate',data:{
      v:1,name:'Shopify Skate',spawn:[0,0,0],killY:-60,skatepark:true,alwaysSkate:false,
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
    this.levelId=this.host.level();
    this.level.dispose();
    this.colliders.clear();this.convertedRails=[];
    this.level=this.makeLevel();
    this.level.setRunModesEnabled(false);
    this.level.killY=-60;
    const copingSources=this.host.copings();
    const copings=copingSources.map(source=>source.waypoints.map(worldPoint) as THREE.Vector3[]);
    const copingKeys=new Set(copings.map(railKey));
    const seen=new Set<string>();
    for (const source of [...copingSources,...this.host.rails()]) {
      const points=source.waypoints.map(worldPoint) as THREE.Vector3[];
      const key=railKey(points);
      if (points.length<2 || seen.has(key)) continue;
      seen.add(key);
      const rail=new Rail(points,false,source.isLoop);
      rail.coping=copingKeys.has(key);
      rail.object.name=source.name|| (rail.coping?'Shopify coping':'Shopify rail');
      this.convertedRails.push({source,rail});
    }
    const mask=sim.world.groups;
    sim.world.world.forEachCollider((collider:any)=>{
      if (collider.parent()?.handle===sim.rb.handle || collider.isSensor()) return;
      const groups=collider.collisionGroups();
      if (!((groups>>>16)&(mask&65535)) || !((mask>>>16)&(groups&65535))) return;
      const shape=collider.shape;
      let geometry:THREE.BufferGeometry;
      if (shape.vertices?.length && shape.indices?.length) {
        geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(shape.vertices.slice(),3));
        geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(shape.indices),1));
        geometry.computeVertexNormals();
      } else if (shape.halfExtents) {
        const h=shape.halfExtents; geometry=new THREE.BoxGeometry(h.x*2,h.y*2,h.z*2);
      } else if (shape.radius && shape.halfHeight) {
        geometry=new THREE.CylinderGeometry(shape.radius,shape.radius,shape.halfHeight*2,24);
      } else if (shape.radius) geometry=new THREE.SphereGeometry(shape.radius,16,12);
      else return;
      const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
      const meta=collider.userData??{};
      mesh.name=meta.boneManName||`Shopify collider ${collider.handle}`;
      mesh.position.copy(collider.translation());mesh.quaternion.copy(collider.rotation());
      mesh.updateMatrixWorld(true);
      const bounds=new THREE.Box3().setFromObject(mesh);
      const nearCopings=copings.filter(path=>path.some(p=>bounds.distanceToPoint(p)<4));
      const vert=meta.boneManRamp || meta.boneManVert || legacyTransition.test(mesh.name);
      mesh.userData={authoredGround:true,solidSides:true,smoothCollision:true,
        vert:Boolean(vert),authoredVertMesh:Boolean(vert),copingHang:Boolean(vert&&nearCopings.length),hangLock:Boolean(vert&&nearCopings.length),
        vertCopings:nearCopings,authoredLipStalls:Boolean(vert&&nearCopings.length),edgeGrinding:false};
      computeBoundsTree.call(geometry);
      mesh.raycast=acceleratedRaycast;
      const moving=Boolean(collider.parent()&&!collider.parent().isFixed());
      mesh.userData.solidDynamic=moving;
      this.colliders.set(collider.handle,{collider,mesh,moving});
    });
    this.level.addCollisionSurfaces([...this.colliders.values()].map(value=>value.mesh),this.convertedRails.map(value=>value.rail));
    this.sourceRailVersion=this.host.rails().length+':'+this.host.copings().length;
  }

  enable(placement?: {x:number;y:number;z:number}): void {
    if (this.levelId!==this.host.level() || !this.colliders.size) this.loadMap();
    const sim=skateWindow.sim,foot=sim.ctrl.FootPosition;
    if(placement)this.spawn.set(placement.x,placement.y-this.host.bodyOffset,placement.z);
    else this.spawn.set(foot.x,foot.y,-foot.z);
    // Switching while airborne must not turn that air position into an
    // unrecoverable respawn point. Keep Shopify's current checkpoint.
    const checkpoint=sim.marker?.foot?worldPoint(sim.marker.foot):this.spawn;
    this.level.spawnPos.copy(checkpoint);this.level.currentSpawn.copy(checkpoint);
    this.player.enterLevel('shopify-skate');this.player.respawn(this.level,true);
    this.player.pos.copy(this.spawn);
    const forward=sim.ctrl.Forward;
    // The bridge is the only consumer of these controller internals. The
    // movement equations, tricks, rigs and animations remain source-owned.
    const p=this.player as any;
    p.prevPos.copy(this.spawn);
    p.axisF.set(forward.x,0,-forward.z).normalize();
    p.axisL.set(p.axisF.z,0,-p.axisF.x);
    p.speed=0; // Native respawn starts on foot; hold Jump + direction to mount.
    p.group.position.copy(p.pos);
    this.lastPosition.copy(p.pos);
    this.accumulator=0;this.active=true;this.visual.visible=true;
    this.animation.restart();
    skateWindow.rider.root.visible=false;
  }

  disable(): void {
    this.active=false;this.visual.visible=false;
    skateWindow.rider.root.visible=true;
    const p=this.player as any;
    const sim=skateWindow.sim,checkpoint=sim.marker;
    sim.teleported({x:p.pos.x,y:p.pos.y+this.host.bodyOffset,z:p.pos.z,
      yawDeg:THREE.MathUtils.radToDeg(Math.atan2(-p.axisF.x,-p.axisF.z))});
    if(checkpoint)sim.marker=checkpoint;
  }

  teleport(placement?: {x:number;y:number;z:number}): void {
    if (!this.active) return;
    this.enable(placement);
  }

  step(input:Input): void {
    if (!this.active || !this.host.playing()) return;
    if (this.levelId!==this.host.level() || this.sourceRailVersion!==this.host.rails().length+':'+this.host.copings().length) {
      this.loadMap();this.enable();
    }
    this.host.stepRails(this.host.fixedStep);
    for (const {collider,mesh,moving} of this.colliders.values()) if (moving&&collider.isValid()) {
      mesh.position.copy(collider.translation());mesh.quaternion.copy(collider.rotation());mesh.updateMatrixWorld(true);
    }
    for (const {source,rail} of this.convertedRails) if (source.step) {
      for(let i=0;i<source.waypoints.length;i++)rail.points[i].copy(worldPoint(source.waypoints[i]));
      rail.rebake();
    }
    this.accumulator+=this.host.fixedStep;
    while(this.accumulator+1e-8>=CONST.fixedStep) {
      const camera=this.host.camera();
      if(camera){camera.getWorldDirection(this.direction);this.direction.y=0;this.player.camDir.copy(this.direction.normalize());}
      this.player.step(CONST.fixedStep,input,this.level);
      this.level.update(CONST.fixedStep);
      this.player.commitRenderStep(this.level);
      input.consumeEdges();this.accumulator-=CONST.fixedStep;this.steps++;
    }
    this.syncSource();
  }

  private syncSource(): void {
    const sim=skateWindow.sim,p=this.player as any,ctrl=sim.ctrl;
    const velocity=this.direction.copy(p.pos).sub(this.lastPosition).divideScalar(this.host.fixedStep);
    this.lastPosition.copy(p.pos);
    const V=ctrl.body.position.constructor,Q=ctrl.body.rotation.constructor;
    const yaw=Math.atan2(-p.axisF.x,-p.axisF.z),half=yaw*.5;
    ctrl.heading=new V(p.axisF.x,0,-p.axisF.z);
    ctrl.body.position=new V(p.pos.x,p.pos.y+ctrl.CapsuleHeight*.5,-p.pos.z);
    ctrl.body.rotation=new Q(0,-Math.sin(half),0,Math.cos(half));
    ctrl.body.linearVelocity=new V(velocity.x,velocity.y,-velocity.z);
    ctrl.surfaceNormal=new V(p.rideNormal.x,p.rideNormal.y,-p.rideNormal.z);
    ctrl.movementState=p.state==='grind'?'Grinding':p.grounded?'Riding':'Airborne';
    ctrl.spawnPending=false;ctrl.standingOff=false;ctrl.standOffAtSpawn=false;
    ctrl.crouchHeld=p.charging;
    ctrl.airTime=p.grounded?0:ctrl.airTime+this.host.fixedStep;
    ctrl.vertAir=p.vertAir;ctrl.copingHanging=p.lipStallT>0;
    ctrl.ridingLine=p.state==='grind'?this.convertedRails.find(value=>value.rail===p.grindRail)?.source??null:null;
    if(this.previousGrounded&&!p.grounded&&p.vVel>0)ctrl.popCount++;
    if(!this.previousGrounded&&p.grounded)ctrl.landingCount++;
    this.previousGrounded=p.grounded;
    sim.holdBody=false;sim.teleportPending=false;sim.awaitWorldStep=false;
    sim.rb.setNextKinematicTranslation({x:p.pos.x,y:p.pos.y+this.host.bodyOffset,z:p.pos.z});
    sim.rb.setNextKinematicRotation({x:0,y:Math.sin(half),z:0,w:Math.cos(half)});
    sim.stepCount++;
  }

  frame(): void {
    if(!this.active)return;
    this.player.applyRenderInterpolation(Math.max(0,Math.min(1,this.accumulator/CONST.fixedStep)));
    try{
      this.collectVisuals();
      const camera=this.host.camera();
      if(camera)this.presentation.prepareRender(camera);
      const wind=Math.min(1,Math.abs(this.player.speed)/16);
      this.renderProxy.sync(wind*.5);
    }finally{this.player.restoreRenderPose();}
    skateWindow.rider.root.visible=false;
  }

  get diagnostics() {
    const p=this.player as any;
    return {active:this.active,level:this.levelId,steps:this.steps,position:p.pos.toArray(),state:p.state,
      speed:p.speed,grounded:p.grounded,skating:p.boardRolling,vertAir:p.vertAir,pipeHang:Boolean(p.pipeHang),
      grinding:p.state==='grind',lip:p.lipStallT>0?p.lipStyle:null,charging:p.charging,
      colliders:this.colliders.size,rails:this.level.rails.length,
      vertMeshes:this.level.groundMeshes.filter(m=>m.userData.vert).length,
      windMeshes:this.renderProxy.windMeshes,vertexColourMeshes:this.renderProxy.vertexColourMeshes,
      pendingColourMeshes:this.renderProxy.pendingColourMeshes,animation:this.animation.diagnostics,
      motion:this.presentation.skate.diagnostics};
  }
}
