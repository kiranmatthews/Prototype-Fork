import * as THREE from 'three';
import {burners,screenBlend} from './fire-lab/procedural-fire';
import {flameVertex,flameFragment,updatePhases,updateFolds} from './fire-lab/flame-shader';
import {Plume} from './fire-lab/plume';

// The Fire Lab's torch flame for a level with dozens of torches. A plume costs
// about 36 µs a frame to simulate, whoever looks at it, so a few are simulated
// and every torch draws one of them, turned its own way. The gas, its colours
// and its two depths are the lab's own. Only the blend differs (below).

/** What a torch is to its flame. */
export interface TorchBurner {
  /** Post, bowl and all, directly under the level root. A deck may carry it. */
  readonly group:THREE.Object3D;
  /** Height of the bowl's rim over the group's origin. */
  readonly rim:number;
  readonly scale:number;
  /** 0 (out) to 1 (lit). */
  readonly burn:number;
  /** The lab's cyan spirit flame instead of the golden one. (`Level.torch` offers it, no level asks for it at present.) */
  readonly cool?:boolean;
}
interface Slot {
  burner:TorchBurner;plume:number;batch:Batch;
  turn:[cos:number,sin:number];
  /** Where the burner stood at the last view, and the smoothed speed of its deck. */
  at:THREE.Vector3;drift:THREE.Vector3;
  /** Its length and how far into the picture it stands, while it is in there. */
  length:number;depth:number;
}
interface Batch {
  mesh:THREE.Mesh<THREE.InstancedBufferGeometry,THREE.ShaderMaterial>;
  data:THREE.InstancedInterleavedBuffer;plume:number;cool:boolean;count:number;
  phases:Float32Array;folds:Float32Array;
}

/** Plumes in the pool: enough that two torches on one plume stand well over ten metres apart, turned two different ways. */
export const TORCH_PLUMES=5;
/** Lab burner scale for a torch of scale 1: its foot fills the 0.3 m bowl and the tips lick about 1.1 m over it. */
export const TORCH_FIT=.4;
const STRIDE=13; // three rows of a burner's placement, then its burn
const ORDER=7; // after the horizon mist, which would cover the flames where a scene is drawn in one go (in play they have a pass of their own)
const LIGHT_REACH=22; // a torch this near the player may be lighting him from behind the camera
const point=new THREE.Vector3(),sphere=new THREE.Sphere(),frustum=new THREE.Frustum(),projection=new THREE.Matrix4();

export class TorchFire {
  readonly group=new THREE.Group();
  /** The draws that belong after the heat refraction: every torch lists them all. */
  readonly sprites:THREE.Object3D[]=[];
  private readonly plumes:Plume[]=[];
  private readonly slots:Slot[]=[];
  private readonly plumeOf=new Map<TorchBurner,number>();
  private readonly shown:Slot[]=[];
  private readonly batches:Batch[]=[];
  private readonly live:boolean[]=[];
  private readonly box=new THREE.BoxGeometry(1,1,1);
  private last=NaN;
  private seen=0;

  constructor(){
    this.group.name='Torch fire';
    // An effect: it casts no shadow and nothing can stand on it or pick it.
    this.group.userData.noShadow=true;
  }

  /** Once, when every torch is placed. */
  build(root:THREE.Object3D,burning:readonly TorchBurner[]){
    const size=Math.min(TORCH_PLUMES,burning.length);
    for(let k=0;k<size;k++){this.plumes.push(new Plume(13*(k+1),'torch'));this.live.push(false);}
    const uses=Array.from({length:size},()=>[] as TorchBurner[]);
    const choices=burning.map(burner=>{
      // Take the plume whose nearest torch so far stands farthest off.
      let plume=0,best=-1;
      for(let k=0;k<size;k++){
        const near=Math.min(Infinity,...uses[k].map(b=>b.group.position.distanceToSquared(burner.group.position)));
        if(near>best){best=near;plume=k;}
      }
      uses[plume].push(burner);this.plumeOf.set(burner,plume);
      return plume;
    });
    burning.forEach((burner,i)=>{
      const plume=choices[i],cool=!!burner.cool,yaw=i*2.39996;
      const batch=this.batches.find(b=>b.plume===plume&&b.cool===cool)
        ??this.batch(plume,cool,uses[plume].filter(b=>!!b.cool===cool).length);
      this.slots.push({burner,plume,batch,turn:[Math.cos(yaw),Math.sin(yaw)],at:burner.group.position.clone(),drift:new THREE.Vector3(),length:0,depth:0});
    });
    root.add(this.group);
  }

  private batch(plume:number,cool:boolean,capacity:number):Batch {
    const look=burners[cool?'wisp':'torch'],{packed,bounds,lower,upper}=this.plumes[plume];
    const data=new THREE.InstancedInterleavedBuffer(new Float32Array(capacity*STRIDE),STRIDE,2);
    data.setUsage(THREE.DynamicDrawUsage);
    const geometry=new THREE.InstancedBufferGeometry();
    geometry.setIndex(this.box.index);geometry.setAttribute('position',this.box.getAttribute('position'));
    ['rowX','rowY','rowZ'].forEach((name,i)=>geometry.setAttribute(name,new THREE.InterleavedBufferAttribute(data,4,4*i)));
    geometry.setAttribute('burn',new THREE.InterleavedBufferAttribute(data,1,12));
    geometry.instanceCount=0;
    const phases=new Float32Array(12),folds=new Float32Array(15);
    const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
      // (The lab's screen blend adds what lies behind the gas to it, which is right before a wall by firelight and turns the flame pink before
      // a phase rock's bright blue ghost. Here it covers as far as it is there.)
      ...screenBlend,blendDst:THREE.OneMinusSrcAlphaFactor,name:'Torch fire',defines:{SHARED:1},side:THREE.BackSide,fog:true,
      vertexShader:flameVertex,fragmentShader:flameFragment,
      uniforms:{
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        inks:{value:look.spectrum.map(rgb=>new THREE.Color(rgb))},grade:{value:new THREE.Vector2(...look.grade??[1,1])},
        phases:{value:phases},folds:{value:folds},packets:{value:packed},bounds:{value:bounds},lower:{value:lower},upper:{value:upper},
      },
    }));
    mesh.name='Torch fire';mesh.frustumCulled=false;mesh.renderOrder=ORDER;mesh.raycast=()=>{};
    mesh.userData.visualOnly=true;
    this.group.add(mesh);this.sprites.push(mesh);
    const batch={mesh,data,plume,cool,count:0,phases,folds};
    this.batches.push(batch);
    return batch;
  }

  /** Once per drawn frame, on the level clock, with the shot settled. */
  view(time:number,camera:THREE.Camera,player:THREE.Vector3){
    const dt=time-this.last,running=dt>0&&dt<.25;
    this.last=time;this.shown.length=0;this.live.fill(false);
    for(const batch of this.batches)batch.count=0;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const slot of this.slots){
      const {burner,at,drift}=slot,position=burner.group.position;
      if(running)drift.lerp(point.copy(position).sub(at).divideScalar(dt),1-Math.exp(-dt/.22));
      else if(dt!==0)drift.set(0,0,0); // the first frame, a stall or a clock set back
      at.copy(position);
      if(burner.burn<=.02||!burner.group.visible)continue;
      if(position.distanceToSquared(player)<LIGHT_REACH**2)this.live[slot.plume]=true;
      const length=burners.torch.height*TORCH_FIT*burner.scale;
      sphere.center.copy(position).y+=burner.rim+.42*length;sphere.radius=.9*length;
      if(!frustum.intersectsSphere(sphere))continue;
      this.live[slot.plume]=true;slot.length=length;
      slot.depth=-point.copy(position).applyMatrix4(camera.matrixWorldInverse).z;
      this.shown.push(slot);
    }
    // From the far ones to the near ones, and the plumes in the order of their nearest: gas writes no depth, and a far torch must not burn inside a near one.
    this.seen=this.shown.sort((a,b)=>b.depth-a.depth).length;
    this.shown.forEach((slot,i)=>{this.place(slot,time,slot.length);slot.batch.mesh.renderOrder=ORDER+i/1024;});
    for(let k=0;k<this.plumes.length;k++)if(this.live[k])this.plumes[k].update(time);
    for(const {mesh,data,plume,count,phases,folds} of this.batches){
      mesh.visible=count>0;mesh.geometry.instanceCount=2*count;
      if(!count)continue;
      updatePhases(phases,time+1.27*(plume+1),false);updateFolds(folds,time+1.27*(plume+1));
      data.clearUpdateRanges();data.addUpdateRange(0,count*STRIDE);data.needsUpdate=true;
    }
  }

  private place({burner,batch,turn:[cos,sin],drift}:Slot,time:number,length:number){
    const {x,y,z}=burner.group.position,{burn,scale,rim}=burner,a=batch.data.array as Float32Array,o=STRIDE*batch.count++;
    // A deck runs away from its gas: the flame trails behind it, ducks as a
    // lift rises and stretches as it sinks. The wick itself never moves.
    const stretch=1-.2*Math.tanh(drift.y/2.4);
    // Turning the fuel down shortens the flame first and dims it last.
    const tall=length*stretch*(.3+.7*burn);
    const wide=length*(batch.cool?.85:1)*(.55+.45*burn)/Math.sqrt(stretch);
    const speed=Math.hypot(drift.x,drift.z),trail=speed>1e-4?-.8*Math.tanh(speed/3)/speed:0;
    // One slow night breeze crosses the whole course.
    const gust=.05*(Math.sin(.83*time+.11*x+.07*z)+.55*Math.sin(2.1*time+.19*x-.13*z));
    a[o]=cos*wide;   a[o+1]=(drift.x*trail+gust)*tall;     a[o+2]=sin*wide; a[o+3]=x;
    a[o+4]=0;        a[o+5]=tall;                          a[o+6]=0;        a[o+7]=y+rim+.055*scale;
    a[o+8]=-sin*wide;a[o+9]=(drift.z*trail+.35*gust)*tall; a[o+10]=cos*wide;a[o+11]=z;
    a[o+12]=Math.min(1,2.5*burn);
  }

  /** The light a torch casts now: 1 on average, within a tenth of it. */
  light(burner:TorchBurner){return this.plumes[this.plumeOf.get(burner)!].light;}
  get diagnostics(){return {torches:this.slots.length,seen:this.seen,plumes:this.live.filter(Boolean).length,draws:this.batches.filter(b=>b.mesh.visible).length};}

  dispose(){
    this.group.removeFromParent();
    for(const {mesh} of this.batches){mesh.geometry.dispose();mesh.material.dispose();}
    this.box.dispose();
  }
}
